// linked-homes.js -- Jan 1 2027 (Larry: "If a card is in CAPS on the TOPIC list, it should be in CAPS on the card.")
// ONE answer to "is this a home with links?", read by the TOPIC selector and by every card face, header and ID BAND, so they cannot differ.
// The database view linked_homes does the counting (links in Trash or Archive do not count). The last answer is remembered on this device,
// so cards paint in the right case at once; 't2t:linked-homes' fires when a fresh read changes it.
//   window.T2THomes.has(id)   -> true when at least one live link points at this header
//   window.T2THomes.load()    -> Promise; reads the view again
(function(){
  var KEY='t2t-linked-homes', set={}, sig='', busy=null;
  function use(ids){
    var next={}; ids.forEach(function(id){ next[id]=1; });
    var s=ids.slice().sort().join(',');
    if(s===sig) return false;
    set=next; sig=s; return true;
  }
  try{ use(JSON.parse(localStorage.getItem(KEY)||'[]')); }catch(e){}
  function load(){
    var sb=window.T2T && window.T2T.sb;
    if(!sb) return Promise.resolve();
    if(busy) return busy;
    busy=(async function(){
      var ids=[];
      for(var from=0;;from+=1000){
        var res=await sb.from('linked_homes').select('id').order('id').range(from, from+999);
        if(res.error) return;
        (res.data||[]).forEach(function(r){ ids.push(String(r.id)); });
        if((res.data||[]).length<1000) break;
      }
      if(!use(ids)) return;
      try{ localStorage.setItem(KEY, JSON.stringify(ids)); }catch(e){}
      window.dispatchEvent(new CustomEvent('t2t:linked-homes'));
    })().catch(function(){}).then(function(){ busy=null; });
    return busy;
  }
  window.T2THomes={ has:function(id){ return id!=null && set[id]===1; }, load:load };

  // first read as soon as someone is signed in; again whenever the page is looked at afresh
  var tries=0, wait=setInterval(function(){
    var sb=window.T2T && window.T2T.sb;
    if(!sb && ++tries<120) return;
    clearInterval(wait);
    if(sb && sb.auth) sb.auth.onAuthStateChange(function(ev, session){ if(session) setTimeout(load, 0); });
  }, 250);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) load(); });
})();
