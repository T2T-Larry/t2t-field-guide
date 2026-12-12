/* ============================================================
   info-flag.js -- T2T Field Guide - shared by every board

   THE ⓘ FLAG. Larry, Dec 11 2026: "ⓘ needs to be a flag on every header ... like all flags", and "an ⓘ flag which, when added to
   [x] header, contains [x] ⓘ header contents".

   WHAT YOU SEE
     * Activate it from the card's OPTIONS line "Info ⓘ" (Gear > Features > Info ⓘ, VIEW: BACK). It is no longer in the Signal Flags pickers (Dec 11 2026, Larry:
       "remove (i) from signal flags and treat as a unique feature"). It sits with the card's other flags on the front.
     * Tap it and a popup opens with the explanation for that card. Escape, the ✕ or a click outside closes it.

   WHERE THE WORDS LIVE (one place, written once)
     The explanation is the header named INFO under the card (a header whose SUBJECT is INFO, or ends in INFO, such as "Info ⓘ INFO").
     The popup shows the cards under that INFO header top to bottom, exactly as written; where the INFO header has no cards, its own
     CONTENTS. Edit the INFO header on the board and the popup follows. A card with the flag and no INFO header says so, in plain words.

   WHERE THE FLAG IS STORED
     flag_counts.info on the card's row: 1 = on, absent = off (controls/flag-counts.js keeps it at 0 or 1).

   THE INFO FEATURE (Dec 11 2026, Larry: "Info should be a distinct feature separate from the user-custom signal flags"; "when ⓘ is off in the GEAR, like
   all features, it totally hides from cards even if already present"):
     * Gear > FEATURES lists Info ⓘ (controls/card-options-list.js). Off on a card (and the cards beneath it) = no ⓘ on its face, none in its pickers; the
       INFO headers and the flag stay in the database, so checking it again brings everything back.
     * Gear > Features > Info ⓘ makes the feature available; VIEW: BACK lists "Info ⓘ" in a card's OPTIONS (controls/card-options-list.js, actions()). That check is
       ACTIVATE THIS CARD: it makes a blank INFO header under the card when there is none and makes a subber a header; the ⓘ goes on the card only when the
       INFO header has subbers (empty: the INFO header opens beside the card back for typing and a message says why). Unchecking takes the ⓘ off; the INFO header and its words stay. The popup (chooser) only explains this.

   Public surface: window.T2TInfoFlag
       .markHTML(px, cardId, title)  the ⓘ drawing; with a cardId it is a live mark that opens the popup when tapped
       .open(cardId, title)          opens the popup for that card
       .isOn(card)                   is the Info feature on for this card? (false hides the ⓘ everywhere)
       .chooser()                    the Info popup's body (words only)
       .hasFlag(cardId)              does this card wear the ⓘ now? (the OPTIONS check reads it)
       .setOnCard(cardId, on)        activates this card: makes the INFO header; the ⓘ shows only once it has subbers
   Used by: controls/flag-face.js (card fronts), the two flag pickers and the card backs' flag pills.
   ============================================================ */
(function(){
  var COLS = 'id,cluster_id,subject,text_content,idea_text,sort_order,home_id';
  var CLASS = 'fg-info-flag';
  var BLUE = '#1a3a5c';

  function esc(s){
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function low(s){ return String(s == null ? '' : s).replace(/ⓘ/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  // The INFO header is named like a footnote: "* To Be" (Larry, Dec 11 2026). Older names ("INFO", "To Be INFO") are still found.
  function isInfoName(s){ return s === 'info' || /(^| )info$/.test(s) || /^\* /.test(s); }
  function wordsOf(r){ return String((r && (r.text_content || r.idea_text)) || '').trim(); }

  // pointer-events:auto -- the flag rows on a card front (the TOPIC box especially) ignore taps so the card underneath gets them; the ⓘ is a button and must take its own.
  // THE ⓘ drawing: a ring with an i. With a cardId it is a live mark (class + data the tap reads).
  function markHTML(px, cardId, title){
    var h = px || 14;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + h + '" height="' + h + '" style="display:inline-block;vertical-align:middle" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="10.5" fill="#EAF2FA" stroke="' + BLUE + '" stroke-width="2"/>'
      + '<circle cx="12" cy="7.2" r="1.7" fill="' + BLUE + '"/>'
      + '<rect x="10.6" y="10.4" width="2.8" height="8" rx="1.2" fill="' + BLUE + '"/>'
      + '</svg>';
    if(!cardId) return svg;
    return '<span class="' + CLASS + '" data-info-id="' + esc(cardId) + '" data-info-title="' + esc(title || '') + '" style="display:inline-flex;align-items:center;cursor:pointer;pointer-events:auto">' + svg + '</span>';
  }

  // The INFO header under a card may be a LINK: the words live once, at its home in the Library (Dec 12 2026, one home with links).
  async function atHome(sb, header){
    if(!header || !header.home_id) return header;
    var r = await sb.from('ideas').select(COLS).eq('id', header.home_id).single();
    if(r.error) throw r.error;
    return r.data;
  }

  // ---- reading the words -------------------------------------------------------------------------------------------------------
  async function read(cardId){
    var sb = window.T2T && window.T2T.sb;
    if(!sb) return { error: 'Not connected.' };
    var kids = await sb.from('ideas').select(COLS).eq('cluster_id', cardId).order('sort_order', { ascending: true });
    if(kids.error) return { error: 'Could not read this explanation.' };
    var info = (kids.data || []).filter(function(r){
      var s = low(r.subject || r.idea_text);
      return isInfoName(s);
    })[0];
    if(!info) return { lines: [] };
    try{ info = await atHome(sb, info); }catch(e){ return { error: 'Could not read this explanation.' }; }
    var cards = await sb.from('ideas').select(COLS).eq('cluster_id', info.id).order('sort_order', { ascending: true });
    if(cards.error) return { error: 'Could not read this explanation.' };
    var lines = (cards.data || []).map(wordsOf).filter(Boolean);
    if(!lines.length){ var own = wordsOf(info); if(own && low(own) !== low(info.subject)) lines = [own]; }
    return { lines: lines };
  }

  // ---- the popup ---------------------------------------------------------------------------------------------------------------
  var open_ = null;
  function close(){
    if(!open_) return;
    document.removeEventListener('keydown', open_.key, true);
    if(open_.node.parentNode) open_.node.parentNode.removeChild(open_.node);
    open_ = null;
  }
  async function open(cardId, title){
    close();
    var node = document.createElement('div');
    node.setAttribute('data-fg-info-popup', '1');
    node.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(40,28,14,.35);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
    node.innerHTML = '<div role="dialog" aria-label="Information" style="background:#fffdf7;border:1px solid ' + BLUE + ';border-radius:10px;width:min(420px,100%);max-height:80vh;display:flex;flex-direction:column;box-shadow:0 8px 28px rgba(0,0,0,.28);font-family:inherit;color:#3B2510">'
      + '<div style="display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid ' + BLUE + '">'
      +   '<span style="font-size:11px;font-weight:700;letter-spacing:.06em;color:' + BLUE + '">INFO</span>'
      +   '<span style="text-align:center;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(title || '') + '</span>'
      +   '<button type="button" data-fg-info-x title="Close" style="border:0;background:none;font-size:16px;cursor:pointer;color:' + BLUE + '">&#10005;</button>'
      + '</div>'
      + '<div data-fg-info-body style="padding:12px 14px;overflow-y:auto;font-size:13px;line-height:1.45">Reading…</div>'
      + '</div>';
    document.body.appendChild(node);
    var keyHandler = function(e){ if(e.key === 'Escape'){ e.stopPropagation(); close(); } };
    document.addEventListener('keydown', keyHandler, true);
    open_ = { node: node, key: keyHandler };
    node.addEventListener('click', function(e){ if(e.target === node || (e.target.closest && e.target.closest('[data-fg-info-x]'))) close(); });

    var body = node.querySelector('[data-fg-info-body]');
    var r;
    try{ r = await read(cardId); }catch(e){ r = { error: 'Could not read this explanation.' }; }
    if(!open_ || open_.node !== node) return;   // closed while reading
    if(r.error){ body.textContent = r.error; return; }
    if(!r.lines.length){
      body.textContent = 'Nothing is written here yet. Add a header named INFO under this card and write the explanation there.';
      return;
    }
    body.innerHTML = r.lines.map(function(l){ return '<p style="margin:0 0 8px">' + esc(l) + '</p>'; }).join('');
  }

  // A tap on a live ⓘ mark opens its popup. Registered on the window in the capture phase so it runs before the tap-to-hide-flags
  // code and before the card opens: this tap does only this.
  window.addEventListener('click', function(e){
    var m = e.target && e.target.closest ? e.target.closest('.' + CLASS) : null;
    if(!m) return;
    e.preventDefault(); e.stopPropagation();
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
  // The INFO header under the card, made blank when there is none (Larry: "Adding the INFO feature automatically builds a blank INFO header").
  async function ensureInfoHeader(sb, row){
    var kids = await sb.from('ideas').select(COLS).eq('cluster_id', row.id);
    if(kids.error) throw kids.error;
    var found = (kids.data || []).filter(function(r){ var s = low(r.subject || r.idea_text); return isInfoName(s); })[0];
    if(found) return atHome(sb, found);
    // Larry, Dec 11 2026: the INFO header carries its topic ("* To Be", "* Magic Wand") so the board never fills with identical INFO headers.
    var topic = String(row.subject || row.text_content || '').replace(/ⓘ/g, ' ').replace(/\s+/g, ' ').trim();
    if(topic.length > 60) topic = topic.slice(0, 60).replace(/\s+\S*$/, '');
    topic = topic.replace(/[:?]+$/, '').trim();
    var name = topic && low(topic) !== 'info' ? '* ' + topic : 'INFO';
    var ins = await sb.from('ideas').insert({
      user_id: row.user_id, project_id: row.project_id, topic_scope_id: row.topic_scope_id, storyboard_kind: row.storyboard_kind,
      content_type: 'header', subject: name, idea_text: name, cluster_id: row.id, sort_order: (kids.data || []).length, features: row.features || null
    }).select().single();
    if(ins.error) throw ins.error;
    await listInInfoList(sb, ins.data);
    return ins.data;
  }
  // The INFO LIST (Larry, Dec 11 2026): the Library keeps A-Z links to every INFO header, on its STORIES shelf for now. Each new INFO header gets its LINK here,
  // so the list is never typed by hand; the link points at the one home (home_id) and shows its name. A list that cannot be reached never stops the INFO being made.
  var INFO_LIST_ID = '76633f30-db04-4ed8-9b7b-3bb4588faaee';
  async function listInInfoList(sb, info){
    try{
      var have = await sb.from('ideas').select('id').eq('cluster_id', INFO_LIST_ID).eq('home_id', info.id).limit(1);
      if(have.error || (have.data && have.data.length)) return;
      var all = await sb.from('ideas').select('sort_order').eq('cluster_id', INFO_LIST_ID);
      var next = (all.data || []).reduce(function(m, r){ return Math.max(m, r.sort_order || 0); }, 0) + 1;
      await sb.from('ideas').insert({
        user_id: info.user_id, project_id: info.project_id, storyboard_kind: info.storyboard_kind, content_type: 'header',
        subject: info.subject, idea_text: info.subject, home_id: info.id, subject_italic: true, cluster_id: INFO_LIST_ID, sort_order: next
      });
    }catch(e){ /* the INFO header stands without its list entry */ }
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
    return !!(r && r.data && T2TFlagCounts.count(r.data, 'info') > 0);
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
  //   checking it makes the INFO header (blank, if there is none) and makes a subber a header; the ⓘ goes on the face only when the INFO header holds words.
  //   Blank: it stays off and the popup below says why, with a link that opens the INFO header.
  // Unchecking takes the ⓘ off the face; the INFO header and its words stay.
  // Returns { active:true } or { active:false, header:<the INFO header row> }.
  async function setOnCard(cardId, on, cardTitle){
    var sb = sbClient(), FC = window.T2TFlagCounts;
    if(!sb || !FC) throw new Error('not connected');
    var row = await readRow(sb, cardId);
    if(!on){
      await FC.adjust(sb, row, 'info', -1);
      refreshFaces(cardId, row);
      return { active:false };
    }
    var header = await ensureInfoHeader(sb, row);
    await makeHeader(sb, row);
    var lines = await subbersUnder(sb, header);
    if(!lines.length){   // words typed into the INFO header's own contents count too, as the popup shows them
      var own = wordsOf(header);
      if(own && low(own) !== low(header.subject)) lines = [own];
    }
    if(!lines.length){
      refreshFaces(cardId, row);   // the card is a header now and holds the new INFO header
      needsWords(header, cardTitle || String(row.subject || row.text_content || '').trim());
      return { active:false, header:header };
    }
    await FC.adjust(sb, row, 'info', 1);
    refreshFaces(cardId, row);
    return { active:true };
  }
  // BLANK INFO HEADER (Larry, Dec 11 2026: "an attempt to activate opens the INFO header for input and message popup says activation requires INFO to be added"):
  // the INFO header opens as its own floating Inside window beside the card back, where subbers are added, and a message says why the ⓘ is not on yet.
  async function needsWords(header, cardTitle){
    close();
    var sb = sbClient(), full = header;
    try{ var r = await sb.from('ideas').select('*').eq('id', header.id).single(); if(r && r.data) full = r.data; }catch(err){}
    // The board draws the Inside window from its own copy of the rows; the INFO header was only just made, so it is added there.
    try{ if(typeof _sboardAllRowsById !== 'undefined' && !_sboardAllRowsById[full.id]) _sboardAllRowsById[full.id] = full; }catch(err){}
    try{
      if(typeof openSbHeaderPeek === 'function') openSbHeaderPeek(full, null, { floating:true });
      else if(typeof openSbDetail === 'function') openSbDetail(full);
    }catch(err){ console.error('Info: could not open the INFO header', err); }
    var node = document.createElement('div');
    node.setAttribute('data-fg-info-popup', '1');
    node.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:100000;width:min(420px,calc(100% - 24px))';
    node.innerHTML = '<div role="alert" style="background:#fffdf7;border:1px solid ' + BLUE + ';border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.28);font-family:inherit;color:#3B2510">'
      + '<div style="display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;padding:6px 12px;border-bottom:1px solid ' + BLUE + '">'
      +   '<span style="font-size:11px;font-weight:700;letter-spacing:.06em;color:' + BLUE + '">INFO</span>'
      +   '<span style="text-align:center;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(cardTitle || '') + '</span>'
      +   '<button type="button" data-fg-info-x title="Close" style="border:0;background:none;font-size:16px;cursor:pointer;color:' + BLUE + '">&#10005;</button>'
      + '</div>'
      + '<div style="padding:10px 14px;font-size:13px;line-height:1.45">Activating the ⓘ needs words. Add subbers to this card’s INFO header (open beside), then check Info ⓘ again.</div>'
      + '</div>';
    document.body.appendChild(node);
    var keyHandler = function(e){ if(e.key === 'Escape'){ e.stopPropagation(); close(); } };
    document.addEventListener('keydown', keyHandler, true);
    open_ = { node: node, key: keyHandler };
    node.addEventListener('click', function(e){ if(e.target.closest && e.target.closest('[data-fg-info-x]')) close(); });
  }

  // The Info popup: only the words. The card's own check lives in its OPTIONS list (VIEW: BACK).
  function chooser(){
    var box = document.createElement('div');
    box.style.cssText = 'display:flex;flex-direction:column;gap:6px;font-size:calc(12px * var(--fg-text-scale,1));line-height:1.35';
    [ 'Check Info ⓘ in the Gear to list it in a card’s OPTIONS, then check it there to activate the card. Tap the ⓘ to read what the card means.',
      'The words are the subbers under the card’s INFO header, which is made for you when you check it. With no subbers the ⓘ stays off and the INFO header opens for typing. A card that holds an INFO header is a header.' ].forEach(function(t){
      var s = document.createElement('span'); s.textContent = t; box.appendChild(s);
    });
    return box;
  }

  window.T2TInfoFlag = { markHTML: markHTML, open: open, isOn: isOn, chooser: chooser, setOnCard: setOnCard, hasFlag: hasFlag };
})();
