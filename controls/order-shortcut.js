/* order-shortcut.js -- ALT-O turns a card's number off or on (Dec 8 2026, Larry: "Should we have a SHORTCUT KEY to toggle a card Order on /off?").

   - Idea Storyboard: click a card, press ALT-O. A lassoed set goes together.
   - Briefing Board: the same. A click there outlines the card so you can see which one the key will act on. DONE cards are history and stay.
   - A set with any number showing goes off; a set with none goes on.
   The numbers themselves are controls/order-numbers.js. This file only listens and says which cards. Its card is in LIBRARY > Shortcuts List.
   e.code, not e.key: on a Mac, Option-O types a different character. */
(function(){
  'use strict';
  var picked=null;   // Briefing Board: the card last clicked
  var busy=false;

  function active(id){ var s=document.getElementById(id); return !!s && s.classList.contains('active'); }
  function say(msg){
    if(typeof _sboardShowToast==='function' && active('s-sea-of-ideas-cluster')){ _sboardShowToast(msg); return; }
    var t=document.createElement('div'); t.textContent=msg; t.setAttribute('role','status');
    t.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:#1a3a5c;color:#fff;padding:8px 14px;border-radius:8px;font-size:13px';
    document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 2600);
  }
  function lassoed(name){ var l=window.T2TLasso && T2TLasso.get(name); return l ? l.getSelected() : []; }

  // ---- which card on the Briefing Board ----
  function mark(id){
    picked=id;
    var st=document.getElementById('fg-order-key-style');
    if(!st){ st=document.createElement('style'); st.id='fg-order-key-style'; document.head.appendChild(st); }
    // A style rule, so the outline is still there after the board redraws.
    st.textContent=id ? '#s-briefing-board .bb-card[data-id="'+CSS.escape(String(id))+'"]{outline:3px solid #2d7dff;outline-offset:-2px}' : '';
  }
  document.addEventListener('click', function(e){
    if(!active('s-briefing-board') || !e.target.closest) return;
    var card=e.target.closest('.bb-card[data-id]');
    mark(card ? card.getAttribute('data-id') : null);
  }, true);
  document.addEventListener('keydown', function(e){ if(e.key==='Escape' && picked) mark(null); });

  // ---- the two boards ----
  async function ideaCards(){
    if(typeof _sboardIsReadOnly==='function' && _sboardIsReadOnly()) return;
    var ids=(window.T2TStoryboardLasso && T2TStoryboardLasso.ids()) || [];
    if(!ids.length) ids=lassoed('bluesky');
    if(!ids.length && _sboardSelectedHeaderId && _sboardSelectedHeaderId!==_SBOARD_TOPIC_SENTINEL) ids=[_sboardSelectedHeaderId];
    var topic=(window.T2TShared && T2TShared.currentTopicId) || null;
    var rows=Object.keys(_sboardAllRowsById).map(function(k){ return _sboardAllRowsById[k]; });
    var cards=ids.map(function(id){
      var row=_sboardAllRowsById[id]; if(!row) return null;
      var line=_sboardCardLine(row, topic, rows); if(!line) return null;
      var head=(_sboardTopLevelOrder||[]).some(function(x){ return String(x)===String(row.id); });
      return { row:row, ids:line.shown, level:head ? 'header' : 'subber' };
    }).filter(Boolean);
    if(!cards.length){ say('Click a card first, then Alt+O.'); return; }
    function shows(c){ return FGOrderNumbers.shows(c.row, c.ids, c.level); }
    var off=cards.some(shows), results=[];
    for(var i=0;i<cards.length;i++){
      if(shows(cards[i])===off) results.push(await FGOrderNumbers.toggle(cards[i].row, cards[i].ids, cards[i].level));
    }
    if(results.indexOf('settings')>=0) say('Order is switched off in Settings for this card.');
    else if(results.indexOf('none')>=0) say('This card does not carry a number.');
  }

  async function taskCards(){
    var ids=lassoed('bb');
    if(!ids.length && picked) ids=[picked];
    var cards=ids.map(function(id){ return _bbFindCardAnywhere(id); }).filter(function(c){ return c && c.col!=='done' && !c.archived; });
    if(!cards.length){ say('Click a card first, then Alt+O.'); return; }
    function shows(c){ return !!_bbOrderFrontById[c.id] && _bbFeatureOn(c,'order') && !FGOrderNumbers.styleOf(c.id).skip; }
    var off=cards.some(shows), blocked=false;
    for(var i=0;i<cards.length;i++){
      var c=cards[i]; if(shows(c)!==off) continue;
      if(!off){
        if(FGFeatureBreakers.hasWord({id:c.id, features:_bbWordsById[c.id]}, 'off-order')){ blocked=true; continue; }
        if(!_bbFeatureOn(c,'order')) _bbWordsById[c.id]=await FGFeatureBreakers.writeOne(c.id, [{key:'idle-order', on:false}, {key:'on-order', on:true}]);
      }
      await _bbSetOrderFront(c.id, !off);
    }
    if(blocked) say('Order is switched off in Settings for this card.');
  }

  document.addEventListener('keydown', function(e){
    if(!(e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code==='KeyO')) return;
    var idea=active('s-sea-of-ideas-cluster'), task=active('s-briefing-board');
    if((!idea && !task) || !window.FGOrderNumbers) return;
    var t=e.target, tag=t && t.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || (t && t.isContentEditable)) return;
    if(document.querySelector('#sb-detail-overlay.active, .bb-overlay.active')) return;   // a card back is open
    e.preventDefault();
    if(busy || e.repeat) return;
    busy=true;
    (idea ? ideaCards() : taskCards())
      .catch(function(err){ console.error('ALT-O: the number was not saved', err); alert('The card number setting was not saved: '+((err&&err.message)||err)); })
      .then(function(){ busy=false; });
  });
})();
