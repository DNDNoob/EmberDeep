// node tools/voxel_test.mjs  -- the voxel engine (src/voxel/) and the valley built with it (src/pixel-valley.js), headless.
import assert from 'node:assert/strict';
import {createGrid,LOOSE,THROWN,SETTLED} from '../src/voxel/grid.js';
import {createBodies,matrixOf,rotate} from '../src/voxel/bodies.js';
import {createSim} from '../src/voxel/sim.js';
import {MAT,MATERIALS,AIR,ELEMENT_MATERIAL,moltenName} from '../src/voxel/materials.js';
import {ELEMENTS,ELEMENT} from '../src/voxel/chem/elements.js';
import {buildChunk} from '../src/voxel/mesh.js';
import {raycast} from '../src/voxel/raycast.js';
import {createVoxelBody} from '../src/voxel/collide.js';
import {rulePair,thermalOf,tarnishOf,solutionOf} from '../src/voxel/chem/rules.js';
import {COMPOUNDS} from '../src/voxel/chem/compounds.js';
import {combine,atomsOf,ID_LIMIT} from '../src/voxel/chem/combine.js';
import {buildValley,createPack,createCrucible,voxelSize,RECIPES,createShaper,LAYOUT,GROUND,HANDFUL,STICKS,COBBLES} from '../src/pixel-valley.js';
import {mulberry32} from '../src/lib/rng.js';
import {mohs,strength} from '../src/voxel/hardness.js';
import {bite,breaker,reachOf,wearOf} from '../src/voxel/tools.js';
import {isMoldShape,newMold,bake,takes,castsInto,pour,strain,room,knockOut,FIRE_TIME,MOLD_MELTS} from '../src/voxel/mold.js';
import {N,BLOCK,buildable,key,starter,stats,cost,turn,makeObject,ownDesign,pickCell,melting,burning,layOut,cavity,connected,trim,wear,STARTERS,snap,cellAt,itemName} from '../src/voxel/objects.js';
import {quenchCracks,SET_TIME,QUENCH_TIME} from '../src/voxel/mold.js';
import {createOps} from '../src/voxel/ops.js';
import {porosity,weep,SEEP_MIN,SOFTEN} from '../src/voxel/water.js';
import {DAY,hourAt,clockAt,sunStrength,skyAt} from '../src/voxel/daylight.js';

const VS=0.25;
const near=(a,b,what)=>assert.ok(Math.abs(a-b)<1e-6,what+': '+a+' vs '+b);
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
  assert.deepEqual(P.list(),['dirt','wood']);assert.ok(P.choose('m:wood'));assert.equal(P.selected,'wood');
  assert.ok(P.craft(RECIPES[0]));
  const club=stats(P.holding.cells);assert.equal(club.word,'club');assert.equal(club.hits,15,'as many swings as the club always had');assert.ok(club.power>=2);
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

/* ---------- chemistry ---------- */
const hasAll=(G,...names)=>names.reduce((n,name)=>n+tally(G,name),0);
test('a granite overhang holds while a mud one collapses',()=>{
  assert.ok(overhang('granite')[1]);assert.ok(!overhang('mud')[1]);
});
test('behavior follows from bond and grip',()=>{
  const m=name=>MATERIALS[MAT[name]];
  assert.ok(m('granite').hardness>m('mud').hardness&&m('granite').bond>0&&m('mud').bond===0&&m('mud').phase==='powder');
  assert.ok(m('diamond').hardness>m('granite').hardness&&m('iron').hardness>m('salt').hardness&&m('tin').hardness<m('iron').hardness);
  assert.equal(m('water').phase,'liquid');assert.equal(m('methane').phase,'gas');
});
test('ice melts in the warm',()=>{
  const G=world();put(G,14,1,14,17,3,17,'ice');
  const sim=createSim(G,{seed:11});run(sim,60);
  assert.equal(tally(G,'ice'),0,'ice '+tally(G,'ice'));assert.ok(tally(G,'water')>=18,'water '+tally(G,'water'));
  assert.equal(sim.pending(),0,'the meltwater rests');
});
// a forge bed walled in with firebrick, 6x6 voxels inside
const forge=()=>{
  const G=world();G.fill(10,1,10,18,6,18,MAT.firebrick);G.fill(11,2,11,17,6,17,AIR);G.fill(11,1,11,17,2,17,MAT.forgeBed);G.recount();return G;
};
test('water boils on the forge and the steam condenses on a cold lid',()=>{
  const G=forge();G.fill(9,8,9,19,9,19,MAT.stone);G.recount();put(G,11,2,11,17,3,17,'water');
  const events=run(createSim(G,{seed:12}),45);
  assert.ok(events.some(e=>e.rule==='phase'&&e.from===MAT.water&&e.to===MAT.steam),'boiled');
  assert.ok(events.some(e=>e.rule==='phase'&&e.from===MAT.steam&&e.to===MAT.water),'condensed');
  assert.ok(tally(G,'water')<36,'some boiled away for good');
});
test('iron stays solid in a wood fire and melts in the forge, then sets again',()=>{
  const G=world();G.fill(6,1,6,26,2,26,MAT.wood);G.fill(14,2,14,17,3,17,MAT.iron);G.recount();
  put(G,13,2,13,18,3,14,'ember');put(G,13,2,17,18,3,18,'ember');
  const events=run(createSim(G,{seed:13}),40);
  assert.equal(tally(G,'iron'),9,'iron '+tally(G,'iron'));
  assert.ok(!events.some(e=>e.rule==='phase'&&e.from===MAT.iron));
  const F=forge();put(F,12,2,12,15,3,15,'iron');
  const sim=createSim(F,{seed:14}),hot=run(sim,20);
  assert.ok(hot.some(e=>e.rule==='phase'&&e.from===MAT.iron&&e.to===MAT.moltenIron),'melted');
  assert.ok(tally(F,'moltenIron')>0);
  // lift it off the fire: it freezes back into iron
  for(let i=0;i<F.n;i++)if(F.ids[i]===MAT.forgeBed)F.write(...F.xyz(i),MAT.firebrick);
  run(sim,90);
  assert.equal(tally(F,'moltenIron'),0);assert.equal(tally(F,'iron'),9);assert.equal(sim.pending(),0,'cold iron sleeps');
});
test('sand on the forge turns to glass',()=>{
  const G=forge();put(G,12,2,12,15,3,15,'sand');
  const sim=createSim(G,{seed:15});run(sim,30);
  assert.ok(tally(G,'moltenGlass')+tally(G,'glass')>0);
});
test('water rusts iron slowly and takes salt away',()=>{
  const G=world(16,12,16);G.fill(2,1,2,14,4,14,MAT.stone);G.fill(4,2,4,12,4,12,AIR);G.fill(4,1,4,12,2,12,MAT.iron);G.recount();
  put(G,4,2,4,12,3,12,'water');put(G,5,3,5,7,4,7,'salt');
  const sim=createSim(G,{seed:16});run(sim,2);const early=tally(G,'rust');run(sim,120);
  assert.ok(early<10&&tally(G,'rust')>30,'rust '+early+' -> '+tally(G,'rust'));assert.equal(tally(G,'salt'),0);assert.ok(tally(G,'brine')>0);
});
test('water left on mud soaks down into the soil',()=>{
  const G=world(16,12,16);G.fill(1,1,1,15,8,15,MAT.stone);G.fill(2,2,2,14,8,14,AIR);G.fill(2,1,2,14,4,14,MAT.dirt);G.fill(2,4,2,14,5,14,MAT.mud);G.recount();
  put(G,4,5,4,12,6,12,'water');
  const sim=createSim(G,{seed:17});run(sim,30);
  assert.equal(tally(G,'water'),0,'water left '+tally(G,'water'));
});
test('ice is a solid until it warms',()=>{assert.equal(MATERIALS[MAT.ice].phase,'solid');assert.ok(buildable('ice')&&!buildable('water'))});
test('a settled world goes back to costing nothing',()=>{
  const G=buildValley(VS,7),sim=createSim(G,{seed:21}),r=mulberry32(5);
  assert.equal(sim.pending(),0);
  for(const [name,x,z] of [['water',0,3],['sand',-3,-3],['ice',2,3],['iron',1,4],['ember',-3.5,3.6],['moltenIron',3,0],['methane',0,0]])
    G.ball(x,GROUND+1.2,z,0.45,(a,b,c)=>{if(!G.get(a,b,c))G.set(a,b,c,MAT[name],name==='ember'?LOOSE:0,r)});
  run(sim,240);
  assert.equal(sim.pending(),0,'still active: '+sim.pending());
});

/* ---------- the periodic table ---------- */
test('all 118 elements are materials, and the ones already known are reused',()=>{
  assert.equal(ELEMENTS.length,118);
  ELEMENTS.forEach((e,i)=>{
    assert.equal(e.z,i+1);
    const m=MATERIALS[MAT[ELEMENT_MATERIAL[e.symbol]]];
    assert.ok(m,e.name);assert.ok(Number.isFinite(m.density??0)&&m.hardness>0,e.name);
  });
  assert.equal(new Set(Object.values(ELEMENT_MATERIAL)).size,118);
  assert.equal(ELEMENT_MATERIAL.C,'graphite');assert.equal(ELEMENT_MATERIAL.Fe,'iron');assert.equal(ELEMENT_MATERIAL.Au,'gold');
  assert.equal(ELEMENT.He.melt,null);assert.match(ELEMENT.Hs.estimated,/d/);
});
test('element behavior: gases, liquid metals, glowing and fleeting ones',()=>{
  const m=s=>MATERIALS[MAT[ELEMENT_MATERIAL[s]]];
  for(const s of ['He','Ne','Cl','Xe'])assert.ok(m(s).phase==='gas'&&m(s).faint,s);
  for(const s of ['Hg','Br'])assert.equal(m(s).phase,'liquid',s);
  assert.ok(m('Ra').emit>0&&!m('Fe').emit);
  assert.ok(m('Og').life&&m('Og').life[1]<=3&&!m('U').life);
  const G=world();put(G,14,1,14,17,3,17,'oganesson');put(G,4,1,4,7,2,7,'uranium');
  const sim=createSim(G,{seed:31});run(sim,8);
  assert.equal(tally(G,'oganesson'),0);assert.equal(tally(G,'uranium'),9);
});
// a pool with a lump dropped on it
const dropped=name=>{
  const G=world(16,16,16);G.fill(2,1,2,14,5,14,MAT.stone);G.fill(3,2,3,13,5,13,MAT.water);G.recount();
  put(G,7,7,7,9,9,9,name,LOOSE);
  const events=run(createSim(G,{seed:32}),25);
  return{G,rules:new Set(events.map(e=>e.rule))};
};
test('alkali metals fizz or burn in water, and iron does not',()=>{
  for(const name of ['lithium','sodium','potassium','cesium']){const d=dropped(name);assert.ok(d.rules.has('fizz_'+name),name);assert.equal(tally(d.G,name),0,name)}
  assert.ok(![...dropped('iron').rules].some(r=>r.startsWith('fizz')));
});

/* ---------- any combination ---------- */
test('known compositions resolve to the known substance, at any multiple and in any order',()=>{
  for(const [atoms,name] of [[{H:2,O:1},'water'],[{Na:1,Cl:1},'salt'],[{Si:1,O:2},'quartz'],[{Fe:2,O:3},'hematite'],[{O:6,Fe:4},'hematite'],
    [{Cu:9,Sn:1},'bronze'],[{Fe:12,C:1},'steel'],[{H:4},'hydrogen'],[{C:1},'graphite']]){
    const r=combine(atoms);assert.equal(r.name,name,JSON.stringify(atoms));assert.equal(r.known,true);assert.equal(r.id,MAT[name]);
  }
});
test('an unusual combination is estimated, and the same every time',()=>{
  const a=combine({Ti:1,Se:3,Na:2}),n=MATERIALS.length,b=combine({Na:4,Se:6,Ti:2});
  assert.equal(a.known,false);assert.equal(b,a);assert.equal(MATERIALS.length,n,'registered once');
  assert.equal(a.formula,'Na2TiSe3');assert.equal(a.bondType,'ionic');assert.equal(MATERIALS[a.id].known,false);
  for(const k of ['density','melt','boil'])assert.ok(Number.isFinite(a[k]),k);
  assert.equal(combine({Fe:1,Cu:1}).bondType,'metallic');assert.equal(combine({C:2,H:6}).bondType,'molecular');
  assert.equal(combine({Xe:1,F:4}).mix,false);
});
test('what cannot bond comes out as a mix',()=>{
  for(const atoms of [{He:1,O:1},{He:1,Fe:2},{Ne:1,Ar:1},{Xe:1,Fe:1}]){
    const r=combine(atoms);assert.ok(r.mix&&!r.known&&r.bondType==='none',JSON.stringify(atoms));
  }
});
test('every pair of the 118 elements combines',()=>{
  for(const a of ELEMENTS)for(const b of ELEMENTS){
    const r=combine(a===b?{[a.symbol]:2}:{[a.symbol]:1,[b.symbol]:1}),m=MATERIALS[r.id];
    assert.ok(r.label&&r.formula&&typeof r.known==='boolean'&&m,a.symbol+b.symbol);
    for(const v of [r.density,r.melt,r.boil,r.color,m.density,m.hardness,m.bond,m.slide])assert.ok(v==null||!Number.isNaN(v),a.symbol+b.symbol);
    assert.ok(Number.isFinite(r.density)&&Number.isFinite(m.density),a.symbol+b.symbol);
  }
  assert.ok(MATERIALS.length<ID_LIMIT,'ids used '+MATERIALS.length);
});
test('near the id limit new combinations come out as slag instead of breaking',()=>{
  const n=MATERIALS.length;
  const a=combine({U:3,Pu:2,Ni:7},{limit:n}),b=combine({U:5,Pu:2,Ni:7},{limit:n});
  assert.ok(a.name==='slag'&&b.name==='slag'&&!a.known);assert.equal(MATERIALS.length,n+1,'one slag');
  assert.equal(combine({H:2,O:1},{limit:n}).name,'water');
  assert.equal(combine({U:3,Pu:2,Ni:7}).known,false);
});
test('the crucible takes handfuls, fuses them and gives them back',()=>{
  const P=createPack(),C=createCrucible(),give=(name,n)=>{P.add(name,n);P.selected=name};
  give('hydrogen',2);assert.ok(C.add(P));assert.ok(C.add(P));assert.ok(!C.add(P),'none left');
  assert.equal(C.fuse(createPack())?.name,'hydrogen');
  give('hydrogen',2);C.add(P);C.add(P);give('oxygen',1);C.add(P);assert.equal(C.formula(),'H2O');
  assert.equal(C.fuse(P).name,'water');assert.equal(P.selected,'water');assert.equal(P.have('water'),3);assert.equal(C.held.length,0);
  assert.ok(C.add(P));assert.equal(C.formula(),'H2O','a carried compound adds its formula');
  assert.equal(C.fuse(P),null,'one handful is nothing to fuse');
  assert.ok(C.empty(P));assert.equal(P.have('water'),3);
  give('dirt',1);assert.ok(!C.add(P),'soil has no formula');
  assert.deepEqual(atomsOf('firewood'),atomsOf('wood'));assert.deepEqual(atomsOf('steel'),{Fe:12,C:1});
});
test('a fused material behaves in the world and comes to rest',()=>{
  const r=combine({K:2,S:1,O:4}),G=world(),sim=createSim(G,{seed:41});
  put(G,12,6,12,16,8,16,r.name,LOOSE);run(sim,20);
  assert.equal(tally(G,r.name),32);assert.equal(sim.pending(),0);
});

/* ---------- made things ---------- */
const blade=m=>stats(starter('blade',m));
test('the same blade behaves by its material',()=>{
  const steel=blade('steel'),glass=blade('glass'),wood=blade('wood'),ice=blade('ice');
  for(const s of [steel,glass,wood,ice])assert.equal(s.word,'blade');
  assert.ok(steel.mass>glass.mass&&glass.mass>wood.mass&&steel.swing>wood.swing,'weight is density x volume');
  assert.ok(steel.power>wood.power&&glass.power>wood.power,'a harder edge digs better');
  assert.ok(steel.hits>5*glass.hits&&wood.hits>glass.hits&&ice.hits<8,'toughness');
  assert.ok(glass.brittle&&ice.brittle&&!steel.brittle&&!wood.brittle);
  assert.ok(wood.flammable&&!steel.flammable);
  assert.ok(ice.melts<100&&steel.melts>1000&&wood.melts==null);
});
test('toughness follows the load path from the grip to the working end, not the weakest block anywhere',()=>{
  const steel=blade('steel'),trimmed=starter('blade','steel');
  trimmed.set(key(3,4,4),'wood');trimmed.set(key(5,3,5),'wood');
  const s=stats(trimmed);
  assert.equal(s.hits,steel.hits,'decorative wood does not weaken a steel blade');assert.equal(s.weak.length,2);assert.ok(!s.brittle);
  const jointed=starter('blade','steel');jointed.set(key(4,2,4),'wood');   // the only way up runs through it
  assert.ok(stats(jointed).hits<20&&!stats(jointed).weak.length,'a wooden neck is the limit');
  const handle=starter('blade','steel');for(const k of [key(4,0,4),key(4,1,4)])handle.set(k,'glass');
  assert.ok(stats(handle).hits<=4&&stats(handle).brittle,'so is a glass grip');
  // trimmings chip off one at a time as it is used; the blade stays
  const obj={cells:new Map(trimmed),hits:s.hits};let chips=0;
  for(let i=0;i<60;i++){const off=wear(obj,stats(obj.cells));assert.ok(off.size<=1);chips+=off.size}
  assert.equal(chips,2);assert.equal(obj.cells.size,trimmed.size-2);assert.ok(![...obj.cells.values()].includes('wood'));
});
test('mud and sand fall apart at once, and a longer piece reaches farther',()=>{
  for(const m of ['mud','sand','dirt']){const s=blade(m);assert.ok(s.crumbles&&s.hits===0,m)}
  assert.ok(blade('steel').reach>stats(new Map([[key(4,0,4),'steel'],[key(4,1,4),'steel']])).reach);
  assert.ok(stats(new Map([[key(4,0,4),'wood']])).power<stats(starter('club','wood')).power,'tiny does little');
});
test('a bowl holds water, a blade does not',()=>{
  assert.equal(cavity(starter('bowl','stone')).length,18);assert.equal(stats(starter('bowl','stone')).word,'vessel');
  assert.equal(blade('steel').holds,0);
  const holed=starter('bowl','stone');holed.delete(key(4,0,4));assert.equal(cavity(holed).length,0,'a hole in the floor lets it out');
});
test('pieces must be connected',()=>{
  const c=new Map([[key(0,0,0),'wood'],[key(5,0,5),'wood']]);
  assert.ok(!connected(c));assert.equal(makeObject(c).why,'pieces');assert.equal(makeObject(new Map()).why,'empty');
  const sword=starter('blade','steel'),n=sword.size;sword.delete(key(4,3,4));sword.delete(key(5,3,4));
  trim(sword);assert.ok(sword.size<n&&connected(sword),'what lost its joint comes off');
});
test('the bench takes supply for every block and gives it all back',()=>{
  const P=createPack(),H=createShaper();P.add('steel',2);
  assert.ok(H.put(P,key(4,0,4)));assert.equal(P.have('steel'),2-BLOCK.handfuls);
  assert.ok(!H.put(P,key(4,0,4)),'taken');assert.ok(!H.put(P,key(4,1,4),'water'),'water holds no shape');
  assert.ok(H.fill(P,'blade'));const n=H.cells.size;assert.equal(P.have('steel'),2-n*BLOCK.handfuls);
  assert.ok(H.turn('up'));assert.equal(H.cells.size,n);
  assert.ok(H.clear(P));assert.equal(P.have('steel'),2);
  assert.ok(H.put(P,key(0,0,0)));assert.ok(H.put(P,key(9,0,9)));assert.equal(H.make(P).why,'pieces');H.clear(P);
  P.take('steel',2);P.add('wood',1/16);P.choose('m:wood');assert.ok(!H.fill(P,'club'),'not enough');
  assert.ok(H.put(P,0));assert.ok(!H.put(P,1),'used up');assert.equal(P.selected,'wood','never quietly something else');
});
test('your own design is told from the starter shapes',()=>{
  for(const name of STARTERS)assert.ok(!ownDesign(turn(starter(name,'steel'),'left')),name);
  const c=starter('club','wood');c.set(key(2,6,4),'iron');assert.ok(ownDesign(c));
});
test('the pouch holds supplies and objects and swaps back to the last one',()=>{
  const P=createPack(),H=createShaper();P.add('wood',3);P.add('dirt',1);P.choose('m:wood');
  H.fill(P,'club');const made=H.make(P);assert.equal(P.holding,made.object);
  assert.deepEqual(P.entries().map(e=>e.key),['m:wood','m:dirt','o:'+made.object.id]);
  P.choose(P.previous);assert.equal(P.holding,null);assert.equal(P.selected,'wood');
  P.choose(P.previous);assert.equal(P.holding,made.object);
  P.dropObject(made.object);assert.equal(P.holding,null);assert.equal(P.entries().length,2);
});
test('aiming into the volume finds the block to take and the cell to fill',()=>{
  const none=pickCell(new Map(),[4.5,20,4.5],[0,-1,0]);
  assert.equal(none.remove,null);assert.equal(none.place,key(4,0,4));
  const one=new Map([[key(4,0,4),'wood']]),top=pickCell(one,[4.5,20,4.5],[0,-1,0]),side=pickCell(one,[-5,0.5,4.5],[1,0,0]);
  assert.equal(top.remove,key(4,0,4));assert.equal(top.place,key(4,1,4));assert.equal(side.place,key(3,0,4));
  assert.equal(pickCell(one,[-5,8.5,4.5],[1,0,0]).place,null,'nothing to stick to in mid air');
  assert.equal(pickCell(one,[-5,20,4.5],[1,0,0]),null);
});
test('a made thing goes back into the world with none of its material made or lost',()=>{
  for(const vs of [0.25,0.125,0.1])for(const shape of STARTERS)for(const m of ['steel','wood','sand']){
    const c=starter(shape,m),{voxels,left}=layOut(c,vs,HANDFUL);
    const total=voxels.length*vs**3/HANDFUL+(left[m]||0);
    assert.ok(Math.abs(total-cost(c)[m])<1e-9,`${shape} ${m} ${vs}`);
    assert.ok((left[m]||0)<vs**3/HANDFUL,'less than a voxel left over');
    assert.equal(new Set(voxels.map(v=>[v.x,v.y,v.z].join())).size,voxels.length,'no two in one place');
  }
  const two=starter('club','wood');two.set(key(4,8,4),'iron');two.set(key(3,8,4),'iron');two.set(key(5,8,4),'iron');
  assert.ok(layOut(two,0.1,HANDFUL).voxels.some(v=>v.mat==='iron'));
});
test('heat takes the parts that melt or burn first from the far end',()=>{
  const ice=starter('blade','ice');assert.equal(melting(ice,40),null,'the open air does not melt it');
  const m=melting(ice,80);assert.equal(m.into,'water');assert.equal(melting(ice,300).into,'steam','and boils off if hot enough');assert.equal(Math.floor(m.k/100),7);
  assert.equal(melting(starter('blade','steel'),900),null);assert.ok(melting(starter('blade','tin'),900));
  assert.ok(burning(starter('club','wood')));assert.equal(burning(starter('club','stone')),null);
  const table={};for(const x of ['steel','glass','wood','ice']){const s=blade(x);table[x]={mass:+s.mass.toFixed(2),power:+s.power.toFixed(2),reach:+s.reach.toFixed(2),swing:+s.swing.toFixed(2),hits:s.hits,melts:s.melts,flammable:s.flammable}}
  console.table(table);
});

/* ---------- reactions by rule ---------- */
// a stone tank, 6x6 voxels inside, with `under` laid in the bottom and `over` dropped on it
const tank=(under,over,{seconds=40,seed=51,heat=null,layers=2}={})=>{
  const G=world(16,16,16);G.fill(4,1,4,12,6,12,MAT.stone);G.fill(5,2,5,11,6,11,AIR);G.recount();
  if(under)put(G,5,2,5,11,3,11,under);
  if(over)put(G,5,3,5,11,3+layers,11,over,LOOSE);
  if(heat!=null)for(let i=0;i<G.n;i++)if(G.ids[i]&&MATERIALS[G.ids[i]].hardness!==Infinity&&G.ids[i]!==MAT.stone){G.temp[i]=heat;G.push(i)}
  const sim=createSim(G,{seed}),events=run(sim,seconds);
  return{G,sim,rules:new Set(events.map(e=>e.rule)),has:n=>MAT[n]===undefined?0:tally(G,n)};
};
const c=atoms=>combine(atoms).name;
const settled=(d,label)=>assert.equal(d.sim.pending(),0,label+' still active: '+d.sim.pending());
test('a soluble salt dissolves into a tinted solution, and boiling it dry leaves the salt',()=>{
  const cu=c({Cu:1,S:1,O:4}),d=tank(cu,'water');
  assert.ok(d.rules.has('dissolve_rule'));assert.equal(d.has(cu),0);assert.ok(d.has(solutionOf(cu))>20);settled(d,'solution');
  assert.equal(MATERIALS[MAT[solutionOf(cu)]].phase,'liquid');
  const b=tank('brine',null,{heat:400,seconds:2});
  assert.equal(b.has('brine'),0);assert.ok(b.has('salt')>=30,'salt '+b.has('salt'));run(b.sim,60);settled(b,'dry salt, and what condenses dissolves it again');
  const k=tank('sylvite','water');
  assert.ok(k.has('aq:sylvite')>0&&!k.has('brine'),'potassium chloride makes its own solution');
  assert.ok(tank('sugar','water').rules.has('dissolve_rule'),'sugar dissolves');
  assert.ok(tank('sodium','brine',{seconds:5}).rules.has('metalWater'),'a solution is water to a reactive metal');
  const insoluble=tank(c({Ba:1,S:1,O:4}),'water');
  assert.ok(!insoluble.rules.has('dissolve_rule'));settled(insoluble,'barite');
});
test('an estimated salt dissolves too',()=>{
  const x=combine({Na:3,K:1,Br:4});assert.equal(x.known,false);
  const d=tank(x.name,'water');assert.ok(d.rules.has('dissolve_rule'),'dissolved');assert.equal(d.has(x.name),0);
});
test('reactive metals and hydrides give a hydroxide and hydrogen with water',()=>{
  const nak=combine({Na:1,K:2}).name;
  let d=tank(nak,'water');assert.ok(d.rules.has('metalWater'));assert.equal(d.has(nak),0);
  d=tank('calciumHydride','water',{seconds:6});assert.ok(d.rules.has('hydride'));assert.equal(d.has('calciumHydride'),0);
  const est=combine({Na:1,Ca:1,H:3});assert.equal(est.known,false);
  d=tank(est.name,'water');assert.ok(d.rules.has('hydride'),'estimated hydride');
  d=tank('sodiumOxide','water');assert.ok(d.rules.has('slakeOxide'));assert.equal(d.has('sodiumOxide'),0);
});
test('acid meets base, carbonate, metal oxide and metal',()=>{
  const acid='sulfuricAcid';
  let d=tank('lye',acid);assert.ok(d.rules.has('neutralize'));assert.ok(d.has('water')>0||d.has(solutionOf(c({Na:2,S:1,O:4})))>0);assert.equal(d.has('lye'),0);
  d=tank('limestone',acid,{seconds:3});assert.ok(d.rules.has('acidCarbonate'));assert.ok(d.has('carbonDioxide')>0,'fizz');
  d=tank('copperOxide',acid);assert.ok(d.rules.has('acidOxide'));assert.equal(d.has('copperOxide'),0);
  d=tank('zinc',acid,{seconds:8});assert.ok(d.rules.has('acidMetal'));assert.equal(d.has('zinc'),0);assert.ok(d.has(c({Zn:1,S:1,O:4}))>0||d.has('aq:'+c({Zn:1,S:1,O:4}))>0);
  d=tank('copper',acid);assert.ok(!d.rules.has('acidMetal'),'copper is below hydrogen');
  const est=combine({H:2,Se:1,O:4});assert.equal(est.known,false);
  d=tank('magnesium',solutionOf(est.name));assert.ok(d.rules.has('acidMetal'),'estimated acid');
});
test('an acidic oxide makes an acid with water',()=>{
  const d=tank('sulfurTrioxide','water');assert.ok(d.rules.has('acidMaking'));assert.ok(d.has('sulfuricAcid')>0);
});
test('a more reactive metal takes a less reactive one out of solution',()=>{
  const cu=solutionOf(c({Cu:1,S:1,O:4}));
  let d=tank('iron',cu,{layers:1});assert.ok(d.rules.has('displace'));assert.ok(d.has('copper')>10,'copper '+d.has('copper'));assert.equal(d.has(cu),0);settled(d,'displacement');
  d=tank('silver',cu);assert.ok(!d.rules.has('displace'));settled(d,'silver in copper solution');
});
test('iron ore and charcoal in the forge become iron, and so do other metal oxides',()=>{
  for(const [ore,metal] of [['hematite','iron'],['magnetite','iron'],['copperOxide','copper'],['tinIVOxide','tin']]){
    const G=forge();put(G,12,2,12,15,3,15,ore);put(G,12,3,12,15,5,15,'charcoal',LOOSE);
    run(createSim(G,{seed:52}),60);
    assert.ok(tally(G,metal)+(MAT[moltenName(metal)]===undefined?0:tally(G,moltenName(metal)))>0,ore+' -> '+metal);
  }
  const G=forge();put(G,12,2,12,15,3,15,'alumina');put(G,12,3,12,15,5,15,'charcoal',LOOSE);
  run(createSim(G,{seed:53}),30);assert.equal(tally(G,'aluminum')+tally(G,'moltenAluminum'),0,'alumina holds on');
});
test('carbonates and hydroxides break down with heat',()=>{
  let d=tank('magnesite',null,{heat:600,seconds:8});assert.ok(d.has('magnesia')>20,'magnesia '+d.has('magnesia'));
  d=tank('copperHydroxide',null,{heat:400,seconds:8});assert.ok(d.has('copperOxide')>20);
  d=tank('blueVitriol',null,{heat:200,seconds:8});assert.ok(d.has('dryCopperSulfate')>20,'dried');
  const est=combine({Ni:1,Co:1,C:2,O:6});assert.equal(est.known,false);
  d=tank(est.name,null,{heat:600,seconds:8});assert.equal(d.has(est.name),0,'estimated carbonate');
  d=tank('sodaAsh',null,{heat:400,seconds:8});assert.equal(d.has('sodiumOxide'),0,'soda holds');
});
test('bare metal tarnishes slowly without staying awake',()=>{
  const G=world(16,12,16);put(G,4,1,4,10,3,10,'sodium');put(G,11,1,11,14,2,14,'gold');
  const sim=createSim(G,{seed:54});run(sim,3);assert.equal(sim.pending(),0,'metal at rest sleeps');
  run(sim,120);assert.ok(tally(G,'sodiumOxide')>10,'oxide '+tally(G,'sodiumOxide'));assert.equal(tally(G,'gold'),9);assert.equal(sim.pending(),0);
});
test('what burns leaves its oxide',()=>{
  const G=world();G.fill(13,1,13,19,4,19,MAT.stone);G.fill(14,1,14,18,4,18,AIR);G.recount();put(G,14,1,14,18,2,18,'ethanol');put(G,14,2,14,18,3,18,'fire');
  const events=run(createSim(G,{seed:55}),12);
  assert.ok(events.some(e=>e.rule==='burn_rule'),'ethanol burns by rule');assert.ok(tally(G,'ethanol')<6,'ethanol left '+tally(G,'ethanol'));assert.ok(tally(G,'carbonDioxide')>0||events.filter(e=>e.rule==='burn_rule').length>4,'it burns away');
});
test('a hand-made reaction wins over the rules',()=>{
  const d=tank('sodium','water');assert.ok(d.rules.has('fizz_sodium')&&!d.rules.has('metalWater'));
  assert.ok(tank('quicklime','water').rules.has('slake'));
});
test('any two materials react or do not, without trouble, and the list stays bounded',()=>{
  const before=MATERIALS.length,rng=mulberry32(61),seen={};let rules=0;
  const check=(a,b)=>{
    const p=rulePair(a,b);
    assert.equal(rulePair(a,b),p,'cached');
    if(!p)return;
    rules++;seen[p.r.id]=(seen[p.r.id]||0)+1;
    for(const n of p.r.to){const m=MATERIALS[MAT[n]];assert.ok(m,n);assert.ok(!Number.isNaN(m.density)&&!Number.isNaN(m.hardness),n)}
    assert.ok(Number.isFinite(p.r.rate)&&(p.r.minT==null||Number.isFinite(p.r.minT)));
  };
  const probe=id=>{const t=thermalOf(id),d=tarnishOf(id);if(t)assert.ok(Number.isFinite(t.at)&&MAT[t.to]!==undefined&&MAT[t.vent]!==undefined);if(d)assert.ok(MAT[d.to]!==undefined&&d.rate>0)};
  for(const a of ELEMENTS)for(const b of ELEMENTS){
    const r=combine(a===b?{[a.symbol]:2}:{[a.symbol]:1,[b.symbol]:1});
    check(r.id,MAT[ELEMENT_MATERIAL[a.symbol]]);check(r.id,MAT.water);check(r.id,MAT.sulfuricAcid);check(MAT[ELEMENT_MATERIAL[a.symbol]],MAT[ELEMENT_MATERIAL[b.symbol]]);
    probe(r.id);
  }
  // random compounds: everything listed, plus estimates of common elements
  const listed=Object.keys(COMPOUNDS).filter(k=>MAT[k]!==undefined).map(k=>MAT[k]),pick=list=>list[rng()*list.length|0];
  const common=['H','C','N','O','Na','Mg','Al','Si','P','S','Cl','K','Ca','Fe','Cu','Zn','Br','Ag','Ba','Pb'];
  for(let k=0;k<1500;k++){const atoms={};for(let q=2+rng()*2|0;q>0;q--)atoms[pick(common)]=1+rng()*4|0;listed.push(combine(atoms).id)}
  for(let k=0;k<6000;k++){
    const a=pick(listed),b=pick(listed);check(a,b);check(a,MAT.water);probe(a);
    // and one step on: what came out, against something else
    const p=rulePair(a,b);if(p)for(const n of p.r.to){check(MAT[n],MAT.water);check(MAT[n],pick(listed))}
  }
  for(const a of listed)for(const b of ['sulfuricAcid','lye','charcoal','fire'])check(a,MAT[b]);
  const solutions=MATERIALS.filter(m=>m.solute).map(m=>MAT[m.name]);
  for(let k=0;k<3000;k++){check(pick(solutions),pick(listed));check(pick(solutions),MAT[ELEMENT_MATERIAL[pick(common)]])}
  assert.ok(MATERIALS.length<ID_LIMIT);
  console.log(`    ${rules} pairs react; materials ${before} -> ${MATERIALS.length}; by rule: ${Object.entries(seen).map(([k,v])=>k+' '+v).join(', ')}`);
});

/* ---------- falling in one piece ---------- */
// run sim and bodies together, as the room does; returns every body event
const tumble=(G,sim,B,seconds,cost)=>{
  const events=[];
  for(let t=0;t<seconds;t+=1/60){
    sim.update(1/60);
    const flying=B.list.length,at=performance.now();B.step(1/60);
    if(cost&&flying){const ms=performance.now()-at;cost.sum+=ms;cost.n++;cost.max=Math.max(cost.max,ms)}
    events.push(...B.events.splice(0));sim.events.length=0;
  }
  return events;
};
// everything at rest: no body, nothing active, and the support pass (as play runs it) finds nothing hanging
const atRest=(G,sim,B,label)=>{
  assert.equal(B.list.length,0,label+': a body is left');assert.equal(sim.pending(),0,label+': still active '+sim.pending());
  const all=[];for(let i=0;i<G.n;i++)if(G.ids[i])all.push(i);
  const flags=G.flags.slice();assert.equal(G.support(all,G.n+1),0,label+': left hanging');G.flags.set(flags);
};
// the largest face-joined group of these materials: its share of all of them
const inOnePiece=(G,names,near)=>{
  const ids=new Set(names.map(n=>MAT[n])),left=new Set();
  for(let i=0;i<G.n;i++)if(ids.has(G.ids[i])&&near(G.center(...G.xyz(i))))left.add(i);
  const all=left.size;let best=0;
  for(const start of left){
    left.delete(start);const g=[start];
    for(let h=0;h<g.length;h++){const [x,y,z]=G.xyz(g[h]);for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])if(G.inBounds(x+a,y+b,z+c)&&left.delete(G.idx(x+a,y+b,z+c)))g.push(G.idx(x+a,y+b,z+c))}
    best=Math.max(best,g.length);
  }
  return best/all;
};
const felled=(vs,cost)=>{
  const G=buildValley(vs,7),sim=createSim(G,{seed:7}),B=createBodies(G,{seed:7}),t=LAYOUT.trees[0];
  const before={wood:tally(G,'wood'),leaf:tally(G,'leaf')};
  B.cutter=[t.x,t.z+1.4];   // the woodcutter stands to the south
  const got=G.carve(t.x,G.heightAt(t.x,t.z)+0.55,t.z,0.42);
  const events=tumble(G,sim,B,12,cost);
  return{G,sim,B,t,events,before,cut:got.counts[MAT.wood]||0};
};
const costs=[];
test('a tree cut at the base topples away from the cutter and comes to rest in one piece, at every voxel size',()=>{
  for(const vs of [0.25,0.125,0.1]){
    const cost={sum:0,max:0,n:0},d=felled(vs,cost),{G,t}=d;
    const falls=d.events.filter(e=>e.type==='fall'),rests=d.events.filter(e=>e.type==='rest');
    assert.equal(falls.length,1,vs+': one body');assert.equal(rests.length,1);assert.ok(d.events.some(e=>e.type==='impact'));
    const body=falls[0].body;
    assert.ok(body.cut&&body.voxels.length>300,vs+': the whole tree '+body.voxels.length);
    assert.ok(body.pos[2]<t.z-0.6,vs+': fell north, center at z '+body.pos[2].toFixed(2));assert.ok(body.pos[1]<falls[0].point[1]-0.5,vs+': and came down');
    assert.equal(tally(G,'wood'),d.before.wood-d.cut,vs+': wood conserved');
    assert.ok(Math.abs(tally(G,'leaf')-d.before.leaf)<=d.before.leaf*0.01,vs+': leaves conserved within 1%');
    const share=inOnePiece(G,['wood','leaf'],c=>Math.hypot(c[0]-t.x,c[2]-t.z)<3.6&&c[1]>G.heightAt(c[0],c[2])-0.05);
    assert.ok(share>0.85,vs+': in one piece '+share.toFixed(3));
    atRest(G,d.sim,d.B,'tree '+vs);
    costs.push({'voxel size':vs,voxels:body.voxels.length,'frames aloft':cost.n,'ms/frame avg':+(cost.sum/cost.n).toFixed(3),'max':+cost.max.toFixed(2)});
  }
  console.table(costs);
});
test('the same cut gives the same world',()=>{
  const a=felled(0.25),b=felled(0.25);
  assert.deepEqual(a.G.ids,b.G.ids);assert.deepEqual(a.G.flags,b.G.flags);
});
test('a granite ledge cut at its root drops as one slab',()=>{
  for(const vs of [0.25,0.125,0.1]){
    const G=buildValley(vs,7),sim=createSim(G,{seed:7}),B=createBodies(G,{seed:7}),o=LAYOUT.outcrop,before=tally(G,'granite');
    let cut=0;
    for(let z=o.z-1.3;z<=o.z+1.3;z+=0.18)for(let y=1.35;y<=2.2;y+=0.18)cut+=G.carve(-5.3,GROUND+y,z,0.2).counts[MAT.granite]||0;
    const events=tumble(G,sim,B,10),falls=events.filter(e=>e.type==='fall');
    assert.equal(falls.length,1,vs+': one slab');
    const slab=falls[0].body;
    assert.ok(slab.voxels.length*vs**3>0.8,vs+': the shelf, '+(slab.voxels.length*vs**3).toFixed(2)+' m3');
    assert.ok(slab.pos[1]<falls[0].point[1]-0.5,vs+': it dropped');
    assert.equal(tally(G,'granite'),before-cut,vs+': granite conserved');
    atRest(G,sim,B,'ledge '+vs);
  }
});
// a block held up on a thin post, the post then taken away
const posted=(name,vs=VS,{size=1,high=2,floor=null}={})=>{
  const n=Math.round(6/vs),G=world(n,n,n,vs),m=q=>Math.round(q/vs),c=m(3),h=m(size/2);
  if(floor)G.fill(0,1,0,n,m(floor[1]),n,MAT[floor[0]]);
  G.fill(c,1,c,c+1,m(high),c+1,MAT.bedrock);G.fill(c-h,m(high),c-h,c+h,m(high)+Math.max(1,m(0.5)),c+h,MAT[name]);G.recount();
  const sim=createSim(G,{seed:9}),B=createBodies(G,{seed:9}),count=tally(G,name);
  const cut=()=>{for(let y=1;y<m(high);y++)G.set(c,y,c,AIR);G.loosened.push(G.idx(c,m(high)-1,c))};
  return{G,sim,B,cut,count,c};
};
test('a slab cut free all round falls straight and rests square',()=>{
  for(const vs of [0.25,0.125,0.1]){
    const d=posted('stone',vs);d.cut();
    const events=tumble(d.G,d.sim,d.B,8),slab=events.find(e=>e.type==='fall').body;
    assert.ok(rotate(matrixOf(slab.q),[0,1,0])[1]>0.999,vs+': level');
    assert.equal(tally(d.G,'stone'),d.count);
    let settled=0;
    for(let i=0;i<d.G.n;i++)if(d.G.ids[i]===MAT.stone){assert.ok(d.G.xyz(i)[1]<=Math.round(0.5/vs)+1,'on the floor');settled+=!!(d.G.flags[i]&SETTLED)}
    assert.ok(settled>d.count*0.9,'still a slab, with a chip or two where it struck: '+settled+' of '+d.count);
    atRest(d.G,d.sim,d.B,'slab '+vs);
  }
});
test('soil still crumbles, and so does a chip too small to be a piece',()=>{
  const d=posted('dirt');d.cut();
  const events=tumble(d.G,d.sim,d.B,6);
  assert.ok(!events.length,'no body');assert.equal(tally(d.G,'dirt'),d.count);assert.equal(d.sim.pending(),0);
  const G=world(),sim=createSim(G,{seed:2}),B=createBodies(G,{seed:2});put(G,8,10,8,9,11,11,'stone');G.loosened.push(G.idx(8,10,8));
  assert.ok(!tumble(G,sim,B,4).length);assert.equal(tally(G,'stone'),3);assert.equal(top(G,8,8),1);
});
test('glass and ice shatter into loose pieces',()=>{
  for(const name of ['glass','ice']){
    const d=posted(name,VS,{high:3.5});d.cut();
    const events=tumble(d.G,d.sim,d.B,name==='ice'?3:8);
    assert.ok(events.some(e=>e.type==='shatter'),name+' shattered');assert.ok(!events.some(e=>e.type==='rest'));
    const left=tally(d.G,name);
    if(name==='glass')assert.equal(left,d.count);else assert.ok(left>d.count*0.8,'ice '+left+' of '+d.count);
    for(let i=0;i<d.G.n;i++)if(d.G.ids[i]===MAT[name])assert.ok((d.G.flags[i]&LOOSE)&&!(d.G.flags[i]&SETTLED));
  }
});
test('a piece landing in water pushes the water aside, not out of the world',()=>{
  const d=posted('stone',VS,{floor:['water',1]});
  const water=tally(d.G,'water');d.cut();tumble(d.G,d.sim,d.B,12);
  assert.equal(tally(d.G,'stone'),d.count);assert.equal(tally(d.G,'water'),water,'water conserved');assert.equal(d.B.list.length,0);
});
test('a resting piece falls again when it is dug from under, and not before',()=>{
  const d=posted('wood',VS,{size:1.5});d.cut();tumble(d.G,d.sim,d.B,8);
  assert.equal(d.G.settle(),0);
  d.G.fill(0,1,0,d.G.sx,1,d.G.sz,AIR);
  // lift it onto a new stump and take the stump away
  const cells=[];for(let i=0;i<d.G.n;i++)if(d.G.ids[i]===MAT.wood)cells.push(d.G.xyz(i));
  for(const [x,y,z] of cells)d.G.set(x,y,z,AIR);
  for(const [x,y,z] of cells)d.G.set(x,y+6,z,MAT.wood,SETTLED);
  d.G.fill(d.c,1,d.c,d.c+1,7,d.c+1,MAT.stone);d.G.recount();d.G.loosened.length=0;
  d.G.loosened.push(d.G.idx(d.c,6,d.c));assert.equal(d.G.settle(),0,'held by the one block under it');
  for(let y=1;y<7;y++)d.G.set(d.c,y,d.c,AIR);
  d.G.loosened.push(d.G.idx(d.c,6,d.c));
  const events=tumble(d.G,d.sim,d.B,8);
  assert.ok(events.some(e=>e.type==='fall'&&e.body.voxels.length===cells.length),'fell again, whole');
  assert.equal(tally(d.G,'wood'),cells.length);atRest(d.G,d.sim,d.B,'again');
});
test('too many or too big: the rest crumble as before',()=>{
  const d=posted('stone'),B=createBodies(d.G,{seed:1,maxVoxels:10});d.cut();
  assert.ok(!tumble(d.G,d.sim,B,6).length);assert.equal(tally(d.G,'stone'),d.count);assert.equal(d.sim.pending(),0);
});
test('a thrown thing flies as a body and lands; a falling piece pushes a person out, gently',()=>{
  const G=world(),B=createBodies(G,{seed:3}),blocks=[...starter('blade','steel').keys()].map(k=>({x:k%10,y:k/100|0,z:(k/10|0)%10,id:MAT.steel}));
  let landed=null;
  B.spawn(blocks,{size:BLOCK.size,pos:[2,2,6],v:[0,2,-6],w:[-7,0,0],onRest:b=>{landed=b}});
  for(let t=0;t<12&&!landed;t+=1/60)B.step(1/60);
  assert.ok(landed&&landed.pos[2]<5&&landed.pos[1]<0.6&&landed.pos[1]>0.2,'landed on the floor '+landed?.pos);
  assert.equal(B.list.length,0);assert.equal(tally(G,'steel'),0,'the caller decides what it becomes');
  const d=posted('stone',VS,{high:3});d.cut();d.sim.update(1/30);
  assert.equal(d.B.list.length,1);
  const [x,,z]=d.B.list[0].pos,push=d.B.pushOut(x+0.45,d.B.list[0].pos[1]-1,z);
  assert.ok(push[0]>0&&Math.hypot(...push)<=0.0601,'away from it '+push);
  assert.deepEqual(d.B.pushOut(x+3,1,z),[0,0]);
});

/* ---------- hardness, tools and molds ---------- */
const obj=(cells,solid)=>makeObject(cells,solid).object;
const axe=(head,handle='wood')=>stats(starter('axe',head,handle));
const tool=(shape,head='stone')=>stats(starter(shape,head,'wood'));
const thickAxe=head=>{const c=starter('axe',head,'wood');for(let y=0;y<=4;y++)for(const [x,z] of [[3,4],[4,3],[3,3]])c.set(key(x,y,z),'wood');return c};
// swings on one spot until it gives (0: never)
const swings=(st,name,o)=>{const b=bite(st,MAT[name],o);return b.per?Math.ceil(b.need/b.per-1e-6):0};

test('every material has a hardness on the scale, and metals rank as they should',()=>{
  for(let id=1;id<MATERIALS.length;id++){const h=mohs(id),s=strength(id);assert.ok(h>0&&h<=10&&s>=0,MATERIALS[id].name+' '+h+' '+s)}
  const rank=f=>['tin','copper','bronze','iron','steel'].map(n=>f(MAT[n]));
  for(const list of [rank(mohs),rank(strength)])for(let i=1;i<list.length;i++)assert.ok(list[i]>list[i-1],list.join());
  assert.ok(mohs(MAT.talc)<mohs(MAT.limestone)&&mohs(MAT.limestone)<mohs(MAT.granite)&&mohs(MAT.granite)<mohs(MAT.siliconCarbide));
  assert.equal(MATERIALS[MAT.granite].hardness,3,'swings are a different number, and unchanged');
});

test('bare hands take soft stuff and loose pieces, never rock, ore, metal or glass',()=>{
  for(const n of ['dirt','sand','mud','clay','gravel','grass','leaf','wetSand','ash'])assert.ok(swings(null,n)>0&&swings(null,n)<=2,n);
  for(const n of ['stone','granite','limestone','hematite','iron','tin','sodium','glass','salt','obsidian','terracotta','wood'])assert.equal(swings(null,n),0,n);
  assert.equal(swings(null,'wood',{thin:true}),3,'a branch');
  assert.ok(swings(null,'stone',{loose:true})&&swings(null,'iron',{loose:true}),'what is lying loose can be picked up');
});

test('hands get nowhere with any trunk, and can always break off a branch, on any seed at any size',()=>{
  for(const vs of [0.25,0.125,0.1])for(const seed of [7,1,2,5,11,99]){
    const G=buildValley(vs,seed),can=breaker(G,null,100);
    let trunk=0,given=0,branch=0;
    for(let y=0;y<G.sy;y++)for(let z=0;z<G.sz;z++)for(let x=0;x<G.sx;x++){
      if(G.get(x,y,z)!==MAT.wood)continue;
      const p=G.center(x,y,z),g=G.heightAt(p[0],p[2]);
      if(LAYOUT.trees.some(t=>Math.hypot(p[0]-t.x,p[2]-t.z)<0.35&&p[1]>g&&p[1]<g+1.2)){trunk++;if(can(x,y,z))given++}
      else if(STICKS.some(s=>Math.hypot(p[0]-s[0],p[2]-s[1])<1.3&&p[1]<g+0.6)&&can(x,y,z))branch++;
    }
    assert.ok(trunk>40,vs+' '+seed+' trunks '+trunk);assert.equal(given,0,vs+' '+seed+': trunk voxels hands could take');assert.ok(branch>5,vs+' '+seed+' branches '+branch);
  }
});

test('an axe chops, a pick cracks, a shovel digs; the wrong one works badly',()=>{
  const A=tool('axe'),P=tool('pick'),S=tool('shovel'),C=tool('club');
  assert.ok(A.chop>0.8&&A.chop>2*P.chop&&A.chop>A.crack&&A.chop>A.dig,'axe '+A.chop);
  assert.ok(P.crack>0.7&&P.crack>2*A.crack&&P.crack>P.chop,'pick '+P.crack);
  assert.ok(S.dig>0.8&&S.dig>2*P.dig&&S.dig>2*A.dig&&S.dig>S.crack,'shovel '+S.dig);
  assert.ok(C.chop<0.2&&C.dig<0.3);
  assert.deepEqual([A.word,P.word,S.word],['axe','pick','shovel']);
  assert.ok(swings(A,'wood')<swings(P,'wood')&&swings(P,'wood')<=swings(C,'wood'),'on a trunk');
  assert.ok(swings(P,'granite')<swings(A,'granite')&&swings(A,'granite')<=swings(S,'granite'),'on rock');
  assert.equal(swings(S,'dirt'),1);
  assert.ok(reachOf(S,MAT.dirt)>reachOf(A,MAT.dirt)+0.05&&reachOf(S,MAT.dirt)<=0.4,'a shovel moves more');
  assert.equal(swings(stats(starter('club','wood')),'wood'),0,'a wooden club only knocks on a trunk');
  assert.equal(swings(tool('pick','tin'),'granite'),0,'tin is too soft for granite');
  assert.ok(swings(tool('pick','stone'),'hematite')&&swings(tool('pick','iron'),'granite')&&swings(tool('pick','stone'),'granite'),'stone and iron picks get rock and ore');
  // a shape drawn by hand works the same as a starter: nothing looks up a name
  const own=new Map([0,1,2,3,4,5,6].map(y=>[key(1,y,1),'wood']));
  for(const y of [4,5,6])for(const x of [2,3])own.set(key(x,y,1),'iron');
  assert.ok(stats(own).chop>=0.8,'a homemade hatchet');
});

test('metal is the upgrade: tin, copper, stone, bronze, iron, steel',()=>{
  const by=['tin','copper','stone','bronze','iron','steel'].map(h=>{const b=bite(axe(h),MAT.wood);return b.per});
  for(let i=1;i<by.length;i++)assert.ok(by[i]>by[i-1],by.map(v=>v.toFixed(2)).join());
  for(const t of ['pick','axe'])for(const m of ['granite','hematite','wood'])
    assert.ok(swings(tool(t,'iron'),m)<=swings(tool(t,'stone'),m),t+' '+m+': iron is never worse than stone');
});

test('a thicker handle and a tougher head last longer; harder targets wear faster',()=>{
  const life=(st,name)=>Math.ceil(st.hits/wearOf(st,MAT[name]));
  const thin=h=>axe(h),thick=h=>stats(thickAxe(h));
  assert.ok(thick('stone').hits>=3*thin('stone').hits,thin('stone').hits+' '+thick('stone').hits);
  for(const make of [thin,thick]){
    const l=['tin','bronze','iron','steel'].map(h=>life(make(h),'wood'));
    for(let i=1;i<l.length;i++)assert.ok(l[i]>=l[i-1],l.join());
    assert.ok(life(make('iron'),'wood')>life(make('tin'),'wood'),l.join());
  }
  assert.ok(wearOf(thin('iron'),MAT.granite)>wearOf(thin('iron'),MAT.wood)&&wearOf(thin('iron'),MAT.wood)>wearOf(thin('iron'),MAT.dirt));
  assert.ok(life(thin('stone'),'wood')>=15,'the first axe fells a tree: '+life(thin('stone'),'wood'));
});

test('a worn-out tool snaps at its slim part: a stump and a usable head, nothing lost',()=>{
  for(const shape of ['axe','pick','shovel','club']){
    const c=starter(shape,'stone','wood'),p=snap(c);
    assert.ok(p,shape);assert.equal(p.stump.size+p.head.size,c.size,shape);
    assert.ok(connected(p.stump)&&connected(p.head),shape);
    assert.ok([...p.stump.values()].every(m=>m==='wood')&&[...p.head.values()].includes('stone'),shape+': the handle stays, the head comes off');
    assert.ok(stats(p.head).hits>0&&stats(p.stump).hits>0,shape);
  }
  assert.equal(snap(new Map([[key(0,0,0),'wood']])),null);
});

test('no dead ends: bare hands get wood and stone for an axe and a pick, on any seed at any size',()=>{
  for(const vs of [0.25,0.125,0.1])for(const seed of [7,1,2,5,11,99]){
    const G=buildValley(vs,seed),pack=createPack(),label=vs+' '+seed;
    const gather=(x,z,r,id)=>{
      for(let y=0;y<G.sy;y++)for(let cz=0;cz<G.sz;cz++)for(let cx=0;cx<G.sx;cx++){
        if(G.get(cx,y,cz)!==MAT[id])continue;
        const p=G.center(cx,y,cz);
        if(Math.hypot(p[0]-x,p[2]-z)>r||p[1]>G.heightAt(p[0],p[2])+0.7)continue;
        pack.gather(G.carve(...p,0.22,breaker(G,null,3),[cx,y,cz]).counts,vs);
      }
    };
    for(const [x,z] of STICKS)gather(x,z,1.3,'wood');
    for(const [x,z] of COBBLES)gather(x,z,0.5,'stone');
    assert.ok(pack.have('wood')>=4,label+' wood '+pack.have('wood').toFixed(2));
    assert.ok(pack.have('stone')>=3,label+' stone '+pack.have('stone').toFixed(2));
    // the workbench still teaches its two things, and the bench then makes both tools
    assert.ok(pack.craft(RECIPES[0])&&pack.craft(RECIPES[1]),label+': club and firewood');
    const H=createShaper();
    for(const shape of ['axe','pick']){
      assert.ok(H.fill(pack,shape,'stone'),label+' '+shape);
      const made=H.make(pack);
      assert.ok([...made.object.cells.values()].includes('wood')&&[...made.object.cells.values()].includes('stone'));
      const st=made.stats;
      if(shape==='axe')assert.ok(swings(st,'wood')>0&&swings(st,'wood')<=4,label+': the axe takes a trunk');
      else assert.ok(swings(st,'granite')>0&&swings(st,'hematite')>0,label+': the pick takes rock and ore');
    }
    assert.ok([...G.ids].includes(MAT.clay),label+': clay to be had');
  }
});

test('the first stone axe fells a tree, through the same rules as play',()=>{
  for(const vs of [0.25,0.125,0.1]){
    const G=buildValley(vs,7),sim=createSim(G,{seed:7}),B=createBodies(G,{seed:7}),t=LAYOUT.trees[0],st=axe('stone');
    const y=G.heightAt(t.x,t.z)+0.55;
    let used=0,fell=false,n=0;
    // work round the trunk, biting at what the eye would meet
    for(let k=0;k<200&&!fell;k++){
      const a=(k/3|0)*1.3,hit=raycast(G,[t.x+Math.cos(a)*1.2,y,t.z+Math.sin(a)*1.2],[-Math.cos(a),0,-Math.sin(a)],1.4);
      if(!hit){continue}
      n++;used+=wearOf(st,hit.id);
      const got=G.carve(...hit.point.map((v,i)=>v-hit.normal[i]*0.08),reachOf(st,hit.id),breaker(G,st,n),[hit.x,hit.y,hit.z]);
      if(G.get(hit.x,hit.y,hit.z)!==hit.id)n=0;
      if(got.total){G.settle();fell=B.list.length>0}
    }
    assert.ok(fell,vs+': it came down');
    assert.ok(used<st.hits,vs+': with the axe still whole, '+used.toFixed(1)+' of '+st.hits);
  }
});

/* ---------- molds ---------- */
const clayPack=(n=20)=>{const P=createPack();P.add('clay',n);P.add('iron',8);P.add('wood',4);return P};
test('the MOLD pad wraps a shape in clay: a cavity of that shape, the pattern back, the clay paid',()=>{
  for(const shape of STARTERS){
    const P=clayPack(),H=createShaper();
    assert.ok(H.fill(P,shape,'iron'),shape);
    const pattern=H.cells.size,r=H.mold(P);
    assert.ok(r.object,shape+' '+r.why);
    const {cells,mold}=r.object,hollow=new Set(cavity(cells));
    assert.equal(mold.cavity.length,pattern,shape);assert.equal(new Set(mold.out).size,pattern);
    assert.ok(mold.cavity.every(k=>hollow.has(k)),shape+': it would hold a melt');
    assert.ok(connected(cells)&&!mold.fired,shape);
    near(P.have('iron'),8,shape+': iron back');near(P.have('wood'),4,shape+': wood back');near(P.have('clay'),20-cells.size/16,shape+': clay paid');
    assert.equal(P.holding,r.object);assert.equal(H.cells.size,0);
  }
  const P=clayPack(0.1),H=createShaper();H.fill(P,'axe','iron');
  assert.equal(H.mold(P).why,'clay');assert.ok(H.cells.size>0,'the pattern stays on the bench');
});

test('a hollow clay piece built by hand is a mold too; other soft stuff still slumps',()=>{
  const P=clayPack(),H=createShaper();
  assert.ok(H.fill(P,'bowl','clay'));
  const made=H.make(P).object;
  assert.ok(made.mold&&!made.mold.fired&&made.mold.cavity.length===18);
  assert.ok(isMoldShape(starter('bowl','clay'))&&!isMoldShape(starter('bowl','mud'))&&!isMoldShape(starter('club','clay')));
});

test('a mold is fired by heat held long enough, and only then takes a melt',()=>{
  const m=obj(starter('bowl','clay'));m.mold=newMold(m.cells);
  assert.equal(takes(m.mold,MAT.moltenIron),'crack','unfired, the melt cracks it');
  assert.ok(!bake(m,200,100),'warm is not fired');
  assert.ok(!bake(m,900,FIRE_TIME/2)&&bake(m,900,FIRE_TIME/2+0.1),'a wood fire does it');
  assert.ok(m.mold.fired&&[...m.cells.values()].every(v=>v==='terracotta'));
  assert.equal(takes(m.mold,MAT.moltenIron),'pour');assert.equal(takes(m.mold,MAT.moltenGlass),'pour');
  assert.equal(takes(m.mold,MAT.water),null);assert.equal(takes(m.mold,MAT.lava),null);assert.equal(takes(m.mold,MAT.iron),null);
  assert.equal(takes(m.mold,MAT.moltenTitanium),'pour');
  assert.ok(MOLD_MELTS>=MATERIALS[MAT.iron].up.at&&!MATERIALS[MAT.terracotta].up,'the forge does not melt a fired mold');
  assert.equal(castsInto(MAT.moltenGlass),'glass');assert.equal(castsInto(MAT.moltenIron),'iron');
});

test('a casting is one piece in the shape of the hollow; part filled gives part of it; material is conserved',()=>{
  const P=clayPack(),H=createShaper();H.fill(P,'axe','iron','iron');
  const pattern=new Map(H.cells),m=H.mold(P).object.mold;
  for(const part of [1,0.6]){
    const amount=room(m)*part+0.01;
    m.fill=pour('moltenIron','iron',amount);
    const k=knockOut(m);
    near(k.cells.size/16+k.left,amount,'conserved');
    assert.ok(connected(k.cells),'one piece');assert.ok([...k.cells.keys()].every(q=>pattern.has(q)),'the pattern\'s own shape, standing as built');
    if(part===1)assert.equal(k.cells.size,pattern.size);else assert.ok(k.cells.size<pattern.size&&k.cells.size>0,'partial '+k.cells.size);
  }
  // reuse: it has a few castings in it, fewer with hotter metal
  assert.ok(strain('iron')>strain('tin')&&strain('glass')>=strain('tin'));
  assert.ok(Math.floor(m.uses/strain('tin'))>=5&&m.uses/strain('iron')<m.uses/strain('tin'));
});

test('a casting is twice as tough as the same blocks stacked, and takes a handle back on the bench',()=>{
  const P=clayPack(),H=createShaper();
  H.fill(P,'blade','iron','iron');
  const stacked=H.stats().hits,m=H.mold(P).object.mold;
  m.fill=pour('moltenIron','iron',room(m));
  const k=knockOut(m),cast=obj(k.cells,k.solid);
  assert.ok(cast.hits>=1.8*stacked,cast.hits+' cast, '+stacked+' stacked');
  // a cast axe head, set back on the bench with a wooden handle under it
  H.fill(P,'axe','iron');
  for(const [key_,name] of [...H.cells])if(name==='wood')H.remove(P,key_);
  const hm=H.mold(P).object.mold;hm.fill=pour('moltenIron','iron',room(hm));
  const h=knockOut(hm),head=P.addObject(obj(h.cells,h.solid));
  assert.ok(H.place(P,head),'placed');assert.ok(!P.objects.includes(head)&&H.solid.size===H.cells.size);
  const at=[...H.cells.keys()].map(cellAt),low=Math.min(...at.map(c=>c[1])),side=Math.min(...at.map(c=>c[0]))-1;
  assert.ok(low>0,'room for a handle under it');
  // the haft runs up alongside the head, as the starter's does
  for(let y=0;y<=low+2;y++)assert.ok(H.put(P,key(side,y,at[0][2]),'wood'),'haft '+y);
  assert.ok(H.turn('left')&&H.solid.size===h.cells.size,'turning keeps the casting whole');
  const made=H.make(P);
  assert.ok(made.object.solid.size===h.cells.size&&made.stats.chop>0.5&&swings(made.stats,'wood')>0,'a cast iron axe: '+made.stats.chop);
});

test('bronze is at least as good as stone, in time to cut and in how much one tool gets through',()=>{
  const order=['tin','copper','stone','bronze','iron','steel'];
  for(const shape of ['axe','pick','shovel'])for(const cast of [false,true]){
    const mk=h=>{const c=starter(shape,h,'wood');return stats(c,cast?new Set([...c].filter(([,m])=>m===h).map(([k])=>k)):null)};
    const job=shape==='axe'?'wood':shape==='pick'?'granite':'dirt';
    // seconds a voxel (never if it only knocks), and voxels in the tool's life
    const time=h=>{const st=mk(h),n=swings(st,job);return n?n*st.swing:Infinity},life=h=>{const st=mk(h),n=swings(st,job);return n?st.hits/wearOf(st,MAT[job])/n:0};
    for(let i=1;i<order.length;i++){
      const [a,b]=[order[i-1],order[i]];
      assert.ok(time(b)<=time(a)+1e-9,shape+' '+b+' is no slower than '+a+' '+time(b)+' '+time(a));
      // (on a shovel digging dirt one swing does it, so there only the life tells them apart)
      assert.ok(Math.floor(life(b))>=Math.floor(life(a)),shape+' '+b+' lasts as long as '+a+': '+life(b)+' '+life(a));
    }
  }
});

test('the bench can give a starter\'s head alone, for a mold of just the head',()=>{
  for(const shape of ['axe','pick','shovel']){
    const P=clayPack(),H=createShaper();
    assert.ok(H.fill(P,shape,'iron'));const whole=H.cells.size;
    H.handle=false;assert.ok(H.fill(P,shape,'iron'));
    assert.ok(H.cells.size<whole&&[...H.cells.values()].every(m=>m==='iron'),shape);
    assert.ok(connected(H.cells)&&Math.min(...[...H.cells.keys()].map(k=>cellAt(k)[1]))===0,shape);
    near(P.have('wood'),4,shape+': the handle came back');
    const m=H.mold(P).object.mold;m.fill=pour('moltenIron','iron',room(m));
    const k=knockOut(m),head=obj(k.cells,k.solid);
    assert.equal(itemName(head),'Iron '+shape+' head');
  }
  const P=clayPack(),H=createShaper();H.handle=false;
  assert.ok(H.fill(P,'bowl','clay')&&isMoldShape(H.cells),'a bowl is all one piece either way');
});

test('molds, heads and snapped handles are called what they are',()=>{
  const P=clayPack(),H=createShaper();H.fill(P,'axe','iron');
  const mold=H.mold(P).object;
  assert.equal(itemName(mold),'Clay mold');bake(mold,900,FIRE_TIME);assert.equal(itemName(mold),'Fired mold');
  H.handle=false;
  for(const shape of ['axe','pick','shovel']){
    H.clear(P);H.fill(P,shape,'iron');H.turn('left');H.turn('up');
    assert.equal(itemName(obj(H.cells)),'Iron '+shape+' head',shape+' turned');
  }
  const stump=obj(snap(starter('axe','stone','wood')).stump);stump.broken=true;
  assert.equal(itemName(stump),'Broken handle');
  assert.equal(itemName(obj(starter('club','wood'))),'Wood club');
});

test('glass casts too; water sets a casting fast and cracks glass, not metal',()=>{
  const P=clayPack(),H=createShaper();H.handle=false;H.fill(P,'axe','iron');
  const o=H.mold(P).object;bake(o,900,FIRE_TIME);
  assert.equal(takes(o.mold,MAT.moltenGlass),'pour');
  o.mold.fill=pour('moltenGlass','glass',room(o.mold));
  const k=knockOut(o.mold);
  assert.ok([...k.cells.values()].every(m=>m==='glass'));near(k.cells.size/16+k.left,room(o.mold),'conserved');
  assert.ok(quenchCracks('glass')&&!quenchCracks('iron')&&!quenchCracks('tin')&&!quenchCracks('bronze'));
  assert.ok(QUENCH_TIME<SET_TIME);
});

test('an unfired mold cracks with a melt, and a mold wears out',()=>{
  const P=clayPack(),H=createShaper();H.handle=false;H.fill(P,'axe','iron');
  const o=H.mold(P).object;
  for(const id of [MAT.moltenTin,MAT.moltenIron,MAT.moltenGlass])assert.equal(takes(o.mold,id),'crack');
  bake(o,900,FIRE_TIME);
  let casts=0;
  while(o.mold.uses>0){o.mold.uses-=strain('iron');casts++}
  assert.ok(casts>=3&&casts<=8,'iron castings in one mold: '+casts);
});

test('a dig gives twice the clay, never from clay a player put down; the bank holds ten axe molds',()=>{
  for(const vs of [0.25,0.125,0.1]){
    const G=buildValley(vs,7);let n=0;for(const v of G.ids)if(v===MAT.clay)n++;
    const P=clayPack(0),H=createShaper();P.add('iron',20);H.fill(P,'axe','iron');P.add('clay',20);
    const each=H.mold(P).object.cells.size/16;
    assert.ok(n*vs**3/HANDFUL*MATERIALS[MAT.clay].gives>=10*each,vs+': '+(n*vs**3/HANDFUL*2/each).toFixed(1)+' molds');
  }
  const got={},G=world();put(G,10,1,10,12,2,12,'clay');put(G,20,1,20,22,2,22,'clay',THROWN);
  const ops=createOps(G,{handful:HANDFUL,rng:mulberry32(1),bodies:{},give:(who,name,h)=>got[who]=(got[who]||0)+h});
  ops.carve('dug',G.center(10,1,10),0.6,Infinity);ops.carve('set',G.center(20,1,20),0.6,Infinity);
  near(got.dug,2*4*VS**3/HANDFUL,'twice');near(got.set,4*VS**3/HANDFUL,'once');
});

/* ---------- water: what lets it through, drying, day and night ---------- */
const bowl=name=>({cells:starter('bowl',name),fill:{name:'water',amount:cavity(starter('bowl',name)).length*BLOCK.handfuls},seep:null,soak:0});
const PER=VS*VS*VS/HANDFUL;
// seconds until a full bowl of `name` is empty (or slumps), and the voxels of water that came out of it
const drainTime=(name,sun=0,per=0.125**3/HANDFUL)=>{
  const o=bowl(name),inside=cavity(o.cells),full=o.fill.amount;
  let t=0,voxels=0;
  for(;t<3600&&o.fill;t+=0.1){
    const r=weep(o,0.1,{inside,per,sun});voxels+=r.voxels;
    if(r.slump)return{t,voxels,slump:true,left:o.fill.amount,full,pool:o.seep.h};
  }
  return{t:o.fill?Infinity:t,voxels,left:o.fill?o.fill.amount:0,full,pool:o.seep?.h||0};
};
const leakTimes={};
test('porosity follows from what a thing is: metal and glass none, stone almost none, wood and fired clay slow, clay, soil and leaf fast',()=>{
  const p=n=>porosity(MAT[n]);
  for(const n of ['iron','copper','bronze','steel','tin','glass','porcelain','obsidian','ice','bedrock','firebrick','water'])assert.equal(p(n),0,n);
  for(const n of ['stone','granite','limestone'])assert.ok(p(n)>0&&p(n)<SEEP_MIN,n+' '+p(n));
  for(const n of ['wood','terracotta'])assert.ok(p(n)>=SEEP_MIN&&p(n)<0.06,n);
  assert.ok(p('clay')>4*p('terracotta'));
  for(const n of ['sand','dirt','grass','leaf','gravel'])assert.ok(p(n)>0.5,n);
});
test('glass and iron keep their water; wood and fired clay lose it slowly, unfired clay fast, and none of it is lost on the way down',()=>{
  const per=0.125**3/HANDFUL;
  for(const n of ['glass','iron','terracotta','wood','clay','leaf','stone']){
    const r=drainTime(n);leakTimes[n]=r.slump?'slumps at '+r.t.toFixed(0)+' s ('+(100*r.left/r.full).toFixed(0)+'% left)':r.t===Infinity?'never':r.t.toFixed(0)+' s';
    near(r.voxels*per+r.pool+r.left,r.full,n+' conserved');
  }
  assert.equal(drainTime('glass').voxels+drainTime('iron').voxels,0);
  for(const n of ['wood','terracotta']){const t=drainTime(n).t;assert.ok(t>120&&t<480,n+' '+t)}
  const clay=drainTime('clay');assert.ok(clay.slump&&clay.t<=SOFTEN+1&&clay.left<clay.full*0.6,'unfired clay: '+clay.t+' '+clay.left);
  assert.ok(drainTime('leaf').t<20);assert.ok(drainTime('stone').t>1200);
  // a cup in the noon sun loses very little
  const cup=drainTime('glass',1);assert.ok(cup.t>600,'a glass of water at noon lasts '+cup.t);
});

// a valley floor to pour things on, under an open sky, with the sun up
const yard=()=>{const G=world();G.fill(0,1,0,32,3,32,MAT.stone);G.recount();return G};
const seconds=(sim,s)=>{for(let i=0;i<s*10;i++)sim.update(0.1);sim.events.length=0};
// a shallow tray of water in the yard: stone rim, `deep` voxels of `name`
const tray=(G,x0,name,deep=2)=>{
  put(G,x0,3,10,x0+6,3+deep,16,'stone');put(G,x0+1,3,11,x0+5,3+deep,15,name);
};
test('a puddle dries by day and not at night, nor under a roof',()=>{
  const G=yard(),sim=createSim(G,{seed:11});
  tray(G,2,'water');tray(G,20,'water');put(G,19,9,9,27,10,17,'stone',0);
  const n=()=>tally(G,'water');
  seconds(sim,3);assert.equal(n(),64);
  sim.sun=0;seconds(sim,300);assert.equal(n(),64,'night');
  sim.sun=1;seconds(sim,400);
  assert.equal(n(),32,'the open one is gone, the roofed one is not');
  assert.equal(sim.pending(),0,'and the world is asleep');assert.equal(sim.damp.size<=32,true);
});
let dryTimes=null;
test('noon dries faster than morning, and a fire close by faster still',()=>{
  // (each is the average of a few trays: one voxel at a time is luck)
  const time=(sun,fire)=>[12,21,30,39,48].reduce((sum,seed)=>{
    const G=yard(),sim=createSim(G,{seed});tray(G,2,'water');
    if(fire)put(G,8,3,11,9,4,15,'forgeBed');
    sim.sun=sun;let t=0;while(tally(G,'water')&&t<3000){seconds(sim,5);t+=5}
    return sum+t/5;
  },0);
  const noon=time(1,false),morning=time(sunStrength(0),false),hot=time(1,true);
  dryTimes={noon,morning,hot};
  assert.ok(noon<morning&&hot<noon,JSON.stringify(dryTimes));assert.ok(noon<300&&noon>30,'noon '+noon);
});
test('brine leaves its salt; mud dries to dirt and wet sand to sand; a pond keeps its water',()=>{
  const G=yard(),sim=createSim(G,{seed:13});sim.sun=1;
  tray(G,2,'brine',1);put(G,12,3,10,16,4,14,'mud');put(G,20,3,10,24,4,14,'wetSand');
  // a shelf of water one voxel deep, running into a deeper well
  put(G,2,3,22,3,6,30,'stone');put(G,12,3,22,13,6,30,'stone');put(G,3,3,22,12,6,23,'stone');put(G,3,3,29,12,6,30,'stone');
  put(G,3,3,23,6,5,29,'stone');put(G,3,5,23,6,6,29,'water');put(G,6,3,23,12,6,29,'water');
  const deep=tally(G,'water');
  seconds(sim,900);
  assert.equal(tally(G,'brine'),0);assert.equal(tally(G,'salt'),16,'all its salt');
  assert.equal(tally(G,'mud'),0);assert.equal(tally(G,'dirt'),16);
  assert.equal(tally(G,'wetSand'),0);assert.equal(tally(G,'sand'),16);
  assert.equal(tally(G,'water'),deep,'the sheet is fed by its deep end');
});
test('standing water passes slowly through porous solids and not through tight ones, without keeping the world awake',()=>{
  const through=floor=>{
    const G=world(),sim=createSim(G,{seed:14});
    // a box open at the top, its floor held up over an air space
    put(G,8,1,8,14,5,14,'stone');put(G,9,1,9,13,4,13,'air');put(G,9,4,9,13,5,13,floor);put(G,8,5,8,14,7,14,'stone');put(G,9,5,9,13,7,13,'air');
    put(G,9,5,9,13,6,13,'water');
    seconds(sim,5);const early=tally(G,'water');
    seconds(sim,240);
    let below=0;for(let y=1;y<4;y++)for(let z=9;z<13;z++)for(let x=9;x<13;x++)if(G.get(x,y,z)===MAT.water)below++;
    assert.equal(tally(G,'water'),early,floor+': none lost');assert.equal(sim.pending(),0,floor+': settled');
    return below;
  };
  assert.equal(through('wood'),16,'through wood');assert.equal(through('terracotta'),16,'through fired clay');
  assert.equal(through('stone'),0,'not through stone');assert.equal(through('iron'),0);assert.equal(through('glass'),0);
});
test('the valley\'s pond keeps its level through three days, and the world sleeps',()=>{
  for(const vs of [0.25,0.125,0.1]){
    const G=buildValley(vs,7),sim=createSim(G,{seed:7}),water=tally(G,'water'),before=G.ids.slice();
    // wake the whole pond, so the sun gets its look at it
    for(let i=0;i<G.n;i++)if(G.ids[i]===MAT.water)G.push(i);
    seconds(sim,3);
    assert.ok(sim.damp.size>0);
    for(let t=0;t<3*DAY;t+=2){sim.sun=sunStrength(t);sim.update(1);sim.update(1)}
    assert.equal(tally(G,'water'),water,vs+': the pond');
    assert.ok(G.ids.every((v,i)=>v===before[i]),vs+': nothing drained or dried');
    assert.equal(sim.pending(),0,vs+': settled');
  }
});
test('the clock starts in the morning, has one night a day, and the sky keeps to its limits',()=>{
  assert.equal(hourAt(0),8);assert.equal(hourAt(DAY),8);assert.ok(sunStrength(0)>0.3);
  near(hourAt(clockAt(19)),19,'clockAt');
  let dark=0;for(let t=0;t<DAY;t++)if(sunStrength(t)===0)dark++;
  assert.ok(dark>DAY*0.3&&dark<DAY*0.5,'night lasts '+dark+' s of '+DAY);
  for(let h=0;h<24;h+=0.25){
    const q=skyAt(h);
    assert.ok(q.lightInt>=0&&q.hemiInt>=0.9&&q.stars>=0&&q.stars<=1&&Math.abs(Math.hypot(...q.lightDir)-1)<1e-6,'hour '+h);
    assert.ok(q.sun||q.moon,'something in the sky at '+h);
  }
  assert.ok(skyAt(0).stars===1&&skyAt(12).stars===0);
});
console.log('leak times, a full bowl (1.1 handfuls) at 0.125 m:',leakTimes,'\ndrying a 4x4x2 tray (s):',dryTimes);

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
