#!/usr/bin/env node
/* BROWSER SAFETY CHECK -- catches code that Chrome reads but older Safari / Firefox cannot.

   Why: the build's own syntax check runs on Chrome's engine, so a line that only newer Chrome understands
   passes it, and then ONE such line stops the whole bundle from loading in an older Safari -- a blank site
   with no message (Dec 18 2026, Bill's Mac). This check reads every script with a real code parser held to
   the 2021 edition of JavaScript (what Safari 14 and Firefox ESR read), so anything newer is caught.

   Target: Safari 15.4 or newer, Firefox ESR, current Chrome and Edge.

   One-time setup:   cd tools && npm install        (installs the parser; not part of the site)
   Run:              node tools/browser-safety-check.js
   Result:  ERRORS (exit 1)  = code an older Safari cannot even read -- fix before pushing.
            NOTES  (exit 0)  = newer built-in functions; fine when guarded (typeof / try), listed so none slips in unseen. */
'use strict';
var fs=require('fs'), path=require('path');
var ROOT=path.resolve(__dirname,'..');
var acorn, walk;
try{ acorn=require('acorn'); walk=require('acorn-walk'); }
catch(e){ console.error('The parser is not installed yet. Run once:  cd tools && npm install'); process.exit(2); }
var LIST=require('./script-list.js');

// Built-in functions only newer browsers have (property name -> note). Safe when guarded; listed so each is looked at.
var NEW_METHODS={
  at:'.at() (Safari 15.4+)', findLast:'findLast (Safari 15.4+)', findLastIndex:'findLastIndex (Safari 15.4+)',
  toSorted:'toSorted (Safari 16+)', toReversed:'toReversed (Safari 16+)', toSpliced:'toSpliced (Safari 16+)',
  showPicker:'showPicker (Safari 16+)', union:'Set union (Safari 17+)', intersection:'Set intersection (Safari 17+)',
  groupBy:'groupBy (Safari 17.4+)', withResolvers:'withResolvers (Safari 17.4+)', fromAsync:'Array.fromAsync (Safari 16.4+)'
};
var NEW_GLOBALS={
  structuredClone:'structuredClone (Safari 15.4+)', requestIdleCallback:'requestIdleCallback (not in Safari at all; needs a fallback)',
  SpeechRecognition:'speech recognition (spotty outside Chrome)', webkitSpeechRecognition:'speech recognition (spotty outside Chrome)'
};

var skip=/(^|\/)(supabase-library|bundles)\b/;
var files=LIST.map(function(e){ return e[0]; }).filter(function(f){ return !skip.test(f); });
var errors=[], notes=[];

files.forEach(function(rel){
  var p=path.join(ROOT,rel); if(!fs.existsSync(p)) return;
  var src=fs.readFileSync(p,'utf8').replace(/^﻿/,'');
  var ast;
  try{ ast=acorn.parse(src,{ecmaVersion:2021, sourceType:'script', locations:true, allowHashBang:true}); }
  catch(e){ errors.push(rel+':'+(e.loc?e.loc.line:'?')+'  '+e.message.replace(/\s*\(\d+:\d+\)$/,'')+'  (newer than 2021-edition JavaScript, or a real typo)'); return; }
  var lines=src.split('\n');
  var guarded=function(line){ var t=lines[line-1]||''; return /typeof|try\s*\{|\?\.|&&|\|\|/.test(t); };
  walk.full(ast,function(node){
    var line=node.loc.start.line;
    if(node.type==='Literal' && node.regex && /\(\?<[=!]/.test(node.regex.pattern))
      errors.push(rel+':'+line+'  regex "look behind" pattern (older Safari cannot read it; write the cut another way)');
    if(node.type==='MemberExpression' && !node.computed && Object.prototype.hasOwnProperty.call(NEW_METHODS,node.property.name) && NEW_METHODS[node.property.name] && !guarded(line))
      notes.push(rel+':'+line+'  '+NEW_METHODS[node.property.name]);
    if(node.type==='Identifier' && Object.prototype.hasOwnProperty.call(NEW_GLOBALS,node.name) && NEW_GLOBALS[node.name] && !guarded(line))
      notes.push(rel+':'+line+'  '+NEW_GLOBALS[node.name]);
  });
});

var seen={}; notes=notes.filter(function(n){ if(seen[n]) return false; seen[n]=1; return true; });
if(notes.length){ console.log('NOTES (unguarded newer built-ins, '+notes.length+'):'); notes.slice(0,40).forEach(function(n){ console.log('  '+n); }); if(notes.length>40) console.log('  ... and '+(notes.length-40)+' more'); }
if(errors.length){ console.error('\nERRORS (older Safari cannot read these):'); errors.forEach(function(e){ console.error('  '+e); }); process.exit(1); }
console.log('Browser safety check: '+files.length+' files read, no syntax that older Safari/Firefox rejects.');
