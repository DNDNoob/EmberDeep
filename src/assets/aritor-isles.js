// What stands on Koran Lake's trestocur farm islands, and the ferries that call there, in the mesh format of docs/aritor.md: the woven domes of
// branches, the rim's tangle, ordus in rows, island huts and gear, landings, and the broad ferry with its plank and traces. Front -z, y 0 = the
// ground (domes, gear) or the waterline (landings, boats). src/aritor/isles.js says where they go, src/aritor/isle-view.js draws them.
import {Matrix4,Vector3} from 'three';
import {Kit,MAT} from './aritor-kit.js';
import {strew} from './aritor-gardens.js';
import {laundry} from './aritor-props.js';
import {hull,shape,line} from './aritor-boats.js';
import {lifeParts,poseParts,partMatrices} from './aritor-life.js';
import {ribsOf,ribAt,DECK,STAGE,ROWS,ROW,PLOT} from '../aritor/isles.js';
import {FERRY,BENCHES} from '../aritor/ferry.js';
import {insideOf} from '../aritor/isle-homes.js';
import {brush} from './aritor-interiors.js';
import {thing} from './aritor-housewares.js';
import {fowl} from './island-fauna.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';

const {TIMBER,CLOTH,LEAVES,PAINT,GADINIUM,FADDRAS,ROCK}=MAT;
const rng=s=>mulberry32((s|0)*7919+31),tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const BARK=[0.155,0.095,0.05],WOOD=[0.23,0.145,0.07],GRAY=[0.27,0.215,0.145],DARK=[0.075,0.046,0.024],ROPE=[0.36,0.28,0.15],REED=[0.42,0.32,0.15],THATCH=[0.36,0.27,0.125],MOSS=[0.075,0.135,0.028];
export const FRUIT=[[0.17,0.36,0.03],[0.98,0.34,0.012],[0.30,0.03,0.27]];

/* ---------- branches ---------- */
// one basket of branches over ground: d {r,h,seed} (isles.js). Two families wind opposite ways up to a ring, moss and leaves along them
export function*islandDomeSteps(d,{lod=0}={}){
  const k=new Kit(),r=rng(d.seed),n=lod?lod>1?4:6:18,ribs=ribsOf(d),fat=clamp(0.62+d.r/42,0.75,1.35);
  for(const [i,b] of ribs.entries()){
    if(lod>1&&i%3===2)continue;const pts=[];for(let j=0;j<=n;j++)pts.push(ribAt(d,b,j/n));
    const w=t=>fat*b.w*(0.34*(1-t)**1.6+0.085+(lod?0:0.02*Math.sin(t*37+b.ph)))*(lod>1?1.5:1);
    k.mat(TIMBER,{color:tint(BARK,0.72+r()*0.6),seed:r()});k.tube(pts,w,{seg:lod?lod>1?3:4:7,caps:false});
    if(!lod){   // a thinner stem wound round it, and roots where it leaves the ground
      k.mat(TIMBER,{color:tint(BARK,0.5+r()*0.4),seed:r()});k.tube(pts.map(([x,y,z],j)=>{const t=j/n,q=w(t)*1.15,a=t*22+b.ph;return [x+Math.cos(a)*q,y+Math.sin(a*1.1)*q*0.7,z+Math.sin(a)*q]}),t=>fat*(0.075*(1-t)+0.02),{seg:4,caps:false});
      const [x,,z]=pts[0],a=Math.atan2(z,x);for(const s of [-0.7,0.1,0.8]){const q=1.2+r()*1.4;k.tube([[x,0.45,z],[x+Math.cos(a+s)*q*0.5,0.24,z+Math.sin(a+s)*q*0.5],[x+Math.cos(a+s)*q,-0.2,z+Math.sin(a+s)*q]],t=>fat*0.17*(1-t*0.7),{seg:5,caps:false})}}
    // leaves in clumps from a third of the way up, thickest at the crown
    const greens=[MOSS,tint(MOSS,1.5),tint(MOSS,0.7),[0.12,0.17,0.035]];
    if(!lod)for(let t=0.2+r()*0.1;t<1;t+=0.075+r()*0.05){const [x,y,z]=ribAt(d,b,t),q=(0.55+t*0.75)*(0.7+r()*0.6);strew(k,r,[x,y+0.1,z],q,q*0.55,Math.round(16+q*22),0.17,greens,LEAVES,{wind:0.05});
      if(r()<0.4){const l=0.6+r()*1.9;k.mat(LEAVES,{color:tint(MOSS,0.8+r()*0.7),y:0.09,seed:r()});let q0=[x,y,z];for(let j=1;j<=4;j++){const q1=[x+Math.sin(j+b.ph)*0.09,y-l*j/4,z+Math.cos(j*1.3)*0.09],e=0.075*(1-j/6);k.tri([q0[0]-e,q0[1],q0[2]],[q0[0]+e,q0[1],q0[2]],q1);k.tri([q0[0]+e,q0[1],q0[2]],[q0[0]-e,q0[1],q0[2]],q1);q0=q1}}}
    else for(let t=0.3+r()*0.2;t<1;t+=lod>1?0.4:0.28){const [x,y,z]=ribAt(d,b,t),q=(0.7+t*0.7)*(0.8+r()*0.5)*(lod>1?1.5:1);k.mat(LEAVES,{color:tint(MOSS,0.8+r()*0.7),y:0.03,seed:r()});k.sphere(x,y+0.1,z,q,q*0.5,q,{seg:5,rings:3})}
    if(lod?i%4===3:i&1)yield;
  }
  const c=ribAt(d,ribs[0],1),ring=Math.hypot(c[0],c[2]);k.mat(TIMBER,{color:BARK,seed:0.4});const m=lod?8:18;
  for(const [q,y,w] of lod?[[1,0,0.2]]:[[1,0,0.17],[1.06,-0.12,0.12],[0.94,0.1,0.1]])k.tube(Array.from({length:m+1},(_,j)=>[Math.cos(j*TAU/m)*ring*q,c[1]+y+Math.sin(j*2.7)*0.08,Math.sin(j*TAU/m)*ring*q]),w*fat,{seg:lod?3:5,caps:false});
  return yield*k.buildSteps();
}
const drain=g=>{for(;;){const q=g.next();if(q.done)return q.value}};
export const islandDome=({seed=1,lod=0,r=14,h=8}={})=>drain(islandDomeSteps({r,h,seed},{lod}));

// 4 m of an island's rim: branches that climb out of the mat, arch over and go down into the lake; +x along the edge, -z outward
export function islandRim({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+50),n=lod?4:9,m=lod?4:10;
  for(let i=0;i<n;i++){const s=i&1?1:-1,x0=(i+0.5)/n*4-2+(r()-0.5)*0.5,run=s*(1.6+r()*2.2),H=0.55+r()*0.95,in_=2.2+r()*1.4,out=1.1+r()*0.8,ph=r()*9,w=(0.13+r()*0.15)*(lod?1.3:1),pts=[];
    for(let j=0;j<=m;j++){const t=j/m;pts.push([x0+run*t+Math.sin(t*8+ph)*0.13,0.5+H*Math.sin(Math.min(1,t*1.12)*Math.PI)-t*t*1.75-(t<0.1?0.35*(1-t*10):0),lerp(in_,-out,t)+Math.cos(t*7+ph)*0.14])}
    k.mat(TIMBER,{color:tint(BARK,0.6+r()*0.75),seed:r()});k.tube(pts,t=>w*(1.15-Math.abs(t-0.35)*0.9),{seg:lod?3:6,caps:false});
    if(!lod&&i%2)strew(k,r,[pts[4][0],pts[4][1]+0.05,pts[4][2]],0.7,0.34,26,0.15,[MOSS,tint(MOSS,1.5),tint(MOSS,0.65)],LEAVES,{wind:0.04})}
  for(const [z,y,w] of [[-0.75,0.1,0.24],[0.5,0.62,0.19]]){k.mat(TIMBER,{color:tint(BARK,0.75),seed:r()});k.tube(Array.from({length:(lod?3:7)+1},(_,j)=>{const t=j/(lod?3:7);return [t*4.4-2.2,y+Math.sin(t*9+z)*0.13,z+Math.sin(t*6+z*4)*0.16]}),w,{seg:lod?3:6,caps:false})}
  if(!lod)for(let i=0;i<7;i++){const x=(r()-0.5)*4,z=-1-r()*0.6;k.mat(TIMBER,{color:tint(BARK,0.45+r()*0.3),seed:r()});k.tube([[x,0.35,z+0.6],[x+(r()-0.5)*0.4,-0.1,z],[x+(r()-0.5)*0.8,-0.9,z-0.1-r()*0.4]],0.05,{seg:4,caps:false})}
  return k.build();
}
// what grows on the mat where nothing is planted: 0 ferns, 1 a loop of root with moss, 2 reeds and small flowers
export function islandGrowth({seed=0}={}){
  const v=seed%3,k=new Kit(),r=rng(seed+90);
  if(v===0)for(let i=0;i<7;i++){const a=i*TAU/7+r(),l=0.45+r()*0.35,c=Math.cos(a),s=Math.sin(a),col=tint(MOSS,1+r()*0.8);k.mat(LEAVES,{color:col,y:0.03,seed:r()});let p=[0,0.02,0],w=0.02;
    for(let j=1;j<=3;j++){const t=j/3,q=[c*l*t,0.42*Math.sin(t*2.1)*l*1.6,s*l*t],e=j===3?0.01:0.11-0.02*j;k.quad([p[0]+s*w,p[1],p[2]-c*w],[q[0]+s*e,q[1],q[2]-c*e],[q[0]-s*e,q[1],q[2]+c*e],[p[0]-s*w,p[1],p[2]+c*w]);k.quad([p[0]-s*w,p[1],p[2]+c*w],[q[0]-s*e,q[1],q[2]+c*e],[q[0]+s*e,q[1],q[2]-c*e],[p[0]+s*w,p[1],p[2]-c*w]);p=q;w=e}}
  else if(v===1){for(let i=0;i<2;i++){const a=r()*TAU,l=0.6+r()*0.6,h=0.16+r()*0.22;k.mat(TIMBER,{color:tint(BARK,0.7+r()*0.5),seed:r()});k.tube([-1,-0.5,0,0.5,1].map(t=>[Math.cos(a)*l*t+i*0.2,h*(1-t*t)-0.07,Math.sin(a)*l*t+Math.sin(t*3)*0.12]),t=>0.075-0.03*Math.abs(t-0.5),{seg:5,caps:false})}
    strew(k,r,[0.1,0.1,0],0.34,0.14,16,0.11,[MOSS,tint(MOSS,1.6)],LEAVES,{wind:0.02})}
  else for(let i=0;i<14;i++){const x=(r()-0.5)*0.5,z=(r()-0.5)*0.5,h=0.35+r()*0.5,lx=(r()-0.5)*0.4,lz=(r()-0.5)*0.4,w=0.018;k.mat(LEAVES,{color:[0.10+r()*0.06,0.17+r()*0.06,0.035],y:0.05,seed:r()});k.tri([x-w,0,z],[x+w,0,z],[x+lx,h,z+lz]);k.tri([x+w,0,z],[x-w,0,z],[x+lx,h,z+lz]);
    if(i<4){k.mat(PAINT,{color:i%2?[0.8,0.78,0.66]:[0.75,0.5,0.06],seed:r()});k.sphere(x+lx,h,z+lz,0.035,0.03,0.035,{seg:4,rings:3})}}
  return k.build();
}

/* ---------- ordus ---------- */
// one petal from c outward along angle a: q long, w wide. rise: how steeply it leaves the heart, curl: how far its tip bends back over,
// n x m: pieces along and across. Its normals lean up, since petals let the light through; its color runs from a green heart to white
const petal=(k,c,a,q,w,rise,curl,n,m,white)=>{const X=Math.cos(a),Z=Math.sin(a),I=[],tone=(t,u)=>{const g=(1-t)**2.2,d=1-0.17*(1-Math.abs(u))*(1-t*0.5);return [lerp(white[0]*d,0.42,g),lerp(white[1]*d,0.50,g),lerp(white[2]*d,0.14,g)]};
  for(let i=0;i<=n;i++){const t=i/n,e=rise*(1-t)-curl*t*t,half=w*Math.pow(Math.sin(Math.PI*Math.min(1,0.07+0.80*t**1.15)),0.7)*(i===n?0.5:1),r=q*(0.04+t*(1-0.16*rise*(1-t))),y=q*(rise*(t-0.42*t*t)-curl*t*t*t);
    for(let j=0;j<=m;j++){const u=j/m*2-1,o=u*half,h=y+Math.abs(u)**1.7*half*0.5*(1-t*0.7)+(m>2?Math.sin(t*9+u*4)*q*0.012*Math.abs(u):0);k.mat(PAINT,{color:tone(t,u),seed:0.5});I.push(k.vert(c[0]+X*r-Z*o,c[1]+h,c[2]+Z*r+X*o,-X*e*0.55+Z*u*0.45,0.9,-Z*e*0.55-X*u*0.45))}}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const p=I[i*(m+1)+j],o=I[i*(m+1)+j+1],v=I[(i+1)*(m+1)+j],z=I[(i+1)*(m+1)+j+1];k.face(p,o,v);k.face(v,o,z);k.face(p,v,o);k.face(v,z,o)}};
// a blossom: broad outer petals laid open and curling back, a cup of smaller ones, a gold heart. lod 0 close by, 1 a few meters off, 2 beyond
const blossom=(k,r,c,q,lod)=>{const a0=r()*6,W=()=>tint([0.93,0.92,0.86],0.93+r()*0.07);
  if(lod>1){for(let j=0;j<5;j++)petal(k,c,a0+j*TAU/5,q,q*0.42,0.7,0.34,2,1,W());return}
  const n=lod?6:8;for(let j=0;j<n;j++)petal(k,c,a0+j*TAU/n+(r()-0.5)*0.16,q*(0.94+r()*0.14),q*(lod?0.40:0.36),0.62+r()*0.16,0.40+r()*0.2,lod?3:6,2,W());
  for(let j=0;j<(lod?4:6);j++)petal(k,[c[0],c[1]+q*0.03,c[2]],a0+0.4+j*TAU/(lod?4:6),q*(0.70+r()*0.1),q*(lod?0.33:0.29),1.15+r()*0.2,0.2,lod?3:5,2,W());
  if(!lod)for(let j=0;j<4;j++)petal(k,[c[0],c[1]+q*0.05,c[2]],a0+0.1+j*TAU/4,q*0.44,q*0.17,1.5,0.05,4,2,W());
  k.mat(PAINT,{color:[0.88,0.56,0.06]});k.sphere(c[0],c[1]+q*0.17,c[2],q*0.09,q*0.13,q*0.09,{seg:lod?5:8,rings:lod?3:5});
  if(!lod)for(let j=0;j<9;j++){const a=j*2.4,d=q*(0.12+0.05*(j%3));k.mat(PAINT,{color:[0.95,0.70,0.12]});k.tube([[c[0],c[1]+q*0.1,c[2]],[c[0]+Math.cos(a)*d,c[1]+q*0.33,c[2]+Math.sin(a)*d]],q*0.014,{seg:3});k.sphere(c[0]+Math.cos(a)*d,c[1]+q*0.34,c[2]+Math.sin(a)*d,q*0.026,q*0.035,q*0.026,{seg:4,rings:3})}};
// the same, its face turned a little to one side
const facing=(k,r,c,q,lod)=>{const a=r()*TAU,t=0.2+r()*0.5;k.push(new Matrix4().makeRotationAxis(new Vector3(Math.cos(a),0,Math.sin(a)),t).setPosition(...c));blossom(k,r,[0,0,0],q,lod);k.pop()};
// a broad leaf from b along a, arching over: folded at a pale rib, darker toward the stalk
const blade=(k,b,a,l,w,G,lod)=>{const c=Math.cos(a),s=Math.sin(a),n=lod>1?2:lod?3:6,I=[],wide=t=>t===1?w*0.02:w*Math.pow(Math.sin(Math.PI*(0.06+0.86*t**0.85)),0.8);
  for(let i=0;i<=n;i++){const t=i/n,x=l*(t-0.12*t*t),y=l*(0.72*t-0.98*t*t),dy=0.72-1.96*t,h=wide(t);
    for(const u of [-1,0,1]){const e=u*h,lift=Math.abs(u)*h*(0.42-0.3*t)+(lod?0:Math.sin(t*13+u*2)*h*0.12*Math.abs(u)),g=(0.62+0.5*t)*(u?1:1.5);k.mat(LEAVES,{color:[G[0]*g*(u?1:1.35),G[1]*g,G[2]*g],seed:0.4,y:0.05*t});I.push(k.vert(b[0]+c*x-s*e,b[1]+y+lift,b[2]+s*x+c*e,-c*dy*0.6+s*u*0.4,1,-s*dy*0.6-c*u*0.4))}}
  for(let i=0;i<n;i++)for(let j=0;j<2;j++){const p=I[i*3+j],o=I[i*3+j+1],v=I[i*3+3+j],z=I[i*3+4+j];k.face(p,o,v);k.face(v,o,z);k.face(p,v,o);k.face(v,z,o)}};
// four plants in a row along x, 1 m apart. ripeness 0 seedlings, 1 green, 2 orange, 3 purple; lod as a blossom's
export function ordusRow({seed=1,lod=0,ripe=3}={}){
  const k=new Kit(),r=rng(seed*7+ripe);
  for(let i=0;i<4;i++){const x=-1.5+i+(r()-0.5)*0.35,z=(r()-0.5)*0.35,H=ripe?1.7+r()*0.75:0.45+r()*0.2,lx=(r()-0.5)*0.5,lz=(r()-0.5)*0.3,ph=r()*6,G=[0.075,0.165,0.036],bend=t=>[x+lx*t*t+Math.sin(t*4+ph)*0.035*t,H*t,z+lz*t*t+Math.cos(t*3.4+ph)*0.03*t];
    // a stalk no thicker than a thumb, darker at the foot
    const parts=lod?2:6;for(let j=0;j<(lod?1:2);j++){k.mat(LEAVES,{color:tint(lod||j?[0.10,0.19,0.045]:[0.085,0.125,0.04],0.85+r()*0.3),seed:r(),y:0.02});const t0=j*0.5,t1=lod?1:t0+0.5;k.tube(Array.from({length:parts/(lod?1:2)+1},(_,q)=>bend(lerp(t0,t1,q/(parts/(lod?1:2))))),q=>{const t=lerp(t0,t1,q);return (ripe?0.036:0.018)*(1-t*0.62)*(lod>1?1.5:1)},{seg:lod?3:6,caps:false})}
    const nl=lod>1?4:lod?6:ripe?8:5;for(let j=0;j<nl;j++){const t=0.07+j/nl*0.72,l=(ripe?0.66+r()*0.3:0.3)*(1-t*0.42);blade(k,bend(t),j*2.4+r()*0.6+ph,l,l*(0.17+r()*0.05),tint(G,0.8+r()*0.5),lod)}
    if(!ripe)continue;
    facing(k,r,bend(1),0.33+r()*0.07,lod);
    for(let j=0;j<(lod>1?1:2);j++){const a=r()*TAU,b=bend(0.52+j*0.2),q=0.26+r()*0.1,e=[b[0]+Math.cos(a)*q,b[1]+0.36+r()*0.1,b[2]+Math.sin(a)*q];
      if(lod<2){k.mat(LEAVES,{color:tint(G,1.1),y:0.03,seed:r()});k.tube([b,[lerp(b[0],e[0],0.7),b[1]+0.12,lerp(b[2],e[2],0.7)],e],t=>0.017*(1-t*0.45),{seg:lod?3:5,caps:false})}
      if(j===1&&r()<0.45&&!lod){   // one still shut
        k.mat(PAINT,{color:[0.80,0.82,0.66],seed:r()});k.sphere(e[0],e[1]+0.05,e[2],0.042,0.085,0.042,{seg:7,rings:5});k.mat(LEAVES,{color:tint(G,1.2)});k.sphere(e[0],e[1]+0.005,e[2],0.045,0.04,0.045,{seg:7,rings:4})}
      else facing(k,r,e,0.22+r()*0.07,lod)}
    // the fruit hangs on short stalks where the leaves come out
    for(let j=0;j<(lod>1?2:4);j++){const a=r()*TAU,b=bend(0.30+j*(lod>1?0.25:0.12)),q=0.13+r()*0.05,col=FRUIT[r()<0.8?ripe-1:clamp(ripe-2,0,2)],s=0.072+r()*0.028,c=[b[0]+Math.cos(a)*q,b[1]-s*0.7,b[2]+Math.sin(a)*q];
      if(!lod){k.mat(LEAVES,{color:tint(G,1),seed:r()});k.tube([b,[lerp(b[0],c[0],0.7),b[1]+0.05,lerp(b[2],c[2],0.7)],[c[0],c[1]+s*0.95,c[2]]],0.009,{seg:4,caps:false})}
      k.mat(PAINT,{color:tint(col,0.8+r()*0.4),seed:r()});k.sphere(c[0],c[1],c[2],s*(lod>1?1.25:1),s*1.1,s*(lod>1?1.25:1),{seg:lod?lod>1?4:6:10,rings:lod?lod>1?3:4:7});
      if(!lod)for(let e=0;e<4;e++){const u=e*TAU/4+a;k.mat(LEAVES,{color:tint(G,0.9)});const A=[c[0]+Math.cos(u-0.5)*s*0.25,c[1]+s*1.06,c[2]+Math.sin(u-0.5)*s*0.25],B=[c[0]+Math.cos(u+0.5)*s*0.25,c[1]+s*1.06,c[2]+Math.sin(u+0.5)*s*0.25],D=[c[0]+Math.cos(u)*s*0.95,c[1]+s*0.82,c[2]+Math.sin(u)*s*0.95];k.tri(A,B,D);k.tri(B,A,D)}}}
  return k.build();
}
// a whole square of them from afar, rows along x: lod 0 ridges with flowers and fruit picked out, 1 a few ridges, 2 three plain ones (miles off)
export function ordusPlot({seed=1,lod=0,ripe=3}={}){
  const k=new Kit(),r=rng(seed*13+ripe),L=PLOT-1,H=ripe?1.7:0.4,n=lod?1:6;
  if(lod>1){for(let i=0;i<3;i++){const z=(i-1)*L/3,w=L/6.4,x=L/2,g=[0.068,0.145,0.032];k.mat(LEAVES,{color:tint(ripe?[g[0]*1.5,g[1]*1.35,g[2]*1.9]:g,0.8+r()*0.4),y:0.02,seed:r()});k.quad([x,0,z-w],[-x,0,z-w],[-x,H,z],[x,H,z]);k.quad([-x,0,z+w],[x,0,z+w],[x,H,z],[-x,H,z])}return k.build()}
  const later=[];   // (lod 1: the ridges come first in the mesh, so a view from far off can leave out the rest)
  for(let i=0;i<ROWS;i++){if(lod&&i%2)continue;const z=(i+0.5-ROWS/2)*ROW,w=lod?1.15:0.5,G=[0.068,0.145,0.032];
    const at=j=>H*(0.88+(lod?0:valueNoise2(j*1.7,i*3.1+seed,5)*0.3));
    for(let j=0;j<n;j++){const x0=-L/2+L*j/n,x1=-L/2+L*(j+1)/n,a=at(j),b=at(j+1);k.mat(LEAVES,{color:tint(G,0.7+r()*0.6),y:0.02,seed:r()});
      k.quad([x1,0,z-w],[x0,0,z-w],[x0,a,z-w*0.3],[x1,b,z-w*0.3]);k.quad([x0,0,z+w],[x1,0,z+w],[x1,b,z+w*0.3],[x0,a,z+w*0.3]);k.quad([x0,a,z+w*0.3],[x1,b,z+w*0.3],[x1,b,z-w*0.3],[x0,a,z-w*0.3])}
    const deck=()=>{for(let j=0;j<(lod?6:26);j++){const fruit=j%4===3,x=(r()-0.5)*L,y=fruit?H*(0.35+r()*0.4):H*(0.75+r()*0.42),s=fruit?0.14:lod?0.5:0.3,e=fruit?w*0.9:(r()-0.5)*w*1.6,side=r()<0.5?-1:1;k.mat(PAINT,{color:fruit?FRUIT[ripe-1]:[0.9,0.89,0.84],seed:r()});
      const o=fruit?z+side*e*(1-y/H*0.7):z+e;if(fruit)for(const d of [1,-1])k.tri([x-s*d,y,o],[x+s*d,y,o],[x,y+s*1.4,o]);else k.tri([x-s,y+0.1,o+s*0.6],[x+s,y+0.1,o+s*0.6],[x,y+0.05,o-s*0.8])}};if(ripe)lod?later.push(deck):deck()}
  for(const f of later)f();return k.build();
}
export const RIDGES=Math.ceil(ROWS/2)*18;   // how much of a lod 1 plot's index the ridges are

/* ---------- huts and gear ---------- */
const lantern=(k,x,y,z,s=1)=>{k.mat(PAINT,{color:[0.03,0.028,0.025]});for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])k.box(x+a*0.1*s-0.012,y-0.14*s,z+b*0.1*s-0.012,x+a*0.1*s+0.012,y+0.14*s,z+b*0.1*s+0.012);k.box(x-0.13*s,y+0.14*s,z-0.13*s,x+0.13*s,y+0.18*s,z+0.13*s);k.box(x-0.13*s,y-0.18*s,z-0.13*s,x+0.13*s,y-0.14*s,z+0.13*s);
  k.mat(FADDRAS,{color:[1,0.16,0.07],y:0.17*s});k.box(x-0.085*s,y-0.14*s,z-0.085*s,x+0.085*s,y+0.14*s,z+0.085*s)};
// a roof of reed laid over poles: rounded, thick, ragged at the eaves. w x d under it
const thatch=(k,r,w,d,y,h,lod)=>{const n=lod?4:9,m=lod?6:14,W=w/2+0.65,D=d/2+0.75,rows=[];
  for(let i=0;i<=n;i++){const t=i/n*2-1,row=[];for(let j=0;j<=m;j++){const u=j/m*2-1,x=u*W*(1-0.12*(1-Math.abs(t))),hip=1-0.16*Math.pow(Math.abs(u),6);row.push([x,y-0.32+(h+0.42)*hip*Math.pow(1-Math.pow(Math.abs(t),1.55),0.9)+(lod?0:(r()-0.5)*0.05),-t*D])}rows.push(row)}
  k.mat(CLOTH,{color:tint(THATCH,lod?0.8+r()*0.4:0.4),seed:r()});k.sheet(rows,{double:true,wind:0});
  // bundle by bundle, each course hanging over the one below
  if(!lod){const at=(u,t)=>{const a=(clamp(t,-1,1)+1)/2*n,b=(u+1)/2*m,i=Math.min(n-1,a|0),j=Math.min(m-1,b|0),f=a-i,g=b-j,[p,q,v,w]=[rows[i][j],rows[i][j+1],rows[i+1][j],rows[i+1][j+1]];return [0,1,2].map(c=>lerp(lerp(p[c],q[c],g),lerp(v[c],w[c],g),f))},C=Math.round(W*2/0.17);
    for(const s of [-1,1])for(let c=0;c<4;c++){const t0=c*0.25,t1=t0+0.3;for(let j=0;j<C;j++){const u0=j/C*2-1,u1=(j+1)/C*2-1,o=0.05+r()*0.035,e=t1+r()*0.05,A=at(u0,s*t0),B=at(u1,s*t0),D=at(u1,s*e),E=at(u0,s*e);A[1]+=0.015;B[1]+=0.015;D[1]+=o;E[1]+=o;D[2]-=s*o*0.7;E[2]-=s*o*0.7;k.mat(CLOTH,{color:tint(THATCH,0.62+r()*0.62),seed:r()});s>0?k.quad(E,A,B,D):k.quad(D,B,A,E);}}}
  if(!lod){for(const s of [-1,1])for(let j=0;j<46;j++){const x=(j/45*2-1)*W,l=0.14+r()*0.26,z=s*D;k.mat(CLOTH,{color:tint(THATCH,0.55+r()*0.7),seed:r()});for(const q of [1,-1])k.tri([x-0.09*q,y-0.27,z],[x+0.09*q,y-0.27,z],[x+(r()-0.5)*0.05,y-0.32-l,z+s*0.05])}
    k.mat(TIMBER,{color:DARK,seed:r()});k.tube([-1,-0.5,0,0.5,1].map(t=>[t*W*0.86,y+h+0.11,Math.sin(t*5)*0.04]),0.075,{seg:5});for(let j=0;j<7;j++){const x=(j/6*2-1)*W*0.8;for(const s of [-1,1])line(k,[x-0.12,y+h+0.18,-s*0.1],[x+0.12,y+h*0.72,s*D*0.42],0.026)}}};
// walls of upright reeds in a frame: the farm islands' hut. long: the hamlet's
// open: one that is lived in and walked into (islandHutInside stands in it)
export function islandHut({seed=1,lod=0,long=false,open=false}={}){
  const k=new Kit(),r=rng(seed+7),w=long?6.4:4.4,d=long?4.8:3.6,H=2.15,X=w/2,Z=d/2;
  k.mat(TIMBER,{color:tint(WOOD,0.7),seed:r()});k.box(-X-0.2,-0.45,-Z-0.95,X+0.2,0.12,Z+0.15);   // its floor of poles
  if(lod){k.mat(TIMBER,{color:tint(REED,0.8),seed:r()});k.box(-X,0.1,-Z,X,H,Z,{faces:'wens'});k.mat(PAINT,{color:[0.012,0.01,0.008]});k.box(-0.5,0.12,-Z-0.03,0.5,1.8,-Z+0.02,{faces:'n'});thatch(k,r,w,d,H,long?2.1:1.65,1);return k.build()}
  // (the walls of an open one go all the way up to the thatch)
  const under=(x,z)=>H-0.34+((long?2.1:1.65)+0.42)*(1-0.16*Math.pow(Math.min(1,Math.abs(x)/(X+0.6)),6))*Math.pow(1-Math.pow(Math.abs(z)/(Z+0.75),1.55),0.9);
  const reeds=(x0,z0,x1,z1,y0,y1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/0.115));for(let i=0;i<n;i++){const t=(i+0.5)/n;k.mat(TIMBER,{color:tint(REED,0.62+r()*0.62),seed:r()});const x=lerp(x0,x1,t),z=lerp(z0,z1,t);const top=open&&y1===H?under(x,z):y1;k.cyl(x,y0,z,0.062,0.056,top-y0-r()*0.03,open?4:5,{caps:false})}};
  const dx=0.52;reeds(-X,-Z,-dx,-Z,0.1,H);reeds(dx,-Z,X,-Z,0.1,H);reeds(-dx,-Z,dx,-Z,1.88,H);reeds(X,-Z,X,Z,0.1,1.05);reeds(X,-Z,X,-0.55,1.05,H);reeds(X,0.55,X,Z,1.05,H);reeds(X,-0.55,X,0.55,1.75,H);reeds(-X,-Z,-X,Z,0.1,H);reeds(-X,Z,X,Z,0.1,H);
  if(!open){k.mat(PAINT,{color:[0.014,0.011,0.008]});k.box(-X+0.09,0.1,-Z+0.09,X-0.09,H,Z-0.09,{faces:'wens'})}
  else{   // rafters under the thatch, and reed over the gaps at the gables
    k.mat(TIMBER,{color:DARK,seed:r()});line(k,[-X,H+0.02,0],[X,H+0.02,0],0.06);for(let i=0;i<(long?5:4);i++){const x=lerp(-X+0.35,X-0.35,i/(long?4:3));line(k,[x,H,-Z],[x,H,Z],0.045)}}
  k.mat(TIMBER,{color:DARK,seed:r()});for(const [x,z] of [[-X,-Z],[X,-Z],[-X,Z],[X,Z],[-dx-0.05,-Z],[dx+0.05,-Z]])k.cyl(x,-0.4,z,0.095,0.08,H+0.5,7);
  for(const y of [0.55,1.45]){k.mat(TIMBER,{color:tint(WOOD,0.6),seed:r()});for(const s of [-1,1]){line(k,[-X,y,s*(Z+0.07)],[s<0?-dx:X,y,s*(Z+0.07)],0.035);if(s<0)line(k,[dx,y,-Z-0.07],[X,y,-Z-0.07],0.035);if(y<1||s<0)line(k,[s*(X+0.07),y,-Z],[s*(X+0.07),y,Z],0.035)}}
  // a hide half across the door, a shelf with pots, a net on the wall
  k.mat(CLOTH,{color:[[0.32,0.09,0.05],[0.10,0.16,0.22],[0.36,0.25,0.08]][seed%3],seed:r()});k.sheet([0,1,2,3].map(i=>[0,1,2,3].map(j=>[-dx+j*(open?0.085-0.02*Math.sin(i*1.4):0.2),1.86-i*0.55,-Z-0.04-Math.sin(j*2+i)*0.035*(open?1.6:1)])),{wind:(u,v)=>v*0.03,...(open&&{double:true})});
  k.mat(TIMBER,{color:GRAY,seed:r()});for(let i=0;i<Math.round((w+0.4)/0.32);i++)k.box(-X-0.18+i*0.32,0.1,-Z-0.95,-X+0.11+i*0.32,0.17,-Z-0.05);
  k.mat(PAINT,{color:[0.33,0.13,0.06],seed:r()});for(let i=0;i<3;i++)k.lathe([[0.07,0],[0.14,0.12],[0.12,0.26],[0.06,0.31],[0.08,0.35]],9,{x:X-0.55-i*0.34,y:0.17,z:-Z-0.35});
  k.mat(TIMBER,{color:DARK});line(k,[X-0.3,2.42,-Z-0.1],[X-0.3,2.42,-Z-0.5],0.035);line(k,[X-0.3,2.42,-Z-0.45],[X-0.3,2.16,-Z-0.45],0.012);lantern(k,X-0.3,2,-Z-0.45,0.9);
  thatch(k,r,w,d,H,long?2.1:1.65,0);
  return k.build();
}
// an open shed over the day's picking
export function islandShed({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+17);k.mat(TIMBER,{color:DARK,seed:r()});for(const x of [-2,0,2])for(const z of [-1.4,1.4])k.cyl(x,-0.4,z,0.08,0.07,2.5+(z>0?-0.15:0.15),lod?4:7);
  k.mat(TIMBER,{color:tint(WOOD,0.8),seed:r()});k.box(-2.2,0.36,-0.9,2.2,0.44,1.3);for(const x of [-1.9,1.9])k.box(x-0.06,-0.2,-0.8,x+0.06,0.36,1.2);
  thatch(k,r,4.2,2.9,2.12,0.75,lod);
  for(let i=0;i<4;i++){k.push({x:-1.55+i*1.03,y:0.44,z:0.25+(r()-0.5)*0.4,yaw:r()*6,scale:0.82});basket(k,r,FRUIT[(seed+i)%3],lod);k.pop()}
  return k.build();
}
function basket(k,r,fruit,lod,H=0.52){
  k.mat(CLOTH,{color:tint(REED,0.62+r()*0.4),seed:r()});k.lathe([[0.30,0],[0.36,H*0.4],[0.42,H],[0.45,H+0.03],[0.40,H+0.03],[0.36,H*0.7]],lod?7:14);
  if(!lod)for(const y of [0.1,0.24,0.38]){k.mat(TIMBER,{color:tint(REED,0.5),seed:r()});k.tube(Array.from({length:13},(_,i)=>[Math.cos(i*TAU/12)*(0.325+y*0.22),y,Math.sin(i*TAU/12)*(0.325+y*0.22)]),0.02,{seg:4,caps:false})}
  for(let i=0;i<(lod?7:22);i++){const a=i*2.4,q=0.33*Math.sqrt((i%19)/19),s=(lod?0.15:0.085)*(0.9+r()*0.25);k.mat(PAINT,{color:tint(fruit,0.75+r()*0.5),seed:r()});k.sphere(Math.cos(a)*q,H*0.9+(0.33-q)*0.45+(i>18?0.09:0),Math.sin(a)*q,s,s*1.08,s,{seg:lod?4:6,rings:lod?3:4})}
}
// three baskets of ordus fruit, one of each ripeness or all of one
export function islandBaskets({seed=1,lod=0}={}){const k=new Kit(),r=rng(seed+27);for(const [i,[x,z]] of [[-0.42,-0.25],[0.45,-0.2],[0.02,0.46]].entries()){k.push({x,z,yaw:r()*6,scale:0.9+r()*0.2});basket(k,r,FRUIT[seed%4===3?i:seed%3],lod);k.pop()}return k.build()}
// one alone, full of ripe fruit (the small farm's: quest-view.js)
export function ordusBasket({seed=1,lod=0,ripe=2}={}){const k=new Kit(),r=rng(seed+29);basket(k,r,FRUIT[ripe],lod);return k.build()}
// a shallow creel of the morning's catch: jecooth, laid in wet leaves
export function jecoothBasket({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+33);k.mat(CLOTH,{color:tint(REED,0.62),seed:r()});k.lathe([[0.42,0],[0.5,0.14],[0.56,0.3],[0.59,0.33],[0.53,0.32],[0.48,0.16]],lod?8:16);k.mat(LEAVES,{color:MOSS,y:0,seed:r()});k.sphere(0,0.17,0,0.5,0.09,0.5,{seg:lod?6:12,rings:4});
  const parts=lifeParts('jecooth',{seed:seed%2,lod:1}),still=partMatrices(parts,poseParts(parts,0,{state:'still'}));
  for(let i=0;i<(lod?4:8);i++){const a=i*2.5+seed,q=i<5?0.17:0.09;k.push({x:Math.cos(a)*q,y:0.27+(i>4?0.075:0)+r()*0.02,z:Math.sin(a)*q,yaw:a*1.7,scale:1.25});k.push(new Matrix4().makeRotationZ((i%2?1:-1)*(1.3+r()*0.25)));for(const [j,p] of parts.entries())k.add(p.geometry,still[j]);k.pop();k.pop()}
  return k.build();
}
export function islandCrates({seed=1,lod=0}={}){const k=new Kit(),r=rng(seed+37);for(const [x,y,z,s] of [[-0.36,0,-0.1,0.62],[0.38,0,0.06,0.58],[-0.05,0.58,0,0.5]]){k.push({x,y,z,yaw:(r()-0.5)*0.5});const c=tint(WOOD,0.9+r()*0.5);if(lod){k.mat(TIMBER,{color:c,seed:r()});k.box(-s/2,0,-s/2,s/2,s*0.94,s/2)}else{k.mat(PAINT,{color:[0.02,0.014,0.008]});k.box(-s/2+0.03,0.02,-s/2+0.03,s/2-0.03,s*0.9,s/2-0.03);k.mat(TIMBER,{color:c,seed:r()});for(let i=0;i<4;i++){const y0=i*s*0.235;for(const q of [-1,1]){k.box(-s/2,y0,q*s/2-0.02,s/2,y0+s*0.2,q*s/2+0.02);k.box(q*s/2-0.02,y0,-s/2,q*s/2+0.02,y0+s*0.2,s/2)}k.box(-s/2,s*0.9,-s/2+i*s*0.25,s/2,s*0.94,-s/2+(i+0.85)*s*0.25)}}k.pop()}return k.build()}
// long poles with split fish and bundles of leaves hung to dry
export function islandRack({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+47),fish=seed%2;k.mat(TIMBER,{color:DARK,seed:r()});for(const x of [-1.6,1.6])for(const s of [-1,1])line(k,[x,-0.3,s*0.5],[x,1.98,-s*0.12],0.05);for(const y of [1.8,1.2])for(const z of y>1.5?[0]:[-0.22,0.22])line(k,[-1.85,y,z],[1.85,y,z],0.035);
  for(let i=0;i<(lod?7:19);i++){const top=i%2,x=-1.65+i*(lod?0.52:0.18),y=top?1.79:1.19,z=top?0:(i&2?0.22:-0.22),l=(fish?0.3:0.38)+r()*0.12,w=lod?0.13:0.07;k.mat(fish?PAINT:LEAVES,{color:fish?tint([0.42,0.36,0.27],0.7+r()*0.6):tint([0.17,0.17,0.05],0.7+r()*0.6),y:fish?0:0.03,seed:r()});
    for(const s of [1,-1]){k.quad([x-w*s*0.5,y-l*0.45,z+0.015*s],[x+w*s*0.5,y-l*0.45,z+0.015*s],[x+w*s*0.35,y,z],[x-w*s*0.35,y,z]);k.tri([x-w*s*0.5,y-l*0.45,z+0.015*s],[x,y-l,z],[x+w*s*0.5,y-l*0.45,z+0.015*s])}}
  return k.build();
}
// what a family has in it (src/aritor/isle-homes.js insideOf): sleeping mats, a clay hearth with the pot on, a low table laid for supper
export function islandHutInside({seed=1,long=false,baby=false}={}){
  const k=new Kit(),r=rng(seed*3+211+(long?50:0)),B=brush(k,{seed:0.37,x:0,z:0},false),P=insideOf(long),F=0.12,pick=a=>a[r()*a.length|0],T=(n,x,y,z,s=1,yaw=0)=>thing(B,n,r,x,F+y,z,s,yaw),H=2.15;
  const STRAW=[0.46,0.33,0.12],LINEN=[0.58,0.51,0.37],DYES=[[0.27,0.07,0.045],[0.07,0.12,0.19],[0.4,0.25,0.07],[0.12,0.15,0.06],[0.3,0.13,0.055]];
  // a woven mat over the middle of the floor
  B.cloth(tint(STRAW,0.8)).at(P.hearth.x,F,long?0.2:-0.15,long?2.2:1.5,0.012,long?1.8:1.5);for(let i=0;i<7;i++)B.cloth(tint(STRAW,i%2?0.5:1.1)).at(P.hearth.x,F+0.012,(long?0.2:-0.15)+(i-3)*(long?0.26:0.21),long?2.1:1.4,0.004,0.05);
  for(const [i,m] of P.mats.entries()){k.push({x:m.x,y:F,z:m.z,yaw:m.turn?Math.PI:0});const w=m.w/2,d=m.d/2,c=DYES[(seed*2+i)%5];
    B.cloth(tint(STRAW,0.7+r()*0.4)).box(-w,0,-d,w,0.08,d);B.cloth(LINEN).box(-w+0.05,0.08,-d+0.04,w-0.05,0.18,d-0.05);
    // the blanket, thrown back from the pillows by day
    const n=8,at=(u,v)=>[(u*2-1)*(w+0.02),0.2+Math.sin(u*9+v*5+i)*0.012+(v>0.85?0.03:0)-(u<0.01||u>0.99?0.12:0),-d+0.02+v*(d*1.1)];B.cloth(c);for(let a=0;a<n;a++)for(let b=0;b<n;b++)k.quad(at(a/n,(b+1)/n),at((a+1)/n,(b+1)/n),at((a+1)/n,b/n),at(a/n,b/n));
    B.cloth(tint(c,1.8));for(const v of [0.3,0.62])for(let a=0;a<n;a++){const p=at(a/n,v),q=at((a+1)/n,v),o=[0,0.006,0],e=0.035;k.quad([p[0],p[1]+o[1],p[2]+e],[q[0],q[1]+o[1],q[2]+e],[q[0],q[1]+o[1],q[2]-e],[p[0],p[1]+o[1],p[2]-e])}
    for(const x of m.for==='old'?[0]:[-w*0.5,w*0.5])thing(B,'pillow',r,x,0.17,d-0.26,m.for==='kids'?0.75:0.95);if(m.for==='kids')thing(B,seed%2?'doll':'toyhorse',r,w*0.4,0.21,-0.15,0.8,0.7);k.pop()}
  // the hearth: a shelf of clay with the fire in its mouth
  {k.push({x:P.hearth.x,y:F,z:P.hearth.z});const C=[0.33,0.19,0.1];B.m(PAINT,C).box(-0.48,0,-0.36,0.48,0.12,0.34);k.lathe([[0.4,0.1],[0.43,0.3],[0.36,0.5],[0.24,0.62],[0.2,0.64]],12,{z:0.02});B.m(PAINT,[0.03,0.02,0.015]).box(-0.2,0.13,-0.425,0.2,0.4,-0.38);B.glow([1,0.36,0.06]).ball(0,0.16,-0.4,0.15,0.09,0.06,8,5);for(let i=0;i<4;i++)B.glow([1,0.62,0.14]).turned(-0.12+i*0.08,0.18,-0.42,[[0.03,0],[0.022,0.07],[0.003,0.13+0.04*(i&1)]],5);
    thing(B,'cookpot',r,0,0.6,0.02,1.15);thing(B,'ladle',r,0.4,0.12,-0.15,0.9);thing(B,'firewood',r,-0.75,0,0.1,0.75);k.pop();
    for(const [n,x] of [['herbs',-0.55],['onions',0.5],['herbs',0.8]])thing(B,n,r,P.hearth.x+x,H-0.02,P.hearth.z-0.3,0.9)}
  // the table, no higher than a knee, and who sits on what
  {const {x,z,w,d}=P.table;B.wood([0.2,0.115,0.05]);for(const a of [-1,1])for(const b of [-1,1])B.at(x+a*(w/2-0.07),F,z+b*(d/2-0.07),0.07,0.34,0.07);B.wood([0.3,0.185,0.085]).at(x,F+0.34,z,w,0.05,d);
    for(const [a,b,,act] of P.seats){if(act==='sit'){k.mat(TIMBER,{color:tint(BARK,1.4),seed:r()});k.cyl(a,F,b,0.2,0.18,0.42,10);B.cloth(tint(REED,0.8)).cyl(a,F+0.42,b,0.18,0.17,0.03,10)}
      const u=clamp(a,x-w/2+0.13,x+w/2-0.13),v=clamp(b,z-d/2+0.13,z+d/2-0.13);if(Math.hypot(a-u,b-v)<0.9)thing(B,'bowl',r,u,F+0.39,v,0.95)}
    T('loaf',x-0.04,0.39,z,0.9);T('jug',x+w*0.2,0.39,z+0.06,0.9)}
  if(baby){k.push({x:P.cradle.x,y:F,z:P.cradle.z,yaw:0.25});B.wood([0.32,0.2,0.09]).box(-0.4,0.16,-0.22,0.4,0.22,0.22);for(const q of [-0.22,0.18])B.box(-0.4,0.22,q,0.4,0.42,q+0.04);for(const q of [-0.4,0.36])B.box(q,0.22,-0.22,q+0.04,0.5,0.22);B.cloth(LINEN).ball(0,0.27,0,0.34,0.09,0.17,9,6);B.m(MAT.SKIN,[0.5,0.3,0.19]).ball(0.2,0.36,0,0.075,0.07,0.075,9,7);B.cloth(DYES[(seed+2)%5]).ball(-0.08,0.29,0,0.25,0.12,0.18,10,6);
    B.wood([0.2,0.115,0.05]);for(const i of [-0.3,0.3])B.rod([[i,0.17,-0.27],[i,0.03,0],[i,0.17,0.27]],0.03,5);k.pop()}
  // along the walls: a shelf, a net and floats, a chest, water, oars and a broom
  T('shelf',P.shelf.x,1.3,P.shelf.z-(P.shelf.turn?-0.05:0.05),0.95,P.shelf.turn?Math.PI:0);
  T(seed%2?'net':'pegs',P.net.x,1.35,P.net.z+0.06,0.85,Math.PI);
  {k.push({x:P.chest.x,y:F,z:P.chest.z});B.wood([0.24,0.14,0.06]).box(-0.32,0,-0.2,0.32,0.36,0.2);B.wood([0.3,0.18,0.08]).box(-0.34,0.36,-0.22,0.34,0.42,0.22);B.iron().box(-0.04,0.27,-0.215,0.04,0.37,-0.2);thing(B,pick(['basket','blanket','yarn']),r,0,0.42,0,0.8);k.pop()}
  T('waterjar',P.jars.x,0,P.jars.z,0.8);T('jug',P.jars.x-0.3,0,P.jars.z+0.05,1.1);
  k.push({x:P.tools.x,y:F,z:P.tools.z});B.wood([0.33,0.22,0.11]);for(let i=0;i<2;i++){const x=i*0.14-0.07;B.rod([[x,0,0.16],[x+0.05,1.75,-0.05]],0.022,6);B.at(x+0.05,1.55,-0.05,0.13,0.42,0.02)}k.pop();T('broom',P.tools.x+0.2,0,P.tools.z+0.05,0.9);
  k.mat(TIMBER,{color:DARK});line(k,[P.table.x,H+0.02,P.table.z],[P.table.x,H-0.08,P.table.z],0.01);lantern(k,P.table.x,H-0.2,P.table.z,0.55);return k.build();
}
// a blanket over somebody asleep on a mat, feet to -z
export function islandBlanket({seed=1}={}){
  const k=new Kit(),c=[[0.27,0.07,0.045],[0.07,0.12,0.19],[0.4,0.25,0.07],[0.12,0.15,0.06]][seed%4],n=8,m=9,at=(i,j)=>{const u=i/n*2-1,v=j/m;return [u*0.47,0.19+(1-u*u*u*u)*0.48*Math.min(1,0.1+v*8)+Math.sin(u*5+v*9+seed)*0.014,-1.13+1.49*v]};
  k.mat(CLOTH,{color:c,seed:0.37});for(let i=0;i<n;i++)for(let j=0;j<m;j++)k.quad(at(i,j+1),at(i+1,j+1),at(i+1,j),at(i,j));
  k.mat(CLOTH,{color:tint(c,1.7),seed:0.37});for(let i=0;i<n;i++){const a=at(i,m),b=at(i+1,m);k.quad([a[0],a[1]+0.014,a[2]],[b[0],b[1]+0.014,b[2]],[b[0],b[1]+0.016,b[2]-0.12],[a[0],a[1]+0.016,a[2]-0.12])}
  return k.build();
}
// half a log before a door, flat side up (y 0)
export function islandDoorlog({seed=1}={}){const k=new Kit(),r=rng(seed+61);k.mat(TIMBER,{color:tint(BARK,1.4),seed:r()});k.push(new Matrix4().makeRotationZ(Math.PI/2).setPosition(0.75,-0.17,0));k.cyl(0,0,0,0.26,0.24,1.5,12);k.pop();k.mat(TIMBER,{color:tint(WOOD,1.15),seed:r(),y:1});k.box(-0.74,-0.05,-0.23,0.74,0,0.23);return k.build()}
// the yard's hens (island-fauna.js), standing or with the beak at the ground: neck and tail turn about the hips
export function yardFowl({cock=false,peck=false}={}){
  const g=fowl(cock?0:1),k=new Kit(),p=g.attributes.position,q=g.attributes.normal,a=g.attributes.aux;
  if(peck){const lean=(v,y0,z0,w)=>{const c=Math.cos(w),s=Math.sin(w),y=v[1]-y0,z=v[2]-z0;return [v[0],y0+y*c+z*s,z0-y*s+z*c]};
    for(let i=0;i<p.count;i++){let v=[p.getX(i),p.getY(i),p.getZ(i)],n=[q.getX(i),q.getY(i),q.getZ(i)];if(v[1]<0.17||a.getX(i))continue;const f=clamp((-v[2]-0.07)/0.05,0,1)*(v[1]>0.26?1:0)*1.35+0.42;v=lean(v,0.26,-0.02,0.42);if(f>0.43)v=lean(v,0.24,-0.13,f-0.42);n=lean(n,0,0,f);p.setXYZ(i,...v);q.setXYZ(i,...n)}}
  g.deleteAttribute('uv');k.mat(PAINT,{color:[1,1,1],seed:0.4,ao:0.9});k.add(g,{});g.dispose();return k.build();
}
export function islandStool({seed=1}={}){const k=new Kit();k.mat(TIMBER,{color:tint(BARK,1.3),seed:(seed*0.37)%1});k.cyl(0,-0.2,0,0.24,0.21,0.66,10);k.mat(CLOTH,{color:tint(REED,0.8)});k.cyl(0,0.45,0,0.2,0.18,0.03,10);return k.build()}
// embers in a bowl of lake stones, on a hearth of wet clay
export function islandFire({seed=1}={}){const k=new Kit(),r=rng(seed+3);k.mat(PAINT,{color:[0.12,0.08,0.05]});k.cyl(0,-0.1,0,0.95,0.8,0.2,14);for(let i=0;i<9;i++){const a=i*TAU/9;k.mat(ROCK,{color:[0.2,0.18,0.16],seed:r()});k.sphere(Math.cos(a)*0.55,0.17,Math.sin(a)*0.55,0.19,0.15,0.17,{seg:7,rings:5})}
  k.mat(TIMBER,{color:[0.03,0.02,0.015],seed:r()});for(let i=0;i<5;i++){const a=i*TAU/5+0.3;k.tube([[Math.cos(a)*0.5,0.14,Math.sin(a)*0.5],[0,0.42,0]],0.055,{seg:5})}k.mat(FADDRAS,{color:[1,0.30,0.05]});k.sphere(0,0.17,0,0.27,0.13,0.27,{seg:8,rings:5});
  k.mat(TIMBER,{color:DARK});for(const s of [-1,1])line(k,[s*0.75,0,0],[s*0.68,1.12,0],0.03);line(k,[-0.8,1.1,0],[0.8,1.1,0],0.025);line(k,[0,1.1,0],[0,0.86,0],0.012);k.mat(PAINT,{color:[0.03,0.028,0.026]});k.lathe([[0.05,0],[0.19,0.07],[0.22,0.2],[0.2,0.3]],10,{y:0.56});return k.build()}
/* ---------- what a household keeps about it ---------- */
// a kitchen garden, 3.7 x 3.1 m: a low fence of woven withies, rows of greens, beans on their poles, a gourd or two
export function islandGarden({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+101),W=1.8,D=1.5;
  for(const [x0,z0,x1,z1] of [[-W,-D,-0.45,-D],[0.45,-D,W,-D],[W,-D,W,D],[W,D,-W,D],[-W,D,-W,-D]]){const l=Math.hypot(x1-x0,z1-z0),n=Math.round(l/0.45);for(let i=0;i<=n;i++){k.mat(TIMBER,{color:tint(WOOD,0.5+r()*0.4),seed:r()});k.cyl(lerp(x0,x1,i/n),-0.2,lerp(z0,z1,i/n),0.026,0.02,0.68+r()*0.12,5)}
    if(!lod)for(let j=0;j<5;j++){k.mat(TIMBER,{color:tint(WOOD,0.7+r()*0.7),seed:r()});k.tube(Array.from({length:n*2+1},(_,i)=>{const t=i/(n*2),o=Math.sin(i*Math.PI/2+(j&1)*Math.PI)*0.035;return [lerp(x0,x1,t)+(z1-z0)/l*o,0.07+j*0.085,lerp(z0,z1,t)-(x1-x0)/l*o]}),0.017,{seg:4,caps:false})}}
  const G=[[0.075,0.2,0.03],[0.11,0.25,0.05],[0.05,0.14,0.045]];
  for(let i=0;i<4;i++){const x=-1.32+i*0.88,c=G[(i+seed)%3];
    if((i+seed)%4===1){// beans
      for(const z of [-0.95,0,0.95]){k.mat(TIMBER,{color:tint(REED,0.7),seed:r()});for(const s of [-1,1])line(k,[x+s*0.24,0,z],[x-s*0.05,1.65,z+0.04],0.016);strew(k,r,[x,0.85,z],0.24,0.72,lod?14:64,0.13,[c,tint(c,1.5),tint(c,0.7)],LEAVES,{wind:0.05});if(!lod)for(let j=0;j<5;j++){k.mat(PAINT,{color:[0.5,0.05,0.16],seed:r()});k.sphere(x+(r()-0.5)*0.4,0.5+r()*0.8,z+(r()-0.5)*0.4,0.028,0.028,0.028,{seg:5,rings:3})}}}
    else for(let j=0;j<6;j++){const z=-1.2+j*0.48,R=0.15+r()*0.07,n=lod?4:11;for(let q=0;q<n;q++){const a=q*2.4+j,w=R*(0.5+r()*0.25),l=R*(1+(q/n)*0.6),y=0.06+(1-q/n)*0.17,X=Math.cos(a),Z=Math.sin(a);k.mat(LEAVES,{color:tint(c,0.7+r()*0.8),y:0.02,seed:r()});
        k.sheet([[[x+X*0.03-Z*w*0.3,0.03,z+Z*0.03+X*w*0.3],[x+X*0.03+Z*w*0.3,0.03,z+Z*0.03-X*w*0.3]],[[x+X*l*0.6-Z*w,y+0.05,z+Z*l*0.6+X*w],[x+X*l*0.6+Z*w,y+0.05,z+Z*l*0.6-X*w]],[[x+X*l*1.1-Z*w*0.4,y-0.015,z+Z*l*1.1+X*w*0.4],[x+X*l*1.1+Z*w*0.4,y-0.015,z+Z*l*1.1-X*w*0.4]]])}
      if((i+seed)%4===2&&j%2){k.mat(PAINT,{color:[0.85,0.36,0.04],seed:r()});k.sphere(x+0.2,0.11,z+0.12,0.15,0.115,0.15,{seg:lod?6:12,rings:lod?4:7,noise:(X,Y,Z)=>1+0.05*Math.cos(Math.atan2(Z,X)*8)})}}}
  return k.build();
}
// a day's washing between two forked poles, 5 m along x
export function islandWash({seed=1}={}){const k=new Kit(),r=rng(seed+103);for(const x of [-2.5,2.5]){k.mat(TIMBER,{color:tint(WOOD,0.6),seed:r()});k.tube([[x,-0.4,0],[x*1.01,1.1,0.03],[x*1.02,2.02,0]],t=>0.05-t*0.015,{seg:6});line(k,[x*1.015,1.75,0.01],[x*1.05,2.12,0.1],0.022)}
  const g=laundry({seed:seed+3,x1:5,y0:1.96,y1:2.0});k.add(g,new Matrix4().makeTranslation(-2.5,0,0));g.dispose();return k.build()}
// a net hung over a rail to be looked through for holes, floats along its top
export function islandNets({seed=1}={}){const k=new Kit(),r=rng(seed+107),W=2.1,at=(u,v)=>[(u*2-1)*W,1.82-Math.abs(Math.sin(u*Math.PI*2))*0.1-v*(1.45+0.2*Math.sin(u*5+seed)),-0.1-v*0.42-Math.sin(u*9+v*3)*0.05];
  k.mat(TIMBER,{color:tint(WOOD,0.6),seed:r()});for(const x of [-W,0,W]){line(k,[x,-0.4,0],[x,2,0],0.045);line(k,[x,-0.3,0.7],[x,1.7,0],0.03)}line(k,[-W-0.2,1.86,-0.04],[W+0.2,1.86,-0.04],0.03);
  const N=34,M=13,S=(a,b)=>{const p=at(...a),q=at(...b);k.tube([p,q],0.0065,{seg:3,caps:false})};k.mat(TIMBER,{color:seed%2?[0.10,0.17,0.16]:[0.30,0.24,0.13]});for(let i=0;i<=N;i++)for(let j=0;j<M;j++)for(const s of [-1,1]){if((i+j)&1)continue;const u=i/N,v=j/M,q=u+s/N;if(q<0||q>1)continue;S([u,v],[q,(j+1)/M])}for(let i=0;i<=N;i++)for(let j=0;j<M;j++)for(const s of [-1,1]){if(!((i+j)&1)||j%2===0&&r()<0.04)continue;const u=i/N,q=u+s/N;if(q<0||q>1)continue;S([u,j/M],[q,(j+1)/M])}
  for(let i=0;i<9;i++){const p=at((i+0.5)/9,0);k.mat(TIMBER,{color:[0.38,0.24,0.11],seed:r()});k.sphere(p[0],p[1]+0.02,p[2]-0.04,0.075,0.05,0.05,{seg:7,rings:5})}for(let i=0;i<9;i++){const p=at((i+0.5)/9,1);k.mat(ROCK,{color:[0.2,0.19,0.18],seed:r()});k.sphere(...p,0.04,0.03,0.04,{seg:5,rings:4})}
  return k.build()}
// a skiff keel up on two trestles, its planks being tarred
export function islandSkiff({seed=1,lod=0}={}){const k=new Kit(),r=rng(seed+109),S=shape(5.6,1.5,0.42,0.2,{rise:0.5});k.push(new Matrix4().makeRotationZ(Math.PI).setPosition(0,1.12,0));hull(k,S,{lod,trim:[[0.42,0.05,0.03],[0.06,0.16,0.30]][seed%2],seed:r(),deck:0.18});k.pop();
  k.mat(TIMBER,{color:tint(WOOD,0.6),seed:r()});for(const z of [-1.4,1.4]){k.box(-0.95,0.56,z-0.06,0.95,0.66,z+0.06);for(const x of [-0.75,0.75])for(const s of [-1,1])line(k,[x+x*0.2,-0.1,z+s*0.3],[x,0.6,z],0.035)}
  if(!lod){k.push({x:1.25,z:-0.7});k.mat(TIMBER,{color:DARK,seed:r()});k.lathe([[0.13,0],[0.16,0.25],[0.13,0.25],[0.11,0.06]],10);k.mat(PAINT,{color:[0.01,0.009,0.008]});k.cyl(0,0.16,0,0.13,0.13,0.02,10);k.mat(TIMBER,{color:WOOD});line(k,[0,0.1,0],[0.12,0.62,0.06],0.014);k.pop()}return k.build()}
// split logs against a wall, 2.2 m along x
export function islandWood({seed=1}={}){const k=new Kit(),r=rng(seed+113);k.mat(TIMBER,{color:DARK,seed:r()});for(const x of [-1.05,1.05])k.cyl(x,-0.3,0,0.045,0.04,1.25,6);
  for(let j=0;j<6;j++)for(let i=0;i<13-(j&1);i++){if(j>3&&r()<0.2+0.25*(j-4))continue;const x=-0.95+(i+(j&1)*0.5)*0.158,y=0.08+j*0.142,q=0.07+r()*0.014,l=0.3+r()*0.07;k.push(new Matrix4().makeRotationX(Math.PI/2).setPosition(x,y,-l));k.mat(TIMBER,{color:tint(BARK,0.7+r()*0.7),seed:r()});k.cyl(0,0,0,q,q,l*2,7,{caps:false});k.mat(TIMBER,{color:tint([0.46,0.31,0.15],0.7+r()*0.5),seed:r()});for(const y of [0,l*2]){k.push({y});k.cyl(0,-0.004,0,q,q,0.008,7);k.pop()}k.pop()}
  return k.build()}
// water jars in the shade of a lid
export function islandJars({seed=1}={}){const k=new Kit(),r=rng(seed+127);for(const [x,z,s] of [[-0.48,0,1.15],[0.06,-0.08,0.95],[0.5,0.06,0.7],[0.24,0.34,0.45]]){k.push({x,z,scale:s*(0.92+r()*0.16),yaw:r()*6});k.mat(PAINT,{color:tint([[0.36,0.14,0.065],[0.40,0.24,0.12],[0.22,0.10,0.06]][r()*3|0],0.8+r()*0.4),seed:r()});k.lathe([[0.001,0],[0.15,0],[0.27,0.2],[0.3,0.42],[0.22,0.62],[0.13,0.7],[0.14,0.78],[0.18,0.81],[0.12,0.8],[0.1,0.7]],18);k.mat(TIMBER,{color:tint(WOOD,0.9),seed:r()});if(s>0.6)k.cyl(0,0.805,0,0.17,0.17,0.03,12);for(const a of [0,Math.PI]){k.mat(PAINT,{color:[0.3,0.12,0.06],seed:0.3});const c=Math.cos(a);k.tube([[c*0.14,0.7,0],[c*0.3,0.68,0],[c*0.27,0.5,0]],0.025,{seg:5})}k.pop()}return k.build()}
// a bread oven of lake clay on a footing of stones
export function islandOven({seed=1}={}){const k=new Kit(),r=rng(seed+131);for(let j=0;j<2;j++)for(let i=0;i<15;i++){const a=(i+j*0.5)*TAU/15;k.mat(ROCK,{color:tint([0.21,0.19,0.17],0.7+r()*0.6),seed:r()});k.sphere(Math.cos(a)*0.84,0.12+j*0.24,Math.sin(a)*0.84,0.2,0.15,0.17,{seg:7,rings:5})}k.mat(PAINT,{color:[0.23,0.15,0.09]});k.cyl(0,-0.1,0,0.85,0.8,0.62,16);
  k.mat(PAINT,{color:[0.34,0.22,0.13],seed:r()});k.sphere(0,0.52,0.05,0.78,0.74,0.76,{seg:20,rings:12,noise:(x,y,z)=>1+0.05*(valueNoise2(x*5+9,z*5+y*6,5)-0.5)*2});k.cyl(0.05,1.14,0.35,0.13,0.1,0.42,10);
  k.mat(PAINT,{color:[0.012,0.008,0.006]});k.push(new Matrix4().makeRotationX(Math.PI/2).setPosition(0,0.72,-0.79));k.cyl(0,0,0,0.27,0.27,0.2,14);k.pop();k.mat(FADDRAS,{color:[1,0.3,0.05]});k.sphere(0,0.6,-0.72,0.2,0.05,0.09,{seg:8,rings:4});k.mat(ROCK,{color:[0.25,0.23,0.2],seed:r()});for(let i=0;i<=6;i++){const a=i/6*Math.PI;k.sphere(Math.cos(a)*0.31,0.72+Math.sin(a)*0.31,-0.74,0.09,0.09,0.09,{seg:6,rings:4})}
  k.mat(TIMBER,{color:tint(WOOD,0.9),seed:r()});line(k,[0.95,0,-0.6],[0.62,1.7,-0.35],0.022);k.box(0.5,1.62,-0.36,0.76,1.98,-0.33);k.mat(CLOTH,{color:[0.5,0.32,0.14]});for(let i=0;i<3;i++)k.sphere(-0.55+i*0.02,0.5+i*0.09,-0.82,0.15,0.055,0.12,{seg:9,rings:5});return k.build()}
export function islandBench({seed=1}={}){const k=new Kit(),r=rng(seed+137);k.mat(TIMBER,{color:tint(BARK,1.5),seed:r()});k.push(new Matrix4().makeRotationZ(Math.PI/2).setPosition(0.95,0.34,0));k.cyl(0,0,0,0.17,0.15,1.9,10);k.pop();k.mat(TIMBER,{color:tint(WOOD,1.1),seed:r(),y:1});k.box(-0.93,0.41,-0.17,0.93,0.47,0.17);k.mat(TIMBER,{color:DARK,seed:r()});for(const x of [-0.6,0.6])for(const s of [-1,1])line(k,[x,0.32,0],[x+s*0.02,-0.2,s*0.24],0.045);return k.build()}
// a root of the first mat, thick as a man, up out of the ground and down again (5 m along x)
export function islandRoot({seed=1}={}){const k=new Kit(),r=rng(seed+139),H=1.5+r()*0.8;for(let i=0;i<4;i++){const o=i*TAU/4,w=i?0.15+r()*0.06:0.27;k.mat(TIMBER,{color:tint(BARK,0.7+r()*0.6),seed:r()});k.tube(Array.from({length:20},(_,j)=>{const t=j/19,a=o+t*5+seed,q=i?0.27:0;return [(t*2-1)*(2.6+i*0.2),-0.7+(H+0.7)*Math.pow(Math.sin(t*Math.PI),0.62)+Math.cos(a)*q,Math.sin(t*6+seed)*0.45+Math.sin(a)*q]}),t=>w*(1.35-Math.sin(t*Math.PI)*0.55),{seg:9})}
  for(let i=0;i<7;i++){const t=0.18+i*0.1;strew(k,r,[(t*2-1)*2.6,-0.6+(H+0.7)*Math.pow(Math.sin(t*Math.PI),0.62)+0.18,Math.sin(t*6+seed)*0.45],0.4,0.2,26,0.12,[MOSS,tint(MOSS,1.6),[0.05,0.11,0.02]],LEAVES,{wind:0.02})}
  for(let i=0;i<5;i++){const t=0.28+r()*0.44,x=(t*2-1)*2.6,y=-0.7+(H+0.7)*Math.pow(Math.sin(t*Math.PI),0.62);k.mat(TIMBER,{color:ROPE,seed:r()});k.tube([[x,y,0.1],[x+0.06,y*0.6,0.2],[x,y*(0.1+r()*0.4),0.16]],0.016,{seg:4,caps:false})}return k.build()}
// a lantern hung from a bent pole
export function islandLamp({seed=1}={}){const k=new Kit(),r=rng(seed+149);k.mat(TIMBER,{color:tint(BARK,1.1),seed:r()});k.tube([[0,-0.4,0],[0.05*(seed%2?1:-1),1.1,0.03],[-0.02,2.1,0],[0.14,2.5,0],[0.42,2.52,0]],t=>0.062-t*0.032,{seg:7});k.mat(TIMBER,{color:DARK});line(k,[0.4,2.52,0],[0.4,2.3,0],0.008);lantern(k,0.4,2.12,0,1);return k.build()}
// a plank of the island ways, laid across (1.9 m along x)
export function islandPlank({seed=1}={}){const k=new Kit(),r=rng(seed+61);k.mat(TIMBER,{color:tint(GRAY,0.75+r()*0.5),seed:r(),y:1});k.push({yaw:(r()-0.5)*0.05});k.box(-0.95,-0.06,-0.17,0.95,0,0.17);k.pop();return k.build()}

/* ---------- landings: y 0 is the lake, +z is out over the water ---------- */
const planks=(k,r,x0,x1,z0,z1,y,{lod=0,w=0.3,color=GRAY}={})=>{if(lod){k.mat(TIMBER,{color,seed:r(),y:1});k.box(x0,y-0.12,z0,x1,y,z1);return}for(let z=z0;z<z1-0.02;z+=w){k.mat(TIMBER,{color:tint(color,0.72+r()*0.55),seed:r(),y:1});k.box(x0-r()*0.06,y-0.07-r()*0.008,z,x1+r()*0.06,y-r()*0.008,Math.min(z1,z+w-0.022))}};
export function islandJetty({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+71);planks(k,r,-1.3,1.3,-6,6,DECK,{lod});k.mat(TIMBER,{color:DARK,seed:r()});for(const z of [-2.5,1.6,5.7])for(const s of [-1,1]){k.cyl(s*1.38,-1.6,z,0.14,0.11,z>5?3.4:2.5,lod?5:8);if(z>5&&!lod){k.mat(TIMBER,{color:ROPE});for(let i=0;i<4;i++)k.tube(Array.from({length:9},(_,j)=>[s*1.38+Math.cos(j*TAU/8)*0.15,1.1+i*0.07,z+Math.sin(j*TAU/8)*0.15]),0.028,{seg:4,caps:false});k.mat(TIMBER,{color:DARK})}}
  for(const s of [-1,1])k.box(s*0.9-0.08,DECK-0.24,-6,s*0.9+0.08,DECK-0.08,6);return k.build();
}
// the ferries' stage: the way out from the shore (left off at the harbor, whose ramp rides the tide) and a broad float with two tall lanterns
export function ferryStage({seed=1,lod=0,way=true}={}){
  const k=new Kit(),r=rng(seed+81),W=STAGE.w/2,z0=STAGE.out-STAGE.d/2,z1=STAGE.out+STAGE.d/2;
  if(way){planks(k,r,-1.7,1.7,-5.55,z0,DECK,{lod});k.mat(TIMBER,{color:DARK,seed:r()});for(const z of [-1.2,3.4])for(const s of [-1,1]){k.cyl(s*1.78,-1.6,z,0.13,0.1,3.4,lod?5:8)}for(const s of [-1,1]){k.box(s*1.2-0.09,DECK-0.27,-5.5,s*1.2+0.09,DECK-0.08,z0);k.mat(TIMBER,{color:ROPE});k.tube([[s*1.78,1.72,-1.2],[s*1.78,1.5,1.1],[s*1.78,1.72,3.4]],0.03,{seg:lod?3:5});k.mat(TIMBER,{color:DARK})}}
  if(lod)planks(k,r,-W,W,z0,z1,DECK,{lod});else{k.push({yaw:Math.PI/2});for(let i=0;i<2;i++)planks(k,r,-(z0+(i+1)*2.5)+0.01,-(z0+i*2.5)-0.01,-W,W,DECK,{w:0.27});k.pop()}
  // it lies on bundles of root, lashed, and is held by piles
  k.mat(TIMBER,{color:tint(BARK,0.7),seed:r()});for(const z of [z0+0.5,z0+1.8,z1-1.7,z1-0.5])k.tube([[-W+0.1,0.2,z],[-W/3,0.28,z+0.06],[W/3,0.22,z-0.05],[W-0.1,0.26,z]],0.36,{seg:lod?5:9});
  k.mat(TIMBER,{color:DARK,seed:r()});k.box(-W-0.05,DECK-0.3,z1-0.02,W+0.05,DECK+0.02,z1+0.12);for(const s of [-1,1])k.box(s*W-0.06,DECK-0.3,z0,s*W+0.08,DECK+0.02,z1);
  for(const s of [-1,1]){const x=s*(W-0.35),z=z0+0.4;k.cyl(x,-1.8,z,0.16,0.10,5.3,lod?5:9);line(k,[x,3.38,z],[x-s*0.75,3.38,z],0.045);line(k,[x,3.0,z],[x-s*0.4,3.36,z],0.03);if(!lod)lantern(k,x-s*0.68,3.14,z,1.25);else{k.mat(FADDRAS,{color:[1,0.16,0.07]});k.box(x-s*0.68-0.12,3,z-0.12,x-s*0.68+0.12,3.3,z+0.12);k.mat(TIMBER,{color:DARK})}
    // rubbing posts and mooring ropes
    k.mat(TIMBER,{color:DARK,seed:r()});k.cyl(s*4.6,-1.5,z1+0.2,0.17,0.15,3.1,lod?5:9);if(!lod){k.mat(TIMBER,{color:ROPE});for(let i=0;i<6;i++)k.tube(Array.from({length:11},(_,j)=>[s*4.6+Math.cos(j*TAU/10)*0.19,0.75+i*0.085,z1+0.2+Math.sin(j*TAU/10)*0.19]),0.036,{seg:4,caps:false})}}
  return k.build();
}
// the harbor's ramp: 1 m long along +z at y 0, to be stretched and tipped to the tide
export function ferryRamp({seed=1}={}){const k=new Kit(),r=rng(seed+91);planks(k,r,-1.7,1.7,0,1,0,{w:0.07});k.mat(TIMBER,{color:DARK});for(const s of [-1,1]){k.box(s*1.72-0.06,-0.2,0,s*1.72+0.06,0.1,1)}return k.build()}

/* ---------- the ferry ---------- */
const GREEN=[0.035,0.13,0.095],CREAM=[0.66,0.57,0.38],RED=[0.42,0.05,0.03];
export const FERRY_BOW=8.3;
export function lakeFerry({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed+5),D=FERRY.deck,S=shape(FERRY.l+0.8,FERRY.w,1.0,0.62,{bow:0.36,stern:0.8,rise:0}),far=lod>1;
  hull(k,S,{lod,trim:GREEN,seed:0.3,deck:1.0-D,color:tint(WOOD,0.85)});
  if(!lod)for(let i=0;i<20;i++){const x=-2.5+i*0.265;k.mat(TIMBER,{color:tint([0.31,0.225,0.13],0.75+r()*0.5),seed:r()});k.box(x,D-0.02,Math.max(-7,-6.9+Math.max(0,Math.abs(x+0.12)-1.05)*2.1),x+0.25,D+0.004,7.5)}
  // stem and stern rise in carved scrolls
  k.mat(TIMBER,{color:DARK,seed:r()});const scroll=(z,s)=>k.tube(Array.from({length:lod?6:13},(_,i)=>{const t=i/(lod?5:12),a=t*5.2;return [0,1.0+t*1.5+Math.sin(a)*0.34*t,z+s*(0.35*t+0.36*t*(1-Math.cos(a)))]}),t=>0.2*(1-t*0.62),{seg:lod?4:8});scroll(-8.35,-1);scroll(8.3,1);
  if(!lod){k.mat(GADINIUM,{color:[0.86,0.68,0.33]});for(const z of [-8.75,8.72])k.sphere(0,2.05,z,0.1,0.1,0.1,{seg:8,rings:6})}
  // rails, open amidships on both sides
  const half=z=>S.half((z+(FERRY.l+0.8)/2)/(FERRY.l+0.8))*0.96;
  for(const s of [-1,1]){for(const [a,b] of [[-7.1,-FERRY.gate],[FERRY.gate,7.7]]){const n=lod?2:Math.round((b-a)/0.62),P=Array.from({length:n+1},(_,i)=>{const z=lerp(a,b,i/n);return [s*half(z),z]});
      k.mat(TIMBER,{color:DARK,seed:r()});k.tube(P.map(([x,z])=>[x,D+0.98,z]),0.055,{seg:lod?4:6});if(!lod)k.tube(P.map(([x,z])=>[x,D+0.5,z]),0.03,{seg:4});
      if(!far)P.forEach(([x,z],i)=>{const end=i===0||i===n;k.mat(TIMBER,{color:i%2&&!end?tint(WOOD,1.2):DARK,seed:r()});k.cyl(x,D-0.1,z,end?0.085:0.04,end?0.075:0.035,end?1.22:1.08,lod?4:6)});
      if(!lod){k.mat(PAINT,{color:GREEN,seed:r()});for(let i=0;i<n;i+=2){const [x,z]=P[i],[x2,z2]=P[i+1];k.quad(...(s>0?[[x,D+0.05,z2],[x,D+0.05,z],[x2,D+0.46,z],[x2,D+0.46,z2]]:[[x,D+0.05,z],[x,D+0.05,z2],[x2,D+0.46,z2],[x2,D+0.46,z]]));}}}}
  // the awning: striped, its hem cut in tongues, on four posts and a ridge
  const az=[-4.35,5.1],ax=FERRY.w/2-0.4,top=D+2.62,n=far?2:lod?7:19,m=lod?4:10,arch=u=>top+0.42*Math.cos(u*Math.PI/2);
  k.mat(TIMBER,{color:DARK,seed:r()});for(const s of [-1,1])for(const z of az)k.cyl(s*ax,D,z,0.085,0.07,2.62,lod?5:8);
  if(!lod){for(const z of az)k.tube(Array.from({length:9},(_,i)=>{const u=i/4-1;return [u*ax,arch(u)-0.03,z]}),0.05,{seg:5});for(const s of [-1,1])line(k,[s*ax,top-0.02,az[0]],[s*ax,top-0.02,az[1]],0.045)}
  for(let i=0;i<n;i++){const z0=lerp(az[0]-0.45,az[1]+0.45,i/n),z1=lerp(az[0]-0.45,az[1]+0.45,(i+1)/n);k.mat(CLOTH,{color:far?tint(CREAM,0.8):i%2?tint(CREAM,0.95):i%4?GREEN:RED,seed:0.4});
    k.sheet([z0,z1].map(z=>Array.from({length:m+1},(_,j)=>{const u=j/m*2-1;return [u*(ax+0.25),arch(u*0.96)+(lod?0:Math.sin(z*2.1+u*3)*0.02),z]})),{wind:0.015});
    if(!lod)for(const s of [-1,1]){const x=s*(ax+0.25),y=arch(0.96)+0.01,zc=(z0+z1)/2;for(const q of [1,-1]){k.quad([x,y-0.2,zc-(z1-z0)/2*q],[x,y-0.2,zc+(z1-z0)/2*q],[x,y,zc+(z1-z0)/2*q],[x,y,zc-(z1-z0)/2*q]);k.tri([x,y-0.2,zc-(z1-z0)/2*q],[x,y-0.36,zc],[x,y-0.2,zc+(z1-z0)/2*q])}}}
  if(!far){for(const s of [-1,1])for(const [a,b] of [[-4.1,-2.1],[1.8,4.8]]){k.mat(TIMBER,{color:tint(WOOD,1.25),seed:r()});const x=s*(FERRY.w/2-0.3-0.34);k.box(x-0.21,D+0.42,a,x+0.21,D+0.47,b);k.mat(TIMBER,{color:DARK,seed:r()});for(const z of [a+0.15,b-0.15])k.box(x-0.16,D,z-0.05,x+0.16,D+0.42,z+0.05)}
    // goods aft, coiled rope, the ferryman's steering oar on its post
    k.push({x:-1.0,y:D,z:5.95,yaw:0.2});for(const [x,y,z,s] of [[-0.22,0,0,0.5],[0.3,0,0.05,0.44],[0,0.48,0,0.4]]){k.mat(TIMBER,{color:tint(WOOD,1+r()*0.5),seed:r()});k.box(x-s/2,y,z-s/2,x+s/2,y+s*0.92,z+s/2)}k.pop();
    k.mat(TIMBER,{color:DARK,seed:r()});k.cyl(0.55,D,7.15,0.09,0.08,1.0,7);k.tube([[0.35,D+1.12,5.55],[0.55,D+1.02,7.15],[1.05,-0.35,10.2]],0.055,{seg:lod?4:6});k.box(0.98,-1.0,9.7,1.1,0.1,10.6);
    if(!lod){k.mat(TIMBER,{color:ROPE});for(const [x,z] of [[1.1,-5.2],[-0.9,-5.6]])for(let i=0;i<4;i++)k.tube(Array.from({length:12},(_,j)=>[x+Math.cos(j*TAU/11)*(0.28-i*0.035),D+0.04+i*0.055,z+Math.sin(j*TAU/11)*(0.28-i*0.035)]),0.032,{seg:4,caps:false})}
    k.mat(TIMBER,{color:DARK,seed:r()});k.cyl(0,D,-5.6,0.16,0.13,0.75,lod?5:9);line(k,[-0.4,D+0.6,-5.6],[0.4,D+0.6,-5.6],0.055);
    // two lanterns: at the bow, and under the awning's back edge
    k.cyl(0,D,-7.05,0.05,0.045,2.3,6);line(k,[0,D+2.25,-7.05],[0,D+2.25,-7.55],0.03);lantern(k,0,D+2.02,-7.5,1.15);lantern(k,0,arch(0)-0.36,4.6,1.05)}
  else{k.mat(FADDRAS,{color:[1,0.16,0.07]});k.box(-0.14,D+1.9,-7.6,0.14,D+2.2,-7.4)}
  return k.build();
}
export const FERRY_LAMPS=[[0,FERRY.deck+2.0,-7.5],[0,FERRY.deck+2.6,4.6]];
// the gangplank, hinged at the rail: lies along +x from its hinge, up when turned on end
export function ferryPlank({seed=1}={}){const k=new Kit(),r=rng(seed+15);for(let i=0;i<7;i++){k.mat(TIMBER,{color:tint(GRAY,0.8+r()*0.5),seed:r()});k.box(i*0.26,-0.045,-0.78,i*0.26+0.245,0,0.78)}k.mat(TIMBER,{color:DARK});for(const z of [-0.6,0.6])k.box(0,-0.12,z-0.05,1.8,-0.04,z+0.05);k.mat(GADINIUM,{color:[0.5,0.4,0.2]});k.box(-0.05,-0.06,-0.7,0.05,0.03,0.7);return k.build()}
// traces from the bow to the pair that pulls: a unit of them from z 0 to -1, x and y as they are at the bow and at the beast's collar
export function ferryTraces({seed=1}={}){void seed;const k=new Kit();k.mat(TIMBER,{color:ROPE});for(const s of [-1,1])k.tube([[s*1.25,1.05,0],[s*1.0,0.35,-0.3],[s*0.62,-0.55,-0.68],[s*0.5,-1.05,-1]],0.028,{seg:5});k.mat(TIMBER,{color:DARK});k.tube([[-0.75,-1.02,-0.985],[0,-0.92,-1.0],[0.75,-1.02,-0.985]],0.075,{seg:6});return k.build()}
export const BENCH_COUNT=BENCHES.length;
