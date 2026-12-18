/* ============================================================
   board-presence.js -- T2T Field Guide -- WHO IS ON THIS BOARD

   Dec 18 2026 (Larry: working with Bill on a board at the same time --
   "presence", level 1). Small round initials show the OTHER members who
   have the same topic open right now (L for Larry, B for Bill). Nothing
   is saved: it rides on Supabase's built-in presence, on its own channel,
   so the live-sync channel in backpack.js is untouched.

   Quiet by design ("no flash"): initials simply appear and disappear; the
   board never reloads. Your own initials are never shown to you.
   The badges sit at the top right for now; moving them into the ID BAND
   is a later, cosmetic step.
   ============================================================ */
(function(){
  'use strict';
  var COLORS = ['#5b9bd5','#d98aa5','#6fb58a','#d9a441','#9b86c9','#e08a5b'];
  var ch = null, started = false, box = null, lastTopic = null;

  function T(){ return window.T2T || null; }
  function me(){ var t = T(); return t && t.getMember ? t.getMember() : null; }
  function topic(){ var s = window.T2TShared; return (s && s.currentTopicId) ? String(s.currentTopicId) : ''; }
  function initial(name){ name = String(name || '?').trim(); return (name.charAt(0) || '?').toUpperCase(); }
  function colorFor(uid){ var h = 0, s = String(uid); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }

  function ensureBox(){
    if (box && document.body.contains(box)) return box;
    box = document.createElement('div');
    box.id = 't2t-board-presence';
    box.setAttribute('aria-label', 'Others on this board');
    box.style.cssText = 'position:fixed;top:8px;right:12px;z-index:9000;display:flex;gap:4px;pointer-events:none';
    document.body.appendChild(box);
    return box;
  }

  function paint(){
    if (!ch) return;
    var m = me(), mine = m && m.user_id, here = topic(), state = ch.presenceState(), seen = {}, html = '';
    Object.keys(state).forEach(function(k){
      (state[k] || []).forEach(function(p){
        if (!p || p.user_id === mine || seen[p.user_id]) return;
        if (!here || p.topic !== here) return;
        seen[p.user_id] = 1;
        var nm = p.name || 'Someone';
        html += '<span title="' + nm.replace(/"/g, '') + ' is on this board" style="width:24px;height:24px;border-radius:50%;background:' + colorFor(p.user_id)
          + ';color:#fff;font:700 12px/24px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff">' + initial(nm) + '</span>';
      });
    });
    var b = ensureBox();
    if (b.innerHTML !== html) b.innerHTML = html;
  }

  function track(){
    var m = me(); if (!ch || !m || !m.user_id) return;
    var t = topic(); if (t === lastTopic) return;
    lastTopic = t;
    try { ch.track({ user_id: m.user_id, name: m.display_name || '', topic: t }); } catch(e){}
  }

  function start(){
    var t = T(), m = me();
    if (started || !t || !t.sb || !m || !m.user_id) return;
    started = true;
    try {
      ch = t.sb.channel('t2t-board-presence', { config: { presence: { key: String(m.user_id) } } });
      ch.on('presence', { event: 'sync' }, paint);
      ch.subscribe(function(status){
        if (status === 'SUBSCRIBED') { lastTopic = null; track(); paint(); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') { started = false; ch = null; }
      });
    } catch(e){ started = false; ch = null; console.warn('T2T: presence could not start', e); }
  }

  // Wait quietly for sign-in, then keep the topic current (a cheap check, no network unless it changed).
  setInterval(function(){ if (!started) start(); else { track(); paint(); } }, 2500);
})();
