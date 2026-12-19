/* QUICK PICK (was PAINTBRUSH; Dec 2 2026, Larry: "PAINTBRUSH FEATURE!", "a single click to the face of a card changes it", "Popup needs a triple color option",
   "When set by a card, it defaults to all children until turned off, meaning the color choices not the specific color"; Dec 19 2026, Larry: "make QUICK PICK
   (old PAINTBRUSH) a sub-feature on the COLOR panel. Anything to do with color is in the COLOR FEATURE").

   WHAT YOU SEE
   - QUICK PICK sits in the bottom band (the tool bar) of the COLOR popup (controls/color-selector.js, Dec 19 2026): its box is the switch, its name opens QUICK PICK's own popup
     (the nine colors), like any feature. It is no longer on the FEATURES list or the card back's OPTIONS.
   - Picking colors is how it starts: pick up to three of the nine colors; the number on each is its turn. That card and every card beneath it use them
     until a card picks its own.
   - Unpick all of a card's own colors and it goes back to the colors from above; with none anywhere above, clicks are back to normal.
   - Where colors are in use, one click on a card face turns it from the color it shows to the next one, round and round. Only that card changes.
   - Double-click still opens the card. The big title card, linked words, link headers, buttons and badges do their own job.
   - The box beside QUICK PICK is its switch: unchecked on a card = clicks leave it alone (and the cards beneath it). The colors are kept, so checking
     it again brings the clicks straight back.

   HOW IT IS SAVED: ideas.child_colors.set = the colors picked on that card (inherited by everything beneath, paints nothing).
   ideas.child_colors.self = this card's own paint. It never flows down (controls/color-selector.js reads it for the card itself only),
   and the card's other color choices stay as they were underneath. A TOPIC color or RESET in the Color popup takes the paint off.
   The on-off words saved on cards keep the key 'paint' (on-paint / off-paint) so every choice made before the rename carries over.
   Public surface: window.FGPaintbrush  .section(cardId) -> element (the QUICK PICK line of the COLOR popup)  .chooser(cardId) -> element
   .inEffect(cardId) -> colors  .isOff(cardId)  .setOn(cardId, on)
   Event: 'fg-card-painted' {detail:{id, childColors}} so a board that keeps its own copy can follow. */
(function(){
  var CARD='.bb-card[data-id], .sc-tile[data-idea-id], [data-header-id]';
  var LEAVE='input, textarea, select, button, a, label, .fg-lw:not(.fg-lw-off), .fg-flag-front-tap, .fg-ord-tap, [data-bb-who], .fg-lock-badge';   // things on a face that do their own job
  var MOST=3;
  var WAIT=350;   // long enough to hear a second click: a double-click opens the card and paints nothing
  var queue={}, pending={};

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
      lookUp(id).then(function(){ delete asking[id]; follow(); }, function(e){ delete asking[id]; console.warn('Quick Pick: could not read the colors', e); });
    }
    return [];
  }
  function follow(){
    if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
    if(window.FGFeatureView) FGFeatureView.paint();
  }
  function changed(id, value){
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
    await FGCard.change(id, { child_colors:value }, {mustMatch:true, throws:true});
    changed(id, value);
  }
  function isOff(features){ var w=','+(features||'')+','; return w.indexOf(',off-paint,')>=0 || w.indexOf(',idle-paint,')>=0; }
  async function pick(id, set){
    var row=await readCard(id);
    // Picking colors on a card where Quick Pick is off switches it on.
    if(set.length && isOff(row.features) && window.FGCardOptions){ await FGCardOptions.activate(id, 'paint'); row=await readCard(id); }
    var colors=Object.assign({}, row.child_colors||{});
    if(set.length) colors.set=set; else delete colors.set;
    await writeColors(id, colors);
    known={};
  }

  // THE CHOOSER (the feature's popup): the nine colors, pick up to three, numbered in turn.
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
      catch(e){ console.error('Quick Pick: could not save the colors', e); tell('Could not save: '+e.message); }
      busy=false;
    }
    async function load(){
      if(!id){ tell('No card to set colors on here.'); return; }
      busy=true;
      try{
        if(window.CardPalette && CardPalette.load) await CardPalette.load().catch(function(){});
        now=await lookUp(id); draw(); tell(words()); follow();
      }catch(e){ console.error('Quick Pick: could not read the colors', e); tell('Could not read the colors: '+e.message); }
      busy=false;
    }
    load();
    return box;
  }

  function say(text){
    try{ if(document.querySelector('.bb-card') && typeof _bbShowToast==='function') _bbShowToast(text); else if(typeof _sboardShowToast==='function') _sboardShowToast(text); }catch(e){}
  }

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
    if(!sb()) return;
    var set=(await lookUp(id)).set;
    if(!set.length) return;   // no colors picked here or above: the click was an ordinary click
    var row=await readCard(id);
    if(isOff(row.features)) return;
    if(window.FGLockRules && FGLockRules.blocked && FGLockRules.blocked(id,'s')) return;
    var colors=Object.assign({}, row.child_colors||{});
    var to=next(set, colors.self || shown);   // its own paint first: a second click can come before the face is redrawn
    if(to) colors.self=to; else delete colors.self;
    if(to && face) face.style.background=to;   // the face changes at once; the save follows (a failed save is said below and the board redraws as saved)
    await writeColors(id, colors);
    try{ if(typeof renderSeaBoard==='function' && document.querySelector('.sc-tile, .sc-stack-tile')) renderSeaBoard(true); }catch(e){}
  }
  function paint(id, shown, face){
    // One click after another on the same card is taken in turn.
    queue[id]=(queue[id]||Promise.resolve()).then(function(){ return paintCard(id, shown, face); })
      .catch(function(e){ console.error('Quick Pick: could not paint', e); say('Could not paint: '+e.message); try{ if(typeof renderSeaBoard==='function' && document.querySelector('.sc-tile, .sc-stack-tile')) renderSeaBoard(true); }catch(x){} });
  }

  // A header written in italics is a link: a click travels there.
  function isLinkHeader(id){
    try{ var row=(typeof _sboardAllRowsById!=='undefined' && _sboardAllRowsById[id]) || null; return !!(row && window.T2TSubjectLook && T2TSubjectLook.isItalic && T2TSubjectLook.isItalic(row) && row.content_type!=='text'); }catch(e){ return false; }
  }
  function cardOf(e){
    var t=e.target; if(!t || !t.closest) return null;
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return null;
    if(document.body.classList.contains('sb-move-arming')) return null;   // the click is choosing where a card moves to
    if(t.closest('.fg-opt-popup, .fg-back-3x5, .fg-gh-pw')) return null;
    var el=t.closest(CARD); if(!el) return null;
    var own=t.closest(LEAVE); if(own && el.contains(own) && own!==el) return null;
    // A badge or mark on the face with its own pointer does its own job.
    if(t!==el && getComputedStyle(t).cursor==='pointer' && getComputedStyle(el).cursor!=='pointer') return null;
    var id=el.getAttribute('data-header-id') || el.getAttribute('data-idea-id') || el.getAttribute('data-id');
    if(!id || id==='__topic__') return null;   // the big title card keeps opening the topic list
    if(el.getAttribute('data-header-id') && !el.getAttribute('data-idea-id') && isLinkHeader(id)) return null;
    return { id:id, el:el };
  }
  // The click is only listened to, never taken: selecting, lassoing and opening work as before.
  var pressed=null;
  document.addEventListener('pointerdown', function(e){ pressed={ at:Date.now(), x:e.clientX, y:e.clientY }; }, true);
  document.addEventListener('click', function(e){
    var hit=cardOf(e); if(!hit) return;
    clearTimeout(pending[hit.id]); delete pending[hit.id];
    var down=pressed; pressed=null;
    if(e.detail>1 || (down && (Date.now()-down.at>450 || Math.abs(e.clientX-down.x)+Math.abs(e.clientY-down.y)>8))) return;   // a double-click, a press held to peek, or a drag
    var shown=shownOn(hit.el);
    pending[hit.id]=setTimeout(function(){ delete pending[hit.id]; paint(hit.id, shown, hit.el); }, WAIT);
  }, true);
  document.addEventListener('dblclick', function(e){
    var hit=cardOf(e); if(hit){ clearTimeout(pending[hit.id]); delete pending[hit.id]; }
  }, true);

  function injectStyle(){
    if(document.getElementById('fg-paintbrush-style')) return;
    var st=document.createElement('style'); st.id='fg-paintbrush-style';
    st.textContent=
      '.fg-paint-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:2px 0 3px}'
      +'.fg-paint-sw{height:22px;padding:0;border:1.5px solid rgba(0,0,0,.35);border-radius:7px;cursor:pointer;font:700 13px Georgia,serif;color:#1a3a5c}'
      +'.fg-paint-sw[aria-pressed="true"]{border-color:#1a3a5c;box-shadow:0 0 0 2px #1a3a5c}'
      +'.fg-quick-section{margin-top:6px;padding-top:5px;border-top:1px solid rgba(0,0,0,.18)}'
      +'.fg-view>.fg-quick-section{margin:0 0 0 4px;padding:0;border:0;flex:0 0 auto}'   // seated in the bottom band (controls/popup-parts.js)
      +'.fg-view:has(>.fg-quick-section){justify-content:flex-start}'   // the band reads left to right, so RESET (lower right) never meets it
      +'.fg-view .fg-quick-head{gap:4px;font-size:calc(9.5px * var(--fg-text-scale,1));letter-spacing:.5px;white-space:nowrap}'
      +'.fg-quick-head{display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:700;font-size:calc(11px * var(--fg-text-scale,1));letter-spacing:.2px}'
      +'.fg-quick-head input{margin:0;width:13px;height:13px;cursor:pointer;accent-color:#1e9e4a}'
      +'.fg-paint-say{padding:0 0 3px;text-align:center;line-height:1.3;font-size:calc(11px * var(--fg-text-scale,1))}';
    document.head.appendChild(st);
  }
  // THE CHECK ON THE OPTIONS LIST (Dec 11 2026, Larry: "Uncheck the PAINTBRUSH feature on a card to turn off the ability to change colors from the
  // front of the card", and "same rule for all features. One tree. One rule. One code."). It goes through the shared option writers, so off and on reach
  // this card and every card beneath it like any other feature; paintCard above leaves a card alone while its off word is there. The colors picked here
  // or above are kept, so checking it again brings the brush straight back.
  function isHeldOff(id){ var C=window.FGCardOptions; return !!(id && C && C.isOffFeature && C.isOffFeature(id,'paint')); }
  async function setOn(id, on){
    var C=window.FGCardOptions; if(!id || !C) throw new Error('not available here');
    await (on ? C.use(id,'paint') : C.rest(id,'paint'));
    follow();
  }
  // THE QUICK PICK BOX OF THE COLOR POPUP'S BOTTOM BAND (Dec 19 2026): its switch and its name. The name opens QUICK PICK's own popup (the nine colors), like any feature.
  function section(id){
    injectStyle();
    var wrap=document.createElement('div'); wrap.className='fg-quick-section';
    var head=document.createElement('label'); head.className='fg-quick-head';
    var cb=document.createElement('input'); cb.type='checkbox';
    var name=document.createElement('span'); name.textContent='QUICK PICK';
    head.appendChild(cb); head.appendChild(name);
    wrap.appendChild(head);
    var busy=false;
    function sync(){
      if(!id){ cb.checked=false; return; }
      lookUp(id).then(function(){ cb.checked=!isHeldOff(id) && inEffect(id).length>0; }, function(){ cb.checked=false; });
    }
    // The name opens the popup; the box switches it.
    name.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if(window.FGFeaturePlace) FGFeaturePlace.open('paint', 1); });
    cb.addEventListener('click', function(e){ e.stopPropagation(); });
    cb.addEventListener('change', async function(){
      if(busy || !id){ return; }
      if(window.FGLockRules && FGLockRules.blocked && FGLockRules.blocked(id,'s')){ sync(); return; }
      busy=true;
      var want=cb.checked;
      try{
        await setOn(id, want);
        if(want && !(await lookUp(id)).set.length && window.FGFeaturePlace) FGFeaturePlace.open('paint', 1);   // no colors yet: the popup to pick them
      }catch(err){ console.error('Quick Pick: could not switch it', err); }
      busy=false; sync();
    });
    function follow2(){
      if(!wrap.isConnected){ document.removeEventListener('fg-card-painted', follow2); return; }
      sync();
    }
    document.addEventListener('fg-card-painted', follow2);
    sync();
    return wrap;
  }
  window.FGPaintbrush={ section:section, chooser:chooser, inEffect:inEffect, isOff:isHeldOff, setOn:setOn };
})();
