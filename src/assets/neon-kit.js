// The Neon Run's models: the aliens that spring up beside the track, the stranded astronaut, the saucer, the cart and its blaster, and what grows
// and stands along the way. Everything is painted in fluorescent colors that glow under black light. Bases at y=0, fronts face +z, meters.
import * as THREE from 'three';
import {adaptPose,sway} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {shape,rot} from './carnival-kit.js';

export const NEON_INK={pink:0xff3ad6,cyan:0x2af0ff,lime:0xb6ff2a,amber:0xffa22a,violet:0x8a5aff,green:0x39ff6e,white:0xf4f6ff};
const {pink,cyan,lime,amber,violet,green,white}=NEON_INK,INK=0x06030c,NAVY=0x1a1438;
const made=new Map();
/** Fluorescent paint: vertex colors that give off some light of their own, more round the edges. glow 0..2. */
export function blacklight(glow=0.55,{roughness=0.42,metalness=0.05,rim=1.1}={}){
  const key=[glow,roughness,metalness,rim].join();if(made.has(key))return made.get(key);
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness,metalness}),u={uGlow:{value:glow}};
  m.onBeforeCompile=s=>{s.uniforms.uGlow=u.uGlow;s.fragmentShader='uniform float uGlow;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    {float e=1.-abs(dot(normalize(normal),normalize(vViewPosition)));totalEmissiveRadiance+=vColor.rgb*uGlow*(.55+${rim.toFixed(2)}*e*e*e);}`)};
  m.customProgramCacheKey=()=>'blacklight'+rim;m.userData.glow=u.uGlow;made.set(key,m);return m;
}
const lit=(key,paint,glow,o)=>{const m=shape('neon:'+key,paint);m.material=blacklight(glow,o);return m};

// ---- the ones to shoot, 1.6 m or so ---------------------------------------------------------------------------------------------------
const eye=(b,x,y,z,r,c=0xffffff,p=INK)=>{b.ball(c,x,y,z,r,r,r*0.7,14);b.ball(p,x,y,z+r*0.52,r*0.55,r*0.62,r*0.34,10);b.ball(white,x+r*0.2,y+r*0.26,z+r*0.78,r*0.15,r*0.15,r*0.1,6)};
const ALIENS=[
  b=>{   // the tall gray one, arms up
    b.ball(green,0,1.2,0,0.33,0.38,0.29,20);b.ball(0x1fae4a,0,1.42,-0.03,0.25,0.2,0.23,14);b.cyl(green,0,0.84,0,0.055,0.05,0.16,undefined,12);b.ball(green,0,0.62,0,0.16,0.22,0.12,14);b.ball(lime,0,0.58,0.06,0.09,0.14,0.08,12);
    for(const s of [-1,1]){b.ball(INK,s*0.14,1.18,0.215,0.105,0.07,0.075,14);b.ball(white,s*0.175,1.205,0.28,0.02,0.018,0.012,6);b.limb(green,[s*0.13,0.74,0],[s*0.34,0.9,0.05],0.04);b.limb(green,[s*0.34,0.9,0.05],[s*0.4,1.2,0.08],0.034);for(let i=0;i<3;i++)b.limb(lime,[s*0.4,1.2,0.08],[s*(0.36+i*0.05),1.32,0.1],0.016);b.limb(green,[s*0.07,0.46,0],[s*0.1,0.06,0.02],0.048);b.ball(0x1fae4a,s*0.1,0.04,0.07,0.07,0.04,0.12,10)}
    b.ball(INK,0,1.0,0.255,0.05,0.014,0.02,8)},
  b=>{   // the octopus
    b.ball(pink,0,1.08,0,0.4,0.44,0.36,22);b.ball(0xb01a9a,0,1.32,-0.08,0.3,0.24,0.28,14);for(let i=0;i<9;i++){const a=i*2.4;b.ball(0xffb0f0,Math.sin(a)*0.3,1.26+0.13*Math.cos(i*1.7),Math.cos(a)*0.28,0.05,0.05,0.04,8)}
    for(let i=0;i<8;i++){const a=i*TAU/8+0.2,p=[[0.24,0.8],[0.42,0.5],[0.5,0.2],[0.66,0.07],[0.78,0.2]].map(([r,y])=>[Math.sin(a)*r,y,Math.cos(a)*r*0.8]);for(let k=0;k<4;k++)b.limb(k%2?0xff7ae8:pink,p[k],p[k+1],0.085-k*0.016);b.ball(cyan,...p[4],0.035)}
    eye(b,-0.17,1.08,0.3,0.11,0xffef3a);eye(b,0.17,1.08,0.3,0.11,0xffef3a);eye(b,0,1.3,0.29,0.08,0xffef3a);b.ball(INK,0,0.86,0.32,0.11,0.045,0.04,12);for(const x of [-0.04,0.04])b.cyl(white,x,0.875,0.352,0.014,0.003,0.04,rot(Math.PI,0,0),5)},
  b=>{   // one big eye and a grin
    b.ball(lime,0,0.66,0,0.5,0.58,0.42,22);b.ball(0x6ec010,0,0.3,-0.02,0.52,0.3,0.44,16);for(let i=0;i<10;i++){const a=2.2+i*0.42;b.ball(0x5aa80a,Math.sin(a)*0.42,0.5+0.36*((i*7%5)/5),Math.cos(a)*0.34,0.08,0.08,0.06,8)}
    eye(b,0,0.86,0.34,0.22,0xffffff,0xe0142a);b.ball(INK,0,0.86,0.5,0.055,0.075,0.035,10);b.ball(INK,0,0.42,0.38,0.25,0.12,0.07,14);for(let i=0;i<6;i++)for(const s of [1,-1])b.cyl(white,-0.17+i*0.068,0.42+s*(0.085-0.014*Math.abs(i-2.5)),0.44,0.022,0.004,0.065,rot(s>0?Math.PI:0,0,0),5);
    b.limb(lime,[0,1.18,0],[0.08,1.46,0],0.025);b.ball(amber,0.09,1.52,0,0.075);for(const s of [-1,1]){b.limb(lime,[s*0.42,0.66,0.1],[s*0.62,0.84,0.18],0.055);b.ball(lime,s*0.64,0.89,0.19,0.08);b.ball(0x6ec010,s*0.24,0.05,0.14,0.18,0.07,0.22,10)}},
  b=>{   // the bug
    b.ball(cyan,0,1.26,0.04,0.24,0.2,0.22,18);b.ball(cyan,0,0.94,0,0.17,0.17,0.15,14);b.ball(0x1a8ad8,0,0.52,-0.05,0.25,0.38,0.24,18);for(let i=0;i<4;i++)b.ring(i%2?violet:0x0a2a6a,0,0.3+i*0.145,-0.05,0.245-0.035*Math.abs(i-1.3),0.028,rot(Math.PI/2,0,0));
    for(const s of [-1,1]){b.ball(0xff2a5a,s*0.15,1.31,0.17,0.11,0.13,0.085,14);b.ball(white,s*0.17,1.35,0.245,0.026,0.026,0.012,6);b.limb(cyan,[s*0.07,1.42,0.05],[s*0.2,1.68,0.12],0.015);b.ball(pink,s*0.21,1.7,0.125,0.036);b.limb(white,[s*0.05,1.12,0.2],[s*0.1,1.03,0.28],0.022);b.limb(white,[s*0.1,1.03,0.28],[s*0.025,0.98,0.32],0.015);
      for(const [y,u] of [[1.0,0.34],[0.8,0.06]]){b.limb(cyan,[s*0.14,y,0],[s*0.4,y+u*0.5,0.12],0.034);b.limb(cyan,[s*0.4,y+u*0.5,0.12],[s*0.52,y+u,0.24],0.026);b.ball(lime,s*0.53,y+u+0.03,0.25,0.045)}b.limb(0x1a8ad8,[s*0.12,0.24,0],[s*0.26,0.03,0.08],0.045);b.ball(0xc0fbff,s*0.26,0.9,-0.17,0.05,0.42,0.16,10)}},
];
/** One of the four aliens. pose(t,{phase}) */
export function neonAlienModel({kind=0}={}){
  const g=new THREE.Group(),m=lit('alien'+(kind&3),ALIENS[kind&3],0.62);g.add(m);
  g.userData.pose=(t,phase=0)=>{m.rotation.set(0,sway(t*2.1+phase,0.16),sway(t*3.3+phase,0.07));m.scale.set(1+sway(t*6.6+phase,0.02),1-sway(t*6.6+phase,0.03),1)};
  return adaptPose(g,['phase']);
}
/** A stranded astronaut, waving. A friend: a soft white light and no teeth. pose(t,{phase}) */
export function neonAstronautModel(){
  const g=new THREE.Group(),body=lit('astro',b=>{
    b.ball(white,0,1.24,0,0.25,0.25,0.24,20);b.ball(amber,0,1.25,0.1,0.19,0.165,0.165,16);b.ball(0xffe9b0,-0.07,1.31,0.235,0.045,0.03,0.02,8);b.ring(0x9aa4c0,0,1.02,0,0.16,0.035,rot(Math.PI/2,0,0));
    b.ball(white,0,0.78,0,0.23,0.28,0.18,18);b.box(0x9aa4c0,0,0.84,-0.2,0.38,0.46,0.16);b.box(0x2a6aff,0,0.82,0.175,0.22,0.13,0.04);for(let i=0;i<3;i++)b.ball([0xff3030,lime,amber][i],-0.06+i*0.06,0.82,0.2,0.017,0.017,0.01,8);b.box(0xff3030,0,0.6,0,0.4,0.05,0.34);
    for(const s of [-1,1]){b.limb(white,[s*0.11,0.52,0],[s*0.13,0.14,0],0.095);b.ball(0x9aa4c0,s*0.13,0.07,0.05,0.1,0.08,0.15,12);b.ball(0xff3030,s*0.24,0.95,0,0.085,0.08,0.085,10)}b.limb(white,[-0.25,0.94,0],[-0.34,0.6,0.08],0.075);b.ball(0x9aa4c0,-0.35,0.54,0.1,0.075);
  },0.34,{rim:0.8}),arm=new THREE.Group();arm.position.set(0.25,0.95,0);arm.add(lit('astroarm',b=>{b.limb(white,[0,0,0],[0.12,0.3,0.03],0.075);b.limb(white,[0.12,0.3,0.03],[0.1,0.52,0.05],0.065);b.ball(0x9aa4c0,0.1,0.6,0.05,0.08)},0.34,{rim:0.8}));g.add(body,arm);
  g.userData.pose=(t,phase=0)=>{arm.rotation.z=sway(t*6+phase,0.42);body.rotation.y=sway(t*1.3+phase,0.12)};return adaptPose(g,['phase']);
}
/** A little saucer and its pilot, middle at the origin, 1.1 across. pose(t,{phase}) */
export function neonSaucerModel(){
  const g=new THREE.Group(),hull=lit('saucer',b=>{b.ball(0xb9bdd8,0,0,0,0.58,0.13,0.58,24);b.ball(0x5a5e86,0,-0.055,0,0.42,0.12,0.42,18);b.ring(pink,0,0.0,0,0.565,0.028,rot(Math.PI/2,0,0));b.ball(green,0,0.17,0,0.11,0.13,0.1,14);for(const s of [-1,1])b.ball(INK,s*0.045,0.19,0.085,0.032,0.024,0.018,8);b.ball(cyan,0,-0.15,0,0.16,0.05,0.16,14);for(let i=0;i<10;i++){const a=i*TAU/10;b.ball([lime,amber,cyan][i%3],Math.sin(a)*0.44,0.075,Math.cos(a)*0.44,0.036,0.026,0.036,8)}},0.6,{roughness:0.25,metalness:0.4}),
    dome=new THREE.Mesh(new THREE.SphereGeometry(0.24,20,12,0,TAU,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x8ae8ff,emissive:0x2ab8ff,emissiveIntensity:0.35,roughness:0.08,transparent:true,opacity:0.34}));dome.position.y=0.06;g.add(hull,dome);
  g.userData.pose=(t,phase=0)=>{hull.rotation.y=t*2.2+phase;g.rotation.z=sway(t*2.6+phase,0.2);g.rotation.x=0.14+sway(t*1.9+phase,0.1)};return adaptPose(g,['phase']);
}

// ---- the cart ------------------------------------------------------------------------------------------------------------------------
/** The ride cart, nose toward -z, a rider sits at the origin (eye about 1.2). userData: gun (turn it with lookAt, barrels along +z), tip, dash (a plane to put a screen on). */
export function neonCartModel({color=pink}={}){
  const g=new THREE.Group();
  g.add(lit('cart'+color,b=>{
    const a=0x2a1a58,d=0x150c30;
    // a long rounded tub on a dark skirt, swept up at the nose, with fins behind
    b.ball(a,0,0.42,-0.55,0.66,0.27,1.12,24);b.ball(a,0,0.46,0.55,0.7,0.34,0.66,20);b.box(d,0,0.24,0.02,1.18,0.24,1.9);b.ball(d,0,0.58,0.12,0.5,0.16,0.66,18);b.ball(0x3a2676,0,0.55,-0.98,0.4,0.13,0.5,18);
    for(const s of [-1,1]){b.limb(color,[s*0.62,0.44,0.72],[s*0.66,0.5,-0.25],0.022);b.limb(color,[s*0.66,0.5,-0.25],[s*0.4,0.47,-1.32],0.022);b.limb(color,[s*0.4,0.47,-1.32],[0,0.45,-1.62],0.022);b.limb(cyan,[s*0.6,0.2,0.9],[s*0.6,0.2,-0.85],0.018);b.ball(0xfff2c0,s*0.3,0.42,-1.42,0.1,0.055,0.08,12);b.ball(a,s*0.6,0.78,0.86,0.06,0.3,0.24,12);b.limb(color,[s*0.6,1.06,0.92],[s*0.6,0.7,1.08],0.016);b.ball(0xff3040,s*0.44,0.5,1.16,0.1,0.045,0.05,10)}
    b.limb(0x8f94b4,[-0.46,0.83,-0.3],[0.46,0.83,-0.3],0.045);b.limb(0x8a2a7a,[-0.28,0.83,-0.3],[0.28,0.83,-0.3],0.068);for(const s of [-1,1])b.limb(0x8f94b4,[s*0.46,0.83,-0.3],[s*0.54,0.6,-0.12],0.036);   // the lap bar
    b.ball(0x6a1a5a,0,0.76,0.66,0.4,0.36,0.13,14);b.box(d,0,0.76,-0.74,0.72,0.1,0.18,rot(-0.5,0,0));
    b.cyl(0x8f94b4,0,0.77,-1.18,0.09,0.05,0.36,undefined,14);b.ring(color,0,0.68,-1.18,0.1,0.014,rot(Math.PI/2,0,0));
  },0.5,{roughness:0.24,metalness:0.35}));
  const wind=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.62,0.24,20,1,true,Math.PI-0.95,1.9),new THREE.MeshStandardMaterial({color:0x8ae8ff,emissive:0x3a6aff,emissiveIntensity:0.22,roughness:0.06,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}));wind.position.set(0,0.78,-0.42);g.add(wind);
  const gun=new THREE.Group();gun.position.set(0,1.0,-1.18);gun.scale.setScalar(0.86);g.add(gun);
  gun.add(lit('blaster'+color,b=>{
    const s0=0x565c8c,d=0x1c1638,q=rot(Math.PI/2,0,0);b.ball(s0,0,0.01,-0.02,0.085,0.07,0.2,34);b.ball(d,0,-0.03,0.0,0.07,0.05,0.24,14);b.ball(color,0,0.055,-0.06,0.035,0.03,0.09,12);
    for(const s of [-1,1]){b.cyl(s0,s*0.045,0.005,0.3,0.026,0.02,0.36,q,14);b.cyl(color,s*0.045,0.005,0.49,0.029,0.029,0.026,q,14);b.limb(d,[s*0.07,-0.01,-0.1],[s*0.17,-0.04,-0.17],0.018);b.limb(0x4a1a5a,[s*0.15,-0.06,-0.17],[s*0.15,0.01,-0.17],0.017);b.box(d,s*0.095,0.01,0.05,0.02,0.05,0.2)}
    for(let i=0;i<4;i++)b.ring(i%2?cyan:color,0,0.005,0.17+i*0.062,0.078-i*0.006,0.0095,undefined);b.box(d,0,0.085,0.07,0.014,0.03,0.05);b.ball(0xff2a2a,0,0.108,0.08,0.009);
  },0.42,{roughness:0.3,metalness:0.55}));
  const tip=new THREE.Object3D();tip.position.set(0,0.005,0.52);gun.add(tip);
  const dash=new THREE.Object3D();dash.position.set(0,0.895,-0.84);dash.rotation.x=-0.55;g.add(dash);
  Object.assign(g.userData,{gun,tip,dash});return g;
}

// ---- what stands along the way ---------------------------------------------------------------------------------------------------------
const geo=(key,paint)=>shape('neon:'+key,paint).geometry;
/** Scenery to be planted in numbers (InstancedMesh with blacklight()): 'mushroom', 'fern', 'pod', 'crystal', 'spire', 'rock', 'lamp'. About 1 m tall. */
export const neonFloraGeometry=kind=>geo('flora'+kind,{
  mushroom(b){b.limb(0xd8f8ff,[0,0,0],[0.05,0.62,0],0.055);b.ball(pink,0.05,0.72,0,0.4,0.2,0.4,18);b.ball(0xffd0f8,0.05,0.62,0,0.32,0.05,0.32,16);for(let i=0;i<9;i++){const a=i*2.4,r=0.1+0.025*i;b.ball(0xfff0ff,0.05+Math.sin(a)*r,0.9-r*r*1.35,Math.cos(a)*r,0.04,0.025,0.04,8)}b.limb(0xd8f8ff,[0.2,0,0.14],[0.3,0.26,0.16],0.03);b.ball(violet,0.3,0.32,0.16,0.16,0.09,0.16,12)},
  fern(b){for(let k=0;k<6;k++){const a=k*TAU/6;let p=[0,0,0];for(let j=1;j<4;j++){const r=0.17*j,q=[Math.sin(a)*r*1.1,0.46*j-0.075*j*j,Math.cos(a)*r*1.1];b.bar(j%2?0x18d890:0x0ea0a8,p,q,0.03-0.006*j,5);b.box(0x2af0b0,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,0.22-0.04*j,0.012,0.09,rot(0,a,0));p=q}b.ball(lime,...p,0.03,0.03,0.03,6)}},
  pod(b){b.limb(0x1a9a7a,[0,0,0],[0.1,0.6,0.03],0.03);b.limb(0x1a9a7a,[0.1,0.6,0.03],[-0.04,1.0,0],0.022);b.ball(amber,-0.05,1.1,0,0.13,0.17,0.13,14);b.ball(0xfff0b0,-0.05,1.06,0.06,0.07,0.1,0.07,10);for(let i=0;i<4;i++){const a=i*TAU/4;b.ball(0x18d890,-0.05+Math.sin(a)*0.1,1.24,Math.cos(a)*0.1,0.03,0.09,0.03,8)}b.ball(0x18d890,0.18,0.42,0.04,0.12,0.02,0.05,8)},
  crystal(b){for(const [x,z,h,r,t,c] of [[0,0,1.1,0.17,0.05,cyan],[0.24,0.06,0.7,0.12,-0.35,violet],[-0.22,0.1,0.8,0.12,0.36,cyan],[0.05,-0.2,0.6,0.1,0.1,pink],[-0.08,0.24,0.44,0.09,0.12,violet]]){const q=rot(t*0.6,0,t);b.cyl(c,x-Math.sin(t)*h*0.33,h*0.33,z,r*0.75,r,h*0.66,q,6);b.cyl(c,x-Math.sin(t)*h*0.8,h*0.8*Math.cos(t*0.35),z,r,0.004,h*0.34,q,6)}},
  spire(b){b.cyl(0x2a1a60,0,0.4,0,0.07,0.045,0.8,undefined,8);b.ball(0x4a3a90,0,0.8,0,0.17,0.05,0.17,16);b.ring(cyan,0,0.8,0,0.17,0.013,rot(Math.PI/2,0,0));b.ball(0x2a1a60,0,0.86,0,0.09,0.06,0.09,12);b.cyl(0x8f94c4,0,1.0,0,0.012,0.004,0.28,undefined,6);b.ball(pink,0,1.15,0,0.022);for(let i=0;i<3;i++)b.ring(pink,0,0.2+i*0.18,0,0.064-i*0.006,0.01,rot(Math.PI/2,0,0))},
  rock(b){b.ball(0x3a2a70,0,0,0,0.5,0.34,0.42,9);b.ball(0x5a3ab0,0.2,0.12,0.1,0.26,0.2,0.24,8);b.ball(0x2a1a50,-0.24,-0.08,0,0.26,0.22,0.24,8);for(let i=0;i<5;i++)b.cyl([cyan,pink][i%2],Math.sin(i*2.4)*0.3,0.26+0.05*(i%2),Math.cos(i*2.4)*0.22,0.05,0.004,0.22,rot(Math.cos(i)*0.4,0,Math.sin(i)*0.4),6)},
  lamp(b){b.limb(0x3a3468,[0,0,0],[0,0.92,0],0.028);b.ball(0x3a3468,0,0.03,0,0.12,0.04,0.12,12);b.limb(0x3a3468,[0,0.92,0],[0.16,1.0,0],0.02);b.ball(amber,0.18,0.94,0,0.07,0.06,0.07,10)},
}[kind]);
/** An arch over the track, 2.75 m to the inside: a light tube in a dark rib with feet. The tube is its own mesh, userData.tube. */
export function neonArchModel({color=pink}={}){
  const g=new THREE.Group();
  g.add(lit('archrib',b=>{b.ring(0x2a1c5a,0,0,0,2.86,0.11,undefined,Math.PI);for(let i=1;i<10;i++){const a=i*Math.PI/10;b.box(0x4a3a90,Math.cos(a)*2.95,Math.sin(a)*2.95,0,0.16,0.3,0.34,rot(0,0,a-Math.PI/2))}for(const s of [-1,1]){b.box(0x2a1c5a,s*2.88,0.16,0,0.44,0.36,0.5);b.box(0x4a3a90,s*2.88,0.36,0,0.32,0.06,0.38)}},0.4,{roughness:0.3,metalness:0.4}));
  const tube=new THREE.Mesh(new THREE.TorusGeometry(2.72,0.05,8,56,Math.PI),new THREE.MeshBasicMaterial({color,toneMapped:false}));g.add(tube);g.userData.tube=tube;return g;
}
/** The robot behind the prize counter. pose(t,{cheer}) */
export function neonRobotModel(){
  const g=new THREE.Group(),head=new THREE.Group();head.position.y=1.42;
  g.add(lit('robot',b=>{b.cyl(0x5a5e86,0,0.45,0,0.2,0.13,0.9,undefined,16);b.ball(0xb9bdd8,0,1.0,0,0.27,0.3,0.21,18);b.box(NAVY,0,1.04,0.19,0.26,0.16,0.05);for(let i=0;i<5;i++)b.box([cyan,pink,lime][i%3],-0.09+i*0.045,1.02+0.02*(i%3),0.22,0.026,0.05+0.02*(i%3),0.01);b.ring(pink,0,0.76,0,0.2,0.02,rot(Math.PI/2,0,0))},0.35,{roughness:0.28,metalness:0.45}),head);
  head.add(lit('robothead',b=>{b.ball(0xb9bdd8,0,0.06,0,0.22,0.18,0.19,18);b.ball(INK,0,0.06,0.09,0.17,0.105,0.12,14);for(const s of [-1,1]){b.ring(cyan,s*0.068,0.085,0.205,0.028,0.008,undefined,Math.PI);b.ball(pink,s*0.22,0.06,0,0.045,0.07,0.07,10)}b.ring(cyan,0,0.035,0.205,0.045,0.007,rot(0,0,Math.PI),Math.PI);b.limb(0x5a5e86,[0,0.22,0],[0,0.36,0],0.012);b.ball(amber,0,0.38,0,0.036)},0.7,{roughness:0.28,metalness:0.3}));
  const arms=[-1,1].map(s=>{const a=new THREE.Group();a.position.set(s*0.28,1.14,0);a.add(lit('robotarm',b=>{b.ball(pink,0,0,0,0.075);b.limb(0x5a5e86,[0,0,0],[0,-0.3,0.02],0.035);b.limb(0xb9bdd8,[0,-0.3,0.02],[0,-0.52,0.14],0.045);b.ball(0xb9bdd8,0,-0.56,0.17,0.06)},0.35,{roughness:0.28,metalness:0.45}));g.add(a);return a});
  g.userData.pose=(t,cheer=0)=>{head.rotation.set(sway(t*1.7,0.06),sway(t*0.9,0.3),sway(t*2.3,0.05));arms.forEach((a,i)=>{const s=i?1:-1;a.rotation.set(-0.5-2.2*cheer+sway(t*(3+5*cheer)+i,0.12+0.25*cheer),0,s*(0.12+0.25*cheer))});g.position.y=cheer*Math.abs(Math.sin(t*6))*0.06};
  return adaptPose(g,['cheer']);
}
