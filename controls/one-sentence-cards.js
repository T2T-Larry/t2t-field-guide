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
      var pieces=line.split(/(?<=[.!?]["')\]”’]?)\s+(?=["'(“‘\[]?[A-Z0-9])/);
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
      return { user_id:uid, content_type:(!inside && /[:?]\s*$/.test(sentence)?'header':'text'), text_content:sentence, cluster_id:(inside ? item.id : (item.cluster_id||null)),
               project_id:item.project_id||null, topic_scope_id:item.topic_scope_id||null, storyboard_kind:item.storyboard_kind||null,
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

  // For a card being created from typed words: keep the first sentence for the new card, hand back the rest.
  function row(text){
    var parts=split(text);
    return { first: parts.length ? parts[0] : String(text||'').trim(), rest: parts.slice(1) };
  }

  window.FGOneSentence={ split:split, applies:applies, addAfter:addAfter, row:row };
})();
