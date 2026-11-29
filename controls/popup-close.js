/* POPUP CLOSE -- the ONE code every popup closes by (Nov 29 2026, Larry: "This should be the same for ALL popups!", then "yes" to one shared code).

   THE RULE
   - A click outside a popup is the same as its X.
   - Only the LATEST popup closes: one click, one popup.
   - A drag across a popup's edge, either way (selecting words, moving something), closes nothing.
   - A form holding typed work stays open: only its own buttons close it (Nov 29 2026, Larry's "yes").

   EVERY POPUP USES ONE OF THESE (never its own page-wide click listener):
   - FGPopup.over(dim, x, keep)        a popup on a dimmed background. dim = the background; x = its X (a selector, which is clicked) or its close
                                       function. Say it once, when the popup is made.
                                         keep()  only for a form with its own Save: true = it holds typed work, so a click outside does nothing.
   - FGPopup.beside(el, close, opts)   a popup, menu or picker with no background. Say it each time it opens. close() returns false when it only
                                       stepped back and the popup is still open.
                                         opts.leave(target)  true = this press does its own job (such as the button that opened it) and the popup stays
   - FGPopup.lists(isOpen, closeAll)   a family of dropdown lists on a top bar.
   - FGPopup.isControl(target)         is the press on something that does its own job? Blank space on a popup underneath is outside the popup on top. */
(function(){
  var beneath=[];            // open popups with no dimmed background, oldest first: {el, close, leave, n}
  var dropdowns=[];          // isOpen() of each dropdown family
  var count=0;               // counts popups as they open, so a popup opened BY a press is not closed by that same press
  var press=null, before=null;   // the latest press and the one before it

  function isControl(t){ return !!(t && t.closest && t.closest('button, input, select, textarea, a, label, [role="button"], [contenteditable="true"]')); }
  function shown(el){ return !!(el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden'); }
  function listOpen(){ return dropdowns.some(function(isOpen){ return isOpen(); }); }
  function pathOf(e){ return e.composedPath ? e.composedPath() : [e.target]; }

  document.addEventListener('pointerdown', function(e){
    before=press;
    press={ target:e.target, up:null, path:pathOf(e), n:count, dim:!!(e.target && e.target.__fgOver) };
  }, true);
  document.addEventListener('pointerup', function(e){ if(press) press.up=e.target; }, true);

  // Is a dimmed popup lying over this one? Then the press on it belongs to the dimmed popup, which is the later of the two.
  function covered(el, path){
    var dim=null, i;
    for(i=0;i<path.length;i++){ if(path[i] && path[i].__fgOver){ dim=path[i]; break; } }
    if(!dim || dim.contains(el)) return false;
    var r=el.getBoundingClientRect();
    if((!r.width || !r.height) && el.firstElementChild) r=el.firstElementChild.getBoundingClientRect();
    var top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
    return !!(top && dim.contains(top));
  }

  // The popups with no background. Runs before anything else hears the click.
  document.addEventListener('click', function(e){
    if(!e.isTrusted || e.detail===0) return;   // a click made by code, or from the keyboard, is not a click outside
    beneath=beneath.filter(function(p){ return p.el.isConnected; });
    var top=null;
    for(var i=beneath.length-1;i>=0;i--){
      var p=beneath[i];
      if(press && p.n>press.n) continue;
      if(shown(p.el)){ top=p; break; }
    }
    if(!top || listOpen()) return;
    var path=press ? press.path : pathOf(e), target=press ? press.target : e.target;
    if(path.indexOf(top.el)>=0 || top.el.contains(e.target)) return;
    if(top.leave && top.leave(target)) return;
    if(covered(top.el, path)) return;
    e.__fgUsed=true;   // this click closed the latest popup, so nothing else closes on it
    if(top.close()!==false) forget(top.el);
  }, true);

  function forget(el){ beneath=beneath.filter(function(p){ return p.el!==el; }); }
  function beside(el, close, opts){
    if(!el) return;
    forget(el);
    beneath.push({ el:el, close:close, leave:opts && opts.leave, n:++count });
  }

  function over(dim, x, keep){
    if(!dim) return;
    dim.__fgX=x; dim.__fgKeep=keep;
    if(dim.__fgOver) return;
    dim.__fgOver=true;
    dim.addEventListener('click', function(e){
      if(e.target!==dim || e.__fgUsed) return;
      if(e.isTrusted && e.detail>0 && press){
        if(press.target!==dim || (press.up && press.up!==dim)) return;   // a drag across the popup's edge
        if(e.detail>1 && before && !before.dim) return;     // the second half of the double-click that opened it
      }
      if(listOpen()) return;                                // an open dropdown list is the latest: only it closes
      if(dim.__fgKeep && dim.__fgKeep()) return;            // typed work is not thrown away
      var y=dim.__fgX;
      if(typeof y==='function'){ y(); return; }
      var b=document.querySelector(y); if(b) b.click();
    });
  }

  // isOpen: the lists' ids, or a function. closeAll runs on any click that reaches the page (a list's own button stops its click).
  function lists(isOpen, closeAll){
    dropdowns.push(typeof isOpen==='function' ? isOpen : function(){
      return isOpen.some(function(id){ var m=document.getElementById(id); return !!(m && !m.hidden && shown(m)); });
    });
    document.addEventListener('click', function(e){ closeAll(e); });
  }

  // A phone only reports a tap on blank space when something around it is listening.
  document.addEventListener('DOMContentLoaded', function(){
    var root=document.getElementById('fg-root'); if(root) root.addEventListener('click', function(){});
  });

  window.FGPopup={ over:over, beside:beside, lists:lists, isControl:isControl };
})();
