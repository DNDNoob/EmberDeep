// node tools/market_talk_test.mjs  -- open talk in the desert market (src/bazaar.js with src/conversation.js and src/market-talk.js),
// played headless with a stand-in local AI and voice. Checks: the personas; a typed line gets the AI's line and is remembered; with
// no AI the answer is that person's own line; gossip still coaxes and passes on; warmth only moves feelings so far in a visit; three
// neighbors answer in turn, one voice at a time; and nobody beyond 5 feet hears.
import assert from 'node:assert/strict';

const ctx2d=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?s=>({width:String(s).length*20}):
  k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):(k==='createLinearGradient'||k==='createRadialGradient')?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true}});
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx2d}),getElementById:()=>null,activeElement:null};
globalThis.window??=globalThis;

const {mulberry32}=await import('../src/lib/rng.js');Math.random=mulberry32(5);
const THREE=await import('three');
const {bazaarRoom}=await import('../src/bazaar.js');
const R=await import('../src/bazaar-rules.js');
const {createExchange,CATEGORIES}=await import('../src/conversation.js');
const {personaFor}=await import('../src/market-talk.js');

// ---- everyone who talks in words has something of their own to say
for(const [pid,P] of Object.entries(R.PERSONAS)){
  const x=personaFor(pid,P);
  assert.ok(x.short&&x.place==='a busy desert market'&&x.talk>=1&&x.talk<=5,pid+' has a name, a place and a talk trait');
  if(R.personLanguages(pid).some(l=>['beast','plant','dead'].includes(l)))continue;
  const own=Object.keys(x.everyday);
  assert.ok(own.filter(c=>CATEGORIES.includes(c)).length>=8&&own.every(c=>CATEGORIES.includes(c)),pid+' has 8 or more everyday answers: '+own);
  assert.ok(x.about.length>=5,pid+' knows about five or more things');
  assert.ok(x.opinions,pid+' has an opinion');
}
const made=personaFor('ep1',{episode:true,name:'Widow Marrow',role:'a worried widow',story:'She lost her husband\'s ring.',knows:'The tomb is loud at night.',
  manner:'Quiet.',secret:'She dug first.',topics:{self:['She lost her husband\'s ring.'],others:['I need the ring back.']}});
assert.ok(made.short==='Widow Marrow'&&made.everyday.name.length&&made.about.length,'a generated cast gets a persona from what it has');

// ---- the market, with a stand-in AI and voice
const crawler=R.newCrawler(mulberry32(3),{name:'Andy',race:'human',job:'bard'});crawler.made=true;
const saved={bazaar:{v:1,crawler,discount:0}},said=[],events=[],asks=[],spoken=[];
const fresh=()=>'w'+(++n)+'q';   // words no other line has, so nothing reads as a repeat
let ai=true,follow=null,listens=0,notes=null,voice=null,playing=0,most=0,held=null,n=0;
const tick=()=>new Promise(r=>setTimeout(r,0));
const fakeAsk=async body=>{asks.push(body);return ai?{line:'Stand-in: '+fresh()+' '+fresh()+' '+fresh()+' '+fresh()+'.'}:null};
const speak=(id,line)=>{
  playing++;most=Math.max(most,playing);spoken.push({id,line});
  let fin;const done=new Promise(r=>{fin=r}),h={done,duration:1,over:false,stop(){h.end()},end(){if(h.over)return;h.over=true;playing--;fin()}};
  if(held)held.push(h);else setTimeout(h.end,0);
  return h;
};
let gems=30,hud='';
const o={load:(k,d)=>saved[k]??d,save:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v))},say:t=>said.push(t),snd(){},hud:h=>{hud=h},
  spendGems:x=>{if(gems<x)return false;gems-=x;return true},rewardGems:x=>{gems+=x},gemCount:()=>gems,brain:()=>Promise.resolve(null),
  control:()=>'E',phoneApp(){},inputDevice:()=>'keyboard',roomPeers:()=>new Map(),roomEvent:(k,d)=>events.push([k,d]),
  exchange:opts=>createExchange({...opts,ask:fakeAsk,notes:async()=>notes,speak,hush(){},choices:async()=>follow}),
  speakRow:()=>({label:'Speak (hold C)',off:false}),listenOnce(){listens++},cancelListen(){},
  onVoice:v=>{voice=v;return ()=>{voice=null}}};
const clears=[];
const S=bazaarRoom({group:new THREE.Group(),scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(),renderer:null,o,A:{watching:false},finish(){},onClear:f=>clears.push(f),seed:7});
assert.equal(voice,null,'the voice is not listened for while the room is only being built');
const b=S.walker.b;
const frame=(input={})=>S.update(1/30,{mx:0,my:0,lx:0,ly:0,...input});
const press=()=>{frame({press:true});frame()};
const settle=async(k=4)=>{for(let i=0;i<k;i++){await tick();frame()}};
const lookAt=(x,y,z)=>{S.yaw=Math.atan2(x-b.x,-(z-b.z));S.pitch=Math.atan2(y-1.6,Math.hypot(x-b.x,z-b.z))};
const at=(x,z)=>{if(S.station){frame({back:true});frame()}b.x=x;b.z=z;b.vx=b.vz=0;frame()};
const rows=()=>[...hud.matchAll(/<button[^>]*data-room-choice="(\d+)"[^>]*>([^<]*)/g)];
const choose=label=>{const m=rows().find(r=>r[2].includes(label));assert.ok(m,'no "'+label+'" choice in '+hud.replace(/<[^>]+>/g,' '));S.choose(+m[1]);frame()};
const tell=words=>{if(!hud.includes('id="bzSay"'))choose('Say something');S.draft=words;S.sendTyped();frame()};
const C=()=>saved.bazaar.crawler;
const visitOssi=()=>{at(-2.2,-11);lookAt(-3.9,1.4,-11);press();assert.equal(S.station,'ossi');choose('Talk')};

frame();press();
assert.ok(voice&&typeof voice.near==='function'&&typeof voice.hear==='function','the room listens once it is walked in');

// ---- a typed line: the AI's line, in the panel, voiced once, remembered
visitOssi();
assert.equal(rows().map(r=>r[2]).indexOf('Ask about the others'),3,'three suggestions come first');
tell('What do you like to eat around here?');await settle();
assert.equal(asks.length,1);assert.equal(asks[0].short,'Ossi');assert.equal(asks[0].words,'What do you like to eat around here?');
assert.ok(asks[0].facts.some(f=>f.includes('cinnamon')),'her own food line is handed to the AI: '+asks[0].facts);
assert.ok(S.line.startsWith('Stand-in')&&spoken.length===1&&spoken[0].id==='ossi','the AI line is shown and spoken: '+S.line);
assert.ok(hud.includes('id="bzSay"'),'the box stays open');
let log=C().npc.ossi.log;
assert.deepEqual(log.slice(-2).map(h=>h.who),['crawler','npc']);assert.equal(log.at(-1).text,S.line);
assert.ok(C().npc.ossi.last>0&&C().npc.ossi.asked.food===1&&Array.isArray(C().npc.ossi.about),'the memory is saved with the crawler');
assert.ok(C().stats.typedLines===1&&C().stats.npcLines>=1,'the lines are counted');
assert.ok(events.filter(e=>e[0]==='say').length>=2,'both lines carry to others in the street');
tell('x'.repeat(400));await settle();assert.equal(asks.at(-1).words.length,240,'typed words go up to 240 characters');

// ---- three replies, Speak, then the text box; the AI's follow-ups take the ready ones' places
{
  const labels=()=>rows().map(r=>r[2]);
  assert.equal(labels().findIndex(l=>l.startsWith('Speak'))+1,labels().findIndex(l=>l.startsWith('Say something')||l==='Send'),'Speak sits above the box');
  choose('Speak');assert.equal(listens,1);
  follow={text:'Is the cinnamon dear?\nI like it too.\nSave me a pinch!'};tell('And how is trade?');await settle(8);
  assert.deepEqual(labels().slice(0,3),['Is the cinnamon dear?','I like it too.','Save me a pinch!']);
  follow=null;tell('Is it far to the well?');await settle(8);
  assert.ok(!labels().includes('I like it too.')&&labels().length>3,'ready ones again after new words');
}
// ---- no AI: her own line
ai=false;
tell('Do you have any family?');await settle();
assert.ok(S.line===personaFor('ossi').everyday.family,'without the AI she says her own line: '+S.line);
ai=true;

// ---- warmth: kind words move her once a visit, unkind ones twice
const feel=()=>C().npc.ossi.feel;
C().npc.ossi.feel=0;
notes={warmth:1,remember:'Andy has a little sister',news:'',fact:''};
for(const w of ['I really think you are wonderful.','You are the best part of this market.']){tell(w);await settle()}
assert.equal(feel(),1,'kindness counts once a visit');
notes={warmth:1,remember:'Andy loves to fish',news:'',fact:''};tell('I really do love to fish.');await settle();
assert.ok(C().npc.ossi.about.includes('Andy loves to fish')&&feel()===1,'what you tell her is kept: '+C().npc.ossi.about);
notes={warmth:-1,remember:'',news:'',fact:''};
for(const w of ['Your stall smells truly awful today.','Nobody here likes you very much.','I think your spices are fake.']){tell(w);await settle()}
assert.equal(feel(),-1,'unkindness moves it twice a visit at most');
notes=null;

// ---- gossip: coaxed, passed on as a fact, and in a fixed line without the AI
const heard=()=>Object.keys(saved.bazaar.gossip.heard).length;
C().npc.ossi.feel=5;
let before=heard();asks.length=0;
for(let i=0;i<6&&heard()===before;i++){choose('Ask for gossip');await settle()}
assert.ok(heard()>before,'a piece of news is passed on: '+S.sub);
assert.ok(asks.at(-1).facts[0]&&/told me|Have you heard/.test(asks.at(-1).facts[0]),'the news is given to the AI as a fact: '+asks.at(-1).facts);
ai=false;before=heard();
for(let i=0;i<8&&heard()===before;i++){choose('Ask for gossip');await settle()}
// (what Andy did to her she says in the first person; anything else as news)
assert.ok(heard()>before&&/told me|Have you heard|^You .* I have not forgotten\./.test(S.line),'without the AI the news itself is the line: '+S.line);
choose('Ask about the others');await settle();
assert.ok(R.PERSONAS.ossi.topics.others.includes(S.line),'and the others get her own line: '+S.line);
ai=true;
{let held0=0;for(let i=0;i<30;i++){at(2.2,-8);lookAt(3.9,1.2,-8);press();if(!hud.includes('Ask for gossip'))break;asks.length=0;C().npc??={};choose('Ask for gossip');await settle();if(/keeps it to themselves/.test(S.sub)){held0++;assert.equal(asks.length,0,'a held story is not sent to the AI');break}}}

// ---- someone met before is greeted as such
at(0,-6);visitOssi();
assert.ok(S.line.includes('Andy'),'she greets an old acquaintance by name: '+S.line);

// ---- nobody beyond 5 feet hears
at(-0.3,-11);await settle();
asks.length=0;const lines=said.length;
assert.deepEqual(voice.near(),[],'nobody is within earshot out in the street');
voice.hear('Hello everyone!');await settle();
assert.ok(asks.length===0&&said.length===lines,'and nobody answers');

// ---- three neighbors answer in turn, one voice at a time
for(const [id,z] of [['teb',-10.3],['ketch',-11.7]]){const p=S.person(id);p.x=-4.35;p.z=z}
at(-2.5,-11);
const near=voice.near();
assert.deepEqual(near.map(p=>p.id).sort(),['ketch','ossi','teb']);
assert.ok(near.every(p=>p.dist>=0&&p.dist<=5&&p.persona.everyday),'each with a distance in feet and a persona');
await settle();S.ex?.cancel();playing=0;most=0;spoken.length=0;asks.length=0;held=[];
voice.hear('Hello everyone, how are you all today?');await settle();
assert.equal(spoken.length,1,'one speaks first');assert.ok(voice.saying()[0],'and the room says what is being said');
held[0].end();await settle();assert.equal(spoken.length,2,'then the next');
held[1].end();await settle();assert.equal(spoken.length,3,'then the third');
held[2].end();await settle();
assert.equal(most,1,'never two voices at once');
assert.deepEqual(spoken.map(s=>s.id).sort(),['ketch','ossi','teb']);
assert.ok(asks[1].overheard&&asks[2].overheard,'the later ones hear what was said before');
assert.ok(said.some(t=>t.startsWith('Teb: "Stand-in')),'away from a panel a line is a caption');
held=null;

// ---- someone whose tongue the crawler lacks answers as ever, and the AI is not asked
at(-8,-58.8);asks.length=0;said.length=0;
voice.hear('Good morning to you.');await settle();
assert.ok(asks.length===0&&said.some(t=>t.startsWith('Rosa: ')&&t.includes('Spanish')),'Rosa answers in Spanish: '+said);

for(const f of clears)f();
assert.equal(voice,null,'leaving stops the listening');
console.log('market_talk_test ok: open talk, memory, gossip, warmth, three voices in turn, 5 feet');
process.exit(0);
