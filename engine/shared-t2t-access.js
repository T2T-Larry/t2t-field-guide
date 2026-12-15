/* ============================================================
   t2t-helper.js -- T2T Field Guide - shared T() helper.
   Oct 10 2026 (Code health card "trivial T() helper duplicated verbatim
   across 11 files"): the one-line helper T() -- how every file reaches
   backpack.js's window.T2T -- used to be re-declared inside 13 files.
   It is declared ONCE here, in the shared page-global scope, and loads
   right after supabase-js.js, i.e. before every file that calls it. It
   deliberately does not depend on backpack.js, so it is safe to call
   from any file at any time; window.T2T itself may still be filled in
   later (backpack.js merges into it), exactly as before.
   ============================================================ */
function T(){ return window.T2T; }

/* Dec 15 2026 (Code health card "identical copies of two small helpers"):
   the database connection and the HTML text cleaner were each re-declared
   inside many files. They live ONCE here; those files now call these. */
function sbClient(){ return (window.T2T && window.T2T.sb) || null; }   // the one database connection, or null
function escapeHtml(s){
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');   // text made safe to place inside a page
}
