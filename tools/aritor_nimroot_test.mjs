// Nimroot, the living pipes (docs/aritor.md "Nimroot"): every run comes from a seed and ends at something that wants water; none crosses a
// door, a window, a sign or a painted wall; taps in the street are in free places one can walk up to and drink at; the plan's lots know
// nothing of it; and the models are sound and small.  node tools/aritor_nimroot_test.mjs
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildPlan,planQueries,LOT} from '../src/aritor/plan.js';
import {SEED} from '../src/aritor/config.js';
import {CIVIC_DEFS} from '../src/aritor/civic/index.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {createWalk} from '../src/aritor/walk.js';
import {rootOf,tapsNear} from '../src/aritor/nimroot-houses.js';
import {homeTap,tavernTap} from '../src/aritor/nimroot-rooms.js';
import {basinAt} from '../src/aritor/wash.js';
import {frontOf,lotAt,homeOf,homePlan} from '../src/aritor/homes.js';
import {storePlan} from '../src/aritor/stores.js';
import {Kit} from '../src/assets/aritor-kit.js';
import {brush} from '../src/assets/aritor-interiors.js';
import {NIM,SEEDTOP,streetRoot,roomRoot,fountainRoot} from '../src/assets/aritor-nimroot.js';

const dist=(p,a,b)=>{const d=b.map((v,i)=>v-a[i]),L=d.reduce((n,v)=>n+v*v,0)||1,t=Math.max(0,Math.min(1,d.reduce((n,v,i)=>n+v*(p[i]-a[i]),0)/L));return Math.hypot(...a.map((v,i)=>v+d[i]*t-p[i]))};
const steps=(pts,f)=>{for(let i=1;i<pts.length;i++)for(let j=0;j<=40;j++)f(pts[i-1].map((v,q)=>v+(pts[i][q]-v)*j/40))};
const sound=k=>{assert.ok(k.count>0);for(let i=0;i<k.count*3;i++)assert.ok(Number.isFinite(k.A[0][i])&&Number.isFinite(k.A[1][i]));return k.ni/3};
const kit=()=>{const k=new Kit();return [k,brush(k,{seed:0.3,x:0,z:0},false)]};

// ---- the public buildings ----
let runs=0,built=0;
for(const d of Object.values(CIVIC_DEFS)){if(!d.nim)continue;built++;const {seed,runs:Q}=d.nim,top=[seed.x,SEEDTOP,seed.z+(Math.cos(seed.yaw)>0?0.1:-0.1)];
  assert.ok(d.items.some(i=>i.k==='nimseed'&&i.x===seed.x&&i.z===seed.z),d.id+': a seed');
  const home=d.rooms.find(r=>seed.x>r.x0&&seed.x<r.x1&&seed.z>r.z0&&seed.z<r.z1);assert.ok(home&&home.id!=='furnace',d.id+': the seed is out of heat and weather');
  Q.forEach((q,n)=>{runs++;const at=q.pts[0],end=q.pts.at(-1),name=`${d.id} run ${n}`;
    // where it comes from
    if(q.from==='seed')assert.ok(Math.hypot(...at.map((v,i)=>v-top[i]))<0.06,name+': does not start at the seed');
    else if(q.use!=='laver')assert.ok(Q.slice(0,n).some(o=>o.pts.some((p,i)=>i&&dist(at,o.pts[i-1],p)<0.02)),name+': grafted to nothing');
    // what it feeds
    if(q.use==='graft')assert.ok(Q.some((o,i)=>i>n&&Math.hypot(...o.pts[0].map((v,i)=>v-end[i]))<0.02),name+': ends in the air');
    else assert.ok(d.items.some(i=>i.k===q.use&&(()=>{const w=(i.w??d.furniture[i.k].size[0])/2+0.15,h=d.furniture[i.k].size[1]/2+0.2,c=Math.cos(i.yaw||0),s=Math.sin(i.yaw||0),x=end[0]-i.x,z=end[2]-i.z;return Math.abs(x*c-z*s)<w&&Math.abs(x*s+z*c)<h})()),`${name}: no ${q.use} where it ends`);
    // what it must not cross
    const r=q.r??0.05;steps(q.pts,([x,y,z])=>{
      for(const o of d.doors){const [a,b]=o.axis==='x'?[x-o.x,z-o.z]:[z-o.z,x-o.x];if(Math.abs(a)<o.w/2+r&&Math.abs(b)<(o.t??0.6)/2+0.2)assert.ok(y>o.h+r,`${name}: before the door at ${o.x},${o.z}`)}
      for(const o of d.windows){const [a,b]=o.axis==='x'?[x-o.x,z-o.z]:[z-o.z,x-o.x];assert.ok(!(Math.abs(a)<o.w/2+r&&Math.abs(b)<(o.t??0.6)/2+0.2&&y>o.sill-r&&y<o.head+r),`${name}: before the window at ${o.x},${o.z}`)}
      for(const o of d.items){if(o.k!=='fresco'&&o.k!=='lettered'&&o.k!=='niche')continue;const c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0),a=(x-o.x)*c-(z-o.z)*s,b=(x-o.x)*s+(z-o.z)*c;if(Math.abs(b)>0.3)continue;
        const [w,lo,hi]=o.k==='fresco'?[o.w/2,0,o.hh]:o.k==='lettered'?[0.6,o.y-0.12,o.y+0.12]:[0.55,0,2.7];assert.ok(!(Math.abs(a)<w&&y>lo&&y<hi),`${name}: across the ${o.k} at ${o.x},${o.z}`)}})});
  let tris=0;for(const i of d.items)if(i.k==='nimroot'||i.k==='nimseed'){const [k,B]=kit();for(const s of NIM[i.k].draw(B,i))void s;tris+=sound(k)}
  assert.ok(tris<60000,`${d.id}: ${tris} triangles of root`)}
assert.equal(built,8,'seven restrooms and the bathhouse');console.log(`ok  public buildings: ${built}, ${runs} runs, each from a seed to a use, clear of doors, windows, signs and paintings`);

// ---- the houses ----
const P=planQueries(await buildPlan(SEED)),hash=()=>createHash('sha1').update(new Uint8Array(P.lots.buffer,P.lots.byteOffset,P.lots.byteLength)).digest('hex'),was=hash();layoutCivic(P);
const walk=createWalk(P),n=P.lots.length/LOT,taps=[];const t0=performance.now();for(let i=0;i<n;i++){const q=rootOf(P,i);if(q)taps.push([i,q])}const each=(performance.now()-t0)/n;
assert.ok(taps.length>n*0.1&&taps.length<n*0.35,`a modest share: ${taps.length} of ${n}`);
let sat=0,seen=0;for(const [j,[i,q]] of taps.entries()){const l=lotAt(P,i),f=frontOf(l);
  if(!q.side){const b=Math.round(q.at/f.bw);assert.ok(Math.abs(b*f.bw-q.at)<1e-6&&b>0&&b<f.nb&&[b-1,b].every(b=>f.types[b]==='window'||f.types[b]==='blank'),`house ${i}: a root before a door or a shop`)}
  if(j%23)continue;seen++;
  // somebody can stand before it, and drink
  const c=Math.cos(l.yaw),s=Math.sin(l.yaw),ox=q.side?q.side*c:-s,oz=q.side?-q.side*s:-c;let ok=false;
  for(const far of [0.7,0.85,1.0]){const x=q.x+ox*far,z=q.z+oz*far,y=walk.ground(x,z,q.g+0.5);if(y===null||walk.blocked(x,z,y))continue;const got=basinAt(P,{x,y,z,fx:-ox,fz:-oz},tapsNear(P,x,z));if(got&&got.x===q.x&&got.z===q.z)ok=true}
  if(ok)sat++}
assert.ok(sat>seen*0.93,`taps one can drink at: ${sat} of ${seen}`);assert.equal(hash(),was,'the lots are as they were');
P.rootCache=null;for(const [i,q] of taps.slice(0,200))assert.deepEqual(rootOf(P,i),q,'the same every time');
for(const [use,from,top] of [['basin','gutter',13],['bucket','wall',3]]){const [k,B]=kit();streetRoot(B,{g:0,top,from,use,seed:4});const t=sound(k);assert.ok(t<9000,`${use}: ${t} triangles`)}
{const [k]=kit();fountainRoot(k,[[1.2,0,0],[1.2,1.5,0],[0,1.5,0],[0,1.2,0]],[0,0,0.1],3);sound(k)}
console.log(`ok  houses: ${taps.length} of ${n} have a tap in the street, ${sat} of ${seen} tried were drunk from, ${each.toFixed(3)} ms a house, lots unchanged`);

// ---- indoors ----
let homes=0,fed=0,tav=0;
for(let i=0;i<n;i+=13){const h=homeOf(P,i);if(!h)continue;homes++;const p=homePlan(h),t=homeTap(p,h);if(!t)continue;fed++;const r=t.item.room,c=Math.cos(t.yaw),s=Math.sin(t.yaw);assert.ok(['washstand','waterbutt','kitchentable'].includes(t.use));
  for(const [x,y,z] of t.pts){const X=t.x+x*c+z*s,Z=t.z-x*s+z*c;assert.ok(X>r.x0-0.01&&X<r.x1+0.01&&Z>r.z0-0.01&&Z<r.z1+0.01&&y<h.C,`home ${i}: out of its room`)}
  assert.ok(t.pts[0][1]>2.3||h.C<2.6,`home ${i}: over the doors`);if(fed<20){const [k,B]=kit();roomRoot(B,t,h.seed);assert.ok(sound(k)<6000)}}
for(const st of P.stores)if(st.kind==='tavern'){const p=storePlan(st),t=tavernTap(p,st.seed);if(!t)continue;tav++;const x=t.pts[2][0];assert.ok(!p.doors.some(d=>d.axis==='x'&&Math.abs(d.z-p.rooms[0].z1)<0.4&&Math.abs(d.x-x)<d.w/2+0.1),'clear of the door to the back')}
assert.ok(fed>homes*0.2&&fed<homes*0.6&&tav>10);console.log(`ok  indoors: ${fed} of ${homes} homes looked at, ${tav} taverns`);
