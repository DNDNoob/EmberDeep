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
};
export const HELD_NAMES=Object.keys(HELD);

export function heldThing(name){
  const H=HELD[name],q=citizenParts({role:H.role,seed:3,lod:0}).find(p=>p.name===(H.part||'prop'));if(!q)return null;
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
