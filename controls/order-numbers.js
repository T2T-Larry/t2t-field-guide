/* order-numbers.js -- THE NUMBERS ON CARD FRONTS: the PLAN and COUNT features (story: MASTER Blue Sky > FEATURES LIST > Plan, Count).

   Larry's decisions (Dec 8 2026, "We have two FEATURES: PLAN FEATURE and COUNT FEATURE! Should minimize confusion and complication!"):
   - A header picks PLAN, COUNT or neither, never both.
   - PLAN carries down, at any depth, until stopped at a child. Decimals build themselves: 1, 2 / 2.1, 2.2 / 2.2.1.
   - COUNT numbers the cards directly under that header, one level only: 1, 2, 3. A PLAN above stops there.
   - Subbers choose nothing. One card's number is turned off or on with ALT-O.
   - Moving a card is the CONTROL PANEL on every card back (controls/order-control.js), with or without either feature.
   - A PLAN board is PLAN by default. Task cards show no number on their front.
   - Numbers sit top left, replacing H-M-L while shown: always black on white.
   - Purpose, the Parking Lot and skipped cards carry no number and use none up.

   SAVED: ideas.order_style (jsonb). style 'plan' = PLAN from here down, 'count' = COUNT here, '' = neither from here down, none = as above.
   from = a COUNT header's first number (1 when absent).
   skip = this card only. Older keys (headers, subbers, decimals, carry) are ignored; styles 'az' and 'bullets' read as neither.
   The feature words are off-plan (Plan) and off-order (Count, which kept Order's key). ideas.show_order_front is retired.
   A-Z is a feature of its own (controls/card-order.js); the numbers follow whatever order is on screen.

   Public surface: window.FGOrderNumbers
     badge(row, ids, level)    html for an idea card's front, '' for none. ids = its line in screen order; level 'header' | 'subber'
     shows(row, ids, level)    true when that badge would show
     view(id, 'plan'|'count')  one header's ON / OFF for that feature: {shown(), set(bool)}, or null
     toggle(row, ids, level)   skip or restore one card's number (ALT-O)
     skipView(id)              a counted card's switch on its card back: {eligible(), counted(), set(bool)}, or null
     moved(id)                 a card has just changed lists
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
  function boardId(){ return (window.T2TShared && window.T2TShared.currentTopicId) || null; }
  function same(a,b){ return String(a)===String(b); }
  function planBoard(){ return typeof _sboardIsPlanBoard!=='undefined' && !!_sboardIsPlanBoard; }
  function topRow(){ return (typeof _sboardTopLevelOrder!=='undefined') ? _sboardTopLevelOrder : []; }
  function inTopRow(id){ return topRow().some(function(x){ return same(x,id); }); }
  function isSubber(r){ return ['text','image','link'].indexOf(r.content_type)>=0; }

  // What this card itself chose: 'plan', 'count', '' (neither) or null (no choice: as above).
  function choice(id){
    var o=own(id);
    if(!has(o,'style')) return null;
    if(o.style==='count') return 'count';
    return (!o.style || o.style==='az' || o.style==='bullets') ? '' : 'plan';
  }
  // Are the cards under id numbered as a PLAN? The nearest choice at or above it decides. A PLAN board is PLAN until a card says otherwise.
  function planOn(id){
    var seen={};
    while(id && !seen[id]){
      seen[id]=true;
      var r=rowOf(id);
      if(word(r||{id:id}, 'off-plan')) return false;
      var c=choice(id);
      if(c!==null) return c==='plan';
      if(planBoard() && same(id, boardId())) return true;
      id=r ? r.cluster_id : null;
    }
    return false;
  }
  // Are the cards directly under id counted? Only its own choice: COUNT is one level.
  function countOn(id){ return choice(id)==='count' && !word(rowOf(id)||{id:id}, 'off-order'); }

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
  // This card's place in its line; null = no number.
  function numberIn(ids, id){
    var list=(ids||[]).filter(countable);
    for(var i=0;i<list.length;i++){ if(same(list[i], id)) return i+1; }
    return null;
  }
  // The row of headers in the order on screen, so an A-Z row counts down the alphabet like an A-Z column does (Dec 8 2026).
  function headerLine(ids){
    var o=window.T2TCardOrder, topic=boardId();
    if(!o || !topic || !o.sorts(topic,'headers')) return ids;
    var rows=(ids||[]).map(rowOf);
    return rows.every(Boolean) ? o.sorted(rows).map(function(r){ return r.id; }) : ids;
  }

  // A parent's own line, worked out once per redraw.
  var lines=null;
  function lineFor(row){
    if(inTopRow(row.id)) return headerLine(topRow());
    if(!lines){ lines={}; setTimeout(function(){ lines=null; }, 0); }
    if(!lines[row.id]){
      var all=allRows(), rows=Object.keys(all).map(function(k){ return all[k]; });
      var line=(typeof _sboardCardLine==='function') ? _sboardCardLine(row, null, rows) : null;
      lines[row.id]=line ? line.shown : [];
    }
    return lines[row.id];
  }
  // The card a row stands under, as this board shows it (a PLAN row can hold headers filed elsewhere).
  function above(row){ return (inTopRow(row.id) && boardId()) || row.cluster_id; }

  // The number as written (3 or 2.2.1), or null. ids = the card's line in screen order. asHead = asked for as the front part of a child's number.
  function numberOf(row, ids, depth, asHead){
    if(!row || own(row.id).skip) return null;
    var parentId=above(row);
    if(!parentId || same(parentId,row.id)) return null;
    var plan=planOn(parentId);
    if(!plan && (asHead || !countOn(parentId))) return null;
    var n=numberIn(ids, row.id);
    if(n===null) return null;
    // COUNT can pick up where another header left off: order_style.from = this header's first number (Dec 26 2026, T2T PATH 1 to 14).
    if(!plan) return String(n + (parseInt(own(parentId).from, 10) || 1) - 1);
    var parent=rowOf(parentId);
    var head=(parent && depth<12) ? numberOf(parent, lineFor(parent), depth+1, true) : null;
    return head===null ? String(n) : head+'.'+n;
  }
  function work(row, ids, level){
    if(!row) return null;
    return numberOf(row, level==='header' ? headerLine(ids) : ids, 0);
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
  // ---- saving ----
  function client(){ return sbClient(); }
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
      await FGCard.change(id, {order_style:v}, {mustMatch:true, throws:true});
      remember(id, v);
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

  // ---- PLAN / COUNT / neither ----
  // A header holds one choice, so picking one feature puts the other away. Only a choice that differs from what comes from above is saved.
  async function choose(id, want){
    var row=rowOf(id)||{}, parentId=above(Object.assign({id:id}, row));
    var inherited=!!parentId && !same(parentId,id) && planOn(parentId);
    // On a PLAN board the board's own card is PLAN by default, so its OFF must be kept.
    var fromAbove=inherited || (planBoard() && same(id, boardId()));
    var style=want==='count' ? 'count' : want==='plan' ? (fromAbove ? null : 'plan') : (fromAbove ? '' : null);
    await save(id, { style:style, headers:null, subbers:null, decimals:null, carry:null });
    redraw();
  }
  // A subber has no ON / OFF of its own (headers only): it is only skipped or restored.
  async function skip(id, want){ await save(id, { skip:want ? true : null }); redraw(); }
  function view(id, kind){
    var row=rowOf(id); if(!row || isSubber(row)) return null;
    function shown(){ return kind==='count' ? countOn(id) : planOn(id); }
    return { shown:shown, set:function(v){ return v ? choose(id, kind) : shown() ? choose(id, '') : Promise.resolve(); } };
  }

  // A card's own COUNT switch on its card back (Dec 19 2026, Larry: the first card under a COUNT header must be able to stay out of it;
  // Dec 24 2026: "It should be an option on ANY card that is currently COUNTED" -- headers too, not only subbers).
  // eligible() = the header above numbers its cards; counted() = this card is in the count; set(bool) = take it out or put it back.
  function skipView(id){
    var row=rowOf(id); if(!row) return null;
    function eligible(){
      if(systemName(id)) return false;
      var parentId=above(row);
      return !!parentId && !same(parentId,id) && (countOn(parentId) || planOn(parentId));
    }
    return { eligible:eligible, counted:function(){ return !own(id).skip; }, set:function(v){ return skip(id, !v); } };
  }

  // One card's number skipped or restored, as seen on this board (the ALT-O key, controls/order-shortcut.js).
  // Returns 'off', 'on', or 'none' (nothing above numbers this card, or it never carries a number).
  async function toggle(row, ids, level){
    if(work(row, ids, level)!==null){ await skip(row.id, true); return 'off'; }
    if(!own(row.id).skip) return 'none';
    await skip(row.id, false);
    return work(row, ids, level)===null ? 'none' : 'on';
  }

  // A moved card takes the numbering of the list it lands in, so an old skip does not travel with it.
  async function moved(id){
    if(!own(id).skip) return;
    try{ await skip(id, false); }
    catch(e){ console.warn('ORDER: the moved card kept its skip', e); }
  }

  function injectStyle(){
    if(document.getElementById('fg-order-numbers-style')) return;
    var st=document.createElement('style'); st.id='fg-order-numbers-style';
    st.textContent='.fg-ord{display:inline-block;box-sizing:border-box;min-width:1.5em;line-height:1.2;font-size:calc(11px * var(--fg-text-scale,1));font-weight:700;text-align:center;white-space:nowrap;text-transform:none;letter-spacing:0;padding:0 3px;border-radius:3px;background:#fff;color:#000;pointer-events:none}'
      +'.fg-ord-corner{position:absolute;top:2px;left:3px;z-index:6}'
      +'.fg-ord-says{text-align:center;font-size:calc(11px * var(--fg-text-scale,1))}'
      +'.fg-opt-pop-body:has(.sb-order-top){display:flex;flex-direction:column;justify-content:center}'
      +'.fg-opt-popup .sb-order-top{margin-bottom:0!important}';
    document.head.appendChild(st);
  }
  injectStyle();

  window.FGOrderNumbers={ badge:badge, shows:shows, view:view, toggle:toggle, skipView:skipView, moved:moved, styleOf:own, remember:remember };
})();
