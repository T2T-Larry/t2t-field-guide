/* TRASH SYSTEM -- the ONE code behind every trash can (Dec 22 2026, Larry: "build it!").
   - TRASH holds cards for 30 days; ARCHIVE holds them until you decide. Every can asks which first.
   - Click a can to trash, hold it to lift the lid and look through both.
   - ARCHIVE writes one JOURNAL line: "Dec 22: Archived Mouse Criteria."
   The database (trash_bin) keeps when each card went in and where it came from, whichever screen sent it.
   FGTrash.choose(name) -> 'trash' | 'archive' | null      FGTrash.binId(bin)      FGTrash.noteArchived(name)
   FGTrash.send(id, bin, name)      FGTrash.restore(id)      FGTrash.open(bin) */
(function(){
  var CANS='#sb-trash, #sc-trash, #bb-trash, #bb-d-trash, #sb-hq-trash, .isx-trash-fixed';
  var CORNER='#sc-trash, #bb-trash, .isx-trash-fixed';
  var HINT='Click to trash, hold to look.';
  var DAYS=30, HOLD_MS=550;

  function db(){ return (typeof sbClient==='function') ? sbClient() : (window.T2T && window.T2T.sb); }
  function host(){ return document.getElementById('fg-root') || document.body; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  async function me(){ var r=await db().auth.getSession(); return r.data && r.data.session ? r.data.session.user.id : null; }

  function binId(bin){ return bin==='archive' ? T2TData.ensureArchivedHeader() : T2TData.ensureTrashHeader(); }

  function nameOf(row){
    var n=(window.IDBand && IDBand.rowName) ? IDBand.rowName(row) : '';
    n=String(n || row.subject || row.task || row.text_content || row.idea_text || row.link_title || '').trim();
    if(!n) n=row.image_url ? 'Picture' : '(untitled)';
    return n.length>60 ? n.slice(0,57)+'…' : n;
  }

  async function noteArchived(name){
    if(!window.FGJournal) return;
    var day=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'});
    var n=String(name||'a card').trim().replace(/[.]+$/,'');
    try{ await FGJournal.add({text:day+': Archived '+n+'.'}); }
    catch(e){ console.warn('Trash system: the archive note was not written', e); }
  }

  async function send(id, bin, name){
    var target=await binId(bin);
    if(!target || String(target)===String(id)) throw new Error((bin==='archive'?'Archive':'Trash')+' is not ready yet.');
    await FGCard.change(id, {cluster_id:target}, {mustMatch:'Save was blocked (nothing changed).', throws:true});
    if(bin==='archive') await noteArchived(name);
    return target;
  }

  /* ---------- one dimmed popup ---------- */
  function popup(html, onClose, z){
    var dim=document.createElement('div');
    dim.style.cssText='position:fixed;inset:0;background:rgba(40,28,14,0.45);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;z-index:'+(z||20000);
    dim.innerHTML='<div style="background:#FFFDF7;border-radius:12px;padding:16px;width:100%;max-width:340px;max-height:84vh;display:flex;flex-direction:column;box-shadow:0 10px 30px rgba(0,0,0,0.3);color:#3B2510;box-sizing:border-box;text-align:center">'+html+'</div>';
    host().appendChild(dim);
    function close(){ if(!dim.isConnected) return; dim.remove(); if(onClose) onClose(); }
    if(window.FGPopup) FGPopup.over(dim, close);
    return {el:dim, close:close};
  }
  var BTN='display:block;width:100%;margin-bottom:6px;padding:9px;border-radius:8px;border:1px solid #d8cdb8;background:#fff;color:#3B2510;font-family:inherit;font-size:calc(13px * var(--fg-text-scale,1));cursor:pointer';
  var SMALL='display:block;font-size:calc(10px * var(--fg-text-scale,1));color:#7A5C3A;font-weight:400';
  var TITLE='font-family:\'Playfair Display\',serif;font-weight:700;font-size:calc(15px * var(--fg-text-scale,1));margin-bottom:10px';

  function choose(name){
    return new Promise(function(resolve){
      var answer=null;
      var p=popup('<div style="'+TITLE+'">'+esc(name||'This card')+'</div>'
        +'<button type="button" data-bin="trash" style="'+BTN+'"><b>TRASH</b><span style="'+SMALL+'">held 30 days, then gone</span></button>'
        +'<button type="button" data-bin="archive" style="'+BTN+'"><b>ARCHIVE</b><span style="'+SMALL+'">kept until you decide</span></button>'
        +'<button type="button" data-bin="" style="'+BTN+'">Cancel</button>'
        +'<div style="'+SMALL+'">Hold the trash can to look through them.</div>', function(){ resolve(answer); });
      p.el.addEventListener('click', function(e){
        var b=e.target.closest && e.target.closest('[data-bin]'); if(!b) return;
        e.stopPropagation(); answer=b.getAttribute('data-bin')||null; p.close();
      });
    });
  }

  /* ---------- the way back ---------- */
  async function restore(id){
    var c=db();
    var row=await c.from('ideas').select('id,cluster_id').eq('id',id).maybeSingle();
    if(row.error) throw row.error;
    if(!row.data) throw new Error('That card is no longer there.');
    var bin=await c.from('trash_bin').select('from_parent').eq('idea_id',id).maybeSingle();
    var to=bin.data && bin.data.from_parent;
    if(to){
      var ok=await c.from('ideas').select('id').eq('id',to).maybeSingle();
      var binned=await c.from('trash_bin').select('idea_id').eq('idea_id',to).maybeSingle();
      if(!ok.data || binned.data) to=null;
    }
    if(!to){   // where it came from is not known, or is gone: it comes back to MASTER
      var h=await c.from('ideas').select('cluster_id').eq('id',row.data.cluster_id).maybeSingle();
      to=h.data && h.data.cluster_id;
    }
    if(!to) throw new Error('Could not find a place to put it back.');
    await FGCard.change(id, {cluster_id:to}, {mustMatch:'Nothing changed.', throws:true});
    return to;
  }
  function redraw(){ if(typeof renderSeaBoard==='function') try{ renderSeaBoard(false); }catch(e){} }
  function told(id, gone){ document.dispatchEvent(new CustomEvent('fg-trash-restored',{detail:{id:id, gone:!!gone}})); }

  /* ---------- look through TRASH and ARCHIVE ---------- */
  async function load(bin){
    var c=db(), uid=await me(), out=[], hidden={};
    var rows=[];
    for(var from=0; from<20000; from+=1000){
      var r=await c.from('trash_bin').select('idea_id,since,hid_cards').eq('user_id',uid).eq('bin',bin).order('since',{ascending:false}).order('idea_id').range(from,from+999);
      if(r.error) throw r.error;
      rows=rows.concat(r.data||[]);
      if((r.data||[]).length<1000) break;
    }
    var cards={}, ids=rows.map(function(x){ return x.idea_id; });
    for(var i=0;i<ids.length;i+=150){
      var q=await c.from('ideas').select('id,subject,text_content,idea_text,content_type,link_title,image_url').in('id',ids.slice(i,i+150));
      if(q.error) throw q.error;
      (q.data||[]).forEach(function(d){ cards[d.id]=d; });
    }
    rows.forEach(function(x){
      (x.hid_cards||[]).forEach(function(h){ hidden[h]=1; });
      var d=cards[x.idea_id];
      if(d) out.push({id:d.id, name:nameOf(d), header:d.content_type==='header', since:x.since, board:false});
      hidden[x.idea_id]=1;
    });
    // Briefing Board cards on your own boards
    var boards=await c.from('briefing_boards').select('id').eq('user_id',uid);
    var bids=(boards.data||[]).map(function(b){ return b.id; });
    if(bids.length){
      var t=c.from('briefing_cards').select('id,task,trashed_at,completed_date,created_at').in('board_id',bids);
      t = bin==='trash' ? t.not('trashed_at','is',null) : t.eq('archived',true).is('trashed_at',null);
      var tr=await t.limit(1000);
      if(tr.error) throw tr.error;
      (tr.data||[]).forEach(function(d){
        if(hidden[d.id]) return;
        out.push({id:d.id, name:nameOf(d), header:false, since:bin==='trash'?d.trashed_at:(d.completed_date||d.created_at), board:true});
      });
    }
    out.sort(function(a,b){ return String(b.since||'').localeCompare(String(a.since||'')); });
    return out;
  }

  var panel=null;
  async function open(start){
    if(panel) return;
    var bin=start==='archive'?'archive':'trash', items=[], shown=50, purge=false, asking=null, turn=0;
    var tab='flex:1;padding:7px;border-radius:8px;border:1px solid #d8cdb8;font-family:inherit;font-weight:700;cursor:pointer;font-size:calc(12px * var(--fg-text-scale,1))';
    var act='padding:4px 8px;border-radius:6px;border:1px solid #d8cdb8;background:#fff;font-family:inherit;cursor:pointer;font-size:calc(11px * var(--fg-text-scale,1))';
    var p=popup('<div style="display:flex;gap:6px;margin-bottom:8px"><button type="button" data-tab="trash" style="'+tab+'">TRASH</button><button type="button" data-tab="archive" style="'+tab+'">ARCHIVE</button></div>'
      +'<input type="search" data-find placeholder="Find…" style="width:100%;box-sizing:border-box;border:1px solid #d8cdb8;border-radius:8px;padding:7px;font-family:inherit;margin-bottom:8px">'
      +'<div data-note style="'+SMALL+';margin-bottom:6px"></div>'
      +'<div data-list style="overflow-y:auto;text-align:left;flex:1;min-height:120px"></div>'
      +'<button type="button" data-x style="'+BTN+';margin:8px 0 0">Close</button>', function(){ panel=null; }, 19000);
    panel=p;
    var list=p.el.querySelector('[data-list]'), note=p.el.querySelector('[data-note]'), find=p.el.querySelector('[data-find]');

    function left(since){ return Math.max(0, DAYS-Math.floor((Date.now()-new Date(since).getTime())/86400000)); }
    function draw(){
      p.el.querySelectorAll('[data-tab]').forEach(function(b){
        var on=b.getAttribute('data-tab')===bin; b.style.background=on?'#3B2510':'#fff'; b.style.color=on?'#FFFDF7':'#3B2510';
      });
      var f=find.value.trim().toLowerCase();
      var hits=items.filter(function(x){ return !f || x.name.toLowerCase().indexOf(f)>=0; });
      note.textContent=hits.length+(hits.length===1?' card':' cards')+(bin==='trash'?(purge?' · removed for good after 30 days':''):' · kept until you decide');
      list.innerHTML=hits.slice(0,shown).map(function(x){
        var when=(bin==='trash' && purge) ? left(x.since)+' days left' : '';
        return '<div style="border-bottom:1px solid #eadfca;padding:7px 2px" data-id="'+esc(x.id)+'">'
          +'<div style="font-size:calc(13px * var(--fg-text-scale,1))">'+esc(x.name)+'</div>'
          +'<div style="display:flex;gap:6px;align-items:center;margin-top:4px"><span style="'+SMALL+';flex:1">'+(x.header?'header ':'')+(x.board?'Briefing Board ':'')+when+'</span>'
          +'<button type="button" data-back style="'+act+'">Restore</button>'
          +'<button type="button" data-end style="'+act+';color:#a3372b">'+(asking===x.id?'Sure? No undo':(bin==='trash'?'Delete now':'To Trash'))+'</button></div></div>';
      }).join('') || '<div style="'+SMALL+';text-align:center;padding:20px">Nothing here.</div>';
      if(hits.length>shown) list.insertAdjacentHTML('beforeend','<button type="button" data-more style="'+BTN+';margin-top:8px">Show more</button>');
    }
    async function fill(){
      var mine=++turn;
      list.innerHTML='<div style="'+SMALL+';text-align:center;padding:20px">Lifting the lid…</div>'; note.textContent='';
      try{
        var got=await load(bin);
        var a=await db().from('trash_purge_accounts').select('user_id').limit(1);
        if(mine!==turn) return;
        items=got; purge=!!(a.data && a.data.length); draw();
      }catch(e){ console.error('Trash system', e); if(mine===turn) list.innerHTML='<div style="'+SMALL+'">Could not open it just now.</div>'; }
    }
    find.addEventListener('input', function(){ shown=50; draw(); });
    p.el.addEventListener('click', async function(e){
      var t=e.target.closest && e.target.closest('button'); if(!t) return;
      e.stopPropagation();
      if(t.hasAttribute('data-x')) return p.close();
      if(t.hasAttribute('data-tab')){ bin=t.getAttribute('data-tab'); shown=50; asking=null; return fill(); }
      if(t.hasAttribute('data-more')){ shown+=50; return draw(); }
      var box=t.closest('[data-id]'); if(!box) return;
      var x=items.filter(function(i){ return i.id===box.getAttribute('data-id'); })[0]; if(!x) return;
      if(t.hasAttribute('data-end') && bin==='trash' && asking!==x.id){ asking=x.id; return draw(); }
      t.disabled=true;
      try{
        var c=db();
        if(t.hasAttribute('data-back')){
          if(x.board){
            var u=await c.from('briefing_cards').update({trashed_at:null, archived:false}).eq('id',x.id);
            if(u.error) throw u.error;
          } else await restore(x.id);
          told(x.id);
        } else if(bin==='archive'){
          if(x.board){
            var m=await c.from('briefing_cards').update({trashed_at:new Date().toISOString(), archived:false}).eq('id',x.id);
            if(m.error) throw m.error;
          } else await send(x.id, 'trash', x.name);
          told(x.id, true);
        } else {
          var d=await c.from(x.board?'briefing_cards':'ideas').delete().eq('id',x.id);
          if(d.error) throw d.error;
          told(x.id, true);
        }
        items=items.filter(function(i){ return i!==x; }); asking=null; draw(); redraw();
      }catch(err){ t.disabled=false; note.textContent=(err && err.message) || 'That did not work.'; }
    });
    fill();
  }

  /* ---------- every can behaves the same: hover message, hold to lift the lid ---------- */
  var style=document.createElement('style');
  style.textContent=CANS.split(', ').join(',')+'{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'
    +'.fg-lid-up svg polyline,.fg-lid-up svg path:last-of-type{transform:translateY(-3px) rotate(-14deg);transform-origin:4px 6px;transition:transform .2s}';
  document.head.appendChild(style);

  var timer=null, held=false, start=null;
  function canAt(e){ return e.target && e.target.closest ? e.target.closest(CANS) : null; }
  function drop(){ if(timer){ clearTimeout(timer.id); timer.can.classList.remove('fg-lid-up'); timer=null; } }
  document.addEventListener('pointerover', function(e){ var can=canAt(e); if(can && can.title!==HINT) can.title=HINT; }, true);
  document.addEventListener('pointerdown', function(e){
    held=false; drop();
    var can=canAt(e); if(!can || e.button>0) return;
    start={x:e.clientX, y:e.clientY};
    can.classList.add('fg-lid-up');
    timer={can:can, id:setTimeout(function(){ held=true; drop(); open(); }, HOLD_MS)};
  }, true);
  document.addEventListener('pointerup', drop, true);
  document.addEventListener('pointercancel', drop, true);
  document.addEventListener('dragstart', drop, true);
  document.addEventListener('pointermove', function(e){ if(timer && start && Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)>12) drop(); }, true);
  document.addEventListener('contextmenu', function(e){ if(canAt(e)) e.preventDefault(); }, true);
  // The click that ends a hold does nothing. A corner can has nothing to trash on a click, so it says how it works.
  window.addEventListener('click', function(e){
    if(held){ held=false; e.preventDefault(); e.stopImmediatePropagation(); return; }
    var can=canAt(e); if(!can || !can.matches(CORNER)) return;
    e.stopImmediatePropagation();
    var r=can.getBoundingClientRect(), tip=document.createElement('div');
    tip.textContent=HINT;
    tip.style.cssText='position:fixed;z-index:21000;background:#3B2510;color:#FFFDF7;border-radius:8px;padding:6px 10px;font-size:calc(12px * var(--fg-text-scale,1));right:'+Math.max(8, window.innerWidth-r.right)+'px;bottom:'+(window.innerHeight-r.top+6)+'px';
    host().appendChild(tip);
    setTimeout(function(){ tip.remove(); }, 2200);
  }, true);

  window.FGTrash={ choose:choose, binId:binId, noteArchived:noteArchived, send:send, restore:restore, open:open, nameOf:nameOf };
})();
