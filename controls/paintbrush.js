/* PAINTBRUSH (Dec 2 2026, Larry: "PAINTBRUSH FEATURE!", "a single click to the face of a card changes it", "The popup lets you choose a minimal set
   of colors to flash through").

   WHAT YOU SEE
   - A round brush button at the right edge of every board. Press it: the PAINTBRUSH popup opens and the brush is on.
   - Check the colors you want; the number on each is its turn. The set is remembered on this device.
   - Each click on a card face gives that card the next color of the set, and after the last one takes the paint off again.
   - Only the card clicked changes: the cards beneath it keep their color. The X (or Escape, or the brush button) turns the brush off.

   - Paintbrush is on the FEATURES LIST: off on a card = the brush leaves it alone; off at the top card = no brush button.

   HOW IT IS SAVED: ideas.child_colors.self = this card's own paint. It never flows down (controls/color-selector.js reads it for the card itself only),
   and the card's other color choices stay as they were underneath. A TOPIC color or RESET in the Color popup takes the paint off.
   Public surface: window.FGPaintbrush  .on()  .off()  .isOn()
   Event: 'fg-card-painted' {detail:{id, childColors}} so a board that keeps its own copy can follow. */
(function(){
  var CARD='.bb-card[data-id], .sc-tile[data-idea-id], [data-header-id]';
  var LEAVE='input, textarea, select, button, a, label, .fg-flag-front-tap, [data-bb-who], .fg-lock-badge';   // things on a face that do their own job
  var KEY='fg-paintbrush-set';
  var panel=null, button=null, queue={};

  function sb(){ return (window.T2T && window.T2T.sb) || null; }
  function palette(){ return (window._sboardColorPalette||[]).slice(0,9); }
  function chosen(){
    try{ var v=JSON.parse(localStorage.getItem(KEY)||'[]'); return Array.isArray(v) ? v.filter(function(c){ return /^#[0-9a-f]{6}$/i.test(c); }) : []; }catch(e){ return []; }
  }
  var set=chosen();
  function keep(){ try{ localStorage.setItem(KEY, JSON.stringify(set)); }catch(e){} }

  function say(text){ var s=panel && panel.querySelector('.fg-paint-say'); if(s) s.textContent=text; }
  function hint(){ say(set.length ? 'Click a card face to paint it.' : 'Pick one or more colors.'); }

  // The next paint after `now`: through the set in order, then none.
  function next(now){
    var i=set.map(function(c){ return c.toLowerCase(); }).indexOf(String(now||'').toLowerCase());
    return i<0 ? set[0] : (set[i+1]||'');
  }
  async function paintCard(id){
    var c=sb(); if(!c) throw new Error('no connection');
    var got=await c.from('ideas').select('child_colors,features').eq('id', id).maybeSingle();
    if(got.error) throw got.error;
    if(!got.data) throw new Error('this card cannot be painted');
    if((','+(got.data.features||'')+',').indexOf(',off-paint,')>=0){ say('Paintbrush is switched off on this card.'); return; }
    var colors=Object.assign({}, got.data.child_colors||{});
    var to=next(colors.self);
    if(to) colors.self=to; else delete colors.self;
    var value=Object.keys(colors).length ? colors : null;
    var r=await c.from('ideas').update({ child_colors:value }).eq('id', id).select('id');
    if(r.error) throw r.error;
    if(!r.data || !r.data.length) throw new Error('you cannot change this card');
    try{ if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, { child_colors:value }); }catch(e){}
    document.dispatchEvent(new CustomEvent('fg-card-painted', { detail:{ id:id, childColors:value } }));
    try{ if(typeof renderSeaBoard==='function' && document.querySelector('.sc-tile, .sc-stack-tile')) renderSeaBoard(true); }catch(e){}
    hint();
  }
  function paint(id){
    if(!set.length){ hint(); return; }
    if(window.FGLockRules && FGLockRules.blocked && FGLockRules.blocked(id,'s')) return;
    // One click after another on the same card is taken in turn.
    queue[id]=(queue[id]||Promise.resolve()).then(function(){ return paintCard(id); })
      .catch(function(e){ console.error('Paintbrush: could not paint', e); say('Could not paint: '+e.message); });
  }

  function cardOf(e){
    var t=e.target; if(!panel || !t || !t.closest) return null;
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return null;
    if(t.closest('.fg-paint-panel, .fg-paint-btn')) return null;
    var el=t.closest(CARD); if(!el) return null;
    var own=t.closest(LEAVE); if(own && el.contains(own) && own!==el) return null;
    return el.getAttribute('data-header-id') || el.getAttribute('data-idea-id') || el.getAttribute('data-id');
  }
  // Capture phase, so a click paints and does not also open, select or travel.
  document.addEventListener('click', function(e){
    var id=cardOf(e); if(!id) return;
    e.preventDefault(); e.stopPropagation(); paint(id);
  }, true);
  document.addEventListener('dblclick', function(e){ if(cardOf(e)){ e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('keydown', function(e){ if(panel && e.key==='Escape'){ e.stopPropagation(); off(); } }, true);

  function injectStyle(){
    if(document.getElementById('fg-paintbrush-style')) return;
    var st=document.createElement('style'); st.id='fg-paintbrush-style';
    st.textContent=
      '.fg-paint-btn{position:fixed;right:6px;top:50%;margin-top:-18px;z-index:99980;width:36px;height:36px;padding:0;border:2px solid #1a3a5c;border-radius:50%;background:#fffdf6;box-shadow:0 3px 10px rgba(0,0,0,.3);font-size:18px;line-height:1;cursor:pointer}'
      +'.fg-paint-btn[aria-pressed="true"]{background:#1e9e4a}'
      +'.fg-paint-panel{--gh-tint:#f3ecd9;position:fixed;right:48px;top:50%;transform:translateY(-50%);z-index:99981;width:190px;box-sizing:border-box;background:#fffdf6;color:#2b2b2b;border:1.5px solid #8a7a4a;border-radius:10px;box-shadow:0 8px 26px rgba(0,0,0,.3);font-family:Georgia,serif;font-size:12px}'
      +'.fg-paint-panel .fg-gh-ph .l,.fg-paint-panel .fg-gh-ph .x{flex:0 0 24px;overflow:hidden;font-size:0}'
      +'.fg-paint-panel .fg-gh-x{font-size:14px}'
      +'.fg-paint-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;padding:9px 10px 6px}'
      +'.fg-paint-sw{height:34px;padding:0;border:1.5px solid rgba(0,0,0,.35);border-radius:7px;cursor:pointer;font:700 13px Georgia,serif;color:#1a3a5c}'
      +'.fg-paint-sw[aria-pressed="true"]{border-color:#1a3a5c;box-shadow:0 0 0 2px #1a3a5c}'
      +'.fg-paint-say{padding:2px 10px 8px;text-align:center;line-height:1.3}';
    document.head.appendChild(st);
  }
  function swatches(grid){
    grid.textContent='';
    palette().forEach(function(color){
      var b=document.createElement('button'); b.type='button'; b.className='fg-paint-sw'; b.style.background=color;
      var at=set.map(function(c){ return c.toLowerCase(); }).indexOf(color.toLowerCase());
      b.setAttribute('aria-pressed', at>=0 ? 'true' : 'false');
      b.setAttribute('aria-label', 'Color '+color);
      b.textContent=at>=0 ? String(at+1) : '';
      b.addEventListener('click', function(e){
        e.stopPropagation();
        if(at>=0) set.splice(at,1); else set.push(color.toLowerCase());
        keep(); swatches(grid); hint();
      });
      grid.appendChild(b);
    });
  }
  function on(){
    if(panel || !window.FGPopupParts) return;
    injectStyle();
    panel=document.createElement('div'); panel.className='fg-paint-panel'; panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','Paintbrush');
    panel.appendChild(FGPopupParts.head('', 'Paintbrush', off));
    var grid=document.createElement('div'); grid.className='fg-paint-grid'; panel.appendChild(grid);
    var s=document.createElement('div'); s.className='fg-paint-say'; panel.appendChild(s);
    panel.addEventListener('click', function(e){ e.stopPropagation(); });
    document.body.appendChild(panel);
    function go(){ set=set.filter(function(c){ return palette().map(function(p){ return p.toLowerCase(); }).indexOf(c)>=0; }); swatches(grid); hint(); }
    if(window.CardPalette && CardPalette.load) CardPalette.load().then(go, go); else go();
    if(button) button.setAttribute('aria-pressed','true');
  }
  function off(){
    if(panel && panel.parentNode) panel.parentNode.removeChild(panel);
    panel=null;
    if(button) button.setAttribute('aria-pressed','false');
  }

  // The brush shows while a board with cards is on screen, and nowhere else.
  function boardShowing(){
    var all=document.querySelectorAll('.bb-card, .sc-tile, .sc-stack-tile');
    for(var i=0;i<all.length;i++){ if(all[i].getClientRects().length && getComputedStyle(all[i]).visibility!=='hidden') return true; }
    return false;
  }
  function watch(){
    var show=boardShowing();
    if(show && !button){
      injectStyle();
      button=document.createElement('button'); button.type='button'; button.className='fg-paint-btn'; button.textContent='🖌️';
      button.title='Paintbrush'; button.setAttribute('aria-label','Paintbrush'); button.setAttribute('aria-pressed','false');
      button.addEventListener('click', function(e){ e.stopPropagation(); if(panel) off(); else on(); });
      document.body.appendChild(button);
    }
    if(button) button.style.display=show ? '' : 'none';
    if(!show && panel) off();
  }
  setInterval(watch, 700);
  window.FGPaintbrush={ on:on, off:off, isOn:function(){ return !!panel; } };
})();
