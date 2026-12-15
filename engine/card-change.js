/* ============================================================
   card-change.js -- THE ONE WAY a card is changed.   Dec 15 2026
   Larry: "One Card, one code, one tree. There is a common pattern to all the cards which should be
   the one code to initiate a change for all cards."

   Before this file, about 120 places each saved a card change their own way and each patched only the
   copies of the card they remembered (the board list, the Sea list, the Briefing Board's picture / look /
   option / paint lists), so a change made in one place could miss another screen.

   HOW IT WORKS
   - FGCard.change(id, patch, opts)   saves the change, updates EVERY copy of the card, announces it once.
   - FGCard.mirror(fn)                a screen that keeps its own copy of cards registers it ONCE, here:
                                      fn(id, patch) is called for every change, from anywhere.
   - FGCard.apply(id, patch)          update the copies and announce, WITHOUT saving (for a change that
                                      is already saved, or an instant on-screen change before the save).
   - FGCard.changeMany(ids, patch)    the same change on several cards, saved in one request.
   Everyone who needs to know listens to ONE event: 'fg-card-changed' {id, patch, item}.

   OPTIONS (all optional)
   - item:   the card's own row object on the screen; the new values are copied onto it.
   - saved:  extra detail for the older 'fg-card-saved' event (the Gear popups' Undo); when given, that
             event is announced too, with {id, patch, item} plus these details.
   - select: true = read the saved row back (result.data is the row).
   - mustMatch: true (or your own message text) = a save that matched no card (not yours to change) counts as a failure.
   - throws: true = a failed save throws instead of returning {ok:false}.
   - quiet:  true = save and update the copies but do not announce (a bulk job that redraws once itself).
   - table:  another table than 'ideas' (the same steps apply).
   ============================================================ */
(function(){
  var mirrors=[];

  function each(id, patch){
    for(var i=0;i<mirrors.length;i++){
      try{ mirrors[i](id, patch); }catch(e){ console.warn('FGCard: a copy of the card could not be updated', e); }
    }
  }
  function announce(id, patch, opts){
    var item=opts && opts.item;
    if(item) try{ Object.assign(item, patch); }catch(e){}
    if(opts && opts.quiet) return;
    try{ document.dispatchEvent(new CustomEvent('fg-card-changed',{detail:{id:id, patch:patch, item:item||null}})); }catch(e){}
    if(opts && opts.saved){
      try{ document.dispatchEvent(new CustomEvent('fg-card-saved',{detail:Object.assign({id:id, patch:patch, item:item||null}, opts.saved)})); }catch(e){}
    }
  }

  function mirror(fn){ if(typeof fn==='function' && mirrors.indexOf(fn)<0) mirrors.push(fn); }

  function apply(id, patch, opts){
    if(!id || !patch) return;
    each(id, patch);
    announce(id, patch, opts);
  }

  function fail(error, opts){
    if(opts && opts.throws) throw error;
    return {ok:false, error:error, data:null};
  }

  async function write(ids, patch, opts){
    opts=opts||{};
    var c=(typeof sbClient==='function') ? sbClient() : (window.T2T && window.T2T.sb);
    if(!c) return fail(new Error('no connection'), opts);
    var q=c.from(opts.table||'ideas').update(patch);
    q = Array.isArray(ids) ? q.in('id', ids) : q.eq('id', ids);
    if(opts.select) q=q.select(); else if(opts.mustMatch) q=q.select('id');
    var r;
    try{ r=await q; }catch(e){ return fail(e, opts); }
    if(r.error) return fail(r.error, opts);
    if(opts.mustMatch && (!r.data || (Array.isArray(r.data) && !r.data.length))) return fail(new Error(typeof opts.mustMatch==='string' ? opts.mustMatch : 'you may not change this card'), opts);
    var list=Array.isArray(ids) ? ids : [ids];
    list.forEach(function(id){ each(id, patch); });
    list.forEach(function(id){ announce(id, patch, Array.isArray(ids) ? null : opts); });
    var data=r.data;
    if(opts.select && !Array.isArray(ids) && Array.isArray(data)) data=data[0]||null;
    return {ok:true, error:null, data:data||null};
  }

  function change(id, patch, opts){
    if(!id || !patch) return Promise.resolve(fail(new Error('nothing to change'), opts));
    return write(id, patch, opts);
  }
  function changeMany(ids, patch, opts){
    if(!ids || !ids.length || !patch) return Promise.resolve(fail(new Error('nothing to change'), opts));
    return write(ids.slice(), patch, opts);
  }

  window.FGCard={ change:change, changeMany:changeMany, apply:apply, mirror:mirror };
})();
