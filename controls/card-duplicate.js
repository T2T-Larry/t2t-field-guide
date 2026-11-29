/* CARD DRAFT (once Duplicate) -- a copy of one card to play with. Nov 28 2026 (Larry): it is a FUNCTION, not a feature. Nov 29 2026: it is opened from
   Settings > Systems > Draft on every card (controls/systems-list.js), with no button on the card's bottom row. It copies only that card.
   A task card on the Briefing Board has its own copy code (briefing-board/card.js doDuplicateCard); every other card is copied here.
   WHAT IS COPIED: the card's own row and its link arrows. NOT copied: the cards beneath it. The copy keeps the original's place in line, so it sits right
   after it, is named "... (copy)",
   and is not tracked on the Briefing Board until you say so. The top card of a tree cannot be copied.
   Public surface: window.T2TCardDuplicate  .run(cardId, typed) -> the new card's row, or null (typed = words on the open card, laid over the saved row)  .announce(cardId, features) */
(function(){
  var busy=false;
  function say(msg){ if(typeof _sboardShowToast==='function') _sboardShowToast(msg); else alert(msg); }
  // The saved row for the copy: everything the card holds, less what belongs to the original alone.
  function copyOf(row, userId){
    var c=JSON.parse(JSON.stringify(row));
    delete c.id; delete c.created_at;
    c.user_id=userId;
    c.track_on_briefing_board=false; c.briefing_board_id=null;
    var named=function(v){ return String(v).replace(/\s+$/,'')+' (copy)'; };
    if(String(c.subject||'').trim()) c.subject=named(c.subject);
    else {
      if(String(c.text_content||'').trim()) c.text_content=named(c.text_content);
      if(String(c.idea_text||'').trim()) c.idea_text=named(c.idea_text);
    }
    return c;
  }
  // Tell the screen what features a new copy holds, so its face, its Gear and the linked words follow at once (the same event a feature change sends).
  function announce(id, features){
    if(window.FGLibraryRibbons) FGLibraryRibbons.note(id, {features:features||''});
    var words={}; words[id]=features||'';
    document.dispatchEvent(new CustomEvent('fg-features-changed',{detail:{id:id, words:words}}));
  }
  async function run(id, typed){
    if(busy || !id) return null;
    var sb=window.T2T && window.T2T.sb; if(!sb){ say('Not signed in.'); return null; }
    busy=true;
    try{
      if(window.FGNewCardDoor && FGNewCardDoor.whenReady) await FGNewCardDoor.whenReady(id);
      var got=await sb.from('ideas').select('*').eq('id', id).maybeSingle();
      if(got.error) throw got.error;
      var row=got.data; if(!row) throw new Error('card not found');
      if(!row.cluster_id && row.project_id===row.id){ say('The top card cannot be copied.'); return null; }
      // The copy lands beside the original, so a locked card above takes no copy (controls/lock-rules.js).
      if(window.FGLockRules && row.cluster_id && FGLockRules.blockedAdd(row.cluster_id)) return null;
      var me=await sb.auth.getUser(); var uid=me && me.data && me.data.user ? me.data.user.id : null;
      if(!uid) throw new Error('not signed in');
      var made=await sb.from('ideas').insert(copyOf(Object.assign({}, row, typed||{}), uid)).select().single();
      if(made.error) throw made.error;
      var links=await sb.from('card_links').select('*').eq('idea_id', id);
      if(!links.error && links.data && links.data.length){
        var put=await sb.from('card_links').insert(links.data.map(function(l){ var n=Object.assign({}, l, { idea_id:made.data.id, user_id:uid }); delete n.created_at; return n; }));
        if(put.error) console.error('Duplicate: the link arrows were not copied', put.error);
      }
      if(typeof _sboardAddRow==='function') _sboardAddRow(made.data);
      if(typeof closeSbDetail==='function') closeSbDetail();
      if(typeof renderSeaBoard==='function') renderSeaBoard(false);
      announce(made.data.id, made.data.features);
      say('Draft made');
      return made.data;
    }catch(err){ console.error('Duplicate failed', err); say('The draft was not made: '+((err && err.message) || err)); return null; }
    finally{ busy=false; }
  }
  window.T2TCardDuplicate={ run:run, announce:announce };
})();
