/* order-numbers.js -- THE ORDER FEATURE'S NUMBERS (Dec 2 2026, story: MASTER Blue Sky > FEATURES LIST > Order).

   Larry's decisions:
   - ORDER is a feature chosen in SETTINGS. Not chosen means none.
   - Numbers sit top left, replacing H-M-L while shown. Priority returns when they are off.
   - FORMAT (Dec 8 2026, the board's six): Number (1, 2), Letter (A, B), Roman Numerals (I, II), Outline (A / A.a), Decimal (1 / 1.1) and Bullets
     (dot, dash, square, arrow; with none picked, dot for headers and dash for subbers). Pick one.
   - LEVEL: Headers, Subbers or both. Applies to cards below until one makes its own choice.
   - CUSTOM (in LEVEL): Skip a card, Continue, Start Number, Range. Numbering starts over under each header unless Continue is on.
   - LEVEL, FORMAT and BADGE are three popups, each with its own RESET.
   - BADGE (own popup): Punctuation, Frame, Color. No font or size choice: the number is the card's own font.
   - BADGE COLOR (Dec 7 2026, like the Paintbrush): choice 1 is always the card's color; pick up to two more for choices 2 and 3. A click on the
     number steps 1, 2, 3 and round again. Cards beneath get the same choices until one picks its own; which one shows is each card's own.
   - Done and archived cards are not changed.

   SAVED: ideas.order_style (jsonb; database-changes/2026-12-02 order style.sql). Only the keys a card has chosen are in it:
     style 'number'|'letter'|'roman'|'outline'|'plan' (shown as Decimal)|'bullets'|''   mark 'dot'|'dash'|'square'|'arrow'
     headers, subbers (true unless false)   carry (Continue)   start, from, to
     skip (this card only)   punct '.'|')'|'()'   frame 'circle'|'square'   colors ['#rrggbb', up to 2]   paint '#rrggbb' (this card only)
   A-Z is a feature of its own (controls/card-order.js); the numbers follow whatever order is on screen. An older save of style 'az' means
   "no label" and is still read that way.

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
     taskBadge(row, ids)         the same look for a Briefing Board card in its column (ids = the column)
     panel(host)                 the LEVEL, FORMAT and BADGE popups of the Order popup: {el, paint}
     styleOf(id), remember(id, orderStyle) */
(function(){
  'use strict';
  var STYLES=[['number','Number','1, 2'],['letter','Letter','A, B'],['roman','Roman Numerals','I, II'],['outline','Outline','A.a'],['plan','Decimal','1.1, 1.2'],['bullets','Bullets','dot, dash, square, arrow']];
  var MARKS=[['dot','•'],['dash','–'],['square','▪'],['arrow','➤']];
  var CHOICE=['style','headers','subbers'];
  // Badge colors: darker than the card colors so a small number stays readable.
  var INKS=[['#1f6fb2','Blue'],['#1e7d46','Green'],['#9a7400','Gold'],['#c62828','Red'],['#6f42a8','Purple'],['#c75a12','Orange'],['#0f7c78','Teal'],['#7a5a36','Brown'],['#222222','Black']];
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
  function madeChoice(id){ var o=own(id); return CHOICE.some(function(k){ return has(o,k); }); }

  // The choice in force from card id downward for one level, or null. {style, owner}
  function choice(id, level){
    var style=up(id,'style');
    if(!style || !style.v || style.v==='az') return null;
    if(val(id, level==='header' ? 'headers' : 'subbers')===false) return null;
    var owner=rowOf(style.id);
    if(!word(owner||{id:style.id}, 'on-order')) return null;   // not chosen in SETTINGS means none
    return { style:style.v, owner:id };
  }
  function boardId(){ return (window.T2TShared && window.T2TShared.currentTopicId) || null; }
  function governor(row, level){
    // The TOPIC card is not numbered by its own choice: that one is for the cards below it.
    var topic=boardId();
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
  // This card's number in its line, honoring Start Number and Range from the card that chose the style; null = no number.
  function numberIn(ids, id, ownerId){
    var list=(ids||[]).filter(countable), i=-1;
    for(var k=0;k<list.length;k++){ if(String(list[k])===String(id)){ i=k; break; } }
    if(i<0) return null;
    var start=ownerId ? parseInt(val(ownerId,'start'),10) : NaN, from=ownerId ? parseInt(val(ownerId,'from'),10) : NaN, to=ownerId ? parseInt(val(ownerId,'to'),10) : NaN;
    if(isNaN(start)) start=1;
    var first=isNaN(from) ? 1 : Math.max(1,from);
    if(i+1<first || (!isNaN(to) && i+1>to)) return null;
    return start + (i+1-first);
  }

  function letters(n){ var s=''; if(n<1) return String(n); while(n>0){ n--; s=String.fromCharCode(65+(n%26))+s; n=Math.floor(n/26); } return s; }
  function roman(n){
    if(n<1 || n>3999) return String(n);
    var t=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']], s='';
    t.forEach(function(p){ while(n>=p[0]){ s+=p[1]; n-=p[0]; } });
    return s;
  }
  // Decimal 1 / 1.1, Outline A / A.a, Roman I / i, Bullets the picked mark. head = the column header's number (null = none, so no decimals).
  function label(style, level, n, head, mark){
    var sub=level==='subber';
    if(style==='bullets'){
      var picked=MARKS.filter(function(m){ return m[0]===mark; })[0];
      return picked ? picked[1] : (sub ? '–' : '•');
    }
    if(style==='letter') return letters(n);
    if(style==='outline') return sub ? ((head!=null ? letters(head)+'.' : '')+letters(n).toLowerCase()) : letters(n);
    if(style==='roman') return sub ? roman(n).toLowerCase() : roman(n);
    return (style==='plan' && sub && head!=null) ? head+'.'+n : String(n);
  }
  // CONTINUE: how many cards the columns before this one have numbered, so this column carries on from there.
  function carried(columnId, owner){
    if(typeof _sboardTopLevelOrder==='undefined' || typeof _sboardNumberLine!=='function') return 0;
    var columns=headerLine(_sboardTopLevelOrder), total=0;
    for(var i=0;i<columns.length;i++){
      var col=columns[i];
      if(String(col)===String(columnId)) return total;
      if(systemName(col) || madeChoice(col)) continue;   // the Parking Lot, and a column numbered by its own choice, are counted apart
      var line=_sboardNumberLine(col) || [];
      total+=line.filter(function(x){ var r=rowOf(x); return !(r && word(r,'idle-order')) && numberIn(line, x, owner)!==null; }).length;
    }
    return 0;
  }
  function punctuate(text, style, punct){
    if(style==='bullets') return text;
    if(punct==='()') return '('+text+')';
    return (punct==='.' || punct===')') ? text+punct : text;
  }

  // The row of headers in the order on screen, so an A-Z row counts down the alphabet like an A-Z column does (Dec 8 2026).
  function headerLine(ids){
    var o=window.T2TCardOrder, topic=boardId();
    if(!o || !topic || !o.sorts(topic,'headers')) return ids;
    var rows=(ids||[]).map(rowOf);
    return rows.every(Boolean) ? o.sorted(rows).map(function(r){ return r.id; }) : ids;
  }

  // {text, id} for an idea card's front, or null.
  function work(row, ids, level){
    if(!row || word(row,'off-order') || word(row,'idle-order') || own(row.id).skip) return null;
    if(level==='header' && subbersOnly(row.id)) return null;
    var g=governor(row, level), mine=!!row.show_order_front;
    if(!g && !mine && !planBoard()) return null;
    var style, owner;
    if(g){ style=g.style; owner=g.owner; }
    else { style=val(row.id,'style'); if(!style || style==='az') style='plan'; owner=null; }
    var n=numberIn(level==='header' ? headerLine(ids) : ids, row.id, owner);
    if(n===null) return null;
    if(g && level==='subber' && val(owner,'carry')===true && !madeChoice(row.cluster_id)) n+=carried(row.cluster_id, owner);
    var head=null;
    if(g && level==='subber' && (style==='plan' || style==='outline') && typeof _sboardTopLevelOrder!=='undefined'){
      // A header that shows no number of its own lends none: its subbers count 1, 2, 3.
      var top=choice(boardId(),'header'), column=rowOf(row.cluster_id);
      if(!subbersOnly(row.cluster_id) && (top || (column && column.show_order_front))) head=numberIn(headerLine(_sboardTopLevelOrder), row.cluster_id, top ? top.owner : null);
    }
    return { text:punctuate(label(style, g ? level : 'header', n, head, val(row.id,'mark')), style, val(row.id,'punct')) };
  }

  // The extra colors in force on a card (its own or from above), and the one its number shows ('' = the card's color).
  function inks(id){ var v=val(id,'colors'); return (Array.isArray(v) ? v : []).filter(function(c){ return /^#[0-9a-f]{6}$/i.test(c); }).slice(0,2); }
  var showing={};   // id -> color clicked to, while its save is on the way
  function paintOf(id){ var v=(id in showing) ? showing[id] : own(id).paint; return inks(id).indexOf(v)>=0 ? v : ''; }
  function css(id){
    var color=paintOf(id);
    return color ? 'color:'+color+';' : '';
  }
  function esc(t){ return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); }
  function html(id, text, cls){
    injectStyle();
    var frame=val(id,'frame');
    var tap=inks(id).length ? ' fg-ord-tap" data-ord-id="'+esc(id)+'" title="Click to change the number\'s color' : '';
    return '<span class="fg-ord '+cls+(frame==='circle'?' fg-ord-circle':frame==='square'?' fg-ord-square':'')+tap+'" style="'+css(id)+'">'+esc(text)+'</span>';
  }
  function badge(row, ids, level){
    var w=work(row, ids, level);
    return w ? html(row.id, w.text, 'fg-ord-corner') : '';
  }
  function shows(row, ids, level){ return !!work(row, ids, level); }
  function taskBadge(row, ids){
    var style=own(row.id).style; if(!style || style==='az') style='plan';
    if(own(row.id).skip) return '';
    var n=numberIn(ids, row.id, null);
    return n===null ? '' : html(row.id, punctuate(label(style,'header',n,null,val(row.id,'mark')), style, val(row.id,'punct')), 'fg-ord-inline');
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

  // ---- a click on the number: the next color, round and round ----
  function locked(id){ return !!(window.FGLockRules && FGLockRules.blocked && FGLockRules.blocked(id,'s')); }
  function say(text){
    try{ if(document.querySelector('.bb-card') && typeof _bbShowToast==='function') _bbShowToast(text); else if(typeof _sboardShowToast==='function') _sboardShowToast(text); }catch(e){}
  }
  function showOn(id){
    var color=paintOf(id);
    Array.prototype.forEach.call(document.querySelectorAll('.fg-ord-tap[data-ord-id="'+id+'"]'), function(el){ el.style.color=color; });
  }
  function step(id){
    var list=[''].concat(inks(id)); if(list.length<2 || locked(id)) return;
    var to=list[(list.indexOf(paintOf(id))+1)%list.length];
    showing[id]=to; showOn(id);
    save(id, { paint:to || null }).then(function(){ if(showing[id]===to){ delete showing[id]; showOn(id); } })
      .catch(function(e){ console.error('Order: badge color not saved', e); delete showing[id]; showOn(id); say('Could not save the color: '+((e&&e.message)||e)); });
  }
  // The number takes its own presses, so the card under it does not open, move or get selected.
  ['pointerdown','mousedown','touchstart','click','dblclick'].forEach(function(type){
    document.addEventListener(type, function(e){
      var t=e.target && e.target.closest && e.target.closest('.fg-ord-tap'); if(!t) return;
      if(document.body.classList.contains('sb-move-arming')) return;   // the click is choosing where a card moves to
      e.stopPropagation();
      if(type==='click'){ e.preventDefault(); step(t.getAttribute('data-ord-id')); }
    }, type==='touchstart' ? { capture:true, passive:true } : true);
  });

  // ---- what the popup shows ----
  // The one format (or none) and the LEVEL it works in.
  function current(id){
    var style=val(id,'style'); if(!style || style==='az') style='';
    // With nothing numbered yet, neither LEVEL button is lit, so the one clicked is the one that gets numbers.
    function level(k){ return !!style && val(id,k)!==false; }
    return { style:style, headers:level('headers'), subbers:level('subbers') };
  }
  // A choice here switches Order on for this card and the cards below.
  async function switchOn(id){ var fo=window.FGCardOptions; if(fo) await fo.use(id,'order'); }
  // One format at a time; the checked one again takes it away.
  async function pickStyle(id, key){
    var now=current(id);
    await switchOn(id);
    await save(id, { style:now.style===key ? '' : key, headers:val(id,'headers')!==false, subbers:val(id,'subbers')!==false });
  }
  // A bullet mark picks Bullets too; the lit mark again goes back to dot for headers, dash for subbers.
  async function pickMark(id, key){
    var lit=current(id).style==='bullets' && val(id,'mark')===key;
    await switchOn(id);
    await save(id, { style:'bullets', mark:lit ? null : key, headers:val(id,'headers')!==false, subbers:val(id,'subbers')!==false });
  }
  async function toggleScope(id, level){
    var now=current(id), on=!now[level], change={}; change[level]=on;
    // The first LEVEL click starts Decimal numbers on that level alone.
    if(!now.style){ change.style='plan'; change[level==='headers' ? 'subbers' : 'headers']=false; }
    await switchOn(id);
    await save(id, change);
  }

  function injectStyle(){
    if(document.getElementById('fg-order-numbers-style')) return;
    var st=document.createElement('style'); st.id='fg-order-numbers-style';
    st.textContent='.fg-ord{display:inline-block;box-sizing:border-box;min-width:1.5em;line-height:1.2;font-size:calc(11px * var(--fg-text-scale,1));font-weight:700;text-align:center;white-space:nowrap;text-transform:none;letter-spacing:0;padding:0 1px;pointer-events:none}'
      +'.fg-ord-corner{position:absolute;top:2px;left:3px;z-index:6}'
      +'.fg-ord-circle{border:1px solid currentColor;border-radius:999px;padding:0 3px}'
      +'.fg-ord-square{border:1px solid currentColor;border-radius:2px;padding:0 3px}'
      // A number that changes color: it takes the click, with a wider area around it than it shows (for fingers).
      +'.fg-ord.fg-ord-tap{pointer-events:auto;cursor:pointer;user-select:none}'
      +'.fg-ord-inline.fg-ord-tap{position:relative}'
      +'.fg-ord-tap::after{content:"";position:absolute;inset:-5px -6px -8px}'
      // BADGE colors: the card's color (always 1) and nine inks, in one line.
      +'.fg-ord-line.fg-ord-inks{flex-wrap:nowrap;gap:2px}'
      +'.fg-ord-ink{flex:0 0 auto;width:15px;height:18px;padding:0;margin:0;border:1px solid rgba(0,0,0,.35);border-radius:4px;cursor:pointer;font:700 11px Georgia,serif;line-height:1;color:#fff}'
      +'.fg-ord-ink[aria-pressed="true"]{box-shadow:0 0 0 1.5px #1a3a5c}'
      +'.fg-ord-more{display:flex;flex-direction:column;align-items:center;gap:5px;margin-top:5px}'
      // FORMAT: the six, compact, so the popup never scrolls.
      +'.fg-ord-more .fg-ord-line>label.fg-pop-check{display:flex!important;flex-direction:row;align-items:center;gap:4px;min-height:20px;margin:0 4px!important;padding:0;width:auto;line-height:1}'
      +'.fg-ord-more .fg-ord-line>label.fg-pop-check>input{margin:0!important;flex:0 0 auto}'
      +'button.fg-pop-chip.fg-ord-mark{min-width:30px;font-size:calc(13px * var(--fg-text-scale,1));line-height:1}'
      +'.fg-ord-line{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px}'
      // The popups keep the standard size with no slider.
      +'.fg-opt-sub .fg-ord-more{margin-top:0;gap:2px}'
      // The three buttons that open LEVEL, FORMAT and BADGE wear the ID BAND's light blue.
      +'button.fg-pop-chip.fg-ord-open{background:#dce8f5}'
      +'.fg-opt-popup .sb-order-top{margin-bottom:0!important}'
      +'.fg-ord-line>b{font-size:calc(9.5px * var(--fg-text-scale,1));letter-spacing:1px;text-transform:uppercase;margin-right:2px}'
      +'.fg-ord-line input[type=number]{width:3.6em!important;height:20px!important;min-height:0!important;margin:0!important;padding:0 3px!important;box-sizing:border-box;border:1.5px solid var(--bb-accent,#8a7a4a)!important;border-radius:5px;font:inherit;font-size:calc(11px * var(--fg-text-scale,1));text-align:center;-moz-appearance:textfield}'
      // No little up / down arrows: they filled the box, so a click to type changed the number (found on the live test, Dec 2 2026).
      +'.fg-ord-line input::-webkit-outer-spin-button,.fg-ord-line input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}';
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
    function line(title){ var d=document.createElement('div'); d.className='fg-ord-line'; if(title){ var b=document.createElement('b'); b.textContent=title; d.appendChild(b); } return d; }
    function chip(parent, text, lit, click){
      var b=FGPopupParts.chip(text); parent.appendChild(b);
      b.addEventListener('click', function(e){ e.stopPropagation(); click(); });
      painters.push(function(cid){ b.setAttribute('aria-pressed', lit(cid) ? 'true' : 'false'); });
      return b;
    }
    // Dec 2 2026 (Larry: "three buttons below that and above the divider line: SCOPE - STYLE - BADGE" (now LEVEL - FORMAT - BADGE"): moving a card is used most, so it stays
    // in front and each of these is its own popup, with its own RESET.
    var scopeBox=document.createElement('div'), styleBox=document.createElement('div'), badgeBox=document.createElement('div');
    scopeBox.className=styleBox.className=badgeBox.className='fg-ord-more';
    var BADGE_KEYS=['punct','frame','colors','paint','color','font','size'];   // (font and size: older saves, cleared by RESET)
    // RESET follows the card above again, for this popup's own choices only.
    function resetRow(parent, atDefault, work){
      var r=FGPopupParts.reset(function(){ run(work); }, 'Follow the card above again');
      parent.appendChild(r.row);
      painters.push(function(cid){ r.paint(atDefault(own(cid), cid)); });
    }
    function none(o, keys){ return keys.every(function(k){ return !has(o,k); }); }
    function cleared(keys){ var ch={}; keys.forEach(function(k){ ch[k]=null; }); return ch; }

    // LEVEL: Headers, Subbers or both, then CUSTOM: which cards are counted and how.
    var scope=line();
    [['headers','Headers'],['subbers','Subbers']].forEach(function(s){
      chip(scope, s[1], function(cid){ return current(cid)[s[0]]; }, function(){
        run(function(cid){ return toggleScope(cid, s[0]); });
      });
    });
    scopeBox.appendChild(scope);
    var custom=line('Custom');
    chip(custom, 'Skip a card', function(cid){ return !!own(cid).skip; }, function(){ run(function(cid){ return save(cid,{skip:own(cid).skip ? null : true}); }); });
    chip(custom, 'Continue', function(cid){ return val(cid,'carry')===true; }, function(){
      run(async function(cid){
        var on=val(cid,'carry')!==true, above=rowOf(cid) ? val(rowOf(cid).cluster_id,'carry') : undefined;
        if(on) await switchOn(cid);
        return save(cid, { carry:on ? true : (above===true ? false : null) });
      });
    });
    scopeBox.appendChild(custom);
    function number(parent, key, label){
      var i=document.createElement('input'); i.type='number'; i.min=key==='start'?'0':'1'; i.setAttribute('aria-label',label); parent.appendChild(i);
      i.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key==='Enter') i.blur(); });
      i.addEventListener('change', function(){ var n=parseInt(i.value,10); run(function(cid){ var ch={}; ch[key]=isNaN(n)?null:n; return save(cid,ch); }); });
      painters.push(function(cid){ var v=own(cid)[key]; i.value=(v===undefined||v===null)?'':v; });
    }
    var startLine=line('Start Number'); number(startLine,'start','Start Number'); scopeBox.appendChild(startLine);
    var rangeLine=line('Range'); number(rangeLine,'from','Range from'); rangeLine.appendChild(document.createTextNode('to')); number(rangeLine,'to','Range to'); scopeBox.appendChild(rangeLine);
    resetRow(rangeLine,
      function(o){ return o.headers!==false && o.subbers!==false && none(o,['carry','start','from','to','skip']); },
      function(cid){ return save(cid, cleared(['headers','subbers','carry','start','from','to','skip'])); });

    // FORMAT: pick one.
    function tick(parent, text, title, lit, click){
      var c=FGPopupParts.check(text, title); parent.appendChild(c.row);
      c.box.addEventListener('click', function(e){ e.preventDefault(); click(); });
      painters.push(function(cid){
        var on=lit(cid); c.box.checked=on;
        setTimeout(function(){ c.box.checked=on; }, 0);   // a cancelled click puts the old mark back after the handler
      });
    }
    var formats=[line(), line()];
    STYLES.forEach(function(s, i){
      tick(formats[i<3 ? 0 : 1], s[1], s[2], function(cid){ return current(cid).style===s[0]; }, function(){ run(function(cid){ return pickStyle(cid, s[0]); }); });
    });
    formats.forEach(function(f){ styleBox.appendChild(f); });
    var marks=line();
    MARKS.forEach(function(m){
      chip(marks, m[1], function(cid){ return current(cid).style==='bullets' && val(cid,'mark')===m[0]; }, function(){ run(function(cid){ return pickMark(cid, m[0]); }); })
        .classList.add('fg-ord-mark');
    });
    styleBox.appendChild(marks);
    resetRow(marks,
      function(o){ return !has(o,'style') && !has(o,'mark'); },
      function(cid){ return save(cid, cleared(['style','mark'])); });

    // BADGE: how the number looks.
    function choices(title, key, list){
      var d=line(title);
      list.forEach(function(x){
        chip(d, x[1], function(cid){ var v=val(cid,key); return (v && v!=='plain' ? v : '')===x[0]; }, function(){
          // The first choice is the plain start: it takes this card's choice away, unless a card above set another.
          run(function(cid){ var ch={}; var above=rowOf(cid) ? val(rowOf(cid).cluster_id,key) : undefined; ch[key]=x[0] || (above ? 'plain' : null); return save(cid, ch); });
        });
      });
      badgeBox.appendChild(d);
      return d;
    }
    choices('Punct', 'punct', [['','None'],['.','1.'],[')','1)'],['()','(1)']]);
    choices('Frame', 'frame', [['','None'],['circle','Circle'],['square','Square']]);
    var colorLine=line('Color'); colorLine.classList.add('fg-ord-inks');
    function swatch(color, name){
      var b=document.createElement('button'); b.type='button'; b.className='fg-ord-ink'; b.style.background=color;
      b.title=name; b.setAttribute('aria-label','Badge color '+name); colorLine.appendChild(b);
      return b;
    }
    var first=swatch('#fff', 'Card color');
    first.textContent='1'; first.style.color='#1a3a5c'; first.setAttribute('aria-pressed','true');
    first.addEventListener('click', function(e){ e.stopPropagation(); });
    INKS.forEach(function(ink){
      var b=swatch(ink[0], ink[1]);
      b.addEventListener('click', function(e){
        e.stopPropagation();
        var cid=id(); if(!cid || locked(cid)) return;
        var set=inks(cid), at=set.indexOf(ink[0]);
        if(at<0 && set.length>=2){ say('Three at most. Unpick one first.'); return; }
        if(at<0) set.push(ink[0]); else set.splice(at,1);
        run(function(c){ return save(c, { colors:set.length ? set : null, color:null }); });
      });
      painters.push(function(cid){ var at=inks(cid).indexOf(ink[0]); b.textContent=at<0 ? '' : String(at+2); b.setAttribute('aria-pressed', at<0 ? 'false' : 'true'); });
    });
    badgeBox.appendChild(colorLine);
    var badgeReset=line(); badgeBox.appendChild(badgeReset);
    resetRow(badgeReset, function(o){ return none(o,BADGE_KEYS); }, function(cid){ return save(cid, cleared(BADGE_KEYS)); });

    var more=line();
    var subs=[['LEVEL',scopeBox],['FORMAT',styleBox],['BADGE',badgeBox]].map(function(x){
      var b=FGPopupParts.chip(x[0]); b.classList.add('fg-ord-open'); more.appendChild(b);
      var sub=FGCardBackFixedRows.subPopup('Order', x[0], x[1]);
      b.addEventListener('click', function(e){ e.stopPropagation(); paint(); sub.open(); });
      return sub;
    });
    el.appendChild(more);
    subs.forEach(function(s){ el.appendChild(s.el); });

    function paint(){ var cid=id(); if(!cid) return; painters.forEach(function(p){ p(cid); }); }
    // A card back that has not met this card's saved choices yet reads them once.
    function load(){
      var cid=id(), c=client(); if(!cid || !c || rowOf(cid)) { paint(); return; }
      c.from('ideas').select('order_style').eq('id',cid).maybeSingle().then(function(r){ if(r.data) held[cid]=r.data.order_style; paint(); });
    }
    return { el:el, paint:load };
  }

  window.FGOrderNumbers={ badge:badge, shows:shows, setFront:setFront, taskBadge:taskBadge, panel:panel,
    styleOf:own, remember:remember, label:label };
})();
