// Item and spell upgrades for the desert market, from the DnD app (src/lib/upgrades.ts and upgradeTrees.ts).
// Items and spells earn upgrade XP from what they do (the stats in src/market-stats.js count it). At each milestone the Dungeon AI
// "meditates" and offers three upgrade trees of three steps, fitted to the crawler's play style; the crawler picks one and claims a
// step at each milestone. Some steps are cursed bargains with a drawback. Every answer from the AI is checked here against the
// effect menu and the power limits before anyone sees it; a bad answer falls back to preset trees.
// The upgrades live on the crawler (c.upgrades), not on the library entry, so each crawler's copy grows its own way.
// Pure: no DOM. Only the desert market uses it.
import {itemOf,spellOf,DAMAGE_TYPES,SPELL_DAMAGE_TYPES,CONDITIONS,diceText} from './market-library.js';
import {PROFICIENCY_TYPES} from './market-skills.js';
import {playStyleProfile} from './market-stats.js';

export const MEDITATING_TEXT='The Dungeon AI is meditating on your accomplishments, crawler.';
export const MILESTONES=[50,150,300,500,750];
export const TREE_STEPS=3;
const STAT_KEYS=['STR','DEX','CON','INT','CHA'];
const DIE_SIDES=[4,6,8,10,12,20];
const DEFENSE_TYPES=[...DAMAGE_TYPES,...PROFICIENCY_TYPES];

/* ---------- what can be upgraded, and its XP ---------- */
const ARMOR_SLOTS=['head','chest','legs','feet'];
// 'weapon' | 'armor' | 'gear' | 'spell' | 'none'
export function upgradeKind(entry){
  if(!entry)return 'none';
  if(entry.spellData)return 'spell';
  if(entry.weaponData)return 'weapon';
  if(!entry.equipSlot)return 'none';
  if(entry.armorData)return 'armor';
  return ARMOR_SLOTS.includes(entry.equipSlot)?'armor':'gear';
}
// the app's default XP rates for each kind
export const UPGRADE_XP={weapon:{damage:1,kills:10},armor:{absorbed:1},gear:{boostedRolls:5},spell:{casts:5,damage:1,kills:10,healing:1,conditions:5}};
// XP an item or spell has earned: key is 'item:<id>' or 'spell:<id>'
export function upgradeXp(c,key){
  const [k,id]=key.split(':'),entry=k==='spell'?spellOf(id):itemOf(id),kind=upgradeKind(entry);if(kind==='none')return 0;
  const s=c?.stats?.[k==='spell'?'spells':'items']?.[id]||{},r=UPGRADE_XP[kind];
  const counts={damage:s.damage|0,kills:s.kills|0,healing:s.healing|0,conditions:s.conditions|0,absorbed:s.damageAbsorbed|0,boostedRolls:s.boostedRolls|0,casts:k==='spell'?c?.spells?.[id]|0:0};
  return Object.entries(r).reduce((a,[src,per])=>a+per*(counts[src]|0),0);
}
export const tierOf=xp=>MILESTONES.filter(m=>xp>=m).length;
export function upgradeProgress(c,key){
  const xp=upgradeXp(c,key),tier=tierOf(xp),p=c?.upgrades?.[key];
  return {xp,tier,next:MILESTONES[tier]??null,claimed:p?.steps?.length|0,ready:tier>(p?.steps?.length|0)};
}

/* ---------- the power limits, from the app ---------- */
export function tierLimits(tier){
  const t=Math.max(1,Math.round(tier));
  return {maxStep:t>=4?2:1,maxDieAvg:[2.5,3.5,4.5,7,9,11,13][Math.min(t,7)-1],maxStatPoints:t,maxChance:Math.min(50,10+5*t),maxTurns:1+Math.ceil(t/2),maxArmor:Math.ceil(t/2),maxEffects:2};
}
const dieAvg=d=>d?d.count*(d.sides+1)/2:0;
export const EFFECTS_FOR={weapon:['dice','property','stat','onHit','action','strange'],armor:['defense','stat','strange'],gear:['stat','defense','strange'],spell:['dice','property','onHit','strange'],none:[]};
const DRAWBACKS_FOR={weapon:['statPenalty','locked','destroyOnUnequip','cost','strange'],armor:['statPenalty','locked','destroyOnUnequip','strange'],gear:['statPenalty','locked','destroyOnUnequip','strange'],spell:['cost','strange']};

/* ---------- checking a tree from the AI (or anywhere): exact shapes, whole numbers, within the limits ---------- */
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const whole=v=>Number.isInteger(v);
function die(d){return d&&whole(d.count)&&d.count>=1&&d.count<=4&&DIE_SIDES.includes(d.sides)?{count:d.count,sides:d.sides}:null}
function mods(m){if(!m||typeof m!=='object')return null;const o={};for(const [k,v] of Object.entries(m)){const K=k.toUpperCase();if(!STAT_KEYS.includes(K)||!whole(v))return null;if(v)o[K]=v}return Object.keys(o).length?o:null}
const points=m=>Object.values(m||{}).reduce((a,v)=>a+Math.abs(v),0);
// one effect, checked; returns [effect] or [null, problem]
function checkEffect(e,kind,lim){
  if(!e||typeof e!=='object'||!EFFECTS_FOR[kind].includes(e.type))return [null,'"'+e?.type+'" effects don\'t work on '+kind+'s'];
  if(e.type==='dice'){
    const target=e.target==='hit'?'hit':'damage',step=e.step==null?0:e.step,add=e.addDie==null?null:die(e.addDie);
    if(!whole(step)||Math.abs(step)>lim.maxStep)return [null,'a dice step of '+step+' is over the limit of '+lim.maxStep];
    if(e.addDie!=null&&!add)return [null,'addDie must be {count 1-4, sides 4,6,8,10,12 or 20}'];
    if(dieAvg(add)>lim.maxDieAvg)return [null,'added dice average '+dieAvg(add)+', limit '+lim.maxDieAvg];
    if(!step&&!add)return [null,'a dice effect needs step or addDie'];
    if(target==='hit'&&step)return [null,'a hit effect can only add a die'];
    return [{type:'dice',target,...(step?{step}:{}),...(add?{addDie:add}:{})}];
  }
  if(e.type==='property'){
    const types=kind==='spell'?SPELL_DAMAGE_TYPES:DAMAGE_TYPES,out={type:'property'};
    if(e.damageType!=null){if(!types.includes(e.damageType))return [null,'unknown damage type "'+e.damageType+'"'];out.damageType=e.damageType}
    if(e.durationTurns!=null){if(kind!=='spell'||!whole(e.durationTurns)||e.durationTurns<1||e.durationTurns>lim.maxTurns)return [null,'durationTurns only on spells, at most '+lim.maxTurns];out.durationTurns=e.durationTurns}
    return Object.keys(out).length>1?[out]:[null,'a property effect needs damageType'+(kind==='spell'?' or durationTurns':'')];
  }
  if(e.type==='stat'){const m=mods(e.mods);if(!m)return [null,'stat mods use STR, DEX, CON, INT, CHA with whole numbers'];
    if(Object.values(m).some(v=>v<0))return [null,'stat bonuses must be positive (put penalties in a drawback)'];
    if(points(m)>lim.maxStatPoints)return [null,'a stat bonus worth '+points(m)+' points, limit '+lim.maxStatPoints];return [{type:'stat',mods:m}]}
  if(e.type==='onHit'){
    if(!whole(e.chance)||e.chance<1||e.chance>lim.maxChance)return [null,'on-hit chance must be 1 to '+lim.maxChance+'%'];
    const cond=e.condition==null?null:(CONDITIONS[e.condition]?e.condition:undefined);if(cond===undefined)return [null,'unknown condition "'+e.condition+'"'];
    const extra=e.extraDie==null?null:die(e.extraDie);if(e.extraDie!=null&&!extra)return [null,'bad extraDie'];
    if(!cond&&!extra)return [null,'an onHit effect needs a condition or extraDie'];
    if(dieAvg(extra)>lim.maxDieAvg)return [null,'extra dice average '+dieAvg(extra)+', limit '+lim.maxDieAvg];
    const turns=e.turns==null?1:e.turns;if(!whole(turns)||turns<1||turns>lim.maxTurns)return [null,'turns at most '+lim.maxTurns];
    return [{type:'onHit',chance:e.chance,...(cond?{condition:cond,turns}:{}),...(extra?{extraDie:extra}:{})}];
  }
  if(e.type==='action'){
    const name=str(e.name,40),uses=['perCombat','perDay','atWill'].includes(e.uses)?e.uses:null,dmg=e.damage==null?null:die(e.damage);
    if(!name||!uses)return [null,'an action needs a name and uses (perCombat, perDay or atWill)'];
    if(e.damage!=null&&!dmg)return [null,'bad action damage'];
    if(dieAvg(dmg)>lim.maxDieAvg*2)return [null,'action damage average '+dieAvg(dmg)+', limit '+lim.maxDieAvg*2];
    if(uses==='atWill'&&dmg)return [null,'a damaging action can\'t be at will'];
    return [{type:'action',name,uses,...(dmg?{damage:dmg}:{}),...(str(e.text,160)?{text:str(e.text,160)}:{})}];
  }
  if(e.type==='defense'){
    const out={type:'defense'};
    for(const k of ['armorRating','reduction'])if(e[k]!=null){if(!whole(e[k])||e[k]<0||e[k]>lim.maxArmor)return [null,k+' must be 0 to '+lim.maxArmor];if(e[k])out[k]=e[k]}
    const resist=e.resist==null?[]:e.resist;if(!Array.isArray(resist)||resist.length>1||resist.some(t=>!DEFENSE_TYPES.includes(t)))return [null,'at most 1 resistance, a damage or weapon type'];
    if(resist.length)out.resist=resist;
    return Object.keys(out).length>1?[out]:[null,'a defense effect needs armorRating, reduction or resist'];
  }
  if(e.type==='strange'){const text=str(e.text,160);return text?[{type:'strange',text}]:[null,'a strange effect needs text']}
  return [null,'unknown effect'];
}
function checkDrawback(d,kind){
  if(d==null)return [undefined];
  if(!d||!DRAWBACKS_FOR[kind]?.includes(d.type))return [null,'a "'+d?.type+'" drawback doesn\'t work on '+kind+'s'];
  if(d.type==='statPenalty'){const m=mods(d.mods);if(!m||points(m)<1)return [null,'a stat penalty must be at least 1 point'];
    return [{type:'statPenalty',mods:Object.fromEntries(Object.entries(m).map(([k,v])=>[k,Math.abs(v)]))}]}
  if(d.type==='cost'){const hp=whole(d.hp)?Math.max(0,Math.min(10,d.hp)):0,mana=whole(d.mana)?Math.max(0,Math.min(10,d.mana)):0;
    if(!hp&&!mana)return [null,'a cost needs hp or mana'];if(kind==='spell'?false:mana)return [null,'a weapon\'s cost is hp'];return [{type:'cost',...(hp?{hp}:{}),...(mana?{mana}:{})}]}
  if(d.type==='strange'){const text=str(d.text,160);return text?[{type:'strange',text}]:[null,'a strange drawback needs text']}
  return [{type:d.type}];
}
// reads the AI's reply ({trees:[...]}) for an upgrade at `tier` (step i is claimed at tier + i). {trees} or {error}
export function checkTrees(reply,kind,tier){
  const raw=reply&&Array.isArray(reply.trees)?reply.trees:null;
  if(!raw||raw.length<2||raw.length>3)return {error:'reply must be {"trees":[...]} with 2 or 3 trees'};
  const problems=[],trees=[];let cursed=0;
  raw.forEach((t,ti)=>{
    const name=str(t?.name,40);if(!name){problems.push('tree '+(ti+1)+' needs a name');return}
    if(!Array.isArray(t.steps)||t.steps.length!==TREE_STEPS){problems.push('tree "'+name+'" needs exactly 3 steps');return}
    let strange=0;const steps=[];
    t.steps.forEach((st,i)=>{
      const sname=str(st?.name,40),where='step "'+(sname||i+1)+'" of "'+name+'"';
      if(!sname){problems.push(where+' needs a name');return}
      const [db,dbErr]=checkDrawback(st.drawback,kind);if(db===null){problems.push(where+': '+dbErr);return}
      if(db)cursed++;
      const lim=tierLimits(tier+i+(db?1:0)),effs=Array.isArray(st.effects)?st.effects:[];
      if(!effs.length||effs.length>lim.maxEffects){problems.push(where+' needs 1 or 2 effects');return}
      const out=[];for(const e of effs){const [ok,err]=checkEffect(e,kind,lim);if(!ok)problems.push(where+': '+err);else{out.push(ok);if(ok.type==='strange')strange++}}
      steps.push({name:sname,...(str(st.flavor,160)?{flavor:str(st.flavor,160)}:{}),...(str(st.newName,40)?{newName:str(st.newName,40)}:{}),effects:out,...(db?{drawback:db}:{})});
    });
    if(strange>1)problems.push('tree "'+name+'" has more than one strange effect');
    trees.push({name,...(str(t.pitch,200)?{pitch:str(t.pitch,200)}:{}),steps});
  });
  if(cursed>1)problems.push(cursed+' cursed bargains offered; at most 1 across all trees');
  return problems.length?{error:problems.slice(0,8).join('; ')}:{trees};
}

/* ---------- the ask for the AI helper's /forge (prompts in src/ai/forge-tasks.json) ---------- */
const KIND_WORDS={weapon:'weapon',armor:'piece of armor',gear:'piece of gear (a ring, amulet or hand item)',spell:'spell'};
const MENU={
  dice:'{"type":"dice","target":"damage"|"hit","step":1,"addDie":{"count":1,"sides":4}}  step moves the damage die up sizes (d4,d6,d8,d10,d12,d20); addDie adds dice. A hit effect only adds a die.',
  property:k=>'{"type":"property","damageType":"Fire"'+(k==='spell'?',"durationTurns":1':'')+'}  damage types: '+(k==='spell'?SPELL_DAMAGE_TYPES:DAMAGE_TYPES).join(', ')+'.'+(k==='spell'?' durationTurns makes its condition last longer.':''),
  stat:'{"type":"stat","mods":{"STR":1}}  bonus while worn. Keys: STR, DEX, CON, INT, CHA.',
  onHit:'{"type":"onHit","chance":20,"condition":"Burning","turns":2,"extraDie":{"count":1,"sides":4}}  condition and/or extraDie. Conditions: '+Object.keys(CONDITIONS).join(', ')+'.',
  action:'{"type":"action","name":"Shatter Swing","uses":"perCombat"|"perDay"|"atWill","damage":{"count":2,"sides":6},"text":"what it does"}  a new move in the pit.',
  defense:'{"type":"defense","armorRating":1,"reduction":1,"resist":["Fire"]}  armor; reduction takes damage off each hit; resist halves a damage or weapon type.',
  strange:'{"type":"strange","text":"Hums when a liar speaks"}  anything odd, shown as text. At most one per tree.',
};
export function upgradeAsk(c,key,entry,tier){
  const kind=upgradeKind(entry),p=c?.upgrades?.[key];
  const item=entry.spellData?{name:entry.name,description:entry.description,school:entry.spellData.school,manaCost:entry.spellData.manaCost,damage:diceText(entry.spellData.damageDice),damageType:entry.spellData.damageType,effect:entry.spellData.effect?.condition}
    :{name:entry.name,description:entry.description,slot:entry.equipSlot,rarity:entry.rarity,stats:entry.statModifiers,weapon:entry.weaponData&&{type:entry.weaponData.weaponType,damage:diceText(entry.weaponData.damageDice),damageType:entry.weaponData.damageType},armor:entry.armorData};
  const profile=playStyleProfile(c,{sourceId:entry.id,crawler:{name:c.name,level:c.level}});
  const limits=[0,1,2].map(i=>{const l=tierLimits(tier+i);return 'Step '+(i+1)+' (tier '+(tier+i)+'): dice step <='+l.maxStep+', added dice average <='+l.maxDieAvg+', action damage average <='+l.maxDieAvg*2+
    ', stat points <='+l.maxStatPoints+', on-hit chance <='+l.maxChance+'%, turns <='+l.maxTurns+', armor and reduction <='+l.maxArmor+'.'}).join(' ');
  const drawbacks=kind==='spell'?'{"type":"cost","mana":1} or {"type":"cost","hp":2}, or {"type":"strange","text":"..."}':
    '{"type":"statPenalty","mods":{"DEX":1}} (taken off), {"type":"destroyOnUnequip"}, {"type":"locked"}'+(kind==='weapon'?', {"type":"cost","hp":2}':'')+', {"type":"strange","text":"..."}';
  return {task:'upgrade',kind:KIND_WORDS[kind]||kind,tier:String(tier),item:JSON.stringify(item),existing:(p?.steps||[]).map(x=>x.name).join(', ')||'none',
    profile:JSON.stringify(profile),menu:EFFECTS_FOR[kind].map(t=>'- '+(typeof MENU[t]==='function'?MENU[t](kind):MENU[t])).join(' '),limits,drawbacks};
}

/* ---------- preset trees, when the AI can't answer ---------- */
const S=(name,flavor,effects,drawback,newName)=>({name,flavor,effects,...(drawback?{drawback}:{}),...(newName?{newName}:{})});
export const PRESETS={
  weapon:[
    {name:'Heavy Hand',pitch:'Subtlety is for people who lose.',steps:[
      S('Heavier Head','Someone added lead. You can tell.',[{type:'dice',target:'damage',step:1}]),
      S('Back Muscles','Swinging this is a workout plan.',[{type:'stat',mods:{STR:1}}]),
      S('Crushing Blow','Once a fight, make it count.',[{type:'action',name:'Crushing Blow',uses:'perCombat',damage:{count:1,sides:8}}])]},
    {name:'Keen Edge',pitch:'Hit things. Hit them more often.',steps:[
      S('True Aim','It wants to land.',[{type:'dice',target:'hit',addDie:{count:1,sides:4}}]),
      S('Bleeder','Shallow cuts, deep regrets.',[{type:'onHit',chance:15,extraDie:{count:1,sides:4}}]),
      S('Honed','The edge sings a little.',[{type:'dice',target:'damage',addDie:{count:1,sides:4}}])]},
    {name:'Wild Card',pitch:'The audience demanded something stupid.',steps:[
      S('Ember Kiss','Warm to the touch. Too warm.',[{type:'onHit',chance:15,condition:'Burning',turns:1}]),
      S('Gossip','It hums when a coward is about to run.',[{type:'strange',text:'Hums a little tune when an enemy is about to flee'}]),
      S('Hungry Steel','It bites back.',[{type:'dice',target:'damage',step:2}],{type:'cost',hp:1},'The Hungry One')]},
  ],
  armor:[
    {name:'Bulwark',pitch:'Be the wall. Walls rarely die.',steps:[
      S('Thick Plates','Extra padding in all the wrong places.',[{type:'defense',armorRating:1}]),
      S('Shock Lining','Takes the edge off.',[{type:'defense',reduction:1}]),
      S('Iron Lungs','Breathing is optional now.',[{type:'stat',mods:{CON:1}}])]},
    {name:'Warden',pitch:'Pick your enemy. Ignore them.',steps:[
      S('Tight Weave','Arrows bounce. Mostly.',[{type:'defense',resist:['Bows']}]),
      S('Second Wind','More of you to hit.',[{type:'stat',mods:{CON:1}}]),
      S('Hardened','It has seen things.',[{type:'defense',armorRating:1}])]},
    {name:'Wild Card',pitch:'Fashion is pain.',steps:[
      S('Squeaky','It squeaks when sneaking is a bad idea.',[{type:'strange',text:'Squeaks loudly whenever sneaking would be a bad idea'}]),
      S('Dashing','The crowd loves it.',[{type:'stat',mods:{CHA:1}}]),
      S('Clingy','It doesn\'t want to let go.',[{type:'defense',armorRating:2}],{type:'locked'},'The Clingy One')]},
  ],
  gear:[
    {name:'Focus',pitch:'Small trinket, big ego.',steps:[
      S('Polished','Shinier. Somehow smarter.',[{type:'stat',mods:{INT:1}}]),
      S('Steady Hand','Your aim improves. Your posture does not.',[{type:'stat',mods:{DEX:1}}]),
      S('Inner Light','Glows faintly in the dark.',[{type:'stat',mods:{INT:1,CHA:1}}])]},
    {name:'Vigor',pitch:'Stay alive. Ratings love a survivor.',steps:[
      S('Steady Pulse','Your heart keeps time.',[{type:'stat',mods:{CON:1}}]),
      S('Hardy','Harder to kill.',[{type:'defense',armorRating:1}]),
      S('Thick Skin','Things bounce off.',[{type:'defense',reduction:1}])]},
    {name:'Wild Card',pitch:'Nobody asked for this.',steps:[
      S('Chatty','It has opinions.',[{type:'strange',text:'Whispers unhelpful advice at the worst moments'}]),
      S('Charming','People like you more. People are wrong.',[{type:'stat',mods:{CHA:1}}]),
      S('Devil\'s Due','Power, with a catch.',[{type:'stat',mods:{STR:2,DEX:2}}],{type:'statPenalty',mods:{CON:1}},'Devil\'s Due')]},
  ],
  spell:[
    {name:'Overcharge',pitch:'More. Always more.',steps:[
      S('Bigger Bang','The audience can see it from the back row.',[{type:'dice',target:'damage',addDie:{count:1,sides:4}}]),
      S('Hotter','Everything is fire if you try hard enough.',[{type:'property',damageType:'Fire'}]),
      S('Overload','Bigger dice. Bigger headache.',[{type:'dice',target:'damage',step:1}])]},
    {name:'Lingering',pitch:'Make it stick around.',steps:[
      S('Scorch','It leaves a mark.',[{type:'onHit',chance:15,condition:'Burning',turns:2}]),
      S('Shock','A little jolt for later.',[{type:'onHit',chance:15,condition:'Stunned',turns:1}]),
      S('Echo','It happens twice. Sort of.',[{type:'dice',target:'damage',addDie:{count:1,sides:6}}])]},
    {name:'Wild Card',pitch:'Magic was a mistake.',steps:[
      S('Glitter','Everything it touches sparkles for a day.',[{type:'strange',text:'Everything it touches sparkles for a day'}]),
      S('Fear Itself','Some magic is just rude.',[{type:'onHit',chance:20,condition:'Frightened',turns:1}]),
      S('Blood Price','Pay in red, not blue.',[{type:'dice',target:'damage',step:2}],{type:'cost',hp:2},'Blood Price')]},
  ],
};
export const presetTrees=kind=>PRESETS[kind]||[];

/* ---------- meditating, picking and claiming ---------- */
// ask the AI (ask: q -> Promise of the reply JSON or null) for trees at `tier`; one retry with the problems, then the presets.
// Resolves to {trees, from:'ai'|'preset'}
export async function meditate(c,key,ask){
  const [k,id]=key.split(':'),entry=k==='spell'?spellOf(id):itemOf(id),kind=upgradeKind(entry);
  if(kind==='none')return null;
  const tier=(c.upgrades?.[key]?.steps?.length|0)+1,q=upgradeAsk(c,key,entry,tier);
  let err='';
  for(let i=0;i<2&&ask;i++){
    const reply=await Promise.resolve(ask(err?{...q,existing:q.existing+'. Your last answer was refused: '+err}:q)).catch(()=>null);
    if(!reply)break;
    const got=checkTrees(reply,kind,tier);
    if(got.trees)return {trees:got.trees,from:'ai'};
    err=got.error;
  }
  return {trees:presetTrees(kind),from:'preset'};
}
// keep the offered trees on the crawler
export function offerTrees(c,key,trees){c.upgrades??={};const p=c.upgrades[key]??={steps:[]};p.trees=trees;p.pick=null;p.at=p.steps.length;return p}
export function pickTree(c,key,i){const p=c.upgrades?.[key];if(!p?.trees?.[i]||p.pick!=null)return false;p.pick=i;return true}
// claim the next step of the picked tree, once its tier is reached; returns the step or null
export function claimStep(c,key){
  const p=c.upgrades?.[key],pr=upgradeProgress(c,key);
  if(!p||p.pick==null||!pr.ready)return null;
  const tree=p.trees[p.pick],step=tree.steps[p.steps.length-p.at];
  if(!step)return null;
  p.steps.push(step);if(step.newName)p.name=step.newName;
  if(p.steps.length-p.at>=TREE_STEPS){p.trees=null;p.pick=null}   // the tree is finished: the next tier meditates again
  return step;
}
// what the crawler should do next with an item or spell: 'meditate' | 'pick' | 'claim' | null
export function upgradeNext(c,key){
  const p=c.upgrades?.[key],pr=upgradeProgress(c,key);
  if(!pr.ready)return null;
  if(!p?.trees)return 'meditate';
  if(p.pick==null)return 'pick';
  return 'claim';
}

/* ---------- the upgraded item or spell: the base entry with this crawler's steps applied ---------- */
const stepDie=(d,step)=>{const at=DIE_SIDES.indexOf(d.sides);return at<0?d:{...d,sides:DIE_SIDES[Math.max(0,Math.min(DIE_SIDES.length-1,at+step))]}};
const addDieTo=(dice,d)=>{const i=dice.findIndex(x=>x.sides===d.sides);return i<0?[...dice,{...d}]:dice.map((x,j)=>j===i?{...x,count:x.count+d.count}:x)};
export function upgraded(c,key,base){
  const p=c?.upgrades?.[key];
  if(!base||!p?.steps?.length)return base;
  const out=JSON.parse(JSON.stringify(base));out.upgrades=p.steps.map(s=>s.name);if(p.name)out.name=p.name;
  const isSpell=!!out.spellData;
  for(const st of p.steps){
    for(const e of st.effects){
      if(e.type==='dice'){
        if(isSpell){const d=out.spellData;if(e.target==='damage'&&d.damageDice?.length){if(e.step)d.damageDice=[stepDie(d.damageDice[0],e.step),...d.damageDice.slice(1)];if(e.addDie)d.damageDice=addDieTo(d.damageDice,e.addDie)}}
        else if(out.weaponData){const w=out.weaponData;
          if(e.target==='hit'&&e.addDie)w.hitDie=w.hitDie?(w.hitDie.sides===e.addDie.sides?{...w.hitDie,count:w.hitDie.count+e.addDie.count}:w.hitDie):{...e.addDie};
          else{if(e.step)w.damageDice=[stepDie(w.damageDice[0],e.step),...w.damageDice.slice(1)];if(e.addDie)w.damageDice=addDieTo(w.damageDice,e.addDie)}}
      }else if(e.type==='property'){
        if(isSpell){if(e.damageType&&out.spellData.damageType!=='Healing')out.spellData.damageType=e.damageType;if(e.durationTurns&&out.spellData.effect)out.spellData.effect.turns+=e.durationTurns}
        else if(out.weaponData&&e.damageType)out.weaponData.damageType=e.damageType;
      }else if(e.type==='stat'){out.statModifiers??={};for(const [k,v] of Object.entries(e.mods))out.statModifiers[k]=(out.statModifiers[k]|0)+v}
      else if(e.type==='defense'){out.armorData??={};if(e.armorRating)out.armorData.rating=(out.armorData.rating|0)+e.armorRating;if(e.reduction)out.armorData.reduction=(out.armorData.reduction|0)+e.reduction;
        if(e.resist)out.armorData.resist=[...new Set([...(out.armorData.resist||[]),...e.resist])]}
      else if(e.type==='onHit')(out.onHit??=[]).push(e);
      else if(e.type==='action')(out.actions??=[]).push(e);
      else if(e.type==='strange')(out.strange??=[]).push(e.text);
    }
    const d=st.drawback;
    if(d?.type==='statPenalty'){out.statModifiers??={};for(const [k,v] of Object.entries(d.mods))out.statModifiers[k]=(out.statModifiers[k]|0)-Math.abs(v)}
    else if(d?.type==='locked')out.locked=true;
    else if(d?.type==='destroyOnUnequip')out.destroyOnUnequip=true;
    else if(d?.type==='cost')out.cost={hp:(out.cost?.hp|0)+(d.hp|0),mana:(out.cost?.mana|0)+(d.mana|0)};
    else if(d?.type==='strange')(out.strange??=[]).push(d.text);
  }
  return out;
}

/* ---------- words ---------- */
const signed=n=>(n>=0?'+':'')+n;
export function describeUpgradeEffect(e){
  if(e.type==='dice')return e.target==='hit'?'+'+diceText([e.addDie])+' to hit':[e.step?'damage die up '+e.step+' size'+(Math.abs(e.step)>1?'s':''):'',e.addDie?'+'+diceText([e.addDie])+' damage':''].filter(Boolean).join(', ');
  if(e.type==='property')return [e.damageType?'deals '+e.damageType.toLowerCase()+' damage':'',e.durationTurns?'+'+e.durationTurns+' turn'+(e.durationTurns>1?'s':'')+' to its effect':''].filter(Boolean).join(', ');
  if(e.type==='stat')return Object.entries(e.mods).map(([k,v])=>signed(v)+' '+k).join(', ')+' while worn';
  if(e.type==='onHit')return e.chance+'% on a hit: '+[e.condition?e.condition.toLowerCase()+' for '+e.turns+' turn'+(e.turns>1?'s':''):'',e.extraDie?'+'+diceText([e.extraDie])+' damage':''].filter(Boolean).join(' and ');
  if(e.type==='action')return 'New move: '+e.name+' ('+({perCombat:'once a bout',perDay:'once a day',atWill:'at will'})[e.uses]+(e.damage?', '+diceText([e.damage])+' damage':'')+')'+(e.text?': '+e.text:'');
  if(e.type==='defense')return [e.armorRating?signed(e.armorRating)+' armor':'',e.reduction?e.reduction+' less damage each hit':'',e.resist?.length?'resists '+e.resist.join(', '):''].filter(Boolean).join(', ');
  if(e.type==='strange')return e.text;
  return '';
}
export function describeDrawback(d){
  if(!d)return '';
  if(d.type==='statPenalty')return Object.entries(d.mods).map(([k,v])=>'-'+v+' '+k).join(', ')+' while worn';
  if(d.type==='locked')return 'Can\'t be taken off';
  if(d.type==='destroyOnUnequip')return 'Destroyed if taken off';
  if(d.type==='cost')return 'Costs '+[d.hp?d.hp+' HP':'',d.mana?d.mana+' mana':''].filter(Boolean).join(' and ')+' each use';
  return d.text||'';
}
