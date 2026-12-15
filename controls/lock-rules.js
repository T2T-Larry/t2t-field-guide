/* READ ONLY (Dec 5 2026, Larry: "focus on READ ONLY. We still use LOCK as the icon" ... "READ ONLY (Larry)" ... "one switch for now"). The feature is still
   named Lock on the FEATURES list; its popup is titled READ ONLY.

   WHAT YOU SEE
   - Tapping 🔒 on any card opens READ ONLY: the same panel from a card front, a card back and Gear > FEATURES > Lock.
   - One On-Off switch, no checklist. On: the card and the cards under it cannot be edited, moved, trashed or added to. Nothing is ever hidden.
   - "by", centered over the name, is whoever switched it on. Under it "authorized by" is blank unless the switch was an assignment from above.
   - The person in "by", or anyone above them on the chain of cards, may change it (database-changes/2026-12-05 read only chain.sql).
   - Pointing at a lock reads READ ONLY (by) or READ ONLY (by, authorized by). A child wears a faded 🔒. Hovering in the panel says who to ask.
   - Those same people can turn a child's switch Off to release it, or On again.
   - On, the card back lists it, checked, and the card front wears 🔒. It is on or off, so its popup has no VIEW (Dec 5 2026).
   - Work flow stays open: columns, Done, a card's order number, checks and flags.

   HOW IT HOLDS: the database keeps every lock (database-changes/2026-11-29 lock rules.sql, then 2026-12-05 read only name.sql and read only chain.sql). The switch sets all
   three of the database's holds (words, features and settings, moving and trashing). This file is the one place the screens ask.
   Public surface: window.FGLockRules  .TITLE  .holds(cardId, 'w'|'s'|'m')  .blocked(cardId, kind)  .blockedMove(cardId, intoId)  .blockedTrash(cardId)
   .blockedAdd(parentId)  .badge(row, className)  .panel(cardId)  .open(cardId, anchor)  .cardOpened()  .guardPopup(popId, popupElement)  .refresh() */
(function(){
  var TITLE='Read Only', data={ sources:{}, cards:{}, me:'' }, seen=JSON.stringify(data), loaded=false, busy=null, again=false, last=0;
  function client(){ return window.T2T && window.T2T.sb; }

  // ---- reading the locks ------------------------------------------------------------------------------------------------------
  async function read(){
    var c=client(); if(!c) return;
    var r=await c.rpc('card_locks');
    if(r.error || !r.data) return;
    data={ sources:r.data.sources||{}, cards:r.data.cards||{}, me:r.data.me||'' }; loaded=true; last=Date.now();
    var now=JSON.stringify(data);
    if(now!==seen){ seen=now; repaint(); }
  }
  // One read at a time; asking during a read means one more read after it.
  function load(){
    if(busy){ again=true; return busy; }
    busy=read().catch(function(e){ console.warn('Lock rules: could not read the locks', e); }).then(function(){
      busy=null; if(again){ again=false; return load(); }
    });
    return busy;
  }
  function refresh(){ if(Date.now()-last>15000) load(); }

  // ---- asking -------------------------------------------------------------------------------------------------------------------
  function info(id){ return (id && data.cards[String(id)]) || null; }
  function holds(id, kind){ var c=info(id); return !!(c && c[kind]); }
  function covered(id){ var c=info(id); return !!(c && (c.w || c.s || c.m)); }
  // The nearest lock that holds this kind of thing on this card.
  function holder(id, kind){
    var c=info(id); if(!c) return null;
    var field={ w:'words', s:'settings', m:'moves' }[kind];
    var hit=(c.chain||[c.src]).filter(function(s){ return data.sources[s] && data.sources[s][field]; })[0];
    return data.sources[hit || c.src] || null;
  }
  function short(name){ name=String(name||'').replace(/\s+/g,' ').trim(); return name.length>40 ? name.slice(0,39)+'…' : name; }
  // The words on a lock: READ ONLY (who switched it on), plus "authorized by" when the switch was an assignment from above.
  function shownAs(s){ return 'READ ONLY ('+s.by+(s.label ? ', authorized by '+s.label : '')+')'; }
  function why(id, kind){
    var s=holder(id, kind); if(!s) return '';
    return shownAs(s)+(s.mine ? '. Tap 🔒 to change it.' : '. '+ask(s));
  }
  function ask(s){ return 'Ask '+s.by+' or someone above to unlock.'; }
  var toastAt=0, toastText='';
  function toast(text){
    if(!text || (text===toastText && Date.now()-toastAt<1200)) return;
    toastText=text; toastAt=Date.now();
    injectStyle();
    var t=document.getElementById('fg-lock-toast');
    if(!t){ t=document.createElement('div'); t.id='fg-lock-toast'; t.setAttribute('role','status'); document.body.appendChild(t); }
    t.textContent='🔒 '+text; t.style.display='block';
    clearTimeout(t.__hide); t.__hide=setTimeout(function(){ t.style.display='none'; }, 4000);
  }
  function blocked(id, kind){ if(!holds(id,kind)) return false; toast(why(id,kind)); return true; }
  // Something locked against moving or trashing sits inside this card.
  function branchHolds(id){
    return Object.keys(data.sources).some(function(k){ var s=data.sources[k]; return s.moves && (s.up||[]).map(String).indexOf(String(id))>=0; });
  }
  function blockedTrash(id){
    if(blocked(id,'m')) return true;
    if(!branchHolds(id)) return false;
    toast('A card inside this one is read only.'); return true;
  }
  function blockedAdd(parentId){
    if(!holds(parentId,'m')) return false;
    toast('Nothing can be added here. '+why(parentId,'m')); return true;
  }
  function isTrash(id){
    var rows=null; try{ rows=window._sboardAllRowsById || (typeof _sboardAllRowsById!=='undefined' ? _sboardAllRowsById : null); }catch(e){}
    var r=rows && id ? rows[id] : null;
    return !!(r && r.content_type==='header' && /^\s*trash\s*$/i.test(String(r.text_content||r.subject||'')));
  }
  // For a move to a different place. A move into the Trash is a trashing.
  function blockedMove(id, intoId){
    if(intoId && isTrash(intoId)) return blockedTrash(id);
    if(blocked(id,'m')) return true;
    return !!intoId && blockedAdd(intoId);
  }

  // ---- the badge on a card ------------------------------------------------------------------------------------------------------
  // row: {id, locked}. Solid on the card that carries the lock; faded on a card that inherits it.
  function badge(row, className){
    if(!row) return '';
    var id=String(row.id), own=!!data.sources[id], on=loaded ? (own || covered(id)) : !!row.locked;
    if(!on) return '';
    injectStyle();
    var s=data.sources[id] || data.sources[(info(id)||{}).src];
    var tip=s ? shownAs(s) : 'READ ONLY';
    return '<span class="'+(className||'')+' fg-lock-badge'+((loaded && !own) ? ' fg-lock-faded' : '')+'" data-lock-card="'+id+'" title="'+tip.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'">🔒</span>';
  }

  // ---- the panel --------------------------------------------------------------------------------------------------------------
  var panels=[];   // functions that redraw a panel on screen; a panel taken off the page is dropped
  async function save(fn){
    var c=client(); if(!c) throw new Error('Not signed in.');
    var r=await fn(c); if(r.error) throw r.error;
    await load();
  }
  function noteRow(id, on){
    try{ if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, {locked:on}); }catch(e){}
    try{ var card=(window.T2TBriefingBoard ? T2TBriefingBoard.findCard(id) : null); if(card){ card.locked=on; card.lockReason=''; } }catch(e){}
  }
  function line(text, cls){ var d=document.createElement('div'); d.className=cls||'fg-lock-line'; d.textContent=text; return d; }
  function panel(cardId){
    injectStyle();
    var id=String(cardId), box=document.createElement('div'); box.className='fg-lock-panel';
    var typed=null, message='', waiting=false, shown=false;   // typed: a name being chosen before the switch is on
    function run(fn){
      if(waiting) return; waiting=true; message='';
      box.classList.add('fg-lock-wait');
      save(fn).catch(function(e){ message=(e && e.message) || 'Could not save.'; }).then(function(){ waiting=false; box.classList.remove('fg-lock-wait'); draw(); });
    }
    function setLock(on, label){
      run(async function(c){
        var r=await c.rpc('set_card_lock', { p_id:id, p_locked:on, p_words:on, p_settings:on, p_moves:on, p_label:label });
        if(!r.error){ noteRow(id, on); FGCard.apply(id, {locked:on}); typed=null; }
        return r;
      });
    }
    // One On-Off switch, and "by" beside the name (Dec 5 2026, Larry: "On-Off toggle. no checklist needed ... no extra words").
    function toggle(on, enabled, title, onClick){
      var b=FGPopupParts.chip(on ? 'On' : 'Off', title);
      b.classList.add('fg-lock-switch'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.disabled=!enabled;
      b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); onClick(!on); });
      return b;
    }
    // "by" = whoever switched it on, filled in for them. "authorized by" = blank unless it was an assignment from above.
    // own: this card's lock. from: a lock on a card above.
    function field(label, el){
      var row=document.createElement('label'); row.className='fg-lock-name';
      var title=document.createElement('span'); title.textContent=label;
      row.appendChild(title); row.appendChild(el);
      return row;
    }
    function names(own, from){
      var s=own || from, mine=!from && (!own || own.mine);
      var who=document.createElement('strong'); who.textContent=s ? s.by : data.me;
      var input=document.createElement('input'); input.type='text'; input.maxLength=40; input.disabled=!mine;
      input.value=s ? (s.label || '') : (typed||'');
      input.addEventListener('click', function(e){ e.stopPropagation(); });
      input.addEventListener('input', function(){ if(!own) typed=input.value; });
      input.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key==='Enter'){ e.preventDefault(); input.blur(); } });
      input.addEventListener('change', function(e){ e.stopPropagation(); if(own) setLock(true, input.value.trim()); });
      return [field('by', who), field('authorized by', input)];
    }
    // Release this card from every lock above it, or put those locks back.
    function release(keys, off){
      run(async function(db){
        var r={};
        for(var i=0;i<keys.length && !r.error;i++) r=await db.rpc('release_card_lock', { p_source:keys[i], p_child:id, p_release:off });
        return r;
      });
    }
    function draw(){
      box.textContent='';
      if(!loaded){ box.appendChild(line('Reading…')); return; }
      var own=data.sources[id] || null, c=info(id);
      var above=((c && c.chain) || []).map(String).filter(function(s){ return s!==id && data.sources[s]; });
      var releasedMine=Object.keys(data.sources).filter(function(k){ var s=data.sources[k]; return s.mine && (s.released||[]).some(function(r){ return String(r.id)===id; }); });
      var from=(!own && above.length) ? data.sources[above[0]] : null;
      var foreign=above.map(function(k){ return data.sources[k]; }).filter(function(s){ return !s.mine; })[0];
      var enabled=own ? !!own.mine : !(from && foreign);
      var tip=!enabled ? ask(own || foreign) : from ? 'From “'+short(from.name)+'”' : 'This card and the cards under it';
      box.appendChild(toggle(!!(own || from), enabled, tip, function(on){
        if(own) setLock(on, null);
        else if(from) release(above, true);
        else if(releasedMine.length) release(releasedMine, false);
        else setLock(on, typed ? typed.trim() : null);
      }));
      names(own, from).forEach(function(row){ row.title=tip; box.appendChild(row); });
      if(message) box.appendChild(line(message, 'fg-lock-error'));
    }
    draw();
    // A name being typed is never redrawn out from under the person.
    panels.push(function(){ if(!box.isConnected) return !shown; shown=true; if(!waiting && !(box.contains(document.activeElement) && document.activeElement.type==='text')) draw(); return true; });
    load().then(function(){ if(!waiting) draw(); });
    return box;
  }
  // From a card front: the panel in the standard popup.
  function open(cardId, anchor){
    if(!window.FGGearHub || !FGGearHub.showPopup) return;
    FGGearHub.showPopup(1, 'Feature', TITLE, function(body){ body.appendChild(panel(cardId)); }, anchor||null);
  }

  // ---- the card back that is open ----------------------------------------------------------------------------------------------
  var WORDS='#sb-subject-input,#sb-text-display,#sb-text-edit,.sb-body-box,#sb-add-image-wrap,#sb-img-input,#sb-contents-pic,#sb-hdr-pic-row,#sb-notes-box,#sb-link-url,#sb-link-clear,'
    +'#bb-d-subject,#bb-d-task,#bb-d-notes,#bb-d-link-url,#bb-d-link-clear,#bb-d-link-attach,#bb-d-pic-row';
  var SETTINGS='#sb-swatch-row,#sb-pri-btns,#sb-contents-front-row,#bb-d-contents-front-row,#sb-steptime-input,#sb-people-btn,#bb-d-people,#bb-d-budget,'
    +'#bb-d-primary-trigger,#bb-d-primary-cdrop,#sb-primary-cdrop,#sb-view-wrap,#sb-org-body,#bb-d-org-body,.fg-co-row input';
  var MOVES='#sb-trash,#bb-d-trash,#sb-move-btn,button.fg-back-topic,button.fg-back-kind';
  var TYPED='#sb-subject-input,#sb-text-input,#sb-notes-box,#sb-link-url,#bb-d-subject,#bb-d-task,#bb-d-notes,#bb-d-link-url';
  var SET_TYPED='#sb-steptime-input,#bb-d-budget';
  function parts(){ return window.FGFeaturePlace ? FGFeaturePlace.parts : null; }
  function openId(){ var P=parts(); try{ return P ? P.openCardId() : null; }catch(e){ return null; } }
  function paintBack(){
    var P=parts(), back=P && P.currentBack(), id=openId(); if(!back || !id) return;
    injectStyle();
    var on=covered(id) || !!data.sources[id];
    ['bb-d-lock','sb-lock'].forEach(function(bid){
      var b=document.getElementById(bid); if(!b || !loaded) return;
      b.textContent=on ? '🔒' : '🔓'; b.title=on ? (why(id,'w') || why(id,'m') || 'READ ONLY') : 'Read only'; b.classList.toggle('bb-lock-active', on);
    });
    var title=back.querySelector('.fg-back-title'), chip=back.querySelector('.fg-lock-chip');
    if(!on){ if(chip) chip.remove(); }
    else if(title){
      if(!chip){
        chip=document.createElement('button'); chip.type='button'; chip.className='fg-lock-chip'; chip.textContent='🔒';
        chip.addEventListener('click', function(e){ e.stopPropagation(); if(window.FGFeaturePlace) FGFeaturePlace.open('lock', 1); });
        title.insertAdjacentElement('afterend', chip);
      }
      chip.classList.toggle('fg-lock-faded', !data.sources[id]);
      var s=holder(id,'w') || holder(id,'s') || holder(id,'m'); chip.title=s ? shownAs(s) : 'READ ONLY';
    }
    [[TYPED,'w'],[SET_TYPED,'s']].forEach(function(p){
      Array.prototype.forEach.call(document.querySelectorAll(p[0]), function(el){
        if(holds(id,p[1])){ if(!el.readOnly){ el.readOnly=true; el.setAttribute('data-lock-ro','1'); } }
        else if(el.getAttribute('data-lock-ro')){ el.readOnly=false; el.removeAttribute('data-lock-ro'); }
      });
    });
    if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
  }
  // Called by both card backs as a card opens.
  function cardOpened(){ setTimeout(function(){ paintBack(); load().then(paintBack); }, 0); }

  // One guard for both card backs and the popups over them: a change to something locked is stopped before it starts, with the reason.
  function guard(e){
    var t=e.target; if(!t || !t.closest) return;
    if(t.closest('.fg-lock-panel,.fg-lock-badge,.fg-lock-chip')) return;
    if(!t.closest('#sb-detail-overlay,#bb-detail-overlay,.fg-opt-popup,.fg-gh-pw')) return;
    var id=openId(); if(!id || !covered(id)) return;
    var kind=null;
    if(e.type==='paste' || e.type==='drop'){ if(holds(id,'w')) kind='w'; }
    else if(t.closest(MOVES)) kind='m';
    else if(t.closest(WORDS)){ if(t.closest('a[href]')) return; kind='w'; }
    else if(t.closest(SETTINGS)) kind='s';
    if(!kind || !holds(id,kind)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toast(why(id,kind));
  }
  ['click','dblclick','change','beforeinput','paste','drop'].forEach(function(type){ document.addEventListener(type, guard, true); });

  // A feature's popup on a locked card: its choices can be seen, not changed.
  var POPUP_KIND={ color:'s', text:'s', dates:'s', org:'s', routine:'s', library:'s', az:'s', people:'s', trivia:'s', priority:'s', image:'w', links:'w' };
  function guardPopup(popId, popup){
    var id=openId(); if(!id || !popup || popId==='lock' || !covered(id)) return;
    injectStyle();
    var kind=POPUP_KIND[popId] || null, P=parts();
    if(popId==='priority' && P && P.isTaskBack(P.currentBack())) kind=null;   // a task card's priority follows its column
    var body=popup.querySelector('.fg-opt-pop-body, .fg-gh-pb'), foot=popup.querySelector('.fg-view');
    var held=!!kind && holds(id,kind);
    if(held && body){
      // The choices stand still; the description and magnifying glass stay open (controls/popup-about.js).
      var still=function(){ Array.prototype.forEach.call(body.children, function(c){ if(!c.classList.contains('fg-about')) c.inert=true; }); };
      still(); new MutationObserver(still).observe(body, { childList:true });
      body.insertAdjacentElement('beforebegin', line(why(id,kind), 'fg-lock-small fg-lock-note'));
    }
    if(foot && holds(id,'s')){ foot.inert=true; foot.title=why(id,'s'); }
  }

  // A 🔒 on a card front opens the lock rules, not the card.
  document.addEventListener('click', function(e){
    var b=e.target && e.target.closest ? e.target.closest('.fg-lock-badge') : null; if(!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    open(b.getAttribute('data-lock-card'), b);
  }, true);

  function visible(id){ var el=document.getElementById(id); return !!(el && el.getClientRects().length); }
  function repaint(){
    panels=panels.filter(function(p){ return p(); });
    try{ if(typeof renderBoard==='function' && visible('bb-cols')) renderBoard(); }catch(e){ console.warn('Lock rules: board redraw', e); }
    try{ if(typeof renderSeaBoard==='function' && (visible('s-sea-of-ideas-cluster') || visible('s-idea-session')) && window.T2TShared && T2TShared.currentTopicId) renderSeaBoard(true); }catch(e){ console.warn('Lock rules: story board redraw', e); }
    paintBack();
  }

  var styled=false;
  function injectStyle(){
    if(styled || !document.head) return; styled=true;
    var st=document.createElement('style'); st.id='fg-lock-rules-style';
    st.textContent=''
      +'.fg-lock-badge{cursor:pointer!important;pointer-events:auto!important}'
      +'.fg-lock-faded{opacity:.5}'
      +'#fg-lock-toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);max-width:min(440px,92vw);box-sizing:border-box;background:#fff8e6;border:2px solid #8a7a4a;border-radius:8px;color:#2b2b2b;padding:7px 12px;z-index:100050;font-size:calc(12px * var(--fg-text-scale,1));font-weight:700;line-height:1.35;box-shadow:0 3px 10px rgba(0,0,0,.2);pointer-events:none}'
      +'.fg-lock-panel{display:flex;flex-direction:column;gap:2px;font-size:calc(11px * var(--fg-text-scale,1));line-height:1.3}'
      +'.fg-lock-panel button.fg-lock-switch{align-self:center;min-width:48px;margin:2px 0 4px}'
      +'.fg-lock-panel button.fg-lock-switch:disabled,.fg-lock-name input:disabled{cursor:default;opacity:.6}'
      +'.fg-lock-wait{opacity:.6;pointer-events:none}'
      +'.fg-lock-name{display:flex;flex-direction:column;align-items:center;gap:2px;margin:0}'
      +'.fg-lock-name input{align-self:stretch;text-align:center;min-width:0;box-sizing:border-box;font:inherit;font-weight:700;padding:1px 5px;border:1px solid #8a7a4a;border-radius:4px;background:#fff;color:#2b2b2b}'
      +'.fg-lock-line{font-weight:700}'
      +'.fg-lock-head{font-size:calc(9.5px * var(--fg-text-scale,1));font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-top:2px}'
      +'.fg-lock-small{font-size:calc(10.5px * var(--fg-text-scale,1));font-style:italic}'
      +'.fg-lock-note{flex:0 0 auto;text-align:center;font-weight:700;padding:2px 0}'
      +'.fg-lock-error{color:#a3372b;font-weight:700}'
      +'button.fg-lock-chip{background:none;border:0;padding:0 4px;margin:0;cursor:pointer;font-size:calc(14px * var(--fg-text-scale,1));line-height:1;vertical-align:middle}';
    (document.head).appendChild(st);
  }

  // The locks are read once someone is signed in, again when the page comes back into view, and as cards and boards are drawn.
  var tries=0;
  (function start(){
    var c=client();
    if(!c){ if(tries++<60) setTimeout(start, 500); return; }
    try{ c.auth.onAuthStateChange(function(){ setTimeout(load, 0); }); }catch(e){}
    load();
  })();
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) load(); });

  window.FGLockRules={ TITLE:TITLE, holds:holds, covered:covered, blocked:blocked, blockedMove:blockedMove, blockedTrash:blockedTrash, blockedAdd:blockedAdd, why:why,
    badge:badge, panel:panel, open:open, cardOpened:cardOpened, paintBack:paintBack, guardPopup:guardPopup, load:load, refresh:refresh };
})();
