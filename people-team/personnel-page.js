/* personnel-page.js -- the PERSONAL CARD page, first built as the Personnel Page (Oct 31 2026, Larry).
   Nov 27 2026: it also opens on yourself from the name hub (people-team/name-hub.js). With no cfg.topicId there is no team to leave, so no (-).
   Double-click a name in the TEAM selector and this opens: name, contact info (phone, email),
   every team the person takes part in (and whether they are PRIMARY there), the NEWS fields
   (Needs, Expectations, Wants, Strong opinions), and the (-) Remove from team.
   Larry: "what if the (-) is on the Personnel page, keeping the team selector clean looking?"
   Larry: "Personnel Page needs to show all the teams for which the person is participating and if they are PRIMARY."

   window.T2TPersonnel.open(cfg)
     cfg.person   {user_id, name, email, phone, is_member}
     cfg.sb       the page's authenticated Supabase client
     cfg.topicId  the topic on screen (Remove acts here)
     cfg.headers  [{id, subject}] the headers on screen (a PRIMARY there needs a replacement first)
     cfg.getRow   (id) -> the in-memory idea row (for assignPrimaryDirect)
     cfg.members  () -> Promise<[{user_id,name,email,is_member}]>  replacement candidates
     cfg.saveContact (uid, phone, email) -> Promise
     cfg.assignPrimary (row, uid) -> Promise<{ok,msg}>
     cfg.onChanged () -> void   the team changed; redraw
   Dec 6 2026 (Larry): titled PERSONAL INFORMATION. TEAMS is a button that opens its own popup. On yourself (cfg.saveName given) the name is
   editable in parts (Prefix, First, Middle, Last, Suffix, Also known as) plus one Display name, which is what shows in the upper left and in team lists.
     cfg.saveName (parts) -> Promise<string>  saves the parts and returns the display name
   Dec 6 2026 (Larry): "Consolidate Contact, Teams & NEWS with My Info into PERSONAL INFORMATION, leaving sign out at the bottom." On yourself this one page
   also holds Organization + Logo (people-team/member-identity.js) and Sign Out set apart at the bottom; the hub in between is gone (name-hub.js opens this directly).
   NEWS is stored in card_roles (needs, expectations, desires = Wants, strong_opinions) on the person's
   "home" row: their oldest PRIMARY seat, else their oldest seat. No new tables or columns. */
(function(){
  'use strict';
  function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  var ROLE_WORD={primary:'PRIMARY',team:'Team',stakeholder:'Stakeholder',cast_member:'Cast'};

  async function loadSeats(sb, uid){
    var rs=await sb.from('card_roles').select('id,card_id,role,is_key,needs,expectations,desires,strong_opinions,title,notes,created_at')
      .eq('card_type','idea').eq('user_id',uid).order('created_at',{ascending:true});
    var seats=rs.data||[];
    var ids=seats.map(function(s){ return s.card_id; });
    var names={};
    for(var i=0;i<ids.length;i+=100){
      var r=await sb.from('ideas').select('id,subject,text_content').in('id',ids.slice(i,i+100));
      // A card's name is its SUBJECT; older cards carry it in CONTENT.
      (r.data||[]).forEach(function(x){ names[x.id]=String(x.subject||'').trim() || String(x.text_content||'').trim().split('\n')[0].slice(0,80); });
    }
    // A seat whose card did not come back (deleted, or not open to this viewer) is counted, not listed.
    seats.forEach(function(s){ s.hidden=!(s.card_id in names); s.subject=names[s.card_id]||'(untitled card)'; });
    return seats;
  }
  function homeSeat(seats){
    return seats.filter(function(s){ return s.role==='primary'; })[0] || seats[0] || null;
  }

  function open(cfg){
    var old=document.getElementById('t2t-personnel'); if(old) old.remove();
    var P=cfg.person, sb=cfg.sb;
    var ov=document.createElement('div');
    ov.id='t2t-personnel';
    ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
    var box=document.createElement('div');
    box.style.cssText='background:#fff;color:#1c1c1c;border-radius:12px;max-width:560px;width:100%;max-height:92vh;overflow-y:auto;padding:18px 20px;font-family:inherit;box-shadow:0 10px 40px rgba(0,0,0,.35)';
    ov.appendChild(box);
    FGPopup.over(ov, function(){ close(); });
    function close(){
      ov.remove(); document.removeEventListener('keydown',onKey,true); document.removeEventListener('fg-card-saved',onCardSaved); document.removeEventListener('fg-info-changed',paintInfo); document.removeEventListener('fg-features-changed',paintInfo);
      if(window.FGGearHub) FGGearHub.close();
      window.T2TPersonnel.close=null;
    }
    window.T2TPersonnel.close=close;
    // Dec 15 2026 (card "Make the Personal Information page follow its Color and Text choices"): this page now wears the choices made in its Gear.
    // TEXT SIZE (the screen setting): every font size here is scaled by --fg-text-scale, the same way the boards do it.
    function scaleText(root){
      var els=root.querySelectorAll('[style*="font-size"]');
      for(var i=0;i<els.length;i++){
        var m=/^(\d+(?:\.\d+)?)px$/.exec(els[i].style.fontSize||'');
        if(m) els[i].style.fontSize='calc('+m[1]+'px * var(--fg-text-scale,1))';
      }
    }
    // COLOR: the page card's color (its own, else the one it inherits) tints the page; TEXT: its Bold / Italic choices dress the title.
    var lookRow=null;
    function tint(hex){   // a pale wash of the chosen color, so the dark text always stays readable
      var m=/^#([0-9a-f]{6})$/i.exec(hex||''); if(!m) return '';
      var n=parseInt(m[1],16), r=n>>16&255, g=n>>8&255, b=n&255;
      function mix(c){ return Math.round(c*0.22+255*0.78); }
      return 'rgb('+mix(r)+','+mix(g)+','+mix(b)+')';
    }
    function paintLook(){
      var C=window.T2TColorLook, L=window.T2TSubjectLook;
      if(C && lookRow){ var col=''; try{ col=C.effective(lookRow)||''; }catch(e){} box.style.background=tint(col)||'#fff'; box.style.borderTop=col?('6px solid '+col):''; }
      var t=box.querySelector('#pp-title');
      if(t && L && lookRow){ try{ L.paint(t, lookRow); }catch(e){} }
    }
    function onCardSaved(e){ var d=e && e.detail; if(lookRow && d && d.id===lookRow.id){ if(d.item) lookRow=d.item; paintLook(); } }
    document.addEventListener('fg-card-saved',onCardSaved);
    // The ⓘ beside the page's title, when Info is switched on in this page's Gear (controls/info-flag.js).
    var INFO_NAME='PERSONAL INFORMATION';
    async function paintInfo(){
      var IF=window.T2TInfoFlag, head=box.querySelector('#pp-head'); if(!IF || !head || !cfg.saveName) return;
      var page=null; try{ page=await IF.pageInfo(INFO_NAME); }catch(e){ return; }
      if(!page || !head.isConnected) return;
      if(page.row){ lookRow=page.row; paintLook(); }
      var gear=box.querySelector('#pp-gear'); if(gear) gear.style.display=page.mine?'':'none';
      head.innerHTML='<span>'+INFO_NAME+'</span> '+(page.on ? IF.markHTML(14, page.row.id, INFO_NAME, IF.lookOf(page.row)) : '');
    }
    document.addEventListener('fg-info-changed',paintInfo);
    document.addEventListener('fg-features-changed',paintInfo);
    function onKey(e){ if(e.key==='Escape' && !document.querySelector('.fg-gh-pw')){ e.stopPropagation(); close(); } }   // an open Gear popup closes first
    document.addEventListener('keydown',onKey,true);
    document.body.appendChild(ov);

    var FIELD='width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:6px;padding:6px 8px;font:inherit;font-size:14px;color:#1c1c1c;background:#fff';
    var LBL='display:block;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.7;margin:10px 0 3px';

    async function draw(){
      box.innerHTML='<div style="opacity:.6">Loading…</div>';
      var seats=[]; try{ seats=await loadSeats(sb,P.user_id); }catch(e){}
      var home=homeSeat(seats);
      var primaries=seats.filter(function(s){ return s.role==='primary'; });
      var listed=seats.filter(function(s){ return !s.hidden; }), unseen=seats.length-listed.length;
      var teamsHtml=seats.length ? listed.map(function(s){
        var isP=s.role==='primary';
        var word=isP?'PRIMARY':(s.is_key?'Key Stakeholder':(ROLE_WORD[s.role]||s.role));
        return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid #eee;font-size:14px">'
          +'<span style="'+(isP?'font-weight:800':'')+'">'+esc(s.subject)+'</span>'
          +'<span style="white-space:nowrap;font-size:12px;'+(isP?'font-weight:800;color:#8a5a00':'opacity:.65')+'">'+esc(word)+'</span></div>';
      }).join('') : '<div style="opacity:.6;font-size:14px">Not on any card yet.</div>';
      if(unseen) teamsHtml+='<div style="opacity:.6;font-size:13px;padding:5px 0">'+unseen+(listed.length?' more':'')+(unseen===1?' is on a card':' are on cards')+' that can\u2019t be opened here.</div>';

      var N=P.nameParts||{}, canName=!!cfg.saveName;
      var nameHtml=canName
        ? '<label style="'+LBL+'">Name</label>'
          +'<div style="display:grid;grid-template-columns:70px 1fr 1fr;gap:6px">'
          +'<input id="pp-n-pre" placeholder="Prefix" aria-label="Prefix" style="'+FIELD+'" value="'+esc(N.prefix||'')+'">'
          +'<input id="pp-n-first" placeholder="First" aria-label="First name" style="'+FIELD+'" value="'+esc(N.first||'')+'">'
          +'<input id="pp-n-mid" placeholder="Middle" aria-label="Middle name" style="'+FIELD+'" value="'+esc(N.middle||'')+'"></div>'
          +'<div style="display:grid;grid-template-columns:1fr 90px;gap:6px;margin-top:6px">'
          +'<input id="pp-n-last" placeholder="Last" aria-label="Last name" style="'+FIELD+'" value="'+esc(N.last||'')+'">'
          +'<input id="pp-n-suf" placeholder="Suffix" aria-label="Suffix" style="'+FIELD+'" value="'+esc(N.suffix||'')+'"></div>'
          +'<label style="'+LBL+'">Display name (shows in the upper left)</label><input id="pp-n-disp" style="'+FIELD+'" value="'+esc(P.name||'')+'">'
          +'<label style="'+LBL+'">Also known as</label><input id="pp-n-aka" placeholder="Former name, nickname" style="'+FIELD+'" value="'+esc(N.aka||'')+'">'
        : '';

      var MI=window.T2TMemberIdentity, mem=(MI&&window.T2T&&window.T2T.getMember&&window.T2T.getMember())||{};
      var canOrg=canName && !!MI;
      var orgHtml=canOrg
        ? '<label style="'+LBL+'">Organization (optional)</label><input id="pp-org" maxlength="80" placeholder="e.g. Thoughts to Things" style="'+FIELD+'" value="'+esc(mem.org_name||'')+'">'
          +'<label style="'+LBL+'">Logo (optional)</label>'
          +'<div style="display:flex;align-items:center;gap:10px"><div style="width:56px;height:56px;border:1.5px dashed #c9c9c9;border-radius:8px;display:flex;align-items:center;justify-content:center;background:#fafafa;overflow:hidden;flex-shrink:0">'
          +(mem.logo_url?'<img src="'+esc(mem.logo_url)+'" alt="" style="max-width:100%;max-height:100%">':'<span style="font-size:11px;color:#aaa">none</span>')+'</div>'
          +'<div style="display:flex;flex-direction:column;gap:4px"><button type="button" id="pp-logo-pick" style="padding:6px 12px;border:1.5px solid #999;border-radius:8px;background:#fff;cursor:pointer;font-size:13px">Choose logo…</button>'
          +(mem.logo_url?'<button type="button" id="pp-logo-rm" style="padding:2px 12px;border:none;background:none;cursor:pointer;font-size:12px;color:#a8332a;text-align:left">Remove logo</button>':'')+'</div>'
          +'<input type="file" id="pp-logo-file" accept="image/*" style="display:none"></div>'
        : '';
      var footHtml=canName
        ? '<div style="border-top:1.5px solid #ddd;margin-top:18px;padding-top:12px;text-align:center;position:relative;min-height:36px"><button type="button" id="pp-gear" title="Settings" aria-label="Settings" style="display:none;position:absolute;right:0;top:12px;border:1.5px solid #999;background:#fff;color:#1c1c1c;border-radius:8px;width:36px;height:36px;font-size:19px;line-height:1;cursor:pointer">&#9881;&#65038;</button><button type="button" id="pp-signout" style="border:1.5px solid #b8544a;color:#a8332a;background:#fff;border-radius:8px;padding:8px 22px;font:inherit;font-size:14px;font-weight:700;cursor:pointer">Sign Out</button></div>'
        : '';

      box.innerHTML=
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">'
        +'<div><div id="pp-head" style="font-size:11px;font-weight:700;letter-spacing:.12em;opacity:.6"><span>PERSONAL INFORMATION</span></div>'
        +'<div id="pp-title" style="font-size:22px;font-weight:800">'+esc(P.name||P.email||'(unnamed)')+'</div>'
        +'<div style="font-size:12px;opacity:.65">'+(primaries.length?('PRIMARY on '+primaries.length+' card'+(primaries.length>1?'s':'')+' · '):'')+'on '+seats.length+' card'+(seats.length===1?'':'s')+'</div></div>'
        +'<button type="button" id="pp-x" style="border:0;background:none;font-size:22px;cursor:pointer;color:#555" aria-label="Close">×</button></div>'
        +nameHtml
        +'<label style="'+LBL+'">Phone</label><input id="pp-phone" style="'+FIELD+'" value="'+esc(P.phone||'')+'">'
        +'<label style="'+LBL+'">Email</label><input id="pp-email" style="'+FIELD+'" value="'+esc(P.email||'')+'">'
        +orgHtml
        +'<div style="margin-top:12px"><button type="button" id="pp-teams" style="border:1.5px solid #1a3a5c;color:#1a3a5c;background:#fff;border-radius:6px;padding:6px 14px;font-weight:700;cursor:pointer">TEAMS ('+listed.length+')</button></div>'
        +'<div style="margin-top:14px;font-size:13px;font-weight:800;letter-spacing:.1em">NEWS</div>'
        +'<label style="'+LBL+'">Needs</label><textarea id="pp-needs" rows="2" style="'+FIELD+'">'+esc(home&&home.needs||'')+'</textarea>'
        +'<label style="'+LBL+'">Expectations</label><textarea id="pp-exp" rows="2" style="'+FIELD+'">'+esc(home&&home.expectations||'')+'</textarea>'
        +'<label style="'+LBL+'">Wants</label><textarea id="pp-wants" rows="2" style="'+FIELD+'">'+esc(home&&home.desires||'')+'</textarea>'
        +'<label style="'+LBL+'">Strong opinions</label><textarea id="pp-opin" rows="2" style="'+FIELD+'">'+esc(home&&home.strong_opinions||'')+'</textarea>'
        +'<div id="pp-msg" style="display:none;margin-top:10px;padding:6px 9px;border-radius:5px;font-size:13px;font-weight:700"></div>'
        +'<div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;gap:10px">'
        +(cfg.topicId?'<button type="button" id="pp-remove" title="Remove from team" style="border:1px solid #a3372b;color:#a3372b;background:#fff;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer">(−) Remove from team</button>':'<span></span>')
        +'<button type="button" id="pp-save" style="border:0;background:#2d6a4f;color:#fff;border-radius:6px;padding:7px 18px;font-weight:700;cursor:pointer">Save</button></div>'
        +'<div id="pp-replace"></div>'+footHtml;

      scaleText(box); paintLook();
      var $=function(id){ return box.querySelector('#'+id); };
      function say(t,bad){ var m=$('pp-msg'); m.style.display=t?'block':'none'; m.textContent=t||''; m.style.background=bad?'#a3372b':'#2d6a4f'; m.style.color='#fff'; }
      $('pp-x').onclick=close;
      if($('pp-gear')) $('pp-gear').onclick=function(){ if(window.T2TInfoFlag) T2TInfoFlag.pageGear(INFO_NAME, 'Personal Information', this).catch(function(e){ console.error('Settings: ', e); }); };
      paintInfo();

      if($('pp-signout')) $('pp-signout').onclick=function(){ if(window.T2TSettingsMenu) window.T2TSettingsMenu.confirmSignOut(close); };
      if($('pp-logo-pick')){
        $('pp-logo-pick').onclick=function(){ $('pp-logo-file').click(); };
        $('pp-logo-file').onchange=async function(e){
          var f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return;
          try{ say('Uploading logo…',false); await MI.uploadLogoFile(f); await draw(); say('Logo saved.',false); }
          catch(err){ say('Couldn\u2019t save the logo: '+((err&&err.message)||err),true); }
        };
      }
      if($('pp-logo-rm')) $('pp-logo-rm').onclick=async function(){
        try{ await MI.removeLogo(); await draw(); say('Logo removed.',false); }
        catch(err){ say('Couldn\u2019t remove the logo: '+((err&&err.message)||err),true); }
      };

      // TEAMS: its own popup, on top of this page.
      $('pp-teams').onclick=function(){
        var tov=document.createElement('div');
        tov.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;padding:12px';
        var tb=document.createElement('div');
        tb.style.cssText='background:#fff;color:#1c1c1c;border-radius:12px;max-width:460px;width:100%;max-height:80vh;overflow-y:auto;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.35);font-family:inherit';
        tb.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:13px;font-weight:800;letter-spacing:.12em">TEAMS</div>'
          +'<button type="button" id="pp-tx" style="border:0;background:none;font-size:22px;cursor:pointer;color:#555" aria-label="Close">×</button></div>'+teamsHtml;
        tov.appendChild(tb);
        function tclose(){ tov.remove(); document.removeEventListener('keydown',tkey,true); }
        function tkey(e){ if(e.key==='Escape'){ e.stopPropagation(); tclose(); } }
        document.addEventListener('keydown',tkey,true);
        tov.addEventListener('click',function(e){ e.stopPropagation(); if(e.target===tov) tclose(); });
        tb.querySelector('#pp-tx').onclick=tclose;
        document.body.appendChild(tov);
      };

      $('pp-save').onclick=async function(){
        try{
          if(canName){
            var parts={ prefix:$('pp-n-pre').value, first:$('pp-n-first').value, middle:$('pp-n-mid').value, last:$('pp-n-last').value,
                        suffix:$('pp-n-suf').value, display:$('pp-n-disp').value, aka:$('pp-n-aka').value };
            // Typing parts without touching Display name rebuilds it; a Display name you typed yourself is kept.
            if($('pp-n-disp').value.trim()===String(P.name||'').trim() && partsChanged(parts)) parts.display='';
            var shown=await cfg.saveName(parts);
            P.name=shown; P.nameParts={ prefix:parts.prefix.trim(), first:parts.first.trim(), middle:parts.middle.trim(), last:parts.last.trim(), suffix:parts.suffix.trim(), aka:parts.aka.trim() };
            $('pp-title').textContent=shown; $('pp-n-disp').value=shown;
          }
          if($('pp-org') && $('pp-org').value.trim()!==String(mem.org_name||'').trim()) await MI.saveOrgName($('pp-org').value);
          var ph=$('pp-phone').value.trim(), em=$('pp-email').value.trim();
          if(ph!==(P.phone||'') || em!==(P.email||'')){
            await cfg.saveContact(P.user_id, ph, em); P.phone=ph; P.email=em;
          }
          if(home){
            var u=await sb.from('card_roles').update({ needs:$('pp-needs').value, expectations:$('pp-exp').value, desires:$('pp-wants').value, strong_opinions:$('pp-opin').value }).eq('id',home.id);
            if(u.error) throw u.error;
          } else if($('pp-needs').value||$('pp-exp').value||$('pp-wants').value||$('pp-opin').value){
            say('NEWS notes are kept on a card seat. Put them on a card first, then save.',true); return;
          }
          say('Saved.',false);
        }catch(e){ say('Could not save: '+((e&&e.message)||'something went wrong'),true); }
      };

      function partsChanged(n){
        return ['prefix','first','middle','last','suffix'].some(function(k){ return String(n[k]||'').trim()!==String(N[k]||'').trim(); });
      }

      if($('pp-remove')) $('pp-remove').onclick=async function(){
        // Headers on screen where this person is PRIMARY need a replacement first.
        var heads=(cfg.headers||[]).concat([{id:cfg.topicId,subject:'this topic'}]);
        var held=heads.filter(function(h){ return h.id && primaries.some(function(s){ return s.card_id===h.id; }); });
        var seen={}; held=held.filter(function(h){ if(seen[h.id]) return false; seen[h.id]=true; return true; });
        var wrap=$('pp-replace');
        if(!held.length){ await finish(); return; }
        var pool=[]; try{ pool=(await cfg.members())||[]; }catch(e){}
        pool=pool.filter(function(m){ return m.user_id && String(m.user_id)!==String(P.user_id); });
        wrap.innerHTML='<div style="margin-top:14px;padding:10px;border:1px solid #a3372b;border-radius:8px">'
          +'<div style="font-weight:800;margin-bottom:6px">'+esc(P.name||'They')+' is PRIMARY here. Pick who takes over:</div>'
          +held.map(function(h){
            return '<div style="margin:6px 0;font-size:14px">'+esc(h.subject||'(header)')+'<select data-h="'+esc(h.id)+'" style="'+FIELD+';margin-top:3px"><option value="">Choose a new PRIMARY…</option>'
              +pool.map(function(m){ return '<option value="'+esc(m.user_id)+'">'+esc(m.name||m.email)+'</option>'; }).join('')+'</select></div>';
          }).join('')
          +'<button type="button" id="pp-go" style="margin-top:6px;border:0;background:#a3372b;color:#fff;border-radius:6px;padding:6px 14px;font-weight:700;cursor:pointer">Replace and remove</button></div>';
        wrap.querySelector('#pp-go').onclick=async function(){
          var sels=wrap.querySelectorAll('select[data-h]');
          for(var i=0;i<sels.length;i++){ if(!sels[i].value){ say('Choose a new PRIMARY for every header listed.',true); return; } }
          for(var j=0;j<sels.length;j++){
            var row=cfg.getRow(sels[j].getAttribute('data-h'));
            if(!row){ say('Could not find that header on screen.',true); return; }
            var res=await cfg.assignPrimary(row, sels[j].value);
            if(res && res.ok===false){ say(res.msg||'Could not change the PRIMARY.',true); return; }
          }
          await finish();
        };
      };

      async function finish(){
        try{
          // After a replacement the old PRIMARY stays on as a Key Stakeholder; set_level_role 'remove' clears the non-primary seat.
          var r=await sb.rpc('set_level_role',{p_level:cfg.topicId,p_user:P.user_id,p_role:'remove'});
          if(r.error) throw r.error;
          if(cfg.onChanged) cfg.onChanged();
          close();
        }catch(e){ say('Could not remove: '+((e&&e.message)||'something went wrong'),true); }
      }
    }
    draw();
  }

  window.T2TPersonnel={ open:open, loadSeats:loadSeats, homeSeat:homeSeat };
})();
