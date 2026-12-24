// The metal dragon of Ari: plates of aluminum and frolt over a frame, gadinium at the joints and the horns, a deck on its back with railings and
// straps, and a frayastone (a small, perfectly round yellow sphere) in its breast and another in the steering column. 13 m from nose to
// tail and 14 m across the wings, faces -z, stands on y 0. In the mesh format of docs/aritor.md, a set of rigid parts like aritor-life.js's
// (partMatrices puts them together), so Aritor draws it in the city's own light and shadow.
//   dragonParts() -> [{name,geometry,pivot,parent}]  cached: do not dispose       dragonPose({...}) -> what each joint does
//   SEAT: where the rider stands, STONE and HEART: the two stones (their light is drawn by whoever places it)
import * as THREE from 'three';
import {Kit,MAT,catalogMesh} from './aritor-kit.js';
import {partMatrices} from './aritor-life.js';
import {adaptPose} from '../lib/anim.js';
import {TAU,clamp,lerp} from '../lib/math.js';

const {GADINIUM,PAINT,SKIN,TIMBER,FADDRAS}=MAT;
const STEEL=[0.50,0.53,0.57],PALE=[0.66,0.69,0.72],SHADE=[0.24,0.26,0.30],IRON=[0.055,0.058,0.066],GOLD=[0.86,0.62,0.24],LEATHER=[0.17,0.075,0.035],STONE_Y=[1.0,0.72,0.10],WOOD=[0.17,0.095,0.045];
export const DECK=2.06,SEAT=[0,DECK,-0.72],STONE=[0,DECK+1.02,-1.36],HEART=[0,1.42,-2.06];
export const NECK=[[0,1.62,-1.75],[0,2.02,-2.42],[0,2.42,-3.02],[0,2.70,-3.66],[0,2.80,-4.30]];
const TAIL=[[0,1.52,1.75],[0,1.47,2.62],[0,1.40,3.46],[0,1.33,4.26],[0,1.27,5.02],[0,1.22,5.72],[0,1.18,6.36],[0,1.15,6.95]];
const mixp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// one plate: a skin round stations [z,y,rx,ryTop,ryBottom], closed underneath, its hind lip standing clear of the next
function skin(k,st,seg=22,square=2.35){
  if(st[0][0]>st.at(-1)[0])st=st.slice().reverse();   // from the front backward, so that the outside faces out
  k.sheet(st.map(([z,y,rx,up,dn])=>Array.from({length:seg+1},(_,i)=>{const a=-Math.PI/2+i/seg*TAU,c=Math.cos(a),s=Math.sin(a),p=2/square;
    return [Math.sign(c)*Math.abs(c)**p*rx,y+Math.sign(s)*Math.abs(s)**p*(s>0?up:dn),z]})),{double:false});
}
// armor along a line: n overlapping plates from a to b, radii ra to rb; ry as a share of rx
function armor(k,a,b,ra,rb,n,{tall=1,lip=1.075,seg=16,tone=STEEL,seed=0.3}={}){
  for(let i=0;i<n;i++){const t0=i/n-0.06,t1=(i+1)/n+0.05,p=mixp(a,b,t0),q=mixp(a,b,t1),m=mixp(p,q,0.72),r0=lerp(ra,rb,t0),r1=lerp(ra,rb,t1)*lip,rm=lerp(r0,r1,0.8);
    k.mat(GADINIUM,{color:i&1?tone.map(v=>v*0.88):tone,seed:seed+i*0.07});
    skin(k,[[p[2],p[1],r0,r0*tall,r0*tall],[m[2],m[1],rm,rm*tall,rm*tall],[q[2],q[1],r1,r1*tall,r1*tall],[q[2],q[1],r1*0.93,r1*0.93*tall,r1*0.93*tall]],seg,2)}
}
const joint=(k,p,r)=>{k.mat(GADINIUM,{color:IRON,seed:0.6});k.sphere(p[0],p[1],p[2],r,r,r,{seg:12,rings:8})};
// a blade standing on the spine: root from z0 to z1 at height y, its point swept back
const fin=(k,z0,z1,y0,y1,h,sweep=0.35,col=GOLD)=>{k.mat(GADINIUM,{color:col,seed:0.5});const w=0.028,tz=z1+sweep*(z1-z0),A=[0,y0,z0],B=[0,y1,z1],T=[0,Math.max(y0,y1)+h,tz];
  for(const s of [1,-1]){const o=q=>[q[0]+s*w,q[1],q[2]];s>0?k.tri(o(B),o(A),T):k.tri(o(A),o(B),T)}k.quad([w,y1,z1],[-w,y1,z1],T,T);k.tri([-w,y0,z0],[w,y0,z0],T)};
const bar=(k,pts,r=0.028,col=GOLD,seg=8)=>{k.mat(GADINIUM,{color:col,seed:0.4});k.tube(pts,r,{seg})};
const rivet=(k,x,y,z,r=0.022)=>k.sphere(x,y,z,r,r,r,{seg:6,rings:4});

// a wing's feathers: n long overlapping plates from the leading spar (a to b) to the trailing line (c to d), each drawn to a point
function feathers(k,a,b,c,d,n,{lift=0.02,point=0.22,seed=0}={}){
  for(let i=0;i<n;i++){
    const t0=i/n-0.03,t1=(i+1)/n+0.05,A=mixp(a,b,t0),B=mixp(a,b,t1),C=mixp(c,d,t0),D=mixp(c,d,t1),y=(i%2)*lift+i*0.004;
    const at=(u,v,h=0)=>{const p=mixp(mixp(A,B,u),mixp(C,D,u),v);p[1]+=y+h;return p},M=at(0.5,1+point);
    k.mat(GADINIUM,{color:[STEEL,PALE,STEEL.map(v=>v*0.82)][(i+seed)%3],seed:0.13*i+seed*0.3});
    // a raised rib down the middle and a little camber
    const rows=[0,0.3,0.62,0.86].map(v=>[0,0.25,0.5,0.75,1].map(u=>at(u,v,Math.sin(v*Math.PI)*0.10+(u===0.5?0.035:u===0.25||u===0.75?0.012:0))));
    rows.push([0,0.25,0.5,0.75,1].map(u=>mixp(at(u,0.86),mixp(at(u,1),M,1-Math.abs(u-0.5)*1.6),0.9)));
    k.sheet(rows,{double:true});
    k.mat(GADINIUM,{color:SHADE,seed:0.2});for(const v of [0.12,0.3])for(const u of [0.2,0.8]){const p=at(u,v,Math.sin(v*Math.PI)*0.10+0.01);rivet(k,...p,0.02)}
  }
}

function build(){
  const list=[],k=new Kit();
  const part=(name,pivot,parent,draw)=>{k.reset();k.push({x:-pivot[0],y:-pivot[1],z:-pivot[2]});draw(k);k.pop();const geometry=k.build();geometry.computeBoundingSphere();list.push({name,pivot,parent,geometry})};

  part('body',[0,1.35,0],null,k=>{
    const P=z=>{const t=clamp((z+2.1)/4.2,0,1),s=Math.sin(Math.PI*clamp(t*0.86+0.1,0,1));return [z,1.38+0.12*(1-t)*0.4,0.40+0.50*s**0.8,0.34+0.32*s**0.7,0.36+0.46*s**0.8*(1-0.25*t)]};
    // seven bands of plate, each lapped over the one behind
    const cuts=[-2.12,-1.56,-0.98,-0.40,0.18,0.76,1.32,1.96];
    for(let i=0;i<7;i++){const a=P(cuts[i]-0.03),b=P((cuts[i]+cuts[i+1])/2),c=P(cuts[i+1]+0.07),g=(s,f)=>[s[0],s[1],s[2]*f,s[3]*f,s[4]*f];
      k.mat(GADINIUM,{color:i&1?STEEL.map(v=>v*0.86):STEEL,seed:0.1+i*0.11});skin(k,[g(a,0.985),g(b,1.02),g(c,1.045),g(c,0.95)],28);
      k.mat(GADINIUM,{color:SHADE,seed:0.3});for(const s of [-1,1])for(const e of [-0.75,-0.25,0.25]){const c2=Math.cos(e),s2=Math.sin(e);rivet(k,s*c[2]*1.045*Math.abs(c2)**0.85,c[1]+Math.sign(s2)*Math.abs(s2)**0.85*(s2>0?c[3]:c[4])*1.045,c[0]-0.07)}}
    // belly keel, breastbone and the caged stone in its breast
    bar(k,[[0,0.62,-1.7],[0,0.52,-0.6],[0,0.56,0.7],[0,0.86,1.8]],0.055,GOLD);
    k.mat(GADINIUM,{color:SHADE,seed:0.7});skin(k,[[-2.32,1.45,0.30,0.30,0.32],[-2.06,1.47,0.42,0.36,0.42]],20);
    k.mat(FADDRAS,{color:STONE_Y,y:-1,seed:0.2});k.sphere(...HEART.map((v,i)=>i===2?v-0.24:v),0.15,0.15,0.15,{seg:18,rings:12});
    for(let i=0;i<6;i++){const a=i/6*TAU;bar(k,[[Math.cos(a)*0.24,HEART[1]+Math.sin(a)*0.24,-2.24],[Math.cos(a)*0.2,HEART[1]+Math.sin(a)*0.2,-2.42],[Math.cos(a)*0.03,HEART[1]+Math.sin(a)*0.03,-2.52]],0.022,GOLD,6)}
    // shoulders and hips
    for(const s of [-1,1]){for(const [z,r] of [[-1.05,0.36],[1.15,0.34]]){k.mat(GADINIUM,{color:PALE,seed:0.44});k.sphere(s*0.80,1.30,z,r*0.62,r,r,{seg:16,rings:10});bar(k,Array.from({length:17},(_,i)=>{const a=i/16*TAU;return [s*(0.80+0.1),1.30+Math.sin(a)*r*0.86,z+Math.cos(a)*r*0.86]}),0.024,GOLD,6)}
      k.mat(GADINIUM,{color:IRON,seed:0.6});k.sphere(s*0.74,1.86,-0.95,0.2,0.2,0.24,{seg:12,rings:8})}
    // the deck: planks in a metal frame
    const x=0.62,z0=-1.62,z1=1.62;k.mat(GADINIUM,{color:SHADE,seed:0.35});k.box(-x-0.05,DECK-0.14,z0,x+0.05,DECK-0.03,z1);
    k.mat(TIMBER,{color:WOOD,seed:0.27});for(let i=0;i<6;i++){const a=-x+i*(2*x/6);k.box(a+0.006,DECK-0.05,z0+0.04,a+2*x/6-0.006,DECK,z1-0.04)}
    // railings on both sides and behind, open at the hind left for getting on
    const top=DECK+0.98,mid=DECK+0.52;
    const rail=(pts)=>{for(const h of [top,mid])bar(k,pts.map(p=>[p[0],h,p[1]]),h===top?0.034:0.022,GOLD);for(const p of pts)bar(k,[[p[0],DECK-0.08,p[1]],[p[0],top,p[1]]],0.026,GOLD)};
    rail([[-x,-1.46],[-x,-0.78],[-x,-0.1],[-x,0.5]]);rail([[x,-1.46],[x,-0.78],[x,-0.1],[x,0.58],[x,1.24],[x*0.7,1.56],[-x*0.7,1.56],[-x,1.24]]);
    k.mat(GADINIUM,{color:GOLD,seed:0.4});for(const p of [[-x,0.5],[-x,1.24]])k.sphere(p[0],top+0.03,p[1],0.055,0.055,0.055,{seg:10,rings:6});
    // two low seats with straps for passengers, and the pilot's strap on the rail
    for(const z of [0.32,1.02]){k.mat(SKIN,{color:LEATHER,seed:0.5});k.box(-0.27,DECK+0.30,z-0.2,0.27,DECK+0.42,z+0.2,{bevel:0.05});k.box(-0.27,DECK+0.40,z+0.15,0.27,DECK+0.86,z+0.24,{bevel:0.04});
      bar(k,[[-0.2,DECK,z],[-0.2,DECK+0.32,z]],0.03,IRON);bar(k,[[0.2,DECK,z],[0.2,DECK+0.32,z]],0.03,IRON);
      k.mat(SKIN,{color:LEATHER.map(v=>v*0.55),seed:0.8});for(const s of [-1,1])k.tube([[s*0.25,DECK+0.84,z+0.13],[s*0.2,DECK+0.62,z+0.02],[s*0.06,DECK+0.46,z-0.12]],0.022,{seg:5});
      k.mat(GADINIUM,{color:GOLD,seed:0.4});k.box(-0.05,DECK+0.43,z-0.15,0.05,DECK+0.5,z-0.1)}
    k.mat(SKIN,{color:LEATHER.map(v=>v*0.7),seed:0.8});for(const s of [-1,1])k.tube([[s*x,top-0.02,-0.5],[s*0.5,DECK+0.72,-0.34],[s*0.42,DECK+0.62,-0.3]],0.024,{seg:5});
    // the steering column: a post, a caged stone, and a yoke with two grips
    bar(k,[[0,DECK,-1.36],[0,DECK+0.84,-1.36]],0.055,IRON,10);k.mat(GADINIUM,{color:GOLD,seed:0.4});k.cyl(0,DECK,-1.36,0.16,0.09,0.1,14);k.cyl(0,DECK+0.82,-1.36,0.07,0.13,0.08,14);
    for(let i=0;i<5;i++){const a=i/5*TAU+0.3;bar(k,[0,0.25,0.5,0.75,1].map(t=>{const e=t*Math.PI;return [Math.cos(a)*Math.sin(e)*0.14+Math.cos(a)*0.02,STONE[1]-0.14*Math.cos(e),STONE[2]+Math.sin(a)*Math.sin(e)*0.14+Math.sin(a)*0.02]}),0.011,GOLD,5)}
    k.mat(FADDRAS,{color:STONE_Y,y:-1,seed:0.2});k.sphere(...STONE,0.095,0.095,0.095,{seg:18,rings:12});
    bar(k,[[-0.36,DECK+1.0,-1.16],[-0.3,DECK+0.9,-1.28],[0,DECK+0.86,-1.36],[0.3,DECK+0.9,-1.28],[0.36,DECK+1.0,-1.16]],0.03,GOLD);
    k.mat(SKIN,{color:LEATHER,seed:0.5});for(const s of [-1,1])k.tube([[s*0.335,DECK+0.96,-1.2],[s*0.37,DECK+1.03,-1.12]],0.042,{seg:8});
  });

  // the neck, link by link, with its crest
  for(let i=0;i<4;i++)part('neck'+i,NECK[i],i?'neck'+(i-1):'body',k=>{const a=NECK[i],b=NECK[i+1],r=j=>lerp(0.44,0.245,j/4);joint(k,a,r(i)*0.9);
    armor(k,a,b,r(i),r(i+1),2,{tall:1.06,seed:0.2+i*0.17});const y=j=>mixp(a,b,j)[1]+lerp(r(i),r(i+1),j)*1.02,z=j=>mixp(a,b,j)[2];fin(k,z(0.95),z(0.35),y(0.95),y(0.35),0.30-i*0.03,0.5);fin(k,z(0.4),z(-0.1),y(0.4),y(-0.1),0.22-i*0.02,0.5)});
  const H=NECK[4];
  part('head',H,'neck3',k=>{const [,y,z]=H;joint(k,H,0.22);
    k.mat(GADINIUM,{color:STEEL,seed:0.25});skin(k,[[z+0.16,y,0.20,0.20,0.16],[z-0.06,y+0.03,0.31,0.27,0.17],[z-0.34,y+0.02,0.315,0.25,0.15],[z-0.42,y+0.02,0.30,0.235,0.14]],20,2.3);
    k.mat(GADINIUM,{color:PALE,seed:0.55});skin(k,[[z-0.36,y,0.26,0.20,0.10],[z-0.66,y-0.03,0.20,0.135,0.07],[z-0.98,y-0.06,0.165,0.105,0.055],[z-1.20,y-0.08,0.13,0.10,0.05],[z-1.30,y-0.10,0.05,0.05,0.03]],18,2.6);
    for(const s of [-1,1]){
      // brow, eye, nostril, cheek blades
      k.mat(GADINIUM,{color:GOLD,seed:0.4});k.tube([[s*0.13,y+0.215,z-0.60],[s*0.235,y+0.225,z-0.42],[s*0.315,y+0.19,z-0.18],[s*0.35,y+0.20,z+0.10]],t=>0.038*(1-t*0.4),{seg:7});
      k.mat(GADINIUM,{color:IRON,seed:0.6});k.sphere(s*0.225,y+0.125,z-0.42,0.062,0.062,0.09,{seg:10,rings:7});
      k.mat(FADDRAS,{color:[1.0,0.60,0.06],y:-1,seed:0.2});k.sphere(s*0.253,y+0.13,z-0.435,0.045,0.045,0.06,{seg:12,rings:8});
      k.mat(GADINIUM,{color:IRON,seed:0.6});k.sphere(s*0.085,y-0.005,z-1.18,0.028,0.02,0.04,{seg:8,rings:5});
      bar(k,[[s*0.17,y+0.22,z-0.02],[s*0.25,y+0.38,z+0.22],[s*0.32,y+0.47,z+0.56],[s*0.33,y+0.50,z+0.92]],t=>0.062*(1-t)**0.8+0.006,GOLD,9);
      bar(k,[[s*0.28,y+0.02,z+0.04],[s*0.40,y+0.03,z+0.28],[s*0.44,y+0.06,z+0.56]],t=>0.045*(1-t)**0.8+0.004,GOLD,8);
      k.mat(PAINT,{color:[0.72,0.70,0.64],seed:0.3});for(let i=0;i<6;i++){const t=i/5,zz=lerp(z-0.62,z-1.22,t),xx=lerp(0.185,0.10,t);k.push({x:s*xx,y:y-0.09-0.02*t,z:zz,scale:[1,-1,1]});k.cyl(0,0,0,0.017,0.002,i===4?0.12:0.07,6);k.pop()}}
    fin(k,z-0.30,z+0.12,y+0.25,y+0.2,0.20,0.7);
  });
  part('jaw',[0,H[1]-0.09,H[2]-0.12],'head',k=>{const [,y,z]=H;k.mat(GADINIUM,{color:STEEL.map(v=>v*0.8),seed:0.35});
    skin(k,[[z-0.06,y-0.13,0.22,0.05,0.10],[z-0.45,y-0.15,0.205,0.045,0.085],[z-0.85,y-0.155,0.15,0.04,0.06],[z-1.12,y-0.15,0.10,0.035,0.05],[z-1.22,y-0.145,0.04,0.02,0.03]],16,2.6);
    k.mat(PAINT,{color:[0.72,0.70,0.64],seed:0.3});for(const s of [-1,1])for(let i=0;i<5;i++){const t=i/4;k.cyl(s*lerp(0.17,0.075,t),y-0.125,lerp(z-0.58,z-1.12,t),0.015,0.002,i===3?0.10:0.06,6)}});

  // the tail, and the vane it steers with
  for(let i=0;i<7;i++)part('tail'+i,TAIL[i],i?'tail'+(i-1):'body',k=>{const a=TAIL[i],b=TAIL[i+1],r=j=>lerp(0.40,0.06,(j/7)**0.85);joint(k,a,r(i)*0.86);
    // lapped backward too, so seen from behind the lips show
    armor(k,a,b,r(i),r(i+1),i<4?2:1,{seed:0.5+i*0.09,seg:14,lip:1.06});const y=j=>mixp(a,b,j)[1]+lerp(r(i),r(i+1),j)*0.98,z=j=>mixp(a,b,j)[2];fin(k,z(0.05),z(0.7),y(0.05),y(0.7),0.26-i*0.022,0.5);
    if(i===6)for(const s of [-1,1]){k.mat(GADINIUM,{color:PALE,seed:0.2});const O=b,T=[s*0.95,b[1]+0.02,b[2]+0.95],M=[s*0.30,b[1],b[2]+0.78],F=[s*0.42,b[1]+0.02,b[2]-0.02];
      k.sheet([[mixp(O,F,0),mixp(O,F,0.5),F],[mixp(O,M,0.55),mixp(mixp(O,M,0.6),T,0.35),mixp(F,T,0.6)],[M,mixp(M,T,0.5),T]].map(r=>s>0?r:r.slice().reverse()),{double:true});bar(k,[O,F,T],0.022,GOLD,6)}});

  // wings: a shoulder panel, an outer panel and the tip, folding like a fan
  for(const s of [-1,1]){const n=s<0?'L':'R',q=(x,y,z)=>[s*x,y,z];
    const S=q(0.80,1.92,-0.95),E=q(2.95,2.22,-1.30),W=q(5.05,2.24,-0.75),T=q(7.0,2.12,0.75);
    part('wing'+n,S,'body',k=>{joint(k,S,0.17);k.mat(GADINIUM,{color:SHADE,seed:0.3});k.tube([S,mixp(S,E,0.5).map((v,i)=>i===1?v+0.09:v),E],t=>lerp(0.13,0.085,t),{seg:10});bar(k,[mixp(S,E,0.03),mixp(S,E,0.5).map((v,i)=>i===1?v+0.2:v),mixp(S,E,0.97)],0.03,GOLD);
      feathers(k,mixp(S,E,0.08),E,q(1.05,1.86,1.35),q(2.95,2.04,1.75),4,{seed:0})});
    part('fore'+n,E,'wing'+n,k=>{joint(k,E,0.13);k.mat(GADINIUM,{color:SHADE,seed:0.3});k.tube([E,mixp(E,W,0.5).map((v,i)=>i===1?v+0.05:v),W],t=>lerp(0.085,0.055,t),{seg:10});bar(k,[mixp(E,W,0.03),mixp(E,W,0.5).map((v,i)=>i===1?v+0.14:v),mixp(E,W,0.97)],0.024,GOLD);
      feathers(k,E,W,q(2.98,2.03,1.95),q(5.05,2.06,2.35),4,{seed:1})});
    part('tip'+n,W,'fore'+n,k=>{joint(k,W,0.09);k.mat(GADINIUM,{color:SHADE,seed:0.3});k.tube([W,mixp(W,T,0.55).map((v,i)=>i===2?v-0.16:v),T],t=>lerp(0.055,0.018,t),{seg:8});
      feathers(k,W,T,q(5.05,2.05,2.5),q(6.75,2.05,2.35),4,{seed:2,point:0.3});bar(k,[W,q(5.25,2.36,-1.05),q(5.32,2.40,-1.32)],t=>0.05*(1-t)+0.004,GOLD,7)})}

  // four legs: thigh, shin and a clawed foot
  for(const [f,z] of [['F',-1.05],['H',1.15]])for(const s of [-1,1]){const n=f+(s<0?'L':'R'),hip=[s*0.92,1.24,z],knee=[s*1.10,0.68,z+(f==='F'?0.26:-0.24)],foot=[s*1.12,0.12,z+(f==='F'?-0.05:0.12)];
    part('thigh'+n,hip,'body',k=>{joint(k,hip,0.16);k.mat(GADINIUM,{color:STEEL,seed:0.2});k.tube([hip,mixp(hip,knee,0.35),knee],t=>0.20-0.10*t+0.03*Math.sin(t*Math.PI),{seg:12});bar(k,[mixp(hip,knee,0.1).map((v,i)=>i===0?v+s*0.17:v),knee.map((v,i)=>i===0?v+s*0.09:v)],0.026,GOLD,6)});
    part('shin'+n,knee,'thigh'+n,k=>{joint(k,knee,0.115);k.mat(GADINIUM,{color:STEEL.map(v=>v*0.85),seed:0.33});k.tube([knee,mixp(knee,foot,0.5).map((v,i)=>i===2?v+(f==='F'?0.05:-0.04):v),foot],t=>0.095-0.03*t,{seg:10});
      k.mat(GADINIUM,{color:SHADE,seed:0.5});k.sphere(foot[0],0.13,foot[2]-0.06,0.15,0.11,0.2,{seg:12,rings:7});
      for(const a of [-0.55,0,0.55,Math.PI])bar(k,[[foot[0]+Math.sin(a)*0.1,0.13,foot[2]-0.06-Math.cos(a)*0.12],[foot[0]+Math.sin(a)*0.24,0.12,foot[2]-0.06-Math.cos(a)*0.28],[foot[0]+Math.sin(a)*0.32,0.01,foot[2]-0.06-Math.cos(a)*0.37]],t=>0.045*(1-t)+0.008,GOLD,6)})}
  return list;
}
// turned about its own spar, then swung about the shoulder: as the Euler angles partMatrices takes
const _q=new THREE.Quaternion(),_e=new THREE.Euler(),_r=new THREE.Euler();
const swing=(yaw,roll,lift)=>{_q.setFromEuler(_e.set(roll,yaw,lift,'YXZ'));_r.setFromQuaternion(_q,'XYZ');return [_r.x,_r.y,_r.z]};
let made=null;
export const dragonParts=()=>made||=build();

// What each joint does. fold 0 wings out .. 1 folded on the ground; legs 0 tucked .. 1 standing; beat: the wings' stroke (radians of phase) and
// flap how large it is; nose and turn: where it is about to go (-1..1), which its neck and tail lean into; jaw 0..1; wave: a slow clock
export function dragonPose({fold=1,legs=fold,beat=0,flap=0,nose=0,turn=0,jaw=0,wave=0,gust=0}={}){
  const P={},out=1-fold,up=Math.sin(beat)*flap,late=Math.sin(beat-0.9)*flap,later=Math.sin(beat-1.7)*flap;
  P.root={p:[0,-Math.cos(beat)*flap*0.10*out,0]};
  for(const [n,s] of [['L',-1],['R',1]]){
    const lean=turn*s*0.10*out;
    // folded, the plates slide in under one another and the wing lies back along the flank
    P['wing'+n]={r:swing(-s*1.44*fold,1.80*fold,s*(0.10*out+0.09*fold+up*0.42+lean+gust*0.02*Math.sin(wave*7+s))),s:[1-0.22*fold,1,1-0.52*fold]};
    P['fore'+n]={r:[0,-s*0.10*fold,s*(-0.05*out-0.05*fold+late*0.34)]};
    P['tip'+n]={r:[0,-s*0.05*fold,s*(-0.10*out-0.05*fold+later*0.34+gust*0.04*Math.sin(wave*9+s*2))]};
    for(const f of ['F','H']){const t=1-legs,a=f==='F'?1:-1;P['thigh'+f+n]={r:[t*(f==='F'?1.05:1.15),0,s*t*0.10]};P['shin'+f+n]={r:[t*(f==='F'?0.9:0.55),0,0]}}
  }
  const breathe=Math.sin(wave*0.9)*0.02;
  for(let i=0;i<4;i++)P['neck'+i]={r:[(i<2?0.24:-0.16)*fold+breathe*(i&1?-1:1)+nose*0.10-0.05*out*(i<2?1:-1),-turn*0.13+Math.sin(wave*0.5+i)*0.018*(0.4+fold),0]};
  P.head={r:[nose*0.10-0.26*fold+0.06*out+breathe,-turn*0.16+Math.sin(wave*0.37)*0.12*fold,0]};
  P.jaw={r:[-0.42*jaw-0.02,0,0]};
  for(let i=0;i<7;i++)P['tail'+i]={r:[(i<3?0.085:-0.06)*fold+nose*0.05+Math.sin(wave*1.1-i*0.55)*0.022*(1+out),turn*0.10+Math.sin(wave*0.8-i*0.5)*(0.05*fold+0.022*out),0]};
  return P;
}
// the catalog's copy, posed by speed: 0 stands with its wings folded, 1 flies
export function metalDragon(){
  const root=new THREE.Group(),parts=dragonParts(),meshes=parts.map(q=>{const m=catalogMesh(q.geometry);m.matrixAutoUpdate=false;root.add(m);return m}),M=[];
  root.userData.pose=(t,speed=0)=>{const k=clamp(speed,0,1);partMatrices(parts,dragonPose({fold:1-k,beat:t*3.2,flap:k*0.6,wave:t}),M);meshes.forEach((m,i)=>{m.matrix.copy(M[i]);m.matrixWorldNeedsUpdate=true})};
  root.userData.pose(0);return adaptPose(root,['speed']);
}
