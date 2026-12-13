/* ============================================================
   STORY LAYOUT, the shared core (Dec 13 2026, Larry: "build story
   board layout board with full edit flexibility").

   A STORY board's screens, laid out freely. This file is what the
   editor (story-layout-editor.js), SHOW, and the opening story
   (engine/intro-story.js) all share: the shape of a layout, how one
   screen is drawn, how layouts are read and saved, and the full
   screen player.

   A layout: { v:1, pages:[ { id, name, bg, els:[ element ] } ] }
   An element: { id, type:'text'|'image'|'box', x, y, w, h, ... } on a
   1600 x 900 screen; later in the list = in front. A text element
   made from a card carries cardId.

   SAVED in the story_layouts table, one 'draft' and one 'published'
   row per STORY board. PUBLISH copies the draft over the published
   one; players only ever read the published one.
   ============================================================ */
(function(){
  var W = 1600, H = 900;
  var INTRO_TOPIC = 'c91d3666-7ea0-450f-9bf7-05cba13304c9';   // the opening story's cards (INTRO SCREENS)
  // THE HOME SCREEN'S STORY (Dec 13 2026, Larry published it and expected the Home Screen to follow): the WHAT IS T2T? STORY board.
  // Its published screens are what every member sees from the Home Screen's What is T2T? button.
  var HOME_STORY = { id: '652c7ad2-9a24-4350-867f-59c929d8b255', topicId: 'a1000000-0000-4000-8000-000000000001', name: 'WHAT IS T2T?' };
  // One story, one layout: the INTRO SCREENS board opens the Home Screen's story rather than keeping a second set.
  function homeOf(story){ return story && story.topicId === INTRO_TOPIC ? { id: HOME_STORY.id, topicId: HOME_STORY.topicId, name: HOME_STORY.name } : story; }

  var FONTS = [
    ['Playfair', "'Playfair Display', Georgia, serif"],
    ['Lora', "'Lora', Georgia, serif"],
    ['Georgia', 'Georgia, serif'],
    ['Montserrat', "'Montserrat', Arial, sans-serif"],
    ['Arial', 'Arial, Helvetica, sans-serif'],
    ['Oswald', "'Oswald', 'Arial Narrow', sans-serif"],
    ['Caveat (hand)', "'Caveat', cursive"],
    ['Dancing (script)', "'Dancing Script', cursive"],
    ['Typewriter', "'Courier New', Courier, monospace"]
  ];

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function sb(){ return window.T2T && window.T2T.sb; }

  function injectStyle(){
    if (document.getElementById('fg-story-layout-style')) return;
    var link = el('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&family=Montserrat:ital,wght@0,400;0,700;1,400;1,700&family=Oswald:wght@400;700&family=Dancing+Script:wght@400;700&display=swap';
    document.head.appendChild(link);
    var s = el('style');
    s.id = 'fg-story-layout-style';
    s.textContent = ''
      + '.sl-stage{position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;transform-origin:0 0;overflow:hidden;text-align:left}'
      + '.sl-el{position:absolute;box-sizing:border-box}'
      + '.sl-text{display:flex;flex-direction:column}'
      + '.sl-words{width:100%;white-space:pre-wrap;overflow-wrap:normal;word-break:normal;line-height:1.25;outline:none;padding:4px 8px;box-sizing:border-box}'
      + '.sl-el img{width:100%;height:100%;display:block;pointer-events:none;-webkit-user-drag:none}'
      + '.sl-linked{cursor:pointer}.sl-linked:hover{text-decoration:underline}'
      + '#fg-story-show{position:fixed;inset:0;z-index:99000;background:#111b28;display:flex;flex-direction:column}'
      + '#fg-story-show .sh-area{flex:1;position:relative;min-height:0;overflow:hidden}'
      + '#fg-story-show .sh-frame{position:absolute;overflow:hidden}'
      + '#fg-story-show .sh-flow{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;padding:56px 22px 20px;box-sizing:border-box}'
      + '#fg-story-show .sh-bar{display:flex;justify-content:center;align-items:center;gap:28px;padding:10px 16px 16px}'
      + '#fg-story-show button{cursor:pointer;font-family:inherit;color:#1a3a5c;background:#fff;border:1.5px solid rgba(0,0,0,.18);border-radius:14px}'
      + '#fg-story-show .sh-nav{font-size:26px;min-width:60px;height:48px}'
      + '#fg-story-show .sh-nav[disabled]{visibility:hidden}'
      + '#fg-story-show .sh-x{position:absolute;top:10px;right:12px;width:38px;height:38px;border-radius:50%;font-size:18px;z-index:3}';
    document.head.appendChild(s);
  }

  function blankPage(){ return { id: uid(), name: '', bg: '#fdf8f0', els: [] }; }
  function textEl(text, o){
    var e = { id: uid(), type: 'text', x: 400, y: 375, w: 800, h: 150, text: text, font: 0, size: 48,
              color: '#1a3a5c', bold: false, italic: false, underline: false, align: 'center', valign: 'middle', fill: '', radius: 0 };
    for (var k in (o || {})) e[k] = o[k];
    return e;
  }

  /* ---------- drawing one screen ---------- */

  function safeUrl(u){ return /^https:\/\//i.test(String(u || '')) ? u : ''; }

  function styleWords(words, e){
    words.style.fontFamily = (FONTS[e.font] || FONTS[0])[1];
    words.style.fontSize = e.size + 'px';
    words.style.color = e.color;
    words.style.fontWeight = e.bold ? '700' : '400';
    words.style.fontStyle = e.italic ? 'italic' : 'normal';
    words.style.textDecoration = e.underline ? 'underline' : '';
    words.style.textAlign = e.align;
  }

  function drawElement(e){
    var box = el('div', 'sl-el sl-' + e.type);
    box.dataset.id = e.id;
    box.style.left = e.x + 'px'; box.style.top = e.y + 'px';
    box.style.width = e.w + 'px'; box.style.height = e.h + 'px';
    box.style.background = e.fill || '';
    box.style.borderRadius = (e.radius || 0) + 'px';
    if (e.type === 'text') {
      box.style.justifyContent = e.valign === 'top' ? 'flex-start' : (e.valign === 'bottom' ? 'flex-end' : 'center');
      var words = el('div', 'sl-words', e.text);
      styleWords(words, e);
      box.appendChild(words);
    } else if (e.type === 'image') {
      var img = el('img');
      img.alt = '';
      img.src = safeUrl(e.src);
      img.style.objectFit = e.fit === 'cover' ? 'cover' : 'contain';
      img.style.borderRadius = 'inherit';
      box.appendChild(img);
    }
    return box;
  }

  /* Words never split: a word too long for its box gets smaller type instead. */
  function fitWords(root){
    Array.prototype.forEach.call(root.querySelectorAll('.sl-words'), function(w){
      var size = parseFloat(w.style.fontSize), guard = 0;
      while (w.scrollWidth > w.clientWidth + 1 && size > 8 && guard++ < 200) { size -= 2; w.style.fontSize = size + 'px'; }
    });
  }

  function drawStage(page){
    var stage = el('div', 'sl-stage');
    stage.style.background = page.bg || '#fdf8f0';
    page.els.forEach(function(e){ stage.appendChild(drawElement(e)); });
    return stage;
  }

  /* ---------- reading and saving ---------- */

  async function read(storyId){
    var res = await sb().from('story_layouts').select('version,doc,updated_at').eq('story_id', storyId);
    if (res.error) throw res.error;
    var out = { draft: null, published: null, publishedAt: null };
    (res.data || []).forEach(function(r){ out[r.version] = r.doc; if (r.version === 'published') out.publishedAt = r.updated_at; });
    return out;
  }

  async function write(story, version, doc){
    var res = await sb().from('story_layouts').upsert({
      story_id: story.id, version: version, topic_id: story.topicId, doc: doc,
      shared: version === 'published' && story.id === HOME_STORY.id,
      updated_at: new Date().toISOString()
    }, { onConflict: 'story_id,version' });
    if (res.error) throw res.error;
  }

  async function unpublish(storyId){
    var res = await sb().from('story_layouts').delete().eq('story_id', storyId).eq('version', 'published');
    if (res.error) throw res.error;
  }

  async function publishedForHome(){
    try{
      if (!sb()) return null;
      var res = await sb().from('story_layouts').select('doc').eq('story_id', HOME_STORY.id).eq('version', 'published')
        .eq('shared', true).limit(1);
      if (res.error || !res.data || !res.data.length) return null;
      var doc = res.data[0].doc;
      return doc && doc.pages && doc.pages.length ? doc : null;
    }catch(e){ console.warn('Published screens could not be read', e); return null; }
  }

  /* The cards a layout's words came from, by id. */
  async function cardsFor(doc){
    var ids = [];
    doc.pages.forEach(function(p){ p.els.forEach(function(e){ if (e.cardId && ids.indexOf(e.cardId) < 0) ids.push(e.cardId); }); });
    var map = {};
    if (!ids.length) return map;
    var res = await sb().from('ideas').select('id,subject,text_content,idea_text,locked,flag_counts,features,info_id').in('id', ids);
    if (res.error) throw res.error;
    (res.data || []).forEach(function(c){ map[c.id] = c; });
    return map;
  }

  /* ---------- the player ---------- */

  // opts.onEnd: the last arrow leads somewhere (the opening story goes on to the Sea of Ideas). opts.endLabel names it.
  async function play(doc, opts){
    opts = opts || {};
    if (document.getElementById('fg-story-show') || !doc || !doc.pages.length) return;
    injectStyle();
    var at = 0, cards = {};
    try{ cards = await cardsFor(doc); }catch(e){ console.warn('Story cards could not be read', e); }

    var ov = el('div'); ov.id = 'fg-story-show';
    var x = button('sh-x', '✕', 'Close', close);
    var area = el('div', 'sh-area');
    var bar = el('div', 'sh-bar');
    var back = button('sh-nav', '⬅️', 'Back', function(){ go(-1); });
    var next = button('sh-nav', '➡️', 'Next', function(){ go(1); });
    bar.appendChild(back); bar.appendChild(next);
    ov.appendChild(x); ov.appendChild(area); ov.appendChild(bar);
    document.body.appendChild(ov);

    function button(cls, text, label, fn){
      var b = el('button', cls, text); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label);
      b.addEventListener('click', fn); return b;
    }
    function close(){
      ov.remove();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', render);
    }
    function go(step){
      var to = at + step;
      if (to >= doc.pages.length) { if (opts.onEnd) { close(); opts.onEnd(); } return; }
      if (to < 0) return;
      at = to; render();
    }
    function onKey(e){
      if (document.querySelector('[data-fg-info-popup]')) return;   // the Info popup takes its own keys
      e.stopPropagation();
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    }
    function dress(words, e){
      var card = e.cardId && cards[e.cardId], info = window.T2TInfoFlag, counts = window.T2TFlagCounts;
      if (!card || !info) return;
      if (card.info_id) {
        words.classList.add('sl-linked');
        words.addEventListener('click', function(){ info.open(card.id, e.text); });
      }
      if (counts && counts.count(card, 'info') > 0 && info.isOn(card)) {
        var mark = el('span'); mark.style.marginLeft = '12px';
        mark.innerHTML = info.markHTML(26, card.id, e.text, info.lookOf(card));
        words.appendChild(mark);
      }
    }
    function render(){
      var page = doc.pages[at];
      area.textContent = '';
      var aw = area.clientWidth, ah = area.clientHeight;
      if (aw < 700 && ah > aw) renderFlow(page, aw);   // a phone held upright: top to bottom, at a readable size
      else {
        var k = Math.min(aw / W, ah / H);
        var frame = el('div', 'sh-frame');
        frame.style.width = (W * k) + 'px'; frame.style.height = (H * k) + 'px';
        frame.style.left = ((aw - W * k) / 2) + 'px'; frame.style.top = ((ah - H * k) / 2) + 'px';
        var stage = drawStage(page);
        stage.style.transform = 'scale(' + k + ')';
        frame.appendChild(stage); area.appendChild(frame);
        fitWords(stage);
        page.els.forEach(function(e){
          if (e.type !== 'text') return;
          var w = stage.querySelector('[data-id="' + e.id + '"] .sl-words'); if (w) dress(w, e);
        });
      }
      back.disabled = at === 0;
      next.disabled = at === doc.pages.length - 1 && !opts.onEnd;
      next.title = at === doc.pages.length - 1 && opts.endLabel ? opts.endLabel : 'Next';
    }
    function renderFlow(page, aw){
      var flow = el('div', 'sh-flow');
      flow.style.background = page.bg || '#fdf8f0';
      var k = aw / 900;
      page.els.slice().sort(function(a, b){ return (a.y - b.y) || (a.x - b.x); }).forEach(function(e){
        if (e.type === 'text') {
          var words = el('div', 'sl-words', e.text);
          styleWords(words, e);
          words.style.fontSize = Math.max(16, e.size * k) + 'px';
          words.style.background = e.fill || '';
          words.style.margin = '9px 0';
          words.style.flex = '0 0 auto';
          flow.appendChild(words); dress(words, e);
        } else if (e.type === 'image') {
          var img = el('img'); img.alt = ''; img.src = safeUrl(e.src);
          img.style.cssText = 'max-width:100%;align-self:center;margin:9px 0;flex:0 0 auto;width:' + Math.min(100, Math.round(e.w / W * 160)) + '%';
          flow.appendChild(img);
        }
      });
      if (flow.firstChild) { flow.firstChild.style.marginTop = 'auto'; flow.lastChild.style.marginBottom = 'auto'; }
      area.appendChild(flow);
    }

    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', render);
    var sx = null;
    area.addEventListener('touchstart', function(e){ sx = e.touches[0].clientX; }, { passive: true });
    area.addEventListener('touchend', function(e){
      if (sx === null) return;
      var d = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(d) > 60) go(d < 0 ? 1 : -1);
    }, { passive: true });
    render();
  }

  window.FGStoryLayout = {
    W: W, H: H, FONTS: FONTS, INTRO_TOPIC: INTRO_TOPIC, HOME_STORY: HOME_STORY, homeOf: homeOf,
    el: el, uid: uid, injectStyle: injectStyle, blankPage: blankPage, textEl: textEl,
    styleWords: styleWords, drawElement: drawElement, drawStage: drawStage, fitWords: fitWords,
    read: read, write: write, unpublish: unpublish, publishedForHome: publishedForHome, cardsFor: cardsFor, play: play
  };
})();
