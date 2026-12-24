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
const R=mulberry32(7),layouts={},bad=[],COUNT=500;let blocked=0,done=0,rooms=0;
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
    // and every room of it is reached on foot: a flood from inside the door by the walker's own rule, then walked
    {const S=0.2,nx=Math.ceil((p.x1-p.x0)/S),nz=Math.ceil((p.z1-p.z0)/S),key=(i,j)=>j*nx+i,free=(i,j)=>{const [x,z]=W(p.x0+(i+0.5)*S,p.z0+(j+0.5)*S);return !walk.blocked(x,z,walk.ground(x,z),0.31)};
      const si=Math.floor((h.doorX-p.x0)/S),sj=Math.floor(1.2/S),from_=new Map([[key(si,sj),-1]]),q=[key(si,sj)];
      for(let n=0;n<q.length;n++){const c=q[n],i=c%nx,j=c/nx|0;for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){if(a<0||b<0||a>=nx||b>=nz||from_.has(key(a,b)))continue;if(free(a,b)){from_.set(key(a,b),c);q.push(key(a,b))}}}
      assert.ok(p.rooms.length>=2&&p.rooms.length<=5,at+': '+p.rooms.length+' rooms');rooms+=p.rooms.length;
      for(const r of p.rooms){
        const mx=(r.x0+r.x1)/2,mz=(r.z0+r.z1)/2;let best=null,bd=1e9;for(const c of q){const x=p.x0+(c%nx+0.5)*S,z=p.z0+((c/nx|0)+0.5)*S;if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)continue;const d=Math.hypot(x-mx,z-mz);if(d<bd){bd=d;best=c}}
        if(best===null){bad.push(`${at}: the ${r.kind} cannot be reached`);continue}
        const path=[];for(let c=best;c>=0;c=from_.get(c))path.unshift([p.x0+(c%nx+0.5)*S,p.z0+((c/nx|0)+0.5)*S]);
        const x=b.x,z=b.z;if(!path.every(w=>go(...w)))bad.push(`${at}: stuck on the way to the ${r.kind} at ${lotLocal(h,b.x,b.z).map(v=>v.toFixed(2))} (${path.length})`);else if(![...path].reverse().every(w=>go(...w)))bad.push(`${at}: stuck coming back from the ${r.kind}`);b.x=from.x=x;b.z=from.z=z;
      }
    }
    for(let i=way.length-2;i>=0;i--)if(!go(...way[i])){bad.push(`${at}: stuck going out at step ${i}`);break}
    if(!go(...start))bad.push(`${at}: cannot get back to the street`);
  }
  closeHome(P,h,phys);
}
assert.equal(bad.length,0,bad.length+' houses fail:\n'+bad.slice(0,12).join('\n'));
assert.ok(blocked<COUNT*0.06,blocked+' doors cannot be reached');
assert.deepEqual(LAYOUT_NAMES.filter(k=>!layouts[k]),[],'a layout no house has');
const secs=(performance.now()-t0)/1000;assert.ok(secs<90,secs+' s');
console.log(`ok  ${ok.length} of ${ordinary} houses (${(share*100).toFixed(1)}%) can be entered; ${COUNT} walked into, through every room (${rooms}) and out again (${blocked} more had something across the way) in ${secs.toFixed(1)} s`);
console.log(Object.entries(layouts).map(([k,v])=>k+' '+v).join(', '));
