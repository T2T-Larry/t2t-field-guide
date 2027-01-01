/* id-band-controls.js -- Sept 29 2026.
   ONE routine that makes every board's ID Band work. Larry: "a snippet of
   common code for all boards ... Our job is CONTENT & FLOW."

   Before this, the Blue Sky board, the Briefing Board and Sea of Ideas each
   carried their own copy of the same behavior: open the TOPIC pyramid, open
   the Board Type list and go where it says, RETURN, and lay the row out.
   Every fix had to be made three times, and one always got missed.

   What lives here (behavior and flow only -- no colors, sizes or fonts;
   styling stays with each board's own markup and CSS):
     - TOPIC: click opens the pyramid (TopicPyramid) -- ancestors above,
       current Topic, children below fetched a level at a time.
     - BOARD TYPE: the list comes from IDBand.BOARD_KINDS; picking one goes to
       that board on the same TOPIC and records where we came from.
     - RETURN: jumps back to the board recorded when we left.
     - ROW LAYOUT: IDBand.positionRow + observer + resize/font/profile hooks.
     - IDENTITY: organization + member name block (T2TMemberIdentity).

   What a board hands in (see mountControls):
     screenId        id of the board's screen element
     kind            'SEA' | 'IDEA' | 'PLAN' | 'BRIEFING BOARD'  (or fn -> kind)
     ids             the board's own element ids: idn, idnOrg, idnLogo, name,
                     topicWrap, topicTrigger, topicMenu, kindWrap, kindTrigger,
                     kindMenu, kindCaret, ret
     container/actions   header element / icon row (element, id, or fn)
     rowClass        CSS class for a Board Type menu row
     fitBaseSize     starting font size for the Board Type label
     getTopic()      -> {ancestors:[{id,name,priority}], current:{id,name,priority}}
                        (or a Promise of that, or null when there is no Topic)
     getChildren(id) -> Promise of [{id,name,priority}]
     goToTopic(id)   move this board to another Topic
     topicId()       the Topic id used when leaving for another board
     hideOrg()       true while TOPIC is MASTER (no organization shown)
     onPick(k)       optional: return true if the board handled that choice itself
     closeOthers(exceptId), prepareMenu(menu), onKindOpen()   optional hooks
     toast(msg)
   Returns {position, renderIdentity, closeMenus}.
*/
(function(){
  'use strict';
  if(!window.IDBand) return;

  function $(id){ return id ? document.getElementById(id) : null; }
  function el(v){ return typeof v==='function' ? v() : (typeof v==='string' ? (document.getElementById(v) || document.querySelector(v)) : v); }


  // ---- ONE TREE (Oct 11 2026) ---------------------------------------------
  // Larry: "TOPIC selector must always be the same on every ID BAND" -- the
  // full one tree (MASTER at the top, a caret on every row to open any topic or
  // subtopic), never a shortened path. Every board used to hand in its own
  // getTopic/getChildren, so the three menus could drift apart (the Plan board
  // showed only MASTER > Blue Sky with nothing to open). The tree is now read
  // here, once, from the same ideas.cluster_id chain for every board; a board
  // only says WHICH topic it is standing on (cfg.topicId). The board's own
  // getTopic/getChildren remain only as a fallback when this can't load.
  var TREE_RESERVED={'NEW':1,'New Additions':1,'Parking Lot':1,'COLLABORATOR':1,'STAKEHOLDER':1,'Purpose':1,'Trash':1,'Archived':1};
  var treeRows={};
  function treeSb(){ return window.T2T && window.T2T.sb; }
  async function treeRow(id){
    if(!id) return null;
    if(treeRows[id]) return treeRows[id];
    var sb=treeSb(); if(!sb) return null;
    var res=await sb.from('ideas').select('id,cluster_id,text_content,subject,priority').eq('id',id).maybeSingle();
    if(res.error || !res.data) return null;
    treeRows[id]=res.data;
    return res.data;
  }
  // Oct 17 2026 (Larry): the TOPIC list shows the SUBJECT only, or the content when there is no subject.
  function treeLabel(r){ return String((r && r.subject)||'').trim() || String((r && r.text_content)||'').trim(); }
  function treeNode(r){ return {id:r.id, name:treeLabel(r)||'(untitled)', priority:r.priority||''}; }
  async function treeTopic(id){
    var cur=await treeRow(id);
    if(!cur) return null;
    var chain=[], guard=0, pid=cur.cluster_id;
    while(pid && guard<50){
      guard++;
      var p=await treeRow(pid);
      if(!p) break;
      chain.unshift(treeNode(p));
      /* Dec 6 2026 (Larry: Library sat "inside many repetitions of Dr. Larry"): the top card is its own parent, so climbing must stop the moment a card points at itself. */
      if(String(p.cluster_id)===String(p.id)) break;
      pid=p.cluster_id;
    }
    return {ancestors:chain, current:treeNode(cur)};
  }
  // ---- ONE TOPIC LIST FOR EVERY ID BAND (Oct 15 2026) ----------------------
  // Larry: the card ID BAND showed "All Topics" while the board ID BAND showed
  // MASTER -- "They should all look like the board ID BAND and all the child
  // topics should default to closed unless the current topic is a child."
  // Every TOPIC list (boards, card backs, the NEW card, the MOVE picker) now
  // draws through this ONE routine: the real one tree from its MASTER row,
  // everything closed except the path down to the topic you are standing on.
  // opts: {topicId (where you are, may be null = MASTER), excludeId, hereId,
  //        onAdded(row, parentId)  -- the (+) at the bottom: the routine asks for a name and creates the topic, the caller says what happens next
  //        addParentId             -- optional id (or function -> id / Promise) of the parent the new topic goes under; default = the current topic
  //        onNavigate(id, isRoot, name), fallback()->{ancestors,current}}
  // Resolves to the current row element (for scrolling) or null.
  // The ONE way a topic is added from any TOPIC list (Oct 15 2026, Larry: the (+) must work the same everywhere).
  // Resolves to the new header row, or null if cancelled or it failed (the failure is shown).
  async function addTopicUnder(parentId, label, defaultName){
    if(!window.T2TData || !window.T2TData.createHeader){ window.alert('Adding topics isn\u2019t available right now.'); return null; }
    var name=window.prompt(label || 'Name for the new topic:', defaultName||'');
    if(!name || !name.trim()) return null;
    try{ return await window.T2TData.createHeader(name.trim(), parentId); }
    catch(err){ console.error('ID BAND: could not add topic', err); window.alert('Could not add the topic. ' + ((err && err.message) || '')); return null; }
  }
  window.IDBand.addTopicUnder = addTopicUnder;

  async function renderTopicTree(menu, opts){
    if(!window.TopicPyramid) return null;
    var t=null;
    try{ if(opts.topicId) t=await treeTopic(opts.topicId); }catch(e){}
    if(!t && opts.fallback && !opts.scopeRootId){ try{ t=await opts.fallback(); }catch(e){} }
    /* Dec 6 2026 (Larry: the Organization Chooser works exactly like the TOPIC selector): scopeRootId makes one header the top of the list,
       so a list can be the member's own collection (organizations) instead of the whole tree. scopeLabel is what that top reads (the member's label). */
    if(opts.scopeRootId){
      var sid=String(opts.scopeRootId), nodes=t ? (t.ancestors||[]).concat([t.current]) : [], at=-1;
      nodes.forEach(function(n,i){ if(String(n.id)===sid) at=i; });
      if(at<0){
        var sr=null; try{ sr=await treeRow(sid); }catch(e){}
        t=sr ? {ancestors:[], current:treeNode(sr)} : null;
      } else {
        var kept=nodes.slice(at);
        t={ancestors:kept.slice(0,-1), current:kept[kept.length-1]};
      }
      if(t){ var topNode=t.ancestors.length ? t.ancestors[0] : t.current; if(opts.scopeLabel) topNode.name=opts.scopeLabel; }
    }
    if(!t){
      // No topic to stand on (or it did not load): start at the one tree's top row.
      var sb=treeSb(), root=null;
      if(sb){
        try{
          var q=await sb.from('ideas').select('id,cluster_id,text_content,subject,priority').is('cluster_id',null).eq('content_type','header').limit(1);
          if(q && q.data && q.data[0]){ treeRows[q.data[0].id]=q.data[0]; root=treeNode(q.data[0]); }
        }catch(e){}
      }
      if(!root) return null;
      t={ancestors:[], current:root};
    }
    var rootId=String((t.ancestors && t.ancestors.length ? t.ancestors[0] : t.current).id);
    var exclude=opts.excludeId!=null ? String(opts.excludeId) : null;
    // Dec 27 2026 (Larry: "move that area to the TOPIC and everything is limited to that level and below"): only where picking means GOING there.
    var areaId=(opts.ideas && String(t.current.id)!==rootId) ? String(t.current.id) : null;
    var listKey=rootId+'|'+(exclude||'')+'|'+(areaId||'');
    return window.TopicPyramid.render(menu, {
      pickCurrent:!!opts.pickCurrent,
      ancestors:t.ancestors||[],
      current:t.current,
      hereId:opts.hereId ? String(opts.hereId) : null,
      // Dec 26 2026 (Larry): a finder line over an A-Z list replaces the tree. The last list shows at once while a fresh one is read.
      cached:listCache[listKey]||null,
      onList:function(){
        return listTopics({rootId:rootId, areaId:areaId, rootLabel:opts.scopeLabel, excludeIds:exclude ? [exclude] : []}).then(function(list){ listCache[listKey]=list; return list; });
      },
      // only where picking means GOING there (never in a MOVE or parent picker)
      onIdeas:opts.ideas ? function(typed){ return findIdeas(typed, {rootId:rootId, areaId:areaId, rootLabel:opts.scopeLabel, excludeIds:exclude ? [exclude] : []}); } : null,
      onUses:opts.ideas ? function(id){ return findUses(id, {limit:500}); } : null,
      getHomeName:async function(){
        var pid=opts.addParentId;
        if(typeof pid==='function') pid=await pid();
        if(pid==null) return '';
        var r=await treeRow(pid);
        return r ? treeLabel(r) : '';
      },
      // explicit = the PRIMARY chose this home in a peek, so it beats the caller's default parent (addParentId).
      onAdd:opts.onAdded ? async function(pid, typedName, explicit){
        var parent=(!explicit && opts.addParentId!=null) ? opts.addParentId : pid;
        if(typeof parent==='function') parent=await parent();
        if(!parent) return;
        var row=await addTopicUnder(parent, opts.addLabel, typedName);
        if(row) opts.onAdded(row, parent);
      } : null,
      onNavigate:function(id){
        // The MASTER row itself is where you are going from, never a place a card is filed.
        var isRoot=String(id)===rootId;
        if(opts.noRootPick && isRoot) return;
        var r=treeRows[id];
        var nm=isRoot ? (opts.scopeLabel || (window.IDBand ? IDBand.rootLabel() : 'MASTER')) : (treeLabel(r) || (String(id)===String(t.current.id) ? t.current.name : '') || '(untitled)');
        function go(){ if(opts.onNavigate) opts.onNavigate(id, isRoot, nm); }
        // Dec 30 2026 (Larry: "Always work the same way"): where picking means GOING there, typed or clicked, a simple subject is highlighted where it sits.
        if(!opts.ideas) return go();
        menu.hidden=true;
        showWhereItSits(id, rootId).then(function(shown){ if(!shown) go(); }, function(e){ console.error('TOPIC list: could not highlight', e); go(); });
      }
    });
  }
  window.IDBand.renderTopicTree = renderTopicTree;

  // ---- SEARCH THE TOPIC LIST (Nov 2 2026) -----------------------------------
  // Larry: "The search should be ONLY in the TOPIC selector. Multiple near matches should be numbered with the (+) to add this as a new topic."
  // The VISION search for a Hang Up looks through exactly what the TOPIC selector lists (every header of the one tree, minus the same reserved
  // names and plan containers) and nothing else. Returns the best matches first: same name, then one name inside the other, then shared words.
  // opts: {excludeIds:[ids to leave out, e.g. the Hang Up's own header], limit}. Each match: {id, name, path, score}.
  function _normName(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim(); }
  // Nov 7 2026 (Larry: "not Gemma but certainly plural words"): matching is by WHOLE WORD, with a plural counting as the same word, so "gem" finds
  // GEMS and "Gem Collection System" but never "Gemma", "Management" or "Engagement". Built once here and used by every TOPIC search.
  // Nov 13 2026 (Larry: a search for JOURNEY did not show the MASTER HEADER JOURNEY): the master headers are numbered ("V. JOURNEY"), so the exact-match
  // rule treated them as a loose match and hid them behind every plain "JOURNEY" lower in the tree. The numbering ("V.", "II.", "2.", "4)") is a
  // label for people, not part of the name, so matching ignores it, on both the typed text and the header.
  function _unNumbered(s){ return String(s||'').replace(/^\s*(?:[ivxlcdm]+|\d+)[.)]\s+/i, ''); }
  function _stemWord(w){ return (w.length>3 && /s$/.test(w) && !/ss$/.test(w)) ? w.slice(0,-1) : w; }
  function _wordsOf(s){ return _normName(s).split(' ').filter(Boolean).map(_stemWord); }
  function _containsRun(hay, needle){
    if(!needle.length || needle.length>hay.length) return false;
    for(var i=0;i<=hay.length-needle.length;i++){
      var ok=true;
      for(var j=0;j<needle.length;j++){ if(hay[i+j]!==needle[j]){ ok=false; break; } }
      if(ok) return true;
    }
    return false;
  }
  // Every header, read once for both the search and the A-Z list (paged; the server hands out 1000 at a time).
  // Dec 30 2026 (Larry: speed up "Ideas with these words"): the pages of headers are read side by side, not one after another,
  // and the word search reuses the headers the TOPIC list has just read.
  var headerRead=null, headerReadAt=0;
  function loadHeaders(recent){
    if(recent && headerRead && Date.now()-headerReadAt<60000) return headerRead;
    var read=readHeaders();
    headerRead=read; headerReadAt=Date.now();
    read.catch(function(){ if(headerRead===read) headerRead=null; });
    return read;
  }
  // Jan 1 2027 (Larry: the TOPIC SELECTOR "couldn't load"): the first open of a day downloads every card again, and a page of headers asked for
  // at the same moment can run out of the database's time. A page that fails is asked for again after a pause, not given up on.
  async function readPage(sb, from, size){
    var waits=[1500, 4000, 9000], res;
    for(var t=0;;t++){
      res=await sb.from('ideas').select('id,cluster_id,text_content,subject,priority,subject_bold,subject_italic,home_id,storyboard_kind,source_project_id,topic_hidden,sort_order').eq('content_type','header').order('id').range(from, from+size-1);
      if(!res.error || t>=waits.length) return res;
      await new Promise(function(r){ setTimeout(r, waits[t]); });
    }
  }
  async function readHeaders(){
    var sb=treeSb(), rows=[], page=1000, side=6;
    for(var first=0; first<12; first+=side){
      var asks=[];
      for(var i=first; i<first+side; i++) asks.push(readPage(sb, i*page, page));
      var res=await Promise.all(asks);
      for(var j=0; j<res.length; j++){
        if(res[j].error) throw res[j].error;
        rows=rows.concat(res[j].data||[]);
        if(!res[j].data || res[j].data.length<page) return rows;
      }
    }
    return rows;
  }
  // The ONE rule for what counts as a topic that can be picked. opts: {excludeIds, rootId, includeLinks}
  function topicRules(rows, opts){
    var byId={}; rows.forEach(function(r){ byId[r.id]=r; });
    var skip={}; (opts.excludeIds||[]).forEach(function(i){ if(i) skip[i]=true; });
    // Nov 2 2026 (Larry: "does search limit itself to TOPICS as it should?"): only the ONE tree under its top row (or under a list's own
    // top, such as the organizations). Stray rows and other trees never match.
    var rootId=opts.rootId ? String(opts.rootId) : null;
    function climb(r, test){ var g=0, p=r; while(p && g++<80){ if(test(p)) return true; if(String(p.cluster_id)===String(p.id)) break; p=byId[p.cluster_id]; } return false; }
    function topOf(r){ var g=0, p=r; while(p && p.cluster_id && String(p.cluster_id)!==String(p.id) && byId[p.cluster_id] && g++<80) p=byId[p.cluster_id]; return p ? String(p.id) : null; }
    if(!rootId && (opts.excludeIds||[]).length && byId[opts.excludeIds[0]]) rootId=topOf(byId[opts.excludeIds[0]]);
    function isBox(p){ return !!(window.T2TPlan && T2TPlan.isContainer && T2TPlan.isContainer(p)); }
    function segment(p){ return (isBox(p) && T2TPlan.isPlanContainer(p)) ? 'PLAN' : treeLabel(p); }
    function ok(r){
      if(!r.cluster_id || String(r.cluster_id)===String(r.id)) return false;   // the MASTER row itself is not a topic to pick
      // Nov 14 2026 (Larry: show only the HOMES). Where a subject is USED (its links) is the eyeball's job (findUses below).
      if(!opts.includeLinks && (r.home_id || r.subject_italic===true)) return false;
      // Nov 2 2026 (Larry: never TRASH or ARCHIVE): skipped by the whole climb up, not only the row itself.
      // Dec 16 2026 (Larry): PLAN headers are found. A PLAN board's own holder row is not a header to pick, and STORY / SEA holders stay shut.
      if(climb(r, function(p){
        return TREE_RESERVED[IDBand.rowName(p)] || /^(trash|archive|archives|archived)$/.test(_normName(treeLabel(p)))
          || (isBox(p) && (p===r || !T2TPlan.isPlanContainer(p))) || skip[p.id];
      })) return false;
      return !rootId || climb(r, function(p){ return String(p.id)===rootId; });
    }
    return {byId:byId, ok:ok, segment:segment};
  }

  // ---- THE AREA YOU ARE IN (Dec 27 2026) ------------------------------------
  // Standing on a topic below MASTER, the untyped list shows that topic and everything under it. Typing reaches EVERY topic
  // (Dec 28, Larry: go anywhere at any time). A switched-off header stays off the untyped list too; typing its name finds it. A topic with no
  // headers of its own shows its parent's area, so its neighbours stay one click away. Returns null when the whole tree applies.
  function areaTest(rows, rules, opts){
    var areaId=opts.areaId ? String(opts.areaId) : null;
    if(!areaId || !rules.byId[areaId]) return null;
    function under(r, id){ var g=0, p=r; while(p && g++<80){ if(String(p.id)===id) return true; if(String(p.cluster_id)===String(p.id)) break; p=rules.byId[p.cluster_id]; } return false; }
    var hasSubs=rows.some(function(r){ return String(r.id)!==areaId && rules.ok(r) && under(r, areaId); });
    if(!hasSubs){
      areaId=String(rules.byId[areaId].cluster_id||'');
      if(!areaId || areaId===String(opts.rootId) || !rules.byId[areaId]) return null;
    }
    return function(r){ return under(r, areaId); };
  }

  // ---- A SEARCH NEVER SHOWS A SIMPLE SUBJECT AS A TOPIC (Dec 30 2026) ---------
  // Larry: "just make it positional ... just highlight the searched for header." A header with no more than one subheader (empty, only subbers,
  // or one subheader; a Parking Lot does not count) is shown on the screen above it, glowing. Climb until that screen has more than one.
  // Returns false when the header is not simple (or cannot be shown this way), so the caller opens it as a TOPIC as always.
  async function showWhereItSits(id, rootId){
    if(!window.FGGlow || !window.IDBand || !IDBand.goToBoard) return false;
    var rows=await loadHeaders(true), byId={}, count={};
    rows.forEach(function(r){ byId[r.id]=r; });
    rows.forEach(function(r){
      if(!r.cluster_id || String(r.cluster_id)===String(r.id)) return;
      if(window.T2TPlan && T2TPlan.isContainer && T2TPlan.isContainer(r)) return;
      var name=_unNumbered(treeLabel(r)).trim();
      if(/^(parking lot|trash|archive|archives|archived)$/i.test(name)) return;
      count[r.cluster_id]=(count[r.cluster_id]||0)+1;
    });
    var target=byId[id];
    if(!target || String(id)===String(rootId) || (count[id]||0)>1) return false;
    var chain=[target.id], screen=byId[target.cluster_id], guard=0;
    while(screen && String(screen.id)!==String(rootId) && (count[screen.id]||0)<=1 && guard++<60){
      chain.push(screen.id);
      screen=byId[screen.cluster_id];
    }
    if(!screen || (window.T2TPlan && T2TPlan.isContainer && T2TPlan.isContainer(screen))) return false;
    if((await IDBand.goToBoard('IDEA', screen.id))===false) return false;
    // the header searched for first; if it sits too deep to be on the screen, the nearest one above it that shows
    FGGlow.show(chain.map(function(h){ return '[data-header-id="'+CSS.escape(String(h))+'"]'; }), {strong:true});
    return true;
  }

  // ---- THE A-Z TOPIC LIST (Dec 26 2026) -------------------------------------
  // Larry: MASTER at the top, then a blank finder line over every topic in A-Z order. Parking Lots are never listed (nobody searches for one).
  // A name carried by more than one topic shows its parent in small type until the doubles are merged or renamed.
  var listCache={};
  async function listTopics(opts){
    var rows=await loadHeaders(), rules=topicRules(rows, opts), count={}, out=[];
    var inArea=areaTest(rows, rules, opts);
    rows.forEach(function(r){
      if(!rules.ok(r)) return;
      var name=treeLabel(r).replace(/\s+/g,' '), plain=_unNumbered(name);
      if(!name || /^parking lot$/i.test(plain)) return;
      treeRows[r.id]=r;
      var k=_normName(plain); count[k]=(count[k]||0)+1;
      out.push({id:r.id, name:name, priority:r.priority||'', off:!!r.topic_hidden, pid:r.cluster_id, ord:r.sort_order, hidden:!!r.topic_hidden || !!(inArea && !inArea(r)), key:k, sortKey:plain.replace(/^[^0-9a-z\u00c0-\u024f]+/i,''), row:r});
    });
    var rootId=opts.rootId ? String(opts.rootId) : null;
    // for the hierarchy: each topic hangs from the nearest topic above it that is itself listed
    var listed={}; out.forEach(function(t){ listed[t.id]=1; });
    out.forEach(function(t){
      var p=rules.byId[t.pid], g=0;
      while(p && !listed[p.id] && g++<80){ if(String(p.cluster_id)===String(p.id)) break; p=rules.byId[p.cluster_id]; }
      t.pid=p && listed[p.id] ? p.id : rootId;
    });
    out.forEach(function(t){
      if(count[t.key]<2) return;
      var p=rules.byId[t.row.cluster_id];
      t.parent=!p ? '' : ((String(p.id)===rootId || String(p.cluster_id)===String(p.id)) ? (opts.rootLabel||'MASTER') : rules.segment(p));
    });
    markHomes(out, rows, rules);
    out.forEach(function(t){ delete t.row; });
    out.sort(function(a,b){ return a.sortKey.localeCompare(b.sortKey, undefined, {sensitivity:'base', numeric:true}) || String(a.parent||'').localeCompare(String(b.parent||'')); });
    return out;
  }

  // ---- THE HOME OF A NAME (Jan 1 2027) ----------------------------------------
  // Larry: "Type letters should first find the HOME." Of the topics sharing a name (a plural is the same word), the HOME is the one the most links
  // point to; then one still on the list, outside the LIBRARY, an "x" archive and PLAN, nearest the top, with the most headers inside.
  function markHomes(out, rows, rules){
    var links={}, kids={};
    rows.forEach(function(r){
      if(r.home_id && rules.ok(Object.assign({}, r, {home_id:null, subject_italic:false}))) links[r.home_id]=(links[r.home_id]||0)+1;
      kids[r.cluster_id]=(kids[r.cluster_id]||0)+1;
    });
    function rank(t){
      var path=[], p=rules.byId[t.row.cluster_id], g=0;
      while(p && g++<60){ path.push(rules.segment(p)); if(String(p.cluster_id)===String(p.id)) break; p=rules.byId[p.cluster_id]; }
      return [-(links[t.id]||0), t.off?1:0,
        path.some(function(s){ return _normName(_unNumbered(s))==='library'; })?1:0,
        path.some(function(s){ return /^x\s/i.test(String(s).trim()); })?1:0,
        path.indexOf('PLAN')>=0?1:0, path.length, -(kids[t.id]||0)];
    }
    var best={};
    out.forEach(function(t){
      t.word=_wordsOf(t.sortKey).join(' ') || t.key;
      var r=rank(t), b=best[t.word], i=0;
      if(b){ while(i<r.length-1 && r[i]===b.r[i]) i++; }
      if(!b || r[i]<b.r[i]) best[t.word]={r:r, t:t};
    });
    Object.keys(best).forEach(function(k){ best[k].t.home=true; });
  }

  // ---- THE IDEAS SEARCH (Dec 26 2026) ---------------------------------------
  // Larry: "Search is about content, not numbers or letters." Concepts are the topics; IDEAS are the cards under them, searched by every word
  // on the card. A link is only a signpost, so it is never a result. Little words typed alone find nothing; inside a phrase they count.
  var LITTLE_WORDS={the:1,a:1,an:1,and:1,of:1,or:1,to:1,'in':1,on:1,at:1,'for':1,is:1,it:1};
  function plainWords(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9\u00c0-\u024f]+/g,' ').trim(); }
  async function findIdeas(typed, opts){
    var sb=treeSb(), q=plainWords(typed);
    if(!sb || q.length<2 || q.split(' ').every(function(w){ return LITTLE_WORDS[w]; })) return {little:true, items:[]};
    // Jan 1 2027 (Larry: "all instances of that word"): whole words and their plurals (IDEA finds "ideas", never "ideal"), notes included.
    var one=q.length>3 && /s$/.test(q) && !/ss$/.test(q) ? q.slice(0,-1) : q;
    var raw=String(typed).trim().replace(/[%*\\"]+/g,' ').replace(/['\u2019]/g,'_');
    if(one!==q) raw=raw.replace(/s$/i,'');
    var cols=['text_content','subject','idea_text','link_title','notes'];
    var match=cols.map(function(c){ return c+'.ilike."*'+raw+'*"'; }).join(',');
    function uses(v){ var have=' '+plainWords(v)+' '; return [one, one+'s', one+'es'].some(function(w){ return have.indexOf(' '+w+' ')>=0; }); }
    function ask(pg){ return sb.from('ideas').select('id,cluster_id,content_type,text_content,subject,idea_text,link_title,notes,home_id,subject_italic').or(match).order('id').range(pg*500, pg*500+499); }
    var headers=loadHeaders(true);   // read while the cards are being searched
    headers.catch(function(){});
    var hits=[], full=true;
    for(var pg=0; pg<12 && full; pg++){
      var res=await ask(pg);
      if(res.error) throw res.error;
      hits=hits.concat(res.data||[]);
      full=(res.data||[]).length===500;
    }
    var found=hits.filter(function(r){
      if(r.home_id || r.subject_italic===true) return false;   // a link is listed under Links, not here
      if(r.content_type==='header' && uses(treeLabel(r))) return false;   // a topic by that name is already listed as a topic
      return cols.some(function(c){ return uses(r[c]); });
    });
    var rows=await headers, rules=topicRules(rows, opts), byId=rules.byId;
    // a card can sit under a card that is not marked as a header: read those parents too
    for(var round=0; round<6; round++){
      var need={};
      found.concat(rows).forEach(function(r){ if(r.cluster_id && !byId[r.cluster_id]) need[r.cluster_id]=1; });
      var ids=Object.keys(need); if(!ids.length) break;
      var more=[];
      for(var i=0;i<ids.length;i+=150){
        var m=await sb.from('ideas').select('id,cluster_id,text_content,subject,home_id,subject_italic').in('id', ids.slice(i,i+150));
        if(m.error) throw m.error;
        more=more.concat(m.data||[]);
      }
      if(!more.length) break;
      more.forEach(function(r){ byId[r.id]=r; });
      rows=rows.concat(more);
    }
    var rootId=String(opts.rootId), out=[];
    var inArea=areaTest(rows, rules, opts);
    found.forEach(function(r){
      var path=[], home=null, inTree=false, p=byId[r.cluster_id], g=0;
      while(p && g++<60){
        var label=treeLabel(p), isRoot=String(p.id)===rootId;
        if(/^(trash|archive|archives|archived)$/.test(_normName(label))) return;
        if(!home && (isRoot || rules.ok(p)) && !/^parking lot$/i.test(_unNumbered(label))) home=p;
        if(isRoot){ inTree=true; break; }
        path.unshift(rules.segment(p));
        if(String(p.cluster_id)===String(p.id)) break;
        p=byId[p.cluster_id];
      }
      if(!inTree || !home) return;
      treeRows[home.id]=home;
      out.push({id:r.id, far:(inArea && !inArea(r)) ? 1 : 0, homeId:home.id, text:treeLabel(r) || String(r.link_title||r.idea_text||'').trim(), path:path.join(' > ') || (opts.rootLabel||'MASTER')});
    });
    function isLog(x){ return /(^| > )SESSION LOG( > |$)/i.test(x.path) ? 1 : 0; }   // the record of past sessions comes after the ideas themselves
    out.sort(function(a,b){ return isLog(a)-isLog(b) || a.far-b.far || a.path.localeCompare(b.path) || a.text.localeCompare(b.text); });
    // leave out what is in the trash or archived
    var gone={};
    for(var i=0;i<out.length;i+=150){
      var t=await sb.from('task_fields').select('idea_id,archived,trashed_at').in('idea_id', out.slice(i,i+150).map(function(r){ return r.id; }));
      if(t.error) throw t.error;
      (t.data||[]).forEach(function(x){ if(x.archived || x.trashed_at) gone[x.idea_id]=1; });
    }
    return {items:out.filter(function(r){ return !gone[r.id]; }), more:full};
  }

  async function findTopics(name, opts){
    opts=opts||{};
    var sb=treeSb(), want=_normName(_unNumbered(name));
    if(!sb || !want) return [];
    var rows=await loadHeaders(), rules=topicRules(rows, opts), byId=rules.byId, segment=rules.segment;
    var wantW=_wordsOf(want);
    var words=wantW.filter(function(w){ return w.length>2; });
    var out=[];
    rows.forEach(function(r){
      if(!rules.ok(r)) return;
      var nm=_normName(_unNumbered(treeLabel(r))); if(!nm) return;
      var score=0, nmW=_wordsOf(nm);
      if(nmW.join(' ')===wantW.join(' ')) score=100;
      else if(_containsRun(nmW, wantW) || _containsRun(wantW, nmW)) score=60;
      else if(words.length){
        var have=nmW, shared=words.filter(function(w){ return have.indexOf(w)>=0; }).length;
        if(shared && shared*2>=words.length) score=20+shared;
      }
      if(!score) return;
      // Nov 2 2026 (Larry: matches looked identical): the WHOLE way down from the top, MASTER > topic > header > header > ... so every match says where it lives.
      var path=[], p=byId[r.cluster_id], g=0;
      while(p && g++<30){ if(p.cluster_id && String(p.cluster_id)!==String(p.id)) path.unshift(segment(p)); if(String(p.cluster_id)===String(p.id)) break; p=byId[p.cluster_id]; }   // the top card is its own parent: never listed, and the climb stops there   // starts at the MASTER TOPIC (Larry: forget MASTER itself)
      out.push({id:r.id, name:treeLabel(r), path:path.join(' > '), score:score, subject_bold:r.subject_bold, subject_italic:r.subject_italic, home_id:r.home_id||null});   // Nov 4 2026: the name keeps its look in the results (MAIN bold, a LINK italic)
    });
    // Nov 13 2026 (Larry: "one tree home with multiple links possible"): a HOME always comes before the LINKS to it, and a master header leads; both survive the cut to 8.
    function isLinkRow(m){ return (m.home_id || m.subject_italic===true) ? 1 : 0; }
    out.sort(function(a,b){ return b.score-a.score || isLinkRow(a)-isLinkRow(b) || (a.path?1:0)-(b.path?1:0) || a.name.length-b.name.length; });
    // Two levels (Larry, Nov 2 2026): the exact wording first. If it exists, that is all we show; only when it does not do the looser matches follow.
    var exact=out.filter(function(m){ return m.score===100; });
    // Nov 14 2026 (Larry: "Every FIND should result in only one answer"): when the exact name exists, the answer is ONE home, not every header that
    // happens to share the name (a plural counts as the same word, so IDEA also finds every IDEAS). The one chosen is the home a person would expect:
    //   1. never the LIBRARY (it holds outside resources, not a concept's home, so it is the answer only when nothing else carries that name),
    //   2. never a branch filed away under an "x" name (the archive habit, e.g. x CLAUDE) unless nothing else carries the name,
    //   3. the wording exactly as typed (IDEA before IDEAS),  4. the one nearest the top of the tree,  5. the one with the most inside it.
    // Anything else with the same name is a leftover to merge into the home, and the search no longer shows it. A caller that asks for links too
    // (includeLinks) still gets every match.
    if(exact.length>1 && !opts.includeLinks){
      var typed=_normName(_unNumbered(name));
      await Promise.all(exact.map(async function(m){
        try{ var k=await sb.from('ideas').select('id',{count:'exact', head:true}).eq('cluster_id', m.id); m.inside=(k && !k.error && typeof k.count==='number') ? k.count : 0; }catch(e){ m.inside=0; }
      }));
      function _inLibrary(m){ return (m.path ? m.path.split(' > ') : []).some(function(seg){ return _normName(_unNumbered(seg))==='library'; }); }
      function _depth(m){ return m.path ? m.path.split(' > ').filter(Boolean).length : 0; }
      function _inPlan(m){ return (m.path ? m.path.split(' > ') : []).indexOf('PLAN')>=0; }
      function _inArchivedX(m){ return (m.path ? m.path.split(' > ') : []).some(function(seg){ return /^x\s/i.test(String(seg).trim()); }); }
      exact.sort(function(a,b){
        var an=_inLibrary(a)?1:0, bn=_inLibrary(b)?1:0; if(an!==bn) return an-bn;
        var ax=_inArchivedX(a)?1:0, bx=_inArchivedX(b)?1:0; if(ax!==bx) return ax-bx;
        var ap=_inPlan(a)?1:0, bp=_inPlan(b)?1:0; if(ap!==bp) return ap-bp;   // the VISION header is the home; its PLAN step is the other face of it
        var al=(_normName(_unNumbered(a.name))===typed)?0:1, bl=(_normName(_unNumbered(b.name))===typed)?0:1; if(al!==bl) return al-bl;
        var ad=_depth(a), bd=_depth(b); if(ad!==bd) return ad-bd;
        return (b.inside||0)-(a.inside||0);
      });
      exact=[exact[0]];
    }
    out=(exact.length ? exact : out).slice(0, opts.limit||8);
    // Alphabetical down the list (Larry, Nov 2 2026), by the whole path so matches in the same master topic sit together.
    // Compared one level at a time from the master topic down, a parent before what is inside it, so all SHOW matches sit together, all OPERATION matches together, and so on.
    function chainOf(m){ return (m.path ? m.path.split(' > ') : []).concat([m.name]); }
    // Nov 13 2026 (Larry: the MASTER HEADER "should actually be the home for all things related"): a match that IS a master header (nothing above it
    // but MASTER) always leads the list.
    out.sort(function(a,b){
      var al=isLinkRow(a), bl=isLinkRow(b); if(al!==bl) return al-bl;                      // homes first, then the links
      var ah=a.path?1:0, bh=b.path?1:0; if(ah!==bh) return ah-bh;
      var x=chainOf(a), y=chainOf(b), n=Math.min(x.length, y.length);
      for(var i=0;i<n;i++){ var c=x[i].localeCompare(y[i], undefined, {sensitivity:'base'}); if(c) return c; }
      return x.length-y.length;
    });
    // How much is inside each one (anything filed directly under it), so the PRIMARY can judge before picking.
    await Promise.all(out.map(async function(m){
      try{
        var k=await sb.from('ideas').select('id',{count:'exact', head:true}).eq('cluster_id', m.id);
        m.inside=(k && !k.error && typeof k.count==='number') ? k.count : null;
      }catch(e){ m.inside=null; }
    }));
    return out;
  }
  // A look inside one topic, one level down (names only), for the peek. Headers first, in their own order.
  async function peekTopic(id, limit){
    var sb=treeSb(); if(!sb || !id) return [];
    var res=await sb.from('ideas').select('id,content_type,text_content,subject,sort_order').eq('cluster_id', id).order('sort_order',{ascending:true}).limit((limit||14)+1);
    if(res.error) throw res.error;
    var rows=res.data||[], more=rows.length>(limit||14);
    rows=rows.slice(0, limit||14);
    rows.sort(function(a,b){ return (b.content_type==='header'?1:0)-(a.content_type==='header'?1:0); });
    return {items:rows.map(function(r){ return {name:(treeLabel(r)||'(untitled)').slice(0,70), header:r.content_type==='header'}; }), more:more};
  }
  window.IDBand.peekTopic = peekTopic;
  window.IDBand.findTopics = findTopics;

  // ---- WHERE A TOPIC IS USED: the TELESCOPE (Nov 14 2026) --------------------------------------------------------------------------------
  // Larry: "Telescope shows only where the term is used! LINKS telescope is at the bottom of every home but does not require a term to be input."
  // The magnifying glass finds HOMES by name (findTopics). The telescope starts from a home and lists every place it is USED, so nothing is typed:
  //   - every LINK header pointing at it (a header whose home_id is this topic), with where that link sits in the tree, and
  //   - every card with a LINK arrow aimed at it (card_links), with where that card sits.
  // Nothing is stored for this: it only reads the links that already exist ("links are not so much managed as used"). Trashed and archived places are left out.
  // Returns {items:[{name, path, kind:'LINK'|'ARROW', go:{kind, topicId}|null}]}. A LINK header can be travelled to; an arrow-card is shown for information.
  async function findUses(id, opts){
    opts=opts||{};
    var sb=treeSb(); if(!sb || !id) return {items:[]};
    var limit=opts.limit||40, items=[], usedHere={};   // Nov 15 2026: one line per PLACE -- a LINK header and the arrow aimed at that same header are one use, not two
    // The way down from MASTER to a row's place (MASTER itself left off), or null when the place sits in Trash / Archive / a plan container.
    async function placeOf(startId){
      var parts=[], pid=startId, g=0;
      while(pid && g++<40){
        var p=await treeRow(pid); if(!p) break;
        if(TREE_RESERVED[IDBand.rowName(p)] || /^(trash|archive|archives|archived)$/.test(_normName(treeLabel(p))) || (window.T2TPlan && T2TPlan.isContainer && T2TPlan.isContainer(p))) return null;
        var selfTop=String(p.cluster_id)===String(p.id);   // Dec 6 2026: the top card is its own parent -- left off, and the climb ends
        if(p.cluster_id && !selfTop) parts.unshift(treeLabel(p));
        if(selfTop) break;
        pid=p.cluster_id;
      }
      return parts.join(' > ');
    }
    // 1) LINK headers: the same subject used somewhere else in the one tree.
    try{
      var lr=await sb.from('ideas').select('id,cluster_id,text_content,subject').eq('content_type','header').eq('home_id', id).limit(limit);
      if(lr.error) throw lr.error;
      for(var i=0;i<(lr.data||[]).length;i++){
        var row=lr.data[i], place=await placeOf(row.cluster_id);
        if(place===null) continue;
        usedHere[row.id]=true;
        items.push({name:treeLabel(row)||'(untitled)', path:place, kind:'LINK', go:{kind:'IDEA', topicId:row.cluster_id}});
      }
    }catch(e){ console.error('IDBand: could not read the LINK headers', e); }
    // 2) Cards whose LINK arrow points here (the card_links table may not exist yet: then there is simply nothing to add).
    try{
      var cl=await sb.from('card_links').select('idea_id').eq('target_idea_id', id).limit(limit);
      if(!cl.error && cl.data && cl.data.length){
        var ids=cl.data.map(function(x){ return x.idea_id; }).filter(function(v,ix,a){ return a.indexOf(v)===ix; });
        var cr=await sb.from('ideas').select('id,cluster_id,text_content,subject').in('id', ids);
        var gone={};
        try{
          var tf=await sb.from('task_fields').select('idea_id,archived,trashed_at').in('idea_id', ids);
          ((tf&&tf.data)||[]).forEach(function(x){ if(x.archived||x.trashed_at) gone[x.idea_id]=true; });
        }catch(e){}
        var seen={};
        for(var j=0;j<((cr&&cr.data)||[]).length;j++){
          var c=cr.data[j]; if(gone[c.id] || seen[c.id] || usedHere[c.id]) continue; seen[c.id]=true;
          var pl=await placeOf(c.cluster_id);
          if(pl===null) continue;
          var nm=treeLabel(c).split('\n')[0].trim();
          if(!nm) continue;
          // Nov 15 2026 (Larry: "who cares if it is a link or a card? they all go to the same use of the concept"): a card is travelled to like any other use.
          items.push({name:nm.slice(0,80), path:pl, kind:'ARROW', go:{kind:'IDEA', topicId:c.cluster_id}});
        }
      }
    }catch(e){ console.error('IDBand: could not read the card links', e); }
    // Alphabetical by place, then name (the LIBRARY way), links and arrows mixed.
    items.sort(function(a,b){ return a.path.localeCompare(b.path, undefined, {sensitivity:'base'}) || a.name.localeCompare(b.name, undefined, {sensitivity:'base'}); });
    return {items:items.slice(0, limit)};
  }
  window.IDBand.findUses = findUses;

  // ---- ONE SET OF DESCRIPTION LINES FOR EVERY ID BAND (Nov 22 2026, Larry: "ID BANDS should all work the same ... Two codes?") --------------------
  // The TOPIC's contents (its explanation) and the word "Board" sit INSIDE their cards, in content size directly under the title, without making the
  // band taller. This used to live inside mountControls, so only the board bands had it and every card back (Task, Idea, Notes) missed it.
  // Now there is ONE routine: IDBand.paintSublines(topicHost, kindHost, topicId). The board bands call it, and so does every card back
  // (card-back-style.js). Drawn with CSS from a data attribute on the card itself, so no extra element is added and nothing that reads or rewrites
  // the card's title text can lose it. Either host may be null (a card that only changes one of the two).
  var _subCache = {}, _subSeq = 0;
  (function addSubStyle(){
    if(document.getElementById('idb-sub-style')) return;
    var T = window.IDBand.TOKENS.subline;
    var st = document.createElement('style'); st.id='idb-sub-style';
    var SUB = 'content:attr(data-idb-sub);display:block;font-family:inherit;font-size:calc('+T.fontSize+'px * var(--fg-text-scale,1));line-height:'+T.lineHeight+';font-weight:400;font-style:normal;letter-spacing:0;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;margin-top:'+T.gap+'px;color:inherit;opacity:.8';
    st.textContent = '[data-idb-sub]:not([data-idb-sub-kind])::after{'+SUB+'}'
      // The board type card is a flex button whose own ::after is spoken for (and switched off on some boards), so its line rides ::before, ordered last in a column.
      + '[data-idb-sub-kind]{display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:0 !important}'
      + '[data-idb-sub-kind]::before{'+SUB+';order:2}'
      // On a card back the two cards keep the band the same height: the line takes the room the card's own padding used to.
      + '.fg-back-idband [data-idb-sub]{padding-top:0 !important;padding-bottom:0 !important}';
    document.head.appendChild(st);
  })();
  function setSub(host, text){
    if(!host) return;
    if(text){ if(host.getAttribute('data-idb-sub')!==text) host.setAttribute('data-idb-sub', text); }
    else host.removeAttribute('data-idb-sub');
  }
  // Contents only shows when it adds something: it never repeats the SUBJECT, and a topic with no SUBJECT already shows its contents as its name.
  function contentsOf(row){
    if(!row) return '';
    var subj=String(row.subject||'').trim(), body=String(row.text_content||'').trim();
    if(!subj || !body || body===subj) return '';
    return body.replace(/\s+/g,' ');
  }
  // Dec 14 2026 (Larry: "make it part of the TOPIC card... Then it only goes in one place"): a TOPIC with no contents of its own reads "Topic"
  // under its name, as the board type card reads "Board". Drawn here only; nothing is written into any header. A failed load shows no line.
  async function topicContents(id, force){
    if(!id) return 'Topic';
    var c=_subCache[id];
    if(!force && c && (Date.now()-c.at)<4000) return c.text;
    var sb=treeSb(), text='';
    try{
      var res = sb ? await sb.from('ideas').select('id,text_content,subject').eq('id',id).maybeSingle() : null;
      text = (res && res.data) ? (contentsOf(res.data) || 'Topic') : '';
    }catch(e){}
    _subCache[id]={text:text, at:Date.now()};
    return text;
  }
  // topicId may be null (MASTER or no topic): the TOPIC card then reads "Topic". opts: {force:true} skips the short-lived cache.
  window.IDBand.paintSublines = async function(topicHost, kindHost, topicId, opts){
    if(kindHost){ kindHost.setAttribute('data-idb-sub-kind','1'); setSub(kindHost, 'Board'); }
    if(!topicHost) return;
    var mine = (topicHost.__idbSubSeq = ++_subSeq);   // a newer call for the same card wins, so a slow answer never paints the wrong topic
    var text = await topicContents(topicId, !!(opts && opts.force));
    if(topicHost.__idbSubSeq===mine) setSub(topicHost, text);
  };
  // Copy the description lines already painted on one element onto another (a card back copies its board's band when it has no topic of its own).
  window.IDBand.copySublines = function(fromEl, toEl){
    if(!toEl) return;
    var t = fromEl ? fromEl.getAttribute('data-idb-sub') : null;
    setSub(toEl, t||'');
  };

  // Dec 16 2026 (Larry: "cannot open TOPIC card with double click" -- on a TASK card back). The Oct 23 rule (one click: the list, two clicks:
  // the TOPIC's card) had only been wired on the board bands. These two are the card backs' share of it.
  // Opens the back of the header card `id` -- the same header card from every board.
  window.IDBand.openTopicCard = async function(id, toast){
    function say(m){ if(toast) toast(m); }
    try{
      var sb=treeSb();
      var res=sb ? await sb.from('ideas').select('*').eq('id',id).maybeSingle() : null;
      if(!res || res.error || !res.data){ say('Could not open that topic card.'); return; }
      if(window.T2TStoryboard && window.T2TStoryboard.openDetail && document.getElementById('sb-detail-overlay')) window.T2TStoryboard.openDetail(res.data);
      else say('The topic card is not available on this board yet.');
    }catch(e){ console.warn('Could not open the TOPIC card', e); say('Could not open that topic card.'); }
  };
  // The TOPIC box on a card back. Handlers are assigned (not added), so wiring the same box again for the next card replaces them.
  // topicId null (MASTER) has no card to open, so a double click does nothing, as on the board bands. leave() (optional) saves and closes the
  // card being looked at first, for backs that share the topic card's window or would cover it.
  window.IDBand.wireTopicBox = function(box, openList, topicId, toast, leave){
    if(!box) return;
    clearTimeout(box.__idbClick); box.__idbClick=null;
    box.onclick=function(e){
      e.stopPropagation();
      if(box.__idbClick || e.detail>1) return;   // the second click of a double click
      if(!topicId){ openList(); return; }
      box.__idbClick=setTimeout(function(){ box.__idbClick=null; openList(); }, 260);
    };
    box.ondblclick=function(e){
      e.stopPropagation();
      clearTimeout(box.__idbClick); box.__idbClick=null;
      if(!topicId) return;
      if(window.FGCardBack && FGCardBack.closeMenus) FGCardBack.closeMenus();
      if(leave) leave();
      window.IDBand.openTopicCard(topicId, toast);
    };
  };

  function mountControls(cfg){
    var ids = cfg.ids || {};
    var GAP = cfg.gap || 10;

    function toast(msg){ if(cfg.toast) cfg.toast(msg); }
    function kindNow(){ return typeof cfg.kind==='function' ? cfg.kind() : cfg.kind; }
    function screenActive(){ var s=$(cfg.screenId); return !!(s && s.classList.contains('active')); }

    // ---- identity ----------------------------------------------------------
    function renderIdentity(extra){
      var hide = cfg.hideOrg ? !!cfg.hideOrg() : false;
      if(window.T2TMemberIdentity){
        window.T2TMemberIdentity.fill({wrap:ids.idn, org:ids.idnOrg, logo:ids.idnLogo, name:ids.name}, {hideOrg:hide, orgName:extra && extra.orgName});
        return;
      }
      var m = (window.T2T && window.T2T.getMember) ? window.T2T.getMember() : null;
      var n = $(ids.name);
      if(n && m && m.display_name) n.textContent = m.display_name;
    }

    // ---- row layout --------------------------------------------------------
    function position(){
      var topicWrap=$(ids.topicWrap), kindWrap=$(ids.kindWrap);
      var idn=$(ids.idn), actions=el(cfg.actions), container=el(cfg.container);
      if(!topicWrap || !kindWrap || !actions || !container) return;
      window.IDBand.observeRow(cfg.screenId, position, [topicWrap, idn, actions, container]);
      function row(){ window.IDBand.positionRow({
        container:container, actionsEl:actions, idnEl:idn, gap:GAP,
        fields:[topicWrap, kindWrap], fitLabelId:ids.kindTrigger, fitBaseSize:cfg.fitBaseSize || 36
      }); }
      row();
      syncSublines(false).then(row);
      syncUp();
    }

    // ---- descriptions inside the TOPIC and BOARD cards (Nov 22 2026, Larry) --
    // Drawn by the ONE shared routine (IDBand.paintSublines, above) that the card backs use too, so every ID BAND says the same thing.
    async function syncSublines(force){
      var topicHost=$(ids.topicTrigger), kindHost=$(ids.kindTrigger);
      if(!topicHost || !kindHost) return;
      var id = null;
      try{ id = cfg.topicId ? await cfg.topicId() : null; }catch(e){}
      await window.IDBand.paintSublines(topicHost, kindHost, id, {force:!!force});
    }

    // ---- UP ONE LEVEL (Dec 26 2026, Larry: an arrow to the left of the TOPIC goes back to the parent) --------------------------------------
    // Hidden at MASTER, where there is nothing higher. The parent is read fresh, so a topic that has just been moved goes up to its new home.
    var upBtn=null, upSeq=0;
    async function parentOfTopic(){
      var id = cfg.topicId ? await cfg.topicId() : null;
      if(!id) return null;
      delete treeRows[id];
      var t=await treeTopic(id);
      return (t && t.ancestors.length) ? t.ancestors[t.ancestors.length-1] : null;
    }
    async function syncUp(){
      if(!upBtn) return;
      var mine=++upSeq, p=null;
      try{ p=await parentOfTopic(); }catch(e){}
      if(mine!==upSeq) return;
      upBtn.style.display=p ? 'flex' : 'none';
      if(p){ upBtn.title='Up to '+p.name; upBtn.setAttribute('aria-label',upBtn.title); }
    }
    function wireUp(){
      var wrap=$(ids.topicWrap), trigger=$(ids.topicTrigger);
      if(!wrap || !trigger || !cfg.goToTopic) return;
      if(getComputedStyle(wrap).position==='static') wrap.style.position='relative';
      upBtn=document.createElement('button');
      upBtn.type='button'; upBtn.className='idb-up';
      upBtn.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg>';
      upBtn.style.cssText='display:none;position:absolute;right:100%;top:50%;transform:translateY(-50%);margin-right:8px;width:30px;height:30px;padding:0;align-items:center;justify-content:center;background:#fff;color:#1a3a5c;border:1.5px solid #1a3a5c;border-radius:7px;cursor:pointer;z-index:2';
      upBtn.addEventListener('dblclick', function(e){ e.stopPropagation(); });
      upBtn.addEventListener('click', async function(e){
        e.stopPropagation();
        closeMenus(null);
        try{ var p=await parentOfTopic(); if(p) cfg.goToTopic(p.id); }
        catch(err){ console.error('ID BAND: could not go up', err); toast('Could not go up \u2014 try again.'); }
      });
      wrap.appendChild(upBtn);
      // the TOPIC's name changing means the board moved to another topic
      new MutationObserver(syncUp).observe(trigger, {childList:true, characterData:true, subtree:true});
      syncUp();
    }

    // ---- menus -------------------------------------------------------------
    function closeMenus(exceptId){
      [ids.topicMenu, ids.kindMenu].forEach(function(id){
        var m=$(id);
        if(m && id!==exceptId) m.hidden=true;
      });
    }
    function beforeOpen(menuId){
      closeMenus(menuId);
      if(cfg.closeOthers) cfg.closeOthers(menuId);
    }
    function placeMenu(menu, trigger, minWidth){
      if(menu.parentElement!==document.body) document.body.appendChild(menu);
      if(cfg.prepareMenu) cfg.prepareMenu(menu);
      var r=trigger.getBoundingClientRect();
      menu.style.left=r.left+'px';
      menu.style.top=(r.bottom+4)+'px';
      menu.style.minWidth=Math.max(minWidth, r.width)+'px';
      menu.hidden=false;
      var mr=menu.getBoundingClientRect();
      if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8, window.innerWidth-8-mr.width)+'px';
    }

    // Oct 23 2026 (Larry: "one click to open the topic selector, two clicks to open the back of the card"). ONE rule for both ID BAND fields
    // (TOPIC and, Nov 27 2026, the Board Selector): a single click waits a moment so a second click can cancel it; a double click never
    // opens the list and opens the field's card instead.
    function clickOrDouble(trigger, single, double){
      var DBL_MS=260, clickTimer=null;
      trigger.addEventListener('click', function(e){
        e.stopPropagation();
        if(clickTimer) return;   // the second click of a double click: the dblclick below handles it
        clickTimer=setTimeout(function(){ clickTimer=null; single(); }, DBL_MS);
      });
      trigger.addEventListener('dblclick', function(e){
        e.stopPropagation();
        if(clickTimer){ clearTimeout(clickTimer); clickTimer=null; }
        double();
      });
    }

    // TOPIC -> pyramid
    function wireTopic(){
      var trigger=$(ids.topicTrigger), menu=$(ids.topicMenu);
      if(!trigger || !menu) return;
      var openSeq=0;
      function openPyramid(){
        var seq=++openSeq;
        var tid=cfg.topicId ? cfg.topicId() : null;
        renderTopicTree(menu, {
          topicId:tid,
          ideas:true,
          fallback:function(){ return cfg.getTopic ? cfg.getTopic() : null; },
          onAdded:function(row){
            if(cfg.onTopicAdded) cfg.onTopicAdded(row);
            menu.hidden=true; openPyramid();
          },
          onNavigate:function(id){
            menu.hidden=true;
            if(cfg.goToTopic && (!tid || String(id)!==String(tid)))cfg.goToTopic(id);
          }
        }).then(function(rowEl){
          if(seq!==openSeq) return;   // closed or re-opened while we waited
          if(!menu.firstChild) return;
          placeMenu(menu, trigger, 200);
          if(rowEl && rowEl.scrollIntoView) rowEl.scrollIntoView({block:'center'});
        });
      }
      // A board that already wires its own double-click on the TOPIC box leaves cfg.openTopicCard out: the shared rule still cancels
      // the pending single click for it.
      clickOrDouble(trigger, function(){
        var willOpen=menu.hidden;
        beforeOpen(willOpen ? ids.topicMenu : null);
        if(!willOpen){ openSeq++; menu.hidden=true; return; }
        openPyramid();
      }, function(){
        openSeq++; menu.hidden=true;
        var tid=cfg.topicId ? cfg.topicId() : null;
        if(cfg.openTopicCard && tid) cfg.openTopicCard(tid);
      });
    }

    // BOARD TYPE -> go to that board on the same TOPIC
    function pick(k){
      if(cfg.onPick && cfg.onPick(k)===true) return;
      var here=kindNow();
      if(k.value===here) return;
      // NOTES -> the Notebook. It floats over whatever is showing and never
      // changes the screen, so there is no topic to carry and nothing to RETURN to.
      if(k.value==='NOTEBOOK'){
        if(window.NotebookOpen && window.NotebookOpen.open) window.NotebookOpen.open();
        else toast('The Notebook isn’t available right now.');
        return;
      }
      var topicId = cfg.topicId ? cfg.topicId() : null;
      if(!topicId){ toast('Open a topic first.'); return; }
      if(k.value==='CAST'){
        if(window.CastRoster) window.CastRoster.open(topicId);
        return;
      }
      Promise.resolve(window.IDBand.goToBoard(k.value, topicId)).then(function(ok){
        if(ok===false) toast('Could not open that board.');
      });
    }

    function markActive(){
      var menu=$(ids.kindMenu), now=kindNow(), trig=$(ids.kindTrigger);
      var entry=window.IDBand.kindEntryFor(now), label=window.IDBand.boardName(now);
      if(trig && cfg.setTriggerLabel) trig.textContent=label;
      if(menu) Array.prototype.forEach.call(menu.querySelectorAll('[data-kind]'), function(r){
        r.classList.toggle('active', !!entry && r.getAttribute('data-kind')===entry.value);
      });
    }

    function wireKind(){
      var trigger=$(ids.kindTrigger), menu=$(ids.kindMenu);
      if(!trigger || !menu || !window.IDBand.BOARD_KINDS) return;
      // The rows are the cards under BOARD TYPES (IDBand.loadBoardKinds); drawn again whenever that list changes.
      function drawRows(){
        menu.innerHTML='';
        window.IDBand.BOARD_KINDS.forEach(function(k){
          var row=document.createElement('div');
          row.className=cfg.rowClass;
          row.setAttribute('data-kind', k.value);
          row.textContent=k.label;
          row.addEventListener('click', function(e){
            e.stopPropagation();
            menu.hidden=true;
            pick(k);
          });
          menu.appendChild(row);
        });
        markActive();
      }
      drawRows();
      function onKindsChanged(){
        if(!menu.isConnected && menu.parentElement!==document.body){ document.removeEventListener('fg-board-kinds-changed', onKindsChanged); return; }
        drawRows();
      }
      document.addEventListener('fg-board-kinds-changed', onKindsChanged);
      if(window.IDBand.loadBoardKinds) window.IDBand.loadBoardKinds();
      if(menu.parentElement!==document.body) document.body.appendChild(menu);
      markActive();
      // One click opens the Board Type list; two clicks open the card of the board you are on (controls/board-type-card.js).
      clickOrDouble(trigger, function(){
        var willOpen=menu.hidden;
        if(willOpen && window.IDBand.loadBoardKinds) window.IDBand.loadBoardKinds();   // picks up any change made under BOARD TYPES, quietly
        beforeOpen(willOpen ? ids.kindMenu : null);
        if(willOpen){ markActive(); placeMenu(menu, trigger, 120); }
        else menu.hidden=true;
      }, function(){
        menu.hidden=true;
        if(window.T2TBoardTypeCard) T2TBoardTypeCard.open(kindNow());
      });
      if(window.T2TBoardTypeCard) T2TBoardTypeCard.watch(trigger);   // the field wears its card's color
      var caret=$(ids.kindCaret);
      if(caret) caret.onclick=function(e){ e.stopPropagation(); trigger.click(); };
    }

    // RETURN -> back to the board recorded when we left it
    function wireReturn(){
      var btn=$(ids.ret);
      if(!btn) return;
      btn.addEventListener('click', function(){
        if(!window.IDBand.jumpToRecorded()) toast('Nothing to return to yet');
      });
      if(window.IDBand.paintReturn) window.IDBand.paintReturn();   // a board opened after a LINK jump shows its RETURN arrow in the link's color
    }

    wireTopic();
    wireUp();
    wireKind();
    wireReturn();
    FGPopup.lists([ids.topicMenu, ids.kindMenu], function(){ closeMenus(null); });
    window.addEventListener('resize', function(){ if(screenActive()) position(); });
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(function(){ if(screenActive()) position(); });
    }
    window.addEventListener('t2t:member-loaded', function(){ renderIdentity(); });

    // Dec 30 2026: the line under the TOPIC name follows the name, however the screen was reached (it could keep the last screen's words).
    var named=$(ids.topicTrigger);
    if(named && window.MutationObserver) new MutationObserver(function(){ setTimeout(function(){ syncSublines(false); }, 0); }).observe(named, {childList:true, characterData:true, subtree:true});

    return { position:position, renderIdentity:renderIdentity, closeMenus:closeMenus, markActive:markActive, refreshSublines:function(){ return syncSublines(true); } };
  }

  window.IDBand.mountControls = mountControls;
})();
