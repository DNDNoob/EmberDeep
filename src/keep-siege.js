// Keep Siege: a strange door onto a tower defense field you walk around in. One side holds the keep, the other sends imps down the road,
// and a computer player takes any side nobody picks. The rules (economy, soldiers, towers, the computer players, the wire format) are in
// src/keep-siege-rules.js, the four maps in src/keep-siege-maps.js, ranks and stars in src/keep-siege-progress.js. This file runs the
// room: the player's controls, the stations, the signs, the shared copy and what is kept between visits. The landscape is
// src/keep-siege-scenery.js; soldiers, towers and traps are drawn by src/keep-siege-units.js, carried weapons by src/keep-siege-arms.js.
// The party leader steps the match; guests send intents with o.roomEvent and draw the leader's shared copy.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {crossedDoor} from './stillwood.js';
import {spotted} from './room-mobs.js';
import {clamp,TAU} from './lib/math.js';
import {inArc,arcTargets,createSwing} from './lib/melee.js';
import * as mats from './lib/materials.js';
import {buildField,themeOf,wayPost} from './keep-siege-scenery.js';
import {makeSign,makeCard,mapTableArt,text,trimmed,SIDE_HEX} from './keep-siege-boards.js';
import {makeBars,makeFx} from './keep-siege-fx.js';
import {makeArmy} from './keep-siege-units.js';
import {makeArms,WEAPON_SOUND} from './keep-siege-arms.js';
import {marketPersonModel} from './assets/market.js';
import {weaponModel} from './assets/weapons.js';
import {siegeSwordModel,siegeCleaverModel,siegeKeepModel,siegeMapTableModel,siegeWeaponRackModel,siegeBannerModel} from './assets/siege.js';
import {siegeWayPostModel} from './assets/siege-nature.js';
import * as K from './keep-siege-rules.js';
import {normalizeProgress,applyResult,rankOf,rankProgress,nextUnlock} from './keep-siege-progress.js';

const EYE=1.6,DOOR={x:0,z:K.FIELD.hd,face:0},SAVE='room.keepSiege';
// the Mob Archive exhibit for each kind of soldier (a small ember imp is the same creature as the big one)
const MOB_ID={grunt:'siegeGrunt',runner:'siegeRunner',brute:'siegeBrute',shield:'siegeShield',sapper:'siegeSapper',bat:'siegeBat',
  shaman:'siegeShaman',magma:'siegeMagma',maglet:'siegeMagma',warlord:'siegeWarlord',guard:'siegeGuard',archer:'siegeArcher',champion:'siegeChampion'};
const MOB_IDS=new Set(Object.values(MOB_ID));
const BLADE={def:siegeSwordModel,atk:siegeCleaverModel};
const ROAD_NAMES=['North road','South road'];
const WEAPON_NAMES={sword:'Ashen Blade',spear:'Thorn Spear',hammer:'Cinder Maul',censer:'Sun Censer',crossbow:'Bone Crossbow'};

export function keepSiegeRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  cam.fov=72;cam.near=0.08;cam.far=170;
  const prevBg=scene.background,prevFog=scene.fog,haze=new THREE.Color();
  scene.background=haze;scene.fog=new THREE.Fog(0,42,108);
  let gone=false;
  onClear(()=>{gone=true;scene.background=prevBg;scene.fog=prevFog});
  const add=(obj,x=0,y=0,z=0,ry=0)=>{obj.position.set(x,y,z);obj.rotation.y=ry;group.add(obj);return obj};
  const box=(mat,w,h,d,x,y,z,ry=0)=>add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat),x,y,z,ry);
  const {hw,hd}=K.FIELD;

  // ---- light: the same lamps on every map, so no shader is rebuilt; each map gives them its own colors -----------------------------
  const hemi=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight(),rim=new THREE.DirectionalLight();group.add(hemi,sun,rim);
  const flames=[];
  const fire=(x,y,z,power,range,post=true)=>{
    const l=new THREE.PointLight(0xff9a48,power,range,1.8);l.position.set(x,y+0.15,z);group.add(l);
    if(post)box(mats.wood({color:0x4a3020}),0.14,y,0.14,x,y/2,z);
    const f=add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16),mats.glow({color:0xffb45a})),x,y+0.12,z);
    const q={f,l,power,ph:x*3+z};flames.push(q);return q;
  };
  fire(17.4,2.2,-2.6,22,14);fire(17.4,2.2,2.6,22,14);fire(-5.4,1.6,9.6,7,9);fire(5.4,1.6,9.6,7,9);
  const campFire=fire(-16.6,1.7,6,9,10,false);

  // ---- the fence, the door home and the keep: the same on every map -----------------------------------------------------------
  const timber=mats.wood({color:0x80603e});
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
  for(const x of [-0.72,0.72])box(timber,0.18,2.4,0.22,x,1.2,hd);
  box(timber,1.65,0.2,0.24,0,2.38,hd);
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.26,2.26),mats.glow({color:0x140d08,side:THREE.DoubleSide})),0,1.13,hd+0.28,Math.PI);
  const doorLight=new THREE.PointLight(0xffd2a0,3,5,2);doorLight.position.set(0,1.8,hd-0.6);group.add(doorLight);
  const keep=add(siegeKeepModel(),19.7,0,0);
  const table=add(siegeMapTableModel(),K.TABLE.x,0,K.TABLE.z),drawTable=mapTableArt(table.userData.top);
  const rack=add(siegeWeaponRackModel(),K.RACK.x,0,K.RACK.z,-Math.PI/2);
  const way=add(siegeWayPostModel(),0,0,0);
  const banners={def:[],atk:[]};
  for(const side of K.SIDES)for(const z of [-hd+0.7,hd-0.9]){const m=add(siegeBannerModel(),(side==='def'?1:-1)*(z>0?11.6:9),0,z);m.visible=false;banners[side].push(m)}

  // ---- signs: everything a player needs is painted in the field -----------------------------------------------------------------
  const sign=(w,h,px,x,y,z,ry=0)=>makeSign(add,w,h,px,x,y,z,ry);
  const post=(x,z,h)=>box(timber,0.16,h,0.16,x,h/2,z);
  for(const x of [-5.6,5.6])post(x,-hd-0.1,7);
  sign(10.4,1.3,1024,0,6.45,-hd).draw('title',(g,w,h)=>text(g,'⚔ KEEP SIEGE ⚔',w/2,h/2+4,88,'#ffd27a'));
  const board=sign(10.4,4.5,1024,0,3.45,-hd);
  const ranks=sign(4,2.5,800,8.4,1.85,hd-0.14,Math.PI);
  for(const x of [6.35,10.45])post(x,hd-0.04,3.15);
  const padSign={},padRing={};
  for(const side of K.SIDES){
    const p=K.PADS[side],color=side==='def'?0x3d74c4:0xbf4128;
    add(new THREE.Mesh(new THREE.CylinderGeometry(1,1.08,0.07,28),mats.stone({color:0x77726a})),p.x,0.03,p.z);
    padRing[side]=add(new THREE.Mesh(new THREE.RingGeometry(0.6,0.82,32).rotateX(-Math.PI/2),mats.glow({color})),p.x,0.075,p.z);
    post(p.x-0.95,p.z-1.25,1.2);post(p.x+0.95,p.z-1.25,1.2);
    padSign[side]=sign(2.3,1.3,640,p.x,1.6,p.z-1.16);
  }
  const barracksSign=sign(1.7,0.62,512,0,1.45,0,Math.PI+0.35),barracksPost=post(0,0,1.2);
  const campSign=sign(2,0.9,512,0,1.55,0,Math.PI-0.35),campPost=post(0,0,1.2);
  const hpSign=sign(3.4,0.7,512,18.62,3.75,0,-Math.PI/2);

  // ---- the card over a target and the marks on the ground -----------------------------------------------------------------------
  const card=makeCard(group);
  const hiMat=new THREE.MeshBasicMaterial({color:0x8dff8a,transparent:true,opacity:0.8,depthWrite:false});
  const flatRing=(inner,outer,n,turn=0)=>add(new THREE.Mesh(new THREE.RingGeometry(inner,outer,n,1,turn).rotateX(-Math.PI/2),hiMat),0,0.14,0);
  const plotHi=flatRing(1.12,1.32,8),tileHi=flatRing(1,1.2,4,Math.PI/4),rangeRing=flatRing(0.982,1,72);
  plotHi.visible=tileHi.visible=rangeRing.visible=false;

  // ---- the maps: the first is built with the room, the others a few steps a frame while everyone is still choosing -----------------
  const fields=new Map();
  const fieldOf=id=>{
    let f=fields.get(id);
    if(!f){const root=new THREE.Group();root.visible=false;group.add(root);f={root,gen:buildField({root,map:K.MAPS[id],seed,gone:()=>gone}),field:null};fields.set(id,f)}
    return f;
  };
  const advance=f=>{const r=f.gen.next();if(r.done)f.field=r.value};
  // a hidden cloud so the weather's shader is ready with the room
  {const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([0,-30,0],3));
    const map=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);map.needsUpdate=true;
    group.add(new THREE.Points(geo,new THREE.PointsMaterial({map,size:0.1,transparent:true,depthWrite:false,toneMapped:false})))}
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(3,2),new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,fog:false}));
  veil.renderOrder=100;veil.visible=false;veil.frustumCulled=false;group.add(veil);
  let shown='',current=null,fade=0;
  const S={t:0,yaw:0,pitch:-0.04,bloom:0.3,seed,everyonePlays:true,switchMs:0};
  function showMap(id){
    const began=performance.now(),first=!shown,f=fieldOf(id),map=K.MAPS[id],T=themeOf(id);
    while(!f.field)advance(f);
    for(const v of fields.values())v.root.visible=v===f;
    shown=id;current=f.field;
    haze.setHex(T.haze);scene.fog.color.setHex(T.haze);[scene.fog.near,scene.fog.far]=T.fog;S.bloom=T.bloom;
    hemi.color.setHex(T.hemi[0]);hemi.groundColor.setHex(T.hemi[1]);hemi.intensity=T.hemi[2];
    for(const [l,[hex,power,at]] of [[sun,T.sun],[rim,T.rim]]){l.color.setHex(hex);l.intensity=power;l.position.set(...at)}
    const cx=map.camp.x+1.4,cz=map.camp.z+0.8;campFire.l.position.set(cx,1.85,cz);campFire.f.position.set(cx,1.82,cz);
    const bx=map.barracks.x-1.6,bz=map.barracks.z+0.55,tx=map.camp.x+2,tz=map.camp.z+0.6;
    barracksSign.mesh.position.set(bx,1.45,bz);barracksPost.position.set(bx,0.6,bz+0.07);
    campSign.mesh.position.set(tx,1.55,tz);campPost.position.set(tx,0.6,tz+0.07);
    way.visible=map.roads.length>1;const w=wayPost(map);way.position.set(w.x,0,w.z);way.rotation.y=0;
    veil.material.color.setHex(T.haze);fade=first?0:1;
    army.reset();fx.clear();
    for(const v of Object.values(bots))v.m.visible=false;
    S.switchMs=performance.now()-began;
  }
  // one step or more of another map's build, about 4 ms a frame
  function buildAhead(){
    const next=K.MAP_IDS.find(id=>!fields.get(id)?.field);
    if(!next)return;
    const f=fieldOf(next),until=performance.now()+4;
    do advance(f);while(!f.field&&performance.now()<until);
  }

  // ---- the match ----------------------------------------------------------------------------------------------------------
  const G=S.G=K.newSiege(seed);
  // who the player is can change between a room built ahead and the walk in (joining a party, a new name), so it is read when needed
  const myId=()=>String(o.me?.()?.id??'me'),myName=()=>o.me?.()?.name||'Player';
  const present=()=>{const party=o.party?.();return party?[...party.members.keys()].map(String):[myId()]};
  const peer=id=>{for(const [k,v] of o.roomPeers?.()||[])if(String(k)===id)return v;return null};
  const nameOf=id=>id===myId()?myName():peer(id)?.peer?.name||'Player';
  const clean=s=>String(s).replace(/[<>&"'\u0000-\u001f]/g,'').slice(0,16)||'Player';
  const role=()=>G.roles[myId()]?.[0];

  const walker=S.walker=createRoomWalker({o,eye:EYE,x:0,z:hd-1.4,collide:b=>{
    const map=K.mapOf(G);
    const out=(x,z,r)=>{let dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz);if(d<r){if(d<1e-4){dx=0;dz=1;d=1}b.x=x+dx/d*r;b.z=z+dz/d*r}};
    const wall=(x,z,w,d)=>{if(Math.abs(b.x-x)<w&&Math.abs(b.z-z)<d){const px=w-Math.abs(b.x-x),pz=d-Math.abs(b.z-z);if(px<pz)b.x=x+Math.sign(b.x-x||1)*w;else b.z=z+Math.sign(b.z-z||1)*d}};
    G.towers.forEach((tw,i)=>{if(tw&&map.plots[i])out(map.plots[i].x,map.plots[i].z,tw.type==='cannon'||tw.type==='ballista'?1.05:0.9)});
    for(const s of K.structures(map))if(s.r!==undefined)out(s.x,s.z,s.r);else wall(s.x,s.z,s.w,s.d);
    if(way.visible)out(way.position.x,way.position.z,0.4);
    wall(0,-hd,5.7,0.45);
    for(const side of K.SIDES)wall(K.PADS[side].x,K.PADS[side].z-1.2,1.2,0.28);
    b.x=clamp(b.x,-hw+0.35,hw-0.35);
    b.z=clamp(b.z,-hd+0.35,Math.abs(b.x)<0.55?hd+0.6:hd-0.35);
  }});
  const b=walker.b;

  // ---- drawing the match --------------------------------------------------------------------------------------------------------
  const near=(x,z)=>clamp(1-Math.hypot(x-b.x,z-b.z)/34,0.15,1);
  const played=new Map();
  // many towers fire at once: one of each sound at a time is plenty
  const snd=(name,x=b.x,z=b.z)=>{if(S.t-(played.get(name)??-9)<0.09)return;played.set(name,S.t);const v=near(x,z);o.snd(name,{v,k:v})};
  const fx=makeFx(group),bars=makeBars(group,80),army=makeArmy({group,fx,snd}),arms=S.arms=makeArms(group);
  S.fx=fx;
  const bots={};
  for(const side of K.SIDES){
    const m=marketPersonModel(side==='def'?{seed:3,robe:0x2e5c9e,wrap:0x9aa6b8,sash:0xd6a843,beard:false}:{seed:5,robe:0x6b1f16,wrap:0x231a1a,sash:0xffb52e,beard:true});
    const blade=BLADE[side]();blade.position.set(0,-0.65,0.09);blade.rotation.x=Math.PI/2;blade.scale.setScalar(0.85);m.userData.parts.armR.add(blade);
    m.visible=false;add(m,0,0,0);
    bots[side]={m,swing:createSwing({cooldown:0.6}),n:0};
  }
  function drawBots(dt){
    for(const side of K.SIDES){
      const v=bots[side],s=G.bots[side],show=K.botPlays(G,side);
      if(!show){v.m.visible=false;continue}
      if(!v.m.visible){v.m.visible=true;v.m.position.set(s.x,0,s.z);v.n=s.sw}
      const k=Math.min(1,dt*10);v.m.position.x+=(s.x-v.m.position.x)*k;v.m.position.z+=(s.z-v.m.position.z)*k;
      v.m.rotation.y=Math.PI-s.yaw;
      if(s.sw!==v.n){v.n=s.sw;v.swing.try(S.t);snd('swingSteel',s.x,s.z)}
      v.m.userData.pose(S.t,s.moving&&G.phase==='play'?1:0);
      const p=v.swing.phase(S.t),parts=v.m.userData.parts;
      if(p<1)parts.armR.rotation.x=p<0.3?-2.6*(p/0.3):-2.6+1.9*((p-0.3)/0.7);
      v.m.rotation.z=s.stun>0?Math.sin(S.t*14)*0.14:0;
    }
  }

  // ---- the weapons players carry ------------------------------------------------------------------------------------------------
  const weaponOf=id=>G.gear[id]?.w||'';
  const heroOf=(id,side)=>K.gearStats(G.gear[id],side);
  const armFor=(id,side)=>arms.get(id,side,weaponOf(id),heroOf(id,side).cd,G.swings[id]||0);
  function drawArms(){
    const seen=new Set();
    for(const [id,[side]] of Object.entries(G.roles)){
      const mine=id===myId()&&!A.watching,p=mine?null:peer(id);
      if(!mine&&(!p||performance.now()-p.at>2000))continue;
      const v=armFor(id,side),[x,y,z,yaw]=mine?[b.x,b.y,b.z,S.yaw]:p.pose;seen.add(id);
      const count=G.swings[id]||0;
      if(count!==v.n){
        v.n=count;
        if(!mine){v.swing.try(S.t);snd(WEAPON_SOUND[v.w][0],x,z)}
        // a crossbow's bolt goes where the leader says it landed
        const aim=G.aim[id];
        if(v.w==='crossbow'&&aim&&count)fx.fly('shaft',[x+Math.sin(yaw)*0.9,y+1.12,z-Math.cos(yaw)*0.9],[aim[0],0.75,aim[1]],0xfff0c8,0.06,0.16,
          {end:()=>fx.puff(aim[0],0.75,aim[1],0xffe0a0,0.3,0.2)});
      }
      arms.place(v,x,y,z,yaw,S.t);
    }
    arms.hideBut(seen);
  }

  // ---- what is kept between visits --------------------------------------------------------------------------------------------
  let prog=null,won=[],result=null,gearClock=0,sent='',joined={round:-1,t:0},paid=-1;
  const practice=()=>!!(o.archiving?.()||o.previewing?.());
  function load(){
    const saved=o.load?.(SAVE,null);
    prog=normalizeProgress(saved?.p);won=Array.isArray(saved?.f)?K.MAP_IDS.filter(id=>saved.f.includes(id)):[];
  }
  const myRank=()=>rankOf(prog?.xp||0);
  // the leader is told what you carry and your rank when you arrive, when either changes, and again if their copy has lost it
  function announce(dt){
    gearClock-=dt;
    const bag=o.weapons?.(),id=bag?.held||'';
    if(gearClock>0&&id===sent)return;
    gearClock=1;sent=id;
    const st=id?K.safeWeapon(bag.stats(id)):null,rank=myRank(),have=G.gear[myId()];
    const w=st&&Object.hasOwn(K.WEAPON_BASE,id)?id:'';
    if(have&&have.w===w&&have.rank===rank&&(!w||Math.abs(have.st.dmg-st.dmg)<0.02&&Math.abs(have.st.cd-st.cd)<0.02))return;
    intent('gear',{rank,...(w?{id:w,stats:st}:{})});
  }
  const earned=new Set();
  function settle(){
    const side=role(),r=K.matchResult(G,myId());
    if(!side||!r||paid===G.round)return;
    paid=G.round;
    if(practice())return;
    if(G.winner===side)earned.add(side==='def'?'keepSiegeHold':'keepSiegeBreach');
    // only the part of the match you were in counts
    r.seconds=G.t-(joined.round===G.round?joined.t:G.t);
    const res=applyResult(prog,r);
    if(!res.gained)return;
    prog=res.progress;
    if(r.won&&!won.includes(r.map))won.push(r.map);
    o.save?.(SAVE,{p:prog,f:won});
    if(res.weaponXp&&weaponOf(myId()))o.weaponXp?.(res.weaponXp);
    if(won.length===K.MAP_IDS.length)earned.add('keepSiegeFields');
    if(r.won&&r.vsBot&&r.diff===K.DIFF_IDS.indexOf('warlord'))earned.add('keepSiegeWarlord');
    if(res.rank>=K.MAX_RANK)earned.add('keepSiegeMaster');
    result={...res,round:G.round,won:r.won,weapon:weaponOf(myId())?res.weaponXp:0};
    if(res.rankUp)o.snd('levelUp');
    if(res.rankUp)fx.ring(b.x,b.z,0xffd060,3,1,0.2);
  }

  // ---- the stations: what you are looking at, and what you have picked there ----------------------------------------------------------
  const sel=S.sel={tower:'arrow',trap:'spikes',guard:'guard',unit:'grunt',road:-1};
  const kit={tower:[K.TOWER,K.TOWER_KINDS],trap:[K.TRAP,K.TRAP_KINDS],guard:[K.UNIT,K.GUARD_KINDS],unit:[K.UNIT,K.SEND_KINDS]};
  const open=k=>kit[k][1].filter(id=>K.unlockedIn(G,kit[k][0][id]));
  const picked=k=>{const list=open(k);if(!list.includes(sel[k]))sel[k]=list[0];return sel[k]};
  const next=k=>{const list=open(k);sel[k]=list[(list.indexOf(picked(k))+1)%list.length];o.snd('pick')};
  function target(){
    const r={pad:null,plot:-1,tile:-1,barracks:false,camp:false,way:false,table:false,rack:false},side=role(),map=K.mapOf(G);
    for(const s of K.SIDES)if(Math.hypot(b.x-K.PADS[s].x,b.z-K.PADS[s].z)<1.1)r.pad=s;
    if(!r.pad){
      r.table=inArc(b.x,b.z,S.yaw,K.TABLE.x,K.TABLE.z,2.4,0.55);
      r.rack=inArc(b.x,b.z,S.yaw,K.RACK.x,K.RACK.z,2.3,0.55);
    }
    if(G.phase!=='play'||!side)return r;
    if(side==='def'){
      r.plot=arcTargets(b.x,b.z,S.yaw,map.plots.map((p,i)=>({x:p.x,z:p.z,i})),3.5,0.6)[0]?.i??-1;
      const at=K.nearestTile(map,b.x+Math.sin(S.yaw)*1.8,b.z-Math.cos(S.yaw)*1.8);
      if(at.d<1.3&&K.tileOk(G,at.tile)&&!G.traps[at.tile])r.tile=at.tile;
      r.barracks=inArc(b.x,b.z,S.yaw,map.barracks.x,map.barracks.z,3.6,0.45);
    }else{
      r.way=way.visible&&inArc(b.x,b.z,S.yaw,way.position.x,way.position.z,2.8,0.8);
      r.camp=!r.way&&inArc(b.x,b.z,S.yaw,map.camp.x,map.camp.z,3.8,0.3);
    }
    return r;
  }
  const foes=()=>{
    const side=role(),map=K.mapOf(G);
    if(side==='def')return G.units.filter(u=>K.UNIT[u.k].side==='atk');
    return [...G.units.filter(u=>K.UNIT[u.k].side==='def'),...G.towers.map((t,i)=>t&&map.plots[i]).filter(Boolean),...Object.keys(G.traps).map(k=>map.tiles[k])];
  };
  // something to hit right in front of you comes before the station behind it
  const inFront=()=>G.phase==='play'&&!!role()&&arcTargets(b.x,b.z,S.yaw,foes(),Math.min(2.4,heroOf(myId(),role()).reach)+0.3).length>0;
  const pose=()=>[b.x,b.y,b.z,S.yaw];
  function intent(kind,data){
    if(A.playing())return K.applyIntent(G,myId(),kind,data,pose(),S.t,myName());
    o.roomEvent?.(kind,data);return true;
  }
  const pay=(ok,kind,data)=>{if(!ok||!intent(kind,data))o.snd('knock');else o.snd('ding')};
  function swing(){
    const side=role();
    if(!side)return;
    const v=armFor(myId(),side);
    if(!v.swing.try(S.t))return;
    const [whoosh,hit]=WEAPON_SOUND[v.w];
    o.snd(whoosh);
    if(G.phase!=='play')return;
    const struck=arcTargets(b.x,b.z,S.yaw,foes(),heroOf(myId(),side).reach+0.3,v.w==='crossbow'?0.98:undefined);
    if(struck.length){
      o.snd(hit);
      // sparks where a blade lands (a bolt's own burst is drawn where it arrives)
      const land=v.w==='hammer'?0.46:0.12;
      if(v.w!=='crossbow')for(const t of struck.slice(0,3)){fx.puff(t.x,0.85,t.z,0xffb040,0.2,0.2,0.25,land);fx.shards(t.x,0.8,t.z,0xffc860,0.5,5,0.32,land)}
    }
    intent('swing');
  }
  const buildTower=plot=>{const type=picked('tower');pay(G.gold>=K.TOWER[type].levels[0].cost,'build',{plot,type})};
  const upgradeTower=plot=>{const cost=K.upgradeCost(G.towers[plot]);pay(cost>0&&G.gold>=cost,'upgrade',{plot})};
  const layTrap=tile=>{const type=picked('trap');pay(G.gold>=K.TRAP[type].cost,'trap',{tile,type})};
  const recruit=()=>{const kind=picked('guard');pay(G.gold>=K.recruitCost(G,kind),'recruit',{kind})};
  const sendUnit=()=>{const kind=picked('unit');pay(!K.sendBlock(G,kind),'send',{kind,road:sel.road})};
  const raiseBand=()=>pay(G.mana>=K.WARBAND.costs[G.wb],'warband');
  const stepped=(list,v)=>list[(list.indexOf(v)+1)%list.length];
  const between=()=>G.phase!=='play';
  // one press of Interact; returns true when it was a blow, so that holding it keeps swinging
  function interact(at){
    if(at.pad&&(between()||!role())){if(intent('role',at.pad))o.snd('latchOpen');return false}
    if(inFront()){swing();return true}
    if(at.table){if(between()&&intent('map',stepped(K.MAP_IDS,G.map)))o.snd('latchOpen');else o.snd('knock');return false}
    if(at.rack){nextWeapon();return false}
    if(at.way){sel.road=sel.road>=K.mapOf(G).roads.length-1?-1:sel.road+1;o.snd('pick');return false}
    if(at.plot>=0){if(G.towers[at.plot])upgradeTower(at.plot);else buildTower(at.plot);return false}
    if(at.barracks){recruit();return false}
    if(at.camp){sendUnit();return false}
    swing();return true;
  }
  function alternate(at){
    if(at.table){if(between()&&intent('diff',stepped(K.DIFF_IDS,G.diff)))o.snd('pick');else o.snd('knock')}
    else if(at.plot>=0){if(!G.towers[at.plot])next('tower')}
    else if(at.barracks)next('guard');
    else if(at.tile>=0)next('trap');
    else if(at.camp)next('unit');
  }
  function useTool(at){if(at.tile>=0)layTrap(at.tile);else if(at.camp)raiseBand()}
  function nextWeapon(){
    const bag=o.weapons?.(),owned=bag?.owned||[];
    if(!owned.length){o.snd('knock');return}
    o.equipWeapon?.(stepped(owned,bag.held));gearClock=0;
  }

  // ---- the card over the target ------------------------------------------------------------------------------------------------
  const keys=()=>({press:o.control?.('press')||'E',alt:o.control?.('alternate')||'Q',tool:o.control?.('tool')||'Z'});
  // -> [info, point] or null
  function cardFor(at){
    const map=K.mapOf(G),{press,alt,tool}=keys(),gold=Math.floor(G.gold),mana=Math.floor(G.mana),side=role();
    if(at.pad&&(between()||!side))return null;
    if(at.table)return [{title:map.name,cost:K.DIFF[G.diff].name+' computer',line:map.blurb,keys:between()?press+' next map · '+alt+' difficulty':'Changes between matches'},
      {x:K.TABLE.x,y:1.32,z:K.TABLE.z-0.6}];
    if(at.rack){
      const bag=o.weapons?.(),id=bag?.held||'';
      return [{title:id?WEAPON_NAMES[id]||id:'The room\'s blade',line:bag?.owned?.length?'Your own weapons work here':'Bring a weapon from the maze',
        keys:bag?.owned?.length>1||bag?.owned?.length&&!id?press+' next weapon':''},{x:K.RACK.x,y:1.95,z:K.RACK.z}];
    }
    if(at.way)return [{title:sel.road<0?'Each road in turn':ROAD_NAMES[sel.road],line:'Where the next imps march',keys:press+' next way'},{x:way.position.x,y:1.95,z:way.position.z}];
    if(G.phase!=='play'||!side)return null;
    if(at.plot>=0){
      const p=map.plots[at.plot],tw=G.towers[at.plot];
      if(tw){
        const d=K.TOWER[tw.type],cost=K.upgradeCost(tw);
        return [{title:d.name+' · level '+tw.lv,cost:cost?'Upgrade: '+cost+' gold':'Top level',poor:cost>gold,line:d.blurb,keys:cost?press+' upgrade':''},{x:p.x,y:1.9,z:p.z}];
      }
      const type=picked('tower'),d=K.TOWER[type],cost=d.levels[0].cost;
      return [{title:d.name,cost:cost+' gold',poor:cost>gold,line:d.blurb,keys:press+' build'+(open('tower').length>1?' · '+alt+' next':'')},{x:p.x,y:1.55,z:p.z}];
    }
    if(at.barracks){
      const kind=picked('guard'),d=K.UNIT[kind],full=d.max&&K.aliveOf(G,kind)>=d.max,cost=K.recruitCost(G,kind);
      return [{title:d.name,cost:full?'Only '+d.max+' at once':cost+' gold',poor:full||cost>gold,line:d.blurb,keys:press+' recruit'+(open('guard').length>1?' · '+alt+' next':'')},
        {x:map.barracks.x,y:1.85,z:map.barracks.z}];
    }
    if(at.tile>=0){
      const type=picked('trap'),d=K.TRAP[type],c=map.tiles[at.tile];
      return [{title:d.name,cost:d.cost+' gold',poor:d.cost>gold,line:d.blurb,keys:tool+' lay'+(open('trap').length>1?' · '+alt+' next':'')},{x:c.x,y:1.05,z:c.z}];
    }
    if(at.camp){
      const kind=picked('unit'),d=K.UNIT[kind],why=K.sendBlock(G,kind),band=K.WARBAND.costs[G.wb];
      const cost=why==='alive'?'Already marching':why==='cooldown'?'Resting: '+Math.ceil(G.bossCd)+' s':why==='full'?'The road is full':d.cost+' mana';
      return [{title:d.name,cost,poor:why==='cost'||why==='alive'||why==='cooldown'||why==='full',line:d.blurb,
        keys:press+' send · '+alt+' next · '+tool+(band?' Warband '+band:' Warband full')},{x:map.camp.x,y:1.85,z:map.camp.z}];
    }
    return null;
  }

  // ---- what the boards say -------------------------------------------------------------------------------------------
  let flash={s:'',until:0};
  function drawSigns(){
    const {press,alt,tool}=keys(),k=press+alt+tool,map=K.mapOf(G);
    const lines=(g,w,title,color,list)=>{text(g,title,w/2,58,70,color);list.forEach((l,i)=>text(g,l,w/2,134+i*52,33,undefined,w-40))};
    padSign.def.draw(k,(g,w)=>lines(g,w,'DEFEND',SIDE_HEX.def,[press+': take this side','Build on the stone plots','Trap the road, hire guards','Strike every imp']));
    padSign.atk.draw(k,(g,w)=>lines(g,w,'ATTACK',SIDE_HEX.atk,[press+': take this side','Send imps from the war tent','Raise your Warband','Smash towers and traps']));
    const soldier=picked('guard'),price=K.UNIT[soldier].name+': '+K.recruitCost(G,soldier)+' gold';
    barracksSign.draw(k+price,(g,w,h)=>{
      text(g,'GUARDHOUSE',w/2,h*0.23,48,SIDE_HEX.def);
      text(g,price,w/2,h*0.55,36,undefined,w-24);
      text(g,press+' recruit · '+alt+' choose',w/2,h*0.82,34,undefined,w-24);
    });
    campSign.draw(k,(g,w,h)=>{
      text(g,'WAR TENT',w/2,h*0.23,52,SIDE_HEX.atk);
      text(g,press+' send · '+alt+' choose',w/2,h*0.56,36,undefined,w-24);
      text(g,tool+' Warband',w/2,h*0.8,36,undefined,w-24);
    });
    const hp=Math.ceil(G.hp);
    hpSign.draw(''+hp,(g,w,h)=>{
      g.fillStyle='#5a1d14';g.fillRect(20,h*0.56,w-40,h*0.28);g.fillStyle='#6fc46a';g.fillRect(20,h*0.56,(w-40)*hp/K.MATCH.keepHp,h*0.28);
      text(g,'THE KEEP  '+hp,w/2,h*0.3,50);
    });
    const left=Math.ceil(K.timeLeft(G)),names={def:[],atk:[]};
    for(const [id,[side,name]] of Object.entries(G.roles))names[side].push({name:clean(id===myId()&&!A.watching?myName():name),gold:G.gear[id]?.rank>=K.MAX_RANK});
    const status=G.phase==='lobby'?'CHOOSE YOUR SIDES':G.phase==='count'?'THE HORN SOUNDS IN '+Math.ceil(G.count):
      G.phase==='over'?(G.winner==='def'?'THE KEEP HOLDS':'THE KEEP HAS FALLEN'):Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
    const gold=Math.floor(G.gold),mana=Math.floor(G.mana),call=S.t<flash.until?flash.s:'';
    const mine=G.phase==='over'&&result?.round===G.round?result:null;
    board.draw(JSON.stringify([status,hp,gold,mana,names,G.winner,G.map,G.diff,G.wb,call,mine&&[mine.gained,mine.rank]]),(g,w,h)=>{
      text(g,status,w/2,56,G.phase==='play'?80:60,G.phase==='over'?SIDE_HEX[G.winner]:'#fff1cc',w-60);
      g.fillStyle='#5a1d14';g.fillRect(60,108,w-120,40);g.fillStyle='#6fc46a';g.fillRect(60,108,(w-120)*hp/K.MATCH.keepHp,40);
      text(g,'KEEP '+hp+' / '+K.MATCH.keepHp,w/2,129,32,'#ffffff');
      text(g,call||map.name+' · '+K.DIFF[G.diff].name,w/2,178,call?40:32,call?'#ff6a48':'#d8c090',w-60);
      K.SIDES.forEach((side,i)=>{
        const x=w*(i?0.75:0.25);
        text(g,side==='def'?'DEFENDERS':'ATTACKERS',x,224,46,SIDE_HEX[side]);
        text(g,side==='def'?gold+' gold':mana+' mana'+(G.wb?' · Warband '+G.wb:''),x,274,36,'#ffd27a',w/2-60);
        if(mine)return;
        const list=names[side].length?names[side]:[{name:G.phase==='lobby'||G.phase==='count'?'—':'Computer'}];
        list.slice(0,3).forEach((n,j)=>{
          const s=n.name+(j===2&&list.length>3?' +'+(list.length-3):'');
          if(n.gold)trimmed(g,s,x,322+j*42,36,w/2-60);else text(g,s,x,322+j*42,34,undefined,w/2-60);
        });
      });
      if(mine){
        text(g,(mine.won?'Victory':'Defeat')+': +'+mine.gained+' XP'+(mine.weapon?' · weapon +'+mine.weapon:'')+(mine.star?' · ★ new star':''),w/2,338,40,'#fff1cc',w-60);
        text(g,mine.rankUp?'SIEGE RANK '+mine.rank+'!':'Siege Rank '+mine.rank,w/2,392,mine.rankUp?46:36,'#ffe58a',w-60);
      }
    });
    if(!prog)return;
    const at=rankProgress(prog.xp),up=nextUnlock(at.rank),stars=Object.values(prog.stars).reduce((a,s)=>a+s.def+s.atk,0);
    const last=result?'Last match +'+result.gained+' XP'+(result.unlocked.length?' · new: '+result.unlocked.map(i=>i.name).join(', '):''):'';
    ranks.draw(JSON.stringify([prog.xp,stars,last,G.kit,prog.wins,prog.matches]),(g,w,h)=>{
      text(g,'HALL OF RANKS',w/2,50,52,'#ffd27a');
      if(at.rank>=K.MAX_RANK)trimmed(g,clean(myName())+' · Siege Rank '+at.rank,w/2,116,50,w-50);
      else text(g,'Siege Rank '+at.rank,w/2,116,56,'#fff1cc');
      g.fillStyle='#4a2c14';g.fillRect(70,156,w-140,34);g.fillStyle='#e8b84a';g.fillRect(70,156,(w-140)*(at.need?at.into/at.need:1),34);
      text(g,at.need?at.into+' / '+at.need+' XP':'Every rank earned',w/2,174,26,'#ffffff');
      if(up){
        text(g,'Rank '+up.rank+' brings',w/2,234,32,'#d8c090');
        text(g,up.items.map(i=>i.name).join(' and '),w/2,278,40,'#9fe6a0',w-50);
      }else text(g,'Your banner flies gold',w/2,256,38,'#ffe58a');
      text(g,'Wins '+prog.wins+' of '+prog.matches+' · ★ '+stars+' of '+K.MAP_IDS.length*6,w/2,342,32,undefined,w-50);
      if(G.kit>at.rank)text(g,'Playing with rank '+G.kit+' kit',w/2,390,30,'#8fc0ff',w-50);
      if(last)text(g,last,w/2,440,28,'#f6e8c8',w-40);
    });
  }

  // touch screens have no Alternate or Tool button of their own, so a station offers them while you face it
  let touchActs=[],lastHud=null;
  S.choose=i=>touchActs[i]?.();
  function hud(at){
    let h='';
    touchActs=[];
    if(A.watching)h='<small>'+(A.label||'')+'</small>';
    else if(o.inputDevice?.()==='touch'){
      const acts=[],alt=label=>acts.push([label,()=>alternate(target())]),tool=label=>acts.push([label,()=>useTool(target())]);
      if(at.table&&between())alt('Difficulty');
      if(G.phase==='play'){
        if(at.plot>=0&&!G.towers[at.plot])alt('Next tower');
        else if(at.barracks)alt('Next guard');
        if(at.tile>=0){tool('Lay '+K.TRAP[picked('trap')].name);if(at.plot<0&&!at.barracks)alt('Next trap')}
        if(at.camp){alt('Next imp');tool('Warband')}
      }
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
    // gear needs no place to stand
    if(!A.playing()||!from&&kind!=='gear'||!present().includes(String(id))||!K.validIntent(kind,data))return;
    K.applyIntent(G,String(id),kind,data,from,S.t,nameOf(String(id)));
  };

  const noted=new Set(),prev={};
  let phase=G.phase,stun=0,immune=0,shake=0,holding=false,seenEvent=0,rackShows=null,bandRank=0;
  function events(fresh){
    const list=G.events;
    if(fresh){seenEvent=list.at(-1)?.[0]??0;return}
    for(const [,kind,x,z] of list.slice(list.findIndex(e=>e[0]===seenEvent)+1)){
      const what=K.EVENTS[kind];
      if(what==='boom'){snd('siegeSapper',x,z);fx.puff(x,0.8,z,0xffa030,2.2,0.55);fx.puff(x,1.3,z,0x4a3a34,1.6,0.9,1.2,0.1);fx.ring(x,z,0xffb050,2.4,0.5)}
      else if(what==='mine'){const r=K.TRAP.mine.splash;snd('siegeBoom',x,z);fx.puff(x,0.5,z,0xff8a20,r,0.5);fx.puff(x,1,z,0xffe080,r*0.6,0.35);fx.ring(x,z,0xff9030,r,0.6);fx.shards(x,0.2,z,0xffc050,r,8)}
      else if(what==='split'){snd('siegeTar',x,z);fx.puff(x,0.6,z,0xff5a10,1.3,0.45);fx.shards(x,0.3,z,0x3a2a24,1.2,7)}
      else if(what==='boss'){o.snd('siegeWarlord');flash={s:'THE WARLORD MARCHES',until:S.t+5};fx.ring(x,z,0xff3a20,3.5,1.2)}
    }
    if(list.length)seenEvent=list.at(-1)[0];
  }
  S.update=(dt,input)=>{
    dt=Math.min(dt,0.1);S.t+=dt;
    if(!prog)load();
    let at={pad:null,plot:-1,tile:-1};
    const ox=b.x,oz=b.z;
    if(!A.watching){
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      stun=Math.max(0,stun-dt);immune=Math.max(0,immune-dt);shake=Math.max(0,shake-dt*1.4);
      walker.step(dt,stun>0?{...input,mx:0,my:0,jump:false,sprint:false}:input,S.yaw);
      announce(dt);
      if(A.playing()){
        K.muster(G,dt,present());
        for(const [id,r] of Object.entries(G.roles))r[1]=String(nameOf(id)).slice(0,16);
        K.step(G,dt);
      }
      // the other side's soldiers knock you off your feet; nothing here costs a heart
      const side=role();
      if(side&&G.phase==='play'&&immune<=0&&b.y<1){
        const foe=G.units.find(u=>K.UNIT[u.k].side!==side&&!K.UNIT[u.k].fly&&Math.hypot(u.x-b.x,u.z-b.z)<K.KNOCK.reach);
        if(foe){
          const dx=b.x-foe.x,dz=b.z-foe.z,d=Math.hypot(dx,dz)||1;
          b.x+=dx/d*K.KNOCK.push;b.z+=dz/d*K.KNOCK.push;
          stun=K.KNOCK.stun;immune=K.KNOCK.immune;shake=1;o.snd('hitHammer');o.rumble?.(300,0.8,0.5);
        }
      }
    }
    if(G.map!==shown)showMap(G.map);
    else if(G.phase==='lobby'||G.phase==='over')buildAhead();
    if(!A.watching){
      const side=role();
      // your own minutes in this match are what earns experience
      if(side&&(G.phase==='play'||G.phase==='count')&&joined.round!==G.round)joined={round:G.round,t:G.t};
      at=target();
      const press=!!input.press,alt=!!input.alternate,tool=!!input.tool;
      if(stun<=0){
        if(press&&!prev.press)holding=interact(at);
        else if(press&&holding&&!at.pad)swing();
        if(alt&&!prev.alt)alternate(at);
        if(tool&&!prev.tool)useTool(at);
      }
      if(!press)holding=false;
      Object.assign(prev,{press,alt,tool});
    }
    const fresh=G.phase!==phase;
    if(fresh){
      if(G.phase==='play'||G.phase==='over')o.snd('siegeHorn');
      if(G.phase==='over'&&phase==='play'&&!A.watching)settle();
      phase=G.phase;
    }
    if(!A.watching&&b.y<1.3&&crossedDoor(ox,oz,b.x,b.z,DOOR,0.66)){finish({k:'leave',why:'keepSiege',achieve:[...earned]});return}
    events(fresh);
    army.draw(G,S.t,dt);drawBots(dt);drawArms();drawSigns();
    fx.update(dt);
    const rankNow=G.wb;
    if(rankNow>bandRank&&G.phase==='play'){const c=K.mapOf(G).camp;snd('siegeUpgrade',c.x,c.z);fx.ring(c.x,c.z,0xff6a30,2.5,0.8)}
    bandRank=rankNow;
    // the stations: card, rings and highlight
    // a fight comes first: no card in the way of a blow
    const info=A.watching||inFront()?null:cardFor(at);
    if(info)card.show(info[0],info[1],{x:b.x,y:EYE+b.y,z:b.z});else card.hide();
    const map=K.mapOf(G),spot=at.plot>=0?map.plots[at.plot]:null,tw=spot&&G.towers[at.plot];
    plotHi.visible=!!spot;tileHi.visible=at.tile>=0&&!spot&&!at.barracks;rangeRing.visible=!!spot;
    if(spot){
      plotHi.position.set(spot.x,0.14,spot.z);rangeRing.position.set(spot.x,0.11,spot.z);
      const r=tw?K.towerStats(tw).range:K.TOWER[picked('tower')].levels[0].range;rangeRing.scale.set(r,1,r);
    }
    if(tileHi.visible){const c=map.tiles[at.tile];tileHi.position.set(c.x,0.07,c.z);tileHi.rotation.y=Math.atan2(c.dx,c.dz)}
    if(spot||tileHi.visible){
      const cost=tw?K.upgradeCost(tw):spot?K.TOWER[picked('tower')].levels[0].cost:K.TRAP[picked('trap')].cost;
      hiMat.color.setHex(G.gold>=cost?0x8dff8a:0xff7a5a);
    }
    for(const side of K.SIDES){
      padRing[side].scale.setScalar(!role()?1+Math.sin(S.t*3)*0.06:role()===side?1.12:1);
      const gold=Object.entries(G.roles).some(([id,r])=>r[0]===side&&G.gear[id]?.rank>=K.MAX_RANK);
      for(const m of banners[side]){m.visible=gold;if(gold)m.userData.pose(S.t)}
    }
    // the map table and the rack show what is chosen
    drawTable(G.map,G.diff,prog.stars[G.map]);
    const w=o.weapons?.()?.held||'',key=w||role()||'def';
    if(key!==rackShows){
      rackShows=key;rack.userData.slot.clear();
      const m=(w&&weaponModel(w))||BLADE[role()||'def']();m.scale.setScalar(0.9);rack.userData.slot.add(m);
    }
    for(const q of flames){const k=0.88+Math.sin(S.t*11+q.ph)*0.08+Math.sin(S.t*23+q.ph*2)*0.04;q.l.intensity=q.power*k;q.f.scale.set(1,1.2*k+0.1,1);q.f.rotation.y=S.t*2}
    keep.userData.pose(S.t);current.update(S.t);
    // Mob Archive: each kind of soldier, the first time you look at one on a live visit
    if(!A.watching&&noted.size<MOB_IDS.size){
      const cp=Math.cos(S.pitch),eye=[b.x,EYE+b.y,b.z],dir=[Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp];
      for(const u of G.units){const id=MOB_ID[u.k];if(!noted.has(id)&&spotted(eye,dir,[u.x,K.UNIT[u.k].fly?1.6:0.8,u.z],14)){noted.add(id);o.mob?.(id,seed)}}
    }
    hud(at);
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,shake>0?Math.sin(S.t*18)*0.06*shake:0,'YXZ');
    cam.updateMatrixWorld();
    bars.begin(cam);army.marks(G,bars,S.t);bars.end();
    veil.visible=fade>0;
    if(fade>0){
      veil.material.opacity=Math.min(1,fade*1.4);fade-=dt*1.6;
      veil.position.set(0,0,-0.5).applyQuaternion(cam.quaternion).add(cam.position);veil.quaternion.copy(cam.quaternion);
    }
  };
  showMap(G.map);
  return S;
}
