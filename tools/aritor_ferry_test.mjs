// The bay's ferries and farm islands (src/aritor/{ferry,isles,afloat,ferry-ride}.js) without a page: the line and its timetable, a whole loop
// aboard, stepping off at every stop, walking every landing and the great old island, the fare, and boats clear of everything.
import assert from 'node:assert/strict';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {createSeats} from '../src/aritor/sit.js';
import {SEED,DAY_MINUTES} from '../src/aritor/config.js';
import {SERCIE} from '../src/aritor/map.js';
import {skyAtTime} from '../src/aritor/hours.js';
import {isleOf,STAGE,DECK} from '../src/aritor/isles.js';
import {FERRY,ferryAt,fromBoat,toBoat,onDeck,BENCHES,nextCall} from '../src/aritor/ferry.js';
import {createFerryRide,whenAt,validAboard,FARE} from '../src/aritor/ferry-ride.js';
import {newAccount,createAccount} from '../src/aritor/trade/account.js';
import {createRoomWalker} from '../src/movement.js';

const plan=await buildPlan(SEED),P=planQueries(plan),walk=createWalk(P),F=P.ferry,RATE=1/(DAY_MINUTES*60),TAU=Math.PI*2;
const ang=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
// ---- islands
{const great=P.isles.filter(I=>I.great);assert.equal(great.length,1);const L=isleOf(great[0]);let sum=0;for(let i=0;i<360;i++)sum+=L.edge(i/360*TAU);
  assert.ok(sum/360*2>1609,'the great island is not a mile across: '+(sum/180|0));assert.ok(L.huts.length>=12&&L.hills.length>=8&&L.trees.length>300);
  console.log(`ok  the old island is ${sum/180|0} m across: ${L.huts.length} huts, ${L.hills.length} root hills, ${L.trees.length} trees`)}
// ---- the line: 6 to 8 islands and back, nothing in the way
{const names=F.stops.map(s=>s.key);assert.equal(new Set(names).size,names.length);const n=F.stops.filter(s=>s.isle).length;assert.ok(n>=6&&n<=9);assert.ok(F.stops.some(s=>s.isle?.great));
  const b={},A=P.places.filter(p=>p.id==='quay'&&p.pier);let least=[1e9,1e9,1e9],turn=0,was=null;
  for(let i=0;i<9000;i++){ferryAt(P,0,i/9000*FERRY.period,b);
    for(const lz of [-22,-FERRY.l/2,0,FERRY.l/2])for(const lx of [-1,1]){const [x,z]=fromBoat(b,lx*(lz<-10?2:FERRY.w/2),lz);
      for(const I of P.isles){const dx=x-I.x,dz=z-I.z;if(dx*dx+dz*dz>(I.r+40)**2)continue;least[0]=Math.min(least[0],Math.hypot(dx,dz)-isleOf(I).edge(((Math.atan2(dz,dx)%TAU)+TAU)%TAU));
        for(const d of isleOf(I).decks){const c=Math.cos(d.yaw),s=Math.sin(d.yaw),u=dx-d.x,v=dz-d.z;assert.ok(!(Math.abs(u*c-v*s)<d.w/2+0.3&&Math.abs(u*s+v*c)<d.d/2+0.3),`a ferry through a landing of isle ${I.n}`)}}
      least[1]=Math.min(least[1],-P.shoreAt(x,z));least[2]=Math.min(least[2],Math.hypot(x-SERCIE.x,z-SERCIE.z));
      assert.ok(P.deckAt(x,z)===null&&P.float.stage(x,z)===null,'a ferry through a pier')}
    if(was)turn=Math.max(turn,ang(b.yaw-was.yaw)/Math.max(0.5,Math.abs(b.s-was.s)));was={...b}}
  void A;assert.ok(least[0]>5,'isle '+least[0]);assert.ok(least[1]>20,'shore '+least[1]);assert.ok(least[2]>180,'rock '+least[2]);assert.ok(turn<0.045,'too sharp a turn '+turn);
  console.log(`ok  a line of ${(F.length/1000).toFixed(1)} km with ${n} islands, ${F.speed.toFixed(1)} m/s; at least ${least[0].toFixed(0)} m from any island, ${least[1].toFixed(0)} m from the shore`)}
// ---- the timetable: a pure function of the clock, smooth, one boat a place, and never a long wait
{const Q=planQueries(await buildPlan(SEED)),a={},c={};for(let i=0;i<400;i++){const t=40+i*0.0137,k=i%FERRY.boats;ferryAt(P,k,t,a);ferryAt(Q,k,t,c);assert.deepEqual(a,c)}
  for(let k=0;k<FERRY.boats;k++){let q=ferryAt(P,k,50),dt=0.1*RATE,speed=null;for(let i=1;i<9000;i++){const n=ferryAt(P,k,50+i*dt),d=Math.hypot(n.x-q.x,n.z-q.z);assert.ok(d<F.speed*0.1+0.12,`boat ${k} leaps ${d}`);assert.ok(ang(n.yaw-q.yaw)<0.05);assert.ok(speed===null||Math.abs(d/0.1-speed)<0.8,'a jolt');speed=d/0.1;q=n}}
  let wait=0;for(let i=0;i<F.stops.length;i++)for(let t=0;t<1;t+=0.005)wait=Math.max(wait,nextCall(P,i,t));assert.ok(wait<240,'wait '+wait);
  for(let t=0;t<0.7;t+=0.003){const all=P.float.boats.map((_,k)=>ferryAt(P,k,t));for(let i=0;i<6;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(all[i].x-all[j].x,all[i].z-all[j].z)>60)}
  assert.ok(Math.abs(ferryAt(P,0,3.2).x-ferryAt(P,0,3.2+FERRY.period).x)<1e-3);console.log(`ok  the timetable is the clock's: ${FERRY.boats} boats, at most ${wait|0} s between them`)}

// ---- a visitor: the room's own walker, clock and ride
let t=60.3,tide=0;
const body=(purse,rides=0)=>{const last={x:0,z:0},S={yaw:0},said=[];const w=createRoomWalker({o:{},eye:1.6,x:0,z:0,snap:0.35,collide:b=>{walk.collide(b,last);const g=walk.ground(b.x,b.z,b.y);if(b.y<g)b.y=g},groundAt:(x,z)=>walk.ground(x,z,w.b.y),sound:()=>{}});
  const V={w,b:w.b,last,S,said,sent:null};V.seats=createSeats(P,{walk,afloat:()=>V.ride.benches.flat(),send:(k,q)=>{V.claim=q}});
  V.ride=createFerryRide({P,walk,b:w.b,last,seats:V.seats,rides,purse:()=>purse,say:s=>said.push(s),send:q=>{V.sent=q}});
  V.put=(x,z)=>{Object.assign(w.b,{x,z,vx:0,vz:0,vy:0});last.x=x;last.z=z;w.b.y=walk.ground(x,z)};
  V.step=(dt,mx=0,my=0)=>{V.ride.carry(S);if(!V.seats.seat)w.step(dt,{mx,my},S.yaw);V.ride.settle(dt);V.seats.update(dt)};
  // walk to a place (given afresh each step), or give up
  V.go=(to,limit=60,near=0.35)=>{for(let q=0;q<limit;q+=0.05){clock(0.05);const [x,z]=to(),dx=x-w.b.x,dz=z-w.b.z;if(Math.hypot(dx,dz)<near){V.step(0.0001);return true}V.ride.carry(S);S.yaw=Math.atan2(to()[0]-w.b.x,-(to()[1]-w.b.z));w.step(0.05,{mx:0,my:-Math.min(1,Math.hypot(dx,dz))},S.yaw);V.ride.settle(0.05)}return false};
  return V};
const clock=dt=>{t+=dt*RATE;tide=skyAtTime(t).tide||0;P.float.set(t,tide)};
const purseOf=n=>{const A=createAccount({saved:{...newAccount(),setil:n}});return {pay:A.pay,get setil(){return A.setil}}};
const stageSpot=(i,lx=0,lz=STAGE.out)=>{const s=F.stops[i],I=s.isle;if(!I)return toWorld(F.stage,lx,lz);const [x,z]=isleOf(I).landings[0].at(lx,lz);return [I.x+x,I.z+z]};
const walkBy=(V,pts,near=0.6)=>pts.every(p=>V.go(()=>p,40,near));

// aboard at the harbor from the pier, once round, a pace off and on at every stop
{const purse=purseOf(3),V=body(purse),c=whenAt(P,0,t,3);t=c.t;clock(0);V.put(...toWorld(F.stage,0.3,-6));assert.ok(Math.abs(V.b.y-F.stage.top)<0.05);
  assert.ok(V.go(()=>stageSpot(0),12),'down the ramp');assert.ok(Math.abs(V.b.y-DECK-tide)<0.1);assert.equal(V.ride.aboard,-1);
  const q=P.float.boats[c.k];assert.equal(q.at,0);assert.ok(V.go(()=>fromBoat(q,0,0),12),'over the plank');assert.equal(V.ride.aboard,c.k);
  // standing still: the same spot on deck all the way, however rough the frames
  for(let i=1;i<=F.stops.length;i++){const n=i%F.stops.length;let far=0,[lx,lz]=toBoat(q,V.b.x,V.b.z),yaw=V.S.yaw+q.yaw,secs=0,r=0.31;V.go(()=>fromBoat(q,0.2,1),6,0.15);V.b.vx=V.b.vz=0;for(let j=0;j<20;j++){clock(0.05);V.step(0.05)}[lx,lz]=toBoat(q,V.b.x,V.b.z);yaw=V.S.yaw+q.yaw;
    while(q.at!==n||q.plank<1){r=(r*7.13+0.17)%1;const dt=0.016+r*r*0.35;clock(dt);V.step(dt);const [u,v]=toBoat(q,V.b.x,V.b.z);far=Math.max(far,Math.hypot(u-lx,v-lz));assert.ok(ang(V.S.yaw+q.yaw-yaw)<1e-3,'the view does not turn with the boat');assert.ok(Math.abs(V.b.y-q.y)<0.12,'off the deck');assert.equal(V.ride.aboard,q.k);secs+=dt;assert.ok(secs<400)}
    assert.ok(far<0.02,`drifted ${far} m between stops`);
    // walk ashore and back aboard in the time there is
    assert.ok(V.go(()=>stageSpot(n,0.4),10),`could not step off at ${F.stops[n].key}`);assert.equal(V.ride.aboard,-1);assert.ok(q.at===n);
    if(n){assert.ok(V.go(()=>fromBoat(q,0,0),12),`could not step back on at ${F.stops[n].key}`);assert.equal(V.ride.aboard,q.k)}}
  assert.ok(purse.setil<=3-FARE&&purse.setil>=0);assert.equal(V.said.filter(s=>/one setil/i.test(s)).length>0,true);console.log(`ok  a whole loop aboard, off and on at every stop; ${3-purse.setil} setil in fares`)}
// on the plank as it lifts; a bench; a leap of the clock; a slow frame
{const V=body(purseOf(9)),c=whenAt(P,2,t,3);t=c.t;clock(0);const q=P.float.boats[c.k];
  for(const lx of [FERRY.w/2+0.2,FERRY.w/2+1]){t=c.t;clock(0);V.ride.drop();V.put(...fromBoat(q,q.side*lx,0));for(let i=0;i<700;i++){clock(0.05);V.step(0.05)}const at=P.float.at(V.b.x,V.b.z);assert.ok(at!==null&&Math.abs(at-V.b.y)<0.1,'left in the water');assert.ok(lx<FERRY.w/2+0.5===(V.ride.aboard===c.k),'the wrong end')}
  t=c.t;clock(0);V.put(...fromBoat(q,0.6,3.3));V.step(0.01);assert.equal(V.ride.aboard,c.k);const s=V.ride.benches[c.k].find((_,i)=>BENCHES[i].lx>0&&BENCHES[i].lz===3.3),d=[s.x-V.b.x,s.z-V.b.z],l=Math.hypot(...d);
  const near=V.seats.near(V.b.x,V.b.z,d[0]/l,d[1]/l,0,V.b.y);assert.equal(near,s);assert.ok(V.seats.sit(s,V.b));for(let i=0;i<900;i++){clock(0.07);V.step(0.07);assert.ok(Math.hypot(V.b.x-s.x,V.b.z-s.z)<1e-6)}
  const W=body(purseOf(1));W.seats.remote('a',{...{x:s.x,z:s.z},fb:s.fb});clock(20);V.step(0.01);W.ride.carry(W.S);W.put(...fromBoat(q,0.6,3.3));W.ride.carry(W.S);const o=W.ride.benches[c.k][V.ride.benches[c.k].indexOf(s)];assert.equal(W.seats.near(W.b.x,W.b.z,(o.x-W.b.x)/l,(o.z-W.b.z)/l,0,W.b.y)===o,false,'the taken bench goes with the boat');
  V.seats.stand(V.b);V.step(0.01);assert.equal(V.ride.aboard,c.k);t+=0.21;clock(0);V.step(0.3);assert.equal(V.ride.aboard,c.k,'left behind by the dial');assert.ok(Math.abs(V.b.y-q.y)<0.1);
  // a party member sees him where he stands, a second late
  assert.ok(V.ride.snap().length===4&&validAboard({k:0,lx:1,lz:2,y:0})&&!validAboard({k:18,lx:1,lz:2,y:0})&&!validAboard({k:0,lx:NaN,lz:0,y:0}));for(let i=0;i<9;i++){clock(0.05);V.step(0.05)}W.ride.recv('v',V.sent);clock(1);V.step(0.05);const p=W.ride.peer('v');assert.ok(Math.hypot(p.x-V.b.x,p.z-V.b.z)<0.05);W.ride.recv('v',null);assert.equal(W.ride.peer('v'),null);
  console.log('ok  plank, bench, the dial, slow frames and a friend aboard')}
// the fare: a first ride free, refused at the harbor after that, and nobody left on an island
{const none=()=>purseOf(0),at=i=>{const c=whenAt(P,i,t,3);t=c.t;clock(0);return P.float.boats[c.k]},board=(V,i)=>{const q=at(i);V.put(...stageSpot(i));V.go(()=>fromBoat(q,0,0),6);for(let j=0;j<20;j++){clock(0.05);V.step(0.05)}return [V.ride.aboard===q.k,V.said.at(-1)]};
  assert.deepEqual(board(body(none()),0)[0],true);const [on,word]=board(body(none(),4),0);assert.equal(on,false);assert.match(word,/one setil/);assert.equal(board(body(none(),4),3)[0],true);console.log('ok  the fare')}
// ---- every landing's way in, and a long walk on the great island to the hamlet and up a root hill
for(const s of F.stops){if(!s.isle)continue;const I=s.isle,L=isleOf(I),V=body(null),i=F.stops.indexOf(s);clock(1);V.put(...stageSpot(i));const w=L.ways[0].map(([x,z])=>[I.x+x,I.z+z]);
  assert.ok(walkBy(V,w),`stuck on the way in at ${s.key}: ${V.b.x-I.x|0},${V.b.z-I.z|0}`);
  if(I.great)for(const u of L.ways.filter(u=>Math.hypot(u[0][0]-L.hamlet.x,u[0][1]-L.hamlet.z)<4)){const h=u.map(([x,z])=>[I.x+x,I.z+z]);assert.ok(walkBy(V,h,1.2),'stuck on the way to the root hills');assert.ok(walkBy(V,h.reverse(),1.2))}
  assert.ok(walkBy(V,w.slice().reverse()),'no way back at '+s.key)}
console.log('ok  every landing walked in and back');
// a floor under everything set down, and every step off an edge refused
{let n=0;for(const I of P.isles){const L=isleOf(I);for(const q of [...L.spots,...L.things,...L.trees]){if(I.r<32&&!I.stop)continue;n++;const h=L.floor(q.x,q.z);assert.ok(h!==null,`isle ${I.n}: ${q.act||q.kind||'tree'} stands over water`);assert.ok(Math.abs(h-(q.y??h))<0.7)}
    for(const h of L.holes)assert.equal(L.floor(h.x,h.z),null)}
  const I=F.stops[3].isle,L=isleOf(I);for(let i=0;i<40;i++){const a=i*TAU/40,e=L.edge(a);assert.equal(L.floor(Math.cos(a)*(e-1),Math.sin(a)*(e-1))===null||L.deckAt(Math.cos(a)*(e-1),Math.sin(a)*(e-1))!==null,true)}
  console.log(`ok  ${n} things on their feet`)}
console.log('all good');
