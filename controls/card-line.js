/* ============================================================
   card-line.js -- T2T Field Guide
   A CARD'S LINE: who stands beside it, in what order, and where it stands. (Dec 1 2026, Larry: "I opened the SETTINGS but was unable to view the
   ORDER" ... "this needs a fix not a patch".)

   WHY: ORDER on a card back used to read lists the board filled in as a side effect of drawing, so only cards drawn on the screen in front of you had
   a place. The TOPIC card, Parking Lot cards and anything opened from elsewhere showed a dash.

   HOW: a card's place is worked out from the cards themselves. The rules for who is in a line and how it is sorted live HERE ONLY; the board draws
   with the same functions (screens.js: the row of headers; board-columns.js: columns and the Parking Lot), so the two cannot disagree.

   THREE KINDS OF LINE
   - row     the headers across a TOPIC's board
   - column  the subbers and cards under one header
   - lot     the Parking Lot column: its own cards plus the TOPIC's loose cards

   WHICH LINE A CARD IS ON (board = the TOPIC on screen): its line on that board. A card that board does not show (the TOPIC card itself, or a card
   opened from somewhere else) stands where it does at home: a header in the row under its parent, any other card in the column under its parent.
   EVERY CARD HAS A PLACE (Dec 1 2026, Larry: "All cards should have ORDER feature ability"): a card in none of those lines stands among the cards
   under the same parent; the one card with nothing above it is 1 of 1.

   TASK CARDS (Dec 1 2026): a task card's line is its Briefing Board column. The column's sort and a task card's place are at the end of this file;
   briefing-board/operations.js draws the columns and numbers the card backs with those same two.

   Load order: with the storyboard files, before idea-storyboard-startup.js. The functions are only called after every file has loaded.
   ============================================================ */

  function _sboardSameId(a,b){ return String(a)===String(b); }
  function _sboardHasId(list, id){ return (list||[]).some(function(r){ return r && _sboardSameId(r.id, id); }); }

  // Every card sorted into "headers under a card" and "ideas under a card". reserved = {purposeId, lotId}: the open board's own system headers,
  // which it places itself (the Trash header is always set aside). Cards standing on no card are shown in the open board's Parking Lot (lotId).
  // borrow = {id, topicId}: one subber shown in the TOPIC's row for this view only (nothing is saved).
  function _sboardGroupRows(rows, reserved, borrow){
    var res=reserved||{};
    var headerRows=rows.filter(function(r){ return r.content_type==='header'; });
    var headerById={}; headerRows.forEach(function(r){ headerById[r.id]=r; });
    var trashRow=headerRows.find(function(r){ return IDBand.rowName(r)==='Trash'; })||null;
    var reservedIds=[trashRow&&trashRow.id, res.purposeId, res.lotId].filter(Boolean).map(String);
    // The name backstop covers orphaned rows only (Aug 14 2026): a header named Purpose under a real card is an ordinary header.
    var reservedNames=['Trash','Purpose','NEW','New Additions','Parking Lot'];
    var contentHeaders=headerRows.filter(function(r){
      if(reservedIds.indexOf(String(r.id))!==-1) return false;
      // Dec 22 2026 (TRASH SYSTEM): the Archived bin under MASTER is never a column; it is opened from the trash can.
      if(IDBand.rowName(r)==='Archived'){ var up=headerById[r.cluster_id]; if(!up || !up.cluster_id || _sboardSameId(up.cluster_id, up.id)) return false; }
      if(!r.cluster_id && reservedNames.indexOf(IDBand.rowName(r))!==-1) return false;
      return true;
    });
    var ideaRows=rows.filter(function(r){ return r.content_type==='image'||r.content_type==='text'||r.content_type==='link'; });
    var childrenOfHeader={};
    ideaRows.forEach(function(r){ if(r.cluster_id){ (childrenOfHeader[r.cluster_id]=childrenOfHeader[r.cluster_id]||[]).push(r); } });
    if(res.lotId && headerById[res.lotId]) childrenOfHeader[res.lotId]=(childrenOfHeader[res.lotId]||[]).concat(ideaRows.filter(function(r){ return !r.cluster_id && !r.is_note; }));
    var subHeadersOf={};
    contentHeaders.forEach(function(h){
      if(h.cluster_id && !_sboardSameId(h.cluster_id, h.id) && !T2TPlan.isContainer(h)){ (subHeadersOf[h.cluster_id]=subHeadersOf[h.cluster_id]||[]).push(h); }   // a Topic's plan container is not a column
    });
    if(borrow && borrow.id){
      var b=contentHeaders.find(function(h){ return _sboardSameId(h.id, borrow.id); });
      if(b && !_sboardSameId(b.cluster_id, borrow.topicId)){
        var from=subHeadersOf[b.cluster_id];
        if(from){ var i=from.indexOf(b); if(i!==-1) from.splice(i,1); }
        (subHeadersOf[borrow.topicId]=subHeadersOf[borrow.topicId]||[]).push(b);
      }
    }
    // How many things sit under each header (a bucket has at least one).
    var childCount={};
    headerRows.forEach(function(h){ childCount[h.id]=(subHeadersOf[h.id]||[]).length+(childrenOfHeader[h.id]||[]).length; });
    return { headerRows:headerRows, headerById:headerById, trashRow:trashRow, contentHeaders:contentHeaders, ideaRows:ideaRows,
      childrenOfHeader:childrenOfHeader, subHeadersOf:subHeadersOf, childCount:childCount, reservedNames:reservedNames };
  }

  // The column under one header: subbers and cards in ONE order (Aug 22 2026: "mix them into the story"). Rows with no number yet go last, oldest
  // first. An empty, auto-made placeholder header is not shown, so it holds no place.
  // Dec 26 2026 (Larry: "Parking Lot should never appear under a header, only a TOPIC with no designated header for loose items"): a Parking Lot
  // stored under a header is only filing for that header when it is the TOPIC. In the header's column it is not drawn; what is in it stands
  // directly under the header. A card that only happens to carry the name, with words of its own, is a real card and stays.
  function _sboardIsStoredLot(r){
    var name=String(IDBand.rowName(r)||'').trim(), words=String(r.text_content||'').trim();
    return (name==='Parking Lot'||name==='NEW'||name==='New Additions') && (!words || words===name);
  }
  function _sboardColumnMembers(headerId, groups, childCount){
    var counts=childCount||groups.childCount;
    var subs=[], cards=[], seen={};
    (function take(id){
      if(seen[id]) return; seen[id]=true;
      cards=cards.concat(groups.childrenOfHeader[id]||[]);
      (groups.subHeadersOf[id]||[]).forEach(function(s){
        if(_sboardIsStoredLot(s)) take(s.id);
        else if(!_sboardIsAutoManagedHeader(s) || (counts[s.id]||0)>0) subs.push(s);
      });
    })(headerId);
    subs.sort(_sboardBySortOrder);
    cards.sort(_sboardBySortOrder);
    var line=subs.concat(cards);
    line.sort(_sboardInColumnOrder);
    return { subs:subs, cards:cards, line:line };
  }
  function _sboardInColumnOrder(a,b){
    var d=_sboardBySortOrder(a,b);
    if(d===d && d!==0) return d;   // both numbered, or one numbered and one not
    return String(a.created_at||'').localeCompare(String(b.created_at||''));
  }

  // A MOVE NEVER BREAKS UP A COLUMN'S MIX (Dec 8 2026, Larry). Raising a header splits its column: sub-headers go across the top, cards to the
  // Parking Lot. ids = the new order of one of those parts; the answer is the whole column to save, with every card not in ids left where it
  // stood and the cards of ids filling their own places in the new order.
  function _sboardHasNumber(r){ return r.sort_order!==null && r.sort_order!==undefined; }
  function _sboardFamilyOf(ids, byId){
    var count={}, parent=null;
    ids.forEach(function(id){ var p=byId[id] && byId[id].cluster_id; if(p){ count[p]=(count[p]||0)+1; if(!parent || count[p]>count[parent]) parent=p; } });
    if(!parent) return [];
    return Object.keys(byId).map(function(k){ return byId[k]; }).filter(function(r){
      return r && _sboardSameId(r.cluster_id, parent) && !_sboardSameId(r.id, parent) && /^(header|text|image|link)$/.test(r.content_type||'')
        && !(r.content_type==='header' && (IDBand.rowName(r)==='Trash'||IDBand.rowName(r)==='Archived'));
    }).sort(_sboardInColumnOrder);
  }
  function _sboardWeaveOrder(ids, byId){
    var family=_sboardFamilyOf(ids, byId).map(function(r){ return String(r.id); });
    var wanted=ids.map(String);
    function holdsPlace(id){ return family.indexOf(id)!==-1 && _sboardHasNumber(byId[id]); }
    var holders=wanted.filter(holdsPlace);
    if(!holders.length) return ids.slice();
    var next=0;
    var out=family.filter(function(id){ return holders.indexOf(id)!==-1 || wanted.indexOf(id)===-1; })
      .map(function(id){ return holders.indexOf(id)===-1 ? id : holders[next++]; });
    // The rest of ids (never numbered yet, or filed elsewhere) goes just after the card it follows, or first.
    wanted.forEach(function(id,i){ if(holders.indexOf(id)===-1) out.splice(i ? out.indexOf(wanted[i-1])+1 : 0, 0, id); });
    return out;
  }

  // The Parking Lot column: headers filed in it, the TOPIC's loose cards and the Parking Lot's own cards.
  function _sboardLotMembers(lotRow, looseCards, groups){
    var cards=(looseCards||[]).slice();
    var headers=[];
    if(lotRow){
      var have={}; cards.forEach(function(r){ have[r.id]=true; });
      var own=(groups.childrenOfHeader[lotRow.id]||[]).filter(function(r){ return !have[r.id]; });
      if(own.length) cards=cards.concat(own).sort(_sboardBySortOrder);
      headers=(groups.subHeadersOf[lotRow.id]||[]).slice();
    }
    return headers.concat(cards).sort(_sboardBySortOrder);
  }

  // On a PLAN board, plan headers from anywhere under this board's topic belong to its row too (Oct 12 2026: one tree, a plan board is a filter).
  function _sboardPlanRowExtras(topicId, planSrcId, groups, have){
    var topics={}; topics[String(planSrcId)]=true;
    var kids={};
    groups.headerRows.forEach(function(h){ if(h.cluster_id && h.storyboard_kind!=='PLAN' && h.storyboard_kind!=='SHARE' && h.storyboard_kind!=='SEA') (kids[h.cluster_id]=kids[h.cluster_id]||[]).push(h.id); });   // a STORY container is not a sub-topic (Oct 14 2026)
    var frontier=[String(planSrcId)], guard=0;
    while(frontier.length && guard<60){
      guard++; var next=[];
      frontier.forEach(function(pid){ (kids[pid]||[]).forEach(function(cid){ if(!topics[String(cid)]){ topics[String(cid)]=true; next.push(String(cid)); } }); });
      frontier=next;
    }
    var planRoots={};
    groups.headerRows.forEach(function(h){ if(h.storyboard_kind==='PLAN' && (!h.cluster_id || T2TPlan.isContainer(h))) planRoots[String(h.id)]=true; });
    return groups.headerRows.filter(function(h){
      // Oct 15 2026: a plan header tagged to this topic still counts when it sits under an ordinary topic rather than inside a plan container.
      return h.cluster_id && (planRoots[String(h.cluster_id)] || (!T2TPlan.isContainer(h) && h.storyboard_kind!=='PLAN' && h.storyboard_kind!=='SHARE' && h.storyboard_kind!=='SEA')) && !_sboardSameId(h.cluster_id, topicId)
        && h.source_project_id && topics[String(h.source_project_id)] && !have[String(h.id)]
        && groups.reservedNames.indexOf(IDBand.rowName(h))===-1;
    });
  }

  var _SBOARD_PLAN_RANK={HH:0,H:1,MH:2,M:3,ML:4,L:5};
  function _sboardPlanRank(h){ return _SBOARD_PLAN_RANK.hasOwnProperty(h.priority)?_SBOARD_PLAN_RANK[h.priority]:6; }

  // The row of headers across one board, in its real order. opts: {purposeRow, lotRow, headers, planBoard, az}
  // A row member with no number yet takes the familiar place: Purpose, then Parking Lot, then after everything already numbered.
  function _sboardRowMembers(opts){
    var p=opts.purposeRow||null, lot=opts.lotRow||null;
    var row=[]; if(p) row.push(p); if(lot && !_sboardHasId(row, lot.id)) row.push(lot);
    (opts.headers||[]).slice().sort(_sboardBySortOrder).forEach(function(h){ if(!_sboardHasId(row, h.id)) row.push(h); });
    var top=-1;
    row.forEach(function(h){ if(h.sort_order!==null && h.sort_order!==undefined && h.sort_order>top) top=h.sort_order; });
    function place(h){
      if(h.sort_order!==null && h.sort_order!==undefined) return h.sort_order;
      if(p && _sboardSameId(h.id, p.id)) return -2;
      if(lot && _sboardSameId(h.id, lot.id)) return -1;
      return top+1;
    }
    row.sort(function(a,b){ return place(a)-place(b); });
    return row;
  }
  // PLAN boards: Parking Lot first, then plans High -> Low (stable), no priority last (Larry, Oct 12 2026). Priority IS the order there.
  function _sboardPlanRowOrder(row, purposeRow, lotRow){
    var pin=row.filter(function(h){ return (purposeRow&&h.id===purposeRow.id)||(lotRow&&h.id===lotRow.id); });
    var rest=row.filter(function(h){ return pin.indexOf(h)===-1; }).map(function(h,i){ return {h:h,i:i}; })
      .sort(function(a,b){ return (_sboardPlanRank(a.h)-_sboardPlanRank(b.h))||(a.i-b.i); }).map(function(x){ return x.h; });
    return pin.concat(rest);
  }
  // The row as A-Z shows it: Purpose and Parking Lot stay first, LIBRARY closes the board in spite of alpha order (Oct 10 2026). Display only.
  function _sboardRowAlpha(row, purposeRow, lotRow){
    var pinIds=[purposeRow&&String(purposeRow.id), lotRow&&String(lotRow.id)];
    var first=row.filter(function(h){ return pinIds.indexOf(String(h.id))!==-1; });
    var middle=row.filter(function(h){ return pinIds.indexOf(String(h.id))===-1; }).sort(_sboardByAlpha);
    function isLib(h){ return String(IDBand.rowName(h)||'').trim().toUpperCase()==='LIBRARY'; }
    var lib=middle.filter(isLib);
    if(lib.length) middle=middle.filter(function(h){ return !isLib(h); }).concat(lib);
    return first.concat(middle);
  }

  /* ── which cards in a line carry a number ── */

  // On a PLAN board only steps are numbered on their faces (Oct 17 2026, Larry): the Parking Lot, the GOAL and ETC onward (ETC, CONTINGENCIES,
  // the ALIGNs, RESOURCE PLAN) carry no number and the steps count from 1. Everywhere else every card in the line is numbered. The card front and
  // the card back both ask here.
  function _sboardNumberedIds(ids, planBoard){
    return planBoard ? ids.filter(function(x){ return !_sboardIsNonStepName(x); }) : ids.filter(function(x){ return !_sboardIsSystemName(x); });
  }

  // Purpose and the Parking Lot are places, not items in the order (Dec 2 2026).
  function _sboardIsSystemName(id){
    var r=(typeof _sboardAllRowsById!=='undefined') ? _sboardAllRowsById[id] : null;
    if(!r || r.content_type!=='header') return false;
    var n=String(IDBand.rowName(r)||'').trim().toUpperCase();
    return ['PARKING LOT','PURPOSE','TRASH','NEW','NEW ADDITIONS'].indexOf(n)>=0;
  }

  /* ── which line is this card on? ── */

  function _sboardIsLotName(r){
    var t=String(IDBand.rowName(r)||'').trim();
    return t==='Parking Lot'||t==='NEW'||t==='New Additions'||(/^\(.*\)$/.test(t) && !String(r.subject||'').trim());
  }

  // {ids, shown, numbered, az, across} for the card (null only for no card). boardId = the TOPIC on screen. rows = every card in hand.
  // ids = the real (saved) order; shown = the order on screen; numbered = the cards the card's number counts through: those of `shown` that
  // carry a number, or all of them for a card that carries none on its face (a PLAN's non-steps can still be put in order);
  // az = the A-Z choice in force ({card, which}) or null.
  function _sboardCardLine(card, boardId, rows){
    if(!card) return null;
    var byId={}; rows.forEach(function(r){ byId[r.id]=r; });
    var row=byId[card.id];
    if(!row){ row=card; byId[card.id]=card; rows=rows.concat([card]); }
    var isHeader=row.content_type==='header';
    var board=(boardId && byId[boardId]) || null;
    var borrow=(board && _sboardViewPromotedId) ? {id:_sboardViewPromotedId, topicId:board.id} : null;
    var groups=_sboardGroupRows(rows, {}, borrow);
    function lotOf(topicId){
      // (a Parking Lot borrowed into the row for one view is not this board's own)
      var kids=(groups.subHeadersOf[topicId]||[]).filter(function(h){ return _sboardIsLotName(h) && !(borrow && _sboardSameId(h.id, borrow.id)); });
      return kids.filter(function(h){ return _sboardSameId(h.id, _sboardNewAdditionsId); })[0]
        || kids.filter(function(h){ return IDBand.rowName(h)==='Parking Lot'; })[0] || kids[0] || null;
    }
    // Cards standing on no card at all show in the open board's Parking Lot.
    var boardLot=board ? lotOf(board.id) : null;
    if(boardLot) groups.childrenOfHeader[boardLot.id]=(groups.childrenOfHeader[boardLot.id]||[]).concat(groups.ideaRows.filter(function(r){ return !r.cluster_id && !r.is_note; }));

    function isPlanTopic(topic){
      if(!topic) return false;
      var project=_sboardProjectRowFor(topic)||null;
      return !!((project && project.storyboard_kind==='PLAN') || _sboardPlanSourceFor(topic));
    }
    // plan = the board this line is drawn on is a PLAN board.
    function result(list, shownList, az, plan){
      if(!_sboardHasId(list, row.id)) return null;
      function idOf(r){ return r.id; }
      var shown=(shownList||list).map(idOf);
      var numbered=_sboardNumberedIds(shown, plan);
      if(!numbered.some(function(x){ return _sboardSameId(x, row.id); })) numbered=shown;
      return { ids:list.map(idOf), shown:shown, numbered:numbered, az:az||null };
    }
    // A line under one A-Z choice (card-order.js): the saved order, and the sorted one while the choice is on.
    function chosen(list, choice, plan){
      return choice.on ? result(list, T2TCardOrder.sorted(list), {card:choice.card, which:choice.which}, plan) : result(list, null, null, plan);
    }
    var OFF={on:false};
    function rowList(topic){
      var project=_sboardProjectRowFor(topic)||null;
      var atRoot=!!(project && _sboardSameId(project.id, topic.id));
      var planSource=_sboardPlanSourceFor(topic);
      var isPlan=isPlanTopic(topic);
      var headers=(groups.subHeadersOf[topic.id]||[]).slice();
      var purpose=atRoot ? (headers.filter(function(h){ return IDBand.rowName(h)==='Purpose' && !(borrow && _sboardSameId(h.id, borrow.id)); })[0]||null) : null;
      var lot=lotOf(topic.id);
      var srcId=(project && project.source_project_id) || (planSource ? planSource.id : null);
      if(isPlan && atRoot && srcId){
        var have={}; headers.forEach(function(h){ have[String(h.id)]=true; });
        headers=headers.concat(_sboardPlanRowExtras(topic.id, srcId, groups, have));
      }
      var az=!!(window.T2TCardOrder && T2TCardOrder.sorts(topic.id,'headers'));
      var list=_sboardRowMembers({purposeRow:purpose, lotRow:lot, headers:headers});
      if(isPlan && !az) list=_sboardPlanRowOrder(list, purpose, lot);
      return { list:list, shown:az ? _sboardRowAlpha(list, purpose, lot) : null, az:az ? {card:String(topic.id), which:'headers'} : null, plan:isPlan };
    }
    // across = a line that runs left to right on screen (the row of headers), so the mover's arrows point that way.
    function sideways(line){ if(line) line.across=true; return line; }
    function rowLine(topic){ var r=rowList(topic); return sideways(result(r.list, r.shown, r.az, r.plan)); }
    function lotLine(topic, lot){
      return chosen(_sboardLotMembers(lot, groups.childrenOfHeader[topic.id]||[], groups),
        window.T2TCardOrder ? T2TCardOrder.column(lot.id, topic.id, true) : OFF);
    }
    function inLot(topic, lot){ return _sboardHasId(_sboardLotMembers(lot, groups.childrenOfHeader[topic.id]||[], groups), row.id); }
    // topicId = the TOPIC of the board where this header is a column.
    function columnLine(header, topicId){
      var name=IDBand.rowName(header);
      var sortable=window.T2TCardOrder && name!=='Trash' && name!=='Purpose' && name!=='NEW';
      return chosen(_sboardColumnMembers(header.id, groups).line, sortable ? T2TCardOrder.column(header.id, topicId) : OFF, isPlanTopic(byId[topicId]));
    }

    // A card in none of the lines (a Topic's plan container, an empty placeholder header): its place among the cards under the same parent.
    function amongSiblings(){
      var kin=row.cluster_id ? rows.filter(function(r){ return _sboardSameId(r.cluster_id, row.cluster_id); }).sort(_sboardBySortOrder) : [row];
      return result(kin);
    }
    // The first line that holds the card is its line.
    // 1. On the board in front of you: its row of headers, then its Parking Lot.
    if(board){
      if(isHeader && !_sboardSameId(row.id, board.id) && _sboardHasId(rowList(board).list, row.id)) return rowLine(board);
      if(boardLot && inLot(board, boardLot)) return lotLine(board, boardLot);
    }
    var parent=row.cluster_id ? byId[row.cluster_id] : null;
    if(!parent){
      // A header standing on no card at all, seen with no TOPIC open: the top row.
      var top=(!board && isHeader && !row.cluster_id) ? result(groups.contentHeaders.filter(function(h){ return !h.cluster_id; }).sort(_sboardBySortOrder)) : null;
      return sideways(top)||amongSiblings();
    }
    function inColumn(){ return _sboardHasId(_sboardColumnMembers(parent.id, groups).line, row.id); }
    // A card filed in a header's stored Parking Lot stands in that header's column (_sboardColumnMembers).
    var above=_sboardIsStoredLot(parent) && parent.cluster_id ? byId[parent.cluster_id] : null;
    if(board && above && _sboardHasId(rowList(board).list, above.id) && _sboardHasId(_sboardColumnMembers(above.id, groups).line, row.id)) return columnLine(above, board.id);
    // 2. Under a header that is a column on this board.
    if(board && _sboardHasId(rowList(board).list, parent.id) && inColumn()) return columnLine(parent, board.id);
    // 3. Not on this board: where it stands at home.
    var grand=parent.cluster_id ? byId[parent.cluster_id] : null;
    if(grand && _sboardIsLotName(parent) && inLot(grand, parent)) return lotLine(grand, parent);
    if(isHeader && _sboardHasId(rowList(parent).list, row.id)) return rowLine(parent);
    if(!grand){ var rootLot=lotOf(parent.id); if(rootLot && inLot(parent, rootLot)) return lotLine(parent, rootLot); }
    return columnLine(parent, grand ? grand.id : parent.id) || amongSiblings();
  }

  /* ── task cards: the Briefing Board column ── */

  // One column in the order it shows. DOING reads by priority (Oct 20 2026, Larry: "DOING should be viewed in H-M-L order"), hand order only breaking
  // ties; every other column is hand order, and cards never placed by hand go last, by priority and then due date.
  function _taskColumnOrder(colKey, cards){
    return cards.slice().sort(function(a,b){
      if(colKey==='doing'){
        var pa=PRI_ORDER.hasOwnProperty(a.priority)?PRI_ORDER[a.priority]:7;
        var pb=PRI_ORDER.hasOwnProperty(b.priority)?PRI_ORDER[b.priority]:7;
        if(pa!==pb) return pa-pb;
      }
      var soa=(typeof a.sortOrder==='number')?a.sortOrder:Infinity;
      var sob=(typeof b.sortOrder==='number')?b.sortOrder:Infinity;
      if(soa!==sob) return soa-sob;
      var ra=_priRank(a), rb=_priRank(b);
      if(ra!==rb) return ra-rb;
      return _bbDaysUntilOrInf(a)-_bbDaysUntilOrInf(b);
    });
  }

  // The cards in a task card's line, in order. shown = the cards the board is showing; all = every task card in hand.
  // A card the board shows stands in its column there. Any other (filtered out of view, archived) stands in its column among all the live cards.
  function _taskCardLine(card, shown, all){
    function isIt(c){ return _sboardSameId(c.id, card.id); }
    var pool=shown.some(isIt) ? shown : all.filter(function(c){ return !c.archived && !c.trashedAt; });
    var seen={};
    var line=pool.filter(function(c){
      if(c.col!==card.col || seen[c.id]) return false;
      seen[c.id]=true; return true;
    });
    if(!line.some(isIt)) line.push(card);
    return _taskColumnOrder(card.col, line);
  }
