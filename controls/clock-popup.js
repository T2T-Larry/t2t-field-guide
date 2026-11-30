/* CLOCK -- how this person reads dates and times, on every card (Nov 29 2026, Larry: "Clock System?"). A system under Settings > SYSTEMS.
   WHAT YOU SEE
   - DAY (Nov 28 or 28 Nov), YEAR (None, 2026 or 26) and TIME (6:00 PM or 18:00), one lit in each line, and a line saying a date may be typed in numbers.
   - The same choices open from SYSTEMS > Clock and from the Clock button in the Dates popup (controls/dates-popup.js).
   - Whether a card shows times at all is the card's own choice and stays in the Dates popup.
   HOW IT IS SAVED: controls/date-format.js (the person's own, in their profile).
   Public surface: window.FGClock  .control() -> a new element holding the choices */
(function(){
  function injectStyle(){
    if(document.getElementById('fg-clock-style')) return;
    var st=document.createElement('style'); st.id='fg-clock-style';
    st.textContent=''
      +'.fg-clock{flex:1 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}'
      +'.fg-opt-pop-body:has(>.fg-clock){display:flex;flex-direction:column}'   // the choices fill what the popup's description leaves
      +'.fg-clock-picks{display:flex;align-items:center;gap:3px}'
      +'.fg-clock-picks>b{font-size:calc(9.5px * var(--fg-text-scale,1));letter-spacing:1px;text-transform:uppercase;margin-right:1px}'
      +'.fg-clock-picks button.fg-pop-chip{height:calc(17px * var(--fg-text-scale,1))}'
      +'.fg-clock-typing{font-size:calc(10px * var(--fg-text-scale,1));line-height:1.25;text-align:center}';
    document.head.appendChild(st);
  }
  function control(){
    injectStyle();
    var box=document.createElement('div'); box.className='fg-clock'; var picks=[];
    // One line of choice buttons, one lit in each line: this person's own format.
    function group(title, kind, choices){
      var set=document.createElement('div'), name=document.createElement('b');
      set.className='fg-clock-picks'; name.textContent=title; set.appendChild(name);
      set.setAttribute('role','group'); set.setAttribute('aria-label', title);
      choices.forEach(function(ch){
        var b=FGPopupParts.chip(ch.label, 'Your own view, on every card: '+ch.label);
        b.addEventListener('click', function(e){ e.stopPropagation(); var change={}; change[kind]=ch.value; FGDates.setStyle(change); });
        picks.push({ kind:kind, value:ch.value, button:b });
        set.appendChild(b);
      });
      box.appendChild(set);
    }
    var thisYear=new Date().getFullYear();
    if(!FGDates.ownOrder()) group('Day', 'order', [{value:'md', label:FGDates.daySample('md')}, {value:'dm', label:FGDates.daySample('dm')}]);
    group('Year', 'year', [{value:'none', label:'None'}, {value:'4', label:String(thisYear)}, {value:'2', label:String(thisYear).slice(-2)}]);
    group('Time', 'clock', [{value:'12', label:FGDates.clockSample('12')}, {value:'24', label:FGDates.clockSample('24')}]);
    var typing=document.createElement('div'), anyWay=document.createElement('div'), numbers=document.createElement('div');
    typing.className='fg-clock-typing'; anyWay.textContent='Type a date in words or numbers.';
    typing.appendChild(anyWay); typing.appendChild(numbers); box.appendChild(typing);
    function paint(){
      var s=FGDates.style(); picks.forEach(function(p){ p.button.setAttribute('aria-pressed', s[p.kind]===p.value ? 'true' : 'false'); });
      var sample=FGDates.numberSample(); numbers.textContent=sample.typed+' shows as '+sample.shown+'.';
    }
    var seen=false;
    document.addEventListener('fg-date-style-changed', function onChange(){
      if(box.isConnected) seen=true; else if(seen){ document.removeEventListener('fg-date-style-changed', onChange); return; }
      paint();
    });
    paint();
    return box;
  }
  window.FGClock={ control:control };
})();
