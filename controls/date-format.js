/* DATE FORMAT -- the one place a date or a time is shown to a person and the one place a typed one is read (Nov 28 2026; VISION: WEBSITE > FEATURES > Dates).

   WHAT YOU SEE
   - Every person picks a DAY format (Nov 28 or 28 Nov) and a YEAR format (None, 2026 or 26) in Dates > Date Format, and a clock
     (6:00 PM or 18:00) in Dates > Times. The choices are theirs on every card.
   - None hides only the current year: a date in any other year still shows its year, so it cannot be mistaken for this year.
   - Until they pick, the day order and the clock follow the language set on their device and the year is None.
   - A time is read from 6pm, 6:30 p.m., 18:00 or 1800. Anything else (EOD, a bare 6 that could be morning or evening) stays as typed.
   - Month names follow the device's language. A language that writes the year first (Japanese and others) keeps its own order.
   - Typing is forgiving: 11/28, 11/28/26, 2026-11-28, Nov 28, 28 Nov 26, 28NOV26 and month names in the person's language all work.
     Numbers such as 11/12 are read in the person's day order. Date Format says so; an empty date field just reads Date.

   HOW IT IS SAVED: the database keeps the whole date, the same for everyone. Inside the page a date is the text "M/D/YYYY" (always month first);
   only what is on screen changes with the choice. A time typed since Nov 28 2026 is saved as "HH:MM" on the 24-hour clock; older ones stay as typed.
   The choice itself is profiles.date_style: {"order":"md"|"dm","year":"none"|"4"|"2","clock":"12"|"24"}.

   Public surface: window.FGDates  .show(date) .write(element,date) .typed(text) .put(field,date) .get(field) .parts(date) .style() .setStyle(change) .ownOrder()
     .daySample(order) .placeholder() .numberSample() .monthTitle(year,month) .weekdays() .showTime(time) .putTime(field,time) .getTime(field) .timeParts(time) .clockSample(clock)
   The page hears 'fg-date-style-changed' when the choice changes. */
(function(){
  var CACHE='fg-date-style';

  function deviceLocale(){
    var tag=(navigator.languages && navigator.languages[0]) || navigator.language || 'en-US';
    try{ return new Intl.Locale(tag).baseName; }catch(e){ return 'en-US'; }
  }
  var LOCALE=deviceLocale();
  var ENGLISH=/^en\b/i.test(LOCALE);
  function formatter(opts, locale){
    var tag=(locale||LOCALE)+'-u-ca-gregory-nu-latn';   // always the ordinary calendar and 0-9, so what is shown can be typed back
    try{ return new Intl.DateTimeFormat(tag, opts); }catch(e){ return new Intl.DateTimeFormat('en-US', opts); }
  }
  var NATIVE=(function(){
    var at={};
    formatter({year:'numeric', month:'short', day:'numeric'}).formatToParts(new Date(2026,10,28)).forEach(function(p,i){ if(at[p.type]===undefined) at[p.type]=i; });
    return { order:at.month<at.day ? 'md' : 'dm', yearFirst:at.year<at.day && at.year<at.month };
  })();

  var NATIVE_CLOCK=(function(){
    var o=formatter({hour:'numeric'}).resolvedOptions();
    return (o.hourCycle ? /^h2/.test(o.hourCycle) : o.hour12===false) ? '24' : '12';
  })();

  // ---- the person's choice ---------------------------------------------------------------------------------------------------
  var chosen=readCache(), loadedFor=null, loading=false;
  function clean(s){
    var out={};
    if(s && (s.order==='md' || s.order==='dm')) out.order=s.order;
    if(s && (s.year==='none' || s.year==='4' || s.year==='2')) out.year=s.year;
    if(s && (s.clock==='12' || s.clock==='24')) out.clock=s.clock;
    return out;
  }
  function readCache(){ try{ return clean(JSON.parse(localStorage.getItem(CACHE)||'{}')); }catch(e){ return {}; } }
  function writeCache(){ try{ localStorage.setItem(CACHE, JSON.stringify(chosen)); }catch(e){} }
  function style(){ load(); return { order:chosen.order||NATIVE.order, year:chosen.year||'none', clock:chosen.clock||NATIVE_CLOCK }; }
  function announce(){ document.dispatchEvent(new CustomEvent('fg-date-style-changed')); repaintBoards(); repaintWritten(); }
  // A date written on the page (not in a field) is redrawn in the new format.
  function write(el, value){
    if(!el) return;
    el.dataset.fgDay=value==null ? '' : String(value);
    el.textContent=show(el.dataset.fgDay)||'—';
  }
  function repaintWritten(){ Array.prototype.forEach.call(document.querySelectorAll('[data-fg-day]'), function(el){ write(el, el.dataset.fgDay); }); }
  function repaintBoards(){
    // Only a board that is already loaded: drawing an unloaded Briefing Board would fill it with a sample card.
    try{ if(typeof renderBoard==='function' && typeof _bbCards!=='undefined' && _bbCards && document.getElementById('bb-cols')) renderBoard(); }catch(e){ console.error(e); }
    try{ if(typeof renderSeaBoard==='function' && typeof _sboardAllRowsById!=='undefined' && Object.keys(_sboardAllRowsById||{}).length) renderSeaBoard(true); }catch(e){ console.error(e); }
  }
  function client(){ return (window.T2T && window.T2T.sb) || null; }
  async function load(){
    var sb=client(); if(!sb || loading) return;
    loading=true;
    try{
      var u=await sb.auth.getSession(), user=u && u.data && u.data.session && u.data.session.user;
      if(user && user.id!==loadedFor){
        var r=await sb.from('profiles').select('date_style').eq('user_id', user.id).maybeSingle();
        if(r.error) throw r.error;
        loadedFor=user.id;
        var next=clean(r.data && r.data.date_style);
        if(JSON.stringify(next)!==JSON.stringify(chosen)){ chosen=next; writeCache(); loading=false; announce(); return; }
      }
    }catch(e){ console.error('Dates: could not load this person’s date format', e); loadedFor='error'; }
    // Look again before long: another person may sign in on this screen.
    setTimeout(function(){ loading=false; }, 5000);
  }
  async function setStyle(change){
    var before=chosen;
    chosen=clean(Object.assign({}, chosen, change)); writeCache(); announce();
    try{
      var sb=client(); if(!sb) throw new Error('not signed in');
      var u=await sb.auth.getSession(), user=u && u.data && u.data.session && u.data.session.user;
      if(!user) throw new Error('not signed in');
      var r=await sb.from('profiles').update({date_style:chosen}).eq('user_id', user.id).select('user_id');
      if(r.error) throw r.error;
      if(!r.data || !r.data.length) throw new Error('no profile to save it on');
    }catch(err){
      chosen=before; writeCache(); announce();
      alert('The date format was not saved: '+((err&&err.message)||err));
    }
  }

  // ---- dates inside the page: "M/D/YYYY" -------------------------------------------------------------------------------------
  function make(y,m,d){
    var x=new Date(y, m-1, d);
    return (x.getFullYear()===y && x.getMonth()===m-1 && x.getDate()===d) ? x : null;
  }
  // A date with no year means the coming one once it is more than half a year behind.
  function withYear(y, m, d){
    if(y!==null) return make(y,m,d);
    var now=new Date(), today=new Date(now.getFullYear(), now.getMonth(), now.getDate()), x=make(now.getFullYear(), m, d);
    if(!x || today-x > 182*86400000) x=make(now.getFullYear()+1, m, d) || x;
    return x;
  }
  function canon(x){ return x ? (x.getMonth()+1)+'/'+x.getDate()+'/'+x.getFullYear() : ''; }
  function fromCanon(s){
    var m=String(s||'').trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
    return m ? withYear(m[3] ? +m[3] : null, +m[1], +m[2]) : null;
  }

  // ---- showing ---------------------------------------------------------------------------------------------------------------
  function monthShort(x){
    var p=formatter({month:'short', day:'numeric'}).formatToParts(x).filter(function(q){ return q.type==='month'; })[0];
    return p ? p.value : String(x.getMonth()+1);
  }
  function render(x, order, yearMode){
    var showYear=yearMode!=='none' || x.getFullYear()!==new Date().getFullYear();
    var two=yearMode==='2' && !(NATIVE.yearFirst && !/^(ja|ko|zh)\b/i.test(LOCALE));   // "26. nov. 28." could be read either way
    if(NATIVE.yearFirst || (!ENGLISH && order===NATIVE.order)){
      var o={month:'short', day:'numeric'}; if(showYear) o.year=two ? '2-digit' : 'numeric';
      return formatter(o).format(x);
    }
    var mon=monthShort(x), day=x.getDate(), out=order==='md' ? mon+' '+day : day+' '+mon;
    if(!showYear) return out;
    var yy=('0'+(x.getFullYear()%100)).slice(-2);
    if(order==='md') return out+(two ? ' ’'+yy : ', '+x.getFullYear());
    return out+' '+(two ? yy : x.getFullYear());
  }
  // Anything that is not a date comes back as it was.
  function show(value){
    var x=fromCanon(value); if(!x) return value==null ? '' : String(value);
    var s=style(); return render(x, s.order, s.year);
  }

  // ---- reading what a person types -------------------------------------------------------------------------------------------
  function plain(s){ return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[.\u0970\u05f3\u05f4]/g,''); }   // abbreviation marks
  var names=null;
  function wordLists(){
    if(names) return names;
    var months={}, longs=[], days={};
    [LOCALE,'en-US','en-GB'].forEach(function(loc){
      for(var i=0;i<12;i++){
        var x=new Date(2026,i,15);
        ['long','short'].forEach(function(w){
          [{month:w, day:'numeric'},{month:w}].forEach(function(o){
            formatter(o,loc).formatToParts(x).forEach(function(p){
              if(p.type!=='month') return;
              var k=plain(p.value).trim(); if(!k || /\d/.test(k)) return;
              months[k]=i+1; if(w==='long') longs.push([k,i+1]);
            });
          });
        });
      }
      for(var d=0;d<7;d++){
        ['long','short'].forEach(function(w){ days[plain(formatter({weekday:w},loc).format(new Date(2026,10,22+d))).trim()]=true; });
      }
    });
    names={months:months, longs:longs, days:days};
    return names;
  }
  function monthOf(word){
    var n=wordLists(); if(n.months[word]) return n.months[word];
    if(word.length<3) return 0;
    if(word.charAt(0)==='\u05d1' && n.months[word.slice(1)]) return n.months[word.slice(1)];   // Hebrew "in November"
    var hits={}; n.longs.forEach(function(p){ if(p[0].indexOf(word)===0) hits[p[1]]=true; });
    var k=Object.keys(hits); return k.length===1 ? +k[0] : 0;
  }
  var FILLER={st:1,nd:1,rd:1,th:1,de:1,del:1,den:1,of:1,the:1,er:1,le:1,'\u0433':1};   // the last is Russian's "year"
  function year(s){ return s===undefined || s===null ? null : (String(s).length<=2 ? 2000+(+s) : +s); }
  function read(text){
    var s=String(text||'').trim(); if(!s) return null;
    var m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if(m) return make(+m[1], +m[2], +m[3]);
    m=s.match(/^(?:(\d{2}|\d{4})\s*[年년]\s*)?(\d{1,2})\s*[月월]\s*(\d{1,2})\s*[日일]?$/);
    if(m) return withYear(year(m[1]), +m[2], +m[3]);
    m=s.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?:\s*[\/.\-]\s*['’]?(\d{2}|\d{4}))?\.?$/);
    if(m){
      var a=+m[1], b=+m[2], md=style().order==='md', mo=md ? a : b, da=md ? b : a;
      if(mo>12 && da<=12){ var t=mo; mo=da; da=t; }   // 28/11 can only be day first
      return withYear(year(m[3]), mo, da);
    }
    var p=plain(s);
    if(/[^\p{L}\p{M}\d\s,'’\/\-]/u.test(p)) return null;
    var month=0, nums=[], ok=true;
    (p.match(/[\p{L}\p{M}]+|\d+/gu)||[]).forEach(function(w){
      if(/^\d+$/.test(w)){ nums.push(w); return; }
      var n=monthOf(w);
      if(n && !month) month=n;
      else if(!FILLER[w] && !wordLists().days[w]) ok=false;
    });
    if(!ok || !month || !nums.length || nums.length>2) return null;
    var dayText=nums[0], yearText=nums[1];
    if(nums.length===2 && (nums[0].length===4 || NATIVE.yearFirst)){ dayText=nums[1]; yearText=nums[0]; }
    if(dayText.length>2 || (yearText!==undefined && yearText.length!==2 && yearText.length!==4)) return null;
    return withYear(year(yearText), month, +dayText);
  }
  // What was typed, as "M/D/YYYY"; empty when it is not a date.
  function typed(text){ return canon(read(text)); }

  // ---- date fields -----------------------------------------------------------------------------------------------------------
  // The field shows the person's format and remembers the whole date behind it.
  function put(field, value){
    if(!field) return;
    var v=value==null ? '' : String(value), shown=v ? show(v) : '';
    field.value=shown; field.dataset.fgDate=canon(fromCanon(v))||v; field.dataset.fgShown=shown;
  }
  // The field's date as "M/D/YYYY". Text that cannot be read comes back as typed, so the card can say so.
  function get(field){
    if(!field) return '';
    var v=String(field.value||'');
    if(field.dataset.fgShown!==undefined && v===field.dataset.fgShown) return field.dataset.fgDate||'';
    return typed(v) || v.trim();
  }

  // ---- times: saved as "HH:MM" ---------------------------------------------------------------------------------------------
  function two(n){ return (n<10 ? '0' : '')+n; }
  function readTime(text){
    var m=String(text||'').trim().replace(/\s+/g,' ').match(/^(\d{1,2})(?: ?[:.h]? ?(\d{2}))? ?(?:([ap])\.? ?(?:m\.?)?)?$/i);
    if(!m) return null;
    var h=+m[1], mi=m[2] ? +m[2] : 0, half=(m[3]||'').toLowerCase();
    if(!half && m[2]===undefined && h>=1 && h<=12) return null;   // a bare 6 could be morning or evening: it stays as typed
    if(half){ if(h<1 || h>12) return null; h=h%12+(half==='p' ? 12 : 0); }
    return (h>23 || mi>59) ? null : { h:h, m:mi };
  }
  function renderTime(t, clock){
    if(clock==='24') return two(t.h)+':'+two(t.m);
    if(ENGLISH) return (t.h%12 || 12)+':'+two(t.m)+' '+(t.h<12 ? 'AM' : 'PM');
    return formatter({hour:'numeric', minute:'2-digit', hourCycle:'h12'}).format(new Date(2026,10,28,t.h,t.m));
  }
  // Anything that is not a time comes back as it was.
  function showTime(value){
    var t=readTime(value); if(!t) return value==null ? '' : String(value);
    return renderTime(t, style().clock);
  }
  function putTime(field, value){
    if(!field) return;
    var v=value==null ? '' : String(value), shown=showTime(v);
    field.value=shown; field.dataset.fgTime=v; field.dataset.fgTimeShown=shown;
  }
  // The field's time as saved. An untouched field gives back exactly what it was given.
  function getTime(field){
    if(!field) return '';
    var v=String(field.value||'');
    if(field.dataset.fgTimeShown!==undefined && v===field.dataset.fgTimeShown) return field.dataset.fgTime||'';
    var t=readTime(v);
    return t ? two(t.h)+':'+two(t.m) : v.trim();
  }

  window.FGDates={
    showTime:showTime, putTime:putTime, getTime:getTime, timeParts:readTime,
    clockSample:function(clock){ return renderTime({ h:18, m:0 }, clock); },
    show:show, write:write, typed:typed, put:put, get:get, style:style, setStyle:setStyle,
    parts:fromCanon,
    ownOrder:function(){ return NATIVE.yearFirst; },
    daySample:function(order){ return render(new Date(), order, 'none'); },
    placeholder:function(){ return 'Date'; },
    // Nov 28 typed in numbers, in the order this person's numbers are read, and how it is then shown.
    numberSample:function(){
      var typedAs=style().order==='dm' ? '28/11' : '11/28';
      return { typed:typedAs, shown:show(canon(read(typedAs))) };
    },
    monthTitle:function(y,m){ return formatter({month:'long', year:'numeric'}).format(new Date(y,m,1)); },
    weekdays:function(){ var out=[]; for(var d=0;d<7;d++) out.push(formatter({weekday:'narrow'}).format(new Date(2026,10,22+d))); return out; }
  };
})();
