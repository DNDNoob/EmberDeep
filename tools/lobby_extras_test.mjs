// Checks the Bug Blog's note and report handling (src/bug-blog.js) and the lobby's Creature Pen (src/mob-pen.js) without a browser.
// node tools/lobby_extras_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';

// worldSign draws on a canvas: a do-nothing 2D context is enough here
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h})},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};

const {readBugNotes,bugReport,BUG_LIMITS}=await import('../src/bug-blog.js');
const {createMobPen,PEN}=await import('../src/mob-pen.js');

// ---- Bug Blog notes: junk is dropped, long text is cut, an interrupted send waits as queued
{
  const notes=readBugNotes({notes:[null,{title:'',text:''},{id:'a',title:'x'.repeat(200),text:'Wall\u0007 flickers',at:5,state:'sending'},
    {id:'b',title:'Door',state:'bogus'},{id:'c',title:'Sent one',state:'sent',sentAt:9}]});
  assert.equal(notes.length,3);
  assert.equal(notes[0].title.length,BUG_LIMITS.title);
  assert.equal(notes[0].text,'Wall flickers');
  assert.equal(notes[0].state,'draft');
  assert.equal(notes[1].state,'draft');
  assert.equal(notes[2].state,'sent');
  assert.deepEqual(readBugNotes(null),[]);
  assert.equal(readBugNotes({notes:Array.from({length:99},(_,i)=>({title:'n'+i}))}).length,BUG_LIMITS.notes);
}
// ---- a report has exactly the fields the Firestore rules allow, with the types they check
{
  const r=bugReport({title:'',text:'t',where:'Lobby'},{uid:'u1',name:'A very long player name',build:'2026-12-22',device:'keyboard',depth:12.7},1700000000000);
  const rules=readFileSync(new URL('../firebase/firestore.rules',import.meta.url),'utf8');
  const allowed=rules.match(/bugReports[\s\S]*?hasOnly\(\[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map(s=>s.slice(1,-1));
  assert.deepEqual(Object.keys(r).sort(),allowed.sort());
  assert.equal(r.title,'(no title)');
  assert.equal(r.name.length,16);
  assert.ok(Number.isInteger(r.depth)&&Number.isInteger(r.at));
}
// ---- Creature Pen
{
  const lobby=new THREE.Group();
  let poses=0,growls=0,seed=1;
  const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const mobLife=()=>{const group=new THREE.Group();group.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()));return {group,pose:()=>{poses++}}};
  const pen=createMobPen(lobby,{mobLife,scale:1.8,sfx:n=>{if(n==='growl')growls++},random});
  const entry=id=>({kind:'mobs',id,name:'Mob '+id,data:{seed:1},discovered:true});
  pen.sync([entry('0'),entry('1'),{kind:'mobs',id:'2',name:'Unknown'}]);
  assert.equal(pen.count,2,'only creatures with archive data roam');
  assert.ok(pen.targets.every(t=>t.userData.entry.pen&&t.userData.entry.kind==='mobs'));
  pen.sync(Array.from({length:12},(_,i)=>entry('m'+i)));
  assert.equal(pen.count,PEN.max);

  // the rail blocks, the gate (north, toward the hallway) lets you in
  const rail={x:PEN.x+PEN.r+0.05,z:PEN.z};
  pen.collide(rail);
  assert.ok(Math.hypot(rail.x-PEN.x,rail.z-PEN.z)>=PEN.r+0.27,'pushed back outside the east rail');
  const gate={x:PEN.x,z:PEN.z-PEN.r};
  pen.collide(gate);
  assert.equal(gate.z,PEN.z-PEN.r,'the gate is open');

  // a visitor in the middle draws them over and gets lunged at, and nobody leaves the pen
  const visitor={x:PEN.x,z:PEN.z};
  for(let i=0;i<20*30;i++)pen.animate(1/30,visitor,true);
  const actors=lobby.getObjectByName('Creature Pen').children.filter(c=>c.children.some(m=>m.userData.entry));
  for(const a of actors)assert.ok(Math.hypot(a.position.x,a.position.z)<=PEN.r-0.5,'stays inside the rail');
  const near=actors.filter(a=>Math.hypot(a.position.x,a.position.z)<2).length;
  assert.ok(near>=4,'most come over to the visitor ('+near+')');
  assert.ok(growls>0,'they lunge and growl');
  assert.ok(poses>0);
  const before=poses;
  pen.animate(1/30,{x:10,z:0},false);
  assert.equal(poses,before,'no redraws when nobody is near');
}
// ---- the orrery: its first button swaps Kepler-47 for the Agravosk system, and the window outside keeps showing Kepler-47
{
  const {createKeplerOrrery}=await import('../src/kepler-orrery.js');
  const {dayNumber}=await import('../src/aritor/agravosk-system.js');
  const {ASSETS}=await import('../src/assets/index.js');
  const orrery=createKeplerOrrery(),glass=()=>{const v=()=>new THREE.Vector4(),c=()=>new THREE.Vector3(),u={uMag:{},uRoll:{},uTime:{},uStation:{value:c()},uForward:{value:c()},uRight:{value:c()},uUp:{value:c()},
    uBody:{value:Array.from({length:8},v)},uTint:{value:Array.from({length:8},c)}};orrery.fillWindow(u);return u};
  orrery.animate(1);
  assert.equal(orrery.system,'kepler');assert.equal(orrery.name('c'),'Obera');
  const before=glass().uBody.value.map(b=>b.toArray());
  assert.ok(orrery.press('system'));
  assert.equal(orrery.system,'agravosk');assert.equal(orrery.name('kalon'),'Kalon');
  assert.match(orrery.controlLabel('system'),/Kepler-47/);
  assert.deepEqual(glass().uBody.value.map(b=>b.toArray()),before,'the window does not change with the table');
  orrery.press('pause');orrery.animate(5);
  const still=orrery.focus('ari').clone();orrery.animate(5);
  assert.ok(still.equals(orrery.focus('ari')),'pause holds the system on the table');
  assert.notDeepEqual(glass().uBody.value.map(b=>b.toArray()),before,'and leaves the window running');
  orrery.press('system');assert.equal(orrery.system,'kepler');
  // the date panel follows each system's own clock: it moves on with the planets, and holds, speeds up and starts over with the buttons
  const panel=()=>orrery.group.getObjectByName('Orrery date panel').userData.lines;
  orrery.press('reset');orrery.animate(0);
  assert.deepEqual(panel(),['3 MARCH 2356','THE KEPLER-47 SYSTEM','EARTH CALENDAR  ·  00:00','0 DAYS SINCE THE START  ·  RUNNING AT 1×']);
  orrery.animate(1.5/(1.15*0.5/24));
  assert.deepEqual(panel(),['4 MARCH 2356','THE KEPLER-47 SYSTEM','EARTH CALENDAR  ·  12:00','1 DAY SINCE THE START  ·  RUNNING AT 1×']);
  orrery.press('system');orrery.animate(0);assert.match(panel()[3],/PAUSED/);
  orrery.press('reset');orrery.press('pause');orrery.animate(0);
  assert.deepEqual(panel().slice(0,3),['THE 18TH OF SUFIN FRAYAN','THE AGRAVOSK SYSTEM','3853 I.T.  ·  DOWAN']);
  orrery.press('speed');orrery.animate(2.5/0.12/4);
  assert.equal(panel()[0],'THE 20TH OF SUFIN FRAYAN');assert.equal(panel()[3],'2 DAYS SINCE THE START  ·  RUNNING AT 4×');
  orrery.press('system');

  const model=ASSETS['agravosk-orrery'].build(),{foci}=model.userData.parts,p=id=>foci[id].position;
  for(let t=0;t<263;t+=3.7){
    model.userData.pose(t);
    const middle=p('ari').clone().add(p('kalon')).multiplyScalar(0.5);
    assert.ok(Math.abs(Math.hypot(middle.x,middle.z)-0.5)<1e-6,'the twins ride their shared orbit');
    assert.ok(p('tomah').distanceTo(p('ari'))>0.09&&p('tomah').distanceTo(p('kalon'))>0.09,'Tomah never touches them');
    for(const b of Object.values(foci))assert.ok(Math.hypot(b.position.x,b.position.z)<1.15,'everything stays over the table');
  }
  // the middle of a winter month: Kalon stands between Ari and Gado, as in Aritor's sky
  model.userData.pose(dayNumber({year:3853,month:1,day:16}));
  assert.ok(p('kalon').length()<p('ari').length());
  assert.ok(Math.abs(Math.atan2(p('kalon').z,p('kalon').x)-Math.atan2(p('ari').z,p('ari').x))<0.03);
}
console.log('lobby_extras_test ok');
