// Every shop and tavern of Aritor: reached from its street, walked into as far as the counter and back out, by the walker's own rule.
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {storePlan,storeToWorld,storeLocal,storeTop} from '../src/aritor/stores.js';
import {SEED} from '../src/aritor/config.js';

const P=planQueries(await buildPlan(SEED)),walk=createWalk(P),S=P.stores;
const taverns=S.filter(s=>s.kind==='tavern').length;
assert.ok(S.length-taverns>=60&&taverns>=14,`${S.length-taverns} shops, ${taverns} taverns`);
const bad=[];let rooms=0;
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
  // and into every room behind, by its doorway, and out again
  const T=0.16,cs=p.doors.find(d=>d.to==='side'),sgn=(a,b)=>Math.sign(a-b)||1;
  const into=id=>{const d=p.doors.find(q=>q.to===id);
    if(d.from==='front'&&d.axis==='x')return [[p.doorX,p.zc-0.75],[d.x,p.zc-0.75],[d.x,d.z-0.6],[d.x,d.z+0.6]];
    const head=d.from==='front'?[[p.doorX,p.zc-0.75],[p.doorX,d.z]]:into(d.from);
    if(d.axis==='z'){const last=head.at(-1),k=sgn(d.x,last[0]);return [...head,[last[0],d.z],[d.x-k*0.55,d.z],[d.x+k*0.55,d.z]]}
    const c=into(d.from).at(-1);return [...head,[c[0],cs.z],[d.x,cs.z],[d.x,d.z-0.6],[d.x,d.z+0.6]]};
  for(const r of p.rooms.slice(1)){
    const path=[[p.doorX,-p.hd+1.0],...into(r.id)];let [x,z]=W(...path[0]);b.x=from.x=x;b.z=from.z=z;let fine=true;
    for(const q of [...path.slice(1),...path.slice(0,-1).reverse()])if(fine&&!go(q)){fine=false;bad.push(`${at}: stuck on the way to the ${r.id} (${r.use}), local ${storeLocal(s,b.x,b.z).map(v=>v.toFixed(2))} for ${q.map(v=>v.toFixed(2))}`)}
  }
  rooms+=p.rooms.length;
  assert.ok(p.rooms[0].x1-p.rooms[0].x0<=(p.tav?10:8)&&p.rooms[0].z1-p.rooms[0].z0<=(p.tav?9.01:7.01),at+': the front room is a hall');
  // walls hold: straight at the back and side walls from inside
  const [ix,iz]=W(p.doorX,-p.hd+0.8);
  for(const [lx,lz] of [[-p.hw-2,-p.hd+0.8],[p.hw+2,-p.hd+0.8]]){b.x=from.x=ix;b.z=from.z=iz;go([lx,lz]);assert.ok(Math.abs(storeLocal(s,b.x,b.z)[0])<p.hw-0.2,at+': through a side wall')}
}
assert.equal(bad.length,0,bad.length+' stores fail:\n'+bad.slice(0,12).join('\n'));
// the barbers: several, spread over the city, never a quarter's only shop of its trade given up, and in each a free chair and the glass walked up to
const barbers=S.filter(s=>s.trade==='barber');
assert.ok(barbers.length>=5&&barbers.length<=6,barbers.length+' barbers');
for(const d of ['market','noble','college','harbor'])assert.ok(barbers.some(s=>s.district===d),'no barber in the '+d+' quarter');
assert.ok(barbers.some(s=>s.district==='old'||s.district==='common'),'no barber in an everyday quarter');
for(const s of barbers)for(const q of barbers)assert.ok(q===s||Math.hypot(q.x-s.x,q.z-s.z)>200,'two barbers side by side');
for(const s of barbers){
  const p=storePlan(s),at=`barber at ${s.x|0},${s.z|0}`,W=(x,z)=>storeToWorld(s,x,z);
  assert.ok(p.fit,at+': no glass');assert.equal(p.items.filter(i=>i.k==='barberchair').length,2,at+': two chairs');
  const unit={x:p.fit.x,z:p.fit.z,yaw:p.fit.yaw},glass=storeToWorld(unit,0,0),panel=storeToWorld(unit,p.fit.panel,0),chair=p.items.filter(i=>i.k==='barberchair').find(i=>!p.spots.some(q=>Math.hypot(q.x-i.x,q.z-i.z)<0.4));
  assert.ok(chair,at+': no free chair');
  // to stand before the glass and the slate (a step and more back from the wall), and beside the free chair, coming in at the door
  for(const [what,[lx,lz]] of [['the glass',storeToWorld(unit,0,-1.45)],['the slate',storeToWorld(unit,p.fit.panel,-1.3)],['the free chair',[chair.x+Math.sign((p.rooms[0].x0+p.rooms[0].x1)/2-chair.x)*0.75,chair.z]]]){
    const b={x:0,z:0},from={x:0,z:0},[x0,z0]=W(p.doorX,-p.hd+1.0);b.x=from.x=x0;b.z=from.z=z0;
    const go=([x,z])=>{const [tx,tz]=W(x,z);for(let i=0;i<600;i++){const dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz);if(l<0.08)return true;const k=Math.min(1,0.1/l);b.x+=dx*k;b.z+=dz*k;walk.collide(b,from)}return false};
    assert.ok([[[lx,lz]],[[p.doorX,lz],[lx,lz]],[[lx,-p.hd+1.0],[lx,lz]]].some(way=>{b.x=from.x=x0;b.z=from.z=z0;return way.every(go)}),`${at}: ${what} is not reached`);
  }
  assert.ok(Math.hypot(glass[0]-panel[0],glass[1]-panel[1])<1.2,at+': the slate is beside the glass');
}
console.log(`ok  ${barbers.length} barbers, in ${barbers.map(s=>s.district).join(', ')}: a free chair and the glass in each`);
console.log(`ok  ${S.length} stores (${taverns} taverns): every one walked into from its street to the counter and out again, ${rooms} rooms in all`);
