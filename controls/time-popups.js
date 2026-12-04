/* TIME POPUPS -- DATE, CLOCK and CALENDAR (Dec 4 2026, Larry). One set, opened from Settings > SYSTEMS > TIME and from the Dates popup.

   WHAT YOU SEE
   - DATE: the order (Dec 4, 4 Dec or 2026 Dec 4), words or numbers, what separates numbers (/ . -) and the year (none, 2026 or 26).
     Year-Month-Day always shows its year.
   - CLOCK: 6:00 PM or 18:00.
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
      +'.fg-time-say{font-size:calc(10px * var(--fg-text-scale,1));line-height:1.25;text-align:center}';
    document.head.appendChild(st);
  }
  function div(cls){ var d=document.createElement('div'); d.className=cls; return d; }

  // The three popups. keys = the choices each one holds, and so what its ↺ puts back.
  var PARTS=[
    { name:'DATE', keys:['order','style','sep','year'], build:dateBody },
    { name:'CLOCK', keys:['clock'], build:clockBody },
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

  function dateBody(ui){
    var thisYear=new Date().getFullYear();
    function sample(order){ return function(){ return FGDates.sample({ order:order }, ui.card); }; }
    line(ui, 'Order', 'order', [['md', sample('md')], ['dm', sample('dm')], ['ymd', sample('ymd')]]);
    line(ui, 'Style', 'style', [['words','Words'], ['numbers','Numbers']]);
    var sep=line(ui, 'Between', 'sep', [['/','/'], ['.','.'], ['-','-']]);
    var year=line(ui, 'Year', 'year', [['none','None'], ['4', String(thisYear)], ['2', String(thisYear).slice(-2)]]);
    var typing=say(ui); typing.textContent='Type a date in words or numbers.';
    // Year-Month-Day in numbers reads 2026-12-04 until another separator is picked.
    ui.paints.push(function(style){ sep.hidden=style.style!=='numbers'; year.hidden=style.order==='ymd'; });
  }
  function clockBody(ui){
    line(ui, 'Time', 'clock', [['12', function(){ return FGDates.clockSample('12'); }], ['24', function(){ return FGDates.clockSample('24'); }]]);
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
