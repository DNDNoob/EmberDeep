// Sitting in Aritor (src/aritor/sit.js): hundreds of seats of every kind, each walked up to, sat on and got up from, never left in a wall.
import assert from 'node:assert/strict';
import {buildPlan,planQueries,LOT,FLAG} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {createSeats} from '../src/aritor/sit.js';
import {homeOf,homePhysics,openHome,closeHome,lotLocal} from '../src/aritor/homes.js';
import {SEED} from '../src/aritor/config.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(SEED)),walk=createWalk(P),R=mulberry32(11);
const homes={made:new Map(),at(x,z){for(const {h} of this.made.values()){const [a,b]=lotLocal(h,x,z);if(Math.abs(a)<h.w/2&&Math.abs(b)<h.d/2)return h}return null}};
const sent=[],S=createSeats(P,{walk,homes,send:k=>sent.push(k)});
const tally={},tried={},pick=(L,n)=>L.map(v=>[R(),v]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(v=>v[1]);

// can one walk a meter off from here? (a sliver between a table and a wall that nobody could have walked into does not count)
const roomy=(x,z)=>{for(let i=0;i<16;i++){const a=i*Math.PI/8,q={x,z},from={x,z};for(let n=0;n<25;n++){q.x+=Math.sin(a)*0.1;q.z+=Math.cos(a)*0.1;walk.collide(q,from)}if(Math.hypot(q.x-x,q.z-z)>=1)return true}return false};
// somewhere a walker can stand and look at it, as the game asks: close, facing it
function approach(s){
  for(const r of [0.9,1.2,0.65,1.5,1.8])for(let i=0;i<16;i++){
    const a=s.yaw+i*Math.PI/8,x=s.x+Math.sin(a)*r,z=s.z-Math.cos(a)*r;if(walk.blocked(x,z)||!walk.inside(x,z)||!roomy(x,z))continue;
    const got=S.near(x,z,(s.x-x)/r,(s.z-z)/r,0);if(got===s)return {x,z};
  }
  return null;
}
function trySeat(s){
  tried[s.kind]=(tried[s.kind]||0)+1;
  const at=approach(s);if(!at)return false;
  const where=`${s.kind} at ${s.x.toFixed(1)},${s.z.toFixed(1)}`,b={x:at.x,z:at.z,y:walk.ground(at.x,at.z),vx:1,vz:1,vy:0};
  assert.ok(S.sit(s,b),where);assert.equal(S.reserved(s.x,s.z),true);assert.equal(S.near(at.x,at.z,0,-1),null,'no second seat while seated');
  for(let i=0;i<20;i++)S.update(0.05);
  const cam={x:b.x,y:b.y+1.6,z:b.z};S.view(cam);   // the body is on the seat now
  // it has come all the way down, 1.15 m over the seat's floor
  assert.ok(Math.hypot(cam.x-s.x,cam.z-s.z)<0.01&&Math.abs(cam.y-s.y-1.15)<0.01,where+': eye '+JSON.stringify(cam));
  S.stand(b);assert.equal(S.seat,null);assert.equal(sent.at(-1),null);
  assert.ok(!walk.blocked(b.x,b.z),where+': stood up inside something');assert.ok(Math.hypot(b.x-at.x,b.z-at.z)<0.01,where+': not back where one stood');
  assert.ok(roomy(b.x,b.z),where+': stuck after standing');
  for(let i=0;i<20;i++)S.update(0.05);assert.equal(S.view(cam),false);S.drop();
  tally[s.kind]=(tally[s.kind]||0)+1;return true;
}

// out of doors: round every bench, the square and the curios
const spots=[];for(const L of P.props)for(const p of L||[])if(p.kind==='bench')spots.push(p);
spots.push(...(P.garden||[]).filter(g=>g.kind==='bench'),...P.places.filter(p=>p.id==='square'),...(P.curios||[]));
const out=new Map();for(const p of [...pick(spots,160),...(P.curios||[]),...P.places.filter(p=>p.id==='square')]){
  for(const r of [0,14])for(const s of S.around(p.x+r*0.7,p.z+r*0.7))if(Math.hypot(s.x-p.x,s.z-p.z)<(r?16:2))out.set(s.key,s)}
for(const s of pick([...out.values()].filter(s=>!P.storeAt(s.x,s.z)),220))trySeat(s);
// shops and taverns
for(const st of pick(P.stores,45)){
  const near=S.around(st.x,st.z).filter(s=>Math.hypot(s.x-st.x,s.z-st.z)<Math.hypot(st.w,st.d)/2+1&&(P.storeAt(s.x,s.z)===st||s.kind==='outseat'));
  for(const s of pick(near,6))trySeat(s);
}
// the rarer kinds, wherever they are
for(const s of [...out.values()].filter(s=>s.kind==='square bench'))trySeat(s);
{const want={booth:12,outseat:20,nook:4};for(const st of P.stores){if(!Object.values(want).some(n=>n>0))break;
  for(const s of S.around(st.x,st.z))if(want[s.kind]>0&&Math.hypot(s.x-st.x,s.z-st.z)<9&&!tried[s.key]){tried[s.key]=1;want[s.kind]--;trySeat(s)}}}
// homes, with their walls up
{const n=P.lots.length/LOT;let got=0;
  while(got<60){const i=R()*n|0;if(P.lots[i*LOT+11]&FLAG.store)continue;const h=homeOf(P,i);if(!h)continue;
    const phys=homePhysics(h,P);openHome(P,h,phys);homes.made.set(h.i,{h});
    const mine=S.around(h.x,h.z).filter(s=>s.kind.startsWith('home')&&homes.at(s.x,s.z)===h);
    if(mine.length){got++;for(const s of pick(mine,3))trySeat(s)}
    homes.made.delete(h.i);closeHome(P,h,phys)}}

// two players cannot have one seat
{const s=[...out.values()].find(s=>approach(s)),at=approach(s),b={x:at.x,z:at.z,y:0};
  S.remote('other',{x:s.x,z:s.z});assert.equal(S.sit(s,b),false);assert.equal(S.takenBy(s.x,s.z),true);assert.notEqual(S.near(at.x,at.z,(s.x-at.x)/1.2,(s.z-at.z)/1.2),s);
  for(let i=0;i<120;i++)S.update(0.1);assert.equal(S.takenBy(s.x,s.z),false,'a silent claim lapses')}

for(const k of Object.keys(tried))if(k.includes(','))delete tried[k];
const total=Object.values(tally).reduce((a,b)=>a+b,0),all=Object.values(tried).reduce((a,b)=>a+b,0);
console.log('sat on / tried, by kind:',Object.keys(tried).map(k=>`${k} ${tally[k]||0}/${tried[k]}`).join(', '));
assert.ok(total>=300,`only ${total} seats could be sat on`);assert.ok(total/all>0.75,`only ${total} of ${all} seats can be walked up to`);
console.log(`aritor sit ok (${total} seats of ${all})`);
