// story-content.js -- Dec 28 2026 (Larry: "PRESENTATION is the flow board, built automatically from CONTENT in sequence and modifiable with
// images and beats. When CONTENT changes, PRESENTATION updates the words and keeps the images and beats.")
// Reads a story's CONTENT (its headers left to right, their cards top to bottom) and folds it into the screens: one screen per header, six
// screen's height allows (a long sentence gets more room). Screens and pictures the traveler added are never removed, and a line taken off a screen stays off (doc.seen).
(function(){
  var SCREEN = 'story-screen:';                       // ideas.page_context of a screen's own notes header
  var TOP = 250, BOTTOM = 880, SPACE = 14;            // the room a screen's lines have
  var NOT_CONTENT = { audience:['AUDIENCE'], intent:['CREATIVE INTENT','SIZZLE','THE ASK'], media:['MEDIA','OCCASION','TELLER','PRESENTATION','FOLLOW UP','FOLLOW-UP'] };

  function name(h){ return String((window.IDBand && IDBand.rowName(h)) || h.subject || h.text_content || '').trim(); }
  function words(c){ return String(c.subject || c.text_content || c.idea_text || '').trim(); }
  // Which tab a top header of a story belongs under.
  function tabOf(h){
    var mark = String(h.page_context || '');
    if (mark.indexOf('story-tab:') === 0) return mark.slice(10);
    var n = name(h).toUpperCase().replace(/[:?\s]+$/, '');
    for (var k in NOT_CONTENT) if (NOT_CONTENT[k].indexOf(n) >= 0) return k;
    return 'content';
  }
  function order(list, parentId){
    list.sort(function(a, b){ return (a.sort_order || 0) - (b.sort_order || 0) || String(a.created_at).localeCompare(String(b.created_at)); });
    if (window.T2TCardOrder && T2TCardOrder.sorts(parentId, 'subbers')) list.sort(function(a, b){ return words(a).localeCompare(words(b), undefined, { numeric: true }); });
    return list;
  }

  // [{id, title, cards:[row]}] in telling order.
  async function sections(storyId){
    var client = window.T2T && window.T2T.sb, out = [];
    var cols = 'id,cluster_id,content_type,subject,text_content,idea_text,sort_order,created_at,image_url,is_note,page_context,home_id';
    async function kids(id){
      var res = await client.from('ideas').select(cols).eq('cluster_id', id);
      if (res.error) throw res.error;
      return res.data || [];
    }
    async function walk(header, depth){
      var rows = await kids(header.id);
      var cards = order(rows.filter(function(r){ return r.content_type !== 'header' && !r.is_note && (words(r) || r.image_url); }), header.id);
      out.push({ id: header.id, title: name(header), cards: cards });
      var subs = order(rows.filter(function(r){ return r.content_type === 'header'; }), header.id);
      if (depth < 4) for (var i = 0; i < subs.length; i++) await walk(subs[i], depth + 1);
    }
    var tops = (await kids(storyId)).filter(function(h){
      return h.content_type === 'header' && name(h).toUpperCase() !== 'PARKING LOT'
        && String(h.page_context || '').indexOf(SCREEN) !== 0 && tabOf(h) === 'content';
    });
    order(tops, storyId);
    for (var i = 0; i < tops.length; i++) await walk(tops[i], 0);
    return out;
  }

  // How tall a sentence stands at the lines' size (about 62 letters to a line).
  function tall(text){ return Math.max(1, Math.ceil(String(text).length / 62)) * 44 + 24; }

  function lines(page){ return page.els.filter(function(e){ return e.auto && e.type === 'text' && !e.head; }); }

  function fold(doc, list){
    var L = window.FGStoryLayout;
    var seen = {}; (doc.seen || []).forEach(function(id){ seen[id] = true; });
    var live = {}, where = {};
    list.forEach(function(s){ live[s.id] = true; s.cards.forEach(function(c){ where[c.id] = s.id; }); });

    // Screens arranged by hand before today: learn which header each one tells.
    doc.pages.forEach(function(p){
      if (p.from || doc.seen) return;
      var ids = p.els.map(function(e){ return e.cardId; }).filter(Boolean);
      var head = ids.filter(function(id){ return live[id]; })[0], card = ids.filter(function(id){ return where[id]; })[0];
      var from = head || (card && where[card]);
      if (!from) return;
      p.from = from;
      p.els.forEach(function(e){
        if (!e.cardId) return;
        if (e.cardId === from) { e.auto = true; e.head = true; seen[from] = true; }
        else if (where[e.cardId] === from) { e.auto = true; seen[e.cardId] = true; }
      });
    });

    // Take off what has left CONTENT.
    doc.pages.forEach(function(p){
      if (!p.from) return;
      p.els = p.els.filter(function(e){
        if (!e.auto) return true;
        var stays = e.head ? live[p.from] : where[e.cardId] === p.from;
        if (!stays) delete seen[e.cardId];
        return stays;
      });
      if (!live[p.from]) delete p.from;
    });
    doc.pages = doc.pages.filter(function(p){ return p.from || p.els.length || !p.auto; });

    // Screens added by hand stay after the header they followed.
    var after = {}, lead = [], mine = {}, last = null;
    doc.pages.forEach(function(p){
      if (p.from) { (mine[p.from] = mine[p.from] || []).push(p); last = p.from; }
      else if (last) (after[last] = after[last] || []).push(p);
      else lead.push(p);
    });

    var pages = lead.slice();
    list.forEach(function(s){
      var held = mine[s.id] || [];
      function fresh(){
        var p = L.blankPage(); p.from = s.id; p.auto = true;
        var title = L.textEl(s.title, { x: 100, y: 60, w: 1400, h: 160, size: 64, bold: true, cardId: s.id });
        title.auto = true; title.head = true; p.els.push(title);
        held.push(p); return p;
      }
      if (!held.length && !seen[s.id]) { fresh(); seen[s.id] = true; }
      s.cards.forEach(function(c){
        if (seen[c.id]) return;
        var h = words(c) ? tall(words(c)) : 450;
        function next(p){ return p.els.reduce(function(m, e){ return e.auto && !e.head ? Math.max(m, e.y + e.h + SPACE) : m; }, TOP); }
        var page = held[held.length - 1];
        if (!page || (next(page) > TOP && next(page) + h > BOTTOM)) page = fresh();
        var y = next(page);
        var e;
        if (words(c)) e = L.textEl(words(c), { x: 200, y: y, w: 1200, h: h, size: 34, color: '#4a4236', cardId: c.id });
        else e = { id: L.uid(), type: 'image', src: c.image_url, fit: 'contain', radius: 0, x: 500, y: y, w: 600, h: h, cardId: c.id };
        e.auto = true; e.slot = e.y;
        page.els.push(e); seen[c.id] = true;
      });
      // Lines nobody has moved follow the order of the cards.
      held.forEach(function(p){
        var at = lines(p).filter(function(e){ return e.y === e.slot; });
        if (at.length !== lines(p).length || at.length < 2) return;
        var start = at.reduce(function(m, e){ return Math.min(m, e.y); }, BOTTOM);
        var rank = {}; s.cards.forEach(function(c, i){ rank[c.id] = i; });
        at.sort(function(a, b){ return rank[a.cardId] - rank[b.cardId]; }).forEach(function(e){ e.y = e.slot = start; start += e.h + SPACE; });
      });
      pages = pages.concat(held, after[s.id] || []);
    });
    // Anything that followed a header which is gone.
    Object.keys(after).forEach(function(id){ if (!live[id]) pages = pages.concat(after[id]); });
    doc.pages = pages.length ? pages : [L.blankPage()];
    doc.seen = Object.keys(seen);
    return doc;
  }

  async function merge(doc, story){
    var list = await sections(story.id);
    if (!list.length && !doc.seen) return doc;
    return fold(doc, list);
  }

  window.FGStoryContent = { tabOf: tabOf, merge: merge, fold: fold };
})();
