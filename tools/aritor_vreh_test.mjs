#!/usr/bin/env node
// The Battle of Vreh's Valley as numbers (src/aritor/arena/vreh.js): it goes the way it is told for any seed, nobody leaves the sand, a crawler can
// do their part in it, and a copy fed with packed moments says the same, and two crawlers can do it together. Usage: node tools/aritor_vreh_test.mjs
import assert from 'node:assert';
import {createVreh,TALE,TOTAL,LOST,FRAYA,KALON,TEGA,FILE_IN,CEREMONY,roadAt} from '../src/aritor/arena/vreh.js';
import {POINTS} from '../src/aritor/arena/vreh.js';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {createGames} from '../src/aritor/arena/games.js';
import {FIRST_DAY} from '../src/aritor/arena/script.js';
import {skyAtTime} from '../src/aritor/hours.js';
import aritor from '../src/door-rooms/aritor.js';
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
/* ---- two of them on the sand: the leader's battle, a friend who warns, climbs up and rides ---- */
{
  const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);const A=P.arena,H=P.civic.find(b=>b.id==='arenacells'),day=FIRST_DAY+2,all={};
  const room={shared:{step:0},members:new Map([['a',1],['b',1]])},io={leader:()=>'a',publish:(op,m,to)=>all[to]?.G.recv(JSON.parse(JSON.stringify(m.data)),m.id)};let big=0;
  const send=(id,data)=>{big=Math.max(big,JSON.stringify(data).length);aritor.hostEvent({kind:'games',data:JSON.parse(JSON.stringify(data)),i:1},id,room,io)};
  for(const id of ['a','b']){const o=all[id]={id,said:[],won:[],store:{},t:day+0.466,me:{x:0,y:A.y+0.08,z:0,yaw:0,fx:0,fz:-1,press:false,guard:false},body:{x:0,y:0,z:0},life:{guests:new Set(),fauna:{guests:new Set(),ask(){}}}};
    o.G=createGames({P,life:o.life,say:t=>o.said.push(t),send:m=>send(id,m),load:()=>({v:1,fights:0,stood:0,best:0,debt:0,seen:FIRST_DAY}),save:(k,v)=>o.store[k]=JSON.parse(JSON.stringify(v)),letter:()=>FIRST_DAY+1,id:()=>id,lead:()=>id==='a',achieve:a=>o.won.push(a),
      peers:()=>Object.values(all).filter(q=>q!==o).map(q=>({id:q.id,x:q.me.x,y:q.me.y,z:q.me.z,yaw:q.me.yaw})),put:(x,z,yaw,y)=>Object.assign(o.me,{x,z,y})});
    o.tick=(dt=1/20)=>{o.t+=dt/1800;o.G.update(dt,o.me,skyAtTime(o.t));o.me.press=false;if(o.G.riding){const S={yaw:o.me.yaw};o.G.carry(dt,o.body,S,{mx:Math.sin(o.t*3000)});Object.assign(o.me,{x:o.body.x,y:o.body.y,z:o.body.z,yaw:S.yaw})}}}
  const {a,b}=all,both=()=>{a.tick();b.tick()};both();for(const o of [a,b]){const [x,z]=H.world(0,2);Object.assign(o.me,{x,z,y:H.F});o.G.test.sign()}both();a.t=b.t=day+0.4679;for(let i=0;i<80&&!b.G.state;i++)both();assert(a.G.state&&b.G.state,'both hear the horn');assert.equal(b.G.test.run.kind,'vreh');
  const to=(o,x,z,v)=>{const [X,Z]=A.at(x,z),d=Math.hypot(X-o.me.x,Z-o.me.z);o.me.y=A.y+0.1;if(d>1e-3){const q=Math.min(1,v/20/d);o.me.x+=(X-o.me.x)*q;o.me.z+=(Z-o.me.z)*q}},face=(o,x,z)=>{const [X,Z]=A.at(x,z);o.me.yaw=Math.atan2(X-o.me.x,-(Z-o.me.z));o.me.fx=Math.sin(o.me.yaw);o.me.fz=-Math.cos(o.me.yaw)};
  const said=new Set(),rode={};
  for(let i=0;i<20*230&&b.G.state?.over===null;i++){
    for(const o of [a,b]){const K=o.G.test.K,h=K.hero(o.id);if(!h||!K.up(h)||o.G.riding)continue;const E=K.who('ezonai'),s=K.spot(o.id);
      if(K.t<-3)Object.assign(o.me,(([x,z])=>({x,z,y:A.y+0.1}))(A.at(E.x,E.z+(o===a?0.8:-0.8))));
      else if(TALE[K.tale]==='call'&&K.c1!==undefined){const q=K.B.filter(q=>q.k==='skizat'&&q.slot>1&&q.st==='come'&&q.by<0).sort((u,v)=>Math.hypot(u.x-h.x,u.z-h.z)-Math.hypot(v.x-h.x,v.z-h.z))[o===a?0:1];if(q)to(o,q.x,q.z,6)}
      else if(s){to(o,s[0],s[1],6);face(o,s[0]+Math.cos(E.a),s[1]+Math.sin(E.a))}else to(o,E.x-Math.cos(E.a)*3.2,E.z-Math.sin(E.a)*3.2+(o===a?1:-1),6.2);
      o.me.guard=true;if(/coming round|climb on/.test(o.G.label)&&(o===b||!/coming/.test(o.G.label))){said.add(o.id+(/climb/.test(o.G.label)?'ride':'warn'));o.me.press=true}}
    both();for(const o of [a,b])if(o.G.riding)rode[o.id]=1}
  const Ka=a.G.test.K,Kb=b.G.test.K;assert(Ka.warned==='b','the friend called it out');assert(rode.b,'and rode: '+[...said]);assert(Math.abs(Ka.standing-Kb.standing)<=3);assert((Ka.points.b||0)>=POINTS.warn+POINTS.ride,'points '+Ka.points.b);
  for(let i=0;i<40;i++)both();assert(b.won.includes('aritorVreh')&&b.won.includes('aritorStampede'),b.won.join());assert.equal(b.store.ariKirodon.vreh,day);assert.equal(b.store.ariKirodon.rode,day);assert(big<4000,'small enough to send: '+big);
  for(const o of [a,b]){o.G.dispose();assert.equal(o.life.guests.size,0);assert.equal(o.life.fauna.guests.size,0)}
  console.log('a party of two:',{warned:Ka.warned,rode:Object.keys(rode).join(),points:JSON.stringify(Ka.points),big});
}
console.log("Vreh's Valley tests passed ("+FILE_IN+'+'+CEREMONY+' s before the horn)');
