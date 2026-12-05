/* ============================================================
   journal-data.js -- T2T Field Guide - THE JOURNAL'S ONE STORE

   Dec 5 2026 (Larry: "Every note gets today's date, a SUBJECT and CONTENT" ... "Every note goes into the JOURNAL, and you prune it,
   with TRASH as an option too"). A note is a card (ideas.is_note), whether it was written on another card (it lives under that card)
   or straight into the Journal (it stands on no card, so only its writer can see it). Every screen that reads or writes the Journal
   comes through here. Database change: database-changes/2026-12-05 one journal.sql

   Public surface: window.FGJournal  .list()  .add({subject,text,createdAt})  .save(id,{subject,text})  .prune(id,off)  .trash(note)
                   .dateKey(date)
   ============================================================ */
(function(){

  function sb(){ var t=window.T2T; return t && t.sb; }
  async function userId(){
    var s=sb(); if(!s) throw new Error('Not connected.');
    var u=await s.auth.getUser(); var user=u&&u.data&&u.data.user;
    if(!user) throw new Error('Not signed in.');
    return user.id;
  }
  function dateKey(d){ return new Date(d||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); }

  // Entries written in the old Notebook are copied into note cards once, keeping their date. The originals are left where they are.
  async function bringOldEntries(uid){
    var old=await sb().from('journal_notes').select('*').eq('user_id',uid).is('moved_at',null).limit(500);
    if(old.error) throw old.error;
    var rows=old.data||[];
    if(!rows.length) return;
    var copies=rows.map(function(r){
      return { id:r.id, user_id:uid, content_type:'text', storyboard_kind:'IDEA', is_note:true,
        subject:(r.topic||null), text_content:r.note_text||'', created_at:r.created_at };
    });
    var ins=await sb().from('ideas').upsert(copies,{onConflict:'id', ignoreDuplicates:true});
    if(ins.error) throw ins.error;
    var done=await sb().from('journal_notes').update({moved_at:new Date().toISOString()}).in('id',rows.map(function(r){ return r.id; }));
    if(done.error) throw done.error;
  }

  var NOTE_COLS='id,user_id,subject,text_content,cluster_id,created_at,attachments,image_url,journal_off';
  var CARD_COLS='id,cluster_id,subject,text_content,idea_text,content_type';

  function attachmentsOf(r){
    var a=r && r.attachments;
    if(typeof a==='string'){ try{ a=JSON.parse(a); }catch(e){ a=[]; } }
    return Array.isArray(a) ? a : [];
  }
  function cardName(c){
    var nm=String(c.subject||'').trim();
    if(!nm){
      var t=String(c.text_content||c.idea_text||'').trim();
      if(t.charAt(0)==='{'){ try{ var o=JSON.parse(t); t=String((o&&o.title)||'').trim(); }catch(e){} }
      nm=t;
    }
    return nm.length>60 ? nm.slice(0,57)+'…' : nm;
  }
  function isTrashCard(c){
    var nm=(window.IDBand && IDBand.rowName) ? IDBand.rowName(c) : (c.subject||c.text_content);
    return c.content_type==='header' && String(nm||'').trim()==='Trash';
  }

  // Every card above the notes, so a note knows what it is about and whether it (or anything above it) was trashed.
  async function cardsAbove(notes){
    var cards={}, want=notes.map(function(n){ return n.cluster_id; });
    for(var depth=0; depth<30; depth++){
      var ids=want.filter(function(id,i){ return id && !cards[id] && want.indexOf(id)===i; });
      if(!ids.length) break;
      want=[];
      for(var i=0;i<ids.length;i+=150){
        var r=await sb().from('ideas').select(CARD_COLS).in('id',ids.slice(i,i+150));
        if(r.error) throw r.error;
        (r.data||[]).forEach(function(c){ cards[c.id]=c; want.push(c.cluster_id); });
      }
    }
    return cards;
  }

  // The writer's own notes, oldest first. Blank and trashed ones are left out; pruned ones carry off:true.
  async function list(){
    var uid=await userId();
    try{ await bringOldEntries(uid); }catch(e){ console.warn('Journal: old Notebook entries not copied yet', e); }
    var rows=[];
    for(var from=0; from<20000; from+=1000){
      var r=await sb().from('ideas').select(NOTE_COLS).eq('user_id',uid).eq('is_note',true)
        .order('created_at',{ascending:true}).order('id',{ascending:true}).range(from,from+999);
      if(r.error) throw r.error;
      rows=rows.concat(r.data||[]);
      if((r.data||[]).length<1000) break;
    }
    rows=rows.filter(function(n){
      return String(n.subject||'').trim() || String(n.text_content||'').trim() || n.image_url || attachmentsOf(n).length;
    });
    var cards=await cardsAbove(rows);
    var out=[];
    rows.forEach(function(n){
      var names=[], trashed=false, c=cards[n.cluster_id], guard=0;
      while(c && guard++<30){
        if(isTrashCard(c)) trashed=true;
        names.push(cardName(c));
        c=cards[c.cluster_id];
      }
      if(trashed) return;
      out.push({ id:n.id, subject:n.subject||'', text:n.text_content||'', created_at:n.created_at, entry_date:dateKey(n.created_at),
        parentId:n.cluster_id||null, parent:names[0]||'', path:names.join(' '), off:!!n.journal_off,
        attachments:attachmentsOf(n), image_url:n.image_url||'' });
    });
    return out;
  }

  async function add(fields){
    fields=fields||{};
    var uid=await userId();
    var rec={ user_id:uid, content_type:'text', storyboard_kind:'IDEA', is_note:true,
      subject:String(fields.subject||'').trim()||null, text_content:fields.text||'' };
    if(fields.createdAt) rec.created_at=fields.createdAt;
    var ins=await sb().from('ideas').insert(rec).select('id,created_at').single();
    if(ins.error) throw ins.error;
    return { id:ins.data.id, subject:rec.subject||'', text:rec.text_content, created_at:ins.data.created_at, entry_date:dateKey(ins.data.created_at),
      parentId:null, parent:'', path:'', off:false, attachments:[], image_url:'' };
  }

  async function change(id, patch){
    var r=await sb().from('ideas').update(patch).eq('id',id).select('id');
    if(r.error) throw r.error;
    if(!r.data || !r.data.length) throw new Error('This note cannot be changed.');
    if(typeof _sboardPatchRow==='function') _sboardPatchRow(id, patch);
  }
  function save(id, fields){
    return change(id, { subject:String(fields.subject||'').trim()||null, text_content:fields.text||'' });
  }
  // PRUNE: off the Journal, still on its card. prune(id,false) puts it back.
  function prune(id, off){ return change(id, {journal_off:!!off}); }

  // TRASH: the same Trash every card goes to, so it can be taken back out.
  async function trash(note){
    if(window.FGLockRules && FGLockRules.blockedTrash(note.id)) throw new Error('This note is read only.');
    if(!window.T2TData || !T2TData.ensureTrashHeader) throw new Error('Trash is not available on this page.');
    var trashId=await T2TData.ensureTrashHeader();
    await change(note.id, {cluster_id:trashId});
    // The card it was written on stops showing its pencil when its last note goes.
    if(note.parentId){
      var left=await sb().from('ideas').select('id,subject,text_content').eq('cluster_id',note.parentId).eq('is_note',true);
      if(!left.error && !(left.data||[]).some(function(n){ return String(n.subject||'').trim() || String(n.text_content||'').trim(); })){
        await sb().from('ideas').update({adds_notes:false}).eq('id',note.parentId);
        if(typeof _sboardPatchRow==='function') _sboardPatchRow(note.parentId, {adds_notes:false});
      }
    }
    if(typeof renderSeaBoard==='function') renderSeaBoard(true);
  }

  window.FGJournal={ list:list, add:add, save:save, prune:prune, trash:trash, dateKey:dateKey };
})();
