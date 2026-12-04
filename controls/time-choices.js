/* TIME CHOICES -- who chose what, on which card (Dec 4 2026, Larry: "Any change made is for this card and default for all children").

   THE RULE
   - A choice made on a card holds for that card and every card beneath it, in that person's view only.
   - A card beneath that makes its own choice keeps it until its RESET (↺), whatever changes above.
   - Nothing chosen anywhere above: the person's earlier saved choice (profiles.date_style), then their device (controls/date-format.js).

   HOW IT IS SAVED: table time_choices, one row per person per card (database-changes/2026-12-04 time choices.sql).
   Public surface: window.FGTime  .effective(cardId) .own(cardId) .set(cardId, change) .reset(cardId, keys) .source(cardId, keys) .fresh(cardId)
   The page hears 'fg-date-style-changed' when what is shown may have changed. */
(function(){
  var UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var rows={}, chains={}, user=null, ready=false, loading=false, wanted={}, asked={}, watched={}, timer=null;

  function client(){ return (window.T2T && window.T2T.sb) || null; }
  function announce(){ document.dispatchEvent(new CustomEvent('fg-date-style-changed')); }
  async function me(){
    var sb=client(); if(!sb) return null;
    var u=await sb.auth.getSession();
    return (u && u.data && u.data.session && u.data.session.user) || null;
  }
  async function load(){
    if(loading) return; var sb=client(); if(!sb) return;
    loading=true;
    try{
      var who=await me();
      if((who && who.id)!==user){ user=who ? who.id : null; rows={}; chains={}; asked={}; ready=false; }
      if(who){
        var r=await sb.from('time_choices').select('card_id,choices').eq('user_id', who.id);
        if(r.error) throw r.error;
        var next={}; r.data.forEach(function(x){ next[x.card_id]=x.choices || {}; });
        var changed=JSON.stringify(next)!==JSON.stringify(rows);
        rows=next; ready=true;
        if(changed) announce();
      }
    }catch(e){ console.error('Time: could not load your choices', e); }
    loading=false;
  }
  // The cards above: asked for in one trip for everything a board draws.
  function want(id){
    if(!id || !UUID.test(id) || chains[id] || asked[id]) return;
    wanted[id]=true;
    if(!timer) timer=setTimeout(fetchChains, 60);
  }
  async function fetchChains(){
    timer=null;
    var sb=client(), ids=Object.keys(wanted).slice(0,400); if(!sb || !ids.length) return;
    ids.forEach(function(id){ delete wanted[id]; asked[id]=true; });
    try{
      var r=await sb.rpc('time_chain', { cards:ids });
      if(r.error) throw r.error;
      var got={};
      r.data.forEach(function(x){ (got[x.card_id]=got[x.card_id]||[]).push(x); });
      var differs=false;
      ids.forEach(function(id){
        var list=(got[id]||[]).sort(function(a,b){ return a.depth-b.depth; });
        var before=JSON.stringify(merged(id)), was=JSON.stringify(chains[id]||null);
        chains[id]=list;
        // A card that is open also needs the names above it, for what ↺ says.
        if(JSON.stringify(merged(id))!==before || (watched[id] && JSON.stringify(list)!==was)) differs=true;
      });
      if(differs) announce();
    }catch(e){ console.error('Time: could not read the cards above', e); }
    ids.forEach(function(id){ delete asked[id]; });
    if(Object.keys(wanted).length && !timer) timer=setTimeout(fetchChains, 60);
  }
  // This card first, then each card above it.
  function path(id){ return chains[id] || [{ id:id, depth:0, name:'' }]; }
  function merged(id){
    var out={};
    path(id).slice().reverse().forEach(function(step){ Object.assign(out, rows[step.id]||{}); });
    return out;
  }
  function effective(id){
    if(!ready){ load(); return {}; }
    if(!id || !Object.keys(rows).length) return {};
    want(id);
    return merged(id);
  }
  function own(id){ return Object.assign({}, rows[id]||{}); }
  // The cards above a card are read again, as when its back opens: it may have been moved.
  function fresh(id){ if(!id) return; load(); delete asked[id]; if(UUID.test(id)){ watched[id]=true; wanted[id]=true; if(!timer) timer=setTimeout(fetchChains, 60); } }
  // Where the choice would come from without this card's own.
  function source(id, keys){
    var above=path(id).slice(1);
    for(var i=0;i<above.length;i++){
      var held=rows[above[i].id];
      if(held && keys.some(function(k){ return held[k]!==undefined; })) return above[i].name || 'a card above';
    }
    return null;
  }
  async function write(id, next){
    var sb=client(), who=await me(); if(!sb || !who) throw new Error('not signed in');
    var r=Object.keys(next).length
      ? await sb.from('time_choices').upsert({ user_id:who.id, card_id:id, choices:next, updated_at:new Date().toISOString() }, { onConflict:'user_id,card_id' }).select('card_id')
      : await sb.from('time_choices').delete().eq('user_id', who.id).eq('card_id', id).select('card_id');
    if(r.error) throw r.error;
  }
  var queue=Promise.resolve();
  function change(id, make){
    if(!id) return Promise.resolve();
    var before=rows[id], next=make(Object.assign({}, rows[id]||{}));
    if(Object.keys(next).length) rows[id]=next; else delete rows[id];
    ready=true; want(id); announce();
    queue=queue.then(function(){ return write(id, next); }).catch(function(err){
      if(before) rows[id]=before; else delete rows[id];
      announce();
      alert('Your choice was not saved: '+((err&&err.message)||err));
    });
    return queue;
  }
  function set(id, add){ return change(id, function(n){ return Object.assign(n, add); }); }
  function reset(id, keys){ return change(id, function(n){ keys.forEach(function(k){ delete n[k]; }); return n; }); }

  setTimeout(load, 1200); setTimeout(load, 5000);
  window.FGTime={ effective:effective, own:own, set:set, reset:reset, source:source, fresh:fresh };
})();
