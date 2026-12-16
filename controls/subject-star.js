/* SUBJECT STAR -- the star after the SUBJECT eyebrow on a task card, Dec 16 2026.
   Larry: "Click an empty star to make the current SUBJECT into a TOPIC in the TOPIC SELECTOR. Click again to undo the promotion to header."
   Empty = no header for this SUBJECT yet. Full = the header is there. The work itself is one database function, subject_star.

   FGSubjectStar.show({ sb, cardId, input, isHangup, stillOpen(id), moved(cardId, headerId, name), toast(msg) })
     Call it each time a card back is painted; it puts the star beside the input's eyebrow and sets empty or full.
   A PLAN step's back uses the same star with its own two actions instead of the database function:
     custom:{ look(name) -> {state:'own'|'none', title}, toggle(name, state) }, fallbackName() when the SUBJECT box is empty. */
(function(){
  var cfg=null, state=null, busy=false, seq=0;

  function injectStyle(){
    if(document.getElementById('fg-subject-star-style')) return;
    var st=document.createElement('style'); st.id='fg-subject-star-style';
    st.textContent='.fg-subject-star{background:none;border:0;padding:0 0 0 5px;margin:0;cursor:pointer;font-size:17px;line-height:1;vertical-align:middle;color:#c8901a}'
      +'.fg-subject-star:disabled{opacity:.35;cursor:default}';
    document.head.appendChild(st);
  }
  function button(){
    var field=cfg && cfg.input && cfg.input.closest('.bb-field'), label=field && field.querySelector('label');
    if(!label) return null;
    var b=label.querySelector('.fg-subject-star');
    if(!b){
      injectStyle();
      b=document.createElement('button'); b.type='button'; b.className='fg-subject-star';
      b.addEventListener('mousedown', function(e){ e.stopPropagation(); });
      b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); click(); });
      label.appendChild(b);
    }
    if(!cfg.input.__fgStar){
      cfg.input.__fgStar=true;
      cfg.input.addEventListener('change', look);
      cfg.input.addEventListener('input', function(){ state=null; paint(); clearTimeout(cfg.input.__t); cfg.input.__t=setTimeout(look, 500); });
    }
    return b;
  }
  function name(){ return String(cfg.input.value||(cfg.fallbackName ? cfg.fallbackName() : '')||'').trim(); }
  function paint(){
    var b=button(); if(!b) return;
    var s=state && state.state, full=(s==='own' || s==='exists'), locked=(s==='own' && (cfg.isHangup || (state && state.can_undo===false)));
    b.textContent=full ? '★' : '☆';
    b.disabled=busy || !name() || locked;
    b.title=!name() ? 'Type a SUBJECT first' : (state && state.title) ? state.title : locked ? (cfg.isHangup ? 'A Hang Up is always a header' : 'This SUBJECT is a header')
      : s==='own' ? 'This SUBJECT is a header. Click to undo.'
      : s==='exists' ? 'A header with this SUBJECT already exists'+(state.where ? ' in '+state.where : '')+'. Click to use it.' : 'Make this SUBJECT a header';
    b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', full ? 'true' : 'false');
  }
  async function call(card, subject, action, fate, dest, trash){
    var r=await cfg.sb.rpc('subject_star', {p_card:card, p_name:subject, p_action:action, p_fate:fate||null, p_dest:dest||null, p_trash:trash||null});
    if(r.error) throw r.error;
    return r.data||{};
  }
  async function look(){
    if(!cfg || busy) return;
    var mine=++seq, id=cfg.cardId;
    state=null; paint();
    if(!name()) return;
    try{
      var res=cfg.custom ? await cfg.custom.look(name()) : await call(id, name(), 'look');
      if(mine!==seq || !cfg.stillOpen(id)) return;
      state=res; paint();
    }catch(e){ console.error('Subject star: could not look', e); }
  }
  // Larry's four choices for a header that holds things (Oct 23 2026); "Leave them here" is not offered directly under MASTER.
  function ask(subject, info){
    return new Promise(function(resolve){
      var ov=document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(20,30,45,.55);display:flex;align-items:center;justify-content:center';
      var card=document.createElement('div');
      card.style.cssText='background:#fffaf0;color:#1a3a5c;padding:16px;width:280px;max-width:90vw;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.35)';
      var head=document.createElement('div'); head.style.cssText='font-weight:700;margin-bottom:8px';
      head.textContent='"'+subject+'" holds '+info.items+' item'+(info.items===1?'':'s')+'. Where do you want them?';
      card.appendChild(head);
      function done(v){ ov.remove(); resolve(v); }
      [['Leave them here','leave'],['Parking Lot','park'],['Trash','trash'],['Cancel',null]].forEach(function(c){
        if(c[1]==='leave' && !info.can_leave) return;
        var b=document.createElement('button'); b.type='button'; b.textContent=c[0];
        b.style.cssText='display:block;width:100%;margin-top:6px;padding:7px;cursor:pointer;border:1px solid #1a3a5c;background:'+(c[1]==='trash'?'#b8562f;color:#fff':'#fff;color:#1a3a5c');
        b.onclick=function(e){ e.stopPropagation(); done(c[1]); };
        card.appendChild(b);
      });
      ov.appendChild(card);
      ov.addEventListener('mousedown', function(e){ e.stopPropagation(); });
      ov.addEventListener('click', function(e){ e.stopPropagation(); });
      document.body.appendChild(ov);
      if(window.FGPopup) FGPopup.over(ov, function(){ done(null); });
    });
  }
  // The header lives somewhere else in the tree: say where, and let Larry choose (one home, never a second one).
  function offer(subject, where){
    return new Promise(function(resolve){
      var ov=document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(20,30,45,.55);display:flex;align-items:center;justify-content:center';
      var card=document.createElement('div');
      card.style.cssText='background:#fffaf0;color:#1a3a5c;padding:16px;width:280px;max-width:90vw;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.35)';
      var head=document.createElement('div'); head.style.cssText='font-weight:700;margin-bottom:8px';
      head.textContent='"'+subject+'" already has a home';
      var at=document.createElement('div'); at.style.cssText='margin-bottom:8px;font-size:13px';
      at.textContent=where || 'At the top of the tree';
      card.appendChild(head); card.appendChild(at);
      function done(v){ ov.remove(); resolve(v); }
      [['Move this task there',true],['Cancel',false]].forEach(function(c){
        var b=document.createElement('button'); b.type='button'; b.textContent=c[0];
        b.style.cssText='display:block;width:100%;margin-top:6px;padding:7px;cursor:pointer;border:1px solid #1a3a5c;background:#fff;color:#1a3a5c';
        b.onclick=function(e){ e.stopPropagation(); done(c[1]); };
        card.appendChild(b);
      });
      ov.appendChild(card);
      ov.addEventListener('mousedown', function(e){ e.stopPropagation(); });
      ov.addEventListener('click', function(e){ e.stopPropagation(); });
      document.body.appendChild(ov);
      if(window.FGPopup) FGPopup.over(ov, function(){ done(false); });
    });
  }
  async function click(){
    if(!cfg || busy || !name() || !cfg.stillOpen(cfg.cardId)) return;
    var c=cfg, id=c.cardId, subject=name();
    busy=true; paint();
    try{
      var res;
      if(c.custom){ await c.custom.toggle(subject, state && state.state); return; }
      if(state && state.state==='exists' && state.elsewhere && !(await offer(subject, state.where))) return;
      if(state && state.state==='own'){
        var trash=await T2TData.ensureTrashHeader();
        res=await call(id, subject, 'off', null, null, trash);
        if(res.state==='ask'){
          var fate=await ask(subject, res);
          if(!fate) return;
          var dest=null;
          if(fate==='park'){
            dest=await T2TData.ensureHeaderNamed('Parking Lot', res.parent);
            if(dest && dest.id) dest=dest.id;
          }
          res=await call(id, subject, 'off', fate, dest, trash);
        }
      } else {
        res=await call(id, subject, 'on');
      }
      if(res.topic){
        await c.moved(id, res.topic, res.state==='own' ? subject : null);
        state={state:res.state};
      }
    }catch(e){
      console.error('Subject star: could not change the header', e);
      c.toast('Could not change the header: '+((e && e.message) || 'unknown error'));
    }finally{
      busy=false; paint();
      if(cfg.cardId===id) look();
    }
  }
  function show(options){
    var same=cfg && cfg.cardId===options.cardId;
    cfg=options; if(!same) state=null;
    setTimeout(look, 0);   // the card back fills the SUBJECT box just after this call, so read it once that is done
  }
  window.FGSubjectStar={ show:show };
})();
