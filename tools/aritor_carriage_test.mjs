// The carriages on Gado's Thoroughfare (src/aritor/{carriages,carriage-ride}.js) without a page: the timetable, a whole loop both ways clear of
// every building on the paving, a ride round with the room's own walker, the fare, stepping off, the dark hour and somebody in the way.
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {createSeats} from '../src/aritor/sit.js';
import {SEED,DAY_MINUTES} from '../src/aritor/config.js';
import {COACH,COACHES,coachAt,coachClock,totalSpan,inService,createCarriages} from '../src/aritor/carriages.js';
import {createCarriageRide,validRider} from '../src/aritor/carriage-ride.js';
import {newAccount,createAccount} from '../src/aritor/trade/account.js';
import {createRoomWalker,MOVE} from '../src/movement.js';

const P=planQueries(await buildPlan(SEED)),walk=createWalk(P),C=P.coach,R=P.coaches,RATE=1/(DAY_MINUTES*60),L=C.length;
const wrap=d=>d-Math.round(d/L)*L,DAY=61.6;
// ---- stops and timetable
{assert.ok(C.stops.length>=9);const signs=new Set(P.props.flat().filter(p=>p?.kind==='sign').map(p=>p.key));for(const s of C.stops)assert.ok(signs.has(s.key),'no sign for '+s.key);
  assert.ok(C.rounds.every(r=>r.speed>MOVE.walk&&r.speed<=3*MOVE.sprint),'pace');
  const called=[new Set(),new Set()];let top=0;
  for(const k of [0,COACH.each]){let was=coachAt(P,k,DAY,{});for(let i=1;i<=12000;i++){const n=coachAt(P,k,DAY+i*0.1*RATE,{}),d=wrap(n.s-was.s)*n.dir;assert.ok(d>-1e-6&&d<0.1*3*MOVE.sprint,'a leap '+d);top=Math.max(top,d/0.1);if(n.at>=0)called[k?1:0].add(n.at);was=n}}
  for(const c of called)assert.equal(c.size,C.stops.length,'not every stop');
  console.log(`ok  ${C.stops.length} stops on a ${(L/1000).toFixed(1)} km ring, both ways at ${C.rounds[0].speed.toFixed(1)} m/s (at most ${top.toFixed(1)})`)}
// ---- never off the paving, never into anything that stands: both lanes, and pulled over
{let off=0,hit=0,n=0,grade=0;const p=[0,0,0,0];
  for(const dir of [1,-1])for(const lane of [COACH.lane,COACH.pulled])for(let s=0;s<L;s+=1.5){C.at(s,p);const tx=p[2]*dir,tz=p[3]*dir,x=p[0]-tz*lane,z=p[1]+tx*lane;
    for(const [a,b] of [[-1.5,-1],[-1.5,1],[1.2,-1],[1.2,1],[3,-0.75],[3,0.75],[5,-0.4],[5,0.4]]){const qx=x+tx*a-tz*b,qz=z+tz*a+tx*b;n++;
      if(walk.blocked(qx,qz,walk.ground(qx,qz),0.05))hit++;if(P.coverAt(qx,qz)[0]<0.45)off++}
    C.at(s+2*dir,p);grade=Math.max(grade,Math.abs(walk.ground(p[0],p[1])-walk.ground(x+tz*lane,z-tx*lane))/2)}
  assert.equal(hit,0,`${hit} of ${n} points in something`);assert.equal(off,0,`${off} of ${n} points off the paving`);assert.ok(grade<0.14);console.log(`ok  ${n} points under carriage and beast: all paved, none in a wall or a post`)}
// ---- two clients, told apart only by their frames, see the same carriage at the same place
{const Q=planQueries(await buildPlan(SEED)),A=createCarriages(P),B=createCarriages(Q);let t=DAY,u=DAY;
  for(let i=0;i<600;i++){t+=0.05*RATE;A.set(t,0.05)}for(let i=0;i<200;i++){u+=0.15*RATE;B.set(u,0.15)}B.set(t,(t-u)/RATE);
  for(let k=0;k<COACHES;k++){assert.ok(Math.abs(wrap(A.list[k].s-B.list[k].s))<0.05,'two clients differ at '+k);assert.equal(A.list[k].lag,0)}console.log('ok  two clients agree')}
// ---- a visitor: the room's own walker, seats and ride
let t=DAY,jumps=0;
const body=(setil,rides=0)=>{const last={x:0,z:0},S={yaw:0},said=[],A=createAccount({saved:{...newAccount(),setil}});const w=createRoomWalker({o:{},eye:1.6,x:0,z:0,snap:0.35,collide:b=>{walk.collide(b,last);const g=walk.ground(b.x,b.z,b.y);if(b.y<g)b.y=g},groundAt:(x,z)=>walk.ground(x,z,w.b.y),sound:()=>{}});
  const V={w,b:w.b,last,S,said,sent:null,A,people:[]};V.seats=createSeats(P,{walk,afloat:()=>V.ride.seats()});
  V.ride=createCarriageRide({P,walk,b:w.b,last,seats:V.seats,rides,purse:()=>({pay:A.pay}),say:s=>said.push(s),send:q=>{V.sent=q}});
  V.put=(x,z)=>{V.ride.drop();V.seats.drop();Object.assign(w.b,{x,z,vx:0,vz:0,vy:0});last.x=x;last.z=z;w.b.y=walk.ground(x,z)};
  V.step=(dt,{press=false,my=0}={})=>{t+=dt*RATE;R.set(t,dt,{eye:w.b,jumps,people:[...V.people,...(V.seats.seat?[]:[w.b])]});V.ride.carry(S);
    if(V.ride.riding>=0){V.ride.input(press,!!my)}else if(press){const fx=Math.sin(S.yaw),fz=-Math.cos(S.yaw);V.ride.press(fx,fz)}
    if(!V.seats.seat)w.step(dt,{mx:0,my},S.yaw);V.ride.settle(dt);V.seats.update(dt)};
  V.look=(x,z)=>{S.yaw=Math.atan2(x-w.b.x,-(z-w.b.z))};
  return V};
const free=V=>{const b=V.b,g=walk.ground(b.x,b.z,b.y);return !walk.blocked(b.x,b.z,g)&&walk.inside(b.x,b.z)&&Math.abs(b.y-g)<0.05&&walk.land(b.x,b.z,g)};
// beside stop i, on the pavement of the lane going `dir`
const at=(i,dir,out=4.6)=>{const s=C.stops[i];return [s.x-s.tz*dir*out,s.z+s.tx*dir*out]};
// wait there until one stands, and get on
const board=(V,i,dir=1,limit=400)=>{V.put(...at(i,dir));for(let q=0;q<limit;q+=0.1){const c=R.list.find(c=>c.on&&c.dir===dir&&c.near&&Math.hypot(c.x-V.b.x,c.z-V.b.z)<3.6&&c.v<2);
  if(c){V.look(c.x,c.z);V.step(0.05,{press:true});return c}V.step(0.1)}return null};
// ---- aboard at the palace, round the whole loop
{const V=body(3),c=board(V,0);assert.ok(c,'none came');assert.equal(V.ride.riding,c.k);assert.ok(V.seats.seat);assert.equal(V.A.setil,2);
  let far=0,gone=0,secs=0,prev=c.s,r=0.3,seen=new Set();const yaw=V.S.yaw+c.yaw;
  while(gone<L){r=(r*7.13+0.17)%1;const dt=0.02+r*r*0.2;V.step(dt);secs+=dt;assert.ok(secs<2400,'the loop takes too long');assert.equal(V.ride.riding,c.k);gone+=wrap(c.s-prev);prev=c.s;if(c.at>=0)seen.add(c.at);
    far=Math.max(far,Math.hypot(V.b.x-V.seats.seat.x,V.b.z-V.seats.seat.z));assert.ok(Math.abs(Math.atan2(Math.sin(V.S.yaw+c.yaw-yaw),Math.cos(V.S.yaw+c.yaw-yaw)))<1e-6,'the view does not turn with it')}
  assert.ok(far<1e-6);assert.equal(seen.size,C.stops.length);assert.equal(V.A.setil,2,'charged twice');assert.ok(validRider(V.sent));
  const W=body(1);W.ride.recv('v',V.sent);W.ride.carry(W.S);const p=W.ride.peer('v');assert.ok(Math.hypot(p.x-V.b.x,p.z-V.b.z)<0.05,'a friend aboard is drawn elsewhere');W.ride.recv('v',null);assert.equal(W.ride.peer('v'),null);
  const w=W.ride.apply(V.ride.snap());assert.ok(Math.hypot(w.x-V.b.x,w.z-V.b.z)<0.05);assert.equal(W.ride.apply([99,0]),null);
  console.log(`ok  a whole loop aboard in ${(secs/60).toFixed(1)} minutes, one setil`)}
// ---- getting down, forty places round the ring: under way it slows first
{const V=body(9),c=board(V,3,-1);assert.ok(c);let n=0,most=0;
  while(n<40){for(let q=0;q<4+((n*7)%9);q+=0.1)V.step(0.1);const from=c.s;V.step(0.05);V.step(0.05,{press:n%2===0,my:n%2?-1:0});let secs=0;while(V.ride.riding>=0){V.step(0.05);secs+=0.05;assert.ok(secs<8,'would not let go')}
    most=Math.max(most,Math.abs(wrap(c.s-from)));assert.ok(!V.seats.seat);assert.ok(free(V),`set down in something at ${V.b.x|0},${V.b.z|0}`);const d=Math.hypot(V.b.x-c.x,V.b.z-c.z);assert.ok(d>1.6&&d<8,'set down '+d);
    // and it does not run over whoever just got down, who can walk off
    const was=[V.b.x,V.b.z];for(let i=0;i<20;i++)V.step(0.05);assert.ok(Math.hypot(V.b.x-was[0],V.b.z-was[1])<0.05,'pushed about');
    n++;V.look(c.x,c.z);for(let q=0;q<6&&V.ride.riding<0;q+=0.05){if(Math.hypot(c.x-V.b.x,c.z-V.b.z)>3.6){V.look(c.x,c.z);V.step(0.05,{my:-1})}else V.step(0.05,{press:true})}
    if(V.ride.riding<0){const s=c.s;V.put(...(()=>{const p=[0,0,0,0];C.at(s,p);return [p[0]-p[3]*c.dir*4.6,p[1]+p[2]*c.dir*4.6]})());V.step(0.05);V.look(c.x,c.z);V.step(0.05,{press:true})}
    assert.equal(V.ride.riding,c.k,`could not get back on (${n})`)}
  console.log(`ok  got down at ${n} places onto clear pavement, within ${most.toFixed(0)} m of asking`)}
// ---- the fare, and a wave
{const a=body(0),c=board(a,1);assert.ok(c);assert.equal(a.ride.riding,c.k);assert.match(a.said.at(-1),/remember us/);
  const b=body(0,3),d=board(b,1);assert.ok(d);assert.equal(b.ride.riding,-1);assert.match(b.said.at(-1),/one setil/);
  // hail one in the open between stops: it stops near, and can be boarded
  const V=body(5),e=R.list.find(c=>c.on&&c.dir===1&&c.v>6);assert.ok(e);const p=[0,0,0,0];C.at(e.s+14,p);V.put(p[0]-p[3]*4.6,p[1]+p[2]*4.6);let q=0;while(Math.hypot(e.x-V.b.x,e.z-V.b.z)>8.8&&q<200){V.step(0.05);q++}
  V.look(e.bx,e.bz);V.step(0.05,{press:true});for(let i=0;i<100;i++)V.step(0.05);assert.ok(e.v<0.1,'did not stop for a wave '+e.v);assert.ok(e.lag>0);
  for(let i=0;i<100&&Math.hypot(e.x-V.b.x,e.z-V.b.z)>3.5;i++){V.look(e.x,e.z);V.step(0.05,{my:-1})}V.look(e.x,e.z);V.step(0.05,{press:true});assert.equal(V.ride.riding,e.k);
  for(let i=0;i<1200;i++)V.step(0.1);assert.ok(e.lag<0.5,'never made up its time '+e.lag);console.log('ok  the fare, and a wave')}
// ---- somebody standing in the road
{const V=body(1);V.put(...at(5,1,12));jumps++;V.step(0.05);const e=R.list.find(c=>c.on&&c.dir===1&&c.v>6&&c.at<0),p=[0,0,0,0];C.at(e.s+30,p);const me={x:p[0]-p[3]*COACH.lane,z:p[1]+p[2]*COACH.lane};
  V.put(me.x,me.z);V.people.push({x:me.x,z:me.z});let least=1e9;for(let i=0;i<400;i++){V.step(0.05);const front=Math.hypot(e.bx-me.x,e.bz-me.z)-2.3;least=Math.min(least,front)}
  assert.ok(e.v<0.05,'still going');assert.ok(least>0.05,'run over: '+least);const lag=e.lag;assert.ok(lag>20);
  V.people.length=0;V.put(...at(5,1,9));for(let i=0;i<1500;i++){V.step(0.1);assert.ok(e.v<=COACH.vmax+1e-6)}assert.ok(e.lag<0.5,'behind by '+e.lag);
  assert.ok(Math.abs(wrap(e.s-coachAt(P,e.k,t,{}).s))<0.5);console.log(`ok  stood ${least.toFixed(1)} m short of somebody in the road, and made up ${lag.toFixed(0)} m after`)}
// ---- the dark hour
{let day=Math.floor(DAY);while(!totalSpan(day))day++;const [a,b]=totalSpan(day),mid=(a+b)/2;
  assert.equal(coachClock(mid,{}).pulled,1);for(const k of [0,5,9])assert.ok(Math.abs(wrap(coachAt(P,k,a+1e-4,{}).s-coachAt(P,k,b-1e-4,{}).s))<1e-3,'moved in the dark');
  let was=null,top=0;for(let u=a-40*RATE;u<b+(b-a)*5;u+=0.2*RATE){const s=coachAt(P,0,u,{}).s;if(was!==null){const d=wrap(s-was);assert.ok(d>-1e-4,'went back '+d);top=Math.max(top,d/0.2)}was=s}
  assert.ok(top<=3*MOVE.sprint,'too fast after '+top);const after=b+(b-a)*5;assert.ok(Math.abs(coachClock(after,{}).t-after)<1e-6,'never caught up');
  const A=createCarriages(P);A.set(mid,0);A.set(mid+2*RATE,2);for(const c of A.list)if(c.on){assert.ok(c.v<0.05);assert.equal(c.off,c.cart?0:COACH.pulled)}   // (the village's carts have a lane of their own)
  const out=f=>{let n=0;for(let k=0;k<COACHES;k++)if(inService(k,61+f))n++;return n};assert.ok(out(0.5)===16&&out(0.05)===4&&out(0.8)===8);
  console.log(`ok  they stand through the dark hour (${((b-a)/RATE/60).toFixed(1)} minutes), then catch up at no more than ${top.toFixed(1)} m/s; 16 out by day, 4 by night`)}
console.log('all good');
