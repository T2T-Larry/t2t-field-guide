/* ============================================================
   T2T HUB SCREEN -- what the open desktop shows in its middle.
   Oct 21 2026, Larry: "There are several additions to the T2T HUB
   CONTENTS which need to appear on the T2T HUB screen now." Mirrors the
   CONTENTS header of the T2T HUB topic on the VISION board:
     - T2T / Thoughts to Things
     - a visual symbol for each BOARD type, each one a weenie that travels
       to that board (same list and same opener as the tray's buttons)
   A topic hub (showTopicHub) is this same screen opened on any topic's headers; the Library button uses it.
   Shows only on the open desk: hidden while the Field Guide widget is
   open and while any full-screen board is up.
   ============================================================ */
(function(){
  var STYLE_ID = 't2t-hub-screen-style';
  var POS_KEY = 't2t_hubTilePositions';

  // Pictures that are not a single emoji. 'stage-curtains' is the STORY symbol (Oct 21 2026).
  var ICONS = {
    // Dec 12 2026, Larry: a fat blue question mark, drawn so it stays fat on every device.
    'question':
      '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">'
      + '<path d="M14 16c0-6 4.500-10 10.500-10S35 10 35 15.500c0 4-2 6-5 8.500-3.500 2.800-5 4.500-5 8.500" fill="none" stroke="#1e5bd8" stroke-width="9" stroke-linecap="round"/>'
      + '<circle cx="25" cy="42" r="5.500" fill="#1e5bd8"/>'
      + '</svg>',
    'stage-curtains':
      '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">'
      + '<rect x="3" y="4" width="42" height="6" rx="2" fill="#6e1824"/>'
      + '<rect x="9" y="10" width="30" height="28" fill="#f6ecd2"/>'
      + '<circle cx="24" cy="24" r="4" fill="#f2b632"/>'
      + '<path d="M5 10h15c-1 9-3 18-10 30H5z" fill="#b3263a"/>'
      + '<path d="M43 10H28c1 9 3 18 10 30h5z" fill="#b3263a"/>'
      + '<path d="M11 10c0 10-1 19-3 30M16 10c0 10-1 19-5 30M37 10c0 10 1 19 3 30M32 10c0 10 1 19 5 30" stroke="#7d1a2a" stroke-width="1.3" fill="none"/>'
      + '<rect x="3" y="38" width="42" height="6" rx="1.5" fill="#8a5a2b"/>'
      + '</svg>'
  };

  function injectStyle(){
    if (document.getElementById(STYLE_ID)) return;
    var rules = ''
      + '#t2t-hub-screen{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);'
      +   'z-index:1;width:min(640px,calc(100vw - 460px));min-width:360px;display:flex;flex-direction:column;'
      +   'align-items:center;gap:22px;user-select:none;-webkit-user-select:none}'
      + '#t2t-hub-screen .hub-title{font-family:"Playfair Display",Georgia,serif;font-weight:700;'
      +   'font-size:min(9vw,84px);letter-spacing:0.12em;line-height:1;color:rgba(0,0,0,.55)}'
      + '#t2t-hub-screen .hub-sub{font-family:"Playfair Display",Georgia,serif;font-size:min(2.6vw,24px);'
      +   'letter-spacing:0.08em;color:rgba(0,0,0,.45);margin-top:-12px}'
      + '#t2t-hub-screen .hub-boards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;width:100%}'
      + '#t2t-hub-screen .hub-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;'
      +   'gap:6px;padding:16px 8px;background:rgba(255,255,255,.7);border:1.5px solid rgba(0,0,0,.18);'
      +   'border-radius:14px;cursor:pointer;font-family:inherit;color:#1a3a5c;'
      +   'box-shadow:0 2px 8px rgba(0,0,0,.12);transition:transform .12s,box-shadow .12s}'
      + '#t2t-hub-screen .hub-tile:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(0,0,0,.2);background:#fff}'
      + '#t2t-hub-screen .hub-tile.hub-locked{filter:grayscale(1);opacity:.35;cursor:default;box-shadow:none;transform:none}'
      + '#t2t-hub-screen .hub-symbol{font-size:40px;line-height:1;display:flex;align-items:center;justify-content:center;height:44px}'
      + '#t2t-hub-screen .hub-move{touch-action:none;cursor:grab}'
      + '#t2t-hub-screen .hub-dragging{cursor:grabbing;z-index:5;box-shadow:0 10px 24px rgba(0,0,0,.3);transition:none!important}'
      + '#t2t-hub-screen .hub-name{font-size:15px;font-weight:700;letter-spacing:0.06em}'
    // Oct 21 2026: a topic hub (the Library, and any topic later) is the SAME hub look in an overlay -- one set of rules, copied for its own root.
    var topicRules = rules.split('#t2t-hub-screen').join('#t2t-topic-hub .hub-inner');
    var css = rules + topicRules
      + '#t2t-topic-hub{position:fixed;inset:0;z-index:9000;background:#efe8d6;display:flex;align-items:center;justify-content:center}'
      + '#t2t-topic-hub .hub-inner{z-index:1}'
      // The Notebook sits on the desk, not on a hub (Oct 21 2026: it showed up over the Library hub).
      + 'body:has(#t2t-topic-hub) #sz-notebook{display:none!important}'
      // Only on the open desk: not under the Field Guide widget, not over a full-screen board.
      + 'body:not(.t2t-desk-closed) #t2t-hub-screen,body:not(.t2t-desk-closed) #t2t-hub-help,'
      +   'body:has(#fg-root.isx-full) #t2t-hub-screen,body:has(#fg-root.isx-full) #t2t-hub-help,'
      +   'body:has(#t2t-topic-hub) #t2t-hub-help,'
      +   'body.t2t-bare-screen #t2t-hub-screen,body.t2t-bare-screen #t2t-hub-help{display:none!important}'
      // The COMPASS guide button: upper right, in the same row as the gear and the sign-out X (Oct 21 2026: a compass anywhere means guidance).
      + '#t2t-hub-help{position:fixed;top:16px;right:110px;z-index:5;width:36px;height:36px;padding:0;background:#fff;'
      +   'border:1.5px solid #1a3a5c;border-radius:50%;cursor:pointer;font-family:inherit;font-size:20px;line-height:1;color:#1a3a5c}'
      + '#t2t-hub-help:hover{background:#eef4fb}'
      + '#t2t-hub-help-card{position:fixed;inset:0;z-index:100000;background:rgba(20,40,70,.5);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box}'
      + '#t2t-hub-help-card .hh-card{background:#fff;border:3px solid #1a3a5c;box-shadow:0 10px 40px rgba(0,0,0,.4);width:min(520px,100%);padding:22px 26px;box-sizing:border-box;position:relative;color:#1a3a5c}'
      + '#t2t-hub-help-card .hh-title{font-family:"Playfair Display",Georgia,serif;font-size:24px;font-weight:700;margin:0 0 10px}'
      + '#t2t-hub-help-card .hh-line{font-size:16px;line-height:1.5;margin:0 0 8px}'
      + '#t2t-hub-help-card .hh-x{position:absolute;top:8px;right:10px;border:none;background:none;font-size:20px;cursor:pointer;color:#1a3a5c}'
      // Oct 21 2026, Larry: no Notebook on the T2T HUB. (The sign-out X stays: it is how you leave.)
      + 'body.t2t-desk-closed:not(.t2t-bare-screen):not(:has(#fg-root.isx-full)) #sz-notebook{display:none!important}'
      // The hub carries its own T2T title, so the faint embossed one steps aside when it shows.
      + 'body.t2t-desk-closed:not(.t2t-bare-screen) #sz-t2t-watermark{display:none}';
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = css;
    document.head.appendChild(style);
  }

  function toast(msg){
    if (window.T2T && window.T2T.toast) { window.T2T.toast(msg); return; }
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:72px;left:50%;transform:translateX(-50%);background:rgba(10,74,56,.92);color:#fff;padding:8px 18px;border-radius:18px;z-index:10050;font-size:14px';
    document.body.appendChild(t);
    setTimeout(function(){ t.remove(); }, 2200);
  }

  /* Every button on the HUB can be moved: drag it anywhere and it stays there (saved on this device).
     A plain click still goes to the board; a drag of more than a few pixels is a move, not a click. */
  function loadPositions(){ try{ return JSON.parse(localStorage.getItem(POS_KEY)) || {}; }catch(e){ return {}; } }
  function savePosition(id, dx, dy){
    var all = loadPositions(); all[id] = [dx, dy];
    try{ localStorage.setItem(POS_KEY, JSON.stringify(all)); }catch(e){}
  }
  function makeMovable(el, id, onClick){
    var pos = loadPositions()[id] || [0, 0];
    var dx = pos[0], dy = pos[1], startX = 0, startY = 0, baseDx = 0, baseDy = 0, moved = false, down = false;
    function apply(){ el.style.transform = (dx || dy) ? 'translate(' + dx + 'px,' + dy + 'px)' : ''; }
    apply();
    el.addEventListener('pointerdown', function(e){
      if (e.button !== undefined && e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startY = e.clientY; baseDx = dx; baseDy = dy;
      try{ el.setPointerCapture(e.pointerId); }catch(err){}
    });
    el.addEventListener('pointermove', function(e){
      if (!down) return;
      var mx = e.clientX - startX, my = e.clientY - startY;
      if (!moved && Math.abs(mx) + Math.abs(my) < 6) return;
      moved = true; el.classList.add('hub-dragging');
      dx = baseDx + mx; dy = baseDy + my; apply();
    });
    function end(){
      if (!down) return;
      down = false; el.classList.remove('hub-dragging');
      if (moved) savePosition(id, dx, dy);
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', function(e){
      if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); return; }
      if (el.classList.contains('hub-locked')) { toast('More opens after your first idea.'); return; }
      onClick();
    });
  }

  /* FIRST VISIT (Dec 12 2026, Larry: "A first timer should only be able to click the What is T2T? button.
     The rest could be grayed, showing there will be more later"). A first visit = the person has made no
     card of their own yet (headers the site creates for a new account do not count). Their first card
     opens everything. Add ?firstvisit to the address to preview it. If the check cannot run, nothing is locked. */
  var PREVIEW = /[?&]firstvisit\b/.test(window.location.search);
  /* Reaching the Sea of Ideas from the What is T2T? story opens that button for good (Dec 12 2026, Larry:
     "forever for that person"). Remembered on the person's account, so it follows them to any device;
     the ?firstvisit preview starts locked every time and saves nothing. */
  var SEA_OPEN = 't2t_sea_open';
  var introSeen = false;
  function lockTile(t, locked){
    t.classList.toggle('hub-locked', locked);
    t.setAttribute('aria-disabled', locked ? 'true' : 'false');
  }
  function setLocked(wrap, locked){
    wrap.querySelectorAll('.hub-tile').forEach(function(t){
      var id = t.getAttribute('data-hub-id');
      if (id === 'hub-intro') return;
      lockTile(t, locked && !(introSeen && id === 'hub-sea'));
    });
  }
  function introDone(question){
    introSeen = true;
    var sb = window.T2T && window.T2T.sb;
    if (!PREVIEW && sb) {
      var meta = {}; meta[SEA_OPEN] = true;
      sb.auth.updateUser({ data: meta }).then(function(r){ if (r.error) console.error('Could not remember the open Sea of Ideas', r.error); });
    }
    var sea = document.querySelector('#t2t-hub-screen [data-hub-id="hub-sea"]');
    if (!sea) return;
    lockTile(sea, false);
    if (window.T2TShared) window.T2TShared.isxPrompt = question || '';
    openWantSea(sea);
  }
  /* Dec 17 2026 (Larry): the story lands on the Sea of Ideas of the person's own "What do you want?" topic.
     If that cannot be opened, the Sea of Ideas button's usual door still gets them to a Sea. */
  async function openWantSea(sea){
    var spin = window.T2T;
    try{
      if (spin && spin.showTravelSpinner) spin.showTravelSpinner();
      var topicId = await window.T2TData.ensureWantTopic();
      if (await window.IDBand.goToBoard('SEA', topicId)) return;
    }catch(e){
      console.error('Could not open What do you want? Sea of Ideas', e);
    }
    sea.click();
  }
  async function hasOwnCard(){
    var sb = window.T2T && window.T2T.sb;
    if (!sb) return null;
    var s = await sb.auth.getSession();
    var user = s && s.data && s.data.session && s.data.session.user;
    if (!user) return null;
    if (!PREVIEW && user.user_metadata && user.user_metadata[SEA_OPEN]) introSeen = true;
    var r = await sb.from('ideas').select('id').eq('user_id', user.id).neq('content_type', 'header').limit(1);
    if (r.error || !r.data) return null;
    return r.data.length > 0;
  }
  function watchFirstVisit(wrap){
    if (PREVIEW) { setLocked(wrap, true); return; }
    var busy = false, done = false, timer = null;
    async function check(){
      // only while the home screen is actually showing
      if (busy || done || window.getComputedStyle(wrap).display === 'none') return;
      busy = true;
      try{
        var has = await hasOwnCard();
        if (has === true) { done = true; setLocked(wrap, false); clearInterval(timer); }
        else if (has === false) setLocked(wrap, true);
      }catch(e){ console.error('HUB first visit check failed', e); }
      busy = false;
    }
    timer = setInterval(check, 3000);
    check();
  }

  /* One tile, used by the T2T HUB and by every topic hub. */
  function makeTile(e){
    var tile = document.createElement('button');
    tile.type = 'button'; tile.className = 'hub-tile hub-move'; tile.title = 'Go to ' + e.label + ' (drag to move)';
    tile.setAttribute('data-hub-id', e.id);
    var sym = document.createElement('span'); sym.className = 'hub-symbol';
    if (typeof e.symbol === 'string' && e.symbol.indexOf('icon:') === 0) sym.innerHTML = ICONS[e.symbol.slice(5)] || '';
    else sym.textContent = e.symbol || '';
    var name = document.createElement('span'); name.className = 'hub-name'; name.textContent = e.label;
    tile.appendChild(sym); tile.appendChild(name);
    makeMovable(tile, e.id, e.go);
    return tile;
  }

  /* A topic hub: the same hub screen, opened on any topic whose children are headers (Oct 21 2026: the Library button).
     opts = { title, sub, items: [{ id, symbol, label, go }] }. The ID BAND's HOME (or Esc) returns to the T2T HUB. */
  function closeTopicHub(){
    var el = document.getElementById('t2t-topic-hub');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    document.removeEventListener('keydown', onTopicKey, true);
  }
  function onTopicKey(e){ if (e.key === 'Escape') { e.stopPropagation(); closeTopicHub(); } }
  function showTopicHub(opts){
    injectStyle();
    closeTopicHub();
    var ov = document.createElement('div'); ov.id = 't2t-topic-hub';
    // The ID BAND, same as every board (Oct 21 2026, Larry: "ALL BOARDS now means even the HUBS"): identity top-left,
    // TOPIC and board type centered, the icon row top-right ending in HOME. Built with the board band's own classes and rules.
    var band = document.createElement('div'); band.className = 'hub-band';
    band.style.cssText = 'position:absolute;top:0;left:0;right:0;background:#1a3a5c;padding:10px 16px 4px;min-height:70px;box-sizing:border-box;border-bottom:1px solid rgba(255,255,255,.15)';
    var idn = document.createElement('div'); idn.className = 'sc-idn';
    var who = document.createElement('div'); who.className = 'sc-traveler-eyebrow';
    var member = (window.T2T && window.T2T.getMember) ? window.T2T.getMember() : null;
    who.textContent = member && member.display_name ? member.display_name : '';
    idn.appendChild(who);
    var mid = document.createElement('div');
    mid.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:14px';
    var topicBox = document.createElement('div'); topicBox.id = 'hub-topic-box'; topicBox.textContent = opts.title || '';
    var kindBox = document.createElement('div'); kindBox.id = 'hub-board-kind-trigger'; kindBox.className = 'sc-cdrop-trigger'; kindBox.textContent = 'HUB';
    mid.appendChild(topicBox); mid.appendChild(kindBox);
    var side = document.createElement('div'); side.className = 'sc-hdr-side';
    side.style.cssText = 'position:absolute;top:10px;right:16px;display:flex;flex-direction:row;gap:6px;align-items:flex-end';
    var home = document.createElement('button'); home.type = 'button'; home.className = 'sc-hdr-btn-muted sc-hdr-btn-icon';
    home.id = 'hub-home'; home.title = 'T2T HUB (home)'; home.setAttribute('aria-label', 'Home'); home.textContent = '\uD83C\uDFE0';
    home.addEventListener('click', function(){ closeTopicHub(); if (window.T2T && window.T2T.goHome) window.T2T.goHome(); });
    side.appendChild(home);
    band.appendChild(idn); band.appendChild(mid); band.appendChild(side);
    var inner = document.createElement('div'); inner.className = 'hub-inner';
    if (opts.sub) { var sub = document.createElement('div'); sub.className = 'hub-sub'; sub.textContent = opts.sub; inner.appendChild(sub); }
    var grid = document.createElement('div'); grid.className = 'hub-boards';
    (opts.items || []).forEach(function(it){
      grid.appendChild(makeTile({ id: 'topic-' + it.id, symbol: it.symbol, label: it.label, go: function(){ closeTopicHub(); it.go(); } }));
    });
    inner.appendChild(grid);
    ov.appendChild(band); ov.appendChild(inner);
    document.body.appendChild(ov);
    document.addEventListener('keydown', onTopicKey, true);
  }

  /* GUIDE: the visible compass in the upper right of the T2T HUB. One sentence per line; Larry edits the words. */
  var HELP_LINES = [
    'Each symbol is a door: tap one to go to that board.',
    'Drag any symbol to where you want it; it stays there on this device.',
    'The Library book opens a hub of the Library headers.',
    'On every board, the home symbol (top right) brings you back here.'
  ];
  function closeHelp(){
    var el = document.getElementById('t2t-hub-help-card');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    document.removeEventListener('keydown', onHelpKey, true);
  }
  function onHelpKey(e){ if (e.key === 'Escape') { e.stopPropagation(); closeHelp(); } }
  function openHelp(){
    closeHelp();
    var ov = document.createElement('div'); ov.id = 't2t-hub-help-card';
    var card = document.createElement('div'); card.className = 'hh-card';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'hh-x'; x.textContent = '\u2715'; x.title = 'Close'; x.addEventListener('click', closeHelp);
    var h = document.createElement('div'); h.className = 'hh-title'; h.textContent = 'Your guide to the T2T HUB';
    card.appendChild(x); card.appendChild(h);
    HELP_LINES.forEach(function(t){ var p = document.createElement('p'); p.className = 'hh-line'; p.textContent = t; card.appendChild(p); });
    ov.appendChild(card);
    FGPopup.over(ov, function(){ closeHelp(); });
    document.body.appendChild(ov);
    document.addEventListener('keydown', onHelpKey, true);
  }

  function build(){
    if (document.getElementById('t2t-hub-screen')) return;
    var sys = window.DrawerSystem;
    if (!sys || !sys.hubBoards || !sys.openHubBoard) return;
    injectStyle();
    var wrap = document.createElement('div');
    wrap.id = 't2t-hub-screen';

    var title = document.createElement('div'); title.className = 'hub-title'; title.textContent = 'T2T';
    var sub = document.createElement('div'); sub.className = 'hub-sub'; sub.textContent = 'Thoughts to Things';
    wrap.appendChild(title); wrap.appendChild(sub);

    var grid = document.createElement('div'); grid.className = 'hub-boards';
    var entries = sys.hubBoards.map(function(e){
      return { id: e.id, symbol: e.symbol, label: e.label, go: function(){ sys.openHubBoard(e); } };
    });
    // The Library: a book that opens the read-only Library view (its ID BAND has the home button to leave it).
    entries.push({ id: 'hub-library', symbol: '\uD83D\uDCDA', label: 'Library', go: function(){
      if (window.T2TLibraryView && window.T2TLibraryView.openHub) window.T2TLibraryView.openHub();
      else toast('The Library had trouble opening -- please try again.');
    } });
    // Center of the grid (Dec 12 2026, Larry): What is T2T? opens the opening story (engine/intro-story.js).
    entries.splice(4, 0, { id: 'hub-intro', symbol: 'icon:question', label: 'What is T2T?', go: function(){
      if (window.T2TIntro) window.T2TIntro.open();
      else toast('The introduction had trouble opening -- please try again.');
    } });
    entries.forEach(function(e){ grid.appendChild(makeTile(e)); });
    wrap.appendChild(grid);

    document.body.insertBefore(wrap, document.body.children[1] || null);
    watchFirstVisit(wrap);

    var help = document.createElement('button');
    help.type = 'button'; help.id = 't2t-hub-help'; help.textContent = '\uD83E\uDDED'; help.title = 'Guide'; help.setAttribute('aria-label', 'Guide');
    help.addEventListener('click', openHelp);
    document.body.appendChild(help);
    // Sit just left of the gear, wherever the gear is (same row, same size).
    function placeGuide(){
      var g = document.getElementById('sz-gear');
      if (!g) return;
      var r = g.getBoundingClientRect();
      if (!r.width) return;
      help.style.top = r.top + 'px'; help.style.right = (window.innerWidth - r.left + 8) + 'px';
      help.style.width = r.width + 'px'; help.style.height = r.height + 'px';
    }
    placeGuide(); setTimeout(placeGuide, 500); setTimeout(placeGuide, 2000);
    window.addEventListener('resize', placeGuide);
  }

  window.T2THubScreen = { build: build, introDone: introDone, showTopicHub: showTopicHub, closeTopicHub: closeTopicHub };
})();
