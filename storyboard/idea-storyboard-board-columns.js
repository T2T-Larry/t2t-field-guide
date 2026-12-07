/* ============================================================
   idea-storyboard-board-columns.js -- T2T Field Guide - IDEA STORYBOARD (9710)
   BOARD COLUMNS. The two column builders renderSeaBoard uses:
   _sboardRenderGroup (one Header column with its sub-headers and cards) and
   _sboardRenderLocalNewAdditions (the local NEW / Parking Lot column of a
   nested board). The A-Z letter column was retired Oct 17 2026 with the old
   ID Band A-Z button; a header's own A-Z toggle (card-order.js) now orders
   the cards in its column.

   Split out of idea-storyboard-screens.js on Oct 10, 2026 (screens.js
   split, step 2 of the plan on the Code Efficiency Maintenance card).
   These used to be closures nested inside renderSeaBoard. They only ever
   READ seven of its locals (the sizes, text-size multiplier and the two
   header lookup tables), so each function now takes an explicit context
   object (ctx) and unpacks those names in its first line; the bodies are
   otherwise moved unchanged. renderSeaBoard keeps same-named one-line
   wrappers, so none of its call sites changed.

   Like its sibling Idea Storyboard files this lives in the shared
   page-global scope (no wrapper, no namespace). Load order: anywhere
   before idea-storyboard-9710.js, which must load LAST in this family.
   ============================================================ */

function _sboardRenderGroup(ctx, headerRow, depth){
  var subHeadersOf=ctx.subHeadersOf, childrenOfHeader=ctx.childrenOfHeader, HEADER_W=ctx.HEADER_W, _tsMult=ctx._tsMult, HEADER_H=ctx.HEADER_H, SUBBER_W=ctx.SUBBER_W, SUBBER_H=ctx.SUBBER_H;
    var name=(window.IDBand?IDBand.rowName(headerRow):(headerRow.subject||headerRow.text_content))||'(untitled cluster)';
    var isReserved=(name==='Trash'||name==='Purpose'||name==='NEW'||name==='Parking Lot');
    // Parking Lot can take a new card just as freely as any content header —
    // it's specifically for ideas that don't relate to the current
    // TOPIC, so excluding it from the [+] made no sense. Purpose picked
    // up the same [+] on Aug 4, 2026 per Larry -- it's still a
    // one-statement header by default, but he wants the option to add
    // cards under it same as any other column. Aug 7 2026, Larry:
    // NEW gets the same [+] now too, same reasoning -- only Trash
    // stays excluded (off-limits, not a place to add anything to).
    var blocksNewSubbers=(name==='Trash');
    var straight=true;
    // WHO is in this column and in WHAT ORDER lives in controls/card-line.js (_sboardColumnMembers), shared with the card back's ORDER:
    //  - subbers and cards in ONE order, interleaved as dragged (Aug 22 2026, Larry: "mix them into the story");
    //  - a row with no order yet sorts last, oldest first (Oct 2 2026, Larry: "ALL NEW ADDITIONS need to start at the bottom");
    //  - an empty auto-made placeholder header (NEW / Parking Lot / "(name)") is not drawn at any depth; a card with a Subject never is one.
    // A-Z, when on, only changes the DISPLAY copy drawn below.
    var _members=_sboardColumnMembers(headerRow.id, {childrenOfHeader:childrenOfHeader, subHeadersOf:subHeadersOf}, _sboardChildCountById);
    var subs=_members.subs, directItems=_members.cards, combined=_members.line;
    _sboardBackfillSortOrder(combined);
    // Same-type subsets of the line above, kept in sync purely for
    // other code that only ever asks about one type (CLUSTER's own
    // bucket count, the top-level header promote/demote pair) -- see
    // the comment on _sboardColumnOrderByParent's declaration.
    _sboardIdeaOrderByParent[headerRow.id]=combined.filter(function(r){ return r.content_type!=='header'; }).map(function(r){ return r.id; });
    _sboardSubberOrderByParent[headerRow.id]=combined.filter(function(r){ return r.content_type==='header'; }).map(function(r){ return r.id; });
    _sboardColumnOrderByParent[headerRow.id]=combined.map(function(r){ return r.id; });
    // ORDER # display numbering, Aug 3 2026 -- Larry noticed "Long
    // Ideas has 2 number 1's": Subbers and plain idea/text cards
    // render in ONE shared vertical column. As of Aug 22 2026 this is
    // just the real combined order above -- no longer a display-only
    // concat that always put Subbers first regardless of how the
    // column was actually dragged into order.
    _sboardCardOrderByParent[headerRow.id]=combined.map(function(r){ return r.id; });
    var block=document.createElement('div');
    block.style.cssText='flex:0 0 auto;display:flex;flex-direction:column;width:'+HEADER_W+'px';
    block.setAttribute('data-col-id', headerRow.id);   // the open space below this column is its bottom (end of this file)
    var hd=document.createElement('button');
    // MASTER-level = a real top-level Topic, i.e. a direct child of the
    // hidden PROJECTS_ROOT row (_sboardIdeaStoryboardsRootId) -- NOT
    // cluster_id null. Since the Sept 2 2026 "IDEA STORYBOARDS
    // placement architecture" migration (header-data.js,
    // ensureIdeaStoryboardsRoot), real projects nest one level under
    // that hidden root; cluster_id null is reserved for the root row
    // itself, which never renders as a column here. (The isProjectRoot
    // check in _sboardHeaderQuickMenu -- !headerRow.cluster_id -- looks
    // like it predates that migration and may itself be stale, but
    // that's a separate thing to fix, not touched here.) Sept 27 2026.
    // Oct 3 2026: also true for a not-yet-swept true-root row (cluster_id
    // null, not the root itself, not a reserved bucket) so a header that
    // was just added at MASTER level is framed right away, not only
    // after the next reload migrates it under the root.
    var _isApexTopic=_sboardIdeaStoryboardsRootId && (String(headerRow.cluster_id)===String(_sboardIdeaStoryboardsRootId)
      || (!headerRow.cluster_id && String(headerRow.id)!==String(_sboardIdeaStoryboardsRootId) && !isReserved));
    hd.className='sc-pill named'+((subs.length||directItems.length) && !isReserved ? ' has-children':'')+(_isApexTopic?' apex-topic':'')+(String(_sboardSelectedHeaderId)===String(headerRow.id)?' sb-kbd-selected':'');
    hd.setAttribute('data-header-id', String(headerRow.id));
    // Sept 20 2026, Larry (Master BB do-h card: "Allow headers to
    // occupy 2 lines with larger type size") -- reverses the Sept 8
    // 2026 "DREAM PHASE should display on one line" decision above.
    // That oneLine:true forced a long name (e.g. two/three words) to
    // keep shrinking all the way down to the 8px floor just to avoid
    // ever wrapping -- Larry now wants the opposite trade: a 2-line
    // wrap is fine, so the type can stay bigger. oneLine dropped
    // (text-fit.js's normal per-word-width + height-budget check
    // takes over, same as every other tile on this board), and the
    // floor raised 8->12 so even a name that does need to shrink
    // still lands at a readable size rather than the old backstop.
    var hdFitSize=_sboardFitFontSize(name, Math.round(20*_tsMult), Math.round(12*_tsMult), HEADER_W-28, HEADER_H-14, 1.2, false, '700');   // Nov 20 2026: the band is always bold, so it is measured bold
    hd.style.cssText='position:relative;transform:none;display:flex;align-items:center;justify-content:center;flex-shrink:0;width:100%;height:'+(headerRow.tall_face?HEADER_H*2:HEADER_H)+'px;box-sizing:border-box;padding:6px 10px;font-family:inherit;font-size:'+hdFitSize+'px;font-weight:400;margin-bottom:2px;cursor:pointer;text-align:center;white-space:normal;word-break:break-word;line-height:1.2;border-radius:0'+(T2TColorLook.effective(headerRow)?';background:'+T2TColorLook.effective(headerRow):'');
    var _libRootLook=(typeof _sboardLibraryRootLook==='function')?_sboardLibraryRootLook(headerRow):null; // Oct 10 2026: LIBRARY column header matches its dark-gray cards
    if(_libRootLook){ hd.style.background=_libRootLook.bg; hd.style.color=_libRootLook.fg; }
    // Oct 10 2026 (Larry: carry the Library look over when the LIBRARY is viewed as a topic): its own column headers wear it too
    else { var _libChildLook=(typeof _sboardLibraryLook==='function')?_sboardLibraryLook(headerRow):null; if(_libChildLook){ hd.style.background=_libChildLook.bg; hd.style.color=_libChildLook.fg; } }
    _sboardPaintHeaderFace(hd, headerRow, name, Math.round(20*_tsMult), Math.round(12*_tsMult), HEADER_W-28, (headerRow.tall_face?HEADER_H*2:HEADER_H)-14, 1.2, {band:true});
    // Purpose used to have its own separate corner-flip editor; as of
    // July 17, 2026 it's treated exactly like any other header — same
    // dblclick-to-drill-in. Drilling in moved to drag-onto-TOPIC
    // (July 27, 2026); double-click is the color-options shortcut,
    // same as every other card, and is now the only way to open this
    // card -- the corner-flip triangle that used to sit alongside it
    // was removed Sept 6 2026 (Larry: "remove the gray corners flip
    // option from all cards. Just double click to open cards.").
    hd.addEventListener('dblclick', function(e){ e.stopPropagation(); openSbDetailToColor(headerRow); });
    // Click to select this header for the Tab/Shift+Tab and
    // Ctrl+Down/Ctrl+Up keyboard shortcuts (see wireSboardUndoKeyboard).
    // Aug 20 2026 (Larry: MOVE vs VIEW shortcuts).
    hd.addEventListener('click', function(e){
      if(_sboardSelectedHeaderId===headerRow.id) return;
      var prevId=_sboardSelectedHeaderId;
      _sboardSelectedHeaderId=headerRow.id;
      if(prevId){
        var prevEl=document.querySelector('[data-header-id="'+CSS.escape(String(prevId))+'"]');
        if(prevEl) prevEl.classList.remove('sb-kbd-selected');
      }
      hd.classList.add('sb-kbd-selected');
    });
    // ORDER # badge removed from the card front, Aug 20 2026 (Larry:
    // "remove card numbers from the front of the Idea Cards, leave on
    // back") -- see the matching note on the plain-card tile above.
// Person Assigned badge, Aug 9 2026 -- top-level column headers (this
// "hd" pill) are their own third rendering path, separate from both
// _sboardMakeTile (plain cards) and _sboardMakeHeaderStackTile
// (Subbers) -- missed the first time through, which is why "Website"
// and "Marketing" (both top-level headers) weren't showing a badge
// even though they were genuinely assigned. hd already has
// position:relative set above, same as front/tile do for the other
// two paths.
// Reinstated on PLAN boards only, Aug 26 2026 (Session 251, Larry:
// "every card needs a number on a planning board -- those are the
// steps!") -- top-level column headers (Purpose, CONTENT...)
// are their own render path (see the matching Person Assigned note
// just above), so they need their own badge call too, reading
// _sboardTopLevelOrder -- the one place that already tracks this
// row's real order, same source the drag-reorder math itself uses.
// TOPIC eyebrow on plan headers, like the BB card eyebrow (Larry, Oct 12 2026).
if(_sboardIsPlanBoard && headerRow.source_project_id && _sboardAllRowsById[headerRow.source_project_id]){
  var _eyeT=_sboardAllRowsById[headerRow.source_project_id];
  var _eyeN=IDBand.rowName(_eyeT);
  if(_eyeN){ hd.style.paddingTop='13px'; hd.style.boxSizing='border-box'; }
  if(_eyeN) hd.insertAdjacentHTML('afterbegin','<div class="sb-plan-eyebrow">'+_sboardEsc(_eyeN)+'</div>');
}
hd.insertAdjacentHTML('beforeend', _sboardAssignedBadgeHTML(headerRow));
hd.insertAdjacentHTML('beforeend', _sboardCornerHTML(_sboardTopLevelOrder, headerRow, 'header'));
hd.insertAdjacentHTML('beforeend', FGIdeaSchedule.frontHTML(headerRow));
hd.insertAdjacentHTML('beforeend', _sboardStepTimeBadgeHTML(headerRow, true));
// Bottom-left signal cluster: Lock, Signal Flags -- Aug 15 2026.
// Signal Flags were here since Aug 3 (Larry: "every card ... Larry
// wants it everywhere"), but Lock was never added to this
// particular render path (top-level column headers, this "hd"
// pill) even after Session 211 built the real Lock feature --
// Larry: "the header is not [showing locked]" on the Marketing
// header was this gap, not a data sync problem (checked the
// database directly: header and its linked Briefing card both
// show locked, in sync).
hd.insertAdjacentHTML('beforeend', _sboardSignalRowHTML(headerRow, {lock:true, flags:true}));
    // Locked no longer blocks dragging, Aug 25 2026 -- see the note
    // on _sboardMakeTile above. depth===0 stays: only the top-level
    // pill drags to reorder among its siblings here.
    if(depth===0){
      hd.draggable=true;
      hd.addEventListener('dragstart', function(e){ e.dataTransfer.setData('text/plain','header:'+headerRow.id); _sboardDraggingHeaderId=headerRow.id; });
      hd.addEventListener('dragend', function(){ _sboardDraggingHeaderId=null; });
    }
    // Three drop zones, Aug 3 2026 -- left/right edges reorder this
    // Header among its top-level siblings (unchanged); the middle
    // band now nests the dragged Header/Subber under THIS Header
    // instead of doing nothing, matching the reorder-vs-nest zoning
    // idea tiles already use. A plain idea dropped anywhere on this
    // pill still just files under this Header, same as before --
    // ideas don't have a "top level" to reorder into here.
    // Bright green, Aug 3 2026 -- Larry: "Make it a bright green to
    // saw it is OK to release header here." Was the same blue
    // (#2d7dff) used for the reorder line itself, which didn't read
    // as a go/no-go signal -- green is the conventional "this is a
    // valid drop, safe to let go" color (matching, e.g., a traffic
    // light) the same way red reads as "stop/danger," so it was the
    // more effective choice here over red.
    // Named (not anonymous) so the enlarged promote zone below can call
    // the exact same logic directly -- see the note there.
    function hdDragOver(e){
      e.preventDefault();
      var rect=hd.getBoundingClientRect();
      var frac=rect.width?(e.clientX-rect.left)/rect.width:0.5;
      // Oct 16 2026 (Larry: dragging the red headers into GOALS "would not
      // go"): the drops landed on the left/right thirds, which only reorder
      // -- the NEEDS PLAN headers just shuffled next to GOALS. The nest
      // zone was only the middle 40% with a thin 2px outline, easy to
      // miss. Edges are now 20% each (nest = middle 60%) and the nest cue
      // matches the thick green used on the card tiles, so "this will go
      // INSIDE" reads differently from the thin reorder line.
      if(frac<0.2){ hd.style.outline='none'; hd.style.boxShadow='inset 4px 0 0 0 #22c55e'; hd._dropSide='before'; }
      else if(frac>0.8){ hd.style.outline='none'; hd.style.boxShadow='inset -4px 0 0 0 #22c55e'; hd._dropSide='after'; }
      else { hd.style.boxShadow='0 0 0 9px rgba(34,197,94,.28)'; hd.style.outline='4px solid #22c55e'; hd._dropSide='nest'; }
    }
    function hdDragLeave(){ hd.style.boxShadow='none'; hd.style.outline='none'; hd._dropSide=null; }
    function hdDrop(e){
      e.preventDefault();
      var side=hd._dropSide||'before';
      hd.style.boxShadow='none'; hd.style.outline='none'; hd._dropSide=null;
      var raw=e.dataTransfer.getData('text/plain');
      if(!raw || raw==='sb-goup') return;
      if(raw.indexOf('header:')===0){
        var draggedHeaderId=raw.slice(7);
        if(String(draggedHeaderId)===String(headerRow.id)) return;
        if(side==='nest'){ _sboardMoveIntoHeader(raw, headerRow.id); }
        // Larry, Aug 3 2026: "unless this happens faster, we need the
        // clock to feedback that action is happening" -- a header
        // reorder rewrites sort_order on every visible header
        // sequentially (see _sboardReorderHeader), which is fast with
        // a handful of headers but genuinely takes a beat with a
        // full row of them, and the small #sc-status text alone was
        // easy to miss. Wrapping with the same pocket-watch spinner
        // every screen change already shows (_sboardSpinWhile) gives
        // it the same unmistakable "still working" feedback, with no
        // new UI to build.
        else { _sboardSpinWhile(_sboardReorderHeader(draggedHeaderId, headerRow.id, side==='after')); }
      } else {
        _sboardMoveIntoHeader(raw, headerRow.id);
      }
    }
    hd.addEventListener('dragover', hdDragOver);
    hd.addEventListener('dragleave', hdDragLeave);
    hd.addEventListener('drop', hdDrop);
    // Enlarged "promote to Header" target, Aug 26 2026 -- Larry:
    // dragging a Subber up towards the header row showed the correct
    // green "safe to release" cue, then it landed inside a
    // NEIGHBORING column's card list instead of promoting, because hd
    // above (the real "promote" target) is a slim strip compared to
    // the tall card list right below/beside it -- easy to miss by a
    // few pixels, especially crossing into an adjacent column on the
    // way up. This adds a CAPTURE-phase listener on the whole column
    // (fires before any card tile's own dragover/drop, so it can
    // intercept and swallow the event with stopPropagation before a
    // tile ever sees it) that treats a Header/Subber drag landing
    // anywhere in the top strip of THIS column -- not just precisely
    // on hd -- exactly like a drop on hd itself. _sboardDraggingHeaderId
    // (set on dragstart/cleared on dragend, since dragover can't read
    // the real payload) keeps this from ever affecting a plain idea
    // card drag, which should keep filing under whatever it's
    // actually dropped on, same as before.
    var PROMOTE_ZONE_H = HEADER_H + 56;
    function inPromoteZone(e){
      if(!_sboardDraggingHeaderId) return false;
      // Oct 23 2026 (Larry: a header could be moved beside a subheader but
      // never INTO it): the first subheader in a column sits inside this top
      // strip, so this catcher swallowed the drop before the subheader's own
      // three-zone drop (edges reorder, middle nests) ever saw it. A drag that
      // is over a subheader or card tile now belongs to that tile.
      if(e.target && e.target.closest && e.target.closest('.sc-stack-tile, .sc-tile')) return false;
      var rect=block.getBoundingClientRect();
      return (e.clientY - rect.top) <= PROMOTE_ZONE_H * (_sboardCam ? _sboardCam.getScale() : 1);
    }
    block.addEventListener('dragover', function(e){
      if(inPromoteZone(e)){ e.stopPropagation(); hdDragOver(e); }
      else if(hd._dropSide){ hdDragLeave(); }
    }, true);
    block.addEventListener('dragleave', function(e){
      if(hd._dropSide && !block.contains(e.relatedTarget)) hdDragLeave();
    }, true);
    block.addEventListener('drop', function(e){
      if(inPromoteZone(e)){ e.stopPropagation(); hdDrop(e); }
    }, true);
    block.appendChild(hd);
    if(directItems.length || subs.length || !blocksNewSubbers){
      var scroll=document.createElement('div');
      scroll.style.cssText='display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0 8px';
      // Renders in the ONE combined order now, Aug 22 2026 (Larry:
      // "mix them into the story") -- Subbers and cards interleaved
      // exactly as dragged, instead of two separate passes (all
      // Subbers, then all cards). The person filter still only ever
      // hides plain cards, never Subbers (structural, not something a
      // traveler is "assigned"), same as before -- just checked
      // per-item instead of pre-filtering a separate list.
      var _sbAllowedDirectIds={};
      _sboardFilterByPerson(directItems).forEach(function(r){ _sbAllowedDirectIds[r.id]=true; });
      // Oct 15 2026: a NEEDS PLAN card filed under this plan header is its GOAL, shown first (needs-plan-goals.js).
      if(!isReserved && typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard && window.T2TNeedsPlanGoals){
        var _goalHost=document.createElement('div');
        _goalHost.style.cssText='display:flex;flex-direction:column;align-items:center;gap:4px';
        scroll.appendChild(_goalHost);
        T2TNeedsPlanGoals.fillHeader(_goalHost, headerRow.id, SUBBER_W);
      }
      // A-Z (card-order.js column()): this header's own ALL headers choice, else the TOPIC's SUBBERS choice, orders its cards
      // for DISPLAY only. `combined` -- the real order the ORDER # badges and drag-reorder read from -- is never
      // touched. Purpose, NEW and Trash are left alone. The Inside popup uses this same rule, so a drag there and here agree.
      var _azOn=!!(window.T2TCardOrder && T2TCardOrder.column(headerRow.id, T2TShared.currentTopicId).on);
      var displayCombined=(_azOn && name!=='Trash' && name!=='Purpose' && name!=='NEW') ? T2TCardOrder.sorted(combined) : combined;
      _sboardDisplayOrderByParent[headerRow.id]=displayCombined.map(function(r){ return r.id; });
      displayCombined.forEach(function(r){
        if(r.content_type==='header'){ scroll.appendChild(_sboardMakeHeaderStackTile(r, SUBBER_W, SUBBER_H, straight)); }
        else if(_sbAllowedDirectIds[r.id]){ scroll.appendChild(_sboardMakeTile(r, SUBBER_W, straight, headerRow.id, SUBBER_H)); }
      });
      // Oct 10 2026 (MERGE BB INTO ONE TREE, step 2): read-only marker for any
      // Briefing Board tasks filed under this header. Hidden unless there are some.
      // Nov 8 2026 (Larry): NO TASKS on the VISION board, not even at the bottom of a column -- VISION is
      // "What do you want?" and the Briefing Board is all action. The marker stays on the other boards.
      var _onVisionBoard=(typeof _sboardBoardKindNow==='function') && _sboardBoardKindNow()==='IDEA';
      if(!isReserved && !_onVisionBoard && window.T2TTaskMarker){
        scroll.appendChild(window.T2TTaskMarker.makeTile(headerRow.id, HEADER_W));
      }
      // [+] under each header adds a new subber directly here — mirrors
      // the [+] after Parking Lot for headers. Parking Lot included now too (any
      // idea can land there, on-topic or not); Purpose joined them
      // Aug 4, 2026. NEW/Trash stay excluded.
      if(!blocksNewSubbers && !(window.FGLockRules && FGLockRules.holds(headerRow.id,'m'))){
        scroll.appendChild(_sboardMakeAddSubberTile(headerRow.id, SUBBER_W, SUBBER_H));
      }
      block.appendChild(scroll);
    }
    return block;
}

// Local "NEW" column for a nested (fractal) board — same visual
// treatment as renderGroup, but backed by directItems only (no sub-headers,
// since this bucket is specifically the uncategorized-items catch-all for
// whichever board is currently open). It's visually virtual — no children
// are ever filed under its own id — but it borrows color from the real
// per-level NEW row _sboardEnsureNewAdditionsHeader already ensures exists,
// so the color picker has something real to save to.
// Parking Lot as a computed view (Larry, Oct 10 2026): the column shows only while something is unfiled on this board.
// True = leave the column out. It always stays on: Plan boards (NEEDS PLAN goals are filled in after the paint),
// the Library's read-only view, and a board with no other headers yet (otherwise an empty topic would have no way to add its first card).
function _sboardParkingLotIsEmpty(row, directItems, childrenOfHeader, subHeadersOf, mergedRow){
  if(!row) return false;
  if(typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard) return false;
  if(directItems && directItems.length) return false;
  if(((childrenOfHeader||{})[row.id]||[]).length) return false;
  if(((subHeadersOf||{})[row.id]||[]).length) return false;
  var others=(mergedRow||[]).filter(function(h){ return h && h.id!==undefined && String(h.id)!==String(row.id); });
  if(!others.length) return false;
  return true;
}

function _sboardRenderLocalNewAdditions(ctx, directItems, parentIdForDrop, newRow){
  var HEADER_W=ctx.HEADER_W, HEADER_H=ctx.HEADER_H, _tsMult=ctx._tsMult, childrenOfHeader=ctx.childrenOfHeader, subHeadersOf=ctx.subHeadersOf, SUBBER_W=ctx.SUBBER_W, SUBBER_H=ctx.SUBBER_H;
    // Oct 4 2026, Larry: "the Parking Lot flashed into view and then
    // disappeared... still nothing under Parking Lot and no frame around
    // it." This column holds the open Topic's loose cards AND whatever is
    // filed under the Parking Lot header's own id, headers included
    // (Larry: "A header could be in a Parking Lot"). One rule, shared with
    // the card back's ORDER: _sboardLotMembers, controls/card-line.js.
    var _lnaLine=_sboardLotMembers(newRow, directItems, {childrenOfHeader:childrenOfHeader, subHeadersOf:subHeadersOf});
    // Remembered under both ids the cards in this column hang from, so their ORDER # badge and a drag within the column see the whole line.
    var _lnaIds=_lnaLine.map(function(r){ return r.id; });
    [parentIdForDrop, newRow && newRow.id].forEach(function(key){
      if(!key) return;
      _sboardColumnOrderByParent[key]=_lnaIds;
      _sboardCardOrderByParent[key]=(typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard) ? [] : _lnaIds;   // a PLAN's Parking Lot cards are not steps
    });
    var _lnaAz=window.T2TCardOrder ? T2TCardOrder.column(newRow && newRow.id, parentIdForDrop, true) : {on:false};
    // A-Z (card-order.js column()): display only, the same rule as every other column.
    var _lnaCards=_lnaAz.on ? T2TCardOrder.sorted(_lnaLine) : _lnaLine;
    [parentIdForDrop, newRow && newRow.id].forEach(function(key){ if(key) _sboardDisplayOrderByParent[key]=_lnaCards.map(function(r){ return r.id; }); });
    var block=document.createElement('div');
    block.style.cssText='flex:0 0 auto;display:flex;flex-direction:column;width:'+HEADER_W+'px';
    // The same bottom-of-column drop as every other column (end of this file). The Parking Lot's cards hang from either of two ids.
    if(parentIdForDrop) block.setAttribute('data-col-id', parentIdForDrop);
    if(newRow) block.setAttribute('data-col-lot', newRow.id);
    var hd=document.createElement('div');
    var _lnaApex=!!(newRow && _sboardIdeaStoryboardsRootId && String(newRow.cluster_id)===String(_sboardIdeaStoryboardsRootId));
    hd.className='sc-pill named'+(_lnaApex?' apex-topic':'');
    // Plain "NEW" everywhere, matching the Briefing Board's NEW column
    // — Aug 7 2026, Larry. Used to read "[Topic] Ideas" (e.g. "Website
    // Ideas") whenever a Topic was open, on the reasoning that loose
    // ideas here aren't necessarily freshly typed. Larry wanted one
    // consistent label across every storyboard instead of that.
    //
    // Superseded Aug 25 2026, Larry: this hardcoded label is why
    // FG-fix-20260825a/b's landing-zone renaming never showed up on
    // screen even though it was correctly renaming the real header
    // row underneath (confirmed live -- the row's name in the
    // database was right, this label just never looked at it). Now
    // reads the real row's own name when there is one, falling back
    // to the classic "NEW" only when there genuinely isn't a row to
    // read from yet (e.g. mid-creation).
    var localLabel=(newRow && newRow.text_content) ? newRow.text_content : 'Parking Lot';
    // oneLine:true, Sept 8 2026 -- same one-line preference as the
    // ordinary column header pill just above, so a renamed NEW
    // bucket (e.g. "(Dream Phase)") reads the same way.
    hd.style.cssText='position:relative;transform:none;display:flex;align-items:center;justify-content:center;flex-shrink:0;width:100%;height:'+HEADER_H+'px;box-sizing:border-box;padding:6px 10px;font-family:inherit;font-size:'+_sboardFitFontSize(localLabel,Math.round(20*_tsMult),Math.round(8*_tsMult),HEADER_W-28,HEADER_H-14,1.2,true)+'px;font-weight:400;margin-bottom:2px;cursor:pointer;text-align:center;white-space:normal;word-break:break-word;line-height:1.2;border-radius:0'+(newRow&&T2TColorLook.effective(newRow)?';background:'+T2TColorLook.effective(newRow):'');
    if(newRow){ _sboardPaintHeaderFace(hd, newRow, localLabel, Math.round(20*_tsMult), Math.round(12*_tsMult), HEADER_W-28, HEADER_H-14, 1.2, {band:true}); }
    else{ hd.textContent=localLabel; }
    if(newRow){
      // Drilling in moved to drag-onto-TOPIC (July 27, 2026); double-click
      // is the color-options shortcut, same as every other card, and is
      // now the only way to open this card -- the corner-flip triangle
      // that used to sit alongside it was removed Sept 6 2026 (Larry:
      // "remove the gray corners flip option from all cards. Just
      // double click to open cards.").
      hd.addEventListener('dblclick', function(e){ e.stopPropagation(); openSbDetailToColor(newRow); });
    }
    // Locked no longer blocks dragging, Aug 25 2026 -- see the note
    // on _sboardMakeTile above.
    if(newRow){
      hd.draggable=true;
      hd.addEventListener('dragstart', function(e){ e.dataTransfer.setData('text/plain','header:'+newRow.id); _sboardDraggingHeaderId=newRow.id; });
      hd.addEventListener('dragend', function(){ _sboardDraggingHeaderId=null; });
    }
    // Same bright green as the main header drop zones above, Aug 3
    // 2026 -- keeps NEW's own reorder feedback consistent with every
    // other header pill's.
    hd.addEventListener('dragover', function(e){
      e.preventDefault();
      var rect=hd.getBoundingClientRect();
      var frac=rect.width?(e.clientX-rect.left)/rect.width:0.5;
      hd.style.outline='none';
      hd.style.boxShadow = (frac<0.5) ? 'inset 4px 0 0 0 #22c55e' : 'inset -4px 0 0 0 #22c55e';
      hd._dropSide = (frac<0.5) ? 'before' : 'after';
    });
    hd.addEventListener('dragleave', function(){ hd.style.boxShadow='none'; hd._dropSide=null; });
    hd.addEventListener('drop', function(e){
      e.preventDefault();
      var side=hd._dropSide||'before';
      hd.style.boxShadow='none'; hd._dropSide=null;
      var raw=e.dataTransfer.getData('text/plain');
      if(!raw||raw==='sb-goup') return;
      if(raw.indexOf('header:')===0){
        if(newRow) _sboardSpinWhile(_sboardReorderHeader(raw.slice(7), newRow.id, side==='after'));
      } else {
        _sboardMoveCard(raw, parentIdForDrop);
      }
    });
    block.appendChild(hd);
    // Oct 15 2026: NEEDS PLAN cards are the GOALs of this plan; shown first in the Parking Lot (see needs-plan-goals.js).
    if(typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard && window.T2TNeedsPlanGoals){
      var _npRow=_sboardAllRowsById[T2TShared.currentTopicId], _npSrc=_npRow ? _sboardPlanSourceFor(_npRow) : null;
      if(_npSrc){
        var _npHost=document.createElement('div');
        _npHost.style.cssText='display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 0 2px';
        block.appendChild(_npHost);
        T2TNeedsPlanGoals.fill(_npHost, _npSrc.id, SUBBER_W);
      }
    }
    // Aug 7 2026, Larry: NEW should be able to take a new idea directly,
    // same [+] every other header gets (mirrors renderGroup's own
    // !blocksNewSubbers tile below) -- not just something things land
    // in by sliding down or being demoted. Scroll section now always
    // renders (even with zero items yet) so the [+] has somewhere to
    // sit; only a locked NEW row (shouldn't normally happen) hides it.
    if(_lnaCards.length || (newRow && !(window.FGLockRules && FGLockRules.holds(newRow.id,'m')))){
      var scroll=document.createElement('div');
      scroll.style.cssText='display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0 8px';
      var _lnaAllowed={}; _sboardFilterByPerson(_lnaCards.filter(function(r){ return r.content_type!=='header'; })).forEach(function(r){ _lnaAllowed[r.id]=true; });
      _lnaCards.forEach(function(item){
        if(item.content_type==='header'){ scroll.appendChild(_sboardMakeHeaderStackTile(item, SUBBER_W, SUBBER_H, true)); }
        else if(_lnaAllowed[item.id]){ scroll.appendChild(_sboardMakeTile(item, SUBBER_W, true, (item.cluster_id||parentIdForDrop), SUBBER_H)); }
      });
      if(newRow && !(window.FGLockRules && FGLockRules.holds(newRow.id,'m'))){
        scroll.appendChild(_sboardMakeAddSubberTile(parentIdForDrop, SUBBER_W, SUBBER_H));
      }
      block.appendChild(scroll);
    }
    return block;
}

// Dec 7 2026 (Larry: "tried to move CUSTOM to bottom of a column but it would not move"): a column ends right under its last card, so the open
// space below it took no drop. A card or header dragged from the board and released there now lands at the bottom of that column.
(function(){
  var dragging=false, bar=null;
  function hideBar(){ if(bar){ bar.remove(); bar=null; } }
  function columnBelow(e){
    var t=e.target;
    if(!dragging || !t || !t.closest) return null;
    // The Inside popup holds one column of its own; the space under it inside the popup is that column's bottom too.
    var peek=t.closest('.sc-peek-card');
    var wrap=peek ? peek.querySelector('#sb-peek-body') : document.getElementById('sc-groups-wrap');
    if(!wrap) return null;
    // Only the bare board or a column's own empty parts. Cards, popups, the trash and the like keep their own drops.
    if(!(t.contains(wrap) || t===wrap || (wrap.contains(t) && (peek || t.closest('[data-col-id]'))))) return null;
    var cols=wrap.querySelectorAll('[data-col-id]');
    for(var i=0;i<cols.length;i++){
      var r=cols[i].getBoundingClientRect();
      if(!peek && (e.clientX<r.left || e.clientX>r.right)) continue;
      var tiles=cols[i].querySelectorAll('.sc-tile, .sc-stack-tile');
      var bottom=tiles.length ? tiles[tiles.length-1].getBoundingClientRect().bottom
        : cols[i].firstElementChild.getBoundingClientRect().bottom+56*(r.width/(cols[i].offsetWidth||r.width));
      if(e.clientY>bottom) return {id:cols[i].getAttribute('data-col-id'), lot:cols[i].getAttribute('data-col-lot'), left:r.left, width:r.width, bottom:bottom};
    }
    return null;
  }
  document.addEventListener('dragstart', function(e){ var t=e.target; dragging=!!(t && t.closest && t.closest('#sc-groups-wrap, #sb-peek-body')); }, true);
  document.addEventListener('dragend', function(){ dragging=false; hideBar(); }, true);
  document.addEventListener('dragover', function(e){
    var col=columnBelow(e);
    if(!col){ hideBar(); return; }
    e.preventDefault();
    if(!bar){ bar=document.createElement('div'); bar.style.cssText='position:fixed;height:7px;background:#22c55e;pointer-events:none;z-index:9999'; document.body.appendChild(bar); }
    bar.style.left=col.left+'px'; bar.style.width=col.width+'px'; bar.style.top=col.bottom+'px';
  }, true);
  document.addEventListener('drop', function(e){
    var col=columnBelow(e); hideBar();
    if(!col) return;
    var raw=e.dataTransfer.getData('text/plain');
    if(!raw || raw==='sb-goup') return;
    var id=raw.indexOf('header:')===0 ? raw.slice(7) : raw;
    // In the Parking Lot a header, and any card already filed under the lot's own header, stays filed there.
    var into=col.id;
    if(col.lot && (raw.indexOf('header:')===0 || String((_sboardAllRowsById[id]||{}).cluster_id)===String(col.lot))) into=col.lot;
    // A header never goes into its own column or into one of its own children.
    var up=into, guard=0;
    while(up && guard++<200){ if(String(up)===String(id)) return; up=(_sboardAllRowsById[up]||{}).cluster_id; }
    e.preventDefault(); e.stopPropagation(); dragging=false;
    _sboardReorderOrMoveColumnItem(id, null, into, true);
  }, true);
})();
