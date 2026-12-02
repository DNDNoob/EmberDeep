import assert from 'node:assert/strict';
import {applyRootwalkerPose,createRootwalker,rootwalkerPose,stepRootwalker,validRootwalkerPose} from '../src/stillwood-rootwalker.js';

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
until(root,'roam',2);
assert.ok(Math.hypot(root.x-player.x,root.z-player.z)>=11);

Object.assign(root,{x:44,z:-49,yaw:Math.PI,age:1,scan:0});
tick(root);
assert.equal(root.mode,'notice');
assert.equal(root.speed,0,'the dragging stops before the chase');
until(root,'chase',1);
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
until(root,'dormant',10);

const hunter=createRootwalker(7);
Object.assign(player,{x:44,z:-47,shelter:undefined});
Object.assign(hunter,{x:44,z:-48,yaw:0,age:1,mode:'roam',home:hollow});
until(hunter,'notice',0.2);
until(hunter,'strike',1.8);
const packet=rootwalkerPose(hunter),copy=createRootwalker(7);
assert.ok(validRootwalkerPose(packet));
applyRootwalkerPose(copy,packet);
assert.deepEqual(rootwalkerPose(copy),packet);
assert.equal(validRootwalkerPose([99,0,0,0,0]),false);
assert.equal(validRootwalkerPose([1,0,0,0,18]),false);
console.log('Still Wood Rootwalker pursuit, shelter, strike, and pose sync ok');
