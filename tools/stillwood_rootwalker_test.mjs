import assert from 'node:assert/strict';
import {applyRootwalkerPose,createRootwalker,rootwalkerPose,stepRootwalker,validRootwalkerPose,ROOT_WAKE} from '../src/stillwood-rootwalker.js';

const hollow={x:44,z:-57},player={id:'local',x:44,z:-53,y:0,yaw:0};
const context={players:[player],hollows:[hollow],ground:()=>0,
  open:(x,z)=>Math.hypot(x-hollow.x,z-hollow.z)>=2.05};
const tick=s=>stepRootwalker(s,1/60,context);
const until=(s,mode,seconds)=>{
  for(let i=0;i<seconds*60&&s.mode!==mode;i++)tick(s);
  assert.equal(s.mode,mode);
};

const root=createRootwalker(7);
context.hollows=[];
for(let i=0;i<900;i++)tick(root);
assert.equal(root.mode,'dormant','the forest stays quiet far from a hollow');
context.hollows=[hollow];
until(root,'tree',2);
assert.ok(Math.hypot(root.x-player.x,root.z-player.z)>=15);
const planted={x:root.x,z:root.z,yaw:root.yaw},sameTrunk=()=>{
  assert.equal(root.x,planted.x);assert.equal(root.z,planted.z);assert.equal(root.speed,0);
};
for(let i=0;i<120;i++){tick(root);sameTrunk();assert.equal(root.yaw,planted.yaw)}

Object.assign(player,{x:root.x,z:root.z+4,shelter:hollow});
for(let i=0;i<120;i++)tick(root);
assert.equal(root.mode,'tree','a sheltered player cannot wake the tree');
player.shelter=undefined;
const clear=context.open;
context.open=()=>false;
for(let i=0;i<30;i++)tick(root);
assert.equal(root.mode,'tree','terrain can hide a player from the tree');
context.open=clear;
until(root,'wake',0.25);
for(let i=0;i<Math.floor((ROOT_WAKE-0.08)*60);i++){
  tick(root);sameTrunk();assert.equal(root.mode,'wake');
}
const wakingCopy=createRootwalker(7);
applyRootwalkerPose(wakingCopy,rootwalkerPose(root));
assert.equal(wakingCopy.mode,'wake');
assert.ok(Math.abs(wakingCopy.age-root.age)<0.001);
until(root,'chase',0.25);
tick(root);
assert.equal(root.speed,7.9);

Object.assign(player,{x:hollow.x,z:hollow.z,shelter:hollow});
until(root,'circle',0.2);
for(let i=0;i<240;i++){
  tick(root);
  assert.notEqual(root.mode,'strike');
  assert.ok(context.open(root.x,root.z),'never enters the hollow');
}
until(root,'retreat',5);
until(root,'settle',10);
until(root,'tree',3);
assert.equal(root.speed,0);
Object.assign(player,{x:root.x,z:root.z+4,shelter:undefined});
for(let i=0;i<240;i++)tick(root);
assert.equal(root.mode,'tree','after a retreat the tree has a cooldown');

const hunter=createRootwalker(7);
Object.assign(player,{x:44,z:-47,shelter:undefined});
Object.assign(hunter,{x:44,z:-48,yaw:0,age:1,mode:'roam',home:hollow});
until(hunter,'notice',0.2);
until(hunter,'strike',1.8);
const packet=rootwalkerPose(hunter),copy=createRootwalker(7);
assert.ok(validRootwalkerPose(packet));
applyRootwalkerPose(copy,packet);
assert.deepEqual(rootwalkerPose(copy),packet);
assert.ok(validRootwalkerPose([5,44,-48,0,0]),'old Mob Archive sightings still load');
assert.equal(validRootwalkerPose([8,44,-48,0,0,-1]),false);
assert.equal(validRootwalkerPose([99,0,0,0,0]),false);
assert.equal(validRootwalkerPose([1,0,0,0,18]),false);
console.log('Still Wood Rootwalker disguise, wake-up, pursuit, shelter, strike, and pose sync ok');
