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
  root.userData.skin=skin;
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

// An alms bowl: a wide brass bowl with a few coins in it, on a low stone stand. The rim is about 0.62 m up.
export function almsBowlModel(){
  const root=new THREE.Group(),b=batch(painted({roughness:0.9}));
  b.cone(0xb89c74,0,0.2,0,0.27,0.4,0.27);b.box(0xc9b089,0,0.42,0,0.42,0.1,0.42);b.box(0xb89c74,0,0.03,0,0.56,0.06,0.56);
  root.add(b.mesh());
  const m=batch(painted({roughness:0.35,metalness:0.75})),brass=0xc89a3a;
  m.ellipsoid(brass,0,0.52,0,0.2,0.06,0.2);
  for(let i=0;i<20;i++){const a=i/20*Math.PI*2,a2=(i+1)/20*Math.PI*2;m.pipe(brass,[Math.cos(a)*0.25,0.6,Math.sin(a)*0.25],[Math.cos(a2)*0.25,0.6,Math.sin(a2)*0.25],0.025);
    m.pipe(brass,[Math.cos(a)*0.25,0.6,Math.sin(a)*0.25],[Math.cos(a)*0.15,0.51,Math.sin(a)*0.15],0.035)}
  for(const [x,z,y] of[[0,0,0.585],[0.08,0.05,0.575],[-0.07,0.06,0.578],[0.03,-0.09,0.572],[-0.09,-0.04,0.57]])m.ellipsoid(0xf0c84a,x,y,z,0.05,0.012,0.05);
  root.add(m.mesh());
  return root;
}

/* ---------- the market's animals: camels, donkeys and sheep ---------- */
// One four-legged builder for all three. Each leg hangs from a hip pivot, and a long leg has a knee pivot partway down, so the animal
// can walk, graze and lie down. Units are meters, hooves at y=0 standing, facing +z.
// pose(t,{speed,graze,rest,look}): speed 0..1 walks (camels pace, one side at a time; donkeys and sheep step diagonal pairs),
// graze 0..1 drops the head to the ground, rest 0..1 folds the legs and lies down, look -1..1 turns the head. The tail, ears and jaw
// idle on their own.
function beast(spec){
  const root=new THREE.Group(),M=painted({roughness:0.9});
  const {hipY,legU,legL,legR,half,front,back,pace,gaitRate}=spec;
  const body=new THREE.Group();root.add(body);
  const b=batch(M);spec.body(b);body.add(b.mesh());
  const legs=[];
  for(const [side,z,fore] of[[-1,front,true],[1,front,true],[-1,back,false],[1,back,false]]){
    const hip=new THREE.Group();hip.position.set(side*half,hipY,z);body.add(hip);
    const l=batch(M);
    if(legL){
      l.pipe(spec.legColor,[0,0.05,0],[0,-legU,0],legR*1.25);l.ellipsoid(spec.legColor,0,0,0,legR*1.7,legR*2.2,legR*1.9);hip.add(l.mesh());
      const knee=new THREE.Group();knee.position.y=-legU;hip.add(knee);
      const k=batch(M);k.pipe(spec.legColor,[0,0,0],[0,-legL+0.04,0],legR);k.ellipsoid(spec.legColor,0,0,0,legR*1.2,legR*1.3,legR*1.2);
      spec.foot(k,-legL);knee.add(k.mesh());
      legs.push({hip,knee,fore,side});
    }else{
      l.pipe(spec.legColor,[0,0.05,0],[0,-legU+0.04,0],legR);spec.foot(l,-legU);hip.add(l.mesh());
      legs.push({hip,knee:null,fore,side});
    }
  }
  // neck on a pivot at the shoulders, the head on a pivot at the end of the neck
  const neck=new THREE.Group();neck.position.set(...spec.neckAt);body.add(neck);
  const n=batch(M);spec.neck(n);neck.add(n.mesh());
  const head=new THREE.Group();head.position.set(...spec.headAt);neck.add(head);
  const h=batch(M);spec.head(h);head.add(h.mesh());
  const ears=(spec.ears||[]).map(([x,y,z,col,len,w])=>{
    const e=new THREE.Group();e.position.set(x,y,z);head.add(e);
    const q=batch(M);q.ellipsoid(col,Math.sign(x)*len*0.15,len*0.5,0,w,len*0.5,w*0.45);e.add(q.mesh());
    e.rotation.z=-Math.sign(x)*(spec.earTilt??0.5);e.userData.lean=spec.earLean??0;return e;
  });
  const tail=new THREE.Group();tail.position.set(...spec.tailAt);body.add(tail);
  const tq=batch(M);spec.tail(tq);tail.add(tq.mesh());
  const seed=spec.seed||0,ph0=seed*1.7,legTotal=legU+(legL||0);
  root.userData.parts={body,neck,head,tail,legs,ears};
  root.userData.pose=(t,speed=0,graze=0,rest=0,look=0)=>{
    speed=Math.min(1,Math.max(0,speed||0));graze=Math.min(1,Math.max(0,graze||0));rest=Math.min(1,Math.max(0,rest||0));
    const ph=t*gaitRate,move=speed*(1-rest);
    for(const L of legs){
      // camels lift both legs on one side together; the others step on diagonals
      const off=pace?(L.side<0?0:Math.PI):((L.side<0)===L.fore?0:Math.PI);
      const s=Math.sin(ph+off)*(spec.stride??0.42)*move,lift=Math.max(0,Math.cos(ph+off))*0.7*move;
      if(L.knee){
        // lying down, every leg folds the same way: the upper leg tips forward and the lower one tucks back under the belly
        L.hip.rotation.x=s-(L.fore?1.35:1.15)*rest;
        L.knee.rotation.x=(L.fore?lift:-lift*0.8)*(1-rest)+(L.fore?2.7:2.45)*rest;
      }else{L.hip.rotation.x=s*(1-rest);L.hip.scale.y=1-0.8*rest}   // short legs just tuck up into the fleece
    }
    // the body bobs on each step and settles when it lies down
    body.position.y=-rest*legTotal*(spec.restDrop??0.7)+bob(ph,0.03*move,2);
    body.rotation.z=sway(ph,0.03*move);
    body.rotation.x=rest*(spec.restTilt??0);
    neck.rotation.x=graze*(spec.grazeBend??1.0)-sway(ph,0.05*move,2)+sway(t,0.03,0.6,ph0);
    neck.rotation.y=look*0.6*(1-graze);
    head.rotation.x=graze*(spec.grazeHead??0.3);
    // chewing while it grazes or chews its cud, a twitch of the ears, a slow swish of the tail
    head.rotation.z=sway(t,0.03*(graze+spec.chew),5.5,ph0);
    ears.forEach((e,i)=>{e.rotation.x=-e.userData.lean-graze*0.9+sway(t,0.12,1.3,ph0+i)+(Math.sin(t*0.9+ph0+i*2)>0.96?0.4:0)});
    tail.rotation.z=sway(t,0.35,1.6,ph0);tail.rotation.x=0.15+sway(t,0.1,0.8,ph0);
  };
  root.scale.setScalar(spec.scale||1);
  return adaptPose(root,['speed','graze','rest','look']);
}
const shadeHex=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();

const CAMEL_COATS=[0xc8a070,0xb8905e,0xd0aa78,0xa47a4e,0xd8bc90];
const BLANKETS=[0x7b3f8c,0xb5442e,0x2a6fa8,0xe2b23c,0x5f7d4e];
// A one-humped camel. o: seed (picks the coat), coat, blanket (a hex, or false for none), packs (true hangs two packs off the saddle), scale.
export function camelModel(o={}){
  const r=mulberry32((o.seed|0)+211);
  const coat=o.coat??CAMEL_COATS[Math.floor(r()*CAMEL_COATS.length)],dark=shadeHex(coat,0.78),pale=shadeHex(coat,1.12);
  const blanket=o.blanket===false?null:(o.blanket??BLANKETS[Math.floor(r()*BLANKETS.length)]);
  return beast({seed:o.seed|0,scale:o.scale,hipY:1.32,legU:0.68,legL:0.64,legR:0.065,half:0.27,front:0.62,back:-0.66,pace:true,gaitRate:5.2,stride:0.3,
    legColor:dark,chew:1,restDrop:0.56,grazeBend:1.5,grazeHead:0.5,
    body(b){
      b.ellipsoid(coat,0,1.55,0,0.42,0.46,0.98);                         // the barrel of the body
      b.ellipsoid(coat,0,1.6,0.55,0.38,0.44,0.45);                       // chest
      b.ellipsoid(pale,0,1.18,0.1,0.28,0.12,0.6);                        // belly
      b.ellipsoid(shadeHex(coat,0.95),0,2.1,-0.08,0.32,0.42,0.48);        // the hump
      b.ellipsoid(dark,0,1.12,0.62,0.13,0.06,0.15);                      // the chest pad it kneels on
      if(blanket){b.box(blanket,0,1.95,0.3,0.88,0.05,0.5);b.box(shadeHex(blanket,0.7),0,1.62,0.3,0.9,0.6,0.46);
        b.box(0xe8d27a,0,1.32,0.3,0.92,0.04,0.48)}                      // a saddle blanket with a fringe
      if(o.packs){for(const x of[-0.55,0.55]){b.box(0x8a6540,x,1.55,-0.2,0.24,0.56,0.62);b.box(0x5b3f26,x,1.82,-0.2,0.26,0.05,0.64)}
        b.ellipsoid(0xc8b48a,0,2.25,-0.62,0.3,0.18,0.22)}
    },
    neckAt:[0,1.7,0.92],
    neck(n){n.pipe(coat,[0,0,0],[0,-0.12,0.42],0.17);n.pipe(coat,[0,-0.12,0.42],[0,0.62,0.7],0.13);
      n.ellipsoid(dark,0,0.2,0.62,0.09,0.32,0.08)},                     // a shaggy throat
    headAt:[0,0.7,0.74],
    head(h){h.ellipsoid(coat,0,0.02,0.1,0.13,0.14,0.2);h.ellipsoid(coat,0,-0.04,0.3,0.1,0.1,0.18);
      h.ellipsoid(pale,0,-0.08,0.42,0.085,0.07,0.08);                    // the soft muzzle
      for(const x of[-0.1,0.1]){h.ellipsoid(0x16100c,x,0.06,0.18,0.025,0.025,0.025);h.ellipsoid(dark,x,0.09,0.18,0.035,0.012,0.03)}
      for(const x of[-0.04,0.04])h.ellipsoid(0x2a1c14,x,-0.05,0.5,0.012,0.008,0.012);
      if(blanket)h.box(blanket,0,0.0,0.3,0.22,0.03,0.03)},              // a halter strap
    ears:[[-0.09,0.12,0.0,dark,0.1,0.035],[0.09,0.12,0.0,dark,0.1,0.035]],earTilt:0.4,
    tailAt:[0,1.75,-0.98],
    tail(q){q.pipe(dark,[0,0,0],[0,-0.55,-0.06],0.03);q.ellipsoid(0x3a2a1c,0,-0.6,-0.06,0.05,0.1,0.04)},
    foot(k,y){k.ellipsoid(shadeHex(coat,0.65),0,y+0.03,0.05,0.11,0.04,0.14)}   // broad padded feet
  });
}

const DONKEY_COATS=[0x8a8378,0x7a6a5a,0x9a948a,0x5e5248,0xa89480];
// A donkey with long ears and a dark stripe over the shoulders. o: seed (picks the coat), coat, packs (two baskets), scale.
export function donkeyModel(o={}){
  const r=mulberry32((o.seed|0)+227);
  const coat=o.coat??DONKEY_COATS[Math.floor(r()*DONKEY_COATS.length)],dark=shadeHex(coat,0.55),pale=0xe6dfd2;
  return beast({seed:o.seed|0,scale:o.scale,hipY:0.74,legU:0.36,legL:0.36,legR:0.045,half:0.15,front:0.36,back:-0.38,pace:false,gaitRate:7,
    legColor:coat,chew:0.4,restDrop:0.62,grazeBend:1.9,grazeHead:0.5,earTilt:0.25,earLean:0.35,
    body(b){
      b.ellipsoid(coat,0,0.92,0,0.27,0.29,0.6);
      b.ellipsoid(pale,0,0.72,0.02,0.2,0.1,0.42);                        // pale belly
      b.box(dark,0,1.2,0.3,0.04,0.02,0.18);b.box(dark,0,1.08,0.32,0.5,0.025,0.06);   // the cross on the shoulders
      b.ellipsoid(coat,0,0.98,-0.44,0.25,0.25,0.22);                     // rump
      if(o.packs){for(const x of[-0.33,0.33]){b.ellipsoid(0xb89a5a,x,0.95,0.02,0.13,0.2,0.22);b.ellipsoid(0x6a4a2a,x,1.12,0.02,0.12,0.03,0.2)}
        b.box(0x7b3f8c,0,1.2,0.02,0.5,0.03,0.42)}
    },
    neckAt:[0,1.02,0.42],
    neck(n){n.pipe(coat,[0,0,0],[0,0.34,0.24],0.13);n.box(dark,0,0.24,0.06,0.04,0.42,0.06,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),0.62))},  // the mane
    headAt:[0,0.36,0.3],
    head(h){h.ellipsoid(coat,0,0,0.02,0.11,0.12,0.15);h.ellipsoid(coat,0,-0.06,0.2,0.085,0.09,0.15);
      h.ellipsoid(pale,0,-0.08,0.3,0.08,0.075,0.075);h.ellipsoid(0x2a2420,0,-0.08,0.36,0.05,0.035,0.02);   // the pale nose
      for(const x of[-0.085,0.085]){h.ellipsoid(pale,x,0.04,0.08,0.035,0.035,0.03);h.ellipsoid(0x16100c,x,0.04,0.095,0.02,0.02,0.02)}},
    ears:[[-0.06,0.1,-0.02,coat,0.28,0.05],[0.06,0.1,-0.02,coat,0.28,0.05]],
    tailAt:[0,1.02,-0.64],
    tail(q){q.pipe(coat,[0,0,0],[0,-0.42,-0.04],0.022);q.ellipsoid(dark,0,-0.48,-0.04,0.045,0.1,0.04)},
    foot(k,y){k.ellipsoid(0x2a2420,0,y+0.03,0.01,0.05,0.035,0.06)}
  });
}

// A fat-tailed desert sheep in a woolly coat with a dark face. o: seed, wool (hex; seed picks cream, grey or a black sheep), scale.
export function sheepModel(o={}){
  const r=mulberry32((o.seed|0)+239);
  const wool=o.wool??(r()<0.15?0x3a332e:[0xf0e8d8,0xe6dcc6,0xd8cfbc][Math.floor(r()*3)]),face=r()<0.5?0x2a2420:0x6a5a4a,lit=shadeHex(wool,1.06);
  return beast({seed:o.seed|0,scale:o.scale,hipY:0.42,legU:0.42,legL:0,legR:0.025,half:0.12,front:0.22,back:-0.22,pace:false,gaitRate:8,
    legColor:face,chew:0.6,restDrop:0.75,grazeBend:2.1,grazeHead:0.5,earTilt:1.3,
    body(b){
      b.ellipsoid(wool,0,0.6,0,0.27,0.25,0.4);
      for(let i=0;i<9;i++){const a=i/9*Math.PI*2;b.ellipsoid(i%2?wool:lit,Math.cos(a)*0.17,0.64+Math.sin(a*2)*0.06,Math.sin(a)*0.28,0.15,0.15,0.16)}  // lumpy fleece
      b.ellipsoid(lit,0,0.8,0,0.18,0.08,0.3);
    },
    neckAt:[0,0.66,0.34],
    neck(n){n.ellipsoid(wool,0,0.04,0.04,0.14,0.15,0.13)},
    headAt:[0,0.1,0.14],
    head(h){h.ellipsoid(face,0,0,0.06,0.075,0.085,0.12);h.ellipsoid(wool,0,0.07,0.0,0.09,0.06,0.08);   // the face, a woolly cap
      for(const x of[-0.05,0.05])h.ellipsoid(0x0e0a08,x,0.02,0.12,0.012,0.012,0.012)},
    ears:[[-0.07,0.03,0.02,face,0.1,0.03],[0.07,0.03,0.02,face,0.1,0.03]],
    tailAt:[0,0.58,-0.38],
    tail(q){q.ellipsoid(wool,0,-0.08,-0.02,0.1,0.13,0.07)},            // the fat tail desert sheep carry
    foot(k,y){k.ellipsoid(0x1a1410,0,y+0.02,0.01,0.028,0.025,0.035)}
  });
}

/* ---------- cacti ---------- */
const CACTUS_KINDS=['saguaro','barrel','pear','organ'];
const CACTUS_GREENS=[0x4a7a42,0x5a8a4a,0x3f6e44,0x6a8a50];
// A fluted green stem from (x,0,z) up h meters: a core and thin fins round it, and a rounded top.
function stem(b,col,x,y,z,rad,h,ribs=8){
  b.pipe(col,[x,y,z],[x,y+h,z],rad*0.86);
  for(let i=0;i<ribs/2;i++)b.box(shadeHex(col,i%2?1.08:0.9),x,y+h/2,z,rad*0.32,h,rad*2,i*Math.PI*2/ribs);
  b.ellipsoid(col,x,y+h,z,rad*0.95,rad*0.75,rad*0.95);
}
// A desert cactus, one merged mesh. o: kind ('saguaro' tall with arms, 'barrel' squat and ribbed with a crown of flowers,
// 'pear' flat prickly-pear paddles with fruit, 'organ' a clump of tall stems), seed (varies it), height (meters, roughly), flowers (true or false).
export function cactusModel(o={}){
  const r=mulberry32((o.seed|0)+251),b=batch(painted({roughness:0.8}));
  const kind=CACTUS_KINDS.includes(o.kind)?o.kind:CACTUS_KINDS[(o.seed|0)%CACTUS_KINDS.length];
  const g=o.color??CACTUS_GREENS[Math.floor(r()*CACTUS_GREENS.length)],bloom=o.flowers??r()<0.6;
  const flower=(x,y,z,s=1)=>{const c=[0xf0e6c8,0xe84a6a,0xf0b030,0xe86a30][Math.floor(r()*4)];
    b.ellipsoid(c,x,y,z,0.06*s,0.018*s,0.06*s);b.box(0xf0d040,x,y+0.015,z,0.03*s,0.02*s,0.03*s)};   // a flat bloom with a yellow heart
  if(kind==='saguaro'){
    const H=o.height??(3+r()*2.5),rad=0.17+H*0.02;
    stem(b,g,0,0,0,rad,H,10);
    const arms=1+Math.floor(r()*3);
    for(let i=0;i<arms;i++){
      // each arm leaves the trunk level, bends at an elbow and turns up
      const a=(i/arms)*Math.PI*2+r()*0.8,y=H*(0.3+r()*0.25),out=0.45+r()*0.25,up=0.5+r()*H*0.2,ar=rad*0.72;
      const ca=Math.cos(a),sa=Math.sin(a),x=ca*out,z=sa*out;
      b.pipe(g,[ca*rad*0.4,y,sa*rad*0.4],[ca*(out-ar*0.6),y+0.08,sa*(out-ar*0.6)],ar*0.9);
      b.ellipsoid(g,x-ca*ar*0.2,y+0.14,z-sa*ar*0.2,ar*1.02,ar*1.05,ar*1.02);
      stem(b,g,x,y+0.14,z,ar,up,8);
      if(bloom)flower(x,y+0.14+up+ar*0.7,z,0.8);
    }
    if(bloom)for(let i=0;i<3;i++){const a=i*2.1;flower(Math.cos(a)*rad*0.5,H+rad*0.6,Math.sin(a)*rad*0.5)}
  }else if(kind==='barrel'){
    const H=o.height??(0.45+r()*0.5),R=H*0.55;
    for(let i=0;i<7;i++)b.ellipsoid(shadeHex(g,i%2?1.06:0.92),0,H*0.5,0,R*0.32,H*0.52,R,i*Math.PI/7);   // the ribs, fanned round
    b.ellipsoid(g,0,H*0.5,0,R*0.9,H*0.5,R*0.9);
    for(let i=0;i<14;i++)for(const f of[0.3,0.55,0.8]){const a=i/14*Math.PI*2,k=Math.sqrt(1-(2*f-1)**2)*R*1.0;   // yellow spines in tufts down each rib
      b.box(0xe8d070,Math.cos(a)*k,H*f,Math.sin(a)*k,0.012,0.07,0.012,-a);b.box(0xe8d070,Math.cos(a)*k,H*f,Math.sin(a)*k,0.012,0.012,0.09,-a)}
    if(bloom)for(let i=0;i<5;i++){const a=i/5*Math.PI*2;flower(Math.cos(a)*R*0.35,H*0.98,Math.sin(a)*R*0.35,0.9)}
    else b.ellipsoid(0xe8d070,0,H,0,R*0.3,0.03,R*0.3);
  }else if(kind==='pear'){
    // paddles grow out of the rims of other paddles, each leaning out to its side
    const a0=r()*Math.PI,pads=[{x:0,y:0.27,z:0,a:a0,lean:0,s:1}];let n=5+Math.floor(r()*5);
    if(r()<0.5)pads.push({x:Math.sin(a0)*0.18,y:0.24,z:Math.cos(a0)*0.18,a:a0+1.3,lean:0.3,s:0.9});   // a second stem from the root
    while(n-->0){
      const p=pads[Math.floor(r()*pads.length)],side=r()<0.5?-1:1,s2=p.s*(0.78+r()*0.15),lean=p.lean+side*(0.35+r()*0.35);
      if(Math.abs(lean)>1.2)continue;
      // the parent's up and sideways directions in the plane of its paddle; the new one grows from its upper rim
      const a=p.a+(r()-0.5)*1.7,dx=Math.cos(p.a),dz=-Math.sin(p.a),sl=Math.sin(p.lean),cl=Math.cos(p.lean);
      const up=[dx*sl,cl,dz*sl],rt=[dx*cl,-sl,dz*cl],u=0.24*p.s+0.14*s2,v=side*0.1*p.s;
      pads.push({x:p.x+up[0]*u+rt[0]*v,y:p.y+up[1]*u+rt[1]*v,z:p.z+up[2]*u+rt[2]*v,a,lean,s:s2});
    }
    const tilt=new THREE.Quaternion(),e=new THREE.Euler();
    for(const {x,y,z,a,lean,s} of pads){
      e.set(0,a,-lean,'YXZ');tilt.setFromEuler(e);
      b.ellipsoid(shadeHex(g,0.95+r()*0.15),x,y,z,0.2*s,0.26*s,0.045*s,tilt);
      for(let k=0;k<4;k++)b.box(0xe8dcb0,x+Math.cos(a)*(r()-0.5)*0.22*s,y+(r()-0.5)*0.28*s,z-Math.sin(a)*(r()-0.5)*0.22*s,0.02,0.02,0.07*s,a);   // spine tufts through the paddle
      if(bloom&&r()<0.5)for(let k=0;k<2;k++)b.ellipsoid(0xb02a5a,x+(k-0.5)*0.14*s*Math.cos(a),y+0.25*s,z-(k-0.5)*0.14*s*Math.sin(a),0.04,0.055,0.04);   // red fruit on the rim
    }
  }else{
    const N=4+Math.floor(r()*5),H=o.height??(1.6+r()*1.4);
    b.ellipsoid(shadeHex(g,0.85),0,0.06,0,0.32,0.1,0.32);
    for(let i=0;i<N;i++){const a=r()*Math.PI*2,d=r()*0.22,h=H*(0.55+r()*0.45),rad=0.075+r()*0.03,x=Math.cos(a)*d,z=Math.sin(a)*d;
      stem(b,g,x,0.05,z,rad,h,6);if(bloom&&r()<0.5)flower(x,0.05+h+rad*0.6,z,0.7)}
  }
  const m=b.mesh();m.userData.kind=kind;
  return m;
}
