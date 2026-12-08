/* order-numbers.js -- THE ORDER FEATURE'S NUMBERS (Dec 2 2026, story: MASTER Blue Sky > FEATURES LIST > Order).

   Larry's decisions:
   - SIMPLIFIED Dec 8 2026 ("A card is a 'bullet' unless numbered"; other list styles are word-processor shortcuts, "Not really a T2T feature"):
     the Order popup holds only the mover (controls/order-control.js), Headers / Subbers, and VIEW (number on the card front or not).
   - CONTINUE is an ON / OFF button, back the same day: a column picks up where the last numbered column before it left off. It is there
     while Subbers are numbered without decimals.
   - ORDER is a feature chosen in SETTINGS. Not chosen means none.
   - Numbers sit top left, replacing H-M-L while shown. Priority returns when they are off. The number is the card's own font, always black on white so it
     reads on any card color or picture (Dec 8 2026).
   - One kind of number: headers 1, 2. Their subbers 1.1, 1.2; under a header with no number of its own, 1, 2.
   - DECIMALS (1.1) is an ON / OFF button under Headers / Subbers, there only while both are picked (Dec 8 2026). Off: subbers count 1, 2.
   - Headers, Subbers or both. Applies to cards below until one makes its own choice.
   - Done and archived cards are not changed.
   - A moved card takes on the numbering of the list it lands in (moved() below).

   SAVED: ideas.order_style (jsonb; database-changes/2026-12-02 order style.sql). Only the keys a card has chosen are in it:
     style 'plan' = numbered ('' = not)   headers, subbers, decimals (true unless false)   carry (Continue)   skip (this card only)
   Older saves still read: any other style counts as numbered, except 'bullets' and 'az', which mean not numbered. Their other keys are ignored.
   A-Z is a feature of its own (controls/card-order.js); the numbers follow whatever order is on screen.

   WHO GETS A NUMBER (board = the TOPIC on screen)
   - A header in the board's row follows the nearest choice at or above the TOPIC (its HEADERS scope).
   - A card in a column follows its column header's own choice if it made one, else the TOPIC's. Either way the SUBBERS scope decides.
   - A header set to SUBBERS only wears no number, and its subbers count 1, 2, 3.
   - A card whose own FRONT is lit (show_order_front) shows its number whatever the scope says.
   - Purpose, the Parking Lot and skipped cards carry no number and use none up.

   Public surface: window.FGOrderNumbers
     badge(row, ids, level)      html for an idea card's front, '' for none. ids = its line in screen order; level 'header' | 'subber'
     shows(row, ids, level)      true when that badge would show
     setFront(row, on, scoped)   this card's own front switch (scoped = a choice above is numbering it, so off = skip it)
     toggle(row, ids, level)     the card's number off or on, whichever it is not now (ALT-O)
     taskBadge(row, ids)         the same look for a Briefing Board card in its column (ids = the column)
     panel(host)                 the Headers / Subbers buttons of the Order popup: {el, paint}
     moved(id)                   a card has just changed lists: give it the new list's numbering
     styleOf(id), remember(id, orderStyle) */
(function(){
  'use strict';
  var held={};   // id -> order_style for cards the storyboard is not holding (Briefing Board cards), and the newest saves

  function allRows(){ try{ return (typeof _sboardAllRowsById!=='undefined') ? _sboardAllRowsById : (window._sboardAllRowsById||{}); }catch(e){ return {}; } }
  function rowOf(id){ return (id && allRows()[id]) || null; }
  function parse(v){ if(typeof v==='string'){ try{ v=JSON.parse(v); }catch(e){ v=null; } } return (v && typeof v==='object') ? v : {}; }
  function own(id){
    if(!id) return {};
    var r=rowOf(id);
    if(r && r.order_style!==undefined) return parse(r.order_style);
    return parse(held[id]);
  }
  function remember(id, v){ held[id]=v; var r=rowOf(id); if(r) r.order_style=v; }
  function has(o,k){ return Object.prototype.hasOwnProperty.call(o,k) && o[k]!==null; }
  function word(row, w){
    var fb=window.FGFeatureBreakers;
    if(fb && fb.hasWord) return fb.hasWord(row, w);
    return (','+String((row&&row.features)||'')+',').indexOf(','+w+',')>=0;
  }
  // The nearest card at or above id that has the key: {id, v} or null. A card with Order switched off stops the search.
  function up(id, key){
    var guard=0;
    while(id && guard++<60){
      var r=rowOf(id);
      if(word(r||{id:id}, 'off-order')) return null;
      var o=own(id);
      if(has(o,key)) return { id:id, v:o[key] };
      id=r ? r.cluster_id : null;
    }
    return null;
  }
  function val(id, key){ var f=up(id,key); return f ? f.v : undefined; }
  var CHOICE=['style','headers','subbers','decimals','carry'];
  function madeChoice(id){ var o=own(id); return CHOICE.some(function(k){ return has(o,k); }); }

  function numbered(style){ return !!style && style!=='az' && style!=='bullets'; }
  // The choice in force from card id downward for one level, or null. {owner}
  function choice(id, level){
    var style=up(id,'style');
    if(!style || !numbered(style.v)) return null;
    if(val(id, level==='header' ? 'headers' : 'subbers')===false) return null;
    var owner=rowOf(style.id);
    if(!word(owner||{id:style.id}, 'on-order')) return null;   // not chosen in SETTINGS means none
    return { owner:id };
  }
  function boardId(){ return (window.T2TShared && window.T2TShared.currentTopicId) || null; }
  function governor(row, level, board){
    // The TOPIC card is not numbered by its own choice: that one is for the cards below it.
    var topic=board || boardId();
    if(topic && String(topic)===String(row.id)){ topic=row.cluster_id; level='header'; if(!topic) return null; }
    if(level==='header') return choice(topic || row.cluster_id, 'header');
    var column=row.cluster_id;
    if(column && String(column)!==String(topic) && madeChoice(column)) return choice(column, 'subber');
    return choice(topic || column, 'subber');
  }

  // SUBBERS ONLY (Dec 7 2026, Larry: "number only the subbers under a single header"): a header set to Subbers and not Headers wears no number itself.
  function subbersOnly(id){ var o=own(id); return o.headers===false && o.subbers!==false; }

  function planBoard(){ return typeof _sboardIsPlanBoard!=='undefined' && !!_sboardIsPlanBoard; }
  function systemName(id){
    var r=rowOf(id); if(!r || r.content_type!=='header') return false;
    var n=String((window.IDBand ? IDBand.rowName(r) : (r.subject||r.text_content))||'').trim().toUpperCase();
    return ['PARKING LOT','PURPOSE','TRASH','NEW','NEW ADDITIONS'].indexOf(n)>=0;
  }
  function countable(id){
    if(own(id).skip) return false;
    if(systemName(id)) return false;
    if(planBoard() && typeof _sboardIsNonStepName==='function' && _sboardIsNonStepName(id)) return false;
    return true;
  }
  // This card's number in its line; null = no number.
  function numberIn(ids, id){
    var list=(ids||[]).filter(countable);
    for(var i=0;i<list.length;i++){ if(String(list[i])===String(id)) return i+1; }
    return null;
  }

  // The row of headers in the order on screen, so an A-Z row counts down the alphabet like an A-Z column does (Dec 8 2026).
  function headerLine(ids){
    var o=window.T2TCardOrder, topic=boardId();
    if(!o || !topic || !o.sorts(topic,'headers')) return ids;
    var rows=(ids||[]).map(rowOf);
    return rows.every(Boolean) ? o.sorted(rows).map(function(r){ return r.id; }) : ids;
  }

  // CONTINUE: on while chosen at or above the card and no decimals are in use (2.4 would carry nothing).
  function carrying(id){
    return val(id,'carry')===true && !(val(id,'headers')!==false && val(id,'decimals')!==false);
  }
  // The number this column starts after: the last one shown in the columns before it, back to the last one that started over.
  function carried(columnId){
    if(typeof _sboardTopLevelOrder==='undefined' || typeof _sboardNumberLine!=='function') return 0;
    var columns=headerLine(_sboardTopLevelOrder), board=boardId(), running=0;
    for(var i=0;i<columns.length;i++){
      var col=columns[i];
      if(String(col)===String(columnId)) return running;
      if(systemName(col)) continue;
      var line=_sboardNumberLine(col) || [], last=0, owner=null;
      line.forEach(function(x){
        var r=rowOf(x); if(!r || !wears(r,'subber',board)) return;
        var n=numberIn(line, x); if(n===null || n<=last) return;
        last=n; owner=(governor(r,'subber',board)||{}).owner;
      });
      if(last) running=(owner && carrying(owner) ? running : 0)+last;
    }
    return 0;
  }

  // The number on an idea card's front, or null.
  function work(row, ids, level){
    if(!row || word(row,'off-order') || word(row,'idle-order') || own(row.id).skip) return null;
    if(level==='header' && subbersOnly(row.id)) return null;
    var g=governor(row, level), mine=!!row.show_order_front;
    if(!g && !mine && !planBoard()) return null;
    var n=numberIn(level==='header' ? headerLine(ids) : ids, row.id);
    if(n===null) return null;
    // A subber wears its header's number in front (1.1). A header that shows no number of its own lends none.
    if(g && level==='subber' && val(g.owner,'decimals')!==false && typeof _sboardTopLevelOrder!=='undefined'){
      var top=choice(boardId(),'header'), column=rowOf(row.cluster_id);
      var headOff=!!column && (word(column,'off-order') || word(column,'idle-order'));
      if(!headOff && !subbersOnly(row.cluster_id) && (top || (column && column.show_order_front))){
        var head=numberIn(headerLine(_sboardTopLevelOrder), row.cluster_id);
        if(head!==null) return head+'.'+n;
      }
    }
    if(g && level==='subber' && carrying(g.owner)) n+=carried(row.cluster_id);
    return String(n);
  }

  function html(text, cls){
    injectStyle();
    return '<span class="fg-ord '+cls+'">'+text+'</span>';
  }
  function badge(row, ids, level){
    var text=work(row, ids, level);
    return text===null ? '' : html(text, 'fg-ord-corner');
  }
  function shows(row, ids, level){ return work(row, ids, level)!==null; }
  function taskBadge(row, ids){
    if(own(row.id).skip) return '';
    var n=numberIn(ids, row.id);
    return n===null ? '' : html(String(n), 'fg-ord-inline');
  }

  // ---- saving ----
  function client(){ return (window.T2T && window.T2T.sb) || null; }
  var saving=Promise.resolve();
  // change = {key: value}; a null value takes the key away. One save at a time, each read fresh from the card.
  function save(id, change){
    var job=saving.catch(function(){}).then(async function(){
      var c=client(); if(!c) throw new Error('Not signed in.');
      var r=await c.from('ideas').select('order_style').eq('id', id).maybeSingle();
      if(r.error) throw r.error;
      var o=parse(r.data && r.data.order_style);
      Object.keys(change).forEach(function(k){ if(change[k]===null || change[k]==='' && k!=='style') delete o[k]; else o[k]=change[k]; });
      var v=Object.keys(o).length ? o : null;
      var u=await c.from('ideas').update({order_style:v}).eq('id', id).select('id');
      if(u.error) throw u.error;
      if(!u.data || !u.data.length) throw new Error('Save was blocked (no rows matched).');
      remember(id, v);
      if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, {order_style:v});
    });
    saving=job;
    return job;
  }
  function redraw(){
    if(typeof renderSeaBoard==='function') renderSeaBoard(true);
    if(typeof renderBoard==='function' && document.querySelector('.bb-card')) renderBoard();
    if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
    if(window.FGFeatureView) FGFeatureView.paint();
  }
  async function setFront(row, on, scoped){
    var c=client(); if(!c) throw new Error('Not signed in.');
    var u=await c.from('ideas').update({show_order_front:on}).eq('id', row.id).select('id');
    if(u.error) throw u.error;
    if(!u.data || !u.data.length) throw new Error('Save was blocked (no rows matched).');
    row.show_order_front=on;
    if(typeof _sboardPatchRow==='function') _sboardPatchRow(row.id, {show_order_front:on});
    if(on && own(row.id).skip) await save(row.id, {skip:null});
    else if(!on && scoped) await save(row.id, {skip:true});
    redraw();
  }

  // One card's number off or on, as seen on this board (the ALT-O key, controls/order-shortcut.js). Returns 'off', 'on',
  // 'settings' (Order is switched off for the card in SETTINGS) or 'none' (this card never carries a number).
  async function toggle(row, ids, level){
    if(word(row,'off-order')) return 'settings';
    if(work(row, ids, level)!==null){
      var mine=row.show_order_front; row.show_order_front=false;
      var scoped=work(row, ids, level)!==null;
      row.show_order_front=mine;
      await setFront(row, false, scoped);
      return 'off';
    }
    if(systemName(row.id) || (level==='header' && subbersOnly(row.id))) return 'none';
    if(word(row,'idle-order')) await FGFeatureBreakers.writeOne(row.id, [{key:'idle-order', on:false}, {key:'on-order', on:true}]);
    if(own(row.id).skip) await save(row.id, {skip:null});
    // Where a choice above numbers the list the card is back already; otherwise its own switch lights.
    if(work(row, ids, level)===null) await setFront(row, true); else redraw();
    return work(row, ids, level)===null ? 'none' : 'on';
  }

  // ---- a moved card ----
  // Dec 8 2026 (Larry: "Moving a numbered card on front anywhere should turn off the front number until new position calls for a number").
  // The old place's number never travels. The new list calls for one when most of its cards wear one (an empty list: when a choice
  // above numbers it). Parking Lot and Purpose never do. Trash and Archive are history and are left alone.
  function wears(r, level, board){
    if(word(r,'off-order') || word(r,'idle-order') || parse(r.order_style).skip) return false;
    if(level==='header' && subbersOnly(r.id)) return false;
    return !!r.show_order_front || planBoard() || !!governor(r, level, board);
  }
  function movedChange(row, parent, others){
    var name=String((parent && (parent.subject||parent.text_content))||'').trim().toUpperCase();
    if(!parent || ['TRASH','ARCHIVE','ARCHIVED'].indexOf(name)>=0) return null;
    // The board the new list is seen on: the one on screen when the list is its row or one of its columns.
    var board=boardId(), level='header';
    if(String(parent.id)!==String(board)){
      level='subber';
      if(String(parent.cluster_id)!==String(board)) board=parent.cluster_id || board;
    }
    var scoped=planBoard() || !!governor(row, level, board);
    others=others.filter(function(r){ return !systemName(r.id); });
    var wants=false;
    if(!word(row,'off-order') && !systemName(parent.id)){
      wants=others.length ? others.filter(function(r){ return wears(r, level, board); }).length*2>others.length
                          : scoped && !word(parent,'idle-order') && !word(parent,'off-order');
    }
    var change={}, words=String(row.features||'').split(',').filter(Boolean), idle=words.indexOf('idle-order')>=0;
    // Where a choice above numbers the list, the card needs no switch of its own.
    var front=wants && !scoped;
    if(!!row.show_order_front!==front) change.show_order_front=front;
    if(wants && idle) change.features=words.filter(function(w){ return w!=='idle-order'; }).join(',') || null;
    if(!wants && !idle && scoped) change.features=words.concat('idle-order').join(',');
    var style=parse(row.order_style);
    if(wants && style.skip){ style=Object.assign({}, style); delete style.skip; change.order_style=Object.keys(style).length ? style : null; }
    return Object.keys(change).length ? change : null;
  }
  async function moved(id){
    var row=rowOf(id), c=client(); if(!row || !c || !row.cluster_id) return;
    var rows=allRows();
    var others=Object.keys(rows).map(function(k){ return rows[k]; })
      .filter(function(r){ return String(r.cluster_id)===String(row.cluster_id) && String(r.id)!==String(id); });
    var change=movedChange(row, rowOf(row.cluster_id), others);
    if(change && 'order_style' in change) held[id]=change.order_style;
    if(!change) return;
    // The cache first, so a second card moved with this one sees it.
    Object.assign(row, change);
    try{
      var u=await c.from('ideas').update(change).eq('id', id).select('id');
      if(u.error) throw u.error;
      if(!u.data || !u.data.length) throw new Error('Save was blocked (no rows matched).');
      if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, change);
      redraw();
    }catch(e){ console.warn('ORDER: the moved card kept its old number setting', e); }
  }

  // ---- what the popup shows ----
  // The LEVELs numbered from this card down. With nothing numbered, neither button is lit, so the one clicked is the one that gets numbers.
  function current(id){
    var on=numbered(val(id,'style'));
    function level(k){ return on && val(id,k)!==false; }
    return { on:on, headers:level('headers'), subbers:level('subbers') };
  }
  // A choice here switches Order on for this card and the cards below.
  async function switchOn(id){ var fo=window.FGCardOptions; if(fo) await fo.use(id,'order'); }
  async function toggleScope(id, level){
    var now=current(id), change={ style:'plan' }; change[level]=!now[level];
    // The first click numbers that level alone.
    if(!now.on) change[level==='headers' ? 'subbers' : 'headers']=false;
    await switchOn(id);
    await save(id, change);
  }

  async function toggleDecimals(id){
    var on=val(id,'decimals')===false;
    await switchOn(id);
    await save(id, { decimals:on });
  }

  async function toggleContinue(id){
    var on=val(id,'carry')!==true;
    await switchOn(id);
    await save(id, { carry:on });
  }

  function injectStyle(){
    if(document.getElementById('fg-order-numbers-style')) return;
    var st=document.createElement('style'); st.id='fg-order-numbers-style';
    st.textContent='.fg-ord{display:inline-block;box-sizing:border-box;min-width:1.5em;line-height:1.2;font-size:calc(11px * var(--fg-text-scale,1));font-weight:700;text-align:center;white-space:nowrap;text-transform:none;letter-spacing:0;padding:0 3px;border-radius:3px;background:#fff;color:#000;pointer-events:none}'
      +'.fg-ord-corner{position:absolute;top:2px;left:3px;z-index:6}'
      +'.fg-ord-more{display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:5px}'
      +'.fg-ord-levels{display:flex;justify-content:center;gap:4px}'
      +'.fg-opt-popup .sb-order-top{margin-bottom:0!important}';
    document.head.appendChild(st);
  }

  // host = { card: fn() -> {id} or null, changed: fn() }
  function panel(host){
    injectStyle();
    var el=document.createElement('div'); el.className='fg-ord-more';
    var painters=[];
    function id(){ var c=host.card(); return c ? c.id : null; }
    function run(work){
      var cid=id(); if(!cid) return;
      Promise.resolve().then(function(){ return work(cid); })
        .then(function(){ paint(); if(host.changed) host.changed(); redraw(); })
        .catch(function(err){ console.error('Order choice not saved', err); alert('The Order choice was not saved: '+((err&&err.message)||err)); paint(); });
    }
    var levels=document.createElement('div'); levels.className='fg-ord-levels'; el.appendChild(levels);
    [['headers','Headers'],['subbers','Subbers']].forEach(function(s){
      var b=FGPopupParts.chip(s[1]); levels.appendChild(b);
      b.addEventListener('click', function(e){ e.stopPropagation(); run(function(cid){ return toggleScope(cid, s[0]); }); });
      painters.push(function(cid){ b.setAttribute('aria-pressed', current(cid)[s[0]] ? 'true' : 'false'); });
    });
    var dec=FGPopupParts.chip('Decimals (1.1): ON'); el.appendChild(dec);
    dec.addEventListener('click', function(e){ e.stopPropagation(); run(toggleDecimals); });
    painters.push(function(cid){
      var now=current(cid), on=val(cid,'decimals')!==false;
      dec.style.display=(now.headers && now.subbers) ? '' : 'none';
      dec.textContent='Decimals (1.1): '+(on ? 'ON' : 'OFF');
      dec.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var more=FGPopupParts.chip('Continue: OFF'); el.appendChild(more);
    more.addEventListener('click', function(e){ e.stopPropagation(); run(toggleContinue); });
    painters.push(function(cid){
      var now=current(cid), on=val(cid,'carry')===true;
      more.style.display=(now.subbers && !(now.headers && val(cid,'decimals')!==false)) ? '' : 'none';
      more.textContent='Continue: '+(on ? 'ON' : 'OFF');
      more.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    function paint(){ var cid=id(); if(!cid) return; painters.forEach(function(p){ p(cid); }); }
    // A card back that has not met this card's saved choices yet reads them once.
    function load(){
      var cid=id(), c=client(); if(!cid || !c || rowOf(cid)) { paint(); return; }
      c.from('ideas').select('order_style').eq('id',cid).maybeSingle().then(function(r){ if(r.data) held[cid]=r.data.order_style; paint(); });
    }
    return { el:el, paint:load };
  }

  window.FGOrderNumbers={ badge:badge, shows:shows, setFront:setFront, toggle:toggle, taskBadge:taskBadge, panel:panel, moved:moved,
    styleOf:own, remember:remember };
})();
