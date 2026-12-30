// The carnival's second street: the bull, the cannon and what it aims at, the log pond, the tightrope, the greased pole, bumper cars, the dunk tank,
// moles, the shooting gallery, the knife wheel, the fortune teller's table and the rest. Feet or base at y=0, fronts face +z, meters.
import * as THREE from 'three';
import {adaptPose,sway} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {glow,painted} from '../lib/materials.js';
import {pivot} from './siege-kit.js';
import {classicHandModel} from './classic-hand.js';
import {shape,lone,rot,bulbs,frameDots,signArt,board,canvasArt,showText,RED,CREAM,GOLD,BLUE,GREEN,PURPLE,PINK,WOOD,DARK,STEEL} from './carnival-kit.js';

const flat=()=>rot(-Math.PI/2,0,0);
const water=(geo,c=0x3fb0d8,o=0.78)=>new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:c,roughness:0.14,metalness:0.1,transparent:true,opacity:o}));

// ---- the bull ---------------------------------------------------------------------------------------------------------------------
/** The mechanical bull in its padded ring. pose(t,{yaw,pitch,roll,dip,side}): dip 0..1 lowers the head toward side (-1..1). userData.saddle is where the rider sits. */
export function bullModel({r=2.35}={}){
  const g=new THREE.Group();
  g.add(lone(b=>{
    b.cyl(0x8a2430,0,0.1,0,r,r,0.2,undefined,32);b.cyl(0xa8323e,0,0.205,0,r-0.3,r-0.3,0.02,undefined,32);
    for(let i=0;i<18;i++){const a=i/18*TAU;b.ball(i%2?RED:CREAM,Math.cos(a)*r,0.24,Math.sin(a)*r,0.42,0.22,0.3,10)}
    b.cyl(DARK,0,0.32,0,0.5,0.4,0.4,undefined,20);b.cyl(STEEL,0,0.62,0,0.16,0.16,0.5,undefined,16);
  }));
  const tilt=new THREE.Group();tilt.position.y=0.86;tilt.rotation.order='YXZ';g.add(tilt);
  tilt.add(shape('bull-body',b=>{
    const c=0x5a3420,d=0x43261a;
    b.ball(c,0,0.32,0,0.36,0.34,0.72,18);b.ball(c,0,0.44,-0.42,0.33,0.32,0.36,16);b.ball(d,0,0.62,-0.5,0.2,0.14,0.26,12);
    b.ball(CREAM,0,0.63,0.06,0.27,0.07,0.3,14);b.ball(RED,0,0.67,0.05,0.21,0.05,0.24,14);b.box(GOLD,0,0.7,-0.2,0.09,0.09,0.05);b.ring(GOLD,0,0.38,0.02,0.37,0.018);   // the saddle, its grip and its strap
    for(const x of [-1,1])for(const z of [-0.42,0.42])b.limb(d,[x*0.24,0.12,z],[x*0.28,-0.16,z*1.1],0.08);
    b.limb(d,[0,0.4,0.7],[0.05,0.12,0.86],0.03);b.ball(DARK,0.05,0.06,0.88,0.06);
  }));
  const neck=pivot(tilt,0,0.5,-0.72,shape('bull-head',b=>{
    const c=0x4f2d1c;b.ball(c,0,0.02,-0.16,0.22,0.23,0.27,16);b.ball(0x6e4630,0,-0.06,-0.4,0.15,0.13,0.14,14);
    for(const s of [-1,1]){b.limb(0xe8dcc0,[s*0.16,0.16,-0.1],[s*0.42,0.24,-0.14],0.045);b.limb(0xf4ecd6,[s*0.42,0.24,-0.14],[s*0.5,0.44,-0.24],0.03);b.ball(0xffe9b0,s*0.115,0.08,-0.36,0.036,0.036,0.022,8);b.ball(0x1a0a06,s*0.115,0.078,-0.38,0.018,0.022,0.012,8);b.ball(c,s*0.26,0.08,-0.06,0.1,0.04,0.05,8);b.ball(0x1a0a06,s*0.055,-0.06,-0.525,0.022,0.018,0.012,8)}
    b.ring(GOLD,0,-0.13,-0.52,0.045,0.011);b.ball(0x2a160e,0,0.22,-0.14,0.12,0.06,0.12,10);
  }));neck.rotation.order='YXZ';
  const saddle=new THREE.Object3D();saddle.position.set(0,0.72,0.1);tilt.add(saddle);
  Object.assign(g.userData,{tilt,saddle});
  g.userData.pose=(t,yaw=0,pitch=0,roll=0,dip=0,side=0)=>{tilt.rotation.set(pitch,yaw,roll);tilt.position.y=0.86+Math.abs(pitch)*0.25;neck.rotation.set(0.05+sway(t*1.3,0.05)-dip*0.55*(1-Math.abs(side)*0.5),-side*dip*0.8,side*dip*-0.3)};
  return adaptPose(g,['yaw','pitch','roll','dip','side']);
}

// ---- the cannon and what is out there ------------------------------------------------------------------------------------------------
/** A circus cannon big enough for one, muzzle toward -z. pose(t,{yaw,pitch,kick,lit}). The barrel turns about userData.at. */
export function cannonModel(){
  const g=new THREE.Group(),yaw=new THREE.Group();yaw.position.set(0,0,-1.7);g.add(yaw);
  yaw.add(lone(b=>{b.cyl(DARK,0,0.09,0,1.25,1.2,0.18,undefined,28);b.cyl(GOLD,0,0.19,0,1.1,1.1,0.03,undefined,28);for(const s of [-1,1]){b.box(BLUE,s*0.62,0.95,0.15,0.16,1.5,0.9);b.ball(GOLD,s*0.72,1.6,0,0.16);b.ring(RED,s*0.86,0.62,0.2,0.5,0.07,rot(0,Math.PI/2,0));for(let i=0;i<4;i++)b.bar(CREAM,[s*0.86,0.62+Math.cos(i*0.785)*0.5,0.2+Math.sin(i*0.785)*0.5],[s*0.86,0.62-Math.cos(i*0.785)*0.5,0.2-Math.sin(i*0.785)*0.5],0.04)}}));
  const barrel=new THREE.Group();barrel.position.y=1.6;yaw.add(barrel);
  const tube=lone(b=>{const q=rot(-Math.PI/2,0,0);b.cyl(RED,0,0,0.1,0.52,0.45,1.9,q,26);b.ball(RED,0,0,1.05,0.52,0.52,0.4,20);b.ball(GOLD,0,0,1.5,0.12);for(const [z,r] of [[-0.8,0.52],[-0.35,0.5],[0.45,0.53],[0.95,0.55]])b.ring(GOLD,0,0,z,r-0.03,0.06);for(let i=0;i<6;i++){const a=i*TAU/6;b.ball(CREAM,Math.cos(a)*0.49,Math.sin(a)*0.49,0.05,0.09,0.09,0.09,8)}
    b.cyl(0x140c0a,0,0,-0.86,0.4,0.4,0.02,q,24);b.bar(0xd8c8a0,[0,0.5,0.95],[0.05,0.85,1.12],0.02)});barrel.add(tube);
  const spark=new THREE.Mesh(new THREE.IcosahedronGeometry(0.09,0),glow({color:new THREE.Color(3,2,0.7)}));spark.position.set(0.05,0.87,1.13);spark.visible=false;barrel.add(spark);
  Object.assign(g.userData,{barrel,at:yaw});
  g.userData.pose=(t,turn=0,pitch=0.7,kick=0,lit=0)=>{yaw.rotation.y=-turn;barrel.rotation.x=pitch;tube.position.z=kick*0.45;spark.visible=lit>0;if(lit>0){spark.position.set(0.05-0.05*lit,0.87-0.36*lit,1.13-0.18*lit);spark.scale.setScalar(0.8+0.5*Math.sin(t*50));spark.rotation.set(t*9,t*7,0)}};
  return adaptPose(g,['yaw','pitch','kick','lit']);
}
/** Out past the fence: 'net' a big striped airbag, 'pool' a paddling pool, 'cup' a teacup. */
export function landingModel(kind){
  if(kind==='net')return shape('land-net',b=>{for(let i=0;i<9;i++)b.box(i%2?RED:CREAM,-2.4+i*0.6,0.3,0,0.61,0.6-0.03*Math.abs(i-4),4.8);b.ring(GOLD,0,0.62,0,1.2,0.06,flat());b.ring(GOLD,0,0.63,0,0.45,0.06,flat())});
  const g=new THREE.Group();
  if(kind==='pool'){g.add(shape('land-pool',b=>{for(let i=0;i<3;i++)b.ring([BLUE,GOLD,PINK][i],0,0.13+i*0.2,0,1.5,0.14,flat());b.cyl(0x7fd0f0,0,0.05,0,1.45,1.45,0.06,undefined,28);b.ball(0xf8d02c,0.6,0.52,0.3,0.14,0.1,0.18);b.ball(0xf8d02c,0.6,0.66,0.4,0.08)}));const w=water(new THREE.CircleGeometry(1.42,28).rotateX(-Math.PI/2));w.position.y=0.42;g.add(w);return g}
  g.add(shape('land-cup',b=>{b.cyl(CREAM,0,0.04,0,1.3,1.35,0.08,undefined,28);b.cyl(CREAM,0,0.5,0,0.45,0.85,0.86,undefined,28);b.ring(GOLD,0,0.93,0,0.84,0.035,flat());b.ring(CREAM,0.98,0.55,0,0.24,0.06);b.ring(PINK,0,0.55,0,0.67,0.05,flat());b.cyl(0x8a4a22,0,0.8,0,0.74,0.76,0.05,undefined,26)}));return g;
}
export const skyHoopModel=()=>shape('skyhoop',b=>{for(let i=0;i<14;i++)b.ring(i%2?RED:CREAM,0,0,0,1.05,0.075,rot(0,0,i*TAU/14),TAU/14+0.02)});
/** A windsock on a pole. pose(t,{wind}): -1.4..1.4, pointing where it blows (x). */
export function windsockModel(){
  const g=new THREE.Group(),sock=new THREE.Group();g.add(shape('sockpole',b=>{b.bar(CREAM,[0,0,0],[0,4,0],0.05,8);b.ball(GOLD,0,4.05,0,0.09)}));sock.position.y=3.85;g.add(sock);
  const parts=[0,1,2,3].map(i=>{const p=new THREE.Group();p.add(shape('sock'+i,b=>b.cyl(i%2?CREAM:0xf0702a,0.24,0,0,0.2-i*0.035,0.165-i*0.035,0.48,rot(0,0,-Math.PI/2),14)));p.position.x=i?0.46:0.05;return p});parts.reduce((a,p)=>{a.add(p);return p},sock);
  g.userData.pose=(t,wind=0)=>{const k=Math.min(1,Math.abs(wind)/1.4);sock.rotation.set(0,wind<0?Math.PI:0,0);parts.forEach((p,i)=>{p.rotation.z=(i?-0.12:-1.2)*(1-k)*(i?1:1)+sway(t*(3+4*k)+i,0.06+0.05*k)})};
  return adaptPose(g,['wind']);
}

// ---- tug of war, log, rope, pole -------------------------------------------------------------------------------------------------------
/** The mud pit and its line; the rope lies along z. pose(t,{p}): the flag's place, 1 all yours (+z). userData.rope moves with it. */
export function tugPitModel({len=8.4}={}){
  const g=new THREE.Group(),z0=-len/2-0.6;
  g.add(lone(b=>{b.box(0x7a5a34,0,0.03,z0,3.6,0.06,len+3);b.ball(0x4a3018,0,0.03,z0,1.5,0.07,1.25,18);for(let i=0;i<7;i++)b.ball(0x5a3c20,Math.sin(i*2.1)*1.1,0.07,z0+Math.cos(i*1.7)*0.9,0.18,0.04,0.14,8);
    for(const s of [-1,1])for(let i=0;i<8;i++)b.box(i%2?RED:CREAM,s*1.82,0.18,z0-len/2-1+i*1.35,0.12,0.36,1.34)}));
  const rope=new THREE.Group();rope.position.set(0,1.02,z0);g.add(rope);
  rope.add(shape('tugrope',b=>{b.bar(0xc8a868,[0,0,-7],[0,0,7],0.032,8);for(let i=-34;i<34;i++)b.ring(0xa88848,0,0,i*0.2,0.03,0.007,rot(0.5,0,0))}));
  const flag=shape('tugflag',b=>{b.box(RED,0,-0.2,0,0.02,0.36,0.24);b.ring(RED,0,0,0,0.045,0.02)});rope.add(flag);
  Object.assign(g.userData,{rope,z0});g.userData.pose=(t,p=0)=>{rope.position.z=z0+p*1.7;flag.rotation.x=sway(t*4,0.2)};return adaptPose(g,['p']);
}
/** The pond with a log across it (its length along x). pose(t,{turn}): how far it has rolled, in steps. */
export function logPondModel({hw=2.9,d=4.4}={}){
  const g=new THREE.Group(),z=-d/2-0.4;
  g.add(lone(b=>{for(const s of [-1,1]){for(let i=0;i<8;i++)b.box(i%2?GREEN:CREAM,-hw+(i+0.5)*hw/4,0.3,z+s*d/2,hw/4,0.6,0.14);b.box(GREEN,s*hw,0.3,z,0.14,0.6,d);b.bar(0x8a5a34,[s*(hw-0.2),0.1,z],[s*(hw-0.2),0.85,z],0.09)}b.box(0x1c5f86,0,0.04,z,hw*2,0.06,d);
    for(const [x,q] of [[-2.3,-1.5],[2.2,-1.3],[2.4,1.4],[-2.1,1.5]])for(let i=0;i<5;i++)b.bar(0x4f8a3a,[x+Math.sin(i*2)*0.12,0.2,z+q+Math.cos(i*3)*0.1],[x+Math.sin(i*2)*0.2,1.0+0.12*(i%3),z+q+Math.cos(i*3)*0.16],0.014)}));
  const w=water(new THREE.PlaneGeometry(hw*2-0.1,d-0.1,1,1).rotateX(-Math.PI/2));w.position.set(0,0.46,z);g.add(w);
  const log=shape('rolllog',b=>{const q=rot(0,0,Math.PI/2);b.cyl(0x7a5030,0,0,0,0.36,0.36,4.9,q,18);for(let i=0;i<9;i++){const a=i*TAU/9;b.box(i%3?0x5c3a22:0xa87448,(i%2)*0.3-0.15,Math.cos(a)*0.35,Math.sin(a)*0.35,4.4-0.3*(i%4),0.05,0.09,rot(a,0,0))}for(const s of [-1,1]){b.cyl(0xd8b484,s*2.455,0,0,0.33,0.33,0.02,q,18);b.ring(0xa87848,s*2.467,0,0,0.2,0.012,rot(0,Math.PI/2,0));b.box(RED,s*1.9,0,0,0.12,0.735,0.1);b.box(RED,s*1.9,0,0,0.12,0.1,0.735)}});
  log.position.set(0,0.62,z);g.add(log);Object.assign(g.userData,{log,z,top:0.98});
  g.userData.pose=(t,turn=0)=>{log.rotation.x=-turn*0.62;log.position.y=0.62+sway(t*1.7,0.015);w.position.y=0.46+sway(t*1.3,0.008)};return adaptPose(g,['turn']);
}
/** Two towers, h high, with a wire len long between them (toward -z) and a net under it. */
export function wireWalkModel({len=16,h=8.4}={}){
  const g=new THREE.Group();
  g.add(lone(b=>{
    for(const z of [0.55,-len-0.55]){for(const x of [-1,1]){b.bar(RED,[x*0.95,0,z+0.5],[x*0.6,h,z+0.3],0.055,8);b.bar(RED,[x*0.95,0,z-0.5],[x*0.6,h,z-0.3],0.055,8)}for(let y=0.5;y<h;y+=0.5)b.bar(CREAM,[-0.24,y,z+0.52-0.02*y],[0.24,y,z+0.52-0.02*y],0.018,5);for(let i=1;i<5;i++)for(const x of [-1,1])b.bar(CREAM,[x*(0.95-0.07*i),i*1.7,z+0.45],[-x*(0.95-0.07*i),i*1.7-1.5,z+0.45],0.022,5);b.box(BLUE,0,h-0.03,z,1.5,0.09,1.1);b.box(GOLD,0,h+0.02,z,1.54,0.03,1.14);
      for(const x of [-1,1])b.bar(GOLD,[x*0.7,h,z],[x*0.7,h+1.05,z],0.025,6)}
    b.bar(0xd8dde4,[0,h+0.02,0.1],[0,h+0.02,-len-0.1],0.016,6);
    for(const s of [-1,1])for(let z=-0.4;z>-len;z-=3.8)b.bar(CREAM,[s*1.6,0,z],[s*1.6,2.0,z],0.04,6);
    for(let i=0;i<=8;i++)b.bar(0xe8e0cc,[-1.6+i*0.4,2-0.5*Math.sin(i/8*Math.PI),-0.4],[-1.6+i*0.4,2-0.5*Math.sin(i/8*Math.PI),-len+0.4],0.008,3);for(let z=-0.4;z>=-len+0.3;z-=0.5)for(let i=0;i<8;i++)b.bar(0xe8e0cc,[-1.6+i*0.4,2-0.5*Math.sin(i/8*Math.PI),z],[-1.2+i*0.4,2-0.5*Math.sin((i+1)/8*Math.PI),z],0.008,3);
  }));
  g.add(bulbs([0.55,-len-0.55].flatMap(z=>frameDots(1.5,1.1,0.25).map(([x,y])=>[x,h-0.1,z+y])),0.035));g.userData.h=h;return g;
}
export const balancePoleModel=()=>shape('balancepole',b=>{b.bar(0xe8dcc0,[-2.1,0,0],[2.1,0,0],0.022,8);for(const s of [-1,1]){b.bar(RED,[s*2.1,0,0],[s*1.75,0,0],0.03,8);b.ball(GOLD,s*2.12,0,0,0.045);b.bar(RED,[s*0.25,0,0],[s*0.5,0,0],0.028,8)}});
/** A pigeon, facing +z. pose(t,{fly}): 1 flapping, 0 sitting. */
export function pigeonModel({big=false}={}){
  const root=new THREE.Group(),c=big?0xf2f0ea:0x8a93a4,d=big?0xd8d4c8:0x5c6474;
  root.add(shape('pigeon'+big,b=>{b.ball(c,0,0.11,-0.01,0.075,0.075,0.12,14);b.ball(c,0,0.2,0.075,0.05,0.055,0.055,12);b.ball(big?0xe8c060:0x4f9a80,0,0.155,0.07,0.052,0.04,0.052,10);b.cyl(0xf0a040,0,0.195,0.135,0.014,0.002,0.045,rot(Math.PI/2,0,0),6);for(const s of [-1,1]){b.ball(0x1a1010,s*0.034,0.215,0.105,0.011,0.011,0.009,7);b.bar(0xd86040,[s*0.03,0.05,0],[s*0.03,0,0.01],0.006,4)}b.box(d,0,0.1,-0.15,0.08,0.015,0.12,rot(0.2,0,0))}));
  const wings=[-1,1].map(s=>pivot(root,s*0.055,0.14,0,shape('pigwing'+big+s,b=>{b.ball(d,s*0.13,0,-0.02,0.15,0.016,0.075,10)})));
  root.scale.setScalar(big?1.5:1.1);
  root.userData.pose=(t,fly=0)=>{wings.forEach((w,i)=>{const s=i?1:-1;w.rotation.z=fly?s*Math.sin(t*26)*0.9:-s*1.35;w.rotation.y=fly?0:s*0.35});root.children[0].rotation.x=sway(t*2.3,0.06)};
  return adaptPose(root,['fly']);
}
/** The greased pole, h high, a ham on top. userData.pole turns: the climber stays put and the pole comes round. */
export function greasedPoleModel({h=9}={}){
  const g=new THREE.Group(),turn=new THREE.Group();g.add(turn);
  g.add(lone(b=>{for(let i=0;i<10;i++){const a=i*TAU/10;b.ball(i%2?0xd8b85a:0xe8c86a,Math.cos(a)*1.0,0.18,Math.sin(a)*1.0,0.45,0.2,0.35,10)}b.cyl(0xd8b85a,0,0.1,0,1.0,1.0,0.2,undefined,20)}));
  turn.add(lone(b=>{b.cyl(0xb98a58,0,h/2+0.7,0,0.15,0.13,h+1.4,undefined,18);for(let i=0;i<h;i++){b.ring(i%2?RED:CREAM,0,i+1,0,0.146,0.012,flat())}for(let s=0;s<4;s++){const a=s*Math.PI/2;b.box([RED,BLUE,GOLD,GREEN][s],Math.sin(a)*0.142,h/2+0.6,Math.cos(a)*0.142,0.035,h+0.9,0.012,rot(0,a,0))}}));
  const ham=shape('ham',b=>{b.ball(0xc8604a,0,0.16,0,0.3,0.2,0.21,16);b.ball(0xf0c0a0,-0.24,0.16,0,0.09,0.16,0.17,12);b.bar(CREAM,[0.25,0.18,0],[0.5,0.24,0],0.035);b.ball(CREAM,0.52,0.27,0.02,0.05);b.ball(CREAM,0.52,0.22,-0.02,0.05);b.box(GOLD,0,0.17,0.19,0.16,0.16,0.02,rot(0,0,0.4));b.box(GOLD,0,0.17,0.2,0.16,0.16,0.02)});ham.position.y=h+1.4;turn.add(ham);
  g.add(bulbs(Array.from({length:14},(_,i)=>[Math.cos(i*TAU/14)*0.32,h+1.25,Math.sin(i*TAU/14)*0.32]),0.04));Object.assign(g.userData,{turn,ham,h});return g;
}
/** One streak of grease on a side of the pole, height 1. */
export const greaseModel=()=>shape('grease',b=>{b.ball(0xe8d890,0,0.5,0.137,0.09,0.5,0.03,12);for(const [x,y] of [[-0.05,0.06],[0.03,-0.03],[0.07,0.12]])b.ball(0xf4e8a8,x,y+0.02,0.145,0.026,0.09,0.02,8);b.ball(0xfff8d0,-0.02,0.66,0.162,0.02,0.14,0.008,8)},true);

// ---- bumper cars -----------------------------------------------------------------------------------------------------------------------
/** The arena: a steel floor hw either side of x=0 and `back` deep toward -z, a padded rim, posts and a lit canopy. */
export function bumperArenaModel({hw=4.7,back=11.2}={}){
  const g=new THREE.Group(),H=3.6;
  g.add(lone(b=>{
    b.box(0x39404c,0,0.02,-back/2,hw*2,0.04,back);for(let i=0;i<5;i++)for(let k=0;k<6;k++)b.box((i+k)%2?0x444c5a:0x39404c,-hw+(i+0.5)*hw*0.4,0.043,-(k+0.5)*back/6,hw*0.4-0.03,0.006,back/6-0.03);
    for(const s of [-1,1]){for(let k=0;k<10;k++)b.box(k%2?GOLD:RED,s*(hw+0.13),0.26,-(k+0.5)*back/10,0.26,0.44,back/10+0.01);for(let k=0;k<8;k++)b.box(k%2?GOLD:RED,-hw+(k+0.5)*hw/4,0.26,s<0?-back-0.13:0.13,hw/4+0.01,0.44,0.26)}
    for(const x of [-1,1])for(const z of [0.13,-back/2,-back-0.13]){b.box(CREAM,x*(hw+0.13),H/2,z,0.16,H,0.16);b.ball(GOLD,x*(hw+0.13),H+0.35,z,0.13)}
    b.box(0x7a6a8a,0,H,-back/2,hw*2+0.6,0.08,back+0.6);for(let i=0;i<9;i++)b.box(0x9a8aa8,0,H-0.05,-(i+0.5)*back/9,hw*2,0.03,0.05);for(const z of [0.3,-back-0.3])for(let i=0;i<14;i++)b.box(i%2?RED:CREAM,-hw-0.2+(i+0.5)*(hw*2+0.4)/14,H+0.1,z,(hw*2+0.4)/14+0.005,0.5,0.06);for(const x of [-1,1])for(let i=0;i<14;i++)b.box(i%2?RED:CREAM,x*(hw+0.3),H+0.1,-(i+0.5)*back/14,0.06,0.5,back/14+0.005);
  }));
  const dots=[];for(let i=0;i<=16;i++){dots.push([-hw+i*hw/8,H-0.08,0.2],[-hw+i*hw/8,H-0.08,-back-0.2])}for(let i=1;i<18;i++)for(const s of [-1,1])dots.push([s*(hw+0.2),H-0.08,-i*back/18]);g.add(bulbs(dots,0.05));g.userData.H=H;return g;
}
/** A bumper car, nose toward -z, collision radius about 0.66, a number on three sides. pose(t,{steer}). userData.pole is the pickup that reaches the roof. */
export function bumperCarModel({color=RED}={}){
  const g=new THREE.Group();
  g.add(shape('bumpcar'+color,b=>{
    b.cyl(0x1c1c22,0,0.17,0,0.66,0.66,0.2,undefined,24);b.ring(0x2c2c34,0,0.18,0,0.62,0.09,flat());b.ball(color,0,0.33,-0.18,0.5,0.24,0.42,16);b.ball(color,0,0.34,0.3,0.5,0.3,0.24,16);b.cyl(color,0,0.33,0.02,0.52,0.5,0.24,undefined,22);
    b.ball(0x1a1014,0,0.47,0.06,0.33,0.1,0.27,14);b.ball(0x5a2a20,0,0.52,0.3,0.34,0.24,0.1,12);b.ball(GOLD,0,0.45,-0.5,0.1,0.07,0.06);for(const s of [-1,1]){b.ball(0xfff2c0,s*0.28,0.38,-0.5,0.085,0.085,0.06,10);b.box(CREAM,s*0.36,0.42,-0.12,0.05,0.02,0.5,rot(0.1,0,0))}
    b.bar(DARK,[0,0.36,-0.12],[0,0.62,0.02],0.02);
  },true));
  const wheel=pivot(g,0,0.63,0.03,shape('bumpwheel',b=>{b.ring(DARK,0,0,0,0.13,0.022);b.bar(DARK,[-0.12,0,0],[0.12,0,0],0.014);b.bar(DARK,[0,-0.12,0],[0,0,0],0.014)}));wheel.rotation.x=-0.9;
  const pole=shape('bumppole',b=>{b.bar(STEEL,[0,0.4,0.52],[0,3.45,0.7],0.018,6);b.box(STEEL,0,3.48,0.7,0.16,0.03,0.05)});g.add(pole);
  // they are all number nine
  for(const [x,z,ry] of [[-0.545,0.1,-Math.PI/2],[0.545,0.1,Math.PI/2],[0,0.555,0]]){const m=shape('bumpnumber',b=>{b.cyl(0xfaf4e6,0,0,0,0.15,0.15,0.02,flat(),24);b.ring(DARK,0,0,0.005,0.15,0.012);b.ring(0x14121a,0,0.034,0.014,0.042,0.0145);b.limb(0x14121a,[0.043,0.03,0.014],[0.034,-0.05,0.014],0.0145);b.limb(0x14121a,[0.034,-0.05,0.014],[-0.012,-0.082,0.014],0.0145)});m.position.set(x,z===0.555?0.4:0.37,z);m.rotation.y=ry;g.add(m)}
  Object.assign(g.userData,{pole});g.userData.pose=(t,steer=0)=>{wheel.rotation.z=-steer*1.2};return adaptPose(g,['steer']);
}

// ---- dunk tank --------------------------------------------------------------------------------------------------------------------------
/** A glass tank of water with a seat over it, and a target on a long arm. pose(t,{x,y,drop}): the disc's place, the seat 0 up..1 dropped. userData.seat is where he sits. */
export function dunkTankModel(){
  const g=new THREE.Group(),W=1.7,D=1.3,H=1.35;
  g.add(lone(b=>{
    b.box(BLUE,0,0.12,0,W+0.24,0.24,D+0.24);for(const x of [-1,1])for(const z of [-1,1])b.box(GOLD,x*W/2,H/2+0.2,z*D/2,0.07,H,0.07);b.box(GOLD,0,H+0.22,D/2,W,0.06,0.07);b.box(GOLD,0,H+0.22,-D/2,W,0.06,0.07);for(const x of [-1,1])b.box(GOLD,x*W/2,H+0.22,0,0.07,0.06,D);
    for(const x of [-1,1])b.bar(CREAM,[x*W/2,H,-D/2],[x*W/2,2.95,-D/2],0.035);b.bar(CREAM,[-W/2,2.95,-D/2],[W/2,2.95,-D/2],0.035);for(let i=0;i<9;i++)b.bar(0xd8d8d8,[-W/2+i*W/8,H+0.25,D/2],[-W/2+i*W/8,2.75,D/2],0.007,4);b.bar(0xd8d8d8,[-W/2,2.75,D/2],[W/2,2.75,D/2],0.014);
    b.box(0x24485e,0,(H+0.2)/2,-D/2-0.02,W,H,0.03);
  }));
  const w=water(new THREE.BoxGeometry(W-0.08,H-0.22,D-0.08),0x58c4e8,0.5);w.position.y=(H-0.22)/2+0.26;w.renderOrder=2;g.add(w);
  const seat=new THREE.Group();seat.position.set(0,H+0.42,-D/2+0.1);g.add(seat);seat.add(lone(b=>{b.box(RED,0,0,0.3,0.6,0.05,0.62);b.box(GOLD,0,-0.03,0.6,0.62,0.03,0.03)}));
  const arm=new THREE.Group();g.add(arm);arm.add(shape('dunkarm',b=>{b.cyl(CREAM,0,0,0.05,0.12,0.12,0.03,rot(Math.PI/2,0,0),26);b.ring(RED,0,0,0.066,0.095,0.02);b.cyl(RED,0,0,0.066,0.04,0.04,0.01,rot(Math.PI/2,0,0),18)}));
  const rod=shape('dunkrod',b=>b.bar(STEEL,[0,0,0],[1,0,0],0.018));g.add(rod);const root=new THREE.Vector3(W/2+0.03,1.5,0.1),v=new THREE.Vector3(),X=new THREE.Vector3(1,0,0);
  Object.assign(g.userData,{seat,water:H+0.02,arm});
  g.userData.pose=(t,x=1.4,y=1.9,drop=0)=>{arm.position.set(x,y,0.12);v.copy(arm.position).sub(root);const L=v.length();rod.position.copy(root);rod.quaternion.setFromUnitVectors(X,v.divideScalar(L));rod.scale.set(L,1,1);seat.rotation.x=drop*1.45;w.scale.y=1+sway(t*2.1,0.008)};
  return adaptPose(g,['x','y','drop']);
}

// ---- moles, pies, tin, knives ------------------------------------------------------------------------------------------------------------
/** The mole cabinet: nine holes in rows of three on a tilted deck. userData.deck is the deck's own frame; hole(i) gives {x,z} in it. */
export function moleBoardModel(){
  const g=new THREE.Group(),W=1.9,D=1.15,deck=new THREE.Group();deck.position.set(0,0.92,-0.62);deck.rotation.x=0.24;
  const hole=i=>({x:(i%3-1)*0.58,z:(Math.floor(i/3)-1)*0.36});
  g.add(lone(b=>{b.box(PURPLE,0,0.4,-0.62,W+0.1,0.8,D);b.box(GOLD,0,0.8,-0.05,W+0.12,0.05,0.04);b.box(PURPLE,0,1.55,-1.32,W+0.1,1.3,0.12);b.box(GOLD,0,2.2,-1.32,W+0.16,0.06,0.16);for(let i=0;i<7;i++)b.ball(0x5aa04a,-0.84+i*0.28,1.0,-1.2,0.17,0.12,0.09,10)}));
  deck.add(lone(b=>{b.box(0x5f9a48,0,-0.06,0,W,0.12,D);for(let i=0;i<9;i++){const h=hole(i);b.cyl(0x1a100a,h.x,0.002,h.z,0.15,0.15,0.012,undefined,24);b.ring(0x7a5030,h.x,0.01,h.z,0.158,0.026,flat())}for(let i=0;i<26;i++)b.cyl(0x7ab85a,Math.sin(i*5.1)*0.88,0.015,Math.cos(i*3.3)*0.52,0.012,0.002,0.05,undefined,5)}));g.add(deck);
  if(typeof document!=='undefined'){const s=board(signArt(['WHACK-A-MOLE','THEY STARTED IT'],{bg:PURPLE,w:900,h:300}),W-0.1,0.66);s.position.set(0,1.78,-1.25);g.add(s)}
  g.add(bulbs(frameDots(W+0.02,0.78,0.2,-1.24).map(([x,y,z])=>[x,y+1.78,z]),0.03));Object.assign(g.userData,{deck,hole});return g;
}
/** A mole from the waist up, facing +z. kind: plain, helmet, gold, dodger, boxer. pose(t,{punch}). */
export function moleModel({kind='plain'}={}){
  const g=new THREE.Group(),c=kind==='gold'?0xf0b828:kind==='dodger'?0x6a7ac0:kind==='boxer'?0x9a4a3a:0x7a5238,d=kind==='gold'?0xc88a10:0x5a3a28;
  g.add(shape('mole'+kind,b=>{
    b.ball(c,0,0.08,0,0.115,0.17,0.105,16);b.ball(0xe8c8a0,0,0.06,0.05,0.075,0.11,0.065,12);b.ball(0xf07890,0,0.155,0.12,0.026,0.02,0.02,10);
    for(const s of [-1,1]){b.ball(0xffffff,s*0.04,0.2,0.083,0.024,0.027,0.014,10);b.ball(0x120a08,s*0.036,0.198,0.097,0.012,0.015,0.008,8);b.ball(0xf0d8c0,s*0.012,0.118,0.113,0.011,0.017,0.006,6);for(const y of [0.14,0.16])b.bar(0x2a1a12,[s*0.03,y,0.11],[s*0.1,y+0.012,0.1],0.002,3);if(kind!=='boxer')b.ball(0xf0a8a0,s*0.09,0.07,0.075,0.035,0.022,0.03,8);b.ball(d,s*0.075,0.225,-0.01,0.03,0.03,0.015,8)}
    if(kind==='helmet'){b.ball(0xe0453c,0,0.215,-0.005,0.122,0.085,0.118,14);b.cyl(0xe0453c,0,0.205,0.02,0.145,0.14,0.014,undefined,20);b.box(0xffffff,0,0.262,0,0.03,0.09,0.2)}
    if(kind==='dodger'){b.ring(0x20242e,0,0.2,0,0.106,0.018,flat());b.box(0x20242e,0,0.2,-0.13,0.03,0.02,0.09)}
    if(kind==='gold')for(let i=0;i<5;i++)b.cyl(0xffe070,Math.sin(i*TAU/5)*0.07,0.275,Math.cos(i*TAU/5)*0.07,0.018,0.002,0.06,undefined,6);
    if(kind==='boxer')for(const s of [-1,1])b.box(0x2a1008,s*0.042,0.238,0.09,0.05,0.013,0.012,rot(0,0,s*-0.45));
  },true));
  const gloves=kind==='boxer'?[-1,1].map(s=>{const m=shape('moleglove',b=>{b.ball(0xe02a2a,0,0,0,0.062,0.058,0.066,12);b.cyl(CREAM,0,-0.005,-0.06,0.035,0.035,0.03,rot(Math.PI/2,0,0),10)},true);m.position.set(s*0.12,0.1,0.09);g.add(m);return m}):[];
  g.userData.pose=(t,punch=0)=>{g.children[0].rotation.z=sway(t*7,0.05);gloves.forEach((m,i)=>{const s=i?1:-1;m.position.set(s*0.12*(1-punch*0.6*i),0.1+0.02*Math.sin(t*9+i*3)+punch*0.1*i,0.09+(i?punch*0.75:0));m.scale.setScalar(1+(i?punch*1.6:0))})};
  return adaptPose(g,['punch']);
}
export const moleMalletModel=()=>shape('molemallet',b=>{b.bar(0xf0d060,[0,0,0],[0,0.05,0.62],0.02);b.cyl(RED,0,0,0,0.105,0.105,0.26,undefined,22);for(const s of [-1,1])b.cyl(0xff8a7a,0,s*0.135,0,0.112,0.112,0.03,undefined,22)});
/** The pie-eating table, seats at x = -1.5, -0.5 (yours is 0.5), 1.5. */
export const eatTableModel=()=>lone(b=>{for(let i=0;i<14;i++)b.box(i%2?RED:CREAM,-1.95+i*0.3,0.42,0,0.301,0.8,0.62);b.box(CREAM,0,0.84,0,4.3,0.05,0.78);for(let i=0;i<14;i++)b.cyl(i%2?RED:CREAM,-1.95+i*0.3,0.78,0.395,0.15,0.15,0.012,rot(Math.PI/2,0,0),12)});
/** A blueberry pie, `left` of it (1 whole .. 0 gone) in quarters. */
export const eatPieModel=(quarter=4)=>shape('eatpie'+quarter,b=>{b.cyl(0xb8bec6,0,0.02,0,0.17,0.225,0.04,undefined,24);if(quarter<=0){for(let i=0;i<7;i++)b.ball(0x4a2a7a,Math.sin(i*2.4)*0.11,0.045,Math.cos(i*2.4)*0.11,0.035,0.006,0.028,7);return}
  const a=quarter/4*TAU;const pieGeo=new THREE.CylinderGeometry(0.2,0.185,0.07,Math.max(6,quarter*7),1,false,0,a-0.001);b.add(pieGeo,0x4a2a7a,0,0.065,0);for(let i=0;i<quarter*4;i++){const q=(i+0.5)/(quarter*4)*a;b.ball(0xd8a058,Math.sin(q)*0.2,0.1,Math.cos(q)*0.2,0.036,0.024,0.036,8)}for(let i=0;i<quarter*5;i++){const q=(i*2.399)%a,r=0.05+0.11*((i*0.37)%1);b.ball(i%3?0x5a3a9a:0xe8c080,Math.sin(q)*r,0.104,Math.cos(q)*r,0.03,0.014,0.03,7)}},true);
/** The tin gallery: a painted backdrop, wave boards over the rows, two steel plates and a hooded bell. rows: {y}; steel: [{x,y,r}]; bell {x,y,r}. userData.y0 is the height of y=0. */
export function tinRangeModel({rows,steel,bell}){
  const g=new THREE.Group(),y0=0.95,Z=-2.7;
  g.add(lone(b=>{
    b.box(0x2a5a78,0,y0+0.75,Z-0.3,3.7,2.0,0.06);b.ball(0xf0c860,-1.2,y0+1.42,Z-0.27,0.2,0.2,0.02,18);for(let i=0;i<6;i++)b.ball(0x4f8a4a,-1.7+i*0.68,y0+0.42,Z-0.26,0.5,0.34+0.1*(i%2),0.02,14);
    for(const [q,c,h] of [[rows.duck.y,0x3f8fc8,0.2],[rows.rabbit.y,0x5a9a48,0.2]])for(let i=0;i<13;i++){b.box(c,-1.8+i*0.3,y0+q-0.2,Z+0.08,0.301,h,0.03);b.cyl(c,-1.8+i*0.3,y0+q-0.1,Z+0.08,0.12,0.12,0.03,rot(Math.PI/2,0,0),12)}
    b.box(WOOD,0,y0+0.86,Z-0.12,2.5,0.035,0.12);b.box(DARK,0,y0-0.35,Z+0.06,3.7,0.6,0.1);
    for(const p of steel){const s=p.x<0?1:-1;b.box(STEEL,p.x,y0+p.y,Z+0.2,p.r*1.9,p.r*1.9,0.03,rot(-0.35,s*0.7,0));b.ring(GOLD,p.x,y0+p.y,Z+0.215,p.r*0.32,0.012,rot(-0.35,s*0.7,0));b.bar(DARK,[p.x,y0+p.y-p.r,Z+0.16],[p.x,y0-0.2,Z+0.12],0.03)}
    b.box(DARK,bell.x,y0+bell.y-0.02,Z+0.12,0.44,0.36,0.04);b.box(GOLD,bell.x,y0+bell.y+0.17,Z+0.13,0.48,0.03,0.06);for(const s of [-1,1])b.box(DARK,bell.x+s*0.21,y0+bell.y,Z-0.02,0.03,0.4,0.28);
  }));
  const ring=lone(b=>{b.ball(GOLD,0,0.05,0,0.12,0.1,0.12,16);b.cyl(GOLD,0,0,0,0.15,0.12,0.05,undefined,20)},true);ring.position.set(bell.x,y0+bell.y+0.02,Z-0.08);g.add(ring);
  Object.assign(g.userData,{y0,z:Z,bell:ring});g.userData.pose=(t,ringing=0)=>{ring.rotation.z=Math.sin(t*40)*0.5*ringing};return adaptPose(g,['ring']);
}
/** A flat tin target facing +z, centered. kind: duck, rabbit, plate. Swims toward +x. */
export const tinModel=kind=>shape('tin'+kind,b=>{
  const z=rot(Math.PI/2,0,0);
  if(kind==='duck'){b.ball(0xf0c030,0,-0.01,0,0.105,0.065,0.012,14);b.ball(0xf0c030,0.07,0.075,0,0.045,0.045,0.012,12);b.box(0xf07020,0.128,0.07,0,0.04,0.018,0.012);b.ball(0x1a1010,0.082,0.085,0.012,0.009,0.009,0.004,6);b.ball(0xd89a18,-0.02,0,0.012,0.05,0.028,0.006,10)}
  else if(kind==='rabbit'){b.ball(0xe8dcd0,0,-0.01,0,0.1,0.06,0.012,14);b.ball(0xe8dcd0,-0.075,0.045,0,0.042,0.04,0.012,12);for(const x of [-0.06,-0.03])b.ball(0xe8dcd0,x,0.11,0,0.013,0.05,0.01,8);b.ball(0xffffff,0.1,0.015,0.004,0.026,0.026,0.014,8);b.ball(0x1a1010,-0.09,0.052,0.012,0.008,0.008,0.004,6);b.ball(0xf0a0a8,-0.115,0.04,0.008,0.008,0.007,0.005,6)}
  else{b.cyl(0xffffff,0,0,0,0.08,0.08,0.014,z,22);b.ring(RED,0,0,0.008,0.055,0.01);b.cyl(RED,0,0,0.009,0.022,0.022,0.004,z,14)}
},true);
export const rifleModel=()=>shape('cork-rifle',b=>{b.bar(0x3a3f4a,[0,0,0.1],[0,0,-0.72],0.018,10);b.bar(0x3a3f4a,[0,-0.03,0.05],[0,-0.03,-0.45],0.012,8);b.box(0x8a5a34,0,-0.035,0.12,0.05,0.07,0.34);b.box(0x8a5a34,0,-0.085,0.42,0.045,0.12,0.32,rot(-0.18,0,0));b.box(DARK,0,-0.09,0.58,0.05,0.15,0.03,rot(-0.18,0,0));b.ring(GOLD,0,-0.09,0.14,0.03,0.006,rot(0,Math.PI/2,0));b.box(GOLD,0,0.026,-0.68,0.006,0.024,0.012);for(const s of [-1,1])b.box(0x20242c,s*0.012,0.03,0.02,0.006,0.02,0.012)},true);
/** The knife wheel, radius r, facing +z, its middle at the origin; gold: [[angle, half width]] in radians from the top, clockwise. userData.wheel turns. */
export function knifeWheelModel({r=1.15,gold=[]}={}){
  const g=new THREE.Group(),wheel=new THREE.Group();g.add(wheel);
  g.add(lone(b=>{for(const s of [-1,1])b.bar(0x6a4a2c,[s*0.9,-1.75,-0.5],[s*0.12,0,-0.24],0.07,8);b.box(0x6a4a2c,0,-1.7,-0.45,2.2,0.12,0.5)}));
  wheel.add(lone(b=>{const q=rot(Math.PI/2,0,0);b.cyl(0xc89a5c,0,0,-0.08,r,r,0.14,q,48);b.ring(RED,0,0,0,r,0.05);b.ring(CREAM,0,0,-0.004,r*0.7,0.012);for(let i=0;i<12;i++){const a=i*TAU/12;b.box(i%2?0xb98a4c:0xd8aa6c,Math.sin(a)*r*0.55,Math.cos(a)*r*0.55,-0.006,0.02,r*0.9,0.006,rot(0,0,-a))}
    for(const [a,w] of gold){const s=new THREE.RingGeometry(r*0.62,r*0.95,10,1,Math.PI/2-a-w,w*2);b.add(s.toNonIndexed(),0xf0c030,0,0,0.002)}}));
  g.add(bulbs(Array.from({length:30},(_,i)=>[Math.sin(i*TAU/30)*(r+0.13),Math.cos(i*TAU/30)*(r+0.13),-0.12]),0.035));Object.assign(g.userData,{wheel,r});return g;
}
export const throwingKnifeModel=()=>shape('tknife',b=>{b.box(0xdfe5ec,0,0,-0.09,0.032,0.007,0.17);b.cyl(0xdfe5ec,0,0,-0.2,0.019,0.001,0.06,rot(-Math.PI/2,0,0),4);b.box(GOLD,0,0,0,0.06,0.016,0.014);b.bar(RED,[0,0,0.005],[0,0,0.1],0.013,8);b.ball(GOLD,0,0,0.108,0.016)},true);

// ---- the rest --------------------------------------------------------------------------------------------------------------------------
/** A tall platform scale with a dial. pose(t,{dial}): 0..1. */
export function bigScaleModel(){
  const g=new THREE.Group();g.add(lone(b=>{b.box(DARK,0,0.07,0,0.9,0.14,0.8);b.box(GOLD,0,0.15,0,0.8,0.02,0.7);b.bar(CREAM,[0,0.1,-0.36],[0,1.8,-0.36],0.06,10);b.cyl(RED,0,2.05,-0.36,0.42,0.42,0.14,rot(Math.PI/2,0,0),28);b.ring(GOLD,0,2.05,-0.28,0.42,0.035)}));
  if(typeof document!=='undefined'){const m=new THREE.Mesh(new THREE.CircleGeometry(0.38,30),new THREE.MeshBasicMaterial({map:canvasArt(256,256,(c,w)=>{c.fillStyle='#f6ead0';c.fillRect(0,0,w,w);c.translate(w/2,w/2);for(let i=0;i<24;i++){c.rotate(TAU/24);c.fillStyle='#3a2a20';c.fillRect(-2,-w*0.46,4,i%2?14:26)}c.setTransform(1,0,0,1,0,0);showText(c,'HMM',w/2,w*0.72,34,'#c8282e',{edge:'#f6ead0'})}).tex}));m.position.set(0,2.05,-0.285);g.add(m)}
  const hand=pivot(g,0,2.05,-0.27,shape('scalehand',b=>{b.box(RED,0,0.13,0,0.02,0.3,0.01);b.ball(DARK,0,0,0,0.035)}));g.userData.pose=(t,dial=0)=>{hand.rotation.z=-dial*TAU+sway(t*3,0.05)};return adaptPose(g,['dial']);
}
/** The fortune teller's table: a fringed cloth, cards, candles and a crystal ball. pose(t,{glow}): 0..1. */
export function crystalTableModel(){
  const g=new THREE.Group();
  g.add(lone(b=>{b.cyl(0x3a1a5a,0,0.42,0,0.78,0.6,0.84,undefined,26);b.cyl(0x5a2a8a,0,0.85,0,0.64,0.64,0.03,undefined,28);for(let i=0;i<24;i++){const a=i*TAU/24;b.ball(GOLD,Math.sin(a)*0.65,0.8,Math.cos(a)*0.65,0.018,0.04,0.018,6)}b.cyl(GOLD,0,0.9,0,0.15,0.1,0.07,undefined,18);
    for(const [x,z,h] of [[-0.42,0.1,0.16],[-0.36,-0.2,0.1],[0.44,-0.1,0.13]])b.cyl(CREAM,x,0.87+h/2,z,0.03,0.028,h,undefined,10);for(let i=0;i<4;i++)b.box(i%2?0xf2e8d0:0xc8282e,0.2+i*0.07,0.872+i*0.003,0.36-i*0.03,0.1,0.004,0.15,rot(0,0.4-i*0.25,0))}));
  const ball=new THREE.Mesh(new THREE.SphereGeometry(0.17,28,20),new THREE.MeshStandardMaterial({color:0xbfd8ff,roughness:0.05,metalness:0.1,transparent:true,opacity:0.42}));ball.position.y=1.09;ball.renderOrder=3;g.add(ball);
  const mist=[0,1,2].map(i=>{const m=new THREE.Mesh(new THREE.IcosahedronGeometry(0.085-i*0.015,2),glow({color:[0xb070ff,0x60c0ff,0xffa0e0][i],transparent:true,opacity:0.5,blending:THREE.AdditiveBlending,depthWrite:false,unique:true}));m.position.y=1.09;g.add(m);return m});
  const flames=[[-0.42,1.06,0.1],[-0.36,1.0,-0.2],[0.44,1.03,-0.1]].map(p=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.016,8,6).scale(1,2.2,1),glow({color:new THREE.Color(3,1.7,0.5)}));m.position.set(...p);g.add(m);return m});
  g.userData.pose=(t,k=0)=>{mist.forEach((m,i)=>{m.position.set(Math.sin(t*(0.8+k*3)+i*2.1)*0.06,1.09+Math.cos(t*(0.9+k*2)+i)*0.045,Math.cos(t*(0.7+k*3)+i*2.1)*0.06);m.material.opacity=0.22+0.6*k;m.scale.setScalar(0.8+0.7*k)});flames.forEach((f,i)=>f.scale.set(1,1+0.25*Math.sin(t*13+i*2),1))};
  return adaptPose(g,['glow']);
}
/** The hall of mirrors from outside: a crooked front with wavy glass and a dark way in. */
export function mirrorHallModel({w=5.6,d=5.6,h=3.4}={}){
  const g=new THREE.Group();
  g.add(lone(b=>{b.box(0x2a2050,0,h/2,-d/2,w-0.06,h,d-0.06);for(const s of [-1,1])for(let i=0;i<12;i++)b.box(i%2?0x6a4ac0:0x2f8ab0,s*w/2,h/2+0.05,-(i+0.5)*d/12,0.06,h+0.1,d/12+0.003);for(let i=0;i<11;i++)b.box(i%2?0x6a4ac0:0x2f8ab0,-w/2+(i+0.5)*w/11,h/2+0.05,-d,w/11+0.003,h+0.1,0.06);b.box(GOLD,0,h+0.1,-d/2,w+0.14,0.07,d+0.1);for(let i=0;i<11;i++)b.box(i%2?0x6a4ac0:0x2f8ab0,-w/2+(i+0.5)*w/11,h/2+0.1*Math.sin(i*1.3),0.03,w/11+0.003,h+0.35*Math.cos(i*1.1),0.06);b.box(0x07050f,0,1.15,0.075,1.2,2.3,0.03);for(const s of [-1,1])b.bar(GOLD,[s*0.64,0,0.1],[s*0.64,2.3,0.1],0.05);b.bar(GOLD,[-0.64,2.3,0.1],[0.64,2.3,0.1],0.05)}));
  const M=new THREE.MeshStandardMaterial({color:0xd8e6f4,roughness:0.08,metalness:0.95,side:THREE.DoubleSide});
  for(const s of [-1,1]){const p=new THREE.PlaneGeometry(1.25,2.2,10,18),q=p.attributes.position;for(let i=0;i<q.count;i++)q.setZ(i,0.09*Math.sin(q.getY(i)*3.2+s)+0.05*Math.cos(q.getX(i)*4));p.computeVertexNormals();const m=new THREE.Mesh(p,M);m.position.set(s*1.75,1.35,0.18);g.add(m);g.add(bulbs(frameDots(1.35,2.3,0.23,0.12).map(([x,y,z])=>[x+s*1.75,y+1.35,z]),0.035))}
  if(typeof document!=='undefined'){const m=board(signArt(['HALL OF MIRRORS','ONE OF THEM IS YOU'],{bg:0x3a2a80,w:1100,h:300}),4.4,1.15);m.position.set(0,h+0.72,0.12);g.add(m)}
  g.add(lone(b=>b.box(DARK,0,h+0.72,0.05,4.6,1.35,0.08)));g.add(bulbs(frameDots(4.5,1.26,0.24,0.14).map(([x,y,z])=>[x,y+h+0.72,z]),0.045));return g;
}
/** A chunk of moon on its way down: rock with fire round it (flying along -z), radius 1. */
export function meteorModel(){
  const g=new THREE.Group(),rock=lone(b=>{const q=new THREE.IcosahedronGeometry(1,1),p=q.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=0.82+0.3*Math.abs(Math.sin(x*3.1+y*5.3+z*2.7));p.setXYZ(i,x*k,y*k,z*k)}q.computeVertexNormals();b.add(q,0xb8b0a0);for(let i=0;i<7;i++)b.ball(0x7a7268,Math.sin(i*2.4)*0.8,Math.cos(i*1.9)*0.7,Math.sin(i*1.3+1)*0.75,0.2,0.2,0.2,8)});g.add(rock);
  const tails=[[0xfff0c0,0.9,3.4],[0xffa030,1.25,6.4],[0xff4a18,1.6,10]].map(([c,r,l])=>{const m=new THREE.Mesh(new THREE.ConeGeometry(r,l,18,1,true).rotateX(Math.PI/2).translate(0,0,l/2-0.4),glow({color:c,transparent:true,opacity:0.42,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,unique:true}));g.add(m);return m});
  g.userData.tails=tails;g.userData.pose=(t,fire=1)=>{rock.rotation.set(t*2.1,t*1.3,0);tails.forEach((m,i)=>{m.visible=fire>0.02;m.scale.set(fire,fire,fire*(0.85+0.2*Math.sin(t*(21+i*7))))})};
  return adaptPose(g,['fire']);
}
export const craterModel=()=>shape('crater',b=>{b.cyl(0x2a1c16,0,0.012,0,1,1,0.012,undefined,26);b.cyl(0x120a08,0,0.02,0,0.62,0.62,0.01,undefined,22);for(let i=0;i<15;i++){const a=i*TAU/15,r=0.98+0.12*((i*7)%3);b.ball(i%2?0x6a4a34:0x8a6a48,Math.cos(a)*r,0.03,Math.sin(a)*r,0.2+0.05*(i%3),0.12+0.05*(i%2),0.18,8)}});

// ---- the wingsuit -------------------------------------------------------------------------------------------------------------------------
const sail=(pts,tris,colors)=>{const pos=[],col=[],c=new THREE.Color();tris.forEach((t,i)=>{c.setHex(colors[i%colors.length]);for(const k of t){pos.push(...pts[k]);col.push(c.r,c.g,c.b)}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return new THREE.Mesh(g,painted({roughness:0.7,side:THREE.DoubleSide}))};
/** What you see of your own wingsuit, held to the camera at the origin looking -z: two arms and the cloth behind them. pose(t,{wind,bank,fold}): fold 1 tucks it away. */
export function wingsuitArmsModel(){
  const g=new THREE.Group(),arms=[-1,1].map(s=>{const a=new THREE.Group();a.position.set(s*0.26,-0.36,0.12);g.add(a);
    a.add(shape('suitarm'+s,b=>{b.limb(RED,[0,0,0],[s*0.26,0.06,-0.46],0.062);b.limb(RED,[s*0.26,0.06,-0.46],[s*0.52,0.11,-0.88],0.05);b.limb(GOLD,[s*0.505,0.107,-0.86],[s*0.54,0.114,-0.91],0.054);}));
    const hand=classicHandModel({pose:'open',side:-s,skin:0x2a2430,sleeve:null,glove:true,scale:1.15});hand.position.set(s*0.545,0.112,-0.915);hand.quaternion.copy(rot(0,Math.PI/2-s*0.42,0));a.add(hand);
    const cloth=sail([[0,0,0],[s*0.27,0.05,-0.44],[s*0.54,0.1,-0.88],[s*1.1,0.0,-0.1],[s*0.62,-0.05,0.35],[s*0.1,-0.1,0.5]],[[0,1,4],[0,4,5],[1,2,3],[1,3,4]],[BLUE,0x1d4a80,GOLD,BLUE]);a.add(cloth);return a});
  g.userData.pose=(t,wind=1,bank=0,fold=0)=>{arms.forEach((a,i)=>{const s=i?1:-1;a.rotation.set(sway(t*23+i,0.012*wind)-fold*0.5,sway(t*17+i*2,0.012*wind)-s*fold*1.1,s*(0.06+0.02*Math.sin(t*2.1))-bank*0.25+sway(t*31+i,0.01*wind),'YXZ');a.position.y=-0.36-0.5*fold})};
  return adaptPose(g,['wind','bank','fold']);
}
/** The cloth of a wingsuit on somebody else, laid along +y (feet at 0, shoulders at 1.4) with the back toward +z. */
export const wingsuitClothModel=()=>{const g=sail([[0,1.42,0.02],[-0.86,1.5,0],[-0.3,0.72,0.03],[0.86,1.5,0],[0.3,0.72,0.03],[0,0.8,0.05],[-0.34,0.02,0],[0.34,0.02,0]],[[0,2,1],[0,3,4],[0,5,2],[0,4,5],[2,5,6],[4,7,5],[5,7,6]],[BLUE,BLUE,0x1d4a80,0x1d4a80,GOLD,GOLD,RED]);return g};
/** An open parachute over somebody whose shoulders are at the origin. pose(t,{open}): 0 a bundle .. 1 full. */
export function parachuteModel(){
  const g=new THREE.Group(),can=new THREE.Group(),N=11,top=4.6,W=3.7;g.add(can);
  const pts=[],tris=[];for(let i=0;i<=N;i++){const a=(i/N-0.5)*1.9,x=Math.sin(a)*W,y=top+Math.cos(a)*1.9-1.9;pts.push([x,y,-1.0],[x,y+0.34,-0.45],[x,y+0.1,1.05])}for(let i=0;i<N;i++){const k=i*3;tris.push([k,k+3,k+1],[k+1,k+3,k+4],[k+1,k+4,k+2],[k+2,k+4,k+5])}
  const colors=[];for(let i=0;i<N;i++){const c=[RED,CREAM][i%2];colors.push(c,c,c,c)}can.add(sail(pts,tris,colors));
  can.add(shape('chutelines',b=>{for(let i=0;i<=N;i+=1)for(const k of [0,2]){const p=pts[i*3+k];b.bar(0xd8d0c0,[p[0],p[1],p[2]],[Math.sign(p[0]||1)*0.34,0.62,0.02],0.007,3)}for(const s of [-1,1])b.bar(0x3a3440,[s*0.34,0.62,0.02],[s*0.26,0,0.1],0.007,5)}));
  g.userData.pose=(t,open=1)=>{const k=Math.min(1,open);can.scale.set(0.12+0.88*k*(1+0.06*Math.sin(t*3)),0.5+0.5*k,0.2+0.8*k);can.rotation.set(sway(t*1.3,0.04),0,sway(t*1.1,0.05))};
  return adaptPose(g,['open']);
}
/** The landing target: rings on the grass, r across from the middle, and four flags. */
export const bullseyeModel=(r=6)=>lone(b=>{for(const [k,c,h] of [[r,CREAM,0.02],[r*0.78,RED,0.03],[r*0.567,CREAM,0.04],[r*0.4,RED,0.05],[r*0.267,GOLD,0.06]])b.cyl(c,0,h/2,0,k,k,h,undefined,44);for(let i=0;i<4;i++){const a=i*Math.PI/2+0.78,x=Math.cos(a)*r,z=Math.sin(a)*r;b.bar(CREAM,[x,0,z],[x,1.9,z],0.035,6);b.box(i%2?BLUE:GOLD,x+0.33,1.66,z,0.66,0.42,0.02)}});
/** A hoop hung in the sky from two balloons, radius r, seen from +z. pose(t,{got}): got 1 once it has been flown through. */
export function flightHoopModel({r=3.1}={}){
  const g=new THREE.Group(),n=24;g.add(shape('flighthoop',b=>{for(let i=0;i<n;i++)b.ring(i%2?GOLD:RED,0,0,0,r,0.15,rot(0,0,i*TAU/n),TAU/n+0.02);for(const s of [-1,1]){b.bar(0xe8e0d0,[s*r*0.7,r*0.72,0],[s*r*0.8,r+1.5,0],0.02,4);b.ball(s>0?PINK:BLUE,s*r*0.8,r+2.2,0,0.62,0.76,0.62,14)}}));
  const lights=bulbs(Array.from({length:32},(_,i)=>[Math.cos(i*TAU/32)*r,Math.sin(i*TAU/32)*r,0.17]),0.08);g.add(lights);
  g.userData.pose=(t,got=0)=>{g.rotation.z=sway(t*0.8,0.04);lights.visible=!got;g.scale.setScalar(got?Math.max(0.001,1+got*0.7):1);};return adaptPose(g,['got']);
}
