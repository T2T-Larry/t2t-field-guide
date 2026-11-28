/* DATES POPUP -- what the Dates feature's popup holds, the same on every card back (Nov 27 2026; VISION: WEBSITE > FEATURES > Dates).

   WHAT YOU SEE
   - Start Date and Due Date, one line each, each with its own check: a person may want a Due Date and no Start Date (Nov 28 2026). An unchecked
     line is faded; it leaves the card front and gives no late warning. Moving a card to DOING still records its start.
   - Completed and Hang Up since: dates a task card records by itself, shown while they apply.
   - A red line when a checked date has passed (a late task card also turns pink), whether or not the dates are visible.
   - Visible: a green check shows the dates on the card front. No check keeps them backstage: still saved, still on the back.
   - Times: checked adds the time fields. Unchecked until someone wants them, or the card already holds a time.
   - Add to Calendar: checked adds the calendar button. Unchecked until someone wants it.
   The popup shell and its "View as Card Option" foot are the ones every feature uses (card-back-fixed-rows.js, feature-place.js). The date fields
   themselves are the card's own (card-schedule.js), borrowed while the popup is open, so saving is unchanged.

   HOW IT IS SAVED: the four checks are option words on the card (card-options-list.js: start, due, times, calendar), so like every feature a choice
   holds for the card and the cards beneath it. Visible is the front_hidden words 'start' and 'due' (both listed = backstage).
   Public surface: window.FGDatesPopup  .row(instance, datesRow, calendarButton, cardId) */
(function(){
  var KEYS=['start','due'];

  function injectStyle(){
    if(document.getElementById('fg-dates-popup-style')) return;
    var st=document.createElement('style'); st.id='fg-dates-popup-style';
    st.textContent=''
      +'.fg-opt-popup.fg-opt-dates{padding-bottom:4px}'
      +'.fg-opt-dates .bb-field{margin:0;max-width:none}'
      // One date per line: its check and name, then the date, time and calendar picker.
      +'.fg-opt-dates .fg-opt-pop-body .bb-addition-body{display:flex;align-items:center;gap:6px;margin:0 0 2px}'
      +'.fg-opt-dates .fg-back-opt-title{display:none}'   // the check carries the date's name here, and one Visible check replaces the eyes
      +'.fg-opt-dates .bb-addition-body>.fg-pop-check{flex:0 0 84px;white-space:nowrap}'
      +'.fg-opt-dates .fg-pop-check{margin:0;min-height:22px;gap:4px;font-size:calc(10.5px * var(--fg-text-scale,1));font-weight:700}'
      +'.fg-opt-dates .bb-date-row{flex:1 1 auto;min-width:0;gap:4px;margin:0}'
      +'.fg-opt-dates .bb-date-row input[type=text]{min-width:0;padding-top:0;padding-bottom:0}'
      +'.fg-opt-dates .bb-date-row .bb-icon-btn{height:22px;min-height:0}'
      +'.fg-opt-popup .fg-date-off .bb-date-row{opacity:.4;pointer-events:none}'
      +'.fg-opt-dates.fg-dates-notimes .bb-date-time{display:none}'
      +'.fg-dates-note{font-size:calc(10.5px * var(--fg-text-scale,1));line-height:1.35;text-align:center}'
      +'.fg-dates-late{font-size:calc(10.5px * var(--fg-text-scale,1));line-height:1.35;font-weight:700;text-align:center;color:#c2255c}'
      +'.fg-dates-note:empty,.fg-dates-late:empty{display:none}'
      +'.fg-dates-bottom{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:0 16px}'
      +'.fg-dates-bottom input:disabled+span{opacity:.45}'
      +'.fg-dates-cal{display:flex;align-items:center;gap:6px}'
      +'.fg-dates-cal .bb-icon-btn{flex:0 0 auto;min-width:30px;height:20px;padding-top:0;padding-bottom:0;margin:0}';
    document.head.appendChild(st);
  }

  function row(inst, datesRow, calendar, cardId){
    injectStyle();
    var task=String(datesRow.bodies[0]||'').indexOf('bb-d-')===0, P=task ? 'bb-d' : 'idc';
    function options(){ return window.FGCardOptions || null; }
    function card(){ return (task && typeof _bbFindCardAnywhere==='function') ? _bbFindCardAnywhere(cardId) : null; }
    function field(name){ return document.getElementById(P+'-'+name); }
    function typed(name){ var f=field(name); return f ? String(f.value||'').trim() : ''; }
    function div(cls){ var d=document.createElement('div'); d.className=cls; return d; }

    var more=div('fg-dates-more'), note=div('fg-dates-note'), late=div('fg-dates-late'), bottom=div('fg-dates-bottom');
    more.appendChild(note); more.appendChild(late); more.appendChild(bottom);

    // THE CHECKS. checks[key] = {row, box}; start and due ride on their own date's line, the rest sit along the bottom.
    var checks={
      start:FGPopupParts.check('Start Date', 'Checked: this card uses a Start Date'),
      due:FGPopupParts.check('Due Date', 'Checked: this card uses a Due Date'),
      visible:FGPopupParts.check('Visible', 'Checked: the dates show on the card. Unchecked: they are kept backstage'),
      times:FGPopupParts.check('Times', 'Checked: a time can be added to each date'),
      calendar:FGPopupParts.check('Add to Calendar', 'Checked: shows the button that sends these dates to a calendar')
    };
    bottom.appendChild(checks.visible.row); bottom.appendChild(checks.times.row);
    var calBox=null;
    if(calendar){ calBox=div('fg-dates-cal'); calBox.appendChild(checks.calendar.row); bottom.appendChild(calBox); }
    var calSlot=div('fg-dates-cal'); if(calBox) calBox.appendChild(calSlot);

    var hadTime=false, saving=null;   // saving = {key, want} while a check is on its way to the database
    function checked(key){
      if(saving && saving.key===key) return saving.want;
      var o=options(); if(!o) return true;
      if(key==='times') return o.isOn(cardId,key) || (hadTime && !o.isOff(cardId,key));   // a time already on the card keeps its field
      return o.isOn(cardId,key);
    }
    function anyDate(){ return KEYS.some(checked); }

    async function save(key, want, wasOnCard){
      var o=options(); if(!o || saving) return paint();
      var other=KEYS.indexOf(key)>=0 ? KEYS[1-KEYS.indexOf(key)] : null, alone=!!other && !o.isOn(cardId,other);
      saving={ key:key, want:want }; paint();
      try{
        if(alone && !want) await o.rest(cardId,key);                          // no date left checked: Dates is off on this card only
        else if(alone && !wasOnCard) await o.activate(cardId,key);            // first check switches the feature on
        else await o.set(cardId,key,want);
      }catch(err){ alert('Could not save it: '+err.message); }
      saving=null; paint();
    }
    var onCard=false;   // Dates was listed on the card back when this popup opened
    ['start','due','times','calendar'].forEach(function(key){
      checks[key].box.addEventListener('change', function(){ save(key, checks[key].box.checked, onCard); });
    });
    // VISIBLE: one check for the card front.
    function hidden(){ return (inst.cfg.getHidden()||[]).slice(); }
    checks.visible.box.addEventListener('change', function(){
      var next=hidden().filter(function(w){ return KEYS.indexOf(w)<0; });
      if(!checks.visible.box.checked) next=next.concat(KEYS);
      inst.cfg.setHidden(next);
    });

    // The recorded dates and the overdue line.
    function passed(text){ var d=_bbParseDue(text); return !!d && _bbDaysUntil(d)<0; }
    function paintLines(){
      var c=card(), said=[], warn=[];
      if(c && c.routine) said.push('Routine sets the due date'+(c.due ? ': '+c.due : ''));
      if(c && c.col==='done' && c.completedDate) said.push('Completed: '+c.completedDate);
      if(c && c.col==='hangups' && c.hangupSince) said.push('Hang Up since: '+c.hangupSince);
      note.textContent=said.join(' · ');
      // The same rules that turn a task card pink (briefing-board/operations.js): finished and Hang Up cards are never overdue.
      var closed=!!c && (c.col==='done' || c.col==='hangups' || c.archived || c.trashedAt);
      var due=(c && c.routine) ? c.due : typed('due'), start=typed('start');
      if(!closed && checked('due') && passed(due)) warn.push('OVERDUE: due '+due);
      if(c && !closed && !c.routine && checked('start') && typeof _bbIsDoCol==='function' && _bbIsDoCol(c.col) && passed(start)) warn.push('START DATE PASSED: '+start);
      late.textContent=warn.join(' · ');
      var face=c ? document.querySelector('#bb-detail-overlay .bb-overlay-card') : null;
      if(face) face.classList.toggle('bb-overdue-active', warn.length>0);
    }
    function paint(){
      var any=anyDate(), h=hidden(), pop=more.closest('.fg-opt-popup');
      KEYS.concat(['times','calendar']).forEach(function(key){ checks[key].box.checked=checked(key); });
      checks.visible.box.checked=any && KEYS.some(function(k){ return checked(k) && h.indexOf(k)<0; });
      KEYS.forEach(function(k){ var b=field(k+'-body'); if(b) b.classList.toggle('fg-date-off', !checked(k)); });
      if(pop) pop.classList.toggle('fg-dates-notimes', !checked('times'));
      calSlot.style.display=(any && checked('calendar')) ? '' : 'none';
      Object.keys(checks).forEach(function(key){ checks[key].box.disabled=!!saving || (KEYS.indexOf(key)<0 && !any); });
      paintLines();
    }
    // A date typed or picked here counts as using it: the date is checked, and the card's OPTIONS list shows it in use.
    function dateChanged(e){
      var used=null;
      KEYS.forEach(function(k){
        var f=field(k); if(!f || (e.target!==f && e.target!==field(k+'-time'))) return;
        var box=field('add-'+k), has=!!(typed(k) || typed(k+'-time'));
        if(has && !checked(k)) used=k;
        if(box && box.checked!==has){ box.checked=has; box.dispatchEvent(new Event('change',{bubbles:true})); }
      });
      showFields();
      // After the card has taken the new value: the warning line, and the green check on the card's OPTIONS list.
      setTimeout(function(){ if(used) save(used, true, onCard); paintLines(); if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync(); },0);
    }
    function showFields(){ datesRow.bodies.forEach(function(id){ var b=document.getElementById(id); if(b) b.style.display=''; }); }
    // Runs each time the popup opens.
    function opened(){
      var pop=more.closest('.fg-opt-popup'), o=options();
      hadTime=KEYS.some(function(k){ return !!typed(k+'-time'); });
      onCard=!!o && o.isOn(cardId,'dates') && o.placeOf(cardId,'dates')==='option';
      if(pop){ pop.addEventListener('change', function(e){ if(!more.contains(e.target)) dateChanged(e); }); pop.addEventListener('input', paintLines); }
      document.addEventListener('fg-features-changed', function onChange(){
        if(!more.isConnected){ document.removeEventListener('fg-features-changed', onChange); return; }
        paint();
      });
      showFields(); paint();
    }

    var inside=KEYS.map(function(k){ return { node:checks[k].row, into:document.getElementById(P+'-'+k+'-body') }; }).filter(function(x){ return x.into; });
    if(calBox) inside.push({ node:calendar, into:calSlot });
    return Object.assign({}, datesRow, { noBar:true, after:[more], inside:inside, onOpen:opened });
  }

  window.FGDatesPopup={ row:row };
})();
