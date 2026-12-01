/* ============================================================
   T2TTabPlace -- Dec 1 2026 (Larry: "I WAS on a VISION board when I refreshed the screen but it CHANGED to a BB screen").
   Where a traveler is standing (screen, topic, Briefing Board) used to be remembered once for the whole browser, so any other tab
   that moved afterwards decided where a refresh landed. Now each TAB remembers its own place, and a refresh returns to it.
   The one place that reads and writes a tab's memory:
     - sessionStorage = this tab's own (survives refresh, not shared with other tabs)
     - localStorage / the database = the last place anywhere, used only when this tab has nothing of its own (a brand new tab)
   get(key)          this tab's value, or null if this tab has none ('' is a real value: "nothing chosen")
   set(key, value)   remember in this tab only; null or undefined forgets it
   read(key)         this tab's value, else the browser-wide one
   write(key, value) remember in both
   forget()          clear this tab's memory (Sign Out)
   ============================================================ */
(function(){
  var PREFIX='t2tTab:';
  function get(key){ try{ return sessionStorage.getItem(PREFIX+key); }catch(e){ return null; } }
  function set(key, value){
    try{
      if(value===null || value===undefined) sessionStorage.removeItem(PREFIX+key);
      else sessionStorage.setItem(PREFIX+key, String(value));
    }catch(e){}   // storage can be blocked; the browser-wide memory still works
  }
  function read(key){
    var own=get(key);
    if(own!==null) return own;
    try{ return localStorage.getItem(key); }catch(e){ return null; }
  }
  function write(key, value){
    set(key, value);
    try{ localStorage.setItem(key, String(value)); }catch(e){}
  }
  function forget(){
    try{
      var mine=[];
      for(var i=0;i<sessionStorage.length;i++){ var k=sessionStorage.key(i); if(k && k.indexOf(PREFIX)===0) mine.push(k); }
      mine.forEach(function(k){ sessionStorage.removeItem(k); });
    }catch(e){}
  }
  window.T2TTabPlace={ get:get, set:set, read:read, write:write, forget:forget };
})();
