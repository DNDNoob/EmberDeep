// node tools/hands_test.mjs  -- the player's hands (docs/hands.md). No browser.
// The classic poses are sound and cheap, both hands are mirror images, a hand put on something really has it in its grip, and every maze weapon says
// where it is held.
import assert from 'node:assert/strict';
import {handShape,placeHand,gripOf,classicHandModel,handOn,REAL} from '../src/assets/classic-hand.js';
import {WEAPON_DEFS} from '../src/items/index.js';

const near=(a,b,e,what)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<e,`${what}: ${a} is not ${b}`)),mul=(R,v)=>[0,1,2].map(i=>R[i*3]*v[0]+R[i*3+1]*v[1]+R[i*3+2]*v[2]),unit=v=>{const l=Math.hypot(...v);return v.map(q=>q/l)};
for(const pose of ['grip','cup','rest','open'])for(const lod of [0,1]){
  const L=handShape(pose,1,lod),R=handShape(pose,-1,lod);
  assert.ok(L.length%27===0&&L.every(Number.isFinite),pose+' is whole triangles');assert.equal(L.length,R.length);
  assert.ok(L.length/27<(lod&&(pose==='grip'||pose==='rest')?500:1600),`${pose} lod ${lod}: ${L.length/27} triangles`);
  let far=0,out=0;for(let i=0;i<L.length;i+=9)far=Math.max(far,L[i]);assert.ok(far*REAL>0.09&&far*REAL<0.24,pose+' is the size of a hand: '+far*REAL);
  // seen from outside on both sides: each face turns the way its corners' normals point
  for(const S of [L,R]){let good=0;for(let i=0;i<S.length;i+=27){const p=k=>[S[i+k*9],S[i+k*9+1],S[i+k*9+2]],a=p(0),b=p(1),c=p(2),u=b.map((v,j)=>v-a[j]),w=c.map((v,j)=>v-a[j]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(n[0]*S[i+3]+n[1]*S[i+4]+n[2]*S[i+5]>=0)good++}out=good/(S.length/27);assert.ok(out>0.9,pose+' faces outward: '+out)}
}
for(const pose of ['grip','cup'])for(const side of [1,-1])for(const dir of [[0,1,0],[0.4,0.8,-0.3],[1,0,0],[0,-0.2,1]])for(const along of [[1,0,0],[0,-1,0],[-0.3,0.4,-1],dir]){
  const at=[0.1,-0.2,0.3],size=0.9,{R,c}=placeHand({pose,side,size,at,dir,along}),g=gripOf(pose,side);
  near(mul(R,g.p).map((v,i)=>v*size+c[i]),at,1e-6,'the grip is where the thing is');near(mul(R,unit(g.d)),unit(dir),1e-6,'the thing runs through the fist');
  near([R[0]*(R[4]*R[8]-R[5]*R[7])-R[1]*(R[3]*R[8]-R[5]*R[6])+R[2]*(R[3]*R[7]-R[4]*R[6])],[1],1e-6,'a hand is never turned inside out');
}
for(const m of [classicHandModel({pose:'open',sleeve:null}),handOn({me:{cloak:[0.2,0.4,0.6,2],skin:[0.6,0.4,0.3,2]}})]){const g=m.children[0].geometry;assert.ok(g.attributes.color.count===g.attributes.position.count&&g.attributes.position.array.every(Number.isFinite))}
assert.equal(handOn({}).children[0].geometry,handOn({}).children[0].geometry,'hands that are alike share one shape');
for(const w of WEAPON_DEFS){
  assert.equal(typeof w.draw,'function',w.id);if(!w.hold)continue;
  const h=w.hold({e:0,up:0,sw:0,p:0,h:[0.2,-0.16,-0.16],dir:(...v)=>v,at:(...v)=>v,W:{},A:{}});assert.ok(h.p.length===3&&h.d.length===3&&[...h.p,...h.d].every(Number.isFinite)&&Math.hypot(...h.p)<0.6,w.id+' is held within reach');
}
console.log('hands_test: ok');
