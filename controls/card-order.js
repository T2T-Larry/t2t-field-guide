/* card-order.js -- THE A-Z FEATURE (story: MASTER Blue Sky > FEATURES LIST > A-Z).
   Dec 8 2026 (Larry): "A-Z is a separate FEATURE and can be in combination with Order." (From Dec 2 to Dec 7 it was a style inside Order.)
   Oct 17 2026: "A-Z is display only. CUSTOM order is not altered." "Parking Lot header is not affected by a toggle."

   THE RULE
   - Each card holds two choices, each On, Off or not chosen: HEADERS (the cards directly under it) and SUBBERS (one level under those). They apply
     to the board shown when that card is the TOPIC. A choice not made follows the nearest card above that made it. Nobody chose = Off.
   - A header shown as a COLUMN on the board above it holds its cards right there, so its own HEADERS choice orders that column (column()).
   - It works only while A-Z is switched on for the card; saved choices are kept while it is off. A card saved while A-Z lived inside Order
     (on-order, no A-Z word of its own) keeps working.
   - A-Z never writes sort_order. Moving a card by hand inside an alphabetized group turns A-Z off for it and keeps what was on screen (yieldTo()).

   Memory: public.card_order_prefs, one row per (traveler, card); localStorage is the instant cache. load() pulls the table once the session is
   ready and fires 't2t-card-order-synced' when anything changed.

   window.T2TCardOrder  own(cardId, which)  effective(cardId, which)  sorts(cardId, which)  column(headerId, topicId, loose)  set(cardId, which, on)
     reset(cardId)  yieldTo(cardId, which)  load()  nameOf(row)  compare(a, b)  sorted(rows)
     chooser(cardId) -> the A-Z popup's checks      which = 'headers' | 'subbers' */
(function(){
  'use strict';

  var KEY = 't2t_cardorder_';
  var TABLE = 'card_order_prefs';
  var WHICH = ['headers', 'subbers'];
  var _dirty = {};               // cards changed in THIS browser; load() never overrides these

  // ---- memory (cache here, truth in public.card_order_prefs) ----
  // The cache holds two characters, headers then subbers: '1' on, '0' off, '-' not chosen. (A single '1' is the older one-switch save: headers on.)
  function read(cardId){
    var v = null;
    try{ v = cardId ? localStorage.getItem(KEY + cardId) : null; }catch(e){}
    function one(ch){ return ch === '1' ? true : (ch === '0' ? false : null); }
    return v ? { headers: one(v.charAt(0)), subbers: one(v.charAt(1)) } : { headers: null, subbers: null };
  }
  function pack(c){ return WHICH.map(function(w){ return c[w] === true ? '1' : (c[w] === false ? '0' : '-'); }).join(''); }
  function cacheSet(cardId, c){
    try{
      if(c.headers === null && c.subbers === null) localStorage.removeItem(KEY + cardId);
      else localStorage.setItem(KEY + cardId, pack(c));
    }catch(e){}
  }
  function client(){ return (window.T2T && window.T2T.sb) ? window.T2T.sb : null; }
  function currentUserId(sb){
    return sb.auth.getSession().then(function(r){
      return (r && r.data && r.data.session && r.data.session.user) ? r.data.session.user.id : null;
    });
  }

  function save(cardId, c){
    cardId = String(cardId);
    cacheSet(cardId, c); _dirty[cardId] = true;
    var sb = client();
    if(!sb) return;   // not signed in yet: the cache holds it
    currentUserId(sb).then(function(uid){
      if(!uid) return;
      var q = (c.headers === null && c.subbers === null)
        ? sb.from(TABLE).delete().eq('user_id', uid).eq('card_id', cardId)
        : sb.from(TABLE).upsert({user_id: uid, card_id: cardId, headers_on: c.headers, subbers_on: c.subbers,
            alpha_on: !!(c.headers || c.subbers), updated_at: new Date().toISOString()});
      return q.then(function(res){ if(res && res.error) console.warn('A-Z choice not saved:', res.error.message); });
    }).catch(function(e){ console.warn('A-Z choice not saved:', e && e.message); });
  }
  function set(cardId, which, on){
    if(!cardId || WHICH.indexOf(which) < 0) return;
    var c = read(cardId); c[which] = !!on; save(cardId, c);
  }
  function reset(cardId){ if(cardId) save(cardId, {headers: null, subbers: null}); }

  var _loaded = false, _loading = false;
  // Pull this traveler's saved choices into the cache. Safe to call repeatedly; only the
  // first successful pass does anything. The table is the truth, except for cards this
  // browser changed a moment ago whose write may still be on its way.
  function load(){
    if(_loaded || _loading) return;
    var sb = client();
    if(!sb) return;
    _loading = true;
    currentUserId(sb).then(function(uid){
      if(!uid){ _loading = false; return; }
      return sb.from(TABLE).select('card_id,headers_on,subbers_on').eq('user_id', uid).limit(5000).then(function(res){
        if(!res || res.error){ _loading = false; return; }
        var remote = {};
        (res.data || []).forEach(function(r){ remote[String(r.card_id)] = { headers: r.headers_on, subbers: r.subbers_on }; });
        var changed = false;
        try{
          var local = [];
          for(var i = 0; i < localStorage.length; i++){
            var k = localStorage.key(i);
            if(k && k.indexOf(KEY) === 0) local.push(k.slice(KEY.length));
          }
          local.forEach(function(id){
            if(!remote[id] && !_dirty[id]){ localStorage.removeItem(KEY + id); changed = true; }
          });
        }catch(e){}
        Object.keys(remote).forEach(function(id){
          if(!_dirty[id] && pack(read(id)) !== pack(remote[id])){ cacheSet(id, remote[id]); changed = true; }
        });
        _loaded = true; _loading = false;
        if(changed){
          try{ window.dispatchEvent(new CustomEvent('t2t-card-order-synced')); }catch(e){}
        }
      });
    }).catch(function(){ _loading = false; });
  }

  // The session is not ready the instant this file loads, so try until it is
  // (about 30 seconds at most), then stop.
  (function poll(n){
    load();
    if(!_loaded && n < 60) setTimeout(function(){ poll(n + 1); }, 500);
  })(0);

  // ---- inheritance ----
  function rows(){ try{ return window._sboardAllRowsById || (typeof _sboardAllRowsById!=='undefined' ? _sboardAllRowsById : null); }catch(e){ return null; } }
  // A-Z has its own words (on- / off- / idle-az). With none of its own, the Order words it was saved under still count. (A Briefing Board card needs no switch.)
  function has(cardId, word){ var fb=window.FGFeatureBreakers; return !!(fb && fb.hasWord && fb.hasWord({id: cardId}, word)); }
  function switchedOff(cardId){ return has(cardId,'off-az') || has(cardId,'idle-az') || (!has(cardId,'on-az') && has(cardId,'off-order')); }
  function switchedOn(cardId){
    var fb = window.FGFeatureBreakers;
    if(!fb || !fb.hasWord) return true;
    if(switchedOff(cardId)) return false;
    if(has(cardId,'on-az') || has(cardId,'on-order')) return true;
    return !!(typeof window._bbFindCardAnywhere === 'function' && window._bbFindCardAnywhere(cardId));
  }
  // A card's own choice. A checked box counts only while the feature is on there (it is kept for later); an unchecked one always counts.
  function own(cardId, which){
    if(!cardId) return null;
    var v = read(cardId)[which];
    return (v === true && !switchedOn(cardId)) ? null : v;
  }
  // Its own choice, else the nearest one above it, else Off. A card switched off stops the search.
  function effective(cardId, which){
    var all = rows(), id = cardId, guard = 0;
    while(id && guard++ < 60){
      if(switchedOff(id)) break;
      var v = own(id, which);
      if(v !== null) return { on: v, from: String(id) };
      var r = all && all[id];
      id = r ? r.cluster_id : null;
    }
    return { on: false, from: null };
  }
  function sorts(cardId, which){ return effective(cardId, which).on; }
  // Which choice orders the cards shown under one column of a board: the column header's own, else the board TOPIC's.
  function column(headerId, topicId, loose){
    if(headerId){
      if(switchedOff(headerId)) return { on: false, card: String(headerId), which: 'headers' };
      var mine = own(headerId, 'headers');
      if(mine !== null) return { on: mine, card: String(headerId), which: 'headers' };
    }
    if(loose && own(topicId, 'headers') === true) return { on: true, card: String(topicId), which: 'headers' };
    // Dec 6 2026 (Larry): "when we set A-Z at one level, it defaults that way until you change it." A header nested inside other headers
    // follows the nearest card ABOVE it that made a SUBBERS choice, not only the TOPIC's. Cards between the header and the TOPIC are checked first.
    var all = rows(), id = (headerId && all && all[headerId]) ? all[headerId].cluster_id : null, guard = 0;
    while(id && String(id) !== String(topicId) && guard++ < 60){
      if(switchedOff(id)) break;
      var mid = own(id, 'subbers');
      if(mid !== null) return { on: mid, card: String(id), which: 'subbers' };
      var up = all[id];
      id = up ? up.cluster_id : null;
    }
    return { on: sorts(topicId, 'subbers'), card: String(topicId), which: 'subbers' };
  }

  // Moving a card by hand in a sorted group is choosing your own order for it ("Changing order on a card option should allow change or
  // exception from A-Z", Nov 13 2026). The one place for it: drag and the ORDER control both call here.
  function yieldTo(cardId, which){
    if(!cardId || !sorts(cardId, which)) return false;
    set(cardId, which, false);
    if(typeof _sboardShowToast === 'function') _sboardShowToast('A-Z ' + which + ' is off on this board so your order shows. Check it again in A-Z anytime.');
    return true;
  }

  // ---- ordering ----
  // The name a card shows: a card with a Subject shows that Subject as its headline, so
  // the sort uses it too (Oct 4 2026 fix: "Persuasion" was filed under W-Y). A header
  // without one is its own text; any other card is the start of its text.
  function nameOf(r){
    if(!r) return '';
    var s = String(r.subject == null ? '' : r.subject).trim();
    if(s) return s;
    if(r.content_type === 'header') return String(r.text_content == null ? '' : r.text_content);
    var t = String(r.text_content || r.idea_text || r.link_title || '').trim();
    return t.length > 60 ? t.slice(0, 60) : t;
  }
  // Lowercased, accents dropped, leading punctuation and The/A/An ignored.
  function sortKey(name){
    var s = String(name == null ? '' : name).toLowerCase();
    try{ s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); }catch(e){}
    s = s.replace(/^[^a-z0-9]+/, '');
    s = s.replace(/^(the|a|an)\s+/, '');
    return s;
  }
  function compare(a, b){
    return sortKey(nameOf(a)).localeCompare(sortKey(nameOf(b)), undefined, {numeric: true, sensitivity: 'base'});
  }
  function sorted(rows){ return (rows || []).slice().sort(compare); }

  // ---- the A-Z popup (Dec 8 2026): Headers and Subbers, each on or off, and RESET. A check shows what is in force, from here or from above. ----
  function redraw(){
    if(typeof renderSeaBoard==='function') renderSeaBoard(true);
    if(typeof renderBoard==='function' && document.querySelector('.bb-card')) renderBoard();
    if(window.FGCardBackFixedRows) FGCardBackFixedRows.sync();
    if(window.FGFeatureView) FGFeatureView.paint();
  }
  function chooser(cardId){
    var el = document.createElement('div'), busy = false, painters = [];
    el.className = 'fg-az-center'; el.style.cssText = 'display:flex;flex-direction:column;align-items:center';
    var list = FGPopupParts.list(); list.classList.add('small'); el.appendChild(list);   // Headers / Subbers: centered, smaller, regular weight (Dec 9 2026)
    function paint(){ painters.forEach(function(p){ p(); }); }
    function run(work){
      if(busy) return;
      busy = true;
      Promise.resolve().then(work).then(function(){ busy = false; paint(); redraw(); })
        .catch(function(err){ busy = false; paint(); console.error('A-Z choice not saved', err); alert('The A-Z choice was not saved: ' + ((err && err.message) || err)); });
    }
    [['headers','Headers'],['subbers','Subbers']].forEach(function(w){
      var c = FGPopupParts.check(w[1]); list.appendChild(c.row);
      c.box.addEventListener('click', function(e){
        e.preventDefault();
        var on = !sorts(cardId, w[0]);
        run(async function(){
          if(window.FGCardOptions) await FGCardOptions.use(cardId, 'az');   // a check here switches A-Z on for this card and the cards below
          set(cardId, w[0], on);
        });
      });
      painters.push(function(){ var on = sorts(cardId, w[0]); c.box.checked = on; setTimeout(function(){ c.box.checked = on; }, 0); });
    });
    var r = FGPopupParts.reset(function(){ run(function(){ reset(cardId); }); }, 'Follow the card above again');
    el.appendChild(r.row);
    painters.push(function(){ var c = read(cardId); r.paint(c.headers === null && c.subbers === null); });
    paint();
    return el;
  }

  window.T2TCardOrder = {
    chooser: chooser,
    own: own,
    effective: effective,
    sorts: sorts,
    column: column,
    set: set,
    reset: reset,
    yieldTo: yieldTo,
    load: load,
    nameOf: nameOf,
    compare: compare,
    sorted: sorted
  };
})();
