// What grows and stands in the public gardens of Aritor (src/aritor/gardens.js lays them out), in the mesh format of docs/aritor.md:
// y 0 = ground, front -z, meters. Each is name({seed,lod,...}) -> BufferGeometry, lod 0 near, 1 mid, 2 far.
import {Kit,MAT} from './aritor-kit.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {COL,marble,balustrade,column,cypress as cypressAt,tree as treeAt,statue as statueAt,dome,pool as poolAt} from './aritor-masonry.js';
import {gardenWall} from './aritor-props.js';

const {MARBLE,STONE,TIMBER,LEAVES,PAINT,WATER}=MAT;
const rng=seed=>mulberry32((seed|0)*7919+31);
const BLOOM=[[0.86,0.88,0.90],[0.90,0.90,0.86],[0.30,0.50,0.95],[0.55,0.70,0.98]],BARK=[0.16,0.11,0.07],LEAF=[[0.05,0.12,0.035],[0.075,0.15,0.04]];
const HEDGE=[0.035,0.085,0.028],PETALS=[[0.86,0.88,0.92],[0.20,0.32,0.80],[0.70,0.05,0.05],[0.85,0.55,0.06],[0.45,0.10,0.50],[0.85,0.35,0.45]];
const lumpy=(p,a=0.22)=>(x,y,z)=>1+a*Math.sin(x*7+p)*Math.sin(z*6+p*2)+a*0.7*Math.sin(y*9+p*3);
// a small flat thing (bloom, petal, leaf) at p facing n
function fleck(k,p,n,s,turn){
  let ax=n[2],az=-n[0];const l=Math.hypot(ax,az);if(l<1e-4){ax=1;az=0}else{ax/=l;az/=l}
  const bx=n[1]*az,by=n[2]*ax-n[0]*az,bz=-n[1]*ax,c=Math.cos(turn)*s,q=Math.sin(turn)*s;
  const u=[ax*c+bx*q,by*q,az*c+bz*q],v=[-ax*q+bx*c,by*c,-az*q+bz*c],at=(a,b)=>[p[0]+u[0]*a+v[0]*b,p[1]+u[1]*a+v[1]*b,p[2]+u[2]*a+v[2]*b];
  const A=at(1,0),B=at(0,1),C=at(-1,0),D=at(0,-1);
  // whichever way round faces out
  const e=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],f=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
  if((e[1]*f[2]-e[2]*f[1])*n[0]+(e[2]*f[0]-e[0]*f[2])*n[1]+(e[0]*f[1]-e[1]*f[0])*n[2]>0)k.quad(A,B,C,D);else k.quad(D,C,B,A);
}
// flecks over an ellipsoid, thicker on top
function strew(k,r,c,rx,ry,n,size,colors,mat=LEAVES,o={}){
  for(let i=0;i<n;i++){const a=r()*TAU,u=r()*1.55-0.55,h=Math.min(1,u),q=Math.sqrt(1-h*h),d=[Math.cos(a)*q,h,Math.sin(a)*q],out=1+r()*0.16;
    k.mat(mat,{color:colors[r()*colors.length|0],y:o.wind??0.1,seed:r()});
    const m=[d[0],d[1]+0.7,d[2]],l=Math.hypot(...m);
    fleck(k,[c[0]+d[0]*rx*out,c[1]+d[1]*ry*out,c[2]+d[2]*rx*out],m.map(v=>v/l),size*(0.7+r()*0.6),r()*TAU)}
}

/* ---------- the froughter tree: low, wide, heavy with white and pale blue bloom ---------- */
export const FROUGHTER_R=4.4,FROUGHTER_H=5.2;   // its crown, at scale 1
export function froughter({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed),n=4+seed%3,turn=r()*TAU;
  if(lod>=2){
    k.mat(TIMBER,{color:BARK});k.cyl(0,0,0,0.3,0.2,2,3,{caps:false});
    for(const [x,y,z,s,col] of [[0.2,3.3,0,3.3,[0.07,0.15,0.07]],[-1.9,2.8,1.2,2.2,[0.13,0.21,0.17]],[1.7,3.1,-1.6,2.1,[0.05,0.12,0.04]]]){k.mat(LEAVES,{color:col,y:0.02});k.sphere(x,y,z,s,s*0.58,s,{seg:4,rings:3,noise:lumpy(seed+x)})}
    strew(k,r,[0,3.3,0],3.6,2.1,5,0.55,BLOOM);
    return k.build();
  }
  // a short trunk that forks low, the limbs running out nearly level and turning up
  k.mat(TIMBER,{color:BARK,seed:r()});k.tube([[0,-0.1,0],[0.06,0.5,-0.03],[0,1.05,0]],t=>0.42-0.14*t,{seg:lod?4:8});
  const clumps=[];
  for(let i=0;i<n;i++){const a=turn+TAU*i/n+(r()-0.5)*0.5,c=Math.cos(a),s=Math.sin(a),L=2.5+r()*1.3,y=1.5+r()*0.8;
    const P=[[0,0.85,0],[c*L*0.35+(r()-0.5)*0.4,1.25+r()*0.3,s*L*0.35],[c*L*0.72,y,s*L*0.72+(r()-0.5)*0.4],[c*L,y+0.7,s*L]];
    k.mat(TIMBER,{color:BARK});k.tube(P,t=>0.19*(1-t)+0.04,{seg:lod?3:6,caps:false});
    if(!lod){const b=P[2];k.tube([P[1],[b[0]-s*0.7,b[1]+0.5,b[2]+c*0.7],[b[0]-s*1.2,b[1]+1.2,b[2]+c*1.2]],t=>0.09*(1-t)+0.02,{seg:4,caps:false})}
    clumps.push([c*(L+0.1),y+0.95+r()*0.25,s*(L+0.1),1.35+r()*0.35]);
    const m=turn+TAU*(i+0.5)/n;clumps.push([Math.cos(m)*(1.7+r()*0.5),3+r()*0.7,Math.sin(m)*(1.7+r()*0.5),1.45+r()*0.3]);
  }
  clumps.push([0,4+r()*0.4,0,1.7],[(r()-0.5)*1.6,3.2,(r()-0.5)*1.6,1.6]);
  // a few sprays hanging low enough to touch
  for(let i=0;i<3;i++){const a=r()*TAU,q=2.6+r()*1.2;clumps.push([Math.cos(a)*q,1.75+r()*0.35,Math.sin(a)*q,0.7+r()*0.25])}
  for(const [x,y,z,s] of clumps){
    k.mat(LEAVES,{color:LEAF[r()*2|0],y:0.06,seed:r()});k.sphere(x,y,z,s*0.82,s*0.56,s*0.82,{seg:lod?4:7,rings:lod?3:5,noise:lumpy(x*3+z)});
    if(lod)strew(k,r,[x,y,z],s,s*0.68,5,0.34,BLOOM);
    else{strew(k,r,[x,y,z],s,s*0.7,Math.round(20*s),0.2,[...LEAF,[0.11,0.2,0.05]]);strew(k,r,[x,y,z],s*1.04,s*0.74,Math.round(48*s),0.125,BLOOM)}
  }
  // fallen blossom
  if(!lod)for(let i=0;i<36;i++){const a=r()*TAU,q=0.6+r()*3.6;k.mat(PAINT,{color:BLOOM[r()*4|0]});fleck(k,[Math.cos(a)*q,0.025+r()*0.01,Math.sin(a)*q],[0,1,0],0.06,r()*TAU)}
  return k.build();
}
export function broadleaf({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed),col=LEAF[seed%2];
  if(lod>=2){k.mat(LEAVES,{color:col,y:0.02});k.sphere(0,3.9,0,2.6,2.3,2.6,{seg:5,rings:3,noise:lumpy(seed)});k.mat(TIMBER,{color:BARK});k.cyl(0,0,0,0.3,0.2,2.2,3,{caps:false});return k.build()}
  treeAt(k,0,0,0,2.6,lod,col);
  strew(k,r,[0,4.4,0],2.65,2.15,lod?50:420,lod?0.45:0.2,[col,[0.09,0.17,0.04],[0.12,0.19,0.05]]);
  return k.build();
}
export function cypress({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed);
  if(lod>=2){k.mat(LEAVES,{color:COL.cypress,y:0.02});k.lathe([[0,0.3],[0.85,2],[0,6.5]],4);return k.build()}
  cypressAt(k,0,0,0,6.5,lod);
  if(!lod)for(let i=0;i<300;i++){const t=r(),a=r()*TAU,q=0.9*Math.sin(Math.PI*Math.min(0.92,t*0.8+0.12)),n=[Math.cos(a),0.6,Math.sin(a)];
    k.mat(LEAVES,{color:r()<0.5?COL.cypress:[0.045,0.11,0.04],y:0.06,seed:r()});fleck(k,[n[0]*q,0.6+t*5.6,n[2]*q],n.map(v=>v/1.17),0.14,r()*TAU)}
  return k.build();
}

/* ---------- the made things ---------- */
export function hedge({seed=1,lod=0,w=4,d=0.8,h=1}={}){
  const k=new Kit(),r=rng(seed);
  k.mat(LEAVES,{color:HEDGE,y:0.01,seed:r()});k.box(-w/2,-1.2,-d/2,w/2,h,d/2,lod?{faces:'nswet'}:{bevel:0.12});
  if(!lod){const n=Math.round((w*d+(w+d)*h*2)*11);
    for(let i=0;i<n;i++){const top=r()<w*d/(w*d+(w+d)*h*1.6),long=r()<w/(w+d),s=r()<0.5?-1:1;let p,m;
      if(top){p=[(r()-0.5)*w,h+0.015,(r()-0.5)*d];m=[0,1,0]}else if(long){p=[(r()-0.5)*w,r()*h,s*(d/2+0.015)];m=[0,0,s]}else{p=[s*(w/2+0.015),r()*h,(r()-0.5)*d];m=[s,0,0]}
      k.mat(LEAVES,{color:r()<0.6?[0.055,0.125,0.033]:[0.025,0.065,0.022],y:0.02,seed:r()});fleck(k,p,m,0.075,r()*TAU)}}
  return k.build();
}
export function flowerbed({seed=1,lod=0,w=4,d=2}={}){
  const k=new Kit(),r=rng(seed),x=w/2,z=d/2;
  if(lod<2){k.mat(STONE,{color:[0.55,0.49,0.38],seed:r()});for(const s of [-1,1]){k.box(-x,-1,s*z-0.1,x,0.2,s*z+0.1);k.box(s*x-0.1,-1,-z+0.1,s*x+0.1,0.2,z-0.1)}}
  k.mat(PAINT,{color:[0.055,0.085,0.022]});k.quad([-x,0.14,z],[x,0.14,z],[x,0.14,-z],[-x,0.14,-z]);
  if(lod>=2){k.mat(PAINT,{color:PETALS[seed%6]});k.quad([-x*0.7,0.3,z*0.6],[x*0.7,0.3,z*0.6],[x*0.7,0.3,-z*0.6],[-x*0.7,0.3,-z*0.6]);return k.build()}
  // bands of one color each, two colors to a bed
  const a=PETALS[seed%6],b=PETALS[(seed+1+seed%4)%6],n=Math.round(w*d*(lod?0.9:8.5));
  for(let i=0;i<n;i++){const px=(r()-0.5)*(w-0.4),pz=(r()-0.5)*(d-0.4),edge=Math.max(Math.abs(px)/x,Math.abs(pz)/z),col=edge>0.55?a:b,y=(edge>0.55?0.26:0.42)+r()*0.1;
    if(!lod&&i%2){k.mat(LEAVES,{color:[0.06,0.14,0.035],y:0.05,seed:r()});fleck(k,[px,y-0.1,pz],[0,1,0],0.17,r()*TAU)}
    k.mat(PAINT,{color:col,seed:r()});fleck(k,[px,y,pz],[0,1,0],lod?0.34:0.085,r()*TAU);
    if(!lod){const s=0.05;k.quad([px-s,y-0.12,pz],[px+s,y-0.12,pz],[px+s,y,pz],[px-s,y,pz])}}
  return k.build();
}
export function urn({seed=1,lod=0}={}){
  const k=new Kit(),r=rng(seed);
  if(lod>=2){k.mat(MARBLE,{color:COL.warm});k.cyl(0,0,0,0.4,0.55,1,4,{caps:false});return k.build()}
  marble(k,COL.warm);k.box(-0.42,0,-0.42,0.42,0.55,0.42,lod?{faces:'nswet'}:{bevel:0.04});
  marble(k);k.lathe([[0.22,0.55],[0.12,0.68],[0.3,0.82],[0.5,1.05],[0.46,1.2],[0.56,1.28],[0.48,1.28]],lod?7:16);
  k.mat(LEAVES,{color:LEAF[1],y:0.05,seed:r()});k.sphere(0,1.34,0,0.46,0.28,0.46,{seg:lod?5:9,rings:lod?3:6,noise:lumpy(seed,0.3)});
  strew(k,r,[0,1.34,0],0.5,0.32,lod?12:60,lod?0.12:0.06,[PETALS[seed%6],PETALS[0]],PAINT);
  return k.build();
}
export function statue({seed=1,lod=0}={}){
  const k=new Kit();if(lod>=2){k.mat(MARBLE,{color:COL.white});k.cyl(0,0,0,0.8,0.3,4.5,4,{caps:false});return k.build()}
  marble(k,COL.warm);k.cyl(0,0,0,1.25,1.2,0.3,lod?8:20);statueAt(k,0,0.3,0,0,1.35,lod,{gilt:seed%3===0});return k.build();
}
export function pool({seed=1,lod=0,w=12,d=20}={}){
  const k=new Kit();
  if(lod>=2){k.mat(MARBLE,{color:COL.warm});k.box(-w/2,0,-d/2,w/2,0.3,d/2,{faces:'nswe'});k.mat(WATER,{color:[0.02,0.12,0.14]});k.quad([-w/2,0.3,d/2],[w/2,0.3,d/2],[w/2,0.3,-d/2],[-w/2,0.3,-d/2]);return k.build()}
  poolAt(k,-w/2,-d/2,w/2,d/2,0,lod);
  marble(k,COL.shade);k.box(-w/2,-4,-d/2,w/2,0,d/2,{faces:'nswe'});
  // lily leaves and their flowers toward the ends
  if(!lod){const r=rng(seed);for(let i=0;i<26;i++){const x=(r()-0.5)*(w-2.4),z=(r()<0.5?-1:1)*(d/2-1.2-r()*r()*d*0.25);k.mat(PAINT,{color:[0.04,0.13,0.04]});k.disc(x,0.315+r()*0.004,z,0.18+r()*0.22,7);
    if(i%5===0){k.mat(PAINT,{color:PETALS[0]});k.lathe([[0.02,0],[0.16,0.1],[0.09,0.13],[0,0.11]],6,{x,y:0.32,z})}}}
  return k.build();
}
// hole: the small round hole low in the wall where a padayipm hides
export function tomaltWall({seed=2,lod=0,w=8,hole=seed===1}={}){
  if(lod>=2){const k=new Kit();k.mat(LEAVES,{color:[0.07,0.11,0.035],y:0.01});k.box(-w/2,0,-0.3,w/2,3.5,0.3,{faces:'nswet'});return k.build()}
  const k=new Kit();k.add(gardenWall({seed,lod,w,h:3.4,both:true}));
  k.mat(STONE,{color:[0.4,0.34,0.25]});k.box(-w/2,-2,-0.22,w/2,0,0.22,{faces:'nswe'});
  if(hole&&!lod)for(const s of [-1,1]){k.push({yaw:s<0?0:Math.PI});k.mat(PAINT,{color:[0.004,0.003,0.002],ao:0.3});
    const p=[];for(let i=0;i<=10;i++){const a=Math.PI*i/10;p.push([Math.cos(a)*0.2,0.14+Math.sin(a)*0.22,-0.34])}k.poly([[0.2,0,-0.34],...p,[-0.2,0,-0.34]],[0,0,-1]);
    k.mat(STONE,{color:[0.6,0.53,0.4]});k.tube([[0.24,0,-0.34],...p.map(q=>[q[0]*1.2,q[1]*1.08,q[2]]),[-0.24,0,-0.34]],0.05,{seg:5});k.pop()}
  return k.build();
}
// a round domed belvedere on eight columns
export function pavilion({seed=1,lod=0,r=4.4}={}){
  const k=new Kit();marble(k,COL.warm);k.cyl(0,-10,0,r+0.5,r+0.5,10.16,lod?10:32);
  if(lod>=2){marble(k);for(let i=0;i<4;i++){const a=TAU*(i+0.5)/4;k.cyl(Math.cos(a)*(r-0.6),0,Math.sin(a)*(r-0.6),0.4,0.3,4.4,3,{caps:false})}k.mat(11,{color:COL.lead});k.lathe([[r,4.4],[r*0.7,6.4],[0,7.2]],8);return k.build()}
  for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8;column(k,Math.cos(a)*(r-0.6),0.16,Math.sin(a)*(r-0.6),4.2,0.3,lod,{flutes:lod?0:16,seg:12})}
  marble(k);k.lathe([[r-1,4.36],[r+0.2,4.5],[r+0.25,5],[r+0.55,5.15],[r+0.55,5.3],[r-0.4,5.4]],lod?12:40);
  k.lathe([[0,4.7],[r-1,4.36]],lod?12:40);
  dome(k,0,5.35,0,r-0.5,r*0.62,lod,{ribs:8,lantern:lod?0:1.6,seg:lod?12:36});
  return k.build();
}
export function railing({lod=0,w=6}={}){
  const k=new Kit();
  if(lod>=2){marble(k);k.box(-w/2,0,-0.15,w/2,1.1,0.15,{faces:'nst'});return k.build()}
  balustrade(k,[[-w/2,0],[w/2,0]],0,lod,{every:w,balls:!lod,h:1.1});
  k.box(-w/2,-0.9,-0.2,w/2,0,0.2,{faces:'nswe'});
  return k.build();
}
