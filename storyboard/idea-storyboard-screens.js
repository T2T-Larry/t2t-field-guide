/* ============================================================
   idea-storyboard-screens.js -- T2T Field Guide - IDEA STORYBOARD (9710)
   SCREENS. The two screen shells (legacy 9220 grid + the live 9710
   cluster/storyboard screen), the shared T() helper nearly every
   other Idea Storyboard file calls to reach backpack.js, and the
   main board-drawing engine: renderSeaBoard (the big one),
   renderSeaOfIdeasCluster, the drag-to-reorder auto-scroll wiring,
   and drag-and-drop image upload onto the board.

   Split out of idea-storyboard-9710.js Sept 12, 2026 -- the file had
   grown to 11,463 lines (Code Growth Watch flags a split well before
   that; idea-storyboard-9710.js itself was already the product of an
   earlier split of sea-of-ideas.js back on July 17, 2026). Behavior
   is UNCHANGED -- this is a structural split, not a rebuild.

   All ten pieces below share one global scope on the page (same
   pattern used for the briefing-board.js split on Sept 9, 2026) --
   there's no per-file wrapper and no namespace object, so every
   function/variable here is reachable by its plain name from any of
   the other nine files. Load order does not matter for anything
   except idea-storyboard-9710.js itself, which must load LAST among
   this family (it hands the finished window.T2TStoryboard object to
   idea-media-shared.js and session.js, so everything it references
   has to already exist).

   Sibling files: idea-storyboard-shared.js, idea-storyboard-signal-flags.js,
   idea-storyboard-people.js, idea-storyboard-cluster.js,
   idea-storyboard-navigation.js, idea-storyboard-tiles.js,
   idea-storyboard-header.js, idea-storyboard-card-detail.js,
   idea-storyboard-9710.js (boot -- loads last)
   ============================================================ */


  // Aug 11 2026 -- when the text-size boost changes (see screen-fit.js),
  // re-render whichever board is actually showing so its tiles pick up
  // the new size immediately instead of only on the next natural
  // refresh. renderSeaBoard already no-ops safely if neither this
  // screen nor 9711 is on screen (see its own guard), and already
  // delegates to 9711's own render when THAT'S the active one -- so one
  // listener here covers both screens.
  window.addEventListener('fg-text-scale-changed', function(){
    try { renderSeaBoard(true); } catch(e){}
  });

  /* ── SEA OF IDEAS — 9220 grid view. ARCHIVED July 29 2026: Larry --
     'now defunct 9220 which needs to be archived.' The Idea Board tool-
     tray button and the Map screen's Dream Phase step both used to point
     here; both now go to 1010 (Idea Storyboard / s-sea-of-ideas-cluster)
     instead, so nothing in the live UI links to this screen anymore.
     Left in place rather than deleted, in case something still depends
     on it existing -- say the word if you want it fully removed. ── */
  function injectSeaOfIdeas(){
    var fg=document.getElementById('fg-root'); if(!fg) return;
    if(document.getElementById('s-sea-of-ideas')) return;
    if(!document.getElementById('sea-of-ideas-style')){
      var style=document.createElement('style');
      style.id='sea-of-ideas-style';
      style.textContent='#s-sea-of-ideas .phase-header{background:#fdf8f0;padding:12px 16px 10px;text-align:center;border-bottom:2px solid #5b9bd5;flex-shrink:0}#s-sea-of-ideas .ph-eyebrow{font-size:calc(10px * var(--fg-text-scale,1));letter-spacing:3px;text-transform:uppercase;color:#7a6040}#s-sea-of-ideas .bar-dream-pp{background:#1a3a5c!important;border-color:#14305a!important;border-top-color:#2a5080!important}#s-sea-of-ideas .bar-dream-pp .tb{background:#d6eaf8!important;border-color:#a9cce3!important;color:#1a3a5c}#s-sea-of-ideas .bar-dream-pp .tb:hover:not(.dim){background:#5b9bd5!important;border-color:#5b9bd5!important;color:#fff}';
      document.head.appendChild(style);
    }
    var div=document.createElement('div');
    div.innerHTML='<div class="sc card" id="s-sea-of-ideas"><div class="phase-header" style="text-align:left;display:flex;align-items:baseline;gap:6px;white-space:nowrap;overflow:hidden"><span class="ph-eyebrow">🌈 DREAM PHASE</span><span class="ph-eyebrow">·</span><span class="ph-eyebrow">CREATE</span></div><div class="sw" style="padding:16px 32px;align-items:center;text-align:center"><div style="font-family:\'Playfair Display\',serif;font-size:calc(26px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:2px">ISB</div><div style="font-size:calc(13px * var(--fg-text-scale,1));font-style:italic;color:#888;margin-bottom:14px;line-height:1.7">Everything captured so far. No order. Just a blast of ideas.</div><div id="sea-thumb" style="width:100%;border:1.5px solid #b0a898;border-radius:10px;margin-bottom:10px;background:#f5f5f5;padding:6px"><div id="sea-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px"></div><div id="sea-empty" style="text-align:center;padding:16px;display:none"><div style="font-size:calc(36px * var(--fg-text-scale,1));margin-bottom:6px">🌊</div><div style="font-size:calc(12px * var(--fg-text-scale,1));font-style:italic;color:#999">Your ISB</div></div></div><div id="b-sea-to-cluster" style="font-size:calc(12px * var(--fg-text-scale,1));color:#5b9bd5;font-weight:600;cursor:pointer;margin-bottom:4px">🧩 Try clustering these</div><div class="sp"></div></div><div class="bar2 bar-dream-pp"><button class="tb" id="b-sea-back">⬅️</button><button class="tb" id="b-sea-mg">🔍</button><button class="tb" id="b-sea-fwd">➡️</button><button class="tb" id="b-sea-close" style="display:none">✕</button></div></div>';
    fg.appendChild(div.firstChild);
    T().registerPageNum('s-sea-of-ideas', '9220');
    T().registerCtx('s-sea-of-ideas', 'ISB');
    T().registerGems('s-sea-of-ideas', [
      {text:'The ISB holds everything — no commitment, no wrong answers.', attr:'T2T Field Guide · CREATE'}
    ]);
    // 'Add an Idea' -> s-idea-capture entry removed July 18, 2026 along
    // with the legacy screen it pointed to (see idea-media-shared.js). It
    // used the wrong property name anyway (id instead of target, which is
    // what renderTrivia in backpack.js actually reads) so it likely never
    // navigated correctly in the first place. The other two entries below
    // are untouched — also worth noting neither of THEM sets `target`
    // either (both use `id`), so this whole trivia list may never have
    // worked; flagging rather than guessing at a fix beyond today's ask.
    T().registerTrivia('s-sea-of-ideas', [
      { label: 'Purpose', id: 's-sea-trivia-purpose' },
      { label: 'Types of Seas of Ideas', id: 's-sea-trivia-types' }
    ]);
    T().wire('b-sea-back', function(){
      var viaChapter = T().consumeSeaChapterEntry();
      if(T().currentFile()==='dream.html' && document.getElementById('s-create-toc') && viaChapter){ T().nav('s-create-toc'); }
      else { T().returnToMG(); }
    });
    T().wire('b-sea-mg', T().goMG);
    T().wire('b-sea-close', function(){ T().returnToMG(); });
    T().wire('b-sea-to-cluster', function(){
      if(window.T2TMedia && window.T2TMedia.openBoardResume) window.T2TMedia.openBoardResume();
      else T().nav('s-sea-of-ideas-cluster');
    });
    T().wire('b-sea-fwd', function(){
      if(T().currentFile()==='dream.html' && document.getElementById('s-idea-button')){ T().nav('s-idea-button'); }
      else { T().closeMG(); T().returnToMG(); }
    });
    T().registerScreenActivate('s-sea-of-ideas', renderSeaOfIdeas);
  }

  async function renderSeaOfIdeas(){
    var fwdBtn = document.getElementById('b-sea-fwd');
    var backBtn = document.getElementById('b-sea-back');
    var mgBtn = document.getElementById('b-sea-mg');
    var closeBtn = document.getElementById('b-sea-close');
    if(fwdBtn){
      var inChapterFlow = (T().currentFile()==='dream.html' && document.getElementById('s-idea-button') && T().getSeaChapterEntry());
      fwdBtn.style.opacity = inChapterFlow ? '1' : '0.3';
      fwdBtn.style.pointerEvents = inChapterFlow ? 'auto' : 'none';
      // Side-trip entry (via 🔍 backpack, not chapter flow): swap the
      // sequence costume (⬅️/🔍/➡️) for a single ✕, matching the
      // Storyboard/CLUSTER visit-and-return pattern. The back button's
      // own handler already does this same smart-return logic in this
      // case -- this just makes the button costume match the behavior.
      if(backBtn) backBtn.style.display = inChapterFlow ? '' : 'none';
      if(mgBtn) mgBtn.style.display = inChapterFlow ? '' : 'none';
      fwdBtn.style.display = inChapterFlow ? '' : 'none';
      if(closeBtn) closeBtn.style.display = inChapterFlow ? 'none' : '';
    }
    var grid = document.getElementById('sea-grid');
    var empty = document.getElementById('sea-empty');
    var _sb = T().sb;
    if(!grid || !_sb) return;
    grid.innerHTML = '';
    try{
      var u = (await _sb.auth.getUser()).data.user;
      if(!u) return;
      var res = await _sb.from('ideas').select('content_type,image_url,text_content,subject').eq('user_id', u.id).order('created_at', {ascending:false});
      var rows = res.data || [];
      if(rows.length === 0){ if(empty) empty.style.display='block'; return; }
      if(empty) empty.style.display='none';
      rows.forEach(function(row){
        if(row.content_type === 'image' && row.image_url){
          var tile = document.createElement('div');
          tile.style.cssText = 'aspect-ratio:1/1;border-radius:6px;overflow:hidden;background:#eee';
          var img = document.createElement('img');
          img.src = row.image_url;
          img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block';
          tile.appendChild(img);
          grid.appendChild(tile);
        } else if(row.text_content){
          var tile = document.createElement('div');
          tile.style.cssText = 'aspect-ratio:1/1;border-radius:6px;background:#fff;border:1px solid #ddd;padding:10px;display:flex;align-items:center;justify-content:center;overflow:hidden';
          var card = document.createElement('div');
          card.style.cssText = 'font-family:Playfair Display,serif;font-style:italic;font-size:calc(12px * var(--fg-text-scale,1));color:#333;line-height:1.4;text-align:center';
          card.textContent = row.text_content;
          tile.appendChild(card);
          grid.appendChild(tile);
        }
      });
    }catch(e){}
  }

  /* ── SEA OF IDEAS: CLUSTER (9221) ── */
  // Logo/artwork upload, Aug 26 2026 -- real upload wired at last (was a
  // "coming soon" toast since Aug 16). The (+) and an already-loaded
  // image both open the same native file picker; save goes on the
  // current PROJECT'S ROOT row, not whatever header/sub-header happens
  // to be on screen, so one logo covers the whole project -- IDEA and
  // PLAN boards both read it.
  //
  // Aug 30 2026 -- upload/crop/resize/drag/hover-peek all now live in
  // the shared window.T2TLogo controller (idea-media-shared.js), also
  // used by the Briefing Board (Larry: "Add BB logo code to all other
  // boards"). _sboardLogoCfg is this board's own description of
  // itself for that controller -- which row holds the logo fields and
  // how to read/save it, this board's element ids, size bounds, and
  // this board's own dark-themed crop-overlay chrome (reusing the
  // shared sb-detail-overlay/closeSbDetail every other Storyboard
  // dialog uses).
  //
  // Sept 6 2026 -- Larry: "LOGO should be to the left of the Utilities
  // button JUST LIKE on BB." Logo moved out of its own independently-
  // positioned wrap near Topic and into sc-hdr-side's normal flex row,
  // right before Utility/Close (see the header markup below) -- same
  // spot BB's own Logo sits in (bb-mhead-actions). That means Logo now
  // has a real BB equivalent (a fixed flex-layout position) for the
  // first time, so positionAnchor (_sboardPositionLogoNearTopic) is no
  // longer wired in below -- left defined, not deleted, in case this
  // layout ever changes back.
  var _sboardLogoCfg={
    slotId:'sc-logo-slot', imgId:'sc-logo-img', addBtnId:'sc-logo-add-btn',
    inputId:'sc-logo-input', resizeHandleId:'sc-logo-resize-handle',
    eyebrowTopId:'sc-logo-eyebrow', eyebrowOnLogoId:'sc-logo-eyebrow-onlogo',
    // Sept 6 2026 -- matched to Briefing Board's own logo range
    // (briefing-board.js _bbLogoCfg) as part of "make all ID bands
    // exactly the same look" -- the empty (+) frame and any newly
    // added logo now open at the same footprint on both boards. A
    // project's already-saved logo_w/logo_h is untouched by this (only
    // the future resize ceiling/floor and the default for a brand-new
    // upload change), so nothing already on screen jumps size.
    minSize:IDBand.TOKENS.logo.minSize, maxSize:IDBand.TOKENS.logo.maxSize, defaultSize:IDBand.TOKENS.logo.defaultSize, minFrameFromCrop:12,
    uploadPrefix:'logo', subjectLabel:'topic',
    // Sept 13 2026 fix -- was a direct reference (showToast:_sboardShowToast),
    // which reads _sboardShowToast's value the instant this object literal
    // runs (this file's own top-level code, executed as the script loads).
    // _sboardShowToast itself lives in idea-storyboard-shared.js, which
    // loads AFTER this file in every page's <script> list -- so at that
    // instant it didn't exist yet, threw a ReferenceError, and aborted the
    // rest of this file's top-level code before _sboardLogoCfg finished
    // being assigned. Every later call site (injectSeaOfIdeasCluster's
    // T2TLogo.wire(_sboardLogoCfg)) then found _sboardLogoCfg itself
    // undefined, which is what actually froze the Idea Board: the crash
    // landed BEFORE the PROJECT/TOPIC/PARENT dropdown-wiring calls further
    // down in injectSeaOfIdeasCluster, so none of them ever got wired up.
    // Wrapping it in a function (same pattern getRow/saveLogo already use
    // below) defers the lookup until a toast is actually shown, by which
    // time every script has loaded -- no HTML script-order change needed.
    showToast:function(msg){ _sboardShowToast(msg); },
    getRow:function(){ return _sboardCurrentRootRow(); },
    saveLogo:async function(patch){
      var root=_sboardCurrentRootRow();
      if(!root) return;
      var _sb=T().sb;
      var upd=await FGCard.change(root.id, patch);
      if(upd.error) throw upd.error;
    },
    crop:{
      stageMaxW:340, stageMaxH:340, handleColor:'#5b9bd5', handleBorderColor:'#0d2440',
      mount:function(doClose){
        var ov=document.getElementById('sb-detail-overlay');
        if(!ov) return null;
        ov.innerHTML='<div class="sc-overlay-card" style="width:min(420px,92%);text-align:center">'
          +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:6px">Crop your logo</div>'
          +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;margin-bottom:10px">Drag the box to choose what to keep. Drag a corner to reshape it -- any rectangle, not just square.</div>'
          +'<div id="lc-stage" style="position:relative;margin:0 auto 14px;background:#0d2440;border-radius:8px;overflow:hidden"></div>'
          +'<div style="display:flex;gap:6px">'
          +'<button type="button" class="sc-ov-btn save" id="lc-use" style="flex:1">Use this crop</button>'
          +'<button type="button" class="sc-ov-btn" id="lc-cancel" style="flex:1">Cancel</button>'
          +'</div>'
          +'</div>';
        ov.classList.add('active');
        var cancelBtn=document.getElementById('lc-cancel'); if(cancelBtn) cancelBtn.onclick=doClose;
        return { stage:document.getElementById('lc-stage'), useBtn:document.getElementById('lc-use') };
      },
      close:function(){ closeSbDetail(); }
    }
  };

  // injectSeaOfIdeasCluster (the 9710 screen markup + CSS + one-time wiring) moved to
  // idea-storyboard-screen-markup.js on Oct 10 2026 (screens.js split, step 1).
  // Same shared global scope, so every caller still reaches it by plain name.

  /* ── Board (storyboard) state + rendering ── */
  // _sboardDesktop was a never-finished "is this a desktop-sized
  // screen" flag -- declared false and never once set to anything
  // else, anywhere. Removed Sept 5 2026 as part of tracing the
  // sb-wide/isx-full border bug (see the Skeleton comment above):
  // dead code that's still readable as if it does something is worse
  // than no code at all. If a genuine desktop-vs-mobile board layout
  // decision comes up again, wire it fresh rather than reviving this.
  // Oct 28 2026 (Larry: speed up Reset). The whole-account fetch starts at the
  // same moment as the ensure-calls instead of after them. Pages are read one
  // after another again: reading them all at once (tried the same morning)
  // made the database cancel them with "statement timeout", since each page
  // is a heavy ordered read. Ordered by created_at then id (index added:
  // ideas_created_at_id_idx), so pages can never overlap or skip.
  var _SBOARD_ROW_COLS='id,created_at,user_id,content_type,image_url,text_content,idea_text,library_shared,cluster_id,heart_count,notes,sort_order,color,locked,assigned_user_id,key_slot_1,key_slot_2,key_slot_3,topic_owner_user_id,topic_scope_id,link_url,link_title,link_thumb,track_on_briefing_board,adds_notes,adds_links,adds_related,adds_flags,storyboard_kind,source_project_id,board_type,org_name,adds_org,org_header_id,org_eyebrow,logo_url,logo_w,logo_h,hide_primary_badge,show_primary_badge,priority,hide_priority_front,hide_all_initials,subject,subject_bold,subject_caps,subject_italic,subject_colon,hide_contents_front,show_order_front,step_time,show_time_front,source_date,is_gem,flag_counts,is_note,attachments,step_done,library_access,front_hidden,opens_as_sea,concept_group,tall_face,checklist_look,box_checked,child_colors,board_bg_color,card_fields,features,order_style,page_context,home_id,updated_at';
  var _SBOARD_ROW_TYPES=['image','text','link','header'];
  function _sboardFillHeaderTitles(rows){
    // Oct 6 2026 (Master BB bug): a header filed with its title only in idea_text drew as "(untitled)".
    // Every renderer reads text_content, so fill it here once, at load, from idea_text / link_title.
    (rows||[]).forEach(function(r){ if(r && r.content_type==='header' && !String(r.subject||'').trim() && !String(r.text_content||'').trim()){ var _t=String(r.idea_text||r.link_title||'').trim(); if(_t) r.text_content=_t; } });
    return rows||[];
  }
  // Oct 28 2026 -- measured live on Larry's account: ~19,400 rows, so ~20 pages,
  // and the first screen of a page load was asking for the WHOLE set TWICE at the
  // same moment (two renders racing), each walking its pages one by one: about
  // 20 seconds of clock. Two fixes:
  //  1. While the first full load of a page is still running, any other render
  //     that asks for the same rows shares that one load instead of starting its
  //     own. (Only until that first load finishes -- every later render, e.g.
  //     after an edit, always reads fresh.)
  //  2. Pages are read a few at a time (4), not one by one and not all at once
  //     (all at once timed out the database this morning). A short page ends the
  //     walk; if a page errors it is retried once on its own.
  // Oct 28 2026: timing marks for measuring a slow Reset (read window.__t2tMarks in the console).
  function _sboardMark(name){ try{ (window.__t2tMarks=window.__t2tMarks||[]).push([name, Math.round(performance.now())]); }catch(e){} }
  var _sboardRowsInFlight=null, _sboardRowsFirstLoadDone=false;
  var _sboardAfterFirstDraw=null;   // Dec 15 2026: set while the big download is being held back until the first draw (see renderSeaBoard)
  var _sboardPrefetched=null;       // Dec 15 2026: the rows a finished download just brought, handed to the one refresh that follows it
  // Nov 26 2026 (Larry: slow board loading). Asking for "cards 15,001 to
  // 16,000" makes the database walk, and permission-check, all 15,000 before
  // them, so every batch was slower than the last. Now the cards already held
  // on this device mark where each batch starts and ends by date, and each
  // batch asks for just its own stretch.
  var _SBOARD_PAGE_WAVE=4, _SBOARD_STRETCH=900;
  async function _sboardFetchOnePage(_sb, from, after, before){
    var PAGE=1000;
    for(var attempt=0; attempt<2; attempt++){
      var q=_sb.from('ideas').select(_SBOARD_ROW_COLS).in('content_type',_SBOARD_ROW_TYPES);
      if(after) q=q.gte('created_at',after);
      if(before) q=q.lt('created_at',before);
      var res=await q.order('created_at',{ascending:true}).order('id',{ascending:true}).range(from, from+PAGE-1);
      if(!res.error) return _sboardFillHeaderTitles(res.data||[]);
      if(attempt===0) await new Promise(function(r){ setTimeout(r,300); });
      else throw new Error(res.error.message);
    }
  }
  // One stretch, read to its end (it may have grown past one batch since last time).
  async function _sboardFetchStretch(_sb, after, before){
    var all=[], from=0;
    while(from<=50000){
      var page=await _sboardFetchOnePage(_sb, from, after, before);
      all=all.concat(page);
      if(page.length<1000) break;
      from+=1000;
    }
    return all;
  }
  // The dates that split the cards in hand into stretches of about 900. The
  // stretches cover all time, so new, moved or deleted cards are never missed.
  async function _sboardStretchMarks(_sb){
    var held=Object.keys(_sboardAllRowsById).map(function(k){ return _sboardAllRowsById[k]; });
    if(held.length<=1000 && window.T2TSavedBoardCopy){
      try{
        var s=(await _sb.auth.getSession()).data.session;
        if(s && s.user) held=(await T2TSavedBoardCopy.get(s.user.id)) || held;
      }catch(e){}
    }
    var dates=held.map(function(r){ return r.created_at; }).filter(function(d){ return !isNaN(Date.parse(d)); })
      .sort(function(a,b){ return Date.parse(a)-Date.parse(b); });
    var marks=[];
    for(var i=_SBOARD_STRETCH;i<dates.length;i+=_SBOARD_STRETCH){
      if(!marks.length || Date.parse(dates[i])>Date.parse(marks[marks.length-1])) marks.push(dates[i]);
    }
    return marks;
  }
  // Dec 30 2026 (Larry: Supabase "Disk IO Budget" warning). A read asks only for the cards changed or deleted since the last
  // one -- also on opening the page, starting from the copy saved on this device. Every card is downloaded again when there is
  // no copy, once a day, or when the number of cards here does not match the database (sharing added or removed some).
  // The server's rows are kept here untouched; callers always get copies.
  var _sboardSynced=null;   // {user, byId, fullAt, countedAt}
  var _SBOARD_FULL_EVERY_MS=24*60*60*1000, _SBOARD_COUNT_EVERY_MS=15*60*1000;
  var _SBOARD_OVERLAP_MS=2*60*1000, _SBOARD_STAMPS_BEGAN=Date.parse('2026-01-02');
  var _sboardSaveTimer=null;
  function _sboardSyncedCopy(byId){
    return Object.keys(byId).map(function(k){ return Object.assign({}, byId[k]); }).sort(function(a,b){
      return a.created_at<b.created_at ? -1 : (a.created_at>b.created_at ? 1 : (a.id<b.id ? -1 : 1));
    });
  }
  function _sboardById(rows){ var byId={}; rows.forEach(function(r){ byId[r.id]=Object.assign({}, r); }); return byId; }
  function _sboardKeepCopy(){
    var copy=window.T2TSavedBoardCopy; if(!copy) return;
    var seen=copy.clears();
    clearTimeout(_sboardSaveTimer);
    _sboardSaveTimer=setTimeout(function(){
      var held=_sboardSynced;
      if(held) copy.save(held.user, _sboardSyncedCopy(held.byId), held.fullAt, seen);
    }, 2000);
  }
  async function _sboardFetchChanges(_sb, held){
    var mark=_SBOARD_STAMPS_BEGAN;
    Object.keys(held.byId).forEach(function(k){ var t=Date.parse(held.byId[k].updated_at); if(t>mark) mark=t; });
    // Deletions leave no card to stamp, so they are asked for from the last full download.
    var since=new Date(Math.max(_SBOARD_STAMPS_BEGAN, mark-_SBOARD_OVERLAP_MS)).toISOString();
    var goneSince=new Date(held.fullAt-_SBOARD_OVERLAP_MS).toISOString();
    var changed=[], from=0, PAGE=1000;
    while(true){
      var res=await _sb.from('ideas').select(_SBOARD_ROW_COLS).gt('updated_at',since)
        .order('updated_at',{ascending:true}).order('id',{ascending:true}).range(from, from+PAGE-1);
      if(res.error) throw new Error(res.error.message);
      changed=changed.concat(res.data||[]);
      if((res.data||[]).length<PAGE) break;
      from+=PAGE;
      if(from>=5000) throw new Error('too many changes: read everything instead');
    }
    var gone=await _sb.from('ideas_gone').select('id').gt('gone_at',goneSince).limit(1000);
    if(gone.error) throw new Error(gone.error.message);
    if((gone.data||[]).length>=1000) throw new Error('too many deletions: read everything instead');
    _sboardFillHeaderTitles(changed).forEach(function(r){
      if(_SBOARD_ROW_TYPES.indexOf(r.content_type)===-1) delete held.byId[r.id]; else held.byId[r.id]=r;
    });
    (gone.data||[]).forEach(function(g){ delete held.byId[g.id]; });
    if(Date.now()-held.countedAt>_SBOARD_COUNT_EVERY_MS){
      var n=await _sb.from('ideas').select('id',{count:'exact',head:true}).in('content_type',_SBOARD_ROW_TYPES);
      if(n.error) throw new Error(n.error.message);
      if(n.count!==Object.keys(held.byId).length) throw new Error('card count differs: read everything instead');
      held.countedAt=Date.now();
    }
    if(changed.length || (gone.data||[]).length) _sboardKeepCopy();
    return _sboardSyncedCopy(held.byId);
  }
  async function _sboardFetchAllIdeaRowsNow(_sb){
    var user=_sboardFullUser, held=_sboardSynced;
    if(!held && user && window.T2TSavedBoardCopy){
      var rec=await T2TSavedBoardCopy.getRecord(user).catch(function(){ return null; });
      if(rec) held=_sboardSynced={user:user, byId:_sboardById(rec.rows), fullAt:rec.fullAt, countedAt:0};
    }
    if(held && user && held.user===user && Date.now()-held.fullAt<_SBOARD_FULL_EVERY_MS){
      try{ return await _sboardFetchChanges(_sb, held); }
      catch(e){ console.warn('changed-cards read failed, reading everything', e); }
    }
    var startedAt=Date.now();
    var rows=await _sboardReadEveryIdeaRow(_sb);
    if(user && user===_sboardFullUser){
      _sboardSynced={user:user, byId:_sboardById(rows), fullAt:startedAt, countedAt:startedAt};
      _sboardKeepCopy();
    }
    return rows;
  }
  async function _sboardReadEveryIdeaRow(_sb){
    var marks=await _sboardStretchMarks(_sb);
    if(marks.length){
      var parts=new Array(marks.length+1), next=0;
      var worker=async function(){
        while(next<parts.length){
          var i=next++;
          parts[i]=await _sboardFetchStretch(_sb, i?marks[i-1]:null, i<marks.length?marks[i]:null);
        }
      };
      var workers=[];
      for(var w=0;w<_SBOARD_PAGE_WAVE;w++) workers.push(worker());
      await Promise.all(workers);
      return [].concat.apply([], parts);
    }
    // Nothing held yet (first visit on this device): read straight through.
    // Dec 18 2026 (Bill's blank VISION board): this used to ask for "cards
    // 8,001 to 9,000" and so on, and the database walks every card before
    // them -- past about 8,000 the lookups timed out and the board stayed
    // blank. Now each page starts right after the last card of the page
    // before it (by date, then id), so every page costs the same however far
    // down the list it is.
    var PAGE=1000, all=[], lastAt=null, lastId=null;
    while(all.length<=60000){
      var attempt=0, res;
      while(true){
        var q=_sb.from('ideas').select(_SBOARD_ROW_COLS).in('content_type',_SBOARD_ROW_TYPES);
        if(lastAt!==null){
          q=q.or('created_at.gt.'+lastAt+',and(created_at.eq.'+lastAt+',id.gt.'+lastId+')');
        }
        res=await q.order('created_at',{ascending:true}).order('id',{ascending:true}).limit(PAGE);
        if(!res.error) break;
        if(++attempt>=3) throw new Error(res.error.message);
        await new Promise(function(r){ setTimeout(r,400*attempt); });
      }
      var rows=res.data||[];
      if(!rows.length) break;
      all=all.concat(_sboardFillHeaderTitles(rows));
      if(rows.length<PAGE) break;
      lastAt=rows[rows.length-1].created_at; lastId=rows[rows.length-1].id;
    }
    return all;
  }
  // Dec 30 2026 (Larry: "Need to speed screen changes not bog them down"). Every screen change used to download every card on the account
  // (about 25,000) before it drew, and the database stopped keeping up. A CHANGE OF SCREEN now draws from the cards already in hand; if they
  // are more than a minute old, a fresh read runs behind the screen and redraws quietly only when something differs. A redraw of the SAME
  // screen (after an edit) still reads fresh, as before.
  var _sboardFullAt=0, _sboardFullStarts=0, _sboardFullUser=null, _sboardDrawnTopic=null, _sboardOpening=false, _sboardRegrouped=false, _sboardBehind=false;
  // Dec 30 2026 (Supabase "Disk IO Budget" warning): was one minute. Live updates already keep the cards in hand current, so the
  // whole set is re-read behind a screen change only every ten minutes, or right away after the live connection drops and returns.
  var _SBOARD_HELD_FRESH_MS=10*60*1000;
  window.addEventListener('t2t:realtime-reconnected', function(){ _sboardFullAt=0; });
  function _sboardHeldRows(){ return Object.keys(_sboardAllRowsById).map(function(k){ return _sboardAllRowsById[k]; }); }
  function _sboardRefreshBehind(_sb){
    if(_sboardBehind || Date.now()-_sboardFullAt<_SBOARD_HELD_FRESH_MS) return;
    _sboardBehind=true;
    var startsBefore=_sboardFullStarts;
    setTimeout(function(){
      var held=_sboardHeldRows();
      _sboardFetchAllIdeaRowsNow(_sb).then(function(fresh){
        _sboardBehind=false;
        if(_sboardFullStarts!==startsBefore) return;   // a newer read (after an edit) has since run: this one is out of date
        _sboardFullAt=Date.now();
        var byId=function(a,b){ return a.id<b.id ? -1 : (a.id>b.id ? 1 : 0); };
        var copy=window.T2TSavedBoardCopy;
        if(copy && copy.fingerprint(fresh.slice().sort(byId))===copy.fingerprint(held.sort(byId))) return;
        _sboardPrefetched={rows:fresh, at:Date.now()};
        renderSeaBoard();
      }, function(e){ _sboardBehind=false; console.warn('quiet card refresh failed', e); });
    }, 1500);
  }
  function _sboardFetchAllIdeaRows(_sb){
    if(_sboardPrefetched){
      var _pre=_sboardPrefetched; _sboardPrefetched=null;
      if(Date.now()-_pre.at<5000) return Promise.resolve(_pre.rows.slice());
    }
    if(!_sboardRowsFirstLoadDone && _sboardRowsInFlight) return _sboardRowsInFlight.then(function(a){ return a.slice(); });
    _sboardFullStarts++;
    var p=_sboardFetchAllIdeaRowsNow(_sb);
    p.then(function(){ _sboardFullAt=Date.now(); }, function(){});
    if(!_sboardRowsFirstLoadDone){
      _sboardRowsInFlight=p;
      var done=function(){ _sboardRowsInFlight=null; };
      p.then(function(){ _sboardRowsFirstLoadDone=true; done(); }, done);
    }
    return p;
  }
  // The few rows the ensure-calls just looked up or created (root, Parking
  // Lot, Purpose, Collaborator/Stakeholder): always read fresh, by id, and
  // laid over the big fetch -- the big fetch now runs at the same time as
  // those calls, so it may have been read just before one of them wrote.
  async function _sboardFetchIdeaRowsByIds(_sb, ids){
    if(!ids || !ids.length) return [];
    var res=await _sb.from('ideas').select(_SBOARD_ROW_COLS).in('id',ids).in('content_type',_SBOARD_ROW_TYPES);
    if(res.error){ console.warn('ensure-row refresh failed', res.error.message); return []; }
    return _sboardFillHeaderTitles(res.data||[]);
  }

  // Oct 28 2026. The board was just drawn from the saved copy; when the real
  // download lands, keep it as the new saved copy and check whether anything
  // differs. If so, do one ordinary full refresh (always correct, even if the
  // person edited something in the meantime). If nothing differs -- the usual
  // case -- nothing happens at all.
  var _sboardReconcileScheduled=false;
  function _sboardReconcileWithFresh(freshPromise, copyRows, userId){
    if(_sboardReconcileScheduled) return;
    _sboardReconcileScheduled=true;
    freshPromise.then(function(fresh){
      setTimeout(function(){
        try{
          if(T2TSavedBoardCopy.fingerprint(fresh)!==T2TSavedBoardCopy.fingerprint(copyRows)){
            _sboardMark('saved copy was out of date -> quiet refresh');
            // Dec 15 2026: the refresh used to download all ~23,000 cards a second time (about 20 requests). The rows just
            // downloaded are handed to it instead, for the next few seconds only.
            _sboardPrefetched={rows:fresh, at:Date.now()};
            renderSeaBoard();
          }else{
            _sboardMark('saved copy matches -> nothing to do');
          }
        }catch(e){ console.warn('saved copy check failed', e); }
      }, 300);
    }, function(){ /* download failed: the board stays on the saved copy */ });
  }

  async function renderSeaOfIdeasCluster(){
    var boardWrap=document.getElementById('sc-board-wrap');
    if(!boardWrap) return;
    var fgr=document.getElementById('fg-root');
    if(fgr) fgr.classList.add('isx-full');
    _sboardOpening=true;
    return renderSeaBoard();
  }

  // A dragged card can't reach a header that's scrolled out of view — native
  // HTML5 drag doesn't auto-scroll a nested container the way it scrolls a
  // whole page. Hovering near an edge while dragging nudges the scroll a
  // little on every dragover tick (which fires continuously), covering both
  // the horizontal row of header columns and, in tall columns, the vertical
  // scroll on the outer card.
  // Infinite canvas camera for Blue Sky, Sept 29 2026 (Larry: every board is
  // its own world on the infinite canvas, wheel to zoom). Blue Sky stores
  // cards by header column and rank, not x,y, so it plugs into the camera as
  // a computed layout: the camera is told how big the laid-out board is and
  // how big one card is, and nothing about storage or rendering changes.
  var _sboardCam=null;
  function _sboardAttachCamera(){
    if(_sboardCam || !window.T2TCanvasCamera || !T2TCanvasCamera.create) return;
    var vp=document.getElementById('sc-board-viewport');
    var wrap=document.getElementById('sc-board-wrap');
    var screen=document.getElementById('s-sea-of-ideas-cluster');
    if(!vp || !wrap || !screen) return;
    _sboardCam=T2TCanvasCamera.create({
      board:vp, scroller:vp, canvas:wrap,
      // Everything the board drew, in wrap-local layout pixels (offset sizes
      // ignore the camera's scale, so this is the same at any zoom).
      contentBox:function(){
        // scrollWidth/scrollHeight, not offsetHeight: the row container is
        // stretched to the viewport height while a tall column overflows it,
        // so its own offset size hides the bottom of the tallest column and
        // its (+) (found live Sept 29 2026: Concepts, 660px in a 562px row).
        var x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
        Array.prototype.forEach.call(wrap.children,function(k){
          var x=k.offsetLeft, y=k.offsetTop;
          var w=Math.max(k.offsetWidth,k.scrollWidth), h=Math.max(k.offsetHeight,k.scrollHeight);
          if(!w && !h) return;
          if(x<x0) x0=x; if(y<y0) y0=y;
          if(x+w>x1) x1=x+w; if(y+h>y1) y1=y+h;
        });
        return x0===Infinity ? null : {x:x0,y:y0,w:x1-x0,h:y1-y0};
      },
      // One header card sets how close the closest zoom goes.
      cardSize:function(){
        var t=wrap.querySelector('.sc-stack-tile');
        return t ? {w:t.offsetWidth,h:t.offsetHeight} : null;
      },
      // Empty board: the viewport past the columns, the wrap, and the row
      // or strip containers that only hold cards.
      // Oct 16 2026 (Larry: click-and-drag pans everywhere except the gaps
      // between rows of cards, which should show the hand too): the empty
      // space inside a column is just as much "background" as the space
      // between columns. Anything that is a card, a pill, a control, a
      // link, a field, or carries its own words keeps handling its own
      // mouse; only bare layout space pans.
      isBackground:function(t){
        if(t===vp || t===wrap || t.id==='sc-groups-wrap' || t.id==='sc-role-shortcuts-wrap' || t.id==='sc-pending-collab-wrap') return true;
        if(!wrap.contains(t)) return false;
        if(t.closest('[data-idea-id],[data-header-id],[draggable="true"],.sc-pill,.sc-tile,.sc-stack-tile,button,a,input,textarea,select,label,[contenteditable="true"]')) return false;
        var cur=window.getComputedStyle(t).cursor;
        if(cur==='pointer' || cur==='text') return false;
        for(var i=0;i<t.childNodes.length;i++){
          if(t.childNodes[i].nodeType===3 && t.childNodes[i].textContent.trim()) return false;
        }
        return true;
      }
    });
    // Oct 16 2026: the drag-with-arrows layer (idea-storyboard-drag-with-arrows.js)
    // slides the board through this same camera while a card is held.
    window.T2TStoryboardCamera=_sboardCam;
  }

  function _sboardWireAutoScroll(){
    var hWrap=document.getElementById('sc-board-wrap');
    var vWrap=document.getElementById('s-sea-of-ideas-cluster');
    var EDGE=56, MAXSPEED=16;
    // Under the camera nothing scrolls natively, so a drag near any edge of
    // the viewport pans the camera instead (Sept 29 2026).
    function edgePanCamera(e){
      if(!_sboardCam) return false;
      var vp=document.getElementById('sc-board-viewport');
      if(!vp) return false;
      // Oct 31 2026: the camera itself (board-canvas-camera.js) now owns
      // edge panning while a card is held, and only slides toward cards
      // that are really out of view. This second pan doubled the speed and
      // ignored those limits, so it is retired -- one tree, one code.
      return true;
    }
    function edgeScrollX(e){
      if(!hWrap) return;
      if(edgePanCamera(e)) return;
      var rect=hWrap.getBoundingClientRect();
      var x=e.clientX;
      if(x<rect.left || x>rect.right) return;
      if(x-rect.left<EDGE) hWrap.scrollLeft -= MAXSPEED*(1-(x-rect.left)/EDGE);
      else if(rect.right-x<EDGE) hWrap.scrollLeft += MAXSPEED*(1-(rect.right-x)/EDGE);
    }
    function edgeScrollY(e){
      if(!vWrap) return;
      if(_sboardCam) return;
      var rect=vWrap.getBoundingClientRect();
      var y=e.clientY;
      if(y<rect.top || y>rect.bottom) return;
      if(y-rect.top<EDGE) vWrap.scrollTop -= MAXSPEED*(1-(y-rect.top)/EDGE);
      else if(rect.bottom-y<EDGE) vWrap.scrollTop += MAXSPEED*(1-(rect.bottom-y)/EDGE);
    }
    if(hWrap) hWrap.addEventListener('dragover', edgeScrollX);
    if(vWrap) vWrap.addEventListener('dragover', edgeScrollY);
  }

  /* _sboardMakeRoleShortcutTile -- Idea Storyboards role shortcuts (Sept
     2 2026). A CAST assignment on someone else's project (Primary,
     Stakeholder, or plain Cast Member) is what promotes that project
     onto the traveler's own board -- see _sboardRoleShortcuts, resolved
     in renderSeaBoard just above. Deliberately its own small, read-only
     tile rather than being spliced into renderGroup's real Header/
     Subheader machinery: these tiles point at another traveler's actual
     project (readable now via the card_roles RLS grant added the same
     session), and reusing the full drag/reorder/trash/move-under
     plumbing built for a traveler's OWN rows would risk letting one
     traveler edit or reorder another's board by a stray drag. Clicking
     one just calls the same _sboardDrillInto real navigation every
     other Header uses -- from that point on it's the live foreign
     project, rendered through the normal path, nothing virtual left. */
  // Oct 28 2026 (Larry: speed up Reset). Measured live: the first screen of a
  // page load asked for the board to be drawn twice at the same moment, and
  // each draw of this account's board takes ~1.7 seconds. While the FIRST draw
  // of a page load is still in progress, another full render of the same board
  // now just waits for it instead of drawing a second copy. After the first
  // draw is done everything behaves exactly as before.
  var _sboardBootRender=null, _sboardFirstDrawDone=false, _sboardClockReleased=false;
  function renderSeaBoard(fromCache){
    if(window.FGLockRules) FGLockRules.refresh();
    // Dec 16 2026 (Larry: speed up the task board): nothing is downloaded or drawn for a board that is not on screen. The signal-flag list,
    // among others, asked for a redraw from the task board, which pulled every card on the account. Opening a board draws it then.
    if(!['s-sea-of-ideas-cluster','s-idea-session'].some(function(id){ var s=document.getElementById(id); return s && s.classList.contains('active'); })) return Promise.resolve();
    if(!fromCache && !_sboardFirstDrawDone){
      var _tid=String(T2TShared.currentTopicId);
      if(_sboardBootRender && _sboardBootRender.topic===_tid) return _sboardBootRender.promise;
      var _p=_sboardRenderSeaBoardNow(fromCache);
      _sboardBootRender={topic:_tid, promise:_p};
      var _fin=function(){ _sboardFirstDrawDone=true; if(_sboardBootRender && _sboardBootRender.promise===_p) _sboardBootRender=null; };
      _p.then(_fin,_fin);
      return _p;
    }
    return _sboardRenderSeaBoardNow(fromCache);
  }
  // Initials badges: looked up AFTER the board is on screen, never before.
  // (Oct 28 2026: looking them up first fired ~100 requests at once, and the
  // board's own lookups queued behind them for about five seconds.)
  var _sboardBadgeTimer=null;
  function _sboardScheduleBadgeFetch(rows){
    if(_sboardBadgeTimer) clearTimeout(_sboardBadgeTimer);
    _sboardBadgeTimer=setTimeout(function(){
      _sboardBadgeTimer=null;
      // Front-of-card badge names, Aug 9 2026 (Session 234: now sourced
      // from the people button's starred primary doer, legacy assigned_user_id
      // as fallback) -- fire-and-forget; only triggers a (cheap,
      // cache-only) re-render if either fetch actually had something new.
      // One redraw for both answers, not one each (Nov 26 2026).
      Promise.all([_sboardEnsureCardPrimary(rows), _sboardEnsureAssignedInitials(rows)]).then(function(fetched){ if(fetched[0]||fetched[1]) renderSeaBoard(true); });
    }, 600);
  }
  async function _sboardRenderSeaBoardNow(fromCache){
    // Signal Flags, Aug 3 2026 -- kicks off the one-time library fetch
    // (no-ops after the first call, see _sboardKeyLibLoaded) regardless
    // of which screen (9710 or 9711, delegated to just below) is
    // actually active, since the library is shared/global, not tied to
    // either screen.
    _sboardEnsureKeyLibraryLoaded();
    try{ document.body.classList.toggle('fg-readonly', _sboardIsReadOnly()); }catch(e){} // Oct 6 2026: Library view hides editing controls (library-readonly.js)
    // July 18, 2026: DETAILS (openSbDetail, below) is shared between 9710
    // and 9711 — every action inside it (color, heart, lock, trash, move,
    // notes) calls this function afterward to refresh the board. But
    // #sc-board-wrap always exists in the DOM regardless of which screen
    // is active, so this used to silently refresh 9710's own (invisible)
    // board even while 9711 was what's actually on screen — e.g. Larry
    // recoloring a card from 9711 and seeing nothing happen. Delegate to
    // 9711's own render in that case instead.
    var isxScreen=document.getElementById('s-idea-session');
    if(isxScreen && isxScreen.classList.contains('active') && window.T2TSea && window.T2TSea.renderBoard){
      // Aug 9 2026 -- fromCache used to get dropped right here: a live
      // patch (see _sboardRtSafeRefresh) always ended up back at 9711's
      // own full re-fetch the instant 9711 was the active screen, no
      // matter how cheap the 9710 side had just become. Forwarding it
      // lets 9711's own cache-mode render (session.js) apply too.
      return window.T2TSea.renderBoard(fromCache);
    }
    var wrap=document.getElementById('sc-board-wrap');
    var statusEl=document.getElementById('sc-status');
    var _sb=T().sb;
    if(!wrap||!_sb) return;
    // Realtime patch arrived before this tab ever did a real render of
    // the Storyboard (e.g. it's sitting on a different screen entirely) --
    // nothing cached to render from yet. Whatever screen the traveler
    // actually opens next does a real (non-cached) render and picks up
    // everything fresh, so this is a safe no-op, not a missed update.
    if(fromCache && !_sboardCacheReady) return;
    // Alphabetical view resets on a real board change, Aug 3 2026 --
    // keyed off whatever topic actually rendered last time (however it
    // got here: drill in/out, PROJECT switcher, a TOC link...), not any
    // one specific navigation function, so this can't miss a path. A
    // same-board refresh (recoloring, saving Notes, etc.) leaves it alone
    // -- only landing on a genuinely different board snaps back to the
    // real order.
    // A-Z (controls/card-order.js): the TOPIC's HEADERS choice, its own or followed from a card above, orders the
    // headers across the board. Read on EVERY render, so a change made in the popup shows at once.
    _sboardAlphaHeaderView=!!(window.T2TCardOrder && T2TCardOrder.sorts(T2TShared.currentTopicId,'headers'));
    if(_sboardLastRenderedTopicId!==T2TShared.currentTopicId){
      _sboardLastRenderedTopicId=T2TShared.currentTopicId;
      if(_sboardCam) _sboardCam.reset(false);   // a different board starts from the top-left, same as Sea of Ideas
    }
    if(statusEl && !fromCache){ statusEl.textContent='Loading…'; statusEl.classList.remove('err'); }
    try{
      // Resolve which project (if any) the current Topic actually belongs
      // to, using whatever's already cached from the last render (reliably
      // fresh in practice — you can't have navigated to a Topic without a
      // prior render having already fetched its row). This is what fixes
      // the "Purpose and Field Guide both showing under What do you want?"
      // bug: Purpose and the Ideas bucket used to be scoped to
      // cluster_id=null, a leftover from when there was only ever one
      // project — ISB / What do you want? was never a real
      // project, just placeholder text for that shared null slot. Locked
      // July 12, 2026: Purpose and the project-root Ideas bucket now
      // resolve to the actual project (Wish Tank, Field Guide, etc.), never
      // to a shared null root. Doesn't need the account fetch below to
      // have just run -- only reads what's already cached -- so this runs
      // the same way whether this render is fetching fresh or patching
      // from cache.
      var currentTopicRowForProject=T2TShared.currentTopicId?_sboardAllRowsById[T2TShared.currentTopicId]:null;
      var currentProjectRowForScope=currentTopicRowForProject?_sboardProjectRowFor(currentTopicRowForProject):null;
      // Fallback for a cold/stale cache — e.g. the first time this Topic is
      // opened this session, or right after switching projects. Without
      // this, the row lookup above silently misses, Purpose gets treated
      // as project-less, and it never shows even at a real project root.
      // Locked July 16, 2026.
      if(!currentProjectRowForScope && T2TShared.currentTopicId && window.T2TData && window.T2TData.ancestorChain){
        try{
          var _chainForProject=await window.T2TData.ancestorChain(T2TShared.currentTopicId);
          if(_chainForProject && _chainForProject.length){
            // Aug 16 2026, Larry: this used to stand in a bare {id,text_content}
            // stub -- fine for Purpose's own placement check, but this fallback
            // only ever fires on a cold cache, which is exactly when VIEW's
            // Owner-only controls (the (+)/(-) pair, and the Owner's own row
            // in the roster) get checked first. _tmLoadRoster needs user_id
            // (and topic_owner_user_id, for a delegated Topic) to recognize
            // the Owner at all -- a stub without them made Larry look like a
            // stranger on his own project. Fetch the real row instead.
            var _fullRootRes = _sb ? await _sb.from('ideas').select('id,user_id,text_content,subject,cluster_id,content_type,board_type,org_name,topic_owner_user_id,topic_scope_id,briefing_board_id,owner_notes,assigned_user_id,storyboard_kind,source_project_id').eq('id',_chainForProject[0].id).maybeSingle() : null;
            currentProjectRowForScope = (_fullRootRes && !_fullRootRes.error && _fullRootRes.data) ? _fullRootRes.data : {id:_chainForProject[0].id, text_content:_chainForProject[0].text};
          }
        }catch(e){ /* leave null — ensure-calls below just skip Purpose this render */ }
      }
      // Dec 13 2026 (a STORY board flashed back to VISION and closed its popup): a draw that began before the cards were in hand can
      // arrive here long after a later draw loaded them, so it looks again before deciding what kind of board this is.
      if(!currentTopicRowForProject && T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]){
        currentTopicRowForProject=_sboardAllRowsById[T2TShared.currentTopicId];
        currentProjectRowForScope=_sboardProjectRowFor(currentTopicRowForProject) || currentProjectRowForScope;
      }
      var isAtProjectRoot=!!(currentProjectRowForScope && String(currentProjectRowForScope.id)===String(T2TShared.currentTopicId));
      // PLAN board, Aug 26 2026 -- reflects whichever project (IDEA or
      // PLAN) the traveler is currently anywhere inside, not just at its
      // root, so the front-of-card number badge (_sboardMakeTile) and the
      // IDEA/PLAN dropdown chrome (_sboardSyncBoardKindChrome) stay right
      // at any depth.
      _sboardIsPlanBoard = !!((currentProjectRowForScope && currentProjectRowForScope.storyboard_kind==='PLAN') || (currentTopicRowForProject && _sboardPlanSourceFor(currentTopicRowForProject))); // Oct 14 2026: also true when the viewed row sits under a Plan root, so a thin/cold project row can't flip a Plan board to Blue Sky
      // Oct 14 2026 (STORY board): true anywhere inside a Topic's STORY board, set from the same two facts as the Plan flag above -- the
      // project row on screen is a STORY container, or the viewed row sits under one. Never true together with the Plan flag.
      _sboardIsShareBoard = !_sboardIsPlanBoard && !!((currentProjectRowForScope && currentProjectRowForScope.storyboard_kind==='SHARE') || (currentTopicRowForProject && _sboardShareSourceFor(currentTopicRowForProject)));
      _sboardSyncBoardKindChrome();
      // Oct 14 2026 (Larry: "screen color is PLAN but ID BAND says Blue Sky"): the board color is also derived from _sboardIsPlanBoard, but was only
      // painted at screen-open/header time, so it could keep the previous board's color. Repaint right after the flag + band label are set so all three agree.
      if(typeof _sboardApplyBoardBg==='function') _sboardApplyBoardBg();

      // purposeId/newAdditionsId default to whatever this tab last
      // resolved them to (Aug 9 2026) -- only actually recomputed below
      // when this render does a real fetch. A cache-only patch render
      // (see fromCache) reuses them as-is: they're per-Topic and this
      // tab can't be looking at a different Topic than the one its last
      // real render resolved these for.
      var purposeId=_sboardPurposeId, newAdditionsId=_sboardNewAdditionsId;

      if(!fromCache){
        // Oct 28 2026: getSession reads the saved sign-in on this device (no
        // network round trip); getUser asked the server every single render.
        // Every query below is still checked by the database itself.
        var _sessionNow=(await _sb.auth.getSession()).data.session;
        var user=_sessionNow && _sessionNow.user;
        if(!user) throw new Error('Not signed in.');

        // Oct 28 2026 (Larry: speed up Reset): the whole-account fetch does
        // not depend on any of the ensure-calls below, so it starts NOW and
        // runs alongside them instead of waiting for them to finish. Rows
        // the ensure-calls touch are re-read by id and laid over it further
        // down, so a header they just created or renamed is never missed.
        // Dec 15 2026 (Larry: shorten the wait on the clock): when this device already holds a saved copy, the board draws from
        // the copy, so the big download is held back until the board is on screen. Started at the same moment as the ensure-calls
        // (as before), its 4 parallel page reads queued the ensure-calls behind them and delayed the first draw by about a second.
        // No saved copy (or not the first load of the page): it starts at once, exactly as before.
        var _freshStarted=false, _freshResolve, _freshReject;
        var _freshRowsPromise=new Promise(function(res,rej){ _freshResolve=res; _freshReject=rej; });
        _freshRowsPromise.catch(function(){});   // the real await (and its error handling) is below
        var _topicNow=String(T2TShared.currentTopicId);
        var _screenChange=_sboardOpening || _topicNow!==_sboardDrawnTopic;
        _sboardOpening=false; _sboardDrawnTopic=_topicNow;
        var _useHeld=_screenChange && !_sboardPrefetched && _sboardCacheReady && _sboardRowsFirstLoadDone && _sboardFullUser===user.id &&
          !_sboardRegrouped && !T2TShared.libraryRootId && !!_sboardAllRowsById[_topicNow];
        _sboardFullUser=user.id; _sboardRegrouped=!!T2TShared.libraryRootId;   // the Library view regroups rows in memory: never reuse those
        var _startFreshDownload=function(){
          if(_freshStarted) return; _freshStarted=true;
          if(_useHeld){ _freshResolve(_sboardHeldRows()); _sboardRefreshBehind(_sb); return; }
          _sboardFetchAllIdeaRows(_sb).then(_freshResolve,_freshReject);
        };
        if(!_sboardRowsFirstLoadDone && window.T2TSavedBoardCopy){
          var _earlierStarter=_sboardAfterFirstDraw;   // a second draw may begin before the first one finishes: start both downloads' waiters
          _sboardAfterFirstDraw=function(){ if(_earlierStarter) _earlierStarter(); _startFreshDownload(); };
          setTimeout(_startFreshDownload, 8000);   // never leave the download waiting if the draw never finishes
          Promise.resolve(T2TSavedBoardCopy.get(user.id)).catch(function(){ return null; }).then(function(c){ if(!c) _startFreshDownload(); });
        }else{
          _startFreshDownload();
        }

        // Ensure-calls run concurrently, added July 12, 2026 — these three
        // are fully independent (none needs another's result), but were
        // previously awaited one after another, each a separate Supabase
        // round trip. That sequential chain is what made opening a project
        // for the first time (Purpose/Ideas being created fresh) feel slow.
        //
        // Landing-zone name -- was titled after the Topic's own name in
        // parentheses (Aug 25 2026 -- Larry: a plain "NEW" label gave no
        // hint what it was actually holding), retired Sept 15 2026 in
        // favor of one consistent "Parking Lot" name (Larry + Bill; see
        // _sboardEnsureNewAdditionsHeader in idea-storyboard-header.js,
        // which now also self-heals any board still carrying an old
        // per-Topic "(...)" name from that scheme).
        //
        // Idea Storyboards root resolved FIRST and on its own, Sept 2
        // 2026 -- deliberately NOT folded into the NEW/Purpose
        // Promise.all just below, for two reasons. (1) COLLABORATOR/
        // STAKEHOLDER (right after this) need to know the root id before
        // they can even ask, so they can't start concurrently with it
        // anyway. (2) A real bug this avoids: NEW/Purpose share one
        // per-parent header_defaults_seeded flag with COLLABORATOR/
        // STAKEHOLDER (see ensureCollaboratorHeader's own comment in
        // header-data.js) -- if Parking Lot's ensure-call for this same brand-
        // new root won that race and flipped the flag first, COLLABORATOR/
        // STAKEHOLDER's OWN "not seeded yet" check would then read it as
        // already-seeded and silently skip creating them, forever (the
        // flag never unflips). Ensuring COLLABORATOR/STAKEHOLDER to
        // completion before NEW/Purpose even start avoids that race
        // outright instead of hoping to win it. Only costs real latency
        // on the rare first-ever visit to a brand new root (creating it);
        // every later render is one cheap indexed select before the rest
        // proceeds as before.
        var rootId=(window.T2TData && T2TData.ensureIdeaStoryboardsRoot) ? await T2TData.ensureIdeaStoryboardsRoot() : null;
        _sboardIdeaStoryboardsRootId=rootId;
        // COLLABORATOR/STAKEHOLDER, Sept 2 2026 -- Larry: "The HEADERS
        // for that board are the PROJECTS plus COLLABORATOR and
        // STAKEHOLDER" -- same always-present-landing-bucket treatment
        // as Purpose below (ensured on demand, never respawned once
        // removed -- see _parentDefaultsSeeded). Originally gated to fire
        // only while actually standing on the Idea Storyboards root
        // itself -- removed Sept 3 2026, Larry: "Missing Collaborator and
        // Stakeholder headers." Root cause: the everyday "Idea Board"
        // tool button never actually lands you on the root -- it resumes
        // whichever project you were last working in (_ideaOpenBoardResume,
        // idea-media-shared.js), and PROJECT is now a fixed label that
        // opens a popup rather than something you navigate to -- so for
        // any traveler who already has a real project (i.e. everyone past
        // their very first visit), currentTopicId===rootId almost never
        // came true and these two headers never got their one-time
        // creation call. Both ensure-functions already do their own
        // cheap indexed existence check before creating anything (see
        // header-data.js), so calling them on every board render
        // regardless of which topic is on screen costs one indexed
        // select per render, not a repeat insert -- same reasoning
        // already applied to NEW/Purpose just below, which never
        // had this restriction.
        // Sept 13 2026 -- Larry: "if alfred is not on any other boards,
        // he is not a collaborator on anybody's board, nor is he a
        // stakeholder. Those headers are likely to be very confusing
        // and should only appear when person is added to someone's
        // board." Before this, both headers were ensured unconditionally
        // for every traveler on every render -- so a solo traveler with
        // zero actual collaborator/stakeholder relationships still saw
        // two empty reserved buckets with no shortcuts in them. Now
        // gated on the same entries-lists the headers exist to hold:
        // only ensure (and thus only ever create) a header once this
        // traveler actually has at least one real entry for it. A
        // header that already exists keeps working exactly as before
        // (ensureCollaboratorHeader/ensureStakeholderHeader still just
        // find and return it -- this only stops the FIRST creation from
        // happening for someone who'll never have anything to put in it).
        var _ensuredHeaderResults=[];
        if(rootId){
          try{
            var _collabAndStakeEntries=await Promise.all([T2TData.collaboratorEntries(), T2TData.stakeholderEntries()]);
            var _ensureHeaderCalls=[];
            if(_collabAndStakeEntries[0] && _collabAndStakeEntries[0].length) _ensureHeaderCalls.push(T2TData.ensureCollaboratorHeader(rootId));
            if(_collabAndStakeEntries[1] && _collabAndStakeEntries[1].length) _ensureHeaderCalls.push(T2TData.ensureStakeholderHeader(rootId));
            if(_ensureHeaderCalls.length) _ensuredHeaderResults=await Promise.all(_ensureHeaderCalls);
          }catch(e){ console.warn('Idea Storyboards COLLABORATOR/STAKEHOLDER ensure failed:', e); }
        }
        // Oct 6 2026: in the read-only Library view never create anything -- only look up the Parking Lot header that already exists.
        var _roView=_sboardIsReadOnly();
        var _ensureResults=_roView ? await Promise.all([
          (async function(){
            try{
              var q=await _sb.from('ideas').select('id,text_content,subject').eq('content_type','header').eq('cluster_id',T2TShared.currentTopicId).or(IDBand.nameInFilter(['Parking Lot','NEW','New Additions'])).limit(1);
              return (q.data && q.data[0]) ? q.data[0].id : null;
            }catch(e){ return null; }
          })(),
          Promise.resolve(null)
        ]) : await Promise.all([
          T2TShared.currentTopicId ? _sboardEnsureNewAdditionsHeader(T2TShared.currentTopicId) : Promise.resolve(null),
          currentProjectRowForScope ? _sboardEnsurePurposeHeader(currentProjectRowForScope.id) : Promise.resolve(null)
        ]);
        newAdditionsId=_ensureResults[0];
        _sboardNewAdditionsId=newAdditionsId;
        // Purpose — one per PROJECT, reachable from anywhere inside that
        // project (not just its exact root), never shared across projects
        // and never shown when no project is selected at all.
        purposeId=_ensureResults[1];
        _sboardPurposeId=purposeId;

        // Whole-account fetch (every header, idea, image and link this user
        // owns, across every board) -- unlike the cluster-scoped fetches
        // elsewhere in this file, there's no .eq('cluster_id', ...) here to
        // keep the row count small. limit(300) quietly capped this to the
        // OLDEST 300 rows (ascending order), so once the account passed 300
        // total rows, anything newer -- including a header added just now
        // via [+] -- was silently left out of the fetch and never appeared
        // anywhere, with no error. Raised well past current usage (~350
        // rows and growing) so new content stops vanishing. Fixed Aug 6,
        // 2026 -- Larry: "Added a header but it never showed anywhere."
        //
        // Same bug came back, Aug 21 2026 (Larry: "I added subbers to
        // Organizes Daily Routine... they've disappeared") -- the account
        // had grown to 1016 qualifying rows, and it turns out Supabase's
        // own API server silently caps every request at 1000 rows no
        // matter what limit() the app asks for -- the limit(2000) above
        // was never actually being honored. So this fetch was quietly
        // getting only the OLDEST 1000 rows (ascending order), same
        // "anything newer just vanishes" shape as the July bug, just
        // re-triggered by a higher, server-side ceiling this code couldn't
        // see or raise. Confirmed live: querying the same account
        // newest-first returned the missing notes every time; oldest-first
        // never did.
        //
        // First patch just flipped the order so it'd always be the OLDEST
        // rows getting cut, never whatever was just added -- band-aid, and
        // it still meant every OTHER traveler would hit this exact same
        // "my new stuff vanished" moment the day their own account crossed
        // 1000 items too, plus flipping order risked reshuffling the rare
        // top-level header that's never had a real sort_order written yet
        // (see the fallback-order comment below `contentHeaders`/`orderedTop`).
        // Real fix, same session: page through in chunks of 1000 via
        // .range() until a page comes back short, so this always gets
        // EVERY row regardless of how large any one traveler's account
        // grows -- no ceiling left for anyone to quietly fall off of.
        // Order restored to ascending (oldest-first, the original/intended
        // order) since completeness no longer depends on which end is
        // fetched first.
        //
        // Only runs for a real render, not a cache-only patch (Aug 9 2026)
        // -- a live update from another traveler already hands over the
        // one row that changed (see _sboardApplyRemoteIdea), so re-asking
        // Supabase for the other few hundred rows that didn't change
        // wastes bandwidth for no benefit. _sboardAllRowsById is kept
        // current by that patch instead.
        //
        // user_id is selected here too (Aug 9 2026 fix) -- every row this
        // cache holds already belongs to this traveler (.eq('user_id', ...)
        // below), but the column itself wasn't coming back, so any row read
        // out of _sboardAllRowsById had row.user_id===undefined. That broke
        // every Owner check downstream that reads _sboardCurrentProjectRow()
        // .user_id -- the Cast/Guest roster's crown, the Project quick-menu's
        // owner-only gating, and the People menu's isOwner check all silently
        // failed. Diagnosed Session 196 (Aug 8), fixed Session 198 (Aug 9).
        // Oct 28 2026: the pages were requested at the top of this block (see
        // _freshRowsPromise) and have been loading while the ensure-calls ran.
        // The rows those calls looked up or created are re-read by id and laid
        // over the big fetch, so a header created or renamed a moment after the
        // big fetch began is still current.
        var _ensuredIds=[rootId, newAdditionsId, purposeId].concat((_ensuredHeaderResults||[]).map(function(v){ return (v && typeof v==='object') ? v.id : v; }))
          .filter(function(id){ return id && typeof id==='string'; });
        var _ensuredRowsPromise=_sboardFetchIdeaRowsByIds(_sb, _ensuredIds);
        _sboardMark('ensure-calls done (render waiting on rows)');
        // Oct 28 2026 (Larry: Reset is too slow, wants it quiet): on the first
        // draw of a page load, draw from the copy of the cards saved on this
        // device from the last visit, instead of waiting ~9 seconds for the
        // download. The fresh download keeps going behind it and is compared
        // when it lands (see _sboardReconcileWithFresh). No copy yet (first
        // visit, or just signed in) = wait for the download exactly as before.
        var _freshRows=null;
        if(!_sboardRowsFirstLoadDone && window.T2TSavedBoardCopy){
          try{ _freshRows=await T2TSavedBoardCopy.get(user.id); }catch(e){ _freshRows=null; }
          if(_freshRows){ _sboardMark('drawing from saved copy: '+_freshRows.length); _sboardReconcileWithFresh(_freshRowsPromise, _freshRows, user.id); }
        }
        if(!_freshRows) _freshRows=await _freshRowsPromise;
        var _ensuredRows=await _ensuredRowsPromise;
        if(_ensuredRows.length){
          var _ensuredById={}; _ensuredRows.forEach(function(r){ _ensuredById[r.id]=r; });
          _freshRows=_freshRows.map(function(r){ if(_ensuredById[r.id]){ var rr=_ensuredById[r.id]; delete _ensuredById[r.id]; return rr; } return r; });
          Object.keys(_ensuredById).forEach(function(k){ _freshRows.push(_ensuredById[k]); });
        }
        _sboardMark('all rows in hand: '+_freshRows.length);
        _sboardAllRowsById={}; _freshRows.forEach(function(r){ _sboardAllRowsById[r.id]=r; });
        // Oct 10 2026 (Larry: the LIBRARY is a filter, not a place): in the read-only Library view only, concepts that live under
        // their home topics are shown back under CONCEPTS, grouped by their concept_group tag. In-memory only; nothing is written.
        try{ if(window.T2TLibraryView && T2TLibraryView.overlay) T2TLibraryView.overlay(_sboardAllRowsById); }catch(e){ console.warn('library overlay failed', e); }
        try{ document.body.classList.toggle('fg-readonly', _sboardIsReadOnly()); }catch(e){}
        _sboardCacheReady=true;
        _sboardAlphaHeaderView=!!(window.T2TCardOrder && T2TCardOrder.sorts(T2TShared.currentTopicId,'headers'));
        // Oct 15 2026 (WEBSITE PLAN opened with only its Parking Lot + Telephone App until a second render): the project row, the
        // "at project root" fact and the Plan/Story flags above were resolved BEFORE this fetch, from a cold cache, so a Plan board
        // opened first thing in a session resolved to the wrong row and skipped the filter that gathers its plans. Re-resolve them now
        // that every row is in hand.
        try{
          currentTopicRowForProject=T2TShared.currentTopicId?_sboardAllRowsById[T2TShared.currentTopicId]:null;
          if(currentTopicRowForProject){
            currentProjectRowForScope=_sboardProjectRowFor(currentTopicRowForProject) || currentProjectRowForScope;
            isAtProjectRoot=!!(currentProjectRowForScope && String(currentProjectRowForScope.id)===String(T2TShared.currentTopicId));
            _sboardIsPlanBoard = !!((currentProjectRowForScope && currentProjectRowForScope.storyboard_kind==='PLAN') || _sboardPlanSourceFor(currentTopicRowForProject));
            _sboardIsShareBoard = !_sboardIsPlanBoard && !!((currentProjectRowForScope && currentProjectRowForScope.storyboard_kind==='SHARE') || _sboardShareSourceFor(currentTopicRowForProject));
          }
        }catch(e){ console.warn('post-fetch project re-resolve failed', e); }
        _sboardSyncBoardKindChrome();   // Dec 13 2026: now every row is in hand, the band and the STORY buttons are set again
      }

      // Derived fresh from _sboardAllRowsById either way -- after a real
      // fetch it was just rebuilt from the network response above; for a
      // cache-only patch it already holds every row it held before plus
      // whatever _sboardApplyRemoteIdea/_sboardApplyRemoteKey just patched
      // in. Order doesn't matter here (nothing downstream relies on fetch
      // order -- everything sorts explicitly off sort_order/name).
      var rows=Object.keys(_sboardAllRowsById).map(function(k){ return _sboardAllRowsById[k]; });
      // Front-of-card badge names, Aug 9 2026 (Session 234: now sourced
      // from the 👥 button's starred primary doer, legacy assigned_user_id
      // as fallback) -- fire-and-forget; only triggers a (cheap,
      // cache-only) re-render if either fetch actually had something new,
      // so this never loops or blocks the render already in progress.
      var _badgeRows=rows;   // looked up after the board is drawn (see _sboardScheduleBadgeFetch)
      var headerRows=rows.filter(function(r){ return r.content_type==='header'; });
      _sboardHeadersById={}; headerRows.forEach(function(r){ _sboardHeadersById[r.id]=r; });
      var trashRow=headerRows.find(function(r){ return IDBand.rowName(r)==='Trash'; });
      var purposeRow=headerRows.find(function(r){ return String(r.id)===String(purposeId); });
      var newAdditionsRow=headerRows.find(function(r){ return String(r.id)===String(newAdditionsId); });
      _sboardTrashId = trashRow ? trashRow.id : null;
      _sboardPurposeId = purposeRow ? purposeRow.id : null;

      // Idea Storyboards role shortcuts, Sept 2 2026 -- the three screens
      // a CAST assignment on someone else's project actually surfaces on:
      // this member's own Idea Storyboards root (Primary promotions, with
      // the ownership eyebrow), and their COLLABORATOR/STAKEHOLDER
      // buckets. Recomputed on a real fetch, or if a cache-only patch
      // somehow lands on a different Topic than the shortcuts were last
      // resolved for (shouldn't normally happen -- drilling in/out always
      // goes through _sboardSpinWhile(renderSeaBoard()), a real fetch --
      // but costs nothing to guard). Left untouched on a same-Topic
      // cache-only patch so a live update elsewhere on the board doesn't
      // make this strip flicker away and back.
      if(!fromCache || String(T2TShared.currentTopicId)!==String(_sboardRoleShortcutsTopicId)){
        _sboardRoleShortcuts=[]; _sboardRoleShortcutsKind=null; _sboardPendingCollabEntries=[];
        _sboardRoleShortcutsTopicId=T2TShared.currentTopicId;
        if(T2TShared.currentTopicId && _sboardIdeaStoryboardsRootId && window.T2TData){
          if(String(T2TShared.currentTopicId)===String(_sboardIdeaStoryboardsRootId)){
            _sboardRoleShortcutsKind='promoted';
            try{ _sboardRoleShortcuts=await T2TData.promotedPrimaryEntries()||[]; }catch(e){ console.warn('promotedPrimaryEntries failed:', e); }
          } else {
            var _curTopicRowForShortcuts=_sboardAllRowsById[T2TShared.currentTopicId];
            if(_curTopicRowForShortcuts && String(_curTopicRowForShortcuts.cluster_id)===String(_sboardIdeaStoryboardsRootId)){
              if(IDBand.rowName(_curTopicRowForShortcuts)==='COLLABORATOR'){
                _sboardRoleShortcutsKind='collaborator';
                try{ _sboardRoleShortcuts=await T2TData.collaboratorEntries()||[]; }catch(e){ console.warn('collaboratorEntries failed:', e); }
                // Pending invites, Sept 15 2026 -- "Collaborator Projects
                // need accept/reject toggle by person assigned." A Team/
                // Facilitator assignment on someone else's project now
                // lands 'pending' (see idea-storyboard-people.js
                // _csInsertRole) until the person it names responds, so
                // this bucket is the one place they see and act on it.
                try{ _sboardPendingCollabEntries=await T2TData.pendingCollaboratorEntries()||[]; }catch(e){ console.warn('pendingCollaboratorEntries failed:', e); }
              } else if(IDBand.rowName(_curTopicRowForShortcuts)==='STAKEHOLDER'){
                _sboardRoleShortcutsKind='stakeholder';
                try{ _sboardRoleShortcuts=await T2TData.stakeholderEntries()||[]; }catch(e){ console.warn('stakeholderEntries failed:', e); }
              }
            }
          }
        }
      }

      _sboardMark('shortcuts resolved, drawing starts');
      // "Borrow" a nested row into the current Topic's own column row for
      // this render only -- Aug 23 2026, the "ONE level ONLY" PgUp fix
      // (see _sboardViewPromotedId's declaration and climbOut/drillIn in
      // wireSboardUndoKeyboard). Nothing here touches the row's real
      // cluster_id or writes anything to Supabase. Stale as soon as it
      // stops matching the live selection (e.g. clicking a different card,
      // or a real Topic change clearing selection), so this cleans itself
      // up on the very next render.
      if(_sboardViewPromotedId && String(_sboardViewPromotedId)!==String(_sboardSelectedHeaderId)){
        _sboardViewPromotedId=null;
      }
      if(_sboardViewPromotedId){
        var _borrowedRow=_sboardHeadersById[_sboardViewPromotedId];
        // Already gone, or the real Topic already changed under it so it's
        // genuinely top-level now anyway -- nothing left to borrow.
        if(!_borrowedRow || String(_borrowedRow.cluster_id)===String(T2TShared.currentTopicId)) _sboardViewPromotedId=null;
      }
      // Who sits under what, and what each header holds: one rule for the board and the card back (controls/card-line.js).
      var _groups=_sboardGroupRows(rows, {purposeId:_sboardPurposeId, lotId:newAdditionsRow?newAdditionsRow.id:newAdditionsId},
        _sboardViewPromotedId ? {id:_sboardViewPromotedId, topicId:T2TShared.currentTopicId} : null);
      var reservedNames=_groups.reservedNames;
      var contentHeaders=_groups.contentHeaders;
      _sboardHeaderList=contentHeaders.concat(newAdditionsRow?[newAdditionsRow]:[]);

      var ideaRows=_groups.ideaRows;
      wrap.innerHTML='';

      var childrenOfHeader=_groups.childrenOfHeader;
      var subHeadersOf=_groups.subHeadersOf;
      var topLevelHeaders=contentHeaders.filter(function(h){ return !h.cluster_id; });

      // CLUSTER button gating — Logged July 7, 2026. A header only qualifies as
      // a "bucket" (and therefore shows CLUSTER on its SHAPING card) once it has
      // something underneath it — a sub-header or a loose idea — at any depth.
      _sboardChildCountById=_groups.childCount;

      var _unordered=topLevelHeaders.filter(function(h){ return h.sort_order===null||h.sort_order===undefined; });
      var _ordered=topLevelHeaders.filter(function(h){ return h.sort_order!==null&&h.sort_order!==undefined; });
      var order=[]; var seen={};
      // Only needed when some top header has no saved position yet. Headers are
      // looked up by id: searching the whole list for every card took most of
      // each redraw (Nov 26 2026, Larry: slow board loading).
      if(_unordered.length) ideaRows.forEach(function(r){
        var hRow=r.cluster_id && _sboardHeadersById[r.cluster_id];
        if(hRow){
          var topId=String(_sboardTopAncestor(hRow, _sboardHeadersById));
          if(!seen[topId]){ seen[topId]=true; order.push(topId); }
        }
      });
      _unordered.forEach(function(h){ if(!seen[h.id]){ seen[h.id]=true; order.push(String(h.id)); } });
      var fallbackTop=order.map(function(id){ return _unordered.find(function(h){ return String(h.id)===String(id); }); }).filter(Boolean);
      var explicitTop=_ordered.slice().sort(function(a,b){ return (a.sort_order||0)-(b.sort_order||0); });
      // Oct 2 2026, Larry: ALL additions go to the BOTTOM of a list, header or
      // subber alike. A brand-new top-level header has no sort_order yet, and
      // this used to put every such row FIRST (fallbackTop before explicitTop),
      // so each new header landed at the top. Rows that already have a real
      // order now come first and the not-yet-ordered ones follow, so a new
      // header lands last; the backfill just below then makes that position
      // permanent. (Subber columns and nested rows already sorted
      // null-sort_order last, so they needed no change.)
      var orderedTop=explicitTop.concat(fallbackTop);
      // ORDER # badges always read the REAL order, never the alphabetical
      // display below -- backfill first so that's a genuine persisted
      // position from here on, then set _sboardTopLevelOrder from it
      // (also what drag-reorder itself writes against, unaffected by
      // whatever's currently on screen).
      _sboardBackfillSortOrder(orderedTop);
      _sboardTopLevelOrder=orderedTop.map(function(h){ return h.id; });
      var displayTop=_sboardAlphaHeaderView ? orderedTop.slice().sort(_sboardByAlpha) : orderedTop;
      // PLAN boards: plans run High -> Low across the board; changing a plan's
      // priority moves it. Stable sort, unprioritised plans last (Larry, Oct 12 2026).
      if(_sboardIsPlanBoard){
        displayTop=displayTop.map(function(h,i){ return {h:h,i:i}; })
          .sort(function(a,b){ return (_sboardPlanRank(a.h)-_sboardPlanRank(b.h))||(a.i-b.i); })
          .map(function(x){ return x.h; });
      }
      if(_sboardAlphaHeaderView){ // Oct 10 2026 (Larry): LIBRARY is the last header in A to Z, in spite of alpha order (display only)
        var _libTop=displayTop.filter(function(h){ return String(IDBand.rowName(h)||'').trim().toUpperCase()==='LIBRARY'; });
        if(_libTop.length) displayTop=displayTop.filter(function(h){ return _libTop.indexOf(h)===-1; }).concat(_libTop);
      }

      // Tile/column sizing, scaled by the text-size boost, Aug 11 2026 --
      // Larry: bigger text should mean bigger cards here too, not text
      // clipped inside a card that stayed the same size (this board's
      // cards are fixed-size tiles, not the auto-growing kind Briefing
      // Board uses). Rounded to a whole pixel; base numbers unchanged
      // at Standard (mult 1) so nothing shifts for anyone who's never
      // touched the text-size picker.
      var _tsMult=(window.FGTextSize && window.FGTextSize.getMult) ? window.FGTextSize.getMult() : 1;
      // Widened 104->114, Aug 21 2026 -- Larry: a long word (e.g.
      // "Appreciation") was shrinking all the way down but still losing
      // its last letter or two to a 2nd line on Subber tiles. Rather than
      // shrink text even further, a small width bump gives every idea/
      // text/Subber tile (they all share this one constant) a little more
      // room so the shrink-to-fit logic has to give up less ground.
      var SUBBER_W=Math.round(114*_tsMult);
      var SUBBER_H=Math.round(64*_tsMult);
      var HEADER_W=Math.round(152*_tsMult);
      // Aug 21 2026, Larry: header names were shrinking down to tiny type
      // (or clipping to a cramped 3rd line) inside a pill sized like a
      // regular Subber tile. He asked for more room on the card instead of
      // smaller text -- so this is now its own, taller constant, no longer
      // tied to SUBBER_H. Only the named header pill (and its "add header"
      // placeholder, sized to match) uses this; regular idea/Subber tiles
      // are untouched.
      var HEADER_H=Math.round(84*_tsMult);

      // Oct 10 2026 (screens.js split, step 2): renderGroup and renderLocalNewAdditions
      // live in idea-storyboard-board-columns.js and take this
      // explicit context instead of closing over renderSeaBoard's locals. (The A-Z letter-group
      // column was retired Oct 17 2026 with the old ID Band A-Z button.) Getters, so
      // each call reads the CURRENT value, exactly like the old closures did.
      var _colCtx={
        get HEADER_H(){ return HEADER_H; },
        get HEADER_W(){ return HEADER_W; },
        get SUBBER_H(){ return SUBBER_H; },
        get SUBBER_W(){ return SUBBER_W; },
        get _tsMult(){ return _tsMult; },
        get childrenOfHeader(){ return childrenOfHeader; },
        get subHeadersOf(){ return subHeadersOf; }
      };

      function renderGroup(headerRow, depth){ return _sboardRenderGroup(_colCtx, headerRow, depth); }

      function renderLocalNewAdditions(directItems, parentIdForDrop, newRow){ return _sboardRenderLocalNewAdditions(_colCtx, directItems, parentIdForDrop, newRow); }

      var groupsWrap=document.createElement('div');
      groupsWrap.setAttribute('data-sb-groups','1');   // drop target for needs-plan-goals.js (open space = new plan)
      groupsWrap.id='sc-groups-wrap';
      groupsWrap.style.cssText='display:flex;flex-wrap:nowrap;gap:2px;align-items:flex-start';

      if(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]){
        var directIdeas=(childrenOfHeader[T2TShared.currentTopicId]||[]).slice().sort(_sboardBySortOrder);
        _sboardIdeaOrderByParent[T2TShared.currentTopicId]=directIdeas.map(function(r){ return r.id; });
        var childHeaders=subHeadersOf[T2TShared.currentTopicId]||[];
        // PLAN boards are a FILTER of the one tree, not a place (Larry, Oct 12 2026: "This is all one tree, so plans should appear in their
        // TOPIC categories"). At a plan board's root, also show every plan header from ANY plan board whose TOPIC (source_project_id) is this
        // board's topic or sits beneath it -- the same "a parent shows its children's cards" rule the BB follows. MASTER PLAN is the same rule
        // at the top of the tree. Read-only union over the already-cached rows: nothing is copied or moved, a plan keeps its one home.
        // Oct 15 2026: the project row can arrive WITHOUT source_project_id (the light fallback built from the chain when the full-row read is
        // slow or fails), which made every plan tagged to this topic vanish until the next full render. Fall back to the topic's own plan source.
        var _planSrcId=(currentProjectRowForScope && currentProjectRowForScope.source_project_id) || null;
        if(!_planSrcId && _sboardIsPlanBoard && currentTopicRowForProject){ var _psr=_sboardPlanSourceFor(currentTopicRowForProject); if(_psr) _planSrcId=_psr.id; }
        if(_sboardIsPlanBoard && isAtProjectRoot && currentProjectRowForScope && _planSrcId){
          var _haveIds={}; childHeaders.forEach(function(h){ _haveIds[String(h.id)]=true; });
          var _filtered=_sboardPlanRowExtras(T2TShared.currentTopicId, _planSrcId, _groups, _haveIds);
          if(_filtered.length) childHeaders=childHeaders.concat(_filtered);
        }
        var childHeadersSorted=childHeaders.slice().sort(_sboardBySortOrder);

        // Unified row — added July 12, 2026. Purpose, the Ideas bucket,
        // ordinary content headers, and Parking Lot now all live in one
        // reorderable row instead of three fixed islands with only the
        // middle section movable. A row member without a real sort_order
        // yet falls back to the familiar default arrangement (Purpose,
        // Ideas, content) via priority tie-break; the first drag
        // anywhere in the row gives every member a real sort_order and
        // the fallback stops mattering from then on.
        // Purpose shows only on the project's own top-level board — never
        // on nested/fractal boards, which need the room. Reverted July 16,
        // 2026 (previous session had widened this to every board, which
        // was the wrong direction).
        // Who is in the row and in what order: controls/card-line.js (shared with the card back's ORDER).
        var mergedRow=_sboardRowMembers({purposeRow:isAtProjectRoot?purposeRow:null, lotRow:newAdditionsRow, headers:childHeaders});
        // ORDER # badges always read the REAL order (this mergedRow,
        // backfilled), never whatever's on screen -- Larry, Aug 3 2026:
        // "the order number does NOT change." _sboardTopLevelOrder is
        // also what drag-reorder itself writes against, so it has to
        // stay the real order too, not the alphabetical display below.
        _sboardBackfillSortOrder(mergedRow);
        _sboardTopLevelOrder=mergedRow.map(function(h){ return h.id; });
        _sboardVisibleHeaders=childHeadersSorted;

        if(statusEl) statusEl.textContent=(directIdeas.length===0 && childHeaders.length===0) ? 'Nothing under this Header yet.' : '';

        // Alphabetical view, Aug 3 2026 -- Purpose/NEW stay pinned first
        // and Parking Lot stays pinned last (their real, backfilled relative
        // order is kept exactly as-is); only the content headers between
        // them get rearranged alphabetically for DISPLAY. mergedRow
        // itself -- the real order everything else (badges, drag-reorder)
        // reads from -- is untouched either way.
        var displayMergedRow=mergedRow;
        // PLAN boards: Parking Lot first, then plans High -> Low (stable), no priority last.
        // Larry, Oct 12 2026. The # badges follow this order, since priority IS the order here.
        if(_sboardIsPlanBoard && !_sboardAlphaHeaderView){
          displayMergedRow=_sboardPlanRowOrder(mergedRow, purposeRow, newAdditionsRow);
          _sboardTopLevelOrder=displayMergedRow.map(function(h){ return h.id; });
        }
        // A-Z: the TOPIC's HEADERS choice (card-order.js) orders the
        // headers across the board; the Parking Lot (and Purpose) headers are not moved and stay first.
        if(_sboardAlphaHeaderView) displayMergedRow=_sboardRowAlpha(mergedRow, purposeRow, newAdditionsRow);

        _sboardDisplayOrderByParent[T2TShared.currentTopicId]=displayMergedRow.map(function(h){ return h.id; });
        // STORY board: the screens' own headers stay out of the row, and an opened header is drawn alone (story-board-view.js).
        if(window.FGStoryBoard) displayMergedRow=FGStoryBoard.filterRow(displayMergedRow);
        displayMergedRow.forEach(function(h){
          if(newAdditionsRow && String(h.id)===String(newAdditionsRow.id)){
            // Oct 16 2026 (Larry, Oct 10: Parking Lot appears only while something is unfiled and disappears when nothing is):
            // an empty Parking Lot column is not drawn. Display only -- the stored row stays as the filing target, so
            // Send to Parking Lot, card moves and Plan goals work unchanged and the column returns the moment a card lands in it.
            if(_sboardParkingLotIsEmpty(h, directIdeas, childrenOfHeader, subHeadersOf)) return;
            groupsWrap.appendChild(renderLocalNewAdditions(directIdeas, T2TShared.currentTopicId, h));
          } else {
            groupsWrap.appendChild(renderGroup(h, 0));
          }
        });
      } else {
        if(newAdditionsRow && !_sboardParkingLotIsEmpty(newAdditionsRow, [], childrenOfHeader, subHeadersOf)) groupsWrap.appendChild(renderGroup(newAdditionsRow, 0));
        displayTop.forEach(function(h){ groupsWrap.appendChild(renderGroup(h, 0)); });
        _sboardVisibleHeaders=(newAdditionsRow?[newAdditionsRow]:[]).concat(orderedTop);
        if(statusEl) statusEl.textContent='';
      }
      // [+] after Parking Lot — adds a new header at this board's level. Simpler,
      // more discoverable than the 💡 button for this one job. Locked
      // July 16, 2026.
      if(!(window.FGStoryBoard && FGStoryBoard.opened())) groupsWrap.appendChild(_sboardMakeAddHeaderTile(HEADER_W, HEADER_H));

      wrap.appendChild(groupsWrap);

      // Idea Storyboards role shortcuts strip, Sept 2 2026 -- see
      // _sboardMakeRoleShortcutTile above and _sboardRoleShortcuts,
      // resolved earlier in this same render. Appended as its own row
      // below the real board content (not mixed into groupsWrap) so it
      // never competes with that row's drag-to-reorder/nest zones. Only
      // shows up on the three screens it applies to, and only once
      // there's actually something to show -- an empty COLLABORATOR/
      // STAKEHOLDER bucket, or a board with no Primary promotions yet,
      // renders exactly as it did before this feature existed.
      if(_sboardRoleShortcuts && _sboardRoleShortcuts.length && String(T2TShared.currentTopicId)===String(_sboardRoleShortcutsTopicId)){
        var shortcutsWrap=document.createElement('div');
        shortcutsWrap.id='sc-role-shortcuts-wrap';
        shortcutsWrap.style.cssText='margin-top:10px;padding-top:10px;border-top:1px dashed #cfc0a0';
        var shortcutsLabel=document.createElement('div');
        var _shortcutsTitle=_sboardRoleShortcutsKind==='promoted' ? 'ALSO YOURS — PRIMARY ON'
          : _sboardRoleShortcutsKind==='collaborator' ? 'COLLABORATOR — CAST MEMBER ON'
          : _sboardRoleShortcutsKind==='stakeholder' ? 'STAKEHOLDER — ASSIGNED ON'
          : '';
        shortcutsLabel.style.cssText='font-size:calc(9px * var(--fg-text-scale,1));letter-spacing:2px;text-transform:uppercase;color:#7a6040;margin-bottom:6px';
        shortcutsLabel.textContent=_shortcutsTitle;
        shortcutsWrap.appendChild(shortcutsLabel);
        var shortcutsRow=document.createElement('div');
        shortcutsRow.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
        _sboardRoleShortcuts.forEach(function(entry){
          shortcutsRow.appendChild(_sboardMakeRoleShortcutTile(entry, HEADER_W, HEADER_H));
        });
        shortcutsWrap.appendChild(shortcutsRow);
        wrap.appendChild(shortcutsWrap);
      }

      // Pending Collaborator invites, Sept 15 2026 -- its own row,
      // independent of the accepted-shortcuts block above (has to show
      // even when that one's empty -- a brand-new invite with nothing
      // else accepted yet). Rendered below the accepted row.
      if(_sboardPendingCollabEntries && _sboardPendingCollabEntries.length && _sboardRoleShortcutsKind==='collaborator' && String(T2TShared.currentTopicId)===String(_sboardRoleShortcutsTopicId)){
        var pendingWrap=document.createElement('div');
        pendingWrap.id='sc-pending-collab-wrap';
        pendingWrap.style.cssText='margin-top:10px;padding-top:10px;border-top:1px dashed #d99a3a';
        var pendingLabel=document.createElement('div');
        pendingLabel.style.cssText='font-size:calc(9px * var(--fg-text-scale,1));letter-spacing:2px;text-transform:uppercase;color:#a3702b;margin-bottom:6px';
        pendingLabel.textContent='PENDING — RESPOND';
        pendingWrap.appendChild(pendingLabel);
        var pendingRow=document.createElement('div');
        pendingRow.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
        _sboardPendingCollabEntries.forEach(function(entry){
          pendingRow.appendChild(_sboardMakePendingCollabTile(entry, HEADER_W, HEADER_H));
        });
        pendingWrap.appendChild(pendingRow);
        wrap.appendChild(pendingWrap);
      }

      _sboardMark('board drawn');
      _sboardUpdateHeaderChrome();
      _sboardMark('header chrome done');
      _sboardScheduleBadgeFetch(_badgeRows);
      try{ if(!_sboardClockReleased){ _sboardClockReleased=true; if(window.T2T && T2T.releaseBootHold) T2T.releaseBootHold(); } }catch(e){}
      if(_sboardAfterFirstDraw){ var _go=_sboardAfterFirstDraw; _sboardAfterFirstDraw=null; setTimeout(_go,0); }
    }catch(err){
      if(statusEl){ statusEl.textContent=err.message; statusEl.classList.add('err'); }
    }
  }

  async function _sboardBatchUpload(fileList){
    var statusEl=document.getElementById('sc-status');
    var _sb=T().sb;
    var files=Array.prototype.slice.call(fileList||[]).filter(function(f){ return f.type && f.type.indexOf('image/')===0; });
    if(!files.length) return;
    try{
      var user=(await _sb.auth.getUser()).data.user;
      if(!user) throw new Error('Not signed in.');
      var ok=0, failed=0;
      for(var i=0;i<files.length;i++){
        var f=files[i];
        if(statusEl){ statusEl.classList.remove('err'); statusEl.textContent='Uploading '+(i+1)+' of '+files.length+'…'; }
        try{
          var url=await T2TMedia.uploadImageWithThumb(_sb, user.id, f, f.name);
          if(!url) throw new Error('No public URL returned.');
          var ins=await _sb.from('ideas').insert({user_id:user.id,content_type:'image',image_url:url,cluster_id:T2TShared.filter||null,created_at:new Date().toISOString()}).select().single();
          if(ins.error) throw ins.error;
          _sboardAddRow(ins.data);
          ok++;
        }catch(fileErr){ failed++; }
      }
      if(statusEl){
        statusEl.textContent = failed ? (ok+' uploaded, '+failed+' failed.') : '';
        if(failed) statusEl.classList.add('err');
      }
      renderSeaBoard(true);
    }catch(err){
      if(statusEl){ statusEl.textContent='Upload needs the sea-of-ideas Storage bucket set up in Supabase first: '+err.message; statusEl.classList.add('err'); }
    }
  }

  // Logo/artwork upload, crop, resize, drag, and hover-peek -- see the
  // shared window.T2TLogo controller in idea-media-shared.js and this
  // board's own _sboardLogoCfg (near injectSeaOfIdeasCluster, above).
  // Only positioning (_sboardPositionLogoNearTopic, below -- the one piece
  // that's specific to this board's header layout) stays here.

