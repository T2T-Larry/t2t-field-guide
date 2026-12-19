// popup-parts.js -- Nov 27 2026. ONE place for the pieces every feature popup shares (Larry: "One tree. One code whenever possible.").
//   .head(type, title, onClose)   the popup's ID BAND: TYPE, TITLE, ✕ (Larry: "Need popup ID BAND header like COLOR popup"; Dec 1 2026: "read TYPE,
//                                    TITLE, X"). TYPE is Feature, System or Settings; the TITLE follows the board (controls/popup-about.js .band)
//   .list(columns)               a popup's checklist, centered in the popup (Larry: "Center checklist on popup card")
//   .check(label, title) -> {row, box}   a checklist line: green check = on, no check = off (Larry: "Make on-off a checklist")
//   .reset(onReset, title) -> {row, button, paint(atDefault)}   RESET as a BUTTON in a foot row, lower right on every panel, right of VIEW (Dec 9 2026, Larry:
//                                    "RESET should be a button ... common location on all panels ... lower right"; it was a checklist line before). A click puts back
//                                    what the card above sets; dimmed and inert where nothing was changed. It moves itself into the popup's VIEW strip, to the right of VIEW; append .row to the popup body.
//   .box(input)                  the same green check box anywhere else, e.g. a card's OPTIONS list (Larry: "use same style checkbox ... as on popup")
//   .chip(label, title)          a small button that lights green when chosen (aria-pressed): the VIEW foot and the date format row
(function(){
  function injectStyle(){
    if(document.getElementById('fg-popup-parts-style')) return;
    var st=document.createElement('style'); st.id='fg-popup-parts-style';
    st.textContent=''
      // The ID BAND, tinted by the popup's level, on the Gear's popups (controls/gear-hub.js) and the feature popups alike.
      +'.fg-gh-pc,.fg-opt-popup{--gh-tint:#f3ecd9}'
      +'.fg-gh-pc[data-level="2"],.fg-opt-popup[data-level="2"]{--gh-tint:#dce8f5}'
      +'.fg-gh-pc[data-level="3"],.fg-gh-pc[data-level="4"],.fg-opt-popup[data-level="3"],.fg-opt-popup[data-level="4"]{--gh-tint:#dcefdf}'
      +'.fg-gh-ph{display:flex;align-items:center;justify-content:space-between;padding:4px 8px 3px 10px;border-bottom:1px solid var(--bb-accent,#8a7a4a);border-radius:9px 9px 0 0;background:var(--gh-tint);font-size:calc(11px * var(--fg-text-scale,1));font-weight:700;letter-spacing:1px;text-transform:uppercase;user-select:none}'
      +'.fg-gh-ph .l{flex:0 0 62px;text-align:left;opacity:.75}'
      +'.fg-gh-ph .t{flex:1;text-align:center}'
      +'.fg-gh-ph .x{flex:0 0 62px;text-align:right}'
      +'.fg-gh-x{background:none;border:0;cursor:pointer;font-size:14px;line-height:1;padding:0 2px;color:inherit}'
      // In a feature popup the band runs edge to edge.
      +'.fg-opt-popup>.fg-gh-ph{flex:0 0 auto;margin:0 -12px 3px;padding-top:2px;padding-bottom:1px;border-radius:8px 8px 0 0}'
      +'.fg-pop-check{display:flex;align-items:center;gap:7px;min-height:25px;margin:0;cursor:pointer;font-weight:700;letter-spacing:.5px}'
      +'.fg-pop-check input{margin:0;cursor:pointer}'
      // Green, over the one-look rule for check boxes (style/style.css), which sets size and shape for the whole Field Guide.
      +'input.fg-green-box[type=checkbox]{accent-color:#1e9e4a !important}'
      // Gray: in use, on the back only (the three checks of a card's OPTIONS list).
      +'input.fg-green-box[type=checkbox][data-fg-three="gray"]{accent-color:#8c8c8c !important}'
      +'button.fg-reset-arrow{margin-right:6px;font-size:15px;font-weight:700;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'
      +'button.fg-reset-arrow[hidden]{display:none}'
      +'.fg-gh-ph>.x{position:relative}'
      +'.fg-reset-say{position:absolute;right:0;top:100%;z-index:5;white-space:nowrap;padding:3px 7px;border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:6px;background:#fff;color:#2b2b2b;font-size:calc(10px * var(--fg-text-scale,1));letter-spacing:0;text-transform:none}'
      // The checklist sits in the middle of the popup, its boxes lined up under one another.
      +'.fg-opt-pop-body:has(>.fg-pop-list),.fg-gh-pb:has(>.fg-pop-list){display:flex;flex-direction:column}'
      +'.fg-pop-list{flex:1 0 auto;display:grid;grid-template-columns:auto;justify-content:center;align-content:center;column-gap:26px}'
      +'.fg-pop-list.two{grid-template-columns:auto auto}'
      // A choice button, green when chosen.
      +'button.fg-pop-chip{box-sizing:border-box;height:calc(18px * var(--fg-text-scale,1));min-height:0;margin:0;padding:0 6px;border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:5px;background:#fff;color:#2b2b2b;font-family:inherit;font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;line-height:1;white-space:nowrap;cursor:pointer}'
      +'button.fg-pop-chip[aria-pressed="true"]{background:#dcefdf;border-color:#1e9e4a;color:#1d5e34}'
      // RESET: the same button on every panel, lower right, to the right of VIEW (it moves into the VIEW strip; controls/feature-view.js).
      +'.fg-reset-foot{display:flex;justify-content:flex-end;align-self:stretch;grid-column:1/-1;width:100%;margin:2px 0 0}'
      +'.fg-view>.fg-reset-foot{position:absolute;right:10px;top:0;bottom:0;width:auto;margin:0;align-items:center;align-self:auto}'
      +'.fg-opt-popup .fg-view>.fg-reset-foot{right:12px}'
      +'button.fg-reset-btn{padding:0 9px;letter-spacing:.5px}'
      +'button.fg-reset-btn:disabled{opacity:.4;cursor:default}'
      // A panel whose whole body is one short checklist (A-Z): the checklist sits in the middle of the panel.
      +'.fg-opt-pop-body:has(.fg-az-center){display:flex;flex-direction:column}'
      +'.fg-place-stack:has(>.fg-az-center){display:flex;flex-direction:column;flex:1;align-self:stretch;align-items:center;justify-content:center}'
      // A checklist of two or three short items: centered, smaller, regular weight (A-Z, Dec 9 2026).
      +'.fg-pop-list.small .fg-pop-check{font-weight:400;font-size:calc(11px * var(--fg-text-scale,1));letter-spacing:0;min-height:22px}';
    document.head.appendChild(st);
  }
  function head(type, title, onClose){
    injectStyle();
    var h=document.createElement('div'); h.className='fg-gh-ph';
    h.innerHTML='<span class="l"></span><span class="t"></span><span class="x"></span>';
    h.querySelector('.l').textContent=type; h.querySelector('.t').textContent=title;
    var x=document.createElement('button'); x.type='button'; x.className='fg-gh-x'; x.textContent='✕'; x.title='Close'; x.setAttribute('aria-label','Close');
    x.onclick=function(e){ e.stopPropagation(); onClose(); };
    h.querySelector('.x').appendChild(x);
    return h;
  }
  function box(input){
    injectStyle();
    input.classList.remove('fg-tri'); input.classList.add('fg-green-box');
    return input;
  }
  function list(columns){
    injectStyle();
    var d=document.createElement('div'); d.className='fg-pop-list'+(columns===2 ? ' two' : '');
    return d;
  }
  function check(label, title){
    var row=document.createElement('label'); row.className='fg-pop-check'; if(title) row.title=title;
    var cb=document.createElement('input'); cb.type='checkbox'; box(cb);
    var words=document.createElement('span'); words.textContent=label;
    row.appendChild(cb); row.appendChild(words);
    row.addEventListener('click', function(e){ e.stopPropagation(); });
    return { row:row, box:cb };
  }
  // RESET (Dec 9 2026, Larry: "RESET should be a button ... in a common location on all panels ... lower right corner"). One button, built once here,
  // so every panel (A-Z, Text, Color, ...) has it in the same place: the foot row of the popup body, pushed to the right. It is dimmed and does
  // nothing while there is nothing to put back.
  function reset(onReset, title){
    injectStyle();
    var row=document.createElement('div'); row.className='fg-reset-foot';
    var b=document.createElement('button'); b.type='button'; b.className='fg-pop-chip fg-reset-btn'; b.textContent='RESET';
    b.title=title || 'After a change here, puts back what the card above sets';
    var changed=false;
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if(changed) onReset(); });
    row.appendChild(b);
    // Lower right, to the right of VIEW: once the popup is on the page, the button moves into its VIEW strip. A popup with no strip keeps it at the foot of its body.
    function seat(){
      var pop=row.closest('.fg-opt-popup, .fg-gh-pw'), strip=pop && pop.querySelector('.fg-view');
      if(strip && row.parentNode!==strip){ if(getComputedStyle(strip).position==='static') strip.style.position='relative'; strip.appendChild(row); }
    }
    [0,150,600].forEach(function(t){ setTimeout(seat, t); });
    return { row:row, button:b, paint:function(atDefault){ changed=!atDefault; b.disabled=atDefault; b.setAttribute('aria-disabled', atDefault ? 'true' : 'false'); setTimeout(seat, 0); } };
  }
  // THE BOTTOM BAND (Dec 19 2026, Larry: QUICK PICK "into the tool bar"): any small control a panel wants in the band beside the switch and RESET is seated here, the
  // same way RESET is. A panel with no band keeps it where it was built.
  function seat(el){
    function go(){
      var pop=el.closest('.fg-opt-popup, .fg-gh-pw'), bar=pop && pop.querySelector('.fg-view');
      if(bar && el.parentNode!==bar){ bar.insertBefore(el, bar.querySelector('.fg-reset-foot')); }
    }
    [0,150,600].forEach(function(t){ setTimeout(go, t); });
    return el;
  }
  function chip(label, title){
    injectStyle();
    var b=document.createElement('button'); b.type='button'; b.className='fg-pop-chip'; b.textContent=label; if(title) b.title=title;
    b.setAttribute('aria-pressed','false');
    return b;
  }
  // ↺ (Dec 4 2026, Larry: a reset icon rather than saying RESET, with a hover that names the source). It shows only on a card with its own choice.
  // A phone has no hover: press and hold shows the same words, and that press does not reset.
  function undoArrow(onReset){
    injectStyle();
    var b=document.createElement('button'); b.type='button'; b.className='fg-gh-x fg-reset-arrow'; b.textContent='↺'; b.hidden=true;
    var timer=null, held=false, bubble=null;
    function clear(){ clearTimeout(timer); timer=null; }
    function hide(){ if(bubble){ bubble.remove(); bubble=null; } }
    b.addEventListener('pointerdown', function(e){
      held=false; if(e.pointerType==='mouse') return;
      clear(); timer=setTimeout(function(){
        held=true; hide(); bubble=document.createElement('span'); bubble.className='fg-reset-say'; bubble.textContent=b.title;
        b.parentNode.appendChild(bubble); setTimeout(hide, 2500);
      }, 500);
    });
    ['pointerup','pointercancel','pointerleave'].forEach(function(n){ b.addEventListener(n, clear); });
    b.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if(held){ held=false; return; } hide(); onReset(); });
    return { button:b, paint:function(show, from){
      b.hidden=!show; b.title='Reset: from '+from; b.setAttribute('aria-label', b.title); if(!show) hide();
    } };
  }
  window.FGPopupParts={ head:head, list:list, check:check, reset:reset, seat:seat, box:box, chip:chip, undoArrow:undoArrow };
})();
