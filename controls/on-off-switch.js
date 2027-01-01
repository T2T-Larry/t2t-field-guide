/* on-off-switch.js -- Dec 30 2026.
   Larry: "If on is green, should off be red?" -> agreed: green for ON, gray for OFF (red stays for warnings and stops).
   The ONE ON/OFF switch, so every switch looks and behaves the same.

   window.T2TSwitch.make({label, color?, small?, onClick})  -> {el, set(state)}
       state: true (ON), false (OFF) or 'some' (a mix of both).
       The switch only shows the state: onClick does the change and then calls set().
*/
(function(){
  'use strict';
  var GREEN='#1f9d55', GRAY='#7d848e';
  function make(opts){
    var btn=document.createElement('button');
    btn.type='button'; btn.className='t2t-switch'; btn.setAttribute('role','switch');
    var small=!!opts.small;   // Jan 1 2027 (Larry): smaller lettering, so two switches share the TOPIC selector's bottom bar
    btn.style.cssText='display:flex;align-items:center;gap:'+(small?4:8)+'px;white-space:nowrap;min-height:32px;padding:0 '+(small?0:4)+'px;margin:0;background:transparent;border:0;color:'+(opts.color||'inherit')+';font:inherit;font-size:'+(small?12:15)+'px;font-weight:700;cursor:pointer';
    var word=document.createElement('span'); word.textContent=opts.label; word.style.textAlign='left';
    var track=document.createElement('span'); track.style.cssText='position:relative;flex:0 0 auto;width:38px;height:20px;border-radius:10px';
    var knob=document.createElement('span'); knob.style.cssText='position:absolute;top:3px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.4)';
    var state=document.createElement('span'); state.style.cssText='min-width:'+(small?26:42)+'px;text-align:left';
    track.appendChild(knob); btn.appendChild(word); btn.appendChild(track); btn.appendChild(state);
    function set(v){
      var some=v==='some', on=v===true;
      knob.style.left=on?'21px':(some?'12px':'3px');
      track.style.background=on?GREEN:GRAY;
      state.textContent=on?'ON':(some?'SOME':'OFF');
      btn.setAttribute('aria-checked', on?'true':(some?'mixed':'false'));
    }
    set(false);
    if(typeof opts.onClick==='function') btn.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); opts.onClick(); });
    return {el:btn, set:set};
  }
  window.T2TSwitch={ make:make };
})();
