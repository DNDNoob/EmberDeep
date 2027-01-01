// Hunting in Aritor (src/aritor/street/{hunt,quarry}.js), headless, with the real plan, life and society: every animal found (or made) and
// killed, fliers falling, theft, the tied horse, the cart beast, the carriage, the padayipm, the tidewalker, what the ranks do, another player's
// telling, and gone for the day and back the next.   node tools/aritor_hunt_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createSociety} from '../src/aritor/people/society.js';
import {clearLine} from '../src/aritor/people/watch.js';
import {createCrime} from '../src/aritor/street/crime.js';
import {createHunt,drawWait} from '../src/aritor/street/hunt.js';
import {ANIMALS,GOT} from '../src/aritor/street/quarry.js';
import {HUNTING} from '../src/aritor/street/perks.js';
import {createTally,BOW} from '../src/aritor/street/rules.js';
import {GOODS} from '../src/aritor/trade/goods.js';
import {KINDS} from '../src/aritor/fauna/minds.js';
import {HERD_CLIPS} from '../src/aritor/herd.js';
import {PADY_CLIPS} from '../src/aritor/padayipm.js';
import {createCarriageRide} from '../src/aritor/carriage-ride.js';
import {createSeats} from '../src/aritor/sit.js';
import {createWalk} from '../src/aritor/walk.js';
import {lifeParts,poseParts} from '../src/assets/aritor-life.js';
import {mulberry32} from '../src/lib/rng.js';
import {LAND,DAY_MINUTES} from '../src/aritor/config.js';

/* ---- the list: what each gives, and a body that can lie dead ---- */
{
  const has=L=>L.some(c=>c[0]==='dead');
  for(const [kind,A] of Object.entries(ANIMALS)){
    assert.ok(A.hp>0&&(A.xp>0)===!!A.wild,kind);for(const g of [...A.goods,...(A.trophy?[A.trophy]:[])])assert.ok(GOODS[g]&&GOT[g],kind+' '+g);
    if(KINDS[kind])assert.ok(has(KINDS[kind].clips),kind+' can lie dead');
    if(HERD_CLIPS[kind])assert.ok(has(HERD_CLIPS[kind]),kind+' in harness can lie dead');
    const parts=lifeParts(kind,{seed:3,lod:1}),flat=o=>typeof o==='number'?[o]:o&&typeof o==='object'?Object.values(o).flatMap(flat):[];
    assert.ok(flat(poseParts(parts,0,{state:'dead'})).every(Number.isFinite),kind);
  }
  assert.ok(has(PADY_CLIPS));assert.ok(/tidewalker:\[[^\n]*'dead'/.test(readFileSync(new URL('../src/aritor/life.js',import.meta.url),'utf8')));
  for(const k in KINDS)assert.ok(ANIMALS[k]||k==='panther',k+' is in the list');
  assert.equal(drawWait(0),BOW.wait);assert.equal(drawWait(HUNTING.draw),HUNTING.drawWait);assert.ok(HUNTING.drawWait<BOW.wait);
  console.log('ok  '+Object.keys(ANIMALS).length+' kinds, each with its goods and a way to lie');
}

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const book=cityBook(P),DT=1/30,fauna=life.fauna,found=[];
const ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99);
const eye=new THREE.Vector3();let clock=0,hour=4,city=61.6;
const show=(x,z,dt=DT)=>{eye.set(x,ground(x,z)+1.6,z);city+=dt/(DAY_MINUTES*60);P.coaches.set(city,dt,{eye});life.update(dt,clock+=dt,eye,{state:{hour}})};
const run=(x,z,secs)=>{for(let i=0;i<secs/DT;i++)show(x,z)};
const aim=(me,x,z)=>{const l=Math.hypot(x-me.x,z-me.z)||1;me.fx=(x-me.x)/l;me.fz=(z-me.z)/l;me.yaw=Math.atan2(me.fx,-me.fz);return me};
const at=(x,z,to,o={})=>{const me={x,y:ground(x,z),z,fx:0,fz:-1,yaw:0,pitch:0,press:false,crouch:false,...o};return to?aim(me,to.x,to.z):me};
// right on it, whatever height it is at
const on=a=>({x:a.x,y:a.y,z:a.z,fx:0,fz:-1});

function visit({day=100,saved=null,rank=0}={}){
  const V={says:[],deeds:[],day,saved,rank,dice:null,weapon:null,pack:[],room:20,xp:{},trail:[],arrows:0};
  const roll=mulberry32(5),rng=()=>V.dice??roll(),say=t=>{assert.ok(t);V.says.push(t)},snd=()=>{},xp=(id,n)=>V.xp[id]=(V.xp[id]||0)+n;
  V.S=createSociety({P,life,book,saved:null,rng,save:()=>{},say,snd,purse:()=>10,takeGems:()=>true,giveGems:()=>{},setil:()=>0,earn:()=>true,pay:()=>false,today:()=>V.day,name:()=>'Zed',put:()=>{}});
  V.tally=createTally({saved,save:v=>V.saved=JSON.parse(JSON.stringify(v)),today:()=>V.day});
  V.hunt=createHunt({fauna,tally:V.tally,say,snd,gift:g=>(V.pack.push(g),true),room:()=>V.room-V.pack.length,xp,rng,skill:id=>id==='hunting'?V.rank:0,trail:(x,y,z)=>V.trail.push([x,y,z])});
  V.C=createCrime({P,life,book,society:V.S,hunt:V.hunt,tally:V.tally,rng,say,snd,xp,skill:()=>V.rank,view:{arrow:()=>V.arrows++,puff(){},update(){},dispose(){}},weapon:()=>V.weapon});
  V.S.street=V.C;
  V.step=(me,n=1,ctx={})=>{for(let i=0;i<n;i++){show(me.x,me.z);const press=!i&&me.press;V.S.update(DT,{...me,press},{hour});V.C.update(DT,me,{hour,strike:!i&&!!ctx.strike,jumps:0})}};
  V.press=me=>{V.says.length=0;V.step({...me,press:true},2)};
  V.blow=(me,track)=>{for(let i=0;i<48;i++){if(track)track(me);V.step(me,1,{strike:!i})}};
  V.last=()=>V.S.rep.R.deeds.at(-1);
  V.kill=(t,from=on(t.a))=>V.hunt.hit(t,1e4,from);
  V.end=()=>{V.C.dispose();V.S.dispose();show(eye.x,eye.z)};
  return V;
}

/* ---- the haunts ---- */
function haunt(kind){
  if(kind==='skizat')return fauna.places.steads.find(H=>H.id==='tega-stalls');
  for(let x=LAND.x0;x<LAND.x1;x+=170)for(let z=LAND.z0;z<LAND.z1;z+=170){if(P.shoreAt(x,z)<=-40)continue;fauna.places.around(x,z,found);const H=found.find(H=>H.beasts.some(b=>b.kind===kind));if(H)return H}
  assert.fail('no '+kind);
}
const wake=(H,x=H.x+20,z=H.z)=>{fauna.reset();for(let i=0;i<4;i++)show(x,z);return fauna.live.get(H.id)};
// (a leap of more than 30 m wakes the island afresh, as it would in the game: go there in strides)
const walkTo=(x,z)=>{for(let l=Math.hypot(x-eye.x,z-eye.z);l>20;l-=20)show(eye.x+(x-eye.x)*20/l,eye.z+(z-eye.z)*20/l)};
const POOL=['padayipm','tidewalker'];
{
  const V=visit(),done=[];
  for(const kind of Object.keys(ANIMALS)){
    if(POOL.includes(kind))continue;
    const H=haunt(kind),L=wake(H),a=L.beasts.find(a=>a.on&&a.kind===kind);assert.ok(a,kind+' about');
    // (a flier well up)
    if(kind==='dragon'){a.air=true;a.stay=60;a.y=ground(a.x,a.z)+22;a.vx=a.vz=a.vy=0}
    const t=V.hunt.find(H.id+':'+a.i);assert.ok(t&&t.a===a,kind+' can be reached');const up=a.y-ground(a.x,a.z);
    const r=V.kill(t);assert.deepEqual([r.killed,r.kind],[true,kind]);assert.equal(r.wild,!!ANIMALS[kind].wild||kind==='cat'&&H.kind==='street',kind);
    assert.ok(a.dead&&a.gait.clip==='dead',kind);
    if(up>1){show(a.x+15,a.z);assert.ok(a.y>ground(a.x,a.z)+0.3,kind+' takes time to fall')}
    run(a.x+15,a.z,4);assert.ok(Math.abs(a.y-ground(a.x,a.z))<0.35,`${kind} lies on the ground: ${(a.y-ground(a.x,a.z)).toFixed(2)}`);
    const was=[a.x,a.y,a.z];run(a.x+15,a.z,1);assert.deepEqual([a.x,a.y,a.z],was,kind+' lies still');assert.ok(V.tally.now().gone.has(H.id+':'+a.i));
    done.push(kind);
  }
  V.end();console.log('ok  killed where they live: '+done.join(', '));
}

/* ---- creeping up ---- */
{
  const H=haunt('deer'),shy=KINDS.deer.shy[0];
  const wary=hush=>{fauna.hush=hush;const L=wake(H,H.x+shy*3);const a=L.beasts.find(a=>a.on),d0=shy*0.75;let r=0;walkTo(a.x+d0+2,a.z);for(let i=0;i<60;i++){show(a.x+d0+(60-i)*0.03,a.z);r=Math.max(r,a.wary)}fauna.hush=false;return r};
  assert.ok(wary(false)>0,'a deer minds a walker');assert.ok(!(wary(true)>0),'but not one who creeps');assert.ok(!(wary(0.3)>0),'nor one as quiet as that');assert.ok(wary(1)>0);
  console.log('ok  stalking');
}
/* ---- the deer: shot, taken, gone for the day ---- */
{
  const V=visit();V.weapon={look:'bow',ranged:true,item:{}};const H=haunt('deer'),L=wake(H,H.x+25);let deer=L.beasts.find(a=>a.on&&a.kind==='deer');const i=deer.i;
  for(let k=0;k<14&&!deer.dead;k++){
    let me=null;for(let n=0;n<16&&!me;n++){const m=at(deer.x+Math.cos(n*0.4)*7,deer.z+Math.sin(n*0.4)*7,deer);if(clearLine(P,m.x,m.z,deer.x,deer.z))me=m}
    me=me||at(deer.x+7,deer.z,deer);walkTo(me.x,me.z);
    V.blow(me,m=>{aim(m,deer.x,deer.z);m.pitch=Math.atan2(deer.y+0.8-(m.y+1.6),Math.hypot(deer.x-m.x,deer.z-m.z))});
  }
  assert.ok(deer.dead,'shot: '+deer.hp);assert.ok(V.arrows>=2);assert.ok(V.xp.hunting>=ANIMALS.deer.xp);const got=V.xp.hunting;
  const me=at(deer.x+1,deer.z,deer);V.step(me,30);
  V.room=1;V.press(me);assert.ok(deer.on&&!V.pack.length,'no room, it stays');V.room=20;
  assert.equal(V.S.talkable(me)?.kind,'take');V.press(me);assert.deepEqual(V.pack,ANIMALS.deer.goods);assert.ok(!deer.on);
  assert.equal(V.xp.survival,ANIMALS.deer.xp/2);assert.equal(V.xp.hunting,got+ANIMALS.deer.xp/2);assert.ok(V.says.includes('You take a haunch of venison and a deerskin.'),V.says);
  assert.ok(!wake(H,H.x+25).beasts.find(a=>a.i===i).on,'no refill the same day');
  V.end();
  const again=visit({saved:V.saved});assert.ok(!wake(H,H.x+25).beasts.find(a=>a.i===i).on,'nor on coming back');
  again.day++;assert.ok(wake(H,H.x+25).beasts.find(a=>a.i===i).on,'the next day it does');again.end();
  console.log('ok  shot, taken, and gone for the day');
}
/* ---- livestock is theft, and a dog has nothing worth taking ---- */
{
  const V=visit();V.weapon={look:'sword',item:{}};const H=haunt('goat'),L=wake(H);const goat=L.beasts.find(a=>a.on&&a.kind==='goat');
  for(let k=0;k<8&&!goat.dead;k++){const me=at(goat.x+1.2,goat.z,goat);walkTo(me.x,me.z);V.blow(me,m=>Object.assign(m,at(goat.x+1.2,goat.z,goat)))}
  assert.ok(goat.dead,'felled');assert.equal(V.last().k,'steal','livestock is theft');assert.ok(!V.xp.hunting);
  const d=haunt('dog'),l=wake(d),dog=l.beasts.find(a=>a.on&&a.kind==='dog');V.kill(V.hunt.find(d.id+':'+dog.i));
  assert.equal(V.hunt.beside(at(dog.x+0.6,dog.z,dog)),null,'nothing to take');
  V.end();console.log('ok  livestock is theft, and nothing is taken off a dog');
}

/* ---- in harness and at the rail ---- */
const herd=life.herd;
{
  const V=visit(),R=life.streets.rails;let h=null,rail=null;
  for(const r of R){run(r.x+8,r.z,0.2);h=herd.tied.find(h=>h.shown&&h.rail===r);if(h){rail=r;break}}
  assert.ok(h,'a tied horse');const t=V.hunt.find(h.key),hp=ANIMALS.horse.hp;assert.ok(t&&t.a===h);
  V.hunt.hit(t,5,on(h));assert.equal(h.hp,hp-5);run(rail.x+8,rail.z,0.3);assert.equal(h.gait.clip,'toss','it tosses its head');
  assert.equal(V.kill(t).wild,false);run(rail.x+8,rail.z,1);assert.ok(h.dead&&h.shown&&h.gait.clip==='dead');assert.ok(V.hunt.beside(at(h.x+0.8,h.z,h,{y:h.y})));
  const k=h.key;run(rail.x+900,rail.z,0.3);run(rail.x+8,rail.z,0.3);assert.ok(herd.tied.find(q=>q.key===k).dead,'it lies there still');
  V.day++;run(rail.x+8,rail.z,0.3);assert.ok(!herd.tied.find(q=>q.key===k).dead,'and stands there again the next day');
  V.end();console.log('ok  a tied horse');
}
// a place on the ring, for carts and carriages
const ring=s=>{const p=P.coach.at(s);return [p[0]-p[3]*6,p[1]+p[2]*6]};
{
  const V=visit();let b=null,x,z;
  for(let s=0;s<P.coach.length&&!b;s+=150){[x,z]=ring(s);run(x,z,0.4);b=herd.beasts.find(b=>b.on)}
  assert.ok(b,'a beast in harness');x=b.x+9;z=b.z+9;walkTo(x,z);run(x,z,0.5);assert.ok(b.on);
  const key=V.hunt.keyOf({a:b,kind:'bruskav',src:'cart'}),t=V.hunt.find(key);assert.ok(t&&t.a===b);
  V.hunt.hit(t,5,on(b));assert.ok(b.spur>0);const was=b.v;run(x,z,1);assert.ok(b.v>was||Math.hypot(b.x-x,b.z-z)<5,'it hurries');
  V.kill(t);const cart=[b.cx,b.cz];run(x,z,2);assert.ok(b.on&&b.dead&&b.gait.clip==='dead');assert.deepEqual([b.cx,b.cz],cart,'the cart stays');
  assert.equal(b.man?.clip,'stand','the driver is down');assert.ok(!b.man.coach);
  V.take=V.hunt.take(t);assert.deepEqual(V.pack,ANIMALS.bruskav.goods);assert.ok(b.on&&b.taken,'the cart stands there without it');
  run(x+700,z,1);assert.ok(!b.dead,'the slot is used again');V.end();console.log('ok  a cart beast');
}
{
  const V=visit();let m=null,x,z;
  for(const w of life.streets.rides){const px=w.pts[0],pz=w.pts[1];x=px+10;z=pz;run(x,z,1);m=herd.mounts.find(m=>m.on&&m.man);if(m)break}
  assert.ok(m,'a rider');x=m.x+8;z=m.z+8;walkTo(x,z);run(x,z,0.3);const key='rider:'+m.key,t=V.hunt.find(key);assert.ok(t&&t.a===m);
  V.hunt.hit(t,5,on(m));assert.ok(m.hp<ANIMALS.horse.hp);V.kill(t);run(x,z,1);assert.ok(m.on&&m.dead&&m.man.clip==='stand'&&!m.man.coach,'the rider is on foot');
  run(x+900,z,1);run(x,z,1);assert.ok(!herd.mounts.some(q=>q.on&&'rider:'+q.key===key),'and does not ride again today');V.end();console.log('ok  a rider\'s horse');
}
/* ---- a carriage ---- */
{
  const walk=createWalk(P),b={x:0,y:0,z:0,vx:0,vz:0,vy:0},last={x:0,z:0},S={yaw:0},said=[],C=P.coaches;
  const seats=createSeats(P,{walk,afloat:()=>ride.seats()}),ride=createCarriageRide({P,walk,b,last,seats,rides:5,say:t=>said.push(t)});
  const V=visit();let c=null,x,z;
  for(let s=0;s<P.coach.length&&!c;s+=200){[x,z]=ring(s);run(x,z,0.3);c=C.list.find(c=>!c.cart&&c.near&&c.on&&Math.hypot(c.x-x,c.z-z)<40)}
  assert.ok(c,'a carriage');const t=V.hunt.find('coach:'+c.k);assert.ok(t&&t.a===c.beast);
  V.hunt.hit(t,5,on(c.beast));assert.ok(c.spur>0);const lag=c.lag;run(x,z,2);assert.ok(c.lag<lag,'it pulls on ahead of its time');run(x,z,30);
  // somebody aboard is put down
  const stop=()=>{ride.drop();Object.assign(b,{x:c.x-c.fz*2.5,z:c.z+c.fx*2.5,y:c.y})};stop();run(x,z,0.1);
  for(let i=0;i<600&&ride.riding<0;i++){stop();c.v=0;const l=Math.hypot(c.x-b.x,c.z-b.z);ride.carry(S);ride.press((c.x-b.x)/l,(c.z-b.z)/l)}
  assert.equal(ride.riding,c.k,'aboard');V.kill(V.hunt.find('coach:'+c.k));ride.carry(S);assert.equal(ride.riding,-1,'put down');assert.ok(said.some(t=>/beast is down/.test(t)),said);
  const s=c.s;run(c.x+10,c.z,3);assert.equal(c.s,s);assert.ok(c.on&&c.beast.dead&&c.v===0);assert.equal(c.hooves.clip,'dead');assert.equal(ride.aimed((c.x-b.x),(c.z-b.z)),null);
  run(c.x+600,c.z,0.5);assert.ok(!c.on,'drawn off once nobody is by');run(c.x+10,c.z,0.5);assert.ok(!c.on);
  V.day++;run(c.x+10,c.z,0.5);assert.ok(!c.beast.dead,'back to its timetable the next day');V.end();console.log('ok  a carriage');
}

/* ---- padayipms and tidewalkers ---- */
{
  const V=visit();let p=null,x,z;hour=2;
  for(let s=0;s<P.coach.length&&!p;s+=200){[x,z]=ring(s);run(x,z,1);p=life.pady.list.find(p=>p.on&&p.y-ground(p.x,p.z)>2.5)}
  assert.ok(p,'a padayipm up high');x=p.x+8;z=p.z+8;walkTo(x,z);const t=V.hunt.strike(on(p),1);assert.equal(t.a,p);
  const r=V.kill(t);assert.deepEqual([r.killed,r.wild],[true,true]);run(x,z,4);assert.ok(p.on&&p.clip==='dead');assert.ok(Math.abs(p.y-ground(p.x,p.z))<0.3,'off its roof: '+(p.y-ground(p.x,p.z)));
  V.hunt.take(t);assert.deepEqual(V.pack,['pelt']);assert.ok(!p.on);V.end();hour=4;
  console.log('ok  a padayipm falls and is taken');
}
{
  const V=visit(),door=P.place('door');let c=null,x,z;
  for(let dx=-900;dx<=900&&!c;dx+=60)for(let dz=-400;dz<=80&&!c;dz+=20){x=door.x+dx;z=door.z+dz;if(Math.abs(P.shoreAt(x,z))>8)continue;run(x,z,0.2);c=life.lists.tides.find(c=>c.on&&Math.hypot(c.x-x,c.z-z)<25)}
  assert.ok(c,'a tidewalker');const t=V.hunt.strike(on(c),0.5);assert.equal(t.a,c);V.kill(t);run(x,z,1);assert.ok(c.on&&c.dead);
  V.hunt.take(t);assert.deepEqual(V.pack,['tidewalkers']);V.end();console.log('ok  a tidewalker');
}

/* ---- what the ranks do ---- */
{
  const H=haunt('deer'),fresh=()=>{const L=wake(H),a=L.beasts.find(a=>a.on&&a.kind==='deer');return {L,a,key:H.id+':'+a.i}};
  const harm=(rank,wary)=>{const V=visit({rank}),{a,key}=fresh();a.wary=wary;a.v=0;V.hunt.hit(V.hunt.find(key),10,on(a));const d=ANIMALS.deer.hp-a.hp;V.end();return d};
  assert.equal(harm(0,0),10);assert.ok(Math.abs(harm(2,0)-10*(1+2*HUNTING.dmg))<1e-9);
  assert.ok(Math.abs(harm(3,0)-20*(1+3*HUNTING.dmg))<1e-9,'twice as hard unnoticed');assert.ok(Math.abs(harm(3,2)-10*(1+3*HUNTING.dmg))<1e-9,'not once it has noticed');
  for(const rank of [0,1]){const V=visit({rank}),{a,key}=fresh();V.hunt.hit(V.hunt.find(key),1,at(a.x+3,a.z));run(a.x+60,a.z,5);
    if(rank){assert.ok(V.trail.length>=3,'a trail: '+V.trail.length);const [p,q]=V.trail;assert.ok(Math.hypot(p[0]-q[0],p[2]-q[2])>=1.19)}else assert.equal(V.trail.length,0);
    const n=V.trail.length;run(a.x,a.z+30,45);const m=V.trail.length;run(a.x,a.z+30,5);assert.equal(V.trail.length,m,'it ends');assert.ok(m>=n);V.end()}
  // a clean long shot teaches more; a second hide, and a trophy
  const take=(rank,dice)=>{const V=visit({rank}),{a,key}=fresh();V.dice=dice;V.hunt.hit(V.hunt.find(key),1e4,at(a.x+20,a.z));const k=V.xp.hunting;run(a.x+10,a.z,1);V.hunt.take(V.hunt.find(key));const out={pack:V.pack,k};V.end();return out};
  assert.equal(take(0,0).k,ANIMALS.deer.xp*2);assert.deepEqual(take(0,0).pack,['venison','deerskin']);assert.deepEqual(take(2,0).pack,['venison','deerskin','deerskin']);
  assert.deepEqual(take(2,0.99).pack,['venison','deerskin']);assert.deepEqual(take(5,0).pack,['venison','deerskin','deerskin','antlers']);
  console.log('ok  the ranks: harm, the unwary, the trail, the second hide and the trophy');
}
/* ---- as another player tells it ---- */
{
  const V=visit();run(eye.x,eye.z,0.2);
  for(const kind of ['deer','horse','tidewalker','padayipm']){
    const key=kind+'#other.1',x=eye.x+3,z=eye.z;V.hunt.apply(key,{x,z,y:ground(x,z),yaw:1,hp:0,dead:true,kind});
    const t=V.hunt.find(key);assert.ok(t&&t.a.dead,kind+' stands in');run(x+4,z,0.5);assert.ok(t.a.on&&t.a.dead&&Math.hypot(t.a.x-x,t.a.z-z)<0.1);
    V.hunt.apply(key,{gone:true,kind});assert.equal(V.hunt.find(key),null);V.hunt.apply(key,{x,z,dead:true,kind});assert.equal(V.hunt.find(key),null,'and stays gone');
  }
  V.hunt.apply('nonsense',{x:0,z:0,kind:'__proto__'});V.hunt.apply('x#1',{x:NaN,z:0,kind:'deer'});assert.equal(fauna.guests.size,0);
  V.hunt.apply('deer#other.2',{x:eye.x,z:eye.z,kind:'deer',hp:3});assert.equal(fauna.guests.size,1);V.end();assert.equal(fauna.guests.size,0);assert.equal(fauna.tick,null);
  console.log('ok  told by another player');
}
console.log('all good');
