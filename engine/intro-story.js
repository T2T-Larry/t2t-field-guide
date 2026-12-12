/* ============================================================
   INTRO STORY -- the opening story of T2T, three full screens,
   no TV frame (Dec 12 2026, Larry: "yes for screens without tv").
   Opens from the question mark button on the T2T HUB and ends at
   the Sea of Ideas.

   The words are cards on the VISION board: LIBRARY > STORIES >
   INTRO SCREENS > SCREEN 1, 2, 3 (one card = one line, in order),
   so editing a card changes the screen. They are library shared,
   so every member reads the same ones. The built-in copy below is
   only used if the cards cannot be read.
   ============================================================ */
(function(){
  var ROOT_ID = 'c91d3666-7ea0-450f-9bf7-05cba13304c9';
  var FALLBACK = [
    ['T2T', 'Thoughts to Things', 'A Choose Your Own Adventure Experience', 'By Larry Smithers & Bill Fritsch', 'Every great journey starts with a single step.'],
    ['Every great invention started as a thought.', 'The light bulb… The airplane… The internet… The vaccine… The symphony.', 'Every single one: thought first.', 'And every one of them began when someone answered one question.'],
    ['What do you want?', '"Most people don\'t know what they want, but they\'re pretty sure they haven\'t got it."', 'Alfred E. Neuman']
  ];

  var slides = [], at = 0;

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
      + '#t2t-intro .in-x{position:absolute;top:12px;right:14px;width:38px;height:38px;border-radius:50%;font-size:18px}'
      + '#t2t-intro .in-sea{display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 30px;font-size:16px;font-weight:600}'
      + '#t2t-intro .in-sea span{font-size:56px;line-height:1}';
    document.head.appendChild(s);
  }

  /* The cards, in board order. Falls back to the built-in copy. */
  async function load(){
    try{
      var sb = window.T2T && window.T2T.sb;
      if (!sb) return FALLBACK;
      var screens = await sb.from('ideas').select('id').eq('cluster_id', ROOT_ID).eq('content_type', 'header').order('sort_order');
      if (screens.error || !screens.data || !screens.data.length) return FALLBACK;
      var ids = screens.data.map(function(r){ return r.id; });
      var cards = await sb.from('ideas').select('cluster_id,subject,text_content,idea_text,sort_order').in('cluster_id', ids).order('sort_order');
      if (cards.error || !cards.data) return FALLBACK;
      var out = ids.map(function(id){
        return cards.data.filter(function(c){ return c.cluster_id === id; })
          .map(function(c){ return String(c.subject || c.text_content || c.idea_text || '').trim(); })
          .filter(function(t){ return t && t.toUpperCase() !== 'PARKING LOT'; });
      }).filter(function(lines){ return lines.length; });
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
    if (next < 0 || next >= slides.length) return;
    at = next;
    render();
  }

  function onKey(e){
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight') { e.stopPropagation(); go(1); }
    else if (e.key === 'ArrowLeft') { e.stopPropagation(); go(-1); }
  }

  function toSea(){
    close();
    var sys = window.DrawerSystem;
    if (sys && sys.openHubBoard) sys.openHubBoard(sys.hubBoards[0]);
  }

  function render(){
    var ov = document.getElementById('t2t-intro');
    if (!ov) return;
    var last = at === slides.length - 1;
    var body = ov.querySelector('.in-body');
    body.textContent = '';
    var page = el('div', 'in-page');
    slides[at].forEach(function(line, i){ page.appendChild(el('div', i ? 'in-line' : 'in-big', line)); });
    if (last) {
      var sea = el('button', 'in-sea');
      sea.type = 'button';
      sea.appendChild(el('span', '', '💡'));
      sea.appendChild(document.createTextNode('Sea of Ideas'));
      sea.addEventListener('click', toSea);
      page.appendChild(sea);
    }
    body.appendChild(page);
    body.scrollTop = 0;
    ov.querySelector('.in-back').disabled = at === 0;
    ov.querySelector('.in-next').disabled = last;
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
    at = 0;
    render();
  }

  window.T2TIntro = { open: open, close: close };
})();
