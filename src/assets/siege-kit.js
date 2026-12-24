// Shared pieces of the Keep Siege models (siege.js, siege-foes.js, siege-works.js) and the carried weapons (weapons.js): the cached
// merged part, the walking soldier rig, the ember imp's body and the leveled tower. Feet at y=0, meters.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {batch} from '../lib/batch.js';
import {painted,glow} from '../lib/materials.js';
import {adaptPose,sway,bob} from '../lib/anim.js';
import {TAU} from '../lib/math.js';

export const EMBER=0xa8321c,SOOT=0x231a1a,HORN=0xd8c7a0,HIDE=0x6b1f16,IRON=0x4a4d55,EMBEREYE=0xffb52e;
export const BLUE=0x2e5c9e,PALEBLUE=0x7fa6d8,STEEL=0xaab4c0,GOLD=0xd6a843,FACE=0xd8a583,LEATHER=0x4a3426;
export const STONE=0x8b877e,STONED=0x66635c,TIMBER=0x6e4a2c,DARK=0x2b2420;

export const skin=()=>painted({roughness:0.82,flatShading:true});
export const eyes=()=>glow({vertexColors:true,toneMapped:false});
export const shiny=()=>painted({roughness:0.4,metalness:0.45,flatShading:true});
export const turn=(x=0,y=0,z=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));

/** Paint any geometry one color so it can be merged with the batcher's parts (returned from a part's paint function). */
export function tint(geometry,hex,{x=0,y=0,z=0,q=null}={}){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  if(q)g.applyQuaternion(q);
  g.translate(x,y,z);
  const c=new THREE.Color(hex),colors=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<colors.length;i+=3)c.toArray(colors,i);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return g;
}
/** A flat outline [[x,y],...] given a thickness, centered on z=0: wings, blades, capes, pennants. */
export function plate(hex,points,thick=0.02,where){
  const g=new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p=>new THREE.Vector2(...p))),{depth:thick,bevelEnabled:false});
  g.translate(0,0,-thick/2);
  return tint(g,hex,where);
}

// one geometry per part per page: a wave of thirty imps is thirty sets of meshes over the same few buffers
const GEO=new Map();
/** The mesh for part `key`. paint(b) fills a batch and may return extra tinted geometries (tint, plate) to merge with it; shape is batch()'s
 *  option for cheaper pipes and ellipsoids. */
export function part(key,paint,material=skin(),shape){
  let g=GEO.get(key);
  if(!g){
    const b=batch(material,shape);let painted0=0;
    const count=f=>(...a)=>{painted0++;f(...a)};
    const extra=paint({box:count(b.box),ellipsoid:count(b.ellipsoid),pipe:count(b.pipe),cone:count(b.cone)})||[];
    const all=painted0?[b.mesh().geometry,...extra]:extra;
    g=all.length>1?mergeGeometries(all):all[0];
    GEO.set(key,g);
  }
  return new THREE.Mesh(g,material);
}
export const pivot=(parent,x,y,z,...meshes)=>{const g=new THREE.Group();g.position.set(x,y,z);for(const m of meshes)if(m)g.add(m);parent.add(g);return g};

// ---- the walking rig -------------------------------------------------------------------------------------------------------
/** torso (at hip height) with body and glowing bits, two legs, two arms. rig.extend(rig) adds more and returns a per-frame hook. */
export function soldier(key,{legY,hipX,shoulderX,shoulderY,stride,lean=0,extend},body,eye,leg,armL,armR){
  const root=new THREE.Group(),all=new THREE.Group();root.add(all);
  const torso=pivot(all,0,legY,0);torso.rotation.x=lean;
  torso.add(part(key+':body',body));torso.add(part(key+':eyes',eye,eyes()));
  const legs=[-1,1].map(s=>pivot(all,s*hipX,legY,0,part(key+':leg',leg)));
  const arms=[pivot(torso,-shoulderX,shoulderY,0,part(key+':armL',armL)),pivot(torso,shoulderX,shoulderY,0,part(key+':armR',armR))];
  const hook=extend?.({key,root,all,torso,legs,arms});
  root.userData.pose=(t,speed=0,state=0,attack=0,fallen=0)=>{
    const ph=t*9,swing=sway(ph,stride*speed);
    legs[0].rotation.x=swing;legs[1].rotation.x=-swing;
    all.position.y=bob(ph,0.04*speed);
    arms[0].rotation.x=-swing*0.8;
    // a strike: the right arm lifts high, then chops down in front
    arms[1].rotation.x=attack>0?(attack<0.55?-2.6*(attack/0.55):-2.6+2*((attack-0.55)/0.45)):swing*0.8;
    torso.rotation.z=sway(t*2.3,0.03);
    all.rotation.x=-fallen*1.45;
    hook?.(t,speed,state,attack,fallen,swing);
  };
  return adaptPose(root,['speed','state','attack','fallen']);
}
/** The angle a held weapon leans from upright (+ is forward) through one strike: rest, back over the head, then down in front. */
export const swingAngle=(attack,rest)=>attack>0?(attack<0.55?rest+(-0.8-rest)*(attack/0.55):-0.8+2.7*((attack-0.55)/0.45)):rest;

// ---- the ember imp's body, shared by every imp that is built on it -----------------------------------------------------------
export function impBody(b,{s,w,horn,head=0}){
  b.ellipsoid(EMBER,0,0.18*s,0,0.2*w,0.23*s,0.16*w);
  b.ellipsoid(SOOT,0,0.02*s,0,0.18*w,0.09*s,0.15*w);
  b.box(HIDE,0,0,0.12*w,0.2*w,0.16*s,0.03);
  b.ellipsoid(EMBER,0,0.48*s,0.03+head,0.19*w,0.16*s,0.17*w);
  b.ellipsoid(SOOT,0,0.41*s,0.15*w+head,0.1*w,0.045*s,0.05);
  for(const x of [-1,1]){
    if(horn)b.cone(HORN,x*0.11*w,0.65*s,head,0.045*horn,0.19*s*horn,0.045*horn,turn(0,0,-x*0.45));
    b.cone(EMBER,x*0.22*w,0.5*s,head,0.05,0.17*s,0.03,turn(0,0,-x*1.35));
    b.ellipsoid(SOOT,x*0.21*w,0.3*s,0,0.09*w,0.07*s,0.09*w);
  }
}
export const impEyes=(b,{s,w,head=0})=>{for(const x of [-0.065,0.065])b.ellipsoid(EMBEREYE,x*w,0.5*s,0.185*w+head,0.03*w,0.022*w,0.016)};
export const impLeg=(b,{w,leg})=>{b.pipe(SOOT,[0,0.02,0],[0,-leg+0.05,0],0.065*w);b.box(HIDE,0,-leg+0.035,0.05,0.14*w,0.07,0.2*w)};
export const impArm=(b,{s,w})=>{b.pipe(EMBER,[0,0,0],[0,-0.3*s,0.02],0.055*w);b.ellipsoid(SOOT,0,-0.32*s,0.02,0.065*w,0.065*w,0.065*w)};

// ---- towers ----------------------------------------------------------------------------------------------------------------
export function towerBase(b,h,r){
  for(let i=0;i<8;i++){const a=i/8*TAU,x=Math.sin(a)*r,z=Math.cos(a)*r;
    b.box(i%2?STONE:STONED,x,h/2,z,r*0.83,h,0.2,a)}
  b.box(STONED,0,h*0.45,0,r*1.45,h*0.9,r*1.45);
  b.box(STONE,0,h+0.05,0,r*2.25,0.14,r*2.25);
}
const RISE=0.3;
// What a level adds: a stone step under the tower, a gold collar, and banners on poles (two at level 2, four taller ones at level 3).
function levelTrim(key,level,h,r,collar){
  const lift=(level-1)*RISE,R=r*1.45,tall=Math.min(1.35,0.55+h*0.45)+(level-2)*0.35,cr=collar?.r??r*1.14,cy=(collar?.y??Math.max(0.16,h*0.72))+lift;
  return part(key+':level'+level,b=>{
    const out=[];
    out.push(tint(new THREE.CylinderGeometry(R,R*1.1,lift,8),STONED,{y:lift/2}));
    for(let i=0;i<8;i++){const a=(i+0.5)/8*TAU,d=R*0.93;b.box(GOLD,Math.sin(a)*d,lift+0.02,Math.cos(a)*d,R*0.72,0.06,0.07,a)}
    for(let i=0;i<8;i++){const a=i/8*TAU;b.box(GOLD,Math.sin(a)*cr,cy,Math.cos(a)*cr,cr*0.84,level===3?0.11:0.06,0.06,a)}
    const corners=level===2?[[-1,1],[1,1]]:[[-1,1],[1,1],[-1,-1],[1,-1]];
    for(const [sx,sz] of corners){
      const x=sx*r*0.98,z=sz*r*0.98,top=lift+tall;
      b.pipe(TIMBER,[x,lift-0.02,z],[x,top,z],0.028);b.cone(GOLD,x,top+0.09,z,0.055,0.18,0.055);
      // the pennant flies outward from its pole
      const w=sx*(level===3?0.36:0.3);
      out.push(plate(BLUE,[[0,0],[w,-0.04],[w*0.7,-0.17],[w,-0.3],[0,-0.34]],0.025,{x,y:top-0.02,z}));
      b.box(GOLD,x+w*0.3,top-0.19,z,0.07,0.07,0.04);
    }
    return out;
  });
}
/** Give a tower's root its levels: `body` rises on the step, `head` grows, and setLevel(1..3) shows that level's trim. */
export function levels(root,key,all,body,head,{h,r,collar}){
  const trims=[];let level=1;
  root.userData.setLevel=n=>{
    level=Math.max(1,Math.min(3,n|0||1));
    if(level>1&&!trims[level]){trims[level]=levelTrim(key,level,h,r,collar);all.add(trims[level])}   // on `all`, so it falls with the tower
    for(const i of [2,3])if(trims[i])trims[i].visible=i===level;
    body.position.y=(level-1)*RISE;head?.scale.setScalar(1+(level-1)*0.12);
    root.userData.level=level;
  };
  root.userData.level=1;
  return root;
}
/** A tower: base that stays, turret on top that aims. extend({top,all}) adds more and returns a hook (t,aim,attack,fallen). */
export function tower(key,{h,r,collar,extend,recoil=0.14},base,turret,material){
  const root=new THREE.Group(),all=new THREE.Group(),body=new THREE.Group();root.add(all);all.add(body);
  body.add(part(key+':base',base));
  const top=pivot(body,0,h,0,part(key+':turret',turret,material));
  const hook=extend?.({top,body,all});
  root.userData.pose=(t,aim=0,attack=0,fallen=0)=>{
    top.rotation.y=aim;
    top.children[0].position.z=-attack*recoil;   // recoil along the barrel
    all.rotation.z=fallen*0.5;all.position.y=-fallen*h*0.9;
    hook?.(t,aim,attack,fallen);
  };
  levels(root,key,all,body,top,{h,r,collar});
  return adaptPose(root,['aim','attack','fallen']);
}
