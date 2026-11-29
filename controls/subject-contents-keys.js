/* subject-contents-keys.js -- T2T Field Guide - THE KEYS BETWEEN SUBJECT AND CONTENTS
   Nov 29 2026 (Larry: "Make ENTER on SUBJECT = TAB and move cursor to CONTENTS and ENTER on contents with both empty SUBJECT and
   empty CONTENTS then close the card.")

   One shared rule (one tree, one code) for every card entry that has the two fields: the IDEA / NOTES / HEADER back
   (idea-storyboard-card-detail.js), the TASK back (briefing-board/card.js) and the older entry form (idea-capture.js).

     FGSubjectContentsKeys.toContents(e, contentsId, open)   from a SUBJECT field's keydown: ENTER or TAB puts the cursor at the end of
                                                             CONTENTS. open() is called first when the box has to be opened.
     FGSubjectContentsKeys.isBlank(subjectId, contentsId)    true when both fields are empty (ENTER in CONTENTS then closes the card). */
(function(){
  'use strict';
  if(window.FGSubjectContentsKeys) return;

  function valueOf(id){ var el=document.getElementById(id); return el ? String(el.value||'').trim() : ''; }

  function isBlank(subjectId, contentsId){ return !valueOf(subjectId) && !valueOf(contentsId); }

  function toContents(e, contentsId, open){
    var isEnter=e.key==='Enter';
    var isTab=e.key==='Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey;
    if((!isEnter && !isTab) || e.isComposing) return false;
    var box=document.getElementById(contentsId);
    if(box && open) open();
    // A locked card (or a back without a Contents box on screen): ENTER just saves the Subject by leaving it; TAB does what it always did.
    if(!box || box.disabled || box.readOnly || !box.getClientRects().length){
      if(isEnter){ e.preventDefault(); e.target.blur(); }
      return false;
    }
    e.preventDefault();
    box.focus();
    try{ var end=box.value.length; box.setSelectionRange(end, end); }catch(x){}
    return true;
  }

  window.FGSubjectContentsKeys={ toContents:toContents, isBlank:isBlank };
})();
