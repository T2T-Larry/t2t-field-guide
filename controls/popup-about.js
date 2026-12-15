/* POPUP ABOUT -- what a popup is for, read from the MASTER board (Nov 30 2026, Larry: "Every popup needs an eyebrow(?) elevator description before the
   panel options" and "EVERY FEATURE and SYSTEM needs a clear description in VISION and a POPUP for SETTINGS ... the panels and hubs should be in place
   now").

   WHAT YOU SEE, on every Feature, System and Settings popup
   - THE ID BAND: TYPE, TITLE, ✕ (Dec 1 2026, Larry: "make every popup's ID BAND read TYPE, TITLE, X, with the TITLE taken from the popup card's
     SUBJECT"). The popup card is the header under that feature's or system's card whose CONTENTS is the word popup (Color > COLOR SELECTOR); where
     there is none, the TITLE is the SUBJECT of the feature's or system's own card. Rename it on the board and the popup follows. (Settings keeps its two
     folder tabs there.)
   - THE ELEVATOR LINE: on a Feature popup it shows on hovering the ID BAND's TITLE (Dec 2 2026, Larry); on a System or Settings popup it is one line
     under the title bar, above the choices. For a Feature or System it is the cards under the DESCRIPTION header, read top to bottom (Dec 8; the words are exactly as written on the cards, no capital or period added (Dec 9); Count also writes its PURPOSE on the panel, Dec 9
     2026; that header's CONTENTS where it has no cards, the card's own CONTENTS where it has neither) (Settings: the SETTINGS card under WEBSITE > SYSTEMS). A card that is a link shows its home's line. Edit it on the board and the popup follows.
   - THE MAGNIFYING GLASS (Features and Systems; Dec 1 2026, Larry: "change the words and [more] to a magnifying glass at the bottom left corner of the
     popup as a LINK to the VISION board and return arrow related to the popup"): lower left, only when the card holds more than the line. It opens that
     card's VISION board; the board's RETURN arrow turns gold and brings you back to the card with the same popup open.
   - NO SLIDER: a popup still too full for its line and its choices grows upward by what is missing (up to GROW), keeping its foot where it was.
   - THE LIGHTBULB: beside the line, only when a header named TIPS under that card holds something. It is gone while Tips & Trivia is unchecked on the card.
     It opens a page over the popup to read; its ✕, Escape or a click outside steps back.
   - Hover bubbles stay for what a control does.

   HOW IT IS READ: the database hands the titles and lines to every active member (popup_abouts(), database-changes/2026-12-01 popup titles.sql); this
   device remembers the last answer. The headers and cards under them are read as the person signed in, so each member sees only what they may already see.
   HOW IT IS BUILT (one tree, one code): each popup shell asks once, here: the feature popup (briefing-board/card-back-fixed-rows.js) and the Gear's popup
   (controls/gear-hub.js, controls/feature-place.js). A feature or system added to its list gets all of this with nothing more to build. The trip itself is
   the LINK jump (controls/links.js) and the board's one RETURN arrow (people-team/id-band.js).
   Public surface: window.FGPopupAbout  .dress(popup, scrollingBody, 'Feature' | 'System' | 'Settings', name, {id, system})
   (the last says how to open this popup again: its id, and whether the SYSTEMS list opened it)
                   .band(popup, 'Feature' | 'System', name)   the ID BAND's TITLE alone, for a popup that wears no description */
(function(){
  var CACHE='fg-popup-abouts';
  var KINDS={ feature:1, system:1, settings:1 };
  var RESERVED=['new','new additions','parking lot','trash','archived'];
  // Features whose PURPOSE cards are written on the panel as well as their DESCRIPTION (Dec 9 2026, Larry, on Count). The hover is always the DESCRIPTION alone.
  var SHOW_PURPOSE={ count:1 };
  var GROW=44;   // the most a popup grows past the standard box
  var GOLD='#b8860b';   // the RETURN arrow's color after the magnifying glass
  var COLS='id,cluster_id,content_type,subject,text_content,idea_text,home_id,storyboard_kind,sort_order,is_note';
  var rows=[], loading=null;
  try{ var saved=JSON.parse(localStorage.getItem(CACHE)); if(Array.isArray(saved)) rows=saved; }catch(e){}

  function client(){ return sbClient(); }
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

  // ---- the ID BAND's TITLE ------------------------------------------------------------------------------------------------------
  // The popup card's SUBJECT, or the card's own where it has no popup card. A name the board does not know is left as the popup wrote it.
  function retitle(popup, a){
    var t=popup.querySelector(':scope>.fg-gh-ph>.t'), words=a.title || a.name;
    if(!t || !words) return;
    t.textContent=words; popup.setAttribute('aria-label', words);
  }
  function band(popup, from, name){
    var kind=low(from);
    if(!popup || kind==='settings' || !KINDS[kind]) return;
    function paint(){ var a=find(kind, name); if(a && popup.isConnected) retitle(popup, a); }
    paint(); load().then(paint);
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
        out.headers.push({ id:h.id, name:name, line:subject ? text : '', empty:!(subject && text), full:false });
      } else if(subject || text) out.cards.push({ subject:subject, text:text });
    });
    // Which headers have something under them.
    if(out.headers.length){
      var full={};
      (await select('cluster_id', out.headers.map(function(h){ return h.id; }))).filter(readable).forEach(function(x){ full[x.cluster_id]=true; });
      out.headers.forEach(function(h){ if(full[h.id]){ h.empty=false; h.full=true; } });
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
  function openTips(popup, from, header){
    step(popup, from, 'Tips', function(body){
      if(header.line) body.appendChild(make('p','fg-about-lead', header.line));
      var wait=make('p','fg-about-quiet','Reading…'); body.appendChild(wait);
      under(header.id).then(function(found){
        wait.remove();
        cardLines(body, found.cards.concat(found.headers.map(function(h){ return { subject:short(h.name, header.name), text:h.line }; })));
        if(!header.line && !found.cards.length && !found.headers.length) body.appendChild(make('p','fg-about-quiet','Nothing written yet.'));
      }, function(){ wait.textContent='Could not read this. Close it and try again.'; });
    });
  }

  // A popup still too full for its line and its choices grows. Measured from the standard box each time, so a popup whose choices get shorter goes
  // back to it.
  function fit(popup, body){
    if(!body.clientHeight) return;
    if(!popup.__fgBase) popup.__fgBase=popup.style.height;   // set only on a popup given the standard box; others are already as tall as they need
    if(popup.__fgBase){ popup.style.height=popup.__fgBase; popup.style.marginTop=''; }
    var missing=body.scrollHeight-body.clientHeight;
    if(!popup.__fgBase || missing<1) return;
    var extra=Math.min(missing, GROW, Math.max(0, Math.floor(popup.getBoundingClientRect().top)-8));
    popup.style.height=(parseFloat(popup.__fgBase)+extra)+'px'; popup.style.marginTop=(-extra)+'px';
  }

  // ---- the magnifying glass: to the card's VISION board and back to this popup ------------------------------------------------
  function until(test, ms){
    return new Promise(function(done){
      var end=Date.now()+ms;
      (function look(){
        var found=null; try{ found=test(); }catch(e){}
        if(found || Date.now()>end) done(found); else setTimeout(look, 100);
      })();
    });
  }
  // Where we are standing: the card whose back is open, and the kind of board it is on.
  function standing(){
    var P=window.FGFeaturePlace, back=P && P.parts.currentBack(), sea=document.getElementById('s-idea-session');
    var task=!!(back && P.parts.isTaskBack(back));
    return { cardId:(P && P.parts.openCardId()) || null, task:task, fromKind:task ? 'BB' : ((sea && sea.classList.contains('active')) ? 'SEA' : 'SB') };
  }
  // The card back comes back, then the Settings popup if this one sat on it, then this popup.
  async function comeBack(was){
    var P=window.FGFeaturePlace;
    try{
      if(!was.cardId || !P) return;
      if(was.task) await window.T2TBriefingBoard.openCard(was.cardId);
      else {
        var board=window.T2TStoryboard;
        var row=await until(function(){ return board.getRow(was.cardId); }, 3000);
        if(!row){ var r=await client().from('ideas').select('*').eq('id', was.cardId).maybeSingle(); row=r && r.data; }
        if(!row) return;
        board.openDetail(row);
      }
      if(!await until(function(){ return P.parts.openCardId()===was.cardId; }, 6000)) return;
      await new Promise(function(done){ setTimeout(done, 350); });   // the card's own choices finish arriving
      if(was.level>1){
        var gear=document.getElementById(was.task ? 'bb-d-gear' : 'sb-gear'); if(gear) gear.click();
        await until(function(){ return document.querySelector('.fg-gh-pc'); }, 5000);
      }
      if(was.popup.system && window.FGSystemsList) FGSystemsList.open(was.popup.id, was.level);
      else P.open(was.popup.id, was.level);
    }catch(e){ console.error('Popup return: could not open the popup again', e); }
  }
  function travel(popup, hubId, again){
    if(!window.T2TLinks || !T2TLinks.jump) return;
    var was=standing(); was.popup=again; was.level=parseInt(popup.getAttribute('data-level'),10)||1;
    if(window.FGGearHub) FGGearHub.close();   // every popup goes home before the card does
    T2TLinks.jump({ topicId:hubId, kind:'IDEA', fromKind:was.fromKind, color:GOLD, back:again ? function(){ comeBack(was); } : null });
  }
  var GLASS='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg>';
  function glass(popup, title, hubId, again){
    var b=button('fg-about-glass', '', 'See more about '+title+' on its VISION board');
    b.setAttribute('aria-label', b.title); b.innerHTML=GLASS;
    b.addEventListener('click', function(e){ e.stopPropagation(); travel(popup, hubId, again); });
    popup.appendChild(b); popup.classList.add('fg-has-glass');
  }

  // ---- the popup itself -------------------------------------------------------------------------------------------------------
  function dress(popup, body, from, name, again){
    var kind=low(from);
    if(!popup || !body || !KINDS[kind] || !window.FGPopupParts) return;
    injectStyle();
    Array.prototype.slice.call(body.children).forEach(function(c){ if(c.classList.contains('fg-about')) c.remove(); });
    Array.prototype.slice.call(popup.children).forEach(function(c){ if(c.classList.contains('fg-about-glass')) c.remove(); });
    popup.classList.remove('fg-has-glass');
    var top=make('div','fg-about fg-about-top'), words=make('span','fg-about-line'), bulb=button('fg-about-bulb','💡','Tips and trivia');
    bulb.setAttribute('aria-label','Tips and trivia'); bulb.hidden=true; top.hidden=true;
    top.appendChild(words); top.appendChild(bulb); body.insertBefore(top, body.firstChild);
    var asked=null, tips=null, title=name, purposeLine='';
    bulb.addEventListener('click', function(e){ e.stopPropagation(); if(tips) openTips(popup, from, tips); });
    function refit(){ if(body.isConnected) fit(popup, body); }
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
      if(kind!=='settings') retitle(popup, a);
      var hover=kind==='feature', t=popup.querySelector(':scope>.fg-gh-ph>.t');
      var written=hover && SHOW_PURPOSE[low(a.name)];
      words.textContent=(a.line || '') + (written && purposeLine ? '\n' + purposeLine : ''); words.hidden=(hover && !written) || !words.textContent;
      words.classList.toggle('fg-about-written', !!written);   // written out on the panel itself: upright, not the italic of a quiet hint
      if(window.FGFeatureWords && !words.hidden) FGFeatureWords.mark(words);   // a feature name in CAPITALS opens its popup (controls/feature-words.js)
      if(hover && t) t.title=a.line || '';
      top.hidden=words.hidden && bulb.hidden;
      if(asked===a.hub) return; asked=a.hub;
      under(a.hub).then(function(found){
        title=kind==='settings' ? 'Settings' : a.name;
        var isTips=function(h){ return /^tips?$/.test(low(short(h.name, a.name))); };
        tips=found.headers.filter(function(h){ return isTips(h) && !h.empty; })[0] || null;
        bulb.hidden=!tips || triviaOff();
        top.hidden=words.hidden && bulb.hidden;
        // The DESCRIPTION and PURPOSE headers' cards are the line already shown, so they are nothing more to read.
        var shownAlready=function(h){ return (SHOW_PURPOSE[low(a.name)] ? /(description|purpose)$/ : /description$/).test(low(h.name)); };
        var ph=SHOW_PURPOSE[low(a.name)] && found.headers.filter(function(h){ return /purpose$/.test(low(h.name)); })[0];
        if(ph) under(ph.id).then(function(p){
          var words=p.cards.map(function(c){ return c.text || c.subject; }).filter(Boolean).join(' ');
          if(!words) return;
          purposeLine=words;   // as written, nothing added
          asked=null; paint();
        }).catch(function(e){ console.warn('Popup descriptions: could not read the PURPOSE of '+a.name, e); });
        var more=found.cards.length || found.headers.some(function(h){ return !isTips(h) && !h.empty && !shownAlready(h); });
        if(kind!=='settings' && more && popup.isConnected && !popup.querySelector(':scope>.fg-about-glass')){ glass(popup, title, a.hub, again); refit(); }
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
      +'.fg-about-line{white-space:pre-line;font-size:calc(10px * var(--fg-text-scale,1));font-style:italic;font-weight:400;line-height:1.25;letter-spacing:0;text-transform:none;text-align:center;opacity:.85}'
      +'.fg-about-line.fg-about-written{font-style:normal;font-size:calc(11px * var(--fg-text-scale,1));opacity:1}'
      +'button.fg-about-bulb{flex:0 0 auto;align-self:flex-start;margin:-2px 0 0;padding:0 2px;border:0;background:none;cursor:pointer;font-size:calc(10px * var(--fg-text-scale,1));line-height:1.2}'
      // The magnifying glass, lower left. The VIEW foot moves over to make room; a popup without one leaves a clear strip under its choices.
      +'button.fg-about-glass{position:absolute;left:3px;bottom:2px;z-index:2;display:flex;align-items:center;justify-content:center;width:20px;height:20px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:none;color:var(--bb-ink,#333);cursor:pointer}'
      +'button.fg-about-glass:hover{background:var(--gh-tint,#f3ecd9)}'
      +'.fg-has-glass.fg-has-glass>.fg-view{padding-left:16px;gap:3px}'
      +'.fg-has-glass>.fg-view button.fg-pop-chip{min-width:38px;padding:0 5px}'
      +'.fg-has-glass:not(:has(>.fg-view))>.fg-opt-pop-body,.fg-has-glass:not(:has(>.fg-view))>.fg-gh-pb{padding-bottom:20px}'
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
  // A feature's line by its name on the board: the checklist's hover and ⓘ (controls/card-options-list.js).
  function lineOf(name){ var a=find('feature', name); return (a && a.line) || ''; }
  window.FGPopupAbout={ dress:dress, band:band, page:step, load:load, lineOf:lineOf };   // page = a page laid over a popup (the Dates FORMAT)
})();
