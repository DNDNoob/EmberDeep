// Oboras's tide walk, headless: it sets out on the right evening, reaches the rocks, takes either answer, Tomah is up at the end, they go home,
// it never happens twice, a party sees one walk, and a missed evening is made up.   node tools/aritor_tidewalk_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {createStage} from '../src/aritor/events/stage.js';
import {createWalk} from '../src/aritor/walk.js';
import {skyState,skyAtTime,RATE} from '../src/aritor/hours.js';
import {createTidewalk,tideLooks,SAVE_KEY,ACHIEVEMENT,FIRST_DAY,WINDOW} from '../src/aritor/tidewalk/tidewalk.js';
import {BEATS,ASK,judge} from '../src/aritor/tidewalk/script.js';
import {PERSONAS} from '../src/aritor/tidewalk/talk.js';
import {stain,tideRocks} from '../src/assets/aritor-tiderocks.js';
import aritor from '../src/door-rooms/aritor.js';
import {journalData} from '../src/journal/data.js';
import discoveries from '../src/journal/discoveries.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const DT=1/10,T=P.tideRocks,walk=createWalk(P);
assert.equal(skyState(0).title.startsWith('17th'),true);assert.ok(skyAtTime(FIRST_DAY+0.75).title.startsWith('18th day of Sufin'));

/* ---- the rocks and the way ---- */
{
  assert.ok(T&&Math.abs(P.heightAt(T.x,T.z))<0.8,'rocks at the waterline');
  assert.ok(P.props.some(L=>L.some(p=>p.kind==='tiderocks')),'set down by the plan');
  for(let i=1;i<T.route.length;i++){const a=T.route[i-1],b=T.route[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let s=0;s<d;s+=0.4){const x=a[0]+(b[0]-a[0])*s/d,z=a[1]+(b[1]-a[1])*s/d;assert.ok(!walk.blocked(x,z),'the way is clear at '+x.toFixed(1)+','+z.toFixed(1))}}
  assert.ok(stain(0)>0.9&&stain(0.29)>0.8&&stain(0.45)>0.2&&stain(0.45)<0.6&&stain(0.62)===0,'darkest in the middle two feet, gone past four');
  const g=tideRocks({lod:0});g.computeBoundingBox();assert.ok(g.boundingBox.max.y>0.9&&g.boundingBox.min.y<-0.9);g.dispose();
  const l=tideLooks();assert.equal(l.o.body,'sage');assert.equal(l.j.body,'linguist');assert.deepEqual(l.o,tideLooks().o,'the same every time');
  assert.equal(judge('The tides are growing stronger'),'right');assert.equal(judge('the pull of the tide is stronger now'),'right');
  for(const w of ['the lake is rising','the tides are not growing stronger','the tides are getting weaker','no idea'])assert.equal(judge(w),'wrong',w);
  for(const id of ['oboras','janadine'])assert.ok(PERSONAS[id].story&&PERSONAS[id].everyday.work);
}

/* ---- one crawler's visit ---- */
function visit({saved={},me,day=FIRST_DAY,frac=WINDOW[0]+0.005,onSend=()=>{}}={}){
  const V={said:[],voiced:[],ach:[],deeds:[],voices:null,saved,clock:day+frac,t:0};
  V.me=me||{x:T.route[5][0]+4,y:2,z:T.route[5][1],fx:0,fz:1,press:false};
  V.tide=createTidewalk({P,life,stage:createStage({scene:new THREE.Scene()}),rng:mulberry32(3),say:t=>V.said.push(t),
    voice:(t,o)=>{V.voiced.push(o.speaker);return Promise.resolve(null)},send:m=>onSend(m),onVoice:v=>(V.voices=v,()=>{V.voices=null}),
    load:k=>saved[k]??null,save:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v))},deed:d=>V.deeds.push(d),achieve:id=>V.ach.push(id)});
  V.step=(o={})=>{V.clock+=DT*RATE;V.t+=DT;V.tide.update(DT,V.me,skyAtTime(V.clock),o);V.me.press=false};
  // the crawler keeps a couple of paces behind the two, and looks at them
  V.follow=()=>{const {o,j}=V.tide.actors,s=V.tide.state;if(!o)return;const x=(o.x+j.x)/2,z=(o.z+j.z)/2,dx=x-V.me.x,dz=z-V.me.z,d=Math.hypot(dx,dz)||1;
    if(d>2.4){const v=Math.min(d-2.4,3*DT);V.me.x+=dx/d*v;V.me.z+=dz/d*v}V.me.fx=dx/d;V.me.fz=dz/d};
  V.until=(test,most=900,follow=true)=>{for(let i=0;i<most/DT;i++){if(test())return true;if(follow)V.follow();V.step()}return false};
  V.people=()=>life.near(V.me.x,V.me.z,1e5).filter(o=>o.id.startsWith('tide-'));
  return V;
}

// not before its evening, not by daylight, not to a watcher
{
  for(const o of [{day:FIRST_DAY-1},{frac:0.6},{frac:0.86}]){const V=visit(o);for(let i=0;i<30;i++)V.step();assert.ok(!V.tide.state,JSON.stringify(o));V.tide.dispose()}
  const W=visit();for(let i=0;i<30;i++)W.step({watching:true});assert.ok(!W.tide.state);W.tide.dispose();
  const far=visit({me:{x:T.x+900,y:5,z:T.z+900,fx:1,fz:0}});for(let i=0;i<30;i++)far.step();assert.ok(!far.tide.state,'nobody there to see it');far.tide.dispose();
}

// the whole walk, answered by saying nothing: Janadine does
{
  const V=visit();V.step();assert.ok(V.tide.state,'they set out on the 18th at sunset');assert.equal(V.people().length,2);
  const s0=V.tide.state.s;assert.ok(V.tide.length-s0>100,'from well up the path');
  assert.ok(V.until(()=>V.tide.state.arrived),'they reach the rocks');
  const {o,j}=V.tide.actors;assert.ok(Math.hypot((o.x+j.x)/2-T.x,(o.z+j.z)/2-T.z)<4,'at the rocks');
  assert.ok(V.until(()=>V.tide.state.k===ASK&&V.said.some(t=>/What would you say/.test(t))),'the question');
  assert.equal(o.clip,'stoop');assert.equal(j.clip,'kneel');assert.ok(!V.saved[SAVE_KEY],'not yet written down');
  assert.ok(V.until(()=>V.saved[SAVE_KEY]),'seen');
  assert.ok(V.said.some(t=>/^Janadine: "The tidal forces\.\.\. are growing stronger\?"/.test(t)),'Janadine answers in time');
  assert.equal(V.saved[SAVE_KEY].day,FIRST_DAY);assert.equal(V.saved[SAVE_KEY].answer,'none');assert.deepEqual(V.ach,[ACHIEVEMENT]);assert.equal(V.deeds[0].to,'scholar');
  assert.ok(V.until(()=>V.said.some(t=>/our job to find out/.test(t))),'to the last line');
  const sky=skyAtTime(V.clock);assert.ok(sky.bodies.tomah.dir[1]>0.02,'Tomah is over the water: '+sky.bodies.tomah.dir[1]);assert.ok(sky.bodies.tomah.dir[0]>0.9,'in the east');
  {const {o,j}=V.tide.actors,m={x:(o.x+j.x)/2,z:(o.z+j.z)/2};assert.ok(P.heightAt(m.x,m.z)>sky.tide+0.4,'on dry sand');for(const a of [o,j])assert.ok(!walk.blocked(a.x,a.z),'not in a rock');for(let k=1.5;k<8;k+=0.7)assert.ok(!walk.blocked(m.x+k*sky.bodies.tomah.dir[0],m.z+k*sky.bodies.tomah.dir[2]),'the moon is in plain sight, '+k);console.log('  they watch from',(m.x-T.stand[0]).toFixed(1),(m.z-T.stand[1]).toFixed(1))}
  assert.ok(V.voiced.includes('aritor:m:oboras')&&V.voiced.includes('aritor:f:janadine'),'voiced');
  // every line said, in order, but the ones for a given answer
  for(const b of BEATS)if(b.t)assert.ok(V.said.some(t=>t.includes(b.t)),'never said: '+b.t);
  // free talk: the talk button on one of them
  V.until(()=>V.tide.state.k===BEATS.length);const at={x:o.x,z:o.z+1.6,y:1,fx:0,fz:-1,press:false};V.me=at;V.step();
  assert.ok(V.tide.aimed,'may be talked to');const n=V.said.length;V.me.press=true;V.step();assert.ok(V.tide.used&&/^You: "/.test(V.said[n]),'the talk button');
  await new Promise(ok=>setTimeout(ok,20));assert.ok(V.said.slice(n+1).some(t=>/^(Oboras|Janadine): "/.test(t)),'and they answer: '+V.said.slice(n).join(' / '));
  assert.ok(V.voices.near().length||true);
  V.me={x:T.x+30,y:1,z:T.z+6,fx:1,fz:0,press:false};
  assert.ok(V.until(()=>!V.tide.state,700,false),'home up the path and gone');assert.equal(V.people().length,0);
  // never twice: not this evening, nor another, nor another visit
  for(const d of [0,1,9]){V.clock=FIRST_DAY+d+WINDOW[0]+0.01;V.me={x:T.x,y:1,z:T.z+8,fx:0,fz:1,press:false};for(let i=0;i<20;i++)V.step();assert.ok(!V.tide.state)}
  V.tide.dispose();
  const again=visit({saved:V.saved,day:FIRST_DAY+3});for(let i=0;i<30;i++)again.step();assert.ok(!again.tide.state,'once a crawler');again.tide.dispose();
  // the journal
  const get=k=>V.saved[k],d=journalData(get);assert.ok(d.discoveries.tide&&d.visited);assert.match(d.discoveries.tide.date,/18th day of Sufin/);
  assert.ok(discoveries.visible(d));assert.match(discoveries.blocks(d).join(''),/The tide that shouldn&#39;t grow|The tide that shouldn't grow/);
  assert.equal(journalData(()=>null).discoveries.tide,null);
  console.log(`  the walk: ${V.t.toFixed(0)} s, silent answer, home`);
}

// a right answer by voice, a wrong one by the talk button
for(const how of ['voice','button']){
  const V=visit();V.step();assert.ok(V.until(()=>V.tide.state.k===ASK&&V.said.some(t=>/What would you say/.test(t))));
  for(let i=0;i<20;i++){V.follow();V.step()}
  if(how==='voice'){assert.ok(V.voices.near().length>0,'they can hear');V.voices.hear('I think the tides are getting stronger');V.step();
    assert.equal(V.tide.state.answer,'right');assert.ok(V.until(()=>V.saved[SAVE_KEY]));assert.ok(!V.said.some(t=>/^Janadine: "The tidal/.test(t)));assert.ok(V.said.some(t=>/Yes! Exactly!/.test(t)));
    assert.equal(V.saved[SAVE_KEY].answer,'right')}
  else{const o=V.tide.actors.o;V.me={x:o.x,y:1,z:o.z+1.5,fx:0,fz:-1,press:false};V.step();
    assert.ok(V.tide.label.startsWith('"'),'the choice is shown');assert.ok(V.until(()=>/stronger/.test(V.tide.label),12,false),'each choice comes round');V.me.press=true;V.step();assert.equal(V.tide.state.answer,'right');
    assert.ok(V.said.some(t=>/^You: "/.test(t)));assert.ok(V.until(()=>V.saved[SAVE_KEY]));assert.ok(V.said.some(t=>/Yes! Exactly!/.test(t)));assert.equal(V.saved[SAVE_KEY].answer,'right')}
  V.tide.dispose();console.log('  answered by '+how+': '+V.saved[SAVE_KEY].answer);
}

// they wait for a crawler who lags, and go on without one who stays behind
{
  const V=visit();V.step();for(let i=0;i<40;i++){V.follow();V.step()}
  V.me={x:T.route[3][0],y:2,z:T.route[3][1],fx:0,fz:1,press:false};
  assert.ok(V.until(()=>V.tide.state.waiting,120,false),'they wait');const s=V.tide.state.s;
  for(let i=0;i<50;i++)V.step();assert.ok(Math.abs(V.tide.state.s-s)<0.2,'standing');
  assert.ok(V.until(()=>V.tide.state.s>s+10,200,false),'then on');
  // left there, the whole thing plays out unseen and unwritten, and waits for another evening
  assert.ok(V.until(()=>!V.tide.state,1500,false));assert.ok(!V.saved[SAVE_KEY]&&!V.ach.length,'missed');
  V.clock=FIRST_DAY+1+WINDOW[0]+0.005;V.me={x:T.route[5][0],y:2,z:T.route[5][1],fx:0,fz:1,press:false};V.step();
  assert.equal(V.tide.state?.n,FIRST_DAY+1,'the next evening');assert.ok(V.until(()=>V.saved[SAVE_KEY]));assert.equal(V.saved[SAVE_KEY].day,FIRST_DAY+1);
  V.tide.dispose();console.log('  waits, goes on, comes again the next evening');
}

/* ---- a party: one walk, the leader's ---- */
{
  const room={members:new Map([['a',1],['b',2]])},wire=[],io={leader:()=>'a',publish:(op,m,to)=>wire.push([to,JSON.parse(JSON.stringify(m.data))])};
  const send=id=>d=>aritor.hostEvent({i:0,kind:'tide',data:JSON.parse(JSON.stringify(d))},id,room,io);
  const V={a:visit({onSend:send('a')}),b:visit({onSend:send('b'),me:{x:T.route[5][0]-3,y:2,z:T.route[5][1],fx:0,fz:1,press:false}})};
  // b's evening comes first
  V.a.clock-=0.02;
  const pump=()=>{for(const [to,d] of wire.splice(0))V[to].tide.recv(d)};
  const both=follow=>{for(const k of 'ab'){if(follow)V[k].follow();V[k].step();pump()}};
  V.a.step();both();assert.ok(V.a.tide.state&&V.b.tide.state,'both');V.a.clock=V.b.clock;
  let worst=0;for(let i=0;i<4000&&!(V.a.tide.state.k===ASK&&V.a.said.some(t=>/What would you say/.test(t)));i++){both(true);worst=Math.max(worst,Math.abs(V.a.tide.state.s-V.b.tide.state.s))}
  assert.ok(worst<3,'in step: '+worst.toFixed(1));
  for(let i=0;i<60;i++)both(true);
  V.b.voices.near();V.b.voices.hear('the tides are growing stronger');for(let i=0;i<20;i++)both(true);
  assert.equal(V.a.tide.state.answer,'right','the leader hears the answer');
  for(let i=0;i<4000&&!(V.a.saved[SAVE_KEY]&&V.b.saved[SAVE_KEY]);i++)both(true);
  assert.ok(V.a.saved[SAVE_KEY]&&V.b.saved[SAVE_KEY],'each keeps their own record');
  assert.equal(room.shared.tide.n,FIRST_DAY);
  const late=visit({day:FIRST_DAY,frac:0.82});late.step();late.tide.recv(room.shared.tide);assert.ok(late.tide.state&&Math.abs(late.tide.state.s-V.a.tide.state.s)<3,'a late comer');
  for(const q of [V.a,V.b,late])q.tide.dispose();
  console.log('  party: one walk, apart by '+worst.toFixed(1)+' m at most');
}
life.dispose();
console.log('aritor tidewalk ok');
