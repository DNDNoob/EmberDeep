// Things people left on the island: the door on the beach, a jetty with lanterns, an outrigger canoe, a sundial, a hammock and a fire ring.
// Same vertex format as tropical.js; aux.w picks the surface: 3 matte, 4 weathered wood, 5 bronze, 6 stone, 7 lamp glass, 8 cloth, 1 leaf, 2 petal.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {clamp,lerp,TAU} from '../lib/math.js';
import {adaptPose} from '../lib/anim.js';
import {Mesher,V,UP,tint,mixc,limb,blade,ball,flower} from './tropical.js';

const WOOD=[0.40,0.285,0.185],PALE=[0.60,0.485,0.365],DARK=[0.115,0.082,0.058],BRONZE=[0.62,0.42,0.19],IRON=[0.13,0.115,0.105],STONE=[0.34,0.32,0.29],ROPE=[0.42,0.33,0.20];
// a squared timber from a to b with chamfered edges, a little warped by age
function beam(m,a,b,w,h,{up=UP,col=WOOD,kind=4,r=Math.random,ch=0.012,seg=1,warp=0,uv=0}={}){
  const d=V().subVectors(b,a),L=d.length();d.normalize();const s=V().crossVectors(d,Math.abs(d.dot(up))>0.98?V(1,0,0):up).normalize(),u=V().crossVectors(s,d).normalize(),q=V(),n=V(),x=w/2,y=h/2,c=Math.min(ch,x*0.6,y*0.6);
  const P=[[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c],[-x+c,-y],[x-c,-y]],k=0.82+0.36*r(),o1=r()*6,off=r()*8,w1=(r()-0.5)*warp,w2=(r()-0.5)*warp;
  for(let e=0;e<8;e++){const A=P[e],B=P[(e+1)%8];n.set(0,0,0).addScaledVector(s,B[1]-A[1]).addScaledVector(u,-(B[0]-A[0])).normalize();const flat=e%2===0,g=flat?1:1.25;let last=-1;
    for(let i=0;i<=seg;i++){const t=i/seg,bow=Math.sin(t*Math.PI);const v0=m.count;for(const [K,E] of [[A,0],[B,1]]){q.copy(a).addScaledVector(d,L*t).addScaledVector(s,K[0]+w1*bow).addScaledVector(u,K[1]+w2*bow);m.v(q,n,off+(flat?E*Math.hypot(B[0]-A[0],B[1]-A[1]):0.01)*2.4+uv,L*t*0.55+o1,tint(col,k*g),0,0,0,kind)}if(last>=0)m.quad(last,last+1,v0+1,v0);last=v0}}
  for(const [E,sg] of [[a,-1],[b,1]]){n.copy(d).multiplyScalar(sg);const c0=m.v(E,n,off,o1,tint(col,k*0.8),0,0,0,kind);for(let e=0;e<8;e++){q.copy(E).addScaledVector(s,P[e][0]).addScaledVector(u,P[e][1]);m.v(q,n,off+P[e][0]*2,o1+P[e][1]*0.5,tint(col,k*0.72),0,0,0,kind)}for(let e=0;e<8;e++){const i=c0+1+e,j=c0+1+(e+1)%8;sg>0?m.tri(c0,i,j):m.tri(c0,j,i)}}
}
// a body of revolution about y: pts [radius,height]
function lathe(m,o,pts,seg,{col=STONE,kind=6,flute=0,flutes=20}={}){
  const b=m.count,n=V(),q=V();let len=0;for(let j=0;j<pts.length;j++){const A=pts[Math.max(0,j-1)],B=pts[Math.min(pts.length-1,j+1)],dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy)||1;if(j)len+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);
    for(let i=0;i<=seg;i++){const a=i/seg*TAU,f=1-(pts[j][2]?flute*Math.pow(Math.abs(Math.sin(a*flutes/2)),0.7):0),R=pts[j][0]*f;n.set(Math.cos(a)*dy/l,-dx/l,Math.sin(a)*dy/l).normalize();q.set(o.x+Math.cos(a)*R,o.y+pts[j][1],o.z+Math.sin(a)*R);m.v(q,n,i/seg*4,len,tint(col,f<1?0.6+0.4*f:1),0,0,0,kind)}}
  for(let j=0;j<pts.length-1;j++)for(let i=0;i<seg;i++){const k=b+j*(seg+1)+i;m.quad(k,k+seg+1,k+seg+2,k+1)}
}
const rope=(m,a,b,sag,R=0.016,seg=14)=>{const P=[];for(let i=0;i<=seg;i++){const t=i/seg;P.push(a.clone().lerp(b,t).add(V(0,-sag*4*t*(1-t),0)))}limb(m,P,()=>R,6,{col:(t,a2)=>tint(ROPE,0.75+0.35*Math.sin(a2*2+t*seg*9)),kind:3})};
const wrap=(m,p,R,n,r,gap=0.028)=>{for(let k=0;k<n;k++){const P=[];for(let i=0;i<=14;i++){const a=i/14*TAU;P.push(V(p.x+Math.cos(a)*R,p.y+k*gap+a/TAU*gap*0.6+(r()-0.5)*0.004,p.z+Math.sin(a)*R))}limb(m,P,()=>gap*0.52,5,{col:()=>tint(ROPE,0.8+0.3*r()),kind:3})}};

// ---- the door ----
export const DOOR_SIZE={w:1.12,h:2.24};
export function doorFrame(seed=1){
  const r=mulberry32(seed*71+3),m=new Mesher(),W=DOOR_SIZE.w,Hh=DOOR_SIZE.h,B={r,seg:6,warp:0.014,ch:0.022};
  for(const s of [-1,1]){beam(m,V(s*(W/2+0.13),-0.4,0),V(s*(W/2+0.12),Hh+0.16,0),0.24,0.26,{...B,up:V(0,0,1),col:PALE});beam(m,V(s*(W/2+0.015),0,-0.03),V(s*(W/2+0.015),Hh+0.02,-0.03),0.05,0.10,{...B,up:V(0,0,1),col:WOOD})}
  // a lintel with upturned ends, a cap board above it
  const P=[];for(let i=0;i<=8;i++){const t=i/4-1;P.push(V(t*(W/2+0.48),Hh+0.20+0.10*t*t,0))}for(let i=0;i<8;i++)beam(m,P[i],P[i+1].clone().addScaledVector(V().subVectors(P[i+1],P[i]).normalize(),0.006),0.30,0.20,{r:()=>0.5,col:PALE,ch:0.02});
  for(let i=0;i<8;i++)beam(m,P[i].clone().add(V(0,0.13,0)),P[i+1].clone().add(V(0,0.13,0)).addScaledVector(V().subVectors(P[i+1],P[i]).normalize(),0.006),0.42,0.055,{r:()=>0.35,col:WOOD});
  for(const s of [-1,1]){beam(m,V(s*(W/2+0.13),Hh-0.36,0),V(s*(W/2-0.16),Hh+0.08,0),0.08,0.12,{r,up:V(0,0,1),col:WOOD});wrap(m,V(s*(W/2+0.12),Hh-0.02,0),0.185,4,r)}
  // threshold: two worn steps, half in the sand
  const slab=(x,z,w,d,y,h)=>{const n=26,b=m.count;for(let j=0;j<=3;j++)for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a),k=Math.pow(Math.pow(Math.abs(c),5)+Math.pow(Math.abs(s),5),-0.2)*(1+0.025*Math.sin(a*7+x)),t=[1.02,1,0.965,0][j],yy=[y-h,y-0.05,y,y+0.008][j];m.v(V(x+c*k*w/2*t,yy,z+s*k*d/2*t),j<2?V(c,0.1+j*0.25,s).normalize():V(0,1,0),c*w,yy+s*d,tint(STONE,0.8+0.1*j),0,0,0,6)}for(let j=0;j<3;j++)for(let i=0;i<n;i++){const k=b+j*(n+1)+i;m.quad(k,k+n+1,k+n+2,k+1)}};
  slab(0,0.02,W+0.75,0.86,0.045,0.5);slab(0.05,0.62,W+0.25,0.62,-0.035,0.4);
  // creepers climbing one post and trailing over the lintel, in flower
  const leafy=(pts,n,sp,fl)=>{limb(m,pts,t=>0.013*(1-0.6*t),4,{col:()=>[0.13,0.105,0.05]});for(let i=0;i<n;i++){const t=r()*(pts.length-1.001),k=t|0,o=pts[k].clone().lerp(pts[k+1],t-k).add(V((r()-0.5)*sp,(r()-0.5)*sp,(r()-0.35)*sp)),c=mixc([0.035,0.095,0.018],[0.105,0.195,0.034],r()),a=r()*TAU;
      if(r()<fl)flower(m,o.add(V(0,0,0.05)),V((r()-0.5)*0.8,0.3,1).normalize(),0.052+0.02*r(),[[0.72,0.045,0.33],[0.85,0.55,0.25]],2,3,0.12,0.8);else blade(m,o,V(Math.cos(a),Math.sin(a)*0.6-0.45,0.35+0.4*r()).normalize(),V(0,0.4,1),0.10+0.06*r(),u=>0.042*Math.pow(Math.sin(Math.min(1,u*0.92+0.08)*Math.PI),0.7),2,{droop:0.5,fold:0.2,col:()=>c,bend0:0.05,bend1:0.12,phase:i})}};
  {const A=[];for(let i=0;i<=14;i++){const t=i/14,a=t*8;A.push(V(W/2+0.13+Math.cos(a)*0.165,t*(Hh+0.26),Math.sin(a)*0.17))}leafy(A,230,0.13,0.10);const C=[];for(let i=0;i<=12;i++){const t=i/12;C.push(V(lerp(W/2+0.3,-W/2-0.36,t),Hh+0.36+0.09*Math.pow(t*2-1,2)+0.02*Math.sin(t*17),0.10*Math.sin(t*11)))}leafy(C,330,0.22,0.24);
    for(let k=0;k<7;k++){const x=lerp(W/2+0.42,-W/2-0.25,(k+r()*0.6)/7),D=[],L=0.22+0.5*r()*(k<3?1.6:0.8);for(let i=0;i<=5;i++)D.push(V(x+0.03*Math.sin(i*1.7+k),Hh+0.36-L*i/5,0.16+0.02*i/5));leafy(D,Math.round(44*L)+12,0.10,0.22)}}
  return m.build();
}
// the leaf of the door, hinge at x=0, foot at y=0, opening toward -z
export function doorLeaf(seed=1){
  const r=mulberry32(seed*91+7),m=new Mesher(),W=DOOR_SIZE.w-0.02,Hh=DOOR_SIZE.h-0.02,n=6,w=W/n,TEAL=[0.055,0.215,0.225];
  for(let i=0;i<n;i++)beam(m,V(w*(i+0.5),0.02,0),V(w*(i+0.5)+(r()-0.5)*0.004,Hh,0),w-0.006,0.05,{r,up:V(0,0,1),col:mixc(TEAL,PALE,0.10+0.16*r()),ch:0.008});
  for(const z of [1,-1]){for(const y of [0.30,1.12,1.96])beam(m,V(0.02,y,z*0.038),V(W-0.02,y,z*0.038),0.030,0.15,{r,col:mixc(TEAL,PALE,0.18)});beam(m,V(0.08,0.40,z*0.036),V(W-0.08,1.04,z*0.036),0.026,0.12,{r,col:mixc(TEAL,PALE,0.24)});
    for(const y of [0.30,1.96]){beam(m,V(0,y,z*0.057),V(W*0.62,y,z*0.057),0.010,0.052,{r,col:IRON,kind:5,ch:0.003});for(let k=0;k<5;k++)ball(m,V(0.06+k*W*0.13,y,z*0.063),0.013,0.7,8,IRON,0,5)}
    // a ring of bronze on a round plate
    const c=V(W-0.13,1.10,z*0.060),R=[];for(let i=0;i<=26;i++){const a=i/26*TAU;R.push(V(c.x+Math.sin(a)*0.062,c.y-0.055+Math.cos(a)*0.062,c.z+z*(0.022-0.010*Math.cos(a))))}limb(m,R,()=>0.0085,8,{col:()=>BRONZE,kind:5});ball(m,c.clone(),0.046,0.98,18,BRONZE,0,5);ball(m,V(c.x,c.y,c.z+z*0.036),0.017,1,10,BRONZE,0,5)}
  // a round window of sea glass
  const wc=V(W/2,1.60,0);for(const z of [1,-1]){const R=[];for(let i=0;i<=36;i++){const a=i/36*TAU;R.push(V(wc.x+Math.cos(a)*0.165,wc.y+Math.sin(a)*0.165,z*0.034))}limb(m,R,()=>0.020,8,{col:()=>BRONZE,kind:5});const k=m.v(V(wc.x,wc.y,z*0.036),V(0,0,z),0,0,[0.10,0.42,0.40],0,0,0,7);for(let i=0;i<=30;i++){const a=i/30*TAU;m.v(V(wc.x+Math.cos(a)*0.158,wc.y+Math.sin(a)*0.158,z*0.030),V(0,0,z),0,0,[0.07,0.34,0.36],0,0,0,7)}for(let i=0;i<30;i++)z>0?m.tri(k,k+1+i,k+2+i):m.tri(k,k+2+i,k+1+i)}
  return m.build();
}
// ---- lantern ---- origin is the hook it hangs from
function lantern(m,o,r,s=1){
  const q=(x,y,z)=>V(o.x+x*s,o.y+y*s,o.z+z*s),R=[];for(let i=0;i<=14;i++){const a=i/14*TAU;R.push(q(Math.sin(a)*0.035,-0.035+Math.cos(a)*0.035,0))}limb(m,R,()=>0.004*s,5,{col:()=>BRONZE,kind:5});
  lathe(m,q(0,-0.36,0),[[0.001,0],[0.085,0],[0.092,0.012],[0.085,0.030],[0.072,0.034]].map(p=>[p[0]*s,p[1]*s]),18,{col:BRONZE,kind:5});lathe(m,q(0,-0.36,0),[[0.066,0.034],[0.071,0.09],[0.071,0.17],[0.060,0.215]].map(p=>[p[0]*s,p[1]*s]),18,{col:[1.0,0.62,0.25],kind:7});
  lathe(m,q(0,-0.36,0),[[0.075,0.212],[0.100,0.222],[0.070,0.256],[0.034,0.284],[0.018,0.300],[0.001,0.302]].map(p=>[p[0]*s,p[1]*s]),18,{col:BRONZE,kind:5});for(let i=0;i<4;i++){const a=i/4*TAU+0.4;limb(m,[q(Math.cos(a)*0.077,-0.33,Math.sin(a)*0.077),q(Math.cos(a)*0.079,-0.145,Math.sin(a)*0.079)],()=>0.0045*s,5,{col:()=>BRONZE,kind:5})}
}
// ---- jetty ---- runs along +z from z=0, deck top at y=0. Returns geometry with userData.lamps
export const JETTY={len:30,w:1.9,step:3.75};
export function jetty(seed=1){
  const r=mulberry32(seed*37+5),m=new Mesher(),{len:L,w:W,step:S}=JETTY,lamps=[];
  for(let z=0;z<L;){const w=0.135+0.045*r();beam(m,V(-W/2-0.05*r(),-0.03+(r()-0.5)*0.008,z+w/2),V(W/2+0.05*r(),-0.03+(r()-0.5)*0.008,z+w/2+(r()-0.5)*0.016),w,0.045,{r,col:r()<0.12?WOOD:PALE,seg:1,ch:0.007});if(r()<0.9)for(const s of [-1,1])ball(m,V(s*(W/2-0.12),-0.006,z+w/2),0.007,0.5,5,IRON,0,5);z+=w+0.012}
  for(const x of [-W/2+0.18,W/2-0.18])for(let z=0;z<L-0.1;z+=S)beam(m,V(x,-0.15,z),V(x,-0.15,Math.min(L,z+S)),0.09,0.19,{r,col:DARK});
  const tops=[[],[]];for(let i=0;i<=L/S;i++){const z=Math.min(L-0.16,Math.max(0.2,i*S));for(let k=0;k<2;k++){const s=k?1:-1,tall=(i+k)%2===1&&i>0,top=tall?1.95:0.95+0.1*r(),x=s*(W/2+0.04),P=[];for(let j=0;j<=6;j++)P.push(V(x+(r()-0.5)*0.022,lerp(-5.5,top,j/6),z+(r()-0.5)*0.022));limb(m,P,t=>0.092*(1-0.10*t),12,{col:t=>mixc(DARK,PALE,clamp(t*2.4-1.25,0,1)),kind:4,uk:0.6,vk:0.5,lump:(t,a)=>1+0.05*Math.sin(a*3+t*9)});ball(m,V(P[6].x,top,P[6].z),0.083,0.18,12,PALE,0,4);
      tops[k].push(V(x,0.80,z));wrap(m,V(x,0.755,z),0.098,3,r);if(z<1||z>L-1||tall)wrap(m,V(x,-0.22,z),0.10,4,r);
      if(tall){beam(m,V(x,top-0.16,z),V(x-s*0.42,top-0.10,z),0.045,0.055,{r,col:WOOD});beam(m,V(x,top-0.46,z),V(x-s*0.27,top-0.15,z),0.032,0.036,{r,col:WOOD});const h=V(x-s*0.36,top-0.145,z);lantern(m,h,r,1);lamps.push([h.x,h.y-0.25,h.z])}}
    beam(m,V(-W/2-0.02,-0.28,z),V(W/2+0.02,-0.28,z),0.10,0.12,{r,col:DARK});beam(m,V(-W/2,-0.42,z+0.05),V(W/2,-1.7,z+0.05),0.05,0.09,{r,col:DARK})}
  for(const T of tops)for(let i=0;i<T.length-1;i++)rope(m,T[i],T[i+1],0.20,0.017,18);
  // a ladder down to the water at the far end, a coil of rope, a woven basket
  for(const x of [-0.3,0.3])beam(m,V(x,0.55,L+0.06),V(x,-2.6,L+0.12),0.05,0.07,{r,col:DARK,up:V(0,0,1)});for(let y=-2.3;y<0.1;y+=0.32)limb(m,[V(-0.3,y,L+0.1),V(0.3,y,L+0.1)],()=>0.021,8,{col:()=>WOOD,kind:4});
  for(let k=0;k<4;k++){const P=[];for(let i=0;i<=30;i++){const a=i/30*TAU;P.push(V(0.62+Math.cos(a)*(0.19-0.012*k),0.018+k*0.032,L-1.5+Math.sin(a)*(0.19-0.012*k)))}limb(m,P,()=>0.017,6,{col:(t,a)=>tint(ROPE,0.8+0.3*Math.sin(a*2+t*160)),kind:3})}
  const g=m.build();g.userData.lamps=lamps;return g;
}
// ---- outrigger canoe ---- along x, keel at y=0
export function canoe(seed=1){
  const r=mulberry32(seed*53+9),m=new Mesher(),L=5.6,N=44,K=14,b=m.count,RED=[0.42,0.055,0.030],hull=(t,s,inn)=>{const x=(t-0.5)*L,e=Math.pow(Math.abs(t*2-1),2.6),w=0.30*Math.pow(1-e,0.62)+0.012-(inn?0.028:0),h=0.46+0.34*Math.pow(Math.abs(t*2-1),3.2),k=0.05+0.22*e,a=s*Math.PI*0.5;return V(x,k+(inn?0.03:0)+(h-k-(inn?0.03:0))*(1-Math.pow(Math.cos(a),0.85)),Math.sin(a)*Math.max(0.004,w))};
  for(const inn of [0,1]){const o=m.count;for(let i=0;i<=N;i++)for(let j=0;j<=K;j++){const t=i/N,s=j/K*2-1,p=hull(t,s,inn),du=hull(Math.min(1,t+0.01),s,inn).sub(hull(Math.max(0,t-0.01),s,inn)),dv=hull(t,Math.min(1,s+0.02),inn).sub(hull(t,Math.max(-1,s-0.02),inn)),n=V().crossVectors(du,dv).normalize();if(n.dot(V(0,-0.3,s))<0)n.negate();if(inn)n.negate();const band=!inn&&Math.abs(s)>0.80,dot=!inn&&Math.abs(s)>0.70&&Math.abs(s)<0.77;m.v(p,n,s*0.5,t*4,inn?tint(WOOD,0.75):band?RED:dot?[0.62,0.56,0.44]:tint(WOOD,0.9),0,0,0,4)}for(let i=0;i<N;i++)for(let j=0;j<K;j++){const k=o+i*(K+1)+j;m.quad(k,k+1,k+K+2,k+K+1)}}
  for(const s of [-1,1]){const P=[];for(let i=0;i<=N;i++){const p=hull(i/N,s,0);p.y+=0.012;P.push(p)}limb(m,P,()=>0.020,6,{col:()=>PALE,kind:4})}
  for(const t of [0.28,0.5,0.72]){const p=hull(t,1,1);beam(m,V(p.x,p.y-0.10,-p.z),V(p.x,p.y-0.10,p.z),0.17,0.022,{r,col:PALE})}
  // float on two sprung arms
  const F=[];for(let i=0;i<=10;i++){const t=i/10;F.push(V((t-0.5)*3.5,0.13+0.20*Math.pow(Math.abs(t*2-1),3),1.62))}limb(m,F,t=>0.085*Math.pow(Math.sin(clamp(t,0.02,0.98)*Math.PI),0.3)+0.004,12,{col:()=>PALE,kind:4,uk:0.5,vk:0.5});
  for(const x of [-0.85,0.85]){const P=[];for(let i=0;i<=10;i++){const t=i/10;P.push(V(x,0.57+0.16*Math.sin(t*2.6)-0.42*Math.pow(t,4),lerp(-0.42,1.62,t)))}limb(m,P,t=>0.030*(1-0.25*t),8,{col:()=>WOOD,kind:4,uk:0.4});for(const z of [-0.27,0.27])for(let k=0;k<4;k++)ball(m,V(x-0.03+k*0.02,0.57,z),0.036,0.9,8,ROPE,0,3);for(let k=0;k<5;k++)ball(m,V(x-0.04+k*0.02,0.21,1.62),0.075,0.95,8,ROPE,0,3)}
  // paddle across the thwarts
  limb(m,[V(-1.0,0.50,0.10),V(0.7,0.545,-0.06)],()=>0.016,8,{col:()=>PALE,kind:4});blade(m,V(0.66,0.545,-0.055),V(1,0.03,-0.09),V(0,1,0.2),0.62,t=>0.03+0.085*Math.sin(Math.min(1,t*0.9+0.05)*Math.PI),8,{droop:0,fold:0.04,col:()=>RED,bend0:0,bend1:0,flut:0,kind:4});
  return m.build();
}
// ---- sundial ---- the plate and its gnomon are two pieces, so the gnomon can turn
export function sundialBase(seed=1){
  const m=new Mesher();lathe(m,V(),[[0.62,-0.3],[0.62,0.06],[0.60,0.085],[0.44,0.09],[0.44,0.17],[0.42,0.19],[0.30,0.20],[0.255,0.24],[0.225,0.30,1],[0.205,0.55,1],[0.205,0.74,1],[0.225,0.80,1],[0.27,0.84],[0.33,0.865],[0.355,0.89],[0.355,0.925],[0.345,0.935],[0.001,0.936]],64,{flute:0.09,flutes:18});
  // hour marks and rings of bronze let into the stone
  const y=0.9395;for(let i=0;i<24;i++){const a=i/24*TAU,l=i%6?i%2?0.028:0.045:0.075,d=V(Math.cos(a),0,Math.sin(a));beam(m,V(d.x*0.315,y,d.z*0.315),V(d.x*(0.315-l),y,d.z*(0.315-l)),i%6?0.006:0.013,0.005,{col:BRONZE,kind:5,r:()=>0.5,ch:0.001})}
  for(const R of [0.325,0.205]){const P=[];for(let i=0;i<=60;i++){const a=i/60*TAU;P.push(V(Math.cos(a)*R,y-0.001,Math.sin(a)*R))}limb(m,P,()=>0.0035,6,{col:()=>BRONZE,kind:5})}
  void seed;return m.build();
}
export function sundialPlate(){   // gnomon points to -z; origin at the plate's center
  const m=new Mesher();lathe(m,V(),[[0.17,0],[0.17,0.010],[0.158,0.018],[0.001,0.019]],48,{col:BRONZE,kind:5});
  const prof=[[-0.145,0.018],[0.125,0.018],[0.118,0.05],[-0.10,0.205],[-0.132,0.205],[-0.128,0.10]],t=0.0065;for(const s of [-1,1]){const c=m.v(V(s*t,0.075,-0.05),V(s,0,0),0,0,BRONZE,0,0,0,5);for(const [z,y] of prof)m.v(V(s*t,y,z),V(s,0,0),0,0,tint(BRONZE,0.9),0,0,0,5);for(let i=0;i<prof.length;i++){const a=c+1+i,b=c+1+(i+1)%prof.length;s>0?m.tri(c,b,a):m.tri(c,a,b)}}
  for(let i=0;i<prof.length;i++){const [z0,y0]=prof[i],[z1,y1]=prof[(i+1)%prof.length],n=V(0,-(z1-z0),y1-y0).normalize();if(n.dot(V(0,(y0+y1)/2-0.09,(z0+z1)/2+0.04))<0)n.negate();const k=m.v(V(-t,y0,z0),n,0,0,BRONZE,0,0,0,5);m.v(V(t,y0,z0),n,0,0,BRONZE,0,0,0,5);m.v(V(t,y1,z1),n,0,0,BRONZE,0,0,0,5);m.v(V(-t,y1,z1),n,0,0,BRONZE,0,0,0,5);m.quad(k,k+1,k+2,k+3)}
  ball(m,V(0,0.215,-0.115),0.016,1,12,BRONZE,0,5);for(let i=0;i<8;i++){const a=i/8*TAU;limb(m,[V(Math.sin(a)*0.05,0.020,Math.cos(a)*0.05),V(Math.sin(a)*(i%2?0.09:0.145),0.020,Math.cos(a)*(i%2?0.09:0.145))],u=>0.006*(1-u)+0.001,5,{col:()=>[0.75,0.55,0.26],kind:5})}
  return m.build();
}
// ---- fire ring ----
export function fireRing(seed=1){
  const r=mulberry32(seed*17+2),m=new Mesher();for(let i=0;i<11;i++){const a=i/11*TAU+r()*0.2,R=0.52+0.05*r();ball(m,V(Math.cos(a)*R,0.05,Math.sin(a)*R),0.12+0.05*r(),0.75,12,tint(STONE,0.5+0.4*r()),0,6)}
  for(let i=0;i<6;i++){const a=i/6*TAU+r()*0.4,d=V(Math.cos(a),0,Math.sin(a));limb(m,[V(d.x*0.36,0.05,d.z*0.36),V(d.x*0.17,0.18,d.z*0.17),V(-d.x*0.02,0.36,-d.z*0.02)],t=>0.042*(1-0.2*t),9,{col:t=>mixc(WOOD,[0.02,0.018,0.016],clamp(t*2.2-0.3,0,1)),kind:3,lump:(t,b)=>1+0.08*Math.sin(b*4+t*7)})}
  for(let i=0;i<34;i++){const a=r()*TAU,R=0.36*Math.sqrt(r());ball(m,V(Math.cos(a)*R,0.012,Math.sin(a)*R),0.022+0.02*r(),0.7,6,[0.03,0.026,0.024],0,3)}
  for(const [a,L] of [[0.6,1.5],[2.5,1.35],[4.35,1.6]]){const c=V(Math.cos(a)*1.55,0.17,Math.sin(a)*1.55),t=V(-Math.sin(a),0,Math.cos(a)).multiplyScalar(L/2);limb(m,[c.clone().sub(t),c.clone(),c.clone().add(t)],()=>0.19,16,{col:()=>PALE,kind:4,uk:0.8,vk:0.5,lump:(u,b)=>1+0.05*Math.sin(b*3+u*4)});for(const s of [-1,1]){const e=c.clone().addScaledVector(t,s),n=t.clone().normalize().multiplyScalar(s),k=m.v(e,n,0,0,PALE,0,0,0,3);const u=V(0,1,0),w=V().crossVectors(n,u);for(let i=0;i<=16;i++){const b=i/16*TAU;m.v(e.clone().addScaledVector(u,Math.cos(b)*0.195).addScaledVector(w,Math.sin(b)*0.195),n,0,0,tint(WOOD,0.9),0,0,0,3)}for(let i=0;i<16;i++)m.tri(k,k+1+i,k+2+i)}}
  return m.build();
}
// ---- hammock ---- slung from (0,0,0) to (len,0,0)
export function hammock(len=4.2){
  const m=new Mesher(),N=40,K=12,b=m.count,L=len-1.1,at=(t,s)=>{const e=Math.pow(Math.sin(clamp(t,0,1)*Math.PI),0.5),w=0.62*e+0.03,y=-0.18-0.62*4*t*(1-t)*0.92+0.24*s*s*e;return V(0.55+t*L,y,s*w)};
  for(let i=0;i<=N;i++)for(let j=0;j<=K;j++){const t=i/N,s=j/K*2-1,p=at(t,s),n=V().crossVectors(at(t,s+0.05).sub(at(t,s-0.05)),at(t+0.01,s).sub(at(t-0.01,s))).normalize();if(n.y<0)n.negate();const st=Math.floor((s*0.5+0.5)*11.99),c=[[0.70,0.64,0.52],[0.55,0.10,0.055],[0.70,0.64,0.52],[0.75,0.42,0.08],[0.06,0.28,0.30]][st%5];m.v(p,n,s,t*5,c,0.3*Math.sin(t*Math.PI),0,0,8)}
  for(let i=0;i<N;i++)for(let j=0;j<K;j++){const k=b+i*(K+1)+j;m.quad(k,k+1,k+K+2,k+K+1)}
  for(const e of [0,1]){const a=V(e?len:0,0,0),k=V(e?len-0.22:0.22,-0.07,0);limb(m,[a,k],()=>0.013,6,{col:()=>ROPE,kind:3});for(let j=0;j<=8;j++)limb(m,[k,at(e?0.995:0.005,j/4-1)],()=>0.0045,4,{col:()=>ROPE,kind:3})}
  return m.build();
}
// ---- fale ---- an open beach shelter: six posts, a pole frame and a deep thatch. Floor at y=0, long side along x
export function fale(seed=1){
  const r=mulberry32(seed*29+11),m=new Mesher(),X=2.35,Z=1.55,E=2.05,T=3.65,RX=1.15,pole=(a,b,R,c=WOOD)=>limb(m,[a,a.clone().lerp(b,0.5).add(V((r()-0.5)*0.03,(r()-0.5)*0.03,(r()-0.5)*0.03)),b],t=>R*(1-0.12*t),9,{col:()=>tint(c,0.85+0.3*r()*0+0.1),kind:4,uk:0.5,vk:0.5});
  for(const x of [-X,X])for(const z of [-Z,Z]){pole(V(x,-0.6,z),V(x*0.985,E+0.12,z*0.985),0.082,PALE);wrap(m,V(x*0.985,E-0.08,z*0.985),0.092,6,r)}
  for(const z of [-Z,Z]){pole(V(-X-0.35,E+0.07,z),V(X+0.35,E+0.07,z),0.060);pole(V(-X-0.02,E*0.62,z),V(-X+0.5,E,z),0.03);pole(V(X+0.02,E*0.62,z),V(X-0.5,E,z),0.03)}for(const x of [-X,X])pole(V(x,E+0.15,-Z-0.3),V(x,E+0.15,Z+0.3),0.055);
  pole(V(-RX-0.2,T-0.06,0),V(RX+0.2,T-0.06,0),0.055);const ex=X+0.62,ez=Z+0.62,ey=E-0.27;
  for(let i=0;i<=6;i++){const x=lerp(-RX,RX,i/6);for(const s of [-1,1])pole(V(x*1.02,T-0.1,0),V(lerp(-ex,ex,i/6)*0.93,ey+0.16,s*ez*0.93),0.026)}for(const s of [-1,1])for(let i=-1;i<=1;i++)pole(V(s*RX,T-0.1,0),V(s*ex*0.93,ey+0.16,i*ez*0.6),0.026);
  // thatch in overlapping courses, each strand lying down the slope
  const rows=11,face=(A,B,C,D,nn)=>{for(let k=0;k<rows;k++){const t=(k+1)/rows,L=A.clone().lerp(C,t),R=B.clone().lerp(D,t),w=L.distanceTo(R),n=Math.max(3,Math.round(w/0.062)),dn=C.clone().sub(A).add(D).sub(B).normalize();for(let i=0;i<n;i++){const u=(i+r())/n,o=L.clone().lerp(R,u).addScaledVector(dn,-0.62-0.05*r()).addScaledVector(nn,0.035+0.045*r()),c=mixc([0.36,0.265,0.135],[0.52,0.43,0.26],r()),q=0.72+0.35*r();
        blade(m,o,dn.clone().add(V((r()-0.5)*0.12,(r()-0.5)*0.04,(r()-0.5)*0.12)),nn,0.66+0.16*r(),v=>0.042*(1-0.45*v*v),2,{droop:k===rows-1?0.35:0.08,fold:0.12,col:v=>tint(c,q*(0.62+0.5*v)),bend0:0,bend1:k===rows-1?0.12:0.02,flut:k===rows-1?0.6:0.05,phase:i,kind:3})}}};
  const a=V(-RX,T,0),b=V(RX,T,0),c0=V(-ex,ey,ez),c1=V(ex,ey,ez),d0=V(-ex,ey,-ez),d1=V(ex,ey,-ez);face(a,b,c0,c1,V(0,ez,T-ey).normalize());face(b,a,d1,d0,V(0,ez,-(T-ey)).normalize());face(b.clone(),b.clone(),c1,d1,V(T-ey,ex-RX,0).normalize());face(a.clone(),a.clone(),d0,c0,V(-(T-ey),ex-RX,0).normalize());
  for(let i=0;i<150;i++){const x=lerp(-RX-0.25,RX+0.25,r()),s=r()<0.5?-1:1;blade(m,V(x,T+0.05+0.03*r(),-s*0.12),V((r()-0.5)*0.3,0.12,s).normalize(),UP,0.55,v=>0.045*(1-0.4*v*v),4,{droop:1.5,fold:0.1,col:v=>tint([0.42,0.33,0.18],0.7+0.4*r()),bend0:0,bend1:0.03,flut:0.1,phase:i,kind:3})}
  // a slatted bench along the back, a lantern under the ridge
  for(let k=0;k<4;k++)beam(m,V(-1.5,0.42,-Z+0.10+k*0.125),V(1.5,0.42,-Z+0.10+k*0.125),0.11,0.035,{r,col:PALE});for(const x of [-1.3,0,1.3])for(const z of [-Z+0.14,-Z+0.44])beam(m,V(x,-0.3,z),V(x,0.40,z),0.065,0.065,{r,col:WOOD,up:V(0,0,1)});
  rope(m,V(0,T-0.1,0),V(0,2.62,0),0,0.006,3);lantern(m,V(0,2.62,0),r,1.1);const g=m.build();g.userData.lamps=[[0,2.36,0]];return g;
}
// ---- hang glider ---- nose toward -z; the origin is the head of whoever hangs under it. Dressed in sailcloth over a bamboo frame
export function glider(seed=1){
  const r=mulberry32(seed*53+9),m=new Mesher(),SPAN=5.1,NOSE=V(0,1.02,-2.25),CREAM=[0.74,0.69,0.58],CORAL=[0.66,0.135,0.075],GOLD=[0.78,0.47,0.085],TEAL=[0.035,0.235,0.255],BAM=[0.50,0.36,0.17];
  const lead=u=>V(u*SPAN,NOSE.y+0.05+0.42*u*u,NOSE.z+u*3.15-0.20*Math.sin(u*Math.PI)),trail=u=>{const k=u*7,sc=0.10*Math.abs(Math.sin(k*Math.PI));return V(u*SPAN*0.985,NOSE.y-0.02+0.50*u*u,lerp(1.75,NOSE.z+3.55,Math.pow(u,0.62))-sc)};
  const at=(u,v,s)=>{const a=lead(u),b=trail(u),p=a.lerp(b,v);p.y+=(0.20*(1-0.55*u))*Math.sin(Math.PI*Math.pow(v,0.62))+0.055*Math.sin(u*7*Math.PI)**2*v;p.x*=s;return p},hue=(u,v)=>{const w=u*7,k=Math.floor(w),e=Math.min(w-k,k+1-w);let c=k===0?CREAM:k<3?CORAL:k===3?GOLD:k===4?CREAM:TEAL;if(v<0.10)c=TEAL;return tint(c,(e<0.03||v>0.965?0.72:1)*(0.96+0.06*Math.sin(v*60)))};
  for(const s of [-1,1]){const N=42,K=12,b=m.count,q=V(),a=V(),d=V();for(let i=0;i<=N;i++)for(let j=0;j<=K;j++){const u=i/N,v=j/K,p=at(u,v,s);a.subVectors(at(Math.min(1,u+0.01),v,s),at(Math.max(0,u-0.01),v,s));d.subVectors(at(u,Math.min(1,v+0.02),s),at(u,Math.max(0,v-0.02),s));q.crossVectors(d,a).normalize();if(q.y<0)q.negate();m.v(p,q,u*5,v*3,hue(u,v),0,v*v*(1.2+u*2),u*9+s,8)}
    for(let i=0;i<N;i++)for(let j=0;j<K;j++){const k=b+i*(K+1)+j;s>0?m.quad(k,k+1,k+K+2,k+K+1):m.quad(k,k+K+1,k+K+2,k+1)}
    limb(m,Array.from({length:12},(_,i)=>{const p=lead(i/11);p.x*=s;return p}),t=>0.034*(1-0.3*t),9,{col:(t,a2)=>tint(BAM,0.8+0.25*Math.sin(t*46)**2),kind:4,uk:0.4,vk:1});
    for(let k=1;k<7;k++){const P=[];for(let i=0;i<=8;i++){const p=at(k/7,0.02+0.96*i/8,s);p.y-=0.012;P.push(p)}limb(m,P,()=>0.010,5,{col:()=>BAM,kind:4})}}
  const pole=(a,b,R,n=9)=>limb(m,[a,a.clone().lerp(b,0.5),b],()=>R,n,{col:t=>tint(BAM,0.82+0.22*Math.sin(t*31)**2),kind:4,uk:0.4,vk:1}),K0=V(0,NOSE.y-0.03,NOSE.z-0.05),K1=V(0,NOSE.y-0.05,1.95);pole(K0,K1,0.032);
  {const L=lead(0.52),R=L.clone();R.x*=-1;const c=V(0,NOSE.y+0.03,-0.52);pole(L,c,0.028);pole(R,c,0.028)}
  // the control bar the pilot holds, laced to the keel
  const top=V(0,NOSE.y-0.04,-0.62),BL=V(-0.68,-0.64,-1.02),BR=V(0.68,-0.64,-1.02);pole(top,BL,0.017);pole(top,BR,0.017);limb(m,[BL,V(0,-0.655,-1.035),BR],()=>0.016,10,{col:t=>Math.abs(Math.abs(t-0.5)-0.24)<0.10?[0.10,0.055,0.03]:tint(BAM,0.95),kind:4,uk:0.4,vk:1});for(const B of [BL,BR])wrap(m,B.clone().add(V(0,0.02,0)),0.032,4,r,0.016);wrap(m,top.clone().add(V(0,-0.03,0)),0.045,5,r,0.018);
  for(const B of [BL,BR]){const s=Math.sign(B.x),w=lead(0.52);w.x*=s;for(const p of [K0,K1,w])limb(m,[B,p],()=>0.0035,4,{col:()=>[0.16,0.14,0.12],kind:3})}
  // streamers at the wing tips
  for(const s of [-1,1])for(let k=0;k<2;k++)blade(m,V(s*SPAN*0.985,NOSE.y+0.45,NOSE.z+3.45),V(s*0.15,0,1).normalize(),UP,0.7+0.3*k,()=>0.028,8,{droop:0.25,fold:0,col:()=>k?CORAL:GOLD,bend0:0,bend1:0.5,flut:4,phase:k*2+s,kind:8});
  return m.build();
}
export function hangingLantern(){const m=new Mesher();lantern(m,V(),null,1);return m.build()}
export const ISLAND_PROPS={doorFrame,doorLeaf,jetty,canoe,sundialBase,sundialPlate,fireRing,fale,glider,hangingLantern,hammock:()=>hammock()};
export function islandProp(kind,{seed=1}={}){
  const g=new THREE.Group(),m=new THREE.Mesh(ISLAND_PROPS[kind](seed),new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.7,side:THREE.DoubleSide}));m.castShadow=m.receiveShadow=true;g.add(m);g.userData.pose=()=>{};return adaptPose(g,[]);
}
