/* ============================================================
   THE STORY BOARD (Dec 13 2026, Larry: "What if the STORY board IS the
   current LAYOUT structure?").

   Under the ID band: the story (story-layout-editor.js) is the focus, and
   its headers sit small in one row below. They are ordinary headers, drawn
   by the same column builder as every board. Clicking one opens that one
   header with its subbers; closing comes back to the story. Each screen
   opens the same way, onto its own header ("What I say", "Other ways to
   say it", "Open questions"), which SHOW never shows.
   ============================================================ */
(function(){
  var story = null;     // {id, topicId, name} while a STORY board's own page is up
  var opened = [];      // headers opened from it, the latest last: {id, parent}
  var timer = null;
  var SCREEN = 'story-screen:';   // ideas.page_context of a screen's header
  var SCREEN_SUBBERS = ['What I say', 'Other ways to say it', 'Open questions'];

  function $(id){ return document.getElementById(id); }
  function sb(){ return window.T2T && window.T2T.sb; }
  function readOnly(){ return typeof _sboardIsReadOnly === 'function' && _sboardIsReadOnly(); }
  function onStory(){ return !!(story && String(T2TShared.currentTopicId) === String(story.id)); }

  function injectStyle(){
    if ($('fg-story-board-style')) return;
    var s = document.createElement('style');
    s.id = 'fg-story-board-style';
    s.textContent = ''
      + '#fg-story-host,#fg-story-row,#fg-story-back{display:none}'
      + '.sc-story-home #fg-story-host{display:flex;flex-direction:column;flex:1;min-height:380px}'
      + '.sc-story-home #fg-story-row{display:block;flex:0 0 auto;overflow:auto;max-height:28%;padding:4px 10px 8px;border-top:1px solid rgba(26,58,92,.25)}'
      + '.sc-story-home #sc-board-viewport{display:none!important}'
      + '#fg-story-row #sc-groups-wrap{zoom:.62;width:max-content;margin:0 auto}'
      // In the row a header is just its own card: the subbers show when it is opened.
      + '#fg-story-row [data-col-id]>div:not(.sc-pill),#fg-story-row [data-col-lot]>div:not(.sc-pill){display:none!important}'
      + '#fg-story-row .sc-add-header-tile{color:#1a3a5c!important;border-color:#1a3a5c!important}'
      + '.sc-story-open #fg-story-back{display:flex;justify-content:center;padding:8px}'
      + '#fg-story-back button{font:700 13px "Playfair Display",Georgia,serif;color:#1a3a5c;background:#fff;border:2px solid #1a3a5c;border-radius:10px;padding:7px 18px;cursor:pointer}';
    document.head.appendChild(s);
  }

  function parts(screen){
    var viewport = $('sc-board-viewport');
    if (!viewport) return false;
    if (!$('fg-story-host')) {
      var back = document.createElement('div'); back.id = 'fg-story-back';
      var b = document.createElement('button'); b.type = 'button';
      b.addEventListener('click', function(){ opened.pop(); redraw(); if (!opened.length && window.FGStoryEditor) FGStoryEditor.refreshCards(); });
      back.appendChild(b);
      var host = document.createElement('div'); host.id = 'fg-story-host';
      var row = document.createElement('div'); row.id = 'fg-story-row';
      viewport.parentNode.insertBefore(back, viewport);
      viewport.parentNode.insertBefore(host, viewport);
      viewport.parentNode.insertBefore(row, viewport.nextSibling);
      // One click opens a header; a double click still opens its card back, as everywhere.
      screen.addEventListener('click', onClick);
      screen.addEventListener('dblclick', function(){ clearTimeout(timer); });
    }
    return true;
  }

  function dress(){
    var screen = $('s-sea-of-ideas-cluster');
    if (!screen) return;
    var open = onStory() && opened.length > 0;
    screen.classList.toggle('sc-story-home', onStory() && !open);
    screen.classList.toggle('sc-story-open', open);
    var b = document.querySelector('#fg-story-back button');
    if (b) b.textContent = opened.length > 1 ? '✕ Close' : '✕ Back to the story';
  }

  // Called on every draw with the STORY board in view, or null on any other board.
  function sync(inView){
    var screen = $('s-sea-of-ideas-cluster');
    var here = inView && String(T2TShared.currentTopicId) === String(inView.id);
    if (!screen || !here) return leave();
    injectStyle();
    if (!parts(screen)) return;
    if (!story || story.id !== inView.id) opened = [];
    story = inView;
    dress();
    if (window.FGStoryEditor && !readOnly()) FGStoryEditor.mount(story, $('fg-story-host'));
  }
  function leave(){
    story = null; opened = []; clearTimeout(timer);
    var screen = $('s-sea-of-ideas-cluster');
    if (screen) screen.classList.remove('sc-story-home', 'sc-story-open');
    var row = $('fg-story-row'); if (row) row.textContent = '';
    if (window.FGStoryEditor) FGStoryEditor.unmount();
  }
  function remount(){
    if (onStory() && window.FGStoryEditor && !readOnly()) FGStoryEditor.mount(story, $('fg-story-host'));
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
  function place(groups){
    var holder = $('fg-story-row');
    if (!holder) return;
    holder.textContent = '';
    if (onStory() && !opened.length) holder.appendChild(groups);
  }
  function redraw(){
    dress();
    if (window.T2TStoryboardCamera) T2TStoryboardCamera.reset(false);
    renderSeaBoard(true);
  }
  function screensChanged(){ if (onStory() && !opened.length && typeof renderSeaBoard === 'function') setTimeout(function(){ renderSeaBoard(true); }, 0); }

  /* ---------- opening a header ---------- */

  function onClick(e){
    if (!onStory() || !e.target.closest) return;
    var area = e.target.closest('#fg-story-row, #sc-board-wrap');
    if (!area) return;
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
      if (onStory() && story.id === board) { opened = [{ id: row.id, parent: row.cluster_id }]; redraw(); }
    }catch(err){
      console.error(err);
      window.alert('That screen could not be opened: ' + (err.message || 'try again'));
    }
    making = false;
  }

  window.FGStoryBoard = {
    sync: sync, remount: remount, filterRow: filterRow, place: place, openScreen: openScreen,
    screensChanged: screensChanged, onStory: onStory, opened: function(){ return onStory() && opened.length > 0; }
  };
})();
