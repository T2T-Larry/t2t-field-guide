/* FEATURE VIEW -- the one switch at the foot of every feature's panel (Dec 19 2026, Larry: "Make GEAR display a feature panel with a simple ON/OFF toggle. When ON,
   the feature appears as an OPTION on the back of a card. Make opening the panel on the back of a card on some features display a FRONT: ON/OFF toggle."),
   replacing the one OFF > BACK > FRONT button of Dec 4 2026.

   WHAT YOU SEE
   - Every feature panel ends in a bottom band, colored like the panel's ID BAND, holding one switch.
   - OPENED FROM THE GEAR (Settings > FEATURES): OPTION: ON / OFF. On = the feature is an OPTION on the back of a card. Off = it is not.
   - OPENED FROM THE BACK OF A CARD (its OPTIONS row): FRONT: ON / OFF, only where the feature has something to draw on the card front. On = it shows on
     the front as well as the back. Off = back only. A feature with nothing for the front (Color, Text, A-Z, Layout, Tips & Trivia) shows no switch there.
   - A feature that is only about the front (Count, and Plan on a header) has the same one switch: ON numbers the cards, OFF stops.
   - A FUNCTION (Image, Library, Link while off the FEATURES LIST) uses OPTION: OFF to leave the card back and stay in Settings.
   - A sub-feature (Quick Pick, held in the COLOR panel) has no switch of its own; its box sits in the COLOR panel's bottom band.
   - The panel's choices are never faded, and any choice made while OFF turns the feature on (OPTION). Choices are kept while a feature is off.
   - The OPTIONS list's own check on the card back still steps empty > gray > green (controls: briefing-board/card-back-fixed-rows.js); it uses the same levels.

   HOW IT IS SAVED (nothing new)
   - On or off: the words in ideas.features (controls/card-options-list.js), set for the card and every card beneath it. A feature that is on is on the back.
   - Front: for this one card, by whatever the card front already reads: the front_hidden words, Order's and the Plan time's own switches, and the
     initials switch for People.

   ADDING A FEATURE'S FRONT LATER: one entry in frontOf().
   Public surface: window.FGFeatureView  .control(popId, level) -> element or null  .level(popId, back) 0-3  .setLevel(popId, n, opts)  .ensure(popId)
   .watch(element, popId)  .paint()  .follow(fn)   (level: 1 = opened from a card back, 2 or more = opened from the Gear) */
(function(){
  // Features whose checklist row owns a real box on the card: the box follows the feature in and out of use.
  var BOXED=['order','flags','routine','org','library'];
  var SELF=['dates','lock','paint','az','info'];   // their popups switch themselves on as their own checks are made (Lock holds on its own: controls/lock-rules.js)

  function CO(){ return window.FGCardOptions || null; }
  function FR(){ return window.FGCardBackFixedRows || null; }
  function parts(){ return window.FGFeaturePlace ? FGFeaturePlace.parts : null; }

  // Everything about one feature on the card back that is on screen.
  function ctx(popId, back){
    var P=parts(), c=CO(); if(!P || !c) return null;
    back=back || P.currentBack(); if(!back) return null;
    var id=P.cardIdOf(back), m=P.mainOf(back); if(!id || !m) return null;
    var o=c.OPTIONS.filter(function(x){ return x.key===popId; })[0];
    if(!o || o.idea) return null;
    return { popId:popId, back:back, id:id, m:m, o:o, P:P, task:P.isTaskBack(back) };
  }
  function byId(id){ return document.getElementById(id); }
  function rowBoxes(x){
    var r=x.P.rowOn(x.back, x.popId); if(!r) return [];
    return r.row.boxes.map(byId).filter(Boolean);
  }
  function boxChecked(x){ return rowBoxes(x).some(function(b){ return b.checked; }); }
  function locked(x){ return x.popId==='lock' && x.P.locked(x.back); }

  // ---- the card front ------------------------------------------------------------------------------------------------------
  // Returns {shown(), set(bool)} for a feature that draws on the front, or {none: why} for one that does not ({never:true}: FRONT is not offered at all).
  function nothing(why){ return { none:why }; }
  // The front_hidden list: a feature's word in it = not on the front.
  function words(x, list, every){
    var all=every || list;
    var host=x.P.rowOn(x.back, x.popId), cfg=(host && host.inst.cfg.getHidden) ? host.inst.cfg : x.m.inst.cfg;
    if(!cfg.getHidden || !cfg.setHidden) return nothing('Not shown on this card’s front');
    return {
      shown:function(){ var h=cfg.getHidden()||[]; return list().some(function(w){ return h.indexOf(w)<0; }); },
      set:function(v){
        var before=(cfg.getHidden()||[]).slice(), next=before.filter(function(w){ return !v || all().indexOf(w)<0; });
        if(!v) all().forEach(function(w){ if(next.indexOf(w)<0) next.push(w); });
        if(next.join(',')!==before.join(',')) return cfg.setHidden(next);
      }
    };
  }
  // A card's own switch already on the back (Order's number, the Plan step's time): it is clicked for us, so its saving is unchanged.
  function ownSwitch(x, sel){
    var box=x.P.findOn(x.back, sel);
    if(!box || box.disabled) return nothing('This card has nothing to put on its front here');
    return {
      shown:function(){ return box.checked; },
      set:function(v){ if(box.checked===v) return; box.checked=v; box.dispatchEvent(new Event('change',{bubbles:true})); }
    };
  }
  // PEOPLE = the initials on the card front.
  function people(x){
    if(x.task){
      var card=(window.T2TBriefingBoard ? T2TBriefingBoard.findCard(x.id) : null);
      if(!card) return nothing('Initials are not shown on this card');
      return {
        shown:function(){ return !card.hidePrimaryBadge; },
        set:async function(v){
          var before=card.hidePrimaryBadge; card.hidePrimaryBadge=!v;
          if(typeof renderBoard==='function') renderBoard();
          var r=await T2T.sb.from('briefing_cards').update({hide_primary_badge:!v}).eq('id', x.id);
          if(r.error){ card.hidePrimaryBadge=before; if(typeof renderBoard==='function') renderBoard(); throw r.error; }
        }
      };
    }
    var item=x.m.inst.cfg.getItem ? x.m.inst.cfg.getItem() : null;
    if(!item || item.id!==x.id) return nothing('Initials are not shown on this card');
    function project(){ return (typeof _sboardCurrentProjectRow==='function') ? _sboardCurrentProjectRow() : null; }
    function boardOff(){ var p=project(); return !!(p && p.hide_all_initials); }
    function planDefault(){ return typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard && item.show_primary_badge==null; }
    return {
      shown:function(){ return !boardOff() && !!(item.show_primary_badge || planDefault()); },
      set:async function(v){
        if(v && boardOff()) await _sboardSetHideAllInitials(false);
        await FGCard.change(x.id, {show_primary_badge:v}, {item:item, throws:true}); renderSeaBoard(true);
      }
    };
  }
  function frontOf(x){
    var p=x.popId;
    if(p==='priority' || p==='notes' || p==='flags' || p==='routine' || p==='library' || p==='lock') return words(x, function(){ return [p]; });
    // DATES: what shows is the dates chosen (both, before either is); a view change always covers both.
    if(p==='dates') return words(x, function(){ var use=['start','due'].filter(function(k){ return CO().chosen(x.id,k); }); return use.length ? use : ['start','due']; },
      function(){ return ['start','due']; });
    // LINK: the arrows and the older video / PDF mark.
    if(p==='links') return words(x, function(){ return ['link','links']; });
    if(p==='image') return x.task ? words(x, function(){ return ['image']; }) : nothing('The picture is the front of this card');
    if(p==='people') return people(x);
    // COUNT (saved as 'order') is only about the front, so its VIEW is just Off or On (Dec 8 2026; controls/order-numbers.js).
    if(p==='order'){ var v=!x.task && window.FGOrderNumbers && FGOrderNumbers.view(x.id,'count'); return v ? { shown:v.shown, set:v.set, two:true } : nothing('This card has no number to show'); }
    // PLAN on a header: VIEW is its numbers, Off or On. On any other card it is the step's time on the front.
    if(p==='plan'){
      var pv=!x.task && window.FGOrderNumbers && FGOrderNumbers.view(x.id,'plan');
      return pv ? { shown:pv.shown, set:pv.set, two:true, keepWords:true } : ownSwitch(x, '#sb-steptime-front');
    }
    // INFO ⓘ (Dec 13 2026, Larry: the OPTIONS check "should also turn the view to Front").
    if(p==='info') return words(x, function(){ return ['info']; });
    if(p==='color' || p==='paint' || p==='az' || p==='layout') return { never:true };   // Dec 1 2026, Larry: "delete FRONT as even a potential selection"
    if(p==='text') return nothing('The text look is the card itself');
    return nothing('Nothing to show on the card front');
  }
  // Is the card really drawing something there now? (Asked only where the saved words alone do not settle it.)
  function hasMark(x){
    var p=x.popId;
    if(p==='routine' || p==='flags') return boxChecked(x);
    if(p==='library') return boxChecked(x) && !!(window.FGLibraryRibbons && FGLibraryRibbons.shelfOf(x.id));
    if(p==='lock') return locked(x);
    // Notes and the video / PDF mark: the same saved words the card fronts draw from.
    if(p==='notes'){
      var noted=heldCard(x); if(noted && (x.task ? noted.addNotes : String(noted.notes||'').trim())) return true;
      var a=x.P.notesAct(x.back); return !!(a && a.a.isOn && a.a.isOn());
    }
    if(p==='links'){
      var linked=heldCard(x); if(linked && String((x.task ? linked.linkUrl : linked.link_url)||'').trim()) return true;
      var l=x.m.inst.link, mini=l && l.querySelector('.fg-link-mini'); return !!(mini && mini.firstChild);
    }
    if(p==='priority'){ var held=heldCard(x); return !!(held && held.priority); }
    if(p==='image') return x.task && !!(typeof _bbPicById!=='undefined' && _bbPicById[x.id]);
    if(p==='people'){
      var who=heldCard(x);
      if(!who) return false;
      return x.task ? true : !!(typeof _sboardAssignedBadgeHTML==='function' && _sboardAssignedBadgeHTML(who));
    }
    // A date the card has saved, on a date in use that the front is not told to hide.
    if(p==='dates'){
      var have=savedDates(x), host=x.P.rowOn(x.back, p), cfg=(host && host.inst.cfg.getHidden) ? host.inst.cfg : x.m.inst.cfg, hidden=(cfg.getHidden && cfg.getHidden())||[];
      return ['start','due'].some(function(k){ return !!have[k] && CO().isOn(x.id,k) && hidden.indexOf(k)<0; });
    }
    return false;
  }

  // The card in hand: the board's task card, or the idea card whose back is open.
  function heldCard(x){
    if(x.task) return (window.T2TBriefingBoard ? T2TBriefingBoard.findCard(x.id) : null);
    var item=x.m.inst.cfg.getItem ? x.m.inst.cfg.getItem() : null;
    return (item && item.id===x.id) ? item : null;
  }
  function savedDates(x){
    var c=heldCard(x);
    if(x.task) return c ? { start:c.startDate, due:c.due } : {};
    var r=c ? c.card_fields : null;
    if(typeof r==='string'){ try{ r=JSON.parse(r); }catch(e){ r=null; } }
    return r ? { start:r.start_date, due:r.due_date } : {};
  }

  // ---- the level: 0 off, 1 off for a function, 2 Back, 3 Front --------------------------------------------------------------------------
  var pending={};   // card + feature -> the level on its way to the database
  function levelOf(x){
    var k=x.id+':'+x.popId; if(pending.hasOwnProperty(k)) return pending[k];
    var c=CO(), f=frontOf(x), up=!!(f.shown && f.shown()), mark=up && hasMark(x);
    // Info is on the front only while the card really wears it (a blank * header keeps it off).
    if(x.popId==='info') return (up && window.T2TInfoFlag && T2TInfoFlag.isWorn(x.id)) ? 3 : c.isOn(x.id,x.popId) ? 2 : 0;
    if(f.two) return up ? 3 : 0;
    // The Library, a function, shows as FRONT only while a ribbon is really there; otherwise it is where it was placed.
    if(x.popId==='library' && c.isFunction('library')) return (up && mark) ? 3 : (c.placeOf(x.id,x.popId)==='option' ? 2 : 1);
    // On the card front means everywhere, even on a card nobody has switched on by hand. A feature switched off on purpose is off.
    if(!(c.isOn(x.id,x.popId) || locked(x))) return (mark && !c.isOffFeature(x.id,x.popId)) ? 3 : 0;
    var placed=c.placeOf(x.id,x.popId)==='option';
    if(up && (placed || mark)) return 3;
    return placed ? 2 : 1;
  }
  function level(popId, back){ var x=ctx(popId, back); return x ? levelOf(x) : 0; }

  // The real box on the card, and the Link arrows, follow the feature into and out of use.
  function inUse(x, on){
    if(BOXED.indexOf(x.popId)>=0) rowBoxes(x).forEach(function(b){ if(b.checked!==on){ b.checked=on; b.dispatchEvent(new Event('change',{bubbles:true})); } });
    if(x.popId==='links'){ var l=x.m.inst.link; if(l && l.__api) l.__api.mark(on); }
  }

  // For the three checks on the OPTIONS list (briefing-board/card-back-fixed-rows.js).
  function canFront(popId, back){ var x=ctx(popId, back); return !!(x && frontOf(x).set); }
  function canStep(popId, back){ var x=ctx(popId, back); return !!(x && !x.o.pending); }

  // Set where the feature is seen. opts.here = a choice made on this card: its place (back or Gear) is written to this card only.
  async function setLevel(popId, n, opts){
    var x=ctx(popId); if(!x) return;
    if(locked(x) && n===0) n=2;   // a locked card always keeps its Lock
    if(CO().isFunction(popId) && n<1) n=1;   // a function has no on-off of its own: OFF takes it off the card back
    var k=x.id+':'+popId; if(pending.hasOwnProperty(k)) return;
    var from=levelOf(x), f=frontOf(x);
    pending[k]=n; paint();
    try{
      // Off / On only: the checklist words follow, then the choice itself.
      if(f.two){
        var yes=n>=2;
        // PLAN's Off stops the numbers only: its step time and done check stay as they are.
        if(yes || !f.keepWords){ await CO().setLevel(x.id, popId, yes ? 2 : 0, !!(opts && opts.here)); inUse(x, yes); }
        await f.set(yes);
        // PLAN and COUNT are never both on: COUNT's check follows.
        if(yes && popId==='plan') ['sb-add-order'].map(byId).forEach(function(b){ if(b && b.checked){ b.checked=false; b.dispatchEvent(new Event('change',{bubbles:true})); } });
        delete pending[k]; if(FR()) FR().sync(); paint(); return;
      }
      if(f.set && n<3 && f.shown()) await f.set(false);
      await CO().setLevel(x.id, popId, n, !!(opts && opts.here));
      if(n===0) inUse(x, false); else if(from===0 || n===3) inUse(x, true);
      if(f.set && n===3){ f=frontOf(x); if(f.set && !f.shown()) await f.set(true); }
      // Info's FRONT is the card wearing it; with no words yet, its panel offers to build or write them.
      if(popId==='info' && window.T2TInfoFlag) await T2TInfoFlag.setOnCard(x.id, n===3);
    }catch(err){ alert('Could not save it: '+((err && err.message) || err)); }
    delete pending[k];
    if(FR()) FR().sync();
    paint();
  }
  // A choice made while OFF turns the feature to BACK. It never lowers a higher view, and never puts anything new on the front.
  function ensure(popId){
    var x=ctx(popId); if(!x || pending.hasOwnProperty(x.id+':'+popId)) return Promise.resolve();
    var now=levelOf(x);
    if(frontOf(x).keepWords) return Promise.resolve();   // a header's PLAN numbers are switched on only by VIEW, not by typing a step's time
    if(now===0 || (now===1 && CO().isFunction(popId))) return setLevel(popId, 2, { here:true });
    return Promise.resolve();
  }
  // Any choice in a popup's body counts. Putting the cursor in a field is not yet a choice; changing what it holds is.
  function watch(el, popId){
    if(!el || SELF.indexOf(popId)>=0) return;
    function chose(){ ensure(popId); setTimeout(paint, 150); }
    el.addEventListener('change', chose, true);
    el.addEventListener('click', function(e){
      var t=e.target; if(!t || !t.closest) return;
      if(t.closest('.fg-about')) return;   // reading the description or the hub is not a choice (controls/popup-about.js)
      if(t.closest('textarea, select, input:not([type=checkbox]):not([type=radio])')) return;
      if(t.closest('button, input, label, a, [role=button]') || getComputedStyle(t).cursor==='pointer') chose();
    }, true);
  }

  // ---- the control under the divider --------------------------------------------------------------------------------------
  var live=[];   // controls on screen: functions that repaint them
  function paint(){ live=live.filter(function(p){ return p(); }); }
  // Anything else on the card back that follows a feature's view: repainted with the VIEW buttons; return false to be dropped.
  function follow(fn){ live.push(fn); }
  function injectStyle(){
    if(document.getElementById('fg-feature-view-style')) return;
    var st=document.createElement('style'); st.id='fg-feature-view-style';
    // The strip wears the popup's ID BAND color and reaches its edges.
    st.textContent='.fg-view{flex:0 0 auto;display:flex;justify-content:center;align-items:center;gap:5px;background:var(--gh-tint,#f3ecd9);border-top:1px solid var(--bb-accent,#8a7a4a);border-radius:0 0 9px 9px;margin:3px 0 0;padding:3px 0}'
      +'.fg-view>span{font-size:calc(9.5px * var(--fg-text-scale,1));font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-right:2px}'
      +'.fg-view button.fg-pop-chip{min-width:56px;padding:0 7px;letter-spacing:.5px;text-transform:uppercase}'
      +'.fg-opt-popup .fg-view{margin:2px -12px -3px;padding:2px 0;border-radius:0 0 8px 8px}';
    document.head.appendChild(st);
  }
  // The strip itself: {box, label, button}.
  function strip(){
    injectStyle();
    var box=document.createElement('div'); box.className='fg-view'; box.setAttribute('role','group'); box.setAttribute('aria-label','View');
    var word=document.createElement('span'); word.textContent=''; box.appendChild(word);
    var button=FGPopupParts.chip('Off'); box.appendChild(button);
    return { box:box, label:word, button:button };
  }
  // The switch under the divider. level 1 = opened from a card back (FRONT: ON / OFF); 2 or more = opened from the Gear (OPTION: ON / OFF).
  function control(popId, level){
    var x=ctx(popId); if(!x || x.o.pending || x.o.sub || popId==='lock') return null;   // not built yet: nothing to view; a sub-feature is switched in its parent's panel
    var gear=(level||1)>=2, fn=CO().isFunction(popId);
    var made=strip(), box=made.box, button=made.button, label=made.label;
    label.textContent=gear ? 'Option:' : 'Front:';
    button.addEventListener('click', function(e){
      e.stopPropagation();
      var now=levelOf(x), f=frontOf(x);
      if(gear){
        var on=now>=2;
        setLevel(popId, on ? (fn ? 1 : 0) : (f.two ? 3 : 2));
      } else {
        if(!f.set) return;
        setLevel(popId, now>=3 ? (f.two ? 0 : 2) : 3);
      }
    });
    var seen=false;
    function repaint(){
      if(!box.isConnected) return !seen;   // not on the page yet: keep; taken off the page: drop
      seen=true;
      var now=levelOf(x), f=frontOf(x), on;
      if(gear){
        on=now>=2;
        button.title=on ? 'On: this is an OPTION on the back of a card. Click to turn it off' : 'Off. Click to make it an OPTION on the back of a card';
      } else {
        // The band stays (it holds the magnifying glass and RESET); the switch shows only where the card front has something to draw.
        var shows=!!f.set;
        label.style.display=button.style.display=shows ? '' : 'none';
        on=now>=3;
        button.title=on ? 'On: shown on the front of the card. Click to keep it on the back only' : 'Off: back only. Click to show it on the front of the card';
      }
      var word=on ? 'On' : 'Off';
      if(button.textContent!==word) button.textContent=word;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      return true;
    }
    live.push(repaint); repaint();
    // The popup is put on the page just after this, and the card's saved words may still be loading.
    setTimeout(paint, 0); setTimeout(paint, 600);
    return box;
  }
  document.addEventListener('fg-features-changed', function(){ setTimeout(paint, 0); });

  window.FGFeatureView={ canFront:canFront, canStep:canStep, follow:follow, control:control, level:level, setLevel:setLevel, ensure:ensure, watch:watch, paint:paint };
})();
