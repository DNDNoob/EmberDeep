// What grows and stands in the public gardens of Aritor (src/aritor/gardens.js lays them out), in the mesh format of docs/aritor.md:
// y 0 = ground, front -z, meters. Each is name({seed,lod,...}) -> BufferGeometry, lod 0 near, 1 mid, 2 far.
import * as THREE from 'three';
import {Kit,MAT} from './aritor-kit.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {COL,marble,balustrade,column,statue as statueAt,dome,pool as poolAt} from './aritor-masonry.js';

const {MARBLE,STONE,LEAVES,PAINT,WATER}=MAT;
const rng=seed=>mulberry32((seed|0)*7919+31);
const LEAF=[[0.05,0.12,0.035],[0.075,0.15,0.04]];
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
export function strew(k,r,c,rx,ry,n,size,colors,mat=LEAVES,o={}){
  for(let i=0;i<n;i++){const a=r()*TAU,u=r()*1.55-0.55,h=Math.min(1,u),q=Math.sqrt(1-h*h),d=[Math.cos(a)*q,h,Math.sin(a)*q],out=1+r()*0.16;
    k.mat(mat,{color:colors[r()*colors.length|0],y:o.wind??0.1,seed:r()});
    const m=[d[0],d[1]+0.7,d[2]],l=Math.hypot(...m);
    fleck(k,[c[0]+d[0]*rx*out,c[1]+d[1]*ry*out,c[2]+d[2]*rx*out],m.map(v=>v/l),size*(0.7+r()*0.6),r()*TAU)}
}

/* ---------- the made things ---------- */
// a clay pot for a doorstep, 0.45 m high, in the format of the trees' shader (aux.x 0: bark, so it reads as rough clay)
export function plantPot(){
  const g=new THREE.LatheGeometry([[0.001,0],[0.15,0],[0.22,0.24],[0.19,0.36],[0.23,0.45],[0.18,0.46],[0.001,0.4]].map(([x,y])=>new THREE.Vector2(x,y)),9),n=g.attributes.position.count;
  const col=new Float32Array(n*3);for(let i=0;i<n;i++)col.set([0.3,0.115,0.05],i*3);g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('aux',new THREE.BufferAttribute(new Float32Array(n*2),2));return g;
}
export function hedge({seed=1,lod=0,w=4,d=0.8,h=1}={}){
  const k=new Kit(),r=rng(seed);
  k.mat(LEAVES,{color:HEDGE,y:0.01,seed:r()});k.box(-w/2,-1.2,-d/2,w/2,h,d/2,lod?{faces:'nswet'}:{bevel:0.12});
  if(!lod){const n=Math.round((w*d+(w+d)*h*2)*11);
    for(let i=0;i<n;i++){const top=r()<w*d/(w*d+(w+d)*h*1.6),long=r()<w/(w+d),s=r()<0.5?-1:1;let p,m;
      if(top){p=[(r()-0.5)*w,h+0.015,(r()-0.5)*d];m=[0,1,0]}else if(long){p=[(r()-0.5)*w,r()*h,s*(d/2+0.015)];m=[0,0,s]}else{p=[s*(w/2+0.015),r()*h,(r()-0.5)*d];m=[s,0,0]}
      k.mat(LEAVES,{color:r()<0.6?[0.055,0.125,0.033]:[0.025,0.065,0.022],y:0.02,seed:r()});fleck(k,p,m,0.075,r()*TAU)}}
  return k.build();
}
// which invented Ari flower grows at (x,z) of a bed: drifts of one kind, two or three colors to a bed. color: index into the
// plants' colors (trees.js): white, pale blue, blue, violet, lilac, gold, deep blue
const DRIFTS=[[0,1,3],[2,0,4],[3,4,0],[6,1,0],[0,2,5],[4,3,1]];
export function drift(x,z,seed=1){
  const p=DRIFTS[seed%6],n=Math.sin(x*1.15+z*0.55+seed*1.7)+Math.sin(z*1.9-x*0.4+seed*3.1)*0.7,i=n<-0.45?0:n<0.5?1:2,color=p[i];
  return {color,spike:color===3||color===6||(color===2&&seed%2===0),size:color===5?0.75:i===1?1.1:0.9};
}
// the curb and the soil; the plants themselves are instanced by places.js (trees.js). Flecks of each drift's color lie low
// among them, so that a bed keeps its color from far off
export function flowerbed({seed=1,lod=0,w=4,d=2}={}){
  const k=new Kit(),r=rng(seed),x=w/2,z=d/2;
  if(lod<2){k.mat(STONE,{color:[0.55,0.49,0.38],seed:r()});for(const s of [-1,1]){k.box(-x,-1,s*z-0.1,x,0.2,s*z+0.1);k.box(s*x-0.1,-1,-z+0.1,s*x+0.1,0.2,z-0.1)}}
  k.mat(PAINT,{color:[0.06,0.038,0.022]});k.quad([-x,0.14,z],[x,0.14,z],[x,0.14,-z],[-x,0.14,-z]);
  const PETAL=[[0.8,0.82,0.84],[0.36,0.52,0.85],[0.09,0.17,0.65],[0.2,0.06,0.45],[0.45,0.28,0.66],[0.75,0.48,0.05],[0.05,0.07,0.42]];
  const cell=lod>=2?Math.max(w,d)/5:lod?0.8:0.42,nx=Math.max(1,Math.round((w-0.3)/cell)),nz=Math.max(1,Math.round((d-0.3)/cell)),cw=(w-0.3)/nx,cd=(d-0.3)/nz;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=-x+0.15+(i+0.5)*cw,b=-z+0.15+(j+0.5)*cd,f=drift(a,b,seed);
    if(lod){k.mat(PAINT,{color:PETAL[f.color].map(v=>v*0.7)});const y=lod>1?0.3:0.34;k.quad([a-cw/2,y,b+cd/2],[a+cw/2,y,b+cd/2],[a+cw/2,y,b-cd/2],[a-cw/2,y,b-cd/2])}
    else{k.mat(LEAVES,{color:[0.045,0.1,0.028],y:0.02,seed:r()});fleck(k,[a+(r()-0.5)*cw,0.16+r()*0.05,b+(r()-0.5)*cd],[0,1,0],0.16,r()*TAU);
      k.mat(PAINT,{color:PETAL[f.color],seed:r()});fleck(k,[a+(r()-0.5)*cw,0.19,b+(r()-0.5)*cd],[0,1,0],0.045,r()*TAU)}}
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
// a lily leaf on still water, round with its one notch, and its white flower: two rings of pointed petals round a gold heart
export function lilyPad(k,x,y,z,r,seg=7){
  k.mat(PAINT,{color:[0.04,0.13,0.04]});const turn=(x*7.3+z*3.1)%6.2832,n=seg+1,base=k.count;
  k.vert(x,y,z,0,1,0,0,0);
  for(let j=0;j<=n;j++){const a=turn+0.25+(6.2832-0.5)*j/n,c=Math.cos(a),s=Math.sin(a);k.vert(x+c*r,y,z+s*r,0,1,0,c*r,s*r)}
  for(let j=0;j<n;j++)k.face(base,base+j+2,base+j+1);
}
export function lilyFlower(k,x,y,z,petals=5){
  k.mat(PAINT,{color:PETALS[0]});
  for(const [n,len,rise,off] of [[petals+2,0.19,0.06,0],[petals,0.13,0.13,0.5]])for(let j=0;j<n;j++){
    const a=6.2832*(j+off)/n,w=2.6/n,at=(b,q,h)=>[x+Math.cos(b)*q,y+h,z+Math.sin(b)*q],c=at(a,0.02,0.01),p=at(a-w,len*0.55,rise*0.45),t=at(a,len,rise),s=at(a+w,len*0.55,rise*0.45);
    k.tri(c,t,p);k.tri(c,s,t);
  }
  k.mat(PAINT,{color:PETALS[3]});k.lathe([[0.045,0],[0.035,0.06],[0,0.075]],6,{x,y,z});
}
// two or three pads and their flowers, on their own
export function waterLily({seed=1}={}){
  const k=new Kit(),r=rng(seed*13+4);
  for(const [x,z,s,f] of [[0,0,0.36,1],[-0.55,-0.12,0.27,0],[0.5,-0.3,0.31,1],[0.34,0.42,0.22,0],[-0.3,0.46,0.18,0]]){lilyPad(k,x,0.004+r()*0.004,z,s,22);if(f)lilyFlower(k,x+(r()-0.5)*0.08,0.012,z+(r()-0.5)*0.08,7)}
  return k.build();
}
export function pool({seed=1,lod=0,w=12,d=20}={}){
  const k=new Kit();
  if(lod>=2){k.mat(MARBLE,{color:COL.warm});k.box(-w/2,0,-d/2,w/2,0.3,d/2,{faces:'nswe'});k.mat(WATER,{color:[0.02,0.12,0.14]});k.quad([-w/2,0.3,d/2],[w/2,0.3,d/2],[w/2,0.3,-d/2],[-w/2,0.3,-d/2]);return k.build()}
  poolAt(k,-w/2,-d/2,w/2,d/2,0,lod);
  marble(k,COL.shade);k.box(-w/2,-4,-d/2,w/2,0,d/2,{faces:'nswe'});
  // lily leaves and their flowers toward the ends
  if(!lod){const r=rng(seed);for(let i=0;i<26;i++){const x=(r()-0.5)*(w-2.4),z=(r()<0.5?-1:1)*(d/2-1.2-r()*r()*d*0.25);lilyPad(k,x,0.315+r()*0.004,z,0.18+r()*0.22);
    if(i%5===0)lilyFlower(k,x,0.32,z)}}
  return k.build();
}
// a short run of the stone under a vine, for a plant on its own. corner: only the stones up the corner of a house, long and short by
// turns round both faces, so that the house is hinted and not drawn
export function vineWall({corner=false,w=3.6,h=3.3}={}){
  const k=new Kit();
  if(corner){const r=rng(5);for(let i=0,y=0;y<h;i++,y+=0.3){const a=(i%2?0.34:0.62)+r()*0.12,b=(i%2?0.62:0.34)+r()*0.12;k.mat(STONE,{color:[0.66,0.56,0.4],seed:r()});k.box(-1,y,0,-1+a,y+0.27,0.2,{bevel:0.03});k.box(-1,y,0.2,-0.8,y+0.27,0.2+b,{bevel:0.03})}}
  else{k.mat(STONE,{color:[0.46,0.39,0.28],seed:0.6});k.box(-w/2,0,0,w/2,h,0.44);k.mat(MARBLE,{color:[0.62,0.57,0.48]});k.box(-w/2-0.06,h,-0.08,w/2+0.06,h+0.12,0.52,{bevel:0.03})}
  return k.build();
}
// hole: the small round hole low in the wall where a padayipm hides
export function tomaltWall({seed=2,lod=0,w=8,hole=seed===1}={}){
  if(lod>=2){const k=new Kit();k.mat(LEAVES,{color:[0.07,0.11,0.035],y:0.01});k.box(-w/2,0,-0.3,w/2,3.5,0.3,{faces:'nswet'});return k.build()}
  // the wall itself; the vine over it is instanced leaves (trees.js)
  const k=new Kit();k.mat(STONE,{color:[0.46,0.39,0.28],seed:rng(seed)()});k.box(-w/2,0,-0.22,w/2,3.4,0.22);
  k.mat(MARBLE,{color:[0.62,0.57,0.48]});k.box(-w/2-0.06,3.4,-0.3,w/2+0.06,3.52,0.3,{bevel:0.03});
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
