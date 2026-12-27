// The boats of Koran Lake and the floating trestocur farm islands, in the mesh format of docs/aritor.md. Boats: front -z, y 0 = the waterline.
// ship / barge / fishingBoat / patrolBoat({seed,lod,harness}) -> BufferGeometry. harness rigs the bow for a basodor swimming beneath.
// isleParts({r,seed,crop,lod}) -> {base, trees, plants} (y 0 = the lake; trees and plants are placements for instancing trestocur() and
// ordus()); isle(...) is the same all merged.
import {strew} from './aritor-gardens.js';
import {Kit,MAT} from './aritor-kit.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';

const {TIMBER,GADINIUM,CLOTH,LEAVES,PAINT}=MAT;
const rng=seed=>mulberry32((seed|0)*7919+31);
const WOOD=[0.19,0.11,0.05],DARK=[0.07,0.042,0.022],DECK=[0.30,0.21,0.11],ROPE=[0.30,0.23,0.11],HEM=[0.86,0.68,0.33],BLUE=[0.03,0.09,0.42],CRIMSON=[0.45,0.03,0.035];
const SAILS=[[0.66,0.56,0.36],[0.55,0.40,0.22],[0.40,0.10,0.05],[0.70,0.64,0.5]];
const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const line=(k,a,b,r=0.025)=>k.tube([a,b],r,{seg:3,caps:false});

/* ---------- hulls ---------- */
// half beam and sheer along the hull, t 0 (bow) .. 1 (stern)
const shape=(L,B,fb,draft,{bow=0.55,stern=0.62,rise=0.9}={})=>{
  const half=t=>B/2*(t<0.42?Math.pow(Math.max(0,Math.sin(t/0.42*Math.PI/2)),bow):lerp(1,stern,Math.pow((t-0.42)/0.58,2.2)));
  const sheer=t=>fb*(1+rise*Math.pow(Math.abs(t-0.55)/0.55,2.4));
  const keel=t=>-draft*(1-Math.pow(Math.max(0,1-t/0.22),2)*0.9-Math.pow(Math.max(0,(t-0.72)/0.28),2)*0.55);
  return {L,B,half,sheer,keel,z:t=>-L/2+L*t};
};
function hull(k,S,{lod=0,color=WOOD,trim=null,seed=0.3,deck=0.45}={}){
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
  const lumpy=s=>(x,y,z)=>1+0.34*(valueNoise2(x*3.1+s,z*3.1+y*4,11)-0.5)*2;
  k.mat(TIMBER,{color:[0.13,0.075,0.042],seed:r()});
  for(let i=0;i<n;i++){const a0=TAU*i/n+r(),pts=[];const m=lod?4:9;for(let j=0;j<=m;j++){const t=j/m,a=a0+t*3.6,q=0.75*(1-t)+0.14+t*t*0.7;pts.push([Math.cos(a)*q,t*H*0.86,Math.sin(a)*q])}
    k.tube(pts,t=>0.3*(1-t*0.6),{seg:lod?3:6,caps:false});
    if(!lod){const c=Math.cos(a0),s=Math.sin(a0);k.tube([[c*0.8,0.5,s*0.8],[c*1.7,0.25,s*1.7+0.2],[c*2.7,-0.3,s*2.7]],t=>0.2*(1-t)+0.05,{seg:4})}}
  if(lod>1){k.mat(LEAVES,{color:[0.05,0.11,0.025],seed:r()});k.sphere(0,H*0.75,0,2.6,1.9,2.6,{seg:5,rings:3});return k.build()}
  const crown=[[0,H,0,2.1],[1.6,H*0.82,0.5,1.4],[-1.5,H*0.86,-0.4,1.5],[0.2,H*0.8,-1.7,1.25],[-0.3,H*0.84,1.6,1.35],[0.4,H*1.18,0.2,1.3]];
  // near: leaves one by one over a small dark heart; farther: lumps
  crown.forEach(([x,y,z,s],i)=>{const col=tint([0.05,0.115,0.025],0.8+r()*0.5),q=lod?1:0.55;k.mat(LEAVES,{color:col.map(v=>v*(lod?1:0.6)),y:0.05,seed:r()});k.sphere(x,y,z,s*q,s*0.62*q,s*q,{seg:lod?6:7,rings:lod?4:5,noise:lumpy(i*3+seed)});
    if(!lod)strew(k,r,[x,y,z],s,s*0.66,Math.round(s*90),0.2,[col,tint(col,1.45),tint(col,0.75)],LEAVES,{wind:0.05})});
  return k.build();
}
const FRUIT=[[0.16,0.34,0.03],[0.95,0.36,0.015],[0.26,0.035,0.24]];
// four ordus plants in a row along x: a tall green stalk, big white flowers, fruit green, orange and purple
export function ordus({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed);
  if(lod>1){k.mat(LEAVES,{color:[0.08,0.19,0.035],seed:r()});k.box(-2,0,-0.4,2,1.5,0.4,{faces:'wenst'});return k.build()}
  for(let i=0;i<4;i++){const x=-1.5+i+(r()-0.5)*0.3,z=(r()-0.5)*0.4,H=1.9+r()*0.7;
    k.mat(LEAVES,{color:[0.09,0.22,0.035],seed:r(),y:0.025});
    k.tube([[x,0,z],[x+(r()-0.5)*0.15,H*0.55,z],[x+(r()-0.5)*0.25,H,z]],t=>0.09*(1-t*0.55),{seg:lod?3:4,caps:false});
    const flower=(fx,fy,fz,q)=>{k.mat(PAINT,{color:[0.85,0.84,0.76],seed:r()});const m=lod?4:5,a0=r()*TAU;
      for(let j=0;j<m;j++){const a=a0+TAU*j/m,b=a+TAU/m*0.9,c=[fx,fy,fz],p=[fx+Math.cos(a)*q,fy+q*0.45,fz+Math.sin(a)*q],s=[fx+Math.cos(b)*q,fy+q*0.45,fz+Math.sin(b)*q];k.tri(c,s,p);
        // white petals let the light through: from below they are lit as from above
        if(!lod){const x=s[2]-c[2],z=c[0]-s[0],y=q*0.9,i=[c,p,s].map(v=>k.vert(v[0],v[1],v[2],x*0.2,y,z*0.2));k.face(...i)}}};
    flower(x,H,z,0.37);
    for(let j=0;j<(lod?1:2);j++){const a=r()*TAU,y=H*(0.45+j*0.22),ex=x+Math.cos(a)*0.42,ez=z+Math.sin(a)*0.42;
      k.mat(LEAVES,{color:[0.09,0.21,0.035],y:0.03});if(!lod)k.tube([[x,y,z],[ex,y+0.28,ez]],0.03,{seg:3,caps:false});flower(ex,y+0.3,ez,0.27);
      // broad leaves
      const lx=x-Math.cos(a)*0.75,lz=z-Math.sin(a)*0.75;k.mat(LEAVES,{color:[0.07,0.17,0.03],y:0.05});k.tri([x,y,z],[lx+0.2,y+0.1,lz-0.2],[lx-0.2,y+0.1,lz+0.2]);k.tri([x,y,z],[lx-0.2,y+0.1,lz+0.2],[lx+0.2,y+0.1,lz-0.2])}
    for(let j=0;j<(lod?2:3);j++){const a=r()*TAU;k.mat(PAINT,{color:FRUIT[(i+j)%3],seed:r()});k.sphere(x+Math.cos(a)*0.16,H*(0.3+j*0.17),z+Math.sin(a)*0.16,0.12,0.13,0.12,{seg:lod?4:6,rings:lod?3:4})}}
  return k.build();
}
function hut(k,r,lod){
  k.mat(TIMBER,{color:tint(WOOD,0.9+r()*0.4),seed:r()});k.box(-2,0,-1.6,2,2.2,1.6,{faces:'wens'});
  if(!lod){k.mat(PAINT,{color:[0.012,0.01,0.008]});k.box(-0.45,0,-1.62,0.45,1.7,-1.59);k.box(2,0.9,-0.4,2.02,1.6,0.4)}
  k.mat(PAINT,{color:[0.45,0.31,0.1],seed:r()});k.gable(-2,-1.6,2,1.6,2.2,1.5,{over:0.55,end:{id:TIMBER,color:WOOD},ridge:!lod,thick:0.18});
}
// the same in slices, for building while the player walks
export function*isleSteps({r:R=60,seed=1,crop=null,lod=0}={}){
  const k=new Kit(),r=rng(seed),planted=crop??R>60,phase=r()*100;
  const edge=a=>R*(0.88+0.2*(valueNoise2(Math.cos(a)*2.2+phase,Math.sin(a)*2.2,4)-0.5)+0.07*(valueNoise2(Math.cos(a)*9+phase,Math.sin(a)*9,5)-0.5));
  const height=(x,z)=>0.75+(valueNoise2(x/14+phase,z/14,6)-0.5)*0.7;
  const at=(a,q,y)=>[Math.cos(a)*edge(a)*q,y,Math.sin(a)*edge(a)*q];
  const na=lod>1?18:lod?36:Math.round(clamp(R*0.9,40,128)),rings=lod>1?[0,0.6,0.9,1]:lod?[0,0.35,0.65,0.84,0.93,1]:[0,0.2,0.38,0.54,0.68,0.8,0.88,0.94,1];
  // the mat: black earth and moss over roots, greener where it is planted
  const soil=(x,z,q)=>{const n=valueNoise2(x/9+phase,z/9,8),m=valueNoise2(x/3.3,z/3.3+phase,9);
    if(q>0.86)return [0.085,0.052,0.028];
    if(planted&&q<0.74){const row=Math.sin(z*TAU/6)>0.1;return row?[0.05,0.1+n*0.05,0.018]:[0.11+m*0.04,0.072,0.032]}
    return n>0.5?[0.055,0.105+m*0.05,0.02]:[0.11,0.09,0.034]};
  const P=rings.map((q,i)=>Array.from({length:na+1},(_,j)=>{const a=TAU*(j%na)/na,p=at(a,q,0);p[1]=q>0.99?0.35:q>0.9?0.62:height(p[0],p[2]);return p}));
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<na;j++){const a=P[i][j],b=P[i][j+1],c=P[i+1][j+1],d=P[i+1][j],x=(a[0]+c[0])/2,z=(a[2]+c[2])/2;
    k.mat(PAINT,{color:soil(x,z,(rings[i]+rings[i+1])/2),seed:((i*7+j*13)%17)/17});
    if(rings[i]===0)k.tri(a,c,d);else{k.tri(a,b,c);k.tri(a,c,d)}}
  yield;
  // the root mass going down into the lake
  k.mat(TIMBER,{color:[0.07,0.042,0.022],seed:r()});
  for(let j=0;j<na;j++){const a=TAU*j/na,b=TAU*(j+1)/na;k.quad(at(a,1,0.35),at(b%TAU,1,0.35),at(b%TAU,0.95,-1.4),at(a,0.95,-1.4))}
  // the rim: thick spiraling branches woven both ways, like a basket turned upside down
  if(lod<2){const n=Math.round(clamp(TAU*R/(lod?8:2.8),22,lod?120:420)),seg=lod?3:5,steps=lod?3:6,thick=clamp(0.3+R*0.0022,0.3,0.8);
    for(let i=0;i<n;i++){const s=i&1?1:-1,a0=TAU*(i>>1)*2/n+(r()-0.5)*0.05,sweep=(5+r()*4)/R*s*(lod?1.6:1),lift=r(),pts=[];
      for(let j=0;j<=steps;j++){const t=j/steps,a=((a0+sweep*t)%TAU+TAU)%TAU,q=(edge(a)-2.6+t*4.2+Math.sin(t*Math.PI*3+i)*0.35)/edge(a),y=1.35*Math.sin(Math.min(1,t*1.25)*Math.PI*0.8)+0.25+lift*0.45+Math.sin(t*9+i*2)*0.16-t*t*2.4;
        pts.push(at(a,q,y))}
      k.mat(TIMBER,{color:tint([0.17,0.10,0.052],0.65+r()*0.8),seed:r()});k.tube(pts,t=>thick*(1-Math.abs(t-0.45)*0.9)+0.05,{seg,caps:false});if(i%24===23)yield}
    // two thick hawsers of root running all round
    for(const [q,y,w] of [[1.012,0.45,1],[0.962,1.05,0.7]]){const m=Math.round(clamp(R/1.4,28,lod?60:200));k.mat(TIMBER,{color:[0.12,0.072,0.036],seed:r()});
      k.tube(Array.from({length:m+1},(_,j)=>{const a=TAU*(j%m)/m;return at(a,q+Math.sin(j*2.1)*0.006,y+Math.sin(j*1.3+w*4)*0.22)}),thick*w,{seg:seg,caps:false})}
  }
  yield;
  // little docks, and the growers' huts
  const docks=R>40?clamp(Math.round(R/55),1,4):1,huts=R>35?clamp(Math.round(R/45),1,5):0,clear=[];
  for(let i=0;i<docks;i++){const a=(TAU*(i+r()*0.6)/docks)%TAU,e=edge(a);
    k.push({x:Math.cos(a)*(e+4),z:Math.sin(a)*(e+4),yaw:Math.PI/2-a});
    k.mat(TIMBER,{color:[0.24,0.17,0.09],seed:r()});for(let z=-7;z<6;z+=lod?13:0.55)k.box(-1.4,0.55,z,1.4,0.68,z+(lod?13:0.48),{faces:'wenst'});
    if(lod<2){k.mat(TIMBER,{color:DARK});for(const z of [-3,1.5,5.6])for(const x of [-1.3,1.3])k.cyl(x,-1.2,z,0.16,0.13,z>5?2.6:1.95,6,{caps:'top'})}
    k.pop();clear.push([Math.cos(a)*e*0.9,Math.sin(a)*e*0.9,7])}
  for(let i=0;i<huts;i++){const a=r()*TAU,q=planted?0.76:0.2+r()*0.55,p=at(a,q,0);if(clear.some(c=>Math.hypot(c[0]-p[0],c[1]-p[2])<c[2]+3))continue;
    k.push({x:p[0],y:height(p[0],p[2])-0.15,z:p[2],yaw:r()*TAU});hut(k,r,lod);k.pop();clear.push([p[0],p[2],5])}
  const free=(x,z,m)=>!clear.some(c=>Math.hypot(c[0]-x,c[1]-z)<c[2]+m);
  // the trees crowd the rim and, on the wild islands, wander inward
  const trees=[],plants=[],scale=clamp(0.75+R/260,0.8,1.5);
  const nt=Math.round(clamp(TAU*R*(planted?0.8:0.9)/(9*scale),9,planted?90:110));
  for(let i=0;i<nt;i++){const a=(TAU*(i+r()*0.7)/nt)%TAU,p=at(a,0.86+r()*0.08,0);if(free(p[0],p[2],2))trees.push({x:p[0],y:0.55,z:p[2],s:scale*(0.6+r()*0.6),yaw:r()*TAU,v:(r()*3)|0})}
  if(planted){const area=Math.PI*(R*0.72)**2,sx=Math.max(4.6,Math.sqrt(area/330*0.8)),sz=sx*1.25,ps=clamp(sx/4.6,1,1.7);
    for(let z=-R;z<R;z+=sz)for(let x=-R;x<R;x+=sx){const px=x+(r()-0.5)*0.6,pz=z+(r()-0.5)*0.4,a=Math.atan2(pz,px);
      if(Math.hypot(px,pz)>edge((a+TAU)%TAU)*0.75||Math.abs(px-R*0.08)<sx*0.45||!free(px,pz,2.5))continue;
      plants.push({x:px,y:height(px,pz)-0.1,z:pz,s:ps*(0.9+r()*0.25),yaw:(r()-0.5)*0.08,v:(r()*3)|0})}}
  else{const n=Math.round(clamp(R*R/32,12,130));for(let i=0;i<n;i++){const a=r()*TAU,q=Math.sqrt(r())*0.82,p=at(a,q,0);if(!free(p[0],p[2],2))continue;
      const list=i%3?plants:trees;list.push({x:p[0],y:height(p[0],p[2])-0.1,z:p[2],s:(list===trees?0.55+r()*0.7:0.8+r()*0.4)*scale,yaw:r()*TAU,v:(r()*3)|0})}}
  yield;
  return {base:k.build(),trees,plants};
}
export function isleParts(o){const g=isleSteps(o);for(;;){const s=g.next();if(s.done)return s.value}}
export function isle({r=40,seed=1,crop=null,lod=0}={}){
  const P=isleParts({r,seed,crop,lod}),k=new Kit();k.add(P.base);
  const T=[0,1,2].map(v=>trestocur({seed:v+1,lod})),O=[0,1,2].map(v=>ordus({seed:v+1,lod}));
  for(const t of P.trees)k.add(T[t.v],{x:t.x,y:t.y,z:t.z,yaw:t.yaw,scale:t.s});
  for(const t of P.plants)k.add(O[t.v],{x:t.x,y:t.y,z:t.z,yaw:t.yaw,scale:t.s});
  return k.build();
}
