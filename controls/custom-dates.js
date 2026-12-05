/* CUSTOM DATES -- a card's own named dates, added with the (+) under Due Date (Dec 5 2026, Larry: "Add (+) below due date in case user has custom
   date to add."). The same on every card, task or not.

   WHAT YOU SEE
   - In the Dates popup, below Due Date: one row each (name, date, time, calendar, ✕) and the dashed (+).
   - The date boxes, time box and little calendar are the ones Start and Due use (date-parts.js, card-schedule.js).
   - ✕ asks once ("Remove?") before taking away a row that holds something.
   - They show on the card front with the other dates and go along with Add to Calendar.

   HOW IT IS SAVED: ideas.custom_dates, [{id, name, date:"YYYY-MM-DD", time:"HH:MM"}] (database-changes/2026-12-05 custom dates.sql).
   Public surface: window.FGCustomDates  .of(id) .save(id,list) .block(id, prefix, changed) .lines(id) */
(function(){
  var byId={}, loadedFor=null, chains={}, serial=0;
  function client(){ return (window.T2T && window.T2T.sb) || null; }
  function of(id){ return (id && byId[id]) ? byId[id].map(function(r){ return Object.assign({}, r); }) : []; }
  function redraw(){ document.dispatchEvent(new CustomEvent('fg-date-style-changed')); }   // card fronts are drawn again

  // Only cards that have some, and only those the person may see.
  async function load(user){
    var c=client(); if(!c) return;
    try{
      var r=await c.from('ideas').select('id,custom_dates').not('custom_dates','is',null).limit(1000);
      if(r.error) throw r.error;
      var next={};
      r.data.forEach(function(row){ if(Array.isArray(row.custom_dates) && row.custom_dates.length) next[row.id]=row.custom_dates; });
      byId=next;
      if(r.data.length) redraw();
    }catch(e){ console.error('Custom dates: could not load them', e); loadedFor=null; }
  }
  var tries=0;
  (function start(){
    var c=client();
    if(!c){ if(tries++<60) setTimeout(start, 500); return; }
    function seen(session){
      var id=session && session.user && session.user.id;
      if(id===loadedFor) return;
      loadedFor=id||null; byId={};
      if(id) setTimeout(function(){ load(id); }, 0);
    }
    c.auth.getSession().then(function(r){ seen(r && r.data && r.data.session); });
    try{ c.auth.onAuthStateChange(function(e, s){ seen(s); }); }catch(e){}
  })();

  // Saves of one card run one after another.
  function save(id, list){
    if(!id) return Promise.resolve();
    var keep=list.filter(function(r){ return r.name || r.date; });
    if(keep.length) byId[id]=keep; else delete byId[id];
    chains[id]=(chains[id]||Promise.resolve()).then(async function(){
      var r=await client().from('ideas').update({custom_dates:keep.length ? keep : null}).eq('id', id).select('id');
      if(r.error) throw r.error;
      if(!r.data.length) throw new Error('you may not change this card');
    }).then(redraw).catch(function(e){ console.error('Custom date not saved', e); alert('The custom date was not saved: '+((e && e.message) || e)); });
    return chains[id];
  }

  function injectStyle(){
    if(document.getElementById('fg-custom-dates-style')) return;
    var st=document.createElement('style'); st.id='fg-custom-dates-style';
    st.textContent=''
      +'.fg-custom-dates{display:flex;flex-direction:column;gap:2px}'
      +'.fg-custom-row{display:flex;align-items:center;gap:6px}'
      +'.fg-custom-row input.fg-custom-name[type=text]{box-sizing:border-box;flex:0 0 80px!important;width:80px!important;height:19px;min-width:0;margin:0;padding:0 3px;font-size:calc(10.5px * var(--fg-text-scale,1));font-weight:700}'
      +'.fg-custom-row .bb-date-row{flex:1 1 auto;min-width:0;display:flex;align-items:center;margin:0}'
      +'.fg-custom-x{flex:0 0 auto;border:0;background:none;padding:0 2px;cursor:pointer;color:inherit;font-size:calc(11px * var(--fg-text-scale,1));line-height:1}'
      +'button.fg-custom-add{align-self:flex-start;box-sizing:border-box;width:30px;height:17px;min-height:0;margin:2px 0 0 18px;padding:0;border:1.5px dashed var(--bb-accent,#8a7a4a);border-radius:5px;background:none;color:inherit;cursor:pointer;font-size:14px;line-height:1}';
    document.head.appendChild(st);
  }
  function make(tag, cls){ var n=document.createElement(tag); if(cls) n.className=cls; return n; }

  // The rows and the (+) for one card. prefix = the card back's ('bb-d' or 'idc'); changed() runs after something is saved.
  function block(cardId, prefix, changed){
    injectStyle();
    var box=make('div','fg-custom-dates'), rows=of(cardId);
    var add=make('button','fg-custom-add'); add.type='button'; add.textContent='+'; add.title='Add a custom date'; add.setAttribute('aria-label', add.title);
    box.appendChild(add);
    function store(){ save(cardId, rows.map(function(r){ return Object.assign({}, r); })); if(changed) changed(); }
    function row(item){
      var line=make('div','fg-custom-row'), n=prefix+'-custom'+(++serial);
      var name=make('input','fg-custom-name'); name.type='text'; name.maxLength=24; name.placeholder='Name'; name.value=item.name||''; name.setAttribute('aria-label','Name of this date');
      var fields=make('div','bb-date-row');
      var date=make('input','fg-date-input'); date.type='text'; date.id=n; date.dataset.fgCard=cardId; date.setAttribute('aria-label', item.name||'Custom date');
      var time=make('input','bb-date-time'); time.type='text'; time.placeholder='Time'; time.dataset.fgCard=cardId;
      var cal=make('button','bb-icon-btn'); cal.type='button'; cal.id=n+'-cal'; cal.title='Pick a date'; cal.textContent='📅';
      var x=make('button','fg-custom-x'); x.type='button'; x.textContent='✕'; x.title='Remove this date';
      fields.appendChild(date); fields.appendChild(time); fields.appendChild(cal);
      line.appendChild(name); line.appendChild(fields); line.appendChild(x);
      box.insertBefore(line, add);
      FGDates.put(date, item.date ? _bbFromISODate(item.date) : '');
      FGDates.putTime(time, item.time||'');
      time.classList.toggle('fg-time-off', FGDates.style(cardId).times==='off');
      FGDateParts.attach(date);
      FGCardSchedule.attachPicker(n, cal.id);
      name.addEventListener('change', function(){ item.name=name.value.trim(); store(); });
      date.addEventListener('change', function(){
        var v=FGDates.get(date); FGDates.put(date, v);
        item.date=v ? _bbToISODate(v) : null; store();
      });
      time.addEventListener('change', function(){ var v=FGDates.getTime(time); FGDates.putTime(time, v); item.time=v||null; store(); });
      var armed=null;
      x.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        if((item.name || item.date) && !armed){
          x.textContent='Remove?'; armed=setTimeout(function(){ armed=null; x.textContent='✕'; }, 3000);
          return;
        }
        clearTimeout(armed); rows.splice(rows.indexOf(item), 1); line.remove(); store();
      });
      return name;
    }
    rows.forEach(row);
    add.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      var item={ id:Date.now().toString(36)+(++serial), name:'', date:null, time:null };
      rows.push(item); row(item).focus();
    });
    // What happens in these rows is not a change to Start or Due.
    ['change','input'].forEach(function(t){ box.addEventListener(t, function(e){ e.stopPropagation(); }); });
    return box;
  }
  // For the card front and the calendar: each dated one, as {name, date:"M/D/YYYY", time}.
  function lines(id){
    return of(id).filter(function(r){ return r.date; }).map(function(r){ return { name:r.name||'Date', date:_bbFromISODate(r.date), time:r.time||'' }; });
  }

  window.FGCustomDates={ of:of, save:save, block:block, lines:lines };
})();
