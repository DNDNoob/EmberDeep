// node tools/floor_check.mjs  -- static check of the floor-type registry (src/floors/). No browser.
// For every registered floor kind: required fields, only known hook names, complete physics hooks, a unique kind, no orphan files in src/floors/.
// Also fails when src/game.js gains a comparison against a registered floor kind ('cave', 'back', ...) or a line that chains two floor types
// (F.haunted ... F.castle ...), unless it is in ALLOW below. Put the rule on the descriptor in src/floors/<kind>.js and read it with floorDef(F.kind).
// Workflow: docs/floors.md. Start from src/floors/_template.js.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const fails=[];const bad=m=>fails.push(m);

const {ORDER,FLOOR_KINDS,floorKindAt,floorDef}=await imp('floors/index.js');
const gameSrc=readFileSync(resolve(root,'src/game.js'),'utf8');

// ---- game.js lines that still compare floor types ------------------------------------------------------------------------
// Each row: a regex matching the whole source line, how many lines it covers (so a new copy is caught), and why it stays.
const ALLOW=[
  {re:/!archiveRoute&&!F\.forestRoutes&&!F\.haunted&&T\.length===1/,n:1,why:'mob distance field: the shortcut skips floors whose tiles mobs cannot all cross; needs a per-kind mobEdge hook next to hauntedMobEdge'},
  {re:/hauntedMobEdge\(cx,cy,nx,ny\)&&\(!F\.forestRoutes/,n:1,why:'mob distance field flood: the tile test for haunted doors, forest roots and the archive aisle (same follow-up as above)'},
  {re:/function mpTouching\(T,s\)/,n:1,why:'a mob reaches a player above the archive floor, and needs a line of sight in the house; reads game.js los()'},
  {re:/\(!F\.forestRoutes\|\|!forestRootTile\(F\.forestRoutes,T\.tx,T\.ty\)\)&&\(!F\.haunted\|\|los\(/,n:1,why:'mob chase test: roots shelter you, the house needs a line of sight (same follow-up as above)'},
  {re:/const routes=F\.forestRoutes,castle=F\.castle,haunted=F\.haunted,PH=/,n:1,why:'declares the per-kind locals the player step still uses for ladders, hatches, house doors and wading; physics itself goes through PH'},
];

const KINDS=FLOOR_KINDS.join('|');
const KIND_TEST=new RegExp(`\\bkind\\s*[!=]==?\\s*'(?:${KINDS})'|\\[(?:'(?:${KINDS})',?\\s*){2,}\\]\\.includes`);
// the floor-type objects and flags that hang off F: two of them on one line is a chain
const FREF=/\bF\??\.(haunted|castle|archive|forest|rings|forestRoutes|dark|back)\b/g;
const used=ALLOW.map(()=>0);
gameSrc.split('\n').forEach((line,i)=>{
  if(/^\s*\/\//.test(line))return;
  const kinds=new Set([...line.matchAll(FREF)].map(m=>m[1]==='forestRoutes'?'forest':m[1]));
  const lit=line.match(KIND_TEST);
  if(!lit&&kinds.size<2)return;
  const k=ALLOW.findIndex(a=>a.re.test(line));
  if(k<0)bad(`src/game.js:${i+1} ${lit?`compares a floor kind (${lit[0].trim()})`:`chains floor types (${[...kinds].join(', ')})`}. Add a hook or flag to the descriptor in src/floors/ and call floorDef(F.kind), or add an ALLOW row in tools/floor_check.mjs with a reason.`);
  else used[k]++;
});
ALLOW.forEach((a,k)=>{if(used[k]>a.n)bad(`game.js has ${used[k]} lines matching ${a.re} (allowed ${a.n}): move the new one to a descriptor`);else if(used[k]===0)bad(`stale ALLOW row ${a.re}: remove it from tools/floor_check.mjs`)});

// ---- descriptors ---------------------------------------------------------------------------------------------------------
const KNOWN=new Set(['kind','label','archiveEntry','at','bi','ix','biForced','title','genTitle','dark','back','forest','multilevel','balcony','songGlitch','noDoors','noPlace',
  'previewDepth','warmNext','bossHall','generate','layout','half','cellCount','carve','carveLate','startAt','safe','safeCell','pillars','spawn','yaw','gate','pockets',
  'rubble','litter','sconces','wallProps','panels','oilK','sconceDiv','noBanners','stripBanners','stal','trapCells','propTypes','extend','wet','physics',
  'cameraCeiling','noClipAt','mobBlocked','reserved','ceiling','topAt','uvHeight','wallQuad','northWall','afterDock','drawExtra','drawStatic','groundQuad',
  'peaceful','askDescend','shardBeam','daylight',
  'dockWall','stepWalls','ownPillars','fogK','sanctuaryFront','mesh','ownsMesh','disposeMesh','lamps','sconceY','sconceTint','sky','env','torchK','ambZero','openSky','decorate','air']);
const PHYSICS=new Set(['has','ground','headroom','eyeHeadroom','blocked','cameraBlocked','cameraGround','mobGround','snap']);
const fn=new Set(['at','warmNext','generate','layout','half','carve','carveLate','startAt','safeCell','spawn','trapCells','propTypes','extend','cameraCeiling','noClipAt','mobBlocked','reserved','ceiling','topAt','uvHeight','wallQuad','northWall','afterDock','drawExtra','drawStatic','groundQuad','dockWall','mesh','ownsMesh','disposeMesh','decorate','air']);
function checkDef(d,at){
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.kind||''))bad(`${at}: kind must be a lowercase word`);
  if(typeof d.label!=='string'||!d.label)bad(`${at}: label is required (the name shown for the floor type)`);
  for(const key of Object.keys(d))if(!KNOWN.has(key))bad(`${at}: unknown field '${key}' (add it to KNOWN in tools/floor_check.mjs and to the hook list in src/floors/index.js when a feature reads it)`);
  for(const key of fn)if(d[key]!==undefined&&typeof d[key]!=='function')bad(`${at}: ${key} must be a function`);
  if(d.pillars!==undefined&&d.pillars!==false&&typeof d.pillars!=='function')bad(`${at}: pillars must be false or a function`);
  if(d.carve&&!d.extend)bad(`${at}: carve() needs extend(floor,c) so the carved data reaches the floor`);
  if(d.carveLate&&(!d.extend||!d.startAt))bad(`${at}: carveLate() needs extend() and startAt()`);
  if(d.mesh&&!(d.ownsMesh&&d.disposeMesh))bad(`${at}: a hand-built mesh needs ownsMesh(mesh) and disposeMesh(mesh) to free it`);
  if(d.lamps&&(typeof d.lamps.list!=='function'||!d.lamps.col||!d.lamps.power))bad(`${at}: lamps needs {list(F),col,power}`);
  if(d.physics){
    for(const key of Object.keys(d.physics))if(!PHYSICS.has(key))bad(`${at}: unknown physics hook '${key}'`);
    for(const key of ['has','ground','headroom','blocked'])if(typeof d.physics[key]!=='function')bad(`${at}: physics.${key} is required once a floor has physics`);
  }
}
const seen=new Set();
for(const d of ORDER){
  const at=`floor kind ${d.kind}`;
  if(seen.has(d.kind))bad(`${at}: registered twice`);
  seen.add(d.kind);
  checkDef(d,at);
  if(d.kind!=='maze'&&d.at&&d.previewDepth!==undefined&&floorKindAt(d.previewDepth)!==d.kind)bad(`${at}: previewDepth ${d.previewDepth} is a '${floorKindAt(d.previewDepth)}' floor`);
  if(floorDef(d.kind)!==d)bad(`${at}: floorDef does not return its own descriptor`);
}
if(ORDER[ORDER.length-1].kind!=='maze')bad("the order must end with 'maze', the fallback");
if(ORDER[0].kind!=='arena')bad("the order must start with 'arena': a boss arena beats every other floor type");
// files in src/floors/ named for a kind nobody registered (a helper module belongs next to the feature, not in the registry)
const registered=new Set(ORDER.map(d=>d.kind));
for(const f of readdirSync(resolve(root,'src/floors'))){
  if(!f.endsWith('.js')||/^(index|_template)\.js$/.test(f))continue;
  if(!registered.has(f.replace(/\.js$/,'')))bad(`src/floors/${f} is not registered in src/floors/index.js (one file per floor kind, named for the kind)`);
}

// ---- the starter template must stay loadable and unregistered ---------------------------------------------------------------
try{
  const t=(await imp('floors/_template.js')).default;
  if(registered.has(t.kind))bad(`_template.js is registered as '${t.kind}': copy it instead of registering it`);
  checkDef(t,'_template.js');
}catch(e){bad('src/floors/_template.js does not load: '+e.message)}

if(fails.length){console.error('floor_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`floor_check ok: ${ORDER.length} floor kinds (${FLOOR_KINDS.join(', ')}), ${ALLOW.length} allowed game.js chains`);
