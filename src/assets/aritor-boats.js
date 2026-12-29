// The boats of Koran Lake and its trestocur trees, in the mesh format of docs/aritor.md. Boats: front -z, y 0 = the waterline.
// ship / barge / fishingBoat / patrolBoat({seed,lod,harness}) -> BufferGeometry. harness rigs the bow for a basodor swimming beneath.
// shape, hull and line make the island ferry too (aritor-isles.js, where all that stands on the farm islands is).
import {strew} from './aritor-gardens.js';
import {Kit,MAT} from './aritor-kit.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';

const {TIMBER,GADINIUM,CLOTH,LEAVES,PAINT}=MAT;
const rng=seed=>mulberry32((seed|0)*7919+31);
const WOOD=[0.19,0.11,0.05],DARK=[0.07,0.042,0.022],DECK=[0.30,0.21,0.11],ROPE=[0.30,0.23,0.11],HEM=[0.86,0.68,0.33],BLUE=[0.03,0.09,0.42],CRIMSON=[0.45,0.03,0.035];
const SAILS=[[0.66,0.56,0.36],[0.55,0.40,0.22],[0.40,0.10,0.05],[0.70,0.64,0.5]];
const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
export const line=(k,a,b,r=0.025)=>k.tube([a,b],r,{seg:3,caps:false});

/* ---------- hulls ---------- */
// half beam and sheer along the hull, t 0 (bow) .. 1 (stern)
export const shape=(L,B,fb,draft,{bow=0.55,stern=0.62,rise=0.9}={})=>{
  const half=t=>B/2*(t<0.42?Math.pow(Math.max(0,Math.sin(t/0.42*Math.PI/2)),bow):lerp(1,stern,Math.pow((t-0.42)/0.58,2.2)));
  const sheer=t=>fb*(1+rise*Math.pow(Math.abs(t-0.55)/0.55,2.4));
  const keel=t=>-draft*(1-Math.pow(Math.max(0,1-t/0.22),2)*0.9-Math.pow(Math.max(0,(t-0.72)/0.28),2)*0.55);
  return {L,B,half,sheer,keel,z:t=>-L/2+L*t};
};
export function hull(k,S,{lod=0,color=WOOD,trim=null,seed=0.3,deck=0.45}={}){
  const n=lod?(lod>1?5:8):22,T=Array.from({length:n+1},(_,i)=>i/n);
  const prof=t=>{const w=S.half(t),kl=S.keel(t),sh=S.sheer(t),z=S.z(t);
    return [[w*0.99,sh],[w,sh*0.3],[w*0.9,kl*0.3],[w*0.55,kl*0.82],[0,kl]].map(([x,y])=>[x,y,z])};
  const section=t=>{const p=prof(t);return [...p.map(q=>[-q[0],q[1],q[2]]),...p.slice(0,-1).reverse()]};
  k.mat(TIMBER,{color,seed});k.sheet(T.map(section),{double:false});
  // the inside of the bulwarks, the transom and the deck
  const dy=t=>S.sheer(t)-deck;
  if(lod<2){k.mat(TIMBER,{color:tint(color,0.8),seed});
    for(const s of [-1,1]){const rows=T.map(t=>[[s*S.half(t)*0.93,dy(t),S.z(t)],[s*S.half(t)*0.95,S.sheer(t),S.z(t)]]);k.sheet(s<0?rows:rows.slice().reverse(),{double:false})}}
  k.mat(TIMBER,{color,seed});{const p=section(1);k.poly(p,[0,0,1])}
  k.mat(TIMBER,{color:DECK,seed:seed+0.2});
  for(let i=0;i<n;i++){const a=T[i],b=T[i+1],wa=S.half(a)*0.95,wb=S.half(b)*0.95;
    k.quad([-wb,dy(b),S.z(b)],[wb,dy(b),S.z(b)],[wa,dy(a),S.z(a)],[-wa,dy(a),S.z(a)],{uv:[[-wb,S.z(b)],[wb,S.z(b)],[wa,S.z(a)],[-wa,S.z(a)]]})}
  // rails along the gunwales, wales below, and a painted strake
  for(const s of [-1,1]){
    k.mat(TIMBER,{color:DARK,seed});k.tube(T.map(t=>[s*S.half(t)*0.99,S.sheer(t)+0.03,S.z(t)]),S.B*0.022+0.02,{seg:lod?4:6});
    if(!lod)k.tube(T.map(t=>[s*(S.half(t)+0.015),S.sheer(t)*0.3,S.z(t)]),0.045,{seg:4});
    if(trim&&lod<2){k.mat(PAINT,{color:trim,seed});const rows=T.map(t=>{const x=s*(S.half(t)*0.995+0.02),y=S.sheer(t);return [[x,y*0.52,S.z(t)],[x,y*0.9,S.z(t)]]});k.sheet(s>0?rows:rows.slice().reverse(),{double:false})}
  }
  // stem and stern posts
  k.mat(TIMBER,{color:DARK,seed});
  k.tube([[0,S.keel(0.06),S.z(0.06)],[0,S.sheer(0)*0.3,S.z(0)-0.05],[0,S.sheer(0)+S.B*0.14,S.z(0)-0.25],[0,S.sheer(0)+S.B*0.24,S.z(0)-0.12]],t=>S.B*0.04*(1-t*0.5),{seg:lod?4:6});
  k.tube([[0,S.keel(0.95),S.z(0.95)],[0,S.sheer(1)+S.B*0.1,S.z(1)+0.1]],S.B*0.035,{seg:4});
  k.box(-0.04,S.keel(1),S.z(1)-0.1,0.04,S.sheer(1)*0.3,S.z(1)+S.L*0.04);
  return dy;
}
function mast(k,x,y,z,h,w,{lod=0,sail=SAILS[0],seed=0.4,pennant=CRIMSON,furled=false}={}){
  k.mat(TIMBER,{color:DARK,seed});k.cyl(x,y,z,h*0.017,h*0.009,h,lod?5:9);
  const top=y+h*0.9,bot=y+h*0.3;
  line(k,[x-w/2,top,z],[x+w/2,top,z],h*0.008);
  if(furled){k.mat(CLOTH,{color:sail,seed});k.tube([[x-w/2,top-0.2,z-0.05],[x,top-0.3,z-0.05],[x+w/2,top-0.2,z-0.05]],h*0.018,{seg:6})}
  else{line(k,[x-w*0.54,bot,z-0.3],[x+w*0.54,bot,z-0.3],h*0.006);
    const N=lod?3:8,rows=Array.from({length:N+1},(_,i)=>{const v=i/N;return Array.from({length:N+1},(_,j)=>{const u=j/N,bil=Math.sin(u*Math.PI)*Math.sin(Math.min(1,v*0.9+0.06)*Math.PI);
      return [x+(u-0.5)*w*(1+v*0.08),lerp(top,bot,v),z-0.1-v*0.2-bil*w*0.2]})});
    k.mat(CLOTH,{color:sail,seed});k.sheet(rows,{wind:(u,v)=>Math.sin(u*Math.PI)*Math.sin(v*Math.PI)*0.05});
    if(!lod){k.mat(CLOTH,{color:tint(sail,0.55),seed});for(const v of [0.33,0.66]){const r=Math.round(v*N);k.tube(rows[r].map(p=>[p[0],p[1],p[2]-0.02]),0.025,{seg:3,caps:false})}}}
  // pennant
  k.mat(CLOTH,{color:pennant,seed:0.2});const t=y+h;
  k.sheet([0,1,2,3].map(i=>{const q=i/3,l=h*0.22*q;return [[x+l,t-q*h*0.02,z+Math.sin(q*5)*0.12],[x+l,t-h*0.06*(1-q)-q*h*0.02,z+Math.sin(q*5)*0.12]]}),{wind:(u,v)=>v*0.12});
}
function stays(k,x,y,z,h,S,lod){
  if(lod)return;k.mat(TIMBER,{color:ROPE});const top=[x,y+h*0.95,z];
  line(k,top,[0,S.sheer(0)+0.3,S.z(0)]);line(k,top,[0,S.sheer(1),S.z(1)]);
  const t=clamp((z+S.L/2)/S.L,0.05,0.95);
  for(const s of [-1,1])for(const d of [-0.05,0.06])line(k,top,[s*S.half(t+d),S.sheer(t+d),S.z(t+d)],0.018);
}
// the yoke and traces that hang from the bow to the basodor below
function yoke(k,S,lod){
  const y=S.sheer(0.04),z=S.z(0.04);
  k.mat(TIMBER,{color:DARK});k.tube([[-S.B*0.42,y+0.15,S.z(0.14)],[0,y+0.35,z-0.6],[S.B*0.42,y+0.15,S.z(0.14)]],0.11,{seg:lod?4:6});
  k.mat(TIMBER,{color:ROPE});for(const s of [-1,1])k.tube([[s*S.B*0.32,y+0.2,S.z(0.08)],[s*S.B*0.34,0.1,z-2.2],[s*0.7,-1.2,z-4.2],[s*0.5,-1.5,z-5.6]],0.05,{seg:lod?3:5});
  k.mat(TIMBER,{color:DARK});k.tube([[-0.9,-1.45,z-5.3],[0,-1.3,z-5.7],[0.9,-1.45,z-5.3]],0.1,{seg:5});
  k.mat(GADINIUM,{color:HEM});for(const s of [-1,1])k.sphere(s*S.B*0.42,y+0.15,S.z(0.14),0.14,0.14,0.14,{seg:6,rings:4});
}
function cargo(k,r,y,x0,x1,z0,z1,n,lod){
  for(let i=0;i<n;i++){const x=lerp(x0,x1,r()),z=lerp(z0,z1,r()),q=0.25+r()*0.28,kind=r();
    if(kind<0.4){k.mat(TIMBER,{color:tint([0.34,0.23,0.12],0.7+r()*0.6),seed:r()});k.push({x,y,z,yaw:(r()-0.5)*0.6});k.box(-q,0,-q,q,q*1.6,q);k.pop()}
    else if(kind<0.7){k.mat(TIMBER,{color:WOOD,seed:r()});k.lathe([[q*0.8,0],[q,q],[q*0.8,q*2]],lod?6:10,{x,y,z});k.disc(x,y+q*2,z,q*0.8,lod?6:10)}
    else{k.mat(CLOTH,{color:[0.36,0.27,0.14],seed:r()});k.sphere(x,y+q*0.6,z,q*1.2,q*0.7,q,{seg:lod?6:10,rings:lod?4:6})}}
}
function deckhouse(k,y,x0,z0,x1,z1,h,{lod=0,color=CRIMSON,seed=0.5}={}){
  k.mat(TIMBER,{color:WOOD,seed});k.box(x0,y,z0,x1,y+h,z1,{faces:'wens'});
  if(!lod){k.mat(PAINT,{color:[0.01,0.012,0.015]});for(const s of [x0-0.01,x1+0.01])for(let z=z0+0.5;z<z1-0.5;z+=1.1)k.box(s-0.012,y+h*0.45,z,s+0.012,y+h*0.75,z+0.5);
    k.box((x0+x1)/2-0.4,y,z0-0.015,(x0+x1)/2+0.4,y+h*0.8,z0+0.01)}
  k.mat(PAINT,{color,seed});k.gable(x0,z0,x1,z1,y+h,0.7,{over:0.3,axis:'z',end:{id:TIMBER,color:WOOD},ridge:!lod});
}

/* ---------- the boats ---------- */
// a lake ship: one or two masts, a house at the stern, cargo amidships
export function ship({seed=1,lod=0,masts=null,harness=false}={}){
  const k=new Kit(),r=rng(seed),n=masts??(seed%2?2:1),L=n>1?25:18,S=shape(L,L*0.27,L*0.085,L*0.055);
  const trim=[CRIMSON,BLUE,[0.05,0.2,0.16],[0.5,0.33,0.06]][(r()*4)|0],sail=SAILS[(r()*SAILS.length)|0],dy=hull(k,S,{lod,trim,seed:r(),deck:0.55});
  const at=n>1?[[0.3,L*0.82],[0.58,L*0.72]]:[[0.4,L*0.86]];
  for(const [t,h] of at){mast(k,0,dy(t),S.z(t),h,S.B*1.35,{lod,sail,seed:r()});stays(k,0,dy(t),S.z(t),h,S,lod)}
  if(lod<2){const t=0.84;deckhouse(k,dy(t),-S.half(t)*0.66,S.z(0.74),S.half(t)*0.66,S.z(0.94),1.7,{lod,color:trim,seed:r()});
    cargo(k,r,dy(0.5),-S.B*0.3,S.B*0.3,S.z(0.17),S.z(0.7),lod?6:18,lod);
    k.mat(TIMBER,{color:DARK});line(k,[0,S.sheer(1)+0.1,S.z(1)],[0,S.sheer(1)+0.9,S.z(0.9)],0.07);k.box(-0.08,-S.L*0.05,S.z(1),0.08,S.sheer(1)*0.6,S.z(1)+0.9)}
  if(harness)yoke(k,S,lod);
  return k.build();
}
// a flat barge heaped with what the farm islands send to market
export function barge({seed=1,lod=0,harness=false}={}){
  const k=new Kit(),r=rng(seed),S=shape(16,6,0.95,0.7,{bow:0.28,stern:0.82,rise:0.5}),dy=hull(k,S,{lod,seed:r(),deck:0.35,color:tint(WOOD,0.8)});
  const y=dy(0.5);
  if(lod<2){
    cargo(k,r,y,-2.1,2.1,-4.8,3.2,lod?14:34,lod);
    for(let i=0;i<(lod?8:40);i++){k.mat(PAINT,{color:[[0.14,0.3,0.03],[0.82,0.32,0.02],[0.24,0.04,0.22]][(r()*3)|0],seed:r()});const a=r()*TAU,q=Math.sqrt(r())*1.4;k.sphere(Math.cos(a)*q,y+0.2+(1.4-q)*0.45,4.6+Math.sin(a)*q*0.8,0.26,0.24,0.26,{seg:6,rings:4})}
    deckhouse(k,y,-1.3,5.6,1.3,7.2,1.3,{lod,color:[0.3,0.2,0.08],seed:r()});
    k.mat(TIMBER,{color:DARK});line(k,[0,y+1.1,7.4],[0.6,-0.4,9.8],0.07);k.box(0.45,-0.7,9.3,0.75,0,10.1)}
  if(harness)yoke(k,S,lod);else if(!lod)mast(k,0,y,-5.5,7,3,{lod,sail:SAILS[1],furled:true});
  return k.build();
}
export function fishingBoat({seed=1,lod=0,harness=false}={}){
  const k=new Kit(),r=rng(seed),S=shape(7.4,2.3,0.55,0.4,{rise:1.1}),trim=[BLUE,CRIMSON,[0.45,0.32,0.06]][seed%3],dy=hull(k,S,{lod,trim,seed:r(),deck:0.3});
  mast(k,0,dy(0.4),S.z(0.4),5.6,2.6,{lod,sail:SAILS[(r()*SAILS.length)|0],furled:r()<0.5,seed:r(),pennant:trim});
  if(lod<2){const y=dy(0.6);
    k.mat(TIMBER,{color:DECK});for(const z of [0.3,1.9])k.box(-S.half(0.55)*0.9,y+0.18,z,S.half(0.55)*0.9,y+0.26,z+0.3);
    k.mat(TIMBER,{color:ROPE,seed:r()});for(let i=0;i<(lod?3:12);i++){const x=(r()-0.5)*1.1,z=1+r()*1.6;k.tube([[x-0.3,y+0.05,z],[x,y+0.25+r()*0.15,z+0.2],[x+0.3,y+0.05,z-0.1]],0.035,{seg:3})}   // nets
    for(let i=0;i<3;i++){k.mat(TIMBER,{color:[0.5,0.3,0.12]});k.sphere(-0.6+i*0.3,y+0.18,2.5,0.12,0.12,0.12,{seg:6,rings:4})}
    k.mat(TIMBER,{color:DARK});for(const s of [-1,1])line(k,[s*0.9,S.sheer(0.6)+0.1,0.8],[s*2.4,0,2.6],0.04)}
  if(harness)yoke(k,S,lod);
  return k.build();
}
// a Koshan patrol: long, narrow, shields along the rail, blue pennants
export function patrolBoat({seed=1,lod=0,harness=false}={}){
  const k=new Kit(),r=rng(seed),S=shape(19,4.2,1.15,0.8,{bow:0.85,stern:0.5,rise:1.2}),dy=hull(k,S,{lod,trim:BLUE,color:tint(WOOD,0.65),seed:r(),deck:0.6});
  mast(k,0,dy(0.42),S.z(0.42),13,6,{lod,sail:[0.72,0.68,0.58],pennant:BLUE,seed:r()});stays(k,0,dy(0.42),S.z(0.42),13,S,lod);
  if(!lod)mast(k,0,dy(0.82),S.z(0.82),6,2,{lod,sail:BLUE,furled:true,pennant:BLUE});
  // the blue field on the sail
  k.mat(CLOTH,{color:BLUE});for(const s of [1,-1]){const y=dy(0.42)+13*0.6,z=S.z(0.42)-1.55-0.02*s;const P=Array.from({length:14},(_,i)=>[Math.cos(TAU*i/14)*0.95,y+Math.sin(TAU*i/14)*0.95,z]);k.poly(s>0?P.slice():P.slice().reverse(),[0,0,s])}
  if(lod<2){for(let i=0;i<9;i++){const t=0.2+i*0.075;for(const s of [-1,1]){const x=s*(S.half(t)+0.08),y=S.sheer(t)-0.05,z=S.z(t),m=lod?6:12;
        k.mat(PAINT,{color:i&1?BLUE:[0.6,0.55,0.45],seed:r()});const P=Array.from({length:m},(_,j)=>[x,y+Math.sin(TAU*j/m)*0.42,z+Math.cos(TAU*j/m)*0.42]);k.poly(s>0?P:P.slice().reverse(),[s,0,0]);
        if(!lod){k.mat(GADINIUM,{color:HEM});k.sphere(x+s*0.03,y,z,0.06,0.1,0.1,{seg:6,rings:4})}}}
    for(const s of [-1,1]){k.mat(CLOTH,{color:BLUE});const x=s*S.half(0.96)*0.8,z=S.z(0.96),y=S.sheer(0.96);k.mat(TIMBER,{color:DARK});line(k,[x,y,z],[x,y+2.4,z],0.04);k.mat(CLOTH,{color:BLUE});
      k.sheet([0,1,2].map(i=>[[x,y+2.4-i*0.04,z+i*0.55],[x,y+1.9+i*0.2,z+i*0.55]]),{wind:(u,v)=>v*0.1})}}
  if(harness)yoke(k,S,lod);
  return k.build();
}

/* ---------- the farm islands ---------- */
// a trestocur: several trunks spiraling up out of the woven roots, with a heavy crown
export function trestocur({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed),n=lod>1?0:3,H=5.2+r()*1.2;
  k.mat(TIMBER,{color:[0.13,0.075,0.042],seed:r()});
  for(let i=0;i<n;i++){const a0=TAU*i/n+r(),pts=[];const m=lod?4:9;for(let j=0;j<=m;j++){const t=j/m,a=a0+t*3.6,q=0.75*(1-t)+0.14+t*t*0.7;pts.push([Math.cos(a)*q,t*H*0.86,Math.sin(a)*q])}
    k.tube(pts,t=>0.3*(1-t*0.6),{seg:lod?3:6,caps:false});
    if(!lod){const c=Math.cos(a0),s=Math.sin(a0);k.tube([[c*0.8,0.5,s*0.8],[c*1.7,0.25,s*1.7+0.2],[c*2.7,-0.3,s*2.7]],t=>0.2*(1-t)+0.05,{seg:4})}}
  return crownOf(k,r,seed,lod,H,2.45,lod?9:13);
}
// a crown: boughs out of the trunk's top, each holding up a ragged shelf of leaves, open to the sky between them. R: how far it spreads
function crownOf(k,r,seed,lod,H,R,n){
  const big=R>4;
  const lumpy=s=>(x,y,z)=>1+0.5*(valueNoise2(x*3.1+s,z*3.1+y*4,11)-0.5)*2;
  if(lod>1){for(const [x,y,z,s] of [[0,0.86,0,1],[0.42,0.68,0.2,0.62],[-0.36,0.7,-0.34,0.66]]){k.mat(LEAVES,{color:tint([0.05,0.11,0.025],0.85+r()*0.3),seed:r()});k.sphere(x*R,H*y+0.4,z*R,s*R*0.72,s*R*0.42,s*R*0.72,{seg:5,rings:3})}return k.build()}
  for(let i=0;i<n;i++){const t=i/n,a=i*2.4+r()*0.5,q=R*Math.sqrt(t)*(0.86+r()*0.2),x=Math.cos(a)*q,z=Math.sin(a)*q,y=H*(1.14-0.36*t**1.4)+(r()-0.5)*0.35,s=R*(0.42+r()*0.14)*(1-0.22*t);
    if(!lod){k.mat(TIMBER,{color:[0.13,0.075,0.042],seed:r()});k.tube([[x*0.1,H*0.8,z*0.1],[x*0.5,lerp(H*0.8,y,0.7),z*0.5],[x,y-0.1,z]],e=>0.13*(R/2.45)*(1-e*0.75),{seg:4,caps:false})}
    const col=tint([0.052,0.12,0.026],0.8+r()*0.5);k.mat(LEAVES,{color:tint(col,lod?0.7:0.5),y:0.05,seed:r()});const w=lod?0.74:big?0.78:0.5;k.sphere(x,y,z,s*w,s*(lod?0.3:big?0.24:0.17),s*w,{seg:lod?6:7,rings:lod?3:4,noise:lumpy(i*3+seed)});
    // leaves on the shelf and hanging over its rim
    const m=Math.round((lod?17:58)*(R/2.45)**(big&&!lod?1.5:1));strew(k,r,[x,y+s*0.06,z],s*(big?0.92:1.08),s*(big?0.3:0.34),m,(lod?0.38:0.21)*(big?1.5:1),[col,tint(col,1.55),tint(col,0.72)],LEAVES,{wind:0.05});
    if(!lod)strew(k,r,[x+Math.cos(a)*s*0.5,y-s*0.24,z+Math.sin(a)*s*0.5],s*(big?0.5:0.6),s*0.22,Math.round(m*0.35),big?0.27:0.19,[tint(col,0.7),tint(col,1.1)],LEAVES,{wind:0.07})}
  return k.build();
}
// the oldest trestocur of an island: a dozen stems grown into one, roots as thick as a man, moss, and a crown to sit a village under
export function oldTrestocur({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+900),H=10.5,n=lod>1?3:lod?5:9;
  for(let i=0;i<n;i++){const a0=TAU*i/n+r()*0.3,m=lod?5:14,w=(0.34+r()*0.22)*(lod?1.4:1),pts=[];for(let j=0;j<=m;j++){const t=j/m,a=a0+t*2.7*(i%4===3?-1:1),q=1.35*(1-t)**1.5+0.42+t*t*1.9;pts.push([Math.cos(a)*q,t*H*0.84,Math.sin(a)*q])}
    k.mat(TIMBER,{color:tint([0.13,0.078,0.044],0.75+r()*0.6),seed:r()});k.tube(pts,t=>w*(1.25-t*0.85),{seg:lod?4:8,caps:false});
    if(lod<2){const c=Math.cos(a0),s=Math.sin(a0),l=3+r()*2.6,b=r()-0.5;k.tube(Array.from({length:lod?4:8},(_,j)=>{const t=j/(lod?3:7);return [c*(1.5+l*t)-s*b*t*t*3,1.0*(1-t)**2.2+0.16+Math.sin(t*9+i)*0.09-(t>0.9?0.4:0),s*(1.5+l*t)+c*b*t*t*3]}),t=>w*(1.05-t*0.8),{seg:lod?4:7,caps:false})}
    if(!lod){strew(k,r,[pts[3][0],pts[3][1],pts[3][2]],0.62,0.5,26,0.13,[[0.075,0.135,0.028],[0.12,0.19,0.04]],LEAVES,{wind:0.02});
      // threads of root let down from the boughs
      const a=r()*TAU,q=2.2+r()*2.6;k.mat(TIMBER,{color:[0.16,0.11,0.065],seed:r()});k.tube([[Math.cos(a)*q,H*0.86,Math.sin(a)*q],[Math.cos(a)*q+0.1,H*0.6,Math.sin(a)*q],[Math.cos(a)*q-0.05,H*(0.3+r()*0.2),Math.sin(a)*q+0.1]],t=>0.045*(1-t*0.6),{seg:4,caps:false})}}
  return crownOf(k,r,seed+5,lod,H,7.2,lod?15:26);
}
