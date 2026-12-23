// Keep Siege models (src/keep-siege.js places and drives them): the attacker's ember imps (grunt, runner, brute), the defender's blue
// keep guards, the two heroes' blades, the arrow and cannon towers, the spikes and the buildings at each end of the road. The other
// units are in siege-foes.js, the other towers, traps and props in siege-works.js; both are re-exported here. Shared parts: siege-kit.js.
// Built from the primitive batcher (src/lib/batch.js): merged, vertex-colored parts, with limbs on their own pivots. Feet at y=0, meters.
// Soldiers: pose(t,{speed,state,attack,fallen}). Towers: pose(t,{aim,attack,fallen}) and userData.setLevel(1..3). Traps: pose(t,{attack,spent}).
import * as THREE from 'three';
import {painted} from '../lib/materials.js';
import {adaptPose,sway} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {EMBER,SOOT,HORN,HIDE,IRON,EMBEREYE,BLUE,PALEBLUE,STEEL,GOLD,FACE,LEATHER,STONE,STONED,TIMBER,DARK,
  eyes,shiny,turn,part,pivot,soldier,impBody,impEyes,impLeg,impArm,tower,towerBase} from './siege-kit.js';
export * from './siege-foes.js';
export * from './siege-works.js';

// ---- soldiers ------------------------------------------------------------------------------------------------------------
function imp(key,{h,w,horn,club}){
  const s=h,leg=0.3*s,o={s,w,horn,leg};
  return soldier(key,{legY:leg,hipX:0.11*w,shoulderX:0.24*w,shoulderY:0.3*s,stride:0.7,lean:0.16},
    b=>impBody(b,o), b=>impEyes(b,o), b=>impLeg(b,o), b=>impArm(b,o),
    b=>{
      impArm(b,o);
      b.pipe(0x4b3222,[0,-0.32*s,0],[0,-0.32*s,0.3*club],0.03*w);
      b.ellipsoid(IRON,0,-0.32*s,0.34*club,0.08*club,0.08*club,0.1*club);
      for(const x of [-1,1])b.cone(HORN,x*0.09*club,-0.32*s,0.34*club,0.025,0.08,0.025,turn(0,0,-x*TAU/4));
    });
}
export const siegeGruntModel=()=>imp('siege-grunt',{h:1.05,w:1,horn:1,club:1});
export const siegeRunnerModel=()=>imp('siege-runner',{h:0.95,w:0.74,horn:1.35,club:0.7});
export const siegeBruteModel=()=>imp('siege-brute',{h:1.45,w:1.75,horn:0.8,club:1.5});

export function siegeGuardModel(){
  return soldier('siege-guard',{legY:0.46,hipX:0.11,shoulderX:0.25,shoulderY:0.36,stride:0.6},
    b=>{
      b.box(BLUE,0,0.2,0,0.36,0.42,0.23);
      b.box(STEEL,0,0.27,0.12,0.28,0.25,0.03);
      b.box(GOLD,0,0.28,0.14,0.05,0.15,0.02);b.box(GOLD,0,0.3,0.14,0.13,0.04,0.02);
      b.box(LEATHER,0,0.01,0,0.38,0.07,0.25);
      b.ellipsoid(FACE,0,0.54,0.01,0.11,0.12,0.11);
      b.ellipsoid(STEEL,0,0.62,0,0.14,0.1,0.14);
      b.box(STEEL,0,0.57,0,0.3,0.035,0.3);
      b.box(PALEBLUE,0,0.72,-0.01,0.035,0.09,0.17);
      for(const x of [-0.25,0.25])b.ellipsoid(STEEL,x,0.38,0,0.1,0.08,0.11);
    },
    b=>{for(const x of [-0.04,0.04])b.ellipsoid(0x26364f,x,0.55,0.115,0.015,0.018,0.008)},
    b=>{b.pipe(0x2d3346,[0,0,0],[0,-0.4,0],0.07);b.box(LEATHER,0,-0.42,0.04,0.14,0.09,0.22)},
    b=>{
      b.pipe(BLUE,[0,0,0],[0,-0.36,0.04],0.06);b.ellipsoid(FACE,0,-0.39,0.05,0.05,0.05,0.05);
      b.box(BLUE,-0.075,-0.27,0.09,0.05,0.38,0.3);b.box(GOLD,-0.105,-0.27,0.09,0.015,0.1,0.1);
    },
    b=>{
      b.pipe(BLUE,[0,0,0],[0,-0.36,0.04],0.06);b.ellipsoid(FACE,0,-0.39,0.05,0.05,0.05,0.05);
      b.box(GOLD,0,-0.39,0.11,0.18,0.04,0.04);b.box(STEEL,0,-0.39,0.34,0.05,0.025,0.44);
    });
}

// ---- the heroes' blades: grip at the origin, the blade up +y ----------------------------------------------------------------
function blade(key,paint){const root=new THREE.Group();root.add(part(key,paint,shiny()));return root}
export const siegeSwordModel=()=>blade('siege-sword',b=>{
  b.pipe(LEATHER,[0,-0.12,0],[0,0.1,0],0.028);b.ellipsoid(GOLD,0,-0.14,0,0.04,0.04,0.04);
  b.box(GOLD,0,0.11,0,0.24,0.035,0.06);b.box(0xdfe6ee,0,0.45,0,0.085,0.66,0.022);
  b.cone(0xdfe6ee,0,0.84,0,0.043,0.13,0.012);b.box(PALEBLUE,0,0.42,0,0.016,0.56,0.03);
});
export const siegeCleaverModel=()=>blade('siege-cleaver',b=>{
  b.pipe(0x35241a,[0,-0.14,0],[0,0.42,0],0.032);b.box(0x6d737f,0,0.55,0.07,0.04,0.34,0.22);
  b.box(0xd5dae2,0,0.55,0.19,0.018,0.36,0.04);b.cone(0x8d929c,0,0.79,0,0.035,0.16,0.035);
  for(const y of [0.0,0.14])b.pipe(EMBER,[0,y,0],[0,y+0.05,0],0.038);
});

// ---- towers and traps ------------------------------------------------------------------------------------------------------
export const siegeArrowTowerModel=()=>tower('siege-arrow',{h:1.9,r:0.5},
  b=>{towerBase(b,1.9,0.5);for(const x of [-0.5,0.5])for(const z of [-0.5,0.5])b.box(TIMBER,x,2.13,z,0.13,0.34,0.13);b.box(DARK,0,0.9,0.66,0.1,0.34,0.04)},
  b=>{b.pipe(TIMBER,[0,0,0],[0,0.42,0],0.07);b.box(TIMBER,0,0.47,0.1,0.13,0.11,0.74);
    for(const x of [-1,1])b.pipe(DARK,[0,0.49,0.42],[x*0.45,0.49,0.22],0.035);
    b.pipe(0xd8d2c0,[-0.45,0.49,0.22],[0.45,0.49,0.22],0.008);b.cone(STEEL,0,0.55,0.55,0.035,0.18,0.035,turn(TAU/4))});
export const siegeCannonModel=()=>tower('siege-cannon',{h:1.15,r:0.66},
  b=>{towerBase(b,1.15,0.66);for(let i=0;i<8;i+=2){const a=i/8*TAU;b.box(STONE,Math.sin(a)*0.68,1.36,Math.cos(a)*0.68,0.3,0.24,0.2,a)}},
  b=>{b.box(TIMBER,0,0.2,0,0.5,0.22,0.56);b.pipe(DARK,[0,0.4,-0.32],[0,0.46,0.66],0.19);b.pipe(IRON,[0,0.455,0.58],[0,0.463,0.72],0.23);
    b.ellipsoid(IRON,0,0.4,-0.34,0.2,0.2,0.2);for(const x of [-0.31,0.31])b.pipe(TIMBER,[x-0.05,0.2,0],[x+0.05,0.2,0],0.24)});
export function siegeSpikesModel(){
  const root=new THREE.Group();
  root.add(part('siege-spikes:plate',b=>{b.box(DARK,0,0.025,0,1.6,0.05,1.6);for(const x of [-0.82,0.82])b.box(IRON,x,0.05,0,0.08,0.08,1.7)}));
  const spikes=pivot(root,0,0,0,part('siege-spikes:points',b=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++)b.cone(STEEL,-0.57+i*0.38,0.18,-0.57+j*0.38,0.055,0.3,0.055)},painted({roughness:0.35,metalness:0.6,flatShading:true})));
  root.userData.pose=(t,attack=0,spent=0)=>{spikes.scale.y=(0.7+attack*0.8)*(1-spent*0.8)};
  return adaptPose(root,['attack','spent']);
}

// ---- the two ends of the road ----------------------------------------------------------------------------------------------
// The keep faces -x (down the road). About 6 m wide and 6.5 m tall; its flag waves with pose(t).
export function siegeKeepModel(){
  const root=new THREE.Group();
  root.add(part('siege-keep:stone',b=>{
    b.box(STONE,0.6,2,0,3.2,4,4.6);
    for(let i=-2;i<=2;i++)for(const x of [-0.95,2.15])b.box(STONED,x,4.2,i*1.05,0.3,0.42,0.55);
    for(const z of [-2.55,2.55])for(const x of [-0.9,2.1]){b.pipe(STONED,[x,0,z],[x,4.9,z],0.62);b.pipe(STONE,[x,4.9,z],[x,5.2,z],0.74);b.cone(BLUE,x,5.85,z,0.82,1.3,0.82)}
    b.box(DARK,-1.02,0.95,0,0.08,1.9,1.5);b.pipe(DARK,[-1.06,1.9,0],[-0.98,1.9,0],0.75);
    for(const z of [-0.45,0,0.45])b.box(IRON,-1.09,1.05,z,0.05,2.05,0.07);
    for(const z of [-1.55,1.55])b.box(0x1a2130,-1.02,3.0,z,0.06,0.7,0.34);
    b.pipe(TIMBER,[0.6,4,0],[0.6,7,0],0.06);
  }));
  const flag=pivot(root,0.6,6.6,0,part('siege-keep:flag',b=>{b.box(BLUE,0,0,0.6,0.03,0.66,1.15);b.box(GOLD,0,0,0.6,0.05,0.14,1.15)}));
  root.userData.pose=t=>{flag.rotation.y=sway(t,0.22,1.7)};
  return adaptPose(root,[]);
}
export function siegeBarracksModel(){
  const root=new THREE.Group();
  root.add(part('siege-barracks',b=>{
    b.box(TIMBER,0,0.85,0,2,1.7,1.6);for(const x of [-1,1])b.box(BLUE,x*0.56,1.98,0,1.28,0.12,1.9,new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,-x*0.5)));
    b.box(DARK,0,0.65,-0.82,0.66,1.3,0.06);for(const x of [-0.95,0.95])for(const z of [-0.8,0.8])b.box(DARK,x,0.85,z,0.14,1.7,0.14);
    b.box(TIMBER,0.72,0.5,-1.02,0.08,1,0.08);b.pipe(STEEL,[0.62,0.3,-1.02],[0.84,1.45,-1.02],0.025);b.pipe(STEEL,[0.84,0.3,-1.02],[0.62,1.45,-1.02],0.025);
  }));
  return root;
}
export function siegeTentModel(){
  const root=new THREE.Group();
  root.add(part('siege-tent',b=>{
    b.cone(HIDE,0,1.3,0,1.8,2.6,1.8);b.cone(SOOT,0,2.25,0,0.66,0.95,0.66);
    b.box(0x0d0909,0,0.56,-1.285,0.66,1.24,0.05,turn(0.557,0,0));b.pipe(TIMBER,[0,2.3,0],[0,3.3,0],0.04);b.box(EMBER,0.3,3.1,0,0.56,0.32,0.03);
    for(let i=0;i<6;i++){const a=i/6*TAU+0.4;b.cone(HORN,Math.sin(a)*1.78,0.2,Math.cos(a)*1.78,0.06,0.4,0.06)}
  }));
  return root;
}
// The imps' war gate over the start of the road: it spans the road along z.
export function siegeGateModel(){
  const root=new THREE.Group();
  root.add(part('siege-gate',b=>{
    for(const z of [-1.7,1.7]){b.pipe(TIMBER,[0,0,z],[0,3,z],0.2);b.cone(SOOT,0,3.25,z,0.28,0.5,0.28)}
    b.box(TIMBER,0,2.7,0,0.24,0.26,3.9);b.box(HIDE,0,2.25,0,0.06,0.65,1.6);
    for(const z of [-0.6,0,0.6])b.cone(HORN,0,3.0,z,0.09,0.36,0.09);
  }));
  root.add(part('siege-gate:eyes',b=>{for(const z of [-0.25,0.25])b.ellipsoid(EMBEREYE,0.05,2.3,z,0.03,0.09,0.11)},eyes()));
  return root;
}
