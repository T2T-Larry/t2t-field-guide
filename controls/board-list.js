/* BOARD LIST -- a Settings list that follows a header on the MASTER board (Nov 29 2026). Shared by the FEATURES tab (controls/card-options-list.js)
   and the SYSTEMS tab (controls/systems-list.js).
   The database hands out the SUBJECTS under the header (database-changes/2026-11-29 feature list.sql and system list.sql). This device remembers the
   last answer; until it has one, the list written in the code shows.
   Public surface: window.FGBoardList(cfg) -> {load()}   cfg = {rpc, cache, fallback:[{id,name}], use(rows), changed()} */
(function(){
  window.FGBoardList=function(cfg){
    var text='';
    // Read the list from the board. Quiet when it cannot be read (not signed in yet, no connection): the last list stays.
    async function load(){
      try{
        var c=window.T2T && window.T2T.sb; if(!c || !c.rpc) return;
        var r=await c.rpc(cfg.rpc);
        if(!r || r.error || !r.data || !r.data.length) return;
        var rows=r.data.slice().sort(function(a,b){ return a.ord-b.ord; }).map(function(x){ return { id:x.id, name:x.name }; });
        var next=JSON.stringify(rows); if(next===text) return;
        text=next; cfg.use(rows);
        try{ localStorage.setItem(cfg.cache, next); }catch(e){}
        if(cfg.changed) cfg.changed();
      }catch(e){}
    }
    var saved=null; try{ saved=JSON.parse(localStorage.getItem(cfg.cache)); }catch(e){}
    var ok=Array.isArray(saved) && saved.length && saved.every(function(x){ return x && x.id && x.name; });
    if(ok) text=JSON.stringify(saved);
    cfg.use(ok ? saved : cfg.fallback);
    setTimeout(load, 1500); setTimeout(load, 6000);
    return { load:load };
  };
})();
