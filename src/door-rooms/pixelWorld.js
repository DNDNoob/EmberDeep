// Door room: the Pixelated World Engine. A valley made entirely of voxels (engine: src/voxel/, world and recipes: src/pixel-valley.js) that can be
// dug, carried, thrown and built with. Interact breaks what you aim at (hold to keep at it), Alternate throws a handful, Tool swaps the handful,
// the workbench turns wood into things and the forge runs far hotter than a wood fire. On the chart of the elements, Interact on a cell takes a
// handful; Interact on the crucible puts a handful in, and its slate has FUSE and EMPTY to Interact with. No hints: the only words are on the things
// themselves. Walk up to the far door and press Interact to leave.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {MATERIALS,MAT,AIR,ELEMENT_MATERIAL} from '../voxel/materials.js';
import {LOOSE,THROWN} from '../voxel/grid.js';
import {createSim} from '../voxel/sim.js';
import {createChunkRenderer} from '../voxel/mesh.js';
import {raycast} from '../voxel/raycast.js';
import {createVoxelBody} from '../voxel/collide.js';
import {ELEMENTS} from '../voxel/chem/elements.js';
import {buildValley,voxelSize,createPack,createCrucible,LAYOUT,GROUND,HANDFUL,RECIPES} from '../pixel-valley.js';
import {ASSETS} from '../assets/index.js';
import * as mats from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';

const EYE=1.6,REACH=3.5,SPARKS=260,STATION_REACH=3.6;
// what the walker and thrown handfuls run into: the middle of each thing and half its size (the walker's own width included), and its height
const SOLIDS=[{p:LAYOUT.bench,hw:1,hd:0.6,h:0.9},{p:LAYOUT.table,hw:0.36,hd:2.15,h:2.7},{p:LAYOUT.crucible,hw:0.82,hd:0.58,h:0.8}];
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
  const crucible=createCrucible(),eyeV=new THREE.Vector3(),lookV=new THREE.Vector3();
  // what is in your hands
  const hand=new THREE.Group(),heap=ASSETS['voxel-handful'].build(),club=ASSETS['voxel-club'].build();
  heap.position.set(0.2,-0.2,-0.42);heap.rotation.set(0.25,0.5,0);club.position.set(0.27,-0.3,-0.45);club.rotation.set(-0.35,0.2,-0.35);
  hand.add(heap,club);club.visible=false;group.add(hand);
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
    crucible,table,pot,target:null,wasPress:false,wasAlt:false,wasTool:false,wasNav:false,wasBack:false,swingT:0,throwT:0,dmg:0,last:null,pick:0,benchOff:false,atBench:false,swung:0,crackleT:0,soundT:0,stuck:0};
  const walker=createRoomWalker({o,eye:EYE,x:LAYOUT.spawn.x,z:LAYOUT.spawn.z,snap:0.25,collide:walls,
    groundAt:(x,z)=>body.groundAt(x,z,walker.b.y,walker.b.vy>0),
    ceilingAt:(x,z)=>body.ceilingAt(x,z,walker.b.y),
    speedMul:()=>body.depth(walker.b)>0.3?0.6:1});
  walker.b.y=body.groundAt(LAYOUT.spawn.x,LAYOUT.spawn.z,GROUND+1);
  S.walker=walker;

  const look=()=>[Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch)];
  const eyeAt=()=>[walker.b.x,walker.b.y+EYE-crouchOffset(walker.b,EYE),walker.b.z];
  const chip=(p,id,n,push=1.6)=>{
    for(let i=0;i<n&&flying.length<SPARKS;i++)flying.push({p:p.slice(),v:[(rng()-0.5)*push,rng()*push,(rng()-0.5)*push],life:0.35+rng()*0.3,color:MATERIALS[id].color,place:null});
  };
  S.aim=()=>raycast(G,eyeAt(),look(),REACH);
  // the cell of the chart, or the part of the crucible, under the crosshair, unless the ground is in the way
  const station=()=>{
    const from=eyeAt(),d=look();
    eyeV.set(...from);lookV.set(...d);
    const t=table.userData.pick(eyeV,lookV),c=pot.userData.pick(eyeV,lookV);
    const best=t&&(!c||t.dist<c.dist)?t:c;
    return best&&best.dist<STATION_REACH&&!raycast(G,from,d,best.dist-0.05)?best:null;
  };
  S.station=station;
  S.aimed=()=>!!S.target;   // the crosshair lights on something usable (rooms.js)
  const use=at=>{
    const point=eyeAt().map((v,k)=>v+look()[k]*(at.dist-0.1));
    if(at.z){
      const name=ELEMENT_MATERIAL[ELEMENTS[at.z-1].symbol];
      pack.add(name,1);pack.selected=name;
      o.snd(soundOf(MAT[name]));chip(point,MAT[name],5,0.8);
    }else if(at.id==='pot'){
      const name=pack.selected;
      if(!crucible.add(pack)){o.snd('voxelStone');return}
      const id=MAT[name==='firewood'?'wood':name];
      o.snd(soundOf(id));chip([LAYOUT.crucible.x,GROUND+0.85,LAYOUT.crucible.z+0.12],id,8,1.2);
    }else if(at.id==='fuse'){
      const r=crucible.fuse(pack);
      if(!r){o.snd('voxelStone');return}
      o.snd('voxelCraft');o.snd('voxelHiss');o.rumble?.(220,0.5,0.4);
      chip([LAYOUT.crucible.x,GROUND+0.85,LAYOUT.crucible.z+0.12],r.id,26,2.2);
      if(!r.known&&!r.mix)earned.add('pixelNew');else if(r.known&&new Set(r.formula.match(/[A-Z][a-z]?/g)).size>1)earned.add('pixelKnown');
    }else o.snd(crucible.empty(pack)?'voxelSplinter':'voxelStone');
  };

  /* ---------- breaking ---------- */
  const swing=()=>{
    const hit=S.aim();
    if(!hit)return;
    const armed=pack.club>0,m=MATERIALS[hit.id];
    if(m.hardness===Infinity){o.snd('voxelStone');return}
    const same=S.last&&S.last.id===hit.id&&Math.hypot(hit.point[0]-S.last.p[0],hit.point[1]-S.last.p[1],hit.point[2]-S.last.p[2])<0.4;
    S.dmg=(same?S.dmg:0)+(armed?2:1);S.last={p:hit.point,id:hit.id};
    const c=hit.point.map((v,k)=>v-hit.normal[k]*0.08),got=G.carve(c[0],c[1],c[2],armed?0.3:0.22,S.dmg,[hit.x,hit.y,hit.z]);
    o.snd(soundOf(hit.id));
    chip(hit.point,hit.id,got.total?Math.min(14,3+got.total):3);
    if(got.total){pack.gather(got.counts,vs);S.dmg=0;S.swung++}
    if(armed&&--pack.club<=0){
      pack.club=0;pack.add('wood',0.5);o.snd('voxelSplinter');o.rumble?.(200,0.6,0.5);
      chip(eyeAt().map((v,k)=>v+look()[k]*0.7-(k===1?0.2:0)),MAT.wood,22,2.6);
    }
  };

  /* ---------- throwing ---------- */
  const throwHandful=()=>{
    const name=pack.selected;
    if(!name)return false;
    let id,count,flags;
    if(name==='firewood'){
      pack.take(name,1);id=MAT.ember;count=Math.max(2,Math.round(0.012/vs**3));flags=LOOSE|THROWN;
    }else{
      const got=pack.take(name,1);
      id=MAT[name];count=Math.max(1,Math.round(got*HANDFUL/vs**3));
      flags=THROWN|(MATERIALS[id].phase==='solid'?LOOSE:0);
    }
    const from=eyeAt(),d=look(),parts=Math.min(14,count);
    for(let i=0;i<parts&&flying.length<SPARKS;i++){
      const n=Math.floor(count/parts)+(i<count%parts?1:0);
      flying.push({p:[from[0]+d[0]*0.45,from[1]+d[1]*0.45-0.15,from[2]+d[2]*0.45],
        v:[d[0]*6+(rng()-0.5)*0.9,d[1]*6+1.4+(rng()-0.5)*0.9,d[2]*6+(rng()-0.5)*0.9],life:4,color:MATERIALS[id].color,place:{id,n,flags}});
    }
    o.snd('voxelThrow');
    return true;
  };
  // a flying piece has landed in front of something: fill the nearest open voxels with what it carried
  const settleAt=(p,{id,n,flags})=>{
    const [cx,cy,cz]=G.cellOf(...p);
    const b=walker.b,me=(x,y,z)=>{const w=G.center(x,y,z);return Math.hypot(w[0]-b.x,w[2]-b.z)<0.3&&w[1]>b.y&&w[1]<b.y+1.7};
    for(let r=0;r<5&&n>0;r++)for(let dy=-Math.min(r,1);dy<=r&&n>0;dy++)for(let dz=-r;dz<=r&&n>0;dz++)for(let dx=-r;dx<=r&&n>0;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz),dy)!==r)continue;
      const x=cx+dx,y=cy+dy,z=cz+dz;
      if(G.inBounds(x,y,z)&&G.get(x,y,z)===AIR&&!me(x,y,z)){G.set(x,y,z,id,flags,rng);n--}
    }
    if(S.soundT<=0){o.snd(soundOf(id));S.soundT=0.09}
  };
  const fly=dt=>{
    for(let i=flying.length-1;i>=0;i--){
      const f=flying[i];f.life-=dt;
      const steps=f.place?Math.max(1,Math.ceil(Math.hypot(...f.v)*dt/(vs*0.6))):1,h=dt/steps;
      let done=f.life<=0;
      for(let s=0;s<steps&&!done;s++){
        f.v[1]-=9.8*h;
        const q=[f.p[0]+f.v[0]*h,f.p[1]+f.v[1]*h,f.p[2]+f.v[2]*h];
        if(f.place){
          const c=G.cellOf(...q),id=G.get(...c),out=Math.abs(q[0])>11.9||Math.abs(q[2])>11.9||q[1]<0.1;
          const thing=SOLIDS.some(s=>Math.abs(q[0]-s.p.x)<s.hw-0.25&&Math.abs(q[2]-s.p.z)<s.hd-0.25&&q[1]<GROUND+s.h);
          if(out||thing||id!==AIR&&MATERIALS[id].phase!=='gas'){settleAt(f.p,f.place);done=true;break}
        }
        f.p=q;
      }
      if(done)flying.splice(i,1);
    }
    bits.count=flying.length;
    flying.forEach((f,i)=>{mtx.makeTranslation(...f.p);bits.setMatrixAt(i,mtx);bits.setColorAt(i,tint.setHex(f.color))});
    bits.instanceMatrix.needsUpdate=true;if(bits.instanceColor)bits.instanceColor.needsUpdate=true;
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
      lines:touch?['TAP USE: MAKE']:[`${o.control('press')}: MAKE  ${o.control('navigate')}: PICK`,`${o.control('alternate')}: THROW  ${o.control('tool')}: SWAP`]});
  };
  // touch screens get buttons for the two actions that have no button of their own, and for the recipes at the bench
  const touchButtons=()=>{
    if(o.inputDevice?.()!=='touch')return'';
    const btn=(n,label)=>`<button type="button" data-room-choice="${n}" style="display:inline-block;margin:0 5px">${label}</button>`;
    return'<div style="margin-top:6px">'+(pack.selected?btn(0,'Throw')+(pack.list().length>1?btn(1,'Swap'):''):'')+(S.atBench?RECIPES.map((r,i)=>btn(2+i,r.name)).join(''):'')+'</div>';
  };
  S.choose=n=>{
    if(n===0)return throwHandful();
    if(n===1)return!!pack.cycle();
    return craft(n-2);
  };
  S.controlMode=()=>S.atBench&&o.inputDevice?.()!=='touch'?'choice':'walk';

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
    if(sim.burning>0){S.crackleT-=dt;if(S.crackleT<=0){S.crackleT=0.4;o.snd('voxelCrackle',{v:Math.min(1,0.35+sim.burning/80)})}}
    fly(dt);
  };
  S.update=(dt,input)=>{
    S.t+=dt;S.soundT-=dt;
    const b=walker.b;
    if(!A.watching){
      const press=!!input.press,alt=!!input.alternate,tool=!!input.tool,nav=(input.navRight||input.navDown?1:0)-(input.navLeft||input.navUp?1:0),back=!!input.back;
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      walker.step(dt,input,S.yaw);
      if(body.buried(b))b.y+=dt*2.5;   // climb out of whatever landed on you
      const near=facing(LAYOUT.bench,1.9,0.45);
      if(!near&&!facing(LAYOUT.bench,2.3,-1))S.benchOff=false;
      if(back&&!S.wasBack&&S.atBench)S.benchOff=true;
      S.atBench=near&&!S.benchOff;
      if(S.atBench&&nav&&!S.wasNav)S.pick=(S.pick+nav+RECIPES.length)%RECIPES.length;
      S.swingT-=dt;S.throwT-=dt;
      if(press&&!S.wasPress&&facing({x:LAYOUT.exit.x,z:LAYOUT.exit.z},1.7,0.4)){
        finish({k:'leave',why:'pixelWorld',achieve:[...earned]});return;
      }
      const at=press&&!S.wasPress?station():null;
      if(at){use(at);S.swingT=0.5;S.crafting=true}
      else if(press&&!S.wasPress&&S.atBench){craft(S.pick);S.swingT=0.5;S.crafting=true}
      if(!press)S.crafting=false;
      if(press&&!S.crafting&&S.swingT<=0){swing();S.swingT=pack.club>0?0.2:0.28}
      if(alt&&(!S.wasAlt||S.throwT<=0)){throwHandful();S.throwT=0.4}
      if(tool&&!S.wasTool)pack.cycle();
      S.wasPress=press;S.wasAlt=alt;S.wasTool=tool;S.wasNav=!!nav;S.wasBack=back;
    }
    step(dt);
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':touchButtons());
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    chunks.update(o.low?4:6,cam.position);
    board();
    // hands: the club on the right, the handful beside it
    const sel=pack.selected,amount=sel?pack.have(sel)/(sel==='firewood'?6:8):0;
    heap.userData.fill(supplyColor(sel),sel?Math.min(1,0.08+amount):0);
    club.visible=pack.club>0;heap.position.x=club.visible?-0.2:0.2;
    const kick=Math.max(0,S.swingT)*1.6;
    club.rotation.x=-0.35-kick;
    hand.position.copy(cam.position);hand.quaternion.setFromEuler(cam.rotation);
    hand.visible=!A.watching;
    const at=A.watching?null:station();
    S.target=at;
    table.userData.show({aim:at?.z||0});
    const made=crucible.result;
    pot.userData.show({formula:crucible.formula(),hand:sel?supplyLabel(sel)+' x'+Math.floor(pack.have(sel)+1e-6):'',aim:at?.id||null,
      result:made?{label:made.label,formula:made.formula,bond:made.bond,known:made.known,mix:made.mix}:null});
    const last=crucible.held[crucible.held.length-1];
    pot.userData.fill(made?made.color:last?supplyColor(last):0,made?0.6:Math.min(1,crucible.held.length/8));
    const hit=A.watching||at?null:S.aim();
    aimBox.visible=!!hit&&MATERIALS[hit.id].hardness!==Infinity;
    if(aimBox.visible){aimBox.position.set(...G.center(hit.x,hit.y,hit.z));aimBox.scale.setScalar(Math.max(vs,0.16)*1.06)}
  };
  // spectating: the watcher gets the player's spot and view. TODO: world edits are not sent yet (docs/voxel.md).
  S.snap=()=>({x:walker.b.x,z:walker.b.z,y:walker.b.y,yw:+S.yaw.toFixed(3),pt:+S.pitch.toFixed(3),sd:S.seed});
  S.apply=q=>{
    if(Number.isFinite(q.x)&&Number.isFinite(q.z))walker.watch(0.1,q.x,q.z,Math.max(0,Math.min(10,q.y||0)));
    if(Number.isFinite(q.yw))S.yaw=q.yw;if(Number.isFinite(q.pt))S.pitch=q.pt;
  };
  onClear(()=>{chunks.dispose();bits.dispose();heap.children[0].dispose?.();scene.background=prevBg;scene.fog=prevFog});
  return S;
}

const ACH=[
  {id:'pixelMud',title:'Mud Pie',desc:'Made mud by throwing water on dirt'},
  {id:'pixelClub',title:'Whittled',desc:'Crafted a club from wood you broke off'},
  {id:'pixelMelt',title:'Running Metal',desc:'Got a metal hot enough to flow'},
  {id:'pixelKnown',title:'By the Book',desc:'Fused elements into something with a name of its own'},
  {id:'pixelNew',title:'Uncharted',desc:'Fused something the textbooks had to guess at'},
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
