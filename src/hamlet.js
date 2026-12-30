// A strange door into a half-timbered hamlet in a bowl of wooded hills. The sun is going down; something comes out of the trees.
// Three things answer it, none of them explained: the street lamps, the chapel bell and the glass sword on the altar.
// The rules are src/hamlet-rules.js (run by the solo visitor or the party lead), the land and sky src/hamlet-scenery.js,
// the models src/assets/hamlet*.js. This file places them, lights them, and turns the rules' state into what you see and hear.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {crossedDoor} from './stillwood.js';
import {spotted} from './room-mobs.js';
import {clamp,lerp,smoothstep,TAU} from './lib/math.js';
import {mulberry32} from './lib/rng.js';
import {createSwing} from './lib/melee.js';
import * as models from './assets/hamlet.js';
import {villageMaterial} from './assets/hamlet.js';
import {handOn} from './assets/classic-hand.js';
import {hamletRemainsModel} from './assets/hamlet-remains.js';
import {createHamlet,HOUSES,LAMPS,LAMP,BLOCKS,BOUNDS,WALL_Z,ROPE,ALTAR,WELL,ATTACK,CUT,NIGHT_AT,DAWN,LIMB_BITS,DRESSING,strikeHits,legsOf,inChapel,pushOut,ROLES} from './hamlet-rules.js';
import {groundMesh,boundaryWalls,createWood,createRidges,createSky,createMist,createSmoke,createFireflies,createPools,createStraw} from './hamlet-scenery.js';

const EYE=1.6;
const CHAPEL_AT={x:0,z:-37};
const DOOR={x:0,z:WALL_Z,face:0};
const PLASTER=[0xe9ddc0,0xd9c39a,0xe6c9b0,0xd5d9c4,0xefe6d2,0xddb48c];

/* ---------- the light of the day: keyframes the clock walks through, and the night and dawn it blends between ---------- */
const C=h=>new THREE.Color(h);
const key=(t,o)=>({t,...o});
const SKY=[
  key(0,{el:11,top:C(0x3f73b8),hor:C(0xf2b878),sun:C(0xffc070),glow:1,dir:C(0xffc88a),di:2.7,hs:C(0xbfd0f0),hg:C(0x7a6444),hi:1.05,fill:0.55,fc:C(0xffd9b0),stars:0,moon:0,cl:C(0xffd2a0),cd:C(0xa8708a),fog:[34,120],win:0,ridge:C(0x4a5a66)}),
  key(45,{el:6.5,top:C(0x35599c),hor:C(0xf09a58),sun:C(0xff9a48),glow:1,dir:C(0xffac62),di:2.5,hs:C(0xb0b8e0),hg:C(0x6e543c),hi:0.95,fill:0.5,fc:C(0xffc498),stars:0,moon:0,cl:C(0xffae70),cd:C(0x8c5478),fog:[32,112],win:0.15,ridge:C(0x49475a)}),
  key(66,{el:2.6,top:C(0x2c3f7c),hor:C(0xd9654a),sun:C(0xff6a30),glow:1,dir:C(0xff7a42),di:1.7,hs:C(0xa89ad0),hg:C(0x5e4a38),hi:1.2,fill:0.7,fc:C(0xc99ab0),stars:0.15,moon:0,cl:C(0xff7a58),cd:C(0x5a3a6a),fog:[28,100],win:0.6,ridge:C(0x342c46)}),
  key(80,{el:-2,top:C(0x141c48),hor:C(0x6a4266),sun:C(0xd04838),glow:0.55,dir:C(0x8a78b8),di:0.35,hs:C(0x8a8ed0),hg:C(0x3a3440),hi:1.25,fill:0.6,fc:C(0x7a86c0),stars:0.6,moon:0.5,cl:C(0x9a5070),cd:C(0x241c42),fog:[24,86],win:1,ridge:C(0x1c1a30)}),
  key(92,{el:-14,top:C(0x050a1e),hor:C(0x26365c),sun:C(0x203060),glow:0,dir:C(0x9cb6ff),di:1.25,hs:C(0x6a82c4),hg:C(0x222838),hi:0.95,fill:0.34,fc:C(0x5a6ca8),stars:1,moon:1,cl:C(0x39466c),cd:C(0x10152c),fog:[20,80],win:1,ridge:C(0x0d1224)}),
];
const DAWNKEY=key(0,{el:7,top:C(0x6a94d0),hor:C(0xf6b4a0),sun:C(0xffd0a0),glow:1,dir:C(0xffd2b0),di:2.6,hs:C(0xcfd8f8),hg:C(0x7a6650),hi:1.15,fill:0.6,fc:C(0xffd8c8),stars:0,moon:0,cl:C(0xffc8c0),cd:C(0xb080a8),fog:[36,130],win:0.2,ridge:C(0x5a6478)});
function blend(a,b,k,out){
  for(const n in a){
    const v=a[n];
    if(v.isColor)(out[n]??=new THREE.Color()).copy(v).lerp(b[n],k);
    else if(Array.isArray(v))out[n]=[lerp(v[0],b[n][0],k),lerp(v[1],b[n][1],k)];
    else out[n]=lerp(v,b[n],k);
  }
  return out;
}
const nightAt={},nowSky={};
function skyAt(t,dawnK){
  let i=0;while(i<SKY.length-2&&t>SKY[i+1].t)i++;
  const a=SKY[i],b=SKY[i+1],k=clamp((t-a.t)/(b.t-a.t),0,1);
  if(dawnK<=0)return blend(a,b,k,nowSky);
  blend(a,b,k,nightAt);
  return blend(nightAt,DAWNKEY,smoothstep(0,1,dawnK),nowSky);
}

export function hamletRoom({group,scene,cam,renderer,o,A,finish,onClear,seed=7}){
  const low=!!o.low,shadows=!low&&!!renderer?.shadowMap?.enabled;
  const rnd=mulberry32((seed*2654435761)>>>0||1);
  cam.fov=72;cam.near=0.08;cam.far=420;
  const prevBg=scene.background,air=new THREE.Color(0xf2b878);
  scene.background=air;scene.fog=new THREE.Fog(air.getHex(),34,120);

  /* ---- lights: a fixed set for the whole visit ---- */
  const hemi=new THREE.HemisphereLight(0xffffff,0x444444,1);
  const sunL=new THREE.DirectionalLight(0xffffff,2);
  const fill=new THREE.DirectionalLight(0xffffff,0.5);fill.position.set(14,9,16);
  group.add(hemi,sunL,sunL.target,fill);
  sunL.target.position.set(0,0,-20);
  if(shadows){
    sunL.castShadow=true;const s=sunL.shadow.camera;s.left=-36;s.right=36;s.top=36;s.bottom=-36;s.near=10;s.far=150;
    sunL.shadow.mapSize.set(2048,2048);sunL.shadow.bias=-0.0006;sunL.shadow.normalBias=0.06;
  }
  const point=(color,dist,x,y,z)=>{const l=new THREE.PointLight(color,0,dist,1.6);l.position.set(x,y,z);group.add(l);return l};
  const lampLights=Array.from({length:low?3:6},()=>point(0xffae52,12,0,2.6,0));
  const chapelLight=point(0xffb468,11,0,2.3,-43.6);
  const forgeLight=low?null:point(0xff6a22,8,12.4,1.3,-21);
  const gateLight=point(0xffd096,7,0,1.7,2.5);

  /* ---- the land and the sky ---- */
  const skyU=createSky(group);
  const ridges=createRidges(group,seed);
  const ground=groundMesh(low);group.add(ground);
  const wood=createWood(group,{low,seed,shadows});
  const mist=createMist(group,low);
  const pools=createPools(group);
  const straw=createStraw(group,low?220:460);

  /* ---- buildings ---- */
  const fixed=(m,x,z,ry=0,y=0)=>{m.position.set(x,y,z);m.rotation.y=ry;group.add(m);return m};
  const shade=m=>{if(shadows)m.traverse(q=>{if(q.isMesh&&!q.material.isMeshBasicMaterial&&!q.material.transparent){q.castShadow=true;q.receiveShadow=true}});return m};
  const chapel=shade(fixed(models.chapelModel({seed}),CHAPEL_AT.x,CHAPEL_AT.z));
  const houses=HOUSES.map((h,i)=>{
    const m=models.cottageModel({seed:(seed%97)*7+i*3+1,w:5,d:4.4,storeys:[1,2,2,1,1,2][i],roof:['thatch','slate','thatch','slate','thatch','slate'][i],
      wall:PLASTER[(i+seed)%PLASTER.length],smithy:h.smithy});
    return shade(fixed(m,h.x,h.z,h.face*Math.PI/2));
  });
  const smoke=createSmoke(group,houses.map((m,i)=>{
    const c=m.userData.chimney;if(!c)return null;
    m.updateMatrixWorld();return new THREE.Vector3(...c).applyMatrix4(m.matrixWorld).toArray();
  }).filter(Boolean),low);
  const well=shade(fixed(models.wellHouseModel(),WELL.x,WELL.z,Math.PI/2));
  const gate=shade(fixed(models.gateModel(),DOOR.x,DOOR.z,Math.PI));
  // the gate's arch is still; its door leaf hangs on a hinge of its own
  const gateStone=()=>{const g=new THREE.Group();g.position.copy(gate.position);g.rotation.copy(gate.rotation);for(const q of [...gate.children])if(q.isMesh&&q.name!=='beyond')g.add(q);return g};
  const lamps=LAMPS.map(([x,z],i)=>{const m=shade(fixed(models.lampPostModel(),x,z,x>0?-0.4:0.4+i));return {m,head:m.userData.head||[0,2.7,0]}});
  // dressings stand where the rules block them (DRESSING), so nobody walks through a cart
  const turns=[0.7,0.55,1.45,-0.8,0.5,-1.2,0.9,-2.3];
  const dressing=[models.cartModel({seed}),models.marketTableModel({seed}),models.washingLineModel({seed}),models.scarecrowModel({seed}),models.signpostModel({seed}),
    models.barrelsModel({seed}),models.barrelsModel({seed:seed+1}),models.cartModel({seed:seed+1})]
    .map((m,i)=>shade(fixed(m,DRESSING[i][0],DRESSING[i][1],turns[i])));
  // everything that never moves is baked into a few meshes, so the whole street costs a handful of draws
  const stillStone=villageMaterial();
  function bake(list,{cast=true,ao=true}={}){
    const geos=[],gone=[];
    for(const m of list){m.updateMatrixWorld(true);m.traverse(q=>{if(q.isMesh&&q.material===stillStone){geos.push(q.geometry.clone().applyMatrix4(q.matrixWorld));gone.push(q)}})}
    if(!geos.length)return;
    const geo=mergeGeometries(geos);
    for(const g of geos)g.dispose();
    for(const q of gone){q.removeFromParent();q.geometry.dispose()}
    const mesh=new THREE.Mesh(geo,stillStone);mesh.name='hamlet-still';mesh.castShadow=shadows&&cast;mesh.receiveShadow=shadows;mesh.userData.noAO=!ao;group.add(mesh);
  }
  // cottages: only the body stands still (doors and shutters swing); the washing line keeps its own, its sheets blow
  const bodies=houses.map(m=>{const g=new THREE.Group(),q=m.getObjectByName('body');if(!q)return g;m.updateMatrixWorld(true);q.matrixWorld.decompose(g.position,g.quaternion,g.scale);g.add(new THREE.Mesh(q.geometry,q.material));q.removeFromParent();return g});
  bake([...bodies,well,gateStone(),...lamps.map(l=>l.m),...dressing.filter((m,i)=>i!==2)]);
  bake(boundaryWalls(new THREE.Group()).children,{ao:false,cast:false});
  const solid=[];
  for(const [x,z] of LAMPS)solid.push({x,z,hw:0.1,hd:0.1});
  const chapelWalls=(chapel.userData.walls||[]).map(w=>({x:CHAPEL_AT.x+w.x,z:CHAPEL_AT.z+w.z,hw:w.hw,hd:w.hd}));
  const walls=[...BLOCKS.filter(b=>!(b.x===0&&b.hd>4)),...chapelWalls,...solid];

  /* ---- people, the thing, the sword ---- */
  const sim=createHamlet(seed);
  // only the big pieces of a walker throw shadows and take occlusion; buttons and fingers do not earn a draw each
  function slim(m,min,noAO){m.traverse(q=>{if(!q.isMesh)return;const n=(q.geometry.index||q.geometry.attributes.position).count/3;if(n<min)q.castShadow=false;if(noAO||n<min)q.userData.noAO=true});return m}
  const folks=sim.folks.map((f,i)=>{
    const m=slim(shade(models.villagerModel({role:ROLES[i],seed:seed+i})),600);group.add(m);m.position.set(f.x,0,f.z);
    // what would be left of them, made now so nothing new has to be compiled in the middle of the night
    const hat=shade(hamletRemainsModel({role:ROLES[i],seed:seed+i}));hat.visible=false;group.add(hat);
    return {m,x:f.x,z:f.z,f:f.f,was:'',hat,phase:rnd()*9};
  });
  const thing=slim(shade(models.nightThingModel()),450,true);thing.name='hamlet-night';thing.visible=false;group.add(thing);
  const thingLight=point(0xff5a30,3.6,0,2.2,0);
  const limbs={};   // loose limbs on the ground, one of each, hidden until cut
  for(const k of ['armL','armR','legL','legR']){const m=shade(models.nightThingLimb(k));m.visible=false;group.add(m);limbs[k]={m,t:0,vx:0,vz:0}}
  const altarSword=models.obsidianSwordModel();altarSword.position.set(-0.45,1.04,ALTAR.z);altarSword.rotation.set(0,0.12,-Math.PI/2);group.add(altarSword);
  const hand=new THREE.Group();hand.visible=false;group.add(hand);
  const blade=models.obsidianSwordModel();blade.scale.setScalar(0.58);hand.add(blade,shade(handOn({at:[0,0.002,0],dir:[0,1,0],along:[-1,0.15,0.15],me:o.avatarColors?.()})));
  // the aimed thing gleams when it is in reach; nothing is written anywhere
  const gleamTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=64;const g=cv.getContext('2d');
    const r=g.createRadialGradient(32,32,0,32,32,30);r.addColorStop(0,'rgba(255,246,220,1)');r.addColorStop(0.18,'rgba(255,230,170,0.5)');r.addColorStop(1,'rgba(255,200,120,0)');
    g.fillStyle=r;g.fillRect(0,0,64,64);g.fillStyle='rgba(255,250,235,0.9)';g.fillRect(31.4,4,1.2,56);g.fillRect(4,31.4,56,1.2);return new THREE.CanvasTexture(cv)})();
  const gleam=new THREE.Sprite(new THREE.SpriteMaterial({map:gleamTex,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,fog:false}));
  gleam.visible=false;gleam.renderOrder=20;group.add(gleam);
  const fireflies=createFireflies(group,seed,low);

  /* ---- the visitor ---- */
  const S={t:0,yaw:0,pitch:0,bloom:0.3,seed,sword:false,aim:null,shake:0,freeze:0,sim,wood,doorX:DOOR.x,doorZ:DOOR.z};
  S.dead=()=>sim.th.st==='dead';
  const th_alive=()=>sim.th.st!=='dead';
  const walker=S.walker=createRoomWalker({o,eye:EYE,x:0,z:0,collide:b=>{pushOut(b,0.36,walls);b.z=Math.min(b.z,BOUNDS.z1-0.4)}});
  const b=walker.b;
  const swing=createSwing({cooldown:0.55,active:[0.12,0.26]});
  let pending=false,hurtCool=0,struck=false,noted=false,wasPress=false,wasAlt=false,ambT=2,birdT=1,stride=0,prev=null,dawnSaid=false,thingSpeed=0,poundBeat=0,netT=0;
  const view={x:sim.th.x,z:sim.th.z,f:0,fallen:0,flinch:0};

  const far=(x,z,full=6,none=40)=>clamp(1-(Math.hypot(x-cam.position.x,z-cam.position.z)-full)/(none-full),0,1);
  const snd=(name,x,z,opts,full,none)=>{const v=x===undefined?1:far(x,z,full,none);if(v>0.02)o.snd(name,{...opts,v})};
  // a cry from across the village still carries, and comes from its side
  const cry=(name,x,z)=>o.snd(name,{v:0.55+0.45*far(x,z,9,60),pan:+(Math.sin(Math.atan2(x-cam.position.x,cam.position.z-z)-S.yaw)*0.85).toFixed(2)});
  const eyePose=()=>[b.x,b.y,b.z,S.yaw,S.pitch];
  const party=()=>A.party?.();
  const credit=id=>{if(party()&&id)o.roomEvent('credit',id==='me'?party().lead:id)};
  const act=(kind,data,pose,id)=>{if(sim.act(kind,data,pose,id)){credit(id);return true}return false};
  const players=()=>{
    const out=[{id:'me',x:b.x,z:b.z,alive:true}];
    for(const [id,{pose,at}] of o.roomPeers?.()||[])if(performance.now()-at<1800)out.push({id,x:pose[0],z:pose[2],alive:true});
    return out;
  };

  /* ---- what you can put your hand to ---- */
  const fwd=()=>[Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch)];
  function aimed(){
    let best=null,bs=1e9;
    const consider=(kind,i,x,y,z,reach,cone)=>{
      const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);
      if(d>reach)return;
      const dot=d<0.5?1:(Math.sin(S.yaw)*dx-Math.cos(S.yaw)*dz)/d;
      if(dot<cone)return;
      const s=d*(2-dot);if(s<bs){bs=s;best={kind,i,x,y,z}}
    };
    LAMPS.forEach(([x,z],i)=>{if(sim.canLamp(i))consider('lamp',i,x,lamps[i].head[1],z,LAMP.reach,0.6)});
    if(sim.canBell())consider('bell',0,ROPE.x,1.4,ROPE.z,ROPE.reach,0.55);
    if(!S.sword)consider('sword',0,altarSword.position.x+0.45,altarSword.position.y+0.05,ALTAR.z,ALTAR.reach,0.6);
    return best;
  }
  function use(a){
    if(a.kind==='sword'){S.sword=true;o.snd('hamletDraw');return}
    o.snd(a.kind==='lamp'?'hamletStrikeMatch':'hamletLatch');
    const data=a.kind==='lamp'?{i:a.i}:undefined;
    if(A.playing())act(a.kind,data,eyePose(),'me');else o.roomEvent(a.kind,data);
  }
  function strike(){
    const th=sim.th,pose=eyePose();
    // the clang of a blade turned aside by raised arms
    if(th.st==='attack'&&th.atk<ATTACK.wind){
      const dx=b.x-th.x,dz=b.z-th.z,d=Math.hypot(dx,dz)||1;
      if(d<CUT.open&&(Math.sin(th.f)*dx+Math.cos(th.f)*dz)/d>CUT.guard){o.snd('hamletParry');S.shake=0.12}
    }
    if(A.playing())act('cut',null,pose,'me');else o.roomEvent('cut',{p:+S.pitch.toFixed(3)});
  }
  S.partyInput=(kind,data,id,pose)=>{
    if(!pose||!A.playing())return;
    if(kind==='lamp'||kind==='bell')act(kind,data,pose,id);
    else if(kind==='cut'){const p=pose.slice(0,5);if(Number.isFinite(data?.p))p[4]=clamp(data.p,-1.3,1.3);act('cut',null,p,id)}
  };

  /* ---- turning the rules' state into the scene ---- */
  const remember=()=>({bell:sim.bellT,lamps:sim.lamps.map(l=>l.lit),on:sim.lamps.map(l=>l.on>0),st:sim.th.st,mask:sim.th.mask,folk:sim.folks.map(f=>f.st)});
  function changes(){
    const th=sim.th,now=remember();
    if(!prev){
      prev=now;
      sim.folks.forEach((f,i)=>{if(f.st==='caught')remains(i)});
      return;
    }
    if(now.bell!==prev.bell&&now.bell>0&&sim.t-now.bell<2){o.snd('hamletBell',{v:0.55+0.45*far(ROPE.x,ROPE.z,8,45)});S.bellSwing=0}
    now.lamps.forEach((lit,i)=>{
      const [x,z]=LAMPS[i];
      if(lit&&!prev.lamps[i])snd('hamletLamp',x,z);
      if(!lit&&prev.lamps[i]){snd('hamletGutter',x,z,{},6,50);straw.burst(x,2.7,z,10,0.3,0.6)}
      if(now.on[i]&&!prev.on[i]&&!A.playing())snd('hamletStrikeMatch',x,z);
    });
    if(now.st!==prev.st){
      if(now.st==='emerge')snd('hamletHowl',th.x,th.z,{},20,90);
      if(now.st==='attack')snd('hamletHiss',th.x,th.z);
      if(now.st==='scream')cry('hamletScream',th.x,th.z);
      if(now.st==='flinch')snd('hamletHiss',th.x,th.z);
      if(now.st==='pound')poundBeat=-1;
    }
    if(now.mask!==prev.mask){
      const gone=prev.mask&~now.mask;
      for(const [k,bit] of Object.entries(LIMB_BITS))if(gone&bit)drop(k);
      S.shake=0.3;S.freeze=0.13;o.snd('hamletCut');o.rumble?.(140,0.6,0.4);
      straw.burst(view.x,1.5,view.z,46,0.8,2.2);
      if(now.mask)snd('hamletShriek',view.x,view.z,{},14,60);
      else{o.snd('hamletCrumble');straw.burst(view.x,2.2,view.z,200,1.3,2.6)}
    }
    now.folk.forEach((st,i)=>{
      const f=sim.folks[i],was=prev.folk[i];
      if(st==='caught'&&was!=='caught'){remains(i);cry('hamletTaken',f.x,f.z);straw.burst(f.x,1.2,f.z,60,0.7,1.8)}
      if(st==='in'&&was!=='in')snd('hamletLatch',f.x,f.z,{},5,26);
      if(st==='cheer'&&was!=='cheer'){snd('hamletLatch',f.x,f.z,{},5,30);if(!dawnSaid){dawnSaid=true;o.snd('hamletCheer',{v:0.8})}}
    });
    prev=now;
  }
  function drop(k){
    const l=limbs[k],a=sim.th.f+(k.endsWith('L')?1.57:-1.57);
    l.m.visible=true;l.t=0;l.x=view.x+Math.sin(a)*0.5;l.z=view.z+Math.cos(a)*0.5;l.y=k.startsWith('arm')?1.7:0.8;l.vx=Math.sin(a)*1.6;l.vz=Math.cos(a)*1.6;l.vy=2;
    l.m.rotation.set(0,a+rnd()*0.6,0);
  }
  // what is left where someone was folded into the straw: their hat
  function remains(i){
    const v=folks[i],f=sim.folks[i];
    if(v.hat.visible)return;
    v.hat.visible=true;v.hat.position.set(f.x,0,f.z);v.hat.rotation.y=rnd()*TAU;
  }

  /* ---- per frame ---- */
  function villagers(dt){
    const th=sim.th,night=sim.night&&th.st!=='dead';
    sim.folks.forEach((f,i)=>{
      const v=folks[i];
      const hide=f.st==='in'||f.st==='caught';
      v.m.visible=!hide;
      const k=Math.min(1,dt*(A.playing()?30:9));
      if(hide||Math.hypot(f.x-v.x,f.z-v.z)>4){v.x=f.x;v.z=f.z}else{v.x+=(f.x-v.x)*k;v.z+=(f.z-v.z)*k}
      if(hide)return;
      let face=f.f;
      if(f.st==='work'&&!f.moving){
        if(f.role==='smith')face=Math.atan2(12.4-v.x,-21-v.z);
        else if(f.role==='baker')face=Math.atan2(-4.9-v.x,-16.4-v.z);
        else if(f.role==='widow')face=Math.atan2(WELL.x-v.x,WELL.z-v.z);
      }
      if(f.st==='cower')face=Math.atan2(th.x-v.x,th.z-v.z);
      v.f+=Math.atan2(Math.sin(face-v.f),Math.cos(face-v.f))*Math.min(1,dt*10);
      v.m.position.set(v.x,0,v.z);v.m.rotation.y=v.f;
      const run=f.st==='home'||f.st==='shelter';
      v.m.userData.pose?.(S.t+v.phase,{speed:f.moving?(run?5.5:1.6):0,state:f.st==='cheer'&&!f.moving?'cheer':f.st==='work'?'work':f.st,
        scared:f.st==='cower'?1:run&&night?0.85:f.st==='shelter'?0.5:0,fallen:0,attack:0});
    });
  }
  function creature(dt){
    const th=sim.th,hidden=th.st==='none'||th.st==='away';
    const dead=th.st==='dead',since=dead?sim.t-sim.deadT:0;
    thing.visible=sim.night&&!hidden&&!(dead&&since>2.4)||dead&&since<2.4;
    const k=Math.min(1,dt*(A.playing()?25:10)),ox=view.x,oz=view.z;
    if(Math.hypot(th.x-view.x,th.z-view.z)>6){view.x=th.x;view.z=th.z;view.f=th.f}
    else if(S.freeze<=0){view.x+=(th.x-view.x)*k;view.z+=(th.z-view.z)*k;view.f+=Math.atan2(Math.sin(th.f-view.f),Math.cos(th.f-view.f))*Math.min(1,dt*12)}
    thingSpeed=dt>0?lerp(thingSpeed,Math.min(12,Math.hypot(view.x-ox,view.z-oz)/dt),Math.min(1,dt*8)):thingSpeed;
    const y=th.st==='emerge'?-0.5*(1-clamp(th.t/1.1,0,1)):0,shrink=dead?1-smoothstep(1.2,2.4,since):1;
    thing.position.set(view.x,y-(dead?smoothstep(1,2.4,since)*0.5:0),view.z);thing.rotation.y=view.f;thing.scale.setScalar(Math.max(0.01,shrink));
    if(dead&&since>0.6&&since<2.2&&Math.random()<dt*14)straw.burst(view.x,1.6,view.z,8,0.7,1.2);
    const lampNear=th.st==='circle'||th.st==='flinch'||th.st==='scream';
    view.flinch+=((th.st==='flinch'?1:th.st==='circle'?0.4+0.4*Math.max(0,Math.sin(S.t*2.3)):0)-view.flinch)*Math.min(1,dt*9);
    let attack=0;
    if(th.st==='attack')attack=th.atk<0?0.5:th.atk<ATTACK.wind?th.atk/ATTACK.wind*0.5:0.5+clamp((th.atk-ATTACK.wind)/0.3,0,0.35);
    else if(th.st==='recover')attack=0.85+0.15*clamp(th.t/ATTACK.recover,0,1);
    if(S.freeze<=0)thing.userData.pose?.(S.t,{speed:thingSpeed,state:th.st==='pound'||th.st==='scream'?th.st:dead?'dead':attack?'attack':thingSpeed>5?'run':thingSpeed>0.3?'walk':'idle',
      attack,fallen:dead?clamp(since/0.9,0,1):0,limbs:th.mask,flinch:lampNear?view.flinch:0});
    thingLight.position.set(view.x+Math.sin(view.f)*0.7,legsOf(th.mask)?2.1:0.9,view.z+Math.cos(view.f)*0.7);
    thingLight.intensity=thing.visible&&!dead?1.1:0;
    // its footfalls, heard before it is seen
    if(thing.visible&&!dead){
      stride+=Math.hypot(view.x-ox,view.z-oz);
      if(stride>(legsOf(th.mask)===2?2:1.35)){stride=0;snd('hamletStep',view.x,view.z,{},4,34)}
    }
    if(th.st==='pound'){
      const beat=Math.floor(th.pound/1.5);
      if(beat!==poundBeat){poundBeat=beat;const d=HOUSES[th.ti]?.door;if(d){cry('hamletPound',d.x,d.z);straw.burst(d.x,1.6,d.z,3,0.3,0.4)}
        if(beat%3===1)cry('hamletScream',view.x,view.z)}
    }
    // loose limbs
    for(const l of Object.values(limbs)){
      if(!l.m.visible||l.x===undefined)continue;
      l.t+=dt;
      if(l.y>0.08){l.vy-=9*dt;l.y=Math.max(0.08,l.y+l.vy*dt);l.x+=l.vx*dt;l.z+=l.vz*dt}
      l.m.position.set(l.x,l.y-0.06-(dead?smoothstep(4,8,since)*0.6:0),l.z);
      if(dead&&since>8)l.m.visible=false;
      l.m.userData.pose?.(S.t,{twitch:clamp(1-(l.t-0.4)/6,0,1)});
    }
  }
  function atmosphere(dt){
    const dawnK=sim.th.st==='dead'?clamp((sim.t-sim.deadT)/DAWN,0,1):0;
    const k=skyAt(sim.t,dawnK);
    const night=smoothstep(66,92,sim.t)*(1-dawnK);
    air.copy(k.hor);scene.fog.color.copy(k.hor);scene.fog.near=k.fog[0];scene.fog.far=k.fog[1];
    skyU.uTop.value.copy(k.top);skyU.uHor.value.copy(k.hor);skyU.uSunC.value.copy(k.sun);skyU.uGlow.value=k.glow;
    skyU.uStars.value=k.stars;skyU.uMoonK.value=k.moon;skyU.uCloud.value.copy(k.cl);skyU.uCloudD.value.copy(k.cd);skyU.uT.value=S.t;
    const el=k.el*Math.PI/180,az=dawnK>0.5?0.75:-0.2;   // it sets beyond the chapel, and comes up to the north-east
    skyU.uSun.value.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
    skyU.uMoon.value.set(0.42,0.36,-0.7).normalize();
    // one lamp in the sky: the sun while it is up, then the moon from behind your shoulder
    const moonUp=sim.t>82&&dawnK<0.25;
    if(moonUp)sunL.position.set(16,34,4);
    else{const e=Math.max(0.16,el+0.12);sunL.position.set(Math.sin(az)*Math.cos(e)*70,Math.sin(e)*70,-20-Math.cos(az)*Math.cos(e)*70)}
    sunL.color.copy(k.dir);sunL.intensity=k.di*(moonUp?smoothstep(82,88,sim.t)*(1-dawnK*4):sim.t>76&&dawnK<=0?clamp((82-sim.t)/6,0.25,1):1);
    hemi.color.copy(k.hs);hemi.groundColor.copy(k.hg);hemi.intensity=k.hi;fill.color.copy(k.fc);fill.intensity=k.fill;
    for(const r of ridges)r.material.color.copy(k.ridge).lerp(k.hor,1-r.userData.k);
    mist.U.uT.value=S.t;mist.U.uK.value=night*0.9;mist.U.uC.value.copy(k.hor).multiplyScalar(1.35);
    wood.UT.value=S.t;
    fireflies.uT.value=S.t;fireflies.uK.value=smoothstep(45,66,sim.t)*(1-smoothstep(80,86,sim.t))+dawnK*0.3;
    smoke.uT.value=S.t;smoke.uK.value=1-night*0.55;smoke.uC.value.copy(k.hor).lerp(k.hs,0.5).multiplyScalar(night>0.5?0.55:0.9);
    fireflies.uH.value=smoke.uH.value=(renderer?.domElement?.height||720)*0.7;
    S.bloom=0.24+0.22*night;

    // lamps: flame, pool and the light they give
    const lit=[];
    sim.lamps.forEach((l,i)=>{
      const flame=l.lit?1:l.on>0?clamp(l.on/LAMP.light,0.05,1):0;
      lamps[i].m.userData.pose?.(S.t+i*3,{lit:flame});
      pools[i].U.uK.value=flame*(0.25+0.75*smoothstep(40,85,sim.t))*(1-dawnK*0.8);pools[i].U.uT.value=S.t+i;
      if(flame)lit.push({i,flame,d:Math.hypot(LAMPS[i][0]-b.x,LAMPS[i][1]-b.z)});
    });
    const show=low?lit.sort((p,q)=>p.d-q.d).slice(0,3):lit;
    lampLights.forEach((light,n)=>{
      // on full quality each lamp keeps its own light; on low the three nearest lit ones share
      const q=low?show[n]:show.find(s=>s.i===n);
      if(!q){light.intensity=0;return}
      const [x,z]=LAMPS[q.i];light.position.set(x,2.55,z);
      light.intensity=q.flame*(4+13*smoothstep(30,88,sim.t)*(1-dawnK*0.7))*(0.93+0.07*Math.sin(S.t*11+q.i)*Math.sin(S.t*6.7));
    });
    // windows, shutters, the battered door
    houses.forEach((m,i)=>{
      const home=sim.occupants(i).length>0,th=sim.th;
      const at=th.st==='pound'&&th.ti===i;
      m.userData.pose?.(S.t+i,{lit:clamp(k.win*(home?1:0.55),0,1),shutters:home&&sim.night&&th.st!=='dead'?smoothstep(NIGHT_AT,NIGHT_AT+4,sim.t):0,door:at?-1:0,forge:sim.night&&th.st!=='dead'?0.45:0.9});
    });
    if(forgeLight)forgeLight.intensity=(sim.night&&th_alive()?3:7)*(0.85+0.15*Math.sin(S.t*9)*Math.sin(S.t*5.3));
    S.bellSwing=(S.bellSwing??9)+dt;
    const dusk=smoothstep(52,74,sim.t)*(1-dawnK);
    if(chapel.userData.lift)chapel.userData.lift.value=0.05+0.09*dusk;
    chapel.userData.pose?.(S.t,{lit:1,dusk,ring:S.bellSwing<3.6?Math.sin(S.bellSwing*5.6)*(1-S.bellSwing/3.6):0});
    chapelLight.intensity=(9+3*night)*(0.95+0.05*Math.sin(S.t*8.3)*Math.sin(S.t*3.1));
    const nearGate=Math.hypot(b.x-DOOR.x,b.z-DOOR.z)<2.6,dead=sim.th.st==='dead';
    gate.userData.pose?.(S.t,{open:nearGate||dead?1:0});
    gateLight.intensity=4+(dead?6*dawnK+2*Math.sin(S.t*3):0);

    // beds of sound
    if((ambT-=dt)<=0){
      ambT=0.35+Math.random()*0.9;
      if(night>0.3||sim.t>52&&!dawnK){if(Math.random()<0.8)o.snd('hamletCricket',{v:Math.random(),pan:Math.random()*1.6-0.8})}
      if(night>0.5&&Math.random()<0.18)o.snd('hamletWind',{v:1});
    }
    if((birdT-=dt)<=0){
      birdT=dawnK>0.2?0.3+Math.random()*0.8:2.5+Math.random()*4;
      if(dawnK>0.2||sim.t<55)o.snd('hamletBird',{v:dawnK?1:0.7,pan:Math.random()*1.8-0.9,k:Math.random()*5|0});
    }
  }
  

  const offset=new THREE.Vector3(),tilt=new THREE.Quaternion(),eul=new THREE.Euler();
  function holdSword(){
    hand.visible=S.sword&&!(sim.th.st==='dead'&&sim.t-sim.deadT>3);
    if(!hand.visible)return;
    const p=swing.pose(S.t),moving=walker.ev?.moving?1:0;
    offset.set(0.45-Math.max(0,p)*0.42,-0.47+Math.sin(b.bob*2)*0.012*moving-p*0.05,-0.66-Math.max(0,p)*0.14).applyQuaternion(cam.quaternion);
    hand.position.copy(cam.position).add(offset);
    // blade up and forward at rest; a swing winds it back over the right shoulder and brings it down across
    eul.set(-0.9-p*0.95,-0.15+Math.max(0,p)*0.5,-0.34+Math.max(0,p)*0.9,'YXZ');
    hand.quaternion.copy(cam.quaternion).multiply(tilt.setFromEuler(eul));
    blade.userData.pose?.(S.t,{glint:0.5+0.5*Math.sin(S.t*1.7)});
  }

  function look(){
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    if(S.shake>0){cam.rotation.z=Math.sin(S.t*70)*S.shake*0.06;cam.rotation.x+=Math.sin(S.t*53)*S.shake*0.04}
  }

  S.update=(dt,input)=>{
    if(warmed===3)S.beforeRender();
    S.t+=dt;
    if(S.shake>0)S.shake=Math.max(0,S.shake-dt);
    if(S.freeze>0)S.freeze-=dt;
    if(!A.watching){
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      const ox=b.x,oz=b.z;
      walker.step(dt,input,S.yaw);
      if(A.playing())sim.step(dt,players(),e=>{if(e.k==='cut'&&e.by!=='me')credit(e.by)});
      else coast(dt);
      const press=!!input.press&&!wasPress;wasPress=!!input.press;
      const alt=!!input.alternate&&!wasAlt;wasAlt=!!input.alternate;
      const a=aimed();S.aim=a;
      if(press&&a)use(a);
      else if((alt||press)&&S.sword&&swing.try(S.t)){o.snd('hamletSwing');pending=true}
      if(pending&&swing.hitWindow(S.t)){pending=false;strike()}
      // the thing's blow, taken by each visitor for their own skin
      const th=sim.th;
      if(hurtCool>0)hurtCool-=dt;
      if(th.st!=='attack'&&th.st!=='recover'||th.atk<ATTACK.wind)struck=false;
      else if(!struck){
        struck=true;
        if(sim.night&&hurtCool<=0&&b.y<1.2&&!inChapel(b.x,b.z)&&strikeHits(th,b.x,b.z)){
          hurtCool=1.3;S.shake=0.35;o.snd('hamletStruck');o.hurtFx?.();o.rumble?.(220,0.9,0.5);
          if(o.damage()){finish({k:'dead',why:'hamlet'});return}
        }
      }
      if(b.y<1.3&&crossedDoor(ox,oz,b.x,b.z,DOOR,0.9)){
        const dead=th.st==='dead';
        o.snd('door');finish(dead?{k:'win',why:'hamlet',saved:sim.alive(),total:sim.folks.length}:{k:'leave',why:'hamlet'});return;
      }
      if(!noted&&thing.visible&&th_alive()&&spotted([b.x,EYE+b.y,b.z],fwd(),[th.x,1.5,th.z],30)){noted=true;o.mob?.('nightthing',seed)}
      o.hud('');
    }else{
      o.hud('<small>'+(A.label||'')+'</small>');coast(dt);
    }
    look();
    changes();
    villagers(dt);
    creature(dt);
    atmosphere(dt);
    straw.update(dt);
    holdSword();
    const a=!A.watching&&S.aim;
    gleam.visible=!!a;
    if(a){
      gleam.position.set(a.x,a.y,a.z);
      const d=Math.hypot(a.x-b.x,a.z-b.z);
      gleam.scale.setScalar((0.16+0.04*Math.sin(S.t*5))*clamp(d*0.6,0.7,1.6));gleam.material.opacity=0.75+0.25*Math.sin(S.t*3.4);
    }
    altarSword.visible=!S.sword;
    altarSword.userData.pose?.(S.t,{glint:0.5+0.5*Math.sin(S.t*2.6)});
  };
  // between the lead's snapshots, let the clock and the blows run on
  function coast(dt){
    sim.t+=dt;sim.th.t+=dt;if(sim.th.st==='attack')sim.th.atk+=dt;if(sim.th.st==='pound')sim.th.pound+=dt;
    for(const l of sim.lamps)if(l.on&&!l.lit)l.on=Math.min(LAMP.light,l.on+dt);
  }
  S.aimed=()=>!!S.aim;

  S.snap=()=>({sd:seed,x:+b.x.toFixed(2),z:+b.z.toFixed(2),y:+b.y.toFixed(2),yaw:+S.yaw.toFixed(3),pitch:+S.pitch.toFixed(3),sword:S.sword?1:0,sw:+swing.phase(S.t).toFixed(2),...sim.save()});
  // the lead's state: everyone else follows it, and takes it over if the lead changes
  // a late joiner (or a long gap) takes the village as it stands, without replaying what happened in it
  S.partyApply=q=>{if(!q)return;const was=sim.t;if(sim.load(q)&&Math.abs(sim.t-was)>3){prev=null;view.x=sim.th.x;view.z=sim.th.z}};
  S.apply=q=>{
    if(![q.x,q.z,q.y,q.yaw,q.pitch].every(Number.isFinite))return;
    sim.load(q);
    S.yaw=q.yaw;S.pitch=clamp(q.pitch,-MOVE.roomPitch,MOVE.roomPitch);
    S.sword=!!q.sword;
    if(q.sw<0.2&&swing.phase(S.t)>=1)swing.try(S.t);
    walker.watch(0.1,q.x,q.z,clamp(q.y,0,3));
  };
  let warmed=0,shown=null,dead=false;
  wood.ready.then(()=>{if(!dead&&warmed===4)warmed=0});
  S.beforeRender=()=>{
    if(warmed===0){
      shown=[];// (and nothing culled, so what is behind you is made too)
      group.traverse(q=>{const hid=!q.visible;if(!hid&&!q.frustumCulled)return;shown.push({q,hid,s:hid&&q.scale.clone(),c:q.frustumCulled});if(hid){q.visible=true;q.scale.setScalar(1e-4)}q.frustumCulled=false});warmed=1;
    }else if(warmed<3){warmed++;
    }else if(warmed===3){
      for(const {q,hid,s,c} of shown){if(hid){q.visible=false;q.scale.copy(s)}q.frustumCulled=c}
      shown=null;warmed=4;
    }
  };
  onClear(()=>{dead=true;wood.dispose();scene.fog=null;scene.background=prevBg;gleamTex.dispose()});
  atmosphere(0);look();
  return S;
}
