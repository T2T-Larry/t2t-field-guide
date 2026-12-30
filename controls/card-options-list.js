/* CARD OPTIONS LIST -- the one list of every OPTION a card back can offer (Nov 24 2026, Larry: "GEAR PREFERENCES needs a list of all potential OPTIONS for a card as a
   checklist. When checked, these OPTIONS will be listed on the cards ... Start Date and Due Date are two lines ... and add color and text").

   WHAT YOU SEE
   NAMES (Nov 26 2026, Larry): FEATURES is this checklist; a checked feature shows up as an OPTION on the card.
   - THE BOARD IS THE LIST (Nov 29 2026, Larry: "The currently 17 items in the FEATURES LIST plus the ALL should automatically become the FEATURES
     checklist in SETTINGS", "List = SUBJECTS only"). Settings > Features = ALL, then the SUBJECT of each card directly under the FEATURES LIST header on
     the MASTER board, in board order. Add, rename, move or trash a card there and the checklist follows the next time Settings opens. The database hands
     the names to every member (feature_list(), database-changes/2026-11-29 feature list.sql); this device remembers the last answer.
   - A name the code does not know yet is a FEATURE not built yet: it is on the list, its box saves, and its popup says "Settings coming later."
     Building it = one entry in OPTIONS and one line in BOARD below (keyed by the board card, so renaming the card keeps it working).
   - Checked = the option is listed on this card's back (in its OPTIONS checklist, or in its Gear for Organization, Routine, Budget, Links).
     Unchecked = it is not listed there. Whatever was saved on the card stays, so checking it again brings it back exactly as it was.
   - ALL (Nov 26 2026, Larry: "toggle ALL features on or off"): the box at the top checks or unchecks every feature at once. It shows a dash when only some are checked.
   - Like the Feature breakers, a change sets the card and every card beneath it. A card below can change it again for itself and its own children.
   - NEW CARDS (Dec 1 2026): a card made later starts with the words saved on the card it is made under (a database rule,
     database-changes/2026-12-01 new cards follow parent.sql). A new task keeps its Custom Combo: no off- words are passed to it.
   - ALL BLANK (Nov 27 2026, Larry: "Set default on FEATURES checklist to all blank"): no feature starts checked, except those marked startsOn (Quick Pick, Priority). A card has a feature once someone
     checks it (on that card or on one above it). Nothing saved on a card is erased while its feature is unchecked.
   - CUSTOM COMBOS (Nov 27 2026, Larry: "Briefing Cards are a Custom Combo!"): a combo is a named set of features that starts checked on one kind of
     card (COMBOS below). Briefing Board task cards start with theirs; an unchecked word saved on a card still wins.
     Saved Color, Text look and A-Z order keep showing until a card is explicitly unchecked (controls/feature-breakers.js, isOffRow); linked words likewise.

   HOW IT IS SAVED (no new column): the same ideas.features word list the Feature breakers use (controls/feature-breakers.js, writeStored).
     off-<key>  = the option has been switched off for the card.
     on-<key>   = the option has been switched on for the card.
     Neither word = unchecked, unless the card's Custom Combo holds the feature. A change writes one and removes the other.

   HOW THE CARD BACK FOLLOWS IT: card-back-fixed-rows.js asks applyTo(instance) every time it paints; rows and their opened bodies for an option that is off get the
   class fg-opt-off (display none). The Plan fields (Time, Step done) are found by selector.

   WHAT IS NOT ON THE LIST (Nov 25 2026, Larry): only FEATURES (things a person can choose to have, with an on-off) are listed. Attachments is a
   FUNCTION (always there, how a card works), so it is not an option and is never hidden; Link arrows is part of the one LINK option.
   IMAGE, LIBRARY, LINK (Nov 29 2026): they sit under FUNCTIONS on the board, so while they are off the FEATURES LIST they are FUNCTIONS here too
   (fn: below): never off (old off- words on cards are passed over, and kept), seen in Settings only or also on the card back (Nov 30 2026: Library starts
   in Settings only, Image and Link on the back). Move one of their board cards into the
   FEATURES LIST and it is a feature with a box again.

   THE SWITCH AT THE FOOT OF EVERY FEATURE POPUP (Dec 19 2026, Larry; before that VIEW: FRONT · BACK · GEAR, Nov 28 2026 "SOP for all FEATURES!"): OPTION: ON / OFF when the
   popup is opened from the Gear, FRONT: ON / OFF when opened from a card back (controls/feature-view.js). Back is saved
   as opt-<key> (on the card back) / util-<key> (Gear only); neither word = the starting place (place:'utility' below = Gear only, else on the card back).
   A box on this list is checked while the feature is seen anywhere.
   DATES (Nov 27-28 2026): Dates is one feature made of Start Date and Due Date (the 'part' lines
   below, each saved under its own word and checked one by one in its popups, controls/dates-popup.js). Dates is on while either date is, unless Dates itself is
   switched off (off-dates), which keeps the checks. Draft (once Duplicate) is a FUNCTION, not on this list: its button is on every card back (Nov 28 2026). Account is no longer a feature: My Info and Sign Out open from your name
   (people-team/name-hub.js).

   ADDING AN OPTION LATER: one line in OPTIONS, and its board card in BOARD. If it is a checklist row, add its row id to ROW_KEYS; if it is a plain button row, give the action an optKey.
   Public surface: window.FGCardOptions  .OPTIONS  .isOn(id,key)  .isOff(id,key)  .isOffFeature(id,key)  .chosen(id,key)  .isOnWords(features,key,kind)
   .set(id,key,on)  .setLevel(id,key,n,here)  .activate(id,key)  .use(id,key)  .rest(id,key)  .setAll(id,on)  .placeOf(id,key)  .applyTo(instance)  .panel(item,box)  .actions(getItem)
   .isFunction(key)  .loadList() */
(function(){
  var OPTIONS=[
    { key:'color',    label:'Color',  place:'utility' },
    // DATES is one feature on this list; its popup checks Start Date and Due Date one by one (Nov 28 2026).
    { key:'dates',    label:'Dates', parts:['start','due'] },
    { key:'due',      label:'Due Date', part:'dates' },
    { key:'image',    label:'Image', fn:true },
    // LAYOUT (Dec 13 2026, Larry: "available from any card"): off unless checked. Its popup opens the layout board (storyboard/story-layout-editor.js).
    { key:'layout',   label:'Layout' },
    { key:'library', label:'Library', fn:true, breaker:true, place:'utility' },   // while it is a feature, the Library breaker (controls/feature-breakers.js) is its switch
    { key:'links',    label:'Link', fn:true },
    { key:'lock',     label:'Lock',  place:'utility' },
    { key:'notes',    label:'Notes'},
    // QUICK PICK (was PAINTBRUSH; Dec 19 2026, Larry: "a sub-feature on the COLOR panel"): a part of Color, not a feature of its own. It is not on the FEATURES list or the card
    // back; its switch and its colors are in the COLOR popup (the switch in its bottom band). On unless switched off (startsOn); off on a card = clicks leave it alone. Its switch is its own, so Color's VIEW does not turn it off (sub = where it is held).
    // It keeps the key 'paint', so the on-paint / off-paint words already saved on cards still hold.
    { key:'paint',    label:'Quick Pick', sub:'color', place:'utility', startsOn:true },
    { key:'order',    label:'Count'},   // COUNT (Dec 8 2026): numbers one level. It keeps Order's key, so every saved choice carries over.
    { key:'az',       label:'A-Z'},   // its own feature again (Dec 8 2026); it can be combined with Order
    { key:'people',   label:'People'},
    // PRIORITY (Dec 5 2026, Larry: "already part of TASK. We just need to make it available for all cards"): on unless switched off, on every kind of card.
    { key:'priority', label:'Priority', startsOn:true },
    { key:'review',   label:'P&G'},
    { key:'org',      label:'Organization', place:'utility' },
    // PLAN also numbers all the way down from a header (Dec 8 2026, controls/order-numbers.js).
    // PLAN (Nov 27 2026, Larry: "Consolidate features: Plan step time and Step Done into 'Plan' feature"): one switch; its popup holds Time and Step done.
    { key:'plan',     label:'Plan'},
    { key:'flags',    label:'Signal Flags'},
    // INFO ⓘ (Dec 11 2026): a feature of its own, apart from the signal flags. On unless switched off (startsOn: the ⓘ was already live); off = the ⓘ is gone from every card face and picker, the INFO headers stay.
    { key:'info',     label:'Info', startsOn:true },
    { key:'routine',  label:'Routine', place:'utility' },
    { key:'start',    label:'Start Date', part:'dates' },
    { key:'text',     label:'Text',  place:'utility' },
    // TIPS & TRIVIA (Nov 27 2026, Larry: "add as feature"): unchecked at the top card removes the flower on the TV frame and the other Trivia buttons.
    { key:'trivia',   label:'Tips & Trivia', place:'utility' },
    // TOPIC list (Dec 27 2026, Larry: "TOPIC [on/off] should be on every card as an OPTION, if selected as a FEATURE in the GEAR? Default to on card and ON").
    // Headers only. The card's own box is ideas.topic_hidden (not a features word, so new cards do not inherit it). Off = left off the A-Z TOPIC list, still found by typing.
    { key:'topic',    label:'TOPIC list', startsOn:true }
  ];
  // FEATURE IDEAS (Nov 25 2026, Larry): BUDGET is not a feature until it has a VISION of its own, so it is hidden from every card back and is not on the list.
  OPTIONS.push({ key:'budget', label:'Budget', idea:true, place:'utility' });
  // THE BOARD CARDS: [card under FEATURES LIST (or FUNCTIONS) on the MASTER board, its subject when this was written, the key the code knows it by].
  // This is also the list shown until the board has been read on this device.
  var BOARD=[
    ['ee98ad0b-eedf-4f41-ad17-b91cefb01f5e','Color','color'],
    ['9932b85f-8437-4762-9c2a-3825f886a5bd','Custom Combos',null],
    ['2415023c-1274-4aae-8bdb-527278ffbc6e','Dates','dates'],
    ['1ffd8ec8-c641-4db4-add1-9c87d33e03e2','A-Z','az'],
    ['6c7271ac-83e9-4ca9-b1ac-22009cc0833f','Layout','layout'],
    ['4f33e4e4-9f90-4cb0-a40b-771acbd94fda','Lock','lock'],
    ['b2e1104a-99c3-4c2d-840d-7960b2b8dc7f','Notes','notes'],
    ['67b2303b-3947-4519-a8a5-136736095a8e','Count','order'],
    ['740b66a2-8291-46ba-b98c-f99043148a00','Organization','org'],
    ['4b0c9145-de40-4365-8080-1b2026631981','P&G','review'],
    ['513d4904-badf-49d9-a58b-0c31c9a5b3c7','People','people'],
    ['b16c4364-9d85-4573-8c61-36dbf9641378','Plan','plan'],
    ['26a64557-8d26-4c14-b4d8-948512c9119f','Priority','priority'],
    ['8f118d68-a4e1-4931-9ad2-9b18dbff569c','Routine','routine'],
    ['7edc8cae-1946-4efe-863b-bc26b93bb47e','Signal Flags','flags'],
    ['7f012899-5f3b-4939-8e17-3cf6bf8ab2b0','Info','info'],
    ['4afb7f7d-5b8d-4644-92a4-7a0fb59f5340','Tags',null],
    ['74feacf7-9202-42e6-84de-0b60eb42c81f','Text','text'],
    ['d818dd85-c470-4867-8c97-1697c0b9a8a2','Tips & Trivia','trivia'],
    ['ed405491-9788-4404-9807-5627d4baae40','TOPIC list','topic']
  ];
  // The Functions' own board cards: should one be moved into the FEATURES LIST, it is known.
  var BOARD_FUNCTIONS={ 'c419f4de':'image', '17712cf4':'library', '8d6ca401':'links' };
  // The checklist, in board order (the OPTIONS entries themselves).
  var LIST=[];
  function keyFor(id,name){
    var i, low=String(name).toLowerCase();
    for(i=0;i<BOARD.length;i++){ if(BOARD[i][0]===id && BOARD[i][2]) return BOARD[i][2]; }
    if(BOARD_FUNCTIONS[String(id).slice(0,8)]) return BOARD_FUNCTIONS[String(id).slice(0,8)];
    // A card made again under the same name is still that feature.
    for(i=0;i<BOARD.length;i++){ if(BOARD[i][2] && BOARD[i][1].toLowerCase()===low) return BOARD[i][2]; }
    return 'x-'+String(id).slice(0,8);   // not built yet
  }
  // rows = [{id, name}] in board order.
  function useList(rows){
    var seen={};
    LIST=rows.map(function(r){
      var key=keyFor(r.id, r.name); if(seen[key]) key='x-'+String(r.id).slice(0,8);
      seen[key]=true;
      var o=optOf(key);
      if(!o){ o={ key:key, pending:true, place:'utility' }; OPTIONS.push(o); }
      o.label=r.name;
      return o;
    });
  }
  // A FUNCTION is never off: no on-off. It is one only while the board keeps it off the FEATURES LIST.
  function isFn(o){ return !!(o && o.fn && LIST.indexOf(o)<0); }
  function isFunction(key){ return isFn(optOf(key)); }
  // CUSTOM COMBOS: kind of card -> the features that start checked on it. 'task' = a Briefing Board card (the set those cards had on Nov 27 2026).
  var COMBOS={
    task:['color','due','image','links','lock','notes','people','priority','review','org','plan','flags','routine','start','text','trivia']
  };
  // Which checklist row (card-back-fixed-rows.js row id) belongs to which option. Dates is one row that opens both date fields, so each field follows its own option.
  var ROW_KEYS={ dates:['start','due'], flags:['flags'], routine:['routine'], budget:['budget'], links:['links'], org:['org'], order:['order'], image:['image'], attach:['attach'] };
  // Plain fields on a back that are options too (found by selector).
  var FIELD_SELECTORS={ plan:'#sb-plan-step',
    lock:'#bb-d-lock, #sb-lock',
    // PEOPLE (Nov 25 2026, Larry): unchecked People usually means one person on this board, so the 👥 button AND the PRIMARY head (👤) in the card back's top right hide with it.
    people:'#bb-d-people, #sb-people-btn, #bb-d-primary-cdrop, #sb-primary-trigger',
    image:'#sb-add-image-wrap, #bb-d-pic-row',   // Nov 26 2026 (Larry: "Image button is still on cards with no way to hide it"): the picture button follows the Image option, on both card backs
    review:'.bb-pg-band' };   // P&G review = the PRO and GROW boxes; VERIFIED stays, because it is how a finished card reaches the Archive
  function R(){ return window.FGLibraryRibbons || null; }
  function FB(){ return window.FGFeatureBreakers || null; }
  function optOf(key){ for(var i=0;i<OPTIONS.length;i++){ if(OPTIONS[i].key===key) return OPTIONS[i]; } return null; }
  function words(id){ var f=R() ? R().state(id).features : ''; return ','+String(f||'')+','; }
  // A task card is one the Briefing Board is holding; every other card is an idea card.
  function kindOf(id){ return (window.T2TBriefingBoard && T2TBriefingBoard.findCard(id)) ? 'task' : 'idea'; }
  // HEADERS ONLY (Dec 8 2026, Larry: "A subber should never be allowed to select a header only feature"): these arrange the cards under a header.
  var HEADERS_ONLY=['order','az','topic'];
  function isSubber(id){
    var r=(typeof _sboardAllRowsById!=='undefined') ? _sboardAllRowsById[id] : null;
    return !!r && ['text','image','link'].indexOf(r.content_type)>=0;
  }
  // A task card carries no front number either: it is numbered only as a step of a PLAN (Dec 8 2026).
  function allowed(id,key){
    if((key==='order' || key==='topic') && kindOf(id)==='task') return false;
    // A subber chooses no numbering; Plan is on one only as a step (time, done) of a PLAN board.
    if(key==='plan' && isSubber(id) && !(typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard)) return false;
    return !(HEADERS_ONLY.indexOf(key)>=0 && isSubber(id));
  }
  function inCombo(key,kind){ return !!COMBOS[kind] && COMBOS[kind].indexOf(key)>=0; }
  // The answer from a card's saved words (a card front has them on its row already).
  function isOnWords(features,key,kind){
    var o=optOf(key); if(!o || isFn(o)) return true;
    if(o.parts) return o.parts.some(function(k){ return saidOn(features,k,kind); });   // Dates is on while either date is
    if(o.breaker) return (','+String(features||'')+',').indexOf(','+key+',')>=0;
    return saidOn(features,key,kind);
  }
  // What the saved words alone say about one key.
  function saidOn(features,key,kind){
    var o=optOf(key);
    // A feature made of parts (Dates) is switched off as a whole by its own word, so the choice of parts is kept for later.
    if(o && o.part && (','+String(features||'')+',').indexOf(',off-'+o.part+',')>=0) return false;
    if(idleSaid(features,key)) return false;
    return saidChosen(features,key,kind);
  }
  // TWO SWITCHES (Dec 5 2026, Larry: "Only FEATURES checked on the FEATURES list in SETTINGS should be visible on a card. When checked on a card, it is
  // activated."): SETTINGS puts a feature on the card's list (off- word = not on it); the card's own check activates it (idle- word = listed, box empty).
  function idleSaid(features,key){
    var o=optOf(key), w=','+String(features||'')+',';
    return w.indexOf(',idle-'+key+',')>=0 || !!(o && o.part && w.indexOf(',idle-'+o.part+',')>=0);
  }
  // Checked on the FEATURES list in SETTINGS, activated on the card or not.
  function inSettings(id,key){
    var o=optOf(key); if(!o || isFn(o) || o.breaker) return isOn(id,key);
    var w=words(id), kind=kindOf(id);
    if(o.parts) return w.indexOf(',off-'+key+',')<0 && o.parts.some(function(k){ return saidChosen(w,k,kind); });
    return saidChosen(w,key,kind) && !(o.part && w.indexOf(',off-'+o.part+',')>=0);
  }
  function saidChosen(features,key,kind){
    var w=','+String(features||'')+',';
    if(w.indexOf(',off-'+key+',')>=0) return false;
    var o=optOf(key);
    // PLAN and COUNT are a pair: where Count is on the list, Plan is too, unless Plan itself is switched off (Dec 8 2026).
    if(key==='plan' && kind!=='task' && w.indexOf(',on-order,')>=0) return true;
    return !!(o && o.startsOn) || w.indexOf(',on-'+key+',')>=0 || inCombo(key,kind);
  }
  // A part's own check (Start Date, Due Date), whether or not the whole feature is on.
  function chosen(id,key){ return saidChosen(words(id), key, kindOf(id)); }
  function isOn(id,key){
    var o=optOf(key); if(!o || isFn(o)) return true;
    if(o.breaker) return !!(FB() && FB().isOn(id,key));
    return isOnWords(words(id), key, kindOf(id));
  }
  // Unchecked on purpose (an off- word is saved), as against never chosen.
  function isOff(id,key){ return !isFunction(key) && words(id).indexOf(',off-'+key+',')>=0; }
  // Switched off on purpose, as a whole feature.
  function isOffFeature(id,key){
    var o=optOf(key); if(!o) return false;
    if(idleSaid(words(id),key)) return true;
    if(o.parts) return isOff(id,key) || o.parts.every(function(k){ return isOff(id,k); });
    return isOff(id,key);
  }
  // Set an option on or off for the card and every card beneath it. Returns the number of cards changed.
  async function set(id,key,on){
    var o=optOf(key), fb=FB(); if(!o || !fb) throw new Error('not available here');
    if(isFn(o)) return 0;
    if(o.breaker) return fb.flip(id, key, on);
    if(!on) return fb.writeMany(id, wordsFor(o,false));
    // Checked in SETTINGS = on the card's list, waiting for the card's own check.
    return fb.writeMany(id, onWords(id,o).filter(function(w){ return w.key!=='idle-'+o.key; }).concat([{key:'idle-'+o.key, on:true}]));
  }
  // Not activated on the card, still on its list.
  function idleWords(o){
    if(o.breaker) return wordsFor(o,false);
    var kept=o.parts ? [{key:'off-'+o.key, on:false}] : [{key:'on-'+o.key, on:true}, {key:'off-'+o.key, on:false}];
    return kept.concat([{key:'idle-'+o.key, on:true}]);
  }
  // Switching on: a feature made of parts comes back with the parts last chosen, or all its main parts when none is.
  function onWords(id,o){
    if(!o.parts) return wordsFor(o,true);
    var none=!o.parts.some(function(k){ return chosen(id,k); });
    return [{key:'off-'+o.key, on:false}, {key:'idle-'+o.key, on:false}].concat(none ? o.parts.reduce(function(all,k){ return all.concat(wordsFor(optOf(k),true)); }, []) : []);
  }
  // The saved words that make an option on or off. A breaker is saved under its own key; every other option writes its on- or off- word and removes the
  // other, so a choice made above holds the same on every type of card beneath.
  function wordsFor(o,on){
    if(o.breaker) return [{key:o.key, on:on}];
    // A feature made of parts has one word of its own for off; switching it on as a whole sets its main parts.
    if(o.parts){
      var own=[{key:'off-'+o.key, on:!on}, {key:'idle-'+o.key, on:false}];
      return on ? o.parts.reduce(function(all,k){ return all.concat(wordsFor(optOf(k),true)); }, own) : own;
    }
    return [{key:'on-'+o.key, on:on}, {key:'off-'+o.key, on:!on}, {key:'idle-'+o.key, on:false}];
  }
  // Where a checked feature shows: 'option' (on the card) or 'utility' (only opened from the Gear's list).
  function placeOf(id,key){
    var o=optOf(key);
    // Dates is on the card when a date that is switched on (or, with none on, either date) is placed there.
    if(o && o.parts){ var live=o.parts.filter(function(k){ return isOn(id,k); }); return (live.length ? live : o.parts).some(function(k){ return placeOf(id,k)==='option'; }) ? 'option' : 'utility'; }
    // A feature that is on is on the card back (Dec 4 2026: VIEW is OFF · BACK · FRONT). Only a function, and the parts held in a popup, can wait in Settings.
    if(o && !isFn(o) && !(o.part && o.place==='utility')) return 'option';
    var w=words(id);
    if(w.indexOf(',util-'+key+',')>=0) return 'utility';
    if(w.indexOf(',opt-'+key+',')>=0) return 'option';
    return (o && o.place) || 'option';
  }
  // VIEW: FRONT · BACK · GEAR (Nov 28 2026, controls/feature-view.js). n: 0 = off; 1 = on, opened from the Gear only; 2 or 3 = also listed on the card
  // back (the front itself is each card's own switch). here = a choice made on one card: its place is written to that card only.
  async function setLevel(id,key,n,here){
    var o=optOf(key), fb=FB(); if(!o || !fb) throw new Error('not available here');
    // A FUNCTION is never off, so only its place is saved: Settings only, or also on the card back (Nov 30 2026).
    if(isFn(o)){
      var where=[{key:'util-'+key, on:n<2}, {key:'opt-'+key, on:n>=2}];
      return here ? fb.writeOne(id, where) : fb.writeMany(id, where);
    }
    if(n===0) return fb.writeMany(id, idleWords(o));
    var onBack=n>=2, switching=isOn(id,key) ? [] : onWords(id,o);
    var place=(o.parts || [key]).reduce(function(all,k){ return all.concat([{key:'util-'+k, on:!onBack}, {key:'opt-'+k, on:onBack}]); }, []);
    if(!here) return fb.writeMany(id, switching.concat(place));
    await fb.writeOne(id, place);
    if(switching.length) await fb.writeMany(id, switching);
  }
  // A CHOICE IN A FEATURE'S OWN POPUP SWITCHES IT ON, SEEN IN THE GEAR (A-Z, controls/card-order.js): the place is this card's, "on" holds beneath too.
  async function activate(id,key){
    var o=optOf(key), fb=FB(); if(!o || !fb) throw new Error('not available here');
    if(isFn(o)) return 0;
    await fb.writeOne(id, [{key:'util-'+key, on:true}, {key:'opt-'+key, on:false}]);
    return fb.writeMany(id, wordsFor(o,true));
  }
  // USED FROM ITS OWN POPUP (Dec 7 2026, a STYLE picked in Order showed no numbers): checked on this card and the cards below, VIEW left where it is.
  // set(id,key,true) is the SETTINGS box only: it lists the feature and leaves the card's own check empty.
  async function use(id,key){
    var o=optOf(key), fb=FB(); if(!o || !fb) throw new Error('not available here');
    if(isFn(o)) return 0;
    return fb.writeMany(id, onWords(id,o));
  }
  // Nothing left checked: off on this card and the cards beneath it, the same rule as every other choice (Dec 11 2026, Larry: "same rule for all features.
  // One tree. One rule. One code."). A card beneath that makes its own choice later still keeps it.
  async function rest(id,key){
    var o=optOf(key), fb=FB(); if(!o || !fb) throw new Error('not available here');
    if(isFn(o)) return 0;
    return fb.writeMany(id, idleWords(o));
  }
  // The options on the checklist: the board's list (a part of a feature is held under that feature, and BUDGET is not on the board's list).
  function listed(){ return LIST.slice(); }
  // Read the list from the board again (controls/board-list.js).
  var source=null;
  function loadList(){ return source ? source.load() : null; }
  // Every listed option on or off together, saved in one pass.
  async function setAll(id,on){
    var fb=FB(); if(!fb) throw new Error('not available here');
    return fb.writeMany(id, listed().reduce(function(all,o){
      // ALL checked lists everything; what a card already has activated stays as it is.
      if(on) return isOn(id,o.key) ? all : all.concat(wordsFor(o,true), [{key:'idle-'+o.key, on:true}]);
      return all.concat(wordsFor(o,false));
    }, []));
  }

  function injectStyle(){
    if(document.getElementById('fg-card-options-style')) return;
    var st=document.createElement('style'); st.id='fg-card-options-style';
    st.textContent='.fg-opt-off{display:none!important}'
      // Columns that read A to Z downward, so the whole list shows in the standard popup (Nov 26 2026, Larry).
      +'.fg-co-list{column-width:98px;column-gap:6px}'
      +'.fg-co-row{display:flex;align-items:center;gap:4px;min-height:calc(16px * var(--fg-text-scale,1));cursor:pointer;break-inside:avoid;line-height:1.15}'
      +'.fg-co-row input{flex:0 0 auto;margin:0;width:12px;height:12px;cursor:pointer;accent-color:#1e9e4a}'
      +'.fg-co-lab{flex:1 1 auto;min-width:0;font-weight:700;font-size:calc(10.5px * var(--fg-text-scale,1))}'
      +'.fg-co-all .fg-co-lab{text-transform:uppercase;letter-spacing:1px}'
      // A SYSTEM (controls/systems-list.js): all caps with a bullet where a feature has its box, since it is always there.
      +'.fg-co-sys{align-items:flex-start;margin-bottom:2px}'
      +'.fg-co-sys::before{content:"\\2022";flex:0 0 12px;text-align:center;font-weight:700;font-size:calc(10.5px * var(--fg-text-scale,1))}'
      +'.fg-co-sys .fg-co-lab{text-transform:uppercase}'
      +'button.fg-co-lab{padding:0;border:0;background:transparent;color:inherit;font-family:inherit;line-height:inherit;text-align:left;cursor:pointer}'
      +'button.fg-co-lab:hover{text-decoration:underline}'
      +'button.fg-co-info{flex:0 0 auto;min-width:0;min-height:0;margin:0;padding:0 2px;border:0;background:transparent;color:inherit;cursor:pointer;font-size:calc(12px * var(--fg-text-scale,1));line-height:1}'
      +'button.fg-co-info[hidden]{display:none}';
    document.head.appendChild(st);
  }

  // ---- the card back follows the list ---------------------------------------------------------------------------------------
  function cardIdOf(inst){
    var c=inst && inst.cfg; if(!c) return null;
    try{ if(c.cardId) return c.cardId(); if(c.link && c.link.cardId) return c.link.cardId(); }catch(e){}
    return null;
  }
  function show(el,on){ if(el) el.classList.toggle('fg-opt-off', !on); }
  function applyTo(inst){
    var id=cardIdOf(inst); if(!id) return;
    // The saved list is read fresh whenever this back is showing a different card than the last time.
    if(inst.__optCard!==id){
      inst.__optCard=id;
      if(R()) R().fetchOne(id).then(function(){ if(inst.__optCard===id && window.FGCardBackFixedRows) FGCardBackFixedRows.sync(); });
    }
    var P=window.FGFeaturePlace || null, back=inst.block ? inst.block.closest('.fg-back-3x5') : null;
    // on = checked for this card; here = checked AND placed on the card (a UTILITY waits in the Gear).
    function on_(k){ return P ? P.isOn(id,k,back) : isOn(id,k); }
    // Seen on the front of a card means listed on its back too (controls/feature-view.js).
    function here(k){
      var V=window.FGFeatureView;
      if(V && P && back && V.level(P.parts.popIdOf(k), back)>=2) return true;
      return on_(k) && placeOf(id,k)==='option';
    }
    // THE MAIN CHECKLIST LISTS WHAT SETTINGS CHECKS (Dec 5 2026), activated or not; a feature seen on this card is listed too. A function has no
    // SETTINGS check, so it lists while it is on the card back.
    function listed(k){
      var o=optOf(k);
      if(!inst.main || !P || !back || !o || o.idea || !P.available(k,back)) return false;
      // Dec 9 2026 (Larry: COLOR set OFF still showed on the back): Color switched off in its popup (VIEW OFF) leaves the card back; it comes back from the Gear's FEATURES list.
      if(k==='color' && idleSaid(words(id),k)) return false;
      if(isFn(o)) return here(k);
      return LIST.indexOf(o)>=0 && (inSettings(id,k) || here(k));
    }
    function row(k){ return inst.main ? listed(k) : here(k); }
    (inst.rows||[]).forEach(function(x){
      var keys=ROW_KEYS[x.row.id]; if(!keys) return;
      var on=keys.some(on_);
      // (The older video / PDF line is held in the one Link row, so it adds no second row.)
      if(x.row.d) show(x.row.d, (inst.main && !(x.row.id==='links' && inst.link)) ? listed(x.row.id) : keys.some(here));
      (x.row.bodies||[]).forEach(function(bid){
        var b=document.getElementById(bid); if(!b) return;
        // A popup shows everything it holds, on or off: its choices always work.
        var held=!!b.closest('.fg-opt-popup'), own=x.row.id==='dates';
        show(b, held || (own ? on_(bid.indexOf('-start-')>=0 ? 'start' : 'due') : on));
      });
    });
    if(inst.block){
      Array.prototype.forEach.call(inst.block.querySelectorAll('[data-fg-opt]'), function(d){ show(d, row(d.getAttribute('data-fg-opt'))); });
      // The plain rows for features whose control lives elsewhere (Account, Lock, People, Organization, Routine, Library).
      Array.prototype.forEach.call(inst.block.querySelectorAll('[data-fg-proxy]'), function(d){
        var k=d.getAttribute('data-fg-proxy');
        // READ ONLY (Dec 5 2026, Larry: "If READ ONLY is on, it must be visible on the back of a card and checked"): on shows it, with no VIEW choice.
        var twice=(inst.rows||[]).some(function(x){ return x.row.id===k; });
        show(d, !!P && !twice && ((k==='lock' && P.used(k,back)) || (inst.main ? listed(k) : (here(k) && P.available(k,back)))));
        var name=d.querySelector('label>span'), o=optOf(k); if(name && o && name.textContent!==o.label) name.textContent=o.label;
        var cb=d.querySelector('input'); if(cb && P){ var u=P.used(k,back); cb.checked=u; cb.setAttribute('data-st', u?'1':'0'); }
      });
    }
    // Priority and the LINK arrows (which follow the one LINK option) are built into the main checklist by the card back itself.
    if(inst.pri && inst.pri.d) show(inst.pri.d, row('priority'));
    if(inst.pri && inst.pri.field) show(inst.pri.field, on_('priority') || here('priority'));   // H M L beside the SUBJECT
    if(inst.link){ show(inst.link, row('links')); if(inst.link.__body) show(inst.link.__body, on_('links') || !!inst.link.__body.closest('.fg-opt-popup')); }   // Nov 25 2026 (Larry): LINK is one feature; its arrows are part of it, not a separate option
    Object.keys(FIELD_SELECTORS).forEach(function(k){
      Array.prototype.forEach.call(document.querySelectorAll(FIELD_SELECTORS[k]), function(el){
        // A control a popup is holding always shows, wherever the feature is seen.
        if(el.closest('.fg-opt-popup')){ show(el, true); return; }
        // Each card answers only for its own back: a field sitting on a different card back follows that card's list, not this one's.
        var home=el.closest('.fg-back-3x5');
        if(home && back && home!==back) return;
        // A button lent to a Gear popup is on no card for the moment: its id says which kind of back it belongs to (bb-... = task, sb-/idc-... = the others).
        if(!home && el.id && inst.block && /^(bb|sb|idc)-/.test(el.id) && (el.id.indexOf('bb-')===0) === !!inst.block.closest('.fg-cardback-idea')) return;
        // A locked card always keeps its Lock button, so it can never be stuck locked.
        var stuck = k==='lock' && (el.textContent||'').indexOf('\uD83D\uDD12')>=0;
        show(el, here(k) || stuck);
      });
    });
  }

  // ---- Color and Text: check box rows like Notes (Nov 25 2026, Larry: Color had no check box); the box shows the card has its own color / text look, and a click opens the feature's popup (controls/feature-place.js, one tree, one code) -----------------
  function actions(getItem){
    function opener(key){ return function(){ if(window.FGFeaturePlace) FGFeaturePlace.open(key, 1); }; }
    // INFO ⓘ (Dec 11 2026, Larry: "Activate this card to display (i) as an OPTION"): the card's own check. On = an INFO header under the card (the card a header) and, once that header has words, the ⓘ on the card face (controls/info-flag.js). It is on the back while Info ⓘ is checked in the Gear and its VIEW is BACK.
    // Dec 13 2026, Larry: the check is the switch (on = on the card front); the name opens the panel.
    var infoRow={ label:'Info', title:'Show Info on this card', optKey:'info', icon:'', checkbox:true, toggle:true, open:opener('info'),
      probe:function(){ return Promise.resolve(getItem()).then(function(i){ return (i && window.T2TInfoFlag) ? T2TInfoFlag.hasFlag(i.id) : false; }); },
      run:function(){
        return Promise.resolve(getItem()).then(async function(i){
          if(!i || !window.T2TInfoFlag || !window.FGFeatureView) return;
          var had=await T2TInfoFlag.hasFlag(i.id);
          await FGFeatureView.setLevel('info', had ? 2 : 3);
          infoRow._on=T2TInfoFlag.isWorn(i.id);
          if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
          if(infoRow._on && !had && window.FGFeaturePlace) FGFeaturePlace.open('info', 1);
        }).catch(function(err){ console.error('Info: could not change the card', err); });
      } };
    // LAYOUT: the box is the switch (three checks, like every feature); the name opens its popup.
    var layoutRow={ label:'Layout', title:'Arrange this card on screens', optKey:'layout', icon:'', checkbox:true, toggle:true, open:opener('layout'), run:opener('layout'),
      probe:function(){ return Promise.resolve(getItem()).then(function(i){ return !!(i && isOn(i.id,'layout')); }); } };
    // TOPIC list: the box is the card's own switch (ownBox = the three checks leave it alone); the name opens the panel with the two switches.
    var topicRow={ label:'TOPIC list', title:'Show this header on the TOPIC list', optKey:'topic', checkbox:true, toggle:true, ownBox:true, open:opener('topic'),
      probe:function(){ return Promise.resolve(getItem()).then(function(i){ return i ? topicShown(i.id) : false; }); },
      run:function(){
        return Promise.resolve(getItem()).then(async function(i){
          if(!i) return;
          var want=!(await topicShown(i.id));
          await FGCard.change(i.id, {topic_hidden:!want}, {mustMatch:true, throws:true});
          topicRow._on=want;
          if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
        }).catch(function(err){ alert('Could not save the TOPIC list choice: '+err.message); });
      } };
    return [
      infoRow,
      layoutRow,
      topicRow,
      { label:'Color', title:'Choose the color of this card',  optKey:'color', icon:'', checkbox:true, toggle:true, probe:function(){ var i=getItem(); var kc=i && i.child_colors; var kids=!!(kc && typeof kc==='object' && (kc.topic||kc.headers||kc.headers2||kc.subbers)); return Promise.resolve(!!(i && (i.color || kids))); }, run:opener('color') },   // Dec 9 2026 (Larry): any color choice, for the card or for the cards beneath it, makes it a parent and checks the box
      { label:'Text',  title:'Choose how the text looks',      optKey:'text',  icon:'', checkbox:true, toggle:true, probe:function(){ var i=getItem(); return Promise.resolve(!!(i && (i.subject_bold||i.subject_italic))); }, run:opener('text')  }
    ];
  }

  // ---- TOPIC list (Dec 27 2026) ----------------------------------------------------------------------------------------------
  async function topicShown(id){
    var c=sbClient(); if(!c) return false;
    var r=await c.from('ideas').select('topic_hidden').eq('id',id).maybeSingle();
    if(r.error) throw r.error;
    return !!r.data && !r.data.topic_hidden;
  }
  // Every header under this card, all the way down (a link card is only a signpost, so it is not followed).
  async function headersUnder(id){
    var c=sbClient(), found=[], seen={}, level=[id]; seen[id]=true;
    for(var depth=0; depth<40 && level.length; depth++){
      var next=[];
      for(var i=0;i<level.length;i+=100){
        var from=0;
        for(;;){
          var r=await c.from('ideas').select('id,home_id').in('cluster_id', level.slice(i,i+100)).eq('content_type','header').order('id').range(from, from+999);
          if(r.error) throw r.error;
          (r.data||[]).forEach(function(x){ if(!seen[x.id] && !x.home_id){ seen[x.id]=true; next.push(x.id); found.push(x.id); } });
          if((r.data||[]).length<1000) break;
          from+=1000;
        }
      }
      level=next;
    }
    return found;
  }
  // The panel (Dec 30 2026, Larry: "Make it simple"): two switches. "This card" changes only this card; "Cards under it" changes every
  // header under it and leaves this card alone. SOME = the ones under it are mixed; clicking then switches them all ON.
  function topicChooser(id, onChange){
    var box=document.createElement('div'); box.className='fg-place-stack';
    var head=document.createElement('span'); head.textContent='On the TOPIC list';
    var status=document.createElement('span'); status.className='fg-gh-status';
    var note=document.createElement('span'); note.textContent='OFF = left off the list. Typing its name still finds it.';
    var mine=false, under=false, ids=[], busy=false;
    var here=T2TSwitch.make({label:'This card', onClick:function(){
      change(async function(){
        var want=!mine;
        await FGCard.change(id, {topic_hidden:!want}, {mustMatch:true, throws:true});
        mine=want; here.set(mine); status.textContent='';
        if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
      });
    }});
    var below=T2TSwitch.make({label:'Cards under it', onClick:function(){
      change(async function(){
        if(!ids.length) return;
        var want=under!==true, done=0;
        try{
          for(var i=0;i<ids.length;i+=100){
            var r=await FGCard.changeMany(ids.slice(i,i+100), {topic_hidden:!want}, {select:true, throws:true});
            done+=(r.data||[]).length;
          }
        }catch(err){ under='some'; below.set(under); throw err; }
        under=done<ids.length ? 'some' : want; below.set(under);
        status.textContent=done+(done===1 ? ' card ' : ' cards ')+(want ? 'switched ON.' : 'switched OFF.')+(done<ids.length ? ' '+(ids.length-done)+' could not be changed.' : '');
      });
    }});
    async function change(work, first){
      if(busy) return;
      busy=true; status.textContent='Saving\u2026';
      try{ await work(); }catch(err){ status.textContent='Could not save it: '+err.message; }
      busy=false;
      if(onChange && !first) onChange();   // the TOPIC selector redraws its list (topic-pyramid.js)
    }
    async function read(){
      mine=await topicShown(id); here.set(mine);
      ids=await headersUnder(id);
      if(!ids.length){ below.el.disabled=true; below.el.style.opacity='.45'; below.el.title='There are no headers under this card'; return; }
      var c=sbClient(), off=0;
      for(var i=0;i<ids.length;i+=100){
        var r=await c.from('ideas').select('id').in('id', ids.slice(i,i+100)).eq('topic_hidden', true);
        if(r.error) throw r.error;
        off+=(r.data||[]).length;
      }
      under=!off ? true : (off>=ids.length ? false : 'some'); below.set(under);
    }
    box.appendChild(head); box.appendChild(here.el); box.appendChild(below.el); box.appendChild(note); box.appendChild(status);
    change(async function(){ await read(); status.textContent=''; }, true);
    return box;
  }

  // ---- the checklist in Gear > Features ----------------------------------------------------------------------
  // Checked = seen somewhere: FRONT, BACK or GEAR (controls/feature-view.js).
  function listChecked(id,key){
    if(inSettings(id,key)) return true;
    var P=window.FGFeaturePlace, V=window.FGFeatureView;
    return !!(P && V && P.parts.openCardId()===id && V.level(key)>0);
  }
  function panel(item, box){
    injectStyle();
    var list=document.createElement('div'); list.className='fg-co-list'; box.appendChild(list);
    var status=document.createElement('div'); status.className='fg-gh-status'; box.appendChild(status);
    var rows=[], holder=[], busy=false;
    function makeRow(text, cls){
      var row=document.createElement('label'); row.className='fg-co-row'+(cls ? ' '+cls : '');
      var cb=document.createElement('input'); cb.type='checkbox';
      var lab=document.createElement('span'); lab.className='fg-co-lab'; lab.textContent=text;
      row.appendChild(cb); row.appendChild(lab);
      return {row:row, cb:cb};
    }
    // One save at a time: the boxes wait while it runs, then show what the card really holds.
    // Nov 26 2026 (Larry: "Delete the sentence at the bottom of the FEATURES popup"): nothing is written under the list unless a save fails.
    async function save(work){
      if(busy) return;
      busy=true; lock(true); status.textContent='';
      try{ await work(); }
      catch(err){ status.textContent='Could not save it: '+err.message; }
      busy=false; lock(false); paint();
    }
    // ALL leads the list.
    var all=makeRow('All', 'fg-co-all'); list.appendChild(all.row);
    all.cb.addEventListener('change', function(){
      var want=all.cb.checked;
      save(function(){ return setAll(item.id, want); });
    });
    function fill(){
      holder.forEach(function(el){ el.remove(); }); holder=[]; rows=[];
      listed().filter(function(o){ return allowed(item.id, o.key); }).forEach(function(o){
      // The box turns the feature on or off; the title opens its popup (Nov 26 2026, Larry: "Click the title anywhere to open the popup").
      var row=document.createElement('div'); row.className='fg-co-row';
      var cb=document.createElement('input'); cb.type='checkbox'; cb.setAttribute('aria-label', o.label+' on');
      var title=document.createElement('button'); title.type='button'; title.className='fg-co-lab'; title.textContent=o.label; title.title='Open '+o.label;
      title.addEventListener('click', function(e){ e.stopPropagation(); if(window.FGFeaturePlace) FGFeaturePlace.open(o.key, 2); });
      row.appendChild(cb); row.appendChild(title);
      // THE DESCRIPTION (Dec 8 2026): hovering the name shows it; a screen that cannot hover gets an ⓘ to tap instead.
      var info=null;
      if(noHover()){
        info=document.createElement('button'); info.type='button'; info.className='fg-co-info'; info.textContent='\u24D8'; info.hidden=true;
        info.setAttribute('aria-label', 'About '+o.label);
        info.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); describe(o.label); });
        row.appendChild(info);
      }
      list.appendChild(row); holder.push(row);
      cb.addEventListener('change', function(){
        var want=cb.checked;
        save(function(){ return set(item.id, o.key, want); });
      });
      cb.disabled=busy;
      rows.push({o:o, cb:cb, title:title, info:info});
      });
      words();
    }
    function noHover(){ return !!(window.matchMedia && window.matchMedia('(hover: none)').matches); }
    function lineOf(name){ return window.FGPopupAbout ? FGPopupAbout.lineOf(name) : ''; }
    // The words are the same ones the popup shows (controls/popup-about.js), read from the board.
    function words(){
      rows.forEach(function(x){
        var line=lineOf(x.o.label);
        x.title.title=line || ('Open '+x.o.label);
        if(x.info) x.info.hidden=!line;
      });
    }
    // The ⓘ's page, laid over the Settings popup; its ✕ steps back to the list.
    function describe(name){
      var popup=box.closest('.fg-gh-pc'); if(!popup || !window.FGPopupAbout) return;
      FGPopupAbout.page(popup, 'Feature', name, function(body){
        var p=document.createElement('p'); p.className='fg-about-lead'; p.textContent=lineOf(name); body.appendChild(p);
      });
    }
    function lock(v){ all.cb.disabled=v; rows.forEach(function(x){ x.cb.disabled=v; }); }
    function paint(){
      var n=0;
      rows.forEach(function(x){ x.cb.checked=listChecked(item.id, x.o.key); if(x.cb.checked) n++; });
      all.cb.checked=n===rows.length;
      all.cb.indeterminate=n>0 && n<rows.length;
    }
    fill(); paint();
    if(window.FGPopupAbout) FGPopupAbout.load().then(words);
    // The board is read again every time the list opens, so a change made there shows here.
    document.addEventListener('fg-feature-list-changed', function onList(){
      if(!list.isConnected){ document.removeEventListener('fg-feature-list-changed', onList); return; }
      fill(); paint();
    });
    loadList();
    // A feature switched on or off from its popup shows on this list at once.
    document.addEventListener('fg-features-changed', function onChange(){
      if(!list.isConnected){ document.removeEventListener('fg-features-changed', onChange); return; }
      if(!busy) paint();
    });
    if(R()) R().fetchOne(item.id).then(function(){ if(!busy) paint(); });   // look the card up fresh, in case it was changed from above
  }

  // ---- screen-wide controls follow their feature (Nov 25 2026, Larry: "If a Feature is turned off, it never appears on any board. This is SOP.") ----
  // The TEAM head on the board header, and the PRIMARY head in the New Card popup, belong to People. People is set from the top card and cascades down,
  // so one look at the top card (the root every board hangs from) decides it for every board: unchecked People = those heads are gone everywhere.
  // TIPS & TRIVIA (Nov 27 2026) works the same way: unchecked at the top card = the TV frame's flower and the other Trivia buttons are gone.
  // The last answer is remembered on this device, so a switched-off control does not flash up while the page loads.
  function sbClient(){ return (window.T2T && window.T2T.sb) || null; }
  var SCREEN_WIDE=['people','trivia','paint'];
  // 'off' = unchecked on purpose: gone everywhere. 'blank' = never checked: gone, except where a Custom Combo holds it (the Briefing Board's TEAM head).
  function showScreenWide(key,state){ var c=document.documentElement.classList; c.toggle('fg-'+key+'-off', state==='off'); c.toggle('fg-'+key+'-blank', state==='blank'); }
  async function syncBoardHeads(){
    try{
      var c=sbClient(); if(!c) return;
      var r=await c.from('ideas').select('id,project_id,features').is('cluster_id', null).limit(200);
      if(!r || r.error) return;
      var roots=(r.data || []).filter(function(x){ return x.id===x.project_id; });   // a root = a card that is its own project
      if(!roots.length) return;   // not signed in yet: keep what is showing
      SCREEN_WIDE.forEach(function(k){
        function has(word){ return roots.some(function(x){ return (','+String(x.features||'')+',').indexOf(','+word+',')>=0; }); }
        var state=has('off-'+k) ? 'off' : (has('on-'+k) ? 'on' : 'blank');
        showScreenWide(k,state);
        try{ localStorage.setItem('fg-'+k+'-state', state); }catch(e){}
      });
    }catch(e){}
  }
  SCREEN_WIDE.forEach(function(k){ try{ showScreenWide(k, localStorage.getItem('fg-'+k+'-state')||'blank'); }catch(e){ showScreenWide(k,'blank'); } });
  (function(){ var st=document.createElement('style'); st.id='fg-screen-wide-off-style';
    st.textContent='.fg-people-off #bb-view-cdrop,.fg-people-off #sc-view-cdrop,.fg-people-off #isx-p-cast-btn,'
      +'.fg-people-blank #sc-view-cdrop,.fg-people-blank #isx-p-cast-btn,'
      +'.fg-trivia-off .tv-knob[data-kind="trivia"],.fg-trivia-off #b-idea-trivia,.fg-trivia-off #b-search-trivia,'
      +'.fg-trivia-blank .tv-knob[data-kind="trivia"],.fg-trivia-blank #b-idea-trivia,.fg-trivia-blank #b-search-trivia{display:none!important}';
    document.head.appendChild(st); })();
  document.addEventListener('fg-features-changed', function(e){ var k=String((e.detail && e.detail.key) || ''); if(!e.detail || SCREEN_WIDE.some(function(w){ return k.indexOf(w)>=0; })) syncBoardHeads(); });
  setTimeout(syncBoardHeads, 1500); setTimeout(syncBoardHeads, 6000);
  // The list as this device last read it (or as written above), then the board's own, once signed in.
  source=window.FGBoardList({
    rpc:'feature_list', cache:'fg-feature-list',
    fallback:BOARD.map(function(x){ return { id:x[0], name:x[1] }; }),
    use:useList,
    changed:function(){ document.dispatchEvent(new CustomEvent('fg-feature-list-changed')); if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync(); }
  });

  // A change anywhere repaints every open back.
  document.addEventListener('fg-features-changed', function(){ if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync(); });
  injectStyle();
  window.FGCardOptions={ allowed:allowed, OPTIONS:OPTIONS, inSettings:inSettings, isOn:isOn, isOff:isOff, isOffFeature:isOffFeature, chosen:chosen, isOnWords:isOnWords, set:set, setLevel:setLevel,
    activate:activate, use:use, rest:rest, setAll:setAll, placeOf:placeOf, applyTo:applyTo, panel:panel, actions:actions, topicChooser:topicChooser, isFunction:isFunction, loadList:loadList };
})();
