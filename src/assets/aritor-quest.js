// What stands at the places of the side quests, in the mesh format of docs/aritor.md: a kerbed bed of horror blossoms with its hoops, the
// cloths that go over it and the pile they wait in, gaton flowers, faddras stalks (and their stubs), and for the small farm new roots, the bed of
// seed pods, a pod, a hanging bridge and an island in its first year. Front -z, y 0 the ground (the lake for the bridge and the new island).
// src/aritor/quest-places.js says where, src/aritor/quest-view.js draws them.
import {Kit,MAT} from './aritor-kit.js';
import {strew} from './aritor-gardens.js';
import {islandRim} from './aritor-isles.js';
import {trestocur} from './aritor-boats.js';
import {COL,drain} from './aritor-masonry.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

const {STONE,MARBLE,TIMBER,CLOTH,LEAVES,PAINT,GADINIUM,FADDRAS}=MAT;
const rng=s=>mulberry32((s|0)*7919+57),tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const SOIL=[0.075,0.048,0.03],BARK=[0.155,0.095,0.05],ROPE=[0.36,0.28,0.15],GRAY=[0.27,0.215,0.145],MOSS=[0.075,0.135,0.028],LINEN=[0.66,0.60,0.47];

/* ---------- horror blossoms ---------- */
// one petal, both sides: from c outward along a, `q` long and `w` wide, black with its last quarter white
function petal(k,c,a,q,w,rise,curl,n=5){
  const X=Math.cos(a),Z=Math.sin(a),I=[];
  for(let i=0;i<=n;i++){const t=i/n,r=q*t*(1-0.22*rise*t),y=q*(rise*t-curl*t*t),half=w*Math.pow(Math.sin(Math.PI*(0.06+0.90*t)),0.8),tip=clamp((t-0.66)/0.14,0,1),e=rise-2*curl*t;
    for(let j=-1;j<=1;j++){const edge=Math.abs(j),b=clamp(tip+(edge&&t>0.6?0.25:0),0,1),d=0.55+0.45*edge;
      k.mat(PAINT,{color:[lerp(0.016*d,0.90,b),lerp(0.010*d,0.88,b),lerp(0.020*d,0.80,b)],seed:0.4});I.push(k.vert(c[0]+X*r-Z*j*half,c[1]+y+edge*half*0.35,c[2]+Z*r+X*j*half,-X*e*0.6+Z*j*0.4,0.9,-Z*e*0.6-X*j*0.4,j,t))}}
  for(let i=0;i<n;i++)for(let j=0;j<2;j++){const p=I[i*3+j],o=I[i*3+j+1],v=I[i*3+3+j],z=I[i*3+4+j];k.face(p,o,v);k.face(v,o,z);k.face(p,v,o);k.face(v,z,o)}
}
// a flower: seven petals laid open, an inner cup of four, a heart of ash-gray pollen
function horror(k,r,x,y,z,q,face,lean,lod){
  const a0=r()*TAU;
  k.push();k.move(x,y,z).turn(face);k._mul([1,0,0,0,0,Math.cos(lean),-Math.sin(lean),0,0,Math.sin(lean),Math.cos(lean),0]);
  if(lod){for(let i=0;i<5;i++)petal(k,[0,0,0],a0+i*TAU/5,q,q*0.3,0.4,0.34,3);k.mat(PAINT,{color:[0.36,0.33,0.36]});k.sphere(0,q*0.13,0,q*0.13,q*0.11,q*0.13,{seg:4,rings:3});k.pop();return}
  for(let i=0;i<7;i++)petal(k,[0,0,0],a0+i*TAU/7,q*(0.92+r()*0.16),q*0.25,0.34+r()*0.14,0.30+r()*0.12);
  for(let i=0;i<4;i++)petal(k,[0,q*0.03,0],a0+0.4+i*TAU/4,q*0.55,q*0.17,1.0,0.25);
  k.mat(PAINT,{color:[0.36,0.33,0.36]});k.sphere(0,q*0.13,0,q*0.13,q*0.11,q*0.13,{seg:8,rings:5});
  for(let i=0;i<7;i++){const a=i*2.4;k.mat(PAINT,{color:[0.62,0.58,0.62]});k.sphere(Math.cos(a)*q*0.09,q*0.23,Math.sin(a)*q*0.09,q*0.026,q*0.026,q*0.026,{seg:4,rings:3})}
  k.pop();
}
// a bed w across (x) and d long (z): a low marble kerb, turned earth, plants in rows, and iron hoops that bear the cloths
export const HOOP={h:1.02,over:0.16};
export const hoopAt=(w,t)=>{const a=Math.PI*(1-t);return [Math.cos(a)*(w/2-0.02),0.36+Math.sin(a)*(HOOP.h-0.36)]};   // t 0..1 across
// (a generator, a few plants a step, into the kit it is given; horrorBed runs it through)
export const horrorBed=o=>{const k=new Kit();drain(horrorBedSteps(k,o));return k.build()};
export function*horrorBedSteps(k,{seed=1,w=1.9,d=7.2,sections=3,lod=0}={}){
  const r=rng(seed+3),X=w/2,Z=d/2;
  k.mat(MARBLE,{color:COL.warm,seed:r()});for(const s of [-1,1]){k.box(s*X-0.1,-0.5,-Z-0.1,s*X+0.1,0.36,Z+0.1,{bevel:0.02});k.box(-X+0.1,-0.5,s*Z-0.1,X-0.1,0.36,s*Z+0.1,{faces:'nst'});}
  for(const a of [-1,1])for(const b of [-1,1])k.box(a*X-0.15,-0.5,b*Z-0.15,a*X+0.15,0.44,b*Z+0.15,{bevel:0.02});
  k.mat(MAT.ROCK,{color:SOIL,seed:0.3});const n=lod?4:9,m=lod?8:26,P=(i,j)=>{const x=lerp(-X+0.08,X-0.08,i/n),z=lerp(-Z+0.08,Z-0.08,j/m);return [x,0.23+0.05*Math.sin(x*7.2+1.5)+0.02*Math.sin(z*9+x*5),z]};
  for(let j=0;j<m;j++)for(let i=0;i<n;i++)k.quad(P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j));
  // hoops at the ends of every section, tied along the top
  k.mat(PAINT,{color:[0.05,0.047,0.045]});for(let i=0;i<=sections;i++)for(const o of i?i<sections?[0]:[-0.03]:[0.03]){const z=-Z+d*i/sections+o,p=[];for(let t=0;t<=12;t++){const [x,y]=hoopAt(w,t/12);p.push([x,y,z])}k.tube(p,0.017,{seg:lod?3:6,caps:false})}
  for(const t of [0.24,0.5,0.76]){const [x,y]=hoopAt(w,t);k.tube([[x,y,-Z],[x,y,Z]],0.011,{seg:4,caps:false})}
  // the plants
  const rows=4,per=Math.round(d/0.42);for(let i=0;i<rows;i++)for(let j=0;j<per;j++){if(j%4===0)yield;if(r()<0.10)continue;const x=lerp(-X+0.3,X-0.3,i/(rows-1))+(r()-0.5)*0.16,z=lerp(-Z+0.28,Z-0.28,(j+0.5*(i&1))/(per-0.5))+(r()-0.5)*0.14,h=0.30+r()*0.24-Math.abs(x)*0.1,lx=(r()-0.5)*0.12,lz=(r()-0.5)*0.12,y=0.25;
    k.mat(LEAVES,{color:[0.032,0.052,0.036],y:0.01,seed:r()});k.tube([[x,y-0.03,z],[x+lx*0.4,y+h*0.5,z+lz*0.4],[x+lx,y+h,z+lz]],0.012,{seg:lod?3:5,caps:false});
    const a0=r()*TAU;for(let q=0;q<(lod?3:6);q++){const a=a0+q*TAU/6+r()*0.4,l=0.17+r()*0.1,b=h*(0.1+q*0.09),c=Math.cos(a),s=Math.sin(a),e=0.045;k.mat(LEAVES,{color:tint([0.04,0.062,0.042],0.7+r()*0.7),y:0.012,seed:r()});
      const B=[x,y+b,z],M=[x+c*l*0.55,y+b+0.07,z+s*l*0.55],T=[x+c*l,y+b+0.02,z+s*l],L=[M[0]-s*e,M[1]+0.015,M[2]+c*e],R=[M[0]+s*e,M[1]+0.015,M[2]-c*e];for(const [p,o,v] of [[B,M,L],[M,T,L],[B,R,M],[M,R,T]]){k.tri(p,o,v);k.tri(p,v,o)}}
    if(r()<0.13){k.mat(PAINT,{color:[0.02,0.014,0.024]});k.sphere(x+lx,y+h+0.04,z+lz,0.034,0.06,0.034,{seg:6,rings:5});k.mat(PAINT,{color:[0.8,0.78,0.7]});k.sphere(x+lx,y+h+0.092,z+lz,0.013,0.02,0.013,{seg:5,rings:3})}
    else horror(k,r,x+lx,y+h,z+lz,lod?0.17:0.135+r()*0.05,r()*TAU,0.15+r()*0.5,lod)}
}

/* ---------- the cloths ---------- */
// a sheet that is rolled out over the hoops from its outer side: `lay(v)` rewrites the points for v 0 (a roll on the kerb) .. 1 (over the bed and
// hanging to the ground on both sides). A grid of (N+1) x (M+1) points for the sheet and a tube of (S+1) x (M+1) for the roll, both sides
const N=20,M=8,S=10;
export const COVER={points:((N+1)+(S+1))*(M+1),N,M,S};
// the path over the hoops from one kerb's foot to the other's, by length
const pathOf=w=>{const p=[[-w/2-HOOP.over,0.02],[-w/2-HOOP.over,0.30],[-w/2-0.06,0.40]];for(let i=1;i<24;i++){const [x,y]=hoopAt(w+0.08,i/24);p.push([x,y+0.035])}p.push([w/2+0.06,0.40],[w/2+HOOP.over,0.30],[w/2+HOOP.over,0.02]);let l=0;const s=[0];for(let i=1;i<p.length;i++){l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);s.push(l)}
  return {l,at(q){q=clamp(q,0,l);let i=1;while(i<p.length-1&&s[i]<q)i++;const t=(q-s[i-1])/(s[i]-s[i-1]||1),a=p[i-1],b=p[i],dx=(b[0]-a[0])/(s[i]-s[i-1]),dy=(b[1]-a[1])/(s[i]-s[i-1]);return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),dx,dy]}}};
// out: Float32Array of xyz from index o, in the section's frame. flip: -1 rolls from the other side. end: -1 or 1, the side of z where the bed
// ends and the sheet's last strip hangs down as a curtain
export function layCover(out,o,{v=0,w=1.9,d=2.4,flip=1,seed=1,end:shut=0}={}){
  const P=pathOf(w),end=lerp(0.34,P.l,v),R=0.035+0.085*Math.sqrt(1-v),D=d/2-0.02,wave=(s,z)=>Math.sin(z*5.1+seed*2+s*1.3)*0.014+Math.sin(z*11+seed)*0.006;let k=o;
  const put=(x,y,z)=>{out[k++]=x*flip;out[k++]=y;out[k++]=z};
  // between the hoops it sags a little, and its free ends flare
  for(let i=0;i<=N;i++){const s=end*i/N,[x,y,dx,dy]=P.at(s);for(let j=0;j<=M;j++){const hang=shut&&j===(shut<0?0:M),u=shut?(shut<0?(j-1)/(M-1):j/(M-1))*2-1:j/M*2-1,z=u*D;if(hang){const b=0.03*Math.sin(x*9+seed);put(x*(1-0.02),Math.min(y,0.30),shut*(D+0.07)+b);continue}const sag=(1-u*u)*0.05*clamp((y-0.4)*3,0,1),low=clamp(1-y/0.4,0,1),b=wave(s,z)*(1+low*2.4)+low*0.05*Math.sin(z*7+seed*3);put(x-dy*b,y+dx*b-sag,z*(1+low*0.03))}}
  const [x,y,dx,dy]=P.at(end),gone=v>0.985?0:1,cx=x-dy*R*gone,cy=y+dx*R*gone;for(let i=0;i<=S;i++){const a=i/S*TAU;for(let j=0;j<=M;j++){const z=(j/M*2-1)*D*1.01,q=(R*(0.92+0.08*Math.sin(j*2.3+seed)))*gone;put(cx+Math.cos(a)*q,cy+Math.sin(a)*q,z)}}
}
export function coverIndex(base){const I=[],W=M+1,strip=(o,n)=>{for(let i=0;i<n;i++)for(let j=0;j<M;j++){const a=o+i*W+j,b=a+1,c=a+W,d=c+1;I.push(a,b,c,c,b,d,a,c,b,c,d,b)}};strip(base,N);strip(base+(N+1)*W,S);return I}
// a bench of planks with the spare cloths folded on it, a coil of cord, pegs and a watering can
export function clothPile({seed=1}={}){
  const k=new Kit(),r=rng(seed+11);k.mat(TIMBER,{color:[0.20,0.12,0.06],seed:r()});for(const x of [-0.95,0.95]){k.box(x-0.05,-0.2,-0.3,x+0.05,0.44,-0.22);k.box(x-0.05,-0.2,0.22,x+0.05,0.44,0.3);k.box(x-0.04,0.1,-0.24,x+0.04,0.18,0.24)}
  for(let i=0;i<4;i++)k.box(-1.08,0.44,-0.34+i*0.172,1.08,0.485,-0.182+i*0.172,{bevel:0.008});
  const fold=(x,y,z,w,d,n,yaw,c)=>{k.push({x,y,z,yaw});for(let i=0;i<n;i++){const h=0.034,o=(r()-0.5)*0.03;k.mat(CLOTH,{color:tint(c,0.86+r()*0.24),seed:r()});k.box(-w/2+o,i*h+0.003,-d/2+o,w/2+o,(i+1)*h,d/2+o*0.6,{bevel:0.012})}k.pop()};
  fold(-0.62,0.485,0,0.62,0.5,7,0.06,LINEN);fold(0.1,0.485,0.02,0.6,0.48,5,-0.09,[0.50,0.42,0.28]);fold(-0.60,0.725,0.01,0.55,0.44,3,-0.2,[0.62,0.55,0.40]);
  // a coil of cord and wooden pegs
  k.mat(TIMBER,{color:ROPE});for(let i=0;i<3;i++){const p=[];for(let j=0;j<=14;j++){const a=j/14*TAU;p.push([0.76+Math.cos(a)*(0.13-i*0.012),0.505+i*0.028,Math.sin(a)*(0.13-i*0.012)])}k.tube(p,0.016,{seg:5,caps:false})}
  k.mat(TIMBER,{color:[0.30,0.2,0.1],seed:r()});for(let i=0;i<7;i++)k.tube([[0.60+i*0.035,0.50,-0.27+r()*0.02],[0.63+i*0.035,0.50,-0.12+r()*0.03]],0.011,{seg:5});
  // a watering can of lead-gray wiver under the bench end
  k.push({x:1.42,z:0.05,yaw:0.7});k.mat(MAT.WIVER,{color:[0.30,0.32,0.36],seed:r()});k.lathe([[0.001,0],[0.15,0],[0.16,0.03],[0.15,0.28],[0.13,0.31],[0.12,0.31]],16);k.tube([[0.14,0.07,0],[0.3,0.22,0],[0.42,0.38,0]],t=>0.026-t*0.008,{seg:7});k.sphere(0.43,0.39,0,0.045,0.03,0.045,{seg:8,rings:4});k.tube([[-0.14,0.06,0],[-0.27,0.16,0],[-0.24,0.33,0],[-0.02,0.42,0],[0.1,0.31,0]],0.013,{seg:6});k.pop();
  return k.build();
}

/* ---------- gaton flowers ---------- */
// a round patch of radius r: broad low leaves and tall stems of hanging bells. The bells are material FADDRAS with a negative parameter (their
// own color, lit from within): quest-view.js brings up the light in the dark hours
export function gatonPatch({seed=1,r:R=1.1,lod=0}={}){
  const k=new Kit(),r=rng(seed+19);
  // a ring of small stones
  const m=Math.round(R*(lod?7:11));for(let i=0;i<m;i++){const a=i/m*TAU,s=0.09+r()*0.05;k.mat(STONE,{color:tint([0.42,0.38,0.31],0.75+r()*0.5),seed:r()});k.sphere(Math.cos(a)*R,0.02,Math.sin(a)*R,s*1.3,s,s*1.2,{seg:lod?5:8,rings:lod?3:5})}
  k.mat(MAT.ROCK,{color:SOIL,seed:0.3});k.disc(0,0.035,0,R,lod?10:22);
  const n=Math.round(R*R*(lod?13:19));for(let i=0;i<n;i++){const a=i*2.4+r(),q=R*0.88*Math.sqrt((i+0.5)/n),x=Math.cos(a)*q,z=Math.sin(a)*q;
    for(let j=0;j<(lod?3:5);j++){const b=r()*TAU,l=0.18+r()*0.16,h=0.10+r()*0.12,c=Math.cos(b),s=Math.sin(b),e=l*0.27;k.mat(LEAVES,{color:tint([0.055,0.125,0.05],0.7+r()*0.7),y:0.012,seed:r()});
      const B=[x,0.04,z],Q=[x+c*l*0.6,h,z+s*l*0.6],T=[x+c*l,h*0.75,z+s*l],L=[Q[0]-s*e,h+0.03,Q[2]+c*e],D=[Q[0]+s*e,h+0.03,Q[2]-c*e];for(const [p,o,v] of [[B,Q,L],[Q,T,L],[B,D,Q],[Q,D,T]]){k.tri(p,o,v);k.tri(p,v,o)}}
    if(r()<0.72){const h=0.42+r()*0.34,b=r()*TAU,c=Math.cos(b),s=Math.sin(b),pts=[0,0.25,0.5,0.75,1].map(t=>[x+c*0.24*t*t,0.04+h*Math.sin(t*1.95),z+s*0.24*t*t]);k.mat(LEAVES,{color:[0.09,0.17,0.06],y:0.01,seed:r()});k.tube(pts,0.0085,{seg:lod?3:4,caps:false});
      for(let j=0;j<(lod?2:4);j++){const t=0.62+j*(lod?0.36:0.125),y=0.04+h*Math.sin(t*1.95),g=0.034+0.012*(1-t)+r()*0.008,hue=r();
        k.push({x:x+c*0.24*t*t+(j&1?-s:s)*0.03,y:y-0.028,z:z+s*0.24*t*t+(j&1?c:-c)*0.03,yaw:r()*TAU});k.mat(FADDRAS,{color:[lerp(0.36,0.58,hue),lerp(0.56,0.46,hue),lerp(0.98,0.92,hue)],y:-0.5,seed:r()});
        if(lod)k.sphere(0,-0.02,0,g*1.1,g*1.3,g*1.1,{seg:5,rings:4});else{const prof=[[g*0.18,g*0.9],[g*0.7,g*0.55],[g*0.95,-g*0.3],[g*1.35,-g*1.35]];k.lathe(prof.slice().reverse(),6,{ribs:0});k.lathe(prof.map(([a,b])=>[a*0.93,b]),6);for(let p=0;p<6;p++){const q=p*TAU/6;k.tri([Math.cos(q-0.4)*g*1.28,-g*1.3,Math.sin(q-0.4)*g*1.28],[Math.cos(q)*g*1.9,-g*1.62,Math.sin(q)*g*1.9],[Math.cos(q+0.4)*g*1.28,-g*1.3,Math.sin(q+0.4)*g*1.28]);k.tri([Math.cos(q-0.4)*g*1.28,-g*1.3,Math.sin(q-0.4)*g*1.28],[Math.cos(q+0.4)*g*1.28,-g*1.3,Math.sin(q+0.4)*g*1.28],[Math.cos(q)*g*1.9,-g*1.62,Math.sin(q)*g*1.9])}}
        k.pop()}}}
  return k.build();
}

/* ---------- faddras ---------- */
// a stand of stalks: jointed like cane, dull metal-red, each ending in a long head of beads. cut: only the stubs, when somebody has been
export const STAND={n:15,tops:s=>{const r=rng(s+31);return Array.from({length:15},(_,i)=>{const a=i*2.4+r()*0.5,q=0.30*Math.sqrt((i+0.4)/15),h=0.92+r()*0.5,l=0.06+r()*0.16;return {x:Math.cos(a)*q,z:Math.sin(a)*q,h,tx:Math.cos(a)*(q+l),tz:Math.sin(a)*(q+l)}})}};
export function faddrasStand({seed=1,cut=false,lod=0}={}){
  const k=new Kit(),r=rng(seed+37),m=lod?3:5;
  // a mound of earth with a few stones round it
  k.mat(MAT.ROCK,{color:SOIL,seed:0.3});k.lathe([[0.56,-0.12],[0.47,0.015],[0.3,0.055],[0.001,0.07]],lod?9:16);
  for(let i=0;i<(lod?7:13);i++){const a=(i+r()*0.5)/(lod?7:13)*TAU,s=0.055+r()*0.045;k.mat(STONE,{color:tint([0.40,0.35,0.28],0.75+r()*0.5),seed:r()});k.sphere(Math.cos(a)*0.5,0.01,Math.sin(a)*0.5,s*1.3,s*0.9,s*1.2,{seg:lod?5:7,rings:lod?3:4})}
  for(let i=0;i<(lod?8:22);i++){const a=r()*TAU,l=0.24+r()*0.26,w=0.02,c=Math.cos(a),s=Math.sin(a),x=c*0.12,z=s*0.12;k.mat(LEAVES,{color:tint([0.16,0.10,0.045],0.7+r()*0.7),y:0.01,seed:r()});const A=[x-s*w,0,z+c*w],B=[x+s*w,0,z-c*w],T=[x+c*l,0.26+r()*0.22,z+s*l];k.tri(A,B,T);k.tri(B,A,T)}
  for(const [i,o] of STAND.tops(seed).entries()){const at=t=>[lerp(o.x,o.tx,t*t),o.h*t,lerp(o.z,o.tz,t*t)],c=tint([0.30,0.085,0.045],0.75+r()*0.5);
    if(cut){const t=(0.10+r()*0.08);k.mat(TIMBER,{color:c,seed:r()});k.tube([at(0),at(t)],0.017,{seg:m,caps:false});k.mat(PAINT,{color:[0.62,0.30,0.16]});const p=at(t);k.disc(p[0],p[1]+0.001,p[2],0.017,6);continue}
    k.mat(TIMBER,{color:c,seed:r()});k.tube([0,0.2,0.4,0.6,0.8].map(at),t=>0.018-0.006*t,{seg:m,caps:false});
    if(!lod)for(const t of [0.16,0.33,0.5,0.66]){const p=at(t);k.mat(GADINIUM,{color:[0.45,0.13,0.06]});k.sphere(p[0],p[1],p[2],0.023,0.014,0.023,{seg:6,rings:4})}
    if(!lod&&i%2)for(const t of [0.33,0.5]){const p=at(t),a=i+t*9,w=0.013,l=0.24,X=Math.cos(a),Z=Math.sin(a);k.mat(LEAVES,{color:[0.20,0.10,0.04],y:0.02,seed:r()});const A=[p[0]-Z*w,p[1],p[2]+X*w],B=[p[0]+Z*w,p[1],p[2]-X*w],T=[p[0]+X*l,p[1]+0.16,p[2]+Z*l];k.tri(A,B,T);k.tri(B,A,T)}
    // the head: beads of the metal in a close spiral
    const n=lod?5:16;for(let j=0;j<n;j++){const t=0.8+0.2*j/(n-1),p=at(t),b=j*2.4,q=(lod?0:0.013)*(1-0.6*j/n),s=(lod?0.026:0.0145)*(1.1-0.6*j/n);k.mat(FADDRAS,{color:[1.0,0.20+r()*0.10,0.06],y:-0.42,seed:r()});k.sphere(p[0]+Math.cos(b)*q,p[1],p[2]+Math.sin(b)*q,s,s*(lod?1.8:1.15),s,{seg:lod?4:5,rings:lod?3:4})}}
  return k.build();
}

/* ---------- the small farm ---------- */
// a new root that has grown out of the rim: it leaves the mat (toward +z), dips to the water, lifts again and splits, with young leaves on it.
// Built full grown; drawn small it is a shoot. Out over the water is -z
export function newRoot({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+41),n=lod?5:11,arm=(from,dir,l,w,up,q)=>{const pts=[],ph=r()*9;for(let i=0;i<=n;i++){const t=i/n;pts.push([from[0]+Math.sin(dir)*l*t+Math.sin(t*6+ph)*0.13*l*0.25,from[1]+up*Math.sin(t*Math.PI*1.15)-0.5*t*t*(1-up*0.3),from[2]-Math.cos(dir)*l*t+Math.cos(t*5+ph)*0.09])}
    k.mat(TIMBER,{color:tint([0.27,0.19,0.09],0.8+r()*0.5),seed:r()});k.tube(pts,t=>w*(1-0.72*t),{seg:lod?4:7});if(q)strew(k,r,[pts[n*0.55|0][0],pts[n*0.55|0][1]+0.06,pts[n*0.55|0][2]],0.32,0.16,lod?6:18,0.12,[[0.15,0.27,0.05],[0.20,0.33,0.07],MOSS],LEAVES,{wind:0.03});return pts};
  const a=arm([0,0.42,1.0],(r()-0.5)*0.5,3.1,0.17,0.62,true),p=a[n*0.42|0],q=a[n*0.62|0];
  arm(p,0.75+r()*0.35,1.7,0.095,0.42,true);arm(p,-0.7-r()*0.4,1.8,0.1,0.38,false);arm(q,0.5,1.2,0.065,0.3,false);arm(q,-0.6,1.1,0.06,0.34,true);
  if(!lod)for(let i=0;i<5;i++){const o=a[3+i|0];k.mat(TIMBER,{color:tint([0.34,0.26,0.13],0.8+r()*0.4),seed:r()});k.tube([[o[0],o[1],o[2]],[o[0]+(r()-0.5)*0.3,o[1]-0.4,o[2]-0.1],[o[0]+(r()-0.5)*0.5,-0.7,o[2]-0.1]],0.022,{seg:4,caps:false})}
  return k.build();
}
// where the pods are set: a round of woven roots, dark wet earth, six hollows (PODS) each ringed with moss, and a flat basket of pods
export const PODS=Array.from({length:6},(_,i)=>{const a=i*TAU/6+0.3;return [Math.cos(a)*0.74,Math.sin(a)*0.74]});
export function podBed({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+43);
  for(let q=0;q<(lod?1:3);q++){const p=[];for(let i=0;i<=26;i++){const a=i/26*TAU,b=1.34+0.07*Math.sin(a*7+q*2.1);p.push([Math.cos(a)*b,0.13+0.09*Math.cos(a*7+q*2.1),Math.sin(a)*b])}k.mat(TIMBER,{color:tint(BARK,0.9+q*0.25),seed:r()});k.tube(p,0.075,{seg:lod?4:7,caps:false})}
  k.mat(PAINT,{color:[0.05,0.034,0.022],seed:r()});k.lathe([[1.32,0.02],[1.0,0.16],[0.4,0.21],[0.001,0.2]],lod?12:28);
  for(const [x,z] of PODS){k.mat(PAINT,{color:[0.025,0.017,0.012]});k.disc(x,0.198,z,0.15,12);strew(k,r,[x,0.2,z],0.22,0.02,lod?5:14,0.06,[MOSS,tint(MOSS,1.7)],LEAVES,{wind:0.004})}
  k.push({x:1.75,z:-0.55,yaw:0.4});k.mat(CLOTH,{color:[0.30,0.22,0.1],seed:r()});k.lathe([[0.24,0],[0.30,0.12],[0.35,0.2],[0.33,0.21],[0.27,0.1],[0.001,0.05]],lod?8:16);for(let i=0;i<5;i++){const a=i*2.4;pod(k,r,Math.cos(a)*0.15,0.15+(i>3?0.07:0),Math.sin(a)*0.15,a,1.1)}k.pop();
  return k.build();
}
// a seed pod: long, ribbed, with a hooked end
function pod(k,r,x,y,z,yaw,lie){k.push({x,y,z,yaw});if(lie)k._mul([1,0,0,0,0,Math.cos(lie),-Math.sin(lie),0,0,Math.sin(lie),Math.cos(lie),0]);k.mat(TIMBER,{color:tint([0.36,0.20,0.07],0.8+r()*0.5),seed:r()});k.lathe([[0.001,-0.13],[0.04,-0.10],[0.068,-0.02],[0.06,0.06],[0.03,0.12],[0.012,0.15]],10,{ribs:5,depth:0.16});k.tube([[0,0.14,0],[0.012,0.18,0],[0.04,0.19,0]],0.009,{seg:4});k.pop()}
// a pod set in the bed, with its first two leaves
export function setPod({seed=1}={}){const k=new Kit(),r=rng(seed+47);pod(k,r,0,0.05,0,r()*6,0.12);k.mat(LEAVES,{color:[0.17,0.30,0.06],y:0.02,seed:r()});k.tube([[0,0.16,0],[0.02,0.26,0.01],[0,0.34,0]],0.009,{seg:4});
  for(const s of [-1,1]){const T=[s*0.17,0.42,0.02],A=[0,0.33,0],L=[s*0.09,0.40,-0.05],R=[s*0.09,0.40,0.05];for(const [p,o,v] of [[A,L,T],[A,T,R]]){k.tri(p,o,v);k.tri(p,v,o)}}return k.build()}
// a bridge that hangs between two landings: d long (z), its boards sagging by `sag`, on four ropes. y 0 is the landings' own height
export function ropeBridge({d=16,w=1.7,sag=0.22,lod=0}={}){
  const k=new Kit(),r=rng(53),y=t=>-sag*Math.sin(t*Math.PI),n=Math.round(d/0.33),X=w/2;
  for(let i=0;i<n;i++){const t=(i+0.5)/n,z=(t-0.5)*(d+0.5),q=0.135,o=(r()-0.5)*0.05;k.mat(TIMBER,{color:tint(GRAY,0.72+r()*0.55),seed:r(),y:1});k.push({x:o,y:y(t),z,yaw:(r()-0.5)*0.03});k.box(-X,-0.055,-q,X,0,q,lod?{}:{bevel:0.008});k.pop()}
  k.mat(TIMBER,{color:ROPE});const rope=(x,h,R,dip)=>k.tube(Array.from({length:19},(_,i)=>{const t=i/18;return [x,y(t)+h-dip*Math.sin(t*Math.PI),(t-0.5)*(d+0.3)]}),R,{seg:lod?3:5,caps:false});
  for(const s of [-1,1]){rope(s*(X-0.12),-0.075,0.028,0);rope(s*(X+0.05),0.98,0.022,0.16);
    if(!lod)for(let i=1;i<12;i++){const t=i/12,z=(t-0.5)*d,top=y(t)+0.98-0.16*Math.sin(t*Math.PI);k.tube([[s*(X-0.02),y(t)-0.03,z],[s*(X+0.05),top,z]],0.009,{seg:3,caps:false})}
    for(const e of [-1,1]){k.mat(TIMBER,{color:tint(BARK,1.2),seed:r()});k.cyl(s*(X+0.05),-1.2,e*(d/2+0.12),0.075,0.06,2.3,lod?5:9);k.mat(TIMBER,{color:ROPE});k.lathe([[0.075,0.93],[0.09,0.95],[0.09,1.03],[0.075,1.05]],lod?5:9,{x:s*(X+0.05),z:e*(d/2+0.12)})}}
  return k.build();
}
// an island in its first year: a small raft of fresh roots, moss and fern, with one sapling
export const youngIsland=o=>drain(youngIslandSteps(o));
export function*youngIslandSteps({r:R=4.6,seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+59),n=lod?12:24;k.mat(MAT.ROCK,{color:[0,0.35,0],y:-3,seed:0.4});
  k.lathe([[R-0.45,-0.35],[R-0.55,0.42],[R-1.5,0.54],[R*0.4,0.60],[0.001,0.62]],lod?14:30);
  const rim=[0,1,2].map(v=>islandRim({seed:v+3,lod:lod?1:0})),m=Math.round(TAU*R/2.5);for(let i=0;i<m;i++){const a=i/m*TAU,p=0.62;if(Math.abs(a-Math.PI)<0.3)continue;k.add(rim[i%3],{x:Math.cos(a)*(R-0.75),y:-0.12,z:Math.sin(a)*(R-0.75),yaw:-Math.PI/2-a,scale:p})}
  yield;for(let i=0;i<n;i++){const a=i*2.4,q=(R-1.3)*Math.sqrt((i+0.5)/n),x=Math.cos(a)*q,z=Math.sin(a)*q;if(Math.abs(z)<0.5&&x<0)continue;strew(k,r,[x,0.60,z],0.34,0.10,lod?6:16,0.11,[[0.14,0.27,0.05],[0.19,0.33,0.07],MOSS],LEAVES,{wind:0.03})}
  yield;const tree=trestocur({seed:3,lod:lod?2:1});yield;k.add(tree,{x:0.9,y:0.5,z:0.7,yaw:1,scale:0.26});
  return k.build();
}
