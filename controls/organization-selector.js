/* ORGANIZATION SELECTOR -- the Organization feature, one code for every card (Dec 5 2026, Larry: "Organization is its own Feature"; "tagline is really the
   CONTENTS the way we use it for HEADERS").

   WHAT YOU SEE (the Organization popup)
   - A list of the organizations, which are the headers under CASTING > ORGANIZATIONS. A dashed (+) adds a new one.
   - The chosen one's logo, name and tagline. Name = the header's SUBJECT, tagline = its CONTENTS, logo = its picture; click the logo box to add or change it.
   - OPEN goes to that organization's header. Choosing an organization also switches PEOPLE on for the card.
   A card holds only the LINK (ideas.org_header_id), so a change to the organization shows on every card that uses it.

   Public surface: window.FGOrganization  .mount(host, cardId, checkboxId)  .get(orgId) -> {name, tagline, logo} or null */
(function(){
  var LIST_ID='e75e3ee3-806a-42e0-afe3-9980a7035eae';   // CASTING > ORGANIZATIONS on the MASTER board
  var cache={}, order=[], loading=null, loaded=false;
  function sb(){ return window.T2T && T2T.sb; }
  function read(r){
    var name=String(r.subject||'').trim(), text=String(r.text_content||r.idea_text||'').trim();
    if(!name){ name=text; text=''; }
    return { id:r.id, name:name, tagline:text===name ? '' : text, logo:r.image_url||'' };
  }
  function load(){
    if(loading) return loading;
    var c=sb(); if(!c) return Promise.resolve();
    loading=c.from('ideas').select('id,subject,text_content,idea_text,image_url,content_type').eq('cluster_id', LIST_ID).eq('content_type','header').then(function(r){
      loading=null;
      if(r.error) throw r.error;
      cache={}; order=(r.data||[]).map(function(x){ var o=read(x); cache[o.id]=o; return o; })
        .sort(function(a,b){ return a.name.localeCompare(b.name); });
      loaded=true;
    });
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
      +'.fg-org-pick select{flex:1 1 auto;min-width:0;font:inherit;padding:3px}'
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
    var root=el('div','fg-org'), pick=el('div','fg-org-pick'), sel=el('select'), add=el('button','fg-org-add','+'),
        show=el('div','fg-org-show'), logo=el('button','fg-org-logo'), text=el('div','fg-org-text'), name=el('div','fg-org-name'), tag=el('div','fg-org-tag'),
        open=el('button','fg-org-open','OPEN'), file=el('input'), status=el('div','fg-org-status');
    sel.setAttribute('aria-label','Organization'); add.title='New organization'; add.setAttribute('aria-label', add.title);
    open.title='Go to this organization'; file.type='file'; file.accept='image/*'; file.style.display='none';
    pick.appendChild(sel); pick.appendChild(add); text.appendChild(name); text.appendChild(tag);
    show.appendChild(logo); show.appendChild(text); show.appendChild(open);
    root.appendChild(pick); root.appendChild(show); root.appendChild(file); root.appendChild(status); host.appendChild(root);
    var chosen=null;
    function current(){ return host.__orgCard===cardId && root.parentNode===host; }
    function fail(what, err){ status.textContent=what+': '+((err && err.message) || err); }
    function paint(){
      sel.innerHTML=''; sel.appendChild(new Option('Choose…',''));
      order.forEach(function(o){ sel.appendChild(new Option(o.name, o.id)); });
      var o=chosen ? cache[chosen] : null;
      sel.value=o ? o.id : '';
      show.style.display=o ? '' : 'none';
      if(!o) return;
      name.textContent=o.name; tag.textContent=o.tagline; tag.style.display=o.tagline ? '' : 'none';
      logo.innerHTML=''; logo.title=o.logo ? 'Change the logo' : 'Add a logo'; logo.setAttribute('aria-label', logo.title);
      if(o.logo){ var img=el('img'); img.src=o.logo; img.alt=''; logo.appendChild(img); } else logo.textContent='LOGO';
    }
    async function choose(id){
      var prev=chosen; chosen=id; status.textContent=''; paint();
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
    sel.addEventListener('change', function(){ choose(sel.value || null); });
    add.addEventListener('click', async function(e){
      e.stopPropagation();
      var n=(window.prompt('Name of the organization')||'').trim(); if(!n) return;
      try{
        var made=await T2TData.createHeader(n, LIST_ID);
        if(!made || !made.id) throw new Error('it was not added');
        await load(); await choose(made.id);
      }catch(err){ fail('Could not add it', err); }
    });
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
