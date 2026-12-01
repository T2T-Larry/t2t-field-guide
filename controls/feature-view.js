/* FEATURE VIEW -- where a feature is seen: FRONT · BACK · SETTINGS (the third was GEAR until Nov 29 2026) (Nov 28 2026, Larry: "SOP for all FEATURES!" and "If it could be a separate decision on
   where to view it, it is a FEATURE.").

   WHAT YOU SEE
   - Every feature popup ends in a divider line with VIEW: FRONT · BACK · GEAR under it. The popup's choices above it are never faded; they always work.
   - GEAR lit = the feature is working, seen only in the Gear. BACK lit lights GEAR too. FRONT lit lights all three: a feature on the front of a card is
     always on the back and in the Gear as well.
   - Clicking a lit button steps down one: FRONT leaves BACK and GEAR, BACK leaves GEAR, GEAR leaves nothing lit, which is OFF. There is no separate On/Off.
     Choices are kept while a feature is off.
   - Any choice made in the popup lights GEAR. A choice never lowers a higher view.
   - FRONT is unavailable where a feature has nothing of its own to draw on the card front. Color does not offer it at all (Dec 1 2026).
   - A FUNCTION (Image, Library, Link while off the FEATURES LIST) has the same three views (Nov 30 2026, Larry: "Everything has FRONT - BACK - SETTINGS
     choice... until we make an exception"). It is never OFF: SETTINGS is its lowest. Library starts in SETTINGS; Image and Link start on the card back.

   HOW IT IS SAVED (nothing new)
   - On or off, and back or Gear only: the words in ideas.features (controls/card-options-list.js), set for the card and every card beneath it.
   - Front: for this one card, by whatever the card front already reads: the front_hidden words, Order's and the Plan time's own switches, and the
     initials switch for People.

   ADDING A FEATURE'S FRONT LATER: one entry in frontOf().
   Public surface: window.FGFeatureView  .control(popId) -> element or null  .level(popId, back) 0-3  .setLevel(popId, n, opts)  .ensure(popId)
   .watch(element, popId)  .paint() */
(function(){
  var NAMES=[[3,'Front'],[2,'Back'],[1,'Settings']];
  var TITLES={ 3:'On the front of the card, and on the back and in Settings', 2:'On the back of the card, and in Settings', 1:'In Settings only' };
  // Features whose checklist row owns a real box on the card: the box follows the feature in and out of use.
  var BOXED=['order','flags','routine','org','library'];
  var SELF=['dates','az','lock'];   // their popups switch themselves on as their own checks are made (Lock holds on its own: controls/lock-rules.js)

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
      var card=(typeof _bbFindCardAnywhere==='function') ? _bbFindCardAnywhere(x.id) : null;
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
        var r=await T2T.sb.from('ideas').update({show_primary_badge:v}).eq('id', x.id);
        if(r.error) throw r.error;
        item.show_primary_badge=v; _sboardPatchRow(x.id, {show_primary_badge:v}); renderSeaBoard(true);
      }
    };
  }
  function frontOf(x){
    var p=x.popId, plan=typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard && !x.task;
    if(p==='priority' || p==='notes' || p==='flags' || p==='routine' || p==='library' || p==='lock') return words(x, function(){ return [p]; });
    // DATES: what shows is the dates chosen (both, before either is); a view change always covers both.
    if(p==='dates') return words(x, function(){ var use=['start','due'].filter(function(k){ return CO().chosen(x.id,k); }); return use.length ? use : ['start','due']; },
      function(){ return ['start','due']; });
    // LINK: the arrows and the older video / PDF mark.
    if(p==='links') return words(x, function(){ return ['link','links']; });
    if(p==='image') return x.task ? words(x, function(){ return ['image']; }) : nothing('The picture is the front of this card');
    if(p==='people') return people(x);
    if(p==='order') return plan ? nothing('Plan steps always show their number') : ownSwitch(x, x.task ? '#bb-d-order-front' : '#sb-order-front');
    if(p==='plan') return ownSwitch(x, '#sb-steptime-front');
    if(p==='color') return { never:true };   // Dec 1 2026, Larry: "delete FRONT as even a potential selection"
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
    if(x.task) return (typeof _bbFindCardAnywhere==='function') ? _bbFindCardAnywhere(x.id) : null;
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

  // ---- the level: 0 off, 1 Gear, 2 Back, 3 Front --------------------------------------------------------------------------
  var pending={};   // card + feature -> the level on its way to the database
  function levelOf(x){
    var k=x.id+':'+x.popId; if(pending.hasOwnProperty(k)) return pending[k];
    var c=CO(), f=frontOf(x), up=!!(f.shown && f.shown()), mark=up && hasMark(x);
    // The Library, a function, shows as FRONT only while a ribbon is really there; otherwise it is where it was placed.
    if(x.popId==='library' && c.isFunction('library')) return (up && mark) ? 3 : (c.placeOf(x.id,x.popId)==='option' ? 2 : 1);
    // An A-Z order followed from the card above is at work here, so GEAR is lit; clicking it off stops the order on this card.
    if(x.popId==='az' && !c.isOn(x.id,'az') && window.T2TCardOrder && T2TCardOrder.inUse(x.id)) return 1;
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

  // Set where the feature is seen. opts.here = a choice made on this card: its place (back or Gear) is written to this card only.
  async function setLevel(popId, n, opts){
    var x=ctx(popId); if(!x) return;
    if(locked(x) && n===0) n=1;   // a locked card always keeps its Lock
    if(CO().isFunction(popId) && n<1) n=1;   // a function is never off: Settings is its lowest view
    var k=x.id+':'+popId; if(pending.hasOwnProperty(k)) return;
    var from=levelOf(x), f=frontOf(x);
    pending[k]=n; paint();
    try{
      if(f.set && n<3 && f.shown()) await f.set(false);
      await CO().setLevel(x.id, popId, n, !!(opts && opts.here));
      if(n===0) inUse(x, false); else if(from===0 || n===3) inUse(x, true);
      if(f.set && n===3){ f=frontOf(x); if(f.set && !f.shown()) await f.set(true); }
      if(popId==='az' && window.T2TCardOrder && typeof renderSeaBoard==='function') renderSeaBoard(true);
    }catch(err){ alert('Could not save it: '+((err && err.message) || err)); }
    delete pending[k];
    if(FR()) FR().sync();
    paint();
  }
  // A choice was made: it lights GEAR. It never lowers a higher view, and never puts anything new on the front.
  function ensure(popId){
    var x=ctx(popId); if(!x || pending.hasOwnProperty(x.id+':'+popId)) return Promise.resolve();
    var now=levelOf(x);
    if(now===0) return setLevel(popId, 1, { here:true });
    var f=frontOf(x);
    if(now===1 && f.set && f.shown()) return Promise.resolve(f.set(false)).then(paint);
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
  function injectStyle(){
    if(document.getElementById('fg-feature-view-style')) return;
    var st=document.createElement('style'); st.id='fg-feature-view-style';
    st.textContent='.fg-view{flex:0 0 auto;display:flex;justify-content:center;align-items:center;gap:5px;border-top:1.5px solid var(--bb-accent,#8a7a4a);margin:3px 8px 0;padding:3px 0}'
      +'.fg-view>span{font-size:calc(9.5px * var(--fg-text-scale,1));font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-right:2px}'
      +'.fg-view button.fg-pop-chip{min-width:46px;padding:0 7px;letter-spacing:.5px;text-transform:uppercase}'
      +'.fg-view button[aria-disabled="true"]{border-style:dashed;opacity:.4;cursor:default}'
      +'.fg-opt-popup .fg-view{margin:2px 0 -3px;padding:3px 0 1px}';
    document.head.appendChild(st);
  }
  function control(popId){
    var x=ctx(popId); if(!x || x.o.pending) return null;   // not built yet: nothing to view
    injectStyle();
    var box=document.createElement('div'); box.className='fg-view'; box.setAttribute('role','group'); box.setAttribute('aria-label','View');
    var word=document.createElement('span'); word.textContent='View:'; box.appendChild(word);
    var never=frontOf(x).never;
    var buttons=NAMES.filter(function(d){ return !(never && d[0]===3); }).map(function(d){
      var b=FGPopupParts.chip(d[1]); b.setAttribute('data-level', String(d[0])); box.appendChild(b);
      b.addEventListener('click', function(e){
        e.stopPropagation();
        if(b.getAttribute('aria-disabled')==='true') return;
        var now=levelOf(x), n=d[0];
        setLevel(popId, now>=n ? n-1 : n);
      });
      return { el:b, n:d[0] };
    });
    var seen=false;
    function repaint(){
      if(!box.isConnected) return !seen;   // not on the page yet: keep; taken off the page: drop
      seen=true;
      var now=levelOf(x), f=frontOf(x);
      buttons.forEach(function(b){
        var off=b.n===3 && !f.set;
        b.el.setAttribute('aria-pressed', (!off && now>=b.n) ? 'true' : 'false');
        b.el.setAttribute('aria-disabled', off ? 'true' : 'false');
        b.el.title=off ? f.none : TITLES[b.n];
      });
      return true;
    }
    live.push(repaint); repaint();
    // The popup is put on the page just after this, and the card's saved words may still be loading.
    setTimeout(paint, 0); setTimeout(paint, 600);
    return box;
  }
  document.addEventListener('fg-features-changed', function(){ setTimeout(paint, 0); });

  window.FGFeatureView={ control:control, level:level, setLevel:setLevel, ensure:ensure, watch:watch, paint:paint };
})();
