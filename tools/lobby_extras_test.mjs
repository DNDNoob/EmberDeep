// Checks the Bug Blog's note and report handling (src/bug-blog.js) and the lobby's Creature Pen (src/mob-pen.js) without a browser.
// node tools/lobby_extras_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';

// worldSign draws on a canvas: a do-nothing 2D context is enough here
const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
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

  // the rail blocks, the gate (west) lets you in
  const rail={x:PEN.x+PEN.r+0.05,z:PEN.z};
  pen.collide(rail);
  assert.ok(Math.hypot(rail.x-PEN.x,rail.z-PEN.z)>=PEN.r+0.27,'pushed back outside the east rail');
  const gate={x:PEN.x-PEN.r,z:PEN.z};
  pen.collide(gate);
  assert.equal(gate.x,PEN.x-PEN.r,'the gate is open');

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
  pen.animate(1/30,{x:-40,z:0},false);
  assert.equal(poses,before,'no redraws when nobody is near');
}
console.log('lobby_extras_test ok');
