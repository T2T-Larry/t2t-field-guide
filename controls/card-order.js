/* card-order.js -- A-Z, ONE OF THE ORDER STYLES (story: MASTER Blue Sky > FEATURES LIST > Order > Order STYLE > A-Z).
   Dec 2 2026 (Larry): "A-Z moves into ORDER". The popup is Order's (controls/order-numbers.js); this file only holds the choices and the sorting.
   Oct 17 2026: "A-Z is display only. CUSTOM order is not altered." "Parking Lot header is not affected by a toggle."

   THE RULE
   - Each card holds two choices, each On, Off or not chosen: HEADERS (the cards directly under it) and SUBBERS (one level under those). They apply
     to the board shown when that card is the TOPIC. A choice not made follows the nearest card above that made it. Nobody chose = Off.
   - A header shown as a COLUMN on the board above it holds its cards right there, so its own HEADERS choice orders that column (column()).
   - It works only while Order is switched on for the card; saved choices are kept while it is off.
   - A-Z never writes sort_order. Moving a card by hand inside an alphabetized group turns A-Z off for it and keeps what was on screen (yieldTo()).

   Memory: public.card_order_prefs, one row per (traveler, card); localStorage is the instant cache. load() pulls the table once the session is
   ready and fires 't2t-card-order-synced' when anything changed.

   window.T2TCardOrder  own(cardId, which)  effective(cardId, which)  sorts(cardId, which)  column(headerId, topicId, loose)  set(cardId, which, on)
     reset(cardId)  yieldTo(cardId, which)  load()  nameOf(row)  compare(a, b)  sorted(rows)      which = 'headers' | 'subbers' */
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
  // A-Z is a STYLE of ORDER (Dec 2 2026): it works while Order is switched on for the card. (A Briefing Board card needs no switch.)
  function has(cardId, word){ var fb=window.FGFeatureBreakers; return !!(fb && fb.hasWord && fb.hasWord({id: cardId}, word)); }
  function switchedOn(cardId){
    var fb = window.FGFeatureBreakers;
    if(!fb || !fb.hasWord) return true;
    if(has(cardId,'off-order')) return false;
    if(has(cardId,'on-order')) return true;
    return !!(typeof window._bbFindCardAnywhere === 'function' && window._bbFindCardAnywhere(cardId));
  }
  function switchedOff(cardId){ return has(cardId,'off-order'); }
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
    if(typeof _sboardShowToast === 'function') _sboardShowToast('A-Z ' + which + ' is off on this board so your order shows. Pick A-Z again in Order anytime.');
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

  window.T2TCardOrder = {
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
