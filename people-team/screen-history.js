/* screen-history.js -- Dec 23 2026.
   Larry: "RETURN TO PREVIOUS SCREEN button on top right of screen should ALWAYS return to the previous screen."

   One history for every RETURN button. Nothing has to remember to record itself: this watches where you are
   (screen + TOPIC + board type) and, when you move, keeps the place you left. So double click, ALT-T, drag to TOPIC,
   the TOPIC and BOARD TYPE pickers, links and HOME all count, and so does anything added later.

   A place is only kept when YOU did something (click, tap, key, drop) since the last one, so the passing states
   while a board is loading never land in the history, and going back never records itself.

   Dec 30 2026, Larry: a tap on RETURN goes back one screen; press and hold lists the last five to choose from
   (newest first, no screen twice). Popups are not screens, so they are never listed.

   Public API on window.IDBand: recordReturn(kind, topicId, color, cardId, then) -- links only, for the colored arrow;
   jumpToRecorded(), hasReturn(), paintReturn().
*/
(function(){
  'use strict';
  window.IDBand = window.IDBand || {};

  var STORE = 't2t_screen_history', MAX = 50;
  var RETURN_IDS = ['bb-return','sc-return','isx-return'];
  var trail = load();        // places left behind, newest last
  var here = null;           // where you are now
  var seen = null;           // last look, waiting for a second matching one
  var acted = false;         // did the traveler do something since `here` was set

  function load(){ try{ return JSON.parse(sessionStorage.getItem(STORE) || '[]') || []; }catch(e){ return []; } }
  function save(){ try{ sessionStorage.setItem(STORE, JSON.stringify(trail)); }catch(e){} }   // `then` is a function: it simply drops out

  function keyOf(p){ return p.kind + '|' + (p.screen || '') + '|' + (p.topicId || ''); }

  // Where the traveler is right now. null = not settled enough to say.
  function look(){
    var screen = document.querySelector('.sc.active');
    if(!screen) return null;
    var id = screen.id, shared = window.T2TShared || {};
    if(id === 's-sea-of-ideas-cluster'){
      var kind = (typeof _sboardBoardKindNow === 'function') ? _sboardBoardKindNow() : 'IDEA';
      var row = null;
      try{
        row = (kind === 'IDEA' && shared.currentTopicId) ? { id: shared.currentTopicId } : _sboardServedTopicRow();
      }catch(e){}
      return row ? { kind: kind, topicId: row.id } : null;
    }
    if(id === 's-briefing-board'){
      var bb = window.T2TBriefingBoard && window.T2TBriefingBoard.currentTopicId && window.T2TBriefingBoard.currentTopicId();
      return bb ? { kind: 'BRIEFING BOARD', topicId: bb } : null;
    }
    if(id === 's-idea-session'){
      var path = shared.isxPath || [];
      var t = path.length ? path[path.length - 1].id : shared.currentTopicId;
      return { kind: (window.T2TWish && window.T2TWish.on) ? 'WISH' : 'SEA', topicId: t || null };
    }
    return { kind: 'SCREEN', screen: id };
  }

  function tick(){
    var active = document.querySelector('.sc.active');
    // Signed out: the next traveler starts with an empty history.
    if(active && active.id === 's-signin'){ if(trail.length || here){ trail = []; here = null; seen = null; save(); paint(); } return; }
    var now = look();
    if(!now){ seen = null; return; }
    var k = keyOf(now);
    if(seen !== k){ seen = k; return; }          // wait until it holds still
    if(here && keyOf(here) === k) return;
    if(here && acted) push(here);
    here = now;
    acted = false;
  }

  function push(place){
    trail.push(place);
    if(trail.length > MAX) trail.shift();
    save();
    paint();
  }

  // A link was followed: keep the place it was followed from, in the link's color.
  // cardId glows when you land back; then = run once RETURN has landed (controls/popup-about.js).
  function recordReturn(kind, topicId, color, cardId, then){
    push({ kind: kind, topicId: topicId || null, color: color || null, cardId: cardId || null, then: then || null });
    acted = false;                               // already kept: the move that follows must not keep it twice
  }

  // Paints every board's RETURN button: the link's color when the next stop back is a link, plain otherwise.
  function paint(){
    var top = trail[trail.length - 1], c = top && top.color;
    RETURN_IDS.forEach(function(id){
      var b = document.getElementById(id); if(!b) return;
      b.style.background = c || ''; b.style.color = c ? '#fff' : ''; b.style.borderColor = c || '';
      b.style.fontWeight = c ? '900' : ''; b.style.boxShadow = c ? '0 0 8px ' + c : '';
      b.title = (c ? 'Return to where you followed the link from' : 'Return to previous screen') + '. Press and hold for the last five.';
    });
  }

  function jumpToRecorded(){
    var now = look() || here, v = trail.pop();
    // A plain stop that is the very place you are standing on would look like a dead button: pass over it.
    while(v && now && !v.color && !v.cardId && !v.then && keyOf(v) === keyOf(now)) v = trail.pop();
    save();
    paint();
    if(!v) return false;
    here = v; seen = null; acted = false;        // going back is never recorded
    var going = backTo(v);
    if(going === false) return false;
    if(v.then) Promise.resolve(going).then(function(ok){ if(ok !== false) v.then(); });
    return true;
  }

  // Back to a remembered place: false = no such board, otherwise true or a promise that settles once the board is up.
  function backTo(v){
    if(v.kind === 'SCREEN'){
      if(!(window.T2T && window.T2T.nav) || !document.getElementById(v.screen)) return false;
      window.T2T.nav(v.screen, false);
      return true;
    }
    if(v.kind === 'BRIEFING BOARD'){
      var bb = (window.T2TBriefingBoard && window.T2TBriefingBoard.jumpToTopic) ? window.T2TBriefingBoard.jumpToTopic(v.topicId) : null;
      if(v.cardId && window.FGBBGoThere && window.FGBBGoThere.glow) window.FGBBGoThere.glow(v.cardId);   // the Briefing Board keeps its own card glow (same look)
      return bb || true;
    }
    // A VISION board you were just on is already in memory: open it the way you got there, without asking the database first.
    var known = (v.kind === 'IDEA' && typeof _sboardAllRowsById !== 'undefined') ? _sboardAllRowsById[v.topicId] : null;
    if(known && !known.opens_as_sea && window.T2T && window.T2T.nav){
      window.T2T.nav('s-sea-of-ideas-cluster');
      _sboardIsPlanBoard = false; _sboardIsShareBoard = false;
      _sboardDrillInto(known);
      if(typeof _sboardSyncBoardKindChrome === 'function') _sboardSyncBoardKindChrome();
      if(v.cardId && window.FGGlow) window.FGGlow.show(['[data-idea-id="' + String(v.cardId).replace(/"/g,'') + '"]'], {strong:true});
      return true;
    }
    if(v.kind === 'IDEA' || v.kind === 'PLAN' || v.kind === 'SHARE'){
      var sbk = (window.T2TStoryboard && window.T2TStoryboard.jumpToProjectKind) ? window.T2TStoryboard.jumpToProjectKind(v.topicId, v.kind) : null;
      if(v.cardId && window.FGGlow) window.FGGlow.show(['[data-idea-id="' + String(v.cardId).replace(/"/g,'') + '"]'], {strong:true});   // here is where you came from
      return sbk || true;
    }
    // SEA OF IDEAS and the WISH TANK are one screen; it reads its topic from T2TShared.currentTopicId.
    if(v.kind === 'SEA' || v.kind === 'WISH'){
      if(window.T2TShared) window.T2TShared.currentTopicId = v.topicId || null;
      if(window.T2TMedia && window.T2TMedia.openIdeaSession) window.T2TMedia.openIdeaSession({ wish: v.kind === 'WISH' });
      return true;
    }
    return false;
  }

  /* ---- Press and hold: the last five screens ---- */
  var SHOW = 5, HOLD = 500;
  var list = null, timer = null, held = false;

  // The newest five different places behind you, each with where it sits in the history.
  function choices(){
    var now = look() || here, taken = {}, out = [];
    for(var i = trail.length - 1; i >= 0 && out.length < SHOW; i--){
      var p = trail[i], k = keyOf(p);
      if(taken[k] || (now && k === keyOf(now))) continue;
      taken[k] = true;
      out.push({ at: i, place: p });
    }
    return out;
  }

  // Named like the ID BAND: TOPIC then board type.
  async function nameOf(p){
    if(p.kind === 'SCREEN') return String(p.screen || '').replace(/^s-/,'').replace(/-/g,' ').toUpperCase();
    var row = null;
    if(p.topicId){
      row = (typeof _sboardAllRowsById !== 'undefined') ? _sboardAllRowsById[p.topicId] : null;
      var sb = window.T2T && window.T2T.sb;
      if(!row && sb){
        try{ row = (await sb.from('ideas').select('id,subject,text_content').eq('id', p.topicId).maybeSingle()).data; }catch(e){}
      }
    }
    var topic = row ? window.IDBand.rowName(row) : '';
    var board = window.IDBand.boardName ? window.IDBand.boardName(p.kind) : p.kind;
    return (topic ? topic + ' \u00b7 ' : '') + board;
  }

  function closeList(){ if(list){ list.remove(); list = null; } }

  async function openList(btn){
    closeList();
    var found = choices();
    var box = list = document.createElement('div');
    box.setAttribute('role','menu');
    box.style.cssText = 'position:fixed;z-index:2147483000;background:#fff;color:#222;border:1px solid #bbb;border-radius:8px;'
      + 'box-shadow:0 6px 24px rgba(0,0,0,.25);padding:4px;min-width:200px;max-width:min(320px,92vw);font:inherit;font-size:14px';
    var r = btn.getBoundingClientRect();
    box.style.top = (r.bottom + 4) + 'px';
    box.style.right = Math.max(4, window.innerWidth - r.right) + 'px';
    var names = await Promise.all(found.map(function(c){ return nameOf(c.place); }));
    if(list !== box) return;                     // closed, or opened again, while the names were being read
    found.forEach(function(c, n){
      var item = document.createElement('button');
      item.type = 'button'; item.setAttribute('role','menuitem');
      item.textContent = names[n];
      item.style.cssText = 'display:block;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;'
        + 'padding:9px 10px;cursor:pointer;border-radius:5px;border-left:4px solid ' + (c.place.color || 'transparent');
      item.onmouseenter = function(){ item.style.background = '#eee'; };
      item.onmouseleave = function(){ item.style.background = 'none'; };
      item.onclick = function(e){
        e.stopPropagation();
        closeList();
        trail.length = c.at + 1;                 // going that far back leaves the newer places behind
        jumpToRecorded();
      };
      box.appendChild(item);
    });
    if(!found.length){ box.textContent = 'Nothing to return to yet'; box.style.padding = '9px 10px'; }
    document.body.appendChild(box);   // outside the site's frame, so it lands right under the button
    if(window.FGPopup) window.FGPopup.beside(box, closeList, { leave: function(t){ return btn.contains(t); } });
  }

  function returnButton(t){
    var b = t && t.closest ? t.closest('button') : null;
    return b && RETURN_IDS.indexOf(b.id) !== -1 ? b : null;
  }
  function stopHold(){ clearTimeout(timer); timer = null; }

  var style = document.createElement('style');
  style.textContent = RETURN_IDS.map(function(id){ return '#' + id; }).join(',') + '{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}';
  document.head.appendChild(style);

  document.addEventListener('pointerdown', function(e){
    held = false; stopHold();
    var b = returnButton(e.target);
    if(!b || e.button > 0) return;
    closeList();
    timer = setTimeout(function(){ held = true; openList(b); }, HOLD);
  }, true);
  ['pointerup','pointercancel'].forEach(function(n){ document.addEventListener(n, stopHold, true); });
  document.addEventListener('pointerout', function(e){ var b = returnButton(e.target); if(b && !b.contains(e.relatedTarget)) stopHold(); }, true);
  // Letting go after a hold is not a tap; a tap while the list is up just closes it and goes back one.
  document.addEventListener('click', function(e){
    if(!returnButton(e.target)) return;
    if(held){ held = false; e.preventDefault(); e.stopPropagation(); return; }
    closeList();
  }, true);
  // Right click, and a phone's own long press, open the same list.
  document.addEventListener('contextmenu', function(e){
    var b = returnButton(e.target);
    if(!b) return;
    e.preventDefault();
    stopHold();
    if(!list) openList(b);
  }, true);

  ['pointerdown','keydown','drop','touchstart'].forEach(function(type){
    document.addEventListener(type, function(e){
      // Pressing RETURN itself is not "moving on".
      if(e.target && e.target.id && RETURN_IDS.indexOf(e.target.id) !== -1) return;
      acted = true;
    }, { capture: true, passive: true });
  });
  setInterval(tick, 250);

  window.IDBand.recordReturn = recordReturn;
  window.IDBand.jumpToRecorded = jumpToRecorded;
  window.IDBand.hasReturn = function(){ return !!trail.length; };
  window.IDBand.paintReturn = paint;
})();
