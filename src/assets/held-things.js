// The things a person has in their hands or on their back: basket, sack, mug, broom, hammer, book, lute, bread, stick, bucket, net. Their
// shapes are the ones the city's figures already carry (aritor-life.js), turned to face +z and measured from where they are held, so any
// person on the shared skeleton can take one (crowd-person.js places them on the bones).
//
//   heldThing(name) -> {at(handHeight) -> a new geometry (position, normal, color), bone, holds, lift, act, t, worn, dispose()}
//     bone: what it rides on; act,t: the pose (person-acts.js) it is fitted in; holds: the bones whose mean place its grip goes to (lift: that
//     far above it); worn: it lies where it was modelled, over the whole body, instead
import * as THREE from 'three';
import {citizenParts} from './aritor-life.js';
import {adaptPose} from '../lib/anim.js';
import {lerp,clamp} from '../lib/math.js';

const mid=b=>b.getCenter(new THREE.Vector3()).toArray();
// role, part: whose it is; grip(box,handHeight): the point of the model that the hand holds
// ---- simple things built of boxes and turned shapes ----
function built(list){
  const P=[],N=[],C=[],I=[];let base=0;
  for(const [g,c,x=0,y=0,z=0] of list){g.translate(x,y,z);const n=g.attributes.position.count,k=new THREE.Color(c);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);
    for(let i=0;i<n;i++)C.push(k.r,k.g,k.b);for(const i of g.index.array)I.push(base+i);base+=n;g.dispose()}
  const out=new THREE.BufferGeometry();for(const [k,a] of [['position',P],['normal',N],['color',C]])out.setAttribute(k,new THREE.Float32BufferAttribute(a,3));out.setIndex(I);return out;
}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),ball=(r,n=8)=>new THREE.SphereGeometry(r,n,6),rod=(a,b,h,n=7)=>new THREE.CylinderGeometry(a,b,h,n);
function crate(){
  const L=[[box(0.36,0.2,0.26),0x8a673c,0,0.08,0.06]];
  for(const y of [0.0,0.16])for(const z of [-0.075,0.195])L.push([box(0.38,0.028,0.014),0x6a4a28,0,y,z]);
  for(let i=0;i<5;i++)L.push([ball(0.045),i%2?0x9a7a30:0x8a3a22,-0.12+i*0.06,0.19,0.03+(i%2)*0.07]);
  return built(L);
}
function tray(){
  const L=[[box(0.46,0.022,0.3),0x7a5630,0,0.0,0.07]];
  for(const x of [-0.23,0.23])L.push([box(0.014,0.045,0.3),0x5a3c20,x,0.018,0.07]);
  for(let i=0;i<9;i++)L.push([ball(0.038),[0xb8862c,0xa8462a,0x6a7a30][i%3],-0.15+(i%5)*0.072,0.045,0.01+(i>4?0.11:0)]);
  return built(L);
}
function jar(){
  const g=new THREE.LatheGeometry([[0.001,0],[0.07,0.01],[0.115,0.09],[0.12,0.17],[0.095,0.24],[0.048,0.29],[0.046,0.33],[0.062,0.35]].map(p=>new THREE.Vector2(...p)),12);
  const h=new THREE.TorusGeometry(0.045,0.012,5,10);h.rotateY(Math.PI/2);
  return built([[g,0xa4603a],[h,0x8a4c2c,0,0.27,0.09]]);
}
function polearm(axe){
  const L=[[rod(0.017,0.019,2.1),0x6b4a2a,0,0.16,0],[rod(0.001,0.034,0.24,4),0xb4bac2,0,1.33,0],[rod(0.024,0.024,0.06),0x8a6a2a,0,1.19,0],[rod(0.024,0.02,0.05),0x6a6e74,0,-0.9,0]];
  if(axe){const s=new THREE.Shape([[0.015,-0.07],[0.17,-0.13],[0.21,0],[0.17,0.11],[0.015,0.05]].map(p=>new THREE.Vector2(...p))),g=new THREE.ExtrudeGeometry(s,{depth:0.01,bevelEnabled:false});g.rotateY(-Math.PI/2);g.setIndex([...Array(g.attributes.position.count).keys()]);
    L.push([g,0xc8ccd4,0.005,1.08,0],[rod(0.002,0.018,0.13,4).rotateX(-Math.PI/2),0xb4bac2,0,1.08,-0.07],[rod(0.03,0.03,0.04),0xd9a83e,0,1.19,0])}
  return built(L);
}

function lantern(){
  return built([[rod(0.006,0.006,0.12),0x2a2420,0,-0.04,0],[rod(0.02,0.07,0.05,6),0x2a2420,0,-0.12,0],[box(0.09,0.12,0.09),0xff4a28,0,-0.205,0],[rod(0.06,0.04,0.03,6),0x2a2420,0,-0.28,0]]);
}

export const HELD={
  basket:{role:'townswoman',bone:'hand_l',act:'basket',grip:b=>{const c=mid(b);return [c[0],b.max.y-0.015,c[2]]}},
  sack:{role:'porter',bone:'spine_03',at:['upperarm_r'],lift:0.04,scale:0.72,act:'sack',grip:b=>[(b.min.x+b.max.x)/2,b.min.y+0.08,0]},   // on the shoulder
  bread:{role:'servant',bone:'spine_03',at:['hand_r','hand_l'],act:'bread',grip:b=>{const c=mid(b);return [c[0],b.min.y+0.02,c[2]]}},
  stick:{role:'elder',bone:'hand_r',act:'stick',grip:(b,y)=>[(b.min.x+b.max.x)/2,Math.min(y,b.max.y),b.max.z-0.02]},
  mug:{role:'townsman',part:'mug',bone:'hand_r',act:'drink',grip:mid},
  broom:{role:'townswoman',part:'broom',bone:'hand_r',act:'sweep',grip:(b,y)=>{const k=clamp((b.max.y-y)/b.max.y,0,1);return [lerp(b.max.x-0.05,(b.min.x+b.max.x)/2,k),y,lerp(b.max.z-0.03,b.min.z+0.14,k)]}},
  hammer:{role:'smith',part:'hammer',bone:'hand_r',act:'hammer',t:1.15,grip:b=>{const c=mid(b);return [c[0],c[1],b.max.z-0.1]}},
  book:{role:'scholar',bone:'hand_l',act:'read',grip:mid,tilt:[-0.9,Math.PI/2,0]},
  lute:{role:'bard',part:'lute',bone:'spine_03',act:'perform',worn:true},
  bucket:{role:'townswoman',part:'bucket',bone:'hand_r',act:'draw',grip:b=>[0,b.max.y,(b.min.z+b.max.z)/2]},
  net:{role:'sailor',part:'net',bone:'Root',act:'mend',worn:true},
  // modeled here: the grip at the origin, z ahead
  crate:{make:crate,bone:'spine_03',at:['hand_r','hand_l'],lift:-0.02,act:'crate'},
  tray:{make:tray,bone:'spine_03',at:['hand_r','hand_l'],lift:0.02,act:'tray'},
  jar:{make:jar,bone:'spine_03',at:['upperarm_r'],lift:0.05,act:'jar'},
  spear:{make:()=>polearm(false),bone:'hand_r',act:'spear'},
  halberd:{make:()=>polearm(true),bone:'hand_r',act:'halberd'},
  lantern:{make:lantern,bone:'hand_r',act:'lantern'},
};
export const HELD_NAMES=Object.keys(HELD);

export function heldThing(name){
  const H=HELD[name];if(H?.make)return {at:()=>H.make(),bone:H.bone,holds:H.at||[H.bone],lift:H.lift||0,act:H.act,t:0,worn:false,dispose(){}};
  const q=citizenParts({role:H.role,seed:3,lod:0}).find(p=>p.name===(H.part||'prop'));if(!q)return null;
  const g=new THREE.BufferGeometry();for(const n of ['position','normal','color'])g.setAttribute(n,q.geometry.attributes[n].clone());g.setIndex(q.geometry.index.clone());
  g.translate(...q.pivot);g.computeBoundingBox();const box=g.boundingBox.clone();
  const turned=y=>{const out=g.clone();if(!H.worn){const p=H.grip(box,y);out.translate(-p[0],-p[1],-p[2]);if(H.scale)out.scale(H.scale,H.scale,H.scale);if(H.tilt)out.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...H.tilt)))}return out.rotateY(Math.PI)};
  return {at:turned,bone:H.bone,holds:H.at||[H.bone],lift:H.lift||0,act:H.act,t:H.t||0,worn:!!H.worn,dispose:()=>g.dispose()};
}

// one on its own, for the catalog
export function heldModel(name='basket'){
  const T=heldThing(name),g=T.at(0.8),root=new THREE.Group(),m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.8,side:THREE.DoubleSide}));
  g.computeBoundingBox();m.position.y=-g.boundingBox.min.y;root.add(m);root.userData.pose=()=>{};T.dispose();return adaptPose(root,[]);
}
