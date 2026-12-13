/* ============================================================
   info-flag.js -- T2T Field Guide - shared by every board

   THE ⓘ FLAG. Larry, Dec 11 2026: "ⓘ needs to be a flag on every header ... like all flags", and "an ⓘ flag which, when added to
   [x] header, contains [x] ⓘ header contents".

   WHAT YOU SEE
     * Activate it from the card's OPTIONS line "Info ⓘ" (Gear > Features > Info ⓘ, VIEW: BACK). It is no longer in the Signal Flags pickers (Dec 11 2026, Larry:
       "remove (i) from signal flags and treat as a unique feature"). It sits with the card's other flags on the front.
     * Tap it and a popup opens with the explanation for that card. Escape, the ✕ or a click outside closes it.

   WHERE THE WORDS LIVE (one place, written once)
     The explanation is a header in the Library's INFO LIST, named "* [topic]". The card remembers which one (ideas.info_id), so nothing
     sits under the card on the board, and several cards may share one. The popup shows the cards under that header top to bottom; where
     it has none, its own CONTENTS. A member who does not own the INFO LIST gets the header under their own card instead; that older
     placing (a header named INFO or "* ..." under the card) is still read.

   WHERE THE FLAG IS STORED
     flag_counts.info on the card's row: 1 = on, absent = off (controls/flag-counts.js keeps it at 0 or 1).
     How it shows is saved as words in ideas.features (on-info-under / on-info-hover, neither = ⓘ), so a choice reaches every card beneath and new cards follow.

   THE INFO FEATURE (Dec 11 2026, Larry: "Info should be a distinct feature separate from the user-custom signal flags"; "when ⓘ is off in the GEAR, like
   all features, it totally hides from cards even if already present"):
     * Gear > FEATURES lists Info ⓘ (controls/card-options-list.js). Off on a card (and the cards beneath it) = no ⓘ on its face, none in its pickers; the
       INFO headers and the flag stay in the database, so checking it again brings everything back.
     * Gear > Features > Info ⓘ makes the feature available; VIEW: BACK lists "Info ⓘ" in a card's OPTIONS (controls/card-options-list.js, actions()). That check is
       ACTIVATE THIS CARD: it makes a blank INFO header in the Library when the card has none; the ⓘ goes on the card only when that header has words (empty: it
       opens beside the card back for typing and a message says why). Unchecking takes the ⓘ off; the header and its words stay. The popup (chooser) only explains this.

   Public surface: window.T2TInfoFlag
       .markHTML(px, cardId, title, look)  the ⓘ drawing (look 'under' = underline the title words instead); with a cardId it is a live mark that opens the popup when tapped
       .open(cardId, title)          opens the popup for that card
       .isOn(card)                   is the Info feature on for this card? (false hides the ⓘ everywhere)
       .chooser()                    the Info popup's body (words only)
       .hasFlag(cardId)              does this card wear the ⓘ now? (the OPTIONS check reads it)
       .setOnCard(cardId, on)        activates this card when its INFO header has words; otherwise offers to build or write it
   Used by: controls/flag-face.js (card fronts), the two flag pickers and the card backs' flag pills.
   ============================================================ */
(function(){
  var COLS = 'id,cluster_id,subject,text_content,idea_text,sort_order,home_id,content_type';
  var CLASS = 'fg-info-flag', UNDER = 'fg-info-under', WORDS = 'fg-info-words', HOVER = 'fg-info-hover', PEEKS = 'fg-info-peekwords';
  var LIVE = '.' + CLASS + ',.' + WORDS;   // a tap opens the panel
  var worn = {};   // card id -> does it wear the ⓘ, as last read or saved
  function canHover(){ return !!(window.matchMedia && window.matchMedia('(hover: hover)').matches); }
  var BLUE = '#1a3a5c';

  function esc(s){
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function low(s){ return String(s == null ? '' : s).replace(/ⓘ/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  // The INFO header is named like a footnote: "* To Be" (Larry, Dec 11 2026). Older names ("INFO", "To Be INFO") are still found.
  function isInfoName(s){ return s === 'info' || /(^| )info$/.test(s) || /^\* /.test(s); }
  function wordsOf(r){ return String((r && (r.text_content || r.idea_text)) || '').trim(); }
  // One line of the popup. A header under an explanation reads "Name — its words" (Dec 12 2026: "Who are we?" lists people).
  function lineOf(r){
    var words = wordsOf(r), name = String((r && r.subject) || '').trim();
    if(!r || r.content_type !== 'header' || !name || low(name) === low(words)) return words || name;
    return words ? name + ' \u2014 ' + words : name;
  }

  // pointer-events:auto -- the flag rows on a card front (the TOPIC box especially) ignore taps so the card underneath gets them; the ⓘ is a button and must take its own.
  // THE ⓘ drawing: a ring with an i. With a cardId it is a live mark (class + data the tap reads).
  // LOOK (Larry, Dec 13 2026: the author chooses): 'under' draws no ⓘ; the card's own title words are underlined and tapped instead (underline() below).
  function markHTML(px, cardId, title, look){
    var h = px || 14;
    var data = '" data-info-id="' + esc(cardId) + '" data-info-title="' + esc(title || '') + '" style="';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + h + '" height="' + h + '" style="display:inline-block;vertical-align:middle" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="10.5" fill="#EAF2FA" stroke="' + BLUE + '" stroke-width="2"/>'
      + '<circle cx="12" cy="7.2" r="1.7" fill="' + BLUE + '"/>'
      + '<rect x="10.6" y="10.4" width="2.8" height="8" rx="1.2" fill="' + BLUE + '"/>'
      + '</svg>';
    if(!cardId) return svg;
    return '<span class="' + CLASS + (look === 'under' ? ' ' + UNDER : (look === 'hover' ? ' ' + HOVER : '')) + data + 'display:inline-flex;align-items:center;cursor:pointer;pointer-events:auto">' + svg + '</span>';
  }

  function hasWord(card, w){
    var FB = window.FGFeatureBreakers;
    return FB ? FB.hasWord(card, w) : (',' + String((card && card.features) || '') + ',').indexOf(',' + w + ',') >= 0;
  }
  function lookOf(card){ return hasWord(card, 'on-info-under') ? 'under' : (hasWord(card, 'on-info-hover') ? 'hover' : 'mark'); }
  function flagsOf(card){
    var f = card && card.flag_counts;
    if(typeof f === 'string'){ try{ f = JSON.parse(f); }catch(e){ f = null; } }
    return (f && typeof f === 'object') ? f : {};
  }

  // ---- underlined words, or hover only ---------------------------------------------------------------------------------------------------------
  // Finds the title words nearest the hidden ⓘ, whichever board drew the card. Words not found (hidden on this face) = the ⓘ stays, so it is never lost.
  function plain(s){ return low(s).replace(/[:?]+$/, '').trim(); }
  function titleNode(mark){
    var want = plain(mark.getAttribute('data-info-title'));
    if(!want) return null;
    for(var box = mark.parentNode, up = 0; box && box !== document.body && up < 6; box = box.parentNode, up++){
      var all = box.querySelectorAll('*'), hit = null;
      for(var i = 0; i < all.length; i++){ if(!mark.contains(all[i]) && plain(all[i].textContent) === want) hit = all[i]; }   // the deepest match is last
      if(hit) return hit;
      if(box.hasAttribute && box.hasAttribute('data-idea-id')) break;   // never past this card
    }
    return null;
  }
  function underline(){
    // Hover only needs a screen that can hover; a phone keeps the ⓘ so the description is never out of reach.
    var marks = document.querySelectorAll('.' + UNDER + (canHover() ? ',.' + HOVER : ''));
    for(var i = 0; i < marks.length; i++){
      var m = marks[i], t = m.__fgWords;
      if(t && t.isConnected) continue;
      t = titleNode(m);
      if(!t) continue;
      t.classList.add(m.classList.contains(HOVER) ? PEEKS : WORDS);
      t.setAttribute('data-info-id', m.getAttribute('data-info-id'));
      t.setAttribute('data-info-title', m.getAttribute('data-info-title'));
      m.__fgWords = t; m.style.display = 'none';
    }
  }
  function watch(){
    var st = document.createElement('style');
    // A board's card faces pass the pointer through their words to the card, so both looks have to take it back or nothing happens on them.
    st.textContent = '.' + WORDS + ',.' + PEEKS + '{pointer-events:auto !important}'
      + '.' + WORDS + '{text-decoration:underline !important;text-underline-offset:2px;cursor:pointer}';
    document.head.appendChild(st);
    var waiting = false;
    new MutationObserver(function(){
      if(waiting) return;
      waiting = true;
      setTimeout(function(){ waiting = false; underline(); }, 60);
    }).observe(document.body, { childList: true, subtree: true });
    underline();
  }

  // ---- hover: a peek on computers (a phone has no hover, so a tap is always the way in) ------------------------------------------
  var bubble = null, timer = null, over = null;
  function unpeek(){ clearTimeout(timer); over = null; if(bubble){ bubble.remove(); bubble = null; } }
  function peek(el){
    if(el === over) return;
    unpeek(); over = el;
    timer = setTimeout(async function(){
      var r;
      try{ r = await read(el.getAttribute('data-info-id')); }catch(e){ return; }
      if(over !== el || !el.isConnected || r.error || !r.lines.length) return;
      var words = r.lines.join(' ');
      if(words.length > 300) words = words.slice(0, 300).replace(/\s+\S*$/, '') + '…';
      bubble = document.createElement('div');
      bubble.setAttribute('data-fg-info-peek', '1');
      bubble.style.cssText = 'position:fixed;z-index:100003;max-width:240px;box-sizing:border-box;padding:6px 9px;border:1.5px solid ' + BLUE + ';border-radius:8px;background:#fffdf7;color:#3B2510;font:12px/1.35 Georgia,serif;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none';
      bubble.textContent = words;
      document.body.appendChild(bubble);
      var a = el.getBoundingClientRect(), b = bubble.getBoundingClientRect();
      bubble.style.left = Math.max(8, Math.min(a.left, window.innerWidth - b.width - 8)) + 'px';
      bubble.style.top = (a.bottom + 6 + b.height > window.innerHeight ? a.top - b.height - 6 : a.bottom + 6) + 'px';
    }, 450);
  }
  if(canHover()){
    document.addEventListener('mouseover', function(e){
      var el = e.target && e.target.closest ? e.target.closest(LIVE + ',.' + PEEKS) : null;
      if(el) peek(el); else unpeek();
    });
    document.addEventListener('pointerdown', unpeek, true);
  }

  // The card's INFO header: the one it remembers (info_id, its home in the Library), else one placed under the card. A header in Trash does not count.
  // A linked copy (home_id) with none of its own shows its original's (Dec 13 2026: the "To Be" under CREATIVE SPARKS said it had none).
  async function findInfo(sb, cardId, seen){
    var card = await sb.from('ideas').select('info_id,home_id').eq('id', cardId).maybeSingle();
    if(card.error) throw card.error;
    if(!card.data) return null;
    if(card.data.info_id){
      var h = await sb.from('ideas').select(COLS).eq('id', card.data.info_id).maybeSingle();
      if(h.error) throw h.error;
      if(h.data && !(await inTrash(sb, h.data))) return h.data;
    }
    var kids = await sb.from('ideas').select(COLS).eq('cluster_id', cardId).order('sort_order', { ascending: true });
    if(kids.error) throw kids.error;
    var under = (kids.data || []).filter(function(r){ return isInfoName(low(r.subject || r.idea_text)); })[0];
    if(!under){
      var from = card.data.home_id;
      seen = seen || {}; seen[cardId] = true;
      return from && !seen[from] ? findInfo(sb, from, seen) : null;
    }
    if(!under.home_id) return under;
    var home = await sb.from('ideas').select(COLS).eq('id', under.home_id).single();
    if(home.error) throw home.error;
    return home.data;
  }
  async function inTrash(sb, header){
    if(!header.cluster_id) return false;
    var p = await sb.from('ideas').select('subject,text_content').eq('id', header.cluster_id).maybeSingle();
    return !!(p.data && low(p.data.subject || p.data.text_content) === 'trash');
  }

  // ---- reading the words -------------------------------------------------------------------------------------------------------
  async function read(cardId){
    var sb = window.T2T && window.T2T.sb;
    if(!sb) return { error: 'Not connected.' };
    var info;
    try{ info = await findInfo(sb, cardId); }catch(e){ return { error: 'Could not read this explanation.' }; }
    if(!info) return { lines: [] };
    var cards = await sb.from('ideas').select(COLS).eq('cluster_id', info.id).order('sort_order', { ascending: true });
    if(cards.error) return { error: 'Could not read this explanation.' };
    var lines = (cards.data || []).filter(function(r){ return low(r.subject || r.text_content) !== 'parking lot'; }).map(lineOf).filter(Boolean);
    if(!lines.length){ var own = wordsOf(info); if(own && low(own) !== low(info.subject)) lines = [own]; }
    return { lines: lines };
  }

  // ---- the panel ---------------------------------------------------------------------------------------------------------------
  // Dec 13 2026, Larry: the INFO panel belongs in the OPTION workspace, the same size and shape as every other FEATURE panel. So it IS one: the Gear's
  // panel (controls/gear-hub.js), with its ID BAND, ✕, Escape, click-outside and drag. From a card front, where no workspace is open, it keeps that size.
  function panel(title, fill){
    if(!window.FGGearHub) return null;
    var card=window.FGGearHub.showPopup(1, 'Info', title || '', function(body){ fill(body); }, null);
    if(!card.classList.contains('fg-gh-std')){
      var scale=parseFloat(getComputedStyle(card).getPropertyValue('--fg-text-scale'))||1;
      card.classList.add('fg-gh-std'); card.style.width='272px'; card.style.height=(156*scale)+'px';
      var w=card.parentNode, r=w.getBoundingClientRect();
      w.style.left=Math.max(8, (window.innerWidth-r.width)/2)+'px'; w.style.top=Math.max(8, (window.innerHeight-r.height)/3)+'px';
    }
    card.parentNode.style.zIndex=100002;   // over a card back and the story screens
    return card;
  }
  function close(){ if(window.FGGearHub) FGGearHub.closeLevel(1); }
  function para(words){ var p=document.createElement('p'); p.style.cssText='margin:0 0 8px;font-size:calc(12px * var(--fg-text-scale,1));line-height:1.4'; p.textContent=words; return p; }
  async function open(cardId, title){
    var body, wait=para('Reading…');
    if(!panel(title, function(b){ body=b; b.appendChild(wait); })) return;
    var r;
    try{ r = await read(cardId); }catch(e){ r = { error: 'Could not read this explanation.' }; }
    if(!body.isConnected) return;   // closed while reading
    wait.remove();
    var lines = r.error ? [r.error] : r.lines;
    if(!lines.length) lines=['Nothing is written here yet. Check Info in this card’s OPTIONS to write the explanation.'];
    lines.forEach(function(l){ body.appendChild(para(l)); });
  }

  // A tap on a live ⓘ mark opens its popup. Registered on the window in the capture phase so it runs before the tap-to-hide-flags
  // code and before the card opens: this tap does only this.
  window.addEventListener('click', function(e){
    var m = e.target && e.target.closest ? e.target.closest(LIVE) : null;
    if(!m) return;
    e.preventDefault(); e.stopPropagation(); unpeek();
    open(m.getAttribute('data-info-id'), m.getAttribute('data-info-title'));
  }, true);

  // ---- the feature: on or off, and this card's own ⓘ -------------------------------------------------------------------------
  // The saved words say whether Info is on for the card (Settings > Features, set from the top card down). A card row carries them as .features.
  function isOn(card){
    var CO = window.FGCardOptions;
    if(!CO || !card) return true;
    if(card.features !== undefined) return CO.isOnWords(card.features, 'info', 'idea');
    return card.id ? CO.isOn(card.id, 'info') : true;
  }
  function sbClient(){ return (window.T2T && window.T2T.sb) || null; }
  // After the ⓘ is added or taken away: the open boards keep their own copies of the row, so they are told, then drawn again.
  function refreshFaces(id, row){
    try{ if(typeof _sboardPatchRow === 'function') _sboardPatchRow(id, { flag_counts: row.flag_counts }); }catch(e){}
    try{ if(typeof _bbFindCardAnywhere === 'function'){ var c = _bbFindCardAnywhere(id); if(c) c.flag_counts = row.flag_counts; } }catch(e){}
    try{ if(typeof renderBoard === 'function' && document.querySelector('.bb-card')) renderBoard(); }catch(e){}
    try{ if(typeof renderSeaBoard === 'function') renderSeaBoard(true); }catch(e){}
    document.dispatchEvent(new CustomEvent('fg-info-changed', { detail: { id: id } }));
  }
  // The card's INFO header, made blank when there is none: in the Library's INFO LIST, with the card remembering it. The INFO header carries its topic
  // ("* To Be") so the list reads plainly (Larry, Dec 11 2026). A member who does not own the INFO LIST gets it under their own card.
  var INFO_LIST_ID = '76633f30-db04-4ed8-9b7b-3bb4588faaee';
  async function ensureInfoHeader(sb, row){
    var found = await findInfo(sb, row.id);
    if(found) return found;
    var topic = String(row.subject || row.text_content || '').replace(/ⓘ/g, ' ').replace(/\s+/g, ' ').trim();
    if(topic.length > 60) topic = topic.slice(0, 60).replace(/\s+\S*$/, '');
    topic = topic.replace(/[:?]+$/, '').trim();
    var name = topic && low(topic) !== 'info' ? '* ' + topic : 'INFO';
    var list = await sb.from('ideas').select('id,user_id,project_id,topic_scope_id,storyboard_kind').eq('id', INFO_LIST_ID).maybeSingle();
    var mine = !!(list.data && list.data.user_id === row.user_id);
    var home = mine ? list.data : row;
    var parent = mine ? INFO_LIST_ID : row.id;
    var all = await sb.from('ideas').select('sort_order').eq('cluster_id', parent);
    if(all.error) throw all.error;
    var next = (all.data || []).reduce(function(m, r){ return Math.max(m, r.sort_order || 0); }, 0) + 1;
    var ins = await sb.from('ideas').insert({
      user_id: row.user_id, project_id: home.project_id, topic_scope_id: home.topic_scope_id, storyboard_kind: home.storyboard_kind,
      content_type: 'header', subject: name, idea_text: name, cluster_id: parent, sort_order: next, features: row.features || null
    }).select().single();
    if(ins.error) throw ins.error;
    var kept = await sb.from('ideas').update({ info_id: ins.data.id }).eq('id', row.id);
    if(kept.error) throw kept.error;
    // A card whose INFO header sits under it holds cards, so it is a header from then on.
    if(!mine) await makeHeader(sb, row);
    return ins.data;
  }
  // The subbers under an INFO header that hold words, top to bottom. These are what activates the ⓘ (Larry, Dec 11 2026: "activate IF INFO header has subbers").
  async function subbersUnder(sb, info){
    var cards = await sb.from('ideas').select(COLS).eq('cluster_id', info.id).order('sort_order', { ascending: true });
    if(cards.error) throw cards.error;
    return (cards.data || []).map(wordsOf).filter(Boolean);
  }
  async function readRow(sb, id){
    var r = await sb.from('ideas').select('id,flag_counts,user_id,project_id,topic_scope_id,storyboard_kind,features,content_type,subject,text_content').eq('id', id).single();
    if(r.error) throw r.error;
    return r.data;
  }
  // Does this card wear the ⓘ right now? (Read fresh, so a card back never shows a stale box.)
  async function hasFlag(cardId){
    var sb = sbClient(); if(!sb || !window.T2TFlagCounts || !cardId) return false;
    var r = await sb.from('ideas').select('id,flag_counts').eq('id', cardId).single();
    worn[cardId] = !!(r && r.data && T2TFlagCounts.count(r.data, 'info') > 0);
    return worn[cardId];
  }
  // A subber that is given an INFO header is a header from then on (a card that holds cards is a header by definition): the same promotion dragging a card
  // onto another card does (_sboardStackIntoHeader). Task cards are left as they are.
  async function makeHeader(sb, row){
    if(['text','image','link'].indexOf(row.content_type) < 0) return;
    var patch = { content_type: 'header' };
    if(!String(row.text_content || '').trim() && String(row.subject || '').trim()) patch.text_content = String(row.subject).trim();
    var r = await sb.from('ideas').update(patch).eq('id', row.id).select();
    if(r.error) throw r.error;
    try{ if(typeof _sboardPatchRow === 'function') _sboardPatchRow(row.id, patch); }catch(e){}
  }
  // ACTIVATE THIS CARD (Larry, Dec 11 2026): the card's own Info ⓘ check in its OPTIONS. An ⓘ cannot be on a card whose INFO header is blank
  // ("so an attempt to check it should offer a link to the INFO header and explain that this must be filled out to activate"). So:
  //   The ⓘ goes on the face only when the INFO header holds words. No header, or a blank one: it stays off and the panel offers the next step.
  // Unchecking takes the ⓘ off the face; the INFO header and its words stay.
  // Returns { active:true } or { active:false, header:<the INFO header row> }.
  async function setOnCard(cardId, on, cardTitle){
    var sb = sbClient(), FC = window.T2TFlagCounts;
    if(!sb || !FC) throw new Error('not connected');
    var row = await readRow(sb, cardId);
    if(!on){
      await FC.adjust(sb, row, 'info', -1);
      worn[cardId] = false;
      refreshFaces(cardId, row);
      return { active:false };
    }
    var header = await findInfo(sb, cardId);
    var name = cardTitle || String(row.subject || row.text_content || '').trim();
    if(!header){   // none yet: building one is offered, never done on its own (Larry, Dec 13 2026: "I could have made a mistake")
      offerBuild(row, name);
      return { active:false };
    }
    var lines = await subbersUnder(sb, header);
    if(!lines.length){   // words typed into the INFO header's own contents count too, as the popup shows them
      var own = wordsOf(header);
      if(own && low(own) !== low(header.subject)) lines = [own];
    }
    if(!lines.length){
      refreshFaces(cardId, row);
      offerWrite(header, name);
      return { active:false, header:header };
    }
    await FC.adjust(sb, row, 'info', 1);
    worn[cardId] = true;
    refreshFaces(cardId, row);
    return { active:true };
  }
  // NOTHING TO SHOW YET: the panel says why the ⓘ is not on, and offers one button. Nothing is made or opened until it is pressed; ✕ leaves all as it was.
  function offer(cardTitle, words, label, act){
    panel(cardTitle, function(body){
      body.appendChild(para(words));
      var b=document.createElement('button'); b.type='button'; b.className='fg-gh-btn'; b.textContent=label; b.style.cssText='display:block;margin:4px auto 0';
      b.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation(); b.disabled=true;
        act().catch(function(err){ console.error('Info: ', err); b.disabled=false; body.appendChild(para('Could not do that. Please try again.')); });
      });
      body.appendChild(b);
    });
  }
  function offerBuild(row, cardTitle){
    offer(cardTitle, 'This card has no explanation yet.', 'Build one', async function(){
      var header=await ensureInfoHeader(sbClient(), row);
      await openForTyping(header);
    });
  }
  function offerWrite(header, cardTitle){
    offer(cardTitle, 'Its explanation is blank. Add words, then check Info again.', 'Write it', function(){ return openForTyping(header); });
  }
  // The INFO header opens as its own floating Inside window beside the card back, where subbers are added.
  async function openForTyping(header){
    var sb = sbClient(), full = header;
    try{ var r = await sb.from('ideas').select('*').eq('id', header.id).single(); if(r && r.data) full = r.data; }catch(err){}
    // The board draws the Inside window from its own copy of the rows; a header only just made is added there.
    try{ if(typeof _sboardAllRowsById !== 'undefined' && !_sboardAllRowsById[full.id]) _sboardAllRowsById[full.id] = full; }catch(err){}
    close();
    // From a page that is not a card (Personal Information): that page steps aside, and its cards are read in so the window can draw them.
    if(window.T2TPersonnel && T2TPersonnel.close) T2TPersonnel.close();
    try{
      var kids = await sb.from('ideas').select('*').eq('cluster_id', full.id);
      if(typeof _sboardAllRowsById !== 'undefined') (kids.data || []).forEach(function(k){ if(!_sboardAllRowsById[k.id]) _sboardAllRowsById[k.id] = k; });
    }catch(err){}
    if(typeof openSbHeaderPeek === 'function') openSbHeaderPeek(full, null, { floating:true });
    else if(typeof openSbDetail === 'function') openSbDetail(full);
  }

  // The Info feature's panel (Dec 13 2026, Larry): what it is in a few words, how THIS card shows it, and its * header. The switch is the card's
  // OPTIONS check, so it is not repeated here.
  // Set on this card and every card beneath it (Dec 13 2026, Larry: change the top and all children at once); a card below can choose its own after.
  // The same writer as every other feature choice (controls/feature-breakers.js), so new cards follow their parent.
  async function saveLook(cardId, look){
    var sb = sbClient(), FB = window.FGFeatureBreakers;
    if(!FB) throw new Error('not available here');
    var changes = [];
    ['under', 'hover'].forEach(function(k){ changes.push({ key:'on-info-' + k, on:look === k }, { key:'off-info-' + k, on:look !== k }); });
    await FB.writeMany(cardId, changes);
    var row = await readRow(sb, cardId);
    if(lookOf({ features:row.features }) !== look) throw new Error('not yours to change');
    refreshFaces(cardId, row);
  }
  function chooser(cardId){
    var box = document.createElement('div');
    box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;font-size:calc(11px * var(--fg-text-scale,1));line-height:1.35';
    var what = document.createElement('span'); what.textContent = 'A brief description of a SUBJECT.';
    var note = document.createElement('span');
    var row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:6px';
    var lab = document.createElement('span'); lab.textContent = 'Show as'; row.appendChild(lab);
    var chips = [['mark', 'ⓘ', 'Show the ⓘ symbol'], ['under', 'Underline', 'Underline the card’s title words'],
                 ['hover', 'Hover', 'Nothing shows; rest the pointer on the title. A phone keeps the ⓘ']]
      .filter(function(c){ return c[0] !== 'hover' || canHover(); })   // a phone cannot hover, so it is not offered there
      .map(function(c){
      var b = window.FGPopupParts.chip(c[1], c[2] + '. Sets this card and every card beneath it.');
      b.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation(); note.textContent = '';
        // A phone shows a Hover card with its ⓘ chip lit; tapping it again leaves the saved Hover choice alone.
        if(!canHover() && c[0] === 'mark' && card && lookOf(card) === 'hover') return;
        saveLook(cardId, c[0]).then(function(){ paint(c[0]); return readRow(sbClient(), cardId).then(function(r){ card = r; }); }).catch(function(err){ console.error('Info: could not save the look', err); note.textContent = 'Could not save that.'; });
      });
      row.appendChild(b); return { look: c[0], b: b };
    });
    function paint(look){ if(look === 'hover' && !canHover()) look = 'mark'; chips.forEach(function(c){ c.b.setAttribute('aria-pressed', c.look === look ? 'true' : 'false'); }); }
    // THE * HEADER: checking the line opens it (with its subbers) beside the card; a card with none yet has it built, only on this check.
    var head = window.FGPopupParts.check('Show description');
    var words = head.row.querySelector('span'), info = null, card = null;
    head.box.disabled = true;
    head.box.addEventListener('change', async function(){
      if(!head.box.checked) return;
      head.box.disabled = true; note.textContent = '';
      try{
        var header = info || await ensureInfoHeader(sbClient(), card);
        if(window.FGCardBackFixedRows) FGCardBackFixedRows.closePopup();
        await openForTyping(header);
      }catch(err){ console.error('Info: could not open the * header', err); head.box.checked = false; head.box.disabled = false; note.textContent = 'Could not do that.'; }
    });
    box.appendChild(what); box.appendChild(row); box.appendChild(head.row); box.appendChild(note);
    if(sbClient() && cardId){
      readRow(sbClient(), cardId).then(async function(r){
        card = r; paint(lookOf(r));
        info = await findInfo(sbClient(), cardId);
        words.textContent = (info ? 'Show' : 'Build') + ' description';
        head.box.disabled = false;
      }).catch(function(err){ console.error('Info: could not read the card', err); });
    }
    return box;
  }

  // ---- a page that is not a card (Dec 13 2026, Larry: the Personal Information page gets a Gear, "Info is inside it") ----------------
  // Such a page has no card of its own, so its "* [name]" header in the INFO LIST is that card: it holds the words, the ⓘ and the look, and every member reads it.
  async function pageInfo(name){
    var sb = sbClient(); if(!sb) return null;
    var list = await sb.from('ideas').select('id,user_id,project_id,topic_scope_id,storyboard_kind').eq('id', INFO_LIST_ID).maybeSingle();
    var kids = await sb.from('ideas').select('id,subject,flag_counts,features,user_id').eq('cluster_id', INFO_LIST_ID);
    if(list.error || kids.error) throw (list.error || kids.error);
    var row = (kids.data || []).filter(function(r){ return low(r.subject) === low('* ' + name); })[0] || null;
    var u = (await sb.auth.getUser()).data.user;
    return { list: list.data, row: row, mine: !!(u && list.data && list.data.user_id === u.id), on: !!(row && flagsOf(row).info > 0) };
  }
  async function buildPageInfo(page, name){
    var sb = sbClient(), list = page.list, words = '* ' + name;
    var all = await sb.from('ideas').select('sort_order').eq('cluster_id', INFO_LIST_ID);
    if(all.error) throw all.error;
    var next = (all.data || []).reduce(function(m, r){ return Math.max(m, r.sort_order || 0); }, 0) + 1;
    var ins = await sb.from('ideas').insert({
      user_id: list.user_id, project_id: list.project_id, topic_scope_id: list.topic_scope_id, storyboard_kind: list.storyboard_kind,
      content_type: 'header', subject: words, idea_text: words, cluster_id: INFO_LIST_ID, sort_order: next
    }).select().single();
    if(ins.error) throw ins.error;
    var self = await sb.from('ideas').update({ info_id: ins.data.id }).eq('id', ins.data.id);
    if(self.error) throw self.error;
    await openForTyping(ins.data);
  }
  // The page's Settings popup: Info, checked on or off, its title opening the same Info panel every card uses.
  async function pageGear(name, title, anchor){
    if(!window.FGGearHub) return;
    function onTop(card, z){ card.parentNode.style.zIndex = z; return card; }
    var page = await pageInfo(name);
    if(!page) return;
    function build(){ offer(title, 'This page has no explanation yet.', 'Build one', function(){ return buildPageInfo(page, name); }); }
    onTop(FGGearHub.showPopup(1, 'Settings', title, function(body){
      var line = document.createElement('div'); line.className = 'fg-gh-row';
      var box = document.createElement('input'); box.type = 'checkbox'; box.checked = page.on; box.setAttribute('aria-label', 'Info on');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fg-gh-btn'; b.textContent = 'Info';
      box.addEventListener('change', async function(){
        if(!page.row){ box.checked = false; build(); return; }
        box.disabled = true;
        try{ var done = await setOnCard(page.row.id, box.checked, title); box.checked = done.active; }
        catch(err){ console.error('Info: could not save', err); box.checked = !box.checked; }
        box.disabled = false;
      });
      b.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        if(!page.row){ build(); return; }
        onTop(FGGearHub.showPopup(2, 'Settings', 'Info', function(inner){ inner.appendChild(chooser(page.row.id)); }, b), 100003);
      });
      line.appendChild(box); line.appendChild(b); body.appendChild(line);
    }, anchor), 100002);
  }

  window.T2TInfoFlag = { pageInfo: pageInfo, pageGear: pageGear, markHTML: markHTML, open: open, isOn: isOn, chooser: chooser, lookOf: lookOf, isWorn: function(id){ return !!worn[id]; }, setOnCard: setOnCard, hasFlag: hasFlag };
  if(document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
})();
