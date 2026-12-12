// header-rule.js -- Nov 14 2026 (Larry: "If you have more than one thing to say about a card, it is by definition a header").
// ONE rule for "does this text make a card a header?", used everywhere a card's words are typed or saved
// (the Idea Storyboard quick add, the New card door, the card back's SUBJECT and CONTENTS fields).
// It used to live twice (idea-storyboard-header.js and idea-capture.js); both now ask here.
//
// Dec 12 2026 (Larry: "A header requires a SUBJECT, meaning a subber with a question mark or colon and no subject is just a subber"):
// only the SUBJECT is judged. A card is a header when its SUBJECT ends with ':' or '?' (the colon is display-only).
// CONTENTS, or words typed with no Subject, never make a header. The header toggle on the card is still the other way.
// A '3:30' or '3.5 hours' in the middle of a sentence does not trip it: a sentence break needs
// an ending mark, a space, then a new capital letter, digit, quote or bracket.
(function(){
  var ENDS_WITH_MARK=/[:?]\s*$/;
  var SENTENCE_BREAK=/[.!?]["')\]]*\s+["'(\[]?[A-Z0-9]/;

  function hasMarkAtEnd(text){ return ENDS_WITH_MARK.test(String(text||'')); }
  function hasManySentences(text){ return SENTENCE_BREAK.test(String(text||'').trim()); }
  // Dec 11 2026 (Larry: "No more than a single sentence per card!"): saying more than one thing NO LONGER makes a header. The extra sentences become
  // their own subbers (controls/one-sentence-cards.js), so only the FIRST sentence is judged here: a card is a header only when its first (or only)
  // sentence ends with ':' or '?'.
  function firstSentence(text){
    var parts=window.FGOneSentence ? FGOneSentence.split(text) : [];
    return parts.length ? parts[0] : String(text||'');
  }
  function isHeaderText(text){ return hasMarkAtEnd(firstSentence(text)); }

  window.T2THeaderRule={ isHeaderText:isHeaderText, endsWithMark:hasMarkAtEnd, hasManySentences:hasManySentences };
})();
