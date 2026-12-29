/* ============================================================
   idea-storyboard-plan-and-story-boards.js -- T2T Field Guide - IDEA STORYBOARD
   PLAN AND STORY BOARDS, PICKERS. Opening or creating a Plan or Story board, duplicating a project as a Plan, and the Type, Organization and Title pickers.

   Split out of idea-storyboard-navigation.js Dec 15 2026 (that file
   had reached 2,706 lines, past the Code Growth Watch line). Behavior
   is UNCHANGED -- a structural split, not a rebuild. Same global page
   scope as every other idea-storyboard-*.js file: no wrapper, no
   namespace, so every function here is reachable by its plain name.

   Sibling: idea-storyboard-navigation.js (which board is on screen:
   board kind, parent and topic dropdowns, root boards, ID BAND),
   idea-storyboard-plan-and-story-boards.js,
   idea-storyboard-project-hub-and-switcher.js.
   ============================================================ */

  // Picking PLAN, Aug 26 2026 (Larry: "duplicate a Project Idea Board, put
  // the card numbers on the front of the cards and make every card
  // without a verb pink," clarified: the PLAN board this dropdown already
  // promised, built as a one-time duplicate of the current IDEA project).
  // First pick builds it; every pick after that just reopens the same
  // Plan board -- later Idea-board edits are never pulled in automatically
  // (Larry's call), so nothing done there is ever silently overwritten.
  async function _sboardOpenOrCreatePlanBoard(){
    // Oct 12 2026 (Larry: clicked PLAN on CONCEPTS and landed on LIBRARY plan): the plan is for the TOPIC being viewed, not the project
    // ancestor _sboardCurrentProjectRow climbs to.
    var ideaRow=(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]) || _sboardCurrentProjectRow();
    if(!ideaRow){ _sboardShowToast('Open a topic first.'); return; }
    // Oct 14 2026: from a STORY board, PLAN means the Plan of the Topic the STORY board serves, never of the STORY container itself.
    var _fromStory=_sboardShareSourceFor(ideaRow);
    if(_fromStory) ideaRow=_fromStory;
    if(ideaRow.storyboard_kind==='PLAN' || _sboardPlanSourceFor(ideaRow)) return; // already there -- no-op, matches IDEA's own re-pick behavior
    var _sb=T().sb;
    try{
      var existing=await _sb.from('ideas').select('id').eq('content_type','header')
        .eq('storyboard_kind','PLAN').eq('source_project_id', ideaRow.id).limit(1);
      if(existing.error) throw existing.error;
      if(existing.data && existing.data.length){
        var freshExisting=await _sb.from('ideas').select('*').eq('id', existing.data[0].id).maybeSingle();
        if(freshExisting.error) throw freshExisting.error;
        // Sept 21 2026 fix -- Larry: "Selected Website project, then Plan
        // but topic changed to PROJECTS as did the project?? Should have
        // been Website Plan." Root cause: this row is fetched straight
        // from Supabase and was never written into _sboardAllRowsById
        // (the account-wide cache _sboardProjectRowFor/chrome-render climb
        // off), so the very next chrome refresh couldn't find it, fell
        // into the "unknown topic" branch of _sboardUpdateHeaderChrome,
        // and showed the root-level MASTER/PROJECTS labels instead of the
        // Plan board's own project. _sboardJumpToProjectKind already does
        // this caching correctly (line ~1430) -- same fix, applied here.
        if(freshExisting.data){
          _sboardAllRowsById[freshExisting.data.id]=freshExisting.data;
          _sboardDrillInto(freshExisting.data);
        }
        return;
      }
      // Aug 27 2026, Larry: first time building a Plan board for a project,
      // offer a choice instead of always duplicating -- Duplicate carries
      // over every Header/Subber/card from the Idea board (the original
      // Aug 26 behavior, unchanged); Start Blank makes only the root row
      // (same project identity -- color/logo/board_type/org_name/name --
      // since Design Notes already treats those as one-per-project, shared
      // by Idea and Plan) with no cards under it. Same "duplicates/creates
      // once, then only reopens" rule either way -- this choice only shows
      // when no Plan board exists yet for this project.
      var madeBlank=await _sboardCreateBlankPlanBoard(ideaRow);   // no chooser: a PLAN view always exists for a topic (see _sboardSwitchToRootBoardPreservingKind)
      _sboardAllRowsById[madeBlank.id]=madeBlank;
      _sboardDrillInto(madeBlank);
    }catch(err){
      _sboardShowToast('Could not open the Plan board — '+(err&&err.message?err.message:'try again'));
    }
  }

  // STORY board, Oct 14 2026 (Larry: "build a draft of the STORY board so that we do not need the coming soon message any more").
  // Picking STORY opens the Topic's STORY board, the same way picking PLAN opens its Plan board: a container row (storyboard_kind 'SHARE',
  // tagged to the Topic, living under it) whose child headers are the columns. Every Topic has one. A Topic with none yet gets one made
  // silently from the generic template (story-board-template.js), Parking Lot first -- no chooser, nothing to decide. After that the board
  // is the traveler's own: the template is never applied to it again. With no argument it serves the Topic on screen (and does nothing when
  // already standing on that Topic's STORY board); goToTopic and jumpToProjectKind hand it the Topic row.
  async function _sboardOpenOrCreateStoryBoard(topicRowArg){
    var topicRow=topicRowArg || _sboardServedTopicRow();
    if(!topicRow){ _sboardShowToast('Open a topic first.'); return; }
    if(!topicRowArg){
      var curNow=(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]) || null;
      if(curNow && _sboardShareSourceFor(curNow)) return;   // already on that STORY board: same no-op as re-picking PLAN or BLUE SKY
    }
    // A Plan or STORY container is never itself the Topic: serve the Topic it points to.
    var src=_sboardPlanSourceFor(topicRow) || _sboardShareSourceFor(topicRow);
    if(src){
      // Dec 16 2026 (stars on PLAN steps): standing on a starred step, STORY is that step's own story, not the whole Topic's.
      var _step=!topicRowArg && _sboardPlanHeaderInView(), _twin=_step ? _sboardFindBlueSkyHeaderFor(_step, src) : null;
      topicRow=_twin || src;
    }
    var _sb=T().sb;
    try{
      // Dec 28 2026: one story per board. One story opens straight away; two or more open the hub (story-hub.js).
      var existing=await _sb.from('ideas').select('*').eq('content_type','header')
        .eq('storyboard_kind','SHARE').eq('source_project_id', topicRow.id).order('created_at');
      if(existing.error) throw existing.error;
      if(existing.data && existing.data.length){
        if(existing.data.length>1){ FGStoryHub.open(topicRow.id); return; }
        await FGStoryHub.openStory(existing.data[0]);
        return;
      }
      var made=await _sboardCreateStoryBoard(topicRow);
      _sboardAllRowsById[made.id]=made;
      _sboardDrillInto(made);
    }catch(err){
      _sboardShowToast('Could not open the STORY board — '+(err&&err.message?err.message:'try again'));
    }
  }

  // Makes a Topic's STORY board: the container row, then the Parking Lot and the template headers in one insert, then the template cards in
  // one insert -- three round trips however long the template grows. Same identity carried from the Topic as a blank Plan board (name,
  // color, board type, org, logo). track_on_briefing_board stays false on every row: a header with it on would spawn a Briefing Board card.
  async function _sboardCreateStoryBoard(topicRow){
    var _sb=T().sb;
    var authRes=await _sb.auth.getUser();
    var user=authRes && authRes.data && authRes.data.user;
    if(!user) throw new Error('not signed in');
    var now=new Date().toISOString();
    var rootIns=await _sb.from('ideas').insert(T2TPlan.containerFields(topicRow,'SHARE',user.id,now)).select().single();   // Nov 10 2026: shared builder, SUBJECT travels too
    if(rootIns.error) throw rootIns.error;
    var root=rootIns.data;

    var tpl=window.T2TStoryTemplate || {headers:[]};
    var headerColor=tpl.headerColor || T().getDefaultHeaderColor();
    var headerRows=[{ user_id:user.id, content_type:'header', subject:'Parking Lot', text_content:'', cluster_id:root.id, sort_order:0,
                      color:T().getDefaultHeaderColor(), track_on_briefing_board:false, created_at:now }];
    var cardRows=[];
    tpl.headers.forEach(function(h,i){
      headerRows.push({ user_id:user.id, content_type:'header', subject:h.name, text_content:'', cluster_id:root.id, sort_order:i+1,
                        color:headerColor, track_on_briefing_board:false, created_at:now });
      (h.cards||[]).forEach(function(txt,j){
        cardRows.push({ _headerIndex:headerRows.length-1, user_id:user.id, content_type:'text', text_content:txt, sort_order:j,
                        track_on_briefing_board:false, created_at:now });
      });
    });
    var hdrIns=await _sb.from('ideas').insert(headerRows).select('id,sort_order');
    if(hdrIns.error) throw hdrIns.error;
    var idBySort={}; (hdrIns.data||[]).forEach(function(r){ idBySort[r.sort_order]=r.id; });
    var cards=cardRows.map(function(c){
      var parentId=idBySort[headerRows[c._headerIndex].sort_order];
      return { user_id:c.user_id, content_type:c.content_type, text_content:c.text_content, cluster_id:parentId,
               sort_order:c.sort_order, track_on_briefing_board:false, created_at:c.created_at };
    });
    if(cards.length){
      var cardIns=await _sb.from('ideas').insert(cards);
      if(cardIns.error) throw cardIns.error;
    }
    // Headers that sit inside a template header (Audience holds Demographics, Attitude, Persona), numbered after its own cards.
    for(var i=0;i<tpl.headers.length;i++){
      var top=tpl.headers[i];
      for(var k=0;k<(top.headers||[]).length;k++){
        var inner=top.headers[k];
        var made=await _sb.from('ideas').insert({ user_id:user.id, content_type:'header', subject:inner.name, text_content:'', cluster_id:idBySort[i+1],
          sort_order:(top.cards||[]).length+k, color:headerColor, track_on_briefing_board:false, created_at:now }).select('id').single();
        if(made.error) throw made.error;
        if(!(inner.cards||[]).length) continue;
        var innerIns=await _sb.from('ideas').insert(inner.cards.map(function(txt,j){
          return { user_id:user.id, content_type:'text', text_content:txt, cluster_id:made.data.id, sort_order:j, track_on_briefing_board:false, created_at:now };
        }));
        if(innerIns.error) throw innerIns.error;
      }
    }
    return root;
  }

  // Reusable first-time "how do you want to start this board" chooser.
  // Built for PLAN today; any future board type (e.g. an untimed
  // Path/Roadmap kind, if that gets built) can call this the same way --
  // just pass its own kindLabel/duplicateFn/blankFn.
  function _sboardOpenPlanStartChoice(ideaRow){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:6px">Start this Plan board</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;margin-bottom:10px">Copy everything over from the Idea board to build on, or start from a clean slate.</div>'
      +'<div style="display:flex;flex-direction:column;gap:6px">'
      +'<button class="sc-ov-btn save" id="sb-plan-start-copy" style="width:100%">Duplicate from Idea board</button>'
      +'<button class="sc-ov-btn" id="sb-plan-start-blank" style="width:100%">Start Blank</button>'
      +'<button class="sc-ov-btn" id="sb-plan-start-cancel" style="width:100%">Cancel</button>'
      +'</div></div>';
    ov.classList.add('active');
    T().wire('sb-plan-start-cancel', closeSbDetail);
    T().wire('sb-plan-start-copy', async function(){
      closeSbDetail();
      _sboardShowToast('Building your Plan board…');
      try{
        var newRoot=await _sboardDuplicateProjectAsPlan(ideaRow);
        // Sept 21 2026 fix -- see the matching comment in
        // _sboardOpenOrCreatePlanBoard above: a brand-new row has to be
        // cached before drilling into it, or the chrome can't find it and
        // falls back to the root-level MASTER/PROJECTS labels.
        _sboardAllRowsById[newRoot.id]=newRoot;
        _sboardDrillInto(newRoot);
      }catch(err){
        _sboardShowToast('Could not open the Plan board — '+(err&&err.message?err.message:'try again'));
      }
    });
    T().wire('sb-plan-start-blank', async function(){
      closeSbDetail();
      _sboardShowToast('Building your Plan board…');
      try{
        var newRoot=await _sboardCreateBlankPlanBoard(ideaRow);
        _sboardAllRowsById[newRoot.id]=newRoot;
        _sboardDrillInto(newRoot);
      }catch(err){
        _sboardShowToast('Could not open the Plan board — '+(err&&err.message?err.message:'try again'));
      }
    });
  }

  // Blank-start counterpart to _sboardDuplicateProjectAsPlan below: same
  // root row (same project identity), but no child Headers/Subbers/cards
  // copied over -- an empty Plan board ready to build from scratch.
  async function _sboardCreateBlankPlanBoard(ideaRoot){
    var _sb=T().sb;
    var authRes=await _sb.auth.getUser();
    var user=authRes && authRes.data && authRes.data.user;
    if(!user) throw new Error('not signed in');
    // Nov 10 2026: built by the one shared T2TPlan.containerFields so the SUBJECT travels with the Topic's contents.
    var rootIns=await _sb.from('ideas').insert(T2TPlan.containerFields(ideaRoot,'PLAN',user.id)).select().single();
    if(rootIns.error) throw rootIns.error;
    return rootIns.data;
  }

  // Oct 15 2026: the plan header (a direct child of the plan container) the traveler is standing in or under; null when viewing the whole plan board.
  function _sboardPlanHeaderInView(){
    var node=T2TShared.currentTopicId ? _sboardAllRowsById[T2TShared.currentTopicId] : null, guard=0;
    while(node && guard<50){
      guard++;
      var parent=node.cluster_id ? _sboardAllRowsById[node.cluster_id] : null;
      if(!parent) return null;
      var grand=parent.cluster_id ? _sboardAllRowsById[parent.cluster_id] : null;
      if(parent.storyboard_kind==='PLAN' && !(grand && grand.storyboard_kind==='PLAN')) return node;   // parent is the plan container
      node=parent;
    }
    return null;
  }
  function _sboardBlueSkyNameKey(t){ return String(t||'').replace(/[:?\s]+$/,'').trim().toUpperCase(); }
  // The VISION header under topicRow that pairs with this plan header (same name, or one name starts with the other), or null.
  function _sboardFindBlueSkyHeaderFor(planHeader, topicRow){
    var key=_sboardBlueSkyNameKey(IDBand.rowName(planHeader));
    if(!key || !topicRow) return null;
    var kids=_sboardBlueSkyKids(topicRow), i, k2;
    for(i=0;i<kids.length;i++) if(_sboardBlueSkyNameKey(IDBand.rowName(kids[i]))===key) return kids[i];
    for(i=0;i<kids.length;i++){
      k2=_sboardBlueSkyNameKey(IDBand.rowName(kids[i]));
      if(k2.length>=6 && key.length>=6 && (k2.indexOf(key)===0 || key.indexOf(k2)===0)) return kids[i];
    }
    return null;
  }
  function _sboardBlueSkyKids(topicRow){
    return Object.keys(_sboardAllRowsById).map(function(id){ return _sboardAllRowsById[id]; }).filter(function(r){
      return r && r.cluster_id===topicRow.id && r.content_type==='header' && r.storyboard_kind!=='PLAN' && r.storyboard_kind!=='SHARE' && r.storyboard_kind!=='SEA';
    });
  }
  // The Blue Sky header under topicRow that matches this plan header (same name, or one name starts with the other); creates it when missing
  // (red = "Blue Sky header not yet built", Larry Oct 14 2026) so every plan has one.
  async function _sboardEnsureBlueSkyHeaderFor(planHeader, topicRow){
    if(!planHeader || !topicRow) return null;
    if(!_sboardBlueSkyNameKey(IDBand.rowName(planHeader))) return null;
    var found=_sboardFindBlueSkyHeaderFor(planHeader, topicRow), kids=_sboardBlueSkyKids(topicRow);
    if(found) return found;
    var _sb=T().sb;
    var authRes=await _sb.auth.getUser();
    var user=authRes && authRes.data && authRes.data.user;
    if(!user) return null;
    var maxSort=0; kids.forEach(function(r){ if((r.sort_order||0)>maxSort) maxSort=r.sort_order||0; });
    var ins=await _sb.from('ideas').insert({user_id:user.id, content_type:'header', subject:IDBand.rowName(planHeader), text_content:'', cluster_id:topicRow.id,
      sort_order:maxSort+1, color:'#ff6b6b', created_at:new Date().toISOString()}).select().single();
    if(ins.error || !ins.data) return null;
    _sboardAllRowsById[ins.data.id]=ins.data;
    return ins.data;
  }

  // Picking IDEA while standing on a PLAN board jumps back to the IDEA
  // project it was duplicated from (the only way back in, since PLAN
  // boards are deliberately left out of the PROJECT switcher -- see
  // topLevelBoards() in header-data.js). A no-op anywhere else, matching
  // IDEA's original "needs no action when re-picked" behavior.
  async function _sboardReturnToIdeaBoard(){
    var row=_sboardCurrentProjectRow();
    if(!row || (row.storyboard_kind!=='PLAN' && row.storyboard_kind!=='SHARE') || !row.source_project_id) return;   // a STORY board returns to its Topic's Blue Sky board the same way (Oct 14 2026)
    // Oct 15 2026 (Larry: moving from a Plan board to BLUE SKY landed on the MASTER Blue Sky board): a plan header such as INVITATIONS sits
    // inside the MASTER plan container but is tagged to its own Topic. The container's own tag (MASTER) is the wrong target; the Topic the
    // band is showing (the nearest tag, via _sboardServedTopicRow) is the right one. Fall back to the container's tag only when nothing nearer exists.
    var _served=_sboardServedTopicRow();
    var targetId=(_served && _served.storyboard_kind!=='PLAN' && _served.storyboard_kind!=='SHARE') ? _served.id : row.source_project_id;
    // Oct 15 2026 (Larry: "IMAGE and VIDEO STORAGE PLAN changed to MASTER BLUE SKY ... but there is one in RED"; "If there is no BLUE SKY topic
    // for a given topic, make one"): a plan header has its own Blue Sky header (red = not yet built) under the Topic it serves. Land on THAT
    // header's board, and create it when the Topic has none.
    var _ph=_sboardPlanHeaderInView();
    if(_ph && _sboardAllRowsById[targetId]){
      try{
        var _bs=await _sboardEnsureBlueSkyHeaderFor(_ph, _sboardAllRowsById[targetId]);
        if(_bs){ _sboardDrillInto(_bs); return; }
      }catch(err){ /* fall through to the Topic's own board */ }
    }
    var cached=_sboardAllRowsById[targetId];
    if(cached){ _sboardDrillInto(cached); return; }
    try{
      var _sb=T().sb;
      var fresh=await _sb.from('ideas').select('*').eq('id', targetId).maybeSingle();
      if(fresh.data) _sboardDrillInto(fresh.data);
      else _sboardShowToast('Could not find the original Idea board.');
    }catch(err){ _sboardShowToast('Could not find the original Idea board.'); }
  }

  // Cross-file jump, Aug 30 2026 -- bridged as window.T2TStoryboard.
  // jumpToProjectKind so briefing-board.js's own top-center board-kind
  // dropdown can land on a specific project's Idea or Plan board from a
  // completely different screen. Does its own fetch-then-navigate
  // instead of trusting the caller to already have the row or to have
  // switched screens first: fetches the one project row fresh (it's a
  // project root, so _sboardProjectRowFor below resolves to itself with
  // no ancestor climb -- no need to wait on the full account-wide cache
  // _sboardCurrentProjectRow() usually depends on), switches to the
  // Storyboard screen, then either drills straight in (IDEA), hands off
  // to the existing Plan-board opener (PLAN) -- same "duplicate or
  // start blank" first-time choice that opener already gives when
  // there's no Plan board yet -- or opens the project's Cast (team
  // roster) popup on top of it (CAST, added Sept 4 2026 for the
  // STORYBOARDS tray's own Cast button -- same popup every card's
  // 👥 icon already opens, just aimed at the project root itself
  // instead of one particular card). Returns true/false so the caller
  // can toast on failure; never throws.
  async function _sboardJumpToProjectKind(projectId, kind){
    if(!projectId) return false;
    // Sept 4 2026 (later session), Larry: "going to the Idea Board, all
    // boards is critical!" -- same instant-feedback fix as
    // _ideaOpenBoardResume (idea-media-shared.js): this function fetches
    // the project row over the network BEFORE it ever calls nav(), so a
    // click on Plan or Cast (STORYBOARDS tray) sat there with nothing
    // visible happening for however long that fetch took, same silent-
    // stall risk Larry hit on Idea. Spinner now shows the instant the
    // click happens, not just once the fetch resolves.
    if (window.T2T && window.T2T.showTravelSpinner) window.T2T.showTravelSpinner();
    var _sb=T().sb;
    try{
      var res=await _sb.from('ideas').select('*').eq('id', projectId).maybeSingle();
      if(res.error || !res.data) return false;
      var row=res.data;
      if(window.T2T && window.T2T.nav) window.T2T.nav('s-sea-of-ideas-cluster');
      _sboardAllRowsById[row.id]=row;
      // Oct 21 2026: opening a plain VISION board must not inherit the PLAN or STORY look of whatever board was open before it
      // (HUB: STORY, then HOME, then "What is T2T?" came up as a STORY board). The flags are set again by the render for PLAN/STORY.
      if(kind==='IDEA'){ _sboardIsPlanBoard=false; _sboardIsShareBoard=false; }
      _sboardDrillInto(row);
      if(kind==='IDEA' && typeof _sboardSyncBoardKindChrome==='function') _sboardSyncBoardKindChrome();
      if(kind==='CAST') await openCallSheet(row, null, 'idea', null, null, null);
      if(kind==='PLAN') await _sboardOpenOrCreatePlanBoard();
      if(kind==='SHARE') await _sboardOpenOrCreateStoryBoard(row);   // the STORY board of the project row just opened (Oct 14 2026)
      return true;
    }catch(err){ return false; }
  }

  // Full recursive copy of an IDEA project into a brand-new PLAN project:
  // every Header/Subber/idea card, in the same shape, under fresh ids.
  // Runs off _sboardAllRowsById (already holds every row this traveler can
  // see, account-wide -- see the paged fetch above), so no extra network
  // round-trip is needed just to find what's in this project.
  //
  // Deliberate choices, all Aug 26 2026:
  // - track_on_briefing_board is force-cleared on every duplicated row.
  //   The DB's own ideas_sync_header_task_card trigger auto-creates a real
  //   Briefing Board + cards for any top-row Header with that flag set --
  //   duplicating a project with it left on would silently spawn a second,
  //   shadow Briefing Board the moment this insert lands. The Plan
  //   Storyboard is its own thing; it doesn't feed that system.
  // - heart_count resets to 0 -- hearts are an ideation-favoriting signal,
  //   not meaningful groundwork for a plan.
  // - assigned_user_id, color, locked, and text all carry over as-is.
  // - a card's color is overridden to PLAN_NO_VERB_COLOR only when
  //   _planCardHasVerb() finds nothing verb-like in its text (headers are
  //   never checked -- "Purpose"/"MEDIA" aren't task phrasing).
  // - key_slot_1/2/3 are remapped to their new-id counterpart when the
  //   card they point at was also duplicated (a second pass, once every
  //   id in the project has one), otherwise dropped -- a slot pointing
  //   outside this project has nothing sensible to remap to.
  // - collaborators (storyboard_members) are NOT copied -- the Plan board
  //   starts owned solely by whoever duplicated it; Larry can add people
  //   back via the same Manage Access flow as any other project.
  async function _sboardDuplicateProjectAsPlan(ideaRoot){
    var _sb=T().sb;
    var authRes=await _sb.auth.getUser();
    var user=authRes && authRes.data && authRes.data.user;
    if(!user) throw new Error('not signed in');

    var childrenByParent={};
    Object.keys(_sboardAllRowsById).forEach(function(id){
      var r=_sboardAllRowsById[id];
      if(r && r.cluster_id){ (childrenByParent[r.cluster_id]=childrenByParent[r.cluster_id]||[]).push(r); }
    });
    function bySortOrder(a,b){ return (a.sort_order||0)-(b.sort_order||0); }

    // Logo/artwork (Aug 26-27 2026) and now the SUBJECT (Nov 10 2026) are carried over once at duplicate time -- a brand-new Plan board opens
    // already showing its Topic's name and logo. One-time copy only ("duplicates once, never resyncs"). Built by T2TPlan.containerFields.
    var rootIns=await _sb.from('ideas').insert(T2TPlan.containerFields(ideaRoot,'PLAN',user.id)).select().single();
    if(rootIns.error) throw rootIns.error;
    var newRoot=rootIns.data;

    var idMap={}; idMap[ideaRoot.id]=newRoot.id;
    var oldRowById={}; oldRowById[ideaRoot.id]=ideaRoot;

    var frontier=[ideaRoot.id], guard=0;
    while(frontier.length && guard<40){
      guard++;
      var nextFrontier=[];
      for(var f=0; f<frontier.length; f++){
        var oldParentId=frontier[f];
        var kids=(childrenByParent[oldParentId]||[]).slice().sort(bySortOrder);
        for(var i=0;i<kids.length;i++){
          var k=kids[i];
          var hasVerb = k.content_type==='header' ? true : _planCardHasVerb(k.text_content);
          var kIns=await _sb.from('ideas').insert({
            user_id:user.id,
            content_type:k.content_type,
            image_url:k.image_url||null,
            text_content:k.text_content||null,
            cluster_id:idMap[oldParentId],
            notes:k.notes||null,
            heart_count:0,
            sort_order:k.sort_order||0,
            color: hasVerb ? (k.color||null) : PLAN_NO_VERB_COLOR,
            locked:!!k.locked,
            assigned_user_id:k.assigned_user_id||null,
            link_url:k.link_url||null,
            link_title:k.link_title||null,
            link_thumb:k.link_thumb||null,
            track_on_briefing_board:false,
            storyboard_kind:'PLAN',
            created_at:new Date().toISOString()
          }).select().single();
          if(kIns.error) throw kIns.error;
          idMap[k.id]=kIns.data.id;
          oldRowById[k.id]=k;
          nextFrontier.push(k.id);
        }
      }
      frontier=nextFrontier;
    }

    // Second pass: remap key_slot_1/2/3 for every duplicated row that had
    // one, now that idMap is complete.
    var remaps=Object.keys(oldRowById).filter(function(oldId){
      var r=oldRowById[oldId];
      return r.key_slot_1||r.key_slot_2||r.key_slot_3;
    });
    for(var m=0;m<remaps.length;m++){
      var oldId=remaps[m], oldRow=oldRowById[oldId];
      var patch={};
      if(oldRow.key_slot_1 && idMap[oldRow.key_slot_1]) patch.key_slot_1=idMap[oldRow.key_slot_1];
      if(oldRow.key_slot_2 && idMap[oldRow.key_slot_2]) patch.key_slot_2=idMap[oldRow.key_slot_2];
      if(oldRow.key_slot_3 && idMap[oldRow.key_slot_3]) patch.key_slot_3=idMap[oldRow.key_slot_3];
      if(Object.keys(patch).length){ await FGCard.change(idMap[oldId], patch); }
    }

    return newRoot;
  }

  function _sboardRenderDropdown(triggerId, menuId, options, currentValue, onSelect, onAdd, addTitle, onRemove, removeTitle){
    var trigger=document.getElementById(triggerId), menu=document.getElementById(menuId);
    if(!trigger || !menu) return;
    var current=options.filter(function(o){ return String(o.value)===String(currentValue); })[0];
    trigger.textContent = current ? current.label : (options[0] ? options[0].label : '—');
    menu.innerHTML='';
    options.forEach(function(o){
      var row=document.createElement('div');
      row.className='sc-cdrop-row'+(current && String(current.value)===String(o.value) ? ' active' : '');
      row.textContent=o.label;
      row.addEventListener('click', function(e){
        e.stopPropagation();
        menu.hidden=true;
        onSelect(o.value);
      });
      menu.appendChild(row);
    });
    var addRow=document.createElement('div');
    addRow.className='sc-cdrop-addrow';
    var addBtn=document.createElement('button');
    addBtn.type='button';
    addBtn.className='sc-dotted-add-btn';
    addBtn.title=addTitle||'Add';
    addBtn.textContent='+';
    addBtn.addEventListener('click', function(e){
      e.stopPropagation();
      menu.hidden=true;
      onAdd();
    });
    addRow.appendChild(addBtn);
    if(onRemove){
      var removeBtn=document.createElement('button');
      removeBtn.type='button';
      removeBtn.className='sc-dotted-add-btn sc-dotted-remove-btn';
      removeBtn.title=removeTitle||'Remove';
      removeBtn.textContent='\u2212';
      removeBtn.addEventListener('click', function(e){
        e.stopPropagation();
        menu.hidden=true;
        onRemove();
      });
      addRow.appendChild(removeBtn);
    }
    menu.appendChild(addRow);
    // Moved to <body> so position:fixed has nothing above it in the DOM
    // that could re-trap it in a low stacking context -- see the
    // .sc-cdrop-menu CSS note above. Idempotent: harmless if already there.
    if(menu.parentElement!==document.body) document.body.appendChild(menu);
    trigger.onclick=function(e){
      e.stopPropagation();
      var willOpen=menu.hidden;
      _sboardCloseAllDropdowns(willOpen?menuId:null);
      if(willOpen){
        var r=trigger.getBoundingClientRect();
        menu.style.left=r.left+'px';
        menu.style.top=(r.bottom+4)+'px';
        menu.style.minWidth=Math.max(120,r.width)+'px';
        menu.hidden=false;
        // Clamp to the viewport's right edge for longer Title names.
        var mr=menu.getBoundingClientRect();
        if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8,window.innerWidth-8-mr.width)+'px';
      } else {
        menu.hidden=true;
      }
    };
  }

  // ORGANIZATION, Aug 15 2026, corrected again -- mirrors the
  // Briefing Board's own fix exactly: the eyebrow WORD ITSELF is the
  // dropdown (clicking "ORGANIZATION" opens the category menu, and the
  // word then becomes whatever category was chosen -- e.g.
  // "DEPARTMENT"). The field below is a separate, plain name for that
  // category (e.g. "Accounting"), no longer combined into one button.
  // sc-type-trigger/sc-type-menu now live on the eyebrow button itself
  // (_sboardRenderTypePicker, unchanged) -- this function only handles
  // the plain Name box underneath.
  // Org Name, Aug 16 2026 -- same fix as the Briefing Board, same day:
  // Type/Title/View all open as a real dropdown, Org Name alone jumped
  // straight to a prompt(). Rebuilt on _sboardRenderDropdown like the
  // other three -- lists other names already used on roots of this
  // same Type, (+) still opens the rename prompt, (-) clears the name.
  function _sboardOrgNameOptions(boardType){
    var seen={}, opts=[];
    (_sboardMyRoots||[]).forEach(function(r){
      if((r.board_type||'personal')!==boardType) return;
      var n=(r.org_name||'').trim();
      if(!n || seen[n]) return;
      seen[n]=true; opts.push({value:n, label:n});
    });
    return opts;
  }
  function _sboardRenderOrgName(){
    var trigger=document.getElementById('sc-org-name-trigger');
    if(_sboardPendingTypeOverride){
      // Browsing an empty Type, Aug 16 2026 -- no real root exists to
      // attach a name to, so (+) has to create the first root of this
      // Type rather than just save a field on one.
      var typeVal=_sboardPendingTypeOverride;
      var opts0=_sboardOrgNameOptions(typeVal);
      _sboardRenderDropdown('sc-org-name-trigger','sc-org-name-menu', opts0, null, function(){ /* nothing to select onto yet */ }, async function(){
        var typeLabel0=_sboardTypeLabel(typeVal);
        var name0=window.prompt('Name for this '+typeLabel0+' (e.g. "Accounting" or "Denver Broncos"):', '');
        if(!name0 || !name0.trim()) return;
        var trimmed0=name0.trim();
        var newId=await _sboardCreateRootBoard(trimmed0, typeVal);
        if(newId){
          _sboardSwitchToRootBoard(newId);
          var created=(_sboardMyRoots||[]).filter(function(r){ return r.id===newId; })[0];
          if(created) await _sboardSaveOrgName(trimmed0, created);
        }
      }, 'Add a name', function(){
        // (-) while browsing an empty Type, Aug 16 2026 -- same fix as
        // the Briefing Board, same day: both (+) and (-) always show.
        // Nothing to delete yet, so this backs out of the browse.
        _sboardPendingTypeOverride=null;
        _sboardRenderTypePicker();
        _sboardRenderOrgName();
        _sboardRenderTitlePicker();
      }, 'Stop browsing this Type');
      if(trigger) trigger.textContent='Add a name';
      return;
    }
    var curRoot=_sboardCurrentRootRow();
    // Aug 30 2026 fix -- self, not the organizational parent (see
    // _sboardOrgContextRoot's own comment): an adopted child's own Org
    // Name field, not its parent's.
    var match=curRoot?_sboardSelfRoot(curRoot.id):null;
    if(!match) return;
    var current=(match.org_name||'').trim();
    var opts=_sboardOrgNameOptions(match.board_type||'personal');
    _sboardRenderDropdown('sc-org-name-trigger','sc-org-name-menu', opts, current||null, function(newName){
      _sboardSaveOrgName(newName, match);
    }, async function(){
      var typeLabel=_sboardTypeLabel(match.board_type||'personal');
      var name=window.prompt('Name for this '+typeLabel+' (e.g. "Accounting" or "Denver Broncos"):', match.org_name||'');
      if(name===null) return;
      await _sboardSaveOrgName(name, match);
      _sboardRenderOrgName();
    }, 'Add a name', current ? function(){
      _sboardSaveOrgName('', match);
    } : null, 'Remove this name');
    if(trigger && !current) trigger.textContent='Add a name';
  }
  async function _sboardSaveOrgName(value, rootOverride){
    var curRoot=_sboardCurrentRootRow();
    var match=rootOverride || (curRoot?_sboardSelfRoot(curRoot.id):null);
    if(!match) return;
    var trimmed=(value||'').trim();
    if((match.org_name||'')===trimmed) return;
    match.org_name=trimmed;
    _sboardRenderOrgName();
    var _sb=T().sb;
    try{
      var upd=await FGCard.change(match.id, {org_name:trimmed||null});
      if(upd.error) console.error('Idea Board: could not save Organization name', upd.error);
    }catch(e){ console.error('Idea Board: could not save Organization name', e); }
  }

  // Per-card/inherited Organization, Sept 26 2026 -- replaces the flat,
  // non-inheriting picker just above (_sboardRenderOrgName/
  // _sboardSaveOrgName -- already dead code today, retired from the
  // visible chrome before this, so nothing to migrate). Walks UP the
  // header tree from a given row, starting at the row itself, until it
  // finds one with adds_org checked -- that's the nearest override, Link-
  // style (every render re-walks live; nothing is copied down). Returns
  // null when nothing in the chain (up to the project root) has ever
  // checked Organization.
  function _orgResolveForRow(rowId){
    var cur=rowId, guard=0;
    while(cur && guard<60){
      guard++;
      var row=_sboardAllRowsById[cur]; if(!row) break;
      // ORGANIZATION unchecked on a card (idle- or off- word) hides its chosen organization; the choice is kept for a re-check.
      if(row.org_header_id && /,(idle|off)-org,/.test(','+(row.features||'')+',')){ cur=row.cluster_id; continue; }
      // An organization chosen from CASTING (controls/organization-selector.js): its own header says the name, tagline and logo.
      if(row.adds_org && row.org_header_id && window.FGOrganization){
        var o=FGOrganization.get(row.org_header_id);
        if(o) return {name:o.name, eyebrow:o.tagline, logoUrl:o.logo};
      }
      if(row.adds_org) return {name:row.org_name||'', eyebrow:row.org_eyebrow||'', logoUrl:row.logo_url||''};
      cur=row.cluster_id;
    }
    return null;
  }
  // Paints the TOPIC's own resolved Organization for whichever TOPIC is
  // currently on screen: org name + descriptor now live in sc-idn itself
  // (idea-storyboard-screens.js) -- #sc-idn-org (shared with the
  // traveler-identity org T2TMemberIdentity.fill sets) and
  // #sc-card-org-eyebrow, directly under it, above the traveler name.
  // #sc-card-org (top:10/left:230, its old combined spot) now holds only
  // the logo. Called after any Organization-field save on a card back
  // (idea-storyboard-card-detail.js) and, LAST, at the end of every
  // _sboardUpdateHeaderChrome refresh (idea-storyboard-header.js) --
  // last on purpose, so it has final say over #sc-idn-org: a TOPIC-level
  // org overwrites whatever the traveler-identity fill just wrote there;
  // no TOPIC-level org leaves that single line exactly as fill() set it
  // (unchanged single-org behavior -- this is what stops the org from
  // showing twice).
  function _sboardRenderOrgDisplay(){
    var wrap=document.getElementById('sc-card-org'); if(!wrap) return;
    var idn=document.getElementById('sc-idn');
    var idnOrgEl=document.getElementById('sc-idn-org');
    var descEl=document.getElementById('sc-card-org-eyebrow');
    var logoWrap=document.getElementById('sc-card-org-logo-wrap');
    var logoImg=document.getElementById('sc-card-org-logo');
    var topicId=T2TShared.currentTopicId||null;
    var resolved=topicId ? _orgResolveForRow(topicId) : null;
    if(!resolved || (!resolved.name && !resolved.logoUrl && !resolved.eyebrow)){
      // No TOPIC-level override -- leave #sc-idn-org exactly as the
      // traveler-identity fill (member-identity.js) already set it; just
      // hide the descriptor line and the logo box, both of which only
      // ever belong to a TOPIC-level org.
      if(descEl){ descEl.style.display='none'; descEl.textContent=''; }
      wrap.style.display='none';
      return;
    }
    if(idnOrgEl){
      idnOrgEl.textContent=resolved.name||'';
      idnOrgEl.style.display=resolved.name?'':'none';
    }
    if(descEl){
      descEl.textContent=resolved.eyebrow||'';
      descEl.style.display=resolved.eyebrow?'':'none';
    }
    // has-org sizes the traveler name/eyebrow smaller (see .sc-idn.has-org
    // .sc-traveler-eyebrow, idea-storyboard-screens.js) -- fill() already
    // toggled this off the TRAVELER's own org_name, so re-toggle it here
    // too in case the TOPIC has an org the traveler's own profile doesn't.
    if(idn) idn.classList.toggle('has-org', !!(resolved.name));
    // The old combined box now holds only the logo.
    wrap.style.display=resolved.logoUrl?'flex':'none';
    if(logoWrap) logoWrap.style.display=resolved.logoUrl?'flex':'none';
    if(logoImg) logoImg.src=resolved.logoUrl||'';
  }

  // Sept 13 2026 -- belt-and-suspenders alongside the _sboardLoadMyRoots
  // fix above: even with that fixed, nothing stopped some OTHER future
  // gap in _sboardLoadMyRoots from putting this same re-trigger-on-every-
  // call shape back into a same-tab-freezing loop. This flag makes that
  // failure mode impossible regardless of what _sboardLoadMyRoots does or
  // doesn't set: at most one fetch-and-retry is ever in flight, so even a
  // _sboardMyRoots that never becomes truthy just leaves the picker empty
  // once, instead of spinning the tab forever.
  var _sboardTypePickerRootsPending=false;
  function _sboardRenderTypePicker(){
    var roots=_sboardMyRoots;
    if(!roots){
      if(!_sboardTypePickerRootsPending){
        _sboardTypePickerRootsPending=true;
        _sboardLoadMyRoots().then(function(){ _sboardTypePickerRootsPending=false; _sboardRenderTypePicker(); _sboardRenderOrgName(); _sboardRenderTitlePicker(); });
      }
      roots=[];
    }
    var extra=_sboardExtraBoardTypes(roots);
    var opts=_sboardVisibleFixedTypes(roots).concat(extra.map(function(v){ return {value:v, label:_sboardTypeLabel(v)}; }));
    var activeType=_sboardActiveBoardType();
    _sboardRenderDropdown('sc-type-trigger','sc-type-menu', opts, activeType, async function(newType){
      var rts=await _sboardLoadMyRoots();
      var matching=rts.filter(function(r){ return (r.board_type||'personal')===newType; });
      if(matching.length){
        _sboardPendingTypeOverride=null;
        await _sboardSwitchToRootBoardPreservingKind(matching[0].id);
      } else {
        // Aug 16 2026 -- same fix as the Briefing Board, same day: an
        // empty Type browses the same as a full one, dropdown and all.
        _sboardPendingTypeOverride=newType;
        _sboardRenderTypePicker();
        _sboardRenderOrgName();
        _sboardRenderTitlePicker();
      }
    }, async function(){
      var typeName=window.prompt('Name for the new Type (e.g. "Client", "Household"):');
      if(!typeName || !typeName.trim()) return;
      var typeValue=typeName.trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'') || ('type_'+Date.now());
      var firstBoardName=window.prompt('Name for the first '+typeName.trim()+' board:');
      if(!firstBoardName || !firstBoardName.trim()) return;
      var newId=await _sboardCreateRootBoard(firstBoardName.trim(), typeValue);
      if(newId) _sboardSwitchToRootBoard(newId);
    }, 'Add a type', function(){
      // Remove, Aug 15 2026 -- mirrors the Briefing Board's own
      // _bbHideType exactly (same shared org_type_hidden table).
      var removable=_sboardVisibleFixedTypes(roots).filter(function(t){ return t.value!==activeType; });
      if(!removable.length){ window.alert('Nothing left to remove.'); return; }
      var listText=removable.map(function(t){ return t.label; }).join(', ');
      var typeName=window.prompt('Which Type would you like to remove from the list? ('+listText+')\n\nAny board already using it keeps working either way.');
      if(!typeName || !typeName.trim()) return;
      var hit=removable.filter(function(t){ return t.label.toLowerCase()===typeName.trim().toLowerCase(); })[0];
      if(!hit){ window.alert('Didn\'t recognize "'+typeName.trim()+'" -- type the name exactly as shown.'); return; }
      _sboardHideType(hit.value);
    }, 'Remove a type');
  }

  // TITLE picker, Aug 13 2026 -- Larry: "the next field is TITLE." Lists
  // this traveler's real boards (headers already filtered through
  // _sboardIsRealBoard, so NEW/Trash/Purpose/Idea Session Protocol
  // never show up here) scoped to whichever Type is currently selected --
  // same relationship Briefing Board's Title/Type pair already has.
  // Adopted children of a given board (Aug 16 2026), resolved through
  // briefing_board_id -- mirrors the Briefing Board's _bbChildBoardsOf.
  // A child not yet linked (no briefing_board_id set, e.g. an older
  // board from before this pass) is silently skipped rather than
  // shown as broken; run the link backfill instead of guessing here.
  function _sboardChildBoardsOf(briefingBoardId){
    if(!briefingBoardId) return [];
    var childBBIds=_sboardRelationsCache.filter(function(r){ return r.parent_board_id===briefingBoardId; }).map(function(r){ return r.child_board_id; });
    return (_sboardMyRoots||[]).filter(function(r){ return r.briefing_board_id && childBBIds.indexOf(r.briefing_board_id)!==-1; });
  }

  function _sboardRenderTitlePicker(){
    // Retired from the visible chrome, Sept 2 2026 -- Larry: "Top Project
    // for each member = IDEA STORYBOARDS. The HEADERS for that board are
    // the PROJECTS plus COLLABORATOR and STAKEHOLDER." PROJECT no longer
    // switches between several separate top-level roots (that's what
    // this whole picker was for) -- every member has exactly one root
    // now (their Idea Storyboards board, see ensureIdeaStoryboardsRoot in
    // header-data.js), and what used to be separate "projects" are just
    // Headers reached by drilling in, same as any other Header. The
    // sc-title-trigger button in the chrome is now a fixed "Idea
    // Storyboards" label that opens openProjectSwitcher (the real global
    // shortcut popup) on click -- see the one-time wiring in
    // injectSeaOfIdeasCluster and _sboardRenderMemberName's sibling call
    // in _sboardUpdateHeaderChrome. Left as a real no-op rather than
    // deleted -- several other flows in this file still call this
    // defensively (after creating/hiding a board, etc.); those calls are
    // harmless now. Full removal of this function, and of the Type/Org
    // Name plumbing it was paired with, is the already-planned org_name/
    // board_type retirement task, not part of today's change.
    return;
    // eslint-disable-next-line no-unreachable
    var roots=_sboardMyRoots;
    if(!roots){
      _sboardLoadMyRoots().then(function(){ _sboardRenderTitlePicker(); });
      roots=[];
    }
    var activeType=_sboardActiveBoardType();
    var curRoot=_sboardCurrentRootRow();
    // Aug 30 2026 fix -- same root cause as _sboardOrgContextRoot above:
    // curRoot.id can be a PLAN board's own id, which never appears in
    // `roots` (IDEA-only). selfRoot resolves the shared identity (the
    // PLAN -> source_project_id hop) WITHOUT the extra climb to an
    // organizational parent -- that's what gets matched/selected below,
    // since the board actually open has to be the one that shows as
    // current, or clicking the very board you're standing on (its
    // parent's label showing instead) looks like a dead click (Larry:
    // "I changed T2T project to Field Guide project and nothing
    // happened" -- he was already on Field Guide, its parent T2T was
    // just showing in the label). orgRoot keeps the parent climb --
    // still needed just below to pull in the rest of the family.
    var selfRoot=curRoot?_sboardSelfRoot(curRoot.id):null;
    var orgRoot=curRoot?_sboardOrgContextRoot(curRoot.id):null;
    var filtered=roots.filter(function(r){ return (r.board_type||'personal')===activeType; });
    // Adopted children ride along too, Aug 16 2026 -- Larry: PROJECT must
    // be identical no matter which screen a board is opened from. Same
    // dedup-by-id as the Briefing Board's matching fix. Resolved off the
    // org-context root (later same day), not the literally-open one, so
    // opening a project shows the same family list as opening its parent.
    // Skipped while browsing an empty Type (_sboardPendingTypeOverride) --
    // there's no real context root yet.
    if(!_sboardPendingTypeOverride){
      var children=_sboardChildBoardsOf(orgRoot&&orgRoot.briefing_board_id);
      children.forEach(function(c){ if(!filtered.some(function(r){ return r.id===c.id; })) filtered=filtered.concat([c]); });
    }
    var opts=filtered.map(function(r){ return {value:r.id, label:IDBand.rowName(r)||'(untitled)'}; });
    // (-) on the PROJECT field, Aug 16 2026 -- mirrors the Briefing
    // Board's own hub exactly (Larry: "3 choices even if they do not
    // all work yet"). Only offered when a real, currently-open root is
    // actually showing in this list -- not while browsing an empty
    // Type.
    var canRemoveRoot=!_sboardPendingTypeOverride && selfRoot && filtered.some(function(r){ return r.id===selfRoot.id; });
    _sboardRenderDropdown('sc-title-trigger','sc-title-menu', opts, selfRoot?selfRoot.id:null, function(id){
      _sboardSwitchToRootBoardPreservingKind(id);
    }, async function(){
      var typeLabel=_sboardTypeLabel(_sboardActiveBoardType());
      var name=window.prompt('Name for the new '+typeLabel+' board:');
      if(!name || !name.trim()) return;
      var newId=await _sboardCreateRootBoard(name.trim(), _sboardActiveBoardType());
      if(newId) _sboardSwitchToRootBoard(newId);
    }, 'Add a board', canRemoveRoot ? function(){
      openSbProjectHub(selfRoot.id);
    } : null, 'Remove this project');
  }

  // Project Hub, Aug 16 2026 -- Storyboard mirror of the Briefing
  // Board's own hub. Reuses the shared one-off popup shell
  // (#sb-detail-overlay/closeSbDetail) rather than a dedicated overlay,
  // matching how every other small Storyboard dialog is built. Move
  // detaches this project from its current parent via
  // detach_board_relation (same RPC, same shared board_relations data
  // as the Briefing Board) -- but the Storyboard doesn't have its own
  // Relationships manager to pick a *new* parent yet, so Move hands
  // that step off to the Briefing Board's existing 🔗 Relationships
  // button rather than duplicating that whole request/approve UI here.
  // Archive/Trash are stubs, same as the Briefing Board's.
  async function _sboardReloadRelationsCache(){
    var sb=T().sb; if(!sb) return;
    try{
      var relRes=await sb.from('board_relations').select('*').eq('status','approved');
      _sboardRelationsCache=relRes.error?_sboardRelationsCache:(relRes.data||[]);
    }catch(e){ console.warn('Idea Board: could not reload board relations', e); }
  }

  // STARS ON PLAN STEPS, Dec 16 2026 (Larry: "Should a PLAN have stars to toggle a major step into a TOPIC with a potential VISION and STORY of
  // its own?"). The pairing already exists: a plan header's VISION header of the same name under the Topic the plan serves. Full star = that header
  // is there (so the step is listed in the TOPIC selector); empty = it is only a step. Nothing is stored beyond the header itself.
  function _sboardPlanStepStar(item){
    var input=document.getElementById('sb-subject-input');
    if(!window.FGSubjectStar || !input || !item || item.content_type!=='header' || item.home_id || T2TPlan.isContainer(item)) return;
    var cur=_sboardAllRowsById[item.cluster_id], guard=0, inPlan=false;
    while(cur && guard++<40){ if(T2TPlan.isPlanContainer(cur)){ inPlan=true; break; } cur=cur.cluster_id && cur.cluster_id!==cur.id ? _sboardAllRowsById[cur.cluster_id] : null; }
    var topic=inPlan ? _sboardPlanSourceFor(item) : null;
    if(!topic || IDBand.rowName(item)==='Parking Lot') return;
    var named=function(name){ return { subject:name, text_content:'' }; };
    FGSubjectStar.show({
      sb:T().sb, cardId:item.id, input:input,
      fallbackName:function(){ return item.text_content; },
      stillOpen:function(id){ return _sboardActiveId===id && document.body.contains(input); },
      toast:_sboardShowToast,
      custom:{
        look:async function(name){
          var twin=_sboardFindBlueSkyHeaderFor(named(name), topic);
          return twin ? {state:'own', title:'This step is in the TOPIC selector. Click to take it out.'}
                      : {state:'none', title:'List this step in the TOPIC selector, with its own VISION and STORY'};
        },
        toggle:async function(name, state){
          var _sb=T().sb;
          if(state!=='own'){
            var made=await _sboardEnsureBlueSkyHeaderFor(named(name), topic);
            if(!made) throw new Error('the header could not be made');
            _sboardShowToast('"'+name+'" is now in the TOPIC selector');
            return;
          }
          var twin=_sboardFindBlueSkyHeaderFor(named(name), topic);
          if(!twin) return;
          // Only an empty header leaves the list this way (an empty Parking Lot or Purpose does not count): nothing is ever moved or lost.
          var inside=await _sb.from('ideas').select('id,content_type,subject,text_content').eq('cluster_id', twin.id);
          if(inside.error) throw inside.error;
          var held=0;
          for(var i=0;i<(inside.data||[]).length;i++){
            var k=inside.data[i];
            if(k.content_type==='header' && /^(parking lot|purpose)$/i.test(IDBand.rowName(k))){
              var g=await _sb.from('ideas').select('id',{count:'exact', head:true}).eq('cluster_id', k.id);
              if(g.error) throw g.error;
              if(!g.count) continue;
            }
            held++;
          }
          if(held){ _sboardShowToast('"'+IDBand.rowName(twin)+'" already holds '+held+' item'+(held===1?'':'s')+', so it stays a TOPIC'); return; }
          var trash=await T2TData.ensureTrashHeader();
          var up=await _sb.from('ideas').update({cluster_id:trash}).eq('id', twin.id).select('id');
          if(up.error) throw up.error;
          if(!up.data || !up.data.length) throw new Error('no permission');
          _sboardAllRowsById[twin.id].cluster_id=trash;
          _sboardShowToast('Taken out of the TOPIC selector');
        }
      }
    });
  }
