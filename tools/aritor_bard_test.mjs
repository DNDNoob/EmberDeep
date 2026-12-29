// The Bard's first appearance, headless: the whole telling, once only, on one of the first visits, the same for a party, made up when missed, the
// cake taken once, and nothing left standing afterward.   node tools/aritor_bard_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {createStage} from '../src/aritor/events/stage.js';
import {createEvents} from '../src/aritor/events/index.js';
import {freeAt} from '../src/aritor/events/kit.js';
import {skyState,skyAtTime,RATE} from '../src/aritor/hours.js';
import {createBardShow,bardLook,SAVE_KEY,WINDOW,VISITS,GOOD} from '../src/aritor/bardshow/show.js';
import {BEATS,BODIES,THROWS,MUSIC,LEAVES,CAKE,END,stageAt,fireAt,bardAt} from '../src/aritor/bardshow/script.js';
import {fireShow,fireShowModel} from '../src/assets/aritor-fireshow.js';
import {createAccount} from '../src/aritor/trade/account.js';
import {readTime} from '../src/conversation.js';
import aritor from '../src/door-rooms/aritor.js';
import {journalData} from '../src/journal/data.js';
import discoveries from '../src/journal/discoveries.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const DT=1/10,DAY=Math.floor(skyState(0).t),square=P.places.find(p=>p.id==='square');

/* ---- the telling itself ---- */
{
  assert.ok(LEAVES>120&&LEAVES<180,'two to three minutes: '+LEAVES);
  const all=BEATS.map(b=>b.line||'').join(' ');for(const w of ['Eloyan','Gado','Kalon','Ari','Tomah','Tega','Vando','Heart of Life','four thousand years','Agravosk Tryst'])assert.ok(all.includes(w),w);
  for(let i=1;i<BEATS.length;i++){assert.ok(BEATS[i].t>BEATS[i-1].t);const b=BEATS[i-1];if(b.line){assert.ok(b.line.length<=140,'short: '+b.line);assert.ok(BEATS[i].t-b.t>=Math.min(12,readTime(b.line)/1000*0.8),'time to read: '+b.line+' '+(BEATS[i].t-b.t)+' '+readTime(b.line)/1000)}}
  // no body jumps, none is ever lost, and the same second is always the same picture
  let was=null;for(let t=0;t<END;t+=0.05){const now=stageAt(t).map(o=>({...o}));for(const [i,o] of now.entries()){for(const k in o)assert.ok(Number.isFinite(o[k]),BODIES[i]+' '+k+' at '+t);assert.ok(o.k<0.01||Math.hypot(o.x,o.z)<7&&o.y>0.8&&o.y<7.5,BODIES[i]+' out of the show at '+t.toFixed(1));
      if(was&&was[i].k>0.05&&o.k>0.05)assert.ok(Math.hypot(o.x-was[i].x,o.y-was[i].y,o.z-was[i].z)<0.6,BODIES[i]+' leaps at '+t.toFixed(2))}was=now}
  assert.deepEqual(stageAt(77.3),stageAt(77.3));
  const at=(id,t)=>stageAt(t)[BODIES.indexOf(id)],gap=(a,b,t)=>{const p=at(a,t),q=at(b,t);return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)};
  assert.ok(at('gado',32).s>at('tega',32).s&&at('tega',32).s>at('kalon',32).s&&at('kalon',32).s>at('tomah',32).s,'Gado largest, then Tega');
  assert.ok(gap('gado','ari',32)<gap('gado','kalon',32)&&gap('gado','kalon',32)<gap('gado','vando',32)&&gap('ari','tomah',32)<1.3,'each in its place');
  assert.ok(at('kalon',55).f>0.95&&at('ari',55).f>0.95,'figures at war');assert.ok(gap('tega','kalon',77)<1.6,'held');assert.ok(gap('kalon','ari',112)<gap('kalon','ari',90),'he comes on');assert.ok(gap('tomah','kalon',116)<gap('tomah','ari',116),'Tomah in the way');
  assert.ok(gap('kalon','ari',148)<1.5&&gap('tomah','ari',148)<2.3&&gap('tomah','ari',148)>gap('kalon','ari',148),'the Tryst');
  assert.ok(fireAt(THROWS[0].t+0.4).h>fireAt(THROWS[0].t-0.4).h+0.5&&fireAt(END).h<0.3,'flares, then embers');
  assert.ok(bardAt(100).clip==='strum'&&MUSIC.length>6&&!bardAt(LEAVES+1).on);
  const L=bardLook();assert.equal(L.body,'bard');assert.ok(L.beard&&L.beardColor.every(v=>v>0.7));assert.deepEqual(L,bardLook());
  const A=fireShow({seed:3}),B=fireShow({seed:3}),g=n=>n.node.getObjectByName('motes').geometry.attributes.aFig.array;assert.deepEqual(g(A),g(B),'seeded');assert.ok(A.count>8000);A.dispose();B.dispose();
  // what drifts between the eye and his face thins out while he is there, and only then
  {const S=fireShow({seed:3}),o={t:80,bodies:stageAt(80,[]),fire:{h:1,glow:1,w:0.5,mix:0}},u=S.uniforms.uBard.value;S.set({...o,bard:{x:1,y:1.7,z:2}});assert.deepEqual(u.toArray(),[1,1.7,2,1]);S.set(o);assert.equal(u.w,0);
    assert.ok(/uBard\.w>0/.test(S.node.getObjectByName('motes').material.vertexShader));S.dispose()}
  const M=fireShowModel();M.userData.pose(80);assert.ok(M.getObjectByName('flames'));M.userData.dispose();
}

/* ---- one crawler's evening ---- */
const S0=createBardShow({P,life,load:()=>null,rng:()=>0}).site;
assert.ok(Math.hypot(S0.x-square.x,S0.z-square.z)<60&&freeAt(P,S0.x,S0.z,3),'room in the square');
function visit({saved={[SAVE_KEY]:{v:1,visits:2,on:3}},day=DAY,frac=WINDOW[0]+0.004,me,rng=mulberry32(5),onSend=()=>{},full=true,busy=()=>false,peers=()=>[]}={}){
  const V={saved,said:[],snd:[],clock:day+frac,took:[],opts:{},lamps:[]};V.me=me||{x:S0.x+36,y:19,z:S0.z,fx:1,fz:0,press:false};
  V.scene=new THREE.Scene();V.fire=fireShow({quality:'low'});V.scene.add(V.fire.node);V.stage=createStage({scene:V.scene});
  V.show=createBardShow({P,life,stage:V.stage,show:V.fire,lamps:V.lamps,say:t=>V.said.push(t),voice:()=>Promise.resolve(null),snd:n=>V.snd.push(n),send:m=>onSend(m),rng,busy,peers,
    load:k=>saved[k]??null,save:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v))},give:id=>{if(V.full)return false;V.took.push(id);return true}});
  V.step=(o={},dt=DT)=>{V.clock+=dt*RATE;V.show.update(dt,V.me,skyAtTime(V.clock),o);V.me.press=false};
  V.run=s=>{for(let i=0;i<s/DT;i++)V.step()};
  V.goTo=(d,look=true)=>{V.me.x=S0.x+d;V.me.z=S0.z;V.me.fx=look?-1:1;V.me.fz=0};
  V.people=()=>life.near(S0.x,S0.z,60).filter(o=>o.id==='bard'||o.id.startsWith('bard-'));
  V.end=()=>{V.show.dispose();V.stage.dispose();assert.equal(V.people().length,0,'nobody left over');assert.ok(!V.lamps.length&&!life.zone,'no light, no ring');assert.equal(V.stage.count(),0);assert.equal(V.scene.children.length,0,'the scene is as it was')};
  return V;
}
// not on a visit before its own, not by day, not to a watcher, not on Oboras's evening, not under one's nose
{
  const a=visit({saved:{}});assert.equal(a.saved[SAVE_KEY].visits,1);assert.ok(a.saved[SAVE_KEY].on>=1&&a.saved[SAVE_KEY].on<=VISITS);a.end();
  const no=(o,step={})=>{const V=visit(o);for(let i=0;i<30;i++)V.step(step);assert.ok(!V.show.state,JSON.stringify(o));V.end()};
  no({saved:{[SAVE_KEY]:{v:1,visits:0,on:3}}});no({frac:0.6});no({frac:0.9});no({},{watching:true});no({},{aloft:true});no({busy:()=>true});no({me:{x:S0.x+12,y:19,z:S0.z,fx:-1,fz:0}});no({me:{x:S0.x+900,y:19,z:S0.z,fx:-1,fz:0}});
  let first=0;for(let i=0;i<300;i++){const r=mulberry32(i);first+=createBardShow({P,life,load:()=>null,rng:r}).record.on===1}assert.ok(first>60&&first<140,'a surprise: '+first);
}
// the whole of it
let saved;
{
  const V=visit();V.step();assert.ok(V.show.state&&V.show.state.t<0,'the fire is lit');const n=V.people().length;assert.ok(n>=10,'people: '+n);assert.ok(!V.people().some(p=>p.id==='bard'),'he is not there yet');
  V.run(3);assert.ok(V.show.state.t<0);V.goTo(9);V.step();V.step();assert.ok(V.show.state.t>=0&&V.people().some(p=>p.id==='bard'),'there, in a flash');assert.ok(V.snd.includes('aritorFlash'));
  let worst=0;while(V.show.state.t<LEAVES-0.2){const s=performance.now();V.step();worst=Math.max(worst,performance.now()-s)}
  const ring=V.show.actors.crowd;assert.ok(ring.every(p=>p.here&&Math.hypot(p.x-S0.x,p.z-S0.z)<7.5),'they have all gathered');assert.ok(V.show.actors.bard);
  assert.equal(V.said.length,BEATS.filter(b=>b.line).length,'every line once');assert.ok(V.said[0].startsWith('Bard: "In the beginning'));assert.equal(V.snd.filter(s=>s==='aritorPowder').length,THROWS.length);assert.equal(V.snd.filter(s=>s==='aritorThreeString').length,MUSIC.length);
  assert.equal(V.saved[SAVE_KEY].day,DAY);assert.ok(V.show.seen);
  V.run(2.5);assert.ok(!V.show.actors.bard&&!V.people().some(p=>p.id==='bard'),'gone');assert.ok(V.fire.node.getObjectByName('leaves').visible,'in leaves');
  const c=V.show.things.cake;assert.ok(c&&Math.hypot(c.x-S0.x,c.z-S0.z)<2.2,'the cake where he stood');
  V.me.x=c.x+1;V.me.z=c.z;V.me.fx=-1;V.me.fz=0;V.step();assert.ok(V.show.aimed&&V.show.label);V.full=true;V.me.press=true;V.step();assert.ok(V.show.things.cake,'no room: it stays');V.full=false;V.me.press=true;V.step();assert.deepEqual(V.took,[GOOD]);assert.ok(!V.show.things.cake&&!V.show.aimed);
  V.run(45);V.goTo(60,false);V.run(20);assert.ok(!V.show.state,'cleared away behind their back');assert.equal(V.people().length,0);assert.equal(V.stage.count(),0);V.clock=DAY+1+WINDOW[0]+0.01;V.run(3);assert.ok(!V.show.state,'never again');V.end();saved=V.saved;
  assert.ok(worst<30,'a step: '+worst.toFixed(1)+' ms');console.log(`ok  told in ${LEAVES} s to ${n} people, worst step ${worst.toFixed(1)} ms`);
  const again=visit({saved,day:DAY+3});again.run(3);assert.ok(!again.show.state);again.end();
}
// nobody comes: it is made up on a later evening. Left in the middle: that too
{
  const V=visit();V.step();assert.ok(V.show.state);V.clock=DAY+WINDOW[1]+0.03;V.goTo(60,false);V.run(2);assert.ok(!V.show.state&&!V.show.seen);V.clock=DAY+1+WINDOW[0]+0.002;V.run(1);assert.ok(V.show.state,'the next evening');V.goTo(9);V.run(30);assert.ok(V.show.state.t>20);V.goTo(120);V.step();assert.ok(!V.show.state&&V.saved[SAVE_KEY].day===undefined);V.goTo(60,false);V.clock=DAY+2+WINDOW[0]+0.002;V.run(1);assert.ok(V.show.state,'and the one after');
  // the dial turned while he speaks
  V.goTo(9);V.run(10);V.clock+=0.7;V.step();assert.ok(!V.show.state);V.end();
}
// a party: one telling, the late one comes in at the same place, one cake
{
  const members=new Map(),room={shared:null,members};let leader='a';const io={leader:()=>leader,publish:(k,m,to)=>members.get(to)?.V.show.recv(m.data)};
  const join=(id,o)=>{const e={};members.set(id,e);e.V=visit({...o,onSend:m=>aritor.hostEvent({kind:'bard',data:m,i:0},id,room,io),peers:()=>[...members].filter(([k])=>k!==id).map(([,q])=>q.V?.me).filter(Boolean)});return e.V};
  const A=join('a'),B=join('b',{saved:{[SAVE_KEY]:{v:1,visits:0,on:3}}});B.clock=A.clock;const both=s=>{for(let i=0;i<s/DT;i++)for(const [,e] of members)e.V.step()};
  both(1);assert.ok(A.show.state&&B.show.state,'one fire for both');B.goTo(8);both(5);assert.ok(A.show.state.t>3&&Math.abs(A.show.state.t-B.show.state.t)<0.5,'the same second');
  A.goTo(12);both(60);const late=join('c',{saved:{}});late.clock=A.clock;late.step();late.show.recv(room.shared.bard);assert.ok(Math.abs(late.show.state.t-A.show.state.t)<1.6,'late, but in step');late.goTo(10);both(LEAVES-60);
  assert.ok(Math.max(...[...members.values()].map(e=>e.V.show.state.t))-Math.min(...[...members.values()].map(e=>e.V.show.state.t))<0.9);assert.ok(A.show.seen&&B.show.seen&&late.show.seen,'each remembers it');
  const c=B.show.things.cake;B.me.x=c.x+1;B.me.z=c.z;B.me.fx=-1;B.me.press=true;B.step();assert.equal(B.took.length,1);assert.ok(!A.show.things.cake&&!late.show.things.cake,'one cake');assert.equal(room.shared.bard.c,2);
  const bad=JSON.stringify(room.shared);for(const d of [null,{n:1.5},{op:'state',n:DAY,t:'x'},{op:'zap',n:DAY},{op:'start',n:DAY}])aritor.hostEvent({kind:'bard',data:d,i:0},'b',room,io);aritor.hostEvent({kind:'bard',data:{op:'state',n:DAY,t:5},i:0},'b',room,io);assert.equal(JSON.stringify(room.shared),bad,'only the leader tells the time');
  leader='b';for(const [,e] of members)e.V.show.dispose();for(const [,e] of members)e.V.end();console.log('ok  a party of three, one of them late');
}
// his small evenings wait for the first; the cake is a thing one can carry; the journal has it in a line
{
  const E=createEvents({P,life,scene:new THREE.Scene(),seed:4,allow:id=>id!=='bard'}),eye={x:S0.x+60,y:19,z:S0.z,yaw:0,fx:0,fz:-1};E.update(DT,eye,1);for(let i=0;i<25;i++){E.direct(1);assert.notEqual(E.current?.def.id,'bard')}assert.ok(E.direct(1,'bard')||true);E.dispose();
  const a=createAccount({saved:null});assert.ok(a.gift(GOOD));assert.equal(a.count(GOOD),1);assert.ok(!a.gift('nothing'));for(let i=0;i<40;i++)a.gift(GOOD);assert.equal(a.room(),0);
  const page=s=>discoveries.blocks(journalData(k=>s[k]??null)).join('');assert.ok(/white-bearded/.test(page(saved)),'in the journal');assert.ok(!/white-bearded/.test(page({[SAVE_KEY]:{v:1,visits:2,on:3}})),'and not before');
}
life.dispose?.();console.log('aritor bard ok');
