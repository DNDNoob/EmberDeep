// Episodes made from a prompt, for the desert market. The player tells the Storyteller what they want ("a cursed oasis that ate a
// caravan"), and the AI uses one tool at a time, as the DnD app's DM would: plan the episode, then write each character, make each
// treasure, make the villain for the pit, write the quest for the board, and describe the place, which the Room Builder
// (src/room-builder/plan.js) turns into a room. Every answer is checked with the libraries' own checks (src/market-library.js and
// src/bazaar-rules.js) and kept within early-game numbers; a tool the AI can't answer falls back to a ready-made piece, picked from
// the prompt, so an episode always comes out.
// The AI asks go through /forge (the prompts are in src/ai/forge-tasks.json). Pure: no DOM, no Three.js. Only the desert market uses it.
import {cleanItem,cleanMob,DAMAGE_TYPES,useEpisode} from './market-library.js';
import {WEAPON_TYPES} from './market-skills.js';
import {cleanQuest,QUEST_TIERS} from './bazaar-rules.js';
import {planRoom} from './room-builder/plan.js';
import {cleanPlace,presetPlace,placeMenu,SKIES,SIZES} from './market-places.js';
import {hashStr,mulberry32} from './lib/rng.js';

export const EPISODE_STEPS=['Planning the episode','Writing the characters','Making the treasures','Making the villain','Planning the place','Writing the quest'];
export const MAX_PROMPT=300;
export const FIGHT_ID='episode',PLACE_ID='ep-place';
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const slug=s=>str(s,40).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'thing';

/* ---------- ready-made pieces, picked by the prompt's words, for when the AI can't answer ---------- */
const THEMES=[
  {words:['oasis','water','well','spring','pool','spirit','drown','rain'],title:'The Weeping Oasis',
    hook:'The oasis spring has started to weep salt instead of water. Something under the pool is drinking it dry, and the caravans are getting thirsty.',
    place:'a cool green cave with a still pool, ferns, glowing crystals and old stone pillars',
    characters:[{name:'Nima Reedfoot',role:'a water carrier who found the spring first',want:'someone brave enough to look under the pool'},
      {name:'Brother Osk',role:'a wandering monk who reads ripples',want:'proof that the spring can be healed'}],
    villain:{name:'Mire Wisp',description:'A floating knot of swamp light that drinks water and hums.',many:true},
    treasures:[{name:'Dewcatcher Ring',kind:'ring'},{name:'Bottled Rain',kind:'potion'}],quest:{name:'Salt in the Spring',goal:'Find what is drinking the oasis and drive it off.'}},
  {words:['caravan','camel','lost','bandit','trade','road','merchant','wagon'],title:'The Lost Caravan',
    hook:'A caravan left the market three nights ago and never reached the next door. Its lead camel walked back alone, carrying a map scratched with claw marks.',
    place:'a wrecked caravan camp in a sandy cave, with broken barrels, crates, torches and a cold campfire',
    characters:[{name:'Dalla Ironbuckle',role:'the caravan master\'s worried sister',want:'news of her brother, alive or not'},
      {name:'Pipkin',role:'a scruffy kid who saw the bandits',want:'a reward for what they saw'}],
    villain:{name:'Dune Raider',description:'A sand-wrapped bandit with a hooked blade and no sense of humor.',many:true},
    treasures:[{name:'Raider\'s Hookblade',kind:'weapon'},{name:'Caravan Coat',kind:'armor'}],quest:{name:'The Empty Road',goal:'Find out what happened to the caravan and stop the raiders.'}},
  {words:['worm','wyrm','sand','dune','beast','monster','burrow','quake'],title:'The Wyrm Under the Dunes',
    hook:'The ground in the market keeps shaking at night. Something long and hungry is tunneling under the stalls, and Mother Ketch swears it ate a loot box.',
    place:'a dark burrow of packed sand with boulders, bones, stalagmites and a single torch',
    characters:[{name:'Grub Matlock',role:'a retired tunnel digger',want:'help sealing the tunnels'},
      {name:'Seska Vane',role:'a beast hunter with one boot',want:'the wyrm\'s tooth for her collection'}],
    villain:{name:'Sand Wyrm',description:'A wyrm as wide as a doorway, with a mouth like a well.',many:false},
    treasures:[{name:'Wyrmtooth Dagger',kind:'weapon'},{name:'Burrower\'s Helm',kind:'armor'}],quest:{name:'Tremors',goal:'Track the wyrm to its burrow and beat it in the pit.'}},
  {words:['ghost','haunt','tomb','dead','curse','skeleton','grave','spooky'],title:'The Restless Tomb',
    hook:'An old tomb opened under the library, and now cold whispers drift through the market at dusk. Vernon will not go downstairs.',
    place:'a dusty tomb with stone pillars, candles, a statue, cobwebbed chests and a cold blue light',
    characters:[{name:'Widow Marrow',role:'a gravekeeper with a lantern',want:'the tomb sealed before the whispers get louder'},
      {name:'Tobin Ashgrave',role:'a nervous young scholar',want:'to read the names on the tomb wall'}],
    villain:{name:'Rattling Guard',description:'A skeleton in rusted armor that still thinks it is on duty.',many:false},
    treasures:[{name:'Gravecandle Charm',kind:'ring'},{name:'Tombwarden Mail',kind:'armor'}],quest:{name:'Whispers at Dusk',goal:'Go down into the tomb and put its guard to rest.'}},
  {words:['thief','steal','stolen','gem','treasure','heist','rob','vault'],title:'The Gem Thief',
    hook:'Someone is stealing gems from the market\'s purses without leaving a trace. The only clue is sticky paw prints on every stall.',
    place:'a cluttered thieves\' den with crates, barrels, rugs, a table piled with stolen gems and lamps',
    characters:[{name:'Marla Quickcount',role:'a gem dealer who was robbed twice',want:'her gems back'},
      {name:'Fennick',role:'a guard who keeps falling asleep',want:'to catch the thief before the boss finds out'}],
    villain:{name:'Sticky Paw Gremlin',description:'A small, giggling gremlin with sap on its fingers.',many:true},
    treasures:[{name:'Gremlin\'s Pouch',kind:'potion'},{name:'Thief-Catcher\'s Cudgel',kind:'weapon'}],quest:{name:'Sticky Fingers',goal:'Track the thief to its den and get the gems back.'}},
];
export function pickTheme(prompt){
  const words=String(prompt||'').toLowerCase().match(/[a-z]+/g)||[];
  let best=null,score=0;
  for(const t of THEMES){const n=t.words.filter(w=>words.some(x=>x.startsWith(w))).length;if(n>score){score=n;best=t}}
  return best||THEMES[hashStr(String(prompt))%THEMES.length];
}

/* ---------- checking each tool's answer ---------- */
const KINDS=['weapon','armor','ring','potion'];
export function cleanOutline(o){
  const title=str(o?.title,60),hook=str(o?.hook,400),place=str(o?.place,200);
  if(!title||!hook||!place)return null;
  const characters=(Array.isArray(o.characters)?o.characters:[]).map(c=>({name:str(c?.name,30),role:str(c?.role,80),want:str(c?.want,160)})).filter(c=>c.name&&c.role).slice(0,3);
  const v=o.villain,villain=v&&str(v.name,30)?{name:str(v.name,30),description:str(v.description,200)||str(v.name,30),many:!!v.many}:null;
  const treasures=(Array.isArray(o.treasures)?o.treasures:[]).map(t=>({name:str(t?.name,30),kind:KINDS.includes(t?.kind)?t.kind:'ring'})).filter(t=>t.name).slice(0,2);
  const quest=o.quest&&str(o.quest.name,48)?{name:str(o.quest.name,48),goal:str(o.quest.goal,200)}:null;
  if(!characters.length||!villain||!treasures.length||!quest)return null;
  return {title,hook,place,characters,villain,treasures,quest};
}
export function cleanPersona(p,id,want=''){
  const name=str(p?.name,30),role=str(p?.role,80),story=str(p?.story,400);
  if(!name||!role||!story)return null;
  const knows=str(p.knows,240)||'Not much about the trouble.',hello=str(p.hello,120)||'Oh! You must be the crawler everyone is talking about.';
  return {id,name,role,story,manner:str(p.manner,200)||'Friendly and a little nervous.',knows,secret:str(p.secret,240)||'They are more scared than they let on.',hello,want:str(want,160),
    languages:['worldspeech'],topics:{self:[story.split(/(?<=[.!?])\s/)[0]],market:[knows],others:[want?'I need '+want.replace(/^(to |for )/,'')+'.':hello],unheard:['Sorry, say that again?']}};
}
// treasures and villains stay early-game: at most Rare, small dice, small numbers
export function cleanEpisodeItem(it,kind){
  const c=cleanItem(it);if(!c)return null;
  if(c.rarity==='Epic'||c.rarity==='Legendary'){c.rarity='Rare';c.lootTier='rare'}
  const want={weapon:'weapon',armor:['head','chest','legs','feet','leftHand'],ring:['ringFinger','rightHand','leftHand'],potion:null}[kind];
  if(kind==='potion'){if(c.equipSlot||!c.abilities?.length)return null}
  else if(Array.isArray(want)?!want.includes(c.equipSlot):c.equipSlot!==want)return null;
  if(kind==='weapon'&&!c.weaponData)return null;
  for(const k of Object.keys(c.statModifiers||{}))c.statModifiers[k]=Math.max(-1,Math.min(2,c.statModifiers[k]));
  if(c.armorData){c.armorData.rating=Math.min(2,c.armorData.rating|0)||undefined;c.armorData.reduction=Math.min(1,c.armorData.reduction|0)||undefined;
    for(const k of Object.keys(c.armorData))if(c.armorData[k]===undefined)delete c.armorData[k]}
  if(c.weaponData)c.weaponData.damageDice=c.weaponData.damageDice.slice(0,1).map(d=>({count:1,sides:Math.min(10,d.sides)}));
  return c;
}
export function cleanEpisodeMob(m){
  const c=cleanMob(m);if(!c)return null;
  c.hitPoints=Math.min(20,c.hitPoints);c.hpPerLevel=Math.min(4,c.hpPerLevel);c.ac=Math.min(14,c.ac);c.save=Math.min(2,c.save);c.level=Math.min(3,c.level);
  for(const a of c.attacks){a.hitBonus=Math.min(4,a.hitBonus);a.damageBonus=Math.min(2,a.damageBonus);a.damageDice=a.damageDice.slice(0,1).map(d=>({count:Math.min(2,d.count),sides:Math.min(8,d.sides)}))}
  c.defaultGems=Math.min(6,c.defaultGems||3);c.defaultInventory=c.defaultInventory.slice(0,3);c.kind='boss';
  return c;
}

/* ---------- ready-made answers for each tool ---------- */
function presetItem(t,theme,rng){
  const type=DAMAGE_TYPES[1+Math.floor(rng()*(DAMAGE_TYPES.length-1))];
  if(t.kind==='weapon')return {name:t.name,rarity:'Rare',equipSlot:'weapon',description:'Made for '+theme.title.toLowerCase().replace(/^the /,'the ')+'. It has seen things.',
    weaponData:{damageDice:[{count:1,sides:8}],damageType:rng()<0.5?type:'Basic',weaponType:rng()<0.5?'Light weapons':'Heavy weapons'},statModifiers:{STR:1}};
  if(t.kind==='armor')return {name:t.name,rarity:'Rare',equipSlot:'chest',description:'Sturdy, patched, and lucky so far.',armorData:{rating:2,resist:[type]}};
  if(t.kind==='ring')return {name:t.name,rarity:'Rare',equipSlot:'ringFinger',description:'It hums when trouble is near.',statModifiers:{[['STR','DEX','CON','INT','CHA'][Math.floor(rng()*5)]]:2}};
  return {name:t.name,rarity:'Uncommon',equipSlot:null,description:'Shake well. Do not sniff.',abilities:[rng()<0.6?'quaff':'fire-quaff'],uses:1};
}
function presetMob(v){
  return v.many?{name:v.name,description:v.description,hitPoints:6,hpPerLevel:2,ac:11,save:0,attacks:[{name:'Swipe',hitBonus:2,damageDice:[{count:1,sides:4}],damageBonus:1}],defaultGems:2,defaultInventory:['dates']}
    :{name:v.name,description:v.description,hitPoints:16,hpPerLevel:4,ac:12,save:1,attacks:[{name:'Bite',hitBonus:3,damageDice:[{count:1,sides:8}],damageBonus:1},{name:'Slam',hitBonus:2,damageDice:[{count:1,sides:6}]}],defaultGems:5,defaultInventory:['draught','draught']};
}
function presetQuest(ep){
  const [a,b]=ep.npcs;
  return {name:ep.outline.quest.name,description:ep.outline.quest.goal+' '+a.name+' is waiting in the caravan yard.',
    steps:[{text:'Talk to '+a.name,when:{kind:'talk',who:a.id}},{text:'Go into '+ep.room.short,when:{kind:'visit',where:PLACE_ID}},
      {text:'Beat '+ep.fight.name.replace(/^A /,'a ')+' in the pit',when:{kind:'win',who:FIGHT_ID}},...(b?[{text:'Tell '+b.name+' it is over',when:{kind:'talk',who:b.id}}]:[])],
    rewards:ep.items.map((it,i)=>({tier:i?'Gold':'Silver',item:it.id}))};
}

/* ---------- the menus the tools are given ---------- */
const ITEM_MENU={
  weapon:'{"name","description","rarity":"Common"|"Uncommon"|"Rare","equipSlot":"weapon","weaponData":{"damageDice":[{"count":1,"sides":6|8|10}],"damageType":"'+DAMAGE_TYPES.join('"|"')+'","weaponType":"'+WEAPON_TYPES.join('"|"')+'"},"statModifiers":{"STR":1}}  at most +2 to one stat.',
  armor:'{"name","description","rarity":"Common"|"Uncommon"|"Rare","equipSlot":"head"|"chest"|"legs"|"feet","armorData":{"rating":1|2,"reduction":0|1,"resist":["'+DAMAGE_TYPES.join('"|"')+'"]},"statModifiers":{"CON":1}}',
  ring:'{"name","description","rarity":"Common"|"Uncommon"|"Rare","equipSlot":"ringFinger","statModifiers":{"STR"|"DEX"|"CON"|"INT"|"CHA":1|2}}',
  potion:'{"name","description","rarity":"Common"|"Uncommon","equipSlot":null,"abilities":["quaff"] (heals 2d4+2) or ["fire-quaff"] (2d6 fire damage thrown),"uses":1}',
};
const MOB_MENU='{"name","description","hitPoints":6 to 20,"ac":10 to 14,"attacks":[{"name","hitBonus":1 to 4,"damageDice":[{"count":1|2,"sides":4|6|8}],"damageBonus":0 to 2,"damageType":"'+DAMAGE_TYPES.join('"|"')+'"}],"resist":["a damage type"],"vulnerable":["a damage type"]}';

/* ---------- making an episode, one tool at a time ---------- */
// ask(q) -> Promise of the /forge answer (JSON) or null. onStep(i) is told as each step starts. Resolves to the episode:
// {prompt, title, hook, npcs:[persona with id], items:[library items], mob, fight:{id,name,foes}, quest, room:{text,short,seed,spec}, from:{...}}
export async function makeEpisode(prompt,{ask=null,crawler=null,market='',onStep=()=>{}}={}){
  const text=str(prompt,MAX_PROMPT)||'a strange adventure in the market';
  const seed=hashStr(text),rng=mulberry32(seed),theme=pickTheme(text),from={};
  const tool=async(q,clean)=>{if(!ask)return null;for(let i=0;i<2;i++){const r=await Promise.resolve(ask(q)).catch(()=>null);const c=r&&clean(r);if(c)return c;if(!r)break}return null};
  const crawlerText=crawler?str(crawler.name,30)+', a level '+(crawler.level|0||1)+' '+str(crawler.race,20)+' '+str(crawler.job,20)+
    (crawler.backstory?' ('+Object.values(crawler.backstory).map(v=>str(v,60)).join('; ')+')':''):'a new crawler';
  onStep(0);
  let outline=await tool({task:'episode',prompt:text,crawler:crawlerText,market},cleanOutline);from.outline=outline?'ai':'preset';
  if(!outline)outline=cleanOutline(theme);
  const ep={v:1,prompt:text,seed,title:outline.title,hook:outline.hook,outline,from};
  const brief=outline.title+'. '+outline.hook;
  onStep(1);
  ep.npcs=[];
  for(const [i,ch] of outline.characters.entries()){
    const id='ep'+(i+1);
    let p=await tool({task:'character',episode:brief,name:ch.name,role:ch.role,want:ch.want},r=>cleanPersona({...r,name:ch.name},id,ch.want));
    from['npc'+i]=p?'ai':'preset';
    if(!p)p=cleanPersona({name:ch.name,role:ch.role,story:ch.name+' is '+ch.role+'. All they want right now is '+ch.want.replace(/[.!]+$/,'')+'.',
      manner:'Talks quickly and keeps glancing at the gate.',knows:outline.hook,secret:'They blame themselves for the trouble.',hello:'You look like someone who could help.'},id,ch.want);
    ep.npcs.push(p);
  }
  onStep(2);
  ep.items=[];
  for(const [i,t] of outline.treasures.entries()){
    const make=r=>{const c=cleanEpisodeItem({...r,name:t.name},t.kind);if(c)c.id='ep-'+slug(t.name);return c};
    let it=await tool({task:'item',episode:brief,name:t.name,kind:t.kind,menu:ITEM_MENU[t.kind]},make);
    from['item'+i]=it?'ai':'preset';
    if(!it)it=make(presetItem(t,theme,rng));
    if(it&&!ep.items.some(x=>x.id===it.id))ep.items.push(it);
  }
  onStep(3);
  const makeMob=r=>{const c=cleanEpisodeMob({...r,name:outline.villain.name});if(c)c.id='ep-'+slug(outline.villain.name);return c};
  let mob=await tool({task:'mob',episode:brief,name:outline.villain.name,description:outline.villain.description,menu:MOB_MENU},makeMob);
  from.mob=mob?'ai':'preset';
  if(!mob)mob=makeMob(presetMob(outline.villain));
  if(outline.villain.many){mob.hitPoints=Math.min(mob.hitPoints,8);mob.hpPerLevel=Math.min(mob.hpPerLevel,2)}
  ep.mob=mob;
  ep.fight={id:FIGHT_ID,name:outline.villain.many?'A pack of '+mob.name+'s':mob.name,foes:outline.villain.many?[mob.id,mob.id,mob.id]:[mob.id],level:1,episode:true};
  onStep(4);
  // the place: the place tool picks a sky, a size, a theme, props, creatures and custom props for the Fabricator (src/market-places.js);
  // without an answer, the Room Builder's own planner reads the outline's words
  let place=await tool({task:'place',episode:brief,place:outline.place,menu:placeMenu()},cleanPlace);
  from.place=place?'ai':'preset';
  if(!place)place=presetPlace(outline.place,seed);
  const spec=planRoom(outline.place,{seed});
  ep.place=place;
  ep.room={text:outline.place,short:'the '+String(spec.title||'place').replace(/^(an?|the) /i,''),seed,sky:SKIES[place.sky].name,size:SIZES[place.size].name};
  onStep(5);
  const steps=[...ep.npcs.map(n=>'{"kind":"talk","who":"'+n.id+'"} talk to '+n.name),'{"kind":"visit","where":"'+PLACE_ID+'"} go into '+ep.room.short,
    '{"kind":"fight","who":"'+FIGHT_ID+'"} step into the pit against '+ep.fight.name,'{"kind":"win","who":"'+FIGHT_ID+'"} beat '+ep.fight.name+' in the pit'].join('; ');
  const rewards=ep.items.map(it=>'"'+it.id+'" ('+it.name+')').join(', ')+'; tiers: '+QUEST_TIERS.join(', ');
  const okWhen=w=>w&&((w.kind==='talk'&&ep.npcs.some(n=>n.id===w.who))||(w.kind==='visit'&&w.where===PLACE_ID)||((w.kind==='fight'||w.kind==='win')&&w.who===FIGHT_ID));
  const makeQuest=r=>{
    const steps=(Array.isArray(r.steps)?r.steps:[]).filter(x=>okWhen(x?.when)).filter((x,i,a)=>a.findIndex(y=>JSON.stringify(y.when)===JSON.stringify(x.when))===i);
    if(steps.length<2||!steps.some(x=>x.when.kind==='win'))return null;
    const q=cleanQuest({...r,id:'ep-quest',name:outline.quest.name,steps,rewards:(r.rewards||[]).filter(x=>ep.items.some(it=>it.id===x?.item)),gems:3,xp:120});
    if(q&&!q.rewards.length)q.rewards=ep.items.map((it,i)=>({id:q.id+'-r'+i,tier:i?'Gold':'Silver',item:it.id}));
    return q;
  };
  // the quest's rewards are the episode's own items, so the checks look them up with the episode's things in the library
  useEpisode(episodeLibrary(ep));
  let quest=null;
  if(ask)quest=await tool({task:'quest',episode:brief,name:outline.quest.name,goal:outline.quest.goal,steps,rewards},makeQuest);
  from.quest=quest?'ai':'preset';
  if(!quest)quest=cleanQuest({id:'ep-quest',...presetQuest(ep),gems:3,xp:120});
  ep.quest=quest;
  return ep;
}
// what the market tells the episode tool about itself
export const marketSummary=names=>'people: '+names.join(', ')+'; places: the registry, the job board, Mother Ketch\'s loot boxes, the fighting pit, Vernon\'s Library, the oasis garden, the caravan yard.';
// everything an episode adds, in the shape the library's episode layer takes (src/market-library.js useEpisode)
export const episodeLibrary=ep=>ep?{items:ep.items||[],mobs:ep.mob?[ep.mob]:[],fights:ep.fight?[ep.fight]:[]}:null;
// an episode from the save, checked again (it may be from an older game, or edited); null when it no longer holds together
export function cleanEpisode(ep){
  if(!ep||typeof ep!=='object'||ep.v!==1)return null;
  const outline=cleanOutline(ep.outline);if(!outline)return null;
  const npcs=(Array.isArray(ep.npcs)?ep.npcs:[]).slice(0,3).map((p,i)=>cleanPersona(p,'ep'+(i+1),p?.want)).filter(Boolean);
  const items=(Array.isArray(ep.items)?ep.items:[]).slice(0,2).map(it=>{const c=cleanItem(it);if(c&&!c.id.startsWith('ep-'))c.id='ep-'+c.id;return c}).filter(Boolean);
  const mob=ep.mob&&cleanEpisodeMob(ep.mob);if(mob)mob.id='ep-'+slug(String(ep.mob.id||mob.name).replace(/^ep-/,''));
  if(!npcs.length||!mob)return null;
  const many=!!outline.villain.many,fight={id:FIGHT_ID,name:str(ep.fight?.name,48)||mob.name,foes:many?[mob.id,mob.id,mob.id]:[mob.id],level:1,episode:true};
  const out={v:1,prompt:str(ep.prompt,MAX_PROMPT),seed:ep.seed>>>0,title:outline.title,hook:outline.hook,outline,from:ep.from||{},npcs,items,mob,fight,
    room:{text:outline.place,short:str(ep.room?.short,60)||'the place',seed:ep.seed>>>0}};
  out.place=cleanPlace(ep.place)||presetPlace(outline.place,out.seed);
  out.room.sky=SKIES[out.place.sky].name;out.room.size=SIZES[out.place.size].name;
  useEpisode(episodeLibrary(out));
  out.quest=cleanQuest({...ep.quest,id:'ep-quest'});
  return out.quest?out:null;
}
