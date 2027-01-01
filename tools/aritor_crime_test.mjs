// Crime and hunting in Aritor (src/aritor/street/), headless, with the real plan, life and society: pockets (from behind and in front, called off,
// no end to them), stealth, children, blows (knocked out, searched, fought, fled, the guard), waking at the healer's, death and who takes a dead
// one's place, the save and clearing up.
//   node tools/aritor_crime_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createSociety} from '../src/aritor/people/society.js';
import {clearLine} from '../src/aritor/people/watch.js';
import {createCrime} from '../src/aritor/street/crime.js';
import {createHunt} from '../src/aritor/street/hunt.js';
import {createTally,cleanStreet,noticeOdds,untouchable,isChild,deathOdds,armOf} from '../src/aritor/street/rules.js';
import {loot,THINGS} from '../src/aritor/street/purses.js';
import {STEALTH} from '../src/aritor/street/perks.js';
import {isGood} from '../src/aritor/trade/goods.js';
import {heir} from '../src/aritor/people/book.js';
import {ARMS} from '../src/aritor/arena/script.js';
import {mulberry32} from '../src/lib/rng.js';

/* ---- the numbers ---- */
{
  const odds=o=>noticeOdds({kind:'commoner',...o});
  assert.ok(odds({facing:'behind'})<odds({facing:'side'})&&odds({facing:'side'})<odds({facing:'front'}));
  assert.ok(odds({dark:0.45})<odds({dark:0.6})&&odds({crowd:true})<odds({})&&odds({asleep:true})<odds({})&&odds({rank:5})<odds({})&&odds({stealth:2})<odds({})&&odds({dex:3})<odds({})&&odds({wary:true})>odds({}));
  assert.ok(noticeOdds({kind:'royal'})>odds({}));assert.ok(noticeOdds({kind:'merchant',facing:'side'})>odds({facing:'side'}));
  assert.equal(noticeOdds({facing:'behind',dark:0.45,asleep:true,rank:5,stealth:5,dex:5}),0.06);assert.equal(noticeOdds({wary:true,kind:'noble'}),0.97);
  // what pockets hold: often nothing, mostly little, now and then much or a thing
  const r=mulberry32(1),of={};
  for(const kind of ['noble','merchant','guard','beggar','child','farmhand']){
    const all=Array.from({length:4000},()=>loot(kind,r,{has:isGood})),coins=all.map(q=>q.setil),things=all.flatMap(q=>q.things);
    of[kind]={mean:coins.reduce((a,b)=>a+b)/all.length,most:Math.max(...coins),none:all.filter(q=>!q.setil&&!q.things.length).length/all.length,things:things.length/all.length};
    assert.ok(things.every(t=>isGood(t.good)&&THINGS[t.good]),kind);assert.ok(of[kind].none>0.15,kind+' nothing '+of[kind].none);
  }
  assert.ok(of.noble.mean>of.merchant.mean&&of.merchant.mean>of.farmhand.mean&&of.farmhand.mean>of.beggar.mean);
  assert.ok(of.noble.most>40&&of.noble.most<=60&&of.farmhand.most>=10&&of.farmhand.most<=14&&of.beggar.most<=3);assert.ok(of.noble.things>of.farmhand.things);
  // death: always possible, far likelier with an edge
  for(const arm of ['fists','bow',...Object.keys(ARMS)])assert.ok(deathOdds(arm)>0&&deathOdds(arm)<1,arm);
  assert.ok(deathOdds('fists')<deathOdds('warhammer')&&deathOdds('warhammer')<deathOdds('bow')&&deathOdds('bow')<deathOdds('sword'));
  for(const arm of ['axe','scimitar','battlespear','longspear'])assert.equal(deathOdds(arm),deathOdds('sword'),arm);
  for(const kind of ['boy','girl','urchin'])assert.ok(isChild({id:'at1',kind})&&!untouchable({id:'at1',kind}));assert.ok(isChild({id:'at1',kind:'commoner'},'child'));
  for(const id of ['ev1','job:x','tide-2','bard'])assert.ok(untouchable({id,kind:'commoner'}));
  assert.equal(armOf(null),'fists');assert.equal(armOf({look:'bow',ranged:true,item:{}}),'bow');assert.equal(armOf({look:'sword',item:{}}),'sword');
  // saves: the first kind still reads, and junk is dropped
  const old=cleanStreet({v:1,day:4,took:999,picked:['a',7,'<b>',...Array.from({length:400},(_,i)=>'p'+i)],gone:'no'});
  assert.equal(old.day,4);assert.ok(old.picked.size<=200&&!old.picked.has('<b>'));assert.equal(old.gone.size,0);assert.equal(old.dead.size,0);
  const two=cleanStreet({v:2,day:5,picked:[],gone:['g'],slip:true,dead:{anso:{d:3,n:2,c:9},'<x>':{d:1,n:1},bad:{d:-1,n:1},none:null,...Object.fromEntries(Array.from({length:300},(_,i)=>['at'+i,{d:1,n:1}]))}});
  assert.equal(two.dead.size,200);assert.ok(two.slip&&two.gone.has('g')&&!two.dead.has('<x>')&&!two.dead.has('bad'));assert.equal(cleanStreet('x').picked.size,0);
  console.log('ok  the numbers');
}

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const book=cityBook(P),DT=1/30,fauna=life.fauna;
const ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99);
const eye=new THREE.Vector3();let clock=0,hour=0;
const show=(x,z,dt=DT)=>{eye.set(x,ground(x,z)+1.6,z);life.update(dt,clock+=dt,eye,{state:{hour}})};
const aim=(me,x,z)=>{const l=Math.hypot(x-me.x,z-me.z)||1;me.fx=(x-me.x)/l;me.fz=(z-me.z)/l;me.yaw=Math.atan2(me.fx,-me.fz);return me};
const at=(x,z,to,o={})=>{const me={x,y:ground(x,z),z,fx:0,fz:-1,yaw:0,pitch:0,press:false,crouch:false,...o};return to?aim(me,to.x,to.z):me};
const roof=q=>P.storeAt?.(q.x,q.z)||P.homeAt?.(q.x,q.z)||null;
const spots=P.props.flat().filter(p=>p&&p.kind==='spot'),idAt=p=>`at${p.x.toFixed(1)},${p.z.toFixed(1)}`;

function visit({day=100,saved=null,sa=null,book:B=book,watching=false}={}){
  const V={skill:{},things:[],says:[],sounds:[],deeds:[],setil:0,day,dice:null,put:null,saved,weapon:null,pack:[],room:20,xp:{},arrows:0,puffs:0,marks:[],hurts:0,disposed:false};
  const roll=mulberry32(5),rng=()=>V.dice??roll(),say=t=>{assert.ok(t);V.says.push(t)},snd=n=>V.sounds.push(n),xp=(id,n)=>V.xp[id]=(V.xp[id]||0)+n;
  V.S=createSociety({P,life,book:B,saved:sa,rng,save:()=>{},say,snd,purse:()=>10,takeGems:()=>true,giveGems:()=>{},setil:()=>V.setil,earn:n=>(V.setil+=n,true),
    pay:n=>V.setil>=n&&(V.setil-=n,true),today:()=>V.day,name:()=>'Zed',put:(x,z,yaw)=>V.put={x,z,yaw}});
  V.tally=createTally({saved,save:v=>V.saved=JSON.parse(JSON.stringify(v)),today:()=>V.day,watching:()=>watching});
  V.hunt=createHunt({fauna,tally:V.tally,say,snd,gift:g=>(V.pack.push(g),true),room:()=>V.room-V.pack.length,xp});
  V.C=createCrime({P,life,book:B,skill:id=>V.skill[id]||0,gift:g=>V.room>V.things.length&&(V.things.push(g),true),room:()=>V.room-V.things.length,society:V.S,hunt:V.hunt,tally:V.tally,rng,say,snd,xp,gore:()=>true,view:{arrow:()=>V.arrows++,puff:(x,y,z,blood)=>{V.puffs++;V.marks.push({x,z,blood})},update(){},dispose:()=>V.disposed=true},
    earn:n=>(V.setil+=n,true),setil:()=>V.setil,pay:n=>V.setil>=n&&(V.setil-=n,true),put:(x,z,yaw)=>V.put={x,z,yaw},weapon:()=>V.weapon,hurtFx:()=>V.hurts++});
  V.S.street=V.C;
  V.step=(me,n=1,ctx={})=>{for(let i=0;i<n;i++){show(me.x,me.z);const press=!i&&me.press;V.S.update(DT,{...me,press},{hour});V.C.update(DT,me,{hour,strike:!i&&!!ctx.strike,jumps:0})}};
  V.press=(me,ctx)=>{V.says.length=0;V.step({...me,press:true},2,ctx)};
  // one blow or arrow, seen through to its end
  V.blow=(me,track)=>{for(let i=0;i<48;i++){if(track)track(me);V.step(me,1,{strike:!i})}};
  V.deeds=()=>V.S.rep.R.deeds;V.last=()=>V.S.rep.R.deeds.at(-1);
  V.end=()=>{V.C.dispose();V.S.dispose();show(eye.x,eye.z)};
  return V;
}
const busy=()=>life.near(0,0,1e5).filter(o=>o.busy).length;

// people who stand somewhere, grown, each with a place behind and a place in front that a hand can reach them from
function* standing(filter=()=>true){
  for(const p of spots){
    const id=idAt(p);if(!book.at[id]||book.people[book.at[id]]?.kind==='child'||!filter(p))continue;
    show(p.x,p.z);const o=life.near(p.x,p.z,3).find(q=>q.id===id);if(!o||life.own(id)!=='fixed'||untouchable(o))continue;
    const fx=-Math.sin(o.yaw),fz=-Math.cos(o.yaw),where=k=>at(o.x+fx*k,o.z+fz*k,o);
    yield {o,id,front:where(1),behind:where(-1),where};
  }
}
const clear=(q,me)=>roof(me)===roof(q.o)&&clearLine(P,me.x,me.z,q.o.x,q.o.z);
function somebody(V,{sides=['behind','front'],filter,skip=new Set()}={}){
  for(const q of standing(filter)){
    if(skip.has(q.id)||!sides.every(s=>clear(q,q[s])&&V.C.pocket({...q[s],crouch:true})?.id===q.id&&V.S.talkable({...q[s],crouch:true})?.kind==='pocket'))continue;
    return q;
  }
  assert.fail('nobody to be had');
}

/* ---- pockets ---- */
{
  const V=visit(),q=somebody(V),used=new Set([q.id]),behind={...q.behind,crouch:true};
  V.step(behind,3);assert.equal(V.S.offer,'pick their pocket');assert.notEqual(V.S.talkable(q.behind)?.kind,'pocket','standing, it talks as before');
  // standing up calls it off
  V.dice=0.99;V.press(behind);assert.equal(V.C.label,'Reaching into their pocket…');V.step(q.behind,3);assert.equal(V.C.label,'');V.step(behind,45);assert.equal(V.setil,0);assert.equal(V.deeds().length,0);
  // from behind, unfelt and unseen
  V.press(behind);V.step(behind,45);assert.ok(V.setil>0,'something lifted: '+V.says);assert.ok(V.xp.sleight>0&&V.xp.stealth>=STEALTH.xp.lifted);assert.equal(V.last().k,'steal');
  const had=V.setil;assert.notEqual(V.S.talkable(behind)?.kind,'pocket','once a day');V.press(behind);V.step(behind,45);assert.equal(V.setil,had);
  // from the front with the same nerve: felt
  const q2=somebody(V,{skip:used});used.add(q2.id);const n=V.deeds().length;V.dice=0.5;V.press({...q2.front,crouch:true});V.step({...q2.front,crouch:true},45);
  assert.equal(V.setil,had,'nothing taken');assert.ok(V.sounds.includes('aritorShout'));assert.equal(V.deeds().length,n+1);assert.equal(V.last().k,'steal');
  // and everybody near is warier for a while
  V.skill.stealth=2;const near={...q2.behind,crouch:true};V.tally.now().picked.clear();V.step(near,3);const warier=V.C.offer({kind:'pocket',o:q2.o});
  V.step(near,Math.round(185/DT));assert.notEqual(V.C.offer({kind:'pocket',o:q2.o}),warier,'and then forget: '+warier);V.skill.stealth=0;
  // no end to it, and no two alike
  const got=[];V.dice=null;V.tally.now().picked.clear();
  for(let pass=0;pass<6&&got.length<40;pass++){V.tally.now().picked.clear();for(const p of standing()){if(got.length>=40)break;const me={...p.behind,crouch:true};if(!clear(p,p.behind)||V.C.pocket(me)?.id!==p.id)continue;
    const b=V.setil;V.C.act({kind:'pocket',o:p.o},me,0);V.step(me,45);got.push(V.setil-b)}}
  assert.ok(V.setil-had>24,'no cap: '+(V.setil-had));assert.ok(new Set(got).size>3,'they differ: '+got);
  // a thing instead, and a full pack
  V.dice=0.21;V.room=0;V.things.length=0;V.skill={stealth:5,sleight:5};V.tally.now().slip=true;V.tally.now().picked.clear();const q3=somebody(V);V.says.length=0;V.press({...q3.behind,crouch:true});V.step({...q3.behind,crouch:true},45);
  assert.ok(V.says.some(t=>/pack is full/i.test(t)),V.says);assert.equal(V.things.length,0);
  V.room=20;V.tally.now().picked.clear();const q4=somebody(V);V.says.length=0;V.press({...q4.behind,crouch:true});V.step({...q4.behind,crouch:true},45);assert.equal(V.things.length,1,V.says);
  V.end();console.log('ok  pockets: '+had+' setil from behind, felt from the front, '+got.reduce((a,b)=>a+b,0)+' more from '+got.length+' pockets with no cap');
}
/* ---- stealth ---- */
{
  const V=visit(),q=somebody(V),behind={...q.behind,crouch:true},front={...q.front,crouch:true};
  V.step(front,8);assert.equal(V.C.seen,'');V.skill.stealth=1;V.step(front,8);assert.equal(V.C.seen,'watched');assert.equal(V.S.offer,'pick their pocket');
  V.skill.stealth=2;V.step(behind,8);assert.match(V.S.offer,/^pick their pocket \((easy|risky|very risky)\)$/);
  // a quicker hand
  V.skill.stealth=3;V.dice=0.99;V.press(behind);V.step(behind,Math.round(STEALTH.quickSecs/DT));assert.equal(V.C.label,'');assert.ok(V.tally.now().picked.size);
  // the day's first slip is passed off
  V.skill.stealth=5;V.tally.now().picked.clear();const n=V.deeds().length,q2=somebody(V);V.dice=0;V.press({...q2.front,crouch:true});V.step({...q2.front,crouch:true},45);
  assert.ok(V.says.some(t=>/mumble an apology/.test(t)),V.says);assert.equal(V.deeds().length,n);assert.ok(V.saved.slip);
  V.tally.now().picked.clear();V.says.length=0;V.press({...q2.front,crouch:true});V.step({...q2.front,crouch:true},45);assert.equal(V.deeds().length,n+1,'only once');
  // creeping past: once a person a day
  V.skill.stealth=0;V.xp.stealth=0;V.tally.now().crept.clear();const creep=()=>{for(let i=0;i<60;i++)V.step({...q.behind,x:q.behind.x+Math.sin(i/4)*0.3,crouch:true})};
  creep();const once=V.xp.stealth;creep();assert.equal(V.xp.stealth,once,'once a person');V.end();
  // a blow from behind, twice as hard
  const hurt=rank=>{const W=visit();W.skill.stealth=rank;W.dice=0.99;const g=somebody(W,{sides:['behind'],filter:p=>p.act!=='keep'});W.blow(g.behind);const v=W.C.victims.get(g.id),d=v.max-v.hp;W.end();return d};
  assert.ok(Math.abs(hurt(4)-2*hurt(0))<0.01,'backstab');
  console.log('ok  stealth: seen, judged, quick, a slip passed off, crept, from behind');
}
/* ---- children: picked, struck and killed like anybody, with no blood; the staged never touched ---- */
{
  const B=cityBook(P),V=visit({book:B});V.weapon={look:'sword',item:{}};
  const from=(o,k)=>at(o.x-Math.sin(o.yaw)*k,o.z-Math.cos(o.yaw)*k,o);
  for(const [id,kind] of [['evman','commoner'],['testactor','commoner'],['testurchin','urchin']]){   // (actors of somebody else's)
    const q=somebody(V),me={...q.behind,crouch:true},a=life.actor({id,kind,x:me.x+me.fx*0.6,z:me.z+me.fz*0.6});show(me.x,me.z);
    assert.notEqual(V.C.pocket(me)?.id,id);V.blow(q.behind);assert.ok(!V.C.victims.has(id),id);a.remove();V.C.clear();V.S.watch.stop();
  }
  // children at chase
  let kid=null;
  for(const p of spots){if(p.act!=='play')continue;show(p.x,p.z);const o=life.near(p.x,p.z,4).find(o=>o.id.startsWith(idAt(p)+'#')&&B.people[B.at[o.id]]);if(o&&clearLine(P,o.x,o.z,from(o,1).x,from(o,1).z)){kid={id:o.id,p};break}}
  assert.ok(kid,'a child at play');
  const child=()=>life.near(kid.p.x,kid.p.z,9).find(o=>o.id===kid.id),key=B.at[kid.id],name=B.people[key].name;
  show(kid.p.x,kid.p.z);{const me={...from(child(),-1),crouch:true};V.dice=0.99;V.C.act({kind:'pocket',o:child()},me,0);for(let i=0;i<45;i++)V.C.update(DT,me,{able:true,jumps:0});assert.ok(V.tally.now().picked.size,'picked')}
  // blows that leave them alive, then one that does not (the odds a grown one has)
  const strike=dice=>{V.dice=dice;for(let i=0;i<40;i++){const v=V.C.victims.get(kid.id),o=v?.a?v.a:child();if(!o){show(kid.p.x,kid.p.z);continue}
    let me=null;for(const k of [1,-1]){const m=from(o,k);if(clearLine(P,m.x,m.z,o.x,o.z)){me=m;break}}if(!me){show(o.x,o.z);continue}
    if(v?.a)aim(me,v.a.x,v.a.z);V.blow(me,v?.a?m=>aim(m,v.a.x,v.a.z):null);return me}assert.fail('the child cannot be reached')};
  for(let i=0;i<6&&V.C.victims.get(kid.id)?.state!=='down';i++)strike(0.99);
  assert.equal(V.C.victims.get(kid.id)?.state,'down');assert.ok(!V.deeds().some(d=>d.k==='kill'));
  let me=null;for(let i=0;i<6&&V.C.victims.get(kid.id)?.state!=='dead';i++)me=strike(deathOdds('sword')-0.01);
  assert.equal(V.C.victims.get(kid.id)?.state,'dead');assert.ok(V.says.includes('They are dead.'));assert.equal(V.deeds().filter(d=>d.k==='kill'&&d.to===key).length,1);
  const lain=V.C.victims.get(kid.id).a,at_=V.marks.filter(m=>Math.hypot(m.x-lain.x,m.z-lain.z)<0.01);assert.ok(at_.length&&at_.every(m=>!m.blood),'no blood of a child');
  // an empty place, and then a successor, as with anybody
  const far=at(kid.p.x+60,kid.p.z),there=()=>{show(far.x,far.z);show(kid.p.x,kid.p.z);show(kid.p.x,kid.p.z);return !!child()};
  V.step(far,3);assert.ok(!V.C.victims.has(kid.id));assert.ok(!there(),'the place is empty');V.day++;assert.ok(!there(),'and the next day');
  V.day++;V.step(at(kid.p.x,kid.p.z),2);assert.ok(there(),'then another has it');assert.notEqual(B.people[key].name,name);assert.equal(B.people[key].kind,'child');
  V.C.clear();V.S.watch.stop();
  // the street's own children come out of their packs, and are not put back
  let urchin=null;for(const k of life.streets.packs){show(k.x,k.z);urchin=life.urchins.list[0];if(urchin)break}
  assert.ok(urchin,'a street child');const id=urchin.id;assert.equal(life.own(id),'child');
  const a=life.borrow(id);assert.ok(a&&!life.urchins.list.some(k=>k.id===id));a.giveBack();assert.ok(!life.near(a.x,a.z,2).some(o=>o.id===id));
  V.end();assert.equal(busy(),0);console.log('ok  children are picked, struck and killed like anybody, with no blood; the staged are left alone');
}
/* ---- knocked out, searched, up again ---- */
{
  const V=visit();V.weapon={look:'warhammer',item:{}};V.dice=0.99;
  const q=somebody(V,{sides:['behind'],filter:p=>p.act!=='keep'});const me=q.behind;
  for(let i=0;i<6&&V.C.victims.get(q.id)?.state!=='down';i++){const v=V.C.victims.get(q.id);V.blow(me,v?.a?m=>aim(m,v.a.x,v.a.z):null);const w=V.C.victims.get(q.id);if(w?.a){Object.assign(me,at(w.a.x-me.fx,w.a.z-me.fz,w.a))}}
  const v=V.C.victims.get(q.id);assert.equal(v?.state,'down','knocked out, not killed');assert.equal(V.deeds().filter(d=>d.k==='hurt').length,1,'one deed for the blows');assert.ok(!V.deeds().some(d=>d.k==='kill'));assert.ok(V.puffs>0);
  assert.equal(life.near(v.a.x,v.a.z,2).filter(o=>o.id===q.id).length,1,'borrowed, not doubled');assert.ok(V.S.talkable(at(v.a.x+0.8,v.a.z,v.a))?.kind==='search');
  V.press(at(v.a.x+0.8,v.a.z,v.a));assert.ok(V.setil>0,'searched: '+V.says);assert.equal(V.last().k,'rob');
  const far=at(v.a.x+3,v.a.z);V.step(far,Math.round(43/DT));assert.ok(!V.C.victims.has(q.id)||V.C.victims.get(q.id).state==='back','up again');
  V.step(far,Math.round(40/DT));assert.equal(busy(),0,'and given back');
  V.end();console.log('ok  knocked out, searched and up again');
}
/* ---- struck as they lie ---- */
{
  const V=visit();V.weapon={look:'warhammer',item:{}};V.dice=0.99;
  const q=somebody(V,{sides:['behind'],filter:p=>p.act!=='keep'&&p.act!=='play'}),me={...q.behind};
  const go_=()=>{const w=V.C.victims.get(q.id);if(w?.a)Object.assign(me,at(w.a.x-me.fx,w.a.z-me.fz,w.a));V.blow(me,w?.a?m=>aim(m,w.a.x,w.a.z):null)};
  for(let i=0;i<6&&V.C.victims.get(q.id)?.state!=='down';i++)go_();
  const v=V.C.victims.get(q.id);assert.equal(v?.state,'down');const lay=()=>{Object.assign(me,at(v.a.x+1,v.a.z,v.a));V.blow(me)};
  lay();assert.equal(v.state,'down','lived through it');V.dice=deathOdds('warhammer')+0.2;lay();assert.equal(v.state,'dead','likelier as they lie');
  assert.equal(V.deeds().filter(d=>d.k==='kill').length,1);V.end();assert.equal(busy(),0);console.log('ok  struck as they lie');
}
/* ---- they run, or fight; and a player who stands still wakes at the healer's ---- */
{
  const V=visit();V.dice=0.99;const got={},tried=new Set();
  for(const q of standing(p=>p.act!=='keep')){
    if(got.flee&&got.fight)break;if(tried.has(q.id)||tried.size>40||!clear(q,q.front)||q.o.faction)continue;tried.add(q.id);
    V.C.clear();V.S.watch.stop();V.blow(q.front);const v=V.C.victims.get(q.id);if(!v?.a||got[v.state])continue;
    got[v.state]=q;V.C.clear();
  }
  assert.ok(got.flee&&got.fight,'some run, some fight: '+Object.keys(got));
  // flight
  V.blow(got.flee.front);let v=V.C.victims.get(got.flee.id);const from=[v.a.x,v.a.z];V.step(got.flee.front,45);
  assert.ok(Math.hypot(v.a.x-from[0],v.a.z-from[1])>2,'they run');assert.equal(life.near(v.a.x,v.a.z,1).find(o=>o.id===got.flee.id)?.busy,true);
  V.step(got.flee.front,Math.round(40/DT));assert.ok(!V.C.victims.has(got.flee.id),'and are given back');V.C.clear();V.S.watch.stop();
  // a fight stood through
  V.setil=30;V.put=null;const me=got.fight.front;V.blow(me);assert.equal(V.C.victims.get(got.fight.id)?.state,'fight');
  for(let i=0;i<90/DT&&!V.put;i++)V.step(me);
  assert.ok(V.put,'felled: health '+V.C.health+', hurts '+V.hurts);assert.ok(V.hurts>8);assert.equal(V.setil,24,'the healer takes 6');assert.ok(V.says.some(t=>/wake at the healer/.test(t)));
  assert.ok(V.C.fade>0);assert.equal(V.C.victims.size,0);assert.equal(V.C.health,110);
  const H=P.civic.find(b=>b.id==='healer'),[hx,hz]=H.world(3.4,-8.6);assert.ok(Math.hypot(V.put.x-hx,V.put.z-hz)<0.1);
  V.end();assert.equal(busy(),0);console.log('ok  flight, a fight, and waking at the healer\'s');
}
/* ---- the guard ---- */
{
  const V=visit();V.weapon={look:'sword',item:{}};V.dice=0.99;let q=null;
  for(const g of standing())if(g.o.faction&&clear(g,g.front)){q=g;break}
  if(!q)for(const p of spots){show(p.x,p.z);const o=life.near(p.x,p.z,4).find(o=>o.faction&&life.own(o.id));if(!o)continue;const me=at(o.x-Math.sin(o.yaw)*1.2,o.z-Math.cos(o.yaw)*1.2,o);if(!clearLine(P,me.x,me.z,o.x,o.z))continue;q={o,id:o.id,front:me};break}
  assert.ok(q,'a guard to hand');const me={...q.front};
  V.blow(me);assert.ok(V.S.watch.W.chase&&V.S.watch.W.chasers.some(c=>c.id===q.id),'the guard gives chase');assert.equal(V.last().k,'hurt');
  for(let i=0;i<10&&V.C.victims.get(q.id)?.state!=='down';i++){const a=V.S.watch.actorOf(q.id);if(!a)break;V.put=null;V.blow(Object.assign(me,at(a.x+0.9,a.z,a)),m=>aim(m,a.x,a.z))}
  assert.equal(V.C.victims.get(q.id)?.state,'down','the guard is felled: '+V.C.victims.get(q.id)?.hp);assert.ok(!V.S.watch.W.chasers.some(c=>c.id===q.id));
  assert.ok(V.S.rep.score('crawler')<0||V.S.rep.bounty('crawler')>0,'it is on the books');
  V.end();assert.equal(busy(),0);assert.ok(V.disposed);console.log('ok  a guard joins, and is felled');
}
/* ---- death, and who has the place after ---- */
{
  const fresh=()=>cityBook(P),B=fresh(),V=visit({book:B});V.weapon={look:'sword',item:{}};V.dice=0.99;
  let q=null;for(const g of standing(p=>p.act!=='keep'&&p.act!=='play'))if(!g.o.faction&&B.people[B.at[g.id]]&&clear(g,g.behind)){q=g;break}
  const key=B.at[q.id],name=B.people[key].name,me={...q.behind};
  V.S.web.learn(key,{key:'t-said',text:'Zed was here',about:'crawler'},'crawler');V.S.web.meet(key);
  V.dice=0;for(let i=0;i<6&&V.C.victims.get(q.id)?.state!=='dead';i++){const w=V.C.victims.get(q.id);if(w?.a)Object.assign(me,at(w.a.x-me.fx,w.a.z-me.fz,w.a));V.blow(me,w?.a?m=>aim(m,w.a.x,w.a.z):null)}
  let v=V.C.victims.get(q.id);assert.equal(v?.state,'dead');assert.ok(V.says.includes('They are dead.'));
  const kills=V.deeds().filter(d=>d.k==='kill');assert.equal(kills.length,1);assert.equal(kills[0].to,key);assert.ok(!V.S.web.whoKnows(kills[0].key).includes(key),'the dead tell nobody');
  V.dice=0.99;V.step(me,Math.round(50/DT));assert.equal(V.C.victims.get(q.id)?.state,'dead','they do not rise');
  const side=at(v.a.x+0.8,v.a.z,v.a);assert.equal(V.S.talkable(side)?.kind,'search');V.press(side);assert.ok(V.says.some(t=>/^You (find|lift)|empty/.test(t)),V.says);
  // away: the body is cleared, and nobody stands there, that day or the next
  const stands=()=>{show(q.o.x+60,q.o.z);show(q.o.x,q.o.z);show(q.o.x,q.o.z);return life.near(q.o.x,q.o.z,3).some(o=>o.id===q.id)};
  V.step(at(q.o.x+50,q.o.z),3);assert.ok(!V.C.victims.has(q.id),'cleared away');assert.ok(!stands(),'the place is empty');assert.equal(B.people[key].name,name);
  V.day++;assert.ok(!stands(),'and the next day');assert.equal(V.saved.v,2);assert.equal(V.saved.dead[key].n,1);
  const saved=V.saved,sa=null;
  V.day++;V.step(at(q.o.x,q.o.z),2);assert.ok(stands(),'then somebody has it');
  const after=B.people[key].name;assert.notEqual(after,name);assert.ok(B.people[key].details[0].includes(name),B.people[key].details[0]);
  assert.ok(!V.S.web.G.knows[key]?.length&&!V.S.web.G.met[key],'who knows nothing of the player');assert.equal(B.people[key].kind,fresh().people[key].kind);assert.equal(B.at[q.id],key);
  const later=V.saved;V.end();
  // the same somebody on coming back, and nothing forgotten a second time
  const B2=fresh(),W=visit({book:B2,day:102,saved:later});assert.equal(B2.people[key].name,after);W.S.web.meet(key);
  const W2=visit({book:B2,day:103,saved:later});assert.equal(B2.people[key].name,after);W.end();W2.end();
  const B3=fresh();heir(B3,key,1);assert.equal(B3.people[key].name,after);
  // a visitor saves nothing
  const G=visit({book:fresh(),watching:true});G.tally.die('anso');assert.equal(G.saved,null);G.end();
  assert.equal(life.absent,null);assert.ok(stands());assert.equal(busy(),0);
  console.log('ok  death: '+name+' is dead, the place stands empty two days, then '+after+' has it');
}
console.log('all good');
