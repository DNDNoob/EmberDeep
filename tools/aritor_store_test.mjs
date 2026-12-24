// Every shop and tavern of Aritor: reached from its street, walked into as far as the counter and back out, by the walker's own rule.
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {storePlan,storeToWorld,storeLocal,storeTop} from '../src/aritor/stores.js';
import {SEED} from '../src/aritor/config.js';

const P=planQueries(await buildPlan(SEED)),walk=createWalk(P),S=P.stores;
const taverns=S.filter(s=>s.kind==='tavern').length;
assert.ok(S.length-taverns>=60&&taverns>=14,`${S.length-taverns} shops, ${taverns} taverns`);
const bad=[];
for(const s of S){
  const p=storePlan(s),W=(x,z)=>storeToWorld(s,x,z),at=`${s.kind} ${s.trade} at ${s.x|0},${s.z|0} (${s.district})`;
  // the street in front, the doorstep, through the door, up to the counter
  const way=[[p.doorX,-p.hd-1.6],[p.doorX,-p.hd-0.5],[p.doorX,-p.hd+0.8],[p.doorX,-p.hd+1.0],[p.doorX,p.zc-1.0],[p.cx+(p.tav?-0.6*p.sx:p.sx*0.3),p.zc-0.68]];
  const b={x:0,z:0},from={x:0,z:0},[x0,z0]=W(...way[0]);b.x=from.x=x0;b.z=from.z=z0;
  const go=(to)=>{const [tx,tz]=W(...to);for(let i=0;i<600;i++){const dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz);if(l<0.08)return true;const k=Math.min(1,0.1/l);b.x+=dx*k;b.z+=dz*k;walk.collide(b,from)}return false};
  // a lantern post may stand before a door: step round it
  for(const dx of [0.6,-0.6,1.2,-1.2]){if(!walk.blocked(b.x,b.z))break;way[0]=[p.doorX+dx,-p.hd-1.6];const [x,z]=W(...way[0]);b.x=from.x=x;b.z=from.z=z}
  if(walk.blocked(b.x,b.z)){bad.push(at+': the street in front is blocked');continue}
  let ok=true;for(let i=1;ok&&i<way.length;i++)if(!go(way[i])){bad.push(`${at}: stuck going in at step ${i}, local ${storeLocal(s,b.x,b.z).map(v=>v.toFixed(2))}`);ok=false}
  if(!ok)continue;
  assert.equal(P.storeAt(b.x,b.z),s,at+': storeAt');
  assert.ok(Math.abs(walk.ground(b.x,b.z)-s.floorY)<0.01,at+': not on the floor');
  assert.ok(P.heightAt(b.x,b.z)<s.floorY,at+': the ground pokes through the floor');
  for(let i=way.length-2;ok&&i>=0;i--)if(!go(way[i])){bad.push(`${at}: stuck going out at step ${i}`);ok=false}
  // walls hold: straight at the back and side walls from inside
  const [ix,iz]=W(p.doorX,-p.hd+0.8);
  for(const [lx,lz] of [[-p.hw-2,-p.hd+0.8],[p.hw+2,-p.hd+0.8]]){b.x=from.x=ix;b.z=from.z=iz;go([lx,lz]);assert.ok(Math.abs(storeLocal(s,b.x,b.z)[0])<p.hw-0.2,at+': through a side wall')}
}
assert.equal(bad.length,0,bad.length+' stores fail:\n'+bad.slice(0,12).join('\n'));
console.log(`ok  ${S.length} stores (${taverns} taverns): every one walked into from its street to the counter and out again`);
