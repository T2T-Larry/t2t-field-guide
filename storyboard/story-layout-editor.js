/* ============================================================
   STORY LAYOUT, the editor (Dec 13 2026, Larry: "build story board
   layout board with full edit flexibility").

   The STORY board IS this board (Dec 13 2026): screens down the left, the
   screen being arranged in the middle, tools below, set inside the STORY
   board under its ID band (story-board-view.js). From a card's Layout
   feature the same board opens full screen.
   Words, pictures and boxes go anywhere, at any size. It saves itself
   as a draft; PUBLISH makes the draft the version that is shown.

   Words that came from a card stay that card's words: changing them
   here changes the card too.

   The shape of a layout, drawing, saving and SHOW live in
   story-layout-core.js.
   ============================================================ */
(function(){
  var L = window.FGStoryLayout;
  var W = L.W, H = L.H, el = L.el;
  var S = null;   // the open editor's state; null when closed
  var turn = 0, pending = null;            // the opening under way, if any
  var lastSave = Promise.resolve();        // a board put away finishes saving before the next one reads

  function sb(){ return window.T2T && window.T2T.sb; }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  // The database hands keys back in its own order, so layouts are compared with keys sorted.
  function stable(o){
    if (Array.isArray(o)) return '[' + o.map(stable).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).filter(function(k){ return o[k] !== undefined; }).sort().map(function(k){ return JSON.stringify(k) + ':' + stable(o[k]); }).join(',') + '}';
    return JSON.stringify(o);
  }
  function words(c){ return String(c.subject || c.text_content || c.idea_text || '').trim(); }

  function injectStyle(){
    L.injectStyle();
    if (document.getElementById('fg-story-editor-style')) return;
    var s = el('style');
    s.id = 'fg-story-editor-style';
    s.textContent = ''
      + '#fg-story-editor{position:fixed;inset:0;z-index:98000;background:#e9e4da;color:#1a3a5c;display:flex;flex-direction:column;font-family:Arial,Helvetica,sans-serif;font-size:13px;text-align:left}'
      + '#fg-story-band button,#fg-story-editor button,#fg-story-editor select,#fg-story-editor input{font-family:inherit;font-size:13px;color:#1a3a5c;background:#fff;border:1px solid #b9c4d0;border-radius:7px;height:32px;box-sizing:border-box}'
      + '#fg-story-band button,#fg-story-editor button{cursor:pointer;padding:0 10px;min-width:32px}'
      + '#fg-story-band button:hover,#fg-story-editor button:hover{border-color:#1a3a5c}'
      + '#fg-story-band button[disabled],#fg-story-editor button[disabled]{opacity:.35;cursor:default}'
      + '#fg-story-editor button.on{background:#1a3a5c;color:#fff;border-color:#1a3a5c}'
      + '#fg-story-editor input[type=color]{width:38px;padding:2px;cursor:pointer}'
      + '#fg-story-editor input[type=number]{width:62px;padding:0 6px}'
      // Set inside the STORY board: it takes the room given, on the board's own color.
      + '#fg-story-editor.se-embed{position:relative;inset:auto;z-index:auto;flex:1;min-height:0;background:transparent}'
      // Its buttons live in the board's ID band.
      + '#fg-story-band{display:flex;align-items:center;gap:6px;flex-wrap:wrap;color:#fff;font-family:Arial,Helvetica,sans-serif}'
      + '#fg-story-band button{font-weight:700;white-space:nowrap}'
      + '#fg-story-band .se-publish{background:#1a3a5c;border:1.5px solid #fff;color:#fff;min-width:112px}'
      + '#fg-story-band .se-strategy.on{background:#1a3a5c;border-color:#fff;color:#fff}'
      + '.se-status:empty{display:none}'
      + '#fg-story-band .se-publish,#fg-story-editor .se-publish{touch-action:manipulation;user-select:none}'
      + '#fg-story-pub{position:fixed;z-index:98500;width:220px;box-sizing:border-box;background:#fff;color:#1a3a5c;border:2px solid #1a3a5c;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.35);padding:10px 12px;display:flex;flex-direction:column;gap:8px;font:13px Arial,Helvetica,sans-serif;text-align:center}'
      + '#fg-story-pub .se-pub-head{display:flex;justify-content:space-between;align-items:center}'
      + '#fg-story-pub .se-pub-head b{font:700 15px "Playfair Display",Georgia,serif;letter-spacing:1px}'
      + '#fg-story-pub button{font:700 13px Arial,Helvetica,sans-serif;color:#1a3a5c;background:#fff;border:1px solid #b9c4d0;border-radius:7px;cursor:pointer;padding:5px 10px}'
      + '.se-embed .se-tools{height:92px;padding:6px 12px}'
      + '.se-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#1a3a5c;color:#fff;padding:8px 12px}'
      + '.se-title{font-family:"Playfair Display",Georgia,serif;font-weight:700;font-size:17px;margin-right:auto}'
      + '.se-status{font-size:12px;opacity:.85}'
      + '#fg-story-editor .se-publish{background:#e8c547;border-color:#e8c547;font-weight:700}'
      + '.se-main{flex:1;display:flex;min-height:0}'
      + '.se-rail{width:194px;overflow-x:hidden;overflow-y:auto;padding:10px;background:#d9d3c6;display:flex;flex-direction:column;gap:10px;align-items:center;flex:0 0 auto}'
      + '.se-thumb{touch-action:manipulation;user-select:none;position:relative;width:152px;height:86px;flex:0 0 auto;cursor:pointer;outline:1px solid #9aa6b4;overflow:hidden;background:#fff}'
      + '.se-thumb.on{outline:3px solid #1a3a5c}'
      + '.se-thumb .sl-stage{pointer-events:none}'
      + '.se-num{position:absolute;left:0;top:0;background:#1a3a5c;color:#fff;font-size:11px;padding:1px 6px;z-index:2}'
      + '.se-pagebtns{display:flex;gap:4px;flex:0 0 auto}'
      + '.se-work{flex:1;position:relative;overflow:hidden;min-width:0;touch-action:none}'
      + '.se-frame{position:absolute;box-shadow:0 6px 24px rgba(0,0,0,.25)}'
      + '.se-frame .sl-el{cursor:move;user-select:none;-webkit-user-select:none}'
      + '.se-frame .sl-el:hover{outline:2px dashed rgba(91,155,213,.8)}'
      + '.se-frame .sl-words[contenteditable]{cursor:text;user-select:text;-webkit-user-select:text;background:rgba(255,255,255,.55)}'
      + '.se-sel{position:absolute;border:2px solid #2f7fd1;box-sizing:border-box;pointer-events:none;z-index:5}'
      + '.se-handle{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;background:#fff;border:2px solid #2f7fd1;border-radius:50%;box-sizing:border-box;pointer-events:auto;touch-action:none}'
      + '.se-guide{position:absolute;background:#e8509b;pointer-events:none;z-index:4}'
      + '.se-tools{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:8px 12px;background:#f7f4ee;border-top:1px solid #c9c2b4;height:128px;flex:0 0 auto;box-sizing:border-box;align-content:center;overflow:auto}'
      + '.se-group{display:flex;gap:4px;align-items:center}'
      + '.se-label{font-size:11px;color:#6a6458}'
      + '.se-pick{position:absolute;z-index:20;left:12px;bottom:60px;width:min(420px,calc(100% - 24px));max-height:55%;overflow:auto;background:#fff;border:2px solid #1a3a5c;padding:8px;box-shadow:0 8px 28px rgba(0,0,0,.3)}'
      + '.se-pick h4{margin:8px 4px 4px;font-family:"Playfair Display",Georgia,serif;font-size:14px}'
      + '#fg-story-editor .se-pick button{display:block;width:100%;height:auto;min-height:32px;text-align:left;padding:6px 8px;margin-bottom:4px}'
      + '@media (max-width:760px){.se-embed .se-tools{height:96px}.se-main{flex-direction:column}.se-rail{width:auto;flex-direction:row;overflow-x:auto;overflow-y:hidden;padding:6px 10px}.se-thumb{width:96px;height:54px}.se-tools{height:200px;align-content:flex-start}}';
    document.head.appendChild(s);
  }

  /* ---------- opening ---------- */

  // The first draft of a STORY board that has none. What is T2T? starts from its own intro cards, so nothing is retyped.
  async function firstDraft(story){
    if (story.id === L.HOME_STORY.id && window.T2TIntro && T2TIntro.load) {
      var slides = await T2TIntro.load();
      return { v: 1, pages: slides.map(function(lines){
        var page = L.blankPage();
        var heights = lines.map(function(l, i){ var n = Math.ceil(l.text.length / (i ? 70 : 34)) || 1; return n * (i ? 45 : 80) + 16; });
        var total = heights.reduce(function(a, b){ return a + b + 24; }, -24);
        var y = Math.max(40, Math.round((H - total) / 2));
        lines.forEach(function(line, i){
          page.els.push(L.textEl(line.text, {
            x: 200, y: y, w: 1200, h: heights[i], size: i ? 36 : 64, bold: !i, color: i ? '#4a4236' : '#1a3a5c',
            cardId: line.card ? line.card.id : undefined
          }));
          y += heights[i] + 24;
        });
        return page;
      }) };
    }
    if (story.seed) return fromCard(story.seed);
    var page = L.blankPage();
    if (story.name) page.els.push(L.textEl(story.name, { x: 200, y: 360, w: 1200, h: 180, size: 72, bold: true }));
    return { v: 1, pages: [page] };
  }

  // A card's first screens: its subject as the title, its subber cards as the lines, six to a screen.
  async function fromCard(cardId){
    var cols = 'id,subject,text_content,idea_text,sort_order';
    var one = await sb().from('ideas').select(cols).eq('id', cardId).single();
    if (one.error) throw one.error;
    var kids = await sb().from('ideas').select(cols).eq('cluster_id', cardId).eq('content_type', 'text').order('sort_order');
    if (kids.error) throw kids.error;
    var subs = (kids.data || []).filter(words), pages = [], title = words(one.data), i = 0;
    if (window.T2TCardOrder && T2TCardOrder.sorts(cardId, 'subbers')) subs.sort(function(a, b){ return words(a).localeCompare(words(b), undefined, { numeric: true }); });
    do {
      var page = L.blankPage(), some = subs.slice(i, i + 6);
      if (title) page.els.push(L.textEl(title, { x: 100, y: some.length ? 60 : 330, w: 1400, h: some.length ? 160 : 240, size: some.length ? 64 : 72, bold: true, cardId: one.data.id }));
      some.forEach(function(c, n){
        page.els.push(L.textEl(words(c), { x: 200, y: 260 + n * 100, w: 1200, h: 90, size: 34, color: '#4a4236', cardId: c.id }));
      });
      pages.push(page); i += 6;
    } while (i < subs.length);
    return { v: 1, pages: pages };
  }

  // ONE LAYOUT PER SUBJECT: a card whose STORY board already has screens opens those, not a second set.
  async function storyFor(cardId){
    var one = await sb().from('ideas').select('id,subject,text_content,idea_text,storyboard_kind,source_project_id').eq('id', cardId).single();
    if (one.error) throw one.error;
    var c = one.data;
    if (c.storyboard_kind === 'SHARE' && c.source_project_id) return { id: c.id, topicId: c.source_project_id, name: words(c) };
    var boards = await sb().from('ideas').select('id').eq('storyboard_kind', 'SHARE').eq('source_project_id', cardId).is('home_id', null).order('created_at');
    if (boards.error) throw boards.error;
    var ids = (boards.data || []).map(function(b){ return b.id; });
    var has = await sb().from('story_layouts').select('story_id').in('story_id', ids.concat([cardId]));
    if (has.error) throw has.error;
    var held = (has.data || []).map(function(r){ return r.story_id; });
    var board = ids.filter(function(id){ return held.indexOf(id) >= 0; })[0];
    // What is T2T? is its STORY board's, always.
    if (!board && cardId === L.INTRO_TOPIC) {
      board = ids[0];
      if (!board) throw new Error('its STORY board was not found');
    }
    if (board) return L.homeOf({ id: board, topicId: cardId, name: words(c) });
    return { id: cardId, topicId: cardId, name: words(c), seed: cardId };
  }

  async function openForCard(cardId){
    try{ await open(await storyFor(cardId)); }
    catch(err){ console.error(err); window.alert('The layout board could not open: ' + (err.message || 'try again')); }
  }

  // The Layout feature's popup (controls/feature-place.js): open the board, and SHOW once something is published.
  function chooser(cardId, before){
    injectStyle();
    var box = el('div');
    box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px';
    // Its own look: the Gear's button style is only there once the Gear has been opened.
    var look = 'background:#fff;border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:6px;padding:4px 10px;font:700 calc(11px * var(--fg-text-scale,1)) Georgia,serif;color:inherit;cursor:pointer';
    var what = el('span', '', 'Arrange this card on screens and show it.');
    what.style.cssText = 'font-size:calc(11px * var(--fg-text-scale,1));text-align:center';
    box.appendChild(what);
    var edit = el('button', '', 'Open the layout board'); edit.type = 'button'; edit.style.cssText = look;
    edit.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (before) before(); openForCard(cardId); });
    box.appendChild(edit);
    storyFor(cardId).then(async function(story){
      var saved = await L.read(story.id);
      if (!saved.published) return;
      var show = el('button', '', '▶ SHOW'); show.type = 'button'; show.style.cssText = look;
      show.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (before) before(); L.play(saved.published); });
      box.appendChild(show);
    }).catch(function(err){ console.warn('Layout check failed', err); });
    return box;
  }

  // host: the STORY board's own space. Without one the board opens full screen.
  async function open(story, host){
    if (S && S.embed && !host) unmount();   // full screen takes over from the STORY board
    if (S) return;
    if (pending && pending.host === (host || null) && pending.board === story.id) return;
    if (pending) { pending.ov.remove(); pending = null; }
    var ticket = ++turn, board = story.id;
    story = L.homeOf(story);
    injectStyle();
    var ov = el('div'); ov.id = 'fg-story-editor';
    if (host) ov.className = 'se-embed';
    ov.appendChild(el('div', 'se-top', host ? 'Opening the story…' : 'Opening the layout board…'));
    (host || document.body).appendChild(ov);
    pending = { ov: ov, host: host || null, board: board };
    try{
      await lastSave;
      var saved = await L.read(story.id);
      // A STORY board with no screens yet takes the ones already made on its topic's card.
      if (!saved.draft && !saved.published && story.topicId !== story.id && story.id !== L.HOME_STORY.id) {
        var onTopic = await L.read(story.topicId);
        if (onTopic.draft || onTopic.published) { story = { id: story.topicId, topicId: story.topicId, name: story.name }; saved = onTopic; }
      }
      var doc = saved.draft || (saved.published && clone(saved.published)) || await firstDraft(story);
      if (!doc.pages || !doc.pages.length) doc = { v: 1, pages: [L.blankPage()] };
      // PRESENTATION is built from the story's CONTENT (story-content.js). The home screen's opening story keeps its own screens.
      var before = stable(doc);
      if (host && story.id !== L.HOME_STORY.id && window.FGStoryContent) doc = await FGStoryContent.merge(doc, story);
      var folded = stable(doc) !== before;
      var cards = await L.cardsFor(doc);
      if (ticket !== turn) return;   // the traveler has moved on
      pending = null;
      takeCardWords(doc, cards);
      S = { story: story, board: board, embed: !!host, hot: false, ov: ov, doc: doc, cards: cards, published: saved.published, publishedAt: saved.publishedAt, page: 0, sel: [], undo: [], redo: [],
            last: stable(doc), editing: null, timer: null, saving: Promise.resolve(), dirty: !saved.draft || folded, scale: 1, band: null };
      build();
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', render);
      window.addEventListener('beforeunload', onLeave);
      document.addEventListener('pointerdown', onPoint, true);
      render();
      // The space changes when the board is shown again or the window narrows: the screen is redrawn to fit.
      if (window.ResizeObserver) {
        S.watch = new ResizeObserver(function(){ if (S && !S.editing && S.ui.work.clientWidth) renderStage(); });
        S.watch.observe(S.ui.work);
      }
      if (S.dirty) queueSave();
    }catch(err){
      console.error(err);
      if (ticket !== turn) return;
      pending = null;
      ov.textContent = '';
      var top = el('div', 'se-top'); top.appendChild(el('span', 'se-title', 'The layout board could not open: ' + (err.message || 'try again')));
      top.appendChild(btn('✕', 'Close', function(){ ov.remove(); }));
      ov.appendChild(top);
    }
  }

  // A card may have been reworded on the board since: the card's words win.
  function takeCardWords(doc, cards){
    doc.pages.forEach(function(p){ p.els.forEach(function(e){ if (e.cardId && cards[e.cardId] && words(cards[e.cardId])) e.text = words(cards[e.cardId]); }); });
  }
  async function refreshCards(){
    var st = S; if (!st) return;
    try{
      var cards = await L.cardsFor(st.doc);
      if (S !== st || st.editing) return;
      st.cards = cards; takeCardWords(st.doc, cards);
      var now = stable(st.doc);
      if (now !== st.last) { st.last = now; queueSave(); }
      render();
    }catch(err){ console.warn('Story cards could not be read', err); }
  }

  // The STORY board's own copy: kept while the board stays on the same story.
  function mount(story, host){
    if (S && !S.embed) return;   // the full screen board is up; it asks again when it closes
    if (S && S.board === story.id && S.ov.parentNode === host) return;
    if (!S && pending && pending.host === host && pending.board === story.id) return;
    unmount();
    open(story, host);
  }
  function unmount(){
    if (pending && pending.host) { turn++; pending.ov.remove(); pending = null; }
    if (!S || !S.embed) return;
    var st = S;
    commitText();
    lastSave = save().then(function(){ if (st.dirty) window.alert('The last changes to the story could not be saved.'); });
    drop();
  }
  function drop(){
    clearTimeout(S.timer);
    clearTimeout(sayTimer); unsay(); closePublish();
    if (S.watch) S.watch.disconnect();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', render);
    window.removeEventListener('beforeunload', onLeave);
    document.removeEventListener('pointerdown', onPoint, true);
    if (S.band) S.band.remove();
    S.ov.remove();
    S = null;
  }
  // Inside the STORY board, keys belong to the story only after it has been clicked.
  function onPoint(e){ if (S) S.hot = S.ov.contains(e.target) || !!(S.band && S.band.contains(e.target)); }

  async function close(){
    if (!S) return;
    commitText();
    clearTimeout(S.timer);
    await save();
    if (S.dirty && !window.confirm('The last changes could not be saved. Close anyway?')) return;
    var redraw = S.cardsChanged;
    drop();
    if (redraw && typeof renderSeaBoard === 'function') renderSeaBoard();   // the board underneath shows the new words
    if (window.FGStoryBoard) FGStoryBoard.remount();
  }
  function onLeave(e){ if (S && S.dirty) { save(); e.preventDefault(); e.returnValue = ''; } }

  /* ---------- saving, undo ---------- */

  // Messages go on the board's own message line under the ID band (Larry, Dec 13 2026: no special place of their own).
  // The full-screen board has no ID band, so it keeps one beside its buttons. Routine saving is silent.
  var said = '', sayTimer = null;
  function status(text, bad){
    if (!S) return;
    clearTimeout(sayTimer);
    if (!S.embed) { S.ui.status.textContent = text; return; }
    var line = document.getElementById('sc-status');
    if (!line) return;
    if (!text) { unsay(); return; }
    line.textContent = said = text;
    line.classList.remove('pending');
    line.classList.toggle('err', !!bad);
    if (!bad) sayTimer = setTimeout(unsay, 4000);
  }
  // Clear only our own words: the board uses this line for its own messages too.
  function unsay(){
    var line = document.getElementById('sc-status');
    if (line && said && line.textContent === said) { line.textContent = ''; line.classList.remove('err'); }
    said = '';
  }
  function queueSave(){
    S.dirty = true;
    clearTimeout(S.timer);
    S.timer = setTimeout(save, 700);
  }
  function save(){
    var st = S; if (!st) return Promise.resolve();
    st.saving = st.saving.then(async function(){
      if (!st.dirty) return;
      var sent = stable(st.doc);
      try{
        await L.write(st.story, 'draft', clone(st.doc));
        if (stable(st.doc) === sent) st.dirty = false;
        if (S === st) paintTop();
      }catch(err){ console.error(err); if (S === st) status('Not saved: ' + (err.message || 'no connection'), true); }
    });
    return st.saving;
  }

  // Call after any change to the layout: it becomes one undo step, is drawn and saved.
  function changed(){
    var now = stable(S.doc);
    if (now === S.last) { render(); return; }
    S.undo.push(S.last); if (S.undo.length > 100) S.undo.shift();
    S.redo = []; S.last = now;
    render(); queueSave(); syncCards();
  }
  function step(from, to){
    commitText();
    if (!from.length) return;
    to.push(S.last);
    S.last = from.pop();
    S.doc = JSON.parse(S.last);
    S.page = Math.min(S.page, S.doc.pages.length - 1);
    S.sel = [];
    render(); queueSave(); syncCards();
  }

  async function syncCards(){
    var st = S, done = {};
    for (var p = 0; p < st.doc.pages.length; p++) {
      var els = st.doc.pages[p].els;
      for (var i = 0; i < els.length; i++) {
        var e = els[i], c = e.cardId && st.cards[e.cardId];
        if (!c || done[c.id] || !String(e.text).trim() || words(c) === String(e.text).trim()) continue;
        done[c.id] = true;
        if (c.locked) { status('That card is locked, so only the screen changed'); continue; }
        var field = c.subject ? 'subject' : (c.text_content ? 'text_content' : 'idea_text');
        var patch = {}; patch[field] = String(e.text).trim();
        var res = await FGCard.change(c.id, patch);
        if (res.error) { if (S === st) status('The card could not be changed: ' + res.error.message, true); }
        else { c[field] = patch[field]; st.cardsChanged = true; }
      }
    }
  }

  /* ---------- the frame of the board ---------- */

  function btn(text, title, fn, cls){
    var b = el('button', cls, text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('click', function(e){ e.stopPropagation(); fn(e); });
    return b;
  }

  function build(){
    var ov = S.ov; ov.textContent = '';
    var ui = S.ui = {};
    var top = el('div', S.embed ? '' : 'se-top');
    if (S.embed) { if (S.band) S.band.remove(); S.band = top; top.id = 'fg-story-band'; }
    if (!S.embed) top.appendChild(el('span', 'se-title', 'LAYOUT · ' + (S.story.name || 'STORY')));
    ui.status = el('span', 'se-status');
    ui.undo = btn('↶', 'Undo (Ctrl Z)', function(){ step(S.undo, S.redo); });
    ui.redo = btn('↷', 'Redo (Ctrl Y)', function(){ step(S.redo, S.undo); });
    // PUBLISH behaves like a card: one click publishes, a double click opens it (Larry, Dec 13 2026). Where it stands lives inside.
    var wait = null;
    ui.publish = btn('PUBLISH', 'Click to publish. Double-click to open.', function(e){
      clearTimeout(wait);
      if (e && e.detail > 1) return;   // the second click of a double click
      wait = setTimeout(function(){ if (!S || S.ui !== ui) return; commitText(); if (isPublished()) status('Nothing new to publish'); else publish(); }, 350);
    }, 'se-publish');
    ui.publish.addEventListener('dblclick', function(e){ e.preventDefault(); e.stopPropagation(); clearTimeout(wait); commitText(); openPublish(); });
    ui.state = el('div', 'se-state-text');
    ui.down = el('button', 'se-down', 'Take it down'); ui.down.type = 'button';
    ui.down.addEventListener('click', function(){ closePublish(); takeDown(); });
    var show = btn('▶ SHOW', 'Play this draft full screen', function(){ commitText(); L.play(clone(S.doc)); });
    var order = S.embed
      ? [ui.undo, ui.redo, ui.publish, show]
      : [ui.status, ui.undo, ui.redo, show, ui.publish, btn('✕', 'Close', close)];
    order.forEach(function(n){ top.appendChild(n); });
    var main = el('div', 'se-main');
    ui.rail = el('div', 'se-rail');
    ui.work = el('div', 'se-work');
    ui.work.addEventListener('pointerdown', onDown);
    ui.work.addEventListener('dblclick', onDouble);
    ui.work.addEventListener('dragover', function(e){ e.preventDefault(); });
    ui.work.addEventListener('drop', function(e){
      e.preventDefault();
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) addPicture(f, point(e));
    });
    main.appendChild(ui.rail); main.appendChild(ui.work);
    ui.tools = el('div', 'se-tools');
    ui.file = el('input'); ui.file.type = 'file'; ui.file.accept = 'image/*'; ui.file.style.display = 'none';
    ui.file.addEventListener('change', function(){ var f = ui.file.files[0]; ui.file.value = ''; if (f) addPicture(f); });
    if (!S.embed) ov.appendChild(top);
    ov.appendChild(main); ov.appendChild(ui.tools); ov.appendChild(ui.file);
    if (S.embed) FGStoryBoard.band(top);
  }

  /* ---------- PUBLISH, opened ---------- */

  var pubBox = null;
  function openPublish(){
    closePublish();
    var ui = S.ui;
    paintTop();
    pubBox = el('div'); pubBox.id = 'fg-story-pub';
    var head = el('div', 'se-pub-head'); head.appendChild(el('b', '', 'PUBLISH'));
    var x = el('button', 'se-pub-x', '✕'); x.type = 'button'; x.title = 'Close'; x.addEventListener('click', closePublish);
    head.appendChild(x);
    pubBox.appendChild(head); pubBox.appendChild(ui.state); pubBox.appendChild(ui.down);
    document.body.appendChild(pubBox);
    var r = ui.publish.getBoundingClientRect();
    pubBox.style.top = (r.bottom + 8) + 'px';
    pubBox.style.left = Math.max(8, Math.min(window.innerWidth - pubBox.offsetWidth - 8, r.left + r.width / 2 - pubBox.offsetWidth / 2)) + 'px';
    document.addEventListener('pointerdown', outsidePublish, true);
  }
  function outsidePublish(e){ if (pubBox && !pubBox.contains(e.target)) closePublish(); }
  function closePublish(){
    document.removeEventListener('pointerdown', outsidePublish, true);
    if (pubBox) pubBox.remove();
    pubBox = null;
  }

  function paintTop(){
    var ui = S.ui;
    ui.undo.disabled = !S.undo.length;
    ui.redo.disabled = !S.redo.length;
    ui.state.textContent = !S.published ? 'Not published yet' : !isPublished() ? 'Changes not published'
      : 'Published' + (S.publishedAt ? ' ' + new Date(S.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
    ui.down.style.display = S.published ? '' : 'none';
  }
  function isPublished(){ return !!(S.published && stable(S.published) === stable(S.doc)); }

  function page(){ return S.doc.pages[S.page]; }
  function selected(){ return page().els.filter(function(e){ return S.sel.indexOf(e.id) >= 0; }); }

  function render(){
    if (!S) return;
    if (S.editing) return;   // never redraw under a cursor that is typing
    paintTop(); renderRail(); renderTools(); renderStage();   // tools and screen list first: they set the room the screen gets
  }
  function pageIds(boardId){ return S && S.board === boardId ? S.doc.pages.map(function(p){ return p.id; }) : null; }

  var tapped = { id: null, at: 0 };   // the last screen card clicked, to tell a double click
  function renderRail(){
    var rail = S.ui.rail; rail.textContent = '';
    var tw = window.innerWidth <= 760 ? 96 : 152;
    S.doc.pages.forEach(function(p, i){
      var t = el('div', 'se-thumb' + (i === S.page ? ' on' : ''));
      var stage = L.drawStage(p); stage.style.transform = 'scale(' + (tw / W) + ')';
      t.appendChild(stage);
      t.appendChild(el('span', 'se-num', String(i + 1)));
      // A screen card behaves like any card: one click picks it, a double click opens it (Larry, Dec 13 2026). Opened, it
      // holds what I say, other ways and open questions; SHOW never plays those. The list is redrawn on the first click, so the second is timed here.
      var opens = !!(S.embed && window.FGStoryBoard);
      if (opens) t.title = 'Double-click to open';
      t.addEventListener('click', function(){
        var now = Date.now(), twice = opens && tapped.id === p.id && now - tapped.at < 450;
        tapped = twice ? { id: null, at: 0 } : { id: p.id, at: now };
        S.page = i; S.sel = []; render();
        if (twice) { commitText(); FGStoryBoard.openScreen(p, i); }
      });
      rail.appendChild(t);
      L.fitWords(stage);
      if (i !== S.page) return;
      var row = el('div', 'se-pagebtns');
      var up = btn('▲', 'Move this screen earlier', function(){ movePage(-1); });
      var down = btn('▼', 'Move this screen later', function(){ movePage(1); });
      var copy = btn('⧉', 'Duplicate this screen', function(){
        var c = clone(page()); c.id = L.uid(); c.els.forEach(function(e){ e.id = L.uid(); delete e.cardId; });
        S.doc.pages.splice(S.page + 1, 0, c); S.page++; S.sel = []; changed();
      });
      var del = btn('🗑', 'Delete this screen', function(){
        S.doc.pages.splice(S.page, 1); S.page = Math.max(0, S.page - 1); S.sel = []; changed();
      });
      up.disabled = i === 0; down.disabled = i === S.doc.pages.length - 1; del.disabled = S.doc.pages.length === 1;
      row.appendChild(up); row.appendChild(down); row.appendChild(copy); row.appendChild(del);
      rail.appendChild(row);
    });
    var add = window.T2TAddControl
      ? T2TAddControl.make({ title: 'Add a screen', onClick: addPage, size: 34, sense: rail })
      : btn('+', 'Add a screen', addPage);
    rail.appendChild(add);
  }
  function addPage(){
    var p = L.blankPage(); p.bg = page().bg;
    S.doc.pages.splice(S.page + 1, 0, p); S.page++; S.sel = []; changed();
  }
  function movePage(d){
    var a = S.doc.pages, i = S.page, j = i + d;
    if (j < 0 || j >= a.length) return;
    var t = a[i]; a[i] = a[j]; a[j] = t; S.page = j; changed();
  }

  function renderStage(){
    var work = S.ui.work;
    var pick = work.querySelector('.se-pick');
    work.textContent = '';
    var aw = work.clientWidth, ah = work.clientHeight;
    var k = S.scale = Math.max(0.05, Math.min((aw - 28) / W, (ah - 28) / H));
    var frame = S.ui.frame = el('div', 'se-frame');
    frame.style.width = (W * k) + 'px'; frame.style.height = (H * k) + 'px';
    frame.style.left = ((aw - W * k) / 2) + 'px'; frame.style.top = ((ah - H * k) / 2) + 'px';
    var stage = S.ui.stage = L.drawStage(page());
    stage.style.transform = 'scale(' + k + ')';
    frame.appendChild(stage);
    work.appendChild(frame);
    L.fitWords(stage);
    drawSelection();
    if (pick) work.appendChild(pick);
  }

  var HANDLES = [['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]];
  function drawSelection(){
    var frame = S.ui.frame, k = S.scale, els = selected();
    Array.prototype.forEach.call(frame.querySelectorAll('.se-sel'), function(n){ n.remove(); });
    els.forEach(function(e){
      var box = el('div', 'se-sel');
      box.style.left = (e.x * k) + 'px'; box.style.top = (e.y * k) + 'px';
      box.style.width = (e.w * k) + 'px'; box.style.height = (e.h * k) + 'px';
      if (els.length === 1 && !S.editing) HANDLES.forEach(function(h){
        var d = el('div', 'se-handle'); d.dataset.h = h[0];
        d.style.left = (h[1] * 100) + '%'; d.style.top = (h[2] * 100) + '%';
        d.style.cursor = h[0] + '-resize';
        box.appendChild(d);
      });
      frame.appendChild(box);
    });
  }

  /* ---------- moving and sizing ---------- */

  function point(e){
    var r = S.ui.frame.getBoundingClientRect();
    return { x: (e.clientX - r.left) / S.scale, y: (e.clientY - r.top) / S.scale };
  }
  function place(e){
    var n = S.ui.stage.querySelector('[data-id="' + e.id + '"]'); if (!n) return;
    n.style.left = e.x + 'px'; n.style.top = e.y + 'px'; n.style.width = e.w + 'px'; n.style.height = e.h + 'px';
  }

  // Pulls a moving box to the screen's middle and edges and to other boxes, and shows the line it caught.
  function snap(box, moving){
    var near = 8 / S.scale * 1, out = { dx: 0, dy: 0 };
    ['x', 'y'].forEach(function(axis){
      var size = axis === 'x' ? 'w' : 'h', max = axis === 'x' ? W : H, lines = [0, max / 2, max];
      page().els.forEach(function(o){ if (moving.indexOf(o.id) < 0) lines.push(o[axis], o[axis] + o[size] / 2, o[axis] + o[size]); });
      var best = null;
      [box[axis], box[axis] + box[size] / 2, box[axis] + box[size]].forEach(function(mine){
        lines.forEach(function(line){
          var d = line - mine;
          if (Math.abs(d) <= near && (!best || Math.abs(d) < Math.abs(best.d))) best = { d: d, line: line };
        });
      });
      if (!best) return;
      out['d' + axis] = best.d;
      var g = el('div', 'se-guide');
      if (axis === 'x') g.style.cssText = 'left:' + (best.line * S.scale) + 'px;top:0;bottom:0;width:1px';
      else g.style.cssText = 'top:' + (best.line * S.scale) + 'px;left:0;right:0;height:1px';
      S.ui.frame.appendChild(g);
    });
    return out;
  }
  function clearGuides(){ Array.prototype.forEach.call(S.ui.frame.querySelectorAll('.se-guide'), function(n){ n.remove(); }); }

  function onDown(ev){
    if (ev.button > 0 || ev.target.closest('.se-pick')) return;
    closePick();
    if (ev.target.closest('.sl-words[contenteditable]')) return;
    commitText();
    var handle = ev.target.closest('.se-handle');
    var node = ev.target.closest('.sl-el');
    if (handle) { ev.preventDefault(); return drag(ev, handle.dataset.h); }
    if (!node) { if (S.sel.length) { S.sel = []; render(); } return; }
    ev.preventDefault();
    var id = node.dataset.id, at = S.sel.indexOf(id);
    if (ev.shiftKey) { if (at >= 0) S.sel.splice(at, 1); else S.sel.push(id); drawSelection(); renderTools(); return; }
    var wasOnly = S.sel.length === 1 && at === 0;
    if (at < 0) S.sel = [id];
    drawSelection(); renderTools();
    drag(ev, null, wasOnly && ev.pointerType === 'touch' ? id : null);   // on a touch screen, tapping the chosen words again edits them
  }

  function drag(ev, handle, editOnTap){
    var start = point(ev), moved = false;
    var els = selected(), before = els.map(function(e){ return { x: e.x, y: e.y, w: e.w, h: e.h }; });
    if (!els.length) return;
    var ids = S.sel.slice();
    function move(m){
      var p = point(m), dx = p.x - start.x, dy = p.y - start.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 4 / S.scale) return;
      moved = true; clearGuides();
      if (!handle) {
        els.forEach(function(e, i){ e.x = before[i].x + dx; e.y = before[i].y + dy; });
        if (!m.altKey) { var s = snap(els[0], ids); els.forEach(function(e){ e.x += s.dx; e.y += s.dy; }); }
      } else {
        var e = els[0], b = before[0], x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
        if (handle.indexOf('w') >= 0) x1 = Math.min(x2 - 20, b.x + dx);
        if (handle.indexOf('e') >= 0) x2 = Math.max(x1 + 20, b.x + b.w + dx);
        if (handle.indexOf('n') >= 0) y1 = Math.min(y2 - 20, b.y + dy);
        if (handle.indexOf('s') >= 0) y2 = Math.max(y1 + 20, b.y + b.h + dy);
        // A picture keeps its shape from a corner, unless Shift is held.
        if (e.type === 'image' && handle.length === 2 && !m.shiftKey && b.h) {
          var nh = (x2 - x1) * b.h / b.w;
          if (handle.indexOf('n') >= 0) y1 = y2 - nh; else y2 = y1 + nh;
        }
        e.x = x1; e.y = y1; e.w = x2 - x1; e.h = y2 - y1;
      }
      els.forEach(function(e){ e.x = Math.round(e.x); e.y = Math.round(e.y); e.w = Math.round(e.w); e.h = Math.round(e.h); place(e); });
      drawSelection();
    }
    function up(){
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!S) return;
      clearGuides();
      if (moved) changed();
      else if (editOnTap) startText(editOnTap);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  /* ---------- typing on the screen ---------- */

  function onDouble(ev){
    if (ev.target.closest('.se-pick') || ev.target.closest('.sl-words[contenteditable]')) return;
    var p = point(ev);
    // The selection frame lets clicks through, so find the front-most words under the pointer.
    var hit = page().els.filter(function(e){ return e.type === 'text' && p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h; }).pop();
    if (hit) startText(hit.id);
    else if (ev.target.closest('.sl-stage') && !ev.target.closest('.sl-el')) addText(p);
  }
  function startText(id){
    var node = S.ui.stage.querySelector('[data-id="' + id + '"] .sl-words'); if (!node) return;
    S.sel = [id];
    S.editing = { id: id, node: node };
    node.setAttribute('contenteditable', 'true');
    node.focus();
    var r = document.createRange(); r.selectNodeContents(node);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    drawSelection(); renderTools();
    node.addEventListener('blur', function(e){
      if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.se-tools')) return;   // a tool was used: keep typing
      commitText();
    });
    node.addEventListener('paste', function(e){
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });
  }
  function commitText(){
    if (!S || !S.editing) return;
    var ed = S.editing; S.editing = null;
    var e = page().els.filter(function(x){ return x.id === ed.id; })[0];
    if (e) {
      var text = ed.node.innerText.replace(/\n+$/, '');
      if (!text.trim()) { page().els.splice(page().els.indexOf(e), 1); S.sel = []; }
      else {
        e.text = text;
        if (e.cardId) S.doc.pages.forEach(function(p){ p.els.forEach(function(o){ if (o.cardId === e.cardId) o.text = text; }); });
      }
    }
    changed();
  }

  /* ---------- adding ---------- */

  function add(e){
    commitText();
    // Do not drop a new thing exactly on top of another.
    while (page().els.some(function(o){ return o.x === e.x && o.y === e.y; })) { e.x += 24; e.y += 24; }
    page().els.push(e); S.sel = [e.id]; changed();
    return e;
  }
  function addText(p){
    var o = p ? { x: Math.round(p.x - 300), y: Math.round(p.y - 50), w: 600, h: 100 } : {};
    var e = add(L.textEl('Your words', o));
    startText(e.id);
  }
  function addBox(){
    var e = { id: L.uid(), type: 'box', x: 500, y: 300, w: 600, h: 300, fill: '#d6eaf8', radius: 16 };
    page().els.unshift(e);   // a box goes behind the words
    S.sel = [e.id]; changed();
  }
  async function addPicture(file, at){
    if (!/^image\//.test(file.type || '')) { status('That file is not a picture', true); return; }
    var st = S, target = page();
    status('Adding the picture…');
    try{
      var auth = await sb().auth.getSession();
      var user = auth.data && auth.data.session && auth.data.session.user;
      if (!user) throw new Error('not signed in');
      var url = await T2TMedia.uploadImageWithThumb(sb(), user.id, file, 'story');
      var size = await new Promise(function(done){
        var i = new Image(); i.onload = function(){ done([i.naturalWidth, i.naturalHeight]); }; i.onerror = function(){ done([4, 3]); }; i.src = url;
      });
      if (S !== st) return;
      var k = Math.min(700 / size[0], 500 / size[1]);
      var w = Math.round(size[0] * k), h = Math.round(size[1] * k);
      var e = { id: L.uid(), type: 'image', src: url, fit: 'contain', radius: 0,
                x: Math.round(at ? at.x - w / 2 : (W - w) / 2), y: Math.round(at ? at.y - h / 2 : (H - h) / 2), w: w, h: h };
      commitText();
      target.els.push(e); if (target === page()) S.sel = [e.id];
      changed();
    }catch(err){ console.error(err); status('The picture could not be added: ' + (err.message || 'try again'), true); }
  }

  function closePick(){ var p = S.ui.work.querySelector('.se-pick'); if (p) p.remove(); return !!p; }
  // Every card on this STORY board, under its header, ready to put on the screen.
  async function pickCardWords(){
    if (closePick()) return;
    var box = el('div', 'se-pick', 'Reading the cards…');
    S.ui.work.appendChild(box);
    try{
      var heads = await sb().from('ideas').select('id,subject,text_content,idea_text').eq('cluster_id', S.story.id).eq('content_type', 'header').order('sort_order');
      if (heads.error) throw heads.error;
      var ids = [S.story.topicId].concat(heads.data.map(function(h){ return h.id; }));
      var res = await sb().from('ideas').select('id,cluster_id,subject,text_content,idea_text,locked,flag_counts,features,info_id,content_type')
        .in('cluster_id', heads.data.map(function(h){ return h.id; }).concat([S.story.topicId])).order('sort_order');
      if (res.error) throw res.error;
      // What is T2T? keeps its screen lines one level further down, under SCREEN 1, 2, 3.
      var screens = res.data.filter(function(c){ return c.cluster_id === S.story.topicId && c.content_type === 'header' && c.id !== S.story.id && words(c); });
      var more = { data: [] };
      if (screens.length) {
        more = await sb().from('ideas').select('id,cluster_id,subject,text_content,idea_text,locked,flag_counts,features,info_id').in('cluster_id', screens.map(function(h){ return h.id; })).order('sort_order');
        if (more.error) throw more.error;
      }
      box.textContent = '';
      var all = res.data.concat(more.data), count = 0;
      heads.data.concat(screens).forEach(function(h){
        if (ids.indexOf(h.id) < 0) ids.push(h.id);
        var mine = all.filter(function(c){ return c.cluster_id === h.id && words(c); });
        if (!mine.length) return;
        box.appendChild(el('h4', null, words(h)));
        mine.forEach(function(c){
          count++;
          box.appendChild(btn(words(c), 'Put these words on the screen', function(){
            S.cards[c.id] = c; closePick();
            add(L.textEl(words(c), { cardId: c.id, x: 300, y: 390, w: 1000, h: 120, size: 40 }));
          }));
        });
      });
      if (!count) box.textContent = 'This STORY board has no cards yet.';
    }catch(err){ box.textContent = 'The cards could not be read: ' + (err.message || 'try again'); }
  }

  /* ---------- the tools ---------- */

  function group(label, nodes){
    var g = el('div', 'se-group');
    if (label) g.appendChild(el('span', 'se-label', label));
    nodes.forEach(function(n){ g.appendChild(n); });
    return g;
  }
  // Changes every chosen thing it applies to; typing carries on if it was under way.
  function setOn(filter, fn){
    var ed = S.editing;
    selected().filter(filter).forEach(fn);
    if (ed) {
      var e = selected()[0];
      L.styleWords(ed.node, e); ed.node.parentNode.style.background = e.fill || '';
      ed.node.focus(); renderTools();
    } else changed();
  }
  function any(){ return true; }
  function isText(e){ return e.type === 'text'; }
  function toggle(label, title, key, value){
    var texts = selected().filter(isText);
    var on = texts.length && texts.every(function(e){ return value === undefined ? e[key] : e[key] === value; });
    var b = btn(label, title, function(){ setOn(isText, function(e){ e[key] = value === undefined ? !on : value; }); }, on ? 'on' : '');
    b.addEventListener('pointerdown', function(ev){ ev.preventDefault(); });   // keeps the typing cursor where it is
    return b;
  }
  function colorInput(title, value, fn){
    var i = el('input'); i.type = 'color'; i.title = title; i.setAttribute('aria-label', title);
    i.value = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff';
    i.addEventListener('change', function(){ fn(i.value); });
    return i;
  }

  function renderTools(){
    var box = S.ui.tools; box.textContent = '';
    box.appendChild(group('Add', [
      btn('Words', 'Add words (or double-click the screen)', function(){ addText(); }),
      btn('Card words', 'Put a card from this STORY board on the screen', pickCardWords),
      btn('Picture', 'Add a picture (or drop one on the screen)', function(){ S.ui.file.click(); }),
      btn('Box', 'Add a colored box', addBox)
    ]));
    var els = selected();
    if (!els.length) {
      box.appendChild(group('Screen color', [
        colorInput('This screen’s background', page().bg, function(v){ page().bg = v; changed(); }),
        btn('All screens', 'Give every screen this background', function(){ var bg = page().bg; S.doc.pages.forEach(function(p){ p.bg = bg; }); changed(); })
      ]));
      return;
    }
    var first = els[0];
    var texts = els.filter(isText);
    if (texts.length) {
      var t = texts[0];
      var font = el('select'); font.title = 'Font'; font.setAttribute('aria-label', 'Font');
      L.FONTS.forEach(function(f, i){ var o = el('option', null, f[0]); o.value = i; font.appendChild(o); });
      font.value = t.font;
      font.addEventListener('change', function(){ setOn(isText, function(e){ e.font = +font.value; }); });
      var size = el('input'); size.type = 'number'; size.min = 8; size.max = 400; size.value = t.size; size.title = 'Text size';
      size.setAttribute('aria-label', 'Text size');
      var resize = function(v){ v = Math.max(8, Math.min(400, Math.round(v) || t.size)); setOn(isText, function(e){ e.size = v; }); };
      size.addEventListener('change', function(){ resize(+size.value); });
      var smaller = btn('A−', 'Smaller', function(){ resize(t.size - Math.max(2, Math.round(t.size * 0.1))); });
      var bigger = btn('A+', 'Larger', function(){ resize(t.size + Math.max(2, Math.round(t.size * 0.1))); });
      [smaller, bigger].forEach(function(b){ b.addEventListener('pointerdown', function(ev){ ev.preventDefault(); }); });
      box.appendChild(group('Text', [font, smaller, size, bigger]));
      var b = toggle('B', 'Bold', 'bold'), it = toggle('I', 'Italic', 'italic'), un = toggle('U', 'Underline', 'underline');
      b.style.fontWeight = '700'; it.style.fontStyle = 'italic'; un.style.textDecoration = 'underline';
      box.appendChild(group('', [b, it, un, colorInput('Text color', t.color, function(v){ setOn(isText, function(e){ e.color = v; }); })]));
      box.appendChild(group('Words sit', [
        toggle('⇤', 'Left', 'align', 'left'), toggle('↔', 'Center', 'align', 'center'), toggle('⇥', 'Right', 'align', 'right'),
        toggle('⤒', 'Top', 'valign', 'top'), toggle('↕', 'Middle', 'valign', 'middle'), toggle('⤓', 'Bottom', 'valign', 'bottom')
      ]));
    }
    var fill = [colorInput('Fill color behind it', first.fill, function(v){ setOn(any, function(e){ e.fill = v; }); }),
                btn('None', 'No fill color', function(){ setOn(any, function(e){ e.fill = ''; }); })];
    var round = btn('◜', 'Rounded corners on or off', function(){ var r = first.radius ? 0 : 24; setOn(any, function(e){ e.radius = r; }); }, first.radius ? 'on' : '');
    box.appendChild(group('Fill', fill.concat([round])));
    if (first.type === 'image' && els.length === 1) box.appendChild(group('Picture', [
      btn(first.fit === 'cover' ? 'Show whole picture' : 'Fill the frame', 'Trim the picture to its frame, or show all of it', function(){ first.fit = first.fit === 'cover' ? 'contain' : 'cover'; changed(); }),
      btn('Whole screen', 'Make the picture the background', function(){
        first.x = 0; first.y = 0; first.w = W; first.h = H; first.fit = 'cover';
        page().els.splice(page().els.indexOf(first), 1); page().els.unshift(first); changed();
      })
    ]));
    box.appendChild(group('Place', [
      btn('Center ↔', 'Center across the screen', function(){ commitText(); selected().forEach(function(e){ e.x = Math.round((W - e.w) / 2); }); changed(); }),
      btn('Center ↕', 'Center down the screen', function(){ commitText(); selected().forEach(function(e){ e.y = Math.round((H - e.h) / 2); }); changed(); }),
      btn('Forward', 'Bring in front', function(){ layer(true); }),
      btn('Back', 'Send behind', function(){ layer(false); })
    ]));
    box.appendChild(group('', [
      btn('Duplicate', 'Duplicate (Ctrl D)', duplicate),
      btn('🗑', 'Delete (Delete key)', remove)
    ]));
    if (els.length === 1 && first.cardId) box.appendChild(group('', [
      el('span', 'se-label', 'These words are a card’s.'),
      btn('Unlink', 'Let these words differ from the card', function(){ commitText(); delete selected()[0].cardId; changed(); })
    ]));
  }

  function layer(front){
    commitText();
    var chosen = selected(), rest = page().els.filter(function(e){ return chosen.indexOf(e) < 0; });
    page().els = front ? rest.concat(chosen) : chosen.concat(rest);
    changed();
  }
  function duplicate(){
    commitText();
    var copies = selected().map(function(e){ var c = clone(e); c.id = L.uid(); c.x += 24; c.y += 24; delete c.cardId; return c; });
    page().els = page().els.concat(copies);
    S.sel = copies.map(function(c){ return c.id; });
    changed();
  }
  function remove(){
    commitText();
    page().els = page().els.filter(function(e){ return S.sel.indexOf(e.id) < 0; });
    S.sel = [];
    changed();
  }

  /* ---------- keys: nothing typed here reaches the board underneath ---------- */

  var clipboard = [];
  function onKey(e){
    if (!S || document.getElementById('fg-story-show')) return;
    // Inside the STORY board: only while the story is what was last clicked, is on screen, and nothing is open over it.
    if (S.embed && (!S.ov.offsetParent || (!S.hot && !S.editing) || document.querySelector('.sb-overlay.active'))) return;
    e.stopPropagation();
    var key = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    if (S.editing) {
      if (e.key === 'Escape') { e.preventDefault(); commitText(); }
      return;
    }
    if (/^(input|select|textarea)$/i.test(e.target.tagName) && e.target.type !== 'color') return;
    var done = true;
    if (e.key === 'Escape') { if (!closePick()) { if (S.sel.length) { S.sel = []; render(); } else if (!S.embed) close(); } }
    else if (cmd && key === 'z') step(e.shiftKey ? S.redo : S.undo, e.shiftKey ? S.undo : S.redo);
    else if (cmd && key === 'y') step(S.redo, S.undo);
    else if (cmd && key === 'd' && S.sel.length) duplicate();
    else if (cmd && key === 'a') { S.sel = page().els.map(function(x){ return x.id; }); render(); }
    else if (cmd && key === 'c' && S.sel.length) clipboard = clone(selected());
    else if (cmd && key === 'v' && clipboard.length) {
      var copies = clone(clipboard).map(function(c){ c.id = L.uid(); delete c.cardId; return c; });
      page().els = page().els.concat(copies); S.sel = copies.map(function(c){ return c.id; }); changed();
    }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel.length) remove();
    else if (e.key === 'Enter' && S.sel.length === 1 && selected()[0].type === 'text') startText(S.sel[0]);
    else if (/^Arrow/.test(e.key) && S.sel.length) {
      var d = e.shiftKey ? 10 : 1;
      selected().forEach(function(x){
        if (e.key === 'ArrowLeft') x.x -= d; else if (e.key === 'ArrowRight') x.x += d;
        else if (e.key === 'ArrowUp') x.y -= d; else x.y += d;
      });
      changed();
    }
    else done = false;
    if (done) e.preventDefault();
  }

  /* ---------- publishing ---------- */

  async function publish(){
    commitText();
    var intro = S.story.id === L.HOME_STORY.id;
    if (!window.confirm(intro
      ? 'PUBLISH: these screens become what every member sees from “What is T2T?”. Publish now?'
      : 'PUBLISH: this draft becomes the version that is shown. Publish now?')) return;
    var doc = clone(S.doc);
    try{
      await L.write(S.story, 'published', doc);
      S.published = doc; S.publishedAt = Date.now(); status(''); paintTop();
    }catch(err){ status('Not published: ' + (err.message || 'try again'), true); }
  }
  async function takeDown(){
    if (!window.confirm(S.story.id === L.HOME_STORY.id
      ? 'Take it down? “What is T2T?” goes back to showing the cards. Your screens stay here.'
      : 'Take it down? Your screens stay here.')) return;
    try{ await L.unpublish(S.story.id); S.published = null; status(''); paintTop(); }
    catch(err){ status('Could not unpublish: ' + (err.message || 'try again'), true); }
  }

  window.FGStoryEditor = { open: open, openForCard: openForCard, chooser: chooser, mount: mount, unmount: unmount, pageIds: pageIds, refreshCards: refreshCards };
})();
