// Checks the lobby's west hall without a browser: every room can be walked to, no wall can be walked through, the Door Archive's entrance stays clear of
// the orrery, friends in the rooms are accepted, and props saved in the Fabricator's older bays move to today's. node tools/lobby_wing_test.mjs
import assert from 'node:assert/strict';
import {ALCOVE,HALLWAY,MAP_BOARD,ORRERY_AT,ROOMS,ROOM_DOOR_AT,SYSTEM_AI_AT,TROPHY,WEST_WALL,collideWing,inWorkshop,isWingPosition} from '../src/lobby-plan.js';
import {FABRICATION_BAY,FABRICATION_DESK,fabricationDeskReach,fabricationSpotFree,readFabricationPlacement} from '../src/fabrication-protocol.js';

// ---- walking: spread out from the hall in 10 cm steps, the way a body moves
const STEP=0.1,key=(x,z)=>Math.round(x/STEP)+','+Math.round(z/STEP),seen=new Set(),queue=[[-19.9,0.5]];
while(queue.length){
  const [x,z]=queue.pop();
  for(const [dx,dz] of [[STEP,0],[-STEP,0],[0,STEP],[0,-STEP]]){
    const b={x:x+dx,z:z+dz};   // each step knows where it started, as in the lobby
    if(b.x>-19||b.z<-7||b.z>14.5)continue;
    if(!collideWing(b,{x,z}))b.x=Math.max(b.x,-20.1);
    const k=key(b.x,b.z);
    if(!seen.has(k)){seen.add(k);queue.push([b.x,b.z])}
  }
}
const reached=(x,z)=>[...seen].some(k=>{const [a,b]=k.split(',').map(Number);return Math.hypot(a*STEP-x,b*STEP-z)<0.2});
for(const [id,r] of Object.entries(ROOMS))assert.ok(reached((r.x0+r.x1)/2,(r.z0+r.z1)/2-(id==='trophies'?0.4:0)),'you can walk to the '+id);
assert.ok(reached(HALLWAY.x0+0.6,0.5)&&reached(ALCOVE.x0+0.6,-4),'the hallway and the alcove are open');
const spaces=[HALLWAY,ALCOVE,...Object.values(ROOMS)],inside=(x,z)=>spaces.some(r=>x>r.x0+0.3&&x<(r.x1===WEST_WALL?-20:r.x1-0.3)&&z>r.z0+0.3&&z<r.z1-0.3)||
  Object.values(ROOMS).some(r=>x>r.door.x0+0.3&&x<r.door.x1-0.3&&z>Math.min(r.z1,HALLWAY.z1)-0.5&&z<Math.max(r.z0,HALLWAY.z0)+0.5);
for(const k of seen){const [x,z]=k.split(',').map(n=>n*STEP);assert.ok(x>=-20.2||inside(x,z),`nobody stands in a wall (${x}, ${z})`);
  if(x<WEST_WALL)assert.ok(isWingPosition(x,z),'friends can see you there')}
assert.ok(!isWingPosition(-60,0)&&!isWingPosition(-30,30));
// a long step into a wall never comes out in the next room
for(const [x,z,dx,dz,why] of [[-30,-0.8,0,-1.4,'hallway to workshop'],[-23.1,-3,-1.6,0,'alcove to workshop'],[-29,1.8,0,1.5,'hallway to pen'],[-28.1,4,1.6,0,'pen to trophies'],
  [-21.8,4,1.9,0,'trophies to hall'],[-24.3,-5,2.2,0,'workshop to alcove']]){
  const b={x:x+dx,z:z+dz};
  assert.ok(collideWing(b,{x,z})&&Math.hypot(b.x-x,b.z-z)<0.1,'a wall holds: '+why);
}
{const b={x:-19.6,z:5};b.x-=1.5;assert.equal(collideWing(b,{x:-19.6,z:5}),false,'the hall\'s own wall still stops you beside the bunk room')}
{const b={x:-30,z:-5};assert.ok(collideWing(b,{x:0,z:0})&&b.x===-30&&b.z===-5,'a body put into a room stays there')}

// ---- the orrery leaves the Door Archive's entrance (its west post is at x -17.65) and a path in front of it free
assert.ok(ORRERY_AT.x+1.58<-17.65-1.2,'a person passes between the orrery and the entrance');
assert.ok(ORRERY_AT.x-1.58>ALCOVE.x0+0.38&&ORRERY_AT.z-1.58>ALCOVE.z0+0.38&&ORRERY_AT.z+1.58<ALCOVE.z1-0.38,'and all the way around it');

// ---- the map board and the System AI hang on the hall's west wall, clear of the hallway, the bunk room's door (z 7.7 to 9.6) and each other
assert.ok(MAP_BOARD.x>WEST_WALL&&MAP_BOARD.z-MAP_BOARD.w/2-0.1>HALLWAY.z1+0.3&&MAP_BOARD.z+MAP_BOARD.w/2+0.1<5.85,'the map fits between the hallway and the bunk room');
assert.ok(SYSTEM_AI_AT.z-2.53>9.6&&SYSTEM_AI_AT.z+2.53<15,'the System AI leaves the bunk room\'s door free');

// ---- the stations stand inside their rooms and answer only there
assert.ok(inWorkshop(FABRICATION_DESK)&&inWorkshop(ROOM_DOOR_AT)&&inWorkshop(FABRICATION_BAY));
assert.ok(TROPHY.x>ROOMS.trophies.x0+2.2&&TROPHY.x<ROOMS.trophies.x1-2.2);
for(let x=HALLWAY.x0;x<WEST_WALL;x+=0.25)assert.ok(!fabricationDeskReach({x,y:0,z:-0.82}),'the Fabricator is not used from the hallway');

// ---- props from the older bays keep their places next to each other, and none are lost
const asset='a'.repeat(64),old=[{asset,x:-14.5,z:.1,yaw:0,scale:1},{asset,x:-12.6,z:1.4,yaw:1,scale:1},{asset,x:-15.35,z:8.2,yaw:0,scale:1},{asset,x:-16.4,z:8.9,yaw:2,scale:1.2}],moved=[];
for(const value of old){
  assert.equal(readFabricationPlacement(value),null,'a new prop cannot be put there');
  const place=readFabricationPlacement(value,{allowPreviousBay:true,others:moved});
  assert.ok(place&&fabricationSpotFree(place,moved)&&readFabricationPlacement(place),'it stands in today\'s bay');
  moved.push(place);
}
assert.ok(Math.abs((moved[1].x-moved[0].x)-(old[1].x-old[0].x))<1e-9&&Math.abs((moved[1].z-moved[0].z)-(old[1].z-old[0].z))<1e-9);
assert.deepEqual(readFabricationPlacement(moved[0],{allowPreviousBay:true}),moved[0],'moving happens once');

console.log('lobby_wing_test ok');
