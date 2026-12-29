// Aritor's street events, headless: every one finds a place, runs to its end and gives its people back; the ball stays out of walls;
// joining, stealing and giving back work; two visitors of one party stay in step.   node tools/aritor_events_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {createEvents,EVENTS} from '../src/aritor/events/index.js';
import {createCurios} from '../src/aritor/events/curios.js';
import {createStage} from '../src/aritor/events/stage.js';
import {storeQueries} from '../src/aritor/stores.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99);
const mine=()=>life.near(0,0,1e5).filter(o=>o.id.startsWith('ev'));
const at=(x,z,o={})=>({x,y:ground(x,z),z,yaw:0,pitch:0,fx:0,fz:-1,press:false,...o});
const look=(p,t)=>{const dx=t.x-p.x,dz=t.z-p.z,l=Math.hypot(dx,dz)||1;p.fx=dx/l;p.fz=dz/l;p.yaw=Math.atan2(p.fx,-p.fz);return p};
const make=(seed,o={})=>createEvents({P,life,scene:new THREE.Scene(),seed,...o});
const DT=1/30;

/* ---- every event, start to end ---- */
const eyes=[...P.markets,...(P.stores||[]).filter(s=>s.kind==='tavern').map(s=>({x:s.x+22,z:s.z+10})),P.place('barbitseum')&&{x:P.place('barbitseum').x+200,z:P.place('barbitseum').z}].filter(Boolean);
const HOUR={procession:1,lamplighter:1,census:4};
for(const k of ['common','old','slum']){let n=0;for(let i=0;i<P.lots.length&&n<4;i+=12*97)if(P.districtAt(P.lots[i],P.lots[i+1])===k){eyes.push({x:P.lots[i],z:P.lots[i+1]});n++}}   // (the back streets, for the census)
for(const def of EVENTS){
  const sounds=[],E=make(5,{sfx:n=>sounds.push(n)});let eye=null,started=false;
  for(const m of eyes){eye=at(m.x+3,m.z+3);E.update(0,eye,HOUR[def.id]??0);if((started=E.direct(HOUR[def.id]??0,def.id)))break}
  assert.ok(started,def.id+' finds a place');
  const run=E.current;let t=0,people=mine().length;
  // the player stands a little way off, looking away
  eye=at(run.x+30,run.z);
  while(E.current&&t<420){E.update(DT,eye,HOUR[def.id]??0);t+=DT;people=Math.max(people,mine().length);
    for(const o of run.own)assert.ok(Number.isFinite(o.x+o.z),def.id+' places');}
  assert.ok(!E.current,def.id+' ends');assert.equal(mine().length,0,def.id+' frees its people');
  assert.ok(def.id==='barbitseum'||people>0,def.id+' had people');E.dispose();
  console.log(`  ${def.id}: ${people} people, ${t.toFixed(0)} s, ${new Set(sounds).size} sounds`);
}

/* ---- ending by going away ---- */
{const E=make(9),m=P.markets[0],eye=at(m.x,m.z);E.update(0,eye,0);assert.ok(E.direct(0,'ball'));E.update(DT,at(m.x+400,m.z),0);assert.ok(!E.current&&!mine().length);console.log('  walking away ends it')}

/* ---- the director: now and then while walking, never the same twice, apart, out of sight ---- */
{
  const E=make(11),m=P.markets[0],seen=[];let t=0,x=m.x,dir=1,was=null;
  while(t<1500){t+=0.1;x+=dir*0.14;if(Math.abs(x-m.x)>60)dir=-dir;E.update(0.1,at(x,m.z,{fx:dir,fz:0}),0);const c=E.current;if(c&&c!==was){was=c;seen.push({t,id:c.def.id,x:c.x,z:c.z,far:c.def.far})}}
  assert.ok(seen.length>=4&&seen.length<=26,'some happen: '+seen.length);
  for(let i=1;i<seen.length;i++){const a=seen[i-1],b=seen[i];assert.notEqual(a.id,b.id);assert.ok(b.t-a.t>=59,'a minute apart');if(!b.far)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=80,'80 m apart')}
  E.dispose();assert.equal(mine().length,0);console.log(`  director: ${seen.length} events in 25 min`);
}

/* ---- the ball ---- */
const inWall=(E,b)=>{for(const s of P.solidsOf(((b.z+3584)/128|0)*60+((b.x+4352)/128|0))){const dx=b.x-s.x,dz=b.z-s.z;
  if(s.r!==undefined){if(Math.hypot(dx,dz)<s.r-0.05)return true}else{const c=Math.cos(s.yaw),n=Math.sin(s.yaw);if(Math.abs(dx*c-dz*n)<s.w/2-0.05&&Math.abs(dx*n+dz*c)<s.d/2-0.05)return true}}return false};
for(const [i,m] of P.markets.slice(0,4).entries()){
  const deeds=[],E=make(20+i,{onDeed:d=>deeds.push(d)}),eye=at(m.x+3,m.z+3);E.update(0,eye,0);if(!E.direct(0,'ball'))continue;
  const run=E.current,B=run.ctx.E,far=at(B.c.x+25,B.c.z);let kicks=0,v=0,worst=0;
  for(let t=0;t<60;t+=DT){E.update(DT,far,0);const b=B.ball;assert.ok(!inWall(E,b),'ball out of walls');assert.ok(b.y>=ground(b.x,b.z)-0.05);
    if(B.k>kicks)kicks=B.k;worst=Math.max(worst,Math.hypot(b.x-B.c.x,b.z-B.c.z))}
  assert.ok(kicks>8,'they pass it about: '+kicks);assert.ok(worst<20,'it stays with them: '+worst.toFixed(1));
  // join: walk into it
  const walkIn=()=>{const b=B.ball;b.vx=b.vy=b.vz=0;b.y=ground(b.x,b.z)+0.17;B.cool=0;const p=look(at(b.x,b.z+0.9),b);E.update(DT,p,0);for(let k=0;k<12&&!deeds.length;k++){p.z-=0.08;B.cool=0;b.x=p.x;b.z=p.z-0.5;b.vx=b.vz=b.vy=0;b.y=ground(b.x,b.z)+0.17;E.update(DT,p,0)}};
  walkIn();assert.deepEqual(deeds.map(d=>d.kind),['play'],'walking in joins');assert.ok(Math.hypot(B.ball.vx,B.ball.vz)>2,'and kicks');
  // take it, walk off, give it back by throwing it to a child
  const take=()=>{B.cool=1;const b=B.ball;b.vx=b.vy=b.vz=0;b.y=ground(b.x,b.z)+0.17;const p=look(at(b.x,b.z+1.2),b);E.update(DT,{...p,press:true},0);assert.equal(B.carrier,'me','picked up');return p};
  let p=take();for(let t=0;t<8;t+=DT)E.update(DT,p,0);assert.equal(B.st,'taken');
  assert.ok(B.kids.some(k=>Math.hypot(k.x-p.x,k.z-p.z)<2.5),'they come after it');
  look(p,B.kids[0]);p={...p,press:true,pitch:0};E.update(DT,p,0);assert.equal(B.carrier,null,'thrown');
  for(let t=0;t<12&&B.st!=='play';t+=DT)E.update(DT,{...p,press:false},0);assert.equal(B.st,'play','they have it back');
  // take it and keep it: they give up, and it was a theft; giving it back is a return
  p=take();for(let t=0;t<30;t+=DT)E.update(DT,p,0);assert.equal(B.st,'sulk');assert.ok(B.adult,'somebody grown comes');assert.ok(deeds.some(d=>d.kind==='steal'));
  for(let t=0;t<6;t+=DT)E.update(DT,p,0);
  const k=B.kids[0];Object.assign(p,{x:k.x,z:k.z+1,y:ground(k.x,k.z+1)});look(p,k);E.update(DT,{...p,press:true,pitch:-0.3},0);
  for(let t=0;t<14&&B.st!=='play';t+=DT)E.update(DT,p,0);assert.equal(B.st,'play');assert.equal(deeds.at(-1).kind,'return');
  E.dispose();assert.equal(mine().length,0);console.log(`  ball at market ${i}: ${kicks} passes, join / throw back / sulk / return ok`);
}

/* ---- two visitors, through the room's own host rule ---- */
{
  const def=(await import('../src/door-rooms/aritor.js')).default,room={members:new Map([['a',1],['b',2]])},wire=[],C={};
  const io={publish:(op,m,to)=>wire.push([to,JSON.parse(JSON.stringify(m.data))])};
  for(const id of ['a','b'])C[id]=make(id==='a'?31:47,{send:d=>def.hostEvent({i:0,kind:'ev',data:JSON.parse(JSON.stringify(d))},id,room,io)});
  const m=P.markets[0],A=at(m.x+3,m.z+3),Bp=at(m.x-3,m.z+3),pump=()=>{for(const [to,d] of wire.splice(0))C[to].recv(d)};
  C.a.update(0,A,0);C.b.update(0,Bp,0);assert.ok(C.a.direct(0,'ball'));pump();
  const a=C.a.current.ctx.E,b=C.b.current.ctx.E;assert.equal(b.kids.length,a.kids.length);
  const gap=()=>Math.hypot(a.ball.x-b.ball.x,a.ball.z-b.ball.z),step=(s,pa=A,pb=Bp)=>{for(let t=0;t<s;t+=DT){C.a.update(DT,pa,0);C.b.update(DT,pb,0);pump()}};
  for(let t=0;t<30;t+=DT){step(DT);assert.ok(gap()<0.3,'in step at '+t.toFixed(1)+' s: '+gap().toFixed(2))}
  // b takes the ball: a sees it go
  b.cool=1;b.ball.vx=b.ball.vz=b.ball.vy=0;b.ball.y=ground(b.ball.x,b.ball.z)+0.17;const p=look(at(b.ball.x,b.ball.z+1.2),b.ball);
  C.b.update(DT,{...p,press:true},0);pump();assert.equal(a.carrier,'other');step(4,A,p);assert.ok(gap()<0.5,'the carried ball is where b is: '+gap().toFixed(2));assert.equal(a.st,'taken');
  // a late comer gets it from the host's record
  const late=make(5);late.shared(room.shared.ev);late.update(DT,A,0);assert.equal(late.current.ctx.E.carrier,'other');late.dispose();
  C.a.dispose();C.b.dispose();assert.equal(mine().length,0);console.log('  two visitors stay in step');
}

/* ---- curiosities ---- */
{
  const scene=new THREE.Scene(),stage=createStage({scene}),m=P.markets[0],y=ground(m.x,m.z),heard=[];
  const cur=createCurios({P:{curios:[{kind:'gadoscope',x:m.x,y,z:m.z-1},{kind:'basin',x:m.x+20,y,z:m.z-1}]},stage,sfx:n=>heard.push(n)});
  assert.equal(cur.update(DT,at(m.x,m.z),true).zoom,1,'look through');assert.equal(cur.update(DT,at(m.x,m.z),false).zoom,0);
  cur.update(DT,at(m.x+20,m.z,{press:true}),false);for(let i=0;i<90;i++)cur.update(DT,at(m.x+20,m.z),false);assert.ok(heard.includes('aritorCoin'));assert.equal(stage.count(),0);
  cur.dispose();stage.dispose();console.log('  curiosities ok');
}
life.dispose();console.log('aritor_events_test ok');
