/* POPUP ABOUT -- what a popup is for, read from the MASTER board (Nov 30 2026, Larry: "Every popup needs an eyebrow(?) elevator description before the
   panel options" and "EVERY FEATURE and SYSTEM needs a clear description in VISION and a POPUP for SETTINGS ... the panels and hubs should be in place
   now").

   WHAT YOU SEE, on every Feature, System and Settings popup
   - THE ELEVATOR LINE: one line under the title bar, above the choices. It is the CONTENTS of that card under FEATURES LIST or SYSTEMS LIST (Settings:
     the SETTINGS card under WEBSITE > SYSTEMS). A card that is a link shows its home's line. Edit it on the board and the popup follows.
   - THE HUB (Features and Systems): at the foot of the popup, one button for each header under that card, and CARDS for the cards sitting directly under
     it. A button opens a page over the popup to read; its ✕, Escape or a click outside steps back. Editing stays on the board. A header with nothing
     under it is dimmed. In a popup too full to show the buttons, they fold into one MORE button beside the line.
   - NO SLIDER: a popup still too full for its line and its choices grows upward by what is missing (up to GROW), keeping its foot where it was.
   - THE LIGHTBULB: beside the line, only when a header named TIPS under that card holds something. It is gone while Tips & Trivia is unchecked on the card.
   - Hover bubbles stay for what a control does.

   HOW IT IS READ: the database hands the lines to every active member (popup_abouts(), database-changes/2026-11-30 popup abouts.sql); this device
   remembers the last answer. The headers and cards under them are read as the person signed in, so each member sees only what they may already see.
   HOW IT IS BUILT (one tree, one code): each popup shell asks once, here: the feature popup (briefing-board/card-back-fixed-rows.js) and the Gear's popup
   (controls/gear-hub.js, controls/feature-place.js). A feature or system added to its list gets all of this with nothing more to build.
   Public surface: window.FGPopupAbout  .dress(popup, scrollingBody, 'Feature' | 'System' | 'Settings', name) */
(function(){
  var CACHE='fg-popup-abouts';
  var KINDS={ feature:1, system:1, settings:1 };
  var RESERVED=['new','new additions','parking lot','trash','archived'];
  var GROW=44;   // the most a popup grows past the standard box
  var COLS='id,cluster_id,content_type,subject,text_content,idea_text,home_id,storyboard_kind,sort_order,is_note';
  var rows=[], loading=null;
  try{ var saved=JSON.parse(localStorage.getItem(CACHE)); if(Array.isArray(saved)) rows=saved; }catch(e){}

  function client(){ return (window.T2T && window.T2T.sb) || null; }
  function low(s){ return String(s||'').trim().toLowerCase(); }
  function make(tag, cls, text){ var n=document.createElement(tag); if(cls) n.className=cls; if(text) n.textContent=text; return n; }
  function button(cls, text, title){ var b=make('button', cls, text); b.type='button'; if(title) b.title=title; return b; }

  // ---- the lines --------------------------------------------------------------------------------------------------------------
  function load(){
    if(loading) return loading;
    var c=client(); if(!c || !c.rpc) return Promise.resolve();
    loading=Promise.resolve(c.rpc('popup_abouts')).then(function(r){
      if(!r || r.error || !r.data || !r.data.length) return;
      rows=r.data;
      try{ localStorage.setItem(CACHE, JSON.stringify(rows)); }catch(e){}
    }).catch(function(e){ console.warn('Popup descriptions: could not read them', e); }).then(function(){ loading=null; });
    return loading;
  }
  // The card a popup belongs to, by its name on the board. A name that moved between the two lists is still found.
  function find(kind, name){
    var same=rows.filter(function(r){ return kind==='settings' ? r.kind==='settings' : (r.kind!=='settings' && low(r.name)===low(name)); });
    return same.filter(function(r){ return r.kind===kind; })[0] || same[0] || null;
  }

  // ---- the cards under a feature or system ------------------------------------------------------------------------------------
  async function select(column, ids){
    var c=client(); if(!c) throw new Error('Not signed in.');
    var r=await c.from('ideas').select(COLS).in(column, ids).order('sort_order');
    if(r.error) throw r.error;
    return r.data || [];
  }
  // What a board shows here: VISION cards and headers. Tasks, notes, pictures and the automatic headers are left out.
  function readable(x){
    if(x.content_type==='task' || x.content_type==='image' || x.is_note) return false;
    if((x.storyboard_kind||'IDEA')!=='IDEA') return false;
    return !(x.content_type==='header' && (RESERVED.indexOf(low(x.subject))>=0 || RESERVED.indexOf(low(x.text_content))>=0));
  }
  function firstLine(s){ return String(s||'').trim().split('\n')[0]; }
  // Everything one level under a card: its headers and its own cards, a link shown as its home.
  async function under(parentId){
    var kids=(await select('cluster_id', [parentId])).filter(readable);
    var homeIds=kids.map(function(k){ return k.home_id; }).filter(Boolean), homes={};
    if(homeIds.length) (await select('id', homeIds)).forEach(function(h){ homes[h.id]=h; });
    var out={ headers:[], cards:[] }, seen={}; seen[parentId]=true;
    kids.forEach(function(k){
      var h=(k.home_id && homes[k.home_id]) || k;
      if(seen[h.id]) return; seen[h.id]=true;
      var subject=String(h.subject||'').trim(), text=String(h.text_content||h.idea_text||'').trim();
      if(k.content_type==='header'){
        var name=subject || firstLine(text); if(!name) return;
        out.headers.push({ id:h.id, name:name, line:subject ? text : '', empty:!(subject && text) });
      } else if(subject || text) out.cards.push({ subject:subject, text:text });
    });
    // Which headers have something under them.
    if(out.headers.length){
      var full={};
      (await select('cluster_id', out.headers.map(function(h){ return h.id; }))).filter(readable).forEach(function(x){ full[x.cluster_id]=true; });
      out.headers.forEach(function(h){ if(full[h.id]) h.empty=false; });
    }
    return out;
  }
  // "Color PURPOSE" under Color reads PURPOSE.
  function short(name, parent){
    var p=low(parent)+' ';
    return (low(name).indexOf(p)===0 && name.length>p.length) ? name.slice(p.length) : name;
  }
  function triviaOff(){
    var P=window.FGFeaturePlace, c=window.FGCardOptions;
    try{ var id=P && P.parts.openCardId(); return !!(id && c && c.isOffFeature(id,'trivia')); }catch(e){ return false; }
  }

  // ---- a page over the popup --------------------------------------------------------------------------------------------------
  // Steps stack inside the popup. The popup's ✕, Escape and click-outside rules already close a step first (popup.__fgStepClose).
  function step(popup, from, title, fill){
    var steps=popup.__fgSteps || (popup.__fgSteps=[]);
    var el=make('div','fg-about-step'); el.setAttribute('role','dialog'); el.setAttribute('aria-label', title);
    var level=(parseInt(popup.getAttribute('data-level'),10)||1)+steps.length+1;
    el.setAttribute('data-level', String(Math.min(level,4)));
    function back(){
      var top=steps.pop(); if(top) top.remove();
      popup.__fgStepClose=steps.length ? back : null;
    }
    var body=make('div','fg-about-page');
    el.appendChild(FGPopupParts.head(from, title, back)); el.appendChild(body);
    popup.appendChild(el); steps.push(el); popup.__fgStepClose=back;
    fill(body);
  }
  function cardLines(body, cards){
    cards.forEach(function(c){
      var p=make('p','fg-about-card');
      if(c.subject && low(c.text).indexOf(low(c.subject))!==0){ p.appendChild(make('b','',c.subject)); if(c.text) p.appendChild(document.createTextNode(': ')); }
      p.appendChild(document.createTextNode(c.text));
      body.appendChild(p);
    });
  }
  function chip(popup, from, header, label){
    var b=button('fg-about-chip', label, header.empty ? 'Nothing written yet' : 'Read '+label);
    if(header.empty) b.setAttribute('aria-disabled','true');
    b.addEventListener('click', function(e){
      e.stopPropagation();
      if(!header.empty) openHeader(popup, from, header, label);
    });
    return b;
  }
  function openHeader(popup, from, header, label){
    step(popup, from, label, function(body){
      if(header.line) body.appendChild(make('p','fg-about-lead', header.line));
      var wait=make('p','fg-about-quiet','Reading…'); body.appendChild(wait);
      under(header.id).then(function(found){
        wait.remove();
        cardLines(body, found.cards);
        if(found.headers.length){
          var more=make('div','fg-about-hub');
          found.headers.forEach(function(h){ more.appendChild(chip(popup, label, h, short(h.name, header.name))); });
          body.appendChild(more);
        }
        if(!header.line && !found.cards.length && !found.headers.length) body.appendChild(make('p','fg-about-quiet','Nothing written yet.'));
      }, function(){ wait.textContent='Could not read this. Close it and try again.'; });
    });
  }

  // The hub's buttons: CARDS, then one for each header.
  function buttons(popup, title, found, parent, into){
    if(found.cards.length){
      var c=button('fg-about-chip','Cards','Read the cards under '+title);
      c.addEventListener('click', function(e){ e.stopPropagation(); step(popup, title, 'Cards', function(page){ cardLines(page, found.cards); }); });
      into.appendChild(c);
    }
    found.headers.forEach(function(h){ into.appendChild(chip(popup, title, h, short(h.name, parent))); });
  }
  // The hub sits at the foot when there is room and folds into MORE when there is not; a popup still too full then grows. Measured from the standard
  // box each time, so a popup whose choices get shorter goes back to it.
  function fit(popup, body, hub, more){
    if(!body.clientHeight) return;
    if(!popup.__fgBase) popup.__fgBase=popup.style.height;   // set only on a popup given the standard box; others are already as tall as they need
    if(popup.__fgBase){ popup.style.height=popup.__fgBase; popup.style.marginTop=''; }
    if(hub && hub.firstChild){
      hub.hidden=false; more.hidden=true;
      if(body.scrollHeight>body.clientHeight+1){ hub.hidden=true; more.hidden=false; }
    }
    var missing=body.scrollHeight-body.clientHeight;
    if(!popup.__fgBase || missing<1) return;
    var extra=Math.min(missing, GROW, Math.max(0, Math.floor(popup.getBoundingClientRect().top)-8));
    popup.style.height=(parseFloat(popup.__fgBase)+extra)+'px'; popup.style.marginTop=(-extra)+'px';
  }

  // ---- the popup itself -------------------------------------------------------------------------------------------------------
  function dress(popup, body, from, name){
    var kind=low(from);
    if(!popup || !body || !KINDS[kind] || !window.FGPopupParts) return;
    injectStyle();
    Array.prototype.slice.call(body.children).forEach(function(c){ if(c.classList.contains('fg-about')) c.remove(); });
    var top=make('div','fg-about fg-about-top'), words=make('span','fg-about-line'), bulb=button('fg-about-bulb','💡','Tips and trivia');
    bulb.setAttribute('aria-label','Tips and trivia'); bulb.hidden=true; top.hidden=true;
    var more=button('fg-about-chip','More'); more.hidden=true;
    top.appendChild(words); top.appendChild(bulb); top.appendChild(more); body.insertBefore(top, body.firstChild);
    var hub=null;
    if(kind!=='settings'){ hub=make('div','fg-about fg-about-hub fg-about-foot'); hub.hidden=true; body.appendChild(hub); }
    var asked=null, tips=null, title=name, shownHeaders=null, parent=name;
    bulb.addEventListener('click', function(e){ e.stopPropagation(); if(tips) openHeader(popup, title, tips, 'Tips'); });
    more.addEventListener('click', function(e){
      e.stopPropagation(); if(!shownHeaders) return;
      step(popup, title, 'More', function(page){
        var all=make('div','fg-about-hub'); buttons(popup, title, shownHeaders, parent, all); page.appendChild(all);
      });
    });
    function refit(){ if(body.isConnected) fit(popup, body, hub, more); }
    // The popup is sized just after this, and some choices arrive a moment later: look again whenever they change size.
    function watch(){
      if(popup.__fgSizes) popup.__fgSizes.disconnect();   // the Settings popup is dressed again on each tab
      if(window.ResizeObserver){
        popup.__fgSizes=new ResizeObserver(function(){ requestAnimationFrame(refit); });
        popup.__fgSizes.observe(body);
        Array.prototype.forEach.call(body.children, function(c){ popup.__fgSizes.observe(c); });
      }
      setTimeout(refit, 0); setTimeout(refit, 250); setTimeout(refit, 900);
    }
    function paint(){
      var a=find(kind, name); if(!a) return;
      words.textContent=a.line || ''; words.hidden=!a.line;
      top.hidden=!a.line && bulb.hidden;
      if(asked===a.hub) return; asked=a.hub;
      under(a.hub).then(function(found){
        title=kind==='settings' ? 'Settings' : a.name; parent=a.name;
        var isTips=function(h){ return /^tips?$/.test(low(short(h.name, a.name))); };
        tips=found.headers.filter(function(h){ return isTips(h) && !h.empty; })[0] || null;
        bulb.hidden=!tips || triviaOff();
        top.hidden=!a.line && bulb.hidden;
        if(!hub) return;
        shownHeaders={ cards:found.cards, headers:found.headers.filter(function(h){ return !isTips(h); }) };
        more.title='Read what the board says about '+title;
        hub.textContent=''; buttons(popup, title, shownHeaders, parent, hub);
        hub.hidden=!hub.firstChild; if(hub.hidden) more.hidden=true;
        refit();
      }).catch(function(e){ asked=null; console.warn('Popup descriptions: could not read the cards under '+a.name, e); });
    }
    paint(); load().then(paint); watch();
  }

  function injectStyle(){
    if(document.getElementById('fg-popup-about-style')) return;
    var st=document.createElement('style'); st.id='fg-popup-about-style';
    st.textContent=''
      +'.fg-about[hidden],.fg-about [hidden]{display:none!important}'
      +'.fg-about-top{flex:0 0 auto;display:flex;justify-content:center;align-items:center;gap:4px;width:100%;margin:0 0 2px}'
      +'.fg-about-top>button.fg-about-chip{flex:0 0 auto;line-height:1.2}'
      +'.fg-about-line{font-size:calc(10px * var(--fg-text-scale,1));font-style:italic;font-weight:400;line-height:1.25;letter-spacing:0;text-transform:none;text-align:center;opacity:.85}'
      +'button.fg-about-bulb{flex:0 0 auto;align-self:flex-start;margin:-2px 0 0;padding:0 2px;border:0;background:none;cursor:pointer;font-size:calc(10px * var(--fg-text-scale,1));line-height:1.2}'
      +'.fg-about-hub{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;width:100%}'
      +'.fg-about-foot{flex:0 0 auto;margin:5px 0 1px;padding-top:4px;border-top:1px dotted var(--bb-accent,#8a7a4a)}'
      +'button.fg-about-chip{margin:0;padding:1px 6px;min-height:0;border:1px solid var(--bb-accent,#8a7a4a);border-radius:9px;background:#fff;color:#2b2b2b;font-family:inherit;font-size:calc(9px * var(--fg-text-scale,1));font-weight:700;letter-spacing:.5px;line-height:1.4;text-transform:uppercase;text-align:center;cursor:pointer}'
      +'button.fg-about-chip:hover{background:var(--gh-tint,#f3ecd9)}'
      +'button.fg-about-chip[aria-disabled="true"]{border-style:dashed;opacity:.45;cursor:default;background:#fff}'
      +'.fg-gh-pc{position:relative}'
      // A page laid over the popup, the same size, with its own title bar in the next level\'s tint.
      +'.fg-about-step{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;border-radius:8px;background:#fff;color:var(--bb-ink,#333);--gh-tint:#dce8f5;text-align:left;text-transform:none;letter-spacing:0}'
      +'.fg-about-step[data-level="3"],.fg-about-step[data-level="4"]{--gh-tint:#dcefdf}'
      +'.fg-about-step>.fg-gh-ph{flex:0 0 auto;padding-top:2px;padding-bottom:1px}'
      +'.fg-about-step>.fg-gh-ph .l,.fg-about-step>.fg-gh-ph .x{flex:0 0 27%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      +'.fg-about-page{flex:1 1 auto;min-height:0;overflow:auto;padding:5px 10px;font-size:calc(11px * var(--fg-text-scale,1));line-height:1.35}'
      +'.fg-about-page p{margin:0 0 6px;white-space:pre-wrap;overflow-wrap:anywhere}'
      +'.fg-about-lead{font-style:italic;text-align:center}'
      +'.fg-about-quiet{opacity:.65;font-style:italic;text-align:center}';
    document.head.appendChild(st);
  }

  setTimeout(load, 1500); setTimeout(load, 6000);   // ready before the first popup opens
  window.FGPopupAbout={ dress:dress };
})();
