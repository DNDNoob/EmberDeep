// What is left of a villager the night thing took: their hat, lying in a little drift of straw. Base at y=0, meters.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import * as mats from '../lib/materials.js';

const HATS={smith:[0x4a3426,0.55],baker:[0xe8e0d0,1.3],farmer:[0xc9a44a,0.6],widow:[0x2a2630,0.9],priest:[0x222026,1.1],boy:[0x8a3a30,0.7],girl:[0x3a6a8a,0.8]};

export function hamletRemainsModel({role='farmer',seed=1}={}){
  const [color,tall]=HATS[role]||HATS.farmer,rnd=mulberry32((seed*7919)>>>0||1),g=new THREE.Group();
  const hat=new THREE.Group();g.add(hat);
  const profile=[[0.001,0.16*tall],[0.07,0.155*tall],[0.11,0.11*tall],[0.115,0.02],[0.2,0.012],[0.23,0.03],[0.235,0.018],[0.2,0],[0.001,0]]
    .map(([x,y])=>new THREE.Vector2(x,y)).reverse();
  const crown=new THREE.Mesh(new THREE.LatheGeometry(profile,18),mats.cloth({color,roughness:0.85}));
  const band=new THREE.Mesh(new THREE.CylinderGeometry(0.117,0.12,0.03,18,1,true),mats.cloth({color:0x5a2a20,roughness:0.8}));band.position.y=0.04;
  hat.add(crown,band);hat.rotation.set(0.16,0,-0.12);hat.position.y=0.05;
  const straw=new THREE.InstancedMesh(new THREE.BoxGeometry(0.014,0.01,0.3),mats.cloth({color:0xb8943c,roughness:0.95}),46);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3();
  for(let i=0;i<46;i++){
    const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*0.5;
    m.compose(p.set(Math.cos(a)*r,0.008+rnd()*0.035*(1-r*1.6),Math.sin(a)*r),q.setFromEuler(e.set((rnd()-0.5)*0.3,rnd()*6.3,0,'YXZ')),s.set(1,1,0.6+rnd()*0.7));
    straw.setMatrixAt(i,m);
  }
  g.add(straw);
  g.userData.pose=()=>{};
  return g;
}
