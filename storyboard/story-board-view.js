/* ============================================================
   THE STORY BOARD (Dec 28 2026, Larry: "A STORY board holds a single
   story, with permanent tabs under the topic on the ID BAND: AUDIENCE,
   CREATIVE INTENT, CONTENT, MEDIA and PRESENTATION.")

   The first four tabs show that part of the story's headers, drawn by the
   same column builder as every board. PRESENTATION is the screens
   (story-layout-editor.js), built from CONTENT (story-content.js). (+)
   adds another story; two or more stories open from a hub (story-hub.js).
   ============================================================ */
(function(){
  var story = null;     // {id, topicId, name} while a STORY board's own page is up
  var tab = 'content';
  var screenHead = null; // a screen's own notes header, open on its own
  var bar = null, tabs = null, tools = null, watch = null, counted = null;
  var SCREEN = 'story-screen:';   // ideas.page_context of a screen's header
  var SCREEN_SUBBERS = ['What I say', 'Other ways to say it', 'Open questions'];
  var TABS = [['audience','AUDIENCE','Audience'], ['intent','CREATIVE INTENT','Creative Intent'], ['content','CONTENT',null], ['media','MEDIA','Media'], ['show','PRESENTATION',null]];
  var SESSION_LOG = '6ec93e6d-52bb-4d63-ad43-343c2b6c8596';   // kept on a STORY board, but it is a diary, not a story

  function $(id){ return document.getElementById(id); }
  function sb(){ return window.T2T && window.T2T.sb; }
  function readOnly(){ return typeof _sboardIsReadOnly === 'function' && _sboardIsReadOnly(); }
  function onStory(){ return !!(story && String(T2TShared.currentTopicId) === String(story.id)); }
  function title(row){ return String((window.IDBand && IDBand.rowName(row)) || row.subject || row.text_content || '').trim(); }
  function headers(){
    return Object.keys(_sboardAllRowsById).map(function(id){ return _sboardAllRowsById[id]; })
      .filter(function(r){ return r && story && r.content_type === 'header' && String(r.cluster_id) === String(story.id); });
  }
  // A story board has an Audience or a Creative Intent, or nothing but its Parking Lot yet.
  function isStory(id){
    if (id === SESSION_LOG) return false;
    var mine = Object.keys(_sboardAllRowsById).map(function(k){ return _sboardAllRowsById[k]; })
      .filter(function(r){ return r && r.content_type === 'header' && String(r.cluster_id) === String(id) && title(r).toUpperCase() !== 'PARKING LOT'; });
    return !mine.length || mine.some(function(h){ var t = FGStoryContent.tabOf(h); return t === 'audience' || t === 'intent'; });
  }

  function injectStyle(){
    if ($('fg-story-board-style')) return;
    var s = document.createElement('style');
    s.id = 'fg-story-board-style';
    var show = '#s-sea-of-ideas-cluster.sc-story-show ';
    s.textContent = ''
      + '#fg-story-host{display:none}'
      + show + '#fg-story-host{display:flex;flex-direction:column;flex:1;min-height:380px}'
      + show + '#sc-board-viewport{display:none!important}'
      // Dec 29 2026 (Larry: "make the tabs look more like tabs on file folders"): manila tabs standing on the folder's edge; the open one comes forward.
      + '#fg-story-bar{position:absolute;left:8px;right:8px;bottom:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:4px 14px}'
      + '#s-sea-of-ideas-cluster #sc-header-area.fg-story-folder::after{content:"";position:absolute;left:0;right:0;bottom:-5px;height:5px;background:#f6e3ae}'
      + '#fg-story-tabs{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:2px;padding:0 8px}'
      + '#fg-story-tabs button{position:relative;font:700 calc(11px * var(--fg-text-scale,1)) Arial,Helvetica,sans-serif;letter-spacing:.5px;color:#5a4820;background:#d9bd7c;border:0;border-radius:0;min-height:28px;margin:0 3px;padding:0 14px;cursor:pointer;white-space:nowrap;isolation:isolate}'
      // The slanted, round-shouldered shape of a folder tab, drawn behind the word.
      + '#fg-story-tabs button::before{content:"";position:absolute;z-index:-1;left:-6px;right:-6px;top:0;bottom:0;background:inherit;border-radius:8px 8px 0 0;transform:perspective(60px) rotateX(9deg);transform-origin:bottom}'
      + '#fg-story-tabs button{background:transparent}'
      + '#fg-story-tabs button::before{background:#d9bd7c;box-shadow:inset 0 1px 0 rgba(255,255,255,.5)}'
      + '#fg-story-tabs button:hover::before{background:#e8d093}'
      + '#fg-story-tabs button.on{min-height:34px;color:#1a3a5c;z-index:1}'
      + '#fg-story-tabs button.on::before{background:#f6e3ae}'
      + '#fg-story-bar>button{font:700 calc(11px * var(--fg-text-scale,1)) Arial,Helvetica,sans-serif;color:#fff;background:transparent;border:1px solid rgba(255,255,255,.6);border-radius:7px;min-height:28px;margin-bottom:4px;padding:0 10px;cursor:pointer;white-space:nowrap}'
      + '#fg-story-bar>button.plus{border-style:dashed;border-radius:50%;width:28px;padding:0;font-size:16px}'
      + '#fg-story-tools{display:flex;justify-content:center;margin-bottom:4px}'
      + '#fg-story-tools:empty{display:none}';
    document.head.appendChild(s);
  }

  function parts(){
    var viewport = $('sc-board-viewport'), area = $('sc-header-area');
    if (!viewport || !area) return false;
    if (!$('fg-story-host')) {
      var host = document.createElement('div'); host.id = 'fg-story-host';
      viewport.parentNode.insertBefore(host, viewport);
    }
    return true;
  }
  function button(text, label, fn, cls){
    var b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.title = label; b.setAttribute('aria-label', label);
    if (cls) b.className = cls;
    b.addEventListener('click', function(e){ e.stopPropagation(); fn(); });
    return b;
  }

  /* ---------- the tabs under the topic, in the ID band ---------- */

  function draw(){
    var area = $('sc-header-area');
    if (!area) return;
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'fg-story-bar';
      tabs = document.createElement('div'); tabs.id = 'fg-story-tabs';
      tools = document.createElement('div'); tools.id = 'fg-story-tools';
    }
    if (bar.parentNode !== area) area.appendChild(bar);
    area.classList.add('fg-story-folder');
    bar.textContent = ''; tabs.textContent = '';
    var many = counted && counted.topic === story.topicId && counted.n > 1;
    if (many) bar.appendChild(button('‹ STORIES', 'All the stories on this topic', function(){ FGStoryHub.open(story.topicId); }));
    TABS.forEach(function(t){
      var on = tab === t[0] && !screenHead;
      tabs.appendChild(button(t[1], t[1], function(){ pick(t[0]); }, on ? 'on' : ''));
    });
    bar.appendChild(tabs);
    if (screenHead) bar.appendChild(button('‹ BACK TO THE SCREEN', 'Back to the screens', function(){ pick('show'); }));
    bar.appendChild(button('+', 'Add another story', function(){ FGStoryHub.add(story.topicId); }, 'plus'));
    if (tab === 'show') bar.appendChild(tools);
    place();
  }
  // The tabs take their own line at the bottom of the band; TOPIC and board type move up out of the way.
  function place(){
    var area = $('sc-header-area');
    if (!area) return;
    var on = !!(bar && bar.isConnected && onStory());
    var room = on ? bar.offsetHeight + 8 : 0;
    var min = (70 + room) + 'px';
    if (area.style.minHeight !== min) area.style.minHeight = min;
    if ((area.getAttribute('data-reserve-bottom') || '0') !== String(room)) {
      area.setAttribute('data-reserve-bottom', String(room));
      window.dispatchEvent(new Event('resize'));
    }
  }
  function follow(){
    if (watch || !window.ResizeObserver) return;
    var queued = false;
    watch = new ResizeObserver(function(){
      if (queued) return; queued = true;
      requestAnimationFrame(function(){ queued = false; if (onStory()) place(); });
    });
    watch.observe(bar);
  }

  // The screens' own buttons (undo, PUBLISH, SHOW) sit beside the tabs.
  function band(el){
    if (!tools) return;
    tools.textContent = ''; tools.appendChild(el);
    place();
  }

  async function count(){
    var topic = story.topicId;
    if (counted && counted.topic === topic) return;
    counted = { topic: topic, n: 0 };
    try{
      var res = await sb().from('ideas').select('id').eq('content_type', 'header').eq('storyboard_kind', 'SHARE').eq('source_project_id', topic);
      if (res.error) throw res.error;
      counted.n = (res.data || []).length;
      if (onStory() && counted.n > 1) draw();
    }catch(err){ console.warn('Stories could not be counted', err); }
  }

  function dress(){
    var screen = $('s-sea-of-ideas-cluster');
    if (!screen) return;
    screen.classList.toggle('sc-story-show', onStory() && tab === 'show' && !screenHead);
  }
  function screens(){
    if (!window.FGStoryEditor) return;
    if (tab === 'show' && !screenHead) FGStoryEditor.mount(story, $('fg-story-host'));
    else FGStoryEditor.unmount();
  }

  // Called on every draw with the STORY board in view, or null on any other board.
  function sync(inView){
    var here = inView && String(T2TShared.currentTopicId) === String(inView.id);
    if (!$('s-sea-of-ideas-cluster') || !here || readOnly() || !isStory(inView.id)) return leave();   // otherwise an ordinary board
    injectStyle();
    if (!parts()) return;
    if (!story || story.id !== inView.id) { tab = 'content'; screenHead = null; counted = null; }
    story = inView;
    draw();
    follow();
    dress();
    screens();
    count();
  }
  function leave(){
    story = null; screenHead = null; counted = null;
    var screen = $('s-sea-of-ideas-cluster');
    if (screen) screen.classList.remove('sc-story-show');
    if (window.FGStoryEditor) FGStoryEditor.unmount();
    if (bar) bar.remove();
    if ($('sc-header-area')) $('sc-header-area').classList.remove('fg-story-folder');
    place();
  }
  function remount(){
    if (onStory() && !readOnly()) screens();
  }

  function redraw(){
    draw(); dress(); screens();
    if (window.T2TStoryboardCamera) T2TStoryboardCamera.reset(false);
    renderSeaBoard(true);
  }

  // A tab whose header is not there yet gets it, empty.
  var making = false;
  async function pick(which){
    if (!onStory() || making) return;
    var board = story.id, spec = TABS.filter(function(t){ return t[0] === which; })[0];
    if (spec[2] && !headers().some(function(h){ return FGStoryContent.tabOf(h) === which; })) {
      making = true;
      try{
        var made = await newHeader(board, { subject: spec[2], sort_order: 200 });
        _sboardAllRowsById[made.id] = made;
      }catch(err){ console.error(err); window.alert(spec[1] + ' could not be opened: ' + (err.message || 'try again')); }
      making = false;
    }
    if (!onStory() || story.id !== board) return;
    tab = which; screenHead = null;
    redraw();
  }
  async function newHeader(board, more){
    var auth = await sb().auth.getSession();
    var user = auth.data && auth.data.session && auth.data.session.user;
    if (!user) throw new Error('not signed in');
    var color = (window.T2TStoryTemplate && T2TStoryTemplate.headerColor) || null;
    var res = await sb().from('ideas').insert(Object.assign({ user_id: user.id, content_type: 'header', text_content: '', cluster_id: board, color: color, track_on_briefing_board: false }, more)).select().single();
    if (res.error) throw res.error;
    return res.data;
  }

  /* ---------- what the board draws ---------- */

  function filterRow(list){
    if (!onStory()) return list;
    if (screenHead) {
      var row = _sboardAllRowsById[screenHead];
      if (row) return [row];
      screenHead = null;
    }
    var pages = window.FGStoryEditor ? FGStoryEditor.pageIds(story.id) : null;
    return list.filter(function(h){
      var mark = String(h.page_context || '');
      // A screen's header stays with its screen. If the screen is deleted, it comes back to CONTENT so nothing is lost.
      if (mark.indexOf(SCREEN) === 0) return tab === 'content' && !!pages && pages.indexOf(mark.slice(SCREEN.length)) < 0;
      if (title(h).toUpperCase() === 'PARKING LOT') return tab === 'content';
      return FGStoryContent.tabOf(h) === tab;
    });
  }

  /* ---------- a screen's own header ---------- */

  function screenName(page, index){
    var first = (page.els || []).filter(function(e){ return e.type === 'text' && String(e.text).trim(); })[0];
    var words = first ? String(first.text).trim().split(/\s+/) : [];
    return words.length ? words.slice(0, 6).join(' ') : 'Screen ' + (index + 1);
  }
  async function openScreen(page, index){
    if (!onStory() || making) return;
    making = true;
    var board = story.id, mark = SCREEN + page.id;
    try{
      var found = await sb().from('ideas').select('*').eq('cluster_id', board).eq('page_context', mark).limit(1);
      if (found.error) throw found.error;
      var row = found.data && found.data[0];
      if (!row) {
        row = await newHeader(board, { subject: screenName(page, index), sort_order: 100 + index, page_context: mark });
        for (var i = 0; i < SCREEN_SUBBERS.length; i++) {
          var sub = await newHeader(row.id, { subject: SCREEN_SUBBERS[i], sort_order: i });
          _sboardAllRowsById[sub.id] = sub;
        }
      }
      _sboardAllRowsById[row.id] = row;
      if (onStory() && story.id === board) { screenHead = row.id; redraw(); }
    }catch(err){
      console.error(err);
      window.alert('That screen could not be opened: ' + (err.message || 'try again'));
    }
    making = false;
  }

  // Dec 29 2026 (Larry: "I thought it would be there automatically"): on AUDIENCE, CREATIVE INTENT and MEDIA the (+) under the tab's
  // header makes a new HEADER there (the card's Header / Subber switch still works). Returns false anywhere else, so the ordinary add runs.
  function addHeaderUnder(headerId){
    var row = _sboardAllRowsById[headerId];
    if (!onStory() || tab === 'content' || tab === 'show' || screenHead) return false;
    if (!row || String(row.cluster_id) !== String(story.id) || !window.FGNewCardDoor) return false;
    FGNewCardDoor.open({ kind:'header', headerLabel:'New', boardId:headerId });
    return true;
  }

  window.FGStoryBoard = {
    addHeaderUnder: addHeaderUnder,
    sync: sync, remount: remount, filterRow: filterRow, band: band, openScreen: openScreen, onStory: onStory,
    // true when a new header would not show on the page in view
    opened: function(){ return onStory() && (!!screenHead || tab !== 'content'); }
  };
})();
