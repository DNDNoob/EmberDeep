// node tools/glitch_check.mjs  -- static check of the glitch registry (src/glitches/) and the Glitch Archive. No browser.
// Enforces the AGENTS.md rule "a glitch ships its Glitch Archive animation and gameplay clip in the same change":
// every descriptor has a unique id, a name, start(), archive.animation() and an archive.clip that is a non-empty .webm under
// src/art/glitches/; the Archive catalog (src/glitch-catalog.js) lists exactly the registered ids in the same order; every file in
// src/glitches/ is registered, never imports game.js, and has only known fields; the Archive hall draws through the descriptor (no
// per-id branches); and src/game.js stays a scheduler (no `k==='freeze'` style branches, no effect code, no glitch case labels).
// Workflow: docs/glitches.md and README.md "Adding a glitch". Run by tools/room_check.mjs.
import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const read=f=>readFileSync(resolve(root,f),'utf8');
const fails=[];const bad=m=>fails.push(m);

const {GLITCHES,glitchDef,hooked,DIRECTED}=await imp('glitches/index.js');
const {GLITCH_ARCHIVE}=await imp('glitch-catalog.js');

// ---- descriptors --------------------------------------------------------------------------------------------------------------
const KNOWN=new Set(['id','name','alias','start','tick','late','end','busy','prep','look','draw','restore','record','net','order','director','archive','api']);
const HOOKS=['start','tick','late','end','busy','prep','look','draw','restore','record'];
const ids=new Set(),names=new Set(),aliases=new Set(),directorOrders=new Set();
for(const d of GLITCHES){
  const who=`glitch '${d?.id}'`;
  if(typeof d.id!=='string'||!/^[a-z][a-z0-9]*$/.test(d.id)){bad(`a glitch has a bad id (${d.id}); use lowercase letters and digits`);continue}
  if(ids.has(d.id)||aliases.has(d.id))bad(`duplicate glitch id '${d.id}'`);ids.add(d.id);
  if(typeof d.name!=='string'||!d.name)bad(`${who} has no name`);
  else{if(names.has(d.name))bad(`${who} repeats the name '${d.name}'`);names.add(d.name)}
  for(const key of Object.keys(d))if(!KNOWN.has(key))bad(`${who} has unknown field '${key}'`);
  if(typeof d.start!=='function')bad(`${who} has no start(ctx)`);
  for(const h of HOOKS)if(d[h]!==undefined&&typeof d[h]!=='function'&&!(h==='record'&&d[h]===false))bad(`${who}.${h} is not a function`);
  for(const a of d.alias||[]){if(ids.has(a)||aliases.has(a))bad(`${who} alias '${a}' is already an id or alias`);aliases.add(a)}
  if(d.net){for(const [w,fn] of Object.entries(d.net))if(typeof fn!=='function')bad(`${who}.net.${w} is not a function`)}
  if(d.director){
    const r=d.director;
    if(!Number.isFinite(r.order))bad(`${who}.director has no numeric order`);
    else{if(directorOrders.has(r.order))bad(`${who}.director repeats order ${r.order}`);directorOrders.add(r.order)}
    if(!(r.weight>0))bad(`${who}.director has no positive weight`);
    if(r.when!==undefined&&typeof r.when!=='function')bad(`${who}.director.when is not a function`);
  }
  // the AGENTS.md rule: an Archive animation and a gameplay clip ship with the glitch
  const A=d.archive;
  if(!A)bad(`${who} has no archive: {animation, clip} (the Glitch Archive display ships with the glitch)`);
  else{
    if(typeof A.animation!=='function')bad(`${who} has no archive.animation(f): the looping TV animation`);
    if(typeof A.clip!=='string'||!/^src\/art\/glitches\/[a-z0-9]+\.webm$/.test(A.clip))bad(`${who}.archive.clip must be 'src/art/glitches/<id>.webm'`);
    else{
      if(A.clip!==`src/art/glitches/${d.id}.webm`)bad(`${who}.archive.clip is '${A.clip}'; name the clip after the id`);
      if(!existsSync(resolve(root,A.clip)))bad(`${who} has no gameplay clip: record ${A.clip}`);
      else if(statSync(resolve(root,A.clip)).size<1000)bad(`${who}: ${A.clip} is empty or too small to be a clip`);
      else if(readFileSync(resolve(root,A.clip)).subarray(0,4).toString('hex')!=='1a45dfa3')bad(`${who}: ${A.clip} is not a WebM file`);
    }
    for(const key of Object.keys(A))if(!['animation','clip'].includes(key))bad(`${who}.archive has unknown field '${key}'`);
  }
}
for(const d of DIRECTED)if(!ids.has(d.id))bad(`director lists unknown '${d.id}'`);
for(const h of HOOKS.filter(h=>h!=='start'))if(hooked(h).some(d=>typeof d[h]!=='function'))bad(`hooked('${h}') returned a descriptor without it`);
for(const a of aliases)if(glitchDef(a)?.alias?.includes(a)!==true)bad(`alias '${a}' does not resolve`);

// ---- the Archive catalog -------------------------------------------------------------------------------------------------------
const cat=Object.keys(GLITCH_ARCHIVE);
if(cat.join()!==GLITCHES.map(d=>d.id).join())bad(`src/glitch-catalog.js lists [${cat}] but the registry has [${GLITCHES.map(d=>d.id)}]`);
for(const d of GLITCHES)if(GLITCH_ARCHIVE[d.id]!==d.name)bad(`catalog name for '${d.id}' is '${GLITCH_ARCHIVE[d.id]}', not '${d.name}'`);
const catSrc=read('src/glitch-catalog.js');
if(/['"]\w+['"]\s*:/.test(catSrc))bad('src/glitch-catalog.js lists glitches by hand: it must only re-export the registry');
// clips on disk that no glitch owns are leftovers
for(const f of readdirSync(resolve(root,'src/art/glitches')))if(f.endsWith('.webm')&&!ids.has(f.slice(0,-5)))bad(`src/art/glitches/${f} belongs to no registered glitch`);
// the build embeds the clips from the descriptors
if(!/archive\.clip|\{id,archive\}/.test(read('build.mjs')))bad('build.mjs must read each clip path from the descriptor (archive.clip)');

// ---- src/glitches/ files -------------------------------------------------------------------------------------------------------
const SUPPORT=new Set(['index.js','util.js','art.js']);
const indexSrc=read('src/glitches/index.js');
for(const f of readdirSync(resolve(root,'src/glitches'))){
  if(!f.endsWith('.js'))continue;
  const text=read('src/glitches/'+f);
  if(/from\s+['"][./]*\/?game\.js['"]/.test(text))bad(`src/glitches/${f} imports game.js; read the game through the ctx argument (GLITCH_CTX)`);
  if(SUPPORT.has(f))continue;
  if(!indexSrc.includes(`'./${f}'`))bad(`src/glitches/${f} is not imported by src/glitches/index.js`);
  if(!GLITCHES.some(d=>d.id===f.slice(0,-3)))bad(`src/glitches/${f} should be named after the glitch id it registers`);
}
// the Archive hall must draw through the descriptor
const hall=read('src/archive-hall.js');
if(!/glitchDef\(/.test(hall))bad('src/archive-hall.js must draw the TV through glitchDef(id).archive.animation');
if(new RegExp(`\\bid\\s*[!=]==?\\s*'(${[...ids].join('|')})'`).test(hall))bad('src/archive-hall.js branches on a glitch id: move that drawing into the descriptor archive.animation');

// ---- game.js stays a scheduler --------------------------------------------------------------------------------------------------
const game=read('src/game.js');
const idAlt=[...ids,...aliases].join('|');
const KIND_TEST=new RegExp(`\\b(?:k|kind|id|pick|which|w)\\s*[!=]==?\\s*'(?:${idAlt})'|case\\s+'(?:${idAlt})'\\s*:|\\[(?:'(?:${idAlt})',?\\s*){2,}\\]\\.includes`);
const from=game.indexOf('/* ---------- fake glitches'),to=game.indexOf('/* ---------- render ----------');
if(from<0||to<from)bad('src/game.js lost its fake-glitches section markers');
else{
  const block=game.slice(from,to),n=block.split('\n').length;
  game.slice(0,to).split('\n').forEach((line,i)=>{
    if(i<game.slice(0,from).split('\n').length-1||/^\s*\/\//.test(line))return;
    if(KIND_TEST.test(line))bad(`src/game.js:${i+1} branches on a glitch id (${line.trim().slice(0,80)}): put it in the descriptor in src/glitches/`);
  });
  if(n>170)bad(`the glitch section of src/game.js is ${n} lines: effect code belongs in src/glitches/<id>.js (the scheduler is about 120)`);
  if(/\bcase\s+'/.test(block))bad('the glitch section of src/game.js has a case label: dispatch through glitchDef()');
  if(/new THREE\.|ShaderMaterial|createBabyFace|createFallVoid|scene\.(?:add|remove)\(/.test(block))bad('the glitch section of src/game.js builds or places scene objects: that belongs to a glitch descriptor');
}
if(/\bfunction\s+gl(?:Freeze|Rubber|Buzz|Replay|Hud|Figure|Hole|Fall|LoopTry|ClipForce|WallBehind)\b/.test(game))bad('src/game.js defines a glitch effect function again: put it in src/glitches/<id>.js');
if(!/from '\.\/glitches\/index\.js'/.test(game))bad("src/game.js must import the registry from './glitches/index.js'");
// the multiplayer message stays registered and routed through the registry
const mpg=read('src/mp/glitch.js');
if(!/glRecv/.test(mpg))bad('src/mp/glitch.js no longer routes gl messages through ctx.glRecv');

if(fails.length){console.error('glitch_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`glitch_check ok: ${GLITCHES.length} glitches (${GLITCHES.map(d=>d.id).join(', ')}), ${aliases.size} console aliases (${[...aliases].join(', ')}), ${DIRECTED.length} picked by the director, every one with an Archive animation and a clip`);
