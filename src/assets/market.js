// The desert market's models: the robed market folk, a market stall, the loot boxes and Teb's brass lamp.
// Each is built with the batcher (src/lib/batch.js), so a person is four merged meshes and a stall is one, which keeps a busy street cheap.
// Units are meters, feet at y=0, facing +z. The market scene (src/bazaar.js) only places and drives them.
import * as THREE from 'three';
import {batch} from '../lib/batch.js';
import {painted} from '../lib/materials.js';
import {adaptPose,bob,sway} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';

export const ROBES=[0xe9dcc2,0xc9a46a,0x7a4a2c,0x3d5a80,0xb5442e,0xd8c9a8,0x5f7d4e,0x8a5a8c,0xefe6d2,0x2f3a4a];
export const WRAPS=[0xf3ecdc,0xd6452b,0x2a6fa8,0xe2b23c,0x1e1e22,0x7b3f8c,0xf5f1e6];
export const SKINS=[0x8d5a3b,0xa86f48,0xc68b5e,0x6b4029,0xd9a273,0x5a3521];

// A market person in a long robe and a head wrap. o: seed (picks the colors), robe, wrap, skin, sash, beard, apron, scale.
// pose(t,{speed,talk,attack,armUp}): speed 0..1 walks (bob, sway and arm swing), talk nods the head, attack 0..1 swings the right arm,
// armUp 0..1 raises the left arm (a seller calling out).
export function marketPersonModel(o={}){
  const r=mulberry32((o.seed|0)+7);
  const robe=o.robe??ROBES[Math.floor(r()*ROBES.length)],wrap=o.wrap??WRAPS[Math.floor(r()*WRAPS.length)],skin=o.skin??SKINS[Math.floor(r()*SKINS.length)];
  const sash=o.sash??WRAPS[Math.floor(r()*WRAPS.length)],trim=new THREE.Color(robe).multiplyScalar(0.72).getHex();
  const tall=0.94+r()*0.12,wide=0.92+r()*0.18,M=painted({roughness:0.88});
  const root=new THREE.Group();
  const body=batch(M);
  body.cone(robe,0,0.62*tall,0,0.34*wide,1.24*tall,0.34*wide);            // the robe, wide at the hem
  body.ellipsoid(robe,0,1.22*tall,0,0.21*wide,0.26*tall,0.15*wide);       // chest and shoulders
  body.box(trim,0,0.08,0,0.66*wide,0.04,0.66*wide,Math.PI/4);           // hem band
  body.box(sash,0,0.98*tall,0,0.4*wide,0.08,0.3*wide);                    // sash
  if(o.apron)body.box(o.apron,0,0.72*tall,0.17*wide,0.34*wide,0.62*tall,0.03);
  for(const x of[-0.07,0.07])body.box(0x2c2018,x,0.03,0.06,0.09,0.06,0.2);  // sandal toes under the hem
  const bodyMesh=body.mesh();bodyMesh.castShadow=false;root.add(bodyMesh);
  // head on a pivot at the neck
  const head=new THREE.Group();head.position.set(0,1.42*tall,0);root.add(head);
  const h=batch(M);
  h.pipe(skin,[0,-0.06,0],[0,0.04,0],0.05);
  h.ellipsoid(skin,0,0.12,0.01,0.1,0.12,0.105);
  h.ellipsoid(wrap,0,0.17,-0.01,0.118,0.1,0.122);                           // the wrap
  h.ellipsoid(wrap,0,0.23,-0.02,0.1,0.06,0.1);
  h.pipe(wrap,[0.06,0.17,-0.08],[0.1,-0.02,-0.12],0.03);                   // a tail of cloth down the back
  for(const x of[-0.035,0.035])h.ellipsoid(0x16100c,x,0.125,0.096,0.014,0.016,0.008);
  h.ellipsoid(skin,0,0.1,0.11,0.018,0.026,0.02);
  if(o.beard??r()<0.4)h.ellipsoid(o.beardColor??0x2a1c14,0,0.04,0.07,0.075,0.07,0.06);
  head.add(h.mesh());
  // arms on shoulder pivots, hanging down -y
  const arm=side=>{
    const g=new THREE.Group();g.position.set(side*0.22*wide,1.3*tall,0);root.add(g);
    const a=batch(M);a.pipe(robe,[0,0,0],[0,-0.36,0.02],0.055);a.pipe(robe,[0,-0.36,0.02],[0,-0.6,0.08],0.05);a.ellipsoid(skin,0,-0.65,0.09,0.045,0.05,0.04);
    g.add(a.mesh());return g;
  };
  const armL=arm(-1),armR=arm(1);
  root.scale.setScalar(o.scale||1);
  root.userData.parts={head,armL,armR,body:bodyMesh};
  root.userData.pose=(t,speed=0,talk=0,attack=0,armUp=0)=>{
    const ph=t*7.5;
    bodyMesh.position.y=bob(ph,0.035*speed);
    bodyMesh.rotation.z=sway(ph,0.04*speed);
    const swing=sway(ph,0.5*speed);
    armL.rotation.x=swing-armUp*2.4;armL.rotation.z=-0.08-armUp*0.3;
    armR.rotation.x=-swing-(attack>0?Math.sin(Math.min(1,attack)*Math.PI)*2.2:0);armR.rotation.z=0.08;
    head.rotation.x=talk?sway(t*9,0.12*talk):0;
    head.rotation.y=sway(t*0.7,0.25*(1-speed));
  };
  return adaptPose(root,['speed','talk','attack','armUp']);
}

// A market stall: a plank counter, four poles and a striped cloth awning. o: seed, width, cloth (two colors), goods ('spice','rug','lamp','pots','box')
export function marketStallModel(o={}){
  const r=mulberry32((o.seed|0)+31),W=o.width||2.6,D=1.1,b=batch(painted({roughness:0.86}));
  const [c1,c2]=o.cloth||[[0xb5442e,0xf0e2c4],[0x2a6fa8,0xefe6d2],[0xe2b23c,0x7a4a2c],[0x5f7d4e,0xf3ecdc]][Math.floor(r()*4)];
  const plank=0x8a6540,dark=0x5b3f26;
  b.box(plank,0,0.92,0,W,0.08,D);                                   // counter top
  b.box(dark,0,0.46,0.5*D-0.03,W,0.84,0.05);                        // front board
  for(const x of[-W/2+0.06,W/2-0.06])for(const z of[-D/2+0.06,D/2-0.06])b.box(dark,x,1.25,z,0.08,2.5,0.08);
  // awning: stripes tilted toward the front
  const N=Math.max(4,Math.round(W/0.32)),tilt=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),0.28);
  for(let i=0;i<N;i++){const x=-W/2+(i+0.5)*W/N;b.box(i%2?c1:c2,x,2.5,0.02,W/N+0.005,0.03,D+0.5,tilt)}
  for(let i=0;i<N;i++){const x=-W/2+(i+0.5)*W/N;b.box(i%2?c2:c1,x,2.38,D/2+0.3,W/N+0.005,0.22,0.02)}   // the valance
  const goods=o.goods||'pots';
  if(goods==='spice')for(let i=0;i<6;i++){const x=-W/2+0.3+i*(W-0.6)/5,col=[0xc0441c,0xe0a020,0x7a4a20,0xd86a1c,0x9a2a1a,0xe8d27a][i];
    b.cone(0x6e4a2a,x,1.06,0,0.17,0.22,0.17);b.cone(col,x,1.2,0,0.15,0.18,0.15)}
  else if(goods==='rug')for(let i=0;i<3;i++){const z=-D/2+0.2,col=[0x9a2a2a,0x2a4a7a,0xc89a3a][i];b.box(col,-W/2+0.4+i*(W-0.8)/2,1.6,z,0.7,1.25,0.03);
    b.box(0xefe6d2,-W/2+0.4+i*(W-0.8)/2,1.6,z+0.02,0.5,1.0,0.01)}
  else if(goods==='lamp')for(let i=0;i<7;i++){const x=-W/2+0.25+i*(W-0.5)/6,brass=i%2?0xc89a3a:0xa8782a;
    b.ellipsoid(brass,x,1.03,0,0.09,0.06,0.07);b.pipe(brass,[x+0.06,1.04,0],[x+0.15,1.08,0],0.015);b.ellipsoid(brass,x,1.1,0,0.04,0.03,0.04)}
  else if(goods==='box')for(let i=0;i<4;i++){const x=-W/2+0.35+i*(W-0.7)/3,col=[0x6a3e1c,0xb87333,0xb9b9c2,0xe2b23c][i];
    b.box(col,x,1.1,0,0.34,0.24,0.28);b.box(0x2a1c10,x,1.1,0.141,0.06,0.07,0.01)}
  else if(goods==='ledger'){b.box(0xefe6d2,0,1.0,0,0.62,0.04,0.44);b.box(0x6a1c1c,0,0.985,0,0.66,0.02,0.48);b.box(0x3a2a1c,0,1.0,0,0.015,0.045,0.44);
    b.ellipsoid(0x1e1e2a,0.5,1.02,0.1,0.05,0.05,0.05);b.pipe(0xf3ecdc,[0.5,1.04,0.1],[0.56,1.3,0.06],0.008);
    for(let i=0;i<4;i++)b.pipe(0xe8dcc0,[-0.9+i*0.12,0.98,-0.25],[-0.9+i*0.12,0.98,0.25],0.04)}
  else for(let i=0;i<5;i++){const x=-W/2+0.3+i*(W-0.6)/4,col=[0xb0643a,0x8a4a2a,0xc87a4a][i%3];b.ellipsoid(col,x,1.12,0,0.13,0.18,0.13);b.pipe(col,[x,1.24,0],[x,1.34,0],0.06)}
  const m=b.mesh();
  m.userData.size={w:W,d:D};
  return m;
}

// A loot box with a hinged lid. o: color (hex), band (hex). pose(t,{open}) lifts the lid (open 0..1) and lets a little light out.
export function lootBoxModel(o={}){
  const root=new THREE.Group(),M=painted({roughness:0.55,metalness:0.3});
  const col=o.color??0xb87333,band=o.band??0x2a1c10;
  const base=batch(M);base.box(col,0,0.12,0,0.42,0.24,0.3);for(const x of[-0.15,0.15])base.box(band,x,0.12,0,0.04,0.25,0.31);
  root.add(base.mesh());
  const lid=new THREE.Group();lid.position.set(0,0.24,-0.15);root.add(lid);
  const l=batch(M);l.box(col,0,0.05,0.15,0.42,0.1,0.3);for(const x of[-0.15,0.15])l.box(band,x,0.05,0.15,0.04,0.11,0.31);l.box(0xe8c860,0,0.02,0.3,0.06,0.07,0.02);
  lid.add(l.mesh());
  const shine=new THREE.PointLight(0xffd890,0,1.6,2);shine.position.set(0,0.35,0);root.add(shine);
  root.userData.pose=(t,open=0)=>{lid.rotation.x=-open*1.9;shine.intensity=open*2.2*(0.85+0.15*Math.sin(t*9))};
  return adaptPose(root,['open']);
}

// The plaza well: a round stone curb with a wooden crossbeam and a bucket. r is the curb radius.
export function wellModel({r=1.0}={}){
  const b=batch(painted({roughness:0.9})),stone=[0xc9b089,0xb89c74,0xd4bc95];
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2;b.box(stone[i%3],Math.cos(a)*r,0.38,Math.sin(a)*r,0.5,0.76,0.32,-a+Math.PI/2)}
  b.box(0x1a2430,0,0.5,0,r*1.6,0.02,r*1.6);                            // dark water far down
  for(const x of[-r*0.95,r*0.95])b.box(0x6a4a2c,x,1.25,0,0.12,1.7,0.12);
  b.pipe(0x6a4a2c,[-r*1.05,2.0,0],[r*1.05,2.0,0],0.06);
  b.pipe(0xb8a070,[0,1.97,0],[0,1.2,0],0.01);b.cone(0x7a5230,0,1.08,0,0.14,0.24,0.14);
  return b.mesh();
}
// The pit's fence: short posts in a circle of radius r with a rope between them, and a gap of half-angle gap at angle gapAt (radians, 0 = +x).
export function ropeRingModel({r=3.6,gap=0.35,gapAt=Math.PI}={}){
  const b=batch(painted({roughness:0.9})),N=22,inGap=a=>Math.abs(Math.atan2(Math.sin(a-gapAt),Math.cos(a-gapAt)))<gap;
  const pts=[];for(let i=0;i<=N;i++){const a=i/N*Math.PI*2;pts.push([a,Math.cos(a)*r,Math.sin(a)*r])}
  for(let i=0;i<N;i++){const [a,x,z]=pts[i];if(inGap(a))continue;b.pipe(0x5b3f26,[x,0,z],[x,1.0,z],0.06);
    const [a2,x2,z2]=pts[i+1];if(!inGap(a2)){b.pipe(0xc8a870,[x,0.9,z],[x2,0.84,z2],0.022);b.pipe(0xc8a870,[x,0.5,z],[x2,0.46,z2],0.022)}}
  b.ellipsoid(0xd8b888,0,0.0,0,r*0.98,0.04,r*0.98);                    // raked sand inside
  return b.mesh();
}
// A stack of trade crates and sacks. seed varies the stack.
export function cratePileModel({seed=0}={}){
  const r=mulberry32(seed+101),b=batch(painted({roughness:0.9}));
  const n=2+Math.floor(r()*4);
  for(let i=0;i<n;i++){const s=0.5+r()*0.3,x=(r()-0.5)*1.2,z=(r()-0.5)*1.0,y=i>2&&r()<0.6?s*1.5:s/2;b.box([0x8a6540,0x7a5532,0x9a7550][i%3],x,y,z,s,s,s,r()*0.6)}
  for(let i=0;i<2;i++)b.ellipsoid(0xcbb48a,(r()-0.5)*1.4,0.22,(r()-0.5)*1.2,0.32,0.24,0.26,r()*3);
  return b.mesh();
}

// Teb's brass lamp, the kind you rub. pose(t,{glint}) bobs a faint glow.
export function brassLampModel(){
  const root=new THREE.Group(),b=batch(painted({roughness:0.3,metalness:0.8}));
  const brass=0xc89a3a;
  b.ellipsoid(brass,0,0.07,0,0.13,0.07,0.09);b.pipe(brass,[0.1,0.07,0],[0.24,0.12,0],0.02);b.ellipsoid(brass,0,0.14,0,0.05,0.035,0.05);
  b.ellipsoid(brass,0,0.18,0,0.025,0.02,0.025);b.pipe(brass,[-0.12,0.08,0],[-0.17,0.14,0],0.015);b.box(brass,0,0.01,0,0.12,0.02,0.1);
  root.add(b.mesh());
  const glow=new THREE.PointLight(0xffc870,0.6,2.2,2);glow.position.set(0,0.25,0);root.add(glow);
  root.userData.pose=(t,glint=1)=>{glow.intensity=glint*(0.5+0.3*Math.sin(t*3.1))};
  return adaptPose(root,['glint']);
}
