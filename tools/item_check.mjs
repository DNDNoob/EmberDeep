// node tools/item_check.mjs  -- static check of the items registry (src/items/). No browser. Run by tools/room_check.mjs.
// Every potion and weapon is one descriptor file in src/items/potions/ or src/items/weapons/, collected by src/items/index.js (docs/items.md).
// Fails when: a potion id is missing, repeated or out of order; a descriptor lacks a required field or hook, or a hook has the wrong shape; a
// recipe names something that does not exist; a file in src/items/ is not registered (or a registered one is missing); a descriptor imports game.js;
// a hook reaches for a name the item context (ITEM_CTX in src/game.js) does not have; the ids that old saves may hold (weapons in the smith save,
// potions in the recipe book) no longer exist; or src/game.js branches on one potion or weapon (`m.id===14`, `id==='hammer'`, PFX[14]).
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const fails=[];const bad=m=>fails.push(m);

const {POTION_DEFS,WEAPON_DEFS,itemDef,allItems}=await imp('items/index.js');
const {INGREDIENTS}=await imp('items/ingredients.js');
const {POTIONS,MAX_ID,SLUDGE,AFFINITY,potInfo,brew}=await imp('potions.js');
const {WEAPONS,WEAPON}=await imp('weapons.js');
const gameSrc=read('src/game.js');

// ---- the files and the registry ------------------------------------------------------------------------------------------
const indexSrc=read('src/items/index.js');
for(const [dir,defs] of [['potions',POTION_DEFS.filter(Boolean)],['weapons',WEAPON_DEFS]]){
  const files=readdirSync(resolve(root,'src/items',dir)).filter(f=>f.endsWith('.js'));
  for(const f of files)if(!indexSrc.includes(`'./${dir}/${f}'`))bad(`src/items/${dir}/${f} is not imported by src/items/index.js`);
  for(const m of indexSrc.matchAll(new RegExp(`'\\./${dir}/([\\w.-]+)'`,'g')))if(!files.includes(m[1]))bad(`src/items/index.js imports ./${dir}/${m[1]} which does not exist`);
  if(files.length!==defs.length)bad(`src/items/${dir}/ has ${files.length} files but the registry lists ${defs.length}`);
  for(const f of files){
    const text=read(`src/items/${dir}/${f}`);
    if(/from\s+'(?:\.\.\/)+game\.js'/.test(text))bad(`src/items/${dir}/${f} imports game.js: read what you need from the X context (ITEM_CTX in game.js)`);
    if(/^\s*import[^;]*\bpotions\.js'/m.test(text))bad(`src/items/${dir}/${f} imports potions.js (which imports the items): use X.potInfo or X.TIER_M`);
  }
}

// ---- the item context: the names descriptors may use ---------------------------------------------------------------------------
const ctxAt=gameSrc.indexOf('const ITEM_CTX={');
if(ctxAt<0)bad('src/game.js has no ITEM_CTX');
const ctxEnd=ctxAt<0?0:gameSrc.indexOf('};',gameSrc.indexOf('set pkShake',ctxAt));
const CTX=new Set([...gameSrc.slice(ctxAt,ctxEnd+2).matchAll(/get (\w+)\(\)/g)].map(m=>m[1]));
const checkCtx=(file,text)=>{
  for(const m of text.matchAll(/const \{([^}]*)\} = X;/g))for(const n of m[1].split(',').map(s=>s.trim()).filter(Boolean))if(!CTX.has(n))bad(`${file}: X.${n} is not in ITEM_CTX (src/game.js)`);
  for(const m of text.matchAll(/\bX\.(\w+)/g))if(!CTX.has(m[1]))bad(`${file}: X.${m[1]} is not in ITEM_CTX (src/game.js)`);
};

// ---- potions ---------------------------------------------------------------------------------------------------------------
const hookShape={drink:2,splash:3,area:2,preLand:4,throwMsg:2};
const KNOWN_POT=new Set(['id','kind','name','tier','col','recipe','debuff','you','mon','drink','splash','area','areaOnly','gems','preLand','throwMsg','reviveMsg']);
const ingIds=new Set(INGREDIENTS.map(g=>g.id));
if(new Set(INGREDIENTS.map(g=>g.id)).size!==INGREDIENTS.length)bad('duplicate ingredient id');
for(const g of INGREDIENTS){
  if(!g.name||!g.where||!Array.isArray(g.col)||g.col.length!==3)bad(`ingredient ${g.id}: needs name, where and a three-number col`);
  if(!(g.id in AFFINITY))bad(`ingredient ${g.id} has no AFFINITY (the tier-1 blend it brews with) in src/potions.js`);
}
if(POTION_DEFS.length!==MAX_ID+1)bad(`potions: expected ids 1-${MAX_ID} (MAX_ID in src/potions.js), the registry has ${POTION_DEFS.length-1}`);
const seen=new Set();let recipes=0;
POTION_DEFS.forEach((d,i)=>{
  if(i===0){if(d!==null)bad('POTION_DEFS[0] must be null');return}
  const at=`potion ${i}`;
  if(!d){bad(`${at} is missing from src/items/index.js`);return}
  if(d.id!==i)bad(`${at}: descriptor says id ${d.id} (it sits at index ${i} in POTION_DEFS)`);
  if(seen.has(d.id))bad(`${at}: id used twice`);seen.add(d.id);
  if(d.kind!=='potion')bad(`${at}: kind must be 'potion'`);
  for(const k of Object.keys(d))if(!KNOWN_POT.has(k))bad(`${at}: unknown field '${k}' (add it to KNOWN_POT in tools/item_check.mjs when game.js reads it)`);
  if(!d.name||typeof d.name!=='string')bad(`${at}: needs a name`);
  if(!(d.tier>=1&&d.tier<=4))bad(`${at}: tier must be 1-4`);
  if(!/^#[0-9a-f]{6}$/.test(d.col||''))bad(`${at}: col must be a #rrggbb string`);
  if(!d.you||!d.mon)bad(`${at}: needs 'you' (what drinking it does) and 'mon' (what it does to a monster)`);
  if(d.recipe===null){if(d.id!==SLUDGE)bad(`${at}: only Murky Sludge (${SLUDGE}) has no recipe`)}
  else if(!Array.isArray(d.recipe)||d.recipe.length!==2)bad(`${at}: recipe must be two things`);
  else if(d.tier===1){for(const r of d.recipe)if(!ingIds.has(r))bad(`${at}: tier-1 recipe names '${r}', which is not an ingredient`)}
  else for(const r of d.recipe){const q=POTION_DEFS[r];if(!q)bad(`${at}: recipe names potion ${r}, which does not exist`);else if(q.tier!==d.tier-1)bad(`${at}: recipe potion ${r} is tier ${q.tier}, expected ${d.tier-1}`)}
  if(d.recipe)recipes++;
  // every potion does something: drunk, splashed on a monster, or as an area
  if(!d.drink&&!d.splash&&!d.area)bad(`${at}: needs at least one of drink, splash or area`);
  if(d.areaOnly&&!d.area)bad(`${at}: areaOnly without an area hook`);
  if(d.gems!==undefined&&!(d.gems>0))bad(`${at}: gems must be a positive number`);
  for(const [h,n] of Object.entries(hookShape))if(d[h]!==undefined&&(typeof d[h]!=='function'||d[h].length!==n))bad(`${at}: ${h} must be a function of ${n} arguments (the last is X, the item context)`);
  const file=readdirSync(resolve(root,'src/items/potions')).find(f=>f.startsWith(String(i).padStart(3,'0')+'-'));
  if(!file)bad(`${at}: no file src/items/potions/${String(i).padStart(3,'0')}-<name>.js`);else checkCtx('src/items/potions/'+file,read('src/items/potions/'+file));
  // the recipe book reads the same data
  const p=POTIONS[i];if(!p||p.name!==d.name||p.tier!==d.tier||p.debuff!==!!d.debuff)bad(`${at}: POTIONS[${i}] in src/potions.js does not match the descriptor`);
  if(potInfo(i)!==p)bad(`${at}: potInfo(${i}) is not POTIONS[${i}]`);
});
if(new Set(POTION_DEFS.filter(Boolean).map(d=>d.name)).size!==POTION_DEFS.length-1)bad('two potions share a name');
for(const d of POTION_DEFS)if(d&&d.recipe&&d.id!==SLUDGE){
  const a=d.tier===1?{ing:INGREDIENTS.findIndex(g=>g.id===d.recipe[0])}:{pot:d.recipe[0]},b=d.tier===1?{ing:INGREDIENTS.findIndex(g=>g.id===d.recipe[1])}:{pot:d.recipe[1]};
  if(brew(a,b)!==d.id||brew(b,a)!==d.id)bad(`potion ${d.id}: its recipe does not brew it`);
}
if(POTION_DEFS.filter(d=>d&&d.reviveMsg).length!==1)bad('exactly one potion carries reviveMsg (Smelling Salts)');

// ---- weapons ----------------------------------------------------------------------------------------------------------------
const KNOWN_W=new Set(['id','kind','style','name','cost','col','blurb','paths','stats','onSwing','onHit','onShoot','draw','hold','prize']);
const wids=WEAPON_DEFS.map(w=>w.id);
if(new Set(wids).size!==wids.length)bad('two weapons share an id');
const stub=()=>{const calls=[];const f=(...a)=>{calls.push(a);return a[0]};const D={f:{p:[0,0,0],R:[1,0,0,0,1,0,0,0,1],lo:[0,0,0]},h:[0.2,-0.16,-0.16],t:1,p:0.5,e:0.5,up:0,sw:0,dir:(a,b,c)=>[a,b,c],at:(d,k)=>[d[0]*k,d[1]*k,d[2]*k],
  seg:f,slab:f,ball:f,fpt:(fr,v)=>v,W:{cd:0,swing:0},lea:[1,1,1,1],steel:[1,1,1,1],dark:[1,1,1,1],wood:[1,1,1,1],brass:[1,1,1,1]};return {D,calls}};
for(const w of WEAPON_DEFS){
  const at=`weapon ${w.id}`;
  if(w.kind!=='weapon')bad(`${at}: kind must be 'weapon' (melee or shot goes in style)`);
  if(w.style!=='melee'&&w.style!=='shot')bad(`${at}: style must be 'melee' or 'shot'`);
  for(const k of Object.keys(w))if(!KNOWN_W.has(k))bad(`${at}: unknown field '${k}' (add it to KNOWN_W in tools/item_check.mjs when game.js reads it)`);
  if(!w.name||!w.blurb)bad(`${at}: needs a name and a blurb`);
  if(!(w.cost>0))bad(`${at}: needs a cost in gems`);
  if(!/^#[0-9a-f]{6}$/.test(w.col||''))bad(`${at}: col must be a #rrggbb string`);
  if(!Array.isArray(w.paths)||w.paths.length!==5)bad(`${at}: five skill paths`);
  else w.paths.forEach((p,k)=>{
    if(!p.name||!p.per)bad(`${at} path ${k}: needs a name and a per text`);
    if(!p.aug||!p.aug.name||!p.aug.text)bad(`${at} path ${k}: needs an augment {name, from, text}`);
    else if(!wids.includes(p.aug.from)||p.aug.from===w.id)bad(`${at} path ${k}: augment borrows from '${p.aug.from}', which is not another weapon`);
  });
  if(typeof w.stats!=='function')bad(`${at}: stats(L, A) is a function`);
  else for(const L of[[0,0,0,0,0],[5,5,5,5,5],[1,2,3,4,5]])for(const A of[[0,0,0,0,0],[1,1,1,1,1]]){const st=w.stats(L,A);
    if(!(st.dmg>0&&st.cd>0&&st.range>0))bad(`${at}: stats must give dmg, cd and range`);
    if(w.style==='shot'&&!st.shot)bad(`${at}: a shot weapon's stats need a shot {speed, pierce, ...}`)}
  if(w.style==='melee'){if(typeof w.onSwing!=='function'||w.onSwing.length!==2)bad(`${at}: melee weapons need onSwing(st, X)`);if(typeof w.onHit!=='function'||w.onHit.length!==2)bad(`${at}: melee weapons need onHit(hits, X)`)}
  else if(typeof w.onShoot!=='function'||w.onShoot.length!==1)bad(`${at}: shot weapons need onShoot(X)`);
  if(typeof w.draw!=='function'||w.draw.length!==1)bad(`${at}: needs draw(D), the held model`);
  else{const {D,calls}=stub();try{const r=w.draw(D);if(!calls.length)bad(`${at}: draw emitted nothing`);if(r!==null&&!Array.isArray(r))bad(`${at}: draw returns null or a point`)}catch(e){bad(`${at}: draw threw ${e.message}`)}
    if(w.hold)try{const q=w.hold(D);if(!Array.isArray(q?.p)||!Array.isArray(q?.d)||![...q.p,...q.d].every(Number.isFinite))bad(`${at}: hold returns {p,d}, where a hand is on it and the way it runs`)}catch(e){bad(`${at}: hold threw ${e.message}`)}}
  const file=`src/items/weapons/${w.id}.js`;checkCtx(file,read(file));
  const old=WEAPON[w.id];if(!old||old.kind!==w.style||old.name!==w.name)bad(`${at}: WEAPON[${w.id}] in src/weapons.js does not match the descriptor`);
}
if(WEAPONS.length!==WEAPON_DEFS.length)bad('WEAPONS in src/weapons.js does not list every weapon descriptor');
for(const d of allItems())if(itemDef(d.id)!==d)bad(`itemDef(${d.id}) does not return its descriptor`);
if(new Set(allItems().map(d=>d.id)).size!==allItems().length)bad('an item id is used by both a potion and a weapon');

// ---- ids that old saves may hold -------------------------------------------------------------------------------------------------
// smith save: own/xp/p1/p2 keyed by weapon id; brewBook: potion ids (blends are numbers over 1000000, rebuilt by potInfo). Never rename or drop these.
const SAVED_WEAPONS=['sword','hammer','crossbow','spear','censer','mallet'];
for(const id of SAVED_WEAPONS)if(!itemDef(id)||!WEAPON[id])bad(`saved weapon id '${id}' no longer exists: old smith saves would lose it`);
for(let i=1;i<=124;i++)if(!itemDef(i)||!potInfo(i))bad(`saved potion id ${i} no longer exists: old recipe books would lose it`);
if(!/store\.get\('brewBook',\[\]\)\.filter\(i=>potInfo\(i\)\)/.test(gameSrc))bad('src/game.js must drop unknown potion ids when it loads the brewBook save (filter by potInfo)');

// ---- game.js: no branches on one item ---------------------------------------------------------------------------------------------
const WALT=wids.join('|');
const BRANCH=[
  [/\b(?:m|p|q|fx|pot|potion|b)\.id\s*[!=]==?\s*\d+/,'compares a potion id'],
  [/\bPFX\[\s*\d+\s*\]/,'indexes the potion table with a literal id'],
  [/\bitemDef\(\s*\d+\s*\)/,'looks up one literal potion id'],
  [new RegExp(`\\bid\\s*[!=]==?\\s*'(?:${WALT})'`),'compares a weapon id'],
  [new RegExp(`\\bW\\.kind\\s*[!=]==?\\s*'(?:${WALT})'`),'compares the held weapon'],
  [new RegExp(`\\bWEAPON\\[[^\\]]+\\]\\.id\\s*[!=]==?`),'compares a weapon id'],
  [new RegExp(`(?:SMITH\\.eq|wHeld\\(\\))\\s*[!=]==?\\s*'(?:${WALT})'`),'compares the weapon in hand'],
  [new RegExp(`\\bswitch\\s*\\(\\s*(?:id|m\\.id|q\\.id|wHeld\\(\\))\\s*\\)`),'switches on an item id'],
];
gameSrc.split('\n').forEach((line,i)=>{
  if(/^\s*\/\//.test(line))return;
  for(const [re,why] of BRANCH)if(re.test(line))bad(`src/game.js:${i+1} ${why} (${line.trim().slice(0,80)}). Put the difference on the item's descriptor in src/items/ and call its hook (docs/items.md)`);
});

if(fails.length){console.error('item_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`item_check ok: ${POTION_DEFS.length-1} potions (${recipes} recipes), ${WEAPON_DEFS.length} weapons, ${INGREDIENTS.length} ingredients, ${CTX.size} context names`);
