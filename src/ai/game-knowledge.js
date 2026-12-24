/* ---------- What the System AI knows ----------
   The lobby's System AI (src/system-ai.js) answers questions about the game from short topic chunks built here, at load time,
   from the game's real registries: the ACTIONS table (controls), the Update Log, the floor, boss, mob-archive and item
   descriptors. Only what a player can already read in the game goes in. Strange doors (a count, nothing else), glitches,
   scares, secrets and easter eggs are never described (docs/strange-doors.md, "No hints"); the sealed-archives chunk says so.

   Pure data and string work: no THREE, no DOM, so tools/system_ai_check.mjs imports it in Node.

     KNOWLEDGE                          [{id,title,text,words,tw}] words/tw: stemmed words of the text and of the title
     findFacts(question,{maxChars=2400})  the best few chunks for a question, best first, under the character budget
     archiveAnswer(facts)               the first sentence or two of the best chunk, for when no AI answers */
import {ACTIONS,controlLabel} from '../input.js';
import {NEWS} from '../news.js';
import {FLOOR_LABELS,floorKindAt} from '../floors/index.js';
import {ROTATING_DEFS} from '../bosses/index.js';
import {allItems,WEAPON_DEFS} from '../items/index.js';
import {INGREDIENTS} from '../items/ingredients.js';
import {RESEARCH_MOBS,RESEARCH_CATEGORIES,RESEARCH_UNLOCKS} from '../mob-research.js';
import {DOOR_KINDS} from '../door-rooms/index.js';

const clean=t=>String(t??'').replace(/\s+/g,' ').trim();
const list=a=>a.length<2?a.join(''):a.length===2?a.join(' and '):a.slice(0,-1).join(', ')+' and '+a.at(-1);
const chunk=(id,title,text,extra='')=>({id,title,text:clean(text),extra});

// ---- controls: one chunk per thing a player does, with the key for each way of playing -----------------------------------
// [action id, what it is called, what it does]. The labels come from ACTIONS, so a rebound key shows here too.
const CONTROLS=[
  ['walkForward','Move','Walk with W A S D or the arrow keys, or the left stick on a controller. On a touch screen use the left thumb.'],
  ['look','Look around','Move the mouse or use the left and right arrow keys. On a controller use the right stick; on touch, drag.'],
  ['sprint','Sprint','Hold the sprint control to run faster. It uses stamina, so it runs out if you hold it too long.'],
  ['crouch','Crouch','Hold crouch to fit under low openings.'],
  ['jump','Jump','Press jump. Hold it to keep hopping; a running jump goes farther.'],
  ['attack','Attack','Swing the weapon in your hand. Hold it to keep swinging. With no weapon, near a friend or a strange door, the same click talks or opens.'],
  ['flash','Flash bomb','Throws a flash bomb that stuns nearby creatures.'],
  ['use','Use, talk and open','Press it near a friendly face to talk, or facing a strange door to open it, if you dare. In the talk panel press T to type, or speak up close with your microphone on.'],
  ['weaponCycle','Switch weapon','Cycles through the weapons you carry.'],
  ['drink','Drink a potion','Drinks the potion you have chosen on your belt.'],
  ['throw','Throw a potion','Throws the chosen potion, which splashes where it lands.'],
  ['beltSlot','Choose a potion','Pick a belt slot to choose a potion; the keys 1 to 6 pick slots one to six.'],
  ['inventory','Inventory','Opens your bag.'],
  ['map','Map','Opens the full map of the floor you are on.'],
  ['camera','Camera view','Switches between camera views.'],
  ['phone','P.H.O.N.E.','Opens or closes the P.H.O.N.E., your phone with the Mob Archive, Door Archive, camera and recorder, settings, update log, chat and calls.'],
  ['chat','Chat','Opens the text chat when you play with friends.'],
  ['voice','Voice chat','Talks to the friends in your game, and to characters standing close, with your microphone.'],
  ['emote','Dance','Makes your character dance.'],
  ['pause','Pause','Pauses and opens the pause menu and settings.'],
  ['fullscreen','Fullscreen','Switches fullscreen on and off.'],
  ['mute','Mute','Mutes or unmutes the sound.'],
  ['brightUp','Brightness','Brightens the picture. The key to its left makes it darker.'],
  ['doorParty','Invite to a door','Sends an invite to the other players on your floor to join you at a strange door.'],
  ['pickaxe','Pickaxe','Swings the pickaxe when you are holding it.'],
  ['ride','Ride','Gets on or off something you can ride, like the hoverbike on a surface.'],
];
function controlChunks(){
  const out=[];
  for(const [id,title,what] of CONTROLS){
    if(!ACTIONS[id])continue;
    const k=controlLabel(id,'keyboard'),c=controlLabel(id,'controller'),t=controlLabel(id,'touch');
    const ways=[k&&`keyboard: ${k.trim()}`,c&&`controller: ${c}`,t&&`touch: ${t}`].filter(Boolean);
    out.push(chunk('control.'+id,title,`${title}: ${what} Controls: ${ways.join('; ')}.`,'control key button press how'));
  }
  return out;
}

// ---- the Update Log ---------------------------------------------------------------------------------------------------------
const newsChunks=()=>NEWS.slice(0,25).map((n,i)=>chunk('news.'+i,'Update Log: '+n.title,`Update Log, ${n.date}: ${n.title}. ${n.body}`.slice(0,360),'update new news change latest recent patch'));

// ---- floors -----------------------------------------------------------------------------------------------------------------
function floorChunks(){
  const where={};
  for(let d=1;d<=60;d++)(where[floorKindAt(d)]??=[]).push(d);
  const out=[];
  for(const [kind,label] of Object.entries(FLOOR_LABELS)){
    const f=where[kind];
    if(!f)continue;
    out.push(chunk('floor.'+kind,label,`${label} is a kind of floor in the maze. In the first sixty floors it is floor ${list(f.map(String))}.`,'floor level depth'));
  }
  const arena=where.arena||[];
  out.push(chunk('floor.arena','Boss floors',`Every fifth floor is a boss arena: floors ${list(arena.slice(0,4).map(String))} and on. A boss guards the way down, and the ten bosses come round again after floor 50, tougher each time.`,'boss arena fifth floor'));
  return out;
}

// ---- bosses -----------------------------------------------------------------------------------------------------------------
const bossChunks=()=>ROTATING_DEFS.map((b,i)=>chunk('boss.'+b.id,b.name,
  `${b.name}, ${b.title}, guards floor ${5*(i+1)} in the arena called ${b.arena}. ${b.hint}.`+(b.gems?` Beating it pays ${b.gems} gems.`:''),'boss fight arena floor'));

// ---- creatures (the Mob Archive's own list) ---------------------------------------------------------------------------------
function mobChunks(){
  const out=RESEARCH_MOBS.map(m=>chunk('mob.'+m.id,m.name,
    `${m.name} is a creature recorded in the Mob Archive on the P.H.O.N.E.`+(m.soundLabel?` Its sound in the archive is called ${m.soundLabel.toLowerCase()}.`:'')+(m.boss?' Finishing its research opens a boss trial.':''),'creature monster mob enemy'));
  out.push(chunk('mobs.research','Mob Archive and research',
    `The Mob Archive on the P.H.O.N.E. tracks research on each creature: ${list(RESEARCH_CATEGORIES.map(c=>c.label.toLowerCase()))}.`,'creature monster mob enemy research archive phone'));
  out.push(chunk('mobs.unlocks','Research rewards',
    'As research on a creature grows: '+RESEARCH_UNLOCKS.map(u=>`at ${u.at} percent, ${u.label.toLowerCase()} (${u.detail.replace(/\.$/,'')})`).join('; ')+'.','creature monster mob research reward unlock percent archive'));
  return out;
}

// ---- items ------------------------------------------------------------------------------------------------------------------
function itemChunks(){
  const all=allItems(),potions=all.filter(i=>i.kind==='potion');
  const nameOf=new Map(potions.map(p=>[p.id,p.name])),ing=new Map(INGREDIENTS.map(i=>[i.id,i.name]));
  const out=potions.map(p=>{
    const recipe=(p.recipe||[]).map(r=>typeof r==='number'?nameOf.get(r)||'a potion':ing.get(r)||r);
    return chunk('potion.'+p.id,p.name,
      `${p.name} is a ${p.tier>=3?'strong':p.tier===2?'second tier':'first tier'} potion brewed by the Brewer from ${list(recipe)}. When you drink it: ${p.you} Thrown at a creature: ${p.mon}`,'potion brew drink throw');
  });
  out.push(chunk('potions.basics','Potions and brewing',
    `The Brewer in each floor's sanctuary turns ingredients into potions. The ingredients are ${list(INGREDIENTS.map(i=>i.name))}. Drink a potion with the drink control or throw it at creatures.`,'potion brew ingredient brewer drink'));
  for(const w of Object.values(WEAPON_DEFS))out.push(chunk('weapon.'+w.id,w.name,
    `${w.name} is a ${w.style==='shot'?'ranged':w.style} weapon from the Blacksmith for ${w.cost} gems. ${w.blurb} It grows through upgrade paths: ${list((w.paths||[]).map(p=>p.name))}.`,'weapon blacksmith smith sword buy'));
  return out;
}

// ---- the lobby, the basics and the settings ---------------------------------------------------------------------------------
const doorCount=Object.values(DOOR_KINDS).filter(d=>!d.lobbyOnly).length;
const BASICS=[
  chunk('basics.game','What Door Simulator is',
    'Door Simulator is a first-person co-op dungeon game. You start in a lobby, ride the Descent Lift down into a maze of stone floors, and go as deep as you can with friends or alone.','game about play what goal'),
  chunk('basics.descend','How to go down a floor',
    'Collect the 3 blue shards on a floor to break the seal on the way down, then find the way to the next floor. Listen for the chime: it gets louder as you get close. The map key shows what you have found.','descend stairs next floor progress shard seal exit'),
  chunk('basics.hearts','Hearts, stamina, gems and shards',
    'Hearts are your health. Stamina runs down when you sprint. Gems are the money you find and earn; the Keeper, the Brewer and the Blacksmith take them. Blue shards open the seal on each floor, and you need 3.','heart health stamina gem money shard currency level'),
  chunk('basics.sanctuary','Sanctuaries and the Keeper',
    'Every floor hides a sanctuary where nothing can follow you. Its Keeper trades gems for lasting upgrades, the Brewer turns what you find into potions, and the Blacksmith forges weapons.','sanctuary keeper brewer blacksmith smith shop upgrade safe'),
  chunk('basics.lift','The Descent Lift',
    'The red-carpet hall of the lobby ends at the Descent Lift. Stand in it and use the lift controls to pick a floor, or choose the deepest floor you have reached. Friends in the lobby can ride together.','lift elevator descend start run floor deepest'),
  chunk('basics.stations','Lobby computers',
    'The lobby has computers you walk up to and use: Settings, the Field Guide (controls, records, achievements, credits), the Update Log, this System AI, and the 3D Fabricator. Walk away from one to close it. The trophy case in the west hall shows the bosses you have beaten.','lobby computer terminal station settings guide'),
  chunk('basics.westhall','The west hall and the orrery',
    'The lobby\'s west hall, beside the bunk room, leads to the workshop (the 3D Fabricator and the Room Builder door), the trophies and the Creature Pen, where creatures you have discovered roam. A map hangs beside it. The orrery stands in the corner by the Door Archive: a panel shows its date, and a button switches between the Kepler-47 and Agravosk star systems.','west hall map date hallway workshop trophies trophy case creature pen orrery room builder agravosk kepler planets where'),
  chunk('basics.fabricator','The 3D Fabricator',
    'The 3D Fabricator, in the workshop off the lobby\'s west hall, makes a decorative prop from a few words. Type what you want, choose a method (automatic, text only, or reference images), generate it, preview it in the marked bay and place it. It uses an AI model, either on your computer or the AI helper.','fabricator fabricate fabrication print prop 3d generate printer make'),
  chunk('basics.phone','The P.H.O.N.E.',
    'The P.H.O.N.E. is your phone. Press its key to open it. It holds the Mob Archive, the Door Archive, a camera and recorder, settings, the Update Log, chat and calls.','phone archive camera recorder'),
  chunk('basics.doors','Strange doors',
    `Strange doors are rare doors hidden in the maze; there are ${doorCount} kinds. Face one and press the use key to open it, if you dare. The Door Archive on the P.H.O.N.E. records the ones you find. What is behind them, and how glitches, scares, secrets and easter eggs work, the archives keep sealed.`,'strange door doors archive secret glitch scare easter egg inside behind room hidden what is in'),
  chunk('basics.multiplayer','Playing with friends',
    'Up to a whole party can share the lobby and the maze. One player hosts; in Settings, copy the invite link and send it to friends, and they join by opening it. Use chat, voice chat and the party line on screen to stay together. The host runs the creatures and the floor.','multiplayer friends co-op coop join host invite party play together online'),
  chunk('basics.settings','Settings',
    'Settings (the lobby computer, or the pause menu) has sign-in to keep your progress on any device, save files, sound and music volumes including the NPC voices slider, graphics options, and the AI options: Run AI on this computer, Live NPC voices, and the AI helper address.','settings options audio graphics volume save account sign'),
  chunk('basics.localai','Run AI on this computer',
    'Run AI on this computer is a setting that is off until you turn it on. It runs small AI models in your browser for the market merchants, riddles, the Fabricator and this System AI. It needs WebGPU, and the first use downloads about 1.3 gigabytes.','ai local run computer model download webgpu'),
  chunk('basics.voices','Live NPC voices',
    'Live NPC voices makes characters speak lines the game makes up as you play. It uses a voice on your computer when Run AI on this computer is on, or otherwise a voice server. It is off by default. The System AI has its own Speak answers box.','voice voices speak live npc kokoro audio sound'),
  chunk('basics.achievements','Achievements and the Field Guide',
    'The Field Guide computer lists the controls and your records, and its Credits button shows the tools, models and data the game is built on. Achievements show on the title screen once you earn them.','achievement trophy record guide'),
  chunk('basics.systemai','The System AI',
    'I am the System AI, the computer in the lobby that answers questions about Door Simulator out loud. I read from the game\'s own archives: controls, floors, bosses, creatures, potions, weapons and the Update Log. Turn Speak answers off if you want only text.','system ai assistant help question ask you'),
];

// ---- build ------------------------------------------------------------------------------------------------------------------
const STOP=new Set(('a an and are as at be but by can could did do does for from get give go has have how i if in is it its me my of on or our '+
  'please should so tell that the their them then there these they this to us was we what when where which who why will with would you your '+
  'about any game know like need want').split(' '));
// lowercase, split on anything that is not a letter or digit, drop stopwords, strip simple plurals and endings
export function stem(w){
  if(w.length>4&&w.endsWith('ies'))return w.slice(0,-3)+'y';
  if(w.length>4&&w.endsWith('sses'))return w.slice(0,-2);
  if(w.length>5&&w.endsWith('ing'))return w.slice(0,-3);
  if(w.length>4&&w.endsWith('es')&&/(ch|sh|x|z)es$/.test(w))return w.slice(0,-2);
  if(w.length>3&&w.endsWith('s')&&!w.endsWith('ss')&&!w.endsWith('us'))return w.slice(0,-1);
  return w;
}
export function tokens(text){
  const out=[];
  for(const raw of String(text??'').toLowerCase().replace(/['’]s\b/g,'').split(/[^a-z0-9]+/)){
    if(!raw||STOP.has(raw))continue;
    out.push(stem(raw));
  }
  return out;
}

function build(){
  const raw=[...BASICS,...controlChunks(),...floorChunks(),...bossChunks(),...mobChunks(),...itemChunks(),...newsChunks()];
  return raw.map(c=>{
    const tw=[...new Set(tokens(c.title))];
    return {id:c.id,title:c.title,text:c.text,words:[...new Set(tokens(c.text+' '+c.extra))],tw};
  });
}
export const KNOWLEDGE=build();

// how many chunks mention each word: a word in nearly every chunk counts for little
const DF=new Map();
for(const c of KNOWLEDGE)for(const w of new Set([...c.words,...c.tw]))DF.set(w,(DF.get(w)||0)+1);
const idf=w=>Math.log(1+KNOWLEDGE.length/(1+(DF.get(w)||0)));

export function scoreChunk(c,qWords){
  let s=0;
  const text=new Set(c.words),title=new Set(c.tw);
  for(const w of qWords){
    const k=idf(w);
    if(title.has(w))s+=3*k;
    else if(text.has(w))s+=k;
  }
  // a question that names the whole title (a potion or boss name) wins
  if(c.tw.length&&c.tw.every(w=>qWords.includes(w)))s+=4;
  return c.id.startsWith('news.')?s*0.6:s;   // the Update Log answers "what is new", not the questions its posts only mention
}

// the best few chunks for a question: [{id,title,text,score}], best first, titles and texts together under maxChars
export function findFacts(question,{maxChars=2400,max=4}={}){
  const qWords=[...new Set(tokens(question))];
  if(!qWords.length)return [];
  const scored=KNOWLEDGE.map(c=>({c,s:scoreChunk(c,qWords)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);
  if(!scored.length)return [];
  const best=scored[0].s,out=[];
  let used=0;
  for(const {c,s} of scored){
    if(out.length>=max||s<best*0.45)break;
    const size=c.title.length+c.text.length+4;
    if(out.length&&used+size>maxChars)continue;
    out.push({id:c.id,title:c.title,text:c.text.slice(0,Math.max(120,maxChars-used)),score:Math.round(s*100)/100});
    used+=size;
  }
  return out;
}

// what the System AI reads out when no AI answers: the first sentence or two of the best chunk ('' when there is none)
export function archiveAnswer(facts){
  const f=facts&&facts[0];
  if(!f)return '';
  const sentences=f.text.match(/[^.!?]+[.!?]+(\s|$)/g)||[f.text];
  let out='';
  for(const s of sentences){
    if(out&&(out+s).length>230)break;
    out+=s;
    if(out.length>=90)break;
  }
  return clean(out);
}
