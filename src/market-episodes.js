// Episodes made from a prompt, for the desert market. The player tells the Storyteller what they want ("a cursed oasis that ate a
// caravan"), and the AI works through a chain of steps, as the DnD app's DM would, each step building on the ones before: a premise
// (tone, setting, trouble, twist, three story beats, sky and size), the outline, each character (knowing the rest of the cast), each
// treasure, the villain for the pit, the place (built on the fly, src/market-places.js), the quest for the board, and last the script:
// what the narrator says as each part of the story happens and where it sends a crawler next. The narrator (narrate below) reads from
// that script live, with the Dungeon AI putting each line in its own words for what the crawler just did; without the AI it reads the script.
// Plan mode (optional): planEpisode makes the premise and outline only, the player reads it and asks for changes in their own words
// (revisePlan), and makeEpisode then builds the rest from the agreed plan. Every answer is checked with the libraries' own checks (src/market-library.js and
// src/bazaar-rules.js) and kept within early-game numbers; a tool the AI can't answer falls back to a ready-made piece, picked from
// the prompt, so an episode always comes out.
// The AI asks go through /forge (the prompts are in src/ai/forge-tasks.json). Pure: no DOM, no Three.js. Only the desert market uses it.
import {cleanItem,cleanMob,DAMAGE_TYPES,useEpisode} from './market-library.js';
import {WEAPON_TYPES} from './market-skills.js';
import {cleanQuest,QUEST_TIERS} from './bazaar-rules.js';
import {planRoom} from './room-builder/plan.js';
import {cleanPlace,presetPlace,placeMenu,SKIES,SIZES,SKY_IDS,SIZE_IDS} from './market-places.js';
import {hashStr,mulberry32} from './lib/rng.js';

export const EPISODE_STEPS=['Dreaming up the premise','Planning the episode','Writing the characters','Making the treasures','Making the villain','Planning the place','Writing the quest','Writing the script'];
export const PLAN_STEPS=EPISODE_STEPS.slice(0,2);
export const TONES=['cozy','adventurous','spooky','funny','mysterious','epic'];
export const MAX_PROMPT=300;
export const FIGHT_ID='episode',PLACE_ID='ep-place';
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const slug=s=>str(s,40).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'thing';

/* ---------- ready-made pieces, picked by the prompt's words, for when the AI can't answer ---------- */
const THEMES=[
  {words:['oasis','water','well','spring','pool','spirit','drown','rain'],title:'The Weeping Oasis',tone:'mysterious',twist:'The salt was poured in on purpose, to scare the caravans away from a hidden spring.',
    hook:'The oasis spring has started to weep salt instead of water. Something under the pool is drinking it dry, and the caravans are getting thirsty.',
    place:'a cool green cave with a still pool, ferns, glowing crystals and old stone pillars',
    characters:[{name:'Nima Reedfoot',role:'a water carrier who found the spring first',want:'someone brave enough to look under the pool'},
      {name:'Brother Osk',role:'a wandering monk who reads ripples',want:'proof that the spring can be healed'}],
    villain:{name:'Mire Wisp',description:'A floating knot of swamp light that drinks water and hums.',many:true},
    treasures:[{name:'Dewcatcher Ring',kind:'ring'},{name:'Bottled Rain',kind:'potion'}],quest:{name:'Salt in the Spring',goal:'Find what is drinking the oasis and drive it off.'}},
  {words:['caravan','camel','lost','bandit','trade','road','merchant','wagon'],title:'The Lost Caravan',tone:'adventurous',twist:'The caravan master hid his own caravan to escape a debt, and the raiders found it first.',
    hook:'A caravan left the market three nights ago and never reached the next door. Its lead camel walked back alone, carrying a map scratched with claw marks.',
    place:'a wrecked caravan camp in a sandy cave, with broken barrels, crates, torches and a cold campfire',
    characters:[{name:'Dalla Ironbuckle',role:'the caravan master\'s worried sister',want:'news of her brother, alive or not'},
      {name:'Pipkin',role:'a scruffy kid who saw the bandits',want:'a reward for what they saw'}],
    villain:{name:'Dune Raider',description:'A sand-wrapped bandit with a hooked blade and no sense of humor.',many:true},
    treasures:[{name:'Raider\'s Hookblade',kind:'weapon'},{name:'Caravan Coat',kind:'armor'}],quest:{name:'The Empty Road',goal:'Find out what happened to the caravan and stop the raiders.'}},
  {words:['worm','wyrm','sand','dune','beast','monster','burrow','quake'],title:'The Wyrm Under the Dunes',tone:'epic',twist:'The wyrm is not hunting the market; it is fleeing something deeper down.',
    hook:'The ground in the market keeps shaking at night. Something long and hungry is tunneling under the stalls, and Mother Ketch swears it ate a loot box.',
    place:'a dark burrow of packed sand with boulders, bones, stalagmites and a single torch',
    characters:[{name:'Grub Matlock',role:'a retired tunnel digger',want:'help sealing the tunnels'},
      {name:'Seska Vane',role:'a beast hunter with one boot',want:'the wyrm\'s tooth for her collection'}],
    villain:{name:'Sand Wyrm',description:'A wyrm as wide as a doorway, with a mouth like a well.',many:false},
    treasures:[{name:'Wyrmtooth Dagger',kind:'weapon'},{name:'Burrower\'s Helm',kind:'armor'}],quest:{name:'Tremors',goal:'Track the wyrm to its burrow and beat it in the pit.'}},
  {words:['ghost','haunt','tomb','dead','curse','skeleton','grave','spooky'],title:'The Restless Tomb',tone:'spooky',twist:'The guard is not cursed: it still keeps watch over a sleeping queen, and it is lonely.',
    hook:'An old tomb opened under the library, and now cold whispers drift through the market at dusk. Vernon will not go downstairs.',
    place:'a dusty tomb with stone pillars, candles, a statue, cobwebbed chests and a cold blue light',
    characters:[{name:'Widow Marrow',role:'a gravekeeper with a lantern',want:'the tomb sealed before the whispers get louder'},
      {name:'Tobin Ashgrave',role:'a nervous young scholar',want:'to read the names on the tomb wall'}],
    villain:{name:'Rattling Guard',description:'A skeleton in rusted armor that still thinks it is on duty.',many:false},
    treasures:[{name:'Gravecandle Charm',kind:'ring'},{name:'Tombwarden Mail',kind:'armor'}],quest:{name:'Whispers at Dusk',goal:'Go down into the tomb and put its guard to rest.'}},
  {words:['thief','steal','stolen','gem','treasure','heist','rob','vault'],title:'The Gem Thief',tone:'funny',twist:'The gremlin only steals gems to build a shiny nest for its babies.',
    hook:'Someone is stealing gems from the market\'s purses without leaving a trace. The only clue is sticky paw prints on every stall.',
    place:'a cluttered thieves\' den with crates, barrels, rugs, a table piled with stolen gems and lamps',
    characters:[{name:'Marla Quickcount',role:'a gem dealer who was robbed twice',want:'her gems back'},
      {name:'Fennick',role:'a guard who keeps falling asleep',want:'to catch the thief before the boss finds out'}],
    villain:{name:'Sticky Paw Gremlin',description:'A small, giggling gremlin with sap on its fingers.',many:true},
    treasures:[{name:'Gremlin\'s Pouch',kind:'potion'},{name:'Thief-Catcher\'s Cudgel',kind:'weapon'}],quest:{name:'Sticky Fingers',goal:'Track the thief to its den and get the gems back.'}},
];
export function pickTheme(prompt,themes=THEMES){
  const words=String(prompt||'').toLowerCase().match(/[a-z]+/g)||[];
  let best=null,score=0;
  for(const t of themes){const n=t.words.filter(w=>words.some(x=>x.startsWith(w))).length;if(n>score){score=n;best=t}}
  return best||themes[hashStr(String(prompt))%themes.length];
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
// the crawler, in a line, for the AI
export const crawlerLine=crawler=>crawler?str(crawler.name,30)+', a level '+(crawler.level|0||1)+' '+str(crawler.race,20)+' '+str(crawler.job,20)+
  (crawler.backstory?' ('+Object.values(crawler.backstory).map(v=>str(v,60)).join('; ')+')':''):'a new crawler';
// ask a tool and check its answer; a bad answer is asked again once, no answer at all is not
const toolFor=ask=>async(q,clean)=>{if(!ask)return null;for(let i=0;i<2;i++){const r=await Promise.resolve(ask(q)).catch(()=>null);const c=r&&clean(r);if(c)return c;if(!r)break}return null};
// the premise in a few lines, which every later step is given
export const premiseText=(P,outline)=>[(outline?outline.title+'. ':'')+P.pitch,'Tone: '+P.tone+'.','Setting: '+P.setting,'Trouble: '+P.conflict,'Twist: '+P.twist,
  ...(outline?['The people: '+outline.characters.map(c=>c.name+', '+c.role).join('; ')+'. The villain: '+outline.villain.name+'.']:[])].join(' ');
export function cleanPremise(p){
  const pitch=str(p?.pitch,240),setting=str(p?.setting,320),conflict=str(p?.conflict,240),twist=str(p?.twist,200);
  if(!pitch||!setting||!conflict)return null;
  const beats=(Array.isArray(p.beats)?p.beats:[]).map(b=>str(b,160)).filter(Boolean).slice(0,3);
  if(beats.length<2)return null;
  return {tone:TONES.includes(p.tone)?p.tone:'adventurous',pitch,setting,conflict,twist:twist||'Nothing is quite what it seems.',beats,
    sky:SKY_IDS.includes(p.sky)?p.sky:null,size:SIZE_IDS.includes(p.size)?p.size:null};
}
// a premise without the AI, from the ready-made story the idea's words picked
function presetPremise(theme,text){
  const place=presetPlace(theme.place,hashStr(text));
  return {tone:theme.tone,pitch:theme.hook.split(/(?<=[.!?])\s/)[0],setting:'It happens in '+theme.place+'.',conflict:theme.hook,twist:theme.twist,
    beats:[theme.characters[0].name+' asks the crawler for help.','The trail leads into '+theme.place.split(',')[0]+'.',theme.quest.goal+' The end comes in the pit.'],sky:place.sky,size:place.size};
}
// The plan: the premise and the outline, which plan mode shows the player before anything else is made.
// take: a number for "a different take" (the AI is told to try something else; without the AI, the next ready-made story)
// setting: another city's episodes by the same steps: {themes, tasks:{premise,episode}, idea, outline(answer), build(plan,{ask,tool})}
// (src/aritor/jobs/story.js). Left out: the desert market
export async function planEpisode(prompt,{ask=null,crawler=null,market='',onStep=()=>{},take=0,setting=null}={}){
  const idea=str(prompt,MAX_PROMPT)||setting?.idea||'a strange adventure in the market';
  const themes=setting?.themes||THEMES,tasks=setting?.tasks||{premise:'premise',episode:'episode'},clean=setting?.outline||cleanOutline;
  const tool=toolFor(ask),from={},seed=(hashStr(idea)+take*7919)>>>0;
  const theme=take?themes[(themes.indexOf(pickTheme(idea,themes))+take)%themes.length]:pickTheme(idea,themes);
  const crawlerText=crawlerLine(crawler);
  onStep(0);
  let premise=await tool({task:tasks.premise,prompt:idea,crawler:crawlerText,market,take:take?'Try a different take from the obvious one (take '+(take+1)+').':''},cleanPremise);
  from.premise=premise?'ai':'preset';
  if(!premise)premise=presetPremise(theme,idea);
  onStep(1);
  let outline=await tool({task:tasks.episode,prompt:idea,premise:premiseText(premise),crawler:crawlerText,market},clean);
  from.outline=outline?'ai':'preset';
  if(!outline)outline=clean(theme);
  return {v:1,idea,seed,take,premise,outline,from};
}
// a plan from the save, checked again
export function cleanPlan(p){
  if(!p||typeof p!=='object'||p.v!==1)return null;
  const premise=cleanPremise(p.premise),outline=cleanOutline(p.outline);
  return premise&&outline?{v:1,idea:str(p.idea,MAX_PROMPT),seed:p.seed>>>0,take:p.take|0,premise,outline,from:p.from||{},changed:str(p.changed,200)}:null;
}
// The player's change to a plan, in their own words. The AI rewrites the plan; without it, only the sky and the size can be changed,
// read from the words. Resolves to the new plan (with .changed, a line for the player), or null when nothing could be changed.
export async function revisePlan(plan,feedback,{ask=null,market=''}={}){
  const words=str(feedback,300);if(!words)return null;
  const tool=toolFor(ask);
  const r=await tool({task:'revise',plan:JSON.stringify({premise:plan.premise,outline:plan.outline}),feedback:words,market},a=>{
    const premise=cleanPremise(a.premise),outline=cleanOutline(a.outline);return premise&&outline?{premise,outline,changed:str(a.changed,200)||'Done.'}:null});
  if(r)return {...plan,...r,from:{...plan.from,revised:'ai'}};
  const w=words.toLowerCase().match(/[a-z]+/g)||[];
  const sky=SKY_IDS.find(id=>id!=='roofed'&&SKIES[id].words.some(x=>w.includes(x)))||(w.some(x=>['inside','indoors','underground','roof'].includes(x))?'roofed':null);
  const size=SIZE_IDS.find(id=>w.includes(id))||(w.some(x=>['bigger','larger','giant','enormous'].includes(x))?SIZE_IDS[Math.min(SIZE_IDS.length-1,SIZE_IDS.indexOf(plan.premise.size||'medium')+1)]:
    w.some(x=>['smaller','tiny','little'].includes(x))?SIZE_IDS[Math.max(0,SIZE_IDS.indexOf(plan.premise.size||'medium')-1)]:null);
  if(!sky&&!size)return null;
  const premise={...plan.premise,...(sky?{sky}:{}),...(size?{size}:{})};
  return {...plan,premise,changed:'The Dungeon AI is quiet, so I changed only the place: '+[sky&&SKIES[sky].name.toLowerCase(),size&&SIZES[size].name.toLowerCase()].filter(Boolean).join(', ')+'.'};
}

// Make the whole episode. plan: an agreed plan from plan mode, so only the steps after it are asked. fabricator: whether the
// Fabricator can build custom props right now (the place tool is asked for them only then).
export async function makeEpisode(prompt,{ask=null,crawler=null,market='',onStep=()=>{},plan=null,fabricator=false,setting=null}={}){
  if(setting){const made=await planEpisode(prompt,{ask,crawler,market,onStep,setting});return setting.build(made,{ask,tool:toolFor(ask)})}
  const text=str(plan?.idea||prompt,MAX_PROMPT)||'a strange adventure in the market';
  const seed=hashStr(text),rng=mulberry32(seed),theme=pickTheme(text);
  const tool=toolFor(ask);
  plan=plan?cleanPlan(plan):null;
  const agreed=!!plan;   // a plan from plan mode: its sky and size are the player's
  if(!plan)plan=await planEpisode(text,{ask,crawler,market,onStep});
  const {premise,outline}=plan,from={...plan.from};
  const ep={v:1,prompt:text,seed,title:outline.title,hook:outline.hook,premise,outline,from};
  const brief=premiseText(premise,outline);
  const cast=outline.characters.map(c=>c.name+' ('+c.role+', wants '+c.want+')').join('; ');
  onStep(2);
  ep.npcs=[];
  for(const [i,ch] of outline.characters.entries()){
    const id='ep'+(i+1);
    let p=await tool({task:'character',premise:brief,cast,name:ch.name,role:ch.role,want:ch.want},r=>cleanPersona({...r,name:ch.name},id,ch.want));
    from['npc'+i]=p?'ai':'preset';
    if(!p)p=cleanPersona({name:ch.name,role:ch.role,story:ch.name+' is '+ch.role+'. All they want right now is '+ch.want.replace(/[.!]+$/,'')+'.',
      manner:'Talks quickly and keeps glancing at the gate.',knows:outline.hook,secret:i===outline.characters.length-1?premise.twist:'They blame themselves for the trouble.',hello:'You look like someone who could help.'},id,ch.want);
    ep.npcs.push(p);
  }
  onStep(3);
  ep.items=[];
  for(const [i,t] of outline.treasures.entries()){
    const make=r=>{const c=cleanEpisodeItem({...r,name:t.name},t.kind);if(c)c.id='ep-'+slug(t.name);return c};
    let it=await tool({task:'item',premise:brief,name:t.name,kind:t.kind,menu:ITEM_MENU[t.kind]},make);
    from['item'+i]=it?'ai':'preset';
    if(!it)it=make(presetItem(t,theme,rng));
    if(it&&!ep.items.some(x=>x.id===it.id))ep.items.push(it);
  }
  onStep(4);
  const makeMob=r=>{const c=cleanEpisodeMob({...r,name:outline.villain.name});if(c)c.id='ep-'+slug(outline.villain.name);return c};
  let mob=await tool({task:'mob',premise:brief,name:outline.villain.name,description:outline.villain.description,menu:MOB_MENU},makeMob);
  from.mob=mob?'ai':'preset';
  if(!mob)mob=makeMob(presetMob(outline.villain));
  if(outline.villain.many){mob.hitPoints=Math.min(mob.hitPoints,8);mob.hpPerLevel=Math.min(mob.hpPerLevel,2)}
  ep.mob=mob;
  ep.fight={id:FIGHT_ID,name:outline.villain.many?'A pack of '+mob.name+'s':mob.name,foes:outline.villain.many?[mob.id,mob.id,mob.id]:[mob.id],level:1,episode:true};
  onStep(5);
  // the place: the place tool picks a sky, a size, a theme, props, creatures and custom props for the Fabricator (src/market-places.js);
  // without an answer, the Room Builder's own planner reads the outline's words
  const chosen=agreed||from.premise==='ai';   // a ready-made premise's sky and size are only guesses
  const keep=chosen&&(premise.sky||premise.size)?'Keep what the plan chose:'+(premise.sky?' sky '+premise.sky+';':'')+(premise.size?' size '+premise.size+'.':''):'';
  let place=await tool({task:'place',premise:brief,place:outline.place,keep,fabricator:fabricator?FABRICATOR_ON:FABRICATOR_OFF,menu:placeMenu()},a=>{
    const c=cleanPlace(a);if(!c)return null;if(!fabricator)c.fabricate=[];return c});
  from.place=place?'ai':'preset';
  if(!place)place=presetPlace(outline.place,seed);
  // the plan's sky and size win: the player may have asked for them in plan mode
  if(chosen&&premise.sky)place.sky=premise.sky;
  if(chosen&&premise.size)place.size=SKIES[place.sky].roof&&(premise.size==='vast'||premise.size==='huge')?'large':premise.size;
  // with the Fabricator ready and no custom props asked for, the ready-made place still gets one: the episode's first treasure on show
  if(fabricator&&!place.fabricate.length&&ep.items[0])place.fabricate=[{prompt:fabricatorPrompt(ep.items[0]),count:1}];
  const spec=planRoom(outline.place,{seed});
  ep.place=place;
  ep.room={text:outline.place,short:'the '+String(spec.title||'place').replace(/^(an?|the) /i,''),seed,sky:SKIES[place.sky].name,size:SIZES[place.size].name};
  onStep(6);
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
  if(ask)quest=await tool({task:'quest',premise:brief,beats:premise.beats.join(' Then: '),name:outline.quest.name,goal:outline.quest.goal,steps,rewards},makeQuest);
  from.quest=quest?'ai':'preset';
  if(!quest)quest=cleanQuest({id:'ep-quest',...presetQuest(ep),gems:3,xp:120});
  ep.quest=quest;
  onStep(7);
  const script=ask?await tool(scriptAsk(ep),r=>cleanScript(r,ep,true)):null;
  from.script=script?'ai':'preset';
  ep.script=script||presetScript(ep);
  return ep;
}

/* ---------- the script and the narrator ---------- */
// The script: an opening, then for each step of the quest what the narrator says when it is done and where it sends the crawler next,
// a line for losing in the pit, and the ending. Directions only ever name places the market has (WHERE below), so the narrator can
// steer a lost crawler without making anything up.
// {v:1, intro, start (where to go first), scenes:[{step, narrate, direct}], lose, outro}
const NARRATE_MAX=320;
const sentence=s=>{s=str(s,NARRATE_MAX);return s&&!/[.!?]["”']?$/.test(s)?s+'.':s};
// where each kind of step happens, in the market's own words
export function whereFor(ep,when){
  if(!when)return '';
  if(when.kind==='talk')return ep.npcs.some(p=>p.id===when.who)?'They are waiting in the caravan yard, by the fire, south through the gate.':'';
  if(when.kind==='visit'&&when.where===PLACE_ID)return 'The way in is the blue tent in the caravan yard.';
  if(when.kind==='fight'||when.kind==='win')return 'The fighting pit is in the plaza, by the well, and Gravel lets you in.';
  return '';
}
// one direction for a quest step: what to do and where
export function stepDirection(ep,step){
  if(!step)return 'The job is done. Collect your reward at the job board by the registry, or on your phone.';
  const where=whereFor(ep,step.when);
  return sentence(step.text)+(where?' '+where:'');
}
// the script without the AI, written from the episode itself
export function presetScript(ep){
  const steps=ep.quest.steps,P=ep.premise,first=ep.npcs[0];
  const won=steps.findIndex(s=>s.when.kind==='win');
  const done={talk:(s,i)=>{const n=ep.npcs.find(p=>p.id===s.when.who);if(!n)return 'You have heard enough.';
      return won>=0&&i>won?n.name+' hears the news, and the whole yard seems to breathe out.':n.name+' tells you what they know. '+sentence(n.knows||P.conflict)},
    visit:()=>'Inside '+ep.room.short+', the air changes. '+sentence(P.setting.replace(/^It happens in /,'You are in '))+' Tracks of '+ep.mob.name+' lead back toward the market.',
    fight:()=>'The crowd hushes as '+ep.fight.name.replace(/^A /,'a ')+' steps into the pit.',
    win:()=>ep.fight.name+' goes down in the sand, and the crowd roars. '+sentence(P.twist)};
  return {v:1,intro:sentence(ep.hook)+(first?' '+first.name+' climbs down from the caravan, looking for someone brave.':''),
    start:stepDirection(ep,steps[0]),
    scenes:steps.map((s,i)=>({step:s.id,narrate:sentence((done[s.when.kind]||(()=>sentence(s.text)))(s,i)),direct:stepDirection(ep,steps[i+1])})),
    lose:'The pit throws you out with sand in your teeth. '+ep.fight.name+' is still waiting, so heal up and try again.',
    outro:'And so ends '+ep.title+'. The caravan will tell this one for years.'};
}
// what the script tool is told, and what it must answer
function scriptAsk(ep){
  const steps=ep.quest.steps.map(s=>'"'+s.id+'": '+s.text+' ('+whereFor(ep,s.when).replace(/\.$/,'')+')').join('; ');
  return {task:'script',premise:premiseText(ep.premise,ep.outline),beats:ep.premise.beats.join(' Then: '),cast:ep.npcs.map(n=>n.name+', '+n.role+(n.knows?' (knows: '+n.knows+')':'')).join('; '),
    villain:ep.fight.name+': '+(ep.mob.description||''),place:ep.room.short+', '+ep.outline.place,steps};
}
// a script from the AI or the save, checked; a missing or bad line is filled from the preset (strict: null when the AI's answer is too thin)
export function cleanScript(s,ep,strict=false){
  const base=presetScript(ep);if(!s||typeof s!=='object')return strict?null:base;
  const by=new Map((Array.isArray(s.scenes)?s.scenes:[]).filter(x=>x&&typeof x==='object').map(x=>[String(x.step),x]));
  const hits=ep.quest.steps.filter(st=>str(by.get(st.id)?.narrate,NARRATE_MAX)).length;
  if(strict&&(hits<Math.min(2,ep.quest.steps.length)||!str(s.intro,NARRATE_MAX)))return null;
  // the directions always come from the market's own map, so the AI's words can colour them but never send anyone somewhere that is not there
  return {v:1,intro:sentence(s.intro)||base.intro,start:base.start,
    scenes:base.scenes.map((b,i)=>{const x=by.get(b.step);return {step:b.step,narrate:sentence(x?.narrate)||b.narrate,direct:b.direct,hint:str(x?.hint,160)}}),
    lose:sentence(s.lose)||base.lose,outro:sentence(s.outro)||base.outro};
}
// What just happened, as the narrator sees it: kind is 'arrive', 'step' (step: the step done), 'enter', 'fight', 'lost', 'done',
// 'stuck' or 'ask' (next: the next step not done yet). Returns the script's own line for it: {line, direct}.
export function scriptedLine(ep,ev){
  const S=ep.script||presetScript(ep),next=ev.next===undefined?null:ev.next;
  const scene=ev.step?S.scenes.find(x=>x.step===ev.step):null;
  const direct=next?stepDirection(ep,next):ev.kind==='done'?'':stepDirection(ep,null);
  switch(ev.kind){
    case 'arrive':return {line:S.intro,direct:S.start};
    case 'step':return {line:scene?.narrate||'',direct:next?direct:''};
    case 'enter':return {line:'You step into '+ep.room.short+'.',direct:next?direct:''};
    case 'fight':return {line:'The crowd hushes. '+ep.fight.name+' is in the pit with you.',direct:''};
    case 'lost':return {line:S.lose,direct:next?direct:''};
    case 'done':return {line:[scene?.narrate,S.outro].filter(Boolean).join(' '),direct:'Collect your reward at the job board by the registry, or on your phone.'};
    default:{const hint=ev.last?S.scenes.find(x=>x.step===ev.last)?.hint:'';return {line:hint||(ev.kind==='stuck'?'The story is waiting for you.':'Here is where the story stands.'),direct}}
  }
}
// The live narrator: the Dungeon AI says the scripted moment in its own words, for what the crawler just did, and keeps the direction.
// Resolves to {line, from:'ai'|'script'}. wait: how long the AI gets before the script's line is used instead (ms).
export async function narrate(ep,ev,{ask=null,player='',recent=[],wait=7000}={}){
  const S=scriptedLine(ep,ev),fallback=[S.line,S.direct].filter(Boolean).join(' ');
  if(!ask||!fallback)return {line:fallback,from:'script'};
  const q={task:'narrate',premise:premiseText(ep.premise,ep.outline),event:EVENT_TEXT[ev.kind]||ev.kind,script:S.line,direct:S.direct||'none, the story carries on',
    player:str(player,300),recent:recent.slice(-3).map(x=>str(x,160)).join(' / ')||'nothing yet'};
  let timer;const late=new Promise(r=>{timer=setTimeout(()=>r(null),wait)});
  const a=await Promise.race([Promise.resolve(ask(q)).catch(()=>null),late]);clearTimeout(timer);
  const line=sentence(a?.line);
  if(!line)return {line:fallback,from:'script'};
  // the direction is the market's, said as the script has it, unless the AI already said the same place
  const d=S.direct&&!placeNamed(line,S.direct)?' '+S.direct:'';
  return {line:str(line+d,NARRATE_MAX+200),from:'ai'};
}
const EVENT_TEXT={arrive:'the caravan has just arrived with this story',step:'the crawler just did a step of the job',enter:'the crawler just walked into the episode\'s place',
  fight:'the crawler just stepped into the pit against the villain',lost:'the crawler just lost in the pit',done:'the crawler just finished the job',
  stuck:'the crawler has wandered a while without moving the story on and may be lost',ask:'the crawler asked the narrator what to do now'};
// does a line already send the crawler to the direction's place? (the yard, the tent, the pit, the board)
const placeNamed=(line,direct)=>{const l=line.toLowerCase();return ['caravan yard','blue tent','fighting pit','job board'].some(k=>direct.toLowerCase().includes(k)&&l.includes(k))};
// what the place tool is told about the Fabricator: custom props only when it can build them now
export const FABRICATOR_ON='The Fabricator is ready: in "fabricate", name 1 to 3 custom props that make this place unforgettable and that the prop list does not have. Describe each like a sculptor, in 8 to 20 words: one object, its overall shape, its parts, and their materials and colors (for example "a tall bronze bell with a cracked rim, hanging from a black iron frame").';
export const FABRICATOR_OFF='The Fabricator is not available, so leave "fabricate" empty.';
// a treasure on show, described for the Fabricator
const fabricatorPrompt=it=>it.weaponData?'a '+it.name.toLowerCase()+' resting on a stone pedestal':it.equipSlot==='chest'||it.armorData?'a '+it.name.toLowerCase()+' on a wooden armor stand':
  it.equipSlot?'a '+it.name.toLowerCase()+' on a small velvet cushion on a stone pedestal':'a glowing glass bottle of '+it.name.toLowerCase()+' on a stone pedestal';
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
  const premise=cleanPremise(ep.premise)||presetPremise(pickTheme(String(ep.prompt||'')),String(ep.prompt||''));
  const out={v:1,prompt:str(ep.prompt,MAX_PROMPT),seed:ep.seed>>>0,title:outline.title,hook:outline.hook,premise,outline,from:ep.from||{},npcs,items,mob,fight,
    room:{text:outline.place,short:str(ep.room?.short,60)||'the place',seed:ep.seed>>>0}};
  out.place=cleanPlace(ep.place)||presetPlace(outline.place,out.seed);
  out.room.sky=SKIES[out.place.sky].name;out.room.size=SIZES[out.place.size].name;
  useEpisode(episodeLibrary(out));
  out.quest=cleanQuest({...ep.quest,id:'ep-quest'});
  if(!out.quest)return null;
  out.script=cleanScript(ep.script,out);
  return out;
}
