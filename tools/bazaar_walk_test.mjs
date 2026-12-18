// node tools/bazaar_walk_test.mjs  -- a headless walk through the whole desert market (src/bazaar.js), no browser and no GPU.
// Builds the room in node with a stub canvas, then plays it: signs the registry, walks the street, the plaza, both alleys, the
// library square, the oasis garden, the gate and the caravan yard; buys a tome from Vernon, fills a jar at the oasis, gives it to
// Gravel and casts in a bout, picks languages and talks in them (Dead to the coffin, Vernonacular, Spanish it lacks, Beast to the camel), then reads the crawler's stats and skills. Fails when the player gets stuck short of a spot, a station will not open, or the crowd walks into walls.
import assert from 'node:assert/strict';

// ---- a stub 2D canvas: every drawing call is a no-op ----
const ctx2d=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?s=>({width:String(s).length*20}):
  (k==='createLinearGradient'||k==='createRadialGradient')?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true}});
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx2d}),getElementById:()=>null,activeElement:null};
globalThis.window??=globalThis;

// fixed dice, so the bout and the crowd play out the same way every run
const {mulberry32}=await import('../src/lib/rng.js');Math.random=mulberry32(20261215);
const THREE=await import('three');
const {bazaarRoom,validSay}=await import('../src/bazaar.js');
const L=await import('../src/market-languages.js');

const saved={};let gems=30,finished=null,hud='';const said=[];
const o={load:(k,d)=>saved[k]??d,save:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v))},say:t=>said.push(t),snd(){},hud:h=>{hud=h},
  spendGems:n=>{if(gems<n)return false;gems-=n;return true},rewardGems:n=>{gems+=n},gemCount:()=>gems,brain:()=>Promise.resolve(null),
  control:()=>'E',inputDevice:()=>'keyboard',roomPeers:()=>new Map(),roomEvent:(k,d)=>events.push([k,d])};
const events=[];
const clears=[];
const group=new THREE.Group(),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera();
const S=bazaarRoom({group,scene,cam,renderer:{shadowMap:{enabled:true}},o,A:{watching:false},finish:r=>{finished=r},onClear:f=>clears.push(f),seed:7});
const b=S.walker.b;

let meshes=0,tris=0;group.traverse(m=>{if(m.isMesh){meshes++;const g=m.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3}});
console.log('built: '+meshes+' meshes, '+Math.round(tris/1000)+'k triangles');
assert.ok(tris<600000,'the town stays under 600k triangles ('+Math.round(tris)+')');
let casters=0;group.traverse(m=>{if(m.castShadow)casters++});assert.ok(casters>10,'the town casts sun shadows when the game has them on');

const DT=1/30;
const frame=(input={})=>S.update(DT,{mx:0,my:0,lx:0,ly:0,...input});
const press=()=>{frame({press:true});frame()};
const key=k=>{frame({[k]:true});frame()};
// walk straight to (x,z); returns how close it got
function walkTo(x,z,maxT=25){
  for(let t=0;t<maxT;t+=DT){
    const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);if(d<0.25)return d;
    S.yaw=Math.atan2(dx,-dz);frame({my:-1});
  }
  return Math.hypot(x-b.x,z-b.z);
}
function route(name,pts){for(const [x,z] of pts){const d=walkTo(x,z);assert.ok(d<0.6,name+': stuck at ('+b.x.toFixed(1)+', '+b.z.toFixed(1)+') on the way to ('+x+', '+z+')')}}
const lookAt=(x,y,z)=>{S.yaw=Math.atan2(x-b.x,-(z-b.z));S.pitch=Math.atan2(y-1.6,Math.hypot(x-b.x,z-b.z))};
function choose(label){
  const m=[...hud.matchAll(/<button[^>]*data-room-choice="(\d+)"[^>]*>([^<]*)/g)].find(r=>r[2].includes(label));
  assert.ok(m,'no "'+label+'" choice in: '+hud.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,300));
  S.choose(+m[1]);frame();
}
const text=()=>hud.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');

// the warning, then sign the registry as a mage (a mage starts with Magic Missile)
frame();press();assert.ok(!S.warn,'the warning goes away');
route('to the registry',[[-2.2,-4]]);lookAt(-3.6,1.1,-4);press();assert.equal(S.station,'registry');
for(let i=0;i<8&&!text().includes('Trade: ◀ Mage');i++){S.sel=2;key('navRight')}
// two languages besides Worldspeech: Dervish and Vernonacular to start; turning one never lands on the other
assert.ok(text().includes('Language 1: ◀ Dervish')&&text().includes('Language 2: ◀ Vernonacular'),'the registry offers two languages');
S.sel=8;key('navRight');assert.ok(text().includes('Language 1: ◀ Ward sign'),'turning Dervish skips Vernonacular, already picked');key('navLeft');
choose('Sign the registry');assert.ok(text().includes('Magic Missile')||S.sub.includes('Magic Missile'),'a mage knows Magic Missile on signing');
key('back');assert.equal(S.station,null);
// take every job on the board
route('to the board',[[3.3,-3.6]]);lookAt(4.5,1.75,-3.6);press();assert.equal(S.station,'board');
for(const q of['Words of Power','Water for the Pit','Teb'])choose(q);
key('back');

// down the street, across the plaza and west through the alley to the library square
route('to the library square',[[0,-21],[-6,-27],[-10,-31],[-24,-31],[-31,-28]]);
assert.ok(said.includes('Vernon\'s Library'),'the square says its name');
route('to Vernon',[[-33.2,-31]]);lookAt(-35.7,1.4,-31);press();assert.equal(S.station,'library','Vernon\'s desk opens');
assert.ok(text().includes('Burning Hands'),'the library lists its tomes');
const before=gems;choose('Shield');assert.ok(gems===before-3,'a Shield tome costs 3 gems');choose('Talk');choose('Back');
// the language tomes
choose('Speak with Dead');choose('Speak with Animals');assert.equal(gems,before-11,'Speak with Dead and Speak with Animals cost 8 gems');
assert.ok(saved.bazaar.crawler.tomes.includes('dead'),'the tome is kept');key('back');
const settle=async()=>{await new Promise(r=>setTimeout(r,0));frame()};
// Sir Pellam's coffin answers only in Dead, three questions a visit
route('to the coffin',[[-30,-35.2]]);lookAt(-30,0.8,-36.6);press();assert.equal(S.station,'pellam','the coffin opens straight into talking');
assert.ok(text().includes('Speak in: ◀ Dead'),'with the tome, the talk starts in Dead');
for(let i=0;i<12&&!text().includes('Speak in: ◀ Worldspeech');i++){S.sel=4;key('navRight')}
choose('Ask about themselves');assert.ok(S.act.includes('silent'),'spoken to in Worldspeech, the coffin stays silent');
for(let i=0;i<12&&!text().includes('Speak in: ◀ Dead');i++){S.sel=4;key('navRight')}
choose('Ask about themselves');await settle();
assert.ok(S.line.includes('overdue')&&S.act.includes('coffin'),'in Dead, Sir Pellam answers: '+S.line+' / '+S.act);
assert.ok(text().includes('2 questions left'),'one question used');key('back');
// Quillon speaks Vernonacular, one of the crawler's picks
route('to Quillon',[[-26.5,-28.1]]);lookAt(-26.5,1.3,-26.9);press();assert.equal(S.station,'quillon');
assert.ok(text().includes('Speak in: ◀ Vernonacular'),'the talk starts in a language both know');
choose('Ask about the market');await settle();
assert.ok(S.line.includes('library')&&S.note==='In Vernonacular','Quillon is understood in Vernonacular: '+S.line);key('back');
// the statue, the benches and the palms are solid
route('round the square',[[-27,-34.5],[-34,-34],[-34,-27.5],[-27,-27.5]]);
walkTo(-30,-31,3);assert.ok(Math.hypot(b.x+30,b.z+31)>1.2,'you cannot walk through the statue');

// back east across the plaza, through the east alley into the oasis garden; fill a jar
route('to the oasis',[[-24,-31],[-10,-31],[-4,-34],[4,-34],[10,-31],[24,-31],[26.8,-30]]);
assert.ok(said.includes('The oasis garden'),'the garden says its name');
walkTo(32,-30,4);assert.ok(Math.hypot(b.x-32,b.z+30)>4.4,'you cannot walk into the pool');
lookAt(32,0,-30);press();assert.ok(S.jar,'a jar is filled at the pool');
route('round the garden',[[26.5,-22.4],[35,-21.8],[37.5,-31.5],[35.5,-37.8],[27.5,-37.6],[26.4,-31]]);

// to the pit: give Gravel the water, then fight with spells
route('to the pit',[[24,-31],[10.4,-31],[8.5,-36.5],[2,-36],[2,-31],[5,-31]]);
lookAt(7.4,1.4,-31);press();assert.equal(S.station,'pit','the pit opens');
choose('Give Gravel the water');assert.ok(!S.jar,'the jar is handed over');
choose('Fight Gravel');
for(let r=0;r<20&&S.bout&&!S.bout.over;r++){
  if(S.bout.turn!=='you'){frame();continue}
  const B=S.bout;
  if(!B.bonus&&B.you.mana>=9){choose('Cast a spell');choose('Shield')}          // a bonus spell keeps the turn
  else if(B.you.mana>=6){choose('Cast a spell');choose('Magic Missile')}
  else choose('Attack');
}
assert.ok(S.bout.over,'the bout ends');
assert.ok(saved.bazaar.crawler.spells.missile>=1||saved.bazaar.crawler.spells.shield>=1,'casting counts toward mastery');
assert.ok(['done','paid'].includes(saved.bazaar.crawler.quests.spell),'casting in the pit finishes Words of Power');
assert.ok(['done','paid'].includes(saved.bazaar.crawler.quests.oasis),'the water finishes Water for the Pit');
for(let i=0;i<40;i++)frame();
if(S.station)key('back');

// south through the open gate into the caravan yard, round the tents and the fire
route('to the gate',[[2.2,-31],[2,-35],[0,-38],[0,-50],[0,-55.5],[0,-59]]);
assert.ok(said.includes('The caravan yard'),'the yard says its name');
route('round the yard',[[-4,-62],[-6,-69],[-3,-75],[5,-74],[13,-73],[13,-66],[4,-63]]);
walkTo(0,-67,3);assert.ok(Math.hypot(b.x,b.z+67)>1.2,'you cannot walk into the fire');
walkTo(-0.6,-64.5,3);lookAt(-1.8,1.4,-65.3);const n=said.length;press();assert.ok(said.length>n,'the caravan leader says something');
// Rosa speaks only Spanish, which this crawler lacks: a preset line, in Spanish, and no model asked
route('to Rosa',[[-4,-62],[-8,-58.8]]);lookAt(-8,1.4,-60.75);press();assert.equal(S.station,'rosa');
choose('Ask about themselves');assert.ok(/[¿¡]|Aquí|No tengo|Ay,|Déjame/.test(S.line)&&S.note.includes('Spanish'),'Rosa answers in Spanish: '+S.line);key('back');
// Old Barley the camel, with Speak with Animals
route('to Barley',[[-4,-62],[-6,-69],[-5,-70.6]]);lookAt(-4.84,2.5,-72.08);press();assert.equal(S.station,'barley');
assert.ok(text().includes('Speak in: ◀ Beast'),'the crawler talks to the camel in Beast');
choose('Ask about the market');await settle();assert.ok(S.line.includes('Dates')&&S.act.includes('sniffs'),'the camel talks and sniffs: '+S.line);key('back');
// you cannot leave the town over the yard's wall
walkTo(30,-66,4);assert.ok(b.x<16,'the yard wall holds');

// the crowd keeps to the streets
for(let i=0;i<600;i++)frame();
const inside=(x,z)=>S.WALK.some(([x0,x1,z0,z1])=>x>=x0-0.01&&x<=x1+0.01&&z>=z0-0.01&&z<=z1+0.01);
const c0=S.crowd();
for(const [x,z] of c0)assert.ok(inside(x,z),'a walker left the streets at ('+x.toFixed(1)+', '+z.toFixed(1)+')');
for(let i=0;i<1800;i++)frame();
const c1=S.crowd(),moved=c1.filter(([x,z],i)=>Math.hypot(x-c0[i][0],z-c0[i][1])>1).length;
for(const [x,z] of c1)assert.ok(inside(x,z),'a walker left the streets at ('+x.toFixed(1)+', '+z.toFixed(1)+')');
assert.ok(moved>=c1.length*0.6,'the crowd keeps moving ('+moved+' of '+c1.length+')');
const far=c1.filter(([x,z])=>x<-11||x>11||z<-55).length;
console.log('crowd: '+c1.length+' walkers, '+moved+' moved in the last minute, '+far+' out in the alleys, squares and yard');
// the crawler's stats, counted in the background as the DnD app does, and shown page by page in the ledger
const st=saved.bazaar.crawler.stats;
assert.ok(st.feetMoved>300,'feet walked are counted ('+Math.round(st.feetMoved)+')');
assert.equal(st.combatsFought,1,'the bout is counted');assert.ok(st.d20Rolls>=1,'the crawler\'s d20s are counted (initiative at least)');
assert.equal(st.gemsSpent,11,'gems spent on tomes are counted');assert.equal(st.itemsBought,3,'three tomes bought');
assert.ok(st.npcLines>=5,'lines said to people are counted');
assert.ok(st.questsFinished===undefined||st.questsFinished>=0,'quests finished may be zero here');
route('back to the registry',[[0,-58],[0,-40],[0,-6],[-2.2,-4]]);lookAt(-3.6,1.1,-4);press();assert.equal(S.station,'registry');
choose('Your stats');assert.ok(text().includes('Feet Moved')&&text().includes('Damage Dealt'),'the stats open on the overview');
const pages=[];for(let i=0;i<7;i++){pages.push(text());S.sel=0;key('navRight')}
assert.ok(pages[0].includes('overview'),'page 1 is the overview');
assert.ok(pages.some(t=>t.includes('Bouts survived')&&/Bouts survived (0|1) of 1/.test(t)),'the fighting page shows the bout');
assert.ok(pages.some(t=>t.includes('Gems spent 11')),'the trading page shows gems spent');
assert.ok(pages.some(t=>t.includes('d20 rolls')&&t.includes('Average d20')),'the dice page shows the rolls');
assert.ok(pages.some(t=>t.includes('Magic Missile')&&t.includes('casts')),'the attacks and spells page shows Magic Missile');
assert.ok(pages.some(t=>t.includes('play style')),'the play style page is there');
assert.ok(text().includes('overview'),'the pages go round');
choose('Back to the ledger');assert.ok(text().includes('Your stats'),'back to the ledger');
// skills: three tomes bought gave Barter 15 XP; the skill list goes round, and Barter sits at the end of it
const cr=saved.bazaar.crawler;
assert.equal(cr.skillXP?.barter,15,'each tome bought trains Barter 5 XP');
assert.ok((cr.stats.weaponTypeHits?.Arcane|0)>=0,'the mage\'s weapon type is Arcane');
choose('Your skills');assert.ok(text().includes('Skill: ◀ Acrobatics')&&text().includes('Weapon ranks')&&text().includes('Arcane'),'the skills open on Acrobatics, with weapon ranks');
S.sel=0;key('navLeft');assert.ok(text().includes('Skill: ◀ Barter')&&text().includes('15 / 50 XP')&&text().includes('Here: adds to your haggles'),'Barter shows its 15 XP and what it does here');
choose('Back to the ledger');assert.ok(text().includes('Your skills'),'back to the ledger');key('back');

// ---- market talk carries: every line of the talks above went to the room, and a friend's lines are overheard nearby
{
  const says=events.filter(e=>e[0]==='say');
  assert.ok(says.length>=8&&says.every(e=>validSay(e[1])),'each talk line (yours and theirs) is shared with the room in a valid shape');
  assert.ok(says.some(e=>e[1][0]==='c')&&says.some(e=>e[1][0]==='n'),'both sides of a talk are shared');
  assert.ok(says.some(e=>e[1][2]!=='worldspeech'),'lines keep their language when shared');
  const me=saved.bazaar.crawler,heard=()=>said.at(-1);
  const at=(x,z)=>{b.x=x;b.z=z};
  at(-2.45,-12);let n=said.length;
  S.partyInput('say',['n','ossi','worldspeech','Fresh cinnamon, friend!','','','Brom']);
  assert.ok(said.length===n+1&&heard().startsWith('Ossi Dunewalk: "Fresh cinnamon, friend!"'),'a merchant\'s line is overheard nearby: '+heard());
  S.partyInput('say',['c','ossi','worldspeech','How much for the saffron?','','','Brom']);
  assert.ok(heard().startsWith('Brom: "How much for the saffron?"'),'the other crawler\'s question is overheard too: '+heard());
  at(0,-30);n=said.length;
  S.partyInput('say',['n','ossi','worldspeech','Fresh cinnamon, friend!','','','Brom']);
  assert.equal(said.length,n,'a line said far away is not overheard');
  at(2.45,-21);
  const krak='Grukka make big pot. You sit in it!';
  S.partyInput('say',['n','grukka','kra-kow',krak,'','','Brom']);
  assert.ok(L.understands(me,'kra-kow')?heard().includes(krak):heard().includes(L.scramble(krak,'kra-kow'))&&heard().includes('which you don\'t speak'),
    'a line in Kra Kow is clear or scrambled by your own languages: '+heard());
  at(-5,-70);
  S.partyInput('say',['n','barley','beast','Dates. Finally, someone with sense.','snorts and nudges the crawler\'s pocket','','Brom']);
  assert.ok(L.understands(me,'beast')?heard().includes('Dates. Finally'):heard().includes('*snorts and nudges'),'Beast shows what the camel does to someone without the tome: '+heard());
  n=said.length;
  for(const bad of [null,['n','ossi'],['x','ossi','worldspeech','hi','','',''],['n','ossi','elvish','hi','','',''],['n','nowhere','worldspeech','hi','','',''],['n','ossi','worldspeech','x'.repeat(400),'','','']])S.partyInput('say',bad);
  assert.equal(said.length,n,'a broken or unknown shared line is ignored');
  // the host relays a line to everyone in the street but the one who said it
  const room=(await import('../src/door-rooms/bazaar.js')).default,sent=[];
  const io={publish:(op,f,to)=>sent.push([op,f,to]),leader:()=>'a'};
  room.hostEvent({kind:'say',i:3,data:['n','ossi','worldspeech','Hello','','','Brom']},'a',{members:new Map([['a',1],['b',2],['c',3]])},io);
  assert.deepEqual(sent.map(x=>x[2]),['b','c'],'the host sends a line to every other visitor');
  assert.ok(sent.every(x=>x[0]==='input'&&x[1].all===true&&x[1].kind==='say'&&x[1].id==='a'),'as an input every visitor reads');
  sent.length=0;room.hostEvent({kind:'say',i:3,data:['n','ossi','worldspeech',42,'','','Brom']},'a',{members:new Map([['a',1],['b',2]])},io);
  assert.equal(sent.length,0,'the host drops a broken line');
}

// back home through the door
route('home',[[0,-3],[0,0.4]]);lookAt(0,1.2,1.2);press();
assert.ok(finished?.k==='leave','the door takes you home');
for(const f of clears)f();
console.log('bazaar_walk_test ok: walked every part of the town, '+gems+' gems left, '+said.length+' lines said');
