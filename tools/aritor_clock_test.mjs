// The running clock of Aritor: how long a day is, that it never goes back, where the dial takes it, the morning after, the party's time, the
// dark hour and the save. node tools/aritor_clock_test.mjs
import assert from 'node:assert/strict';
import {skyState,skyAtTime,nextHour,HOUR_NAMES,MORNING,RATE} from '../src/aritor/hours.js';
import {createClock,createCityTime,visitStart,SAVE_KEY} from '../src/aritor/clock.js';
import {DAY_MINUTES,CROWD_BY_HOUR} from '../src/aritor/config.js';
import def from '../src/door-rooms/aritor.js';

const T0=skyState(0).t,city=(t=T0)=>createCityTime({t,sky:skyAtTime,next:nextHour,rate:RATE});

// a day of the city is half an hour of ours, and every hour of it comes in turn
{const C=city(Math.floor(T0)+MORNING),seen=[],days=[];C.onDay(d=>days.push(d));let was=C.t;
  for(let i=0;i<DAY_MINUTES*60*10;i++){C.tick(0.1);assert.ok(C.t>was);was=C.t;if(!(i%50)){const n=skyAtTime(C.t).name;if(seen[seen.length-1]!==n)seen.push(n)}}
  assert.ok(Math.abs(C.t-(Math.floor(T0)+MORNING+1))<1e-6,'a day in '+DAY_MINUTES+' minutes');
  assert.deepEqual(seen,['Morning','Midday','Late afternoon','Sunset','Dusk','Night','Morning']);assert.deepEqual(days,[Math.floor(T0)+1]);
  console.log('  a day ok')}

// nothing jumps as it runs: every number of the look moves a little at a time, round the clock and through an eclipse
{const step=RATE*0.5,keys=['eclipse','night','lamp','streak','coverK','dusk','mist','gush','shade','tide','crowd','clouds','winterK'];
  for(const [from,span] of [[Math.floor(T0),2],[skyState(3).t-0.5,1],[Math.floor(skyState(4).t)-32.2,1]]){let a=skyAtTime(from);
    for(let t=from+step;t<from+span;t+=step){const b=skyAtTime(t);
      for(const k of keys)assert.ok(Math.abs(b[k]-a[k])<0.03,k+' jumps at '+t+': '+a[k]+' to '+b[k]);
      assert.ok(Math.abs(b.sun.el-a.sun.el)<1.2,'sun jumps at '+t+' '+a.sun.el+' '+b.sun.el);a=b}}
  console.log('  nothing pops ok')}

// the dial: the next named hour as before, the eclipse the next winter month's, and never back
{const C=city(),names=[];let was=C.t;
  for(let i=1;i<=13;i++){C.dial(1);assert.ok(C.t>was,'never back');was=C.t;names.push(skyAtTime(C.t).name)}
  assert.deepEqual(names,Array.from({length:13},(_,i)=>HOUR_NAMES[(i+1)%6]));assert.equal(C.jumps,13);
  const m=city(Math.floor(T0)+1+MORNING);m.dial(1);assert.equal(skyAtTime(m.t).name,'Midday');
  const e=city(Math.floor(T0)+0.92);e.dial(1);const s=skyAtTime(e.t);assert.ok(s.total&&s.winter&&s.date.day>=15&&s.date.day<=17);
  e.tick(10);assert.ok(e.t>skyState(3).t-0.02&&skyAtTime(e.t).total,'time runs on in the dark');
  e.dial(1);assert.equal(skyAtTime(e.t).name,'Midday');assert.ok(!skyAtTime(e.t).winter&&skyAtTime(e.t).date.day===16);
  console.log('  dial ok')}

// the dark hour: shades down, the city stopped, and about how long it lasts
{const at=skyState(3).t;let part=null,end=null,dark=null,out=null;
  for(let t=at-0.4;t<at+0.4;t+=0.0005){const s=skyAtTime(t);if(s.eclipse>0.001){part??=t;end=t}if(s.total){dark??=t;out=t;assert.equal(s.name,'Eclipse');assert.ok(s.shade>0.998&&s.lamp>0.85)}}
  const hours=(end-part)*23.42,total=(out-dark)*23.42*60;
  assert.ok(hours>4&&hours<12,'partial hours '+hours);assert.ok(total>40&&total<160,'total minutes '+total);
  console.log('  eclipse ok: '+hours.toFixed(1)+' h, total '+total.toFixed(0)+' min ('+(total/23.42/60*DAY_MINUTES*60).toFixed(0)+' s of ours)')}

// streets by night
assert.ok(CROWD_BY_HOUR[2]<0.1&&skyAtTime(Math.floor(T0)+0.02).crowd<0.1);assert.equal(skyAtTime(Math.floor(T0)+0.02).gush,1);

// the save, and the morning after
{const kept={},clock=createClock({load:(k,d)=>k in kept?kept[k]:d,save:(k,v)=>kept[k]=v});
  const first=visitStart({saved:clock.loadDay(),opening:T0,morning:MORNING});assert.equal(first,T0);
  const C=city(first);C.tick(60);clock.saveDay(C.t);assert.equal(kept[SAVE_KEY],C.t);
  const next=visitStart({saved:clock.loadDay(),opening:T0,morning:MORNING});
  assert.equal(next,Math.floor(C.t)+1+MORNING);assert.equal(skyAtTime(next).name,'Morning');
  clock.saveDay(C.t-3);assert.equal(kept[SAVE_KEY],C.t,'only forward');
  assert.equal(visitStart({saved:'junk',market:40,opening:T0,morning:MORNING}),41+MORNING);
  console.log('  save ok')}

// a party: the leader's time goes round, the host keeps it, and a joiner stays with it
{const room={members:new Map([['a',1],['b',1]]),shared:null},sent=[],io={publish:(op,f,to)=>sent.push([to,f.data]),leader:()=>'a'};
  const say=(id,data)=>def.hostEvent({i:0,kind:'time',data},id,room,io);
  const A=city(),B=city(Math.floor(T0)+40+MORNING);
  say('b',{t:B.t,step:0});assert.equal(room.shared,null,'only the leader tells the time');
  say('a',{t:A.t,step:0});assert.equal(room.shared.t,A.t);assert.deepEqual(sent.map(q=>q[0]),['b']);
  assert.ok(B.follow(room.shared.t,true));assert.equal(B.t,A.t,'a joiner takes the party\'s time');
  // half an hour of ticking at different frame rates, with the leader telling every two seconds
  let worst=0;
  for(let i=0;i<30*600;i++){const dt=1/30;A.tick(dt);if(i%2===0)B.tick(dt*2*(i>9000?0.85:1.1));   // theirs runs fast, then slow
    if(i%60===0){say('a',{t:A.t,step:0});const was=B.t;B.follow(room.shared.t);assert.ok(B.t>=was-1e-12,'never back')}
    worst=Math.max(worst,Math.abs(A.t-B.t)/RATE)}
  assert.ok(worst<1.5,'within a second or two: '+worst.toFixed(2)+' s');
  // a dial turned by the other: they tell where it leapt
  B.dial(1);say('b',{t:B.t,step:1,jump:true});assert.equal(room.shared.t,B.t);A.follow(room.shared.t,true);assert.equal(A.t,B.t);assert.equal(room.shared.step,1);
  const was=room.shared.t;say('a',{t:was-0.01,step:1});assert.equal(room.shared.t,was,'the host keeps only later times');
  for(const bad of [null,{},{t:'5'},{t:-1},{t:NaN}])say('a',bad);assert.equal(room.shared.t,was);
  // the older message is as it was
  def.hostEvent({i:0,kind:'hour',data:2},'b',room,io);assert.equal(room.shared.step,2);
  console.log('  party ok, worst drift '+worst.toFixed(2)+' s')}

// what a frame costs
{const C=city();const a=performance.now(),N=20000;for(let i=0;i<N;i++){C.tick(1/60);C.state()}
  const us=(performance.now()-a)/N*1000;assert.ok(us<500,'cheap');console.log('  '+us.toFixed(1)+' microseconds a frame for the time and the sky\'s numbers')}
console.log('aritor clock ok');
