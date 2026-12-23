// The Great Caverns' world mesh: one domed cavern built from the floor's grid. Rough rock walls that rise high in the big halls and lean
// inward into a vaulted ceiling, stalactites, stone columns, crystal clusters, glowing pools, shafts of light and glow worms.
// Nothing here changes the game: what is solid is the grid (walls, and tile 3 columns); all the rest is out of reach or walked through.
// Light from the crystals, pools and shafts is baked into the rock's vertices, so a hall reads at a distance without real lights.
import * as THREE from 'three';
import {mulberry32,hashStr} from './lib/rng.js';
import {clamp,smoothstep,lerp} from './lib/math.js';
import {HASH31C,VNOISE3C} from './lib/glsl.js';
import {stone,glow} from './lib/materials.js';
import {noise,setSeed,getSeed} from './sculpt.js';
import {caveSpike,caveColumn,caveCrystals} from './assets/props.js';
import {SANCTUARY_HEIGHT} from './sanctuary.js';

const LOW=1.25;        // the ordinary ceiling: passages, the sanctuary approach, and where a doorframe is
const SUB=3;           // lattice steps along one tile
const ROWS=[0,.09,.19,.3,.41,.53,.65,.77,.89,1];   // wall heights as parts of the wall, a few more of them low down
const ACCENTS=[[[.25,.85,1],[.55,.4,1]],[[.5,.45,1],[.95,.35,.8]],[[.2,1,.65],[.3,.7,1]],[[1,.62,.2],[.3,.85,.9]]];

// clearance(x,z): meters from a point to the nearest solid rock (tile value 1), looked for up to 7 tiles away
export function clearance(g,W,H){
  const solid=(x,y)=>x<0||y<0||x>=W||y>=H||g[y*W+x]===1;
  return (x,z)=>{
    let best=7;const cx=Math.floor(x),cz=Math.floor(z);
    for(let r=0;r<=7&&r-1<best;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i+=Math.abs(j)===r?1:2*r||1){
      if(!solid(cx+i,cz+j))continue;
      const dx=Math.max(cx+i-x,0,x-cx-i-1),dz=Math.max(cz+j-z,0,z-cz-j-1);best=Math.min(best,Math.hypot(dx,dz));
    }
    return best;
  };
}

// The shape of the hall: how big the chamber is around each tile corner, and so how high its walls and roof go.
function shape(F){
  const {W,H,g}=F,near=clearance(g,W,H),CW=W+1,CH=H+1;
  const d=new Float32Array(CW*CH);
  for(let z=0;z<CH;z++)for(let x=0;x<CW;x++)d[z*CW+x]=near(x,z);
  // a hall's size at a point is the widest clear circle that covers it
  let R=Float32Array.from(d);
  for(let z=0;z<CH;z++)for(let x=0;x<CW;x++){
    const r=d[z*CW+x];if(r<1)continue;const n=Math.ceil(r+1);
    for(let j=Math.max(0,z-n);j<Math.min(CH,z+n+1);j++)for(let i=Math.max(0,x-n);i<Math.min(CW,x+n+1);i++)
      if(Math.hypot(i-x,j-z)<=r+0.8&&R[j*CW+i]<r)R[j*CW+i]=r;
  }
  for(let pass=0;pass<3;pass++){
    const b=new Float32Array(CW*CH);
    for(let z=0;z<CH;z++)for(let x=0;x<CW;x++){let s=0,n=0;
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=x+i,Z=z+j;if(X<0||Z<0||X>=CW||Z>=CH)continue;const k=(i?1:2)*(j?1:2);s+=R[Z*CW+X]*k;n+=k}
      b[z*CW+x]=s/n}
    R=b;
  }
  const hall=(x,z)=>{const i=clamp(Math.floor(x),0,W-1),j=clamp(Math.floor(z),0,H-1),u=clamp(x-i,0,1),v=clamp(z-j,0,1),k=j*CW+i;
    return lerp(lerp(R[k],R[k+1],u),lerp(R[k+CW],R[k+CW+1],u),v)};
  // roof height: the wall goes up first (higher in a bigger hall), then the dome swells toward the middle
  const height=(x,z)=>{
    const r=hall(x,z),t=clamp(near(x,z)/Math.max(r,0.5),0,1),dome=Math.sqrt(1-(1-t)*(1-t));
    return LOW+0.12+clamp(r-1.1,0,4)*0.62+dome*clamp(r-0.9,0,4.6)*0.95;
  };
  return {near,hall,height};
}

// Which tiles keep a low flat roof and flat walls: the sanctuary and its approach, the walk-through pockets, the lift's mouth.
function flatTiles(F){
  const {W,H}=F,flat=new Float32Array(W*H),room=F.safe?.room;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
    if(F.pocketMask[i])flat[i]=LOW;
    if(room&&F.safeMask[i])flat[i]=y>=room.front?SANCTUARY_HEIGHT:LOW;
  }
  const d=F.lift;
  if(d)for(let n=0;n<2;n++){const x=d.tx+d.fx*n,y=d.tz+d.fz*n;if(x>=0&&y>=0&&x<W&&y<H)flat[y*W+x]=LOW}
  return flat;
}

// ---- where the lights and the scenery go. Each tile has its own dice, so breaking a wall with a pick moves only what was there. ----
const plans=new WeakMap();
function plan(F){
  let p=plans.get(F);if(p)return p;
  const {W,H,g}=F,S=shape(F),flat=flatTiles(F),seed=String(F.variant.seed);
  const dice=(x,y,tag)=>mulberry32(hashStr(seed+':'+tag+':'+x+','+y));
  const accent=ACCENTS[hashStr(seed+':accent')%ACCENTS.length];
  const open=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&g[y*W+x]!==1;
  const plain=(x,y)=>open(x,y)&&!flat[y*W+x]&&g[y*W+x]===0;
  const busy=[...F.sdoors.map(q=>[q.x,q.z,1]),...F.sconces.map(q=>[q.x,q.z,0.8]),...(F.phantoms||[]).map(q=>[q.tx+0.5,q.ty+0.5,1.2])];
  const clearOf=(x,z,r)=>busy.every(q=>Math.hypot(q[0]-x,q[1]-z)>q[2]+r);
  // hall centers: the roomiest points, well apart
  const spots=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(plain(x,y)){const c=S.near(x+0.5,y+0.5);if(c>=1.9)spots.push([c+dice(x,y,'hall')()*0.3,x+0.5,y+0.5])}
  spots.sort((a,b)=>b[0]-a[0]);
  const centers=[];for(const s of spots)if(centers.length<6&&!centers.some(c=>Math.hypot(c[1]-s[1],c[2]-s[2])<7))centers.push(s);
  const pools=[],shafts=[],crystals=[],lights=[],lamps=[];
  centers.forEach(([c,x,z],n)=>{
    const [a,b]=accent,col=n%2?b:a;
    if(n%3!==1){   // a shaft of pale light from a crack in the roof
      const sx=x+(n%3===2?0:0.9),sz=z,h=S.height(sx,sz),sc=[.62,.8,1];
      shafts.push({x:sx,z:sz,h,r:Math.min(1.1,c*0.34),col:sc});
      lights.push({x:sx,y:0.9,z:sz,col:sc,i:0.6,r:3.6},{x:sx,y:h-0.5,z:sz,col:sc,i:1,r:4});
      lamps.push({x:sx,y:1.2,z:sz});
    }
    if(n%3!==2){   // a shallow glowing pool to wade through
      const px=n%3===0?x-1.1:x,pz=n%3===0?z+0.6:z,r=Math.min(2.6,Math.max(0.7,S.near(px,pz)-0.25));
      pools.push({x:px,z:pz,r,col,ph:n*2.1});
      lights.push({x:px,y:0.35,z:pz,col,i:0.85,r:r+2.8});
      lamps.push({x:px,y:0.9,z:pz});
    }
  });
  // crystals: little ones along the foot of the walls, big ones high up where the walls are tall
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    if(!plain(x,y))continue;const r=dice(x,y,'crystal');
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(g[(y+dz)*W+x+dx]!==1)continue;
      const low=r()<0.075,high=r()<0.13,along=(r()-0.5)*0.7,col=accent[r()<0.7?0:1],seedN=(r()*5)|0,size=r(),yaw=r()*6.28,up=r();
      const ex=x+0.5+dx*0.5+(dz?along:0),ez=y+0.5+dz*0.5+(dx?along:0);
      if(!clearOf(ex,ez,0.3))continue;
      if(low){const s=0.2+size*0.22;
        crystals.push({x:ex-dx*0.08,y:0,z:ez-dz*0.08,nx:-dx*0.25,ny:1,nz:-dz*0.25,s,yaw,col,seed:seedN});
        lights.push({x:ex-dx*0.35,y:0.3,z:ez-dz*0.35,col,i:0.5,r:1.9});
      }
      const top=S.height(ex,ez);
      if(high&&top>2.4){const h=1.55+up*(top-2.1),s=0.45+size*0.55,lean=0.25+Math.min(0.6,(h-1.3)*0.25);
        crystals.push({x:ex-dx*(lean-0.2),y:h,z:ez-dz*(lean-0.2),wx:ex,wz:ez,out:[-dx,0,-dz],nx:-dx,ny:-0.15+up*0.7,nz:-dz,s,yaw,col,seed:seedN});
        lights.push({x:ex-dx*(lean+0.55),y:h+0.1,z:ez-dz*(lean+0.55),col,i:0.8,r:2.4+s*1.6});
      }
    }
  }
  p={S,flat,dice,accent,pools,shafts,crystals,lights,lamps,open,plain,clearOf,centers};
  plans.set(F,p);return p;
}
// the torch-like light pool in game.js borrows these, so people and props standing by a pool or a shaft are lit by it
export const cavernLamps=F=>F.sdoors?plan(F).lamps:[];

/* ---------- materials ---------- */
function rockMaterial(){
  const m=stone({vertexColors:true,flatShading:true,roughness:0.9,side:THREE.DoubleSide,unique:true});   // two-sided: a fold in the rock is never a hole
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aGlow;varying vec3 vGlow;varying vec3 vRock;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=aGlow;vRock=position;');
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>',`#include <common>\nvarying vec3 vGlow;varying vec3 vRock;\n${HASH31C}\n${VNOISE3C}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float rkA=vnoise3c(vRock*1.1),rkB=vnoise3c(vRock*7.0),rkC=vnoise3c(vRock*23.0);
        float rkBed=sin(vRock.y*5.5+rkA*2.5+vnoise3c(vRock*0.4)*6.0);
        diffuseColor.rgb*=(0.66+0.2*rkA+0.26*rkB+0.28*rkC)*(0.82+0.3*smoothstep(-0.25,0.25,rkBed));
        diffuseColor.rgb*=mix(vec3(1.14,0.94,0.8),vec3(0.9,0.98,1.1),smoothstep(-0.3,0.5,sin(vRock.y*2.1+rkA*3.0)));
        diffuseColor.rgb*=0.82+0.36*vnoise3c(vRock*vec3(9.0,1.6,9.0)+vec3(9.0));   // streaks where water has run down`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor*=mix(0.45,1.0,smoothstep(0.35,0.6,vnoise3c(vRock*1.4+vec3(3.0))));')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vGlow*diffuseColor.rgb;');
  };
  m.customProgramCacheKey=()=>'cavern-rock';
  return m;
}
const poolTime={value:0};
function poolMaterial(){
  const m=glow({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,unique:true});
  m.onBeforeCompile=sh=>{
    sh.uniforms.uPool=poolTime;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPool;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPool=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPool;uniform float uPool;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float pw=sin(vPool.x*5.0+uPool*0.9+sin(vPool.z*3.1+uPool*0.5)*1.6)*sin(vPool.z*5.7-uPool*0.7+sin(vPool.x*2.3)*1.4);
        diffuseColor.rgb*=0.75+1.5*pow(1.0-abs(pw),6.0);`);
  };
  m.customProgramCacheKey=()=>'cavern-pool';
  return m;
}
function moteMaterial(){
  const m=new THREE.PointsMaterial({size:0.095,vertexColors:true,sizeAttenuation:true,fog:false,toneMapped:false,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.a*=1.0-smoothstep(0.15,0.5,length(gl_PointCoord-0.5));')};
  m.customProgramCacheKey=()=>'cavern-motes';
  return m;
}

/* ---------- the mesh ---------- */
export function buildCavern(F){
  plans.delete(F);
  const {W,H,g}=F,P=plan(F),{S,flat,dice,open,plain,clearOf}=P,dock=F.lift;
  const keep=getSeed();setSeed(hashStr(String(F.variant.seed)));
  const tint=F.stone,base=[0.29*(0.55+tint[0]*0.85),0.2*(0.55+tint[1]*0.85),0.15*(0.55+tint[2]*0.85)];   // earthy stone, tinted by the biome

  // ---- how far a point of the rock is pushed out of the grid: it leans in over your head and breaks up into lumps ----
  const solid=(x,y)=>x<0||y<0||x>=W||y>=H||g[y*W+x]===1?1:0;
  const occupancy=(x,z)=>{let s=0;const cx=Math.floor(x),cz=Math.floor(z);
    for(let j=cz-1;j<=cz+1;j++)for(let i=cx-1;i<=cx+1;i++){if(!solid(i,j))continue;
      s+=Math.max(0,Math.min(i+1,x+0.8)-Math.max(i,x-0.8))*Math.max(0,Math.min(j+1,z+0.8)-Math.max(j,z-0.8))}
    return s/2.56};
  const still=[...F.sdoors.map(q=>[q.x,q.z,0.55]),...F.sconces.map(q=>[q.x,q.z,0.25]),...(F.phantoms||[]).map(q=>[q.tx+0.5,q.ty+0.5,0.8])];
  const flats=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(flat[y*W+x])flats.push([x,y]);
  const memo=new Map(),cell=(x,y,z,k)=>(Math.round(x*k)*32768+Math.round(y*k)+4000)*32768+Math.round(z*k);   // one number for a point, for the caches
  const warp=(x,y,z)=>{
    const key=cell(x,y,z,500);let out=memo.get(key);if(out)return out;
    let m=1;for(const [fx,fz] of flats){m=Math.min(m,smoothstep(0,0.75,Math.hypot(Math.max(fx-x,0,x-fx-1),Math.max(fz-z,0,z-fz-1))));if(!m)break}
    let low=1;for(const [sx,sz,r] of still)low=Math.min(low,smoothstep(r,r+0.55,Math.hypot(sx-x,sz-z)));
    low=lerp(low,1,smoothstep(1.3,1.8,y));
    // toward the open side
    let nx=occupancy(x-0.3,z)-occupancy(x+0.3,z),nz=occupancy(x,z-0.3)-occupancy(x,z+0.3);const l=Math.hypot(nx,nz);
    const k=l>1e-4?Math.min(1,l*2.6)/l:0;nx*=k;nz*=k;
    const r=S.hall(x,z),lean=smoothstep(1.3,S.height(x,z),y)*clamp((r-1.3)*0.24,0,0.9);
    const n1=noise(x*1.7,y*1.5,z*1.7)-0.5,n2=noise(x*4.3+7,y*3.9,z*4.3)-0.5,n=n1+n2*0.45;
    const high=smoothstep(1.2,2.2,y);
    const rough=lerp(clamp(n*0.34-0.08,-0.24,0.07),n*0.55,high);
    // beds of rock: ledges that step in and out as you look up the wall
    const ledge=l>1e-4?(Math.abs(Math.sin(y*3.6+noise(x*0.6,3,z*0.6)*4))-0.6)*0.3*high:0;
    let push=(rough*low+lean+ledge*low)*m;
    const drift=(noise(x*2.3+19,y*2.1,z*2.3)-0.5)*0.34*high*m;
    const bump=y>0.05?(n2*0.5+noise(x*1.1+31,y,z*1.1)-0.5)*0.42*smoothstep(1.35,2.4,y)*m:0;
    out=[x+nx*push+nz*drift,y+bump,z+nz*push-nx*drift];memo.set(key,out);return out;
  };
  const heightAt=(x,z)=>S.height(x,z);

  // ---- baked light ----
  const lit=(px,py,pz,nx,ny,nz)=>{
    // a faint cool glow everywhere so far rock keeps its shape; the roof a little more, so you see how high it is
    const amb=0.014+0.04*smoothstep(1.3,6,py)+(ny<-0.5?0.012:0);
    let r=amb*0.6,gg=amb*0.85,b=amb*1.35;
    for(const L of P.lights){
      let dx=L.x-px,dy=L.y-py,dz=L.z-pz;const d2=dx*dx+dy*dy+dz*dz;if(d2>L.r*L.r)continue;
      const d=Math.sqrt(d2)||1;dx/=d;dy/=d;dz/=d;
      const face=0.08+0.92*Math.max(0,nx*dx+ny*dy+nz*dz),f=1-d2/(L.r*L.r),k=L.i*face*f*f;
      // not through a wall
      let through=false;for(let t=0.25;t<d-0.45&&!through;t+=0.4)through=!!solid(Math.floor(px+dx*t),Math.floor(pz+dz*t))&&!!solid(Math.floor(px+dx*(t+0.15)),Math.floor(pz+dz*(t+0.15)));
      if(through)continue;
      r+=L.col[0]*k;gg+=L.col[1]*k;b+=L.col[2]*k;
    }
    return [r,gg,b];
  };

  // ---- triangles. Corners are cached by position so a shared corner is lit once. ----
  const pos=[],col=[],glw=[],litMemo=new Map();
  const tri=(a,b,c,want,shade)=>{
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-9)return;
    nx/=l;ny/=l;nz/=l;
    // `want` is the way the surface faced before it was roughened: the light is baked for that side, whichever way a fold turns it
    if(want&&nx*want[0]+ny*want[1]+nz*want[2]<0){nx=-nx;ny=-ny;nz=-nz}
    for(const p of [a,b,c]){
      pos.push(p[0],p[1],p[2]);
      const key=cell(p[0],p[1],p[2],50)+':'+(Math.round(nx)*9+Math.round(ny)*3+Math.round(nz));
      let L=litMemo.get(key);if(!L)litMemo.set(key,L=lit(p[0],p[1],p[2],nx,ny,nz));
      // darker in the crease where wall meets floor, paler mineral streaks higher up
      const ao=p[1]<0.02?0.82:1,m=noise(p[0]*0.45+11,p[1]*0.9,p[2]*0.45),k=(shade||1)*ao*(0.72+m*0.62),warm=noise(p[0]*0.3+40,p[1]*0.5,p[2]*0.3)-0.5;
      col.push(base[0]*k*(1+warm*0.35),base[1]*k,base[2]*k*(1-warm*0.3));
      glw.push(L[0],L[1],L[2]);
    }
  };
  const quad=(a,b,c,d,want,shade)=>{tri(a,b,c,want,shade);tri(a,c,d,want,shade)};

  // ---- floor, roof and walls of every open tile ----
  const roofAt=(x,y,px,pz)=>flat[y*W+x]||heightAt(px,pz);
  const wall=(x,y)=>x<0||y<0||x>=W||y>=H?!(dock&&x===dock.tx-dock.fx&&y===dock.tz-dock.fz):g[y*W+x]===1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(g[y*W+x]===1)continue;
    const fh=flat[y*W+x];
    for(let j=0;j<SUB;j++)for(let i=0;i<SUB;i++){
      const x0=x+i/SUB,x1=x+(i+1)/SUB,z0=y+j/SUB,z1=y+(j+1)/SUB;
      const c=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
      const f=c.map(q=>warp(q[0],0,q[1]));quad(f[0],f[1],f[2],f[3],[0,1,0],0.72);
      const t=c.map(q=>{const h=roofAt(x,y,q[0],q[1]);return warp(q[0],h,q[1])});quad(t[0],t[1],t[2],t[3],[0,-1,0],0.9);
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const X=x+dx,Y=y+dz,isWall=wall(X,Y);
      // beside a lower open tile there is a lintel of rock above its roof; a flat tile's neighbor on the lift side is open air
      const below=!isWall&&X>=0&&Y>=0&&X<W&&Y<H&&flat[Y*W+X]&&(!fh||fh>flat[Y*W+X])?flat[Y*W+X]:0;
      if(!isWall&&!below)continue;
      for(let i=0;i<SUB;i++){
        const at=t=>[dx?x+(dx>0?1:0):x+t,dz?y+(dz>0?1:0):y+t];
        const [ax,az]=at(i/SUB),[bx,bz]=at((i+1)/SUB),ha=roofAt(x,y,ax,az),hb=roofAt(x,y,bx,bz);
        for(let k=0;k+1<ROWS.length;k++){
          const va=lerp(below,ha,ROWS[k]),vb=lerp(below,hb,ROWS[k]),wa=lerp(below,ha,ROWS[k+1]),wb=lerp(below,hb,ROWS[k+1]);
          quad(warp(ax,va,az),warp(bx,vb,bz),warp(bx,wb,bz),warp(ax,wa,az),[-dx,0,-dz]);
        }
      }
    }
  }
  // walls that are not really there: a flat face that looks like the rest
  for(const q of F.phantoms){
    const x=q.tx,y=q.ty;
    for(let i=0;i<SUB;i++)for(let k=0;k<3;k++){
      const at=(t,h)=>q.dx?[x+(q.dx>0?1:0),h,y+t]:[x+t,h,y+(q.dz>0?1:0)];
      quad(at(i/SUB,k*LOW/3),at((i+1)/SUB,k*LOW/3),at((i+1)/SUB,(k+1)*LOW/3),at(i/SUB,(k+1)*LOW/3),[q.dx,0,q.dz]);
    }
  }

  const wallCount=pos.length/3;   // floor, roof and walls so far: what a crystal can grow out of

  // ---- stone: shapes from the asset catalog, scaled and set in place ----
  const solidShape=(data,x,y,z,rx,hy,yaw,shade,tx=0,tz=0)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const at=i=>{const px=data[i]*rx,py=data[i+1],pz=data[i+2]*rx;return [x+px*c-pz*s+tx*py,y+py*hy,z+px*s+pz*c+tz*py]};
    for(let i=0;i<data.length;i+=9){
      const a=at(i),b=at(i+3),d=at(i+6);
      // a stalactite is the spike turned over, which mirrors its winding
      if(hy<0)tri(a,d,b,null,shade);else tri(a,b,d,null,shade);
    }
  };
  const spikes=[0,1,2,3].map(n=>caveSpike(n+1,6,5)),columns=[1,2].map(n=>caveColumn(n));
  // columns, floor to roof
  for(const [x,z] of F.pillars){
    const r=dice(x|0,z|0,'column'),h=heightAt(x,z)+0.45;
    solidShape(columns[(r()*2)|0],x,-0.03,z,0.34,h,r()*6.28,1.05);
    for(let n=0,N=2+((r()*3)|0);n<N;n++){const a=r()*6.28;solidShape(spikes[(r()*4)|0],x+Math.cos(a)*0.24,-0.02,z+Math.sin(a)*0.24,0.09,0.2+r()*0.35,r()*6.28,1)}
  }
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    if(!open(x,y)||flat[y*W+x])continue;
    const r=dice(x,y,'spikes');
    // stalactites: the higher the roof the longer they hang, never low enough to touch a head
    const mid=heightAt(x+0.5,y+0.5);
    if(mid>2&&r()<0.34){
      const cx=x+0.2+r()*0.6,cz=y+0.2+r()*0.6,big=r()<0.2;
      for(let n=0,N=1+((r()*(big?6:4))|0);n<N;n++){
        const px=cx+(n?(r()-0.5)*0.9:0),pz=cz+(n?(r()-0.5)*0.9:0);
        if(!open(Math.floor(px),Math.floor(pz)))continue;
        const h=heightAt(px,pz),len=Math.min(h-1.85,(h-1.4)*(n?0.1+r()*0.22:0.18+r()*(big?0.45:0.22)));
        if(len<0.12)continue;
        const at=warp(px,h,pz);
        solidShape(spikes[(r()*4)|0],at[0],at[1]+0.22,at[2],0.05+len*(n?0.09:0.12),-(len+0.22),r()*6.28,1.1);
      }
    }
    // low stumps of stalagmite and fallen stones at the foot of the walls
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(g[(y+dz)*W+x+dx]!==1||!plain(x,y)||r()>0.3)continue;
      const along=(r()-0.5)*0.8,px=x+0.5+dx*0.42+(dz?along:0),pz=y+0.5+dz*0.42+(dx?along:0);
      if(!clearOf(px,pz,0.25))continue;
      for(let n=0,N=1+((r()*3)|0);n<N;n++){const q=(r()-0.5)*0.3;
        solidShape(spikes[(r()*4)|0],px+(dz?q:dx*0.05),-0.02,pz+(dx?q:dz*0.05),0.05+r()*0.09,0.12+r()*(n?0.3:0.7),r()*6.28,1)}
    }
  }
  const rockCount=pos.length/3;

  // ---- crystals: the same geometry's second group, unlit and bright ----
  const clusters=[0,1,2,3,4].map(n=>caveCrystals(n+1));
  const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),Q=new THREE.Quaternion(),Y=new THREE.Quaternion(),v=new THREE.Vector3();
  const rock=rockHits(pos,wallCount);
  for(const C of P.crystals){
    // a cluster high on a wall is rooted in the rock as it was actually roughened, not where the grid says the wall is
    if(C.y>0&&!embed(C,rock))continue;
    Q.setFromUnitVectors(up,dir.set(C.nx,C.ny,C.nz).normalize());Q.multiply(Y.setFromAxisAngle(up,C.yaw));
    const data=clusters[C.seed];
    for(let i=0;i<data.length;i+=3){
      v.set(data[i],data[i+1],data[i+2]);const t=v.y;v.multiplyScalar(C.s).applyQuaternion(Q);
      pos.push(C.x+v.x,C.y+v.y,C.z+v.z);
      const k=0.16+0.95*Math.pow(clamp(t,0,1),1.6)+(noise(v.x*19,v.y*19,v.z*19)-0.5)*0.5;
      col.push(C.col[0]*k,C.col[1]*k,C.col[2]*k);glw.push(0,0,0);
    }
  }
  const geo=new THREE.BufferGeometry(),f32=a=>new THREE.BufferAttribute(new Float32Array(a),3);
  geo.setAttribute('position',f32(pos));geo.setAttribute('color',f32(col));geo.setAttribute('aGlow',f32(glw));
  geo.computeVertexNormals();
  geo.addGroup(0,rockCount,0);geo.addGroup(rockCount,pos.length/3-rockCount,1);
  geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,[rockMaterial(),glow({vertexColors:true,side:THREE.DoubleSide})]);
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.userData.cavern=true;
  addPools(mesh,P);addShafts(mesh,P);addMotes(mesh,F,P,warp);
  setSeed(keep);
  return mesh;
}

// The first rock surface along a short ray: hit(origin, unit direction, length) -> {t, n: the face normal} or null.
function rockHits(pos,count){
  const cells=new Map(),key=(x,z)=>x*4096+z,ray=new THREE.Ray(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),at=new THREE.Vector3();
  for(let i=0;i<count*3;i+=9){
    const x0=Math.floor(Math.min(pos[i],pos[i+3],pos[i+6])),x1=Math.floor(Math.max(pos[i],pos[i+3],pos[i+6]));
    const z0=Math.floor(Math.min(pos[i+2],pos[i+5],pos[i+8])),z1=Math.floor(Math.max(pos[i+2],pos[i+5],pos[i+8]));
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=key(x,z);let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(i)}
  }
  return (o,d,len)=>{
    ray.origin.copy(o);ray.direction.copy(d);
    let best=null;const seen=new Set(),ex=o.x+d.x*len,ez=o.z+d.z*len;
    for(let x=Math.floor(Math.min(o.x,ex));x<=Math.floor(Math.max(o.x,ex));x++)for(let z=Math.floor(Math.min(o.z,ez));z<=Math.floor(Math.max(o.z,ez));z++)for(const i of cells.get(key(x,z))||[]){
      if(seen.has(i))continue;seen.add(i);
      a.fromArray(pos,i);b.fromArray(pos,i+3);c.fromArray(pos,i+6);
      if(!ray.intersectTriangle(a,b,c,false,at))continue;
      const t=at.distanceTo(o);
      if(t<=len&&(!best||t<best.t))best={t,n:new THREE.Triangle(a,b,c).getNormal(new THREE.Vector3())};
    }
    return best;
  };
}
// Move a wall crystal so its whole foot is under the rock surface. False where the rock is too broken to hold it.
function embed(C,hit){
  const out=new THREE.Vector3(...C.out),root=new THREE.Vector3(C.wx,C.y,C.wz),from=root.clone().addScaledVector(out,-0.5),h=hit(from,out,2.2);
  if(!h)return false;
  if(h.n.dot(out)<0)h.n.negate();
  const at=from.addScaledVector(out,h.t),axis=h.n.addScaledVector(out,0.5);axis.y+=C.ny*0.5;axis.normalize();
  const u=new THREE.Vector3(-axis.z,0,axis.x).normalize(),w=new THREE.Vector3().crossVectors(axis,u),q=new THREE.Vector3();
  let low=0;
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4;q.copy(at).addScaledVector(u,Math.cos(a)*C.s*0.24).addScaledVector(w,Math.sin(a)*C.s*0.24).addScaledVector(axis,-0.5);
    const e=hit(q,axis,1);if(!e)return false;
    low=Math.min(low,e.t-0.5);
  }
  if(low<-C.s*0.45)return false;   // an edge: most of it would be buried, or part of its foot would show
  at.addScaledVector(axis,low-C.s*0.08);
  C.x=at.x;C.y=at.y;C.z=at.z;C.nx=axis.x;C.ny=axis.y;C.nz=axis.z;
  return true;
}

// a flat fan of light on the floor for each pool: bright in the middle, fading out at an uneven shore
function addPools(mesh,P){
  if(!P.pools.length)return;
  const pos=[],col=[],N=28,RINGS=[[0,0.42],[0.55,0.3],[0.9,0.34],[1,0]];
  for(const p of P.pools){
    const at=(ring,k)=>{const a=k/N*Math.PI*2,r=ring[0]*p.r*(1+0.16*Math.sin(3*a+p.ph)+0.08*Math.sin(7*a));return [p.x+Math.cos(a)*r,0.012,p.z+Math.sin(a)*r]};
    for(let i=0;i+1<RINGS.length;i++)for(let k=0;k<N;k++){
      const A=RINGS[i],B=RINGS[i+1],q=[[at(A,k),A],[at(B,k+1),B],[at(B,k),B],[at(A,k),A],[at(A,k+1),A],[at(B,k+1),B]];
      for(const [v,ring] of q){pos.push(...v);col.push(p.col[0]*ring[1],p.col[1]*ring[1],p.col[2]*ring[1])}
    }
  }
  const pool=new THREE.Mesh(colored(pos,col),poolMaterial());
  pool.onBeforeRender=()=>{poolTime.value=performance.now()*0.001};
  mesh.add(pool);
}
function colored(pos,col){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(col),3));
  g.computeBoundingSphere();return g;
}
// soft cones of light (added to the picture, so black is nothing), and the bright crack each one falls from
function addShafts(mesh,P){
  if(!P.shafts.length)return;
  const pos=[],col=[],N=16;
  for(const s of P.shafts){
    const top=s.h+0.35;
    for(const [wide,power] of [[1,0.018],[0.62,0.022],[0.3,0.03]]){
      const at=(k,t)=>{const a=k/N*Math.PI*2,r=s.r*wide*lerp(1.25,0.55,t);return [s.x+Math.cos(a)*r,t*top,s.z+Math.sin(a)*r]};
      for(let k=0;k<N;k++)for(const [t0,t1,a0,a1] of [[0,0.25,0,0.8],[0.25,0.75,0.8,1],[0.75,1,1,1.5]]){
        for(const [q,t,a] of [[k,t0,a0],[k+1,t0,a0],[k+1,t1,a1],[k,t0,a0],[k+1,t1,a1],[k,t1,a1]]){
          pos.push(...at(q,t));const c=power*a;col.push(s.col[0]*c,s.col[1]*c,s.col[2]*c)}
      }
    }
    for(let k=0;k<N;k++){
      const rim=q=>{const a=q/N*Math.PI*2,r=s.r*0.55*(1+0.3*Math.sin(5*a+s.x));return [s.x+Math.cos(a)*r,s.h-0.3,s.z+Math.sin(a)*r]};
      pos.push(s.x,s.h-0.28,s.z,...rim(k),...rim(k+1));col.push(0.9,1.15,1.4,0.08,0.12,0.2,0.08,0.12,0.2);
    }
  }
  mesh.add(new THREE.Mesh(colored(pos,col),glow({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})));
}
// glow worms on the high roof, like a few faint stars: they are what tells you how far up it is
function addMotes(mesh,F,P,warp){
  const {W,H}=F,pos=[],col=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    if(!P.open(x,y)||P.flat[y*W+x])continue;
    const r=P.dice(x,y,'motes'),h=P.S.height(x+0.5,y+0.5);
    if(h<2.6)continue;
    const patch=noise(x*0.28,3,y*0.28);if(patch<0.4)continue;
    const c=P.accent[patch>0.62?1:0];
    for(let n=0,N=(r()*(patch-0.36)*34)|0;n<N;n++){
      const px=x+r(),pz=y+r(),at=warp(px,P.S.height(px,pz),pz),k=0.35+r()*r()*1.3;
      pos.push(at[0],at[1]-0.06-r()*r()*0.3,at[2]);col.push(c[0]*k,c[1]*k,c[2]*k);
    }
  }
  if(pos.length)mesh.add(new THREE.Points(colored(pos,col),moteMaterial()));
}

export function disposeCavern(mesh){
  mesh.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[]))m.dispose()});
}
