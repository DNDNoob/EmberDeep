// Buying, riding and calling a mount in Aritor, without a browser: the yards stand clear on the real plan, nothing one can ride ever ends up in a
// wall, a shop or deep water or shuts its rider in, what is bought is paid for and kept, a call brings it, and a friend's game hears of it.
// node tools/aritor_mounts_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {SEED} from '../src/aritor/config.js';
import {createWalk} from '../src/aritor/walk.js';
import {createCarriages} from '../src/aritor/carriages.js';
import {KINDS,ORDER,cleanMounts,validMount,SAVE_KEY} from '../src/aritor/mounts/kinds.js';
import {yardsOf} from '../src/aritor/mounts/yards.js';
import {createMover,besideOf,comingFrom} from '../src/aritor/mounts/move.js';
import {createMounts,raiseYards} from '../src/aritor/mounts/mounts.js';
import {createPlaces} from '../src/aritor/people/where.js';
import {places as mapPlaces} from '../src/journal/maps/aritor-facts.js';
import {mulberry32} from '../src/lib/rng.js';

/* ---------- what is saved and what is told ---------- */
for(const junk of [null,1,'x',[],{},{v:2,own:{horse:.1}},{v:1,own:{dragon:.1},out:'dragon'},{v:1,own:{__proto__:{horse:1}}}])assert.deepEqual(cleanMounts(junk).own,{},'junk is nobody\'s mount');
{const r=cleanMounts({v:1,own:{horse:5,skizat:.25},out:'horse',at:[1,2,3,NaN]});assert.equal(r.own.horse,KINDS.horse.tints[0]);assert.equal(r.own.skizat,.25);assert.equal(r.out,'horse');assert.equal(r.at,null)}
assert.equal(cleanMounts({v:1,own:{donkey:.1},out:'horse'}).out,'donkey','what is out is something one has');
assert.ok(validMount(null)&&validMount({k:'horse',c:.5,r:1})&&validMount({k:'skizat',c:.5,at:[1,2,3,4]}));
for(const m of [undefined,{},{k:'horse',c:2,r:1},{k:'cow',c:.1,r:1},{k:'horse',c:.1},{k:'horse',c:.1,at:[1,2,3]},{k:'horse',c:.1,at:[1,9e9,3,0]},{k:'horse',c:.1,r:1,x:'y'.repeat(300)}])assert.ok(!validMount(m),JSON.stringify(m)?.slice(0,60));
{const c=ORDER.map(k=>KINDS[k]);for(let i=1;i<c.length;i++)assert.ok(c[i].price>c[i-1].price&&c[i].run>c[i-1].run,'a dearer one is faster');assert.ok(c.every(K=>K.go>6.97),'all of them faster than walking')}

/* ---------- the yards on the real plan ---------- */
const P=planQueries(await buildPlan(SEED));P.coaches??=createCarriages(P);const free0=createWalk(P),Y=yardsOf(P);
assert.deepEqual(Y.map(y=>y.id),['north','arena']);assert.ok(yardsOf(P)===Y,'worked out once');
for(const y of Y)for(const q of [y.dealer,y.out,y.front,...y.stalls])assert.ok(!free0.blocked(q.x,q.z)&&free0.land(q.x,q.z,q.y??undefined),y.id+' stands on clear ground');
const yards=raiseYards(P),walk=createWalk(P);
for(const y of Y){assert.ok(walk.blocked(y.stalls[0].x,y.stalls[0].z),'the stalls are solid');for(const q of [y.dealer,y.out,y.front])assert.ok(!walk.blocked(q.x,q.z),y.id+' has room before it')}
{const L=createPlaces(P),w=L.find('where can I find a horse?');assert.equal(w?.key,'stables');assert.equal(L.find('where do they sell skizats')?.key,'stables');assert.equal(w.sites.length,2);assert.equal(mapPlaces(P).filter(p=>p.name==='Stables').length,2)}

/* ---------- riding all over, at a gallop, with no care at all ---------- */
const barred=(x,z,y)=>!!(P.storeAt?.(x,z)||P.civicAt?.(x,z,y)||P.arena?.holds(x,z)||P.float&&P.float.at(x,z)!==null);
for(const k of ORDER)for(const y of Y){
  const K=KINDS[k],M=createMover(K,{walk,barred}),rnd=mulberry32(77+k.length),dt=1/30;M.place({...y.out,h:y.out.heading});let want=y.out.heading,stuck=0,far=0,top=0;
  for(let i=0;i<30*70;i++){
    const e=M.step(dt,{go:1,turn:0,run:true,leap:rnd()<.01},want),b=M.b;far+=e.moved;top=Math.max(top,b.v);if(b.v<.5)stuck++;else stuck=0;if(stuck>12||i%450===449){want+=1.2+rnd()*2;stuck=0}
    assert.ok(Number.isFinite(b.x+b.y+b.z+b.h+b.v));assert.ok(!barred(b.x,b.z,b.y),k+' went indoors');assert.ok(P.heightAt(b.x,b.z)>-.95||P.deckAt(b.x,b.z)!==null,k+' in deep water');assert.ok(b.y>=walk.ground(b.x,b.z,b.y)-.02);
    if(b.air)continue;assert.ok(!walk.blocked(b.x,b.z,b.y,.25),`${k} stands in something at ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
    if(i%40===0){const q=besideOf(K,b,walk);assert.ok(!walk.blocked(q.x,q.z,q.y,.25)&&Math.abs(q.y-b.y)<.7,k+' lets its rider down on clear ground')}
  }
  assert.ok(far>180&&top>K.run*.9,`${k} from ${y.id} got ${far|0} m, at most ${top.toFixed(1)} m/s`);
}
// it leaps a wall as high as a fence, but no house
{const K=KINDS.horse,o={x:0,z:0,yaw:0,w:30,d:.4,top:1.1},flat={ground:()=>0,land:()=>true,inside:()=>true,blocked:(x,z,y=0,r=.3)=>o.top>y+.25&&Math.abs(x)<15+r&&Math.abs(z)<.2+r};
  const go=(leapAt,top)=>{o.top=top;const M=createMover(K,{walk:flat});M.place({x:0,y:0,z:14,h:0});for(let i=0;i<150;i++)M.step(1/30,{go:1,run:true,leap:M.b.z<leapAt},0);return M.b.z};
  assert.ok(go(4.2,1.1)<-4,'over a fence');assert.ok(go(-99,1.1)>.3,'not through it');assert.ok(go(4.2,3)>.3,'and not over a wall')}

/* ---------- buying, calling, a friend ---------- */
const life=()=>({herd:{guests:new Set()},fauna:{guests:new Set()},actors:[],standing:()=>[],actor(q){const a={...q,remove(){}};this.actors.push(a);return a}});
function visit({store,coins=1000,peers=new Map(),sent=[]}={}){
  const y=raiseYards(P),L=life(),said=[],b={x:0,y:0,z:0},last={},purse={account:{setil:coins},pay(n){if(this.account.setil<n)return false;this.account.setil-=n;return true}},S={yaw:0,pitch:0};
  const A=createMounts({P,yards:y,walk:createWalk(P),o:{control:()=>'E',roomPeers:()=>peers},b,last,life:L,W:{},scene:new THREE.Scene(),shadowScene:new THREE.Scene(),say:t=>said.push(t),purse:()=>purse,load:k=>store[k]?JSON.parse(store[k]):null,save:(k,v)=>{store[k]=JSON.stringify(v)},send:m=>sent.push(m)});
  const at=(q,yaw)=>{b.x=q.x;b.z=q.z;b.y=walk.ground(q.x,q.z);S.yaw=yaw},eye={get x(){return b.x},get y(){return b.y+1.6},get z(){return b.z}};
  const step=(n=1,input={},press=false)=>{let r;for(let i=0;i<n;i++){r=A.update(1/30,S,input,press&&!i,false);A.draw(1/30,eye)}return r};
  const front=i=>{const q=Y[1].stock?.[i]||Y[1].stalls[i],[x,z]=toWorld(Y[1],(i-1.5)*2.3,-.9);at({x,z},Math.atan2(q.x-x,-(q.z-z)));return q};
  return {A,L,b,S,said,purse,step,front,at,store,sent};
}
{
  const store={},peers=new Map([['p',{pose:[0,0,0,0,0,1.6],at:0}]]),V=visit({store,coins:300,peers});V.front(1);V.step();
  assert.match(V.A.label,/buy a warhorse, 4 gado/);V.step(1,{},true);assert.match(V.A.label,/pay 4 gado/);assert.equal(V.purse.account.setil,300,'asked first');
  V.step(1,{},true);assert.equal(V.purse.account.setil,44);assert.equal(V.A.record.out,'warhorse');assert.equal(JSON.parse(store[SAVE_KEY]).out,'warhorse');assert.ok(V.L.herd.guests.size>=1);
  V.front(2);V.step();V.step(1,{},true);assert.match(V.said.at(-1),/6 gado, friend. You have 5 duoa and 4 setil/);assert.equal(V.purse.account.setil,44,'no coin, no skizat');
  // onto it, off down the street, and down again
  const m=V.A.where();V.at({x:m.x+1.2,z:m.z},-Math.PI/2);V.step();assert.match(V.A.label,/ride/);V.step(1,{},true);assert.ok(V.A.riding);assert.deepEqual(V.sent.at(-1),{k:'warhorse',c:V.A.record.own.warhorse,r:1});
  const x=V.b.x,z=V.b.z;for(let i=0;i<120;i++)V.step(1,{my:-1,sprint:true,mx:i<20?.6:0});assert.ok(Math.hypot(V.b.x-x,V.b.z-z)>15,'it went');assert.ok(V.b.y>walk.ground(V.b.x,V.b.z)+.5,'the rider is up on it');
  V.step(1,{},true);V.step(60);assert.ok(!V.A.riding,'it stops and the rider gets down');assert.ok(!walk.blocked(V.b.x,V.b.z));const left=V.A.where();assert.ok(Math.hypot(left.x-V.b.x,left.z-V.b.z)<2.5);
  // another visit finds it there, and a whistle from across the city brings it
  V.A.dispose();const W=visit({store,peers});assert.ok(Math.hypot(W.A.where().x-left.x,W.A.where().z-left.z)<.1,'it is where it was left');
  const door=P.place('door');W.at({x:door.x,z:door.z-1.8},0);assert.ok(W.A.call(W.S));for(let i=0;i<30*12&&W.A.state!=='stand';i++)W.step();assert.equal(W.A.state,'stand');{const q=W.A.where();assert.ok(Math.hypot(q.x-W.b.x,q.z-W.b.z)<7.5,'it came')}
  // one of a kind: the next press at a stall takes out what is already one's own
  W.A.give('donkey',Y[1]);assert.equal(W.A.record.out,'donkey');W.front(1);W.step();assert.match(W.A.label,/take out your warhorse/);const had=W.purse.account.setil;W.step(1,{},true);assert.equal(W.A.record.out,'warhorse');assert.equal(W.purse.account.setil,had);
  W.A.dispose();
}
{
  // a friend: told it stands, told it is ridden, and followed by their pose
  const now=performance.now(),poses=new Map([['7',{pose:[10,0,10,0,0,1.6],at:now}]]),V=visit({store:{},peers:poses}),K=KINDS.horse,y=Y[0].out;V.at({x:y.x,z:y.z+4},0);
  V.A.recv({k:'cow',c:1,r:1},'7');assert.equal(V.A.rides('7'),null);V.A.recv({k:'horse',c:.5,at:[y.x,walk.ground(y.x,y.z),y.z,1]},'7');V.step(3);const g=[...V.L.herd.guests].find(g=>g.tint===.5&&g.on);assert.ok(g&&Math.hypot(g.x-y.x,g.z-y.z)<.1);
  let hit=0;V.A.near(y.x,y.z,s=>{if(Math.hypot(s.x-y.x,s.z-y.z)<1)hit++});assert.equal(hit,2,'one that stands is walked round');
  V.A.recv({k:'horse',c:.5,r:1},'7');poses.set('7',{pose:[y.x,walk.ground(y.x,y.z)+K.seat[0]-.915,y.z,1,0,1.6],at:now+100});V.step(2);const p=V.A.peer('7');assert.ok(p&&Math.hypot(p.x-y.x,p.z-y.z)<.3&&p.y>walk.ground(y.x,y.z)+.4);assert.ok(V.A.rides('7'));
  V.A.recv(null,'7');V.step();assert.equal(V.A.peer('7'),null);V.A.dispose();
}
yards.dispose();
console.log('aritor mounts ok');
