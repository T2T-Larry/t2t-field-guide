/* TIME POPUPS -- DATE, CLOCK and CALENDAR (Dec 4 2026, Larry). One set, opened from Settings > SYSTEMS > TIME and from the Dates popup.

   WHAT YOU SEE
   - DATE (Dec 4 2026, Larry: one row): month, day and year as today's date. Drag a part to change the order (arrow keys too). Tap a part to
     change how it reads: month Dec, December or 12; day 4 or 04; year 2026, 26 or "no year". With the month in numbers a mark sits between
     the parts: tap it for / . or -. A year in front always reads 2026.
   - CLOCK: 6:00 PM or 18:00. VIEW at the foot (Dec 4 2026, Larry: "CLOCK needs VIEW bar"): OFF = no time boxes, BACK = time boxes on the
     card back, FRONT = a time also follows its date on the card front. Like the other choices it is your own view; saved times are kept.
   - CALENDAR: the calendar icon (show or hide), the day a week starts, Add to Calendar (sends this card's own dates, once) and Create New E-Calendar
     (the Briefing Board's own panel).
   - A choice is for the card whose back is open and the cards beneath it, in your own view only.
   - ↺ beside ✕ shows only on a card with its own choice; hover (press and hold on a phone) names where the card would go back to.
   HOW IT IS SAVED: controls/time-choices.js. HOW DATES ARE DRAWN: controls/date-format.js.
   Public surface: window.FGTimePopups  .menu(cardId) -> a new element: the three buttons and their popups (put it inside a feature popup) */
(function(){
  function injectStyle(){
    if(document.getElementById('fg-time-style')) return;
    var st=document.createElement('style'); st.id='fg-time-style';
    st.textContent=''
      +'.fg-time-menu{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px}'
      +'.fg-time{display:flex;flex-direction:column;align-items:center;gap:5px;max-width:100%}'
      +'.fg-time-picks{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px}'
      +'.fg-time-picks[hidden]{display:none}'
      +'.fg-time-picks>b{font-size:calc(9.5px * var(--fg-text-scale,1));letter-spacing:1px;text-transform:uppercase;margin-right:1px}'
      +'.fg-time button.fg-pop-chip,.fg-time-menu button.fg-pop-chip{height:calc(17px * var(--fg-text-scale,1))}'
      +'.fg-time-say{font-size:calc(10px * var(--fg-text-scale,1));line-height:1.25;text-align:center}'
      +'.fg-date-row{display:flex;align-items:center;justify-content:center;gap:4px}'
      +'.fg-time button.fg-pop-chip.fg-date-part{height:calc(24px * var(--fg-text-scale,1));padding:0 8px;font-size:calc(12px * var(--fg-text-scale,1));cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'
      +'.fg-time button.fg-date-part.off{opacity:.5;font-weight:400}'
      +'.fg-time button.fg-date-part.dragging{position:relative;z-index:2;cursor:grabbing;box-shadow:0 2px 8px rgba(0,0,0,.35)}'
      +'.fg-time button.fg-pop-chip.fg-date-mark{min-width:calc(16px * var(--fg-text-scale,1));padding:0 3px}';
    document.head.appendChild(st);
  }
  function div(cls){ var d=document.createElement('div'); d.className=cls; return d; }

  // The three popups. keys = the choices each one holds, and so what its ↺ puts back.
  var PARTS=[
    { name:'DATE', keys:['order','style','day','sep','year'], build:dateBody },
    { name:'CLOCK', keys:['clock','times'], build:clockBody, foot:timesView },
    { name:'CALENDAR', keys:['icon','week'], build:calendarBody }
  ];

  // One line of choice buttons, one lit in each line.
  function line(ui, title, key, choices){
    var set=div('fg-time-picks'), name=document.createElement('b'); name.textContent=title; set.appendChild(name);
    set.setAttribute('role','group'); set.setAttribute('aria-label', title);
    var buttons=choices.map(function(ch){
      var b=FGPopupParts.chip('', 'For this card and the cards beneath it');
      b.addEventListener('click', function(e){
        e.stopPropagation();
        if(FGDates.style(ui.card)[key]===ch[0]) return;   // already so: nothing changes
        var change={}; change[key]=ch[0]; FGTime.set(ui.card, change);
      });
      set.appendChild(b);
      return { value:ch[0], label:ch[1], button:b };
    });
    ui.body.appendChild(set);
    ui.paints.push(function(style){
      buttons.forEach(function(x){
        x.button.textContent=typeof x.label==='function' ? x.label() : x.label;
        x.button.setAttribute('aria-pressed', style[key]===x.value ? 'true' : 'false');
      });
    });
    return set;
  }
  function say(ui){ var d=div('fg-time-say'); ui.body.appendChild(d); return d; }

  // The saved word for each left-to-right order of month, day and year (controls/date-format.js).
  var ORDER_OF={ mdy:'md', dmy:'dm', ymd:'ymd', myd:'myd', dym:'dym', ydm:'ydm' };
  var NEXT={ style:{ words:'long', long:'numbers', numbers:'words' }, day:{ d:'dd', dd:'d' }, year:{ none:'4', '4':'2', '2':'none' },
    sep:{ '/':'.', '.':'-', '-':'/' } };

  // One row that reads as the date itself: drag a part to move it, tap it to change how it reads.
  function dateBody(ui){
    var row=div('fg-date-row'); row.setAttribute('role','group'); row.setAttribute('aria-label','Date');
    var current='mdy', parts={}, marks=[];
    function set(key, value){ var change={}; change[key]=value; FGTime.set(ui.card, change); }
    function step(key){ set(key, NEXT[key][FGDates.style(ui.card)[key]]); }
    function move(k, to){
      var list=current.split(''), from=list.indexOf(k);
      to=Math.max(0, Math.min(2, to)); if(to===from) return;
      list.splice(from,1); list.splice(to,0,k);
      set('order', ORDER_OF[list.join('')]);
    }
    function tap(k){
      if(k==='m') return step('style');
      var style=FGDates.style(ui.card), front=current.charAt(0)==='y';
      if(front && (k==='y' || style.style==='numbers')) return;   // a year in front reads 2026-12-04
      step(k==='d' ? 'day' : 'year');
    }
    ['m','d','y'].forEach(function(k){
      var b=FGPopupParts.chip('', ''); b.classList.add('fg-date-part'); b.removeAttribute('aria-pressed');
      var start=null, dragged=false;
      b.addEventListener('pointerdown', function(e){
        if(e.button!==0) return;
        e.stopPropagation(); start=e.clientX; dragged=false; b.setPointerCapture(e.pointerId);
      });
      b.addEventListener('pointermove', function(e){
        if(start===null) return;
        var by=e.clientX-start; if(!dragged && Math.abs(by)<6) return;
        dragged=true; b.classList.add('dragging'); b.style.transform='translateX('+by+'px)';
      });
      function drop(e){
        if(start===null) return;
        start=null; b.classList.remove('dragging'); b.style.transform='';
        if(!dragged || e.type==='pointercancel') return;
        // Its new place: how many of the other two it was let go to the right of.
        var to=['m','d','y'].filter(function(o){
          if(o===k) return false;
          var r=parts[o].getBoundingClientRect(); return e.clientX>r.left+r.width/2;
        }).length;
        move(k, to);
      }
      b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop);
      b.addEventListener('click', function(e){
        e.stopPropagation();
        if(dragged){ dragged=false; return; }   // the end of a drag is not a tap
        tap(k);
      });
      b.addEventListener('keydown', function(e){
        dragged=false;
        if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
        e.preventDefault(); e.stopPropagation(); move(k, current.indexOf(k)+(e.key==='ArrowLeft' ? -1 : 1)); b.focus();
      });
      parts[k]=b;
    });
    [0,1].forEach(function(){
      var b=FGPopupParts.chip('', 'Tap for / . or -'); b.classList.add('fg-date-mark'); b.removeAttribute('aria-pressed');
      b.addEventListener('click', function(e){ e.stopPropagation(); step('sep'); });
      marks.push(b);
    });
    ui.body.appendChild(row);
    say(ui).textContent='Drag to reorder. Tap to change.';

    ui.paints.push(function(style){
      current=Object.keys(ORDER_OF).filter(function(l){ return ORDER_OF[l]===style.order; })[0];
      var now=new Date(), numbers=style.style==='numbers', leads=current.charAt(0)==='y';
      function two(n){ return (n<10 ? '0' : '')+n; }
      var month=numbers ? (leads ? two(now.getMonth()+1) : String(now.getMonth()+1))
        : new Intl.DateTimeFormat(navigator.language||'en-US', { month:style.style==='long' ? 'long' : 'short' }).format(now);
      var day=(style.day==='dd' || (leads && numbers)) ? two(now.getDate()) : String(now.getDate());
      var none=!leads && style.year==='none';
      var year=none ? 'no year' : (!leads && style.year==='2') ? two(now.getFullYear()%100) : String(now.getFullYear());
      parts.m.textContent=month; parts.d.textContent=day; parts.y.textContent=year;
      parts.y.classList.toggle('off', none);
      parts.m.title='Month: tap to change, drag to move';
      parts.d.title='Day: tap to change, drag to move';
      parts.y.title=leads ? 'A year in front always reads '+now.getFullYear()+'. Drag to move.' : 'Year: tap to change, drag to move';
      marks.forEach(function(m){ m.textContent=style.sep; });
      var wanted=[];
      current.split('').forEach(function(k,i){ if(i && numbers) wanted.push(marks[i-1]); wanted.push(parts[k]); });
      // Only moved when the order changes, so a focused part keeps its focus.
      if(wanted.length!==row.children.length || wanted.some(function(n,i){ return row.children[i]!==n; })){
        row.textContent=''; wanted.forEach(function(n){ row.appendChild(n); });
      }
    });
  }
  function clockBody(ui){
    line(ui, 'Time', 'clock', [['12', function(){ return FGDates.clockSample('12'); }], ['24', function(){ return FGDates.clockSample('24'); }]]);
  }
  // VIEW: where times are seen. OFF > BACK > FRONT > OFF, the same strip and order as a feature's (controls/feature-view.js).
  function timesView(ui){
    var made=FGFeatureView.strip(), next={ off:'back', back:'front', front:'off' };
    made.button.addEventListener('click', function(e){
      e.stopPropagation();
      FGTime.set(ui.card, { times:next[FGDates.style(ui.card).times] });
    });
    ui.paints.push(function(style){
      made.button.textContent={ off:'Off', back:'Back', front:'Front' }[style.times];
      made.button.setAttribute('aria-pressed', style.times==='off' ? 'false' : 'true');
      made.button.title=style.times==='off' ? 'Times are hidden. Click to show them on the card back'
        : style.times==='back' ? 'Times show on the card back. Click to put them on the front too'
        : 'Times follow their dates on the card front. Click to hide times';
    });
    return made.box;
  }
  function calendarBody(ui){
    line(ui, 'Calendar icon', 'icon', [['on','Show'], ['off','Hide']]);
    line(ui, 'Week starts', 'week', [['sun','Sunday'], ['mon','Monday']]);
    var row=div('fg-time-picks');
    // The card's own Add to Calendar button waits out of sight on its back (card-schedule.js); this clicks it.
    var P=window.FGFeaturePlace, back=P && P.parts.currentBack(), real=back && P.parts.findOn(back, '#bb-d-calendar, #idc-calendar');
    if(real){
      var add=FGPopupParts.chip('Add to Calendar', 'Sends this card’s dates to your calendar, once');
      add.addEventListener('click', function(e){ e.stopPropagation(); real.click(); });
      row.appendChild(add);
    }
    var go=FGPopupParts.chip('Create New E-Calendar', 'Google, Outlook or Apple: opens on your Briefing Board');
    go.addEventListener('click', function(e){ e.stopPropagation(); connect(); });
    row.appendChild(go); ui.body.appendChild(row);
  }

  // The subscribe panel belongs to the Briefing Board: there is one setup, so go to it.
  function connect(){
    if(window.FGCardBackFixedRows) FGCardBackFixedRows.closePopup();
    if(window.FGGearHub) FGGearHub.close();
    function shown(){ var c=document.getElementById('bb-cols'); return !!(c && c.getClientRects().length); }
    function ready(){ return shown() && typeof openCalendarPanel==='function' && typeof _bbCurrentBoardId!=='undefined' && _bbCurrentBoardId && document.getElementById('bb-calendar-overlay'); }
    if(ready()) return openCalendarPanel();
    if(!shown() && window.T2T && window.T2T.nav) window.T2T.nav('s-briefing-board');
    var tries=0, timer=setInterval(function(){
      if(ready()){ clearInterval(timer); openCalendarPanel(); }
      else if(++tries>60){ clearInterval(timer); alert('Open your Briefing Board, then Settings > Utilities > Calendar.'); }
    }, 200);
  }

  // Where ↺ would take the card.
  function from(card, keys){
    var above=FGTime.source(card, keys);
    if(above) return above;
    if(FGDates.hasOwnDefault(keys)) return 'your earlier choice';
    return keys.indexOf('icon')>=0 ? 'the Field Guide' : 'your device';
  }

  function popup(part, card){
    var ui={ card:card, body:div('fg-time'), paints:[] };
    part.build(ui);
    var step=FGCardBackFixedRows.subPopup('System', part.name, ui.body);
    if(part.foot) step.el.appendChild(part.foot(ui));
    var arrow=FGPopupParts.undoArrow(function(){ FGTime.reset(card, part.keys); });
    var close=step.el.querySelector('.fg-gh-ph>.x'); close.insertBefore(arrow.button, close.firstChild);
    function paint(){
      var style=FGDates.style(card), own=FGTime.own(card);
      ui.paints.forEach(function(p){ p(style); });
      arrow.paint(part.keys.some(function(k){ return own[k]!==undefined; }), from(card, part.keys));
    }
    var seen=false;
    document.addEventListener('fg-date-style-changed', function onChange(){
      if(step.el.isConnected) seen=true; else if(seen){ document.removeEventListener('fg-date-style-changed', onChange); return; }
      paint();
    });
    paint();
    return { step:step, open:function(){ FGTime.fresh(card); paint(); step.open(); } };
  }

  function menu(card){
    injectStyle();
    var box=div('fg-time-menu');
    if(!card){ var none=div('fg-time-say'); none.textContent='Open a saved card to choose how its time reads.'; box.appendChild(none); return box; }
    FGTime.fresh(card);
    PARTS.forEach(function(part){
      var p=popup(part, card);
      var b=FGPopupParts.chip(part.name, 'Open '+part.name);
      b.addEventListener('click', function(e){ e.stopPropagation(); p.open(); });
      box.appendChild(b); box.appendChild(p.step.el);
    });
    return box;
  }
  window.FGTimePopups={ menu:menu };
})();
