// node tools/bazaar_walk_test.mjs  -- a headless walk through the whole desert market (src/bazaar.js), no browser and no GPU.
// Builds the room in node with a stub canvas, then plays it: signs the registry, walks the street, the plaza, both alleys, the
// library square, the oasis garden, the gate and the caravan yard; buys a tome from Vernon, fills a jar at the oasis, gives it to
// Gravel and casts in a bout, picks languages and talks in them (Dead to the coffin, Vernonacular, Spanish it lacks, Beast to the camel), then reads the crawler's stats and skills. Fails when the player gets stuck short of a spot, a station will not open, or the crowd walks into walls.
import assert from 'node:assert/strict';

// ---- a stub 2D canvas: every drawing call is a no-op ----
const ctx2d=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?s=>({width:String(s).length*20}):
  k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):(k==='createLinearGradient'||k==='createRadialGradient')?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true}});
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx2d}),getElementById:()=>null,activeElement:null};
globalThis.window??=globalThis;

// fixed dice, so the bout and the crowd play out the same way every run
const {mulberry32}=await import('../src/lib/rng.js');Math.random=mulberry32(20261224);
const THREE=await import('three');
const {bazaarRoom,validSay}=await import('../src/bazaar.js');
const L=await import('../src/market-languages.js');

const saved={};let gems=30,finished=null,hud='',phoneApp=null;const said=[];
const o={load:(k,d)=>saved[k]??d,save:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v))},say:t=>said.push(t),snd(){},hud:h=>{hud=h},
  spendGems:n=>{if(gems<n)return false;gems-=n;return true},rewardGems:n=>{gems+=n},gemCount:()=>gems,brain:()=>Promise.resolve(null),
  control:()=>'E',phoneApp:a=>{phoneApp=a},inputDevice:()=>'keyboard',roomPeers:()=>new Map(),roomEvent:(k,d)=>events.push([k,d])};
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
// the character creator, a step at a time: who you are, your trade, ability points, languages, your story, sign
assert.ok(text().includes('Step 1 of 6')&&text().includes('Folk: ◀'),'the creator starts with who you are');
choose('Next: Your trade');
for(let i=0;i<8&&!text().includes('Trade: ◀ Mage');i++){S.sel=0;key('navRight')}
assert.ok(text().includes('starts knowing Magic Missile'),'the trade step says what a mage starts with');
choose('Next: Ability points');assert.ok(text().includes('ability points spent')||text().includes('left to spend'),'the ability points step');
choose('Next: Languages');
// two languages besides Worldspeech: Dervish and Vernonacular to start; turning one never lands on the other
assert.ok(text().includes('Language 1: ◀ Dervish')&&text().includes('Language 2: ◀ Vernonacular'),'the registry offers two languages');
S.sel=0;key('navRight');assert.ok(text().includes('Language 1: ◀ Ward sign'),'turning Dervish skips Vernonacular, already picked');key('navLeft');
choose('Next: Your story');
S.sel=0;key('navRight');assert.ok(text().includes('Profession: ◀ Bug exterminator'),'a story question cycles its presets');
S.sel=1;key('press');assert.ok(S.typing&&S.writing==='accomplishment','pressing a question writes your own answer');
S.draft='Won a sandcastle contest';S.sendTyped();assert.ok(!S.typing,'the written answer is kept');
choose('Next: Sign');assert.ok(text().includes('Profession: Bug exterminator')&&text().includes('Accomplishment: Won a sandcastle contest'),'the last step shows the story');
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
// type a line to whoever is being talked to (the box stays open after sending)
const tell=words=>{if(!hud.includes('id="bzSay"'))choose('Say something');S.draft=words;S.sendTyped();frame()};
// the rows of the talk panel that are things to say
const offered=()=>{const rows=[...hud.matchAll(/<button[^>]*data-room-choice="\d+"[^>]*>([^<]*)/g)].map(m=>m[1]);return rows.slice(0,rows.indexOf('Ask about the others'))};
// Sir Pellam's coffin answers only in Dead, three questions a visit
route('to the coffin',[[-30,-35.2]]);lookAt(-30,0.8,-36.6);press();assert.equal(S.station,'pellam','the coffin opens straight into talking');
assert.ok(text().includes('Speak in: ◀ Dead'),'with the tome, the talk starts in Dead');
for(let i=0;i<12&&!text().includes('Speak in: ◀ Worldspeech');i++){S.sel=6;key('navRight')}
choose('Ask about themselves');assert.ok(S.act.includes('silent'),'spoken to in Worldspeech, the coffin stays silent');
for(let i=0;i<12&&!text().includes('Speak in: ◀ Dead');i++){S.sel=6;key('navRight')}
choose('Ask about themselves');await settle();
assert.ok(S.line.includes('overdue')&&S.act.includes('coffin'),'in Dead, Sir Pellam answers: '+S.line+' / '+S.act);
assert.ok(text().includes('2 questions left'),'one question used');key('back');
// Quillon speaks Vernonacular, one of the crawler's picks
route('to Quillon',[[-26.5,-28.1]]);lookAt(-26.5,1.3,-26.9);press();assert.equal(S.station,'quillon');
assert.ok(text().includes('Speak in: ◀ Vernonacular'),'the talk starts in a language both know');
assert.equal(offered().length,3,'three things to say are offered: '+offered());
tell('What is this market like?');await settle();
assert.ok(hud.includes('id="bzSay"'),'the box stays open after sending');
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
// the animals: three camels and two donkeys in the yard, a flock on the oasis grass that keeps out of the water and out of your way
const zoo=S.animals(),count=id=>zoo.filter(a=>a.id===id).length;
assert.deepEqual([count('camel'),count('donkey'),count('sheep')],[3,2,6],'three camels, two donkeys and six sheep');
for(const a of zoo.filter(a=>a.id==='sheep')){
  assert.ok(Math.hypot(a.x-32,a.z+30)>4.6,'a sheep stays out of the pool');
  assert.ok(a.x>24&&a.x<40&&a.z>-40&&a.z<-20,'a sheep stays in the garden');
}
assert.ok(zoo.filter(a=>a.id!=='sheep'&&Math.hypot(a.x-b.x,a.z-b.z)>40).every(a=>!a.shown)&&zoo.some(a=>!a.shown),'animals out of sight past 40 m are not drawn');
{const sh=S.animals().filter(a=>a.id==='sheep').sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z))[0];
  walkTo(sh.x,sh.z,4);const near=S.animals().filter(a=>a.id==='sheep').map(a=>Math.hypot(a.x-b.x,a.z-b.z));
  assert.ok(Math.min(...near)>0.7,'the sheep step out of your way ('+Math.min(...near).toFixed(2)+' m)');}

// to the pit: give Gravel the water, then fight with spells
route('to the pit',[[24,-31],[10.4,-31],[8.5,-36.5],[2,-36],[2,-31],[5,-31]]);
lookAt(7.4,1.4,-31);press();assert.equal(S.station,'pit','the pit opens');
choose('Give Gravel the water');assert.ok(!S.jar,'the jar is handed over');
choose('Fight Gravel');
for(let r=0;r<20&&S.bout&&!S.bout.over;r++){
  if(S.bout.turn==='react'){choose(r%2?'Dodge':'Take the hit');continue}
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
assert.ok(S.animals().filter(a=>a.id!=='sheep').every(a=>a.shown),'the camels and donkeys are there in the yard');
walkTo(0,-67,3);assert.ok(Math.hypot(b.x,b.z+67)>1.2,'you cannot walk into the fire');
// the Storyteller by the fire makes an episode from a prompt; with no Dungeon AI here, the caravan master tells one from memory
walkTo(-1.2,-66.2,3);lookAt(-1.8,1.5,-65.3);press();assert.equal(S.station,'story','the caravan master tells stories');
assert.ok(text().includes('Tell me a story about')&&text().includes('Surprise me'),'the Storyteller asks what story you want');
// the place tool answers (the other tools stay quiet, so their parts are ready-made); the Fabricator builds a stand-in box
o.brain=(path,q)=>Promise.resolve(path==='/forge'&&q?.task==='place'?{sky:'bloodmoon',size:'medium',shape:'round',theme:'crypt',description:'A ring of tombstones under a red moon.',
  props:[{id:'statue',count:2},{id:'candle',count:4}],creatures:[{id:'sdf-shade',count:2},{id:'fox',count:1}],fabricate:[{prompt:'a cracked bronze bell',count:1}]}:null);
const fabbed=[];o.fabricatorReady=()=>true;o.fabricateProp=async p=>{fabbed.push(p);return {mesh:new THREE.Mesh(new THREE.BoxGeometry(1,1,1)),scale:1}};
choose('Tell me a story about');S.typing=true;S.draft='a ghost that haunts the old tomb under the library';S.sendTyped();frame();
assert.ok(text().includes('Planning the episode'),'the steps show while it is made: '+text().slice(0,200));
for(let i=0;i<10&&!S.episode().ep;i++)await settle();
const E=S.episode().ep;
assert.ok(E&&E.title==='The Restless Tomb','a tomb story from the prompt: '+E?.title);
assert.equal(E.npcs.length,2,'two people come with the caravan');assert.ok(text().includes(E.title)&&text().includes('Widow Marrow'),'the Storyteller tells it');
assert.equal(saved.bazaar.crawler.quests['ep-quest'],'taken','the Storyteller hands you the job');
assert.ok(saved.bazaar.episode&&saved.bazaar.episode.title===E.title,'the episode is saved');
// the narrator opens the story from its script (the AI is quiet for it here) and sends you to the first person
await settle();
assert.ok(S.narrator().line.includes('Widow Marrow')&&S.narrator().line.includes('caravan yard')&&S.narrator().from==='script','the narrator opens the story and points the way: '+S.narrator().line);
assert.ok(hud.includes('bz-narr')&&hud.includes('Narrator'),'its line shows on screen');
choose('Read the script');assert.ok(text().includes('Opening')&&text().includes('If you lose in the pit')&&text().includes('The end')&&text().includes('Go into'),'the Storyteller shows the whole script: '+text().slice(0,300));
choose('Back to the story');choose('Narrator: on');assert.equal(saved.bazaar.narrator,false,'the narrator can be turned off');choose('Narrator: off');assert.equal(saved.bazaar.narrator,true,'and on again');
key('back');
// its first person stands in the yard and talks
const n1=S.episode().npcs[0];route('to '+E.npcs[0].name,[[n1.p.x+Math.sin(n1.p.face)*1.1,n1.p.z+Math.cos(n1.p.face)*1.1]]);lookAt(n1.p.x,1.4,n1.p.z);press();
assert.equal(S.station,'ep1','the episode\'s first person can be talked to');assert.ok(S.line.length>5,'they say hello');
assert.equal(offered().length,3);S.choose(0);await settle();assert.ok(S.sub.startsWith('You: ')&&S.line.length>5,'and answer what is picked: '+S.line);
tell('Tell me about yourself.');await settle();assert.ok(S.line.includes(E.npcs[0].name)||S.line.includes(E.npcs[0].story.split('.')[0]),'and tell of themselves: '+S.line);key('back');
assert.ok(saved.bazaar.crawler.questSteps['ep-quest'].includes('s0'),'talking to them ticks the first step');
await settle();assert.ok(S.narrator().line.includes('blue tent'),'the narrator says what they told you and sends you to the blue tent: '+S.narrator().line);
// the blue tent leads to the episode's place, built far out in the dunes, and its door leads back
route('to the blue tent',[[6,-67.5],[7.6,-68.4]]);press();
assert.ok(S.episode().build&&b.x>500,'you step into the place ('+b.x.toFixed(1)+')');
for(let i=0;i<40&&!S.episode().build.fab.length;i++)await settle();
const P=S.episode().build;
assert.ok(P.done&&P.creatures.length===3,'the mob catalog\'s creatures wander the place ('+P.creatures.length+')');
assert.equal(P.build.info.shape,'round');assert.ok(P.build.info.w>=13&&P.build.info.w<=19,'a medium place is 13 to 19 m across ('+P.build.info.w+')');
assert.ok(fabbed[0]==='a cracked bronze bell'&&P.fab.length===1,'the Fabricator builds the custom prop');
assert.ok(P.sky&&P.sky.mesh.visible&&scene.fog.color.getHex()===0x2a0a10,'the blood moon sky and its fog replace the market\'s');
const at0=P.creatures.map(c=>[c.x,c.z]);for(let i=0;i<180;i++)frame();assert.ok(P.creatures.some((c,i)=>Math.hypot(c.x-at0[i][0],c.z-at0[i][1])>0.3),'they move');
assert.ok(saved.bazaar.crawler.questSteps['ep-quest'].includes('s1'),'visiting the place ticks a step');
assert.ok(S.narrator().line.includes('fighting pit'),'and inside, it sends you to the pit: '+S.narrator().line);
for(let i=0;i<60;i++)frame({my:-1});assert.ok(b.x>500,'the place holds you in');
const ex=S.episode().build.build.info.exit;S.yaw=0;walkTo(600+ex.x,ex.z-0.4,6);press();
assert.ok(b.x<20&&b.z<-60,'its door leads back to the yard ('+b.x.toFixed(1)+', '+b.z.toFixed(1)+')');
assert.ok(!P.sky.mesh.visible&&scene.fog.color.getHex()===0xeccfa0,'the market\'s sky comes back');
// a minute in the yard without moving the story on: the narrator steers you to the next step
{const n0=S.narrator().nudges;for(let i=0;i<30*63;i++)frame();await settle();
  assert.ok(S.narrator().nudges===n0+1&&S.narrator().line.includes('fighting pit'),'a lost crawler is pointed to the pit: '+S.narrator().line);}
// plan mode: the plan first, a change in your own words, then the build
route('back to the Storyteller',[[4,-63],[-1.2,-66.2]]);lookAt(-1.8,1.5,-65.3);press();assert.equal(S.station,'story');
choose('Start a new story');choose('Plan one with me');S.typing=true;S.draft='bandits on the dune road';S.sendTyped();frame();
for(let i=0;i<10&&!S.episode().plan;i++)await settle();
assert.ok(S.episode().plan&&text().includes('The people:')&&text().includes('Build this episode'),'the plan shows: '+text().slice(0,160));
choose('Change something');S.typing=true;S.draft='make it huge, at night';S.sendTyped();frame();
for(let i=0;i<10&&S.episode().planning;i++)await settle();
assert.ok(text().includes('Huge, starry night'),'the change shows in the plan: '+text().slice(0,400));
choose('Build this episode');for(let i=0;i<10&&!(S.episode().ep&&!S.episode().making);i++)await settle();
assert.ok(S.episode().ep.place.size==='huge'&&S.episode().ep.place.sky==='night'&&!S.episode().plan,'the episode is built from the plan');
assert.ok(saved.bazaar.plan===null,'and the plan is put away');key('back');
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
assert.ok(text().includes('Crawler app on your P.H.O.N.E.'),'the ledger points to the phone');key('back');
// the Crawler app on the P.H.O.N.E.: the sheet, gear, spells, abilities, skills, stats and the libraries (market only)
assert.ok(phoneApp&&phoneApp.label==='Crawler','the market gives the phone its Crawler app');
const app=a=>{if(a)phoneApp.act(a);return phoneApp.render().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')};
assert.ok(app().includes('Hit points')&&app().includes('Skill XP to spend'),'the app opens on the sheet');
assert.ok(app('page:gear').includes('Worn')&&app().includes('Pack'),'the gear page');
assert.ok(app('page:spells').includes('Magic Missile')&&app().includes('Never misses'),'the spells page shows what Magic Missile does');
assert.ok(app('page:abilities').includes('Dodge')&&app().includes('Firebolt'),'the abilities page: everyone\'s actions and the trade\'s move');
const pages=[];app('page:stats');for(let i=0;i<7;i++){pages.push(app());app('stat:1')}
assert.ok(pages[0].includes('Feet Moved')&&pages[0].includes('Damage Dealt'),'stats open on the overview');
assert.ok(pages.some(t=>/Bouts survived (0|1) of 1/.test(t)),'the fighting page shows the bout');
assert.ok(pages.some(t=>t.includes('Gems spent 11')),'the trading page shows gems spent');
assert.ok(pages.some(t=>t.includes('Magic Missile')&&t.includes('casts')),'the attacks and spells page shows Magic Missile');
// skills: three tomes bought gave Barter 15 XP; Barter sits at the end of the list
const cr=saved.bazaar.crawler;
assert.equal(cr.skillXP?.barter,15,'each tome bought trains Barter 5 XP');
assert.ok(app('page:skills').includes('Acrobatics')&&app().includes('Weapon ranks')&&app().includes('Arcane'),'the skills page opens on Acrobatics, with weapon ranks');
assert.ok(app('skill:-1').includes('Barter')&&app().includes('15 / 50 XP')&&app().includes('Here: adds to your haggles'),'Barter shows its 15 XP and what it does here');
// quests: the steps done, and the rewards claimed from the phone once a job is done
const qp=app('page:quests');
assert.ok(qp.includes('Ask the narrator what to do'),'the Quests page can ask the narrator');
app('narrator');for(let i=0;i<3;i++)await settle();assert.ok(/Talk to|caravan yard/.test(app()),'the narrator answers on the phone: '+app().slice(0,400));
assert.ok(qp.includes('Words of Power')&&qp.includes('✓ Cast it in the pit')&&qp.includes('✓ Bring it to Gravel'),'the quests page shows the steps done: '+qp.slice(0,300));
const claim=phoneApp.render().match(/data-act="(claim:spell:[^"]+)"(?![^>]*disabled)/);
assert.ok(claim,'a done job offers its rewards');
const packBefore=saved.bazaar.crawler.pack.length+Object.keys(saved.bazaar.crawler.gear).length;
assert.ok(app(claim[1]).includes('Claimed'),'claiming marks the reward');
assert.ok(saved.bazaar.crawler.pack.length+Object.keys(saved.bazaar.crawler.gear).length===packBefore+1,'the reward goes to the crawler');
// the libraries show what this crawler has come across (the app's Encountered mode)
assert.ok(/\d+ of \d+ found/.test(app('page:library')),'the items library counts what has been found');
assert.ok(!app().includes('Stormglass Scimitar'),'an item never seen stays off the list');
assert.ok(app('lib:spells').includes('Searing Brand')&&app().includes('Magic Missile'),'tomes seen on Vernon\'s shelf are listed');
assert.ok(app('lib:mobs').includes('Gravel')&&app().includes('Glass Scorpion'),'Gravel, fought, and the caged beasts, seen');
assert.ok(app('lib:abilities').includes('Use Item'),'abilities are rules everyone can read');
assert.ok(app('page:sheet').includes('Story')&&app().includes('Won a sandcastle contest'),'the sheet shows the story');

// Gossip: Gravel saw the bout and it is news; Ossi passes something on when asked (or keeps it to herself on a poor roll);
// her profile and the web of who knows whom fill in; the People page on the phone shows the web
const G=saved.bazaar.gossip;
assert.ok(Object.values(G.news).some(n=>/in the pit/.test(n.t))&&G.knows.gravel?.length,'Gravel saw the bout, and it is news');
assert.ok(G.met.gravel>=1&&G.met.vernon>=1,'meeting people counts toward their profiles');
route('to Ossi',[[0,-11],[-2.2,-11]]);lookAt(-3.9,1.4,-11);press();assert.equal(S.station,'ossi','Ossi\'s stall opens');
choose('Talk…');choose('Ask for gossip');await settle();
assert.ok(/told me|Have you heard|Nothing new/.test(S.line)||/keeps it to themselves/.test(S.sub),'Ossi answers when asked for gossip: '+S.line+' / '+S.sub);
choose('Their profile');assert.ok(text().includes('Ossi Dunewalk')&&text().includes('met 1 time')&&hud.includes('<svg'),'her profile shows, with her part of the web');
key('back');key('back');
const pp=app('page:people');
assert.ok(phoneApp.render().includes('<svg')&&pp.includes('Gravel')&&pp.includes('Vernon'),'the People page draws the web of everyone met');
assert.ok(app('person:gravel').includes('the huge, gentle pit fighter'),'a profile opens on the People page');
for(let i=0;i<3;i++){S.t+=41;frame()}
assert.ok(saved.bazaar.gossip.round>=3,'gossip goes round while you are in the market');

// Reputation: gifts and trouble at the stalls (fixed dice both ways), the alms bowl, the Watch, posters, a chase and a fine
const at=(x,z)=>{if(S.station)key('back');b.x=x;b.z=z;frame()};
const stall=(x,z,tx,tz)=>{at(x,z);lookAt(tx,1.4,tz);press()};
const R=()=>saved.bazaar.rep,W=()=>S.watch(),score=()=>W().rep.score('crawler');
gems=60;
stall(-2.2,-11,-3.9,-11);assert.equal(S.station,'ossi');
choose('Give a gift');assert.equal(gems,59,'a gift costs a gem');assert.ok(R().deeds.some(d=>d.k==='charity'&&d.to==='ossi'),'and is charity to Ossi');
choose('Give a gift');assert.equal(gems,59,'not again so soon');
choose('Make trouble');assert.ok(text().includes('Steal something')&&text().includes('Rough them up'),'the trouble submenu');
S.rig(20);choose('Steal something');assert.ok(gems>59&&gems<=62,'a good roll takes 1 to 3 gems ('+gems+')');
const theft=R().deeds.find(d=>d.k==='steal'&&d.to==='ossi');assert.ok(theft&&theft.open&&text().includes('Nobody seems to notice'),'nobody saw it');
choose('Make trouble');choose('Steal something');assert.equal(R().deeds.filter(d=>d.k==='steal'&&d.to==='ossi').length,1,'once only');
key('back');stall(2.2,-15,3.9,-15);assert.equal(S.station,'teb');
{const had=gems,feel=saved.bazaar.crawler.npc.teb.feel;choose('Make trouble');S.rig(1);choose('Steal something');
  assert.ok(gems===had&&text().includes('You get nothing'),'a bad roll gets nothing');
  const d=R().deeds.findLast(x=>x.k==='steal'&&x.to==='teb');assert.ok(d&&!d.open&&d.reach>0,'and Teb saw it');
  assert.ok(saved.bazaar.crawler.npc.teb.feel<feel,'and thinks much less of you');}
stall(-2.2,-18.4,-3.6,-18.4);assert.equal(S.station,'boxes');
{const had=gems;choose('Make trouble');S.rig(20);choose('Rough them up');assert.ok(gems>=had+2&&gems<=had+4,'roughing up takes 2 to 4 gems');
  assert.ok(R().deeds.some(x=>x.k==='rob'&&x.to==='ketch'&&x.reach>0),'and it is always seen');}
assert.ok(saved.bazaar.trouble.ketch.rough>0&&saved.bazaar.trouble.ossi.gift>0,'the times are kept, so leaving and coming back does not reset them');
key('back');assert.equal(S.station,null);
// the alms bowl
{const had=gems;at(-1.75,-28.8);lookAt(-1.75,0.6,-29.6);press();assert.equal(S.station,'alms','the alms bowl opens');
  choose('Give 1 gem');choose('Give 3 gems');assert.equal(gems,had-4);assert.ok(R().deeds.some(d=>d.k==='help'),'three gems are help too');key('back');}
// Dorrin walks the whole of his round without getting caught on anything
{at(20,-31);const {ROUND}=await import('../src/market-watch.js'),seen=new Set(),d=W().dorrin;
  for(let i=0;i<30*120;i++){frame();ROUND.forEach(([x,z],k)=>{if(Math.hypot(d.x-x,d.z-z)<0.6)seen.add(k)})}
  assert.equal(seen.size,ROUND.length,'Dorrin reaches every corner of his round ('+[...seen]+')');}
// wanted: the posters go up on all four walls
for(const to of['sabra','dorrin'])W().deed({kind:'hurt',to,witnesses:['sabra','dorrin']});
assert.ok(W().rep.wanted('crawler')>=2,'wanted');
assert.equal(W().posters.sheets.filter(m=>m.visible).length,4,'four posters go up');
assert.ok(W().posters.text.includes('WANTED: '+saved.bazaar.crawler.name)&&W().posters.text.includes('assault'),'with the name and the crimes: '+W().posters.text);
assert.ok(said.some(t=>/You are wanted|enemy of the state/.test(t)),'and you are told');
// escaping: Dorrin recognizes you and gives up when you are far away
const near=()=>{const d=W().dorrin;if(S.station)key('back');b.x=d.x;b.z=d.z+(d.z<-4?3:-3);};
const untilChase=()=>{S.since=S.t-6;for(let i=0;i<30*90&&!W().guards.chase;i++){if(!(i%60))near();frame()}assert.ok(W().guards.chase,'a guard recognizes you and gives chase')};
W().guards.calm=0;untilChase();
at(32,-37);for(let i=0;i<30;i++)frame();assert.ok(!W().guards.chase&&said.includes('Dorrin has lost sight of you.'),'far enough and he loses you');
assert.ok(W().rep.bounty('crawler')>0,'the bounty stays');
// caught: stand still and he takes the fine and walks you to the post
W().guards.calm=0;W().guards.trail=[];W().dorrin.x=-1.2;W().dorrin.z=-12;
{untilChase();const owed=W().rep.bounty('crawler'),had=gems;
  for(let i=0;i<30*12&&W().guards.chase;i++)frame();
  assert.ok(!W().guards.chase&&W().rep.bounty('crawler')===0,'caught, and the bounty is cleared');
  assert.equal(gems,Math.max(0,had-owed),'the fine comes out of the purse');
  assert.ok(Math.hypot(b.x-7.4,b.z+26.1)<0.5,'set down by the Watch post ('+b.x.toFixed(1)+', '+b.z.toFixed(1)+')');
  assert.equal(W().posters.sheets.filter(m=>m.visible).length,0,'and the posters come down');}
// read and tear down a poster, then pay at the post
for(const to of['sabra','dorrin'])W().deed({kind:'rob',to,witnesses:['sabra']});
S.since=S.t;at(2.9,-5.8);lookAt(4.41,1.6,-5.8);press();assert.ok(said.at(-1).includes('WANTED'),'a poster reads aloud: '+said.at(-1));
press();assert.equal(W().posters.sheets.filter(m=>m.visible).length,3,'use again tears it down');
stall(7.4,-25.4,7.4,-23.5);assert.equal(S.station,'sabra','the captain at her post');
choose('Ask what the Watch knows');assert.ok(text().includes('Bounty: '+W().rep.bounty('crawler')+' gems'),'she says what is on the ledger');
{const owed=W().rep.bounty('crawler');gems=owed+5;choose('Pay the fine');assert.ok(gems===5&&W().rep.bounty('crawler')===0,'the fine is paid');}
assert.equal(W().posters.sheets.filter(m=>m.visible).length,0,'no bounty, no posters');
gems=20;if(score()<0){const was=score();choose('Make amends');assert.ok(gems===17&&score()>=was,'amends cost 3 gems');}
key('back');
// a hated crawler is turned away, and can still give gifts
W().rep.R.score.crawler=-90;stall(-33.2,-31,-35.7,-31);assert.equal(S.station,'library');
assert.ok(text().includes('your kind of trouble'),'Vernon will not sell to the hated');key('back');
// the phone says where you stand
{const p=app('page:people');assert.ok(p.includes('Your standing: hated')&&p.includes('The Market Watch')&&p.includes('The Stallholders'),'the People page: '+p.slice(0,300));
  assert.ok(app('person:gravel').includes('Standing:'),'and each profile shows their standing');}
W().rep.R.score.crawler=0;at(0,-6);

// one haggle a merchant in ten minutes
{stall(-2.45,-11,-3.9,-11);assert.equal(S.station,'ossi');const tries=()=>saved.bazaar.crawler.stats.haggles|0,was=tries();
  choose('Haggle');assert.equal(tries(),was+1);choose('Haggle');assert.ok(tries()===was+1&&S.sub.includes('so soon'),'too soon: '+S.sub);
  assert.ok(Number.isFinite(saved.bazaar.trouble.ossi.haggle),'and the time is saved');key('back');}
// the pit's beasts pay a won bout only, eight gems a visit in all
{stall(5.7,-31,7.4,-31);assert.equal(S.station,'pit');const had=gems;
  choose('Fight Two Sand Rats');while(S.bout.turn==='react')choose('Take the hit');choose('Yield');assert.equal(gems,had,'nothing for a bout given up');
  for(let n=0;n<12;n++){choose('Fight Two Sand Rats');S.bout.you.hp=S.bout.you.max=999;
    for(let i=0;i<80&&!S.bout.over;i++){for(const f of S.bout.foes)if(f.hp>1)f.hp=1;choose(S.bout.turn==='react'?'Take the hit':'Attack')}
    assert.equal(S.bout.over,'won')}
  assert.equal(gems-had,8,'twelve won bouts, eight gems');assert.ok(S.bout.lootSaid.includes('purse is dry'),'and it says so: '+S.bout.lootSaid);key('back');}
// a new crawler: nothing of the old one's, their bounty least of all
{W().deed({kind:'rob',to:'sabra',witnesses:['sabra']});assert.ok(W().rep.bounty('crawler')>0);
  stall(-2.45,-4,-3.6,-4);assert.equal(S.station,'registry');choose('Start a new crawler');choose('Really start over');
  const c=saved.bazaar.crawler;assert.ok(!c.made&&!c.tomes&&!c.questSteps&&!c.discoveries&&!c.backstory&&!Object.keys(c.quests).length,'a clean page: '+Object.keys(c).join());
  assert.ok(W().rep.bounty('crawler')===0&&W().rep.score('crawler')===0&&!saved.bazaar.rep.deeds.some(d=>d.by==='crawler'),'no bounty or standing follows the new name');
  assert.ok(!Object.values(saved.bazaar.gossip.news).some(n=>n.a==='crawler'),'nor the talk about the old one');key('back');}

// back home through the door
route('home',[[0,-3],[0,0.4]]);lookAt(0,1.2,1.2);press();
assert.ok(finished?.k==='leave','the door takes you home');
for(const f of clears)f();
// a street built ahead of time, and the crawler has been to Aritor since (docs/aritor-bag.md): what they put on there is still on them, and saved so
{
  saved.crawler={...saved.crawler,quests:{pit:'taken'},questSteps:{pit:['fight','win']}};
  const g=new THREE.Group(),off=[],D=bazaarRoom({group:g,scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(),renderer:{shadowMap:{enabled:true}},o,A:{watching:false},finish(){},onClear:f=>off.push(f),seed:7});
  // (another record than the one the street was built with)
  saved.crawler=JSON.parse(JSON.stringify({...saved.crawler,gear:{...saved.crawler.gear,weapon:'ari-sword'},pack:[...(saved.crawler.pack||[]),'ari-coat']}));const name=saved.crawler.name;
  for(let i=0;i<4;i++)D.update(DT,{mx:0,my:0,lx:0,ly:0});
  assert.ok(saved.crawler.gear.weapon==='ari-sword'&&saved.crawler.pack.includes('ari-coat')&&saved.bazaar.crawler.gear.weapon==='ari-sword'&&saved.crawler.name===name,'gear from Aritor is kept by a street built before it');
  assert.equal(saved.crawler.quests.pit,'done','a job left fully ticked by an old crawler can be collected');
  for(const f of off)f();
}
console.log('bazaar_walk_test ok: walked every part of the town, '+gems+' gems left, '+said.length+' lines said');
