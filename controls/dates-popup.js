/* DATES POPUP -- what the Dates feature's popup holds, the same on every card back (Nov 27 2026; VISION: WEBSITE > FEATURES > Dates).

   WHAT YOU SEE
   - Start Date and Due Date, one row each: check, date, time, calendar icon. A person may want a Due Date and no Start Date.
   - Each date is typed in three boxes, month, day and year in the person's order; today shows faintly until one is entered (date-parts.js).
   - A dashed (+) under Due Date adds a custom date with its own name (custom-dates.js).
   - Every date has its time box. A time is optional: left blank, the date has none. No time on the format row hides the boxes.
   - A click on a time that is filled in flips the clock between 12 and 24 hours, with no words on screen; a double-click edits it (Dec 15 2026, Larry).
   - Completed and Hang Up since: dates a task card records by itself, shown while they apply.
   - A red line when a checked date has passed (a late task card also turns pink), whether or not the dates are on the card front.
   - THE LIGHT BULB beside the magnifying glass opens DATE FORMAT, a page over the popup (Dec 5 2026, Larry: "Rearranging a format is kind of an idea,
     a tip. Otherwise, leave it in our default format."): the same row as Settings > SYSTEMS > TIME (controls/time-popups.js). Week start,
     Add to Calendar and Create New E-Calendar are at the little calendar's foot. A routine card has no calendar icon here, so Add to Calendar
     sits with its note.
   - The choices are never faded (Nov 28 2026, Larry: "Not faded. Always active choices."). Making one, or typing a date, switches Dates on (BACK);
     a format choice is the person's own and switches nothing. Where the dates are seen is the VIEW at the foot (feature-view.js).
     Moving a card to DOING still records its start. A date that cannot be read is called out in red.
   The popup shell, and the popups laid over it, are the ones every feature uses (card-back-fixed-rows.js, feature-place.js). The date fields
   themselves are the card's own (card-schedule.js), borrowed while the popup is open, so saving is unchanged.

   HOW IT IS SAVED: the two checks are option words on the card (card-options-list.js: start, due), so like every feature
   a choice holds for the card and the cards beneath it. Switching Dates off keeps the checks (off-dates). The format choices are controls/time-choices.js.
   Public surface: window.FGDatesPopup  .row(instance, datesRow, cardId) */
(function(){
  var KEYS=['start','due'];

  function injectStyle(){
    if(document.getElementById('fg-dates-popup-style')) return;
    var st=document.createElement('style'); st.id='fg-dates-popup-style';
    st.textContent=''
      +'.fg-opt-popup.fg-opt-dates{padding-bottom:3px}'
      // The dates sit in the middle, between the ID BAND and the VIEW divider.
      +'.fg-opt-popup.fg-opt-dates>.fg-gh-ph{margin-bottom:0}'
      +'.fg-opt-popup.fg-opt-dates>.fg-view{margin-top:0}'
      +'.fg-opt-dates>.fg-opt-pop-body{display:flex;flex-direction:column}'
      +'.fg-dates-top{flex:1 0 0;min-height:max-content;display:flex;flex-direction:column;justify-content:center;gap:2px}'
      // The FORMAT bulb sits beside the magnifying glass, or in its place on a popup without one.
      +'button.fg-format-bulb{position:absolute;left:3px;bottom:2px;z-index:2;width:20px;height:20px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;font-size:13px;line-height:20px}'
      +'.fg-has-glass>button.fg-format-bulb{left:25px}'
      +'.fg-opt-popup.fg-opt-dates>.fg-view{padding-left:18px}'
      +'.fg-opt-popup.fg-opt-dates.fg-has-glass>.fg-view{padding-left:40px}'
      // A warning line tightens the rows.
      +'.fg-dates-top:has(.fg-dates-late:not(:empty)){gap:0}'
      +'.fg-opt-dates .fg-dates-top:has(.fg-dates-late:not(:empty)) .bb-date-row :is(input[type=text],.bb-icon-btn){height:17px}'
      +'.fg-opt-dates .bb-field{margin:0;max-width:none}'
      // One date per line: its check and name, then the date, time and calendar picker.
      +'.fg-opt-dates .fg-opt-pop-body .bb-addition-body{display:flex;align-items:center;gap:6px;margin:0}'
      +'.fg-opt-dates .fg-back-opt-title{display:none}'   // the check carries the date's name here
      +'.fg-opt-dates .bb-addition-body>.fg-pop-check{flex:0 0 80px;white-space:nowrap}'
      +'.fg-opt-dates .fg-pop-check{margin:0;min-height:17px;gap:4px;font-size:calc(10.5px * var(--fg-text-scale,1));font-weight:700}'
      +'.fg-opt-dates .bb-date-row{flex:1 1 auto;min-width:0;gap:4px;margin:0}'
      +'.fg-opt-dates .bb-date-row input[type=text]{box-sizing:border-box;height:19px;min-width:0;padding-top:0;padding-bottom:0}'
      +'.fg-opt-dates .bb-date-row .bb-icon-btn{height:19px;min-height:0}'
      // Each date sits right after its title, and the time keeps its place beside it (Dec 5 2026, Larry: "Move actual dates closer to titles.
      // Leave space for TIME if formatted"). With No time the place stays empty, so nothing shifts.
      +'.fg-opt-dates .fg-date-parts3{flex:0 0 auto;justify-content:flex-start;min-width:calc(104px * var(--fg-text-scale,1))}'
      +'.fg-opt-dates .bb-date-row input.bb-date-time[type=text]{flex:0 0 calc(58px * var(--fg-text-scale,1));width:calc(58px * var(--fg-text-scale,1))}'
      +'.fg-opt-dates .bb-date-row input.bb-date-time.fg-time-off[type=text]{display:block!important;visibility:hidden}'
      +'.fg-dates-note{font-size:calc(10.5px * var(--fg-text-scale,1));line-height:1.15;text-align:center}'
      +'.fg-dates-late{font-size:calc(10.5px * var(--fg-text-scale,1));line-height:1.15;font-weight:700;text-align:center;color:#c2255c}'
      +'.fg-dates-note:empty,.fg-dates-late:empty{display:none}';
    document.head.appendChild(st);
  }

  function row(inst, datesRow, cardId){
    injectStyle();
    var task=String(datesRow.bodies[0]||'').indexOf('bb-d-')===0, P=task ? 'bb-d' : 'idc';
    function options(){ return window.FGCardOptions || null; }
    function card(){ return (task && window.T2TBriefingBoard) ? T2TBriefingBoard.findCard(cardId) : null; }
    function field(name){ return document.getElementById(P+'-'+name); }
    function typed(name){ var f=field(name); return f ? String(f.value||'').trim() : ''; }
    function dated(name){ return FGDates.get(field(name)); }
    function div(cls){ var d=document.createElement('div'); d.className=cls; return d; }

    // The dates (moved in as the popup opens) and what is said about them.
    var top=div('fg-dates-top'), note=div('fg-dates-note'), late=div('fg-dates-late');
    top.appendChild(note); top.appendChild(late);

    // THE CHECKS. checks[key] = {row, box}, each riding on its own date's row.
    var checks={
      start:FGPopupParts.check('Start Date', 'Checked: this card uses a Start Date'),
      due:FGPopupParts.check('Due Date', 'Checked: this card uses a Due Date')
    };

    var routineAdd=null;

    // DATE FORMAT: how this person's dates and times read, on a page over the popup.
    function openFormat(pop){
      if(!window.FGPopupAbout || (pop.__fgSteps && pop.__fgSteps.length)) return;
      var format=FGTimePopups.row(cardId);
      FGPopupAbout.page(pop, 'Feature', 'Date Format', function(body){
        if(window.FGLockRules && FGLockRules.holds(cardId,'s')) format.inert=true;
        body.appendChild(format); format.fgPaint();
      });
    }
    function bulb(pop){
      var b=document.createElement('button'); b.type='button'; b.className='fg-format-bulb'; b.textContent='💡';
      b.title='Tip: rearrange the date format'; b.setAttribute('aria-label', b.title);
      b.addEventListener('click', function(e){ e.stopPropagation(); openFormat(pop); });
      pop.appendChild(b);
    }

    var saving=null;   // saving = {key, want} while a check is on its way to the database
    // Dates is working on this card (seen in the Gear at least).
    function live(){ var o=options(); return !o || o.isOn(cardId,'dates'); }
    // What is chosen, whether or not Dates is on.
    function checked(key){
      if(saving && saving.key===key) return saving.want;
      var o=options(); if(!o) return true;
      return o.chosen(cardId,key);
    }

    async function save(key, want){
      var o=options(); if(!o || saving) return paint();
      var wasOff=!live();
      saving={ key:key, want:want }; paint();
      try{
        if(!want && !o.chosen(cardId, KEYS[1-KEYS.indexOf(key)])) await o.rest(cardId,key);   // no date left checked: Dates is off on this card and beneath
        else{
          await o.set(cardId,key,want);
          // A choice switches Dates on in the Gear; it never lowers a higher view.
          if(window.FGFeatureView) await (wasOff ? FGFeatureView.setLevel('dates', 2, {here:true}) : FGFeatureView.ensure('dates'));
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
      // A routine card shows no date fields, so no little calendar: Add to Calendar is offered here instead.
      var body=field('due-body'), real=field('calendar'), routine=!!(body && body.classList.contains('fg-routine-off'));
      if(routine && real && !routineAdd){ routineAdd=FGTimePopups.addButton(real); routineAdd.style.alignSelf='center'; top.insertBefore(routineAdd, late); }
      if(routineAdd) routineAdd.hidden=!routine;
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
      Object.keys(checks).forEach(function(key){ checks[key].box.checked=checked(key); checks[key].box.disabled=!!saving; });
      paintLines();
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
    // A click on a time that is filled in flips the clock between 12 and 24 hours, with no words on screen (Dec 15 2026, Larry: "On Time field with
    // no instructions. Click to change view from 12 to 24 hr view"). A double-click, or arriving by keyboard, edits the time; an empty box types as usual.
    function clockTap(pop){
      var wait=null;
      function filled(t){ return !!t && t.tagName==='INPUT' && t.classList.contains('bb-date-time') && !!t.value.trim() && t!==document.activeElement; }
      pop.addEventListener('mouseover', function(e){ e.target.style.cursor=filled(e.target) ? 'pointer' : ''; });
      pop.addEventListener('mousedown', function(e){ if(filled(e.target)) e.preventDefault(); }, true);   // a click flips the clock; it does not start typing
      pop.addEventListener('click', function(e){
        if(!filled(e.target) || !window.FGTime || !window.FGDates) return;
        clearTimeout(wait);
        wait=setTimeout(function(){   // after the double-click window, so editing never flips it twice
          var s=FGDates.style(cardId);
          FGTime.set(cardId, { clock:s.clock==='12' ? '24' : '12' });
        }, 250);
      });
      pop.addEventListener('dblclick', function(e){
        if(!e.target.classList || !e.target.classList.contains('bb-date-time')) return;
        clearTimeout(wait); e.target.focus(); e.target.select();
      });
    }
    function showFields(){ datesRow.bodies.forEach(function(id){ var b=document.getElementById(id); if(b) b.style.display=''; }); }
    // Runs each time the popup opens.
    function opened(){
      var pop=top.closest('.fg-opt-popup');
      if(pop){
        // Before the card takes a new date: Dates seen only in the Gear or on the back keeps it off the front.
        pop.addEventListener('change', function(e){ if(isDateField(e.target) && live() && window.FGFeatureView) FGFeatureView.ensure('dates'); }, true);
        pop.addEventListener('change', dateChanged);
        pop.addEventListener('input', paintLines);
        bulb(pop);
        clockTap(pop);
      }
      ['fg-features-changed','fg-date-style-changed'].forEach(function(name){
        document.addEventListener(name, function onChange(){
          if(!top.isConnected){ document.removeEventListener(name, onChange); return; }
          // After the fields have taken the new format.
          setTimeout(paint,0);
        });
      });
      showFields();
      // The dates join what is said about them. Closing the popup puts them back on the card. The custom dates follow Due Date.
      var custom=window.FGCustomDates ? FGCustomDates.block(cardId, P, function(){
        if(window.FGFeatureView) FGFeatureView.ensure('dates');
      }) : null;
      if(custom) top.insertBefore(custom, note);
      datesRow.bodies.forEach(function(id){ var b=document.getElementById(id); if(b) top.insertBefore(b, custom||note); });
      paint();
    }

    var inside=KEYS.map(function(k){ return { node:checks[k].row, into:document.getElementById(P+'-'+k+'-body') }; }).filter(function(x){ return x.into; });
    return Object.assign({}, datesRow, { after:[top], inside:inside, onOpen:opened });
  }

  window.FGDatesPopup={ row:row };
})();
