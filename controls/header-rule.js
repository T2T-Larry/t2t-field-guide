// header-rule.js -- Nov 14 2026 (Larry: "If you have more than one thing to say about a card, it is by definition a header").
// ONE rule for "does this text make a card a header?", used everywhere a card's words are typed or saved
// (the Idea Storyboard quick add, the New card door, the card back's SUBJECT and CONTENTS fields).
// It used to live twice (idea-storyboard-header.js and idea-capture.js); both now ask here.
//
// A card is a header when its words:
//   1. end with ':' or '?'            (the header is a question; the colon is display-only), or
//   (Nov 14 rule 2, "more than one sentence", was retired Dec 11 2026: extra sentences become subbers.)
// The header toggle on the card is the one way back to a subber, so there are no special cases here.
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
