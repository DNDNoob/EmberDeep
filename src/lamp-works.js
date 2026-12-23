// The lamp works: a night-shift factory that builds work lamps, still running with nobody on the floor. Belts carry half-built lamps,
// stamping presses thump, and the Floodwarden, a walking floodlight as big as a truck, patrols the center aisle sweeping its beam.
// Cross the hall along the outer walkways, hiding behind the presses and crate stacks, to the shipping door in the far corner.
// Stand in the beam and its lens heats from amber to red; let it fill and the Floodwarden locks on and burns you where you stand.
// Running near it draws its head toward the noise; crouching in its light buys a moment. The door behind the spawn walks you back out.
// No hints (docs/strange-doors.md). Models: floodwarden (src/assets/creatures.js), conveyor, stamp-press, crate-stack and
// work-lamp-blank (src/assets/factory.js). This file keeps placement, the patrol and the rules.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {spotted} from './room-mobs.js';
import {mulberry32} from './lib/rng.js';
import {clamp,lerp} from './lib/math.js';
import {angDiff} from './lib/anim.js';
import * as mats from './lib/materials.js';
import {ASSETS} from './assets/index.js';

const EYE=1.6,HX=7,BACK=4,FAR=-26,H=8;
const SPAWN={x:0,z:2.6},ENTRY={x:0,z:BACK},EXIT={x:6.1,z:FAR};
const ROUTE=[-5,-9.5,-14,-18.5,-23,-18.5,-14,-9.5];   // the Floodwarden's stops along the center aisle (x 0)
const SPEED=1.05,PAUSE=2.6,CONE=0.3,RANGE=21,PITCH=0.34;
const FILL=0.55,DECAY=0.5,LOCK=0.75,HEAR=9;

// segment p->q against a box {x0,x1,y0,y1,z0,z1}: true when the segment passes through it (slab test)
function hitsBox(p,q,b){
  let t0=0,t1=1;
  for(const [a,d,lo,hi] of [[p.x,q.x-p.x,b.x0,b.x1],[p.y,q.y-p.y,b.y0,b.y1],[p.z,q.z-p.z,b.z0,b.z1]]){
    if(Math.abs(d)<1e-9){if(a<lo||a>hi)return false;continue}
    let u=(lo-a)/d,v=(hi-a)/d;if(u>v)[u,v]=[v,u];
    t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return false;
  }
  return true;
}
function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
// a painted sign: big stenciled letters on a steel plate
function signTex(text,{w=1024,h=256,bg='#2b3230',fg='#d8a722',font='bold 150px "Arial Black", Impact, sans-serif'}={}){
  return canvasTex(w,h,(x)=>{
    x.fillStyle=bg;x.fillRect(0,0,w,h);
    const rng=mulberry32(text.length*131);
    for(let i=0;i<500;i++){x.fillStyle='rgba(0,0,0,'+(0.05+rng()*0.1)+')';x.fillRect(rng()*w,rng()*h,2+rng()*6,1+rng()*3)}
    x.strokeStyle=fg;x.lineWidth=8;x.strokeRect(14,14,w-28,h-28);
    x.fillStyle=fg;x.font=font;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h/2+6);
    for(let i=0;i<120;i++){x.fillStyle='rgba(43,50,48,'+(0.3+rng()*0.5)+')';x.fillRect(rng()*w,rng()*h,3+rng()*10,2+rng()*5)}
  });
}

export function lampWorksRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  const rng=mulberry32((seed>>>0)^0x1a3b);
  cam.fov=72;cam.near=0.05;cam.far=80;
  const prevBg=scene.background;scene.background=new THREE.Color(0x07090a);
  scene.fog=new THREE.FogExp2(0x0a0c0c,0.035);
  onClear(()=>{scene.background=prevBg});

  // ---- the shell: a painted concrete floor with lane lines, block walls, a girder roof ----
  const floorTex=canvasTex(1024,1024,(x,w,h)=>{
    x.fillStyle='#4a4b47';x.fillRect(0,0,w,h);
    const r=mulberry32(seed^7);
    for(let i=0;i<4000;i++){const v=r();x.fillStyle=v<0.5?'rgba(0,0,0,'+(0.03+r()*0.07)+')':'rgba(255,255,240,'+(0.02+r()*0.04)+')';x.fillRect(r()*w,r()*h,1+r()*4,1+r()*4)}
    for(let i=0;i<14;i++){x.fillStyle='rgba(20,18,12,'+(0.08+r()*0.12)+')';x.beginPath();x.ellipse(r()*w,r()*h,20+r()*70,10+r()*40,r()*3,0,Math.PI*2);x.fill()}
    x.strokeStyle='rgba(0,0,0,0.25)';x.lineWidth=3;for(let i=0;i<=8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke();x.beginPath();x.moveTo(0,i*h/8);x.lineTo(w,i*h/8);x.stroke()}
  });
  floorTex.wrapS=floorTex.wrapT=THREE.RepeatWrapping;floorTex.repeat.set(3,6);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,BACK-FAR),mats.stone({map:floorTex,roughness:0.85}));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,0,(BACK+FAR)/2);group.add(floor);
  const lineMat=mats.stone({color:0xc79a20,roughness:0.7});
  for(const x of [-4.25,4.25,-2.95,2.95]){const l=new THREE.Mesh(new THREE.PlaneGeometry(0.1,24),lineMat);l.rotation.x=-Math.PI/2;l.position.set(x,0.005,-13.5);group.add(l)}
  const wallTex=canvasTex(512,512,(x,w,h)=>{
    x.fillStyle='#5a5e58';x.fillRect(0,0,w,h);const r=mulberry32(seed^13);
    x.strokeStyle='rgba(20,20,18,0.45)';x.lineWidth=3;
    for(let row=0;row<8;row++){const y=row*64;x.beginPath();x.moveTo(0,y);x.lineTo(w,y);x.stroke();for(let c=0;c<4;c++){const xx=(c*128+(row%2)*64)%w;x.beginPath();x.moveTo(xx,y);x.lineTo(xx,y+64);x.stroke()}}
    for(let i=0;i<1500;i++){x.fillStyle='rgba(0,0,0,'+(0.03+r()*0.06)+')';x.fillRect(r()*w,r()*h,1+r()*3,1+r()*3)}
    const g=x.createLinearGradient(0,h*0.55,0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(30,26,18,0.5)');x.fillStyle=g;x.fillRect(0,0,w,h);
  });
  wallTex.wrapS=wallTex.wrapT=THREE.RepeatWrapping;wallTex.repeat.set(6,1.5);
  const wallMat=mats.stone({map:wallTex,roughness:0.9});
  for(const s of [-1,1]){const w=new THREE.Mesh(new THREE.PlaneGeometry(BACK-FAR,H),wallMat);w.position.set(s*HX,H/2,(BACK+FAR)/2);w.rotation.y=-s*Math.PI/2;group.add(w)}
  for(const [z,ry] of [[BACK,Math.PI],[FAR,0]]){const w=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,H),wallMat);w.position.set(0,H/2,z);w.rotation.y=ry;group.add(w)}
  const roof=new THREE.Mesh(new THREE.PlaneGeometry(HX*2,BACK-FAR),mats.stone({color:0x15181a,roughness:1}));roof.rotation.x=Math.PI/2;roof.position.set(0,H,(BACK+FAR)/2);group.add(roof);
  const girderMat=mats.metal({color:0x3a3f3c,roughness:0.55});
  for(let z=BACK-2;z>FAR;z-=4){const g=new THREE.Mesh(new THREE.BoxGeometry(HX*2,0.4,0.25),girderMat);g.position.set(0,H-0.5,z);group.add(g)}
  for(const x of [-3.6,3.6]){const g=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.4,BACK-FAR),girderMat);g.position.set(x,H-0.5,(BACK+FAR)/2);group.add(g)}

  // ---- cover: conveyors down both sides of the aisle, presses and crate stacks along the outer walkways ----
  const boxes=[];   // what blocks the Floodwarden's line of sight (and the player)
  const addBox=(cx,cz,sx,sy,sz)=>{const b={x0:cx-sx/2,x1:cx+sx/2,y0:0,y1:sy,z0:cz-sz/2,z1:cz+sz/2};boxes.push(b);return b};
  const animated=[];
  for(const s of [-1,1]){
    const belt=ASSETS.conveyor.build({len:20,width:1.1});belt.position.set(s*3.6,0,-12.5);group.add(belt);
    animated.push(t=>belt.userData.pose(t,{speed:s*0.45}));addBox(s*3.6,-12.5,1.3,1.15,20);
    for(let i=0;i<11;i++){const lamp=ASSETS['work-lamp-blank'].build({seed:(seed+i*17+(s>0?5:0))>>>0});lamp.position.set(s*3.6,0.93,-21.5+i*1.8);lamp.rotation.y=rng()*6.28;group.add(lamp);
      const z0=lamp.position.z;animated.push(t=>{lamp.position.z=-22.5+((z0+22.5+t*s*0.45)%20+20)%20})}
  }
  const cover=[[-1,-4],[1,-6.5],[-1,-9],[1,-11.5],[-1,-14],[1,-16.5],[-1,-19],[1,-21.5],[-1,-24]];
  let n=0;
  for(const [s,z] of cover){
    const x=s*4.95;
    if(n++%2===0){
      const press=ASSETS['stamp-press'].build({seed:(seed+n*31)>>>0});press.position.set(x,0,z);press.rotation.y=-s*Math.PI/2;group.add(press);
      animated.push(t=>press.userData.pose(t,{rate:0.4+n*0.013}));addBox(x,z,1.45,3.0,1.65);
    }else{
      const crates=ASSETS['crate-stack'].build({seed:(seed+n*13)>>>0});crates.position.set(x,0,z);crates.rotation.y=rng()*0.2-0.1;group.add(crates);
      addBox(x,z,1.35,crates.userData.size.y,1.35);
    }
  }
  // the break room partition: tall lockers across the hall with gaps at both walkways, so the spawn is out of sight
  const lockerMat=mats.metal({color:0x4b6a72,roughness:0.5}),ventMat=mats.metal({color:0x22302f,roughness:0.6});
  for(let x=-5.4;x<=5.41;x+=0.6){
    const l=new THREE.Mesh(new THREE.BoxGeometry(0.58,2.3,0.55),lockerMat);l.position.set(x,1.15,-0.8);group.add(l);
    for(let k=0;k<3;k++){const v=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.03,0.01),ventMat);v.position.set(x,1.9-k*0.06,-0.52);group.add(v)}
  }
  addBox(0,-0.8,11.4,2.3,0.6);
  const bench=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.45,0.45),mats.wood({color:0x6a4a2c}));bench.position.set(-2.6,0.23,1.2);group.add(bench);addBox(-2.6,1.2,2.2,0.45,0.45);
  // signs: the works' name over the floor, SHIPPING over the exit, a shift board in the break room
  const sign=(text,w,h,x,y,z,ry,o2)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mats.stone({map:signTex(text,o2),roughness:0.7}));m.position.set(x,y,z);m.rotation.y=ry;group.add(m);return m};
  sign('LUMEN WORKS',6,1.5,0,5.6,FAR+0.02,0);
  sign('SHIPPING',2.2,0.55,EXIT.x,2.95,FAR+0.03,0,{bg:'#1f3326',fg:'#7fe08a'});
  sign('NIGHT SHIFT',2.4,0.6,2.6,1.9,BACK-0.03,Math.PI,{bg:'#33302b',fg:'#e8e2d0',font:'bold 120px "Arial Black", Impact, sans-serif'});
  // doors: the way back in the break room, and the shipping door in the far corner
  const frameMat=mats.metal({color:0x2a2e2c,roughness:0.5});
  const door=(x,z,face,color)=>{
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=face;group.add(g);
    for(const s of [-1,1]){const j=new THREE.Mesh(new THREE.BoxGeometry(0.16,2.4,0.2),frameMat);j.position.set(s*0.6,1.2,0.08);g.add(j)}
    const top=new THREE.Mesh(new THREE.BoxGeometry(1.36,0.16,0.2),frameMat);top.position.set(0,2.48,0.08);g.add(top);
    const hinge=new THREE.Group();hinge.position.set(-0.52,0,0.04);g.add(hinge);
    const leaf=new THREE.Mesh(new THREE.BoxGeometry(1.04,2.32,0.06),mats.metal({color,roughness:0.5}));leaf.position.set(0.52,1.16,0);hinge.add(leaf);
    const bar=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.06,0.06),mats.metal({color:0xb8bcb8,roughness:0.3}));bar.position.set(0.52,1.05,0.06);hinge.add(bar);
    return hinge;
  };
  const entryHinge=door(ENTRY.x,BACK-0.02,Math.PI,0x52605c),exitHinge=door(EXIT.x,FAR+0.02,0,0x355a3e);

  // ---- light: weak sodium lamps high up, a work light in the break room, green over the exit ----
  group.add(new THREE.HemisphereLight(0x39404a,0x141210,0.55));
  for(let z=-4;z>FAR;z-=7)for(const x of [-5,5]){
    const l=new THREE.PointLight(0xff9a40,3.2,11,1.8);l.position.set(x,H-1.2,z);group.add(l);
    const b=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,6),mats.glow({color:0xffb060}));b.position.copy(l.position);group.add(b);
  }
  const breakLight=new THREE.PointLight(0xe8f0ff,5,9,1.6);breakLight.position.set(0,2.8,1.8);group.add(breakLight);
  const exitLight=new THREE.PointLight(0x6cff88,4,6,2);exitLight.position.set(EXIT.x,2.7,FAR+1.2);group.add(exitLight);

  // ---- the Floodwarden ----
  const W=ASSETS.floodwarden.build();group.add(W);
  const aim=W.userData.aim;
  const spot=new THREE.SpotLight(0xffc070,160,RANGE+4,CONE*1.15,0.45,1.4);aim.add(spot);spot.position.set(0,0,0.4);
  const spotTarget=new THREE.Object3D();spotTarget.position.set(0,0,10);aim.add(spotTarget);spot.target=spotTarget;
  const beamGeo=new THREE.ConeGeometry(Math.tan(CONE)*1,1,28,1,true);beamGeo.translate(0,-0.5,0);beamGeo.rotateX(-Math.PI/2);   // apex at the lens, opening along +z, length 1
  const beamMat=mats.glow({color:0xffc070,transparent:true,opacity:0.085,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false,unique:true});
  const beam=new THREE.Mesh(beamGeo,beamMat);aim.add(beam);beam.position.z=0.32;
  const L={z:ROUTE[0],stop:0,wait:PAUSE,heading:Math.PI,yaw:0,pitch:PITCH,glare:0,speed:0,locked:0,heard:0,hx:0,hz:0,stepD:0,sweepT:rng()*6};
  const lensPos=new THREE.Vector3(),lensDir=new THREE.Vector3(),head=new THREE.Vector3(),tmpQ=new THREE.Vector3();

  // ---- the walker ----
  const S={yaw:0,pitch:-0.05,t:0,in:0,fade:0,seed,bloom:0.4,wasPress:false,seen:0,noted:false,ending:null,endT:0,warmT:0,burn:0};
  const walker=createRoomWalker({o,eye:EYE,x:SPAWN.x,z:SPAWN.z,collide:b=>{
    b.x=clamp(b.x,-HX+0.3,HX-0.3);b.z=clamp(b.z,FAR+0.35,BACK-0.35);
    for(const q of boxes){
      const px=Math.min(b.x-(q.x0-0.3),(q.x1+0.3)-b.x),pz=Math.min(b.z-(q.z0-0.3),(q.z1+0.3)-b.z);
      if(px>0&&pz>0){if(px<pz)b.x+=(b.x<(q.x0+q.x1)/2?-1:1)*px;else b.z+=(b.z<(q.z0+q.z1)/2?-1:1)*pz}
    }
    // the Floodwarden's legs: a solid ring around its body
    const dx=b.x-0,dz=b.z-L.z,d=Math.hypot(dx,dz);if(d<1.9&&d>1e-4){b.x=dx*1.9/d;b.z=L.z+dz*1.9/d}
  }});
  S.walker=walker;
  const end=res=>{if(S.ending)return;S.ending=res;S.endT=S.t};

  // the patrol, the sweep and what the lens can see; runs on the visitor's machine only (a watcher gets it from snapshots)
  function patrol(dt,b,crouched,sprinting){
    L.sweepT+=dt;
    if(L.locked){
      // locked on: the head snaps to the player and the lens burns
      const want=Math.atan2(b.x,b.z-L.z);L.yaw+=angDiff(L.yaw,clamp(angDiff(L.heading,want),-1.6,1.6))*Math.min(1,dt*10);
      L.pitch+=(clamp(Math.atan2(3.9-(EYE+b.y),Math.hypot(b.x,b.z-L.z)),0.05,0.9)-L.pitch)*Math.min(1,dt*8);
      L.speed=0;return;
    }
    const target=ROUTE[L.stop],dz=target-L.z;
    if(L.wait>0){L.wait-=dt;L.speed=0;if(L.wait<=0)L.stop=(L.stop+1)%ROUTE.length}
    else{
      const want=dz<0?Math.PI:0,turn=angDiff(L.heading,want);
      if(Math.abs(turn)>0.05){L.heading+=Math.sign(turn)*Math.min(Math.abs(turn),dt*1.4);L.speed=0}
      else{L.heading=want;const step=Math.min(Math.abs(dz),SPEED*dt);L.z+=Math.sign(dz)*step;L.speed=SPEED;if(Math.abs(target-L.z)<0.01){L.z=target;L.wait=PAUSE}}
    }
    // heard: running nearby turns the head toward the noise for a while
    const dist=Math.hypot(b.x,b.z-L.z);
    if(sprinting&&dist<HEAR&&b.z<-0.8){L.heard=2.6;L.hx=b.x;L.hz=b.z}
    let wantYaw;
    if(L.heard>0){L.heard-=dt;wantYaw=angDiff(L.heading,Math.atan2(L.hx,L.hz-L.z))}
    else wantYaw=(L.wait>0?1.25:0.7)*Math.sin(L.sweepT*0.75)+(L.wait>0?0.25*Math.sin(L.sweepT*1.9):0);
    wantYaw=clamp(wantYaw,-1.6,1.6);
    L.yaw+=clamp(wantYaw-L.yaw,-dt*1.3,dt*1.3);
  }
  function lookFor(dt,b,crouched){
    W.updateMatrixWorld(true);
    W.userData.lens.getWorldPosition(lensPos);aim.getWorldDirection(lensDir);
    head.set(b.x,EYE+b.y-crouchOffset(b,EYE)-0.08,b.z);
    tmpQ.subVectors(head,lensPos);const d=tmpQ.length();
    let lit=false;
    if(d<RANGE&&tmpQ.dot(lensDir)/d>Math.cos(CONE)){lit=!boxes.some(q=>hitsBox(lensPos,head,q))}
    if(lit&&b.z<-0.6){const rate=FILL*(crouched?0.55:1)*(1+clamp((10-d)/10,0,1)*1.6);S.seen=Math.min(1,S.seen+rate*dt)}
    else S.seen=Math.max(0,S.seen-DECAY*dt);
    return lit;
  }
  function beamLength(){
    // the drawn beam stops at the first thing it meets along its center line: a cover box or the floor
    const far=lensPos.y/Math.max(0.05,-lensDir.y);let len=Math.min(RANGE,far);
    const p=lensPos,q=tmpQ.copy(lensDir).multiplyScalar(len).add(lensPos);
    for(const bx of boxes)if(hitsBox(p,q,bx)){
      // walk in to find roughly where it enters
      for(let k=1;k<=20;k++){const r=k/20,pt=new THREE.Vector3().lerpVectors(p,q,r);if(pt.x>bx.x0&&pt.x<bx.x1&&pt.y>bx.y0&&pt.y<bx.y1&&pt.z>bx.z0&&pt.z<bx.z1){len=Math.min(len,len*r);break}}
    }
    return len;
  }

  S.update=(dt,input)=>{
    S.t+=dt;
    const b=walker.b;
    for(const f of animated)f(S.t);
    if(!A.watching){
      const press=!!input.press&&!S.wasPress;S.wasPress=!!input.press;
      lookStep(S,dt,input.lx||0,input.ly||0,MOVE.roomPitch);
      const free=!S.ending&&!L.locked;
      const ev=walker.step(dt,free?input:{mx:0,my:0},S.yaw);
      const crouched=!!b.crouched,sprinting=!!ev?.sprint&&!!ev?.moving;
      patrol(dt,b,crouched,sprinting);
      L.glare=S.seen;
      if(!L.locked){
        lookFor(dt,b,crouched);
        if(S.seen>=1){L.locked=S.t;o.snd('lampLock');o.rumble(300,0.7,0.6)}
      }
      if(S.seen>0.05&&!L.locked&&S.t-S.warmT>0.16){S.warmT=S.t;o.snd('lampWarm',{k:S.seen})}
      if(L.locked&&!S.burn&&S.t-L.locked>LOCK){S.burn=S.t;o.snd('lampBurn');o.hurtFx?.();o.rumble(800,1,1)}
      if(S.burn&&!S.ending)end({k:'dead',why:'lampWorks'});
      // heavy steps, louder the closer it walks
      if(L.speed>0){L.stepD+=L.speed*dt;if(L.stepD>0.95){L.stepD=0;const d=Math.hypot(b.x,b.z-L.z);o.snd('lampStep',{v:clamp(1-d/24,0.1,1)})}}
      // Mob Archive: once, when the player first sets eyes on it on a live visit
      if(!S.noted){W.userData.lens.getWorldPosition(lensPos);
        if(spotted([b.x,EYE+b.y,b.z],[Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch)],[0,2.8,L.z],20)&&b.z<-0.6){S.noted=true;o.mob?.('floodwarden',seed)}}
      if(press&&!S.ending&&!L.locked){
        if(Math.hypot(b.x-EXIT.x,b.z-EXIT.z)<1.5){o.sfx?.('door');end({k:'win',why:'lampWorks'})}
        else if(Math.hypot(b.x-ENTRY.x,b.z-ENTRY.z)<1.5){o.sfx?.('door');end({k:'leave',why:'lampWorks'})}
      }
      if(S.ending){
        if(S.ending.k!=='dead'){const k=clamp((S.t-S.endT)/0.6,0,1);(S.ending.k==='win'?exitHinge:entryHinge).rotation.y=-k*1.3;S.fade=clamp((S.t-S.endT-0.25)/0.45,0,1)}
        if(S.t-S.endT>(S.ending.k==='dead'?0.45:0.75)){const r=S.ending;S.ending={k:'done'};finish(r);return}
      }
    }
    // draw the Floodwarden from its state (a watcher's state comes from apply)
    W.position.set(0,0,L.z);W.rotation.y=L.heading;
    W.userData.pose(S.t,{speed:L.speed,yaw:L.yaw,pitch:L.pitch,glare:L.locked?1:L.glare});
    W.updateMatrixWorld(true);W.userData.lens.getWorldPosition(lensPos);aim.getWorldDirection(lensDir);
    const hot=L.locked?1:L.glare;
    beamMat.color.setRGB(1,lerp(0.75,0.25,hot),lerp(0.44,0.15,hot));beamMat.opacity=0.08+0.08*hot+(S.burn?0.4:0);
    spot.color.copy(beamMat.color);spot.intensity=160+260*hot+(S.burn?2000:0);
    const len=beamLength();beam.scale.set(len,len,len);
    S.bloom=0.4+0.5*hot+(S.burn?2.5:0);
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');   // no hints
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
  };
  // spectating: the visitor's spot and the Floodwarden's state
  const r3=v=>Math.round(v*1000)/1000;
  S.snap=()=>({x:r3(walker.b.x),z:r3(walker.b.z),y:r3(walker.b.y),yw:r3(S.yaw),sd:seed,lz:r3(L.z),lh:r3(L.heading),ly:r3(L.yaw),lg:r3(L.glare),lk:L.locked?1:0,ls:r3(L.speed)});
  S.apply=q=>{
    if(!q||typeof q!=='object')return;
    const f=(v,a,b2)=>Number.isFinite(v)?clamp(v,a,b2):null;
    if(f(q.lz,FAR,BACK)!==null)L.z=q.lz;if(f(q.lh,-10,10)!==null)L.heading=q.lh;if(f(q.ly,-2,2)!==null)L.yaw=q.ly;
    if(f(q.lg,0,1)!==null)L.glare=q.lg;if(f(q.ls,0,3)!==null)L.speed=q.ls;L.locked=q.lk?(L.locked||S.t):0;
    if(Number.isFinite(q.yw))S.yaw=q.yw;
    if(Number.isFinite(q.x)&&Number.isFinite(q.z))walker.watch(0.1,q.x,q.z,clamp(Number.isFinite(q.y)?q.y:0,0,3));
  };
  S.update(0,{mx:0,my:0,lx:0,ly:0,press:0});
  return S;
}
