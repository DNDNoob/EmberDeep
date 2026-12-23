// Small animals of the island: terns, reef fish, a green sea turtle and butterflies. They face -z, about life size, in the tropical.js vertex format:
// aux.x is how far a wing, fin or tail beats (the sign tells the side), aux.y a second joint, aux.w the surface (3 skin and feather, 2 thin wing).
import * as THREE from 'three';
import {TAU,clamp,lerp} from '../lib/math.js';
import {adaptPose} from '../lib/anim.js';
import {Mesher,V,tint,mixc} from './tropical.js';

// a smooth body along z: ring(t) gives [z, half width, half height, y]
export function body(m,n,seg,ring,col,kind=3,flex=()=>0){
  const b=m.count,q=V(),nn=V();for(let i=0;i<=n;i++){const t=i/n,[z,w,h,y]=ring(t),[z2,w2]=ring(Math.min(1,t+0.02)),sl=(w2-w)/Math.max(1e-4,z2-z);
    for(let j=0;j<=seg;j++){const a=j/seg*TAU,c=Math.cos(a),s=Math.sin(a);q.set(c*w,y+s*h,z);nn.set(c/Math.max(w,0.002),s/Math.max(h,0.002),0).normalize();nn.z=-sl;nn.normalize();m.v(q,nn,j/seg,t,col(t,s,c),flex(t),0,0,kind)}}
  for(let i=0;i<n;i++)for(let j=0;j<seg;j++){const k=b+i*(seg+1)+j;m.quad(k,k+seg+1,k+seg+2,k+1)}
}
// a flat fin or wing from a list of [x,z leading,z trailing,y]
export function sheet(m,rows,col,ax,kind=2,up=V(0,1,0)){
  const b=m.count,N=rows.length,M=4;rows.forEach((r,i)=>{for(let j=0;j<=M;j++){const v=j/M,cam=Math.sin(v*Math.PI)*0.06*(r[2]-r[1]);m.v(V(r[0],r[3]+cam,lerp(r[1],r[2],v)),up,i/(N-1),v,col(i/(N-1),v),...ax(i/(N-1),v),0,kind)}});
  for(let i=0;i<N-1;i++)for(let j=0;j<M;j++){const k=b+i*(M+1)+j;m.quad(k,k+M+1,k+M+2,k+1)}
}
const WHITE=[0.80,0.81,0.82],GRAY=[0.42,0.45,0.49],BLACK=[0.02,0.02,0.024];
export function tern(){
  const m=new Mesher();body(m,18,10,t=>[lerp(-0.20,0.19,t),0.045*Math.pow(Math.sin(Math.min(1,t*0.96+0.03)*Math.PI),0.75)*(t<0.2?0.72:1)+0.002,0.042*Math.pow(Math.sin(Math.min(1,t*0.96+0.03)*Math.PI),0.75)+0.002,0],(t,s)=>t<0.30&&s>0.15?BLACK:s>0.2?GRAY:WHITE);
  body(m,4,6,t=>[lerp(-0.275,-0.19,t),0.002+0.008*t,0.002+0.010*t,-0.004],()=>[0.62,0.10,0.03]);
  for(const s of [-1,1]){const R=[];for(let i=0;i<=9;i++){const t=i/9,x=0.03+t*0.47,sw=t<0.42?-0.035*t/0.42:-0.035+0.20*Math.pow((t-0.42)/0.58,1.4);R.push([s*x,-0.085+sw,-0.085+sw+lerp(0.125,0.012,Math.pow(t,1.25)),0.012])}sheet(m,R,(t,v)=>t>0.86?mixc(GRAY,BLACK,0.8):mixc(GRAY,WHITE,v*0.8),t=>[s*t,s*clamp((t-0.42)/0.58,0,1)])}
  for(const s of [-1,1])sheet(m,[[0,0.13,0.20,0],[s*0.022,0.14,0.27,0],[s*0.040,0.21,0.345,0]],()=>WHITE,()=>[0,0]);
  return m.build();
}
export const FISH=[{c:[0.88,0.58,0.02],s:[0.90,0.70,0.10],h:0.62},{c:[0.02,0.10,0.55],s:[0.03,0.30,0.80],h:0.42},{c:[0.80,0.76,0.62],s:[0.03,0.03,0.04],h:0.60,bars:1},{c:[0.80,0.20,0.03],s:[0.85,0.82,0.75],h:0.45,bars:1},{c:[0.20,0.50,0.48],s:[0.55,0.28,0.45],h:0.44}];
export function fish(kind=0){   // 0.2 m long; scaled per school
  const m=new Mesher(),F=FISH[kind%FISH.length],H=0.10*F.h*1.6,col=(t,s)=>{let c=F.bars?(Math.sin(t*19+0.6)>0.35?F.s:F.c):mixc(F.c,F.s,clamp(s*0.8+0.2,0,1));if(t<0.17&&t>0.09&&s>0.25&&s<0.75)c=BLACK;return tint(c,0.8+0.25*s)};
  const pr=t=>Math.pow(Math.sin(Math.min(1,t*0.90+0.055)*Math.PI),0.72)*(1-0.35*t);body(m,16,10,t=>[lerp(-0.10,0.072,t),0.016*pr(t)+0.001,H*0.5*pr(t)+0.004,0],col,3,t=>t*t);
  const fin=(a,k,c)=>{const b=m.count;for(const [y,z] of a)m.v(V(0,y,z),V(1,0,0),0,0,c,k(z),0,0,2);for(let i=1;i<a.length-1;i++)m.tri(b,b+i,b+i+1)},zb=z=>Math.pow(clamp((z+0.10)/0.172,0,1.6),2);
  fin([[0,0.062],[H*0.52,0.105],[H*0.20,0.092],[-H*0.20,0.092],[-H*0.52,0.105]],zb,F.s);fin([[H*0.38,-0.045],[H*0.78,-0.005],[H*0.62,0.045],[H*0.16,0.062]],zb,F.s);fin([[-H*0.38,0.0],[-H*0.70,0.035],[-H*0.16,0.062]],zb,F.s);
  for(const s of [-1,1]){const b=m.count;m.v(V(s*0.014,-0.006,-0.045),V(s,0.3,0),0,0,F.s,0,s*0.2,0,2);m.v(V(s*0.040,-0.016,-0.012),V(s,0.3,0),0,0,F.s,0,s,0,2);m.v(V(s*0.018,-0.022,-0.018),V(s,0.3,0),0,0,F.s,0,s*0.5,0,2);m.tri(b,b+1,b+2)}
  return m.build();
}
export function turtle(){
  const m=new Mesher(),A=[0.16,0.105,0.030],B=[0.36,0.25,0.085],SK=[0.23,0.22,0.12],b=m.count,N=26,M=30;
  for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){const e=j/N*Math.PI,a=i/M*TAU,sx=Math.sin(e)*Math.cos(a),sz=Math.sin(e)*Math.sin(a),y=Math.cos(e),w=0.30*(1-0.16*sz),h=y>0?0.135:0.055,hx=Math.sin(sx*9.5)*Math.sin(sz*7.5+(Math.abs(sx)>0.35?1.5:0)),edge=Math.abs(hx)<0.16?1:0;m.v(V(sx*w,y*h,sz*0.38+0.02),V(sx/w*0.3,y/h*0.14,sz/0.38*0.3).normalize(),0,0,y<-0.05?[0.60,0.52,0.30]:edge?tint(A,0.5):mixc(A,B,0.5+0.5*Math.sin(sx*31+sz*23)),0,0,0,3)}
  for(let j=0;j<N;j++)for(let i=0;i<M;i++){const k=b+j*(M+1)+i;m.quad(k,k+1,k+M+2,k+M+1)}
  body(m,10,10,t=>[lerp(-0.56,-0.33,t),0.062*Math.pow(Math.sin(Math.min(1,t*0.62+0.12)*Math.PI),0.6),0.055*Math.pow(Math.sin(Math.min(1,t*0.62+0.12)*Math.PI),0.6),0.012],(t,s)=>t>0.22&&t<0.36&&s>0.2&&s<0.8?BLACK:tint(mixc(SK,B,0.5+0.5*Math.sin(t*40)*Math.sin(s*9)),1));
  for(const s of [-1,1]){const R=[],Q=[];for(let i=0;i<=8;i++){const t=i/8;R.push([s*(0.20+0.44*t),-0.27+0.30*t*t,-0.27+0.30*t*t+0.155*(1-0.75*t*t),-0.01]);Q.push([s*(0.15+0.18*t),0.29+0.13*t,0.29+0.13*t+0.10*(1-0.5*t),-0.01])}const c=(t,v)=>mixc(SK,[0.42,0.38,0.19],0.5+0.5*Math.sin(t*37+v*9)*Math.sin(v*17));sheet(m,R,c,t=>[s*t,s*t*t],3);sheet(m,Q,c,t=>[s*t*0.35,0],3)}
  return m.build();
}
export function butterfly(kind=0){   // wingspan 9 cm
  const m=new Mesher(),C=[[[0.02,0.16,0.72],[0.05,0.42,0.90]],[[0.85,0.28,0.02],[0.92,0.55,0.06]],[[0.88,0.84,0.55],[0.90,0.88,0.75]]][kind%3];
  body(m,6,6,t=>[lerp(-0.012,0.016,t),0.0016,0.0016,0],()=>BLACK);
  for(const s of [-1,1])for(const [z0,L,w,off] of [[-0.007,0.045,0.032,-0.012],[0.004,0.034,0.030,0.014]]){const R=[];for(let i=0;i<=6;i++){const t=i/6,k=Math.sin(Math.min(1,0.25+t*0.72)*Math.PI);R.push([s*(0.001+L*t),z0+off*t-w*0.5*k,z0+off*t+w*0.5*k,0])}sheet(m,R,(t,v)=>t>0.80||v<0.08||v>0.93?BLACK:mixc(C[0],C[1],t*(0.5+0.5*Math.sin(v*18))),t=>[s*(0.15+t),0])}
  return m.build();
}
export const ISLAND_LIFE={tern,fish:s=>fish(s),turtle,butterfly:s=>butterfly(s)};
// catalog model: the same mesh in a plain material, beating its wings or fins by moving the vertices
export function islandAnimal(kind,{seed=0}={}){
  const geo=ISLAND_LIFE[kind](seed),g=new THREE.Group(),mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75,side:THREE.DoubleSide})),p=geo.attributes.position,a=geo.attributes.aux,rest=p.array.slice();mesh.castShadow=true;g.add(mesh);
  g.userData.pose=(t,o={})=>{const k=(o.speed??1)>0?1:0.25;for(let i=0;i<p.count;i++){const x=rest[i*3],y=rest[i*3+1],w=a.getX(i);if(kind==='fish')p.setX(i,x+Math.sin(t*9-w*2.2)*w*0.016*k);else p.setY(i,y+Math.abs(x)*Math.sin(t*(kind==='butterfly'?16:kind==='turtle'?1.6:5))*(kind==='butterfly'?1.3:0.5)*Math.min(1,Math.abs(w))*k)}p.needsUpdate=true};
  return adaptPose(g,['speed']);
}
