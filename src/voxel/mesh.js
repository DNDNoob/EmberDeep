// Chunk meshing (docs/voxel.md): each 16^3 chunk becomes up to three vertex-colored meshes: solid, see-through (water, steam) and glowing (fire, embers).
// (and one for barely-there gases). Only faces that can be seen are built; equal faces with even shading are merged (greedy), and each voxel's color speckle comes from the shader, so
// merging never costs the pixel look. buildChunk is pure (arrays in Node too); createChunkRenderer keeps the THREE meshes up to date.
import * as THREE from 'three';
import {MATERIALS,AIR} from './materials.js';
import {CHUNK,createGrid} from './grid.js';
import {HASH31} from '../lib/glsl.js';
import * as mats from '../lib/materials.js';

const SOLID=0,CLEAR=1,GLOW=2,FAINT=3,BUCKETS=4;
const EDGE=0xffff;   // outside the world
const bucketOf=[],hides=[],RGB=[];
// materials can be added while the game runs (chem/combine.js): catch the tables up
function sync(){
  for(let i=bucketOf.length;i<MATERIALS.length;i++){
    const m=MATERIALS[i];
    bucketOf.push(m.faint?FAINT:m.glow?GLOW:m.clear?CLEAR:SOLID);
    hides.push(i!==AIR&&!m.clear);   // a neighbor that fully covers the face against it
    // speckled rock takes its color from the shader, so its faces carry only the shading
    RGB.push(m.grain===1?[new THREE.Color(0xffffff),new THREE.Color(0xffffff)]:[new THREE.Color(m.color),new THREE.Color(m.top)]);
  }
}
const SHADE=[0.95,0.9,1.0,0.62,0.88,0.84];   // +x -x +y -y +z -z
const AO=[0.52,0.68,0.84,1];
const mask=new Int32Array(CHUNK*CHUNK);
const pad=CHUNK+2,cells=new Uint16Array(pad*pad*pad);
const STRIDE=[1,pad*pad,pad];   // x, y, z inside `cells`

// copy the chunk and one voxel around it; outside the world counts as covered, except above it
function load(G,x0,y0,z0){
  const {sx,sy,sz,ids}=G;
  for(let y=-1,k=0;y<=CHUNK;y++)for(let z=-1;z<=CHUNK;z++){
    const wy=y0+y,wz=z0+z;
    for(let x=-1;x<=CHUNK;x++,k++){
      const wx=x0+x;
      cells[k]=wy>=sy?AIR:(wx<0||wz<0||wy<0||wx>=sx||wz>=sz)?EDGE:ids[wx+sx*(wz+sz*wy)];
    }
  }
}

function emit(out,d,dir,s,u0,v0,w,h,id,ao,base,vs){
  const u=(d+1)%3,v=(d+2)%3,side=d*2+(dir>0?0:1),c=RGB[id][side===2?1:0],sh=SHADE[side],glow=bucketOf[id]===GLOW;
  const start=out.pos.length/3;
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  for(let k=0;k<4;k++){
    const [cu,cv]=corners[k],p=[0,0,0],n=[0,0,0];
    p[d]=(base[d]+s+(dir>0?1:0))*vs;p[u]=(base[u]+u0+cu*w)*vs;p[v]=(base[v]+v0+cv*h)*vs;n[d]=dir;
    const f=glow?1:sh*AO[ao[k]];
    out.pos.push(p[0],p[1],p[2]);out.nor.push(n[0],n[1],n[2]);out.col.push(c.r*f,c.g*f,c.b*f);out.jit.push(MATERIALS[id].jitter);out.fx.push(MATERIALS[id].grain,MATERIALS[id].emit);
  }
  // winding follows the face direction; the diagonal follows the darker corners so shading does not streak
  const flip=ao[0]+ao[2]<ao[1]+ao[3];
  const tri=flip?[0,1,3,1,2,3]:[0,1,2,0,2,3];
  for(let t=0;t<6;t+=3){
    const a=start+tri[t],b=start+tri[t+1],c2=start+tri[t+2];
    if(dir>0)out.idx.push(a,b,c2);else out.idx.push(a,c2,b);
  }
}

const EVEN=[3,3,3,3];
export function buildChunk(G,ci){
  const {cx,cz,vs,count,opaque}=G;
  const chx=ci%cx,chz=(ci/cx|0)%cz,chy=ci/(cx*cz)|0;
  const out=[null,null,null,null];
  if(!count[ci])return out;
  sync();
  const full=CHUNK*CHUNK*CHUNK;
  // buried: full of covering voxels with full neighbors all round, so nothing of it can be seen
  if(opaque[ci]===full&&chy<G.cy-1&&opaque[ci+cx*cz]===full&&(chy===0||opaque[ci-cx*cz]===full)&&
    (chx===0||opaque[ci-1]===full)&&(chx===cx-1||opaque[ci+1]===full)&&(chz===0||opaque[ci-cx]===full)&&(chz===cz-1||opaque[ci+cx]===full))return out;
  const base=[chx*CHUNK,chy*CHUNK,chz*CHUNK];
  load(G,base[0],base[1],base[2]);
  const origin=1+pad+pad*pad;
  for(let d=0;d<3;d++){
    const u=(d+1)%3,v=(d+2)%3,du=STRIDE[u],dv=STRIDE[v];
    for(const dir of [1,-1])for(let s=0;s<CHUNK;s++){
      let any=false;
      for(let j=0,m=0;j<CHUNK;j++)for(let i=0;i<CHUNK;i++,m++){
        const at=origin+s*STRIDE[d]+i*du+j*dv,id=cells[at];
        mask[m]=0;
        if(id===AIR||id===EDGE)continue;
        const front=at+dir*STRIDE[d],f=cells[front];
        const bucket=bucketOf[id];
        if(f===EDGE)continue;
        if(bucket===SOLID||MATERIALS[id].phase==='solid'){if(hides[f])continue}
        else if(f!==AIR)continue;
        let code=0;
        if(bucket===SOLID){
          // corner shading from the three voxels in front of each corner
          for(let k=0;k<4;k++){
            const eu=k===1||k===2?du:-du,ev=k>=2?dv:-dv;
            const a=hides[cells[front+eu]]?1:0,b=hides[cells[front+ev]]?1:0,c=hides[cells[front+eu+ev]]?1:0;
            code|=(a&&b?0:3-a-b-c)<<(k*2);
          }
        }else code=255;
        // faces merge only when the four corners match; anything else stays a single quad
        const even=code===((code&3)*85);
        mask[m]=even?(id|code<<16|1<<24):(id|code<<16|1<<24|1<<25);
        any=true;
      }
      if(!any)continue;
      for(let j=0;j<CHUNK;j++)for(let i=0;i<CHUNK;){
        const key=mask[i+j*CHUNK];
        if(!key){i++;continue}
        let w=1,h=1;
        if(!(key&1<<25)){
          while(i+w<CHUNK&&mask[i+w+j*CHUNK]===key)w++;
          grow:for(;j+h<CHUNK;h++)for(let q=0;q<w;q++)if(mask[i+q+(j+h)*CHUNK]!==key)break grow;
        }
        for(let b=0;b<h;b++)for(let a=0;a<w;a++)mask[i+a+(j+b)*CHUNK]=0;
        const id=key&0xffff,code=(key>>16)&255,b=bucketOf[id];
        const ao=b===SOLID?[code&3,code>>2&3,code>>4&3,code>>6&3]:EVEN;
        const o=out[b]||(out[b]={pos:[],nor:[],col:[],jit:[],fx:[],idx:[]});
        emit(o,d,dir,s,i,j,w,h,id,ao,base,vs);
        i+=w;
      }
    }
  }
  return out;
}

// The faces of a loose group of voxels [{x,y,z,id}], meshed exactly as in the world: positions stay where the voxels were in grid `G` (meters from
// its origin), so shading and speckle are unchanged however the piece is then moved. Returns one face list per bucket, or null.
export function buildPiece(G,voxels){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const v of voxels)[v.x,v.y,v.z].forEach((q,a)=>{lo[a]=Math.min(lo[a],q);hi[a]=Math.max(hi[a],q)});
  const base=lo.map(q=>q-1),size=hi.map((q,a)=>q-base[a]+2);
  const P=createGrid({sx:size[0],sy:size[1],sz:size[2],vs:G.vs});
  for(const v of voxels)P.ids[P.idx(v.x-base[0],v.y-base[1],v.z-base[2])]=v.id;
  P.recount();
  const out=[null,null,null,null];
  for(const ci of P.dirty){
    buildChunk(P,ci).forEach((d,b)=>{
      if(!d)return;
      const o=out[b]||(out[b]={pos:[],nor:[],col:[],jit:[],fx:[],idx:[]}),start=o.pos.length/3;
      for(let i=0;i<d.pos.length;i++)o.pos.push(d.pos[i]+base[i%3]*G.vs);
      for(const k of ['nor','col','jit','fx'])for(const q of d[k])o[k].push(q);
      for(const q of d.idx)o.idx.push(q+start);
    });
  }
  return out;
}

// Add the per-voxel speckle to a vertex-colored material: the cell is found from the position just inside the face. Granite (grain 1) is
// mottled with crystals a few centimeters across, so its quartz, feldspar and mica show whatever the voxel size.
const hex=c=>'vec3('+new THREE.Color(c).toArray().map(v=>v.toFixed(4)).join(',')+')';
function speckle(material,vs){
  material.onBeforeCompile=sh=>{
    sh.uniforms.uVox={value:vs};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float jit;attribute vec2 fx;varying float vJit;varying vec2 vFx;varying vec3 vCell;varying vec3 vSpot;uniform float uVox;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvJit=jit;vFx=fx;vCell=(position-normal*uVox*0.5)/uVox;vSpot=position-normal*0.003;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vJit;varying vec2 vFx;varying vec3 vCell;varying vec3 vSpot;\n${HASH31}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
if(vFx.x>1.5){
  // brick courses with pale mortar, staggered
  bool flatTop=abs(normalize(cross(dFdx(vSpot),dFdy(vSpot))).y)>0.5;   // seen from above, the courses run east-west
  float course=flatTop?vSpot.z/0.125:vSpot.y/0.125,row=floor(course),run=(flatTop?vSpot.x:vSpot.x+vSpot.z)/0.25+row*0.5;
  if(fract(course)<0.13||fract(run)<0.07)diffuseColor.rgb=diffuseColor.rgb*0.5+${hex(0x8a8078)}*0.4;
  else diffuseColor.rgb*=0.86+0.28*hash31(vec3(floor(run),row,3.0));
}else if(vFx.x>0.5){
  float g=hash31(mod(floor(vSpot/0.045),97.0)+11.0);
  vec3 stone=g<0.3?${hex(0xc2bcb4)}:g<0.9?${hex(0xac9086)}:${hex(0x746a66)};
  // far off, the crystals are smaller than a pixel: blend to their average instead of sparkling
  vec3 w=fwidth(vSpot/0.045);
  diffuseColor.rgb*=mix(stone,${hex(0xaf978f)},clamp(max(w.x,max(w.y,w.z))*1.3-0.35,0.0,1.0));
}
diffuseColor.rgb*=1.0+(hash31(mod(floor(vCell+0.001),97.0))-0.5)*2.0*vJit;`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFx.y;');
  };
  material.customProgramCacheKey=()=>'voxelSpeckle3';
  return material;
}

export function createChunkRenderer(G,parent){
  const group=new THREE.Group();group.position.set(G.ox,G.oy,G.oz);parent.add(group);
  const materials=[
    speckle(mats.painted({unique:true,roughness:0.95}),G.vs),
    speckle(mats.painted({unique:true,roughness:0.25,transparent:true,opacity:0.66,depthWrite:false,emissive:0x0a2038}),G.vs),
    speckle(mats.glow({unique:true,vertexColors:true,toneMapped:false}),G.vs),
    speckle(mats.painted({unique:true,roughness:1,transparent:true,opacity:0.17,depthWrite:false,emissive:0x202830}),G.vs),
  ];
  const meshes=new Map();   // chunk*BUCKETS+bucket -> Mesh
  const R={group,materials,built:0,quads:0};
  const geometry=d=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(d.pos,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(d.nor,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(d.col,3));
    g.setAttribute('jit',new THREE.Float32BufferAttribute(d.jit,1));
    g.setAttribute('fx',new THREE.Float32BufferAttribute(d.fx,2));
    g.setIndex(d.idx);g.computeBoundingSphere();
    return g;
  };
  // a falling piece as one object, drawn with the world's own materials. drop() frees it.
  R.piece=voxels=>{
    const node=new THREE.Group();
    buildPiece(G,voxels).forEach((d,b)=>{if(d)node.add(new THREE.Mesh(geometry(d),materials[b]))});
    node.userData.drop=()=>{for(const m of node.children)m.geometry.dispose();node.removeFromParent()};
    return node;
  };
  const rebuild=ci=>{
    const data=buildChunk(G,ci);
    for(let b=0;b<BUCKETS;b++){
      const key=ci*BUCKETS+b,d=data[b];let mesh=meshes.get(key);
      if(!d){if(mesh){group.remove(mesh);mesh.geometry.dispose();meshes.delete(key)}continue}
      const g=geometry(d);
      if(mesh){mesh.geometry.dispose();mesh.geometry=g}
      else{mesh=new THREE.Mesh(g,materials[b]);mesh.matrixAutoUpdate=false;group.add(mesh);meshes.set(key,mesh)}
    }
    R.built++;
  };
  // remesh dirty chunks: at least one, then as many as fit in `ms`. Nearest to `eye` (world) first.
  R.update=(ms=5,eye=null)=>{
    if(!G.dirty.size)return 0;
    let list=[...G.dirty];
    if(eye&&list.length>1){
      const k=CHUNK*G.vs,dist=ci=>{const x=ci%G.cx,z=(ci/G.cx|0)%G.cz,y=ci/(G.cx*G.cz)|0;return(G.ox+(x+0.5)*k-eye.x)**2+(G.oy+(y+0.5)*k-eye.y)**2+(G.oz+(z+0.5)*k-eye.z)**2};
      list.sort((a,b)=>dist(a)-dist(b));
    }
    const t0=performance.now();let n=0;
    for(const ci of list){G.dirty.delete(ci);rebuild(ci);n++;if(performance.now()-t0>=ms)break}
    return n;
  };
  R.all=()=>{for(const ci of [...G.dirty]){G.dirty.delete(ci);rebuild(ci)}};
  R.dispose=()=>{for(const m of meshes.values())m.geometry.dispose();meshes.clear();for(const m of materials)m.dispose();group.removeFromParent()};
  return R;
}
