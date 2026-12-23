// Door room: the Pixelated World Engine. A valley made entirely of voxels (engine: src/voxel/, world and recipes: src/pixel-valley.js) that can be
// dug, carried, thrown and built with. Interact breaks what you aim at (hold to keep at it), Alternate throws a handful, Tool opens the pouch,
// the workbench turns wood into things and the forge runs far hotter than a wood fire. What breaks depends on what you hit it with (voxel/tools.js).
// The shaping bench also wraps a shape in clay (voxel/mold.js): fire that in heat, Interact on molten glass or metal to fill it, Interact again to
// knock the casting out. At the shaping bench Alternate adds a block, Interact takes
// one and the arrows turn the piece; MAKE turns it into an object that is held, swung, poured from, thrown or set down (src/voxel/objects.js). On the chart of the elements, Interact on a cell takes a
// handful; Interact on the crucible puts a handful in, and its slate has FUSE and EMPTY to Interact with. No hints: the only words are on the things
// themselves. Walk up to the far door and press Interact to leave.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {MATERIALS,MAT,AIR,ELEMENT_MATERIAL,AMBIENT} from '../voxel/materials.js';
import {LOOSE,THROWN} from '../voxel/grid.js';
import {createBodies,matrixOf,rotate} from '../voxel/bodies.js';
import {createShare,packObject} from '../voxel/share.js';
import {SPARKS,flagsFor,scatterOf} from '../voxel/ops.js';
import {createSim} from '../voxel/sim.js';
import {createChunkRenderer} from '../voxel/mesh.js';
import {raycast} from '../voxel/raycast.js';
import {createVoxelBody} from '../voxel/collide.js';
import {ELEMENTS} from '../voxel/chem/elements.js';
import {buildValley,voxelSize,createPack,createCrucible,createShaper,LAYOUT,GROUND,HANDFUL,RECIPES,SOLIDS} from '../pixel-valley.js';
import {BLOCK,cavity,buildable,connected,stats,melting,burning,trim,layOut,wear,cellAt,snap,makeObject,itemName} from '../voxel/objects.js';
import {biteAt,reachOf,wearOf} from '../voxel/tools.js';
import {SET_TIME,QUENCH_TIME,bake,takes,castsInto,room,fillPart,pour,strain,fillLook,knockOut,isMoldShape,quenchCracks} from '../voxel/mold.js';
import {POUCH_PAGE} from '../assets/voxel-made.js';
import {hourAt,skyAt,sunStrength} from '../voxel/daylight.js';
import {weep} from '../voxel/water.js';
import {clamp} from '../lib/math.js';
import {ASSETS} from '../assets/index.js';
import * as mats from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';

const EYE=1.6,REACH=3.5,STATION_REACH=3.6;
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
  // everyone in a shared game has the same grid, whatever their graphics setting
  const wantedSize=()=>voxelSize({low:!!o.low,high:!!o.ao,shared:!!o.roomShared?.(),search:typeof location==='undefined'?'':location.search});
  const vs=wantedSize();
  const G=buildValley(vs,seed),sim=createSim(G,{seed,budget:o.low?6000:o.ao?12000:9000}),body=createVoxelBody(G),pack=createPack();
  cam.fov=72;cam.near=0.05;cam.far=90;
  // what comes loose in one piece, and what is thrown (furniture and the valley's edge stop them too)
  const bodies=createBodies(G,{seed,max:o.low?6:10,maxVoxels:o.low?12000:40000,
    extra:(x,y,z)=>SOLIDS.some(s=>Math.abs(x-s.p.x)<s.hw-0.25&&Math.abs(z-s.p.z)<s.hd-0.25&&y<GROUND+s.h)});
  const pieces=new Map();   // falling body -> its mesh
  const prevBg=scene.background,prevFog=scene.fog;
  scene.background=new THREE.Color(0xacd2f0);scene.fog=new THREE.Fog(0xacd2f0,22,60);
  const chunks=createChunkRenderer(G,group);chunks.all();
  const sky=ASSETS['voxel-sky'].build();group.add(sky);
  const hemi=new THREE.HemisphereLight(0xd4e9ff,0x9a8260,1.45);group.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff0cc,1.9);sun.position.set(7,14,5);group.add(sun);
  const bounce=new THREE.DirectionalLight(0xcfe0ff,0.85);bounce.position.set(-8,5,-6);group.add(bounce);   // so the walls facing away from the sun are not black
  const fireLight=new THREE.PointLight(0xff7a22,7,4.5,2);fireLight.position.set(LAYOUT.forge.x,GROUND+0.9,LAYOUT.forge.z);group.add(fireLight);
  const doorLamp=new THREE.PointLight(0xffc56a,5,5,2);doorLamp.position.set(LAYOUT.exit.x,GROUND+2.1,LAYOUT.exit.z+0.6);group.add(doorLamp);
  // one more lamp, carried to whatever else glows: a melt in your hand or lying by, a fire out in the valley (always there, dark until needed)
  const glowLamp=new THREE.PointLight(0xff8a30,0,6,2);group.add(glowLamp);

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
  // the voxel you are aiming at
  const aimBox=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0.45}));
  aimBox.visible=false;group.add(aimBox);
  // chips and thrown handfuls
  const bitSize=Math.max(0.07,vs*0.75);
  const bits=new THREE.InstancedMesh(new THREE.BoxGeometry(bitSize,bitSize,bitSize),mats.stone({unique:true,color:0xffffff,emissive:0x1a1a1a}),SPARKS);
  bits.count=0;bits.frustumCulled=false;group.add(bits);
  const mtx=new THREE.Matrix4(),tint=new THREE.Color();

  const earned=new Set();
  const walls=b=>{
    body.collide(b);
    b.x=Math.max(-11.6,Math.min(11.6,b.x));b.z=Math.max(-11.6,Math.min(11.6,b.z));
    for(const s of SOLIDS){
      const dx=b.x-s.p.x,dz=b.z-s.p.z,px=s.hw-Math.abs(dx),pz=s.hd-Math.abs(dz);
      if(px>0&&pz>0){if(px<pz)b.x+=Math.sign(dx||1)*px;else b.z+=Math.sign(dz||1)*pz}
    }
  };
  const S={yaw:0,pitch:-0.12,t:0,in:0,fade:0,seed,bloom:0.12,hand,pack,G,sim,chunks,vs,earned,
    crucible,table,pot,shaper,shapeBench,drip:{},pouch:{open:false,cursor:0,locked:false},
    target:null,down:[],was:{},swingT:0,throwT:0,downId:0,bodies,pieces,thudT:0,dmg:0,last:null,pick:0,benchOff:false,atBench:false,atShape:false,swung:0,heatT:0,burnT:0,flameT:0,crackleT:0,soundT:0};
  const walker=createRoomWalker({o,eye:EYE,x:LAYOUT.spawn.x,z:LAYOUT.spawn.z,snap:0.25,collide:walls,
    groundAt:(x,z)=>body.groundAt(x,z,walker.b.y,walker.b.vy>0),
    ceilingAt:(x,z)=>body.ceilingAt(x,z,walker.b.y),
    speedMul:()=>body.depth(walker.b)>0.3?0.6:1});
  walker.b.y=body.groundAt(LAYOUT.spawn.x,LAYOUT.spawn.z,GROUND+1);
  S.walker=walker;
  S.everyonePlays=true;   // every visitor digs for themselves, whoever leads the visit (rooms.js A.choose)

  /* ---------- the world, and whoever shares it ---------- */
  // who is here: me, then the others (nothing is set down inside anyone)
  const others=()=>o.roomPeers?.()||new Map();
  const people=()=>{
    const out=A.watching?[]:[[walker.b.x,walker.b.y,walker.b.z]];
    for(const e of others().values())out.push(e.pose);
    return out;
  };
  // what comes loose in one piece, what is thrown and what is in flight all go through here; alone, this is just the world (src/voxel/share.js)
  const share=createShare({G,sim,bodies,handful:HANDFUL,sd:seed>>>0,rng,solids:SOLIDS,ground:GROUND,people,
    me:()=>o.roomMe?.()||'me',send:(m,to)=>o.roomSend?.(m,to),
    own:{give:(name,h)=>pack.add(name,h),yield:i=>yieldDown(i),where:i=>S.down.find(d=>d.id===i)?.pos}});
  const flying=share.ops.flying;
  Object.defineProperty(S,'thrown',{get:()=>{const obj=share.myThrown();return obj&&{obj,body:bodies.list.find(b=>b.obj===obj||b.kind==='object'&&b.by===(o.roomMe?.()||'me'))}},enumerable:true});
  S.share=share;S.flying=flying;

  const look=()=>[Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch)];
  const eyeAt=()=>[walker.b.x,walker.b.y+EYE-crouchOffset(walker.b,EYE),walker.b.z];
  const chip=share.ops.chip;
  const ahead=(d,drop=0)=>eyeAt().map((v,k)=>v+look()[k]*d-(k===1?drop:0));
  // what an object in the pack does: worked out from its blocks, and again only when some are gone
  const known=new WeakMap();
  const statsOf=o=>{let s=known.get(o);if(!s||s.blocks!==o.cells.size){s=stats(o.cells,o.solid);known.set(o,s)}return s};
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
    for(const hit of [t,c,h,itemUnder(from,d)])if(hit&&(!best||hit.dist<best.dist))best=hit;
    return best&&best.dist<STATION_REACH&&!raycast(G,from,d,best.dist-(best.id==='item'?0.25:0.05))?best:null;
  };
  S.station=station;
  // something set down (or a head that came off), under the crosshair
  function itemUnder(from,d){
    let best=null;
    const mine=o.roomMe?.()||'me',all=S.down.map(item=>({pos:item.pos,item,owner:mine,i:item.id}));
    for(const [owner,h] of share.holds)for(const it of h.down||[])all.push({pos:it.pos,owner,i:it.i});
    for(const item of all){
      const to=[item.pos[0]-from[0],item.pos[1]+0.12-from[1],item.pos[2]-from[2]],along=to[0]*d[0]+to[1]*d[1]+to[2]*d[2];
      if(along<0||along>2.6||Math.hypot(...to.map((v,k)=>v-d[k]*along))>0.3)continue;
      if(!best||along<best.dist)best={id:'item',...item,dist:along};
    }
    return best;
  }
  S.aimed=()=>!!S.target;   // the crosshair lights on something usable (rooms.js)
  const use=at=>{
    const point=ahead(at.dist-0.1);
    if(at.id==='item'){if(at.item)pickUp(at.item);else takeUp(at.owner,at.i)}
    else if(at.z){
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

  /* ---------- the changes to the world and the pack ---------- */
  // every change to the world is an action: done here when I run it, sent to the leader when somebody else does (share.act)
  const act=(a,ctl)=>share.act({...a,e:eyeAt()},ctl);
  const carve=(p,radius,swings,also,tool)=>act({t:'carve',p,c:also,r:radius,pow:swings,...(tool?{tool:{cells:tool.cells,solid:tool.solid}}:{})});
  // voxels of one material on the wing, to fill whatever open space they land by; `back` returns them if it could not be done
  const fling=(from,v,name,n,flags,spread=0.9,parts=Math.min(14,n),back=()=>pack.add(name,n*vs**3/HANDFUL))=>
    act({t:'fling',from,v,m:name,n,fl:flags,sp:spread,parts},{undo:back});
  // an object coming apart where it is: its blocks become loose voxels, and what is too little for a voxel goes back to the pouch
  const scatter=(cells,at,push=2)=>{
    const sc=scatterOf(cells,at,vs,HANDFUL,push);
    for(const [name,h] of Object.entries(sc.left))pack.add(name,h);
    for(const id of sc.chips)chip(at,id,10,push+0.6);
    for(const f of sc.flings)fling(f.from,f.v,f.name,f.n,f.flags,f.spread,f.parts);
  };
  const spill=(obj,at,v)=>{
    const melt=obj.mold?.fill;
    if(melt){   // what was in the mold: still molten it splashes out, set it comes away as supply
      obj.mold.fill=null;
      const n=Math.floor(melt.amount*HANDFUL/vs**3+1e-6);
      if(melt.t<0.4&&n)fling(at,v,melt.molten,n,THROWN,0.9,Math.min(14,n),()=>pack.add(melt.name,melt.amount));else pack.add(melt.name,melt.amount);
    }
    drain(obj);
    if(!obj.fill)return;
    const {name,amount}=obj.fill,n=Math.floor(amount*HANDFUL/vs**3+1e-6);
    obj.fill=null;
    // whole voxels pour out; the last dregs go back in the pouch
    pack.add(name,Math.max(0,amount-handfuls(n)));
    if(n)fling(at,v,name,n,THROWN,0.9,Math.min(14,n),()=>{obj.fill={name,amount:handfuls(n)}});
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
    if(r.object.mold){o.snd('voxelSplat');chip(top,MAT.clay,10,1.5);if(r.own)earned.add('pixelMaker');return true}
    o.snd('voxelCraft');o.rumble?.(120,0.4,0.3);chip(top,MAT[r.stats.head],12,2);
    // mud or sand holds no shape: it slumps off the front of the bench
    if(r.stats.crumbles)breakObject(r.object,[top[0],GROUND+0.9,LAYOUT.shaper.z+0.7]);
    else if(r.own)earned.add('pixelMaker');
    return true;
  };

  // an object that could not be set down or thrown after all is back in the pouch
  const takeBack=obj=>()=>{if(obj.cells.size&&!pack.objects.includes(obj))pack.addObject(obj)};
  const throwObject=obj=>{
    if(share.myThrown())return false;
    const s=statsOf(obj),hit=raycast(G,eyeAt(),look(),2.4);
    // looking at the top of something close by: set it down there. Otherwise it flies.
    if(hit&&hit.normal[1]>0&&(obj.mold||obj.part||s.holds)){   // molds, castings and vessels stand as they are, to be picked up again
      if(S.down.length>=6){o.snd('voxelStone');return false}
      pack.dropObject(obj);setDown(obj,hit.point,S.yaw);o.snd('voxelPlace');
      return true;
    }
    if(hit&&hit.normal[1]>0){
      if(!layOut(obj.cells,vs,HANDFUL).voxels.length){o.snd('voxelStone');return false}
      pack.dropObject(obj);o.snd(soundOf(MAT[s.head]));
      act({t:'lay',obj,base:[hit.x,hit.y+1,hit.z],yaw:S.yaw,at:hit.point},{undo:takeBack(obj),done:()=>{obj.fill=null}});
      return true;
    }
    const d=look(),speed=clamp(9-s.mass*0.25,3.5,9),from=ahead(0.6,0.15);
    pack.dropObject(obj);o.snd('voxelThrow');
    act({t:'throw',obj,from,v:[d[0]*speed,d[1]*speed+1.4,d[2]*speed],yaw:S.yaw},{undo:takeBack(obj)});
    return true;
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
    fling(ahead(0.45,0.15),[d[0]*6,d[1]*6+1.4,d[2]*6],MATERIALS[id].name,count,flags,0.9,Math.min(14,count),
      ()=>pack.add(name,name==='firewood'?1:count*vs**3/HANDFUL));
    o.snd('voxelThrow');
    return true;
  };
  const throwIt=()=>held()?throwObject(held()):throwHandful();

  /* ---------- a hollow thing and a liquid ---------- */
  const scoop=(obj,hit)=>{
    if(S.scooping)return false;
    const want=Math.max(1,Math.floor(statsOf(obj).holds*BLOCK.handfuls*HANDFUL/vs**3+1e-6)),name=MATERIALS[hit.id].name;
    S.scooping=true;
    act({t:'scoop',p:hit.point.map((v,k)=>v-hit.normal[k]*0.08),m:name,n:want},{
      undo:()=>{S.scooping=false},
      done:r=>{
        S.scooping=false;
        const h=r.n*vs**3/HANDFUL;
        if(pack.objects.includes(obj)&&!obj.fill)obj.fill={name,amount:h};else pack.add(name,h);
        o.snd('voxelSplash');chip(hit.point,hit.id,8,1.2);
      }});
    return true;
  };

  /* ---------- breaking ---------- */
  // worn through: brittle things shatter; anything else snaps at its slimmest part, the stump stays in your hand and the head drops off whole
  const fail=obj=>{
    const s=statsOf(obj),parts=!s.brittle&&!obj.mold&&snap(obj.cells);
    if(!parts){breakObject(obj,ahead(0.8,0.2));return}
    spill(obj,ahead(0.7,0.2),[0,0.5,0]);
    const solidIn=cells=>new Set([...obj.solid||[]].filter(k=>cells.has(k)));
    const {stump,head}=parts,off=new Map([...trim(stump),...trim(head)]),solid=solidIn(head);
    obj.cells=stump;obj.solid=solidIn(stump);obj.part=false;obj.broken=true;known.delete(obj);obj.hits=Math.max(1,statsOf(obj).hits);
    const loose={cells:head,solid,hits:1,fill:null,burning:false,part:true};
    loose.hits=Math.max(1,statsOf(loose).hits);
    setDown(loose,ahead(0.9,0.2),S.yaw);
    if(off.size)scatter(off,ahead(0.8,0.2),1);
    o.snd('voxelSplinter');o.snd('voxelThud',{v:0.3});o.rumble?.(200,0.6,0.5);
    chip(ahead(0.6,0.15),MAT[s.head],8,1.4);
  };
  const swing=()=>{
    const obj=held(),st=obj?statsOf(obj):null,hit=S.aim();
    if(!hit||obj?.mold)return;   // a mold is no tool
    const m=MATERIALS[hit.id];
    if(m.hardness===Infinity){o.snd('voxelStone');return}
    const same=S.last&&S.last.id===hit.id&&Math.hypot(hit.point[0]-S.last.p[0],hit.point[1]-S.last.p[1],hit.point[2]-S.last.p[2])<0.4;
    const gives=biteAt(G,st,hit.x,hit.y,hit.z);
    S.dmg=(same?S.dmg:0)+1;S.last={p:hit.point,id:hit.id};
    if(!gives.per){   // too hard for this: a dull knock, a few chips, and nothing to show for it
      o.snd('voxelKnock');chip(hit.point,hit.id,2,0.7);S.dmg=0;
    }else{
      const got=carve(hit.point.map((v,k)=>v-hit.normal[k]*0.08),reachOf(st,hit.id),Math.min(S.dmg,100),[hit.x,hit.y,hit.z],obj);
      o.snd(soundOf(hit.id));
      chip(hit.point,hit.id,got.total?Math.min(14,3+got.total):3);
      if(got.total)S.swung++;
      if(G.get(hit.x,hit.y,hit.z)!==hit.id)S.dmg=0;   // what was aimed at gave way
    }
    // what you swing wears: metal rings and lasts, hard targets and soft heads wear it fast
    if(obj&&m.phase!=='liquid'){
      if(MATERIALS[MAT[st.head]].bondType==='metallic')o.snd('voxelClink');
      obj.hits-=wearOf(st,hit.id);
      if(obj.hits<=0)fail(obj);
      else{   // trimmings that carry nothing chip off one at a time
        const off=wear(obj,st);
        if(off.size){scatter(off,ahead(0.8,0.2),1);o.snd('voxelSplinter')}
      }
    }
  };

  /* ---------- set down, fired, filled and knocked out ---------- */
  function setDown(obj,pos,yaw){S.down.push({id:++S.downId,obj,pos:pos.slice(),yaw,node:null})}
  const dropNode=item=>{if(item.node){group.remove(item.node);item.node=null}};
  // gone from where I set it down (into my pouch, or a friend's): the object, or null if it was not there
  function yieldDown(i){
    const at=S.down.findIndex(d=>d.id===i);
    if(at<0)return null;
    const [item]=S.down.splice(at,1);
    dropNode(item);
    return item.obj;
  }
  // picking up goes through whoever leads the visit, so two people never both get the same thing
  const pickUp=(item,then)=>{
    if(item.taking||!S.down.includes(item))return;
    item.taking=true;
    act({t:'take',owner:o.roomMe?.()||'me',i:item.id},{
      undo:()=>{item.taking=false},
      done:()=>{const obj=yieldDown(item.id);if(obj){pack.addObject(obj);o.snd('voxelPouch');then?.()}}});
  };
  const takeUp=(owner,i)=>{
    if(S.taking)return;
    S.taking=true;
    act({t:'take',owner,i},{
      undo:()=>{S.taking=false},
      done:r=>{S.taking=false;if(r.item){pack.addObject(r.item);o.snd('voxelPouch')}}});
  };
  // a mold comes apart into its own clay, with whatever it held
  const crack=(obj,at)=>{
    const fired=obj.mold.fired;
    spill(obj,at,[0,0.5,0]);scatter(obj.cells,at,1.4);pack.dropObject(obj);
    o.snd(fired?'voxelShatter':'voxelSplat');o.rumble?.(160,0.5,0.4);
  };
  const fire=(obj,T,dt)=>{if(bake(obj,T,dt)){known.delete(obj);o.snd('voxelFired')}};
  // Interact on a melt with a mold in hand: fill it (unfired, it steams and cracks; so does any mold in a melt hotter than clay can stand)
  const fillMold=(obj,hit)=>{
    const m=obj.mold,does=!obj.fill&&takes(m,hit.id),name=castsInto(hit.id);
    if(!does)return false;
    if(does==='crack'){o.snd('voxelHiss');chip(hit.point,MAT.steam,14,1.2);crack(obj,ahead(0.6,0.15));return true}
    if(S.scooping)return true;
    const molten=MATERIALS[hit.id].name,want=Math.max(1,Math.ceil(room(m)*HANDFUL/vs**3-1e-6));
    S.scooping=true;
    act({t:'scoop',p:hit.point.map((v,k)=>v-hit.normal[k]*0.08),m:molten,n:want},{
      undo:()=>{S.scooping=false},
      done:r=>{
        S.scooping=false;
        const h=r.n*vs**3/HANDFUL;
        if(pack.objects.includes(obj)&&!m.fill)m.fill=pour(molten,name,h);else pack.add(name,h);
        o.snd('voxelHiss');chip(hit.point,hit.id,8,1.2);
      }});
    return true;
  };
  // the casting comes out as a thing of its own, into your hand; the mold goes back in the pouch, a little more worn
  const unmold=(obj,take=true)=>{
    const m=obj.mold,{name}=m.fill,k=knockOut(m);
    m.fill=null;pack.add(name,k.left);
    if(k.cells.size){
      const made=makeObject(k.cells,k.solid).object;
      made.part=true;
      const it=pack.addObject(made);
      if(!take)pack.choose('o:'+obj.id);
      chip(ahead(0.5,0.2),MAT[it.cells.values().next().value],10,1.4);
      earned.add('pixelCast');
    }
    o.snd('voxelClink');o.snd('voxelCraft');
    m.uses-=strain(name);
    if(m.uses<=0)crack(obj,ahead(0.5,0.2));
  };
  // water sets a casting fast; the shock cracks the mold, and a glass casting with it
  const quenched=(obj,at)=>{
    const {name,amount}=obj.mold.fill;
    o.snd('voxelHiss');o.snd('voxelShatter');
    if(!quenchCracks(name))unmold(obj,false);
    else{
      obj.mold.fill=null;
      const n=Math.floor(amount*HANDFUL/vs**3+1e-6);
      pack.add(name,amount-n*vs**3/HANDFUL);
      if(n)fling(at,[0,1,0],name,n,flagsFor(MAT[name]),1.6,Math.min(14,n));
      chip(at,MAT[name],14,2);
    }
    if(pack.objects.includes(obj))crack(obj,at);
  };
  const cool=(obj,dt,wet,at)=>{
    const f=obj.mold?.fill;
    if(!f)return;
    if(wet&&f.t<1){if(!f.wet){f.wet=true;o.snd('voxelHiss')}}
    f.t=Math.min(1,f.t+dt/(f.wet?QUENCH_TIME:SET_TIME));
    if(f.wet&&f.t>=1)quenched(obj,at);
  };
  const isWater=p=>G.get(...G.cellOf(...p))===MAT.water;
  const tendMolds=dt=>{
    const hand=held();
    for(const obj of [...pack.objects])if(obj.mold?.fill){
      const at=obj===hand?tipOf(obj):ahead(0.4,0.3);
      cool(obj,dt,obj===hand&&isWater(at),at);
    }
    // what is set down falls if the ground goes, bakes in heat and cools where it lies
    for(const item of [...S.down]){
      const {obj,pos}=item,under=G.get(...G.cellOf(pos[0],pos[1]-0.02,pos[2]));
      if(pos[1]>0.3&&(!under||MATERIALS[under].phase==='gas'))pos[1]-=dt*3;
      fire(obj,heatAt([pos[0],pos[1]+0.1,pos[2]]),dt);
      if(obj.mold?.fill){
        const wet=isWater([pos[0],pos[1]-0.05,pos[2]])||isWater([pos[0],pos[1]+0.05,pos[2]]),f=obj.mold.fill;
        // a quench where it lies: take it up first, so the pieces have somewhere to go
        if(wet&&f.t<1){pickUp(item,()=>{f.wet=true});continue}
        cool(obj,dt,false,pos);
      }
    }
    for(const item of S.down){
      if(!item.node){item.node=ASSETS['voxel-object'].build();group.add(item.node)}
      item.node.userData.fill(item.obj.cells,{size:BLOCK.size,liquid:liquidOf(item.obj)});
      item.node.position.set(...item.pos);item.node.rotation.set(0,-item.yaw,0);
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
    if(!obj.cells.size)pack.dropObject(obj);else{for(const k of obj.solid||[])if(!obj.cells.has(k))obj.solid.delete(k);obj.hits=Math.min(obj.hits,Math.max(1,statsOf(obj).hits))}
  };
  const temper=dt=>{
    const obj=held();
    S.heatT-=dt;
    if(!obj||S.heatT>0)return;
    S.heatT=0.3;
    const tip=tipOf(obj),there=G.get(...G.cellOf(...tip));
    if(obj.mold){fire(obj,heatAt(tip),0.3);return}
    if(there&&MATERIALS[there].name==='water'&&obj.burning){obj.burning=false;o.snd('voxelHiss')}
    const T=heatAt(tip),st=statsOf(obj);
    if(!obj.burning&&st.flammable&&T>=450){obj.burning=true;o.snd('voxelCrackle')}
    if(obj.burning){
      o.snd('voxelCrackle',{v:0.4});
      if((S.flameT-=0.3)<=0){S.flameT=0.6;const c=G.cellOf(...tip);if(G.inBounds(...c)&&G.get(...c)===AIR)act({t:'spark',c})}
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
      if(n){S.drip[soft.into]-=n*vs**3/HANDFUL;fling(tip,[0,0,0],soft.into,n,MATERIALS[id].phase==='gas'?0:THROWN,0.3,1)}
      shed(obj,tip);
    }
  };

  /* ---------- day and night ---------- */
  const glowAt=new THREE.Vector3(),want=new THREE.Vector3();
  let glowScan=0,glowFire=null;
  // the glowing thing nearest the eye: in my hand, set down, or burning in the valley
  const glowing=dt=>{
    const eye=eyeAt(),obj=held();
    if(obj&&(obj.burning||obj.mold?.fill&&fillLook(obj.mold.fill).glow))return{p:tipOf(obj),k:obj.burning?0.7:1};
    for(const i of S.down)if(i.obj.burning||i.obj.mold?.fill&&fillLook(i.obj.mold.fill).glow)return{p:[i.pos[0],i.pos[1]+0.3,i.pos[2]],k:1};
    if((glowScan-=dt)<=0){
      glowScan=0.4;glowFire=null;
      let best=81,n=G.active.length,step=Math.max(1,n>>9);
      for(let k=0;k<n;k+=step){
        const i=G.active[k],id=G.ids[i];
        if(!id||!MATERIALS[id].glow)continue;
        const p=G.center(...G.xyz(i)),d=(p[0]-eye[0])**2+(p[1]-eye[1])**2+(p[2]-eye[2])**2;
        if(d<best){best=d;glowFire={p:[p[0],p[1]+0.35,p[2]],k:1}}
      }
    }
    return glowFire;
  };
  const daylight=dt=>{
    const q=skyAt(hourAt(share.clock));
    S.clock=share.clock;S.sky=q;
    scene.background.setHex(q.horizon);scene.fog.color.setHex(q.horizon);
    sky.position.copy(cam.position);sky.userData.pose(S.t,{sky:q});
    hemi.color.setHex(q.hemiSky);hemi.groundColor.setHex(q.hemiGround);hemi.intensity=q.hemiInt;
    sun.color.setHex(q.lightColor);sun.intensity=q.lightInt;sun.position.set(q.lightDir[0]*18,q.lightDir[1]*18,q.lightDir[2]*18);
    bounce.intensity=q.fillInt;bounce.position.set(-q.lightDir[0]*10,5,-q.lightDir[2]*10);
    // the fires are what you see by at night
    const flicker=1+Math.sin(S.t*11)*0.07+Math.sin(S.t*27)*0.05;
    fireLight.intensity=(7+q.night*9)*flicker;fireLight.distance=4.5+q.night*4;
    doorLamp.intensity=5+q.night*5;doorLamp.distance=5+q.night*2;
    const g=glowing(dt),k=Math.min(1,dt*8);
    if(g){want.set(...g.p);if(glowAt.lengthSq()===0||glowLamp.intensity<0.1)glowAt.copy(want);else glowAt.lerp(want,k);glowLamp.position.copy(glowAt)}
    glowLamp.intensity+=((g?(2+q.night*7)*g.k*flicker:0)-glowLamp.intensity)*k;
  };

  /* ---------- water in a made thing: out through its walls, and off in the sun ---------- */
  const open=p=>{
    const [x,y,z]=G.cellOf(...p);
    for(let v=Math.max(0,y+1);v<G.sy;v++){const id=G.get(x,v,z);if(id&&MATERIALS[id].phase!=='gas')return false}
    return true;
  };
  const handfuls=n=>n*vs**3/HANDFUL;
  // what has leaked out and does not yet make a whole voxel goes back to the pouch when the vessel is emptied some other way
  const drain=obj=>{if(obj.seep){pack.add(obj.seep.name,obj.seep.h);obj.seep=null}};
  // one vessel for dt seconds. `at`: where it drips from. Returns true when an unfired one has had all it can take.
  const tendCup=(obj,dt,at)=>{
    if(!obj.fill&&!obj.soak)return false;
    // another liquid has been poured in since the last drips: those go back to the pouch
    if(obj.fill&&obj.seep&&obj.seep.name!==obj.fill.name)drain(obj);
    const r=weep(obj,dt,{inside:hollowOf(obj),per:handfuls(1),sun:open(at)?sunStrength(share.clock):0});
    if(r.slump)return true;
    if(r.out>0){
      const id=MAT[r.name];
      // a bead of it now and then, the faster the leak the more often; a whole voxel once enough has gathered
      if((obj.drip=(obj.drip??0.5)-dt*Math.min(6,r.out/dt*220))<=0){obj.drip=1;chip(at,id,1,0.15);o.snd('voxelDrip',{v:0.5})}
      if(r.voxels)fling(at,[0,-0.2,0],r.name,r.voxels,THROWN,0.15,1,()=>pack.add(r.name,handfuls(r.voxels)));
    }
    return false;
  };
  const hollows=new WeakMap();
  const hollowOf=obj=>{let h=hollows.get(obj);if(!h||h.n!==obj.cells.size)hollows.set(obj,h={n:obj.cells.size,list:cavity(obj.cells)});return h.list};
  // unfired clay that has stood full too long: it turns to mud where it is, and lets go of everything
  const slump=(obj,at)=>{
    for(const [k,name] of obj.cells)if(name==='clay')obj.cells.set(k,'mud');
    obj.mold=null;spill(obj,at,[0,0.3,0]);scatter(obj.cells,at,0.7);
    o.snd('voxelSplat');o.rumble?.(120,0.4,0.3);
  };
  const tendCups=dt=>{
    const obj=held();
    if(obj){
      const tip=tipOf(obj);
      if(tendCup(obj,dt,[tip[0],tip[1]-0.12,tip[2]])){slump(obj,tip);pack.dropObject(obj)}
    }
    for(const item of [...S.down]){
      const at=[item.pos[0],item.pos[1]+0.06,item.pos[2]];
      if(tendCup(item.obj,dt,at)){yieldDown(item.id);slump(item.obj,[at[0],at[1]+0.1,at[2]])}
    }
  };

  const drawFlying=()=>{
    bits.count=flying.length;
    flying.forEach((f,i)=>{mtx.makeTranslation(...f.p);bits.setMatrixAt(i,mtx);bits.setColorAt(i,tint.setHex(f.color))});
    bits.instanceMatrix.needsUpdate=true;if(bits.instanceColor)bits.instanceColor.needsUpdate=true;
  };

  /* ---------- pieces in the air ---------- */
  const heft=mass=>clamp(Math.log10(mass+1)/3.3,0.1,1);
  const fallSound={fiber:'voxelCreak',interlocked:'voxelStone',welded:'voxelClink',soft:'voxelClink',fused:'voxelClink',crystal:'voxelStone'};
  // what happened out in the world, mine or anybody's: heard, seen and remembered
  const tell=e=>{
    const [kind]=e;
    if(kind==='chip')chip(e[1],MAT[e[2]],e[3],e[4]);
    else if(kind==='dig'){o.snd(soundOf(MAT[e[2]]),{v:0.6});chip(e[1],MAT[e[2]],e[3])}
    else if(kind==='toss'){
      o.snd('voxelThrow',{v:0.6});
      // the handful on its way, only to be looked at: the voxels arrive with the world
      if(!share.simulates())for(let i=0;i<e[4]&&flying.length<SPARKS;i++)flying.push({p:e[1].slice(),v:e[2].map(q=>q+(rng()-0.5)*0.9),life:0.7,color:MATERIALS[MAT[e[3]]].color,place:null});
    }else if(kind==='land')o.snd(soundOf(MAT[e[1]]));
    else if(kind==='break'){o.snd(e[1]||soundOf(MAT[e[2]]))}
    else if(kind==='hiss')o.snd('voxelHiss');
    else if(kind==='ach'){if(OWN.has(e[1]))earned.add(e[1])}
    else if(kind==='body'){
      const [,type,mass,name,speed,point,thrown]=e,v=heft(mass),id=MAT[name];
      if(type==='fall')o.snd(fallSound[MATERIALS[id].grip]||'voxelDirt',{v});
      else if(type==='impact'){
        if(S.thudT>0)return;
        S.thudT=0.15;
        if(thrown)o.snd(soundOf(id));
        else{o.snd('voxelThud',{v:v*clamp(speed/5,0.4,1)});o.rumble?.(160,v*0.7,v*0.5)}
        chip(point,id,Math.min(12,2+Math.round(speed)),1.4);
      }else if(type==='shatter'){o.snd('voxelShatter');chip(point,id,20,2.6)}
      else if(type==='rest'){o.snd('voxelSplinter');chip(point,id,10,1.8)}
    }
  };
  // thrown things, mine and the others': a model for each
  const spares=[],thrownNodes=new Map();
  const thrownNode=body=>{
    let node=thrownNodes.get(body);
    if(!node){
      node=spares.pop();
      if(!node){node=ASSETS['voxel-object'].build();group.add(node)}
      thrownNodes.set(body,node);node.visible=true;
    }
    return node;
  };
  const fell=()=>{
    const b=walker.b;
    if(!A.watching){const [dx,dz]=bodies.pushOut(b.x,b.y,b.z);b.x+=dx;b.z+=dz}
    // one mesh for each piece, carried along with it
    const live=new Set(bodies.list);
    for(const [body,node] of pieces)if(!live.has(body)){node.userData.drop?.();pieces.delete(body)}
    for(const [body,node] of thrownNodes)if(!live.has(body)){node.visible=false;spares.push(node);thrownNodes.delete(body)}
    for(const body of bodies.list){
      const m=matrixOf(body.q);
      if(body.kind==='object'){
        if(!body.obj)continue;
        const node=thrownNode(body);
        node.userData.fill(body.obj.cells,{size:BLOCK.size,grip:false,burning:body.obj.burning});
        const at=rotate(m,[5*BLOCK.size-body.local[0],-body.local[1],5*BLOCK.size-body.local[2]]);
        node.position.set(body.pos[0]+at[0],body.pos[1]+at[1],body.pos[2]+at[2]);node.quaternion.set(...body.q);
        continue;
      }
      let node=pieces.get(body);
      if(!node){node=chunks.piece(body.voxels);pieces.set(body,node);group.add(node)}
      const at=rotate(m,[G.ox-body.com[0],G.oy-body.com[1],G.oz-body.com[2]]);
      node.position.set(body.pos[0]+at[0],body.pos[1]+at[1],body.pos[2]+at[2]);node.quaternion.set(...body.q);
    }
  };

  /* ---------- what the others are holding ---------- */
  // what is in a thing, as it goes to the others
  const heldLook=obj=>{
    const melt=obj.mold?.fill;
    if(!melt)return{l:obj.fill&&{name:obj.fill.name,amount:Math.ceil(obj.fill.amount*100)/100}};
    const look=fillLook(melt);
    return{l:{name:look.name,amount:melt.amount},g:look.glow};
  };
  const liquidSeen=h=>h.fill?{color:MATERIALS[MAT[h.fill.name]].color,part:Math.min(1,h.fill.amount/(cavity(h.cells).length*BLOCK.handfuls||1)),glow:h.glow}:null;
  const held3=new Map();   // player -> {group, object, heap, at}
  const showHeld=dt=>{
    const peers=others(),k=Math.min(1,dt*15);
    for(const [id,v] of held3)if(!peers.has(id)||!share.holds.has(id)){v.group.visible=false;for(const n of v.down)n.visible=false}
    for(const [id,h] of share.holds){
      const e=peers.get(id);
      if(!e)continue;
      let v=held3.get(id);
      if(!v){
        v={group:new THREE.Group(),object:ASSETS['voxel-object'].build(),heap:ASSETS['voxel-handful'].build(),fresh:true,down:[]};
        v.heap.scale.setScalar(1.4);v.group.add(v.object,v.heap);group.add(v.group);held3.set(id,v);
      }
      const [x,y,z,yaw,,eye]=e.pose,sy=Math.sin(yaw),cy=Math.cos(yaw),at=[x+sy*0.3+cy*0.3,y+eye*0.62,z-cy*0.3+sy*0.3];
      if(v.fresh||!v.group.visible){v.group.position.set(...at);v.fresh=false}else v.group.position.lerp(eyeV.set(...at),k);
      v.group.rotation.y=-yaw;v.group.visible=true;
      v.object.visible=!!h.cells;v.heap.visible=!h.cells&&!!h.name;
      if(h.cells){v.object.userData.fill(h.cells,{size:0.05,burning:h.burning,liquid:liquidSeen(h)});v.object.userData.pose(S.t);v.object.rotation.set(-0.35,0,-0.2)}
      else if(h.name)v.heap.userData.fill(supplyColor(h.name),h.part);
      // and whatever they have set down
      const lying=h.down||[];
      while(v.down.length<lying.length){const n=ASSETS['voxel-object'].build();group.add(n);v.down.push(n)}
      v.down.forEach((n,i)=>{
        const it=lying[i];
        n.visible=!!it;
        if(!it)return;
        n.userData.fill(it.cells,{size:BLOCK.size,liquid:liquidSeen(it)});n.position.set(...it.pos);n.rotation.set(0,-it.yaw,0);
      });
    }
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
        if(e.object){
          const s=statsOf(e.object),m=e.object.mold;
          return{name:itemName(e.object,s),cells:e.object.cells,sub:m?(m.fired?'CASTS '+Math.ceil(m.uses):'SOFT'):'TOUGH '+Math.ceil(e.object.hits),liquid:liquidOf(e.object)};
        }
        if(!e.name)return{name:'Hands',color:0,heap:0,amount:''};
        return{name:supplyLabel(e.name),color:supplyColor(e.name),amount:'X'+amountText(e.amount),heap:Math.min(1,0.2+e.amount/(e.name==='firewood'?8:10))};
      })});
  };
  const liquidOf=obj=>{
    const melt=obj.mold?.fill;
    if(melt){const look=fillLook(melt);return{color:MATERIALS[MAT[look.name]].color,part:fillPart(obj.mold),glow:look.glow,keys:obj.mold.cavity}}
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
    const s=shaper.cells.size?shaper.stats():null,mold=s&&isMoldShape(shaper.cells);
    shapeBench.userData.show({cells:shaper.cells,aim:S.target?.shape?S.target:null,
      hand:name?{name:supplyLabel(name),color:supplyColor(name),amount:Math.floor(pack.have(name)/BLOCK.handfuls+1e-6),can}:null,
      handle:shaper.handle,
      stats:s&&{blocks:s.blocks,label:mold?'Clay mold':itemName({cells:shaper.cells},s),mass:s.mass,chop:s.chop,crack:s.crack,dig:s.dig,hits:s.hits,holds:s.holds,pieces:!connected(shaper.cells)},
      lines:[touch?'PLACE: ADD  USE: TAKE':`${o.control('alternate')}:ADD ${o.control('press')}:TAKE ${o.control('navigate')}:TURN`.toUpperCase()]});
  };
  const shapePress=at=>{
    if(at.id==='cell'){
      if(at.remove==null)return;
      shaper.remove(pack,at.remove);o.snd('voxelPlace');
    }else if(at.id==='pad'){
      if(at.pad==='make')makePiece();
      else if(at.pad==='mold'){
        const r=shaper.mold(pack);
        if(!r.object)o.snd('voxelKnock');
        else{o.snd('voxelSplat');o.snd('voxelCraft');o.rumble?.(120,0.4,0.3);chip([LAYOUT.shaper.x,GROUND+1,LAYOUT.shaper.z],MAT.clay,14,1.6)}
      }
      else if(at.pad==='handle'){shaper.handle=!shaper.handle;o.snd('voxelPlace')}
      else if(at.pad==='clear')o.snd(shaper.clear(pack)?'voxelSplinter':'voxelStone');
      else o.snd(shaper.fill(pack,at.pad)?'voxelCraft':'voxelStone');
    }
  };
  const addBlock=at=>{
    if(at?.id!=='cell')return false;
    const obj=held();
    // a casting (or a head that came off) goes back on the bench whole, to be given a handle
    if(obj?.part&&!obj.mold){
      if(!shaper.place(pack,obj)){o.snd('voxelStone');return false}
      o.snd('voxelPlace');return true;
    }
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
  // who leads the visit, who is in it and where they were last seen (rooms.js / game.js)
  let watchLead=null;
  const party=()=>{
    if(A.watching)return watchLead?{lead:watchLead,watching:true,poses:others()}:{lead:null};
    const v=o.roomShared?.()&&A.party();
    return v&&v.lead?{lead:v.lead,members:new Set(v.members.keys()),poses:others()}:{lead:null};
  };
  S.voxNet=(m,from)=>share.receive(m,from);
  S.stale=()=>vs!==wantedSize();
  S.drain=drain;
  const step=dt=>{
    S.thudT-=dt;
    for(const e of share.update(dt,party()))tell(e);
    temper(dt);
    if(!A.watching){tendMolds(dt);tendCups(dt)}
    fell();
    if(sim.burning>0){S.crackleT-=dt;if(S.crackleT<=0){S.crackleT=0.4;o.snd('voxelCrackle',{v:Math.min(1,0.35+sim.burning/80)})}}
    drawFlying();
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
        else if(pressed&&obj?.mold?.fill){
          if(obj.mold.fill.t>=1)unmold(obj);else o.snd('voxelHiss');
          S.swingT=0.5;S.crafting=true;
        }else if(aim&&obj.mold&&castsInto(aim.id)){fillMold(obj,aim);S.swingT=0.5;S.crafting=true}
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
    daylight(dt);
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
    const down=S.down.slice(0,6).map(i=>({i:i.id,p:i.pos.map(v=>+v.toFixed(2)),y:+i.yaw.toFixed(2),...packObject(i.obj),...heldLook(i.obj)}));
    const mine=obj?{o:[...obj.cells],f:!!obj.burning,...heldLook(obj)}:sel&&pack.have(sel)>0.001?{m:sel==='firewood'?'wood':sel,part:Math.min(1,0.08+amount)}:null;
    share.hold(dt,down.length?{...mine,down}:mine);
    showHeld(dt);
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
  // spectating: the watcher gets the player's spot and view, and asks whoever runs the world for it
  S.snap=()=>({x:walker.b.x,z:walker.b.z,y:walker.b.y,yw:+S.yaw.toFixed(3),pt:+S.pitch.toFixed(3),sd:S.seed,...(share.mode!=='solo'?{vl:share.lead}:{})});
  S.apply=q=>{
    if(Number.isFinite(q.x)&&Number.isFinite(q.z))walker.watch(0.1,q.x,q.z,Math.max(0,Math.min(10,q.y||0)));
    if(Number.isFinite(q.yw))S.yaw=q.yw;if(Number.isFinite(q.pt))S.pitch=q.pt;
    if(A.watching)watchLead=typeof q.vl==='string'?q.vl:null;
  };
  // (share.leave first: whoever carries the world on gets the last of it, however I left)
  onClear(()=>{share.leave();for(const node of pieces.values())node.userData.drop();pieces.clear();chunks.dispose();bits.dispose();heap.children[0].dispose?.();scene.background=prevBg;scene.fog=prevFog});
  return S;
}

const ACH=[
  {id:'pixelMud',title:'Mud Pie',desc:'Made mud by throwing water on dirt'},
  {id:'pixelClub',title:'Whittled',desc:'Crafted a club from wood you broke off'},
  {id:'pixelMelt',title:'Running Metal',desc:'Got a metal hot enough to flow'},
  {id:'pixelKnown',title:'By the Book',desc:'Fused elements into something with a name of its own'},
  {id:'pixelNew',title:'Uncharted',desc:'Fused something the textbooks had to guess at'},
  {id:'pixelMaker',title:'One of a Kind',desc:'Made something nobody drew up for you'},
  {id:'pixelTimber',title:'Look Out Below',desc:'Brought a whole tree down'},
  {id:'pixelCast',title:'Set in Its Ways',desc:'Knocked your first casting out of a mold'},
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
