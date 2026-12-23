// Things from under the island's volcano: clusters of glowing crystal. Same vertex format as tropical.js; aux.x is how far up its own spike a
// vertex is (0 root, 1 tip) and aux.y tells the spikes of a cluster apart.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {TAU} from '../lib/math.js';
import {adaptPose} from '../lib/anim.js';
import {Mesher,V} from './tropical.js';

// a cluster about 1 m tall growing along +y from the origin
export function crystalCluster(seed=1,{n=17}={}){
  const r=mulberry32(seed*131+17),m=new Mesher(),q=V(),nn=V();
  for(let k=0;k<n;k++){
    const main=k===0,a=r()*TAU,big=k<6,lean=main?0.06+0.1*r():big?0.16+0.42*r():0.35+0.6*r(),L=main?1:big?(0.42+0.42*r())*(1.12-0.45*lean):0.17+0.17*r(),R=L*(0.105+0.05*r())*(big?1:1.5),d=V(Math.cos(a)*lean,1,Math.sin(a)*lean).normalize(),o=V(Math.cos(a)*(main?0:big?0.10+0.06*r():0.16+0.12*r()),-0.10,Math.sin(a)*(main?0:big?0.10+0.06*r():0.16+0.12*r()));
    const s=V().crossVectors(d,Math.abs(d.x)<0.8?V(1,0,0):V(0,0,1)).normalize(),u=V().crossVectors(d,s),tw=r()*TAU,cut=0.70+0.14*r(),tip=o.clone().addScaledVector(d,L+0.1).addScaledVector(s,(r()-0.5)*R*0.7);
    const ring=(t,w)=>Array.from({length:6},(_,i)=>{const b=tw+i/6*TAU,j=1+0.16*Math.sin(i*2.4+k*1.7);return o.clone().addScaledVector(d,t*(L+0.1)).addScaledVector(s,Math.cos(b)*R*w*j).addScaledVector(u,Math.sin(b)*R*w*j)});
    const A=ring(0,0.72),B=ring(cut*0.9,1),C=ring(cut,0.95),id=k/n+0.03;
    const face=(P,T)=>{nn.subVectors(P[1],P[0]).cross(q.subVectors(P[2],P[0])).normalize();const b=m.count;P.forEach((p,i)=>m.v(p,nn,i,T[i],[1,1,1],T[i],id,0,3));for(let i=1;i<P.length-1;i++)m.tri(b,b+i,b+i+1)};
    for(let i=0;i<6;i++){const j=(i+1)%6;face([A[i],B[i],B[j],A[j]],[0,cut*0.9,cut*0.9,0]);face([B[i],C[i],C[j],B[j]],[cut*0.9,cut,cut,cut*0.9]);face([C[i],tip,C[j]],[cut,1,cut])}
  }
  return m.build();
}
export const ISLAND_CAVE={crystal:crystalCluster};
export const CRYSTAL_TINTS=[0x7fe9ff,0xb48cff,0xff8fb8];
// a cluster to look at on its own: seed also picks one of three colors
export function islandCrystal({seed=1}={}){
  const g=new THREE.Group(),c=CRYSTAL_TINTS[seed%3],mat=new THREE.MeshPhysicalMaterial({color:c,emissive:c,emissiveIntensity:0.35,roughness:0.15,transmission:0,clearcoat:1,flatShading:true});
  g.add(new THREE.Mesh(crystalCluster(seed),mat));return adaptPose(g,t=>{mat.emissiveIntensity=0.35+0.08*Math.sin(t*0.9)});
}
