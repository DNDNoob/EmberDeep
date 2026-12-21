// node tools/mob_check.mjs  -- static check of the creature registry (src/mobs/) and the standard pose signature. No browser.
// For every registered creature: required fields, only known fields, a type and id that match a row of src/mob-research.js, a unique type
// and id, no import of game.js, no orphan files in src/mobs/. Also fails when src/game.js grows a draw/tick branch for a migrated creature
// (buildTroll, trollTick, `s.type===9?build...`) outside ALLOW below, and when a catalog model in src/assets/creatures.js has a pose() that
// does not accept the options form pose(t,{speed,state,attack,fallen,...}) (adaptPose in src/lib/anim.js).
// Also the character registry (src/characters/: the NPCs, the Keeper and the Groundskeeper): fields, registration, a smoke draw of every NPC
// in node, the Groundskeeper's standard pose, and no buildNpc-style functions left in game.js.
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
const KNOWN=new Set(['type','id','draw','model','tick','hp','hit','gems','pose','wall','mapColor','clientTick']);
const FN=['draw','model','tick','wall','clientTick'];
function checkDef(d,at){
  if(!Number.isInteger(d.type))bad(`${at}: type must be the integer shade type`);
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.id||''))bad(`${at}: id must be a lowercase word (the src/mob-research.js id)`);
  if(d.hit!==undefined&&!(Array.isArray(d.hit)&&d.hit.length===3&&d.hit.every(Number.isInteger)&&d.hit[0]>=1&&d.hit[1]>=2&&d.hit[2]>=0&&d.hit[0]*d.hit[1]+d.hit[2]<=30))bad(`${at}: hit must be [count, sides, bonus] whole numbers, at most 30 damage`);
  for(const key of Object.keys(d))if(!KNOWN.has(key))bad(`${at}: unknown field '${key}' (add it to KNOWN in tools/mob_check.mjs and to the field list in src/mobs/index.js when a feature reads it)`);
  if(typeof d.draw!=='function')bad(`${at}: draw(s,t,ex,ez,ctx) is required`);
  for(const key of FN)if(d[key]!==undefined&&typeof d[key]!=='function')bad(`${at}: ${key} must be a function`);
  for(const key of ['hp','gems'])if(d[key]!==undefined&&!(typeof d[key]==='number'&&d[key]>=0))bad(`${at}: ${key} must be a non-negative number`);
  if(d.mapColor!==undefined&&!/^#[0-9a-f]{6}$/i.test(d.mapColor))bad(`${at}: mapColor must be a #rrggbb string`);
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

// ---- player forms (src/forms/): a pug, a rat, a plague rat, a hedgehog, a baby ------------------------------------------------------
// One descriptor per body, registered in src/forms/index.js. game.js must not grow its own buildHedgehog/buildCritter/buildBaby back.
const {FORM_DEFS,formDef,drawForm}=await imp('forms/index.js');
const FORM_KNOWN=new Set(['form','id','draw']);
const formNums=new Set(),formIds=new Set();
for(const d of FORM_DEFS){
  const at=`form ${d.id}`;
  if(!Number.isInteger(d.form)||d.form<1)bad(`${at}: form must be the integer wofForm() returns (1 and up)`);
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.id||''))bad(`${at}: id must be a lowercase word`);
  for(const key of Object.keys(d))if(!FORM_KNOWN.has(key))bad(`${at}: unknown field '${key}' (add it to FORM_KNOWN in tools/mob_check.mjs and to the field list in src/forms/index.js)`);
  if(typeof d.draw!=='function')bad(`${at}: draw(p,t,self,ctx) is required`);
  if(formNums.has(d.form))bad(`${at}: form ${d.form} registered twice`);if(formIds.has(d.id))bad(`${at}: id registered twice`);
  formNums.add(d.form);formIds.add(d.id);
  if(formDef(d.form)!==d)bad(`${at}: formDef(${d.form}) does not return its own descriptor`);
}
{const idx=readFileSync(resolve(root,'src/forms/index.js'),'utf8');
 for(const f of readdirSync(resolve(root,'src/forms'))){
  if(!f.endsWith('.js')||/^(index|_template)\.js$/.test(f))continue;
  if(!idx.includes(`'./${f}'`))bad(`src/forms/${f} is not imported by src/forms/index.js`);
  if(/from\s+['"]\.\.\/game\.js['"]/.test(readFileSync(resolve(root,'src/forms',f),'utf8')))bad(`src/forms/${f} imports game.js: take what you need from ctx (FORM_CTX in game.js) or src/lib/`)}}
// smoke: every form draws in node with stub primitives, in the first-person and third-person bodies (a missing ctx name shows here, not in the game)
{const I=[1,0,0,0,1,0,0,0,1],ident=()=>I,fr=()=>({p:[0,0,0],R:I}),noop=()=>{};
 const ctx={seg:noop,ball:noop,slab:noop,limb:noop,subF:fr,fpt:()=>[0,0,0],rYaw:ident,rZ:ident,m3:ident,viewY:y=>0.5+y,crying:()=>true};
 for(const d of FORM_DEFS)for(const self of [false,true])for(const curl of [0,1,2]){
  try{const r=drawForm({id:'me',rx:1,rz:1,ry:0.1,ryaw:0.5,rpitch:0.2,walk:2,spd:2,curl,fat:true,pox:true},1.5,d.form,self,ctx);
   if(!Array.isArray(r?.torch)||r.torch.length!==3)bad(`form ${d.id}: draw must return {torch:[x,y,z]}`)}
  catch(e){bad(`form ${d.id}: draw(self=${self},curl=${curl}) throws ${e.message}`)}}}
// ---- avatars (src/avatars/): the Delver, the T-pose figure and the rigs that stand a player in a room ----------------------------------
const {AVATAR_DEFS,avatarDef}=await imp('avatars/index.js');
const avIds=new Set();
for(const d of AVATAR_DEFS){
  const at=`avatar ${d.id}`;
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.id||''))bad(`${at}: id must be a lowercase word`);
  for(const key of Object.keys(d))if(!['id','draw'].includes(key))bad(`${at}: unknown field '${key}' (add it to tools/mob_check.mjs and to the field list in src/avatars/index.js)`);
  if(typeof d.draw!=='function')bad(`${at}: draw(...,ctx) is required`);
  if(avIds.has(d.id))bad(`${at}: id registered twice`);avIds.add(d.id);
  if(avatarDef(d.id)!==d)bad(`${at}: avatarDef('${d.id}') does not return its own descriptor`);
}
{const idx=readFileSync(resolve(root,'src/avatars/index.js'),'utf8');
 for(const f of readdirSync(resolve(root,'src/avatars'))){
  if(!f.endsWith('.js')||f==='index.js')continue;
  if(!idx.includes(`'./${f}'`)&&!readdirSync(resolve(root,'src/avatars')).some(g=>g!==f&&readFileSync(resolve(root,'src/avatars',g),'utf8').includes(`'./${f}'`)))bad(`src/avatars/${f} is not imported by src/avatars/index.js (or by a file it imports)`);
  if(/from\s+['"]\.\.\/game\.js['"]/.test(readFileSync(resolve(root,'src/avatars',f),'utf8')))bad(`src/avatars/${f} imports game.js: take what you need from ctx (AVATAR_CTX in game.js) or src/lib/`)}}
// smoke: the Delver and the T-pose draw in node with stub primitives, dancing, holding a weapon, as a form, and mid-Mimic-turn
{const I=[1,0,0,0,1,0,0,0,1],ident=()=>I,fr=()=>({p:[0,0,0],R:I}),noop=()=>{};
 const forms={seg:noop,ball:noop,slab:noop,limb:noop,subF:fr,fpt:()=>[0,0,0],rYaw:ident,rZ:ident,m3:ident,viewY:y=>0.5+y,crying:()=>false};
 const ctx={seg:noop,ball:noop,slab:noop,limb:noop,subF:fr,fpt:()=>[0,0,0],rYaw:ident,rX:ident,rZ:ident,m3:ident,face:noop,AV:1.07,ID3:I,forms,time:()=>5,heldWeapon:noop};
 const base={id:'me',col:[0.6,0.3,0.2],look:0,rx:1,rz:1,ry:0,ryaw:0.5,rpitch:0.2,spd:1,walk:2,crouchBlend:0.3};
 for(const [name,p,rev] of [['plain',base],['emote',{...base,spd:0,emote:{id:0,t0:3}}],['weapon',{...base,weapon:'sword',fat:true,pox:true,bob:true,mirror:true}],['dance',{...base,dz:{t:4.8,lane:2}}],['ko',{...base,ko:2}],['form',{...base,hedge:true,curl:1}],['mimic',base,0.6]])
  try{const r=avatarDef('player').draw(p,1.5,rev,0.5,ctx);if(!Array.isArray(r?.torch)||r.torch.length!==3)bad(`avatar player (${name}): draw must return {torch:[x,y,z]}`)}
  catch(e){bad(`avatar player (${name}): draw throws ${e.message}`)}
 for(const kind of ['pale','tpose'])try{avatarDef('tpose').draw({x:0,z:0,yaw:0.3,col:[0.5,0.5,0.5],kind},1,ctx)}catch(e){bad(`avatar tpose (${kind}): draw throws ${e.message}`)}}
// game.js keeps no body-building functions of its own for the forms or the avatars
for(const [i,line] of lines.entries()){
  if(/^\s*\/\//.test(line))continue;
  const m=line.match(/\b(?:function\s+|(?:const|let)\s+)(build(?:Hedgehog|Critter|Baby|Player|Tpose)|playerHead|playerCloakTrim|mimicMaw)\b/);
  if(m)bad(`src/game.js:${i+1} defines ${m[1]}: player forms live in src/forms/ and avatars in src/avatars/ (docs/mobs.md, "Player forms and avatars")`);
  const c=line.match(/\bbuild(?:Hedgehog|Critter|Baby|Player|Tpose)\(/);
  if(c)bad(`src/game.js:${i+1} calls ${c[0]}: use drawForm(p,t,form,self,FORM_CTX) / avatarDef('player').draw(p,t,rev,et,AVATAR_CTX)`);
}

// ---- characters (src/characters/): the NPCs, the Keeper and the Groundskeeper ----------------------------------------------------------
// One descriptor per character, registered in src/characters/index.js. A drawn NPC has draw(n,B,s,out,ctx); a model character (the Groundskeeper)
// has model() and idle(). game.js must not grow its own buildNpc/buildKeeperSculpt/potBuildBrewer/smithBuild/humanoidFrames back.
const {CHARACTER_DEFS,characterDef,drawNpc}=await imp('characters/index.js');
const CH_KNOWN=new Set(['id','draw','model','idle','seated','headY','faceSafe','warm']);
const chIds=new Set();
for(const d of CHARACTER_DEFS){
  const at=`character ${d.id}`;
  if(!/^[a-z][a-zA-Z0-9]*$/.test(d.id||''))bad(`${at}: id must be a lowercase word`);
  for(const key of Object.keys(d))if(!CH_KNOWN.has(key))bad(`${at}: unknown field '${key}' (add it to CH_KNOWN in tools/mob_check.mjs and to the field list in src/characters/index.js)`);
  if((typeof d.draw==='function')===(typeof d.model==='function'))bad(`${at}: exactly one of draw(n,B,s,out,ctx) (a drawn NPC) and model() (a catalog model) is required`);
  if(typeof d.model==='function'&&typeof d.idle!=='function')bad(`${at}: a model character needs idle(model,state,time)`);
  for(const key of ['headY','warm'])if(d[key]!==undefined&&!(typeof d[key]==='number'&&d[key]>0))bad(`${at}: ${key} must be a positive number`);
  if(chIds.has(d.id))bad(`${at}: id registered twice`);chIds.add(d.id);
  if(characterDef(d.id)!==d)bad(`${at}: characterDef('${d.id}') does not return its own descriptor`);
}
{const idx=readFileSync(resolve(root,'src/characters/index.js'),'utf8'),dir=readdirSync(resolve(root,'src/characters'));
 for(const f of dir){
  if(!f.endsWith('.js')||/^(index|_template)\.js$/.test(f))continue;
  const used=idx.includes(`'./${f}'`)||dir.some(g=>g!==f&&readFileSync(resolve(root,'src/characters',g),'utf8').includes(`'./${f}'`));
  if(!used)bad(`src/characters/${f} is not imported by src/characters/index.js (or by a file it imports)`);
  if(/from\s+['"]\.\.\/game\.js['"]/.test(readFileSync(resolve(root,'src/characters',f),'utf8')))bad(`src/characters/${f} imports game.js: take what you need from ctx (CHAR_CTX in game.js) or src/lib/`)}}
// smoke: every drawn NPC draws in node with stub primitives, idle and talking, near and far, with and without the safe-room props it reads
{const I=[1,0,0,0,1,0,0,0,1],ident=()=>I,fr=()=>({p:[0,0,0],R:I}),noop=()=>{};let prims=0;const cnt=()=>{prims++};
 const F={safe:{x:5,z:5,wheel:{x:2,z:3},brew:{cx:1,cz:1},smith:{ax:1,az:1}}};
 const mk=o=>({seg:cnt,ball:cnt,slab:cnt,limb:cnt,subF:fr,fpt:()=>[0,0,0],rYaw:ident,rX:ident,rZ:ident,m3:ident,face:cnt,ID3:I,F,Q:1,talk:null,studio:null,classic:true,
   WOF:{party:0,yell:0,done:true},PAT_PARTY:{shout:1.3,end:6.6},POT:{lastCol:null},keeperReady:()=>false,keeperWarm:noop,drawRecipe:noop,...o});
 const specs=[['keeper',{type:'keeper'}],['map',{type:'lurk',guise:'map'}],['delver',{type:'delver'}],['pat',{type:'pat'}],['sales',{type:'sales',walk:1,mv:1,pitch:true}],
   ['crunch',{type:'crunch',walk:1,mv:1,chew:true}],['tickle',{type:'tickle',walk:1,mv:1,gig:1,reach:1}],['brewer',{type:'brewer'}],['smith',{type:'smith',lock:true}]];
 for(const [id,spec] of specs){
  if(!characterDef(id))bad(`character ${id}: no descriptor registered for the NPC type '${id}' (src/characters/index.js)`);
  for(const [name,eye,talking,wof] of [['near',[1.5,0.7,0.5],false,{}],['talking',[1.2,0.7,0.2],true,{}],['far',[30,0.7,20],false,{}],['party',[1.5,0.7,0.5],false,{party:2.5}],['dead',[1.5,0.7,0.5],false,{fall:1}]]){
   const n={ph:1.3,x:0,z:0,used:true,...spec,...(wof.fall?{fall:1}:{})},ctx=mk({talk:talking?{npc:n}:null,WOF:{party:wof.party||0,yell:0,done:true}});
   try{const out=drawNpc(n,2.5,eye[0],eye[1],eye[2],0.016,ctx);
    if(!(Number.isFinite(out.top)&&out.top>0))bad(`character ${id} (${name}): drawNpc must return out.top, a positive height`);
    if(!Number.isFinite(n.hy)||!Number.isFinite(n.hp)||!Number.isFinite(n.yaw))bad(`character ${id} (${name}): the idle left a non-finite yaw or head angle`)}
   catch(e){bad(`character ${id} (${name}): drawNpc throws ${e.message}`)}}
  }
 if(!prims)bad('character smoke: nothing was drawn (are the stub primitives wired?)');
 // a Lurk in its delver guise sits and draws nothing of its own
 try{const n={type:'lurk',guise:'delver',ph:0.4,x:0,z:0},out=drawNpc(n,1,2,0.7,0,0.016,mk({}));if(out.top!==1)bad('character: a Lurk in its delver guise draws nothing (out.top stays 1)')}catch(e){bad('character lurk delver guise throws '+e.message)}}
// the Groundskeeper: the model builds, takes the standard pose in both forms and is shown or hidden by idle()
try{
  const gk=characterDef('groundskeeper'),a=gk.model(),b=gk.model();
  if(!Array.isArray(a.userData.poseOrder))bad('character groundskeeper: its pose() does not take the options form (adaptPose, src/lib/anim.js)');
  else{a.userData.pose(1.7,1,3,4,0.5);b.userData.pose(1.7,{state:1,x:3,z:4,face:0.5});
   if(JSON.stringify([a.position.toArray(),a.rotation.y])!==JSON.stringify([b.position.toArray(),b.rotation.y]))bad('character groundskeeper: pose(t,{...}) and pose(t,...positional) disagree')}
  gk.idle(a,{x:3,z:4,face:0.5,state:1,dead:false},1.7);if(!a.visible)bad('character groundskeeper: idle() hides a live guard');
  gk.idle(a,{x:3,z:4,face:0.5,state:1,dead:true},1.7);if(a.visible)bad('character groundskeeper: idle() shows a dead guard');
  gk.idle(a,undefined,1.7);if(a.visible)bad('character groundskeeper: idle() shows a guard that does not exist');
}catch(e){bad('character groundskeeper: '+e.message)}
// game.js keeps no body-building functions of its own for the NPCs
for(const [i,line] of lines.entries()){
  if(/^\s*\/\//.test(line))continue;
  const m=line.match(/\b(?:function\s+|(?:const|let)\s+)(buildNpc|buildKeeperSculpt|humanoidFrames|potBuildBrewer|smithBuild|buildGroundskeeper)\b/);
  if(m)bad(`src/game.js:${i+1} defines ${m[1]}: the NPCs live in src/characters/ (docs/mobs.md, "NPCs and the Keeper")`);
  const c=line.match(/\b(?:buildNpc|buildKeeperSculpt|potBuildBrewer|smithBuild|buildGroundskeeper)\(/);
  if(c)bad(`src/game.js:${i+1} calls ${c[0]}: use drawNpc(n,t,ex,ey,ez,dtR,CHAR_CTX) / characterDef('groundskeeper').model()`);
}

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
console.log(`mob_check ok: ${MOB_DEFS.length} creatures (${MOB_DEFS.map(d=>d.id).join(', ')}), ${ALLOW.length} allowed game.js lines, ${FORM_DEFS.length} player forms, ${AVATAR_DEFS.length} avatars, ${CHARACTER_DEFS.length} characters, ${posed} catalog poses take the options form`);
