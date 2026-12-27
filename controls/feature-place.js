/* FEATURE PLACE -- where each checked feature shows up, and the one popup every feature opens (Nov 26 2026, Larry: "an activated (checked) FEATURE to appear by
   toggle in either OPTIONS on the page for items more frequently used or ... for less frequent use items. Both user choices." Nov 27 2026: "Keep it simple" --
   the Gear is the FEATURES list, and every feature works the same way).

   WHAT YOU SEE
   - Gear > FEATURES: the box turns a feature on or off; the title opens its popup. An OPTIONS row on the card opens the very same popup. The names are
     the SUBJECTS under the board's FEATURES LIST (controls/card-options-list.js); one not built yet has a popup that says "Settings coming later."
   - Every popup starts with the feature's one-line description and a magnifying glass to its board card (controls/popup-about.js).
   - Every popup holds the feature's choices, never faded, and ends in a bottom band with one switch (controls/feature-view.js, Dec 19 2026): opened from the
     Gear it reads OPTION: ON / OFF (on = an OPTION on the back of a card); opened from a card back it reads FRONT: ON / OFF, only for a feature with a
     front. Any choice made while off turns the feature on. What the DATES popup holds: controls/dates-popup.js.
   - A feature that is off appears nowhere on the card. Its title on the FEATURES list still opens its popup (Nov 27 2026, Larry: "Click the title to
     open the popup whether or not it has been activated!").

   HOW IT IS SAVED: controls/card-options-list.js (the words in ideas.features; a change sets the card and every card beneath it).
   HOW IT IS BUILT (one tree, one code): the popup shell is the OPTIONS popup (briefing-board/card-back-fixed-rows.js), except Color and Text, which are the
   Gear's own popup (controls/gear-hub.js). This file only finds each feature's existing controls on the open card back and hands them over.
   Public surface: window.FGFeaturePlace  .open(key, level)  .footer(popId, level)  .popIdOf(rowId)  .available(key, back)  .isOn(id, key, back)  .used(key, back)  .parts */
(function(){
  var GEAR_BODY={ color:'color-selector', text:'text' };                     // popups the Gear's own code fills
  var NODE={ lock:'#bb-d-lock, #sb-lock', calendar:'#bb-d-calendar, #idc-calendar', people:'#bb-d-people, #sb-people-btn',
    image:'#bb-d-pic-row, #sb-add-image-wrap', plan:'#sb-plan-step' };
  var CAPTION={ calendar:'Add this card’s dates to your calendar', people:'Who is on this card', image:'Add a picture to this card' };
  // What a popup says when there is nothing to show in it.
  var NOT_HERE={ plan:'Used on plan step cards.' };
  var HEADERS_SAY='Headers only.';
  var ROW_POPS=['order','flags','org','routine','library'];

  function CO(){ return window.FGCardOptions || null; }
  function FR(){ return window.FGCardBackFixedRows || null; }
  function popIdOf(key){ return (key==='start' || key==='due') ? 'dates' : key; }
  function optionOf(key){ var c=CO(); return c ? c.OPTIONS.filter(function(o){ return o.key===key; })[0] : null; }
  function labelOf(popId){ var o=optionOf(popId); return o ? o.label : popId; }   // the name on the board's FEATURES LIST
  // The name on the popup's ID band, where it is longer than the name on the list.
  function titleOf(popId){
    if(popId==='color' && window.T2TColorLook) return T2TColorLook.TITLE;
    if(popId==='lock' && window.FGLockRules) return FGLockRules.TITLE;
    return labelOf(popId);
  }

  // The card back that is on screen.
  function currentBack(){
    var all=document.querySelectorAll('.fg-back-3x5 .fg-back-split');
    for(var i=0;i<all.length;i++){ if(all[i].getClientRects().length) return all[i].closest('.fg-back-3x5'); }
    return null;
  }
  // The checklists built on that back: the main OPTIONS list first, then the rest.
  function instancesIn(back){
    var all=(FR() && FR().instances) ? FR().instances() : {};
    return Object.keys(all).filter(function(k){ return back && back.contains(all[k].block); })
      .map(function(k){ return { key:k, inst:all[k] }; })
      .sort(function(a,b){ return (b.inst.main?1:0)-(a.inst.main?1:0); });
  }
  function mainOf(back){ return instancesIn(back).filter(function(x){ return x.inst.main; })[0] || null; }
  function cardIdOf(back){
    var m=mainOf(back); if(!m) return null;
    var c=m.inst.cfg;
    try{ if(c.cardId) return c.cardId(); if(c.link && c.link.cardId) return c.link.cardId(); }catch(e){}
    return null;
  }
  // A control on the card -- also found while a popup is holding it.
  function findOn(back, sel){
    var el=back ? back.querySelector(sel) : null; if(el) return el;
    var pop=document.querySelector('.fg-opt-popup'); return pop ? pop.querySelector(sel) : null;
  }
  function rowOn(back, rowId){
    var list=instancesIn(back);
    for(var i=0;i<list.length;i++){
      var x=list[i].inst.rows.filter(function(r){ return r.row.id===rowId; })[0];
      if(x) return { key:list[i].key, inst:list[i].inst, row:x.row };
    }
    return null;
  }
  function notesAct(back){
    var m=mainOf(back); if(!m) return null;
    return (m.inst.acts||[]).filter(function(x){ return x.a.optKey==='notes'; })[0] || null;
  }

  function isTaskBack(back){ return !!(back && back.querySelector('#bb-d-duplicate')); }   // only the task card back has its own Draft button id

  // Does this kind of card have a control for the feature?
  function available(key, back){
    back=back||currentBack(); if(!back) return false;
    // Headers-only features are not on a subber (controls/card-options-list.js).
    if(CO() && !CO().allowed(cardIdOf(back), popIdOf(key))) return false;
    var p=popIdOf(key), m=mainOf(back); if(!m) return false;
    if(p==='trivia' || p==='paint' || p==='az' || p==='info' || p==='layout' || p==='topic') return true;
    if(p==='dates') return !!rowOn(back,'dates');
    if(p==='plan' && planView(back)) return true;
    if(GEAR_BODY[p]) return !!(m.inst.acts||[]).filter(function(x){ return x.a.optKey===p; }).length;
    if(p==='priority') return !!m.inst.pri;
    if(p==='links') return !!(m.inst.link || rowOn(back,'links'));
    if(p==='notes') return !!notesAct(back);
    if(p==='review') return !!rowOn(back,'pg');
    if(ROW_POPS.indexOf(p)>=0) return !!rowOn(back,p);
    if(NODE[p]) return !!findOn(back, NODE[p]);
    return false;
  }
  // The open header's PLAN numbers (controls/order-numbers.js); null on a subber or a task card.
  function planView(back){ return (!isTaskBack(back) && window.FGOrderNumbers && FGOrderNumbers.view(cardIdOf(back),'plan')) || null; }
  function locked(back){ var b=findOn(back, NODE.lock); return !!(b && (b.textContent||'').indexOf('🔒')>=0); }
  // On for this card. A locked card always keeps its Lock, so it can never be stuck locked.
  function isOn(id, key, back){ var c=CO(); return !!(c && c.isOn(id,key)) || (key==='lock' && locked(back||currentBack())); }
  // The green check on a plain OPTIONS row: the card is using this feature.
  function used(key, back){
    back=back||currentBack();
    if(key==='lock') return locked(back);
    // Plan: the header is numbering as a PLAN, or the step has a time or is checked done.
    if(key==='plan'){ var pv=planView(back); if(pv && pv.shown()) return true; var t=findOn(back,'#sb-steptime-input'), d=findOn(back,'#sb-stepdone-input'); return !!((t && t.value.trim()) || (d && d.checked)); }
    // Paintbrush: colors are in use on this card, its own or from above.
    // Switched off on this card (Dec 11 2026): no check, even where colors still come from a card above.
    if(key==='paint'){ var held=cardIdOf(back); return !!(window.FGPaintbrush && !FGPaintbrush.isOff(held) && FGPaintbrush.inEffect(held).length); }
    // A-Z: the cards under this one are alphabetized, by its own choice or one from above.
    if(key==='az'){ var at=cardIdOf(back); return !!(at && window.T2TCardOrder && (T2TCardOrder.sorts(at,'headers') || T2TCardOrder.sorts(at,'subbers'))); }
    var r=rowOn(back, popIdOf(key));
    if(r) return r.row.boxes.some(function(id){ var b=document.getElementById(id); return !!(b && b.checked); });
    return false;
  }

  // ---- what the popups carry ------------------------------------------------------------------------------------------------
  function injectStyle(){
    if(document.getElementById('fg-feature-place-style')) return;
    var st=document.createElement('style'); st.id='fg-feature-place-style';
    st.textContent=
      // A plain check on a line of its own (Plan: Step done).
      '.fg-place-check{display:flex!important;align-items:center;gap:4px;margin:0!important;cursor:pointer;white-space:nowrap;font-size:calc(10.5px * var(--fg-text-scale,1));font-weight:700;line-height:1.35;letter-spacing:0;text-transform:none}'
      +'.fg-place-check input{flex:0 0 auto;margin:0;width:13px;height:13px;cursor:pointer;accent-color:#1e9e4a}'
      // A row's own body shows in its popup whether or not the card is using it yet: the choices are always there to make.
      +'.fg-opt-popup.fg-opt-rowpop .fg-opt-pop-body>.bb-addition-body,.fg-opt-popup .fg-opt-pop-body>.fg-lib-body{display:block!important}'
      // A plain control carried into a popup: its button with a few words beside it.
      +'.fg-place-line{display:flex;align-items:center;gap:8px;min-height:30px;font-size:calc(12px * var(--fg-text-scale,1))}'
      +'.fg-place-line .bb-icon-btn{flex:0 0 auto;min-width:30px;height:28px}'
      +'.fg-place-line>:not(span){flex:0 0 auto;width:auto!important;margin:0!important}'
      +'.fg-place-stack{display:flex;flex-direction:column;align-items:flex-start;gap:5px}'
      +'.fg-place-stack>.fg-gh-hubbtn{margin:0}'
      // Plan: Time on one line, Step done under it. Its front, like Order's, is the popup's VIEW.
      +'#sb-plan-step{display:flex;flex-direction:column;align-items:flex-start;gap:6px}'
      +'#sb-plan-step .bb-field{margin:0;width:110px}'
      +'#sb-plan-step input[type=text]{width:100%;box-sizing:border-box;border:1.5px solid var(--bb-accent,#8a7a4a);border-radius:6px;background:#fff;color:inherit;padding:2px 6px;font-family:inherit;font-size:calc(12px * var(--fg-text-scale,1))}'
      +'#sb-plan-step .fg-back-labelrow{display:flex;align-items:center;gap:6px;margin-bottom:2px}'
      +'#sb-plan-step .fg-back-labelrow>label{margin:0}'
      +'#sb-steptime-front-row,.fg-opt-popup .sb-order-top .bb-front-check{display:none!important}'
      +'#sb-plan-step.fg-plan-header #sb-steptime-front-row{display:flex!important;align-items:center;gap:4px}'
      +'.fg-place-stack>span{font-size:calc(12px * var(--fg-text-scale,1));line-height:1.35}'
      +'.fg-opt-popup .fg-place-line{min-height:20px}'
      +'.fg-opt-popup .fg-place-line .bb-icon-btn{height:20px;padding-top:0;padding-bottom:0}'
      +'.fg-opt-popup .fg-lib-body{margin:0;padding:0;border:0}';
    document.head.appendChild(st);
  }
  // The bottom band of every feature's popup (controls/feature-view.js): OPTION: ON / OFF when opened from the Gear (level 2 up), FRONT: ON / OFF when opened from a card back.
  function footer(popId, level){ return window.FGFeatureView ? FGFeatureView.control(popId, level) : null; }

  // ---- opening a feature's popup -------------------------------------------------------------------------------------------
  function line(node, words){
    var d=document.createElement('div'); d.className='fg-place-line';
    var s=document.createElement('span'); s.textContent=words;
    d.appendChild(s); return { box:d, node:node };
  }
  var gearOpen=null;   // {popId, el}: a Color or Text popup this file opened (the same button again closes it)
  async function openGearBody(popId, level, m){
    var f=window.FGGearHub && FGGearHub.FEATURES.filter(function(x){ return x.key===GEAR_BODY[popId]; })[0];
    if(!f || !m.inst.cfg.getItem) return;
    var item=await m.inst.cfg.getItem(); if(!item) return;
    var card=FGGearHub.showPopup(level, 'Feature', titleOf(popId), function(body){ f.body(item, body); }, null);
    if(window.FGFeatureView) FGFeatureView.watch(card.querySelector('.fg-gh-pb'), popId);
    if(window.FGPopupAbout) FGPopupAbout.dress(card, card.querySelector('.fg-gh-pb'), 'Feature', labelOf(popId), { id:popId });
    var foot=footer(popId, level); if(foot) card.appendChild(foot);
    if(window.FGLockRules) FGLockRules.guardPopup(popId, card);
    gearOpen={ popId:popId, el:card };
  }
  // A page's Gear (controls/gear-hub.js): the same features, with no card back under them.
  function openOnPage(popId, level, item){
    var f=GEAR_BODY[popId] && FGGearHub.FEATURES.filter(function(x){ return x.key===GEAR_BODY[popId]; })[0];
    FGGearHub.closeLevel(level);
    var card=FGGearHub.showPopup(level, 'Feature', titleOf(popId), function(body){
      if(f) f.body(item, body);
      else if(popId==='info' && window.T2TInfoFlag) body.appendChild(T2TInfoFlag.chooser(item.id));
      else body.textContent='Settings for this page coming later.';
    }, null);
    if(window.FGPopupAbout) FGPopupAbout.dress(card, card.querySelector('.fg-gh-pb'), 'Feature', labelOf(popId), { id:popId });
  }
  // level: 1 = from the card; higher = on top of that many Gear popups.
  function open(key, level){
    var popId=popIdOf(key), page=window.FGGearHub && FGGearHub.pageItem();
    if(page){ openOnPage(popId, level||2, page); return; }
    var back=currentBack(), m=mainOf(back); if(!m || !FR()) return;
    level=level||1;
    var again=!!(gearOpen && gearOpen.popId===popId && gearOpen.el.isConnected);
    var openId=FR().openId ? FR().openId() : null;
    if(window.FGGearHub) FGGearHub.closeLevel(level);
    gearOpen=null;
    if(again) return;
    if(openId===popId){ FR().closePopup(); return; }
    FR().closePopup();
    injectStyle();
    var has=available(popId,back);
    // A feature that is off opens like any other: making a choice, or lighting a VIEW, switches it on.
    if(has && GEAR_BODY[popId]){ openGearBody(popId, level, m); return; }
    var label=titleOf(popId);
    var spec=has ? specFor(popId, back, m) : null;
    if(!spec){   // nothing for it on this kind of card: one line saying so, over the switches
      var why=document.createElement('div'); why.className='fg-opt-none';
      var named=optionOf(popId);
      why.textContent=(named && named.pending) ? 'Settings coming later.' : ((CO() && !CO().allowed(cardIdOf(back), popId)) ? HEADERS_SAY : (NOT_HERE[popId] || 'Not used on this kind of card.'));
      spec={ key:m.key, row:{ id:popId, label:label, nodes:[why], boxes:[], eyeKeys:[], bodies:[] } };
    }
    FR().openSpec(spec.key, spec.row, level);
    if(window.FGLockRules){ var shown=document.querySelectorAll('.fg-opt-popup'); if(shown.length) FGLockRules.guardPopup(popId, shown[shown.length-1]); }
  }
  function stack(nodes){ var d=document.createElement('div'); d.className='fg-place-stack'; nodes.forEach(function(n){ d.appendChild(n); }); return d; }
  function specFor(popId, back, m){
    var label=popId==='lock' ? titleOf(popId) : labelOf(popId), base={ id:popId, label:label, nodes:[], boxes:[], eyeKeys:[], bodies:[] };
    // PRIORITY: the card's own H M L buttons ride in the popup (and go back to their OPTIONS row on close).
    if(popId==='priority'){
      if(!m.inst.pri) return null;
      base.nodes=[m.inst.pri.cfg.node]; return { key:m.key, row:base };
    }
    // LOCK RULES: what is locked on this card, who set it, and releases (controls/lock-rules.js). The same panel opens from a card front.
    if(popId==='lock'){
      var held=cardIdOf(back); if(!held || !window.FGLockRules || !findOn(back, NODE.lock)) return null;
      base.nodes=[FGLockRules.panel(held)]; return { key:m.key, row:base };
    }
    // PLAN on a header: what it does, then the step's time and done check where the card is a step.
    if(popId==='plan' && planView(back)){
      var says=document.createElement('span'); says.textContent='Numbers the cards below, all the way down.';
      var step=findOn(back, NODE.plan);
      if(step) step.classList.add('fg-plan-header');   // its VIEW is the numbers, so the time keeps its own front check
      var slot=document.createElement('div'); base.nodes=[stack([says, slot])]; if(step) base.inside=[{ node:step, into:slot }]; return { key:m.key, row:base };
    }
    // TIPS & TRIVIA: opened by the flower on the TV frame; the popup only says so (the VIEW under it is the same as every feature's).
    if(popId==='trivia'){
      var tell=document.createElement('span'); tell.textContent='Tips and trivia open from the flower on the TV frame. Switch this off on the MASTER card to remove the flower.';
      base.nodes=[stack([tell])]; return { key:m.key, row:base };
    }
    // INFO ⓘ: words only; the card's own check is its OPTIONS line (controls/info-flag.js).
    if(popId==='info'){
      var infoOn=cardIdOf(back); if(!window.T2TInfoFlag || !infoOn) return null;
      base.nodes=[stack([T2TInfoFlag.chooser(infoOn)])]; base.nodes[0].style.alignItems='stretch'; return { key:m.key, row:base };
    }
    // TOPIC list: what the card's box does, and every page under it in one click (controls/card-options-list.js).
    if(popId==='topic'){
      var topicOn=cardIdOf(back); if(!CO() || !topicOn) return null;
      base.nodes=[CO().topicChooser(topicOn)]; base.nodes[0].style.alignItems='stretch'; return { key:m.key, row:base };
    }
    // LAYOUT: open the layout board for this card, or play what is published (storyboard/story-layout-editor.js).
    if(popId==='layout'){
      var layOn=cardIdOf(back); if(!window.FGStoryEditor || !layOn) return null;
      base.nodes=[stack([FGStoryEditor.chooser(layOn, function(){ FR().closePopup(); if(window.FGGearHub) FGGearHub.close(); })])]; base.nodes[0].style.alignItems='stretch'; return { key:m.key, row:base };
    }
    // A-Z: Headers and Subbers (controls/card-order.js).
    if(popId==='az'){
      var sortOn=cardIdOf(back); if(!window.T2TCardOrder || !sortOn) return null;
      base.nodes=[stack([T2TCardOrder.chooser(sortOn)])]; return { key:m.key, row:base };
    }
    // PAINTBRUSH: this card's three colors (controls/paintbrush.js). Picking them is the switch.
    if(popId==='paint'){
      var brushOn=cardIdOf(back); if(!window.FGPaintbrush || !brushOn) return null;
      base.nodes=[stack([FGPaintbrush.chooser(brushOn)])]; base.nodes[0].style.alignItems='stretch'; return { key:m.key, row:base };
    }
    // DATES: Start, Due, the recorded dates and their checks (controls/dates-popup.js).
    if(popId==='dates'){
      var dates=rowOn(back,'dates'); if(!dates || !window.FGDatesPopup) return null;
      return { key:dates.key, row:FGDatesPopup.row(dates.inst, dates.row, cardIdOf(back)) };
    }
    if(ROW_POPS.indexOf(popId)>=0){ var r=rowOn(back,popId); return r ? { key:r.key, row:Object.assign({}, r.row, { label:label }) } : null; }
    if(popId==='links'){
      var video=rowOn(back,'links'), link=m.inst.link, api=link && link.__api;
      if(!api) return video ? { key:video.key, row:video.row } : null;
      var vb=video ? video.row.bodies.map(function(b){ return findOn(back,'#'+b); }).filter(Boolean) : [];
      // The older video / PDF line shows only on a card that already has one saved; its attach button sits beside the paste box.
      var saved=!!video && (video.row.boxes.some(function(b){ var cb=document.getElementById(b); return !!(cb && cb.checked); })
        || vb.some(function(b){ return Array.prototype.some.call(b.querySelectorAll('input[type=text]'), function(i){ return !!i.value.trim(); }); }));
      var showOld=function(){ vb.forEach(function(b){ b.style.display=saved?'':'none'; }); };
      var file=vb.length ? vb[0].querySelector('input[type=file]') : null;
      link.__body.__attach=file ? function(){ saved=true; showOld(); file.click(); } : null;
      base.nodes=[link.__body].concat(vb);
      base.onOpen=function(){ api.show(); showOld(); };
      // A web address typed into the video / PDF box counts as using that row.
      base.onInput=function(e){ if(video && vb.some(function(b){ return b.contains(e.target); })) video.row.boxes.forEach(function(bid){ var cb=document.getElementById(bid); if(cb && !cb.checked){ cb.checked=true; cb.dispatchEvent(new Event('change',{bubbles:true})); } }); };
      return { key:m.key, row:base };
    }
    if(popId==='notes'){
      var act=notesAct(back); if(!act) return null;
      var btn=document.createElement('button'); btn.type='button'; btn.className='fg-gh-btn'; btn.textContent='Write a note on this card';
      btn.addEventListener('click', function(e){ e.stopPropagation(); FR().closePopup(); if(window.FGGearHub) FGGearHub.close(); act.a.run(); });
      base.nodes=[stack([btn])]; return { key:m.key, row:base };
    }
    if(popId==='review'){
      var pg=rowOn(back,'pg'); if(!pg) return null;
      var who=findOn(back,'#bb-d-reviewer, #idc-reviewer'), whoField=who && who.closest('.bb-field');
      base.nodes=[pg.row.d].concat(pg.row.bodies.map(function(b){ return findOn(back,'#'+b); }), [whoField]).filter(Boolean);
      return { key:m.key, row:base };
    }
    if(NODE[popId]){
      var el=findOn(back, NODE[popId]); if(!el) return null;
      if(CAPTION[popId]){ var l=line(el, CAPTION[popId]); base.nodes=[l.box]; base.inside=[{ node:el, into:l.box }]; }
      else base.nodes=[el];
      // The board-wide Initials on cards switch belongs to People (Nov 27 2026).
      if(popId==='people' && window.FGGearBoardTools){ var initials=FGGearBoardTools.initialsSwitch(back); if(initials) base.nodes.push(initials); }
      return { key:m.key, row:base };
    }
    return null;
  }

  // The pieces of the card back that controls/feature-view.js reads.
  var parts={ currentBack:currentBack, cardIdOf:cardIdOf, mainOf:mainOf, rowOn:rowOn, findOn:findOn, popIdOf:popIdOf, locked:locked, isTaskBack:isTaskBack,
    notesAct:notesAct, injectStyle:injectStyle, openCardId:function(){ var b=currentBack(); return b ? cardIdOf(b) : null; } };
  window.FGFeaturePlace={ open:open, footer:footer, popIdOf:popIdOf, available:available, isOn:isOn, used:used, parts:parts };
})();
