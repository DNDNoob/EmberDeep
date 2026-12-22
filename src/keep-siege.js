// Keep Siege: a strange door onto a tower defense field you walk around in. One side holds the keep, the other sends imps down the road,
// and a computer player takes any side nobody picks. The rules (economy, soldiers, towers, the computer players, the wire format) are in
// src/keep-siege-rules.js and the models in src/assets/siege.js; this file builds the field, reads the player's controls and draws the match.
// The party leader steps the match; guests send intents with o.roomEvent and draw the leader's shared copy.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {crossedDoor} from './stillwood.js';
import {spotted} from './room-mobs.js';
import {clamp,TAU} from './lib/math.js';
import {mulberry32} from './lib/rng.js';
import {inArc,arcTargets,createSwing} from './lib/melee.js';
import * as mats from './lib/materials.js';
import {stillwoodProp,natureMaterial} from './assets/props.js';
import {marketPersonModel} from './assets/market.js';
import {siegeGruntModel,siegeRunnerModel,siegeBruteModel,siegeGuardModel,siegeSwordModel,siegeCleaverModel,siegeArrowTowerModel,siegeCannonModel,
  siegeSpikesModel,siegeKeepModel,siegeBarracksModel,siegeTentModel,siegeGateModel} from './assets/siege.js';
import * as K from './keep-siege-rules.js';

const EYE=1.6,DOOR={x:0,z:K.FIELD.hd,face:0};
const SOLDIER={grunt:[siegeGruntModel,1.25,'siegeGrunt'],runner:[siegeRunnerModel,1.25,'siegeRunner'],brute:[siegeBruteModel,1.25,'siegeBrute'],guard:[siegeGuardModel,1.3,'siegeGuard']};
const TOWERS={arrow:[siegeArrowTowerModel,2.45],cannon:[siegeCannonModel,1.6]};
const SIDE_HEX={def:'#8fc0ff',atk:'#ff8a6a'};

export function keepSiegeRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  cam.fov=72;cam.near=0.08;cam.far=160;
  const prevBg=scene.background,prevFog=scene.fog,sky=new THREE.Color(0x6d7fa8);
  scene.background=sky;scene.fog=new THREE.Fog(0x6d7fa8,34,92);
  let gone=false;
  onClear(()=>{gone=true;scene.background=prevBg;scene.fog=prevFog});
  const add=(obj,x=0,y=0,z=0,ry=0)=>{obj.position.set(x,y,z);obj.rotation.y=ry;group.add(obj);return obj};
  const box=(mat,w,h,d,x,y,z,ry=0)=>add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat),x,y,z,ry);

  // ---- light: a low evening sun, warm fires at both ends, the keep brightest -------------------------------------------------
  group.add(new THREE.HemisphereLight(0xc5d2f2,0x4a3a28,1.0));
  const sun=new THREE.DirectionalLight(0xffd7a0,1.5);sun.position.set(-18,16,14);group.add(sun);
  const flames=[];
  const fire=(x,y,z,power,range,post=true)=>{
    const l=new THREE.PointLight(0xff9a48,power,range,1.8);l.position.set(x,y+0.15,z);group.add(l);
    if(post)box(mats.wood({color:0x4a3020}),0.14,y,0.14,x,y/2,z);
    const f=add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16),mats.glow({color:0xffb45a})),x,y+0.12,z);
    flames.push({f,l,power,ph:x*3+z});
  };
  fire(17.4,2.2,-2.6,22,14);fire(17.4,2.2,2.6,22,14);fire(-16.6,1.7,6,9,10);fire(-5.4,1.6,9.6,7,9);fire(5.4,1.6,9.6,7,9);

  // ---- ground, road, fence ------------------------------------------------------------------------------------------------
  const grass=mats.stone({color:0x55713a,roughness:1}),dirt=mats.stone({color:0x8b6c45,roughness:1}),timber=mats.wood({color:0x5d4129});
  const flatStone=mats.stone({color:0x97928a,roughness:0.95}),inner=mats.stone({color:0x6f6b63,roughness:1});
  add(new THREE.Mesh(new THREE.PlaneGeometry(90,70).rotateX(-Math.PI/2),grass),0,-0.005,0);
  for(let i=0;i<K.ROAD.length-1;i++){
    const [ax,az]=K.ROAD[i],[bx,bz]=K.ROAD[i+1],len=Math.hypot(bx-ax,bz-az);
    box(dirt,len,0.04,2.3,(ax+bx)/2,0.012+i*0.0004,(az+bz)/2,Math.atan2(-(bz-az),bx-ax));
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,0.04,20),dirt),bx,0.014,bz);
  }
  const {hw,hd}=K.FIELD;
  {
    const posts=[];
    for(let x=-hw;x<=hw;x+=2){posts.push([x,-hd]);if(Math.abs(x)>1)posts.push([x,hd])}
    for(let z=-hd+2;z<hd;z+=2)posts.push([-hw,z],[hw,z]);
    const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(0.18,1.1,0.18),timber,posts.length),m=new THREE.Matrix4();
    posts.forEach(([x,z],i)=>inst.setMatrixAt(i,m.makeTranslation(x,0.55,z)));group.add(inst);
    for(const y of [0.55,0.92]){
      box(timber,hw*2,0.09,0.07,0,y,-hd);
      for(const s of [-1,1]){box(timber,hw-1,0.09,0.07,s*(hw+1)/2,y,hd);box(timber,0.07,0.09,hd*2,s*hw,y,0)}
    }
  }
  // the door home, in the middle of the near fence
  for(const x of [-0.72,0.72])box(timber,0.18,2.4,0.22,x,1.2,hd);
  box(timber,1.65,0.2,0.24,0,2.38,hd);
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.26,2.26),mats.glow({color:0x140d08,side:THREE.DoubleSide})),0,1.13,hd+0.28,Math.PI);
  const doorLight=new THREE.PointLight(0xffd2a0,3,5,2);doorLight.position.set(0,1.8,hd-0.6);group.add(doorLight);
  // firs beyond the fence
  {
    const rnd=mulberry32((seed>>>0)+11),spots=[];
    for(let i=0;i<46;i++){
      const side=i%4,u=rnd(),out=2.5+rnd()*9;
      spots.push(side===0?[-hw-out,(u-0.5)*2*hd]:side===1?[hw+out,(u-0.5)*2*hd]:side===2?[(u-0.5)*2*(hw+6),-hd-1.5-out]:[(u<0.5?-1:1)*(4+rnd()*(hw-4)),hd+out]);
    }
    const mat=natureMaterial({Q:1,sway:0,bend:0.004});
    [0,1].forEach(v=>stillwoodProp('fir'+v,seed%3).then(prop=>{
      if(gone)return;
      const mine=spots.filter((_,i)=>i%2===v),inst=new THREE.InstancedMesh(prop.far.clone(),mat,mine.length),q=new THREE.Quaternion(),m=new THREE.Matrix4(),p=new THREE.Vector3(),sc=new THREE.Vector3();
      mine.forEach(([x,z],i)=>{const k=0.75+((i*37)%10)/20;q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,i*2.4);inst.setMatrixAt(i,m.compose(p.set(x,0,z),q,sc.setScalar(k)))});
      inst.frustumCulled=false;group.add(inst);
    }).catch(()=>{}));
  }

  // ---- the two ends -------------------------------------------------------------------------------------------------------
  const keep=add(siegeKeepModel(),19.7,0,0);
  add(siegeBarracksModel(),K.BARRACKS.x,0,K.BARRACKS.z+1.5);
  add(siegeTentModel(),K.CAMP.x,0,K.CAMP.z+2.1);
  add(siegeTentModel(),-19.4,0,-7.5,-1.1);
  add(siegeTentModel(),-15.6,0,-10.4,-0.4).scale.setScalar(0.8);
  {const [ax,az]=K.ROAD[0],[bx,bz]=K.ROAD[1];add(siegeGateModel(),ax+0.5,0,az-0.4,Math.atan2(-(bz-az),bx-ax))}

  // ---- signs: everything a player needs is painted in the field -----------------------------------------------------------------
  function sign(w,h,px,x,y,z,ry=0){
    const c=document.createElement('canvas');c.width=px;c.height=Math.round(px*h/w);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
    add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex})),x,y,z,ry);
    let key=null;
    return {draw(k,fn){
      if(k===key)return;key=k;
      const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
      g.fillStyle='#24180f';g.fillRect(0,0,c.width,c.height);
      g.strokeStyle='#b78a4a';g.lineWidth=Math.max(6,px/90);g.strokeRect(g.lineWidth,g.lineWidth,c.width-2*g.lineWidth,c.height-2*g.lineWidth);
      g.textAlign='center';g.textBaseline='middle';
      fn(g,c.width,c.height);tex.needsUpdate=true;
    }};
  }
  const text=(g,s,x,y,size,color='#f6e8c8',max)=>{g.font='700 '+size+'px Georgia, serif';g.fillStyle=color;g.fillText(s,x,y,max)};
  const post=(x,z,h)=>box(timber,0.16,h,0.16,x,h/2,z);
  for(const x of [-5.6,5.6])post(x,-hd-0.1,7);
  sign(10.4,1.3,1024,0,6.45,-hd).draw('title',(g,w,h)=>text(g,'⚔ KEEP SIEGE ⚔',w/2,h/2+4,88,'#ffd27a'));
  const board=sign(10.4,4.5,1024,0,3.45,-hd);
  const padSign={},padRing={};
  for(const side of K.SIDES){
    const p=K.PADS[side],color=side==='def'?0x3d74c4:0xbf4128;
    add(new THREE.Mesh(new THREE.CylinderGeometry(1,1.08,0.07,28),mats.stone({color:0x77726a})),p.x,0.03,p.z);
    padRing[side]=add(new THREE.Mesh(new THREE.RingGeometry(0.6,0.82,32).rotateX(-Math.PI/2),mats.glow({color})),p.x,0.075,p.z);
    post(p.x-0.95,p.z-1.25,1.2);post(p.x+0.95,p.z-1.25,1.2);
    padSign[side]=sign(2.3,1.3,640,p.x,1.6,p.z-1.16);
  }
  const barracksSign=sign(1.7,0.62,512,K.BARRACKS.x-1.6,1.45,K.BARRACKS.z+0.55,Math.PI+0.35);post(K.BARRACKS.x-1.6,K.BARRACKS.z+0.62,1.2);
  const campSign=sign(2,0.9,512,K.CAMP.x+2,1.55,K.CAMP.z+0.6,Math.PI-0.35);post(K.CAMP.x+2,K.CAMP.z+0.67,1.2);
  const hpSign=sign(3.4,0.7,512,18.62,3.75,0,-Math.PI/2);

  // ---- plots and the highlight on what you are about to use --------------------------------------------------------------------
  for(const p of K.PLOTS){
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.18,0.12,8),flatStone),p.x,0.05,p.z,0.4);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,0.02,8),inner),p.x,0.12,p.z,0.4);
  }
  const hiMat=new THREE.MeshBasicMaterial({color:0x8dff8a,transparent:true,opacity:0.8,depthWrite:false});
  const plotHi=add(new THREE.Mesh(new THREE.RingGeometry(1.12,1.32,8).rotateX(-Math.PI/2),hiMat),0,0.14,0);
  const tileHi=add(new THREE.Mesh(new THREE.RingGeometry(1,1.2,4,1,Math.PI/4).rotateX(-Math.PI/2),hiMat),0,0.07,0);
  plotHi.visible=tileHi.visible=false;

  // ---- the match ----------------------------------------------------------------------------------------------------------
  const G=K.newSiege(seed);
  const me=o.me?.()||{id:'me',name:'Player'},myId=String(me.id??'me');
  const present=()=>{const party=o.party?.();return party?[...party.members.keys()].map(String):[myId]};
  const peer=id=>{for(const [k,v] of o.roomPeers?.()||[])if(String(k)===id)return v;return null};
  const nameOf=id=>id===myId?me.name:peer(id)?.peer?.name||'Player';
  const clean=s=>String(s).replace(/[<>&"'\u0000-\u001f]/g,'').slice(0,16)||'Player';

  const S={t:0,yaw:0,pitch:-0.04,bloom:0.3,seed,everyonePlays:true,G};
  const walker=S.walker=createRoomWalker({o,eye:EYE,x:0,z:hd-1.4,collide:b=>{
    const out=(x,z,r)=>{let dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz);if(d<r){if(d<1e-4){dx=0;dz=1;d=1}b.x=x+dx/d*r;b.z=z+dz/d*r}};
    const wall=(x,z,w,d)=>{if(Math.abs(b.x-x)<w&&Math.abs(b.z-z)<d){const px=w-Math.abs(b.x-x),pz=d-Math.abs(b.z-z);if(px<pz)b.x=x+Math.sign(b.x-x||1)*w;else b.z=z+Math.sign(b.z-z||1)*d}};
    G.towers.forEach((tw,i)=>{if(tw)out(K.PLOTS[i].x,K.PLOTS[i].z,tw.type==='cannon'?1.05:0.9)});
    wall(20.2,0,2.2,3.45);wall(K.BARRACKS.x,K.BARRACKS.z+1.5,1.3,1.1);out(K.CAMP.x,K.CAMP.z+2.1,1.75);out(-19.4,-7.5,1.75);out(-15.6,-10.4,1.4);
    wall(0,-hd,5.7,0.45);
    for(const side of K.SIDES)wall(K.PADS[side].x,K.PADS[side].z-1.2,1.2,0.28);
    b.x=clamp(b.x,-hw+0.35,hw-0.35);
    b.z=clamp(b.z,-hd+0.35,Math.abs(b.x)<0.55?hd+0.6:hd-0.35);
  }});
  const b=walker.b;

  // ---- drawing the match: soldiers, towers, spikes, shots ----------------------------------------------------------------------
  const barBack=new THREE.SpriteMaterial({color:0x1a0f0c}),barFill={def:new THREE.SpriteMaterial({color:0x72b4ff}),atk:new THREE.SpriteMaterial({color:0xff6a48}),tower:new THREE.SpriteMaterial({color:0x8fe07a})};
  const makeBar=(fill,y,w)=>{
    const g=new THREE.Group(),back=new THREE.Sprite(barBack),front=new THREE.Sprite(fill);
    back.scale.set(w+0.06,0.13,1);front.scale.set(w,0.08,1);front.renderOrder=2;
    g.add(back,front);g.position.y=y;
    // the fill keeps its left end where the empty bar starts: the anchor moves instead of the sprite, so it holds from any side
    g.userData.set=k=>{g.visible=k<0.999;const f=Math.max(0.02,k);front.scale.x=w*f;front.center.set(0.5/f,0.5)};
    return g;
  };
  const soldiers=new Map(),towers=K.PLOTS.map(()=>null),traps=new Map(),fx=[];
  const puff=(x,y,z,color,size,life=0.35)=>{
    const m=add(new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false})),x,y,z);
    fx.push({m,life,age:0,tick:k=>{m.scale.setScalar(size*(0.25+k));m.material.opacity=0.85*(1-k)}});
  };
  const near=(x,z)=>clamp(1-Math.hypot(x-b.x,z-b.z)/34,0.15,1);
  function shot(i,tw){
    const p=K.PLOTS[i],cannon=tw.type==='cannon',h=TOWERS[tw.type][1];
    const from=new THREE.Vector3(p.x,h,p.z),to=new THREE.Vector3(tw.tx,0.6,tw.tz);
    if(cannon){
      o.snd('siegeBoom',{v:near(p.x,p.z)});
      const ball=add(new THREE.Mesh(new THREE.SphereGeometry(0.17,8,6),mats.glow({color:0x2a2a30})),from.x,from.y,from.z);
      fx.push({m:ball,life:0.22,age:0,tick:k=>{ball.position.lerpVectors(from,to,k);ball.position.y+=Math.sin(k*Math.PI)*0.7},end:()=>puff(to.x,0.6,to.z,0xffa64a,K.TOWER.cannon.splash)});
    }else{
      o.snd('siegeArrow',{v:near(p.x,p.z)});
      const arrow=add(new THREE.Mesh(new THREE.BoxGeometry(0.04,0.04,0.7),mats.glow({color:0xf4e6c0})),from.x,from.y,from.z);
      arrow.lookAt(to);
      fx.push({m:arrow,life:0.14,age:0,tick:k=>arrow.position.lerpVectors(from,to,k)});
    }
  }
  function drawUnits(dt){
    const alive=new Set();
    for(const u of G.units){
      alive.add(u.id);
      let v=soldiers.get(u.id);
      const [make,scale]=SOLDIER[u.k],guard=u.k==='guard';
      if(!v){
        const m=make();m.scale.setScalar(scale);add(m,u.x,0,u.z);
        const bar=makeBar(barFill[guard?'def':'atk'],u.k==='brute'?2.05:guard?1.75:1.45,0.6);bar.scale.setScalar(1/scale);bar.position.y/=scale;m.add(bar);
        v={m,bar,k:u.k};soldiers.set(u.id,v);
      }
      const m=v.m,ox=m.position.x,oz=m.position.z,far=Math.hypot(u.x-ox,u.z-oz)>3,k=far?1:Math.min(1,dt*12);
      m.position.x+=(u.x-ox)*k;m.position.z+=(u.z-oz)*k;
      const moving=!u.fight&&!(guard&&u.s<=K.GUARD_STOP+0.01)&&G.phase==='play';
      m.rotation.y=Math.atan2(guard?-u.dx:u.dx,guard?-u.dz:u.dz);
      m.userData.pose(S.t+u.id*0.7,{speed:moving?1:0,attack:u.fight&&G.phase==='play'?(S.t*1.5+u.id*0.37)%1:0});
      v.bar.userData.set(u.hp/K.UNIT[u.k].hp);
    }
    for(const [id,v] of soldiers)if(!alive.has(id)){
      puff(v.m.position.x,0.6,v.m.position.z,v.k==='guard'?0x9ac4ff:0xff7a3a,0.8);
      group.remove(v.m);soldiers.delete(id);
    }
  }
  function drawTowers(dt){
    G.towers.forEach((tw,i)=>{
      let v=towers[i];
      if(v&&(!tw||tw.type!==v.type)){
        // it comes down in a heap
        const {m,aim}=v;m.remove(v.bar);o.snd('siegeCrumble',{v:near(m.position.x,m.position.z)});
        puff(m.position.x,0.6,m.position.z,0xb8ab98,1.6,0.7);
        fx.push({m,life:1.1,age:0,tick:k=>m.userData.pose(S.t,{aim,fallen:k})});
        towers[i]=v=null;
      }
      if(!tw)return;
      const p=K.PLOTS[i];
      if(!v){
        const m=add(TOWERS[tw.type][0](),p.x,0.08,p.z),bar=makeBar(barFill.tower,TOWERS[tw.type][1]+1,1.3);m.add(bar);
        v=towers[i]={m,bar,type:tw.type,n:tw.n,aim:-Math.PI/2,kick:0,hp:tw.hp};
        o.snd('siegeBuild');
      }
      if(tw.n!==v.n){v.n=tw.n;v.kick=1;shot(i,tw)}
      if(tw.hp<v.hp-6){puff(p.x,0.9,p.z,0xd8cdb8,0.5);v.hp=tw.hp}
      if(tw.n)v.aim=Math.atan2(tw.tx-p.x,tw.tz-p.z);
      v.kick=Math.max(0,v.kick-dt*5);
      v.m.userData.pose(S.t,{aim:v.aim,attack:v.kick});
      v.bar.userData.set(tw.hp/K.TOWER[tw.type].hp);
    });
  }
  function drawTraps(dt){
    for(const [key,tr] of Object.entries(G.traps)){
      let v=traps.get(key);
      if(!v){
        const c=K.tileCenter(+key),m=add(siegeSpikesModel(),c.x,0.03,c.z,Math.atan2(c.dx,c.dz));
        v={m,charges:tr.charges,up:0};traps.set(key,v);o.snd('spike');
      }
      if(tr.charges<v.charges){v.up=1;o.snd('clang')}
      v.charges=tr.charges;v.up=Math.max(0,v.up-dt*3);
      v.m.userData.pose(S.t,{attack:v.up});
    }
    for(const [key,v] of traps)if(!G.traps[key]){puff(v.m.position.x,0.2,v.m.position.z,0x9aa0ac,1);group.remove(v.m);traps.delete(key)}
  }

  // ---- heroes: blades for people, bodies for the computer ----------------------------------------------------------------------
  const BLADE={def:siegeSwordModel,atk:siegeCleaverModel};
  const blades=new Map();   // id -> {side,m,swing,n}
  function bladeFor(id,side){
    let v=blades.get(id);
    if(v&&v.side!==side){group.remove(v.m);v=null}
    if(!v){const m=BLADE[side]();m.scale.setScalar(0.72);group.add(m);m.rotation.order='YXZ';v={side,m,swing:createSwing({cooldown:K.HERO.cooldown}),n:G.swings[id]||0};blades.set(id,v)}
    return v;
  }
  const holdBlade=(v,x,y,z,yaw)=>{
    const fx=Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=Math.sin(yaw);
    v.m.position.set(x+fx*0.55+rx*0.4,y+0.84,z+fz*0.55+rz*0.4);
    v.m.rotation.set(-(0.3+v.swing.pose(S.t)),-yaw,-0.18);
  };
  function drawBlades(){
    const seen=new Set();
    for(const [id,[side]] of Object.entries(G.roles)){
      if(id===myId&&!A.watching){
        const v=bladeFor(id,side);seen.add(id);holdBlade(v,b.x,b.y,b.z,S.yaw);v.m.visible=true;
        continue;
      }
      const p=peer(id);
      if(!p||performance.now()-p.at>2000)continue;
      const v=bladeFor(id,side),[x,y,z,yaw]=p.pose;seen.add(id);
      if((G.swings[id]||0)!==v.n){v.n=G.swings[id]||0;v.swing.try(S.t)}
      holdBlade(v,x,y,z,yaw);v.m.visible=true;
    }
    for(const [id,v] of blades)if(!seen.has(id))v.m.visible=false;
  }
  const bots={};
  for(const side of K.SIDES){
    const m=marketPersonModel(side==='def'?{seed:3,robe:0x2e5c9e,wrap:0x9aa6b8,sash:0xd6a843,beard:false}:{seed:5,robe:0x6b1f16,wrap:0x231a1a,sash:0xffb52e,beard:true});
    const blade=BLADE[side]();blade.position.set(0,-0.65,0.09);blade.rotation.x=Math.PI/2;blade.scale.setScalar(0.85);m.userData.parts.armR.add(blade);
    m.visible=false;add(m,G.bots[side].x,0,G.bots[side].z);
    bots[side]={m,swing:createSwing({cooldown:0.6}),n:0};
  }
  function drawBots(dt){
    for(const side of K.SIDES){
      const v=bots[side],s=G.bots[side],show=K.botPlays(G,side);
      if(!show){v.m.visible=false;continue}
      if(!v.m.visible){v.m.visible=true;v.m.position.set(s.x,0,s.z);v.n=s.sw}
      const k=Math.min(1,dt*10);v.m.position.x+=(s.x-v.m.position.x)*k;v.m.position.z+=(s.z-v.m.position.z)*k;
      v.m.rotation.y=Math.PI-s.yaw;
      if(s.sw!==v.n){v.n=s.sw;v.swing.try(S.t);o.snd('swingSteel')}
      v.m.userData.pose(S.t,s.moving&&G.phase==='play'?1:0);
      const p=v.swing.phase(S.t),parts=v.m.userData.parts;
      if(p<1)parts.armR.rotation.x=p<0.3?-2.6*(p/0.3):-2.6+1.9*((p-0.3)/0.7);
      v.m.rotation.z=s.stun>0?Math.sin(S.t*14)*0.14:0;
    }
  }

  // ---- what the board and placards say -------------------------------------------------------------------------------------------
  function drawSigns(){
    const press=o.control?.('press')||'E',alt=o.control?.('alternate')||'Q',tool=o.control?.('tool')||'Z',keys=press+alt+tool;
    const U=K.UNIT,T=K.TOWER;
    padSign.def.draw(keys,(g,w)=>{
      text(g,'DEFEND',w/2,54,66,SIDE_HEX.def);
      text(g,press+': take this side · strike imps',w/2,118,29,undefined,w-40);
      text(g,'Stone plot, '+press+': arrow tower '+T.arrow.cost,w/2,174,29,undefined,w-40);
      text(g,'Stone plot, '+alt+': cannon '+T.cannon.cost,w/2,218,29,undefined,w-40);
      text(g,'Road ahead, '+tool+': spikes '+K.TRAP.cost,w/2,262,29,undefined,w-40);
      text(g,'Guardhouse, '+press+': guard '+U.guard.cost,w/2,306,29,undefined,w-40);
    });
    padSign.atk.draw(keys,(g,w)=>{
      text(g,'ATTACK',w/2,54,66,SIDE_HEX.atk);
      text(g,press+': take this side',w/2,118,29,undefined,w-40);
      text(g,press+': strike guards, towers, spikes',w/2,174,29,undefined,w-40);
      text(g,'War tent, '+press+': grunt '+U.grunt.cost,w/2,218,29,undefined,w-40);
      text(g,'War tent, '+alt+': runner '+U.runner.cost,w/2,262,29,undefined,w-40);
      text(g,'War tent, '+tool+': brute '+U.brute.cost,w/2,306,29,undefined,w-40);
    });
    barracksSign.draw(keys,(g,w,h)=>{text(g,'GUARDHOUSE',w/2,h*0.33,52,SIDE_HEX.def);text(g,press+': guard · '+U.guard.cost+' gold',w/2,h*0.72,38)});
    campSign.draw(keys,(g,w,h)=>{
      text(g,'WAR TENT',w/2,h*0.18,46,SIDE_HEX.atk);
      [[press,'grunt',U.grunt],[alt,'runner',U.runner],[tool,'brute',U.brute]].forEach(([key,name,u],i)=>text(g,key+': '+name+' · '+u.cost+' mana',w/2,h*(0.42+i*0.2),34));
    });
    const hp=Math.ceil(G.hp);
    hpSign.draw(''+hp,(g,w,h)=>{
      g.fillStyle='#5a1d14';g.fillRect(20,h*0.56,w-40,h*0.28);g.fillStyle='#6fc46a';g.fillRect(20,h*0.56,(w-40)*hp/K.MATCH.keepHp,h*0.28);
      text(g,'THE KEEP  '+hp,w/2,h*0.3,50);
    });
    const left=Math.ceil(K.timeLeft(G)),names={def:[],atk:[]};
    for(const [id,[side,name]] of Object.entries(G.roles))names[side].push(clean(id===myId&&!A.watching?me.name:name));
    const status=G.phase==='lobby'?'CHOOSE YOUR SIDES':G.phase==='count'?'THE HORN SOUNDS IN '+Math.ceil(G.count):
      G.phase==='over'?(G.winner==='def'?'THE KEEP HOLDS':'THE KEEP HAS FALLEN'):Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
    const gold=Math.floor(G.gold),mana=Math.floor(G.mana);
    board.draw([status,hp,gold,mana,names.def,names.atk,G.winner].join('|'),(g,w,h)=>{
      text(g,status,w/2,58,G.phase==='play'?84:62,G.phase==='over'?SIDE_HEX[G.winner]:'#fff1cc',w-60);
      g.fillStyle='#5a1d14';g.fillRect(60,118,w-120,40);g.fillStyle='#6fc46a';g.fillRect(60,118,(w-120)*hp/K.MATCH.keepHp,40);
      text(g,'KEEP '+hp+' / '+K.MATCH.keepHp,w/2,139,32,'#ffffff');
      K.SIDES.forEach((side,i)=>{
        const x=w*(i?0.75:0.25);
        text(g,side==='def'?'DEFENDERS':'ATTACKERS',x,208,48,SIDE_HEX[side]);
        text(g,side==='def'?gold+' gold':mana+' mana',x,262,42,'#ffd27a');
        const list=names[side].length?names[side]:[G.phase==='lobby'||G.phase==='count'?'—':'Computer'];
        list.slice(0,3).forEach((n,j)=>text(g,n+(j===2&&list.length>3?' +'+(list.length-3):''),x,316+j*42,34,'#f6e8c8',w/2-60));
      });
    });
  }

  // ---- what you can do where you stand ---------------------------------------------------------------------------------------
  const role=()=>G.roles[myId]?.[0];
  function target(){
    const r={pad:null,plot:-1,tile:-1,barracks:false,camp:false},side=role();
    for(const s of K.SIDES)if(Math.hypot(b.x-K.PADS[s].x,b.z-K.PADS[s].z)<1.1)r.pad=s;
    if(G.phase!=='play'||!side)return r;
    if(side==='def'){
      const free=K.PLOTS.map((p,i)=>({x:p.x,z:p.z,i})).filter(p=>!G.towers[p.i]);
      r.plot=arcTargets(b.x,b.z,S.yaw,free,3.4,0.5)[0]?.i??-1;
      const road=K.nearestRoad(b.x+Math.sin(S.yaw)*1.8,b.z-Math.cos(S.yaw)*1.8),tile=Math.floor(road.s/K.TILE);
      if(road.d<1.3&&K.tileOk(tile)&&!G.traps[tile])r.tile=tile;
      r.barracks=inArc(b.x,b.z,S.yaw,K.BARRACKS.x,K.BARRACKS.z,3.6,0.3);
    }else r.camp=inArc(b.x,b.z,S.yaw,K.CAMP.x,K.CAMP.z,3.8,0.3);
    return r;
  }
  const foes=()=>{
    const side=role();
    if(side==='def')return G.units.filter(u=>u.k!=='guard');
    return [...G.units.filter(u=>u.k==='guard'),...G.towers.map((t,i)=>t&&K.PLOTS[i]).filter(Boolean),...Object.keys(G.traps).map(k=>K.tileCenter(+k))];
  };
  const inFront=()=>arcTargets(b.x,b.z,S.yaw,foes(),K.HERO.reach+0.3).length>0;
  const pose=()=>[b.x,b.y,b.z,S.yaw];
  function intent(kind,data){
    if(A.playing())return K.applyIntent(G,myId,kind,data,pose(),S.t,me.name);
    o.roomEvent?.(kind,data);return true;
  }
  const pay=(cost,purse,kind,data)=>{if((purse==='gold'?G.gold:G.mana)<cost||!intent(kind,data))o.snd('knock');else o.snd('ding')};
  const swing=()=>{
    const side=role();
    if(!side)return;
    if(!bladeFor(myId,side).swing.try(S.t))return;
    o.snd('swingSteel');
    if(G.phase!=='play')return;
    if(inFront())o.snd('hitSteel');
    intent('swing');
  };
  const build=(plot,type)=>pay(K.TOWER[type].cost,'gold','build',{plot,type});
  const sendUnit=kind=>pay(K.UNIT[kind].cost,'mana','send',kind);
  function interact(at){
    if(at.pad&&G.phase!=='play'||at.pad&&!role()){if(intent('role',at.pad))o.snd('latchOpen');return}
    if(inFront()||G.phase!=='play'){swing();return}
    if(at.plot>=0)build(at.plot,'arrow');
    else if(at.barracks)pay(K.UNIT.guard.cost,'gold','recruit');
    else if(at.camp)sendUnit('grunt');
    else swing();
  }
  function alternate(at){if(at.plot>=0)build(at.plot,'cannon');else if(at.camp)sendUnit('runner')}
  function useTool(at){if(at.tile>=0)pay(K.TRAP.cost,'gold','trap',at.tile);else if(at.camp)sendUnit('brute')}

  // touch screens have no Alternate or Tool button of their own, so a station offers them while you face it
  let touchActs=[],lastHud=null;
  S.choose=i=>touchActs[i]?.();
  function hud(at){
    let h='';
    touchActs=[];
    if(A.watching)h='<small>'+(A.label||'')+'</small>';
    else if(o.inputDevice?.()==='touch'&&G.phase==='play'){
      const acts=[];
      if(at.plot>=0)acts.push(['Cannon '+K.TOWER.cannon.cost,()=>alternate(target())]);
      if(at.tile>=0&&at.plot<0)acts.push(['Spikes '+K.TRAP.cost,()=>useTool(target())]);
      if(at.camp)acts.push(['Runner '+K.UNIT.runner.cost,()=>alternate(target())],['Brute '+K.UNIT.brute.cost,()=>useTool(target())]);
      touchActs=acts.map(a=>a[1]);
      h=acts.map((a,i)=>'<button type="button" data-room-choice="'+i+'">'+a[0]+'</button>').join('');
    }
    if(h!==lastHud){lastHud=h;o.hud(h)}
  }

  // ---- the shared copy -------------------------------------------------------------------------------------------------------
  S.snap=()=>({sd:seed,x:+b.x.toFixed(2),z:+b.z.toFixed(2),y:+b.y.toFixed(2),yaw:+S.yaw.toFixed(3),pitch:+S.pitch.toFixed(3),m:K.serialize(G)});
  S.apply=q=>{
    if(![q.x,q.z,q.y,q.yaw,q.pitch].every(Number.isFinite))return;
    S.yaw=q.yaw;S.pitch=clamp(q.pitch,-MOVE.roomPitch,MOVE.roomPitch);
    K.deserialize(G,q.m);
    walker.watch(0.1,q.x,q.z,clamp(q.y,0,3));
  };
  S.partyApply=q=>{K.deserialize(G,q?.m)};
  S.partyInput=(kind,data,id,from)=>{
    if(!A.playing()||!from||!present().includes(String(id))||!K.validIntent(kind,data))return;
    K.applyIntent(G,String(id),kind,data,from,S.t,nameOf(String(id)));
  };

  const earned=new Set(),noted=new Set(),prev={};
  let phase=G.phase,stun=0,immune=0,shake=0;
  S.update=(dt,input)=>{
    dt=Math.min(dt,0.1);S.t+=dt;
    let at={pad:null,plot:-1,tile:-1};
    if(!A.watching){
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      const ox=b.x,oz=b.z;
      stun=Math.max(0,stun-dt);immune=Math.max(0,immune-dt);shake=Math.max(0,shake-dt*1.4);
      walker.step(dt,stun>0?{...input,mx:0,my:0,jump:false,sprint:false}:input,S.yaw);
      if(A.playing()){
        K.muster(G,dt,present());
        for(const [id,r] of Object.entries(G.roles))r[1]=String(nameOf(id)).slice(0,16);
        K.step(G,dt);
      }
      // the other side's soldiers knock you off your feet; nothing here costs a heart
      const side=role();
      if(side&&G.phase==='play'&&immune<=0&&b.y<1){
        const foe=G.units.find(u=>(u.k==='guard')===(side==='atk')&&Math.hypot(u.x-b.x,u.z-b.z)<K.KNOCK.reach);
        if(foe){
          const dx=b.x-foe.x,dz=b.z-foe.z,d=Math.hypot(dx,dz)||1;
          b.x+=dx/d*K.KNOCK.push;b.z+=dz/d*K.KNOCK.push;
          stun=K.KNOCK.stun;immune=K.KNOCK.immune;shake=1;o.snd('hitHammer');o.rumble?.(300,0.8,0.5);
        }
      }
      at=target();
      const press=!!input.press,alt=!!input.alternate,tool=!!input.tool;
      if(stun<=0){
        if(press&&!prev.press)interact(at);
        if(alt&&!prev.alt)alternate(at);
        if(tool&&!prev.tool)useTool(at);
      }
      Object.assign(prev,{press,alt,tool});
      if(b.y<1.3&&crossedDoor(ox,oz,b.x,b.z,DOOR,0.66)){finish({k:'leave',why:'keepSiege',achieve:[...earned]});return}
    }
    if(G.phase!==phase){
      if(G.phase==='play'||G.phase==='over')o.snd('siegeHorn');
      if(G.phase==='over'&&phase==='play'&&!A.watching&&role()===G.winner)earned.add(G.winner==='def'?'keepSiegeHold':'keepSiegeBreach');
      phase=G.phase;
    }
    drawUnits(dt);drawTowers(dt);drawTraps(dt);drawBots(dt);drawBlades();drawSigns();
    for(let i=fx.length-1;i>=0;i--){
      const e=fx[i];e.age+=dt;e.tick(Math.min(1,e.age/e.life));
      if(e.age>=e.life){group.remove(e.m);e.end?.();fx.splice(i,1)}
    }
    // highlight: green when you can pay for the cheapest thing that goes there
    plotHi.visible=at.plot>=0;tileHi.visible=at.tile>=0&&at.plot<0&&!at.barracks;
    if(plotHi.visible)plotHi.position.set(K.PLOTS[at.plot].x,0.14,K.PLOTS[at.plot].z);
    if(tileHi.visible){const c=K.tileCenter(at.tile);tileHi.position.set(c.x,0.07,c.z);tileHi.rotation.y=Math.atan2(c.dx,c.dz)}
    if(plotHi.visible||tileHi.visible)hiMat.color.setHex(G.gold>=(plotHi.visible?K.TOWER.arrow.cost:K.TRAP.cost)?0x8dff8a:0xff7a5a);
    for(const side of K.SIDES)padRing[side].scale.setScalar(!role()?1+Math.sin(S.t*3)*0.06:role()===side?1.12:1);
    for(const q of flames){const k=0.88+Math.sin(S.t*11+q.ph)*0.08+Math.sin(S.t*23+q.ph*2)*0.04;q.l.intensity=q.power*k;q.f.scale.set(1,1.2*k+0.1,1);q.f.rotation.y=S.t*2}
    keep.userData.pose(S.t);
    // Mob Archive: each kind of soldier, the first time you look at one on a live visit
    if(!A.watching&&noted.size<4){
      const cp=Math.cos(S.pitch),eye=[b.x,EYE+b.y,b.z],dir=[Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp];
      for(const u of G.units)if(!noted.has(u.k)&&spotted(eye,dir,[u.x,0.8,u.z],14)){noted.add(u.k);o.mob?.(SOLDIER[u.k][2],seed)}
    }
    hud(at);
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,shake>0?Math.sin(S.t*18)*0.06*shake:0,'YXZ');
  };
  return S;
}
