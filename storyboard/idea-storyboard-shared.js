/* ============================================================
   idea-storyboard-shared.js -- T2T Field Guide - IDEA STORYBOARD (9710)
   SHARED STATE + UNDO. The board-state variables nearly every other file reads or writes (selected header, cached rows, drag state, filters), the add/patch-row helpers, and the undo/redo system (including its keyboard shortcuts).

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

  // Oct 11 2026 (Larry: "Parentheses makes content disappear? Contents should just be text"):
  // ONE place that decides whether a header is an app-managed placeholder (the reserved
  // landing-zone names, or the legacy auto-made "(Topic name)" header) that stays hidden
  // while it is empty. Before this, three files each tested the text for "(...)" on its own,
  // so a card a person titled with a Subject and whose Contents happened to be wrapped in
  // parentheses (e.g. "(for non-philosophy majors)") vanished from its column. A card that
  // carries a Subject was named by a person, never auto-made, so it is never auto-managed.
  var _SBOARD_AUTO_RESERVED_NAMES=['NEW','New Additions','Parking Lot','Purpose'];
  function _sboardIsAutoManagedHeader(r){
    if(!r) return false;
    var t=String(IDBand.rowName(r)||'').trim();
    if(_SBOARD_AUTO_RESERVED_NAMES.indexOf(IDBand.rowName(r))!==-1) return true;
    if(String(r.subject||'').trim()) return false;
    return /^\(.*\)$/.test(t);
  }

  var _sboardTrashId = null;
  var _sboardPurposeId = null;
  var _sboardNewAdditionsId = null;
  var _sboardActiveId = null;
  // Idea Storyboards role-based shortcuts (Sept 2 2026) -- resolved once
  // per real render (see renderSeaBoard) and read again on a cache-only
  // patch render of the SAME Topic so the strip doesn't flicker away
  // during a live update. _sboardIdeaStoryboardsRootId mirrors the
  // _sboardPurposeId caching pattern just above; the other
  // three only apply when the current Topic is one of the three screens
  // these shortcuts belong on (see _sboardComputeRoleShortcuts).
  var _sboardIdeaStoryboardsRootId = null;
  var _sboardRoleShortcuts = [];
  var _sboardRoleShortcutsKind = null;
  var _sboardRoleShortcutsTopicId = null;
  // Pending Collaborator invites, Sept 15 2026 (Master BB card: "Collaborator
  // Projects need accept/reject toggle by person assigned") -- only ever
  // populated alongside _sboardRoleShortcuts when its kind is 'collaborator';
  // see T2TData.pendingCollaboratorEntries and _sboardMakePendingCollabTile.
  var _sboardPendingCollabEntries = [];
  // Which header/Subber tile is "selected" for the Tab/Shift+Tab (nest/
  // un-nest) and Ctrl+Down/Ctrl+Up (drill in/out) keyboard shortcuts --
  // set by clicking a header or Subber tile (see renderGroup and
  // _sboardMakeHeaderStackTile). Aug 20 2026 (Larry: MOVE vs VIEW
  // shortcuts). Cleared whenever the board's current Topic changes (see
  // _sboardDrillInto/_sboardGoUpOneLevel) since a selection from the old
  // board wouldn't mean anything on the new one.
  var _sboardSelectedHeaderId = null;
  // Sentinel value for _sboardSelectedHeaderId meaning "the TOPIC card
  // itself is selected" -- not a real row id (there's nothing to look up
  // in _sboardAllRowsById for it), so every place that reads
  // _sboardSelectedHeaderId to act on a card must check for this sentinel
  // BEFORE doing the normal row lookup. Aug 21 2026 (Larry: "make the
  // Topic card selectable and highlightable like headers are").
  var _SBOARD_TOPIC_SENTINEL = '__topic__';
  // Aug 23 2026 (Larry: "ONE level ONLY!" -- PgUp on a card nested two
  // tiers below the current Topic, e.g. a Subber inside a column, was
  // jumping it straight to becoming the Topic itself in a single press,
  // skipping the middle step of just showing as a plain top-level header
  // of the SAME (unchanged) Topic first). Holds the id of the ONE row
  // (if any) currently being displayed as a top-level header purely for
  // VIEW purposes, even though its real cluster_id still points at its
  // actual, deeper parent -- nothing in the database changes, this is
  // read by renderSeaBoard to temporarily borrow it into the current
  // Topic's column row for this render only. A second PgUp on it (now
  // that it reads as top-level) promotes it for real via _sboardDrillInto.
  // Goes stale (and gets dropped) the moment it no longer matches
  // _sboardSelectedHeaderId -- see the check in renderSeaBoard -- so
  // selecting something else, or a real Topic change clearing selection,
  // automatically cleans this up without needing its own callback wired
  // into every place selection can change.
  var _sboardViewPromotedId = null;
  // Which Header/Subber (if any) is currently mid-drag, Aug 26 2026 --
  // Larry: dragging a Subber up towards the header row showed the green
  // "safe to release" cue, then it landed inside a NEIGHBORING column's
  // card list instead of promoting, because that column's own header
  // pill (the real "promote" target) is a much smaller strip than the
  // tall card list sitting right below/beside it. dragover can't read
  // dataTransfer's actual payload (browsers only allow that on drop), so
  // there's no way for a column to tell mid-drag whether a Header/Subber
  // is what's being dragged (which should get the enlarged promote
  // target below) versus a plain card (which shouldn't) without this --
  // set on dragstart, cleared on dragend, read by the enlarged drop zone
  // added to renderGroup's own "block" below.
  var _sboardDraggingHeaderId = null;
  // Header lens, Oct 30 2026 (Larry: click-and-hold a header shows inside it,
  // that header at the top with its subbers and sub headers beneath, every
  // card openable and editable). One lens at a time: _sboardLensCurrent is
  // the header the lens is showing (and how to step back out of it),
  // _sboardLensReopen is set only while a card opened FROM the lens is up, so
  // closing that card brings the lens back instead of dropping to the board.
  var _sboardLensCurrent = null, _sboardLensReopen = null, _sboardLensWatching = false;
  // Alt+M "move armed" state, Sept 19 2026 (Larry: "what if Alt-M
  // prepares card to move with next click where it goes?") -- a
  // keyboard-only alternative to actually dragging a card. Holds the id
  // of whatever card was selected (_sboardSelectedHeaderId) at the
  // moment Alt+M was pressed; the next click anywhere on the board
  // either files it into whatever card/header/Subber/TOPIC got clicked
  // (same "middle zone" stack gesture a real drag's drop already does --
  // see _sboardStackIntoHeader) or, clicked on nothing recognizable,
  // cancels the arm. See wireSboardUndoKeyboard for the keydown branch
  // and _sboardMoveArmClickHandler for the capture-phase click it wires
  // up while armed.
  var _sboardMoveArmedId = null;
  var _sboardHeadersById = {};
  var _sboardHeaderList = [];
  var _sboardTopLevelOrder = [];
  // VIEW-by-person filter state -- Aug 9 2026, upgraded to multi-select
  // Session 255 (Larry: check one or more people, board narrows to any
  // of their assignments in any role -- Stakeholder included). Empty
  // array = everyone (default).
  // Sept 20 2026, Larry (Master BB): a member's VIEW choice used to be
  // lost the moment they left this screen and came back -- e.g. a trip
  // out to a Phase page and back (goPhase/backpack.js does a real
  // location.href navigation, which reloads this whole script and
  // re-runs this line) silently dropped whoever was checked, with no
  // action from the member. Reset should only ever be the member's own
  // choice (clicking "All" in the VIEW menu), never an incidental side
  // effect of navigating around the app. Persisted to sessionStorage --
  // survives any reload within this browser tab/session, clears itself
  // when the tab closes, and never leaks to another traveler's session.
  // See _sboardPersistViewFilter (same file) and its call sites in
  // idea-storyboard-navigation.js and idea-storyboard-people.js.
  var _sboardPersonFilterIds = (function(){
    try{
      var raw=sessionStorage.getItem('sboardViewFilterIds');
      if(raw){ var arr=JSON.parse(raw); if(Array.isArray(arr)) return arr; }
    }catch(e){}
    return [];
  })();
  function _sboardPersistViewFilter(){
    try{ sessionStorage.setItem('sboardViewFilterIds', JSON.stringify(_sboardPersonFilterIds||[])); }catch(e){}
  }
  // _sboardFilterMatchCardIds is the resolved Set of card ids the current
  // checked people show up in, any role; null means "not resolved yet"
  // (kept separate from "no filter set" so a render mid-fetch doesn't
  // flash the unfiltered board).
  var _sboardFilterMatchCardIds = null;
  var _sboardAllRowsById = {};

  /* Oct 6 2026 (Master BB: CONCEPTS FOR MEMBERS). The Blue Sky board is read-only when a member opened the
     LIBRARY (T2TShared.libraryRootId) and the topic on screen is inside it, or whenever the topic on screen is
     a LIBRARY card owned by somebody else. Database rules already refuse every member write; this only hides
     the editing controls so nothing looks editable. */
  function _sboardIsReadOnly(){
    var S=window.T2TShared; if(!S || !S.currentTopicId) return false;
    var rows=_sboardAllRowsById||{}; var cur=rows[S.currentTopicId];
    if(S.libraryRootId){
      if(S.currentTopicId===S.libraryRootId) return true;
      var n=cur, g=0; while(n && g++<60){ if(n.id===S.libraryRootId) return true; n=rows[n.cluster_id]; }
    }
    if(cur && cur.library_shared===true && S._meId && cur.user_id && cur.user_id!==S._meId) return true;
    return false;
  }

  var _sboardVisibleHeaders = [];
  var _sboardCacheReady = false;
  // Merges known-good field values straight into the cached row instead
  // of re-fetching it from Supabase to find out what it now looks like --
  // safe specifically because these are fields THIS tab itself just wrote
  // (we already know the new values without asking), unlike a realtime
  // patch (_sboardApplyRemoteIdea) which has to trust whatever payload
  // Supabase hands over instead. Aug 9 2026 (Supabase egress fix, local
  // edits). No-ops harmlessly if the row isn't in the cache yet for some
  // reason -- falls back to whatever the next real render fetches.
  function _sboardPatchRow(id, fields){
    // The Sea of Ideas board keeps its own row cache; keep it in step (Oct 6 2026).
    if(id && window.T2TSea && typeof window.T2TSea.patchRow==='function') window.T2TSea.patchRow(id, fields);
    if(!id || !_sboardAllRowsById[id]) return;
    var row=_sboardAllRowsById[id];
    var moved=Object.prototype.hasOwnProperty.call(fields,'cluster_id') && String(row.cluster_id)!==String(fields.cluster_id);
    for(var k in fields){ if(Object.prototype.hasOwnProperty.call(fields,k)) row[k]=fields[k]; }
    // A moved card takes on its new list's numbering (Dec 8 2026).
    if(moved && window.FGOrderNumbers) FGOrderNumbers.moved(id);
  }
  if(window.FGCard) FGCard.mirror(_sboardPatchRow);   // the board's copy follows every card change (engine/card-change.js)
  // THE ONE WAY a new order is saved (Nov 29 2026, Larry: "Move card to 2nd place in order but it did not move"): ids[0] becomes number 0, and so on,
  // in ONE request, all or nothing (database function set_card_order). Saving one card at a time let a redraw in the middle see half-new numbers and
  // write the old order back over the move.
  async function _sboardSaveOrder(ids){
    var all=_sboardWeaveOrder(ids, _sboardAllRowsById);   // controls/card-line.js: the rest of the column keeps its place
    var res=await T().sb.rpc('set_card_order', {p_ids:all});
    // A card in the column that this person cannot change must not stop their own move.
    if(res.error && all.length>ids.length){ all=ids; res=await T().sb.rpc('set_card_order', {p_ids:all}); }
    if(res.error) throw res.error;
    all.forEach(function(id,i){ _sboardPatchRow(id, {sort_order:i}); });
  }
  // Undo / redo of a new order within one group puts the whole group back, not just the card that was moved.
  function _sboardPushOrderAction(label, oldIds, newIds){
    function put(ids){ return _sboardSaveOrder(ids).then(function(){ renderSeaBoard(true); }).catch(function(e){ console.error('Storyboard: undo/redo of the order failed', e); }); }
    _sboardPushAction({label:label, undo:function(){ return put(oldIds); }, redo:function(){ return put(newIds); }});
  }
  // Same idea for a row THIS tab just inserted -- Supabase hands back the
  // full new row (id, created_at, etc.) via .select(), so there's no need
  // to re-fetch the account just to learn about the row we ourselves just
  // created.
  function _sboardAddRow(row){
    if(row && row.id) _sboardAllRowsById[row.id]=row;
  }
  // Shared with session.js's own tile renderer (_isxMakeTile), same
  // bridge pattern as keyDotsHTML/assignedBadgeHTML below -- a card can
  // carry a video/link attachment (Aug 11 2026) independent of its
  // content_type, so both screens' tiles need to show it, not just
  // 9710's own. Skipped for content_type==='link' cards themselves --
  // those already show their own built-in 🔗 marker.
  function _sboardLinkBadgeHTML(item){
    if(!item.link_url || item.content_type==='link') return '';
    // Oct 7 2026 (Larry): an image's source (e.g. its Miro origin) lives on the BACK; the eye beside it decides whether the badge also
    // shows on the front. front_hidden is the same comma list the Briefing Card uses -- 'links' in it means back only.
    // Images: nothing on the front by default (front_hidden null = back only); the eye saves '' to show it. Other cards keep the old default.
    if(item.content_type==='image' && (item.front_hidden==null)) return '';
    if(String(item.front_hidden||'').split(',').map(function(s){ return s.trim(); }).indexOf('links')>=0) return '';
    if(!(window.FGCardOptions && FGCardOptions.isFunction('links')) && window.FGFeatureBreakers && FGFeatureBreakers.hasWord(item,'off-links')) return '';
    return '<a class="sb-link-badge" href="'+_sboardEsc(item.link_url)+'" target="_blank" rel="noopener" draggable="false" title="'+(item.content_type==='image'?'Open source':'Open link')+'">'+(item.content_type==='image'?'🔗':'🎬')+'</a>';
  }

  // ---- Ctrl/Cmd+Z undo (single-step), Aug 11 2026 -- same shape as the
  // Briefing Board's own slot (briefing-board.js, _bbPushAction/_bbUndo/
  // _bbRedo), itself modeled on the Idea Session's (session.js, _isx*).
  // Covers moves and deletes -- restores the ONE row that moved/was
  // deleted to its exact previous cluster_id+sort_order, same fidelity
  // as Briefing Board's move-undo (doesn't try to re-thread every
  // sibling's order, just this row's own position). Text/color/detail
  // edits are a separate follow-up, not covered here.
  var _sboardLastAction = null;
  var _sboardLastUndone = null;
  function _sboardPushAction(entry){ _sboardLastAction=entry; _sboardLastUndone=null; }

  // Sept 13 2026 -- Larry: "If a card is added to a screen filtered by a
  // cast member, we need to assume that card is for that person. Right
  // now the card disappears as there is no way to assign a person on the
  // input card." Root cause: _sboardFilterByPerson (idea-storyboard-
  // navigation.js) hides any card whose id isn't in
  // _sboardFilterMatchCardIds, a Set built from real card_roles rows --
  // a brand-new card has no card_roles row yet, so it's invisible the
  // instant it lands on a board that's currently filtered to one person.
  // Fix: when exactly one person is the active filter, write that same
  // card_roles row (role:'primary', matching the normal 👥 "assign
  // primary" insert in idea-storyboard-people.js) the moment the card is
  // created, then recompute the filter's match set so the render that
  // follows already includes it. Left alone when zero or more than one
  // person is filtered at once -- "assume it's for that person" only
  // reads as unambiguous for a single active filter.
  async function _sboardAutoAssignToActiveFilter(row){
    try{
      if(!row || row.content_type==='header') return;
      if(!_sboardPersonFilterIds || _sboardPersonFilterIds.length!==1) return;
      var _sb=T().sb; if(!_sb) return;
      var me=(await _sb.auth.getUser()).data.user;
      var ins=await _sb.from('card_roles').insert({card_type:'idea', card_id:row.id, role:'primary', user_id:_sboardPersonFilterIds[0], added_by: me?me.id:null});
      if(ins.error){ console.warn('Idea Storyboard: auto-assign insert failed', ins.error); return; }
      await _sboardRecomputeFilterMatches();
    }catch(e){ console.warn('Idea Storyboard: could not auto-assign new card to active Cast filter', e); }
  }
  function _sboardShowToast(msg){
    var banner=document.getElementById('sb-undo-toast');
    if(!banner){
      banner=document.createElement('div');
      banner.id='sb-undo-toast';
      banner.style.cssText='position:fixed;top:14px;right:16px;width:240px;background:#fff;border:3px solid #2d7a3d;'
        +'color:#000;font-weight:600;font-size:calc(11px * var(--fg-text-scale,1));padding:6px 9px;border-radius:8px;z-index:9999;box-shadow:0 2px 6px rgba(0,0,0,.15)';
      document.body.appendChild(banner);
    }
    banner.textContent=msg;
    banner.style.display='block';
    clearTimeout(banner._sboardTimer);
    banner._sboardTimer=setTimeout(function(){ banner.style.display='none'; }, 3000);
  }
  async function _sboardUndo(){
    if(!_sboardLastAction){ _sboardShowToast('Nothing to undo.'); return; }
    var a=_sboardLastAction; _sboardLastAction=null;
    await a.undo();
    _sboardLastUndone=a;
    _sboardShowToast(a.label+' undone.');
  }
  async function _sboardRedo(){
    if(!_sboardLastUndone){ _sboardShowToast('Nothing to redo.'); return; }
    var a=_sboardLastUndone; _sboardLastUndone=null;
    await a.redo();
    _sboardLastAction=a;
    _sboardShowToast(a.label+' redone.');
  }
  function _sboardSnapshotRow(id){
    var row=_sboardAllRowsById[id];
    return row ? {cluster_id:row.cluster_id, sort_order:row.sort_order} : null;
  }
  // Shared write-back for undo AND redo -- writes the row's cluster_id+
  // sort_order straight to Supabase, patches the cache, redraws. Doesn't
  // replay any of the guarded logic in the move functions below (e.g.
  // _sboardReorderHeader's "can't create a new project this way" rule)
  // -- restoring a row to a state it has already legitimately been in
  // before doesn't need to pass those gates again.
  async function _sboardApplyRowSnapshot(id, snap){
    if(!snap) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var f={cluster_id:snap.cluster_id, sort_order:snap.sort_order};
      // Oct 15 2026 -- moving a PLAN header to another TOPIC also retags it (source_project_id); undo/redo restores the tag with the location.
      if(Object.prototype.hasOwnProperty.call(snap,'source_project_id')) f.source_project_id=snap.source_project_id;
      var upd=await _sb.from('ideas').update(f).eq('id',id);
      if(upd.error) throw upd.error;
      _sboardPatchRow(id, f);
      renderSeaBoard(true);
    }catch(e){ console.error('Storyboard: undo/redo write failed', e); }
  }
  // General-purpose version of the above for edit undo (text/color/notes)
  // -- writes whatever fields are given, straight to Supabase + cache,
  // then redraws. Added Aug 11 2026 alongside the move/delete undo.
  async function _sboardApplyFields(id, fields){
    var _sb=T().sb; if(!_sb) return;
    try{
      var upd=await _sb.from('ideas').update(fields).eq('id',id);
      if(upd.error) throw upd.error;
      _sboardPatchRow(id, fields);
      renderSeaBoard(true);
    }catch(e){ console.error('Storyboard: undo/redo write failed', e); }
  }
  // Moved here Aug 24 2026 (see the long comment where this used to live,
  // just above the PARENT click wiring) so climbOut()/drillIn() below can
  // actually see it -- it used to be nested one function deeper, out of
  // reach, which silently broke Page Down (and Page Up from a selected
  // TOPIC card) with a ReferenceError.
  function _sboardCanGoUpFromTopic(){
    var row=T2TShared.currentTopicId?_sboardAllRowsById[T2TShared.currentTopicId]:null;
    return !!(row && row.cluster_id);
  }
  // Alt+M move-arm helpers, Sept 19 2026 -- see _sboardMoveArmedId's own
  // comment above for the gesture this supports. Cancel clears the amber
  // ring, drops the capture-phase click listener, and (if msg is given)
  // toasts why -- called both for a real cancel (Escape, clicking empty
  // space, clicking the armed card itself) and, silently (no msg), right
  // before a successful move commits, since the move itself gets its own
  // "Move" undo-toast from _sboardMoveCard/_sboardStackIntoHeader.
  function _sboardCancelMoveArm(msg){
    if(_sboardMoveArmedId){
      var armEl=document.querySelector('[data-header-id="'+CSS.escape(String(_sboardMoveArmedId))+'"]');
      if(armEl) armEl.classList.remove('sb-move-armed');
    }
    _sboardMoveArmedId=null;
    document.body.classList.remove('sb-move-arming');
    document.removeEventListener('click', _sboardMoveArmClickHandler, true);
    if(msg) _sboardShowToast(msg);
  }
  // Capture phase, not bubble -- runs before the clicked tile's own click
  // handler (select / drill-in / open-peek, depending which kind of tile
  // it is), and stopPropagation stops that handler from also firing right
  // after this one acts. Wired up only while a move is armed (added in
  // the Alt+M keydown branch below, removed by _sboardCancelMoveArm), so
  // ordinary clicks are completely unaffected the rest of the time.
  function _sboardMoveArmClickHandler(e){
    if(!_sboardMoveArmedId) return;
    var armedId=_sboardMoveArmedId;
    var topicBox=document.getElementById('sc-topic-box');
    if(topicBox && topicBox.contains(e.target)){
      e.preventDefault(); e.stopPropagation();
      _sboardCancelMoveArm();
      if(T2TShared.currentTopicId) _sboardMoveCard(armedId, T2TShared.currentTopicId);
      return;
    }
    var targetEl=e.target && e.target.closest ? e.target.closest('[data-header-id]') : null;
    if(!targetEl){ _sboardCancelMoveArm('Move canceled.'); return; }
    var targetId=targetEl.getAttribute('data-header-id');
    e.preventDefault(); e.stopPropagation();
    if(String(targetId)===String(armedId)){ _sboardCancelMoveArm('Move canceled.'); return; }
    _sboardCancelMoveArm();
    var targetRow=_sboardAllRowsById[targetId];
    if(!targetRow){ _sboardShowToast('Could not find that card.'); return; }
    _sboardStackIntoHeader(armedId, targetRow);
  }
  function wireSboardUndoKeyboard(){
    // climbOut/drillIn hold the actual VIEW navigation -- doesn't move or
    // rename anything, purely which level of the board you're looking at.
    // History: Aug 20 2026 (Larry: MOVE vs VIEW shortcuts -- Tab/Shift+Tab
    // below is the separate MOVE gesture). Aug 21 2026 (Larry: "any card,
    // including topic") -- both pivot off whatever's currently selected
    // (a real row, or the TOPIC card itself via _SBOARD_TOPIC_SENTINEL,
    // checked first since it's not a real row id). With nothing selected,
    // both fall back to the existing PARENT breadcrumb climb -- an empty
    // selection reads as "the Parent" itself. From the TOPIC card there's
    // nothing to drill further into, so it always just climbs.
    // Direction swapped Aug 22 2026 (Larry, live-testing: "ctrl-down moved
    // the card UP instead" -- Down drilling IN read as backwards to him).
    // climbOut is now what Down triggers; drillIn is what Up triggers.
    // Second same-day fix: climbOut used to call _sboardDrillUpFrom
    // directly, but that function has its own fallback for a top-level
    // Header (whose parent already IS the current Topic -- nowhere
    // shallower to climb to) that promotes it to Topic anyway, the exact
    // "becomes Topic" result Larry flagged as wrong for Down. climbOut now
    // checks for that case itself first and shows the "already at the
    // top" toast instead -- it can never promote a card to Topic.
    //
    // Third fix, Aug 23 2026 (Larry: "ONE level ONLY!") through fifth fix
    // (Larry: "PgDn moved the view UP not down") -- several attempts at
    // making drillIn() (going down) a card-selection-based mirror of
    // climbOut() (going up). All superseded by the final shape below,
    // which came from Larry stating the actual rule directly: "The issue
    // is only which HEADER to PROMOTE to TOPIC going UP! If I click
    // down, the current topic becomes a header, EXACTLY like clicking on
    // the parent! Therefore, PgDn = click parent! PgUp requires highlight
    // on header to promote OR header of the highlighted card!"
    //
    // Going UP is genuinely ambiguous without a selection -- a Topic can
    // have several Headers, so promoting one to be the new Topic needs
    // to know WHICH one. climbOut() resolves that from whatever's
    // selected: a selected Header promotes directly; a selected Subheader
    // promotes its OWN Header (via _sboardDrillUpFrom, unchanged); with
    // nothing selected there's no way to know which Header is meant, so
    // it now asks for a click instead of guessing.
    //
    // Going DOWN is never actually ambiguous: the board only ever has one
    // current Topic, and that Topic has exactly one parent -- the same
    // single destination the PARENT breadcrumb (sc-parent-hit) already
    // climbs to. drillIn() doesn't need to know what's selected at all;
    // it's just that same climb, every time, full stop.
    function climbOut(){
      if(_sboardSelectedHeaderId===_SBOARD_TOPIC_SENTINEL){
        if(_sboardCanGoUpFromTopic()){ _sboardGoUpOneLevel(); _sboardSelectedHeaderId=_SBOARD_TOPIC_SENTINEL; }
        else _sboardShowToast('Already at the top of this board.');
        return;
      }
      var selRow=_sboardSelectedHeaderId && _sboardAllRowsById[_sboardSelectedHeaderId];
      if(selRow) _sboardDrillUpFrom(selRow);
      else _sboardShowToast('Click a card first -- Page Up promotes its header to the top.');
    }
    function drillIn(){
      if(_sboardCanGoUpFromTopic()) _sboardGoUpOneLevel();
      else _sboardShowToast('Already at the widest view on this board.');
    }
    document.addEventListener('keydown', function(e){
      var screen=document.getElementById('s-sea-of-ideas-cluster');
      if(!screen || !screen.classList.contains('active')) return;
      if(_sboardIsReadOnly()) return; // Oct 6 2026: Library view -- no keyboard edits
      var tag=(e.target&&e.target.tagName||'').toLowerCase();
      if(tag==='input'||tag==='textarea'||(e.target&&e.target.isContentEditable)) return;
      // ALT-N, Oct 10 2026 (Larry: "ALT-N did not work to add new card"): same shortcut the
      // Briefing Board and Sea of Ideas already have -- opens the new-card input, filed to
      // the Parking Lot of the board you are on.
      if(e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code==='KeyN'){
        if(window.IdeaCapture && window.IdeaCapture.isOpen && window.IdeaCapture.isOpen()) return;
        e.preventDefault();
        if(typeof _sboardOpenQuickCapture==='function') _sboardOpenQuickCapture(_sboardNewAdditionsId||null);
        return;
      }
      var k=e.key.toLowerCase();
      // Tab / Shift+Tab -- MOVE: nest the selected header under the
      // previous top-level header, or un-nest it back to top-level. Same
      // "change level" key every outliner (Notion, Workflowy, Word's
      // outline view) already uses, so no new modifier to learn. Only
      // takes over Tab once a header is actually selected (click one
      // first) -- otherwise Tab still does normal focus-cycling, so this
      // never breaks keyboard access to the rest of the screen.
      // Aug 20 2026 (Larry: MOVE vs VIEW shortcuts).
      if(k==='tab' && _sboardSelectedHeaderId && _sboardSelectedHeaderId!==_SBOARD_TOPIC_SENTINEL){
        e.preventDefault();
        if(e.shiftKey) _sboardPromoteSelectedHeader(); else _sboardDemoteSelectedHeader();
        return;
      }
      // PageDown/PageUp, Aug 22 2026 (Larry: "would click PgUp and PgDn
      // work better?" -- asked after Ctrl+Down still didn't fire for him
      // even once the logic bug above was found, fixed, and confirmed
      // deployed live). Added as a second, no-modifier way to trigger the
      // exact same climbOut/drillIn -- checked here, before the Ctrl/Cmd
      // gate below, since these two don't need a modifier at all.
      //
      // Fixed Aug 23 2026 (Larry: "PgUp should shift the entire VIEW up
      // one page... I just want to change the limited VIEW, not move
      // stuff around individually"). The original pairing above mirrored
      // Ctrl+Down/Ctrl+Up's mapping (Down=climbOut, Up=drillIn) onto the
      // Page keys without checking whether that direction reads right for
      // THIS pair -- for Page keys, "Up" universally means back toward
      // the top/start, i.e. the shallower, parent-ward direction
      // (climbOut), not deeper (drillIn). PageUp was doing the opposite
      // of what its name says. Swapped: PageUp now calls climbOut(),
      // PageDown now calls drillIn() -- same two functions as before,
      // just on the correctly-named keys.
      //
      // Two more same-day fixes to climbOut()/drillIn() themselves (an
      // over-eager bypass of the selected card, then drillIn() not
      // actually being climbOut()'s inverse) -- see their own history
      // comment above wireSboardUndoKeyboard's function bodies for the
      // full story. This pairing (PageUp=climbOut, PageDown=drillIn)
      // hasn't changed since the swap above.
      if(k==='pageup'){ e.preventDefault(); climbOut(); return; }
      if(k==='pagedown'){ e.preventDefault(); drillIn(); return; }
      // Plain Down arrow, added Aug 23 2026 (Larry: "the down arrow
      // should work exactly like this too... it is all the same action!
      // Only UP requires knowing directly or indirectly"). Going down is
      // never ambiguous (see climbOut/drillIn's own comment above), so
      // unlike Up it doesn't need a modifier to guard against an
      // accidental press -- checked here, before the Ctrl/Cmd gate
      // below, same tier as the Page keys above. This one line covers
      // plain Down AND Ctrl+Down (Ctrl+Down still matches 'arrowdown'
      // here regardless of the modifier, so it never falls through to
      // the gated block below) -- both are just drillIn(), same as
      // Page Down.
      if(k==='arrowdown'){ e.preventDefault(); drillIn(); return; }
      // Plain Up arrow, added Aug 25 2026 (Larry: "delete the need for
      // ctrl with up or down arrows -- shift view with a simple highlight
      // + appropriate arrow"). Up used to require Ctrl/Cmd on the theory
      // that promoting a card needs a highlight to know WHICH header, so a
      // stray plain Up shouldn't risk doing that by accident -- but
      // climbOut() already refuses to act without a selection (shows the
      // "Click a card first" toast instead), so the modifier was never
      // actually the thing guarding against a mistaken promote; the
      // highlight itself is. Moved up here, same tier as plain Down, so
      // the whole gesture is just: highlight a card, press the arrow that
      // matches the direction you want the view to shift -- no modifier
      // key at all. Ctrl+Up/Ctrl+Down still work too, since they also
      // match 'arrowup'/'arrowdown' here regardless of modifier and never
      // fall through to the gated block below.
      if(k==='arrowup'){ e.preventDefault(); climbOut(); return; }
      // Delete/Backspace, Aug 25 2026 (Larry: "Make Delete key act like
      // dragging to Trash"). Trashes whatever's currently selected --
      // same selection this whole handler already uses for Tab/Page/Arrow
      // -- exactly the way dropping that same card on the Trash pile
      // already does: straight to Trash, no confirm, recoverable with
      // Ctrl/Cmd+Z like any other move (see _sboardMoveCard). Skipped
      // while the card DETAILS panel is open -- that panel has its own
      // Trash button (with the Moose Poop confirm, now skippable via its
      // own "don't ask again" checkbox) and Delete here could otherwise
      // act on a different card than the one actually showing.
      if(k==='delete' || k==='backspace'){
        e.preventDefault();
        var detailOv=document.getElementById('sb-detail-overlay');
        if(detailOv && detailOv.classList.contains('active')) return;
        if(!_sboardSelectedHeaderId || _sboardSelectedHeaderId===_SBOARD_TOPIC_SENTINEL){
          _sboardShowToast('Click a card first, then Delete to trash it.');
          return;
        }
        if(!_sboardTrashId){ _sboardShowToast('Trash isn’t ready yet — try again in a moment.'); return; }
        var trashSelId=_sboardSelectedHeaderId;
        _sboardSelectedHeaderId=null;
        _sboardMoveCard(trashSelId, _sboardTrashId);
        return;
      }
      // Alt+M, Sept 19 2026 (Larry: "what if Alt-M prepares card to move
      // with next click where it goes?") -- a keyboard-driven stand-in
      // for actually dragging the selected card. Same selection this
      // whole handler already uses (Tab/Page/Arrow/Delete above). Pressed
      // again while already armed, or Escape at any time while armed,
      // cancels instead of re-arming -- see _sboardCancelMoveArm.
      // Alt+M, reworked Sept 22 2026 (Larry: "ALT-M might also do the
      // same [as the MOVE button] from even the front of the card") --
      // opens the MOVE project pyramid for the selected card, so it can
      // go to any project or topic, not just somewhere on this board.
      // (Replaces the Sept 19 "arm, then click where it goes" version,
      // which could only reach cards already on screen.)
      if(k==='m' && e.altKey){
        e.preventDefault();
        if(_sboardMoveArmedId){ _sboardCancelMoveArm('Move canceled.'); return; }
        if(!_sboardSelectedHeaderId || _sboardSelectedHeaderId===_SBOARD_TOPIC_SENTINEL){
          _sboardShowToast('Click a card first, then Alt+M to move it.');
          return;
        }
        var mvRow=_sboardAllRowsById[_sboardSelectedHeaderId];
        if(!mvRow){ _sboardShowToast('Couldn’t find that card — try clicking it again.'); return; }
        _sboardOpenMoveFor(mvRow);
        return;
      }
      if(k==='escape' && _sboardMoveArmedId){ e.preventDefault(); _sboardCancelMoveArm('Move canceled.'); return; }
      // Alt+T, Sept 19 2026 (Larry, right after adding Alt+M: "Alt-M says
      // click a card first but when I click a card it becomes the TOPIC.
      // What if Alt-T makes a card the TOPIC?") -- the Subber/Header
      // stack tile's own single click used to drill in immediately (see
      // the Sept 2026 history on that click handler in
      // idea-storyboard-tiles.js), which left no way to just select one,
      // so Alt+M could never arm it. That click is back to plain select
      // now; this is its replacement for "make the selected card the
      // Topic" -- same _sboardDrillInto the click and the drag-onto-
      // TOPIC-box gesture already use, just reading the same selection
      // Alt+M/Tab/Ctrl+Down/Ctrl+Up all share instead of firing on click.
      // Only makes sense for a Header or Subber -- a plain card has no
      // children to view as a Topic, so that's guarded with a toast
      // rather than silently making an always-empty board.
      if(k==='t' && e.altKey){
        e.preventDefault();
        if(!_sboardSelectedHeaderId || _sboardSelectedHeaderId===_SBOARD_TOPIC_SENTINEL){
          _sboardShowToast('Click a header or Subber first, then Alt+T.');
          return;
        }
        var topicRow=_sboardAllRowsById[_sboardSelectedHeaderId];
        if(!topicRow || topicRow.content_type!=='header'){
          _sboardShowToast('Only a header or Subber can become the Topic.');
          return;
        }
        _sboardDrillInto(topicRow);
        return;
      }
      // Alt+H / Alt+S, Sept 20 2026 (Master BB, Larry: "shortcut to view
      // card as Header or Topic... Alt-T = Topic, Alt-H = Header, Alt-S =
      // Subber"). Same selection/guard shape as Alt+T just above -- these
      // are its two siblings, rounding VIEW out to all three tiers a card
      // can be looked at: zoomed all the way in (Topic, Alt+T), one notch
      // out (Header, Alt+H), or nested back in its own Header (Subber,
      // Alt+S). None of these move a card -- Tab/Shift+Tab already own
      // actually restructuring the hierarchy; these only change which
      // tier the selection is being VIEWED at, same as Ctrl+Up/Page Up
      // already do, just landing on a named, predictable tier instead of
      // that gesture's "climb exactly one, whatever that lands on" rule.
      //
      // Alt+H reuses _sboardDrillUpFrom as-is (idea-storyboard-header.js)
      // -- for a nested Subber it climbs its own Header into view as the
      // Topic, which is exactly "now showing as a Header" from the
      // selected card's point of view. A card that's already top-level
      // has no shallower Header tier to land on, so this just says so
      // rather than silently promoting it all the way to Topic (that's
      // what Alt+T is for).
      if(k==='h' && e.altKey){
        e.preventDefault();
        if(!_sboardSelectedHeaderId || _sboardSelectedHeaderId===_SBOARD_TOPIC_SENTINEL){
          _sboardShowToast('Click a header or Subber first, then Alt+H.');
          return;
        }
        var hRow=_sboardAllRowsById[_sboardSelectedHeaderId];
        if(!hRow || hRow.content_type!=='header'){
          _sboardShowToast('Only a header or Subber can be viewed as a Header.');
          return;
        }
        if(String(hRow.cluster_id)===String(T2TShared.currentTopicId)){
          _sboardShowToast('Already viewing this as a Header — Alt+T makes it the Topic instead.');
          return;
        }
        _sboardDrillUpFrom(hRow);
        return;
      }
      // Alt+S is Alt+H's mirror: only meaningful for a top-level Header (a
      // nested Subber is already being viewed as one, nothing to do). It
      // climbs the BOARD's own Topic up one level -- same move
      // _sboardGoUpOneLevel does for the PARENT breadcrumb -- so the
      // selected Header now nests inside its own Header tile on the new,
      // shallower Topic, i.e. renders as a Subber. Inlined rather than
      // calling _sboardGoUpOneLevel directly because that helper clears
      // the selection first (right for a plain PARENT click, wrong here --
      // the whole point is to keep this same card selected, now one tier
      // further out, the same "stay selected through the climb" contract
      // _sboardDrillUpFrom already keeps for Alt+H/Ctrl+Up).
      if(k==='s' && e.altKey){
        e.preventDefault();
        if(!_sboardSelectedHeaderId || _sboardSelectedHeaderId===_SBOARD_TOPIC_SENTINEL){
          _sboardShowToast('Click a header or Subber first, then Alt+S.');
          return;
        }
        var sRow=_sboardAllRowsById[_sboardSelectedHeaderId];
        if(!sRow || sRow.content_type!=='header'){
          _sboardShowToast('Only a header or Subber can be viewed as a Subber.');
          return;
        }
        if(String(sRow.cluster_id)!==String(T2TShared.currentTopicId)){
          _sboardShowToast('Already viewing this as a Subber.');
          return;
        }
        if(!_sboardCanGoUpFromTopic()){
          _sboardShowToast('Already at the top of this board — no Header above to nest it under.');
          return;
        }
        var curTopicRow=_sboardAllRowsById[T2TShared.currentTopicId];
        var grandparentId=curTopicRow?(curTopicRow.cluster_id||null):null;
        var keepSelId=sRow.id;
        T2TShared.currentTopicId=grandparentId;
        T2TShared.filter=grandparentId;
        _sboardPersistLastTopic(grandparentId);
        _sboardSelectedHeaderId=keepSelId;
        _sboardSpinWhile(renderSeaBoard());
        return;
      }
      var mod=e.metaKey||e.ctrlKey;
      if(!mod) return;
      if(k==='z'){ e.preventDefault(); if(e.shiftKey) _sboardRedo(); else _sboardUndo(); return; }
    });
  }
  // Set true the first time this tab has done a real (network) render of
  // the Storyboard. Realtime-triggered renders (see _sboardRtSafeRefresh)
  // patch the changed row straight into _sboardAllRowsById and re-render
  // from that cache instead of re-fetching the whole account from
  // Supabase -- but only once there's something real in the cache to
  // render from. Aug 9 2026 (Supabase egress fix).
  // Set by 9711 (session.js, setIsxContext) after every render — lets the
  // shared DETAILS card compute an accurate "Current Location" breadcrumb
  // and header lookup when opened from 9711, instead of reading 9710's own
  // (often stale or empty) T2TShared.currentTopicId / _sboardAllRowsById.
  // Larry, July 18, 2026 ("'What do you want?' is no longer a project...
  // that isn't right").
  var _isxDetailCtx = null;
  var _sboardIdeaOrderByParent = {};
  // Subber order within their own Header, added Aug 3 2026 -- same idea
  // as _sboardIdeaOrderByParent just above, but for nested Header cards
  // (Subbers) instead of plain ideas. Lets dragging one Subber onto
  // another reorder them, the same way dragging a plain idea onto
  // another already reorders those.
  var _sboardSubberOrderByParent = {};
  // Aug 22 2026 (Larry: "sub-headers always cluster to the top... I want
  // to mix them into the story") -- the ONE real shared order for a
  // column's Subbers and plain cards together, per parent Header. Until
  // this, Subbers and cards each had their own independently-numbered
  // sequence (_sboardSubberOrderByParent / _sboardIdeaOrderByParent) and
  // always rendered as two stacked blocks, Subbers first -- no drag could
  // cross that line. This map is what dragging either kind now reorders
  // against, and what the column actually renders from (see renderGroup);
  // _sboardIdeaOrderByParent/_sboardSubberOrderByParent are still kept in
  // sync (as same-type subsets of this) purely for other, unrelated code
  // that only ever asks about one type (CLUSTER's own bucket count, the
  // top-level header promote/demote pair).
  var _sboardColumnOrderByParent = {};
  // Nov 13 2026: the order each group is SHOWN in (id lists), kept beside the real order. Differs from the real order only while that group's A-Z toggle is on.
  var _sboardDisplayOrderByParent = {};
  // Aug 3 2026 -- combined Subber+idea DISPLAY order per parent, used by
  // the ORDER # badge and the DETAILS card's order pill so the whole
  // visual column numbers 1,2,3... straight down with no repeats. As of
  // Aug 22 2026 this is simply set equal to _sboardColumnOrderByParent
  // each render (the real order now IS the display order) -- kept as its
  // own map since some callers still read it by this name.
  var _sboardCardOrderByParent = {};
  var _sboardChildCountById = {};
  // PLAN board support, Aug 26 2026 -- Larry: "duplicate a Project Idea
  // Board, put the card numbers on the front of the cards, make every
  // card without a verb pink," clarified to mean the real PLAN Storyboard
  // this dropdown already promised ("Planning Storyboard coming soon"):
  // picking PLAN now builds it, once, as a full copy of the current IDEA
  // project (see _sboardOpenOrCreatePlanBoard/_sboardDuplicateProjectAsPlan
  // below). _sboardIsPlanBoard is refreshed every render (see the
  // isAtProjectRoot block) from whatever project the traveler is
  // currently anywhere inside, so it stays right no matter how deep a
  // Header/Subber they've drilled into.
  var _sboardIsPlanBoard = false;
  // Oct 14 2026 -- STORY board (storyboard_kind 'SHARE' container). Refreshed every render next to _sboardIsPlanBoard. Never true together
  // with _sboardIsPlanBoard: a STORY board has none of a Plan's step numbers, times or checkmarks, it only has its own band label and color.
  var _sboardIsShareBoard = false;
  // Alphabetical header view -- Larry, Aug 3 2026: "If headers or subbers
  // are sorted alphabetically the order number does NOT change, allowing
  // to resort to number order." This is a pure DISPLAY toggle, never
  // written anywhere -- true means "showing A-Z instead of the real order."
  // Oct 17 2026 (A-Z feature): this is the BOARD card's own A-Z / CUSTOM toggle,
  // re-read from card-order.js (T2TCardOrder.sorts) on every render.
  var _sboardAlphaHeaderView = false;
  var _sboardLastRenderedTopicId = undefined;
  // Signal Flags, Aug 3 2026 -- Larry: "We use red hearts to mean I like
  // this one. What about a blue heart? or a yellow triangle with custom
  // meanings visible on hover? This option could be in every gear?"
  // Follow-up, when asked how far to take it: one shared library, usable
  // "anywhere a traveler makes a note or adds an idea." This reuses the
  // exact shape+color+meaning system already proven on the Briefing
  // Board (its own board-scoped briefing_board_keys) and on Shortcuts
  // (traveler-wide bookmark_keys) -- this one is modeled on Shortcuts'
  // traveler-wide scope (one shared custom_keys table, not tied to a
  // single board), same 6 shapes / 6 colors, 12-key-library-cap (raised from 6 Aug 4 2026 after the library merge) /
  // 3-keys-per-card-cap so the visual language matches everywhere it
  // shows up. The existing red heart is untouched, per Larry's explicit
  // call -- Signal Flags are a second, optional marker, not a
  // replacement.
