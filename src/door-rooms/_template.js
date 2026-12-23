// STARTER TEMPLATE for a strange-door room. Not registered: copy it to src/door-rooms/<id>.js, rename, then
// import it in src/door-rooms/index.js and APPEND it to the END of ROOM_DEFS (order is part of seeded door rotation).
// Then: add a DOOR_LOOKS entry in src/game.js for `look` (or reuse one), award the achievement from roomEnd with achieveRoom(id),
// run `node tools/room_check.mjs`, and add an Update Log post to src/news.js (spoiler-free; see AGENTS.md).
// Read docs/strange-doors.md first. Door rooms give NO hints by default: no HUD lines, no spoken tips.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {spotted} from '../room-mobs.js';
import {mulberry32} from '../lib/rng.js';
import * as mats from '../lib/materials.js';   // shared factories: stone, wood, metal, cloth, painted, lamp, glow, glass
// Models come from the asset catalog (src/assets/index.js, ASSETS). Every new model, even one only this room uses, goes in
// src/assets/ (creatures.js or props.js) with an ASSETS entry and the standard pose(t,{...}) adapter; this file keeps placement and behavior. A creature also needs a glass-case model in src/room-mob-exhibits.js (see the creature steps below).
import {ASSETS} from '../assets/index.js';

const EYE=1.6,HALF=3;   // eye height and half the room width in meters

// ctx is built by createRooms: {group,scene,cam,renderer,o,A,finish,onClear,rand,seed}
//   group   everything you add goes here; the room manager removes it for you
//   o       game hooks: o.tone/o.noise (sound), o.hud, o.mob?.(id,seed), o.sta/o.speedMul (shared stamina), o.passTurn ...
//   A       the room manager: A.playing(), A.watching (a spectator drives the scene from snapshots), A.label
//   finish  end the visit: finish({k:'leave'|'win'|'dead',why:'<id>'})
//   onClear register cleanup for anything you changed outside `group` (scene.background, cam.fov, pointer state ...)
function buildTemplateRoom({group,scene,cam,o,A,finish,onClear,rand,seed}){
  const rng=rand||mulberry32(seed>>>0||1);
  cam.fov=72;cam.near=0.05;cam.far=40;
  const prevBg=scene.background;scene.background=new THREE.Color(0x101014);
  // shell: use the shared, cached materials (pass {unique:true} for any material you will mutate)
  const wall=mats.stone({color:0x6d6a64,roughness:0.95});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,HALF*2),mats.wood({color:0x4a3524}));
  floor.rotation.x=-Math.PI/2;group.add(floor);
  for(const [w,x,z,ry] of [[HALF*2,0,-HALF,0],[HALF*2,0,HALF,Math.PI],[HALF*2,-HALF,0,Math.PI/2],[HALF*2,HALF,0,-Math.PI/2]]){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,2.6),wall);m.position.set(x,1.3,z);m.rotation.y=ry;group.add(m);
  }
  const lamp=new THREE.PointLight(0xffd9a0,6,12,2);lamp.position.set(0,2.3,0);group.add(lamp);
  // entrance behind the player and an exit you can identify from inside: walk up to it and press Use
  const exit=new THREE.Mesh(new THREE.BoxGeometry(0.9,2,0.06),mats.wood({color:0x2b1c12}));exit.position.set(0,1,-HALF+0.04);group.add(exit);
  const exitSpot={x:0,z:-HALF+0.8};

  // a creature from the catalog (feet near y=0). Declare it in the descriptor's `mobs`, ROOM_MOBS and room-mob-exhibits.js.
  const creature=ASSETS.goose.build();creature.position.set(1.5,0,-1.5);group.add(creature);
  let noted=false;

  // the shared walker: stamina, boots, sounds and collision come from the game. Keep the player's camera and movement.
  const S={yaw:0,pitch:0,t:0,in:0,fade:0,seed,wasPress:false};
  const walker=createRoomWalker({o,eye:EYE,x:0,z:HALF-1,collide:b=>{
    b.x=Math.max(-HALF+0.4,Math.min(HALF-0.4,b.x));b.z=Math.max(-HALF+0.4,Math.min(HALF-0.4,b.z));
  }});
  S.walker=walker;

  S.update=(dt,input)=>{
    S.t+=dt;
    const b=walker.b;
    if(!A.watching){
      const press=!!input.press&&!S.wasPress;S.wasPress=!!input.press;
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      walker.step(dt,input,S.yaw);
      // the exit
      if(press&&Math.hypot(b.x-exitSpot.x,b.z-exitSpot.z)<1.2)finish({k:'leave',why:'template'});
      // Mob Archive: once, on a live visit, when the player looks at the creature
      if(!noted&&spotted([b.x,EYE+b.y,b.z],[Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch)],[creature.position.x,1,creature.position.z],12)){
        noted=true;o.mob?.('template-creature',S.seed);
      }
    }
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');   // no hints: only a spectator's name label
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    creature.userData.pose?.(S.t,0,0);
  };
  // spectating (optional): snap() returns what a watcher needs, apply(q) drives their copy of the scene
  S.snap=()=>({x:walker.b.x,z:walker.b.z,y:walker.b.y,sd:S.seed});
  S.apply=q=>walker.watch(0.1,q.x,q.z,Math.max(0,Math.min(3,q.y||0)));
  onClear(()=>{scene.background=prevBg});
  return S;
}

// The descriptor: everything the rest of the game knows about this room. Only `id`, `name`, `achievements` and a builder are required.
export default {
  id:'template',                     // camelCase, stable forever (saved in archives and used in seeded rotation)
  name:'a door that is only a template',   // fragment shown after "Watching ... ·" and in the Door Archive
  look:'wood',                       // a DOOR_LOOKS key in src/game.js
  // action:'USE',                   // label of the touch action button (default 'USE')
  // mode:'look',                    // 'walk' (default), 'look' (camera only) or 'none' (cinematic)
  // fadeIn:0.7,                     // seconds to fade in from black
  // touchUse:false,                 // hide the touch Use button
  // css:'templateroom',             // body class while inside
  // disguise:true,                  // a trap door that passes as every other look
  // infinite:true,                  // counts toward the "infinite room" achievement
  // party:'turn'|'once'|'train',    // shared-door rules; omit for a plain shared visit
  // lockedExit:true, shareFrames:true, reportFrame:true, ownLeave:true, boardState:true, ...  (see KNOWN in tools/room_check.mjs)
  // warm:seed=>Promise,             // bake heavy scenery while the door sits on the floor
  // preload:false,                  // opt out of being built ahead (only if build() touches the page, the mic or state outside its scene)
  // loads:true,                      // show the loading screen until the room's `ready` promise resolves (the island)
  // music:'trackKey',               // a MUSIC_TRACKS key; rooms are silent by default
  // hostEvent:(m,id,room,io)=>{},   // validate and relay room events in a shared visit
  // hint:({device,control,press})=>'',   // only if the room is otherwise unsolvable, and keep it cryptic
  mobs:[],                           // ids of Mob Archive creatures that live only here (also in ROOM_MOBS, with a glass-case model)
  achievements:[                     // [] states that the room has none; award with achieveRoom(id) from roomEnd in game.js
    {id:'template',title:'Template achievement',desc:'Walked out of the template room'}],
  build:ctx=>buildTemplateRoom({...ctx,rand:ctx.rand()}),
};
