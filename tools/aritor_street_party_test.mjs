// The street and the hunt in a party (src/aritor/street/party.js), headless: two worlds of one plan, each with its own life, book, society, hand
// and hunt, joined by a wire that carries JSON a step late. What one does, the other sees: acts, arrows and blood, those in hand (the same
// somebody, never two), a friend's blow on them and whose deed it is, pockets once, the empty places, the animals; junk; a friend who goes;
// two who take hold of the same somebody; and how much it says.   node tools/aritor_street_party_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createSociety} from '../src/aritor/people/society.js';
import {clearLine} from '../src/aritor/people/watch.js';
import {createCrime} from '../src/aritor/street/crime.js';
import {createHunt} from '../src/aritor/street/hunt.js';
import {createStreetParty} from '../src/aritor/street/party.js';
import {createTally,untouchable,deathOdds} from '../src/aritor/street/rules.js';
import {mulberry32} from '../src/lib/rng.js';

const DT=1/30,mat=()=>new THREE.MeshBasicMaterial();
let clock=0,linked=true;const wire=[],sent=[];
async function world(id,walk=0){
  const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);
  const life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
  const book=cityBook(P),ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99),eye=new THREE.Vector3();
  const W={id,P,life,book,ground,me:{x:0,y:0,z:0,fx:0,fz:-1,yaw:0,pitch:0,press:false,crouch:false},weapon:null,dice:null,day:100,says:[],sounds:[],arrows:[],puffs:[],xp:{},pack:[],saved:null,gore:true,hour:0,setil:0};
  W.show=()=>{eye.set(W.me.x,W.me.y+1.6,W.me.z);life.update(DT,clock,eye,{state:{hour:W.hour}})};
  const roll=mulberry32(id==='a'?5:11),rng=()=>W.dice??roll(),say=t=>W.says.push(t),snd=n=>W.sounds.push(n),xp=(k,n)=>W.xp[k]=(W.xp[k]||0)+n;
  W.S=createSociety({P,life,book,saved:null,rng,save:()=>{},say,snd,purse:()=>10,takeGems:()=>true,giveGems:()=>{},setil:()=>W.setil,earn:n=>(W.setil+=n,true),pay:()=>true,today:()=>W.day,name:()=>id,put:()=>{}});
  W.tally=createTally({save:v=>W.saved=JSON.parse(JSON.stringify(v)),today:()=>W.day});
  W.H=createHunt({fauna:life.fauna,tally:W.tally,say,snd,gift:g=>(W.pack.push(g),true),room:()=>20-W.pack.length,xp});
  const view={arrow:(a,b,s,stays)=>W.arrows.push({a,b,stays}),puff:(x,y,z,blood)=>W.puffs.push({x,y,z,blood}),update(){},dispose(){}};
  W.C=createCrime({P,life,book,society:W.S,hunt:W.H,tally:W.tally,rng,say,snd,xp,view,gore:()=>W.gore,gift:g=>(W.pack.push(g),true),earn:n=>(W.setil+=n,true),setil:()=>W.setil,pay:()=>true,put:()=>{},weapon:()=>W.weapon});
  W.S.street=W.C;
  W.party=createStreetParty({life,hunt:W.H,crime:W.C,watch:W.S.watch,view,snd,say,gore:()=>W.gore,id,me:()=>W.me,now:()=>clock+1000,
    peers:()=>linked?worlds.filter(o=>o!==W).map(o=>({id:o.id,x:o.me.x,y:o.me.y,z:o.me.z,yaw:o.me.yaw})):[],
    send:m=>{const text=JSON.stringify(m);assert.ok(text.length<4000,'too long for the room: '+m.op+' '+text.length);sent.push({from:id,at:clock,n:text.length+90,op:m.op});wire.push({from:id,m:JSON.parse(text)})}});
  for(let i=0;i<walk;i++){clock+=DT;W.show()}
  return W;
}
const worlds=[];
worlds.push(await world('a'));worlds.push(await world('b',600));const [A,B]=worlds;
// a frame of both; what is said arrives at the end of it
function step(n=1,press={}){
  for(let i=0;i<n;i++){
    clock+=DT;
    for(const W of worlds){W.show();const p=W.me.press&&!i;W.S.update(DT,{...W.me,press:p},{hour:0});W.C.update(DT,W.me,{hour:0,strike:!i&&press[W.id]===true,jumps:0});W.party.update(DT)}
    for(const q of wire.splice(0))if(linked)for(const W of worlds)if(W.id!==q.from)W.party.recv(q.from,q.m);
  }
}
const aim=(me,x,z)=>{const l=Math.hypot(x-me.x,z-me.z)||1;me.fx=(x-me.x)/l;me.fz=(z-me.z)/l;me.yaw=Math.atan2(me.fx,-me.fz);return me};
const put=(W,x,z,to)=>{Object.assign(W.me,{x,z,y:W.ground(x,z),press:false,crouch:false,pitch:0});if(to)aim(W.me,to.x,to.z);return W.me};
// a blow, seen through to its end
const blow=(W,track)=>{for(let i=0;i<48;i++){if(track)aim(W.me,track().x,track().z);step(1,i?{}:{[W.id]:true})}};
const near=(W,id,x,z,r=6)=>W.life.near(x,z,r).filter(o=>o.id===id);
const acted=(W,who,n=60)=>{for(let i=0;i<n;i++){const q=W.party.actOf(who);if(q)return q;step()}return null};

// people who stand somewhere in A's street, grown, with room behind them
const spots=A.P.props.flat().filter(p=>p&&p.kind==='spot'),idAt=p=>`at${p.x.toFixed(1)},${p.z.toFixed(1)}`,used=new Set();
function somebody({act=p=>p.act!=='keep'&&p.act!=='play'}={}){
  for(const p of spots){
    const id=idAt(p);if(used.has(id)||!A.book.at[id]||A.book.people[A.book.at[id]]?.kind==='child'||!act(p))continue;
    put(A,p.x,p.z);step(2);const o=A.life.near(p.x,p.z,3).find(q=>q.id===id);if(!o||A.life.own(id)!=='fixed'||untouchable(o)||o.faction)continue;
    const where=k=>({x:o.x-Math.sin(o.yaw)*k,z:o.z-Math.cos(o.yaw)*k});
    if(![-1,1.2].every(k=>clearLine(A.P,where(k).x,where(k).z,o.x,o.z)&&!A.P.storeAt?.(where(k).x,where(k).z)&&!A.P.homeAt?.(where(k).x,where(k).z)))continue;
    used.add(id);return {id,o,where,key:A.book.at[id]};
  }
  assert.fail('nobody to be had');
}
// put a behind them and b to the far side, both looking at them
function meet(q){const a=q.where(-1),b=q.where(1.2);put(A,a.x,a.z,q.o);put(B,b.x,b.z,q.o);step(10)}
const settle=()=>{for(const W of worlds){W.C.clear();W.S.watch.stop()}step(Math.round(6/DT))};

/* ---- what one's own body does, arrows, blood ---- */
{
  put(A,0,0);put(B,3,0);step(5);
  A.weapon=null;step(1,{a:true});let q=acted(B,'a');assert.equal(q?.act,'punch');assert.equal(q.arm,null);step(40);assert.equal(B.party.actOf('a'),null,'and done');
  for(const [look,act,arm] of [['sword','cut','sword'],['warhammer','cut','warhammer'],['battlespear','swing','battlespear'],['bow','shoot','bow']]){
    step(60);A.weapon={look,ranged:look==='bow',item:{}};B.sounds.length=0;step(1,{a:true});q=acted(B,'a');assert.equal(q?.act,act,look);assert.equal(q.arm,arm);assert.ok(Number.isFinite(q.at));assert.ok(B.sounds.length,'heard: '+look);
  }
  step(60);assert.ok(B.arrows.length===1&&A.arrows.length===1,'the arrow is seen');
  A.C.act({kind:'pocket',o:{id:'nobody',body:''}},A.me,0);assert.equal(acted(B,'a')?.act,'pocket');
  step(80);A.me.crouched=true;step(60);q=B.party.actOf('a');assert.ok(q?.creep&&q.act==='crouch','creeping is seen');A.me.crouched=false;step(8);assert.equal(B.party.actOf('a'),null,'and standing up again');
  console.log('ok  acts, weapons, creeping and arrows are seen by the other');
}
/* ---- those in hand: the same somebody, never two ---- */
{
  settle();A.weapon={look:'warhammer',item:{}};A.dice=0.99;const g=somebody();meet(g);
  blow(A);const v=A.C.victims.get(g.id);assert.ok(v?.a,'in hand');step(30);
  const there=()=>near(B,g.id,v.a.x,v.a.z);assert.equal(there().length,1,'one of them, not two');assert.equal(B.life.own(g.id),null,'their own is held back');
  const s=there()[0];assert.ok(Math.hypot(s.x-v.a.x,s.z-v.a.z)<1.5,'where they are: '+Math.hypot(s.x-v.a.x,s.z-v.a.z));
  assert.equal(s.body,String(v.a.folk.from[0]),'the same face');
  assert.ok(A.puffs.some(p=>p.blood)&&B.puffs.some(p=>p.blood),'blood for those who have it on');
  B.gore=false;B.puffs.length=0;step(60);blow(A,()=>v.a);assert.ok(B.puffs.length&&B.puffs.every(p=>!p.blood),'and none for those who have it off');B.gore=true;
  A.C.clear();step(Math.round(6/DT));assert.equal(B.life.near(g.o.x,g.o.z,80).filter(o=>o.id===g.id).length,1);assert.equal(B.life.own(g.id),'fixed','and theirs again after');
  console.log('ok  somebody in hand is the same somebody to both');
}
/* ---- a friend's blow, pocket, search; the dead ---- */
let slain;
{
  settle();A.weapon={look:'warhammer',item:{}};A.dice=0.99;const g=somebody();meet(g);
  blow(A);const v=A.C.victims.get(g.id);assert.ok(v?.a);step(40);
  const theirs=()=>near(B,g.id,v.a.x,v.a.z)[0];
  // b finishes what a began
  B.weapon={look:'sword',item:{}};A.dice=deathOdds('sword')-0.01;const deeds=B.S.rep.R.deeds.length,mine=A.S.rep.R.deeds.length;
  for(let i=0;i<8&&v.state!=='dead';i++){const s=theirs();assert.ok(s,'standing in');const d=Math.hypot(B.me.x-s.x,B.me.z-s.z);if(d>1.6||!clearLine(B.P,B.me.x,B.me.z,s.x,s.z))put(B,s.x+(B.me.x-s.x)/d,s.z+(B.me.z-s.z)/d,s);
    blow(B,()=>theirs()||s)}
  assert.equal(v.state,'dead','a friend can kill them');step(20);
  assert.ok(B.says.includes('They are dead.'));const kill=B.S.rep.R.deeds.slice(deeds).filter(d=>d.k==='kill');assert.equal(kill.length,1,'and it is their deed');
  assert.ok(!A.S.rep.R.deeds.slice(mine).some(d=>d.k==='kill'),'not ours');assert.equal(B.saved.dead[g.key].n,1);assert.ok(!A.saved?.dead?.[g.key],'nothing of it in our save');
  assert.ok(A.C.dead(g.key)&&B.C.dead(g.key),'the place is empty for both');
  // searched once between them
  const lie=theirs();assert.ok(lie);const beside=put(B,lie.x+0.8,lie.z,lie);const found=B.C.beside(beside);assert.equal(found?.kind,'search','a friend may search them');
  B.C.act(found,B.me,0);step(10);assert.ok(A.tally.now().picked.size,'and nobody does it twice');assert.equal(A.C.beside(put(A,v.a.x+0.8,v.a.z,v.a)),null);
  slain={g};console.log('ok  a friend strikes, kills and searches: the deed is theirs, the place empty for both');
}
{
  settle();const {g}=slain;put(A,g.o.x+60,g.o.z);put(B,g.o.x+60,g.o.z+2);step(10);put(A,g.o.x,g.o.z);put(B,g.o.x+2,g.o.z);step(5);
  for(const W of worlds)assert.equal(near(W,g.id,g.o.x,g.o.z).length,0,'nobody stands there: '+W.id);
  // a pocket of somebody a friend has, and only once
  B.weapon=null;A.weapon=null;A.dice=0.99;B.dice=0.99;const h=somebody();meet(h);A.weapon={look:'sword',item:{}};
  A.C.act({kind:'pocket',o:h.o},put(A,h.where(-1).x,h.where(-1).z,h.o),0);A.me.crouch=true;step(60);
  assert.ok(B.tally.now().picked.has(h.id),'a picked pocket is known');assert.equal(B.C.pocket({...put(B,h.where(-1).x,h.where(-1).z,h.o),crouch:true})?.id===h.id,false);
  console.log('ok  the empty places and picked pockets are shared');
}
/* ---- fighting back, and a cry ---- */
{
  settle();A.weapon=null;A.dice=0.5;let g,v;
  for(let i=0;i<40&&v?.state!=='fight';i++){settle();g=somebody();meet(g);B.says.length=0;blow(A);v=A.C.victims.get(g.id)}
  assert.equal(v?.state,'fight','somebody fights back');assert.ok(B.says.includes('Ah! Get away from me!'),'the cry is heard: '+B.says);
  const seen=new Set();let punched=false;for(let i=0;i<150;i++){step();const q=B.party.actOf('a');if(q)seen.add(q.act);const s=near(B,g.id,v.a.x,v.a.z)[0];if(s&&[...[B.life.near(s.x,s.z,0.1)]].length&&v.a.clip==='punch')punched=true}
  assert.ok(punched&&seen.has('struck'),'and the blows they land are seen: '+[...seen]);
  put(B,A.me.x+200,A.me.z);B.says.length=0;step(30);assert.equal(B.says.length,0);
  console.log('ok  a fight and a cry are seen and heard');
}
/* ---- two who take hold of the same somebody ---- */
{
  settle();A.dice=B.dice=0.99;A.weapon=B.weapon={look:'warhammer',item:{}};const g=somebody();meet(g);
  assert.ok(A.life.own(g.id)&&B.life.own(g.id));
  // both blows before either has heard of the other's
  const held=()=>[A,B].filter(W=>W.C.victims.get(g.id)?.a);linked=false;for(let i=0;i<20;i++)step(1,i?{}:{a:true});const t=clock;for(let i=0;i<48;i++)step(1,i===3?{b:true}:{});
  assert.equal(held().length,2,'each on their own, unheard');linked=true;step(30);assert.deepEqual(held().map(W=>W.id),['a'],'the first keeps them');
  assert.equal(near(B,g.id,g.o.x,g.o.z,12).length,1);
  console.log('ok  never two owners ('+(clock-t).toFixed(1)+' s apart)');
}
/* ---- the animals ---- */
{
  settle();const F=A.life.fauna;let H=null;
  for(const W of worlds)W.weapon={look:'bow',ranged:true,item:{}};
  const places=[...new Set(A.P.places.filter(p=>Number.isFinite(p.x)).map(p=>p))];
  for(const p of places){put(A,p.x,p.z);put(B,p.x+4,p.z);step(40);H=[...F.live.values()].find(L=>!['tree','roost','stall','street'].includes(L.haunt.kind)&&L.beasts.filter(a=>a.on&&['goat','horse','deer','pig','bruskav','donkey'].includes(a.kind)).length>2&&Math.hypot(L.haunt.x-p.x,L.haunt.z-p.z)<90);if(H)break}
  assert.ok(H,'a herd');const hid=H.haunt.id;put(A,H.haunt.x+30,H.haunt.z);put(B,H.haunt.x+34,H.haunt.z);step(240);
  const mine=()=>F.live.get(hid),theirs=()=>B.life.fauna.live.get(hid);
  assert.ok(mine()&&theirs(),'awake for both');assert.ok(theirs().told>0&&!(mine().told>0),'the smaller id leads');
  const gap=()=>Math.max(...mine().beasts.filter(a=>a.on&&!a.dead).map(a=>{const b=theirs().beasts.find(q=>q.i===a.i);return b?.on?Math.hypot(a.x-b.x,a.z-b.z):0}));
  let worst=0;for(let i=0;i<6;i++){step(30);worst=Math.max(worst,gap())}assert.ok(worst<2.5,'the same animals in the same places: '+worst);
  // the follower's arrows go to the leader
  const a=mine().beasts.find(q=>q.on&&!q.dead),b=theirs().beasts.find(q=>q.i===a.i),key=hid+':'+a.i;
  for(let i=0;i<30&&!a.dead;i++){B.H.hit(B.H.find(key),60,B.me);step(6)}
  assert.ok(a.dead,'felled by the follower');step(30);assert.ok(b.dead,'and down for both');
  assert.ok(B.tally.now().gone.has(key));
  B.H.take(B.H.find(key));step(10);assert.ok(B.pack.length||!a.on,'taken');if(B.pack.length){assert.ok(!a.on||a.taken,'and gone for both');assert.equal(A.H.find(key),null)}
  console.log('ok  one herd for both: '+mine().beasts.length+' '+a.kind+', within '+worst.toFixed(2)+' m');
}
{
  settle();put(A,0,0);let t=null;
  for(const p of A.P.places){put(A,p.x,p.z);put(B,p.x+3,p.z);step(20);const W=A.life.fauna.wild,c=W.herd.tied.find(a=>a.shown&&!a.taken&&!a.dead&&Math.hypot(a.x-p.x,a.z-p.z)<60);if(c){t=c;break}}
  assert.ok(t,'a tied horse');put(A,t.x+5,t.z);put(B,t.x+6,t.z);step(30);
  const q=A.H.find(t.key),r=()=>B.H.find(t.key);assert.ok(q&&r(),'in both streets');A.H.hit(q,20,A.me);step(20);assert.equal(r().a.hp,Math.round(t.hp*10)/10,'hurt for both');
  for(let i=0;i<20&&!t.dead;i++)A.H.hit(q,60,A.me);step(30);assert.ok(r().a.dead&&B.tally.now().gone.has(t.key),'down for both');
  console.log('ok  a beast on its own is hurt and down for both');
}
/* ---- junk ---- */
{
  const junk=[null,1,'x',[],{},{op:1},{op:'folk'},{op:'folk',list:{}},{op:'folk',list:Array(99).fill({})},{op:'folk',list:[null,{id:'x',c:1,x:1e99,z:0,yaw:0,clip:'a',state:''},{id:'at1,1',c:0,x:1,z:1,yaw:0,clip:'stand',state:'',k:'dragon',f:[1,'a','b','nobody',0,1]},{id:'walk1',c:0,x:1,z:1,yaw:0,clip:'stand',state:'',k:'townsman',f:[1,'zz','zz','weaver',0,1]},{id:'<b>',c:0,x:0,z:0,yaw:0,clip:'x',state:''}]},
    {op:'act'},{op:'act',act:'__proto__'},{op:'act',act:'constructor'},{op:'act',act:'sword',arm:'constructor'},{op:'arrow',from:[1],to:2},{op:'arrow',from:[0,0,0],to:[9e9,0,0]},{op:'puff',x:'1'},{op:'cry',text:'<img>',x:0,z:0},{op:'cry',text:'y'.repeat(200),x:0,z:0},
    {op:'hit',to:'b',id:'toString',dmg:5,arm:'sword'},{op:'hit',to:'b',id:'at1,1',dmg:NaN,arm:'x'},{op:'hitdone',to:'b',id:{}},{op:'picked',key:5},{op:'picked',key:'<x>'},{op:'taken',key:[]},{op:'dead',list:5},{op:'dead',list:[['k',-1,1],['<',100,1],[1,2,3],null,['k',100,1e9]]},
    {op:'herd',h:{},list:[]},{op:'herd',h:'nowhere',list:[[0,0,0,0,'walk',0]]},{op:'was',key:'k',s:{kind:'constructor'}},{op:'was',key:'k#1',s:{x:0,y:0,z:0,yaw:0,hp:1,dead:false,kind:'nothing'}},{op:'beast',to:'b',key:'x',dmg:1,from:[0]},{op:'beasthit',to:'b',key:'x',killed:true,xp:1e9},{op:'zzz'}];
  const before_=[B.C.victims.size,B.tally.now().picked.size,B.says.length,JSON.stringify(B.xp)];
  for(const m of junk){B.party.recv('a',m);B.party.recv('nobody',m)}
  step(90);assert.deepEqual([B.C.victims.size,B.tally.now().picked.size,B.says.length,JSON.stringify(B.xp)],before_);assert.equal(B.party.actOf('a'),null);assert.equal(B.C.dead('k'),false);
  console.log('ok  '+junk.length+' kinds of nonsense change nothing');
}
/* ---- how much it says, and a friend who goes ---- */
{
  settle();A.weapon={look:'warhammer',item:{}};B.weapon={look:'sword',item:{}};A.dice=B.dice=0.99;
  const g=somebody({act:p=>p.act!=='keep'&&p.act!=='play'});meet(g);sent.length=0;const t=clock;
  for(let i=0;i<10;i++){const v=A.C.victims.get(g.id);if(v?.a){const d=Math.hypot(A.me.x-v.a.x,A.me.z-v.a.z)||1;put(A,v.a.x+(A.me.x-v.a.x)/d*1.2,v.a.z+(A.me.z-v.a.z)/d*1.2,v.a)}blow(A,v?.a?()=>v.a:null)}
  const secs=clock-t,by={};for(const m of sent)by[m.op]=(by[m.op]||0)+m.n;
  const rate=Math.max(...['a','b'].map(w=>sent.filter(m=>m.from===w).reduce((n,m)=>n+m.n,0)/secs));
  assert.ok(rate<8192,'bytes a second: '+rate);
  assert.ok(A.C.victims.size,'still in hand');const ids=[...A.C.victims.keys()];step(5);
  const stood=()=>ids.filter(i=>B.life.own(i)===null&&B.life.near(g.o.x,g.o.z,60).some(o=>o.id===i)).length;
  assert.ok(stood()>0);linked=false;step(3);assert.equal(stood(),0,'all theirs is let go');
  for(const i of ids)assert.ok(B.life.near(g.o.x,g.o.z,60).filter(o=>o.id===i).length<=1);
  sent.length=0;settle();step(1,{a:true});step(60);assert.equal(sent.length,0,'nothing is said to nobody');
  console.log('ok  '+Math.round(rate)+' bytes a second in a fight ('+Object.entries(by).map(([k,n])=>k+' '+Math.round(n/secs)).join(', ')+'); a friend who goes leaves nothing behind');
}
for(const W of worlds){W.party.dispose();W.C.dispose();W.S.dispose()}
console.log('all good');
