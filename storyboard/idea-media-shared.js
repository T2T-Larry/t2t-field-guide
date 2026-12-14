/* ============================================================
   idea-media-shared.js — T2T Field Guide · ISB shared state +
   media/idea-capture family (9210-9215 legacy + current capture flow).

   Split out of sea-of-ideas.js on July 17, 2026 (Session 118).
   Behavior is UNCHANGED — this is a structural split, not a rebuild.

   Loads FIRST of the three ISB files. Hosts window.T2TShared, the
   canonical shared-state object for the pieces of state that get
   written from more than one of the three files (current topic id,
   active filter, idea-capture context, and the 9711 SESSION path/
   header selection). idea-storyboard-9710.js and session.js both
   read/write through T2TShared instead of keeping their own copies —
   mirrors the header-data.js canonical-file pattern.

   Part of the three-file ISB split:
     idea-media-shared.js    (loads FIRST — this file)
     idea-storyboard-9710.js (loads SECOND)
     session.js              (loads THIRD)

   Exposes window.T2TMedia = {
     parseText, ensureWishTank, openBoard, openIdeaSession,
     resolveOEmbed, getDefaultHeaderId
   } for the other two ISB files to call.
   ============================================================ */

(function(){


  // Canonical shared state — the only pieces of ISB state written
  // from more than one file. Read AND write through this object;
  // never re-declare local copies of these names in the other files.
  window.T2TShared = window.T2TShared || {
    currentTopicId: null,
    filter: null,
    ideaCaptureCtx: null,
    returnToBoard: false,
    returnBoardId: null,
    isxPath: null,          // [{id,text}] apex .. current Topic
    isxHeaderId: null,      // null = New (defaults to current Topic's own id)
    isxHeaderLabel: 'New',
    libraryRootId: null,    // Oct 6 2026: set while a member views the LIBRARY (Concepts) read-only; see library-readonly.js
    _libraryNext: null,
    _meId: null
  };
  var T2TShared = window.T2TShared;

  async function _ideaGetDefaultHeaderId(){
    var result=await T2TMedia.ensureWishTank();
    if(!result || !result.id) return null;
    return result.id;
  }

  /* ── 9210-9214 · Idea capture family ── */
  var _ideaWired = false;
  var _ideaDraftText = '';
  var _themeWired = false;
  var _pasteWired = false;
  var _pastePendingUrl = null;
  var _pastePendingFile = null;
  var _linkWired = false;
  var _linkPendingUrl = null;
  var _linkPendingThumb = null;
  var _linkPendingTitle = null;
  var _linkResolveTimer = null;
  var _customWired = false;

  // Known oEmbed-capable providers. Each is called as
  // {endpoint}?format=json&url={theOriginalUrl} — all of these accept the
  // full page URL directly (no need to hand-parse video/track IDs) and are
  // reachable with a plain client-side fetch (CORS-enabled).
  var _LINK_OEMBED_PROVIDERS=[
    {hosts:['youtube.com','www.youtube.com','m.youtube.com','youtu.be'], endpoint:'https://www.youtube.com/oembed'},
    {hosts:['vimeo.com','www.vimeo.com'], endpoint:'https://vimeo.com/api/oembed.json'},
    {hosts:['open.spotify.com'], endpoint:'https://open.spotify.com/oembed'},
    {hosts:['soundcloud.com','www.soundcloud.com'], endpoint:'https://soundcloud.com/oembed'},
    {hosts:['tiktok.com','www.tiktok.com'], endpoint:'https://www.tiktok.com/oembed'},
    // Nov 6 2026 (Larry: paste a GIF link and have it show): GIF pages give back a title and a picture.
    {hosts:['tenor.com','www.tenor.com'], endpoint:'https://tenor.com/oembed'},
    {hosts:['giphy.com','www.giphy.com'], endpoint:'https://giphy.com/services/oembed'}
  ];

  function _linkFindProvider(url){
    try{
      var host=new URL(url).hostname.toLowerCase();
      for(var i=0;i<_LINK_OEMBED_PROVIDERS.length;i++){
        if(_LINK_OEMBED_PROVIDERS[i].hosts.indexOf(host)!==-1) return _LINK_OEMBED_PROVIDERS[i];
      }
    }catch(e){}
    return null;
  }

  async function _linkResolveOEmbed(url){
    var provider=_linkFindProvider(url);
    if(!provider) return null;
    try{
      var res=await fetch(provider.endpoint+'?format=json&url='+encodeURIComponent(url));
      if(!res.ok) return null;
      var data=await res.json();
      return {title:data.title||null, thumbnail_url:data.thumbnail_url||null, provider_name:data.provider_name||null};
    }catch(e){ console.warn('_linkResolveOEmbed failed:', e); return null; }
  }

  // ideas.text_content doubles as {url, title} JSON for link cards, so no
  // schema change is needed. Falls back to treating the raw string as the
  // URL itself, for resilience against any older/malformed rows.
  function _linkParseText(text){
    try{
      var parsed=JSON.parse(text);
      // file/ext/kind/size added Sept 28 2026 -- an attached file rides the
      // link content type (see idea-capture.js _icSaveFileCard), so the same
      // parse serves both; a plain link just gets file:false.
      if(parsed && parsed.url) return {url:parsed.url, title:parsed.title||parsed.url, file:!!parsed.file, ext:parsed.ext||'', kind:parsed.kind||'', size:parsed.size||0};
    }catch(e){}
    return {url:text||'', title:text||'Link', file:false, ext:'', kind:'', size:0};
  }

  /* Delegate to the shared data layer (header-data.js) — canonical logic
     lives there now. Kept as thin wrappers here so every existing call
     site in this file (idea capture, board loading) keeps working
     unchanged. Moved out July 11, 2026 during the FOCUS module split. */
  async function _ideaEnsureWishTank(){ return T2TData.ensureWishTank(); }

  // Larry, August 1 2026 (second report): "closed Field Guide but it
  // reopened to Wish Tank again." getLastInputTopic is scoped per
  // project (last_input_topic_id lives on that project's own row, by
  // design, so Session's own resume never leaks one project's Topic
  // into another's) -- but the desk's resume path had no way to know
  // WHICH project to even ask, so it always asked Wish Tank specifically
  // regardless of which project was actually last open. This remembers
  // the last active project itself, device-local (same pattern as the
  // board-color/tool-order/widget-position settings already stored this
  // way -- it's a "where was I sitting" convenience, not data that needs
  // to travel with the account).
  var _ideaLastProjectKey='t2t_lastActiveProjectId';
  function _ideaRememberProject(projectId){
    if(projectId) T2TTabPlace.write(_ideaLastProjectKey, projectId);   // per tab (Dec 1 2026, controls/tab-place.js)
  }
  function _ideaRecallProject(){
    return T2TTabPlace.read(_ideaLastProjectKey)||null;
  }

  // Fire-and-forget — every entry point into 1010 (FOCUS, the PROJECT
  // switcher, DETAILS' Move panel, the desk resume path above) funnels
  // through _ideaOpenBoard, so persisting here covers all of them, on
  // top of the Storyboard's own drill/climb persistence in
  // idea-storyboard-9710.js. Larry, August 1 2026: "Leave everything
  // where it was put."
  async function _ideaPersistLastTopic(topicId){
    try{
      if(!topicId || !T2TData || !T2TData.setLastInputTopic || !T2TData.ancestorChain) return;
      var chain=await T2TData.ancestorChain(topicId);
      if(chain && chain.length){ T2TData.setLastInputTopic(chain[0].id, topicId); _ideaRememberProject(chain[0].id); }
    }catch(e){ console.warn('Idea Board persist-last-topic failed:', e); }
  }

  // push -- optional, defaults to true (normal nav() behavior, pushing
  // the current screen onto the back-stack). Aug 3 2026: the sign-in/
  // reload resume path (backpack.js's resumeToLastPageOr) needs this to
  // be false the one time it calls through here, same as every other
  // screen it resumes -- otherwise 's-signin' (still `cur` at that exact
  // moment) gets pushed onto the stack, and closing the Storyboard would
  // wrongly go back to the sign-in screen instead of wherever it should
  // (the exact Aug 1 2026 bug this file's push:false convention already
  // exists to prevent, just never plumbed through this particular path).
  function _ideaOpenBoard(boardId, push){
    // Oct 6 2026: only library-readonly.js's own open() may leave the board read-only; every other way in is editable.
    T2TShared.libraryRootId=(T2TShared._libraryNext===boardId)?boardId:null; T2TShared._libraryNext=null;
    T2TShared.currentTopicId=boardId; T2TShared.filter=boardId;
    _ideaPersistLastTopic(boardId);
    // Oct 7 2026: named groups on the Sea of Ideas become real headers the
    // moment Blue Sky opens (sea-cluster-groups.js). Only gate the navigation
    // when this topic actually has groups waiting, so every other entry stays instant.
    // Oct 21 2026: always run it -- loose Sea ideas go to the Parking Lot on VISION.
    if(window.T2TGroups){
      T2TGroups.commit(boardId).catch(function(e){ console.warn('group commit failed', e); }).then(function(){ T().nav('s-sea-of-ideas-cluster', push); });
      return;
    }
    T().nav('s-sea-of-ideas-cluster', push);
  }

  // Larry, August 1 2026: "There is no ISB project, no ISB parent and no
  // What do you want? TOPIC — this board needs to be deleted." Root
  // cause: the desk's own Idea Board tool button called T2T.nav()
  // directly with no boardId, so currentTopicId stayed null and 1010
  // rendered its blank/no-topic fallback labels (ISB / ISB / "What do
  // you want?") — which looks exactly like a real empty project even
  // though nothing like that exists in the data (confirmed). 9711
  // already resumes the traveler's last topic on plain entry (see
  // _isxInit's Resume last Input topic block) — this mirrors that same
  // logic for 1010, so the desk button lands somewhere real instead.
  async function _ideaOpenBoardResume(push){
    // Sept 4 2026 (later session), Larry: "When Idea board is clicked, we
    // need to jump to the idea board instantly with the spinning clock
    // if needed for now." Root cause of the stuck-screen bug he hit:
    // this whole function is a chain of awaited Supabase calls
    // (ensureWishTank, then getLastInputTopic) BEFORE it ever reaches
    // _ideaOpenBoard/nav() -- and nav() is the only thing that shows the
    // travel spinner. So a click sat there with literally nothing
    // visible happening (no spinner, no screen change, drawers still
    // open) for as long as that chain took -- looked exactly like a
    // dead click, and if the chain stalled, it stayed that way with no
    // feedback at all. Showing the spinner as the very first thing this
    // function does (synchronous, before any await) means every entry
    // point through here -- this desk button, the sign-in resume path,
    // any future caller -- gives instant visual feedback the moment the
    // click happens, not just once the real board is finally ready.
    // Kept as showTravelSpinner (not a full instant nav()) rather than
    // navigating to the board before its topic is resolved, since a
    // bare nav() with no boardId is the exact Aug 1 2026 bug this
    // function exists to prevent (renders the blank "What do you want?"
    // fallback instead of the traveler's real board). The spinner
    // itself already has a 5-second safety-net auto-hide (backpack.js,
    // locked July 16 2026), so even a fully stalled chain below can't
    // leave it spinning forever.
    if (window.T2T && window.T2T.showTravelSpinner) window.T2T.showTravelSpinner();
    // Deep-link override, Aug 11 2026 -- a Briefing Card's "Open on Idea
    // Storyboard" button (new-tab version) sets this before opening the
    // tab; if present, it wins over the normal last-topic resume below.
    // This is the one guaranteed entry point for landing on 1010
    // whenever bp_target routes here (see navToPageNum's guard), so
    // hooking here covers both the in-app nav and the new-tab case.
    try{
      var deepLinkHeaderId=sessionStorage.getItem('fg_open_header_id');
      if(deepLinkHeaderId){
        sessionStorage.removeItem('fg_open_header_id');
        _ideaOpenBoard(deepLinkHeaderId, push);
        return;
      }
    }catch(e){ console.warn('Idea Board deep-link check failed:', e); }
    var wt=await T2TData.ensureWishTank();
    if(!wt || !wt.id){
      await new Promise(function(r){ setTimeout(r,400); });
      wt=await T2TData.ensureWishTank();
    }
    if(!wt || !wt.id){
      console.error('Idea Board: Wish Tank unavailable, opening blank');
      T2TShared.currentTopicId=null; T2TShared.filter=null;
      T().nav('s-sea-of-ideas-cluster', push);
      return;
    }
    // Ask whichever project was actually last active, not Wish Tank
    // specifically -- falls back to Wish Tank only if nothing's been
    // remembered yet (a brand-new traveler, or a cleared browser).
    var projectId=_ideaRecallProject()||wt.id;
    var targetId=projectId;
    try{
      if(T2TData.getLastInputTopic){
        var lastId=await T2TData.getLastInputTopic(projectId);
        if(lastId) targetId=lastId;
      }
    }catch(e){ console.warn('Idea Board resume-last-topic failed:', e); }
    _ideaOpenBoard(targetId, push);
  }

  // Reciprocal of _isxOpenStoryboardView (9711 → 9710). Carries the current
  // TOPIC over into Session View by seeding T2TShared.isxPath with the full ancestor
  // chain (same helper the isx side already uses to resume a specific
  // board), so the traveler lands on the same Topic instead of back at the
  // Wish Tank apex. Locked July 16, 2026.
  async function _sboardOpenIdeaSession(opts){
    if(window.T2TWish) T2TWish.set(!!(opts && opts.wish));   // SEA OF IDEAS or WISH TANK
    var topicId=T2TShared.currentTopicId;
    if(!topicId){ T2TShared.isxPath=null; T().nav('s-idea-session'); return; }
    try{
      var chain=(window.T2TData && window.T2TData.ancestorChain) ? await window.T2TData.ancestorChain(topicId) : null;
      if(chain && chain.length){ T2TShared.isxPath=chain; }
      else {
        var row=T2TStoryboard.getRow(topicId);
        T2TShared.isxPath=[{id:topicId, text:row?(IDBand.rowName(row)||'(untitled)'):'(untitled)'}];
      }
    }catch(e){
      var row2=T2TStoryboard.getRow(topicId);
      T2TShared.isxPath=[{id:topicId, text:row2?(IDBand.rowName(row2)||'(untitled)'):'(untitled)'}];
    }
    T2TShared.isxHeaderId=null; T2TShared.isxHeaderLabel='New';
    T().nav('s-idea-session');
  }

  function _ideaOpenRoot(){
    T2TShared.currentTopicId=null; T2TShared.filter=null;
    T().nav('s-sea-of-ideas-cluster');
  }

  // Shrinks any pasted/uploaded image down to a sane max dimension and
  // re-encodes as JPEG before it ever touches Storage. Clipboard pastes in
  // particular tend to be uncompressed PNGs (multi-MB for a single
  // screenshot), and none of our tiles ever show more than a few hundred
  // px across, so there's no reason to store full-resolution originals.
  // Oct 5 2026 -- re-encodes as WebP (about 25% smaller than JPEG at the
  // same visual quality), falling back to JPEG on the rare browser whose
  // canvas can't encode WebP (it silently hands back a PNG instead, so the
  // blob's own type is the test). Same function now also makes thumbnails:
  // pass a small maxDim (see _makeThumbFile).
  function _compressImageFile(file, maxDim, quality, forceType){
    maxDim=maxDim||1600; quality=quality||0.8;
    return new Promise(function(resolve){
      try{
        var url=URL.createObjectURL(file);
        var img=new Image();
        img.onload=function(){
          try{
            var w=img.naturalWidth, h=img.naturalHeight;
            if(w<=0||h<=0){ URL.revokeObjectURL(url); resolve(file); return; }
            var scale=Math.min(1, maxDim/Math.max(w,h));
            var cw=Math.max(1,Math.round(w*scale)), ch=Math.max(1,Math.round(h*scale));
            var canvas=document.createElement('canvas');
            canvas.width=cw; canvas.height=ch;
            var ctx=canvas.getContext('2d');
            ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,cw,ch); // flattens transparency
            ctx.drawImage(img,0,0,cw,ch);
            var finish=function(blob, type, ext){
              URL.revokeObjectURL(url);
              if(!blob){ resolve(file); return; }
              // Only use the compressed version if it's actually smaller
              // (thumbnails always use it -- they are a different size).
              if(!forceType && blob.size>=file.size && scale===1){ resolve(file); return; }
              var newName=(file.name||'image').replace(/\.[^.]+$/,'')+ext;
              resolve(new File([blob], newName, {type:type}));
            };
            canvas.toBlob(function(blob){
              if(blob && blob.type==='image/webp'){ finish(blob,'image/webp','.webp'); return; }
              canvas.toBlob(function(jb){ finish(jb,'image/jpeg','.jpg'); }, 'image/jpeg', 0.82);
            }, 'image/webp', quality);
          }catch(e){ URL.revokeObjectURL(url); resolve(file); }
        };
        img.onerror=function(){ URL.revokeObjectURL(url); resolve(file); };
        img.src=url;
      }catch(e){ resolve(file); }
    });
  }

  // ── Two-size image storage, Oct 5 2026 ──────────────────────────────
  // Every board image is stored twice: the full picture (<= 1600px) and a
  // ~400px thumbnail next to it, named <same>_t.webp. No database column
  // needed: the thumbnail's address is DERIVED from the full one. Boards
  // and tiles load only the thumbnail; the full picture loads only when a
  // card is opened. Older JPG/PNG images have no thumbnail and just keep
  // loading as before.
  function _thumbUrl(url){
    return (url && /\.webp(\?.*)?$/i.test(url) && url.indexOf('/sea-of-ideas/')>-1) ? url.replace(/\.webp(\?.*)?$/i,'_t.webp$1') : url;
  }

  // Sets an <img> to the thumbnail (lazy, async-decoded); if the thumbnail
  // doesn't exist (older image) it quietly falls back to the full picture.
  function _setThumbSrc(img, url){
    var t=_thumbUrl(url);
    img.loading='lazy'; img.decoding='async';
    if(t!==url){ img.onerror=function(){ img.onerror=null; img.src=url; }; }
    img.src=t;
  }

  // Compresses + uploads full and thumbnail; returns the FULL public URL.
  // path = '<userId>/<name>' without extension; both files get a year-long
  // cache header (names are unique per upload, so they never go stale).
  async function _uploadImageWithThumb(sb, userId, file, label){
    var full=await _compressImageFile(file, 1600, 0.8);
    var base=userId+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,6)+'-'+String(label||file.name||'image').replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,60);
    var ext=(full.type==='image/webp')?'.webp':(full.type==='image/jpeg'?'.jpg':(/\.([a-z0-9]+)$/i.exec(full.name||'')||[0,'png'])[1].replace(/^/,'.'));
    var opts={cacheControl:'31536000', upsert:false};
    var up=await sb.storage.from('sea-of-ideas').upload(base+ext, full, opts);
    if(up.error) throw up.error;
    if(ext==='.webp'){
      var thumb=await _compressImageFile(file, 400, 0.72, true);
      if(thumb && thumb.type==='image/webp'){
        var tu=await sb.storage.from('sea-of-ideas').upload(base+'_t.webp', thumb, opts);
        if(tu.error) console.warn('Thumbnail upload failed (full image kept):', tu.error.message);
      }
    }
    var pub=sb.storage.from('sea-of-ideas').getPublicUrl(base+ext);
    return pub.data && pub.data.publicUrl;
  }

  // Legacy 9210-9214 idea-capture family (_ideaSaveImageFile,
  // _ideaSaveCard, renderIdeaCapture/Theme/Paste/Link/Custom,
  // _ideaSaveLinkCard, wireIdeaCaptureFamily) removed July 18, 2026 —
  // Larry hit the old 9210 screen live via a stale fallback path and
  // asked for it gone outright, not just made unreachable. The current
  // capture flow (1170 Idea / 9713 Image / 9714 Link / 9715 Rules) is
  // window.IdeaCapture in idea-capture.js and never depended on any of
  // this — confirmed no other file called any of the removed names.

  window.T2TMedia = {
    parseText: _linkParseText,
    ensureWishTank: _ideaEnsureWishTank,
    openBoard: _ideaOpenBoard,
    openBoardResume: _ideaOpenBoardResume,
    rememberProject: _ideaRememberProject,
    // Sept 4 2026 -- exposed so the STORYBOARDS tray's Plan and Cast
    // buttons (drawer-system.js) can resolve "whichever project this
    // traveler had open last" the same way the Idea button's own
    // resume already does, without duplicating the device-local
    // "last active project" lookup.
    recallProject: _ideaRecallProject,
    openIdeaSession: _sboardOpenIdeaSession,
    resolveOEmbed: _linkResolveOEmbed,
    getDefaultHeaderId: _ideaGetDefaultHeaderId,
    compressImageFile: _compressImageFile,
    thumbUrl: _thumbUrl,
    setThumbSrc: _setThumbSrc,
    uploadImageWithThumb: _uploadImageWithThumb
  };

/* ============================================================
   T2TLogo — shared Logo/artwork controller, Aug 30 2026.

   Built first for the Briefing Board (Aug 28 2026: upload -> crop ->
   resize-handle -> drag -> hover-peek), then the Idea Storyboard grew
   its own separate but nearly-identical copy of the same feature
   (Aug 26-29 2026). Larry, Aug 30: "Delete all logo code on other
   boards but leave BB logo code. Add BB logo code to all other
   boards" -- rather than two parallel implementations that have to be
   fixed twice every time (exactly the kind of duplication that slows
   future changes down and makes it easy to fix one and forget the
   other), this is the one shared version both boards now call into.
   Lives here, in the file that loads before every other Field Guide
   screen (see this file's own header comment), for the same reason
   window.T2TShared/T2TMedia do -- both consumers (briefing-board.js,
   idea-storyboard-9710.js) need it defined before they wire their own
   headers.

   What's shared (identical everywhere): upload pipeline, the free-crop
   tool's drag/resize-corner math, the resize-handle's hover-to-reveal
   and drag-to-scale, the logo image's own drag-to-move, and the LOGO
   eyebrow label that lives on the logo itself (travels with drag/
   resize automatically, since it's a child of the same frame) and
   peeks out on hover instead of staying permanently covered.

   What stays per-board (passed in via the `cfg` object each board
   builds for itself): which table/row the logo fields live on and how
   to read/save it (BB: one row per Briefing Board on `briefing_boards`;
   Idea/Plan: the project's own root row on `ideas`, shared by both --
   "one logo per project, not per board"), the DOM element ids for that
   board's own markup, min/max resize size (BB 20-90, Idea/Plan
   28-140), the crop overlay's own visual chrome (BB's light-themed
   bb-logo-crop-overlay shell vs Idea/Plan's shared dark-themed
   sb-detail-overlay), and -- Idea/Plan only -- a `positionAnchor` hook
   that re-measures Logo's gap off Parent every render (see
   _sboardPositionLogoNearTopic in idea-storyboard-9710.js); the
   Briefing Board's own anchor is already fixed in the header's normal
   flex layout and needs no such hook.

   Model note: drag and resize both act ONLY on the slot element's own
   CSS transform/width/height -- never on the anchor/wrap that holds
   the slot's base position. That base position is set once per render
   (statically for BB, by positionAnchor for Idea/Plan) and the saved
   logo_dx/logo_dy offset rides on top of it purely as a transform, the
   same way on both boards. This is what let Idea/Plan's own drag
   handler drop its old "force a fresh reposition right before
   measuring the drag's start point" workaround (Aug 29 2026 bugfix,
   idea-storyboard-9710.js) -- the whole class of staleness bug that
   fix was patching can't happen once the offset is a transform layered
   on top of a base position, instead of drag math re-deriving the base
   position itself from whatever the DOM happened to already say.

   Lives in the SAME closure as the rest of this file (not a second,
   separate IIFE) specifically so its calls to T() below resolve to
   this file's own T() helper (line ~29) -- every file in this codebase
   defines its own private copy of that one-liner rather than sharing
   it, so code appended as a second IIFE has no T() in scope at all.
   (Caught live, Aug 30 2026: a second-IIFE first draft of this exact
   module threw "T is not defined" the moment wireUpload ran, which
   silently skipped every wire step after it -- resize, drag, and the
   on-logo eyebrow's hover-peek all failed to attach, on both boards.)
   ============================================================ */

  var PEEK_CLASS='t2t-logo-eyebrow-peek';

  function toast(cfg, msg){ if(cfg.showToast) cfg.showToast(msg); }

  // Sept 15 2026 -- Larry: "when a traveler moves or resizes a logo, it
  // STAYS where it is put." Resize/drag saves used to be a bare
  // try{await cfg.saveLogo(...)}catch(_e){} -- any failure (a network
  // blip, anything) was thrown away silently. The frame still LOOKED
  // right for the rest of that visit (the drag/resize already moved the
  // slot's own DOM style directly), so nothing seemed wrong until the
  // next time render() ran from a fresh row read -- cold reload, a
  // different session, even just switching board types and back -- at
  // which point it snapped to whichever position/size last actually
  // made it into the database, looking exactly like "the logo moved on
  // its own." This wraps every save with one silent retry (a single
  // dropped request shouldn't need a traveler's attention) and only
  // surfaces a toast if the second attempt also fails, so a real
  // failure is now visible in the moment it happens instead of showing
  // up as unexplained drift later.
  async function saveLogoPatch(cfg, patch){
    try{
      await cfg.saveLogo(patch);
      return true;
    }catch(e1){
      try{
        await cfg.saveLogo(patch);
        return true;
      }catch(e2){
        toast(cfg, 'Logo position didn’t save — try moving it again');
        return false;
      }
    }
  }

  // Reflects whichever row cfg.getRow() currently returns into the DOM
  // -- called after every wire-up's own header re-render, same as
  // _bbRenderLogo/the old _sboardUpdateHeaderChrome inline block used
  // to run standalone. A loaded logo hides the (+) and becomes the
  // click target for swapping it out; no logo means the (+) shows
  // instead. cfg.positionAnchor (Idea/Plan only) runs after the frame's
  // own size is set and before the drag transform is applied, since its
  // own gap-off-Parent measurement reads the slot's current rendered
  // width.
  function render(cfg){
    var slot=document.getElementById(cfg.slotId);
    var img=document.getElementById(cfg.imgId);
    var btn=document.getElementById(cfg.addBtnId);
    var handle=document.getElementById(cfg.resizeHandleId);
    var topEyebrow=cfg.eyebrowTopId ? document.getElementById(cfg.eyebrowTopId) : null;
    var onLogoEyebrow=cfg.eyebrowOnLogoId ? document.getElementById(cfg.eyebrowOnLogoId) : null;
    // Sept 19 2026, Larry (live, Master BB): "remove the LOGOs from the
    // ID BAND -- same for ALL boards, including BB." This one shared
    // controller (Aug 30 2026 note above) is exactly why one change here
    // turns the Logo feature off everywhere at once instead of needing a
    // separate deletion per board. Slot/eyebrows collapse to nothing and
    // reserve no space (display:none, not just hidden) so removing this
    // can't leave a gap in the ID Band's own layout math; wire() below is
    // likewise a no-op so there's nothing left to click, drag or upload
    // to. Left as an early return rather than deleting the rest of this
    // file's logo code, so turning it back on later (if ever asked for)
    // is a one-line revert instead of rebuilding the whole controller.
    if(slot) slot.style.display='none';
    if(img) img.style.display='none';
    if(btn) btn.style.display='none';
    if(handle) handle.style.display='none';
    if(topEyebrow) topEyebrow.style.display='none';
    if(onLogoEyebrow) onLogoEyebrow.style.display='none';
    return;
    // eslint-disable-next-line no-unreachable -- kept intact, see comment above
    if(!slot) return;
    var row=cfg.getRow();
    var url=row && row.logo_url;
    // Once a logo exists, the traveling on-logo label (see
    // t2t-logo-eyebrow-onlogo below) is the one actually next to the
    // artwork -- the original above-the-anchor label stays in the
    // layout (keeps Logo lined up with the header's other fields) but
    // goes invisible rather than showing a second, stationary "Logo"
    // that never moves. visibility, not display, so it still reserves
    // its row's height.
    if(topEyebrow) topEyebrow.style.visibility=url?'hidden':'visible';
    var w=(row && row.logo_w)||cfg.defaultSize, h=(row && row.logo_h)||cfg.defaultSize;
    slot.style.width=w+'px'; slot.style.height=h+'px';
    if(cfg.positionAnchor) cfg.positionAnchor();
    var dx=(row && row.logo_dx)||0, dy=(row && row.logo_dy)||0;
    slot.style.transform=(dx||dy)?('translate('+dx+'px,'+dy+'px)'):'';
    // Hard-reset flash fix, Sept 8 2026 -- Larry: "LOGO moves on its own
    // when changing board types. LOGO must stay where traveler put it."
    // Traced to a hard reset specifically, not a bug in the saved
    // position itself: the header markup below plants this slot at its
    // untouched, no-transform corner the instant the page's HTML goes
    // up, then this render() call -- the one that actually applies the
    // traveler's saved logo_dx/logo_dy -- only runs once the board's row
    // finishes loading from Supabase. On a normal in-app screen switch
    // that gap is one JS tick, invisible; on a hard reset (cold caches,
    // a real network round trip) it's long enough to see the logo sit at
    // its default spot and then jump to the dragged one. The slot now
    // starts hidden (see its CSS/markup) and only ever becomes visible
    // here, right after its real width/height/transform are already
    // set, so nothing is ever painted before it's in the right place.
    slot.style.visibility='visible';
    if(img){
      img.src=url||'';
      img.style.display=url?'block':'none';
      img.style.cursor=url?'pointer':'';
      img.title=url?'Click to replace the logo':'';
    }
    if(btn) btn.style.display=url?'none':'';
    // The handle never sits visible permanently once a logo exists --
    // every render resets it to hidden; hovering the slot (see
    // wireHoverPeek below) brings it back when there's actually a logo
    // to resize.
    if(handle) handle.style.display='none';
  }

  // Upload pipeline -- compress, push to the shared sea-of-ideas
  // bucket, grab the public URL, save logo_url/logo_w/logo_h onto
  // whichever row cfg.getRow()/cfg.saveLogo point at. Takes the
  // already-cropped file plus that crop's own natural pixel width/
  // height (crop and resize are separate steps) so the frame opens at
  // a sensible starting size before the resize handle takes over.
  async function uploadLogo(cfg, file, cropW, cropH){
    if(!file) return;
    var row=cfg.getRow();
    if(!row){ toast(cfg, 'Open a '+cfg.subjectLabel+' first.'); return; }
    try{
      var sb=T().sb;
      var user=(await sb.auth.getUser()).data.user;
      if(!user) throw new Error('Not signed in.');
      var toUpload=await window.T2TMedia.compressImageFile(file);
      var uploadName=toUpload.name||file.name||(cfg.uploadPrefix+'-'+Date.now()+'.png');
      var path=user.id+'/'+cfg.uploadPrefix+'-'+Date.now()+'-'+uploadName.replace(/[^a-zA-Z0-9._-]/g,'_');
      var up=await sb.storage.from('sea-of-ideas').upload(path, toUpload);
      if(up.error) throw up.error;
      var pub=sb.storage.from('sea-of-ideas').getPublicUrl(path);
      var url=pub.data && pub.data.publicUrl;
      if(!url) throw new Error('No public URL returned.');
      var longSide=cfg.defaultSize, frameW=longSide, frameH=longSide;
      if(cropW>0 && cropH>0){
        if(cropW>=cropH){ frameW=longSide; frameH=Math.max(cfg.minFrameFromCrop,Math.round(longSide*cropH/cropW)); }
        else{ frameH=longSide; frameW=Math.max(cfg.minFrameFromCrop,Math.round(longSide*cropW/cropH)); }
      }
      await cfg.saveLogo({logo_url:url, logo_w:frameW, logo_h:frameH});
      render(cfg);
    }catch(err){
      toast(cfg, 'Couldn’t save the logo: '+err.message);
    }
  }

  // Free-crop tool -- a free-aspect-ratio rectangle you can drag to
  // move and drag any corner to resize ("any shape" means any
  // rectangle, not a freehand outline). cfg.crop.mount(doClose) builds
  // that board's own themed overlay chrome (title/instructions/button
  // classes all stay board-specific) and hands back the two elements
  // this function actually needs: an empty `stage` container to size
  // and fill in once the image has loaded, and the `useBtn` that
  // commits the crop. Everything from there -- stage sizing, the crop
  // box's own move/resize-corner math, canvas crop, handing the
  // cropped file to uploadLogo -- is identical for every board.
  function openCropper(cfg, file){
    var objUrl=URL.createObjectURL(file);
    var onMove=null, onUp=null;
    function cleanupListeners(){
      if(onMove) document.removeEventListener('pointermove', onMove);
      if(onUp) document.removeEventListener('pointerup', onUp);
    }
    function doClose(){
      cleanupListeners();
      URL.revokeObjectURL(objUrl);
      cfg.crop.close();
    }
    var mounted=cfg.crop.mount(doClose);
    if(!mounted || !mounted.stage || !mounted.useBtn){ URL.revokeObjectURL(objUrl); return; }

    var img=new Image();
    img.onload=function(){
      var stage=mounted.stage;
      if(!stage){ URL.revokeObjectURL(objUrl); return; }
      var maxW=cfg.crop.stageMaxW||320, maxH=cfg.crop.stageMaxH||320;
      var scale=Math.min(maxW/img.naturalWidth, maxH/img.naturalHeight);
      if(!isFinite(scale) || scale<=0) scale=1;
      scale=Math.min(scale, 6); // don't blow up a tiny source image absurdly
      var dispW=Math.max(60, Math.round(img.naturalWidth*scale));
      var dispH=Math.max(60, Math.round(img.naturalHeight*scale));
      stage.style.width=dispW+'px';
      stage.style.height=dispH+'px';
      var handleColor=cfg.crop.handleColor||'#5b9bd5';
      var handleBorderColor=cfg.crop.handleBorderColor||'#fff';
      stage.innerHTML='<img src="'+objUrl+'" style="position:absolute;top:0;left:0;width:'+dispW+'px;height:'+dispH+'px;display:block;pointer-events:none">'
        +'<div class="t2t-lc-box" style="position:absolute;border:2px dashed #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.55);cursor:move"></div>';
      var box=stage.querySelector('.t2t-lc-box');
      ['nw','ne','sw','se'].forEach(function(corner){
        var h=document.createElement('div');
        h.className='t2t-lc-handle'; h.setAttribute('data-corner',corner);
        h.style.cssText='position:absolute;width:14px;height:14px;background:'+handleColor+';border:2px solid '+handleBorderColor+';border-radius:3px;z-index:2;touch-action:none;'
          +(corner.indexOf('n')>-1?'top:-8px;':'bottom:-8px;')
          +(corner.indexOf('w')>-1?'left:-8px;':'right:-8px;')
          +'cursor:'+(corner==='nw'||corner==='se'?'nwse-resize':'nesw-resize');
        box.appendChild(h);
      });

      var bx=Math.round(dispW*0.1), by=Math.round(dispH*0.1), bw=Math.round(dispW*0.8), bh=Math.round(dispH*0.8);
      var MIN=20;
      function clampBox(){
        if(bw<MIN) bw=MIN; if(bh<MIN) bh=MIN;
        if(bw>dispW) bw=dispW; if(bh>dispH) bh=dispH;
        if(bx<0) bx=0; if(by<0) by=0;
        if(bx+bw>dispW) bx=dispW-bw; if(by+bh>dispH) by=dispH-bh;
      }
      function paint(){ box.style.left=bx+'px'; box.style.top=by+'px'; box.style.width=bw+'px'; box.style.height=bh+'px'; }
      paint();

      var mode=null, startX=0, startY=0, ob=null;
      box.addEventListener('pointerdown', function(ev){
        if(ev.target!==box) return; // corner handles carry their own listener below
        mode='move'; startX=ev.clientX; startY=ev.clientY; ob={x:bx,y:by};
        try{ box.setPointerCapture(ev.pointerId); }catch(_e){}
      });
      Array.prototype.forEach.call(box.querySelectorAll('.t2t-lc-handle'), function(h){
        h.addEventListener('pointerdown', function(ev){
          ev.stopPropagation();
          mode='resize-'+h.getAttribute('data-corner');
          startX=ev.clientX; startY=ev.clientY; ob={x:bx,y:by,w:bw,h:bh};
          try{ h.setPointerCapture(ev.pointerId); }catch(_e){}
        });
      });
      onMove=function(ev){
        if(!mode) return;
        var dx=ev.clientX-startX, dy=ev.clientY-startY;
        if(mode==='move'){ bx=ob.x+dx; by=ob.y+dy; }
        else{
          var c=mode.slice(7);
          if(c==='se'){ bw=ob.w+dx; bh=ob.h+dy; }
          else if(c==='sw'){ bx=ob.x+dx; bw=ob.w-dx; bh=ob.h+dy; }
          else if(c==='ne'){ by=ob.y+dy; bw=ob.w+dx; bh=ob.h-dy; }
          else if(c==='nw'){ bx=ob.x+dx; by=ob.y+dy; bw=ob.w-dx; bh=ob.h-dy; }
        }
        clampBox();
        paint();
      };
      onUp=function(){ mode=null; };
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);

      mounted.useBtn.onclick=function(){
        cleanupListeners();
        var sx=Math.round(bx/scale), sy=Math.round(by/scale);
        var sw=Math.round(bw/scale), sh=Math.round(bh/scale);
        sw=Math.max(1,Math.min(sw, img.naturalWidth-sx));
        sh=Math.max(1,Math.min(sh, img.naturalHeight-sy));
        var canvas=document.createElement('canvas');
        canvas.width=sw; canvas.height=sh;
        var ctx=canvas.getContext('2d');
        ctx.drawImage(img, sx,sy,sw,sh, 0,0,sw,sh);
        canvas.toBlob(function(blob){
          URL.revokeObjectURL(objUrl);
          cfg.crop.close();
          if(!blob){ toast(cfg, 'Crop failed -- try again.'); return; }
          var croppedName=(file.name||'logo').replace(/\.[^.]+$/,'')+'-cropped.png';
          var croppedFile=new File([blob], croppedName, {type:'image/png'});
          uploadLogo(cfg, croppedFile, sw, sh);
        }, 'image/png');
      };
    };
    img.onerror=function(){
      URL.revokeObjectURL(objUrl);
      toast(cfg, 'Couldn’t open that image.');
    };
    img.src=objUrl;
  }

  // Resize handle -- hidden until the slot is hovered (see
  // wireHoverPeek), drag-to-scale locked to whatever aspect ratio the
  // frame currently has so the logo never stretches. cfg._resizeActive
  // is this cfg's own "stay visible, I'm busy" flag, checked by
  // wireHoverPeek so a mid-drag pointerleave on the slot (easy to
  // trigger, since dragging the corner naturally pulls the pointer off
  // it) doesn't hide (and thereby drop pointer capture on) the handle
  // out from under an active drag.
  function wireResizeHandle(cfg){
    var handle=document.getElementById(cfg.resizeHandleId);
    var slot=document.getElementById(cfg.slotId);
    if(!handle||!slot) return;
    var MIN=cfg.minSize, MAX=cfg.maxSize;
    var dragging=false, startX=0, startY=0, startW=0, startH=0, aspect=1;
    handle.addEventListener('pointerdown', function(ev){
      ev.preventDefault(); ev.stopPropagation();
      var rect=slot.getBoundingClientRect();
      startX=ev.clientX; startY=ev.clientY;
      startW=rect.width; startH=rect.height;
      aspect=startW/(startH||1) || 1;
      dragging=true;
      cfg._resizeActive=true;
      try{ handle.setPointerCapture(ev.pointerId); }catch(_e){}
    });
    handle.addEventListener('pointermove', function(ev){
      if(!dragging) return;
      var dx=ev.clientX-startX, dy=ev.clientY-startY;
      var newW=(Math.abs(dx)>=Math.abs(dy)) ? (startW+dx) : (startH+dy)*aspect;
      newW=Math.max(MIN, Math.min(MAX, newW));
      var newH=newW/aspect;
      slot.style.width=newW+'px';
      slot.style.height=newH+'px';
    });
    handle.addEventListener('pointerup', async function(ev){
      if(!dragging) return;
      dragging=false;
      cfg._resizeActive=false;
      try{ handle.releasePointerCapture(ev.pointerId); }catch(_e){}
      var w=Math.round(parseFloat(slot.style.width)||startW);
      var h=Math.round(parseFloat(slot.style.height)||startH);
      if(cfg.getRow()){
        await saveLogoPatch(cfg, {logo_w:w, logo_h:h});
      }
      // Larry: "remove resize tab after crop and resize edited" -- once
      // a resize drag finishes, the handle goes back to hidden-until-
      // hover instead of sitting on the corner permanently. Idea/Plan's
      // own gap-off-Parent measurement can shift once the frame's size
      // has actually changed (a wider/taller frame changes the wrap's
      // own box -- see positionAnchor's doc comment in
      // idea-storyboard-9710.js), so re-run it here; a no-op for the
      // Briefing Board, which has no positionAnchor hook.
      if(cfg.positionAnchor) cfg.positionAnchor();
      if(ev.pointerType==='touch') handle.style.display='none';
    });
  }

  // Drag-to-move -- dragging the loaded logo image slides its frame
  // via a CSS transform on the slot itself, layered on top of whatever
  // base position the anchor/wrap already has (see this file's own
  // header comment above for why that split matters). A plain click
  // (little to no pointer movement) still opens the file picker to
  // swap the image; only a real drag (more than a few pixels) counts
  // as a move. The offset is saved via cfg.saveLogo so it stays put
  // next time this board/project opens.
  function wireDrag(cfg){
    var img=document.getElementById(cfg.imgId);
    var slot=document.getElementById(cfg.slotId);
    if(!img||!slot) return;
    img.style.touchAction='none';
    var CLICK_SLOP=4;
    var dragging=false, moved=false, startX=0, startY=0, startDx=0, startDy=0;
    img.addEventListener('pointerdown', function(ev){
      if(img.style.display==='none') return; // no logo loaded -- nothing to drag
      ev.preventDefault(); ev.stopPropagation();
      var row=cfg.getRow();
      startX=ev.clientX; startY=ev.clientY;
      startDx=(row && row.logo_dx)||0; startDy=(row && row.logo_dy)||0;
      dragging=true; moved=false;
      cfg._dragActive=true;
      try{ img.setPointerCapture(ev.pointerId); }catch(_e){}
    });
    img.addEventListener('pointermove', function(ev){
      if(!dragging) return;
      var dx=ev.clientX-startX, dy=ev.clientY-startY;
      if(Math.abs(dx)>CLICK_SLOP || Math.abs(dy)>CLICK_SLOP) moved=true;
      if(moved) slot.style.transform='translate('+(startDx+dx)+'px,'+(startDy+dy)+'px)';
    });
    img.addEventListener('pointerup', async function(ev){
      if(!dragging) return;
      dragging=false;
      cfg._dragActive=false;
      try{ img.releasePointerCapture(ev.pointerId); }catch(_e){}
      if(!moved){
        // Genuine click, no drag -- open the file picker to swap the
        // logo, same behavior this always had.
        var input=document.getElementById(cfg.inputId);
        if(input) input.click();
        return;
      }
      if(!cfg.getRow()) return;
      var dx=ev.clientX-startX, dy=ev.clientY-startY;
      var newDx=Math.round(startDx+dx), newDy=Math.round(startDy+dy);
      await saveLogoPatch(cfg, {logo_dx:newDx, logo_dy:newDy});
    });
  }

  // Hover-to-reveal, Aug 30 2026 -- both the resize handle (built Aug
  // 28) and the on-logo LOGO eyebrow (built Aug 30) now toggle
  // together on the same slot hover: hidden/covered by default once a
  // logo exists, reachable the moment the pointer is actually over it.
  function wireHoverPeek(cfg){
    var slot=document.getElementById(cfg.slotId);
    var handle=document.getElementById(cfg.resizeHandleId);
    var eyebrow=cfg.eyebrowOnLogoId ? document.getElementById(cfg.eyebrowOnLogoId) : null;
    if(!slot) return;
    slot.addEventListener('pointerenter', function(){
      var row=cfg.getRow();
      if(row && row.logo_url){
        if(handle) handle.style.display='block';
        if(eyebrow) eyebrow.classList.add(PEEK_CLASS);
      }
    });
    slot.addEventListener('pointerleave', function(){
      if(cfg._resizeActive || cfg._dragActive) return;
      if(handle) handle.style.display='none';
      if(eyebrow) eyebrow.classList.remove(PEEK_CLASS);
    });
  }

  function wireUpload(cfg){
    T().wire(cfg.addBtnId, function(){ var el=document.getElementById(cfg.inputId); if(el) el.click(); });
    (function(){
      var input=document.getElementById(cfg.inputId);
      if(input) input.addEventListener('change', function(e){
        var file=e.target.files && e.target.files[0];
        e.target.value='';
        if(!file) return;
        if(!cfg.getRow()){ toast(cfg, 'Open a '+cfg.subjectLabel+' first.'); return; }
        openCropper(cfg, file);
      });
    })();
  }

  window.T2TLogo = {
    render: render,
    // Wires the (+)/image click-to-upload, drag-to-move, and the
    // resize handle once at board setup -- mirrors the old per-board
    // wireLogoUpload functions, now shared.
    // Sept 19 2026, Larry (live, Master BB): Logo removed from the ID
    // Band on every board (see render() above) -- no-op here too, since
    // render() already hides every element these would attach to.
    wire: function(cfg){}
  };

})();
