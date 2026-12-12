/* ============================================================
   SEA CATALYST TRAY -- the "What do you want?" checklist down the
   left side of the Sea of Ideas (Dec 12 2026, Larry: "build tray.
   What do you want? is the title of the checklist tray"). The
   headings spark ideas; they never file them. Ideas still land
   anywhere and are clustered later into the first VISION board.

   The headings are the cards of the What do you want? VISION
   board's TEMPLATE HEADERS (library shared, so every member reads
   them): edit a card and the tray changes. A "*" card is the
   template's own title and is not listed. Checks are remembered on
   the person's account, per topic. session.js calls show().
   ============================================================ */
(function(){
  var HEADINGS_ID = '022e8a04-b262-4acf-b3b5-c061eb11b8e7';
  var TITLE = 'What do you want?';
  var CHECKS = 't2t_want_checks';     // { topicId: [card ids] } on the account
  var HIDDEN = 't2t-want-tray-hidden'; // this device only
  var SPOT = 't2t-want-tray-spot';     // this device only: where it was dragged to
  var topic = null, items = null;

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function injectStyle(){
    if (document.getElementById('t2t-sea-tray-style')) return;
    var s = el('style');
    s.id = 't2t-sea-tray-style';
    s.textContent = ''
      + '#isx-tray{position:absolute;top:10px;left:10px;width:170px;max-height:calc(100% - 20px);box-sizing:border-box;z-index:6;display:flex;flex-direction:column;background:#dbeeff;border:2px solid #1a3a5c;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.22);color:#1a3a5c;font-size:calc(13px * var(--fg-text-scale,1))}'
      + '#isx-tray .tr-head{display:flex;align-items:center;gap:6px;padding:10px 8px 8px 12px;border-bottom:1.5px solid #a9cce3;cursor:grab;touch-action:none;user-select:none}'
      + '#isx-tray .tr-head:active{cursor:grabbing}'
      + '#isx-tray .tr-title{flex:1;font-family:"Playfair Display",Georgia,serif;font-weight:700;font-size:calc(14px * var(--fg-text-scale,1))}'
      + '#isx-tray button{cursor:pointer;background:transparent;border:0;color:#1a3a5c;font-family:inherit;padding:2px 6px}'
      + '#isx-tray .tr-list{overflow:auto;padding:6px 8px 10px}'
      + '#isx-tray .tr-row{display:flex;align-items:flex-start;gap:8px;padding:6px 4px}'
      + '#isx-tray .tr-row label{flex:1;display:flex;gap:8px;cursor:pointer;line-height:1.3}'
      + '#isx-tray .tr-row input{margin:2px 0 0;flex-shrink:0}'
      + '#isx-tray .tr-name{font-weight:700}'
      + '#isx-tray .tr-hint{display:block;font-weight:400;font-style:italic;color:#5a6b7d;font-size:calc(11px * var(--fg-text-scale,1))}'
      + '#isx-tray .tr-row input:checked + span{opacity:.5}'
      + '#isx-tray.tr-closed{width:auto}'
      + '#isx-tray.tr-closed .tr-head{border:0;padding:4px 4px 4px 10px}'
      + '#isx-tray.tr-closed .tr-list{display:none}';
    document.head.appendChild(s);
  }

  async function session(){
    var sb = window.T2T && window.T2T.sb;
    if (!sb) return null;
    var s = await sb.auth.getSession();
    var user = s && s.data && s.data.session && s.data.session.user;
    return user ? { sb: sb, user: user } : null;
  }

  function isHidden(){
    try{
      var v = localStorage.getItem(HIDDEN);
      if (v !== null) return v === '1';
    }catch(e){}
    return window.innerWidth < 700;
  }

  /* Put the tray at x,y, kept inside the board. */
  function place(tray, x, y){
    var board = tray.parentNode;
    if (!board || !board.clientWidth) return;
    x = Math.max(0, Math.min(x, board.clientWidth - tray.offsetWidth));
    y = Math.max(0, Math.min(y, board.clientHeight - 40));
    tray.style.left = x + 'px';
    tray.style.top = y + 'px';
    tray.style.maxHeight = 'calc(100% - ' + (y + 10) + 'px)';
  }

  function restore(tray){
    try{
      var p = JSON.parse(localStorage.getItem(SPOT));
      if (p) place(tray, p.x, p.y);
    }catch(e){}
  }

  /* Drag by the title band. */
  function makeDraggable(tray, handle){
    var from = null;
    handle.addEventListener('pointerdown', function(e){
      if (e.button > 0 || e.target.closest('button')) return;
      from = { x: e.clientX - tray.offsetLeft, y: e.clientY - tray.offsetTop };
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    handle.addEventListener('pointermove', function(e){
      if (from) place(tray, e.clientX - from.x, e.clientY - from.y);
    });
    function end(){
      if (!from) return;
      from = null;
      try{ localStorage.setItem(SPOT, JSON.stringify({ x: tray.offsetLeft, y: tray.offsetTop })); }catch(e){}
    }
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  function setHidden(tray, hidden){
    tray.classList.toggle('tr-closed', hidden);
    var b = tray.querySelector('.tr-toggle');
    b.textContent = hidden ? '▸' : '◂';
    b.setAttribute('aria-label', hidden ? 'Open the tray' : 'Close the tray');
    b.setAttribute('aria-expanded', hidden ? 'false' : 'true');
  }

  function build(){
    var board = document.getElementById('isx-board');
    if (!board) return null;
    var tray = document.getElementById('isx-tray');
    if (tray) return tray;
    injectStyle();
    tray = el('div'); tray.id = 'isx-tray';
    var head = el('div', 'tr-head');
    head.appendChild(el('div', 'tr-title', TITLE));
    var toggle = el('button', 'tr-toggle'); toggle.type = 'button';
    toggle.addEventListener('click', function(){
      var hidden = !tray.classList.contains('tr-closed');
      try{ localStorage.setItem(HIDDEN, hidden ? '1' : '0'); }catch(e){}
      setHidden(tray, hidden);
    });
    head.appendChild(toggle);
    tray.appendChild(head);
    makeDraggable(tray, head);
    tray.appendChild(el('div', 'tr-list'));
    // The tray scrolls and clicks by itself; the board's zoom, lasso and background picker stay out of it.
    ['wheel', 'mousedown', 'dblclick'].forEach(function(t){ tray.addEventListener(t, function(e){ e.stopPropagation(); }); });
    board.appendChild(tray);
    setHidden(tray, isHidden());
    return tray;
  }

  async function save(id, on){
    try{
      var s = await session(); if (!s) return;
      var all = Object.assign({}, (s.user.user_metadata || {})[CHECKS]);
      var list = (all[topic] || []).filter(function(x){ return x !== id; });
      if (on) list.push(id);
      all[topic] = list;
      var data = {}; data[CHECKS] = all;
      var r = await s.sb.auth.updateUser({ data: data });
      if (r.error) throw r.error;
    }catch(e){ console.error('Sea tray: the check was not saved', e); }
  }

  function row(card, checked){
    var name = String(card.subject || card.text_content || '').trim();
    var wrap = el('div', 'tr-row');
    var label = el('label');
    var box = el('input'); box.type = 'checkbox'; box.checked = checked;
    box.addEventListener('change', function(){ save(card.id, box.checked); });
    var words = el('span');
    words.appendChild(el('span', 'tr-name', name));
    var hint = String(card.subject ? card.text_content || '' : '').trim();
    if (hint) words.appendChild(el('span', 'tr-hint', hint));
    label.appendChild(box); label.appendChild(words);
    wrap.appendChild(label);
    if (card.info_id && window.T2TInfoFlag) {
      var info = el('button', '', 'ⓘ'); info.type = 'button';
      info.setAttribute('aria-label', 'About ' + name);
      info.addEventListener('click', function(){ window.T2TInfoFlag.open(card.id, name); });
      wrap.appendChild(info);
    }
    return wrap;
  }

  async function show(topicId){
    if (!topicId) return;
    var tray = build(); if (!tray) return;
    var id = String(topicId);
    if (topic === id && items) return;
    topic = id;
    try{
      var s = await session(); if (!s) return;
      var r = await s.sb.from('ideas').select('id,subject,text_content,sort_order,info_id').eq('cluster_id', HEADINGS_ID).order('sort_order');
      if (r.error) throw r.error;
      if (topic !== id) return;   // moved on while reading
      items = r.data.filter(function(c){
        var n = String(c.subject || c.text_content || '').trim();
        return n && n.charAt(0) !== '*';
      });
      var done = ((s.user.user_metadata || {})[CHECKS] || {})[id] || [];
      var list = tray.querySelector('.tr-list');
      list.textContent = '';
      items.forEach(function(c){ list.appendChild(row(c, done.indexOf(c.id) !== -1)); });
      restore(tray);   // the board is on screen by now, so it can be measured
    }catch(e){ items = null; console.error('Sea tray: could not read the headings', e); }
  }

  window.T2TSeaTray = { show: show };
})();
