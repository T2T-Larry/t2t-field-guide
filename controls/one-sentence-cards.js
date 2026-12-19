/* ONE SENTENCE PER CARD -- the one place the rule lives. Dec 11 2026 (Larry: "This is a rule for every card input. No more than a single sentence per card!").
   Whenever words are saved onto an ordinary text card (a subber) or a header's Contents (Dec 11 2026, Larry: it applies to headers too) and they hold more than one sentence, the first sentence stays on the card and every
   further sentence becomes its own new subber, filed right after it under the same header. The member's words are never cut: each sentence is kept whole.
   A header's extra sentences become subbers INSIDE that header. NOT touched: NOTES (a note is meant to hold more), the top card of a tree, links, pictures, and tasks.
   Public surface: window.FGOneSentence
     .split(text)            -> the sentences, in order (one item when there is only one)
     .applies(item)          -> true when this kind of card follows the rule
     .addAfter(item, rest)   -> makes one new subber per sentence in `rest`, filed after `item`; resolves to the new rows
     .row(rec)               -> for a card about to be CREATED from typed words: { first, rest } so the caller saves `first` and calls addAfter with `rest` */
(function(){
  // Words that end in a full stop without ending the sentence.
  var KEEP_TOGETHER=/(?:^|[\s(])(?:e\.g|i\.e|etc|vs|approx|dr|mr|mrs|ms|prof|st|no|inc|co|ltd|a\.m|p\.m|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.$|(?:^|[\s(])[A-Za-z]\.$|(?:^|\s)\d+\.$/i;

  function split(text){
    var src=String(text==null?'':text).replace(/\r/g,'').trim();
    if(!src) return [];
    var out=[];
    // Each line is its own thing first, then each line is cut where a sentence ends and a new one begins.
    src.split(/\n+/).forEach(function(line){
      line=line.trim(); if(!line) return;
      // Dec 19 2026: this used a "look behind" pattern, which Safari before 16.4 cannot even read -- one such pattern stops the
      // WHOLE bundle from loading there. Same cut, written without it: mark each sentence end, then split on the marks.
      var pieces=line.replace(/([.!?]["')\]”’]?)\s+(?=["'(“‘\[]?[A-Z0-9])/g,'$1\u0001').split('\u0001');
      var cur='';
      pieces.forEach(function(p){
        cur=cur ? cur+' '+p : p;
        if(!KEEP_TOGETHER.test(cur.trim())){ out.push(cur.trim()); cur=''; }
      });
      if(cur.trim()) out.push(cur.trim());
    });
    return out;
  }

  function applies(item){
    if(!item) return false;
    if(item.is_note || item.content_type==='link' || item.content_type==='image') return false;
    if(item.content_type==='header') return !!item.cluster_id;   // a header under a topic follows the rule; the top card of a tree (a topic's own name) does not
    return item.content_type==='text';
  }

  var done={};
  function sb(){ return window.T2T && window.T2T.sb; }
  function siblingIds(clusterId){
    var rows=(typeof _sboardAllRowsById!=='undefined') ? _sboardAllRowsById : {};
    return Object.keys(rows).map(function(k){ return rows[k]; })
      .filter(function(r){ return r && String(r.cluster_id||'')===String(clusterId||'') && !r.trashed_at; })
      .sort(function(a,b){ return (a.sort_order||0)-(b.sort_order||0); })
      .map(function(r){ return r.id; });
  }

  async function addAfter(item, rest){
    rest=(rest||[]).filter(function(s){ return String(s||'').trim(); });
    var s=sb(); if(!s || !item || !rest.length) return [];
    // The same words can reach here twice for one card (Enter saves it, then the card closing saves what is still typed). Once is enough.
    var key=item.id+'|'+rest.join('\u0001');
    if(done[key]) return [];
    done[key]=true;
    var me=await s.auth.getUser(); var uid=me && me.data && me.data.user ? me.data.user.id : item.user_id;
    var now=Date.now();
    var inside=(item.content_type==='header');   // a header's extra sentences go INSIDE it as subbers; a subber's go right after it
    var recs=rest.map(function(sentence,i){
      return { user_id:uid, content_type:'text', text_content:sentence, cluster_id:(inside ? item.id : (item.cluster_id||null)),
               project_id:item.project_id||null, topic_scope_id:item.topic_scope_id||null, storyboard_kind:item.storyboard_kind||null,
               heart_count:(window.T2TWish ? T2TWish.newHeart() : 0),
               sort_order:(inside ? i : (item.sort_order||0)), created_at:new Date(now+i+1).toISOString() };
    });
    var ins=await s.from('ideas').insert(recs).select();
    if(ins.error){ console.error('One sentence per card: the extra sentences were not filed', ins.error); throw ins.error; }
    var made=(ins.data||[]).slice().sort(function(a,b){ return String(a.created_at)<String(b.created_at)?-1:1; });
    made.forEach(function(r){ if(typeof _sboardAddRow==='function') _sboardAddRow(r); });
    // File them straight after the card that held them, keeping the rest of the line where it was.
    try{
      if(!inside && typeof _sboardSaveOrder==='function'){
        var ids=siblingIds(item.cluster_id).filter(function(id){ return made.every(function(m){ return m.id!==id; }); });
        var at=ids.indexOf(item.id); if(at<0) at=ids.length-1;
        var next=ids.slice(0,at+1).concat(made.map(function(m){ return m.id; }), ids.slice(at+1));
        await _sboardSaveOrder(next);
      }
    }catch(e){ console.warn('One sentence per card: could not set the order', e); }
    return made;
  }


  // ---------- LONG PASTES (Dec 11 2026, Larry: "should they be able to attach it rather than make a plethora of cards?" -- the limit is 5) ----------
  // Up to LIMIT sentences are split into cards without a word. More than that, the member is asked what they want: keep it whole as a NOTE (attached),
  // REVIEW it in Document Decomposition (the review screen before anything is saved), or CANCEL and keep typing.
  var LIMIT=5, asking=null;
  function ask(count){
    if(asking) return asking;
    asking=new Promise(function(resolve){
      var dim=document.createElement('div');
      dim.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center';
      var box=document.createElement('div');
      box.style.cssText='background:#fff;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.3);padding:18px 20px;max-width:340px;font-family:inherit;text-align:center;color:#1a3a5c';
      box.innerHTML='<div style="font-weight:700;font-size:15px;margin-bottom:6px">That is '+count+' sentences</div>'
        +'<div style="font-size:12px;font-style:italic;color:#6a7a8a;margin-bottom:12px">One sentence per card. What should happen to the rest?</div>';
      function pick(v){ return function(e){ e.stopPropagation(); dim.remove(); asking=null; resolve(v); }; }
      [['note','Attach it whole as a Note','#1a3a5c','#fff'],['review','Review and split it into cards','#e8f1fa','#1a3a5c'],['cancel','Cancel, keep typing','#fff','#7a8a99']].forEach(function(b){
        var el=document.createElement('button'); el.type='button'; el.textContent=b[1];
        el.style.cssText='display:block;width:100%;margin:6px 0 0;padding:9px 10px;border-radius:8px;border:1px solid #1a3a5c;background:'+b[2]+';color:'+b[3]+';font:inherit;font-size:12px;font-weight:700;cursor:pointer';
        el.addEventListener('click', pick(b[0])); box.appendChild(el);
      });
      dim.addEventListener('click', function(e){ if(e.target===dim) pick('cancel')(e); });
      dim.appendChild(box); document.body.appendChild(dim);
    });
    return asking;
  }

  // The ONE entry every card input uses. ctx.header = this card is (or is becoming) a header; ctx.quiet = no question (the card is closing): a long paste is kept whole as a Note.
  // Returns { cancel } or { text, extras, note, noteInside, reviewText }:
  //   text = what this card keeps, extras = further sentences for new subbers, note = this card becomes a Note holding `text`,
  //   noteInside = (header) the whole paste, to be filed as a Note inside it, reviewText = the rest, for Document Decomposition.
  async function take(text, ctx){
    ctx=ctx||{};
    var parts=split(text);
    if(parts.length<=1) return { text:(parts[0]||String(text||'').trim()), extras:[] };
    if(parts.length<=LIMIT) return { text:parts[0], extras:parts.slice(1) };
    var choice=ctx.quiet ? 'note' : await ask(parts.length);
    if(choice==='cancel') return { cancel:true };
    if(choice==='review') return { text:parts[0], extras:[], reviewText:parts.slice(1).join(' ') };
    return ctx.header ? { text:parts[0], extras:[], noteInside:String(text).trim() } : { text:String(text).trim(), extras:[], note:true };
  }

  // After the card is saved: file whatever `take` set aside.
  async function finish(row, d){
    if(!row || !d) return;
    if(d.extras && d.extras.length) await addAfter(row, d.extras);
    if(d.noteInside){
      var s=sb(); var me=await s.auth.getUser(); var uid=me && me.data && me.data.user ? me.data.user.id : row.user_id;
      var ins=await s.from('ideas').insert({ user_id:uid, content_type:'text', is_note:true, storyboard_kind:'IDEA', text_content:d.noteInside, cluster_id:row.id,
        project_id:row.project_id||null, topic_scope_id:row.topic_scope_id||null, sort_order:0, created_at:new Date().toISOString() }).select().single();
      if(ins.error) throw ins.error;
      if(typeof _sboardAddRow==='function') _sboardAddRow(ins.data);
    }
    if(d.reviewText && window.DocDecomp){
      var parent=(row.content_type==='header') ? row.id : row.cluster_id;
      if(parent) setTimeout(function(){ DocDecomp.open({ parentHeaderId:parent, initialText:d.reviewText, onDone:function(){ try{ if(typeof renderSeaBoard==='function') renderSeaBoard(true); }catch(e){} } }); }, 250);
    }
  }

  // For a card being created from typed words: keep the first sentence for the new card, hand back the rest.
  function row(text){
    var parts=split(text);
    return { first: parts.length ? parts[0] : String(text||'').trim(), rest: parts.slice(1) };
  }

  window.FGOneSentence={ split:split, applies:applies, addAfter:addAfter, row:row, take:take, finish:finish, LIMIT:LIMIT };
})();
