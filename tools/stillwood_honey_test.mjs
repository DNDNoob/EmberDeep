import assert from 'node:assert/strict';
import {Group} from 'three';
import {beeSenseTarget,createHoneyEncounter,honeyApiary} from '../src/stillwood-honey.js';
import {queenBeeModel} from '../src/assets/creatures.js';

const seed=4,dt=1/60;
const hives=[{key:'entrance',x:18,z:0}];
assert.equal(honeyApiary(seed,'entrance'),true);
const rolls=Array.from({length:200},(_,i)=>honeyApiary(i, 'entrance')).filter(Boolean).length;
assert.ok(rolls>=38&&rolls<=76,'only a minority of sites/room seeds roll an encounter');
assert.equal(queenBeeModel().scale.x,4*1.35);

function encounter(savedFriend='',hiveSites=hives){
  const b={x:0,y:0,z:0,vx:0,vy:0,vz:0},rewards=[],sightings=[];
  let hits=0;
  const c=createHoneyEncounter(new Group(),{seed,ground:()=>0,open:()=>true,
    o:{tone(){},noise(){},snd(){},damage(){hits++;return false},honeyFriend:()=>savedFriend,honeyReward:k=>rewards.push(k)},
    report:id=>sightings.push(id),onDeath:()=>assert.fail('unexpected player death')});
  const s=c.state;
  const frame=(target={x:b.x,y:b.y+1.5,z:b.z+1},press=false,landed=0,shelter=false)=>c.step(dt,{
    body:b,eye:[b.x,b.y+1.5,b.z],dir:[target.x-b.x,target.y-b.y-1.5,target.z-b.z],input:{press},
    hives:hiveSites,shelter,landed,live:true,watching:false,survey:false,
  });
  const near=(p,d)=>{b.x=p.x+d;b.z=p.z;b.y=0};
  const until=(check,max,step=()=>frame())=>{
    for(let i=0;i<max&&!check();i++)step();
    assert.ok(check(),JSON.stringify({mode:s.mode,bear:s.bear,queen:s.queen,body:b}));
  };
  frame();
  assert.equal(s.mode,savedFriend==='friend'?'companion':savedFriend==='glasses-pending'?'queen-loot':'chase');
  return {c,s,b,frame,near,until,rewards,sightings,hits:()=>hits};
}

{
  const {c,s,b,frame,near,until,rewards,sightings,hits}=encounter();
  const bear=()=>({...s.bear,y:s.bear.y+1.37});
  near(s.bear,2.35);frame(bear(),true);
  assert.equal(s.mode,'bear');
  assert.equal(s.bear.hp,5);
  assert.ok(s.shock>1);
  near(s.bear,6);
  until(()=>s.rooted>0,240,()=>frame(bear()));
  assert.ok(c.locked(),'a honey glob roots a player who does not dodge');
  near(s.bear,1.15);
  until(()=>hits()>0,360,()=>frame(bear()));
  assert.ok(sightings.includes('honey-bear'));
  until(()=>s.mode==='bear-loot',220,()=>{
    near(s.bear,1.85);frame(bear(),true);
  });
  near(s.bear,0.85);
  until(()=>s.mode==='done',50,()=>frame({x:s.bear.x,y:0.58,z:s.bear.z},true));
  for(let i=0;i<90;i++)frame({x:s.bear.x,y:0.58,z:s.bear.z},true);
  assert.deepEqual(rewards,['bear']);
  c.dispose();
}

{
  const {c,s,b,frame,near,until,rewards,sightings,hits}=encounter();
  const worker=s.workers.reduce((a,p)=>Math.hypot(p.x-s.bear.x,p.z-s.bear.z)>Math.hypot(a.x-s.bear.x,a.z-s.bear.z)?p:a);
  const d=Math.hypot(worker.x-s.bear.x,worker.z-s.bear.z);
  b.x=worker.x+(worker.x-s.bear.x)*1.65/d;b.z=worker.z+(worker.z-s.bear.z)*1.65/d;
  frame(worker,true);
  assert.equal(s.mode,'swarm');
  until(()=>s.mode==='queen',120);
  assert.equal(hits(),1,'the worker swarm deals one sting hit');
  until(()=>s.grab,360,()=>frame(s.queen));
  const startY=b.y;
  until(()=>s.fall,120,()=>frame(s.queen));
  assert.ok(b.y-startY>=6&&b.vy<0,'the queen lifts and throws the player');
  b.y=0;frame(s.queen,false,8);
  assert.equal(hits(),2,'the second hit lands only when the thrown player hits the ground');
  assert.ok(sightings.includes('stillwood-queen'));
  until(()=>s.mode==='queen-loot',240,()=>{near(s.queen,1.8);frame(s.queen,true)});
  assert.deepEqual(rewards,['gift'],'the queen victory awards honey before the player claims the glasses');
  const p=c.snap();
  b.x=p[9]+0.9;b.z=p[10];b.y=0;
  until(()=>s.mode==='companion',60,()=>frame({x:p[9],y:0.58,z:p[10]},true));
  assert.deepEqual(rewards,['gift','queen']);
  until(()=>c.dialogue().startsWith('Thank you'),360);
  assert.match(c.dialogue(),/a jar of honey/);
  const previous={...s.bear};
  b.x+=14;b.vx=6;
  until(()=>Math.hypot(s.bear.x-b.x,s.bear.z-b.z)<4,360);
  assert.ok(Math.hypot(s.bear.x-previous.x,s.bear.z-previous.z)>7,'the bear follows after the glasses are picked up');
  b.vx=0;b.x+=8;
  const outside={...s.bear};
  for(let i=0;i<120;i++)frame(undefined,false,0,true);
  assert.equal(s.bear.x,outside.x);assert.equal(s.bear.z,outside.z);
  until(()=>c.dialogue()==="I'm so lucky to have a friend like you.",1800);
  until(()=>c.dialogue()&&c.dialogue()!=="I'm so lucky to have a friend like you.",1800);
  assert.deepEqual(rewards,['gift','queen'],'the companion cannot repeat either reward');
  assert.equal(hits(),2,'the companion does not harm the player');
  c.dispose();
}

for(const saved of ['friend','glasses-pending']){
  const {c,s,b,frame,until,rewards,hits}=encounter(saved,[]);
  until(()=>c.dialogue().includes('I remember what you did for me'),180);
  assert.equal(s.queen.hp,5,'the reunion does not restart the fight');
  assert.deepEqual(rewards,[],'returning does not duplicate the honey gift');
  if(saved==='glasses-pending'){
    const recovery=c.snap();
    b.x=recovery[9]+0.85;b.z=recovery[10];
    until(()=>s.mode==='companion',60,()=>frame({x:recovery[9],y:0.58,z:recovery[10]},true));
  }
  const previous=s.bear.x;
  b.x+=12;
  until(()=>Math.hypot(s.bear.x-b.x,s.bear.z-b.z)<4,300);
  assert.ok(s.bear.x-previous>5,'the reunited bear follows the player again');
  assert.deepEqual(rewards,saved==='glasses-pending'?['queen']:[]);
  assert.equal(hits(),0);
  c.dispose();
}

const floor={exit:{x:2,z:1},safe:{x:8,z:8},items:[{type:'shard',x:5,z:6},{type:'shard',x:7,z:2}]};
const kinds=new Set();
for(let depth=1;depth<=30;depth++){
  const target=beeSenseTarget(floor,'GOLD',depth);
  assert.deepEqual(beeSenseTarget(floor,'GOLD',depth),target);
  kinds.add(target.kind);
}
assert.deepEqual(kinds,new Set(['exit','shard','sanctuary']));
floor.items.forEach(it=>it.got=true);
for(let depth=1;depth<=10;depth++)assert.notEqual(beeSenseTarget(floor,'GOLD',depth).kind,'shard');
console.log('Still Wood rare spawn, combat, reward branches, bear companion, and floor targets ok');
