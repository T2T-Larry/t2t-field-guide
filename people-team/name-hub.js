/* NAME -- double-click your own name in the upper left corner, from anywhere (Nov 27 2026, Larry: "Click name in the upper left corner to access
   personal data as a FUNCTION not a feature").
   Dec 6 2026 (Larry): "Consolidate Contact, Teams & NEWS with My Info into PERSONAL INFORMATION, leaving sign out at the bottom." The in-between hub is gone:
   the double-click opens PERSONAL INFORMATION (people-team/personnel-page.js, opened on yourself) -- name, contact, organization and logo, TEAMS, NEWS, Sign Out.

   "FROM ANYWHERE": the name is found by where it sits on screen, so it also works while a card is open over the board (the dimmed layer would
   otherwise take the click and close the card).
   Public surface: window.T2TNameHub  .open()  .close() */
(function(){
  var NAMES='.sc-traveler-eyebrow, .bb-traveler-eyebrow, #sz-member-watermark';

  function member(){ return (window.T2T && window.T2T.getMember && window.T2T.getMember()) || {}; }
  function sb(){ return window.T2T && window.T2T.sb; }

  // ---- finding the name ------------------------------------------------------------------------------------------------------
  function shown(el){
    if(!String(el.textContent||'').trim() || !el.getClientRects().length) return false;
    return getComputedStyle(el).visibility!=='hidden';
  }
  function nameAt(x,y){
    var all=document.querySelectorAll(NAMES);
    for(var i=0;i<all.length;i++){
      if(!shown(all[i])) continue;
      var r=all[i].getBoundingClientRect();
      if(x>=r.left-4 && x<=r.right+4 && y>=r.top-4 && y<=r.bottom+4) return all[i];
    }
    return null;
  }
  // The name itself, what it sits in, or a layer covering the whole screen (the dimmed backdrop behind an open card).
  // Anything smaller lying over that corner is its own control and keeps its own clicks.
  function hit(e){
    var t=e.target, n=nameAt(e.clientX, e.clientY);
    if(!n || !t || !t.getBoundingClientRect) return null;
    if(n===t || n.contains(t) || t.contains(n)) return n;
    var r=t.getBoundingClientRect();
    return (r.width>=window.innerWidth-2 && r.height>=window.innerHeight-2) ? n : null;
  }
  // A single click there does nothing else, so the card underneath stays open for the second click.
  ['pointerdown','mousedown','click'].forEach(function(type){
    window.addEventListener(type, function(e){
      if(!hit(e)) return;
      e.stopPropagation();
      if(type==='mousedown') e.preventDefault();   // no text highlighting on the second click
    }, true);
  });
  window.addEventListener('dblclick', function(e){
    if(!hit(e)) return;
    e.stopPropagation(); e.preventDefault();
    open();
  }, true);

  // ---- hover ------------------------------------------------------------------------------------------------------------------
  // Dec 13 2026, Larry: "hover doesn't work on member name". When Personal Information's Info is set to Hover (its Gear), resting on the name
  // shows that description, on every board. The name is read fresh each time, so a changed choice holds at once.
  async function hoverInfo(el){
    var IF=window.T2TInfoFlag; if(!IF || !IF.peek || !window.matchMedia('(hover: hover)').matches) return;
    var page=null; try{ page=await IF.pageInfo('PERSONAL INFORMATION'); }catch(e){ return; }
    if(!page) return;
    var want=page.on && IF.lookOf(page.row)==='hover';
    el.classList.toggle('fg-info-peekwords', want);
    if(!want) return;
    el.setAttribute('data-info-id', page.row.id); el.setAttribute('data-info-title', 'PERSONAL INFORMATION');
    if(el.matches(':hover') && !document.getElementById('t2t-personnel')) IF.peek(el);
  }
  window.addEventListener('mouseover', function(e){
    var el=e.target && e.target.closest ? e.target.closest(NAMES) : null;
    if(el && !(e.relatedTarget && el.contains(e.relatedTarget))) hoverInfo(el);
  });

  // ---- the page ---------------------------------------------------------------------------------------------------------------
  function injectStyle(){
    if(document.getElementById('t2t-name-hub-style')) return;
    var st=document.createElement('style'); st.id='t2t-name-hub-style';
    st.textContent=NAMES.split(',').map(function(s){ return s.trim(); }).join(',')+'{cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation}'
      +'#sz-member-watermark{pointer-events:auto}';
    document.head.appendChild(st);
  }
  function close(){ var el=document.getElementById('t2t-personnel'); if(el) el.remove(); }
  function open(){ injectStyle(); if(window.FGGearHub) FGGearHub.close(); openCard(); }

  // ---- the doors --------------------------------------------------------------------------------------------------------------
  // One save for the name: the database keeps the parts and the display name (members + profile); then every name on screen follows.
  var LABELS='#jcov-member-name, #bb-traveler-name, .sc-traveler-eyebrow, .bb-traveler-eyebrow, #sz-member-watermark';
  async function saveName(p){
    var r=await sb().rpc('update_member_name', { p_prefix:p.prefix, p_first:p.first, p_middle:p.middle, p_last:p.last, p_suffix:p.suffix, p_display:p.display, p_aka:p.aka });
    if(r.error) throw r.error;
    var shown=r.data, m=member();
    m.display_name=shown;
    try{ localStorage.setItem('t2t_display_name', shown); }catch(e){}
    document.querySelectorAll(LABELS).forEach(function(el){ if(String(el.textContent||'').trim()) el.textContent=shown; });
    return shown;
  }
  var _opening=false;
  async function openCard(){
    if(_opening || !window.T2TPersonnel || !sb()) return;
    _opening=true;
    try{
      var u=(await sb().auth.getUser()).data.user;
      if(!u) throw new Error('Not signed in.');
      var r=await sb().from('members').select('user_id,name,email,phone,name_prefix,name_first,name_middle,name_last,name_suffix,name_aka').eq('user_id', u.id).maybeSingle();
      if(r.error) throw r.error;
      var me=r.data || {};
      window.T2TPersonnel.open({
        person:{ user_id:u.id, name:me.name || member().display_name, email:me.email || u.email, phone:me.phone, is_member:true,
                 nameParts:{ prefix:me.name_prefix, first:me.name_first, middle:me.name_middle, last:me.name_last, suffix:me.name_suffix, aka:me.name_aka } },
        sb:sb(),
        saveName:saveName,
        saveContact:async function(uid, phone, email){
          if(typeof _csSaveContact==='function') return _csSaveContact(uid, phone, email);   // the one contact save (storyboard/idea-storyboard-people.js)
          var s=await sb().rpc('update_member_contact', { p_user_id:uid, p_phone:phone, p_email:email });
          if(s.error) throw s.error;
        }
      });
    }catch(err){ alert('Your Personal Card did not open: '+((err && err.message) || 'something went wrong')); }
    _opening=false;
  }

  injectStyle();
  window.T2TNameHub={ open:open, close:close };
})();
