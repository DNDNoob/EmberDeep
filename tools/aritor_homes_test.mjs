// Aritor's ordinary houses (src/aritor/homes.js): what share of them can be entered, and 500 taken at random walked into and out of again
// by the walker's own rule, with the lot's box swapped for its walls and back.
import assert from 'node:assert/strict';
import {buildPlan,planQueries,LOT,FLAG} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {homeOf,homePlan,homePhysics,openHome,closeHome,lotToWorld,lotLocal,LAYOUT_NAMES,PIECES} from '../src/aritor/homes.js';
import {SEED} from '../src/aritor/config.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(SEED)),walk=createWalk(P),t0=performance.now();
const n=P.lots.length/LOT,ok=[];let ordinary=0;
for(let i=0;i<n;i++){if(P.lots[i*LOT+11]&FLAG.store)continue;ordinary++;if(homeOf(P,i))ok.push(i)}
const share=ok.length/ordinary;
assert.ok(share>=0.7,`only ${(share*100).toFixed(1)}% of houses can be entered`);
const R=mulberry32(7),layouts={},bad=[],COUNT=500;let blocked=0,done=0;
while(done<COUNT){
  const h=homeOf(P,ok[R()*ok.length|0]),p=homePlan(h),phys=homePhysics(h,P),W=(x,z)=>lotToWorld(h,x,z),at=`lot ${h.i} ${p.name} at ${h.x|0},${h.z|0}`;
  const b={x:0,z:0},from={x:0,z:0},put=(lx,lz)=>{const [x,z]=W(lx,lz);b.x=from.x=x;b.z=from.z=z};
  const go=(lx,lz)=>{const [tx,tz]=W(lx,lz);for(let i=0;i<300;i++){const dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz);if(l<0.08)return true;const k=Math.min(1,0.1/l);b.x+=dx*k;b.z+=dz*k;walk.collide(b,from)}return false};
  // from the street, stepping round whatever stands by the door
  let start=null;for(const dz of [1.5,0.9,2.1])for(const dx of [0,0.6,-0.6]){if(start)continue;put(h.doorX+dx,-h.d/2-dz);if(!walk.blocked(b.x,b.z))start=[h.doorX+dx,-h.d/2-dz]}
  openHome(P,h,phys);
  if(!start){blocked++;closeHome(P,h,phys);continue}
  put(...start);
  const way=[[h.doorX,-h.d/2-0.7],[h.doorX,-h.d/2+0.1],[h.doorX,p.z0+0.45],[h.doorX,p.z0+1.2]];
  let step=0;for(;step<way.length;step++)if(!go(...way[step]))break;
  if(step<2){blocked++;closeHome(P,h,phys);continue}   // a neighbor's stair or a post stands across the way: the door stays unreached
  done++;layouts[p.name]=(layouts[p.name]||0)+1;
  if(step<way.length)bad.push(`${at}: stuck going in at step ${step}, ${lotLocal(h,b.x,b.z).map(v=>v.toFixed(2))}`);
  else{
    const g=walk.ground(b.x,b.z);if(Math.abs(g-h.floorY)>0.01)bad.push(`${at}: not on the floor (${(g-h.floorY).toFixed(2)})`);
    if(P.heightAt(b.x,b.z)>h.floorY)bad.push(`${at}: land through the floor`);
    // the walls hold
    for(const [dx,dz] of [[-h.w,0],[h.w,0],[0,h.d]]){const x=b.x,z=b.z,[lx,lz]=lotLocal(h,x,z);go(lx+dx,lz+dz);const [ex,ez]=lotLocal(h,b.x,b.z);if(Math.abs(ex)>h.w/2-0.15||ez>h.d/2-0.15)bad.push(`${at}: through a wall`);
      b.x=from.x=x;b.z=from.z=z}
    for(let i=way.length-2;i>=0;i--)if(!go(...way[i])){bad.push(`${at}: stuck going out at step ${i}`);break}
    if(!go(...start))bad.push(`${at}: cannot get back to the street`);
  }
  closeHome(P,h,phys);
}
assert.equal(bad.length,0,bad.length+' houses fail:\n'+bad.slice(0,12).join('\n'));
assert.ok(blocked<COUNT*0.06,blocked+' doors cannot be reached');
assert.deepEqual(LAYOUT_NAMES.filter(k=>!layouts[k]),[],'a layout no house has');
const secs=(performance.now()-t0)/1000;assert.ok(secs<30,secs+' s');
console.log(`ok  ${ok.length} of ${ordinary} houses (${(share*100).toFixed(1)}%) can be entered; ${COUNT} walked into and out again (${blocked} more had something across the way) in ${secs.toFixed(1)} s`);
console.log(Object.entries(layouts).map(([k,v])=>k+' '+v).join(', '));
