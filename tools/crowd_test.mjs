// Checks who in a crowd is drawn at which level (src/crowd/levels.js): the cap, nearest first, no flicker, dressed before seen, nobody missing.
import assert from 'node:assert/strict';
import {createLevels} from '../src/crowd/levels.js';
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const eye={x:0,y:1.6,z:0},person=(x,z)=>({x,y:0,z,on:true}),run=(L,people,s,h)=>{for(let i=0;i<s*60;i++)L.update(1/60,people,eye,h)};
{ // a packed square: never more than the cap, and it is the nearest who are full
  const log=[],L=createLevels({cap:5,spare:2,onSlot:(s,p)=>log.push([s,p])}),people=Array.from({length:90},()=>person((rnd()-.5)*40,(rnd()-.5)*40));
  run(L,people,3);
  const full=people.filter(p=>L.of(p).full===1),by=[...people].sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
  assert.equal(full.length,Math.min(5,by.filter(p=>Math.hypot(p.x,p.z,1.6)<7).length));
  assert.deepEqual(new Set(full),new Set(by.slice(0,full.length)),'the nearest are the full ones');
  for(const p of people){const l=L.of(p);assert.ok(Math.abs(l.full+l.mid+l.far-1)<1e-9,'everybody is drawn exactly once over')}
  assert.ok(L.slots.filter(Boolean).length<=7);
}
{ // someone walks up: dressed before they are full, and the change melts
  const L=createLevels(),p=person(0,-30);let dressedAt=0,fullAt=0,steps=0;
  while(p.z<-2){p.z+=1.4/60;L.update(1/60,[p],eye);const l=L.of(p);if(l.slot>=0&&!dressedAt)dressedAt=-p.z;if(l.full>0&&!fullAt)fullAt=-p.z;if(l.full>0&&l.full<1)steps++}
  assert.ok(dressedAt>fullAt+2,'dressed well before seen');assert.ok(steps>10,'melts over several frames');assert.equal(L.of(p).full,1);
}
{ // standing on the line does not flicker
  const L=createLevels(),p=person(0,-6.8);run(L,[p],1);const n=L.stats.changes;for(let i=0;i<600;i++){p.z=-6.8+Math.sin(i*.3)*.5;L.update(1/60,[p],eye)}
  assert.equal(L.stats.changes,n);
}
{ // two people trading places at the cap do not hand the last copy back and forth
  const L=createLevels({cap:1,spare:1}),a=person(0,-3),b=person(1,-3.1);run(L,[a,b],1);const n=L.stats.changes;
  for(let i=0;i<600;i++){a.z=-3-Math.sin(i*.2)*.15;b.z=-3+Math.sin(i*.2)*.15;L.update(1/60,[a,b],eye)}assert.equal(L.stats.changes,n);
}
{ // behind the camera counts as farther; leaving gives the copy back; a slow download shows the light copy meanwhile
  const L=createLevels({cap:1,spare:0}),front=person(0,-5),back=person(0,4);run(L,[front,back],1,{x:0,z:-1});assert.equal(L.of(front).full,1);
  front.on=false;run(L,[front,back],1,{x:0,z:-1});assert.equal(L.of(back).full,1);
  let ready=false;const W=createLevels({isReady:()=>ready}),p=person(0,-3);run(W,[p],1);assert.equal(W.of(p).mid,1);ready=true;run(W,[p],1);assert.equal(W.of(p).full,1);
}
console.log('crowd_test: ok');
