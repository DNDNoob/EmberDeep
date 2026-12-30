#!/usr/bin/env node
// The Battle of Vreh's Valley as numbers (src/aritor/arena/vreh.js): it goes the way it is told for any seed, nobody leaves the sand, a crawler can
// do their part in it, and a copy fed with packed moments says the same. Usage: node tools/aritor_vreh_test.mjs
import assert from 'node:assert';
import {createVreh,TALE,TOTAL,LOST,FRAYA,KALON,TEGA,FILE_IN,CEREMONY,roadAt} from '../src/aritor/arena/vreh.js';
import {SAND,TOWER_R,HILLS} from '../src/aritor/arena/shape.js';

const DT=1/20,name=K=>TALE[K.tale];
function check(K){for(const f of K.F){assert(Number.isFinite(f.x+f.z+f.a),'a place for '+f.i);const r=Math.hypot(f.x,f.z);if(K.up(f)&&f.state!=='file'&&f.state!=='wait')assert(r<SAND&&r>TOWER_R,'on the sand: '+f.i+' '+r.toFixed(1)+' '+name(K))}for(const b of K.B)if(b.st!=='under')assert(Math.hypot(b.x,b.z)<SAND&&Math.hypot(b.x,b.z)>TOWER_R-0.5,'beast '+b.i+' '+b.st)}
// the herd's road keeps off the hills and the wall, for every lane of it
for(let s=0;s<230;s+=1)for(const l of [-2.8,2.8]){const q=roadAt(s,l),r=Math.hypot(q.x,q.z);assert(r<SAND-1&&r>TOWER_R+1,'the road at '+s+': '+r.toFixed(1));for(const h of HILLS)assert(Math.hypot(q.x-h.x,q.z-h.z)>h.top+0.3,'the road at '+s+' meets a hill')}

// left to themselves, the same tale each time
for(const seed of [1,2,5,18]){
  const K=createVreh({seed}),seen=[],said=new Set();assert.equal(K.F.length,TOTAL);let n=0;
  while((K.over===null||K.t<K.over+12)&&n++<9000){K.step(DT);if(n%5===0)check(K);if(seen.at(-1)!==name(K))seen.push(name(K));for(const e of K.ev)if(e[0]==='say')said.add(e[2]);K.ev.length=0;if(K.t<0)assert.equal(K.standing,TOTAL)}
  assert.deepEqual(seen,TALE,'seed '+seed+': every part of it, in order');assert(K.over>110&&K.over<190,'as long as it should be: '+K.over);
  assert(K.lost[FRAYA]>=LOST&&K.lost[TEGA]<LOST-4&&K.lost[KALON]<LOST-2,'Fraya lose it: '+K.lost);assert.equal(K.standing,TOTAL-K.lost.reduce((a,b)=>a+b));
  for(const w of ['ezonai','barna','teg','vandian','sangi','chosk'])assert(K.up(K.who(w)),w+' lives');
  for(const k of ['surprise','how','rotate','pact','forbidden','prove','sangi','thing','majan','plan','holdline','chosk','punch','look','knife','hope','hold','sick'])assert(said.has(k),'somebody says '+k);
  assert.equal(K.who('ezonai').state,'sick');assert.equal(K.B.at(-1).st,'dead');assert.equal(K.B[0].st,'dead');
}
// a crawler who does all of it: keeps the line, sees the trick, goes along, fights the panther, rides
{
  const K=createVreh({seed:7,crawlers:['me']}),me={x:0,z:0,a:0},f=K.hero('me');K.sheet('me',{hp:150});let warned=false,rode=false,struck=0,bit=0,n=0,shot=0;
  const go=(x,z,v)=>{const d=Math.hypot(x-me.x,z-me.z);if(d<0.1)return;const q=Math.min(1,v*DT/d);me.x+=(x-me.x)*q;me.z+=(z-me.z)*q;me.a=Math.atan2(z-me.z,x-me.x)};
  while(K.over===null&&n++<9000){
    const E=K.who('ezonai'),cat=K.B.at(-1);
    if(f.state!=='ride'){
      if(K.t<-20){me.x=E.x;me.z=E.z}else if(['panther'].includes(name(K))&&Math.hypot(E.x-cat.x,E.z-cat.z)<12){const d=Math.hypot(cat.x-me.x,cat.z-me.z);if(d>2.6)go(cat.x,cat.z,6);me.a=Math.atan2(cat.z-me.z,cat.x-me.x)}
      else if(name(K)==='call'&&K.c1){const b=K.B.filter(b=>b.k==='skizat'&&b.slot>1&&b.st==='come').sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];go(b.x,b.z,6);if(K.mount('me'))rode=true}
      else{const c=Math.cos(E.a),s=Math.sin(E.a);go(E.x+s*0.95,E.z-c*0.95,6.5);me.a=E.a}
      K.place('me',{...me,guard:n%40<20,soak:0.85})}
    else{me.x=f.x;me.z=f.z;K.steer('me',Math.sin(K.t)*2)}
    if(name(K)==='pact'&&!warned)warned=K.warn('me');
    if(n%18===0&&K.t>0){const r=K.strike('me',{reach:3.2,dmg:30,wide:1});if(r)struck++;if(name(K)==='panther'&&r)bit++}
    K.step(DT);if(n%5===0)check(K);for(const e of K.ev)if(e[0]==='shoot')shot++;K.ev.length=0;assert(f.state!=='down','he is still there at '+name(K));
  }
  assert(warned&&rode&&bit>0&&struck>6&&shot>40,JSON.stringify({warned,rode,bit,struck,shot}));assert(K.points.me>=8,'points '+K.points.me);assert.equal(f.state,'ride');
  console.log('a crawler:',{warned,rode,bit,struck,shot,points:K.points.me,over:K.over.toFixed(0),lost:K.lost.join('/')});
}
// the same, seen by somebody else: packed and unpacked it stands where it stood
{
  const A=createVreh({seed:3,crawlers:['a','b']}),B=createVreh({seed:3,crawlers:['a','b']});let n=0,big=0;
  while(A.over===null&&n++<9000){A.step(DT);A.ev.length=0;if(n%60===0){const q=JSON.parse(JSON.stringify(A.pack()));big=Math.max(big,JSON.stringify(q).length);assert(B.unpack(q));assert.equal(B.standing,A.standing);assert.equal(B.tale,A.tale);
    for(const [i,f] of A.F.entries()){const g=B.F[i];assert(Math.hypot(f.x-g.x,f.z-g.z)<0.01);assert.equal(g.state,f.state);assert.equal(!!g.mv,!!f.mv);if(f.mv)assert.equal(g.mv,f.mv);B.pose(g);A.pose(f)}
    for(const [i,b] of A.B.entries()){assert.equal(B.B[i].st,b.st);assert(Math.hypot(b.x-B.B[i].x,b.z-B.B[i].z)<0.01)}}}
  assert(big<2600,'small enough: '+big);assert.equal(B.unpack({h:[1],b:'x'}),false);assert.equal(B.unpack({}),false);
  // one who walks off, and one who falls
  const C=createVreh({seed:9,crawlers:['a','b']});while(C.t<16)C.step(DT);C.absent('a');assert.equal(C.up(C.hero('a')),false);const b=C.hero('b');C.sheet('b',{hp:4});let k=0;while(C.up(b)&&k++<3000){const t=C.F.find(f=>f.school===KALON&&C.up(f)&&f.n<20);C.place('b',{x:t.x+Math.cos(t.a)*2,z:t.z+Math.sin(t.a)*2,a:t.a+Math.PI});C.step(DT)}assert.equal(b.state,'down','whoever stands before them unarmored goes down');
}
console.log("Vreh's Valley tests passed ("+FILE_IN+'+'+CEREMONY+' s before the horn)');
