#!/usr/bin/env node
// The two later games as numbers: the one without a name (src/aritor/arena/suffer.js) and the Fourth Battle on the day of the eclipse (eclipse.js).
// Both go the way they are told for any seed, a crawler can do their part, a copy fed with packed moments says the same, and two crawlers can
// go through either day together. Usage: node tools/aritor_later_test.mjs [suffer|eclipse|party]      (all three with no word)
import assert from 'node:assert';
import {createSuffer,TALE,PEOPLE_,SOLDIERS} from '../src/aritor/arena/suffer.js';
import {createEclipse,PART,FEWEST} from '../src/aritor/arena/eclipse.js';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {createGames} from '../src/aritor/arena/games.js';
import {eclipseOn,skyAtTime} from '../src/aritor/hours.js';
import {SAND} from '../src/aritor/arena/shape.js';
import {SUFFER} from '../src/aritor/arena/later-lines.js';
import aritor from '../src/door-rooms/aritor.js';
const DT=1/20,what=process.argv[2]||'all',wants=k=>what==='all'||what===k,json=v=>JSON.parse(JSON.stringify(v));
const sane=K=>{for(const f of K.F)assert(Number.isFinite(f.x+f.z+f.a)&&Math.hypot(f.x,f.z)<SAND+14,'a place for '+f.i+': '+f.x+','+f.z)};

// what Vandian says at the end of the waking talk is an answer: what he answers stays before it
{const W=SUFFER.wake,i=W.findIndex(([k,t])=>k==='ezonai'&&/go on anymore, Barna/.test(t));assert(i>0&&W[i+1][0]==='vandian'&&/^Then don't\. /.test(W[i+1][1])&&i+2===W.length&&W.length===17,'the waking talk is whole')}
// and what is said at the bars is the book's, with the blow on the fingers and the name the historians have for it
{const V=SUFFER.visit,all=V.map(q=>q[1]).join(' ');for(const t of ["maybe your father wouldn't be dead?","It cannot be prevented, only delayed.","I'll kill you for what you did.","watching you die in the arena.","Don't give him that."])assert(all.includes(t),t);assert(all.includes(SUFFER.name));
  assert.deepEqual(V.map(q=>q[2]).filter(Boolean),['strike','laugh','horn','turn','gone'])}

if(wants('suffer'))for(const seed of [1,2,7])for(const crawlers of [[],['me']]){
  const K=createSuffer({seed,crawlers}),C=createSuffer({seed,crawlers}),said=[],tale=new Set(),me=K.hero('me');let n=0,big=0,shot=0;
  assert.equal(K.F.filter(f=>f.maja).length,PEOPLE_);assert.equal(K.F.length,PEOPLE_+SOLDIERS);
  while((K.over===null||K.t<K.over+4)&&n++<5000){
    if(me&&K.t>9){K.place('me',{x:me.p.x,z:me.p.z,a:Math.PI,guard:false});if(n%120===0&&K.up(me)){K.strike('me');shot++}if(K.canPush(me))K.push('me');if(K.canStill(me)&&n%40===0)K.still('me')}
    K.step(DT);tale.add(TALE[K.tale]);for(const e of K.ev)if(e[0]==='say')said.push(e[2]);K.ev.length=0;if(n%20===0)sane(K);
    if(n%50===0){const q=json(K.pack());big=Math.max(big,JSON.stringify(q).length);assert.notEqual(C.unpack(q),false);assert.equal(C.standing,K.standing);for(const i of [0,3,30,90,140]){assert(Math.abs(C.F[i].x-K.F[i].x)<0.1);assert.equal(C.up(C.F[i]),K.up(K.F[i]))}}}
  assert(K.over>80&&K.over<140,'about as long as it is told: '+K.over);assert.deepEqual([...tale],TALE,'every part of it, in order');assert.equal(K.standing,SOLDIERS,'those with bows walk out');
  for(const w of ['vandian','ezonai','barna'])assert(K.up(K.who(w)),w+' lives');assert.equal(new Set(said).size,said.length,'nothing said twice');assert(said.length>=8);assert(big<3400,'small enough to send: '+big);
  if(me){assert(K.up(me)&&me.hp>60);assert(K.spared>=8&&shot>5,'some are only lying still: '+K.spared)}else assert.equal(K.spared,0);
  if(seed===1)console.log('without a name:',{crawler:!!me,over:+K.over.toFixed(0),lines:said.length,spared:K.spared,big});
}

// an arrow goes where it is aimed: over everybody's heads it hits nobody, at somebody it hits them, whoever they are; and nothing is given for it
if(wants('suffer')){const hits={wide:0,grown:0,child:0};
  for(const seed of [3,4,5])for(const at of ['wide','grown','child']){const K=createSuffer({seed,crawlers:['me']}),me=K.hero('me');assert(K.F.filter(f=>f.child).length>=12,'children among them');let n=0;
    while(K.over===null&&n++<4000){if(K.t>9){const L=K.F.filter(f=>f.maja&&K.up(f)&&!f.keep&&!!f.child===(at==='child')&&!f.coming&&!['climb','over'].includes(f.state)).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z)),g=L[0],d=g?Math.hypot(g.x-me.x,g.z-me.z):9;
        K.place('me',{x:me.p.x,z:me.p.z,a:at==='wide'||!g?Math.PI:Math.atan2(g.z-me.z,g.x-me.x),guard:false});if(n%40===0&&K.up(me))K.strike('me',{pitch:at==='wide'?0.3:Math.atan2(0.7-K.floor(me.x,me.z)-1.6,d)})}
      K.step(DT);for(const e of K.ev)if(e[0]==='down'&&e[2]===me.i){hits[at]++;assert.equal(e[3],0)}K.ev.length=0}
    assert(!(K.points[me.i]||K.points.me),'nothing for it')}
  assert.equal(hits.wide,0);assert(hits.grown>3&&hits.child>1,JSON.stringify(hits));console.log('where they are aimed:',hits)}

if(wants('eclipse'))for(const seed of [1,2,7])for(const crawlers of [[],['me']]){
  const K=createEclipse({seed,crawlers}),C=createEclipse({seed,crawlers}),me=K.hero('me'),E=K.who('ezonai'),part=[],said=[];let n=0,big=0,fell=0,held=0,called=0;if(me)K.sheet('me',{hp:200});
  while((K.over===null||K.t<K.over+10)&&n++<5000){
    if(me&&K.t>-5&&K.up(me)){K.place('me',{x:E.x+1.5,z:E.z,a:0,guard:true});if(K.canSteady(me)){K.steady('me');held++}if(K.canWarn(me)){K.warn('me');called++}}
    K.step(DT);for(const e of K.ev){if(e[0]==='part')part.push(e[1]);if(e[0]==='say')said.push(e[2]);if(e[0]==='fall')fell=K.t}K.ev.length=0;if(n%20===0)sane(K);
    if(n%50===0){const q=json(K.pack());big=Math.max(big,JSON.stringify(q).length);assert.notEqual(C.unpack(q),false);assert.equal(C.standing,K.standing);assert(Math.abs(C.B[1].x-K.B[1].x)<0.1)}}
  assert(K.over>150&&K.over<200,'as long as the dark: '+K.over);assert.deepEqual([...part].sort((a,b)=>PART.indexOf(a)-PART.indexOf(b)),part,'in order: '+part);assert(['dark','calm','charge','flag','light'].every(p=>part.includes(p)),part.join());
  assert(fell>120&&fell<165,'the tower comes down: '+fell);assert(K.standing>=FEWEST-2&&K.standing<=60,'standing '+K.standing);assert(K.up(E)&&K.up(K.who('barna')));assert.equal(K.flagBy,E.i,'and he has the flag');
  assert(!K.F.some(f=>f.tower&&K.up(f)&&K.t>fell&&f.y>1));assert.equal(new Set(said).size,said.length);assert(big<3400,'small enough to send: '+big);if(me)assert(held===1&&called===1,'the rope once and the warning once '+held+called);
  if(seed===1)console.log('the Fourth Battle:',{crawler:!!me,over:+K.over.toFixed(0),fell:+fell.toFixed(0),standing:K.standing,lines:said.length,big});
}

if(wants('party')){
  const ecl=(()=>{let d=100;while(!eclipseOn(d))d++;return d})(),P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);const A=P.arena,H=P.civic.find(b=>b.id==='arenacells');
  for(const [day,kind,rec] of [[121,'suffer',{}],[ecl,'eclipse',{suffer:121}]]){
    const red={a:[0,0,0],b:[0,0,0]},all={},room={shared:{step:0},members:new Map([['a',1],['b',1]])},io={leader:()=>'a',publish:(op,m,to)=>all[to]?.G.recv(json(m.data),m.id)};let big=0;
    const send=(id,data)=>{big=Math.max(big,JSON.stringify(data).length);aritor.hostEvent({kind:'games',data:json(data),i:1},id,room,io)};
    for(const id of ['a','b']){const o=all[id]={id,said:[],won:[],store:{},t:day+0.45,me:{x:0,y:A.y+0.08,z:0,yaw:0,fx:0,fz:-1,press:false,guard:false},life:{guests:new Set(),fauna:{guests:new Set(),ask(){}}}};
      o.G=createGames({P,life:o.life,gore:()=>id==='a',things:new Proxy({},{get:(_,k)=>k==='hit'?(x,y,z,r)=>red[id][r?0:1]++:k==='stain'?()=>red[id][2]++:()=>{}}),say:t=>o.said.push(t),send:m=>send(id,m),load:()=>({v:1,fights:1,stood:1,best:0,debt:0,seen:117,vreh:119,vrehAt:119,...rec}),save:(k,v)=>o.store[k]=json(v),letter:()=>118,id:()=>id,lead:()=>id==='a',achieve:a=>o.won.push(a),
        peers:()=>Object.values(all).filter(q=>q!==o).map(q=>({id:q.id,x:q.me.x,y:q.me.y,z:q.me.z,yaw:q.me.yaw})),put:(x,z,yaw,y)=>Object.assign(o.me,{x,z,y})});
      o.tick=(dt=DT)=>{o.t+=dt/1800;o.G.update(dt,o.me,skyAtTime(o.t));o.me.press=false}}
    const {a,b}=all,both=()=>{a.tick();b.tick()};both();for(const o of [a,b]){const [x,z]=H.world(0,2);Object.assign(o.me,{x,z,y:H.F});o.G.test.sign()}both();a.t=b.t=day+0.4679;for(let i=0;i<80&&!b.G.state;i++)both();
    assert(a.G.state&&b.G.state,'both hear the horn');assert.equal(b.G.test.run.kind,kind);assert(A.stage,'the sand is dressed for it');const did=new Set();let out=0;
    for(let i=0;i<20*240&&b.G.state?.over===null;i++){
      for(const o of [a,b]){const K=o.G.test.K,h=K.hero(o.id);if(!h||!K.up(h)||K.t<-3)continue;let x,z;if(kind==='suffer'){x=h.p.x;z=h.p.z}else{const E=K.who('ezonai');x=E.x+(o===a?1.6:1.2);z=E.z+(o===a?1.2:-0.6);o.me.guard=true}
        const [X,Z]=A.at(x,z);Object.assign(o.me,{x:X,z:Z,y:A.y+0.1+A.floor(x,z)});if(o===b&&o.G.label&&i%16===0){did.add(o.G.label);o.me.press=true}else if(kind==='suffer'&&i%60===0)o.me.press=true}
      both();out=Math.max(out,Math.abs(a.G.test.K.standing-b.G.test.K.standing))}
    const Ka=a.G.test.K,Kb=b.G.test.K;assert(out<=4,'both see the same: '+out);assert(did.size>=(kind==='suffer'?1:2),'the friend had a part in it: '+[...did]);if(kind==='suffer')assert(Ka.spared>=5&&Kb.spared===Ka.spared,'spared '+Ka.spared);
    assert(red.a[0]>20&&red.a[2]>20,'blood for the one who has it on: '+red.a);assert(red.b[0]===0&&red.b[2]===0&&red.b[1]>20,'and dust for the one who has not: '+red.b);if(kind==='suffer')assert(red.a[2]<=PEOPLE_-Ka.spared+2,'and none under those who only lie still');
    for(let i=0;i<20*16;i++)both();assert.equal(b.store.ariKirodon[kind],day);assert(b.won.includes(kind==='suffer'?'aritorStill':'aritorEclipse'),b.won.join());assert(big<4000,'small enough to send: '+big);
    for(let i=0;i<20*60&&(a.G.state||b.G.state);i++)both();a.t=b.t=day+0.9;for(let i=0;i<40;i++)both();assert.equal(A.stage,null,'and cleared away by the evening');for(const o of [a,b]){o.G.dispose();assert.equal(o.life.guests.size,0);assert.equal(o.life.fauna.guests.size,0)}
    console.log('a party of two:',kind,{did:[...did],big,spared:Ka.spared,points:Ka.points,blood:red.a.join(),dust:red.b.join()});}
}
console.log('the later games: '+what+' passed');
