/* ============================================================
   INTRO STORY -- the opening story of T2T, full screens,
   no TV frame (Dec 12 2026, Larry: "yes for screens without tv").
   Opens from the question mark button on the T2T HUB. The arrow on
   the last page goes to the real Sea of Ideas, which is SCREEN 5,
   and that opens the Sea of Ideas button for good (Dec 12 2026,
   Larry: "SCREEN 5 should be the first Sea of Ideas").

   The words are cards on the VISION board: LIBRARY > STORIES >
   INTRO SCREENS > SCREEN 1, 2, 3, 4 (one card = one line, in order),
   so editing a card changes the screen. The screen whose first card is
   "(Sea of Ideas screen)" is not a page: its first line outside
   parentheses is the big question shown on the Sea of Ideas. They are library shared,
   so every member reads the same ones. The built-in copy below is
   only used if the cards cannot be read. A card wearing the ⓘ
   shows it beside its line (controls/info-flag.js). A card that
   points to an explanation (info_id) has its whole line as a link:
   it underlines on hover and opens that explanation in the same
   popup, so the reader keeps their place (Dec 12 2026, Larry).
   ============================================================ */
(function(){
  var ROOT_ID = 'c91d3666-7ea0-450f-9bf7-05cba13304c9';
  var FALLBACK = [
    ['T2T', 'Thoughts to Things', 'The Pursuit of What You Want', 'By Larry Smithers & Bill Fritsch', 'Every great journey starts with a single step.'],
    ['Every great invention started as a thought.', 'The light bulb… The airplane… The internet… The vaccine… The symphony.', 'Every single one: thought first.', 'And every one of them began when someone answered one question.'],
    ['What do you want?', '"Most people don\'t know what they want, but they\'re pretty sure they haven\'t got it."', 'Alfred E. Neuman'],
    ['Do you know what you want?']
  ];

  var slides = [], at = 0;
  var SEA_MARK = /^\(sea of ideas screen\)/i;
  var seaQuestion = 'What do you want?';

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function injectStyle(){
    if (document.getElementById('t2t-intro-style')) return;
    var s = el('style');
    s.id = 't2t-intro-style';
    s.textContent = ''
      + '#t2t-intro{position:fixed;inset:0;z-index:99000;background:#fdf8f0;color:#1a3a5c;display:flex;flex-direction:column}'
      + '#t2t-intro .in-body{flex:1;overflow:auto;display:flex;flex-direction:column;padding:56px 28px 20px}'
      + '#t2t-intro .in-page{margin:auto;max-width:760px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:22px}'
      + '#t2t-intro .in-big{font-family:"Playfair Display",Georgia,serif;font-weight:700;font-size:clamp(32px,7vw,64px);line-height:1.2}'
      + '#t2t-intro .in-line{font-size:clamp(17px,2.6vw,24px);line-height:1.6;color:#4a4236}'
      + '#t2t-intro .in-bar{display:flex;justify-content:center;align-items:center;gap:28px;padding:14px 16px 24px}'
      + '#t2t-intro button{cursor:pointer;font-family:inherit;color:#1a3a5c;background:#fff;border:1.5px solid rgba(0,0,0,.18);border-radius:14px}'
      + '#t2t-intro .in-nav{font-size:28px;min-width:64px;height:52px}'
      + '#t2t-intro .in-nav[disabled]{visibility:hidden}'
      /* Screen 1: its last line sits midway between the line above and the arrows. */
      + '#t2t-intro .in-body.in-first{padding-bottom:0}'
      + '#t2t-intro .in-first .in-page{flex:1;width:100%;margin:0 auto}'
      + '#t2t-intro .in-first .in-page::before{content:"";flex:.6}'
      + '#t2t-intro .in-foot{flex:1;display:flex;align-items:center;justify-content:center;min-height:70px;padding-bottom:8px;font-style:italic}'
      + '#t2t-intro .in-link{cursor:pointer;text-underline-offset:4px}'
      + '#t2t-intro .in-link:hover,#t2t-intro .in-link:focus-visible{text-decoration:underline}'
      + '#t2t-intro .in-x{position:absolute;top:12px;right:14px;width:38px;height:38px;border-radius:50%;font-size:18px}';
    document.head.appendChild(s);
  }

  /* The cards, in board order. Falls back to the built-in copy. */
  async function load(){
    try{
      var sb = window.T2T && window.T2T.sb;
      if (!sb) return FALLBACK;
      var screens = await sb.from('ideas').select('id,storyboard_kind').eq('cluster_id', ROOT_ID).eq('content_type', 'header').order('sort_order');
      if (screens.error || !screens.data || !screens.data.length) return FALLBACK;
      // The topic's own STORY, PLAN and Sea of Ideas boards live here too; they are boards, not screens.
      var ids = screens.data.filter(function(r){ return ['SHARE','PLAN','SEA'].indexOf(r.storyboard_kind) < 0; }).map(function(r){ return r.id; });
      var cards = await sb.from('ideas').select('id,cluster_id,subject,text_content,idea_text,sort_order,flag_counts,features,info_id').in('cluster_id', ids).order('sort_order');
      if (cards.error || !cards.data) return FALLBACK;
      var out = ids.map(function(id){
        return cards.data.filter(function(c){ return c.cluster_id === id; })
          .map(function(c){ return { text: String(c.subject || c.text_content || c.idea_text || '').trim(), card: c }; })
          .filter(function(l){ return l.text && l.text.toUpperCase() !== 'PARKING LOT'; });
      }).filter(function(lines){
        if (!lines.length) return false;
        if (!SEA_MARK.test(lines[0].text)) return true;
        var q = lines.filter(function(l){ return l.text.charAt(0) !== '('; })[0];
        if (q) seaQuestion = q.text;
        return false;
      });
      return out.length ? out : FALLBACK;
    }catch(e){
      console.error('Intro story: could not read the cards', e);
      return FALLBACK;
    }
  }

  function close(){
    var ov = document.getElementById('t2t-intro');
    if (ov) ov.remove();
    document.removeEventListener('keydown', onKey, true);
  }

  function go(step){
    var next = at + step;
    if (slides.length && next >= slides.length) { finish(); return; }
    if (next < 0 || next >= slides.length) return;
    at = next;
    render();
  }

  function onKey(e){
    if (document.querySelector('[data-fg-info-popup]')) return;   // the ⓘ popup takes its own keys
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight') { e.stopPropagation(); go(1); }
    else if (e.key === 'ArrowLeft') { e.stopPropagation(); go(-1); }
  }

  /* The end of the story: on to the person's WHAT DO YOU WANT? Sea of Ideas, with the question above it. */
  function finish(){
    close();
    if (window.T2THubScreen && window.T2THubScreen.introDone) window.T2THubScreen.introDone(seaQuestion);
  }

  /* The ⓘ on a line whose card wears it: the same mark and popup as on the boards. */
  function addInfo(row, card, title){
    var info = window.T2TInfoFlag, counts = window.T2TFlagCounts;
    if (!card || !info || !counts || !(counts.count(card, 'info') > 0) || !info.isOn(card)) return;
    var mark = el('span');
    mark.style.marginLeft = '10px';
    mark.innerHTML = info.markHTML(22, card.id, title, info.lookOf(card));
    row.appendChild(mark);
  }

  /* The line's words; a link when the card points to an explanation. */
  function words(card, text){
    var w = el('span', '', text);
    var info = window.T2TInfoFlag;
    if (!card || !card.info_id || !info) return w;
    w.className = 'in-link';
    w.tabIndex = 0;
    w.setAttribute('role', 'link');
    w.addEventListener('click', function(){ info.open(card.id, text); });
    w.addEventListener('keydown', function(e){ if (e.key === 'Enter') info.open(card.id, text); });
    return w;
  }

  function render(){
    var ov = document.getElementById('t2t-intro');
    if (!ov) return;
    var last = at === slides.length - 1;
    var body = ov.querySelector('.in-body');
    body.textContent = '';
    body.classList.toggle('in-first', at === 0);
    var page = el('div', 'in-page');
    slides[at].forEach(function(line, i){
      var text = typeof line === 'string' ? line : line.text;
      var row = el('div', i ? 'in-line' : 'in-big');
      row.appendChild(words(line.card, text));
      addInfo(row, line.card, text);
      if (at === 0 && i && i === slides[at].length - 1) {
        var foot = el('div', 'in-foot');
        foot.appendChild(row);
        page.appendChild(foot);
      } else page.appendChild(row);
    });
    body.appendChild(page);
    body.scrollTop = 0;
    ov.querySelector('.in-back').disabled = at === 0;
    ov.querySelector('.in-next').setAttribute('aria-label', last ? 'Sea of Ideas' : 'Next');
  }

  function button(cls, text, label, onClick){
    var b = el('button', cls, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  async function open(){
    if (document.getElementById('t2t-intro')) return;
    injectStyle();
    var ov = el('div');
    ov.id = 't2t-intro';
    ov.appendChild(button('in-x', '✕', 'Close', close));
    ov.appendChild(el('div', 'in-body'));
    var bar = el('div', 'in-bar');
    bar.appendChild(button('in-nav in-back', '⬅️', 'Back', function(){ go(-1); }));
    bar.appendChild(button('in-nav in-next', '➡️', 'Next', function(){ go(1); }));
    ov.appendChild(bar);
    document.body.appendChild(ov);
    document.addEventListener('keydown', onKey, true);
    slides = await load();
    // Dec 13 2026: screens arranged on the STORY board's LAYOUT and PUBLISHED are shown instead of the plain card pages.
    var doc = window.FGStoryLayout && await FGStoryLayout.publishedForHome();
    if (doc) {
      if (!document.getElementById('t2t-intro')) return;   // closed while loading
      close();
      FGStoryLayout.play(doc, { endLabel: 'Sea of Ideas', onEnd: finish });
      return;
    }
    at = 0;
    render();
  }

  window.T2TIntro = { open: open, close: close, load: load };
})();
