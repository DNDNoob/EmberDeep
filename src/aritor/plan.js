// The whole city, worked out from the traced map (map.js) and a seed: heights, distance to shore, streets, squares, building lots,
// lanterns, trees, props, colliders. Pure: no THREE, no DOM, the same seed gives the same city everywhere. See "The plan object" in docs/aritor.md.
import {floatQueries} from './afloat.js';
import {createCarriages,clearLanes} from './carriages.js';
import {mulberry32,hash2,valueNoise2} from '../lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from '../lib/math.js';
import {CELL,CHUNK,CHUNKS,N,WORLD,SEED,chunkAt,chunkIJ,mapX,mapZ} from './config.js';
import * as M from './map.js';
import {layoutGardens} from './gardens.js';
import * as T_ from './town.js';
import {shapeLand,gradeNet,stampGrade,lotPads,stairLanes,retaining,aprons} from './land.js';
import {seatPeople} from './people/seats.js';

export {districtAt} from './town.js';
import {layoutStores,storeQueries,storeTop} from './stores.js';
import {waysidePlan} from './wayside.js';
import {tideSite} from './tidewalk/site.js';
import {quayWalls,streetBanks} from './quaywall.js';
import {adornPlan} from './adorn.js';
import {layLinks,linkSolids} from './links.js';
import * as SERC from './sercie.js';
import {roofWorks,ROOF} from './college-roof.js';
import {HERBS,farmIsle} from './quest-ground.js';
import {CIVIC} from './civic-sites.js';
import {infillSites} from './infill.js';
import {quadTrees} from './quad-trees.js';
import {addCountry,countryQueries} from './country/plan.js';
import {countryGrowth} from './country/growth.js';
import {reserveCourts,courtLots,courtGarden} from './courts.js';

export const LOT=12;   // floats per lot: x,z,y,w,d,yaw,floors,style,seed,district,chunk,flags
const BAY=[2.6,2.8,3.2,2.2,3,3,2.8,3.2];   // how wide each style's bays are (material.js STYLES)
export const FLAG={shop:1,flat:2,store:8,stair:16,doorA:32,doorB:64,doorM:128};   // (doorA, doorB: the door in the first or the last bay, where the street falls away less; doorM: in the middle, on a court)
export const TREE=6,TREE_KINDS=['broad','pine','cypress','olive','bush','poplar','spire','oak','umbrella','froughter','skideram','trestocur'];
// the three schools near the arena besides Tega's own, each in its colors (aritor-landmarks.js); a school's gate has its name in front of it
const SCHOOL_KEYS=['kalon','tomah','fraya'],SCHOOL_NAMES=['Kalon School','Tomah School','Fraya School'];
const X0=WORLD.x0,Z0=WORLD.z0,END=WORLD.size;
const OM=2*N,OC=2;     // the occupancy raster: 2 m
const WET=1,ROAD=2,STREET=4,KEEP=8,STREAM=16,WOODS=32,OUT=64,PLAZA=128;

// how each kind of quarter is built: lot width and depth, street width, floors, building styles, how often a gap is left, spacing of its neighborhoods,
// and how it closes up: `knit` how far a house may be widened to meet the next, `alley` how many of the gaps left stay open as alleys
const TIGHT={old:[4.2,.3],gate:[4,.2],harbor:[4,.2],market:[4.2,.2],slum:[4.2,.3],smith:[4,.22],common:[4.2,.2],arena:[3.6,.25],shipyard:[3,.4],south:[2.2,.5],college:[1.6,1],noble:[1.4,1],villa:[1.2,1]};
const K=(w,d,sw,floors,styles,gap,apart,block,garden)=>({w,d,sw,floors,styles,gap,apart,block,garden});
export const KINDS={
  old:K([8.3,13.5],[8.5,12.5],3.4,[3,5],[0,.65,1,1],.02,95,55,.12),
  gate:K([13,20.5],[12.4,16.5],6,[5,6],[0,.5,1,.9,7,1],.04,170,70,.2),
  harbor:K([11.9,19.4],[12.4,16.5],6,[4,6],[4,.4,0,.8,1,1],.03,150,70,.15),
  shipyard:K([18.4,32.4],[13.4,22.7],8,[2,3],[4,.75,7,1],.2,230,100,.1),
  noble:K([19.4,30.2],[15.5,22.7],9,[3,4],[2,.82,1,1],.2,250,110,.85),
  college:K([17,28.4],[13.6,18.8],8,[3,5],[1,.6,2,.85,0,1],.12,230,90,.7),
  arena:K([14.8,24.1],[12.6,16.8],7,[3,5],[0,.5,1,.9,7,1],.07,220,80,.4),
  market:K([16.3,26.8],[13.8,19],6.5,[4,5],[0,.6,1,1],.03,220,75,.35),
  slum:K([7.8,12.5],[8,11.5],3.4,[2,4],[3,1],.08,130,45,.1),
  smith:K([11.9,19.4],[11.3,15.5],6,[2,3],[7,.7,0,1],.15,180,70,.2),
  villa:K([18.2,29.5],[13.6,18.8],7,[2,3],[5,1],.5,230,110,.9),
  south:K([17.5,30.3],[12.7,19],7,[2,3],[0,.6,5,.85,1,1],.22,240,90,.75),
  common:K([17.8,32.1],[13.8,20.3],7,[4,5],[0,.65,1,1],.07,240,90,.45),
};
export const KIND_NAMES=Object.keys(KINDS);
for(const k of KIND_NAMES)[KINDS[k].knit,KINDS[k].alley]=TIGHT[k];

/* ---------- small geometry ---------- */
const yawTo=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);   // the turn that makes local -z look from a toward b
// local (lx,lz) of a thing at (x,z) turned by yaw, in the world
export const toWorld=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
function segDist(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz;let t=L?((px-ax)*dx+(pz-az)*dz)/L:0;t=t<0?0:t>1?1:t;
  const ex=px-ax-dx*t,ez=pz-az-dz*t;return [Math.sqrt(ex*ex+ez*ez),t];
}
export function lineDist(x,z,pts){let best=1e18,at=0,s=0;for(let i=1,n=pts.length;i<n;i++){const a=pts[i-1],b=pts[i],ax=a[0],az=a[1],dx=b[0]-ax,dz=b[1]-az,L2=dx*dx+dz*dz,L=Math.sqrt(L2);
  let t=L2?((x-ax)*dx+(z-az)*dz)/L2:0;t=t<0?0:t>1?1:t;const ex=x-ax-dx*t,ez=z-az-dz*t,d=ex*ex+ez*ez;if(d<best){best=d;at=s+L*t}s+=L}return [Math.min(1e9,Math.sqrt(best)),at]}
const lengthOf=pts=>pts.reduce((s,p,i)=>i?s+Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0,0);
// points every `step` meters along a polyline, with their direction
function resample(pts,step){
  const out=[];let carry=0;
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(!L)continue;
    let s=carry;for(;s<L;s+=step)out.push([a[0]+dx*s/L,a[1]+dz*s/L,dx/L,dz/L]);carry=s-L}
  const a=pts[pts.length-2],b=pts[pts.length-1],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;out.push([b[0],b[1],(b[0]-a[0])/L,(b[1]-a[1])/L]);
  return out;
}
// a smooth curve through the control points (centripetal enough for streets)
function curve(p,closed,step=12){
  const n=p.length,at=i=>closed?p[(i+n)%n]:p[clamp(i,0,n-1)],out=[];
  for(let i=0;i<(closed?n:n-1);i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),m=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for(let k=0;k<m;k++){const t=k/m,t2=t*t,t3=t2*t;out.push([0,1].map(j=>{
      const m1=(c[j]-a[j])*.32,m2=(d[j]-b[j])*.32;return (2*t3-3*t2+1)*b[j]+(t3-2*t2+t)*m1+(-2*t3+3*t2)*c[j]+(t3-t2)*m2}))}}
  out.push(closed?out[0].slice():p[n-1].slice());return out;
}
function fillPolygon(poly,n,cell,set){
  // each side only asked by the rows it can cross
  const cut=Array.from({length:n},()=>[]);
  for(let i=0,k=poly.length-1;i<poly.length;k=i++){const ax=poly[i][0],az=poly[i][1],bx=poly[k][0],bz=poly[k][1];
    for(let j=Math.max(0,Math.floor((Math.min(az,bz)-Z0)/cell-1.5)),j1=Math.min(n-1,Math.ceil((Math.max(az,bz)-Z0)/cell+.5));j<=j1;j++){const z=Z0+(j+.5)*cell;if((az>z)!==(bz>z))cut[j].push(ax+(z-az)/(bz-az)*(bx-ax))}}
  for(let j=0;j<n;j++){const xs=cut[j];
    xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2){const a=Math.max(0,Math.ceil((xs[k]-X0)/cell-.5)),b=Math.min(n-1,Math.floor((xs[k+1]-X0)/cell-.5));for(let i=a;i<=b;i++)set(j*n+i)}}
}
// every cell of a grid within r of a segment: f(index, distance, t). Only the stretch of each row that the line (or disc) can reach is walked
let S0=0,S1=0;   // the stretch of the row last asked of rowSpan
function rowSpan(cell,ax,dx,dz,r,reach,pz,i0,i1){
  S0=i0;S1=i1;let lo,hi;
  if(dz>.5||dz<-.5){
    // a slanting segment only comes near a short stretch of each row
    let t0=(pz-r)/dz,t1=(pz+r)/dz;if(t0>t1){const q=t0;t0=t1;t1=q}if(t0<0)t0=0;if(t1>1)t1=1;if(t0>1)t0=1;if(t1<0)t1=0;
    const u=ax+t0*dx,v=ax+t1*dx;S0=Math.max(i0,Math.ceil(((u<v?u:v)-r-X0)/cell-.5));S1=Math.min(i1,Math.floor(((u>v?u:v)+r-X0)/cell-.5));
    const m=pz*dx,p=(m-reach)/dz,q=(m+reach)/dz;lo=ax+(p<q?p:q);hi=ax+(p<q?q:p);
  }else if(!dx&&!dz){const h=r*r-pz*pz;if(h<0){S1=S0-1;return}const w=Math.sqrt(h);lo=ax-w;hi=ax+w}
  else return;
  const a=Math.ceil((lo-X0)/cell-.51),b=Math.floor((hi-X0)/cell-.49);if(a>S0)S0=a;if(b<S1)S1=b;
}
function nearSeg(n,cell,ax,az,bx,bz,r,f){
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-X0)/cell-.5)),i1=Math.min(n-1,Math.floor((Math.max(ax,bx)+r-X0)/cell-.5));
  const j0=Math.max(0,Math.ceil((Math.min(az,bz)-r-Z0)/cell-.5)),j1=Math.min(n-1,Math.floor((Math.max(az,bz)+r-Z0)/cell-.5));
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,r2=r*r,reach=r*Math.sqrt(L);
  for(let j=j0;j<=j1;j++){const pz=Z0+(j+.5)*cell-az;rowSpan(cell,ax,dx,dz,r,reach,pz,i0,i1);
    for(let i=S0,a1=S1;i<=a1;i++){const px=X0+(i+.5)*cell-ax;let t=L?(px*dx+pz*dz)/L:0;t=t<0?0:t>1?1:t;const ex=px-dx*t,ez=pz-dz*t,d2=ex*ex+ez*ez;if(d2<=r2)f(j*n+i,Math.sqrt(d2),t)}}
}
// the same for the commonest question, how far is the nearest segment: field = min(field, distance), with no call per cell
function nearMin(field,ax,az,bx,bz,r){
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-X0)/CELL-.5)),i1=Math.min(N-1,Math.floor((Math.max(ax,bx)+r-X0)/CELL-.5));
  const j0=Math.max(0,Math.ceil((Math.min(az,bz)-r-Z0)/CELL-.5)),j1=Math.min(N-1,Math.floor((Math.max(az,bz)+r-Z0)/CELL-.5));
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,r2=r*r,reach=r*Math.sqrt(L);
  for(let j=j0;j<=j1;j++){const pz=Z0+(j+.5)*CELL-az;rowSpan(CELL,ax,dx,dz,r,reach,pz,i0,i1);
    for(let i=S0,a1=S1,k=j*N+S0;i<=a1;i++,k++){const px=X0+(i+.5)*CELL-ax;let t=L?(px*dx+pz*dz)/L:0;t=t<0?0:t>1?1:t;const ex=px-dx*t,ez=pz-dz*t,d2=ex*ex+ez*ez,old=field[k];
      if(d2<=r2&&d2<old*old){const d=Math.sqrt(d2);if(d<old)field[k]=d}}}
}
// a street set into the fine grid
function stampBit(occ,bit,ax,az,bx,bz,r){
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-X0)/OC-.5)),i1=Math.min(OM-1,Math.floor((Math.max(ax,bx)+r-X0)/OC-.5));
  const j0=Math.max(0,Math.ceil((Math.min(az,bz)-r-Z0)/OC-.5)),j1=Math.min(OM-1,Math.floor((Math.max(az,bz)+r-Z0)/OC-.5));
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,r2=r*r,reach=r*Math.sqrt(L);
  for(let j=j0;j<=j1;j++){const pz=Z0+(j+.5)*OC-az;rowSpan(OC,ax,dx,dz,r,reach,pz,i0,i1);
    for(let i=S0,a1=S1,k=j*OM+S0;i<=a1;i++,k++){const px=X0+(i+.5)*OC-ax;let t=L?(px*dx+pz*dz)/L:0;t=t<0?0:t>1?1:t;const ex=px-dx*t,ez=pz-dz*t;if(ex*ex+ez*ez<=r2)occ[k]|=bit}}
}
// light pooled round a lamp: `most` in the middle, none at r (by the square of the nearness, or straight)
function pool(g,x,z,r,most,square){
  const i0=Math.max(0,Math.ceil((x-r-X0)/CELL-.5)),i1=Math.min(N-1,Math.floor((x+r-X0)/CELL-.5)),j0=Math.max(0,Math.ceil((z-r-Z0)/CELL-.5)),j1=Math.min(N-1,Math.floor((z+r-Z0)/CELL-.5)),r2=r*r;
  for(let j=j0;j<=j1;j++){const pz=Z0+(j+.5)*CELL-z;for(let i=i0,k=j*N+i0;i<=i1;i++,k++){const px=X0+(i+.5)*CELL-x,d2=px*px+pz*pz;if(d2<=r2){const f=1-Math.sqrt(d2)/r;g[k]+=square?most*f*f:most*f}}}
}
// and for the stream: the nearest distance and how far down the stream that nearest point lies
function nearStream(sd,at,ax,az,bx,bz,r,s,len){
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-X0)/CELL-.5)),i1=Math.min(N-1,Math.floor((Math.max(ax,bx)+r-X0)/CELL-.5));
  const j0=Math.max(0,Math.ceil((Math.min(az,bz)-r-Z0)/CELL-.5)),j1=Math.min(N-1,Math.floor((Math.max(az,bz)+r-Z0)/CELL-.5));
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,r2=r*r,reach=r*Math.sqrt(L);
  for(let j=j0;j<=j1;j++){const pz=Z0+(j+.5)*CELL-az;rowSpan(CELL,ax,dx,dz,r,reach,pz,i0,i1);
    for(let i=S0,a1=S1,k=j*N+S0;i<=a1;i++,k++){const px=X0+(i+.5)*CELL-ax;let t=L?(px*dx+pz*dz)/L:0;t=t<0?0:t>1?1:t;const ex=px-dx*t,ez=pz-dz*t,d2=ex*ex+ez*ez,old=sd[k];
      if(d2<=r2&&d2<old*old){const d=Math.sqrt(d2);if(d<old){sd[k]=d;at[k]=s+len*t}}}}
}
// the ragged edge of the woods along one stretch of their outline (fine grid): 55 m to 165 m out, by the noise
function nearWoods(occ,noise,ax,az,bx,bz){
  const r=170,i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-X0)/OC-.5)),i1=Math.min(OM-1,Math.floor((Math.max(ax,bx)+r-X0)/OC-.5));
  const j0=Math.max(0,Math.ceil((Math.min(az,bz)-r-Z0)/OC-.5)),j1=Math.min(OM-1,Math.floor((Math.max(az,bz)+r-Z0)/OC-.5));
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,reach=165*Math.sqrt(L);
  for(let j=j0;j<=j1;j++){const z=Z0+(j+.5)*OC,pz=z-az;rowSpan(OC,ax,dx,dz,165,reach,pz,i0,i1);
    for(let i=S0,a1=S1,k=j*OM+S0;i<=a1;i++,k++){if(occ[k]&WOODS)continue;
      const x=X0+(i+.5)*OC,px=x-ax;let t=L?(px*dx+pz*dz)/L:0;t=t<0?0:t>1?1:t;const ex=px-dx*t,ez=pz-dz*t,d2=ex*ex+ez*ez;
      if(d2>=165*165)continue;
      if(d2>=55*55&&Math.sqrt(d2)>=55+noise(x,z,130,7)*80+noise(x,z,37,8)*30)continue;
      occ[k]|=WOODS}}
}
// and for graded streets: how far past the edge of the nearest one (half width hw), and the height it wants there (ta to tb along it)
function nearGrade(best,to,ax,az,bx,bz,r,hw,ta,tb){
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-X0)/CELL-.5)),i1=Math.min(N-1,Math.floor((Math.max(ax,bx)+r-X0)/CELL-.5));
  const j0=Math.max(0,Math.ceil((Math.min(az,bz)-r-Z0)/CELL-.5)),j1=Math.min(N-1,Math.floor((Math.max(az,bz)+r-Z0)/CELL-.5));
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz,r2=r*r,reach=r*Math.sqrt(L);
  for(let j=j0;j<=j1;j++){const pz=Z0+(j+.5)*CELL-az;rowSpan(CELL,ax,dx,dz,r,reach,pz,i0,i1);
    for(let i=S0,a1=S1,k=j*N+S0;i<=a1;i++,k++){const px=X0+(i+.5)*CELL-ax;let t=L?(px*dx+pz*dz)/L:0;t=t<0?0:t>1?1:t;const ex=px-dx*t,ez=pz-dz*t,d2=ex*ex+ez*ez;
      if(d2<=r2){const e=Math.sqrt(d2)-hw;if(e<best[k]){best[k]=e;to[k]=lerp(ta,tb,t)}}}}
}
// every cell inside a turned rectangle grown by `pad`: f(index, distance outside the bare rectangle)
// (rectCells only counts them and leaves the indices in HIT: for what is asked of every lot)
const HIT=new Int32Array(1<<14);
function rectCells(n,cell,o,w,d,pad){
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw),ac=Math.abs(c),as=Math.abs(s),hw=w/2,hd=d/2,Rx=ac*(hw+pad)+as*(hd+pad)+1e-6,Rz=as*(hw+pad)+ac*(hd+pad)+1e-6,ox=o.x,oz=o.z;let m=0;
  const i0=Math.max(0,Math.ceil((ox-Rx-X0)/cell-.5)),i1=Math.min(n-1,Math.floor((ox+Rx-X0)/cell-.5));
  for(let j=Math.max(0,Math.ceil((oz-Rz-Z0)/cell-.5)),j1=Math.min(n-1,Math.floor((oz+Rz-Z0)/cell-.5));j<=j1;j++){
    const dz=Z0+(j+.5)*cell-oz,row=j*n;
    for(let i=i0;i<=i1;i++){const dx=X0+(i+.5)*cell-ox,a=Math.abs(dx*c-dz*s)-hw,b=Math.abs(dx*s+dz*c)-hd;if(a>pad||b>pad||a>0&&b>0&&Math.sqrt(a*a+b*b)>pad)continue;HIT[m++]=row+i}}
  return m;
}
function nearRect(n,cell,o,w,d,pad,f){
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw),ac=Math.abs(c),as=Math.abs(s),hw=w/2+pad,hd=d/2+pad,Rx=ac*hw+as*hd+1e-6,Rz=as*hw+ac*hd+1e-6;   // the turned box's own bounds
  const i0=Math.max(0,Math.ceil((o.x-Rx-X0)/cell-.5)),i1=Math.min(n-1,Math.floor((o.x+Rx-X0)/cell-.5));
  for(let j=Math.max(0,Math.ceil((o.z-Rz-Z0)/cell-.5)),j1=Math.min(n-1,Math.floor((o.z+Rz-Z0)/cell-.5));j<=j1;j++){
    const dz=Z0+(j+.5)*cell-o.z;let a0=i0,a1=i1;
    // the row is cut by each pair of sides
    if(ac>.01){const p=(dz*s-hw)/c,q=(dz*s+hw)/c,u=Math.ceil((o.x+(p<q?p:q)-X0)/cell-.51),v=Math.floor((o.x+(p<q?q:p)-X0)/cell-.49);if(u>a0)a0=u;if(v<a1)a1=v}
    if(as>.01){const p=(-dz*c-hd)/s,q=(-dz*c+hd)/s,u=Math.ceil((o.x+(p<q?p:q)-X0)/cell-.51),v=Math.floor((o.x+(p<q?q:p)-X0)/cell-.49);if(u>a0)a0=u;if(v<a1)a1=v}
    for(let i=a0;i<=a1;i++){
      const dx=X0+(i+.5)*cell-o.x,a=Math.abs(dx*c-dz*s)-w/2,b=Math.abs(dx*s+dz*c)-d/2;
      if(a>pad||b>pad)continue;const q=a>0?b>0?Math.sqrt(a*a+b*b):a:b>0?b:0;if(q<=pad)f(j*n+i,q)}}
}
// do two turned boxes {x,z,hw,hd,c,s} overlap?
export function boxesOverlap(a,b,slack=0){
  const dx=b.x-a.x,dz=b.z-a.z,far=a.hw+a.hd+b.hw+b.hd;
  if(dx>far||dx<-far||dz>far||dz<-far)return false;
  // apart along a side of one or the other
  const k=Math.abs(a.c*b.c+a.s*b.s),q=Math.abs(a.s*b.c-a.c*b.s);
  return !(Math.abs(dx*a.c-dz*a.s)>=a.hw+b.hw*k+b.hd*q-slack||Math.abs(dx*a.s+dz*a.c)>=a.hd+b.hw*q+b.hd*k-slack||
    Math.abs(dx*b.c-dz*b.s)>=b.hw+a.hw*k+a.hd*q-slack||Math.abs(dx*b.s+dz*b.c)>=b.hd+a.hw*q+a.hd*k-slack);
}
const bilinear=(a,x,z,stride=1,k=0)=>{
  const u=clamp((x-X0)/CELL-.5,0,N-1),v=clamp((z-Z0)/CELL-.5,0,N-1),i=Math.min(N-2,u|0),j=Math.min(N-2,v|0),p=u-i,q=v-j,o=(j*N+i)*stride+k,r=o+N*stride;
  return lerp(lerp(a[o],a[o+stride],p),lerp(a[r],a[r+stride],p),q);
};

// (the same for a plain grid: asked far more often than any other)
const bilinear1=(a,x,z)=>{
  let u=(x-X0)/CELL-.5,v=(z-Z0)/CELL-.5;u=u<0?0:u>N-1?N-1:u;v=v<0?0:v>N-1?N-1:v;
  let i=u|0,j=v|0;if(i>N-2)i=N-2;if(j>N-2)j=N-2;const p=u-i,q=v-j,o=j*N+i,r=o+N,b=a[o],c=a[r],t=b+(a[o+1]-b)*p;
  return t+(c+(a[r+1]-c)*p-t)*q;
};

const PROBE=[-1,-1,1,-1,-1,1,1,1,0,-1,0,1,0,0,-.5,-1,.5,-1];   // where a lot's ground is read

// (plain functions, not loops inside buildPlan: they run over every cell and compile far better alone)
// the banks too steep to build on, where the climb drops to the harbor, are left to the trees: no streets or lots
function steepBanks(j0,j1,height,shore,inCity,occ,palace){
  const most=(.42*2*CELL)**2,least=(.2*2*CELL)**2,flank=(.27*2*CELL)**2;
  for(let j=j0;j<j1;j++)for(let i=1,k=j*N+1;i<N-1;i++,k++){
    const dx=height[k+1]-height[k-1],dz=height[k+N]-height[k-N],g=dx*dx+dz*dz;
    if(g<=least||shore[k]<26||!inCity[k])continue;
    if(g>most||(X0+(i+.5)*CELL-palace.x)**2+(Z0+(j+.5)*CELL-palace.z)**2<490000){const o=(2*j)*OM+2*i;for(const q of [o,o+1,o+OM,o+OM+1])if(!(occ[q]&(WET|OUT)))occ[q]|=WOODS}
    // the steep side of a hill is left to turf, scrub and rock
    else if(g>flank){const o=(2*j)*OM+2*i;for(const q of [o,o+1,o+OM,o+OM+1])if(!(occ[q]&(WET|OUT)))occ[q]|=KEEP|STREAM}
  }
}
// the small ups and downs of yards, greens and lanes
function unevenGround(j0,j1,noise,height,shore,road,sd,inCity,flat){
  for(let j=j0;j<j1;j++){const z=Z0+(j+.5)*CELL;
    let i0=0,i1=N-1;while(i0<N&&!inCity[j*N+i0])i0++;while(i1>i0&&!inCity[j*N+i1])i1--;if(i0===N)continue;
    noise.row(ROW_A,z,27,71,i0,i1);noise.row(ROW_B,z,11,72,i0,i1);
    for(let i=i0,k=j*N+i0;i<=i1;i++,k++){if(!inCity[k]||shore[k]<30||sd[k]<12||road[2*k]>40||flat[k]||height[k]<2)continue;
      height[k]=Math.max(1.6,height[k]+((ROW_A[i]-.5)*.8+(ROW_B[i]-.5)*.3)*smoothstep(30,70,shore[k])*(1-road[2*k]/40))}}
}

// valueNoise2(x/s,z/s,base+k), remembering for each k the four corners of the lattice square it last stood in: along a row nearly every
// call lands in the same one
function latticeNoise(base){
  const at=new Float64Array(128*6).fill(NaN);
  const one=(x,z,s,k)=>{
    const u=x/s,v=z/s,iu=Math.floor(u),iv=Math.floor(v),a=u-iu,b=v-iv,fu=a*a*(3-2*a),fv=b*b*(3-2*b),o=k*6;
    let p,q,r,t;
    if(at[o]===iu&&at[o+1]===iv){p=at[o+2];q=at[o+3];r=at[o+4];t=at[o+5]}
    else{const seed=base+k;at[o]=iu;at[o+1]=iv;at[o+2]=p=hash2(iu,iv,seed);at[o+3]=q=hash2(iu+1,iv,seed);at[o+4]=r=hash2(iu,iv+1,seed);at[o+5]=t=hash2(iu+1,iv+1,seed)}
    const x0=p+(q-p)*fu,x1=r+(t-r)*fu;
    return x0+(x1-x0)*fv;
  };
  // the same for cells i0..i1 of a row of the plan's grid, into out
  one.row=(out,z,s,k,i0,i1)=>{
    const seed=base+k,v=z/s,iv=Math.floor(v),b=v-iv,fv=b*b*(3-2*b);let was=NaN,p=0,q=0,r=0,t=0;
    for(let i=i0;i<=i1;i++){const u=(X0+(i+.5)*CELL)/s,iu=Math.floor(u),a=u-iu,fu=a*a*(3-2*a);
      if(iu!==was){was=iu;p=hash2(iu,iv,seed);q=hash2(iu+1,iv,seed);r=hash2(iu,iv+1,seed);t=hash2(iu+1,iv+1,seed)}
      const x0=p+(q-p)*fu,x1=r+(t-r)*fu;out[i]=x0+(x1-x0)*fv}
  };
  return one;
}
// the nearest stretch of coast, handed from cell to neighbor: sweep(j,dir) goes over one row
function coastSweeper(coast,near,dist){
  const nc=coast.length,S=new Float64Array(nc*5);
  for(let s=0;s<nc;s++){const a=coast[s],b=coast[(s+1)%nc],dx=b[0]-a[0],dz=b[1]-a[1];S.set([a[0],a[1],dx,dz,dx*dx+dz*dz||1],s*5)}
  const offer=(k,i,j,o)=>{const s=near[o];if(s<0||dist[o]>dist[k]+6)return;
    const q=s*5,ax=S[q],az=S[q+1],dx=S[q+2],dz=S[q+3],px=X0+(i+.5)*CELL,pz=Z0+(j+.5)*CELL;
    let t=((px-ax)*dx+(pz-az)*dz)/S[q+4];t=t<0?0:t>1?1:t;const ex=px-ax-dx*t,ez=pz-az-dz*t,d=Math.sqrt(ex*ex+ez*ez);if(d<dist[k]){dist[k]=d;near[k]=s}};
  // (nearly every neighbor names the same stretch, and then there is nothing to ask)
  return (j,dir)=>{
    const up=j-dir>=0&&j-dir<N,row=j*N,prev=(j-dir)*N;
    for(let m=0;m<N;m++){const i=dir>0?m:N-1-m,k=row+i;if(i>0&&near[k-1]!==near[k])offer(k,i,j,k-1);
      if(up){const o=prev+i;if(near[o]!==near[k])offer(k,i,j,o);if(i>0&&near[o-1]!==near[k])offer(k,i,j,o-1);if(i<N-1&&near[o+1]!==near[k])offer(k,i,j,o+1)}}
    for(let i=N-2,k=row+i;i>=0;i--,k--)if(near[k+1]!==near[k])offer(k,i,j,k+1);
    for(let i=1,k=row+1;i<N;i++,k++)if(near[k-1]!==near[k])offer(k,i,j,k-1);
  };
}
function signShore(shore,land,dist){for(let k=0;k<N*N;k++){const d=dist[k]<9000?dist[k]:9000;shore[k]=land[k]?d:-d}}
// water and the country outside the wall, four fine cells to a cell
function wetRow(j,occ,shore,dCliff,dQuay,inCity){
  for(let i=0;i<N;i++){const k=j*N+i,s=shore[k];let b=0;
    if(s<(dCliff[k]<60?15:dQuay[k]<80?13:30))b=WET;
    else if(!inCity[k])b=OUT;
    if(b){const o=(2*j)*OM+2*i;occ[o]=b;occ[o+1]=b;occ[o+OM]=b;occ[o+OM+1]=b}}
}
function westRow(j,inCity,shore,height,noise){
  for(let i=0;i<N;i++){const k=j*N+i;if(inCity[k]||shore[k]<20)continue;const x=X0+(i+.5)*CELL,z=Z0+(j+.5)*CELL,f=smoothstep(60,420,M.GATE.x-x)*smoothstep(20,200,shore[k]);
    if(f>0)height[k]+=f*(noise(x,z,330,5)*16+noise(x,z,110,6)*3-6);if(height[k]<1.4)height[k]=1.4}
}
function glowFrom(g,glow){for(let k=0;k<N*N;k++){const v=g[k];if(v)glow[k]=v<255?v:255}}
// which points of the 16 m grid have dry land in a square they bound: the hills are only worked out there
function dryNodes(shore,CG){
  const need=new Uint8Array(CG*CG);
  for(let j=0;j<N;j++){const o=((j+.5)/4|0)*CG;for(let i=0,k=j*N;i<N;i++,k++)if(shore[k]>=0){const q=o+((i+.5)/4|0);need[q]=need[q+1]=need[q+CG]=need[q+CG+1]=1}}
  return need;
}
// the swell of the city, every 16 m: cones of ground falling from the crest points (x,z,height)
function swellRow(j,CG,rise,crest,noise,need){
  const z=Z0+j*16;for(let i=0;i<CG;i++){if(!need[j*CG+i])continue;const x=X0+i*16;
    const spur=.72+noise(x,z,330,3)*.6,least=M.RISE.grade*Math.min(1,spur);
    let up=0;for(let n=0,m=crest.length;n<m;n+=3){const top=crest[n+2],far=(top-up)/least;if(far<=0)break;const dx=x-crest[n],dz=z-crest[n+1],d2=dx*dx+dz*dz;if(d2>=far*far)continue;const r=Math.sqrt(d2),h=top-M.RISE.grade*r*lerp(1,spur,smoothstep(80,420,r));if(h>up)up=h}
    if(up>16)up=Math.min(up,2.2+Math.max(0,lineDist(x,z,M.HARBOR)[0]-40)*M.RISE.quay);
    rise[j*CG+i]=up}
}
function valley(k0,k1,sd,at,shore,height,y0,y1,sLen){
  for(let k=k0;k<k1;k++){const d=sd[k];if(d>150||shore[k]<=0)continue;const bed=lerp(y0,y1,at[k]/sLen),bank=bed+2.2;
    let h=lerp(bank,height[k],smoothstep(14,150,d));
    if(d<11)h=lerp(bed-.4,h,smoothstep(2.5,11,d));
    height[k]=h}
}

const ROW_A=new Float64Array(N),ROW_B=new Float64Array(N);
// which neighborhood each cell of a row belongs to, and the street where two meet
function hoodRow(j,hoodOf,land,inCity,occ,noise,near2){
  const z=Z0+(j+.5)*CELL;let i0=0,i1=N-1;while(i0<N&&(!land[j*N+i0]||!inCity[j*N+i0]))i0++;while(i1>i0&&(!land[j*N+i1]||!inCity[j*N+i1]))i1--;
  if(i0===N)return;noise.row(ROW_A,z,95,14,i0,i1);noise.row(ROW_B,z,95,15,i0,i1);
  for(let i=i0;i<=i1;i++){
    const k=j*N+i;if(!land[k]||!inCity[k])continue;
    const x=X0+(i+.5)*CELL,wx=x+(ROW_A[i]-.5)*34,wz=z+(ROW_B[i]-.5)*34,list=near2(i,j);
    let d1=1e18,d2=1e18,a=null,b=null;
    for(let n=0,m=list.length;n<m;n++){const h=list[n],ex=wx-h.x,ez=wz-h.z,d=ex*ex+ez*ez;if(d<d1){d2=d1;b=a;d1=d;a=h}else if(d<d2){d2=d;b=h}}
    if(!a)continue;
    hoodOf[k]=a.id;const far=Math.sqrt((x-a.x)*(x-a.x)+(z-a.z)*(z-a.z));if(far>a.R)a.R=far;
    if(b){const sw=Math.min(KINDS[a.kind].sw,KINDS[b.kind].sw);
      // the two half widths either side of the line between them, in meters
      const gap=(Math.sqrt(d2)-Math.sqrt(d1))/2;
      if(gap<sw/2+1.2){const o=(2*j)*OM+2*i;for(let n=0;n<4;n++){const q=o+(n&1)+(n>>1)*OM,qx=X0+(q%OM+.5)*OC,qz=Z0+((q/OM|0)+.5)*OC,ex=qx+wx-x,ez=qz+wz-z;
        if(!(occ[q]&(WET|OUT|WOODS|KEEP|STREAM))&&Math.abs(Math.sqrt((ex-b.x)*(ex-b.x)+(ez-b.z)*(ez-b.z))-Math.sqrt((ex-a.x)*(ex-a.x)+(ez-a.z)*(ez-a.z)))/2<sw/2)occ[q]|=STREET}}
    }
  }
}
// where a road from a to b crosses the stream (S: x,z per point): call f(x,z,ex,ez,den,fx,fz) for each, downstream in order
function crossings(a,b,S,f){
  const ax=a[0],az=a[1],ex=b[0]-ax,ez=b[1]-az;
  for(let j=2,n=S.length;j<n;j+=2){const cx=S[j-2],cz=S[j-1],fx=S[j]-cx,fz=S[j+1]-cz,den=ex*fz-ez*fx;if(!den)continue;
    const t=((cx-ax)*fz-(cz-az)*fx)/den,u=((cx-ax)*ez-(cz-az)*ex)/den;if(t<0||t>=1||u<0||u>=1)continue;
    f(ax+ex*t,az+ez*t,ex,ez,den,fx,fz)}
}

/* ---------- the plan ---------- */
export async function buildPlan(seed=SEED,{tick=async()=>{}}={}){
  const rand=mulberry32((seed^0x41524954)>>>0),ra=(a,b)=>a+(b-a)*rand(),noise=latticeNoise(seed*131);
  const P={seed,places:[],decks:[],solids:[]};
  const height=P.height=new Float32Array(N*N),shore=P.shore=new Float32Array(N*N);
  const cover=P.cover=new Uint8Array(N*N*4),road=P.road=new Uint8Array(N*N*2),glow=P.glow=new Uint8Array(N*N);
  const heightAt=(x,z)=>bilinear1(height,x,z),shoreAt=(x,z)=>bilinear1(shore,x,z);

  /* --- the waterline: which side, and the exact distance to it --- */
  const land=new Uint8Array(N*N),coast=M.COAST,nc=coast.length;
  fillPolygon(coast,N,CELL,k=>land[k]=1);
  const dist=new Float32Array(N*N).fill(1e9),near=new Int16Array(N*N).fill(-1);
  for(let s=0;s<nc;s++){const a=coast[s],b=coast[(s+1)%nc];nearSeg(N,CELL,a[0],a[1],b[0],b[1],8,(k,d)=>{if(d<dist[k]){dist[k]=d;near[k]=s}})}
  await tick(.02);
  // carry the nearest segment outward in two sweeps, each row taken from both ends
  const sweep=coastSweeper(coast,near,dist);
  for(const dir of [1,-1])for(let n=0;n<N;n++){sweep(dir>0?n:N-1-n,dir);if((n&15)===15)await tick(.04)}
  await tick(.06);
  signShore(shore,land,dist);
  const work=[dist,new Float32Array(N*N)];   // two grids to work on, used over and over: fresh ones cost more than what is done in them
  // the crag of Sercie Tower is dry land of its own, off the cliffs (sercie.js)
  const crag=[],SC=M.SERCIE;nearSeg(N,CELL,SC.x,SC.z,SC.x,SC.z,SERC.REACH,k=>{const s=SERC.shoreOf(X0+(k%N+.5)*CELL,Z0+((k/N|0)+.5)*CELL);if(s>shore[k]&&!land[k]){shore[k]=s;crag.push(k)}});
  await tick(.08);

  /* --- what kind of shore: beach, cliff or harbor wall --- */
  const dCliff=new Float32Array(N*N).fill(1e3),dQuay=new Float32Array(N*N).fill(1e3),quaySegs=[];
  for(let s=0;s<nc;s++){
    const a=coast[s],b=coast[(s+1)%nc],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
    const cliff=lineDist(mx,mz,M.CLIFF.pts)[0]<170,quay=!cliff&&lineDist(mx,mz,M.HARBOR)[0]<130;
    if(quay)quaySegs.push(s);
    const f=cliff?dCliff:quay?dQuay:null;
    if(f){nearMin(f,a[0],a[1],b[0],b[1],cliff?330:240);await tick(.09)}
  }
  const cliffAt=(()=>{const pts=M.CLIFF.pts,h=M.CLIFF.h,at=[0];for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    return (x,z)=>{const s=lineDist(x,z,pts)[1];let i=1;while(i<pts.length-1&&at[i]<s)i++;return lerp(h[i-1],h[i],clamp((s-at[i-1])/(at[i]-at[i-1]),0,1))}})();

  const stream=resample(M.STREAM.pts,6),sLen=lengthOf(M.STREAM.pts),BED=[22,16];
  /* --- the landform --- */
  // the door: on dry sand, 14.5 m in from the water, on the map's x
  const door=(()=>{const x=M.PLACES.door.x;for(let z=M.PLACES.door.z-200;z<M.PLACES.door.z+300;z+=.5)if(shoreAt(x,z)>=14.5)return {x,z};return M.PLACES.door})();
  const palace=M.PLACES.palace;
  // the line of sight from the door to the dome: the ground stays low under it
  const sight=[[door.x,door.z],[palace.x,palace.z]],sdx=palace.x-door.x,sdz=palace.z-door.z,sL=Math.hypot(sdx,sdz);
  // the swell of the city is slow, so it is worked out every 16 m and read between
  const CG=N/4+1,rise=new Float32Array(CG*CG),need=dryNodes(shore,CG);
  // the climb to the palace: cones of ground falling from the forecourt and from every high stretch of cliff
  const pal={x:palace.x,z:palace.z,yaw:yawTo(palace,palace.face)},crest=[];
  for(let lx=-160;lx<=160;lx+=40)for(let lz=-200;lz<=150;lz+=50){const [x,z]=toWorld(pal,lx,lz);crest.push([x,z,M.RISE.fore])}
  for(const [x,z] of resample(M.CLIFF.pts,40)){const h=cliffAt(x,z);if(h>40)crest.push([x,z,h])}
  const peaks=Float64Array.from([...crest].sort((a,b)=>b[2]-a[2]).flat());   // highest first: the walk can stop early
  for(let j=0;j<CG;j++){swellRow(j,CG,rise,peaks,noise,need);if((j&31)===31)await tick(.1)}
  const heightRow=(j,height,shore,dCliff,dQuay,rise,noise)=>{const z=Z0+(j+.5)*CELL,cj=(j+.5)/4|0,v=(j+.5)/4-cj;
    for(let i=0;i<N;i++){const k=j*N+i,x=X0+(i+.5)*CELL,s=shore[k];
      // a cliff face is a ramp across the shore distance (not the grid's own steps), pushed in and out into ribs and coves
      const face=dCliff[k]<30&&s<22&&s>-22?clamp((s+3+(noise(x,z,47,41)-.5)*8+(noise(x,z,17,42)-.5)*3)/14,0,1):1;
      if(s<0){
        const d=-s;let h=d<60?-d*8/60:-8-Math.min(22,(d-60)*22/240);
        if(dCliff[k]<60)h=Math.min(h,lerp(-12-Math.min(18,d*.3),h,smoothstep(20,60,dCliff[k])));
        else if(dQuay[k]<40)h=Math.min(h,-4-Math.min(4,d*.04));
        if(face<1&&face>0)h=lerp(h,cliffAt(x,z),face);
        height[k]=h;continue;
      }
      const ci=(i+.5)/4|0,u=(i+.5)/4-ci,o=cj*CG+ci,land_=landAt(i,j),C=land_.h;
      const beach=s<18?s*.11:1.98+Math.min(s-18,200)*.012;
      let h=s<18?beach:lerp(beach,Math.max(C,beach),smoothstep(18,270,s));
      const q=1-smoothstep(20,230,dQuay[k]);
      if(q>0)h=lerp(h,Math.min(h,2.2+Math.max(0,s-30)*.05),q);
      // the climb, rounded into what was there
      const up=lerp(lerp(rise[o],rise[o+1],u),lerp(rise[o+CG],rise[o+CG+1],u),v),lift=up*smoothstep(0,30,s),near=Math.max(0,6-Math.abs(h-lift))/6;
      h=Math.max(h,lift+(lift>h?land_.n*smoothstep(8,30,lift)*(1-smoothstep(52,66,lift)):0))+near*near*1.5*smoothstep(2,12,lift);
      const c=1-smoothstep(30,320,dCliff[k]);
      if(c>0){h=lerp(h,cliffAt(x,z),c)}
      if(face<1)h=lerp(-10,h,face);
      height[k]=h;
    }
  };
  const landform=shapeLand({noise,door,palace,hills:M.HILLS,ridges:M.RIDGES,stream,bed:BED});
  const LG=N/4+1,LH=new Float32Array(LG*LG),LN=new Float32Array(LG*LG),lo_={h:0,n:0};
  for(let j=0;j<LG;j++){for(let i=0;i<LG;i++){if(!need[j*LG+i])continue;const x=X0+i*16,z=Z0+j*16,q=landform(x,z);LH[j*LG+i]=q.h;LN[j*LG+i]=q.n}if((j&31)===31)await tick(.1)}
  const landAt=(i,j)=>{const u=(i+.5)/4,v=(j+.5)/4,a=u|0,b=v|0,p=u-a,q=v-b,o=b*LG+a;lo_.h=lerp(lerp(LH[o],LH[o+1],p),lerp(LH[o+LG],LH[o+LG+1],p),q);lo_.n=lerp(lerp(LN[o],LN[o+1],p),lerp(LN[o+LG],LN[o+LG+1],p),q);return lo_};
  for(let j=0;j<N;j++){heightRow(j,height,shore,dCliff,dQuay,rise,noise);if((j&15)===15)await tick(.1+.1*j/N)}
  for(const k of crag)height[k]=SERC.bedOf(shore[k],height[k]);
  // west of the wall the country rolls
  const cityPoly=[[M.WALL[0][0],Z0-10],...M.WALL,[M.WALL[M.WALL.length-1][0]+40,M.WALL[M.WALL.length-1][1]+260],[M.WALL[M.WALL.length-1][0]+420,Z0+END+10],[X0+END+10,Z0+END+10],[X0+END+10,Z0-10]];
  const inCity=new Uint8Array(N*N);fillPolygon(cityPoly,N,CELL,k=>inCity[k]=1);
  for(let j=0;j<N;j++){westRow(j,inCity,shore,height,noise);if((j&63)===63)await tick(.2)}
  await tick(.21);
  // little cliffs: the ground steps down toward `face`
  const rockAt=[];
  for(const q of M.SCARPS){const a=q.face*Math.PI/180,fx=Math.sin(a),fz=-Math.cos(a),R=q.len/2+70;
    nearSeg(N,CELL,q.x,q.z,q.x,q.z,R,k=>{if(shore[k]<30||dQuay[k]<120)return;const x=X0+(k%N+.5)*CELL,z=Z0+((k/N|0)+.5)*CELL,
      along=(x-q.x)*-fz+(z-q.z)*fx,out=(x-q.x)*fx+(z-q.z)*fz+(noise(x,z,37,61)-.5)*14,t=1-smoothstep(q.len*.3,q.len*.55,Math.abs(along));
      if(t<=0)return;const step=smoothstep(-3.5,3.5,out),back=1-smoothstep(10,66,Math.abs(out));
      height[k]=Math.min(Math.max(79,height[k]),Math.max(1.6,height[k]+q.drop*t*back*(.5-step)));if(Math.abs(out)<4.5&&t>.45)rockAt.push(k)})}

  /* --- level ground for the landmarks --- */
  const flatten=(o,w,d,blend,y)=>nearRect(N,CELL,o,w,d,blend,(k,q)=>{if(shore[k]>0)height[k]=lerp(y,height[k],smoothstep(0,blend,q))});
  const place=(id,o,extra)=>{const p={id,x:o.x,z:o.z,y:0,yaw:0,...extra};P.places.push(p);return p};
  const facing=(o)=>({x:o.x,z:o.z,yaw:o.face?yawTo(o,o.face):0});
  const site=(id,def,w,d,extra={},blend=28,y=null)=>{const o=facing(def),h=y??Math.max(1.9,heightAt(o.x,o.z));flatten(o,w,d,blend,h);return place(id,o,{y:h,yaw:o.yaw,w,d,...extra})};
  const pl=M.PLACES;
  // the palace platform: its front edge 150 m before the middle, its back running to the cliffs
  const palTerrace={...pal};
  {const [x,z]=toWorld(pal,0,70);palTerrace.x=x;palTerrace.z=z}
  flatten(palTerrace,420,440,190,pl.palace.y);
  // the forecourt lies a flight below the platform: level at the foot of the steps, the ground under the steps kept below them
  nearRect(N,CELL,pal,1300,940,0,k=>{if(shore[k]<=20)return;const dx=X0+(k%N+.5)*CELL-pal.x,dz=Z0+((k/N|0)+.5)*CELL-pal.z,c=Math.cos(pal.yaw),s=Math.sin(pal.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;
    // west of the building the gardens fall only gently, however near the harbor lies; the hill drops away beyond them
    if(lx<-200){const w=(1-smoothstep(440,640,-lx))*smoothstep(-330,-140,lz)*smoothstep(10,45,shore[k])*smoothstep(12,40,dCliff[k]),t=pl.palace.y-Math.max(0,-lx-225)*.085;if(t>height[k])height[k]=lerp(height[k],t,w)}
    if(lz>-150||Math.abs(lx)>170)return;const t=lz<-198?M.RISE.fore-Math.max(0,-225-lz)*M.RISE.grade:lerp(M.RISE.fore,pl.palace.y,(lz+198)/48)-.5,w=(1-smoothstep(60,170,Math.abs(lx)))*smoothstep(-470,-330,lz);
    height[k]=lerp(height[k],t,w)});
  place('palace',pal,{y:pl.palace.y,yaw:pal.yaw,w:pl.palace.w,d:pl.palace.d});
  await tick(.22);
  const lib=facing(pl.library),libY=(()=>{const [x,z]=toWorld(lib,0,-105);return Math.max(3,heightAt(x,z))})();
  {const [x,z]=toWorld(lib,0,-14);flatten({x,z,yaw:lib.yaw},pl.library.w+16,pl.library.d+32,60,libY)}
  place('library',lib,{y:libY,yaw:lib.yaw,w:pl.library.w,d:pl.library.d,rise:2.4});
  // the college around a quad beside the library
  const quad={...M.QUAD,yaw:lib.yaw};
  flatten(quad,150,132,45,libY);
  const hall=(lx,lz,turn,w,d,floors,more)=>{const [x,z]=toWorld(quad,lx,lz);return place('college',{x,z},{y:libY,yaw:quad.yaw+turn,w,d,floors,...more})};
  const loft=roofWorks(hall(0,52,0,96,22,4,{terrace:true}));   // the one with a roof to walk on (college-roof.js)
  hall(-62,0,-Math.PI/2,80,20,3);hall(62,0,Math.PI/2,80,20,3);hall(-40,-54,0,46,16,3);hall(40,-54,0,46,16,3);
  place('quad',quad,{y:libY,yaw:quad.yaw,w:104,d:84});
  await tick(.23);
  site('barbitseum',pl.barbitseum,208,208,{r:pl.barbitseum.r},50);
  const sq=site('square',pl.square,pl.square.w,pl.square.d,{},40);
  site('mosaic',pl.mosaic,pl.mosaic.r*2,pl.mosaic.r*2,{r:pl.mosaic.r},34,sq.y);
  site('tega',pl.tega,pl.tega.w,pl.tega.d);
  for(const [i,s] of M.SCHOOLS.entries())site('school',{...s,face:pl.barbitseum},60,40,{seed:i,name:SCHOOL_NAMES[i],key:SCHOOL_KEYS[i]});   // (Gado's own is not found on his map)
  site('oboras',{...pl.oboras,face:{x:pl.oboras.x+40,z:pl.oboras.z-18}},pl.oboras.w,pl.oboras.d,{floors:4},16);
  site('market',pl.gatemarket,pl.gatemarket.w,pl.gatemarket.d,{kind:'gate'});
  site('market',pl.fishmarket,pl.fishmarket.w,pl.fishmarket.d,{kind:'fish'});
  // the forecourt at the head of the Sercies' bridge, and the tower across the water
  const yard=SERC.yard,yardY=heightAt(yard.x,yard.z),sercie=place('sercie',M.SERCIE,{name:'Sercie Tower',y:yardY+SERC.RISE,yaw:M.SERCIE.yaw,w:64,d:62,head:yardY});
  nearRect(N,CELL,yard,yard.w,yard.d,16,(k,q)=>{if(shore[k]>9)height[k]=lerp(yardY,height[k],smoothstep(1,16,q))});
  const tower=SERC.sercieWalks(sercie.y,yardY);
  await tick(.24);

  /* --- the stream's green valley --- */
  const sd=new Float32Array(N*N).fill(1e3);let bedAt;
  {
    const [y0,y1]=BED;
    const at=new Float32Array(N*N);let s=0;
    for(let i=1;i<stream.length;i++){const a=stream[i-1],b=stream[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);nearStream(sd,at,a[0],a[1],b[0],b[1],150,s,L);s+=L;if((i&31)===31)await tick(.25)}
    // (in slices of 64k cells)
    for(let k=0;k<N*N;k+=65536){valley(k,Math.min(N*N,k+65536),sd,at,shore,height,y0,y1,sLen);await tick(.26)}
    bedAt=k=>lerp(y0,y1,at[k]/sLen);
    P.stream=new Float32Array(stream.length*4);let u=0;
    stream.forEach((p,i)=>{if(i)u+=Math.hypot(p[0]-stream[i-1][0],p[1]-stream[i-1][1]);P.stream.set([p[0],lerp(y0,y1,u/sLen),p[1],M.STREAM.w],i*4)});
  }
  await tick(.27);

  /* --- occupancy: water, wall country, woods --- */
  const occ=new Uint8Array(OM*OM);
  for(let j=0;j<N;j++){wetRow(j,occ,shore,dCliff,dQuay,inCity);if((j&127)===127)await tick(.28)}
  nearSeg(OM,OC,SC.x,SC.z,SC.x,SC.z,58,k=>occ[k]=WET);
  for(let i=1;i<M.WOODS.length;i++){const a=M.WOODS[i-1],b=M.WOODS[i];nearWoods(occ,noise,a[0],a[1],b[0],b[1])}
  // the banks too steep to build on, where the climb drops to the harbor, are left to the trees: no streets or lots
  for(let j=1;j<N-1;j+=128){steepBanks(j,Math.min(N-1,j+128),height,shore,inCity,occ,palace);await tick(.29)}
  for(const k of rockAt){const i=k%N,j=k/N|0,o=(2*j)*OM+2*i;for(const q of [o,o+1,o+OM,o+OM+1])occ[q]|=KEEP}
  for(const q of M.MARSH)nearSeg(OM,OC,q.x,q.z,q.x,q.z,q.r,k=>{if(!(occ[k]&(WET|OUT)))occ[k]|=KEEP|STREAM});
  await tick(.3);
  const stampLine=(pts,hw,bit)=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];stampBit(occ,bit,a[0],a[1],b[0],b[1],typeof hw==='number'?hw:(hw[i-1]+hw[i])/2)}};

  /* --- main roads --- */
  const elbow=curve(M.ELBOW.pts,false,8);
  const roads=[];
  {
    const ring=curve(M.RING,true,10),legHalf=p=>{const d=Math.hypot(p[0]-M.APEX.x,p[1]-M.APEX.z);return (M.RING_W+(M.APEX_W-M.RING_W)*clamp(1-d/480,0,1))/2};
    roads.push({id:'ring',w:M.RING_W,pts:ring,hw:ring.map(legHalf)});
    const way=resample(M.PALACE_WAY,8).map(p=>[p[0],p[1]]);
    roads.push({id:'palace',w:M.APEX_W,pts:way,hw:way.map(()=>M.APEX_W/2)});
    for(const r of M.ROADS){const pts=curve(r.pts,false,10);roads.push({id:r.id,w:r.w,pts,hw:pts.map(()=>r.w/2)})}
  }
  P.roads=roads.map(r=>({id:r.id,w:r.w,pts:Float32Array.from(r.pts.flat()),hw:Float32Array.from(r.hw)}));
  {
    const R=roads[0].pts;let s=0;const out=new Float32Array(R.length*4);
    R.forEach((p,i)=>{if(i)s+=Math.hypot(p[0]-R[i-1][0],p[1]-R[i-1][1]);out.set([p[0],0,p[1],s],i*4)});P.ring={pts:out,length:s};
  }
  for(const r of roads){stampLine(r.pts,r.hw.map(h=>h+.3),ROAD);
    // closeness to a main road, for the ground shader
    for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],h=(r.hw[i-1]+r.hw[i])/2;nearSeg(N,CELL,a[0],a[1],b[0],b[1],h+24,(k,d)=>{const v=d<=h?255:255*(1-(d-h)/24)|0;if(v>road[2*k])road[2*k]=v})}
    await tick(.31)}
  stampLine(elbow,M.ELBOW.w/2+.3,STREET);
  // the great roads climb gently: cut into the crowns, banked across the hollows
  {
    const held=P.places.filter(p=>p.w&&p.id!=='quad'&&p.id!=='college'&&p.id!=='wall').concat(yard);
    const fixed=(x,z)=>held.some(p=>{const c=Math.cos(p.yaw),s_=Math.sin(p.yaw),dx=x-p.x,dz=z-p.z;return Math.abs(dx*c-dz*s_)<p.w/2+6&&Math.abs(dx*s_+dz*c)<p.d/2+6});
    const net=gradeNet({lines:roads.map(r=>({pts:r.pts,hw:r.hw})),grade:.07,fixed:(x,z)=>fixed(x,z)||sd[clamp((z-Z0)/CELL|0,0,N-1)*N+clamp((x-X0)/CELL|0,0,N-1)]<14,
      at:(x,z)=>{const h=heightAt(x,z),i=clamp((x-X0)/CELL|0,0,N-1),j=clamp((z-Z0)/CELL|0,0,N-1),k=j*N+i;return sd[k]<14?bedAt(k)+2.2:h}});
    await tick(.315);
    stampGrade({work,net,height,shore,nearGrade,blend:44,skip:k=>sd[k]<9||shore[k]<14});
    await tick(.32);
  }

  const eye=heightAt(door.x,door.z)+1.45,aim=pl.palace.y+5,spread=200/sL;
  const alongOf=(x,z)=>((x-door.x)*sdx+(z-door.z)*sdz)/sL,latOf=(x,z)=>Math.abs((x-door.x)*sdz-(z-door.z)*sdx)/sL;
  const over=(x,z,r=0)=>{const a=alongOf(x,z);if(a<-10||a>sL-250)return Infinity;
    return latOf(x,z)-r>13+Math.max(0,a)*(spread+.003)?Infinity:eye+(aim-eye)*Math.max(0,a)/sL};
  /* --- reserved ground --- */
  const reserve=(o,w,d,pad,bit=KEEP)=>nearRect(OM,OC,o,w,d,pad,k=>occ[k]|=bit);
  for(const p of P.places){
    if(p.id==='palace'){reserve(palTerrace,460,460,6);const [x,z]=toWorld(pal,0,-185);reserve({x,z,yaw:pal.yaw},130,80,0);
      // the gardens to either side and back to the cliffs; paving only round the building itself
      const G=M.GARDEN,[gx,gz]=toWorld(pal,0,(G.z0+G.z1)/2);reserve({x:gx,z:gz,yaw:pal.yaw},G.x*2,G.z1-G.z0,4);
      const [bx,bz]=toWorld(pal,0,0);reserve({x:bx,z:bz,yaw:pal.yaw},412,304,0,PLAZA);
      // the forecourt: open paving from the foot of the steps out to where the great road arrives
      const [fx,fz]=toWorld(pal,0,-250),o={x:fx,z:fz,yaw:pal.yaw};reserve(o,120,120,0);reserve(o,96,120,0,PLAZA)}
    else if(p.id==='barbitseum')nearSeg(OM,OC,p.x,p.z,p.x,p.z,p.r+16,(k,d)=>occ[k]|=d<p.r+9?KEEP|PLAZA:KEEP);
    else if(p.id==='mosaic')nearSeg(OM,OC,p.x,p.z,p.x,p.z,p.r+3,k=>occ[k]|=KEEP|PLAZA);
    else if(p.id==='square'){reserve(p,p.w,p.d,3);reserve(p,p.w,p.d,0,PLAZA)}
    else if(p.id==='library'){const [x,z]=toWorld(p,0,-12);reserve({x,z,yaw:p.yaw},p.w,p.d+24,8);reserve({x,z,yaw:p.yaw},p.w,p.d+24,0,STREET)}
    else if(p.id==='quad'){reserve(p,150,132,0)}
    else if(p.id==='sercie'){reserve(yard,yard.w,yard.d,3);reserve(yard,yard.w,yard.d,0,PLAZA)}
    else if(p.id==='market'){reserve(p,p.w,p.d,2);reserve(p,p.w,p.d,0,PLAZA)}
    else if(p.id!=='college')reserve(p,p.w,p.d,5);
  }
  stampLine(M.WALL,9,KEEP);
  stampLine(stream.map(p=>[p[0],p[1]]),M.STREAM.w/2+10,STREAM);
  // small squares at the wells and bell towers, where there is room for them
  const squares=[];let civic,courts;
  const smallSquare=([px,pz],size,kind)=>{const at={x:px,z:pz};
    let o=null;const yaw=noise(at.x,at.z,300,9)*TAU;
    for(let r=0;r<=60&&!o;r+=10)for(let a=0;a<(r?8:1)&&!o;a++){const x=at.x+Math.cos(a*TAU/8)*r,z=at.z+Math.sin(a*TAU/8)*r;let ok=true;
      nearRect(OM,OC,{x,z,yaw},size,size,1,k=>{if(occ[k]&(WET|ROAD|KEEP|STREAM|WOODS|OUT|STREET))ok=false});if(ok)o={x,z,yaw}}
    if(!o)return;
    const y=Math.max(1.9,heightAt(o.x,o.z));nearRect(N,CELL,o,size,size,16,(k,q)=>{if(shore[k]>0&&road[2*k]<150)height[k]=lerp(y,height[k],smoothstep(0,16,q))});reserve(o,size,size,0,KEEP|PLAZA);
    const p=place(kind,o,{y,yaw:o.yaw,w:size,d:size});squares.push(p);return p;
  };
  {
    const RB=128,roadBins=new Map();for(const r of roads){if(r.id==='west')continue;for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],k=Math.floor(a[0]/RB)*4096+Math.floor(a[1]/RB);(roadBins.get(k)||roadBins.set(k,[]).get(k)).push(a,r.pts[i],r.hw[i])}}
    const roadNear=(x,z,max)=>{let bd=max*max,A=null,B=null,T=0,hw=0;const R=max+40;
      for(let u=Math.floor((x-R)/RB),u1=Math.floor((x+R)/RB),v1=Math.floor((z+R)/RB);u<=u1;u++)for(let v=Math.floor((z-R)/RB);v<=v1;v++){const L=roadBins.get(u*4096+v);if(!L)continue;
        for(let i=0;i<L.length;i+=3){const a=L[i],b=L[i+1],ax=a[0],az=a[1];if(ax-x>R||x-ax>R||az-z>R||z-az>R)continue;const dx=b[0]-ax,dz=b[1]-az,l2=dx*dx+dz*dz;let t=l2?((x-ax)*dx+(z-az)*dz)/l2:0;t=t<0?0:t>1?1:t;const ex=x-ax-dx*t,ez=z-az-dz*t,d=ex*ex+ez*ez;if(d<bd){bd=d;A=a;B=b;T=t;hw=L[i+2]}}}
      return A&&{x:lerp(A[0],B[0],T),z:lerp(A[1],B[1],T),dist:Math.sqrt(bd),hw}};
    // free ground, off every road, on a slope that will take a level square. `but`: a square this one may touch
    const freeAt=(o,but)=>{let ok=true,lo=1e9,hi=-1e9;
      for(let a=-2;a<=2&&ok;a++)for(let b=-2;b<=2;b++){const [x,z]=toWorld(o,a*o.w/4,b*o.d/4),h=heightAt(x,z);if(shoreAt(x,z)<14){ok=false;break}lo=Math.min(lo,h);hi=Math.max(hi,h)}
      if(!ok||hi-lo>(but?3.5:6.5))return false;
      const c=but&&Math.cos(but.yaw),sn=but&&Math.sin(but.yaw);
      nearRect(OM,OC,o,o.w,o.d,1,k=>{if(!(occ[k]&(WET|ROAD|KEEP|STREAM|WOODS|OUT|STREET)))return;
        if(but&&!(occ[k]&(WET|ROAD|OUT))){const dx=X0+(k%OM+.5)*OC-but.x,dz=Z0+((k/OM|0)+.5)*OC-but.z;if(Math.abs(dx*c-dz*sn)<but.w/2+3&&Math.abs(dx*sn+dz*c)<but.d/2+3)return}ok=false});
      return ok&&over(o.x,o.z,Math.hypot(o.w,o.d)/2)===Infinity};
    // level it (the main roads keep their own grade) and hold it: cobbled, never built on
    const take=(o,blend,paved,level)=>{const y=level??Math.max(1.9,heightAt(o.x,o.z));
      nearRect(N,CELL,o,o.w,o.d,blend,(k,q)=>{if(shore[k]>0&&road[2*k]<170)height[k]=lerp(y,height[k],smoothstep(0,blend,q))});
      reserve(o,o.w,o.d,0,paved?KEEP|STREET:KEEP);return y};
    P.markets=[...P.places].filter(p=>p.id==='market').map(p=>({x:p.x,z:p.z,y:p.y,yaw:p.yaw,w:p.w,d:p.d,trade:p.kind==='fish'?'fish':'food',district:p.kind==='fish'?'harbor':'gate'}));
    P.markets.push(...T_.reserveTown({seed,rand:mulberry32(seed+4177),free:freeAt,roadNear,take,place}));
    civic=T_.reserveCivic({free:freeAt,roadNear,take,place,heightAt});
    courts=P.courts=reserveCourts({seed,free:freeAt,roads,take,districtAt:T_.districtAt,heightAt,bounds:[M.GATE.x,-2700,2900,3200]});
  }
  // what stands on top of the hills, seen from everywhere
  const occAt_=(x,z)=>occ[clamp((z-Z0)/OC|0,0,OM-1)*OM+clamp((x-X0)/OC|0,0,OM-1)];
  // (near the brink of the steep side, with nothing but turf and rock before it)
  for(const h of M.HILLS)if(h.mark){const f=h.face*Math.PI/180,fx=Math.sin(f),fz=-Math.cos(f),r={rotunda:14.8,citadel:20,beacon:7.6}[h.mark],top=heightAt(h.x,h.z);
    let s=0;while(s<230&&heightAt(h.x+fx*(s+4),h.z+fz*(s+4))>top-5&&!(occAt_(h.x+fx*(s+r),h.z+fz*(s+r))&(ROAD|OUT|WET)))s+=4;s=Math.max(0,s-r-5);
    const at={x:h.x+fx*s,z:h.z+fz*s},y=heightAt(at.x,at.z),yaw=(180-h.face)*Math.PI/180,p=place('hillmark',at,{form:h.mark,name:h.mark[0].toUpperCase()+h.mark.slice(1),y,r:r+13,yaw});
    nearSeg(OM,OC,at.x,at.z,at.x+fx*70,at.z+fz*70,r+22,k=>{if(!(occ[k]&(WET|OUT|ROAD|KEEP|STREET|PLAZA)))occ[k]|=KEEP|STREAM});
    nearSeg(N,CELL,p.x,p.z,p.x,p.z,r+22,(k,d)=>{if(road[2*k]<170)height[k]=lerp(y,height[k],smoothstep(r+1,r+22,d))});nearSeg(OM,OC,p.x,p.z,p.x,p.z,r+3,k=>occ[k]|=KEEP|STREAM);
    for(const [lx,lz,q,top] of h.mark==='citadel'?[[-7.8,4.6,8.3,25],[10.2,-3.9,6,12],[1.5,-2.8,2.5,7],[3.9,9.9,4.6,6]]:[[0,0,h.mark==='beacon'?7.4:13.6,h.mark==='beacon'?41:25]]){const [x,z]=toWorld(p,lx,lz);P.solids.push({x,z,r:q,top:y+top})}}
  for(const b of M.BELLS)smallSquare(b,17,'belltower');
  M.WELLS.forEach((w,i)=>smallSquare(w,15,i%3===2?'fountain':'well'));
  // a lane from each civic front to the street, and the hillside the dungeon is cut into
  for(const c of [...civic,...courts]){
    if(c.lane){stampLine(c.lane,3,STREET)}
    if(c.site==='dungeon'){const R=Math.hypot(c.w/2+40,c.d/2+70);
      nearSeg(N,CELL,c.x,c.z,c.x,c.z,R,k=>{if(shore[k]<30||road[2*k]>60)return;const x=X0+(k%N+.5)*CELL,z=Z0+((k/N|0)+.5)*CELL,co=Math.cos(c.yaw),si=Math.sin(c.yaw),lx=(x-c.x)*co-(z-c.z)*si,lz=(x-c.x)*si+(z-c.z)*co;
        const t=smoothstep(c.d/2+1,c.d/2+9,lz)*(1-smoothstep(c.d/2+18,c.d/2+60,lz))*(1-smoothstep(c.w/2,c.w/2+26,Math.abs(lx)));
        if(t>0){height[k]=Math.max(height[k],c.y+13*t)}});
      const [bx,bz]=toWorld(c,0,c.d/2+17);reserve({x:bx,z:bz,yaw:c.yaw},c.w+10,30,0,KEEP|WOODS)}
  }
  // the crowns of the hills stay open: turf, rock and trees about whatever stands on top
  for(const h of M.HILLS)if(h.crown)nearSeg(OM,OC,h.x,h.z,h.x,h.z,h.crown*1.35,(k,d)=>{const x=X0+(k%OM+.5)*OC,z=Z0+((k/OM|0)+.5)*OC;if(d<h.crown*(.7+.65*noise(x,z,46,63))&&!(occ[k]&(WET|OUT|ROAD|KEEP|STREET|PLAZA)))occ[k]|=KEEP|STREAM});
  await tick(.33);

  /* --- neighborhoods: each has its own street grid, turned along the slope --- */
  const hoods=[];
  const kindAt=(x,z)=>T_.districtAt(seed,x,z);
  {
    const BIN=256,bins=new Map(),key=(x,z)=>Math.floor(x/BIN)*4096+Math.floor(z/BIN);
    const tooNear=(x,z,r)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const h of bins.get(key(x+a*BIN,z+b*BIN))||[])if((h.x-x)**2+(h.z-z)**2<Math.min(r,KINDS[h.kind].apart)**2)return true;return false};
    for(let n=0;n<26000;n++){
      const x=ra(M.GATE.x,2900),z=ra(-2700,3200);if(shoreAt(x,z)<40||x<M.GATE.x-100)continue;
      const kind=kindAt(x,z),T=KINDS[kind];if(tooNear(x,z,T.apart))continue;
      // along the contour, where there is a slope to follow
      const gx=heightAt(x+60,z)-heightAt(x-60,z),gz=heightAt(x,z+60)-heightAt(x,z-60);
      let angle=Math.hypot(gx,gz)>2.5?Math.atan2(gx,-gz):noise(x,z,520,13)*Math.PI;
      if(kind==='noble')angle=Math.atan2(M.APEX.z-palace.z,M.APEX.x-palace.x);
      angle+=(rand()-.5)*(kind==='old'?2.6:kind==='slum'?.9:.22);
      const h={x,z,kind,angle,id:hoods.length,R:0};hoods.push(h);
      const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(h);
    }
  }
  await tick(.35);
  // which neighborhood each cell belongs to; where two meet there is a street
  const hoodOf=new Int16Array(N*N).fill(-1);
  {
    const BIN=256,GW=Math.ceil(END/BIN),grid=Array.from({length:GW*GW},()=>[]);
    for(const h of hoods){const i=Math.floor((h.x-X0)/BIN),j=Math.floor((h.z-Z0)/BIN);
      for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const u=i+a,v=j+b;if(u>=0&&v>=0&&u<GW&&v<GW)grid[v*GW+u].push(h)}}
    // only the seeds that can be one of the nearest two anywhere in a tile (its half diagonal and the jitter: under 80 m) are tried there
    const TILE=16,TW=Math.ceil(N/TILE),tiles=new Array(TW*TW),near2=(i,j)=>{const t=(j/TILE|0)*TW+(i/TILE|0);if(tiles[t])return tiles[t];
      const list=grid[(j*CELL/BIN|0)*GW+(i*CELL/BIN|0)],cx=X0+((i/TILE|0)+.5)*TILE*CELL,cz=Z0+((j/TILE|0)+.5)*TILE*CELL,d=list.map(h=>Math.hypot(h.x-cx,h.z-cz)),far=(d.slice().sort((a,b)=>a-b)[1]??1e9)+160;
      return tiles[t]=list.filter((h,n)=>d[n]<=far)};
    for(let j=0;j<N;j++){hoodRow(j,hoodOf,land,inCity,occ,noise,near2);if((j&15)===15)await tick(.35+.08*j/N)}
  }
  const hoodAt=(x,z)=>{const i=Math.floor((x-X0)/CELL),j=Math.floor((z-Z0)/CELL);return i<0||j<0||i>=N||j>=N?-1:hoodOf[j*N+i]};
  const occAt=(x,z)=>{const i=Math.floor((x-X0)/OC),j=Math.floor((z-Z0)/OC);return i<0||j<0||i>=OM||j>=OM?WET:occ[j*OM+i]};

  /* --- district streets: rows along the slope with cross streets, all gently bent --- */
  const rows=[],crosses=[];
  for(const h of hoods){
    const T=KINDS[h.kind],c=Math.cos(h.angle),s=Math.sin(h.angle),R=h.R+20,old=h.kind==='old'||h.kind==='slum';
    const A=old?ra(4,9):ra(2,9),L=old?ra(28,48):ra(60,130),ph=rand()*TAU,B=old?ra(2,4):ra(0,4),L2=old?ra(22,40):ra(50,90);
    const bendV=u=>A*Math.sin(u/L+ph),bendU=v=>B*Math.sin(v/L2+ph*1.7),at=(u,v)=>{const U=u+bendU(v),V=v+bendV(u);return [h.x+U*c-V*s,h.z+U*s+V*c]};
    const run=(list,f,from,to,hw)=>{
      let cur=[];const flush=()=>{if(cur.length>2)list.push({pts:cur,hw,hood:h});cur=[]};
      for(let t=from;t<=to;t+=4){const p=f(t),o=occAt(p[0],p[1]),mine=hoodAt(p[0],p[1])===h.id;
        if(o&(WET|OUT|WOODS|KEEP|STREAM)){flush();continue}
        if(mine)cur.push(p);else{if(cur.length){cur.push(p);flush()}else if(hoodAt(...f(t+4))===h.id)cur.push(p)}}
      flush();
    };
    const space=T.sw+(T.d[0]+T.d[1])+(old?1.4:T.garden>.6?7:2.4);
    for(let v=-R+rand()*space;v<R;v+=space*ra(.94,1.1))run(rows,u=>at(u,v),-R,R,T.sw/2);
    for(let u=-R+rand()*T.block;u<R;u+=T.block*ra(.75,1.35))run(crosses,v=>at(u,v),-R,R,T.sw*(old?.42:.45));
    if((h.id&15)===15)await tick(.44);
  }
  for(let i=0;i<rows.length;i++){stampLine(rows[i].pts,rows[i].hw,STREET);if((i&63)===63)await tick(.46)}
  for(let i=0;i<crosses.length;i++){stampLine(crosses[i].pts,crosses[i].hw,STREET);if((i&63)===63)await tick(.48)}

  // every street as its stretches, for the paving (ground.js laneGrid): x0,z0,x1,z1, half the width, meters run at its start
  {const all=[...roads,{pts:elbow,hw:M.ELBOW.w/2},...rows,...crosses];let n=0;for(const l of all)n+=l.pts.length-1;const F=P.lanes=new Float32Array(n*6);n=0;
    for(const l of all){let s=0;for(let i=1;i<l.pts.length;i++){const a=l.pts[i-1],b=l.pts[i];F[n]=a[0];F[n+1]=a[1];F[n+2]=b[0];F[n+3]=b[1];F[n+4]=typeof l.hw==='number'?l.hw:(l.hw[i-1]+l.hw[i])/2;F[n+5]=s;n+=6;s+=Math.hypot(b[0]-a[0],b[1]-a[1])}}}

  const heldCells=new Uint8Array(N*N);   // the level ground of squares and landmarks: nothing after may tilt it
  /* --- lanes are graded too, more steeply; then the small ups and downs of yards, greens and lanes --- */
  const civicLanes=[...civic,...courts].filter(c=>c.lane).map(c=>({pts:c.lane,hw:2.6}));
  {
    const lines=[...rows,...crosses,...civicLanes,{pts:elbow,hw:M.ELBOW.w/2}],held=P.places.filter(p=>p.w&&p.id!=='quad'&&p.id!=='college'&&p.id!=='wall').concat(yard,courts);
    const holds=held.map(p=>({x:p.x,z:p.z,c:Math.cos(p.yaw),s:Math.sin(p.yaw),hw:p.w/2+3,hd:p.d/2+3,r:(p.w+p.d)/2+6}));
    const fixed=(x,z)=>{const i=clamp((x-X0)/CELL|0,0,N-1),j=clamp((z-Z0)/CELL|0,0,N-1);if(road[2*(j*N+i)]>200)return true;
      for(const p of holds){const dx=x-p.x,dz=z-p.z;if(dx<p.r&&dx>-p.r&&dz<p.r&&dz>-p.r&&Math.abs(dx*p.c-dz*p.s)<p.hw&&Math.abs(dx*p.s+dz*p.c)<p.hd)return true}return false};
    const net=gradeNet({lines,grade:.14,fixed,at:heightAt,most:3.5,every:12});
    await tick(.485);
    const level=held.map(p=>({x:p.x,z:p.z,yaw:p.yaw,w:p.w,d:p.d}));
    const flat=new Uint8Array(N*N);for(const p of level){nearRect(N,CELL,p,p.w,p.d,5,k=>{if(!flat[k])flat[k]=1});nearRect(N,CELL,p,p.w,p.d,1.6,k=>{flat[k]=2;heldCells[k]=1})}
    stampGrade({work,net,height,shore,nearGrade,blend:18,skip:k=>sd[k]<11||shore[k]<14||road[2*k]>200||flat[k]===2});
    await tick(.49);
    for(let j=0;j<N;j+=128){unevenGround(j,Math.min(N,j+128),noise,height,shore,road,sd,inCity,flat);await tick(.495)}
  }

  aprons({sites:[...civic,...courts],height,shore,skip:k=>heldCells[k]||road[2*k]>200||sd[k]<14});
  // the civic ground is left dead level, whatever ran past it
  for(const c of [...civic,...courts])nearRect(N,CELL,c,c.w,c.d,1.6,k=>{if(shore[k]>0){height[k]=c.y;heldCells[k]=1}});
  for(const c of courts)nearRect(N,CELL,c,c.w,c.d,3.4,k=>{if(shore[k]>0&&road[2*k]<120){height[k]=c.y;heldCells[k]=1}});
  for(const p of P.places)if(p.id==='school'||p.id==='tega')nearRect(N,CELL,p,p.w,p.d,4,(k,q)=>{if(shore[k]>0){height[k]=lerp(p.y,height[k],smoothstep(1.6,4,q));heldCells[k]=1}});

  /* --- lots along every frontage --- */
  const HB=32,HW=512,hash=new Array(HW*HW),lots=[],boxes=[],roofRoom=5.5;
  const hkey=(i,j)=>((i+256)&511)*HW+((j+256)&511),none=[];
  let last={x:1e9,z:1e9,hw:0,hd:0,c:1,s:0};   // (what stood in the way of the one before most often stands in the way again)
  const free=b=>{if(boxesOverlap(b,last,.02))return false;const r=Math.sqrt(b.hw*b.hw+b.hd*b.hd);
    for(let i=Math.floor((b.x-r)/HB),i1=Math.floor((b.x+r)/HB);i<=i1;i++)for(let j=Math.floor((b.z-r)/HB),j1=Math.floor((b.z+r)/HB);j<=j1;j++){const L=hash[hkey(i,j)]||none;for(let n=0,m=L.length;n<m;n++)if(boxesOverlap(b,L[n],.02)){last=L[n];return false}}return true};
  const claim=(b,again)=>{const r=Math.hypot(b.hw,b.hd);
    for(let i=Math.floor((b.x-r)/HB),i1=Math.floor((b.x+r)/HB);i<=i1;i++)for(let j=Math.floor((b.z-r)/HB),j1=Math.floor((b.z+r)/HB);j<=j1;j++){const k=hkey(i,j),L=hash[k]??=[];if(!again||!L.includes(b))L.push(b)}};
  const clear=(x,z,w,d,c,s,mask,inner=0)=>{
    const nx=Math.ceil(w/1.95),nz=Math.ceil(d/1.95),hw=w/2-.75,hd=d/2-.75,both=mask|inner;
    // the middle first: most rejections show there
    if(occ[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)]&both)return false;
    const k=1/OC,u0=(x-X0)*k,v0=(z-Z0)*k,ck=c*k,sk=s*k,step=w/nx;
    // then the four corners, where most of the others do
    for(let n=0;n<4;n++){const lx=n&1?w/2:-w/2,lz=n&2?.5*d:-.5*d;if(occ[(v0-lx*sk+lz*ck|0)*OM+(u0+lx*ck+lz*sk|0)]&mask)return false}
    for(let b=0;b<=nz;b++){const lz=(b/nz-.5)*d,u=u0+lz*sk,v=v0+lz*ck,m=lz>hd||lz<-hd?mask:both;
      for(let a=0,lx=-w/2;a<=nx;a++,lx+=step){const i=u+lx*ck|0,j=v-lx*sk|0;if(occ[j*OM+i]&(lx>hw||lx<-hw?mask:m))return false}}
    return true;
  };
  // full size against the lake and the main roads; a little inside the line against lanes and reserved ground (the raster is 2 m)
  const fits=(x,z,w,d,c,s)=>clear(x,z,w,d,c,s,WET|ROAD|OUT,STREET|KEEP|STREAM|WOODS);
  // the main roads hold their ground exactly, as boxes among the lots
  for(const r of [...roads,{pts:elbow,hw:elbow.map(()=>M.ELBOW.w/2-.2)}])for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),hw=Math.max(r.hw[i-1],r.hw[i]);
    claim({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,hw:hw+.15,hd:L/2+.3,c:Math.cos(yaw),s:Math.sin(yaw)});
    claim({x:a[0],z:a[1],hw:hw+.1,hd:hw*.45,c:Math.cos(yaw),s:Math.sin(yaw)});
    if(i===1||i===r.pts.length-1){const e=i===1?a:b;claim({x:e[0],z:e[1],hw:hw+.1,hd:hw+.1,c:Math.cos(yaw),s:Math.sin(yaw)})}}
  // and so do the landmarks and squares
  for(const p of P.places)if(p.w&&p.id!=='quad'&&p.id!=='barbitseum')claim({x:p.x,z:p.z,hw:p.w/2,hd:p.d/2,c:Math.cos(p.yaw),s:Math.sin(p.yaw)});
  claim({x:yard.x,z:yard.z,hw:yard.w/2+2,hd:yard.d/2,c:Math.cos(yard.yaw),s:Math.sin(yard.yaw)});
  const gate=M.GATE,heart=M.PLACES.square;
  const floorsAt=(x,z,T,kind,roadW)=>{
    let f=Math.round(ra(T.floors[0]-.35,T.floors[1]+.35));
    const i=Math.floor((x-X0)/CELL),j=Math.floor((z-Z0)/CELL),k=j*N+i;
    if(kind!=='slum'&&kind!=='villa'&&kind!=='south'&&kind!=='shipyard'&&kind!=='smith'){
      if(road[2*k]>170||dQuay[k]<110||(x-gate.x)**2+(z-gate.z)**2<108900)f+=rand()<.75?1:2;
      // thinning outward
      if(shore[k]<190)f-=1;else if((x-heart.x)**2+(z-heart.z)**2>5290000&&rand()<.6)f-=1;
    }
    return clamp(f,2,7);
  };
  // the view of the palace: a green mall opens from the door, as wide at every distance as the palace's 400 m looks from there,
  // and nothing in it may stand up in front of the walls. `over(x,z,r)` is how high a thing of radius r may reach there (Infinity
  // outside the opening); the trees add their own noise to r, so the edge of the woods stays ragged
  const addLot=(x,z,w,d,yaw,floors,style,dist,flags,level)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw),box={x,z,hw:w/2,hd:d/2,c,s};if(!free(box))return false;
    let lo=1e9,hi=-1e9,front_=-1e9,low_=1e9;for(let n=0;n<18;n+=2){const a=PROBE[n],b=PROBE[n+1],h=heightAt(x+a*w/2*c+b*d/2*s,z-a*w/2*s+b*d/2*c);if(h<lo)lo=h;if(h>hi)hi=h;if(b<0){if(h>front_)front_=h;if(h<low_)low_=h}}
    if(level!==undefined)front_=level;else if(lo<1.25||hi-lo>4.8||front_-low_>1.4)return false;   // a front that climbs takes a narrower house: its door must be a step or two up
    const room=over(x,z,Math.hypot(w,d)/2)-hi-roofRoom;if(room<floors*3.3){floors=Math.floor(room/3.3);if(floors<2)return false}
    box.lot=lots.length+1;box.kind=dist;claim(box);boxes.push(box);const l=[x,z,front_,w,d,yaw,floors,style,rand(),dist,0,flags];l.box=box;box.l=l;lots.push(l);return true;
  };
  // the houses round the courts, each like any other, their doors on the court (courts.js); the court itself is held
  for(const c of courts){let n=0;for(const [x,z,w,d,yaw,floors,style] of courtLots(c))if(addLot(x,z,w,d,yaw,floors,style,KIND_NAMES.indexOf(c.kind),FLAG.doorM,c.y)){lots.at(-1)[8]=c.seed;n++}c.houses=n;c.district=KIND_NAMES.indexOf(c.kind);c.trees=[];claim({x:c.x,z:c.z,hw:c.w/2,hd:c.d/2,c:Math.cos(c.yaw),s:Math.sin(c.yaw)})}
  // walk a street and set buildings shoulder to shoulder along one side, fronts to the street
  const front=(pts,hwAt,side,{main=false,set=.5}={})=>{
    const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const L=cum[cum.length-1];let seg=1,s=main?0:rand()*3,hwNow=0;
    const at=t=>{while(seg<pts.length-1&&cum[seg]<t)seg++;while(seg>1&&cum[seg-1]>t)seg--;const a=pts[seg-1],b=pts[seg],l=cum[seg]-cum[seg-1]||1,u=clamp((t-cum[seg-1])/l,0,1);
      hwNow=typeof hwAt==='number'?hwAt:lerp(hwAt[seg-1],hwAt[seg],u);return [lerp(a[0],b[0],u),lerp(a[1],b[1],u),(b[0]-a[0])/l,(b[1]-a[1])/l]};
    while(s<L-4){
      const probe=at(s+5),px=probe[0]-probe[3]*side*(hwNow+7),pz=probe[1]+probe[2]*side*(hwNow+7),hid=hoodAt(px,pz);
      if(hid<0){s+=8;continue}
      const kind=hoods[hid].kind,T=KINDS[kind];
      let w=ra(T.w[0],T.w[1]),d=ra(T.d[0],T.d[1]),placed=false;
      if(main&&kind!=='slum'&&kind!=='old'){w=Math.max(w,11);d=Math.max(d,12)}
      for(let go=0;go<3&&!placed;go++,w*=.78,d*=.82){
        if(w<5.2)w=5.2;if(d<6)d=6;if(s+w>L+3)continue;
        // no house quite flush with its neighbor: some stand back behind a little yard, the old ones lean a touch
        const loose=main?0:kind==='villa'||kind==='south'?3.5:kind==='old'||kind==='slum'?1.6:2.4,back=!main&&rand()<(T.knit>3?.12:.3)?ra(.3,T.knit>3?1.1:loose):T.knit>3?rand()<.5?0:.12:rand()*.25;
        const p=at(s+w/2),nx=-p[3]*side,nz=p[2]*side,off=hwNow+set+back+d/2,x=p[0]+nx*off,z=p[1]+nz*off,tilt=main||T.knit>3?0:(rand()-.5)*.03;
        // (its middle on something: no need to turn it first)
        if(x<X0+40||z<Z0+40||x>X0+END-40||z>Z0+END-40||occ[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)]&~PLAZA)continue;
        const yaw=Math.atan2(nx,nz)+tilt,c=Math.cos(yaw),sn=Math.sin(yaw);
        if(!fits(x,z,w,d,c,sn))continue;
        let style=0,r=rand();for(let i=0;i<T.styles.length;i+=2)if(r<=T.styles[i+1]){style=T.styles[i];break}
        let floors=floorsAt(x,z,T,kind);
        // a few tall ministries in the middle quarters
        if(main&&w>12&&(kind==='market'||kind==='college'||kind==='common')&&rand()<.025){style=6;floors=rand()<.5?6:7}
        if(main&&(kind==='market'||kind==='arena')&&rand()<.08)style=2;
        const flags=(main||(kind==='market'&&rand()<.35)?FLAG.shop:0)|(style===2||style===4||style===6||rand()<.3?FLAG.flat:0);
        placed=addLot(x,z,w,d,yaw,floors,style,KIND_NAMES.indexOf(kind),flags);
        if(placed&&back>1.2)corners.push([x-nx*(d/2+back*.5)+nz*(w/2-.9),z-nz*(d/2+back*.5)-nx*(w/2-.9),kind]);
      }
      // next door: the wall is shared; now and then a passage or a yard
      if(placed){const gap=rand()<T.gap+.035?T.knit>3?ra(1.6,2.8):ra(3,11):.04;if(gap>5){const q=at(s+w/.78+gap/2);corners.push([q[0]-q[3]*side*(hwNow+set+3.5),q[1]+q[2]*side*(hwNow+set+3.5),kind,true])}s+=w/.78+gap}else s+=2.5;
    }
  };
  const corners=[];   // odd corners left by setbacks and gaps: trees, gardens, a ruin
  const pace=(i,p)=>(i&31)===31?tick(p):null;
  for(const r of roads){if(r.id==='west')continue;for(const side of [1,-1])front(r.pts,r.hw,side,{main:true,set:1});await tick(.5)}
  for(const side of [1,-1])front(elbow,M.ELBOW.w/2,side,{set:.5});
  // the squares are lined too
  for(const p of [...P.places])if(p.id==='square'||p.id==='market'||p.id==='belltower'||p.id==='well'||p.id==='fountain'){
    const w=p.w/2,d=p.d/2,cs=[[-w,-d],[w,-d],[w,d],[-w,d],[-w,-d]].map(([a,b])=>toWorld(p,a,b));
    for(let i=0;i<4;i++)front([cs[i],cs[i+1]],.5,-1,{set:3});
  }
  await tick(.52);
  for(let i=0;i<rows.length;i++){for(const side of [1,-1])front(rows[i].pts,rows[i].hw,side);await pace(i,.52+.2*i/rows.length)}
  for(let i=0;i<crosses.length;i++){for(const side of [1,-1])front(crosses[i].pts,crosses[i].hw,side);await pace(i,.72+.08*i/crosses.length)}
  await tick(.8);
  // close the streets up: every house is widened to its neighbor or to the corner, and what is left between two is an alley one can walk
  const STOP=STREET|KEEP|STREAM|WOODS,HARD=WET|ROAD|OUT,strip={x:0,z:0,hw:0,hd:0,c:1,s:0};
  // how far side (ux,uz) of a box, `half` from its middle and 2*flank wide, can move out: [meters, the lot that stops it or 0]
  const reach=(b,ux,uz,half,flank,cap,turned)=>{
    let good=0,by=0,t=cap;const wx=-uz,wz=ux;
    const open=t=>{
      const m=half+.01+t/2;strip.x=b.x+ux*m;strip.z=b.z+uz*m;strip.hw=turned?flank:t/2;strip.hd=turned?t/2:flank;strip.c=b.c;strip.s=b.s;
      if(!free(strip)){by=last.lot||0;return false}
      for(let e=.6;;e+=1.8){const at=Math.min(e,t),h=half+at-.5,q=half+at;for(let f=-1;f<=1;f+=.4){const g=f*(flank-.2),x=b.x+wx*g,z=b.z+wz*g;
        if(occ[((z+uz*h-Z0)/OC|0)*OM+((x+ux*h-X0)/OC|0)]&STOP||occ[((z+uz*q-Z0)/OC|0)*OM+((x+ux*q-X0)/OC|0)]&HARD){by=0;return false}}if(e>=t)break}
      return true};
    if(open(cap))return [cap,-1];
    let bad=cap,who=by;for(let n=0;n<7&&bad-good>.03;n++){t=(good+bad)/2;if(open(t))good=t;else{bad=t;who=by}}
    return [good,who];
  };
  const knitSome=(from,to,backs)=>{
    for(let i=from;i<to;i++){
      const l=lots[i],b=boxes[i],T=KINDS[KIND_NAMES[l[9]]];let street=0;
      for(const e of [-1,1]){
        const [m,who]=reach(b,e*b.c,-e*b.s,b.hw,b.hd,T.knit>3?T.knit*2.4:T.knit,false);if(!who&&m<1.3)street=e;
        let more=0;
        if(who>0){const alley=m>1.25&&hash2(i+who,Math.min(i,who),seed+611)<T.alley;more=alley?Math.max(0,m-1.7-.8*hash2(i,who,5)):m}
        else if(!who&&m<T.knit*1.3)more=m;
        more=Math.min(more,T.knit);if(more<.03||b.hw*2+more>34)continue;
        // (a front must not climb more than a storey's worth)
        const lx=e*(b.hw+more),h=heightAt(b.x+lx*b.c-b.hd*b.s,b.z-lx*b.s-b.hd*b.c);if(Math.abs(h-l[2])>1.9||Math.abs(heightAt(b.x+lx*b.c+b.hd*b.s,b.z-lx*b.s+b.hd*b.c)-l[2])>4.8)continue;
        b.x+=e*b.c*more/2;b.z-=e*b.s*more/2;b.hw+=more/2;l[0]=b.x;l[1]=b.z;l[3]=b.hw*2;claim(b,true);
      }
      // a corner house runs back along the side street to the next one, or a wall with a gate does
      if(backs&&street&&T.knit>2){const [m,who]=reach(b,b.s,b.c,b.hd,b.hw,6,true);
        const down=q=>heightAt(b.x+q*b.hw*b.c+(b.hd+m)*b.s,b.z-q*b.hw*b.s+(b.hd+m)*b.c)-l[2];
        if(who>0&&m>.03&&Math.abs(down(1))<4.8&&Math.abs(down(-1))<4.8){const court=m>2&&hash2(i,who,seed+612)<.45;if(court)b.court=street;else{b.x+=b.s*m/2;b.z+=b.c*m/2;b.hd+=m/2;l[0]=b.x;l[1]=b.z;l[4]=b.hd*2;claim(b,true)}}}
    }
  };
  for(let i=0;i<lots.length;i+=4000){knitSome(i,Math.min(lots.length,i+4000),true);await tick(.805)}
  const framed=lots.length;
  // fill the holes the grids leave with whatever fits, lined up with the neighborhood; then again, smaller, where quarters are tight
  for(const [step,scale] of [[11,.85],[7,.62]]){
    for(let z=Z0+40;z<Z0+END-40;z+=step){
      const hj=Math.floor((z-Z0)/CELL)*N,oj=Math.floor((z-Z0)/OC)*OM;
      for(let x=X0+40;x<X0+END-40;x+=step){
        const hid=hoodOf[hj+((x-X0)/CELL|0)];if(hid<0||occ[oj+((x-X0)/OC|0)])continue;
        const h=hoods[hid],T=KINDS[h.kind];if(step<10&&T.gap>.09||rand()<T.gap+T.garden*(T.knit>3?.3:.55))continue;
        const jx=x+ra(-2,2),jz=z+ra(-2,2),w=Math.max(6,ra(T.w[0],T.w[1])*scale),d=Math.max(6,ra(T.d[0],T.d[1])*scale),yaw=-h.angle+(rand()<.5?0:Math.PI/2);
        if(!fits(jx,jz,w+.4,d+.4,Math.cos(yaw),Math.sin(yaw)))continue;
        addLot(jx,jz,w,d,yaw,Math.max(2,floorsAt(jx,jz,T,h.kind)-1),T.styles[0],KIND_NAMES.indexOf(h.kind),rand()<.4?FLAG.flat:0);
      }
      await tick(.81);
    }
  }
  for(let i=framed;i<lots.length;i+=4000){knitSome(i,Math.min(lots.length,i+4000),false);await tick(.825)}
  // a scatter of houses and gardens outside the wall, along the west road
  {
    const west=roads.find(r=>r.id==='west');
    for(let i=2;i<west.pts.length;i++){const a=west.pts[i-1],b=west.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      for(const side of [1,-1])if(rand()<.22){const nx=-(b[1]-a[1])/L*side,nz=(b[0]-a[0])/L*side,off=ra(16,60),x=a[0]+nx*off,z=a[1]+nz*off,w=ra(9,16),d=ra(8,12),yaw=Math.atan2(nx,nz);
        if(x>X0+60&&clear(x,z,w,d,Math.cos(yaw),Math.sin(yaw),WET|ROAD|KEEP|STREAM))addLot(x,z,w,d,yaw,2,rand()<.7?5:0,KIND_NAMES.indexOf('villa'),0)}}
  }
  await tick(.83);

  // cut into the slope: each lot a level pad, what stands below it on a plinth
  await tick(.832);
  const rocky=new Set(rockAt),dungeon=civic.find(c=>c.site==='dungeon');
  lotPads({work,lots,height,shore,heightAt,occ,under:(o,w,d,p)=>rectCells(N,CELL,o,w,d,p),HIT,street:ROAD|STREET|PLAZA,stream:sd,held:heldCells,keep:k=>rocky.has(k)||!inCity[k]||road[2*k]>60||!!dungeon&&(X0+(k%N+.5)*CELL-dungeon.x)**2+(Z0+((k/N|0)+.5)*CELL-dungeon.z)**2<10000});
  // no roof stands before the palace as seen from the door, along its whole width
  {const pal=P.places.find(p=>p.id==='palace'),ey=heightAt(door.x,door.z)+1.65;for(let i=lots.length-1;i>=0;i--){const l=lots[i],a=((l[0]-door.x)*sdx+(l[1]-door.z)*sdz)/sL,t=a/sL,lat=Math.abs((l[0]-door.x)*sdz-(l[1]-door.z)*sdx)/sL;
    if(t<=0||a>sL-240||lat>205*t+16)continue;const most=ey+(pal.y+8-ey)*t-4.7-l[2];if(l[6]*3.3>most){l[6]=Math.floor(most/3.3);if(l[6]<2){l.box.l=null;lots.splice(i,1)}}}}
  // (a house may have grown across the line of its chunk)
  for(const l of lots)l[10]=chunkAt(Math.fround(l[0]),Math.fround(l[1]));
  await tick(.836);
  // a door keeps off the place where the street drops from the wall: it goes to the end of the front with the smallest step
  // (as homes.js doorstep measures it, at the bay the door would have: the sill over the highest ground before it, down to the lowest)
  for(let i=lots.length-1;i>=0;i--){const l=lots[i];if(l[11]&FLAG.doorM)continue;const c=Math.cos(l[5]),s=Math.sin(l[5]),hd=l[4]/2,wide=l[7]===4||l[7]===2,q=l[7]===4?1.45:wide?1.05:.68,nb=Math.max(1,Math.round(l[3]/BAY[l[7]])),edge=l[3]/nb*(l[7]===4&&l[3]>=4.5?1:.5),at=(lx,out)=>heightAt(l[0]+lx*c-(hd+out)*s,l[1]-lx*s-(hd+out)*c);
    const drop=u=>{const x=u*(l[3]/2-edge);let hi=-1e9,lo=1e9;for(let n=-1;n<2;n++){const a=at(x+n*q,.1),b=at(x+n*q,.6),e=x+n*(q+.2),f=at(e,.5),g=at(e,1.3);if(a>hi)hi=a;if(b>hi)hi=b;if(f<lo)lo=f;if(g<lo)lo=g}return hi+.04-lo};
    const a=drop(1),b=drop(-1);if(Math.min(a,b)>1.12){l.box.l=null;lots.splice(i,1);continue}let most=Math.max(a,b);for(let n=1;n<nb-1&&most<=.8;n++)most=Math.max(most,drop(1-2*n/(nb-1)));if(most>.8)l[11]|=a<=b?FLAG.doorA:FLAG.doorB}
  // what closes the slits and spans the alleys (links.js)
  const linking=layLinks({lots,heightAt,seed,tight:k=>KINDS[KIND_NAMES[k]].knit>3,busy:(x,z)=>!!(occ[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)]&(ROAD|STREET|WET|STREAM)),
    near:(x,z,r,f)=>{for(let i=Math.floor((x-r)/HB),i1=Math.floor((x+r)/HB);i<=i1;i++)for(let j=Math.floor((z-r)/HB),j1=Math.floor((z+r)/HB);j<=j1;j++)for(const b of hash[hkey(i,j)]||none)f(b)}});
  for(;;){const q=linking.next();if(q.done){P.links=q.value;break}await tick(.837)}
  P.solids.push(...linkSolids(P.links));
  await tick(.838);
  // sorted by chunk
  lots.sort((a,b)=>a[10]-b[10]||a[1]-b[1]||a[0]-b[0]);
  P.lots=new Float32Array(lots.length*LOT);P.lotsOf=Array.from({length:CHUNKS*CHUNKS},()=>[0,0]);
  P.foot=new Float32Array(lots.length);
  lots.forEach((l,i)=>{P.foot[i]=l[12];l.length=LOT;P.lots.set(l,i*LOT);const o=P.lotsOf[l[10]];if(!o[1])o[0]=i;o[1]++});
  await tick(.84);

  /* --- the palace's public gardens: laid out in its own frame (gardens.js), cut to the coast and the roads --- */
  const garden=()=>{
    const G=M.GARDEN,co=Math.cos(pal.yaw),si=Math.sin(pal.yaw),local=(x,z)=>{const dx=x-pal.x,dz=z-pal.z;return [dx*co-dz*si,dx*si+dz*co]};
    const world=(lx,lz)=>toWorld(pal,lx,lz),inside=(x,z,edge)=>{const [lx,lz]=local(x,z);
      return Math.abs(lx)<=G.x&&lz>=G.z0&&lz<=G.z1&&(Math.abs(lx)>204||lz>154)&&shoreAt(x,z)>edge&&!(occAt(x,z)&(ROAD|STREAM))};
    const plan=layoutGardens({seed});
    {const [x,z]=world(HERBS.x,HERBS.z);flatten({x,z,yaw:pal.yaw},HERBS.r*1.5,HERBS.r*1.5,9,heightAt(x,z))}
    // every point of a long thing must be on garden ground
    const stands=(x,z,yaw,w=0,d=0)=>{for(const [a,b] of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]){const [px,pz]=toWorld({x,z,yaw},a*w/2,b*d/2);if(!inside(px,pz,17))return false}return true};
    P.garden=[];
    for(const it of plan.items){const [x,z]=world(it.x,it.z),yaw=pal.yaw+(it.yaw||0);if(!stands(x,z,yaw,it.w,it.d))continue;P.garden.push({...it,x,y:heightAt(x,z),z,yaw})}
    for(const q of plan.solids){const [x,z]=world(q.x,q.z),yaw=pal.yaw+(q.yaw||0);if(!stands(x,z,yaw,q.w,q.d))continue;
      const top=heightAt(x,z)+(q.h??1.2);P.solids.push(q.r!==undefined?{x,z,r:q.r,top}:{x,z,yaw,w:q.w,d:q.d,top})}
    // the ground: lawn, then the beds in order, each cell by how much of it they cover
    const beds=plan.beds.map(b=>{const n=b.poly.length;let turn=0;for(let i=0;i<n;i++){const a=b.poly[i],c=b.poly[(i+1)%n];turn+=a[0]*c[1]-c[0]*a[1]}
      const xs=b.poly.map(p=>p[0]),zs=b.poly.map(p=>p[1]);return {kind:b.kind,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs),
        edges:b.poly.map((a,i)=>{const c=b.poly[(i+1)%n],ex=c[0]-a[0],ez=c[1]-a[1],l=(Math.hypot(ex,ez)||1)*(turn<0?-1:1);return [a[0],a[1],-ez/l,ex/l]})}});
    const pavedAt=(lx,lz)=>{for(let i=beds.length-1;i>=0;i--){const b=beds[i];if(lx<b.x0||lx>b.x1||lz<b.z0||lz>b.z1)continue;if(b.edges.every(e=>(lx-e[0])*e[2]+(lz-e[1])*e[3]>=0))return b.kind==='lawn'?0:1}return 0};
    const [mx,mz]=world(0,(G.z0+G.z1)/2);
    nearRect(N,CELL,{x:mx,z:mz,yaw:pal.yaw},G.x*2,G.z1-G.z0,0,k=>{
      const x=X0+(k%N+.5)*CELL,z=Z0+((k/N|0)+.5)*CELL;if(!inside(x,z,9))return;
      let n=0;for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const [lx,lz]=local(x+a,z+b);n+=pavedAt(lx,lz)}
      cover[4*k]=Math.min(255,n*85);cover[4*k+1]=n>2?0:255;cover[4*k+2]=0;road[2*k+1]=0});
    for(const g of P.garden)if(g.kind==='flowerbed'||g.kind==='pool'||g.kind==='hedge')
      nearRect(N,CELL,g,g.w,g.d,1.5,k=>{cover[4*k+1]=Math.min(cover[4*k+1],130)});
    // the balustrade along the brink: the coast walked 14 m in, in lengths of about 6 m
    const line=[];
    for(const [x,z] of resample(coast.filter(([x,z])=>{const [lx]=local(x,z);return Math.abs(lx)<G.x+90&&lineDist(x,z,M.CLIFF.pts)[0]<170&&Math.hypot(x-pal.x,z-pal.z)<700}),2)){
      let px=x,pz=z;
      for(let n=0;n<8;n++){const s=shoreAt(px,pz),gx=shoreAt(px+4,pz)-shoreAt(px-4,pz),gz=shoreAt(px,pz+4)-shoreAt(px,pz-4),g=Math.hypot(gx,gz)||1;px+=gx/g*(14-s);pz+=gz/g*(14-s)}
      const [lx,lz]=local(px,pz);
      if(Math.abs(lx)<=G.x&&lz>G.z0&&shoreAt(px,pz)>12&&(!line.length||Math.hypot(px-line.at(-1)[0],pz-line.at(-1)[1])>2))line.push([px,pz]);
    }
    for(let i=0,j=1;j<line.length;j++){const [ax,az]=line[i],[bx,bz]=line[j],w=Math.hypot(bx-ax,bz-az);if(w<5.5&&j<line.length-1)continue;
      if(w<20){const x=(ax+bx)/2,z=(az+bz)/2,yaw=Math.atan2(-(bz-az),bx-ax),y=heightAt(x,z);
        P.garden.push({kind:'balustrade',x,y,z,yaw,w:w+.1,seed:rand()});P.solids.push({x,z,yaw,w:w+.4,d:.7,top:y+1.3})}
      i=j}
  };

  /* --- what the ground is covered with --- */
  const built=new Uint8Array(OM*OM);
  for(let i=0;i<lots.length;i++){const l=lots[i];for(let m=rectCells(OM,OC,{x:l[0],z:l[1],yaw:l[5]},l[3],l[4],.6);m--;)built[HIT[m]]=1;if((i&2047)===2047)await tick(.85)}
  const palC=Math.cos(pal.yaw),palS=Math.sin(pal.yaw);
  const coverRow=(j,shore,occ,built,hoodOf,hoods,inCity,cover,road,height,dCliff,dQuay,noise)=>{
    const z=Z0+(j+.5)*CELL;let i0=0,i1=N-1;while(i0<N&&shore[j*N+i0]<=0)i0++;if(i0===N)return;while(shore[j*N+i1]<=0)i1--;
    noise.row(ROW_A,z,23,21,i0,i1);
    for(let i=i0;i<=i1;i++){
      const k=j*N+i,s=shore[k];if(s<=0)continue;
      const o=(2*j)*OM+2*i,a=occ[o],b=occ[o+1],c=occ[o+OM],d=occ[o+OM+1],any=a|b|c|d,x=X0+(i+.5)*CELL;
      const hard=ROAD|STREET|PLAZA,paved=(a&hard?1:0)+(b&hard?1:0)+(c&hard?1:0)+(d&hard?1:0),plaza=(a&PLAZA?1:0)+(b&PLAZA?1:0)+(c&PLAZA?1:0)+(d&PLAZA?1:0);
      const under=built[o]+built[o+1]+built[o+OM]+built[o+OM+1];
      const hid=hoodOf[k],T=hid>=0?KINDS[hoods[hid].kind]:null;
      let pave=paved*64,green=0,wood=0,rock=0;
      if(T&&!(any&WET)){
        // yards: earth and cobbles in the tight quarters, grass in the airy ones
        if(!paved&&!under)green=ROW_A[i]<T.garden?255:0;
        if(!green)pave=Math.max(pave,under?170:Math.round(T.garden>.6?60:150));
      }
      if(!inCity[k]&&s>24){
        // the Greenwood, ragged at its edges
        const near=x<M.GATE.x+130,wx=near?x+(noise(x,z,210,25)-.5)*330:1e9,wz=near?z+(noise(x,z,210,26)-.5)*330:0;
        const forest=wx<M.GATE.x-40&&wz<mapZ(712)&&wz>mapZ(290)&&noise(x,z,90,22)>.16;
        if(forest||(x<M.GATE.x-500&&noise(x,z,310,23)>.62))wood=255;else green=255;
      }
      if(any&WOODS&&s>26){wood=255;green=0;pave=paved*64}
      if(any&STREAM&&!paved){green=255;pave=0}
      // the mall from the door: open turf where the woods and the yards would be
      if(s>26&&!paved&&!under){const a=alongOf(x,z);
        // (its ragged edge is within 7 m either way: the noise is only asked there)
        if(a<1500&&a>=-10&&a<=sL-250){const out=latOf(x,z),wide=13+Math.max(0,a)*(spread+.003);if(out-7.01<=wide&&(out+7.01<=wide||out-(noise(x,z,31,52)-.5)*14<=wide)){green=255;wood=0;pave=0}}}
      // the banks beside the palace stairs are planted, not bare
      {const px=x-pal.x,pz=z-pal.z,lx=Math.abs(px*palC-pz*palS),lz=px*palS+pz*palC;if(s>26&&!paved&&!under&&lx>45&&lx<330&&lz>-330&&lz<-40){green=255;wood=0;pave=0}}
      if(dCliff[k]<9&&s<9)rock=255;
      else if(i>0&&j>0&&i<N-1&&j<N-1){const g=Math.max(Math.abs(height[k+1]-height[k-1]),Math.abs(height[k+N]-height[k-N]))/8;if(g>.55)rock=Math.min(255,(g-.55)*600)|0}
      if(dQuay[k]<14)pave=255;
      cover[4*k]=Math.min(255,pave);cover[4*k+1]=green;cover[4*k+2]=wood;cover[4*k+3]=rock;
      road[2*k+1]=plaza*63.75|0;
    }
  };
  for(let j=0;j<N;j++){coverRow(j,shore,occ,built,hoodOf,hoods,inCity,cover,road,height,dCliff,dQuay,noise);if((j&31)===31)await tick(.86)}
  for(const k of rockAt){cover[4*k]=0;cover[4*k+3]=255}
  for(const k of crag)if(shore[k]>-9){cover[4*k]=cover[4*k+1]=cover[4*k+2]=0;cover[4*k+3]=255}
  for(const c of civic)if(CIVIC.find(s=>s.id===c.site)?.turf)nearRect(N,CELL,c,c.w-10,c.d-7,0,k=>{cover[4*k]=30;cover[4*k+1]=215;cover[4*k+2]=cover[4*k+3]=0});
  // a trodden way over each crown and down its easy side to the first street
  for(const h of M.HILLS)if(h.crown){const f=(h.face+180)*Math.PI/180,fx=Math.sin(f),fz=-Math.cos(f);let p=[h.x,h.z];
    for(let s=6;s<h.crown*3.2;s+=6){const w=Math.sin(s/19+h.x)*9,q=[h.x+fx*s-fz*w,h.z+fz*s+fx*w];if(s>h.crown*.8&&occAt(q[0],q[1])&(STREET|ROAD))break;
      nearSeg(N,CELL,...p,...q,3.4,k=>{if(shore[k]>26&&!cover[4*k+3]){cover[4*k]=Math.max(cover[4*k],62);cover[4*k+1]=Math.min(cover[4*k+1],70)}});p=q}}
  garden();
  // the gardens of the courtyard houses (courts.js)
  const courtProps=[];
  for(const c of courts){const g=courtGarden(c);for(const q of g.items)q.y=heightAt(q.x,q.z);P.garden.push(...g.items);P.solids.push(...g.solids);courtProps.push(...g.props.map(q=>({seed:c.seed,...q})))}

  const deck=o=>{P.decks.push({rail:false,...o});return o};
  P.stairs=stairLanes({lines:[...rows,...crosses,...civicLanes,{pts:elbow,hw:M.ELBOW.w/2}],height,heightAt,built,OM,OC,
    skip:(x,z)=>{const i=clamp((x-X0)/CELL|0,0,N-1),j=clamp((z-Z0)/CELL|0,0,N-1),k=j*N+i;return road[2*k]>60||sd[k]<18||shore[k]<30},
    nearSeg:(a,b,r,f)=>nearSeg(N,CELL,a[0],a[1],b[0],b[1],r,f)});

  /* --- crossings: stone bridges over the stream --- */
  {
    const made=[];
    const bridge=(x,z,dx,dz,w,span)=>{
      const yaw=Math.atan2(dx,dz),d=span,y0=heightAt(x-dx*d/2,z-dz*d/2),y1=heightAt(x+dx*d/2,z+dz*d/2);
      deck({x,z,yaw,w,d,y0,y1,rail:true,kind:'bridge'});place('bridge',{x,z},{y:(y0+y1)/2,yaw,w,d,y0,y1});made.push([x,z]);
    };
    const course=Float64Array.from(stream.flatMap(p=>[p[0],p[1]]));
    const cross=async(pts,w)=>{
      const span=(x,z,ex,ez,den,fx,fz)=>{if(made.some(m=>Math.hypot(m[0]-x,m[1]-z)<w+12))return;
        const L=Math.hypot(ex,ez),sin=Math.abs(den)/(L*Math.hypot(fx,fz));
        bridge(x,z,ex/L,ez/L,w,Math.min(70,30/Math.max(.45,sin)))};
      for(let i=1;i<pts.length;i++){if(!(i&31))await tick(.87);crossings(pts[i-1],pts[i],course,span)}
    };
    for(const r of roads)await cross(r.pts,r.id==='ring'?M.RING_W:r.w);
    await cross(elbow,M.ELBOW.w+1);
    // footbridges between them
    for(let i=20;i<stream.length-6;i+=36){const p=stream[i];if(made.some(m=>Math.hypot(m[0]-p[0],m[1]-p[1])<170))continue;bridge(p[0],p[1],-p[3],p[2],3.4,30)}
  }
  /* --- quays, piers and the two great flights of steps --- */
  {
    // the harbor's edge as chords of the coast
    let a=null,prev=-2;const chords=[];
    for(const s of quaySegs){const p=coast[s],q=coast[(s+1)%nc];if(s!==prev+1)a=p;prev=s;
      if(Math.hypot(q[0]-a[0],q[1]-a[1])>26){chords.push([a,q]);a=q}}
    for(const [p,q] of chords){
      const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);if(L>60)continue;
      let nx=-dz/L,nz=dx/L;const mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2;if(shoreAt(mx+nx*16,mz+nz*16)>shoreAt(mx-nx*16,mz-nz*16)){nx=-nx;nz=-nz}
      // local +z points out over the water
      const o={x:mx+nx*.5,z:mz+nz*.5,yaw:Math.atan2(nx,nz),w:L+5,d:13,y0:1.9,y1:1.9,kind:'quay'};deck(o);place('quay',o,{y:1.9,yaw:o.yaw,w:o.w,d:o.d});
    }
    for(const p of M.PIERS){
      let x=p.x,z=p.z-90;while(shoreAt(x,z)>0&&z<p.z+200)z+=1;
      const gx=shoreAt(x+30,z)-shoreAt(x-30,z),gz=shoreAt(x,z+30)-shoreAt(x,z-30),g=Math.hypot(gx,gz)||1,dx=-gx/g,dz=-gz/g,d=p.len+8;
      const o={x:x+dx*(d/2-8),z:z+dz*(d/2-8),yaw:Math.atan2(dx,dz),w:10,d,y0:1.9,y1:1.9,kind:'quay'};deck(o);place('quay',o,{y:1.9,yaw:o.yaw,w:o.w,d:o.d,pier:true});
    }
    const steps=(o,front,run,w,y1,kind)=>{
      const [x,z]=toWorld(o,0,-(front+run/2)),[ax,az]=toWorld(o,0,-(front+run));
      deck({x,z,yaw:o.yaw,w,d:run,y0:heightAt(ax,az),y1,kind});
    };
    steps(pal,150,48,90,pl.palace.y,'palacesteps');
    steps(lib,pl.library.d/2,16,90,libY+2.4,'librarysteps');
  }
  await tick(.88);

  /* --- the wall, its towers and the gate, which stands open --- */
  {
    const W=resample(curve(M.WALL,false,8),24);let since=0;
    for(let i=1;i<W.length;i++){const a=W[i-1],b=W[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<2)continue;
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,y=Math.min(heightAt(a[0],a[1]),heightAt(b[0],b[1]),heightAt(x,z));
      since+=L;if(Math.hypot(x-gate.x,z-gate.z)<26)continue;
      place('wall',{x,z},{y:Math.max(-1,y),yaw:Math.atan2(-dz,dx),len:L+.6,w:L+.6,d:4,h:9,y1:Math.max(heightAt(a[0],a[1]),heightAt(b[0],b[1]))});
      if(since>170){since=0;place('walltower',{x:b[0],z:b[1]},{y:Math.max(0,heightAt(b[0],b[1])),r:6.5,h:14})}
    }
    for(const e of [W[0],W[W.length-1]])place('walltower',{x:e[0],z:e[1]},{y:Math.max(0,heightAt(e[0],e[1])),r:6.5,h:14});
    // the gate faces out along the west road
    place('gate',gate,{y:heightAt(gate.x,gate.z),yaw:Math.atan2(1,-.14),w:30,d:10,h:16,closed:false});
  }
  /* --- named spots --- */
  {
    const y=(x,z)=>heightAt(x,z),sp=M.PLACES.spring,wf=M.PLACES.waterfall;
    place('door',door,{y:y(door.x,door.z),yaw:0});
    place('dial',{x:door.x+5.6,z:door.z+2.2},{y:y(door.x+5.6,door.z+2.2),yaw:.6});
    place('spring',sp,{y:y(sp.x,sp.z),r:5});
    place('waterfall',wf,{y:P.stream[P.stream.length-3],yaw:yawTo(wf,{x:wf.x-60,z:wf.z+40}),w:M.STREAM.w});
  }

  /* --- lanterns and the light they pool on the ground --- */
  const lan=[],taken=new Set();
  const lantern=(x,z,yaw,apart=9)=>{
    const a=alongOf(x,z);if(a>0&&a<600&&latOf(x,z)<a*spread+.4)return;
    const h=heightAt(x,z);if(h<1.2||occAt(x,z)&(WET|STREAM)||built[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)])return;
    const k=Math.floor(x/apart)*65536+Math.floor(z/apart);if(taken.has(k))return;taken.add(k);lan.push(x,h,z,yaw);
  };
  const lanternRow=(pts,hwAt,every,sides,inset)=>{
    let s=every/2,n=0;
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
      for(;s<L;s+=every,n++){const hw=typeof hwAt==='number'?hwAt:hwAt[i],x=a[0]+dx*s/L,z=a[1]+dz*s/L;
        for(const side of sides===2?[1,-1]:[n&1&&sides===0?-1:1]){const nx=-dz/L*side,nz=dx/L*side;lantern(x+nx*(hw-inset),z+nz*(hw-inset),Math.atan2(nx,nz))}}
      s-=L}
  };
  for(const r of roads)if(r.id!=='west')lanternRow(r.pts,r.hw,r.id==='sercie'?20:28,2,.9);
  lanternRow(elbow,M.ELBOW.w/2,24,0,.4);
  for(let i=0;i<rows.length;i++){lanternRow(rows[i].pts,rows[i].hw,ra(36,46),0,.4);await pace(i,.9)}
  for(const p of P.places)if(p.id==='square'||p.id==='market'||p.id==='belltower'||p.id==='well'||p.id==='fountain'||p.id==='quad'){
    const n=p.id==='square'?20:p.id==='quad'?12:p.id==='market'?8:4;
    for(let i=0;i<n;i++){const t=(i+.5)/n*4,e=t|0,u=(t-e)*2-1,w=p.w/2-1.5,d=p.d/2-1.5,[x,z]=toWorld(p,[u*w,w,-u*w,-w][e],[-d,u*d,d,-u*d][e]);lantern(x,z,p.yaw,3)}
  }
  // the path through the woods, from the beach up to the north avenue
  const path=[...[[0,6],[11,46],[24,118],[31,152],[42,224],[28,246]].map(([a,b])=>[door.x+a,door.z+b]),[mapX(916),mapZ(187)]];
  P.path=Float32Array.from(path.flat());
  {let s=8,side=1;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);for(;s<L;s+=14,side=-side)lantern(a[0]+dx*s/L-dz/L*2.4*side,a[1]+dz*s/L+dx/L*2.4*side,Math.atan2(-dz/L*side,dx/L*side),5);s-=L}}
  for(const it of P.garden)if(it.kind==='lantern')lan.push(it.x,it.y,it.z,it.yaw);   // they pool light like the street ones
  lan.push(...tower.lanterns);
  for(let i=0;i<loft.lanterns.length;i+=4){const [x,y,z,yaw]=loft.lanterns.slice(i,i+4);lan.push(x,Number.isNaN(y)?heightAt(x,z):y,z,yaw)}
  P.lanterns=Float32Array.from(lan);
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];nearSeg(N,CELL,a[0],a[1],b[0],b[1],3,k=>{if(shore[k]>26){cover[4*k]=Math.max(cover[4*k],90);cover[4*k+2]=Math.min(cover[4*k+2],120)}})}
  {
    const R=14,g=work[0].fill(0);
    for(let i=0;i<lan.length;i+=4){pool(g,lan[i],lan[i+2],R,200,true);if((i&8191)===0)await tick(.92)}
    // the mosaic burns by itself
    const mo=pl.mosaic;nearSeg(N,CELL,mo.x,mo.z,mo.x,mo.z,mo.r+14,(k,d)=>{g[k]+=230*(1-smoothstep(mo.r-4,mo.r+14,d))});
    // and window light spills a little onto the street before many a door
    for(let i=0;i<P.lots.length;i+=LOT)if(P.lots[i+8]<0.8){const L=P.lots,c=Math.cos(L[i+5]),s=Math.sin(L[i+5]),o=-L[i+4]/2-1.5,x=L[i]+o*s,z=L[i+1]+o*c;pool(g,x,z,8,130,false);if((i&8191)===0)await tick(.92)}
    glowFrom(g,glow);
  }
  await tick(.93);

  /* --- trees --- */
  const trees=[];
  // [height, crown radius] at scale 1: a tree that would stand into the view is kept small, or gives way to a bush
  const SIZE={broad:[9,3.6],pine:[12.5,3],cypress:[11,1.2],olive:[5.5,2.4],bush:[1.5,1]};
  const tree=(x,z,scale,kind)=>{const y=heightAt(x,z);if(y<=1.25)return;
    const room=over(x,z,SIZE[kind][1]*scale+noise(x,z,23,51)*9)-y-.7;
    if(SIZE[kind][0]*scale>room){const k=room/SIZE[kind][0];if(k>.55&&rand()<.5)scale=k;else if(room>1.5&&rand()<.5){kind='bush';scale=Math.min(1,room/1.6)}else return}
    // the palace shows whole from the forecourt: nothing on the stairs, only low bushes on the banks beside them
    const px=x-pal.x,pz=z-pal.z,lx=Math.abs(px*Math.cos(pal.yaw)-pz*Math.sin(pal.yaw)),lz=px*Math.sin(pal.yaw)+pz*Math.cos(pal.yaw);
    if(lz>-204&&lz<-84&&lx<215){const r=rand();if(lx<50)return;kind='bush';scale=Math.min(scale,0.9);trees.push(x,y,z,scale,TREE_KINDS.indexOf(kind),r);return}
    trees.push(x,y,z,scale,TREE_KINDS.indexOf(kind),rand())};
  const pathDist=(x,z)=>lineDist(x,z,path)[0];
  for(let z=Z0+20;z<Z0+END-20;z+=6.5){
    const j=(z-Z0)/CELL|0,row=shore.subarray(j*N,j*N+N);
    for(let x=X0+20,i;x<X0+END-20;x+=6.5){
      i=(x-X0)/CELL|0;if(row[i]<26)continue;const k=j*N+i;
      const jx=x+ra(-2.6,2.6),jz=z+ra(-2.6,2.6),o=occAt(jx,jz),r=rand();
      if(built[((jz-Z0)/OC|0)*OM+((jx-X0)/OC|0)]||o&(WET|ROAD|STREET|PLAZA))continue;
      if(cover[4*k+2]>200){
        if(!inCity[k]&&r>.16)continue;            // the Greenwood is drawn thinner
        if(inCity[k]&&r>.82)continue;
        const pd=pathDist(jx,jz);if(pd<2.8)continue;
        if(pd<4.4){if(r<.4)tree(jx,jz,ra(.6,1),'bush');continue}
        tree(jx,jz,ra(.75,1.35),r<.4?'broad':r<.68?'pine':'bush');
      }else if(o&KEEP&&!(o&STREAM))continue;
      else if(o&STREAM){if(r<.22&&shore[k]>40)tree(jx,jz,ra(.7,1.2),r<.1?'broad':r<.14?'cypress':'bush')}
      else if(!inCity[k]){
        // orchards in rows outside the wall
        if(cover[4*k+1]>200&&noise(x,z,240,31)>.6&&r<.5)tree(x,z,ra(.8,1.05),'olive');else if(r<.008)tree(jx,jz,ra(.8,1.3),r<.004?'cypress':'broad');
      }else if(cover[4*k+1]>200){
        const hid=hoodOf[k],g=hid>=0?KINDS[hoods[hid].kind].garden:.5;
        if(r<.06+g*.1)tree(jx,jz,ra(.6,1.1),['cypress','olive','broad','bush'][rand()*4|0]);
      }
    }
    await tick(.94);
  }
  // rows of trees down both sides of the great roads and across the palace forecourt
  const avenue=new Set(),avKey=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4);
  const planted=(x,z,scale,kind)=>{if(built[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)]||occAt(x,z)&(WET|STREAM)||P.decks.some(d=>Math.hypot(d.x-x,d.z-z)<d.d/2+4))return;tree(x,z,scale,kind);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)avenue.add(avKey(x+a*4,z+b*4))};
  for(const r of roads){if(r.id==='west'||r.id==='palace')continue;const pts=resample(r.pts,r.id==='ring'?19:r.id==='sercie'?13:27);
    for(const p of pts)for(const s of [1,-1]){const hw=r.w/2-.9,x=p[0]-p[3]*s*hw,z=p[1]+p[2]*s*hw;
      let clear=true;for(const o of roads)if(o!==r&&lineDist(x,z,o.pts)[0]<o.w/2+1){clear=false;break}
      if(clear)planted(x,z,.62+rand()*.14,r.id==='ring'?'broad':r.id==='sercie'?'cypress':'olive')}}
  for(const s of [-1,1])for(const lz of [-10,-3,4]){const [x,z]=toWorld(yard,s*(yard.w/2-1.6),lz);planted(x,z,.78,'cypress')}
  for(let z=-292;z<=-206;z+=12.3)for(const s of [-1,1]){for(const [lx,k,sc] of [[34,'cypress',.95],[50,'broad',.9]]){const [x,wz]=toWorld(pal,s*lx,z+(k==='broad'?6:0));planted(x,wz,sc,k)}}

  /* --- props --- */
  const props=P.props=Array.from({length:CHUNKS*CHUNKS},()=>[]);
  for(const q of courtProps)props[chunkAt(q.x,q.z)].push(q);
  const prop=(kind,x,z,yaw,extra)=>{const c=chunkAt(x,z);if(c<0)return;const p={kind,x,y:heightAt(x,z),z,yaw,seed:rand(),...extra};props[c].push(p);return p};
  const roomFor=(x,z,r)=>!built[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)]&&!(occAt(x,z)&(WET|STREAM))&&!built[((z+r-Z0)/OC|0)*OM+((x-X0)/OC|0)]&&!built[((z-Z0)/OC|0)*OM+((x+r-X0)/OC|0)];
  const post=(x,z,r,h)=>P.solids.push({x,z,r,top:heightAt(x,z)+h});
  const scatter=(p,list,n,margin=2)=>{for(let i=0;i<n;i++){const kind=list[rand()*list.length|0],[x,z]=toWorld(p,ra(-1,1)*(p.w/2-margin),ra(-1,1)*(p.d/2-margin));
    if(Math.hypot(x-p.x,z-p.z)<4)continue;prop(kind,x,z,p.yaw+(rand()<.5?0:Math.PI)+ra(-.3,.3));if(kind==='stall'||kind==='cart')post(x,z,1.3,2.4)}};
  for(const p of P.places){
    if(p.id==='well'||p.id==='fountain'){prop(p.id,p.x,p.z,p.yaw);post(p.x,p.z,p.id==='well'?1.5:2.6,1.4);scatter(p,['bench','bench','barrel','stall'],3)}
    else if(p.id==='belltower')scatter(p,['bench','barrel'],2,1.5);
    else if(p.id==='square'){
      scatter(p,['bench','bench','stall','banner'],26,4);
      // beds and flags, little fountains in the four quarters, vendors' carts, people talking
      const at=(kind,a,b,yaw=0,r=0,h=2)=>{const [x,z]=toWorld(p,a,b);if(occAt(x,z)&(ROAD|WET))return;prop(kind,x,z,p.yaw+yaw);if(r)post(x,z,r,h)},w=p.w/2,d=p.d/2;
      for(const sx of [-1,1])for(const sz of [-1,1]){at('fountain',sx*w*.52,sz*d*.45,0,2.6,1.4);at('flagpole',sx*(w-5),sz*(d-5),0,.45,9);at('figure',sx*w*.3,sz*(d-6),sz>0?0:Math.PI,1,3.5);
        for(const [a,b] of [[.52,.1],[.36,.45],[.68,.45]]){at('planter',sx*w*a,sz*d*b,0,1.15,.7)}
        at('cart',sx*w*.74,sz*d*.18,sx*1.3,1.3,2.4);at('flock',sx*w*ra(.15,.45),sz*d*ra(.15,.7),ra(0,TAU));at('flock',sx*w*ra(.55,.8),sz*d*ra(.6,.8),ra(0,TAU))}
      for(let i=0;i<22;i++){const a=ra(-.9,.9)*w,b=ra(-.9,.9)*d;if(Math.hypot(a,b)>13)at('chat',a,b)}
    }
    else if(p.id==='quay'&&!p.pier&&rand()<.8){for(let i=0;i<3;i++){const [x,z]=toWorld(p,ra(-.45,.45)*p.w,ra(-6,-2));if(heightAt(x,z)<2.4)prop(rand()<.6?'crate':'barrel',x,z,p.yaw+ra(-.5,.5),{y:1.9})}}
  }
  for(let z=-286;z<=-206;z+=20)for(const s of [-1,1]){const [x,wz]=toWorld(pal,s*29,z);prop('bench',x,wz,pal.yaw+s*Math.PI/2)}
  // the forecourt, to either side of the open axis
  {const at=(kind,a,b,yaw=0,r=0,h=2)=>{const [x,z]=toWorld(pal,a,b);if(occAt(x,z)&(ROAD|WET))return;prop(kind,x,z,pal.yaw+yaw);if(r)post(x,z,r,h)};
    for(const s of [-1,1]){for(let z=-296;z<=-204;z+=23)at('flagpole',s*25,z,0,.45,9);for(let z=-285;z<=-210;z+=15)at('planter',s*37,z,0,1.15,.7);
      at('fountain',s*46,-248,0,2.6,1.4);at('figure',s*45,-278,s*Math.PI/2,1,3.5);at('figure',s*45,-216,s*Math.PI/2,1,3.5);
      for(let i=0;i<3;i++)at('flock',s*ra(8,42),ra(-290,-215),ra(0,TAU));for(let i=0;i<6;i++)at('chat',s*ra(10,44),ra(-295,-208))}}
  await tick(.96);
  // along the great road: vendors, and banners near the palace and the arena
  {
    const ba=M.PLACES.barbitseum;
    for(const r of roads){if(r.id==='west')continue;const pts=resample(r.pts,r.id==='ring'||r.id==='palace'?11:26);
      for(let i=0;i<pts.length;i++){const p=pts[i],side=rand()<.5?1:-1,hw=r.id==='palace'?22:r.w/2,nx=-p[3]*side,nz=p[2]*side,yaw=Math.atan2(nx,nz);
        const grand=Math.hypot(p[0]-M.APEX.x,p[1]-M.APEX.z)<420||Math.hypot(p[0]-ba.x,p[1]-ba.z)<260;
        if(grand&&i%2===0){for(const s of [1,-1]){const x=p[0]-p[3]*s*(hw-.5),z=p[1]+p[2]*s*(hw-.5);if(roomFor(x,z,.3))prop('banner',x,z,Math.atan2(-p[3]*s,p[2]*s))}continue}
        const q=rand();if(q>(r.id==='ring'?.6:.2))continue;const x=p[0]+nx*(hw-2.2),z=p[1]+nz*(hw-2.2);if(!roomFor(x,z,1)||avenue.has(avKey(x,z)))continue;
        const kind=r.id==='ring'?(q<.24?'stall':q<.34?'cart':q<.48?'bench':q<.54?'barrel':'crate'):q<.1?'stall':q<.13?'cart':q<.17?'bench':q<.19?'barrel':'crate';prop(kind,x,z,yaw);if(kind==='stall'||kind==='cart')post(x,z,1,2.4)}}
    await tick(.96);
  }
  P.trees=Float32Array.from(trees);
  // washing strung across the narrow lanes, and things left by the doors
  for(let i=0;i<rows.length;i++){
    const r=rows[i],kind=r.hood.kind,tight=kind==='old'||kind==='slum';
    const pts=resample(r.pts,tight?13:34);
    for(const p of pts){
      const nx=-p[3],nz=p[2],side=rand()<.5?1:-1;
      if((tight&&rand()<.65)||(kind==='common'&&r.hw<3.4&&rand()<.3)){const reach=r.hw+1,ax=p[0]+nx*reach,az=p[1]+nz*reach,bx=p[0]-nx*reach,bz=p[1]-nz*reach;
        if(built[((az-Z0)/OC|0)*OM+((ax-X0)/OC|0)]&&built[((bz-Z0)/OC|0)*OM+((bx-X0)/OC|0)])prop('laundry',ax,az,0,{y:heightAt(ax,az)+ra(4.2,5.6),x1:bx,z1:bz,y1:heightAt(bx,bz)+ra(4.2,5.6)})}
      else if(rand()<(tight?.16:.1)){const x=p[0]+nx*side*(r.hw-1),z=p[1]+nz*side*(r.hw-1);if(r.hw>2.4&&roomFor(x,z,.7))prop('chat',x,z,0)}
      else if(rand()<.2){const x=p[0]+nx*side*(r.hw-.55),z=p[1]+nz*side*(r.hw-.55);if(roomFor(x,z,.5))prop(['barrel','crate','bench','barrel','cart'][rand()*(r.hw>2.6?5:4)|0],x,z,Math.atan2(nx*side,nz*side))}
    }
    await pace(i,.97);
  }
  // no bench across a flower bed: the palace's beds and the planters in the squares
  {const beds=(P.garden||[]).filter(g=>g.kind==='flowerbed'),inBed=(b,g)=>{const dx=b.x-g.x,dz=b.z-g.z,c=Math.cos(g.yaw),s=Math.sin(g.yaw);return Math.abs(dx*c-dz*s)<g.w/2+1.1&&Math.abs(dx*s+dz*c)<g.d/2+1.1};
    for(let c=0;c<props.length;c++){const L=props[c];if(!L.some(p=>p.kind==='bench'))continue;
      const near=[];for(const o of [-CHUNKS-1,-CHUNKS,-CHUNKS+1,-1,0,1,CHUNKS-1,CHUNKS,CHUNKS+1])for(const q of props[c+o]||[])if(q.kind==='planter')near.push(q);
      props[c]=L.filter(b=>b.kind!=='bench'||!near.some(q=>Math.hypot(q.x-b.x,q.z-b.z)<2.4)&&!beds.some(g=>inBed(b,g)))}}
  // boats drawn up on the shipyards' slips
  for(const s of quaySegs.concat(Array.from({length:nc},(_,i)=>i))){
    const a=coast[s],x=(a[0]+coast[(s+1)%nc][0])/2,z=(a[1]+coast[(s+1)%nc][1])/2;
    if(x<mapX(640)||x>mapX(885)||z<mapZ(860)||z>mapZ(1000)||s%3)continue;
    const gx=shoreAt(x+20,z)-shoreAt(x-20,z),gz=shoreAt(x,z+20)-shoreAt(x,z-20),g=Math.hypot(gx,gz)||1,bx=x+gx/g*11,bz=z+gz/g*11;
    if(!built[((bz-Z0)/OC|0)*OM+((bx-X0)/OC|0)]&&prop('boat',bx,bz,Math.atan2(gx,gz),{slip:true}))post(bx,bz,3,3);
  }
  // the rocky stretch of the arrival beach, east of the door
  {
    const rock=(x,z,r)=>{prop('rock',x,z,rand()*TAU,{r});if(r>.75)post(x,z,r*.75,r*.9)};
    for(let n=0,got=0;got<260&&n<9000;n++){const x=door.x+ra(28,125),z=door.z+ra(-45,70),s=shoreAt(x,z);if(s<-3||s>13+6*rand())continue;got++;rock(x,z,.25+rand()**3*2.1)}
    for(let n=0,got=0;got<9&&n<600;n++){const x=door.x+ra(-20,18),z=door.z+ra(-10,9),d=Math.hypot(x-door.x,z-door.z);if(d<7||d>22||shoreAt(x,z)<0||Math.hypot(x-door.x-5.6,z-door.z-2.2)<3||Math.abs(x-door.x)<3&&z>door.z)continue;got++;rock(x,z,ra(.2,.9))}
  }

  /* --- the town: markets, stores, guards and the small work of the streets --- */
  let layPriceBoards;
  {
    const tr=mulberry32(seed+90210),paved=(x,z)=>{const o=((z-Z0)/OC|0)*OM+((x-X0)/OC|0);return !!(occ[o]&(ROAD|STREET|PLAZA))&&!built[o]};
    const spot=(act,x,z,tx,tz,who)=>{const d=P.decks,p=prop('spot',x,z,Math.atan2(x-tx,z-tz),{act,who});if(!p)return;
      for(const k of d){const dx=x-k.x,dz=z-k.z,c=Math.cos(k.yaw),s=Math.sin(k.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;if(Math.abs(lx)<=k.w/2&&Math.abs(lz)<=k.d/2)p.y=Math.max(p.y,lerp(k.y0,k.y1,lz/k.d+.5))}return p};
    for(const [x,z,kind,gap] of corners){const o=((z-Z0)/OC|0)*OM+((x-X0)/OC|0);if(built[o]||occ[o]&(WET|ROAD|STREAM|PLAZA))continue;
      const r=rand();if(gap&&r<.22){prop('mark',x,z,rand()*TAU,{mark:'ruin'})}else if(r<(gap?.55:.16))tree(x,z,ra(.45,.75),['olive','cypress','broad','bush'][rand()*4|0])}
    P.trees=Float32Array.from(trees);
    P.stores=T_.chooseStores({seed,lots:P.lots,LOT,KIND_NAMES,markets:P.markets,heightAt,paved,flag:FLAG.store,shopFlag:FLAG.shop,topOf:storeTop});
    T_.layMarkets({rand:tr,markets:P.markets,prop,post,spot});
    T_.postSpots({rand:tr,places:P.places,props,lots:P.lots,LOT,KIND_NAMES,flag:FLAG.store,spot,prop,post,paved,pal,lib:P.places.find(p=>p.id==='library')});
    const clearAt=(x,z)=>!built[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)];
    T_.gateways({seed,roads:P.roads,prop,post,clearAt:(x,z)=>!(occ[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)]&(WET|STREAM))&&!P.decks.some(d=>Math.hypot(d.x-x,d.z-z)<d.d/2+4)});
    P.beats=T_.beats({markets:P.markets,square:P.places.find(p=>p.id==='square'),ring:P.ring,pal,clearAt});
    // nothing left lying across a store's door
    for(const s of P.stores){const [x,z]=toWorld(s,0,-s.d/2-1.4);for(const c of new Set([s.chunk,chunkAt(x,z)]))props[c]=props[c].filter(p=>p.kind==='spot'||p.kind==='gateway'||Math.hypot(p.x-x,p.z-z)>2.4)}
    // outside stairs on some older houses
    for(let i=0;i<lots.length;i++){const L_=P.lots,o=i*LOT,kind=KIND_NAMES[L_[o+9]],w=L_[o+3],d=L_[o+4],seed_=L_[o+8];
      if(L_[o+11]&(FLAG.shop|FLAG.store)||w<8||!(kind==='old'||kind==='slum'||kind==='south'||kind==='villa'||kind==='harbor')||tr()>.09||L_[o+11]&(FLAG.doorA|FLAG.doorB|FLAG.doorM))continue;
      const side=(seed_*61.7)%1<.5?-1:1,at={x:L_[o],z:L_[o+1],yaw:L_[o+5]},[x,z]=toWorld(at,-side*(w/2-.15-w*.21),-d/2-.36);if(!paved(x,z))continue;
      L_[o+11]|=FLAG.stair;P.solids.push({x,z,yaw:at.yaw,w:w*.42+.3,d:.72,top:L_[o+2]+4.5})}
    const L=layoutStores(P.stores,{heightAt});
    P.solids.push(...L.solids);P.decks.push(...L.decks);
    for(const q of L.spots){const c=chunkAt(q.x,q.z);if(c>=0)props[c].push(q)}
    clearLanes({ring:P.ring},props);   // the carriages' two lanes on the great road (carriages.js)
    // written signs, notice boards and the curiosities, each on free ground with its collider
    const wet=(x,z,mask)=>{const o=((z-Z0)/OC|0)*OM+((x-X0)/OC|0);return !!built[o]||!!(occ[o]&mask)};
    layPriceBoards=T_.signsAndCurios({P,props,prop,post,heightAt,taken:(x,z,road)=>wet(x,z,road?WET|STREAM:WET|STREAM|ROAD),lots:P.lots,LOT,FLAG,KIND_NAMES,flat:FLAG.flat|0,skip:FLAG.store|FLAG.stair});
  }

  /* --- a clearing in the woods behind the arrival beach, where a metal dragon is hidden (dragon-ride.js) --- */
  {
    const D=P.den={x:-703,z:-2510,r:7},hr=mulberry32(seed+4177),near=(x,z)=>Math.hypot(x-D.x,z-D.z);
    // an old trail, half grown over: it leaves the path unmarked and only shows a little way in
    const trail=[[-617,-2534],[-634,-2529],[-652,-2517],[-671,-2519],[-690,-2512],[D.x+3,D.z]],off=(x,z)=>lineDist(x,z,trail)[0];
    D.y=heightAt(D.x,D.z);D.yaw=Math.PI/2-.25;D.trail=trail;
    const kept=[],keep=(x,y,z,s,k,r)=>kept.push(x,y,z,s,k,r),old=P.trees;
    for(let i=0;i<old.length;i+=TREE){const x=old[i],z=old[i+2],s=old[i+3],k=old[i+4],d=near(x,z);
      if(d<130&&(d<D.r+SIZE[TREE_KINDS[k]][1]*s||k!==4&&off(x,z)<1.7||k===4&&off(x,z)<.9))continue;keep(x,old[i+1],z,s,k,old[i+5])}
    // and thicker woods round it, so that it is found and not seen from the path
    const by=[];for(let i=0;i<kept.length;i+=TREE)if(near(kept[i],kept[i+2])<36)by.push([kept[i],kept[i+2]]);
    for(let n=0,got=0;n<900&&got<64;n++){const a=hr()*TAU,d=lerp(9,30,hr()),x=D.x+Math.cos(a)*d,z=D.z+Math.sin(a)*d,bush=hr()<.34,kind=bush?'bush':hr()<.62?'broad':'pine',s=bush?.8+hr()*.6:.85+hr()*.45;
      if(d<D.r+SIZE[kind][1]*s||off(x,z)<(bush?1.6:2.6)||SIZE[kind][0]*s>over(x,z,SIZE[kind][1]*s)-heightAt(x,z)-1)continue;
      if(!by.some(t=>Math.hypot(t[0]-x,t[1]-z)<(bush?1.6:3))){got++;by.push([x,z]);keep(x,heightAt(x,z),z,s,TREE_KINDS.indexOf(kind),hr())}}
    P.trees=Float32Array.from(kept);
    // trodden ground, and what whoever hid it left there
    const wear=(k,f)=>{cover[4*k+2]=Math.min(cover[4*k+2],lerp(255,96,f));cover[4*k+1]=Math.max(cover[4*k+1],150*f);cover[4*k]=Math.max(cover[4*k],52*f)};
    nearSeg(N,CELL,D.x,D.z,D.x,D.z,11,(k,d)=>wear(k,1-smoothstep(5,11,d)));
    for(let i=2;i<trail.length;i++)nearSeg(N,CELL,...trail[i-1],...trail[i],3.5,(k,d)=>wear(k,.75*(1-d/3.5)));
    for(const [kind,a,d,yaw] of [['crate',2.55,7.1,.5],['crate',2.8,7.6,1.9],['barrel',2.33,7.3,0],['bench',4.1,6.9,.7]]){const x=D.x+Math.cos(a)*d,z=D.z+Math.sin(a)*d;props[chunkAt(x,z)].push({kind,x,y:heightAt(x,z),z,yaw,seed:hr()});post(x,z,.5,.9)}
  }

  /* --- farm islands and boat loops --- */
  {
    // (their own numbers, taken up where the city's once stood, so that no change to a street moves an island that saved jobs know by its place)
    const rand=mulberry32((seed^0x41524954)+Math.imul(7464413,0x6D2B79F5)|0),ra=(a,b)=>a+(b-a)*rand();
    const open=(x,z,r)=>{if(Math.abs(x-X0-END/2)>END/2-r||Math.abs(z-Z0-END/2)>END/2-r)return false;return shoreAt(x,z)<-(r+70)};
    const routes=M.ROUTES.map(r=>{
      const pts=resample(curve(r,true,40),40).map(p=>[p[0],p[1]]);
      // ease any stretch that runs close inshore out to open water
      for(let it=0;it<30;it++)for(const p of pts){if(shoreAt(p[0],p[1])<-70)continue;const gx=shoreAt(p[0]+40,p[1])-shoreAt(p[0]-40,p[1]),gz=shoreAt(p[0],p[1]+40)-shoreAt(p[0],p[1]-40),g=Math.hypot(gx,gz)||1;p[0]-=gx/g*14;p[1]-=gz/g*14}
      return pts;
    });
    // the one great old island of the outer bay, over a mile across (the city's ferries land there: ferry.js). Every boat goes round it
    const G=M.GREAT_ISLE,isles=P.isles=[{...G,seed:.4187,crop:true,great:true}],out=G.r+130;
    for(const [n,r] of routes.entries()){let q=r;for(let it=0;it<9;it++){let hit=false;for(const p of q){const dx=p[0]-G.x,dz=p[1]-G.z,d=Math.hypot(dx,dz)||1;if(d<out){hit=true;p[0]=G.x+dx/d*(out+2);p[1]=G.z+dz/d*(out+2)}}if(!hit)break;q=resample([...q,q[0]],40).slice(0,-1).map(p=>[p[0],p[1]])}routes[n]=q}
    P.boats=routes.map(r=>({pts:Float32Array.from(r.flat()),length:lengthOf(r)}));
    const add=(x,z,r)=>{if(!open(x,z,r)||isles.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+r+30)||routes.some(t=>lineDist(x,z,t)[0]<r+24))return;isles.push({x,z,r,seed:rand(),crop:r>60&&rand()<.55})};
    for(const i of M.ISLES)for(const k of [1,.7,.45]){const n=isles.length;add(i.x,i.z,i.r*k);if(isles.length>n)break}
    for(let n=0;n<8000&&isles.length<68;n++){const south=rand(),x=ra(-3900,900),z=lerp(500,4050,Math.sqrt(south));add(x,z,15+rand()**3*(z>2400?130:70))}
    {const I=farmIsle(isles,[-1655,1651],(x,z,r)=>routes.every(t=>lineDist(x,z,t)[0]>r+20));if(I)isles.push(I)}   // the small farm by the ferry's first stop (quest-ground.js); last, so that no other island's number moves
  }
  // Sercie Tower and its bridge: what is walked on, what stands in the way, who is about
  P.decks.push(...tower.decks);P.solids.push(...tower.solids);
  P.decks.push(...loft.decks);P.solids.push(...loft.solids);for(const q of loft.props)props[chunkAt(q.x,q.z)].push({seed:hash2(q.x|0,q.z|0,seed),...q});
  for(const q of [...tower.spots,...loft.spots])props[chunkAt(q.x,q.z)].push({kind:'spot',seed:hash2(q.x*8|0,q.z*8|0,seed),...q});
  for(const q of tower.statues){props[chunkAt(q.x,q.z)].push({kind:'adorn',form:'sercie',seed:hash2(q.x|0,q.z|0,seed),...q});P.solids.push({x:q.x,z:q.z,r:1,top:q.y+4})}
  for(const q of tower.props){props[chunkAt(q.x,q.z)].push({seed:hash2(q.x|0,q.z|0,seed),...q})}
  adornPlan(P,mulberry32(seed+5151),{kinds:TREE_KINDS,heightAt,shoreAt});   // monuments, wiverwells, tall trees (adorn.js)
  const isBuilt=(x,z)=>!!built[((z-Z0)/OC|0)*OM+((x-X0)/OC|0)];
  quayWalls(P,{heightAt,height,occupied:isBuilt});   // (quaywall.js)
  T_.harborGoods(P,(kind,x,z,yaw,e)=>props[chunkAt(x,z)].push({kind,x,z,yaw,...e}));
  // rocks at the foot of the outcrops
  {const rr=mulberry32(seed+611);
    for(const q of M.SCARPS){const a=q.face*Math.PI/180,fx=Math.sin(a),fz=-Math.cos(a);
      for(let n=0;n<34;n++){const t=(rr()-.5)*q.len*.85,o=3+rr()*7,x=q.x-fz*t+fx*o,z=q.z+fx*t+fz*o,r=.3+rr()**3*1.9,c=chunkAt(x,z),m=((z-Z0)/OC|0)*OM+((x-X0)/OC|0);
        if(c<0||built[m]||occ[m]&(ROAD|STREET|PLAZA))continue;props[c].push({kind:'rock',x,y:heightAt(x,z)-r*.15,z,yaw:rr()*TAU,seed:rr(),r});if(r>.8)post(x,z,r*.7,r*.9)}}}
  P.walls=retaining({P,LOT,built,OM,OC,heightAt,occ,street:ROAD|STREET|PLAZA,stream:sd});
  {const near=P.walls.map(q=>[q.x,q.z]),bins=new Set(near.map(([x,z])=>Math.round(x/6)*65536+Math.round(z/6)));
    for(const q of streetBanks(P,{lines:[...roads,...rows,...crosses,...P.places.filter(q=>q.id==='quay'&&!q.pier&&!q.wall).flatMap(q=>[-8.5,-11.5].map(z=>({pts:[-.5,.5].map(t=>toWorld(q,t*q.w,z)),hw:0})))],heightAt,built:isBuilt,street:(x,z)=>!!(occAt(x,z)&(ROAD|STREET|PLAZA)),stream:(x,z)=>sd[clamp((z-Z0)/CELL|0,0,N-1)*N+clamp((x-X0)/CELL|0,0,N-1)]<14}))
      if(![-1,0,1].some(u=>[-1,0,1].some(v=>bins.has(Math.round(q.x/6+u)*65536+Math.round(q.z/6+v)))))P.walls.push(q)}
  for(const q of P.walls)P.solids.push({x:q.x,z:q.z,yaw:q.yaw,w:q.w,d:q.d,top:q.y1+.2,wall:true});
  waysidePlan(P,{heightAt,shoreAt,paveAt:(x,z)=>bilinear(cover,x,z,4,0)/255,over,occupied:isBuilt,villa:(x,z)=>kindAt(x,z)==='villa'});   // (wayside.js)
  tideSite(P,{heightAt});   // the tidewalkers' rocks and the way to them (tidewalk/site.js)
  // the small civic buildings that take a house's place (infill.js); from here on nothing asks the dice
  infillSites({P,sites:CIVIC.filter(c=>c.infill),heightAt,occAt:occAt_,bits:{ROAD,STREET,PLAZA,SHUT:WET|ROAD|KEEP|STREAM|PLAZA|OUT},FLAG,place,
    pave:o=>nearRect(N,CELL,o,o.w,o.d,0,k=>{cover[4*k]=235;cover[4*k+1]=cover[4*k+2]=cover[4*k+3]=0})});
  // nothing stands on the ground kept for the civic buildings
  {const sites=P.places.filter(p=>p.id==='civic'),on=(x,z,m=0)=>sites.some(p=>{const dx=x-p.x,dz=z-p.z,far=(p.w+p.d)/2+4;if(dx>far||dx<-far||dz>far||dz<-far)return false;const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return Math.abs(dx*c-dz*s)<p.w/2+m&&Math.abs(dx*s+dz*c)<p.d/2+m});
    // (nor any tree in the way onto a bridge)
    const ends=P.decks.filter(d=>d.kind==='bridge').flatMap(d=>[-1,1].map(e=>({x:d.x+Math.sin(d.yaw)*e*(d.d/2+3),z:d.z+Math.cos(d.yaw)*e*(d.d/2+3),yaw:d.yaw,w:d.w/2+.6}))),way=(x,z)=>ends.some(q=>{const dx=x-q.x,dz=z-q.z;if(dx>20||dx<-20||dz>20||dz<-20)return false;const c=Math.cos(q.yaw),s=Math.sin(q.yaw);return Math.abs(dx*c-dz*s)<q.w&&Math.abs(dx*s+dz*c)<4.5});
    // (nor through a bridge, nor standing in the stream)
    const spans=P.decks.filter(d=>d.kind==='bridge'),through=(x,z)=>spans.some(d=>{const dx=x-d.x,dz=z-d.z;if(dx*dx+dz*dz>(d.d/2+3)**2)return false;const c=Math.cos(d.yaw),s=Math.sin(d.yaw);return Math.abs(dx*c-dz*s)<d.w/2+1.1&&Math.abs(dx*s+dz*c)<d.d/2+1});
    const wet=(x,z)=>{if(bilinear1(sd,x,z)>7)return false;const S=P.stream;let b=1e9,y=0;for(let i=0;i<S.length;i+=4){const q=(S[i]-x)**2+(S[i+2]-z)**2;if(q<b){b=q;y=S[i+1]}}return b<100&&heightAt(x,z)<y+.05};
    const keep=[],T=P.trees;for(let i=0;i<T.length;i+=TREE)if(!on(T[i],T[i+2],2)&&!way(T[i],T[i+2])&&!through(T[i],T[i+2])&&!wet(T[i],T[i+2]))for(let k=0;k<TREE;k++)keep.push(T[i+k]);for(const p of sites)for(const [x,z,s] of CIVIC.find(c=>c.id===p.site)?.trees||[]){const [u,v]=toWorld(p,x,z);keep.push(u,p.y,v,s,TREE_KINDS.indexOf('cypress'),hash2(u*8|0,v*8|0,seed))}P.trees=Float32Array.from(keep);
    for(let c=0;c<props.length;c++)if(props[c].length)props[c]=props[c].filter(p=>!on(p.x,p.z));
    P.solids=P.solids.filter(q=>!on(q.x,q.z));
    const L_=P.lanterns,l=[];for(let i=0;i<L_.length;i+=4)if(!on(L_[i],L_[i+2],-1))l.push(L_[i],L_[i+1],L_[i+2],L_[i+3]);P.lanterns=Float32Array.from(l)}
  // (no birds on Setil, for now: what was put down for them is taken up again, so that all that was drawn after them stays where it is)
  for(let c=0;c<props.length;c++)if(props[c].some(p=>p.kind==='flock'))props[c]=props[c].filter(p=>p.kind!=='flock');
  layPriceBoards();   // last of what stands on the ground (town.js)
  await tick(.995);
  for(const q of P.stairs)deck({...q,kind:'stair'});
  await tick(1);
  // the rest of the island, after everything of the city's (country/plan.js)
  return addCountry(seatPeople(P));
}

/* ---------- the questions asked of a finished plan ---------- */
export const heightOf=P=>(x,z)=>bilinear1(P.height,x,z);
export function planQueries(P){
  const {height,shore,cover}=P;
  P.heightAt=heightOf(P);
  P.shoreAt=(x,z)=>bilinear1(shore,x,z);
  P.coverAt=(x,z,out=[0,0,0,0])=>{for(let k=0;k<4;k++)out[k]=bilinear(cover,x,z,4,k)/255;return out};
  countryQueries(P);if(P.country)P.growth=countryGrowth(P);   // (every tree, vine and hedge out there: country/growth.js)
  P.place=id=>P.places.find(p=>p.id===id);
  const V=P.country?.village;P.districtAt=(x,z)=>V&&Math.hypot(x-V.x,z-V.z)<V.r+30?'village':T_.districtAt(P.seed,x,z);   // (no quarter of the city's: only the words for it are the same kind)
  P.lotsIn=c=>{const [start,count]=P.lotsOf[c]||[0,0];return P.lots.subarray(start*LOT,(start+count)*LOT)};

  // oriented boxes and posts, filed under every chunk they touch
  const byChunk=new Map(),file=(map,o,r)=>{
    for(let i=Math.floor((o.x-r-X0)/CHUNK),i1=Math.floor((o.x+r-X0)/CHUNK);i<=i1;i++)for(let j=Math.floor((o.z-r-Z0)/CHUNK),j1=Math.floor((o.z+r-Z0)/CHUNK);j<=j1;j++){
      const k=chunkIJ(i,j);if(k<0)continue;if(!map.has(k))map.set(k,[]);map.get(k).push(o)}
  };
  const box=(x,z,yaw,w,d,top)=>{const o={x,z,yaw,w,d,top};file(byChunk,o,Math.hypot(w,d)/2);return o};
  const L=P.lots;
  P.lotSolid=new Map();   // by lot: homes.js sets one aside while its house is open
  for(let i=0;i<L.length;i+=LOT)if(!(L[i+11]&FLAG.store))P.lotSolid.set(i/LOT,box(L[i],L[i+1],L[i+5],L[i+3],L[i+4],L[i+2]+L[i+6]*3.2+2));
  for(const s of P.solids)file(byChunk,s,s.r??Math.hypot(s.w,s.d)/2);
  const T=P.trees;
  for(let i=0;i<T.length;i+=TREE)if(T[i+4]!==4)file(byChunk,{x:T[i],z:T[i+2],r:.35*T[i+3],top:T[i+1]+5*T[i+3]},1);
  for(const p of P.places)if(p.id==='quad')for(const t of quadTrees(p)){const [x,z]=toWorld(p,t.x,t.z);file(byChunk,{x,z,r:.35*t.scale,top:p.y+5*t.scale},1)}   // (planted by trees.js)
  for(const p of P.places){
    const y=p.y;
    if(p.id==='palace'){const [x,z]=toWorld(p,0,20);box(x,z,p.yaw,p.w,p.d-40,y+45)}
    else if(p.id==='library')box(p.x,p.z,p.yaw,p.w,p.d,y+48);
    else if(p.id==='barbitseum')file(byChunk,{x:p.x,z:p.z,r:p.r,top:y+22},p.r);
    else if(p.terrace){const [x,z]=toWorld(p,(ROOF.x0-p.w/2)/2,0),[u,v]=toWorld(p,(ROOF.x0+p.w/2)/2,0);box(x,z,p.yaw,ROOF.x0+p.w/2,p.d,y+p.floors*3.4+2);box(u,v,p.yaw,p.w/2-ROOF.x0,p.d,y+ROOF.y-.02)}
    else if(p.id==='college'||p.id==='oboras')box(p.x,p.z,p.yaw,p.w,p.d,y+(p.floors||4)*3.4+2);
    else if(p.id==='school')box(p.x,p.z,p.yaw,p.w,p.d,y+6);
    else if(p.id==='belltower')box(p.x,p.z,p.yaw,6,6,y+30);
    else if(p.id==='wall')box(p.x,p.z,p.yaw,p.len,p.d,p.y1+p.h);
    else if(p.id==='walltower')file(byChunk,{x:p.x,z:p.z,r:p.r,top:y+p.h},p.r);
    else if(p.id==='gate')for(const s of [-1,1]){const w=(p.w+6)/2-4.25,[x,z]=toWorld(p,s*(4.25+w/2),0);box(x,z,p.yaw,w,p.d,y+p.h)}
  }
  // the side walls of the palace approach, and the cheek walls of the library steps
  for(const [id,at,z,w,d] of [['palace',45,-174,2.2,48],['library',48,null,6,14.3]]){const p=P.places.find(p=>p.id===id);if(!p)continue;
    for(const s of [-1,1]){const [x,wz]=toWorld(p,s*at,z??-p.d/2-7);box(x,wz,p.yaw,w,d,p.y+6)}
  }
  P.solidsOf=c=>byChunk.get(c)||[];
  const unfile=(map,o)=>{for(const list of map.values()){const i=list.indexOf(o);if(i>=0)list.splice(i,1)}};
  P.addSolid=o=>file(byChunk,o,o.r??Math.hypot(o.w,o.d)/2);P.removeSolid=o=>unfile(byChunk,o);
  storeQueries(P);

  const decks=new Map();for(const d of P.decks)file(decks,d,Math.hypot(d.w,d.d)/2);
  P.addDeck=d=>file(decks,d,Math.hypot(d.w,d.d)/2);P.removeDeck=d=>unfile(decks,d);
  // the top of the highest deck under (x,z), or null
  P.deckAt=(x,z)=>{
    const c=chunkAt(x,z),list=decks.get(c);let best=null;
    if(list)for(const k of list){const dx=x-k.x,dz=z-k.z,co=Math.cos(k.yaw),si=Math.sin(k.yaw),lx=dx*co-dz*si,lz=dx*si+dz*co;
      if(Math.abs(lx)>k.w/2||Math.abs(lz)>k.d/2)continue;const y=lerp(k.y0,k.y1,lz/k.d+.5);if(best===null||y>best)best=y}
    return best;
  };
  floatQueries(P);   // the islands, their stages and the ferries (afloat.js)
  P.coaches=createCarriages(P);   // the carriages on the ring (carriages.js)
  return P;
}
