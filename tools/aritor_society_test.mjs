// Gossip and reputation at work in Aritor, headless, with the real plan, life and street events: talking, refusal, alms, taking from a stall
// (seen and unseen), the children's ball, the law (posters, chase, catch, fine), news, saving, spectators, and borrowed guards.
//   node tools/aritor_society_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {createEvents} from '../src/aritor/events/index.js';
import {bestRoute,along,routeLen,freeAt} from '../src/aritor/events/kit.js';
import {storeQueries} from '../src/aritor/stores.js';
import {cityBook,savedBook} from '../src/aritor/people/book.js';
import {writePerson,join} from '../src/aritor/people/made.js';
import {createSociety,ALMS_MOST,GOSSIP_ROUND} from '../src/aritor/people/society.js';
import {createPosters,POSTER_NEAR} from '../src/aritor/people/posters.js';
import {coinWords} from '../src/aritor/trade/coins.js';
import {PACE,WATCH,clearLine} from '../src/aritor/people/watch.js';
import {MOVE,scaleFor} from '../src/movement.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const book=cityBook(P),DT=1/30;
const ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99);
const eye=new THREE.Vector3();let clock=0,hour=0;
const show=(x,z,dt=DT)=>{eye.set(x,ground(x,z)+1.6,z);life.update(dt,clock+=dt,eye,{state:{hour}})};
const at=(x,z,to,o={})=>{let fx=0,fz=-1;if(to){const l=Math.hypot(to.x-x,to.z-z)||1;fx=(to.x-x)/l;fz=(to.z-z)/l}return {x,y:ground(x,z),z,fx,fz,yaw:Math.atan2(fx,-fz),press:false,crouch:false,...o}};
const spots=P.props.flat().filter(p=>p&&p.kind==='spot'),idAt=p=>`at${p.x.toFixed(1)},${p.z.toFixed(1)}`;
const actors=()=>life.near(0,0,1e5).filter(o=>/^(ev|test)/.test(o.id)).length;

// one player, one society
function visit({saved=null,gems=10,setil=0,purse=true,day=100,posters=true,word=null,speech=null,onHeard}={}){
  const V={says:[],sounds:[],saves:[],gems,setil,day,dice:null,put:null};const roll=mulberry32(5);
  const canvas=()=>({width:0,height:0,getContext:()=>({fillRect(){},drawImage(){}})});
  V.posters=posters?createPosters({P,materials:{solid:new THREE.ShaderMaterial({uniforms:{uSign:{value:null}}})},scene:new THREE.Scene(),document:{createElement:canvas},draw:()=>{}}):null;
  V.S=createSociety({P,life,book,saved,rng:()=>V.dice??roll(),save:v=>V.saves.push(JSON.stringify(v)),say:(t,s)=>{assert.ok(t&&s>=2.5,'a line stays up: '+t);V.says.push(t)},snd:n=>V.sounds.push(n),
    purse:()=>V.gems,takeGems:n=>V.gems>=n&&(V.gems-=n,true),giveGems:n=>V.gems+=n,
    ...(purse?{setil:()=>V.setil,earn:n=>(V.setil+=n,true),pay:n=>V.setil>=n&&(V.setil-=n,true)}:{}),today:()=>V.day,name:()=>'Zed',put:(x,z,yaw)=>V.put={x,z,yaw},posters:V.posters,word,speech,onHeard});
  V.step=(me,n=1,ctx={})=>{for(let i=0;i<n;i++){show(me.x,me.z);V.S.update(DT,i?{...me,press:false}:me,{hour,...ctx})}};
  // what is said, in captions and in the reply list's panel
  const panel=()=>{const L=V.S.list;return L.id&&L.line?L.name+(L.sub?', '+L.sub:'')+': '+L.line:''};
  V.press=(me,ctx)=>{V.says.length=0;V.step({...me,press:true},2,ctx);return [...V.says,panel()].filter(Boolean).join(' | ')};
  // one row of the list chosen: 'news', 'about' or 'who'; '' when it has nothing left to give
  V.ask=key=>{const L=V.S.list,i=L.rows().findIndex(r=>r.key===key);if(i<0)return '';V.says.length=0;L.choose(i);return [...V.says,panel()].filter(Boolean).join(' | ')};
  V.data=()=>JSON.parse(V.saves.at(-1));
  V.end=()=>V.S.dispose();
  return V;
}
// a shopkeeper who is there, and where a customer stands
function keeper(skip=0){
  for(const p of spots){if(p.act!=='keep'||!p.store)continue;const id=book.at[idAt(p)];if(!id)continue;
    const [x,z]=toWorld(p,0,-1.4);if(skip--)continue;show(x,z);
    const o=life.near(x,z,3).find(q=>q.id===idAt(p));if(o){return {id,life:o.id,o,me:at(x,z,o)}}skip=0}
  assert.fail('no shopkeeper found');
}

/* ---- the town knows who is who ---- */
{
  const k=keeper(),V=visit();
  assert.equal(life.near(k.me.x,k.me.z,3).find(o=>o.id===k.life).person,k.id,'near() says who it is');
  const q=V.S.talkable(k.me);assert.equal(q.kind,'talk');assert.equal(q.o.person,k.id);
  const heard=[V.press(k.me)];assert.equal(V.S.list.id,k.id,'the reply list opens');
  for(const key of ['about','news','news','who','who'])heard.push(V.ask(key));
  assert.ok(heard[0].includes(book.people[k.id].short),'first: who they are');assert.ok(heard[0].includes(book.people[k.id].role),'and what');
  assert.ok(new Set(heard.filter(Boolean)).size>=3,'and goes on: '+heard.join(' / '));
  assert.equal(V.data().gossip.met[k.id],1,'met once a visit');assert.ok(savedBook(V.data().book).people[k.id],'the save keeps them');
  // walking away starts over
  V.step(at(k.me.x+30,k.me.z),3);assert.ok(V.press(k.me).includes(book.people[k.id].short));assert.equal(V.data().gossip.met[k.id],1);
  console.log('  talk ok:',heard.slice(0,3).join(' / ').slice(0,200));
  V.end();
}
/* ---- and the priest by the Public Square ---- */
{
  const p=spots.find(p=>p.seat==='priest');assert.ok(p,'a seat for the priest');const V=visit(),[x,z]=toWorld(p,0,-1.4);show(x,z);
  const o=life.near(p.x,p.z,3).find(q=>q.id===idAt(p));assert.ok(o,'the priest is there');assert.equal(o.kind,'priest');
  const me=at(x,z,o),q=V.S.talkable(me);assert.equal(q?.o.person,'priest');const said=V.press(me);
  assert.ok(said.includes(book.people.priest.name.split(' ')[0]),said);console.log('  priest ok:',said);V.end();
}
/* ---- the hated get nothing ---- */
{
  const k=keeper(),V=visit();for(let i=0;i<6;i++)V.S.deed({kind:'kill',to:'captain',witnesses:['captain','post0','post1','post2','post3','post4']});
  assert.ok(V.S.rep.score('crawler')<=-60&&V.S.rep.wanted('crawler')===3);
  const a=V.press(k.me),b=V.press(k.me);assert.ok(a&&b);assert.equal(V.S.list.id,'','no list for them');assert.ok(!a.includes(book.people[k.id].role),'no introductions');assert.ok(!V.data().gossip.met[k.id]);
  console.log('  refusal ok:',a);V.end();
}
/* ---- alms ---- */
{
  const k=keeper(),V=visit({gems:1});
  const beg=(i,dx)=>{const x=k.me.x+dx,z=k.me.z;const a=life.actor({id:'testpoor'+i,kind:'pauper',x,z});return a};
  const a=beg(1,0.2);a.x=k.me.x+k.me.fx*1.0;a.z=k.me.z+k.me.fz*1.0;const me=at(k.me.x,k.me.z,a);
  assert.equal(V.S.talkable(me).kind,'alms');const said=V.press(me);assert.equal(V.gems,0);assert.ok(/gem/.test(said),said);
  assert.equal(V.S.rep.R.deeds.at(-1).k,'charity');assert.ok(V.S.rep.score('crawler')>0,'charity raises it');
  assert.notEqual(V.S.talkable(me)?.kind,'alms','once a person');
  a.remove();const b=beg(2,0);b.x=a.x;b.z=a.z;assert.equal(V.S.talkable(me)?.kind,'talk','an empty purse: a word instead');const none=V.press(me);assert.ok(/: "/.test(none),none);assert.equal(V.S.rep.R.deeds.length,1);b.remove();
  console.log('  alms ok');V.end();
}
/* ---- the stalls ---- */
function stalls(){
  const out=[];
  for(const p of P.props.flat()){if(!p||p.kind!=='stall'||!p.trade)continue;const [kx,kz]=toWorld(p,0,0.95);
    const s=spots.find(q=>q.act==='keep'&&Math.hypot(q.x-kx,q.z-kz)<0.9);if(!s||!book.at[idAt(s)])continue;
    const [x,z]=toWorld(p,0,-1.7),me=at(x,z,p,{crouch:true});out.push({p,me,keeper:book.at[idAt(s)],spot:idAt(s)})}
  return out;
}
{
  const all=stalls();assert.ok(all.length>50,'stalls with keepers: '+all.length);
  const V=visit({gems:0});let got=0;
  const there=all.filter(st=>{show(st.me.x,st.me.z);return life.near(st.p.x,st.p.z,3).some(o=>o.id===st.spot)});assert.ok(there.length>3);
  // seen
  const a=there[0];V.dice=0;assert.equal(V.S.talkable(a.me)?.kind,'steal');let said=V.press(a.me);
  assert.equal(V.gems,0,'never a gem');assert.equal(V.setil,3,'3 setil into the city purse');assert.ok(said.includes('(+3 setil)'),said);assert.ok(V.sounds.includes('aritorShout'),'the keeper shouts: '+said);let d=V.S.rep.R.deeds.at(-1);
  assert.equal(d.k,'steal');assert.equal(d.to,a.keeper);assert.ok(d.t.startsWith('Zed took '),d.t);assert.ok(V.S.web.whoKnows(d.key).includes(a.keeper));assert.ok(!d.open);
  assert.notEqual(V.S.talkable(a.me)?.kind,'steal','once a stall');
  // unseen
  const b=there.find(s=>Math.hypot(s.p.x-a.p.x,s.p.z-a.p.z)>10);V.dice=0.9999;V.sounds.length=0;show(b.me.x,b.me.z);V.step(b.me,6);said=V.press(b.me);
  d=V.S.rep.R.deeds.at(-1);assert.equal(V.gems,0);assert.equal(V.setil,6);assert.ok(said.includes('(+3 setil)'),said);assert.equal(d.to,b.keeper);assert.ok(d.open,'nobody knows who');assert.ok(!V.sounds.includes('aritorShout'),said);
  // standing up, the press is for the keeper
  const c=there.find(s=>s!==a&&s!==b);show(c.me.x,c.me.z);const up=V.S.talkable({...c.me,crouch:false});assert.ok(up&&up.kind==='talk','the keeper can be talked to across the stall');
  // the keeper says it in the first person, and never as news of a stranger
  const told=V.S.web.tell(a.keeper);assert.ok(/^You took .* from my stall\. I have not forgotten\.$/.test(told?.line),'the robbed keeper: '+told?.line);
  V.end();
  // a robbed stall stays robbed for that city day, in the save
  const saved=V.data();assert.equal(saved.stalls.day,100);assert.equal(saved.stalls.at.length,2);
  const W=visit({saved});show(a.me.x,a.me.z);assert.notEqual(W.S.talkable(a.me)?.kind,'steal','still robbed after leaving and coming back');
  W.day=101;W.step(a.me);assert.equal(W.S.talkable(a.me)?.kind,'steal','a new day, a stocked stall');W.end();
  const J=visit({saved:{v:1,stalls:{day:100,at:['junk',5,null,...saved.stalls.at]}}});show(a.me.x,a.me.z);assert.notEqual(J.S.talkable(a.me)?.kind,'steal');J.end();assert.deepEqual(J.data().stalls,saved.stalls,'cleaned');
  // with no city purse (no trade account yet) nothing is paid and nothing is said of it
  const N=visit({purse:false,gems:0});N.dice=0.9999;show(a.me.x,a.me.z);N.step(a.me,6);const quiet=N.press(a.me);assert.ok(/pocket/.test(quiet)&&!/setil|gem/.test(quiet),quiet);N.end();
  console.log('  stalls ok:',all.length,'stalls; seen and unseen, once a day');
}
/* ---- the children's ball ---- */
{
  const V=visit(),E=createEvents({P,life,scene:new THREE.Scene(),seed:21,onDeed:d=>V.S.deed(d),onStart:(id,x,z)=>V.S.news(id,x,z)});
  let eyeAt=null;for(const m of P.markets){eyeAt=at(m.x+3,m.z+3);show(eyeAt.x,eyeAt.z);E.update(0,eyeAt,0);if(E.direct(0,'ball'))break}
  const B=E.current.ctx.E;assert.deepEqual([B.kids[0].person,B.kids[1].person],['mika','tolo']);
  assert.ok(Object.values(V.S.web.G.news).some(n=>n.k.startsWith('ev-ball-')),'the neighbors hear of the game');
  B.cool=1;const b=B.ball;b.vx=b.vy=b.vz=0;b.y=ground(b.x,b.z)+0.17;const p=at(b.x,b.z+1.2,b);
  const step=(s,press)=>{for(let t=0;t<s;t+=DT){show(p.x,p.z);const me={...p,press:!!press&&t===0};E.update(DT,me,0);V.S.update(DT,{...me,press:false},{hour:0,busy:E.used})}};
  V.S.update(DT,p,{hour:0});const before=V.S.rep.score('crawler');step(DT,true);assert.equal(B.carrier,'me');assert.ok(E.used,'the event takes the press');
  step(30);assert.equal(B.st,'sulk');const d=V.S.rep.R.deeds.find(d=>d.k==='steal');
  assert.ok(d,'a theft');assert.equal(d.to,'mika');assert.ok(d.t.startsWith('Zed walked off'),d.t);assert.ok(V.S.web.whoKnows(d.key).includes('mika'));
  assert.ok(V.S.web.whoKnows(d.key).every(id=>book.people[id]),'witnesses are people of the book');assert.ok(V.S.rep.score('crawler')<before,'it lowers');
  E.dispose();V.end();assert.equal(actors(),0);console.log('  ball ok:',V.S.web.whoKnows(d.key).length,'know');
}
/* ---- the law ---- */
function crimes(V,n=2){for(let i=0;i<n;i++)V.S.deed({kind:'rob',to:'dask',witnesses:['captain']})}
{
  const V=visit(),g=spots.find(p=>p.act==='guard');show(g.x,g.z);
  const a=life.actor({id:'testguard0',kind:'guard',x:g.x+1,z:g.z});V.S.update(DT,at(g.x+2,g.z),{hour:0});
  V.S.deed({kind:'rob',to:'dask',text:'{name} robbed a carter',witnesses:['testguard0']});
  const post=book.posts.guard.slice().sort((p,q)=>Math.hypot(p.x-g.x-1,p.z-g.z)-Math.hypot(q.x-g.x-1,q.z-g.z))[0].captain;
  assert.ok(V.S.web.whoKnows(V.S.rep.R.deeds.at(-1).key).includes(post),'the nearest sergeant hears of it');a.remove();
  assert.equal(V.S.rep.bounty('crawler'),10,'the law books it');assert.equal(V.S.rep.wanted('crawler'),2);
  assert.ok(V.posters.mesh.visible,'posters go up');assert.ok(/WANTED: Zed, for robbery\. Reward: 10 gems\./.test(V.posters.text),V.posters.text);
  // read one, then tear it down
  const bd=P.boards[0],me=at(bd.x-Math.sin(bd.yaw)*1.4,bd.z-Math.cos(bd.yaw)*1.4,bd);
  assert.equal(V.posters.at(me),0);assert.ok(V.press(me).includes('WANTED'));assert.ok(/tear/.test(V.press(me)));assert.equal(V.posters.at(me),-1);
  assert.equal(P.boards.length,13);
  console.log('  posters ok');V.end();
}
// a guard at a post with open ground before them
function post(){
  const c={P,free:(x,z,r)=>freeAt(P,x,z,r),ground,paved:(x,z)=>P.coverAt(x,z)[0]>0.6};
  for(const g of spots){if(g.act!=='guard'||P.storeAt(g.x,g.z))continue;
    const route=bestRoute(c,g.x,g.z,90,0,0.6);if(routeLen(route)<70)continue;
    show(g.x,g.z);if(!life.near(g.x,g.z,1).some(o=>o.id===idAt(g)))continue;return {g,route}}
  assert.fail('no open post');
}
const chaseUntil=(V,move,done,limit=120)=>{let t=0,me;while(t<limit){me=move(t);V.step(me);t+=DT;if(done(me,t))return t}return -1};
{
  const {g,route}=post(),V=visit({gems:6});crimes(V);assert.equal(V.S.rep.wanted('crawler'),2);
  // eight seconds' grace, then the guard sees
  const s=along(route,6),stand=at(s.x,s.z,g);V.dice=0;V.step(stand,Math.round((WATCH.grace-0.5)/DT));assert.ok(!V.S.watch.W.chase,'not at once');
  let t=0;const walk=MOVE.walk*scaleFor(1.6);assert.ok(PACE>walk&&PACE<MOVE.sprint*scaleFor(1.6));
  assert.ok(chaseUntil(V,()=>stand,()=>V.S.watch.W.chase,10)>=0,'the chase starts');assert.equal(V.S.watch.W.chasers.length,1);
  const who=V.S.watch.W.chasers[0].id;assert.equal(life.near(s.x,s.z,60).filter(o=>o.id===who).length,1,'borrowed, not doubled');
  assert.ok(V.sounds.includes('aritorShout'));
  // a walker is run down
  assert.ok(chaseUntil(V,q=>{const p=along(route,Math.min(40,6+q*walk*0.7));return at(p.x,p.z)},()=>V.put,60)>=0,'caught');
  assert.equal(V.gems,0,'the fine, as far as the purse goes');assert.equal(V.S.rep.bounty('crawler'),9,'the unpaid rest, 9 at most');assert.ok(!V.posters.mesh.visible,'posters come down');
  assert.ok(P.places.some(q=>q.mark==='guardhouse'&&Math.hypot(q.x-V.put.x,q.z-V.put.z)<12),'set down before a guardhouse');
  assert.ok(V.S.fade>0);assert.ok(!V.S.watch.W.chase);show(s.x,s.z);assert.equal(life.near(s.x,s.z,200).filter(o=>o.id===who).length,1,'the guard is back');
  console.log('  chase: a walker is caught');V.end();
}
{
  const {g,route}=post(),V=visit();crimes(V);const s=along(route,6),stand=at(s.x,s.z,g);V.dice=0;
  V.step(stand,Math.round(WATCH.grace/DT)+30);assert.ok(V.S.watch.W.chase);
  // a runner goes where the guard can't follow
  const run=MOVE.sprint*scaleFor(1.6);let far=0;
  const t=chaseUntil(V,q=>at(s.x+q*run,s.z),()=>!V.S.watch.W.chase,30);far=Math.hypot(t*run,0);
  assert.ok(t>0&&!V.put,'lost, not caught');assert.ok(V.says.some(l=>/lost sight/.test(l)));assert.equal(V.S.rep.bounty('crawler'),20,'still wanted');
  V.dice=0.9999;V.step(at(g.x+200,g.z),3);assert.equal(V.S.watch.W.back.length,0,'the guard goes back');assert.equal(actors(),0);
  console.log('  chase: a runner gets away after',t.toFixed(1),'s,',far.toFixed(0),'m');
  // never while flying, watching or leaving
  V.dice=0;V.step(stand,600,{aloft:true});assert.ok(!V.S.watch.W.chase);V.step(stand,600,{watching:true});assert.ok(!V.S.watch.W.chase);V.step(stand,600,{leaving:true});assert.ok(!V.S.watch.W.chase);
  V.end();
}
/* ---- paying at a post ---- */
{
  const {g}=post(),V=visit({gems:30,posters:false});crimes(V);V.dice=0.9999;
  const [x,z]=toWorld(g,0,-1.5),me=at(x,z,g);show(x,z);V.step(me,6);
  assert.equal(V.S.talkable(me).kind,'fine');const ask=V.press(me);assert.ok(/fine of 20 gems/.test(ask),ask);assert.equal(V.gems,30);
  const paid=V.press(me);assert.ok(/Paid/.test(paid),paid);assert.equal(V.gems,10);assert.equal(V.S.rep.wanted('crawler'),0);
  console.log('  fine ok');V.end();
}
/* ---- a fine that is more than the gems ---- */
{
  const {g,route}=post(),run=(o,n=2)=>{const V=visit({posters:false,...o});crimes(V,n);const s=along(route,6),stand=at(s.x,s.z,g);V.dice=0;const walk=MOVE.walk*scaleFor(1.6);
    V.step(stand,Math.round(WATCH.grace/DT)+30);assert.ok(chaseUntil(V,q=>{const p=along(route,Math.min(40,6+q*walk*0.7));return at(p.x,p.z)},()=>V.put,90)>=0,'caught');return V};
  let V=run({gems:6,setil:200});assert.equal(V.gems,0);assert.equal(V.setil,200-14*8);assert.equal(V.S.rep.bounty('crawler'),0);
  assert.ok(V.says.some(t=>t.includes('They take 6 gems plus '+coinWords(112)+' for your fine.')),V.says.at(-1));V.end();
  V=run({gems:6,setil:12});assert.equal(V.gems+V.setil,0);assert.equal(V.S.rep.bounty('crawler'),9,'13 gems unpaid, 9 stay');assert.equal(V.S.rep.wanted('crawler'),1,'watched: nobody gives chase');
  assert.ok(V.says.some(t=>t.includes('They take all you have, 6 gems plus '+coinWords(12)+'. The rest, 9 gems, stays on the books.')),V.says.at(-1));
  V.step(at(g.x+200,g.z),Math.round(GOSSIP_ROUND*5.2/DT));assert.ok(V.S.rep.bounty('crawler')<9,'and it cools off');V.end();
  V=run({gems:16,setil:0});assert.equal(V.S.rep.bounty('crawler'),4,'what is short');V.end();
  V=run({gems:0,setil:0});assert.equal(V.S.rep.bounty('crawler'),9);assert.ok(V.says.some(t=>t.includes('Your purses are empty. The rest, 9 gems, stays on the books.')),V.says.at(-1));V.end();
  // at the post, coin covers what the gems do not
  V=visit({gems:5,setil:130,posters:false});crimes(V);V.dice=0.9999;const [x,z]=toWorld(g,0,-1.5),me=at(x,z,g);show(x,z);V.step(me,6);
  V.press(me);const paid=V.press(me);assert.ok(paid.includes('Paid, 5 gems plus '+coinWords(120)),paid);assert.equal(V.gems,0);assert.equal(V.setil,10);assert.equal(V.S.rep.wanted('crawler'),0);V.end();
  console.log('  fines from both purses ok');
}
/* ---- alms lift the city's regard only so far ---- */
{
  const V=visit(),who=Object.keys(book.people);
  for(let i=0;i<40;i++)V.S.deed({kind:'charity',to:who[i],witnesses:who.slice(i,i+8)});
  assert.equal(V.S.rep.score('crawler'),ALMS_MOST);assert.ok(V.S.rep.factionsOf('crawler').every(f=>f.score<=ALMS_MOST));
  for(let i=0;i<5;i++)V.S.deed({kind:'help',to:who[50+i],witnesses:who.slice(60,70)});
  const after=V.S.rep.score('crawler');assert.ok(after>=35,'jobs and help go on: '+after);
  V.S.deed({kind:'charity',to:who[99],witnesses:who.slice(99,110)});assert.equal(V.S.rep.score('crawler'),after,'and alms never lower it');V.end();
  console.log('  alms capped at',ALMS_MOST,'ok');
}
/* ---- the wanted are sent away, by those who have a reason to know ---- */
const fromBoards=(x,z)=>Math.min(...P.boards.map(b=>Math.hypot(b.x-x,b.z-z)));
// a shopkeeper nowhere near a notice board
function farKeeper(){for(let i=0;i<40;i++){const k=keeper(i);if(fromBoards(k.o.x,k.o.z)>POSTER_NEAR+4&&fromBoards(book.people[k.id].x,book.people[k.id].z)>POSTER_NEAR+4&&!['dask','captain'].includes(k.id))return k}assert.fail('no keeper away from the boards')}
const wantedVisit=(o={})=>{const word=crier(),V=visit({word,...o});V.S.deed({kind:'rob',to:'dask',witnesses:['captain']});assert.equal(V.S.rep.wanted('crawler'),2);V.dice=0.9999;return V};
const sentAway=(V,k)=>{show(k.me.x,k.me.z);V.S.list.close();V.step(at(k.me.x+30,k.me.z),3);const said=V.press(k.me);assert.ok(said.includes(': "'),'they say so: '+said);assert.equal(V.S.list.id,'','and there the talk ends: '+said);return said};
{
  const k=farKeeper(),lawful=V=>V.S.rep.R.deeds.at(-1).key;
  // somebody with no way of knowing: exactly as for anybody else
  let V=wantedVisit();assert.ok(V.S.trades(),'trade is as it was');assert.ok(!V.S.aware(k.id,k.o));show(k.me.x,k.me.z);
  const hello=V.press(k.me);assert.equal(V.S.list.id,k.id,'the list opens: '+hello);assert.ok(hello.includes(book.people[k.id].role),'introductions: '+hello);
  const keys=V.S.list.rows().map(r=>r.key);assert.ok(keys.includes('way')&&keys.includes('news'),'ways and news: '+keys);
  assert.match(V.ask('news'),/Have you heard\? Thing/);
  // news that names nobody gives nothing away
  V.S.web.learn(k.id,{key:'someone-99-'+k.id,text:'Someone robbed a carter',about:''});V.step(k.me,3);assert.ok(!V.S.aware(k.id));assert.equal(V.S.list.id,k.id);
  // the talk goes round to them: the list shuts
  const tie=book.ties.find(t=>t.a===k.id||t.b===k.id),via=tie.a===k.id?tie.b:tie.a;
  V.S.web.learn(via,{key:lawful(V),text:'Zed robbed a carter',about:'crawler'});
  V.dice=0;for(let i=0;i<8&&!V.S.web.whoKnows(lawful(V)).includes(k.id);i++)V.S.web.spread(1);V.dice=0.9999;
  assert.ok(V.S.web.whoKnows(lawful(V)).includes(k.id),'gossip reaches them');V.step(k.me,3);assert.equal(V.S.list.id,'');
  const away=sentAway(V,k);V.end();
  // whoever saw it, and whoever it was done to
  V=wantedVisit();V.S.deed({kind:'rob',to:'dask',witnesses:[k.id]});assert.ok(V.S.aware(k.id));sentAway(V,k);V.end();
  V=wantedVisit();V.S.deed({kind:'rob',to:k.id,witnesses:[k.id]});sentAway(V,k);V.end();
  // the law needs no telling
  V=wantedVisit();assert.ok(V.S.aware('royalcaptain')&&V.S.aware(book.posts.guard[0].captain));
  const g=life.actor({id:'testguard1',kind:'guard',x:k.me.x+k.me.fx,z:k.me.z+k.me.fz}),me=at(k.me.x,k.me.z,g);V.step(me,2);const row=life.near(g.x,g.z,1).find(o=>o.id===g.id);assert.equal(row.faction,'city');V.S.speak(row,me);assert.equal(V.S.list.id,'','a guard will not talk');assert.ok(V.says.at(-1).includes(': "'));g.remove();V.end();
  // a fine paid, and it is forgotten
  V=wantedVisit();V.S.deed({kind:'rob',to:'dask',witnesses:[k.id]});sentAway(V,k);V.S.rep.payFine('crawler');assert.ok(!V.S.aware(k.id));V.end();
  console.log('  the wanted are sent away:',away);
}
/* ---- a poster near at hand gives the face away, until it is torn down ---- */
{
  const V=wantedVisit();assert.ok(V.posters.mesh.visible);
  // a board with no other in reach of those who stand before it
  const n=P.boards.findIndex((b,i)=>P.boards.every((q,j)=>i===j||Math.hypot(q.x-b.x,q.z-b.z)>2*POSTER_NEAR+4)),bd=P.boards[n];assert.ok(bd,'a board on its own');
  const by=(id,d)=>life.actor({id,kind:'townsman',seed:0.3,x:bd.x-Math.sin(bd.yaw)*d,z:bd.z-Math.cos(bd.yaw)*d});
  const speak=a=>{const me=at(a.x-Math.sin(bd.yaw),a.z-Math.cos(bd.yaw),a);show(me.x,me.z);V.S.list.close();V.says.length=0;V.S.speak(a,me);return me};
  const a=by('testby0',2),b=by('testby1',3),c=by('testfar',POSTER_NEAR+6);show(bd.x,bd.z);
  speak(c);assert.ok(V.S.list.id,'too far off to have seen it');
  speak(a);assert.equal(V.S.list.id,'','by the poster: sent away');const id=a.person;assert.ok(V.S.aware(id,a));
  assert.ok(V.posters.near(b.x,b.z));V.posters.use(n,0);assert.ok(V.posters.use(n,1).torn);assert.ok(!V.posters.near(b.x,b.z),'torn down');
  speak(b);assert.ok(V.S.list.id,'and the next one knows nothing: '+V.says);
  speak(a);assert.equal(V.S.list.id,'','the one who did see it has not forgotten');
  a.remove();b.remove();c.remove();V.end();
  console.log('  posters and who has seen them ok');
}
/* ---- an enemy of the state the city does not yet hate ---- */
{
  const k=farKeeper(),V=visit();for(let i=0;i<6;i++)V.S.deed({kind:'steal',to:'dask',witnesses:['captain']});
  assert.equal(V.S.rep.wanted('crawler'),3);assert.ok(V.S.rep.score('crawler')>-60,'not hated: '+V.S.rep.score('crawler'));assert.ok(!V.S.trades(),'no trade');
  V.dice=0.9999;show(k.me.x,k.me.z);V.press(k.me);assert.equal(V.S.list.id,k.id,'somebody who does not know still talks');V.end();
  const W=visit();for(let i=0;i<6;i++)W.S.deed({kind:'steal',to:'dask',witnesses:['captain',k.id]});W.dice=0.9999;sentAway(W,k);W.end();
  console.log('  an enemy of the state ok');
}
/* ---- alms at wanted: from the list for those who do not know, by the press for those who do ---- */
{
  // open ground with nobody about and no board in sight
  const s=(()=>{for(const m of P.markets)for(let r=20;r<120;r+=10)for(let a=0;a<6;a++){const x=m.x+Math.sin(a)*r,z=m.z+Math.cos(a)*r;
    show(x,z);if(!P.storeAt(x,z)&&fromBoards(x,z)>POSTER_NEAR+4&&!life.near(x,z,6).length)return {x,z}}assert.fail('no open spot')})();
  const asks=life.urchins.asks;life.urchins.asks=()=>true;
  const kid=()=>life.actor({id:'testkid',kind:'urchin',x:s.x,z:s.z-1});
  let c=kid(),V=wantedVisit(),me=at(s.x,s.z,c);show(me.x,me.z);assert.equal(V.S.talkable(me)?.kind,'talk');V.press(me);assert.ok(V.S.list.rows().some(r=>r.key==='alms'),'the list, with a gem to give');c.remove();V.end();
  c=kid();V=wantedVisit();V.S.deed({kind:'rob',to:'dask',witnesses:['testkid']});show(me.x,me.z);assert.equal(V.S.talkable(me)?.kind,'alms','they saw it');V.press(me);assert.equal(V.gems,9);
  c.remove();V.end();life.urchins.asks=asks;
  console.log('  alms and the wanted ok');
}
/* ---- saved and restored; nothing for watchers ---- */
{
  const k=keeper(),V=visit();V.press(k.me);crimes(V);V.end();const saved=V.data();
  assert.ok(JSON.stringify(saved).length<200000);
  const W=visit({saved});assert.equal(W.S.rep.bounty('crawler'),20);assert.equal(W.S.web.G.met[k.id],1);assert.ok(W.posters.mesh.visible,'still up');W.end();
  const X=visit();X.saves.length=0;X.step(k.me,5,{watching:true});X.press(k.me,{watching:true});X.S.deed({kind:'rob',to:'dask',witnesses:['captain']});
  assert.equal(X.says.length,0);assert.equal(X.saves.length,0);assert.equal(X.S.rep.R.deeds.length,0);assert.ok(!X.S.aimed);X.end();
  const bad=visit({saved:{v:1,gossip:'x',rep:5,book:[]}});bad.end();
  console.log('  save and restore ok; watchers leave no trace');
}
/* ---- word of mouth: the day's news before the town's, never twice, and nothing from anybody cold ---- */
// each of two stories, until told
function crier(n=2){
  const heard=new Set(),talk=[],got=[];
  return {heard,talk,got,ask:id=>{for(let i=1;i<=n;i++)if(!heard.has(i))return {story:i,line:'Have you heard? Thing '+i+' from '+id+'.'};return null},
    told:(st,id)=>{assert.ok(!heard.has(st),'told twice: '+st);heard.add(st);got.push([st,id]);return heard.size<=1?' (Added to your journal.)':''},town:(text,id)=>talk.push([text,id])};
}
{
  const k=keeper(),word=crier(),V=visit({word});V.S.web.learn(k.id,{key:'ev-test',text:'A cart lost a wheel by the fountain'});
  V.dice=0.9999;
  const said=[V.press(k.me)];for(let i=0;i<5;i++)said.push(V.ask('news'));
  const news=said.filter(t=>/Have you heard\? Thing/.test(t));assert.equal(news.length,2,'one each time asked, two in all: '+said.join(' / '));
  assert.ok(news[0].startsWith(book.people[k.id].name)&&news[0].endsWith(': "Have you heard? Thing 1 from '+k.id+'." (Added to your journal.)'),news[0]);assert.ok(!news[1].includes('journal'),news[1]);
  const at_=said.findIndex(t=>t.includes('Thing 2')),gossip=said.findIndex(t=>t.includes('A cart lost a wheel'));
  assert.ok(at_>=0&&gossip>at_,'then the town\'s own news: '+said.join(' / '));
  assert.ok(word.talk.some(([text,id])=>id===k.id&&said[gossip].includes(text)),'written down exactly as told, with who told it: '+JSON.stringify(word.talk));
  V.end();
  // somebody cold to the player tells nothing
  const w2=crier(),W=visit({word:w2});for(let i=0;i<2;i++)W.S.deed({kind:'rob',to:'captain',witnesses:['captain','post0','post1','post2','post3','post4']});
  assert.ok(W.S.rep.score('crawler')<=-25&&W.S.rep.wanted('crawler')<3,'cold, and not yet refused: '+W.S.rep.score('crawler'));
  W.S.web.learn(k.id,{key:'ev-test',text:'A cart lost a wheel by the fountain'});
  W.press(k.me);assert.ok(!W.S.list.rows().some(r=>r.key==='news'),'no news row for the cold');
  const R=visit({word:w2});for(let i=0;i<8;i++)R.S.deed({kind:'rude',to:book.ties[i].a,witnesses:Object.keys(book.people).slice(i*8,i*8+8)});
  assert.ok(R.S.rep.score('crawler')<=-10);for(let i=0;i<20&&R.S.rep.score('crawler')>-25;i++)R.S.deed({kind:'threaten',to:book.ties[i+20].a,witnesses:Object.keys(book.people).filter(id=>book.people[id].kind==='keeper').slice(i*3,i*3+6)});
  assert.ok(R.S.rep.score('crawler')<=-25&&R.S.rep.wanted('crawler')<2,'cold, not wanted: '+R.S.rep.score('crawler'));
  show(k.me.x,k.me.z);R.press(k.me);assert.equal(R.S.list.id,k.id);assert.ok(!R.S.list.rows().some(r=>r.key==='news'));R.end();for(let i=0;i<3;i++){const t=W.press(k.me);assert.ok(!/Have you heard|cart lost/.test(t),t)}assert.ok(!w2.got.length&&!w2.talk.length);W.end();
  // an older save's keepers no longer hold the market's talk
  const O=visit();O.S.web.learn(k.id,{key:'3:war_maja:2:on',text:'Old war talk'});O.S.web.learn(k.id,{key:'ev-ball-1',text:'A game'});O.end();
  const N=visit({saved:O.data()});assert.deepEqual(Object.values(N.S.web.G.news).map(q=>q.k).filter(q=>/^\d|^ev-ball/.test(q)),['ev-ball-1']);N.end();
  console.log('  news by the talk button ok');
}
/* ---- a story had from somebody they know: that tie comes to light ---- */
{
  const k=keeper(),tie=book.ties.find(t=>t.a===k.id||t.b===k.id),via=tie.a===k.id?tie.b:tie.a;let told=null;
  const word={ask:id=>told?null:{story:1,line:'Somebody told me this. Thing.',via},told:(st,id,v)=>{told=[st,id,v];return ''},town:()=>{}};
  const V=visit({word});V.dice=0.9999;const key=k.id<via?k.id+'|'+via:via+'|'+k.id;
  assert.ok(!V.S.web.G.ties[key]);V.press(k.me);V.ask('news');
  assert.deepEqual(told,[1,k.id,via]);assert.equal(V.data().gossip.ties[key],1,'the web grows');V.end();
  console.log('  a tie from a story ok');
}
/* ---- the seeded rumors sit with people they concern, and each pair is tied or in the same work ---- */
{
  for(const r of book.rumors){assert.ok(r.who.length,r.key);
    if(r.who.length>1)assert.ok(book.ties.some(t=>r.who.includes(t.a)&&r.who.includes(t.b)),r.key+': '+r.who+' know each other')}
}
/* ---- said in passing ---- */
{
  const k=keeper(),word=crier(30),V=visit({word});V.dice=0;
  // a second person at hand: the same one does not speak twice running
  const other=life.actor({id:'testfolk',kind:'townsman',x:k.me.x+k.me.fx*1.6+0.4,z:k.me.z+k.me.fz*1.6,person:Object.keys(book.people).find(id=>id!==k.id)});
  V.step(k.me,Math.round(7/DT));assert.equal(word.got.length,0,'not at once');
  const lines=[];for(let i=0;i<Math.round(100/DT);i++){const n=word.got.length;V.step(k.me);if(word.got.length>n)lines.push(i*DT)}
  assert.ok(word.got.length>=2&&word.got.length<=3,'now and then: '+word.got.length);
  for(let i=1;i<lines.length;i++)assert.ok(lines[i]-lines[i-1]>=34.9,'never chatty: '+lines);
  assert.ok(V.says.some(t=>/: "Have you heard\? Thing 1 from /.test(t)),V.says[0]);
  V.end();other.remove();
  // never while watched, chased, or by somebody cold
  const w2=crier(),W=visit({word:w2});W.dice=0;W.step(k.me,Math.round(60/DT),{watching:true});assert.equal(w2.got.length,0);
  W.S.watch.W.chase={};W.S.watch.update=()=>{};W.step(k.me,Math.round(60/DT));assert.equal(w2.got.length,0,'not in a chase');W.S.watch.W.chase=null;W.end();
  const w3=crier(),X=visit({word:w3});for(let i=0;i<6;i++)X.S.deed({kind:'kill',to:'captain',witnesses:['captain','post0','post1','post2','post3','post4']});
  X.dice=0;X.step(k.me,Math.round(60/DT));assert.equal(w3.got.length,0);X.end();
  console.log('  news in passing ok:',word.got.length,'in 107 s');
}
/* ---- borrowed and given back ---- */
{
  life.personOf=i=>book.at[i];
  const {g}=post(),id=idAt(g),count=()=>life.near(g.x,g.z,40).filter(o=>o.id===id);
  show(g.x,g.z);const a=life.borrow(id);assert.ok(a);assert.equal(life.borrow(id),null);assert.equal(count().length,1);assert.equal(count()[0].person,book.at[id]);
  a.x+=5;show(g.x,g.z);assert.equal(count().length,1);assert.ok(Math.abs(count()[0].x-g.x-5)<0.1);
  show(g.x+40,g.z);hour=4;show(g.x,g.z);assert.equal(count().length,1,'a new gathering and another hour do not double them');
  a.giveBack();show(g.x,g.z);assert.equal(count().length,1);assert.ok(Math.hypot(count()[0].x-g.x,count()[0].z-g.z)<0.1,'back at the post');hour=0;
  // somebody standing turns to talk, and turns back
  const k=keeper(),yaw=()=>life.near(k.me.x,k.me.z,3).find(o=>o.id===k.life).yaw,was=yaw();
  life.attend(k.life,k.o.x+2,k.o.z,2);for(let i=0;i<45;i++)show(k.me.x,k.me.z);
  life.attend(k.life,k.o.x,k.o.z-5,0.1);for(let i=0;i<150;i++)show(k.me.x,k.me.z);assert.ok(Math.abs(yaw()-was)<1e-6,'and back');
  console.log('  borrow and attend ok');
}
/* ---- another tongue, a lead heard, and who has the press ---- */
{
  const k=keeper(),heard=[],V=visit({speech:(id,line)=>({line:'Vel '+line,note:'Sobellian'}),onHeard:key=>heard.push(key)});
  const greeting=V.press(k.me),L=V.S.list;
  assert.ok(/"Vel .*\(Sobellian\)/.test(greeting)&&L.line.endsWith('(Sobellian)'),'the list shows how it sounds, and its note: '+greeting);
  V.S.web.learn(k.id,{key:'job-lead',text:'A crate has gone missing by the quay.',lead:true});V.dice=0.99;
  L.close();V.S.speak(k.o,k.me);assert.equal(L.id,k.id);assert.ok(L.line.endsWith('(Sobellian)'),'and again when it is reopened');
  for(let i=0;i<4&&!heard.includes('job-lead');i++)assert.ok(V.ask('news').includes('(Sobellian)'),'news too');
  assert.ok(heard.includes('job-lead'),'the lead is passed on to the jobs');
  assert.ok(V.S.holds(k.me),'turned to them, the list has the press');
  assert.ok(!V.S.holds({...k.me,fx:-k.me.fx,fz:-k.me.fz}),'turned away, it does not');
  L.move(-L.sel-1);assert.equal(L.rows()[L.sel].kind,'bye');V.press(k.me);assert.equal(L.id,'','E picks the highlighted row');assert.ok(!V.S.holds(k.me));
  console.log('  speech, leads and the press ok');V.end();
}
/* ---- somebody met in the crowd ---- */
{
  const k=keeper(),rec=writePerson(book,{n:1,kind:'townsman',seed:0.42,x:k.me.x,z:k.me.z,district:'harbor'}),V=visit();
  // they join during the visit, after the town's personas have been read
  V.S.chat.personaOf(k.id);join(book,rec);
  const persona=V.S.chat.personaOf(rec.id);
  assert.ok(persona&&persona.role===rec.role&&persona.story&&persona.manner&&persona.everyday.work?.[0],'a persona');
  assert.ok(!JSON.stringify(persona).includes('let slip')&&!JSON.stringify(persona).includes(rec.secret),'their secret is not part of it');
  assert.ok(!/undefined/.test(JSON.stringify(persona)));assert.ok(persona.about.length,'and they can speak of their neighbor');
  const a=life.actor({id:'job:made1',kind:'townsman',seed:rec.seed,x:k.me.x+1.2,z:k.me.z,person:rec.id}),o={id:'job:made1',person:rec.id,x:a.x,z:a.z};
  const me=at(k.me.x,k.me.z,o);V.S.speak(o,me);assert.equal(V.S.list.id,rec.id,'the reply list opens on them');
  assert.ok((V.S.list.sub+' '+V.S.list.line).toLowerCase().includes(rec.role.toLowerCase()),'who they are: '+V.S.list.line);V.step(me,3);assert.equal(V.S.list.id,rec.id,'and stays');
  console.log('  made person ok:',V.S.list.name+': '+V.S.list.line);
  a.remove();V.end();delete book.people[rec.id];book.ties.splice(book.ties.findIndex(t=>t.a===rec.id),1);
}
/* ---- what it costs ---- */
{
  const m=P.markets[0],V=visit();hour=0;show(m.x,m.z);crimes(V,1);const n=9000;let total=0,worst=0;
  for(let i=0;i<n;i++){const me=at(m.x+Math.sin(i/90)*8,m.z+Math.cos(i/130)*8);if(i%4===0)show(me.x,me.z);const t=performance.now();V.S.update(DT,me,{hour:0});const c=performance.now()-t;total+=c;worst=Math.max(worst,c)}
  assert.ok(total/n<0.2,'average '+(total/n));console.log(`  update: ${(total/n).toFixed(4)} ms average, ${worst.toFixed(1)} ms worst over ${n} frames in a market`);
  V.end();
}
assert.equal(actors(),0,'no actors left');
life.dispose();console.log('aritor_society_test ok');
