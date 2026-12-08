/* order-shortcut.js -- the ORDER keys: ALT-O turns a card's number off or on (Dec 8 2026, Larry: "Should we have a SHORTCUT KEY to toggle a card
   Order on /off?"), and ALT-A turns A-Z off or on (Dec 8 2026, Larry: "Should we have an A-Z shortcut?").

   ALT-A
   - Point at a header (or click it) and press ALT-A: the cards under it go A-Z; again, your own order. At the TOPIC: the headers across the board.
   - A subber has no A-Z (headers only). The choice itself is the A-Z feature's own (controls/card-order.js), so its popup shows the same checks.

   ALT-O

   - Point at a card (or click it) and press ALT-O. A lassoed set goes together. Pointing matters where the Paintbrush is on: a click paints.
   - Not on the Briefing Board: task cards carry no front number (Dec 8 2026).
   - A set with any number showing is skipped; a set with none showing gets its skips undone.
   The numbers themselves are controls/order-numbers.js. This file only listens and says which cards. Both keys have a card in LIBRARY > Shortcuts List.
   e.code, not e.key: on a Mac, Option-O types a different character. */
(function(){
  'use strict';
  var busy=false;

  function active(id){ var s=document.getElementById(id); return !!s && s.classList.contains('active'); }
  function say(msg){
    if(typeof _sboardShowToast==='function' && active('s-sea-of-ideas-cluster')){ _sboardShowToast(msg); return; }
    var t=document.createElement('div'); t.textContent=msg; t.setAttribute('role','status');
    t.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:#1a3a5c;color:#fff;padding:8px 14px;border-radius:8px;font-size:13px';
    document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 2600);
  }
  function lassoed(name){ var l=window.T2TLasso && T2TLasso.get(name); return l ? l.getSelected() : []; }

  // The card under the pointer, or null.
  function pointed(selector, attrs){
    var over=document.querySelectorAll(':hover');
    var at=over.length ? over[over.length-1] : null, card=at && at.closest(selector);
    if(!card) return null;
    for(var i=0;i<attrs.length;i++){ var v=card.getAttribute(attrs[i]); if(v) return v; }
    return null;
  }

  // ---- the cards ----
  async function ideaCards(){
    if(typeof _sboardIsReadOnly==='function' && _sboardIsReadOnly()) return;
    var ids=(window.T2TStoryboardLasso && T2TStoryboardLasso.ids()) || [];
    if(!ids.length) ids=lassoed('bluesky');
    if(!ids.length){
      var one=pointed('#s-sea-of-ideas-cluster [data-header-id], #s-sea-of-ideas-cluster [data-idea-id]', ['data-header-id','data-idea-id']) || _sboardSelectedHeaderId;
      if(one && one!==_SBOARD_TOPIC_SENTINEL && one!=='__topic__') ids=[one];
    }
    var topic=(window.T2TShared && T2TShared.currentTopicId) || null;
    var rows=Object.keys(_sboardAllRowsById).map(function(k){ return _sboardAllRowsById[k]; });
    var cards=ids.map(function(id){
      var row=_sboardAllRowsById[id]; if(!row) return null;
      var line=_sboardCardLine(row, topic, rows); if(!line) return null;
      var head=(_sboardTopLevelOrder||[]).some(function(x){ return String(x)===String(row.id); });
      return { row:row, ids:line.shown, level:head ? 'header' : 'subber' };
    }).filter(Boolean);
    if(!cards.length){ say('Point at a card, then Alt+O.'); return; }
    function shows(c){ return FGOrderNumbers.shows(c.row, c.ids, c.level); }
    var off=cards.some(shows), results=[];
    for(var i=0;i<cards.length;i++){
      if(shows(cards[i])===off) results.push(await FGOrderNumbers.toggle(cards[i].row, cards[i].ids, cards[i].level));
    }
    if(results.indexOf('none')>=0) say('This card does not carry a number.');
  }

  // ---- A-Z ----
  async function alphabet(){
    if(typeof _sboardIsReadOnly==='function' && _sboardIsReadOnly()) return;
    var topic=(window.T2TShared && T2TShared.currentTopicId) || null;
    var id=pointed('#s-sea-of-ideas-cluster [data-header-id], #s-sea-of-ideas-cluster [data-idea-id]', ['data-header-id','data-idea-id']) || _sboardSelectedHeaderId;
    if(!id || !topic){ say('Point at a header or the TOPIC, then Alt+A.'); return; }
    var isTopic=id===_SBOARD_TOPIC_SENTINEL || id==='__topic__' || String(id)===String(topic);
    if(isTopic) id=topic;
    else {
      var row=_sboardAllRowsById[id];
      if(!row || (window.FGCardOptions && !FGCardOptions.allowed(id,'az'))){ say('A-Z is for headers. Point at a header or the TOPIC.'); return; }
    }
    var on=!(isTopic ? T2TCardOrder.sorts(id,'headers') : T2TCardOrder.column(id, topic).on);
    if(on && window.FGCardOptions) await FGCardOptions.use(id,'az');   // switches A-Z on for this card, as a check in its popup does
    T2TCardOrder.set(id,'headers',on);
    if(typeof renderSeaBoard==='function') renderSeaBoard(true);
    say(on ? 'A-Z is on.' : 'A-Z is off. Your own order shows.');
  }

  document.addEventListener('keydown', function(e){
    if(!(e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code==='KeyO' || e.code==='KeyA'))) return;
    var az=e.code==='KeyA';
    if(!active('s-sea-of-ideas-cluster') || !(az ? window.T2TCardOrder : window.FGOrderNumbers)) return;
    var t=e.target, tag=t && t.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || (t && t.isContentEditable)) return;
    if(document.querySelector('#sb-detail-overlay.active')) return;   // a card back is open
    e.preventDefault();
    if(busy || e.repeat) return;
    busy=true;
    (az ? alphabet() : ideaCards())
      .catch(function(err){ console.error('Order key: the change was not saved', err); alert((az ? 'The A-Z choice' : 'The card number setting')+' was not saved: '+((err&&err.message)||err)); })
      .then(function(){ busy=false; });
  });
})();
