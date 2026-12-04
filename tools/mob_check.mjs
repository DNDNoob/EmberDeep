// node tools/mob_check.mjs  -- static check of the creature registry (src/mobs/) and the standard pose signature. No browser.
// For every registered creature: required fields, only known fields, a type and id that match a row of src/mob-research.js, a unique type
// and id, no import of game.js, no orphan files in src/mobs/. Also fails when src/game.js grows a draw/tick branch for a migrated creature
// (buildTroll, trollTick, `s.type===9?build...`) outside ALLOW below, and when a catalog model in src/assets/creatures.js has a pose() that
// does not accept the options form pose(t,{speed,state,attack,fallen,...}) (adaptPose in src/lib/anim.js).
// Workflow: docs/mobs.md. Start from src/mobs/_template.js. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const fails=[];const bad=m=>fails.push(m);

const {MOB_DEFS,mobDef}=await imp('mobs/index.js');
const {RESEARCH_MOBS}=await imp('mob-research.js');
const gameSrc=readFileSync(resolve(root,'src/game.js'),'utf8');

// ---- game.js lines that still mention a migrated creature ------------------------------------------------------------------
// Each row: a regex matching the whole source line, how many lines it covers (so a new copy is caught), and why it stays.
const ALLOW=[
  {re:/^window\.__game=\{.*\b\w+Tick:mobTickHook\(/,n:1,why:'test hook: the old window.__game.trollTick/spiderTick/slugTick... names forward to the descriptor (mobTickHook) so the tools/*_test.mjs files and the console keep working'},
  {re:/if\(s\.type!==9\|\|s\.x<0\|\|s\.dead\)continue;/,n:1,why:'trollClientTick: every client (guests too) plays his footsteps and the club boom; audio and camera shake belong to game.js, not the descriptor'},
];
// types whose every `type===n` / `type!==n` comparison must be in ALLOW (the creature is wholly a descriptor). The others only forbid
// draw/tick branches, because their gameplay is still shared code (the shade is the default maze mob: its brain sits in the update loop
// with the stalker, the librarian and the potion monsters, and many potion/weapon rules test s.type===0).
const STRICT=new Set([9]);
const cap=s=>s[0].toUpperCase()+s.slice(1);
const used=ALLOW.map(()=>new Set());   // the lines each row covered (a line that mentions several creatures counts once)
const lines=gameSrc.split('\n');
for(const d of MOB_DEFS){
  const names=new RegExp(`\\b(?:build${cap(d.id)}|${d.id}Tick|${d.id}Wall|draw${cap(d.id)})\\b`);
  const test=new RegExp(`\\btype\\s*[!=]==?\\s*${d.type}\\b`);
  const dispatch=/\bbuild[A-Z]\w*\(|\bTick\(|\.draw\(|\.tick\(/;
  lines.forEach((line,i)=>{
    if(/^\s*\/\//.test(line))return;
    const hit=names.test(line)?`mentions ${line.match(names)[0]}`:test.test(line)&&(STRICT.has(d.type)||dispatch.test(line))?`tests s.type===${d.type}`:null;
    if(!hit)return;
    const k=ALLOW.findIndex(a=>a.re.test(line));
    if(k<0)bad(`src/game.js:${i+1} ${hit} (${d.id} is in src/mobs/): put the look/brain in src/mobs/${d.id}.js and go through mobDef(s.type), or add an ALLOW row in tools/mob_check.mjs with a reason.`);
    else used[k].add(i);
  });
}
ALLOW.forEach((a,k)=>{if(used[k].size>a.n)bad(`game.js has ${used[k].size} lines matching ${a.re} (allowed ${a.n}): move the new one to a descriptor`);else if(used[k].size===0)bad(`stale ALLOW row ${a.re}: remove it from tools/mob_check.mjs`)});
if(!/\bmobDef\(/.test(gameSrc))bad('src/game.js no longer calls mobDef(): migrated creatures must be dispatched through the registry');

// ---- descriptors -----------------------------------------------------------------------------------------------------------
const KNOWN=new Set(['type','id','draw','model','tick','hp','gems','pose','wall','mapColor']);
const FN=['draw','model','tick','wall'];
function checkDef(d,at){
  if(!Number.isInteger(d.type))bad(`${at}: type must be the integer shade type`);
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.id||''))bad(`${at}: id must be a lowercase word (the src/mob-research.js id)`);
  for(const key of Object.keys(d))if(!KNOWN.has(key))bad(`${at}: unknown field '${key}' (add it to KNOWN in tools/mob_check.mjs and to the field list in src/mobs/index.js when a feature reads it)`);
  if(typeof d.draw!=='function')bad(`${at}: draw(s,t,ex,ez,ctx) is required`);
  for(const key of FN)if(d[key]!==undefined&&typeof d[key]!=='function')bad(`${at}: ${key} must be a function`);
  for(const key of ['hp','gems'])if(d[key]!==undefined&&!(typeof d[key]==='number'&&d[key]>=0))bad(`${at}: ${key} must be a non-negative number`);
  if(d.pose!==undefined&&d.pose!=='standard')bad(`${at}: pose must be 'standard' (or omitted)`);
}
const types=new Set(),ids=new Set();
for(const d of MOB_DEFS){
  const at=`mob ${d.id}`;
  checkDef(d,at);
  if(types.has(d.type))bad(`${at}: type ${d.type} registered twice`);if(ids.has(d.id))bad(`${at}: id registered twice`);
  types.add(d.type);ids.add(d.id);
  const r=RESEARCH_MOBS.find(m=>m.type===d.type);
  if(!r)bad(`${at}: type ${d.type} has no row in RESEARCH_MOBS (src/mob-research.js)`);
  else if(r.id!==d.id)bad(`${at}: type ${d.type} is '${r.id}' in src/mob-research.js, not '${d.id}'`);
  if(mobDef(d.type)!==d)bad(`${at}: mobDef(${d.type}) does not return its own descriptor`);
  const file=readFileSync(resolve(root,`src/mobs/${d.id}.js`),'utf8');
  if(/from\s+['"]\.\.\/game\.js['"]/.test(file))bad(`src/mobs/${d.id}.js imports game.js: take what you need from ctx (MOB_CTX in game.js) or src/lib/`);
}
// every research id that has a file src/mobs/<id>.js is registered, and the other way round
for(const f of readdirSync(resolve(root,'src/mobs'))){
  if(!f.endsWith('.js')||/^(index|_template)\.js$/.test(f))continue;
  if(!ids.has(f.replace(/\.js$/,'')))bad(`src/mobs/${f} is not registered in src/mobs/index.js (one file per creature, named for its id)`);
}
// ---- the starter template must stay loadable and unregistered --------------------------------------------------------------
try{
  const t=(await imp('mobs/_template.js')).default;
  if(types.has(t.type)||ids.has(t.id))bad(`_template.js is registered as '${t.id}': copy it instead of registering it`);
  checkDef(t,'_template.js');
}catch(e){bad('src/mobs/_template.js does not load: '+e.message)}

// ---- the standard pose signature on the catalog models ---------------------------------------------------------------------------
// Every model in src/assets/creatures.js that animates takes pose(t,{...}) and pose(t,a,b,...) alike; adaptPose records the positional order.
const C=await imp('assets/creatures.js');
const snap=g=>{const o=[];g.traverse(n=>o.push(...n.position.toArray(),...n.rotation.toArray().slice(0,3),...n.scale.toArray()));return JSON.stringify(o)};
let posed=0;
for(const [name,build] of Object.entries(C)){
  if(!/Model$/.test(name)||name==='disposeModel'||typeof build!=='function')continue;
  const m=build();
  if(typeof m.userData.pose!=='function')continue;
  posed++;
  if(!Array.isArray(m.userData.poseOrder)){bad(`assets/creatures.js ${name}: pose() does not take the options form; end the builder with return adaptPose(root,[...positional option names]) (src/lib/anim.js)`);continue}
  // the options form with every option set must land on the same pose as the positional form
  const order=m.userData.poseOrder,vals=order.map((k,i)=>typeof k==='string'&&/^(rage|carrying|speaking|flying|slow)$/.test(k)?true:0.3+i*0.1);
  const a=build(),b=build();
  a.userData.pose(1.7,...vals);b.userData.pose(1.7,Object.fromEntries(order.map((k,i)=>[k,vals[i]])));
  if(snap(a)!==snap(b))bad(`assets/creatures.js ${name}: pose(t,{...}) and pose(t,...positional) disagree: check the order list given to adaptPose`);
  const c=build();try{c.userData.pose(1.7,{})}catch(e){bad(`assets/creatures.js ${name}: pose(t,{}) throws: ${e.message}`)}
}
if(!posed)bad('no animated model found in src/assets/creatures.js: has the *Model naming changed?');

if(fails.length){console.error('mob_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`mob_check ok: ${MOB_DEFS.length} creatures (${MOB_DEFS.map(d=>d.id).join(', ')}), ${ALLOW.length} allowed game.js lines, ${posed} catalog poses take the options form`);
