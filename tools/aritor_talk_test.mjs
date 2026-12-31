// Open talk in Aritor, headless: a persona for every named person, the microphone's near() and hear(), turns, refusal, the talk button's small
// talk, and what is remembered and saved.
//   node tools/aritor_talk_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {cityBook,HAND_TIES} from '../src/aritor/people/book.js';
import {createPersonas} from '../src/aritor/people/talk.js';
import {createSociety} from '../src/aritor/people/society.js';
import {REMEMBERED,ASKS_NEWS} from '../src/aritor/people/chat.js';
import {surprise,fillIn,selfWhat} from '../src/aritor/self/self.js';
import {CULTURES,BACKGROUNDS} from '../src/aritor/self/cultures.js';
import {createExchange,factsFor,fallbackLine,newMemory,talkRequest} from '../src/conversation.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const book=cityBook(P),ids=Object.keys(book.people),DT=1/30;

/* ---- personas ---- */
{
  const of=createPersonas(book),again=createPersonas(cityBook(P)),seen=new Set();
  for(const id of ids){
    const p=of(id),b=book.people[id];
    assert.ok(p===of(id),'cached');assert.deepEqual(p,again(id),'the same every visit: '+id);
    for(const [k,n] of [['name',40],['short',40],['role',100],['place',80],['story',500],['manner',160],['opinions',160],['knows',350]])assert.ok(p[k]&&p[k].length<=n||(k==='story'&&!b.details.length),id+' '+k+': '+p[k]);
    assert.ok(p.place.startsWith('the island city of Aritor, '),p.place);assert.ok(p.talk>=1&&p.talk<=5);
    assert.ok(Object.keys(p.everyday).length>=8,id+' categories');
    for(const lines of Object.values(p.everyday))for(const l of lines)assert.ok(l&&l.length<=300&&!/\{/.test(l),l);
    for(const [who,line] of p.about){assert.ok(who&&line&&line.length<=300,id+' '+line);assert.ok(!/\bI (am|is|has|does)\b.*\b(undefined)\b|\bI (is|has)\b/.test(line),line)}
    seen.add(JSON.stringify(p.everyday));
  }
  // nobody is left without a manner, a story or a word on their work, and every hand tie is told in its own words by both sides
  for(const id of ids){const p=of(id);
    for(const [k,t] of [['manner',p.manner],['story',p.story],['work',p.everyday.work?.join(' ')]])assert.ok(t&&!/undefined/.test(t),id+' '+k+': '+t);}
  const generic=/(We are not close, mind|That is about all of it|I could not tell you much more|We get on well enough|A good sort|No complaints there|We are close|I would do a lot for that one|I trust that one)\.$/;
  for(const t of HAND_TIES)for(const [a,b] of [[t.a,t.b],[t.b,t.a]]){
    if(!book.people[a]||!book.people[b])continue;
    const row=of(a).about.find(r=>r[0].split('|').includes(book.people[b].name.toLowerCase()));
    assert.ok(row&&!generic.test(row[1]),'no TIE_LINES: '+a+' on '+b+': '+row?.[1]);
  }
  assert.ok(seen.size>ids.length*0.9,'people differ: '+seen.size);
  let same=0,pairs=0;for(const t of book.ties){const a=of(t.a),b=of(t.b);pairs++;if(a.everyday.food[0]===b.everyday.food[0])same++}
  assert.ok(same/pairs<0.3,'neighbors rarely open with the same line: '+(same/pairs).toFixed(2));
  // the pools are full enough
  for(const [kind,n] of [['child',4],['guard',4],['keeper',6]]){
    const got={};for(const id of ids.filter(id=>book.people[id].kind===kind))for(const [c,l] of Object.entries(of(id).everyday))(got[c]??=new Set()).add(l.at(-1));
    for(const [c,set] of Object.entries(got))assert.ok(set.size>=n,kind+' '+c+' has '+set.size);
  }
  // a tie is something to say when they are asked about that one
  assert.match(factsFor(of('maren'),'What is Dorit like?')[0],/Dorit\?/);assert.match(of('dorit').about.find(r=>r[0].includes('linny'))[1],/my daughter/);
  assert.ok(fallbackLine(of('mika'),newMemory(),'What do you like to eat?'));
  console.log('  personas ok:',ids.length,'|',of(ids.at(-1)).about.at(-1)?.[1]);
}

/* ---- a visit ---- */
const ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99);
const eye=new THREE.Vector3();let clock=0;
const show=(x,z,dt=DT)=>{eye.set(x,ground(x,z)+1.6,z);life.update(dt,clock+=dt,eye,{state:{hour:0}})};
// open ground with nobody about
const spot=(()=>{for(const m of P.markets)for(let r=20;r<120;r+=10)for(let a=0;a<6;a++){const x=m.x+Math.sin(a)*r,z=m.z+Math.cos(a)*r;
  show(x,z);if(!P.storeAt(x,z)&&!P.homeIn&&!life.near(x,z,9).some(o=>o.person))return {x,z}}assert.fail('no open spot')})();
const me={x:spot.x,z:spot.z,y:ground(spot.x,spot.z),yaw:0,fx:0,fz:-1,press:false,crouch:false};
const tick=()=>new Promise(r=>setImmediate(r));
function visit({saved=null,ai=null,exchange=true,self=null,word=null}={}){
  const V={says:[],saves:[],asks:[],spoken:[],voice:null,offs:0};const rng=mulberry32(3);
  V.S=createSociety({P,life,book,saved,rng,save:v=>V.saves.push(JSON.parse(JSON.stringify(v))),say:t=>V.says.push(t),name:()=>'Zed',self,word,saveTalks:v=>V.talks=v,
    onVoice:v=>(V.voice=v,()=>V.offs++),
    exchange:exchange?opts=>createExchange({...opts,ask:async body=>(V.asks.push(body),ai?ai(body):null),
      speak:(id,line,o)=>(V.spoken.push({id,line,who:opts.voiceOf(id)}),{done:Promise.resolve(),duration:1,stop(){}}),hush:()=>{}}):null});
  V.step=(n=1,ctx={},who=me)=>{for(let i=0;i<n;i++){show(who.x,who.z);V.S.update(DT,i?{...who,press:false}:who,{hour:0,...ctx})}};
  V.settle=async()=>{for(let i=0;i<60&&V.S.chat.busy;i++)await tick();assert.ok(!V.S.chat.busy,'the talk ends')};
  V.data=()=>V.saves.at(-1);
  return V;
}
const actors=[];
function stand(person,dx,dz){
  const a=life.actor({id:'t-'+person,kind:book.people[person].kind==='child'?'child':'townsman',x:me.x+dx,z:me.z+dz,person});actors.push(a);return a;
}
const clear=()=>{for(const a of actors.splice(0))a.remove()};

{
  const V=visit();assert.equal(V.voice,null,'nothing registered before the first update');
  stand('maren',0,-1);stand('dorit',0.9,-0.8);stand('nan',-1.1,-0.8);stand('jory',0,-4);
  V.step();assert.ok(V.voice);
  const near=V.voice.near();
  assert.deepEqual(near.map(p=>p.id).sort(),['dorit','maren','nan'],'the three within 5 feet');
  assert.ok(near.every(p=>p.dist>=0&&p.dist<=5&&p.persona&&p.name&&p.facing>=0));
  // without an AI, each answers in turn with their own line
  V.voice.hear('What do you all like to eat?');await V.settle();
  assert.deepEqual(V.spoken.map(s=>s.id),near.map(p=>p.id),'one after another, nearest first');
  assert.equal(new Set(V.spoken.map(s=>s.line)).size,3);
  assert.ok(V.says[0].startsWith('You: "What do you all like to eat?" '),V.says[0]);assert.ok(V.says.slice(1).every(t=>!t.startsWith('You:')));
  assert.match(V.spoken[0].who.speaker,new RegExp('^aritor:([fm]:)?'+V.spoken[0].id+'$'));assert.ok(Number.isFinite(V.spoken[0].who.pos.x));
  assert.deepEqual(Object.keys(V.data().talk).sort(),['dorit','maren','nan'],'those talked with are saved');
  assert.equal(V.data().talk.maren.log[0].who,'crawler');assert.equal(V.data().gossip.met.maren,1);
  // for the journal: a talk with each of the three, in the player's words and theirs
  assert.deepEqual(V.talks.talks.map(t=>t.name).sort(),['dorit','maren','nan'].map(id=>book.people[id].name).sort());assert.ok(V.talks.talks.every(t=>t.lines.map(l=>l.w).join()==='me,them'&&t.lines[0].t==='What do you all like to eat?'),JSON.stringify(V.talks));
  // named: that one only
  V.spoken.length=0;V.voice.hear('Dorit, how are you today?');await V.settle();assert.deepEqual(V.spoken.map(s=>s.id),['dorit']);
  // up in the air nobody hears, and the far one never does
  V.step(2,{aloft:true});assert.deepEqual(V.voice.near(),[]);V.step(2);
  clear();stand('jory',0,-2.6);V.step();assert.deepEqual(V.voice.near(),[],'2.6 m off is too far');V.spoken.length=0;V.voice.hear('Hello there');await V.settle();assert.equal(V.spoken.length,0);
  clear();V.S.dispose();assert.equal(V.offs,1);
  console.log('  voice ok:',V.says.slice(0,3).join(' / '));
}

/* ---- with the AI: the request, the notes' limit, and walking off ---- */
{
  const V=visit({ai:()=>({line:'I had a good bowl of stew by the fire today.'})});
  stand('maren',0,-1);V.step();V.voice.hear('Tell me about Dorit please');await V.settle();
  const q=V.asks[0];assert.equal(q.name,'Maren Oakes');assert.equal(q.player.name,'Zed');assert.ok(q.facts.some(f=>f.includes('Dorit')),q.facts.join());assert.ok(q.nature);
  assert.equal(V.spoken[0].line,'I had a good bowl of stew by the fire today.');assert.deepEqual(V.voice.saying(),[],'quiet again');
  assert.equal(talkRequest({persona:V.S.chat.personaOf('maren'),words:'hello'}).name,'Maren Oakes');
  V.voice.hear('What else is new with you?');V.step(1,{},{...me,x:me.x+9});await V.settle();
  clear();V.S.dispose();
}

/* ---- a crawler who has said who they are: the talk AI hears their name, people and work, never the secret ---- */
{
  const self=await fillIn(surprise(mulberry32(5)),{rng:mulberry32(6)});self.made=true;self.at=1;self.people='attarian';self.answers.work='a dock hand';
  assert.equal(selfWhat(self),'an Attarian dock hand');
  for(const work of ['I swept the steps of the third best bakery in the whole town','a very private trade'])assert.equal(selfWhat({...self,answers:{...self.answers,work}}),'an Attarian visitor');
  assert.equal(selfWhat(null),'');
  for(const c of CULTURES)for(const b of BACKGROUNDS){const w=selfWhat({...self,people:c.id,answers:{...self.answers,work:b.label}});assert.ok(w.length<=48&&w.includes(c.name)&&!w.endsWith('visitor'),w)}
  const V=visit({self,ai:()=>({line:'Welcome to the city.'})});stand('maren',0,-1);V.step();V.voice.hear('Tell me about Dorit please');await V.settle();
  const q=V.asks[0];assert.equal(q.player.name,self.name);assert.equal(q.player.what,'an Attarian dock hand');assert.ok(!JSON.stringify(q).includes(self.secret),'the secret stays theirs');
  clear();V.S.dispose();console.log('  identity ok:',q.player.name+',',q.player.what);
}

/* ---- asking after the news ---- */
{
  for(const w of ['Any news?','Have you heard anything?','Did you hear anything today','What is happening?','What\'s happening in the city?','what\'s going on in Attaria','Any rumors?','Heard any rumours','What\'s new?','Any gossip?','What have you heard?'])assert.ok(ASKS_NEWS.test(w),w);
  for(const w of ['Hello there','What do you like to eat?','What else is new with you?','How are you today?','Where do you live?','I am new here','Tell me about Dorit'])assert.ok(!ASKS_NEWS.test(w),w);
  const heard=new Set(),word={ask:id=>heard.has(id)?null:{story:id,line:'Have you heard? The '+id+' zorble thing.'},told:(st)=>{heard.add(st);return ''},town:()=>{}};
  const V=visit({word,ai:()=>({line:'Nothing much.'})});stand('maren',0,-1);V.step();
  V.voice.hear('Any news, Maren?');await V.settle();
  assert.equal(V.says.at(-1),'You: "Any news, Maren?" Maren Oakes: "Have you heard? The maren zorble thing."');assert.equal(V.asks.length,0,'no AI for it');assert.ok(heard.has('maren'));
  assert.equal(V.data().talk.maren.log.at(-1).text,'Have you heard? The maren zorble thing.','and remembered');
  // nothing more to tell: ordinary talk, and no story they have not told is ever among the AI's facts
  V.voice.hear('Any news, Maren?');await V.settle();assert.equal(V.asks.length,1);assert.equal(V.spoken.at(-1).line,'Nothing much.');
  clear();heard.clear();stand('dorit',0,-1);V.step();V.voice.hear('Tell me about Maren please');await V.settle();
  assert.ok(!heard.size&&!JSON.stringify(V.asks.at(-1)).includes('zorble'));clear();V.S.dispose();
  // the cold tell none
  const W=visit({word,ai:()=>({line:'Hm.'})});W.step();for(let i=0;i<2;i++)W.S.deed({kind:'rob',to:'captain',witnesses:['captain','post0','post1','post2','post3','post4']});
  stand('maren',0,-1);W.step();W.says.length=0;W.voice.hear('Any news?');await W.settle();assert.ok(!heard.size,'no news for the cold: '+W.says);clear();W.S.dispose();
  console.log('  asking for news ok');
}

/* ---- nobody will talk to the hated ---- */
{
  const V=visit();V.step();for(let i=0;i<6;i++)V.S.deed({kind:'kill',to:'captain',witnesses:['captain','post0','post1','post2','post3','post4']});
  assert.ok(V.S.rep.wanted('crawler')>=3);stand('maren',0,-1);stand('dorit',0.9,-0.8);V.step();V.says.length=0;
  V.voice.hear('Hello, how are you all?');await V.settle();
  assert.equal(V.asks.length,0,'no talk');assert.equal(V.spoken.length,0);assert.equal(V.says.length,1,'one refusal: '+V.says);assert.match(V.says[0],/^(Maren Oakes|Dorit Sela): "/);
  clear();V.S.dispose();console.log('  refusal ok:',V.says[0]);
}

/* ---- wanted, and spoken to out loud: those who know send the player away, the rest answer ---- */
{
  const V=visit();V.step();V.S.deed({kind:'rob',to:'captain',witnesses:['captain','maren']});assert.equal(V.S.rep.wanted('crawler'),2);
  stand('maren',0,-1);stand('dorit',0.9,-0.8);V.step();assert.ok(V.S.aware('maren')&&!V.S.aware('dorit'));
  const say=async text=>{V.says.length=0;V.spoken.length=0;V.voice.hear(text);await V.settle()};
  await say('Maren, how are you?');assert.equal(V.spoken.length,0);assert.match(V.says.join(),/^Maren Oakes: "/);
  await say('Dorit, how are you?');assert.deepEqual(V.spoken.map(s=>s.id),['dorit']);
  await say('Hello, how are you all?');assert.ok(V.spoken.every(s=>s.id!=='maren'),'whoever knows says nothing more');
  clear();V.S.dispose();console.log('  wanted and overheard ok');
}

/* ---- the talk button: they greet and the reply list opens; remembered on the next visit ---- */
{
  let saved=null;
  for(const n of [1,2]){
    const V=visit({saved,exchange:n===1});stand('maren',0,-1.2);
    const press=async(ctx={})=>{V.says.length=0;V.step(2,ctx,{...me,press:true});for(let i=0;i<10;i++)await tick();return V.says.join(' | ')};
    // the line is in; whoever is still reading it aloud is cut off
    const answered=async()=>{for(let i=0;i<30;i++)await tick();V.S.chat.cancel()};
    const L=V.S.list,pick=async label=>{const i=L.rows().findIndex(r=>r.label===label);assert.ok(i>=0,'no row '+label+': '+L.rows().map(r=>r.label));V.says.length=0;L.choose(i);await answered()};
    const html=()=>L.html('keys').replace(/<[^>]+>/g,' ');
    V.step(3);assert.equal(V.S.talkable(me)?.o.person,'maren');assert.equal(L.id,'');
    const first=await press();
    assert.equal(L.id,'maren');assert.equal(first,'','the panel shows the greeting, so it is not captioned too');
    if(n===1)assert.ok(html().includes('a tavern keeper'),html());else{assert.match(html(),/Zed|Good to see you/,'greeted as somebody known: '+html());assert.ok(V.S.chat.metBefore('maren'))}
    const replies=()=>L.rows().filter(r=>r.kind==='reply').map(r=>r.label);
    assert.equal(replies().length,3);assert.equal(new Set(replies()).size,3);
    assert.deepEqual(L.rows().slice(-2).map(r=>r.kind),['type','bye']);assert.ok(n===2||L.rows().some(r=>r.key==='who'),'somebody they know');
    // a press with the list open on them picks the selected row
    const q=replies()[0],heard=await press();await answered();
    assert.ok(html().includes('You: '+q.replace(/'/g,"'")),'what was asked shows: '+html());assert.ok(!/You: "/.test(V.says.join()+heard),'and is not captioned');
    assert.equal(V.data().talk.maren.log.at(-2).text,q);assert.equal(V.data().talk.maren.log.at(-1).who,'npc');
    assert.equal(replies().length,3);assert.ok(!replies().includes(q),'not offered again');
    // the topics go where the talk button's steps went, and leave the list once used up
    if(L.rows().some(r=>r.key==='about'))await pick('Tell me about yourself');assert.ok(!L.rows().some(r=>r.key==='about'));assert.deepEqual(V.says,[]);
    const ties=()=>L.rows().some(r=>r.key==='who');for(let i=0;i<9&&ties();i++)await pick('Who do you know around here?');assert.ok(!ties());
    // arrows move, and the row moved to keeps its words when the AI's follow-ups come
    for(let i=0;i<20&&L.sel!==1;i++)L.move(1);const held=replies()[1];L.choices('maren',['First new one?','Second new one.','Third!']);
    assert.deepEqual(replies(),['First new one?',held,'Second new one.']);
    L.choices('dorit',['Nope.']);assert.equal(replies()[0],'First new one?');
    // typing: a press does nothing meanwhile
    L.choose(L.rows().findIndex(r=>r.kind==='type'));assert.ok(L.typing&&html().includes('Say something'));assert.equal(L.pick(),false);
    // back closes, and pressing again opens it without a second greeting
    V.step(1,{},{...me,back:true});assert.equal(L.id,'');V.says.length=0;await press();assert.equal(L.id,'maren');assert.deepEqual(V.says,[]);
    await pick('Goodbye');assert.equal(L.id,'');
    // Q shuts it too, and the hint says so (Esc frees a captured mouse before the page sees it)
    await press();let drawn='';L.draw({inputDevice:()=>'keyboard',hud:h=>drawn=h},'');assert.match(drawn,/Q close/);assert.doesNotMatch(drawn,/Esc/);
    L.draw({inputDevice:()=>'controller',hud:h=>drawn=h},'');assert.match(drawn,/B close/);
    assert.equal(L.key({code:'KeyQ'}),true);assert.equal(L.id,'');assert.equal(L.key({code:'KeyQ'}),false);
    // walking off, taking flight and a press on something else close it
    await press();V.step(2,{},{...me,x:me.x+9});assert.equal(L.id,'');V.step(2);
    await press();assert.equal(L.id,'maren');V.step(1,{aloft:true});assert.equal(L.id,'');V.step(2);
    await press();V.step(1,{busy:true},{...me,tap:true});assert.equal(L.id,'','the press went elsewhere');
    saved=V.data();assert.ok(saved.talk.maren.met>0);clear();V.S.dispose();assert.equal(L.id,'');
    console.log('  button ok, visit',n);
  }
}

/* ---- the save ---- */
{
  const talk={};ids.slice(0,90).forEach((id,i)=>talk[id]={log:[{who:'npc',text:'Hello.'}],about:[],feel:0,met:1,last:1000+i,asked:{}});
  talk.nobody={met:1};talk[ids[100]]={met:'x',log:'junk'};
  const V=visit({saved:{v:1,talk}});V.step();
  const kept=Object.keys(V.data().talk);assert.equal(kept.length,REMEMBERED);assert.ok(kept.includes(ids[89])&&!kept.includes(ids[0])&&!kept.includes('nobody')&&!kept.includes(ids[100]));
  V.S.dispose();
  for(const old of [null,{v:1},{v:1,talk:'junk'}]){const W=visit({saved:old});W.step();assert.deepEqual(W.data().talk,{});W.S.dispose()}
  console.log('  save ok:',kept.length,'kept');
}
console.log('aritor_talk_test ok');
process.exit(0);
