import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ROOM_MOBS,spotted} from '../src/room-mobs.js';
import {DOOR_KINDS} from '../src/rooms.js';
import {roomMobExhibit} from '../src/room-mob-exhibits.js';
import {ROOM_RESEARCH,creditResearch,newResearchArchive,readResearchArchive,researchPercent,RIDDLER_TYPE} from '../src/mob-research.js';

const eye=[0,1.6,0],forward=[0,0,-1];
assert.equal(spotted(eye,forward,[0,1.6,-4]),true);
assert.equal(spotted(eye,forward,[0.5,1.7,-3]),true);
assert.equal(spotted(eye,forward,[0,1.6,3]),false);
assert.equal(spotted(eye,forward,[4,1.6,-1]),false);
assert.equal(spotted(eye,forward,[0,1.6,-13]),false);
assert.equal(spotted(eye,forward,[0,1.6,-4],3),false);
assert.equal(spotted(eye,[0,0,-2],[0,1.6,-2]),true);

assert.deepEqual(Object.keys(ROOM_MOBS),['guest','teens','moose','goose','mother','nightthing','ranger','red-squirrel','honeybee','red-fox','woodland-rabbit','pond-frog','pond-fish','rootwalker','honey-bear','stillwood-queen','floodwarden','islander','island-tern','island-turtle','island-fish','island-butterfly','island-whale','island-dolphin','island-ray','island-macaw','island-crab','island-fowl','island-bat','siegeGrunt','siegeRunner','siegeBrute','siegeGuard','siegeShield','siegeShaman','siegeSapper','siegeBat','siegeMagma','siegeWarlord','siegeArcher','siegeChampion','carnival-clown','racing-pig','lab-robot','follower','aritor-tidewalker','aritor-padayipm','aritor-basodor','aritor-bruskav','aritor-jecooth','aritor-horse','aritor-skotter','aritor-goat','aritor-dog','aritor-cat','aritor-pig','aritor-donkey','aritor-deer','aritor-rabbit','aritor-dragon','aritor-flomgogem','aritor-treeosk','aritor-vinebug','aritor-skizat','aritor-panther']);
for(const [id,mob] of Object.entries(ROOM_MOBS)){
  assert.equal(typeof mob.name,'string');
  assert.ok(mob.name.length>1,id);
  assert.ok(Object.hasOwn(DOOR_KINDS,mob.room),id+' room');
}

const current=newResearchArchive('room-test');
const savedHallArchive=current.slice(0,ROOM_RESEARCH[0].type);
savedHallArchive[0].counts[0]=1;
const restored=readResearchArchive(savedHallArchive);
assert.equal(restored[0].counts[0],1);
assert.deepEqual(ROOM_RESEARCH.map(mob=>mob.id),Object.keys(ROOM_MOBS));
for(const mob of ROOM_RESEARCH){
  const entry=restored[mob.type];
  assert.equal(researchPercent(entry,mob),0);
  assert.equal(creditResearch(mob,entry,'kill'),false);
  assert.equal(creditResearch(mob,entry,'discover'),true);
  assert.equal(creditResearch(mob,entry,'discover'),false);
  assert.equal(researchPercent(entry,mob),100);
}
assert.deepEqual(readResearchArchive(structuredClone(restored)),restored);
const earlier=readResearchArchive(restored.slice(0,-2));
assert.deepEqual(earlier.slice(0,-2),restored.slice(0,-2));
assert.deepEqual(earlier.slice(-2),current.slice(-2));
// a save made before the siege creatures existed still loads, Riddler and Floodwarden research and all
const floodSlot=ROOM_RESEARCH.find(mob=>mob.id==='floodwarden').type;
const beforeSiege=newResearchArchive('old-save').slice(0,floodSlot+1);
beforeSiege[RIDDLER_TYPE].counts[0]=1;
beforeSiege[floodSlot].counts[0]=1;
const reread=readResearchArchive(beforeSiege);
assert.ok(reread,'older save with Riddler research loads');
assert.equal(reread[RIDDLER_TYPE].counts[0],1);
assert.equal(reread[floodSlot].counts[0],1);
restored[ROOM_RESEARCH[0].type].trial={origin:1,won:false};
assert.equal(readResearchArchive(restored),null);

const box=new THREE.Box3(),size=new THREE.Vector3(),spot=new THREE.Vector3();
for(const id of Object.keys(ROOM_MOBS)){
  const model=roomMobExhibit(id);
  assert.equal(typeof model.userData.pose,'function',id);
  model.userData.pose(1.7);
  model.updateMatrixWorld(true);
  let meshes=0;
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    meshes++;
    assert.ok(obj.geometry.getAttribute('position').count>0,id);
    obj.getWorldPosition(spot);
    assert.ok(Number.isFinite(spot.x+spot.y+spot.z),id+' finite');
  });
  assert.ok(meshes>3,id);
  box.setFromObject(model,['red-squirrel','red-fox','woodland-rabbit','pond-frog','pond-fish'].includes(id));box.getSize(size);
  const hovering=id==='honeybee'||id==='pond-fish'||id==='stillwood-queen'||id==='siegeBat';
  assert.ok(size.y>(hovering?0.25:0.7)&&size.y<1.42,id+' height '+size.y.toFixed(2));
  if(hovering)assert.ok(box.max.y<1.42,id+' display height');
  assert.ok(size.x<1.42&&size.z<1.55,id+' footprint '+size.x.toFixed(2)+'x'+size.z.toFixed(2));
  assert.ok(box.min.y>=-0.02,id+' base '+box.min.y.toFixed(2));
}
console.log('room mob archive ok');
