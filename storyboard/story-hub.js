// story-hub.js -- Dec 28 2026 (Larry: "One story opens straight from STORY, two or more open a hub, and (+) adds another story." and
// "A story that already exists is linked, not copied.")
// A story is a STORY board container under its Topic. A linked story is a container row whose home_id points at the story's own board.
(function(){
  var box = null;
  function sb(){ return window.T2T && window.T2T.sb; }
  function title(row){ return String((window.IDBand && IDBand.rowName(row)) || row.subject || row.text_content || '').trim() || '(untitled)'; }
  function topicName(id){ var t = _sboardAllRowsById[id]; return t ? title(t) : ''; }

  async function stories(topicId){
    var res = await sb().from('ideas').select('*').eq('content_type', 'header').eq('storyboard_kind', 'SHARE').eq('source_project_id', topicId).order('created_at');
    if (res.error) throw res.error;
    return res.data || [];
  }
  async function openStory(row){
    if (row.home_id) {
      var res = await sb().from('ideas').select('*').eq('id', row.home_id).single();
      if (res.error) throw res.error;
      row = res.data;
    }
    _sboardAllRowsById[row.id] = row;   // cache before drilling in, or the chrome cannot find the board
    _sboardDrillInto(row);
  }

  function close(){ if (box) box.remove(); box = null; }
  function make(tag, css, text){ var n = document.createElement(tag); if (css) n.style.cssText = css; if (text) n.textContent = text; return n; }
  var LOOK = 'display:block;width:100%;box-sizing:border-box;text-align:left;margin:6px 0 0;padding:9px 12px;border:1.5px solid #b9c4d0;border-radius:9px;background:#fff;color:#1a3a5c;font:700 14px Georgia,serif;cursor:pointer';
  function item(text, fn, dashed){
    var b = make('button', LOOK + (dashed ? ';border-style:dashed;text-align:center' : ''), text); b.type = 'button';
    b.addEventListener('click', async function(){
      try{ await fn(); }catch(err){ console.error(err); window.alert('That did not work: ' + (err.message || 'try again')); }
    });
    return b;
  }
  function popup(heading){
    close();
    box = make('div', 'position:fixed;inset:0;z-index:99000;background:rgba(10,24,42,.55);display:flex;align-items:center;justify-content:center;padding:16px');
    box.id = 'fg-story-hub';
    box.addEventListener('click', function(e){ if (e.target === box) close(); });
    var card = make('div', 'width:min(420px,100%);max-height:85vh;overflow:auto;background:#fdf8f0;border:2px solid #1a3a5c;border-radius:14px;padding:14px');
    var head = make('div', 'display:flex;justify-content:space-between;align-items:center;gap:10px');
    head.appendChild(make('b', 'font:700 17px "Playfair Display",Georgia,serif;color:#1a3a5c', heading));
    var x = make('button', 'border:0;background:transparent;font-size:17px;color:#1a3a5c;cursor:pointer', '✕'); x.type = 'button'; x.title = 'Close';
    x.addEventListener('click', close);
    head.appendChild(x); card.appendChild(head);
    box.appendChild(card);
    document.body.appendChild(box);
    return card;
  }

  async function open(topicId){
    try{
      var list = await stories(topicId);
      var card = popup(topicName(topicId) + ' — stories');
      list.forEach(function(r){ card.appendChild(item((r.home_id ? '🔗 ' : '') + title(r), async function(){ close(); await openStory(r); })); });
      card.appendChild(item('+ New story', function(){ return add(topicId); }, true));
    }catch(err){ console.error(err); window.alert('The stories could not be listed: ' + (err.message || 'try again')); }
  }

  // (+): name a new story here, or link one that already lives somewhere else.
  async function add(topicId){
    var card = popup('Add a story');
    var input = make('input', 'display:block;width:100%;box-sizing:border-box;margin-top:10px;padding:9px 12px;border:1.5px solid #b9c4d0;border-radius:9px;font:14px Georgia,serif');
    input.type = 'text'; input.placeholder = 'Name of the new story';
    card.appendChild(input);
    var busy = false;
    async function create(){
      var name = input.value.trim();
      if (!name) { input.focus(); return; }
      if (busy) return; busy = true;
      try{
        var topic = _sboardAllRowsById[topicId];
        if (!topic) throw new Error('its topic was not found');
        var root = await _sboardCreateStoryBoard(topic);
        var res = await sb().from('ideas').update({ subject: name }).eq('id', root.id).select().single();
        if (res.error) throw res.error;
        close(); await openStory(res.data);
      } finally { busy = false; }
    }
    input.addEventListener('keydown', function(e){
      e.stopPropagation();
      if (e.key === 'Enter') create().catch(function(err){ console.error(err); window.alert('The story could not be made: ' + (err.message || 'try again')); });
      if (e.key === 'Escape') close();
    });
    card.appendChild(item('Start this story', create));
    card.appendChild(item('🔗 Link a story that already exists', function(){ return link(topicId); }, true));
    input.focus();
  }

  async function link(topicId){
    var here = await stories(topicId);
    var have = {}; here.forEach(function(r){ have[r.home_id || r.id] = true; });
    var res = await sb().from('ideas').select('*').eq('content_type', 'header').eq('storyboard_kind', 'SHARE').not('source_project_id', 'is', null).is('home_id', null);
    if (res.error) throw res.error;
    var card = popup('Link a story');
    var others = (res.data || []).filter(function(r){ return !have[r.id] && !/^SESSION( LOG)?$/i.test(title(r)); })
      .sort(function(a, b){ return title(a).localeCompare(title(b)); });
    if (!others.length) card.appendChild(make('div', 'margin-top:10px;font:14px Georgia,serif;color:#1a3a5c', 'There is no other story to link yet.'));
    others.forEach(function(r){
      var where = topicName(r.source_project_id);
      card.appendChild(item(title(r) + (where && where !== title(r) ? ' — ' + where : ''), async function(){
        var topic = _sboardAllRowsById[topicId];
        if (!topic) throw new Error('its topic was not found');
        var auth = await sb().auth.getSession();
        var user = auth.data && auth.data.session && auth.data.session.user;
        if (!user) throw new Error('not signed in');
        var row = T2TPlan.containerFields(topic, 'SHARE', user.id);
        row.subject = title(r); row.home_id = r.id;
        var made = await sb().from('ideas').insert(row);
        if (made.error) throw made.error;
        close(); await openStory(r);
      }));
    });
  }

  window.FGStoryHub = { open: open, add: add, openStory: openStory };
})();
