// The desert market's libraries of items, spells and abilities, in the shape the DnD app keeps them (src/lib/gameData.ts:
// InventoryItem with weaponData and armorData, Spell with spellData, and the Ability rule cards that items and spells link to).
// Built-in entries ship here. Entries made later (by the episode tools, or by hand) are checked by cleanItem, cleanSpell and
// cleanAbility and kept in the market's save; useLibrary(custom) puts them beside the built-ins.
// Stats use the market's names (STR, DEX, CON, INT, CHA). Pure: no DOM. Only the desert market uses it.
import {PROFICIENCY_TYPES,HAND_TO_HAND,skillOf} from './market-skills.js';

const STAT_KEYS=['STR','DEX','CON','INT','CHA'];
export const DAMAGE_TYPES=['Basic','Poison','Disease','Spiritual','Radiation','Fire','Electric','Emotional'];
export const SPELL_DAMAGE_TYPES=[...DAMAGE_TYPES,'Healing'];
export const SPELL_SCHOOLS=['Evocation','Necromancy','Illusion','Conjuration','Abjuration','Divination','Transmutation','Enchantment'];
export const ACTION_TYPES=['Action','Bonus Action','Reaction'];
export const ABILITY_ACTIVATIONS=['Action','Bonus Action','Reaction','Passive'];
export const ABILITY_USES=[['atWill','At will'],['perCombat','Per combat'],['perDay','Per day'],['perRest','Per rest']];
export const ITEM_RARITIES=['Common','Uncommon','Rare','Epic','Legendary'];
// the app's equipment slots
export const EQUIP_SLOTS=[['head','Head'],['chest','Chest'],['legs','Legs'],['feet','Feet'],['leftHand','Left hand'],['rightHand','Right hand'],['ringFinger','Ring finger'],['weapon','Weapon']];
export const SLOT_IDS=EQUIP_SLOTS.map(s=>s[0]);
export const slotName=id=>EQUIP_SLOTS.find(s=>s[0]===id)?.[1]||'Pack';
// the conditions the market's pit knows how to run (the app's preset list; others show but do nothing yet)
export const CONDITIONS={
  Burning:'Takes its damage at the start of each of its turns',
  Poisoned:'Rolls twice to hit and keeps the worse',
  Stunned:'Loses its next turn',
  Slowed:'Rolls twice to hit and keeps the worse',
  Frightened:'Rolls twice to hit and keeps the worse',
  Blessed:'+2 to hit',
  Shielded:'+5 armor until the next swing',
  Regenerating:'Heals at the start of each of its turns',
};
export const SPELL_CONDITIONS=['Burning','Poisoned','Bleeding','Frozen','Stunned','Paralyzed','Blinded','Charmed','Frightened','Slowed','Restrained','Prone','Silenced','Blessed','Shielded','Hasted','Regenerating'];

/* ---------- dice ---------- */
export const diceText=dice=>(dice||[]).filter(d=>d.count>0).map(d=>d.count+'d'+d.sides).join(' + ');
export function rollDice(rng,dice){let t=0;for(const d of dice||[])for(let i=0;i<d.count;i++)t+=1+Math.floor(rng()*d.sides);return t}
const D=(count,sides)=>({count,sides});

/* ---------- abilities: rule cards that items, spells and trades link to ---------- */
const A=(id,name,activation,description,more={})=>({id,name,activation,description,uses:'atWill',effects:[],...more});
export const ABILITIES=[
  // the actions everyone has, from the app's defaultAbilities.ts
  A('dodge','Dodge','Reaction','When an attack would hit you, roll d20 + DEX + Acrobatics. Meet or beat the attack roll and it misses.',{roll:{ability:'DEX',skill:'acrobatics'},builtIn:true}),
  A('opportunity-attack','Opportunity Attack','Reaction','When an enemy leaves your reach, attack it once, even on its turn.',{builtIn:true}),
  A('trip','Trip','Reaction','Try to knock a creature down as it moves past you. DEX check.',{roll:{ability:'DEX'},builtIn:true}),
  A('help','Help','Action','Give an ally advantage on their next roll.',{builtIn:true}),
  A('ready','Ready','Action','Name a trigger. When it happens, act right away; that uses your reaction.',{builtIn:true}),
  A('grapple','Grapple','Action','Grab a creature so it can\'t move. Athletics check against its Athletics or Acrobatics.',{roll:{ability:'STR',skill:'athletics'},builtIn:true}),
  A('shove','Shove','Action','Push a creature 5 ft away or knock it prone. Athletics check.',{roll:{ability:'STR',skill:'athletics'},builtIn:true}),
  A('use-item','Use Item','Bonus Action','Drink a potion, read a scroll or use another item from your pack.',{builtIn:true}),
  // the trades' once-a-bout moves
  A('haymaker','Haymaker','Action','Swing hard: -2 to hit, +4 damage.',{uses:'perCombat',usesCount:1,effects:[{type:'dice',purpose:'damage',dice:[],damageType:'Basic',flat:4}]}),
  A('sneak','Sneak Strike','Action','Roll twice to hit, keep the better, +1d6 damage.',{uses:'perCombat',usesCount:1,effects:[{type:'dice',purpose:'damage',dice:[D(1,6)],damageType:'Basic'}]}),
  A('firebolt','Firebolt','Action','A bolt of flame: 2d6 fire damage on a hit.',{uses:'perCombat',usesCount:1,range:60,effects:[{type:'dice',purpose:'damage',dice:[D(2,6)],damageType:'Fire'}]}),
  A('mockery','Cutting Words','Action','1d6 emotional damage, and the foe rolls twice, keeping the worse, on its next swing.',{uses:'perCombat',usesCount:1,effects:[{type:'dice',purpose:'damage',dice:[D(1,6)],damageType:'Emotional'},{type:'condition',condition:'Frightened',turns:1}]}),
  A('aimed','Aimed Shot','Action','+3 to hit, 1d10 damage.',{uses:'perCombat',usesCount:1,range:80,effects:[{type:'dice',purpose:'damage',dice:[D(1,10)],damageType:'Basic'}]}),
  A('mend','Mend','Action','Heal 1d8 + Constitution.',{uses:'perCombat',usesCount:1,range:'Self',effects:[{type:'dice',purpose:'healing',dice:[D(1,8)]}]}),
  // abilities items give
  A('quaff','Quaff','Bonus Action','Drink it: heal 2d4 + 2. The bottle is used up.',{range:'Self',effects:[{type:'dice',purpose:'healing',dice:[D(2,4)],flat:2}]}),
  A('fire-quaff','Fire in a Bottle','Bonus Action','Throw it: 2d6 fire damage. The bottle is used up.',{range:20,effects:[{type:'dice',purpose:'damage',dice:[D(2,6)],damageType:'Fire'}]}),
  A('sand-sense','Sand Sense','Passive','You feel footsteps through the sand: +1 armor.',{effects:[{type:'defense',armorRating:1}]}),
];

/* ---------- items ---------- */
// lootTier picks the loot boxes an item comes from (common, rare or epic); gems pay out when opened; uses: a consumable's charges
const I=(id,name,rarity,equipSlot,description,more={})=>({id,name,rarity,lootTier:rarity==='Common'||rarity==='Uncommon'?'common':rarity==='Rare'?'rare':'epic',equipSlot,description,...more});
const W=(damageDice,damageType,weaponType,isRanged=false,more={})=>({damageDice,damageType,weaponType,isRanged,...more});
export const ITEMS=[
  I('pebble','A Lucky Pebble','Common','ringFinger','Smooth, warm, probably lucky.',{statModifiers:{CHA:1}}),
  I('sandals','Sand-Worn Sandals','Common','feet','Somebody walked a long way in these.',{statModifiers:{DEX:1}}),
  I('wrap','Linen Head Wrap','Common','head','Keeps the sun off and the sand out.',{statModifiers:{CON:1}}),
  I('sash','Merchant\'s Sash','Common','legs','Twelve hidden pockets, all empty.',{statModifiers:{CHA:1}}),
  I('tinbuckler','Tin Buckler','Common','leftHand','Dented in exactly the right places.',{armorData:{rating:1}}),
  I('dates','A Sack of Dates','Common',null,'A fruit seller buys them off you for a gem.',{gems:1}),
  I('shortsword','Rusty Shortsword','Common','weapon','It has seen better owners.',{weaponData:W([D(1,6)],'Basic','Light weapons')}),
  I('jerkin','Leather Jerkin','Common','chest','Stiff, patched and still smells of the tannery.',{armorData:{rating:1}}),
  I('draught','Healing Draught','Common',null,'Tastes of mint and copper.',{uses:1,abilities:['quaff'],tags:['potion']}),
  I('dustcloak','Dust Cloak','Rare','chest','Hard to see in a sandstorm. Hard to see in general.',{statModifiers:{DEX:1},armorData:{rating:1}}),
  I('scarab','Brass Scarab Ring','Rare','ringFinger','Its little legs move when nobody is looking.',{statModifiers:{INT:2}}),
  I('camelbelt','Camel-Hide Belt','Rare','legs','Smells faintly of camel. Strongly of strength.',{statModifiers:{STR:2}}),
  I('bronzecap','Bronze Cap','Rare','head','Rings like a bell when hit. Try not to get hit.',{armorData:{rating:2}}),
  I('gempouch','Forgotten Gem Pouch','Rare',null,'Four gems rattle out.',{gems:4}),
  I('longbow','Desert Longbow','Rare','weapon','Strung with camel sinew. Reaches the far end of the street.',{weaponData:W([D(1,8)],'Basic','Bows',true,{normalRange:150,maxRange:600})}),
  I('maul','Bronze Maul','Rare','weapon','Heavy enough to settle most arguments.',{weaponData:W([D(1,10)],'Basic','Heavy weapons'),statModifiers:{DEX:-1}}),
  I('scalevest','Scale Vest','Rare','chest','Every scale a different fish.',{armorData:{rating:2,reduction:1}}),
  I('firebottle','Fire in a Bottle','Rare',null,'Do not shake.',{uses:1,abilities:['fire-quaff'],tags:['potion']}),
  I('sunplate','Sun-Gilded Breastplate','Epic','chest','Too shiny to look at directly.',{statModifiers:{CON:1},armorData:{rating:3,resist:['Fire']}}),
  I('djinnlamp','A Very Small Lamp','Epic','rightHand','Something inside it sighs when you rub it.',{statModifiers:{CHA:2,INT:1}}),
  I('stormblade','Stormglass Scimitar','Epic','weapon','Hums before a fight.',{statModifiers:{STR:2,DEX:1},weaponData:W([D(1,8)],'Electric','Light weapons',false,{hitDie:D(1,4)})}),
  I('dunewalkers','Dunewalker Boots','Epic','feet','The sand holds still for whoever wears them.',{statModifiers:{DEX:1},abilities:['sand-sense']}),
  I('treasure','A Caravan\'s Strongbox','Epic',null,'Twelve gems. Somebody is going to miss this.',{gems:12}),
];

/* ---------- spells ---------- */
// attack: 'auto' (never misses), 'roll' (d20 + INT against armor), or 'save' (the target rolls savingThrow against your spell DC);
// price: gems at Vernon's Library. Everything else is the app's spellData.
const S=(id,name,school,price,description,spellData)=>({id,name,description,price,spellData:{spellLevel:1,actionType:'Action',range:60,canTargetSelf:false,target:'Single',...spellData,school}});
export const SPELLS=[
  S('missile','Magic Missile','Evocation',4,'Three darts that never miss: 3d4+3 force damage.',{manaCost:6,range:120,attack:'auto',damageDice:[D(3,4)],flat:3,damageType:'Basic'}),
  S('burning','Burning Hands','Evocation',6,'A fan of flame: 3d6 fire damage, half if the foe makes a Dexterity save.',{manaCost:7,range:15,target:'Area',areaOfEffect:{shape:'cone',size:15},attack:'save',savingThrow:'DEX',damageDice:[D(3,6)],damageType:'Fire'}),
  S('cure','Cure Wounds','Abjuration',5,'Heal 1d8 + Intelligence.',{manaCost:5,range:'Touch',canTargetSelf:true,target:'Self',damageDice:[D(1,8)],damageType:'Healing',addStat:'INT'}),
  S('shield','Shield','Abjuration',3,'+5 armor until the foe\'s next swing, and it does not use your turn.',{manaCost:3,range:'Self',canTargetSelf:true,target:'Self',actionType:'Bonus Action',effect:{condition:'Shielded',turns:1}}),
  S('spark','Thunder Spark','Evocation',4,'A crack of lightning: 2d6 electric damage on a hit.',{manaCost:5,attack:'roll',damageDice:[D(2,6)],damageType:'Electric'}),
  S('spray','Poison Spray','Conjuration',4,'A puff of green mist: 1d12 poison damage and Poisoned for 2 turns, unless the foe makes a Constitution save.',{manaCost:5,range:10,attack:'save',savingThrow:'CON',saveNegates:true,damageDice:[D(1,12)],damageType:'Poison',effect:{condition:'Poisoned',turns:2}}),
  S('brand','Searing Brand','Evocation',6,'Mark the foe with fire: 1d6 fire damage, then Burning for 3 turns (1d4 each turn).',{manaCost:6,attack:'roll',damageDice:[D(1,6)],damageType:'Fire',effect:{condition:'Burning',turns:3,perTurnDice:[D(1,4)],perTurnType:'damage'}}),
  S('hold','Hold Still','Enchantment',8,'Stunned for 1 turn unless the foe makes a Charisma save.',{manaCost:8,spellLevel:2,attack:'save',savingThrow:'CHA',saveNegates:true,effect:{condition:'Stunned',turns:1}}),
  S('bless','Bless','Enchantment',5,'+2 to hit for 3 turns. A bonus action.',{manaCost:4,range:'Self',canTargetSelf:true,target:'Self',actionType:'Bonus Action',effect:{condition:'Blessed',turns:3}}),
  S('word','Healing Word','Abjuration',5,'A quick word: heal 1d4 + Intelligence. A bonus action.',{manaCost:4,range:60,canTargetSelf:true,target:'Self',actionType:'Bonus Action',damageDice:[D(1,4)],damageType:'Healing',addStat:'INT'}),
  S('renew','Desert Bloom','Transmutation',7,'Flowers in the sand: Regenerating for 3 turns, 1d6 each turn.',{manaCost:6,spellLevel:2,range:'Self',canTargetSelf:true,target:'Self',effect:{condition:'Regenerating',turns:3,perTurnDice:[D(1,6)],perTurnType:'healing'}}),
  S('dread','Whisper of Dread','Necromancy',5,'2d4 spiritual damage, and Frightened for 2 turns unless the foe makes a Charisma save.',{manaCost:5,attack:'save',savingThrow:'CHA',damageDice:[D(2,4)],damageType:'Spiritual',effect:{condition:'Frightened',turns:2}}),
];

/* ---------- mobs: what fights in the pit, in the app's Mob shape (attacks with flat bonuses, no ability scores) ---------- */
// hitPoints at level 1, plus hpPerLevel for each level of the crawler it faces; defaultInventory: item ids (a repeat is a stack);
// defaultGems: the app's defaultGold; lootDestructionChance: % a stackable copy or a gem is smashed when looted (the app's default is 25)
export const DEFAULT_LOOT_DESTRUCTION_CHANCE=25;
const M=(id,name,kind,description,more)=>({id,name,kind,description,level:1,ac:11,save:1,hitPoints:8,hpPerLevel:3,attacks:[],resist:[],vulnerable:[],defaultInventory:[],defaultGems:0,lootDestructionChance:DEFAULT_LOOT_DESTRUCTION_CHANCE,...more});
const ATK=(name,hitBonus,damageDice,damageBonus=0,damageType='Basic')=>({id:name.toLowerCase().replace(/[^a-z]+/g,'-'),name,hitBonus,damageDice,damageBonus,damageType});
export const MOBS=[
  M('gravel','Gravel','npc','A caravan guard who fights for fun in the pit, to the first one down.',{hitPoints:13,hpPerLevel:4,ac:11,save:1,attacks:[ATK('Big fists',2,[D(1,6)],1)],defaultGems:0,lootDestructionChance:0}),
  M('sandrat','Sand Rat','normal','Fat, sandy and very sure of itself.',{hitPoints:5,hpPerLevel:2,ac:10,save:0,attacks:[ATK('Bite',2,[D(1,4)],0)],defaultInventory:['dates','dates'],defaultGems:2,vulnerable:['Fire']}),
  M('jackal','Dune Jackal','normal','Lean and quick. It laughs at everything.',{hitPoints:7,hpPerLevel:3,ac:12,save:1,attacks:[ATK('Snap',3,[D(1,6)],0)],defaultInventory:['dates'],defaultGems:3}),
  M('scorpion','Glass Scorpion','normal','Clear as a bottle, with a sting like a hot needle.',{hitPoints:10,hpPerLevel:3,ac:13,save:1,attacks:[ATK('Sting',3,[D(1,6)],1,'Poison'),ATK('Claw',2,[D(1,4)],0)],
    resist:['Poison'],defaultInventory:['draught','draught','firebottle'],defaultGems:4}),
];
// the pit's fights: Gravel alone, or the beasts the caravans bring in
// the desert's marauders (src/market-desert.js): they ambush crawlers out in the dunes, never in the pit
MOBS.push(
  {id:'marauder',name:'Dune Marauder',kind:'normal',description:'A sand-wrapped raider with a curved blade and a thirst for other people\'s gems.',level:1,ac:12,save:1,hitPoints:9,hpPerLevel:2,
    attacks:[{id:'scimitar',name:'Scimitar',hitBonus:3,damageDice:[{count:1,sides:6}],damageBonus:1,damageType:'Basic'}],resist:[],vulnerable:[],defaultInventory:['dates','wrap'],defaultGems:3,lootDestructionChance:25},
  {id:'marauder-chief',name:'Marauder Chief',kind:'boss',description:'The band\'s leader, in a stolen silk coat, with a blade that has seen many caravans.',level:2,ac:13,save:2,hitPoints:16,hpPerLevel:3,
    attacks:[{id:'falchion',name:'Falchion',hitBonus:4,damageDice:[{count:1,sides:8}],damageBonus:2,damageType:'Basic'},{id:'sand',name:'Sand in the eyes',hitBonus:3,damageDice:[{count:1,sides:4}],damageBonus:0,damageType:'Basic'}],
    resist:[],vulnerable:[],defaultInventory:['draught','sash'],defaultGems:6,lootDestructionChance:20});
// fights out in the desert, started by an ambush: never offered in the pit
export const DESERT_FIGHTS=[{id:'marauders',name:'A band of marauders',foes:['marauder','marauder'],level:1,desert:true}];
let band=null;   // the band now attacking: its foes, set when the ambush starts (marauderBand)
export function useBand(foes){band=foes?.length?{id:'marauders',name:foes.includes('marauder-chief')?'The Marauder Chief\'s band':'A band of marauders',foes:foes.filter(id=>mobOf(id)).slice(0,4),level:1,desert:true}:null}
export const PIT_FIGHTS=[
  {id:'gravel',name:'Gravel',foes:['gravel']},
  {id:'rats',name:'Two Sand Rats',foes:['sandrat','sandrat']},
  {id:'jackals',name:'A pack of Dune Jackals',foes:['jackal','jackal','jackal'],level:2},
  {id:'scorpion',name:'The Glass Scorpion',foes:['scorpion'],level:2},
];

/* ---------- lookups, with entries made later beside the built-ins ---------- */
const custom={items:[],spells:[],abilities:[],mobs:[]};
// what the episode now running added (src/market-episodes.js): its treasures, its villain and its pit fight
const episode={items:[],mobs:[],fights:[]};
const find=(list,extra,id,more=[])=>list.find(x=>x.id===id)||extra.find(x=>x.id===id)||more.find(x=>x.id===id)||null;
export const itemOf=id=>find(ITEMS,custom.items,id,episode.items);
export const spellOf=id=>find(SPELLS,custom.spells,id);
export const abilityOf=id=>find(ABILITIES,custom.abilities,id);
export const mobOf=id=>find(MOBS,custom.mobs,id,episode.mobs);
export const allMobs=()=>[...MOBS,...custom.mobs,...episode.mobs];
export const allItems=()=>[...ITEMS,...custom.items,...episode.items];
export const allFights=()=>[...PIT_FIGHTS,...episode.fights];
export const fightOf=id=>allFights().find(f=>f.id===id)||(id==='marauders'?band||DESERT_FIGHTS[0]:null);
// put an episode's things beside the built-ins ({items, mobs, fights}); null takes them away. Entries are checked again here.
export function useEpisode(ep){
  episode.items=[];episode.mobs=[];episode.fights=[];
  for(const it of ep?.items||[]){const c=cleanItem(it);if(c&&!itemOf(c.id))episode.items.push(c)}
  for(const m of ep?.mobs||[]){const c=cleanMob(m);if(c&&!mobOf(c.id))episode.mobs.push(c)}
  for(const f of ep?.fights||[]){
    const foes=(Array.isArray(f?.foes)?f.foes:[]).filter(id=>mobOf(id)).slice(0,3);
    if(typeof f?.id==='string'&&foes.length&&!fightOf(f.id))episode.fights.push({id:f.id,name:String(f.name||mobOf(foes[0]).name).slice(0,48),foes,level:Math.max(1,Math.min(3,f.level|0||1)),episode:true});
  }
  return {items:episode.items.slice(),mobs:episode.mobs.slice(),fights:episode.fights.slice()};
}
export const allSpells=()=>[...SPELLS,...custom.spells];
export const allAbilities=()=>[...ABILITIES,...custom.abilities];
// put a saved custom library ({items,spells,abilities}) beside the built-ins; bad entries are dropped
export function useLibrary(lib){
  for(const k of ['abilities','items','spells','mobs'])custom[k]=[];
  for(const a of lib?.abilities||[]){const c=cleanAbility(a);if(c&&!abilityOf(c.id))custom.abilities.push(c)}
  for(const it of lib?.items||[]){const c=cleanItem(it);if(c&&!itemOf(c.id))custom.items.push(c)}
  for(const sp of lib?.spells||[]){const c=cleanSpell(sp);if(c&&!spellOf(c.id))custom.spells.push(c)}
  for(const m of lib?.mobs||[]){const c=cleanMob(m);if(c&&!mobOf(c.id))custom.mobs.push(c)}
  return {items:custom.items.slice(),spells:custom.spells.slice(),abilities:custom.abilities.slice(),mobs:custom.mobs.slice()};
}
// add one checked entry to a saved custom library; returns the clean entry, or null when it does not pass
export function addToLibrary(lib,kind,entry){
  const clean=kind==='item'?cleanItem(entry):kind==='spell'?cleanSpell(entry):kind==='ability'?cleanAbility(entry):kind==='mob'?cleanMob(entry):null;
  if(!clean)return null;
  const key=kind==='item'?'items':kind==='spell'?'spells':kind==='mob'?'mobs':'abilities',taken=kind==='item'?itemOf:kind==='spell'?spellOf:kind==='mob'?mobOf:abilityOf;
  let id=clean.id,n=2;while(taken(id))id=clean.id+'-'+n++;clean.id=id;
  lib[key]??=[];lib[key].push(clean);useLibrary(lib);
  return clean;
}

/* ---------- the numbers an item gives ---------- */
// stat points and armor, as {STR..CHA, AC}
export function itemBonus(it){
  if(!it)return {};
  const b={};
  for(const [k,v] of Object.entries(it.statModifiers||{}))if(v)b[k]=v;
  const ac=(it.armorData?.rating|0)+(it.abilities||[]).map(abilityOf).flatMap(a=>a?.effects||[]).filter(e=>e.type==='defense').reduce((n,e)=>n+(e.armorRating|0),0);
  if(ac)b.AC=ac;
  return b;
}
export const itemScore=it=>it?Object.values(itemBonus(it)).reduce((a,b)=>a+b,0)+(it.weaponData?2+rollAverage(it.weaponData.damageDice):0):-1;
const rollAverage=dice=>(dice||[]).reduce((a,d)=>a+d.count*(d.sides+1)/2,0);

/* ---------- checking entries made outside this file (by the episode tools, a player, or a save) ---------- */
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const slug=s=>str(s,40).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'entry';
const int=(v,lo,hi)=>Number.isFinite(+v)?Math.max(lo,Math.min(hi,Math.round(+v))):null;
const oneOf=(v,list,d)=>list.includes(v)?v:d;
function cleanDice(list,maxDice=8){
  const out=[];
  for(const d of Array.isArray(list)?list:[]){
    const count=int(d?.count,0,maxDice),sides=int(d?.sides,2,20);
    if(count&&sides&&[2,4,6,8,10,12,20].includes(sides))out.push({count,sides});
  }
  return out.slice(0,3);
}
function cleanStats(m,lim){
  const o={};
  for(const k of STAT_KEYS){const v=int(m?.[k]??m?.[k.toLowerCase()],-lim,lim);if(v)o[k]=v}
  return Object.keys(o).length?o:undefined;
}
function cleanEffect(e){
  if(!e||typeof e!=='object')return null;
  if(e.type==='dice'){const dice=cleanDice(e.dice),flat=int(e.flat,0,10)||0;if(!dice.length&&!flat)return null;
    return {type:'dice',purpose:oneOf(e.purpose,['attack','damage','healing'],'damage'),dice,...(flat?{flat}:{}),damageType:oneOf(e.damageType,DAMAGE_TYPES,'Basic')}}
  if(e.type==='condition'){const condition=oneOf(e.condition,SPELL_CONDITIONS,null);return condition?{type:'condition',condition,turns:int(e.turns,1,5)||1}:null}
  if(e.type==='stat'){const mods=cleanStats(e.mods,3);return mods?{type:'stat',mods}:null}
  if(e.type==='defense'){const armorRating=int(e.armorRating,-3,3)||0,resist=(e.resist||[]).filter(t=>DAMAGE_TYPES.includes(t)).slice(0,3);
    return armorRating||resist.length?{type:'defense',...(armorRating?{armorRating}:{}),...(resist.length?{resist}:{})}:null}
  if(e.type==='text'){const text=str(e.text,140);return text?{type:'text',text}:null}
  return null;
}
export function cleanAbility(a){
  const name=str(a?.name,40);if(!name)return null;
  const roll=a.roll&&STAT_KEYS.includes(String(a.roll.ability).toUpperCase())?{ability:String(a.roll.ability).toUpperCase(),...(skillOf(a.roll.skill)?{skill:a.roll.skill}:{})}:undefined;
  return {id:a.id&&typeof a.id==='string'?slug(a.id):slug(name),name,activation:oneOf(a.activation,ABILITY_ACTIVATIONS,'Action'),
    description:str(a.description,240)||name,uses:oneOf(a.uses,ABILITY_USES.map(u=>u[0]),'atWill'),...(a.uses&&a.uses!=='atWill'?{usesCount:int(a.usesCount,1,5)||1}:{}),
    ...(roll?{roll}:{}),effects:(Array.isArray(a.effects)?a.effects:[]).map(cleanEffect).filter(Boolean).slice(0,4),made:true};
}
export function cleanItem(it){
  const name=str(it?.name,40);if(!name)return null;
  const equipSlot=SLOT_IDS.includes(it.equipSlot)?it.equipSlot:null;
  const out={id:it.id&&typeof it.id==='string'?slug(it.id):slug(name),name,rarity:oneOf(it.rarity,ITEM_RARITIES,'Common'),equipSlot,description:str(it.description,240)||name,made:true};
  out.lootTier=out.rarity==='Common'||out.rarity==='Uncommon'?'common':out.rarity==='Rare'?'rare':'epic';
  const lim=out.lootTier==='epic'?3:2,stats=cleanStats(it.statModifiers,lim);if(stats)out.statModifiers=stats;
  if(it.armorData){const rating=int(it.armorData.rating,0,lim+1)||0,reduction=int(it.armorData.reduction,0,2)||0,resist=(it.armorData.resist||[]).filter(t=>DAMAGE_TYPES.includes(t)).slice(0,2);
    if(rating||reduction||resist.length)out.armorData={...(rating?{rating}:{}),...(reduction?{reduction}:{}),...(resist.length?{resist}:{})}}
  if(it.weaponData&&equipSlot==='weapon'){const dice=cleanDice(it.weaponData.damageDice,2);
    if(dice.length)out.weaponData={damageDice:dice,damageType:oneOf(it.weaponData.damageType,DAMAGE_TYPES,'Basic'),
      weaponType:oneOf(it.weaponData.weaponType,PROFICIENCY_TYPES.filter(t=>t!==HAND_TO_HAND),'Improvised'),isRanged:!!it.weaponData.isRanged}}
  const gems=int(it.gems,0,lim*3)||0;if(gems&&!equipSlot)out.gems=gems;
  const abilities=(it.abilities||[]).filter(id=>typeof id==='string'&&abilityOf(id)).slice(0,2);if(abilities.length)out.abilities=abilities;
  if(!equipSlot&&abilities.length)out.uses=int(it.uses,1,3)||1;
  return out;
}
export function cleanSpell(sp){
  const name=str(sp?.name,40);if(!name)return null;
  const d=sp.spellData||sp,dice=cleanDice(d.damageDice,6),heal=d.damageType==='Healing';
  const effect=d.effect&&oneOf(d.effect.condition,Object.keys(CONDITIONS),null)?{condition:d.effect.condition,turns:int(d.effect.turns,1,4)||1,
    ...(cleanDice(d.effect.perTurnDice,2).length&&['Burning','Regenerating'].includes(d.effect.condition)?{perTurnDice:cleanDice(d.effect.perTurnDice,2),perTurnType:d.effect.condition==='Burning'?'damage':'healing'}:{})}:undefined;
  if(!dice.length&&!effect)return null;
  const self=heal||['Shielded','Blessed','Regenerating'].includes(effect?.condition);
  const level=int(d.spellLevel,1,3)||1;
  return {id:sp.id&&typeof sp.id==='string'?slug(sp.id):slug(name),name,description:str(sp.description,240)||name,price:int(sp.price,2,12)||3+2*level,made:true,
    spellData:{manaCost:int(d.manaCost,2,12)||3+2*level,spellLevel:level,school:oneOf(d.school,SPELL_SCHOOLS,'Evocation'),actionType:oneOf(d.actionType,['Action','Bonus Action'],'Action'),
      range:self?'Self':int(d.range,5,120)||30,canTargetSelf:self,target:self?'Self':'Single',
      ...(dice.length?{damageDice:dice,damageType:oneOf(d.damageType,SPELL_DAMAGE_TYPES,'Basic')}:{}),
      ...(self?{}:{attack:oneOf(d.attack,['roll','save'],'roll')}),
      ...(!self&&d.attack==='save'?{savingThrow:oneOf(String(d.savingThrow).toUpperCase(),STAT_KEYS,'DEX'),...(d.saveNegates?{saveNegates:true}:{})}:{}),
      ...(heal&&dice.length?{addStat:'INT'}:{}),...(effect?{effect}:{})}};
}

export function cleanMob(m){
  const name=str(m?.name,40);if(!name)return null;
  const attacks=(Array.isArray(m.attacks)?m.attacks:[]).slice(0,3).map(x=>{const n=str(x?.name,30),dice=cleanDice(x?.damageDice,3);
    return n&&dice.length?{id:slug(n),name:n,hitBonus:int(x.hitBonus,0,8)||0,damageDice:dice,damageBonus:int(x.damageBonus,0,6)||0,damageType:oneOf(x.damageType,DAMAGE_TYPES,'Basic')}:null}).filter(Boolean);
  if(!attacks.length)return null;
  const types=v=>(Array.isArray(v)?v:[]).filter(t=>DAMAGE_TYPES.includes(t)).slice(0,3);
  return {id:m.id&&typeof m.id==='string'?slug(m.id):slug(name),name,kind:oneOf(m.kind,['normal','boss','npc'],'normal'),description:str(m.description,240)||name,
    level:int(m.level,1,10)||1,ac:int(m.ac,8,18)||11,save:int(m.save,0,6)||0,hitPoints:int(m.hitPoints,3,60)||8,hpPerLevel:int(m.hpPerLevel,0,8)??3,attacks,
    resist:types(m.resist),vulnerable:types(m.vulnerable),defaultInventory:(Array.isArray(m.defaultInventory)?m.defaultInventory:[]).filter(id=>itemOf(id)).slice(0,6),
    defaultGems:int(m.defaultGems,0,12)||0,lootDestructionChance:int(m.lootDestructionChance,0,100)??DEFAULT_LOOT_DESTRUCTION_CHANCE,made:true};
}

/* ---------- looting, from the app: smashed loot and the Looting level ---------- */
// Looting level N after 5·N·(N+1) mobs looted (10, 30, 60…); each level cuts the chance of loot being smashed by a tenth, up to 10.
export const MAX_LOOTING_LEVEL=10;
export function lootingLevel(looted=0){let l=0;while(l<MAX_LOOTING_LEVEL&&looted>=5*(l+1)*(l+2))l++;return l}
export const lootsToNextLevel=looted=>{const l=lootingLevel(looted);return l>=MAX_LOOTING_LEVEL?null:5*(l+1)*(l+2)-looted};
export const smashChance=(base,level)=>Math.max(0,base*(1-Math.min(level,MAX_LOOTING_LEVEL)/MAX_LOOTING_LEVEL));
// one crawler's share of a downed mob's loot, as the app's splitMobLoot for a party of one: every gem and every copy of an item it
// carries more than one of rolls against the smash chance; a single item is never smashed
export function lootMob(mob,chance,rng){
  const out={gems:0,items:[],smashedGems:0,smashed:[]};
  for(let i=0;i<(mob.defaultGems|0);i++){if(chance>0&&rng()*100<chance)out.smashedGems++;else out.gems++}
  const counts={};for(const id of mob.defaultInventory||[])counts[id]=(counts[id]|0)+1;
  for(const [id,n] of Object.entries(counts))for(let i=0;i<n;i++){if(n>1&&chance>0&&rng()*100<chance)out.smashed.push(id);else out.items.push(id)}
  return out;
}

/* ---------- discoveries, from the app: the library shows only what this crawler has come across ---------- */
// Seen: the name, kind and description (a tome on Vernon's shelf, a reward pinned to the board, a beast across the pit).
// Known: every detail (an item owned, a spell learned, a beast fought). Levels only go up.
export const SEEN=1,KNOWN=2;
const DISC_KINDS=['items','spells','mobs'];
export function discover(c,kind,id,level=SEEN){
  if(!DISC_KINDS.includes(kind)||!id)return false;
  c.discoveries??={};const m=c.discoveries[kind]??={};
  if((m[id]|0)>=level)return false;m[id]=level;return true;
}
// owned items and known spells are always Known
export function discoveryOf(c,kind,id){
  let lv=c?.discoveries?.[kind]?.[id]|0;
  if(kind==='items'&&(Object.values(c?.gear||{}).includes(id)||(c?.pack||[]).includes(id)))lv=KNOWN;
  if(kind==='spells'&&c?.spells&&Object.prototype.hasOwnProperty.call(c.spells,id))lv=KNOWN;
  return lv;
}

/* ---------- words for the P.H.O.N.E. and the shops ---------- */
const signed=n=>(n>=0?'+':'')+n;
export function describeEffect(e){
  if(e.type==='dice'){const dice=diceText(e.dice)+(e.flat?(e.dice?.length?' + ':'')+e.flat:'');
    return e.purpose==='healing'?'Heals '+dice:e.purpose==='attack'?dice+' added to the attack roll':dice+' '+(e.damageType&&e.damageType!=='Basic'?e.damageType.toLowerCase()+' ':'')+'damage'}
  if(e.type==='condition')return e.condition+' for '+e.turns+' turn'+(e.turns===1?'':'s');
  if(e.type==='stat')return Object.entries(e.mods).map(([k,v])=>signed(v)+' '+k).join(', ');
  if(e.type==='defense')return [e.armorRating?signed(e.armorRating)+' armor':'',e.resist?.length?'resists '+e.resist.join(', '):''].filter(Boolean).join(', ');
  return e.text||'';
}
export const usesText=a=>a.uses==='atWill'||!a.uses?'At will':(a.usesCount||1)+' '+(ABILITY_USES.find(u=>u[0]===a.uses)?.[1]||'').toLowerCase();
export function itemLines(it){
  const out=[];
  const st=Object.entries(it.statModifiers||{}).map(([k,v])=>signed(v)+' '+k);if(st.length)out.push(st.join(', '));
  const w=it.weaponData;if(w)out.push(diceText(w.damageDice)+' '+(w.damageType!=='Basic'?w.damageType.toLowerCase()+' ':'')+'damage · '+w.weaponType+(w.isRanged?' · ranged':'')+(w.hitDie?' · +'+diceText([w.hitDie])+' to hit':''));
  const ar=it.armorData;if(ar)out.push([ar.rating?signed(ar.rating)+' armor':'',ar.reduction?ar.reduction+' less damage each hit':'',ar.resist?.length?'resists '+ar.resist.join(', '):''].filter(Boolean).join(' · '));
  for(const id of it.abilities||[]){const a=abilityOf(id);if(a)out.push(a.name+': '+a.description)}
  if(it.gems)out.push('Worth '+it.gems+' gem'+(it.gems>1?'s':''));
  return out;
}
export function spellLines(sp){
  const d=sp.spellData,out=[d.school+' · level '+d.spellLevel+' · '+(d.actionType==='Bonus Action'?'bonus action':'action')+' · '+d.manaCost+' mana'+(typeof d.range==='number'?' · '+d.range+' ft':' · '+d.range)];
  if(d.damageDice)out.push((d.damageType==='Healing'?'Heals ':'')+diceText(d.damageDice)+(d.flat?' + '+d.flat:'')+(d.addStat?' + '+d.addStat:'')+(d.damageType!=='Healing'?' '+(d.damageType!=='Basic'?d.damageType.toLowerCase()+' ':'')+'damage':''));
  if(d.attack==='auto')out.push('Never misses');else if(d.attack==='roll')out.push('Spell attack: d20 + INT against armor');
  else if(d.attack==='save')out.push(d.savingThrow+' save'+(d.saveNegates?' stops it':' for half'));
  if(d.effect)out.push(d.effect.condition+' for '+d.effect.turns+' turn'+(d.effect.turns===1?'':'s')+(d.effect.perTurnDice?' ('+diceText(d.effect.perTurnDice)+' each turn)':''));
  return out;
}
