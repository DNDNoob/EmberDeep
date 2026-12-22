// node tools/voxel_test.mjs  -- the voxel engine (src/voxel/) and the valley built with it (src/pixel-valley.js), headless.
import assert from 'node:assert/strict';
import {createGrid,LOOSE,THROWN} from '../src/voxel/grid.js';
import {createSim} from '../src/voxel/sim.js';
import {MAT,MATERIALS,AIR} from '../src/voxel/materials.js';
import {buildChunk} from '../src/voxel/mesh.js';
import {raycast} from '../src/voxel/raycast.js';
import {createVoxelBody} from '../src/voxel/collide.js';
import {buildValley,createPack,voxelSize,RECIPES,CLUB_HITS,LAYOUT,GROUND,HANDFUL} from '../src/pixel-valley.js';
import {mulberry32} from '../src/lib/rng.js';

const VS=0.25;
let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('ok  '+name)};
// a small world with a bedrock floor
const world=(sx=32,sy=24,sz=32,vs=VS)=>{const G=createGrid({sx,sy,sz,vs});G.fill(0,0,0,sx,1,sz,MAT.bedrock);G.recount();return G};
const put=(G,x0,y0,z0,x1,y1,z1,name,flags=0)=>{const r=mulberry32(3);for(let y=y0;y<y1;y++)for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++)G.set(x,y,z,MAT[name],flags,r)};
const tally=(G,name)=>G.ids.reduce((n,v)=>n+(v===MAT[name]),0);
const run=(sim,seconds)=>{const events=[];for(let t=0;t<seconds;t+=1/30){sim.update(1/30);events.push(...sim.events.splice(0))}return events};
const top=(G,x,z)=>{for(let y=G.sy-1;y>=0;y--)if(G.get(x,y,z))return y;return-1};

test('water thrown onto dirt becomes mud, and the water is used up',()=>{
  const G=world();G.fill(0,1,0,32,4,32,MAT.dirt);G.recount();
  put(G,14,8,14,18,10,18,'water',THROWN);
  const events=run(createSim(G,{seed:1}),6);
  assert.ok(tally(G,'mud')>=16,'mud '+tally(G,'mud'));
  assert.equal(tally(G,'water')+tally(G,'mud'),32,'each mud used one water');
  assert.ok(events.some(e=>e.rule==='mud'&&(e.aFlags&THROWN)),'the thrown flag reaches the reaction');
});

test('sand falls and piles',()=>{
  const G=world();
  for(let k=0;k<6;k++)put(G,15,10+k*2,15,18,11+k*2,18,'sand');
  const sim=createSim(G,{seed:2});run(sim,8);
  assert.equal(tally(G,'sand'),54);
  assert.ok(top(G,16,16)<=7,'peak '+top(G,16,16));
  let cols=0;for(let x=0;x<32;x++)for(let z=0;z<32;z++)if(G.get(x,1,z)===MAT.sand)cols++;
  assert.ok(cols>15,'spread over '+cols+' columns');
  assert.equal(sim.pending(),0,'a resting pile sleeps');
});

// a tower with an arm reaching out 4 voxels (1 m) from it, then a chip taken near the joint
const overhang=name=>{
  const G=world();
  G.fill(8,1,8,12,10,12,MAT[name]);G.fill(12,8,9,16,10,11,MAT[name]);G.recount();
  const [x,y,z]=G.center(9,4,8);G.carve(x,y,z,0.2);
  G.loosened.push(G.idx(11,8,9));
  G.settle();run(createSim(G,{seed:3}),4);
  return[G,G.get(15,8,9)===MAT[name]];
};
test('a stone overhang stays up',()=>assert.ok(overhang('stone')[1]));
test('an unsupported dirt overhang collapses',()=>{const [G,up]=overhang('dirt');assert.ok(!up);assert.ok(G.get(10,8,9),'the tower itself stands')});
test('a sand overhang collapses by itself',()=>assert.ok(!overhang('sand')[1]));
test('a stone slab cut off from everything falls',()=>{
  const G=world();G.fill(8,1,8,10,10,10,MAT.stone);G.fill(10,8,8,16,9,10,MAT.stone);G.recount();
  const [x,y,z]=G.center(10,8,8);G.carve(x,y,z,0.3);G.settle();run(createSim(G,{seed:4}),4);
  assert.equal(G.get(14,8,8),AIR);assert.ok(G.get(14,1,8)||G.get(14,2,8));
});

test('fire spreads through wood and leaves ash',()=>{
  const G=world();G.fill(6,1,16,26,2,18,MAT.wood);G.recount();
  put(G,6,2,16,7,3,18,'ember');
  const sim=createSim(G,{seed:5});run(sim,60);
  assert.ok(tally(G,'wood')<8,'wood left '+tally(G,'wood'));
  assert.ok(tally(G,'ash')>8,'ash '+tally(G,'ash'));
  assert.equal(tally(G,'ember')+tally(G,'fire'),0);
});

test('water puts a fire out',()=>{
  const G=world();G.fill(10,1,10,20,2,20,MAT.wood);G.recount();put(G,10,1,10,15,2,20,'ember');put(G,10,2,10,20,4,20,'water');
  const events=run(createSim(G,{seed:6}),10);
  assert.ok(events.some(e=>e.rule==='quench'||e.rule==='douse'));
  assert.ok(tally(G,'wood')>80&&!tally(G,'ember'),'wood '+tally(G,'wood'));
});

test('water levels out',()=>{
  const G=world(16,24,16);G.fill(0,1,0,16,8,16,MAT.stone);G.fill(2,1,2,14,8,14,AIR);G.recount();
  put(G,2,8,2,6,20,6,'water');   // a tall column in one corner of a 12x12 basin
  const sim=createSim(G,{seed:7});run(sim,20);
  assert.equal(tally(G,'water'),192);
  let lo=99,hi=0;for(let x=2;x<14;x++)for(let z=2;z<14;z++){const h=top(G,x,z);lo=Math.min(lo,h);hi=Math.max(hi,h)}
  assert.ok(hi-lo<=1,`surface ${lo}..${hi}`);
});

test('ray and body find the voxels',()=>{
  const G=world();G.fill(0,1,0,32,4,32,MAT.stone);G.recount();
  const hit=raycast(G,[4,3,4],[0,-1,0],5);
  assert.equal(hit.id,MAT.stone);assert.equal(hit.y,3);assert.deepEqual(hit.normal,[0,1,0]);
  assert.equal(createVoxelBody(G).groundAt(4,4,1.0),1.0);
});

test('the pack gathers, throws and crafts',()=>{
  const P=createPack(),vs=0.125;
  P.gather({[MAT.grass]:100,[MAT.wood]:Math.ceil(3*HANDFUL/vs**3)},vs);
  assert.deepEqual(P.list(),['dirt','wood']);assert.equal(P.cycle(),'wood');
  assert.ok(P.craft(RECIPES[0]));assert.equal(P.club,CLUB_HITS);
  assert.ok(P.craft(RECIPES[1]));assert.equal(P.have('firewood'),2);assert.equal(P.selected,'firewood');
  assert.ok(!P.craft(RECIPES[0]));
  assert.equal(voxelSize({low:true}),0.25);assert.equal(voxelSize({}),0.125);assert.equal(voxelSize({high:true}),0.1);
  assert.equal(voxelSize({search:'?pixels=0.2'}),0.2);
});

test('the valley is stable when built, with water, trees and a way through',()=>{
  const G=buildValley(VS,7);
  assert.equal(G.unsupported().length,0);
  for(const name of ['bedrock','stone','dirt','grass','sand','wood','leaf','water','gravel','doorframe','doorleaf','doorknob'])assert.ok(tally(G,name)>0,name);
  const sim=createSim(G,{seed:7}),before=tally(G,'water');
  for(let i=0;i<G.n;i++)if(G.ids[i]===MAT.water)G.push(i);
  run(sim,10);
  assert.ok(tally(G,'water')>before*0.97,'the pond holds: '+before+' -> '+tally(G,'water'));
  const body=createVoxelBody(G);
  assert.ok(Math.abs(body.groundAt(LAYOUT.spawn.x,LAYOUT.spawn.z,GROUND+1)-GROUND)<0.3,'level ground at the arrival point');
});

// ---- timings: build, full mesh, then 4 seconds of a busy scene (dig, water, sand, fire) ----
console.log('\nvoxel size | grid | build ms | full mesh ms | quads | sim ms/frame avg (max) | remesh ms/frame avg (max) | chunks/frame');
for(const vs of [0.25,0.125,0.1]){
  let t=performance.now();const G=buildValley(vs,7);const build=performance.now()-t;
  t=performance.now();let quads=0;
  for(const ci of [...G.dirty]){const d=buildChunk(G,ci);for(const b of d)if(b)quads+=b.idx.length/6;G.dirty.delete(ci)}
  const full=performance.now()-t;
  const sim=createSim(G,{seed:7,budget:vs>0.2?6000:vs>0.11?9000:12000}),rng=mulberry32(1);
  const at=(x,y,z,r,name,flags=0)=>G.ball(x,y,z,r,(a,b,c)=>{if(!G.get(a,b,c))G.set(a,b,c,MAT[name],flags,rng)});
  at(0,GROUND+1.6,3,0.45,'water',THROWN);at(-3,GROUND+1.6,-3,0.6,'sand');at(-3.5,GROUND+0.5,3.6,0.45,'ember',LOOSE);
  let sum=0,max=0,mSum=0,mMax=0,chunks=0;const F=240;
  for(let f=0;f<F;f++){
    if(f%20===0){const p=G.carve(-2+rng()*4,GROUND-0.1,rng()*4,0.3,9);assert.ok(p.total>=0)}
    let a=performance.now();sim.update(1/60);const s=performance.now()-a;sim.events.length=0;sum+=s;max=Math.max(max,s);
    a=performance.now();const t0=a;
    for(const ci of [...G.dirty]){G.dirty.delete(ci);buildChunk(G,ci);chunks++;if(performance.now()-t0>=(vs>0.2?4:6))break}
    const m=performance.now()-a;mSum+=m;mMax=Math.max(mMax,m);
  }
  console.log(`${vs} m | ${G.sx}x${G.sy}x${G.sz} | ${build.toFixed(0)} | ${full.toFixed(0)} | ${quads} | ${(sum/F).toFixed(2)} (${max.toFixed(1)}) | ${(mSum/F).toFixed(2)} (${mMax.toFixed(1)}) | ${(chunks/F).toFixed(1)}`);
}
console.log(`\nvoxel_test ok: ${passed} tests`);
