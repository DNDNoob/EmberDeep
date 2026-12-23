// Door room: the Pixelated World Engine. A valley made entirely of voxels (engine: src/voxel/, world and recipes: src/pixel-valley.js) that can be
// dug, carried, thrown and built with. Interact breaks what you aim at (hold to keep at it), Alternate throws a handful, Tool opens the pouch,
// the workbench turns wood into things and the forge runs far hotter than a wood fire. At the shaping bench Alternate adds a block, Interact takes
// one and the arrows turn the piece; MAKE turns it into an object that is held, swung, poured from, thrown or set down (src/voxel/objects.js). On the chart of the elements, Interact on a cell takes a
// handful; Interact on the crucible puts a handful in, and its slate has FUSE and EMPTY to Interact with. No hints: the only words are on the things
// themselves. Walk up to the far door and press Interact to leave.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {MATERIALS,MAT,AIR,ELEMENT_MATERIAL,AMBIENT} from '../voxel/materials.js';
import {LOOSE,THROWN,SETTLED} from '../voxel/grid.js';
import {createBodies,matrixOf,rotate,isWood} from '../voxel/bodies.js';
import {createSim} from '../voxel/sim.js';
import {createChunkRenderer} from '../voxel/mesh.js';
import {raycast} from '../voxel/raycast.js';
import {createVoxelBody} from '../voxel/collide.js';
import {ELEMENTS} from '../voxel/chem/elements.js';
import {buildValley,voxelSize,createPack,createCrucible,createShaper,LAYOUT,GROUND,HANDFUL,RECIPES} from '../pixel-valley.js';
import {BLOCK,buildable,connected,stats,melting,burning,trim,layOut,wear,cellAt} from '../voxel/objects.js';
import {POUCH_PAGE} from '../assets/voxel-made.js';
import {clamp} from '../lib/math.js';
import {ASSETS} from '../assets/index.js';
import * as mats from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';

const EYE=1.6,REACH=3.5,SPARKS=260,STATION_REACH=3.6;
// what the walker and thrown handfuls run into: the middle of each thing and half its size (the walker's own width included), and its height
const SOLIDS=[{p:LAYOUT.bench,hw:1,hd:0.6,h:0.9},{p:LAYOUT.table,hw:0.36,hd:2.15,h:2.7},{p:LAYOUT.crucible,hw:0.82,hd:0.58,h:0.8},{p:LAYOUT.shaper,hw:0.62,hd:0.52,h:0.75}];
const SOUND={stone:'voxelStone',gravel:'voxelStone',wood:'voxelWood',ember:'voxelWood',leaf:'voxelLeaf',sand:'voxelSand',wetSand:'voxelSand',ash:'voxelSand',water:'voxelSplash',mud:'voxelSplat'};
const soundOf=id=>{
  const m=MATERIALS[id];
  return SOUND[m.name]||(m.phase==='liquid'?'voxelSplash':m.phase==='powder'?'voxelSand':m.phase==='gas'?'voxelHiss':
    m.bondType==='metallic'||m.bondType==='network'||m.bondType==='ionic'?'voxelStone':'voxelDirt');
};
const supplyLabel=name=>name==='firewood'?'Firewood':MATERIALS[MAT[name]].label;
const supplyColor=name=>name==='firewood'?0xd9692a:MATERIALS[MAT[name]]?.color??0x888888;

function buildPixelWorld({group,scene,cam,o,A,finish,onClear,seed}){
  const rng=mulberry32((seed>>>0||1)^0x5eed);
  const vs=voxelSize({low:!!o.low,high:!!o.ao,search:typeof location==='undefined'?'':location.search});
  const G=buildValley(vs,seed),sim=createSim(G,{seed,budget:o.low?6000:o.ao?12000:9000}),body=createVoxelBody(G),pack=createPack();
  cam.fov=72;cam.near=0.05;cam.far=90;
  // what comes loose in one piece, and what is thrown (furniture and the valley's edge stop them too)
  const bodies=createBodies(G,{seed,max:o.low?6:10,maxVoxels:o.low?12000:40000,
    extra:(x,y,z)=>SOLIDS.some(s=>Math.abs(x-s.p.x)<s.hw-0.25&&Math.abs(z-s.p.z)<s.hd-0.25&&y<GROUND+s.h)});
  const pieces=new Map();   // falling body -> its mesh
  const prevBg=scene.background,prevFog=scene.fog;
  scene.background=new THREE.Color(0x93c6ee);scene.fog=new THREE.Fog(0x93c6ee,22,60);
  const chunks=createChunkRenderer(G,group);chunks.all();
  group.add(new THREE.HemisphereLight(0xd4e9ff,0x9a8260,1.45));
  const sun=new THREE.DirectionalLight(0xfff0cc,1.9);sun.position.set(7,14,5);group.add(sun);
  const bounce=new THREE.DirectionalLight(0xcfe0ff,0.85);bounce.position.set(-8,5,-6);group.add(bounce);   // so the walls facing away from the sun are not black
  const fireLight=new THREE.PointLight(0xff7a22,7,4.5,2);fireLight.position.set(LAYOUT.forge.x,GROUND+0.9,LAYOUT.forge.z);group.add(fireLight);
  const doorLamp=new THREE.PointLight(0xffc56a,5,5,2);doorLamp.position.set(LAYOUT.exit.x,GROUND+2.1,LAYOUT.exit.z+0.6);group.add(doorLamp);

  const bench=ASSETS['voxel-workbench'].build();bench.position.set(LAYOUT.bench.x,GROUND,LAYOUT.bench.z);group.add(bench);
  const table=ASSETS['voxel-element-table'].build();table.position.set(LAYOUT.table.x,GROUND,LAYOUT.table.z);table.rotation.y=-Math.PI/2;group.add(table);
  const pot=ASSETS['voxel-crucible'].build();pot.position.set(LAYOUT.crucible.x,GROUND,LAYOUT.crucible.z);group.add(pot);
  const shapeBench=ASSETS['voxel-shaping-bench'].build();shapeBench.position.set(LAYOUT.shaper.x,GROUND,LAYOUT.shaper.z);group.add(shapeBench);
  const crucible=createCrucible(),shaper=createShaper(),eyeV=new THREE.Vector3(),lookV=new THREE.Vector3();
  // what is in your hands
  const hand=new THREE.Group(),heap=ASSETS['voxel-handful'].build(),wield=ASSETS['voxel-object'].build(),tray=ASSETS['voxel-pouch'].build();
  heap.position.set(0.2,-0.2,-0.42);heap.rotation.set(0.25,0.5,0);wield.position.set(0.25,-0.26,-0.5);
  tray.position.set(0,-0.108,-0.4);tray.rotation.x=-0.22;
  hand.add(heap,wield,tray);wield.visible=tray.visible=false;group.add(hand);
  const thrownModel=ASSETS['voxel-object'].build();thrownModel.visible=false;group.add(thrownModel);
  // the voxel you are aiming at
  const aimBox=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0.45}));
  aimBox.visible=false;group.add(aimBox);
  // chips and thrown handfuls
  const bitSize=Math.max(0.07,vs*0.75);
  const bits=new THREE.InstancedMesh(new THREE.BoxGeometry(bitSize,bitSize,bitSize),mats.stone({unique:true,color:0xffffff,emissive:0x1a1a1a}),SPARKS);
  bits.count=0;bits.frustumCulled=false;group.add(bits);
  const flying=[],mtx=new THREE.Matrix4(),tint=new THREE.Color();

  const earned=new Set();
  const walls=b=>{
    body.collide(b);
    b.x=Math.max(-11.6,Math.min(11.6,b.x));b.z=Math.max(-11.6,Math.min(11.6,b.z));
    for(const s of SOLIDS){
      const dx=b.x-s.p.x,dz=b.z-s.p.z,px=s.hw-Math.abs(dx),pz=s.hd-Math.abs(dz);
      if(px>0&&pz>0){if(px<pz)b.x+=Math.sign(dx||1)*px;else b.z+=Math.sign(dz||1)*pz}
    }
  };
  const S={yaw:0,pitch:-0.12,t:0,in:0,fade:0,seed,bloom:0.12,hand,pack,G,sim,chunks,vs,earned,flying,
    crucible,table,pot,shaper,shapeBench,thrown:null,drip:{},pouch:{open:false,cursor:0,locked:false},
    target:null,was:{},swingT:0,throwT:0,bodies,pieces,cutT:0,thudT:0,dmg:0,last:null,pick:0,benchOff:false,atBench:false,atShape:false,swung:0,heatT:0,burnT:0,flameT:0,crackleT:0,soundT:0};
  const walker=createRoomWalker({o,eye:EYE,x:LAYOUT.spawn.x,z:LAYOUT.spawn.z,snap:0.25,collide:walls,
    groundAt:(x,z)=>body.groundAt(x,z,walker.b.y,walker.b.vy>0),
    ceilingAt:(x,z)=>body.ceilingAt(x,z,walker.b.y),
    speedMul:()=>body.depth(walker.b)>0.3?0.6:1});
  walker.b.y=body.groundAt(LAYOUT.spawn.x,LAYOUT.spawn.z,GROUND+1);
  S.walker=walker;
  // nothing is set down inside the player
  bodies.avoid=(x,y,z)=>inMe(x,y,z);

  const look=()=>[Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch)];
  const eyeAt=()=>[walker.b.x,walker.b.y+EYE-crouchOffset(walker.b,EYE),walker.b.z];
  const chip=(p,id,n,push=1.6)=>{
    for(let i=0;i<n&&flying.length<SPARKS;i++)flying.push({p:p.slice(),v:[(rng()-0.5)*push,rng()*push,(rng()-0.5)*push],life:0.35+rng()*0.3,color:MATERIALS[id].color,place:null});
  };
  const ahead=(d,drop=0)=>eyeAt().map((v,k)=>v+look()[k]*d-(k===1?drop:0));
  // what an object in the pack does: worked out from its blocks, and again only when some are gone
  const known=new WeakMap();
  const statsOf=o=>{let s=known.get(o);if(!s||s.blocks!==o.cells.size){s=stats(o.cells);known.set(o,s)}return s};
  const held=()=>pack.holding;
  S.statsOf=statsOf;
  S.aim=()=>raycast(G,eyeAt(),look(),held()?statsOf(held()).reach:REACH);
  // the cell of the chart, the part of the crucible or of the shaping bench under the crosshair, unless the ground is in the way
  const station=()=>{
    const from=eyeAt(),d=look();
    eyeV.set(...from);lookV.set(...d);
    const t=table.userData.pick(eyeV,lookV),c=pot.userData.pick(eyeV,lookV),h=shapeBench.userData.pick(eyeV,lookV,shaper.cells);
    if(h)h.shape=true;
    let best=null;
    for(const hit of [t,c,h])if(hit&&(!best||hit.dist<best.dist))best=hit;
    return best&&best.dist<STATION_REACH&&!raycast(G,from,d,best.dist-0.05)?best:null;
  };
  S.station=station;
  S.aimed=()=>!!S.target;   // the crosshair lights on something usable (rooms.js)
  const use=at=>{
    const point=ahead(at.dist-0.1);
    if(at.z){
      const name=ELEMENT_MATERIAL[ELEMENTS[at.z-1].symbol];
      pack.add(name,1);pack.choose('m:'+name);
      o.snd(soundOf(MAT[name]));chip(point,MAT[name],5,0.8);
    }else if(at.id==='pot'){
      const name=pack.selected;
      if(!crucible.add(pack)){o.snd('voxelStone');return}
      const id=MAT[name==='firewood'?'wood':name];
      o.snd(soundOf(id));chip([LAYOUT.crucible.x,GROUND+0.85,LAYOUT.crucible.z+0.12],id,8,1.2);
    }else if(at.id==='fuse'){
      const r=crucible.fuse(pack);
      if(!r){o.snd('voxelStone');return}
      pack.choose('m:'+r.name);
      o.snd('voxelCraft');o.snd('voxelHiss');o.rumble?.(220,0.5,0.4);
      chip([LAYOUT.crucible.x,GROUND+0.85,LAYOUT.crucible.z+0.12],r.id,26,2.2);
      if(!r.known&&!r.mix)earned.add('pixelNew');else if(r.known&&new Set(r.formula.match(/[A-Z][a-z]?/g)).size>1)earned.add('pixelKnown');
    }else o.snd(crucible.empty(pack)?'voxelSplinter':'voxelStone');
  };

  /* ---------- the changes to the world and the pack: carve, place, make, throw (where sharing them with other players would hook in) ---------- */
  const carve=(p,radius,power,also)=>{
    const got=G.carve(p[0],p[1],p[2],radius,power,also);pack.gather(got.counts,vs);
    if(got.total){bodies.cutter=[walker.b.x,walker.b.z];S.cutT=1.5}   // a tree felled now falls away from here
    return got;
  };
  const inMe=(x,y,z)=>{const w=G.center(x,y,z),b=walker.b;return Math.hypot(w[0]-b.x,w[2]-b.z)<0.3&&w[1]>b.y&&w[1]<b.y+1.7};
  const place=(x,y,z,id,flags)=>{
    if(!G.inBounds(x,y,z)||G.get(x,y,z)!==AIR||inMe(x,y,z))return false;
    G.set(x,y,z,id,flags,rng);return true;
  };
  const refund=(id,n)=>{if(n>0)pack.add(MATERIALS[id].name,n*vs**3/HANDFUL)};
  const send=f=>{if(flying.length<SPARKS)flying.push(f);else settleAt(f.p,f.place)};
  // voxels of one material on the wing, to fill whatever open space they land by
  const fling=(from,v,id,n,flags,spread=0.9,parts=Math.min(14,n))=>{
    for(let i=0;i<parts;i++)send({p:from.slice(),v:v.map(q=>q+(rng()-0.5)*spread),life:4,color:MATERIALS[id].color,place:{id,n:Math.floor(n/parts)+(i<n%parts?1:0),flags}});
  };
  const flagsFor=id=>THROWN|(MATERIALS[id].phase==='solid'?LOOSE:0);
  // an object coming apart where it is: its blocks become loose voxels, and what is too little for a voxel goes back to the pouch
  const scatter=(cells,at,push=2)=>{
    const {voxels,left}=layOut(cells,vs,HANDFUL),n={};
    for(const [name,h] of Object.entries(left))pack.add(name,h);
    for(const v of voxels)n[v.mat]=(n[v.mat]||0)+1;
    for(const name of new Set(cells.values())){
      const id=MAT[name];
      chip(at,id,10,push+0.6);
      if(n[name])fling(at,[0,push*0.4,0],id,n[name],flagsFor(id),push,Math.min(6,n[name]));
    }
  };
  const spill=(o,at,v)=>{
    if(!o.fill)return;
    const id=MAT[o.fill.name];
    fling(at,v,id,Math.round(o.fill.amount*HANDFUL/vs**3),THROWN);
    o.fill=null;
  };
  const breakObject=(obj,at)=>{
    const s=statsOf(obj);
    spill(obj,at,[0,0.5,0]);scatter(obj.cells,at);pack.dropObject(obj);
    o.snd(s.brittle?'voxelShatter':s.crumbles?soundOf(MAT[s.head]):'voxelSplinter');o.rumble?.(200,0.6,0.5);
  };
  const makePiece=()=>{
    const r=shaper.make(pack);
    if(!r.object){o.snd('voxelStone');return false}
    const top=[LAYOUT.shaper.x,GROUND+1,LAYOUT.shaper.z];
    o.snd('voxelCraft');o.rumble?.(120,0.4,0.3);chip(top,MAT[r.stats.head],12,2);
    // mud or sand holds no shape: it slumps off the front of the bench
    if(r.stats.crumbles)breakObject(r.object,[top[0],GROUND+0.9,LAYOUT.shaper.z+0.7]);
    else if(r.own)earned.add('pixelMaker');
    return true;
  };

  // Set an object down (or land a thrown one) as voxels: lying along the way you face, resting on the cell `base`. Returns false if it is too small
  // to make a single voxel here.
  const layDown=(obj,base,yaw=S.yaw)=>{
    const {voxels,left}=layOut(obj.cells,vs,HANDFUL);
    if(!voxels.length)return false;
    const q=((Math.round(yaw/(Math.PI/2))%4)+4)%4,[fx,fz]=[[0,-1],[1,0],[0,1],[-1,0]][q],mid=voxels.reduce((n,v)=>Math.max(n,v.z),0)>>1;
    for(const [name,h] of Object.entries(left))pack.add(name,h);
    for(const v of voxels){
      const along=v.z-mid,x=base[0]+fx*along-fz*v.x,z=base[2]+fz*along+fx*v.x,id=MAT[v.mat];
      let done=false;
      for(let up=0;up<8&&!done;up++)if((done=place(x,base[1]+v.y+up,z,id,THROWN|SETTLED)))G.loosened.push(G.idx(x,base[1]+v.y+up,z));   // the support pass decides what stays
      if(!done)refund(id,1);
    }
    return true;
  };
  const throwObject=obj=>{
    if(S.thrown)return false;
    const s=statsOf(obj),hit=raycast(G,eyeAt(),look(),2.4);
    // looking at the top of something close by: set it down there. Otherwise it flies.
    if(hit&&hit.normal[1]>0){
      if(!layDown(obj,[hit.x,hit.y+1,hit.z])){o.snd('voxelStone');return false}
      spill(obj,hit.point,[0,0.6,0]);pack.dropObject(obj);o.snd(soundOf(MAT[s.head]));
      return true;
    }
    const d=look(),speed=clamp(9-s.mass*0.25,3.5,9),from=ahead(0.6,0.15),yaw=S.yaw;
    // it tumbles end over end, as a body of its own blocks
    const blocks=[...obj.cells].map(([k,name])=>{const [x,y,z]=cellAt(k);return{x,y,z,id:MAT[name]}});
    const spin=clamp(9-s.mass*0.2,3,9),half=yaw/2;
    const body=bodies.spawn(blocks,{size:BLOCK.size,pos:from,q:[0,-Math.sin(half),0,Math.cos(half)],v:[d[0]*speed,d[1]*speed+1.4,d[2]*speed],
      w:[-Math.cos(yaw)*spin,0,-Math.sin(yaw)*spin],
      onImpact:(b,hard)=>{   // brittle things burst where they hit, and so does what holds no shape
        if(!(s.brittle||s.crumbles)||hard<2)return false;
        spill(obj,b.pos,[0,0.8,0]);scatter(obj.cells,b.pos,2.6);o.snd(s.brittle?'voxelShatter':soundOf(MAT[s.head]));S.thrown=null;
        return true;
      },
      onRest:b=>land(b,yaw)});
    S.thrown={obj,body};
    pack.dropObject(obj);o.snd('voxelThrow');
    return true;
  };
  // a thrown thing has come to rest: it lies there whole, along the way it was pointing
  const land=(b,yaw)=>{
    const {obj}=S.thrown,st=statsOf(obj),m=matrixOf(b.q),p=b.pos;
    S.thrown=null;
    spill(obj,p,[0,0.8,0]);
    const long=rotate(m,[0,1,0]),low=Math.min(...b.pts.map(q=>p[1]+rotate(m,q)[1]));
    const heading=Math.hypot(long[0],long[2])>0.4?Math.atan2(long[0],-long[2]):yaw;
    if(!layDown(obj,G.cellOf(p[0],low+vs*0.5,p[2]),heading))scatter(obj.cells,p,1.2);
    o.snd(soundOf(MAT[st.head]));
  };
  const throwHandful=()=>{
    const name=pack.selected;
    if(!name||pack.have(name)<=0.001)return false;
    let id,count,flags;
    if(name==='firewood'){
      pack.take(name,1);id=MAT.ember;count=Math.max(2,Math.round(0.012/vs**3));flags=LOOSE|THROWN;
    }else{
      // whole voxels only, so nothing is made or lost
      id=MAT[name];count=Math.floor(Math.min(1,pack.have(name))*HANDFUL/vs**3+1e-6);
      if(!count){o.snd('voxelStone');return false}
      pack.take(name,count*vs**3/HANDFUL);flags=flagsFor(id);
    }
    const d=look();
    fling(ahead(0.45,0.15),[d[0]*6,d[1]*6+1.4,d[2]*6],id,count,flags);
    o.snd('voxelThrow');
    return true;
  };
  const throwIt=()=>held()?throwObject(held()):throwHandful();

  /* ---------- a hollow thing and a liquid ---------- */
  const scoop=(obj,hit)=>{
    const want=Math.max(1,Math.floor(statsOf(obj).holds*BLOCK.handfuls*HANDFUL/vs**3+1e-6)),c=hit.point.map((v,k)=>v-hit.normal[k]*0.08),found=[];
    G.ball(c[0],c[1],c[2],0.6,(x,y,z,d)=>{if(G.get(x,y,z)===hit.id)found.push([d,x,y,z])});
    found.sort((a,b)=>b[2]-a[2]||a[0]-b[0]);   // skim from the top
    let n=0;
    for(const [,x,y,z] of found){if(n>=want)break;G.set(x,y,z,AIR);n++}
    if(!n)return false;
    obj.fill={name:MATERIALS[hit.id].name,amount:n*vs**3/HANDFUL};
    o.snd('voxelSplash');chip(hit.point,hit.id,8,1.2);
    return true;
  };

  /* ---------- breaking ---------- */
  const swing=()=>{
    const obj=held(),st=obj?statsOf(obj):null,hit=S.aim();
    if(!hit)return;
    const m=MATERIALS[hit.id];
    if(m.hardness===Infinity){o.snd('voxelStone');return}
    const same=S.last&&S.last.id===hit.id&&Math.hypot(hit.point[0]-S.last.p[0],hit.point[1]-S.last.p[1],hit.point[2]-S.last.p[2])<0.4;
    S.dmg=(same?S.dmg:0)+(st?st.power:1);S.last={p:hit.point,id:hit.id};
    const got=carve(hit.point.map((v,k)=>v-hit.normal[k]*0.08),st?st.radius:0.22,S.dmg,[hit.x,hit.y,hit.z]);
    o.snd(soundOf(hit.id));
    chip(hit.point,hit.id,got.total?Math.min(14,3+got.total):3);
    if(got.total){S.dmg=0;S.swung++}
    // what you swing wears: metal rings and lasts, brittle things give way after a few blows
    if(obj&&m.phase!=='liquid'){
      if(MATERIALS[MAT[st.head]].bondType==='metallic')o.snd('voxelClink');
      if(--obj.hits<=0)breakObject(obj,ahead(0.8,0.2));
      else{   // trimmings that carry nothing chip off one at a time
        const off=wear(obj,st);
        if(off.size){scatter(off,ahead(0.8,0.2),1);o.snd('voxelSplinter')}
      }
    }
  };

  /* ---------- heat and water on the thing in your hand ---------- */
  // the hottest thing near a point: fires and the forge bed by distance, hot voxels likewise
  const heatAt=p=>{
    let T=AMBIENT;
    G.ball(p[0],p[1],p[2],1.1,(x,y,z,d)=>{
      const i=G.idx(x,y,z),id=G.ids[i];
      if(!id)return;
      const h=MATERIALS[id].heat??(G.temp[i]>100?G.temp[i]:0),t=AMBIENT+(h-AMBIENT)*clamp(1-(d-0.25)/0.85,0,1);
      if(h&&t>T)T=t;
    });
    return T;
  };
  S.heatAt=heatAt;
  const tipOf=obj=>ahead(0.45+statsOf(obj).height*0.07,0.15);
  const shed=(obj,at)=>{
    const off=trim(obj.cells);
    if(off.size)scatter(off,at,0.8);
    if(!obj.cells.size)pack.dropObject(obj);else obj.hits=Math.min(obj.hits,Math.max(1,statsOf(obj).hits));
  };
  const temper=dt=>{
    const obj=held();
    S.heatT-=dt;
    if(!obj||S.heatT>0)return;
    S.heatT=0.3;
    const tip=tipOf(obj),there=G.get(...G.cellOf(...tip));
    if(there&&MATERIALS[there].name==='water'&&obj.burning){obj.burning=false;o.snd('voxelHiss')}
    const T=heatAt(tip),st=statsOf(obj);
    if(!obj.burning&&st.flammable&&T>=450){obj.burning=true;o.snd('voxelCrackle')}
    if(obj.burning){
      o.snd('voxelCrackle',{v:0.4});
      if((S.flameT-=0.3)<=0){S.flameT=0.6;const c=G.cellOf(...tip);if(G.inBounds(...c)&&G.get(...c)===AIR)G.set(...c,MAT.fire,0,rng)}
      if((S.burnT-=0.3)<=0){
        S.burnT=0.9;
        const gone=burning(obj.cells);
        if(!gone)obj.burning=false;else{obj.cells.delete(gone.k);chip(tip,MAT.ash,4,0.6);shed(obj,tip)}
      }
    }
    const soft=melting(obj.cells,T);
    if(soft&&obj.cells.size){
      const id=MAT[soft.into];
      obj.cells.delete(soft.k);chip(tip,id,6,0.6);o.snd('voxelHiss');
      // drips gather until there is enough for a voxel
      S.drip[soft.into]=(S.drip[soft.into]||0)+BLOCK.handfuls;
      const n=Math.floor(S.drip[soft.into]*HANDFUL/vs**3+1e-6);
      if(n){S.drip[soft.into]-=n*vs**3/HANDFUL;fling(tip,[0,0,0],id,n,MATERIALS[id].phase==='gas'?0:THROWN,0.3,1)}
      shed(obj,tip);
    }
  };

  // a flying piece has landed in front of something: fill the nearest open voxels with what it carried
  const settleAt=(p,{id,n,flags})=>{
    const [cx,cy,cz]=G.cellOf(...p);
    for(let r=0;r<5&&n>0;r++)for(let dy=-Math.min(r,1);dy<=r&&n>0;dy++)for(let dz=-r;dz<=r&&n>0;dz++)for(let dx=-r;dx<=r&&n>0;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz),dy)===r&&place(cx+dx,cy+dy,cz+dz,id,flags))n--;
    }
    refund(id,n);
    if(S.soundT<=0){o.snd(soundOf(id));S.soundT=0.09}
  };
  // has a flying thing at q run into the ground, a fixture or the edge of the valley?
  const struck=q=>{
    const id=G.get(...G.cellOf(...q));
    return Math.abs(q[0])>11.9||Math.abs(q[2])>11.9||q[1]<0.1||SOLIDS.some(s=>Math.abs(q[0]-s.p.x)<s.hw-0.25&&Math.abs(q[2]-s.p.z)<s.hd-0.25&&q[1]<GROUND+s.h)
      ||id!==AIR&&MATERIALS[id].phase!=='gas';
  };
  // move a flying handful; true when it has arrived
  const soar=(f,dt,solid)=>{
    f.life-=dt;
    const steps=solid?Math.max(1,Math.ceil(Math.hypot(...f.v)*dt/(vs*0.6))):1,h=dt/steps;
    if(f.life<=0)return true;
    for(let s=0;s<steps;s++){
      f.v[1]-=9.8*h;
      const q=[f.p[0]+f.v[0]*h,f.p[1]+f.v[1]*h,f.p[2]+f.v[2]*h];
      if(solid&&struck(q))return true;
      f.p=q;
    }
    return false;
  };
  const fly=dt=>{
    // pieces may be added while this runs (a spill): walk only the ones that were here
    for(let i=flying.length-1;i>=0;i--){
      const f=flying[i];
      if(!soar(f,dt,f.place))continue;
      flying.splice(i,1);
      if(f.place)settleAt(f.p,f.place);
    }
    bits.count=flying.length;
    flying.forEach((f,i)=>{mtx.makeTranslation(...f.p);bits.setMatrixAt(i,mtx);bits.setColorAt(i,tint.setHex(f.color))});
    bits.instanceMatrix.needsUpdate=true;if(bits.instanceColor)bits.instanceColor.needsUpdate=true;
  };

  /* ---------- pieces in the air ---------- */
  const heft=mass=>clamp(Math.log10(mass+1)/3.3,0.1,1);
  const fallSound={fiber:'voxelCreak',interlocked:'voxelStone',welded:'voxelClink',soft:'voxelClink',fused:'voxelClink',crystal:'voxelStone'};
  const fell=dt=>{
    S.cutT-=dt;if(S.cutT<=0)bodies.cutter=null;
    bodies.step(dt);
    const b=walker.b;
    if(!A.watching){const [dx,dz]=bodies.pushOut(b.x,b.y,b.z);b.x+=dx;b.z+=dz}
    for(const e of bodies.events.splice(0)){
      const thrown=e.body.kind==='object',v=heft(e.mass);
      if(e.type==='fall')o.snd(fallSound[e.material.grip]||'voxelDirt',{v});
      else if(e.type==='impact'&&S.thudT<=0){
        S.thudT=0.15;
        if(thrown)o.snd(soundOf(MAT[e.material.name]));
        else{o.snd('voxelThud',{v:v*clamp(e.speed/5,0.4,1)});o.rumble?.(160,v*0.7,v*0.5)}
        chip(e.point,MAT[e.material.name],Math.min(12,2+Math.round(e.speed)),1.4);
      }else if(e.type==='shatter'){o.snd('voxelShatter');chip(e.point,MAT[e.material.name],20,2.6)}
      else if(e.type==='rest'&&!thrown){
        if(e.broken){o.snd('voxelSplinter');chip(e.point,MAT[e.material.name],10,1.8)}
        if(e.body.cut&&isWood(e.body)&&e.mass>150)earned.add('pixelTimber');
      }
    }
    // one mesh for each piece, carried along with it
    const live=new Set(bodies.list);
    for(const [body,node] of pieces)if(!live.has(body)){node.userData.drop?.();pieces.delete(body)}
    let thrownShown=false;
    for(const body of bodies.list){
      const m=matrixOf(body.q);
      if(body.kind==='object'){
        if(S.thrown?.body!==body)continue;
        thrownShown=true;
        thrownModel.userData.fill(S.thrown.obj.cells,{size:BLOCK.size,grip:false,burning:S.thrown.obj.burning});
        const at=rotate(m,[5*BLOCK.size-body.local[0],-body.local[1],5*BLOCK.size-body.local[2]]);
        thrownModel.position.set(body.pos[0]+at[0],body.pos[1]+at[1],body.pos[2]+at[2]);thrownModel.quaternion.set(...body.q);
        continue;
      }
      let node=pieces.get(body);
      if(!node){node=chunks.piece(body.voxels);pieces.set(body,node);group.add(node)}
      const at=rotate(m,[G.ox-body.com[0],G.oy-body.com[1],G.oz-body.com[2]]);
      node.position.set(body.pos[0]+at[0],body.pos[1]+at[1],body.pos[2]+at[2]);node.quaternion.set(...body.q);
    }
    thrownModel.visible=thrownShown;
  };

  /* ---------- the pouch ---------- */
  const openPouch=()=>{
    const list=pack.entries();
    if(!list.length){o.snd('voxelStone');return false}
    // the cursor starts on what you had before this, so opening and confirming swaps back to it
    let at=list.findIndex(e=>e.key===pack.previous);
    if(at<0)at=Math.max(0,list.findIndex(e=>e.key===pack.current()));
    Object.assign(S.pouch,{open:true,cursor:at,locked:typeof document!=='undefined'&&!!document.pointerLockElement});
    o.snd('voxelPouch');
    return true;
  };
  const closePouch=()=>{if(S.pouch.open){S.pouch.open=false;o.snd('voxelPouch')}};
  const movePouch=d=>{const n=pack.entries().length;if(n&&d){S.pouch.cursor=((S.pouch.cursor+d)%n+n)%n;o.snd('voxelPlace')}};
  const takeFromPouch=()=>{
    const e=pack.entries()[S.pouch.cursor];
    if(e)pack.choose(e.key);
    closePouch();
    return!!e;
  };
  const amountText=a=>a>=10?String(Math.floor(a)):(Math.ceil(a*10-1e-6)/10).toFixed(1);
  const showPouch=()=>{
    tray.visible=S.pouch.open&&!A.watching;
    if(!tray.visible)return;
    const list=pack.entries(),page=Math.floor(Math.min(S.pouch.cursor,list.length-1)/POUCH_PAGE);
    tray.scale.setScalar(0.92*Math.min(1,(cam.aspect||1.6)/1.25));
    tray.userData.show({page,pages:Math.ceil(list.length/POUCH_PAGE),cursor:S.pouch.cursor-page*POUCH_PAGE,
      items:list.slice(page*POUCH_PAGE,(page+1)*POUCH_PAGE).map(e=>{
        if(e.object){const s=statsOf(e.object);return{name:s.label,cells:e.object.cells,sub:'TOUGH '+e.object.hits,liquid:liquidOf(e.object)}}
        if(!e.name)return{name:'Hands',color:0,heap:0,amount:''};
        return{name:supplyLabel(e.name),color:supplyColor(e.name),amount:'X'+amountText(e.amount),heap:Math.min(1,0.2+e.amount/(e.name==='firewood'?8:10))};
      })});
  };
  const liquidOf=obj=>{
    if(!obj.fill)return null;
    return{color:MATERIALS[MAT[obj.fill.name]].color,part:Math.min(1,obj.fill.amount/(statsOf(obj).holds*BLOCK.handfuls||1))};
  };

  /* ---------- stations ---------- */
  const facing=(p,range,min)=>{
    const dx=p.x-walker.b.x,dz=p.z-walker.b.z,d=Math.hypot(dx,dz);
    return d<range&&(d<0.3||(dx*Math.sin(S.yaw)-dz*Math.cos(S.yaw))/d>min);
  };
  const craft=i=>{
    const r=RECIPES[i];
    if(!r)return false;
    S.pick=i;
    if(!pack.craft(r)){o.snd('voxelStone');return false}
    o.snd('voxelCraft');o.rumble?.(120,0.4,0.3);
    chip([LAYOUT.bench.x,GROUND+1,LAYOUT.bench.z],MAT.wood,12,2);
    if(r.id==='club')earned.add('pixelClub');
    return true;
  };
  const board=()=>{
    const touch=o.inputDevice?.()==='touch';
    bench.userData.show({rows:RECIPES.map(r=>({name:r.name,cost:r.needs.wood||1,can:pack.can(r)})),selected:S.atBench?S.pick:-1,
      lines:touch?['TAP USE: MAKE']:[`${o.control('press')}: MAKE  ${o.control('navigate')}: PICK`,`${o.control('alternate')}: THROW  ${o.control('tool')}: POUCH`]});
  };
  const showShaper=()=>{
    const touch=o.inputDevice?.()==='touch',name=pack.selected,can=buildable(name)&&pack.have(name)>=BLOCK.handfuls-1e-9;
    const s=shaper.cells.size?shaper.stats():null;
    shapeBench.userData.show({cells:shaper.cells,aim:S.target?.shape?S.target:null,
      hand:name?{name:supplyLabel(name),color:supplyColor(name),amount:Math.floor(pack.have(name)/BLOCK.handfuls+1e-6),can}:null,
      stats:s&&{blocks:s.blocks,label:s.label,mass:s.mass,power:s.power,hits:s.hits,holds:s.holds,pieces:!connected(shaper.cells)},
      lines:[touch?'PLACE: ADD  USE: TAKE':`${o.control('alternate')}:ADD ${o.control('press')}:TAKE ${o.control('navigate')}:TURN`.toUpperCase()]});
  };
  const shapePress=at=>{
    if(at.id==='cell'){
      if(at.remove==null)return;
      shaper.remove(pack,at.remove);o.snd('voxelPlace');
    }else if(at.id==='pad'){
      if(at.pad==='make')makePiece();
      else if(at.pad==='clear')o.snd(shaper.clear(pack)?'voxelSplinter':'voxelStone');
      else o.snd(shaper.fill(pack,at.pad)?'voxelCraft':'voxelStone');
    }
  };
  const addBlock=at=>{
    if(at?.id!=='cell')return false;
    if(!shaper.put(pack,at.place)){o.snd('voxelStone');return false}
    o.snd('voxelPlace');return true;
  };
  // touch screens get buttons for the actions that have no button of their own, for the pouch, and for the benches
  const touchButtons=()=>{
    if(o.inputDevice?.()!=='touch')return'';
    const btn=(n,label)=>`<button type="button" data-room-choice="${n}" style="display:inline-block;margin:0 5px">${label}</button>`;
    const row=list=>`<div style="margin-top:6px">${list.join('')}</div>`;
    if(S.pouch.open)return row([btn(10,'◀'),btn(11,'▶'),btn(12,'Take'),btn(13,'Close')]);
    const out=[];
    if(held()||pack.selected)out.push(btn(0,held()?'Throw':S.target?.shape?'Place':'Throw'));
    if(pack.entries().length)out.push(btn(1,'Pouch'));
    if(S.atBench)out.push(...RECIPES.map((r,i)=>btn(2+i,r.name)));
    return row(out)+(S.atShape&&shaper.cells.size?row(['⟲','⟳','⤒','⤓'].map((l,i)=>btn(20+i,l))):'');
  };
  S.choose=n=>{
    if(n===0)return S.target?.shape?addBlock(S.target):throwIt();
    if(n===1)return openPouch();
    if(n===10||n===11){movePouch(n===10?-1:1);return true}
    if(n===12)return takeFromPouch();
    if(n===13){closePouch();return true}
    if(n>=20)return shaper.turn(['left','right','up','down'][n-20]);
    return craft(n-2);
  };
  // the open pouch takes the arrows and D-pad; so do the two benches while you face them
  S.controlMode=()=>o.inputDevice?.()==='touch'?'walk':S.pouch.open?'table':S.atBench||S.atShape?'choice':'walk';

  /* ---------- a frame ---------- */
  const step=dt=>{
    sim.update(dt);
    for(const e of sim.events){
      if((e.rule==='mud'||e.rule==='mudGrass')&&(e.aFlags&THROWN))earned.add('pixelMud');
      else if((e.rule==='douse'||e.rule==='quench'||e.rule==='chill')&&S.soundT<=0){o.snd('voxelHiss');S.soundT=0.3}
      else if(e.rule==='phase'){
        const from=MATERIALS[e.from],to=MATERIALS[e.to];
        if(from.bondType==='metallic'&&from.phase!=='liquid'&&to.phase==='liquid')earned.add('pixelMelt');
        if(S.soundT<=0&&(to.phase==='gas'||from.glow!==to.glow)){o.snd('voxelHiss');S.soundT=0.5}
      }
    }
    sim.events.length=0;
    temper(dt);
    fell(dt);S.thudT-=dt;
    if(sim.burning>0){S.crackleT-=dt;if(S.crackleT<=0){S.crackleT=0.4;o.snd('voxelCrackle',{v:Math.min(1,0.35+sim.burning/80)})}}
    fly(dt);
  };
  S.update=(dt,input)=>{
    S.t+=dt;S.soundT-=dt;
    const b=walker.b;
    if(!A.watching){
      const press=!!input.press,alt=!!input.alternate,tool=!!input.tool,back=!!input.back,w=S.was;
      const hit=(name,now)=>{const edge=now&&!w[name];w[name]=now;return edge};
      const pressed=hit('press',press),alted=hit('alt',alt),tooled=hit('tool',tool),backed=hit('back',back);
      const left=hit('left',!!input.navLeft),right=hit('right',!!input.navRight),up=hit('up',!!input.navUp),down=hit('down',!!input.navDown);
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      walker.step(dt,input,S.yaw);
      if(body.buried(b))b.y+=dt*2.5;   // climb out of whatever landed on you
      const near=facing(LAYOUT.bench,1.9,0.45);
      if(!near&&!facing(LAYOUT.bench,2.3,-1))S.benchOff=false;
      S.atShape=facing(LAYOUT.shaper,1.9,0.55);
      if(backed&&!S.pouch.open&&S.atBench)S.benchOff=true;
      S.atBench=near&&!S.benchOff&&!S.atShape;
      S.swingT-=dt;S.throwT-=dt;
      // releasing the mouse (Esc) also puts the pouch away
      const locked=typeof document!=='undefined'&&!!document.pointerLockElement;
      if(S.pouch.open&&S.pouch.locked&&!locked)closePouch();
      S.pouch.locked=locked;
      const at=station();
      S.target=at;
      if(S.pouch.open){
        movePouch((right?1:0)-(left?1:0)+((down?1:0)-(up?1:0))*3);
        if(backed)closePouch();else if(pressed||tooled){takeFromPouch();S.crafting=true}
      }else{
        if(S.atShape){const way=left?'left':right?'right':up?'up':down?'down':null;if(way&&shaper.turn(way))o.snd('voxelPlace')}
        else if(S.atBench){const nav=(right||down?1:0)-(left||up?1:0);if(nav)S.pick=(S.pick+nav+RECIPES.length)%RECIPES.length}
        if(pressed&&facing({x:LAYOUT.exit.x,z:LAYOUT.exit.z},1.7,0.4)){
          finish({k:'leave',why:'pixelWorld',achieve:[...earned]});return;
        }
        const obj=held(),aim=pressed&&!at&&obj?S.aim():null;
        if(pressed&&at){if(at.shape)shapePress(at);else use(at);S.swingT=0.5;S.crafting=true}
        else if(pressed&&S.atBench){craft(S.pick);S.swingT=0.5;S.crafting=true}
        else if(pressed&&obj?.fill){spill(obj,ahead(0.6,0.15),look().map(v=>v*3.5));o.snd('voxelSplash');S.swingT=0.4;S.crafting=true}
        else if(aim&&statsOf(obj).holds&&MATERIALS[aim.id].phase==='liquid'){scoop(obj,aim);S.swingT=0.4;S.crafting=true}
        if(press&&!S.crafting&&S.swingT<=0){swing();S.swingT=held()?statsOf(held()).swing:0.28}
        if(at?.shape){if(alted)addBlock(at)}
        else if(alted||alt&&!held()&&S.throwT<=0&&!S.atShape){throwIt();S.throwT=0.4}
        if(tooled)openPouch();
      }
      if(!press)S.crafting=false;
    }
    step(dt);
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':touchButtons());
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    chunks.update(o.low?4:6,cam.position);
    board();
    // in your hands: the made thing, or the heap of what is selected; the open pouch hides both
    const obj=held(),sel=pack.selected,amount=sel?pack.have(sel)/(sel==='firewood'?6:8):0;
    heap.userData.fill(supplyColor(sel),sel&&pack.have(sel)>0.001?Math.min(1,0.08+amount):0);
    heap.visible=!obj&&!S.pouch.open;
    wield.visible=!!obj&&!S.pouch.open;
    const kick=Math.max(0,S.swingT)*1.6;
    if(obj){
      wield.userData.fill(obj.cells,{burning:obj.burning,liquid:liquidOf(obj)});wield.userData.pose(S.t);
      const flat=statsOf(obj).holds;
      wield.rotation.set(flat?0.25:-0.45-Math.min(0.9,kick),flat?0.6:0.45,flat?0:-0.3);
    }
    hand.position.copy(cam.position);hand.quaternion.setFromEuler(cam.rotation);
    hand.visible=!A.watching;
    showPouch();
    if(A.watching)S.target=null;
    const at=S.target;
    showShaper();
    table.userData.show({aim:at?.z||0});
    const made=crucible.result;
    pot.userData.show({formula:crucible.formula(),hand:sel?supplyLabel(sel)+' x'+Math.floor(pack.have(sel)+1e-6):'',aim:at?.id||null,
      result:made?{label:made.label,formula:made.formula,bond:made.bond,known:made.known,mix:made.mix}:null});
    const last=crucible.held[crucible.held.length-1];
    pot.userData.fill(made?made.color:last?supplyColor(last):0,made?0.6:Math.min(1,crucible.held.length/8));
    const hit=A.watching||at||S.pouch.open?null:S.aim();
    aimBox.visible=!!hit&&MATERIALS[hit.id].hardness!==Infinity;
    if(aimBox.visible){aimBox.position.set(...G.center(hit.x,hit.y,hit.z));aimBox.scale.setScalar(Math.max(vs,0.16)*1.06)}
  };
  // spectating: the watcher gets the player's spot and view. TODO: world edits are not sent yet (docs/voxel.md).
  S.snap=()=>({x:walker.b.x,z:walker.b.z,y:walker.b.y,yw:+S.yaw.toFixed(3),pt:+S.pitch.toFixed(3),sd:S.seed});
  S.apply=q=>{
    if(Number.isFinite(q.x)&&Number.isFinite(q.z))walker.watch(0.1,q.x,q.z,Math.max(0,Math.min(10,q.y||0)));
    if(Number.isFinite(q.yw))S.yaw=q.yw;if(Number.isFinite(q.pt))S.pitch=q.pt;
  };
  onClear(()=>{for(const node of pieces.values())node.userData.drop();pieces.clear();chunks.dispose();bits.dispose();heap.children[0].dispose?.();scene.background=prevBg;scene.fog=prevFog});
  return S;
}

const ACH=[
  {id:'pixelMud',title:'Mud Pie',desc:'Made mud by throwing water on dirt'},
  {id:'pixelClub',title:'Whittled',desc:'Crafted a club from wood you broke off'},
  {id:'pixelMelt',title:'Running Metal',desc:'Got a metal hot enough to flow'},
  {id:'pixelKnown',title:'By the Book',desc:'Fused elements into something with a name of its own'},
  {id:'pixelNew',title:'Uncharted',desc:'Fused something the textbooks had to guess at'},
  {id:'pixelMaker',title:'One of a Kind',desc:'Made something nobody drew up for you'},
  {id:'pixelTimber',title:'Timber',desc:'Brought a whole tree down'},
];
const OWN=new Set(ACH.map(a=>a.id));

export default {
  id:'pixelWorld',name:'a valley made of tiny blocks',look:'pixel',
  ownLeave:true,
  fadeIn:0.9,
  mobs:[],
  achievements:ACH,
  // what was earned inside comes along with the walk out
  ended:(res,ctx)=>{
    if(ctx.archiving())return;
    for(const id of Array.isArray(res.achieve)?res.achieve:[])if(OWN.has(id))ctx.achieve(id);
  },
  build:ctx=>buildPixelWorld(ctx),
};
