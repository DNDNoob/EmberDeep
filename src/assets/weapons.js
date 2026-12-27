// The Blacksmith's five weapons as 3D models (src/items/weapons/<id>.js draws them with game.js's own primitives, which a room cannot use):
// same shapes and colors, about 1.25 times a hand's size like the siege blades. Grip at the origin, blade or head up +y. The crossbow's
// stock runs along +y with its limbs along x and its bolt groove on the -z face: rotation.x=+PI/2 points it forward (+z), groove up.
import * as THREE from 'three';
import {TAU} from '../lib/math.js';
import {eyes,shiny,turn,tint,plate,part} from './siege-kit.js';

const LEA=0x4d331f,WOOD=0x66421f,STEEL=0xbfc2cc,DARK=0x332e2b,BRASS=0xcc9940,BLADE=0x9ea1ad,STRING=0xe6e6d9;
const model=(key,paint,extra)=>{const root=new THREE.Group();root.add(part(key,paint,shiny()));if(extra)root.add(part(key+':glow',extra,eyes()));return root};

const BUILD={
  sword:()=>model('weapon-sword',b=>{
    b.pipe(LEA,[0,-0.11,0],[0,0.1,0],0.028);b.ellipsoid(BRASS,0,-0.13,0,0.038,0.038,0.038);
    b.box(BRASS,0,0.115,0,0.23,0.04,0.065);for(const x of [-0.12,0.12])b.ellipsoid(BRASS,x,0.125,0,0.025,0.038,0.038);
    b.box(0x6c6660,0,0.47,0,0.02,0.6,0.028);
    return [plate(BLADE,[[-0.045,0.13],[0.045,0.13],[0.036,0.74],[0,0.9],[-0.036,0.74]],0.02)];
  }),
  spear:()=>model('weapon-spear',b=>{
    b.pipe(WOOD,[0,-0.62,0],[0,1.1,0],0.025);b.cone(DARK,0,-0.66,0,0.03,0.1,0.03,turn(Math.PI));
    for(const y of [-0.07,0.01,0.09])b.pipe(LEA,[0,y,0],[0,y+0.045,0],0.031);
    b.pipe(DARK,[0,1.04,0],[0,1.13,0],0.038);
    for(const x of [-1,1])b.cone(0x4e6a2e,x*0.045,1.02,0,0.016,0.11,0.016,turn(0,0,-x*2.3));
    return [plate(STEEL,[[-0.02,1.11],[-0.085,1.2],[0,1.45],[0.085,1.2],[0.02,1.11]],0.025)];
  }),
  hammer:()=>model('weapon-hammer',b=>{
    b.pipe(WOOD,[0,-0.14,0],[0,0.7,0],0.03);b.ellipsoid(DARK,0,-0.16,0,0.042,0.042,0.042);
    for(const y of [-0.08,0.02])b.pipe(LEA,[0,y,0],[0,y+0.07,0],0.036);
    b.box(DARK,0,0.72,0,0.2,0.17,0.3);for(const z of [-0.165,0.165])b.box(0x8a8f99,0,0.72,z,0.23,0.2,0.05);
    b.box(0x8a8f99,0,0.72,0,0.215,0.045,0.2);b.cone(DARK,0,0.85,0,0.045,0.09,0.045);
  }),
  crossbow:()=>model('weapon-crossbow',b=>{
    b.box(WOOD,0,0.14,0.005,0.07,0.56,0.07);b.box(WOOD,0,-0.17,0.035,0.085,0.14,0.11);
    b.box(DARK,0,0.04,0.065,0.02,0.11,0.06);
    for(const s of [-1,1]){
      b.pipe(DARK,[0,0.4,0],[s*0.2,0.385,0],0.028);b.pipe(DARK,[s*0.2,0.385,0],[s*0.35,0.29,0],0.02);
      b.pipe(STRING,[s*0.35,0.29,-0.02],[0,0.07,-0.05],0.006);
    }
    b.pipe(DARK,[0,0.38,0],[0,0.44,0],0.045);
    b.pipe(STEEL,[0,0.07,-0.052],[0,0.48,-0.052],0.012);b.cone(STEEL,0,0.52,-0.052,0.03,0.09,0.03);
  }),
  mallet:()=>model('weapon-mallet',b=>{   // rubber, from the carnival's prize shelf
    b.pipe(0xf2cc38,[0,-0.14,0],[0,0.56,0],0.028);b.ellipsoid(0xf2cc38,0,-0.16,0,0.038,0.038,0.038);
    return [tint(new THREE.CylinderGeometry(0.125,0.125,0.3,20),0xd81f22,{y:0.62,q:turn(TAU/4)}),...[-1,1].map(s=>tint(new THREE.CylinderGeometry(0.132,0.132,0.035,20),0xf2cc38,{y:0.62,z:s*0.165,q:turn(TAU/4)}))];
  }),
  censer:()=>model('weapon-censer',b=>{
    b.pipe(LEA,[0,-0.11,0],[0,0.1,0],0.028);b.ellipsoid(BRASS,0,-0.13,0,0.038,0.038,0.038);b.ellipsoid(BRASS,0,0.11,0,0.045,0.028,0.045);
    const out=[];
    for(let i=0;i<5;i++)out.push(tint(new THREE.TorusGeometry(0.03,0.008,5,9),BRASS,{y:0.16+i*0.047,q:turn(0,i%2*TAU/4,0)}));
    b.ellipsoid(BRASS,0,0.48,0,0.115,0.085,0.115);b.ellipsoid(BRASS,0,0.6,0,0.085,0.055,0.085);b.ellipsoid(BRASS,0,0.665,0,0.028,0.035,0.028);
    for(let i=0;i<6;i++){const a=i/6*TAU;b.pipe(BRASS,[Math.sin(a)*0.092,0.52,Math.cos(a)*0.092],[Math.sin(a)*0.07,0.595,Math.cos(a)*0.07],0.012)}
    return out;
  },b=>{b.ellipsoid(0xffa030,0,0.555,0,0.075,0.04,0.075)}),
};
export const WEAPON_MODELS=Object.keys(BUILD);
/** The 3D model of a Blacksmith weapon id (sword, spear, hammer, crossbow, censer) or the carnival's mallet; null for an unknown id. */
export const weaponModel=id=>Object.hasOwn(BUILD,id)?BUILD[id]():null;
