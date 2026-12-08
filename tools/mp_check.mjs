// node tools/mp_check.mjs  -- static check of the multiplayer message registry (src/mp/). No browser. Prints every registered kind.
// Fails when: src/game.js dispatches on the message kind itself (switch(m.k), m.k==='...', a `case` inside mpRecv); a kind is defined
// twice (in one file or across files); a definition has no handle(), or a from rule that is not 'any'/'host'/'peer'; a feature file is not
// imported by src/mp/index.js, defines nothing, or defines kinds under a feature name that is not its file name; a handler imports game.js;
// or a kind is sent with mpSend({k:'...'}) / room.send({k:'...'}) anywhere in src/ without being registered (a message nobody handles).
// Workflow: docs/multiplayer.md. Add a message to its feature file (or a new file + one import line in src/mp/index.js). Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const fails=[];const bad=m=>fails.push(m);
const read=f=>readFileSync(resolve(root,f),'utf8');

// ---- game.js: no dispatch on the message kind ------------------------------------------------------------------------------
const gameSrc=read('src/game.js');
gameSrc.split('\n').forEach((line,i)=>{
  if(/^\s*\/\//.test(line))return;
  if(/\bswitch\s*\(\s*(?:m|msg)\.k\s*\)/.test(line))bad(`src/game.js:${i+1} switch on the message kind: declare the message in src/mp/<feature>.js with defineMessages (docs/multiplayer.md)`);
  else if(/\b(?:m|msg)\.k\s*[!=]==?\s*'/.test(line))bad(`src/game.js:${i+1} compares the message kind (${line.trim().slice(0,70)}): declare it in src/mp/<feature>.js instead`);
});
const rec=gameSrc.match(/\nfunction mpRecv\([^)]*\)\{[\s\S]*?\n\}\n/);
if(!rec)bad('src/game.js has no mpRecv(m,from)');
else{
  if(/\bswitch\s*\(|\bcase\s+'/.test(rec[0]))bad('mpRecv in src/game.js has a switch/case: every message kind belongs in src/mp/<feature>.js');
  if(!/\bhandleMessage\(/.test(rec[0]))bad('mpRecv must dispatch through handleMessage() from src/mp/');
}
if(!/from '\.\/mp\/index\.js'/.test(gameSrc))bad("src/game.js must import handleMessage from './mp/index.js'");

// ---- the files in src/mp/ ----------------------------------------------------------------------------------------------------
const dir=resolve(root,'src/mp');
const FILES=readdirSync(dir).filter(f=>f.endsWith('.js')&&!['index.js','registry.js'].includes(f));
const indexSrc=read('src/mp/index.js');
for(const f of FILES){
  const feature=f.slice(0,-3),text=read('src/mp/'+f);
  if(!indexSrc.includes(`import './${f}';`))bad(`src/mp/${f} is not imported by src/mp/index.js (its messages would never be registered)`);
  if(!text.includes(`defineMessages('${feature}',`))bad(`src/mp/${f} must call defineMessages('${feature}',{...}): the feature name is the file name`);
  if(/from '\.\.?\/(?:\.\.\/)?game\.js'/.test(text)||/from '\.\.\/game\.js'/.test(text))bad(`src/mp/${f} imports game.js: read what you need from ctx (MP_CTX in game.js)`);
}
for(const m of indexSrc.matchAll(/import '\.\/([\w-]+)\.js';/g))if(!FILES.includes(m[1]+'.js'))bad(`src/mp/index.js imports ./${m[1]}.js which does not exist`);

// ---- the registry ----------------------------------------------------------------------------------------------------------
let list=[];
try{
  const mod=await import(pathToFileURL(resolve(dir,'index.js')).href);
  list=mod.listMessages();
}catch(e){bad('src/mp/index.js failed to load: '+e.message)}   // defineMessages throws on a duplicate kind, a missing handle() or a bad from
const seen=new Map();
for(const d of list){
  if(seen.has(d.kind))bad(`kind '${d.kind}' registered twice`);seen.set(d.kind,d);
  if(!FILES.includes(d.feature+'.js'))bad(`kind '${d.kind}' is registered under feature '${d.feature}', which has no file src/mp/${d.feature}.js`);
  else if(!new RegExp(`\\b${d.kind}\\s*:`).test(read('src/mp/'+d.feature+'.js')))bad(`kind '${d.kind}' claims feature '${d.feature}' but is not written in src/mp/${d.feature}.js`);
}
// the same kind written in two files, even if one of them is shadowed somehow
const keyRe=/^ {2}([A-Za-z][\w]*):/gm;
const where=new Map();
for(const f of FILES){
  const body=read('src/mp/'+f);const start=body.indexOf('defineMessages(');if(start<0)continue;
  for(const m of body.slice(start).matchAll(keyRe)){const arr=where.get(m[1])||[];arr.push(f);where.set(m[1],arr)}
}
for(const [k,fs] of where)if(fs.length>1)bad(`kind '${k}' appears in ${fs.join(' and ')}`);

// ---- every kind that is sent is registered -----------------------------------------------------------------------------------
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):e.name.endsWith('.js')?[join(d,e.name)]:[]);
for(const f of list.length?walk(resolve(root,'src')):[]){
  if(/classic\.js$/.test(f)||/[\\/]net\.js$/.test(f)||f.includes(`${'src'}${'/'}mp${'/'}`))continue;
  const t=readFileSync(f,'utf8');
  for(const m of t.matchAll(/\b(?:mpSend|room\.send|\.send)\(\{k:'([A-Za-z0-9]+)'/g))
    if(!seen.has(m[1])&&!m[1].startsWith('__'))bad(`${f.slice(root.length+1)} sends kind '${m[1]}' that no src/mp/ file registers`);
}

if(process.argv.includes('--list')||!fails.length){
  const rows=list.map(d=>`${d.kind.padEnd(18)}${d.feature.padEnd(12)}${d.from}${d.liftQueue?'  (queued while riding the lift)':''}`);
  console.log(`${list.length} message kinds in ${new Set(list.map(d=>d.feature)).size} features:\n`+rows.join('\n'));
}
if(fails.length){console.error('mp_check FAILED:\n'+fails.map(f=>' - '+f).join('\n'));process.exit(1)}
console.log(`mp_check ok: ${list.length} kinds, ${FILES.length} feature files`);
