/* TIME -- how dates and times read, and the calendar choices (Dec 4 2026, Larry: "Calendar is the only popup"). One set, used by the
   Dates popup, Settings > SYSTEMS > TIME and the little calendar.

   WHAT YOU SEE
   - Month, day and year as today's date, with the time below the instructions, under its own TIME FORMAT band. Drag a date part to change the order (arrow keys too). Tap a part to
     change how it reads: month Dec, December or 12; day 4 or 04; year 2026, 26 or "no year". With the month in numbers a mark sits between
     the parts: tap it for / . or -. A year in front always reads 2026.
   - The time is a three-way toggle: 6:00 PM, 18:00, No time (Dec 4 2026, Larry). No time hides the time boxes and takes times off the
     card front; saved times are kept. Otherwise a time simply follows its date, wherever the Dates VIEW shows it.
   - At the foot of the little calendar: the day a week starts, Add to Calendar (sends this card's own dates, once) and Create New E-Calendar
     (the Briefing Board's own panel).
   - A choice is for the card whose back is open and the cards beneath it, in your own view only.
   - ↺ beside ✕ shows only on a card with its own choice; hover (press and hold on a phone) names where the card would go back to.
   HOW IT IS SAVED: controls/time-choices.js. HOW DATES ARE DRAWN: controls/date-format.js.
   Public surface: window.FGTimePopups  .row(cardId) -> the row of choices (puts its own ↺ on the popup that holds it; .fgPaint() after it is shown)
     .tools(cardId, {add, before, changed}) -> the calendar choices  .addButton(real, before) -> an Add to Calendar button */
(function(){
  function injectStyle(){
    if(document.getElementById('fg-time-style')) return;
    var st=document.createElement('style'); st.id='fg-time-style';
    st.textContent=''
      +'.fg-time{display:flex;flex-direction:column;align-items:center;gap:5px;max-width:100%}'
      +'.fg-tools{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px}'
      +'.fg-time button.fg-pop-chip,.fg-tools button.fg-pop-chip{height:calc(17px * var(--fg-text-scale,1))}'
      +'.fg-time-say{font-size:calc(10px * var(--fg-text-scale,1));line-height:1.25;text-align:center}'
      +'.fg-time-band{align-self:stretch;box-sizing:border-box;margin-top:2px;padding:1px 6px;border-top:1px solid var(--bb-accent,#8a7a4a);border-bottom:1px solid var(--bb-accent,#8a7a4a);background:var(--gh-tint,#f3ecd9);font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;letter-spacing:1px;line-height:1.35;text-align:center;text-transform:uppercase;user-select:none}'
      +'.fg-about-page .fg-time-band{margin-left:-10px;margin-right:-10px}'
      +'.fg-date-row{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 10px}'
      +'.fg-date-parts{display:flex;align-items:center;gap:4px}'
      +'.fg-time button.fg-pop-chip.fg-time-part{height:calc(24px * var(--fg-text-scale,1));padding:0 8px;font-size:calc(12px * var(--fg-text-scale,1))}'
      +'.fg-time button.fg-pop-chip.fg-date-part{height:calc(24px * var(--fg-text-scale,1));padding:0 8px;font-size:calc(12px * var(--fg-text-scale,1));cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'
      +'.fg-time button.fg-date-part.off,.fg-time button.fg-time-part.off{opacity:.5;font-weight:400}'
      +'.fg-time button.fg-date-part.dragging{position:relative;z-index:2;cursor:grabbing;box-shadow:0 2px 8px rgba(0,0,0,.35)}'
      +'.fg-time button.fg-pop-chip.fg-date-mark{min-width:calc(16px * var(--fg-text-scale,1));padding:0 3px}';
    document.head.appendChild(st);
  }
  function div(cls){ var d=document.createElement('div'); d.className=cls; return d; }

  // The choices in the row, and so what its ↺ puts back.
  var KEYS=['order','style','day','sep','year','clock','times','week'];

  // The saved word for each left-to-right order of month, day and year (controls/date-format.js).
  var ORDER_OF={ mdy:'md', dmy:'dm', ymd:'ymd', myd:'myd', dym:'dym', ydm:'ydm' };
  var NEXT={ style:{ words:'long', long:'numbers', numbers:'words' }, day:{ d:'dd', dd:'d' }, year:{ none:'4', '4':'2', '2':'none' },
    sep:{ '/':'.', '.':'-', '-':'/' } };

  // One row that reads as a date and time: drag a date part to move it, tap anything to change how it reads.
  function dateBody(ui){
    var whole=div('fg-date-row'), row=div('fg-date-parts'); row.setAttribute('role','group'); row.setAttribute('aria-label','Date');
    whole.appendChild(row);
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
    // The time: 6:00 PM > 18:00 > No time.
    var time=FGPopupParts.chip('', ''); time.classList.add('fg-time-part'); time.removeAttribute('aria-pressed');
    time.addEventListener('click', function(e){
      e.stopPropagation();
      var style=FGDates.style(ui.card);
      FGTime.set(ui.card, style.times==='off' ? { times:'back', clock:'12' } : style.clock==='12' ? { clock:'24' } : { times:'off' });
    });
    ui.body.appendChild(whole);
    var hint=div('fg-time-say'); hint.textContent='Drag to reorder. Tap to change.'; ui.body.appendChild(hint);
    var band=div('fg-time-band'); band.textContent='Time Format'; ui.body.appendChild(band);   // a divider like a second ID BAND (Dec 5 2026, Larry)
    var under=div('fg-date-row'); under.appendChild(time); ui.body.appendChild(under);   // the time sits under its own band

    ui.paints.push(function(style){
      var off=style.times==='off';
      time.textContent=off ? 'No time' : FGDates.clockSample(style.clock);
      time.classList.toggle('off', off);
      time.title=off ? 'Times are hidden. Tap to show them' : 'Time: tap for the other clock, or no time';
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
  function from(card){
    var above=FGTime.source(card, KEYS);
    if(above) return above;
    return FGDates.hasOwnDefault(KEYS) ? 'your earlier choice' : 'your device';
  }

  function row(card){
    injectStyle();
    var ui={ card:card, body:div('fg-time'), paints:[] }, box=ui.body;
    if(!card){ var none=div('fg-time-say'); none.textContent='Open a saved card to choose how its time reads.'; box.appendChild(none); box.fgPaint=function(){}; return box; }
    FGTime.fresh(card);
    dateBody(ui);
    var arrow=FGPopupParts.undoArrow(function(){ FGTime.reset(card, KEYS); });
    function paint(){
      var style=FGDates.style(card), own=FGTime.own(card);
      ui.paints.forEach(function(p){ p(style); });
      // ↺ lives on the title bar of whichever popup holds the row.
      var pop=box.closest('.fg-about-step, .fg-opt-popup'), x=pop && pop.querySelector('.fg-gh-ph>.x');
      if(x && arrow.button.parentNode!==x) x.insertBefore(arrow.button, x.firstChild);
      arrow.paint(KEYS.some(function(k){ return own[k]!==undefined; }), from(card));
    }
    var listening=false;
    function onChange(){
      if(box.isConnected) return paint();
      if(box.dataset.seen){ document.removeEventListener('fg-date-style-changed', onChange); listening=false; }
    }
    box.fgPaint=function(){
      if(!listening){ listening=true; document.addEventListener('fg-date-style-changed', onChange); }
      if(box.isConnected) box.dataset.seen='1';
      paint();
    };
    box.fgPaint(); setTimeout(box.fgPaint, 0); setTimeout(box.fgPaint, 400);
    return box;
  }

  // Add to Calendar: the card's own button waits out of sight on its back (card-schedule.js); this clicks it.
  function addButton(real, before){
    injectStyle();
    var add=FGPopupParts.chip('Add to Calendar', 'Sends this card’s dates to your calendar, once'); add.removeAttribute('aria-pressed');
    add.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if(before) before(); real.click(); });
    return add;
  }
  // The calendar choices: the day a week starts, Add to Calendar, Create New E-Calendar.
  function tools(card, o){
    injectStyle(); o=o||{};
    var box=div('fg-tools');
    if(card){
      var monday=FGDates.style(card).week==='mon';
      var week=FGPopupParts.chip('Week starts '+(monday ? 'Monday' : 'Sunday'), 'Tap to change'); week.removeAttribute('aria-pressed');
      week.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        var next=FGDates.style(card).week==='mon' ? 'sun' : 'mon';
        FGTime.set(card, { week:next });
        week.textContent='Week starts '+(next==='mon' ? 'Monday' : 'Sunday');
        if(o.changed) o.changed();
      });
      box.appendChild(week);
    }
    if(o.add) box.appendChild(addButton(o.add, o.before));
    var go=FGPopupParts.chip('Create New E-Calendar', 'Google, Outlook or Apple: opens on your Briefing Board'); go.removeAttribute('aria-pressed');
    go.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if(o.before) o.before(); connect(); });
    box.appendChild(go);
    return box;
  }
  window.FGTimePopups={ row:row, tools:tools, addButton:addButton };
})();
