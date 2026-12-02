/* PAINTBRUSH (Dec 2 2026, Larry: "PAINTBRUSH FEATURE!", "a single click to the face of a card changes it", "The popup lets you choose a minimal set
   of colors to flash through", then: "Popup needs a triple color option", "When set by a card, it defaults to all children until turned off, meaning the
   color choices not the specific color").

   WHAT YOU SEE
   - A round brush button at the right edge of every board. Press it: the PAINTBRUSH panel opens and the brush is on.
   - Pick up to three of the nine colors; the number on each is its turn. The panel sets them for the board on screen; the feature's popup on a card
     back (the same chooser) sets them for that card. Either way every card beneath uses them until it picks its own.
   - Unpick all of a card's own colors and it goes back to the colors from above.
   - Each click on a card face turns it from the color it shows to the next of its colors, round and round.
   - Only the card clicked changes: the cards beneath it keep their color. The X (or Escape, or the brush button) turns the brush off.
   - Where colors are in use, Paintbrush is a checked OPTION on the card back (VIEW in its popup: BACK or SETTINGS only).
   - Paintbrush is on the FEATURES LIST: off on a card = the brush leaves it alone; off at the top card = no brush button.

   HOW IT IS SAVED: ideas.child_colors.set = the colors picked on that card (inherited by everything beneath, paints nothing).
   ideas.child_colors.self = this card's own paint. It never flows down (controls/color-selector.js reads it for the card itself only),
   and the card's other color choices stay as they were underneath. A TOPIC color or RESET in the Color popup takes the paint off.
   Public surface: window.FGPaintbrush  .on()  .off()  .isOn()  .chooser(cardId) -> element  .inEffect(cardId) -> colors
   Event: 'fg-card-painted' {detail:{id, childColors}} so a board that keeps its own copy can follow. */
(function(){
  var CARD='.bb-card[data-id], .sc-tile[data-idea-id], [data-header-id]';
  var LEAVE='input, textarea, select, button, a, label, .fg-flag-front-tap, [data-bb-who], .fg-lock-badge';   // things on a face that do their own job
  var MOST=3;
  var panel=null, button=null, queue={}, panelFor=null;

  function sb(){ return (window.T2T && window.T2T.sb) || null; }
  function palette(){ return (window._sboardColorPalette||[]).slice(0,9); }
  function clean(v){ return (Array.isArray(v) ? v : []).filter(function(c){ return /^#[0-9a-f]{6}$/i.test(c); }).map(function(c){ return c.toLowerCase(); }).slice(0,MOST); }

  // ---- the colors a card uses: its own pick, or the nearest one above it --------------------------------------------------------
  var paths={};   // card -> the ids walked last time, so the next look is one question to the database
  var known={}, asking={};
  // The way up from a card as the board on screen already holds it, so the database is asked once and not once per level.
  function pathFromBoard(id){
    var rows=null; try{ rows=(typeof _sboardAllRowsById!=='undefined' && _sboardAllRowsById) || window._sboardAllRowsById; }catch(e){}
    var out=[], seen={}, at=id;
    while(rows && at && rows[at] && !seen[at]){ seen[at]=true; out.push(at); at=rows[at].cluster_id; }
    if(at && out.length && !seen[at]) out.push(at);
    return out.length ? out : null;
  }
  async function lookUp(id){
    var c=sb(); if(!c) throw new Error('no connection');
    var rows={}, path=paths[id] || pathFromBoard(id);
    if(path){
      var all=await c.from('ideas').select('id,cluster_id,child_colors').in('id', path);
      if(all.error) throw all.error;
      (all.data||[]).forEach(function(r){ rows[r.id]=r; });
    }
    var at=id, walked=[], seen={}, set=[], from=null;
    while(at && !seen[at]){
      seen[at]=true;
      var row=rows[at];
      if(!row){
        var one=await c.from('ideas').select('id,cluster_id,child_colors').eq('id', at).maybeSingle();
        if(one.error) throw one.error;
        row=one.data;
      }
      if(!row) break;
      walked.push(at);
      var own=clean(row.child_colors && row.child_colors.set);
      if(own.length && !from){ set=own; from=at; }
      at=row.cluster_id;
    }
    paths[id]=walked;
    known[id]={ set:set, from:from };
    return known[id];
  }
  // For the card back, which cannot wait: what is known now, looked up (and the card back repainted) when it is not yet.
  function inEffect(id){
    if(!id) return [];
    if(known[id]) return known[id].set;
    if(!asking[id] && sb()){
      asking[id]=true;
      lookUp(id).then(function(){ delete asking[id]; follow(); }, function(e){ delete asking[id]; console.warn('Paintbrush: could not read the colors', e); });
    }
    return [];
  }
  function follow(){
    if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
    if(window.FGFeatureView) FGFeatureView.paint();
  }
  function changed(id, value){
    try{ if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, { child_colors:value }); }catch(e){}
    document.dispatchEvent(new CustomEvent('fg-card-painted', { detail:{ id:id, childColors:value } }));
  }
  async function readCard(id){
    var got=await sb().from('ideas').select('child_colors,features').eq('id', id).maybeSingle();
    if(got.error) throw got.error;
    if(!got.data) throw new Error('this card cannot be changed');
    return got.data;
  }
  async function writeColors(id, colors){
    var value=Object.keys(colors).length ? colors : null;
    var r=await sb().from('ideas').update({ child_colors:value }).eq('id', id).select('id');
    if(r.error) throw r.error;
    if(!r.data || !r.data.length) throw new Error('you cannot change this card');
    changed(id, value);
  }
  function isOff(features){ return (','+(features||'')+',').indexOf(',off-paint,')>=0; }
  async function pick(id, set){
    var row=await readCard(id);
    // Picking colors on a card where Paintbrush is off switches it on.
    if(set.length && isOff(row.features) && window.FGCardOptions){ await FGCardOptions.set(id, 'paint', true); row=await readCard(id); }
    var colors=Object.assign({}, row.child_colors||{});
    if(set.length) colors.set=set; else delete colors.set;
    await writeColors(id, colors);
    known={};
  }

  // THE ONE CHOOSER (the floating panel and the feature's popup): the nine colors, pick up to three, numbered in turn.
  function chooser(id){
    injectStyle();
    var box=document.createElement('div'); box.className='fg-paint-choose';
    var grid=document.createElement('div'); grid.className='fg-paint-grid'; box.appendChild(grid);
    var line=document.createElement('div'); line.className='fg-paint-say'; box.appendChild(line);
    var now={ set:[], from:null }, busy=false;
    function tell(t){ line.textContent=t; }
    function words(){
      if(!now.set.length) return 'Pick up to three colors.';
      return now.from===id ? 'Used here and on every card beneath.' : 'These colors come from a card above.';
    }
    function draw(){
      grid.textContent='';
      palette().forEach(function(color){
        var low=color.toLowerCase(), at=now.set.indexOf(low);
        var b=document.createElement('button'); b.type='button'; b.className='fg-paint-sw'; b.style.background=color;
        b.setAttribute('aria-pressed', at>=0 ? 'true' : 'false');
        b.setAttribute('aria-label', 'Color '+color);
        b.textContent=at>=0 ? String(at+1) : '';
        b.addEventListener('click', function(e){ e.stopPropagation(); toggle(low); });
        grid.appendChild(b);
      });
    }
    async function toggle(color){
      if(busy) return;
      if(window.FGLockRules && FGLockRules.blocked && FGLockRules.blocked(id,'s')) return;
      var set=now.set.slice(), at=set.indexOf(color);
      if(at>=0) set.splice(at,1); else if(set.length>=MOST){ tell('Three at most. Unpick one first.'); return; } else set.push(color);
      busy=true;
      try{ await pick(id, set); now=await lookUp(id); draw(); tell(words()); follow(); }
      catch(e){ console.error('Paintbrush: could not save the colors', e); tell('Could not save: '+e.message); }
      busy=false;
    }
    async function load(){
      if(!id){ tell('No card to set colors on here.'); return; }
      busy=true;
      try{
        if(window.CardPalette && CardPalette.load) await CardPalette.load().catch(function(){});
        now=await lookUp(id); draw(); tell(words()); follow();
      }catch(e){ console.error('Paintbrush: could not read the colors', e); tell('Could not read the colors: '+e.message); }
      busy=false;
    }
    load();
    return box;
  }

  function say(text){ var s=panel && panel.querySelector('.fg-paint-say'); if(s) s.textContent=text; }

  // The color a card face is showing now, as #rrggbb.
  function shownOn(el){
    var m=el && getComputedStyle(el).backgroundColor.match(/^rgba?\((\d+), (\d+), (\d+)/);
    return m ? '#'+[m[1],m[2],m[3]].map(function(n){ return ('0'+(+n).toString(16)).slice(-2); }).join('') : '';
  }
  // The color after the one the card shows, round and round (Dec 2 2026, Larry: "If it is pink, it should turn to blue or the next color selected").
  // With one color picked, a card already painted with it gives the paint back.
  function next(set, now){
    var i=set.indexOf(String(now||'').toLowerCase()), to=i<0 ? set[0] : set[(i+1)%set.length];
    return to===String(now||'').toLowerCase() ? '' : to;
  }
  async function paintCard(id, shown, face){
    if(!sb()) throw new Error('no connection');
    var both=await Promise.all([readCard(id), lookUp(id)]), row=both[0], set=both[1].set;
    if(isOff(row.features)){ say('Paintbrush is switched off on this card.'); return; }
    if(!set.length){ say('Pick up to three colors first.'); return; }
    var colors=Object.assign({}, row.child_colors||{});
    var to=next(set, colors.self || shown);   // its own paint first: a second click can come before the face is redrawn
    if(to) colors.self=to; else delete colors.self;
    if(to && face) face.style.background=to;   // the face changes at once; the save follows (a failed save is said below and the board redraws as saved)
    await writeColors(id, colors);
    try{ if(typeof renderSeaBoard==='function' && document.querySelector('.sc-tile, .sc-stack-tile')) renderSeaBoard(true); }catch(e){}
  }
  function paint(id, shown, face){
    if(window.FGLockRules && FGLockRules.blocked && FGLockRules.blocked(id,'s')) return;
    // One click after another on the same card is taken in turn.
    queue[id]=(queue[id]||Promise.resolve()).then(function(){ return paintCard(id, shown, face); })
      .catch(function(e){ console.error('Paintbrush: could not paint', e); say('Could not paint: '+e.message); try{ if(typeof renderSeaBoard==='function' && document.querySelector('.sc-tile, .sc-stack-tile')) renderSeaBoard(true); }catch(x){} });
  }

  function cardOf(e){
    var t=e.target; if(!panel || !t || !t.closest) return null;
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return null;
    if(t.closest('.fg-paint-panel, .fg-paint-btn, .fg-opt-popup')) return null;
    var el=t.closest(CARD); if(!el) return null;
    var own=t.closest(LEAVE); if(own && el.contains(own) && own!==el) return null;
    var id=el.getAttribute('data-header-id') || el.getAttribute('data-idea-id') || el.getAttribute('data-id');
    // The big title card wears a stand-in name; it is the card whose board is on screen.
    id=id==='__topic__' ? boardCard() : id;
    return id ? { id:id, el:el } : null;
  }
  // Capture phase, so a click paints and does not also open, select or travel.
  document.addEventListener('click', function(e){
    var hit=cardOf(e); if(!hit) return;
    e.preventDefault(); e.stopPropagation(); paint(hit.id, shownOn(hit.el), hit.el);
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
      +'.fg-paint-say{padding:2px 10px 8px;text-align:center;line-height:1.3}'
      +'.fg-opt-popup .fg-paint-grid{padding:2px 0 3px;gap:5px}'
      +'.fg-opt-popup .fg-paint-sw{height:22px}'
      +'.fg-opt-popup .fg-paint-say{padding:0 0 3px;font-size:calc(11px * var(--fg-text-scale,1))}';
    document.head.appendChild(st);
  }
  function showing(sel){
    var all=document.querySelectorAll(sel);
    for(var i=0;i<all.length;i++){ if(all[i].getClientRects().length && getComputedStyle(all[i]).visibility!=='hidden') return true; }
    return false;
  }
  // The card whose board is on screen: the panel's colors are set there.
  function boardCard(){
    if(showing('.bb-card')) return (typeof _bbCurrentTopicHeaderId!=='undefined' && _bbCurrentTopicHeaderId) || null;
    return (window.T2TShared && T2TShared.currentTopicId) || null;
  }
  function fill(){
    var id=boardCard(); if(!panel || (panelFor===id && panel.querySelector('.fg-paint-choose'))) return;
    var old=panel.querySelector('.fg-paint-choose'); if(old) old.remove();
    panelFor=id; panel.appendChild(chooser(id));
  }
  function on(){
    if(panel || !window.FGPopupParts) return;
    injectStyle();
    panel=document.createElement('div'); panel.className='fg-paint-panel'; panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','Paintbrush');
    panel.appendChild(FGPopupParts.head('', 'Paintbrush', off));
    panel.addEventListener('click', function(e){ e.stopPropagation(); });
    document.body.appendChild(panel);
    fill();
    if(button) button.setAttribute('aria-pressed','true');
  }
  function off(){
    if(panel && panel.parentNode) panel.parentNode.removeChild(panel);
    panel=null; panelFor=null;
    if(button) button.setAttribute('aria-pressed','false');
  }

  // The brush shows while a board with cards is on screen, and nowhere else.
  function boardShowing(){ return showing('.bb-card, .sc-tile, .sc-stack-tile'); }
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
    if(!show && panel) off(); else if(panel) fill();
  }
  setInterval(watch, 700);
  window.FGPaintbrush={ on:on, off:off, isOn:function(){ return !!panel; }, chooser:chooser, inEffect:inEffect };
})();
