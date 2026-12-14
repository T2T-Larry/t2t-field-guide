/* wish-tank.js -- Dec 14 2026.
   Larry: "build and add to Board Selector list ... Heart automatically build the Wish Tank."

   The WISH TANK is not a second set of cards. It is the Topic's Sea of Ideas seen through one question: which ideas have a heart?
     - SEA OF IDEAS shows the ideas with no heart yet.
     - WISH TANK shows the hearted ones only. No heart on a Topic = no Wish Tank: asking for it opens the Sea and says so.
     - An idea hearted while you are in the Sea stays put ("fresh") until the session ends -- NEXT, or leaving the board -- so nothing
       vanishes in the middle of a brainstorm.
     - An idea added while you are in the Wish Tank starts with its heart, so it stays where you put it.
   session.js draws the board and asks here what to show; the Board Selector (id-band.js) says which of the two you picked.

   Public API: window.T2TWish -- on, set(wish), visit(), settle(), heartChanged(id, count), filter(ideaRows, trashId, toast),
   button(tile, row, toast), newHeart().
*/
(function(){
  'use strict';

  var KEY = 'fg-wish-tank';   // a quiet reload stays on the board you were on
  var fresh = {};             // ideas hearted during this visit to the Sea

  function read(){ try{ return sessionStorage.getItem(KEY) === '1'; }catch(e){ return false; } }

  var W = {
    on: read(),
    // Which of the two boards was picked. Picking either one starts a new visit.
    set: function(wish){
      W.on = !!wish;
      try{ sessionStorage.setItem(KEY, W.on ? '1' : '0'); }catch(e){}
      fresh = {};
    },
    visit: function(){ fresh = {}; },
    // NEXT: the newly hearted ideas move across now. Returns how many moved.
    settle: function(){ var n = Object.keys(fresh).length; fresh = {}; return n; },
    heartChanged: function(id, count){
      var screen = document.getElementById('s-idea-session');
      if (count > 0 && !W.on && screen && screen.classList.contains('active')) fresh[id] = true;
      else if (!(count > 0)) delete fresh[id];
    },
    // The ideas this board shows, out of all the Sea's ideas.
    filter: function(ideaRows, trashId, toast){
      var wished = ideaRows.filter(function(r){ return r.heart_count > 0 && String(r.cluster_id) !== String(trashId); });
      if (W.on && !wished.length){
        W.set(false);
        if (toast) toast('No Wish Tank yet. Heart an idea to start one.');
      }
      if (W.on) return wished;
      return ideaRows.filter(function(r){ return !(r.heart_count > 0) || fresh[r.id]; });
    },
    // The heart on each idea: tap to give it, tap again to take it back.
    button: function(tile, row, toast){
      var n = row.heart_count || 0;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'isx-heart' + (n ? ' on' : '');
      b.title = n ? 'Take back the heart' : 'Put your heart into it';
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', n ? 'true' : 'false');
      b.textContent = (n ? '❤️' : '♡') + (n > 1 ? n : '');
      // Pressing the heart must not start a drag, select or open the card.
      ['mousedown', 'pointerdown', 'touchstart', 'dblclick'].forEach(function(type){
        b.addEventListener(type, function(e){ e.stopPropagation(); }, {passive:true});
      });
      b.addEventListener('click', async function(e){
        e.preventDefault(); e.stopPropagation();
        if (b.disabled) return;
        b.disabled = true;
        try{
          await window.T2TFlagCounts.adjust(window.T2T.sb, row, 'heart', n ? -1 : 1);   // redraws the board (fg-heart-changed)
        }catch(err){
          console.warn('Heart not saved', err);
          b.disabled = false;
          if (toast) toast('Could not save that heart. Try again.');
        }
      });
      tile.appendChild(b);
    },
    // The heart a brand-new idea starts with: 1 when it is added from inside the Wish Tank.
    newHeart: function(){
      var screen = document.getElementById('s-idea-session');
      return (W.on && screen && screen.classList.contains('active')) ? 1 : 0;
    }
  };

  window.T2TWish = W;
})();
