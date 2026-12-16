// The room the lobby's Room Builder door makes (src/room-builder/): a room described in words, planned (plan.js), built in phases while the
// player waited in the lobby (build.js), and walked into from the lobby door. lobbyOnly: it never rotates onto a maze floor or into the Door Archive.
// The visit passes the prepared build in ctx.prepared ({spec,build}); the exit is the door behind the spawn, and walking out returns to the lobby.
// No hints: no HUD text, no spoken tips.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {planRoom} from '../room-builder/plan.js';
import {createRoomBuild} from '../room-builder/build.js';

const EYE=1.6;

function buildBuiltRoom({group,scene,cam,o,A,finish,onClear,seed,prepared}){
  // a visit without a prepared room (a preview from the console, say) gets a plain one built on the spot
  let owned=false,B=prepared?.build;
  if(!B){
    B=createRoomBuild(planRoom('a plain stone room',{seed}));owned=true;
    (async()=>{for(const p of B.phases)await p.run()})();
  }
  const {info,spec}=B,L=spec.light;
  cam.fov=72;cam.near=0.05;cam.far=Math.max(60,info.w+info.d);
  const prevBg=scene.background;scene.background=new THREE.Color(info.background);
  scene.fog=info.fog?new THREE.FogExp2(info.fog.color,info.fog.density):null;
  group.add(B.group);
  onClear(()=>{B.group.removeFromParent();if(owned)B.dispose();scene.background=prevBg});   // a prepared build stays with the door; the room only borrows it

  const S={yaw:info.spawn.yaw,pitch:0,t:0,in:0,fade:0,seed,wasPress:false,bloom:L.bloom??0.3};
  const R=info.shape==='round'?info.w/2:0;
  const walker=createRoomWalker({o,eye:EYE,x:info.spawn.x,z:info.spawn.z,collide:b=>{
    const m=0.4;
    if(R){const d=Math.hypot(b.x,b.z),lim=R-m;if(d>lim){b.x*=lim/d;b.z*=lim/d}}
    else{b.x=Math.max(-info.w/2+m,Math.min(info.w/2-m,b.x));b.z=Math.max(-info.d/2+m,Math.min(info.d/2-m,b.z))}
    for(const c of info.colliders){
      if(c.r!==undefined){
        const dx=b.x-c.x,dz=b.z-c.z,d=Math.hypot(dx,dz),lim=c.r+0.3;
        if(d<lim){const k=d>1e-4?lim/d:0;if(k){b.x=c.x+dx*k;b.z=c.z+dz*k}else b.x=c.x+lim}
      }else{
        const dx=b.x-c.x,dz=b.z-c.z,px=c.hw+0.3-Math.abs(dx),pz=c.hd+0.3-Math.abs(dz);
        if(px>0&&pz>0){if(px<pz)b.x+=Math.sign(dx||1)*px;else b.z+=Math.sign(dz||1)*pz}
      }
    }
  }});
  S.walker=walker;

  S.update=(dt,input)=>{
    S.t+=dt;
    const b=walker.b;
    B.update(S.t);
    if(!A.watching){
      const press=!!input.press&&!S.wasPress;S.wasPress=!!input.press;
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      walker.step(dt,input,S.yaw);
      if(press&&Math.hypot(b.x-info.exit.x,b.z-info.exit.z)<1.5)finish({k:'leave',why:'built'});
    }
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
  };
  return S;
}

export default {
  id:'built',
  name:'a room someone asked a door to build',
  lobbyOnly:true,
  fadeIn:0.6,
  mobs:[],
  achievements:[{id:'builtRoom',title:'Interior Designer',desc:'Walked into a room you asked the lobby door to build'}],
  ended:(res,ctx)=>{if(res.k==='leave'&&!ctx.archiving())ctx.achieve('builtRoom')},
  build:ctx=>buildBuiltRoom(ctx),
};
