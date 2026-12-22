// Props made of little cubes, for voxel scenes: a workbench with a recipe board, a knobbly wooden club, and the heap of supply held in a hand.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {batch} from '../lib/batch.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {pixelText,pixelWidth} from '../voxel/pixeltext.js';

// paint a box as a stack of cubes of edge `c`, each a slightly different shade
function cubes(b,rng,hex,x,y,z,w,h,d,c){
  const nx=Math.max(1,Math.round(w/c)),ny=Math.max(1,Math.round(h/c)),nz=Math.max(1,Math.round(d/c)),col=new THREE.Color();
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
    if(i>0&&i<nx-1&&j>0&&j<ny-1&&k>0&&k<nz-1)continue;
    col.setHex(hex).multiplyScalar(0.86+rng()*0.28);
    b.box(col.getHex(),x-w/2+(i+0.5)*w/nx,y-h/2+(j+0.5)*h/ny,z-d/2+(k+0.5)*d/nz,w/nx,h/ny,d/nz);
  }
}

// A workbench, 1.5 m wide, feet on y=0, facing +z. userData.show({title,rows:[{name,cost,can}],selected,lines}) paints the board behind it.
export function voxelWorkbenchModel(){
  const g=new THREE.Group(),rng=mulberry32(31),b=batch(mats.painted({}));
  for(const x of [-0.64,0.64])for(const z of [-0.24,0.24])cubes(b,rng,0x6a4424,x,0.39,z,0.14,0.78,0.14,0.07);
  cubes(b,rng,0xa8743e,0,0.84,0,1.5,0.14,0.7,0.07);
  cubes(b,rng,0x6a4424,0,0.3,-0.24,1.2,0.07,0.07,0.07);
  for(const x of [-0.7,0.7])cubes(b,rng,0x5a3a1e,x,1.35,-0.34,0.07,1.0,0.07,0.07);
  // a mallet and a few offcuts on the top
  cubes(b,rng,0x8f8b86,-0.45,0.98,0.05,0.21,0.14,0.14,0.07);cubes(b,rng,0x6a4424,-0.27,0.945,0.05,0.21,0.07,0.07,0.07);
  cubes(b,rng,0x7a5230,0.42,0.945,0.1,0.35,0.07,0.14,0.07);
  g.add(b.mesh());
  const W=128,H=80,canvas=typeof document==='undefined'?null:document.createElement('canvas');
  let map=null;
  if(canvas){
    canvas.width=W;canvas.height=H;map=new THREE.CanvasTexture(canvas);
    map.magFilter=map.minFilter=THREE.NearestFilter;map.generateMipmaps=false;map.colorSpace=THREE.SRGBColorSpace;
  }
  const board=new THREE.Mesh(new THREE.PlaneGeometry(1.36,0.85),mats.glow({unique:true,map,color:canvas?0xdddddd:0x3a2616}));
  board.position.set(0,1.45,-0.3);g.add(board);
  let shown='';
  g.userData.show=(state={})=>{
    const key=JSON.stringify(state);
    if(!canvas||key===shown)return;shown=key;
    const c=canvas.getContext('2d'),{title='WORKBENCH',rows=[],selected=-1,lines=[]}=state;
    c.fillStyle='#2e1e10';c.fillRect(0,0,W,H);
    for(let y=0;y<H;y+=8){c.fillStyle=y%16?'#35230f':'#291a0d';c.fillRect(0,y,W,7)}
    pixelText(c,title,(W-pixelWidth(title,2))>>1,3,{scale:2,color:'#ffdc8a'});
    rows.forEach((r,i)=>{
      const y=18+i*15;
      if(i===selected){c.fillStyle='#8a6a34';c.fillRect(3,y-3,W-6,14);pixelText(c,'>',6,y+1,{color:'#fff4d0'})}
      pixelText(c,r.name,13,y,{color:r.can?'#fff4d0':'#9a866a'});
      // the cost as little blocks of wood
      for(let k=0;k<r.cost;k++){const x=W-14-k*10;c.fillStyle=r.can?'#c8904c':'#6a5238';c.fillRect(x,y-1,8,8);c.fillStyle=r.can?'#7a5230':'#4a3a28';c.fillRect(x+2,y+1,4,4)}
    });
    lines.forEach((t,i)=>pixelText(c,t,(W-pixelWidth(t))>>1,H-7*(lines.length-i),{color:'#c8b48c'}));
    map.needsUpdate=true;
  };
  g.userData.show({rows:[{name:'CLUB',cost:2,can:false},{name:'FIREWOOD',cost:1,can:false}]});
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}

// A club of stacked cubes: grip at the origin, head up +y.
export function voxelClubModel(){
  const g=new THREE.Group(),rng=mulberry32(47),b=batch(mats.painted({}));
  cubes(b,rng,0x5a3a1e,0,0.02,0,0.04,0.2,0.04,0.04);
  cubes(b,rng,0x7a5230,0,0.18,0,0.06,0.12,0.06,0.03);
  cubes(b,rng,0x8a6038,0,0.3,0,0.12,0.14,0.12,0.04);
  cubes(b,rng,0x6a4424,0.07,0.32,0,0.03,0.03,0.03,0.03);cubes(b,rng,0x6a4424,-0.02,0.27,0.07,0.03,0.03,0.03,0.03);
  g.add(b.mesh());
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}

// The heap of a supply held in the palm. userData.fill(color,amount 0..1) sets what it is made of and how much of it there is.
export function voxelHandfulModel(){
  const g=new THREE.Group(),N=48,size=0.024;
  const mat=mats.stone({unique:true,color:0xffffff,roughness:0.9,emissive:0x151515});
  const heap=new THREE.InstancedMesh(new THREE.BoxGeometry(size,size,size),mat,N),m=new THREE.Matrix4(),spots=[];
  // a rounded mound: the cubes nearest the middle of the palm first, building up as well as out
  for(let y=0;y<4;y++)for(let x=-4;x<4;x++)for(let z=-4;z<4;z++)spots.push([(x+0.5)*size,y*size,(z+0.5)*size]);
  const far=p=>p[0]*p[0]+p[2]*p[2]+p[1]*p[1]*2.2;
  spots.sort((a,c)=>far(a)-far(c));
  const col=new THREE.Color();
  spots.slice(0,N).forEach((p,i)=>{m.makeTranslation(p[0],p[1],p[2]);heap.setMatrixAt(i,m);heap.setColorAt(i,col.setRGB(1,1,1))});
  heap.count=0;heap.frustumCulled=false;g.add(heap);
  let shown='';
  g.userData.fill=(hex,amount)=>{
    const n=amount>0?Math.max(2,Math.min(N,spots.length,Math.round(amount*N))):0,key=hex+':'+n;
    if(key===shown)return;shown=key;
    const r=mulberry32(9);
    for(let i=0;i<N;i++)heap.setColorAt(i,col.setHex(hex).multiplyScalar(0.8+r()*0.4));
    heap.count=n;if(heap.instanceColor)heap.instanceColor.needsUpdate=true;
  };
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}
