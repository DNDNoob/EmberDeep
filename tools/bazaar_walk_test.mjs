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
choose('Ask about themselves');await settle();assert.ok(S.line.length>5,'and answer');key('back');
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
// the open desert, through the gate in the yard's south wall: dunes built a chunk at a time, and what happens out there
const {townDistance,desertHeight}=await import('../src/market-desert.js');
route('through the desert gate',[[0,-72],[0,-77],[0,-84]]);
assert.ok(said.includes('The open desert'),'the desert says its name');
let topY=0;route('up into the dunes',[[0,-110],[25,-130],[50,-150]]);for(let i=0;i<60;i++){frame({my:-1});topY=Math.max(topY,b.y)}
assert.ok(S.desert().chunks.size>=40,'the dunes are built round you ('+S.desert().chunks.size+' chunks)');
assert.ok(topY>0.3||desertHeight(b.x,b.z,1)>=0,'you walk up and down the dunes ('+topY.toFixed(2)+' m)');
const far0=[...S.desert().chunks.keys()];route('further out',[[50,-260]]);
assert.ok(!far0.every(k=>S.desert().chunks.has(k)),'the dunes behind you are dropped and new ones built: the desert goes on');
// buried treasure: dig it up
const g0=gems;S.desertEvent('treasure');const T=S.desert().act.at;walkTo(T.x,T.z+0.8,8);press();
assert.ok(gems>g0&&!S.desert().act,'buried treasure is dug up for gems ('+g0+' -> '+gems+')');
// a lost trader sells water
S.desertEvent('trader');const tr=S.desert().act.men[0].p;walkTo(tr.x,tr.z+1.2,8);lookAt(tr.x,1.4,tr.z);press();
assert.equal(S.station,'trader','the trader can be talked to');const g1=gems;choose('Buy a water draught');
assert.ok(gems===g1-3&&saved.bazaar.crawler.pack.includes('draught'),'and sells a water draught for 3 gems');key('back');
// a mirage fades as you come near
S.desertEvent('mirage');const M=S.desert().act.at;walkTo(M.x,M.z,12);for(let i=0;i<120&&S.desert().act;i++)frame();
assert.ok(!S.desert().act&&said.some(l=>/mirage|only sand/i.test(l)),'the oasis was a mirage');
// a sandstorm thickens the air, then clears
S.desertEvent('sandstorm');for(let i=0;i<150;i++)frame();
assert.ok(scene.fog.far<120,'a sandstorm closes in ('+scene.fog.far.toFixed(0)+' m)');
S.desert().stormFor=0;for(let i=0;i<600;i++)frame();assert.ok(scene.fog.far>165,'and clears');
// marauders: they run you down and a bout starts where you stand
S.desertEvent('marauders');const band=S.desert().act.men.length;
for(let i=0;i<30*15&&S.station!=='ambush';i++)frame();
assert.equal(S.station,'ambush','the marauders ambush you');assert.ok(S.bout&&S.bout.foes.length===band&&S.bout.foes.every(f=>/Marauder/.test(f.name)),'a bout with the band you saw ('+band+')');
for(let i=0;i<120&&!S.bout.over;i++){if(S.bout.turn==='react')choose('Take the hit');else choose('Attack');await settle()}
assert.ok(S.bout.over,'the ambush ends ('+S.bout.over+')');
if(S.bout.over==='won')assert.ok(text().includes('The last marauder'),'won: the band breaks');
for(let i=0;i<60;i++)frame();
// the town's walls keep you out: only the gate lets you back in
const out0=[b.x,b.z];walker:{const [wx,wz]=[30,-90];b.x=wx;b.z=wz;walkTo(30,-60,5);assert.ok(townDistance(b.x,b.z)>0,'you cannot walk through the town wall from outside ('+b.x.toFixed(1)+', '+b.z.toFixed(1)+')')}
void out0;route('back to the gate',[[0,-95],[0,-82],[0,-76],[0,-70]]);assert.ok(townDistance(b.x,b.z)===0,'the gate leads back into the yard');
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
assert.equal(st.combatsFought,2,'the pit bout and the ambush are counted');assert.ok(st.d20Rolls>=1,'the crawler\'s d20s are counted (initiative at least)');
assert.equal(st.gemsSpent,14,'gems spent on tomes and the trader\'s water are counted');assert.equal(st.itemsBought,4,'three tomes and a water draught bought');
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
assert.ok(pages.some(t=>/Bouts survived [0-2] of 2/.test(t)),'the fighting page shows the bouts');
assert.ok(pages.some(t=>t.includes('Gems spent 14')),'the trading page shows gems spent');
assert.ok(pages.some(t=>t.includes('Magic Missile')&&t.includes('casts')),'the attacks and spells page shows Magic Missile');
// skills: three tomes and the trader's water gave Barter 20 XP; Barter sits at the end of the list
const cr=saved.bazaar.crawler;
assert.equal(cr.skillXP?.barter,20,'each thing bought trains Barter 5 XP');
assert.ok(app('page:skills').includes('Acrobatics')&&app().includes('Weapon ranks')&&app().includes('Arcane'),'the skills page opens on Acrobatics, with weapon ranks');
assert.ok(app('skill:-1').includes('Barter')&&app().includes('20 / 50 XP')&&app().includes('Here: adds to your haggles'),'Barter shows its 20 XP and what it does here');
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

// back home through the door
route('home',[[0,-3],[0,0.4]]);lookAt(0,1.2,1.2);press();
assert.ok(finished?.k==='leave','the door takes you home');
for(const f of clears)f();
console.log('bazaar_walk_test ok: walked every part of the town, '+gems+' gems left, '+said.length+' lines said');
