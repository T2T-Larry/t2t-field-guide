/* SYSTEMS LIST -- the SYSTEMS tab in Settings (Nov 29 2026, Larry: "two lists: FEATURES and SYSTEMS that cover all SETTINGS for the time being").
   WHAT YOU SEE
   - Settings opens with two folder tabs on its ID BAND (controls/gear-hub.js). SYSTEMS lists how the Field Guide works: always there, so all caps with bullets and no on-off boxes (Larry, Nov 29 2026).
   - Clicking a name opens its popup, the same size as every feature popup.
   - THE BOARD IS THE LIST: the SUBJECT of each card directly under MASTER > WEBSITE > SYSTEMS > SYSTEMS LIST, in board order (controls/board-list.js).
     A system with no choices built yet is on the list and its popup says "Settings coming later."
   - Every popup starts with the system's one-line description and a magnifying glass to its board card (controls/popup-about.js).
   - Image, Library and Link keep the popups they had (controls/feature-place.js). A card moved from here to the FEATURES LIST becomes a feature again.
   ADDING A SYSTEM: its card under SYSTEMS LIST; to build it, one line in BOARD and its popup in popupFor() (or in feature-place.js).
   Public surface: window.FGSystemsList  .open(key, level) */
(function(){
  if(!window.FGGearHub) return;
  // [card under SYSTEMS LIST, its subject when this was written, the key the code knows it by]. Also the list shown until the board has been read.
  // A system with no key has no choices built yet.
  var BOARD=[
    ['c10c4f0e-6d2b-4b7a-8f51-1d9a3e5c7b21','TIME','clock'],
    ['b4bf5f58-e3be-4b3c-8332-05bac11ddd3b','Draft','draft'],
    ['00373bfb-a3f2-498f-9885-7c71190cd9d8','FILE SEARCH'],
    ['4ad9ede3-d3b6-4b6d-8e81-f51174202114','FINDER'],
    ['75d96d69-45f8-4653-84ce-651c81dd28f6','Header Contents'],
    ['558604a2-62c4-4172-8683-db2636246ee3','Hover Bubble'],
    ['86976fbf-81ba-4c96-8373-6284100ab7b8','ID BAND'],
    ['c419f4de-a2f5-48f9-94ac-2bb0f5c2834d','Image','image'],
    ['17712cf4-5dfb-480c-8b69-8a5068c057a2','Library','library'],
    ['8d6ca401-4fd4-4290-bb44-1f7277f8c0d1','Link','links'],
    ['2b380278-839f-472c-9c0b-8eeca0d1d5e5','PARKING LOT'],
    ['ac561f72-9680-4229-8e8e-19b12cdc8590','PRINT & EXPORT'],
    ['2df03569-5402-42f0-8544-b85f9da4f1e0','SHARE'],
    ['f3c8ac3f-75d4-4478-bb9c-94c42abe413e','STORY BOARD'],
    ['655fd913-1d60-4936-94b1-095f859723b0','SYNC & RESET'],
    ['0cfcdc78-dafc-4119-8fc3-b38f584aad02','TELESCOPE'],
    ['d6380dd4-3c70-4adb-bf29-4e6ece8fdbe6','UNDO & HISTORY']
  ];
  var LIST=[];
  function keyFor(id,name){
    var low=String(name).toLowerCase(), i;
    for(i=0;i<BOARD.length;i++){ if(BOARD[i][2] && BOARD[i][0]===id) return BOARD[i][2]; }
    // A card made again under the same name is still that system.
    for(i=0;i<BOARD.length;i++){ if(BOARD[i][2] && BOARD[i][1].toLowerCase()===low) return BOARD[i][2]; }
    return 'x-'+String(id).slice(0,8);   // not built yet
  }
  function line(words){ var d=document.createElement('div'); d.className='fg-place-stack'; var s=document.createElement('span'); s.textContent=words; d.appendChild(s); return d; }
  // The card's own Draft button (task card, or any other card).
  function draftButton(back){ return back ? (back.querySelector('#bb-d-duplicate, #sb-draft') || document.querySelector(back.querySelector('#bb-d-lock') ? '#bb-d-duplicate' : '#sb-draft')) : null; }
  // What goes in the popup of a system that has no popup elsewhere.
  function popupFor(key, back){
    if(key==='clock' && window.FGTimePopups){
      var card=window.FGFeaturePlace.parts.cardIdOf(back), add=back && window.FGFeaturePlace.parts.findOn(back, '#bb-d-calendar, #idc-calendar');
      return [FGTimePopups.row(card), FGTimePopups.tools(card, { add:add })];
    }
    if(key==='draft'){
      var real=draftButton(back), box=line('A draft is a copy of this card to play with.');
      if(!real){ box.firstChild.textContent='This card cannot be drafted.'; return [box]; }
      var go=document.createElement('button'); go.type='button'; go.className='fg-gh-btn'; go.textContent='Make a draft';
      go.addEventListener('click', function(e){ e.stopPropagation(); FGCardBackFixedRows.closePopup(); FGGearHub.close(); real.click(); });
      box.appendChild(go); return [box];
    }
    return [line('Settings coming later.')];
  }
  var OWN_ELSEWHERE=['image','library','links'];
  function open(entry, level){
    if(FGGearHub.pageItem()){ FGGearHub.closeLevel(level); FGGearHub.showPopup(level, 'System', entry.name, function(body){ body.textContent='Settings for this page coming later.'; }, null); return; }
    if(OWN_ELSEWHERE.indexOf(entry.key)>=0){ if(window.FGFeaturePlace) FGFeaturePlace.open(entry.key, level); return; }
    var P=window.FGFeaturePlace, FR=window.FGCardBackFixedRows; if(!P || !FR) return;
    var back=P.parts.currentBack(), m=P.parts.mainOf(back); if(!m) return;
    var again=FR.openId()===entry.key;
    FGGearHub.closeLevel(level); FR.closePopup();
    if(again) return;
    P.parts.injectStyle();   // the shared popup line styles; a system has no VIEW foot
    FR.openSpec(m.key, { id:entry.key, label:entry.name, from:'System', nodes:popupFor(entry.key, back), boxes:[], eyeKeys:[], bodies:[] }, level);
  }
  var source=window.FGBoardList({
    rpc:'system_list', cache:'fg-system-list',
    fallback:BOARD.map(function(x){ return { id:x[0], name:x[1] }; }),
    use:function(rows){ LIST=rows.map(function(r){ return { key:keyFor(r.id, r.name), name:r.name }; }); },
    changed:function(){ document.dispatchEvent(new CustomEvent('fg-system-list-changed')); }
  });
  function panel(item, box){
    var list=document.createElement('div'); list.className='fg-co-list'; box.appendChild(list);
    function fill(){
      list.textContent='';
      LIST.forEach(function(entry){
        var row=document.createElement('div'); row.className='fg-co-row fg-co-sys';
        var title=document.createElement('button'); title.type='button'; title.className='fg-co-lab'; title.textContent=entry.name; title.title='Open '+entry.name;
        title.addEventListener('click', function(e){ e.stopPropagation(); open(entry, 2); });
        row.appendChild(title); list.appendChild(row);
      });
    }
    fill();
    // The board is read again every time the list opens, so a change made there shows here.
    document.addEventListener('fg-system-list-changed', function onList(){
      if(!list.isConnected){ document.removeEventListener('fg-system-list-changed', onList); return; }
      fill();
    });
    source.load();
  }
  FGGearHub.addFeature({ key:'systems', label:'Systems', body:panel });
  window.FGSystemsList={ open:function(key, level){ var e=LIST.filter(function(x){ return x.key===key; })[0]; if(e) open(e, level||2); } };
})();
