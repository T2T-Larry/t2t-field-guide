/* DATES POPUP -- what the Dates feature's popup holds, the same on every card back (Nov 27 2026; VISION: WEBSITE > FEATURES > Dates).

   WHAT YOU SEE (the Nov 28 2026 layout, Larry: two date rows, then Dates, Times and Calendar, each opening its own popup)
   - Start Date and Due Date, one row each: check, date, time, calendar picker. A person may want a Due Date and no Start Date.
   - A divider midway down: the dates sit centered above it, the three buttons centered below it.
   - Completed and Hang Up since: dates a task card records by itself, shown while they apply.
   - A red line when a checked date has passed (a late task card also turns pink), whether or not the dates are on the card front.
   - Three buttons, each with a check that is lit while it is in use. Each opens a popup of the same size over this one; closing it comes back here.
       Dates     DAY (Nov 28 or 28 Nov) and YEAR (None, 2026 or 26): how this person sees every date, on every card. A line there says
                 a date may also be typed in numbers.
       Times     Show times on this card (off until wanted, or the card already holds a time), and the person's clock, 6:00 PM or 18:00.
       Calendar  Calendar picker on each date (on until unchecked), and Add to Calendar (off until wanted) with its button.
   - The choices are never faded (Nov 28 2026, Larry: "Not faded. Always active choices."). Making one, or typing a date, switches Dates on in the Gear;
     a format is the person's own and switches nothing. Where the dates are seen is the VIEW under the divider (feature-view.js).
     Moving a card to DOING still records its start. A date that cannot be read is called out in red.
   The popup shell, and the popups laid over it, are the ones every feature uses (card-back-fixed-rows.js, feature-place.js). The date fields
   themselves are the card's own (card-schedule.js), borrowed while the popup is open, so saving is unchanged.

   HOW IT IS SAVED: the five checks are option words on the card (card-options-list.js: start, due, times, picker, calendar), so like every feature
   a choice holds for the card and the cards beneath it. Switching Dates off keeps the checks (off-dates). The formats are controls/date-format.js.
   Public surface: window.FGDatesPopup  .row(instance, datesRow, calendarButton, cardId) */
(function(){
  var KEYS=['start','due'];

  function injectStyle(){
    if(document.getElementById('fg-dates-popup-style')) return;
    var st=document.createElement('style'); st.id='fg-dates-popup-style';
    st.textContent=''
      +'.fg-opt-popup.fg-opt-dates{padding-bottom:3px}'
      // Two equal halves between the ID BAND and the VIEW divider, each with its content in the middle.
      +'.fg-opt-popup.fg-opt-dates>.fg-gh-ph{margin-bottom:0}'
      +'.fg-opt-popup.fg-opt-dates>.fg-view{margin-top:0}'
      +'.fg-opt-dates>.fg-opt-pop-body{display:flex;flex-direction:column}'
      +'.fg-dates-top,.fg-dates-more{flex:1 0 0;min-height:max-content;display:flex;flex-direction:column;justify-content:center;gap:2px}'
      +'.fg-dates-more{border-top:1px solid var(--bb-accent,#8a7a4a)}'
      // A warning line tightens the rows, so the divider stays where it is.
      +'.fg-dates-top:has(.fg-dates-late:not(:empty)){gap:0}'
      +'.fg-opt-dates .fg-dates-top:has(.fg-dates-late:not(:empty)) .bb-date-row :is(input[type=text],.bb-icon-btn){height:17px}'
      +'.fg-opt-dates .bb-field{margin:0;max-width:none}'
      // One date per line: its check and name, then the date, time and calendar picker.
      +'.fg-opt-dates .fg-opt-pop-body .bb-addition-body{display:flex;align-items:center;gap:6px;margin:0}'
      +'.fg-opt-dates .fg-back-opt-title{display:none}'   // the check carries the date's name here
      +'.fg-opt-dates .bb-addition-body>.fg-pop-check{flex:0 0 84px;white-space:nowrap}'
      +'.fg-opt-dates .fg-pop-check{margin:0;min-height:17px;gap:4px;font-size:calc(10.5px * var(--fg-text-scale,1));font-weight:700}'
      +'.fg-opt-dates .bb-date-row{flex:1 1 auto;min-width:0;gap:4px;margin:0}'
      +'.fg-opt-dates .bb-date-row input[type=text]{box-sizing:border-box;height:19px;min-width:0;padding-top:0;padding-bottom:0}'
      +'.fg-opt-dates .bb-date-row .bb-icon-btn{height:19px;min-height:0}'
      +'.fg-opt-dates.fg-dates-notimes .bb-date-time{display:none}'
      +'.fg-opt-dates.fg-dates-nopicker .bb-date-row .bb-icon-btn{display:none}'
      +'.fg-dates-note{font-size:calc(10.5px * var(--fg-text-scale,1));line-height:1.15;text-align:center}'
      +'.fg-dates-late{font-size:calc(10.5px * var(--fg-text-scale,1));line-height:1.15;font-weight:700;text-align:center;color:#c2255c}'
      +'.fg-dates-note:empty,.fg-dates-late:empty{display:none}'
      +'.fg-opt-dates button.fg-pop-chip{height:calc(17px * var(--fg-text-scale,1))}'
      +'.fg-dates-step{display:flex;flex-direction:column;align-items:center;gap:7px}'
      +'.fg-dates-picks{display:flex;align-items:center;gap:3px}'
      +'.fg-dates-picks>b{font-size:calc(9.5px * var(--fg-text-scale,1));letter-spacing:1px;text-transform:uppercase;margin-right:1px}'
      +'.fg-dates-bottom{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:0 22px}'
      +'.fg-dates-typing{font-size:calc(10px * var(--fg-text-scale,1));line-height:1.25;text-align:center;margin-top:2px}'
      +'.fg-dates-cal{display:flex;align-items:center;gap:6px}'
      +'.fg-dates-cal .bb-icon-btn{flex:0 0 auto;min-width:30px;height:17px;padding-top:0;padding-bottom:0;margin:0}';
    document.head.appendChild(st);
  }

  function row(inst, datesRow, calendar, cardId){
    injectStyle();
    var task=String(datesRow.bodies[0]||'').indexOf('bb-d-')===0, P=task ? 'bb-d' : 'idc';
    function options(){ return window.FGCardOptions || null; }
    function card(){ return (task && typeof _bbFindCardAnywhere==='function') ? _bbFindCardAnywhere(cardId) : null; }
    function field(name){ return document.getElementById(P+'-'+name); }
    function typed(name){ var f=field(name); return f ? String(f.value||'').trim() : ''; }
    function dated(name){ return FGDates.get(field(name)); }
    function div(cls){ var d=document.createElement('div'); d.className=cls; return d; }

    // Above the divider: the dates (moved in as the popup opens) and what is said about them. Below it: the three buttons.
    var top=div('fg-dates-top'), more=div('fg-dates-more'), note=div('fg-dates-note'), late=div('fg-dates-late'), bottom=div('fg-dates-bottom');
    top.appendChild(note); top.appendChild(late); more.appendChild(bottom);

    // The three buttons along the bottom, and what each one's popup holds.
    var formats=div('fg-dates-step'), clock=div('fg-dates-step'), calendars=div('fg-dates-step'), picks=[];
    // One line of choice buttons, one lit in each group: this person's own format.
    function pickGroup(into, title, kind, choices){
      var set=div('fg-dates-picks'), name=document.createElement('b'); name.textContent=title; set.appendChild(name);
      set.setAttribute('role','group'); set.setAttribute('aria-label', title);
      choices.forEach(function(ch){
        var b=FGPopupParts.chip(ch.label, 'Your own view, on every card: '+ch.label);
        b.addEventListener('click', function(e){
          e.stopPropagation();
          var change={}; change[kind]=ch.value; FGDates.setStyle(change);
        });
        picks.push({ kind:kind, value:ch.value, button:b });
        set.appendChild(b);
      });
      into.appendChild(set);
    }
    function paintPicks(){ var s=FGDates.style(); picks.forEach(function(p){ p.button.setAttribute('aria-pressed', s[p.kind]===p.value ? 'true' : 'false'); }); }

    // THE CHECKS. checks[key] = {row, box}; start and due ride on their own date's row, the others sit in the Times and Calendar popups.
    var checks={
      start:FGPopupParts.check('Start Date', 'Checked: this card uses a Start Date'),
      due:FGPopupParts.check('Due Date', 'Checked: this card uses a Due Date'),
      times:FGPopupParts.check('Show times', 'Checked: a time can be added to each date on this card'),
      picker:FGPopupParts.check('Calendar picker on each date', 'Checked: pick a date from a calendar. Unchecked: type it'),
      calendar:FGPopupParts.check('Add to Calendar', 'Checked: shows the button that sends these dates to a calendar')
    };

    var thisYear=new Date().getFullYear();
    if(!FGDates.ownOrder()) pickGroup(formats, 'Day', 'order', [{value:'md', label:FGDates.daySample('md')}, {value:'dm', label:FGDates.daySample('dm')}]);
    pickGroup(formats, 'Year', 'year', [{value:'none', label:'None'}, {value:'4', label:String(thisYear)}, {value:'2', label:String(thisYear).slice(-2)}]);
    var typing=div('fg-dates-typing'), anyWay=div(''), numbers=div('');
    anyWay.textContent='Type a date in words or numbers.'; typing.appendChild(anyWay); typing.appendChild(numbers);
    formats.appendChild(typing);
    clock.appendChild(checks.times.row);
    pickGroup(clock, 'Clock', 'clock', [{value:'12', label:FGDates.clockSample('12')}, {value:'24', label:FGDates.clockSample('24')}]);
    calendars.appendChild(checks.picker.row);
    var calBox=div('fg-dates-cal'), calSlot=div('fg-dates-cal');
    if(calendar){ calBox.appendChild(checks.calendar.row); calBox.appendChild(calSlot); calendars.appendChild(calBox); }

    // A button's check is a status light; clicking the check or its word opens the popup.
    var launchers={};
    [['dates','Dates','Date Format',formats], ['times','Times','Times',clock], ['calendar','Calendar','Calendar',calendars]].forEach(function(d){
      var step=FGCardBackFixedRows.subPopup('Dates', d[2], d[3]);
      var b=FGPopupParts.check(d[1], 'Open '+d[2]);
      b.row.addEventListener('click', function(e){
        e.preventDefault();
        step.open();
        setTimeout(paint,0);   // the browser flips the box back after this handler
      });
      launchers[d[0]]=b;
      bottom.appendChild(b.row); more.appendChild(step.el);
    });

    var hadTime=false, saving=null;   // saving = {key, want} while a check is on its way to the database
    // Dates is working on this card (seen in the Gear at least).
    function live(){ var o=options(); return !o || o.isOn(cardId,'dates'); }
    // What is chosen, whether or not Dates is on.
    function checked(key){
      if(saving && saving.key===key) return saving.want;
      var o=options(); if(!o) return true;
      if(key==='picker') return !o.isOff(cardId,key);   // on until unchecked
      if(key==='times') return o.chosen(cardId,key) || (hadTime && !o.isOff(cardId,key));   // a time already on the card keeps its field
      return o.chosen(cardId,key);
    }

    async function save(key, want){
      var o=options(); if(!o || saving) return paint();
      var isDate=KEYS.indexOf(key)>=0, wasOff=!live();
      saving={ key:key, want:want }; paint();
      try{
        if(isDate && !want && !o.chosen(cardId, KEYS[1-KEYS.indexOf(key)])) await o.rest(cardId,key);   // no date left checked: Dates is off on this card only
        else{
          await o.set(cardId,key,want);
          // Times, the picker or Add to Calendar with no date chosen yet: both dates come with it.
          if(!isDate && want && !KEYS.some(function(k){ return o.chosen(cardId,k); })){ await o.set(cardId,'start',true); await o.set(cardId,'due',true); }
          // A choice switches Dates on in the Gear; it never lowers a higher view.
          if(window.FGFeatureView) await (wasOff ? FGFeatureView.setLevel('dates', 1, {here:true}) : FGFeatureView.ensure('dates'));
        }
      }catch(err){ alert('Could not save it: '+err.message); }
      saving=null; paint();
    }
    Object.keys(checks).forEach(function(key){
      checks[key].box.addEventListener('change', function(){ save(key, checks[key].box.checked); });
    });

    // The recorded dates and the overdue line.
    function passed(text){ var d=_bbParseDue(text); return !!d && _bbDaysUntil(d)<0; }
    function paintLines(){
      var c=card(), said=[], warn=[];
      if(c && c.routine) said.push('Routine sets the due date'+(c.due ? ': '+FGDates.show(c.due) : ''));
      if(c && c.col==='done' && c.completedDate) said.push('Completed: '+FGDates.show(c.completedDate));
      if(c && c.col==='hangups' && c.hangupSince) said.push('Hang Up since: '+FGDates.show(c.hangupSince));
      note.textContent=said.join(' · ');
      // The same rules that turn a task card pink (briefing-board/operations.js): finished and Hang Up cards are never overdue.
      var closed=!!c && (c.col==='done' || c.col==='hangups' || c.archived || c.trashedAt);
      var due=(c && c.routine) ? c.due : dated('due'), start=dated('start');
      var o=options(), uses=function(k){ return !o || o.isOn(cardId,k); };
      if(!closed && uses('due') && passed(due)) warn.push('OVERDUE: due '+FGDates.show(due));
      if(c && !closed && !c.routine && uses('start') && typeof _bbIsDoCol==='function' && _bbIsDoCol(c.col) && passed(start)) warn.push('START DATE PASSED: '+FGDates.show(start));
      // Said once the person has left the field, not while they are still typing.
      KEYS.forEach(function(k){
        var f=field(k);
        if(f && f!==document.activeElement && typed(k) && !_bbParseDue(dated(k))) warn.push('CAN’T READ THE DATE: '+typed(k));
      });
      late.textContent=warn.join(' · ');
      var face=c ? document.querySelector('#bb-detail-overlay .bb-overlay-card') : null;
      if(face) face.classList.toggle('bb-overdue-active', warn.length>0);
    }
    function paint(){
      var pop=more.closest('.fg-opt-popup');
      Object.keys(checks).forEach(function(key){ checks[key].box.checked=checked(key); checks[key].box.disabled=!!saving; });
      if(pop){ pop.classList.toggle('fg-dates-notimes', !checked('times')); pop.classList.toggle('fg-dates-nopicker', !checked('picker')); }
      KEYS.forEach(function(k){ var f=field(k); if(f) f.dataset.fgNoPicker=checked('picker') ? '' : '1'; });
      launchers.dates.box.checked=live() && KEYS.some(checked);
      launchers.times.box.checked=live() && checked('times');
      launchers.calendar.box.checked=live() && (checked('picker') || checked('calendar'));
      calSlot.style.display=(KEYS.some(checked) && checked('calendar')) ? '' : 'none';
      var sample=FGDates.numberSample(); numbers.textContent=sample.typed+' shows as '+sample.shown+'.';
      paintPicks(); paintLines();
    }
    function isDateField(t){ return KEYS.some(function(k){ return t===field(k) || t===field(k+'-time'); }); }
    // A date typed or picked here counts as using it: the date is checked, and Dates is on.
    function dateChanged(e){
      var used=null;
      KEYS.forEach(function(k){
        var f=field(k); if(!f || (e.target!==f && e.target!==field(k+'-time'))) return;
        var box=field('add-'+k), has=!!(typed(k) || typed(k+'-time'));
        if(has && (!checked(k) || !live())) used=k;
        if(box && box.checked!==has){ box.checked=has; box.dispatchEvent(new Event('change',{bubbles:true})); }
      });
      showFields();
      // After the card has taken the new value: the warning line, and the green check on the card's OPTIONS list.
      setTimeout(function(){ if(used) save(used, true); paintLines(); if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync(); },0);
    }
    function showFields(){ datesRow.bodies.forEach(function(id){ var b=document.getElementById(id); if(b) b.style.display=''; }); }
    // Runs each time the popup opens.
    function opened(){
      var pop=more.closest('.fg-opt-popup');
      hadTime=KEYS.some(function(k){ return !!typed(k+'-time'); });
      if(pop){
        // Before the card takes a new date: Dates seen only in the Gear or on the back keeps it off the front.
        pop.addEventListener('change', function(e){ if(isDateField(e.target) && live() && window.FGFeatureView) FGFeatureView.ensure('dates'); }, true);
        pop.addEventListener('change', function(e){ if(!more.contains(e.target)) dateChanged(e); });
        pop.addEventListener('input', paintLines);
      }
      ['fg-features-changed','fg-date-style-changed'].forEach(function(name){
        document.addEventListener(name, function onChange(){
          if(!more.isConnected){ document.removeEventListener(name, onChange); return; }
          // After the fields have taken the new format.
          setTimeout(paint,0);
        });
      });
      showFields();
      // The dates join what is said about them, above the divider. Closing the popup puts them back on the card.
      datesRow.bodies.forEach(function(id){ var b=document.getElementById(id); if(b) top.insertBefore(b, note); });
      paint();
    }

    var inside=KEYS.map(function(k){ return { node:checks[k].row, into:document.getElementById(P+'-'+k+'-body') }; }).filter(function(x){ return x.into; });
    if(calendar) inside.push({ node:calendar, into:calSlot });
    return Object.assign({}, datesRow, { after:[top, more], inside:inside, onOpen:opened });
  }

  window.FGDatesPopup={ row:row };
})();
