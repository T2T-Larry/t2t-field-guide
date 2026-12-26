/* ============================================================
   card-keys.js -- the familiar keys, for cards.   Dec 26 2026
   Larry: "Should we apply the Ctrl shortcuts people are familiar with?" -- yes.
   Ctrl/Cmd+X cuts, +C copies, +V pastes, +Y redoes; Delete trashes on the Briefing Board too.
   ONE clipboard for the VISION board, the Briefing Board and Sea of Ideas. A cut card stays where it
   is (faded) until it is pasted, so nothing can be lost. Esc lets it go.
   VISION: acts on the clicked card. Briefing: on lasso-picked cards, else the card under the mouse.
   Sea of Ideas keeps its own copy/paste; this adds cut, and carries one copied card to VISION.
   ============================================================ */
(function(){
  var clip=null;              // {mode:'cut'|'copy', where:'vision'|'bb'|'sea', ids:[...]}
  var mouse={x:0,y:0}, busy=false;
  var COPY_FIELDS=['content_type','text_content','idea_text','subject','image_url','color','link_url','link_title','link_thumb',
    'notes','page_context','board_type','priority','features','subject_bold','subject_italic','subject_caps','attachments',
    'hide_contents_front','front_hidden','header_used'];

  function mark(){
    var st=document.getElementById('fg-cut-style');
    if(!st){ st=document.createElement('style'); st.id='fg-cut-style'; document.head.appendChild(st); }
    st.textContent=(clip && clip.mode==='cut') ? clip.ids.map(function(id){
      var q='="'+String(id).replace(/["\\]/g,'')+'"]';
      return '[data-header-id'+q+',[data-idea-id'+q+',[data-isx-id'+q+',.bb-card[data-id'+q;
    }).join(',')+'{opacity:.45 !important;outline:2px dashed #7a6040 !important}' : '';
  }
  function hold(mode, where, ids){ clip={mode:mode, where:where, ids:ids.map(String)}; mark(); }
  function drop(){ clip=null; mark(); }

  function active(id){ var s=document.getElementById(id); return !!(s && s.classList.contains('active')); }
  function screenNow(){
    if(active('s-sea-of-ideas-cluster')) return 'vision';
    if(active('s-briefing-board')) return 'bb';
    if(active('s-idea-session')) return 'sea';
    return null;
  }
  // Typing, highlighted words, or an open card/popup: the keys belong to them, not to the board.
  function hands_off(e){
    var t=e.target, tag=(t && t.tagName || '').toLowerCase();
    if(tag==='input'||tag==='textarea'||tag==='select'||(t && t.isContentEditable)) return true;
    if(String(window.getSelection ? window.getSelection() : '')) return true;
    if(document.querySelector('.sb-overlay.active, [id$="-overlay"].active:not(#sb-lens-overlay)')) return true;
    return !!(window.IdeaCapture && window.IdeaCapture.isOpen && window.IdeaCapture.isOpen());
  }

  /* ---- copy one card into a place (VISION board) ---- */
  async function copyRow(id, intoId, order){
    var sb=T().sb;
    var got=await sb.from('ideas').select('*').eq('id', id).maybeSingle();
    if(got.error) throw got.error;
    if(!got.data) throw new Error('that card is gone');
    var me=(await sb.auth.getUser()).data.user;
    var row={user_id:me.id, cluster_id:intoId, sort_order:order, created_at:new Date().toISOString()};
    COPY_FIELDS.forEach(function(k){ if(got.data[k]!==null && got.data[k]!==undefined) row[k]=got.data[k]; });
    var ins=await sb.from('ideas').insert(row).select().single();
    if(ins.error) throw ins.error;
    return ins.data;
  }

  /* ---- VISION board ---- */
  function visionPicked(){
    var id=_sboardSelectedHeaderId;
    return (id && id!==_SBOARD_TOPIC_SENTINEL) ? String(id) : null;
  }
  // Where a paste lands: inside the clicked header, beside the clicked card, else this board's Parking Lot.
  function visionTarget(){
    var id=_sboardSelectedHeaderId;
    if(id===_SBOARD_TOPIC_SENTINEL) return T2TShared.currentTopicId;
    var row=id && _sboardAllRowsById[id];
    if(row && clip && clip.ids.indexOf(String(id))>=0) return clip.mode==='cut' ? null : row.cluster_id;
    if(row) return row.content_type==='header' ? row.id : row.cluster_id;
    return _sboardNewAdditionsId || T2TShared.currentTopicId;
  }
  async function visionPaste(){
    var into=visionTarget();
    if(!into){ _sboardShowToast('Click where it should go, then Ctrl+V.'); return; }
    if(clip.mode==='cut'){
      for(var i=0;i<clip.ids.length;i++){ if(await _sboardMoveCard(clip.ids[i], into)===false) return; }
      drop(); _sboardShowToast('Moved. Ctrl+Z to undo.');
      return;
    }
    if(window.FGLockRules && FGLockRules.blockedAdd(into)) return;
    var order=(_sboardColumnOrderByParent[into]||[]).length, made=[];
    for(var j=0;j<clip.ids.length;j++) made.push(await copyRow(clip.ids[j], into, order+j));
    var trash=_sboardTrashId;
    _sboardPushAction({label:'Paste',
      undo:async function(){ for(var i=0;i<made.length;i++) await _sboardApplyRowSnapshot(made[i].id, {cluster_id:trash, sort_order:0}); },
      redo:async function(){ for(var i=0;i<made.length;i++) await _sboardApplyRowSnapshot(made[i].id, {cluster_id:into, sort_order:order+i}); }});
    renderSeaBoard();
    _sboardShowToast('Pasted a copy. Ctrl+Z to undo.');
  }

  /* ---- Briefing Board ---- */
  function bbPicked(){
    var ids=Object.keys(_bbLassoSelected);
    if(ids.length) return ids;
    var el=document.querySelector('#s-briefing-board .bb-card[data-id]:hover');
    return el ? [el.getAttribute('data-id')] : [];
  }
  // Put a card in a column by the same road a drag takes, at the mouse's height.
  function bbDropInto(colKey, id){
    var zone=document.querySelector('#s-briefing-board .bb-col-cards[data-col="'+colKey+'"]');
    if(!zone) return;
    var dt=new DataTransfer(); dt.setData('text/plain', id);
    zone.dispatchEvent(new DragEvent('drop', {bubbles:true, cancelable:true, dataTransfer:dt, clientX:mouse.x, clientY:mouse.y}));
  }
  async function bbPaste(){
    var col=document.querySelector('#s-briefing-board .bb-col:hover');
    if(!col){ _bbShowToast('Point at a column, then Ctrl+V.'); return; }
    var key=col.getAttribute('data-col'), list=clip.ids.slice(), mode=clip.mode, undos=[], made=[];
    for(var i=0;i<list.length;i++){
      var c=_bbFindCardAnywhere(list[i]);
      if(!c){ _bbShowToast('That card is not on this board. Use the ID BAND to move it here.'); return; }
      if(mode==='copy'){ var newId=doDuplicateCard(c.id); if(!newId) return; made.push(newId); bbDropInto(key, newId); continue; }
      if(window.FGLockRules && FGLockRules.blockedMove(c.id, _bbCurrentTopicHeaderId)) return;
      var here=_bbShownCards().some(function(x){ return x.id===c.id; });
      if(!here && _bbSingleBoardMode() && _bbCurrentTopicHeaderId) await _bbSetCardProjectHeader(c.id, _bbCurrentTopicHeaderId);
      undos.push({id:c.id, before:_bbSnapshotCard(c)});
      bbDropInto(key, c.id);
    }
    if(mode==='cut'){
      drop();
      var afters=undos.map(function(u){ var c=_bbFindCardAnywhere(u.id); return {id:u.id, after:c && _bbSnapshotCard(c)}; });
      _bbPushAction({label:'Move',
        undo:function(){ undos.forEach(function(u){ _bbApplyCardSnapshot(u.id, u.before); }); },
        redo:function(){ afters.forEach(function(a){ if(a.after) _bbApplyCardSnapshot(a.id, a.after); }); }});
    } else {
      var put=function(ts){ made.forEach(function(id){ _bbApplyTrashState(id, ts); }); };
      _bbPushAction({label:'Paste', undo:function(){ put(new Date().toISOString()); }, redo:function(){ put(null); }});
    }
    _bbShowToast(mode==='cut' ? 'Moved. Ctrl+Z to undo.' : 'Pasted a copy. Ctrl+Z to undo.');
  }

  /* ---- Sea of Ideas (cut; its own copy and paste stay, in engine/session.js) ---- */
  async function seaPasteCut(){ var ids=clip.ids; await FGSeaCards.pasteCut(ids); drop(); }

  function toast(where, msg){ (where==='vision' ? _sboardShowToast : where==='bb' ? _bbShowToast : FGSeaCards.toast)(msg); }
  function run(fn, where){
    if(busy) return;
    busy=true;
    Promise.resolve().then(fn).catch(function(err){ console.error('card-keys:', err); toast(where, 'That did not work: '+(err && err.message || err)); }).then(function(){ busy=false; });
  }
  function eat(e){ e.preventDefault(); e.stopImmediatePropagation(); }

  function onKey(e){
    var where=screenNow(); if(!where) return;
    if(e.altKey || e.shiftKey || hands_off(e)) return;
    var mod=e.ctrlKey || e.metaKey, k=String(e.key).toLowerCase();
    if(k==='escape'){ if(clip && clip.mode==='cut') drop(); return; }
    if(where==='vision' && _sboardIsReadOnly()) return;

    if(!mod){
      if(where==='bb' && (k==='delete'||k==='backspace')){
        var gone=bbPicked(); if(!gone.length) return;
        eat(e);
        run(async function(){ for(var i=0;i<gone.length;i++) await openTrashConfirm(gone[i]); }, where);
      }
      return;
    }
    if(k==='y'){
      if(where==='sea') return;             // Sea of Ideas already has it
      eat(e); if(where==='vision') _sboardRedo(); else _bbRedo();
      return;
    }
    if(k==='x' || k==='c'){
      var ids=where==='vision' ? (visionPicked() ? [visionPicked()] : []) : where==='bb' ? bbPicked() : FGSeaCards.picked();
      if(where==='sea' && k==='c'){ if(ids.length) hold('copy', where, ids); return; }   // its own copy runs too
      eat(e);
      if(!ids.length){ toast(where, (where==='bb' ? 'Point at' : 'Click')+' a card first.'); return; }
      hold(k==='x' ? 'cut' : 'copy', where, ids);
      toast(where, (k==='x' ? 'Cut' : 'Copied')+'. Ctrl+V to paste'+(k==='x' ? ', Esc to cancel.' : '.'));
      return;
    }
    if(k!=='v') return;
    if(where==='sea'){
      if(clip && clip.mode==='cut' && clip.where!=='bb'){ eat(e); run(seaPasteCut, where); }
      return;                               // otherwise its own paste
    }
    eat(e);
    if(!clip){ toast(where, 'Nothing to paste.'); return; }
    if((clip.where==='bb') !== (where==='bb')){ toast(where, 'Tasks and ideas do not paste into each other. Use the ID BAND.'); return; }
    run(where==='bb' ? bbPaste : visionPaste, where);
  }

  document.addEventListener('keydown', onKey, true);
  document.addEventListener('mousemove', function(e){ mouse.x=e.clientX; mouse.y=e.clientY; }, {passive:true});
})();
