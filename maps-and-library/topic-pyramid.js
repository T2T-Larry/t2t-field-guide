/* ============================================================
   topic-pyramid.js -- T2T Field Guide - TOPIC SELECTOR
   The one TOPIC list every board and card back draws: MASTER, a finder
   line, and every topic, A-Z or as the hierarchy (Dec 30 2026, Larry).
   Each row has the OPEN / COMPLETED check box; the A-Z ON/OFF switch and
   the (+) sit below.
   Where the names come from: people-team/id-band-controls.js.
   ============================================================ */

(function(){

  var STEP_PX = 1.3;     // font-size shrink per pyramid level
  var FLOOR_PX = 10.5;   // never shrink past this
  var BASE_PX = 15;      // root-of-pyramid font size

  // PRIORITY, Sept 23 2026 -- Larry: H/M/L priority "should be across all
  // usages." One shared helper every screen uses (this Pyramid, the Cast
  // Roster, its Org Chart): same six values and colors the cards already
  // use (briefing-board-ops.js PRI_COLOR), highest first, and projects
  // with a priority listed ahead of those without, keeping their own
  // order inside each step.
  var PRI_RANK={HH:0,H:1,MH:2,M:3,ML:4,L:5};
  var PRI_BG={HH:'#7a0000', H:'#c0272a', MH:'#1f5c1f', M:'#3F8F3F', ML:'#b8ddb0', L:'#eeddaa'};
  var PRI_FG={HH:'#fff', H:'#fff', MH:'#fff', M:'#fff', ML:'#1f3a1a', L:'#3B2510'};
  var T2TPriority={
    rank:function(p){ return (p && PRI_RANK[p]!=null) ? PRI_RANK[p] : 9; },
    colors:function(p){ return {bg:PRI_BG[p]||'#9c8b73', fg:PRI_FG[p]||'#fff'}; },
    badgeHTML:function(p){
      if(!p || PRI_RANK[p]==null) return '';
      return '<span class="t2t-pri" title="Priority '+p+'" style="background:'+PRI_BG[p]+';color:'+PRI_FG[p]+'">'+p+'</span>';
    },
    // Stable: equal priorities keep the order they came in.
    sort:function(list, getP){
      return list.map(function(x,i){ return {x:x,i:i}; }).sort(function(a,b){
        return (T2TPriority.rank(getP(a.x))-T2TPriority.rank(getP(b.x))) || (a.i-b.i);
      }).map(function(o){ return o.x; });
    },
    ensureStyles:function(){
      if(document.getElementById('t2t-pri-styles')) return;
      var st=document.createElement('style'); st.id='t2t-pri-styles';
      st.textContent='.t2t-pri{flex:none;display:inline-block;min-width:14px;padding:0 4px;border-radius:4px;font-size:9px;line-height:14px;font-weight:700;text-align:center;letter-spacing:.02em;vertical-align:middle}';
      document.head.appendChild(st);
    }
  };
  window.T2TPriority=T2TPriority;

  // NEEDS A PRIMARY, Sept 23 2026 -- Larry: "If no one has been assigned,
  // isn't the PRIMARY person from the next higher level the automatic
  // PRIMARY on the level below?" (yes -- the boards' own rule) and "I
  // really like the triangle with the ! in it." ⚠ = this needs a decision:
  // a level with people on it but no PRIMARY picked, or the top of a
  // branch nobody owns. An empty level quietly inherits the PRIMARY above
  // and gets no ⚠. One shared lookup (public.primary_status) so the
  // Pyramid and the Cast Roster always agree. The only Supabase call in
  // this file -- skipped silently if there's no connection.
  var T2TPrimaryStatus=(function(){
    var cache={}, at={};
    function fetch(ids){
      var sb=window.T2T && window.T2T.sb;
      ids=(ids||[]).map(String).filter(function(id){ return id && id.indexOf('__')!==0; });
      var now=Date.now(), need=ids.filter(function(id){ return !cache[id] || now-at[id]>30000; });
      if(!sb || !need.length) return Promise.resolve(cache);
      return Promise.resolve(sb.rpc('primary_status', {p_ids:need})).then(function(res){
        ((res&&res.data)||[]).forEach(function(r){ cache[String(r.level_id)]=r; at[String(r.level_id)]=now; });
        return cache;
      }, function(){ return cache; });
    }
    return {fetch:fetch, invalidate:function(){ cache={}; at={}; }};
  })();
  window.T2TPrimaryStatus=T2TPrimaryStatus;

  // COMPLETED / OPEN, Oct 22 2026 -- one shared lookup and one shared write for the check boxes.
  // fetch(ids) -> Promise<{id: true|false}>; set(id, done) -> Promise<boolean saved>.
  var T2TTopicDone=(function(){
    var cache={};
    function realIds(ids){ return (ids||[]).map(String).filter(function(id){ return id && id!=='null' && id.indexOf('__')!==0; }); }
    function fetch(ids){
      var sb=window.T2T && window.T2T.sb;
      var need=realIds(ids).filter(function(id){ return !(id in cache); });
      if(!sb || !need.length) return Promise.resolve(cache);
      return Promise.resolve(sb.from('ideas').select('id,step_done').in('id',need)).then(function(res){
        ((res&&res.data)||[]).forEach(function(r){ cache[String(r.id)]=!!r.step_done; });
        return cache;
      }, function(){ return cache; });
    }
    function set(id, done){
      return FGCard.change(id, {step_done:!!done}, {mustMatch:true}).then(function(res){
        if(res.ok) cache[String(id)]=!!done;
        return res.ok;
      });
    }
    return {fetch:fetch, set:set, known:function(id){ return cache[String(id)]; }};
  })();
  window.T2TTopicDone=T2TTopicDone;

  function _tpPaintCheck(box, done){
    box.classList.toggle('tp-done', !!done);
    box.setAttribute('aria-checked', done ? 'true' : 'false');
    box.textContent=done ? '\u2713' : '';
    box.title=done ? 'Completed \u2014 click to reopen' : 'Open \u2014 click to mark completed';
  }
  function _tpDecorate(rows){
    if(!rows.length) return;
    T2TTopicDone.fetch(rows.map(function(r){ return r.getAttribute('data-tp-id'); })).then(function(map){
      rows.forEach(function(row){
        var box=row.querySelector('.tp-check');
        var id=row.getAttribute('data-tp-id');
        if(box && id in map) _tpPaintCheck(box, map[id]);
      });
    });
    T2TPrimaryStatus.fetch(rows.map(function(r){ return r.getAttribute('data-tp-id'); })).then(function(map){
      rows.forEach(function(row){
        var st=map[row.getAttribute('data-tp-id')];
        if(!st || !st.warn || row.querySelector('.tp-warn')) return;
        var w=document.createElement('span');
        w.className='tp-warn';
        w.textContent='⚠';
        w.title=st.status==='needs' ? 'Needs a PRIMARY — people are on it but no one is responsible yet' : 'No one is responsible for this branch yet';
        w.style.cssText='flex:none;color:#c77a00;font-size:.9em';
        var arrow=row.querySelector('.tp-arrow');
        row.insertBefore(w, arrow);
      });
    });
  }

  function _tpFontSize(depth){
    return Math.max(FLOOR_PX, BASE_PX - depth * STEP_PX);
  }

  function _tpEnsureStyles(){
    if(document.getElementById('tp-pyramid-styles')) return;
    var css=''
      +'.tp-row{display:flex;align-items:center;gap:6px;padding:3px 6px;border-radius:5px;cursor:default}'
      +'.tp-row:hover{background:rgba(0,0,0,.05)}'
      +'.tp-check{flex:none;width:14px;height:14px;margin:0 1px;border:1.5px solid currentColor;border-radius:3px;opacity:.6;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;line-height:1;font-weight:700;color:inherit;user-select:none}'
      +'.tp-check:hover{opacity:1}'
      +'.tp-check.tp-done{background:#1f9d55;border-color:#1f9d55;color:#fff;opacity:1}'
      +'.tp-arrow{flex:none;width:14px;height:14px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:9px;color:inherit;opacity:.7;transition:transform .15s;user-select:none}'
      +'.tp-arrow.tp-open{transform:rotate(90deg)}'
      +'.tp-arrow.tp-none{visibility:hidden;cursor:default}'
      +'.tp-label{cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      +'.tp-current .tp-label{cursor:default;font-weight:700}'
      +'.tp-current{background:rgba(0,0,0,.08);font-weight:700}'
      +'.tp-children{margin:0}'
      +'.tp-loading{color:#8c8c8c;font-style:italic;padding:3px 6px 3px 26px}'
      +'.tp-here{background:rgba(26,58,92,.10);border-radius:4px}'
      +'.tp-here .tp-label{font-weight:700}';
    var style=document.createElement('style');
    style.id='tp-pyramid-styles';
    style.textContent=css;
    document.head.appendChild(style);
  }

  // Builds one row (ancestor, current, or descendant). depth drives
  // font size only -- indentation is driven separately by indentPx
  // so a descendant's nested children can step in further than the
  // ancestor trail (which never indents; it's a single vertical line).
  function _tpMakeRow(node, depth, indentPx, isCurrent, opts){
    if(opts.fullTree && opts.current && String(node.id)===String(opts.current.id)) isCurrent=true;
    var row=document.createElement('div');
    row.className='tp-row'+(isCurrent?' tp-current':'');
    if(node.id!=null) row.setAttribute('data-tp-id', String(node.id));
    row.style.paddingLeft=(6+indentPx)+'px';
    row.style.fontSize='calc('+_tpFontSize(depth)+'px * var(--fg-text-scale,1))';

    // Oct 22 2026 -- Larry: the box is a real two-state toggle, OPEN (empty) or COMPLETED (green with a checkmark);
    // each click flips it and saves at once. (Sept 20 it was a plain symbol; he now wants it to do something.)
    var check=document.createElement('span');
    check.className='tp-check';
    check.setAttribute('role','checkbox');
    _tpPaintCheck(check, T2TTopicDone.known(node.id)===true);
    if(node.id!=null && String(node.id).indexOf('__')!==0){
      check.addEventListener('click', function(e){
        e.stopPropagation();
        var was=check.classList.contains('tp-done'), next=!was;
        _tpPaintCheck(check, next);                       // shows at once
        T2TTopicDone.set(node.id, next).then(function(ok){
          if(!ok){ _tpPaintCheck(check, was); check.title='Could not save \u2014 try again'; return; }
          // Oct 25 2026 -- tell the story boards so the matching header wears (or loses) its green check at once.
          try{ window.dispatchEvent(new CustomEvent('t2t:topic-done', {detail:{id:node.id, done:next}})); }catch(_e){}
          // The database moves the topic's task to or from DONE; have the board re-read so it shows at once.
          if(typeof window._bbRefreshSoon==='function'){ window._bbRefreshSoon(600); setTimeout(function(){ window._bbRefreshSoon(0); }, 3000); }
        });
      });
    } else { check.style.visibility='hidden'; }
    row.appendChild(check);

    var label=document.createElement('span');
    label.className='tp-label';
    label.textContent=node.name||'(untitled)';
    row.appendChild(label);

    // Priority badge (Sept 23 2026) -- shows when the level has one.
    if(node.priority && T2TPriority.badgeHTML(node.priority)){
      T2TPriority.ensureStyles();
      var pri=document.createElement('span');
      pri.innerHTML=T2TPriority.badgeHTML(node.priority);
      row.appendChild(pri.firstChild);
    }

    // Sept 20 2026 -- Larry: arrow goes after the name, not before it
    // (checkbox, name, then arrow) -- matches the order he pictured.
    var arrow=document.createElement('span');
    arrow.className='tp-arrow tp-none'; // shown/armed below only for rows that may have children
    row.appendChild(arrow);

    // hereId (optional, Sept 22 2026 -- the Idea card's MOVE picker):
    // marks the row a card currently lives in, so it reads "you are here"
    // inside a tree that's otherwise all destinations.
    if(opts.hereId && String(node.id)===String(opts.hereId)){
      row.classList.add('tp-here');
      label.textContent=(node.name||'(untitled)')+'  ✓ here';
      setTimeout(function(){ try{ row.scrollIntoView({block:'nearest'}); }catch(e){} }, 0);
    }
    if(isCurrent && !opts.pickCurrent){
      row.title=node.name||'';
    } else {
      row.title='Click to open '+(node.name||'this')+'.';
      label.addEventListener('click', function(e){
        e.stopPropagation();
        if(typeof opts.onNavigate==='function') opts.onNavigate(node.id);
      });
    }

    return {row:row, arrow:arrow};
  }

  // ---- DRAG THE SELECTOR FROM ITS BOTTOM BAND (Nov 13 2026) ------------------
  // Larry: "Make the TOPIC SELECTOR drag from the bottom band." The empty space of the bottom band (the row with the magnifying glass or the (+))
  // is the handle: press and drag there and the whole selector moves; the buttons on it still click as before. Built once here, so every TOPIC
  // selector on every board and card back (they all render through TopicPyramid) drags the same way. It stays where Larry drops it for as long as it
  // is open (menu.__dragged tells the "fit under the button" code to leave it alone) and is kept inside the window.
  function _tpDragFromBand(bandEl, menuEl){
    if(!bandEl || !menuEl || bandEl.__tpDrag) return;
    bandEl.__tpDrag=true;
    bandEl.style.cursor='grab'; bandEl.style.touchAction='none';
    bandEl.title=bandEl.title||'Drag here to move the selector';
    bandEl.addEventListener('pointerdown', function(e){
      if(e.button!==undefined && e.button!==0) return;
      if(e.target.closest && e.target.closest('button, input, a')) return;      // the buttons on the band keep their own click
      var r=menuEl.getBoundingClientRect(), dx=e.clientX-r.left, dy=e.clientY-r.top, w=r.width, h=r.height;
      menuEl.style.position='fixed'; menuEl.style.margin='0'; menuEl.style.right='auto'; menuEl.style.bottom='auto'; menuEl.style.transform='none';
      menuEl.style.left=r.left+'px'; menuEl.style.top=r.top+'px';
      menuEl.__dragged=true;
      bandEl.style.cursor='grabbing';
      try{ bandEl.setPointerCapture(e.pointerId); }catch(x){}
      function move(ev){
        var left=Math.min(Math.max(4, ev.clientX-dx), Math.max(4, window.innerWidth-w-4));
        var top=Math.min(Math.max(4, ev.clientY-dy), Math.max(4, window.innerHeight-Math.min(h,window.innerHeight)-4));
        menuEl.style.left=left+'px'; menuEl.style.top=top+'px';
      }
      function up(){
        bandEl.removeEventListener('pointermove', move); bandEl.removeEventListener('pointerup', up); bandEl.removeEventListener('pointercancel', up);
        bandEl.style.cursor='grab';
      }
      bandEl.addEventListener('pointermove', move); bandEl.addEventListener('pointerup', up); bandEl.addEventListener('pointercancel', up);
      e.preventDefault();
    });
  }

  // ---- WHERE THIS TOPIC IS USED: the TELESCOPE popup (Nov 14 2026) -----------------------------------------------------------------------
  // Larry: "Telescope shows only where the term is used! LINKS telescope is at the bottom of every home but does not require a term to be input."
  // Opens in place of the list, like the search popup. It looks at opts.current (the topic the selector is standing on) and lists every place it is used:
  // each line reads  place > name, with a small tag (LINK = another place in the tree that uses it, CARD = a card with a link arrow to it).
  // The caller supplies: opts.onUsage(id) -> Promise<{items:[{name,path,kind,go:{kind,topicId}|null}]}>, opts.onGoTo(kind, topicId) (optional).
  // Nov 15 2026 (Larry: "When we search for a specific topic, we might want to find its links. Add eyeball to search results?"): the same list opens from an
  // eyeball on each search result. Then `target` is that result ({id,name}) and `afterTravel` closes the search too; closing the list brings the search back.
  function _tpOpenUsage(menuEl, opts, target, afterTravel){
    if(menuEl.querySelector('.tp-usage-panel')) return;
    var cur=target||opts.current||{};
    var hidden=[];
    Array.prototype.slice.call(menuEl.children).forEach(function(ch){ hidden.push({el:ch, d:ch.style.display}); ch.style.display='none'; });
    var panel=document.createElement('div');
    panel.className='tp-usage-panel';
    panel.style.cssText='padding:6px';
    panel.addEventListener('click', function(e){ e.stopPropagation(); });
    var darkMenu=window.T2TAddControl ? T2TAddControl.isDark(menuEl) : false;
    panel.style.color=darkMenu ? '#ffffff' : '#1f1a12';

    var top=document.createElement('div');
    top.style.cssText='display:flex;align-items:center;gap:6px';
    var title=document.createElement('div');
    title.style.cssText='flex:1;min-width:0;font-weight:600;line-height:1.3;word-break:break-word';
    title.textContent='Show where '+(cur.name||'this topic')+' is used';
    var close=document.createElement('button');
    close.type='button'; close.textContent='×'; close.title='Close'; close.setAttribute('aria-label','Close');
    close.style.cssText='flex:none;width:24px;height:24px;padding:0;background:transparent;border:0;color:inherit;font-size:18px;line-height:1;cursor:pointer;opacity:.7';
    top.appendChild(title); top.appendChild(close);
    panel.appendChild(top);

    var results=document.createElement('div');
    results.style.cssText='margin-top:6px';
    panel.appendChild(results);
    menuEl.appendChild(panel);
    _tpDragFromBand(top, menuEl);

    function closePanel(){
      panel.remove();
      hidden.forEach(function(h){ h.el.style.display=h.d; });
    }
    close.addEventListener('click', function(e){ e.stopPropagation(); closePanel(); });
    panel.addEventListener('keydown', function(e){ if(e.key==='Escape'){ e.stopPropagation(); closePanel(); } });

    function note(msg){ results.innerHTML=''; var d=document.createElement('div'); d.className='tp-loading'; d.style.paddingLeft='6px'; d.textContent=msg; results.appendChild(d); }
    function travel(go){
      if(!go || typeof opts.onGoTo!=='function') return;
      try{ if(window.FGCardBack && FGCardBack.closeMenus) FGCardBack.closeMenus(); }catch(e){}
      menuEl.hidden=true;
      closePanel();
      if(typeof afterTravel==='function'){ try{ afterTravel(); }catch(e){} }
      opts.onGoTo(go.kind, go.topicId);
    }
    function show(items){
      results.innerHTML='';
      if(!items.length){ note('Not used anywhere else yet.'); return; }
      var count=document.createElement('div');
      count.style.cssText='font-size:12px;opacity:.7;padding:0 0 4px 6px';
      count.textContent=items.length+(items.length===1?' place':' places');
      results.appendChild(count);
      items.forEach(function(m, i){
        var row=document.createElement('div');
        row.className='tp-row';
        row.style.cssText='align-items:flex-start;font-size:calc(13px * var(--fg-text-scale,1))';
        var num=document.createElement('span'); num.textContent=(i+1)+'.'; num.style.cssText='flex:none;min-width:16px;opacity:.7';
        var label=document.createElement('span'); label.className='tp-label';
        label.style.cssText='flex:1;min-width:0;white-space:normal;overflow:visible;text-overflow:clip;word-break:break-word;line-height:1.3';
        if(m.path){ var pt=document.createElement('span'); pt.style.opacity='.75'; pt.textContent=m.path+' > '; label.appendChild(pt); }
        var nm=document.createElement('strong'); nm.textContent=m.name; label.appendChild(nm);
        if(m.go && typeof opts.onGoTo==='function'){
          label.style.cursor='pointer';
          label.title='Click to go there.';
          label.addEventListener('click', function(e){ e.stopPropagation(); travel(m.go); });
        }
        row.appendChild(num); row.appendChild(label);
        results.appendChild(row);
      });
    }
    note('Looking…');
    Promise.resolve(opts.onUsage(cur.id)).then(function(res){ show((res && res.items) || []); }, function(){ note('Couldn’t look — try again.'); });
  }

  // ---- THE FINDER AND THE A-Z LIST (Dec 26 2026) ----------------------------
  // Larry: "TOPIC SELECTOR show MASTER at top and next line the finder blank. You type the first letter and the list scrolls to all topics
  // starting with that letter. Type the next letter and the selector scrolls ... When you see the topic you want, just click on it."
  // Words found in the middle of a name (ALIGN finds VISION ALIGN) are gathered just under the ones that start that way.
  function _tpKey(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9\u00c0-\u024f ]+/g,' ').replace(/\s+/g,' ').trim(); }

  // Dec 30 2026 (Larry): "The A-Z toggle could be an ON/OFF switch at the bottom left corner so we don't have to say hierarchy or outline."
  // ON = every topic A-Z, OFF = the hierarchy. Each person's choice is remembered in this browser.
  var AZ_KEY='t2t_topic_az';
  function _tpAzOn(){ try{ return localStorage.getItem(AZ_KEY)!=='off'; }catch(e){ return true; } }
  function _tpAzSave(on){ try{ localStorage.setItem(AZ_KEY, on?'on':'off'); }catch(e){} }
  // Jan 1 2027 (Larry): TOPIC ON = typing finds just the HOME, one line per name. OFF = every instance of the word:
  // the HOME first, other topics with that name, the links to it, and every card that uses the word.
  var ONLY_KEY='t2t_topic_only';
  function _tpOnlyOn(){ try{ return localStorage.getItem(ONLY_KEY)!=='off'; }catch(e){ return true; } }
  function _tpOnlySave(on){ try{ localStorage.setItem(ONLY_KEY, on?'on':'off'); }catch(e){} }
  function _tpOnlySwitch(onFlip, ink){
    var sw=T2TSwitch.make({label:'TOPIC', color:ink, small:true, onClick:function(){ _tpOnlySave(!_tpOnlyOn()); paint(); onFlip(); }});
    sw.el.classList.add('tp-onlyswitch');
    function paint(){
      var on=_tpOnlyOn();
      sw.set(on);
      sw.el.title=on?'TOPIC is on. Typing finds just the home. Click to see every use of the word.':'TOPIC is off. Typing finds every use of the word. Click for just the home.';
    }
    paint();
    return sw.el;
  }
  function _tpAzSwitch(onFlip, ink){
    var sw=T2TSwitch.make({label:'A-Z', small:true, color:ink, onClick:function(){ _tpAzSave(!_tpAzOn()); paint(); onFlip(); }});
    sw.el.classList.add('tp-azswitch');
    function paint(){
      var on=_tpAzOn();
      sw.set(on);
      sw.el.title=on?'A-Z is on. Click to see topics where they live.':'A-Z is off. Click to see topics in A-Z order.';
    }
    paint();
    return sw.el;
  }

  function _tpFooter(menuEl, opts, typed, onFlip){
    var foot=document.createElement('div');
    foot.className='tp-addrow';
    foot.style.cssText='display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:6px;padding:8px 4px 4px;margin-top:4px;border-top:1px solid rgba(128,128,128,.3)';
    var dark=window.T2TAddControl ? T2TAddControl.isDark(menuEl) : false;
    // Dec 30 2026 (Larry: "Center the A-Z switch on the tool bar"): switch in the middle, (+) at the right.
    var only=_tpOnlySwitch(onFlip, dark ? '#ffffff' : '#1f1a12'); only.style.gridColumn='1'; only.style.justifySelf='start'; foot.appendChild(only);
    var sw=_tpAzSwitch(onFlip, dark ? '#ffffff' : '#1f1a12'); sw.style.gridColumn='2'; foot.appendChild(sw);
    if(typeof opts.onAdd==='function'){
      var home=(opts.current && opts.current.name) || 'this topic';
      // The (+) is the one shared control (add-control.js).
      var add=window.T2TAddControl
        ? T2TAddControl.make({title:'Add a new topic under '+home, sense:menuEl})
        : (function(){ var b=document.createElement('button'); b.type='button'; b.textContent='+'; b.title='Add a new topic under '+home; return b; })();
      add.addEventListener('click', function(e){ e.stopPropagation(); opts.onAdd(opts.current.id, typed(), false); });
      if(typeof opts.getHomeName==='function') Promise.resolve(opts.getHomeName()).then(function(n){ if(n) add.title='Add a new topic under '+n; }, function(){});
      add.style.gridColumn='3'; add.style.justifySelf='end';
      foot.appendChild(add);
    }
    menuEl.appendChild(foot);
    _tpDragFromBand(foot, menuEl);
  }

  function _tpFinder(menuEl, opts){
    var top=(opts.ancestors && opts.ancestors.length) ? opts.ancestors[0] : opts.current;
    var rowOpts={current:opts.current, pickCurrent:opts.pickCurrent, fullTree:true, onNavigate:opts.onNavigate};
    var isHere=function(id){ return opts.hereId && String(id)===String(opts.hereId); };
    var watch=null;
    function makeRow(node, indent, showParent){
      var made=_tpMakeRow(node, 1, indent||0, false, rowOpts), row=made.row, label=row.querySelector('.tp-label');
      label.style.minWidth='0';
      if(showParent && node.parent){ var sm=document.createElement('span'); sm.textContent=' ('+node.parent+')'; sm.style.cssText='font-size:.8em;opacity:.65;font-weight:400'; label.appendChild(sm); }
      if(isHere(node.id)){ row.classList.add('tp-here'); label.appendChild(document.createTextNode('  ✓ here')); }
      if(watch) watch.observe(row); else _tpDecorate([row]);
      if(String(node.id)!==String(top.id) && String(node.id).indexOf('__')!==0 && window.FGCardOptions){
        row.__tpNode=node;
        label.title=row.title=(row.title ? row.title+' ' : '')+'Press and hold for ON/OFF.';
      }
      return made;
    }

    // PRESS AND HOLD a name (Dec 30 2026, Larry's "yes"): the same two switches as the card back ("This card", "Cards under it"),
    // so a topic is switched off the list without opening its card. A right click and a phone's long press do the same.
    var holdTimer=null, holdAt=null, held=false;
    function rowOf(t){ while(t && t!==menuEl){ if(t.__tpNode) return t; t=t.parentNode; } return null; }
    function pressed(e){
      var t=e.target;
      return (t.closest && t.closest('.tp-check, .tp-arrow')) ? null : rowOf(t);
    }
    function stopHold(){ clearTimeout(holdTimer); holdTimer=null; }
    function openSwitches(node){
      if(menuEl.querySelector('.tp-switch-panel')) return;
      var hidden=Array.prototype.map.call(menuEl.children, function(ch){ var h={el:ch, d:ch.style.display}; ch.style.display='none'; return h; });
      var keep=list.__tpTop||0, open=true, dirty=false;
      var panel=document.createElement('div');
      panel.className='tp-switch-panel';
      panel.style.cssText='padding:6px;width:270px;max-width:80vw;color:'+ink;
      panel.addEventListener('click', function(e){ e.stopPropagation(); });
      var bar=document.createElement('div'); bar.style.cssText='display:flex;align-items:flex-start;gap:6px;margin-bottom:6px';
      var name=document.createElement('div'); name.textContent=node.name; name.style.cssText='flex:1;min-width:0;font-weight:700;line-height:1.3;word-break:break-word';
      var close=document.createElement('button');
      close.type='button'; close.textContent='×'; close.title='Back to the list'; close.setAttribute('aria-label','Back to the list');
      close.style.cssText='flex:none;width:28px;height:28px;padding:0;background:transparent;border:0;color:inherit;font-size:20px;line-height:1;cursor:pointer';
      bar.appendChild(name); bar.appendChild(close); panel.appendChild(bar);
      function reload(){ Promise.resolve(opts.onList()).then(function(found){ fill(copy(found)); shown=sig(found); list.scrollTop=keep; }, function(){}); }
      var box=FGCardOptions.topicChooser(node.id, function(){ if(open) dirty=true; else reload(); });
      box.style.cssText='display:flex;flex-direction:column;align-items:flex-start;gap:5px;font-size:calc(12px * var(--fg-text-scale,1));line-height:1.35';
      panel.appendChild(box);
      menuEl.appendChild(panel);
      close.addEventListener('click', function(e){
        e.stopPropagation(); open=false; panel.remove();
        hidden.forEach(function(h){ h.el.style.display=h.d; });
        list.scrollTop=keep;
        if(dirty) reload();
      });
    }
    function holdOpen(row){ stopHold(); held=true; list.__tpTop=list.scrollTop; openSwitches(row.__tpNode); }

    var head=makeRow(top).row;
    head.style.fontSize='calc('+BASE_PX+'px * var(--fg-text-scale,1))';
    menuEl.appendChild(head);

    var input=document.createElement('input');
    input.type='text'; input.className='tp-finder'; input.autocomplete='off'; input.spellcheck=false;
    input.setAttribute('aria-label', typeof opts.onIdeas==='function' ? 'Find a topic or an idea' : 'Find a topic');
    var dark=window.T2TAddControl ? T2TAddControl.isDark(menuEl) : false;
    var ink=dark ? '#ffffff' : '#1f1a12';
    input.style.cssText='display:block;width:100%;box-sizing:border-box;margin:4px 0;padding:5px 8px;border:1px solid '+(dark?'rgba(255,255,255,.6)':'rgba(128,128,128,.55)')+';border-radius:6px;background:'+(dark?'rgba(255,255,255,.08)':'#fff')+';color:'+ink+';caret-color:'+ink+';font:inherit;font-size:calc(14px * var(--fg-text-scale,1))';
    menuEl.appendChild(input);

    var list=document.createElement('div');
    list.className='tp-azlist';
    list.style.cssText='position:relative;overflow-y:auto;height:min(230px,32vh);width:290px;max-width:80vw';
    list.innerHTML='<div class="tp-loading">Loading…</div>';
    menuEl.appendChild(list);
    list.style.webkitTouchCallout='none'; list.style.webkitUserSelect=list.style.userSelect='none';
    list.addEventListener('pointerdown', function(e){
      held=false; stopHold();
      var row=pressed(e);
      if(!row || e.button>0) return;
      holdAt={x:e.clientX, y:e.clientY};
      holdTimer=setTimeout(function(){ holdOpen(row); }, 500);
    });
    list.addEventListener('pointermove', function(e){ if(holdTimer && Math.abs(e.clientX-holdAt.x)+Math.abs(e.clientY-holdAt.y)>10) stopHold(); });
    ['pointerup','pointercancel','pointerleave','scroll'].forEach(function(n){ list.addEventListener(n, stopHold); });
    // letting go after a hold is not a click on the name
    list.addEventListener('click', function(e){ if(held){ held=false; e.preventDefault(); e.stopPropagation(); } }, true);
    list.addEventListener('contextmenu', function(e){
      var row=pressed(e);
      if(!row) return;
      e.preventDefault(); e.stopPropagation();
      holdOpen(row);
    });

    var items=[], loaded=false, first=null, ideaTimer=null, ideaRun=0, openIds={}, pathSet=false;

    function note(text, box){
      var d=document.createElement('div'); d.textContent=text;
      d.style.cssText='font-size:11px;opacity:.65;padding:4px 6px 2px';
      (box||list).appendChild(d); return d;
    }
    function watchRows(){
      if(!window.IntersectionObserver) return;
      if(watch) watch.disconnect();
      // check boxes and warnings are looked up only for the rows on screen
      watch=new IntersectionObserver(function(seen){
        var rows=seen.filter(function(s){ return s.isIntersecting; }).map(function(s){ watch.unobserve(s.target); return s.target; });
        if(rows.length) _tpDecorate(rows);
      }, {root:list});
      watch.observe(head);
      _tpDecorate([head]);
    }

    // Nothing typed, A-Z on. A header switched off the TOPIC list (Dec 27 2026) stays out until its name is typed.
    function drawAZ(){
      var cur=null;
      items.forEach(function(it){
        if(it.hidden) return;
        var row=makeRow(it, 0, true).row;
        if(String(it.id)===String(opts.current.id)){ row.classList.add('tp-current'); cur=row; }
        list.appendChild(row);
      });
      return cur;
    }
    // Nothing typed, A-Z off: each topic under the one it lives in, in board order, closed except the way down to where you are.
    function drawTree(){
      var byId={}, kids={}, rootId=String(top.id), cur=null;
      items.forEach(function(it){ byId[String(it.id)]=it; });
      items.forEach(function(it){
        if(it.off) return;
        var p=byId[String(it.pid)] ? String(it.pid) : rootId;
        (kids[p]=kids[p]||[]).push(it);
      });
      Object.keys(kids).forEach(function(k){
        kids[k].sort(function(a,b){
          var x=a.ord==null ? Infinity : a.ord, y=b.ord==null ? Infinity : b.ord;
          return x!==y ? (x<y?-1:1) : String(a.name).localeCompare(String(b.name), undefined, {sensitivity:'base', numeric:true});
        });
      });
      if(!pathSet){
        pathSet=true;
        var p=byId[String(opts.current.id)], g=0;
        while(p && g++<60){ openIds[String(p.pid)]=1; p=byId[String(p.pid)]; }
      }
      function walk(id, level){
        (kids[id]||[]).forEach(function(it){
          var key=String(it.id), made=makeRow(it, level*14, false), row=made.row, arrow=made.arrow;
          if(key===String(opts.current.id)){ row.classList.add('tp-current'); cur=row; }
          list.appendChild(row);
          if(!kids[key]) return;
          arrow.className='tp-arrow'+(openIds[key]?' tp-open':'');
          arrow.textContent='▶';
          arrow.title=openIds[key]?'Close':'Open';
          arrow.addEventListener('click', function(e){
            e.stopPropagation();
            if(openIds[key]) delete openIds[key]; else openIds[key]=1;
            var keep=list.scrollTop; draw(); list.scrollTop=keep;
          });
          if(openIds[key]) walk(key, level+1);
        });
      }
      walk(rootId, 0);
      return cur;
    }

    // Something typed (Jan 1 2027, Larry). TOPIC ON: just the HOME, one line per name. TOPIC OFF: every instance of the word --
    // topics (HOME first), then the LINKS to the home, then every card that uses the word.
    function heading(text, box){
      var d=note(text, box);
      d.style.cssText+=';border-top:1px solid rgba(128,128,128,.4);margin-top:4px;font-weight:700';
      return d;
    }
    function foundRow(text, where, go){
      var row=document.createElement('div');
      row.style.cssText='padding:5px 6px;cursor:pointer;border-bottom:1px solid rgba(128,128,128,.22)';
      row.title='Open where this lives';
      var words=document.createElement('div'); words.textContent=text.length>140 ? text.slice(0,137)+'…' : text;
      words.style.cssText='font-size:calc(13px * var(--fg-text-scale,1))';
      var at=document.createElement('div'); at.textContent=where;
      at.style.cssText='font-size:11px;opacity:.65';
      row.appendChild(words); row.appendChild(at);
      row.addEventListener('click', function(e){ e.stopPropagation(); go(); });
      return row;
    }
    // a long result shows 60 at a time, with "Show more" for the rest
    function showSome(all, box, make){
      var at=0, more=document.createElement('button');
      more.type='button';
      more.style.cssText='display:block;width:100%;padding:8px;background:transparent;border:0;color:inherit;font:inherit;font-weight:700;cursor:pointer';
      function next(){
        all.slice(at, at+60).forEach(function(x){ box.insertBefore(make(x), more); });
        at+=60;
        if(at>=all.length) more.remove(); else more.textContent='Show more ('+(all.length-at)+' left)';
      }
      box.appendChild(more);
      more.addEventListener('click', function(e){ e.stopPropagation(); next(); });
      next();
    }
    function drawFound(q){
      var only=_tpOnlyOn();
      var hit=function(it){ return it.key.indexOf(q)===0 || (q.length>2 && (' '+it.key).indexOf(' '+q)>=0); };
      var found=items.filter(function(it){ return hit(it) && (!only || it.home); });
      // names that start with the letters first, then alphabetical, and for one name the HOME ahead of the others
      found.sort(function(a,b){
        return (a.key.indexOf(q)===0?0:1)-(b.key.indexOf(q)===0?0:1) || a.word.localeCompare(b.word) || (a.home?0:1)-(b.home?0:1);
      });
      var names={};
      found.forEach(function(it){ names[it.word]=(names[it.word]||0)+1; });
      found.forEach(function(it){
        var row=makeRow(it, 0, true).row;
        if(!only && it.home && names[it.word]>1){
          var tag=document.createElement('span'); tag.textContent=' HOME'; tag.style.cssText='font-size:.75em;font-weight:700;opacity:.8';
          row.querySelector('.tp-label').appendChild(tag);
        }
        list.appendChild(row);
      });
      first=found[0]||null;
      if(!found.length) note('No topic by that name.');
      if(only) return;
      var run=ideaRun, typed=input.value.trim();
      // the home whose links are listed: the name typed in full (a plural is the same word), else the first one found
      var homes=found.filter(function(it){ return it.home; });
      var home=homes.filter(function(it){ return it.word===q || it.word+'s'===q; })[0] || homes[0];
      var linkBox=document.createElement('div'), box=document.createElement('div');
      linkBox.style.color=box.style.color=ink; box.className='tp-idealist';
      list.appendChild(linkBox); list.appendChild(box);
      var wantIdeas=typeof opts.onIdeas==='function' && q.length>=3;
      if(wantIdeas) note('Looking through cards…', box);
      ideaTimer=setTimeout(function(){
        if(home && typeof opts.onUses==='function'){
          Promise.resolve(opts.onUses(home.id)).then(function(res){
            if(run!==ideaRun) return;
            var uses=((res && res.items) || []).filter(function(u){ return u.go; });
            if(!uses.length) return;
            heading('Links to '+home.name+' ('+uses.length+')', linkBox);
            showSome(uses, linkBox, function(u){
              return foundRow(u.name, u.path, function(){ if(typeof opts.onNavigate==='function') opts.onNavigate(u.go.topicId); });
            });
          }, function(){ if(run===ideaRun) note('Couldn’t look up the links — try again.', linkBox); });
        }
        if(!wantIdeas) return;
        Promise.resolve(opts.onIdeas(typed)).then(function(res){
          if(run!==ideaRun) return;
          box.innerHTML='';
          if(res.little || !res.items.length) return;
          heading('Cards with this word ('+res.items.length+')', box);
          showSome(res.items, box, function(it){ return foundRow(it.text, it.path, function(){ goIdea(it); }); });
          if(!first) first={idea:res.items[0]};
          if(res.more) note('There are even more. Type another word to narrow it.', box);
        }, function(){ if(run===ideaRun){ box.innerHTML=''; note('Couldn’t search cards — try again.', box); } });
      }, 300);
    }
    function goIdea(it){ if(typeof opts.onNavigate==='function') opts.onNavigate(it.homeId); }

    function draw(){
      ideaRun++; clearTimeout(ideaTimer); first=null;
      if(!loaded) return;
      list.innerHTML=''; watchRows();
      var q=_tpKey(input.value);
      // Dec 30 2026 (Larry): "A" or "The" by itself is not a search.
      if(q && q!=='a' && q!=='the'){ list.scrollTop=0; drawFound(q); return; }
      var cur=_tpAzOn() ? drawAZ() : drawTree();
      list.scrollTop=cur ? Math.max(0, cur.offsetTop-60) : 0;
    }
    function fill(found){ items=found; loaded=true; var keep=list.scrollTop, had=list.querySelector('.tp-row'); draw(); if(had && !input.value.trim()) list.scrollTop=keep; }

    input.addEventListener('click', function(e){ e.stopPropagation(); });
    list.addEventListener('click', function(e){ e.stopPropagation(); });
    input.addEventListener('input', draw);
    input.addEventListener('keydown', function(e){
      if(e.key==='Escape') return;          // the one popup-closing code takes it
      e.stopPropagation();                  // typing here never triggers the board's keys
      if(e.key==='Enter' && first){ e.preventDefault(); if(first.idea) goIdea(first.idea); else if(typeof opts.onNavigate==='function') opts.onNavigate(first.id); }
    });

    _tpFooter(menuEl, opts, function(){ return input.value.trim(); }, draw);

    var copy=function(l){ return l.map(function(n){ return {id:n.id, name:n.name, priority:n.priority, key:n.key, word:n.word, home:n.home, parent:n.parent, hidden:n.hidden, off:n.off, pid:n.pid, ord:n.ord}; }); };
    var sig=function(l){ return l.map(function(n){ return n.id+n.name+(n.home?'*':'')+(n.parent||'')+(n.hidden?'~':'')+(n.off?'!':'')+n.pid+':'+n.ord; }).join('|'); };
    var shown='';
    if(opts.cached){ shown=sig(opts.cached); fill(copy(opts.cached)); }
    Promise.resolve(opts.onList()).then(function(found){
      if(sig(found)!==shown) fill(copy(found));
    }, function(){ if(!shown) list.innerHTML='<div class="tp-loading">Couldn’t load — try again.</div>'; });
    // the caller shows the menu after this returns, so the cursor goes in a moment later
    setTimeout(function(){ try{ input.focus({preventScroll:true}); }catch(e){} }, 60);
  }

  // opts = {
  //   ancestors: [{id,name}, ...]  -- root..parent order, current excluded
  //   current: {id,name},
  //   onList: function() -> Promise<[{id,name,priority,key,parent?}]>, already in A-Z order; cached (optional) = the last one
  //   onNavigate: function(id), onAdd(parentId, typedName, explicit), onIdeas(typed), onUses(id), onUsage(id), onGoTo(kind, topicId), getHomeName()
  // }
  function render(menuEl, opts){
    _tpEnsureStyles();
    menuEl.innerHTML='';
    menuEl.ondblclick=function(e){ e.stopPropagation(); };   // selecting a word in here is not a double-click on the desk
    _tpFinder(menuEl, opts);
    return null;   // the list scrolls itself
  }

  // WHERE A HEADER IS USED, opened from the eyeball on its card back (Dec 30 2026, Larry: out of the selector, onto the topic's own page).
  // opts: {target:{id,name}, onUsage(id), onGoTo(kind, topicId)}
  function showUses(anchorEl, opts){
    _tpEnsureStyles();
    var old=document.getElementById('tp-uses-pop'); if(old) old.remove();
    var pop=document.createElement('div');
    pop.id='tp-uses-pop';
    pop.style.cssText='position:fixed;z-index:100000;width:290px;max-width:92vw;max-height:60vh;overflow-y:auto;background:#fffaf0;color:#1f1a12;border:1.5px solid rgba(0,0,0,.35);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.35)';
    var r=anchorEl.getBoundingClientRect();
    pop.style.left=Math.max(4, Math.min(r.left, window.innerWidth-300))+'px';
    pop.style.bottom=Math.max(4, window.innerHeight-r.top+6)+'px';
    pop.addEventListener('click', function(e){ e.stopPropagation(); });
    document.body.appendChild(pop);
    _tpOpenUsage(pop, opts, opts.target);
    // the panel's × takes itself away; the empty frame goes with it
    new MutationObserver(function(m, ob){ if(!pop.querySelector('.tp-usage-panel')){ ob.disconnect(); pop.remove(); } }).observe(pop, {childList:true});
    if(window.FGPopup) FGPopup.beside(pop, function(){ pop.remove(); });
  }

  window.TopicPyramid={render:render, showUses:showUses};

})();
