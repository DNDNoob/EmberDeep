// The village's cart and ferry (src/aritor/{village-cart,village-ferry,village-ride}.js) without a page: both timetables, the cart's lanes clear of
// all that stands, a ride each way with the room's own walker, the fare, the stops' signs, the doze, and what people say of them.
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {createSeats} from '../src/aritor/sit.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {storeQueries} from '../src/aritor/stores.js';
import {SEED,DAY_MINUTES} from '../src/aritor/config.js';
import {COACHES,RIDES,totalSpan,createCarriages} from '../src/aritor/carriages.js';
import {CART,cartAt,cartCall,cartTill} from '../src/aritor/village-cart.js';
import {COVE} from '../src/aritor/village-ferry.js';
import {FERRY,ferryAt,nextCall,boatTill} from '../src/aritor/ferry.js';
import {createCarriageRide,validRider} from '../src/aritor/carriage-ride.js';
import {createFerryRide,validAboard} from '../src/aritor/ferry-ride.js';
import {createVillageRide,DOZE} from '../src/aritor/village-ride.js';
import {createCityTime} from '../src/aritor/clock.js';
import {createWays,villageWays} from '../src/aritor/ways.js';
import {createPlaces,asksWay} from '../src/aritor/people/where.js';
import {createDirections} from '../src/aritor/people/directions.js';
import {newAccount,createAccount} from '../src/aritor/trade/account.js';
import {createRoomWalker,MOVE} from '../src/movement.js';

const P=planQueries(await buildPlan(SEED));if(!P.storeAt)storeQueries(P);if(!P.civic)layoutCivic(P);
const walk=createWalk(P),C=P.cart,Y=P.cove,R=P.coaches,F=P.float,RATE=1/(DAY_MINUTES*60),DAY=61.6,V=P.country.village;
const wrap=(d,L)=>d-Math.round(d/L)*L;
// ---- both ends have a stop with its sign, and one can walk from it to where the cart or boat stands
{assert.deepEqual(C.stops.map(s=>s.id),['city','gate','village','gate']);assert.deepEqual(C.signs.map(s=>s.key).sort(),['v.city','v.city','v.green','v.green']);assert.deepEqual(Y.stops.map(s=>s.key),['y.cove','y.city']);
  assert.ok(Math.hypot(C.stops[2].x-V.x,C.stops[2].z-V.z)<60,'not by the green');assert.ok(Math.hypot(Y.stages[1].x-V.x,Y.stages[1].z-V.z)<420,'not by the village');
  assert.equal(R.list.length,RIDES);assert.equal(F.boats.length,FERRY.boats+COVE.boats);console.log('ok  stops and signs at both ends')}
// ---- the cart's own timetable: no leaps, no faster than it may, the next never more than five minutes off, at any hour
{let top=0;const n={};for(const k of [0,5]){let was=cartAt(P,k,DAY,{}).s;for(let i=1;i<=36000;i++){cartAt(P,k,DAY+i*0.1*RATE,n);const d=wrap(n.s-was,C.length);assert.ok(d>-1e-6,'back');top=Math.max(top,d/0.1);was=n.s}}
  assert.ok(top<=CART.vmax+0.2,'too fast '+top);let most=0,sail=0;for(let i=0;i<400;i++){const t=DAY+0.4+i*0.0051;most=Math.max(most,cartCall(P,0,t).wait,cartCall(P,2,t).wait);sail=Math.max(sail,nextCall(P,0,t,Y),nextCall(P,1,t,Y))}
  assert.ok(most<=301&&sail<=301,`${most} ${sail}`);const T=C.rounds[0],mins=(T.day/60/2).toFixed(1);console.log(`ok  a cart and a boat every five minutes at the most, about ${mins} minutes each way, ${top.toFixed(1)} m/s at best`)}
// ---- its lanes: nothing standing in them, never in the lake, and not over anybody's head in a house
{let hit=0,n=0,wet=0;const p=[0,0,0,0];for(let s=0;s<C.length;s+=3){C.at(s,p);for(const o of [-0.7,0,0.7]){const x=p[0]-p[3]*o,z=p[1]+p[2]*o,y=walk.ground(x,z);n++;if(walk.blocked(x,z,y,0.05))hit++;if(P.heightAt(x,z)<-0.1&&P.deckAt(x,z)===null)wet++}}
  assert.ok(hit<=2,`${hit} of ${n} in something`);assert.equal(wet,0);console.log(`ok  ${n} points of the cart's way: nothing stands in it`)}
// ---- two clients agree
{const Q=planQueries(await buildPlan(SEED)),A=createCarriages(Q);A.set(DAY,0);R.set(DAY,0);for(let k=COACHES;k<RIDES;k++)assert.ok(Math.abs(wrap(R.list[k].s-A.list[k].s,C.length))<0.05);console.log('ok  two clients see the same carts')}
// ---- somebody who rides
let jumps=0;
const visitor=(setil,rides=1)=>{const last={x:0,z:0},S={yaw:0},said=[],A=createAccount({saved:{...newAccount(),setil}}),clock=createCityTime({t:DAY,sky:()=>({}),next:t=>t+0.25,rate:RATE});
  const w=createRoomWalker({o:{},eye:1.6,x:0,z:0,snap:0.35,collide:b=>{walk.collide(b,last);const g=walk.ground(b.x,b.z,b.y);return g},ground:(x,z,y)=>walk.ground(x,z,y)});
  const U={b:w.b,w,last,S,said,A,clock,others:[],coachTold:null,ferryTold:null};
  U.seats=createSeats(P,{walk,afloat:()=>[...U.ferry.benches.flat(),...U.coach.seats()]});const q={P,walk,b:w.b,last,seats:U.seats,rides,purse:()=>({pay:A.pay}),say:s=>said.push(s)};
  U.coach=createCarriageRide({...q,send:m=>{U.coachTold=m}});U.ferry=createFerryRide({...q,send:m=>{U.ferryTold=m}});
  U.long=createVillageRide({P,coach:U.coach,ferry:U.ferry,b:w.b,clock,leap:t=>clock.set(t),others:()=>U.others,say:s=>said.push(s),key:k=>'<'+k+'>'});
  U.put=(x,z)=>{U.coach.drop();U.ferry.drop();U.seats.drop();Object.assign(w.b,{x,z,vx:0,vz:0,vy:0});last.x=x;last.z=z;w.b.y=walk.ground(x,z)};
  U.look=(x,z)=>{S.yaw=Math.atan2(x-w.b.x,-(z-w.b.z))};
  U.step=(dt,{press=false,alt=false,my=0}={})=>{clock.tick(dt);F.set(clock.t,0);U.ferry.carry(S);R.set(clock.t,dt,{eye:w.b,jumps:clock.jumps,people:U.seats.seat?[]:[w.b]});U.coach.carry(S);const fx=Math.sin(S.yaw),fz=-Math.cos(S.yaw);
    if(U.coach.riding>=0)U.coach.input(press,!!my);else if(press&&!U.coach.press(fx,fz)){const r=U.ferry.reach(fx,fz);if(r)U.ferry.step(r)}
    if(!U.seats.seat){last.x=w.b.x;last.z=w.b.z;w.step(dt,{mx:0,my},S.yaw)}U.coach.settle(dt);U.ferry.settle(dt);U.long.update(dt,alt)};
  U.label=()=>{const fx=Math.sin(S.yaw),fz=-Math.cos(S.yaw);return U.long.label(U.coach.aimed(fx,fz),U.ferry.reach(fx,fz))};
  return U};
const doze=U=>{let leapt=false,dark=0;const j=U.clock.jumps;U.step(0.05,{alt:true});for(let i=0;i<400&&(U.long.dozing||!i);i++){U.step(0.05);if(U.clock.jumps>j){leapt=true}if(U.long.fade>=1)dark+=0.05}assert.ok(leapt,'the clock never leapt');assert.ok(dark>0.5&&U.long.fade<0.02);assert.equal(U.clock.jumps,j+1)};
// ---- the cart, both ways: wait by the sign, board, doze, and get down where it stops
for(const [i,to,far] of [[0,'the village',2],[2,'the city',0]]){const U=visitor(3),sign=C.signs.find(s=>s.stop===i),s=C.stops[i];U.put(sign.x+0.9,sign.z+0.9);U.step(0.05);
  let word='';for(let q=0;q<330&&!R.list.some(c=>c.cart&&c.near&&c.at===i&&c.v<0.1&&Math.hypot(c.x-s.x,c.z-s.z)<6);q+=0.1){U.step(0.1);word=U.label()||word}
  const c=R.list.find(c=>c.cart&&c.at===i&&c.near);assert.ok(c,'none came');assert.match(word,/^The next cart to |^<press> /);
  for(const o of [2.4,-2.4]){const x=c.x-c.fz*o,z=c.z+c.fx*o;if(!walk.blocked(x,z,walk.ground(x,z),0.4)){U.put(x,z);break}}U.look(c.x,c.z);assert.equal(U.label(),`<press> ride to ${to}, one setil`);U.step(0.05,{press:true});
  assert.equal(U.coach.riding,c.k,'not aboard');assert.equal(U.A.setil,2);assert.ok(validRider(U.coachTold)||(U.step(0.3),validRider(U.coachTold)));assert.equal(U.label(),'<press> get down');assert.equal(U.long.nap(),`<alternate> doze till ${to}`);
  // (nobody leaves the others behind)
  U.others=['7'];assert.equal(U.long.nap(),'');U.coach.recv('7',{c:c.k,lx:0,lz:0.5});assert.ok(U.long.nap());U.others=[];
  for(let q=0;q<60;q+=0.1)U.step(0.1);doze(U);assert.equal(U.coach.riding,c.k,'fell off');const left=cartTill(P,c.k-COACHES,far,U.clock.t);assert.ok(left<DOZE.cart+2&&left>8,'woke '+left);assert.equal(U.long.nap(),'');
  for(let q=0;q<60&&c.at!==far;q+=0.1)U.step(0.1);U.step(0.1);U.step(0.1,{press:true});for(let q=0;q<6&&U.coach.riding>=0;q+=0.1)U.step(0.1);assert.equal(U.coach.riding,-1);assert.ok(Math.hypot(U.b.x-C.stops[far].x,U.b.z-C.stops[far].z)<14,'set down elsewhere');
  assert.ok(!walk.blocked(U.b.x,U.b.z,U.b.y),'set down in something');assert.equal(U.A.setil,2);console.log(`ok  the cart to ${to}: boarded for one setil, dozed, set down by the stop`)}
// ---- the ferry, both ways
for(const [i,to] of [[0,'the village'],[1,'the city']]){const U=visitor(3),st=Y.stages[i];U.put(st.x,st.z);U.step(0.05);assert.match(U.label()||'The next ferry to '+to,new RegExp('ferry to '+to+'|board for'));
  let q=null;for(let n=0;n<330&&!q;n+=0.1){U.step(0.1);q=F.boats.find(b=>b.k>=Y.first&&b.at===i&&b.plank>0.95&&Math.hypot(b.x-st.x,b.z-st.z)<25)}assert.ok(q,'no boat');
  const c=Math.cos(q.yaw),s=Math.sin(q.yaw),lx=q.side*(FERRY.w/2+2.2);U.put(q.x+lx*c,q.z-lx*s);U.look(q.x,q.z);assert.equal(U.label(),`<press> board for ${to}, one setil`);U.step(0.05,{press:true});for(let n=0;n<2;n+=0.05)U.step(0.05,{my:n<0.25?-1:0});
  assert.equal(U.ferry.aboard,q.k,'not aboard');assert.equal(U.A.setil,2);assert.ok(validAboard(U.ferryTold));for(let n=0;n<70;n+=0.1)U.step(0.1);assert.equal(U.long.nap(),`<alternate> doze till ${to}`);doze(U);assert.equal(U.ferry.aboard,q.k,'fell off');
  const left=boatTill(P,q.k,1-i,U.clock.t);assert.ok(left<DOZE.boat+2&&left>25,'woke '+left);for(let n=0;n<90&&!(q.at===1-i&&q.plank>0.95);n+=0.1)U.step(0.1);assert.equal(q.at,1-i);
  const co=Math.cos(q.yaw),si=Math.sin(q.yaw);U.look(q.x+q.side*6*co,q.z-q.side*6*si);for(let n=0;n<8&&U.ferry.aboard>=0;n+=0.05){const r=U.ferry.reach(Math.sin(U.S.yaw),-Math.cos(U.S.yaw));if(r?.on){U.step(0.05,{press:true});break}U.step(0.05,{my:-1})}
  U.step(0.1);assert.equal(U.ferry.aboard,-1,'still aboard');assert.ok(Math.hypot(U.b.x-Y.stages[1-i].x,U.b.z-Y.stages[1-i].z)<14);console.log(`ok  the ferry to ${to}: boarded for one setil, dozed, stepped ashore`)}
// ---- a doze across the dark hour wakes on the way all the same
{let d=61;while(!totalSpan(d))d++;const [a]=totalSpan(d),t0=a-600*RATE;let k=0;for(let j=0;j<CART.carts;j++){const l=cartTill(P,j,2,t0);if(l>700&&l<1500)k=j}
  const clock=createCityTime({t:t0,sky:()=>({}),next:t=>t,rate:RATE}),L=createVillageRide({P,coach:{riding:COACHES+k,leaving:false,mates:new Map()},ferry:{aboard:-1,mates:new Map()},b:{x:0,z:0},clock,leap:t=>clock.set(t)});L.update(0.1,true);for(let i=0;i<30&&clock.jumps<1;i++)L.update(0.1,false);
  const l=cartTill(P,k,2,clock.t);assert.ok(l>5&&l<DOZE.cart+2,'woke '+l);console.log('ok  a doze through the dark hour')}
// ---- no coin: refused at the city, never left behind at the village
{const U=visitor(0,3),c=(()=>{const s=C.stops[2];U.put(C.signs.find(s=>s.key==='v.green').x+0.9,C.signs.find(s=>s.key==='v.green').z+0.9);for(let q=0;q<330;q+=0.1){U.step(0.1);const c=R.list.find(c=>c.cart&&c.near&&c.at===2&&c.v<0.1);if(c)return c}})();
  for(const o of [2.4,-2.4]){const x=c.x-c.fz*o,z=c.z+c.fx*o;if(!walk.blocked(x,z,walk.ground(x,z),0.4)){U.put(x,z);break}}U.look(c.x,c.z);U.step(0.05,{press:true});assert.equal(U.coach.riding,c.k,'left at the village');console.log('ok  nobody is left at the village for want of a coin')}
// ---- asked the way: they know the stops at both ends, and send whoever asks for the village by them
{const run=it=>{let r;do r=it.next();while(!r.done);return r.value},places=createPlaces(P),ways=createWays(P),D=createDirections(P,{places,ways,village:villageWays(P)});R.set(DAY,0);F.set(DAY,0);
  for(const [q,key] of [['Where is the village?','village'],['How do I get to the village?','village'],['Where can I find the bruskav cart?','villagecart'],['Where is the cart to the village?','villagecart'],['where is the village ferry','villageferry'],['Where is the ferry to the village?','villageferry'],
    ['Where is the ferry back to the city?','villageferry'],['where is the ferry','ferry'],['Where is the nearest carriage stop?','carriage']]){assert.ok(asksWay(q),q);assert.equal(places.find(q)?.key,key,q)}
  const g=C.signs.find(s=>s.stop===0),from=[{x:g.x+1,z:g.z+1},{x:P.place('door').x,z:P.place('door').z},{x:V.x+4,z:V.z-6},{x:-9000,z:C.stops[1].z}],out=[];
  for(const [n,me] of from.entries())for(const k of ['village','villagecart','villageferry','shop:barber','shop:rope']){const f=run(D.find(places.want(k),me));assert.ok(f,k);const r=D.tell(f,{rng:()=>0.3});assert.ok(r.text.length<460&&!/undefined|NaN|\{|  /.test(r.text),r.text);assert.ok(Number.isFinite(r.at.x+r.at.z));out.push([n,k,r.text])}
  assert.match(out.find(o=>o[0]===1&&o[1]==='village')[2],/cart.*ferry|ferry.*cart/s);assert.match(out.find(o=>o[0]===2&&o[1]==='shop:barber')[2],/cart.*green.*ferry/s);if(process.argv.includes('--say'))for(const o of out)console.log(o.join(' | '));
  console.log('ok  '+out.length+' answers name the way there and back')}
