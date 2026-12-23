// Blocky voxel kit: the tile atlas (drawn at load time, never shipped as bitmaps), textured block boxes, and the props and
// scenery made from them: palms, beach reeds, stepped cumulus, the stepped sun, the sky and sea, the thatched hut's eaves, the
// toy sheriff's sword, the stump, the plank sign with pixel lettering, the fence and the door in a block frame.
// Units are meters, feet at y=0. The island scene (src/block-isle.js) only places and drives them.
//
// The look: flat color fields with a chunky carved rim (lit top and left, shaded bottom and right) and a few big motifs per tile.
import * as THREE from 'three';
import {batch} from '../lib/batch.js';
import {painted} from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';

export const TILE_PX=32;
export const TILES=['turf','turfB','turfCoral','turfWhite','turfSide','turfSideShell','earth','earthShell','sand','sandB','stone','stoneB',
  'frond','bark','barkTop','floor','wall','wallTie','thatch','deck','plain'];
const COLS=4,ROWS=Math.ceil(TILES.length/COLS),PAD=16,CELL=TILE_PX+PAD*2;

const rgb=(c,k=1)=>`rgb(${c.map(v=>Math.round(clamp(v*k,0,255)))})`;
const TURF=[88,184,148],EARTH=[198,106,76],SAND=[240,205,168],SLATE=[118,112,156],STRAW=[212,170,98],DRIFT=[208,190,160];
// one 32px tile. Shapes are placed by a seeded rng inside fixed slots, so every seed reads the same but never quite repeats.
function paintTile(g,name,r){
  const N=TILE_PX;
  const rect=(x,y,w,h,c,k=1)=>{g.fillStyle=rgb(c,k);g.fillRect(x,y,w,h)};
  const at=(x0,x1)=>x0+((r()*(x1-x0+1))|0);
  // the carved rim
  const rim=(c,lit=1.14,dim=0.82)=>{
    rect(0,0,N,2,c,lit);rect(0,0,2,N,c,lit*0.97);
    for(let i=0;i<2;i++){rect(i,N-1-i,N-i,1,c,dim);rect(N-1-i,i,1,N-i,c,dim*1.04)}
  };
  const chevron=(x,y,c,k=1)=>{for(let i=0;i<4;i++){rect(x+i,y+i,2,2,c,k);rect(x+7-i,y+i,2,2,c,k)}};
  const flower=(x,y,petal)=>{rect(x,y+3,9,3,petal);rect(x+3,y,3,9,petal);rect(x+1,y+1,7,7,petal);rect(x+3,y+3,3,3,[250,204,92]);rect(x+3,y+9,4,1,TURF,0.78)};
  const shell=(x,y)=>{
    const c=[250,224,196];
    rect(x+2,y,6,1,c);rect(x+1,y+1,8,2,c);rect(x,y+3,10,2,c);rect(x+1,y+5,8,1,c);rect(x+3,y+6,4,2,c,0.92);
    for(const dx of [2,5,7])rect(x+dx,y+1,1,4,c,0.8);
    rect(x+1,y+8,9,1,EARTH,0.74);
  };
  const strata=()=>{
    for(const [y,k,h] of [[15,0.82,2],[20,1.14,2],[26,0.78,2]]){
      const bx=at(4,20);
      rect(0,y,bx,h,EARTH,k);rect(bx,y+1,9,h,EARTH,k);rect(bx+9,y,N-bx-9,h,EARTH,k);
    }
  };
  if(name.startsWith('turf')&&!name.startsWith('turfSide')){
    rect(0,0,N,N,TURF);
    chevron(at(4,8),at(5,9),TURF,1.15);chevron(at(18,21),at(19,23),TURF,0.85);
    if(name==='turfB')chevron(at(17,21),at(4,8),TURF,1.15);
    if(name==='turfCoral')flower(at(14,19),at(6,9),[244,124,112]);
    if(name==='turfWhite'){flower(at(5,8),at(17,19),[250,246,232])}
    rim(TURF,1.1,0.86);
  }else if(name.startsWith('turfSide')||name.startsWith('earth')){
    rect(0,0,N,N,EARTH);strata();
    if(name==='earthShell'||name==='turfSideShell')shell(at(4,18),name==='earthShell'?at(4,6):18);
    else{const x=at(5,22);rect(x,6+(name==='earth'?0:14),6,4,EARTH,1.2);rect(x+1,10+(name==='earth'?0:14),5,1,EARTH,0.72)}
    rim(EARTH,1.1,0.84);
    if(name.startsWith('turfSide')){
      // four even scallops
      for(let x=0;x<N;x++){
        const d=8+Math.round(5*Math.sin(Math.PI*((x%8)+0.5)/8));
        rect(x,0,1,d,TURF);rect(x,d,1,2,EARTH,0.62);rect(x,d-2,1,2,TURF,0.8);
      }
      rect(0,0,N,3,TURF,1.2);
    }
  }else if(name==='sand'||name==='sandB'){
    rect(0,0,N,N,SAND);
    for(const y0 of name==='sand'?[8,21]:[13,25]){
      const x0=at(3,8),p=r()*TAU;
      for(let x=x0;x<x0+19;x+=1){const y=y0+Math.round(Math.sin(x/19*TAU+p)*1.6);rect(x,y,1,2,SAND,0.9);rect(x,y+2,1,1,SAND,1.08)}
    }
    if(name==='sandB'){const x=at(8,20);rect(x,5,4,3,[255,236,214]);rect(x+1,8,3,1,SAND,0.82)}
    rim(SAND,1.07,0.9);
  }else if(name==='stone'||name==='stoneB'){
    // angular facets: the nearest of a few points, measured in diamonds
    const pts=[[7,6],[24,9],[14,18],[5,27],[26,25]].map(([x,y])=>[x+at(-3,3),y+at(-3,3)]),shade=[1.14,0.98,1.06,0.9,0.95];
    const near=(x,y)=>{let b=0,d=1e9;pts.forEach(([px,py],i)=>{const k=Math.abs(x-px)*(i%2?1:1.35)+Math.abs(y-py)*(i%2?1.35:1);if(k<d){d=k;b=i}});return b};
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=near(x,y),edge=near(x+1,y+1)!==i,lip=near(x-1,y-1)!==i;
      rect(x,y,1,1,SLATE,edge?0.74:lip?1.26:shade[(i+(name==='stoneB'?2:0))%5]);
    }
    rim(SLATE);
  }else if(name==='frond'){
    const leaf=[50,146,108];
    rect(0,0,N,N,leaf);
    for(let x=2;x<N;x+=9){for(let i=0;i<12;i++){rect(x+((i/2)|0),15-i,3,1,leaf,1.22);rect(x+((i/2)|0),17+i,3,1,leaf,0.8)}}
    rect(0,15,N,3,[158,200,104]);
    rim(leaf,1.12,0.82);
  }else if(name==='bark'){
    const c=[166,122,92];
    rect(0,0,N,N,c);
    for(const y of [0,11,22]){rect(0,y,N,2,c,1.18);rect(0,y+8,N,3,c,0.74)}
    for(let x=4;x<N;x+=11)for(const y of [3,14,25])rect(x+at(0,3),y,2,4,c,0.86);
  }else if(name==='barkTop'){
    const c=[222,188,140];
    rect(0,0,N,N,[166,122,92]);
    for(const [i,k] of [[3,1],[7,0.82],[10,1.06],[13,0.8]])rect(i,i,N-i*2,N-i*2,c,k);
    rim([166,122,92]);
  }else if(name==='floor'||name==='deck'){
    // broad boards running one way, no staggered ends
    const tone=name==='deck'?DRIFT:[186,150,114];
    for(const [y,h,k] of [[0,11,1.02],[11,10,0.93],[21,11,1.06]]){
      rect(0,y,N,h,tone,k);rect(0,y,N,2,tone,k*1.12);rect(0,y+h-2,N,2,tone,0.64);
      const x=at(5,20);rect(x,y+5,at(6,10),1,tone,k*0.84);
      rect(3,y+4,2,2,tone,0.55);rect(N-5,y+4,2,2,tone,0.55);
    }
  }else if(name==='wall'||name==='wallTie'){
    // bleached bamboo and driftwood uprights
    const tones=[[224,206,166],[206,186,152],[232,216,180],[196,178,150]];
    for(let i=0;i<4;i++){
      const x=i*8,c=tones[(i+at(0,1)*2)%4];
      rect(x,0,8,N,c);rect(x+1,0,2,N,c,1.12);rect(x+5,0,2,N,c,0.86);rect(x+7,0,1,N,c,0.54);
      const y=at(4,24);rect(x,y,7,2,c,0.68);rect(x,y+2,7,1,c,1.14);
    }
    if(name==='wallTie'){
      const rope=[166,112,74];
      rect(0,22,N,6,rope);rect(0,22,N,1,rope,1.3);rect(0,27,N,1,rope,0.65);
      for(let x=2;x<N;x+=8)for(let i=0;i<6;i++)rect(x+((i/2)|0),22+i,2,1,rope,0.7);
    }
  }else if(name==='thatch'){
    rect(0,0,N,N,STRAW);
    for(const y of [0,11,22]){
      for(let x=0;x<N;x+=4){const h=7+at(0,3),k=0.9+r()*0.28;rect(x,y,3,h,STRAW,k);rect(x+3,y,1,h,STRAW,0.7);rect(x,y+h,3,1,STRAW,0.66)}
    }
    rect(0,0,N,2,STRAW,1.18);
  }else rect(0,0,N,N,[255,255,255]);
}
/** The tile atlas, nearest-filtered up close and mip-mapped far off. Every tile sits in a gutter of its own edge pixels so levels
 *  never bleed into each other. A fresh texture each call (the room that uses it disposes it). */
export function blockAtlas(seed=1){
  const cv=document.createElement('canvas');cv.width=COLS*CELL;cv.height=ROWS*CELL;
  const g=cv.getContext('2d'),tile=document.createElement('canvas');tile.width=tile.height=TILE_PX;
  const t=tile.getContext('2d'),N=TILE_PX;
  g.imageSmoothingEnabled=false;
  TILES.forEach((name,i)=>{
    t.clearRect(0,0,N,N);paintTile(t,name,mulberry32((seed>>>0)+i*977+5));
    const x=(i%COLS)*CELL+PAD,y=Math.floor(i/COLS)*CELL+PAD;
    for(const [dx,sx,sw,dw] of [[-PAD,0,1,PAD],[0,0,N,N],[N,N-1,1,PAD]])
      for(const [dy,sy,sh,dh] of [[-PAD,0,1,PAD],[0,0,N,N],[N,N-1,1,PAD]])g.drawImage(tile,sx,sy,sw,sh,x+dx,y+dy,dw,dh);
  });
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=4;
  return tex;
}
/** [u0,v0,u1,v1] of a tile in the atlas. */
export function tileUV(name){
  const i=TILES.indexOf(name),x=(i%COLS)*CELL+PAD,y=Math.floor(i/COLS)*CELL+PAD,W=COLS*CELL,H=ROWS*CELL;
  return [x/W,1-(y+TILE_PX)/H,(x+TILE_PX)/W,1-y/H];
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
    // a whole box [x0,y0,z0]..[x0+w,y0+h,z0+d] with one tile per side group; turn=[px,pz,angle] swings it about a vertical axis
    box(x,y,z,w,h,d,{top,side=top,bottom=side,color,turn}){
      const [px,pz,a]=turn||[0,0,0],c=Math.cos(a),s=Math.sin(a);
      const spin=(vx,vz)=>[vx*c-vz*s,vx*s+vz*c];
      for(const f of FACES){
        const tile=f.n[1]>0?top:f.n[1]<0?bottom:side,[nx,nz]=spin(f.n[0],f.n[2]);
        this.quad(f.c.map(v=>{
          const [rx,rz]=spin(x+v[0]*w-px,z+v[2]*d-pz);
          return [px+rx,y+v[1]*h,pz+rz];
        }),f.c.map(v=>[v[3],v[4]]),tile,f.shade,[nx,f.n[1],nz],color);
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

const meshOf=(q,material)=>{const root=new THREE.Group();root.add(new THREE.Mesh(q.geometry(),material));return root};
const still=root=>{root.userData.pose=()=>{};return adaptPose(root,[])};

// a frond from the crown outward, as overlapping slats: [top, width] per step. Neighbors overlap in length and in height (no step
// drops by more than FROND_T), so it reads as one bent leaf; the uneven widths give it a toothed edge.
const FROND=[[0.3,0.24],[0.39,0.4],[0.43,0.56],[0.41,0.46],[0.34,0.6],[0.24,0.42],[0.12,0.5],[-0.02,0.32],[-0.16,0.36],[-0.29,0.18]];
const FROND_STEP=0.2,FROND_LONG=0.29,FROND_T=0.18;
/** Adds one palm to a quad batch: foot at (x,y,z), a ringed trunk whose levels step sideways by `steps`, a star of drooping fronds
 *  and a few coconuts. The trunk is never wider than 2*half (pass the number collision uses). */
export function addPalm(q,x,y,z,{steps=[[0,0],[0,0],[0,0],[0,0]],seed=1,half=0.36}={}){
  const r=mulberry32(seed);
  const slab=(cx,cz,y0,r2,h)=>q.box(cx-r2,y0,cz-r2,r2*2,h,r2*2,{top:'barkTop',side:'bark'});
  steps.forEach(([ox,oz],k)=>{
    for(const up of [0,0.5]){slab(x+ox,z+oz,y+k+up,half*0.8,0.38);slab(x+ox,z+oz,y+k+up+0.38,half,0.12)}
  });
  const [ox,oz]=steps[steps.length-1],cx=x+ox,cz=z+oz,top=y+steps.length;
  q.box(cx-0.32,top,cz-0.32,0.64,0.42,0.64,{top:'frond'});
  const n=7,a0=r()*TAU;
  for(let i=0;i<n;i++){
    const turn=[cx,cz,a0+i*TAU/n+(r()-0.5)*0.25],lift=(i%2)*0.14+i*0.006,reach=0.88+r()*0.2;
    FROND.forEach(([yTop,w],k)=>q.box(cx+(0.1+k*FROND_STEP)*reach,top+yTop+lift-FROND_T,cz-w/2,FROND_LONG*reach,FROND_T,w,{top:'frond',turn}));
  }
  for(let i=0;i<3;i++){
    const a=a0+i*TAU/3+0.4,px=cx+Math.cos(a)*0.36,pz=cz+Math.sin(a)*0.36;
    q.box(px-0.14,top-0.3-(i%2)*0.08,pz-0.14,0.28,0.34,0.28,{top:'plain',color:i%2?0x7a4a2c:0x8c5a34});
  }
}
export function blockPalmModel({atlas=blockAtlas(3),seed=1}={}){
  const q=quadBatch();addPalm(q,0,0,0,{seed});
  return still(meshOf(q,blockMaterial(atlas)));
}

/** A clump of broad beach reeds with seed heads filling the block above (x,y,z)..(x+1,y,z+1), about 1.2 m tall. */
export function addReeds(q,x,y,z,r){
  const greens=[0x8fbc6c,0x5fa57e,0xbccb74,0x74ad62];
  for(let i=0;i<14;i++){
    const px=x+0.14+r()*0.72,pz=z+0.14+r()*0.72,h=0.55+r()*0.55,turn=[px,pz,r()*TAU],color=greens[(r()*4)|0],lean=0.05+r()*0.08;
    const blade=(dx,y0,w,len)=>q.box(px+dx-w/2,y0,pz-0.028,w,len,0.056,{top:'plain',color,turn});
    blade(0,y,0.14,h*0.62);blade(lean,y+h*0.55,0.1,h*0.45);
    if(i%3===0)q.box(px+lean-0.065,y+h*0.97,pz-0.065,0.13,0.24,0.13,{top:'plain',color:i%2?0xd59a62:0xefd9a4,turn});
  }
}
export function blockReedsModel({seed=1}={}){
  const q=quadBatch();addReeds(q,-0.5,0,-0.5,mulberry32(seed));
  return still(meshOf(q,blockMaterial(blockAtlas(3))));
}

/** One fat cumulus of rounded steps, white above and pink underneath, centered on (x,z) with its belly at y. s scales it. */
export function addCloud(q,x,y,z,r,s=1){
  const tone=(f,color)=>f.n[1]<0?0xf2b4bc:f.n[1]>0?0xffffff:f.n[0]?0xfdeae6:0xfff5ee;
  // a lump is three crossed boxes, so its corners step round
  const lump=(cx,cz,y0,w,h,d,i)=>{
    const j=i*0.031*s;
    for(const [kw,kh,kd,up] of [[1,0.52,0.62,0.14],[0.64,0.6,1,0.07],[0.78,1,0.78,0]]){
      const bw=w*kw,bh=h*kh,bd=d*kd,by=y0+h*up+j;
      for(const f of FACES)q.quad(f.c.map(c=>[cx-bw/2+c[0]*bw,by+c[1]*bh,cz-bd/2+c[2]*bd]),f.c.map(c=>[c[3],c[4]]),'plain',1,f.n,tone(f));
    }
  };
  const w=(9+r()*5)*s;
  lump(x,z,y,w,(5.5+r()*2.5)*s,w*0.8,0);
  lump(x-w*0.6,z+(r()-0.5)*3*s,y+0.2*s,w*0.7,(3.4+r())*s,w*0.62,1);
  lump(x+w*0.62,z+(r()-0.5)*3*s,y+0.35*s,w*0.64,(3+r()*1.5)*s,w*0.6,2);
  lump(x+w*(r()-0.5)*0.3,z+w*0.3,y+0.5*s,w*0.55,(3+r())*s,w*0.5,3);
}
export const blockSkyMaterial=atlas=>new THREE.MeshBasicMaterial({map:atlas,vertexColors:true,fog:false,toneMapped:false});
export function blockCloudModel({seed=1}={}){
  const q=quadBatch();addCloud(q,0,0,0,mulberry32(seed),0.2);
  return still(meshOf(q,blockSkyMaterial(blockAtlas(3))));
}

/** A stepped round sun facing +z, about `size` across. */
export function blockSunModel({size=18}={}){
  const b=batch(new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false})),s=size/10;
  for(const [w,h,d] of [[10,4,0.4],[8,7,0.6],[7,8,0.8],[4,10,0.5]])b.box(0xffe2a6,0,0,0,w*s,h*s,d*s);
  for(const [w,h] of [[6,4],[4,6]])b.box(0xfff6d8,0,0,0,w*s,h*s,1.1*s);
  const root=new THREE.Group();root.add(b.mesh());return still(root);
}

/** The sky: a dome shading from peach at the horizon to turquoise overhead. Keep it centered on the camera. */
export const SKY_HORIZON=0xffd9c2;
export function blockSkyModel({radius=420}={}){
  const g=new THREE.SphereGeometry(radius,24,16),p=g.attributes.position,col=[],c=new THREE.Color();
  const low=new THREE.Color(SKY_HORIZON),mid=new THREE.Color(0xbfe6df),high=new THREE.Color(0x4fb4d0);
  for(let i=0;i<p.count;i++){
    const h=clamp(p.getY(i)/radius,0,1);
    if(h<0.22)c.copy(low).lerp(mid,h/0.22);else c.copy(mid).lerp(high,clamp((h-0.22)/0.55,0,1));
    col.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false}));
  m.renderOrder=-10;m.frustumCulled=false;
  const root=new THREE.Group();root.add(m);return still(root);
}

/** The sea at y=0: turquoise in the shallows, stepping to deep blue, with a lapping foam line round the land.
 *  land(x,z) says whether the 1 m cell with that corner is land. pose(t) moves the water. */
export function blockSeaModel({land=()=>false,half=32,size=900}={}){
  const PX=4,N=half*2*PX,data=new Uint8Array(N*N*4),shore=[];
  for(let z=-half;z<half;z++)for(let x=-half;x<half;x++)if(land(x,z)&&!(land(x-1,z)&&land(x+1,z)&&land(x,z-1)&&land(x,z+1)))shore.push(x,z);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=(i+0.5)/PX-half,z=(j+0.5)/PX-half;
    let d=16;
    for(let k=0;k<shore.length;k+=2){
      const dx=Math.max(shore[k]-x,0,x-shore[k]-1),dz=Math.max(shore[k+1]-z,0,z-shore[k+1]-1),q=Math.hypot(dx,dz);
      if(q<d)d=q;
    }
    data.set([Math.round(d*255/16),0,0,255],(j*N+i)*4);
  }
  const map=new THREE.DataTexture(data,N,N);map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  const uniforms={seaTime:{value:0}},material=new THREE.MeshStandardMaterial({map,roughness:0.85,metalness:0});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec2 vSea;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSea=(modelMatrix*vec4(position,1.0)).xz;');
    shader.fragmentShader=`varying vec2 vSea;
uniform float seaTime;
float seaHash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
vec3 seaRGB(float r,float g,float b){return pow(vec3(r,g,b)/255.0,vec3(2.2));}
`+shader.fragmentShader.replace('#include <map_fragment>',`{
  vec2 uv=vSea/${(half*2).toFixed(1)}+0.5;
  float d=16.0;
  if(uv.x>0.0&&uv.x<1.0&&uv.y>0.0&&uv.y<1.0)d=texture2D(map,uv).r*16.0;
  float wob=sin(vSea.x*0.9+seaTime*0.8)*0.22+sin(vSea.y*1.1-seaTime*0.6)*0.22;
  float s=d+wob;
  vec3 c=seaRGB(112.0,226.0,206.0);
  c=mix(c,seaRGB(62.0,200.0,202.0),step(1.6,s));
  c=mix(c,seaRGB(36.0,164.0,196.0),step(3.4,s));
  c=mix(c,seaRGB(30.0,128.0,182.0),step(6.0,s));
  c=mix(c,seaRGB(34.0,98.0,158.0),step(10.0,s));
  float far=1.0-smoothstep(30.0,110.0,length(vSea-cameraPosition.xz));
  float row=floor(vSea.y*1.25);
  float run=vSea.x*0.45+seaTime*0.22+seaHash(vec2(row,3.0))*9.0;
  float dash=step(0.91,seaHash(vec2(floor(run),row)))*step(0.2,fract(run))*step(fract(run),0.75)*step(fract(vSea.y*1.25),0.22);
  c+=dash*far*seaRGB(90.0,130.0,140.0);
  float surf=0.3+0.14*sin(seaTime*1.4+vSea.x*0.7+vSea.y*0.5);
  float ring=1.15+0.35*sin(seaTime*0.9+vSea.x*0.23-vSea.y*0.31);
  float foam=max(step(d,surf),step(abs(d-ring),0.09)*0.6*step(0.35,seaHash(floor(vSea*1.6))));
  c=mix(c,seaRGB(250.0,250.0,240.0),foam);
  diffuseColor.rgb*=c;
}`);
  };
  material.customProgramCacheKey=()=>'block-sea-'+half;
  const g=new THREE.PlaneGeometry(size,size);g.rotateX(-Math.PI/2);
  const root=new THREE.Group();root.add(new THREE.Mesh(g,material));
  root.userData.pose=t=>{uniforms.seaTime.value=t};
  return adaptPose(root,[]);
}

/** The thatched hut's trimmings over the block shell x0..x1 by z0..z1: overhanging eaves at every roof step (starting at height
 *  `eave`, each step inset one block), a fringe, a ridge pole, and driftwood frames round the doorway and window. */
export function addHutTrim(q,{x0,x1,z0,z1,door,windowZ,eave=4,steps=3}){
  const thatch={top:'thatch'};
  for(let s=0;s<steps;s++){
    const a=x0+s,b=x1-s,c=z0+s,d=z1-s,y=eave+s-0.12,o=s?0.34:0.55,h=0.34;
    q.box(a-o,y,c-o,b-a+o*2,h,o,thatch);q.box(a-o,y,d,b-a+o*2,h,o,thatch);
    q.box(a-o,y,c,o,h,d-c,thatch);q.box(b,y,c,o,h,d-c,thatch);
    // the ragged fringe
    for(let x=a-o+0.05,i=0;x<b+o-0.2;x+=0.42,i++)for(const z of [c-o,d+o-0.14])q.box(x,y-(i%2?0.2:0.1),z,0.26,i%2?0.2:0.1,0.14,thatch);
    for(let z=c-o+0.2,i=0;z<d+o-0.4;z+=0.42,i++)for(const x of [a-o,b+o-0.14])q.box(x,y-(i%2?0.2:0.1),z,0.14,i%2?0.2:0.1,0.26,thatch);
  }
  const ridge=eave+steps,mz=(z0+z1)/2;
  q.box(x0+steps-1.25,ridge,mz-0.14,x1-x0-steps*2+2.5,0.24,0.28,{top:'bark',side:'bark'});
  const wood={top:'bark'};
  for(const x of [door-0.12,door+1])q.box(x,1,z1-0.02,0.12,2,0.1,wood);
  q.box(door-0.18,3,z1-0.02,1.36,0.16,0.12,wood);
  for(const z of [windowZ-0.1,windowZ+1])q.box(x1-0.08,2,z,0.1,1,0.1,wood);
  for(const y of [1.86,3])q.box(x1-0.08,y,windowZ-0.16,0.12,0.14,1.32,wood);
}

/** A toy sheriff's sword in wood: broad round-nosed blade, a badge of a guard with a carved star, rope-wrapped grip. Grip at the
 *  origin, blade up (+y). pose(t,{attack}) swings it forward. */
export function blockSwordModel(){
  const b=batch(painted({roughness:0.8})),wood=0xd8a466,edge=0xeec48a,dark=0x8a5a38,rope=0xe8d6ae,knot=0xb0875c,gold=0xf4c24e;
  // blade: wide, parallel, with a stepped round nose
  for(const [y,h,w] of [[0.2,0.48,0.24],[0.68,0.07,0.22],[0.75,0.05,0.17],[0.8,0.035,0.09]]){
    b.box(wood,0,y+h/2,0,w,h,0.06);
  }
  b.box(edge,0,0.45,0,0.09,0.5,0.074);                                     // the raised spine
  // the badge guard, rounded by two crossed slabs
  b.box(dark,0,0.165,0,0.4,0.09,0.1);b.box(dark,0,0.165,0,0.3,0.17,0.094);
  b.box(knot,0,0.165,0,0.22,0.19,0.086);
  // a five-pointed star on both faces
  const star=['..#..','..#..','#####','.###.','.#.#.','#...#'],c=0.028;
  star.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==='#')for(const z of [0.052,-0.052])b.box(gold,(i-2)*c,0.165+(2.5-j)*c,z,c,c,0.012)}));
  // grip and pommel
  b.box(dark,0,0,0,0.07,0.26,0.06);
  for(let i=0;i<5;i++)b.box(i%2?knot:rope,0,-0.09+i*0.047,0,0.095,0.034,0.085);
  b.box(dark,0,-0.16,0,0.13,0.08,0.11);b.box(gold,0,-0.16,0,0.06,0.04,0.12);
  const blade=b.mesh(),root=new THREE.Group(),swing=new THREE.Group();swing.add(blade);root.add(swing);
  root.userData.pose=(t,attack=0)=>{const k=Math.sin(Math.min(1,Math.max(0,attack))*Math.PI);swing.rotation.x=-k*1.7;swing.rotation.z=k*0.5;swing.position.z=-k*0.12};
  return adaptPose(root,['attack']);
}

/** A block-sized palm stump bound with rope; the sword stands in its top (y=0.62). */
export function blockStumpModel({atlas=blockAtlas(3)}={}){
  const q=quadBatch();
  q.box(-0.4,0,-0.4,0.8,0.62,0.8,{top:'barkTop',side:'bark'});
  q.box(-0.43,0.36,-0.43,0.86,0.1,0.86,{top:'plain',color:0xd9bc8a});
  for(const [x,z] of [[-0.54,-0.12],[0.4,0.04]])q.box(x,0,z,0.14,0.16,0.2,{top:'barkTop',side:'bark'});
  return meshOf(q,blockMaterial(atlas));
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
    const c=edge?((x+y)%4<2?[176,120,80]:[140,92,62]):seam?[198,176,146]:[232,216,184];
    g.fillStyle=`rgb(${c.map(v=>Math.round(v*j))})`;g.fillRect(x,y,1,1);
  }
  lines.forEach((line,i)=>{
    const w=line.length*6-1,x0=Math.floor((W-w)/2),y0=4+i*11;
    for(let k=0;k<line.length;k++){
      const rows=FONT[line[k]];if(!rows)continue;
      rows.split(' ').forEach((row,y)=>{for(let x=0;x<5;x++)if(row[x]==='1'){g.fillStyle='#4a2c3c';g.fillRect(x0+k*6+x,y0+y,1,1)}});
    }
  });
  const h=width*H/W,root=new THREE.Group(),tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.generateMipmaps=false;
  const wood=painted({roughness:0.95}),b=batch(wood);b.box(0x9a7458,0,0,-0.02,width+0.08,h+0.08,0.1);root.add(b.mesh());
  const face=new THREE.Mesh(new THREE.PlaneGeometry(width,h),new THREE.MeshStandardMaterial({map:tex,roughness:1,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:0.12}));
  face.position.z=0.034;root.add(face);
  root.userData.height=h;
  return root;
}

/** One stretch of post-and-rail fence along +x from the origin, `length` meters, 1 m tall. */
export function blockFenceModel({length=4}={}){
  const b=batch(painted({roughness:0.9})),post=0xa8876a,rail=0xd8c4a0,n=Math.max(1,Math.round(length));
  for(let i=0;i<=n;i++){const x=i*length/n;b.box(post,x,0.55,0,0.18,1.1,0.18);b.box(rail,x,1.13,0,0.22,0.07,0.22);b.box(0xb0734e,x,0.85,0,0.2,0.16,0.2)}
  for(const y of [0.45,0.85])b.box(rail,length/2,y,0,length,0.11,0.08);
  const root=new THREE.Group();root.add(b.mesh());return root;
}

/** A driftwood door standing in a frame of turf-topped earth blocks, facing +z. Opening is 1 m wide and 2 m tall. */
export function blockDoorModel({atlas=blockAtlas(3)}={}){
  const q=quadBatch();
  for(const x of [-1,0.5])for(const y of [0,0.5,1,1.5])q.box(x,y,-0.25,0.5,0.5,0.5,{top:'earth'});
  for(let i=0;i<4;i++)q.box(-1+i*0.5,2,-0.25,0.5,0.5,0.5,{top:'turf',side:'turfSide',bottom:'earth'});
  q.box(-0.5,0,-0.07,1,1,0.14,{top:'wallTie'});q.box(-0.5,1,-0.07,1,1,0.14,{top:'wall'});
  // a porthole and a knob on both faces
  for(const z of [0.075,-0.095]){
    q.box(-0.2,1.3,z,0.4,0.44,0.02,{top:'plain',color:0xa8744e});q.box(-0.26,1.36,z,0.52,0.32,0.018,{top:'plain',color:0xa8744e});
    q.box(-0.14,1.36,z-0.005,0.28,0.32,0.03,{top:'plain',color:0x3ec8ca});
    q.box(0.28,0.92,z,0.1,0.1,0.025,{top:'plain',color:0xf07c70});
  }
  return meshOf(q,blockMaterial(atlas));
}
