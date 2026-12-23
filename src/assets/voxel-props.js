// Props made of little cubes, for voxel scenes: a workbench with a recipe board, a knobbly wooden club, the heap of supply held in a hand, a
// periodic table wall and a crucible.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {batch} from '../lib/batch.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {pixelText,pixelWidth} from '../voxel/pixeltext.js';
import {ELEMENTS,tableSpot} from '../voxel/chem/elements.js';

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

// a flat pixel-art screen of w x h pixels, `wide` meters across. Returns the mesh and paint(draw), which redraws it (nothing in Node).
function screen(w,h,wide,{smooth=false}={}){
  const canvas=typeof document==='undefined'?null:document.createElement('canvas');
  let map=null;
  if(canvas){
    canvas.width=w;canvas.height=h;map=new THREE.CanvasTexture(canvas);
    map.magFilter=THREE.NearestFilter;map.colorSpace=THREE.SRGBColorSpace;
    // a big chart seen at a slant or from across the valley would sparkle without mipmaps
    if(smooth){map.minFilter=THREE.LinearMipmapLinearFilter;map.anisotropy=4}else{map.minFilter=THREE.NearestFilter;map.generateMipmaps=false}
  }
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(wide,wide*h/w),mats.glow({unique:true,map,color:canvas?0xdddddd:0x3a2616}));
  const paint=draw=>{if(!canvas)return;draw(canvas.getContext('2d'));map.needsUpdate=true};
  return{mesh,paint,w,h,wide,tall:wide*h/w};
}
// where a world ray meets a screen's front: {dist, x, y} in its pixels, or null
const local={o:new THREE.Vector3(),d:new THREE.Vector3(),q:new THREE.Quaternion()};
function onScreen(s,origin,dir){
  s.mesh.updateWorldMatrix(true,false);
  const o=s.mesh.worldToLocal(local.o.copy(origin)),d=local.d.copy(dir).applyQuaternion(s.mesh.getWorldQuaternion(local.q).invert());
  if(d.z>=-1e-4||o.z<=0)return null;
  const t=-o.z/d.z,x=o.x+d.x*t,y=o.y+d.y*t;
  if(Math.abs(x)>=s.wide/2||Math.abs(y)>=s.tall/2)return null;
  return{dist:t,x:(x/s.wide+0.5)*s.w,y:(0.5-y/s.tall)*s.h};
}

const FAMILY={alkali:'#e8867a',alkaline:'#e8b36a',transition:'#d8d29a','post-transition':'#9ccfae',metalloid:'#7fcac4',nonmetal:'#9fd873',
  halogen:'#e6e66e',noble:'#b9a4ea',lanthanide:'#eaa0cc',actinide:'#d894a0'};
const CELL=24,HEAD=30,ROWS=9.5;
const spotPx=z=>{const [c,r]=tableSpot(z);return[c*CELL,HEAD+Math.round(r*CELL)]};

// The periodic table as a wall chart, 3.6 m wide, its posts' feet on y=0, facing +z. userData.pick(origin,dir) says which element a world ray
// points at: {dist, z} or null. userData.show({aim:z}) frames that cell and names it along the top.
export function voxelElementTableModel(){
  const g=new THREE.Group(),rng=mulberry32(73),b=batch(mats.painted({}));
  const chart=screen(18*CELL,HEAD+Math.round(ROWS*CELL),3.6,{smooth:true}),low=0.5,mid=low+chart.tall/2;
  for(const x of [-1.87,1.87])cubes(b,rng,0x5a3a1e,x,(mid+chart.tall/2)/2,-0.05,0.14,mid+chart.tall/2,0.14,0.07);
  cubes(b,rng,0x6a4424,0,low-0.05,-0.05,3.6,0.1,0.12,0.1);cubes(b,rng,0x6a4424,0,low+chart.tall+0.05,-0.05,3.88,0.1,0.16,0.1);
  b.box(0x1c140c,0,mid,-0.05,3.62,chart.tall,0.05);
  g.add(b.mesh());
  chart.mesh.position.set(0,mid,0);g.add(chart.mesh);
  let shown=null;
  const draw=aim=>chart.paint(c=>{
    c.fillStyle='#241a10';c.fillRect(0,0,chart.w,chart.h);
    for(const e of ELEMENTS){
      const [x,y]=spotPx(e.z),on=e.z===aim;
      c.fillStyle=on?'#ffffff':FAMILY[e.category];c.fillRect(x+1,y+1,CELL-2,CELL-2);
      if(on){c.fillStyle=FAMILY[e.category];c.fillRect(x+3,y+3,CELL-6,CELL-6)}
      pixelText(c,String(e.z),x+4,y+4,{color:'#3a2c20'});
      pixelText(c,e.symbol,x+((CELL-pixelWidth(e.symbol,2,true))>>1),y+11,{scale:2,color:'#14100c',keepCase:true});
    }
    // the f-block's place in the table
    for(const [r,color] of [[5,FAMILY.lanthanide],[6,FAMILY.actinide]]){c.fillStyle=color;c.fillRect(2*CELL+9,HEAD+r*CELL+9,6,6)}
    const e=ELEMENTS[aim-1];
    if(!e){pixelText(c,'THE ELEMENTS',(chart.w-pixelWidth('THE ELEMENTS',4))>>1,5,{scale:4,color:'#ffdc8a'});return}
    // the name is in capitals, the symbol as it is written
    const head=`${e.z}  ${e.symbol}  `,lead=pixelWidth(head,4,true)+4,x=(chart.w-lead-pixelWidth(e.name,4))>>1;
    pixelText(c,head,x,5,{scale:4,color:'#ffdc8a',keepCase:true});
    pixelText(c,e.name,x+lead,5,{scale:4,color:'#fff4d0'});
  });
  g.userData.pick=(origin,dir)=>{
    const h=onScreen(chart,origin,dir);
    if(!h)return null;
    const e=ELEMENTS.find(el=>{const [x,y]=spotPx(el.z);return h.x>=x&&h.x<x+CELL&&h.y>=y&&h.y<y+CELL});
    return e?{dist:h.dist,z:e.z}:null;
  };
  g.userData.show=({aim=0}={})=>{if(aim!==shown){shown=aim;draw(aim)}};
  g.userData.show();
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}

// words wrapped to lines at most `max` pixels wide at scale 1; a word too long for a line is cut across lines
const wrap=(text,max,keepCase=false)=>{
  const out=[],fits=t=>pixelWidth(t,1,keepCase)<=max;
  for(const word of String(text).split(' ')){
    if(out.length&&fits(out[out.length-1]+' '+word)){out[out.length-1]+=' '+word;continue}
    let line='';
    for(const ch of word){if(line&&!fits(line+ch)){out.push(line);line=ch}else line+=ch}
    out.push(line);
  }
  return out;
};
const PADS={fuse:[5,'FUSE'],empty:[67,'EMPTY']},PAD_Y=92,PAD_W=56,PAD_H=17;

// A crucible on a stone stand with its slate behind, feet on y=0, facing +z. userData.pick(origin,dir) -> {dist, id:'pot'|'fuse'|'empty'} or null.
// userData.show({formula, result:{label,formula,bond,known,mix}, hand, aim}) writes the slate; userData.fill(color,0..1) fills the pot.
export function voxelCrucibleModel(){
  const g=new THREE.Group(),rng=mulberry32(91),b=batch(mats.painted({}));
  cubes(b,rng,0x6f6a64,0,0.24,0.12,0.42,0.48,0.42,0.07);
  cubes(b,rng,0x4a4648,0,0.515,0.12,0.56,0.07,0.56,0.07);
  for(const [x,z,w,d] of [[-0.245,0,0.07,0.56],[0.245,0,0.07,0.56],[0,-0.245,0.42,0.07],[0,0.245,0.42,0.07]])cubes(b,rng,0x8a4a38,x,0.655,0.12+z,w,0.21,d,0.07);
  for(const x of [-0.6,0.6])cubes(b,rng,0x5a3a1e,x,0.98,-0.34,0.07,1.96,0.07,0.07);
  cubes(b,rng,0x6a4424,0,1.95,-0.34,1.27,0.07,0.09,0.07);
  g.add(b.mesh());
  const slate=screen(128,112,1.12);slate.mesh.position.set(0,1.42,-0.3);g.add(slate.mesh);
  const melt=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.04,0.42),mats.stone({unique:true,color:0xffffff,roughness:0.6,emissive:0x1a1a1a}));
  melt.position.set(0,0.58,0.12);melt.visible=false;g.add(melt);
  const rim=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.58,0.23,0.58)),new THREE.LineBasicMaterial({color:0xfff4d0}));
  rim.position.set(0,0.655,0.12);rim.visible=false;g.add(rim);
  const box=new THREE.Box3(new THREE.Vector3(-0.29,0.3,-0.17),new THREE.Vector3(0.29,0.78,0.41)),ray=new THREE.Ray(),at=new THREE.Vector3(),inv=new THREE.Matrix4();
  g.userData.pick=(origin,dir)=>{
    const h=onScreen(slate,origin,dir);
    if(h){
      const id=Object.keys(PADS).find(k=>h.x>=PADS[k][0]&&h.x<PADS[k][0]+PAD_W&&h.y>=PAD_Y-3&&h.y<PAD_Y+PAD_H+3);
      if(id)return{dist:h.dist,id};
    }
    g.updateWorldMatrix(true,false);
    ray.origin.copy(origin);ray.direction.copy(dir);ray.applyMatrix4(inv.copy(g.matrixWorld).invert());
    return ray.intersectBox(box,at)?{dist:at.distanceTo(ray.origin),id:'pot'}:null;
  };
  g.userData.fill=(hex,amount)=>{
    melt.visible=amount>0;
    if(!melt.visible)return;
    melt.material.color.setHex(hex);melt.position.y=0.56+Math.min(1,amount)*0.17;
  };
  let shown='';
  g.userData.show=(state={})=>{
    const key=JSON.stringify(state);
    if(key===shown)return;shown=key;
    const {formula='',result=null,hand='',aim=null}=state;
    rim.visible=aim==='pot';
    slate.paint(c=>{
      c.fillStyle='#1d2226';c.fillRect(0,0,128,112);
      const WIDE=124,center=(text,y,scale,color,keepCase=false)=>pixelText(c,text,(128-pixelWidth(text,scale,keepCase))>>1,y,{scale,color,keepCase});
      center('CRUCIBLE',3,2,'#ffdc8a');
      if(hand)center(wrap(hand,WIDE)[0],16,1,'#8fa6b4');
      if(result){
        const big=wrap(result.label,WIDE/2),lines=big.length<3?big:wrap(result.label,WIDE),scale=big.length<3?2:1;
        let y=25;
        for(const line of lines.slice(0,3)){center(line,y,scale,'#ffffff');y+=scale*6+1}
        center(wrap(result.formula,WIDE,true)[0],y+2,1,'#cfe0ea',true);
        center(result.bond,y+11,1,'#cfe0ea');
        const word=result.mix?'NO BOND: A MIX':result.known?'KNOWN':'ESTIMATED',w=pixelWidth(word)+8;
        c.fillStyle=result.known?'#2f7a44':'#9a6a18';c.fillRect((128-w)>>1,y+19,w,11);center(word,y+22,1,'#ffffff');
      }else if(formula){
        const scale=[3,2].find(n=>pixelWidth(formula,n,true)<=WIDE)||1;
        wrap(formula,WIDE/scale,true).slice(0,3).forEach((line,i)=>center(line,38+i*(scale*6+2),scale,'#ffffff',true));
      }else center('EMPTY',46,2,'#56656e');
      for(const [id,[x,label]] of Object.entries(PADS)){
        const on=aim===id;
        c.fillStyle=on?'#fff4d0':id==='fuse'?'#a8521e':'#4a5660';c.fillRect(x,PAD_Y,PAD_W,PAD_H);
        pixelText(c,label,x+((PAD_W-pixelWidth(label,2))>>1),PAD_Y+4,{scale:2,color:on?'#241a10':'#ffffff'});
      }
    });
  };
  g.userData.show();
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}
