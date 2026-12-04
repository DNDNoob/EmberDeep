// The toy kit: rounded-part helpers shared by the Wheel's break people (personModel in characters.js) and the sets built around them
// (src/wheel-breaks.js, src/glitch-park.js). Shared and cached by lib/materials.js (these are never mutated).
import * as THREE from 'three';
import {cloth} from '../lib/materials.js';

export const mat=(c,o)=>cloth({color:c,roughness:0.72,metalness:0,...o});
// shared unit geometries (the breaks dispose everything except these when a scene closes)
export const G={ball:new THREE.SphereGeometry(1,20,14),box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(1,1,1,18),cap:new THREE.CapsuleGeometry(1,1,6,14)};
export function part(parent,geo,m,x,y,z,sx,sy,sz){const o=new THREE.Mesh(G[geo],typeof m==='number'||typeof m==='string'?mat(m):m);o.position.set(x,y,z);o.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);parent.add(o);return o}
export const grp=(parent,x,y,z)=>{const g=new THREE.Group();g.position.set(x||0,y||0,z||0);if(parent)parent.add(g);return g};
// a limb segment hanging from a pivot: capsule of radius r and length len pointing down -y
export const limb=(pv,r,len,m)=>{const o=new THREE.Mesh(new THREE.CapsuleGeometry(r,Math.max(0.001,len-2*r),6,12),typeof m==='number'?mat(m):m);o.position.y=-len/2+r*0.5;pv.add(o);return o};
