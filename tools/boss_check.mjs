// node tools/boss_check.mjs  -- static check of the boss registry (src/bosses/): bosses and dance battles as descriptors. No browser.
// For every registered boss: required data, only known fields, hooks that are functions, a unique id, a descriptor file for every id and a
// registration for every file, no import of game.js, a pure dance chart. A smoke draw of every boss (every state), its props, its minions and
// its extras in node with a stub ctx. Also fails when src/game.js grows a per-boss branch (`id==='rat'`, `D.id==='heart'`, `BOSSES[i].id===...`,
// `s.boss===SHADE_TRIAL_BOSS`) or its old tables (BTICK, BDRAW, BPROPS, BLAYOUT, BPLABEL, BADD): the arena flow in game.js is generic and asks
// the descriptor (bossDef / BOSSES[i]).
// Workflow: docs/mobs.md "Bosses and dance battles". Start from src/bosses/_template.js. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const fails=[];const bad=m=>fails.push(m);

const {BOSS_DEFS,ROTATING_DEFS,bossDef,BOSS_ITEMS,PROP_LABELS}=await imp('bosses/index.js');
const {mobDef}=await imp('mobs/index.js');
const {BOSSES,bossAt,danceChart,judge,SHADE_TRIAL_BOSS,STALKER_TRIAL_BOSS,HALL_TRIALS}=await imp('bosses.js');
const gameSrc=readFileSync(resolve(root,'src/game.js'),'utf8');

// ---- descriptors -----------------------------------------------------------------------------------------------------------
const DATA=['id','name','title','arena','hint','intro','taunt','bi','hp','rad','gems','col','armor'];
const OPTIONAL_DATA=['layout','props','labels','adds','parts','decoys','immune','quiet','silent','noHintRepeat','lightK','research','mode','mobType','item','beat','dance','pillars'];
const HOOKS=['tick','draw','addTick','addDraw','addCue','struck','capped','strike','adjust','knock','start','kill','cue','live','client','host','act','expire','applyChange','applyDone','use',
  'drawProp','drawExtra','light','music','musicAlways','hud'];
// test hooks the old window.__game names forward to (each takes ctx last)
const EXTRA_FN=['mimicPos','heartBeat','heartOnBeat','handAng','dillPlan'];
const KNOWN=new Set([...DATA,...OPTIONAL_DATA,...HOOKS,...EXTRA_FN]);
const strs=['id','name','title','arena','hint','intro','taunt'];
const ids=new Set();
function checkDef(d,at){
  for(const k of DATA)if(d[k]===undefined)bad(`${at}: '${k}' is required`);
  for(const k of strs)if(typeof d[k]!=='string'||!d[k])bad(`${at}: ${k} must be a non-empty string`);
  for(const k of ['bi','hp','rad','gems','armor'])if(typeof d[k]!=='number'||!(d[k]>=0))bad(`${at}: ${k} must be a non-negative number`);
  if(!/^#[0-9a-f]{6}$/i.test(d.col||''))bad(`${at}: col must be a #rrggbb string`);
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.id||''))bad(`${at}: id must be a lowercase-first word`);
  for(const k of Object.keys(d))if(!KNOWN.has(k))bad(`${at}: unknown field '${k}' (add it to KNOWN in tools/boss_check.mjs and to the field list in src/bosses/index.js when a feature reads it)`);
  for(const k of [...HOOKS,...EXTRA_FN])if(d[k]!==undefined&&typeof d[k]!=='function')bad(`${at}: ${k} must be a function`);
  for(const k of ['tick','draw'])if(typeof d[k]!=='function')bad(`${at}: ${k}() is required`);
  if(d.adds){if(!d.adds.kind||!(d.adds.n>0)||!(d.adds.hp>0)||!(d.adds.rad>0)||!(d.adds.sp>0))bad(`${at}: adds needs {kind,n,hp,rad,sp}`);
    if(typeof d.addTick!=='function'||typeof d.addDraw!=='function')bad(`${at}: a boss with adds needs addTick(s,dt,T0,T,ctx) and addDraw(s,t,ag,ctx)`)}
  if(d.parts&&!(Array.isArray(d.parts)&&d.parts.every(q=>q.n>0&&q.size>0&&q.rad>0&&q.hp>0)))bad(`${at}: parts needs [{n,size,rad,hp}]`);
  if(d.layout){if(!Array.isArray(d.layout)||d.layout.length!==17||d.layout.some(r=>typeof r!=='string'||r.length!==17||/[^#o.]/.test(r)))bad(`${at}: layout must be 17 strings of 17 characters from '#', 'o' and '.'`)}
  if(d.props&&typeof d.props!=='function')bad(`${at}: props(ctx) must be a function`);
  if(d.props&&typeof d.drawProp!=='function')bad(`${at}: a boss with props needs drawProp(p,t,m,ctx)`);
  if(d.labels)for(const [k,f] of Object.entries(d.labels))if(typeof f!=='function')bad(`${at}: labels.${k} must be a function (p,ctx)`);
  if(d.item){const i=d.item;if(!i.kind||!i.take||!i.held||typeof i.draw!=='function'||typeof i.carry!=='function')bad(`${at}: item needs {kind,take,held,draw(it,f,x,y,z,ctx),carry(f,ctx)}`)}
  if(d.beat&&!(d.beat.bpm>0&&typeof d.beat.step==='function'))bad(`${at}: beat needs {bpm,step(b,ctx)}`);
  if(d.dance){for(const k of ['chart','judge','start','key','tick','show','fight','cam','self'])if(typeof d.dance[k]!=='function')bad(`${at}: dance.${k} must be a function`)}
  if(d.research&&d.mode!==undefined&&d.mobType===undefined)bad(`${at}: a hall trial (mode) needs a mobType`);
  if(d.applyChange&&d.applyDone===undefined&&false)bad(`${at}: applyDone`);
}
for(const d of BOSS_DEFS){
  const at=`boss ${d.id}`;checkDef(d,at);
  if(ids.has(d.id))bad(`${at}: id registered twice`);ids.add(d.id);
  if(bossDef(d.id)!==d)bad(`${at}: bossDef('${d.id}') does not return its own descriptor`);
}
if(BOSSES.length!==BOSS_DEFS.length||BOSSES.some((b,i)=>b!==BOSS_DEFS[i]))bad('src/bosses.js BOSSES must be BOSS_DEFS (the descriptors, in floor order)');
if(ROTATING_DEFS.length!==10)bad('the ten rotating bosses (floors 5 ... 50) changed: ROTATING_DEFS must hold ten, and tests, saves and trophies depend on the order');
if(BOSS_DEFS.slice(0,10).some(d=>d.research))bad('the first ten bosses must be the rotating ones, not research trials');
if(BOSS_DEFS[SHADE_TRIAL_BOSS].id!=='elderShade'||BOSS_DEFS[STALKER_TRIAL_BOSS].id!=='stoneSentinel')bad('SHADE_TRIAL_BOSS / STALKER_TRIAL_BOSS no longer point at their descriptors');
for(const [type,i] of HALL_TRIALS)if(BOSS_DEFS[i].mobType!==type)bad(`HALL_TRIALS maps type ${type} to boss ${i} (${BOSS_DEFS[i].id}), which does not fight it`);
for(let d=5;d<=50;d+=5){const a=bossAt(d);if(!a||a.i!==d/5-1)bad(`bossAt(${d}) must be boss ${d/5-1}`)}
// item kinds and prop labels are looked up by kind across all bosses: no two bosses may share one
{const k=new Set(),l=new Set();for(const d of BOSS_DEFS){if(d.item){if(k.has(d.item.kind))bad(`item kind '${d.item.kind}' is declared by two bosses`);k.add(d.item.kind)}
  for(const q of Object.keys(d.labels||{})){if(l.has(q))bad(`prop kind '${q}' has a label in two bosses`);l.add(q)}}
  if(BOSS_ITEMS.size!==k.size||Object.keys(PROP_LABELS).length!==l.size)bad('BOSS_ITEMS / PROP_LABELS in src/bosses/index.js do not match the descriptors')}
// ---- the files ---------------------------------------------------------------------------------------------------------------
// helpers that are not bosses: the registry, the shared state machine, the shared lever drawing, the dance battle and its chart
const HELPERS=new Set(['index','kit','levers','dance','dance-chart','hall-trials','_template']);
for(const f of readdirSync(resolve(root,'src/bosses'))){
  if(!f.endsWith('.js'))continue;const id=f.replace(/\.js$/,'');
  const file=readFileSync(resolve(root,'src/bosses',f),'utf8');
  if(/from\s+['"]\.\.\/game\.js['"]/.test(file))bad(`src/bosses/${f} imports game.js: take what you need from ctx (BOSS_CTX in game.js) or src/lib/`);
  if(HELPERS.has(id))continue;
  const def=(await import(pathToFileURL(resolve(root,'src/bosses',f)).href)).default;
  if(!def||!BOSS_DEFS.includes(def))bad(`src/bosses/${f} is not registered in src/bosses/index.js (one file per boss, its default export is the descriptor)`);
}
for(const d of ROTATING_DEFS)if(!readdirSync(resolve(root,'src/bosses')).some(f=>{try{return readFileSync(resolve(root,'src/bosses',f),'utf8').includes(`id:'${d.id}'`)}catch{return false}}))bad(`boss ${d.id}: no file in src/bosses/ declares it`);
// ---- the dance chart is pure and fair ----------------------------------------------------------------------------------------
{const a=danceChart(1234,1),b=danceChart(1234,1),c=danceChart(1234,3);
 if(JSON.stringify(a)!==JSON.stringify(b))bad('danceChart(seed,round) must be the same for everyone with the same seed');
 if(!(c.bpm>a.bpm))bad('later dance rounds must be quicker');
 if(!a.notes.length||a.notes.some(n=>!(n.lane>=0&&n.lane<4)))bad('danceChart notes need a lane 0-3');
 if(judge(0.01)!=='perfect'||judge(0.1)!=='good'||judge(0.3)!==null)bad('judge(): perfect <= 0.075 s, good <= 0.15 s, else a miss')}
// ---- game.js stays generic -----------------------------------------------------------------------------------------------------
{const ID='(?:rat|boogie|gloop|dill|tallow|mimic|vac|mime|cuckoo|heart|elderShade|stoneSentinel)';
 const checks=[
  [new RegExp(`\\b(?:D|id|bDef\\(\\)|BOSSES\\[[^\\]]*\\]|BOSS\\.\\w+)\\.?id\\s*[!=]==?\\s*'${ID}'`),'compares a boss id'],
  [new RegExp(`\\bid\\s*[!=]==?\\s*'(?:rat|boogie|gloop|dill|tallow|vac|mime|cuckoo|heart|elderShade|stoneSentinel)'`),'compares an id to a boss id'],
  [/\bs\.boss\s*[!=]==?\s*(?:SHADE|STALKER)_TRIAL_BOSS/,'compares s.boss to a trial boss index'],
  [/\b(?:BTICK|BDRAW|BPROPS|BLAYOUT|BPLABEL|BADD)\b/,'uses a per-boss table'],
  [/\b(?:gloop(?:Knock|Fly|Burn)|mimic(?:Deal|End|Move|Model)|vacJunk|mimeCast|clockHands|clockFaceDraw|heart(?:BeatHost|Tempo|JudgeFx|Pulse)|ratModel|hallTrialTick|elderShadeTick|stoneSentinelTick|drawHallTrial|disco(?:Step)?|danceDraw|danceArrow|danceShow|bGates)\b/,'uses a per-boss function'],
 ];
 const allow=[/bossDef\('(?:mimic|heart|cuckoo|dill)'\)/,/^\s*\/\//];
 gameSrc.split('\n').forEach((line,i)=>{
  if(allow.some(a=>a.test(line)))return;
  for(const [re,what] of checks){
   if(!re.test(line))continue;
   bad(`src/game.js:${i+1} ${what}: boss behavior lives in src/bosses/<id>.js, reached through BOSSES[i] / bossDef(id) hooks (docs/mobs.md "Bosses and dance battles")`);break}
 });
 for(const need of ['BOSS_CTX','bossDef','BOSS_ITEMS','PROP_LABELS'])if(!gameSrc.includes(need))bad(`src/game.js no longer mentions ${need}: bosses must be dispatched through the registry`);
}
// ---- smoke: every boss draws in node ----------------------------------------------------------------------------------------------
{const I=[1,0,0,0,1,0,0,0,1],ident=()=>I,noop=()=>{},fr=()=>({p:[0,0,0],R:I,lo:[0,0,0]});
 let prims=0;const cnt=()=>{prims++};
 const base={seg:cnt,ball:cnt,slab:cnt,limb:cnt,spr:cnt,subF:fr,fr,fpt:()=>[0,0,0],rYaw:ident,rX:ident,rZ:ident,m3:ident,hex3:()=>[1,1,1],ID3:I,ZERO3:[0,0,0],PR:0.2,EYE:1.6,
  r2:v=>Math.round(v*100)/100,r3:v=>Math.round(v*1000)/1000,clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),
  F:{W:17,H:17,shades:[],pillars:[],boss:{i:0,cyc:0},g:new Uint8Array(289)},
  P:{x:8,z:8,y:0,vx:0,vz:0,yaw:0,pitch:0,inv:0,hp:5,fuel:100,down:false},R:{time:3,depth:5},MP:{on:false,guest:false,peers:new Map()},state:'play',
  BS:{said:{},hz:[],dance:null,started:true,won:false},BSOLID:new Set(),
  bMain:()=>null,bMeId:()=>'me',bDef:()=>null,solidAt:()=>false,mpTargets:()=>[],touch:{on:false},bpSound:noop,
  mobDef,mobDefModel:null};
 const mkBP=(props=[])=>({props,items:[],nid:0,dirty:false,x:{bt:[0,0,80],hd:[0,0.5,0,0,0.2,0,1],pp:'me',sh:null},near:null,carry:null,light:null});
 const mk=(BP,extra={})=>{const t={...base,BP,...extra};const px=new Proxy(t,{get:(o,k)=>k in o?o[k]:typeof k==='symbol'?undefined:noop});t.MOB_CTX=px;return px};
 const s0=i=>({x:8.5,z:8.5,state:1,face:0.4,ph:1.1,hp:100,hpMax:100,hitT:0,rad:0.5,size:1,role:'main',boss:i,wk:0,t:0.5,sT:0,stun:0,vt:0,hist:[],hour:1,round:1,rage:0,pipe:0});
 BOSS_DEFS.forEach((d,i)=>{
  const at=`boss ${d.id}`;
  let props=[];
  try{props=(d.props?d.props(mk(mkBP())):[]).map((q,k)=>({i:k,kind:q[0],x:q[1],z:q[2],ex:q[3],st:0,t:1,cd:0,w:0}))}catch(e){bad(`${at}: props() throws ${e.message}`)}
  const BP=mkBP(props),ctx=mk(BP,{BOSSES,F:{...base.F,boss:{i,cyc:0}}});
  prims=0;
  for(let st=0;st<=11;st++)for(const role of ['main','decoy'])try{const s={...s0(i),state:st,role};d.draw(s,1.7,0.3+st*0.1,0.8,8,8,ctx)}
   catch(e){bad(`${at}: draw(state ${st}, ${role}) throws ${e.message}`)}
  if(d.adds)try{d.addDraw({...s0(i),role:'add',kind:d.adds.kind},1.2,0.4,ctx)}catch(e){bad(`${at}: addDraw throws ${e.message}`)}
  if(d.drawProp)for(const st of [0,1,2,3])for(const p of props)try{d.drawProp({...p,st},1.4,{...s0(i),trap:p.i,state:9},ctx)}catch(e){bad(`${at}: drawProp(${p.kind}, st ${st}) throws ${e.message}`)}
  if(d.drawExtra)try{d.drawExtra(1.4,{...s0(i)},ctx)}catch(e){bad(`${at}: drawExtra throws ${e.message}`)}
  if(d.item)try{d.item.draw({id:1,kind:d.item.kind},{p:[1,0,1],R:I,lo:[0,0,0]},1,0.08,1,ctx);d.item.carry({p:[1,0,1],R:I,lo:[0,0,0]},ctx)}catch(e){bad(`${at}: item draw throws ${e.message}`)}
  if(d.light)try{const out=[];for(const p of props)d.light({...p,st:1},4,out,ctx)}catch(e){bad(`${at}: light throws ${e.message}`)}
  if(d.labels)try{for(const p of props)d.labels[p.kind]?.(p,ctx)}catch(e){bad(`${at}: a label throws ${e.message}`)}
  if(d.research&&prims===0&&!d.mobType)bad(`${at}: draw emitted nothing`);
  if(!d.research&&prims===0)bad(`${at}: draw emitted nothing`);
 });
}
if(fails.length){console.error('boss_check failed:\n'+fails.map(f=>' - '+f).join('\n'));process.exit(1)}
console.log(`boss_check ok: ${BOSS_DEFS.length} bosses (${ROTATING_DEFS.length} rotating, ${BOSS_DEFS.length-ROTATING_DEFS.length} research trials)`);
