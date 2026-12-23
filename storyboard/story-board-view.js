/* ============================================================
   THE STORY BOARD (Dec 13 2026, Larry: "What if the STORY board IS the
   current LAYOUT structure?").

   Under the ID band: the story (story-layout-editor.js) is the whole board,
   and its buttons sit IN the ID band. STRATEGY opens a large popup over the
   screen holding the story's headers (Audience, Creative Intent and the
   rest), drawn by the same column builder as every board. Clicking a header
   opens it alone. Each screen opens the same way, onto its own header ("What
   I say", "Other ways to say it", "Open questions"), which SHOW never shows.
   ============================================================ */
(function(){
  var story = null;     // {id, topicId, name} while a STORY board's own page is up
  var strategy = false; // the STORY STRATEGY popup is open
  var opened = [];      // headers opened on their own, the latest last: {id, parent}
  var timer = null, watch = null, bar = null;
  var SCREEN = 'story-screen:';   // ideas.page_context of a screen's header
  var SCREEN_SUBBERS = ['What I say', 'Other ways to say it', 'Open questions'];

  function $(id){ return document.getElementById(id); }
  function sb(){ return window.T2T && window.T2T.sb; }
  function readOnly(){ return typeof _sboardIsReadOnly === 'function' && _sboardIsReadOnly(); }
  function onStory(){ return !!(story && String(T2TShared.currentTopicId) === String(story.id)); }

  function popped(){ return onStory() && (strategy || opened.length > 0); }

  function injectStyle(){
    if ($('fg-story-board-style')) return;
    var s = document.createElement('style');
    s.id = 'fg-story-board-style';
    var on = '#s-sea-of-ideas-cluster.sc-story ';
    var pop = '#s-sea-of-ideas-cluster.sc-story-pop ';
    s.textContent = ''
      + '#fg-story-host,#fg-story-pop,#fg-story-veil{display:none}'
      + on + '#fg-story-host{display:flex;flex-direction:column;flex:1;min-height:380px}'
      + on + '#sc-board-viewport{display:none!important}'
      // The popup: a veil over the story, a title bar, and the board's own window inside the frame.
      + on + '{position:relative}'
      + pop + '#fg-story-veil{display:block;position:absolute;left:0;right:0;bottom:0;top:var(--story-top,80px);background:rgba(10,24,42,.55);z-index:40}'
      + pop + '#fg-story-pop{display:flex;align-items:center;justify-content:space-between;gap:10px;position:absolute;left:3%;right:3%;top:calc(var(--story-top,80px) + 12px);height:48px;box-sizing:border-box;padding:0 10px 0 18px;background:#1a3a5c;color:#fff;border:2px solid #fff;border-bottom:0;border-radius:14px 14px 0 0;z-index:42}'
      + pop + '#sc-board-viewport{display:block!important;position:absolute!important;left:3%;width:94%!important;top:calc(var(--story-top,80px) + 60px);bottom:12px;height:auto!important;min-height:0!important;box-sizing:border-box;border:2px solid #fff;border-top:0;border-radius:0 0 14px 14px;box-shadow:0 14px 40px rgba(0,0,0,.4);z-index:41}'
      + pop + '#sc-board-wrap{padding:12px 0 0 12px}'
      + '#fg-story-pop b{font:700 18px "Playfair Display",Georgia,serif;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '#fg-story-pop button{flex:0 0 auto;font:700 16px Arial,sans-serif;color:#1a3a5c;background:#fff;border:0;border-radius:8px;width:34px;height:32px;cursor:pointer}'
      // The story's buttons in the ID band: beside the icons, or on their own line when the band is narrow.
      + '#fg-story-band.se-under{position:absolute;left:8px;right:8px;bottom:6px;justify-content:center}';
    document.head.appendChild(s);
  }

  function parts(screen){
    var viewport = $('sc-board-viewport');
    if (!viewport) return false;
    if (!$('fg-story-host')) {
      var veil = document.createElement('div'); veil.id = 'fg-story-veil';
      veil.addEventListener('click', function(){ strategy = false; opened = []; closed(); });
      var pop = document.createElement('div'); pop.id = 'fg-story-pop';
      pop.appendChild(document.createElement('b'));
      var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕';
      x.title = 'Close'; x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', function(){ if (opened.length) opened.pop(); else strategy = false; closed(); });
      pop.appendChild(x);
      var host = document.createElement('div'); host.id = 'fg-story-host';
      viewport.parentNode.insertBefore(host, viewport);
      viewport.parentNode.insertBefore(veil, viewport);
      viewport.parentNode.insertBefore(pop, viewport);
      // One click opens a header; a double click still opens its card back, as everywhere.
      screen.addEventListener('click', onClick);
      screen.addEventListener('dblclick', function(){ clearTimeout(timer); });
    }
    return true;
  }
  function closed(){
    redraw();
    if (!popped() && window.FGStoryEditor) FGStoryEditor.refreshCards();
  }

  function dress(){
    var screen = $('s-sea-of-ideas-cluster');
    if (!screen) return;
    screen.classList.toggle('sc-story', onStory());
    screen.classList.toggle('sc-story-pop', popped());
    var title = document.querySelector('#fg-story-pop b');
    if (title) {
      var row = opened.length ? _sboardAllRowsById[opened[opened.length - 1].id] : null;
      title.textContent = row ? (window.IDBand && IDBand.rowName(row)) || row.subject || '' : 'Story Strategy';
    }
    place();
    var b = bar && bar.querySelector('.se-strategy');
    if (b) b.classList.toggle('on', onStory() && strategy);
  }

  /* ---------- the story's buttons in the ID band ---------- */

  function band(el){
    bar = el;
    var side = document.querySelector('#s-sea-of-ideas-cluster .sc-hdr-side');
    if (side) side.insertBefore(el, side.firstChild);
    dress();
  }
  // Beside the icons when there is room for TOPIC, board type and buttons on one line; otherwise on a second line of the band.
  function place(){
    var area = $('sc-header-area'), side = document.querySelector('#s-sea-of-ideas-cluster .sc-hdr-side');
    if (!area || !side) return;
    var under = bar && bar.isConnected && onStory();
    var inSide = under && bar.parentNode === side;
    if (under) {
      if (watch) { watch.observe(bar); }
      var need = 40;   // the buttons' own width, not the width of the line they may be stretched over
      Array.prototype.forEach.call(bar.children, function(n){ need += n.offsetWidth + 6; });
      ['sc-idn', 'sc-session-wrap', 'sc-topic-wrap', 'sc-boardkind-wrap'].forEach(function(id){ var n = $(id); if (n) need += n.offsetWidth + 10; });
      Array.prototype.forEach.call(side.children, function(n){ if (n !== bar) need += n.offsetWidth + 6; });
      under = area.clientWidth > 0 && need > area.clientWidth;
      if (under) { if (inSide) area.appendChild(bar); bar.classList.add('se-under'); }
      else { if (bar.parentNode !== side) side.insertBefore(bar, side.firstChild); bar.classList.remove('se-under'); }
    }
    var room = under ? bar.offsetHeight + 8 : 0;
    var min = under ? (70 + room) + 'px' : '70px';
    if (area.style.minHeight !== min) area.style.minHeight = min;
    if ((area.getAttribute('data-reserve-bottom') || '0') !== String(room)) {
      area.setAttribute('data-reserve-bottom', String(room));
      window.dispatchEvent(new Event('resize'));   // the TOPIC and board type move up out of the way
    }
    var screen = $('s-sea-of-ideas-cluster');
    if (screen && onStory()) screen.style.setProperty('--story-top', (area.offsetTop + area.offsetHeight) + 'px');
  }
  function follow(){
    if (watch || !window.ResizeObserver) return;
    var queued = false;
    watch = new ResizeObserver(function(){
      if (queued) return; queued = true;
      requestAnimationFrame(function(){ queued = false; if (onStory()) place(); });
    });
    ['sc-header-area', 'sc-session-wrap', 'sc-topic-wrap', 'sc-boardkind-wrap'].forEach(function(id){ var n = $(id); if (n) watch.observe(n); });
  }

  // Called on every draw with the STORY board in view, or null on any other board.
  function sync(inView){
    var screen = $('s-sea-of-ideas-cluster');
    var here = inView && String(T2TShared.currentTopicId) === String(inView.id);
    if (!screen || !here || readOnly()) return leave();   // a read-only view shows the headers as an ordinary board
    injectStyle();
    if (!parts(screen)) return;
    if (!story || story.id !== inView.id) { opened = []; strategy = false; }
    story = inView;
    dress();
    follow();
    if (window.FGStoryEditor) FGStoryEditor.mount(story, $('fg-story-host'));
  }
  function leave(){
    story = null; opened = []; strategy = false; clearTimeout(timer);
    var screen = $('s-sea-of-ideas-cluster');
    if (screen) screen.classList.remove('sc-story', 'sc-story-pop');
    if (window.FGStoryEditor) FGStoryEditor.unmount();
    bar = null;
    place();
  }
  function remount(){
    if (onStory() && window.FGStoryEditor && !readOnly()) FGStoryEditor.mount(story, $('fg-story-host'));
  }
  function toggleStrategy(){
    if (!onStory()) return;
    strategy = !popped(); opened = [];
    closed();
  }

  /* ---------- what the board draws ---------- */

  // The header opened, if it is still where it was (not deleted or moved since).
  function openedRow(){
    while (opened.length) {
      var top = opened[opened.length - 1], row = _sboardAllRowsById[top.id];
      if (row && String(row.cluster_id) === String(top.parent)) return row;
      opened.pop();
    }
    return null;
  }
  function filterRow(list){
    if (!onStory()) return list;
    var row = openedRow(); dress();
    if (row) return [row];
    var pages = window.FGStoryEditor ? FGStoryEditor.pageIds(story.id) : null;
    // A screen's header stays with its screen. If the screen is deleted, it comes back here so nothing is lost.
    return list.filter(function(h){
      var mark = String(h.page_context || '');
      if (mark.indexOf(SCREEN) !== 0) return true;
      return !!pages && pages.indexOf(mark.slice(SCREEN.length)) < 0;
    });
  }
  function redraw(){
    dress();
    if (window.T2TStoryboardCamera) T2TStoryboardCamera.reset(false);
    renderSeaBoard(true);
  }

  /* ---------- opening a header ---------- */

  function onClick(e){
    if (!onStory() || !e.target.closest) return;
    if (!popped() || !e.target.closest('#sc-board-wrap')) return;
    var card = e.target.closest('[data-header-id]');
    if (!card && e.target.closest('.sc-pill')) card = e.target.closest('[data-col-lot]');   // the Parking Lot header
    if (!card) return;
    var id = card.getAttribute('data-header-id') || card.getAttribute('data-col-lot');
    clearTimeout(timer);
    if (e.detail > 1) return;
    timer = setTimeout(function(){
      if (document.querySelector('.sb-overlay.active')) return;   // a long press or a card back got there first
      openHeader(id);
    }, 300);
  }
  async function openHeader(id){
    if (!onStory()) return;
    var row = _sboardAllRowsById[id];
    if (!row || (opened.length && String(opened[opened.length - 1].id) === String(id))) return;
    // A link header opens its home, where the subject really lives.
    try{
      var res = await sb().from('ideas').select('home_id').eq('id', id).maybeSingle();
      var home = res.data && res.data.home_id && _sboardAllRowsById[res.data.home_id];
      if (home) row = home;
    }catch(err){ console.warn('Link check failed', err); }
    if (!onStory()) return;
    opened.push({ id: row.id, parent: row.cluster_id });
    redraw();
  }

  /* ---------- a screen's own header ---------- */

  function screenName(page, index){
    var first = (page.els || []).filter(function(e){ return e.type === 'text' && String(e.text).trim(); })[0];
    var words = first ? String(first.text).trim().split(/\s+/) : [];
    return words.length ? words.slice(0, 6).join(' ') : 'Screen ' + (index + 1);
  }
  var making = false;
  async function openScreen(page, index){
    if (!onStory() || making) return;
    making = true;
    var board = story.id, mark = SCREEN + page.id;
    try{
      var found = await sb().from('ideas').select('*').eq('cluster_id', board).eq('page_context', mark).limit(1);
      if (found.error) throw found.error;
      var row = found.data && found.data[0];
      if (!row) {
        var auth = await sb().auth.getSession();
        var user = auth.data && auth.data.session && auth.data.session.user;
        if (!user) throw new Error('not signed in');
        var color = (window.T2TStoryTemplate && T2TStoryTemplate.headerColor) || null;
        var base = { user_id: user.id, content_type: 'header', text_content: '', color: color, track_on_briefing_board: false };
        var made = await sb().from('ideas').insert(Object.assign({ subject: screenName(page, index), cluster_id: board, sort_order: 100 + index, page_context: mark }, base)).select().single();
        if (made.error) throw made.error;
        row = made.data;
        var subs = await sb().from('ideas').insert(SCREEN_SUBBERS.map(function(name, i){
          return Object.assign({ subject: name, cluster_id: row.id, sort_order: i }, base);
        })).select();
        if (subs.error) throw subs.error;
        (subs.data || []).forEach(function(r){ _sboardAllRowsById[r.id] = r; });
      }
      _sboardAllRowsById[row.id] = row;
      if (onStory() && story.id === board) { strategy = false; opened = [{ id: row.id, parent: row.cluster_id }]; redraw(); }
    }catch(err){
      console.error(err);
      window.alert('That screen could not be opened: ' + (err.message || 'try again'));
    }
    making = false;
  }

  window.FGStoryBoard = {
    sync: sync, remount: remount, filterRow: filterRow, band: band, strategy: toggleStrategy, openScreen: openScreen,
    onStory: onStory, opened: function(){ return onStory() && opened.length > 0; }
  };
})();
