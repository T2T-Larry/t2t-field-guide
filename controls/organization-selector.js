/* ORGANIZATION SELECTOR -- the Organization feature, one code for every card (Dec 5 2026, Larry: "Organization is its own Feature"; "tagline is really the
   CONTENTS the way we use it for HEADERS").

   WHAT YOU SEE (the Organization popup)
   - The chooser is the TOPIC selector (Dec 6 2026, Larry: "exactly like TOPIC Selector"): the same list code, with the member's own label at the top
     and their organizations under it, nested as deep as they go (a branch sits inside its organization). It opens on the one chosen, else the one
     used last. The dashed (+) at the bottom adds a new organization under the one you are standing on.
   - The chosen one's logo, name and tagline. Name = the header's SUBJECT, tagline = its CONTENTS, logo = its picture; click the logo box to add or change it.
   - OPEN goes to that organization's header. Choosing an organization also switches PEOPLE on for the card.
   A card holds only the LINK (ideas.org_header_id), so a change to the organization shows on every card that uses it.

   Public surface: window.FGOrganization  .mount(host, cardId, checkboxId)  .get(orgId) -> {name, tagline, logo} or null */
(function(){
  var LIST_ID='e75e3ee3-806a-42e0-afe3-9980a7035eae';   // CASTING > ORGANIZATIONS on the MASTER board
  var cache={}, order=[], loading=null, loaded=false;
  function sb(){ return window.T2T && T2T.sb; }
  function lastUsed(){ try{ return window.localStorage.getItem('fg-org-last') || null; }catch(e){ return null; } }
  function rememberLast(id){ try{ if(id) window.localStorage.setItem('fg-org-last', id); }catch(e){} }
  function read(r){
    var name=String(r.subject||'').trim(), text=String(r.text_content||r.idea_text||'').trim();
    if(!name){ name=text; text=''; }
    return { id:r.id, name:name, tagline:text===name ? '' : text, logo:r.image_url||'' };
  }
  function load(){
    if(loading) return loading;
    var c=sb(); if(!c) return Promise.resolve();
    // Every level under CASTING > ORGANIZATIONS: a branch is an organization inside an organization, so a card can point at any of them.
    loading=(async function(){
      var all=[], level=[LIST_ID], depth=0;
      while(level.length && depth++<8){
        var r=await c.from('ideas').select('id,subject,text_content,idea_text,image_url,content_type,cluster_id').in('cluster_id', level).eq('content_type','header');
        if(r.error) throw r.error;
        all=all.concat(r.data||[]); level=(r.data||[]).map(function(x){ return x.id; });
      }
      cache={}; order=all.map(function(x){ var o=read(x); cache[o.id]=o; return o; })
        .sort(function(a,b){ return a.name.localeCompare(b.name); });
      loaded=true;
      loading=null;
    })().catch(function(e){ loading=null; throw e; });
    return loading;
  }
  function repaintBands(){
    try{ if(typeof _sboardRenderOrgDisplay==='function') _sboardRenderOrgDisplay(); }catch(e){}
    try{ if(typeof _bbRenderOrgDisplay==='function' && typeof _bbCurrentTopicHeaderId!=='undefined') _bbRenderOrgDisplay(_bbCurrentTopicHeaderId); }catch(e){}
  }
  // For the ID BAND, which draws at once: answer from what is known, and fetch the list the first time.
  function get(id){
    if(!loaded && !loading) load().then(repaintBands).catch(function(e){ console.warn('Organizations did not load', e); });
    return cache[id] || null;
  }
  function injectStyle(){
    if(document.getElementById('fg-organization-style')) return;
    var st=document.createElement('style'); st.id='fg-organization-style';
    st.textContent=''
      +'.fg-org{display:flex;flex-direction:column;gap:6px;width:100%}'
      +'.fg-org-pick{display:flex;align-items:center;gap:6px}'
      +'.fg-org-pick-btn{flex:1 1 auto;min-width:0;text-align:left;font:inherit;padding:4px 8px;border:1px solid var(--bb-ink,#555);border-radius:5px;background:transparent;color:var(--bb-ink,#333);cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      +'.fg-org-clear{flex:0 0 auto;width:22px;height:22px;padding:0;border:none;background:transparent;color:var(--bb-ink,#555);cursor:pointer;font-size:15px;line-height:1}'
      +'.fg-org-add{flex:0 0 auto;width:24px;height:24px;padding:0;border:1.5px dashed var(--bb-ink,#555);border-radius:50%;background:transparent;color:var(--bb-ink,#333);cursor:pointer;line-height:1}'
      +'.fg-org-show{display:flex;align-items:center;gap:8px}'
      +'.fg-org-logo{flex:0 0 44px;height:44px;padding:0;display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid var(--bb-accent,#ccc);border-radius:6px;background:#fff;color:#8a7a66;font-size:9px;font-weight:600;cursor:pointer}'
      +'.fg-org-logo img{max-width:100%;max-height:100%;object-fit:contain}'
      +'.fg-org-text{flex:1 1 auto;min-width:0}.fg-org-name{font-weight:700}.fg-org-tag{font-style:italic;opacity:.8}'
      +'.fg-org-open{flex:0 0 auto;font-size:10px;font-weight:700;letter-spacing:1px;padding:3px 7px;border:1px solid var(--bb-ink,#555);border-radius:5px;background:transparent;color:var(--bb-ink,#333);cursor:pointer}'
      +'.fg-org-status{font-size:10px;min-height:12px}';
    document.head.appendChild(st);
  }
  function el(tag, cls, text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text!=null) e.textContent=text; if(tag==='button') e.type='button'; return e; }

  // host: the empty box inside the card's Organization row. cardId: the card it is for. checkboxId: the row's own check box.
  function mount(host, cardId, checkboxId){
    if(!host || !cardId) return;
    injectStyle();
    host.__orgCard=cardId; host.innerHTML='';
    var root=el('div','fg-org'), pick=el('div','fg-org-pick'), sel=el('button','fg-org-pick-btn'), clear=el('button','fg-org-clear','\u00D7'),
        show=el('div','fg-org-show'), logo=el('button','fg-org-logo'), text=el('div','fg-org-text'), name=el('div','fg-org-name'), tag=el('div','fg-org-tag'),
        open=el('button','fg-org-open','OPEN'), file=el('input'), status=el('div','fg-org-status');
    sel.setAttribute('aria-label','Organization'); clear.title='No organization'; clear.setAttribute('aria-label', clear.title);
    open.title='Go to this organization'; file.type='file'; file.accept='image/*'; file.style.display='none';
    pick.appendChild(sel); pick.appendChild(clear); text.appendChild(name); text.appendChild(tag);
    show.appendChild(logo); show.appendChild(text); show.appendChild(open);
    root.appendChild(pick); root.appendChild(show); root.appendChild(file); root.appendChild(status); host.appendChild(root);
    var chosen=null;
    function current(){ return host.__orgCard===cardId && root.parentNode===host; }
    function fail(what, err){ status.textContent=what+': '+((err && err.message) || err); }
    function paint(){
      var o=chosen ? cache[chosen] : null;
      sel.textContent=o ? o.name : 'Choose\u2026';
      clear.style.display=o ? '' : 'none';
      show.style.display=o ? '' : 'none';
      if(!o) return;
      name.textContent=o.name; tag.textContent=o.tagline; tag.style.display=o.tagline ? '' : 'none';
      logo.innerHTML=''; logo.title=o.logo ? 'Change the logo' : 'Add a logo'; logo.setAttribute('aria-label', logo.title);
      if(o.logo){ var img=el('img'); img.src=o.logo; img.alt=''; logo.appendChild(img); } else logo.textContent='LOGO';
    }
    async function choose(id){
      var prev=chosen; chosen=id; status.textContent=''; paint(); rememberLast(id);
      try{
        var patch={ org_header_id:id, adds_org:!!id };
        var r=await sb().from('ideas').update(patch).eq('id', cardId);
        if(r.error) throw r.error;
        if(typeof _sboardPatchRow==='function') _sboardPatchRow(cardId, patch);
        var cb=document.getElementById(checkboxId);
        if(current() && cb && cb.checked!==!!id){ cb.checked=!!id; cb.dispatchEvent(new Event('change',{bubbles:true})); }
        repaintBands();
      }catch(err){ chosen=prev; paint(); fail('Could not save', err); return; }
      // An organization is people: PEOPLE comes on with it, and stays on if the organization is removed.
      try{
        var co=window.FGCardOptions;
        if(id && co && !co.isOn(cardId,'people')) await co.setLevel(cardId,'people',2,true);
      }catch(err){ fail('Could not switch PEOPLE on', err); }
    }
    // The chooser IS the TOPIC selector's list (card-back-style.js openTopicMenu -> id-band-controls.js renderTopicTree), scoped to the organizations.
    sel.addEventListener('click', function(e){
      e.stopPropagation();
      if(!window.FGCardBack || !FGCardBack.openTopicMenu){ fail('The list is not ready', 'try again in a moment'); return; }
      var standing=chosen || lastUsed();
      if(standing && !cache[standing]) standing=null;
      FGCardBack.openTopicMenu(sel, {
        theme: checkboxId.indexOf('bb-')===0 ? 'bb' : 'idea',
        hereId: standing,
        scopeRootId: LIST_ID,
        scopeLabel: (window.IDBand && IDBand.rootLabel) ? IDBand.rootLabel() : 'MASTER',
        allowRoot: false,
        addParentId: function(){ return standing || LIST_ID; },
        onPick: function(id){ choose(id); },
        onAdded: async function(row){ try{ await load(); await choose(row.id); }catch(err){ fail('Could not add it', err); } }
      });
    });
    clear.addEventListener('click', function(e){ e.stopPropagation(); choose(null); });
    logo.addEventListener('click', function(e){ e.stopPropagation(); file.click(); });
    file.addEventListener('change', async function(){
      var f=file.files && file.files[0]; file.value=''; var id=chosen; if(!f || !id) return;
      status.textContent='Uploading…';
      try{
        var small=await T2TMedia.compressImageFile(f);
        var user=(await sb().auth.getUser()).data.user; if(!user) throw new Error('Not signed in.');
        var path=user.id+'/org-logo-'+id+'-'+Date.now()+'.png';
        var up=await sb().storage.from('sea-of-ideas').upload(path, small); if(up.error) throw up.error;
        var url=sb().storage.from('sea-of-ideas').getPublicUrl(path).data.publicUrl;
        var r=await sb().from('ideas').update({image_url:url}).eq('id', id).select('id');
        if(r.error) throw r.error;
        if(!r.data || !r.data.length) throw new Error('this organization is not yours to change');
        if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, {image_url:url});
        await load(); status.textContent=''; paint(); repaintBands();
      }catch(err){ fail('Logo upload failed', err); }
    });
    open.addEventListener('click', function(e){
      e.stopPropagation(); if(!chosen || !window.T2TLinks) return;
      var task=checkboxId.indexOf('bb-')===0;
      if(window.FGCardBackFixedRows) FGCardBackFixedRows.closePopup();
      if(window.FGGearHub) FGGearHub.close();
      T2TLinks.jump({ topicId:chosen, kind:'IDEA', fromKind:task ? 'BB' : 'SB' });
    });
    Promise.all([ load(), sb().from('ideas').select('org_header_id,adds_org').eq('id', cardId).maybeSingle() ]).then(function(res){
      if(!current()) return;
      if(res[1].error) throw res[1].error;
      var row=res[1].data; chosen=(row && row.org_header_id) || null; paint();
    }).catch(function(err){ fail('Could not load the organizations', err); });
    paint();
  }
  window.FGOrganization={ mount:mount, get:get };
})();
