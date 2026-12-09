// The desert market's tabletop rules, brought over from Andrew's DnD app (crawler sheets, loot boxes, talking merchants with a
// persuasion check and a memory, a job board, and turn-based bouts). Pure data and functions: no THREE, no DOM, no game state,
// so tools/bazaar_rules_test.mjs can run them in node. src/bazaar.js is the scene that shows them.
// Every function that rolls takes rng (a ()=>0..1 function, e.g. mulberry32 from src/lib/rng.js) so a test can fix the dice.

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

export function newCrawler(rng,opt={}){
  return {v:1,name:opt.name||randomName(rng),race:opt.race||RACES[Math.floor(rng()*RACES.length)].id,job:opt.job||JOBS[Math.floor(rng()*JOBS.length)].id,
    base:opt.base||rollStats(rng),rerolls:2,level:1,xp:0,gear:{},pack:[],quests:{},npc:{},bouts:{won:0,lost:0},made:false};
}
// the score with the race bonus and gear added
export function stat(c,s){
  let v=(c.base?.[s]||10)+(raceOf(c.race).bonus[s]||0);
  for(const id of Object.values(c.gear||{}))v+=itemOf(id)?.bonus?.[s]||0;
  return v;
}
export const statMod=(c,s)=>mod(stat(c,s));
export function maxHp(c){
  const job=jobOf(c.job),con=statMod(c,'CON');
  return Math.max(1,job.hp+con+(c.level-1)*Math.max(1,Math.ceil(job.hp/2)+con));
}
export function armorClass(c){
  let ac=10+statMod(c,'DEX');
  for(const id of Object.values(c.gear||{}))ac+=itemOf(id)?.bonus?.AC||0;
  return ac;
}
// adds XP and returns how many levels were gained
export function gainXp(c,n){
  c.xp=(c.xp|0)+n;let up=0;
  while(c.level<MAX_LEVEL&&c.xp>=LEVEL_XP[c.level]){c.level++;up++}
  return up;
}

/* ---------- loot boxes (Dirt, Copper, Silver, Gold) ---------- */
export const BOXES=[
  {id:'dirt',name:'Dirt Box',cost:1,color:'#8b4513',items:1,rare:0.04,epic:0},
  {id:'copper',name:'Copper Box',cost:3,color:'#b87333',items:1,rare:0.22,epic:0.03},
  {id:'silver',name:'Silver Box',cost:6,color:'#c0c0c0',items:2,rare:0.4,epic:0.1},
  {id:'gold',name:'Gold Box',cost:12,color:'#ffd700',items:2,rare:0.55,epic:0.3},
];
export const boxOf=id=>BOXES.find(b=>b.id===id)||null;
// slot: one item per slot is worn; bonus: stat points, AC, or gems paid out when opened
export const ITEMS=[
  {id:'pebble',name:'A Lucky Pebble',slot:'trinket',rarity:'common',bonus:{CHA:1},desc:'Smooth, warm, probably lucky.'},
  {id:'sandals',name:'Sand-Worn Sandals',slot:'feet',rarity:'common',bonus:{DEX:1},desc:'Somebody walked a long way in these.'},
  {id:'wrap',name:'Linen Head Wrap',slot:'head',rarity:'common',bonus:{CON:1},desc:'Keeps the sun off and the sand out.'},
  {id:'sash',name:'Merchant\'s Sash',slot:'waist',rarity:'common',bonus:{CHA:1},desc:'Twelve hidden pockets, all empty.'},
  {id:'tinbuckler',name:'Tin Buckler',slot:'arm',rarity:'common',bonus:{AC:1},desc:'Dented in exactly the right places.'},
  {id:'dates',name:'A Sack of Dates',slot:'none',rarity:'common',bonus:{},gems:1,desc:'A fruit seller buys them off you for a gem.'},
  {id:'dustcloak',name:'Dust Cloak',slot:'back',rarity:'rare',bonus:{DEX:1,AC:1},desc:'Hard to see in a sandstorm. Hard to see in general.'},
  {id:'scarab',name:'Brass Scarab Ring',slot:'hand',rarity:'rare',bonus:{INT:2},desc:'Its little legs move when nobody is looking.'},
  {id:'camelbelt',name:'Camel-Hide Belt',slot:'waist',rarity:'rare',bonus:{STR:2},desc:'Smells faintly of camel. Strongly of strength.'},
  {id:'bronzecap',name:'Bronze Cap',slot:'head',rarity:'rare',bonus:{AC:2},desc:'Rings like a bell when hit. Try not to get hit.'},
  {id:'gempouch',name:'Forgotten Gem Pouch',slot:'none',rarity:'rare',bonus:{},gems:4,desc:'Four gems rattle out.'},
  {id:'sunplate',name:'Sun-Gilded Breastplate',slot:'chest',rarity:'epic',bonus:{AC:3,CON:1},desc:'Too shiny to look at directly.'},
  {id:'djinnlamp',name:'A Very Small Lamp',slot:'trinket',rarity:'epic',bonus:{CHA:2,INT:1},desc:'Something inside it sighs when you rub it.'},
  {id:'stormblade',name:'Stormglass Scimitar',slot:'hand',rarity:'epic',bonus:{STR:2,DEX:1},desc:'Hums before a fight.'},
  {id:'treasure',name:'A Caravan\'s Strongbox',slot:'none',rarity:'epic',bonus:{},gems:12,desc:'Twelve gems. Somebody is going to miss this.'},
];
export const itemOf=id=>ITEMS.find(i=>i.id===id)||null;
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];
export function rollLoot(rng,boxId){
  const box=boxOf(boxId);if(!box)return [];
  const out=[];
  for(let i=0;i<box.items;i++){
    const r=rng(),rarity=r<box.epic?'epic':r<box.epic+box.rare?'rare':'common';
    out.push(pick(rng,ITEMS.filter(it=>it.rarity===rarity)).id);
  }
  return out;
}
// what an item is worth when you wear it (to decide whether a new one beats the old)
export const itemScore=it=>it?Object.values(it.bonus||{}).reduce((a,b)=>a+b,0):-1;
// put an opened item where it belongs: gems are paid out, gear is worn when it beats what is in that slot, the rest goes in the pack.
// Returns {gems, worn:true|false}
export function stowItem(c,id){
  const it=itemOf(id);if(!it)return {gems:0,worn:false};
  if(it.gems)return {gems:it.gems,worn:false};
  c.gear??={};c.pack??=[];
  const old=c.gear[it.slot];
  if(itemScore(it)>itemScore(itemOf(old))){if(old)c.pack.push(old);c.gear[it.slot]=id;return {gems:0,worn:true}}
  c.pack.push(id);return {gems:0,worn:false};
}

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
export const feelingOf=(c,id)=>Math.max(-5,Math.min(5,c.npc?.[id]?.feel|0));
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
    const n=mem.chatN|0;mem.chatN=n+1;const line=m.chat[n%m.chat.length];
    if(!mem.chatted){mem.chatted=true;mem.feel=Math.min(5,feel+1)}
    return {line};
  }
  if(action==='haggle'){
    const d=roll(rng,20),bonus=statMod(c,'CHA'),dc=m.dc-feel,total=d+bonus,ok=d===20||(d!==1&&total>=dc);
    mem.haggled++;
    mem.feel=Math.max(-5,Math.min(5,feel+(ok?1:-1)));
    return {line:pick(rng,ok?m.win:m.lose),roll:d,bonus,total,dc,ok,discount:ok?1:0};
  }
  if(action==='secret'){
    if(feel>=3){mem.secret=true;return {line:m.secret,ok:true}}
    return {line:pick(rng,m.deflect),ok:false};
  }
  return {line:'...'};
}

/* ---------- the job board: quests with rewards ---------- */
export const QUESTS=[
  {id:'lamp',name:'Teb\'s Brass Lamp',desc:'Teb set his best lamp down somewhere in the market. Find it and bring it back to him.',gems:2,xp:60},
  {id:'haggle',name:'A Fair Price',desc:'Talk Ossi Dunewalk down on a price.',gems:1,xp:40},
  {id:'pit',name:'Blood in the Sand',desc:'Win a bout in the pit against Gravel.',gems:3,xp:100},
  {id:'secret',name:'Loose Lips',desc:'Get one of the merchants to tell you a secret.',gems:2,xp:80},
];
export const questOf=id=>QUESTS.find(q=>q.id===id)||null;
// a quest's state on the crawler: undefined (not taken), 'taken', 'done' (ready to turn in) or 'paid'
export const questState=(c,id)=>c.quests?.[id];
export function takeQuest(c,id){c.quests??={};if(!c.quests[id]&&questOf(id)){c.quests[id]='taken';return true}return false}
export function completeQuest(c,id){if(c.quests?.[id]==='taken'){c.quests[id]='done';return true}return false}
// returns {gems,xp,levels} or null
export function payQuest(c,id){
  const q=questOf(id);if(!q||c.quests?.[id]!=='done')return null;
  c.quests[id]='paid';
  return {gems:q.gems,xp:q.xp,levels:gainXp(c,q.xp)};
}

/* ---------- a turn-based bout in the pit ---------- */
// The foe scales with the crawler's level. State is plain data, so it can be saved or sent.
export function foeFor(c){
  const L=c.level|0||1;
  return {name:'Gravel',hp:9+L*4,max:9+L*4,ac:11+Math.floor(L/2),hit:2+Math.floor(L/2),die:6,plus:1+Math.floor(L/3)};
}
export function startBout(c,rng){
  const job=jobOf(c.job),you={hp:maxHp(c),max:maxHp(c),ac:armorClass(c)},foe=foeFor(c);
  const mine=roll(rng,20)+statMod(c,'DEX'),theirs=roll(rng,20)+1;
  const B={you,foe,round:1,turn:mine>=theirs?'you':'foe',special:true,dodge:false,mocked:false,over:null,log:[]};
  B.log.push('Initiative: you '+mine+', '+foe.name+' '+theirs+'. '+(B.turn==='you'?'You go first.':foe.name+' goes first.'));
  if(B.turn==='foe')foeTurn(B,rng);
  return B;
}
function hitRoll(rng,twice,worse){const a=roll(rng,20);if(!twice)return a;const b=roll(rng,20);return worse?Math.min(a,b):Math.max(a,b)}
function foeTurn(B,rng){
  if(B.over)return;
  const f=B.foe,d=hitRoll(rng,B.dodge||B.mocked,true),total=d+f.hit;
  if(d!==1&&(d===20||total>=B.you.ac)){
    const dmg=Math.max(1,roll(rng,f.die)+f.plus+(d===20?roll(rng,f.die):0));
    B.you.hp=Math.max(0,B.you.hp-dmg);
    B.log.push(f.name+(d===20?' lands a crushing blow':' hits you')+' for '+dmg+'.');
  }else B.log.push(f.name+' swings and misses'+(B.dodge?' (you dodge)':'')+'.');
  B.dodge=false;B.mocked=false;
  if(B.you.hp<=0){B.over='lost';B.log.push('You go down in the sand.');return}
  B.turn='you';B.round++;
}
// action: 'attack' | 'special' | 'dodge' | 'yield'. Returns false when it is not your turn or the bout is over.
export function boutAction(B,c,action,rng){
  if(B.over||B.turn!=='you')return false;
  const job=jobOf(c.job),f=B.foe,am=statMod(c,job.atk);
  const strike=({bonus=0,twice=false,dmg})=>{
    const d=hitRoll(rng,twice,false),total=d+am+bonus;
    if(d!==1&&(d===20||total>=f.ac)){
      const n=Math.max(1,dmg()+(d===20?roll(rng,job.die):0));
      f.hp=Math.max(0,f.hp-n);
      B.log.push('You roll '+d+(am+bonus?' '+fmtMod(am+bonus):'')+' and hit'+(d===20?' (critical)':'')+' for '+n+'.');
      return true;
    }
    B.log.push('You roll '+d+(am+bonus?' '+fmtMod(am+bonus):'')+' and miss.');return false;
  };
  if(action==='yield'){B.over='yielded';B.log.push('You raise a hand. The crowd boos, kindly.');return true}
  if(action==='dodge'){B.dodge=true;B.log.push('You keep your guard up.')}
  else if(action==='attack')strike({dmg:()=>roll(rng,job.die)+am});
  else if(action==='special'){
    if(!B.special)return false;
    B.special=false;const s=job.special.id;
    if(s==='haymaker')strike({bonus:-2,dmg:()=>roll(rng,job.die)+am+4});
    else if(s==='sneak')strike({twice:true,dmg:()=>roll(rng,job.die)+roll(rng,6)+am});
    else if(s==='firebolt')strike({dmg:()=>rollN(rng,2,6)});
    else if(s==='mockery'){if(strike({dmg:()=>roll(rng,6)}))B.mocked=true}
    else if(s==='aimed')strike({bonus:3,dmg:()=>roll(rng,10)});
    else if(s==='mend'){const n=Math.max(1,roll(rng,8)+statMod(c,'CON'));B.you.hp=Math.min(B.you.max,B.you.hp+n);B.log.push('You mend for '+n+'.')}
  }else return false;
  if(f.hp<=0){B.over='won';B.log.push(f.name+' drops to one knee and laughs. You win.');return true}
  B.turn='foe';foeTurn(B,rng);
  return true;
}
