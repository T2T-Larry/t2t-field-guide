/* CARD DRAG AND DROP -- the one place a card is picked up, aimed and set down on a storyboard.

   Larry, Dec 7 2026: "The ability to drag a card to a different place is a FUNCTION" and "Not PATCHES! FIX for long term."
   Moving is a FUNCTION every card has unless locked. It is not part of the ORDER feature.

   Before this file each kind of card (column header, Parking Lot header, sub header, plain card, open space) had its own copy of the
   drag, the green cue and the saving, so a move could work in one place and fail in another.

   WHAT YOU SEE
   - Pick up any card or header. A green line shows where it will sit; a green ring shows it will go inside.
   - The open space under a column is the bottom of that column.
   - A locked card does not move, and says who locked it.

   Public surface: window.FGCardDrag
     .carry(element, cardId, isHeader)       the element can be picked up
     .zone(element, {...}) -> handlers       the element can be set down on (before / into / after)
     .place({id, parentId, targetId, after, headers})   save a card's new place; the only writer of a dragged order

   Used by: idea-storyboard-board-columns.js, idea-storyboard-tiles.js (the column boards and the Inside popup).
   Not yet moved here: the Sea of Ideas (engine/session.js), Cluster view and the Briefing Board. */
(function(){
  'use strict';
  var GREEN='#22c55e', HALO='rgba(34,197,94,.28)';
  var fromBoard=false;   // the thing in the air is a card picked up here (not a file from the desktop, say)

  function say(text){
    var el=document.getElementById('sc-status');
    if(el){ el.textContent=text; el.classList.toggle('err', !!text && text.indexOf('…')<0); }
  }
  // What is in the air: one card, one header ("header:id"), or a lassoed stack ("group:id,id").
  function read(e){
    var raw=e.dataTransfer.getData('text/plain');
    if(!raw || raw==='sb-goup') return null;
    var isHeader=raw.indexOf('header:')===0;
    var ids=raw.indexOf('group:')===0 ? raw.slice(6).split(',').filter(Boolean) : [isHeader ? raw.slice(7) : raw];
    return { raw:raw, id:isHeader ? ids[0] : raw, ids:ids, isHeader:isHeader };
  }
  // The one lock rule for moving: a locked card stays where it is, within its column too. blocked() tells the person why.
  function movable(ids){
    return !window.FGLockRules || !ids.some(function(id){ return FGLockRules.blocked(id,'m'); });
  }
  function inside(parentId, id){
    var up=parentId, guard=0;
    while(up && guard++<200){ if(String(up)===String(id)) return true; up=(_sboardAllRowsById[up]||{}).cluster_id; }
    return false;
  }

  function carry(el, id, isHeader){
    el.draggable=true;
    el.addEventListener('dragstart', function(e){
      e.dataTransfer.setData('text/plain', (isHeader?'header:':'')+id);
      if(isHeader) _sboardDraggingHeaderId=id;
    });
    el.addEventListener('dragend', function(){ _sboardDraggingHeaderId=null; });
  }

  /* opts: axis      'x' (header pills: left / right) or 'y' (cards: top / bottom)
           edge      share of the element at each end that means before / after; .5 leaves no "into"
           self      the card this element is, so it cannot be dropped on itself
           face      the element that wears the cue (default: the element)
           rest      the face's resting shadow
           cardsGoIn a plain card dropped anywhere here goes inside
           drop(d)   d = {raw, id, ids, isHeader, side:'before'|'into'|'after'} */
  function zone(el, opts){
    var face=opts.face||el, rest=opts.rest||'none', side=null;
    function sideAt(e){
      if(opts.cardsGoIn && !_sboardDraggingHeaderId) return 'into';
      var r=el.getBoundingClientRect(), x=opts.axis==='x', size=x?r.width:r.height;
      var frac=size ? ((x?e.clientX-r.left:e.clientY-r.top)/size) : 0.5;
      if(opts.edge>=0.5) return frac<0.5 ? 'before' : 'after';
      return frac<opts.edge ? 'before' : (frac>1-opts.edge ? 'after' : 'into');
    }
    function clear(){ face.style.outline='none'; face.style.boxShadow=rest; side=null; }
    function over(e){
      e.preventDefault();
      side=sideAt(e);
      var x=opts.axis==='x';
      if(side==='into'){ face.style.outline=(x?4:5)+'px solid '+GREEN; face.style.boxShadow='0 0 0 '+(x?9:11)+'px '+HALO; return; }
      var n=(side==='before'?1:-1)*(x?4:7);
      face.style.outline='none';
      face.style.boxShadow='inset '+(x?n+'px 0':'0 '+n+'px')+' 0 0 '+GREEN;
    }
    function drop(e){
      e.preventDefault();
      var at=side||sideAt(e);
      clear();
      var d=read(e);
      if(!d || (opts.self && d.ids.length===1 && String(d.ids[0])===String(opts.self))) return;
      if(!movable(d.ids)) return;
      d.side=at;
      opts.drop(d);
    }
    el.addEventListener('dragover', over);
    el.addEventListener('dragleave', clear);
    el.addEventListener('drop', drop);
    return { over:over, leave:clear, drop:drop, aiming:function(){ return side!==null; } };
  }

  // The order on screen for a group, when it holds exactly the cards of the saved order; else null.
  function shownOrder(parentId, ids){
    var have={}; ids.forEach(function(id){ have[String(id)]=true; });
    var shown=(_sboardDisplayOrderByParent[parentId]||[]).filter(function(id){ return have[String(id)]; });
    return shown.length===ids.length ? shown : null;
  }

  /* Set a card down. headers:true = the row of column headers across the board; otherwise the column of cards under parentId.
     targetId null = the bottom. A card already in that line only changes order (so a lot or a plan keeps its filing); a card from
     elsewhere is filed under parentId first. */
  async function place(o){
    if(String(o.id).indexOf('group:')===0){
      var gids=String(o.id).slice(6).split(',').filter(function(g){ return g && String(g)!==String(o.targetId); });
      if(o.after && o.targetId) gids.reverse();
      for(var i=0;i<gids.length;i++) await place(Object.assign({}, o, {id:gids[i]}));
      return;
    }
    var id=o.id, topic=T2TShared.currentTopicId, parentId=o.headers ? topic : o.parentId;
    if(String(id)===String(o.targetId) || !movable([id])) return;
    var ids=((o.headers ? _sboardTopLevelOrder : _sboardColumnOrderByParent[parentId])||[]).slice();
    var at=function(list, x){ return list.map(String).indexOf(String(x)); };
    if(o.headers && at(ids, o.targetId)<0) return;
    var oldIds=ids.slice(), here=at(ids, id)>=0;
    // A-Z: a card moved within a sorted line is placed in the order on screen, and that line turns A-Z off (card-order.js yieldTo).
    var az=null;
    if(here && window.T2TCardOrder){
      var rule=o.headers ? {on:T2TCardOrder.sorts(topic,'headers'), card:topic, which:'headers'} : T2TCardOrder.column(parentId, topic);
      var shown=rule.on ? shownOrder(parentId, ids) : null;
      if(shown){ ids=shown; az=rule; }
    }
    if(!here){
      if(o.headers && !topic){ say('Can’t make a new topic this way — use + NEW TOPIC.'); return; }
      if(parentId && inside(parentId, id)){ say('A header can’t go inside its own child.'); return; }
      var row=_sboardAllRowsById[id];
      if(window.FGLockRules && !(row && String(row.cluster_id)===String(parentId)) && FGLockRules.blockedMove(id, parentId)) return;
    }
    var from=at(ids, id); if(from>=0) ids.splice(from,1);
    var to=at(ids, o.targetId);
    ids.splice(to<0 ? ids.length : to+(o.after?1:0), 0, id);
    var before=_sboardSnapshotRow(id);
    say('Reordering…');
    try{
      if(!here){
        // .select(): a write filtered out by the database comes back with no error and no rows, and must not look like it worked.
        var upd=await T().sb.from('ideas').update({cluster_id:parentId}).eq('id',id).select('id');
        if(upd.error) throw upd.error;
        if(!upd.data || !upd.data.length) throw new Error('Save was blocked for this card (no rows matched) -- nothing moved.');
        _sboardPatchRow(id, {cluster_id:parentId});
      }
      await _sboardSaveOrder(ids);
      if(before){
        if(here) _sboardPushOrderAction('Move', oldIds, ids);
        else {
          var after=_sboardSnapshotRow(id);
          _sboardPushAction({label:'Move', undo:function(){ return _sboardApplyRowSnapshot(id, before); }, redo:function(){ return _sboardApplyRowSnapshot(id, after); }});
        }
      }
      if(az) T2TCardOrder.yieldTo(az.card, az.which);
      renderSeaBoard(true);
    }catch(err){
      say('The new order was not saved: '+err.message);
    }
  }

  // ---- the open space below a column is that column's bottom ----
  var bar=null;
  function hideBar(){ if(bar){ bar.remove(); bar=null; } }
  function columnBelow(e){
    var t=e.target;
    if(!fromBoard || !t || !t.closest) return null;
    // The Inside popup holds one column of its own.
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
  document.addEventListener('dragstart', function(e){ var t=e.target; fromBoard=!!(t && t.closest && t.closest('#sc-groups-wrap, #sb-peek-body')); }, true);
  document.addEventListener('dragend', function(){ fromBoard=false; hideBar(); }, true);
  document.addEventListener('dragover', function(e){
    var col=columnBelow(e);
    if(!col){ hideBar(); return; }
    e.preventDefault();
    if(!bar){ bar=document.createElement('div'); bar.style.cssText='position:fixed;height:7px;background:'+GREEN+';pointer-events:none;z-index:9999'; document.body.appendChild(bar); }
    bar.style.left=col.left+'px'; bar.style.width=col.width+'px'; bar.style.top=col.bottom+'px';
  }, true);
  document.addEventListener('drop', function(e){
    var col=columnBelow(e); hideBar();
    if(!col) return;
    var d=read(e);
    if(!d) return;
    e.preventDefault(); e.stopPropagation(); fromBoard=false;
    // A header set down under the Parking Lot is filed under the lot's own header.
    place({id:d.id, parentId:(col.lot && d.isHeader) ? col.lot : col.id, targetId:null, after:true});
  }, true);

  window.FGCardDrag={ carry:carry, zone:zone, place:place };
})();
