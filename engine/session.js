/* ============================================================
   session.js — T2T Field Guide · ISB SESSION (1014, was 9711, formerly
   TOPIC IDEAS / "Idea Session", 9215). Renumbered from 9711 to 1014 on
   Aug 9 2026 -- moved out of the 9700s Storyboard-family block into the
   Dream Phase 1000s sequence, right after ISB itself (1010).

   Split out of sea-of-ideas.js on July 17, 2026 (Session 118).
   Behavior is UNCHANGED — this is a structural split, not a rebuild.
   9711 renamed SESSION this same session (was TOPIC IDEAS) to match
   "session view" language already used on 9710.

   Loads THIRD (last) of the three ISB files — composes the final
   window.T2TSea public API (what backpack.js calls) out of pieces
   from all three files, since by load time T2TShared, T2TMedia, and
   T2TStoryboard all already exist.

   Part of the three-file ISB split:
     idea-media-shared.js    (loads FIRST)
     idea-storyboard-9710.js (loads SECOND)
     session.js              (loads THIRD — this file)

   Exposes window.T2TSession = { toggleFullscreen } for
   idea-storyboard-9710.js to call, and composes window.T2TSea
   (openTrash, openBoard, openIdeaCapture, getCurrentBoardContext,
   getDefaultHeaderId, resolveOEmbed) for backpack.js to call.
   ============================================================ */

(function(){

  var T2TShared = window.T2TShared;

  /* ============================================================
     IDEA SESSION (9215) — Logged July 8, 2026.
     Replaces 9210 as the default CREATE-mode entry point. Same
     `ideas` table, same cluster_id targeting, same save functions
     (_ideaSaveCard / _ideaSaveLinkCard / _ideaSaveImageFile) as the
     legacy 9210-9214 family — this screen is a new front end on top
     of proven, already-working save logic, not a parallel system.

     PARENT / TOPIC / HEADER ladder: any header can become a Topic
     ("View as Topic" — same verb, works from HEADER to descend or
     from PARENT to climb back up). At the project apex there is no
     PARENT, but the slot is always rendered (blank), never removed,
     so the toolbar's shape stays identical whether you're deep in a
     Topic or sitting at the top — this is what lets CREATE and SHAPE
     (once built) share one "where am I" position.

     HEADER always defaults to New (= the current Topic's own id as
     cluster_id, the existing NEW convention) — leaving it
     alone or explicitly choosing New are the same save target.

     Legacy 9210-9214 screens are left completely intact and still
     reachable (s-idea's "Add an Idea" trivia link, and as a fallback
     if window.T2TSea.openIdeaCapture is ever unavailable) — nothing
     about them is removed by this addition.
     ============================================================ */

  var _isxStart = null;
  var _isxWired = false;
  var _isxExpanded = {};        // compass: which collapsed sibling groups were opened

  function _isxCurrentTopicId(){ return T2TShared.isxPath && T2TShared.isxPath.length ? T2TShared.isxPath[T2TShared.isxPath.length-1].id : null; }
  // Nov 13 2026 (Larry: "SEA OF IDEAS is a board type, so any topic can have a SEA board"): the Sea's cards live under the Topic's own Sea
  // container (T2TData.ensureSeaHome), not loose on the Topic and not inside VISION's Parking Lot. The container id is looked up once per Topic
  // (_isxEnsureSeaHome, run before every render) and kept in T2TShared.isxSeaHome; until then, or for another Topic, this falls back to the Topic.
  function _isxSeaHomeIdNow(){
    var t=_isxCurrentTopicId(), h=T2TShared.isxSeaHome;
    return (h && t && String(h.topicId)===String(t)) ? h.id : null;
  }
  async function _isxEnsureSeaHome(){
    var t=_isxCurrentTopicId();
    if(!t || !window.T2TData || !T2TData.ensureSeaHome) return;
    if(_isxSeaHomeIdNow()) return;
    var id=await T2TData.ensureSeaHome(t);
    T2TShared.isxSeaHome=id ? {topicId:t, id:id} : null;
  }
  function _isxCurrentClusterId(){ return T2TShared.isxHeaderId || _isxSeaHomeIdNow() || _isxCurrentTopicId(); }
  function _isxLocationLabel(){
    if(!T2TShared.isxPath) return '';
    return T2TShared.isxPath.map(function(p){return p.text;}).join(' \u203a ')+' \u2014 '+T2TShared.isxHeaderLabel;
  }

  // 9711 lock (July 13, 2026): no Header rung on this screen at all — every
  // save targets the current Topic's own NEW/Ideas bucket. T2TShared.isxHeaderId is
  // kept as a variable only because _isxCurrentClusterId() reads it, but it
  // is now permanently null; the old dropdown/"View as Topic"-from-Header
  // mechanism that used to set it has been removed below.
  async function _isxPersistLastTopic(){
    try{
      if(window.T2TData && window.T2TData.setLastInputTopic && T2TShared.isxPath && T2TShared.isxPath.length){
        var projId=T2TShared.isxPath[0].id;
        await window.T2TData.setLastInputTopic(projId, _isxCurrentTopicId());
        // Larry, August 1 2026 (second report): "closed Field Guide but
        // it reopened to Wish Tank again" — see _ideaRememberProject in
        // idea-media-shared.js; Session's own resume needs to feed the
        // same device-local "last active project" the desk's Idea Board
        // button now reads.
        if(window.T2TMedia && window.T2TMedia.rememberProject) window.T2TMedia.rememberProject(projId);
      }
    }catch(e){ console.warn('Persist last Input topic failed:', e); }
  }

  async function _isxInit(ctx){
    if(!T2TShared.isxPath){
      var wt=await T2TMedia.ensureWishTank();
      if(!wt || !wt.id){
        // Wish Tank lookup failed (auth/Supabase not ready yet) — retry once
        // after a short delay rather than silently proceeding with a null id,
        // which was creating orphaned root-level Purpose/NEW headers.
        await new Promise(function(r){ setTimeout(r,400); });
        wt=await T2TMedia.ensureWishTank();
      }
      if(!wt || !wt.id){
        console.error('Idea capture: Wish Tank unavailable, aborting init', wt&&wt.error);
        throw new Error('Wish Tank unavailable: '+(wt&&wt.error?wt.error:'unknown'));
      }
      T2TShared.isxPath=[{id:wt.id, text:'Wish Tank'}];
      // Sticky state, manual reset only (locked July 13, 2026) — resume
      // wherever this project's Input was last pointed, rather than always
      // reopening at the project apex. Only applies to the plain 💡
      // shortcut (no explicit ctx.boardId passed in).
      if(!ctx || !ctx.boardId){
        try{
          if(window.T2TData && window.T2TData.getLastInputTopic && window.T2TData.ancestorChain){
            // Oct 7 2026 (Larry: "refresh did not return to the import board but to the Wish Tank"): _isxPersistLastTopic saves the last topic on
            // whichever project the traveler was IN (here MASTER), but this read always asked Wish Tank's own row -- so any board outside Wish Tank
            // was forgotten on reload. Ask the remembered project first, same as the desk's resume path (_ideaOpenBoardResume).
            var _resumeProj=(window.T2TMedia && T2TMedia.recallProject && T2TMedia.recallProject()) || wt.id;
            var lastId=await window.T2TData.getLastInputTopic(_resumeProj);
            if(!lastId && _resumeProj!==wt.id) lastId=await window.T2TData.getLastInputTopic(wt.id);
            if(lastId){
              var chain=await window.T2TData.ancestorChain(lastId);
              if(chain && chain.length) T2TShared.isxPath=chain;
            }
          }
        }catch(e){ console.warn('Resume last Input topic failed:', e); }
      }
    }
    if(ctx && ctx.boardId){
      var boards=await T2TData.topLevelBoards();
      var match=boards.filter(function(b){ return String(b.id)===String(ctx.boardId); })[0];
      T2TShared.isxPath=[{id:ctx.boardId, text: match?((window.IDBand?IDBand.rowName(match):(match.subject||match.text_content))):'Board'}];
    }
    T2TShared.isxHeaderId = null;
    T2TShared.isxHeaderLabel='New';
    if(!_isxStart) _isxStart=Date.now();
  }

  async function renderIdeaSession(){
    var fgr=document.getElementById('fg-root');
    if(fgr) fgr.classList.add('isx-full');
    // Backpack 💡 means "add an idea," not "show me the board" — Locked
    // July 18, 2026. Captured before ideaCaptureCtx gets nulled below.
    var _isxWantAutoOpen = !!(T2TShared.ideaCaptureCtx && T2TShared.ideaCaptureCtx.autoOpenCapture);
    // An explicit ctx (boardId, optionally headerId) — e.g. the Storyboard's
    // own [+] controls — always wins over whatever Session View happened
    // to already be resting on from an earlier visit. Before this fix, a
    // stale T2TShared.isxPath from a prior visit made the "sticky resume" behavior
    // silently override an explicit "add to this exact header" request,
    // landing on the wrong board/header entirely. Locked July 16, 2026.
    if(T2TShared.ideaCaptureCtx && T2TShared.ideaCaptureCtx.boardId){
      try{
        var _explicitChain=(window.T2TData && window.T2TData.ancestorChain) ? await window.T2TData.ancestorChain(T2TShared.ideaCaptureCtx.boardId) : null;
        if(_explicitChain && _explicitChain.length){ T2TShared.isxPath=_explicitChain; }
        else {
          var _explicitRow=await _isxFetchRow(T2TShared.ideaCaptureCtx.boardId);
          T2TShared.isxPath=[{id:T2TShared.ideaCaptureCtx.boardId, text:_explicitRow?(((window.IDBand?IDBand.rowName(_explicitRow):(_explicitRow.subject||_explicitRow.text_content)))||'(untitled)'):'(untitled)'}];
        }
        if(T2TShared.ideaCaptureCtx.headerId){
          var _explicitHeaderRow=await _isxFetchRow(T2TShared.ideaCaptureCtx.headerId);
          T2TShared.isxHeaderId=T2TShared.ideaCaptureCtx.headerId;
          T2TShared.isxHeaderLabel=_explicitHeaderRow?((window.IDBand?IDBand.rowName(_explicitHeaderRow):(_explicitHeaderRow.subject||_explicitHeaderRow.text_content))||'(untitled)'):'New';
        } else {
          T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
        }
      }catch(e){ console.warn('Explicit idea-capture ctx failed, falling back to normal init:', e); }
    }
    if(!T2TShared.isxPath){
      try{
        await _isxInit(T2TShared.ideaCaptureCtx);
      }catch(e){
        console.error('renderIdeaSession init failed', e);
        if(fgr){
          var err=document.createElement('div');
          err.style.cssText='position:fixed;bottom:16px;left:16px;right:16px;background:#5a1a1a;color:#fff;font-size:calc(12px * var(--fg-text-scale,1));padding:8px 12px;border-radius:8px;z-index:9999';
          err.textContent='Could not open ISB — try again in a moment.';
          fgr.appendChild(err);
          setTimeout(function(){ err.remove(); }, 4000);
        }
        T().returnToMG();
        return;
      }
    }
    T2TShared.ideaCaptureCtx=null;
    if(window.T2TWish) T2TWish.visit();   // a new visit: ideas hearted last time have moved to the Wish Tank
    // The ID Band has to be wired BEFORE the first paint, or that paint is a
    // silent no-op and TOPIC stays on its "—" placeholder (init is idempotent).
    if(window.T2TSeaIdBand) T2TSeaIdBand.init({labelFor:_isxLabel, goToTopic:_isxGoToTopic, fetchRow:_isxFetchRow, toast:_isxShowToast});
    await _isxRenderLadder();
    await _isxRenderBoard();
    var pnInit=document.getElementById('isx-pagenum'); if(pnInit) pnInit.textContent='1014'; // renumbered from 9711, Aug 9 2026
    if(!_isxWired){
      _isxWired=true;
      // ID Band (sea-id-band.js), Sept 29 2026 -- the same band as every other
      // board; this hands it what is specific to this screen.
      if(window.T2TSeaIdBand) T2TSeaIdBand.init({labelFor:_isxLabel, goToTopic:_isxGoToTopic, fetchRow:_isxFetchRow, toast:_isxShowToast});
      T().wire('isx-idea-btn', _isxOpenIdeaCaptureHere);
      T().wire('isx-empty', _isxOpenIdeaCaptureHere);
      var emptyBtn=document.getElementById('isx-empty');
      if(emptyBtn) emptyBtn.addEventListener('dblclick', function(e){ e.stopPropagation(); });   // not the board's background picker
      T().wire('isx-gear-btn', _isxOpenGearMenu);
      // RULES button moved off 9711's header onto 1170 (Idea Input card)
      // itself, July 18, 2026 — ground rules apply to the act of capturing
      // an idea, not to viewing/managing the board. See idea-capture.js.
      T().wire('isx-compass-btn', _isxOpenStoryboardView);
      // VIEW button — click reveals the one other option (Storyboard),
      // closes again on an outside click. Larry, August 1 2026: "we
      // should just see Storyboard [or Session] ... click on it to see
      // option to switch."
      T().wire('isx-view-btn', function(e){
        e.stopPropagation();
        var m=document.getElementById('isx-view-menu');
        if(m) m.classList.toggle('open');
      });
      FGPopup.lists(function(){
        var menu=document.getElementById('isx-view-menu');
        return !!(menu && menu.classList.contains('open') && menu.getClientRects().length);
      }, function(e){
        var wrap=document.getElementById('isx-view-wrap');
        var menu=document.getElementById('isx-view-menu');
        if(wrap && menu && menu.classList.contains('open') && !wrap.contains(e.target)) menu.classList.remove('open');
      });
      // Oct 21 2026: the X is now the HOME button -- straight to the T2T HUB (desktop).
      T().wire('isx-end-btn', function(){ T().goHome(); });
      // PROJECT — July 14, 2026: was display-only/inert on this screen;
      // now a real lateral jump between top-level projects, same intent
      // as 9710's own PROJECT chrome, but isx-scoped (updates T2TShared.isxPath,
      // not T2TShared.currentTopicId) since 9710's openProjectSwitcher()
      // is hardwired to Storyboard-only state.
      T().wire('isx-project-hit', _isxOpenProjectSwitcher);
      // TOPIC — July 14, 2026: same lateral-jump idea as PROJECT above,
      // but among siblings under the current PARENT instead of top-level
      // projects. Reachable at all times, including while the Idea Input
      // card is open on top of the board (see the isx-popup-layer nesting
      // note above — the header row is never covered by a popup).
      // Single click opens the Topic switcher; double-click opens Topic's
      // own DETAILS back (notes, etc.), same job a corner-flip triangle
      // used to do here before it was removed Sept 6 2026 (Larry: "remove
      // the gray corners flip option from all cards. Just double click to
      // open cards."). Same click/dblclick disambiguation
      // _isxMakeHeaderStackTile already uses elsewhere on this screen: the
      // single-click action waits in a short timer so a second click
      // arriving inside that window cancels it instead of firing both.
      (function(){
        var topicBoxEl=document.getElementById('isx-topic-box');
        if(!topicBoxEl) return;
        // Single click now opens the TOPIC pyramid (sea-id-band.js), same as
        // every other board's ID Band; the old sibling-list switcher
        // (_isxOpenTopicSwitcher) is retired in place, not deleted.
        var topicClickTimer=null;
        topicBoxEl.addEventListener('dblclick', function(e){
          e.stopPropagation();
          if(topicClickTimer){ clearTimeout(topicClickTimer); topicClickTimer=null; }
          var cur=T2TShared.isxPath[T2TShared.isxPath.length-1];
          if(!cur||!cur.id) return;
          _isxFetchRow(cur.id).then(function(row){ if(row) T2TStoryboard.openDetail(row); });
        });
      })();
      // Keyboard shortcuts (Ctrl/Cmd+Z/Shift+Z, C/V, D, A, Delete/
      // Backspace) — only while 9711 is the active screen, and never
      // while focus is in a real text field (typing in Idea Input,
      // DETAILS notes, rename dialogs, etc. must behave normally).
      // July 18, 2026.
      document.addEventListener('keydown', function(e){
        var screen=document.getElementById('s-idea-session');
        if(!screen || !screen.classList.contains('active')) return;
        var tag=(e.target&&e.target.tagName||'').toLowerCase();
        if(tag==='input'||tag==='textarea'||(e.target&&e.target.isContentEditable)) return;
        // Sept 2026, Larry: "shortcut keystroke to open an input card
        // ... Ctrl-N?" -- built as Alt+N instead, same reasoning as the
        // Briefing Board's own Alt+N (briefing-board-ops.js) and
        // backpack.js's Alt+C: Ctrl+N is grabbed by every major browser
        // for its own New Window before page JS ever sees it, Alt+N
        // isn't reserved anywhere. e.code so Mac's Option+N (a
        // different typed character depending on layout) doesn't
        // matter. Opens the same Idea Input the 💡 button opens here,
        // targeted at whichever header this canvas is currently
        // focused on.
        if(e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code==='KeyN'){ e.preventDefault(); _isxOpenIdeaCaptureHere(); return; }
        var mod=e.metaKey||e.ctrlKey;
        if(mod){
          var k=e.key.toLowerCase();
          if(k==='z'){ e.preventDefault(); if(e.shiftKey) _isxRedo(); else _isxUndo(); return; }
          if(k==='y'){ e.preventDefault(); _isxRedo(); return; }
          if(k==='c'){ e.preventDefault(); _isxCopySelected(); return; }
          if(k==='v'){ e.preventDefault(); _isxPasteClipboard(); return; }
          if(k==='d'){ e.preventDefault(); _isxDuplicateSelected(); return; }
          if(k==='a'){ e.preventDefault(); _isxSelectAll(); return; }
          return;
        }
        if(e.key==='Delete' || e.key==='Backspace'){ e.preventDefault(); _isxTrashSelected(); }
      });
      var board=document.getElementById('isx-board');
      if(board) board.addEventListener('dblclick', function(e){
        if(e.target.closest('.isx-tile')) return;
        T2TStoryboard.openBoardBgPicker();
      });
      // Header band is the same single color as the board now (see
      // _sboardApplyBoardBg) — double-click there opens the same picker
      // as double-clicking the board itself. Larry, August 1 2026.
      var isxHeaderAreaEl=document.getElementById('isx-header-area');
      if(isxHeaderAreaEl) isxHeaderAreaEl.addEventListener('dblclick', function(e){
        if(e.target===isxHeaderAreaEl || e.target.id==='isx-idn') T2TStoryboard.openBoardBgPicker();
      });
      var lassoCanvas=document.getElementById('isx-canvas');
      // Infinite canvas camera (board-canvas-camera.js), Sept 29 2026: wheel
      // zoom + background-drag pan over this same canvas. Lasso moved to
      // Shift+drag to make room for pan (see _isxWireLasso). If the camera
      // file ever fails to load, the board falls back to native scrolling.
      if(lassoCanvas && window.T2TCanvasCamera){
        T2TCanvasCamera.attach({
          board:document.getElementById('isx-board'),
          scroller:document.getElementById('isx-canvas-scroll'),
          canvas:lassoCanvas,
          onBackgroundClick:_isxClearSelection
        });
      }
      // Triple-click PARENT to reveal the page number badge — same
      // convention as 9710's own sc-parent-hit trick.
      (function(){
        var clicks=0, timer=null;
        var hit=document.getElementById('isx-topic-box');
        if(hit) hit.addEventListener('click', function(){
          clicks++;
          if(timer) clearTimeout(timer);
          timer=setTimeout(function(){ clicks=0; }, 600);
          if(clicks>=3){
            clicks=0;
            var pn=document.getElementById('isx-pagenum');
            if(pn){ pn.style.opacity='1'; setTimeout(function(){ pn.style.opacity='0'; }, 2000); }
          }
        });
      })();
    }
    if(_isxWantAutoOpen) _isxOpenIdeaCaptureHere();
  }

  // Shared by the 9711 header's own 💡 button and the backpack auto-open
  // path above — opens 1170 (Idea Input) targeting whatever bucket 9711
  // is currently focused on.
  function _isxOpenIdeaCaptureHere(){
    // NEW card, Sept 19 2026 -- PROJECT is the root of isxPath, TOPIC is
    // its current (last) entry; '-' (Parking Lot) if the path is empty.
    var _icPath=T2TShared.isxPath||[];
    window.IdeaCapture.open({
      headerId: T2TShared.isxHeaderId || _isxSeaHomeIdNow(),
      headerLabel: T2TShared.isxHeaderLabel,
      boardId: _isxCurrentTopicId(),
      projectLabel: _icPath.length ? _icPath[0].text : null,
      topicLabel: _icPath.length ? _icPath[_icPath.length-1].text : null,
      projectId: _icPath.length ? _icPath[0].id : null,
      onSaved: function(row){
        _isxAddRow(row);
        if(row && row.content_type==='header'){ _isxRenderLadder(); }
        _isxRenderBoard(true);
      }
    });
  }

  function _isxToggleFullscreen(){
    var el=document.documentElement;
    if(!document.fullscreenElement){
      (el.requestFullscreen||el.webkitRequestFullscreen||el.msRequestFullscreen).call(el);
    } else {
      (document.exitFullscreen||document.webkitExitFullscreen||document.msExitFullscreen).call(document);
    }
  }

  function _isxShowError(msg){
    var board=document.getElementById('isx-board');
    if(!board) return;
    var banner=document.getElementById('isx-error-banner');
    if(!banner){
      banner=document.createElement('div');
      banner.id='isx-error-banner';
      // Moved from a wide left-anchored strip to a small right-anchored
      // one, up near TOPIC/the toolbar instead of stretching across most
      // of the board — Larry, July 18, 2026.
      // Dec 11 2026 (Larry: "I cannot read the red message in the upper right corner... make the message in black or surround the red text on a white
      // background"): black text on solid white, larger, with the red kept only as the border so it still reads as an error.
      banner.style.cssText='position:absolute;top:14px;left:auto;right:16px;width:240px;background:#fff;border:3px solid #A32D2D;'
        // z-index 45: above #isx-header-ring (z-index:40, covers the whole
        // board) so this is never hidden behind the fixed alpha-ring headers.
        // Larry caught this live, July 18, 2026.
        +'color:#000;font-weight:600;font-size:calc(11px * var(--fg-text-scale,1));padding:6px 9px;border-radius:8px;z-index:45;box-shadow:0 2px 6px rgba(0,0,0,.25)';
      board.appendChild(banner);
    }
    banner.textContent=msg;
    banner.style.display='block';
    clearTimeout(banner._isxTimer);
    banner._isxTimer=setTimeout(function(){ banner.style.display='none'; }, 8000);
  }

  // Lightweight neutral toast (undo/redo/copy/duplicate/paste confirmations)
  // — separate element from the red error banner above so the two never
  // collide, shorter-lived since these aren't things Larry needs to read
  // twice. July 18, 2026.
  function _isxShowToast(msg){
    var board=document.getElementById('isx-board');
    if(!board) return;
    var banner=document.getElementById('isx-toast-banner');
    if(!banner){
      banner=document.createElement('div');
      banner.id='isx-toast-banner';
      // Same repositioning as the error banner above — small, right-
      // anchored, up near TOPIC/the toolbar. July 18, 2026.
      banner.style.cssText='position:absolute;top:14px;left:auto;right:16px;width:200px;background:#eaf6ea;border:2px solid #2d7a3d;'
        +'color:#2d7a3d;font-size:calc(10px * var(--fg-text-scale,1));padding:6px 9px;border-radius:8px;z-index:45;box-shadow:0 2px 6px rgba(0,0,0,.15)';
      board.appendChild(banner);
    }
    banner.textContent=msg;
    banner.style.display='block';
    clearTimeout(banner._isxTimer);
    banner._isxTimer=setTimeout(function(){ banner.style.display='none'; }, 3000);
  }

  // ---- Undo/redo slot (single-step) — July 18, 2026 ----
  function _isxPushAction(entry){ _isxLastAction=entry; _isxLastUndone=null; }
  async function _isxUndo(){
    if(!_isxLastAction){ _isxShowToast('Nothing to undo.'); return; }
    var a=_isxLastAction; _isxLastAction=null;
    await a.undo();
    _isxLastUndone=a;
    _isxShowToast(a.label+' undone.');
  }
  async function _isxRedo(){
    if(!_isxLastUndone){ _isxShowToast('Nothing to redo.'); return; }
    var a=_isxLastUndone; _isxLastUndone=null;
    await a.redo();
    _isxLastAction=a;
    _isxShowToast(a.label+' redone.');
  }

  // Hard-delete — only ever used to undo a creation THIS session just made
  // (a duplicate or a paste), never on a pre-existing card. Trashing (see
  // _isxTrashSelected/_isxHandleTrashDrop) stays the one-way, confirmed
  // path for anything that existed before this action.
  async function _sbDeleteIdea(id){
    var _sb=T().sb;
    var del=await _sb.from('ideas').delete().eq('id',id);
    if(del&&del.error) console.warn('Undo delete failed for', id, del.error.message);
  }

  // Shallow duplicate — copies a card/header's own content onto a fresh
  // row near the original. Does NOT deep-copy a header's children (scope
  // cut, July 18, 2026): a duplicated header lands empty, same as any
  // freshly created one.
  async function _isxDuplicateRow(row){
    var _sb=T().sb;
    var u=await _sb.auth.getUser(); var user=u&&u.data&&u.data.user;
    if(!user) return null;
    var basePos=_isxCardPos[row.id]||{x:40,y:40};
    var ins=await _sb.from('ideas').insert({
      user_id:user.id, content_type:row.content_type, text_content:row.text_content,
      image_url:row.image_url||null, color:row.color||null, cluster_id:row.cluster_id,
      canvas_x:Math.round(basePos.x+24), canvas_y:Math.round(basePos.y+24),
      heart_count:(window.T2TWish ? T2TWish.newHeart() : 0),
      created_at:new Date().toISOString()
    }).select().single();
    if(ins.error){ _isxShowError('Couldn\u2019t duplicate: '+ins.error.message); return null; }
    return ins.data;
  }

  async function _isxDuplicateSelected(){
    var ids=Object.keys(_isxSelected);
    if(!ids.length){ _isxShowToast('Select a card first.'); return; }
    var created=[];
    for(var i=0;i<ids.length;i++){
      var row=await _isxFetchRow(ids[i]);
      if(!row) continue;
      var dup=await _isxDuplicateRow(row);
      if(dup){ _isxAddRow(dup); created.push(dup.id); }
    }
    if(!created.length) return;
    _isxSelected={};
    created.forEach(function(id){ _isxSelected[id]=true; });
    await _isxRenderBoard(true);
    _isxPushAction({
      label:'Duplicate',
      undo: async function(){ for(var i=0;i<created.length;i++){ await _sbDeleteIdea(created[i]); delete _isxAllRowsById[created[i]]; } await _isxRenderBoard(true); },
      redo: async function(){ _isxShowToast('Redo not available for duplicate \u2014 use Ctrl/Cmd+D again.'); }
    });
    _isxShowToast(created.length>1 ? created.length+' cards duplicated.' : 'Card duplicated.');
  }

  function _isxCopySelected(){
    var ids=Object.keys(_isxSelected);
    if(!ids.length){ _isxShowToast('Select a card first.'); return; }
    Promise.all(ids.map(_isxFetchRow)).then(function(rows){
      rows=rows.filter(Boolean);
      if(!rows.length) return;
      _isxClipboard=rows.map(function(r){
        return {content_type:r.content_type, text_content:r.text_content, image_url:r.image_url||null, color:r.color||null};
      });
      _isxShowToast(_isxClipboard.length>1 ? _isxClipboard.length+' cards copied.' : 'Card copied.');
    });
  }

  async function _isxPasteClipboard(){
    if(!_isxClipboard || !_isxClipboard.length){ _isxShowToast('Nothing to paste.'); return; }
    var _sb=T().sb;
    var u=await _sb.auth.getUser(); var user=u&&u.data&&u.data.user;
    if(!user) return;
    var clusterId=_isxCurrentClusterId();
    if(!clusterId) return;
    var created=[];
    for(var i=0;i<_isxClipboard.length;i++){
      var c=_isxClipboard[i];
      var ins=await _sb.from('ideas').insert({
        user_id:user.id, content_type:c.content_type, text_content:c.text_content,
        image_url:c.image_url, color:c.color, cluster_id:clusterId,
        heart_count:(window.T2TWish ? T2TWish.newHeart() : 0),
        canvas_x:40+i*24, canvas_y:40+i*24, created_at:new Date().toISOString()
      }).select().single();
      if(!ins.error){ _isxAddRow(ins.data); created.push(ins.data.id); }
    }
    if(!created.length) return;
    _isxSelected={};
    created.forEach(function(id){ _isxSelected[id]=true; });
    await _isxRenderBoard(true);
    _isxPushAction({
      label:'Paste',
      undo: async function(){ for(var i=0;i<created.length;i++){ await _sbDeleteIdea(created[i]); delete _isxAllRowsById[created[i]]; } await _isxRenderBoard(true); },
      redo: async function(){ _isxShowToast('Redo not available for paste \u2014 use Ctrl/Cmd+V again.'); }
    });
    _isxShowToast(created.length>1 ? created.length+' cards pasted.' : 'Card pasted.');
  }

  // Keyboard-driven trash — deliberately separate from _isxHandleTrashDrop
  // (the mouse drag-to-Trash path, unchanged). Same one-way confirm and
  // same isxSkipTrashConfirm preference, but captures each row's prior
  // cluster_id first so Ctrl/Cmd+Z can put it right back. July 18, 2026.
  async function _isxTrashSelected(){
    var ids=Object.keys(_isxSelected);
    if(!ids.length){ _isxShowToast('Select a card first.'); return; }
    if(!_isxTrashId){ _isxShowToast('Trash isn\u2019t ready yet \u2014 try again in a moment.'); return; }
    var skip=localStorage.getItem('isxSkipTrashConfirm')==='1';
    if(!skip){
      var msg = ids.length>1 ? ('Trash '+ids.length+' items?') : 'Trash this?';
      if(!window.confirm(msg+' You can Ctrl/Cmd+Z right after if it was a mistake.')) return;
    }
    var prev=[];
    for(var i=0;i<ids.length;i++){
      var row=await _isxFetchRow(ids[i]);
      if(!row) continue;
      if(window.FGLockRules && FGLockRules.blockedTrash(row.id)) continue;
      prev.push({id:row.id, clusterId:row.cluster_id});
      await T2TStoryboard.moveCard(row.id, _isxTrashId);
      _isxPatchRow(row.id, {cluster_id:_isxTrashId});
    }
    if(!prev.length) return;
    _isxSelected={};
    await _isxRenderBoard(true);
    _isxPushAction({
      label:'Trash',
      undo: async function(){ for(var i=0;i<prev.length;i++){ await T2TStoryboard.moveCard(prev[i].id, prev[i].clusterId); _isxPatchRow(prev[i].id, {cluster_id:prev[i].clusterId}); } await _isxRenderBoard(true); },
      redo: async function(){ for(var i=0;i<prev.length;i++){ await T2TStoryboard.moveCard(prev[i].id, _isxTrashId); _isxPatchRow(prev[i].id, {cluster_id:_isxTrashId}); } await _isxRenderBoard(true); }
    });
    _isxShowToast(prev.length>1 ? prev.length+' items trashed. Ctrl/Cmd+Z to undo.' : 'Trashed. Ctrl/Cmd+Z to undo.');
  }

  // Select-all — same scope boundary as the lasso it mirrors (see
  // _isxWireLasso): the freeform canvas only. Untouched ring headers
  // aren't individually selectable yet either way. July 18, 2026.
  function _isxSelectAll(){
    var canvas=document.getElementById('isx-canvas');
    if(!canvas) return;
    _isxSelected={};
    var any=false;
    Array.prototype.forEach.call(canvas.querySelectorAll('.isx-tile'), function(t){
      _isxSelected[t.dataset.isxId]=true;
      t.classList.add('isx-selected');
      any=true;
    });
    if(!any) _isxShowToast('Nothing on the canvas to select.');
  }

  // MASTER display rule, Sept 29 2026 -- Larry: "MASTER displays obsolete
  // PROJECTS as top level. Should say MASTER for consistency." The account-
  // root row's stored name stays 'PROJECTS' internally (reserved-word checks
  // across the codebase key off it); this is display-only, same as
  // IDBand.projectLabel / topicLabel on the other boards. Matches the real
  // root by id once it's been fetched, and by the literal name as a fallback
  // so nothing shows PROJECTS in the gap before that fetch lands.
  var _isxRootId=null;
  function _isxLabel(entry){
    if(!entry) return '';
    if(_isxRootId && entry.id!=null && String(entry.id)===String(_isxRootId)) return (window.IDBand ? IDBand.rootLabel() : 'MASTER');
    if(String(entry.text==null?'':entry.text).trim().toLowerCase()==='projects') return (window.IDBand ? IDBand.rootLabel() : 'MASTER');
    return entry.text;
  }

  // Ladder render, Sept 29 2026 -- the old PROJECT / PARENT / TOPIC boxes
  // are gone; the shared ID Band (sea-id-band.js) draws TOPIC and Board
  // Type. This just makes sure the account-root id is known (so the root
  // reads MASTER) and asks the band to repaint.
  async function _isxRenderLadder(){
   try{
    if(!_isxRootId && window.T2TData && T2TData.ensureIdeaStoryboardsRoot){
      try{ _isxRootId=await T2TData.ensureIdeaStoryboardsRoot(); }catch(e){}
    }
    if(window.T2TSeaIdBand) T2TSeaIdBand.render();
    // 9711 lock, July 13, 2026: Header rung removed entirely — every save
    // targets this Topic's own NEW/Ideas bucket (T2TShared.isxHeaderId stays null
    // permanently, see _isxInit). Moving an *existing* idea to a different
    // Header is DETAILS-card-back's job now, not this screen's.
   }catch(e){
     console.error('_isxRenderLadder failed:', e);
     _isxShowError('Something went wrong loading this level: '+(e&&e.message?e.message:String(e)));
   }
  }

  // Move this board to another Topic (picked from the TOPIC pyramid): resolve
  // its ancestor chain, make that the path, repaint. Same steps the old
  // sibling switcher and PARENT climb each did by hand.
  async function _isxGoToTopic(id){
    var chain=(window.T2TData && T2TData.ancestorChain) ? await T2TData.ancestorChain(id) : null;
    if(!chain || !chain.length) return;
    T2TShared.isxPath=chain;
    T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
    if(window.T2TWish) T2TWish.visit();
    await _isxRenderLadder();
    _isxRenderBoard();
    _isxPersistLastTopic();
  }

  // isx-scoped PROJECT switcher — July 14, 2026. Same UI/UX pattern as
  // 9710's openProjectSwitcher(), but drives T2TShared.isxPath directly instead of
  // T2TShared.currentTopicId/_sboardDrillInto, so it's safe to open from this
  // screen (9711) without touching Storyboard-only state.
  async function _isxOpenProjectSwitcher(){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    var _sb=T().sb;
    var boards=await T2TData.topLevelBoards();
    boards=boards.slice().sort(function(a,b){
      return (IDBand.rowName(a)||'').toLowerCase().localeCompare((IDBand.rowName(b)||'').toLowerCase());
    });
    var currentProjectId=(T2TShared.isxPath && T2TShared.isxPath.length) ? T2TShared.isxPath[0].id : null;
    var rows=boards.map(function(b){
      var cur=String(b.id)===String(currentProjectId)?' current':'';
      return '<div class="sb-hdr-vitem'+cur+'" data-pid="'+b.id+'">'+(IDBand.rowName(b)||'(untitled)')+'</div>';
    }).join('') || '<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;padding:8px 0">No other projects yet.</div>';
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:10px">Switch Project</div>'
      +'<div class="sb-hdr-vlist" style="display:flex;flex-direction:column;max-height:220px;overflow-y:auto;margin-bottom:10px">'+rows+'</div>'
      +'<label style="display:block;font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;color:#7a6040;margin-bottom:4px;text-align:left">Start a new project</label>'
      +'<div style="display:flex;gap:6px;margin-bottom:10px">'
      +'<input id="sb-proj-new-input" type="text" placeholder="Topic name…" style="flex:1;border:1px solid #cfe4f2;border-radius:8px;padding:8px;font-family:inherit;font-size:calc(12px * var(--fg-text-scale,1));box-sizing:border-box">'
      +'<button class="sc-ov-btn save" id="sb-proj-new-go">Create</button>'
      +'</div>'
      +'<div id="sb-proj-err" style="font-size:calc(10px * var(--fg-text-scale,1));color:#b8562f;margin-bottom:6px;min-height:12px"></div>'
      +'<button class="sc-ov-btn" id="sb-proj-cancel" style="width:100%">Cancel</button>'
      +'</div>';
    ov.style.justifyContent='flex-start';
    ov.style.paddingLeft='max(20px, 4vw)';
    ov.classList.add('active');
    Array.prototype.forEach.call(ov.querySelectorAll('.sb-hdr-vitem[data-pid]'), function(row){
      row.addEventListener('click', function(){
        var pid=row.getAttribute('data-pid');
        var boardRow=boards.find(function(b){ return String(b.id)===String(pid); });
        T2TStoryboard.closeDetail();
        if(boardRow){
          T2TShared.isxPath=[{id:boardRow.id, text:((window.IDBand?IDBand.rowName(boardRow):(boardRow.subject||boardRow.text_content)))||'(untitled)'}];
          T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
          _isxRenderLadder(); _isxRenderBoard(); _isxPersistLastTopic();
        }
      });
    });
    T().wire('sb-proj-cancel', T2TStoryboard.closeDetail);
    T().wire('sb-proj-new-go', async function(){
      var errEl=document.getElementById('sb-proj-err');
      var nameInput=document.getElementById('sb-proj-new-input');
      var name=(nameInput&&nameInput.value||'').trim();
      if(!name){ if(errEl) errEl.textContent='Name it first.'; return; }
      try{
        var user=(await _sb.auth.getUser()).data.user;
        if(!user) throw new Error('Not signed in.');
        // Oct 3 2026 -- Larry: a header added at MASTER level "did not have
        // the border like all the others." Root cause: this inserted with
        // cluster_id:null (a true root), but the apex frame is keyed to
        // cluster_id === the MASTER root's id. The row only got swept under
        // MASTER (ensureIdeaStoryboardsRoot) on a later reload, so until
        // then it rendered unframed. New top-level Topics now land under the
        // MASTER root directly, same as idea-storyboard-navigation.js does.
        if(!_isxRootId && window.T2TData && T2TData.ensureIdeaStoryboardsRoot){
          try{ _isxRootId=await T2TData.ensureIdeaStoryboardsRoot(); }catch(e){}
        }
        var ins=await window.T2TData.insertHeaderRow(name, _isxRootId||null, {client:_sb, userId:user.id, color:T().getDefaultHeaderColor()});
        if(ins.error) throw ins.error;
        T2TStoryboard.closeDetail();
        T2TShared.isxPath=[{id:ins.data.id, text:((window.IDBand?IDBand.rowName(ins.data):(ins.data.subject||ins.data.text_content)))}];
        T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
        _isxRenderLadder(); _isxRenderBoard(); _isxPersistLastTopic();
      }catch(err){ if(errEl) errEl.textContent=err.message; }
    });
  }

  // TOPIC switcher — jumps sideways among siblings under the current
  // PARENT, replacing only the last leg of T2TShared.isxPath so PROJECT/PARENT stay
  // put. At the root (no PARENT yet — TOPIC === PROJECT), there's no
  // sibling scope to speak of, so this falls back to the same top-level
  // project pool PROJECT's own switcher uses. July 14, 2026.
  async function _isxOpenTopicSwitcher(){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    var _sb=T().sb;
    var parentEntry=(T2TShared.isxPath && T2TShared.isxPath.length>1) ? T2TShared.isxPath[T2TShared.isxPath.length-2] : null;
    var currentTopicId=(T2TShared.isxPath && T2TShared.isxPath.length) ? T2TShared.isxPath[T2TShared.isxPath.length-1].id : null;
    var siblings;
    try{
      siblings = parentEntry
        ? await window.T2TData.activeChildHeaders(parentEntry.id)
        : await T2TData.topLevelBoards();
    }catch(err){ _isxShowError('Couldn\u2019t load topics: '+(err&&err.message?err.message:String(err))); return; }
    siblings=(siblings||[]).slice().sort(function(a,b){
      return (IDBand.rowName(a)||'').toLowerCase().localeCompare((IDBand.rowName(b)||'').toLowerCase());
    });
    var rows=siblings.map(function(s){
      var cur=String(s.id)===String(currentTopicId)?' current':'';
      return '<div class="sb-hdr-vitem'+cur+'" data-tid="'+s.id+'">'+(IDBand.rowName(s)||'(untitled)')+'</div>';
    }).join('') || '<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;padding:8px 0">No sibling topics yet.</div>';
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:10px">Switch Topic</div>'
      +'<div class="sb-hdr-vlist" style="display:flex;flex-direction:column;max-height:220px;overflow-y:auto;margin-bottom:10px">'+rows+'</div>'
      +'<label style="display:block;font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;color:#7a6040;margin-bottom:4px;text-align:left">Start a new topic'+(parentEntry?(' under '+_isxLabel(parentEntry)):'')+'</label>'
      +'<div style="display:flex;gap:6px;margin-bottom:10px">'
      +'<input id="sb-topic-new-input" type="text" placeholder="Topic name…" style="flex:1;border:1px solid #cfe4f2;border-radius:8px;padding:8px;font-family:inherit;font-size:calc(12px * var(--fg-text-scale,1));box-sizing:border-box">'
      +'<button class="sc-ov-btn save" id="sb-topic-new-go">Create</button>'
      +'</div>'
      +'<div id="sb-topic-err" style="font-size:calc(10px * var(--fg-text-scale,1));color:#b8562f;margin-bottom:6px;min-height:12px"></div>'
      +'<button class="sc-ov-btn" id="sb-topic-cancel" style="width:100%">Cancel</button>'
      +'</div>';
    ov.style.justifyContent='flex-start';
    ov.style.paddingLeft='max(20px, 4vw)';
    ov.classList.add('active');
    Array.prototype.forEach.call(ov.querySelectorAll('.sb-hdr-vitem[data-tid]'), function(row){
      row.addEventListener('click', function(){
        var tid=row.getAttribute('data-tid');
        var sib=siblings.find(function(s){ return String(s.id)===String(tid); });
        T2TStoryboard.closeDetail();
        if(sib){
          T2TShared.isxPath[T2TShared.isxPath.length-1]={id:sib.id, text:((window.IDBand?IDBand.rowName(sib):(sib.subject||sib.text_content)))||'(untitled)'};
          T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
          _isxRenderLadder(); _isxRenderBoard(); _isxPersistLastTopic();
        }
      });
    });
    T().wire('sb-topic-cancel', T2TStoryboard.closeDetail);
    T().wire('sb-topic-new-go', async function(){
      var errEl=document.getElementById('sb-topic-err');
      var nameInput=document.getElementById('sb-topic-new-input');
      var name=(nameInput&&nameInput.value||'').trim();
      if(!name){ if(errEl) errEl.textContent='Name it first.'; return; }
      try{
        var user=(await _sb.auth.getUser()).data.user;
        if(!user) throw new Error('Not signed in.');
        var ins=await window.T2TData.insertHeaderRow(name, parentEntry?parentEntry.id:null, {client:_sb, userId:user.id, color:T().getDefaultHeaderColor()});
        if(ins.error) throw ins.error;
        T2TStoryboard.closeDetail();
        T2TShared.isxPath[T2TShared.isxPath.length-1]={id:ins.data.id, text:((window.IDBand?IDBand.rowName(ins.data):(ins.data.subject||ins.data.text_content)))};
        T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
        _isxRenderLadder(); _isxRenderBoard(); _isxPersistLastTopic();
      }catch(err){ if(errEl) errEl.textContent=err.message; }
    });
  }

  // _isxCardPos is now a live cache backed by Supabase (canvas_x/canvas_y
  // on `ideas`), not purely session-only — seeded from the DB on first
  // sight of a row, written through on every drop via _isxSavePos. Header
  // piles use the exact same cache/positioning path as loose ideas now
  // that they live on the freeform canvas instead of a fixed strip.
  // Freeform pile canvas redesign — Larry, July 18, 2026.
  var _isxCardPos = {};
  var _isxFanned = {};       // header ids currently spread open (session-only — every Topic opens with all piles closed)
  var _isxSelected = {};     // lasso-selected row ids, session-only
  var _isxClickTimers = {};  // pending single-click-vs-dblclick disambiguation per header row id
  var _isxColorSwatches = ['#e4e0d8','#fdf6e8','#eaf4ff','#eafaf0','#fdeaea','#f5eaff','#fff3d6','#e8f0f5'];

  // Keyboard shortcuts state (Ctrl/Cmd+Z undo, +Shift+Z redo, C/V copy-
  // paste, D duplicate, A select-all, Delete/Backspace trash) — July 18,
  // 2026. Scope: undo/redo cover only actions triggered THROUGH these
  // shortcuts (keyboard-trash, duplicate, paste). Existing mouse drag/drop
  // (reposition, drop-onto-header, promote-to-Topic, drag-to-Trash) is
  // untouched and not yet wired into this undo slot — a follow-up, not a
  // gap being hidden. Single-step only: one action deep each way, not a
  // full history stack.
  var _isxTrashId = null;
  var _isxPurposeId = null;
  var _isxLastAction = null;
  var _isxLastUndone = null;
  var _isxClipboard = null;

  // Row cache (Aug 9 2026, Supabase egress fix) -- every row _isxRenderBoardFetch
  // has ever fetched, across every cluster visited this tab session, keyed
  // by id. Not cleared on Topic change -- a Topic switch adds/refreshes
  // that cluster's rows into this same map rather than replacing it, so
  // re-visiting an already-seen Topic (or a live patch landing while a
  // different Topic is open) has something real to render from without a
  // network round trip. Mirrors idea-storyboard-9710.js's
  // _sboardAllRowsById/_sboardCacheReady pattern exactly.
  var _isxAllRowsById = {};
  var _isxCacheReady = false;
  function _isxPatchRow(id, fields){
    if(!id || !_isxAllRowsById[id]) return;
    var row=_isxAllRowsById[id];
    for(var k in fields){ if(Object.prototype.hasOwnProperty.call(fields,k)) row[k]=fields[k]; }
  }
  if(window.FGCard) FGCard.mirror(_isxPatchRow);   // the Dream board's copy follows every card change (engine/card-change.js)
  // A heart given or taken back anywhere redraws the board, so the heart shows and the idea is on the right side (Sea or Wish Tank).
  document.addEventListener('fg-heart-changed', function(e){
    var d=e.detail||{}; if(!_isxAllRowsById[d.id]) return;
    _isxPatchRow(d.id, {heart_count:d.count});
    if(window.T2TWish) T2TWish.heartChanged(d.id, d.count);
    var screen=document.getElementById('s-idea-session');
    if(screen && screen.getClientRects().length) _isxRenderBoard(true);
  });
  // NEXT on the session panel ends the brainstorm: the ideas hearted just now move over to the Wish Tank.
  document.addEventListener('fg-sea-next', function(){
    var screen=document.getElementById('s-idea-session');
    if(!window.T2TWish || T2TWish.on || !screen || !screen.classList.contains('active')) return;
    var moved=T2TWish.settle();
    var wished=Object.keys(_isxAllRowsById).some(function(id){ return _isxAllRowsById[id].heart_count>0; });
    _isxRenderBoard(true);
    _isxShowToast(moved ? 'Hearted ideas moved to the Wish Tank.' : wished ? 'Your hearted ideas are in the Wish Tank.' : 'Heart an idea to start a Wish Tank.');
  });
  function _isxAddRow(row){
    if(row && row.id) _isxAllRowsById[row.id]=row;
  }

  // Dec 19 2026 (Larry: "SEA OF IDEAS defaults to random colors and placement!"): a Sea card that has never been given a color
  // gets one at random from the card palette the first time the Sea draws it, and keeps it (saved). Placement already works the
  // same way in _isxResolvePos below (random spot on first draw, saved).
  var _ISX_SEA_COLORS=['#d6eaf8','#d9f2e6','#fdf3d0','#f8d9e3','#e6d9f2','#fbe3d0','#e3e5e8','#f0ebe0'];
  function _isxGiveRandomColor(row){
    if(!row || row.color || row.content_type==='header') return;
    var c=_ISX_SEA_COLORS[Math.floor(Math.random()*_ISX_SEA_COLORS.length)];
    row.color=c;
    FGCard.change(row.id, {color:c}).catch(function(e){ console.warn('Random color save failed for', row.id, e); });
  }

  function _isxSavePos(rowId, x, y){
    var _sb=T().sb;
    if(!_sb) return;
    FGCard.change(rowId, {canvas_x:Math.round(x), canvas_y:Math.round(y)})
      .then(function(res){ if(res&&res.error) console.warn('Position save failed for', rowId, res.error.message); })
      .catch(function(e){ console.warn('Position save failed for', rowId, e); });
  }

  // Shared by loose ideas and header piles alike: reuse this row's cached
  // position if we've already placed it this render pass; else its own
  // stored (canvas_x, canvas_y) if it has one; else a fresh spot — near
  // `anchor` (the parent pile it just fanned out from) if given, else
  // scattered anywhere on the canvas, matching the old whole-board random
  // placement. A freshly-chosen spot is persisted immediately so it
  // survives reload instead of reshuffling every visit.
  function _isxResolvePos(row, w, h, anchor, ephemeral, idx){
    // Stored position always wins regardless of ephemeral mode — once a row
    // has a real (canvas_x, canvas_y), it is "settled" and behaves exactly as
    // before.
    if(row.canvas_x!=null && row.canvas_y!=null){
      var stored={x:row.canvas_x, y:row.canvas_y};
      _isxCardPos[row.id]=stored;
      return stored;
    }
    // Ephemeral: this row's own parent is a still-unsettled ring header (or a
    // nested header underneath one) — never persisted, never cached across
    // renders, recomputed fresh every time from the LIVE anchor so it travels
    // naturally whenever the ring reflows instead of getting orphaned. Once a
    // traveler actually drags this specific row, it gets a real canvas_x/
    // canvas_y and the branch above takes over for good. July 18, 2026.
    if(ephemeral){
      var n=idx||0, angle=n*0.9, radius=60+n*14;
      return {
        x: Math.round((anchor?anchor.x:w/2)+Math.cos(angle)*radius),
        y: Math.round((anchor?anchor.y:h/2)+Math.sin(angle)*radius)
      };
    }
    var pos=_isxCardPos[row.id];
    if(pos) return pos;
    if(anchor){
      pos={
        x: Math.max(8, Math.min(w-120, anchor.x+(Math.random()*160-80))),
        y: Math.max(8, Math.min(h-80, anchor.y+(Math.random()*160-80)))
      };
      _isxSavePos(row.id, pos.x, pos.y);
    } else {
      pos={ x: 16+Math.random()*Math.max(40,w-140), y: 16+Math.random()*Math.max(40,h-100) };
      _isxSavePos(row.id, pos.x, pos.y);
    }
    _isxCardPos[row.id]=pos;
    return pos;
  }

  // ---- Fixed alpha-ring header layout (July 18, 2026) ----
  // Headers that have never been dragged (canvas_x/canvas_y still null)
  // render in a separate viewport-pinned layer (#isx-header-ring, a sibling
  // of #isx-canvas-scroll — scrolling the canvas never moves it) instead of
  // on the freeform canvas. Evenly spaced by alphabetical RANK (not by
  // starting letter — rank-based spacing stays even no matter what the
  // actual names are) around the board's own rectangular perimeter,
  // clockwise from top-left, with a reserved gap carved out of the
  // bottom-right corner for the fixed Trash icon. The moment a traveler
  // drags one, it detaches: its drop position gets converted from
  // board-relative to real canvas coordinates and persisted, so from then
  // on it lives as an ordinary freeform pile like everything else — same
  // "stays put until moved" rule as loose cards.
  var ISX_RING_MARGIN = 20;
  var ISX_RING_TRASH_RESERVE = 92;
  var ISX_RING_TILE_W = 120;  // generous bounding box for a stack tile
  var ISX_RING_TILE_H = 74;

  function _isxRingPerimeterPoint(d, w, h, margin){
    if(d<w) return {x:margin+d, y:margin};
    d-=w;
    if(d<h) return {x:margin+w, y:margin+d};
    d-=h;
    if(d<w) return {x:margin+w-d, y:margin+h};
    d-=w;
    return {x:margin, y:margin+h-d};
  }

  function _isxRingLayout(n, boardW, boardH){
    var margin=ISX_RING_MARGIN;
    // A ring point is used directly as a tile's (left, top) — its top-left
    // CORNER, not its center. Walking the raw board rectangle put the right
    // and bottom edges' corner at the board's true edge, so the tile's own
    // width/height then ran straight off-screen with nothing to scroll to
    // (the ring layer is deliberately non-scrolling). Fixed July 18, 2026:
    // w/h here are the span of valid TOP-LEFT positions, inset by the
    // tile's own footprint on the far sides, so the tile's opposite corner
    // always lands back inside the board.
    var w=Math.max(60, boardW-2*margin-ISX_RING_TILE_W);
    var h=Math.max(60, boardH-2*margin-ISX_RING_TILE_H);
    var per=2*(w+h);
    var cornerD=w+h; // right-edge -> bottom-edge join = bottom-right corner
    var res=Math.min(ISX_RING_TRASH_RESERVE, per*0.3);
    var usable=Math.max(1, per-res);
    var gapStart=cornerD-res/2;
    var pts=[];
    for(var i=0;i<n;i++){
      var u = n>1 ? (i/n)*usable : usable/2;
      var d = u<gapStart ? u : u+res;
      pts.push(_isxRingPerimeterPoint(d, w, h, margin));
    }
    return pts;
  }

  // Recolor all headers on THIS Topic in one click — same idea as 9710's
  // own 🎨 (_sboardOpenRecolorAll), but computes its own header-id list
  // fresh from the current clusterId rather than reading 9710's globals
  // (_sboardVisibleHeaders etc.), which may be stale or scoped to a
  // different Topic if 9710 hasn't been opened this session. Covers every
  // content subheader plus Parking Lot; Trash is excluded — it's a global bucket,
  // not "on this board" — matching 9710's own exclusion. July 14, 2026.
  // Gear menu — mirrors 9710's own Options consolidation (see
  // _sboardOpenGearMenu in idea-storyboard-9710.js): moves the 🎨 Recolor
  // button that used to sit in the top row behind one Options icon next
  // to ✕. Added July 17, 2026.
  // Sept 12 2026, Larry: "I said ALL Utility screens should be
  // IDENTICAL. ALL! Just gray out stuff that doesn't apply." Session's
  // Options menu used to be its own, smaller thing (just Recolor/
  // Reset/Signal Flags/Text size, none of the Settings-home items
  // every other screen now has). Rebuilt on the same shared Home list
  // as Desktop/Storyboard/Briefing Board (settings-menu.js) -- People
  // and History gray out (no guest management or board-history log
  // here), and Session's own three actions move into Appearance/
  // Preferences, same as Storyboard's own Options already organizes
  // its equivalent actions. Nothing Session could already do is gone,
  // it's just reachable through the same drill-down as everywhere
  // else now.
  function _isxOpenGearMenu(){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    var built = window.T2TSettingsMenu.renderHomeHTML({
      appearance:  { onClick: _isxOpenAppearanceMenu },
      omit: ['preferences'],   // Nov 27 2026: its only entry, the flag list, moved into the Signal Flags feature
      reload:      { onClick: function(){ T2TStoryboard.closeDetail(); T().resetAndReturn(); } },
      menu:        { onClick: function(){ T2TStoryboard.closeDetail(); T().goMG(); } },
      signout:     { onClick: function(){ window.T2TSettingsMenu.confirmSignOut(T2TStoryboard.closeDetail); } }
    }, { idPrefix: 'isx-set-go-', btnClass: 'sc-ov-btn', includeHeading: false });
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px"><span style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c">Settings</span><button class="sc-ov-btn" id="isx-gear-close" aria-label="Close" style="padding:4px 10px">✕</button></div>'
      +'<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px">'
        + built.html
      +'</div>'
      +'</div>';
    ov.classList.add('active');
    window.T2TSettingsMenu.wireHomeItems(ov, built.items);
    T().wire('isx-gear-close', T2TStoryboard.closeDetail);
  }

  // Appearance sub-screen -- Session's own board-look actions (used to
  // sit loose in the old flat Options menu), same shape as Storyboard's
  // own Appearance screen.
  function _isxOpenAppearanceMenu(){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px"><span style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c">Appearance</span><button class="sc-ov-btn" id="isx-appearance-close" aria-label="Close" style="padding:4px 10px">✕</button></div>'
      +'<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px">'
        +'<button class="sc-ov-btn" id="isx-gear-recolor" style="width:100%">🎨 Recolor all headers</button>'
        +'<button class="sc-ov-btn" id="isx-gear-reset" style="width:100%">🔄 Reset headers to A–Z</button>'
        +'<button class="sc-ov-btn" id="isx-gear-textsize" style="width:100%">🔠 Text size</button>'
      +'</div>'
      +'</div>';
    ov.classList.add('active');
    T().wire('isx-gear-recolor', function(){ T2TStoryboard.closeDetail(); _isxOpenRecolorAll(); });
    T().wire('isx-gear-reset', function(){ T2TStoryboard.closeDetail(); _isxOpenResetHeadersConfirm(); });
    T().wire('isx-gear-textsize', function(){ T2TStoryboard.closeDetail(); if (window.openFGTextSizePicker) window.openFGTextSizePicker(); });
    T().wire('isx-appearance-close', _isxOpenGearMenu);
  }

  // Factory reset — headers only, current board only (Locked July 18,
  // 2026). Clears canvas_x/canvas_y on every content header + Parking Lot on THIS
  // Topic so they fall back to the alpha ring on next render. Never touches
  // Trash (separate global bucket, not part of the ring) and never touches
  // card CONTENTS inside a header — only where the header itself sits.
  // Skippable confirm, same don't-ask-again pattern as Trash.
  function _isxOpenResetHeadersConfirm(){
    if(localStorage.getItem('isxSkipResetConfirm')==='1'){ _isxResetHeadersToAlpha(); return; }
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov){ _isxResetHeadersToAlpha(); return; }
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:8px">Reset headers to A–Z?</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;margin-bottom:10px">Sends every header on THIS Topic back to the alphabetical ring. Cards inside them are untouched.</div>'
      +'<label style="display:flex;align-items:center;gap:6px;font-size:calc(11px * var(--fg-text-scale,1));color:#7a6040;justify-content:center;margin-bottom:10px"><input type="checkbox" id="isx-reset-skip"> Don\u2019t ask me again</label>'
      +'<div style="display:flex;gap:6px"><button class="sc-ov-btn save" id="isx-reset-yes" style="flex:1">Reset</button><button class="sc-ov-btn" id="isx-reset-no" style="flex:1">Cancel</button></div>'
      +'</div>';
    ov.classList.add('active');
    T().wire('isx-reset-no', T2TStoryboard.closeDetail);
    T().wire('isx-reset-yes', function(){
      var cb=document.getElementById('isx-reset-skip');
      if(cb&&cb.checked) localStorage.setItem('isxSkipResetConfirm','1');
      T2TStoryboard.closeDetail();
      _isxResetHeadersToAlpha();
    });
  }

  async function _isxResetHeadersToAlpha(){
    var clusterId=_isxCurrentClusterId();
    if(!clusterId) return;
    var _sb=T().sb;
    try{
      var u=await _sb.auth.getUser(); var user=u&&u.data&&u.data.user;
      if(!user) throw new Error('Not signed in.');
      var res=await _sb.from('ideas').select('id,text_content,subject')
        .eq('user_id',user.id).eq('cluster_id',clusterId).eq('content_type','header');
      if(res.error) throw res.error;
      var excludedNames=['Purpose','NEW','New Additions','Parking Lot','Trash'];
      var ids=(res.data||[]).filter(function(r){ return excludedNames.indexOf(IDBand.rowName(r))===-1; }).map(function(r){ return r.id; });
      for(var i=0;i<ids.length;i++){
        delete _isxCardPos[ids[i]];
        await FGCard.change(ids[i], {canvas_x:null, canvas_y:null});
        _isxPatchRow(ids[i], {canvas_x:null, canvas_y:null});
      }
      _isxRenderBoard(true);
    }catch(err){ _isxShowError('Couldn\u2019t reset headers: '+(err&&err.message?err.message:String(err))); }
  }

  async function _isxOpenRecolorAll(){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    var clusterId=_isxCurrentClusterId();
    if(!clusterId) return;
    var _sb=T().sb;
    try{
      var u=await _sb.auth.getUser(); var user=u&&u.data&&u.data.user;
      if(!user) throw new Error('Not signed in.');
      var res=await _sb.from('ideas').select('id,text_content,subject')
        .eq('user_id',user.id).eq('cluster_id',clusterId).eq('content_type','header');
      if(res.error) throw res.error;
      if(window.T2TGroups) await T2TGroups.load(clusterId);
      var excludedNames=['Purpose','NEW','New Additions','Parking Lot'];
      var ids=(res.data||[]).filter(function(r){ return excludedNames.indexOf(IDBand.rowName(r))===-1; })
        .map(function(r){ return r.id; });
      var uniq=ids.filter(function(id,idx){ return ids.indexOf(id)===idx; });
      var swatches=_isxColorSwatches.map(function(c){
        return '<button class="sb-swatch" data-c="'+c+'" style="width:26px;height:26px;border-radius:50%;background:'+c+';border:1px solid #cfe4f2;cursor:pointer"></button>';
      }).join('');
      ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
        +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:6px">Recolor all headers</div>'
        +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;margin-bottom:10px">Pick one — every header on this Topic gets it.</div>'
        +'<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-bottom:10px">'+swatches+'</div>'
        +'<button class="sc-ov-btn" id="isx-recolor-close" style="width:100%">Cancel</button>'
        +'</div>';
      ov.classList.add('active');
      T().wire('isx-recolor-close', T2TStoryboard.closeDetail);
      ov.querySelectorAll('.sb-swatch').forEach(function(sw){
        sw.onclick=async function(){
          var c=sw.getAttribute('data-c');
          try{
            for(var i=0;i<uniq.length;i++){ await FGCard.change(uniq[i], {color:c}); _isxPatchRow(uniq[i], {color:c}); }
          }catch(e){}
          T().setDefaultHeaderColor(c);
          T2TStoryboard.closeDetail();
          _isxRenderBoard(true);
        };
      });
    }catch(err){ _isxShowError('Couldn\u2019t load headers to recolor: '+(err&&err.message?err.message:String(err))); }
  }

  // July 18, 2026 (Larry: "if nothing has changed, do we have to endure a
  // refresh time... is there any way to shorten the screen change times?").
  // Toggling Storyboard<->Session and back to a Topic you were JUST on
  // still re-fetches and rebuilds the whole board every time, even though
  // the exact same board is already sitting on screen. _isxRenderBoard is
  // now a thin gate: if we're returning to the same clusterId we last
  // finished rendering (and something is actually on screen already), the
  // real fetch+rebuild runs in the background, unawaited — the caller
  // (renderIdeaSession, via nav()'s travel spinner) doesn't wait for it, so
  // the toggle feels instant. If the data underneath genuinely changed
  // while you were away, it snaps into place a moment later via the same
  // fetch-then-swap logic from Session 121 (never blanks, never blocks).
  // A brand-new Topic (different clusterId, or first visit this session)
  // still takes the normal blocking path so the ring/board is actually
  // there before the spinner hides.
  var _isxLastRenderedClusterId = null;
  function _isxRenderBoard(fromCache){
    if(window.T2TSeaTray) T2TSeaTray.show(_isxCurrentTopicId(), T2TShared.isxPath && T2TShared.isxPath.length ? T2TShared.isxPath[T2TShared.isxPath.length-1].text : '');
    var clusterId=_isxCurrentClusterId();
    var canvas=document.getElementById('isx-canvas');
    var isReturningToSameBoard = !!(clusterId && clusterId===_isxLastRenderedClusterId && canvas && canvas.children.length>0);
    if(isReturningToSameBoard){
      _isxRenderBoardFetch(fromCache);
      return Promise.resolve();
    }
    return _isxRenderBoardFetch(fromCache);
  }

  async function _isxRenderBoardFetch(fromCache){
    var canvas=document.getElementById('isx-canvas');
    var strip=document.getElementById('isx-header-strip');
    var ringLayer=document.getElementById('isx-header-ring');
    var boardEl=document.getElementById('isx-board');
    var empty=document.getElementById('isx-empty');
    if(!canvas||!strip) return;
    try{ await _isxEnsureSeaHome(); }catch(e){ console.warn('Sea board lookup failed', e); }
    var clusterId=_isxCurrentClusterId();
    // A live patch arrived before this tab ever did a real render of this
    // canvas -- nothing cached to render from yet. Whatever screen the
    // traveler actually opens next does a real (non-cached) render and
    // picks up everything fresh. Aug 9 2026 (Supabase egress fix).
    if(fromCache && !_isxCacheReady) return;
    try{
      // purposeId/trashId default to whatever this tab last
      // resolved them to -- only actually recomputed below when this
      // render does a real fetch. A cache-only patch render reuses them
      // as-is, same reasoning as idea-storyboard-9710.js's renderSeaBoard.
      var purposeId=_isxPurposeId, trashId=_isxTrashId;

      if(!fromCache){
        var _sb=T().sb;
        var u=await _sb.auth.getUser(); var user=u&&u.data&&u.data.user;
        if(!user||!clusterId) return;

        // Parking Lot is per-Topic (same ensure-call 9710 uses); Trash is a single
        // global bucket for the whole account. Both are always shown, even
        // empty — permanent slots, not something that only appears once it
        // has content. July 14, 2026.
        // Purpose — one per PROJECT, same rule 9710 already uses: only shown
        // when the current Topic IS the project root itself (e.g. WISH TANK),
        // not on every deeper Topic. 9711 never had this at all before —
        // Larry caught it live, July 18, 2026.
        var isAtProjectRoot = !!(T2TShared.isxPath && T2TShared.isxPath.length===1);
        var projectId = (T2TShared.isxPath && T2TShared.isxPath[0]) ? T2TShared.isxPath[0].id : null;
        var _ensureResults=await Promise.all([
          T2TStoryboard.ensureTrashHeader(),
          (isAtProjectRoot && projectId && window.T2TData && window.T2TData.ensurePurposeHeader)
            ? window.T2TData.ensurePurposeHeader(projectId) : Promise.resolve(null)
        ]);
        trashId=_ensureResults[0]; purposeId=_ensureResults[1];
        _isxTrashId=trashId; _isxPurposeId=purposeId;

        // Cluster-scoped fetch (only this Topic's own direct children, not
        // the whole account like 9710's board-wide fetch) -- still a real
        // Supabase round trip every time this ran, including for a remote
        // update on a different tab and for every single local edit, which
        // is what this cache mode now avoids. Aug 9 2026.
        var res=await _sb.from('ideas').select('id,features,user_id,content_type,image_url,text_content,color,cluster_id,heart_count,is_gem,flag_counts,notes,sort_order,locked,canvas_x,canvas_y,assigned_user_id,key_slot_1,key_slot_2,key_slot_3,topic_owner_user_id,topic_scope_id,link_url,link_title,link_thumb,hide_primary_badge,show_primary_badge,priority,hide_priority_front,subject,subject_bold,subject_caps,subject_italic,home_id,subject_colon,hide_contents_front,front_hidden,tile_w,group_id,tall_face,checklist_look,box_checked,child_colors,board_bg_color')
          .eq('cluster_id',clusterId).in('content_type',['image','text','link','header'])
          .order('created_at',{ascending:true}).limit(300);
        // July 18, 2026: this used to fall through unchecked — a Supabase
        // error left res.data undefined, allRows silently became [], and the
        // WHOLE board (every header + every card) rendered as if genuinely
        // empty, no error shown anywhere. Throwing here routes it into the
        // catch below, which already shows a red banner via _isxShowError.
        if(res.error) throw res.error;
        var _freshRows=(res&&res.data)||[];
        _freshRows.forEach(function(r){ _isxAllRowsById[r.id]=r; });
        // Oct 21 2026 (Larry): "Sea of Ideas boards should have no headers. They are a
        // collection field for ideas related to whatever topic is selected." The Sea
        // shows every idea of the Topic, including the ones filed inside its headers
        // (Parking Lot included), but never draws a header. One level down only.
        var _seaHeaderIds=_freshRows.filter(function(r){ return r.content_type==='header' && String(r.id)!==String(trashId); }).map(function(r){ return r.id; });
        if(_seaHeaderIds.length){
          var nres=await _sb.from('ideas').select('id,features,user_id,content_type,image_url,text_content,color,cluster_id,heart_count,is_gem,flag_counts,notes,sort_order,locked,canvas_x,canvas_y,assigned_user_id,key_slot_1,key_slot_2,key_slot_3,topic_owner_user_id,topic_scope_id,link_url,link_title,link_thumb,hide_primary_badge,show_primary_badge,priority,hide_priority_front,subject,subject_bold,subject_caps,subject_italic,home_id,subject_colon,hide_contents_front,front_hidden,tile_w,group_id,tall_face,checklist_look,box_checked,child_colors,board_bg_color')
            .in('cluster_id',_seaHeaderIds).in('content_type',['image','text','link'])
            .order('created_at',{ascending:true}).limit(1000);
          if(nres.error) throw nres.error;
          ((nres&&nres.data)||[]).forEach(function(r){ _isxAllRowsById[r.id]=r; });
        }
        _isxCacheReady=true;
      }

      // Derived from the cache either way -- after a real fetch it's just
      // been refreshed for this cluster above; for a cache-only patch it
      // already holds whatever this cluster last had plus whatever a
      // local edit or realtime patch just changed. _isxAllRowsById spans
      // every cluster this tab has visited, not just this one, so filter
      // down to this Topic's own direct children the same way the network
      // query itself always scoped to (.eq('cluster_id', clusterId)).
      var excludedNames=['Purpose','NEW','New Additions','Parking Lot'];
      // Oct 21 2026: ideas filed inside this Topic's headers (Parking Lot included) belong
      // to the Sea too; the headers themselves stay off the board.
      var _seaHdrSet={};
      Object.keys(_isxAllRowsById).forEach(function(k){
        var hr=_isxAllRowsById[k];
        if(hr.content_type==='header' && String(hr.cluster_id)===String(clusterId) && String(hr.id)!==String(trashId)) _seaHdrSet[hr.id]=true;
      });
      var allRows=Object.keys(_isxAllRowsById).map(function(k){ return _isxAllRowsById[k]; }).filter(function(r){
        if(r.content_type!=='header' && _seaHdrSet[r.cluster_id]) return true;
        if(String(r.cluster_id)!==String(clusterId)) return false;
        if(r.content_type!=='header') return true;
        // Let OUR ensured Purpose row through even though its name is in
        // excludedNames below — the name filter is only a backstop against
        // orphaned rows, not our own real one when we're at project root.
        if(purposeId && String(r.id)===String(purposeId)) return true;
        return excludedNames.indexOf(IDBand.rowName(r))===-1;
      });
      allRows.forEach(_isxGiveRandomColor);
      // Front-of-card badge names, Aug 9 2026 (Session 234: now sourced
      // from the 👥 button's starred primary doer, legacy assigned_user_id
      // as fallback) -- same fire-and-forget pattern as
      // idea-storyboard-9710.js's renderSeaBoard: only re-renders
      // (cache-only, cheap) if a pass actually had something new to fetch.
      if(window.T2TStoryboard && T2TStoryboard.ensureCardPrimary){
        T2TStoryboard.ensureCardPrimary(allRows).then(function(fetchedSomething){ if(fetchedSomething) _isxRenderBoard(true); });
      }
      if(window.T2TStoryboard && T2TStoryboard.ensureAssignedInitials){
        T2TStoryboard.ensureAssignedInitials(allRows).then(function(fetchedSomething){ if(fetchedSomething) _isxRenderBoard(true); });
      }
      var ideaRows=allRows.filter(function(r){ return r.content_type!=='header'; });
      // SEA OF IDEAS shows what has no heart yet; WISH TANK shows the hearted ones (engine/wish-tank.js).
      if(window.T2TWish) ideaRows=T2TWish.filter(ideaRows, trashId, _isxShowToast);
      if(window.T2TSeaIdBand) T2TSeaIdBand.setShaped(!!(window.T2TWish && T2TWish.on));
      var contentHeaders=allRows.filter(function(r){ return r.content_type==='header' && String(r.id)!==String(purposeId); });
      var purposeRow=purposeId ? allRows.find(function(r){ return String(r.id)===String(purposeId); }) : null;

      // July 18, 2026 (Larry): the board used to wipe to blank the instant
      // any change was made, then rebuild — a Supabase error partway
      // through (a not-yet-run migration, a dropped connection, etc.) left
      // it blank for good, looking like the app had crashed. Everything
      // above this line only reads data; nothing on screen changes until
      // the fetch has actually succeeded. The wipe+rebuild is unchanged,
      // just moved here so the new board snaps into view once it's ready
      // instead of the old one vanishing first. On error (see catch below)
      // the previous board is simply left alone.
      canvas.innerHTML=''; strip.innerHTML=''; if(ringLayer) ringLayer.innerHTML='';
      _isxSelected={};
      if(T2TStoryboard.applyBoardBg) T2TStoryboard.applyBoardBg();

      if(empty) empty.style.display = ideaRows.length ? 'none' : 'flex';

      var w=Math.max(canvas.clientWidth,600), h=Math.max(canvas.clientHeight,600);
      var boardW=boardEl?Math.max(boardEl.clientWidth,300):w, boardH=boardEl?Math.max(boardEl.clientHeight,300):h;

      // Fixed alpha-ring header layout (July 18, 2026): a header stays in
      // the viewport-pinned ring for as long as it's never been dragged
      // (canvas_x/canvas_y still null). The instant a traveler drags one,
      // it persists a real position and moves to the freeform canvas below
      // — permanently, until a factory reset (see _isxResetHeadersToAlpha)
      // sends it back. Parking Lot participates like any ordinary header; Trash
      // is its own fixed icon, never part of the ring or the canvas.
      // Oct 21 2026 (Larry): the Sea has no headers -- none are drawn, in the ring or on
      // the canvas. They are still listed for DETAILS (moveList below) and live on VISION.
      var ringCandidates=[];
      var untouchedRing=ringCandidates.filter(function(r){ return r.canvas_x==null || r.canvas_y==null; })
        .sort(function(a,b){ return (IDBand.rowName(a)||'').localeCompare(IDBand.rowName(b)||'', undefined, {sensitivity:'base'}); });
      var canvasHeaders=ringCandidates.filter(function(r){ return !(r.canvas_x==null || r.canvas_y==null); });

      if(ringLayer){
        var ringPts=_isxRingLayout(untouchedRing.length, boardW, boardH);
        // Each header pile does its own Supabase round trip just to check
        // whether it has children (see _isxBuildHeaderPile) — these used to
        // run one at a time (await inside a for loop), so N headers meant N
        // sequential network round trips stacked up on every single board
        // render/toggle. Firing them together cuts that down to roughly
        // the slowest single request instead of the sum of all of them —
        // Larry, July 18, 2026 ("is there any way to shorten the screen
        // change times?"). Append order is still preserved: each call's
        // own DOM insert happens synchronously before its first await, so
        // this loop still runs them in order — only the (usually invisible)
        // children fetch behind each pile now happens concurrently.
        await Promise.all(untouchedRing.map(function(rr, ri){
          // Parking Lot's box-emoji prefix removed July 18, 2026 — rendered as a
          // stray gold dot on Larry's system (same tofu-style emoji-font
          // issue already fixed for Trash's icon earlier today).
          return _isxBuildHeaderPile(rr, '', boardW, boardH, ringLayer, null, true, ringPts[ri]);
        }));
        _isxBuildTrashIcon(trashId);
      }

      await Promise.all(canvasHeaders.map(function(cr){
        return _isxBuildHeaderPile(cr, '', w, h, canvas, null);
      }));
      ideaRows.forEach(function(r){ canvas.appendChild(_isxMakeTile(r, w, h)); });
      _isxDrawGroupFrames();
      if(!canvas._isxFrameLoadWired){ canvas._isxFrameLoadWired=true; canvas.addEventListener('load', _isxScheduleFrames, true); }
      // A different Topic is a different world: start it at the default view
      // rather than wherever the last one was panned/zoomed to.
      if(_isxLastRenderedClusterId!==clusterId && window.T2TCanvasCamera) T2TCanvasCamera.reset(false);
      _isxLastRenderedClusterId = clusterId;
      // Hands this Topic's own real header list to the shared DETAILS
      // "Move to a different Header" panel (idea-storyboard-9710.js),
      // which otherwise only ever sees whatever 9710 itself last rendered
      // -- July 18, 2026, see setVisibleHeaders above.
      if(window.T2TStoryboard && T2TStoryboard.setVisibleHeaders){
        var moveList=contentHeaders.slice().sort(function(a,b){
          return (IDBand.rowName(a)||'').localeCompare(IDBand.rowName(b)||'', undefined, {sensitivity:'base'});
        });
        T2TStoryboard.setVisibleHeaders(moveList);
      }
      // Hands the shared DETAILS card an accurate PARENT/TOPIC breadcrumb
      // and a rows-by-id lookup for THIS Topic, so "Current Location"
      // reads correctly when DETAILS is opened from 9711 instead of
      // falling back to 9710's own stale/unset state (the "'What do you
      // want?' is no longer a project" confusion) — July 18, 2026.
      if(window.T2TStoryboard && T2TStoryboard.setIsxContext){
        var rowsById={};
        allRows.forEach(function(r){ rowsById[r.id]=r; });
        T2TStoryboard.setIsxContext({
          rowsById: rowsById,
          topicId: clusterId,
          topicText: (T2TShared.isxPath && T2TShared.isxPath.length) ? _isxLabel(T2TShared.isxPath[T2TShared.isxPath.length-1]) : '',
          parentText: (T2TShared.isxPath && T2TShared.isxPath.length>1) ? _isxLabel(T2TShared.isxPath[T2TShared.isxPath.length-2]) : null,
          // Card-details sweep, July 19, 2026: DETAILS also reads
          // _sboardTrashId/_sboardPurposeId directly for the
          // trash button states and the Purpose row in the Move list --
          // same 9710-only-state bug class as Current Location, just not
          // caught in the July 18 pass. Hand these over too.
          trashId: trashId,
          purposeId: purposeId
        });
      }
    }catch(e){ console.warn('_isxRenderBoard failed:', e); _isxShowError('Board didn\u2019t load: '+(e&&e.message?e.message:String(e))); }
  }


  // Named groups (sea-cluster-groups.js), Oct 7 2026 -- Larry: "Attach a
  // header to a cluster but without reorganizing them until we switch to
  // BLUE SKY." A lassoed set is NAMED in place: a dashed frame + name tab is
  // drawn around its cards and nothing moves. The cards only reorganize into
  // a real header when Blue Sky opens (T2TGroups.commit). The frame is pure
  // decoration (pointer-events:none) so tiles, lasso and pan work through it;
  // only its name tab is interactive: drag = move the whole group, double-click
  // = rename, x = ungroup.
  var _isxFrameRaf=0;
  function _isxScheduleFrames(){
    if(_isxFrameRaf) return;
    _isxFrameRaf=requestAnimationFrame(function(){ _isxFrameRaf=0; _isxDrawGroupFrames(); });
  }
  function _isxGroupTiles(groupId){
    var canvas=document.getElementById('isx-canvas'); if(!canvas) return [];
    return Array.prototype.filter.call(canvas.querySelectorAll('.isx-tile'), function(t){
      var r=_isxAllRowsById[t.dataset.isxId];
      return r && String(r.group_id)===String(groupId);
    });
  }
  function _isxDrawGroupFrames(){
    var canvas=document.getElementById('isx-canvas');
    if(!canvas || !window.T2TGroups) return;
    Array.prototype.forEach.call(canvas.querySelectorAll('.isx-group-frame'), function(f){ f.remove(); });
    var tid=_isxCurrentTopicId(); if(!tid) return;
    var groups=(T2TGroups.cached && T2TGroups.cached(tid)) || [];
    var PAD=16, TAB=26;
    groups.forEach(function(g){
      var tiles=_isxGroupTiles(g.id); if(!tiles.length) return;
      var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      tiles.forEach(function(t){
        var l=parseFloat(t.style.left)||0, tp=parseFloat(t.style.top)||0;
        var tw=t.offsetWidth||80, th=t.offsetHeight||60;
        x0=Math.min(x0,l); y0=Math.min(y0,tp); x1=Math.max(x1,l+tw); y1=Math.max(y1,tp+th);
      });
      var f=document.createElement('div');
      f.className='isx-group-frame'; f.dataset.groupId=g.id;
      f.style.left=(x0-PAD)+'px'; f.style.top=(y0-PAD-TAB)+'px';
      f.style.width=(x1-x0+PAD*2)+'px'; f.style.height=(y1-y0+PAD*2+TAB)+'px';
      var tab=document.createElement('div'); tab.className='isx-group-tab';
      var nm=document.createElement('span'); nm.className='isx-group-name'; nm.textContent=g.name||'(group)'; nm.title='Drag to move the group · double-click to rename';
      var x=document.createElement('button'); x.type='button'; x.className='isx-group-x'; x.textContent='×'; x.title='Ungroup (cards stay put)';
      tab.appendChild(nm); tab.appendChild(x); f.appendChild(tab);
      canvas.insertBefore(f, canvas.firstChild);
      x.addEventListener('mousedown', function(e){ e.stopPropagation(); });
      x.addEventListener('click', function(e){
        e.stopPropagation();
        T2TGroups.remove(tid, g.id).then(function(){
          tiles.forEach(function(t){ _isxPatchRow(t.dataset.isxId,{group_id:null}); });
          _isxDrawGroupFrames();
        }).catch(function(err){ _isxShowError('Couldn’t ungroup: '+(err&&err.message?err.message:String(err))); });
      });
      nm.addEventListener('dblclick', function(e){
        e.stopPropagation();
        nm.contentEditable='true'; nm.focus();
        var rg=document.createRange(); rg.selectNodeContents(nm); var sl=window.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
        function done(save){
          nm.contentEditable='false'; nm.removeEventListener('blur', onBlur); nm.removeEventListener('keydown', onKey);
          var v=(nm.textContent||'').trim();
          if(save && v && v!==g.name){ T2TGroups.rename(g.id, v).then(function(){ g.name=v; }).catch(function(){}); } else nm.textContent=g.name;
        }
        function onBlur(){ done(true); }
        function onKey(ev){ if(ev.key==='Enter'){ ev.preventDefault(); nm.blur(); } else if(ev.key==='Escape'){ ev.preventDefault(); nm.removeEventListener('blur', onBlur); done(false); } }
        nm.addEventListener('blur', onBlur); nm.addEventListener('keydown', onKey);
      });
      // Drag the name tab = move every card in the group together.
      tab.addEventListener('mousedown', function(e){
        if(e.target===x || nm.isContentEditable) return;
        e.preventDefault(); e.stopPropagation();
        var cam=(window.T2TCanvasCamera && T2TCanvasCamera.isAttached())?T2TCanvasCamera:null;
        var sx=e.clientX, sy=e.clientY, startC=cam?cam.screenToCanvas(e.clientX,e.clientY):null, moved=false;
        var orig=tiles.map(function(t){ return {left:parseFloat(t.style.left)||0, top:parseFloat(t.style.top)||0}; });
        var fl=parseFloat(f.style.left)||0, ft=parseFloat(f.style.top)||0;
        function onMove(ev){
          var dx,dy;
          if(startC){ var cc=cam.screenToCanvas(ev.clientX,ev.clientY); dx=cc.x-startC.x; dy=cc.y-startC.y; }
          else { dx=ev.clientX-sx; dy=ev.clientY-sy; }
          if(Math.abs(ev.clientX-sx)>3||Math.abs(ev.clientY-sy)>3) moved=true;
          tiles.forEach(function(t,i){ t.style.left=Math.round(orig[i].left+dx)+'px'; t.style.top=Math.round(orig[i].top+dy)+'px'; });
          f.style.left=Math.round(fl+dx)+'px'; f.style.top=Math.round(ft+dy)+'px';
        }
        function onUp(){
          document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp);
          if(!moved) return;
          tiles.forEach(function(t){
            var gx=parseFloat(t.style.left)||0, gy=parseFloat(t.style.top)||0, id=t.dataset.isxId;
            _isxCardPos[id]={x:gx,y:gy}; _isxSavePos(id,gx,gy); _isxPatchRow(id,{canvas_x:gx,canvas_y:gy});
          });
        }
        document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
      });
    });
  }

  // Fixed Trash icon (July 18, 2026) — small, pinned to the bottom-right of
  // the board viewport regardless of scroll, replacing the old "Trash is a
  // pile like any other header" treatment. Direct-drop fast lane: dropping
  // a loose (non-header) card here bypasses Parking Lot entirely, with a single
  // skippable confirm (localStorage "don't ask me again", separate from the
  // factory-reset one). Dropping a HEADER here keeps a heavier, non-
  // skippable confirm — trashing a whole header takes its contents with it,
  // a bigger blast radius than one duplicate/junk card.
  function _isxBuildTrashIcon(trashId){
    var ringLayer=document.getElementById('isx-header-ring');
    if(!ringLayer||!trashId) return;
    var t=document.createElement('div');
    t.className='isx-tile isx-trash-fixed';
    t.dataset.isxId=trashId;
    t.dataset.isxType='header';
    t.title='Trash';
    // Plain emoji rendered as a gray tofu box on some systems/fonts —
    // flagged live by Larry. Inline SVG instead, so it looks the same
    // (a real black trash-can outline) everywhere. July 18, 2026.
    t.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';
    ringLayer.appendChild(t);
  }

  function _isxHandleTrashDrop(rowId, trashId, isHeader){
    if(window.FGLockRules && FGLockRules.blockedTrash(rowId)){ _isxRenderBoard(true); return; }
    if(isHeader){
      if(!window.confirm('Trash this header and everything in it? This can\u2019t be undone.')){ _isxRenderBoard(true); return; }
      delete _isxCardPos[rowId]; delete _isxFanned[rowId];
      T2TStoryboard.moveCard(rowId, trashId).then(_isxRenderBoard);
      return;
    }
    if(localStorage.getItem('isxSkipTrashConfirm')==='1'){
      T2TStoryboard.moveCard(rowId, trashId).then(_isxRenderBoard);
      return;
    }
    _isxOpenTrashConfirm(rowId, trashId);
  }

  function _isxOpenTrashConfirm(rowId, trashId){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov){ T2TStoryboard.moveCard(rowId, trashId).then(_isxRenderBoard); return; }
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:8px">Trash this?</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;margin-bottom:10px">One-way \u2014 off the board for good.</div>'
      +'<label style="display:flex;align-items:center;gap:6px;font-size:calc(11px * var(--fg-text-scale,1));color:#7a6040;justify-content:center;margin-bottom:10px"><input type="checkbox" id="isx-trash-skip"> Don\u2019t ask me again</label>'
      +'<div style="display:flex;gap:6px"><button class="sc-ov-btn save" id="isx-trash-yes" style="flex:1">Trash it</button><button class="sc-ov-btn" id="isx-trash-no" style="flex:1">Cancel</button></div>'
      +'</div>';
    ov.classList.add('active');
    T().wire('isx-trash-no', function(){ T2TStoryboard.closeDetail(); _isxRenderBoard(true); });
    T().wire('isx-trash-yes', function(){
      var cb=document.getElementById('isx-trash-skip');
      if(cb&&cb.checked) localStorage.setItem('isxSkipTrashConfirm','1');
      T2TStoryboard.closeDetail();
      T2TStoryboard.moveCard(rowId, trashId).then(_isxRenderBoard);
    });
  }

  // A header pile: the header tile itself, plus its own real contents
  // rendered one of two ways depending on _isxFanned[row.id] — CLOSED
  // (default, every Topic opens this way): the actual child cards cascade
  // tightly behind the header, each nudged a few px further down-right
  // than the last, so only corners/edges peek out and focus stays on the
  // header — capped at a handful of visible slivers plus a "+N" badge for
  // the rest. OPEN: the same real cards scatter loosely around the pile's
  // own position, fully visible and individually draggable/lassoable.
  // Toggled by a single click on the header (see _isxMakeHeaderStackTile);
  // double-click still drills into the header as a Topic, unchanged.
  // Recurses into any nested header that's itself open. Larry, July 18,
  // 2026.
  //
  // `ephemeral` + `forcedPos` (added July 18, 2026, fixed alpha-ring
  // redesign): when this pile itself is still-untouched and living in the
  // ring layer, forcedPos is its computed ring position (skips
  // _isxResolvePos/_isxSavePos entirely — nothing is persisted just for
  // sitting in the ring). `ephemeral` propagates to every descendant that
  // has never been individually touched either, so a whole untouched
  // subtree rides along with the ring header instead of anchoring to a
  // position that may shift the next time the ring reflows. The instant
  // any single row in that subtree is dragged, IT gets a real persisted
  // position and drops out of ephemeral mode for good — same "stays put
  // until moved" rule as everywhere else on this board.
  async function _isxBuildHeaderPile(row, iconPrefix, w, h, canvas, anchor, ephemeral, forcedPos){
    var pileTile=_isxMakeHeaderStackTile(row, iconPrefix, w, h, anchor, ephemeral, forcedPos);
    canvas.appendChild(pileTile);
    var pilePos=forcedPos || pileTile._isxPos || _isxCardPos[row.id];
    var childEphemeral = !!ephemeral || row.canvas_x==null;
    var _sb=T().sb;
    var children=[];
    try{
      var res=await _sb.from('ideas').select('id,features,user_id,content_type,image_url,text_content,color,cluster_id,heart_count,is_gem,flag_counts,notes,sort_order,locked,canvas_x,canvas_y,assigned_user_id,key_slot_1,key_slot_2,key_slot_3,topic_owner_user_id,topic_scope_id,link_url,link_title,link_thumb,hide_primary_badge,show_primary_badge,priority,hide_priority_front,subject,subject_bold,subject_caps,subject_italic,home_id,subject_colon,hide_contents_front,front_hidden,tile_w,group_id,tall_face,checklist_look,box_checked,child_colors,board_bg_color')
        .eq('cluster_id',row.id).in('content_type',['image','text','link','header'])
        .order('created_at',{ascending:true}).limit(300);
      if(res.error) throw res.error;
      children=(res&&res.data)||[];
    }catch(e){
      console.warn('_isxBuildHeaderPile children fetch failed', e);
      _isxShowError('Some cards in \u201c'+(IDBand.rowName(row)||'this header')+'\u201d didn\u2019t load: '+(e&&e.message?e.message:String(e)));
    }
    if(!children.length) return;

    if(_isxFanned[row.id]){
      for(var i=0;i<children.length;i++){
        var c=children[i];
        if(c.content_type==='header'){ await _isxBuildHeaderPile(c, '', w, h, canvas, pilePos, childEphemeral); }
        else { canvas.appendChild(_isxMakeTile(c, w, h, pilePos, childEphemeral, i)); }
      }
    }
    // CLOSED state intentionally renders nothing extra (July 18, 2026,
    // flagged live by Larry): a header used to grow a taller cascade of
    // peeking sliver-cards the more children it had, so a full header
    // visibly looked "bigger" than a nearly-empty one. Every header now
    // shows the same fixed 3-layer stack look (see _isxMakeHeaderStackTile)
    // no matter how much is inside it — count is discoverable by opening
    // the pile or drilling in as a Topic, not by size at a glance.
  }

  function _isxMakeTile(row, w, h, anchor, ephemeral, idx){
    var t=document.createElement('div');
    t.className='isx-tile';
    t.dataset.isxId=row.id;
    t.dataset.isxType=row.content_type;
    t.dataset.isxLocked=(window.FGLockRules && FGLockRules.holds(row.id,'m'))?'1':'';   // nothing is dropped into a locked card
    // July 18, 2026 (Larry): 9710's own plain-card tile (_sboardMakeTile)
    // has always painted item.color onto the tile background — 9711's
    // never did, so a single-card recolor looked like it "didn't work" on
    // 9711 even though the Supabase row was saving correctly. Matches
    // 9710's behavior now.
    // Nov 24 2026 (Larry: the COLOR SELECTOR must work on every card on every board): paint the card's EFFECTIVE color (its own, else the one
    // inherited from above) through the one shared rule in controls/color-selector.js, not only a color stored on the card itself.
    var _isxColor=(window.T2TColorLook && T2TColorLook.effective) ? T2TColorLook.effective(row) : row.color;
    if(_isxColor) t.style.background=_isxColor;
    var pos=_isxResolvePos(row, w, h, anchor, ephemeral, idx);
    t.style.left=Math.round(pos.x)+'px'; t.style.top=Math.round(pos.y)+'px';
    t._isxPos=pos;
    var linkUrl=null;
    // SUBJECT + "Show contents on face of card", Sept 23 2026 -- Larry,
    // Master BB: "Subject / Contents optional did not work on Idea Board
    // yet... I want it to work just like on BB. Consistency." Same rule
    // as the Briefing Card and the Storyboard tiles: a SUBJECT shows as
    // a bold headline; the card's contents follow underneath unless its
    // "Show on face of card" is No. No SUBJECT = contents always show.
    var isxSubject=String(row.subject||'').trim();
    var isxShowContents=!isxSubject || !row.hide_contents_front;
    // Oct 31 2026 (Larry): weight and letter case come from the one shared SUBJECT look (controls/subject-look.js).
    var isxSubjectLook=window.T2TSubjectLook ? T2TSubjectLook.css(row) : 'font-weight:700;';
    var isxSubjectHTML=isxSubject ? '<div class="isx-tile-subject" style="'+isxSubjectLook+'line-height:1.2;word-break:break-word">'+String(isxSubject).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</div>' : '';
    if(row.content_type==='link'){
      var parsed=T2TMedia.parseText(row.text_content);
      linkUrl=parsed.url;
      t.classList.add('isx-link-tile');
    }
    if(!isxShowContents){
      t.innerHTML=isxSubjectHTML;
    } else if(row.content_type==='image'){
      // Oct 7 2026 (Larry): on the Sea of Ideas a picture shows as itself -- no card space around it. A picture with a Subject keeps the card
      // (the headline needs somewhere to sit). Blue Sky is untouched.
      if(!isxSubject){ t.classList.add('isx-bare'); t.innerHTML='<img>'; } else { t.innerHTML='<img style="height:52px">'+isxSubjectHTML; }
      var _isxImg=t.querySelector('img');
      if(window.T2TMedia&&T2TMedia.setThumbSrc) T2TMedia.setThumbSrc(_isxImg,row.image_url); else _isxImg.src=row.image_url;
      // A lazy picture with no size yet is 0px tall and can sit unloaded forever -- hold a small placeholder height until the real picture arrives.
      if(t.classList.contains('isx-bare')){ _isxImg.style.minHeight='60px'; var _isxDone=function(){ _isxImg.style.minHeight='0'; }; if(_isxImg.complete&&_isxImg.naturalWidth) _isxDone(); else _isxImg.addEventListener('load', _isxDone); }
    } else if(row.content_type==='link'){
      t.innerHTML=(row.image_url?'<img src="'+row.image_url+'" style="height:52px">':'')
        +isxSubjectHTML
        +'<div>\ud83d\udd17 '+(parsed.title||parsed.url)+'</div>';
    } else {
      t.innerHTML=isxSubjectHTML+'<div'+(isxSubject?' style="opacity:.85"':'')+'>'+(row.text_content||'')+'</div>';
    }
    // Same SHAPING card the Storyboard uses — full-size image view, heart,
    // notes, lock — so a card behaves identically on both screens. Used to
    // be reached via a corner-flip triangle (turned-up lower-right
    // corner); removed Sept 6 2026 (Larry: "remove the gray corners flip
    // option from all cards. Just double click to open cards.") — the
    // double-click below is now the only way in.
    // Person Assigned badge, Aug 9 2026 -- bridge pattern, the
    // initials cache/lookup lives in 9710's closure, this just borrows
    // it.
    // Oct 6 2026, Larry: initials follow the card's own eye (the TEAM list) here too -- the ID BAND controls apply on every board.
    if(window.T2TStoryboard && T2TStoryboard.assignedBadgeHTML) t.insertAdjacentHTML('beforeend', T2TStoryboard.assignedBadgeHTML(row));
    if(window.T2TStoryboard && T2TStoryboard.priorityBadgeHTML) t.insertAdjacentHTML('beforeend', T2TStoryboard.priorityBadgeHTML(row));
    // Bottom-left signal cluster: Signal Flags (Aug 3 2026, Larry:
    // "This option could be in every gear? Anywhere a traveler makes a
    // note or adds an idea") + Video/Link (Aug 11 2026) + Notes (added
    // Aug 22 2026 -- missed when 9710's own tile got Notes on Aug 15;
    // Larry: "ALL CARDS must display pencil on front if card contains
    // notes. RULE.") -- wrapped as one positioned unit as of Aug 15 2026
    // so they pack together with no dead space when only some are
    // present. This loose-idea tile has no Lock badge (never has),
    // matching its behavior before this refactor.
    if(window.T2TStoryboard && T2TStoryboard.signalRowHTML) t.insertAdjacentHTML('beforeend', T2TStoryboard.signalRowHTML(row, {lock:true, flags:true, notes:true, link:true}));
    // Double-click is the color-options shortcut every card has (locked
    // July 27, 2026) -- this loose-idea tile never had a double-click job
    // of its own before, so this is a straight addition, not a migration.
    t.addEventListener('dblclick', function(e){ e.stopPropagation(); T2TStoryboard.openDetailToColor(row); });
    // Reversed July 18, 2026 (was: gated off while ephemeral — see git
    // history). Larry hit this live ("Michael Vance ... cannot be moved")
    // and it read as a bug, not an acceptable limit. Dragging now always
    // wires up, even for a loose card still riding along with a still-
    // unsettled ring/ephemeral header: the very first drag calls
    // _isxSavePos, which gives it a real (canvas_x, canvas_y) and makes it
    // "settled" from then on — the exact same mechanism that already lets
    // a ring header itself detach into the canvas on first drag. Nested
    // HEADER piles were never gated this way to begin with (see
    // _isxMakeHeaderStackTile below) — this just brings loose cards in
    // line with how headers already behaved.
    _isxWireTileDrag(t, row.id, linkUrl, false);
    _isxWireTileResize(t, row);
    if(window.T2TWish) T2TWish.button(t, row, _isxShowToast);
    return t;
  }

  // Oct 7 2026 (Larry: "Some ideas are more important than others. We need to be able to hover to resize option for individual images."):
  // a bare picture on the Sea of Ideas shows a small corner handle on hover; drag it to make THIS picture bigger or smaller, proportions kept.
  // The width is saved on the card itself (ideas.tile_w), so it survives reloads. Works through the canvas camera (pan/zoom) like a tile drag.
  function _isxWireTileResize(tile, row){
    if(!tile.classList.contains('isx-bare') || (window.FGLockRules && FGLockRules.holds(row.id,'s'))) return;
    if(row.tile_w) tile.style.width=row.tile_w+'px';
    var h=document.createElement('div');
    h.className='isx-resize'; h.title='Drag to resize'; h.setAttribute('aria-label','Resize');
    h.innerHTML='<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 8 L8 2 M5 8 L8 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>';
    tile.appendChild(h);
    h.addEventListener('dblclick', function(e){ e.stopPropagation(); });
    h.addEventListener('mousedown', function(e){
      e.preventDefault(); e.stopPropagation();
      var cam=(window.T2TCanvasCamera && T2TCanvasCamera.isAttached())?T2TCanvasCamera:null;
      var startC=cam?cam.screenToCanvas(e.clientX, e.clientY):null, startX=e.clientX;
      var w0=tile.offsetWidth||112, now=w0;
      tile.classList.add('isx-resizing');
      function onMove(ev){
        var dx=startC?(cam.screenToCanvas(ev.clientX, ev.clientY).x-startC.x):(ev.clientX-startX);
        now=Math.max(48, Math.min(1200, Math.round(w0+dx)));
        tile.style.width=now+'px';
        _isxScheduleFrames();
      }
      async function onUp(){
        document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp);
        tile.classList.remove('isx-resizing');
        if(now===w0) return;
        row.tile_w=now;
        try{ var up=await FGCard.change(row.id, {tile_w:now}); if(up.error) throw up.error; }
        catch(err){ console.warn('Resize save failed:', err); }
      }
      document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
    });
  }

  // Header buckets — redesigned July 18, 2026 as freeform piles: live
  // directly on #isx-canvas at their own persisted (canvas_x, canvas_y)
  // instead of a fixed flex-wrap strip (the #isx-header-strip approach
  // from July 14, 2026 — see the CSS, now hidden/unused). Same
  // stacked-card look as 9710's own header tiles. Built on the isx
  // mouse-drag system so dragging one onto the TOPIC rung drills in, or
  // onto another pile nests it (pinned=true — see _isxWireTileDrag); a
  // plain reposition drop just persists its new spot. Single click
  // toggles the pile open/closed (see _isxBuildHeaderPile); double-click
  // still drills straight into it as a Topic. Always a valid drop target
  // for loose ideas. Parking Lot is an ordinary header now (July 18, 2026 —
  // fully in the ring/canvas rotation like any content header). Trash is
  // its own fixed icon (see _isxBuildTrashIcon), no longer a stack tile.
  function _isxMakeHeaderStackTile(row, iconPrefix, w, h, anchor, ephemeral, forcedPos){
    var t=document.createElement('div');
    t.className='isx-tile isx-stack-tile';
    t.dataset.isxId=row.id;
    t.dataset.isxType=row.content_type;
    t.dataset.isxLocked=(window.FGLockRules && FGLockRules.holds(row.id,'m'))?'1':'';   // nothing is dropped into a locked card
    var pos = forcedPos || _isxResolvePos(row, w||600, h||600, anchor, ephemeral);
    t.style.left=Math.round(pos.x)+'px'; t.style.top=Math.round(pos.y)+'px';
    t._isxPos=pos;
    var bg=((window.T2TColorLook && T2TColorLook.effective) ? T2TColorLook.effective(row) : row.color)||'#fff';
    t.innerHTML='<div class="isx-stack-layer" style="top:5px;left:5px;background:'+bg+'"></div>'
      +'<div class="isx-stack-layer" style="top:2.5px;left:2.5px;background:'+bg+'"></div>'
      +'<div class="isx-stack-front" style="background:'+bg+'">'
        +'<div>'+(iconPrefix||'')+(IDBand.rowName(row)||'(untitled)')+'</div>'
      +'</div>';
    // Person Assigned badge, Aug 9 2026 -- header piles get the same
    // badge as plain cards.
    var isxStackFront=t.querySelector('.isx-stack-front');
    if(isxStackFront && window.T2TStoryboard && T2TStoryboard.assignedBadgeHTML) isxStackFront.insertAdjacentHTML('beforeend', T2TStoryboard.assignedBadgeHTML(row));
    if(isxStackFront && window.T2TStoryboard && T2TStoryboard.priorityBadgeHTML) isxStackFront.insertAdjacentHTML('beforeend', T2TStoryboard.priorityBadgeHTML(row));
    // Bottom-left signal cluster: Lock, Signal Flags, Notes -- Aug 15 2026
    // (Lock/Flags; Larry: "is the LOCK not just another FLAG?"), Aug 22
    // 2026 (Notes -- missed here the same way it was missed on 9710's own
    // top-level header pill; Larry: "ALL CARDS must display pencil on
    // front if card contains notes. RULE."). Lock used to be its own
    // standalone top-right .isx-stack-lock icon; Signal Flags (Aug 3 2026,
    // "widened same day to every card type ... header piles get the same
    // on-card dots as plain cards now") used to be its own unwrapped call.
    // All now come from one wrapped call so they pack together with no
    // dead space when only some are present -- this is what fixed the
    // "Blue star sitting halfway across the card" bug Larry caught on the
    // Marketing header.
    if(isxStackFront && window.T2TStoryboard && T2TStoryboard.signalRowHTML) isxStackFront.insertAdjacentHTML('beforeend', T2TStoryboard.signalRowHTML(row, {lock:true, flags:true, notes:true}));
    // Single click = toggle this pile open/closed (spread its real cards
    // out to view/reorganize, or gather them back into the cascade) -- a
    // plain click waits ~250ms to make sure a second one isn't coming
    // before it acts, so a genuine double-click never flashes the pile
    // open first. Larry, July 18, 2026. Double-click used to drill into
    // the header as a Topic; that's now done by dragging the pile onto
    // the TOPIC box instead (already-working drop target below), freeing
    // double-click to be the color-options shortcut every other card has
    // -- locked July 27, 2026.
    t.addEventListener('click', function(e){
      e.stopPropagation();
      if(_isxClickTimers[row.id]) return;
      _isxClickTimers[row.id]=setTimeout(function(){
        delete _isxClickTimers[row.id];
        if(_isxFanned[row.id]) delete _isxFanned[row.id]; else _isxFanned[row.id]=true;
        _isxRenderBoard(true);
      }, 250);
    });
    t.addEventListener('dblclick', function(e){
      e.stopPropagation();
      if(_isxClickTimers[row.id]){ clearTimeout(_isxClickTimers[row.id]); delete _isxClickTimers[row.id]; }
      T2TStoryboard.openDetailToColor(row);
    });
    // Ring-anchored headers (forcedPos given) detach into the freeform
    // canvas the instant they're dragged — see _isxWireTileDrag's ringMode
    // handling, which converts the drop's board-relative coordinates into
    // real canvas coordinates before persisting.
    _isxWireTileDrag(t, row.id, null, true, !!forcedPos);
    return t;
  }

  // Manual drag. Positions now persist to Supabase (canvas_x/canvas_y on
  // `ideas`, via _isxSavePos) rather than living only for the browser
  // session — updated as part of the freeform pile canvas redesign, July
  // 18, 2026 (CLUSTER's own starburst is still session-only; this screen
  // diverged from that once positions needed to survive reload). A link
  // tile still needs to open on a genuine click; a small movement
  // threshold is what tells a drag apart from a click on the same element.
  // `ringMode` (added July 18, 2026): true only for a header tile currently
  // rendered in #isx-header-ring. Dragging still just follows the cursor
  // in board-relative pixels like any tile — the one difference is at
  // drop: board-relative coordinates get the current scroll offset added
  // back in before being saved, so the persisted (canvas_x, canvas_y) means
  // the same thing it always has once this header re-renders on the real,
  // scrollable canvas from now on.
  function _isxWireTileDrag(tile, rowId, linkUrl, pinned, ringMode){
    var startX, startY, origLeft, origTop, moved;
    tile.addEventListener('mousedown', function(e){
      e.preventDefault();
      var board=document.getElementById('isx-board');
      var scroller=document.getElementById('isx-canvas-scroll');
      var canvasEl=document.getElementById('isx-canvas');
      startX=e.clientX; startY=e.clientY; moved=false;
      origLeft=parseFloat(tile.style.left)||0; origTop=parseFloat(tile.style.top)||0;
      var startScrollLeft=scroller?scroller.scrollLeft:0, startScrollTop=scroller?scroller.scrollTop:0;
      // Camera (board-canvas-camera.js), Sept 29 2026. A tile on the canvas
      // is measured in canvas units, so its drag distance is the cursor's
      // travel through the camera, not raw client pixels. Ring tiles live in
      // the fixed, unscaled ring layer and keep plain client deltas.
      var cam=(window.T2TCanvasCamera && T2TCanvasCamera.isAttached())?T2TCanvasCamera:null;
      var startC=(cam && !ringMode)?cam.screenToCanvas(e.clientX, e.clientY):null;
      if(cam) cam.setCurrent(rowId);

      // Lasso-selected group (2+) moves together, relative positions kept
      // — same convention as 9710's own CLUSTER lasso. Snapshot every
      // selected tile's starting left/top once, here at drag start. A
      // group drag only ever repositions (no reparent/promote/fan) — same
      // restriction CLUSTER's group-drag has. Freeform pile canvas
      // redesign — Larry, July 18, 2026.
      var isGroup = !!(_isxSelected[rowId] && Object.keys(_isxSelected).length>1);
      var groupEls=null, groupOrig=null;
      if(isGroup && canvasEl){
        groupEls=Array.prototype.filter.call(canvasEl.querySelectorAll('.isx-tile'), function(t){ return _isxSelected[t.dataset.isxId]; });
        groupOrig=groupEls.map(function(t){ return {left:parseFloat(t.style.left)||0, top:parseFloat(t.style.top)||0}; });
      }

      // Sliding-window navigation, added July 12, 2026 — the same free-drag gesture
      // used for repositioning a card on the canvas also doubles as a way to
      // recenter the ladder directly onto this card by dropping it on the
      // TOPIC box (Subber -> Topic in one move). The old Header-rung drop
      // target was removed July 13, 2026 along with the Header rung itself
      // (no bucket selection lives on this screen anymore) — moving a card
      // to a specific Header is DETAILS-card-back's job now.
      var topicRungEl=document.getElementById('isx-topic-box');
      function overEl(el, ev){
        if(!el) return false;
        var r=el.getBoundingClientRect();
        return ev.clientX>=r.left && ev.clientX<=r.right && ev.clientY>=r.top && ev.clientY<=r.bottom;
      }
      // Drop-onto-another-tile — July 14, 2026. Dropping a loose idea onto
      // an existing header stack moves it there directly (no prompt, it
      // already has a home). Dropping it onto another loose idea groups
      // them: the target becomes a header (name optional — see
      // _isxOfferStackName) and the dragged card nests under it. Locked
      // tiles and the tile being dragged itself are never valid targets.
      function findTileTarget(ev){
        var tiles=board.querySelectorAll('.isx-tile');
        for(var i=0;i<tiles.length;i++){
          var el=tiles[i];
          if(el===tile || el.dataset.isxLocked) continue;
          if(overEl(el, ev)) return el;
        }
        return null;
      }
      function clearRungHighlights(){
        if(topicRungEl) topicRungEl.classList.remove('isx-rung-dropready');
        board.querySelectorAll('.isx-tile-dropready').forEach(function(el){ el.classList.remove('isx-tile-dropready'); });
      }
      // Edge auto-scroll — July 14, 2026. #isx-canvas-scroll is the scroll
      // container for the whole freeform canvas. Dragging a tile near the
      // canvas edge still scrolls to reach more cards, same as 9710's own
      // edge-scroll on its board-wrap.
      var EDGE=56, MAXSPEED=16;
      function edgeScroll(ev){
        if(!scroller) return;
        var r=scroller.getBoundingClientRect();
        var x=ev.clientX, y=ev.clientY;
        var vx=0, vy=0;
        if(x>=r.left && x<=r.right){
          if(x-r.left<EDGE) vx=-MAXSPEED*(1-(x-r.left)/EDGE);
          else if(r.right-x<EDGE) vx=MAXSPEED*(1-(r.right-x)/EDGE);
        }
        if(y>=r.top && y<=r.bottom){
          if(y-r.top<EDGE) vy=-MAXSPEED*(1-(y-r.top)/EDGE);
          else if(r.bottom-y<EDGE) vy=MAXSPEED*(1-(r.bottom-y)/EDGE);
        }
        if(!vx && !vy) return;
        // With the camera on, the canvas no longer scrolls natively: the
        // camera pans the opposite way instead (content moves toward the
        // cursor's edge). Same speeds as before.
        if(cam) cam.panBy(-vx, -vy);
        else{ scroller.scrollLeft+=vx; scroller.scrollTop+=vy; }
      }
      function onMove(ev){
        edgeScroll(ev);
        // Compensate for however much the canvas has auto-scrolled since
        // mousedown, or the tile drifts from the cursor as soon as
        // edgeScroll kicks in — raw client-coordinate delta alone stops
        // matching canvas-local position the moment the container scrolls
        // underneath a fixed cursor position. With the camera on, the
        // cursor's position in canvas units already includes any pan/zoom
        // since mousedown, so that IS the compensation.
        var dx, dy, moveDx, moveDy;
        if(startC){
          var cc=cam.screenToCanvas(ev.clientX, ev.clientY);
          dx=cc.x-startC.x; dy=cc.y-startC.y;
          moveDx=ev.clientX-startX; moveDy=ev.clientY-startY;   // click-vs-drag threshold stays in screen pixels
        } else {
          var scrollDx=scroller?(scroller.scrollLeft-startScrollLeft):0;
          var scrollDy=scroller?(scroller.scrollTop-startScrollTop):0;
          dx=(ev.clientX-startX)+scrollDx; dy=(ev.clientY-startY)+scrollDy;
          moveDx=dx; moveDy=dy;
        }
        if(Math.abs(moveDx)>3||Math.abs(moveDy)>3) moved=true;
        tile.style.left=Math.round(origLeft+dx)+'px';
        tile.style.top=Math.round(origTop+dy)+'px';
        _isxScheduleFrames();
        if(groupEls){
          groupEls.forEach(function(t,i){
            if(t===tile) return;
            t.style.left=Math.round(groupOrig[i].left+dx)+'px';
            t.style.top=Math.round(groupOrig[i].top+dy)+'px';
          });
          return; // group drag never reparents/promotes/fans — reposition only
        }
        clearRungHighlights();
        if(moved){
          if(overEl(topicRungEl, ev)) topicRungEl.classList.add('isx-rung-dropready');
          else{ var tgt=findTileTarget(ev); if(tgt) tgt.classList.add('isx-tile-dropready'); }
        }
      }
      function onUp(ev){
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        if(groupEls){
          if(moved){
            groupEls.forEach(function(t){
              var gx=parseFloat(t.style.left)||0, gy=parseFloat(t.style.top)||0;
              _isxCardPos[t.dataset.isxId]={x:gx,y:gy};
              _isxSavePos(t.dataset.isxId, gx, gy);
              _isxPatchRow(t.dataset.isxId, {canvas_x:gx, canvas_y:gy});
            });
          }
          _isxScheduleFrames();
          return;
        }
        clearRungHighlights();
        var tileTarget = moved ? findTileTarget(ev) : null;
        if(moved && overEl(topicRungEl, ev)){
          delete _isxFanned[rowId];
          _isxPromoteCardToTopic(rowId);
        } else if(moved && tileTarget && tileTarget.classList.contains('isx-trash-fixed')){
          _isxHandleTrashDrop(rowId, tileTarget.dataset.isxId, pinned);
        } else if(moved && tileTarget){
          if(tileTarget.dataset.isxType==='header'){
            delete _isxCardPos[rowId]; delete _isxFanned[rowId];
            T2TStoryboard.moveCard(rowId, tileTarget.dataset.isxId);
          } else {
            _isxFetchRow(tileTarget.dataset.isxId).then(function(targetRow){
              if(targetRow) _isxOfferStackName(rowId, targetRow);
            });
          }
        } else if(moved){
          var finalX=parseFloat(tile.style.left)||0, finalY=parseFloat(tile.style.top)||0;
          if(ringMode){
            if(cam){
              // Detaching from the fixed ring onto the zoomed/panned canvas:
              // convert where the tile sits on screen into canvas units.
              var landed=cam.ringToCanvas(finalX, finalY, document.getElementById('isx-header-ring'));
              finalX=landed.x; finalY=landed.y;
            } else {
              finalX += scroller?scroller.scrollLeft:0;
              finalY += scroller?scroller.scrollTop:0;
            }
          }
          _isxCardPos[rowId]={x:finalX,y:finalY};
          _isxSavePos(rowId, finalX, finalY);
          _isxPatchRow(rowId, {canvas_x:finalX, canvas_y:finalY});
          _isxScheduleFrames();
          // A moved header pile needs a refresh so its cascade/spread
          // children re-anchor around its new spot; a loose idea doesn't
          // need the whole board reloaded for a nudge.
          if(pinned) _isxRenderBoard(true);
        } else if(linkUrl){
          window.open(linkUrl, '_blank', 'noopener');
        }
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  }

  // Lasso-select on blank canvas — mousedown on empty space (not on a
  // tile) draws a selection rectangle; releasing selects every real tile
  // it overlaps (cascade slivers are inert and excluded, since they don't
  // carry the .isx-tile class). Dragging any selected tile then moves the
  // whole selection together — see _isxWireTileDrag. A click with no real
  // movement just clears the current selection. Ported from 9710's
  // CLUSTER lasso — Larry, July 18, 2026.
  function _isxClearSelection(){
    var canvas=document.getElementById('isx-canvas');
    _isxSelected={};
    if(!canvas) return;
    Array.prototype.forEach.call(canvas.querySelectorAll('.isx-tile'), function(t){
      t.classList.remove('isx-selected');
    });
  }

  // Drop one loose idea onto another — groups them by promoting the target
  // to a header. Naming is optional (Larry, July 14, 2026): Save renames
  // the new header, Skip/blank keeps the target's own existing text as the
  // header name — there is no "cancel and stay loose" path here, unlike
  // CLUSTER's own _clusterOfferStack, which forces a name or nothing
  // happens at all. Renaming later is always available via DETAILS.
  function _isxOfferStackName(draggedId, targetRow){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    var targetName=IDBand.rowName(targetRow)||'(untitled)';
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:4px">Name this cluster</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#7a6040;font-style:italic;margin-bottom:10px">Skip to keep \u201c'+targetName+'\u201d as the header name \u2014 rename anytime from DETAILS.</div>'
      +'<label style="display:block;font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;color:#7a6040;margin-bottom:4px;text-align:left">SUBJECT:</label>'
      +'<input id="isx-stack-name" type="text" placeholder="'+targetName+'" style="width:100%;border:1px solid #cfe4f2;border-radius:8px;padding:8px;font-family:inherit;font-size:calc(13px * var(--fg-text-scale,1));margin-bottom:10px;box-sizing:border-box">'
      +'<div style="display:flex;gap:6px"><button class="sc-ov-btn save" id="isx-stack-save" style="flex:1">Save</button><button class="sc-ov-btn" id="isx-stack-skip" style="flex:1">Skip</button></div>'
      +'</div>';
    ov.classList.add('active');
    var input=document.getElementById('isx-stack-name');
    if(input) setTimeout(function(){ input.focus(); }, 50);
    function commit(name){ T2TStoryboard.closeDetail(); _isxCommitStackIntoHeader(draggedId, targetRow, name); }
    T().wire('isx-stack-skip', function(){ commit(null); });
    T().wire('isx-stack-save', function(){
      var name=((document.getElementById('isx-stack-name')||{}).value||'').trim();
      commit(name||null);
    });
    if(input) input.addEventListener('keydown', function(e){
      if(e.key==='Enter'){ document.getElementById('isx-stack-save').click(); }
      else if(e.key==='Escape'){ document.getElementById('isx-stack-skip').click(); }
    });
  }

  async function _isxCommitStackIntoHeader(draggedId, targetRow, name){
    var _sb=T().sb;
    try{
      if(targetRow.content_type!=='header'){
        var updates={content_type:'header', color:null};   // Nov 24 2026: a card that becomes a header takes the header color of its parents
        if(name) updates.text_content=name;
        var upd=await FGCard.change(targetRow.id, updates);
        if(upd.error) throw upd.error;
      } else if(name){
        var upd2=await FGCard.change(targetRow.id, {text_content:name});
        if(upd2.error) throw upd2.error;
      }
      delete _isxCardPos[draggedId];
      await T2TStoryboard.moveCard(draggedId, targetRow.id);
    }catch(err){ _isxShowError('Couldn\u2019t group these: '+(err&&err.message?err.message:String(err))); }
  }

  // Drag-to-Topic: recenters the ladder directly onto a floating card, the
  // same destination as if it had first been promoted to Header and then
  // "View as Topic"d — this just skips the intermediate step. No content_type
  // change needed; a Topic doesn't have to already be a header row (same
  // auto-promotion-is-earned principle the board already uses elsewhere).
  async function _isxPromoteCardToTopic(rowId){
    var row=await _isxFetchRow(rowId);
    if(!row) return;
    delete _isxCardPos[rowId];
    delete _isxFanned[rowId];
    T2TShared.isxPath.push({id:row.id, text:((window.IDBand?IDBand.rowName(row):(row.subject||row.text_content)))||'(untitled)'});
    T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
    await _isxRenderLadder();
    await _isxRenderBoard();
    await _isxPersistLastTopic();
  }

  // Drag-to-Header: promotes a floating card to a header row (if it isn't
  // one already) and selects it as the current Header target. Topic doesn't
  // change — this is the one-step version of naming a header then picking
  // it from the dropdown.
  async function _isxPromoteCardToHeader(rowId){
    var row=await _isxFetchRow(rowId);
    if(!row) return;
    if(row.content_type!=='header'){
      try{
        var upd=await FGCard.change(rowId, {content_type:'header', color:null}, {select:true, throws:true});
        row=upd.data;
        _isxAddRow(row);
      }catch(e){
        _isxShowError('Couldn\u2019t promote to header: '+(e&&e.message?e.message:String(e)));
        return;
      }
    }
    delete _isxCardPos[rowId];
    T2TShared.isxHeaderId=row.id; T2TShared.isxHeaderLabel=((window.IDBand?IDBand.rowName(row):(row.subject||row.text_content)))||'(untitled)';
    await _isxRenderLadder();
    await _isxRenderBoard();
  }

  async function _isxFetchRow(rowId){
    var _sb=T().sb;
    try{
      var res=await _sb.from('ideas').select('id,features,user_id,content_type,text_content,cluster_id,adds_org,org_name,image_url,color,locked,canvas_x,canvas_y,assigned_user_id,topic_owner_user_id,topic_scope_id,link_url,link_title,link_thumb,hide_primary_badge,show_primary_badge,priority,hide_priority_front,subject,subject_bold,subject_caps,subject_italic,home_id,subject_colon,hide_contents_front,front_hidden,tile_w,group_id,tall_face,checklist_look,box_checked,child_colors,board_bg_color').eq('id',rowId).single();
      if(res.error) throw res.error;
      return res.data;
    }catch(e){
      _isxShowError('Couldn\u2019t read that card: '+(e&&e.message?e.message:String(e)));
      return null;
    }
  }

  // Eye replaces the compass this iteration: instead of the text "Where
  // This Sits" tree, it jumps straight to the real visual Storyboard for
  // wherever the traveler currently is in Idea Session.
  function _isxOpenStoryboardView(){
    T2TMedia.openBoard(_isxCurrentTopicId());
  }

  // Compass ("Where This Sits") manages #isx-popup-layer directly rather
  // than through IdeaCapture — it's not part of the 1170/9713-9715 capture
  // family, just a fellow user of the same shared overlay element. This
  // is its own close, scoped to itself. Locked July 16, 2026.
  function _isxCloseCompass(){
    var layer=document.getElementById('isx-popup-layer');
    if(layer){ layer.classList.remove('active'); layer.innerHTML=''; }
  }

  async function _isxOpenCompass(){
    var layer=document.getElementById('isx-popup-layer');
    if(!layer) return;
    var apexId=T2TShared.isxPath[0].id;
    var byId={}, kidsOf={};
    try{
      var _sb=T().sb;
      var u=await _sb.auth.getUser(); var user=u&&u.data&&u.data.user;
      if(user){
        var res=await _sb.from('ideas').select('id,text_content,subject,cluster_id').eq('user_id',user.id).eq('content_type','header');
        (res.data||[]).forEach(function(r){ byId[r.id]=r; (kidsOf[r.cluster_id]=kidsOf[r.cluster_id]||[]).push(r.id); });
      }
    }catch(e){ console.warn('_isxOpenCompass fetch failed:', e); }

    function keyOf(idPath){ return idPath.join('/'); }
    function renderNode(idPath){
      var id=idPath[idPath.length-1];
      var name=byId[id]?((window.IDBand?IDBand.rowName(byId[id]):(byId[id].subject||byId[id].text_content))):T2TShared.isxPath[0].text;
      var isHere = keyOf(idPath)===keyOf(T2TShared.isxPath.map(function(p){return p.id;}));
      var html='<div class="isx-tnode'+(isHere?' here':'')+'" data-path="'+idPath.join('|')+'">'+(isHere?'\ud83d\udccd ':'')+name+'</div>';
      var kids=kidsOf[id]||[];
      if(kids.length){
        var pathIds=T2TShared.isxPath.map(function(p){return p.id;});
        var onPathChild = pathIds.length>idPath.length && keyOf(pathIds.slice(0,idPath.length))===keyOf(idPath) ? pathIds[idPath.length] : null;
        var expanded=_isxExpanded[keyOf(idPath)];
        var shown = expanded ? kids : (onPathChild ? [onPathChild] : []);
        var hidden = kids.filter(function(k){ return shown.indexOf(k)===-1; });
        html+='<div class="isx-tkids">';
        shown.forEach(function(k){ html+=renderNode(idPath.concat([k])); });
        if(hidden.length) html+='<div class="isx-tchip" data-expand="'+keyOf(idPath)+'">+ '+hidden.length+' more here</div>';
        html+='</div>';
      }
      return html;
    }

    layer.innerHTML='<div class="isx-tree-card"><button class="isx-pclose" id="isx-p-close">\u2715</button>'
      +'<div class="isx-ptitle" style="font-size:calc(20px * var(--fg-text-scale,1))">\ud83e\udded Where This Sits</div>'
      +'<div class="isx-psub">\ud83d\udccd marks you. Tap a name to jump there. Tap "+N more" to reveal the rest.</div>'
      +renderNode([apexId])+'</div>';
    layer.classList.add('active');
    document.getElementById('isx-p-close').onclick=_isxCloseCompass;
    layer.querySelectorAll('.isx-tnode').forEach(function(el){
      el.onclick=async function(){
        var ids=el.getAttribute('data-path').split('|');
        var chain=ids.map(function(id, i){ return {id:id, text: i===0?T2TShared.isxPath[0].text:(byId[id]?((window.IDBand?IDBand.rowName(byId[id]):(byId[id].subject||byId[id].text_content))):'')}; });
        T2TShared.isxPath=chain; T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
        _isxCloseCompass();
        await _isxRenderLadder(); await _isxRenderBoard();
      };
    });
    layer.querySelectorAll('.isx-tchip').forEach(function(el){
      el.onclick=function(){ _isxExpanded[el.getAttribute('data-expand')]=true; _isxOpenCompass(); };
    });
  }

  // Lets DETAILS' shared color swatch (openSbDetail, in
  // idea-storyboard-9710.js) patch a single on-screen 9711 tile directly
  // instead of forcing a full board reload for a one-card color change —
  // Larry asked for this July 18, 2026 ("change just one item without
  // refreshing the entire screen"). Handles both header stack tiles
  // (3 layered divs) and plain idea/link/image tiles (background directly
  // on the tile itself, matching _isxMakeTile). Returns false only if the
  // tile isn't currently on screen, so the caller falls back to a full
  // refresh (e.g. a card nested inside a still-closed pile).
  function _isxPatchTileColor(id, color){
    var board=document.getElementById('isx-board');
    if(!board) return false;
    var tile=board.querySelector('.isx-tile[data-isx-id="'+id+'"]');
    if(!tile) return false;
    if(tile.classList.contains('isx-stack-tile')){
      Array.prototype.forEach.call(tile.querySelectorAll('.isx-stack-layer, .isx-stack-front'), function(layer){
        layer.style.background=color;
      });
    } else {
      tile.style.background=color;
    }
    return true;
  }

  window.T2TSession = {
    toggleFullscreen: _isxToggleFullscreen
  };
  if(window.T2TStoryboard) window.T2TStoryboard.isxPatchColor = _isxPatchTileColor;

  window.T2TSea = {
    openTrash: async function(){
      try{
        var tid=await T2TStoryboard.ensureTrashHeader();
        T2TShared.filter=tid;
      }catch(e){ T2TShared.filter=null; }
      T().nav('s-sea-of-ideas-cluster');
    },
    openBoard: function(boardId){ T2TMedia.openBoard(boardId); },
    openIdeaCapture: function(ctx){
      // Logged July 8, 2026 — now opens the new Idea Session screen (9215)
      // instead of legacy 9210. 9210-9214 are left fully in place and still
      // reachable (s-idea's "Add an Idea" trivia link) as a fallback.
      T2TShared.ideaCaptureCtx=ctx||null;
      T2TShared.returnToBoard=!!(ctx&&ctx.returnToBoard);
      T2TShared.returnBoardId=(ctx&&ctx.boardId!==undefined)?ctx.boardId:null;
      T().nav('s-idea-session');
    },
    // Larry, July 29 2026: the TV remote's 💡 knob used to call
    // openIdeaCapture above, which loads the full 9711 board (fetching
    // the sticky Topic, rendering the ladder + canvas) just so it could
    // auto-pop 1170 on top a moment later — slow and "bulky" for what's
    // meant to be a quick jot. This skips 9711 entirely: resolves the
    // same sticky target (last-used Topic, or the Wish Tank apex on a
    // first visit — identical logic to _isxInit, just without rendering
    // anything) and opens 1170 directly on the global isx-popup-layer,
    // exactly the way 9710's own [+] circles already do via
    // _sboardOpenQuickCapture. No board underneath means no board to
    // refresh, so no onSaved callback is needed — the save itself is
    // already silent (resets the card for the next idea, no dialog).
    quickAddIdea: async function(){
      try{
        await _isxInit(null);
      }catch(e){
        console.error('Quick idea add: could not resolve a target Topic', e);
        return;
      }
      try{ await _isxEnsureSeaHome(); }catch(e){ console.warn('Sea board lookup failed', e); }
      var _icPath2=T2TShared.isxPath||[];
      window.IdeaCapture.open({
        headerId: T2TShared.isxHeaderId || _isxSeaHomeIdNow(),
        headerLabel: T2TShared.isxHeaderLabel,
        boardId: _isxCurrentTopicId(),
        projectLabel: _icPath2.length ? _icPath2[0].text : null,
        topicLabel: _icPath2.length ? _icPath2[_icPath2.length-1].text : null,
        projectId: _icPath2.length ? _icPath2[0].id : null
      });
    },
    // Oct 6 2026: shared card edits (DETAILS, the TEAM eye) patch the Blue Sky cache AND this board's own, so a cache render shows them.
    patchRow: _isxPatchRow,
    getCurrentBoardContext: function(){ return T2TShared.currentTopicId?{boardId:T2TShared.currentTopicId}:null; },
    getDefaultHeaderId: T2TMedia.getDefaultHeaderId,
    resolveOEmbed: T2TMedia.resolveOEmbed,
    // Exposed July 18, 2026 so renderSeaBoard (idea-storyboard-9710.js) can
    // delegate here when 9711 is the active screen — DETAILS is shared
    // between both boards and every action inside it (color, heart, lock,
    // trash, move) used to unconditionally refresh 9710's own board, which
    // does nothing visible while 9711 is what's actually on screen.
    // Fixed to also call _isxRenderLadder, not just _isxRenderBoard — the
    // ladder (PROJECT/PARENT/TOPIC chrome, including TOPIC's own color)
    // never re-ran after a DETAILS action, which is why recoloring TOPIC
    // still looked like it wasn't working even after the color itself
    // saved correctly and the delegation fix above landed. July 18, 2026.
    renderBoard: function(fromCache){ if(!fromCache) _isxRenderLadder(); return _isxRenderBoard(fromCache); },
    // Aug 9 2026 (Supabase egress fix) -- idea-storyboard-9710.js's own
    // realtime handler (_sboardApplyRemoteIdea) is the only place that
    // listens for live 'ideas' changes; it calls this straight after
    // patching its own cache so 9711's cache stays correct too, whether
    // or not 9711 happens to be the active screen when the update lands.
    // Same account-scope guard as the 9710 side: the cache this was built
    // from only ever holds rows from THIS tab's real fetches, all scoped
    // to .eq('user_id', user.id) -- a shared-board collaborator's row is
    // never in it regardless of what RLS lets this tab see over realtime.
    applyRemoteIdeaPatch: function(evt, row, oldRow){
      if(evt==='DELETE'){
        if(oldRow) delete _isxAllRowsById[oldRow.id];
        return;
      }
      if(!row) return;
      var member=T().getMember && T().getMember();
      if(!member || String(row.user_id)===String(member.user_id)) _isxAllRowsById[row.id]=row;
    },
    // Shared lasso (lasso-select.js), Oct 3 2026 -- this board hands the
    // shared tool just what it cannot see from outside: the current
    // Topic's headers, the group-drag selection state, and a bulk move.
    // The lasso itself (the dashed loop, ALT-F, the move bar) lives in
    // lasso-select.js; the old rectangle lasso that used to sit here
    // was retired in its favor.
    lassoHooks: {
      headers: function(){
        var tid=_isxCurrentTopicId(), out=[];
        Object.keys(_isxAllRowsById).forEach(function(k){
          var r=_isxAllRowsById[k];
          if(r && r.content_type==='header' && String(r.cluster_id)===String(tid) && k!==_isxTrashId && !(window.T2TPlan && T2TPlan.isContainer(r)))
            out.push({id:r.id, name:IDBand.rowName(r)||'(untitled)'});
        });
        out.sort(function(a,b){ return a.name.localeCompare(b.name); });
        return out;
      },
      setSelected: function(ids){
        _isxSelected={};
        (ids||[]).forEach(function(id){ _isxSelected[id]=true; });
        var canvas=document.getElementById('isx-canvas');
        if(canvas) Array.prototype.forEach.call(canvas.querySelectorAll('.isx-tile'), function(t){
          t.classList.toggle('isx-selected', !!_isxSelected[t.dataset.isxId]);
        });
      },
      addHeader: async function(name){
        var row=await T2TData.createHeader(name, _isxCurrentTopicId());
        _isxAddRow(row);
        return row;
      },
      // Named groups (Oct 7 2026): name a set in place -- nothing moves.
      labelGroup: async function(ids, name){
        var tid=_isxCurrentTopicId(); if(!tid) throw new Error('No topic open');
        var g=await T2TGroups.create(tid, name, ids);
        ids.forEach(function(id){ _isxPatchRow(id,{group_id:g.id}); });
        // a card that moved to the new group may have emptied an older one
        var live={}; Object.keys(_isxAllRowsById).forEach(function(k){ var r=_isxAllRowsById[k]; if(r && r.group_id) live[r.group_id]=true; });
        await T2TGroups.prune(tid, Object.keys(live));
        T2TShared.seaGroupPending=T2TShared.seaGroupPending||{}; T2TShared.seaGroupPending[tid]=true;
        _isxDrawGroupFrames();
        _isxShowToast('Group \u201c'+name+'\u201d named \u2014 cards stay put until you open Blue Sky.');
      },
      hasGrouped: function(ids){
        return (ids||[]).some(function(id){ var r=_isxAllRowsById[id]; return r && r.group_id; });
      },
      ungroup: async function(ids){
        var tid=_isxCurrentTopicId();
        await T2TGroups.setMembers(ids, null);
        ids.forEach(function(id){ _isxPatchRow(id,{group_id:null}); });
        var live={}; Object.keys(_isxAllRowsById).forEach(function(k){ var r=_isxAllRowsById[k]; if(r && r.group_id) live[r.group_id]=true; });
        await T2TGroups.prune(tid, Object.keys(live));
        _isxDrawGroupFrames();
      },
      moveCards: async function(ids, headerId){
        var moved=0, skipped=0;
        for(var i=0;i<ids.length;i++){
          var row=_isxAllRowsById[ids[i]] || await _isxFetchRow(ids[i]);
          // Header piles are not moved by this path -- nesting a whole
          // header is a bigger decision than sweeping loose cards in.
          if(!row || row.content_type==='header' || String(row.id)===String(headerId)){ skipped++; continue; }
          if(window.FGLockRules && FGLockRules.blockedMove(row.id, headerId)){ skipped++; continue; }
          delete _isxCardPos[row.id];
          await T2TStoryboard.moveCard(row.id, headerId);
          _isxPatchRow(row.id, {cluster_id:headerId});
          moved++;
        }
        _isxSelected={};
        await _isxRenderBoard(true);
        _isxShowToast(moved+(moved===1?' card':' cards')+' moved'+(skipped?' ('+skipped+' header'+(skipped===1?'':'s')+' left where '+(skipped===1?'it is':'they are')+')':'')+'.');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', function(){
    T().registerScreenActivate('s-idea-session', renderIdeaSession);
  });

})();
