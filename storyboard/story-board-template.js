// story-board-template.js -- Oct 14 2026 (Larry: "Audience and Creative Intent must be addressed on every STORY board, along with Content and
// Media ... Sizzle is a strategy for eliciting the desired response ... build a draft of the STORY board so we do not need the coming soon
// message any more").
// Dec 13 2026 (Larry): the story is the focus, and these headers are its STORY STRATEGY, held in the popup behind the STRATEGY button.
// The ONE place that says what a generic STORY board starts with. A STORY board is the external expression of what a Blue Sky board holds
// internally: the same content, shaped for a specific audience and a specific response. It takes different forms (the elevator version, the
// Vision Treatment for a green light, an invitation, the handoff of the Vision to the planning team, a briefing), and every form answers the
// same headers. The Parking Lot is always first and is not listed here; the board seeds it itself.
// One sentence per card (Larry's rule). Editing this list changes only STORY boards created
// from now on; a board that already exists is the traveler's own and is never rewritten.
(function(){
  window.T2TStoryTemplate={
    headers:[
      {name:'Audience', cards:[
        'Who is this story for?'
      ]},
      // Columns beside Audience, on the AUDIENCE tab.
      {name:'Demographics', tab:'audience', cards:[]},
      {name:'Attitude', tab:'audience', cards:[
        'NEWS: what are their Needs, Expectations, Wants and Strong opinions?',
        'Mark their attitude + 0 or -, with comments.'
      ]},
      {name:'Persona', tab:'audience', cards:[]},
      {name:'Creative Intent', cards:[
        'What response do you want from them: interest, a green light, understanding, acceptance or readiness to act?'
      ]},
      {name:'Sizzle', cards:[
        'What is the strategy, the hook that makes this audience want the rest?'
      ]},
      {name:'Media', cards:[
        'Which form carries it: spoken, slides, a page, a video or a written invitation?'
      ]},
      {name:'Occasion', cards:[
        'What is the occasion: when, where and how long do you have?',
        'Who tells it, and why does that person’s voice help?'
      ]},
      {name:'Follow Up', cards:[
        'What happens after a yes, and what happens after a not yet?'
      ]}
    ],
    headerColor:'#f8d9e3'   // the STORY topic's own color
  };
})();
