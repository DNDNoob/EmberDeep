// The floor plan of the lobby's west side, in lobby meters: the hallway that opens in the west wall, the rooms along it, and the alcove
// in the northwest corner where the orrery stands. Pure (no Three.js): src/lobby-wing.js draws it, src/menu-room.js walks it, and
// src/mp/hub.js uses it to accept where friends stand. The hall itself runs x -20.65..20.65, z -7..15; north (the lift) is -z.
import {clampMM as clamp} from './lib/math.js';

export const WEST_WALL=-20.65;
// interior faces of each space; doors are gaps in the wall between a room and the hallway
export const HALLWAY={x0:-41.6,x1:WEST_WALL,z0:-1.2,z1:2.2,h:3.1};
export const ALCOVE={x0:-23.55,x1:WEST_WALL,z0:-6.875,z1:-1.55,h:3.55};
export const ROOMS={
  workshop:{name:'WORKSHOP',x0:-35.225,x1:-23.9,z0:-10,z1:-1.55,h:3.7,door:{x0:-27.45,x1:-24.95}},
  spare:{name:'SPARE ROOM',x0:-41.6,x1:-35.575,z0:-10,z1:-1.55,h:3.7,door:{x0:-39.7,x1:-37.5}},
  trophies:{name:'TROPHIES',x0:-27.35,x1:-21.35,z0:2.55,z1:5.4,h:3.1,door:{x0:-26.2,x1:-22.5}},
  pen:{name:'CREATURE PEN',x0:-37.6,x1:-27.7,z0:2.55,z1:12.2,h:3.7,door:{x0:-34.25,x1:-31.05}}
};
export const DOOR_HEIGHT=2.55;

// where the stations stand (the Fabricator's place is in src/fabrication-protocol.js, the pen's in src/mob-pen.js)
export const ORRERY_AT={x:-20.95,z:-4.25};                 // the corner by the Door Archive, clear of its entrance (x -17.65 and east)
export const TROPHY={x:-24.35,z:5.02};                     // against the bunk room's side wall, facing the hallway
export const ROOM_DOOR_AT={x:-25.95,z:-9.9};               // on the workshop's far wall, opposite its entrance
export const MAP_BOARD={x:-20.05,y:1.62,z:4.1,w:1.8,h:2.16};   // between the hallway's mouth and the bunk room, facing the hall
export const SYSTEM_AI_AT={x:-19.6,z:12.2};                // its screen: on the west wall south of the bunk room, facing the hall
export const inWorkshop=({x,z})=>x<ROOMS.workshop.x1+0.2&&x>ROOMS.workshop.x0-0.2&&z<ROOMS.workshop.z1&&z>ROOMS.workshop.z0-0.4;

// ---- walking: where the middle of a body may be. Overlapping rectangles, so doorways join the rooms to the hallway.
const EDGE=-20.1,GAP=0.38;                                 // the hall's own west limit, and how close a body comes to a wall
const inner=(r,x1=r.x1-GAP)=>({x0:r.x0+GAP,x1,z0:r.z0+GAP,z1:r.z1-GAP});
const doorway=(r,north)=>({x0:r.door.x0+GAP,x1:r.door.x1-GAP,z0:north?r.z1-GAP-0.1:HALLWAY.z1-GAP-0.1,z1:north?HALLWAY.z0+GAP+0.1:r.z0+GAP+0.1});
const FREE=[inner(HALLWAY,EDGE),inner(ALCOVE,EDGE),
  ...Object.values(ROOMS).flatMap(r=>[inner(r),doorway(r,r.z1<0)])];
const holds=(r,p)=>p.x>=r.x0-0.01&&p.x<=r.x1+0.01&&p.z>=r.z0-0.01&&p.z<=r.z1+0.01;
const NEXT=FREE.map(a=>FREE.filter(b=>a.x0<=b.x1&&b.x0<=a.x1&&a.z0<=b.z1&&b.z0<=a.z1));
// from: where the body stood before this step. It may only go on into a space that one opens onto, so a long step on a slow computer
// never comes out on the other side of a wall. A body that was put somewhere else goes to the closest space.
// true: the body is in the hallway, a room or the alcove (and now stands clear of the walls). false: it belongs to the main hall.
export function collideWing(b,from=null){
  const hall=b.x>=EDGE,walked=from&&Math.hypot(b.x-from.x,b.z-from.z)<3,left=walked&&from.x>=EDGE;
  if(hall&&(!walked||left))return false;
  const at=walked&&!left?FREE.flatMap((r,i)=>holds(r,from)?[i]:[]):[],shut=at.length>0&&!at.some(i=>i<2);   // shut: in a space with no way straight to the hall
  if(hall&&!shut)return false;
  const open=left?FREE.slice(0,2):at.length?new Set(at.flatMap(i=>NEXT[i])):FREE;
  let best=null,near=shut?Infinity:(b.x-EDGE)**2,x=0,z=0;
  for(const r of open){
    const px=clamp(b.x,r.x0,r.x1),pz=clamp(b.z,r.z0,r.z1),d=(px-b.x)**2+(pz-b.z)**2;
    if(d<near){near=d;best=r;x=px;z=pz}
  }
  if(!best)return false;
  b.x=x;b.z=z;return true;
}
// where a friend's body may be reported (a little slack around the rooms)
export const isWingPosition=(x,z)=>x<WEST_WALL+0.6&&x>HALLWAY.x0-0.2&&z>ROOMS.workshop.z0-0.2&&z<ROOMS.pen.z1+0.2;
