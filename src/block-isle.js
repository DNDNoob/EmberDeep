// A strange door onto a blocky island in an endless sea. A wooden sword stands in a stump by the dock: whoever pulls it is the
// Law, counts blind while everyone else hides, then hunts. Alone, five islanders do the hiding.
// Terrain and collision: src/block-isle-world.js. Round rules (shared with the host): src/block-isle-rules.js.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {spotted} from './room-mobs.js';
import {clamp,TAU} from './lib/math.js';
import {mulberry32} from './lib/rng.js';
import * as mats from './lib/materials.js';
import {ASSETS} from './assets/index.js';
import {FACES,quadBatch,blockAtlas,blockMaterial,tileUV} from './assets/voxel.js';
import {islandWorld,SIZE,HALF,TOP,SEA,DOCK,PEN,DOOR,STUMP,START,SIGN_POSTS,GRASS,DIRT,SAND,LOG,LEAF,PLANK,STONE,DECK} from './block-isle-world.js';
import {COUNT,HUNT,REACH} from './block-isle-rules.js';

const EYE=1.6,SKY=0x86c6f4,COOL=0.5,ISLANDERS=5;
const SKINS={[GRASS]:{top:'grassTop',side:'grassSide',bottom:'dirt'},[DIRT]:{top:'dirt',side:'dirt',bottom:'dirt'},[SAND]:{top:'sand',side:'sand',bottom:'sand'},
  [LOG]:{top:'logTop',side:'logSide',bottom:'logTop'},[LEAF]:{top:'leaves',side:'leaves',bottom:'leaves'},[PLANK]:{top:'plank',side:'plank',bottom:'plank'},
  [STONE]:{top:'stone',side:'stone',bottom:'stone'}};

// every face that shows, with darkened inner corners, and dimmer under a roof
function terrainGeometry(world){
  const q=quadBatch(),at=world.at;
  const shaded=(cx,j,cz)=>{for(let k=j;k<TOP;k++){const t=at(cx,k,cz);if(t&&t!==LEAF)return true}return false};
  for(let j=0;j<TOP;j++)for(let cz=0;cz<SIZE;cz++)for(let cx=0;cx<SIZE;cx++){
    const type=at(cx,j,cz);if(!type||type===DECK)continue;
    for(const f of FACES){
      const [nx,ny,nz]=f.n,ax=cx+nx,ay=j+ny,az=cz+nz;
      if(ay<0)continue;
      const next=at(ax,ay,az);if(next&&next!==DECK)continue;
      const dim=shaded(ax,ay,az)?0.55:1;
      const corner=f.c.map(c=>{
        // the two neighbors and the diagonal that crowd this corner, in the layer in front of the face
        const off=[c[0]*2-1,c[1]*2-1,c[2]*2-1],axes=[0,1,2].filter(i=>!f.n[i]),p=[ax,ay,az],a=p.slice(),b=p.slice(),d=p.slice();
        a[axes[0]]+=off[axes[0]];b[axes[1]]+=off[axes[1]];d[axes[0]]+=off[axes[0]];d[axes[1]]+=off[axes[1]];
        const s1=at(...a)?1:0,s2=at(...b)?1:0,s3=at(...d)?1:0;
        return f.shade*dim*(0.58+0.14*(s1&&s2?0:3-s1-s2-s3));
      });
      const skin=SKINS[type];
      q.quad(f.c.map(c=>[cx-HALF+c[0],j+c[1],cz-HALF+c[2]]),f.c.map(c=>[c[3],c[4]]),ny>0?skin.top:ny<0?skin.bottom:skin.side,corner,f.n);
    }
  }
  return q.geometry();
}
function deckGeometry(world){
  const q=quadBatch();
  for(let cz=0;cz<SIZE;cz++)for(let cx=0;cx<SIZE;cx++)if(world.at(cx,0,cz)===DECK){
    const x=cx-HALF,z=cz-HALF;
    q.box(x,0.82,z,1,0.18,0.96,{top:'plank',color:(cz+cx*3)%4?0xffffff:0xded2c4});
  }
  const post=(x,z,h=1.35)=>q.box(x-0.14,0,z-0.14,0.28,h,0.28,{top:'logTop',side:'logSide'});
  for(let z=DOCK.z0+1;z<=DOCK.z1;z+=2.5){post(DOCK.x0-0.02,z);post(DOCK.x1+0.02,z,z>PEN.z0&&z<PEN.z1?0.9:1.35)}
  for(const z of [PEN.z0,PEN.z1])post(PEN.x1,z,0.9);
  return q.geometry();
}
function tuftGeometry(world){
  const q=quadBatch(),uv=[[0,0],[1,0],[1,1],[0,1]];
  for(const k of world.tufts){
    const [x,z]=k.split(',').map(Number),y=world.floorOf(x,z),h=1.15;
    for(const [a,b] of [[[0.08,0.08],[0.92,0.92]],[[0.92,0.08],[0.08,0.92]]])
      q.quad([[x+a[0],y,z+a[1]],[x+b[0],y,z+b[1]],[x+b[0],y+h,z+b[1]],[x+a[0],y+h,z+a[1]]],uv,'tallgrass',1,[0,1,0]);
  }
  return q.geometry();
}
function waterTexture(){
  const cv=document.createElement('canvas');cv.width=cv.height=16;
  const g=cv.getContext('2d'),r=mulberry32(91);
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const j=0.94+r()*0.12;g.fillStyle=`rgb(${Math.round(48*j)},${Math.round(116*j)},${Math.round(196*j)})`;g.fillRect(x,y,1,1)}
  for(let i=0;i<7;i++){g.fillStyle='rgb(92,164,222)';g.fillRect((r()*13)|0,(r()*16)|0,2+((r()*3)|0),1)}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(150,150);
  return t;
}

export function blockIsleRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  const sd=(seed>>>0)||1,rng=mulberry32(sd^0x6b1d),world=islandWorld(sd);
  cam.fov=72;cam.near=0.05;cam.far=600;
  const prevBg=scene.background;scene.background=new THREE.Color(SKY);
  scene.fog=new THREE.Fog(SKY,45,260);
  onClear(()=>{scene.background=prevBg;scene.fog=null});

  // ---- the island
  const atlas=blockAtlas(sd),blocks=blockMaterial(atlas);
  group.add(new THREE.Mesh(terrainGeometry(world),blocks),new THREE.Mesh(deckGeometry(world),blocks));
  // transparent so the contact-shadow pass leaves the cut-out blades alone
  group.add(new THREE.Mesh(tuftGeometry(world),new THREE.MeshStandardMaterial({map:atlas,vertexColors:true,roughness:1,alphaTest:0.5,transparent:true,side:THREE.DoubleSide})));
  const waterTex=waterTexture(),water=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshStandardMaterial({map:waterTex,roughness:0.75,metalness:0}));
  water.rotation.x=-Math.PI/2;water.position.y=SEA;group.add(water);
  // a square sun and flat block clouds
  const sun=new THREE.Mesh(new THREE.BoxGeometry(14,14,1),mats.glow({color:new THREE.Color(1.5,1.35,0.9),fog:false,unique:true}));
  sun.position.set(90,150,-170);sun.lookAt(0,0,0);group.add(sun);
  const clouds=new THREE.Group(),cloudMat=mats.glow({color:0xf4f9ff,fog:false,transparent:true,opacity:0.92,unique:true}),puffGeo=new THREE.BoxGeometry(1,1,1);
  for(let i=0;i<22;i++){
    const x=(rng()-0.5)*420,z=(rng()-0.5)*420;
    for(let k=0;k<3;k++){const m=new THREE.Mesh(puffGeo,cloudMat);m.scale.set(12+rng()*16,2.5,8+rng()*10);m.position.set(x+(k-1)*9,58+(i%3)*0.4+k*0.05,z+(rng()-0.5)*9);clouds.add(m)}
  }
  group.add(clouds);
  const hemi=new THREE.HemisphereLight(0xe2f0ff,0xc4ab80,1.55),sunL=new THREE.DirectionalLight(0xfff0cf,1.7);
  sunL.position.set(14,30,19);group.add(hemi,sunL);

  // ---- props
  const prop=(id,opts,x,y,z,ry=0)=>{const m=ASSETS[id].build(opts);m.position.set(x,y,z);m.rotation.y=ry;group.add(m);return m};
  prop('block-door',{atlas},DOOR.x,1,DOOR.z,Math.PI);
  prop('block-stump',{atlas},STUMP.x,1,STUMP.z);
  prop('block-sign',{},STUMP.x,3.55,STUMP.z-0.5);
  for(const side of [-1,1]){
    const post=new THREE.Mesh(new THREE.BoxGeometry(0.16,3,0.14),mats.wood({color:0x5a3c22}));post.position.set(STUMP.x+side*SIGN_POSTS,2.5,STUMP.z-0.58);group.add(post);
  }
  const fence=(x,z,len,ry)=>prop('block-fence',{length:len},x,1,z,ry);
  fence(PEN.x0,PEN.z0,PEN.x1-PEN.x0,0);fence(PEN.x0,PEN.z1,PEN.x1-PEN.x0,0);fence(PEN.x1,PEN.z0,PEN.z1-PEN.z0,-Math.PI/2);
  fence(PEN.x0,PEN.z0,PEN.gate0-PEN.z0,-Math.PI/2);fence(PEN.x0,PEN.gate1,PEN.z1-PEN.gate1,-Math.PI/2);
  const stumpSword=prop('block-sword',{},STUMP.x,2.24,STUMP.z);stumpSword.rotation.z=Math.PI;
  // the sword in your own hand (rooms hide `hand` in third person) and the one you see someone else carry
  const hand=new THREE.Group(),held=ASSETS['block-sword'].build();
  held.position.set(0.4,-0.34,-0.66);held.rotation.set(-0.55,-0.75,0.42);held.scale.setScalar(0.55);hand.add(held);hand.visible=false;group.add(hand);
  const carried=ASSETS['block-sword'].build();carried.visible=false;group.add(carried);
  // the blindfold: a black shell round your head while you count
  const veil=new THREE.Mesh(new THREE.SphereGeometry(0.3,12,8),new THREE.MeshBasicMaterial({color:0x000000,side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false}));
  veil.renderOrder=999;veil.visible=false;veil.frustumCulled=false;group.add(veil);

  // ---- block puffs
  const bits=[],bitGeo=new THREE.BoxGeometry(0.11,0.11,0.11),bitMats=[0xf4f0e6,0xd9bd6a,0xbdb6a8].map(color=>mats.stone({color}));
  for(let i=0;i<48;i++){const m=new THREE.Mesh(bitGeo,bitMats[i%3]);m.visible=false;group.add(m);bits.push({m,life:0,vx:0,vy:0,vz:0})}
  let bitAt=0;
  const puff=(x,y,z,n=14)=>{
    for(let i=0;i<n;i++){const p=bits[bitAt++%bits.length];p.life=0.55+rng()*0.3;p.m.visible=true;p.m.position.set(x,y,z);
      p.vx=(rng()-0.5)*3.4;p.vy=1+rng()*2.8;p.vz=(rng()-0.5)*3.4}
    o.snd('blockPuff');
  };

  // ---- the islanders (only when you are the one visitor)
  const slot=i=>({x:PEN.x0+1.3+(i%3)*1.5,z:PEN.z0+1.1+Math.floor(i/3)*2.6,y:1});
  const spawnable=[...world.nodes.values()].filter(n=>n.y<=2&&n.z<8&&Math.hypot(n.x,n.z-4)<11);
  const folks=Array.from({length:ISLANDERS},(_,i)=>{
    const model=ASSETS['block-islander'].build({seed:i});group.add(model);
    const n=spawnable[(rng()*spawnable.length)|0];
    return {id:'n'+i,model,node:n,x:n.x,y:n.y,z:n.z,path:[],mode:'wander',wait:rng()*3,ry:rng()*TAU,spot:null,bolts:0,startle:0,moving:0};
  });

  // ---- state
  const S={t:0,yaw:0,pitch:0,bloom:0.12,seed:sd,hand,veil,world,folks,round:null,seen:0,cool:0,swing:0,wasPress:true,noted:false,nag:0,tick:-1};
  const walker=S.walker=createRoomWalker({o,eye:EYE,x:START.x,z:START.z,
    groundAt:(x,z)=>world.groundAt(x,z,walker.b.y),ceilingAt:(x,z)=>world.ceilingAt(x,z,walker.b.y),
    collide:b=>{
      // step back along whichever axis ran into something, unless we were already inside it
      const p=last;
      if(world.blocked(b.x,b.z,b.y)&&!world.blocked(p.x,p.z,b.y)){
        if(!world.blocked(b.x,p.z,b.y))b.z=p.z;
        else if(!world.blocked(p.x,b.z,b.y))b.x=p.x;
        else{b.x=p.x;b.z=p.z}
      }
      if(jailed())world.clampPen(b);
      p.x=b.x;p.z=b.z;
    }});
  const b=walker.b;b.y=1;
  const last={x:b.x,z:b.z};
  const place=(x,y,z)=>{Object.assign(b,{x,y,z,vx:0,vz:0,vy:0});last.x=x;last.z=z};

  const me=()=>o.roomMe?.()||'me';
  const party=()=>A.party();
  const alone=()=>{const p=party();return !p||(p.members?.size||1)<=1};
  const iAmLaw=()=>!!S.round&&S.round.law===me();
  const jailed=()=>!!S.round&&S.round.tagged.has(me());
  const counting=()=>!!S.round&&S.round.t<COUNT;
  const showFolks=()=>S.round?S.round.npc&&iAmLaw():alone();

  // ---- islander movement
  const goTo=(f,node,mode)=>{f.path=world.path(f.node,node);f.mode=mode};
  function scatter(){
    const r=mulberry32(sd+S.round.r*7919),spots=world.hides.slice();
    for(let i=spots.length-1;i>0;i--){const j=(r()*(i+1))|0;[spots[i],spots[j]]=[spots[j],spots[i]]}
    folks.forEach((f,i)=>{f.spot=spots[i%spots.length];f.bolts=0;f.startle=0;goTo(f,f.spot,'run')});
  }
  function jail(f,i){
    puff(f.x,f.y+0.8,f.z);
    Object.assign(f,slot(i),{path:[],mode:'jail',ry:-Math.PI/2,moving:0});
  }
  function release(){
    for(const f of folks){
      if(f.mode==='jail'){const n=spawnable[(rng()*spawnable.length)|0];Object.assign(f,{node:n,x:n.x,y:n.y,z:n.z});puff(n.x,n.y+0.8,n.z,6)}
      Object.assign(f,{mode:'wander',path:[],wait:rng()*2,spot:null});
    }
  }
  function moveFolk(f,dt){
    f.moving=0;
    if(f.mode==='jail')return;
    const law=S.round&&iAmLaw()&&!counting();
    if(law&&f.mode==='hide'&&f.bolts<2){
      const d=Math.hypot(b.x-f.x,b.z-f.z);
      if(f.startle>0){
        f.startle-=dt;
        if(f.startle<=0){
          let best=null,far=-1;
          for(const n of world.hides){
            if(folks.some(g=>g.spot===n))continue;
            const k=Math.hypot(n.x-b.x,n.z-b.z)+rng()*6;if(k>far){far=k;best=n}
          }
          if(best){f.spot=best;f.bolts++;goTo(f,best,'run')}
        }
      }else if(d<(world.tufts.has(Math.floor(f.x)+','+Math.floor(f.z))?2.6:5)&&world.sees([b.x,b.y+EYE,b.z],[f.x,f.y+0.8,f.z]))f.startle=0.7;
    }
    if(!f.path.length){
      if(f.mode==='run')f.mode='hide';
      else if(f.mode==='wander'&&(f.wait-=dt)<=0){
        f.wait=1+rng()*4;
        for(let k=0;k<12;k++){const n=spawnable[(rng()*spawnable.length)|0];if(Math.hypot(n.x-f.x,n.z-f.z)<7){goTo(f,n,'wander');break}}
      }
      return;
    }
    let step=(f.mode==='run'?5.4:1.5)*dt;
    while(step>0&&f.path.length){
      const n=f.path[0],dx=n.x-f.x,dz=n.z-f.z,d=Math.hypot(dx,dz);
      if(d>1e-3)f.ry=Math.atan2(dx,dz);
      if(d<=step){step-=d;f.x=n.x;f.z=n.z;f.node=n;f.path.shift()}
      else{f.x+=dx/d*step;f.z+=dz/d*step;step=0}
    }
    const next=f.path[0]||f.node;
    f.y+=clamp(next.y-f.y,-9*dt,9*dt);
    f.moving=1;
  }

  // ---- the round
  function begin(q){
    const age=Math.max(0,q.age||0);
    S.round={r:q.r,law:q.law,npc:!!q.npc,t:age,tagged:new Set(),eligible:age<COUNT,caught:0};
    S.seen=q.r;S.tick=-1;S.nag=0;
    stumpSword.visible=false;
    o.snd('countBell');
    if(iAmLaw()){o.rumble?.(200,0.5,0.6);if(S.round.npc)scatter()}
  }
  function toPen(){
    puff(b.x,b.y+1,b.z);
    place(PEN.x0+2.5,1,PEN.z0+2.5);S.yaw=-Math.PI/2;S.pitch=0;
  }
  function caught(id,quiet){
    const R=S.round;if(!R||R.tagged.has(id))return;
    R.tagged.add(id);
    if(!quiet){
      o.snd('woodBonk');
      const at=o.roomPeers?.()?.get(id)?.pose;
      if(at&&id!==me())puff(at[0],at[1]+1,at[2]);
    }
    if(id===me()){toPen();o.rumble?.(350,0.8,0.8)}
  }
  function endRound(result){
    const R=S.round;if(!R)return;
    const law=iAmLaw();
    if(!A.watching){
      if(result==='law'&&law)o.achieve?.('blockIsle');
      if(result==='hiders'&&!law&&R.eligible&&!R.tagged.has(me()))o.achieve?.('blockIsleHide');
    }
    if(result==='hiders')o.snd('huntHorn');
    else if(result==='law')o.snd('countBell');
    S.round=null;veil.visible=false;hand.visible=false;carried.visible=false;stumpSword.visible=true;
    release();
  }
  function pull(){
    o.snd('woodSwing');
    if(party())o.roomEvent('pull');
    else begin({r:S.seen+1,law:me(),npc:true,age:0});
  }
  // the host's word on the round (a shared visit)
  S.partyApply=q=>{
    if(!q||!Number.isInteger(q.r)||!Array.isArray(q.tagged))return;
    if(q.r!==S.seen){
      if(S.round)endRound('gone');
      S.seen=q.r;
      if(q.over)return;
      begin(q);for(const id of q.tagged)caught(id,true);
    }else if(S.round){
      for(const id of q.tagged)caught(id,false);
      if(q.over)endRound(q.over);
    }
  };
  const eyeDir=()=>{const cp=Math.cos(S.pitch);return [Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp]};
  const facing=(x,z,min)=>{const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);return d<0.5||(Math.sin(S.yaw)*dx-Math.cos(S.yaw)*dz)/d>min};
  // who this swing would land on: the nearest hider within reach, in front and not behind a wall
  function target(){
    const R=S.round;let best=null,d0=REACH;
    const consider=(id,x,y,z,extra)=>{
      const d=Math.hypot(x-b.x,z-b.z);
      if(R.tagged.has(id)||d>=d0||Math.abs(y-b.y)>1.8||!facing(x,z,0.5))return;
      const eye=[b.x,b.y+1.4,b.z];
      if(world.sees(eye,[x,y+0.9,z])||world.sees(eye,[x,y+0.35,z])){d0=d;best={id,...extra}}
    };
    if(R.npc)folks.forEach((f,i)=>{if(f.mode!=='jail')consider(f.id,f.x,f.y,f.z,{f,i})});
    else for(const [id,{pose,at}] of o.roomPeers?.()||[])if(performance.now()-at<2000&&party()?.members?.has(id)!==false)consider(id,pose[0],pose[1],pose[2]);
    return best;
  }
  S.swingAt=()=>{
    S.cool=COOL;S.swing=0.001;o.snd('woodSwing');
    const hit=target();if(!hit)return false;
    if(hit.f){S.round.tagged.add(hit.id);o.snd('woodBonk');o.rumble?.(120,0.6,0.6);jail(hit.f,hit.i)}
    else o.roomEvent('strike',hit.id);
    return true;
  };
  function roundStep(dt){
    const R=S.round;if(!R)return;
    R.t+=dt;
    if(R.t<COUNT){
      // a bell every few seconds, then a tick for each of the last three
      const left=Math.ceil(COUNT-R.t),k=left<=3?left:100+Math.floor(R.t/4);
      if(k!==S.tick){if(S.tick>=0)o.snd(left<=3?'countTick':'countBell');S.tick=k}
    }else if(S.tick!==0){S.tick=0;o.snd('countBell')}
    const p=party(),over=R.t>=COUNT+HUNT,found=R.npc&&iAmLaw()&&folks.every(f=>f.mode==='jail');
    if(!p){
      if(found)endRound('law');else if(over)endRound('hiders');
      return;
    }
    // the host decides; we only tell it when something may have changed
    if((S.nag-=dt)>0)return;
    const m=p.members,hiders=m?[...m.keys()].filter(id=>id!==R.law):[];
    const stale=!!m&&(!m.has(R.law)||(R.npc?m.size>1:!hiders.length||hiders.every(id=>R.tagged.has(id))));
    const kind=found?'end':over?'time':stale?'check':'';
    if(kind){o.roomEvent(kind);S.nag=1}
  }

  // ---- drawing what the state says
  function drawFolks(t){
    const show=showFolks();
    for(const f of folks){
      f.model.visible=show;
      f.model.position.set(f.x,f.y+(f.moving&&f.mode==='run'?Math.abs(Math.sin(t*10))*0.08:0),f.z);
      f.model.rotation.y=f.ry;
      f.model.userData.pose(t+f.ry,{speed:f.moving?(f.mode==='run'?1:0.5):0,state:f.mode==='hide'?'hide':'idle'});
    }
  }
  function drawSwords(){
    const law=iAmLaw();
    hand.visible=law&&!counting();
    hand.position.copy(cam.position);hand.quaternion.copy(cam.quaternion);
    held.userData.pose(S.t,S.swing);
    carried.visible=false;
    const at=S.round&&!law&&o.roomPeers?.()?.get(S.round.law)?.pose;
    if(at){
      const [x,y,z,yaw]=at;
      carried.position.set(x+Math.sin(yaw)*0.3+Math.cos(yaw)*0.34,y+0.95,z-Math.cos(yaw)*0.3+Math.sin(yaw)*0.34);
      carried.rotation.set(-0.5,-yaw,0);carried.visible=true;
    }
    veil.visible=law&&counting()&&!A.watching;
    veil.position.copy(cam.position);
    if(veil.visible)veil.material.opacity=clamp((COUNT-S.round.t)/2.5,0,1);
  }
  // in third person the hand is hidden, so the carried sword goes to your own body
  S.beforeRender=()=>{
    if(A.watching||!iAmLaw()||counting()||hand.visible)return;
    carried.position.set(b.x+Math.sin(S.yaw)*0.3+Math.cos(S.yaw)*0.34,b.y+0.95,b.z-Math.cos(S.yaw)*0.3+Math.sin(S.yaw)*0.34);
    carried.rotation.set(-0.5,-S.yaw,0);carried.visible=true;
  };
  const scenery=dt=>{
    waterTex.offset.x=(S.t*0.12)%1;waterTex.offset.y=Math.sin(S.t*0.35)*0.12;
    water.material.color.setScalar(0.96+Math.sin(S.t*0.9)*0.04);
    clouds.position.x=Math.sin(S.t*0.012)*40;
    for(const p of bits){
      if(p.life<=0)continue;
      p.life-=dt;p.vy-=9*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;p.m.rotation.x+=dt*7;p.m.rotation.z+=dt*5;
      p.m.visible=p.life>0;
    }
  };

  S.update=(dt,input)=>{
    S.t+=dt;
    if(S.cool>0)S.cool-=dt;
    if(S.swing>0){S.swing+=dt/0.3;if(S.swing>=1)S.swing=0}
    if(!A.watching){
      const press=!!input.press&&!S.wasPress;S.wasPress=!!input.press;
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      // the Law stands still while counting
      walker.step(dt,iAmLaw()&&counting()?{}:input,S.yaw);
      roundStep(dt);
      if(press){
        if(facing(DOOR.x,DOOR.z,0.4)&&Math.hypot(b.x-DOOR.x,b.z-DOOR.z)<1.7){finish({k:'leave',why:'blockIsle'});return}
        if(!S.round){if(facing(STUMP.x,STUMP.z,0.4)&&Math.hypot(b.x-STUMP.x,b.z-STUMP.z)<2.1)pull()}
        else if(iAmLaw()&&!counting()&&S.cool<=0)S.swingAt();
      }
      if(showFolks())for(const f of folks)moveFolk(f,dt);
      if(!S.noted&&showFolks()&&!(iAmLaw()&&counting())){
        const eye=[b.x,b.y+EYE,b.z],dir=eyeDir();
        if(folks.some(f=>spotted(eye,dir,[f.x,f.y+0.9,f.z],14)&&world.sees(eye,[f.x,f.y+0.9,f.z]))){S.noted=true;o.mob?.('islander',sd)}
      }
    }
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    scenery(dt);drawFolks(S.t);drawSwords();
  };

  const num=v=>+v.toFixed(2);
  S.snap=()=>({sd,x:num(b.x),y:num(b.y),z:num(b.z),yaw:num(S.yaw),pitch:num(S.pitch),law:iAmLaw()&&!counting()?1:0,
    n:showFolks()?folks.map(f=>[num(f.x),num(f.y),num(f.z),num(f.ry),f.mode==='hide'?1:0]):[]});
  S.apply=q=>{
    if(![q.x,q.y,q.z,q.yaw,q.pitch].every(Number.isFinite))return;
    S.yaw=q.yaw;S.pitch=clamp(q.pitch,-MOVE.roomPitch,MOVE.roomPitch);
    walker.watch(0.1,q.x,q.z,clamp(q.y,0,TOP));
    const list=Array.isArray(q.n)?q.n:[];
    folks.forEach((f,i)=>{const v=list[i];if(Array.isArray(v)&&v.length===5&&v.every(Number.isFinite)){[f.x,f.y,f.z,f.ry]=v;f.mode=v[4]?'hide':'wander'}});
    cam.position.set(b.x,EYE+b.y,b.z);cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    for(const f of folks){f.model.visible=list.length>0;f.model.position.set(f.x,f.y,f.z);f.model.rotation.y=f.ry}
    stumpSword.visible=!q.law;hand.visible=!!q.law;hand.position.copy(cam.position);hand.quaternion.copy(cam.quaternion);
  };
  return S;
}
