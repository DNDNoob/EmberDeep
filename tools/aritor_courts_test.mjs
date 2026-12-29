// The courtyard houses of Aritor's noble and villa quarters (src/aritor/courts.js): node tools/aritor_courts_test.mjs
import assert from 'node:assert/strict';
import {buildPlan,planQueries,LOT,toWorld,KIND_NAMES} from '../src/aritor/plan.js';
import {chunkAt} from '../src/aritor/config.js';
import {inner,GATE_W} from '../src/aritor/courts.js';
import {frontOf,lotAt,doorstep} from '../src/aritor/homes.js';
import {courtSteps} from '../src/assets/aritor-courts.js';

const P=planQueries(await buildPlan()),n=P.lots.length/LOT,count={noble:0,villa:0};let open=0,doors=0,most=0,far=0;
const at=(c,x,z)=>{const d=[x-c.x,z-c.z],a=Math.cos(c.yaw),b=Math.sin(c.yaw);return [d[0]*a-d[1]*b,d[0]*b+d[1]*a]};
for(const c of P.courts){
  const name=`${c.kind} court at ${c.x|0},${c.z|0}`,{hw,z0,z1}=inner(c),own=[];count[c.kind]++;
  assert.equal(c.houses,3,name+' has '+c.houses+' houses');
  for(let i=0;i<n;i++){const [x,z]=at(c,P.lots[i*LOT],P.lots[i*LOT+1]);if(Math.abs(x)<c.w/2&&Math.abs(z)<c.d/2){own.push(i);assert.equal(KIND_NAMES[P.lots[i*LOT+9]],c.kind)}}
  assert.equal(own.length,3,name+': '+own.length+' houses stand');
  // the court lies level, and the way in from the street has no step a walker cannot take
  for(let x=-hw+.5;x<hw;x+=1)for(let z=z0+.5;z<z1;z+=1)assert.ok(Math.abs(P.heightAt(...toWorld(c,x,z))-c.y)<.35,name+' is not level');
  for(let z=z0;z>-c.d/2-4;z-=.25)assert.ok(Math.abs(P.heightAt(...toWorld(c,0,z))-P.heightAt(...toWorld(c,0,z-.25)))<.2,name+': a step before the gate');
  // walk it: from the street through the gate to every front door
  const S=.2,X0=-c.w/2-3,Z0=-c.d/2-3.4,W=Math.ceil((c.w+6)/S),D=Math.ceil((c.d+4)/S),seen=new Uint8Array(W*D),R=.32,solids=new Set();
  for(const a of [-1,0,1])for(const b of [-1,0,1])for(const s of P.solidsOf(chunkAt(...toWorld(c,a*c.w/2,b*c.d/2)))||[])if(s.top>c.y+.35&&!(s.base>c.y+2))solids.add(s);
  const near=[...solids].filter(s=>Math.hypot(s.x-c.x,s.z-c.z)<c.w+(s.r??0));
  const hit=(lx,lz)=>{const [x,z]=toWorld(c,lx,lz);
    for(const i of own){const l=lotAt(P,i),q=Math.cos(l.yaw),e=Math.sin(l.yaw),dx=x-l.x,dz=z-l.z;if(Math.abs(dx*q-dz*e)<l.w/2+R&&Math.abs(dx*e+dz*q)<l.d/2+R)return true}
    return near.some(s=>{const dx=x-s.x,dz=z-s.z;if(s.r!==undefined)return Math.hypot(dx,dz)<s.r+R;const q=Math.cos(s.yaw),e=Math.sin(s.yaw);return Math.abs(dx*q-dz*e)<s.w/2+R&&Math.abs(dx*e+dz*q)<s.d/2+R})};
  const cell=(x,z)=>Math.round((z-Z0)/S)*W+Math.round((x-X0)/S),go=[cell(0,-c.d/2-1.2)];assert.ok(!hit(0,-c.d/2-1.2),name+': something stands before the gate');seen[go[0]]=1;
  while(go.length){const k=go.pop(),i=k%W,j=k/W|0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,m=v*W+u;if(u<0||v<0||u>=W||v>=D||seen[m])continue;const x=X0+u*S,z=Z0+v*S;if(x*x>(c.w/2-.4)**2&&z>-c.d/2)continue;seen[m]=1;if(!hit(x,z))go.push(m);else seen[m]=2}}
  if(c.open)open++;
  for(const i of own){const l=lotAt(P,i),d=doorstep(P,i,frontOf(l));let got=false;for(const o of [.45,.6,.8])for(const e of [-.2,0,.2]){const [x,z]=at(c,...toWorld(l,d.x+e,-l.d/2-o));if(seen[cell(x,z)]===1)got=true}
    assert.equal(got,c.open,`${name}: the door of house ${i} ${got?'is reached through a shut gate':'cannot be reached'}`);assert.ok(d.sill-d.ground<=.7,`${name}: a flight inside the court, ${(d.sill-d.ground).toFixed(2)} m at ${at(c,...toWorld(l,d.x,-l.d/2)).map(v=>v.toFixed(1))}, ground ${(d.ground-c.y).toFixed(2)}`);doors++}
  for(const lod of [0,1,2]){const it=courtSteps(c,lod);let r;do r=it.next();while(!r.done);const g=r.value;g.computeBoundingBox();const b=g.boundingBox,t=g.index.count/3;assert.ok(b.min.x>-hw-.5&&b.max.x<hw+.5&&b.max.z<z1+.6&&b.min.z>-c.d/2-.6,name+' reaches out of its court '+JSON.stringify(b));if(!lod)most=Math.max(most,t);if(lod===2)far=Math.max(far,t)}
}
console.log(`ok  ${count.noble} noble and ${count.villa} villa courts, ${open} open to walk in; ${doors} doors on them; at most ${most|0} triangles near, ${far|0} far; gates ${GATE_W} m`);
assert.ok(count.noble>=12&&count.villa>=12&&open>=12&&open<P.courts.length);assert.ok(most<45000&&far<4000);
console.log('aritor courts: ok');
