// Crime and hunting in Aritor (src/aritor/street/), headless, with the real plan, life and society: pockets (from behind and in front, called off,
// the day's cap), blows (knocked out, searched, fought, fled, the guard), waking at the healer's, the hunt, the save and clearing up.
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
import {createTally,cleanStreet,noticeOdds,untouchable,armOf,takings,POCKET,ANIMALS} from '../src/aritor/street/rules.js';
import {KINDS} from '../src/aritor/fauna/minds.js';
import {mulberry32} from '../src/lib/rng.js';
import {LAND} from '../src/aritor/config.js';

/* ---- the numbers ---- */
{
  const odds=o=>noticeOdds({kind:'commoner',...o});
  assert.ok(odds({facing:'behind'})<odds({facing:'side'})&&odds({facing:'side'})<odds({facing:'front'}));
  assert.ok(odds({dark:0.45})<odds({dark:0.6})&&odds({crowd:true})<odds({})&&odds({asleep:true})<odds({})&&odds({rank:5})<odds({})&&odds({dex:3})<odds({})&&odds({today:5})>odds({}));
  assert.ok(noticeOdds({kind:'royal'})>odds({}));assert.equal(noticeOdds({facing:'behind',dark:0.45,asleep:true,rank:5,dex:5}),0.03);assert.equal(noticeOdds({today:50}),0.95);
  const r=mulberry32(1);for(const [kind,lo,hi] of [['noble',5,9],['merchant',3,6],['guard',2,4],['beggar',0,1],['farmhand',1,3]])for(let i=0;i<60;i++){const n=takings(kind,r);assert.ok(n>=lo&&n<=hi,kind+' '+n)}
  for(const kind of ['boy','girl','urchin'])assert.ok(untouchable({id:'at1',kind}));
  for(const id of ['ev1','job:x','tide-2','bard'])assert.ok(untouchable({id,kind:'commoner'}));assert.ok(untouchable({id:'at1',kind:'commoner'},'child'));
  assert.equal(armOf(null),'fists');assert.equal(armOf({look:'bow',ranged:true,item:{}}),'bow');assert.equal(armOf({look:'sword',item:{}}),'sword');
  const dirty=cleanStreet({v:1,day:4,took:999,picked:['a',7,'<b>',...Array.from({length:400},(_,i)=>'p'+i)],gone:'no'});
  assert.equal(dirty.took,POCKET.cap);assert.ok(dirty.picked.size<=200&&!dirty.picked.has('<b>'));assert.equal(dirty.gone.size,0);assert.equal(cleanStreet('x').took,0);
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

function visit({day=100,saved=null,sa=null}={}){
  const V={says:[],sounds:[],deeds:[],setil:0,day,dice:null,put:null,saved,weapon:null,pack:[],room:20,xp:{},arrows:0,puffs:0,hurts:0,disposed:false};
  const roll=mulberry32(5),rng=()=>V.dice??roll(),say=t=>{assert.ok(t);V.says.push(t)},snd=n=>V.sounds.push(n),xp=(id,n)=>V.xp[id]=(V.xp[id]||0)+n;
  V.S=createSociety({P,life,book,saved:sa,rng,save:()=>{},say,snd,purse:()=>10,takeGems:()=>true,giveGems:()=>{},setil:()=>V.setil,earn:n=>(V.setil+=n,true),
    pay:n=>V.setil>=n&&(V.setil-=n,true),today:()=>V.day,name:()=>'Zed',put:(x,z,yaw)=>V.put={x,z,yaw}});
  V.tally=createTally({saved,save:v=>V.saved=JSON.parse(JSON.stringify(v)),today:()=>V.day});
  V.hunt=createHunt({fauna,tally:V.tally,say,snd,gift:g=>(V.pack.push(g),true),room:()=>V.room-V.pack.length,xp});
  V.C=createCrime({P,life,book,society:V.S,hunt:V.hunt,tally:V.tally,rng,say,snd,xp,view:{arrow:()=>V.arrows++,puff:()=>V.puffs++,update(){},dispose:()=>V.disposed=true},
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
  V.dice=0.5;V.press(behind);assert.equal(V.C.label,'Reaching into their pocket…');V.step(q.behind,3);assert.equal(V.C.label,'');V.step(behind,45);assert.equal(V.setil,0);assert.equal(V.deeds().length,0);
  // from behind, unfelt and unseen
  V.press(behind);V.step(behind,45);assert.ok(V.setil>0,'something lifted: '+V.says);assert.ok(V.xp.sleight>0);const d=V.last();assert.equal(d.k,'steal');
  const had=V.setil;assert.notEqual(V.S.talkable(behind)?.kind,'pocket','once a day');V.press(behind);V.step(behind,45);assert.equal(V.setil,had);
  // from the front with the same luck: felt
  const q2=somebody(V,{skip:used});used.add(q2.id);const n=V.deeds().length;V.press({...q2.front,crouch:true});V.step({...q2.front,crouch:true},45);
  assert.equal(V.setil,had,'nothing taken');assert.ok(V.sounds.includes('aritorShout'));assert.equal(V.deeds().length,n+1);assert.equal(V.last().k,'steal');
  // the cap
  let more=0;V.dice=0.99;V.tally.now().picked.clear();
  for(const p of standing()){if(more>12)break;const me={...p.behind,crouch:true};if(!clear(p,p.behind)||V.C.pocket(me)?.id!==p.id||V.S.talkable(me)?.kind!=='pocket')continue;
    V.dice=0.96;V.press(me);V.step(me,45);more++}
  assert.ok(more>=8);assert.equal(V.tally.now().took,POCKET.cap);assert.equal(V.setil,POCKET.cap);assert.ok(V.says.some(t=>/holding their purses close/.test(t)),V.says);
  assert.equal(V.saved.took,POCKET.cap);
  V.day++;assert.equal(V.tally.now().took,0,'a new day');
  V.end();console.log('ok  pockets: '+had+' setil from behind, felt from the front, the cap holds at '+POCKET.cap);
}
/* ---- children and the staged ---- */
{
  const V=visit(),q=somebody(V);V.weapon={look:'sword',item:{}};
  for(const [id,kind] of [['testboy','boy'],['testgirl','girl'],['testurchin','urchin'],['evman','commoner'],['testactor','commoner']]){
    const me=at(q.behind.x,q.behind.z,null,{crouch:true}),a=life.actor({id,kind,x:me.x,z:me.z-1});aim(me,a.x,a.z);
    show(me.x,me.z);const got=V.C.pocket(me);assert.ok(!got||got.id!==id,'no pocket: '+id);
    const n=V.C.victims.size;V.blow({...me,crouch:false});assert.ok(![...V.C.victims.keys()].includes(id),'no blow lands: '+id);a.remove();
  }
  V.end();assert.equal(busy(),0);console.log('ok  children, the staged and actors are never touched');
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
/* ---- the hunt ---- */
const found=[];
function haunt(kind,pick){
  const c=[];for(let x=LAND.x0;x<LAND.x1;x+=170)for(let z=LAND.z0;z<LAND.z1;z+=170){if(P.shoreAt(x,z)<=-40)continue;fauna.places.around(x,z,found);for(const H of found)if(H.beasts.some(b=>b.kind===kind)&&!c.includes(H))c.push(H);if(c.length>(pick||0))return c[pick||0]}
  assert.fail('no '+kind);
}
// (a leap of more than 30 m wakes the island afresh, as it would in the game: go there in strides)
const walkTo=(x,z)=>{for(let l=Math.hypot(x-eye.x,z-eye.z);l>20;l-=20)show(eye.x+(x-eye.x)*20/l,eye.z+(z-eye.z)*20/l)};
const wake=(H,me)=>{fauna.reset();for(let i=0;i<4;i++)show(me.x,me.z);return fauna.live.get(H.id)};
{
  const H=haunt('deer'),shy=KINDS.deer.shy[0];
  // creeping up
  const wary=crouched=>{fauna.hush=crouched;let L=wake(H,{x:H.x+shy*3,z:H.z});const a=L.beasts.find(a=>a.on),d0=shy*0.75;
    for(let i=0;i<60;i++)show(a.x+d0+(60-i)*0.03,a.z);const r=a.wary;fauna.hush=false;return r};
  assert.ok(wary(false)>0,'a deer minds a walker');assert.ok(!(wary(true)>0),'but not one who creeps');
  console.log('ok  stalking');
}
{
  const V=visit();V.weapon={look:'bow',ranged:true,item:{}};const H=haunt('deer');
  const L=wake(H,{x:H.x+25,z:H.z});let deer=L.beasts.find(a=>a.on&&a.kind==='deer');const i=deer.i;
  for(let k=0;k<12&&!deer.dead;k++){
    let me=null;for(let n=0;n<16;n++){const m=at(deer.x+Math.cos(n*0.4)*7,deer.z+Math.sin(n*0.4)*7,deer);if(clearLine(P,m.x,m.z,deer.x,deer.z)){me=m;break}}
    me=me||at(deer.x+7,deer.z,deer);walkTo(me.x,me.z);V.blow(me,m=>{aim(m,deer.x,deer.z);m.pitch=Math.atan2(deer.y+0.8-(m.y+1.6),Math.hypot(deer.x-m.x,deer.z-m.z))});
  }
  assert.ok(deer.dead,'shot: '+deer.hp);assert.ok(V.arrows>=2);assert.equal(deer.gait.clip,'dead');const lay=[deer.x,deer.z];
  const me=at(deer.x+1,deer.z,deer);walkTo(me.x,me.z);V.step(me,30);assert.deepEqual([deer.x,deer.z],lay,'it lies where it fell');
  V.room=1;V.press(me);assert.ok(deer.on&&!V.pack.length,'no room, it stays');V.room=20;
  assert.equal(V.S.talkable(me)?.kind,'take');V.press(me);assert.deepEqual(V.pack,ANIMALS.deer.goods);assert.ok(!deer.on);assert.equal(V.xp.survival,ANIMALS.deer.xp);
  assert.ok(!wake(H,{x:H.x+25,z:H.z}).beasts.find(a=>a.i===i).on,'no refill the same day');
  V.end();
  const again=visit({saved:V.saved});assert.ok(!wake(H,{x:H.x+25,z:H.z}).beasts.find(a=>a.i===i).on,'nor on coming back');
  again.day++;assert.ok(wake(H,{x:H.x+25,z:H.z}).beasts.find(a=>a.i===i).on,'the next day it does');again.end();
  console.log('ok  shot, taken, and gone for the day');
}
{
  const V=visit();V.weapon={look:'sword',item:{}};const H=haunt('goat'),L=wake(H,{x:H.x+20,z:H.z});const goat=L.beasts.find(a=>a.on&&a.kind==='goat');
  for(let k=0;k<6&&!goat.dead;k++){const me=at(goat.x+1.2,goat.z,goat);walkTo(me.x,me.z);V.blow(me,m=>Object.assign(m,at(goat.x+1.2,goat.z,goat)))}
  assert.ok(goat.dead,'felled');const d=V.last();assert.equal(d.k,'steal','livestock is theft');
  V.end();
  // and nothing else is hurt
  for(const kind of ['horse','dog']){
    const W=visit();W.weapon={look:'sword',item:{}};const h=haunt(kind),l=wake(h,{x:h.x+20,z:h.z}),a=l.beasts.find(a=>a.on&&a.kind===kind);
    if(a){walkTo(a.x+1.2,a.z);W.blow(at(a.x+1.2,a.z,a),m=>Object.assign(m,at(a.x+1.2,a.z,a)));assert.ok(!a.dead&&a.hp===undefined,kind+' is not hurt')}
    W.end();
  }
  console.log('ok  livestock is theft, and other animals are left be');
}
console.log('all good');
