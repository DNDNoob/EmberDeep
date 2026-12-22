// Prop catalog: the baked nature props (trees, rocks, shrubs, grass, flowers) as the Still Wood room places them, plus their cheap stand-ins.
// Every scene that wants a tree or rock imports it from here: stillwoodProp(id,seed) returns getProp(...) {near,far} geometry (async, cached);
// stillwoodPlaceholder(kind) is the instant stand-in geometry until a bake lands. The engine itself (kinds, bake, natureMaterial) is src/nature.js.
// Baked code: changing this file changes what stillwoodProp bakes, so build.mjs hashes it into KIT_HASH (the IndexedDB bake-cache key).
import * as THREE from 'three';
import {mulberry32 as rng32,hashStr as hashKey} from '../lib/rng.js';
import {glass} from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {getProp} from '../nature.js';
export {getProp,natureMaterial,NATURE_KINDS,bakeProp} from '../nature.js';

// ---- props: which baked kinds and how many seed variants, and how many instances each can hold ----
// cap = [near, far]; far = farthest distance (m) an instance is drawn; near = distance (m) inside which the near LOD is used
export const PROPS=[
  {kind:'fir',n:3,cap:[90,260],far:60,near:12.5,opts:{needleSprays:true,palette:{leaf:'#426a49',leaf2:'#83a466',leafD:'#294535'}}},
  {kind:'shrub',n:2,cap:[110,130],far:34,near:14,opts:{leafClusters:true,palette:{stem:'#574738',leaf:'#4e7741',leaf2:'#95b965',leafD:'#2a4a2e'}}},
  {kind:'mossrock',n:2,cap:[60,70],far:44,near:15,opts:{palette:{moss:'#4f6e38',moss2:'#78914a',mossD:'#334d2a'}}},
  {kind:'oak',n:2,cap:[50,150],far:60,near:13,opts:{lobedLeaves:true,palette:{leaf:'#5b8040',leaf2:'#93b055',leafD:'#3d5e30'}}},
  {kind:'grass',n:3,cap:[110,200],far:24,near:9,opts:{palette:{base:'#3a5c2c',leaf:'#74a03c',tip:'#c6d062'}}},
  {kind:'tulip',n:1,cap:[110,60],far:24,near:10},
  {kind:'daisy',n:1,cap:[110,60],far:24,near:10},
  {kind:'reed',bake:'grass',n:2,cap:[40,40],far:44,near:14,opts:{tall:true}},
  {kind:'slab',n:2,cap:[24,12],far:36,near:18,opts:{size:0.9}},
  {kind:'boulder',n:1,cap:[40,60],far:44,near:15},
  {kind:'bigrock',bake:'boulder',n:2,cap:[14,30],far:66,near:22,opts:{size:4.5,budget:{near:5000,far:900}}},
  {kind:'bigmoss',bake:'mossrock',n:1,cap:[10,20],far:66,near:22,opts:{size:4.5,budget:{near:5000,far:900},palette:{moss:'#4f6e38',moss2:'#78914a',mossD:'#334d2a'}}},
  {kind:'snag',n:1,cap:[40,80],far:60,near:14},
];
// which prop each BAKE_ORDER id is for a room seed: the room and stillwoodWarm both read this, so their getProp keys always match
export const bakeFam=seed=>(seed%3)*10;
export function bakeSpec(seed){
  const fam=bakeFam(seed),spec={};
  for(const p of PROPS)for(let i=0;i<p.n;i++)spec[p.kind+i]={bake:p.bake||p.kind,pseed:fam+i+1,opts:Object.assign({sliceMs:5},p.opts)};
  return spec;
}
// The maze shares these exact bakes with the room, including their palette and cache keys.
export function stillwoodProp(id,seed=0){
  const {bake,pseed,opts}=bakeSpec(seed)[id];
  return getProp(bake,pseed,opts);
}
// The Dark Forest's fir, oak and snag: the same baked kinds, restyled through the nature kit's palette opts from the floor look's `fo`
// colors (so each per-floor look tints its trees) and baked with the lean budgets a 160-tree maze can afford (near LOD only for the closest few).
// Per-look palettes are quantized to 8-bit hex, so every look has one stable bake-cache key.
const hex=c=>'#'+c.map(v=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0')).join('');
const mulc=(c,k)=>c.map(v=>v*k),mixc=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export const FOREST_PROPS={
  fir:{seed:1,opts:{needleSprays:true},budget:{near:2800,far:200},palette:fo=>({bark:hex(mulc(fo.bark,1.7)),leaf:hex(mulc(mixc(fo.lit,fo.dark,.15),1.5)),leaf2:hex(mulc(fo.lit,2.1)),leafD:hex(mulc(fo.dark,2.6))})},
  oak:{seed:1,opts:{lobedLeaves:true},budget:{near:3000,far:300},palette:fo=>({bark:hex(mulc(fo.bark,1.25)),leaf:hex(mulc(fo.leaf,1.4)),leaf2:hex(mulc(fo.leaf,2)),leafD:hex(mulc(fo.dark,2.4))})},
  snag:{seed:1,budget:{near:2800,far:200},palette:fo=>({bark:hex(mulc(fo.bark,1.8)),bark2:hex(mulc(fo.bark,2.6)),dark:hex(mulc(fo.bark,.7)),wood:hex(mulc(fo.bark,3))})},
};
export function forestPropOpts(kind,fo){
  const f=FOREST_PROPS[kind];
  return {sliceMs:5,...f.opts,budget:f.budget,palette:f.palette(fo)};
}
export function forestProp(kind,fo){return getProp(kind,FOREST_PROPS[kind].seed,forestPropOpts(kind,fo))}
// The Glass Forest's trees and crystals: faceted, flat-shaded triangle soup with a color per vertex and `aG`, the inner-glow weight
// (glass({crystal:true}) reads both). Feet at y=0, units in meters. The forest instances these; glassTreeModel is the catalog's single tree.
function facets(){
  const p=[],c=[],gw=[];
  const tri=(a,b,d,col,g)=>{for(const [v,k] of [[a,0],[b,1],[d,2]]){p.push(v[0],v[1],v[2]);c.push(col[0],col[1],col[2]);gw.push(g?g[k]:0)}};
  // a tapering faceted rod from a to b: n sides, radius ra at the foot and rb at the top (0 makes a point)
  const rod=(a,b,ra,rb,n,col,{twist=0,ga=0,gb=0,rand}={})=>{
    const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const u=new THREE.Vector3(Math.abs(d.y)<.9?0:1,Math.abs(d.y)<.9?1:0,0).cross(d).normalize(),v=d.clone().cross(u);
    const at=(o,r,j,t)=>{const q=j/n*Math.PI*2+t;return [o[0]+(u.x*Math.cos(q)+v.x*Math.sin(q))*r,o[1]+(u.y*Math.cos(q)+v.y*Math.sin(q))*r,o[2]+(u.z*Math.cos(q)+v.z*Math.sin(q))*r]};
    for(let j=0;j<n;j++){
      const shade=rand?.78+rand()*.44:1,cc=col.map(x=>x*shade),A=at(a,ra,j,0),B=at(a,ra,j+1,0),C=at(b,rb,j+1,twist),D=at(b,rb,j,twist);
      if(rb>0){tri(A,B,C,cc,[ga,ga,gb]);tri(A,C,D,cc,[ga,gb,gb])}else tri(A,B,b,cc,[ga,ga,gb]);
    }
  };
  // a cut gem: a long two-pointed crystal around `o`, pointing along `dir`
  const gem=(o,dir,len,wid,col,g=0,rand)=>{
    const l=Math.hypot(...dir)||1,d=dir.map(x=>x/l),mid=[o[0]+d[0]*len*.38,o[1]+d[1]*len*.38,o[2]+d[2]*len*.38];
    rod(mid,o,wid,0,4,col,{ga:g,gb:g,rand});rod(mid,[o[0]+d[0]*len,o[1]+d[1]*len,o[2]+d[2]*len],wid,0,4,col,{ga:g,gb:g*.5,rand});
  };
  const build=()=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    geo.setAttribute('aG',new THREE.Float32BufferAttribute(gw,1));geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
  };
  return {rod,gem,build};
}
export const GLASS_TREE_KINDS=['birch','spire','willow','sapling'];
// hues are applied to the material or per instance, so one geometry serves every color
export const GLASS_HUES={aqua:[.30,.86,.90],lilac:[.66,.48,1.0],ice:[.62,.80,1.0],rose:[1.0,.54,.78],mint:[.38,.94,.70]};
// lod 1 is the far shape: the same crooked trunk and branches with a fraction of the facets
export function glassTreeGeometry({kind='birch',seed=1,lod=0}={}){
  const R=rng32(hashKey('glass'+kind+seed)),F=facets(),col=[.82,.82,.82],pale=[1,1,1];
  const H={birch:1.62,spire:2.1,willow:1.6,sapling:1.14}[kind];
  const r0={birch:.075,spire:.098,willow:.082,sapling:.038}[kind];
  // a slightly crooked trunk of three lengths, the last one a point
  const spine=[[0,0,0]];
  for(let i=1;i<=3;i++)spine.push([(R()-.5)*.11*i*.6,H*i/3*(i===3?1:.96+R()*.08),(R()-.5)*.11*i*.6]);
  const radius=[r0,r0*.68,r0*.42,0];
  for(let i=0;i<3;i++)F.rod(spine[i],spine[i+1],radius[i],radius[i+1],lod||kind==='sapling'?4:6,pale,{twist:.5,ga:i?0:.34,gb:0,rand:R});
  const along=t=>{const k=Math.min(2,Math.floor(t*3)),u=t*3-k;return spine[k].map((v,j)=>v+(spine[k+1][j]-v)*u)};
  const nb={birch:8,spire:10,willow:7,sapling:4}[kind];
  for(let i=0;i<nb;i++){
    const t=(kind==='sapling'?.3:.3)+(i+R()*.6)/nb*.66,a=i*2.4+R(),o=along(t);
    const len=(kind==='sapling'?.13:.22)+R()*.15*(1.2-t),rise=kind==='spire'?.85:kind==='willow'?.45:.55;
    const e=[o[0]+Math.cos(a)*len,o[1]+len*(rise+R()*.45),o[2]+Math.sin(a)*len];
    const gemLen=.11+R()*.09,glowing=R()<.08?.6:0;
    if(lod&&i%2){continue}
    F.rod(o,e,radius[Math.min(2,Math.floor(t*3))]*.55,kind==='spire'?0:.006,3,pale,{rand:R});
    if(kind==='spire'){F.gem(along(Math.min(.97,t+.04)),[Math.cos(a+1.7),1.1,Math.sin(a+1.7)],.2+gemLen,.034,col,0,R);continue}
    if(kind==='willow'){   // a hanging string of drops
      const tip=[e[0]+Math.cos(a)*.07,e[1]+.03,e[2]+Math.sin(a)*.07];
      F.rod(e,tip,.006,.004,3,pale);
      for(let k=0;k<(lod?1:3);k++)F.gem([tip[0],tip[1]-k*.13,tip[2]],[0,-1,0],lod?.3:.11,lod?.03:.022,col,k===2?.55:0,R);
      continue;
    }
    for(let k=0;k<(lod?1:kind==='sapling'?2:3);k++){const b=a+(k-1)*1.5;
      F.gem(e,[Math.cos(b),((k*.37+i*.21)%1-.25)*1.5,Math.sin(b)],gemLen*(lod?1.3:1),(lod?.052:.032),k===1?pale:col,glowing,R)}
  }
  F.gem(along(.93),[0,1,0],.2,.036,col,.25,R);
  return F.build();
}
// a low bed of crystal shards, spread along x (the face of a wall) and shallow in z
export function glassShardGeometry({seed=1,count=7,spread=.46,tall=.36,glow=0}={}){
  const R=rng32(hashKey('shard'+seed)),F=facets();
  for(let i=0;i<count;i++){
    const x=((i+.5)/count-.5)*2*spread+(R()-.5)*.06,z=(R()-.5)*.11,h=tall*(.35+R()*.75)*(i%3===1?1.35:.85),w=.025+R()*.03;
    const top=[x+(R()-.5)*h*.55,h*.76,z+(R()-.5)*h*.35],c=i%3?[.82,.82,.82]:[1,1,1];
    F.rod([x,0,z],top,w*.8,w,4,c,{ga:glow+.12,gb:glow,rand:R});
    F.rod(top,[top[0]+(top[0]-x)*.3,h,top[2]+(top[2]-z)*.3],w,0,4,c,{ga:glow,gb:glow,rand:R});
  }
  return F.build();
}
// the catalog's one glass tree with its bed of crystals; pose(t,{glint}) lets the inner glow breathe
export function glassTreeModel({kind='birch',seed=1,hue='aqua'}={}){
  const root=new THREE.Group(),time={value:0};
  const mat=glass({crystal:true,color:new THREE.Color(...GLASS_HUES[hue]),opacity:.2,time,unique:true});
  root.add(new THREE.Mesh(glassTreeGeometry({kind,seed}),mat),new THREE.Mesh(glassShardGeometry({seed,spread:.3}),mat));
  root.userData.pose=(t,glint=1)=>{time.value=t*glint};
  return adaptPose(root,['glint']);
}
function mergeParts(parts){
  let n=0;
  for(const [g] of parts)n+=g.attributes.position.count;
  const pos=new Float32Array(n*3),col=new Float32Array(n*3);
  let o=0;
  for(const [g,r,gc,b] of parts){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      pos[(o+i)*3]=p.getX(i);pos[(o+i)*3+1]=p.getY(i);pos[(o+i)*3+2]=p.getZ(i);
      col[(o+i)*3]=r;col[(o+i)*3+1]=gc;col[(o+i)*3+2]=b;
    }
    o+=p.count;g.dispose();
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.BufferAttribute(pos,3));
  out.setAttribute('color',new THREE.BufferAttribute(col,3));
  out.computeVertexNormals();
  return out;
}
// until a prop's bake lands (or is read from the cache) its slot shows one of these cheap stand-ins
export function stillwoodPlaceholder(kind){
  const T=THREE,m=(g,x,y,z,c,sx=1,sy=1,sz=1)=>{g.scale(sx,sy,sz);g.translate(x,y,z);return [g,...c]};
  const parts={
    fir:[m(new T.CylinderGeometry(0.1,0.2,1.2,5),0,0.6,0,[0.05,0.03,0.015]),m(new T.ConeGeometry(1.5,3.2,7),0,2.4,0,[0.012,0.05,0.025]),m(new T.ConeGeometry(0.9,2.4,7),0,4.2,0,[0.016,0.07,0.03])],
    oak:[m(new T.CylinderGeometry(0.2,0.34,3,6),0,1.5,0,[0.06,0.04,0.02]),m(new T.IcosahedronGeometry(2,0),0,4.4,0,[0.03,0.09,0.03],1.2,0.9,1.2)],
    snag:[m(new T.CylinderGeometry(0.1,0.35,4.6,5),0,2.3,0,[0.1,0.085,0.07])],
    shrub:[m(new T.IcosahedronGeometry(0.5,0),0,0.28,0,[0.03,0.09,0.03],1,0.6,1)],
    tulip:[m(new T.ConeGeometry(0.22,0.5,5),0,0.25,0,[0.2,0.06,0.05])],
    daisy:[m(new T.ConeGeometry(0.22,0.45,5),0,0.22,0,[0.25,0.24,0.16])],
    mossrock:[m(new T.DodecahedronGeometry(0.5,0),0,0.2,0,[0.07,0.1,0.06],1.2,0.7,1)],
    bigrock:[m(new T.DodecahedronGeometry(1.8,0),0,1.1,0,[0.1,0.1,0.09],1.1,0.7,1)],
    bigmoss:[m(new T.DodecahedronGeometry(1.8,0),0,1.0,0,[0.07,0.1,0.06],1.2,0.65,1)],
    boulder:[m(new T.DodecahedronGeometry(0.4,0),0,0.14,0,[0.1,0.1,0.09],1.2,0.6,1)],
    grass:[m(new T.ConeGeometry(0.14,0.32,5),0,0.16,0,[0.05,0.12,0.03])],
    reed:[m(new T.ConeGeometry(0.12,1.2,5),0,0.6,0,[0.06,0.12,0.04])],
    slab:[m(new T.CylinderGeometry(0.45,0.5,0.4,6),0,0.2,0,[0.12,0.12,0.1])],
  }[kind];
  const g=mergeParts(parts);
  const n=g.attributes.position.count;
  g.setAttribute('aSw',new THREE.BufferAttribute(new Float32Array(n),1));
  g.setAttribute('aLf',new THREE.BufferAttribute(new Float32Array(n),1));
  return g;
}

// ---- cavern stone and crystal: unit-sized shapes that the cavern mesh (src/cavern-mesh.js) stretches, turns and merges ----
// Each returns a flat array of triangle corner positions (x,y,z), base on y=0 and height 1. `seed` picks the lumps.
function ringSolid(seed,sides,rings,radius,lump){
  const rnd=(i,k)=>{const v=Math.sin(seed*91.7+i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)};
  const pt=(i,k)=>{const t=i/rings,q=k%sides,a=q/sides*Math.PI*2+rnd(i,97)*lump,r=radius(t)*(1+(rnd(i,q)-0.5)*lump);
    return [Math.cos(a)*r,t,Math.sin(a)*r]};
  const out=[];
  for(let i=0;i<rings;i++)for(let k=0;k<sides;k++){
    const a=pt(i,k),b=pt(i,k+1),c=pt(i+1,k+1),d=pt(i+1,k);
    out.push(...a,...c,...b,...a,...d,...c);
  }
  return new Float32Array(out);
}
// a tapering spike with drip rings: a stalagmite as it is, a stalactite when the height is negative
export const caveSpike=(seed=0,sides=7,rings=6)=>ringSolid(seed,sides,rings,t=>Math.pow(1-t,1.25)*(1+0.22*Math.sin(t*19+seed))+0.012,0.34);
// a column where a stalactite met a stalagmite: flared at both ends, narrow at the waist (radius 1 at the foot)
export const caveColumn=(seed=0,sides=9,rings=14)=>ringSolid(seed,sides,rings,t=>0.58+0.42*Math.pow(Math.abs(t*2-1),3)+0.07*Math.sin(t*31+seed),0.3);
// a cluster of pointed crystals about 1 high and 1 wide
export function caveCrystals(seed=0){
  const rnd=k=>{const v=Math.sin(seed*57.3+k*12.9898)*43758.5453;return v-Math.floor(v)};
  const out=[];
  for(let n=0;n<6;n++){
    const a=n*2.4+rnd(n),lean=n?0.25+rnd(n+10)*0.6:0.05,h=n?0.35+rnd(n+20)*0.45:1,w=n?0.07+rnd(n+30)*0.05:0.13;
    const dx=Math.cos(a)*Math.sin(lean),dy=Math.cos(lean),dz=Math.sin(a)*Math.sin(lean),ox=n?Math.cos(a)*0.14:0,oz=n?Math.sin(a)*0.14:0;
    // two vectors across the crystal's axis
    let ux=dy,uy=-dx,uz=0;const ul=Math.hypot(ux,uy);ux/=ul;uy/=ul;
    const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;
    const at=(t,k)=>{const b=k/5*Math.PI*2,c=Math.cos(b)*w,s=Math.sin(b)*w;return [ox+dx*h*t+ux*c+vx*s,dy*h*t+uy*c+vy*s,oz+dz*h*t+uz*c+vz*s]};
    const tip=[ox+dx*h,dy*h,oz+dz*h];
    for(let k=0;k<5;k++){const p=at(0,k),q=at(0,k+1),r=at(0.74,k+1),s=at(0.74,k);out.push(...p,...r,...q,...p,...s,...r,...s,...tip,...r)}
  }
  return new Float32Array(out);
}
// the same shapes as ready models for the catalog
export function caveModel(data,material){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(data,3));g.computeVertexNormals();
  return new THREE.Mesh(g,material);
}
