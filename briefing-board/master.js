/* ============================================================
   briefing-board-master.js -- T2T Field Guide - BRIEFING BOARD (9350)

   MASTER. The logic behind the single shared MASTER board: which
   board/project is currently active, resolving or creating a board
   for a given tree Header, rolling cards up to Master, merging in
   cards shared or foreign from other boards, and the whole board-
   switch/board-create data path. This is the newest, most actively-
   changing part of the Briefing Board and where most recent bug
   fixes have landed.

   Split out of briefing-board.js Sept 9, 2026 -- the file had grown
   past 8,000 lines (Code Growth Watch flags a split well before
   that). One earlier partial attempt at this split (Sept 5, 2026)
   left briefing-board-styles.js / briefing-board-screens.js /
   briefing-board-archive.js in the repo but never finished wiring
   them in -- briefing-board.js kept its own internal copies the
   whole time and nothing ever loaded those three files. This split
   replaces that abandoned attempt: styles.js and screens.js are
   regenerated fresh from the current code, archive.js's contents
   now live inside briefing-board-card.js, and archive.js itself is
   deleted.

   All eight pieces below share one global scope on the page (same
   as the single file did internally) -- there's no per-file wrapper
   and no namespace object, so every function/variable here is
   reachable by its plain name from any of the other seven files.
   Load order does not matter: nothing at the top level of any of
   these files calls into another file's code immediately -- it's
   all either a definition, a constant, or an event-listener
   registration whose callback runs later, once every file is
   already loaded.

   Sibling files: briefing-board-master-nav.js is its UI half (the screens a traveler taps through to use this).
   ============================================================ */



  // Supabase-backed multi-board state, added July 21, 2026 (evening).
  var _bbCurrentBoardId = null;
  // TYPE + NAME, Aug 3 2026 -- originally the 4 board types Larry
  // named: Personal, Departmental, Company, Project. Expanded Aug 15
  // 2026 to the fuller starter set from the Organization design
  // conversation -- Project dropped from the seeded list (it's now its
  // own PROJECT eyebrow, not a Type), but any board already using
  // 'project' keeps working -- _bbExtraBoardTypes always re-adds
  // whatever's actually in use, seeded or not.
  var BB_BOARD_TYPES = [
    {value:'organization', label:'Organization'},
    {value:'company', label:'Company'},
    {value:'departmental', label:'Department'},
    {value:'client', label:'Client'},
    {value:'partner', label:'Partner'},
    {value:'supplier', label:'Supplier'},
    {value:'customer', label:'Customer'},
    // Oct 28 2026 (Larry): the DARE board looks at the resources and risks a Vision needs (the DARE step of the T2T cycle).
    {value:'dare', label:'Dare'},
    {value:'personal', label:'Personal'}
  ];
  var _bbBoards = [];
  // Project-name lookup, Sept 8 2026 -- the card eyebrow needs a real
  // project name for cards that carry a projectHeaderId but no
  // topicLabel (see the eyebrow logic in renderBoard below for why).
  // Populated once in _bbInitBoardsAndData from T2TData.fetchAllHeaders
  // (same header rows the PROJECT tree itself is built from), keyed by
  // header id -> its own text_content. Same "resolve once at init,
  // self-heals on next reload" idiom as _bbIdeaStoryboardsRootId and
  // _bbRelationsCache just below.
  var _bbProjectNameById = {};
  // Dec 16 2026 (Larry: speed up the task board): topic names are asked for only for the cards on the board, not for every header.
  var _bbNameAsked = {};
  function _bbEnsureProjectNames(ids){
    var sb=T().sb; if(!sb) return Promise.resolve(false);
    var want=[], waits=[];
    (ids||[]).forEach(function(id){
      if(!id) return;
      if(_bbNameAsked[id]){ if(_bbNameAsked[id]!==true) waits.push(_bbNameAsked[id]); }
      else if(want.indexOf(id)<0) want.push(id);
    });
    for(var i=0;i<want.length;i+=100){
      (function(chunk){
        var p=Promise.resolve(sb.from('ideas').select('id,subject,text_content,idea_text,link_title').in('id', chunk)).then(function(res){
          if(res.error) throw res.error;
          var found=false;
          (res.data||[]).forEach(function(h){
            var name=String(h.subject||'').trim() || h.text_content || String(h.idea_text||h.link_title||'').trim();
            if(name && _bbProjectNameById[h.id]!==name){ _bbProjectNameById[h.id]=name; found=true; }
          });
          chunk.forEach(function(id){ _bbNameAsked[id]=true; });
          return found;
        }).catch(function(e){ chunk.forEach(function(id){ delete _bbNameAsked[id]; }); console.warn('Briefing Board: could not load topic names', e); return false; });
        chunk.forEach(function(id){ _bbNameAsked[id]=p; });
        waits.push(p);
      })(want.slice(i,i+100));
    }
    return Promise.all(waits).then(function(found){ return found.some(Boolean); });
  }

  // Dec 16 2026 (Larry: show the last saved board at once, then quietly update it). After each draw the columns are kept on this device;
  // the next opening shows that picture (look only, nothing clickable) until the fresh board is complete.
  var _bbHoldPaint = false, _bbLoadedOnce = false, _bbSnapUid = null, _bbSnapTimer = null;
  function _bbSaveSnapshotSoon(){
    clearTimeout(_bbSnapTimer);
    _bbSnapTimer=setTimeout(function(){
      try{
        var wrap=document.getElementById('bb-cols');
        if(!_bbSnapUid || !wrap || _bbHoldPaint || !_bbCurrentBoardId || (_bbPersonFilterIds && _bbPersonFilterIds.length)) return;
        var html=wrap.innerHTML;
        if(html.length>1500000 || html.indexOf('bb-card')<0) return;
        localStorage.setItem('bbSnap:'+_bbSnapUid, JSON.stringify({board:_bbCurrentBoardId, project:T2TTabPlace.get('bbProject')||'', html:html}));
      }catch(e){}
    }, 1500);
  }
  function _bbShowSnapshot(wrap){
    try{
      var snap=JSON.parse(localStorage.getItem('bbSnap:'+_bbSnapUid)||'null');
      if(!snap || !snap.html) return false;
      var board=sessionStorage.getItem('bbCurrentBoardId'), project=T2TTabPlace.get('bbProject');
      if((board && board!==snap.board) || (project!==null && project!==snap.project)) return false;   // this tab was on something else
      wrap.innerHTML=snap.html;
      wrap.style.pointerEvents='none';
      return true;
    }catch(e){ return false; }
  }
  async function _bbInitBoardsAndData(){
    var wrap=document.getElementById('bb-cols');
    // Only for the first load of the page: coming back to a board already drawn keeps it as it is. (Judged by a flag, not by what is on
    // screen -- something can draw cards before this runs.)
    var fresh=!!wrap && !_bbLoadedOnce, shown=false, release=null;
    _bbNameAsked={};
    if(fresh){
      _bbHoldPaint=true;
      release=setTimeout(function(){ _bbHoldPaint=false; wrap.style.pointerEvents=''; }, 15000);   // never stay stuck on the picture
      try{
        var session=(await T().sb.auth.getSession()).data.session;
        _bbSnapUid=(session && session.user) ? session.user.id : null;
        if(_bbSnapUid) shown=_bbShowSnapshot(wrap);
        if(shown && T().showScreenNow) T().showScreenNow();   // otherwise the page-load clock keeps the picture hidden
      }catch(e){}
    }
    try{ await _bbLoadBoardsAndData(); }
    finally{
      if(fresh){
        // With a picture up, wait (briefly) for initials and the rest, so the swap changes only what really changed.
        if(shown && _bbCurrentBoardId) await Promise.race([_bbWarmCards(_bbShownCards()), new Promise(function(r){ setTimeout(r,3000); })]);
        clearTimeout(release);
        _bbLoadedOnce=true;
        _bbHoldPaint=false;
        wrap.style.pointerEvents='';
        renderBoard();
      }
    }
  }
  // Adoption edges, Aug 16 2026 -- Larry opened T2T and expected
  // Field Guide and Professional History to show in the PROJECT
  // list underneath it; they didn't, because that list only ever
  // matched on board_type, and board_relations (the adoption link
  // from Session 214-215) was never consulted. Loaded once per
  // session alongside _bbBoards -- see _bbInitBoardsAndData and
  // _bbChildBoardsOf.
  var _bbRelationsCache = [];
  // Empty-Type browsing, Aug 16 2026 -- Larry: "EVEN IF the field is
  // BLANK, make it a dropdown with the (+) and (-) options... They
  // all work the same way!" Picking a Type with zero boards used to
  // jump straight to a prompt() since there was nothing to switch
  // to. This override lets Type/Org Name/Project all show that empty
  // Type's dropdown shell instead -- the actual board content area
  // keeps showing whatever board was open before, since there's
  // truly nothing to open yet; only the header reflects the browsed
  // Type until a first board of it gets created via Org Name's or
  // Project's own (+). Reset to null the moment a real board opens
  // (_bbSwitchToBoard), so it never lingers.
  var _bbPendingTypeOverride = null;
  var _bbInitStarted = false;
  // Sept 7 2026 rename+extend (Larry: "ALL CARDS EVERYWHERE... One
  // code!") -- was _bbPersistOpenForeignCardIfAny, foreign/shared-in
  // only. The Master Briefing Board's rollup cards (_bbRollupCards,
  // added Sept 5 2026) hit the exact same silent-loss bug this function
  // was built to fix, for the exact same reason: a fourth card source
  // existed on screen that this check never learned about, so every
  // Notes/Priority/Signal-Flag/etc. edit on a rolled-up card patched the
  // in-memory object and quietly never reached the database. One
  // function now covers every merged source instead of one hand-written
  // branch per source.
  // Sept 7 2026 -- the one place that persists a merged (foreign/
  // shared-in/rollup) card's current in-memory state to its real row,
  // by id, regardless of what changed on it (col, trashedAt, color,
  // task text, whatever -- _bbCardToRow serializes the whole object).
  // Called two ways: right after whichever card is open in the detail
  // overlay changes (_bbPersistOpenMergedCardIfAny, keyed off
  // _bbOpenCardId), and directly by id from every other single-card
  // mutator below (trash, undo/redo, color, unarchive, restore) so a
  // merged card doesn't have to be open to have an action on it
  // actually stick. Every one of those mutators used to check
  // _bbCardsList() alone; a merged card silently "worked" for the rest
  // of the session (the in-memory object really did change, so the
  // board kept looking right) and then reverted on the next real fetch,
  // because nothing had actually reached the database. No-ops cleanly
  // for a native card or any id that isn't a merged card anywhere --
  // native cards are already covered by the normal _bbCardsList()/
  // _bbSaveLocal whole-list sync.
  function _bbPersistMergedCardById(id){
    if(!id) return;
    var fc=(_bbForeignCards||[]).concat(_bbSharedInCards||[]).filter(function(x){ return x.id===id; })[0];
    if(fc) return _bbPersistForeignFieldEdit(fc);
    var rc=(_bbRollupCards||[]).filter(function(x){ return x.id===id; })[0];
    if(rc) return _bbPersistRollupCard(rc);
  }
  async function _bbPersistForeignFieldEdit(fc){
    var sb=T().sb; if(!sb) return;
    try{
      var row=_bbCardToRow(fc, fc._homeBoardId);
      // Position (column + order) is intentionally left alone here and
      // stays on its own separate path (_bbPersistForeignPosition /
      // _bbPersistSharedPosition, driven only by dragging the card) --
      // fc.col/fc.sortOrder are THIS viewer's merged display placement
      // (personal_col/shared_col), not the card's real status on its
      // home board, so writing them back here would silently move the
      // card's actual Doing/Done/Hang-Ups status just because it happens
      // to sit somewhere else on a mirrored view. id and board_id are
      // dropped from the payload too, so this can never move a card onto
      // a different board no matter what changes upstream.
      row.col = fc._realCol;
      delete row.id;
      delete row.board_id;
      delete row.sort_order;
      var res=await sb.from('briefing_cards').update(row).eq('id', fc.id);
      if(res.error) console.error('Briefing Board: foreign card save failed', res.error);
    }catch(e){ console.error('Briefing Board: foreign card save failed', e); }
  }
  function _bbPersistOpenMergedCardIfAny(){
    return _bbPersistMergedCardById(_bbOpenCardId);
  }
  async function _bbPersistRollupCard(rc){
    var sb=T().sb; if(!sb) return;
    try{
      var row=_bbCardToRow(rc, rc._homeBoardId);
      delete row.id;
      delete row.board_id;
      var res=await sb.from('briefing_cards').update(row).eq('id', rc.id);
      if(res.error) console.error('Briefing Board: rollup card save failed', res.error);
    }catch(e){ console.error('Briefing Board: rollup card save failed', e); }
  }

  function _bbCurrentBoardDefaultAssignee(){
    var b=_bbBoards.filter(function(x){ return x.id===_bbCurrentBoardId; })[0];
    return (b && b.default_assignee) || '';
  }

  // Personal BB, corrected Aug 9 2026 (Session 198, second pass): Larry's
  // actual personal-type board ("Larry BB") is the personal BB -- not a
  // separate screen. When it's the active board, it shows its own native
  // cards (added directly here, exactly as before) PLUS a read-through
  // merge of every card assigned to this member on every other board
  // they can see, rendered in the same real columns with real drag-drop.
  //
  // Deliberately kept OUT of _bbCards/_bbCardsList(): _bbSaveLocal always
  // upserts the *entire* card list with board_id=_bbCurrentBoardId
  // (_bbSyncCardsToSupabase) -- if a foreign card ever ended up in that
  // list, the very next save anywhere on this board would silently steal
  // it from its home board. _bbForeignCards stays a separate array,
  // merged into renderBoard()'s local render list only, and persisted
  // through its own narrow path (_bbPersistForeignPosition /
  // _bbHandlePersonalBoardDrop) that only ever touches personal_col /
  // personal_rank -- never col, sort_order, or board_id.
  //
  // Matching "assigned to me" is exact-string against this member's own
  // roster label, straight off the legacy person field (see
  // _bbLoadForeignCardsForPersonalBoard) -- Session 234 (Aug 21) known
  // gap: a card whose only assignment is a 👥 star (no legacy person
  // text) won't surface here yet. Logged for a future pass; out of
  // scope for the bottom-row build itself.
  var _bbForeignCards = [];
  // Mirror boards, part 2 (Aug 9 2026): a card created directly on a
  // member's own personal board can be tagged (via the card's own
  // "Also show on" field) to also surface on a project/departmental/
  // company board they belong to -- so whoever's watching that board
  // can see, question, or stop the work without ever leaving it. The
  // card's real home stays the personal board (board_id never changes);
  // shared_to_board_id is just the tag. _bbSharedInCards holds the
  // read-through merge for THIS board when it's a project/departmental/
  // company board -- same separate-array, narrow-persist-path safety
  // net as _bbForeignCards above, just the mirror image of it.
  var _bbSharedInCards = [];
  // Person-assigned filter. Session 255: the header's own VIEW/Team
  // dropdown (and the Idea/Plan board's matching one) is gone -- checking
  // someone in the Cast popup (👥, on every card) is now the only way to
  // set this. _bbSourceFilter stays as the single filter state renderBoard
  // reads at draw time (purely a display filter -- narrows what shows,
  // never touches what's saved); _bbFilterMatchCardIds is the resolved Set
  // of card ids the checked people show up in, any role (a real card_roles
  // query, same reasoning as idea-storyboard-9710.js's
  // _sboardRecomputeFilterMatches -- "any role" can't be read off a
  // primary-doer-only cache).
  // Sept 22 2026, Larry (Master BB do-m card): checking a name in Cast/VIEW
  // used to be lost the instant renderBoard ran again or the traveler left
  // and came back -- there was never anywhere for it to live except this
  // one in-memory array, and nothing ever wrote it back out. Fixed the same
  // way the Idea/Plan Storyboard's identical filter was fixed Sept 20 2026
  // (see _sboardPersonFilterIds, idea-storyboard-shared.js): restore from
  // sessionStorage on load, persist on every change via _bbPersistViewFilter
  // below. Survives any reload within this tab/session, clears itself when
  // the tab closes, never leaks to another traveler's session. Resetting is
  // now only ever the member's own choice (the VIEW menu's "All" row).
  var _bbPersonFilterIds = (function(){
    try{
      var raw=sessionStorage.getItem('bbViewFilterIds');
      if(raw){ var arr=JSON.parse(raw); if(Array.isArray(arr)) return arr.filter(function(x){ return x!=='__unassigned__'; }); } // Nov 8 2026: the Unassigned view no longer exists, so a saved one is dropped
    }catch(e){}
    return [];
  })();
  var _bbSourceFilter = _bbPersonFilterIds.length ? {mode:'person', uids:_bbPersonFilterIds.slice()} : null; // null = no filter; else {mode:'person', uids:[...]}
  function _bbPersistViewFilter(){
    try{ sessionStorage.setItem('bbViewFilterIds', JSON.stringify(_bbPersonFilterIds||[])); }catch(e){}
  }
  var _bbFilterMatchCardIds = null;
  // '__unassigned__' is a pseudo-person in the TEAM list (Oct 10 2026, Larry): shows the cards that
  // nobody holds PRIMARY on, so you can see who has how many and decide who should take one.
  var BB_UNASSIGNED_ID='__unassigned__';
  async function _bbRecomputeFilterMatches(){
    if(!_bbPersonFilterIds || !_bbPersonFilterIds.length){ _bbFilterMatchCardIds=null; return; }
    var sb=T().sb; if(!sb){ _bbFilterMatchCardIds=new Set(); return; }
    try{
      var wantUn=_bbPersonFilterIds.indexOf(BB_UNASSIGNED_ID)>=0;
      var uids=_bbPersonFilterIds.filter(function(x){ return x!==BB_UNASSIGNED_ID; });
      var set=new Set();
      if(uids.length){
        var res=await sb.from('card_roles').select('card_id').eq('card_type','briefing_card').in('user_id', uids);
        (res.data||[]).forEach(function(r){ set.add(String(r.card_id)); });
      }
      if(wantUn){
        var lvl=_bbLevelCards().map(function(c){ return c.id; }).filter(Boolean).map(String);
        var held={};
        for(var i=0;i<lvl.length;i+=100){
          var rr=await sb.from('card_roles').select('card_id').eq('card_type','briefing_card').eq('role','primary').in('card_id', lvl.slice(i,i+100));
          (rr.data||[]).forEach(function(r){ held[String(r.card_id)]=true; });
        }
        lvl.forEach(function(id){ if(!held[id]) set.add(id); });
      }
      _bbFilterMatchCardIds=set;
    }catch(e){ _bbFilterMatchCardIds=new Set(); }
  }
  function _bbCastFilterChange(uid, checked){
    uid=String(uid);
    var idx=_bbPersonFilterIds.indexOf(uid);
    if(checked && idx<0) _bbPersonFilterIds.push(uid);
    if(!checked && idx>=0) _bbPersonFilterIds.splice(idx,1);
    _bbSourceFilter = _bbPersonFilterIds.length ? {mode:'person', uids:_bbPersonFilterIds.slice()} : null;
    _bbPersistViewFilter();
    // Keep the VIEW dropdown's own label in sync -- Sept 13 2026, the
    // VIEW dropdown and this Cast popup now both read/write the exact
    // same _bbPersonFilterIds, so a change made from either one has to
    // show up on the other's trigger too, or VIEW would keep showing
    // "Team" while a Cast-popup filter was actually still active.
    if(typeof _bbSyncViewTriggerLabel==='function') _bbSyncViewTriggerLabel();
    _bbRecomputeFilterMatches().then(function(){ renderBoard(); });
  }

  // Sept 13 2026 -- Larry: "If a card is added to a screen filtered by a
  // cast member, we need to assume that card is for that person," same
  // fix as the Idea/Plan board's _sboardAutoAssignToActiveFilter (idea-
  // storyboard-shared.js) -- "should work on ALL boards." Root cause is
  // identical here: _bbSourceFilterCards hides any card whose id isn't in
  // _bbFilterMatchCardIds, a Set built from real card_roles rows, and a
  // brand-new card has no card_roles row yet. Called from _bbSaveNewCard
  // (briefing-board.js) once the new row is confirmed saved. Left alone
  // when zero or more than one person is filtered at once, same
  // single-filter-only reasoning as the Idea board fix.
  async function _bbAutoAssignToActiveFilter(cardId){
    try{
      if(!_bbPersonFilterIds || _bbPersonFilterIds.length!==1 || _bbPersonFilterIds[0]===BB_UNASSIGNED_ID) return;
      var sb=T().sb; if(!sb) return;
      var me=(await sb.auth.getUser()).data.user;
      var ins=await sb.from('card_roles').insert({card_type:'briefing_card', card_id:cardId, role:'primary', user_id:_bbPersonFilterIds[0], added_by: me?me.id:null});
      if(ins.error){ console.warn('Briefing Board: auto-assign insert failed', ins.error); return; }
      await _bbRecomputeFilterMatches();
      renderBoard();
    }catch(e){ console.warn('Briefing Board: could not auto-assign new card to active Cast filter', e); }
  }

  // Explicit "Assign to" pick on the Add-a-Card form, Sept 13 2026 --
  // Larry: "Add option to Assign a person to a task on the BB entry
  // card." Same card_roles insert shape as the ambient auto-assign
  // above, just driven by a person the user chose on purpose (userId)
  // rather than whichever VIEW/Cast filter happens to be open --
  // _bbSaveNewCard (briefing-board.js) calls this instead of
  // _bbAutoAssignToActiveFilter when an explicit pick was made.
  async function _bbAssignCardToPerson(cardId, userId){
    try{
      if(!cardId || !userId) return;
      var sb=T().sb; if(!sb) return;
      var me=(await sb.auth.getUser()).data.user;
      var ins=await sb.from('card_roles').insert({card_type:'briefing_card', card_id:cardId, role:'primary', user_id:userId, added_by: me?me.id:null});
      if(ins.error){ console.warn('Briefing Board: explicit assign insert failed', ins.error); return; }
      await _bbRecomputeFilterMatches();
      renderBoard();
    }catch(e){ console.warn('Briefing Board: could not assign new card to chosen person', e); }
  }

  // Session 255: the only way left to set this is the Cast popup's
  // checkboxes -- any role, any of the checked people (not just whoever's
  // starred primary), resolved by _bbRecomputeFilterMatches before this
  // ever runs. Falls through to the unfiltered list while a fetch is
  // still in flight so toggling a checkbox doesn't flash an empty board.
  function _bbSourceFilterCards(cards){
    if(!_bbSourceFilter || !_bbSourceFilter.uids) return cards;
    if(!_bbFilterMatchCardIds) return cards;
    return cards.filter(function(c){ return _bbFilterMatchCardIds.has(String(c.id)); });
  }

  async function _bbLoadForeignCardsForPersonalBoard(board){
    _bbForeignCards = [];
    var sb=T().sb; if(!sb || !board) return;
    var uid=await _bbCurrentUserId();
    if(!uid || board.board_type!=='personal' || board.user_id!==uid) return;
    var myLabel='';
    try{
      var mres=await sb.from('members').select('name').eq('user_id', uid).single();
      if(!mres.error && mres.data && mres.data.name){
        var initials=_bbInitialsFromName(mres.data.name);
        myLabel=(initials?initials+' ':'')+mres.data.name;
      }
    }catch(e){ /* no roster label yet -- nothing will match, which is fine */ }
    if(!myLabel) return;
    var others=(_bbBoards||[]).filter(function(b){ return b.id!==board.id; });
    var merged=[];
    for(var i=0;i<others.length;i++){
      var b2=others[i];
      try{
        var res=await sb.from('briefing_cards').select('*').eq('board_id', b2.id).eq('person', myLabel).eq('archived', false).is('trashed_at', null);
        if(res.error || !res.data) continue;
        res.data.forEach(function(row){
          var fc=_bbRowToCard(row);
          fc._foreign=true;
          fc._homeBoardId=b2.id;
          fc._homeBoardName=b2.name||'Untitled Board';
          fc.col = row.personal_col || row.col;
          fc._realCol = row.col;
          fc.sortOrder = (typeof row.personal_rank==='number') ? row.personal_rank : Infinity;
          merged.push(fc);
        });
      }catch(e){ console.error('Personal BB: could not load assigned cards from board', b2.id, e); }
    }
    _bbForeignCards = merged;
  }

  // Loads cards tagged (shared_to_board_id) to THIS board when it's a
  // project/departmental/company board -- the reverse direction of
  // _bbLoadForeignCardsForPersonalBoard above. RLS ("shared cards -
  // select", Aug 9 2026) is what actually allows reading a row whose
  // real board_id belongs to someone else's personal board here --
  // this query just asks for anything tagged to us.
  async function _bbLoadSharedInCardsForProjectBoard(board){
    _bbSharedInCards = [];
    var sb=T().sb; if(!sb || !board) return;
    if(board.board_type==='personal') return;
    try{
      var res=await sb.from('briefing_cards').select('*').eq('shared_to_board_id', board.id).eq('archived', false).is('trashed_at', null);
      if(res.error || !res.data) return;
      _bbSharedInCards = res.data.map(function(row){
        var sc=_bbRowToCard(row);
        sc._foreign=true; // reuses the dashed-border badge styling already built for merged cards
        sc._sharedIn=true;
        sc._homeBoardId=row.board_id;
        sc._homeBoardName='Personal'+(row.person?(' \u2022 '+row.person):'');
        sc.col = row.shared_col || row.col;
        sc._realCol = row.col;
        sc.sortOrder = (typeof row.shared_rank==='number') ? row.shared_rank : Infinity;
        return sc;
      });
    }catch(e){ console.error('Could not load shared-in cards for board', board.id, e); }
  }

  // Persists a foreign card's position on THIS viewer's personal board
  // only -- personal_col/personal_rank, never the card's real col/
  // sort_order/board_id, so its position on its home board is untouched.
  async function _bbPersistForeignPosition(fc){
    var sb=T().sb; if(!sb) return;
    try{
      await sb.from('briefing_cards').update({
        personal_col: fc.col,
        personal_rank: (typeof fc.sortOrder==='number') ? fc.sortOrder : null
      }).eq('id', fc.id);
    }catch(e){ console.error('Personal BB: could not save card position', e); }
  }

  // Mirror boards, part 2 -- the reverse of the position write above.
  // Persists a shared-in card's position on THIS viewer's project/
  // departmental/company board only -- shared_col/shared_rank, never
  // the card's real col/sort_order/board_id (those stay owned by the
  // personal board it actually lives on).
  async function _bbPersistSharedPosition(sc){
    var sb=T().sb; if(!sb) return;
    try{
      await sb.from('briefing_cards').update({
        shared_col: sc.col,
        shared_rank: (typeof sc.sortOrder==='number') ? sc.sortOrder : null
      }).eq('id', sc.id);
    }catch(e){ console.error('Shared board: could not save card position', e); }
  }

  // Status changes mirror, priority stays personal -- Larry, Aug 9
  // 2026. Applies identically to both merge directions (a card
  // assigned to you elsewhere, shown on your personal board; or a
  // card you started on your own personal board, tagged onto a
  // project board): reshuffling within the 3 Do columns (H/M/L) is
  // each viewer's own private priority call and never leaves their
  // own display column (personal_col or shared_col). Crossing into or
  // out of Doing/Done/Hang-Ups is a real fact about the work, not a
  // personal preference, so it writes back to the card's one true
  // row. wasCol/newCol are the DISPLAY columns being dragged between;
  // priority/realRow describe the card's OWN true values (never
  // touched by the other side's private reshuffling), so re-entering
  // a Do column always lands on whichever H/M/L family that side's
  // own priority says, ignoring whatever family the other viewer
  // happened to drop it into. Returns null for a move that should
  // stay private (no mirror needed).
  function _bbStageMirrorUpdate(wasCol, newCol, priority, realRow){
    function stage(k){ return _bbIsDoCol(k) ? 'do' : k; }
    if(stage(wasCol)===stage(newCol)) return null;
    var realNewCol = _bbIsDoCol(newCol) ? _bbDoColKey(priority) : newCol;
    var wasRealCol = realRow.col;
    var upd={col: realNewCol};
    // Start Date addition, Aug 27 2026 -- same reasoning as the native
    // drop handler: an auto-stamped date with its checkbox still
    // unchecked would be invisible, so open it here too.
    if(realNewCol==='doing' && _bbIsDoCol(wasRealCol) && !realRow.startDate){ upd.startDate=_bbToday(); upd.addStart=true; }
    if(realNewCol==='done' && wasRealCol!=='done') upd.completedDate=_bbToday();
    if(wasRealCol==='done' && realNewCol!=='done'){ upd.completedDate=''; upd.verified=false; upd.pro=false; upd.grow=false; }
    if(realNewCol==='hangups' && wasRealCol!=='hangups'){ upd.hangupSince=_bbToday(); upd.hangupFrom=wasRealCol; }
    if(wasRealCol==='hangups' && realNewCol!=='hangups') upd.hangupSince='';
    return upd;
  }
  // Writes a stage-mirror update straight to the card's real row --
  // by id, so it always lands on the one true record regardless of
  // which board's view triggered the move.
  async function _bbWriteStageMirror(realCardId, upd){
    var sb=T().sb; if(!sb) return;
    var row={col: upd.col};
    if('startDate' in upd) row.start_date=upd.startDate?_bbToISODate(upd.startDate):null;
    if('addStart' in upd) row.adds_start=upd.addStart;
    if('completedDate' in upd) row.completed_date=upd.completedDate?_bbToISODate(upd.completedDate):null;
    if('hangupSince' in upd) row.hangup_since=upd.hangupSince?_bbToISODate(upd.hangupSince):null;
    if('hangupFrom' in upd) row.hangup_from=upd.hangupFrom||null;
    if('verified' in upd) row.verified=upd.verified;
    if('pro' in upd) row.pro=upd.pro;
    if('grow' in upd) row.grow=upd.grow;
    try{ await sb.from('briefing_cards').update(row).eq('id', realCardId); }
    catch(e){ console.error('Stage mirror: could not update the card\'s real row', e); }
  }

  // Dedicated drop path for a board's mixed native+merged columns --
  // used both for the personal board's foreign (assigned-to-me) cards
  // and a project board's shared-in (tagged-from-someone's-personal-
  // board) cards, since the two are mirror images of the same shape.
  // Deliberately simpler than the native drop handler for anything
  // that stays within the private side (no fine H/M/L escalation on
  // top/bottom drop, just the coarse family) -- but DOES now mirror a
  // stage crossing (into/out of Doing/Done/Hang-Ups) back to the
  // card's real row via _bbStageMirrorUpdate/_bbWriteStageMirror, per
  // Larry's Aug 9 2026 rule: status changes mirror, priority stays
  // personal. Renumbers the whole target column (native and merged
  // cards share one ordering space so drag position stays intuitive),
  // writing native changes through the normal save path and merged
  // changes through the given persistPositionFn, one card at a time.
  function _bbCardBeforeGeneric(zone, y, excludeId){
    var els=Array.prototype.slice.call(zone.querySelectorAll('.bb-card'))
      .filter(function(el){ return el.getAttribute('data-id')!==excludeId; });
    var closest={offset:-Infinity, el:null};
    els.forEach(function(el){
      var box=el.getBoundingClientRect();
      var offset=y-box.top-box.height/2;
      if(offset<0 && offset>closest.offset) closest={offset:offset, el:el};
    });
    return closest.el;
  }
  async function _bbHandleMergedCardDrop(zone, e, draggedId, mergedList, persistPositionFn){
    var newCol=zone.getAttribute('data-col');
    var beforeEl=_bbCardBeforeGeneric(zone, e.clientY, draggedId);
    var order=Array.prototype.slice.call(zone.querySelectorAll('.bb-card'))
      .map(function(el){ return el.getAttribute('data-id'); })
      .filter(function(cid){ return cid!==draggedId; });
    var insertAt=beforeEl ? order.indexOf(beforeEl.getAttribute('data-id')) : order.length;
    order.splice(insertAt, 0, draggedId);
    var nativeTouched=false;
    var mergedToPersist=[];
    order.forEach(function(cid, idx){
      var nc=_bbCardsList().filter(function(x){ return x.id===cid; })[0];
      if(nc){
        if(cid===draggedId)nc.col=newCol;
        nc.sortOrder=idx;
        nativeTouched=true;
        return;
      }
      var mc=mergedList.filter(function(x){ return x.id===cid; })[0];
      if(mc){
        if(cid===draggedId){
          var wasCol=mc.col;
          var upd=_bbStageMirrorUpdate(wasCol, newCol, mc.priority, {col:mc._realCol, startDate:mc.startDate});
          if(upd){
            _bbWriteStageMirror(mc.id, upd);
            mc._realCol=upd.col;
            if('startDate' in upd) mc.startDate=upd.startDate;
            if('addStart' in upd) mc.addStart=upd.addStart;
            if('completedDate' in upd) mc.completedDate=upd.completedDate;
            if('hangupSince' in upd) mc.hangupSince=upd.hangupSince;
            if('verified' in upd) mc.verified=upd.verified;
            if('pro' in upd) mc.pro=upd.pro;
            if('grow' in upd) mc.grow=upd.grow;
          }
          mc.col=newCol;
        }
        mc.sortOrder=idx;
        mergedToPersist.push(mc);
      }
    });
    if(nativeTouched) _bbSaveLocal(_bbCardsList());
    for(var i=0;i<mergedToPersist.length;i++){
      await persistPositionFn(mergedToPersist[i]);
    }
    renderBoard();
  }
  function _bbHandlePersonalBoardDrop(zone, e, draggedId){
    return _bbHandleMergedCardDrop(zone, e, draggedId, _bbForeignCards, _bbPersistForeignPosition);
  }
  function _bbHandleSharedInDrop(zone, e, draggedId){
    return _bbHandleMergedCardDrop(zone, e, draggedId, _bbSharedInCards, _bbPersistSharedPosition);
  }
  // Sept 7 2026 -- rollup cards skip _bbHandleMergedCardDrop on purpose.
  // That function's whole job is keeping a merged card's column change
  // PRIVATE to this viewer (personal_col/shared_col) unless it crosses
  // into/out of Doing/Done/Hang-Ups, because a foreign/shared-in card's
  // real status belongs to whoever owns its home board, not to
  // whoever's looking at it from elsewhere. A rollup card has no such
  // owner/viewer split -- the Master Briefing Board IS a real
  // management view of every layer below, so a drag here always writes
  // straight through as the card's one true column, same as dragging it
  // on its own home board would. Deliberately simpler than the native
  // drop handler too (no fine H/M/L escalation by drop position within
  // the column, just the coarse family -- same simplification the
  // foreign/shared merged drop already makes): lands the card at the
  // end of its target column on its own real board, via a Date.now()
  // sortOrder rather than querying that board's real max first, so this
  // can never collide with or renumber cards from a board that isn't
  // even the one currently open.
  function _bbHandleRollupDrop(zone, draggedId, rc){
    var newCol=zone.getAttribute('data-col');
    var wasCol=rc.col;
    if(wasCol===newCol) return;
    rc.col=newCol;
    _bbRouteNeedsPlan(rc);
    newCol=rc.col;
    if(_bbIsDoCol(newCol)) rc.priority=_bbPriorityForDrop(newCol, rc.priority);
    if(newCol==='doing' && _bbIsDoCol(wasCol) && !rc.startDate){ rc.startDate=_bbToday(); rc.addStart=true; }
    if(newCol==='done' && wasCol!=='done') rc.completedDate=_bbToday();
    if(wasCol==='done' && newCol!=='done'){ rc.completedDate=''; rc.verified=false; rc.pro=false; rc.grow=false; }
    rc.col=newCol; _bbNoteColumnMove(rc, wasCol);
    rc.sortOrder=_bbNextSortOrder(rc.col);
    _bbPersistRollupCard(rc).then(renderBoard);
  }

  // Fired from closeCardDetail when a personal card's "Also show on"
  // choice changes. Setting or switching a target seeds shared_col to
  // this card's own current column (its starting priority on the
  // project board, per Larry: a default the project side can then
  // change independently) and shared_rank to the end of that column
  // there. Clearing it just drops the tag -- the row itself is
  // untouched and simply stops showing up on that board next load.
  async function _bbHandleSharedTagChange(c, newTarget){
    var sb=T().sb; if(!sb) return;
    try{
      if(newTarget){
        var res=await sb.from('briefing_cards').select('shared_rank').eq('shared_to_board_id', newTarget).eq('shared_col', c.col);
        var maxRank=-1;
        if(!res.error && res.data) res.data.forEach(function(r){ if(typeof r.shared_rank==='number' && r.shared_rank>maxRank) maxRank=r.shared_rank; });
        await sb.from('briefing_cards').update({shared_to_board_id:newTarget, shared_col:c.col, shared_rank:maxRank+1}).eq('id', c.id);
      } else {
        await sb.from('briefing_cards').update({shared_to_board_id:null, shared_col:null, shared_rank:null}).eq('id', c.id);
      }
    }catch(e){ console.error('Could not update this card\'s project tag', e); }
  }

  async function _bbSwitchToBoard(boardId){
    _bbPendingTypeOverride=null;
    _bbCurrentBoardId=boardId;
    try{ sessionStorage.setItem('bbCurrentBoardId', boardId); }catch(e){}
    // Board-type color, Sept 15 2026 -- re-apply Appearance for whichever
    // board this switch is landing on: its board_type may differ from
    // the board just left (_bbCurrentTheme() reads the new board's Type,
    // see briefing-board-ops.js), so this repaints instead of leaving
    // whatever the previous board's Type-color painted on screen.
    _bbApplyTheme(_bbCurrentTheme());
    var board=_bbBoards.filter(function(b){ return b.id===boardId; })[0];
    var sb=T().sb;
    // July 23, 2026, Larry: persist the active board to the database (not
    // just this tab's sessionStorage) so "which board is this person on"
    // is a plain, queryable column -- profiles.active_briefing_board_id,
    // a real foreign key to briefing_boards.id. Fire-and-forget; sessionStorage
    // above remains the fast path the UI actually reads from.
    (async function(){
      try{
        var uid=await _bbCurrentUserId();
        if(uid && sb) await sb.from('profiles').update({active_briefing_board_id: boardId}).eq('user_id', uid);
      }catch(e){ console.error('Briefing Board: could not persist active board', e); }
    })();
    var cardRows=[];
    try{
      var cRes=await sb.from('briefing_cards').select('*').eq('board_id',boardId).order('created_at',{ascending:true});
      if(!cRes.error) cardRows=cRes.data||[];
    }catch(e){ console.error('Briefing Board: could not load board data', e); }
    // Aug 7 2026 -- sweep anything past the 30-day trash retention
    // window every time the board loads. Fire-and-forget: doesn't block
    // showing the board, and cards already fetched into cardRows this
    // load are unaffected either way (a card purged mid-session just
    // won't come back next reload).
    _bbPurgeOldTrash(boardId);
    _bbPurgeOldMoves(boardId);
    // Sept 22 2026, Larry: the quick Calendar icon should open straight to
    // viewing whichever calendar this traveler already picked for this
    // board, not ask again -- which means that answer needs to already be
    // in hand (_bbCalendarSelectionCache) by the time someone clicks,
    // not looked up only after the click. Fire-and-forget, same pattern
    // as the trash/moves sweeps just above.
    if(typeof _bbLoadCalendarSelection==='function') _bbLoadCalendarSelection(boardId);

    // One-time migration, July 21, 2026 (evening): the first time Field
    // Guide BB is opened empty after named multi-board storage shipped,
    // copy in whatever was still sitting in the old single-board
    // sessionStorage version so nothing Larry already entered is lost.
    if(cardRows.length===0 && board && /field guide/i.test(board.name||'')){
      var already=false;
      try{ already = sessionStorage.getItem('bbMigratedLegacy')==='1'; }catch(e){}
      var legacyCards=_bbLoadLocal();
      if(!already && legacyCards && legacyCards.length){
        try{
          // Keys, Aug 3 2026 -- now the shared custom_keys table
          // (user_id-owned, not board-scoped), so recovered legacy
          // keys get inserted there instead of the now-gone
          // briefing_board_keys.
          var legacyKeys=_bbLoadKeyLibraryLegacy();
          var keyIdMap={};
          var remappedKeys=legacyKeys.map(function(k){
            var newId=_bbUUID(); keyIdMap[k.id]=newId;
            return {id:newId, shape:k.shape, color:k.color, meaning:k.meaning||''};
          });
          var remappedCards=legacyCards.map(function(c){
            return Object.assign({}, c, {
              id:_bbUUID(),
              keys:(c.keys||[]).map(function(kid){ return kid?(keyIdMap[kid]||null):null; })
            });
          });
          var migrationUid=await _bbCurrentUserId();
          if(remappedKeys.length && migrationUid) await sb.from('custom_keys').upsert(remappedKeys.map(function(k){ return {id:k.id, user_id:migrationUid, shape:k.shape, color:k.color, meaning:k.meaning}; }));
          if(remappedCards.length) await sb.rpc('bb_upsert_cards',{p_rows:remappedCards.map(function(c){ return _bbCardToRow(c, boardId); })});
          try{ sessionStorage.setItem('bbMigratedLegacy','1'); }catch(e2){}
          _bbCards=remappedCards;
          await _bbEnsureKeyLibraryLoaded();
          if(remappedKeys.length) _bbKeyLibCache=_bbKeyLibCache.concat(remappedKeys);
          _bbRenderTypePicker();
          _bbRenderOrgName();
          _bbRenderBoardPicker();
          _bbRenderLogo();
          _bbRenderTravelerName();
          _bbRenderParentField();
          await _bbRenderTopicField();
          // Sept 15 2026 -- VIEW's own label set BEFORE the position pass
          // now (was after), since _bbPositionIdBandRow measures VIEW's
          // real rendered width as part of the chain -- reading it before
          // its text is set would measure last render's stale width.
          _bbSyncViewTriggerLabel();
          _bbPositionIdBandRow();
          await _bbLoadMasterRollupCards();
          await _bbLoadKeyLinkCounts(_bbCards.map(function(c){ return c.id; }));
          // Sept 22 2026 -- a restored (sessionStorage) person filter needs
          // its match set resolved before this first render, or the checked
          // names would show checked while the board itself still displays
          // everyone until the next toggle.
          if(_bbPersonFilterIds && _bbPersonFilterIds.length) await _bbRecomputeFilterMatches();
          renderBoard();
          return;
        }catch(e){ console.error('Briefing Board: legacy migration failed', e); }
      }
    }

    _bbCards = cardRows.length ? cardRows.map(_bbRowToCard) : _bbSeed();
    _bbRenderTypePicker();
    _bbRenderOrgName();
    _bbRenderBoardPicker();
    _bbRenderLogo();
    _bbRenderTravelerName();
    _bbRenderParentField();
    // Dec 16 2026: these used to run one after another; only the steps that need each other still wait.
    await Promise.all([
      (async function(){
        await _bbRenderTopicField();
        // Sept 15 2026 -- see the same reordering note on the migration path
        // above; VIEW's label has to be set before _bbPositionIdBandRow
        // measures it.
        _bbSyncViewTriggerLabel();
        _bbPositionIdBandRow();
        await _bbLoadMasterRollupCards();
        await _bbLoadKeyLinkCounts(_bbCards.map(function(c){ return c.id; }));
        // Sept 22 2026 -- same reasoning as the migration branch above: resolve
        // a restored person filter's match set before the first render.
        if(_bbPersonFilterIds && _bbPersonFilterIds.length) await _bbRecomputeFilterMatches();
      })(),
      _bbLoadForeignCardsForPersonalBoard(board),
      _bbLoadSharedInCardsForProjectBoard(board),
      _bbEnsureProjectNames(_bbCards.map(function(c){ return c.projectHeaderId; }))
    ]);
    renderBoard();
  }

  // Root-header set, Sept 5 2026 -- see the call site in
  // _bbInitBoardsAndData above. {headerId: true} for a confirmed project
  // root, {headerId: false} for a confirmed nested layer; an id simply
  // absent means "not checked yet" and PROJECT's own filter treats that
  // as include-by-default, so a slow/failed lookup never hides a real
  // project.
  //
  // Sept 6 2026 fix, Larry: "the BB still has the wrong projects." All
  // three places that filled this set tested `!cluster_id` -- "sits at
  // the database's true top level" -- which was the right test before
  // Sept 2, when every real project genuinely lived there. Once the
  // Idea Storyboards migration moved every real project one level down
  // (nested under this member's own Idea Storyboards root instead), a
  // real top-level project like "Field Guide" always has a cluster_id
  // now (pointing at that root) and this test wrongly read it as a
  // nested layer -- which is exactly why PROJECT's own filter below
  // (`_bbRootHeaderIdSet[id]!==false`) was quietly excluding real
  // projects. _bbIsProjectRoot/_bbIdeaStoryboardsRootId (fetched once in
  // _bbInitBoardsAndData via the same T2TData.ensureIdeaStoryboardsRoot
  // the Idea Board itself calls) replace that stale test everywhere it
  // was used.
  var _bbRootHeaderIdSet = {};
  var _bbIdeaStoryboardsRootId = null;
  function _bbIsProjectRoot(clusterId){
    // Degrades to the old (pre-migration) test only if the root id
    // itself somehow never resolved -- a failed fetch shouldn't mark
    // every real project as a nested layer.
    return _bbIdeaStoryboardsRootId ? clusterId===_bbIdeaStoryboardsRootId : !clusterId;
  }
  // Header cluster/name cache, Sept 5 2026 fix -- {headerId: {clusterId,
  // name}} for every Header this pass has touched, so PROJECT (when
  // standing on a nested layer's own auto-created board) and PARENT (when
  // that layer has no board_relations adoption of its own) can both climb
  // one step up the same Idea-tree cluster_id chain the Idea Board already
  // uses, instead of the generic dropdown fallback or a flat "No parent
  // yet". Populated here and in _bbResolveOrCreateBoardForHeader, wherever
  // this data is already being fetched anyway -- never a dedicated
  // round-trip of its own.
  var _bbHeaderInfoById = {};
  async function _bbRefreshRootHeaderIdSet(){
    var linkedIds=_bbBoards.filter(function(b){ return b.storyboard_project_id; }).map(function(b){ return b.storyboard_project_id; });
    if(!linkedIds.length) return;
    try{
      var sb=T().sb;
      var res=await sb.from('ideas').select('id,cluster_id,text_content,subject').in('id',linkedIds);
      if(res.error) return;
      (res.data||[]).forEach(function(r){
        _bbRootHeaderIdSet[r.id]=_bbIsProjectRoot(r.cluster_id||null);
        _bbHeaderInfoById[r.id]={clusterId:r.cluster_id||null, name:IDBand.rowName(r)||'(untitled)'};
      });
    }catch(e){ console.warn('Briefing Board: could not check which boards are project roots', e); }
  }
  // Climbs from a nested layer's Header up to its real project root,
  // resolving/creating the linked board for whichever Header it lands on
  // (its immediate ancestor, one step at a time -- same "one level up"
  // meaning PARENT already has everywhere else). Falls back to a plain
  // Supabase fetch for any ancestor _bbHeaderInfoById hasn't seen yet
  // (e.g. a grandparent layer nobody has opened via BB this session).
  // Sept 5 2026 fix.
  async function _bbFetchHeaderInfo(headerId){
    if(_bbHeaderInfoById[headerId]) return _bbHeaderInfoById[headerId];
    var sb=T().sb; if(!sb) return null;
    try{
      var res=await sb.from('ideas').select('id,cluster_id,text_content,subject,priority').eq('id',headerId).maybeSingle();
      if(res.error || !res.data) return null;
      var info={clusterId:res.data.cluster_id||null, name:String(res.data.subject||'').trim()||res.data.text_content||'(untitled)', priority:res.data.priority||''};
      _bbHeaderInfoById[headerId]=info;
      _bbRootHeaderIdSet[headerId]=_bbIsProjectRoot(info.clusterId);
      return info;
    }catch(e){ console.warn('Briefing Board: could not fetch ancestor Header', e); return null; }
  }

  // Header -> board resolver, Sept 5 2026 -- backs the deep-link above
  // (first visit to Briefing Board this session), window.T2TBriefingBoard.
  // jumpToTopic below (Briefing Board already open), and TOPIC's own
  // descend-to-a-child-layer dropdown (_bbRenderTopicField). Started life
  // scoped to project roots only ("PROJECTS on a BB are exactly the same
  // as on the Idea Board"); widened same day once Larry asked for TOPIC
  // itself to work "exactly the same" too ("if DREAM PHASE is the TOPIC
  // on the Idea Board, then DREAM PHASE is the BB") -- any Header row
  // works here now, root project or a layer nested arbitrarily deep
  // inside one, since a Briefing Board's link (storyboard_project_id) was
  // never actually restricted to roots, only ever used that way. Mirrors
  // _bbCreateBoard's own "+Add a board" insert -- same two tables, same
  // two-way link (storyboard_project_id on the board, briefing_board_id
  // on the Header's ideas row) -- but starting from an existing Header
  // instead of a brand-new name, so nothing here ever creates a new
  // Header, only the board that stands in for it here.
  async function _bbResolveOrCreateBoardForHeader(headerId){
    if(!headerId) return null;
    // One-board model, Sept 8 2026 -- a traveler with one true board
    // never gets a second one created for them: "landing on" a project
    // Header just means filtering the one board down to it. Every call
    // site above (deep-links, PROJECT's dropdown, TOPIC's own descend/
    // ascend, jumpToTopic) already expects a board object back and
    // passes it straight to _bbSwitchToBoard, so this still returns
    // one -- the same one, every time -- with the actual navigation
    // happening here instead, via _bbSetProjectFilter.
    if(_bbSingleBoardMode()){
      await _bbSetProjectFilter(headerId);
      return _bbBoards[0];
    }
    var existing=_bbBoards.filter(function(b){ return b.storyboard_project_id===headerId; })[0];
    if(existing) return existing;
    var sb=T().sb, uid=await _bbCurrentUserId();
    if(!uid || !sb) return null;
    try{
      var hdrRes=await sb.from('ideas').select('id,cluster_id,text_content,subject,board_type,briefing_board_id').eq('id',headerId).maybeSingle();
      if(hdrRes.error || !hdrRes.data) return null;
      var hdr=hdrRes.data;
      // Sept 5 2026 -- known the moment we've fetched this Header at all,
      // whether or not it ends up needing a new board: keeps
      // _bbRootHeaderIdSet (PROJECT's own root-vs-layer filter, above)
      // current without a second round-trip.
      _bbRootHeaderIdSet[headerId] = _bbIsProjectRoot(hdr.cluster_id||null);
      _bbHeaderInfoById[headerId] = {clusterId:hdr.cluster_id||null, name:(window.IDBand?IDBand.rowName(hdr):(hdr.subject||hdr.text_content))||'(untitled)'};
      // This Header may already point at a board this traveler's own
      // _bbBoards fetch didn't happen to include (shouldn't normally
      // happen -- RLS scopes both the same way -- but cheap to check
      // before creating a second one).
      if(hdr.briefing_board_id){
        var already=_bbBoards.filter(function(b){ return b.id===hdr.briefing_board_id; })[0];
        if(already) return already;
      }
      var ins=await sb.from('briefing_boards').insert({user_id:uid, board_type:hdr.board_type||'personal', name:(window.IDBand?IDBand.rowName(hdr):(hdr.subject||hdr.text_content))||'Untitled', storyboard_project_id:headerId}).select().single();
      if(ins.error || !ins.data){ console.error('Briefing Board: could not create linked board for this layer', ins.error); return null; }
      _bbBoards.push(ins.data);
      try{ await FGCard.change(headerId, {briefing_board_id:ins.data.id}); }catch(e){ console.warn('Briefing Board: could not link board back onto its layer', e); }
      return ins.data;
    }catch(e){ console.error('Briefing Board: could not resolve/create board for this layer', e); return null; }
  }

  // Dec 16 2026 (Larry: "the SUBJECT changed but the TOPIC did not"): a header renamed anywhere (its card can now be opened over a task card)
  // renames every TOPIC shown here -- the open task card's TOPIC box, the card eyebrows and the board's own band.
  document.addEventListener('fg-card-changed', async function(e){
    var id=e.detail && e.detail.id, p=(e.detail && e.detail.patch) || {};
    if(!id || !('subject' in p || 'text_content' in p)) return;
    if(!_bbHeaderInfoById[id] && !_bbProjectNameById[id]) return;   // not a topic this board has shown
    try{
      var r=await T().sb.from('ideas').select('subject,text_content').eq('id', id).maybeSingle();
      if(r.error || !r.data) return;
      var name=IDBand.rowName(r.data)||'(untitled)';
      if(_bbHeaderInfoById[id]) _bbHeaderInfoById[id].name=name;
      _bbProjectNameById[id]=name;
      if(!document.querySelector('.bb-card')) return;
      renderBoard();
      await _bbRenderTopicField();
      var open=_bbOpenCardId && _bbFindCardAnywhere(_bbOpenCardId);
      if(open && open.projectHeaderId===id){
        await _bbRenderCardProjectField(open);
        IDBand.paintSublines(document.getElementById('bb-d-project-trigger'), null, id, {force:true});   // the line under the name, read again
      }
    }catch(err){ console.error('Briefing Board: could not repaint the renamed topic', err); }
  });

  // Project field on the card back, Sept 7 2026 -- Larry: "BB has
  // eyebrow project ID. Make this a dropdown field on the back of the
  // card so we can change projects for a given BB card." Works out
  // which option (_bbProjectPickerOptions' 'hdr:'/'brd:' tags) a given
  // card is sitting under right now, same climb-to-root idea
  // _bbRenderBoardPicker already uses for the whole open board -- just
  // starting from the card's own link instead of the board's. A
  // header-linked card (c.sourceHeaderId, auto-created/kept in sync by
  // the ideas_sync_header_task_card DB trigger) climbs from its own
  // topic; every other card climbs from whichever board it actually
  // lives on (its home board for a merged/foreign card, the open board
  // for a native one). Falls back to {} (no selection) if the answer
  // isn't cached yet -- same "pending" shape _bbClimbToProjectRoot
  // itself returns -- so the caller can re-render once it's warm.
  function _bbCardProjectValue(c, homeBoardId){
    // One-board model, Sept 8 2026 -- the board-climb logic below answers
    // "which project does this card's BOARD belong to," which meant
    // something when every project had its own board; on the one shared
    // MASTER board it can't tell projects apart at all any more. A
    // single-board traveler's real answer already lives on the card
    // itself (project_header_id, written once at creation or by hand
    // through this same field -- see _bbSetCardProjectHeader below), so
    // read that directly instead of climbing a board link that no
    // longer means anything.
    if(_bbSingleBoardMode()){
      // No project = MASTER (Sept 22 2026), shown as the pinned MASTER
      // entry rather than a blank field.
      if(!c.projectHeaderId) return {value:_bbIdeaStoryboardsRootId?('hdr:'+_bbIdeaStoryboardsRootId):null, pendingHeaderId:null, fallbackName:_bbIdeaStoryboardsRootId?(window.IDBand ? IDBand.rootLabel() : 'MASTER'):null};
      return {value:'hdr:'+c.projectHeaderId, pendingHeaderId:null, fallbackName:_bbProjectNameById[c.projectHeaderId]||null};
    }
    if(c.sourceHeaderId){
      var climb=_bbClimbToProjectRoot(c.sourceHeaderId);
      if(climb.rootHeaderId) return {value:'hdr:'+climb.rootHeaderId, pendingHeaderId:null, fallbackName:climb.rootName};
      if(climb.pendingHeaderId) return {value:null, pendingHeaderId:climb.pendingHeaderId, fallbackName:null};
    }
    var board=_bbBoards.filter(function(b){ return b.id===homeBoardId; })[0];
    if(!board) return {value:null, pendingHeaderId:null, fallbackName:null};
    if(board.storyboard_project_id){
      var climb2=_bbClimbToProjectRoot(board.storyboard_project_id);
      if(climb2.rootHeaderId) return {value:'hdr:'+climb2.rootHeaderId, pendingHeaderId:null, fallbackName:climb2.rootName};
      if(climb2.pendingHeaderId) return {value:null, pendingHeaderId:climb2.pendingHeaderId, fallbackName:null};
    }
    return {value:'brd:'+board.id, pendingHeaderId:null, fallbackName:null};
  }

  // Moves a card to a different project, Sept 7 2026 -- the actual
  // reassignment behind the Project dropdown (_bbRenderCardProjectField
  // below). Writes this one card's row onto the given board directly --
  // effectively the same move a drag onto that board's own screen would
  // produce, just done from the card back instead. Deliberately allowed
  // on a header-linked card too (Larry: every card, not just hand-typed
  // ones) -- clearing source_header_id/topic_label here is what tells
  // the ideas_sync_header_task_card trigger this card isn't its topic's
  // stand-in any more (that trigger only ever looks a card up BY
  // source_header_id, see its own definition), so the old topic simply
  // gets a fresh auto-card next time it's touched, while this one lives
  // on independently under its new project. Local copy is dropped from
  // every card-source array it might be sitting in so the board redraws
  // without a stale ghost of it -- then, if the screen already happens
  // to be looking at the card's new home (e.g. a project just created
  // on the spot, which _bbCreateBoard's own insert already switched the
  // screen to), added straight back in so it shows up without waiting
  // on a reload. Takes the actual card object rather than an id so a
  // caller that's about to switch boards (losing whatever _bbCards
  // pointed to before) can still hand over the right one.
  async function _bbMoveCardObjectToBoard(c, targetBoard){
    if(!c || !targetBoard) return false;
    var sb=T().sb;
    if(!sb){ window.alert('Not connected -- try again in a moment.'); return false; }
    try{
      var row=_bbCardToRow(c, targetBoard.id);
      delete row.id;
      row.source_header_id=null;
      row.topic_label=null;
      var res=await sb.from('briefing_cards').update(row).eq('id', c.id);
      if(res.error){ console.error('Briefing Board: move card failed', res.error); window.alert('Could not move this card. Try again.'); return false; }
    }catch(e){ console.error('Briefing Board: move card failed', e); window.alert('Could not move this card. Try again.'); return false; }
    c.sourceHeaderId=null; c.topicLabel='';
    _bbCards=_bbCardsList().filter(function(x){ return x.id!==c.id; });
    if(_bbForeignCards) _bbForeignCards=_bbForeignCards.filter(function(x){ return x.id!==c.id; });
    if(_bbSharedInCards) _bbSharedInCards=_bbSharedInCards.filter(function(x){ return x.id!==c.id; });
    if(_bbRollupCards) _bbRollupCards=_bbRollupCards.filter(function(x){ return x.id!==c.id; });
    if(_bbCurrentBoardId===targetBoard.id) _bbCards.push(c);
    return true;
  }

  // Resolves a picker value ('hdr:'/'brd:', see _bbProjectPickerOptions)
  // to a real board, then hands off to _bbMoveCardObjectToBoard -- the
  // ordinary path when Larry picks an existing project from the
  // dropdown (see _bbRenderCardProjectField's onSelect below).
  // One-board model, Sept 8 2026 -- the actual reassignment behind the
  // card-back Project field for a single-board traveler. Unlike
  // _bbMoveCardToProject below (which moves a card onto a different
  // BOARD -- meaningless once there's only one true board), this is the
  // one narrow project_header_id write T2TData.stampCardProject already
  // exposes for a card's one-time creation stamp, reused here for an
  // explicit hand reassignment through this field. Never rides on the
  // whole-card save (_bbCardToRow already excludes this column), and
  // never touches source_header_id/topic_label -- picking a project by
  // hand here is independent of whatever topic a header-linked card is
  // still standing in for.
  // Oct 15 2026 -- Larry's rule: "When someone changes the ID BAND on a card, move that card and all its children to the new location."
  // The TOPIC half now goes through ONE database function (move_card_to_topic, runs as the signed-in user) that moves the card AND the plan
  // it is the GOAL of (the plan header, with every step under it, unless another card shares that plan) AND the Briefing cards that carry
  // out that plan's steps -- all or nothing. The old stampCardProject write swallowed every error, so a blocked move looked like "nothing
  // happened"; this one tells the traveler when it did not work.
  async function _bbSetCardProjectHeader(cardId, headerId){
    var c=_bbFindCardAnywhere(cardId);
    if(!c || !headerId) return;
    var sb=T().sb, res=null;
    try{
      if(!sb) throw new Error('Not signed in');
      var r=await sb.rpc('move_card_to_topic', {p_card_id:cardId, p_topic_id:headerId});
      if(r.error) throw r.error;
      res=r.data||{};
    }catch(err){
      console.error('Briefing Board: could not move the card to that topic', err);
      _bbShowToast('Could not move the card: '+((err && err.message) ? err.message : 'unknown error'));
      return;
    }
    c.projectHeaderId=headerId;
    FGCard.apply(cardId, {cluster_id:headerId});   // the card's other copies (board, Sea) follow the move
    // The card's own Notes come back from the database function (Nov 11 2026: it no longer adds a "Moved from" line); keep them in step.
    if(typeof res.notes==='string'){ c.notes=res.notes; c.addNotes=true; }
    (res.step_card_ids||[]).forEach(function(id){ var s=_bbFindCardAnywhere(id); if(s) s.projectHeaderId=headerId; });
    closeCardDetail();
    renderBoard();
    if(res.moved_plan) _bbShowToast('Moved the card and its plan.');
  }

  // Dec 16 2026: the star moved this card to (or back from) its SUBJECT header. The card back stays open; only its TOPIC and the board repaint.
  async function _bbSubjectStarMoved(cardId, headerId, name){
    var c=_bbFindCardAnywhere(cardId);
    if(!c) return;
    c.projectHeaderId=headerId;
    if(name){ c.subject=name; _bbProjectNameById[headerId]=name; }
    FGCard.apply(cardId, {cluster_id:headerId});
    if(window.T2TStoryboard && T2TStoryboard.noteRow){
      try{ var r=await T().sb.from('ideas').select('*').eq('id', headerId).maybeSingle(); if(r.data) T2TStoryboard.noteRow(r.data); }catch(e){ console.error('Briefing Board: could not load the header', e); }
    }
    _bbSaveLocal(_bbCardsList());
    renderBoard();
    if(_bbOpenCardId===cardId) await _bbRenderCardProjectField(c);
  }

  async function _bbMoveCardToProject(cardId, value){
    var v=String(value), targetBoard=null;
    if(v.indexOf('hdr:')===0) targetBoard=await _bbResolveOrCreateBoardForHeader(v.slice(4));
    else if(v.indexOf('brd:')===0) targetBoard=_bbBoards.filter(function(b){ return b.id===v.slice(4); })[0];
    if(!targetBoard){ window.alert('Could not find that topic. Try again in a moment.'); return; }
    var c=_bbFindCardAnywhere(cardId);
    if(!c) return;
    var ok=await _bbMoveCardObjectToBoard(c, targetBoard);
    if(!ok) return;
    closeCardDetail();
    renderBoard();
  }

  // Renders/wires the card back's own Project dropdown -- called from
  // openCardDetail for whichever card just opened. Reuses the same
  // _bbRenderDropdown widget the whole-board PROJECT switcher uses, so
  // it looks and behaves identically (same menu, same "+" to start a
  // new board and move straight into it). currentValue can come back
  // null while an ancestor Header is still warming up in
  // _bbHeaderInfoById -- shown as a plain "Loading…" trigger for that
  // one render, then re-rendered for real once _bbFetchHeaderInfo
  // resolves it, same pattern _bbRenderBoardPicker already uses. The
  // "+" handler captures the card object before calling _bbCreateBoard
  // (which switches the whole screen to the board it creates) so the
  // move that follows always has the right card in hand regardless of
  // what that switch just did to _bbCards.
  // Sept 30 2026 (Larry: "All TOPIC and Board type should work and look the same on all boards and cards") -- the back's TOPIC and board-type
  // boxes now open the SAME shared menus the Blue Sky card back uses (FGCardBack.openTopicMenu / openKindMenu, card-back-style.js), drawn
  // with this board's own dropdown look. The old flat project list (_bbRenderDropdown) is gone from here. What a pick DOES stays the
  // existing logic: single-board travelers get _bbSetCardProjectHeader, everyone else _bbMoveCardToProject.
  async function _bbRenderCardProjectField(c){
    // Dec 16 2026 (Larry): the star after SUBJECT (controls/subject-star.js) -- empty makes the SUBJECT a header and this card's TOPIC, full undoes it.
    // Runs before any waiting below, so the star never stays pointed at the card that was open before.
    var subjInput=document.getElementById('bb-d-subject');
    if(window.FGSubjectStar && subjInput) FGSubjectStar.show({ sb:T().sb, cardId:c.id, input:subjInput, isHangup:c.col==='hangups', toast:_bbShowToast,
      stillOpen:function(id){ return _bbOpenCardId===id; }, moved:_bbSubjectStarMoved });
    var trigger=document.getElementById('bb-d-project-trigger');
    if(!trigger || !window.FGCardBack) return;
    var homeBoardId = c._homeBoardId || _bbCurrentBoardId;
    var pv=_bbCardProjectValue(c, homeBoardId);
    if(pv.pendingHeaderId){
      trigger.textContent='Loading…';
      _bbFetchHeaderInfo(pv.pendingHeaderId).then(function(info){ if(info && _bbOpenCardId===c.id) _bbRenderCardProjectField(c); });
      return;
    }
    var opts=await _bbProjectPickerOptions();
    if(_bbOpenCardId!==c.id) return; // a different card opened while this was loading
    var label=pv.fallbackName||'';
    opts.forEach(function(o){ if(o.value===pv.value) label=o.label; });
    trigger.textContent=label||'TOPIC';
    trigger.title=label||'TOPIC';
    var hereId=(pv.value && String(pv.value).indexOf('hdr:')===0) ? String(pv.value).slice(4) : null;
    // Nov 22 2026 (Larry: "ID BANDS should all work the same"): the TOPIC's contents line and the word Board, from the one shared routine.
    if(window.IDBand && IDBand.paintSublines) IDBand.paintSublines(trigger, document.getElementById('fg-back-kind-btn'), hereId);
    // Oct 15 2026: the (+) is the shared one (IDBand.addTopicUnder via the TOPIC list). The new topic goes under the Idea Storyboards root.
    var addParent=async function(){
      var rootId=_bbIdeaStoryboardsRootId;
      if(!rootId){ try{ rootId=await T2TData.ensureIdeaStoryboardsRoot(); }catch(e){} }
      if(!rootId) window.alert('Could not add a topic right now. Try again in a moment.');
      return rootId;
    };
    var addedTopic=async function(hdr){
      _bbProjectNameById[hdr.id]=(window.IDBand?IDBand.rowName(hdr):(hdr.subject||hdr.text_content))||'';
      await _bbSetCardProjectHeader(c.id, hdr.id);
    };
    // One click: the TOPIC list. Two clicks: the TOPIC's own card (IDBand.wireTopicBox).
    IDBand.wireTopicBox(trigger, function(){
      // Nov 12 2026 (Larry: "MASTER SEA OF IDEAS"): MASTER itself can be picked here (allowRoot), so a card can live at the top of the tree.
      FGCardBack.openTopicMenu(trigger, {theme:'bb', allowRoot:true, stage:true, sb:T().sb, hereId:hereId, excludeId:null, addParentId:(_bbSingleBoardMode() ? addParent : null), onAdded:(_bbSingleBoardMode() ? addedTopic : null), onPick:function(hid){
        if(_bbSingleBoardMode()) return _bbSetCardProjectHeader(c.id, hid);
        return _bbMoveCardToProject(c.id, 'hdr:'+hid);
      }});
    }, hereId, _bbShowToast);
    var kindBtn=document.getElementById('fg-back-kind-btn');
    if(kindBtn) kindBtn.onclick=function(e){
      e.stopPropagation();
      FGCardBack.openKindMenu(kindBtn, {theme:'bb', current:'BRIEFING BOARD', stage:true, onPick:function(k){
        // Nov 12 2026 (Larry: "change the TOPIC and BOARD on the ID BAND and have the card move to the desired board"): a Sea of Ideas IS the
        // topic's Parking Lot (Oct 21 rule), so SEA OF IDEAS and VISION both land the card there as an idea; PLAN has its own board.
        return _bbMoveViaBand(c, k.value, hereId);
      }});
    };
    // The card-type label in the upper left (TASK) is the other way to the same move (Nov 12 2026): pick IDEA and the task becomes an idea
    // in its topic's Parking Lot. A Hang Up keeps its HANG UP title and is left alone.
    var band=trigger.closest ? trigger.closest('.fg-back-idband') : null;
    var typeEl=band && band.querySelector('.fg-back-title');
    if(typeEl && c.col!=='hangups' && window.FGCardKindSwitch){
      // Nov 13 2026 (Larry: IDEA - TASK - NOTES, with a small caret as the hint): one shared switch for every card back (controls/card-kind-switch.js).
      FGCardKindSwitch.wire(typeEl, {theme:'bb', title:'Change this card from TASK to IDEA or NOTES', getCurrent:function(){ return 'TASK'; }, onPick:function(v){
        if(v==='IDEA') _bbSendCardToBlueSky(c, hereId);
        else if(v==='NOTES') _bbMoveViaBand(c, 'NOTES', hereId);
      }});
    }
  }

  // Oct 3 2026 -- Larry: "Change the Board to PLAN and the card moves to the Parking Lot for that Topic." A MOVE, not a copy: the Plan card
  // is created first, then the Briefing card is soft-trashed (same trashedAt the Trash button uses), so it stays recoverable from Recently
  // Deleted and nothing is ever hard-deleted here. A Plan board belongs to a project root (storyboard_kind 'PLAN', source_project_id = that
  // root, same shape _sboardCreateBlankPlanBoard builds), so a card in a nested topic lands in its project's Plan board. If the project has
  // no Plan board yet, a blank one is created -- the card is its first content.
  // Soft-trash the Briefing card after its copy is safely written elsewhere (same recoverable trash the Trash button uses).
  function _bbRetireMovedCard(c){
    c.trashedAt=new Date().toISOString();
    _bbPersistMergedCardById(c.id);
    _bbSaveLocal(_bbCardsList());
  }
  // A card that is a plan's GOAL (or waiting for a plan) cannot just leave the board: its plan would lose its GOAL.
  async function _bbCardHasPlan(c){
    try{
      var sb=T().sb; if(!sb) return false;
      var r=await sb.from('task_fields').select('needs_plan,goal_header_id').eq('idea_id', c.id).maybeSingle();
      return !!(r && r.data && (r.data.needs_plan || r.data.goal_header_id));
    }catch(e){ return false; }
  }
  // Nov 12 2026 (Larry: "One code for ID BAND that works for all cards and boards"): what a BOARD pick DOES now lives once, in
  // IDBand.moveCardToBoard (people-team/id-band-moves.js). This card only says how to take the old Briefing card away and how to redraw.
  async function _bbMoveViaBand(c, kind, topicId){
    return IDBand.moveCardToBoard(
      {id:c.id, origin:'task', schedule:c, text:(c.task||'').trim(), subject:(c.subject||'').trim(), notes:c.notes, hideFront:c.hideContentsFront, hasPlan:function(){ return _bbCardHasPlan(c); }, details:(window.IDBand && IDBand.detailsOfTask ? IDBand.detailsOfTask(c) : [])},
      {kind:kind, topicId:topicId||null},
      {retire:async function(){ _bbRetireMovedCard(c); },
       toast:_bbShowToast,
       done:function(msg){ closeCardDetail(); renderBoard(); if(msg) _bbShowToast(msg); }});
  }
  function _bbMoveCardToPlan(c, topicId){ return _bbMoveViaBand(c, 'PLAN', topicId); }
  function _bbSendCardToBlueSky(c, topicId, where){ return _bbMoveViaBand(c, where==='SEA' ? 'SEA' : 'IDEA', topicId); }

  // PRIMARY head icon, Sept 22 2026 -- see the HTML comment on this field
  // (briefing-board-screens.js) for the "why." Deliberately its own
  // single-select wiring rather than a reuse of _bbRenderDropdown just
  // above: this stays a plain 👤 icon (never replaced with the picked
  // name, the way _bbRenderDropdown always overwrites its trigger's own
  // text) so it reads as the same compact head-icon button as MASTER
  // view's own Cast/VIEW trigger, not a text field. Mirrors
  // _bbWireViewDropdown's shape (briefing-board-master-nav.js) -- same
  // roster source, same dark dropdown skin, same open/position/theme
  // pattern -- but single-select (picking a name assigns PRIMARY and
  // closes immediately) and reads/writes this one card's own PRIMARY
  // instead of the board-wide VIEW filter. (List itself moved into the
  // shared _castPickOpenMenu later on Sept 22 -- see openMenu below.)
  async function _bbRenderCardPrimaryField(c){
    var trigger=document.getElementById('bb-d-primary-trigger'), menu=document.getElementById('bb-d-primary-menu');
    if(!trigger || !menu) return;
    var sb=T().sb;
    var currentUid=null;
    if(sb){
      try{
        var res=await sb.from('card_roles').select('user_id').eq('card_type','briefing_card').eq('card_id', c.id).eq('role','primary').maybeSingle();
        if(!res.error && res.data) currentUid=res.data.user_id;
      }catch(e){ console.error('Briefing Board: could not load current PRIMARY', e); }
    }
    if(_bbOpenCardId!==c.id) return; // a different card opened while this was loading
    await _bbPaintPrimaryTrigger(trigger, currentUid);

    // Sept 22 2026 (later) -- now opens the one shared CAST PICK list
    // (_castPickOpenMenu, briefing-board-master-nav.js), the same one
    // the New Card popup uses: VIEW's exact look, everyone on any card,
    // plus a (+) to find any T2T member. See that function for the why.
    function openMenu(){
      _castPickOpenMenu(menu, trigger, {
        level: c.projectHeaderId||null,   // project-level Cast, Sept 23 2026
        selectedUid: currentUid,
        onPick: async function(person){
          if(_bbOpenCardId!==c.id) return;
          if(!window.T2TStoryboard || typeof window.T2TStoryboard.assignPrimaryDirect!=='function') return;
          var res=await window.T2TStoryboard.assignPrimaryDirect(c, 'briefing_card', person.user_id, {fromAbove:!!person.fromAbove});
          if(!res || !res.ok){ _bbShowToast((res&&res.msg)||'Could not assign PRIMARY.'); return; }
          currentUid=person.user_id;
          await _bbPaintPrimaryTrigger(trigger, currentUid);
          renderBoard();
        }
      });
    }
    trigger.onclick=function(e){
      e.stopPropagation();
      var willOpen=menu.hidden;
      _bbCloseAllDropdowns(willOpen?'bb-d-primary-menu':null);
      if(willOpen) openMenu(); else menu.hidden=true;
    };
  }
  // Shared between the initial paint and the post-pick repaint above --
  // resolves currentUid to a display name off the board roster (falling
  // back to a bare fetch if this traveler isn't on the roster proper,
  // same reasoning _bbAssignedRosterRows already uses for VIEW).
  async function _bbPaintPrimaryTrigger(trigger, uid){
    var name=null;
    if(uid){
      var rows=typeof _bbAllRosterRows==='function' ? _bbAllRosterRows() : [];
      var row=rows.filter(function(m){ return String(m.user_id)===String(uid); })[0];
      name=row ? (row.name||row.email) : null;
      if(!name){
        try{ var pool=await _bbFetchAllMembers(); var m2=(pool||[]).filter(function(p){ return String(p.user_id)===String(uid); })[0]; if(m2) name=m2.name||m2.email; }catch(e){}
      }
    }
    trigger.classList.toggle('bb-view-on', !!uid);
    trigger.title='PRIMARY: '+(name||(uid?'(unnamed)':'unassigned'));
    trigger.setAttribute('aria-label','PRIMARY — '+(name||'unassigned')+' — click to change');
  }

  async function _bbLoadBoardsAndData(){
    var uid=await _bbCurrentUserId();
    // _bbRenderLogo() added to every early-exit branch below, Sept 8
    // 2026: the logo slot now starts hidden (see .bb-logo-slot's own
    // comment) and only ever becomes visible from inside that call, so
    // any path that skips it entirely would leave the slot invisible
    // for the rest of the session instead of just showing no logo/(+).
    if(!uid){ _bbCards=_bbLoadLocal()||_bbSeed(); renderBoard(); _bbRenderLogo(); return; }
    // Aug 3 2026 -- Signal Flags are traveler-wide now (merged with the
    // Storyboard's shared library), so they load once here rather than
    // per board switch. _bbEnsureKeyLibraryLoaded guards itself, so a
    // reload-and-return-here (Alt+C) or re-entering the screen never
    // re-fetches needlessly.
    // Oct 28 2026 (Larry: speed up Reset): everything this function needs
    // from the database that does not depend on anything else is now asked
    // for at the same moment -- the key library, hidden Types, board-type
    // colors, the boards, the Idea Storyboards root, every header name, the
    // board relations and this member's saved board/project -- instead of
    // one after another (about ten waits in a row before the board could
    // even start drawing). Each piece keeps its own error handling exactly
    // as before; only the waiting is shared.
    var _bbProfileP=(function(){ try{ return Promise.resolve(T().sb.from('profiles').select('active_briefing_board_id,active_project_header_id').eq('user_id',uid).single()).catch(function(){ return null; }); }catch(e){ return Promise.resolve(null); } })();
    var _bbPreloadP=Promise.all([_bbEnsureKeyLibraryLoaded(), _bbEnsureHiddenTypesLoaded()]);
    // Board-type color, Sept 15 2026 -- loaded here, before anything
    // below can call _bbSwitchToBoard (every path through this function
    // ends in one), so _bbCurrentTheme()'s cache read is already warm by
    // the time it first matters. See T2TData.ensureBoardTypeColorsLoaded
    // in header-data.js and _bbApplyTheme/_bbCurrentTheme in
    // briefing-board-ops.js.
    var _bbColorsP=T2TData.ensureBoardTypeColorsLoaded('bb_theme');
    var sb=T().sb;
    var _bbRootP=Promise.resolve().then(function(){ return T2TData.ensureIdeaStoryboardsRoot(); }).catch(function(e){ console.warn('Briefing Board: could not resolve the Idea Storyboards root', e); return null; });
    var _bbRelP=Promise.resolve(sb.from('board_relations').select('*').eq('status','approved')).catch(function(e){ console.error('Briefing Board: could not load board relations', e); return {error:e, data:[]}; });
    var _bbBoardsP=Promise.resolve(sb.from('briefing_boards').select('*').eq('retired', false).order('created_at',{ascending:true}));
    _bbBoardsP.catch(function(){});   // awaited (and handled) below
    // The board-type color must be warm before anything below can call
    // _bbSwitchToBoard (see the Sept 15 2026 note that used to sit here).
    await Promise.all([_bbPreloadP, _bbColorsP]);
    try{
      // Aug 4 2026, Larry: board sharing -- the owner can grant other
      // members access (see board_members / is_board_member in the DB), so
      // this intentionally no longer filters to user_id=uid. Row Level
      // Security alone decides what comes back: this traveler's own boards,
      // plus any board someone has added them to.
      // Sept 8 2026 -- retired boards (superseded once their cards were
      // merged onto one real MASTER board, see the retired column's own
      // migration comment) are excluded here, never fetched at all --
      // this is what makes _bbSingleBoardMode()'s length check correct
      // for a traveler who's been through that merge.
      var res=await _bbBoardsP;
      if(res.error) throw res.error;
      _bbBoards=res.data||[];
      // Sept 6 2026 -- fetched once here, before _bbRefreshRootHeaderIdSet
      // (right below) needs it: the same T2TData.ensureIdeaStoryboardsRoot
      // the Idea Board itself calls, so _bbIsProjectRoot (see its own
      // comment, above) can tell a real top-level project apart from a
      // nested layer correctly. Safe to call every session -- self-
      // healing/idempotent per that function's own doc comment.
      _bbIdeaStoryboardsRootId = await _bbRootP;
      // Aug 16 2026 -- adopted parent-child edges, so the PROJECT
      // picker can show a board's children alongside its type-mates.
      // RLS already scopes this to relations touching a board this
      // traveler owns, same as briefing_boards above -- no extra filter
      // needed here.
      try{
        var relRes=await _bbRelP;
        _bbRelationsCache=relRes.error?[]:(relRes.data||[]);
      }catch(e){ _bbRelationsCache=[]; console.error('Briefing Board: could not load board relations', e); }
      // Root-header lookup, Sept 5 2026 -- now that TOPIC
      // (_bbResolveOrCreateBoardForHeader) can link a board to ANY
      // Header, not just a project root, PROJECT's own list
      // (_bbRenderBoardPicker) needs a way to tell the two apart --
      // "DREAM PHASE" (a descended-into layer) must never show up as if
      // it were its own top-level project. Populated once here; kept
      // current afterward by _bbResolveOrCreateBoardForHeader itself
      // whenever it links a board to a new Header.
      await _bbRefreshRootHeaderIdSet();
    }catch(e){
      console.error('Briefing Board: could not load boards, staying local', e);
      _bbCurrentBoardId=null; _bbCards=_bbLoadLocal()||_bbSeed(); renderBoard(); _bbRenderLogo();
      return;
    }
    if(!_bbBoards.length){
      try{
        var ins=await sb.from('briefing_boards').insert({user_id:uid, board_type:'personal', name:'My Board'}).select().single();
        if(!ins.error && ins.data) _bbBoards=[ins.data];
      }catch(e){}
    }
    if(!_bbBoards.length){ _bbCards=_bbLoadLocal()||_bbSeed(); renderBoard(); _bbRenderLogo(); return; }
    // Sept 8 2026 -- T2TData's own single-board-mode check has no board
    // table to query itself, so this file (the one that actually loaded
    // _bbBoards, retired rows already excluded above) reports the count
    // once here, right after it's settled. Every other board kind that
    // adopts the same project-filter API reports its own count the same
    // way.
    T2TData.setBoardCount(_bbBoards.length);
    // TOPIC deep-link, Sept 5 2026 -- Larry: "if an Idea Board changes a
    // PROJECT or a level, jumping to the BB should instantly go to the
    // same project and level" -- then, same day: "what if TOPIC is
    // exactly the same [as the Idea Board's]? If DREAM PHASE is the
    // TOPIC on the Idea Board, then DREAM PHASE is the BB." Set by the
    // Idea/Plan board's own IDEA/PLAN/BRIEFING BOARD/SHARE/CAST dropdown
    // (idea-storyboard-9710.js, _sboardWireBoardKindDropdown) via
    // window.T2TBriefingBoard.jumpToTopic below, right before nav()'ing
    // here the first time this session -- same "set a flag, then nav"
    // shape as the two card-level deep-links just below. Checked first
    // since a TOPIC-level jump is the more fundamental of the two;
    // _bbResolveOrCreateBoardForHeader creates the linked board on the
    // spot if this exact layer never had one.
    try{
      var _bbDeepLinkTopicId=sessionStorage.getItem('fg_open_board_for_topic_id');
      if(_bbDeepLinkTopicId){
        sessionStorage.removeItem('fg_open_board_for_topic_id');
        var _bbDeepLinkBoard=await _bbResolveOrCreateBoardForHeader(_bbDeepLinkTopicId);
        if(_bbDeepLinkBoard){ await _bbSwitchToBoard(_bbDeepLinkBoard.id); return; }
      }
    }catch(e){ console.warn('Briefing Board project deep-link failed:', e); }
    // Deep-link override, Aug 11 2026 -- the Idea Storyboard's "Open
    // Briefing Card" button (new-tab) sets this before opening the tab;
    // if present, it wins over the remembered-board resume below and
    // opens straight to that header's card. Looked up by
    // source_header_id since the button only knows the header, not
    // which card/board it landed on.
    try{
      var _bbDeepLinkHeaderId=sessionStorage.getItem('fg_open_card_header_id');
      if(_bbDeepLinkHeaderId){
        sessionStorage.removeItem('fg_open_card_header_id');
        var _bbDeepLinkRes=await sb.from('briefing_cards').select('id,board_id').eq('source_header_id',_bbDeepLinkHeaderId).eq('archived',false).limit(1);
        var _bbDeepLinkCard=(_bbDeepLinkRes.data && _bbDeepLinkRes.data[0]) || null;
        if(_bbDeepLinkCard){
          await _bbSwitchToBoard(_bbDeepLinkCard.board_id);
          openCardDetail(_bbDeepLinkCard.id);
          return;
        }
      }
    }catch(e){ console.warn('Briefing Board deep-link check failed:', e); }
    // Generic "open this exact card" deep-link, Aug 15 2026 -- the
    // Idea Storyboard's Signal Flag peek ("also on the Briefing Board")
    // sets this before opening the tab. Looked up by the card's own id,
    // not source_header_id -- these are ordinary cards, not necessarily
    // header-linked ones.
    try{
      var _bbDeepLinkCardId=sessionStorage.getItem('fg_open_card_id');
      if(_bbDeepLinkCardId){
        sessionStorage.removeItem('fg_open_card_id');
        var _bbDeepLinkRes2=await sb.from('briefing_cards').select('id,board_id').eq('id',_bbDeepLinkCardId).eq('archived',false).limit(1);
        var _bbDeepLinkCard2=(_bbDeepLinkRes2.data && _bbDeepLinkRes2.data[0]) || null;
        if(_bbDeepLinkCard2){
          await _bbSwitchToBoard(_bbDeepLinkCard2.board_id);
          openCardDetail(_bbDeepLinkCard2.id);
          return;
        }
      }
    }catch(e){ console.warn('Briefing Board deep-link (by card id) check failed:', e); }
    // Dec 1 2026 (Larry: refresh must return to what was on screen): this tab's own board and topic come first. The database pointer
    // (July 23 2026) covers a new tab or another device. Both tab values are read before _bbSwitchToBoard rewrites them.
    var remembered=null, ownProject=T2TTabPlace.get('bbProject');
    try{ remembered=sessionStorage.getItem('bbCurrentBoardId'); }catch(e){}
    if(!_bbBoards.some(function(b){ return b.id===remembered; })){
      try{
        var profRes=await _bbProfileP;
        if(profRes && !profRes.error && profRes.data) remembered=profRes.data.active_briefing_board_id;
      }catch(e){}
    }
    var match=_bbBoards.filter(function(b){ return b.id===remembered; })[0];
    var fallback=_bbBoards.filter(function(b){ return /field guide/i.test(b.name||''); })[0] || _bbBoards[0];
    await _bbSwitchToBoard((match||fallback).id);
    // One-board model, Sept 8 2026 -- active_briefing_board_id always
    // resolves to the same one board here, so it can't tell "where was I"
    // any more; active_project_header_id (this account's equivalent,
    // read only after a fresh, non-deep-linked load) picks up that job.
    if(_bbSingleBoardMode()){
      try{
        var pf=(await _bbProfileP) || {error:true};
        var project=ownProject!==null ? ownProject : ((!pf.error && pf.data) ? pf.data.active_project_header_id : null);
        await _bbSetProjectFilter(project||null);
        await _bbRenderTopicField();
        renderBoard();
      }catch(e){ console.warn('Briefing Board: could not restore the active project filter', e); }
    }
  }

  // Org context, Aug 16 2026 -- Larry: opening Field Guide flipped the
  // Organization eyebrow to "Project" and asked him to name a project,
  // instead of showing T2T. A child board's Organization identity
  // (its Type and its org_name) was never really its own -- it belongs
  // to whichever board it's an adopted project OF. This resolves
  // "which board's identity should the eyebrow actually show right
  // now": itself, if it has no approved parent; otherwise its
  // immediate parent. Falls back to the board itself if the parent
  // isn't loaded (shouldn't happen for a traveler's own boards, but
  // never leave the eyebrow with nothing to show).
  function _bbOrgContextBoard(boardId){
    var board=_bbBoards.filter(function(b){ return b.id===boardId; })[0];
    if(!board) return null;
    var parentRel=_bbRelationsCache.filter(function(r){ return r.child_board_id===boardId; })[0];
    if(!parentRel) return board;
    var parent=_bbBoards.filter(function(b){ return b.id===parentRel.parent_board_id; })[0];
    return parent || board;
  }

  // NAME/Title's list is scoped to whichever TYPE is currently active.
  // Derived from the org-context board's board_type (Aug 13 2026: same
  // fix applied to the Idea Board's equivalent function; Aug 16 2026:
  // routed through _bbOrgContextBoard so a project shows its parent's
  // Type, not a Type of its own).
  function _bbActiveBoardType(){
    if(_bbPendingTypeOverride) return _bbPendingTypeOverride;
    var board=_bbOrgContextBoard(_bbCurrentBoardId);
    return (board && board.board_type) || 'personal';
  }

  // Extra Types beyond the fixed four, Aug 13 2026 -- Larry: Type is
  // open-ended now, same (+) pattern as a header's own (+) for adding
  // subbers. Any board_type value already in use (created via the
  // dashed-circle (+) below) shows up here automatically, no separate
  // types table needed -- the distinct values already in briefing_boards
  // ARE the list.
  function _bbExtraBoardTypes(){
    var fixed={}; BB_BOARD_TYPES.forEach(function(t){ fixed[t.value]=true; });
    var seen={}, extra=[];
    _bbBoards.forEach(function(b){
      var v=(b.board_type||'personal');
      if(!fixed[v] && !seen[v]){ seen[v]=true; extra.push(v); }
    });
    return extra;
  }
  function _bbTypeLabel(value){
    var hit=BB_BOARD_TYPES.filter(function(t){ return t.value===value; })[0];
    if(hit) return hit.label;
    return String(value||'').replace(/(^|[_\s]+)([a-z])/g, function(m,p1,p2){ return (p1?' ':'')+p2.toUpperCase(); }).trim();
  }

  // Adopted children of a given board (Aug 16 2026) -- resolved
  // against _bbBoards, so this only ever shows a child the traveler
  // can actually see (their own, or one shared with them). A board
  // not yet loaded (e.g. someone else's, not shared) is silently
  // skipped rather than shown as a broken row.
  function _bbChildBoardsOf(boardId){
    if(!boardId) return [];
    var childIds=_bbRelationsCache.filter(function(r){ return r.parent_board_id===boardId; }).map(function(r){ return r.child_board_id; });
    return _bbBoards.filter(function(b){ return childIds.indexOf(b.id)!==-1; });
  }

  // Climbs a nested layer's own Header up its cluster_id chain to the
  // real project root, same "keep climbing until self-scoped" idea as
  // the Idea Board's _sboardProjectRowFor -- just walking
  // _bbHeaderInfoById (this board's own cache of that same ideas data)
  // instead of _sboardAllRowsById. Returns {rootHeaderId, rootName} once
  // found, or {pendingHeaderId} if some ancestor along the way hasn't
  // been fetched into the cache yet (caller kicks off that one fetch and
  // re-renders once it lands, rather than blocking here). Sept 5 2026 fix.
  //
  // Sept 6 2026 fix -- the `|| !info.clusterId` half of the stop test
  // used to be the one that actually fired for most real projects (see
  // the Sept 6 note on _bbRootHeaderIdSet's fill sites, above), which
  // meant this quietly overshot every project's own root and climbed
  // one step further to the shared Idea Storyboards row -- exactly the
  // "up arrow never needs to go above the actual project" mistake Larry
  // called out today, just here instead of on TOPIC's own arrow.
  // _bbRootHeaderIdSet[curId]===true is the correct, sufficient stop
  // condition now that its fill sites test the real thing (parent IS the
  // Idea Storyboards root); the old clusterId-null fallback stays only
  // as a last resort for the rare case that root id never resolved.
  function _bbClimbToProjectRoot(headerId){
    var curId=headerId, guard=0;
    while(curId && guard<25){
      guard++;
      var info=_bbHeaderInfoById[curId];
      if(!info) return {pendingHeaderId:curId};
      if(_bbRootHeaderIdSet[curId]===true || (!_bbIdeaStoryboardsRootId && !info.clusterId)) return {rootHeaderId:curId, rootName:info.name};
      curId=info.clusterId;
    }
    return {};
  }

  // Shared by both Title's own (+) and Type's "no boards of this type
  // yet" prompt (Aug 3 2026) -- one creation path instead of two copies
  // of the same Supabase insert.
  async function _bbCreateBoard(name, boardType){
    var uid=await _bbCurrentUserId();
    if(!uid){
      window.alert('Could not add a board: your sign-in session appears to have expired. Please refresh the page and sign in again, then try adding the board.');
      return false;
    }
    var sb=T().sb;
    try{
      var ins=await sb.from('briefing_boards').insert({user_id:uid, board_type:boardType||'personal', name:name}).select().single();
      if(ins.error || !ins.data){
        console.error('Briefing Board: could not create board', ins.error);
        window.alert('Could not add the board "'+name+'". Error: '+(ins.error&&ins.error.message?ins.error.message:'unknown error')+'. Nothing was saved -- please try again or refresh the page.');
        return false;
      }
      _bbBoards.push(ins.data);
      // Aug 16 2026 -- mirror onto the Idea Storyboard the moment a board
      // is created, linked by briefing_board_id, so the two screens can
      // never drift back into separate, unlinked board lists (that
      // drift is what today's board-unification work was fixing).
      // Best-effort: a failure here logs a warning but doesn't block the
      // Briefing Board side, which already succeeded.
      try{
        var rootIns=await window.T2TData.insertHeaderRow(name, null, {client:sb, userId:uid, fields:{board_type:boardType||'personal', briefing_board_id:ins.data.id}});
        if(!rootIns.error && rootIns.data){
          await FGCard.change(rootIns.data.id, {project_id:rootIns.data.id, topic_scope_id:rootIns.data.id});
          // Sept 5 2026 -- close the link the other direction too
          // (storyboard_project_id on the board itself), the same field
          // _bbResolveOrCreateBoardForHeader and the Idea Board's own
          // jumpToProjectKind/jumpToTopic both read. Without this, a
          // board created here could show up in PROJECT but couldn't
          // jump back to its Idea board (the "This board isn't linked to
          // a project" toast in _bbWireBoardKindDropdown).
          try{
            await sb.from('briefing_boards').update({storyboard_project_id:rootIns.data.id}).eq('id',ins.data.id);
            ins.data.storyboard_project_id=rootIns.data.id;
          }catch(e2){ console.warn('Briefing Board: could not link new board back to its project', e2); }
        } else {
          console.warn('Briefing Board: could not mirror new board onto the Idea Storyboard', rootIns.error);
        }
      }catch(e){ console.warn('Briefing Board: could not mirror new board onto the Idea Storyboard', e); }
      await _bbSwitchToBoard(ins.data.id);
      return true;
    }catch(e){
      console.error('Briefing Board: could not create board', e);
      window.alert('Could not add the board "'+name+'". Error: '+(e&&e.message?e.message:String(e))+'. Nothing was saved -- please try again or refresh the page.');
      return false;
    }
  }
  // Master Briefing Board depth, Sept 5 2026 -- Larry: "traveler choice
  // for number of levels to include in MASTER view." Same shape as the
  // two functions just above (localStorage, "set it and forget it").
  // Default of 3 matches BB_MASTER_ROLLUP_DEPTH's original placeholder
  // value, now retired in favor of this.
  function _bbMasterRollupDepth(){
    try{ var v=parseInt(localStorage.getItem('bbMasterRollupDepth'),10); return isNaN(v)?3:Math.max(0,v); }
    catch(e){ return 3; }
  }
  function _bbSetMasterRollupDepth(n){
    try{ localStorage.setItem('bbMasterRollupDepth', String(Math.max(0, parseInt(n,10)||0))); }catch(e){}
  }

  // One true Briefing Board, Sept 8 2026 -- Larry: "EVERYTHING is a
  // child of MASTER, including Field Guide and Wish Tank. There is only
  // ONE BB and that is the MASTER. All other BBs are filters of the
  // MASTER!" Every one of Larry's tasks was migrated onto his one real
  // board that day (briefing_cards.project_header_id records which
  // project each one belongs to; see that column's own migration
  // comment). This is the single switch the rest of the file reads to
  // tell that world apart from a traveler who still has several real
  // boards (anyone not yet migrated the same way): _bbBoards.length===1
  // means "board switching" no longer means anything -- Field Guide,
  // Wish Tank, and every other project are just this one board's cards
  // filtered down to a Header, never a different board_id. Every call
  // site that used to branch on board identity now branches on this
  // instead, so a traveler who gets migrated later needs no further
  // code changes to land in the same behavior.
  //
  // Sept 8 2026, Larry: "PROJECT FILTER crosses all boards and may have
  // new features of its own in the future" -- so the actual state and
  // logic now live in header-data.js (T2TData), shared by every board
  // kind, not trapped inside this one file. These are thin wrappers so
  // every call site already written against the old names below keeps
  // working unchanged; _bbBoards.length is reported to T2TData right
  // after boards load, in _bbInitBoardsAndData.
  function _bbSingleBoardMode(){ return T2TData.isSingleBoardMode(); }
  function _bbProjectFilter(){ return T2TData.getProjectFilter(); }
  async function _bbSetProjectFilter(headerId){
    var normalized = await T2TData.setProjectFilter(headerId, _bbIdeaStoryboardsRootId);
    // TOPIC's own eyebrow/rollup-adjacent state still wants the real
    // header (root included), same meaning it always had -- this stays
    // here since it's Briefing-Board-specific screen state, not
    // something every board kind shares.
    _bbCurrentTopicHeaderId = headerId || _bbIdeaStoryboardsRootId || null;
    _bbCurrentTopicIsRoot = !normalized;
  }
  function _bbProjectFilterCards(cards){ return T2TData.filterCardsByProject(cards); }
  // Sept 8 2026 -- the one-time, narrow write that actually tags a new
  // card with its project (see projectHeaderId's own comment on
  // _bbRowToCard for why this never rides on the general whole-board
  // save). Called once, right when a card is created, never again.
  async function _bbStampCardProject(cardId, headerId){ return T2TData.stampCardProject('briefing_cards', cardId, headerId); }
  // Rollup cache, Sept 5 2026 -- same "load into a module-level array,
  // let renderBoard() read it synchronously" shape as _bbForeignCards/
  // _bbSharedInCards below. Loaded in _bbSwitchToBoard right after
  // _bbRenderTopicField (so _bbCurrentTopicIsRoot is already current)
  // and right before that function's own renderBoard() call -- never
  // triggers a render on its own.
  var _bbRollupCards = [];
  async function _bbLoadMasterRollupCards(){
    try{ _bbRollupCards = await _bbMasterRollupCardsIfAny(); }
    catch(e){ _bbRollupCards = []; }
  }

  // Master rollup, Sept 5 2026 -- Larry: "the top level of the BB =
  // MASTER BRIEFING BOARD which includes everything at all levels. Ah,
  // but might we want to limit the Master view to a number of levels?"
  // then: "traveler choice for number of levels to include in MASTER
  // view." Landed as a real Preferences field (_bbMasterRollupDepth,
  // above) rather than a fixed cap -- an uncapped rollup on a project
  // with many nested layers could still pull in an unbounded number of
  // boards' worth of cards on every render, so 0 is the floor, but how
  // deep "everything" reaches is the traveler's own call, not a hardcoded
  // number. Walks the ideas tree breadth-first from the root TOPIC, one
  // level of cluster_id at a time, collecting every descendant Header id
  // up to that depth; only Headers that already have their own linked
  // Briefing Board (storyboard_project_id, cached in _bbBoards) actually
  // contribute cards -- this never creates boards on a traveler's
  // behalf, only reads ones that already exist. Cards pulled in this way
  // are marked _foreign/_homeBoardName (renderBoard's existing dashed-
  // border badge), same as any other card that visibly lives elsewhere.
  // Sept 8 2026 -- superseded by the real fix: once a traveler has
  // exactly one true Briefing Board (_bbSingleBoardMode, below), every
  // task already lives on it, so there is nothing left to roll up --
  // renderBoard's own project filter (_bbProjectFilterCards) does this
  // job now, correctly and without a network round trip. This depth-
  // limited walk stays as-is for any traveler not yet on the one-board
  // model; _bbLoadMasterRollupCards (its only caller) skips calling it
  // at all in single-board mode.
  async function _bbMasterRollupCardsIfAny(){
    if(_bbSingleBoardMode()) return [];
    if(!_bbCurrentTopicIsRoot || !_bbCurrentTopicHeaderId) return [];
    var sb=T().sb;
    var maxDepth=_bbMasterRollupDepth();
    var frontier=[_bbCurrentTopicHeaderId], seen={}, descendantIds=[];
    seen[_bbCurrentTopicHeaderId]=true;
    for(var depth=0; depth<maxDepth && frontier.length; depth++){
      var next=[];
      try{
        var res=await sb.from('ideas').select('id,cluster_id,text_content,subject,storyboard_kind,source_project_id').in('cluster_id',frontier).eq('content_type','header');
        if(!res.error){
          (res.data||[]).forEach(function(row){
            if(seen[row.id] || BB_RESERVED_HEADER_NAMES[IDBand.rowName(row)] || (window.T2TPlan && T2TPlan.isContainer(row))) return;
            seen[row.id]=true; next.push(row.id); descendantIds.push(row.id);
          });
        }
      }catch(e){ break; }
      frontier=next;
    }
    if(!descendantIds.length) return [];
    var rollupBoards=_bbBoards.filter(function(b){ return b.storyboard_project_id && descendantIds.indexOf(b.storyboard_project_id)!==-1; });
    if(!rollupBoards.length) return [];
    var out=[];
    for(var i=0;i<rollupBoards.length;i++){
      var rb=rollupBoards[i];
      try{
        var cRes=await sb.from('briefing_cards').select('*').eq('board_id',rb.id).eq('archived',false).is('trashed_at',null);
        if(!cRes.error && cRes.data){
          out=out.concat(cRes.data.map(function(row){
            var c=_bbRowToCard(row);
            // Reuses the same dashed-border "foreign card" badge/eyebrow
            // handling _bbLoadForeignCardsForPersonalBoard and
            // _bbLoadSharedInCardsForProjectBoard already built (a card
            // that visibly lives elsewhere but is allowed to show here) --
            // Master's rollup is the same situation, just gathered by
            // walking descendant layers instead of an explicit share.
            // Moving a rolled-up card between columns still writes
            // through to its own board (board_id never changes here),
            // same as any other foreign card.
            c._foreign=true;
            c._homeBoardId=rb.id;
            c._homeBoardName=rb.name||'(untitled)';
            return c;
          }));
        }
      }catch(e){}
    }
    return out;
  }
  var _bbRtForeignTimer = null, _bbRtSharedInTimer = null;
  function _bbRtRefreshForeign(){
    if (_bbRtForeignTimer) clearTimeout(_bbRtForeignTimer);
    _bbRtForeignTimer = setTimeout(function(){
      _bbRtForeignTimer = null;
      var board=_bbBoards.filter(function(b){ return b.id===_bbCurrentBoardId; })[0];
      if(!board) return;
      _bbLoadForeignCardsForPersonalBoard(board).then(_bbRtSafeRender);
    }, 300);
  }
  function _bbRtRefreshSharedIn(){
    if (_bbRtSharedInTimer) clearTimeout(_bbRtSharedInTimer);
    _bbRtSharedInTimer = setTimeout(function(){
      _bbRtSharedInTimer = null;
      var board=_bbBoards.filter(function(b){ return b.id===_bbCurrentBoardId; })[0];
      if(!board) return;
      _bbLoadSharedInCardsForProjectBoard(board).then(_bbRtSafeRender);
    }, 300);
  }

  // Cross-file jump, Sept 5 2026 -- the mirror image of
  // idea-storyboard-9710.js's own window.T2TStoryboard.jumpToProjectKind
  // (Aug 30 2026), which already lets Briefing Board's board-kind
  // dropdown land on a specific project's Idea or Plan board. That
  // direction existed; IDEA -> BRIEFING BOARD never carried the current
  // position along, it just nav()'d here and left whatever board was
  // already open in place. This closes the loop: idea-storyboard-9710.js
  // calls this with the traveler's exact current TOPIC (any depth -- see
  // T2TShared.currentTopicId) right before choosing BRIEFING BOARD from
  // that same dropdown, and TOPIC's own descend dropdown here
  // (_bbRenderTopicField) calls it again every time a child layer is
  // chosen -- same function either way, since "jump to a project" and
  // "descend into a layer" are the same move once TOPIC and PROJECT both
  // just mean "some Header in the tree."
  window.T2TBriefingBoard = {
    currentTopicId: function(){ return _bbCurrentTopicHeaderId; },
    jumpToTopic: async function(headerId){
      if(!headerId) return false;
      if (window.T2T && window.T2T.showTravelSpinner) window.T2T.showTravelSpinner();
      // Briefing Board hasn't booted yet this session (first visit) --
      // _bbInitBoardsAndData hasn't run, so _bbBoards/
      // _bbResolveOrCreateBoardForHeader aren't safe to touch yet. Same
      // "set a flag, then nav" shape as the Idea Storyboard's own
      // card-level deep-links; the flag is read at the top of
      // _bbInitBoardsAndData, above.
      if(!_bbInitStarted){
        try{ sessionStorage.setItem('fg_open_board_for_topic_id', headerId); }catch(e){}
        if(window.T2T && window.T2T.nav) window.T2T.nav('s-briefing-board');
        return true;
      }
      try{
        var board=await _bbResolveOrCreateBoardForHeader(headerId);
        if(!board) return false;
        if(window.T2T && window.T2T.nav) window.T2T.nav('s-briefing-board');
        await _bbSwitchToBoard(board.id);
        return true;
      }catch(e){ return false; }
    }
  };
