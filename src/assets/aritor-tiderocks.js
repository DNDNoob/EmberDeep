// The tidewalkers' rocks at the arrival beach (docs/aritor.md "Oboras's tide walk"): a few boulders standing in the shallows with the brown band
// the tidewalkers have laid on them between low and high water: about four feet of it, darkest over the middle two, paler outward. In the mesh
// format of docs/aritor.md. Origin: y 0 is the lake at mean level (not the ground), so the band stands where the water moves.
//   tideRocks({seed,lod}) -> BufferGeometry
//   tideSurface(i,a,y,seed) -> {x,y,z,nx,nz}: a point of rock i's skin at angle a (0 = +x, PI/2 = +z) and height y, where a tidewalker sits
import {Kit,MAT} from './aritor-kit.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {valueNoise2} from '../lib/rng.js';

export const BAND={dark:0.305,edge:0.61};   // half heights: the dark two feet, and the whole four
// x, z, half widths, the foot and the head of each
export const ROCKS=[{x:0,z:0,rx:1.5,rz:0.95,lo:-1.15,hi:1.3},{x:-2.15,z:0.35,rx:0.85,rz:0.75,lo:-1.1,hi:0.82},{x:2.05,z:-0.25,rx:1.0,rz:0.85,lo:-1.15,hi:1.02},
  {x:1.15,z:1.0,rx:0.55,rz:0.5,lo:-0.9,hi:0.2},{x:-1.1,z:-1.15,rx:0.7,rz:0.6,lo:-1.2,hi:0.45}];
const BROWN=[0.052,0.019,0.006],STONE=[0.74,0.70,0.60];   // (far apart, so the band tells even in the purple light of dusk)
// how much of the stain lies at height y
export const stain=y=>{const a=Math.abs(y);return a<=BAND.dark?1-0.1*(a/BAND.dark)**2:0.52*(1-smoothstep(BAND.edge-0.1,BAND.edge,a))};
// the rock's radius factor at (angle, height): lumps, the same at every level of detail
const lump=(i,a,y,seed)=>{const u=Math.cos(a)*1.7+i*7.3+(seed%17),v=Math.sin(a)*1.7+y*1.9;return 1+0.34*(valueNoise2(u,v,7)-0.5)+0.12*(valueNoise2(u*3.1,v*3.1,9)-0.5)};
function skin(i,a,y,seed){
  const R=ROCKS[i],t=clamp((y-R.lo)/(R.hi-R.lo),0,1),r=Math.pow(Math.max(0,1-Math.pow(t,3.2)),0.5)*lerp(1.08,1,t)*lump(i,a,y,seed);
  return [R.x+Math.cos(a)*R.rx*r,y,R.z+Math.sin(a)*R.rz*r];
}
export function tideSurface(i,a,y,seed=1){
  const p=skin(i,a,y,seed),q=skin(i,a+0.05,y,seed),o=skin(i,a-0.05,y,seed),tx=q[0]-o[0],tz=q[2]-o[2],l=Math.hypot(tx,tz)||1;
  return {x:p[0],y,z:p[2],nx:tz/l,nz:-tx/l};
}
export function tideRocks({seed=1,lod=0}={}){
  const k=new Kit(),seg=lod?14:34,rows=lod?22:44;
  for(const [i,R] of ROCKS.entries()){
    const base=k.count,at=(j,n)=>{const a=j/seg*TAU,t=n/rows,y=R.lo+(R.hi-R.lo)*(1-(1-t)**1.5);return n===rows?[R.x,R.hi,R.z]:skin(i,a,y,seed)};
    for(let n=0;n<=rows;n++)for(let j=0;j<=seg;j++){
      const p=at(j%seg,n),a=at((j+1)%seg,n),b=at((j+seg-1)%seg,n),c=at(j%seg,Math.min(rows,n+1)),d=at(j%seg,Math.max(0,n-1));
      const ux=a[0]-b[0],uy=a[1]-b[1],uz=a[2]-b[2],vx=c[0]-d[0],vy=c[1]-d[1],vz=c[2]-d[2];
      let nx=vy*uz-vz*uy,ny=vz*ux-vx*uz,nz=vx*uy-vy*ux;if(n>=rows){nx=0;ny=1;nz=0}
      const s=stain(p[1]+(valueNoise2(p[0]*2.1,p[2]*2.1,3)-0.5)*0.07),shade=0.86+0.3*valueNoise2(p[0]*3.3+i,p[2]*3.3+p[1]*4,5);
      k.mat(MAT.ROCK,{color:STONE.map((v,m)=>lerp(v*shade,BROWN[m]*(0.85+0.3*(shade-0.86)),s)),seed:(i*0.19+0.11)%1,y:1});
      k.vert(p[0],p[1],p[2],nx,ny,nz,j/seg*TAU*R.rx,p[1]-R.lo);
    }
    for(let n=0;n<rows;n++)for(let j=0;j<seg;j++){const q=base+n*(seg+1)+j,u=q+seg+1;k.face(q,u,q+1);if(n<rows-1)k.face(q+1,u,u+1)}
  }
  return k.build();
}
