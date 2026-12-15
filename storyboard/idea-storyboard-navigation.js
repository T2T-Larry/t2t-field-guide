/* ============================================================
   idea-storyboard-navigation.js -- T2T Field Guide - IDEA STORYBOARD (9710)
   BOARD + PROJECT SWITCHING. Everything about which project/board is on screen: the board-kind/parent/topic dropdowns, creating or duplicating Plan boards, the project hub and switcher, share management, renaming/deleting a project, and board background/title pickers.

   Split out of idea-storyboard-9710.js Sept 12, 2026 -- the file had
   grown to 11,463 lines (Code Growth Watch flags a split well before
   that; idea-storyboard-9710.js itself was already the product of an
   earlier split of sea-of-ideas.js back on July 17, 2026). Behavior
   is UNCHANGED -- this is a structural split, not a rebuild.

   All ten pieces share one global scope on the page (same pattern
   used for the briefing-board.js split on Sept 9, 2026) -- there's
   no per-file wrapper and no namespace object, so every
   function/variable here is reachable by its plain name from any of
   the other nine files. Load order does not matter for anything
   except idea-storyboard-9710.js itself, which must load LAST among
   this family.

   Sibling files: idea-storyboard-screens.js, idea-storyboard-shared.js, idea-storyboard-signal-flags.js,
   idea-storyboard-people.js, idea-storyboard-cluster.js, idea-storyboard-navigation.js,
   idea-storyboard-tiles.js, idea-storyboard-header.js, idea-storyboard-card-detail.js,
   idea-storyboard-9710.js (boot -- loads last)
   ============================================================ */

  // Nov 24 2026 (Larry): the board color palette and picker now live in controls/board-color-selector.js (BOARD COLOR SELECTOR). One place, one code.
  // Sept 15 2026, Larry (Master BB session with Bill): "Board color
  // should be different for each type of board. Now a color change
  // changes all boards to the same color." This used to be one shared
  // localStorage key -- every Idea/Plan Storyboard in the browser read
  // and painted the exact same value, so picking a color on one project
  // silently repainted every other project too (the July 18 2026 note
  // below on 9711 SESSION even records that a real per-Topic
  // Supabase-stored color existed before that simplification).
  //
  // First pass at this fix (same session) keyed it off the individual
  // project's own root row instead -- too narrow, and it referenced a
  // column (ideas.board_bg_color) that was never actually migrated in,
  // which broke this screen's main board fetch outright. Larry's
  // follow-up made the real unit clear: board_type (Personal/Client/...,
  // see IB_BOARD_TYPES below) -- a traveler's three Client boards should
  // look alike as a set, distinct from their Personal set. Now reads
  // T2TData's shared board_type_color store (surface 'idea_bg'),
  // keyed by _sboardActiveBoardType() -- loaded once per tab (see the
  // Promise.all in idea-storyboard-screens.js) and read synchronously
  // here afterward, same latency-hiding shape as the hidden-Types cache
  // just below in this file.
  // Sept 20 2026, Larry (Master BB do-m card, with the full list of
  // wanted board-variety defaults in the notes: Idea=blue sky,
  // Task=cream, Plan=light brown, Share=yellow, Journey=light green,
  // Dare=pink, Cast=light orange). That list is a different axis than
  // the board_type_color store above -- board_type there is the
  // ownership category (Personal/Client/Departmental/...), not which
  // BOARD VARIETY this is, and there's no existing per-variety color
  // mechanism to hang Share/Journey/Dare/Cast off yet (those aren't
  // board_type_color surfaces, and Journey/Dare are whole separate
  // pages, not a board kind this picker touches at all -- that's real
  // new design, not a color swap, and shouldn't be guessed at blind).
  // What IS a real, already-distinguished pair right here: IDEA vs
  // PLAN (_sboardIsPlanBoard, shared global, idea-storyboard-shared.js)
  // -- until now both fell back to the same navy default the moment no
  // custom color was picked. Given a distinct out-of-the-box default
  // for each, matching Larry's list, ahead of any custom pick.
  // Task/Briefing Board already lands close to "cream" via its own
  // default theme ('gold', bg #FDF6E8 -- briefing-board-ops.js THEMES).
  // Share/Journey/Dare/Cast intentionally left alone -- see the do-m
  // card's notes for what's still open there.
  function _sboardDefaultBoardBg(){
    // Oct 14 2026: STORY board = yellow, from the same Sept 20 list (Share=yellow). Decided from the same flag set that picks the band label.
    if(_sboardIsShareBoard) return '#e8c547';
    return _sboardIsPlanBoard ? '#c9a876' /* light brown, "down to earth" */ : '#5b9bd5' /* blue sky */;
  }
  function _sboardGetBoardBg(){
    // Nov 24 2026 (Larry: every card is a potential TOPIC with its own Board Color, inherited by its children): the color comes from the topic on screen
    // or its nearest ancestor (controls/board-color-selector.js). '' = nobody chose, so the board's own default look applies.
    return (window.T2TBoardColor && T2TBoardColor.forScreen()) || '';
  }
  // Sept 19 2026, Master BB do-h card: "'What do you want?' ghost keeps
  // showing up when opening the MASTER idea board. There is NO PROJECT
  // called that! This needs to be deleted so it cannot accidentally
  // appear." Root cause: TOPIC's root-level fallback text used to be a
  // traveler-editable "Shape > Root prompt" field (openRootPromptEditor,
  // removed below), stored in localStorage and defaulting to "What do
  // you want?" -- shown right next to PROJECT reading "MASTER", which
  // reads exactly like a real (but bogus) project/topic name, and could
  // persist across sessions once typed since it lived in localStorage.
  // That's the same rendering-artifact ghost Larry already flagged once
  // (Aug 1 2026, see _ideaOpenBoardResume) -- this was the one remaining
  // path that could still produce it. The editor and its localStorage
  // key are removed outright, not just hidden, per "cannot accidentally
  // appear" -- _sboardGetRootPrompt now always returns the same fixed
  // 'MASTER' label PROJECT already shows at this exact state, so any
  // TOPIC/PARENT breadcrumb that falls back to it reads as the real
  // destination name, never a placeholder question.
  function _sboardGetRootPrompt(){
    return window.IDBand ? IDBand.rootLabel() : 'MASTER';
  }
  function _sboardApplyBoardBg(){
    var c=_sboardGetBoardBg();
    var w=document.getElementById('sc-board-wrap');
    var areaEl=document.getElementById('sc-header-area');
    var clusterEl=document.getElementById('s-sea-of-ideas-cluster');
    var swEl=clusterEl?clusterEl.querySelector('.sw'):null;
    // One single color for the header band and the board — no more
    // separate purple (#3a2564) default just on the header, clashing with
    // whatever the board itself was showing. Larry, August 1 2026: "make
    // the header panel part of the storyboard color... drop the purple
    // band." Both default together now; picking a custom Storyboard
    // background recolors both the same way, same as before. Default
    // itself changed Sept 20 2026 -- was one flat navy for every board;
    // now Idea/Plan get their own defaults (_sboardDefaultBoardBg above).
    var bg=c||_sboardDefaultBoardBg();
    if(w) w.style.background=bg;
    var vpEl=document.getElementById('sc-board-viewport');
    if(vpEl) vpEl.style.background=bg;
    if(areaEl) areaEl.style.background=bg;
    if(clusterEl) clusterEl.style.background=c||'';
    if(swEl) swEl.style.background=c||'';
    // 9711 SESSION shares this same whole-screen background as of the
    // family-resemblance pass, July 18, 2026 — one color, either screen's
    // picker updates both. Was its own per-Topic Supabase-stored color
    // before this (see removed _isxLoadTopicColor in session.js).
    var isxBoard=document.getElementById('isx-board');
    var isxArea=document.getElementById('isx-header-area');
    if(isxBoard) isxBoard.style.background=bg;
    if(isxArea) isxArea.style.background=bg;
  }
  // Double-clicking the board background opens the BOARD COLOR SELECTOR for the topic on screen (Nov 24 2026, Larry).
  function openBoardBgPicker(){
    if(_sboardIsReadOnly()) return; // Oct 6 2026: Library view is read-only
    var row=window.T2TBoardColor ? T2TBoardColor.topicRow() : null;
    if(row) T2TBoardColor.open(row);
  }

  function _sboardTopAncestor(h, headersById){
    var cur=h, guard=0;
    while(cur.cluster_id && guard<20){
      var parent=headersById[cur.cluster_id];
      if(!parent) break;
      cur=parent; guard++;
    }
    return cur.id;
  }
  // PROJECT is the fixed root anchor above Parent/Topic — never changes as a
  // traveler drags/drills deeper. Walks the same cluster_id chain
  // _sboardTopAncestor already walks for header rows, but off the full
  // _sboardAllRowsById map so it works for any row (idea or header), not
  // just header rows. Added July 12, 2026.
  // Sept 2, 2026 -- Idea Storyboards: stop climbing at the nearest
  // SELF-SCOPED row (topic_scope_id===its own id) rather than climbing
  // all the way to true root (cluster_id null). Every real project root
  // is already self-scoped (set at creation -- _sboardCreateRootBoard
  // and friends), including every existing one checked against the live
  // database before this change, so this returns exactly what it always
  // did for anything that predates Idea Storyboards. What changes is
  // real projects no longer sit at the database's true top level (they
  // nest under a member's own Idea Storyboards root, which is a
  // container, not itself self-scoped) -- climbing to true root would
  // now overshoot past the actual project and return Idea Storyboards
  // itself for everything, which is what this guards against.
  // Sept 21 2026, Larry: "MASTER should never show as a PROJECT unless
  // TOPIC = PROJECTS." CAST and SHARE (and any other structural header
  // pinned directly under MASTER, like FIELD GUIDE) were never given
  // their own self-scoping the way a real project root is -- their
  // topic_scope_id points at the shared MASTER root, not at themselves
  // -- so the old self-scoped-only stop condition climbed straight
  // past them and didn't stop until it reached MASTER itself, which is
  // exactly the true root and made PROJECT read MASTER for anything
  // nested under one of these headers (CAST showed PROJECT=MASTER
  // instead of PROJECT=SHARE, its real direct parent). Now also stops
  // the moment the climb reaches a row whose own parent (cluster_id) IS
  // the MASTER root -- that row is a direct child of MASTER, so it's
  // the right thing to show as PROJECT whether or not it happens to be
  // self-scoped, same as SHARE being CAST's answer here. Self-scoped
  // real projects (Field Guide, T2T, etc.) are unaffected -- they still
  // stop immediately at their own root, before this check is ever
  // reached.
  function _sboardProjectRowFor(row){
    var cur=row, guard=0;
    while(cur && !(cur.topic_scope_id && String(cur.topic_scope_id)===String(cur.id)) && !T2TPlan.isContainer(cur) && cur.cluster_id && guard<25){   // a plan container is its own project root even when it sits under its Topic
      if(_sboardIdeaStoryboardsRootId && String(cur.cluster_id)===String(_sboardIdeaStoryboardsRootId)) break;
      var parent=_sboardAllRowsById[cur.cluster_id];
      if(!parent) break;
      cur=parent; guard++;
    }
    return cur;
  }

  // Board Type / switching between separate trees, Aug 13 2026 -- Larry:
  // "What do you want?" was never a real project, just placeholder text
  // for the empty state -- every root-level header (cluster_id null) is
  // already its own independent tree in the data (self-scoped: its
  // project_id and topic_scope_id both point at its own id), because a
  // traveler can be mid-flight on several completely separate boards
  // (different projects, companies, clients, or their own personal one).
  // This section gives that already-real structure an actual front
  // door: a Type picker that switches which of your root trees you're
  // looking at, matching Briefing Board's Type exactly, including the
  // same "(+) Add a type..." open-ended pattern. Parent/child (Fractal
  // Casting) is a completely separate, independent thing -- it only
  // ever comes from a HEADER being delegated into its own Topic, at any
  // depth, inside whichever board this is.
  // Expanded Aug 15 2026 to the fuller starter set from the
  // Organization design conversation, matching the Briefing Board's
  // own BB_BOARD_TYPES exactly -- Project dropped from the seeded list
  // (it's its own PROJECT eyebrow now, not a Type), but any root
  // already using 'project' keeps working -- _sboardExtraBoardTypes
  // always re-adds whatever's actually in use, seeded or not.
  var IB_BOARD_TYPES = [
    {value:'organization', label:'Organization'},
    {value:'company', label:'Company'},
    {value:'departmental', label:'Department'},
    {value:'client', label:'Client'},
    {value:'partner', label:'Partner'},
    {value:'supplier', label:'Supplier'},
    {value:'customer', label:'Customer'},
    // Oct 28 2026 (Larry): the DARE board looks at the resources and risks a Vision needs (same entry as the Briefing Board's own list).
    {value:'dare', label:'Dare'},
    {value:'personal', label:'Personal'}
  ];
  // Hidden presets, Aug 15 2026 -- mirrors the Briefing Board's own
  // _bbHiddenTypesCache/org_type_hidden exactly (same table, shared
  // per traveler across both boards).
  var _sboardHiddenTypesCache = [];
  var _sboardHiddenTypesLoaded = false;
  // Reserved/nested names, Aug 13 2026 -- Larry: NEW and Trash are
  // consistent bucket elements every board gets, not boards themselves;
  // Purpose and Idea Session Protocol are real headers that live nested
  // inside a board, not independent boards either. None of the five
  // should ever show up as a Type/Title picker option, no matter whose
  // account they're under -- exact-name match, case-insensitive.
  var IB_RESERVED_ROOT_NAMES = {'new':1,'trash':1,'purpose':1,'idea session protocol':1};
  function _sboardIsRealBoard(r){
    var name=String((r&&IDBand.rowName(r))||'').trim().toLowerCase();
    return !IB_RESERVED_ROOT_NAMES[name];
  }
  var _sboardMyRoots = null;
  var _sboardMyRootsLoadedFor = null;
  // Adoption edges, Aug 16 2026 -- board unification work. Loaded
  // alongside _sboardMyRoots so the Project picker can fold a
  // board's adopted children in, same as the Briefing Board's
  // _bbRelationsCache/_bbChildBoardsOf. Keyed on briefing_boards ids,
  // not ideas ids -- see ideas.briefing_board_id.
  var _sboardRelationsCache = [];
  // Empty-Type browsing, Aug 16 2026 -- mirrors the Briefing
  // Board's _bbPendingTypeOverride exactly. Set when a Type with
  // zero roots is picked, so Type/Org Name/Project can all still
  // show as dropdowns instead of an immediate prompt(). Reset the
  // moment a real root opens (_sboardSwitchToRootBoard).
  var _sboardPendingTypeOverride = null;

  async function _sboardLoadMyRoots(force){
    var _sb=T().sb; if(!_sb){ _sboardMyRoots=_sboardMyRoots||[]; return _sboardMyRoots; }
    var user=(await _sb.auth.getUser()).data.user;
    // Sept 13 2026 fix (Larry: whole site frozen solid for any signed-out
    // visitor) -- this used to just RETURN _sboardMyRoots||[] here without
    // ever ASSIGNING it, so the module-level _sboardMyRoots stayed
    // undefined forever whenever there was no signed-in user yet.
    // _sboardRenderTypePicker() (below) treats "still undefined" as "go
    // fetch it," so it kept calling straight back into this function on
    // every resolution -- an unbroken .then()-to-.then() recursion with
    // no real async gap once backpack.js's same-day getUser() cache made
    // this resolve instantly instead of over a real network round trip.
    // That's a runaway microtask loop: it never yields to the browser's
    // event loop, so nothing else -- not a repaint, not another script,
    // not even a totally unrelated click -- ever got a turn. Assigning
    // the empty array here (same pattern the catch block below already
    // uses) makes "signed out" a stable, final answer instead of "keep
    // asking," which is what actually stops the recursion.
    if(!user){ _sboardMyRoots=_sboardMyRoots||[]; return _sboardMyRoots; }
    if(!force && _sboardMyRoots && _sboardMyRootsLoadedFor===user.id) return _sboardMyRoots;
    try{
      // Sept 2, 2026 -- consolidation: this used to run its own copy of
      // the "what are my top-level projects" query, independent of
      // topLevelBoards() in header-data.js. A comment left here on Aug
      // 26 documents exactly the risk of that: a fix (excluding PLAN
      // boards from the picker) landed in topLevelBoards() and was
      // missed here, so a project that had been through PLAN briefly
      // showed up twice. Now there's one query, not two, so a fix in one
      // place reaches every picker that reads project lists -- content_
      // type='header' (Aug 13 fix) and the PLAN exclusion (Aug 26 fix)
      // both already live inside topLevelBoards() and are inherited for
      // free. This picker stays owner-only (unlike PROJECT's popup,
      // which also shows projects shared with the traveler) by filtering
      // to rows this user actually owns.
      var all=await T2TData.topLevelBoards();
      var res={data:all.filter(function(r){ return r.user_id===user.id; })};
      _sboardMyRoots=(res.data||[]).filter(_sboardIsRealBoard).filter(function(r){ return (r.storyboard_kind||'IDEA')==='IDEA'; }).map(function(r){ return {id:r.id, text_content:r.text_content, board_type:r.board_type||'personal', org_name:r.org_name||'', created_at:r.created_at, briefing_board_id:r.briefing_board_id||null}; });
      _sboardMyRootsLoadedFor=user.id;
      // Aug 16 2026 -- same source of truth the Briefing Board reads
      // (board_relations, RLS-scoped to boards this traveler owns),
      // so an adoption made on one screen shows on both.
      try{
        var relRes=await _sb.from('board_relations').select('*').eq('status','approved');
        _sboardRelationsCache=relRes.error?[]:(relRes.data||[]);
      }catch(e){ _sboardRelationsCache=[]; console.warn('Idea Board: could not load board relations', e); }
    }catch(e){ console.warn('Idea Board: could not load your boards', e); _sboardMyRoots=_sboardMyRoots||[]; }
    return _sboardMyRoots;
  }

  function _sboardExtraBoardTypes(roots){
    var fixed={}; IB_BOARD_TYPES.forEach(function(t){ fixed[t.value]=true; });
    var seen={}, extra=[];
    (roots||[]).forEach(function(r){
      var v=r.board_type||'personal';
      if(!fixed[v] && !seen[v]){ seen[v]=true; extra.push(v); }
    });
    return extra;
  }

  function _sboardTypeLabel(value){
    var hit=IB_BOARD_TYPES.filter(function(t){ return t.value===value; })[0];
    if(hit) return hit.label;
    return String(value||'').replace(/(^|[_\s]+)([a-z])/g, function(m,p1,p2){ return (p1?' ':'')+p2.toUpperCase(); }).trim();
  }

  async function _sboardEnsureHiddenTypesLoaded(){
    if(_sboardHiddenTypesLoaded) return;
    _sboardHiddenTypesLoaded=true;
    var _sb=T().sb; if(!_sb) return;
    try{
      var user=(await _sb.auth.getUser()).data.user; if(!user) return;
      var res=await _sb.from('org_type_hidden').select('value').eq('user_id',user.id);
      if(res.error) throw res.error;
      _sboardHiddenTypesCache=(res.data||[]).map(function(r){ return r.value; });
    }catch(e){ console.error('Idea Board: could not load hidden Types', e); }
  }
  // Fixed Types minus whatever's hidden -- a value still in use by one
  // of the traveler's own root boards always shows regardless (see
  // Briefing Board's own _bbVisibleFixedTypes for the same rule).
  function _sboardVisibleFixedTypes(roots){
    var hidden={}; (_sboardHiddenTypesCache||[]).forEach(function(v){ hidden[v]=true; });
    var inUse={}; (roots||[]).forEach(function(r){ inUse[(r.board_type||'personal')]=true; });
    return IB_BOARD_TYPES.filter(function(t){ return !hidden[t.value] || inUse[t.value]; });
  }
  async function _sboardHideType(value){
    var _sb=T().sb;
    var user=(await _sb.auth.getUser()).data.user; if(!user || !value) return;
    if(_sboardHiddenTypesCache.indexOf(value)===-1) _sboardHiddenTypesCache.push(value);
    try{
      var ins=await _sb.from('org_type_hidden').upsert({user_id:user.id, value:value});
      if(ins.error) console.error('Idea Board: could not hide Type', ins.error);
    }catch(e){ console.error('Idea Board: could not hide Type', e); }
    _sboardRenderTypePicker();
    _sboardRenderOrgName();
  }

  // Switches straight to a different root tree -- same shape as
  // _sboardDrillInto/_sboardGoUpOneLevel below, just targeting a root id
  // directly instead of climbing from the current position. Persists via
  // the root's own id (a root is always its own project_id per the
  // self-scoping pattern above), not _sboardPersistLastTopic's row
  // lookup, since a freshly created or just-loaded root may not be warm
  // in _sboardAllRowsById yet.
  function _sboardSwitchToRootBoard(rootId){
    _sboardPendingTypeOverride=null;
    T2TShared.currentTopicId=rootId;
    T2TShared.filter=rootId;
    try{
      if(window.T2TData && window.T2TData.setLastInputTopic) window.T2TData.setLastInputTopic(rootId, rootId);
      if(window.T2TMedia && window.T2TMedia.rememberProject) window.T2TMedia.rememberProject(rootId);
    }catch(e){}
    _sboardSpinWhile(renderSeaBoard());
  }

  // Aug 30 2026 fix -- Larry: "when I changed to Company on the PLAN
  // board, the entire board changed to IDEA." Type and Title both pick
  // their target from _sboardMyRoots, which only ever holds IDEA-kind
  // roots (Plan boards are deliberately left out of that list -- see
  // the Aug 26 comment inside _sboardLoadMyRoots above), so jumping
  // straight to the matched root via _sboardSwitchToRootBoard always
  // landed on that project's IDEA board, even when you started on a
  // Plan board and only meant to browse to a different project. This
  // wrapper checks _sboardIsPlanBoard first: off a Plan board it
  // behaves exactly as before, but from a Plan board it routes the
  // jump to the matched project's own Plan board when one already
  // exists, or offers the same Duplicate/Start Blank choice used by
  // the IDEA/PLAN dropdown when it doesn't -- so switching Type or
  // Title never silently drops you back into IDEA.
  async function _sboardSwitchToRootBoardPreservingKind(rootId){
    if(!_sboardIsPlanBoard){ _sboardSwitchToRootBoard(rootId); return; }
    _sboardPendingTypeOverride=null;
    var _sb=T().sb;
    try{
      var existing=await _sb.from('ideas').select('id').eq('content_type','header')
        .eq('storyboard_kind','PLAN').eq('source_project_id', rootId).limit(1);
      if(existing.error) throw existing.error;
      if(existing.data && existing.data.length){
        var freshPlan=await _sb.from('ideas').select('*').eq('id', existing.data[0].id).maybeSingle();
        if(freshPlan.error) throw freshPlan.error;
        if(freshPlan.data){ _sboardDrillInto(freshPlan.data); return; }
      }
      var freshIdea=_sboardAllRowsById[rootId];
      if(!freshIdea){
        var ir=await _sb.from('ideas').select('*').eq('id', rootId).maybeSingle();
        if(ir.error) throw ir.error;
        freshIdea=ir.data;
      }
      if(!freshIdea){ _sboardShowToast('Could not open that topic.'); return; }
      // Oct 12 2026 (Larry: "Selecting a TOPIC should filter the view to that topic and board type"): every topic has a PLAN view. A topic
      // with no Plan board yet gets a blank one made silently -- it is only the container; the plans themselves are the filtered view.
      var madePlan=await _sboardCreateBlankPlanBoard(freshIdea);
      _sboardAllRowsById[madePlan.id]=madePlan;
      _sboardDrillInto(madePlan);
    }catch(err){
      _sboardShowToast('Could not open that Plan board — '+(err&&err.message?err.message:'try again'));
    }
  }

  async function _sboardCreateRootBoard(name, boardType){
    var _sb=T().sb;
    var user=(await _sb.auth.getUser()).data.user;
    if(!user){
      window.alert('Could not add a board: your sign-in session appears to have expired. Please refresh the page and sign in again, then try adding the board.');
      return null;
    }
    try{
      // Sept 2, 2026 -- Idea Storyboards: a new project lands as a child
      // of this member's own Idea Storyboards root, not at the database's
      // true top level -- ensureIdeaStoryboardsRoot creates that root
      // (self-healing, one-time) the first time any member needs it.
      var ideaStoryboardsRootId=await T2TData.ensureIdeaStoryboardsRoot();
      var ins=await window.T2TData.insertHeaderRow(name, ideaStoryboardsRootId||null, {client:_sb, userId:user.id, color:(T().getDefaultHeaderColor?T().getDefaultHeaderColor():null), fields:{board_type:boardType||'personal'}});
      if(ins.error || !ins.data){
        console.error('Idea Board: could not create board', ins.error);
        window.alert('Could not add the board "'+name+'". Error: '+(ins.error&&ins.error.message?ins.error.message:'unknown error')+'. Nothing was saved -- please try again or refresh the page.');
        return null;
      }
      // Self-scoping, matching every existing root: a root's own
      // project_id and topic_scope_id both point at its own id.
      await _sb.from('ideas').update({project_id:ins.data.id, topic_scope_id:ins.data.id}).eq('id',ins.data.id);
      // Sept 8 2026 -- one-board model: a traveler who's been through the
      // Session 275 merge has exactly one true Briefing Board, and it
      // must never grow a second, un-retired one just because a new
      // project got added here. Larry: "Adding a new project should
      // automatically add a HEADER to the PROJECTS idea board" -- a
      // Header only. The mirror insert below (Aug 16 2026, pre-single-
      // board) is skipped entirely for a single-board traveler; this is
      // also the confirmed root cause of the stray duplicate "Wish Tank"
      // Header found live on Sept 8 (created the same second as this
      // traveler's own PROJECTS root, with zero cards behind it --
      // repaired directly in the data, this stops it happening again).
      // Multi-board travelers (Rachel/Kelly Arnold/LifeWave, still on
      // the old per-project-board world) keep the mirror exactly as
      // before.
      if(!(window.T2TData && T2TData.isSingleBoardMode && T2TData.isSingleBoardMode())){
      // Aug 16 2026 -- mirror onto the Briefing Board the moment a board
      // is created here too, linked by briefing_board_id, so ownership/
      // PROJECT/adoption always resolve from one shared record no
      // matter which screen created the board. Best-effort, matching
      // the Briefing Board's own mirror in _bbCreateBoard.
      // Sept 5 2026 -- now also toasts on failure instead of only logging
      // a console warning, matching the Briefing Board's own mirror fix
      // today. This best-effort mirror can still fail (the boardType
      // fallback above should prevent the specific not-null gap that
      // caused it for three real projects, but nothing here guarantees
      // no other failure mode exists) -- when it does, Larry should see
      // it happened rather than getting a project with no Briefing Board
      // and no sign anything went wrong.
      try{
        // Sept 6 2026 -- fixed: this insert set the mirror board's name
        // and type but never wrote storyboard_project_id back onto it,
        // so PROJECT's own picker (_bbRenderBoardPicker in
        // briefing-board.js, which treats any board with no
        // storyboard_project_id as a separate "personal board" choice)
        // had no way to know this board already belonged to the project
        // it was just mirrored from -- it showed up as a second,
        // identically-named entry alongside the real project every
        // time. Found live on "Mouse Criteria" (two boards, same name,
        // both storyboard_project_id null) -- data repaired directly;
        // this stops it happening to the next new project.
        var bbIns=await _sb.from('briefing_boards').insert({user_id:user.id, board_type:boardType||'personal', name:name, storyboard_project_id:ins.data.id}).select().single();
        if(!bbIns.error && bbIns.data){
          await _sb.from('ideas').update({briefing_board_id:bbIns.data.id}).eq('id',ins.data.id);
        } else {
          console.warn('Idea Board: could not mirror new board onto the Briefing Board', bbIns.error);
          _sboardShowToast('Topic saved, but its Briefing Board could not be created -- tell Claude so it can add one.');
        }
      }catch(e){ console.warn('Idea Board: could not mirror new board onto the Briefing Board', e); _sboardShowToast('Topic saved, but its Briefing Board could not be created -- tell Claude so it can add one.'); }
      }
      await _sboardLoadMyRoots(true);
      return ins.data.id;
    }catch(e){
      console.error('Idea Board: could not create board', e);
      window.alert('Could not add the board "'+name+'". Error: '+(e&&e.message?e.message:String(e))+'. Nothing was saved -- please try again or refresh the page.');
      return null;
    }
  }

  // Aug 13 2026, Larry: TYPE reverting to Personal after picking Project
  // was this function reading the <select>'s own DOM value right after
  // that same select's innerHTML got rebuilt (which resets a <select> to
  // its first option before the real value gets reapplied) -- a stale
  // read racing its own render, not a real conflict with the old PROJECT
  // field. Fixed by deriving straight from the real current board's own
  // board_type (same approach Briefing Board's _bbActiveBoardType/
  // _bbRenderTypePicker already used correctly), no DOM value in the loop.
  // Org context, Aug 16 2026 -- mirrors the Briefing Board's
  // _bbOrgContextBoard exactly (same bug, same fix, same day): a
  // project's own Type/org_name were never really its own, they
  // belong to whichever board it's an adopted project OF. Returns the
  // root itself if it has no approved parent; otherwise the parent's
  // own root row, resolved through briefing_board_id since that's
  // what board_relations actually links on, not the ideas id.
  // Aug 30 2026 fix -- Larry: "now I switched from personal to company
  // and it stayed on personal." rootId can be a PLAN board's own id,
  // which never appears in _sboardMyRoots (Plan boards are deliberately
  // excluded from that IDEA-only list -- see the Aug 26 comment inside
  // _sboardLoadMyRoots above). Type, Title and Org Name are one shared
  // identity per project, IDEA and PLAN alike (Design Notes), so when
  // the row itself isn't in the list, fall back to its
  // source_project_id and look THAT up instead of silently returning
  // null -- otherwise every picker reading off this function quietly
  // defaults to Personal (or whichever root happened to load first)
  // the instant you're standing on a Plan board, even though the Plan
  // board's own row already carries the real board_type/org_name
  // directly. Split out of _sboardOrgContextRoot (below) the same day
  // -- that function's extra climb to the organizational PARENT is
  // right for gathering a family list, but wrong for "what board is
  // actually on screen" -- see that function's own comment.
  function _sboardSelfRoot(rootId){
    var roots=_sboardMyRoots||[];
    var root=roots.filter(function(r){ return String(r.id)===String(rootId); })[0];
    if(!root){
      var planRow=_sboardAllRowsById[rootId];
      if(planRow && (planRow.storyboard_kind==='PLAN' || planRow.storyboard_kind==='SHARE') && planRow.source_project_id){
        root=roots.filter(function(r){ return String(r.id)===String(planRow.source_project_id); })[0];
      }
    }
    return root||null;
  }

  function _sboardOrgContextRoot(rootId){
    var root=_sboardSelfRoot(rootId);
    if(!root) return null;
    if(!root.briefing_board_id) return root;
    var roots=_sboardMyRoots||[];
    // Aug 30 2026 fix -- Larry: "I changed T2T project to Field Guide
    // project and nothing happened." This function climbs from a board
    // to its organizational PARENT (Field Guide -> T2T, say), which is
    // exactly what _sboardRenderTitlePicker needs to gather the whole
    // adopted family into one list (its original Aug 16 purpose -- see
    // that function). But every OTHER caller was using this same climb
    // to decide what Type/Title/Org Name should show as the CURRENT
    // value -- so opening an adopted child's Plan board (which is what
    // today's earlier fix made reachable for the first time) displayed
    // its parent's name/type instead of its own, and clicking the
    // child you were already standing on looked like a dead click.
    // Callers that want "what's actually on screen" now call
    // _sboardSelfRoot directly instead; this function is reserved for
    // the one caller that genuinely wants the parent.
    var parentRel=_sboardRelationsCache.filter(function(r){ return r.child_board_id===root.briefing_board_id; })[0];
    if(!parentRel) return root;
    var parentRoot=roots.filter(function(r){ return r.briefing_board_id===parentRel.parent_board_id; })[0];
    return parentRoot || root;
  }

  function _sboardActiveBoardType(){
    if(_sboardPendingTypeOverride) return _sboardPendingTypeOverride;
    var curRoot=_sboardCurrentRootRow();
    // Aug 30 2026 fix -- self, not the organizational parent (see
    // _sboardOrgContextRoot's own comment): Type has to describe the
    // board actually on screen, or an adopted child whose Type differs
    // from its parent's would show the wrong one.
    var match=curRoot?_sboardSelfRoot(curRoot.id):null;
    return (match && match.board_type) || 'personal';
  }

  // Root of whatever's currently on screen -- climbs cluster_id from the
  // live in-memory map when warm, falls back to T2TData.ancestorChain
  // (already used elsewhere in this file for the same cold-cache case)
  // so this works right after a page load/reload too.
  function _sboardCurrentRootRow(){
    if(!T2TShared.currentTopicId) return null;
    var row=_sboardAllRowsById[T2TShared.currentTopicId];
    if(row) return _sboardProjectRowFor(row);
    return null;
  }

  // Custom dropdown, Aug 13 2026 -- Larry: "the (+) should be at the
  // bottom of each dropdown list, not to the side" AND "the + in a
  // dotted line circle just like every other add." A native <select>
  // can only show plain text options -- there's no way to make one row
  // render as a real dashed circle. So Type and Title are no longer
  // native <select> elements: each is a small trigger button that opens
  // a real, CSS-built menu, and that menu's own last row is the literal
  // dashed-circle (+), same shape as the header/subber add tiles.
  // Shared by both Type and Title below; closeAll() also lives here so
  // opening one closes the other, and a page click anywhere closes both.
  var SB_DROPDOWNS=['sc-type-menu','sc-org-name-menu','sc-title-menu','sc-board-kind-menu','sc-parent-menu','sc-topic-child-menu','sc-topic-menu','sc-view-menu','sb-people-menu','bb-people-menu','sb-primary-menu'];
  function _sboardCloseAllDropdowns(exceptMenuId){
    SB_DROPDOWNS.forEach(function(id){
      if(id===exceptMenuId) return;
      var m=document.getElementById(id);
      if(m) m.hidden=true;
    });
  }
  FGPopup.lists(SB_DROPDOWNS, function(){ _sboardCloseAllDropdowns(null); });

  // Board-kind dropdown (IDEA/PLAN/BRIEFING BOARD/SHARE/CAST), Aug 30
  // 2026 -- Larry: one dropdown should reach every board, not just
  // Idea/Plan. BRIEFING BOARD reuses the exact nav call the Screen 0000
  // wheel's own "Briefing Board" tile already uses (screen-zero.js);
  // CAST reuses the same whole-project Cast/team roster popup already
  // reachable from the Utility gear (_sboardOpenTeam) -- Idea/Plan and
  // their linked Briefing Board share one roster (see _tmAddMember), so
  // this opens the same people, not a second list. SHARE stays a stub
  // until that board exists. ORG retired -- wasn't on Larry's list.
  // Deliberately NOT built on _sboardRenderDropdown: that helper always
  // appends a dashed-circle (+) "add" row, which makes sense for a
  // user-editable list (Type, Title, View) but not for this fixed menu
  // -- there's nothing to add here. Wired once at board init since the
  // list never changes; open/close/position logic mirrors
  // _sboardRenderDropdown's trigger.onclick exactly, just without the
  // addRow.
  // Sept 15 2026 -- Larry renamed the STORYBOARD options everywhere on
  // screen: BRIEFING BOARD -> TASKS, CAST -> ROLES. Only the display
  // label changes here -- value stays the original internal name since
  // every handler below (and the row's own storyboard_project_id, the
  // file names, etc.) still keys off it; renaming those too would be a
  // much bigger, purely backstage change with no visible upside.
  // Sept 19 2026 -- Larry: change BRIEFING BOARD's display label back
  // from TASKS to BRIEFING (BB for short). CAST stays ROLES.
  // Sept 23 2026 -- Larry: "change Roles to Cast on storyboard dropdown."
  // ROLES -> CAST, matching the locked name for the one list of people.
  // Sept 26 2026 -- Larry: rename the board-kind labels -- IDEAS -> BLUE
  // SKY, PLAN -> PATHFINDER, SHARE -> STORYBOARD (freed up by PROJECT/
  // STORYBOARD's own eyebrow rename to TOPIC/BOARD the same session).
  // value stays the internal name every handler below keys off; only
  // label (the displayed word) changes. Kept in sync with briefing-
  // board-master-nav.js's own copy of this list.
  // Sept 27 2026 -- Larry: 'STORY BOARD' (two words, spelled out) names
  // the new story-development concept (Audience/Creative Intent/Drafts/
  // CASE, not yet built); lowercase 'storyboard' stays the existing
  // generic idea-column/cluster mechanism, unchanged. 'STORY' is the
  // short dropdown label for the new concept.
  // Sept 29 2026 -- the list itself now lives in id-band.js
  // (IDBand.BOARD_KINDS) so every board's Board Type dropdown reads one
  // source instead of hand-kept copies. Larry: SEA OF IDEAS belongs above
  // BLUE SKY (the content-maturity pipeline reads WISH TANK / Sea of Ideas
  // -> BLUE SKY -> STORY).
  // Sept 29 2026 -- Larry: "a snippet of common code for all boards."
  // TOPIC pyramid, Board Type list, RETURN and the row layout now all run
  // from ONE shared routine (id-band-controls.js, IDBand.mountControls).
  // This board only hands it its own facts below: where TOPIC comes from,
  // how to move to another Topic, and the two choices (BLUE SKY <-> PATHFINDER)
  // that are this board's own flow. Every other Board Type choice (SEA OF
  // IDEAS, BRIEFING, CAST, STORY) uses the shared default.
  var _sboardIdBand=null;
  function _sboardMountIdBand(){
    if(_sboardIdBand || !window.IDBand || !window.IDBand.mountControls) return;
    _sboardIdBand=window.IDBand.mountControls({
      screenId:'s-sea-of-ideas-cluster',
      kind:function(){ return _sboardBoardKindNow(); },
      setTriggerLabel:true,
      rowClass:'sc-cdrop-row',
      fitBaseSize:36,
      container:'sc-header-area',
      actions:'#s-sea-of-ideas-cluster .sc-hdr-side',
      ids:{idn:'sc-idn', idnOrg:'sc-idn-org', name:'sc-traveler-name',
           topicWrap:'sc-topic-wrap', topicTrigger:'sc-topic-box', topicMenu:'sc-topic-menu',
           kindWrap:'sc-boardkind-wrap', kindTrigger:'sc-board-kind-trigger', kindMenu:'sc-board-kind-menu',
           kindCaret:'sc-board-kind-caret', ret:'sc-return'},
      hideOrg:function(){ return _sboardIsAtMasterRoot; },
      topicId:function(){
        var castRow=_sboardCurrentProjectRow();
        var id=T2TShared.currentTopicId || (castRow ? castRow.id : null);
        // On a Plan board the TOPIC is the topic the plan serves (its place
        // in the one tree), not the plan's own parentless root.
        var row=id ? _sboardAllRowsById[id] : null;
        var planSrc=_sboardPlanSourceFor(row) || _sboardShareSourceFor(row);   // a STORY board's TOPIC is the Topic it serves too (Oct 14 2026)
        if(planSrc) return planSrc.id;
        return id;
      },
      getTopic:function(){
        var curId=T2TShared.currentTopicId;
        if(!curId) return null;                       // root prompt -- nothing to show
        var curRow=_sboardAllRowsById[curId];
        if(!curRow) return null;
        // Oct 11 2026 -- Larry: "The cascade one tree is built on the BLUE
        // SKY topics for every member. That is the one tree which is always
        // displayed in the TOPIC side of the ID BAND!" A Plan board is its
        // own parentless root (storyboard_kind 'PLAN', pointing back at its
        // topic through source_project_id), so climbing its own cluster_id
        // found no ancestors and a Plan board could never move up to
        // MASTER. On a Plan board TOPIC now reads the SOURCE topic's place
        // in the one tree instead, same as every other board.
        var srcRow=_sboardPlanSourceFor(curRow) || _sboardShareSourceFor(curRow);
        if(srcRow){
          return {ancestors:_sboardPyramidAncestors(srcRow.id),
                  current:{id:srcRow.id, name:IDBand.rowName(srcRow)||'(untitled)', priority:srcRow.priority||''}};
        }
        return {ancestors:_sboardPyramidAncestors(curId),
                current:{id:curRow.id, name:IDBand.rowName(curRow)||'(untitled)', priority:curRow.priority||''}};
      },
      getChildren:function(id){ return Promise.resolve(_sboardPyramidChildren(id)); },
      // Picking a topic from a Plan board stays on the PLAN kind: opens that
      // topic's Plan board, or offers Duplicate / Start Blank when it has none.
      goToTopic:function(id){
        if(_sboardIsPlanBoard){ _sboardSwitchToRootBoardPreservingKind(id); return; }
        if(_sboardIsShareBoard){ _sboardOpenOrCreateStoryBoard(_sboardAllRowsById[id]); return; }   // stays on STORY, same as PLAN stays on PLAN
        if(_sboardAllRowsById[id]) _sboardDrillInto(_sboardAllRowsById[id]);
      },
      onTopicAdded:function(row){ _sboardAllRowsById[row.id]=row; },   // so the new topic shows in the list at once
      closeOthers:_sboardCloseAllDropdowns,
      toast:_sboardShowToast,
      // The two choices that are this board's own flow: switching between
      // the Blue Sky board and its one-time Pathfinder copy.
      onPick:function(k){
        // RETURN goes back to the board you were on: a Blue Sky board unless you came from STORY (for PLAN) or from PLAN (for STORY).
        // The topic recorded is the one the board serves, never a Plan or STORY container's own id.
        if(k.value==='PLAN'){ var _servedP=_sboardServedTopicRow(); IDBand.recordReturn(_sboardIsShareBoard?'SHARE':'IDEA', _servedP?_servedP.id:T2TShared.currentTopicId); _sboardOpenOrCreatePlanBoard(); return true; }
        if(k.value==='SHARE'){ var _servedS=_sboardServedTopicRow(); IDBand.recordReturn(_sboardIsPlanBoard?'PLAN':'IDEA', _servedS?_servedS.id:T2TShared.currentTopicId); _sboardOpenOrCreateStoryBoard(); return true; }
        if(k.value==='IDEA'){ _sboardReturnToIdeaBoard(); return true; }
        return false;
      }
    });
    _sboardSyncBoardKindChrome();
  }

  // Keeps the IDEA/PLAN/SHARE/ORG trigger text and the menu's checkmark
  // honest about which board is actually on screen -- Aug 26 2026. Called
  // once at wire-time and again on every render (see the isAtProjectRoot
  // block below), since which project (and which of its kinds) is current
  // can change without this dropdown ever being touched (drilling in/out,
  // PROJECT switcher, a TOC link...).
  function _sboardSyncBoardKindChrome(){
    var trigger=document.getElementById('sc-board-kind-trigger'), menu=document.getElementById('sc-board-kind-menu');
    var kindNow=_sboardBoardKindNow();
    // Sept 6 2026, Larry: "change IDEA to IDEAS" -- kindNow stays 'IDEA'
    // internally (matches storyboard_kind and every k.value comparison
    // above), only the displayed word changes. Sept 26 2026 -- IDEAS ->
    // BLUE SKY, PLAN -> PATHFINDER (kept in sync with _sboardBoardKinds).
    // Oct 2 2026 -- Board Type trial: the dropdown offers IDEA - TASK - NOTES,
    // but the band keeps the board's own name (BLUE SKY, PATHFINDER); the
    // checkmark sits on the type that board belongs to (IDBand.kindEntryFor).
    var kindEntry=window.IDBand && IDBand.kindEntryFor ? IDBand.kindEntryFor(kindNow) : null;
    if(trigger) trigger.textContent=(window.IDBand && IDBand.boardName) ? IDBand.boardName(kindNow) : kindNow;
    if(menu){
      Array.prototype.forEach.call(menu.querySelectorAll('.sc-cdrop-row[data-kind]'), function(row){
        row.classList.toggle('active', !!kindEntry && row.getAttribute('data-kind')===kindEntry.value);
      });
    }
    // Dec 13 2026: the STORY board shows its story, with its headers small below (story-board-view.js).
    if(window.FGStoryBoard) FGStoryBoard.sync(_sboardStoryInView());
  }

  // The STORY board on screen ({id, topicId, name}), found by climbing from the row in view; null on any other board.
  function _sboardStoryInView(){
    if(!_sboardIsShareBoard) return null;
    var cur=(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]) || null, guard=0;
    while(cur && guard++<50){
      if(cur.storyboard_kind==='SHARE' && cur.source_project_id){
        var topic=_sboardAllRowsById[cur.source_project_id];
        return { id:cur.id, topicId:cur.source_project_id, name:String((topic && window.IDBand && IDBand.rowName(topic)) || '') };
      }
      cur=cur.cluster_id ? _sboardAllRowsById[cur.cluster_id] : null;
    }
    return null;
  }

  // PROJECT's ▾ arrow, Sept 3 2026 -- Larry: pressing the arrow to the
  // right of Idea Storyboards should show the Headers (other PROJECTS) as
  // choices, in the order they appear under the Idea Storyboards TOPIC,
  // not just act like Parent and drill straight in with no choices. Built
  // the same way as _sboardWireBoardKindDropdown right above (open/close/
  // position mirrors _sboardRenderDropdown's trigger.onclick, no addRow --
  // there's nothing to create here, that's still what double-clicking the
  // label itself opens via openProjectSwitcher) with one real difference:
  // the row list can't be built once at wire-time like board-kind's fixed
  // five options -- projects get renamed, reordered, added and removed
  // all the time -- so this rebuilds sc-title-menu's rows fresh, from
  // whatever's actually cached in _sboardAllRowsById, every time the
  // arrow is pressed, not just once at board init.
  //
  // "In the order they appear under the Idea Storyboards TOPIC" means the
  // exact same list, same order, as childHeadersSorted -- the real
  // on-board tile order (_sboardBySortOrder off each Header's own
  // sort_order) -- would show if you were standing at Idea Storyboards
  // itself right now (see the mergedRow block in renderSeaBoard). Reading
  // it straight off the whole-account cache instead of requiring you to
  // actually be standing there is what makes the arrow useful anywhere in
  // the app, not just from the Idea Storyboards board itself. COLLABORATOR/
  // STAKEHOLDER/NEW/Purpose are real Headers under that same root too,
  // but they're reserved buckets, not "other PROJECTS" -- excluded here as
  // with everywhere else.
  function _sboardProjectHeaderChoices(){
    var rootId=_sboardIdeaStoryboardsRootId;
    if(!rootId) return [];
    var RESERVED={'NEW':1,'New Additions':1,'Parking Lot':1,'COLLABORATOR':1,'STAKEHOLDER':1,'Purpose':1,'Trash':1,'Archived':1};
    // Sept 8 2026, Larry: "Idea Board PROJECT LIST is not alphabetical."
    // This used to sort by _sboardBySortOrder (on-board tile order), which
    // made sense back when the arrow's own comment described the goal as
    // "the order they appear under the Idea Storyboards TOPIC" -- but
    // every other project list on the account (openProjectSwitcher just
    // above, and briefing-board.js's own _bbProjectPickerOptions/
    // _bbProjectPickerOptions comment: "sorted the same alphabetical way
    // that popup already uses") is alphabetical, so this was the one
    // holdout still reading on-board order. Matched to the same
    // case-insensitive localeCompare every other project picker uses.
    return Object.keys(_sboardAllRowsById)
      .map(function(k){ return _sboardAllRowsById[k]; })
      .filter(function(r){ return r && r.content_type==='header' && String(r.cluster_id)===String(rootId) && String(r.id)!==String(rootId) && !RESERVED[IDBand.rowName(r)] && !T2TPlan.isContainer(r); })
      .sort(function(a,b){ return (IDBand.rowName(a)||'').toLowerCase().localeCompare((IDBand.rowName(b)||'').toLowerCase()); });
  }
  function _sboardWireProjectHeaderDropdown(){
    // Sept 19 2026 -- re-pointed at sc-title-trigger (PROJECT's only
    // element now, sc-project-caret is gone): a single click on PROJECT
    // opens this same list, matching STORYBOARD's sc-board-kind-trigger.
    var trigger=document.getElementById('sc-title-trigger'), menu=document.getElementById('sc-title-menu');
    if(!trigger || !menu) return;
    trigger.onclick=function(e){
      e.stopPropagation();
      var willOpen=menu.hidden;
      _sboardCloseAllDropdowns(willOpen?'sc-title-menu':null);
      if(!willOpen){ menu.hidden=true; return; }
      var choices=_sboardProjectHeaderChoices();
      menu.innerHTML='';
      // PROJECTS row restored, Sept 6 2026 -- Larry, later the same day:
      // "What used to be Idea Storyboards is now PROJECTS and should top
      // the projects list." Pinned back above the real projects, same
      // spot the old "Idea Storyboards" row held before it was pulled
      // earlier today -- just renamed and re-added.
      // Sept 7 2026, Larry: relabeled MASTER, matching the PROJECT
      // eyebrow's own root label and the Briefing Board's equivalent
      // pinned dropdown row (see briefing-board.js's own Sept 7 note) --
      // this is the "go to root" link inside PROJECT's dropdown, same
      // word PROJECT itself now reads at rest when standing at root.
      if(_sboardIdeaStoryboardsRootId){
        var pinned=document.createElement('div');
        pinned.className='sc-cdrop-row';
        pinned.style.fontWeight='700';
        pinned.textContent=window.IDBand ? IDBand.rootLabel() : 'MASTER';
        // Ensure-root-then-drill-in, Sept 19 2026 -- carried over from the
        // old direct-click handler this dropdown replaced (see the boot
        // wiring's own note, idea-storyboard-screens.js): this is also
        // what actually RUNS the one-time migration for a member who's
        // never opened MASTER before (no "Idea Storyboards" row yet).
        pinned.addEventListener('click', async function(ev){
          ev.stopPropagation();
          menu.hidden=true;
          var rootId=await T2TData.ensureIdeaStoryboardsRoot();
          if(rootId) _sboardDrillInto({id:rootId});
        });
        menu.appendChild(pinned);
        if(choices.length){
          var sep=document.createElement('div');
          sep.style.cssText='border-top:1px solid rgba(255,255,255,.15);margin:2px 0';
          menu.appendChild(sep);
        }
      }
      if(!choices.length){
        var empty=document.createElement('div');
        empty.className='sc-cdrop-row';
        empty.style.cssText='cursor:default;opacity:.6';
        empty.textContent='No other topics yet.';
        menu.appendChild(empty);
      } else {
        choices.forEach(function(h){
          var row=document.createElement('div');
          row.className='sc-cdrop-row';
          row.textContent=(window.IDBand?IDBand.rowName(h):(h.subject||h.text_content))||'(untitled)';
          row.addEventListener('click', function(ev){
            ev.stopPropagation();
            menu.hidden=true;
            _sboardDrillInto(h);
          });
          menu.appendChild(row);
        });
      }
      // (+) Add a new PROJECT, Sept 19 2026 -- carried over from the old
      // _sboardRenderTitlePicker (retired when this hand-built dropdown
      // replaced it -- see that function's own now-dead code, above),
      // which was built on the shared _sboardRenderDropdown component and
      // got its (+) row for free. This dropdown is hand-built instead
      // (see this function's own opening comment) so it lost that row
      // along the way -- Master BB card, do-h: "Not on Idea board." Same
      // create-then-switch flow as before: prompt for a name, create the
      // root board, jump straight into it.
      var addRow=document.createElement('div');
      addRow.className='sc-cdrop-addrow';
      var addBtn=document.createElement('button');
      addBtn.type='button';
      addBtn.className='sc-dotted-add-btn';
      addBtn.title='Add a board';
      addBtn.textContent='+';
      addBtn.addEventListener('click', async function(ev){
        ev.stopPropagation();
        menu.hidden=true;
        var typeLabel=_sboardTypeLabel(_sboardActiveBoardType());
        var name=window.prompt('Name for the new '+typeLabel+' board:');
        if(!name || !name.trim()) return;
        var newId=await _sboardCreateRootBoard(name.trim(), _sboardActiveBoardType());
        if(newId) _sboardSwitchToRootBoard(newId);
      });
      addRow.appendChild(addBtn);
      menu.appendChild(addRow);
      if(menu.parentElement!==document.body) document.body.appendChild(menu);
      var r=trigger.getBoundingClientRect();
      menu.style.left=r.left+'px';
      menu.style.top=(r.bottom+4)+'px';
      menu.style.minWidth=Math.max(140,r.width)+'px';
      menu.hidden=false;
      var mr=menu.getBoundingClientRect();
      if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8,window.innerWidth-8-mr.width)+'px';
    };
  }

  // PARENT's fast-jump arrow, Sept 5 2026 -- Larry: "matching arrow and
  // vertical dropdown list, just like PROJECT dropdown." Walks cluster_id
  // up from the current Topic through the in-memory whole-account cache
  // (_sboardAllRowsById -- same cache _sboardProjectHeaderChoices just
  // above reads off of, and the same one _sboardGoUpOneLevel/
  // _sboardCanGoUpFromTopic already climb one link at a time), collecting
  // every ancestor along the way. Stops naturally at the current
  // project's own root (a root row's cluster_id is null, same boundary
  // _sboardCanGoUpFromTopic already checks) rather than climbing on into
  // other projects -- PROJECT's own dropdown already owns that job, and
  // letting PARENT climb past the project root was exactly the behavior
  // the July 16 2026 fix removed (see the comment on the plain PARENT
  // click wiring, above) because it duplicated PROJECT. The root row
  // itself IS included as the furthest entry, though -- it's still one
  // real, single click away today, so it belongs in "every level above,"
  // same reach as clicking Parent repeatedly would eventually get you.
  //
  // Same day, follow-up -- Larry: "the top parent on the list should be
  // the highest level." Walking cluster_id naturally collects nearest-
  // ancestor-first (immediate parent, then its parent, and so on up to
  // the root last) -- reversed before returning so the list itself reads
  // top-to-bottom as highest-to-nearest, matching how the arrow now sits
  // on the LEFT of Parent (see the header markup above): the levels that
  // come before the current parent, read in that order.
  //
  // Sept 6 2026, Larry: "the up arrow never needs to go above the actual
  // project ... it simply addresses the parents in this specific
  // project" -- the root row itself (Idea Storyboards) used to be
  // included as the furthest, topmost entry; it no longer is. A
  // candidate ancestor is only added while it still has a cluster_id of
  // its own (i.e. it's a real level inside this project) -- the moment
  // the climb reaches the shared account-wide root, that break happens
  // before the push, so the list stops at the project's own root card
  // (e.g. "Field Guide") and never shows one level past it. Standing
  // right at that root card now correctly shows "Nothing above this."
  function _sboardParentAncestorChoices(){
    var list=[];
    var row=T2TShared.currentTopicId?_sboardAllRowsById[T2TShared.currentTopicId]:null;
    var curId=row?(row.cluster_id||null):null;
    var guard=0;
    while(curId && guard<50){
      guard++;
      var ancestor=_sboardAllRowsById[curId];
      if(!ancestor || !ancestor.cluster_id) break;
      list.push(ancestor);
      curId=ancestor.cluster_id||null;
    }
    return list.reverse();
  }
  function _sboardWireParentAncestorDropdown(){
    var trigger=document.getElementById('sc-parent-caret'), menu=document.getElementById('sc-parent-menu');
    if(!trigger || !menu) return;
    trigger.onclick=function(e){
      e.stopPropagation();
      var willOpen=menu.hidden;
      _sboardCloseAllDropdowns(willOpen?'sc-parent-menu':null);
      if(!willOpen){ menu.hidden=true; return; }
      var choices=_sboardParentAncestorChoices();
      menu.innerHTML='';
      if(!choices.length){
        var empty=document.createElement('div');
        empty.className='sc-cdrop-row';
        empty.style.cssText='cursor:default;opacity:.6';
        empty.textContent='Nothing above this.';
        menu.appendChild(empty);
      } else {
        choices.forEach(function(h){
          var row=document.createElement('div');
          row.className='sc-cdrop-row';
          row.textContent=(window.IDBand?IDBand.rowName(h):(h.subject||h.text_content))||'(untitled)';
          row.addEventListener('click', function(ev){
            ev.stopPropagation();
            menu.hidden=true;
            _sboardDrillInto(h);
          });
          menu.appendChild(row);
        });
      }
      if(menu.parentElement!==document.body) document.body.appendChild(menu);
      var r=trigger.getBoundingClientRect();
      menu.style.left=r.left+'px';
      menu.style.top=(r.bottom+4)+'px';
      menu.style.minWidth=Math.max(140,r.width)+'px';
      menu.hidden=false;
      var mr=menu.getBoundingClientRect();
      if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8,window.innerWidth-8-mr.width)+'px';
    };
  }

  // TOPIC's down-arrow, Sept 6 2026 -- Larry: "UP and DOWN ARROWS, just
  // like on BB." Descend counterpart to the up-arrow just above (this
  // board already had "jump to any level above"; it never had a
  // matching "jump straight to a child layer by name" until now).
  // Mirrors BB's own bb-topic-caret/_bbTopicChildChoices exactly --
  // direct children of the current TOPIC (cluster_id = the topic's own
  // id), content_type 'header' only, same reserved-bucket exclusion as
  // every other Header list on this board (_sboardProjectHeaderChoices,
  // above), sorted the same real on-board order (_sboardBySortOrder).
  // Reads off the already-cached _sboardAllRowsById rather than a fresh
  // query -- BB has to query live since it doesn't keep this board's
  // whole-account cache around, but Idea Board already does (same
  // shortcut _sboardParentAncestorChoices takes for the up-arrow).
  var SBOARD_TOPIC_CHILD_RESERVED={'NEW':1,'New Additions':1,'Parking Lot':1,'COLLABORATOR':1,'STAKEHOLDER':1,'Purpose':1,'Trash':1,'Archived':1};
  function _sboardTopicChildChoices(){
    var topicId=T2TShared.currentTopicId;
    if(!topicId) return [];
    return Object.keys(_sboardAllRowsById)
      .map(function(k){ return _sboardAllRowsById[k]; })
      .filter(function(r){ return r && r.content_type==='header' && String(r.cluster_id)===String(topicId) && String(r.id)!==String(topicId) && !SBOARD_TOPIC_CHILD_RESERVED[IDBand.rowName(r)] && !T2TPlan.isContainer(r); })
      .sort(_sboardBySortOrder);
  }
  function _sboardWireTopicChildDropdown(){
    var trigger=document.getElementById('sc-topic-caret-down'), menu=document.getElementById('sc-topic-child-menu');
    if(!trigger || !menu) return;
    trigger.onclick=function(e){
      e.stopPropagation();
      var willOpen=menu.hidden;
      _sboardCloseAllDropdowns(willOpen?'sc-topic-child-menu':null);
      if(!willOpen){ menu.hidden=true; return; }
      var choices=_sboardTopicChildChoices();
      menu.innerHTML='';
      if(!choices.length){
        var empty=document.createElement('div');
        empty.className='sc-cdrop-row';
        empty.style.cssText='cursor:default;opacity:.6';
        empty.textContent='No layers beneath this one yet.';
        menu.appendChild(empty);
      } else {
        choices.forEach(function(h){
          var row=document.createElement('div');
          row.className='sc-cdrop-row';
          row.textContent=(window.IDBand?IDBand.rowName(h):(h.subject||h.text_content))||'(untitled)';
          row.addEventListener('click', function(ev){
            ev.stopPropagation();
            menu.hidden=true;
            _sboardDrillInto(h);
          });
          menu.appendChild(row);
        });
      }
      if(menu.parentElement!==document.body) document.body.appendChild(menu);
      var r=trigger.getBoundingClientRect();
      menu.style.left=r.left+'px';
      menu.style.top=(r.bottom+4)+'px';
      menu.style.minWidth=Math.max(140,r.width)+'px';
      menu.hidden=false;
      var mr=menu.getBoundingClientRect();
      if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8,window.innerWidth-8-mr.width)+'px';
    };
  }

  // TOPIC hierarchy menu, Sept 19 2026 -- Larry: "make the Idea Board's
  // ID Band exactly like BB's." Mirrors BB's own _bbTopicTreeRows/
  // _bbWireTopicTree (briefing-board-master-nav.js, itself Larry's same-
  // day "What if click on TOPIC displays the hierarchy of headers for
  // entire project with highlight on current header in TOPIC position?"),
  // just synchronous -- the Idea Board already keeps every row cached in
  // _sboardAllRowsById (BB has to query live, level by level, since it
  // doesn't keep this board's whole-account cache around; see that
  // function's own comment), so the whole tree can be walked straight
  // off the cache with no round trip. Same reserved-name exclusion every
  // other header list on this board already uses (SBOARD_TOPIC_CHILD_
  // RESERVED, just above), same on-board sort order (_sboardBySortOrder).
  // Capped at 8 levels / 400 headers, same guard BB's own version uses,
  // so a runaway cluster_id cycle can never lock the page up.
  function _sboardTopicTreeRows(){
    var curId=T2TShared.currentTopicId;
    if(!curId || !_sboardAllRowsById[curId]) return [];
    // 1. Climb to this project's own root -- same stop rule as
    //    _sboardParentAncestorChoices/BB's own _bbTopicTreeRows: the root
    //    is the header whose parent has no parent of its own (that
    //    parent is the shared account root, not a real level of the
    //    project).
    var rootId=curId, guard=0;
    while(guard<50){
      guard++;
      var info=_sboardAllRowsById[rootId];
      if(!info || !info.cluster_id) break;
      var parentInfo=_sboardAllRowsById[info.cluster_id];
      if(!parentInfo || !parentInfo.cluster_id) break;
      rootId=info.cluster_id;
    }
    if(!_sboardAllRowsById[rootId]) return [];
    // 2. Walk the tree depth-first straight off the cache.
    var rows=[], total=0;
    (function walk(id, depth){
      if(depth>8 || total>=400) return;
      var row=_sboardAllRowsById[id];
      if(!row) return;
      rows.push({id:id, name:IDBand.rowName(row)||'(untitled)', depth:depth});
      total++;
      var children=Object.keys(_sboardAllRowsById)
        .map(function(k){ return _sboardAllRowsById[k]; })
        .filter(function(r){ return r && r.content_type==='header' && String(r.cluster_id)===String(id) && String(r.id)!==String(id) && !SBOARD_TOPIC_CHILD_RESERVED[IDBand.rowName(r)] && !T2TPlan.isContainer(r); })
        .sort(_sboardBySortOrder);
      children.forEach(function(c){ walk(c.id, depth+1); });
    })(rootId, 0);
    return rows;
  }
  // PROJECT PYRAMID, Sept 20 2026 -- Larry: the flat, fully-expanded
  // list _sboardTopicTreeRows produced (still just above, left as-is
  // and no longer called) reads fine for one project but is
  // overwhelming once TOPIC is MASTER, since it flattens every
  // project's whole tree into one list at once. These two helpers feed
  // window.TopicPyramid (topic-pyramid.js) instead: the straight climb
  // of ancestors above the current Topic, and (lazily, one level at a
  // time as each row's arrow is opened) its descendants below. Both
  // read off the same already-cached _sboardAllRowsById the old flat
  // list did -- no extra fetch, any depth, instantly.
  // Oct 11 2026 (Larry: "what happened to the topic selector?? I cannot return to another topic from the library plan"): the TOPIC side of the
  // ID BAND must show the one Blue Sky tree on a Plan board even when the traveler has drilled INTO a header or step inside the plan. The plan
  // root is the row with storyboard_kind 'PLAN'; a drilled-into row belongs to it through project_id (or by climbing cluster_id). Returns the
  // Blue Sky topic the plan serves (its source_project_id row), or null when this row is not part of a plan.
  function _sboardPlanSourceFor(row){
    if(!row) return null;
    var root=null, nearestSrc=null;
    if(row.storyboard_kind==='PLAN') root=row;
    else if(row.project_id && _sboardAllRowsById[row.project_id] && _sboardAllRowsById[row.project_id].storyboard_kind==='PLAN') root=_sboardAllRowsById[row.project_id];
    // Oct 14 2026 (Larry: picking MASTER from the INVITATIONS plan did nothing): a plan header such as INVITATIONS sits inside the MASTER plan container
    // but is tagged (source_project_id) to its own topic. The NEAREST tag, walking up from the viewed row, is the topic being viewed; only fall back
    // to the container's tag when nothing nearer is tagged.
    var cur=row, guard=0;
    while(cur && guard<50){
      if(!nearestSrc && cur.source_project_id) nearestSrc=cur.source_project_id;
      if(!root && cur.storyboard_kind==='PLAN') root=cur;
      if(root && cur===root) break;
      if(!cur.cluster_id) break;
      guard++; cur=_sboardAllRowsById[cur.cluster_id];
    }
    if(!root) return null;
    var srcId=nearestSrc || root.source_project_id;
    if(!srcId) return null;
    return _sboardAllRowsById[srcId] || null;
  }
  // Oct 14 2026 (STORY board): the Topic a STORY board serves, found by climbing from any row inside it (the container itself, one of its
  // headers, a card). A STORY container is tagged (source_project_id) to its Topic exactly like a Plan container; null when this row is
  // not part of a STORY board. Kept apart from _sboardPlanSourceFor on purpose: that one decides _sboardIsPlanBoard, and a STORY board
  // must never turn Plan behavior on.
  function _sboardShareSourceFor(row){
    var cur=row, guard=0;
    while(cur && guard<50){
      if(cur.storyboard_kind==='SHARE' && cur.source_project_id) return _sboardAllRowsById[cur.source_project_id] || null;
      if(!cur.cluster_id) return null;
      guard++; cur=_sboardAllRowsById[cur.cluster_id];
    }
    return null;
  }
  // The Topic whatever board is on screen is about: the Topic itself on a Blue Sky board, the Topic a Plan or STORY board serves otherwise.
  function _sboardServedTopicRow(){
    var cur=(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]) || _sboardCurrentProjectRow();
    if(!cur) return null;
    return _sboardPlanSourceFor(cur) || _sboardShareSourceFor(cur) || cur;
  }
  function _sboardBoardKindNow(){
    return _sboardIsShareBoard ? 'SHARE' : (_sboardIsPlanBoard ? 'PLAN' : 'IDEA');
  }
  function _sboardPyramidAncestors(topicId){
    var chain=[], guard=0;
    var curRow=topicId?_sboardAllRowsById[topicId]:null;
    var parentId=curRow?curRow.cluster_id:null;
    while(parentId && guard<50){
      guard++;
      var row=_sboardAllRowsById[parentId];
      if(!row) break;
      chain.unshift({id:row.id, name:IDBand.rowName(row)||'(untitled)', priority:row.priority||''});
      parentId=row.cluster_id;
    }
    return chain;
  }
  function _sboardPyramidChildren(parentId){
    return Object.keys(_sboardAllRowsById)
      .map(function(k){ return _sboardAllRowsById[k]; })
      .filter(function(r){ return r && r.content_type==='header' && String(r.cluster_id)===String(parentId) && String(r.id)!==String(parentId) && !SBOARD_TOPIC_CHILD_RESERVED[IDBand.rowName(r)] && !T2TPlan.isContainer(r); })
      .sort(_sboardBySortOrder)
      .map(function(r){ return {id:r.id, name:IDBand.rowName(r)||'(untitled)', priority:r.priority||''}; });
  }
  // ID Band row layout, Sept 19 2026 -- Larry: "make the Idea Board's ID
  // Band exactly like BB's." Mirrors BB's own _bbPositionIdBandRow
  // (briefing-board-master-nav.js).
  //
  // Sept 27 2026 -- PROJECT (sc-project-wrap) retired to match BB's own
  // same-day simplification (see the markup comment where it's hidden,
  // idea-storyboard-screens.js), so this is now a two-item chain (TOPIC,
  // STORYBOARD) same as BB's. And the geometry itself now delegates to
  // the shared implementation (id-band.js, IDBand.positionRow/
  // fitLabelToWidth/observeRow) instead of its own hand-copied math --
  // this and BB's own version had drifted apart once already (BB's Sept
  // 27 fix landed here days late, exactly the "change one, forget the
  // other" failure id-band.js's own opening comment warned about) --
  // Larry: "can we consolidate codes?" These wrapper functions keep their
  // old names (every existing call site below and in idea-storyboard-
  // header.js is untouched) and just hand this board's own DOM elements
  // to the shared functions.
  // Row layout now lives in the shared routine (id-band-controls.js); this
  // keeps the old name so existing callers (idea-storyboard-header.js) work.
  function _sboardPositionIdBandRow(){ if(_sboardIdBand) _sboardIdBand.position(); }
