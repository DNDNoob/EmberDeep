// The desert market's tabletop rules, brought over from Andrew's DnD app (crawler sheets, loot boxes, talking merchants with a
// persuasion check and a memory, a job board, and turn-based bouts). Pure data and functions: no THREE, no DOM, no game state,
// so tools/bazaar_rules_test.mjs can run them in node. src/bazaar.js is the scene that shows them.
// Every function that rolls takes rng (a ()=>0..1 function, e.g. mulberry32 from src/lib/rng.js) so a test can fix the dice.

import {DEFAULT_LANGUAGE,replyLanguage,understands,isGesture,isReal,languageName} from './market-languages.js';
import {cleanMemory} from './conversation.js';
import {bump,bumpIn,bumpSource,addMoment,d20Rolled,hpLost} from './market-stats.js';
import {SKILL_XP_PER_SUCCESS,skillXpToSpend,poolAfterLevels,earnSkillXp,haggleSkillBonus,healSkillBonus,skillRank,weaponTypeOf,weaponRank,weaponHit} from './market-skills.js';
import {upgraded,upgradeKind} from './market-forge.js';
import {ITEMS,itemOf,itemBonus,itemScore,allItems,SPELLS,spellOf,ABILITIES,abilityOf,rollDice,diceText,mobOf,PIT_FIGHTS,fightOf,allFights,lootMob,lootingLevel,smashChance} from './market-library.js';
export const STATS=['STR','DEX','CON','INT','CHA'];
export const STAT_NAMES={STR:'Strength',DEX:'Dexterity',CON:'Constitution',INT:'Intelligence',CHA:'Charisma'};

export const RACES=[
  {id:'human',name:'Human',bonus:{STR:1,CHA:1}},
  {id:'dwarf',name:'Dwarf',bonus:{CON:2}},
  {id:'elf',name:'Elf',bonus:{DEX:2}},
  {id:'halfling',name:'Halfling',bonus:{DEX:1,CHA:1}},
  {id:'halforc',name:'Half-Orc',bonus:{STR:2}},
  {id:'gnome',name:'Gnome',bonus:{INT:2}},
  {id:'lizard',name:'Lizardfolk',bonus:{CON:1,STR:1}},
];

// hp: hit points at level 1 before Constitution. atk: the stat a plain attack uses. special: once per bout.
export const JOBS=[
  {id:'brawler',name:'Brawler',hp:12,atk:'STR',die:8,special:{id:'haymaker',name:'Haymaker',desc:'Swing hard: -2 to hit, +4 damage'}},
  {id:'rogue',name:'Rogue',hp:9,atk:'DEX',die:6,special:{id:'sneak',name:'Sneak Strike',desc:'Roll twice to hit, keep the better, +1d6 damage'}},
  {id:'mage',name:'Mage',hp:7,atk:'INT',die:6,special:{id:'firebolt',name:'Firebolt',desc:'A bolt of flame: 2d6 damage on a hit'}},
  {id:'bard',name:'Bard',hp:8,atk:'CHA',die:6,special:{id:'mockery',name:'Cutting Words',desc:'1d6 damage and the foe rolls twice, keeping the worse, next swing'}},
  {id:'ranger',name:'Ranger',hp:10,atk:'DEX',die:8,special:{id:'aimed',name:'Aimed Shot',desc:'+3 to hit, 1d10 damage'}},
  {id:'cleric',name:'Cleric',hp:9,atk:'STR',die:6,special:{id:'mend',name:'Mend',desc:'Heal 1d8 + Constitution'}},
];
export const raceOf=id=>RACES.find(r=>r.id===id)||RACES[0];
export const jobOf=id=>JOBS.find(j=>j.id===id)||JOBS[0];

export const roll=(rng,sides)=>1+Math.floor(rng()*sides);
export const rollN=(rng,n,sides)=>{let s=0;for(let i=0;i<n;i++)s+=roll(rng,sides);return s};
export const mod=score=>Math.floor((score-10)/2);
export const fmtMod=m=>(m>=0?'+':'')+m;
// 4d6, drop the lowest
export function rollStat(rng){const d=[0,0,0,0].map(()=>roll(rng,6)).sort((a,b)=>a-b);return d[1]+d[2]+d[3]}
export const rollStats=rng=>Object.fromEntries(STATS.map(s=>[s,rollStat(rng)]));

const FIRST=['Ash','Bram','Cass','Dorr','Esk','Fen','Gilla','Hob','Ivo','Juno','Kett','Lark','Mott','Nim','Orra','Pell','Quill','Rook','Sable','Tamsin','Vex','Wren'];
export const randomName=rng=>FIRST[Math.floor(rng()*FIRST.length)]+' '+['the Lost','of the Stairs','Dustfoot','Lampwick','Two-Doors','the Lucky','Sandborn'][Math.floor(rng()*7)];

// levels: XP needed to reach level n+1 is LEVEL_XP[n]
export const LEVEL_XP=[0,100,300,600,1000,1500,2100,2800,3600,4500];
export const MAX_LEVEL=LEVEL_XP.length;

/* Ability points, as in the DnD app's character creator: 10 points to spread over the five stats, at most 5 in one. A stat's
   score is 10 + 2 per point, so its modifier equals its points. A stat with 0 points rolls with disadvantage. Crawlers from before
   points (rolled stats, opt.base) have no `points` and never roll with disadvantage. */
export const POINTS_TOTAL=2*STATS.length,POINTS_MAX=5;
export const scoreFromPoints=p=>10+2*p;
export const pointsSpent=points=>STATS.reduce((a,s)=>a+(points?.[s]|0),0);
export const pointsLeft=points=>POINTS_TOTAL-pointsSpent(points);
export const validPoints=points=>!!points&&typeof points==='object'&&STATS.every(s=>Number.isInteger(points[s])&&points[s]>=0&&points[s]<=POINTS_MAX)&&pointsSpent(points)<=POINTS_TOTAL;
export const baseFromPoints=points=>Object.fromEntries(STATS.map(s=>[s,scoreFromPoints(points[s]|0)]));
// move one point into (dir 1) or out of (dir -1) a stat on an unsigned crawler; false when it can't
export function shiftPoint(c,s,dir){
  if(c.made||!c.points||!STATS.includes(s))return false;
  const v=(c.points[s]|0)+dir;
  if(v<0||v>POINTS_MAX||(dir>0&&pointsLeft(c.points)<=0))return false;
  c.points[s]=v;c.base=baseFromPoints(c.points);return true;
}
// a crawler made with points rolls with disadvantage on a stat it put nothing into (its score is 10 or less)
export const disadvantage=(c,s)=>!!c?.points&&stat(c,s)<=10;
// a d20 for a check or attack with a stat: two dice, the lower one, with disadvantage
// worn items that raise a stat ({id,name}), so a roll with that stat counts as boosted by them (the app's boostedRolls)
// a worn item or a known spell as this crawler has it: the library entry with its upgrades (src/market-forge.js) applied
export const gearOf=(c,id)=>upgraded(c,'item:'+id,itemOf(id));
export const spellFor=(c,id)=>upgraded(c,'spell:'+id,spellOf(id));
export const boostedBy=(c,s)=>Object.values(c?.gear||{}).map(id=>gearOf(c,id)).filter(it=>it&&(itemBonus(it)[s]|0)>0).map(it=>({id:it.id,name:it.name}));
// every d20 the crawler rolls is counted in their stats (src/market-stats.js)
export const d20=(rng,c,s)=>{const a=roll(rng,20),worse=disadvantage(c,s),d=worse?Math.min(a,roll(rng,20)):a;d20Rolled(c,{d,stat:s,worse,boosted:boostedBy(c,s)});return d};
export function newCrawler(rng,opt={}){
  const points=opt.base?null:{...Object.fromEntries(STATS.map(s=>[s,2])),...(opt.points||{})};
  return {v:1,name:opt.name||randomName(rng),race:opt.race||RACES[Math.floor(rng()*RACES.length)].id,job:opt.job||JOBS[Math.floor(rng()*JOBS.length)].id,
    base:opt.base||baseFromPoints(points),...(points?{points}:{}),level:1,xp:0,gear:{},pack:[],quests:{},npc:{},spells:{},bouts:{won:0,lost:0},stats:{},skillXP:{},skillXPToSpend:0,made:false};
}
// the score with the race bonus and gear added
export function stat(c,s){
  let v=(c.base?.[s]||10)+(raceOf(c.race).bonus[s]||0);
  for(const id of Object.values(c.gear||{}))v+=itemBonus(gearOf(c,id))[s]||0;
  return v;
}
export const statMod=(c,s)=>mod(stat(c,s));
export function maxHp(c){
  const job=jobOf(c.job),con=statMod(c,'CON');
  return Math.max(1,job.hp+con+(c.level-1)*Math.max(1,Math.ceil(job.hp/2)+con));
}
export function armorClass(c){
  let ac=10+statMod(c,'DEX');
  for(const id of Object.values(c.gear||{}))ac+=itemBonus(gearOf(c,id)).AC||0;
  return ac;
}
// adds XP and returns how many levels were gained; each level gained gives skill XP to spend (src/market-skills.js)
export function gainXp(c,n){
  const pool=skillXpToSpend(c);
  c.xp=(c.xp|0)+n;let up=0;
  while(c.level<MAX_LEVEL&&c.xp>=LEVEL_XP[c.level]){c.level++;up++;addMoment(c,'Reached level '+c.level)}
  if(up)c.skillXPToSpend=poolAfterLevels(pool,up);
  return up;
}

/* ---------- the character creator's story questions, from the DnD app (src/lib/characterCreation.ts) ---------- */
// Each has preset answers; a crawler can always write their own instead.
export const BACKSTORY_QUESTIONS=[
  {key:'profession',label:'Profession',question:'What did you do for a living?',presets:['Bug exterminator','Used car salesman','Middle school gym teacher','Night shift security guard',
    'Line cook','Dental hygienist','Plumber','Barista','Insurance adjuster','Wedding DJ','Mall Santa','Pizza delivery driver','Librarian','Roofer','Veterinary tech']},
  {key:'accomplishment',label:'Accomplishment',question:'What is one thing you accomplished?',presets:['Won 3rd place in the state high school 400m','Employee of the month, twice',
    'Finished a half marathon','Won a county fair chili cook-off','Got a black belt in karate at age 12','Ate a 72 oz steak in under an hour','Spelling bee regional runner-up',
    'Bowled a 250 game','Paid off my car loan early','Ran a successful lemonade stand for three summers']},
  {key:'hobby',label:'Hobby',question:'What did you do for fun?',presets:['Bass fishing','Playing Dungeons & Dragons','Bird watching','Home brewing','Karaoke','Rock climbing at the gym',
    'Woodworking','Speedrunning video games','Gardening','Paintball','Knitting','Geocaching','Bowling league','Baking sourdough']},
  {key:'whenWorldEnded',label:'When the world ended',question:'Where were you when the world ended?',presets:['In the shower','At a kid\'s birthday party','Mid-shift at the drive-thru',
    'Stuck in traffic','Asleep on the couch','In line at the DMV','On a first date','Walking the dog','In the middle of a job interview','Mowing the lawn']},
  {key:'mostImportant',label:'Most important to you',question:'Who or what is the most important person, thing or animal in the world to you?',presets:['My little sister','My dog','My cat',
    'My grandmother','My best friend since kindergarten','My kid','My vintage pickup truck','My dad\'s old pocket watch','My band']},
];
// turn one answer to the next or previous preset; a written answer starts from the first preset
export function cycleStory(c,key,dir){
  const q=BACKSTORY_QUESTIONS.find(x=>x.key===key);if(!q)return '';
  c.backstory??={};const i=q.presets.indexOf(c.backstory[key]);
  c.backstory[key]=q.presets[i<0?(dir>0?0:q.presets.length-1):(i+dir+q.presets.length)%q.presets.length];return c.backstory[key];
}
export function writeStory(c,key,text){
  const t=String(text??'').replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
  if(!t||!BACKSTORY_QUESTIONS.some(x=>x.key===key))return false;c.backstory??={};c.backstory[key]=t;return true;
}

/* ---------- loot boxes (Dirt, Copper, Silver, Gold) ---------- */
export const BOXES=[
  {id:'dirt',name:'Dirt Box',cost:1,floor:1,color:'#8b4513',items:1,rare:0.04,epic:0},
  {id:'copper',name:'Copper Box',cost:3,floor:2,color:'#b87333',items:1,rare:0.22,epic:0.03},
  {id:'silver',name:'Silver Box',cost:6,floor:5,color:'#c0c0c0',items:2,rare:0.4,epic:0.1},
  {id:'gold',name:'Gold Box',cost:12,floor:10,color:'#ffd700',items:2,rare:0.55,epic:0.3},
];
export const boxOf=id=>BOXES.find(b=>b.id===id)||null;
// What a box costs: the haggled coins come off, then the crawler's standing (factor), and it never goes under the box's floor,
// so no box pays for itself when what is in it is sold. plain: the price before standing, to say which way standing moved it.
export function boxPrice(bx,discount=0,factor=1){
  const at=f=>Math.max(bx.floor,Math.round(Math.max(1,bx.cost-discount)*f));
  return {cost:at(factor),plain:at(1)};
}
// How long (ms) until something done at `last` can be done again, 0 when it can. A stamp within `every` either side of now counts,
// so turning the clock back a little frees nothing, and one far off (a clock that was badly wrong) locks nothing for good.
export const waitLeft=(last,now,every)=>Number.isFinite(last)&&Math.abs(now-last)<every?every-Math.max(0,now-last):0;
// The items themselves are in the library (src/market-library.js), in the DnD app's shape: equipSlot, statModifiers, armorData,
// weaponData, and abilities such as a potion's Quaff. lootTier says which boxes they come from.
export {ITEMS,itemOf,itemBonus,itemScore,SPELLS,spellOf,ABILITIES,abilityOf,PIT_FIGHTS,fightOf,allFights,mobOf};
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];
export function rollLoot(rng,boxId){
  const box=boxOf(boxId);if(!box)return [];
  const out=[];
  for(let i=0;i<box.items;i++){
    const r=rng(),tier=r<box.epic?'epic':r<box.epic+box.rare?'rare':'common';
    out.push(pick(rng,allItems().filter(it=>it.lootTier===tier)).id);
  }
  return out;
}
// put an opened item where it belongs: gems are paid out, gear is worn when it beats what is in that slot, the rest goes in the pack.
// Returns {gems, worn:true|false}
export function stowItem(c,id){
  const it=itemOf(id);if(!it)return {gems:0,worn:false};
  if(it.gems)return {gems:it.gems,worn:false};
  cleanGear(c);
  const old=it.equipSlot?c.gear[it.equipSlot]:null;
  if(it.equipSlot&&itemScore(it)>itemScore(itemOf(old))){if(old)c.pack.push(old);c.gear[it.equipSlot]=id;bump(c,'gearSwaps');return {gems:0,worn:true}}
  c.pack.push(id);return {gems:0,worn:false};
}
// Beast loot is paid only for a won bout, and the pit's beasts hand out at most this many gems a visit, gems from a surplus item
// among them. left: how many of those are still to be had. Returns null when nothing is to be paid out, else
// {gems, items (ids that went to the crawler), dry (gems were held back)}; paid once a bout.
export const BEAST_GEMS_A_VISIT=8;
export function takeLoot(c,B,left){
  const L=B?.loot;if(!L||B.lootTaken||B.over!=='won')return null;
  B.lootTaken=true;
  let gems=Math.max(0,Math.min(L.gems,left)),dry=L.gems>gems;const items=[];
  for(const id of L.items){
    const r=stowItem(c,id),got=Math.max(0,Math.min(r.gems,left-gems));gems+=got;
    if(got<r.gems)dry=true;
    if(!r.gems||got)items.push(id);
  }
  return {gems,items,dry};
}
// A new page in the registry: nothing of the old crawler's is left (every key goes, so a new one cannot be forgotten), except the
// things keep(id) says are not the page's to tear out, with their upgrades. c is changed in place.
export function startOver(c,rng,keep=()=>false){
  const kept=[...Object.values(c.gear||{}),...(c.pack||[])].filter(keep),up=c.upgrades||{};
  for(const k of Object.keys(c))delete c[k];
  Object.assign(c,newCrawler(rng));
  for(const id of kept){c.pack.push(id);const u=up['item:'+id];if(u)(c.upgrades??={})['item:'+id]=u}
  return c;
}
// gear saved before the app's slots: each worn item moves to its library slot; a second one for a slot goes to the pack
export function cleanGear(c){
  c.gear??={};c.pack??=[];
  if(Object.entries(c.gear).every(([slot,id])=>itemOf(id)?.equipSlot===slot))return c.gear;
  const worn=Object.values(c.gear),gear={};
  // (a thing no library knows just now, such as an ended story's, is kept in the pack)
  for(const id of worn){const it=itemOf(id);if(it?.equipSlot&&!gear[it.equipSlot])gear[it.equipSlot]=id;else c.pack.push(id)}
  c.gear=gear;return gear;
}
// wear an item from the pack (what was in its slot goes back to the pack), or take one off
export function wearItem(c,id){
  cleanGear(c);const i=c.pack.indexOf(id),it=itemOf(id);
  if(i<0||!it?.equipSlot||gearOf(c,c.gear[it.equipSlot])?.locked)return false;
  c.pack.splice(i,1);const old=c.gear[it.equipSlot];if(old)c.pack.push(old);c.gear[it.equipSlot]=id;bump(c,'gearSwaps');return true;
}
// a cursed upgrade can stop it: 'locked' items stay on, and 'destroyOnUnequip' ones are lost when taken off
export function takeOff(c,slot){
  cleanGear(c);const id=c.gear[slot];if(!id)return false;const it=gearOf(c,id);
  if(it?.locked)return false;
  delete c.gear[slot];
  if(it?.destroyOnUnequip){if(c.upgrades)delete c.upgrades['item:'+id];return 'destroyed'}
  c.pack.push(id);return true;
}
// the worn weapon, if any
export const weaponOf=c=>{const id=c?.gear?.weapon,it=id&&gearOf(c,id);return it?.weaponData?it:null};

/* ---------- the merchants: a personality, a secret, a persuasion DC, and a memory of how you treated them ---------- */
// feeling runs from -5 (won't deal with you) to +5 (an old friend). It is saved per crawler.
export const MERCHANTS={
  ossi:{name:'Ossi Dunewalk',trade:'spices and rumors',dc:14,personality:'cheerful, nosy, and terrible at keeping quiet',
    hello:['Ah, a new face! New faces mean new gossip. Sit, sit.','Back again? The cinnamon missed you.','You again! Good. I was getting bored of honest customers.'],
    chat:['The pit fighter, Gravel? Soft as a date inside. Do not tell him I said so.',
      'Teb at the lamp stall has lost his best lamp again. Again!',
      'This market moves every night, you know. Nobody remembers setting up. Nobody minds.',
      'The sand here gets into everything. Boots, teeth, dreams.'],
    secret:'Between us? I came through a door too, years ago. I liked the smell, so I stayed. The door is still behind my stall.',
    deflect:['Secrets cost more than spices, friend.','Hmm? Oh, no, nothing. Lovely weather.','Ask me again when we are better friends.'],
    win:['Fine, fine! You drive a hard bargain. A coin off your next box.','Ha! For you, a discount. Do not tell the others.'],
    lose:['That is not haggling, that is begging. No.','Ossi was born at night, but not last night.'],
    sour:'You again. My prices just went up.'},
  teb:{name:'Teb the Lamp Seller',trade:'lamps of every size',dc:12,personality:'gentle, forgetful, and very fond of his lamps',
    hello:['Hello, hello. Mind the lamps.','Oh, a customer. Or a friend? Both are good.','You came back. The lamps are pleased.'],
    chat:['Every lamp has a story. This one has three.','I had a brass lamp, the best one. I set it down somewhere. Somewhere in the market.',
      'If you see a lamp that is not on my table, it is mine. Probably.'],
    secret:'The brass lamp is not for sale, even if you find it. It is the one I came here with. It shows you the way home.',
    deflect:['Oh, that? It is nothing. Look at this lamp instead.','I forget. I forget a lot.'],
    win:['You talk like a poet. All right, a coin off.','For a friend of lamps, a little less.'],
    lose:['Oh, no, I could not. The lamps would be upset.','Hmm. No, I do not think so.'],
    sour:'Please be careful with the lamps.'},
};
/* ---------- who they are: a back story for each of the four, for the local AI to speak from ---------- */
// Each persona is sent to the host's own local AI (tools/mimic_brain.py, /npc) when the crawler talks to them, with the
// last few lines of that conversation. Without the local AI, the topic lines below answer instead, in turn.
// A secret is only sent once the merchant likes the crawler enough (feeling 3 or more), so it can't slip out early.
export const PERSONAS={
  ossi:{merchant:'ossi',languages:['worldspeech','dervish','mewmew'],name:'Ossi Dunewalk',role:'a spice seller who trades in rumors as much as cinnamon',
    story:'Ossi sold umbrellas in a city where it rained every single day. One evening she ducked through a strange door to get out of a downpour '+
      'and stepped into sunshine, cinnamon and a hundred conversations at once. She never went back. She trades rumors the way others trade coin, '+
      'and keeps a little book of who owes her a story. She is quietly afraid that if she ever walks back through her door, the market will forget her, '+
      'the way it forgets setting itself up each night.',
    manner:'Talks fast, laughs often, calls people "friend", asks questions back, cannot help passing on gossip, then adds "do not tell anyone I said so".',
    knows:'Teb has been here longer than anyone and forgets a little more every season; she teases him and brings him tea. Gravel once carried her whole stall '+
      'through a sandstorm, and she knows he grows flowers behind the pit. Mother Ketch knows everyone\'s real name, which slightly terrifies her.',
    secret:'She came through a door too, years ago, and that door is still behind her stall, wrapped in an old rug. She checks it every morning.',
    topics:{
      self:['I sold umbrellas once, in a city where it never stopped raining. Then I found a door, and the sun found me.',
        'I collect stories, friend. Everyone here owes me at least one. You too, now.'],
      market:['The market packs itself up every night and sets itself down somewhere new. Nobody remembers doing it. Nobody minds.',
        'Do not trust the cheap dates at the end of the row. Trust me. Mostly.'],
      others:['Teb forgets everything except his lamps. I bring him tea and pretend it is an accident.',
        'Mother Ketch knows everyone\'s real name. Everyone\'s. It is terrifying.'],
      unheard:['Hm? Say that again, friend. The market is loud today.']}},
  teb:{merchant:'teb',languages:['worldspeech','ward-sign'],name:'Teb the Lamp Seller',role:'an old lamp seller with a table full of lamps, each with a name',
    story:'Teb grew up keeping the lamp of a lighthouse on a coast he can no longer name. When the sea took the lighthouse, he walked inland with the one brass lamp '+
      'he saved, and it led him to the door of this market. Folk say the market takes a little memory as rent every night, and Teb has been here longest, '+
      'so he has paid the most. He names every lamp and remembers their stories better than his own. He keeps setting the brass lamp down and losing it, '+
      'and part of him suspects he does it on purpose, because he is not sure there is a home left for it to show him.',
    manner:'Speaks slowly and kindly, drifts off in the middle of a thought, talks to his lamps as if they can hear, and says sorry when he forgets something.',
    knows:'Ossi brings him tea and claims it is by accident; it never is. Gravel mended his awning once and would not take a coin. '+
      'Mother Ketch sold him his first table and still says he owes her a candle.',
    secret:'The brass lamp is not for sale, even if someone finds it. It is the one he came here with, and it shows the way home.',
    topics:{
      self:['I kept a lighthouse once, I think. Or my father did. There was a great deal of sea.',
        'Every lamp here came from someone passing through. I remember their stories better than my own.'],
      market:['They say the market takes a little memory as rent each night. I have been here a long time.',
        'When the sun goes down, the whole street glows. That is my favorite part.'],
      others:['Ossi brings me tea. She says it is by accident. It is never by accident.',
        'Gravel mended my awning once and would not take a single coin. A good man.'],
      unheard:['Oh, I am sorry, friend. I drifted off. What were we saying?']}},
  ketch:{languages:['worldspeech','kra-kow','dervish'],name:'Mother Ketch',role:'the brisk old woman who sells the loot boxes: Dirt, Copper, Silver and Gold',
    story:'For thirty years Ketch was quartermaster for a guild of dungeon crawlers, packing the crates they carried below. Too many crates came back without '+
      'their crawlers. Now she packs boxes with the things crawlers leave behind or trade away, so the treasures keep travelling instead of gathering dust. '+
      'That is why she insists on the registry: she wants to know every name, and each night she lights a candle for every registered crawler who has not come back yet.',
    manner:'Calls everyone "dear", speaks in brisk sensible sentences, quotes rules, scolds kindly, and softens when someone mentions a friend they lost.',
    knows:'Teb still owes her a candle from the day he arrived. Ossi is a dreadful gossip and a good soul. Gravel is the only one who stacks her boxes without being asked.',
    secret:'She does not actually know what is inside the gold boxes. They fill themselves overnight, and she has never once peeked. She only pretends to know.',
    topics:{
      self:['Thirty years I packed crates for crawlers going down. Too many crates came back without them, dear.',
        'Every box holds something a crawler left behind. This way, the treasures keep travelling.'],
      market:['The registry is not paperwork, dear. It is how I know who to wait up for.',
        'Pay first, open second, no peeking. Rules are rules.'],
      others:['Teb still owes me a candle from the day he arrived. I will collect it one day.',
        'Gravel stacks my boxes without being asked. I feed him dates. It works out.'],
      unheard:['Speak up, dear. My ears are older than this market.']}},
  gravel:{languages:['worldspeech','kra-kow'],name:'Gravel',role:'the huge, gentle pit fighter who runs friendly bouts to the first one down',
    story:'Gravel was a stonecutter\'s son who grew big and strong and became a caravan guard. One night he fought too hard and badly hurt a bandit, and he swore '+
      'never to fight to harm anyone again. Now he only runs friendly bouts, to the first one down, and he helps up every crawler he knocks over. '+
      'Behind the pit he keeps a clay pot of desert flowers that he waters every morning, and he reads short poems when he thinks nobody is looking.',
    manner:'Short, plain sentences and a deep laugh. Gives honest praise for a good fight. Turns shy and gruff if anyone mentions flowers or poems.',
    knows:'Ossi talks too much but would give anyone her last coin. Teb\'s lamps are the only light he trusts at night. '+
      'Mother Ketch scolds him and feeds him dates, and he would not change either.',
    secret:'The flowers behind the pit are for the bandit he hurt years ago. Every season he sends one to the town where she lives, with no name on it.',
    topics:{
      self:['I guarded caravans once. I fought too hard one night. Now I only fight for fun.',
        'First one down loses. Then I help them up. That is the rule.'],
      market:['Good sand here. Soft to land on.',
        'Teb\'s lamps are the only light I trust at night.'],
      others:['Ossi talks too much. She would also give you her last coin.',
        'Mother Ketch scolds me and feeds me dates. I would not change either.'],
      unheard:['Hm. Say it plainer.']}},
  vernon:{languages:['worldspeech','vernonacular','ward-sign','base64'],name:'Vernon',role:'the dusty old librarian of Vernon\'s Library, who copies spells into tomes and sells them to crawlers',
    story:'Vernon was a court scribe who copied out a king\'s spellbook by candlelight, one page a night, for forty years. When the king died, the heirs '+
      'burned the book to keep its magic for themselves alone, and Vernon walked out with every page in his head. He came through a door into this market '+
      'and has been writing the spells back out ever since, one tome at a time, so that no single person can ever burn them all again. '+
      'He sells them cheaply on purpose, and lends them free to anyone who looks hungry enough.',
    manner:'Precise, dry and patient, like a teacher who has explained the same thing a thousand times and still likes it. Quotes page numbers. '+
      'Wipes his spectacles when he is pleased. Gently corrects how people say the names of spells.',
    knows:'Teb is the only one who returns books on time, because he forgets he has them and finds them while tidying. Ossi reads the endings first, '+
      'which pains him. Gravel borrows the poetry and pretends it is for someone else. Mother Ketch has a library card he never issued.',
    secret:'He does not remember the last page of the king\'s book. Every tome he sells is a little hope that someone, somewhere, will write it back to him.',
    topics:{
      self:['Forty years I copied a king\'s spellbook. Then they burned it. So now I write it out again, for everyone.',
        'A spell in one book is a secret. A spell in a hundred books is a gift. I prefer gifts.'],
      market:['The market moves every night. The library comes with it. I have checked. Twice.',
        'Cast a spell often enough and it gets cheaper. Ten casts for the first discount. That is on page four.'],
      others:['Teb returns everything on time, because he forgets he has it and finds it while tidying. It is still on time.',
        'Ossi reads the endings first. I have asked her not to. She tells me the endings anyway.'],
      unheard:['Again, please. Slowly. I was reading.']}},
  // the market's other folk, each with a language of their own (src/market-languages.js); they don't speak Worldspeech,
  // so a crawler needs their language, or a tome from Vernon, to follow them. Fixed lines for Beast, Plant and Dead are
  // "words || what they do"; for Spanish, "Spanish || English".
  pib:{languages:['dervish'],name:'Pib Tumblewick',role:'a gnome rug weaver who sells rugs that are slightly too small for anyone but gnomes',
    story:'Pib wove rugs for a tunnel town of gnomes until a cave-in sent the whole town upward, and Pib kept climbing until a door opened onto sunshine. '+
      'He weaves the market\'s map into every rug, a different map each night, because the market moves.',
    manner:'Quick and fussy, counts things under his breath, apologizes to his rugs when he steps on them, and calls everyone "tall friend".',
    knows:'Ossi is the only tall person who speaks proper Dervish. Grukka next door is loud but sweeps his doorstep every morning.',
    secret:'He is afraid of the open sky and only looks up when nobody is watching.',
    topics:{self:['Every rug has the market woven in it. Tomorrow the map will be wrong. So I weave another.'],
      market:['Too much sky here, tall friend. But the sand is good for dyes.'],others:['Grukka is loud. Grukka also sweeps my step. Do not tell him I noticed.'],
      unheard:['Eh? Slower, tall friend. Slower.']}},
  grukka:{languages:['kra-kow'],name:'Grukka',role:'an orc potter whose pots are big enough to sit in',
    story:'Grukka was a raider until he broke a pot in a raid and felt sorry for it. He learned to make pots instead, '+
      'and now he makes them twice as strong as anyone else\'s so nobody ever has to feel sorry for a pot again.',
    manner:'Loud, blunt, talks about himself as Grukka, laughs at his own jokes and pats his pots like dogs.',
    knows:'Pib the rug gnome is small and angry and Grukka likes him. Gravel at the pit is the only one Grukka will not arm wrestle.',
    secret:'He keeps the first pot he ever broke, glued back together, under his stall.',
    topics:{self:['Grukka smash things once. Now Grukka make things. Making is harder. Better.'],market:['Good market. Nobody steal from Grukka. Grukka big.'],
      others:['Small rug man is angry all the time. Grukka like him.'],unheard:['What? Say again, soft-skin.']}},
  purrline:{languages:['mewmew','dervish'],name:'Miss Purrline',role:'a Felinus potter with a striped tail who sells cups that are always warm',
    story:'Miss Purrline came down from a city of cat folk who live in the rooftops. She bakes her cups in the sun all day, '+
      'and they stay warm all night. She naps between customers and claims she is not napping.',
    manner:'Slow, smug and gracious, purrs when pleased, flicks her tail when bored, and never admits to being wrong.',
    knows:'Ossi is the only one who brings her fish. Grukka\'s pots are ugly and very strong. Pib\'s rugs are the perfect size for a nap.',
    secret:'She cannot actually make the cups stay warm. She just sits on them when nobody is looking.',
    topics:{self:['I bake my cups in the sun. They stay warm all night. Do not ask how.'],market:['Plenty of sunny spots. A very civilized market.'],
      others:['Pib\'s rugs are the perfect size for a nap. Not that I nap.'],unheard:['Mrrp? Again, and with feeling.']}},
  ammet:{languages:['ward-sign'],name:'Sister Ammet',role:'a quiet spice seller who keeps a vow of silence and talks only with her hands',
    story:'Sister Ammet kept the signal fires in a mountain monastery, where the sisters talked across valleys with signs. '+
      'She came down to trade their spices and kept the vow of silence. Her hands say more than most mouths.',
    manner:'Calm, kind and exact, answers in few signs, smiles with her eyes, and taps the counter to make a point.',
    knows:'Teb is the only other one in the market who reads Ward sign, from his lighthouse days. Vernon reads it too, slowly, and moves his lips.',
    secret:'She broke her vow once, to sing at her sister\'s wedding, and does not regret it.',
    topics:{self:['Signal fires, a mountain, many sisters. Now, spices.'],market:['Loud. Warm. Honest, mostly.'],
      others:['Teb reads my hands. His old lighthouse taught him.'],unheard:['Again. Slowly.']}},
  rosa:{languages:['spanish'],name:'Rosa Alvarado',role:'a caravan trader from the world above, who sells maps and rope',
    story:'Rosa was hiking in the mountains of the world above when a cave swallowed the trail behind her. She followed the caravans '+
      'and now runs one of her own. She speaks only Spanish and is too stubborn to learn anything else.',
    manner:'Warm and fast-talking, calls people "mijo" or "mija", bargains for fun, and teases everyone.',
    knows:'The camels like her better than their owners. Mother Ketch is the only one who can out-bargain her.',
    secret:'She has a photo of her family up top in her pocket, and she is saving every coin to find a way back.',
    topics:{self:['Vengo de arriba, del mundo con cielo azul. || I come from above, from the world with the blue sky.'],
      market:['Buen mercado, pero muy caliente. || Good market, but very hot.'],others:['Los camellos me quieren más que a sus dueños. || The camels love me more than their owners.'],
      unheard:['¿Cómo? Otra vez, por favor. || What? Again, please.']}},
  tally:{languages:['base64'],name:'Tally-7',role:'a brass automaton who trades in gears, springs and exact change',
    story:'Tally-7 was built to count a vault that nobody ever came back for. After counting everything in it ten thousand times, it walked out '+
      'to find something new to count. The market is perfect: it changes every night.',
    manner:'Precise and literal, states numbers, clicks when thinking, and is pleased by tidy sums.',
    knows:'Vernon is the only one here who can read its numbers. Mother Ketch never gives exact change, which troubles it.',
    secret:'It has started counting the stars at night and has lost count twice, and it liked it.',
    topics:{self:['This unit counted one vault ten thousand times. This market is a better count.'],market:['Stalls tonight: many. Tomorrow: a different number.'],
      others:['Vernon reads this unit\'s numbers. Mother Ketch never gives exact change.'],unheard:['Input not parsed. Repeat.']}},
  quillon:{languages:['vernonacular','dervish'],name:'Quillon',role:'Vernon\'s nervous apprentice magician, waiting in the library square',
    story:'Quillon is learning magic from the tomes in Vernon\'s library, one page at a time. So far he can make tea warm and his own hair stand up. '+
      'He only speaks Vernonacular, the language of magicians, because he thinks it makes him sound more serious.',
    manner:'Earnest and jumpy, uses long words wrongly, and gets excited about any spell at all.',
    knows:'Vernon is the wisest person alive. Gravel is very large and kind. The coffin in the square makes him nervous.',
    secret:'He set the library curtains on fire once and Vernon pretended not to notice.',
    topics:{self:['I am an apprentice magician. Today I warmed some tea. Tomorrow, perhaps, a cup.'],market:['The library is the heart of the market. Do not tell Ossi.'],
      others:['That coffin over there. Someone is in it. I do not look at it.'],unheard:['Pardon? Perhaps in Vernonacular?']}},
  hush:{languages:['mindspeech'],name:'Hush',role:'a pale, still figure by the oasis who has no mouth and speaks only mind to mind',
    story:'Hush came out of the deep tunnels, where nothing has a voice. It stands by the oasis because the cool water helps it think. '+
      'Only crawlers with telepathy can hear it; everyone else just feels a little sleepy near it.',
    manner:'Gentle and strange, speaks in images and feelings, uses short sentences, and is curious about what voices are like.',
    knows:'The old palm talks too, very slowly. The camel hears Hush and does not mind.',
    secret:'It would like, just once, to hear a song.',
    topics:{self:['Deep tunnels. Quiet. Then light, and water. I stay by the water.'],market:['So many voices. Like rain on stone.'],
      others:['The old palm thinks slowly. It is good company.'],unheard:['Your thought is blurry. Again.']}},
  barley:{languages:['beast'],name:'Old Barley',role:'an old pack camel resting in the caravan yard',
    story:'Old Barley has carried packs across the dunes for thirty years and knows every road to the market. He is grumpy, '+
      'loves dates, and judges everyone by how they smell.',
    manner:'Grumbly and slow, talks about food and the road, snorts at silly questions, softens if you mention dates.',
    knows:'Rosa scratches the best spot behind his ear. The grey camel bites. Hush by the oasis is quiet and smells of nothing.',
    secret:'He is not really tired; he lies down so nobody puts more packs on him.',
    topics:{self:['Thirty years of sand. My knees know every dune. || Old Barley groans and shifts his knees.'],
      market:['Dates. The market has dates. That is all that matters. || He sniffs toward the stalls and smacks his lips.'],
      others:['The lady with the maps scratches the right spot. || He leans his long neck toward the caravan stall.'],
      unheard:['Hrmph. Speak camel, or bring a date. || Old Barley snorts and looks away.']}},
  palm:{languages:['plant'],name:'The Old Palm',role:'the oldest palm tree in the oasis garden',
    story:'The Old Palm has stood by the oasis since before the market first came to rest here. It only knows slow, local things: who walked past, '+
      'the weather, the water, the light, what grows and what rots. It thinks in seasons, not minutes.',
    manner:'Very slow and calm, speaks of sun, water and roots, and finds everything a little hurried.',
    knows:'Gravel waters his flowers from its pool every morning. Hush stands in its shade and is quiet. Someone dropped a brass lamp near the pool once.',
    secret:'Its roots reach all the way to the well in the plaza, and it drinks from it at night.',
    topics:{self:['Sun. Water. Many seasons. I grow. || The palm\'s fronds sway slowly, though there is no wind.'],
      market:['The market comes, the market goes. The water stays. || A dry frond rustles and drops to the sand.'],
      others:['The big one brings a jar each morning, for his flowers. || The trunk creaks, leaning a little toward the pit.'],
      unheard:['Slower. Slower. || The leaves go still.']}},
  pellam:{languages:['dead'],name:'Sir Pellam',role:'a long-dead crawler resting in the stone coffin in the library square',
    story:'Sir Pellam was a crawler who came up out of the dungeon with a book he never returned to Vernon\'s library. He died of old age in the reading room, '+
      'still reading it, and Vernon gave him a coffin in the square. He only knows what he knew in life, up to the moment he died.',
    manner:'Hollow, slow and a little grand, answers briefly and often cryptically, and still worries about the overdue book.',
    knows:'Vernon was young then, and kind. The pit was a garden in his day. The library had fewer books and better chairs.',
    secret:'The overdue book is in the coffin with him, and he never finished it.',
    topics:{self:['I crawled. I read. I rested. The book is still overdue. || The coffin lid shifts a finger\'s width, and dust sighs out.'],
      market:['In my day the pit was a garden. || A cold breath rises from the stone.'],others:['Vernon. Young, then. Kind. || Something inside the coffin taps twice.'],
      unheard:['Speak to the dead in the tongue of the dead. || The coffin stays silent.']}},
  // the Market Watch: the captain at the post in the plaza, and the younger guard on patrol (src/market-watch.js)
  sabra:{languages:['worldspeech','vernonacular'],name:'Captain Sabra',role:'the captain of the Market Watch, who keeps the ledger of fines at the little post in the plaza',
    story:'Sabra was a toll keeper on a desert road where every traveler swore they had already paid. She followed a runaway fare through a strange door and '+
      'found a market with no law at all and plenty of arguments. She set a table down in the plaza, wrote three rules in a ledger and has sat by it ever since. '+
      'She would rather collect a fine than a grudge. She keeps every paid fine crossed out neatly, because a crossed line means it is over.',
    manner:'Short, fair and unhurried, with a very dry sense of humor; calls people "crawler", quotes her own ledger and never raises her voice.',
    knows:'Ossi reports everything, mostly things that are not crimes. Mother Ketch saves her a candle for night rounds. Dorrin is keen, runs too fast '+
      'and is learning when not to.',
    secret:'One line in the ledger has her own name on it, an old toll she never paid. She has not crossed it out.',
    topics:{
      self:['I kept a toll road once. Everyone had already paid. You learn to write things down.',
        'Three rules. Do not take, do not hurt, do not make me stand up.'],
      market:['A fine paid is a thing finished. That is the whole secret of a quiet market.',
        'The market moves every night. The ledger comes with it. I sleep on it to be sure.'],
      others:['Ossi reports everything. Yesterday it was a suspicious cloud.',
        'Dorrin is a good guard. He will be a better one when he stops running into pots.'],
      unheard:['Say it again, crawler. Slowly, so I can write it down.']}},
  dorrin:{languages:['worldspeech','dervish'],name:'Dorrin',role:'the young guard of the Market Watch who walks a patrol through the street and the plaza',
    story:'Dorrin grew up in a caravan and learned to sleep with one eye open so nobody took the dates. He joined the Watch because the captain caught him '+
      'taking dates and offered him a spear instead of a fine. He walks the same round all day and knows which cobble is loose. He wants very much to arrest '+
      'somebody properly, once, without tripping.',
    manner:'Eager, polite and a little too official; says "move along" to people who are already moving, then apologizes.',
    knows:'Captain Sabra sees everything and pretends to see less. Ossi gives him spiced nuts and then asks what he has seen. Teb asks him to light the far lamps.',
    secret:'He still has the date stone from the day the captain caught him, and keeps it in his sash for luck.',
    topics:{
      self:['I walk the round: registry, well, pit and back. Somebody has to, and I like it.',
        'The captain gave me this spear. I have only dropped it on my own foot twice.'],
      market:['It is a good market. Mostly people lose things rather than take them.',
        'The loose cobble is by the well. Watch your step.'],
      others:['The captain says she is not fond of anyone. She saves me the warm end of the bench.',
        'Ossi asks what I saw, and then everyone knows what I saw.'],
      unheard:['Sorry, once more? I was watching a suspicious goat.']}},
};
// [topic, the button, what the crawler is taken to have said]
export const TALK_TOPICS=[['self','Ask about themselves','Tell me about yourself.'],['market','Ask about the market','What is this market like?'],
  ['others','Ask about the others','What do you make of the others here?'],['gossip','Ask for gossip','Heard any good gossip lately?']];
const MOODS=['cold and unwilling to help','wary','polite','friendly','fond, like an old friend'];
export const moodOf=feel=>MOODS[feel<=-3?0:feel<0?1:feel<2?2:feel<4?3:4];
// The language of a talk: what the crawler spoke in, what this person answers in (the app's reply rule) and whether the model is
// asked at all. As in the app, nobody asks the model for a line the crawler can't follow anyway, except in Beast, Plant and Dead,
// where everyone sees what the speaker does: those lines are fixed ones in the right language.
export const personLanguages=pid=>PERSONAS[pid]?.languages||[DEFAULT_LANGUAGE];
export function talkLanguage(c,pid,spoken=DEFAULT_LANGUAGE){
  const P=PERSONAS[pid];if(!P)return null;
  const known=personLanguages(pid),{reply,heardKnown}=replyLanguage(known,spoken,remember(c,P.merchant||pid));
  return {spoken,reply,heardKnown,askModel:isGesture(reply)||understands(c,reply)};
}
// the same answer without remembering the language (to lay out a panel, or to see who could chat). plain: they heard the words and
// answer in words this crawler follows, so the talk can be an open one (src/conversation.js)
export function peekLanguage(c,pid,spoken=DEFAULT_LANGUAGE){
  const P=PERSONAS[pid];if(!P)return null;
  const {reply,heardKnown}=replyLanguage(personLanguages(pid),spoken,{lang:c.npc?.[P.merchant||pid]?.lang});
  const askModel=isGesture(reply)||understands(c,reply);
  return {spoken,reply,heardKnown,askModel,plain:askModel&&heardKnown&&!isGesture(reply)&&!isReal(reply)};
}
// the request for the local AI: who they are, how they feel about this crawler, the last few lines, what was just asked or said,
// and, away from Worldspeech, the language of it all
// gossip (src/gossip.js), all optional: heard, what they have heard lately (lines); notes, what came out about them in earlier talks;
// nature, their gossip traits in words; pass, the one piece of news they pass on when asked for gossip ('' when they have nothing new)
export function npcAsk(c,pid,{topic='',say='',lang=null,heard=[],notes=[],pass='',nature=''}={}){
  const P=PERSONAS[pid];if(!P)return null;
  const mem=remember(c,P.merchant||pid),feel=feelingOf(c,P.merchant||pid);
  const q={speaker:'bazaar_'+pid,name:P.name,role:P.role,story:P.story,manner:P.manner,knows:P.knows,
    secret:feel>=3?P.secret:'',mood:moodOf(feel),
    crawler:{name:c.name,race:raceOf(c.race)?.name||'',job:jobOf(c.job)?.name||'',level:c.level|0},
    history:(mem.log||[]).slice(-6),topic:say?'':topic,say:String(say).slice(0,140)};
  if(nature)q.nature=String(nature).slice(0,240);
  if(heard.length)q.heard=heard.slice(0,4).map(x=>String(x).slice(0,200));
  if(notes.length)q.notes=notes.slice(-6).map(x=>String(x).slice(0,120));
  if(topic==='gossip'&&!say)q.pass=String(pass||'').slice(0,200);
  if(lang&&(lang.reply!==DEFAULT_LANGUAGE||lang.spoken!==DEFAULT_LANGUAGE))
    q.language={reply:languageName(lang.reply),style:isGesture(lang.reply)?lang.reply:isReal(lang.reply)?'real':'plain',
      heard:lang.spoken!==DEFAULT_LANGUAGE||!lang.heardKnown?languageName(lang.spoken):'',understood:!!lang.heardKnown};
  return q;
}
// tidy what the AI said into one spoken line, or null when it is unusable
export function cleanLine(s){
  let t=String(s??'').replace(/\*[^*]*\*/g,' ').replace(/\([^)]*\)/g,' ').replace(/\[[^\]]*\]/g,' ').replace(/\s+/g,' ').trim();
  t=t.replace(/^["“']+|["”']+$/g,'').trim();
  if(!t||/\b(as an ai|language model)\b/i.test(t))return null;
  if(t.length>260){const cut=t.slice(0,260),end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '));t=end>60?cut.slice(0,end+1):cut.replace(/\s+\S*$/,'')+'…'}
  return t;
}
// remember the exchange (the crawler's words, then theirs) and let warmth nudge the feeling; visit caps how far talk alone can move it
export function npcHeard(c,pid,asked,line,warmth,visit){
  const P=PERSONAS[pid];if(!P||!line)return;
  const id=P.merchant||pid,mem=remember(c,id);
  mem.log=[...(mem.log||[]),...(asked?[{who:'crawler',text:String(asked).slice(0,160)}]:[]),{who:'npc',text:String(line).slice(0,200)}].slice(-8);
  warmTo(c,pid,warmth,visit);
}
// kind or unkind talk moves how they feel a little, and only so far in one visit
export function warmTo(c,pid,warmth,visit){
  const id=PERSONAS[pid]?.merchant||pid,mem=remember(c,id),w=Math.sign(+warmth||0),feel=feelingOf(c,id);
  if(w>0&&(visit.up|0)<1){visit.up=(visit.up|0)+1;mem.feel=Math.min(5,feel+1)}
  else if(w<0&&(visit.down|0)<2){visit.down=(visit.down|0)+1;mem.feel=Math.max(-5,feel-1)}
}
// What an open conversation (src/conversation.js) reads and writes for someone: the crawler's own record of them in c.npc, so it
// saves as before, now with what they know about the crawler (about), when they last talked (last) and what was asked (asked).
// Warmth is the market's to hand out (warmTo), so the conversation can read how they feel but not move it.
const tidied=new WeakSet();
export function talkMemory(c,pid){
  const id=PERSONAS[pid]?.merchant||pid;
  const read=()=>{const r=remember(c,id);if(!tidied.has(r)){const {log,about,asked,met,last}=cleanMemory(r);Object.assign(r,{log,about,asked,met,last});tidied.add(r)}return r};
  const view={};
  for(const k of ['log','about','asked','met','last'])Object.defineProperty(view,k,{enumerable:true,get:()=>read()[k],set:v=>{read()[k]=v}});
  Object.defineProperty(view,'feel',{enumerable:true,get:()=>feelingOf(c,id),set:()=>{}});
  return view;
}
// without the local AI: the next fixed line for that topic (or a "say that again" for typed words)
export function npcFallback(c,pid,topic){
  const P=PERSONAS[pid];if(!P)return '...';
  const mem=remember(c,P.merchant||pid),list=P.topics[topic]||P.topics.unheard;
  mem.topicN??={};const n=mem.topicN[topic]|0;mem.topicN[topic]=n+1;
  return list[n%list.length];
}
export const feelingOf=(c,id)=>Math.max(-5,Math.min(5,c.npc?.[id]?.feel|0));
// gossip moves feelings a little: kind news about the crawler warms the hearer, unkind news cools them
export function nudgeFeeling(c,id,d){const mem=remember(c,id);mem.feel=Math.max(-5,Math.min(5,feelingOf(c,id)+Math.sign(+d||0)));return mem.feel}
function remember(c,id){c.npc??={};return c.npc[id]??={feel:0,met:0,haggled:0,secret:false}}
// one talk action with a merchant. action: 'hello'|'chat'|'haggle'|'secret'. Returns {line, roll?, dc?, ok?, discount?}
export function talk(c,id,action,rng){
  const m=MERCHANTS[id],mem=remember(c,id);
  if(!m)return {line:'...'};
  const feel=feelingOf(c,id);
  if(action==='hello'){
    mem.met++;
    return {line:feel<=-3?m.sour:m.hello[Math.min(m.hello.length-1,mem.met>1?(feel>=2?2:1):0)]};
  }
  if(action==='chat'){
    const n=mem.chatN|0;mem.chatN=n+1;const line=m.chat[n%m.chat.length];bump(c,'npcLines');
    if(!mem.chatted){mem.chatted=true;mem.feel=Math.min(5,feel+1)}
    return {line};
  }
  if(action==='haggle'){
    // as in the app: d20 + Charisma + Persuasion rank + Barter rank, and a won haggle is a passed Persuasion check
    const d=d20(rng,c,'CHA'),skill=haggleSkillBonus(c),bonus=statMod(c,'CHA')+skill,dc=m.dc-feel,total=d+bonus,ok=d===20||(d!==1&&total>=dc);
    mem.haggled++;
    mem.feel=Math.max(-5,Math.min(5,feel+(ok?1:-1)));
    bump(c,'haggles');bump(c,'noncombatRolls');bump(c,ok?'checksPassed':'checksFailed');
    let skillUp=0;
    if(ok){bump(c,'haggleWins');addMoment(c,'Talked '+m.name+' into a better price');skillUp=earnSkillXp(c,'persuasion',SKILL_XP_PER_SUCCESS)}
    return {line:pick(rng,ok?m.win:m.lose),roll:d,bonus,skill,total,dc,ok,discount:ok?1:0,skillUp};
  }
  if(action==='secret'){
    bump(c,'npcLines');
    if(feel>=3){mem.secret=true;return {line:m.secret,ok:true}}
    return {line:pick(rng,m.deflect),ok:false};
  }
  return {line:'...'};
}

/* ---------- the job board: quests with steps and rewards, as the DnD app keeps them ---------- */
// A quest has action items (steps) and rewards in the app's Dirt, Copper, Silver and Gold tiers. A step ticks itself off when the
// market sends a matching event (questEvent): when:{kind, ...} must match the event's kind and every other key. Once every step is
// done the quest is done: the board pays its gems and XP, and each reward can be claimed once (claimReward), as in the app.
export const QUEST_TIERS=['Dirt','Copper','Silver','Gold'];
const Q=(id,name,description,gems,xp,steps,rewards)=>({id,name,description,desc:description,gems,xp,
  steps:steps.map(([sid,text,when])=>({id:sid,text,when})),rewards:rewards.map(([tier,item],i)=>({id:id+'-r'+i,tier,item}))});
export const QUESTS=[
  Q('lamp','Teb\'s Brass Lamp','Teb set his best lamp down somewhere in the market. Find it and bring it back to him.',2,60,
    [['find','Find the brass lamp',{kind:'find',what:'lamp'}],['return','Bring it back to Teb',{kind:'give',what:'lamp',who:'teb'}]],[['Copper','wrap'],['Dirt','dates']]),
  Q('haggle','A Fair Price','Talk Ossi or Teb down on a price.',1,40,
    [['try','Haggle with Ossi or Teb',{kind:'haggle'}],['win','Talk one of them into a better price',{kind:'haggleWin'}]],[['Copper','sash']]),
  Q('pit','Blood in the Sand','Win a bout in the pit against Gravel.',3,100,
    [['fight','Step into the pit',{kind:'fight'}],['win','Win a bout against Gravel',{kind:'win',who:'gravel'}]],[['Silver','scalevest'],['Copper','draught']]),
  Q('secret','Loose Lips','Get one of the merchants to tell you a secret.',2,80,
    [['chat','Chat with a merchant',{kind:'chat'}],['secret','Hear a secret',{kind:'secret'}]],[['Silver','scarab']]),
  Q('spell','Words of Power','Learn a spell from Vernon\'s Library, west of the well, and cast it in the pit.',2,80,
    [['learn','Learn a spell at Vernon\'s Library',{kind:'learn'}],['cast','Cast it in the pit',{kind:'cast'}]],[['Copper','draught'],['Silver','firebottle']]),
  Q('oasis','Water for the Pit','Fill a jar at the oasis garden, east of the well, and bring it to Gravel.',1,50,
    [['fill','Fill a jar at the oasis',{kind:'find',what:'water'}],['give','Bring it to Gravel',{kind:'give',what:'water',who:'gravel'}]],[['Copper','sandals']]),
];
// quests made later (by the episode tools) beside the built-ins
const extraQuests=[];
export const allQuests=()=>[...QUESTS,...extraQuests];
export function useQuests(list){
  extraQuests.length=0;
  for(const q of Array.isArray(list)?list:[]){const c=cleanQuest(q);if(c&&!questOf(c.id))extraQuests.push(c)}
  return extraQuests.slice();
}
export const questOf=id=>QUESTS.find(q=>q.id===id)||extraQuests.find(q=>q.id===id)||null;
// a quest's state on the crawler: undefined (not taken), 'taken', 'done' (ready to turn in) or 'paid'
export const questState=(c,id)=>c.quests?.[id];
// the steps done (ids) and the rewards claimed (ids)
export const stepsDone=(c,id)=>c.questSteps?.[id]||[];
export const rewardsClaimed=(c,id)=>c.questClaims?.[id]||[];
export function takeQuest(c,id){
  c.quests??={};if(c.quests[id]||!questOf(id))return false;
  // ticks and claims under a note not yet taken are an old page's
  delete c.questSteps?.[id];delete c.questClaims?.[id];c.quests[id]='taken';return true;
}
// Saves where an old crawler's ticks were left on a new one (quests taken, never finished): a taken quest with every step ticked is
// done, and nothing of a taken quest can have been claimed. Returns the quests it finished.
export function settleQuests(c){
  const out=[];
  for(const [id,st] of Object.entries(c.quests||{})){
    const q=questOf(id);if(st!=='taken'||!q)continue;
    delete c.questClaims?.[id];
    if(q.steps.every(x=>stepsDone(c,id).includes(x.id))){c.quests[id]='done';out.push(id)}
  }
  return out;
}
// every step done: the quest is done (also used by older saves and tests to finish a quest outright)
export function completeQuest(c,id){
  const q=questOf(id);if(c.quests?.[id]!=='taken'||!q)return false;
  c.questSteps??={};c.questSteps[id]=q.steps.map(x=>x.id);c.quests[id]='done';return true;
}
const matches=(when,ev)=>!!when&&when.kind===ev.kind&&Object.entries(when).every(([k,v])=>k==='kind'||ev[k]===v);
// something happened in the market: tick off the matching steps of the quests taken. Returns [{quest, step, done}], done when
// that step finished the quest.
export function questEvent(c,ev){
  const out=[];
  for(const [id,st] of Object.entries(c.quests||{})){
    if(st!=='taken')continue;const q=questOf(id);if(!q)continue;
    for(const step of q.steps){
      if(stepsDone(c,id).includes(step.id)||!matches(step.when,ev))continue;
      c.questSteps??={};(c.questSteps[id]??=[]).push(step.id);
      const all=q.steps.every(x=>stepsDone(c,id).includes(x.id));
      if(all)c.quests[id]='done';
      out.push({quest:q,step,done:all});
    }
  }
  return out;
}
// returns {gems,xp} or null. The XP is not given here: the market adds it once (the old double XP is gone)
export function payQuest(c,id){
  const q=questOf(id);if(!q||c.quests?.[id]!=='done')return null;
  c.quests[id]='paid';
  bump(c,'questsFinished');addMoment(c,'Finished the quest '+q.name);
  return {gems:q.gems,xp:q.xp};
}
// claim one reward of a finished quest: the item goes where loot goes. Returns stowItem's {gems,worn} plus the item, or null
export function claimReward(c,qid,rid){
  const q=questOf(qid),r=q?.rewards.find(x=>x.id===rid),st=questState(c,qid);
  if(!r||!(st==='done'||st==='paid')||rewardsClaimed(c,qid).includes(rid)||!itemOf(r.item))return null;
  c.questClaims??={};(c.questClaims[qid]??=[]).push(rid);
  return {...stowItem(c,r.item),item:itemOf(r.item)};
}
// checks a quest made outside this file (the episode tools): known step kinds and reward items, bounded numbers
// 'hear': hear a piece of gossip (src/gossip.js), when:{kind:'hear', what:<the news key>}
export const STEP_KINDS=['find','give','chat','secret','haggle','haggleWin','fight','win','learn','cast','talk','visit','use','hear'];
export function cleanQuest(q){
  const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
  const name=str(q?.name,48);if(!name)return null;
  let steps=(Array.isArray(q.steps)?q.steps:[]).slice(0,20).map(x=>{
    const text=str(x?.text,80),kind=STEP_KINDS.includes(x?.when?.kind)?x.when.kind:null;if(!text||!kind)return null;
    const when={kind};for(const k of ['what','who','where'])if(typeof x.when[k]==='string')when[k]=str(x.when[k],24).toLowerCase();
    return {text,when};
  }).filter(Boolean);
  // at most five steps; when some must go, never the one that wins the fight
  if(steps.length>5){let room=5-Math.min(5,steps.filter(x=>x.when.kind==='win').length),wins=5-room;steps=steps.filter(x=>x.when.kind==='win'?wins-->0:room-->0)}
  steps=steps.map((x,i)=>({id:'s'+i,...x}));
  if(!steps.length)return null;
  const id=(typeof q.id==='string'&&q.id?str(q.id,40):name).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  // (a thing listed twice is one reward)
  const rewards=(Array.isArray(q.rewards)?q.rewards:[]).filter((r,i,a)=>itemOf(r?.item)&&a.findIndex(x=>x?.item===r.item)===i).slice(0,3).map((r,i)=>({id:id+'-r'+i,tier:QUEST_TIERS.includes(r.tier)?r.tier:'Copper',item:r.item}));
  const description=str(q.description,240)||name;
  return {id,name,description,desc:description,gems:Math.max(0,Math.min(6,Math.round(+q.gems||1))),xp:Math.max(10,Math.min(200,Math.round(+q.xp||50))),steps,rewards,made:true};
}

/* ---------- a turn-based bout in the pit, with the app's turn order, reactions and mob loot ---------- */
// A bout is plain data, so it can be saved or sent. foes: the mobs in it (src/market-library.js MOBS), each with its own hit points,
// conditions and attacks; foe: the one you are aiming at. order: the initiative order, one slot for you and one for each foe.
// Each round every foe still up acts once, in that order. cond: conditions on each side ({name, turns, dice?, type?}).
// ask: when a foe's hit would land and your reaction is free, the bout stops at B.incoming and waits for 'react:dodge' or
// 'react:take', as the app asks a crawler. Without ask, only the Dodge action's dodge roll is made, as before.
// Gravel scales with the crawler's level; other mobs add hpPerLevel for each level.
export function foeFor(c,id='gravel',n=0){
  const L=c.level|0||1,m=mobOf(id)||mobOf('gravel');
  if(m.id==='gravel')return {key:'gravel',id:'gravel',name:'Gravel',hp:9+L*4,max:9+L*4,ac:11+Math.floor(L/2),hit:2+Math.floor(L/2),die:6,plus:1+Math.floor(L/3),save:1+Math.floor(L/3),
    damageType:'Basic',resist:[],vulnerable:[],cond:[],attacks:null};
  const hp=m.hitPoints+(L-1)*(m.hpPerLevel|0);
  return {key:m.id+':'+n,id:m.id,name:m.name,hp,max:hp,ac:m.ac+Math.floor((L-1)/2),hit:0,save:m.save+Math.floor((L-1)/3),
    damageType:'Basic',resist:[...m.resist],vulnerable:[...m.vulnerable],cond:[],attacks:m.attacks,lvl:Math.floor((L-1)/2)};
}
// the wearer's armor against a hit: points taken off each hit, and damage types that do half
export function armorWorn(c){
  let reduction=0;const resist=new Set();
  for(const id of Object.values(c?.gear||{})){const a=gearOf(c,id)?.armorData;if(!a)continue;reduction+=a.reduction|0;for(const t of a.resist||[])resist.add(t)}
  return {reduction,resist:[...resist]};
}
// foe: an opponent of the caller's own, shaped as foeFor makes them (aritor/arena/school-script.js)
export function startBout(c,rng,{fight='gravel',ask=false,foe=null}={}){
  cleanGear(c);
  const plan=foe?{id:foe.id,name:foe.name,foes:[foe.id]}:fightOf(fight)||{id:fight,name:mobOf(fight)?.name||'Gravel',foes:[mobOf(fight)?fight:'gravel']};
  const you={hp:maxHp(c),max:maxHp(c),ac:armorClass(c),mana:maxMana(c),maxMana:maxMana(c),cond:[]};
  const seen={},foes=plan.foes.map(id=>{const n=seen[id]=(seen[id]|0)+1,f=foe?structuredClone(foe):foeFor(c,id,n-1);if(plan.foes.filter(x=>x===id).length>1)f.name+=' '+n;return f});
  const mine=d20(rng,c,'DEX')+statMod(c,'DEX');
  const order=[{who:'you',init:mine},...foes.map((f,i)=>({who:i,init:roll(rng,20)+1+(f.attacks?Math.max(0,(f.attacks[0].hitBonus|0)-2):0)}))]
    .sort((a,b)=>b.init-a.init||(a.who==='you'?-1:b.who==='you'?1:0));
  const B={fight:plan.id,you,foes,foe:foes[0],order,round:1,turn:order[0].who==='you'?'you':'foe',at:0,special:true,dodge:false,mocked:false,shield:false,bonus:false,
    reaction:false,ask:!!ask,incoming:null,over:null,log:[],loot:null};
  B.log.push('Initiative: '+order.map(o=>(o.who==='you'?'you':foes[o.who].name)+' '+o.init).join(', ')+'. '+(B.turn==='you'?'You go first.':foes[order[0].who].name+' goes first.'));
  bump(c,'combatsFought');
  if(B.turn==='foe')runFoes(B,rng,c,0);
  return B;
}
const hasCond=(side,name)=>!!side?.cond?.some(x=>x.name===name);
// fresh: put on yourself during your turn, so the turn it was cast in does not count toward it
function addCond(side,e,fresh=false){
  side.cond??=[];const old=side.cond.find(x=>x.name===e.condition);
  const next={name:e.condition,turns:e.turns|0||1,...(e.perTurnDice?{dice:e.perTurnDice,type:e.perTurnType}:{}),...(fresh?{fresh:true}:{})};
  if(old)Object.assign(old,next,{turns:Math.max(old.turns,next.turns)});else side.cond.push(next);
}
// the end of a side's turn: each condition has one turn less
function tickDown(side){side.cond=(side.cond||[]).filter(x=>x.fresh?(delete x.fresh,true):--x.turns>0)}
function hitRoll(rng,twice,worse){const a=roll(rng,20);if(!twice)return a;const b=roll(rng,20);return worse?Math.min(a,b):Math.max(a,b)}
// damage after the target's resistances (half) and weaknesses (double)
function typed(n,type,{resist=[],vulnerable=[]}={}){if(resist.includes(type))return Math.floor(n/2);if(vulnerable.includes(type))return n*2;return n}
const up=B=>B.foes.filter(f=>f.hp>0);
// aim at the next foe still up when the one you aimed at goes down
function retarget(B){if(B.foe?.hp>0)return;B.foe=up(B)[0]||B.foe}
// a foe going down: counted, and its loot handed over (src/market-library.js lootMob); the bout is won when none is left
function foeDown(B,c,f,src,rng){
  if(f.downed)return;f.downed=true;
  if(c){
    bump(c,'killingBlows');bumpIn(c,'killsByMob',f.id==='gravel'?f.name:mobOf(f.id)?.name||f.name);
    if(src)bumpSource(c,src.kind,src.id,src.name,'kills');
    const mob=mobOf(f.id);
    if(mob&&(mob.defaultGems||mob.defaultInventory.length)){
      const level=lootingLevel(c.stats?.mobsLooted|0),got=lootMob(mob,smashChance(mob.lootDestructionChance,level),rng);
      bump(c,'mobsLooted');
      B.loot??={gems:0,items:[],smashedGems:0,smashed:[]};
      B.loot.gems+=got.gems;B.loot.items.push(...got.items);B.loot.smashedGems+=got.smashedGems;B.loot.smashed.push(...got.smashed);
      if(lootingLevel(c.stats?.mobsLooted|0)>level)B.log.push('Your Looting level is now '+lootingLevel(c.stats.mobsLooted)+'.');
    }
  }
  B.log.push(f.name+(f.id==='gravel'?' drops to one knee and laughs.':' goes down.'));
  if(!up(B).length)endBout(B,c,'won',src);else retarget(B);
}
// the bout's end, counted once: rounds fought, fights survived (still standing: won or yielded), and the final blow
function endBout(B,c,how,src){
  if(B.over)return;B.over=how;B.turn='over';B.incoming=null;if(!c)return;
  bump(c,'roundsFought',B.round);
  if(how!=='lost')bump(c,'combatsSurvived');
  if(how==='won'){
    bump(c,'combatEndingBlows');
    const last=B.foes.length>1?'the last of '+(fightOf(B.fight)?.name||'them'):B.foe.name;
    addMoment(c,'Landed the final blow on '+last+(src?' with '+src.name:''));
    B.log.push('You win.');
  }
}
// worn items that add armor ({id,name}) and how much they add
const armorGear=c=>Object.values(c?.gear||{}).map(id=>gearOf(c,id)).filter(it=>it&&(itemBonus(it).AC|0)>0);
// the foes' turns, from slot 'from' of the initiative order until it is your turn again, or until a hit waits for your reaction
function runFoes(B,rng,c,from){
  for(let k=from;k<B.order.length*2;k++){
    if(B.over)return;
    const slot=B.order[k%B.order.length];
    if(k>=B.order.length&&k%B.order.length===0)B.round++;
    if(slot.who==='you'){startYourTurn(B,rng,c);return}
    const f=B.foes[slot.who];if(f.hp<=0)continue;
    B.at=k;
    if(foeAct(B,rng,c,f)==='wait'){B.turn='react';B.at=k;return}
    if(B.over)return;
  }
}
function startYourTurn(B,rng,c){
  B.turn='you';B.dodge=false;B.slipped=false;B.mocked=false;B.shield=false;B.bonus=false;B.reaction=false;
  if(B.you.hp<=0){endBout(B,c,'lost');B.log.push('You go down in the sand.');return}
  for(const x of B.you.cond||[])if(x.name==='Regenerating'&&x.dice){
    const was=B.you.hp;B.you.hp=Math.min(B.you.max,B.you.hp+rollDice(rng,x.dice));const got=B.you.hp-was;
    if(c&&got){bump(c,'healingDone',got);bump(c,'healingReceived',got)}if(got)B.log.push('You regenerate '+got+'.');
  }
}
// one foe's turn: its conditions, then one attack at you. Returns 'wait' when a hit waits for your reaction.
function foeAct(B,rng,c,f){
  for(const x of f.cond||[])if(x.name==='Burning'&&x.dice){
    const n=Math.max(1,typed(rollDice(rng,x.dice),'Fire',f)),was=f.hp;f.hp=Math.max(0,f.hp-n);if(c)bump(c,'damageDealt',was-f.hp);B.log.push(f.name+' burns for '+(was-f.hp)+'.');
  }
  if(f.hp<=0){foeDown(B,c,f,{kind:'spells',id:'burning-effect',name:'Burning'},rng);return}
  if(hasCond(f,'Stunned')){B.log.push(f.name+' is stunned and loses the turn.');tickDown(f);return}
  const atk=f.attacks?f.attacks[Math.floor(rng()*f.attacks.length)]:null;
  const worse=B.dodge||(B.mocked&&f===B.mockedFoe)||hasCond(f,'Poisoned')||hasCond(f,'Slowed')||hasCond(f,'Frightened');
  const d=hitRoll(rng,worse,true),total=d+(atk?(atk.hitBonus|0)+(f.lvl|0):f.hit),ac=B.you.ac+(B.shield?SHIELD_AC:0);
  const hit=d!==1&&(d===20||total>=ac);
  const swing={foe:B.foes.indexOf(f),d,total,attack:atk?.name||'fists',
    raw:hit?Math.max(1,atk?rollDice(rng,atk.damageDice)+(atk.damageBonus|0)+(d===20?rollDice(rng,atk.damageDice):0):roll(rng,f.die)+f.plus+(d===20?roll(rng,f.die):0)):0,
    type:atk?.damageType||f.damageType};
  if(hit&&B.ask&&!B.reaction&&c){B.incoming=swing;B.log.push(f.name+' '+(atk?atk.name.toLowerCase():'swings')+' at you: '+total+' to hit. Dodge, or take it?');return 'wait'}
  resolveSwing(B,rng,c,f,swing,hit,false);
  tickDown(f);
}
// a swing that hits, after any dodge: armor softens it, and your hit points take the rest
function resolveSwing(B,rng,c,f,sw,hit,reacted){
  const {d,total}=sw;
  // a Dodge action also readies the app's dodge: d20 + Dexterity + Acrobatics rank against the swing's total; meeting it slips the blow
  if(hit&&B.dodge&&c&&!reacted){
    const dodge=d20(rng,c,'DEX')+statMod(c,'DEX')+skillRank(c,'acrobatics');
    if(dodge>=total){hit=false;B.slipped=true;B.log.push('You roll '+dodge+' to dodge against '+total+' and slip the blow.')}
    else B.log.push('You roll '+dodge+' to dodge against '+total+', not enough.');
  }
  if(hit){
    const armor=armorWorn(c),dmg=Math.max(0,typed(sw.raw,sw.type,{resist:armor.resist})-armor.reduction),before=B.you.hp;
    if(c&&dmg<sw.raw){let left=sw.raw-dmg;
      for(const id of Object.values(c.gear||{})){const it=gearOf(c,id),a=it?.armorData;if(!a||left<=0)continue;
        const share=Math.min(left,(a.reduction|0)+((a.resist||[]).includes(sw.type)?Math.ceil(sw.raw/2):0));if(share>0){bumpSource(c,'items',id,itemOf(id).name,'damageAbsorbed',share);left-=share}}}
    B.you.hp=Math.max(0,B.you.hp-dmg);
    B.log.push(f.name+(d===20?' lands a crushing blow':' hits you')+' for '+dmg+(sw.type!=='Basic'?' '+sw.type.toLowerCase():'')+(dmg<sw.raw?' (your armor takes '+(sw.raw-dmg)+')':'')+'.');
    if(c)hpLost(c,{before,after:B.you.hp,max:B.you.max,by:f.name});
  }else if(!B.slipped&&!reacted){
    B.log.push(f.name+' swings and misses'+(B.dodge?' (you dodge)':B.shield?' (your shield flares)':'')+'.');
    // a swing that would have hit without the Shield spell, or without the armor on the crawler's gear, was turned aside by it
    if(c&&d!==1){
      const gear=armorGear(c),gearAc=gear.reduce((a,it)=>a+itemBonus(it).AC,0);
      if(B.shield&&total>=B.you.ac)bumpSource(c,'spells','shield',spellOf('shield').name,'hitsDeflected');
      else if(gearAc&&total>=B.you.ac-gearAc&&total<B.you.ac)for(const it of gear)bumpSource(c,'items',it.id,it.name,'hitsDeflected');
    }
  }
  B.slipped=false;
  if(B.you.hp<=0){endBout(B,c,'lost');B.log.push('You go down in the sand.')}
}
// action: 'attack' | 'special' | 'dodge' | 'yield' | 'cast:<spell id>' | 'use:<item id>' | 'target:<n>' on your turn, or
// 'react:dodge' | 'react:take' while a hit waits for your reaction. Returns false when it cannot be done now.
export function boutAction(B,c,action,rng){
  if(B.over)return false;
  if(B.turn==='react'&&B.incoming){
    if(action!=='react:dodge'&&action!=='react:take')return false;
    const sw=B.incoming,f=B.foes[sw.foe];B.incoming=null;
    if(action==='react:dodge'){
      B.reaction=true;bumpSource(c,'attacks','dodge','Dodge','uses');
      const dodge=d20(rng,c,'DEX')+statMod(c,'DEX')+skillRank(c,'acrobatics'),slipped=dodge>=sw.total;
      B.log.push('You roll '+dodge+' to dodge against '+sw.total+(slipped?' and slip the blow.':', not enough.'));
      resolveSwing(B,rng,c,f,sw,!slipped,true);
    }else resolveSwing(B,rng,c,f,sw,true,true);
    tickDown(f);
    if(!B.over)runFoes(B,rng,c,B.at+1);
    return true;
  }
  if(B.turn!=='you')return false;
  B.you.cond??=[];for(const x of B.foes)x.cond??=[];
  if(action.startsWith?.('target:')){const i=+action.slice(7);if(B.foes[i]?.hp>0){B.foe=B.foes[i];return true}return false}
  retarget(B);
  const job=jobOf(c.job),am=statMod(c,job.atk),bless=hasCond(B.you,'Blessed')?2:0;
  let f=B.foe;
  // what the stats call this move: the plain attack, the trade's special, a spell or an item
  let src={kind:'attacks',id:'attack',name:'Attack'};
  const dealt=(n,type='Basic',to=f)=>{n=typed(n,type,to);const was=to.hp;to.hp=Math.max(0,to.hp-n);const got=was-to.hp;
    bump(c,'damageDealt',got);bumpSource(c,src.kind,src.id,src.name,'hits');bumpSource(c,src.kind,src.id,src.name,'damage',got);bumpSource(c,src.kind,src.id,src.name,'biggestHit',got);
    if(to.hp<=0)foeDown(B,c,to,src,rng);return got};
  const healed=n=>{const was=B.you.hp;B.you.hp=Math.min(B.you.max,B.you.hp+n);const got=B.you.hp-was;
    bump(c,'healingDone',got);bump(c,'healingReceived',got);bumpSource(c,src.kind,src.id,src.name,'healing',got);return got};
  // the worn weapon (src/market-library.js) sets the damage dice, type and weapon type; without one, the trade's own die
  const weapon=weaponOf(c),wd=weapon?.weaponData;
  const wType=wd?.weaponType||weaponTypeOf(c),wRank=weaponRank(c,wType),dmgType=wd?.damageType||'Basic';
  const baseDmg=()=>wd?rollDice(rng,wd.damageDice)+am:roll(rng,job.die)+am;
  const strike=({bonus=0,twice=false,dmg,type=dmgType})=>{
    bonus+=wRank+bless+(wd?.hitDie?rollDice(rng,[wd.hitDie]):0);
    // disadvantage on a stat with no points; a Sneak Strike's second die cancels it out
    const worse=disadvantage(c,job.atk),d=worse&&!twice?hitRoll(rng,true,true):hitRoll(rng,twice&&!worse,false),total=d+am+bonus;
    bumpSource(c,src.kind,src.id,src.name,'uses');
    d20Rolled(c,{d,stat:job.atk,worse:worse&&!twice,boosted:boostedBy(c,job.atk)});
    if(d===20)addMoment(c,'Rolled a natural 20 attacking with '+src.name);
    if(d!==1&&(d===20||total>=f.ac)){
      const raw=Math.max(1,dmg()+(d===20?(wd?rollDice(rng,wd.damageDice):roll(rng,job.die)):0));
      B.log.push('You roll '+d+(am+bonus?' '+fmtMod(am+bonus):'')+' and hit'+(B.foes.length>1?' '+f.name:'')+(d===20?' (critical)':''));
      const n=dealt(raw,type);B.log[B.log.length-(f.hp<=0?2:1)]+=' for '+n+(type!=='Basic'?' '+type.toLowerCase():'')+'.';
      const r=weaponHit(c,wType);if(r)B.log.push('Your '+wType+' rank is now '+r+'.');
      if(weapon&&src.id===weapon.id)onHits(B,c,weapon.onHit,f,rng,(n,t,to)=>dealt(n,type,to));
      return true;
    }
    B.log.push('You roll '+d+(am+bonus?' '+fmtMod(am+bonus):'')+' and miss.');return false;
  };
  const turnDone=()=>{bump(c,'turnsTaken');tickDown(B.you)};
  const endTurn=()=>{if(B.over)return true;turnDone();B.turn='foe';runFoes(B,rng,c,B.order.findIndex(o=>o.who==='you')+1);return true};
  if(action.startsWith?.('cast:')){
    const sp=spellFor(c,action.slice(5));if(!sp||!knowsSpell(c,sp.id))return false;
    const d=sp.spellData,bonusAction=d.actionType==='Bonus Action',cost=manaCost(c,sp.id);
    if((B.you.mana|0)<cost||(bonusAction&&B.bonus))return false;
    if(sp.cost?.mana&&(B.you.mana|0)<cost+sp.cost.mana)return false;
    B.you.mana-=cost+(sp.cost?.mana|0);castSpell(c,sp.id);
    if(sp.cost?.hp){B.you.hp=Math.max(1,B.you.hp-sp.cost.hp);B.log.push(sp.name+' takes '+sp.cost.hp+' HP from you.')}
    src={kind:'spells',id:sp.id,name:sp.name};bumpSource(c,'spells',sp.id,sp.name,'uses');
    castEffect(B,c,sp,rng,{dealt,healed});
    if(bonusAction){B.bonus=true;return true}
    return endTurn();
  }
  if(action.startsWith?.('use:')){
    const id=action.slice(4),it=itemOf(id),i=(c.pack||[]).indexOf(id);
    if(i<0||!it?.abilities?.length||it.equipSlot||B.bonus)return false;
    c.pack.splice(i,1);src={kind:'items',id:it.id,name:it.name};bumpSource(c,'items',it.id,it.name,'uses');
    for(const a of it.abilities.map(abilityOf).filter(Boolean))for(const e of a.effects){
      if(e.type!=='dice')continue;const n=rollDice(rng,e.dice)+(e.flat|0);
      if(e.purpose==='healing'){const got=healed(n);B.log.push('You use '+it.name+' and heal '+got+'.')}
      else{B.log.push('You use '+it.name+' on '+f.name+'.');const got=dealt(n,e.damageType);B.log.push(f.name+' takes '+got+' '+(e.damageType||'Basic').toLowerCase()+' damage.')}
    }
    B.bonus=true;return true;
  }
  if(action==='yield'){endBout(B,c,'yielded');B.log.push('You raise a hand. The crowd boos, kindly.');return true}
  if(action==='dodge'){B.dodge=true;B.log.push('You keep your guard up.')}
  else if(action==='attack'){src={kind:'attacks',id:weapon?.id||'attack',name:weapon?.name||'Attack'};
    if(weapon?.cost?.hp){B.you.hp=Math.max(1,B.you.hp-weapon.cost.hp);B.log.push(weapon.name+' takes '+weapon.cost.hp+' HP from you.')}
    strike({dmg:baseDmg})}
  else if(action.startsWith?.('move:')){
    // a move an upgrade gave the weapon: once a bout unless it is at will; with damage it is a strike, else it is told
    const mv=(weapon?.actions||[])[+action.slice(5)];if(!mv)return false;
    B.used??={};const key='move:'+mv.name;if(mv.uses!=='atWill'&&B.used[key])return false;B.used[key]=true;
    src={kind:'attacks',id:weapon.id,name:weapon.name};
    if(mv.damage)strike({dmg:()=>rollDice(rng,[mv.damage])+am});else B.log.push(mv.name+': '+(mv.text||'done')+'.');
  }
  else if(action==='special'){
    if(!B.special)return false;
    B.special=false;const s=job.special.id;src={kind:'attacks',id:s,name:job.special.name};
    if(s==='haymaker')strike({bonus:-2,dmg:()=>baseDmg()+4});
    else if(s==='sneak')strike({twice:true,dmg:()=>baseDmg()+roll(rng,6)});
    else if(s==='firebolt')strike({dmg:()=>rollN(rng,2,6),type:'Fire'});
    else if(s==='mockery'){if(strike({dmg:()=>roll(rng,6),type:'Emotional'})){B.mocked=true;B.mockedFoe=f}}
    else if(s==='aimed')strike({bonus:3,dmg:()=>roll(rng,10)});
    else if(s==='mend'){const n=Math.max(1,roll(rng,8)+statMod(c,'CON'))+healSkillBonus(c);bumpSource(c,src.kind,src.id,src.name,'uses');healed(n);B.log.push('You mend for '+n+'.')}
  }else return false;
  return endTurn();
}
// an upgrade's on-hit effects (src/market-forge.js): a chance of a condition and/or extra dice on each hit that lands
function onHits(B,c,list,f,rng,dealt){
  for(const e of list||[]){
    if(f.hp<=0||rng()*100>=e.chance)continue;
    if(e.extraDie){const n=dealt(rollDice(rng,[e.extraDie]),undefined,f);B.log.push('The upgrade bites: +'+n+'.')}
    if(e.condition&&f.hp>0){addCond(f,{condition:e.condition,turns:e.turns||1});B.log.push(f.name+' is '+e.condition.toLowerCase()+'.')}
  }
}
// what a spell does, from its spellData: damage that never misses, a spell attack or a save (an Area spell catches every foe still
// up, each making its own save); healing; and a condition on the foe or on you
function castEffect(B,c,sp,rng,{dealt,healed}){
  const d=sp.spellData,heal=d.damageType==='Healing',bless=hasCond(B.you,'Blessed')?2:0;
  const amount=()=>Math.max(1,rollDice(rng,d.damageDice)+(d.flat|0)+(d.addStat?statMod(c,d.addStat):0));
  if(heal){const n=amount()+healSkillBonus(c);healed(n);B.log.push(sp.name+(sp.id==='cure'?': warm light knits you up for ':' heals you for ')+n+'.');return}
  if(d.target==='Self'||d.canTargetSelf&&!d.damageDice){
    if(d.effect?.condition==='Shielded'){B.shield=true;B.log.push('A pane of force hums in front of you (+'+SHIELD_AC+' armor until the next swing).')}
    else if(d.effect){addCond(B.you,d.effect,true);B.log.push(sp.name+': you are '+d.effect.condition.toLowerCase()+' for '+d.effect.turns+' turn'+(d.effect.turns===1?'':'s')+'.')}
    return;
  }
  const targets=d.target==='Area'?up(B):[B.foe];
  // each target saves (or is rolled against) first; then one damage roll for all of them, as in the app
  const res=targets.filter(f=>f.hp>0).map(f=>{
    let lands=true,half=false;
    if(d.attack==='save'){
      const dc=spellDc(c),save=roll(rng,20)+f.save,made=save>=dc;
      if(made){if(d.saveNegates)lands=false;else half=true}
      B.log.push(sp.name+': '+f.name+' rolls '+save+' against '+dc+(made?d.saveNegates?' and shrugs it off.':', half.':'.'));
    }else if(d.attack==='roll'){
      const r=roll(rng,20),total=r+statMod(c,'INT')+bless;lands=r!==1&&(r===20||total>=f.ac);
      d20Rolled(c,{d:r,stat:'INT',worse:false,boosted:boostedBy(c,'INT')});
      B.log.push(sp.name+': you roll '+r+' '+fmtMod(total-r)+(lands?' and hit.':' and miss.'));
    }
    return {f,lands,half};
  });
  const full=d.damageDice?.length&&res.some(x=>x.lands)?amount():0;
  for(const {f,lands,half} of res){
    if(!lands)continue;
    if(full){
      const n=typed(half?Math.floor(full/2):full,d.damageType,f);
      B.log.push(sp.id==='missile'?'Three glowing darts strike '+f.name+' for '+n+'.':sp.id==='burning'?'Flame fans from your hands: '+n+' damage'+(targets.length>1?' to '+f.name:'')+'.':f.name+' takes '+n+' '+(d.damageType||'Basic').toLowerCase()+' damage.');
      dealt(half?Math.floor(full/2):full,d.damageType,f);
    }
    if(f.hp>0)onHits(B,c,sp.onHit,f,rng,(n,t,to)=>dealt(n,d.damageType,to));
    if(d.effect&&!half&&f.hp>0){addCond(f,d.effect);bumpSource(c,'spells',sp.id,sp.name,'conditions');B.log.push(f.name+' is '+d.effect.condition.toLowerCase()+' for '+d.effect.turns+' turn'+(d.effect.turns===1?'':'s')+'.')}
  }
}

/* ---------- spells: Vernon's Library (from the DnD app's spell tomes and its Casting & Mastery rules) ---------- */
// The spells are in the library (src/market-library.js). A tome teaches its spell (never the same spell twice). Casting costs mana;
// every cast counts toward mastery, and each mastery level takes ceil(5% of the base cost) off, as in the app (10, 30, 60 and 100
// casts). Here a spell never costs less than 1 mana. A bonus-action spell does not end your turn (one bonus action a round).
export const SHIELD_AC=5;
export const MASTERY_CASTS=[10,30,60,100];
export const knowsSpell=(c,id)=>!!c.spells&&Object.prototype.hasOwnProperty.call(c.spells,id);
// mana for one bout: more for the trades that fight with Intelligence
export function maxMana(c){
  const L=c.level|0||1;
  return 6+2*(L-1)+2*Math.max(0,statMod(c,'INT'))+(jobOf(c.job).atk==='INT'?4:0);
}
export function masteryOf(c,id){const n=c.spells?.[id]|0;let m=0;for(const t of MASTERY_CASTS)if(n>=t)m++;return m}
export function manaCost(c,id){const sp=spellOf(id);if(!sp)return Infinity;const m=sp.spellData.manaCost;return Math.max(1,m-Math.ceil(m*0.05)*masteryOf(c,id))}
// casts until the next mastery level, or 0 at the top
export function castsToNext(c,id){const n=c.spells?.[id]|0;const t=MASTERY_CASTS.find(x=>x>n);return t?t-n:0}
export const spellDc=c=>8+2+statMod(c,'INT');
// learn from a tome: false when already known or not a spell
export function learnSpell(c,id){if(!spellOf(id)||knowsSpell(c,id))return false;c.spells??={};c.spells[id]=0;return true}
// counts the cast; returns true when it reached a new mastery level
export function castSpell(c,id){const before=masteryOf(c,id);c.spells??={};c.spells[id]=(c.spells[id]|0)+1;return masteryOf(c,id)>before}
// the abilities a crawler has: everyone's actions, the trade's move, and what worn items and known spells link to
export function abilitiesOf(c){
  const out=[...ABILITIES.filter(a=>a.builtIn)],add=(a,from)=>{if(a&&!out.some(x=>x.id===a.id))out.push({...a,from})};
  add(abilityOf(jobOf(c.job).special.id),jobOf(c.job).name);
  for(const id of Object.values(c.gear||{})){const it=gearOf(c,id);for(const aid of it?.abilities||[])add(abilityOf(aid),it.name)
    // moves an upgrade gave the item
    for(const a of it?.actions||[])add({id:'upgrade:'+id+':'+a.name,name:a.name,activation:'Action',uses:a.uses,usesCount:1,description:a.text||(a.damage?diceText([a.damage])+' damage':a.name),effects:[]},it.name)}
  for(const id of c.pack||[]){const it=itemOf(id);if(!it?.equipSlot)for(const aid of it?.abilities||[])add(abilityOf(aid),it.name)}
  return out;
}
