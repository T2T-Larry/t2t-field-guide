/* DOUBLE CLICK A CARD BACK = TOPIC (Larry, Dec 23 2026: "What if we Double Click the back of the card to open the card to TOPIC level? Like ALT-T.")
   Each double click goes one level deeper: card front, card back, TOPIC.
   Only on the blank parts of the back (words, boxes and buttons keep their own double click), and only for a header or a Subber, the same
   cards ALT-T takes. Closing is the ordinary close (same as the X), so typed words and staged moves are kept. */
(function(){
  // The pieces of a card back that are only background. A double click counts when it lands on one of these and on nothing inside it.
  var BLANK='.sb-details-card, .sb-details-card .bbw, .sb-details-card .bb-overlay-head, .sb-details-card .bb-overlay-title, .sb-details-card .bb-field, '
    +'.sb-details-card .fg-back-idband, .sb-details-card .fg-back-idl, .sb-details-card .fg-back-idc, .sb-details-card .fg-back-idr, .sb-details-card .fg-back-title, #sb-details-eyebrow, '
    +'.sb-details-card .fg-back-split, .sb-details-card .fg-back-right, .sb-details-card .fg-back-fixed, .sb-details-card .fg-back-region, .sb-details-card .fg-fixed-row, .sb-details-card .bb-doors-row, .sb-details-card .fg-back-toprow, .sb-details-card .sb-eyebrow-row, .sb-details-card .sb-eyebrow-col, .sb-details-card .bb-action-row, #sb-pagenum';

  function rowFor(id){ return (id && typeof _sboardAllRowsById!=='undefined') ? _sboardAllRowsById[id] : null; }
  function boardShowing(){ var s=document.getElementById('s-sea-of-ideas-cluster'); return !!(s && s.classList.contains('active')); }

  document.addEventListener('dblclick', function(e){
    var t=e.target;
    if(e.altKey || !t || !t.matches || !t.closest('#sb-detail-overlay') || !t.matches(BLANK)) return;
    if(!boardShowing()) return;
    var id=_sboardActiveId, row=rowFor(id);
    if(!row || row.content_type!=='header' || String(id)===String(T2TShared.currentTopicId)) return;
    e.preventDefault(); e.stopPropagation();
    try{ window.getSelection().removeAllRanges(); }catch(_e){}
    // Wait a beat: closing empties the back, and the desk's own double-click listeners (desktop color) must first see that this click was on the app.
    setTimeout(function(){
      if(String(_sboardActiveId)!==String(id)) return;
      closeSbDetail();
      // If the card stayed open (a question is waiting, or a move is still being released), stay where we are.
      var ov=document.getElementById('sb-detail-overlay');
      if(ov && ov.classList.contains('active')) return;
      if(rowFor(id)) _sboardDrillInto(rowFor(id));
    }, 0);
  });
})();
