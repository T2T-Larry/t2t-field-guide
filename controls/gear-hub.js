/* GEAR HUB -- the card Gear (Settings): the FEATURES and SYSTEMS tabs, and the layered popups every control shares (Nov 16 2026, Larry: "keep and build").

   WHAT YOU SEE
   - TWO FOLDERS (Nov 29 2026): the bar reads SETTINGS with a FEATURES tab and a SYSTEMS tab. SYSTEMS is controls/systems-list.js.
   - GEAR opens straight to the FEATURES checklist (controls/card-options-list.js). Nov 27 2026 (Larry: "yes, but totally consistent"): there is no hub of
     buttons, no Utilities, no Card display, no Preferences. Everything a card can have is a feature on that one list, Account included.
   - A feature's title on the list opens that feature's own popup, one layer up.

   LAYERS (Larry: "popup on popup, maybe with color layers ... closing one popup brings us up a level without closing everything")
   - Each level is a popup stacked a little down and to the right of the one beneath, so the edge of the one below stays visible.
   - Each level has its own tint (gold, blue, green) so you can tell where you are.
   - The X closes that level and any level above it. Escape closes the top level only. Every popup drags by its top bar (controls/window-drag.js).
   - The top bar reads: the level it came from (left), its own topic (center), the X (right).

   ONE DETAILS POPUP PER FEATURE
   - Each feature is built once and reused by every card.
   - Only the setting is stored per card (controls/card-options-list.js), so a change sets the card and every card beneath it.

   ONE CARD CODE (Nov 26 2026, Larry: "One card code. Features all selectable as OPTIONS ... visible when selected on the same size popups in the feature
   workspace on a card"): every kind of card back (idea, task) opens this same Gear. A card that keeps its own copy of what the popups change listens for
   'fg-card-saved'. Every popup is the same size.

   ADDING A CARD FEATURE LATER: its card under the board's FEATURES LIST puts it on the checklist; to build it, one line each in OPTIONS and BOARD
   (controls/card-options-list.js) and its control in controls/feature-place.js.
   ONE STANDARD SIZE (Nov 26 2026, Larry: every feature popup "fills the open space under the CONTENTS and to the right of the OPTIONS"): standardBox() is
   the one place that measures it. Gear popups and the OPTIONS popups (briefing-board/card-back-fixed-rows.js) both use it, so every popup is
   the same size and stays inside the card; longer content scrolls inside it. A card back too narrow for two columns, or no card at all, keeps the free size.
   NOV 21 2026 (Larry: "GEAR should remain closed by default... What if all the options appeared on popups in the display area?")
   - The Gear button opens ONLY this popup. Nothing opens on the card itself.
   - Every popup sits inside the card's display area (over the Contents field), never beside the card, and is moved back inside the screen if it would hang off.
   Public surface: window.FGGearHub  .open(item)  .close()  .addFeature(f)  .showPopup(...)  .closeLevel(n)  .standardBox(level)  .FEATURES */
(function(){
  // The popups the Gear's own code fills. Others add theirs with addFeature (color, text).
  var FEATURES=[
    // Nov 24 2026 (Larry): the checklist of everything a card back can offer (controls/card-options-list.js). It is the Gear itself (Nov 27 2026).
    { key:'card-options', label:'Features', body:function(item, box){ if(window.FGCardOptions) FGCardOptions.panel(item, box); } }
  ];

  function button(text){ var b=document.createElement('button'); b.type='button'; b.className='fg-gh-btn'; b.textContent=text; return b; }
  function featureOf(key){ for(var i=0;i<FEATURES.length;i++){ if(FEATURES[i].key===key) return FEATURES[i]; } return null; }

  var stack=[];           // open popups, bottom to top: {el, level}
  var current=null;       // the card (item) the Gear was opened for

  function injectStyle(){
    if(document.getElementById('fg-gear-hub-style')) return;
    var st=document.createElement('style'); st.id='fg-gear-hub-style';
    st.textContent=''
      +'.fg-gh-pw{position:fixed;z-index:99990;pointer-events:none}'   // a dragged popup leaves its spot clickable
      +'.fg-gh-pw>*{pointer-events:auto}'
      +'.fg-gh-pc{width:272px;max-width:calc(100vw - 16px);background:var(--bb-bg,#fffdf6);color:var(--bb-ink,#2b2b2b);border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:10px;box-shadow:0 8px 26px rgba(0,0,0,.3);font-size:calc(12px * var(--fg-text-scale,1))}'
      // The folder tabs on the Settings bar: the open one joins the page beneath it.
      +'.fg-gh-ph.fg-gh-tabbed{align-items:flex-end;padding-top:3px!important;padding-bottom:0!important}'
      +'.fg-gh-tabbed .l,.fg-gh-tabbed .x{align-self:center}'
      +'.fg-gh-ph.fg-gh-tabbed .x{flex:0 0 20px}'
      +'.fg-gh-tabbed .t{display:flex;justify-content:center;gap:3px}'
      +'button.fg-gh-tab{margin:0 0 -1px;padding:2px 7px;border:1.5px solid var(--bb-accent,#8a7a4a);border-bottom:1px solid var(--bb-accent,#8a7a4a);border-radius:7px 7px 0 0;background:rgba(255,255,255,.35);color:inherit;font:inherit;letter-spacing:.5px;text-transform:uppercase;cursor:pointer}'
      +'button.fg-gh-tab[aria-selected="true"]{background:var(--bb-bg,#fffdf6);border-bottom-color:var(--bb-bg,#fffdf6)}'
      // The standard size: a fixed box, its content scrolling inside.
      +'.fg-gh-pc.fg-gh-std{display:flex;flex-direction:column;box-sizing:border-box;max-width:none}'
      +'.fg-gh-std>.fg-gh-ph{flex:0 0 auto;padding-top:2px;padding-bottom:1px}'
      +'.fg-gh-std>.fg-gh-pb{flex:1 1 auto;min-height:0;max-height:none;overflow:auto;padding:4px 8px}'
      +'.fg-gh-std .fg-gh-hubbtn{margin-bottom:2px;padding-top:0;padding-bottom:0}'   // the buttons and the icon row fit without scrolling
      +'.fg-gh-std>.fg-gh-pb{padding-top:2px;padding-bottom:2px}'
      +'.fg-gh-std .fg-gh-pb>.fg-gear-set:has(.fg-lib-body){gap:0}'                  // the Library shelf fits under its rows
      +'.fg-gh-pb{max-height:calc(100vh - 90px);overflow:auto;padding:6px 8px 7px;background:var(--bb-bg,#fffdf6);border-radius:0 0 9px 9px}'
      +'.fg-gh-pb p{margin:0 0 8px;line-height:1.35}'
      +'.fg-gh-hubbtn{display:block;width:100%;margin:0 0 5px;padding:5px 10px;text-align:left;background:#fff;border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:8px;font:700 calc(11px * var(--fg-text-scale,1)) Georgia,serif;letter-spacing:1px;text-transform:uppercase;color:inherit;cursor:pointer}'
      +'.fg-gh-hubbtn:last-child{margin-bottom:0}'
      +'.fg-gh-hubbtn:hover{background:var(--gh-tint)}'
      +'.fg-gh-btn{background:#fff;border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:6px;padding:4px 10px;font:700 calc(11px * var(--fg-text-scale,1)) Georgia,serif;color:inherit;cursor:pointer}'
      +'.fg-gh-pb{min-height:calc(118px * var(--fg-text-scale,1));box-sizing:border-box}'
      +'.fg-gh-pb>.fg-gear-set{display:flex;flex-direction:column;gap:6px;width:100%}'
      +'.fg-gear-set>.bb-addition>.bb-addition-label{display:none}'
      +'.fg-gear-set>.bb-addition,.fg-gear-set .bb-field{margin:0;width:100%}'
      +'.fg-gh-empty{opacity:.6;font-style:italic;padding:2px 0}'
      +'.fg-gh-status{min-height:16px;margin-top:6px;opacity:.8;line-height:1.3}'
      +'.fg-gh-std .fg-gh-status:empty{min-height:0;margin:0}'
      +'.fg-gh-row{display:flex;align-items:center;gap:8px;min-height:26px}'
      +'.fg-gh-sw{flex:0 0 auto;position:relative;width:34px;height:18px;padding:0;border:1.5px solid var(--bb-ink,#2b2b2b);border-radius:9px;background:#d8d8d8;cursor:pointer;transition:background .12s}'
      +'.fg-gh-sw::after{content:"";position:absolute;top:1px;left:1px;width:13px;height:13px;border-radius:50%;background:#fff;border:1.5px solid var(--bb-ink,#2b2b2b);box-sizing:border-box;transition:left .12s}'
      +'.fg-gh-sw[aria-checked="true"]{background:#5fb36b}'
      +'.fg-gh-sw[aria-checked="true"]::after{left:17px}'
      +'.fg-gh-sw[disabled]{opacity:.5;cursor:wait}';
    document.head.appendChild(st);
  }

  // ---- stacking ---------------------------------------------------------------------------------------------------------------
  function closeFrom(level){      // closes this level and everything above it
    while(stack.length && stack[stack.length-1].level>=level){
      var top=stack.pop(); if(top.el.parentNode) top.el.parentNode.removeChild(top.el);
    }
    if(!stack.length){ document.removeEventListener('keydown', onKey, true); document.removeEventListener('mousedown', onOutside, true); }
  }
  function featurePopup(){ return document.querySelector('.fg-opt-popup'); }   // a feature popup sits above the Gear's and closes first
  function onKey(e){ if(e.key==='Escape' && stack.length && !featurePopup()){ e.stopPropagation(); closeFrom(stack[stack.length-1].level); } }
  // SOP (Larry, Nov 24 2026: "Click to outside a popup to close is a SOP rule!"): a click anywhere outside the popups closes the LATEST (top) popup only
  // (Larry, Nov 24: "just close the latest popup, not all popups"). The Gear button that opened them is left out, so pressing it still toggles the stack.
  var openAnchor=null;
  function onOutside(e){
    if(!stack.length || e.__fgOutsideUsed || featurePopup()) return;
    var t=e.target;
    if(t && t.closest && (t.closest('.fg-opt-popup, .bb-datepicker-pop, #sz-text-overlay') || (openAnchor && openAnchor.isConnected && openAnchor.contains(t)))) return;
    // The top popup itself, and the buttons of a popup underneath. Blank space on a popup underneath is outside the top one.
    var within=t && t.closest && t.closest('.fg-gh-pw');
    if(within && (within===stack[stack.length-1].el || FGPopupParts.isControl(t))) return;
    closeFrom(stack[stack.length-1].level);
    // The card's own backdrop also closes the whole card on click (idea-storyboard-screen-markup.js), which sends every Gear popup home with it.
    // This click only dismissed a popup, so it is swallowed there.
    if(t && (t.id==='sb-detail-overlay' || t.id==='bb-detail-overlay')){
      var swallow=function(ev){ ev.stopPropagation(); document.removeEventListener('click', swallow, true); };
      document.addEventListener('click', swallow, true);
      setTimeout(function(){ document.removeEventListener('click', swallow, true); }, 1500);
    }
  }

  // The open card back's OPTION SPACE: the OPTIONS list and the room beside it. Hidden boards keep their markup, so only one that is on screen counts.
  function optionSpace(){
    var all=document.querySelectorAll('.fg-back-3x5 .fg-back-split');
    for(var i=0;i<all.length;i++){ if(all[i].getClientRects().length) return all[i]; }
    return null;
  }

  // THE STANDARD POPUP BOX: the space under CONTENTS and to the right of OPTIONS, down to the bottom band. Each layer sits a few pixels down and to the
  // right of the one beneath, and room for those steps is held back, so all layers are the same size and none leaves the card.
  var STEP_X=8, STEP_Y=1, STEPS=3;   // STEP_Y was 3 until Nov 27 2026 (Larry: taller, just enough that FEATURES shows with no slider)
  function standardBox(level){
    var ws=optionSpace(); if(!ws) return null;
    var right=ws.querySelector('.fg-back-right'); if(!right) return null;
    var wr=ws.getBoundingClientRect(), rr=right.getBoundingClientRect();
    if(rr.width<250 || rr.left<wr.left+40) return null;   // the two columns are stacked (narrow screen)
    var card=ws.closest('.fg-back-3x5'), band=card ? card.querySelector('.bb-action-row') : null;
    var br=band ? band.getBoundingClientRect() : null;
    var scale=card ? (parseFloat(getComputedStyle(card).getPropertyValue('--fg-text-scale'))||1) : 1;
    var top=wr.top-2, room=(br && br.height ? br.top-2 : wr.bottom)-top;
    var area=Math.max(142*scale, Math.min(room, 156*scale));   // the same height on every card, however long its OPTIONS list is
    var width=rr.width-STEP_X*STEPS, height=area-STEP_Y*STEPS, n=Math.max(0, Math.min(level-1, STEPS));
    var left=rr.left+n*STEP_X, y=top+n*STEP_Y;
    return {left:Math.max(8, Math.min(left, window.innerWidth-width-8)), top:Math.max(8, Math.min(y, window.innerHeight-height-8)), width:width, height:height};
  }

  // A popup at a level. A new popup at a level replaces whatever was open at that level or above, then sits offset from the level below.
  function show(level, fromLabel, title, fill, anchor, where){
    injectStyle();
    closeFrom(level);
    var below=stack.length ? stack[stack.length-1].el.getBoundingClientRect() : null;
    // Inside the display area: the first popup opens over the card's Contents field; each one after sits a little down and to the right of the one beneath.
    // Nov 21 2026 (Larry): the DISPLAY AREA is the blank space below the Contents and to the right of the OPTIONS.
    // Nov 26 2026 (Larry): that display area is now the card's OPTION SPACE (briefing-board/card-back-fixed-rows.js), on every kind of card back.
    var ws=optionSpace(), wr=ws ? ws.getBoundingClientRect() : null;
    var ob=ws ? ws.querySelector('.fg-back-fixed') : null, orc=ob ? ob.getBoundingClientRect() : null;
    var cf=document.querySelector('.sb-contents-field'), cr=(cf && cf.getClientRects().length) ? cf.getBoundingClientRect() : null;
    var a=anchor ? anchor.getBoundingClientRect() : {right:40, top:40};
    // Nov 24 2026 (BOARD COLOR SELECTOR opened by double-clicking the board background): with no card open and no anchor there is nothing to sit beside, so the popup is centered.
    var centered=!below && !wr && !cr && !anchor;
    var wsLeft=wr ? ((orc && orc.width<wr.width*0.7) ? orc.right+12 : wr.left) : 0;
    var left= below ? below.left+26 : (wr ? wsLeft : (cr ? cr.left : a.right+14));
    var top = below ? below.top+(wr?4:30) : (wr ? wr.top : (cr ? cr.bottom+8 : a.top-8));   // in the OPTION SPACE a layer steps down only a little, so it stays inside
    left=Math.max(8, Math.min(left, window.innerWidth-280)); top=Math.max(8, Math.min(top, window.innerHeight-120));
    var std=standardBox(level);
    if(std){ left=std.left; top=std.top; centered=false; }
    var w=document.createElement('div'); w.className='fg-gh-pw'; w.style.left=left+'px'; w.style.top=top+'px'; w.style.zIndex=99990+level; w.style.visibility='hidden';
    var card=document.createElement('div'); card.className='fg-gh-pc'; card.setAttribute('data-level', String(level));
    if(std){ card.classList.add('fg-gh-std'); card.style.width=std.width+'px'; card.style.height=std.height+'px'; }
    var head=FGPopupParts.head(fromLabel, title, function(){ closeFrom(level); });   // the ID BAND (controls/popup-parts.js)
    var body=document.createElement('div'); body.className='fg-gh-pb';
    card.appendChild(head); card.appendChild(body); w.appendChild(card); document.body.appendChild(w);
    var entry={el:w, level:level}; stack.push(entry);
    fill(body, entry);
    // Measure the filled popup and pull it back inside the screen if any edge hangs off.
    var r=w.getBoundingClientRect();
    if(centered){ left=(window.innerWidth-r.width)/2; top=(window.innerHeight-r.height)/3; }
    var nl=Math.max(8, Math.min(left, window.innerWidth-r.width-8)), nt=Math.max(8, Math.min(top, window.innerHeight-r.height-8));
    w.style.left=nl+'px'; w.style.top=nt+'px'; w.style.visibility='';
    if(window.FGWindowDrag) FGWindowDrag.attach(card, head, 'gear-hub-'+level);
    document.removeEventListener('keydown', onKey, true); document.addEventListener('keydown', onKey, true);
    document.removeEventListener('mousedown', onOutside, true); document.addEventListener('mousedown', onOutside, true);
    return card;
  }

  // ---- level 1: the Gear is the FEATURES list ----------------------------------------------------------------------------------
  // TWO FOLDERS (Nov 29 2026, Larry: "SETTINGS ID BAND is like a Folder on a computer screen"): the bar reads SETTINGS, then a FEATURES tab and a
  // SYSTEMS tab (controls/systems-list.js). The tab last picked stays until the page is loaded again.
  var TABS=['card-options','systems'], tab=TABS[0];
  function openList(anchor){
    if(!featureOf(tab)) return;
    var card=show(1, 'Settings', '', function(body){ featureOf(tab).body(current, body); }, anchor);
    addTabs(card);
  }
  function addTabs(card){
    var head=card.querySelector('.fg-gh-ph'), mid=head.querySelector('.t'), body=card.querySelector('.fg-gh-pb'), buttons=[];
    head.classList.add('fg-gh-tabbed'); mid.setAttribute('role','tablist');
    function paint(){ buttons.forEach(function(b){ b.el.setAttribute('aria-selected', b.key===tab ? 'true' : 'false'); }); }
    TABS.forEach(function(key){
      var f=featureOf(key); if(!f) return;
      var b=document.createElement('button'); b.type='button'; b.className='fg-gh-tab'; b.setAttribute('role','tab'); b.textContent=f.label;
      b.addEventListener('click', function(e){
        e.stopPropagation();
        if(window.FGCardBackFixedRows && FGCardBackFixedRows.closePopup) FGCardBackFixedRows.closePopup();
        closeFrom(2);
        if(tab===key) return;
        tab=key; paint(); body.textContent=''; f.body(current, body);
      });
      mid.appendChild(b); buttons.push({key:key, el:b});
    });
    paint();
  }
  function open(item, anchor){
    if(!item) return;
    if(anchor && anchor.closest && anchor.closest('.fg-gh-pw')) return;   // a button inside a popup does not close the popup it sits in
    if(stack.length && current && current.id===item.id){ closeFrom(1); return; }   // pushing GEAR again closes the whole stack
    if(window.FGCardBackFixedRows && FGCardBackFixedRows.closePopup) FGCardBackFixedRows.closePopup();
    closeFrom(1); current=item; openAnchor=anchor||null; openList(anchor);
  }
  function close(){ if(window.FGCardBackFixedRows && FGCardBackFixedRows.closePopup) FGCardBackFixedRows.closePopup(); closeFrom(1); }
  function addFeature(f){ if(f && f.key && !featureOf(f.key)) FEATURES.push(f); }   // other files (controls/gear-board-tools.js) add their features here
  // showPopup: any other control that needs the same popup shell (same size, shape, drag and close) asks for it here, e.g. controls/board-color-selector.js.
  function showPopup(level, fromLabel, title, fill, anchor){ return show(level, fromLabel, title, fill, anchor); }
  function closeLevel(level){ closeFrom(level); }
  window.FGGearHub={ open:open, close:close, addFeature:addFeature, showPopup:showPopup, closeLevel:closeLevel, standardBox:standardBox, FEATURES:FEATURES };
})();
