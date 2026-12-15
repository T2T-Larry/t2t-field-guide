/* ============================================================
   dream-page-screens.js -- T2T Field Guide: the Dream page's screen registration (page numbers, gems, contexts, pickers, resume).
   Moved out of dream.html Dec 15 2026 (the page had grown to 2,222 lines, about 590 of them this inline script; Code Growth Watch).
   Behavior is UNCHANGED: the same code, the same DOMContentLoaded moment. It loads LAST in the Dream bundle, exactly where the inline
   block used to run (after every other script had registered), so the order is the same. Dream page only.
   ============================================================ */
document.addEventListener('DOMContentLoaded', function(){
  var T = window.T2T;

  /* ── 1000 · THE DREAM PHASE ── */
  T.setPrimaryPages(['s-dream']);
  T.registerPageNum('s-dream', '1000');
  T.registerCtx('s-dream', 'The Dream Phase');
  T.registerGems('s-dream', [
    {text:'You are about to discover what you really want — maybe for the first time.', attr:'T2T Field Guide'}
  ]);
  // Sept 3 2026 bug fix (Larry: "I am on Dream Phase Title page and
  // cannot go back"): this pointed at page 0990, which was renumbered to
  // 0410 back on July 14 2026 (see index.html's own registerPageNum call,
  // "renumbered from 0990 to match Concepts DB") -- nothing has been
  // registered under 0990 since, so navToPageNum found nowhere to go.
  T.wire('b-dream-back', function(){ sessionStorage.setItem('bp_target','0410'); T.goPhase('index.html'); });
  T.wire('b-dream-mg',   T.goMG);
  T.wire('b-dream-fwd',  function(){ T.nav('s-create-hub'); });
  T.wire('b-dream-create', function(){ T.nav('s-create-hub'); });
  T.wire('b-dream-shape',  function(){ T.nav('s-shape'); });
  T.wire('b-dream-share',  function(){ T.nav('s-share-hub'); });

  /* ── 1100 · CREATE — Hook ── */
  T.registerPageNum('s-create-hub', '1100');
  T.registerCtx('s-create-hub', 'CREATE');
  T.registerGems('s-create-hub', [
    {text:'Creativity = making something new by rearranging the old in a new way.', attr:'T2T Field Guide · CREATE'}
  ]);
  T.registerTrivia('s-create-hub', [
    { label: 'CREATE', target: 's-create-trivia' }
  ]);
  T.wire('b-create-hub-back', function(){ T.nav('s-dream'); });
  T.wire('b-create-hub-mg',   T.goMG);
  T.wire('b-create-hub-fwd',  function(){ T.nav('s-create-toc'); });

  T.registerPageNum('s-create-trivia', '1100T');
  T.wire('b-create-trivia-back', function(){ T.goBack(); });
  T.wire('b-create-trivia-mg',   T.goMG);

  /* ── 1101 · TOC ── */
  T.registerPageNum('s-create-toc', '1101');
  T.registerCtx('s-create-toc', 'CREATE');
  T.registerTrivia('s-create-toc', [
    { label: 'What If?', target: 's-what-if' }
  ]);
  T.wire('b-create-toc-back', function(){ T.nav('s-create-hub'); });
  T.wire('b-create-toc-mg',   T.goMG);
  T.wire('b-create-toc-fwd',  function(){ T.nav('s-what-if-pp'); });
  // Shared entry point for every "normal CREATE chapter flow" doorway into
  // ISB (TOC item 6, Creative Sparks forward, Idea Button back) -- added
  // July 23, 2026. These used to nav() straight into ISB with no Topic set,
  // which left the traveler looking at the root prompt ("What do you
  // want?") instead of a real project, reading like a broken/nonexistent
  // project. Now resolves to Wish Tank first, same as every other ISB
  // entry point that sets a Topic.
  function _enterSeaChapterFlow(){
    T.markSeaChapterEntry();
    if(window.T2TMedia && window.T2TMedia.ensureWishTank && window.T2TShared){
      T2TMedia.ensureWishTank().then(function(r){
        if(r && r.id){ T2TShared.currentTopicId=r.id; T2TShared.filter=r.id; }
        T.nav('s-sea-of-ideas-cluster');
      });
    } else {
      T.nav('s-sea-of-ideas-cluster');
    }
  }
  document.getElementById('toc-whatif')   && document.getElementById('toc-whatif').addEventListener('click',   function(){ T.nav('s-what-if-pp'); });
  document.getElementById('toc-wl')       && document.getElementById('toc-wl').addEventListener('click',       function(){ T.nav('s-wl-intro'); });
  document.getElementById('toc-ftf')      && document.getElementById('toc-ftf').addEventListener('click',      function(){ T.nav('s-ftf-intro'); });
  document.getElementById('toc-sparks')   && document.getElementById('toc-sparks').addEventListener('click',   function(){ T.nav('s-happy'); });
  document.getElementById('toc-bluesky')  && document.getElementById('toc-bluesky').addEventListener('click',  function(){ T.nav('s-bluesky-intro'); });
  document.getElementById('toc-sea')      && document.getElementById('toc-sea').addEventListener('click',      function(){ _enterSeaChapterFlow(); });

  T.registerPageNum('s-what-if', '1102T');
  T.wire('b-what-if-back', function(){ T.goBack(); });
  T.wire('b-what-if-mg',   T.goMG);

  /* ── 1101 · WHAT IF — PP ── */
  T.registerPageNum('s-what-if-pp', '1102');
  T.registerCtx('s-what-if-pp', 'What If?');
  T.registerTrivia('s-what-if-pp', [
    { label: 'What If?', target: 's-what-if' }
  ]);
  T.wire('b-what-if-pp-back', function(){ T.nav('s-create-toc'); });
  T.wire('b-what-if-pp-mg',   T.goMG);
  T.wire('b-what-if-pp-fwd',  function(){ T.nav('s-wl-intro'); });

  /* ── 1110 · WISHING LICENSE — Intro ── */
  T.registerPageNum('s-wl-intro', '1110');
  T.registerCtx('s-wl-intro', 'Wishing License');
  T.registerGems('s-wl-intro', [
    {text:'You are allowed to want this. No justification required. No guarantee needed. Just — you are allowed.', attr:'T2T Field Guide · Wishing License'}
  ]);
  T.registerTrivia('s-wl-intro', [
    { label: 'Purpose', target: 's-wl-purpose' },
    { label: 'What It Means', target: 's-wl-what-it-means' },
    { label: 'Why Permission Doesn\'t Come Naturally', target: 's-wl-why' },
    { label: 'Creative Blocks', target: 's-wl-blocks' }
  ]);
  T.wire('b-wl-intro-back', function(){ T.nav('s-create-toc'); });
  T.wire('b-wl-intro-mg',   T.goMG);
  T.wire('b-wl-intro-fwd',  function(){ T.nav('s-wl-educated'); });

  T.registerPageNum('s-wl-purpose', '1110.1');
  T.wire('b-wl-purpose-back', function(){ T.goBack(); });
  T.wire('b-wl-purpose-mg',   T.goMG);
  T.registerPageNum('s-wl-what-it-means', '1110.2');
  T.wire('b-wl-what-back', function(){ T.goBack(); });
  T.wire('b-wl-what-mg',   T.goMG);
  T.registerPageNum('s-wl-why', '1110.3');
  T.wire('b-wl-why-back', function(){ T.goBack(); });
  T.wire('b-wl-why-mg',   T.goMG);
  T.registerPageNum('s-wl-blocks', '1110.4');
  T.wire('b-wl-blocks-back', function(){ T.goBack(); });
  T.wire('b-wl-blocks-mg',   T.goMG);

  /* ── 1111 · EDUCATED OUT OF US ── */
  T.registerPageNum('s-wl-educated', '1111');
  T.registerCtx('s-wl-educated', 'Wishing License');
  T.wire('b-wl-educated-back', function(){ T.nav('s-wl-intro'); });
  T.wire('b-wl-educated-mg',   T.goMG);
  T.wire('b-wl-educated-fwd',  function(){ T.nav('s-no-meetings'); });

  /* ── WIRE ALL TRIVIA + CONTENT SUB-SCREEN BACK BUTTONS ── */
  ['nm-why','nm-modes','nm-separate','nm-safety','nm-meeting','nm-sessions','nm-drift',
   'cr-purpose','cr-rule1','cr-rule2','cr-rule3','cr-rule4','cr-honor',
   'idea-origin','idea-two-percent','idea-subconscious','idea-no-promise','idea-blue-sky',
   'dream-intro'
  ].forEach(function(id){
    T.wire('b-'+id+'-back', T.goBack);
    T.wire('b-'+id+'-mg',   T.goMG);
  });

  /* ── 1112 · NO MEETINGS PRINCIPLE ── */
  T.registerPageNum('s-no-meetings', '1112');
  T.registerCtx('s-no-meetings', 'No Meetings Principle');
  T.registerGems('s-no-meetings', [
    {text:'Ideas are fragile. Analytical thinking will destroy them before they have a chance to survive.', attr:'T2T Field Guide · No Meetings Principle'}
  ]);
  T.registerTrivia('s-no-meetings', [
    { label: 'Why Is This Important?', target: 's-nm-why' },
    { label: 'Creative Mode vs Analytical Mode', target: 's-nm-modes' },
    { label: 'Why Separate Creative From Analytical?', target: 's-nm-separate' },
    { label: 'Why Separation Creates Safety', target: 's-nm-safety' },
    { label: 'What Happens in a Meeting?', target: 's-nm-meeting' },
    { label: 'Four Types of Sessions', target: 's-nm-sessions' },
    { label: 'Mode Drift', target: 's-nm-drift' }
  ]);
  T.wire('b-no-meetings-back', function(){ T.nav('s-wl-educated'); });
  T.wire('b-no-meetings-mg',   T.goMG);
  T.wire('b-no-meetings-fwd',  function(){ T.nav('s-rules-ct'); });

  ['nm-why','nm-modes','nm-separate','nm-safety','nm-meeting','nm-sessions','nm-drift'].forEach(function(s){
    T.wire('b-'+s+'-back', function(){ T.goBack(); });
    T.wire('b-'+s+'-mg',   T.goMG);
  });

  /* ── 1113 · RULES OF CREATIVE THINKING ── */
  T.registerPageNum('s-rules-ct', '1113');
  T.registerCtx('s-rules-ct', 'Rules of Creative Thinking');
  T.registerGems('s-rules-ct', [
    {text:'No Criticism. The more ideas, the better. The wilder the ideas, the better. Hitch-hike off other ideas.', attr:'T2T Field Guide · Rules of Creative Thinking'}
  ]);
  T.registerTrivia('s-rules-ct', [
    { label: 'Rules of Creative Thinking', target: 's-cr-purpose' },
    { label: 'Rule 1 · No Criticism', target: 's-cr-rule1' },
    { label: 'Rule 2 · The More the Better', target: 's-cr-rule2' },
    { label: 'Rule 3 · The Wilder the Better', target: 's-cr-rule3' },
    { label: 'Rule 4 · Hitchhike', target: 's-cr-rule4' },
    { label: 'Honor Ideas', target: 's-cr-honor' }
  ]);
  T.wire('b-rules-ct-back', function(){ T.nav('s-no-meetings'); });
  T.wire('b-rules-ct-mg',   T.goMG);
  T.wire('b-rules-ct-fwd',  function(){ T.nav('s-creative-rules'); });

  /* ── 1114 · NOW LET'S MAKE IT OFFICIAL ── */
  T.registerPageNum('s-creative-rules', '1114');
  T.registerCtx('s-creative-rules', 'Wishing License');
  T.wire('b-creative-rules-back', function(){ T.nav('s-rules-ct'); });
  T.wire('b-creative-rules-mg',   T.goMG);
  T.wire('b-creative-rules-fwd',  function(){ T.nav('s-wl-1'); });

  ['cr-purpose','cr-rule1','cr-rule2','cr-rule3','cr-rule4','cr-honor'].forEach(function(s){
    T.wire('b-'+s+'-back', function(){ T.goBack(); });
    T.wire('b-'+s+'-mg',   T.goMG);
  });

  /* ── 1115–1119 · WISHING LICENSE CEREMONY ── */
  T.registerPageNum('s-wl-1', '1115');
  T.registerPageNum('s-wl-2', '1116');
  T.registerPageNum('s-wl-3', '1117');
  T.registerPageNum('s-wl-4', '1118');
  T.registerPageNum('s-wl-5', '1119');
  T.registerCtx('s-wl-1', 'Wishing License');
  T.registerGems('s-wl-1', [
    {text:'By the authority vested in the creative spirit of the universe…', attr:'T2T Wishing License'}
  ]);
  T.wire('b-wl-1-back', function(){ T.nav('s-creative-rules'); });
  T.wire('b-wl-1-mg',   T.goMG);
  T.wire('b-wl-1-fwd',  function(){ T.nav('s-wl-2'); });
  T.wire('b-wl-2-back', function(){ T.nav('s-wl-1'); });
  T.wire('b-wl-2-mg',   T.goMG);
  T.wire('b-wl-2-fwd',  function(){ T.nav('s-wl-3'); });
  T.wire('b-wl-3-back', function(){ T.nav('s-wl-2'); });
  T.wire('b-wl-3-mg',   T.goMG);
  T.wire('b-wl-3-fwd',  function(){ T.nav('s-wl-4'); });
  T.wire('b-wl-4-back', function(){ T.nav('s-wl-3'); });
  T.wire('b-wl-4-mg',   T.goMG);
  T.wire('b-wl-4-fwd',  function(){ T.nav('s-wl-5'); });
  T.wire('b-wl-5-back', function(){ T.nav('s-wl-4'); });
  T.wire('b-wl-5-mg',   T.goMG);
  T.wire('b-wl-5-fwd',  function(){ T.nav('s-ftf-intro'); });

  /* Name + date on certificate */
  (function(){
    var dateEl = document.getElementById('wl-date');
    if(dateEl) dateEl.textContent = 'Issued ' + new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});
    function setName(n){
      var el = document.getElementById('wl-cert-name'); if(el) el.textContent = n||'Traveler';
      var el2 = document.getElementById('wl-member-name'); if(el2) el2.textContent = n||'Traveler';
    }
    var sb = T.sb; if(!sb){ setName('Traveler'); return; }
    sb.auth.getUser().then(function(res){
      var user = res&&res.data&&res.data.user; if(!user){ setName('Traveler'); return; }
      sb.from('members').select('name').eq('user_id',user.id).single()
        .then(function(r){
          var d = r&&r.data;
          if(d&&d.name){ setName(d.name); return; }
          setName(user.email.split('@')[0].replace(/[._]/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase();}));
        }).catch(function(){ setName('Traveler'); });
    }).catch(function(){ setName('Traveler'); });
  })();

  /* ── 1120 · FLIP THE FRICTION ── */
  T.registerPageNum('s-ftf-intro', '1120');
  T.registerCtx('s-ftf-intro', 'Flip the Friction');
  T.registerGems('s-ftf-intro', [
    {text:'What you don\'t want is a map to what you do.', attr:'T2T Field Guide · Flip the Friction'}
  ]);
  T.wire('b-ftf-intro-back', function(){ T.nav('s-create-toc'); });
  T.wire('b-ftf-intro-mg',   T.goMG);
  T.wire('b-ftf-intro-fwd',  function(){ T.nav('s-ftf-combustion'); });

  T.registerPageNum('s-ftf-combustion', '1121');
  T.registerCtx('s-ftf-combustion', 'Flip the Friction');
  T.wire('b-ftf-comb-back', function(){ T.nav('s-ftf-intro'); });
  T.wire('b-ftf-comb-mg',   T.goMG);
  T.wire('b-ftf-comb-fwd',  function(){ T.nav('s-ftf-pain'); });


  T.registerPageNum('s-ftf-pain', '1123');
  T.registerCtx('s-ftf-pain', 'Flip the Friction');
  T.wire('b-ftf-pain-back', function(){ T.nav('s-ftf-combustion'); });
  T.wire('b-ftf-pain-mg',   T.goMG);
  T.wire('b-ftf-pain-fwd',  function(){ T.nav('s-ftf-flip'); });


  T.registerPageNum('s-ftf-flip', '1125');
  T.registerCtx('s-ftf-flip', 'Flip the Friction');
  T.wire('b-ftf-flip-back', function(){ T.nav('s-ftf-pain'); });
  T.wire('b-ftf-flip-mg',   T.goMG);
  T.wire('b-ftf-flip-fwd',  function(){ T.nav('s-happy'); });

  /* Anger + Pain list input */
  (function(){
    function makeListItem(text, listEl){
      var d = document.createElement('div');
      d.style.cssText = 'padding:9px 12px;background:#f9f9f7;border:1.5px solid #ddd;border-radius:8px;font-family:Playfair Display,serif;font-size:14px;font-style:italic;color:#111';
      d.textContent = text; listEl.appendChild(d);
    }
    var ai = document.getElementById('anger-input');
    var ab = document.getElementById('b-anger-add');
    var al = document.getElementById('anger-list');
    if(ab && ai && al){
      ab.addEventListener('click', function(){
        var v = ai.value.trim(); if(!v) return;
        makeListItem(v, al); ai.value = '';
        /* store for flip */
        if(!window._ftfAnger) window._ftfAnger = [];
        window._ftfAnger.push(v);
      });
    }
    /* 1122 screen — additional anger input feeds same list */
    var aim = document.getElementById('anger-input-more');
    var abm = document.getElementById('b-anger-add-more');
    if(abm && aim && al){
      abm.addEventListener('click', function(){
        var v = aim.value.trim(); if(!v) return;
        makeListItem(v, al); aim.value = '';
        if(!window._ftfAnger) window._ftfAnger = [];
        window._ftfAnger.push(v);
      });
    }
    var pi = document.getElementById('pain-input');
    var pb = document.getElementById('b-pain-add');
    var pl = document.getElementById('pain-list');
    if(pb && pi && pl){
      pb.addEventListener('click', function(){
        var v = pi.value.trim(); if(!v) return;
        makeListItem(v, pl); pi.value = '';
        if(!window._ftfPain) window._ftfPain = [];
        window._ftfPain.push(v);
      });
    }
  })();

  /* Flip the Friction engine */
  (function(){
    var _idx = 0;
    var _items = [];
    var _labels = [];  /* 'anger' or 'pain' per item */
    var frustBox  = document.getElementById('ftf-frustration-box');
    var cardLabel = document.getElementById('ftf-card-label');
    var counterEl = document.getElementById('ftf-counter');
    var flipInput = document.getElementById('ftf-flip-input');
    var inputWrap = document.getElementById('ftf-input-wrap');
    var postBtn   = document.getElementById('b-ftf-post');
    var skipBtn   = document.getElementById('b-ftf-skip');
    var statusEl  = document.getElementById('ftf-status');

    function loadItems(){
      var anger = window._ftfAnger||[];
      var pain  = window._ftfPain||[];
      _items  = anger.map(function(x){return x;}).concat(pain.map(function(x){return x;}));
      _labels = anger.map(function(){return 'anger';}).concat(pain.map(function(){return 'pain';}));
      _idx = 0; showCurrent();
    }
    function showCurrent(){
      if(!frustBox) return;
      if(_items.length === 0){
        frustBox.textContent = 'Go back and add some frustrations first.';
        if(cardLabel) cardLabel.textContent = '';
        if(counterEl) counterEl.textContent = '';
        if(inputWrap) inputWrap.style.display = 'none';
        return;
      }
      if(_idx >= _items.length){
        frustBox.textContent = 'All done. Every flip is in the ISB.';
        if(cardLabel) cardLabel.textContent = '✓ COMPLETE';
        if(counterEl) counterEl.textContent = '';
        if(inputWrap) inputWrap.style.display = 'none';
        return;
      }
      if(inputWrap) inputWrap.style.display = 'block';
      if(counterEl) counterEl.textContent = (_idx+1) + ' of ' + _items.length;
      var lbl = _labels[_idx] === 'anger' ? '🔥 ANGER' : '😤 PAIN POINT';
      if(cardLabel) cardLabel.textContent = lbl;
      frustBox.textContent = _items[_idx];
      if(flipInput){ flipInput.value = ''; flipInput.focus(); }
      if(postBtn){ postBtn.style.opacity='.4'; postBtn.style.pointerEvents='none'; postBtn.disabled=true; }
    }
    if(flipInput && postBtn){
      flipInput.addEventListener('input', function(){
        if(flipInput.value.trim().length > 0){ postBtn.classList.add('active'); postBtn.disabled=false; }
        else { postBtn.classList.remove('active'); postBtn.disabled=true; }
      });
    }
    if(postBtn){
      postBtn.addEventListener('click', async function(){
        var frustration = _items[_idx];
        var flip = flipInput ? flipInput.value.trim() : '';
        if(!flip) return;
        var note = '🔄 Flip: "' + frustration + '" → "' + flip + '"';
        if(statusEl) statusEl.textContent = 'Sending to ISB…';
        postBtn.classList.remove('active'); postBtn.disabled=true;
        try {
          var ok = false;
          if(T.sb){
            var u = (await T.sb.auth.getUser()).data.user;
            if(u){
              var defHdr = window.T2TSea ? await window.T2TSea.getDefaultHeaderId() : null;
              var ins = await T.sb.from('ideas').insert({user_id:u.id, content_type:'text', text_content:note, cluster_id:defHdr||null, page_context:'Flip the Friction', created_at:new Date().toISOString()});
              ok = !ins.error;
            }
          }
          if(ok){
            statusEl.textContent = '✓ In the Sea';
            _idx++;
            setTimeout(function(){ if(statusEl) statusEl.textContent=''; showCurrent(); }, 900);
          } else { statusEl.textContent = 'Could not save — check connection.'; }
        } catch(e){ statusEl.textContent = 'Error saving.'; }
      });
    }
    if(skipBtn) skipBtn.addEventListener('click', function(){ _idx++; showCurrent(); });

    /* Load when navigating to the flip screen */
    var _origNav = T.nav;
    T.nav = function(id){
      _origNav.apply(T, arguments);
      if(id === 's-ftf-flip'){ loadItems(); }
    };
  })();

  /* ── 1130 · INKLINGS ── */
  /* ── 1140 · BLUE SKY ── */
  T.registerPageNum('s-bluesky-intro', '1140');
  T.registerCtx('s-bluesky-intro', 'Blue Sky');
  T.registerGems('s-bluesky-intro', [
    {text:'Even if you don\'t reach the full sky, you\'ll land somewhere higher than you started.', attr:'T2T Field Guide · Blue Sky'}
  ]);
  T.registerTrivia('s-bluesky-intro', [
    { label: 'Why Blue Sky Is Vital', target: 's-bluesky-trivia' }
  ]);
  T.wire('b-bluesky-intro-back', function(){ T.nav('s-create-toc'); });
  T.wire('b-bluesky-intro-mg',   T.goMG);
  T.wire('b-bluesky-intro-fwd',  function(){ T.nav('s-bluesky-doors'); });

  T.registerPageNum('s-bluesky-trivia', '1140T');
  T.wire('b-bluesky-trivia-back', function(){ T.goBack(); });
  T.wire('b-bluesky-trivia-mg',   T.goMG);

  T.registerPageNum('s-bluesky-doors', '1141');
  T.registerCtx('s-bluesky-doors', 'Blue Sky');
  T.wire('b-bluesky-doors-back', function(){ T.nav('s-bluesky-intro'); });
  T.wire('b-bluesky-doors-mg',   T.goMG);
  T.wire('b-bluesky-doors-fwd',  function(){ _enterSeaChapterFlow(); });

  /* Blue Sky doors → capture */
  (function(){
    var doors = ['have','do','go','make','be','give','feel','other'];
    doors.forEach(function(d){
      T.wire('b-bs-'+d, function(){
        var btn = document.getElementById('b-bs-'+d);
        document.getElementById('bs-cap-title').textContent = '🌟 ' + btn.getAttribute('data-door');
        document.getElementById('bs-cap-prompt').textContent = btn.getAttribute('data-prompt');
        var ta = document.getElementById('bs-text');
        ta.value = ''; document.getElementById('bs-status').textContent = '';
        document.getElementById('bs-posted').style.display = 'none';
        document.getElementById('b-save-bs').classList.remove('active');
        T.nav('s-bs-capture');
      });
    });
  })();

  T.wire('b-bs-cap-back', function(){ T.nav('s-bluesky-doors'); });
  T.wire('b-bs-cap-mg',   T.goMG);

  (function(){
    var ta = document.getElementById('bs-text');
    var sb = document.getElementById('b-save-bs');
    if(ta && sb) ta.addEventListener('input', function(){ ta.value.trim().length > 0 ? sb.classList.add('active') : sb.classList.remove('active'); });
  })();

  T.wire('b-save-bs', async function(){
    var ta = document.getElementById('bs-text');
    var statusEl = document.getElementById('bs-status');
    var postedEl = document.getElementById('bs-posted');
    var text = ta.value.trim(); if(!text) return;
    var label = document.getElementById('bs-cap-title').textContent.replace('🌟 ','');
    statusEl.textContent = 'Saving to ISB…';
    try {
      var note = '[Blue Sky · ' + label + '] ' + text;
      var ok = false;
      if(T.sb){
        var u = (await T.sb.auth.getUser()).data.user;
        if(u){
          var defHdr = window.T2TSea ? await window.T2TSea.getDefaultHeaderId() : null;
          var ins = await T.sb.from('ideas').insert({user_id:u.id, content_type:'text', text_content:note, cluster_id:defHdr||null, page_context:'Blue Sky · '+label, created_at:new Date().toISOString()});
          ok = !ins.error;
        }
      }
      if(ok){
        statusEl.textContent=''; ta.value=''; document.getElementById('b-save-bs').classList.remove('active');
        postedEl.style.display='flex'; setTimeout(function(){ postedEl.style.display='none'; },2200);
      } else { statusEl.textContent='Could not save — check connection.'; }
    } catch(e){ statusEl.textContent='Error: '+e.message; }
  });

  /* ── 1130 · HAPPY ── */
  T.registerPageNum('s-happy', '1130');
  T.registerCtx('s-happy', 'Happy List');
  T.registerGems('s-happy', [
    {text:'Big or small, anything counts.', attr:'T2T Field Guide · Happy List'}
  ]);
  T.wire('b-happy-back', function(){ T.nav('s-create-toc'); });
  T.wire('b-happy-mg',   T.goMG);
  T.wire('b-happy-fwd',  function(){ T.nav('s-bluesky-intro'); });

  (function(){
    var ta = document.getElementById('happy-text');
    var sb = document.getElementById('b-save-happy');
    if(ta && sb) ta.addEventListener('input', function(){ ta.value.trim().length > 0 ? sb.classList.add('active') : sb.classList.remove('active'); });
  })();

  T.wire('b-save-happy', async function(){
    var ta = document.getElementById('happy-text');
    var statusEl = document.getElementById('happy-status');
    var postedEl = document.getElementById('happy-posted');
    var text = ta.value.trim(); if(!text) return;
    statusEl.textContent = 'Saving to ISB…';
    try {
      var note = '[Happy List] ' + text;
      var ok = false;
      if(T.sb){
        var u = (await T.sb.auth.getUser()).data.user;
        if(u){
          var defHdr = window.T2TSea ? await window.T2TSea.getDefaultHeaderId() : null;
          var ins = await T.sb.from('ideas').insert({user_id:u.id, content_type:'text', text_content:note, cluster_id:defHdr||null, page_context:'Happy List', created_at:new Date().toISOString()});
          ok = !ins.error;
        }
      }
      if(ok){
        statusEl.textContent=''; ta.value=''; document.getElementById('b-save-happy').classList.remove('active');
        postedEl.style.display='flex'; setTimeout(function(){ postedEl.style.display='none'; },2200);
      } else { statusEl.textContent='Could not save — check connection.'; }
    } catch(e){ statusEl.textContent='Error: '+e.message; }
  });

  /* ── 1161 · IDEA BUTTON ── */
  T.registerPageNum('s-idea-button', '1151');
  T.registerCtx('s-idea-button', 'ISB');
  T.wire('b-ib-back', function(){ _enterSeaChapterFlow(); });
  T.wire('b-ib-mg',   T.goMG);
  T.wire('b-ib-fwd',  function(){ T.nav('s-shape'); });

  /* ── 1200 · SHAPE ── */
  T.registerPageNum('s-shape', '1200');
  T.registerCtx('s-shape', 'SHAPE');
  T.registerGems('s-shape', [
    {text:'Turn your ideas into what you really want.', attr:'T2T Field Guide · SHAPE'}
  ]);
  T.wire('b-shape-back', function(){ T.nav('s-idea-button'); });
  T.wire('b-shape-mg',   T.goMG);
  T.wire('b-shape-fwd',  function(){ T.nav('s-shape-toc'); });

  /* ── 1201 · SHAPE TOC ── */
  T.registerPageNum('s-shape-toc', '1201');
  T.registerCtx('s-shape-toc', 'SHAPE');
  T.wire('b-shape-toc-back', function(){ T.nav('s-shape'); });
  T.wire('b-shape-toc-mg',   T.goMG);
  /* b-shape-toc-fwd stays dim — first SHAPE section page isn't built yet.
     TOC rows below aren't wired to nav yet either, for the same reason:
     wiring to screens that don't exist yet would just silently fail. */

  /* ── SHARED INFRASTRUCTURE (authors, etc.) ── */
  T.wire('b-aut-back', T.goMG);
  T.wire('b-aut-mg',   T.goMG);

  /* ── Backpack ISB iframe view ── */
  T.wire('b-seaview-back', T.goMG);
  T.wire('b-seaview-mg',   T.goMG);

  /* Tell backpack current screen on startup */

  /* ── 1300/1310/1800 · SHARE + Tools Crib additions ──
     Built July 30 2026. 1300 mirrors CREATE's hub/toc pattern.
     1310 Vision is a placeholder -- content not yet developed.
     1800 Tools Crib's 1810 slot re-routes to the EXISTING Idea
     Storyboard (s-sea-of-ideas-cluster, already registered at 1010
     per July 29's renumber) rather than duplicating it. Not yet
     hooked into the live SHAPE forward flow since SHAPE's own first
     section isn't built yet (b-shape-toc-fwd stays dim) -- reachable
     for now via the Looking Glass (developer-map-looking-glass.js) by number. */
  T.registerPageNum('s-share-hub', '1300');
  T.registerCtx('s-share-hub', 'SHARE');
  T.wire('s-share-hub-back', function(){ T.nav('s-shape-toc'); });
  T.wire('s-share-hub-mg', T.goMG);
  document.getElementById('toc-vision') && document.getElementById('toc-vision').addEventListener('click', function(){ T.nav('s-vision'); });

  T.registerPageNum('s-vision', '1310');
  T.registerCtx('s-vision', 'VISION');
  T.wire('s-vision-back', function(){ T.nav('s-share-hub'); });
  T.wire('s-vision-mg', T.goMG);

  T.registerPageNum('s-dream-tools', '1800');
  T.registerCtx('s-dream-tools', 'TOOLS CRIB');
  T.wire('s-dream-tools-back', function(){ T.nav('s-dream'); });
  T.wire('s-dream-tools-mg', T.goMG);
  document.getElementById('toc-dream-storyboard') && document.getElementById('toc-dream-storyboard').addEventListener('click', function(){
    // Larry, August 1 2026 (third report): "What do you want showed up!
    // No such TOPIC!" -- this TOC link was a bare nav() with no Topic
    // ever set, same bug class as the desk's Idea Board button before
    // it was fixed to resume. Routes through the same openBoardResume
    // now so every door into 1010 lands somewhere real.
    T.markSeaChapterEntry();
    if(window.T2TMedia && window.T2TMedia.openBoardResume) T2TMedia.openBoardResume();
    else T.nav('s-sea-of-ideas-cluster');
  });

  // Sept 22 2026 fix -- same fix as journey.html's matching line (see
  // its comment there for the full root-cause writeup): this was an
  // unconditional T.nav('s-dream', false) on every load, stomping
  // whatever screen should have been resumed on a plain reload. Swapped
  // for the same resumeToLastPageOr index.html already uses, so Reset
  // works the same way on every phase page. resumeToLastPageOr already
  // has its own special-case handling for landing back on the Idea
  // Storyboard (s-sea-of-ideas-cluster) via T2TMedia.openBoardResume
  // instead of a bare nav(), same guard as the click handler just above.
  T.resumeToLastPageOr('s-dream');
});
