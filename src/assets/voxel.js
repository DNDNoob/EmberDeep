// Blocky voxel kit: the pixel tile atlas (drawn at load time, never shipped as bitmaps), textured block boxes, and the blocky
// props made from them: the wooden sword, the chopping stump, the plank sign with pixel lettering, the fence and the plank door in
// a block frame. Units are meters, feet at y=0. The island scene (src/block-isle.js) only places and drives them.
import * as THREE from 'three';
import {batch} from '../lib/batch.js';
import {painted} from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';

export const TILE_PX=16;
export const TILES=['grassTop','grassSide','dirt','sand','logSide','logTop','leaves','plank','stone','tallgrass','plain'];
const COLS=4,ROWS=Math.ceil(TILES.length/COLS);

const pixelTexture=cv=>{
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.generateMipmaps=false;
  return tex;
};
// one tile, pixel by pixel, from a seeded rng
function paintTile(g,name,ox,oy,r){
  const px=(x,y,c,k=0)=>{const j=1+(r()-0.5)*k;g.fillStyle=`rgb(${c.map(v=>Math.max(0,Math.min(255,Math.round(v*j))))})`;g.fillRect(ox+x,oy+y,1,1)};
  const fill=(c,k)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(x,y,c,k)};
  const dots=(n,c,k=0.1)=>{for(let i=0;i<n;i++)px((r()*16)|0,(r()*16)|0,c,k)};
  if(name==='grassTop'){fill([96,168,62],0.22);dots(26,[128,196,78]);dots(18,[70,136,50])}
  else if(name==='dirt'||name==='grassSide'){
    fill([139,98,62],0.2);dots(20,[108,74,48]);dots(8,[164,134,104]);
    if(name==='grassSide')for(let x=0;x<16;x++){const d=3+((r()*3)|0);for(let y=0;y<d;y++)px(x,y,[92,162,60],0.22)}
  }else if(name==='sand'){fill([226,206,150],0.1);dots(22,[200,178,124]);dots(10,[242,228,180])}
  else if(name==='logSide'){for(let x=0;x<16;x++){const c=x%4===0?[78,52,32]:x%4===2?[128,90,54]:[108,76,46];for(let y=0;y<16;y++)px(x,y,c,0.16)}}
  else if(name==='logTop'){
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){const d=Math.max(Math.abs(x-7.5),Math.abs(y-7.5));px(x,y,d>6.5?[92,64,40]:(d|0)%2?[186,146,92]:[158,120,72],0.1)}
  }else if(name==='leaves'){fill([66,142,56],0.28);dots(34,[104,180,72]);dots(28,[42,102,44])}
  else if(name==='plank'){
    for(let y=0;y<16;y++){const row=(y/4)|0;for(let x=0;x<16;x++)px(x,y,y%4===3?[104,72,40]:x===((row*7+3)%16)?[112,80,46]:[176,132,78],0.12)}
  }else if(name==='stone'){fill([132,132,136],0.14);dots(22,[108,108,114]);dots(14,[158,158,160])}
  else if(name==='tallgrass'){
    g.clearRect(ox,oy,16,16);
    for(let i=0;i<13;i++){let x=1+((r()*14)|0);const top=1+((r()*8)|0),lean=r()<0.5?-1:1;
      for(let y=15;y>=top;y--){px(x,y,y<top+3?[138,196,82]:[78,146,54],0.14);if((15-y)%5===4)x=Math.max(0,Math.min(15,x+lean))}}
  }else fill([255,255,255],0);
}
/** The tile atlas as a NearestFilter texture. A fresh texture each call (the room that uses it disposes it). */
export function blockAtlas(seed=1){
  const cv=document.createElement('canvas');cv.width=COLS*TILE_PX;cv.height=ROWS*TILE_PX;
  const g=cv.getContext('2d');
  TILES.forEach((name,i)=>paintTile(g,name,(i%COLS)*TILE_PX,Math.floor(i/COLS)*TILE_PX,mulberry32((seed>>>0)+i*977+5)));
  return pixelTexture(cv);
}
/** [u0,v0,u1,v1] of a tile in the atlas, pulled in a hair so neighbors never bleed. */
export function tileUV(name){
  const i=TILES.indexOf(name),c=i%COLS,row=Math.floor(i/COLS),e=0.02;
  return [(c+e/TILE_PX)/COLS,1-(row+1-e/TILE_PX)/ROWS,(c+1-e/TILE_PX)/COLS,1-(row+e/TILE_PX)/ROWS];
}
export const blockMaterial=atlas=>painted({map:atlas,roughness:1,metalness:0});

// the six faces of a unit cube: normal, four corners (counter-clockwise seen from outside) with their uv, and a fixed face shade
export const FACES=[
  {n:[0,1,0],shade:1.0,c:[[0,1,1,0,0],[1,1,1,1,0],[1,1,0,1,1],[0,1,0,0,1]]},
  {n:[0,-1,0],shade:0.62,c:[[0,0,0,0,0],[1,0,0,1,0],[1,0,1,1,1],[0,0,1,0,1]]},
  {n:[0,0,1],shade:0.93,c:[[0,0,1,0,0],[1,0,1,1,0],[1,1,1,1,1],[0,1,1,0,1]]},
  {n:[0,0,-1],shade:0.85,c:[[1,0,0,0,0],[0,0,0,1,0],[0,1,0,1,1],[1,1,0,0,1]]},
  {n:[1,0,0],shade:0.9,c:[[1,0,1,0,0],[1,0,0,1,0],[1,1,0,1,1],[1,1,1,0,1]]},
  {n:[-1,0,0],shade:0.82,c:[[0,0,0,0,0],[0,0,1,1,0],[0,1,1,1,1],[0,1,0,0,1]]},
];
/** Collects textured quads into one BufferGeometry: quad(4 positions, 4 [u,v] in 0..1, tile, 4 shades, tint). */
export function quadBatch(){
  const pos=[],nor=[],uv=[],col=[],idx=[],tint=new THREE.Color();
  return {
    quad(p,t,tile,shade,n,color=0xffffff){
      const b=pos.length/3,[u0,v0,u1,v1]=tileUV(tile);tint.set(color);
      for(let i=0;i<4;i++){
        pos.push(...p[i]);nor.push(...n);uv.push(u0+(u1-u0)*t[i][0],v0+(v1-v0)*t[i][1]);
        const s=Array.isArray(shade)?shade[i]:shade;col.push(tint.r*s,tint.g*s,tint.b*s);
      }
      // split along the brighter diagonal so corner shading stays even
      if(Array.isArray(shade)&&shade[0]+shade[2]<shade[1]+shade[3])idx.push(b+1,b+2,b+3,b+1,b+3,b);
      else idx.push(b,b+1,b+2,b,b+2,b+3);
    },
    // a whole box [x0,y0,z0]..[x0+w,y0+h,z0+d] with one tile per side group
    box(x,y,z,w,h,d,{top,side=top,bottom=side,color}){
      for(const f of FACES){
        const tile=f.n[1]>0?top:f.n[1]<0?bottom:side;
        this.quad(f.c.map(c=>[x+c[0]*w,y+c[1]*h,z+c[2]*d]),f.c.map(c=>[c[3],c[4]]),tile,f.shade,f.n,color);
      }
    },
    geometry(){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
      g.setIndex(idx);return g;
    },
    get count(){return pos.length/12},
  };
}

/** A chunky wooden sword, grip at the origin, blade up (+y). pose(t,{attack}) swings it forward. */
export function blockSwordModel(){
  const b=batch(painted({roughness:0.8})),wood=0xb98a52,dark=0x6e4b2a,pale=0xd9ad6e,s=0.07;
  // stacked pixel rows: [x offset in cells, y cell, width in cells, color]
  const rows=[[0,-2,1,dark],[0,-1,1,dark],[0,0,1,dark],[0,1,1,dark],[0,2,5,dark],[0,3,3,wood]];
  for(let y=4;y<11;y++)rows.push([0,y,3,wood]);
  rows.push([0,11,1,wood]);
  for(const [x,y,w,c] of rows)b.box(c,x*s,(y+0.5)*s,0,w*s,s,0.055);
  for(let y=3;y<11;y++)b.box(pale,0,(y+0.5)*s,0,s,s,0.062);
  b.box(pale,0,-2.5*s,0,s*1.6,s*0.8,0.07);
  const blade=b.mesh(),root=new THREE.Group(),swing=new THREE.Group();swing.add(blade);root.add(swing);
  root.userData.pose=(t,attack=0)=>{const k=Math.sin(Math.min(1,Math.max(0,attack))*Math.PI);swing.rotation.x=-k*1.7;swing.rotation.z=k*0.5;swing.position.z=-k*0.12};
  return adaptPose(root,['attack']);
}

/** A block-sized chopping stump; the sword stands in its top (y=0.62). */
export function blockStumpModel({atlas=blockAtlas(3)}={}){
  const q=quadBatch();
  q.box(-0.4,0,-0.4,0.8,0.62,0.8,{top:'logTop',side:'logSide'});
  for(const [x,z] of [[-0.52,-0.12],[0.4,0.04]])q.box(x,0,z,0.12,0.16,0.2,{top:'logSide'});
  const root=new THREE.Group();root.add(new THREE.Mesh(q.geometry(),blockMaterial(atlas)));
  return root;
}

// 5x7 pixel letters for the sign, one string of 5 bits per row
const FONT={
  A:'01110 10001 10001 11111 10001 10001 10001',D:'11110 10001 10001 10001 10001 10001 11110',E:'11111 10000 10000 11110 10000 10000 11111',
  H:'10001 10001 10001 11111 10001 10001 10001',I:'11111 00100 00100 00100 00100 00100 11111',L:'10000 10000 10000 10000 10000 10000 11111',
  M:'10001 11011 10101 10101 10001 10001 10001',N:'10001 11001 11001 10101 10011 10011 10001',O:'01110 10001 10001 10001 10001 10001 01110',
  R:'11110 10001 10001 11110 10100 10010 10001',T:'11111 00100 00100 00100 00100 00100 00100',U:'10001 10001 10001 10001 10001 10001 01110',
  W:'10001 10001 10001 10101 10101 11011 10001',"'":'00100 00100 01000 00000 00000 00000 00000',
};
/** A plank sign with pixel lettering on its +z face. The board is centered at the origin. */
export function blockSignModel({lines=["I'M THE LAW",'AROUND HERE'],width=2.9,seed=4}={}){
  const W=80,H=26,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext('2d'),r=mulberry32(seed);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const edge=x<2||y<2||x>=W-2||y>=H-2,seam=y===12||y===13&&r()<0.2,j=0.9+r()*0.2;
    const c=edge?[90,60,34]:seam?[124,88,50]:[190,146,88];
    g.fillStyle=`rgb(${c.map(v=>Math.round(v*j))})`;g.fillRect(x,y,1,1);
  }
  lines.forEach((line,i)=>{
    const w=line.length*6-1,x0=Math.floor((W-w)/2),y0=4+i*11;
    for(let k=0;k<line.length;k++){
      const rows=FONT[line[k]];if(!rows)continue;
      rows.split(' ').forEach((row,y)=>{for(let x=0;x<5;x++)if(row[x]==='1'){g.fillStyle='#2a170a';g.fillRect(x0+k*6+x,y0+y,1,1)}});
    }
  });
  const h=width*H/W,root=new THREE.Group(),tex=pixelTexture(cv);
  const wood=painted({roughness:0.95}),b=batch(wood);b.box(0x5a3c22,0,0,-0.02,width+0.08,h+0.08,0.1);root.add(b.mesh());
  const face=new THREE.Mesh(new THREE.PlaneGeometry(width,h),new THREE.MeshStandardMaterial({map:tex,roughness:1,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:0.22}));
  face.position.z=0.034;root.add(face);
  root.userData.height=h;
  return root;
}

/** One stretch of post-and-rail fence along +x from the origin, `length` meters, 1 m tall. */
export function blockFenceModel({length=4}={}){
  const b=batch(painted({roughness:0.9})),post=0x7a5430,rail=0xa97c49,n=Math.max(1,Math.round(length));
  for(let i=0;i<=n;i++)b.box(post,i*length/n,0.55,0,0.18,1.1,0.18);
  for(const y of [0.45,0.85])b.box(rail,length/2,y,0,length,0.11,0.08);
  const root=new THREE.Group();root.add(b.mesh());return root;
}

/** A plank door standing in a frame of grass-topped dirt blocks, facing +z. Opening is 1 m wide and 2 m tall. */
export function blockDoorModel({atlas=blockAtlas(3)}={}){
  const q=quadBatch();
  for(const x of [-1,0.5]){
    q.box(x,0,-0.25,0.5,0.5,0.5,{top:'dirt'});q.box(x,0.5,-0.25,0.5,0.5,0.5,{top:'dirt'});
    q.box(x,1,-0.25,0.5,0.5,0.5,{top:'dirt'});q.box(x,1.5,-0.25,0.5,0.5,0.5,{top:'dirt'});
  }
  for(let i=0;i<4;i++)q.box(-1+i*0.5,2,-0.25,0.5,0.5,0.5,{top:'grassTop',side:'grassSide',bottom:'dirt'});
  q.box(-0.5,0,-0.07,1,1,0.14,{top:'plank'});q.box(-0.5,1,-0.07,1,1,0.14,{top:'plank'});
  // two window panes and a knob on both faces
  for(const z of [0.075,-0.085]){
    for(const x of [-0.3,0.04])q.box(x,1.32,z,0.26,0.36,0.01,{top:'plain',color:0x2a3c4a});
    q.box(0.28,0.92,z,0.09,0.09,0.02,{top:'plain',color:0x35281a});
  }
  const root=new THREE.Group();root.add(new THREE.Mesh(q.geometry(),blockMaterial(atlas)));
  return root;
}
