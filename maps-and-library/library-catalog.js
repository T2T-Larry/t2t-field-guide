/* library-catalog.js -- the LIBRARY CARD CATALOG (Nov 29 2026).

   Larry: "Like a card catalog: Title - Author - SUBJECT = file folder look each displaying a dropdown list with search and (+) options"
   and "(+) like always allows new items to be added, in this case to the library."

   WHAT YOU SEE
   - Three file folders: TITLE, AUTHOR, SUBJECT. Click a folder and its list drops down (A-Z). Click it again to close it.
   - Each list ends with a magnifying glass (search this folder) and, for the owner, the dashed (+) (add an item).
   - AUTHOR and SUBJECT open to the items filed under that name; an item opens the Library's plain card reader.
   - (+) in any folder opens the same blank catalog card (Title, Author, SUBJECT, Where to find it, file). One item, filed in all three.
   - The reader gives the owner an "Edit catalog card" button, so older items can be given an author.

   ONE TREE, ONE CODE
   - Replaces the single A-Z catalogue that lived in library-readonly.js. Nothing is copied: the lists are read from the one tree on the spot.
   - SUBJECT is picked with the same TOPIC selector every card uses (FGCardBack.openTopicMenu); the (+) is T2TAddControl.
   - New items are ordinary cards under LIBRARY > RESOURCES. An item with no chosen SUBJECT is listed under the header it lives in.
   - Columns (database-changes/2026-11-29 library catalog.sql): ideas.library_author, ideas.library_topic_id, ideas.library_where.
   Public surface: window.T2TLibraryCatalog  .open()  .close()  .edit(row) */
(function(){
  var ID = 'sz-library-catalogue';
  var FORM_ID = 'sz-library-form';
  var COLS = 'id,user_id,topic_owner_user_id,subject,text_content,idea_text,link_title,link_url,content_type,image_url,cluster_id,sort_order,attachments,library_author,library_topic_id,library_where';
  var PAGE = 150;                       // rows drawn at a time; "Show more" draws the next batch
  var FOLDERS = [
    { key:'title', label:'Title' },
    { key:'author', label:'Author' },
    { key:'subject', label:'SUBJECT' }
  ];
  var GLASS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><line x1="15" y1="15" x2="21" y2="21"/></svg>';

  var data = null;                      // {items, resources, canAdd, me}
  var state = {};                       // per folder: {open, searching, text, shown, expanded}

  function sb(){ return window.T2T && window.T2T.sb; }
  function view(){ return window.T2TLibraryView; }
  function resetState(){ FOLDERS.forEach(function(f){ state[f.key] = { open:false, searching:false, text:'', shown:PAGE, expanded:{} }; }); }

  function el(tag, cls, text){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function clean(s){ return String(s == null ? '' : s).trim().replace(/\s+/g, ' '); }
  function headerName(r){ return clean(r && (r.subject || r.text_content)); }
  function cardName(r){
    var s = clean(r.subject);
    if (!s) s = clean(r.text_content || r.idea_text || r.link_title);
    if (!s && r.content_type === 'image') s = '(picture)';
    return s.length > 110 ? s.slice(0, 107) + '...' : s;
  }
  function byName(a, b){ return a.name.localeCompare(b.name, undefined, { sensitivity:'base', numeric:true }); }

  function injectStyle(){
    if (document.getElementById('sz-library-catalog-style')) return;
    var p = '#' + ID + ' ';
    var css = ''
      + '#' + ID + '{position:fixed;inset:0;z-index:99990;background:#efe8d6;overflow:auto;padding:0 0 60px;box-sizing:border-box;color:#3d3326}'
      + p + '.lc-bar{position:sticky;top:0;z-index:2;background:#1a3a5c;color:#fff;padding:12px 18px;display:flex;align-items:center;gap:14px}'
      + p + '.lc-ttl{flex:1;font-family:"Playfair Display",Georgia,serif;font-size:22px;font-weight:700}'
      + p + '.lc-btn{font-size:14px;background:none;border:1px solid rgba(255,255,255,.5);border-radius:6px;color:#fff;cursor:pointer;padding:4px 12px}'
      + p + '.lc-row{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start;max-width:1120px;margin:0 auto;padding:26px 18px}'
      + p + '.lc-folder{flex:1 1 280px;min-width:0}'
      + p + '.lc-tab{display:inline-block;min-width:46%;background:#d9bd7e;border:1.5px solid #a8884a;border-bottom:0;border-radius:10px 14px 0 0;padding:6px 18px 4px;font-family:"Playfair Display",Georgia,serif;font-size:20px;font-weight:700;cursor:pointer;color:#3d3326;text-align:left}'
      + p + '.lc-face{display:block;width:100%;box-sizing:border-box;background:#e6cd92;border:1.5px solid #a8884a;border-radius:0 8px 8px 8px;padding:14px 16px;margin-top:-1px;cursor:pointer;text-align:left;font:inherit;font-size:13px;color:#3d3326;box-shadow:0 3px 8px rgba(60,40,10,.18)}'
      + p + '.lc-drop{background:#fffaf0;border:1.5px solid #a8884a;border-top:0;border-radius:0 0 8px 8px;margin:0 6px;padding:6px 6px 0}'
      + p + '.lc-list{max-height:52vh;overflow:auto}'
      + p + '.lc-item{display:flex;gap:8px;align-items:baseline;width:100%;box-sizing:border-box;text-align:left;background:none;border:0;border-bottom:1px dotted rgba(61,51,38,.3);padding:6px;cursor:pointer;font:inherit;font-size:calc(14px * var(--fg-text-scale,1));color:#3d3326}'
      + p + '.lc-item:hover{background:rgba(168,136,74,.16)}'
      + p + '.lc-name{flex:1;min-width:0;overflow-wrap:break-word}'
      + p + '.lc-count{flex:none;opacity:.65;font-size:12px}'
      + p + '.lc-sub{padding-left:24px}'
      + p + '.lc-note{padding:10px 6px;font-style:italic;opacity:.7;font-size:14px}'
      + p + '.lc-search{width:100%;box-sizing:border-box;padding:7px 9px;margin-bottom:4px;border:1.5px solid #a8884a;border-radius:6px;font:inherit;font-size:14px;background:#fff;color:#1f1a12}'
      + p + '.lc-foot{display:flex;justify-content:center;gap:14px;align-items:center;padding:8px 6px;border-top:1px solid rgba(128,128,128,.3);margin-top:4px}'
      + p + '.lc-glass{min-width:54px;height:28px;display:flex;align-items:center;justify-content:center;padding:0 16px;background:rgba(128,128,128,.12);border:1.5px solid currentColor;border-radius:7px;cursor:pointer;color:#3d3326}'
      + '#' + FORM_ID + '{position:fixed;inset:0;z-index:100002;background:rgba(20,40,70,.5);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box}'
      + '#' + FORM_ID + ' form{background:#fffaf0;border:2px solid #a8884a;border-radius:8px;width:min(520px,100%);max-height:90vh;overflow:auto;padding:20px 24px;box-sizing:border-box;color:#3d3326;box-shadow:0 10px 40px rgba(0,0,0,.4)}'
      + '#' + FORM_ID + ' h2{font-family:"Playfair Display",Georgia,serif;font-size:22px;margin:0 0 12px}'
      + '#' + FORM_ID + ' label{display:block;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;font-weight:700;margin:10px 0 3px}'
      + '#' + FORM_ID + ' input[type=text],#' + FORM_ID + ' .lc-pick{width:100%;box-sizing:border-box;padding:8px 10px;border:1.5px solid #a8884a;border-radius:6px;font:inherit;font-size:15px;background:#fff;color:#1f1a12;text-align:left}'
      + '#' + FORM_ID + ' .lc-pick{cursor:pointer}'
      + '#' + FORM_ID + ' .lc-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}'
      + '#' + FORM_ID + ' .lc-actions button{padding:7px 18px;border-radius:6px;border:1.5px solid #1a3a5c;background:#fff;color:#1a3a5c;font:inherit;cursor:pointer}'
      + '#' + FORM_ID + ' .lc-actions button[type=submit]{background:#1a3a5c;color:#fff}'
      + '#' + FORM_ID + ' .lc-status{font-size:13px;color:#a3261b;min-height:18px;margin-top:8px}'
      // the shared TOPIC list opens above the catalog card
      + 'body:has(#' + FORM_ID + ') .fg-back-topic-menu,body:has(#' + FORM_ID + ') #fg-back-topic-menu{z-index:100010!important}';
    var s = document.createElement('style');
    s.id = 'sz-library-catalog-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ---- reading the one tree ------------------------------------------------ */
  async function childrenOf(client, parentIds){
    var out = [];
    for (var i = 0; i < parentIds.length; i += 80) {
      var chunk = parentIds.slice(i, i + 80);
      for (var from = 0; ; from += 1000) {
        var res = await client.from('ideas').select(COLS).in('cluster_id', chunk).order('id', { ascending:true }).range(from, from + 999);
        if (res.error) throw res.error;
        out = out.concat(res.data || []);
        if (!res.data || res.data.length < 1000) break;
      }
    }
    return out;
  }

  async function load(){
    var client = sb();
    if (!client || !view()) throw new Error('not ready');
    var auth = await client.auth.getUser();
    var me = (auth && auth.data && auth.data.user) ? auth.data.user.id : null;
    var libIds = await view().findLibraryId(client);
    var byId = {}, rows = [], level = libIds.slice(), depth = 0, resources = null;
    while (level.length && depth < 12) {
      var kids = await childrenOf(client, level), next = [];
      kids.forEach(function(r){
        if (byId[r.id]) return;
        byId[r.id] = r; rows.push(r);
        if (r.content_type === 'header') {
          next.push(r.id);
          if (depth === 0 && /^resources$/i.test(headerName(r))) resources = r;
        }
      });
      level = next; depth++;
    }
    var items = rows.filter(function(r){ return r.content_type !== 'header' && r.content_type !== 'task' && cardName(r); });

    // SUBJECT = the topic chosen on the catalog card, else the header the item lives under.
    var wanted = items.map(function(r){ return r.library_topic_id; }).filter(function(id){ return id && !byId[id]; });
    var topics = {};
    for (var i = 0; i < wanted.length; i += 80) {
      var res = await client.from('ideas').select('id,subject,text_content').in('id', wanted.slice(i, i + 80));
      if (res.error) throw res.error;
      (res.data || []).forEach(function(r){ topics[r.id] = r; });
    }
    var list = items.map(function(r){
      var t = r.library_topic_id ? (byId[r.library_topic_id] || topics[r.library_topic_id]) : null;
      var home = r.cluster_id ? byId[r.cluster_id] : null;
      return {
        row: r,
        name: cardName(r),
        author: clean(r.library_author),
        subject: headerName(t) || headerName(home) || 'LIBRARY',
        chosenSubject: headerName(t)
      };
    });
    list.sort(byName);
    var canAdd = !!(resources && me && (resources.user_id === me || resources.topic_owner_user_id === me));
    data = { items:list, resources:resources, canAdd:canAdd, me:me };
  }

  /* ---- the screen ---------------------------------------------------------- */
  function groups(key){
    var map = {}, out = [];
    data.items.forEach(function(it){
      var name = it[key];
      if (!name) return;
      var k = name.toLowerCase();
      if (!map[k]) { map[k] = { name:name, items:[] }; out.push(map[k]); }
      map[k].items.push(it);
    });
    return out.sort(byName);
  }

  function matches(name, text){
    var n = name.toLowerCase();
    return clean(text).toLowerCase().split(' ').every(function(w){ return !w || n.indexOf(w) >= 0; });
  }

  function openItem(it){
    view().showCard(it.row, {
      author: it.author,
      subject: it.subject,
      onEdit: (data.canAdd && it.row.user_id === data.me) ? function(){ view().closeCard(); openForm(it); } : null
    });
  }

  function itemButton(label, count, onClick, extraClass){
    var b = el('button', 'lc-item' + (extraClass ? ' ' + extraClass : ''));
    b.type = 'button';
    b.appendChild(el('span', 'lc-name', label));
    if (count != null) b.appendChild(el('span', 'lc-count', String(count)));
    b.addEventListener('click', onClick);
    return b;
  }

  function fillList(key, list){
    var st = state[key];
    list.innerHTML = '';
    var all = key === 'title' ? data.items : groups(key);
    var found = st.text ? all.filter(function(x){ return matches(x.name, st.text); }) : all;
    if (!found.length) {
      list.appendChild(el('div', 'lc-note', st.text ? 'No match.' : (key === 'author' ? 'No authors recorded yet.' : 'Nothing here yet.')));
      return;
    }
    found.slice(0, st.shown).forEach(function(x){
      if (key === 'title') { list.appendChild(itemButton(x.name, null, function(){ openItem(x); })); return; }
      var k = x.name.toLowerCase();
      list.appendChild(itemButton((st.expanded[k] ? '▾ ' : '▸ ') + x.name, x.items.length, function(){
        st.expanded[k] = !st.expanded[k];
        var top = list.scrollTop;
        fillList(key, list);
        list.scrollTop = top;
      }));
      if (st.expanded[k]) x.items.forEach(function(it){ list.appendChild(itemButton(it.name, null, function(){ openItem(it); }, 'lc-sub')); });
    });
    if (found.length > st.shown) {
      list.appendChild(itemButton('Show more (' + (found.length - st.shown) + ' left)', null, function(){
        st.shown += PAGE;
        var top = list.scrollTop;
        fillList(key, list);
        list.scrollTop = top;
      }));
    }
  }

  function folder(def){
    var st = state[def.key];
    var box = el('div', 'lc-folder');
    box.setAttribute('data-folder', def.key);
    var tab = el('button', 'lc-tab', def.label);
    tab.type = 'button';
    var total = def.key === 'title' ? data.items.length : groups(def.key).length;
    var unit = def.key === 'title' ? (total === 1 ? 'item' : 'items') : def.key === 'author' ? (total === 1 ? 'author' : 'authors') : (total === 1 ? 'subject' : 'subjects');
    var face = el('button', 'lc-face', (st.open ? '▾ ' : '▸ ') + total + ' ' + unit);
    face.type = 'button';
    face.setAttribute('aria-expanded', st.open ? 'true' : 'false');
    function toggle(){ st.open = !st.open; if (!st.open) { st.searching = false; st.text = ''; st.shown = PAGE; } redraw(def.key); }
    tab.addEventListener('click', toggle);
    face.addEventListener('click', toggle);
    box.appendChild(tab); box.appendChild(face);
    if (!st.open) return box;

    var drop = el('div', 'lc-drop');
    var list = el('div', 'lc-list');
    if (st.searching) {
      var input = el('input', 'lc-search');
      input.type = 'text';
      input.placeholder = 'Search ' + def.label + '…';
      input.setAttribute('aria-label', 'Search ' + def.label);
      input.value = st.text;
      input.addEventListener('input', function(){ st.text = input.value; st.shown = PAGE; fillList(def.key, list); });
      input.addEventListener('keydown', function(e){
        if (e.key === 'Escape') { e.stopPropagation(); st.searching = false; st.text = ''; redraw(def.key); }
      });
      drop.appendChild(input);
      setTimeout(function(){ input.focus(); }, 0);
    }
    drop.appendChild(list);
    var foot = el('div', 'lc-foot');
    var glass = el('button', 'lc-glass');
    glass.type = 'button';
    glass.title = 'Search ' + def.label;
    glass.setAttribute('aria-label', 'Search ' + def.label);
    glass.innerHTML = GLASS;
    glass.addEventListener('click', function(){ st.searching = !st.searching; if (!st.searching) st.text = ''; redraw(def.key); });
    foot.appendChild(glass);
    drop.appendChild(foot);
    box.appendChild(drop);
    if (data.canAdd && window.T2TAddControl) {
      foot.appendChild(T2TAddControl.make({ title:'Add an item to the Library', onClick:function(){ openForm(null); }, sense:drop }));
    }
    fillList(def.key, list);
    return box;
  }

  function redraw(key){
    var ov = document.getElementById(ID);
    if (!ov || !data) return;
    if (key) {
      var old = ov.querySelector('[data-folder="' + key + '"]');
      var def = FOLDERS.filter(function(f){ return f.key === key; })[0];
      if (old && def) { old.parentNode.replaceChild(folder(def), old); return; }
    }
    var row = ov.querySelector('.lc-row');
    row.innerHTML = '';
    FOLDERS.forEach(function(f){ row.appendChild(folder(f)); });
  }

  function close(backToHub){
    [ID, FORM_ID].forEach(function(id){ var n = document.getElementById(id); if (n && n.parentNode) n.parentNode.removeChild(n); });
    document.removeEventListener('keydown', onKey, true);
    if (backToHub === true && view()) view().openHub();
  }
  function onKey(e){
    if (e.key !== 'Escape') return;
    var t = e.target;
    if (t && t.classList && t.classList.contains('lc-search')) return;      // the search box closes itself first
    if (document.getElementById('sz-library-card')) return;                 // the reader closes itself first
    e.stopPropagation();
    if (document.getElementById(FORM_ID)) closeForm(); else close(true);
  }

  async function open(){
    try {
      injectStyle();
      resetState();
      data = null;
      close(false);
      var ov = el('div'); ov.id = ID;
      var bar = el('div', 'lc-bar');
      bar.appendChild(el('div', 'lc-ttl', 'LIBRARY CARD CATALOG'));
      var back = el('button', 'lc-btn', 'Library'); back.type = 'button'; back.title = 'Back to the Library hub';
      back.addEventListener('click', function(){ close(true); });
      var home = el('button', 'lc-btn', '🏠'); home.type = 'button'; home.title = 'T2T HUB (home)'; home.setAttribute('aria-label', 'Home');
      home.addEventListener('click', function(){ close(false); if (window.T2T && window.T2T.goHome) window.T2T.goHome(); });
      bar.appendChild(back); bar.appendChild(home);
      var row = el('div', 'lc-row');
      row.appendChild(el('div', 'lc-note', 'Opening the catalog…'));
      ov.appendChild(bar); ov.appendChild(row);
      document.body.appendChild(ov);
      document.addEventListener('keydown', onKey, true);
      await load();
      redraw();
    } catch (err) {
      console.error('[library-catalog] could not open the catalog:', err);
      close(false);
      window.alert('The Library catalog had trouble opening. Please try again.');
    }
  }

  /* ---- the catalog card: add a new item, or edit an older one -------------- */
  function closeForm(){
    var f = document.getElementById(FORM_ID);
    if (f && f.parentNode) f.parentNode.removeChild(f);
    if (window.FGCardBack && FGCardBack.closeMenus) FGCardBack.closeMenus();
  }

  function asWebAddress(s){
    if (!s || /\s/.test(s)) return null;
    if (/^https?:\/\//i.test(s)) return s;
    if (/^www\./i.test(s) || /^[\w-]+(\.[\w-]+)*\.(com|org|net|edu|gov|io|co|us)(\/\S*)?$/i.test(s)) return 'https://' + s;
    return null;
  }

  function openForm(it){
    closeForm();
    var row = it ? it.row : null;
    var startTitle = it ? (it.name === '(picture)' ? '' : it.name) : '';
    var startWhere = row ? clean(row.library_where || row.link_url) : '';
    var topicId = row ? (row.library_topic_id || null) : null;
    var busy = false;

    var ov = el('div'); ov.id = FORM_ID;
    // A click outside is Cancel until something is typed, picked or attached (Nov 29 2026). With the topic list open, that click closes only the list.
    var asOpened = null, filled = function(){ return false; };
    FGPopup.over(ov, function(){ if (!busy) closeForm(); }, function(){ return filled(); });
    var form = el('form');
    form.appendChild(el('h2', null, it ? 'Edit catalog card' : 'New catalog card'));
    function field(label, value){
      form.appendChild(el('label', null, label));
      var i = el('input'); i.type = 'text'; i.value = value || ''; i.setAttribute('aria-label', label); i.autocomplete = 'off';
      form.appendChild(i);
      return i;
    }
    var title = field('Title', startTitle);
    var author = field('Author', row ? row.library_author : '');
    form.appendChild(el('label', null, 'SUBJECT'));
    var pick = el('button', 'lc-pick', it ? it.subject : 'Choose a topic…'); pick.type = 'button';
    pick.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      if (!window.FGCardBack || !FGCardBack.openTopicMenu) { status.textContent = 'The topic list is not available right now.'; return; }
      function chosen(id){
        topicId = id;
        sb().from('ideas').select('subject,text_content').eq('id', id).maybeSingle().then(function(r){
          if (r && r.data) pick.textContent = headerName(r.data) || 'MASTER';
        });
      }
      FGCardBack.openTopicMenu(pick, { theme:'idea', sb:sb(), hereId:topicId, onPick:chosen, onAdded:function(newRow){ chosen(newRow.id); } });
    });
    form.appendChild(pick);
    var where = field('Where to find it (web address or place)', startWhere);
    form.appendChild(el('label', null, 'File (optional)'));
    var file = el('input'); file.type = 'file'; file.setAttribute('aria-label', 'File');
    form.appendChild(file);
    var status = el('div', 'lc-status'); form.appendChild(status);
    var actions = el('div', 'lc-actions');
    var cancel = el('button', null, 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', closeForm);
    var save = el('button', null, 'Save'); save.type = 'submit';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);
    function entries(){ return JSON.stringify([clean(title.value), clean(author.value), clean(where.value), topicId, file.files.length]); }
    asOpened = entries();
    filled = function(){ return entries() !== asOpened; };

    form.addEventListener('submit', async function(e){
      e.preventDefault();
      if (busy) return;
      var t = clean(title.value);
      if (!t && !it) { status.textContent = 'Give it a title.'; title.focus(); return; }
      busy = true; save.disabled = true; status.textContent = file.files.length ? 'Uploading…' : 'Saving…';
      try {
        var client = sb(), w = clean(where.value);
        var rec = { library_author: clean(author.value) || null, library_topic_id: topicId };
        if (t && t !== startTitle) rec.subject = t;
        if (w !== startWhere) { rec.library_where = w || null; rec.link_url = asWebAddress(w); }
        if (file.files.length) {
          var f = file.files[0], safe = (f.name || ('file-' + Date.now())).replace(/[^a-zA-Z0-9._-]/g, '_');
          var path = data.me + '/' + Date.now() + '-' + safe;
          var up = await client.storage.from('sea-of-ideas').upload(path, f);
          if (up.error) throw up.error;
          var url = client.storage.from('sea-of-ideas').getPublicUrl(path).data.publicUrl;
          var files = (row && Array.isArray(row.attachments)) ? row.attachments.slice() : [];
          files.push({ url:url, name:f.name || safe, size:f.size || 0 });
          rec.attachments = files;
        }
        var res;
        if (it) {
          res = await client.from('ideas').update(rec).eq('id', row.id).select('id');
        } else {
          var home = data.resources;
          rec.user_id = data.me; rec.content_type = 'text'; rec.text_content = ''; rec.cluster_id = home.id; rec.sort_order = 0;
          var scope = await client.from('ideas').select('topic_scope_id,storyboard_kind').eq('id', home.id).single();
          if (scope.error) throw scope.error;
          rec.topic_scope_id = scope.data.topic_scope_id; rec.storyboard_kind = scope.data.storyboard_kind;
          res = await client.from('ideas').insert(rec).select('id');
        }
        if (res.error) throw res.error;
        if (!res.data || !res.data.length) throw new Error('Nothing was saved.');
        await load();
        closeForm();
        redraw();
      } catch (err) {
        console.error('[library-catalog] save failed', err);
        status.textContent = 'Could not save: ' + ((err && err.message) || err);
        busy = false; save.disabled = false;
      }
    });
    ov.appendChild(form);
    document.body.appendChild(ov);
    title.focus();
  }

  window.T2TLibraryCatalog = { open: open, close: close };
})();
