// Made things in voxel scenes (src/voxel/objects.js): an object drawn from its blocks, the shaping bench they are built on, and the pouch tray.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {batch} from '../lib/batch.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {pixelText,pixelWidth} from '../voxel/pixeltext.js';
import {MATERIALS,MAT} from '../voxel/materials.js';
import {N,key,cellAt,cavity,pickCell} from '../voxel/objects.js';
import {cubes,screen,onScreen,wrap,voxelHandfulModel} from './voxel-props.js';

const colorOf=name=>MATERIALS[MAT[name]]?.color??0x888888;

// An object of blocks. userData.fill(cells,{size,grip,liquid,burning}) draws them: `size` is a block's edge in meters; with grip the lowest layer sits
// at the origin, centered (as held in a hand), without it the 10x10x10 volume stands centered on the origin. `liquid` {color,part 0..1} fills the
// hollow from the bottom. userData.pose(t) flickers the flames of a burning one.
export function voxelObjectModel(){
  const g=new THREE.Group(),box=new THREE.BoxGeometry(1,1,1);
  const layer=(mat,n)=>{
    const m=new THREE.InstancedMesh(box,mat,n),white=new THREE.Color(1,1,1),zero=new THREE.Matrix4().makeScale(0,0,0);
    for(let i=0;i<n;i++){m.setMatrixAt(i,zero);m.setColorAt(i,white)}
    m.count=0;m.frustumCulled=false;g.add(m);return m;
  };
  const solid=layer(mats.stone({unique:true,color:0xffffff,roughness:0.85,emissive:0x141414}),N*N*N);
  const clear=layer(mats.stone({unique:true,color:0xffffff,roughness:0.3,emissive:0x282828,transparent:true,opacity:0.62,depthWrite:false}),N*N*N);
  const flame=layer(mats.glow({unique:true,color:0xffffff}),24);
  const melt=layer(mats.glow({unique:true,color:0xffffff}),N*N*N);   // a melt that still glows
  const m=new THREE.Matrix4(),col=new THREE.Color(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
  const put=(mesh,x,y,z,s,hex)=>{const i=mesh.count++;mesh.setMatrixAt(i,m.compose(p.set(x,y,z),q,sc.set(s,s,s)));mesh.setColorAt(i,col.setHex(hex))};
  let shown=null,fires=[];
  g.userData.fill=(cells,{size=0.03,grip=true,liquid=null,burning=false}={})=>{
    const sig=[size,grip,burning,liquid?liquid.color+':'+liquid.part.toFixed(2)+':'+!!liquid.glow:'',...[...cells].map(([k,n])=>k+n)].join();
    if(sig===shown)return;shown=sig;
    solid.count=clear.count=flame.count=melt.count=0;fires=[];
    const pos=[...cells.keys()].map(cellAt),rng=mulberry32(17);
    let cx=N/2,cz=N/2,y0=0;
    if(grip&&pos.length){
      y0=Math.min(...pos.map(c=>c[1]));
      const low=pos.filter(c=>c[1]===y0);
      cx=low.reduce((v,c)=>v+c[0]+0.5,0)/low.length;cz=low.reduce((v,c)=>v+c[2]+0.5,0)/low.length;
    }
    const at=(x,y,z)=>[(x+0.5-cx)*size,(y+0.5-y0)*size,(z+0.5-cz)*size];
    for(const [k,name] of cells){
      const [x,y,z]=cellAt(k),mat=MATERIALS[MAT[name]],hex=col.setHex(mat.color).multiplyScalar(0.86+((x*7+y*13+z*5)%9)*0.035).getHex();
      put(mat.clear?clear:solid,...at(x,y,z),size*0.985,hex);
      if(burning&&mat.flammable&&flame.count<24&&!cells.has(key(x,Math.min(N-1,y+1),z))){const a=at(x,y,z);fires.push([a[0],a[1]+size*0.7,a[2],size*0.55]);put(flame,a[0],a[1]+size*0.7,a[2],size*0.55,rng()<0.5?0xff8a22:0xffc24a)}
    }
    if(liquid&&liquid.part>0){
      const inside=(liquid.keys?.slice()||cavity(cells)).sort((a,b)=>a-b),deep=k=>cellAt(k)[1]*N*N+(k%(N*N));
      inside.sort((a,b)=>deep(a)-deep(b));
      // a mold's own melt is opaque; a drink in a cup is see-through
      const into=liquid.glow?melt:liquid.keys?solid:clear;
      for(const k of inside.slice(0,Math.max(1,Math.round(liquid.part*inside.length))))put(into,...at(...cellAt(k)),size*0.96,liquid.color);
    }
    for(const mesh of [solid,clear,flame,melt]){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  };
  g.userData.pose=t=>{
    if(!fires.length)return;
    fires.forEach(([x,y,z,s],i)=>{const k=0.7+0.5*Math.abs(Math.sin(t*11+i*2.3));flame.setMatrixAt(i,m.compose(p.set(x,y+(k-1)*s,z),q,sc.set(s*k,s*k*1.3,s*k)))});
    flame.instanceMatrix.needsUpdate=true;
  };
  return adaptPose(g,[]);
}

const BLOCK_SHOWN=0.06,FLOOR=0.75;   // a block's edge on the bench, and the height of the volume's floor
const PADS={make:[3,45,39,14,'MAKE'],mold:[44,45,39,14,'MOLD'],clear:[85,45,41,14,'CLEAR'],blade:[3,61,30,12,'BLADE'],club:[35,61,30,12,'CLUB'],axe:[67,61,30,12,'AXE'],
  pick:[3,75,30,12,'PICK'],shovel:[35,75,30,12,'SHOVEL'],bowl:[67,75,30,12,'BOWL'],handle:[99,61,27,26,'']};   // HANDLE: whether a starter comes with one

// The shaping bench: a small table with a 10x10x10 block volume over it (brown floor: the end you will hold) and a board behind. Feet on y=0, facing +z.
// userData.pick(origin,dir,cells) -> {dist,id:'cell',remove,place} | {dist,id:'pad',pad} | {dist,id:'board'} | null.
// userData.show({cells,aim,hand:{name,color,amount},stats,lines}) draws the blocks, the ghost of the next one and the board.
export function voxelShapingBenchModel(){
  const g=new THREE.Group(),rng=mulberry32(57),b=batch(mats.painted({})),B=BLOCK_SHOWN,W=N*B;
  for(const x of [-0.3,0.3])for(const z of [-0.26,0.26])cubes(b,rng,0x4f4a52,x,0.33,z,0.11,0.66,0.11,0.055);
  cubes(b,rng,0x8a8690,0,0.69,0,0.76,0.08,0.68,0.076);
  for(const x of [-0.5,0.5])cubes(b,rng,0x4f4a52,x,1.02,-0.4,0.06,2.04,0.06,0.06);
  g.add(b.mesh());
  const plate=new THREE.Mesh(new THREE.BoxGeometry(W,0.02,W),mats.stone({color:0x6a4424}));plate.position.y=FLOOR-0.01;g.add(plate);
  // a faint grid on the floor and the outline of the volume
  const pts=[];
  for(let i=0;i<=N;i++){const v=-W/2+i*B;pts.push(v,FLOOR+0.001,-W/2,v,FLOOR+0.001,W/2,-W/2,FLOOR+0.001,v,W/2,FLOOR+0.001,v)}
  for(const x of [-W/2,W/2])for(const z of [-W/2,W/2])pts.push(x,FLOOR,z,x,FLOOR+W,z);
  for(const v of [-W/2,W/2])pts.push(v,FLOOR+W,-W/2,v,FLOOR+W,W/2,-W/2,FLOOR+W,v,W/2,FLOOR+W,v);
  const lines=new THREE.BufferGeometry();lines.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  g.add(new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0xd8c8a8,transparent:true,opacity:0.28})));
  const blocks=voxelObjectModel();blocks.position.y=FLOOR;g.add(blocks);
  const outline=(color,opacity)=>{const l=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(B*1.06,B*1.06,B*1.06)),new THREE.LineBasicMaterial({color,transparent:true,opacity}));l.visible=false;g.add(l);return l};
  const ghost=outline(0xffffff,0.9),mark=outline(0xff5a4a,0.95);
  const fillGhost=new THREE.Mesh(new THREE.BoxGeometry(B*0.9,B*0.9,B*0.9),mats.glow({unique:true,color:0xffffff,transparent:true,opacity:0.35,depthWrite:false}));fillGhost.visible=false;g.add(fillGhost);
  const at=k=>{const [x,y,z]=cellAt(k);return[(x+0.5)*B-W/2,FLOOR+(y+0.5)*B,(z+0.5)*B-W/2]};
  const board=screen(128,96,1.08);board.mesh.position.set(0,1.78,-0.36);g.add(board.mesh);
  const ray=new THREE.Ray(),inv=new THREE.Matrix4();
  g.userData.pick=(origin,dir,cells)=>{
    const h=onScreen(board,origin,dir);
    if(h){
      const pad=Object.keys(PADS).find(k=>{const [x,y,w,t]=PADS[k];return h.x>=x&&h.x<x+w&&h.y>=y-1&&h.y<y+t+1});
      return pad?{dist:h.dist,id:'pad',pad}:{dist:h.dist,id:'board'};
    }
    g.updateWorldMatrix(true,false);
    ray.origin.copy(origin);ray.direction.copy(dir);ray.applyMatrix4(inv.copy(g.matrixWorld).invert());
    const o=ray.origin,d=ray.direction,hit=pickCell(cells,[(o.x+W/2)/B,(o.y-FLOOR)/B,(o.z+W/2)/B],[d.x,d.y,d.z]);
    return hit?{dist:hit.dist*B,id:'cell',remove:hit.remove,place:hit.place}:null;
  };
  let shown='';
  g.userData.show=({cells=new Map(),aim=null,hand=null,stats=null,handle=true,lines:text=[]}={})=>{
    blocks.userData.fill(cells,{size:B,grip:false});
    const place=aim?.id==='cell'&&hand?.can?aim.place:null,remove=aim?.id==='cell'?aim.remove:null;
    ghost.visible=fillGhost.visible=place!=null;
    if(place!=null){ghost.position.set(...at(place));fillGhost.position.copy(ghost.position);fillGhost.material.color.setHex(hand.color)}
    mark.visible=remove!=null;if(mark.visible)mark.position.set(...at(remove));
    const pad=aim?.id==='pad'?aim.pad:null;
    const sig=JSON.stringify([pad,hand,stats,handle,text]);
    if(sig===shown)return;shown=sig;
    board.paint(c=>{
      c.fillStyle='#20242b';c.fillRect(0,0,128,96);
      const center=(t,y,color)=>pixelText(c,t,(128-pixelWidth(t))>>1,y,{color});
      if(hand){c.fillStyle='#'+hand.color.toString(16).padStart(6,'0');c.fillRect(3,2,7,7);pixelText(c,wrap(hand.name+' X'+hand.amount,112)[0],13,3,{color:hand.can?'#cfe0ea':'#7a8894'})}
      if(stats&&stats.blocks){
        wrap(stats.label.toUpperCase(),124).slice(0,1).forEach(t=>center(t,13,'#ffdc8a'));
        const row=(t,x,y)=>pixelText(c,t,x,y,{color:'#fff4d0'});
        const use=v=>Math.round((v||0)*10);
        row('WEIGHT '+stats.mass.toFixed(1),3,21);
        row(stats.pieces?'IN PIECES':'TOUGH '+stats.hits,72,21);
        row('CHOP '+use(stats.chop),3,29);row('CRACK '+use(stats.crack),45,29);row('DIG '+use(stats.dig),94,29);
        if(stats.holds)center('HOLDS '+stats.holds,37,'#fff4d0');
      }else center('SHAPING BENCH',17,'#ffdc8a');
      for(const [id,[x,y,w,t,label]] of Object.entries(PADS)){
        const on=pad===id;
        c.fillStyle=on?'#fff4d0':id==='make'?'#a8521e':id==='clear'?'#4a5660':'#3c4650';c.fillRect(x,y,w,t);
        const scale=t>13?2:1;
        pixelText(c,label,x+((w-pixelWidth(label,scale))>>1),y+((t-5*scale)>>1),{scale,color:on?'#241a10':'#ffffff'});
        if(id==='handle'){
          const ink=on?'#241a10':'#ffffff',line=(s,ty,color)=>pixelText(c,s,x+((w-pixelWidth(s))>>1),ty,{color});
          line('HANDLE',y+6,ink);line(handle?'ON':'OFF',y+15,on?ink:handle?'#8fe07a':'#ff9a80');
        }
      }
      if(text[0])center(text[0],89,'#8fa6b4');
    });
  };
  g.userData.show();
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}

const COLS=3,ROWS=2,PW=192,PH=116,SW=62,SH=51,WIDE=0.5;
export const POUCH_PAGE=COLS*ROWS;
// The pouch held open in front of you: a tray of up to six heaps or objects, each with its name and amount, facing +z, centered on the origin.
// userData.show({items:[{name,color,amount,heap 0..1}|{name,cells,sub,liquid}],cursor,page,pages})
export function voxelPouchModel(){
  const g=new THREE.Group(),tray=screen(PW,PH,WIDE),px=WIDE/PW;
  g.add(tray.mesh);
  const slots=Array.from({length:POUCH_PAGE},(_,i)=>{
    const x=(3+(i%COLS)*(SW+1)+SW/2-PW/2)*px,y=(PH/2-(11+(i/COLS|0)*(SH+1)+17))*px;
    const heap=voxelHandfulModel(),thing=voxelObjectModel();
    heap.position.set(x,y+0.002,0.012);heap.rotation.set(0.75,0.6,0);heap.scale.setScalar(0.4);
    thing.rotation.set(0.25,0.6,-0.35);
    g.add(heap,thing);
    return{heap,thing,x,y};
  });
  let shown='';
  g.userData.show=({items=[],cursor=0,page=0,pages=1}={})=>{
    slots.forEach((s,i)=>{
      const it=items[i];
      s.heap.userData.fill(it&&!it.cells?it.color:0,it&&!it.cells?it.heap:0);
      s.thing.visible=!!it?.cells;
      if(it?.cells){
        const p=[...it.cells.keys()].map(cellAt),span=a=>Math.max(...p.map(c=>c[a]))-Math.min(...p.map(c=>c[a]))+1;
        const size=0.062/Math.max(5,span(0),span(1),span(2)),tall=span(1)*size;
        s.thing.userData.fill(it.cells,{size,liquid:it.liquid});
        s.thing.position.set(s.x-tall*0.17,s.y+0.008-tall*0.47,0.022);
      }
    });
    const sig=JSON.stringify([items.map(i=>[i.name,i.amount,i.sub]),cursor,page,pages]);
    if(sig===shown)return;shown=sig;
    tray.paint(c=>{
      c.fillStyle='#3a2616';c.fillRect(0,0,PW,PH);
      pixelText(c,'POUCH',4,3,{color:'#ffdc8a'});
      if(pages>1){const t=`< ${page+1}/${pages} >`;pixelText(c,t,PW-4-pixelWidth(t),3,{color:'#ffdc8a'})}
      for(let i=0;i<POUCH_PAGE;i++){
        const x=3+(i%COLS)*(SW+1),y=11+(i/COLS|0)*(SH+1),it=items[i],on=it&&i===cursor;
        c.fillStyle=on?'#fff4d0':'#22160c';c.fillRect(x-1,y-1,SW+1,SH+1);
        c.fillStyle=on?'#8a6a34':'#4a3420';c.fillRect(x,y,SW-1,SH-1);
        if(!it)continue;
        const lines=wrap(it.name.toUpperCase(),SW-3).slice(0,2),text=(t,ty,color)=>pixelText(c,t,x+((SW-1-pixelWidth(t))>>1),ty,{color});
        lines.forEach((t,k)=>text(t,y+SH-13-(lines.length-k)*6,'#ffffff'));
        text(it.cells?it.sub:it.amount,y+SH-9,'#ffdc8a');
      }
    });
  };
  g.userData.show();
  g.userData.pose=()=>{};
  return adaptPose(g,[]);
}
