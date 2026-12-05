/* DATE PARTS -- the date entry field in three boxes (Dec 5 2026, Larry: "Date entry field is in 3 parts. Typing in date jumps cursor to month and
   then year, if that is the current order. Default today's date is viewed faintly to suggest the current format.").

   WHAT YOU SEE
   - Month, day and year boxes in the person's order, written the way their format says (controls/date-format.js).
   - An empty field shows today faintly. Faint is a suggestion only: nothing is saved until a date is typed or picked.
   - Typing moves on by itself once a part is complete; / . - or space moves on too, Backspace in an empty box moves back.
   - A month and day with no year means the coming one. A date that does not exist is outlined in red and not saved.

   HOW IT WORKS (one code): the card's own date field stays, out of sight, and keeps holding the date as before, so saving, the calendar and the
   warnings are unchanged. These boxes read it and write it.
   Public surface: window.FGDateParts  .attach(input) .flush(input) */
(function(){
  var ORDER={ md:'mdy', dm:'dmy', ymd:'ymd', myd:'myd', dym:'dym', ydm:'ydm' };
  function two(n){ return (n<10 ? '0' : '')+n; }
  function injectStyle(){
    if(document.getElementById('fg-date-parts-style')) return;
    var st=document.createElement('style'); st.id='fg-date-parts-style';
    st.textContent=''
      +'input.fg-date-source{display:none!important}'
      +'.fg-date-parts3{display:flex;flex:1 1 auto;min-width:0;align-items:center;justify-content:center;gap:3px}'
      +'.fg-date-parts3 input.fg-dp3[type=text]{box-sizing:content-box!important;flex:0 1 auto!important;height:17px!important;min-width:0!important;margin:0!important;padding:0 3px!important;border:1px solid var(--bb-accent,#8a7a4a)!important;border-radius:4px!important;background:#fff;color:#2b2b2b;font-family:inherit;font-size:calc(11px * var(--fg-text-scale,1))!important;line-height:17px;text-align:center}'
      +'.fg-date-parts3 input.fg-dp3::placeholder{color:#2b2b2b;opacity:.35}'
      +'.fg-date-parts3.fg-bad input.fg-dp3[type=text]{border-color:#c2255c!important;color:#c2255c}'
      +'.fg-dp3-mark{font-size:calc(11px * var(--fg-text-scale,1));opacity:.6}';
    document.head.appendChild(st);
  }
  function monthName(x, long){ return new Intl.DateTimeFormat(navigator.language||'en-US', { month:long ? 'long' : 'short' }).format(x); }
  // The three parts of a date as this person reads them.
  function words(x, st){
    var order=ORDER[st.order], front=order.charAt(0)==='y', numbers=st.style==='numbers';
    return {
      m:numbers ? (front ? two(x.getMonth()+1) : String(x.getMonth()+1)) : monthName(x, st.style==='long'),
      d:(st.day==='dd' || (front && numbers)) ? two(x.getDate()) : String(x.getDate()),
      y:(st.year==='2' && !front) ? two(x.getFullYear()%100) : String(x.getFullYear())
    };
  }

  function attach(input){
    if(!input) return null;
    if(input.__parts) return input.__parts.wrap;
    injectStyle();
    var wrap=document.createElement('span'); wrap.className='fg-date-parts3'; wrap.setAttribute('role','group');
    var label=input.getAttribute('aria-label')||'Date'; wrap.setAttribute('aria-label', label);
    var boxes={}, marks=[document.createElement('span'), document.createElement('span')], dirty=false, order='mdy';
    marks.forEach(function(m){ m.className='fg-dp3-mark'; });
    function style(){ return FGDates.style(input.dataset.fgCard); }
    function list(){ return order.split('').map(function(k){ return boxes[k]; }); }
    function size(b){ b.style.width=Math.max((b.value||b.placeholder).length, 2)+0.5+'ch'; }
    ['m','d','y'].forEach(function(k){
      var b=document.createElement('input'); b.type='text'; b.className='fg-dp3'; b.dataset.part=k; b.autocomplete='off';
      b.setAttribute('inputmode','numeric'); b.maxLength=k==='m' ? 12 : k==='d' ? 2 : 4;
      b.setAttribute('aria-label', label+' '+(k==='m' ? 'month' : k==='d' ? 'day' : 'year'));
      boxes[k]=b;
    });
    function paint(){
      var st=style(), value=FGDates.get(input), x=value ? FGDates.parts(value) : null, now=words(new Date(), st);
      order=ORDER[st.order];
      var shown=x ? words(x, st) : { m:'', d:'', y:'' };
      ['m','d','y'].forEach(function(k){ var b=boxes[k]; b.placeholder=now[k]; b.value=shown[k]; size(b); });
      var wanted=[];
      order.split('').forEach(function(k,i){
        if(i && st.style==='numbers'){ marks[i-1].textContent=st.sep; wanted.push(marks[i-1]); }
        wanted.push(boxes[k]);
      });
      if(wanted.length!==wrap.children.length || wanted.some(function(n,i){ return wrap.children[i]!==n; })){
        wrap.textContent=''; wanted.forEach(function(n){ wrap.appendChild(n); });
      }
      wrap.classList.remove('fg-bad'); wrap.title=''; dirty=false;
    }
    // What the boxes say: '' when empty, "M/D/YYYY" when it is a date, null while incomplete or impossible.
    function reading(){
      var m=boxes.m.value.trim(), d=boxes.d.value.trim(), y=boxes.y.value.trim();
      if(!m && !d && !y) return { value:'' };
      if(!m || !d) return { value:null, short:true };
      if(!/^\d+$/.test(m)){
        var named=FGDates.parts(FGDates.typed(m+' 15 2000', input.dataset.fgCard));
        m=named ? String(named.getMonth()+1) : '';
      }
      if(y.length===2) y='20'+y;
      if(!/^\d{1,2}$/.test(m) || !/^\d{1,2}$/.test(d) || (y && !/^\d{4}$/.test(y))) return { value:null };
      var x=FGDates.parts(m+'/'+d+(y ? '/'+y : ''));
      return { value:x ? (x.getMonth()+1)+'/'+x.getDate()+'/'+x.getFullYear() : null };
    }
    // Puts what the boxes say into the card's field. leaving = the person is done with the date.
    function commit(leaving, quiet){
      if(!dirty) return;
      var r=reading();
      if(r.value===null){
        if(!leaving) return;
        if(r.short){ if(FGDates.get(input)) paint(); return; }   // half a date over a saved one: the saved one stays
        wrap.classList.add('fg-bad'); wrap.title='Not a real date, so it is not saved';
        return;
      }
      var before=FGDates.get(input);
      FGDates.put(input, r.value);   // repaints the boxes
      if(!quiet && r.value!==before) input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    function go(from, by){
      var all=list(), next=all[all.indexOf(from)+by];
      if(next) next.focus();
      return !!next;
    }
    // Is this part complete, so the cursor can move on?
    function complete(b){
      var v=b.value;
      if(!/^\d+$/.test(v)) return false;
      if(b===boxes.m) return v.length>=2 || +v>1;
      if(b===boxes.d) return v.length>=2 || +v>3;
      var short=style().year==='2' && order.charAt(0)!=='y';
      return v.length>=4 || (short && v.length===2 && v!=='20');
    }
    ['m','d','y'].forEach(function(k){
      var b=boxes[k];
      b.addEventListener('focus', function(){ b.select(); });
      b.addEventListener('mouseup', function(e){ e.preventDefault(); });
      b.addEventListener('input', function(e){
        e.stopPropagation(); dirty=true; wrap.classList.remove('fg-bad'); wrap.title='';
        var clean=k==='m' ? b.value.replace(/[^\p{L}\p{M}\d]/gu,'') : b.value.replace(/\D/g,'');
        if(clean!==b.value) b.value=clean;
        size(b);
        if(complete(b) && !go(b, 1)) commit(false);
      });
      b.addEventListener('change', function(e){ e.stopPropagation(); });
      b.addEventListener('keydown', function(e){
        if(e.key==='/' || e.key==='.' || e.key==='-' || e.key===' '){ e.preventDefault(); if(b.value) go(b, 1); }
        else if(e.key==='Backspace' && !b.value){ e.preventDefault(); go(b, -1); }
        else if(e.key==='ArrowLeft' && b.selectionStart===0 && b.selectionEnd===0){ e.preventDefault(); go(b, -1); }
        else if(e.key==='ArrowRight' && b.selectionStart===b.value.length){ e.preventDefault(); go(b, 1); }
        else if(e.key==='Enter'){ e.preventDefault(); commit(true); }
      });
      // A whole date pasted into any box fills all three.
      b.addEventListener('paste', function(e){
        var text=((e.clipboardData && e.clipboardData.getData('text'))||'').trim(), value=FGDates.typed(text, input.dataset.fgCard);
        if(!value || b.disabled || b.readOnly) return;
        e.preventDefault();
        FGDates.put(input, value); input.dispatchEvent(new Event('change',{bubbles:true}));
      });
    });
    wrap.addEventListener('focusout', function(e){ if(!e.relatedTarget || !wrap.contains(e.relatedTarget)) commit(true); });
    // The boxes follow the field: switched off while a card loads or is locked, redrawn when its date or format changes.
    function mirror(){ ['m','d','y'].forEach(function(k){ boxes[k].disabled=input.disabled; boxes[k].readOnly=input.readOnly; }); }
    new MutationObserver(mirror).observe(input, { attributes:true, attributeFilter:['disabled','readonly'] });
    input.addEventListener('fg-date-put', paint);
    input.classList.add('fg-date-source'); input.tabIndex=-1;
    input.parentNode.insertBefore(wrap, input);
    input.__parts={ wrap:wrap, flush:function(){ if(dirty && reading().value!==null) commit(true, true); } };
    paint(); mirror();
    return wrap;
  }
  // Before the card is read and saved: take a finished date that is still being typed.
  function flush(input){ if(input && input.__parts) input.__parts.flush(); }

  window.FGDateParts={ attach:attach, flush:flush };
})();
