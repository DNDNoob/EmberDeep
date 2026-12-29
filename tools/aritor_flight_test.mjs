// The metal dragon of Aritor, in node: the hiding place, what it flies over (air.js), how it flies (flight.js), and getting on and off, roofs
// and a party (dragon-ride.js, the host's side in door-rooms/aritor.js).    node tools/aritor_flight_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {createAir,EDGE} from '../src/aritor/air.js';
import {createFlight,METAL_DRAGON as D} from '../src/flight.js';
import {createDragonRide} from '../src/aritor/dragon-ride.js';
import {dragonParts} from '../src/assets/metal-dragon.js';
import {LOT} from '../src/aritor/plan.js';
import {WORLD,LAND} from '../src/aritor/config.js';
import {mulberry32} from '../src/lib/rng.js';
import room from '../src/door-rooms/aritor.js';

const P=planQueries(await buildPlan(7)),W=createWalk(P),A=createAir(P,W),rnd=mulberry32(11),DT=1/30;
for(const _ of A.prepare());assert.ok(A.ready);
const den=P.den,door=P.place('door');

/* ---- the hiding place ---- */
{
  const away=Math.hypot(den.x-door.x,den.z-door.z);assert.ok(away>60&&away<160,'a short walk from the door, not beside it');
  assert.ok(A.good(den.x,den.z,den.yaw)&&A.beside(den),'the dragon stands level there with room to climb on');
  for(let a=0;a<48;a++)for(const r of [0,3,D.span+0.2])assert.ok(A.floor(den.x+Math.cos(a*Math.PI/24)*r,den.z+Math.sin(a*Math.PI/24)*r)<den.y+2,'open sky over it');
  // along the old trail from the path
  const b={x:den.trail[0][0],z:den.trail[0][1]},from={...b};let i=1,n=0;
  while(i<den.trail.length&&n++<2500){const [x,z]=den.trail[i],d=Math.hypot(x-b.x,z-b.z);if(d<(i===den.trail.length-1?3.4:1)){i++;continue}b.x+=(x-b.x)/d*0.1;b.z+=(z-b.z)/d*0.1;W.collide(b,from)}
  assert.equal(i,den.trail.length,'one can walk there');console.log('  hiding place',away.toFixed(0)+' m from the door');
}

/* ---- flying ---- */
const run=(F,s,it,each)=>{for(let i=0;i<s/DT;i++){const ev=F.step(DT,it);each?.(ev);assert.ok(Number.isFinite(F.body.x+F.body.y+F.body.z+F.body.yaw+F.body.pitch+F.body.roll));
  if(F.mode!=='landed')assert.ok(F.body.y>=A.floor(F.body.x,F.body.z)-0.6,`through something at ${F.body.x.toFixed(0)},${F.body.z.toFixed(0)}`)}};
{
  const F=createFlight(D,A,A.spot(den.x,den.z,0)),b=F.body,y=b.y;
  run(F,1,{});assert.equal(F.mode,'landed','it waits');run(F,1,{turn:1,fwd:-1});assert.equal(F.mode,'landed');
  run(F,3,{rise:1});assert.ok(b.y>y+25,'up');run(F,6,{});const h=b.y;run(F,10,{});assert.ok(Math.abs(b.y-h)<0.05&&F.speed<0.05,'it hangs still with nothing held');
  run(F,3,{rise:1});run(F,5,{fwd:1,yaw:0});assert.ok(F.speed>D.cruise*0.9&&F.speed<D.cruise*1.05,'cruising');
  run(F,5,{fwd:1,surge:true,yaw:0});assert.ok(F.speed>D.surge*0.92);run(F,3,{fwd:-1,yaw:0});assert.ok(F.speed<D.reverse+0.5,'the brake stops it');
  run(F,3,{fwd:1,yaw:0});const x=b.x;run(F,3,{fwd:1,yaw:Math.PI/2});assert.ok(b.x>x+40&&Math.abs(b.yaw-Math.PI/2)<0.15,'it goes where the rider looks');
  run(F,0.6,{fwd:1,yaw:b.yaw+2});assert.ok(b.roll>0.2,'banked to the right');
  let turned=0;run(F,1,{turn:1},ev=>turned+=ev.turned);assert.ok(Math.abs(turned-D.stick)<0.1,'the turn stick swings the look');
  run(F,60,{rise:1});assert.ok(b.y<=D.ceiling+0.01&&b.y>D.ceiling-3,'a thousand feet and no more');
  run(F,3.5,{fwd:1,pitch:-0.9,yaw:0});assert.ok(F.speed>D.cruise*1.2,'a dive is faster');
  run(F,150,{fwd:1,surge:true,yaw:0});assert.ok(b.z>=LAND.z0-EDGE-1&&b.z<LAND.z0,'the lake wind holds at the edge of the island\'s waters');run(F,5,{fwd:1,yaw:Math.PI});assert.ok(b.z>LAND.z0-EDGE+20,'and lets it go home');
  F.place({x:door.x,y:40,z:door.z-300,yaw:0});F.mode='fly';run(F,20,{rise:-1});assert.ok(b.y>A.tide+0.8&&b.y<A.tide+3.5,'over the lake it skims');assert.equal(F.land(),false,'and does not set down on water');assert.equal(F.mode,'fly');
  console.log('  flying ok');
}
{
  let down=0,none=0,on=0,slow=0;
  for(let k=0;k<30;k++){
    const l=(rnd()*P.lots.length/LOT|0)*LOT,s=A.spot(P.lots[l],P.lots[l+1],rnd()*6);assert.ok(s,'every street has somewhere to land');if(s.roof)on++;
    const F=createFlight(D,A,s);let yaw=s.yaw;
    for(let j=0;j<8;j++)run(F,2.5,{fwd:rnd()<0.8?1:-1,rise:[1,0,-1][rnd()*3|0],surge:rnd()<0.4,yaw:yaw+=(rnd()-0.5)*3,pitch:(rnd()-0.6)*1.2});
    if(F.mode!=='landed'&&!F.land()){assert.ok(A.water(F.body.x,F.body.z)||!W.inside(F.body.x,F.body.z)||A.floor(F.body.x,F.body.z)>0,'only refuses where there is nowhere');none++;continue}
    let t=0;while(F.mode==='land'&&t<45){run(F,0.5,{});t+=0.5}assert.equal(F.mode,'landed','it gets down');slow=Math.max(slow,t);
    const q=F.body,by=A.beside({...q,roof:A.stand(q.x,q.z)!==null});assert.ok(by,'and its rider can get off');if(!by.roof)assert.ok(!W.blocked(by.x,by.z));down++}
  assert.ok(down>=20&&on>5);console.log(`  ${down} landings (longest ${slow} s), ${none} refused`);
}

/* ---- riding it ---- */
const mat=()=>new THREE.MeshBasicMaterial();
function visitor(id,wire){
  const S={yaw:0,pitch:0,peers:new Map(),said:[],walker:{b:{x:den.x,y:0,z:den.z-2.4,vx:0,vy:0,vz:0}},last:{x:0,z:0},cam:new THREE.PerspectiveCamera(72,1.6,0.1,1000)};
  S.R=createDragonRide({P,walk:W,air:A,o:{roomPeers:()=>S.peers,control:k=>k},walker:S.walker,last:S.last,scene:new THREE.Scene(),shadowScene:new THREE.Scene(),materials:{solid:mat(),shadow:mat()},snd:n=>S.said.push(n),send:m=>wire?.(id,m)});
  S.walker.b.y=W.ground(den.x,den.z-2.4);S.yaw=Math.PI;
  S.go=(sec,inp={},press=false)=>{for(let i=0;i<Math.max(1,sec/DT);i++){S.R.update(DT,S,{mx:0,my:0,...inp},press&&i===0,false);S.cam.position.set(S.walker.b.x,S.walker.b.y+1.6,S.walker.b.z);S.R.draw(DT,S.cam.position);const c=S.R.camera(DT,S,S.cam);if(c)assert.ok(c.position.y>A.hard(c.position.x,c.position.z)+0.5,'the camera stays out of the ground')}};
  return S;
}
{
  const S=visitor('a'),R=S.R,b=S.walker.b;
  assert.ok(W.blocked(den.x,den.z),'parked, it is solid');S.go(0.1);assert.match(R.label,/press/);S.yaw=0;S.go(0.1);assert.equal(R.label,'','only when faced');S.yaw=Math.PI;
  S.go(0.1,{},true);assert.ok(R.riding&&R.mode==='landed'&&!W.blocked(den.x,den.z));assert.ok(b.y>den.y+1.5,'up on the deck');S.go(1);assert.equal(R.mode,'landed');
  S.go(3,{jump:true});assert.ok(R.body.y>den.y+25);const eye=Math.hypot(b.x-R.body.x,b.z-R.body.z);assert.ok(eye<1.6,'the rider stays in the saddle');
  assert.equal(R.toggleView(),'From the saddle');assert.equal(R.camera(DT,S,S.cam),null);R.toggleView();assert.ok(R.camera(DT,S,S.cam));
  // onto the library's roof, off, about on it, and on again
  const lib=P.place('library');R.flight.place({x:lib.x,y:A.floor(lib.x,lib.z)+15,z:lib.z,yaw:0});R.flight.mode='fly';S.go(0.1,{},true);assert.equal(R.mode,'land');S.go(0.5);S.go(0.2,{my:-1});assert.equal(R.mode,'fly','a push of the stick takes the reins back');S.go(0.1,{},true);S.go(20);assert.equal(R.mode,'landed');
  S.go(0.1,{},true);assert.ok(!R.riding&&R.roof,'standing on the roof');const top=b.y;assert.ok(top>lib.y+20);
  for(let i=0;i<600;i++){const a=(i/60|0)*2.1;b.x+=Math.sin(a)*0.2;b.z-=Math.cos(a)*0.2;A.collide(b,S.last);b.y=A.stand(b.x,b.z);assert.ok(b.y>lib.y+8,'nobody walks off the edge')}
  // left up there alone, it goes home
  Object.assign(b,{x:door.x,y:W.ground(door.x,door.z-3),z:door.z-3});S.go(9);assert.ok(Math.hypot(R.body.x-den.x,R.body.z-den.z)<0.1,'a dragon nobody can reach goes back to the woods');
  // the pull of a watcher, and nonsense from the wire
  R.apply([1,50,2,0,0,0,1]);R.apply('x');R.recv({op:'off',at:[1,2]},'z');R.recv(null,'z');R.shared({by:null,at:[NaN,0,0,0]});assert.ok(Number.isFinite(R.body.x));
  R.dispose();assert.ok(!W.blocked(den.x,den.z),'and leaves nothing behind');console.log('  riding ok, '+(dragonParts().reduce((n,q)=>n+q.geometry.index.count/3,0)|0)+' triangles');
}
{
  // two visitors and the host's rule between them
  const V=new Map(),host={shared:{step:2},members:new Map([['a',1],['b',1]])},io={publish:(ch,m,to)=>V.get(to)?.R.recv(m.data,m.id)};
  const wire=(id,m)=>room.hostEvent({kind:'dragon',data:m,i:1},id,host,io);
  const a=visitor('a',wire),b=visitor('b',wire);V.set('a',a);V.set('b',b);
  const pose=(s,to,id)=>{const q=s.walker.b;to.peers.set(id,{pose:[q.x,q.y,q.z,s.yaw,s.pitch,1.6],at:performance.now()})};
  a.go(0.1,{},true);assert.equal(host.shared.dragon.by,'a');assert.equal(host.shared.step,2,'the hour is kept');
  b.go(0.1,{},true);assert.ok(!b.R.riding,'one rider at a time');
  // both at once: the host has already said yes to the first
  b.R.recv({op:'off',at:b.R.state().rest},'a');b.go(0.1,{},true);assert.ok(!b.R.riding&&b.said.includes('aritorDragonNo'),'the second is told no');
  const real=performance.now.bind(performance);let clock=real();performance.now=()=>clock;
  a.yaw=0.6;for(let i=0;i<240;i++){a.go(DT,{jump:i<60,my:i<60?0:-1});clock+=1000*DT;if(i%3===0)pose(a,b,'a');b.go(DT)}
  const gap=()=>Math.hypot(a.R.body.x-b.R.body.x,a.R.body.y-b.R.body.y,a.R.body.z-b.R.body.z);assert.ok(a.R.flight.speed>25&&gap()<6,`seen where it is (${gap().toFixed(1)} m off at speed)`);
  const av=new THREE.Group();av.userData.doorBody={};b.R.seatPeer('a',av);b.R.poseAvatar(av,'a');assert.ok(Math.hypot(av.userData.doorBody.x-b.R.body.x,av.userData.doorBody.z-b.R.body.z)<2,'their friend stands in the saddle');
  // the rider vanishes in the air: it is found where it last stood
  host.members.delete('a');for(let i=0;i<120;i++){clock+=1000*DT;b.go(DT)}assert.equal(b.R.state().by,null);assert.ok(Math.hypot(b.R.body.x-den.x,b.R.body.z-den.z)<0.1);
  b.yaw=Math.PI;b.go(0.1,{},true);assert.ok(b.R.riding);assert.equal(host.shared.dragon.by,'b','and the next may have it');
  // whoever comes in later is told
  const c=visitor('c');c.R.shared(host.shared.dragon);assert.equal(c.R.state().by,'b');
  performance.now=real;for(const v of [a,b,c])v.R.dispose();console.log('  party ok');
}
console.log('flight ok');
