/* FEATURE WORDS -- a feature's name written in CAPITALS in running text opens that feature's popup (Dec 15 2026).
   VISION: "In running text, only a feature name written in capitals opens its popup, so everyday words stay plain." Links wear a dotted underline
   (VISION: TEXT SELECTOR > Links underlined), so Italic stays a free choice.

   WHAT IT DOES
   - mark(element) looks through the read-only words inside an element and wraps each feature name that is written in capitals (DATES, A-Z, COLOR,
     SIGNAL FLAGS ...) in a dotted-underlined word. The same names in lower case or Title Case are left alone.
   - A click on the word opens that feature's popup on the card whose back is open (controls/feature-place.js). With no card back open nothing happens.
   - Typing areas, buttons and links are never touched; a word that was already marked is not marked twice.
   - The names come from the card OPTIONS list (controls/card-options-list.js), so a feature added there is known here with no second list.
   Public surface: window.FGFeatureWords  .mark(element)  .names() */
(function(){
  var SKIP='input,textarea,select,button,a,script,style,[contenteditable="true"],.fg-featword';
  var rx=null, rxFor='';

  function esc(s){ return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
  function list(){
    var o=window.FGCardOptions && FGCardOptions.OPTIONS || [];
    return o.filter(function(x){ return x && x.label && !x.idea && !x.part && !x.sub && /[A-Z]/i.test(x.label); })
            .map(function(x){ return { key:x.key, label:x.label, caps:String(x.label).toUpperCase() }; });
  }
  function names(){ return list().map(function(x){ return x.caps; }); }
  // One pattern from the current list, longest names first so SIGNAL FLAGS wins over a shorter name inside it. Capitals only: no i flag.
  function pattern(){
    var l=list(), sig=l.map(function(x){ return x.caps; }).join('|');
    if(rx && sig===rxFor) return rx;
    rxFor=sig;
    var alt=l.map(function(x){ return x.caps; }).sort(function(a,b){ return b.length-a.length; }).map(esc).join('|');
    rx=alt ? new RegExp('(^|[^A-Za-z0-9&-])('+alt+')(?![A-Za-z0-9&-])','g') : null;
    return rx;
  }
  function keyOf(caps){ var l=list(); for(var i=0;i<l.length;i++) if(l[i].caps===caps) return l[i].key; return null; }

  function injectStyle(){
    if(document.getElementById('fg-featword-style')) return;
    var st=document.createElement('style'); st.id='fg-featword-style';
    st.textContent='.fg-featword{text-decoration:underline dotted;text-underline-offset:2px;cursor:pointer}'
      +'.fg-featword:hover,.fg-featword:focus{text-decoration-style:solid;outline:0}';
    document.head.appendChild(st);
  }

  function wrapText(node){
    var re=pattern(); if(!re) return;
    var text=node.nodeValue; re.lastIndex=0;
    if(!re.test(text)) return;
    re.lastIndex=0;
    var frag=document.createDocumentFragment(), last=0, m, any=false;
    while((m=re.exec(text))){
      var key=keyOf(m[2]); if(!key) continue;
      var start=m.index+m[1].length;
      if(start>last) frag.appendChild(document.createTextNode(text.slice(last,start)));
      var w=document.createElement('span'); w.className='fg-featword'; w.setAttribute('role','button'); w.tabIndex=0;
      w.setAttribute('data-fg-feature',key); w.title='Open '+m[2].charAt(0)+m[2].slice(1).toLowerCase();
      w.textContent=m[2]; frag.appendChild(w); last=start+m[2].length; any=true;
    }
    if(!any) return;
    if(last<text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }

  function mark(el){
    if(!el || !el.ownerDocument) return;
    injectStyle();
    var found=[], walker=document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    while(walker.nextNode()){
      var n=walker.currentNode, p=n.parentNode;
      if(!p || !n.nodeValue || n.nodeValue.length<2) continue;
      if(p.closest && p.closest(SKIP)) continue;
      found.push(n);
    }
    found.forEach(wrapText);
  }

  function open(w){
    var key=w.getAttribute('data-fg-feature'), P=window.FGFeaturePlace;
    if(!key || !P) return;
    try{ P.open(key, 1); }catch(err){ console.error('Feature words: could not open', key, err); }   // with no card back open, open() simply does nothing
  }
  document.addEventListener('click', function(e){
    var w=e.target && e.target.closest && e.target.closest('.fg-featword'); if(!w) return;
    e.preventDefault(); e.stopPropagation(); open(w);
  }, true);
  document.addEventListener('keydown', function(e){
    if(e.key!=='Enter' && e.key!==' ') return;
    var w=e.target && e.target.closest && e.target.closest('.fg-featword'); if(!w) return;
    e.preventDefault(); e.stopPropagation(); open(w);
  }, true);

  window.FGFeatureWords={ mark:mark, names:names };
})();
