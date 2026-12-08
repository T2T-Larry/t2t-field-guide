/* ORDER CONTROL -- two things, one file for every card back (Nov 26 2026, Larry: "yes. one code for all cards.").

   WHAT YOU SEE
   - CONTROL PANEL, a FUNCTION on every card back (Dec 8 2026, Larry: "Add Order Control Panel to all cards"): at the right end of the SUBJECT line,
     an arrow, the card's place (3 of 7) and an arrow. Left and right in a row of headers, up and down in a column. Typing a number moves it there.
     A card with no place in an order shows a dash. A read-only card shows its place but does not move.
   - Order FEATURE popup (headers only): only the choices about numbers on the card front.

   THE CHECK MARK (Nov 26 2026, Larry: "keep the Order check mark green when a card is reopened"): turning Order on is saved on that one card
   (the word use-order in ideas.features), so its check on the OPTIONS list is still green next time. A card whose number shows on its front counts as on.
   Turning Order off takes the number off the front too (unchecked = nothing showing).

   THE CALLER says where the card stands and does the moving; this file only draws and listens.
     host = { place: fn() -> {idx, count, min, max, editable, across} or null      idx counts from 0; min / max = how far this card may move
              move:  fn(newIdx) -> promise
              front (idea cards only; a task card never shows a number on its front): { get: fn() -> bool, set: fn(bool) -> promise (rejects when not saved) },
              card:  fn() -> {id, features, saved: fn(features)} or null     the open card, its saved option words, and where the caller keeps the new ones }
   Idea cards: the card's place among its siblings (storyboard/idea-storyboard-card-detail.js).  Task cards: its place in its column (briefing-board/operations.js).
   Public surface: window.FGOrderControl  .html(prefix)  .wire(prefix, host) -> {paint, reset}   reset() = show the open card's own check and number */
(function(){
  var USED='use-order';
  function el(p,name){ return document.getElementById(p+'-order-'+name); }
  // The Order FEATURE's popup: only what shows on the card front. The mover is the CONTROL PANEL, on the SUBJECT line (onLine below).
  function html(p){
    return '<div class="bb-field sb-order-top"><label>Order</label>'
      +'<label class="bb-front-check" id="'+p+'-order-front-row"><input type="checkbox" id="'+p+'-order-front"><span></span></label><div id="'+p+'-order-more"></div></div>';
  }
  function setArrow(b, can){
    if(!b) return;
    b.disabled=!can; b.style.opacity=can?'1':'0.3'; b.style.cursor=can?'pointer':'default';
  }
  function wire(p, host){
    var busy=false;
    var eye=el(p,'front'), eyeRow=el(p,'front-row');
    var subject=document.getElementById(p+'-subject') || document.getElementById(p+'-subject-input');
    if(!subject) return { paint:function(){}, reset:function(){} };
    var line=null;   // the mover at the right end of the SUBJECT line
    var box=document.getElementById(p+'-add-order'), body=el(p,'body'), saving=Promise.resolve();
    // Headers / Subbers, then Decimals and Continue (controls/order-numbers.js).
    var spot=el(p,'more'), more=null;
    if(spot && window.FGOrderNumbers && window.FGPopupParts && window.FGCardBackFixedRows){
      more=FGOrderNumbers.panel({ card:function(){ return host.card && host.card(); }, changed:function(){ paint(); } });
      spot.appendChild(more.top); spot.appendChild(more.el);
    }
    function wasUsed(){
      var c=host.card && host.card();
      return !!(host.front && host.front.get()) || (!!c && (','+String(c.features||'')+',').indexOf(','+USED+',')>=0);
    }
    // In its popup the control always shows (Nov 29 2026: switched on from the Gear list, the ORDER popup opened empty).
    function showBody(){ if(body && box) body.style.display=(box.checked || body.closest('.fg-opt-popup'))?'':'none'; }
    // The check follows what is saved on the card that is open now.
    function reset(){
      if(box){ box.checked=wasUsed(); showBody(); }
      follow();
      paint();
      if(more) more.paint();
      if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
      // The card's saved choices may still be loading.
      setTimeout(paint, 0); setTimeout(paint, 600);
    }
    // Saves run one after another, each for the card that was open at the click.
    function keep(){
      var want=box.checked, c=host.card && host.card(), hideFront=!want && !!(host.front && host.front.get());
      showBody(); paint();
      if(!c) return;
      var off=hideFront ? host.front.set(false) : Promise.resolve();
      off.catch(function(){});   // reported below
      saving=saving.then(function(){ return off; })
        .then(function(){ return FGFeatureBreakers.writeOne(c.id, [{key:USED, on:want}]); })
        .then(function(words){ c.saved(words); paint(); })
        .catch(function(err){ console.error('Order check mark not saved', err); alert('The Order setting was not saved: '+((err&&err.message)||err)); reset(); });
    }
    function tip(live){
      if(!eyeRow) return;
      eyeRow.title = !live ? 'This card has no place in an order yet'
        : (eye.checked ? 'Card number shows in the upper left of the card — click to hide it' : 'Card number is back only — click to show it in the upper left of the card');
    }
    var following=false;
    function follow(){
      if(following || !window.FGFeatureView) return;
      following=true;
      var seen=false;
      FGFeatureView.follow(function(){
        if(!subject.isConnected){ if(seen) following=false; return !seen; }
        seen=true; paint(); if(more) more.paint(); return true;
      });
    }
    // A read-only card does not move.
    function held(){ var c=host.card && host.card(); return !!(c && window.FGLockRules && FGLockRules.holds(c.id,'m')); }
    function place(){
      var at=host.place();
      return at && held() ? Object.assign({}, at, { editable:false }) : at;
    }
    function paint(){
      var at=place(), live=!!host.place();
      if(onLine()){
        // The arrows point the way the card moves: left and right in a row, up and down in a column.
        var across=!!(at && at.across);
        line.up.textContent=across ? '\u25C0' : '\u25B2';
        line.down.textContent=across ? '\u25B6' : '\u25BC';
        line.up.setAttribute('aria-label', across ? 'Move left' : 'Move up');
        line.down.setAttribute('aria-label', across ? 'Move right' : 'Move down');
        show(line.value, line.up, line.down, p+'-order-line-input', at);
      }
      if(eye){ eye.checked=!!host.front.get(); eye.disabled=!live; eyeRow.classList.toggle('bb-disabled', !live); tip(live); }
    }
    function show(val, back, on, inputId, at){
      var live=!!at;
      if(!live) val.textContent='—';
      else {
        var inp=val.querySelector('input');
        if(!inp){
          val.innerHTML='<input id="'+inputId+'" type="number" min="1" aria-label="Order number"> of <span></span>';
          inp=val.querySelector('input');
        }
        inp.max=at.count; inp.disabled=!at.editable;
        if(document.activeElement!==inp) inp.value=at.idx+1;
        val.querySelector('span').textContent=at.count;
      }
      setArrow(back, live && at.editable && at.idx>at.min);
      setArrow(on, live && at.editable && at.idx<at.max);
    }
    // The CONTROL PANEL is a function: made once per card back, beside SUBJECT, on every card (Dec 8 2026, Larry: "Add Order Control Panel to all cards").
    function onLine(){
      var subject=document.getElementById(p+'-subject') || document.getElementById(p+'-subject-input');
      var field=subject && subject.closest('.bb-field'), row=field && field.parentNode;
      if(!row || !row.classList.contains('fg-back-toprow')) return false;
      if(!line || !line.el.isConnected){
        var d=document.createElement('div'); d.className='bb-field fg-order-line';
        var btn=function(name,label,mark){ return '<button id="'+p+'-order-line-'+name+'" class="bb-pri-btn" type="button" aria-label="'+label+'">'+mark+'</button>'; };
        d.innerHTML='<label>Order</label><div class="bb-priorities">'+btn('up','Move up','\u25B2')
          +'<div class="bb-pri-btn sb-order-num" title="Order #"><span id="'+p+'-order-line-value">\u2014</span></div>'+btn('down','Move down','\u25BC')+'</div>';
        row.appendChild(d);
        line={ el:d, value:d.querySelector('#'+p+'-order-line-value'), up:d.querySelector('#'+p+'-order-line-up'), down:d.querySelector('#'+p+'-order-line-down') };
        listen(line.value, line.up, line.down);
      }
      row.classList.add('fg-has-order-line');
      return true;
    }
    // One move for everything: the arrows and the typed number both land here.
    async function go(to){
      var at=place();
      var typed=document.activeElement; if(typed && /-order-line-input$/.test(typed.id)) typed.blur();
      if(busy || !at || !at.editable || isNaN(to)){ paint(); return; }
      to=Math.max(at.min, Math.min(at.max, to));
      if(to===at.idx){ paint(); return; }
      busy=true;
      try{ await host.move(to); }
      catch(err){ console.error('Card order not saved', err); alert('The new order was not saved: '+((err&&err.message)||err)); }
      busy=false; paint();
    }
    function listen(val, back, on){
      if(back) back.addEventListener('click', function(e){ e.stopPropagation(); var at=place(); if(at) go(at.idx-1); });
      if(on) on.addEventListener('click', function(e){ e.stopPropagation(); var at=place(); if(at) go(at.idx+1); });
      val.addEventListener('click', function(e){ e.stopPropagation(); });
      val.addEventListener('keydown', function(e){
        var inp=e.target; if(inp.tagName!=='INPUT') return;
        e.stopPropagation();
        if(e.key==='Enter'){ e.preventDefault(); inp.blur(); }
        else if(e.key==='Escape'){ var at=host.place(); if(at) inp.value=at.idx+1; inp.blur(); }
      });
      val.addEventListener('change', function(e){ if(e.target.tagName==='INPUT') go(parseInt(e.target.value,10)-1); });
    }
    if(eye) eye.addEventListener('change', async function(){
      var want=eye.checked; tip(true);
      try{ await host.front.set(want); }
      catch(err){ eye.checked=!want; tip(true); alert('The card number setting was not saved: '+((err&&err.message)||err)); }
    });
    if(box) box.addEventListener('change', keep);
    reset();
    return { paint:paint, reset:reset };
  }
  (function(){
    if(document.getElementById('fg-order-control-style')) return;
    var st=document.createElement('style'); st.id='fg-order-control-style';
    st.textContent='.sb-order-num{cursor:default}'
      +'.sb-order-num input{width:2.4em;border:0;background:transparent;text-align:center;font:inherit;color:inherit;padding:0;margin:0;-moz-appearance:textfield}'
      +'.sb-order-num input::-webkit-outer-spin-button,.sb-order-num input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}'
      +'.sb-order-num input:disabled{opacity:.5}'
      // The popup's own title already says Order.
      +'.fg-opt-popup .sb-order-top>.fg-back-labelrow,.fg-opt-popup .sb-order-top>label{display:none!important}'
      // On the SUBJECT line: its own narrow column at the right, as tall as the SUBJECT box.
      +'.fg-back-toprow.fg-has-order-line{grid-template-columns:auto minmax(0,1fr) auto!important;column-gap:8px}'
      +'.fg-back-toprow>.bb-field.fg-order-line{grid-column:3!important;width:auto!important;justify-self:end;min-width:0}'
      +'.fg-back-toprow.fg-has-order-line>.fg-pri-field.fg-opt-off+.bb-field{grid-column:1/3!important}'
      +'.fg-order-line>.bb-priorities{display:flex;align-items:center;gap:3px;min-height:32px;flex-wrap:nowrap}'
      +'.fg-order-line .bb-pri-btn{flex:0 0 auto!important;width:24px!important;min-width:0!important;height:32px;padding:0!important;display:flex;align-items:center;justify-content:center}'
      // The number is framed, as in the popup (Dec 5 2026, Larry: "Frame 2 of 5 like on the popup").
      +'.fg-order-line .bb-pri-btn.sb-order-num{width:auto!important;padding:0 6px!important;box-sizing:border-box}'
      +'.fg-order-line .sb-order-num span{display:flex;align-items:center;gap:3px;white-space:nowrap;font-weight:700;font-size:calc(12px * var(--fg-text-scale,1))}'
      +'.fg-order-line .sb-order-num input{width:2em!important;height:24px!important;min-height:0!important;border:0!important;padding:0!important;margin:0!important;background:transparent!important;text-align:right}';
    document.head.appendChild(st);
  })();
  window.FGOrderControl={ html:html, wire:wire };
})();
