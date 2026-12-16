/* ============================================================
   idea-storyboard-people.js -- T2T Field Guide - IDEA STORYBOARD (9710)
   PEOPLE + ROLES. Who is on a card or project: member-initials caching, the effective-primary-person resolution engine, assigned/notes/lock badges, the Cast/Team roster editor, per-card role management, the people-picker dropdown, and the printable Call Sheet.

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

  var _sboardAssignedCache = {};
  var _sboardAssignedFetchInFlight = {};
  async function _sboardEnsureMemberInitials(uids){
    var missing=[], seen={};
    (uids||[]).forEach(function(uid){
      if(!uid || _sboardAssignedCache[uid] || _sboardAssignedFetchInFlight[uid] || seen[uid]) return;
      seen[uid]=true; missing.push(uid);
    });
    if(!missing.length) return false;
    missing.forEach(function(uid){ _sboardAssignedFetchInFlight[uid]=true; });
    var _sb=T().sb;
    if(!_sb){ missing.forEach(function(uid){ delete _sboardAssignedFetchInFlight[uid]; }); return false; }
    try{
      // CAST Phase 2 (Sept 22 2026): people_by_ids covers members AND
      // Cast people (non-members), so a non-member's initials show on
      // the card front the same way a member's do.
      var res=await _sb.rpc('people_by_ids', {p_ids: missing});
      if(!res.error && res.data){
        res.data.forEach(function(m){ _sboardAssignedCache[m.user_id]={name:m.name||'', initials:(m.initials||'').toUpperCase()}; });
      }
    }catch(e){}
    missing.forEach(function(uid){ delete _sboardAssignedFetchInFlight[uid]; });
    return true;
  }
  // Legacy path -- still feeds the badge for any card nobody has starred
  // a primary doer on yet via the 👥 button (see _sboardCardPrimaryCache/
  // _sboardEnsureCardPrimary below, which is now the primary source).
  function _sboardEnsureAssignedInitials(rows){
    var uids=(rows||[]).map(function(r){ return r&&r.assigned_user_id; }).filter(Boolean);
    return _sboardEnsureMemberInitials(uids);
  }

  // Primary doer (Session 234, Aug 21) -- who the 👥 dropdown's star is
  // on for a given card. Cache is keyed by "cardType:cardId" -- Session
  // 234's extension to Briefing Cards (via the T2TStoryboard bridge) means
  // this cache can hold entries for more than one card_roles.card_type at
  // once, and a compound key keeps them from ever colliding even though
  // idea/briefing_card ids come from separate uuid columns already.
  // Aug 28 2026: the old is_primary-only fetch/lookup pair that used to
  // live here (_sboardEnsureCardPrimaryRaw/_sboardCardPrimaryUidRaw) was
  // replaced outright by the tacit-assignment resolver just below, which
  // does everything the old pair did plus the two new rules -- nothing
  // else called them by name, so they're gone rather than kept as a
  // second, now-redundant path. _sboardCardPrimaryCache/_sboardCpKey stay:
  // (the manual star toggle that used them was retired Oct 24 2026) --
  // stale entry after a manual star/unstar.
  var _sboardCardPrimaryCache = {};
  function _sboardCpKey(cardType, cardId){ return (cardType||'idea')+':'+cardId; }

  // --- Tacit assignment (Aug 28 2026) -----------------------------------
  // Larry's Session 235 idea, greenlit and built this session: "not
  // assigning a specific person is a tacit assignment to the person at
  // the next higher level." Two rules layer on top of the explicit ★
  // above, and an explicit ★ always wins over both:
  //   1. A card whose Call Sheet has exactly one person on it (any role,
  //      nobody starred) needs no manual tap -- see _csAutoPrimaryIfSolo
  //      further down, which actually writes is_primary=true the moment
  //      a card's roster narrows to one, same as if that star got tapped
  //      by hand. That covers the "one person -> PRIMARY" half.
  //   2. A card with NOBODY on its own Call Sheet inherits whichever
  //      primary its nearest ancestor resolves to -- walking up an Idea
  //      Header's own parent chain (ideas.cluster_id) as many levels as
  //      it takes, all the way to the top ("FIELD GUIDE > CONTENT >
  //      DREAM PHASE", Larry's own example) if that's what it takes to
  //      find someone. This half is display-only: it never writes a
  //      card_roles row onto the empty card (that person isn't actually
  //      on that card's own Cast) -- it only feeds the corner badge and
  //      the board's Team/person filter, the same two things the ★
  //      already fed. A level with two-or-more people and nobody starred
  //      is left alone (ambiguous -- needs a human pick) and the climb
  //      stops there rather than reaching past it.
  // Briefing Cards don't nest under their own Headers the way Idea/Plan
  // cards do (they're a flat list -- see briefing-board.js), so rule 2
  // instead climbs the Idea Header a Briefing Card was spun off from
  // (its source_header_id), when it has one.
  var _sboardEffPrimaryCache = {};
  var _sboardEffPrimaryInFlight = {};
  function _sboardEffKey(cardType, cardId){ return (cardType||'idea')+':'+cardId; }
  // Any card_roles roster change anywhere (add/remove/role-edit/star)
  // can change what a *different*, already-cached card ought to inherit
  // -- e.g. starring someone on a Header should immediately cascade to
  // every child card that was climbing up to it. Rather than track that
  // dependency graph, the whole effective-primary cache is cheap to
  // rebuild (one batched query per screen's worth of visible cards), so
  // every mutation just clears it outright and lets the next render
  // re-warm it.
  function _sboardInvalidateEffPrimary(){ _sboardEffPrimaryCache={}; _sboardEffPrimaryInFlight={}; _sboardUnhookerCache={}; _sboardUnhookerChainCache={}; _sboardUnhookerTopCache={}; _sboardUnhookerInFlight={}; }
  // Nov 3 2026 (Larry): who can unhook a Hang Up -- see _sboardEnsureUnhooker below.
  var _sboardUnhookerCache = {};
  var _sboardUnhookerChainCache = {};
  var _sboardUnhookerTopCache = {};   // Nov 3 2026: the owner of the topmost row above a card: the supreme Key Stakeholder, who can always move it
  var _sboardUnhookerInFlight = {};

  // Aug 29 2026 -- small fixed-size worker pool so a large batch of async
  // jobs (the ancestor climbs below, when a board's worth of empty cards
  // all need one at once) runs several at a time instead of either fully
  // sequential (slow) or fully unbounded parallel (opens as many
  // concurrent requests as there are jobs -- fine for a few dozen, but
  // thousands of them at once blows past what the browser allows and
  // throws "Failed to fetch" for the overflow). Returns results in the
  // same order as items, same shape as Promise.all(items.map(worker)).
  function _sboardRunLimited(items, limit, worker){
    return new Promise(function(resolve){
      var results=new Array(items.length);
      var next=0, running=0, done=0;
      if(!items.length){ resolve(results); return; }
      function launch(){
        while(running<limit && next<items.length){
          (function(i){
            running++;
            Promise.resolve(worker(items[i], i)).then(function(val){
              results[i]=val;
            }).catch(function(){
              results[i]=null;
            }).then(function(){
              running--; done++;
              if(done===items.length){ resolve(results); } else { launch(); }
            });
          })(next);
          next++;
        }
      }
      launch();
    });
  }

  // One query, every requested card_id's full Cast (not just the starred
  // row) -- reduced to {starred: uid|null, people: [uid,...]} per card so
  // the "exactly one" / "nobody" / "ambiguous" cases below can tell apart
  // without a second round trip for the common cases.
  //
  // Sept 21 2026, Larry (Master BB, "Voice Input" card): the front-of-card
  // badge/"starred" signal below now reads role==='primary' (the
  // accountable person -- "PRIMARY is the person responsible... the
  // first person identified"), not card_roles.is_primary (the ★ Primary
  // Doer star, "a job assigned by the PRIMARY"). Those two were
  // deliberately split Sept 12 2026 so they could differ (a card can have
  // an accountable PRIMARY and a separate ★ Doer actually executing), but
  // the card-front badge itself was still wired to the star -- this
  // flips it to read PRIMARY instead, per Larry's explicit call. The ★
  // star itself is untouched everywhere else (roster list "★ DOER" tag,
  // toggle button, Call Sheet) -- still a real, separate marker, it just
  // no longer drives the front-of-card initials. role='primary' already
  // carries the same "at most one per card" guarantee is_primary used to
  // (see _csSaveRole/_csPriorPrimaryToStakeholder), so every downstream
  // "exactly one / nobody / ambiguous" case below, and the climb-to-
  // parent-project fallback, keeps working unchanged -- just fed a
  // different definition of "who's starred."
  async function _sboardFetchRoleSummaries(cardType, ids){
    var out={};
    (ids||[]).forEach(function(id){ out[id]={starred:null, people:[], roles:{}}; });
    var _sb=T().sb;
    if(!_sb || !ids || !ids.length) return out;
    // Aug 29 2026 fix: this used to be one .in('card_id', ids) call built
    // from every idea in the whole account -- fine at small scale, but
    // once a traveler's library grows into the thousands (bookmarks
    // piles, etc., not just the board actually on screen) the id list
    // makes a request URL far past what Supabase's API gateway accepts.
    // That request was failing outright, and because both the try/catch
    // here and the .error check above swallow it silently, every card in
    // the batch fell back to the empty-summary default -- which is what
    // was emptying corner-badge initials board-wide: not a data problem,
    // a request-too-large problem. Chunking keeps each request's id list
    // small enough to always succeed; running the chunks in parallel
    // keeps this just as fast as the single call was meant to be.
    // Nov 26 2026 (Larry: slow board loading): a board-wide request asks for
    // the whole short list of roles at once instead of one list per 200 cards.
    if(ids.length>400){
      try{
        var from=0, PAGE=1000;
        while(from<100000){
          var all=await _sb.from('card_roles').select('card_id,user_id,role').eq('card_type',cardType).order('id',{ascending:true}).range(from, from+PAGE-1);
          if(all.error || !all.data) break;
          all.data.forEach(function(r){ _sboardAddRole(out, r); });
          if(all.data.length<PAGE) break;
          from+=PAGE;
        }
      }catch(e){}
      return out;
    }
    var CHUNK=200;
    var chunks=[];
    for(var i=0;i<ids.length;i+=CHUNK){ chunks.push(ids.slice(i,i+CHUNK)); }
    try{
      var results=await Promise.all(chunks.map(function(chunk){
        return _sb.from('card_roles').select('card_id,user_id,role').eq('card_type',cardType).in('card_id', chunk);
      }));
      results.forEach(function(res){
        if(!res.error && res.data) res.data.forEach(function(r){ _sboardAddRole(out, r); });
      });
    }catch(e){}
    return out;
  }
  function _sboardAddRole(out, r){
    var bucket=out[r.card_id]; if(!bucket) return;
    if(r.role==='primary') bucket.starred=r.user_id;
    if(bucket.people.indexOf(r.user_id)===-1){ bucket.people.push(r.user_id); bucket.roles[r.user_id]=r.role; }
  }

  // A card's parent and owner, read from the cards already in hand. The
  // database is asked only about a card this screen has not downloaded.
  // (Nov 26 2026: asking it every time meant tens of thousands of requests
  // after each board load.)
  function _sboardHeldRow(id){
    return (typeof _sboardAllRowsById!=='undefined' && _sboardAllRowsById[id]) || null;
  }
  var _sboardParentAsking={};   // id -> the question already on its way
  // Dec 16 2026 (Larry: speed up the task board): the parent and owner of every card above a set of cards, asked for in ONE request
  // (database function ancestor_links), so a climb does not ask one level at a time. Answers are kept for 30 seconds only.
  var _sboardLinked={};
  async function _sboardPrimeAncestors(ids){
    var seen={}, list=[];
    var add=function(id){ if(id && !seen[id]){ seen[id]=true; list.push(id); } };
    _sboardWithHeldAncestors(ids).forEach(add);
    try{
      var res=await T().sb.rpc('ancestor_links', {p_ids:ids});
      if(!res.error && res.data) res.data.forEach(function(r){
        var link={cluster_id:r.cluster_id, user_id:r.user_id};
        _sboardLinked[r.id]=link; add(r.id);
        setTimeout(function(){ if(_sboardLinked[r.id]===link) delete _sboardLinked[r.id]; }, 30000);
      });
    }catch(e){ console.warn('could not read the cards above; asking one at a time', e); }
    return list;
  }
  async function _sboardParentRow(id){
    var held=_sboardHeldRow(id) || _sboardLinked[id];
    if(held) return {data:held, error:null};
    if(!_sboardParentAsking[id]){
      var done=function(){ delete _sboardParentAsking[id]; };
      _sboardParentAsking[id]=Promise.resolve(T().sb.from('ideas').select('cluster_id,user_id').eq('id',id).maybeSingle());
      _sboardParentAsking[id].then(done, done);
    }
    return _sboardParentAsking[id];
  }
  // The given cards plus every card above them that is already in hand.
  function _sboardWithHeldAncestors(ids){
    var seen={}, list=[];
    (ids||[]).forEach(function(id){
      var cur=id, guard=0;
      while(cur && !seen[cur] && guard<25){
        guard++; seen[cur]=true; list.push(cur);
        var held=_sboardHeldRow(cur);
        cur=held ? held.cluster_id : null;
      }
    });
    return list;
  }

  // Sept 9 2026, Larry: when a card has more than one person on its Call
  // Sheet and nobody's starred a Primary, stop leaving the corner badge
  // blank -- default to whoever sits at the top of that same roster the
  // Call Sheet screen shows (see CS_ROLE_ORDER below: Stakeholder before
  // Cast Member, etc.), so the badge always shows someone at a glance.
  // Purely a fallback guess -- starring someone by hand on the Call Sheet
  // screen still overrides this immediately, same as it always has.
  // Sept 14 2026: 'team' (real edit access on this card) ranks ahead of
  // the plain 'cast_member' default (on the roster, no standing) -- see
  // CS_ROLE_ORDER below for the full Cast/Team split.
  var _sboardRoleRankOrder = ['stakeholder','primary','team','cast_member','facilitator','facilitator_qualified'];
  function _sboardTopRosterUid(summary){
    var people=(summary&&summary.people)||[];
    if(!people.length) return null;
    var roles=(summary&&summary.roles)||{};
    var best=people[0], bestRank=_sboardRoleRankOrder.indexOf(roles[best]);
    if(bestRank<0) bestRank=_sboardRoleRankOrder.length;
    for(var i=1;i<people.length;i++){
      var r=_sboardRoleRankOrder.indexOf(roles[people[i]]);
      if(r<0) r=_sboardRoleRankOrder.length;
      if(r<bestRank){ best=people[i]; bestRank=r; }
    }
    return best;
  }

  // Walks a single Idea row's own cluster_id chain, one level per await,
  // until a level resolves (starred, or exactly one person) or there's
  // nowhere higher left to go. Every id visited along the way gets the
  // same final answer cached (they all share it by definition), so a
  // second card climbing through the same empty Sub-header/Header later
  // this session is an instant cache hit rather than a re-climb. Capped
  // at 25 levels as a sanity guard -- no real board nests anywhere close
  // to that deep.
  async function _sboardClimbForPrimary(startCardId, known){
    var _sb=T().sb;
    var cardId=startCardId, visited=[], guard=0, resolved=null, topOwner=null;
    // Nov 8 2026 (Larry): "There should never be an unassigned person, once a topic is identified." The MASTER person is ALWAYS the actual member, and every
    // child spawns from that person -- so reaching the top of the chain with nobody named resolves to the owner of the topmost row, never to nobody.
    while(cardId && guard<25){
      guard++;
      var key=_sboardEffKey('idea', cardId);
      if(_sboardEffPrimaryCache.hasOwnProperty(key)){ resolved=_sboardEffPrimaryCache[key]; break; }
      visited.push(cardId);
      var s=(known && known[cardId]) || (await _sboardFetchRoleSummaries('idea', [cardId]))[cardId] || {starred:null,people:[]};
      if(s.starred){ resolved=s.starred; break; }
      if(s.people.length===1){ resolved=s.people[0]; break; }
      if(s.people.length>1){ resolved=_sboardTopRosterUid(s); break; } // several people here and none starred -- the top of this level's roster, never nobody
      if(!_sb){ resolved=null; break; }
      var row=await _sboardParentRow(cardId);
      if(!row.error && row.data && row.data.user_id) topOwner=row.data.user_id;
      var parentId=(!row.error && row.data)?row.data.cluster_id:null;
      if(!parentId){ resolved=topOwner||null; break; } // top of the chain -- nobody named anywhere above, so the MASTER member (the owner of the topmost row)
      cardId=parentId;
    }
    visited.forEach(function(id){ _sboardEffPrimaryCache[_sboardEffKey('idea',id)]=resolved; });
    return resolved;
  }

  // Batched entry point -- same shape as the plain is_primary-only fetch
  // above, now layered with both tacit-assignment rules.
  // sourceHeaderIdByCardId is Briefing Board's own map of
  // {cardId: sourceHeaderId}; ignored (and unnecessary) for cardType
  // 'idea', which climbs its own rows directly.
  async function _sboardEnsureEffectivePrimaryRaw(cardType, ids, sourceHeaderIdByCardId){
    cardType=cardType||'idea';
    var need=[];
    (ids||[]).forEach(function(id){
      var key=_sboardEffKey(cardType,id);
      if(id && !_sboardEffPrimaryCache.hasOwnProperty(key) && !_sboardEffPrimaryInFlight[key]) need.push(id);
    });
    if(!need.length) return false;
    need.forEach(function(id){ _sboardEffPrimaryInFlight[_sboardEffKey(cardType,id)]=true; });
    // For idea cards, ask about every level above them in the same request.
    var summaries=await _sboardFetchRoleSummaries(cardType, cardType==='idea' ? _sboardWithHeldAncestors(need) : need);
    var climbNeeded=[], toWarm=[];
    need.forEach(function(id){
      var s=summaries[id]||{starred:null,people:[]};
      var key=_sboardEffKey(cardType,id);
      if(s.starred){ _sboardEffPrimaryCache[key]=s.starred; toWarm.push(s.starred); }
      else if(s.people.length===1){ _sboardEffPrimaryCache[key]=s.people[0]; toWarm.push(s.people[0]); }
      else if(s.people.length>1){
        var _topUid=_sboardTopRosterUid(s);
        _sboardEffPrimaryCache[key]=_topUid;
        if(_topUid) toWarm.push(_topUid);
      }
      else { climbNeeded.push(id); }
    });
    // Aug 29 2026 fix: these used to climb one card at a time (await
    // inside a plain for-loop) -- harmless for a handful of cards, but
    // once hundreds/thousands of cards need the tacit-assignment climb at
    // once (see _sboardFetchRoleSummaries above), doing them one at a
    // time meant several minutes of sequential network round trips before
    // the last card's badge ever appeared. Every climb here is a read
    // with no side effects, so running a bounded number together at once
    // is safe -- and siblings sharing an ancestor still short-circuit off
    // each other via _sboardEffPrimaryCache as soon as the first one
    // resolves it.
    //
    // Same day, caught minutes later: firing ALL of them at once
    // (Promise.all over the full list, unbounded) is what actually
    // shipped first -- fine for a normal board, but with a few thousand
    // cards needing a climb simultaneously it opens a few thousand
    // concurrent requests at once, which blows past what the browser
    // allows and throws "TypeError: Failed to fetch" for the overflow
    // (and can leave the board stuck on Loading). A small fixed pool
    // (_sboardRunLimited) gets the same speed for a normal-size climb
    // batch while capping how many requests are ever in flight together.
    if(climbNeeded.length){
      var known=null;
      if(cardType==='idea') known=summaries;
      else{
        var startIds=climbNeeded.map(function(id){ return sourceHeaderIdByCardId && sourceHeaderIdByCardId[id]; }).filter(Boolean);
        if(startIds.length) known=await _sboardFetchRoleSummaries('idea', await _sboardPrimeAncestors(startIds));
      }
      var climbResults=await _sboardRunLimited(climbNeeded, 20, function(id){
        var startId = (cardType==='idea') ? id : ((sourceHeaderIdByCardId && sourceHeaderIdByCardId[id]) || null);
        return startId ? _sboardClimbForPrimary(startId, known) : Promise.resolve(null);
      });
      climbNeeded.forEach(function(id, idx){
        var val=climbResults[idx];
        _sboardEffPrimaryCache[_sboardEffKey(cardType,id)]=val;
        if(val) toWarm.push(val);
      });
    }
    if(toWarm.length) await _sboardEnsureMemberInitials(toWarm);
    need.forEach(function(id){ delete _sboardEffPrimaryInFlight[_sboardEffKey(cardType,id)]; });
    return true;
  }
  function _sboardEffectivePrimaryUidRaw(cardType, cardId){
    var key=_sboardEffKey(cardType||'idea', cardId);
    return _sboardEffPrimaryCache.hasOwnProperty(key) ? _sboardEffPrimaryCache[key] : undefined;
  }

  // Nov 3 2026 (Larry): whoever must answer a nag-up (a Hang Up, or a card
  // that needs a VISION) is the KEY STAKEHOLDER, the PRIMARY of the topic
  // above. The card's own PRIMARY stays as is, and the same person may
  // appear twice ("get your butt working on this"), so nothing is skipped.
  // Climbs from the topic the card sits in, one level at a time, to the
  // first PRIMARY; nobody anywhere above means the top of the ladder (no
  // second initial). Same per-level rule as the primary climb above:
  // starred, else the one person, else the top of the roster. Read-only,
  // cached per card, cleared with the effective-primary cache.
  async function _sboardEnsureUnhooker(cardIds, startHeaderIdByCardId){
    var need=[];
    (cardIds||[]).forEach(function(id){
      if(id && startHeaderIdByCardId && startHeaderIdByCardId[id] && !_sboardUnhookerCache.hasOwnProperty(id) && !_sboardUnhookerInFlight[id]) need.push(id);
    });
    if(!need.length) return false;
    need.forEach(function(id){ _sboardUnhookerInFlight[id]=true; });
    var _sb=T().sb;
    var toWarm=[];
    // Nov 3 2026 (Larry): the climb no longer stops at the first stakeholder. It keeps going to the top of the topic, collecting the whole
    // LINE a Hang Up can be passed up (nearest stakeholder first, the person at the top last; the same person twice in a row counts once).
    var known=await _sboardFetchRoleSummaries('idea', await _sboardPrimeAncestors(need.map(function(id){ return startHeaderIdByCardId[id]; })));
    var results=await _sboardRunLimited(need, 5, async function(id){
      var cur=startHeaderIdByCardId[id], guard=0, chain=[], top=null;
      while(cur && guard<25 && _sb){
        guard++;
        var s=known[cur] || (await _sboardFetchRoleSummaries('idea', [cur]))[cur] || {starred:null,people:[]};
        var uid=s.starred || (s.people.length===1 ? s.people[0] : (s.people.length>1 ? _sboardTopRosterUid(s) : null));
        if(uid && chain[chain.length-1]!==uid) chain.push(uid);
        var row=await _sboardParentRow(cur);
        if(!row.error && row.data && row.data.user_id) top=row.data.user_id;
        cur=(!row.error && row.data) ? row.data.cluster_id : null;
      }
      chain.top=top;
      return chain;
    });
    need.forEach(function(id, idx){
      var chain=results[idx]||[];
      _sboardUnhookerChainCache[id]=chain;
      _sboardUnhookerTopCache[id]=chain.top||null;
      if(chain.top) toWarm.push(chain.top);
      _sboardUnhookerCache[id]=chain[0]||null;
      chain.forEach(function(u){ toWarm.push(u); });
      delete _sboardUnhookerInFlight[id];
    });
    if(toWarm.length) await _sboardEnsureMemberInitials(toWarm);
    return true;
  }
  function _sboardUnhookerUidRaw(cardId){
    return _sboardUnhookerCache.hasOwnProperty(cardId) ? _sboardUnhookerCache[cardId] : undefined;
  }
  // The owner of the topmost row above the card (the supreme Key Stakeholder), or null/undefined.
  function _sboardUnhookerTopRaw(cardId){ return _sboardUnhookerTopCache.hasOwnProperty(cardId) ? _sboardUnhookerTopCache[cardId] : undefined; }
  // The whole line above the card, nearest stakeholder first (empty list = nobody above; undefined = not fetched yet).
  function _sboardUnhookerChainRaw(cardId){
    return _sboardUnhookerChainCache.hasOwnProperty(cardId) ? _sboardUnhookerChainCache[cardId] : undefined;
  }

  // Idea Board's own convenience wrappers -- unchanged signatures, every
  // existing call site in this file/session.js keeps working as-is. Now
  // routed through the tacit-assignment resolver above instead of the
  // plain is_primary-only cache.
  async function _sboardEnsureCardPrimary(rows){
    var ids=(rows||[]).map(function(r){ return r&&r.id; }).filter(Boolean);
    return _sboardEnsureEffectivePrimaryRaw('idea', ids);
  }
  function _sboardCardPrimaryUid(item){
    if(!item) return '';
    var uid=_sboardEffectivePrimaryUidRaw('idea', item.id);
    return uid || item.assigned_user_id || '';
  }
  function _sboardAssignedBadgeHTML(item){
    // Aug 28 2026, Larry: "if initials are on the front, someone has
    // clearly been assigned" -- a card can legitimately show nobody's
    // OWN Call Sheet is empty and still display an inherited primary
    // from up the chain (see the tacit-assignment block above), which
    // read as a contradiction/bug to him. This per-card switch (on the
    // assignment screen) lets him force the front blank on a specific
    // card without touching who resolves as primary underneath -- the
    // resolution itself, and everything that depends on it (filtering,
    // the Call Sheet screen), is untouched; only this one badge is
    // suppressed.
    // Oct 6 2026, Larry: "Assignment and seeing initials on the front are a member choice. Defaults are our choice.
    // Default is no initials on the front of ideas cards whether in SEA or BLUE SKY." So an Idea card shows its
    // PRIMARY's initials only when a member opted in (ideas.show_primary_badge = true, set by the eye in the TEAM
    // list or the Call Sheet's Initials ON). Nothing opted in = nothing shown; no bulk change to old rows needed.
    // Oct 11 2026 (Larry, Plan card corners): on a PLAN board the PRIMARY shows in the upper right by default (a plan step with an owner
    // should say so); the eye still wins -- an explicit OFF is stored as false, only never-touched (null) cards get the plan default.
    var _sbPlanDefault=(typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard && item && item.show_primary_badge==null);
    if(!item || (!item.show_primary_badge && !_sbPlanDefault)) return '';
    // Aug 29 2026, Larry: a board-wide master switch (Utility -> Preferences
    // -> Initials) -- "if I am the only person on the project, there is no
    // need to have initials on any cards." Lives on the project's own root
    // row (ideas.hide_all_initials, same pattern as logo_url/hide_primary_badge)
    // so it's scoped to the current project, not every project account-wide.
    // Checked here rather than only at fetch time so it takes effect the
    // moment it's flipped, without needing a fresh page load.
    var _sbProjRow=_sboardCurrentProjectRow();
    if(_sbProjRow && _sbProjRow.hide_all_initials) return '';
    // Nov 26 2026 (Larry: "People is a feature first, before it is used anywhere"): People off = no initials on the card.
    if(window.FGCardOptions && !FGCardOptions.isOnWords(item.features,'people','idea')) return '';
    var uid=_sboardCardPrimaryUid(item);
    if(!uid) return '';
    var m=_sboardAssignedCache[uid];
    if(!m) return ''; // not fetched yet this pass -- next re-render (see _sboardEnsureCardPrimary/_sboardEnsureAssignedInitials) fills it in
    return '<div class="sb-person-badge" title="'+_sboardEsc(m.name||'')+'">'+_sboardEsc(m.initials||'')+'</div>';
  }
  // Priority badge, Sept 22 2026 -- Larry, Master BB (DOING): "ADD
  // H-M-L priorities like on BB to the back of the Idea cards with
  // option to show on front of cards." Same values, same colors as the
  // Briefing Board's own badge -- reads PRI_COLOR/PRI_TEXT straight from
  // briefing-board-ops.js (loaded on every page, shared global scope) so
  // there's exactly one place those colors are defined. Top-left corner:
  // the one spot on an Idea tile nothing else claims (on PLAN boards the
  // step number sits there, so the badge steps right of it -- see
  // .sb-pri-badge.sb-pri-after-order). ideas.front_hidden ('priority' in the list) is the
  // per-card "show on front" switch on the back of the card.
  function _sboardPriorityBadgeHTML(item){
    if(!item || !item.priority || (window.FGCardBackOptions && FGCardBackOptions.isBackOnly(item.front_hidden,'priority'))) return '';
    if(window.FGCardOptions && !FGCardOptions.isOnWords(item.features,'priority','idea')) return '';   // Priority off = no badge on the card
    var bg=(typeof PRI_COLOR!=='undefined' && PRI_COLOR[item.priority]) || '#9c8b73';
    var fg=(typeof PRI_TEXT!=='undefined' && PRI_TEXT[item.priority]) || '#fff';
    var cls='sb-pri-badge'+((typeof _sboardIsPlanBoard!=='undefined' && _sboardIsPlanBoard)?' sb-pri-after-order':'');
    return '<span class="'+cls+'" title="Priority '+_sboardEsc(item.priority)+'" style="background:'+bg+';color:'+fg+'">'+_sboardEsc(item.priority)+'</span>';
  }
  // PLAN step time, Oct 11 2026 (Larry, Plan card corners): lower right corner of a plan step shows its time plainly ("1 day", "2 days");
  // upper right is the PRIMARY. The card named ETC is the plan total -- it sums its siblings' times, so the word ETC lives on one card only.
  function _sboardParseStepDays(txt){
    var t=String(txt||'').toLowerCase().replace(/\u00bd/g,' .5').replace(/\u00bc/g,' .25').replace(/\u00be/g,' .75');
    var m=t.match(/(\d*\.?\d+(?:\s*\.\d+)?)\s*(?:-|to|\u2013)?\s*(\d*\.?\d+(?:\s*\.\d+)?)?\s*day/);
    if(!m){ var h=t.match(/^\s*(\.\d+)\s*day/); if(!h) return null; m=[null,h[1],null]; }
    var num=function(x){ return x==null?null:parseFloat(String(x).replace(/\s+/g,'')); };
    var a=num(m[1]), b=num(m[2]);
    if(a==null||isNaN(a)) return null;
    return {lo:a, hi:(b==null||isNaN(b))?a:b};
  }
  function _sboardFmtDays(n){
    var whole=Math.floor(n+1e-9), frac=Math.round((n-whole)*4)/4, fs={0:'',0.25:'\u00bc',0.5:'\u00bd',0.75:'\u00be',1:''};
    if(frac===1){ whole+=1; frac=0; }
    return (whole||!fs[frac]?String(whole):'')+fs[frac];
  }
  function _sboardFmtDayRange(lo,hi){
    var a=_sboardFmtDays(lo), b=_sboardFmtDays(hi);
    var one=(a===b)?a:a+'-'+b;
    return one+((a===b && (a==='1'||a==='\u00bd'||a==='\u00bc'||a==='\u00be'))?' day':' days');
  }
  // Oct 25 2026 (Larry: when a topic is checked completed in the topic selector, "add a green check to the appropriate named
  // headers") -- on any board that is not a PLAN board, a header whose own done flag is set (the same ideas.step_done the
  // selector's box writes) wears the same big green check. Callers pass asHeader=true from the header tiles only, so ordinary
  // cards on these boards are untouched. PLAN boards keep their existing behavior below.
  function _sboardStepTimeBadgeHTML(item, asHeader){
    if(item && asHeader && item.step_done && (typeof _sboardIsPlanBoard==='undefined' || !_sboardIsPlanBoard)){
      return '<div class="sb-step-done" title="Completed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#2e9e5b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
    }
    if(!item || typeof _sboardIsPlanBoard==='undefined' || !_sboardIsPlanBoard) return '';
    var label=String(item.subject||item.text_content||item.idea_text||'').trim();
    var txt=String(item.step_time||'').trim();
    var doneMark='';
    if(/^etc\b/i.test(label)){
      var lo=0, hi=0, any=false, steps=0, stepsDone=0;
      for(var id in _sboardAllRowsById){
        var r=_sboardAllRowsById[id];
        if(!r || r.id===item.id || r.cluster_id!==item.cluster_id) continue;
        var d=_sboardParseStepDays(r.step_time);
        if(d){ lo+=d.lo; hi+=d.hi; any=true; }
        // Oct 12 2026 -- plan progress: a step with a time estimate is a real work step (same rule the BB PLAN n/m marker uses).
        if(String(r.step_time||'').trim()){ steps++; if(r.step_done) stepsDone++; }
      }
      if(!any && !steps) return '';
      txt=any?_sboardFmtDayRange(lo,hi):'';
      if(steps) txt+=(txt?' · ':'')+stepsDone+'/'+steps+' done';
    }
    // Oct 12 2026 (Larry: "a giant checkmark on the step completed") -- a finished PLAN step wears a big green check over a
    // softened face. step_done is set by the database when the step's BB card reaches DONE, or by hand from the card back.
    // pointer-events:none so clicks pass straight through to the card; z-index sits under the time badge so the time stays readable.
    if(item.step_done && !/^etc\b/i.test(label)){
      doneMark='<div class="sb-step-done" title="Step done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#2e9e5b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
    }
    // Oct 12 2026 (Larry): a step's own time shows on the face only when its eye is on (default off); the ETC total card always shows.
    if(!/^etc\b/i.test(label) && !item.show_time_front) txt='';
    if(!txt) return doneMark;
    return doneMark+'<div class="sb-step-time" title="Time for this step">'+_sboardEsc(txt)+'</div>';
  }
  function _sboardNotesBadgeHTML(item){
    if(!item || !item.notes || !item.notes.trim()) return '';
    return '<div class="sb-notes-badge fg-flag-front-tap" data-fg-hide="notes" title="Has notes">✏️</div>';
  }
  // Lock badge, Aug 15 2026 -- previously an ad-hoc top-right icon built
  // separately in _sboardMakeTile/_sboardMakeHeaderStackTile; centralized
  // here so it's just another signal-flag-style helper, matching
  // _sboardNotesBadgeHTML above. Larry: "is the LOCK not just another
  // FLAG? ... all signal flags are added to the lower left corner."
  function _sboardLockBadgeHTML(item){
    return window.FGLockRules ? FGLockRules.badge(item, 'sb-lock-badge') : '';   // solid on the card that is locked, faded below it
  }
  // Shared bottom-left signal cluster wrapper, Aug 15 2026 -- Larry
  // caught the fixed-offset version leaving a stranded gap whenever a
  // card was missing one of Lock/Notes/Link (e.g. a header with only
  // Lock + one Signal Flag showed the flag stuck halfway across the
  // card, at its old fixed left:44 spot, instead of snug against Lock).
  // Every call site below now asks for exactly the badges it wants
  // (matching what each one showed before this refactor -- this is a
  // positioning fix, not a new-content change) and gets them back
  // packed together with no dead space, wrapped in one .sb-signal-row
  // div so they're positioned as a single unit.
  function _sboardSignalRowHTML(item, include){
    include = include || {};
    var parts = '';
    // Oct 8 2026 (Larry: "Eye, tooltips, TEAM") -- the slashed eye on the Blue Sky card back now works: a key in front_hidden means
    // that option is back-only, so its badge is left off the face. Same comma list the Briefing Card uses (card-back-options.js).
    // Default (null) = shows on the face, exactly as before. Links handle their own 'links' key in _sboardLinkBadgeHTML.
    var _bo=function(k){
      var h=item && item.front_hidden; if(!h) return false;
      return String(h).split(',').map(function(x){ return x.trim(); }).indexOf(k)>=0;
    };
    // A feature switched off is seen nowhere (controls/feature-view.js).
    var _off=function(k){ return !!(window.FGFeatureBreakers && FGFeatureBreakers.hasWord(item,'off-'+k)); };
    if(include.lock && !_bo('lock')) parts += _sboardLockBadgeHTML(item);
    if(include.flags && !_bo('flags') && !_off('flags')) parts += _sboardKeyDotsHTML(item);
    if(include.flags && !_bo('info') && typeof _sboardInfoBadgeHTML==='function') parts += _sboardInfoBadgeHTML(item);   // the ⓘ: its own eye, not tied to the flags
    if(include.notes && !_bo('notes') && !_off('notes')) parts += _sboardNotesBadgeHTML(item);
    if(include.link) parts += _sboardLinkBadgeHTML(item);
    // Oct 25 2026 (Larry: the NOTES card): a gem wears its mark on the face unless its eye is set to back only.
    if(item && item.is_gem && !_bo('gem') && !_bo('flags') && !_off('flags') && typeof _sboardGemBadgeHTML==='function') parts += _sboardGemBadgeHTML(item);
    if(item && item.is_note && typeof _sboardNoteParentBadgeHTML==='function') parts += _sboardNoteParentBadgeHTML(item);   // Oct 25 2026: the card this note is about
    if(!parts) return '';
    return '<div class="sb-signal-row">'+parts+'</div>';
  }
  var _tmRosterCache = [];
  var _tmRosterOwner = null;
  var _tmRosterIsOwner = false;
  var _tmRosterIsLeader = false; // Aug 13 2026, Larry: Owner-or-Leader can now manage the Cast too
  var _tmRosterCanManage = false; // = _tmRosterIsOwner || _tmRosterIsLeader
  var _tmAllMembersCache = null; // list_members_for_picker() results, fetched once per session
  async function _tmFetchAllMembers(){
    if(_tmAllMembersCache) return _tmAllMembersCache;
    var _sb=T().sb; if(!_sb) return [];
    try{
      var res=await _sb.rpc('list_members_for_picker');
      _tmAllMembersCache = (!res.error && res.data) ? res.data : [];
    }catch(e){ _tmAllMembersCache=[]; }
    return _tmAllMembersCache;
  }
  function _tmRenderMemberSuggestions(projectRow, query, targetId){
    var box=document.getElementById(targetId||'tm-add-suggest'); if(!box) return;
    var already={}; _tmAllRosterRows(projectRow).forEach(function(r){ already[r.user_id]=true; });
    var q=String(query||'').trim().toLowerCase();
    // is_member!==false: project access (the roster) is for real T2T
    // logins only -- a Cast person (CAST Phase 2) can be on cards but
    // can't be given access to a project until they join.
    var pool=(_tmAllMembersCache||[]).filter(function(m){ return !already[m.user_id] && m.is_member!==false; });
    var matches = q ? pool.filter(function(m){
      return (m.name||'').toLowerCase().indexOf(q)>=0 || (m.email||'').toLowerCase().indexOf(q)>=0;
    }) : pool;
    if(!matches.length){
      box.innerHTML='<div class="tm-add-suggest-empty">'+(pool.length?'No one matches that.':'Everyone\u2019s already in this Cast.')+'</div>';
    } else {
      box.innerHTML=matches.map(function(m){
        return '<div class="tm-add-suggest-row" data-email="'+_esc9710(m.email||'')+'">'
          +'<div class="tm-add-suggest-name">'+_esc9710(m.name||m.email||'')+'</div>'
          +'<div class="tm-add-suggest-email">'+_esc9710(m.email||'')+'</div>'
        +'</div>';
      }).join('');
    }
    box.style.display='block';
  }

  function _sboardCurrentProjectRow(){
    if(!T2TShared.currentTopicId || !_sboardAllRowsById[T2TShared.currentTopicId]) return null;
    return _sboardProjectRowFor(_sboardAllRowsById[T2TShared.currentTopicId]);
  }

  function _tmRoleSymbol(m){
    if(m.isOwner) return '\uD83D\uDC51';
    if(m.role==='sponsor') return '\uD83C\uDF31';
    if(m.role==='leader') return '\uD83C\uDFAF';
    if(m.is_facilitator) return '\uD83C\uDFA4';
    if(m.can_facilitate) return '\u2726';
    return '\u2610';
  }
  function _tmRoleTitle(m){
    if(m.isOwner) return 'Owner';
    if(m.role==='sponsor') return 'Sponsor';
    if(m.role==='leader') return 'Leader';
    if(m.is_facilitator) return 'Facilitator';
    if(m.can_facilitate) return 'Facilitator-qualified';
    return 'Cast Member';
  }

  async function _tmLoadRoster(projectRow){
    var _sb=T().sb; if(!_sb || !projectRow) return;
    var uid=(await _sb.auth.getUser()).data.user;
    uid=uid?uid.id:null;
    // Fractal Casting (Aug 9 2026): a delegated TOPIC's Owner isn't the
    // header row's original creator (user_id) -- it's whoever it was
    // delegated to, tracked via topic_owner_user_id and mirrored into
    // storyboard_members (role='owner') by delegate_topic() so the same
    // roster RPC already returns it. Root PROJECTs and plain headers are
    // unaffected -- same creator-is-Owner convention as always.
    var isTopic = !!projectRow.topic_owner_user_id;
    _tmRosterIsOwner = !!uid && (isTopic ? projectRow.topic_owner_user_id===uid : projectRow.user_id===uid);
    try{
      var res=await _sb.rpc('list_storyboard_members', {p_project_id: projectRow.id});
      var all=(!res.error && res.data) ? res.data : [];
      if(isTopic){
        var ownerRow=all.find(function(m){ return m.role==='owner'; });
        _tmRosterOwner = ownerRow ? {user_id:ownerRow.user_id, name:ownerRow.name, email:ownerRow.email, initials:ownerRow.initials, phone:ownerRow.phone} : null;
        // View-only visitors (Aug 8 2026) aren't Team members -- they show
        // up in People > Manage Access only, not in the role-based roster.
        // The owner row is pulled out above so it renders via the crown
        // bucket instead of doubling as a regular Cast row.
        _tmRosterCache = all.filter(function(m){ return m.role!=='owner' && (m.access_level||'edit')==='edit'; });
      } else {
        try{
          var ownerRes=await _sb.from('members').select('user_id,name,email,initials,phone').eq('user_id', projectRow.user_id).maybeSingle();
          _tmRosterOwner = (!ownerRes.error && ownerRes.data) ? ownerRes.data : null;
        }catch(e){ _tmRosterOwner=null; }
        _tmRosterCache = all.filter(function(m){ return (m.access_level||'edit')==='edit'; });
      }
    }catch(e){ _tmRosterCache=[]; _tmRosterOwner=null; }
    // Owner-or-Leader (Aug 13 2026, Larry): a Leader can now add members
    // and change others' roles too, everywhere that ability exists --
    // Gear's Team screen and the VIEW dropdown's own add-row.
    _tmRosterIsLeader = !!uid && (_tmRosterCache||[]).some(function(m){ return String(m.user_id)===String(uid) && m.role==='leader'; });
    _tmRosterCanManage = _tmRosterIsOwner || _tmRosterIsLeader;
  }

  function _tmAllRosterRows(projectRow){
    var rows=[];
    if(_tmRosterOwner) rows.push({user_id:_tmRosterOwner.user_id, name:_tmRosterOwner.name, email:_tmRosterOwner.email, phone:_tmRosterOwner.phone, isOwner:true, role:null, can_facilitate:true, is_facilitator:false, notes:(projectRow&&projectRow.owner_notes)||''});
    (_tmRosterCache||[]).forEach(function(m){ rows.push({user_id:m.user_id, name:m.name, email:m.email, phone:m.phone, isOwner:false, role:m.role, can_facilitate:m.can_facilitate, is_facilitator:m.is_facilitator, notes:m.notes||''}); });
    return rows;
  }

  function _esc9710(s){ return String(s==null?'':s).replace(/[&<>]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]; }); }

  function _tmRenderRoster(projectRow){
    var wrap=document.getElementById('tm-list-view'); if(!wrap) return;
    var rows=_tmAllRosterRows(projectRow);
    wrap.innerHTML = rows.map(function(m){
      var clickable = (!m.isOwner && _tmRosterCanManage);
      var panel = (!m.isOwner) ? (
        '<div class="tm-rolepanel" id="tm-rp-'+_esc9710(m.user_id)+'" style="display:none">'
          +'<label><input type="radio" name="tm-sp" class="tm-r-sponsor" data-uid="'+_esc9710(m.user_id)+'"'+(m.role==='sponsor'?' checked':'')+'> \uD83C\uDF31 Sponsor</label>'
          +'<label><input type="radio" name="tm-tl" class="tm-r-leader" data-uid="'+_esc9710(m.user_id)+'"'+(m.role==='leader'?' checked':'')+'> \uD83C\uDFAF Leader</label>'
          +'<label><input type="checkbox" class="tm-r-canfac" data-uid="'+_esc9710(m.user_id)+'"'+(m.can_facilitate?' checked':'')+'> \u2726 Facilitator-qualified</label>'
          +'<label><input type="radio" name="tm-fac" class="tm-r-fac" data-uid="'+_esc9710(m.user_id)+'"'+(m.is_facilitator?' checked':'')+'> \uD83C\uDFA4 Facilitator</label>'
        +'</div>'
      ) : '';
      var contactLine, notesLine;
      if(m.isOwner){
        contactLine = '<div class="tm-contact">\u2709 '+_esc9710(m.email||'')+' &nbsp;&nbsp; \u260E <input type="text" class="tm-phone-input tm-owner-phone" placeholder="Add phone" value="'+_esc9710(m.phone||'')+'" '+(_tmRosterIsOwner?'':'disabled')+'></div>';
        notesLine = '<div class="tm-notes-row"><span class="tm-notes-lbl">NOTES:</span><input type="text" class="tm-notes-input tm-owner-notes" placeholder="\u2014" value="'+_esc9710(m.notes||'')+'" '+(_tmRosterIsOwner?'':'disabled')+'></div>';
      } else {
        var phoneLine = m.phone ? (' &nbsp;&nbsp; \u260E '+_esc9710(m.phone)) : '';
        contactLine = '<div class="tm-contact">\u2709 '+_esc9710(m.email||'')+phoneLine+'</div>';
        notesLine = '<div class="tm-notes-row"><span class="tm-notes-lbl">NOTES:</span><input type="text" class="tm-notes-input" data-uid="'+_esc9710(m.user_id)+'" placeholder="\u2014" value="'+_esc9710(m.notes||'')+'" '+(_tmRosterIsOwner?'':'disabled')+'></div>';
      }
      return '<div class="tm-row">'
        +'<div class="tm-sym'+(clickable?' tm-clickable':'')+'" '+(clickable?'data-uid="'+_esc9710(m.user_id)+'"':'')+'>'+_tmRoleSymbol(m)+'</div>'
        +'<div class="tm-body">'
          +'<div class="tm-name">'+_esc9710(m.name||m.email||'')+' <span class="tm-role">&middot; '+_tmRoleTitle(m)+'</span></div>'
          +contactLine
          +notesLine
          +panel
        +'</div>'
      +'</div>';
    }).join('');
    var addTile=document.getElementById('tm-add-tile');
    if(addTile) addTile.style.display = _tmRosterCanManage ? 'flex' : 'none';
    if(projectRow && T().invitations){
      if(projectRow.briefing_board_id) T().invitations.mountPending(wrap, 'board', projectRow.briefing_board_id);
      else T().invitations.mountPending(wrap, 'topic', projectRow.id);
    }
  }

  async function _tmSaveMemberRole(projectRow, uid, role, canFac, isFac){
    var _sb=T().sb; if(!_sb) return;
    try{ await _sb.rpc('update_storyboard_member', {p_project_id: projectRow.id, p_user_id: uid, p_role: role, p_can_facilitate: canFac, p_is_facilitator: isFac}); }catch(e){}
    await _tmLoadRoster(projectRow); _tmRenderRoster(projectRow);
  }
  async function _tmSaveMemberNotes(projectRow, uid, notes){
    var _sb=T().sb; if(!_sb) return;
    try{ await _sb.rpc('update_storyboard_member_notes', {p_project_id: projectRow.id, p_user_id: uid, p_notes: notes}); }catch(e){}
  }
  async function _tmSaveOwnerNotes(projectRow, notes){
    if(!_tmRosterIsOwner) return;
    var _sb=T().sb; if(!_sb) return;
    projectRow.owner_notes=notes;
    try{ await FGCard.change(projectRow.id, {owner_notes: notes}); }catch(e){}
  }
  async function _tmSaveOwnerPhone(phone){
    if(!_tmRosterIsOwner) return;
    var _sb=T().sb; if(!_sb) return;
    if(_tmRosterOwner) _tmRosterOwner.phone=phone;
    try{ await _sb.rpc('update_board_owner_contact', {p_phone: phone}); }catch(e){}
  }
  async function _tmAddMember(projectRow, email){
    var rows=_tmAllRosterRows(projectRow);
    var cap=(projectRow&&projectRow.member_cap) || 7;
    if(rows.length>=cap) return {ok:false,msg:'This board is at its '+cap+'-person cap.'};
    var _sb=T().sb; if(!_sb) return {ok:false,msg:'Not connected.'};
    try{
      var res=await _sb.rpc('find_member_by_email', {p_email: String(email||'').trim().toLowerCase()});
      var match=(!res.error && res.data && res.data.length) ? res.data[0] : null;
      if(!match) return {ok:false,msg:'No T2T member found with that email.'};
      // Aug 16 2026, Larry: a root project linked to a Briefing Board
      // shares that board's Cast now -- one roster, not two that can
      // drift apart (this used to write straight to storyboard_members,
      // independent of the Briefing Board's own board_members). The RPC
      // resolves which table that actually is server-side, same as
      // list/update_storyboard_member(_notes) below -- never trust a
      // client-cached briefing_board_id for this.
      // Oct 10 2026: an invitation, not a seat -- they join on Accept
      // (invitations.js). A root project linked to a Briefing Board shares
      // that board's Cast, so the invitation targets the board then.
      var inv=(projectRow.briefing_board_id)
        ? await T().invitations.invite('board', projectRow.briefing_board_id, match.user_id, 'edit')
        : await T().invitations.invite('topic', projectRow.id, match.user_id, 'edit');
      if(!inv.ok) return {ok:false,msg:inv.msg||'Could not invite them.'};
      return {ok:true, invited:inv.invited!==false, seated:!!inv.seated};
    }catch(e){ return {ok:false,msg:'Could not add them.'}; }
  }

  async function _tmRemoveMember(projectRow, uid){
    if(!projectRow) return {ok:false,msg:'No project selected.'};
    if(_tmRosterOwner && String(uid)===String(_tmRosterOwner.user_id)) return {ok:false,msg:'The Owner can\'t be removed.'};
    var _sb=T().sb; if(!_sb) return {ok:false,msg:'Not connected.'};
    try{
      var del=await _sb.rpc('remove_storyboard_member', {p_project_id: projectRow.id, p_user_id: uid});
      if(del.error) return {ok:false,msg:del.error.message||'Could not remove them.'};
      return {ok:true};
    }catch(e){ return {ok:false,msg:'Could not remove them.'}; }
  }

  // ---- Role / Call Sheet -- Session 222 (Aug 18) design, built Session
  // 223 (Aug 19) after the DB table (card_roles, created live Session
  // 222) survived a lost-code restart untouched. One shared screen,
  // callable from any card (Subber/Header/TOPIC) via the 📋 button on
  // its DETAILS back -- 🎬 was already taken by the Video/Link toggle,
  // so Call Sheet gets its own icon instead of colliding with it.
  // Reuses card_roles and the same name/email/notes row look as Team
  // Roster (tm-* classes), grouped into three boxes per Larry's design:
  // Stakeholders (invested, not doing), The Doers (Leader + Cast
  // Member), and Facilitator (process, not outcome) with
  // Facilitator-qualified alongside it. Idea Storyboard only so far --
  // the Briefing Board rollout (card_type='briefing_card') is a later
  // step.
  // Session 228 (Aug 19): Principal folded into Stakeholder -- Larry's
  // insight was that everyone in that box is really a Stakeholder,
  // some just happen to be KEY (able to directly interfere with
  // progress). Migrated live: card_roles gained an is_key boolean, the
  // one existing 'principal' row became stakeholder+is_key=true, and
  // 'principal' was dropped from the role check constraint. is_key is
  // a per-row toggle (🔑, click to star/unstar) shown only on
  // Stakeholder rows -- deliberately a different mark from
  // is_parent_connection's gold ★ ("carried over from the parent" via
  // Fractal Casting) so the two meanings can't be confused on the same
  // row. Not yet built: auto-defaulting a new card's Stakeholder to
  // whoever assigned it, and auto-marking a Fractal Casting delegator
  // as is_parent_connection in the first place -- both still flagged
  // open in Design Notes.
  var _csRoles = [];
  var _csItem = null;
  // Which card_roles.card_type the module-level _csItem/_csRoles state
  // above belongs to right now -- 'idea' unless something outside this
  // file (briefing-board.js, via the T2TStoryboard bridge) opened the
  // 👥 dropdown for its own card type. Session 234 (Aug 21).
  var _csCardType = 'idea';
  // Whichever board opened the Cast popup owns its own checked-people
  // filter array (Idea/Plan share _sboardPersonFilterIds; Briefing Board
  // has its own) -- openCallSheet points this at the right one so the
  // popup's checkboxes read/reflect the correct board's filter state.
  // Session 255.
  var _csActiveFilterIds = [];
  // Aug 28 2026 -- "please redraw the board now" callback, set by
  // whichever caller (compact dropdown or full Call Sheet) opened this
  // roster, so a roster/star change is visible on the card's own
  // corner badge the moment the popup closes rather than only after
  // some unrelated action happens to re-render the board. Idea/Plan and
  // Briefing Board each have their own render pipeline (renderSeaBoard
  // vs. briefing-board.js's own renderBoard) -- this is deliberately a
  // plain callback rather than a hardcoded function name so both work.
  // Distinct from onFilterChange below, which is specifically for the
  // Cast popup's own person-filter checkboxes, not for this.
  var _csOnRosterChange = null;
  // Session 255 (Aug 28 2026), Larry: three basic roles -- Stakeholder,
  // Primary, Cast Member -- with Facilitator and Facilitator-qualified
  // (backup) as the two Cast Member variants that matter enough to call
  // out on their own. PRIMARY replaces the old "Leader" role.
  // Sept 12 2026, Larry re-split this from the ★ primary-doer star that
  // Session 255 had merged into it: "★ means primary doer, which could
  // be a Cast Member. PRIMARY is the person responsible to make sure the
  // project happens. They could be two different people -- the building
  // manager is PRIMARY but the plumber is ★." So role='primary' (picked
  // right here in the role panel) is the accountable one; is_primary
  // (the ★, toggled independently via _csTogglePrimaryDoer -- see that
  // function and _csRenderRow's primaryMark) is whoever's actually doing
  // the work. They default to the same person (see _csAutoPrimaryIfSolo/
  // _csAutoPrimaryIfEmpty, which set both together when there's only one
  // person to begin with) but picking a role here no longer touches
  // is_primary at all -- see _csSaveRole.
  // Guest added Sept 12 2026, Larry: the role screen (this same panel --
  // Call Sheet full view and the compact 👥 dropdown both read off this
  // one list) needed a lightest-weight option for someone along for
  // visibility only, no responsibility on the card. Appended at the end
  // -- least involved, listed last -- rather than inserted among the
  // four working roles above it. Needs 'guest' allowed by the
  // card_roles_role_check constraint in Supabase (added same day).
  // Sept 14 2026, Larry: CAST/TEAM split -- everyone on a card's roster is
  // "Cast" in some role or another; 'team' is the one that carries real
  // edit access on this specific card (what 'cast_member' used to grant,
  // before this date -- see the Supabase migration on card_roles/
  // can_edit_storyboard). A person cast for no specific role is just a
  // plain Cast Member -- present on the roster, no standing, like an
  // extra -- which is why 'cast_member' now sits below 'team' here
  // instead of being the working/edit role.
  var CS_ROLE_ORDER = ['stakeholder','primary','team','cast_member','facilitator','facilitator_qualified','guest'];
  var CS_ROLE_LABEL = {
    stakeholder:'Stakeholder', primary:'Primary', team:'Team',
    cast_member:'Cast Member', facilitator:'Facilitator',
    facilitator_qualified:'Facilitator-qualified (backup)',
    guest:'Guest'
  };
  var CS_ROLE_SYM = {
    stakeholder:'👤', primary:'🎯', team:'🛠️',
    cast_member:'☐', facilitator:'🎤', facilitator_qualified:'✦',
    guest:'🎫'
  };

  async function _csLoadRoles(item){
    var _sb=T().sb; if(!_sb || !item){ _csRoles=[]; return; }
    try{
      var res=await _sb.from('card_roles').select('*').eq('card_type',_csCardType||'idea').eq('card_id', item.id);
      _csRoles = (!res.error && res.data) ? res.data : [];
      if(!_csMyUid){ var meR=await _sb.auth.getUser(); _csMyUid=(meR&&meR.data&&meR.data.user)?meR.data.user.id:null; }
    }catch(e){ _csRoles=[]; }
  }
  // Signed-in traveler's id, for "is this me?" checks on the Call Sheet
  // (Sept 23 2026 -- only a card's PRIMARY sees the pass-down switch).
  var _csMyUid=null;
  function _csIAmPrimaryHere(){
    if(!_csMyUid) return false;
    return (_csRoles||[]).some(function(r){ return r.role==='primary' && String(r.user_id)===String(_csMyUid); });
  }

  function _csRowsForRole(role){
    return (_csRoles||[]).filter(function(r){ return r.role===role; });
  }

  function _csMemberLookup(uid){
    var pool=_tmAllMembersCache||[];
    for(var i=0;i<pool.length;i++){ if(String(pool[i].user_id)===String(uid)) return pool[i]; }
    return null;
  }

  // Flat Cast list, Session 255 -- replaces the old three-box grouping
  // (Stakeholders/Doers/Facilitator) with one list, same tm-row look the
  // board-level Team/Cast screens already use. Sort: primary doer first
  // (the one person most worth seeing at a glance), then by CS_ROLE_ORDER,
  // then by name, so the list doesn't reshuffle on every render.
  function _csAllRolesFlat(){
    var rows=(_csRoles||[]).slice();
    rows.sort(function(a,b){
      var ra=CS_ROLE_ORDER.indexOf(a.role), rb=CS_ROLE_ORDER.indexOf(b.role);
      if(ra!==rb) return ra-rb;
      var ma=_csMemberLookup(a.user_id), mb=_csMemberLookup(b.user_id);
      var na=(ma?(ma.name||ma.email):'')||'', nb=(mb?(mb.name||mb.email):'')||'';
      return na.localeCompare(nb);
    });
    return rows;
  }

  function _csRenderRow(r){
    var m=_csMemberLookup(r.user_id);
    var name=m?(m.name||m.email||'(unknown)'):'(unknown)';
    var email=m?(m.email||''):'';
    var phone=m?(m.phone||''):'';
    var star=r.is_parent_connection?'<span class="cs-parent-star" title="Carried over from the parent">★</span>':'';
    // Primary Doer star, Session 234 -- same toggle as the compact 👥
    // dropdown (_sbPeopleRenderList); both read/write the same
    // card_roles.is_primary column via _csTogglePrimaryDoer.
    // Sept 12 2026, Larry: ★ Primary Doer and PRIMARY (the role, "the
    // person responsible for making it happen") are two independent
    // things again -- his example: the building manager is PRIMARY, the
    // plumber doing the actual work is ★. They're usually the same
    // person (see _csAutoPrimaryIfSolo), but don't have to be. So this is
    // a real click target here too now, not just passive display --
    // mirrors the compact dropdown's ★/☆ button exactly (see
    // _csTogglePrimaryDoer below).
    // Board-wide filter checkbox, Session 255 -- Larry: check one or more
    // people and the whole board narrows to their assignments (any role,
    // Stakeholder included -- being recognized as a Stakeholder carries
    // its own communication expectation, not just the doing roles). See
    // _sboardPersonFilterIds / _sboardFilterByPerson.
    var checked=(_csActiveFilterIds||[]).indexOf(String(r.user_id))>=0;
    var filterChk='<input type="checkbox" class="cs-filter-chk" data-uid="'+_esc9710(r.user_id)+'" title="Show this person’s cards across the whole board"'+(checked?' checked':'')+'>';
    // Sept 14 2026, Larry: Stakeholder Survey -- needs and desires are
    // their own fields now, distinct from the Expectations/Boundaries
    // note below (a Stakeholder can have expectations of the project
    // without that capturing what they personally need or want out of
    // it). Same pencil-toggle pattern as Notes; the pencil lights up if
    // ANY of the three has content, so nothing with something written in
    // it is ever hidden by default.
    var hasNotes=!!((r.notes && String(r.notes).length) || (r.needs && String(r.needs).length) || (r.desires && String(r.desires).length));
    var pencil='<span class="cs-notes-pencil'+(hasNotes?' cs-notes-has':'')+'" data-rowid="'+_esc9710(r.id)+'" title="Notes">✏️</span>';
    // Role choices only show once the name is clicked, Session 255 --
    // Larry: "role choices only show when clicking the name." Still the
    // card's own five roles (kept as-is: "every card is its own potential
    // PROJECT," not folded into the board's Sponsor/Leader vocabulary).
    // One role per row -- picking a new one updates this same card_roles
    // row rather than adding a second row for the same person.
    var panel='<div class="tm-rolepanel" id="cs-rp-'+_esc9710(r.id)+'" style="display:none">'
      + CS_ROLE_ORDER.map(function(role){
          return '<label><input type="radio" name="cs-role-'+_esc9710(r.id)+'" class="cs-r-role" data-rowid="'+_esc9710(r.id)+'" value="'+role+'"'+(r.role===role?' checked':'')+'> '+CS_ROLE_SYM[role]+' '+CS_ROLE_LABEL[role]+'</label>';
        }).join('')
      + (r.role==='stakeholder' ? '<label><input type="checkbox" class="cs-key-chk" data-rowid="'+_esc9710(r.id)+'"'+(r.is_key?' checked':'')+'> 🔑 Key Stakeholder — can directly interfere with progress</label>' : '')
      // Pass down, Sept 23 2026 -- Larry: Stakeholders are common threads
      // through the levels, and which ones to share below is "the
      // PRIMARY's choice. The PRIMARY knows all the stakeholders but does
      // not need to share that with everyone." On by default; only this
      // card's PRIMARY sees the switch. Off = this Stakeholder isn't
      // offered in the Cast list on the levels below.
      + ((r.role==='stakeholder' && _csIAmPrimaryHere()) ? '<label><input type="checkbox" class="cs-passdown-chk" data-rowid="'+_esc9710(r.id)+'"'+(r.pass_down!==false?' checked':'')+'> ⬇ Show on the levels below</label>' : '')
    +'</div>';
    // Session 255, Larry: "every Stakeholder has expectations...
    // boundaries" -- reuses this same Notes spot rather than a separate
    // field; it just relabels and re-prompts itself for a Stakeholder row
    // so what gets written there is naturally framed as what they expect
    // and what's off-limits, not a generic scratch note.
    var isStakeholder=r.role==='stakeholder';
    var notesLbl=isStakeholder?'EXPECTATIONS / BOUNDARIES:':'NOTES:';
    var notesPh=isStakeholder?'What do they expect? What’s off-limits?':'—';
    // Stakeholder Survey rows -- Stakeholder only, same show/hide as the
    // Notes row above (all three sit behind the one ✏️ pencil).
    var surveyRows=isStakeholder
      ? '<div class="tm-notes-row cs-notes-row cs-survey-row" id="cs-needs-'+_esc9710(r.id)+'" style="display:'+(hasNotes?'flex':'none')+'"><span class="tm-notes-lbl">NEEDS:</span><input type="text" class="tm-notes-input cs-needs-input" data-rowid="'+_esc9710(r.id)+'" placeholder="What do they need to succeed here?" value="'+_esc9710(r.needs||'')+'"></div>'
        +'<div class="tm-notes-row cs-notes-row cs-survey-row" id="cs-desires-'+_esc9710(r.id)+'" style="display:'+(hasNotes?'flex':'none')+'"><span class="tm-notes-lbl">DESIRES:</span><input type="text" class="tm-notes-input cs-desires-input" data-rowid="'+_esc9710(r.id)+'" placeholder="What would they love to see happen?" value="'+_esc9710(r.desires||'')+'"></div>'
      : '';
    // Sept 23 2026, Larry: Call Sheet as a TABLE -- names down the left,
    // the Cast Info card's components across the top (Cast Idea Board →
    // CAST → Cast Info). Same controls as before, just laid out in cells,
    // so every click/change handler in openCallSheet keeps working as-is.
    // Columns with no data behind them yet show a dash here and print
    // blank (room to write by hand) -- see CS_TABLE_COLS.
    var dash='<span class="cs-td-soon">—</span>';
    return '<tr class="cs-tr">'
      +'<td class="cs-td cs-td-name">'
        +'<div class="cs-td-nameline">'+filterChk+' '+star+'<span class="cs-name-click" data-rowid="'+_esc9710(r.id)+'" style="cursor:pointer;font-weight:600">'+_esc9710(name)+'</span> <span class="cs-remove-x" data-rowid="'+_esc9710(r.id)+'" title="Remove">✕</span></div>'
        +panel
      +'</td>'
      +'<td class="cs-td">'+CS_ROLE_SYM[r.role]+' '+CS_ROLE_LABEL[r.role]+(r.is_key?' <b style="color:#b8562f">🔑</b>':'')+'</td>'
      +'<td class="cs-td"><input type="text" class="cs-contact-input cs-contact-phone" data-uid="'+_esc9710(r.user_id)+'" value="'+_esc9710(phone)+'" placeholder="phone"></td>'
      +'<td class="cs-td"><input type="text" class="cs-contact-input cs-contact-email" data-uid="'+_esc9710(r.user_id)+'" value="'+_esc9710(email)+'" placeholder="email"></td>'
      +'<td class="cs-td">'+dash+'</td>'
      +'<td class="cs-td">'+dash+'</td>'
      +'<td class="cs-td cs-td-notes">'+pencil
        +'<div class="tm-notes-row cs-notes-row" id="cs-nr-'+_esc9710(r.id)+'" style="display:'+(hasNotes?'flex':'none')+'"><span class="tm-notes-lbl">'+notesLbl+'</span><input type="text" class="tm-notes-input cs-notes-input" data-rowid="'+_esc9710(r.id)+'" placeholder="'+_esc9710(notesPh)+'" value="'+_esc9710(r.notes||'')+'"></div>'
        +surveyRows
      +'</td>'
      +'<td class="cs-td">'+dash+'</td>'
      +'<td class="cs-td">'+dash+'</td>'
      +'<td class="cs-td">'+dash+'</td>'
    +'</tr>';
  }

  // Column headers, in order, taken from the Cast Info card on the Cast
  // Idea Board. has:false = nothing stored for it yet (dash on screen,
  // blank on paper).
  var CS_TABLE_COLS = [
    {label:'Cast Member', has:true},
    {label:'Role(s)', has:true},
    {label:'Phone', has:true},
    {label:'Email', has:true},
    {label:'Location', has:false},
    {label:'Time Zone', has:false},
    {label:'Notes', has:true},
    {label:'NEWS', has:false},
    {label:'Topics', has:false},
    {label:'Pro’s & Grow’s', has:false}
  ];
  var CS_TABLE_CSS = '<style>'
    +'.cs-tablewrap{overflow-x:auto;margin:4px 0 6px;border:1px solid #d9d2c3;border-radius:8px;background:#fff}'
    +'.cs-table{border-collapse:collapse;width:100%;min-width:900px;font-size:calc(11px * var(--fg-text-scale,1));color:#2C2C2A;text-align:left}'
    +'.cs-table th{position:sticky;top:0;background:#1a3a5c;color:#fff;font-weight:600;letter-spacing:0.04em;padding:6px 8px;white-space:nowrap;font-size:calc(10px * var(--fg-text-scale,1))}'
    +'.cs-table th.cs-th-soon{background:#5a6f86}'
    +'.cs-td{padding:5px 8px;border-top:1px solid #efe9dc;vertical-align:top}'
    +'.cs-tr:nth-child(even) .cs-td{background:#faf7f0}'
    +'.cs-td-name{white-space:nowrap;position:sticky;left:0;background:#fff;z-index:1}'
    +'.cs-tr:nth-child(even) .cs-td-name{background:#faf7f0}'
    +'.cs-td .cs-contact-input{width:100%;min-width:90px;box-sizing:border-box}'
    +'.cs-td-notes{min-width:160px}'
    +'.cs-td-notes .tm-notes-row{margin-top:3px}'
    +'.cs-td-soon{color:#b9ad98}'
    +'.cs-td-name .tm-rolepanel{white-space:normal;min-width:220px}'
    +'</style>';

  function _csRenderFlatRoster(){
    var wrap=document.getElementById('cs-rows-all'); if(!wrap) return;
    var rows=_csAllRolesFlat();
    var head='<tr>'+CS_TABLE_COLS.map(function(c){ return '<th'+(c.has?'':' class="cs-th-soon" title="Not stored yet -- coming soon"')+'>'+c.label+'</th>'; }).join('')+'</tr>';
    wrap.innerHTML = CS_TABLE_CSS + (rows.length
      ? '<div class="cs-tablewrap"><table class="cs-table"><thead>'+head+'</thead><tbody>'+rows.map(_csRenderRow).join('')+'</tbody></table></div>'
      : '<div class="cs-empty-role">Nobody yet</div>');
  }

  // Single add tile, Session 255 -- used to be one (+) per role box
  // (you picked the role by which box you clicked); now there's one
  // Cast, one add, and the role gets picked afterward by clicking the
  // new person's name. New adds default to Cast Member.
  function _csRenderAddRow(){
    return '<div class="tm-addrow" style="margin-top:4px;justify-content:flex-start">'
        +'<div class="tm-add-tile cs-add-tile" id="cs-add-tile" title="Add to this card’s Cast">+</div>'
      +'</div>'
      +'<div class="cs-add-form" id="cs-add-form" style="display:none;margin:4px 0 2px">'
        +'<div class="tm-add-wrap">'
          +'<input type="text" class="cs-add-email" id="cs-add-email" placeholder="Type a name or email..." autocomplete="off" style="width:100%;box-sizing:border-box;font-size:calc(12px * var(--fg-text-scale,1));padding:6px 8px;border:1px solid #cfe4f2;border-radius:6px">'
          +'<div class="tm-add-suggest cs-add-suggest" id="cs-add-suggest" style="display:none"></div>'
        +'</div>'
      +'</div>';
  }

  // Session 255: dropped the role param -- with one row per person per
  // card now, "already here" means anywhere on the card, not just this
  // one role's old box. Still used unchanged by the compact 👥 dropdown
  // (_sbPeopleAddRole callers below), which is why the signature stays
  // query-only rather than folding cardType in too.
  function _csRenderSuggestions(query){
    var box=document.getElementById('cs-add-suggest')||document.getElementById('sb-people-add-suggest'); if(!box) return;
    var already={}; (_csRoles||[]).forEach(function(r){ already[r.user_id]=true; });
    var q=String(query||'').trim().toLowerCase();
    var pool=(_tmAllMembersCache||[]).filter(function(m){ return !already[m.user_id]; });
    var matches = q ? pool.filter(function(m){
      return (m.name||'').toLowerCase().indexOf(q)>=0 || (m.email||'').toLowerCase().indexOf(q)>=0;
    }) : pool;
    // CAST Phase 2 (Sept 22 2026): rows carry data-uid (a non-member may
    // have no email), and a typed name nobody matches exactly can be
    // added as a new Cast person -- "not important if person is a member
    // yet" (Larry).
    var typed=String(query||'').trim();
    var exact=typed && pool.concat((_tmAllMembersCache||[])).some(function(m){ return String(m.name||'').toLowerCase()===typed.toLowerCase(); });
    var html=matches.map(function(m){
      return '<div class="tm-add-suggest-row" data-uid="'+_esc9710(m.user_id||'')+'" data-email="'+_esc9710(m.email||'')+'">'
        +'<div class="tm-add-suggest-name">'+_esc9710(m.name||m.email||'')+(m.is_member===false?' <span style="opacity:.6;font-size:.85em">(not a member yet)</span>':'')+'</div>'
        +(m.email?'<div class="tm-add-suggest-email">'+_esc9710(m.email)+'</div>':'')
      +'</div>';
    }).join('');
    if(typed && !exact){
      html+='<div class="tm-add-suggest-row" data-newname="'+_esc9710(typed)+'"><div class="tm-add-suggest-name">+ Add “'+_esc9710(typed)+'”</div><div class="tm-add-suggest-email">new person — not a T2T member yet</div></div>';
    }
    box.innerHTML = html || '<div class="tm-add-suggest-empty">'+(pool.length?'No one matches that.':'Everyone’s already on this card.')+'</div>';
    box.style.display='block';
  }

  // _csRefreshUI redraws whichever of the flat Cast screen / compact
  // dropdown is actually open after any card_roles change -- at most one
  // of the two is ever on screen at once, both checks are no-ops when
  // their own DOM isn't present.
  function _csRefreshUI(){
    _csRenderFlatRoster();
    _sbPeopleRenderList();
  }

  // "Hide badge on this card's front" (Aug 28 2026) -- a plain per-card
  // switch on the assignment screen, independent of who's actually
  // Primary/on the Cast. Written straight to the card's own table
  // (ideas for card_type 'idea'/'plan', briefing_cards for
  // 'briefing_card') rather than card_roles, since it describes the
  // card, not a person on it. _sboardPatchRow keeps the Idea/Plan
  // board's own in-memory row in sync so a render before the next full
  // fetch doesn't show stale state; briefing-board.js's _csItem is
  // already a live reference into its own cards array (see
  // _bbFindCardAnywhere), so mutating it directly here is enough there.
  // Sept 22 2026 -- Larry: "Call Sheet says toggle on for initials on
  // front but they are not there." The board-wide switch (Utility ->
  // Preferences -> Initials, ideas.hide_all_initials on the project root)
  // was OFF, and it overrides every card -- but the per-card toggle had
  // no idea and kept saying ON. Now the per-card toggle shows the real
  // (effective) state, says why when the whole board is off, and picking
  // ON turns the board-wide switch back on too, since ON plainly means
  // "show them".
  function _csBoardInitialsOff(){
    if(_csCardType==='briefing_card') return false;
    var pr=(typeof _sboardCurrentProjectRow==='function') ? _sboardCurrentProjectRow() : null;
    return !!(pr && pr.hide_all_initials);
  }
  function _csInitialsNoteHTML(){
    return _csBoardInitialsOff()
      ? '<div class="cs-initials-boardoff" style="font-size:calc(10px * var(--fg-text-scale,1));color:#b8562f;margin:-4px 0 8px;text-align:left">Initials are turned OFF for this whole board (the People feature). Pick ON to turn them back on.</div>'
      : '';
  }
  async function _csSetHideBadge(hidden){
    if(!_csItem) return;
    var _sb=T().sb; if(!_sb) return;
    var table = (_csCardType==='briefing_card') ? 'briefing_cards' : 'ideas';
    try{
      if(!hidden && _csBoardInitialsOff()) await _sboardSetHideAllInitials(false);
      Array.prototype.forEach.call(document.querySelectorAll('.cs-initials-boardoff'), function(n){ if(!_csBoardInitialsOff()) n.remove(); });
      var upd=await _sb.from(table).update(table==='briefing_cards' ? {hide_primary_badge:hidden} : {show_primary_badge:!hidden}).eq('id', _csItem.id);
      if(upd.error) return;
      // Both spellings: idea-storyboard-9710.js reads raw snake_case
      // Supabase fields straight off item (item.hide_primary_badge);
      // briefing-board.js maps rows into camelCase card objects
      // (c.hidePrimaryBadge, see _bbRowToCard) -- _csItem is a live
      // reference into whichever board's own object, so both need
      // setting here rather than guessing which one the caller reads.
      if(_csCardType==='briefing_card'){ _csItem.hide_primary_badge=hidden; _csItem.hidePrimaryBadge=hidden; }
      else { _csItem.show_primary_badge=!hidden; _sboardPatchRow(_csItem.id, {show_primary_badge:!hidden}); }
      if(_csOnRosterChange) _csOnRosterChange();
    }catch(e){}
  }

  // Board-wide master switch for corner-badge initials, Aug 29 2026,
  // Larry: "we have it set to hide on individual cards... I would also
  // like a board toggle in the Utility button on the page to turn
  // initials on or off all the cards at one time. If I am the only
  // person on the project, there is no need to have initials on any
  // cards." Lives on the project's own root row (ideas.hide_all_initials,
  // same pattern as logo_url) so it's scoped to the current project, not
  // every project account-wide. OFF hides every card's initials on this
  // project regardless of each card's own per-card setting (see
  // _sboardAssignedBadgeHTML's own check, which reads this first); ON
  // (the default) leaves every card free to decide for itself, same as
  // before this switch existed. Reached from Utility -> Preferences.
  async function _sboardSetHideAllInitials(hidden){
    var projectRow=_sboardCurrentProjectRow();
    if(!projectRow) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var upd=await FGCard.change(projectRow.id, {hide_all_initials:hidden});
      if(upd.error) return;
      if(typeof renderSeaBoard==='function') renderSeaBoard(true);
    }catch(e){}
  }

  // Tacit assignment, rule 1 (Aug 28 2026, see the block above
  // _sboardEnsureEffectivePrimaryRaw): a card with exactly one person on
  // its Call Sheet needs no manual star -- this makes it real the moment
  // that becomes true, rather than leaving it as a display-only guess.
  // Called after every roster change (add/remove/role-edit); a no-op
  // whenever the card has zero, 2+, or an already-accounted-for sole
  // person.
  // Sept 12 2026, Larry: "if the first person assigned is automatically
  // the PRIMARY" -- with PRIMARY (role) and ★ Primary Doer (is_primary)
  // now independent flags (see CS_ROLE_ORDER comment), the solo case is
  // the one place both still default together: with only one person on
  // the card, they're both the accountable one AND the one doing the
  // work, so this sets role AND is_primary at once. Guard checks role,
  // not is_primary, so a manual un-star (someone deliberately toggled
  // themselves off ★ while still solo) is respected and not re-applied.
  async function _csAutoPrimaryIfSolo(){
    if(!_csItem) return;
    if(!_csRoles || _csRoles.length!==1 || _csRoles[0].role==='primary') return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var upd=await _sb.from('card_roles').update({role:'primary'}).eq('id', _csRoles[0].id);
      if(upd.error) return;
      await _csLoadRoles(_csItem);
      _sboardInvalidateEffPrimary();
      // Stakeholder cascade (Aug 28 2026, see _csApplyAncestorStakeholders
      // below) -- this card just landed its own explicit Primary, which is
      // exactly the "specifically assigned to another person" moment Larry
      // described, so whatever the ancestor chain would otherwise have
      // resolved for this spot now owes a Stakeholder credit here.
      await _csApplyAncestorStakeholders(_csCardType||'idea', _csItem.id, _csRoles[0].user_id);
      // Aug 28 2026 -- this can fire on its own (not just from an
      // explicit edit -- see the two "opening the roster catches up a
      // stale card" call sites below), so it needs its own redraw call
      // rather than relying on whichever caller invoked it to also do one.
      if(_csOnRosterChange) _csOnRosterChange();
    }catch(e){}
  }

  // Tacit assignment, rule 2 made real (Aug 29 2026, Larry): "MEDIA
  // rightfully has my initials on the card but the CAST card says Nobody
  // yet. I should be automatically added as PRIMARY. If another person is
  // assigned, I would automatically become a STAKEHOLDER." Rule 2 as
  // originally built (see the block above _sboardEnsureEffectivePrimaryRaw)
  // was deliberately display-only -- it fed the corner badge and board
  // filter but never touched card_roles, so a truly empty card's own Cast
  // still read "Nobody yet" even though the badge already showed the
  // climbed-to person. This is the missing half: the moment a card is
  // found genuinely empty (Call Sheet opened, or a roster edit leaves it
  // at zero -- same two call-site shapes _csAutoPrimaryIfSolo already
  // uses), resolve the exact same climb the badge already trusts and write
  // it as a REAL role:'primary'+is_primary:true row, not just a display
  // guess. Written with both fields set together (same as the solo case
  // above now does too, Sept 12 2026) so this row is indistinguishable
  // from a deliberate human pick -- including showing both the "Primary"
  // role tag and the ★ Primary Doer star in the full Call Sheet, and
  // properly handing off to Stakeholder rather than being silently
  // ignored the moment someone else IS explicitly assigned Primary (see
  // _csPriorPrimaryToStakeholder, called from _csSaveRole).
  async function _csAutoPrimaryIfEmpty(){
    if(!_csItem) return;
    if(_csRoles && _csRoles.length) return; // only the true-empty case
    var cardType=_csCardType||'idea';
    var sourceMap=null;
    var _sb=T().sb; if(!_sb) return;
    if(cardType==='briefing_card'){
      var bc=await _sb.from('briefing_cards').select('source_header_id').eq('id',_csItem.id).maybeSingle();
      sourceMap={}; sourceMap[_csItem.id]=(!bc.error && bc.data) ? bc.data.source_header_id : null;
    }
    await _sboardEnsureEffectivePrimaryRaw(cardType, [_csItem.id], sourceMap);
    var uid=_sboardEffectivePrimaryUidRaw(cardType, _csItem.id);
    if(!uid) return; // truly nobody anywhere above either -- stays "Nobody yet"
    try{
      var meRes=await _sb.auth.getUser();
      var me=meRes && meRes.data ? meRes.data.user : null;
      var ins=await _sb.from('card_roles').insert({card_type:cardType, card_id:_csItem.id, role:'primary', user_id:uid, added_by: me?me.id:null});
      if(ins.error) return;
      await _csLoadRoles(_csItem);
      _sboardInvalidateEffPrimary();
      if(_csOnRosterChange) _csOnRosterChange();
    }catch(e){}
  }

  // Flip side of the cascade below, Aug 29 2026 (Larry, same request as
  // _csAutoPrimaryIfEmpty above): displacing a card's own PRIMARY -- by
  // picking a new one from the role panel -- must hand off whoever held
  // it to Stakeholder, not just leave their role field still reading
  // "Primary" (which used to leave a stale "Primary" tag showing in the
  // Cast list for someone who wasn't primary anymore, and quietly
  // blocked _csApplyAncestorStakeholders from ever crediting them, since
  // it only inserts a Stakeholder row for someone with NO existing row on
  // this card). Larry, Aug 29: "PRIMARY is by definition a STAKEHOLDER" --
  // not a demotion, there's a real sense in which PRIMARY reports to the
  // Stakeholders to do the role well, so this is PRIMARY handing the card
  // back to that reporting relationship, not losing standing on it. Only
  // one row can ever match role:'primary' -- not a DB constraint, this
  // function IS the enforcement, called every time a new Primary is
  // picked (_csSaveRole) before the new one is written.
  //
  // Sept 12 2026, Larry: "the previous PRIMARY becomes a KEY STAKEHOLDER,
  // unless that is manually changed -- playing the odds!" -- whoever just
  // ran the card is odds-on to still be worth deferring to, so the
  // hand-off now defaults them to 🔑 Key Stakeholder (is_key:true)
  // instead of a plain Stakeholder row. Still just a starting default,
  // same as any other Cast placement -- the 🔑 checkbox on their row
  // toggles it off same as it always has. Deliberately does NOT touch
  // is_primary (★ Primary Doer, since the same re-split) -- accountability
  // changing hands has nothing to do with who's actually doing the work;
  // if the outgoing PRIMARY also happens to be starred as the doer, they
  // stay starred.
  async function _csPriorPrimaryToStakeholder(cardType, cardId, keepRowId){
    var _sb=T().sb; if(!_sb) return;
    try{
      var prior=await _sb.from('card_roles').select('id').eq('card_type',cardType).eq('card_id',cardId).eq('role','primary').neq('id',keepRowId);
      var rows=(!prior.error && prior.data) ? prior.data : [];
      for(var i=0;i<rows.length;i++){
        await _sb.from('card_roles').update({role:'stakeholder', is_key:true}).eq('id', rows[i].id);
      }
    }catch(e){}
  }

  // Stakeholder cascade (Aug 28 2026, Larry): "The PRIMARY person is
  // responsible for that card AND all child cards UNLESS specifically
  // assigned to another person. If another person is assigned, the
  // PRIMARY person from the level above is automatically a STAKEHOLDER
  // as they are responsible for the larger hierarchy." Fires the moment a
  // card lands its own explicit Primary (solo or empty tacit-assignment
  // above, or an explicit pick in _csSaveRole -- accountability changing
  // hands, not the ★ Primary Doer star, see Sept 12 2026 notes above) --
  // walks every ancestor level all the way to the top of the chain, and
  // for each level whose own
  // effective primary (reusing the same climb-if-empty resolver
  // everything else here uses) differs from this card's own primary,
  // writes a REAL card_roles row (role:'stakeholder') for that person on
  // THIS card -- not just a display computation, so it shows up on the
  // Call Sheet, can be removed by hand if Larry disagrees on a specific
  // card, and doesn't silently change again if the ancestor's own primary
  // is reassigned later. Briefing Cards have no cluster_id chain of their
  // own -- same as the empty-badge climb, starts at the card's own
  // source_header_id (the Idea Header it was spun off from) and climbs
  // the normal Idea chain from there.
  async function _csApplyAncestorStakeholders(cardType, cardId, ownPrimaryUid){
    if(!cardId || !ownPrimaryUid) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var rolesRes=await _sb.from('card_roles').select('user_id').eq('card_type',cardType).eq('card_id',cardId);
      var have={}; (rolesRes.data||[]).forEach(function(r){ have[r.user_id]=true; });
      have[ownPrimaryUid]=true;

      var startId=null;
      if(cardType==='briefing_card'){
        var bc=await _sb.from('briefing_cards').select('source_header_id').eq('id',cardId).maybeSingle();
        startId=(!bc.error && bc.data) ? bc.data.source_header_id : null;
      } else {
        var idea=await _sb.from('ideas').select('cluster_id').eq('id',cardId).maybeSingle();
        startId=(!idea.error && idea.data) ? idea.data.cluster_id : null;
      }

      var toAdd=[], curId=startId, guard=0;
      while(curId && guard<25){
        guard++;
        await _sboardEnsureEffectivePrimaryRaw('idea', [curId]);
        var levelPrimary=_sboardEffectivePrimaryUidRaw('idea', curId);
        if(levelPrimary && !have[levelPrimary] && toAdd.indexOf(levelPrimary)===-1) toAdd.push(levelPrimary);
        var next=await _sb.from('ideas').select('cluster_id').eq('id',curId).maybeSingle();
        curId=(!next.error && next.data) ? next.data.cluster_id : null;
      }
      if(!toAdd.length) return;
      for(var i=0;i<toAdd.length;i++){
        // 🔑 Key, Sept 23 2026 -- Larry: "there is the chain!" The PRIMARY
        // of every level above is accountable for everything under it, so
        // they land here as a KEY Stakeholder, the same way a replaced
        // PRIMARY already stays on as 🔑 Key.
        try{ await _sb.from('card_roles').insert({card_type:cardType, card_id:cardId, role:'stakeholder', is_key:true, user_id:toAdd[i]}); }catch(e){}
      }
      await _sboardEnsureMemberInitials(toAdd);
      if(_csItem && String(cardId)===String(_csItem.id)) await _csLoadRoles(_csItem);
    }catch(e){}
  }

  // CAST Phase 2 (Sept 22 2026) -- create a Cast person (not a T2T
  // member yet) by name. Their id is used on cards exactly where a
  // member's login id would go; if they later join with the same email,
  // the database moves their card roles to the real login automatically
  // (link_cast_person_on_join). Pushed straight into both people caches
  // (Idea side _tmAllMembersCache, Briefing side _bbAllMembersCache) and
  // the initials cache, so the new name shows everywhere right away.
  async function _castAddPerson(name, email){
    name=String(name||'').trim();
    if(!name) return {ok:false,msg:'Type a name.'};
    var _sb=T().sb; if(!_sb) return {ok:false,msg:'Not connected.'};
    try{
      var ins=await _sb.from('cast_people').insert({name:name, email:(email&&String(email).trim())||null}).select('id,name,email,phone').single();
      if(ins.error) throw ins.error;
      var parts=name.split(/\s+/);
      var initials=(parts.length>1 ? parts[0][0]+parts[parts.length-1][0] : name.slice(0,2)).toUpperCase();
      var person={user_id:ins.data.id, name:ins.data.name, email:ins.data.email||'', phone:ins.data.phone||'', initials:initials, is_member:false};
      if(_tmAllMembersCache) _tmAllMembersCache.push(person);
      if(window.T2TBriefingBoard && T2TBriefingBoard.pushMemberToCache) T2TBriefingBoard.pushMemberToCache(person);
      _sboardAssignedCache[person.user_id]={name:person.name, initials:initials};
      return {ok:true, person:person};
    }catch(e){ return {ok:false, msg:(e&&e.message)||'Could not add that person.'}; }
  }
  // CAST Phase 2 (Sept 22 2026): `who` is an email (old callers), or an
  // object {uid} for a picked row, or {newName} to create a brand-new
  // Cast person (non-member) first.
  async function _csInsertRole(role, who, isBoardMember){
    if(!who || !_csItem) return {ok:false,msg:'Type a name or email.'};
    var match=null;
    if(typeof who==='object' && who.newName){
      var made=await _castAddPerson(who.newName);
      if(!made.ok) return made;
      match=made.person;
    } else if(typeof who==='object' && who.uid){
      match=(_tmAllMembersCache||[]).filter(function(m){ return String(m.user_id)===String(who.uid); })[0];
    } else {
      match=(_tmAllMembersCache||[]).filter(function(m){ return String(m.email||'').toLowerCase()===String(who).toLowerCase(); })[0]
        || (_tmAllMembersCache||[]).filter(function(m){ return String(m.name||'').toLowerCase()===String(who).toLowerCase(); })[0];
    }
    if(!match) return {ok:false,msg:'No one found by that name or email. Pick “+ Add” to add them as a new person.'};
    var _sb=T().sb; if(!_sb) return {ok:false,msg:'Not connected.'};
    try{
      var meRes=await _sb.auth.getUser();
      var me=meRes && meRes.data ? meRes.data.user : null;
      // Board of Directors capture, Sept 2 2026 (Idea Storyboards, design
      // lock second amendment): a Stakeholder starts flagged 🔑 Key
      // Stakeholder automatically when added as a Board of Directors
      // member (opt-out from there); an ordinary Stakeholder starts
      // unflagged (opt-in later, self-only -- see T2TData.setKeyStakeholder,
      // or the Call Sheet's own 🔑 checkbox, _csToggleKey below, which is
      // the live path for this today). Sept 12 2026: this used to flag a
      // separate is_primary_stakeholder column -- unified onto is_key, the
      // same 🔑 Key Stakeholder flag the full Call Sheet already showed.
      // Routed through T2TData.addStakeholderToCast, which sets that
      // starting state atomically with the row itself, instead of the
      // bare insert every other role still uses here.
      if(role==='stakeholder'){
        var sres=await T2TData.addStakeholderToCast(_csItem.id, match.user_id, !!isBoardMember);
        if(!sres.ok) return sres;
      } else {
        var insRow={card_type:_csCardType||'idea', card_id:_csItem.id, role:role, user_id:match.user_id, added_by: me?me.id:null};
        // Sept 15 2026, Master BB card: "Collaborator Projects need
        // accept/reject toggle by person assigned." Only Team/Facilitator/
        // Facilitator-qualified carry real edit access, so only those three
        // gate on acceptance -- and only when someone else is doing the
        // assigning; picking one of these for yourself (rare, but the Call
        // Sheet doesn't block it) needs no invite step. See
        // T2TData.pendingCollaboratorEntries/respondToCollaboratorInvite
        // in header-data.js for where the person accepts or declines.
        if(['team','facilitator','facilitator_qualified'].indexOf(role)!==-1 && me && String(match.user_id)!==String(me.id)){
          insRow.status='pending';
        }
        var ins=await _sb.from('card_roles').insert(insRow);
        if(ins.error) throw ins.error;
      }
      await _csLoadRoles(_csItem);
      _sboardInvalidateEffPrimary();
      await _csAutoPrimaryIfSolo();
      await _csAutoPrimaryIfEmpty();
      if(_csOnRosterChange) _csOnRosterChange();
      return {ok:true};
    }catch(e){ return {ok:false,msg:(e&&e.message)||'Could not add them.'}; }
  }

  // Direct PRIMARY assign, Sept 19 2026 -- the NEW card's single-head
  // (👤) button: Larry wants it to show the same roster the VIEW button
  // already lists, and clicking a name there to assign that person
  // PRIMARY right away -- no picker screen, no email typing. This is the
  // one card_roles insert that skips _csInsertRole's email lookup
  // entirely (idea-capture.js already has the person's user_id straight
  // from the roster row) but otherwise mirrors _csSaveRole's own
  // newRole==='primary' branch: same Stakeholder cascade
  // (_csApplyAncestorStakeholders), same solo/empty tacit-assignment
  // backfills, same roster-changed callback. Bridged onto
  // window.T2TStoryboard below so idea-capture.js (a separate file) can
  // call it the instant a NEW card finishes saving.
  // Sept 22 2026 fix -- Larry, Master BB: confirmed (again) that PRIMARY
  // here always means the accountability role (role='primary' --
  // "responsible for making it happen"), never the separate ★ Primary
  // Doer/is_primary star; the Doer is a later, separate pick the PRIMARY
  // person makes. This function was built Sept 19 for the brand-new-card
  // popup only, where a blind insert was safe -- a card that doesn't
  // exist yet can't already have a PRIMARY to collide with. Reused as-is
  // on an EXISTING card (the back-of-card head icon below), it would
  // leave two role='primary' rows on the same card at once whenever
  // someone other than the current PRIMARY got picked -- the same "at
  // most one" invariant _csSaveRole's own pick-Primary branch already
  // protects (_csPriorPrimaryToStakeholder), just missing here. Now does
  // the same: demotes whoever else holds PRIMARY on this card to
  // Stakeholder first, and updates the chosen person's own existing row
  // in place instead of inserting a second one if they're already on the
  // card in some other role.
  // opts.fromAbove (Sept 23 2026, project-level Cast): the person was
  // picked from the team one level up, or passed down as a Stakeholder --
  // mark their PRIMARY row with the gold ★ "carried over from the parent"
  // (is_parent_connection) so the thread between levels shows.
  async function _csAssignPrimaryDirect(item, cardType, userId, opts){
    opts=opts||{};
    if(!item || !item.id || !userId) return {ok:false, msg:'Nothing to assign PRIMARY to.'};
    var _sb=T().sb; if(!_sb) return {ok:false, msg:'Not connected.'};
    try{
      var ct=cardType||'idea';
      var existing=await _sb.from('card_roles').select('id').eq('card_type',ct).eq('card_id',item.id).eq('user_id',userId).maybeSingle();
      var existingId=(existing.data && existing.data.id) || null;
      // Demote every OTHER PRIMARY on this card to Stakeholder (never
      // deletes -- same as _csPriorPrimaryToStakeholder/Aug 29 2026:
      // "PRIMARY is by definition a STAKEHOLDER").
      var priorRes=await _sb.from('card_roles').select('id').eq('card_type',ct).eq('card_id',item.id).eq('role','primary');
      var priorRows=(!priorRes.error && priorRes.data) ? priorRes.data : [];
      for(var i=0;i<priorRows.length;i++){
        if(existingId && String(priorRows[i].id)===String(existingId)) continue;
        await _sb.from('card_roles').update({role:'stakeholder', is_key:true}).eq('id', priorRows[i].id);
      }
      if(existingId){
        var updFields={role:'primary', status:'accepted'};
        if(opts.fromAbove) updFields.is_parent_connection=true;
        var upd=await _sb.from('card_roles').update(updFields).eq('id', existingId);
        if(upd.error) throw upd.error;
      } else {
        var meRes=await _sb.auth.getUser();
        var me=meRes && meRes.data ? meRes.data.user : null;
        var ins=await _sb.from('card_roles').insert({
          card_type:ct, card_id:item.id, role:'primary',
          user_id:userId, added_by: me?me.id:null, status:'accepted',
          is_parent_connection: !!opts.fromAbove
        });
        if(ins.error) throw ins.error;
      }
      await _csApplyAncestorStakeholders(ct, item.id, userId);
      _csItem=item; _csCardType=ct;
      await _csLoadRoles(item);
      _sboardInvalidateEffPrimary();
      delete _sboardCardPrimaryCache[_sboardCpKey(ct, item.id)];
      await _csAutoPrimaryIfSolo();
      await _csAutoPrimaryIfEmpty();
      await _sboardEnsureEffectivePrimaryRaw(ct, [item.id]);
      if(_csOnRosterChange) _csOnRosterChange();
      return {ok:true};
    }catch(e){ console.warn('Could not assign PRIMARY directly', e); return {ok:false, msg:(e&&e.message)||'Could not assign PRIMARY.'}; }
  }

  // New adds default to Cast Member -- Session 255, replacing the old
  // per-role add buttons. Click the name afterward to pick a different
  // role; nothing forces Cast Member to stick.
  // Sept 14 2026: this default is now also the deliberate no-edit floor --
  // adding someone no longer hands them edit access. That only happens if
  // someone picks Team (or Primary/Facilitator/Facilitator-qualified, or
  // Key Stakeholder) for them afterward.
  async function _csConfirmAdd(email){
    var errEl=document.getElementById('cs-error');
    if(!email || !_csItem) return;
    var res=await _csInsertRole('cast_member', email);
    if(!res.ok){ if(errEl){ errEl.textContent=res.msg; errEl.style.display='block'; } return; }
    if(errEl) errEl.style.display='none';
    var form=document.getElementById('cs-add-form'); if(form) form.style.display='none';
    var input=document.getElementById('cs-add-email'); if(input) input.value='';
    _csRefreshUI();
  }

  // Change a person's role in place, Session 255 -- one card_roles row
  // per person per card now, so this updates that same row's role
  // instead of inserting a second one. Clears is_key if they're moved
  // off Stakeholder, since the toggle only makes sense there.
  //
  // Sept 12 2026, Larry re-split PRIMARY (the role) from ★ Primary Doer
  // (is_primary) -- see the CS_ROLE_ORDER comment above. Picking Primary
  // here no longer touches is_primary at all; whoever's starred as
  // Primary Doer stays starred regardless of who's accountable now. Only
  // the accountability hand-off (demoting whoever held role='primary'
  // before) still happens here, via _csPriorPrimaryToStakeholder.
  async function _csSaveRole(rowId, newRole){
    if(!rowId || !_csItem) return;
    var _sb=T().sb; if(!_sb) return;
    // Captured before any of the writes below -- this row's user_id
    // doesn't change here (only its role does), and the Stakeholder
    // cascade at the bottom needs it once newRole is 'primary'.
    var row=(_csRoles||[]).filter(function(r){ return String(r.id)===String(rowId); })[0];
    try{
      if(newRole==='primary'){
        // Aug 29 2026, Larry: "PRIMARY is by definition a STAKEHOLDER
        // (responsible for making whatever it is happen)" -- so whoever
        // held Primary before this pick doesn't just lose the role, they
        // fall back to being a Stakeholder on this same card, not a role
        // left dangling as "Primary". See _csPriorPrimaryToStakeholder.
        await _csPriorPrimaryToStakeholder(_csCardType||'idea', _csItem.id, rowId);
      }
      var patch={role:newRole};
      if(newRole!=='stakeholder') patch.is_key=false;
      // Sept 15 2026: picking Team/Facilitator/Facilitator-qualified for
      // someone else from this panel is exactly as much "assigned to
      // another person" as the add-form path above -- same pending gate,
      // same self-assignment exception. Any other role (or moving back to
      // one) always lands accepted; nothing else in this file has ever
      // needed to distinguish, so this is the one place that resets it.
      var _meResForRole=await _sb.auth.getUser();
      var _meForRole=_meResForRole && _meResForRole.data ? _meResForRole.data.user : null;
      var _gatedRolesForSave=['team','facilitator','facilitator_qualified'];
      patch.status=(_gatedRolesForSave.indexOf(newRole)!==-1 && row && _meForRole && String(row.user_id)!==String(_meForRole.id)) ? 'pending' : 'accepted';
      var upd=await _sb.from('card_roles').update(patch).eq('id', rowId);
      if(upd.error) throw upd.error;
      if(newRole==='primary' && row){
        // Stakeholder cascade (Aug 28 2026, see _csApplyAncestorStakeholders)
        // -- missing here until Aug 29 2026 (Session 259 follow-up, Larry:
        // "BOOK was assigned to Rachel... I should automatically be a
        // Stakeholder on Rachel's card"). Picking Primary from this same
        // role panel is exactly as much "specifically assigned to another
        // person" as the solo/empty-tacit cases (_csAutoPrimaryIfSolo/
        // _csAutoPrimaryIfEmpty) -- those already called this; this panel
        // just never had. Sept 12 2026: no longer also triggered by the
        // ★ Primary Doer star (_csTogglePrimaryDoer) -- that's a separate
        // flag now, not an accountability change. Only on the pick-Primary
        // branch, using the row's own user_id captured above.
        await _csApplyAncestorStakeholders(_csCardType||'idea', _csItem.id, row.user_id);
      }
      await _csLoadRoles(_csItem);
      _sboardInvalidateEffPrimary();
      await _csAutoPrimaryIfSolo();
      await _csAutoPrimaryIfEmpty();
      // Sept 21 2026 fix -- same async-gap fix as _csTogglePrimaryDoer
      // just above: re-resolve THIS card's effective primary before
      // handing off to the render callback, so a role change that alters
      // who the card-front badge should show (e.g. picking PRIMARY when
      // nobody's starred yet) doesn't depend on a fetch racing the very
      // next paint.
      await _sboardEnsureEffectivePrimaryRaw(_csCardType||'idea', [_csItem.id]);
      _csRefreshUI();
      if(_csOnRosterChange) _csOnRosterChange();
    }catch(e){ var errEl=document.getElementById('cs-error'); if(errEl){ errEl.textContent=(e&&e.message)||'Could not update their role.'; errEl.style.display='block'; } }
  }

  // Contact info, Session 255 -- Larry: anyone can edit anyone's phone or
  // email right from the card, not just that person editing their own.
  // Writes to members.phone/members.email (see update_member_contact),
  // so it's a real, board-wide update to that person's directory entry,
  // not a per-card copy -- the same value shows up everywhere they appear.
  async function _csSaveContact(uid, phone, email){
    if(!uid) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      // CAST Phase 2 (Sept 22 2026): a Cast person (not a member yet)
      // keeps their contact info on their own cast_people row. Adding an
      // email here is also what lets their cards move over to their real
      // login automatically once they join with that same email.
      var who=_csMemberLookup(uid);
      if(who && who.is_member===false){
        var patch={}; if(phone!==undefined) patch.phone=phone; if(email!==undefined) patch.email=email;
        var cres=await _sb.from('cast_people').update(patch).eq('id', uid);
        if(cres.error) throw cres.error;
        for(var k in patch) who[k]=patch[k];
        return;
      }
      var res=await _sb.rpc('update_member_contact', {p_user_id:uid, p_phone:(phone===undefined?null:phone), p_email:(email===undefined?null:email)});
      if(res.error) throw res.error;
      await _tmFetchAllMembers();
    }catch(e){
      var errEl=document.getElementById('cs-error');
      if(errEl){ errEl.textContent=(e&&e.message)||'Could not save that.'; errEl.style.display='block'; }
    }
  }

  async function _csRemoveRole(rowId){
    if(!rowId || !_csItem) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var del=await _sb.from('card_roles').delete().eq('id', rowId);
      if(del.error) throw del.error;
      await _csLoadRoles(_csItem);
      _sboardInvalidateEffPrimary();
      await _csAutoPrimaryIfSolo();
      // A removal is exactly how a card can newly land at zero people --
      // Aug 29 2026, Larry: an empty card owes its own real Primary row
      // just as much right after a removal as it does on first open.
      await _csAutoPrimaryIfEmpty();
      _csRefreshUI();
      if(_csOnRosterChange) _csOnRosterChange();
    }catch(e){ var errEl=document.getElementById('cs-error'); if(errEl){ errEl.textContent=(e&&e.message)||'Could not remove them.'; errEl.style.display='block'; } }
  }

  async function _csSaveNotes(rowId, notes){
    if(!rowId) return;
    var _sb=T().sb; if(!_sb) return;
    try{ await _sb.from('card_roles').update({notes:notes}).eq('id', rowId); }catch(e){}
  }

  // Stakeholder Survey, Sept 14 2026 -- same save-on-blur pattern as
  // Notes, just two more columns.
  async function _csSaveNeeds(rowId, needs){
    if(!rowId) return;
    var _sb=T().sb; if(!_sb) return;
    try{ await _sb.from('card_roles').update({needs:needs}).eq('id', rowId); }catch(e){}
  }
  async function _csSaveDesires(rowId, desires){
    if(!rowId) return;
    var _sb=T().sb; if(!_sb) return;
    try{ await _sb.from('card_roles').update({desires:desires}).eq('id', rowId); }catch(e){}
  }

  // Sept 12 2026, Larry confirmed this is already right: 🔑 Key
  // Stakeholder is a plain per-row flag with no exclusivity -- unlike
  // PRIMARY (role) or ★ Primary Doer (is_primary), which each allow only
  // one per card, any number of Stakeholder rows can be 🔑'd at once.
  // "Could be more than one person, like a board of directors where we
  // cannot have just one and not the others and they cannot be simply
  // stakeholders (politics)." Nothing to change here -- confirming for
  // the record.
  async function _csSetPassDown(rowId, on){
    if(!rowId) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var res=await _sb.rpc('set_stakeholder_pass_down', {p_role_id: rowId, p_on: !!on});
      if(res.error) throw res.error;
      await _csLoadRoles(_csItem);
      _csRefreshUI();
    }catch(e){ var errEl=document.getElementById('cs-error'); if(errEl){ errEl.textContent=(e&&e.message)||'Could not update them.'; errEl.style.display='block'; } }
  }

  async function _csToggleKey(rowId){
    if(!rowId) return;
    var row=(_csRoles||[]).filter(function(r){ return String(r.id)===String(rowId); })[0];
    if(!row) return;
    var _sb=T().sb; if(!_sb) return;
    try{
      var upd=await _sb.from('card_roles').update({is_key: !row.is_key}).eq('id', rowId);
      if(upd.error) throw upd.error;
      await _csLoadRoles(_csItem);
      _csRefreshUI();
    }catch(e){ var errEl=document.getElementById('cs-error'); if(errEl){ errEl.textContent=(e&&e.message)||'Could not update them.'; errEl.style.display='block'; } }
  }

  // ---- 👥 People dropdown -- Session 226 (Aug 19) design, built Aug 19
  // 2026 after the four-role Stakeholder model shipped (Session 228).
  // Reached from the card back's own 👥 icon (was 📋, jumping straight to
  // the full Call Sheet -- see the sb-people-btn wiring below), this opens
  // in place exactly like the board's own VIEW/Type/Title dropdowns: a
  // small list right where you clicked, not a jump to a full screen,
  // showing everyone currently on the card across all five roles. Bottom
  // row carries Larry's three actions: (+) add someone -- pick a role
  // first (defaults to Cast Member, the most common "put someone on this"
  // case), then the same name/email picker/suggest-list every other add
  // flow on this board uses (_csRenderSuggestions, reused as-is by
  // pointing its data-role-suggest at whichever role is picked) -- ☎️ to
  // open the full three-box Call Sheet screen when more detail (notes,
  // KEY toggle) is actually needed, and (−) to reveal a ✕ next to each
  // row so someone can be removed right here, no trip to the full screen.
  // Shares _csRoles/_csItem and the card_roles helpers above with the
  // full screen -- this is a second, lighter doorway onto the same data,
  // not a parallel system, and _csRefreshUI keeps both in sync if a
  // change happens to come from the other one.
  var _sbPeopleRemoveMode = false;
  var _sbPeopleAddRole = 'cast_member';
  // Board of Directors capture, Sept 2 2026 -- only meaningful while
  // _sbPeopleAddRole==='stakeholder' (see the checkbox this backs,
  // wired in _sboardOpenPeopleDropdown below); reset false whenever the
  // add form opens or the role picker moves off Stakeholder, so a stale
  // checked state from a previous add can never silently carry over.
  var _sbPeopleAddIsBoardMember = false;
  var _sbPeopleBackFn = null;
  // Session 230 (Aug 20) bug: the menu below is part of THIS card's own
  // overlay markup (rebuilt fresh every open, see id="sb-people-menu"
  // a bit further down), but the moment it's used it gets reparented
  // onto <body> so position:fixed works -- and reparenting never gets
  // undone when the card closes. Opening a second card renders a
  // second, independent element with the same id, so the DOM ends up
  // with two #sb-people-menu nodes at once. getElementById only ever
  // returns the FIRST one in document order, which after a reparent is
  // whichever was appended to <body> earliest -- not necessarily the
  // one that belongs to the card that's open right now. That's what
  // made the dropdown look like it "never closes" (a click meant to
  // toggle the current card's menu can silently open/repopulate a
  // stale leftover from an earlier card instead) and left orphaned
  // toolbars floating on the board after the card itself was closed.
  // Tracking the live element by reference (not by re-querying the id)
  // sidesteps the ambiguity, and removing the previous one before
  // swapping to a new card's menu keeps at most one ever in the DOM.
  var _sbPeopleMenuEl = null;

  function _sbPeopleRenderList(){
    var listEl=document.getElementById('sb-people-list');
    if(!listEl) return; // dropdown not open -- no-op, safe to call from anywhere
    var rows=(_csRoles||[]).slice().sort(function(a,b){
      return CS_ROLE_ORDER.indexOf(a.role)-CS_ROLE_ORDER.indexOf(b.role);
    });
    if(!rows.length){
      listEl.innerHTML='<div class="sc-cdrop-row sb-people-row" style="cursor:default;opacity:.6">Nobody yet</div>';
      return;
    }
    listEl.innerHTML=rows.map(function(r){
      var m=_csMemberLookup(r.user_id);
      var name=m?(m.name||m.email||'(unknown)'):'(unknown)';
      var star=r.is_parent_connection?'<span class="cs-parent-star" title="Carried over from the parent">★</span>':'';
      var key=(r.role==='stakeholder'&&r.is_key)?'<span class="cs-pr-keytag">KEY</span>':'';
      return '<div class="sc-cdrop-row sb-people-row">'
        +'<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+CS_ROLE_SYM[r.role]+' '+key+star+_esc9710(name)+'</span>'
        +'<span style="display:flex;align-items:center;flex-shrink:0">'
          +'<span class="sc-view-row-role">'+CS_ROLE_LABEL[r.role]+'</span>'
          +(_sbPeopleRemoveMode?'<button type="button" class="sb-people-x" data-rowid="'+_esc9710(r.id)+'" title="Remove">✕</button>':'')
        +'</span>'
      +'</div>';
    }).join('');
  }

  function _sbPeopleRenderRolePicker(){
    var wrap=document.getElementById('sb-people-rolepick'); if(!wrap) return;
    wrap.innerHTML=CS_ROLE_ORDER.map(function(role){
      return '<button type="button" class="sb-people-rolepick-btn'+(role===_sbPeopleAddRole?' active':'')+'" data-role="'+role+'" title="Add as '+CS_ROLE_LABEL[role]+'">'+CS_ROLE_SYM[role]+'</button>';
    }).join('');
  }

  async function _sbPeopleConfirmAdd(email){
    var errEl=document.getElementById('sb-people-error');
    if(!email) return;
    var res=await _csInsertRole(_sbPeopleAddRole, email, _sbPeopleAddIsBoardMember);
    if(!res.ok){ if(errEl){ errEl.textContent=res.msg; errEl.style.display='block'; } return; }
    if(errEl) errEl.style.display='none';
    var form=document.getElementById('sb-people-addform'); if(form) form.style.display='none';
    var input=document.getElementById('sb-people-add-email'); if(input) input.value='';
    _sbPeopleAddIsBoardMember=false;
    var boardCb=document.getElementById('sb-people-board-cb'); if(boardCb) boardCb.checked=false;
    _csRefreshUI();
  }

  // Generalized Session 234 (Aug 21) to work for any card_type, not just
  // 'idea' -- Larry wants the same 👥 button/dropdown on Briefing Cards
  // too. cardType/menuEl let a caller outside this file (briefing-board.js,
  // via the T2TStoryboard bridge) supply its own card_roles card_type and
  // its own menu element instead of always assuming the Idea Card's own
  // #sb-people-menu. The full ☎️ Call Sheet screen stays Idea-Card-only
  // for now (it leans on Idea-Card-specific chrome like closeSbDetail/
  // openCallSheet's breadcrumb) -- omitted from the dropdown entirely for
  // any other card type rather than half-wiring a button that'd break.
  async function _sboardOpenPeopleDropdown(triggerEl, item, backFn, cardType, menuEl){
    cardType = cardType || 'idea';
    var menu = menuEl || document.getElementById('sb-people-menu');
    // If the card that's open now rendered a DIFFERENT people-menu than
    // the one we last touched, the old one is a dead leftover -- still
    // sitting in <body>, possibly still visible -- so remove it before
    // it can confuse getElementById/reuse on some later click.
    if(_sbPeopleMenuEl && _sbPeopleMenuEl!==menu && _sbPeopleMenuEl.parentNode){
      _sbPeopleMenuEl.parentNode.removeChild(_sbPeopleMenuEl);
    }
    _sbPeopleMenuEl=menu;
    if(!triggerEl || !menu || !item) return;
    var willOpen=menu.hidden;
    _sboardCloseAllDropdowns(willOpen?menu.id:null);
    if(!willOpen){ menu.hidden=true; return; }

    // _csItem/_csCardType drive every card_roles read/write below
    // (_csLoadRoles, _csInsertRole, _csRemoveRole, _csToggleKey,
    // _csTogglePrimaryDoer) -- setting them here (not just inside
    // openCallSheet) fixes a real bug: add/remove/star from this compact
    // dropdown silently did nothing if the full Call Sheet screen had
    // never been opened first this session, since _csItem stayed null.
    _csItem=item;
    _csCardType=cardType;
    // Aug 28 2026 -- this compact dropdown is only ever opened from the
    // Idea Board's own tiles (Briefing Board uses the full Call Sheet
    // screen exclusively, see openCallSheet's own comment), so it always
    // has renderSeaBoard in scope to redraw the badge with once closed.
    _csOnRosterChange=function(){ if(typeof renderSeaBoard==='function') renderSeaBoard(true); };
    _sbPeopleBackFn=backFn||function(){ openSbDetail(item); };
    _sbPeopleRemoveMode=false;
    _sbPeopleAddRole='cast_member';
    _sbPeopleAddIsBoardMember=false;

    var isIdea=(cardType==='idea');
    var _sbBoardOffNow=_csBoardInitialsOff();
    menu.innerHTML='<div id="sb-people-list"></div>'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:calc(10px * var(--fg-text-scale,1));color:#5b5b56;padding:4px 2px;border-top:1px solid #e4ded0">'
        +'<span>Initials on front</span>'
        +'<div class="sb-gear-tabs" id="sb-people-hide-badge-toggle" style="margin-bottom:0;width:auto;min-width:88px">'
          +'<button type="button" class="sb-gear-tab'+((!item.show_primary_badge||_sbBoardOffNow)?'':' active')+'" data-hide="0" style="padding:3px 8px">ON</button>'
          +'<button type="button" class="sb-gear-tab'+((!item.show_primary_badge||_sbBoardOffNow)?' active':'')+'" data-hide="1" style="padding:3px 8px">OFF</button>'
        +'</div>'
      +'</div>'
      +_csInitialsNoteHTML()
      +'<div class="sc-cdrop-addrow">'
        +'<button type="button" class="sc-dotted-add-btn" id="sb-people-add-btn" title="Add someone">+</button>'
        +(isIdea?'<button type="button" class="sc-dotted-add-btn sb-people-call" id="sb-people-call-btn" title="Open the full Call Sheet">☎️</button>':'')
        +'<button type="button" class="sc-dotted-add-btn sc-dotted-remove-btn" id="sb-people-remove-btn" title="Remove someone">−</button>'
      +'</div>'
      +'<div class="sc-view-addform" id="sb-people-addform" style="display:none">'
        +'<div class="sb-people-rolepick" id="sb-people-rolepick"></div>'
        // Board of Directors, Sept 2 2026 -- only shown while adding as
        // Stakeholder (see the rolePick handler below, which toggles
        // this and _sbPeopleAddIsBoardMember together). Board members
        // default to the Primary Stakeholder rank automatically (opt-
        // out from there); this checkbox is that one starting decision,
        // captured at add time, not a permanent designation anyone but
        // the Stakeholder themselves can change afterward.
        +'<div id="sb-people-board-toggle" style="display:none;margin:2px 0 6px">'
          +'<label style="font-size:calc(10px * var(--fg-text-scale,1));color:#5b5b56;display:flex;align-items:center;gap:6px;cursor:pointer">'
            +'<input type="checkbox" id="sb-people-board-cb"> Board of Directors'
          +'</label>'
        +'</div>'
        +'<div class="tm-add-wrap">'
          +'<input type="text" id="sb-people-add-email" placeholder="Type a name or email..." autocomplete="off">'
          +'<div class="tm-add-suggest cs-add-suggest" data-role-suggest="cast_member" id="sb-people-add-suggest" style="display:none"></div>'
        +'</div>'
        +'<button type="button" class="sc-ov-btn save sc-view-add-confirm" id="sb-people-add-confirm">Add</button>'
        +'<div id="sb-people-error" class="sc-view-add-error" style="display:none"></div>'
      +'</div>';

    if(menu.parentElement!==document.body) document.body.appendChild(menu);
    menu.onclick=function(e){
      e.stopPropagation();
      var x=e.target.closest('.sb-people-x');
      if(x){ _csRemoveRole(x.getAttribute('data-rowid')); }
    };

    var r=triggerEl.getBoundingClientRect();
    menu.style.left=r.left+'px';
    menu.style.top=(r.bottom+4)+'px';
    menu.style.minWidth=Math.max(210,r.width)+'px';
    menu.hidden=false;
    var mr=menu.getBoundingClientRect();
    if(mr.right>window.innerWidth-8) menu.style.left=Math.max(8,window.innerWidth-8-mr.width)+'px';

    await _tmFetchAllMembers();
    await _csLoadRoles(item);
    // Aug 28 2026 -- catches a card that's sat at exactly one assignee
    // since before this rule existed (or since the last edit): opening
    // the dropdown is enough to make the star real, not just an edit.
    await _csAutoPrimaryIfSolo();
    // Aug 29 2026, Larry -- same backfill for a card that's sat completely
    // empty: opening the dropdown resolves the climb and writes it as a
    // real Primary row, so the Cast stops saying "Nobody yet" the moment
    // anyone looks, not just after the next edit.
    await _csAutoPrimaryIfEmpty();
    _sbPeopleRenderList();
    _sbPeopleRenderRolePicker();

    var addBtn=document.getElementById('sb-people-add-btn');
    var addForm=document.getElementById('sb-people-addform');
    var emailInput=document.getElementById('sb-people-add-email');
    var suggBox=document.getElementById('sb-people-add-suggest');
    var rolePick=document.getElementById('sb-people-rolepick');
    var boardToggle=document.getElementById('sb-people-board-toggle');
    var boardCb=document.getElementById('sb-people-board-cb');
    var confirmBtn=document.getElementById('sb-people-add-confirm');
    var callBtn=document.getElementById('sb-people-call-btn');
    var removeBtn=document.getElementById('sb-people-remove-btn');
    // Aug 29 2026, Larry: "that should be a toggle: ON or OFF" -- replaced
    // the old "Hide initials on front" checkbox with an explicit ON/OFF
    // pair (ON = initials show, matching hide_primary_badge=false) so the
    // state reads directly rather than through a double negative.
    var hideBadgeToggle=document.getElementById('sb-people-hide-badge-toggle');
    if(hideBadgeToggle) hideBadgeToggle.addEventListener('click', function(e){
      var btn=e.target.closest('.sb-gear-tab'); if(!btn) return;
      var hide=(btn.getAttribute('data-hide')==='1');
      hideBadgeToggle.querySelectorAll('.sb-gear-tab').forEach(function(b){ b.classList.toggle('active', b===btn); });
      _csSetHideBadge(hide);
    });

    if(addBtn) addBtn.addEventListener('click', function(){
      _sbPeopleRemoveMode=false; _sbPeopleRenderList();
      var opening=addForm.style.display==='none';
      addForm.style.display=opening?'block':'none';
      if(opening){ _csRenderSuggestions(''); }
    });
    if(rolePick) rolePick.addEventListener('click', function(e){
      var btn=e.target.closest('.sb-people-rolepick-btn'); if(!btn) return;
      _sbPeopleAddRole=btn.getAttribute('data-role');
      _sbPeopleRenderRolePicker();
      if(suggBox) suggBox.setAttribute('data-role-suggest', _sbPeopleAddRole);
      _csRenderSuggestions(emailInput?emailInput.value:'');
      // Board of Directors checkbox only makes sense while adding as
      // Stakeholder -- hide (and clear) it the moment the picker moves
      // to any other role, so a stale checked state can't silently
      // carry into a Primary/Cast Member add.
      var isStake=(_sbPeopleAddRole==='stakeholder');
      if(boardToggle) boardToggle.style.display=isStake?'block':'none';
      if(!isStake){ _sbPeopleAddIsBoardMember=false; if(boardCb) boardCb.checked=false; }
    });
    if(boardCb) boardCb.addEventListener('change', function(){ _sbPeopleAddIsBoardMember=!!boardCb.checked; });
    if(emailInput){
      emailInput.addEventListener('input', function(){ _csRenderSuggestions(emailInput.value); });
      emailInput.addEventListener('focus', function(){ _csRenderSuggestions(emailInput.value); });
      emailInput.addEventListener('keydown', function(e){ if(e.key==='Enter'){ e.preventDefault(); _sbPeopleConfirmAdd(emailInput.value.trim()); } });
    }
    if(suggBox) suggBox.addEventListener('click', function(e){
      var row=e.target.closest('.tm-add-suggest-row'); if(!row) return;
      var nn2=row.getAttribute('data-newname'), uid2=row.getAttribute('data-uid');
      _sbPeopleConfirmAdd(nn2 ? {newName:nn2} : (uid2 ? {uid:uid2} : row.getAttribute('data-email')));
    });
    if(confirmBtn) confirmBtn.addEventListener('click', function(){ _sbPeopleConfirmAdd(emailInput?emailInput.value.trim():''); });
    if(callBtn) callBtn.addEventListener('click', function(){
      menu.hidden=true;
      closeSbDetail();
      openCallSheet(item, _sbPeopleBackFn);
    });
    if(removeBtn) removeBtn.addEventListener('click', function(){
      if(addForm) addForm.style.display='none';
      _sbPeopleRemoveMode=!_sbPeopleRemoveMode;
      _sbPeopleRenderList();
    });
  }

  // Call Sheet print, Session 228 (Aug 19) -- a proper single-page
  // portrait document, not a screenshot of the editable overlay (that's
  // the tm-print-tile/sb-team-print pattern Team Roster uses, forced
  // landscape). Builds a hidden #cs-print-doc from the same _csRoles
  // data, revealed only for the print job via a body.cs-printing class
  // scoped @media print rule -- kept fully separate from the existing
  // sb-team-print print rule (own @page override, injected and removed
  // around the print call) so neither print flow can bleed into the
  // other's page orientation.
  // Session 255: regrouped for print to match the new three-basic-roles
  // shape (Stakeholder / Primary / Cast Member, with Facilitator and
  // Facilitator-qualified as the two Cast Member variants worth calling
  // out) -- the on-screen list is flat now, but a printed call sheet
  // still reads better grouped.
  // Guest group added Sept 12 2026, alongside the new CS_ROLE_ORDER entry
  // -- without its own group here a Guest would silently vanish from the
  // printed Call Sheet even though they still show on-screen.
  // Sept 14 2026: split the old combined "Cast Member" group in two --
  // Team now carries what that group used to mean (real edit access,
  // Facilitator-qualified = backup), and plain Cast Member gets its own
  // group for the no-standing default so it doesn't silently vanish from
  // print either.
  var CS_PRINT_GROUPS = [
    {title:'Stakeholders', sub:'Invested, not doing — who controls or is affected by this. KEY = can directly interfere with progress. EXPECTATIONS/BOUNDARIES shown in place of Notes.', roles:['stakeholder']},
    {title:'Primary', sub:'The person responsible for making it happen', roles:['primary']},
    {title:'Team', sub:'Full edit access on this card. Facilitator-qualified = backup', roles:['team','facilitator','facilitator_qualified']},
    {title:'Cast Member', sub:'On the roster — visibility only, no edit access', roles:['cast_member']},
    {title:'Guest', sub:'Along for visibility only — no responsibility on this card', roles:['guest']}
  ];

  function _csFmtToday(){
    try{ return new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'}); }
    catch(e){ return ''; }
  }

  function _csPrintRoleRows(role){
    var rows=_csRowsForRole(role);
    if(!rows.length){
      return '<tr class="cs-pr-row"><td class="cs-pr-role">'+_esc9710(CS_ROLE_LABEL[role])+'</td><td class="cs-pr-name"><div class="cs-pr-empty">Nobody yet</div></td></tr>';
    }
    return rows.map(function(r,i){
      var m=_csMemberLookup(r.user_id);
      var name=m?(m.name||m.email||'(unknown)'):'(unknown)';
      var email=m?(m.email||''):'';
      // Sept 14 2026, Larry: "classic call sheet" needs a phone number
      // printed too, not just email -- the on-screen editable row already
      // has both (_csRenderRow above), the print version only ever had
      // email.
      var phone=m?(m.phone||''):'';
      var star=r.is_parent_connection?'<span class="cs-pr-star">★</span>':'';
      var keytag=r.is_key?'<span class="cs-pr-keytag">KEY</span>':'';
      // ★ Primary Doer tag, Sept 12 2026 -- printed same as the KEY tag,
      // so the paper Call Sheet shows who's actually doing the work even
      // though PRIMARY (the section this row sits under, if role is
      // 'primary') is now a separate, independent flag from this.
      var notesPrefix=role==='stakeholder'?'Expectations/boundaries: ':'Notes: ';
      // Stakeholder Survey (needs/desires), Sept 14 2026 -- printed same
      // as Notes, Stakeholder rows only.
      var needsLine=(role==='stakeholder' && r.needs)?('<div class="cs-pr-notes">Needs: '+_esc9710(r.needs)+'</div>'):'';
      var desiresLine=(role==='stakeholder' && r.desires)?('<div class="cs-pr-notes">Desires: '+_esc9710(r.desires)+'</div>'):'';
      return '<tr class="cs-pr-row">'
        +'<td class="cs-pr-role">'+(i===0?_esc9710(CS_ROLE_LABEL[role]):'')+'</td>'
        +'<td class="cs-pr-name">'
          +'<div class="cs-pr-nameline">'+keytag+star+_esc9710(name)+'</div>'
          +(email?('<div class="cs-pr-email">✉ '+_esc9710(email)+'</div>'):'')
          +(phone?('<div class="cs-pr-email">☎ '+_esc9710(phone)+'</div>'):'')
          +(r.notes?('<div class="cs-pr-notes">'+notesPrefix+_esc9710(r.notes)+'</div>'):'')
          +needsLine+desiresLine
        +'</td>'
      +'</tr>';
    }).join('');
  }

  function _csPrintGroupHTML(g){
    return '<div class="cs-pr-group">'
      +'<div class="cs-pr-group-title">'+g.title+'</div>'
      +'<div class="cs-pr-group-sub">'+g.sub+'</div>'
      +'<table>'+g.roles.map(_csPrintRoleRows).join('')+'</table>'
    +'</div>';
  }

  // Sept 23 2026 -- printed Call Sheet is the same table as the screen:
  // names down the left, Cast Info components across the top. Columns
  // with nothing stored yet print blank so they can be filled in by hand.
  function _csPrintTableHTML(){
    var css='<style>'
      +'.cs-pt{width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:10.5px;color:#1a3a5c;margin-top:8px}'
      +'.cs-pt th{background:#1a3a5c;color:#fff;text-align:left;padding:6px 6px;font-size:9.5px;letter-spacing:0.05em;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
      +'.cs-pt td{border:1px solid #d9d2c3;padding:6px 6px;vertical-align:top;min-height:22px}'
      +'.cs-pt td.cs-pt-name{font-weight:700;white-space:nowrap}'
      +'.cs-pt .cs-pr-notes{margin-top:0}'
      +'.cs-pt tr{page-break-inside:avoid}'
      +'</style>';
    var head='<tr>'+CS_TABLE_COLS.map(function(c){ return '<th>'+c.label+'</th>'; }).join('')+'</tr>';
    var rows=_csAllRolesFlat();
    var body=rows.map(function(r){
      var m=_csMemberLookup(r.user_id);
      var name=m?(m.name||m.email||'(unknown)'):'(unknown)';
      var tags=(r.is_key?'<span class="cs-pr-keytag">KEY</span>':'')+(r.is_parent_connection?'<span class="cs-pr-star">★</span>':'');
      var isSt=r.role==='stakeholder';
      var notes=(r.notes?('<div>'+(isSt?'Expectations/boundaries: ':'')+_esc9710(r.notes)+'</div>'):'')
        +((isSt&&r.needs)?('<div>Needs: '+_esc9710(r.needs)+'</div>'):'')
        +((isSt&&r.desires)?('<div>Desires: '+_esc9710(r.desires)+'</div>'):'');
      return '<tr>'
        +'<td class="cs-pt-name">'+tags+_esc9710(name)+'</td>'
        +'<td>'+_esc9710(CS_ROLE_LABEL[r.role]||r.role)+'</td>'
        +'<td>'+_esc9710(m&&m.phone||'')+'</td>'
        +'<td>'+_esc9710(m&&m.email||'')+'</td>'
        +'<td></td><td></td>'
        +'<td>'+notes+'</td>'
        +'<td></td><td></td><td></td>'
      +'</tr>';
    }).join('');
    // a few blank lines at the bottom for anyone added by hand
    for(var i=0;i<3;i++){ body+='<tr>'+CS_TABLE_COLS.map(function(){ return '<td>&nbsp;</td>'; }).join('')+'</tr>'; }
    return css+'<table class="cs-pt"><thead>'+head+'</thead><tbody>'+body+'</tbody></table>';
  }

  async function _csBuildPrintDoc(){
    // Sept 14 2026, Larry: "classic call sheet" -- PROJECT and TASK as
    // their own labeled lines on the printed page too, matching the
    // on-screen header (_csProjectTaskParts, same split used there). See
    // _csCrumbText's own comment (Aug 30 2026 fix) for why this can't just
    // be item.id/item.text_content for a Briefing Card -- that same fix
    // lives inside _csProjectTaskParts now.
    var parts=await _csProjectTaskParts(_csItem, _csCardType);
    var doc=document.getElementById('cs-print-doc');
    if(!doc){ doc=document.createElement('div'); doc.id='cs-print-doc'; doc.className='cs-print-doc'; document.body.appendChild(doc); }
    var today=_csFmtToday();
    doc.innerHTML='<div class="cs-pr-masthead">'
        +'<div class="cs-pr-mast-left"><h1>📋 CALL SHEET</h1><div class="cs-pr-sub">T2T Field Guide</div></div>'
        +'<div class="cs-pr-mast-right"><div class="cs-pr-date">'+today+'</div><div>Printed from the Idea Storyboard</div></div>'
      +'</div>'
      +'<div class="cs-pr-field"><span class="cs-pr-field-label">PROJECT</span>'+_esc9710(parts.project||'—')+'</div>'
      +'<div class="cs-pr-field"><span class="cs-pr-field-label">TASK</span>'+_esc9710(parts.task||'(untitled)')+'</div>'
      +_csPrintTableHTML()
      +'<div class="cs-pr-footer"><span>T2T Field Guide — Call Sheet</span><span>Generated '+today+'</span></div>';
  }

  function _csPrint(){
    _csBuildPrintDoc().then(function(){
      var styleId='cs-print-page-style';
      var old=document.getElementById(styleId); if(old) old.remove();
      var st=document.createElement('style'); st.id=styleId;
      st.textContent='@page{size:landscape;margin:0.4in}';
      document.head.appendChild(st);
      document.body.classList.add('cs-printing');
      var cleaned=false;
      function cleanup(){
        if(cleaned) return; cleaned=true;
        document.body.classList.remove('cs-printing');
        var s=document.getElementById(styleId); if(s) s.remove();
        window.removeEventListener('afterprint', cleanup);
      }
      window.addEventListener('afterprint', cleanup);
      window.print();
    });
  }

  // Session 255: the Cast popup, reachable directly from every card's
  // bottom-row 👥 icon (Idea, Plan, Briefing Board alike) instead of a
  // small dropdown with a ☎️ button one step further in. Manages its own
  // overlay div appended to <body> -- unlike the old Idea-only version,
  // this no longer assumes #sb-detail-overlay exists, since briefing-
  // board.js calls it through the T2TStoryboard bridge on a page that
  // has no such element. onFilterChange is specifically for the popup's
  // own person-filter checkboxes (called as (uid, checked)); onRosterChange
  // (Aug 28 2026) is the separate, no-args "please redraw the board now"
  // callback for when who's-on-the-card itself changes (add/remove/role/
  // star) -- see _csOnRosterChange's own comment above. Idea/Plan and
  // Briefing Board each have their own render pipeline, so both are
  // plain callbacks rather than a hardcoded function name.
  function closeCallSheet(){
    var ov=document.getElementById('cs-callsheet-overlay');
    if(ov){ ov.style.display='none'; ov.classList.remove('active'); }
  }

  // Project Cast Roster, Sept 14 2026, Larry -- "names, roles and contact
  // for everyone on this card AND below on the whole project." A separate,
  // deliberately-heavier screen from the flat per-card Call Sheet above:
  // it walks the full ideas/cluster_id tree (plus any linked Briefing
  // Board task assignments -- see project_cast_roster() in Supabase)
  // beneath whichever card it's opened on. Reached from the CAST choice
  // in the board-kind switcher (IDEA/PLAN/BRIEFING BOARD/SHARE/CAST,
  // idea-storyboard-navigation.js) when the current card is the TOPIC
  // (project) -- CAST is a board choice like the others, not a button
  // buried inside every card's own Call Sheet. Still callable with any
  // card (opens its own standalone overlay, independent of whether a
  // Call Sheet is open underneath it), so nothing stops a future call
  // site from using it on a narrower scope too.
  async function _csOpenProjectRoster(item){
    if(!item || !item.id) return;
    if(!document.getElementById('cs-roster-overlay')){
      var ovEl=document.createElement('div');
      ovEl.id='cs-roster-overlay';
      ovEl.style.cssText='display:none;position:fixed;inset:0;z-index:10000;background:rgba(20,20,18,0.55);align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
      ovEl.innerHTML='<div id="cs-roster-card" style="text-align:left;background:#F5F1E8;border-radius:14px;padding:16px;box-shadow:0 10px 24px rgba(0,0,0,0.3);max-height:88vh;overflow-y:auto;width:min(420px,100%);position:relative;box-sizing:border-box"></div>';
      document.body.appendChild(ovEl);
      FGPopup.over(ovEl, function(){ _csCloseProjectRoster(); });
    }
    var ov=document.getElementById('cs-roster-overlay');
    var cardEl=document.getElementById('cs-roster-card');
    if(!ov || !cardEl) return;
    cardEl.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">'
        +'<span style="font-size:calc(11px * var(--fg-text-scale,1));font-weight:500;letter-spacing:0.08em;color:#2C2C2A">🗂️ PROJECT CAST ROSTER</span>'
        +'<button id="cs-roster-close" aria-label="Close" style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:#fff;border:1px solid #B4B2A9;cursor:pointer;font-size:calc(13px * var(--fg-text-scale,1));color:#2C2C2A">✕</button>'
      +'</div>'
      +'<div style="font-size:calc(10px * var(--fg-text-scale,1));color:#5b5b56;margin-bottom:10px">Everyone on this project — this card and everything below it.</div>'
      +'<div id="cs-roster-rows">Loading…</div>';
    ov.style.display='flex';
    ov.classList.add('active');
    T().wire('cs-roster-close', _csCloseProjectRoster);
    var rowsEl=document.getElementById('cs-roster-rows');
    try{
      var _sb=T().sb;
      var res=_sb ? await _sb.rpc('project_cast_roster', {p_root_id:item.id}) : {error:{message:'Not connected.'}};
      if(res.error){ rowsEl.innerHTML='<div style="color:#b8562f;font-size:calc(11px * var(--fg-text-scale,1))">'+_esc9710(res.error.message||'Could not load the roster.')+'</div>'; return; }
      var rows=res.data||[];
      if(!rows.length){ rowsEl.innerHTML='<div style="color:#5b5b56;font-size:calc(11px * var(--fg-text-scale,1))">Nobody on this topic yet.</div>'; return; }
      rowsEl.innerHTML=rows.map(function(r){
        var roleLabels=(r.roles||[]).map(function(role){ return CS_ROLE_LABEL[role]||role; }).join(' · ');
        return '<div class="tm-row"><div class="tm-body">'
          +'<div class="tm-name">'+_esc9710(r.name||'(unknown)')+' <span class="cs-role-tag">· '+_esc9710(roleLabels)+'</span></div>'
          +'<div class="tm-contact">'+(r.email?('✉ '+_esc9710(r.email)):'')+(r.phone?(' &nbsp; ☎ '+_esc9710(r.phone)):'')+'</div>'
        +'</div></div>';
      }).join('');
    }catch(e){ rowsEl.innerHTML='<div style="color:#b8562f;font-size:calc(11px * var(--fg-text-scale,1))">Could not load the roster.</div>'; }
  }
  function _csCloseProjectRoster(){
    var ov=document.getElementById('cs-roster-overlay');
    if(ov){ ov.style.display='none'; ov.classList.remove('active'); }
  }

  // Breadcrumb text for both the Cast popup and its printed Call Sheet --
  // pulled out to one place so the two stay in sync. Aug 30 2026 fix
  // (Larry, on a card with a full paragraph of real typed text): this used
  // to always call ancestorChain(item.id) and fall back to
  // item.text_content. Both assumptions are Idea-card-only -- a Briefing
  // Card's id is a briefing_cards.id, not an ideas.id, so ancestorChain
  // (which queries the ideas table) always came back empty for one; and a
  // Briefing Card object has no text_content field at all (that's an
  // Idea-row-only column -- a Briefing Card's own text lives in
  // item.task). Together that meant every single Briefing Card showed
  // "(untitled)" here regardless of what was actually typed on it.
  // item.topicLabel (already denormalized onto the row by the Aug 11
  // header-linked-task-card sync) stands in for the ancestor chain when
  // there is one.
  async function _csCrumbText(item, cardType){
    if(!item) return '';
    if(cardType==='briefing_card'){
      var parts=[];
      if(item.topicLabel) parts.push(item.topicLabel);
      parts.push(item.task||'(untitled)');
      return parts.join(' / ');
    }
    try{
      var chain=(window.T2TData && window.T2TData.ancestorChain) ? await window.T2TData.ancestorChain(item.id) : [];
      var text=(chain||[]).map(function(c){ return c.text||'(untitled)'; }).join(' / ');
      return text||(item.text_content||'(untitled)');
    }catch(e){ return item.text_content||''; }
  }

  // Sept 14 2026, Larry: "classic call sheet" redesign -- PROJECT and TASK
  // as their own labeled fields instead of one combined breadcrumb line.
  // Same underlying walk _csCrumbText already does (kept above, still used
  // nowhere else but left intact rather than deleted); this just splits
  // the result in two instead of joining it into one string. For a
  // Briefing Card, topicLabel already IS "the project" and item.task
  // already IS "the task" -- no ancestor walk needed. For an Idea/Plan
  // card, everything above the card's own leaf is PROJECT and the leaf
  // itself (this card's own text) is TASK.
  async function _csProjectTaskParts(item, cardType){
    if(!item) return {project:'', task:''};
    if(cardType==='briefing_card'){
      return {project:item.topicLabel||'', task:item.task||'(untitled)'};
    }
    try{
      var chain=(window.T2TData && window.T2TData.ancestorChain) ? await window.T2TData.ancestorChain(item.id) : [];
      if(chain && chain.length){
        var task=(chain[chain.length-1] && chain[chain.length-1].text) || item.text_content || '(untitled)';
        var project=chain.slice(0,-1).map(function(c){ return c.text||'(untitled)'; }).join(' / ');
        return {project:project, task:task};
      }
      return {project:'', task:item.text_content||'(untitled)'};
    }catch(e){ return {project:'', task:item.text_content||''}; }
  }

  async function openCallSheet(item, backFn, cardType, onFilterChange, currentFilterIds, onRosterChange){
    _csItem=item;
    _csCardType=cardType||'idea';
    _csActiveFilterIds=currentFilterIds||_sboardPersonFilterIds||[];
    // Idea/Plan cards (cardType 'idea', the default) always have
    // renderSeaBoard in scope here to fall back on; Briefing Board must
    // supply its own renderBoard explicitly since this file has no idea
    // what that page's render function is called.
    _csOnRosterChange = onRosterChange || ((_csCardType==='idea') ? function(){ if(typeof renderSeaBoard==='function') renderSeaBoard(true); } : null);
    if(!document.getElementById('cs-callsheet-overlay')){
      var ovEl=document.createElement('div');
      ovEl.id='cs-callsheet-overlay';
      ovEl.style.cssText='display:none;position:fixed;inset:0;z-index:9999;background:rgba(20,20,18,0.45);align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
      // Styled fully inline (not the .sc-overlay-card class), Session
      // 255 -- that class only exists on pages that load this file's own
      // stylesheet; this popup needs to look right on Briefing Board
      // pages too, reached only through the T2TStoryboard bridge.
      ovEl.innerHTML='<div id="cs-callsheet-card" style="text-align:center;background:#F5F1E8;border-radius:14px;padding:16px;box-shadow:0 10px 24px rgba(0,0,0,0.3);max-height:88vh;overflow-y:auto;width:min(1100px,100%);position:relative;box-sizing:border-box"></div>';
      document.body.appendChild(ovEl);
      FGPopup.over(ovEl, function(){ var x=document.getElementById('cs-close'); if(x) x.click(); else closeCallSheet(); });   // the same as the X (Nov 29 2026)
    }
    var ov=document.getElementById('cs-callsheet-overlay');
    var cardEl=document.getElementById('cs-callsheet-card');
    if(!ov || !cardEl || !item) return;
    // Aug 28 2026 -- read whichever spelling this card type actually
    // carries (see _csSetHideBadge's own comment for why there are two).
    var _csHideBadgeNow = (_csCardType==='briefing_card') ? !!item.hidePrimaryBadge : !item.show_primary_badge;
    cardEl.innerHTML='<div id="cs-body">'
      // Sept 14 2026, Larry: "classic call sheet" redesign -- CALL SHEET is
      // now the big centered title (this screen's own name), not a small
      // eyebrow sharing a row with the close/print buttons. PROJECT and
      // TASK get their own labeled fields below the title (see
      // _csProjectTaskParts above); 🎭 CAST moves down to introduce the
      // roster itself, which is the same list VIEW's board-level filter
      // draws its names from, just scoped to this one card.
      +'<div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-bottom:2px">'
        +'<div class="tm-print-tile" id="cs-print-tile" title="Print Call Sheet">&#128438;</div>'
        +'<button id="cs-close" aria-label="Close" style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:#fff;border:1px solid #B4B2A9;cursor:pointer;font-size:calc(13px * var(--fg-text-scale,1));color:#2C2C2A">✕</button>'
      +'</div>'
      +'<div style="text-align:center;font-size:calc(19px * var(--fg-text-scale,1));font-weight:700;letter-spacing:0.05em;color:#2C2C2A;margin:2px 0 10px">📋 CALL SHEET</div>'
      +'<div style="display:flex;align-items:baseline;gap:6px;margin-bottom:3px;text-align:left">'
        +'<span style="font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;letter-spacing:0.08em;color:#7a6040;flex-shrink:0">PROJECT</span>'
        +'<span id="cs-project-field" style="font-size:calc(12px * var(--fg-text-scale,1));color:#2C2C2A">Loading…</span>'
      +'</div>'
      +'<div style="display:flex;align-items:baseline;gap:6px;margin-bottom:10px;text-align:left">'
        +'<span style="font-size:calc(10px * var(--fg-text-scale,1));font-weight:700;letter-spacing:0.08em;color:#7a6040;flex-shrink:0">TASK</span>'
        +'<span id="cs-task-field" style="font-size:calc(12px * var(--fg-text-scale,1));color:#2C2C2A">Loading…</span>'
      +'</div>'
      +'<div style="font-size:calc(11px * var(--fg-text-scale,1));font-weight:500;letter-spacing:0.08em;color:#2C2C2A;margin-bottom:4px;text-align:left">🎭 CAST</div>'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:calc(11px * var(--fg-text-scale,1));color:#5b5b56;margin:2px 0 8px">'
        +'<span>Initials on front</span>'
        +'<div class="sb-gear-tabs" id="cs-hide-badge-toggle" style="margin-bottom:0;width:auto;min-width:88px">'
          +'<button type="button" class="sb-gear-tab'+((_csHideBadgeNow||_csBoardInitialsOff())?'':' active')+'" data-hide="0" style="padding:3px 8px">ON</button>'
          +'<button type="button" class="sb-gear-tab'+((_csHideBadgeNow||_csBoardInitialsOff())?' active':'')+'" data-hide="1" style="padding:3px 8px">OFF</button>'
        +'</div>'
      +'</div>'
      +_csInitialsNoteHTML()
      +'<div id="cs-rows-all"></div>'
      + _csRenderAddRow()
      +'<div id="cs-error" style="font-size:calc(11px * var(--fg-text-scale,1));color:#b8562f;margin:4px 0;display:none"></div>'
    +'</div>';
    ov.style.display='flex';
    ov.classList.add('active');
    var body=document.getElementById('cs-body');
    // Aug 29 2026, Larry: "that should be a toggle: ON or OFF" -- same
    // ON/OFF pair as the compact People dropdown, replacing the old
    // "Hide initials on front" checkbox here too.
    var hideBadgeToggle=document.getElementById('cs-hide-badge-toggle');
    if(hideBadgeToggle) hideBadgeToggle.addEventListener('click', function(e){
      var btn=e.target.closest('.sb-gear-tab'); if(!btn) return;
      var hide=(btn.getAttribute('data-hide')==='1');
      hideBadgeToggle.querySelectorAll('.sb-gear-tab').forEach(function(b){ b.classList.toggle('active', b===btn); });
      _csSetHideBadge(hide);
    });
    function goBack(){ closeCallSheet(); (backFn||function(){})(); }
    T().wire('cs-close', goBack);
    T().wire('cs-print-tile', _csPrint);

    // PROJECT / TASK fields -- same ancestor walk header-data.js already
    // uses to resume a session at depth (ancestorChain), reused here to
    // fill the two labeled fields under the CALL SHEET title. See
    // _csProjectTaskParts above (Sept 14 2026 split of the old single-line
    // crumb, which is still available via _csCrumbText for the Aug 30
    // 2026 Briefing Card fix it carries).
    (function(){
      var projEl=document.getElementById('cs-project-field'), taskEl=document.getElementById('cs-task-field');
      if(!projEl || !taskEl) return;
      (async function(){
        var parts=await _csProjectTaskParts(item, cardType);
        projEl.textContent=parts.project||'—';
        taskEl.textContent=parts.task||'(untitled)';
      })();
    })();

    await _tmFetchAllMembers();
    await _csLoadRoles(item);
    // Aug 28 2026 -- catches a card that's sat at exactly one assignee
    // since before this rule existed (or since the last edit): opening
    // the full Call Sheet is enough to make the star real, not just an
    // edit made from inside it.
    await _csAutoPrimaryIfSolo();
    // Aug 29 2026, Larry: "MEDIA rightfully has my initials on the card
    // but the CAST card says Nobody yet. I should be automatically added
    // as PRIMARY." Same backfill, for the fully-empty case -- opening the
    // full Call Sheet is what Larry actually hit this on, so this is the
    // call site that matters most.
    await _csAutoPrimaryIfEmpty();
    _csRenderFlatRoster();

    if(body){
      var addTile=document.getElementById('cs-add-tile');
      if(addTile) addTile.addEventListener('click', function(){
        var form=document.getElementById('cs-add-form'); if(!form) return;
        var opening=form.style.display==='none';
        form.style.display=opening?'block':'none';
        if(opening) _csRenderSuggestions('');
      });
      var addInput=document.getElementById('cs-add-email');
      if(addInput){
        addInput.addEventListener('input', function(){ _csRenderSuggestions(addInput.value); });
        addInput.addEventListener('focus', function(){ _csRenderSuggestions(addInput.value); });
        addInput.addEventListener('keydown', function(e){ if(e.key==='Enter'){ e.preventDefault(); _csConfirmAdd(addInput.value.trim()); } });
      }
      var addSuggest=document.getElementById('cs-add-suggest');
      if(addSuggest) addSuggest.addEventListener('click', function(e){
        var row=e.target.closest('.tm-add-suggest-row'); if(!row) return;
        var nn=row.getAttribute('data-newname'), uid=row.getAttribute('data-uid');
        _csConfirmAdd(nn ? {newName:nn} : (uid ? {uid:uid} : row.getAttribute('data-email')));
      });

      body.addEventListener('click', function(e){
        var nm=e.target.closest('.cs-name-click');
        if(nm){
          var panel=document.getElementById('cs-rp-'+nm.getAttribute('data-rowid'));
          if(panel) panel.style.display=(panel.style.display==='none')?'block':'none';
          return;
        }
        var pencil=e.target.closest('.cs-notes-pencil');
        if(pencil){
          var prid=pencil.getAttribute('data-rowid');
          var nrow=document.getElementById('cs-nr-'+prid);
          var willShow=nrow?(nrow.style.display==='none'):true;
          if(nrow) nrow.style.display=willShow?'flex':'none';
          // Stakeholder Survey rows (Needs/Desires, absent for non-Stakeholder
          // rows) show/hide together with Notes, one pencil for all three.
          var needsRow=document.getElementById('cs-needs-'+prid);
          if(needsRow) needsRow.style.display=willShow?'flex':'none';
          var desiresRow=document.getElementById('cs-desires-'+prid);
          if(desiresRow) desiresRow.style.display=willShow?'flex':'none';
          return;
        }
        var x=e.target.closest('.cs-remove-x'); if(x){ _csRemoveRole(x.getAttribute('data-rowid')); return; }
      });

      body.addEventListener('change', function(e){
        var t=e.target;
        if(t.classList.contains('cs-notes-input')){ _csSaveNotes(t.getAttribute('data-rowid'), t.value); return; }
        if(t.classList.contains('cs-needs-input')){ _csSaveNeeds(t.getAttribute('data-rowid'), t.value); return; }
        if(t.classList.contains('cs-desires-input')){ _csSaveDesires(t.getAttribute('data-rowid'), t.value); return; }
        if(t.classList.contains('cs-r-role')){ _csSaveRole(t.getAttribute('data-rowid'), t.value); return; }
        if(t.classList.contains('cs-key-chk')){ _csToggleKey(t.getAttribute('data-rowid')); return; }
        if(t.classList.contains('cs-passdown-chk')){ _csSetPassDown(t.getAttribute('data-rowid'), t.checked); return; }
        if(t.classList.contains('cs-filter-chk')){
          var uid=String(t.getAttribute('data-uid'));
          if(onFilterChange){
            // Briefing Board (or any other caller) owns its own filter
            // array and render pipeline -- just hand back which person
            // was toggled and to what state, and let it do the rest.
            onFilterChange(uid, t.checked);
          } else {
            _sboardPersonFilterIds=_sboardPersonFilterIds||[];
            var idx=_sboardPersonFilterIds.indexOf(uid);
            if(t.checked && idx<0) _sboardPersonFilterIds.push(uid);
            if(!t.checked && idx>=0) _sboardPersonFilterIds.splice(idx,1);
            if(typeof _sboardPersistViewFilter==='function') _sboardPersistViewFilter();
            // Sept 19 2026 -- keeps the VIEW head-icon button (added same
            // day, idea-storyboard-navigation.js) honest about the filter
            // when it's set from inside a card's Cast popup instead of
            // from VIEW itself.
            if(typeof _sboardSyncViewTriggerLabel==='function') _sboardSyncViewTriggerLabel();
            _sboardRecomputeFilterMatches().then(function(){ if(typeof renderSeaBoard==='function') renderSeaBoard(true); });
          }
          return;
        }
        if(t.classList.contains('cs-contact-email') || t.classList.contains('cs-contact-phone')){
          var uid2=t.getAttribute('data-uid');
          var emailEl=document.querySelector('.cs-contact-email[data-uid="'+uid2+'"]');
          var phoneEl=document.querySelector('.cs-contact-phone[data-uid="'+uid2+'"]');
          _csSaveContact(uid2, phoneEl?phoneEl.value:undefined, emailEl?emailEl.value:undefined);
          return;
        }
      });
    }
  }

