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

   Dec 13 2026 (Larry: "build it"): the tray is a PROTOCOL tray. Three
   boxes sit above the headings, on every Sea of Ideas:
     Display Topic -- the topic in large letters on the board.
     Rules of Creative Thinking -- the four rules on the board, read
       from their cards.
     Warm Up -- a practice board on a random topic from the WARM UPS
       cards. Its ideas live only on this screen and are NEVER saved:
       unchecking throws them away, checking again draws a new topic.
   ============================================================ */
(function(){
  var HEADINGS_ID = '022e8a04-b262-4acf-b3b5-c061eb11b8e7';
  var TITLE = 'What do you want?';
  var CHECKS = 't2t_want_checks';     // { topicId: [card ids] } on the account
  var HIDDEN = 't2t-want-tray-hidden'; // this device only
  var SPOT = 't2t-want-tray-spot';     // this device only: where it was dragged to
  var topic = null, items = null, topicName = '';

  var RULES_ID = 'c7292ce6-b684-4f12-b15f-d68048373fe5';    // RULES OF CREATIVE THINKING
  var WARMUPS_ID = '6087cddc-3d56-4db9-9dcb-22b25fb4d217';  // WARM UPS
  var PROTOCOL = 't2t_protocol';        // { topicId: {display, rules} } on the account
  var USED = 't2t-warmups-used';        // this device only: no repeats until all are used
  var RULES = ['No Criticism', 'The More the Better', 'The Wilder the Better', 'Hitchhike'];
  var WARMUPS = ['Birds', 'Uses for a paper clip', 'Things that are round', 'Foods that start with the letter B', 'Ways to wake someone up'];
  var proto = { display: false, rules: false };
  var warm = null;                      // { on: topicId, name, layer }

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
      + '#isx-tray .tr-sub{margin:6px 0 2px;padding:8px 4px 2px;border-top:1.5px solid #a9cce3;font-family:"Playfair Display",Georgia,serif;font-weight:700}'
      + '#isx-protocol{position:absolute;top:28px;left:16px;right:16px;text-align:center;pointer-events:none;z-index:5;color:#fff;font-family:"Playfair Display",Georgia,serif;font-weight:700;text-shadow:0 2px 4px rgba(26,58,92,.55)}'
      + '.tr-big{font-size:clamp(32px,6vw,60px);line-height:1.2;overflow-wrap:normal}'
      + '.tr-rules{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:10px}'
      + '.tr-rules span{background:#fff;color:#1a3a5c;border:2px solid #1a3a5c;border-radius:999px;padding:4px 14px;text-shadow:none;font-size:clamp(14px,2vw,20px)}'
      + '#isx-board.tr-topic-on #isx-prompt{display:none}'
      + '#isx-board.tr-warming #isx-tray{z-index:46}'
      + '#isx-board.tr-warming #isx-protocol{display:none}'
      + '#isx-warm{position:absolute;inset:0;z-index:45;overflow:auto;box-sizing:border-box;padding:18px 16px 30px 196px;background:#5b9bd5;text-align:center;color:#fff;font-family:"Playfair Display",Georgia,serif;font-weight:700}'
      + '#isx-warm .tr-kind{letter-spacing:4px;font-size:13px}'
      + '#isx-warm .tr-note{font-weight:400;font-style:italic;font-size:13px;margin-top:4px}'
      + '#isx-warm form{display:flex;gap:8px;justify-content:center;margin:16px auto;max-width:440px}'
      + '#isx-warm input{flex:1;min-width:0;border:2px solid #1a3a5c;border-radius:8px;padding:10px;font-family:inherit;font-size:16px;color:#000}'
      + '#isx-warm form button{cursor:pointer;background:#fff;border:2px dashed #1a3a5c;border-radius:50%;width:44px;height:44px;color:#1a3a5c;font-size:24px;font-weight:700}'
      + '#isx-warm .tr-wall{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;align-content:flex-start}'
      + '#isx-warm .tr-card{width:120px;min-height:70px;box-sizing:border-box;padding:8px;background:#fff;border:2px solid #1a3a5c;box-shadow:0 3px 8px rgba(0,0,0,.2);color:#000;font-family:Georgia,serif;font-weight:400;font-size:13px;overflow-wrap:break-word;text-shadow:none}'
      + '@media (max-width:699px){#isx-warm{padding:54px 12px 24px}}'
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
    head.appendChild(el('div', 'tr-title', 'Protocol'));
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

  function ruleStrip(){
    var strip = el('div', 'tr-rules');
    RULES.forEach(function(r){ strip.appendChild(el('span', '', r)); });
    return strip;
  }

  /* What Display Topic and the Rules put on the board. */
  function paint(){
    var board = document.getElementById('isx-board'); if (!board) return;
    var wall = document.getElementById('isx-protocol');
    if (!proto.display && !proto.rules){
      if (wall) wall.remove();
      board.classList.remove('tr-topic-on');
      return;
    }
    if (!wall){ wall = el('div'); wall.id = 'isx-protocol'; board.appendChild(wall); }
    wall.textContent = '';
    board.classList.toggle('tr-topic-on', proto.display);
    var prompt = document.getElementById('isx-prompt');
    var under = !proto.display && prompt && prompt.textContent;
    wall.style.top = under ? (prompt.offsetTop + prompt.offsetHeight + 8) + 'px' : '';
    if (proto.display) wall.appendChild(el('div', 'tr-big', topicName));
    if (proto.rules) wall.appendChild(ruleStrip());
  }

  // One save at a time, or two quick checks can land out of order and lose the second.
  var saving = Promise.resolve();
  function saveProtocol(){
    var id = topic, now = { display: proto.display, rules: proto.rules };
    saving = saving.then(function(){ return writeProtocol(id, now); });
  }

  async function writeProtocol(id, now){
    try{
      var s = await session(); if (!s) return;
      var all = Object.assign({}, (s.user.user_metadata || {})[PROTOCOL]);
      all[id] = now;
      var data = {}; data[PROTOCOL] = all;
      var r = await s.sb.auth.updateUser({ data: data });
      if (r.error) throw r.error;
    }catch(e){ console.error('Sea tray: the check was not saved', e); }
  }

  function words(c){ return String(c.subject || c.text_content || '').trim(); }

  /* The rule names and warm up topics come from their cards; the built-in lists stand in if they can't be read. */
  async function readCards(sb){
    var r = await sb.from('ideas').select('cluster_id,subject,text_content,sort_order').in('cluster_id', [RULES_ID, WARMUPS_ID]).order('sort_order');
    if (r.error) throw r.error;
    var rules = [], ups = [];
    r.data.forEach(function(c){
      if (c.cluster_id === RULES_ID){
        var m = /^Rule\s*\d+\s*\u00b7\s*([^:]+):/.exec(String(c.text_content || ''));
        if (m) rules.push(m[1].trim());
      } else if (words(c) && !/^(IDEA\b|\*)/i.test(words(c))) ups.push(words(c));
    });
    if (rules.length) RULES = rules;
    if (ups.length) WARMUPS = ups;
  }

  function nextWarmUp(){
    var used = [];
    try{ used = JSON.parse(localStorage.getItem(USED)) || []; }catch(e){}
    var left = WARMUPS.filter(function(n){ return used.indexOf(n) === -1; });
    var last = used[used.length - 1];
    if (!left.length){ used = []; left = WARMUPS.filter(function(n){ return n !== last || WARMUPS.length === 1; }); }
    var name = left[Math.floor(Math.random() * left.length)];
    used.push(name);
    try{ localStorage.setItem(USED, JSON.stringify(used)); }catch(e){}
    return name;
  }

  function endWarmUp(){
    if (!warm) return;
    warm.layer.remove();   // the practice ideas go with it: they were never saved
    warm = null;
    var board = document.getElementById('isx-board');
    if (board) board.classList.remove('tr-warming');
    var box = document.getElementById('isx-warm-box');
    if (box) box.checked = false;
  }

  function startWarmUp(){
    var board = document.getElementById('isx-board'); if (!board) return;
    endWarmUp();
    var name = nextWarmUp();
    var layer = el('div'); layer.id = 'isx-warm';
    layer.appendChild(el('div', 'tr-kind', 'WARM UP'));
    layer.appendChild(el('div', 'tr-big', name));
    if (proto.rules) layer.appendChild(ruleStrip());
    layer.appendChild(el('div', 'tr-note', 'Practice only. These ideas are not saved.'));
    var form = el('form');
    var input = el('input'); input.type = 'text'; input.placeholder = 'Type an idea, press Enter'; input.setAttribute('aria-label', 'Warm up idea');
    var add = el('button', '', '+'); add.type = 'submit'; add.setAttribute('aria-label', 'Add idea');
    var wall = el('div', 'tr-wall');
    form.appendChild(input); form.appendChild(add);
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var text = input.value.trim(); if (!text) return;
      var parts = window.FGOneSentence ? window.FGOneSentence.split(text) : [text];
      parts.forEach(function(t){ wall.appendChild(el('div', 'tr-card', t)); });
      input.value = '';
      input.focus();
    });
    layer.appendChild(form); layer.appendChild(wall);
    ['wheel', 'pointerdown', 'mousedown', 'click', 'dblclick', 'keydown'].forEach(function(t){ layer.addEventListener(t, function(e){ e.stopPropagation(); }); });
    // The same colour the board is showing, whoever set it.
    for (var n = board; n; n = n.parentElement){
      var c = getComputedStyle(n).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)){ layer.style.background = c; break; }
    }
    board.classList.add('tr-warming');
    board.appendChild(layer);
    warm = { on: topic, name: name, layer: layer };
    input.focus();
  }

  function check(text, on, change, id){
    var wrap = el('div', 'tr-row');
    var label = el('label');
    var box = el('input'); box.type = 'checkbox'; box.checked = on;
    if (id) box.id = id;
    box.addEventListener('change', function(){ change(box.checked); });
    var span = el('span');
    span.appendChild(el('span', 'tr-name', text));
    label.appendChild(box); label.appendChild(span);
    wrap.appendChild(label);
    // These three stay full strength when checked: a check means "showing", not "done".
    span.style.opacity = '1';
    return wrap;
  }

  function protocolRows(list){
    list.appendChild(check('Display Topic', proto.display, function(on){ proto.display = on; paint(); saveProtocol(); }));
    list.appendChild(check('Rules of Creative Thinking', proto.rules, function(on){ proto.rules = on; paint(); saveProtocol(); }));
    list.appendChild(check('Warm Up', !!warm, function(on){ if (on) startWarmUp(); else endWarmUp(); }, 'isx-warm-box'));
  }

  async function show(topicId, name){
    if (!topicId) return;
    var tray = build(); if (!tray) return;
    var id = String(topicId);
    topicName = String(name || '');
    if (warm && warm.on !== id) endWarmUp();
    if (topic === id && items){ paint(); return; }
    if (topic !== id){ proto = { display: false, rules: false }; paint(); }
    topic = id;
    try{
      var s = await session(); if (!s) return;
      var r = await s.sb.from('ideas').select('id,subject,text_content,sort_order,info_id').eq('cluster_id', HEADINGS_ID).order('sort_order');
      if (r.error) throw r.error;
      if (topic !== id) return;   // moved on while reading
      try{ await readCards(s.sb); }catch(e){ console.warn('Sea tray: rules and warm ups not read', e); }
      if (topic !== id) return;
      var saved = ((s.user.user_metadata || {})[PROTOCOL] || {})[id] || {};
      proto = { display: !!saved.display, rules: !!saved.rules };
      items = r.data.filter(function(c){
        var n = String(c.subject || c.text_content || '').trim();
        return n && n.charAt(0) !== '*';
      });
      var done = ((s.user.user_metadata || {})[CHECKS] || {})[id] || [];
      var list = tray.querySelector('.tr-list');
      list.textContent = '';
      protocolRows(list);
      if (items.length) list.appendChild(el('div', 'tr-sub', TITLE));
      items.forEach(function(c){ list.appendChild(row(c, done.indexOf(c.id) !== -1)); });
      restore(tray);   // the board is on screen by now, so it can be measured
      paint();
    }catch(e){ items = null; console.error('Sea tray: could not read the headings', e); }
  }

  window.T2TSeaTray = { show: show };
})();
