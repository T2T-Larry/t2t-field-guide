/* ============================================================
   idea-storyboard-project-hub-and-switcher.js -- T2T Field Guide - IDEA STORYBOARD
   PROJECT HUB AND SWITCHER. The project hub, the view/person filter, the project switcher, rename and delete, and sort-order helpers.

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

  function openSbProjectHub(rootId){
    var root=(_sboardMyRoots||[]).filter(function(r){ return r.id===rootId; })[0];
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:10px">Remove Project</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));font-style:italic;color:#888;margin-bottom:10px">'+_sboardEsc(root?(IDBand.rowName(root)||'This project'):'This project')+'</div>'
      +'<button class="sc-ov-btn" id="sb-hub-move-btn" style="width:100%;margin-bottom:8px;padding:10px">🔀 Move to another parent</button>'
      +'<button class="sc-ov-btn" id="sb-hub-archive-btn" style="width:100%;margin-bottom:8px;padding:10px">📁 Archive this project</button>'
      +'<button class="sc-ov-btn" id="sb-hub-trash-btn" style="width:100%;margin-bottom:8px;padding:10px">🗑️ Trash this project</button>'
      +'<div id="sb-hub-msg" style="font-size:calc(10px * var(--fg-text-scale,1));color:#5b9bd5;margin-bottom:8px;min-height:12px"></div>'
      +'<button class="sc-ov-btn" id="sb-hub-close" style="width:100%">Close</button>'
      +'</div>';
    ov.classList.add('active');
    T().wire('sb-hub-close', closeSbDetail);
    T().wire('sb-hub-move-btn', async function(){
      var msg=document.getElementById('sb-hub-msg');
      var bbId=root&&root.briefing_board_id;
      var parentRel=bbId?_sboardRelationsCache.filter(function(r){ return r.child_board_id===bbId; })[0]:null;
      if(parentRel){
        var sb=T().sb; if(!sb) return;
        try{
          var res=await sb.rpc('detach_board_relation', {p_relation_id: parentRel.id});
          if(res.error){ if(msg) msg.textContent=res.error.message||'Could not detach from the current parent.'; return; }
        }catch(e){ console.warn('Idea Board: could not detach board relation', e); if(msg) msg.textContent='Could not detach from the current parent.'; return; }
        await _sboardReloadRelationsCache();
        _sboardRenderTitlePicker();
        _sboardRenderOrgName();
      }
      if(msg) msg.textContent='Detached. Open the Briefing Board\'s 🔗 Relationships button to pick a new parent for this topic.';
    });
    T().wire('sb-hub-archive-btn', function(){
      var msg=document.getElementById('sb-hub-msg');
      if(msg) msg.textContent='Archiving a whole topic isn\'t built yet -- for now you can archive individual cards inside it.';
    });
    // Session 251 (Aug 26), Larry: "When someone says to TRASH a
    // project, TRASH it! but give them one chance to change their
    // mind." Real delete via the trash_project() RPC (added this same
    // session) -- one confirm, then gone: every header/Subber/card in
    // the project, its Briefing Board, and (recursively) any PLAN board
    // duplicated off it. No undo, same as trashing a single header.
    T().wire('sb-hub-trash-btn', function(){
      var name=_sboardEsc(root?(IDBand.rowName(root)||'this project'):'this project');
      ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
        +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:8px">Trash &ldquo;'+name+'&rdquo;?</div>'
        +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#7a6040;margin-bottom:10px">This permanently deletes the whole project -- every header, Subber, and card in it, plus its Briefing Board. This can\'t be undone.</div>'
        +'<div id="sb-hub-trash-err" style="font-size:calc(10px * var(--fg-text-scale,1));color:#b8562f;margin-bottom:6px;min-height:12px"></div>'
        +'<div style="display:flex;gap:6px"><button class="sc-ov-btn save" id="sb-hub-trash-go" style="flex:1;background:#b8562f;border-color:#b8562f">Trash it</button><button class="sc-ov-btn" id="sb-hub-trash-cancel" style="flex:1">Cancel</button></div>'
        +'</div>';
      T().wire('sb-hub-trash-cancel', closeSbDetail);
      T().wire('sb-hub-trash-go', async function(){
        var sb=T().sb; if(!sb) return;
        var errBox=document.getElementById('sb-hub-trash-err');
        try{
          var res=await sb.rpc('trash_project', {p_project_id: rootId});
          if(res.error) throw res.error;
          closeSbDetail();
          await _sboardLoadMyRoots(true);
          var fallback=(_sboardMyRoots||[])[0];
          if(fallback) _sboardSwitchToRootBoard(fallback.id);
          else _sboardShowToast('Topic trashed.');
        }catch(err){
          if(errBox) errBox.textContent=(err&&err.message)?err.message:'Could not trash this topic.';
        }
      });
    });
  }

  // VIEW-by-person filter (Aug 9 2026, Larry): the board-level counterpart
  // to Person Assigned above -- same roster source (_tmAllRosterRows).
  // Purely a display filter: narrows which idea/text/image/link cards
  // render, never touches sort_order or what's saved, and never hides
  // headers/Subbers (they're navigation scaffolding, not person-filterable
  // content). Session 255: the header's own VIEW/Team dropdown (and
  // Briefing Board's matching one) is gone -- checking someone in the Cast
  // popup (👥, on every card) is now the only way to set this filter.
  // Session 255: any role counts now, not just the ★ primary doer --
  // Larry: being recognized as a Stakeholder carries its own weight, not
  // just the doing roles. _sboardFilterMatchCardIds is resolved by
  // _sboardRecomputeFilterMatches (a real card_roles query, since "any
  // role, any checked person" can't be read off the cheap primary-doer
  // cache the old single-person filter used) -- called right before
  // renderSeaBoard(true) wherever the checked set changes.
  function _sboardFilterByPerson(items){
    if(!_sboardPersonFilterIds || !_sboardPersonFilterIds.length) return items;
    if(!_sboardFilterMatchCardIds) return items;
    return items.filter(function(r){ return _sboardFilterMatchCardIds.has(String(r.id)); });
  }

  async function _sboardRecomputeFilterMatches(){
    if(!_sboardPersonFilterIds || !_sboardPersonFilterIds.length){ _sboardFilterMatchCardIds=null; return; }
    var _sb=T().sb; if(!_sb){ _sboardFilterMatchCardIds=new Set(); return; }
    try{
      var res=await _sb.from('card_roles').select('card_id').eq('card_type','idea').in('user_id', _sboardPersonFilterIds);
      var set=new Set();
      (res.data||[]).forEach(function(r){ set.add(String(r.card_id)); });
      _sboardFilterMatchCardIds=set;
    }catch(e){ _sboardFilterMatchCardIds=new Set(); }
  }

  // VIEW head-icon button, Sept 19 2026 -- Larry: "Drop LOGO field to left
  // of return and replace with single head icon button just like on BB.
  // People can be assigned headers on an IDEA board too." Same idea as
  // BB's own bb-view-trigger (_bbSyncViewTriggerLabel/_bbWireViewDropdown,
  // briefing-board-master-nav.js), scaled to what the Idea Board already
  // has rather than rebuilt from scratch: the roster comes from
  // _tmAllRosterRows (idea-storyboard-people.js) -- the same Cast roster
  // the Call Sheet popup already loads via _tmLoadRoster -- and checking a
  // row here writes straight into the board's own existing
  // _sboardPersonFilterIds and calls _sboardRecomputeFilterMatches, the
  // exact two calls the Cast popup's own checkboxes already make
  // (idea-storyboard-people.js:2019-2023). Deliberately simpler than BB's
  // _bbAssignedRosterRows: this doesn't also union in people who only have
  // a card_roles row without a roster seat -- the board roster (Owner +
  // Cast) is what "assigned a header" means here, and can be widened later
  // if that turns out to matter.
  var _sboardViewMenuRowsCache = [];
  function _sboardSyncViewTriggerLabel(){
    var trigger=document.getElementById('sc-view-trigger');
    if(!trigger) return;
    var ids=_sboardPersonFilterIds||[];
    trigger.classList.toggle('sc-view-on', ids.length>0);
    var label;
    if(!ids.length){
      label='everyone';
    } else {
      var pool=_sboardViewMenuRowsCache||[];
      var row=ids.length===1 ? pool.filter(function(m){ return String(m.user_id)===String(ids[0]); })[0] : null;
      label=ids.length===1 ? ((row&&(row.name||row.email))||'1 person') : ids.length+' people';
    }
    trigger.title='TEAM';   // Nov 5 2026 (Larry): the hover says only TEAM. Who is shown stays in the aria-label.
    trigger.setAttribute('aria-label','TEAM — showing '+label);
  }
  function _sboardWireViewFilterDropdown(){
    var trigger=document.getElementById('sc-view-trigger'), menu=document.getElementById('sc-view-menu');
    if(!trigger || !menu) return;
    async function openMenu(){
      var projectRow=_sboardCurrentProjectRow();
      if(projectRow) await _tmLoadRoster(projectRow);
      var rows=projectRow ? _tmAllRosterRows(projectRow) : [];
      // Oct 16 2026, Larry: the top of the page showed Claude as this topic's PRIMARY, yet TEAM
      // listed only him ("there you are at the top... something needs to be fixed"). The badge
      // resolves PRIMARY down from the level above (WEBSITE); this list only read the board's own
      // seats, so the two disagreed. One person, one list: whoever the topic on screen resolves to
      // as PRIMARY is always a row here, gold-starred when carried down from above.
      var _scKeyRow=null;   // Nov 12 2026 (Larry): the key stakeholder row (leader of the level above), shown above the leader
      try{
        var _tmTopicRow=(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]) || null;
        if(_tmTopicRow){
          await _sboardEnsureCardPrimary([_tmTopicRow]);
          var _tmPrimUid=_sboardCardPrimaryUid(_tmTopicRow);
          try{
            var _tmParentRow=_sboardAllRowsById[_tmTopicRow.cluster_id];
            var _tmKeyUid='';
            if(_tmParentRow){ await _sboardEnsureCardPrimary([_tmParentRow]); _tmKeyUid=String(_sboardCardPrimaryUid(_tmParentRow)||''); }
            if(!_tmKeyUid) _tmKeyUid=String(_tmPrimUid||'');   // nobody above: the key is the same person as the leader, shown twice
            if(_tmKeyUid){
              await _tmFetchAllMembers();
              var _tmKm=rows.filter(function(r){ return String(r.user_id)===_tmKeyUid; })[0] || (_tmAllMembersCache||[]).filter(function(x){ return String(x.user_id)===_tmKeyUid; })[0];
              if(_tmKm) _scKeyRow={user_id:_tmKm.user_id, name:_tmKm.name, email:_tmKm.email, tip:(_tmKm.name||'They')+' — key stakeholder, the leader of the level above'};
            }
          }catch(keyErr){ console.warn('TEAM: could not find the key stakeholder', keyErr); }
          if(_tmPrimUid && !rows.some(function(r){ return String(r.user_id)===String(_tmPrimUid); })){
            await _tmFetchAllMembers();
            var _tmPm=(_tmAllMembersCache||[]).filter(function(m){ return String(m.user_id)===String(_tmPrimUid); })[0];
            if(_tmPm) rows=rows.concat([{user_id:_tmPm.user_id, name:_tmPm.name, email:_tmPm.email, isOwner:false, role:null, fromAbove:true, tip:(_tmPm.name||'They')+' — PRIMARY for this topic, carried down from the level above'}]);
          }
          // Oct 16 2026 (later), Larry: "I should not be a team member on this board unless Claude
          // needs me to do something. The PRIMARY makes assignments." On a PLAN board the team is the
          // PRIMARY plus whoever the PRIMARY has put on a card in this plan -- not every seat on the
          // project. Everyone else (the project owner included) drops off until they are assigned.
          if(_sboardIsPlanBoard){
            var _tmIds=[_tmTopicRow.id], _tmSeen={}; _tmSeen[_tmTopicRow.id]=true;
            for(var _tmI=0; _tmI<_tmIds.length; _tmI++){
              Object.keys(_sboardAllRowsById).forEach(function(k){ var r=_sboardAllRowsById[k]; if(r && r.cluster_id===_tmIds[_tmI] && !_tmSeen[r.id]){ _tmSeen[r.id]=true; _tmIds.push(r.id); } });
            }
            var _tmAssigned={};
            if(_tmPrimUid) _tmAssigned[String(_tmPrimUid)]=true;
            var _tmSb=T().sb;
            for(var _tmJ=0; _tmSb && _tmJ<_tmIds.length; _tmJ+=200){
              var _tmRes=await _tmSb.from('card_roles').select('user_id').eq('card_type','idea').in('card_id', _tmIds.slice(_tmJ,_tmJ+200));
              (_tmRes.data||[]).forEach(function(r){ if(r.user_id) _tmAssigned[String(r.user_id)]=true; });
            }
            rows=rows.filter(function(r){ return _tmAssigned[String(r.user_id)]; });
            // Nov 5 2026 (Larry): on a PLAN board too, the topic's PERSON ASSIGNED is flagged so the TEAM list stars them and lists them first.
            if(_tmPrimUid) rows=rows.map(function(r){ return Object.assign({}, r, {primary: String(r.user_id)===String(_tmPrimUid)}); });
          } else {
            // Oct 31 2026 (Larry: "Team = PRIMARY for the topic + primaries for all horizontal headers on the screen"): on an Idea board the TEAM
            // list is the topic's PRIMARY plus the PRIMARY of every header showing across the top band right now (_sboardVisibleHeaders). It no
            // longer lists every seat on the project. Open a different topic and the list follows. A header with no PRIMARY adds nobody, and if
            // nobody at all has one the old list stays so the filter is never left empty.
            var _tmHeads=(_sboardVisibleHeaders||[]).filter(function(h){ return h && h.id; });
            await _sboardEnsureCardPrimary(_tmHeads);
            var _tmOrder=[], _tmSeenU={};
            var _tmAddU=function(uid){ uid=uid?String(uid):''; if(uid && !_tmSeenU[uid]){ _tmSeenU[uid]=true; _tmOrder.push(uid); } };
            _tmAddU(_tmPrimUid);
            _tmHeads.forEach(function(h){ _tmAddU(_sboardCardPrimaryUid(h)); });
            if(_tmOrder.length){
              await _tmFetchAllMembers();
              var _tmTeam=[];
              _tmOrder.forEach(function(uid){
                var have=rows.filter(function(r){ return String(r.user_id)===uid; })[0];
                if(!have){
                  var m=(_tmAllMembersCache||[]).filter(function(x){ return String(x.user_id)===uid; })[0];
                  if(m) have={user_id:m.user_id, name:m.name, email:m.email, isOwner:false, role:null, tip:(m.name||'They')+' \u2014 PRIMARY on a header here'};
                }
                // Oct 31 2026 (Larry): only the topic's own PRIMARY is flagged PRIMARY (bold yellow). The header PRIMARYs are team members, shown plain.
                if(have) _tmTeam.push(Object.assign({}, have, {primary: _tmPrimUid ? (uid===String(_tmPrimUid)) : (_tmOrder.indexOf(uid)===0)}));
              });
              // Oct 31 2026 (Larry): "Extra" members (a backup, someone in training) are people seated at the topic level with the
              // plain 'team' role. They show after the PRIMARYs in lighter type. No reason is recorded.
              try{
                var _tmEx=await T().sb.from('card_roles').select('user_id').eq('card_type','idea').eq('card_id',_tmTopicRow.id).eq('role','team');
                var _tmExIds=(_tmEx.data||[]).map(function(r){ return String(r.user_id); }).filter(function(u){ return u && !_tmSeenU[u]; });
                _tmExIds.forEach(function(uid){
                  var m=(_tmAllMembersCache||[]).filter(function(x){ return String(x.user_id)===uid; })[0];
                  if(m){ _tmSeenU[uid]=true; _tmTeam.push({user_id:m.user_id, name:m.name, email:m.email, phone:m.phone, isOwner:false, role:'team', extra:true, tip:(m.name||'They')+' — extra team member'}); }
                });
              }catch(exErr){ console.warn('TEAM: could not load extras', exErr); }
              if(_tmTeam.length) rows=_tmTeam;
            }
          }
        }
      }catch(err){ console.warn('TEAM: could not add the topic PRIMARY', err); }
      _sboardViewMenuRowsCache=rows;
      // The menu body (TEAM title, All, one row per person, the (+) and its
      // add form) is the shared T2TTeam (team-button.js) -- the Briefing
      // Board draws the very same one. This board supplies only what is its
      // own: the roster, how its filter works, and how a seat is saved.
      function _scRefilter(){
        _sboardPersistViewFilter();
        _sboardSyncViewTriggerLabel();
        _sboardRecomputeFilterMatches().then(function(){ if(typeof renderSeaBoard==='function') renderSeaBoard(true); });
      }
      T2TTeam.build(menu, {
        prefix:'sc',
        rows:rows,
        keyRow:_scKeyRow,
        esc:_esc9710,
        getFilterIds:function(){ return _sboardPersonFilterIds||[]; },
        setFilter:function(uid, on){
          _sboardPersonFilterIds=_sboardPersonFilterIds||[];
          var idx=_sboardPersonFilterIds.indexOf(uid);
          if(on && idx<0) _sboardPersonFilterIds.push(uid);
          if(!on && idx>=0) _sboardPersonFilterIds.splice(idx,1);
          _scRefilter();
        },
        clearFilter:function(){ _sboardPersonFilterIds=[]; _scRefilter(); },
        loadPool:async function(){ try{ await _tmFetchAllMembers(); }catch(err){} return _tmAllMembersCache||[]; },
        addPerson:function(name){ return (typeof _castAddPerson==='function') ? _castAddPerson(name) : Promise.resolve({ok:false,msg:'Adding people is not available here.'}); },
        openPerson:function(m){
          if(!window.T2TPersonnel) return;
          var topic=(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]) || null;
          var pool=(_tmAllMembersCache||[]).filter(function(x){ return String(x.user_id)===String(m.user_id); })[0]||{};
          menu.hidden=true;
          T2TPersonnel.open({
            person:{user_id:m.user_id, name:m.name||pool.name, email:m.email||pool.email, phone:m.phone||pool.phone, is_member:pool.is_member},
            sb:T().sb,
            topicId:topic&&topic.id,
            headers:(_sboardVisibleHeaders||[]).filter(function(h){ return h&&h.id; }).map(function(h){ return {id:h.id, subject:h.subject}; }),
            getRow:function(id){ return _sboardAllRowsById[id]; },
            members:async function(){ await _tmFetchAllMembers(); return _tmAllMembersCache||[]; },
            saveContact:function(uid,ph,em){ return _csSaveContact(uid,ph,em); },
            assignPrimary:function(row,uid){ return window.T2TStoryboard.assignPrimaryDirect(row,'idea',uid,{}); },
            onChanged:function(){ _scRefilter(); }
          });
        },
        seatMember:async function(person){
          if(!projectRow) return {ok:false,msg:'Open a board first.'};
          // Oct 31 2026: a person added here is an Extra on this topic (backup / in training), shown after the PRIMARYs.
          try{
            var _exTopic=T2TShared.currentTopicId;
            if(_exTopic && person.user_id && person.is_member!==false) await T().sb.rpc('set_level_role',{p_level:_exTopic,p_user:person.user_id,p_role:'team'});
          }catch(exErr){ console.warn('TEAM: could not seat the extra', exErr); }
          if(person.email) return await _tmAddMember(projectRow, person.email);
          // Oct 10 2026: invited, not seated (invitations.js) -- same rule as _tmAddMember.
          var inv=(projectRow.briefing_board_id)
            ? await T().invitations.invite('board', projectRow.briefing_board_id, person.user_id, 'edit')
            : await T().invitations.invite('topic', projectRow.id, person.user_id, 'edit');
          return inv.ok ? {ok:true, invited:inv.invited!==false, seated:!!inv.seated} : {ok:false,msg:inv.msg||'Could not invite them.'};
        },
        rebuild:openMenu,
        close:function(){ menu.hidden=true; }
      });
      if(menu.parentElement!==document.body) document.body.appendChild(menu);
      var r=trigger.getBoundingClientRect();
      menu.style.left=r.left+'px';
      menu.style.top=(r.bottom+4)+'px';
      menu.style.minWidth=Math.max(120,r.width)+'px';
      menu.hidden=false;
      if(window.T2TAddControl) T2TAddControl.refresh(menu);
      var mr=menu.getBoundingClientRect();
      if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8,window.innerWidth-8-mr.width)+'px';
    }
    trigger.onclick=function(e){
      e.stopPropagation();
      var willOpen=menu.hidden;
      _sboardCloseAllDropdowns(willOpen?'sc-view-menu':null);
      if(willOpen) openMenu(); else menu.hidden=true;
    };
    _sboardSyncViewTriggerLabel();
  }

  // Project switcher — added July 12, 2026. PROJECT was previously a
  // fixed-anchor label only; this makes it a real lateral jump between
  // top-level projects (the flat Top Banana root list), not just a return
  // to the current project's own root.
  // PROJECT (Selection) — renamed from "Project switcher" and reshaped
  // August 1, 2026 per Larry's PROJECT screen spec: title is simply
  // PROJECT, current project marked with a checkmark, X-only dismiss (no
  // Cancel button), and a clearly separate "+ NEW PROJECT" section. Two
  // parts on one screen: pick an existing project, or start a new one.
  // Sept 2, 2026 -- IDEA STORYBOARDS placement architecture (Sessions
  // 264-265 design lock): PROJECT becomes the global shortcut into all
  // of it. The flat list now mixes this traveler's own top-level
  // Headers (self-originated, from topLevelBoards -- unchanged) with
  // Headers they've been promoted into as PRIMARY (T2TData.
  // promotedPrimaryEntries -- carries an ownership eyebrow, since it
  // isn't their own project) and any project where they're a 🔑 Key
  // Stakeholder (one-click fast access, per the design lock -- plain
  // Stakeholder and Cast Member placements still require opening the
  // STAKEHOLDER/COLLABORATOR group below). Both group rows are always
  // shown, same as any other reserved header (Purpose) always
  // being present, so they're a predictable, discoverable part of the
  // list rather than appearing only once something lands in them.
  async function openProjectSwitcher(){
    var ov=document.getElementById('sb-detail-overlay');
    if(!ov) return;
    var _sb=T().sb;
    var boards=await T2TData.topLevelBoards();
    var promoted=[]; var collab=[]; var stake=[];
    try{ promoted=await T2TData.promotedPrimaryEntries(); }catch(e){ console.warn('promotedPrimaryEntries failed:', e); }
    try{ collab=await T2TData.collaboratorEntries(); }catch(e){ console.warn('collaboratorEntries failed:', e); }
    try{ stake=await T2TData.stakeholderEntries(); }catch(e){ console.warn('stakeholderEntries failed:', e); }
    // Sept 12 2026, Larry: unified the app's two "special stakeholder"
    // flags into one -- isKeyStakeholder (card_roles.is_key), same 🔑
    // Key Stakeholder toggle already on the Call Sheet roster. Not
    // exclusive -- Larry: a whole board of directors can each hold it at
    // once ("we cannot have just one and not the others -- politics").
    // ★ is its own separate thing again (Primary Doer, card_roles.
    // is_primary) -- reserved for whoever's actually doing the work, not
    // shown in this popup's eyebrow at all; PRIMARY here means the
    // accountable role (promotedPrimaryEntries, above).
    var keyStakeItems=stake.filter(function(s){ return s.isKeyStakeholder; });

    // One normalized shape for every row this popup can show: id,
    // text_content, user_id (so the existing owner-only quick-menu
    // logic keeps working unchanged), and an optional small label
    // (the ownership eyebrow, or a Key Stakeholder tag).
    var allTop=boards.map(function(b){
      return {id:b.id, text_content:b.text_content, user_id:b.user_id, label:null};
    }).concat(promoted.map(function(p){
      return {id:p.id, text_content:p.text, user_id:p.ownerUserId, label:(p.ownerName||p.ownerInitials||'shared with you')};
    })).concat(keyStakeItems.map(function(s){
      return {id:s.id, text_content:s.text, user_id:s.ownerUserId, label:'🔑 Key Stakeholder — '+(s.ownerName||s.ownerInitials||'shared')};
    }));
    allTop=allTop.slice().sort(function(a,b){
      return (IDBand.rowName(a)||'').toLowerCase().localeCompare((IDBand.rowName(b)||'').toLowerCase());
    });
    var currentProjectId=null;
    if(T2TShared.currentTopicId && _sboardAllRowsById[T2TShared.currentTopicId]){
      var pr=_sboardProjectRowFor(_sboardAllRowsById[T2TShared.currentTopicId]);
      currentProjectId=pr?pr.id:null;
    }
    var rows=allTop.map(function(b){
      var isCur=String(b.id)===String(currentProjectId);
      var cur=isCur?' current':'';
      var mark=isCur?'<span style="color:#0F6E56;margin-right:4px">✓</span>':'';
      var eyebrow=b.label?('<div style="font-size:calc(9px * var(--fg-text-scale,1));color:#a89a80;line-height:1.2">'+b.label.replace(/</g,'&lt;')+'</div>'):'';
      return '<div class="sb-hdr-vitem'+cur+'" data-pid="'+b.id+'"><div>'+mark+(IDBand.rowName(b)||'(untitled)')+'</div>'+eyebrow+'</div>';
    }).join('') || '<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#888;font-style:italic;padding:8px 0">No other projects yet.</div>';
    // MASTER, pinned above the real projects, Sept 6 2026 -- Larry:
    // "What used to be Idea Storyboards is now PROJECTS and should top
    // the projects list." Its own row, own click wiring (below) -- not
    // part of allTop, so it skips the Rename/Archive/Delete quick menu
    // every real project gets on double-click (there's nothing to
    // rename/archive/delete here, it's the shared root every project
    // sits under).
    // Sept 7 2026, Larry: relabeled MASTER, matching the plain PROJECT
    // eyebrow and the caret dropdown's own pinned root row (see this
    // file's other Sept 7 notes) -- the "+ NEW PROJECT" add control
    // further down in this same popup is untouched, still there exactly
    // as before, this only changes the pinned row's own displayed word.
    var isAtRoot=_sboardIdeaStoryboardsRootId && String(currentProjectId)===String(_sboardIdeaStoryboardsRootId);
    var pinnedRow=_sboardIdeaStoryboardsRootId
      ? '<div class="sb-hdr-vitem'+(isAtRoot?' current':'')+'" id="sb-proj-pinned-root" style="font-weight:700;border-bottom:1px solid #e0dcd0;margin-bottom:4px;padding-bottom:8px"><div>'+(isAtRoot?'<span style="color:#0F6E56;margin-right:4px">✓</span>':'')+'MASTER</div></div>'
      : '';
    rows=pinnedRow+rows;
    var groupRows=''
      +'<div class="sb-hdr-vitem" data-group="collaborator">COLLABORATOR<span style="float:right;color:#a89a80">'+collab.length+'</span></div>'
      +'<div class="sb-hdr-vitem" data-group="stakeholder">STAKEHOLDER<span style="float:right;color:#a89a80">'+stake.length+'</span></div>';
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="position:relative;margin-bottom:10px">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;letter-spacing:1px">PROJECT</div>'
      +'<button class="sc-ov-btn" id="sb-proj-close-x" aria-label="Close" style="position:absolute;right:-4px;top:-6px;padding:2px 8px;font-size:calc(12px * var(--fg-text-scale,1));line-height:1">✕</button>'
      +'</div>'
      +'<div class="sb-hdr-vlist" style="display:flex;flex-direction:column;max-height:220px;overflow-y:auto;margin-bottom:6px">'+rows+'</div>'
      +'<div class="sb-hdr-vlist" style="display:flex;flex-direction:column;margin-bottom:10px">'+groupRows+'</div>'
      +'<div style="font-size:calc(9px * var(--fg-text-scale,1));color:#a89a80;text-align:left;margin-bottom:10px">Double-click a project you own to rename, archive, or delete it.</div>'
      +'<div style="border-top:1px solid #e0dcd0;margin:0 0 10px"></div>'
      +'<label style="display:block;font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;letter-spacing:1px;color:#7a6040;margin-bottom:4px;text-align:left">+ NEW PROJECT</label>'
      +'<div style="display:flex;gap:6px;margin-bottom:10px">'
      +'<input id="sb-proj-new-input" type="text" placeholder="Topic name…" style="flex:1;border:1px solid #cfe4f2;border-radius:8px;padding:8px;font-family:inherit;font-size:calc(12px * var(--fg-text-scale,1));box-sizing:border-box">'
      +'<button class="sc-ov-btn save" id="sb-proj-new-go">Create</button>'
      +'</div>'
      +'<div id="sb-proj-err" style="font-size:calc(10px * var(--fg-text-scale,1));color:#b8562f;margin-bottom:0;min-height:12px"></div>'
      +'</div>';
    // Positioned along the left side, near the Project chrome it was opened
    // from, rather than dead-center — added July 12, 2026. Reset in
    // closeSbDetail so other popups that use this same overlay aren't
    // affected by the override.
    ov.style.justifyContent='flex-start';
    ov.style.paddingLeft='max(20px, 4vw)';
    ov.classList.add('active');
    Array.prototype.forEach.call(ov.querySelectorAll('.sb-hdr-vitem[data-pid]'), function(row){
      // Single click switches (after a short window to give a following
      // click the chance to become a double-click instead); double-click
      // opens the Rename/Archive/Delete quick menu. Added August 1, 2026.
      row.addEventListener('click', function(e){
        // e.detail is 2 (or more) on the second click of a double-click --
        // fires synchronously, before the browser's separate 'dblclick'
        // event, so this cancels the pending single-click switch right
        // away instead of racing it. Fixes a bug where a fast double-click
        // still switched into the project as TOPIC because the switch
        // timer won the race against 'dblclick' arriving. Fixed August 1,
        // 2026.
        if(e.detail && e.detail>1){
          if(row._sbProjClickTimer){ clearTimeout(row._sbProjClickTimer); row._sbProjClickTimer=null; }
          return;
        }
        if(row._sbProjClickTimer) return;
        row._sbProjClickTimer=setTimeout(function(){
          row._sbProjClickTimer=null;
          var pid=row.getAttribute('data-pid');
          var boardRow=allTop.find(function(b){ return String(b.id)===String(pid); });
          closeSbDetail();
          if(boardRow) _sboardDrillInto(boardRow);
        }, 300);
      });
      row.addEventListener('dblclick', function(e){
        e.stopPropagation();
        if(row._sbProjClickTimer){ clearTimeout(row._sbProjClickTimer); row._sbProjClickTimer=null; }
        var pid=row.getAttribute('data-pid');
        var boardRow=allTop.find(function(b){ return String(b.id)===String(pid); });
        if(boardRow) _sboardProjectQuickMenu(boardRow);
      });
    });
    (function(){
      var pinnedEl=document.getElementById('sb-proj-pinned-root');
      if(pinnedEl) pinnedEl.addEventListener('click', function(e){
        e.stopPropagation();
        closeSbDetail();
        if(_sboardIdeaStoryboardsRootId) _sboardDrillInto({id:_sboardIdeaStoryboardsRootId});
      });
    })();
    Array.prototype.forEach.call(ov.querySelectorAll('.sb-hdr-vitem[data-group]'), function(row){
      row.addEventListener('click', async function(){
        var which=row.getAttribute('data-group');
        closeSbDetail();
        try{
          var rootId=await T2TData.ensureIdeaStoryboardsRoot();
          if(!rootId) return;
          var groupId=(which==='collaborator')
            ? await T2TData.ensureCollaboratorHeader(rootId)
            : await T2TData.ensureStakeholderHeader(rootId);
          if(groupId) _sboardDrillInto({id:groupId});
        }catch(err){ _sboardShowToast('Could not open '+which+' — try again.'); }
      });
    });
    T().wire('sb-proj-close-x', closeSbDetail);
    T().wire('sb-proj-new-go', async function(){
      var errEl=document.getElementById('sb-proj-err');
      var nameInput=document.getElementById('sb-proj-new-input');
      var name=(nameInput&&nameInput.value||'').trim();
      if(!name){ if(errEl) errEl.textContent='Name it first.'; return; }
      try{
        // Sept 5 2026 -- routed through the same _sboardCreateRootBoard
        // every other "new project" entry point already uses (Add-a-board
        // in the PROJECT dropdown, the empty-Type prompt), instead of this
        // box's own separate insert. That old insert skipped two things
        // the shared path handles: giving the project a real board_type
        // (was landing as null here) and creating its paired Briefing
        // Board at all -- the mirror insert in _sboardCreateRootBoard
        // requires a board_type (not-null column), so a project with no
        // type silently never got a Briefing Board, with nothing telling
        // Larry it happened. Found when three projects made through this
        // exact box (Art Class, Everything = Energy, Laptop Considerations)
        // turned out to have no Briefing Board behind them -- backfilled
        // separately; this is what stops it happening again.
        var newId=await _sboardCreateRootBoard(name, _sboardActiveBoardType());
        if(!newId) return;
        closeSbDetail();
        _sboardDrillInto({id:newId});
      }catch(err){ if(errEl) errEl.textContent=err.message; }
    });
  }

  // Project quick menu — Rename / Archive / Delete, reached only by
  // double-clicking a row in PROJECT (never a bare single click, matching
  // the same "nothing can be trashed directly" gating already locked for
  // Headers). Cancel returns to the PROJECT list, not a full close — a
  // traveler cleaning up several projects in one sitting shouldn't have to
  // reopen PROJECT from scratch each time. Added August 1, 2026.
  // Aug 4 2026, Larry: Storyboard sharing -- a member added to someone
  // else's PROJECT can reach this same quick menu, but Rename/Archive/
  // Delete stay owner-only (RLS already blocks the writes; this just
  // avoids showing controls that would only fail). Manage Access is
  // owner-only too, same split already locked for the Briefing Board.
  async function _sboardProjectQuickMenu(boardRow){
    var ov=document.getElementById('sb-detail-overlay');
    var safeName=(IDBand.rowName(boardRow)||'(untitled)').replace(/</g,'&lt;');
    var _sb=T().sb;
    var me=null; try{ me=(await _sb.auth.getUser()).data.user; }catch(e){}
    var isOwner=!!me && boardRow.user_id===me.id;
    var body='<div style="font-family:\'Playfair Display\',serif;font-size:calc(15px * var(--fg-text-scale,1));color:#1a3a5c;font-weight:700;margin-bottom:10px">'+safeName+'</div>';
    if(isOwner){
      body+='<button class="sc-ov-btn" id="sb-pq-rename" style="width:100%;margin-bottom:6px">Rename</button>'
        +'<button class="sc-ov-btn" id="sb-pq-archive" style="width:100%;margin-bottom:6px">Archive</button>'
        +'<button class="sc-ov-btn" id="sb-pq-delete" style="width:100%;margin-bottom:6px;color:#b8562f;border-color:#e0b8a8"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg> Delete</button>';
    } else {
      // Guests/View Access retired Sept 12 2026, Larry: "remove the
      // People screen ... CAST is our source of truth" -- a shared
      // project's own Cast (Call Sheet) is the one place access is
      // granted or checked now.
      body+='<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#7a6040;margin-bottom:10px">Shared with you -- only the owner can rename, archive, or delete this project.</div>';
    }
    body+='<button class="sc-ov-btn" id="sb-pq-cancel" style="width:100%">Cancel</button>';
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'+body+'</div>';
    ov.classList.add('active');
    T().wire('sb-pq-cancel', openProjectSwitcher);
    if(isOwner){
      T().wire('sb-pq-rename', function(){ _sboardProjectRenamePrompt(boardRow); });
      T().wire('sb-pq-archive', async function(){
        try{
          var archivedId=await T2TData.ensureArchivedHeader();
          var upd=await _sb.from('ideas').update({cluster_id:archivedId}).eq('id',boardRow.id).select();
          if(upd.error) throw upd.error;
          if(String(T2TShared.currentTopicId||'')===String(boardRow.id)){
            T2TShared.currentTopicId=null; T2TShared.filter=null;
          }
          openProjectSwitcher();
        }catch(err){
          var errBox=document.querySelector('.sc-overlay-card');
          if(errBox) errBox.insertAdjacentHTML('beforeend','<div style="color:#b8562f;font-size:calc(10px * var(--fg-text-scale,1));margin-top:6px">'+err.message+'</div>');
        }
      });
      T().wire('sb-pq-delete', function(){ _sboardConfirmDeleteProject(boardRow); });
    }
  }

  // Manage Access / Guests retired Sept 12 2026, Larry: "remove the
  // People screen ... CAST is our source of truth." storyboard_members
  // still exists in the database (nothing there was deleted), but
  // nothing in the app writes to it anymore -- a project's own Cast
  // (Call Sheet) is the one door in now.

  // Rename a Project in place — same "nothing is permanent" treatment as
  // Header rename. Returns to the (refreshed) PROJECT list on save or
  // close, not a full dismiss. Added August 1, 2026.
  function _sboardProjectRenamePrompt(boardRow){
    var ov=document.getElementById('sb-detail-overlay');
    var safeVal=(IDBand.rowName(boardRow)||'').replace(/"/g,'&quot;').replace(/</g,'&lt;');
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:10px">Rename Project</div>'
      +'<input id="sb-proj-rename-input" type="text" value="'+safeVal+'" style="width:100%;border:1px solid #cfe4f2;border-radius:8px;padding:8px;font-family:inherit;font-size:calc(12px * var(--fg-text-scale,1));margin-bottom:10px;box-sizing:border-box">'
      +'<div id="sb-proj-rename-err" style="font-size:calc(10px * var(--fg-text-scale,1));color:#b8562f;margin-bottom:6px;min-height:12px"></div>'
      +'<div style="display:flex;gap:6px"><button class="sc-ov-btn save" id="sb-proj-rename-go" style="flex:1">Save</button><button class="sc-ov-btn" id="sb-proj-rename-close" style="flex:1" aria-label="Close">✕</button></div>'
      +'</div>';
    ov.classList.add('active');
    var input=document.getElementById('sb-proj-rename-input');
    if(input) setTimeout(function(){ input.focus(); input.select(); }, 0);
    T().wire('sb-proj-rename-close', openProjectSwitcher);
    T().wire('sb-proj-rename-go', async function(){
      var errEl=document.getElementById('sb-proj-rename-err');
      var name=(input&&input.value||'').trim();
      if(!name){ if(errEl) errEl.textContent='Name it first.'; return; }
      try{
        var _sb=T().sb;
        var upd=await _sb.from('ideas').update({text_content:name}).eq('id',boardRow.id).select();
        if(upd.error) throw upd.error;
        boardRow.text_content=name;
        openProjectSwitcher();
      }catch(err){ if(errEl) errEl.textContent=err.message; }
    });
  }

  // Delete a Project — gated behind an explicit second confirmation, same
  // pattern already locked for Header trash. Reuses the exact same Trash
  // mechanic (reparent under the reserved Trash bucket) rather than a hard
  // delete, so nothing is ever unrecoverable. Added August 1, 2026.
  //
  // Session 247 (Aug 26), Larry: "Trashing a whole project isn't built yet
  // — for now you can trash individual cards inside it." This function and
  // the PROJECT switcher screen it lives behind (openProjectSwitcher) sat
  // as real code with no live entry point anywhere in the UI for several
  // sessions. Sept 2 2026: now wired live -- the chrome's PROJECT field
  // (sc-title-trigger) opens openProjectSwitcher on click (see the
  // one-time wiring in injectSeaOfIdeasCluster). Whole-project delete/
  // rename/archive (this function, _sboardProjectRenamePrompt,
  // _sboardProjectQuickMenu) are reachable from there now too.
  function _sboardConfirmDeleteProject(boardRow){
    var ov=document.getElementById('sb-detail-overlay');
    var safeName=(IDBand.rowName(boardRow)||'(untitled)').replace(/</g,'&lt;');
    ov.innerHTML='<div class="sc-overlay-card" style="text-align:center">'
      +'<div style="font-family:\'Playfair Display\',serif;font-size:calc(14px * var(--fg-text-scale,1));font-weight:700;color:#1a3a5c;margin-bottom:8px">Delete "'+safeName+'"?</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));color:#7a6040;margin-bottom:10px">Everything in it moves to Trash too — you can pull it back out later from Trash.</div>'
      +'<div style="display:flex;gap:6px"><button class="sc-ov-btn save" id="sb-pdel-go" style="flex:1;background:#b8562f;border-color:#b8562f">Delete it</button><button class="sc-ov-btn" id="sb-pdel-cancel" style="flex:1">Cancel</button></div>'
      +'</div>';
    ov.classList.add('active');
    T().wire('sb-pdel-cancel', openProjectSwitcher);
    T().wire('sb-pdel-go', async function(){
      try{
        if(window.FGLockRules && FGLockRules.blockedTrash(boardRow.id)) return;
        var trashId=await T2TData.ensureTrashHeader();
        var _sb=T().sb;
        var upd=await _sb.from('ideas').update({cluster_id:trashId}).eq('id',boardRow.id).select();
        if(upd.error) throw upd.error;
        if(String(T2TShared.currentTopicId||'')===String(boardRow.id)){
          T2TShared.currentTopicId=null; T2TShared.filter=null;
        }
        openProjectSwitcher();
      }catch(err){
        var errBox=document.querySelector('.sc-overlay-card');
        if(errBox) errBox.insertAdjacentHTML('beforeend','<div style="color:#b8562f;font-size:calc(10px * var(--fg-text-scale,1));margin-top:6px">'+err.message+'</div>');
      }
    });
  }

  function _sboardNextClusterNumber(){
    var max=0;
    _sboardHeaderList.forEach(function(h){
      var m=/^Cluster (\d+)$/i.exec(IDBand.rowName(h)||'');
      if(m){ var n=parseInt(m[1],10); if(n>max) max=n; }
    });
    return max+1;
  }

  function _sboardBySortOrder(a,b){
    var ao=(a.sort_order===null||a.sort_order===undefined)?Infinity:a.sort_order;
    var bo=(b.sort_order===null||b.sort_order===undefined)?Infinity:b.sort_order;
    return ao-bo;
  }

  // Oct 17 2026 (A-Z feature): one comparison for every A-Z order, in card-order.js -- it sorts by what
  // the card SHOWS (its Subject, else its text), ignores a leading The/A/An and accents.
  function _sboardByAlpha(a,b){
    return window.T2TCardOrder
      ? T2TCardOrder.compare(a,b)
      : (IDBand.rowName(a)||'').toLowerCase().localeCompare((IDBand.rowName(b)||'').toLowerCase(), undefined, {numeric:true, sensitivity:'base'});
  }

  // Gives a number to any card in a group that has none yet -- Larry, Aug 3 2026: "What if every card has an ORDER #... the order number does NOT
  // change." orderedRows is the group in the order on screen; a new card sits at the end of it and takes the next number.
  // A REDRAW NEVER CHANGES A NUMBER THAT IS ALREADY SAVED (Nov 29 2026, Larry: "Move card to 2nd place in order but it did not move"): a redraw can
  // happen while a move is still arriving, and renumbering what it saw then wrote the old order back over the move. Only a move changes numbers
  // (_sboardSaveOrder, idea-storyboard-shared.js). Equal numbers show oldest first, and the next move in that group cleans them up.
  function _sboardBackfillSortOrder(orderedRows){
    var top=-1, blankSeen=false, blankBeforeNumbered=false;
    orderedRows.forEach(function(r){
      if(r.sort_order===null||r.sort_order===undefined) blankSeen=true;
      else { if(blankSeen) blankBeforeNumbered=true; if(r.sort_order>top) top=r.sort_order; }
    });
    if(!blankSeen) return;
    // A new card goes below the whole column, including the cards this view does not show.
    _sboardFamilyOf(orderedRows.map(function(r){ return r.id; }), _sboardAllRowsById).forEach(function(r){ if(_sboardHasNumber(r) && r.sort_order>top) top=r.sort_order; });
    // A fixed top row with no number yet (Purpose, NEW) stands ahead of numbered ones: the group is numbered as shown, in one save.
    if(blankBeforeNumbered){
      _sboardSaveOrder(orderedRows.map(function(r){ return r.id; })).catch(function(e){ console.warn('Storyboard: could not number the group', e); });
      return;
    }
    var _sb=T().sb;
    orderedRows.forEach(function(r){
      if(r.sort_order!==null && r.sort_order!==undefined) return;
      r.sort_order=++top;
      // only if it still has no number in the database
      _sb.from('ideas').update({sort_order:r.sort_order}).eq('id',r.id).is('sort_order',null).then(function(){}, function(){});
    });
  }

  // Small on-card badge -- Larry, Aug 3 2026: "small, no bigger that Notes
  // field" (see .sb-notes-pill, 12px). orderedIds must always be the REAL
  // persisted order (post-backfill), never whatever order the row is
  // currently being DISPLAYED in -- that's what keeps this number
  // unchanged while a board is being viewed alphabetically.
