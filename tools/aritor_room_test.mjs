// The visit to Aritor. Part 1 (node): the real walker and collide code walk the real plan from the door through the woods to the ring, the palace,
// the square and the harbor and once round Gado's Thoroughfare, never sinking and never sticking. Part 2 (Chromium, needs a built index.html):
// the room itself: arrival, the dial and the dates, the ring achievement's rule, and two visits that give their GPU memory back.
// node tools/aritor_room_test.mjs [--node]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import * as THREE from 'three';
import {createLife} from '../src/aritor/life.js';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {coastZ} from '../src/aritor/gardens.js';
import {createWalk,createRing} from '../src/aritor/walk.js';
import {createRoomWalker,MOVE,scaleFor} from '../src/movement.js';
import {createFly,leadsOut} from '../src/aritor/fly.js';
import {WORLD,LAND} from '../src/aritor/config.js';
import {skyState} from '../src/aritor/hours.js';
import {mulberry32} from '../src/lib/rng.js';
import {seedCrawler} from './aritor_seed.mjs';

const P=planQueries(await buildPlan(7)),W=createWalk(P),door=P.place('door');

/* ---- finding a way: A* over a 3 m lattice, every edge checked in half-meter steps with the game's own rule ---- */
const G=3,key=(i,j)=>i*8192+j;
const clear=(ax,az,x,z)=>{const n=Math.ceil(Math.hypot(x-ax,z-az)/0.45);let px=ax,pz=az;for(let k=1;k<=n;k++){const nx=ax+(x-ax)*k/n,nz=az+(z-az)*k/n;if(!W.allowed(nx,nz,px,pz))return false;px=nx;pz=nz}return true};
function route(a,b,near=4,limit=400000){
  const heap=[],push=e=>{heap.push(e);for(let i=heap.length-1;i;){const p=(i-1)>>1;if(heap[p].f<=heap[i].f)break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;for(let i=0;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[i].f<=heap[c].f)break;[heap[c],heap[i]]=[heap[i],heap[c]];i=c}}return top};
  const h=(x,z)=>Math.hypot(b.x-x,b.z-z),seen=new Map([[key(0,0),0]]);push({i:0,j:0,x:a.x,z:a.z,g:0,f:h(a.x,a.z),from:null});
  for(let n=0;heap.length&&n<limit;n++){
    const c=pop();
    if(h(c.x,c.z)<near){const out=[];for(let q=c;q;q=q.from)out.push(q);return out.reverse()}
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){if(!di&&!dj)continue;const i=c.i+di,j=c.j+dj,k=key(i+4096,j+4096),g=c.g+Math.hypot(di,dj)*G;
      if(seen.has(k)&&seen.get(k)<=g)continue;const x=a.x+i*G,z=a.z+j*G;if(!clear(c.x,c.z,x,z))continue;seen.set(k,g);push({i,j,x,z,g,f:g+h(x,z)*1.15,from:c})}
  }
  return null;
}

/* ---- walking it with the shared walker ---- */
const last={x:door.x,z:door.z-1.8};
const walker=createRoomWalker({o:{},eye:1.6,x:last.x,z:last.z,snap:0.35,collide:b=>{W.collide(b,last);const g=W.ground(b.x,b.z);if(b.y<g)b.y=g},groundAt:W.ground});
const b=walker.b;b.y=W.ground(b.x,b.z);
let frames=0;const trail=[{x:b.x,z:b.z}];
function step(yaw,sprint=true){
  walker.step(1/30,{mx:0,my:-1,sprint},yaw);frames++;
  assert.ok(Number.isFinite(b.x+b.y+b.z),'position is a number');
  assert.ok(b.y>=W.ground(b.x,b.z)-0.02,`fell through at ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  assert.ok(P.heightAt(b.x,b.z)>-1.3||P.deckAt(b.x,b.z)!==null,`in deep water at ${b.x},${b.z}`);
}
function follow(path,label,each,close=1.2){
  for(const p of path){
    let n=0;
    while(Math.hypot(p.x-b.x,p.z-b.z)>close){step(Math.atan2(p.x-b.x,-(p.z-b.z)),Math.hypot(p.x-b.x,p.z-b.z)>3);each?.();
      assert.ok(++n<400,`stuck walking to ${label} at ${b.x.toFixed(1)},${b.z.toFixed(1)}, heading ${p.x},${p.z}`)}
    trail.push({x:b.x,z:b.z});
  }
}
const go=(to,label,near=4,each)=>{const r=route({x:b.x,z:b.z},to,near);assert.ok(r,`no way to ${label}`);follow(r,label,each);assert.ok(Math.hypot(to.x-b.x,to.z-b.z)<near+2,label+' reached')};
const spot=(id,lx=0,lz=0,n=0)=>{const p=P.places.filter(q=>q.id===id)[n],[x,z]=toWorld(p,lx,lz);return {x,z}};

/* ---- the people: a market by day and by night, with stand-in materials ---- */
{
  const mat=()=>new THREE.MeshBasicMaterial(),L=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await L.warm(async()=>{});
  const m=P.markets[0],eye=new THREE.Vector3(m.x,P.heightAt(m.x,m.z)+1.6,m.z),count={};
  for(const hour of [4,2]){for(let i=0,t=hour*100;i<300;i++)L.update(1/30,t+=1/30,eye,{state:{hour},tide:0});
    const walkers=L.lists.walkers.filter(w=>w.on),guards=L.lists.guards.filter(g=>g.on);count[hour]=L.stats.people;
    assert.ok(walkers.every(w=>Number.isFinite(w.x+w.y+w.z+w.yaw)),'walkers have places');
    assert.equal(guards.length%2,0,'guards walk in pairs');}
  assert.ok(count[4]>30&&count[4]>count[2],`the market is busier by day (${count[4]} vs ${count[2]})`);
  L.dispose();console.log('  people about');
}
assert.ok(!W.blocked(b.x,b.z),'the arrival spot is free');
for(let i=2;i<P.path.length;i+=2)go({x:P.path[i],z:P.path[i+1]},'the woods path '+i/2,6);
console.log('  woods path walked');
const pal=P.place('palace');
go(spot('palace',0,-pal.d/2-4),'the palace steps',3);
assert.ok(Math.abs(b.y-pal.y)<1.5,`on the palace platform (${b.y.toFixed(1)} vs ${pal.y.toFixed(1)})`);
console.log('  palace steps climbed');
// from the forecourt round both sides of the palace, through the gardens, to the bay promenade; and no way over the cliff there
for(const s of [-1,1]){
  const side=s<0?'west':'east';
  go(spot('palace',0,-pal.d/2-60),'the forecourt',6);
  for(const [lx,lz] of [[232,-120],[232,150],[110,200],[13,240]])go(spot('palace',s*lx,lz),`the ${side} gardens ${lx},${lz}`,6);
  go(spot('palace',s*13,coastZ(s*13)-6),`the bay promenade from the ${side}`,5);
  assert.ok(Math.abs(b.y-pal.y)<3,'the rear garden is level with the palace '+b.y);
}
{
  const rail=P.garden.filter(g=>g.kind==='balustrade');let tried=0,least=1e9;
  for(const g of rail){
    // straight at the water from 6 m inside each length of the balustrade
    let nx=-Math.sin(g.yaw),nz=-Math.cos(g.yaw);if(P.shoreAt(g.x+nx*6,g.z+nz*6)>P.shoreAt(g.x-nx*6,g.z-nz*6)){nx=-nx;nz=-nz}
    for(const turn of [-0.6,0,0.6]){const at={x:g.x-nx*4,z:g.z-nz*4},from={...at};if(W.blocked(at.x,at.z))continue;tried++;
      const dx=nx*Math.cos(turn)-nz*Math.sin(turn),dz=nz*Math.cos(turn)+nx*Math.sin(turn);
      const top=W.ground(at.x,at.z);for(let i=0;i<80;i++){at.x+=dx*.15;at.z+=dz*.15;W.collide(at,from)}
      least=Math.min(least,P.shoreAt(at.x,at.z));assert.ok(W.ground(at.x,at.z)>top-4,`off the cliff at ${at.x|0},${at.z|0}`)}
  }
  assert.ok(tried>200&&least>9,`the balustrade holds (${tried} tries, nearest the water ${least.toFixed(1)} m)`);
  console.log(`  gardens walked both ways to the bay; the balustrade holds (${tried} tries, never nearer the water than ${least.toFixed(1)} m)`);
}
go(spot('square',0,-12),'the square',6);console.log('  square reached');
const fish=P.places.find(p=>p.id==='market'&&p.kind==='fish');
go({x:fish.x,z:fish.z-7},'the harbor market',8);console.log('  harbor reached');

// wander anywhere for a while, then go home the way you came: nothing may hold you
{
  const r=mulberry32(5),from=trail.length;let yaw=0;
  for(let i=0;i<4000;i++){if(i%60===0)yaw=r()*Math.PI*2;step(yaw);if(i%3===0)trail.push({x:b.x,z:b.z})}
  const back=trail.slice(from-1).reverse();let px=b.x,pz=b.z;
  for(const p of back){assert.ok(clear(px,pz,p.x,p.z)||Math.hypot(p.x-px,p.z-pz)<8,'the way back is open');px=p.x;pz=p.z}
  // (in his own footsteps: a wider berth would cut the corners he slid round)
  follow(back,'the way back',null,0.6);console.log('  wandered and returned');
}
// the West Gate stands open, and it is the way through: the wall beside it stops a walker, from either side
{
  const gate=P.place('gate'),c=Math.cos(gate.yaw),s=Math.sin(gate.yaw),along=(q,side)=>({x:gate.x+q*s+side*c,z:gate.z+q*c-side*s});
  for(const [from,to] of [[26,-46],[-46,26]]){const a=along(from,0),z=along(to,0),at={...a},was={...a};let n=0;for(;Math.hypot(at.x-z.x,at.z-z.z)>1.5&&n<900;n++){const d=Math.hypot(z.x-at.x,z.z-at.z);at.x+=(z.x-at.x)/d*.15;at.z+=(z.z-at.z)/d*.15;W.collide(at,was)}
    assert.ok(n<900,'through the West Gate from '+(from>0?'the city':'the country'))}
  for(const w of P.places.filter(p=>p.id==='wall'&&P.shoreAt(p.x,p.z)>12).filter((_,i)=>i%9===0))for(const f of [-1,1]){const n=[Math.sin(w.yaw)*f,Math.cos(w.yaw)*f],at={x:w.x-n[0]*5,z:w.z-n[1]*5},was={...at};if(W.blocked(at.x,at.z))continue;
    for(let i=0;i<70;i++){at.x+=n[0]*.15;at.z+=n[1]*.15;W.collide(at,was)}assert.ok((at.x-w.x)*n[0]+(at.z-w.z)*n[1]<.5,`the West Wall stops a walker at ${w.x|0},${w.z|0}`)}
  console.log('  the West Gate stands open, and the wall beside it holds');
}
// Gado's Thoroughfare, all the way round: the tally fills only for the whole loop
{
  const ring=createRing(P),R=P.ring.pts,n=R.length/4;
  let i0=0,d0=1e9;for(let i=0;i<n;i++){const d=Math.hypot(R[i*4]-b.x,R[i*4+2]-b.z);if(d<d0){d0=d;i0=i}}
  const open=i=>{const k=((i%n)+n)%n,x=R[k*4],z=R[k*4+2],nx=R[((k+1)%n)*4]-x,nz=R[((k+1)%n)*4+2]-z,l=Math.hypot(nx,nz)||1;
    for(const off of [0,2,-2,4,-4,6,-6]){const px=x-nz/l*off,pz=z+nx/l*off;if(!W.blocked(px,pz,undefined,0.6)&&W.land(px,pz))return {x:px,z:pz}}return null};
  go(open(i0),'the ring',5);
  let half=false;
  for(let s=6;s<=n+6;s+=6){const p=open(i0+s)||open(i0+s+2)||open(i0+s+4);assert.ok(p,'ring station '+s);go(p,'ring station '+(i0+s)%n,4,()=>{if(frames%6===0)ring.visit(b.x,b.z)});
    if(!half&&s>n/2){half=true;assert.ok(!ring.done&&ring.left>ring.bins*0.3,'half a loop is not the loop')}}
  assert.ok(ring.done,`the whole ring counts (${ring.left} of ${ring.bins} stretches left)`);
  console.log(`  ring walked (${(P.ring.length/1000).toFixed(1)} km, ${ring.bins} stretches)`);
}
// the dial's count wraps through the six hours, and the date turns
{
  const names=Array.from({length:13},(_,i)=>skyState(i).name);
  assert.deepEqual(names.slice(0,7),['Sunset','Dusk','Night','Eclipse','Midday','Late afternoon','Sunset']);
  const day=i=>skyState(i).title+skyState(i).year;
  assert.ok(day(0)===day(1)&&day(1)===day(2),'one evening, one date');
  assert.notEqual(day(2),day(3));assert.notEqual(day(3),day(4));assert.ok(day(4)===day(6),'the next evening is the same day as its noon');assert.notEqual(day(0),day(6));
  console.log('  dial and dates ok');
}
// the shared hour: the host only lets the count go forward, hands it to the others and keeps it for late comers
{
  const def=(await import('../src/door-rooms/aritor.js')).default,sent=[],room={members:new Map([['a',1],['b',2]])},io={publish:(op,m,to)=>sent.push([to,m.data])};
  for(const data of [1,1,0,9999,-1,'2',2])def.hostEvent({i:0,kind:'hour',data},'a',room,io);
  assert.deepEqual(sent,[['b',1],['b',2]]);assert.deepEqual(room.shared,{step:2});
  console.log('  shared hour ok');
}
// flying (temporary, src/aritor/fly.js): up, fast, held inside the limits, and always back down onto ground one can walk from
{
  const home={x:door.x,z:door.z-1.8},fly=createFly(W,home),f={x:home.x,z:home.z,y:W.ground(home.x,home.z),vx:0,vy:0,vz:0},yaw=Math.PI/2;   // east
  const run=(sec,input={},y=yaw)=>{for(let i=0;i<sec*60;i++){fly.step(1/60,f,input,y,0);if(fly.mode!=='walk')assert.ok(f.y>=W.ground(f.x,f.z)-1e-6,'under the ground')}};
  run(0.1,{fly:true});run(2);assert.equal(fly.mode,'fly');assert.ok(Math.abs(f.y-W.ground(home.x,home.z)-2)<0.1,'lifts 2 m and hovers: '+f.y);
  run(8,{jump:true});const sprint=MOVE.sprint*scaleFor(1.6),speed=()=>Math.hypot(f.vx,f.vz);
  run(0.4,{my:-1});assert.ok(speed()>0.9*3*sprint,'up to speed in 0.4 s');run(1,{my:-1,sprint:true});assert.ok(Math.abs(speed()-3*sprint)<0.01,'3x sprint');
  run(0.4);assert.ok(speed()<0.1*3*sprint,'stops in 0.4 s');const h=f.y;run(2);assert.ok(Math.abs(f.y-h)<0.1,'no gravity');
  run(60,{jump:true});assert.equal(f.y,600,'ceiling');run(260,{my:-1});assert.equal(f.x,WORLD.x0+WORLD.size+300,'margin');
  run(60,{crouch:true});assert.ok(Math.abs(f.y-1)<0.01,'1 m over the lake: '+f.y);
  // tapping again mid-fall flies again
  run(20,{jump:true});run(0.1,{fly:true});run(1);assert.equal(fly.mode,'fall');run(0.1,{fly:true});run(1);assert.equal(fly.mode,'fly');assert.ok(Math.abs(f.vy)<0.1,'caught');

  const r=mulberry32(21),spots=[];
  for(const p of P.places)if(spots.length<10&&p.w>8)spots.push([p.x,p.z,'roof']);
  for(let i=0;i<P.lots.length&&spots.length<22;i+=P.lots.length/12|0)spots.push([P.lots[i-i%12],P.lots[i-i%12+1],'roof']);
  while(spots.length<34){const x=WORLD.x0+r()*WORLD.size,z=WORLD.z0+r()*WORLD.size;if(P.heightAt(x,z)<-3)spots.push([x,z,'bay'])}
  while(spots.length<42){const x=LAND.x0+r()*(LAND.x1-LAND.x0),z=LAND.z0+r()*(LAND.z1-LAND.z0);if(P.shoreAt(x,z)>0)spots.push([x,z,'country'])}
  for(const [x,z] of [[LAND.x0-300,LAND.z0-300],[WORLD.x0+WORLD.size+300,0]])spots.push([x,z,'margin']);
  while(spots.length<50)spots.push([WORLD.x0+r()*WORLD.size,WORLD.z0+r()*WORLD.size,'any']);
  let worst=0,far=0,fastest=0,hit=0,ms=0;
  for(const [n,[x,z,kind]] of spots.entries()){
    fly.reset();run(0.05,{},0);run(0.1,{fly:true});Object.assign(f,{x,z,y:Math.max(0,P.heightAt(x,z))+(n%3?30+r()*200:2),vx:0,vy:0,vz:0});run(0.05);
    const a=performance.now();fly.step(1/60,f,{fly:true},0,0);ms=Math.max(ms,performance.now()-a);const to={...fly.target};
    let t=0,v=0;while(fly.mode==='fall'){v=Math.max(v,-f.vy);const y=f.y,vy=f.vy;fly.step(1/60,f,{},0,0);if(fly.mode==='walk')hit=Math.max(hit,-vy);assert.ok((t+=1/60)<200,'never lands '+kind)}
    worst=Math.max(worst,t);fastest=Math.max(fastest,v);far=Math.max(far,Math.hypot(to.x-x,to.z-z));
    const where=`${kind} ${x.toFixed(0)},${z.toFixed(0)} -> ${f.x.toFixed(1)},${f.z.toFixed(1)}`;
    assert.ok(Math.hypot(f.x-to.x,f.z-to.z)<0.01,'over the spot by touchdown: '+where);
    assert.ok(W.allowed(f.x,f.z,f.x,f.z)&&!W.blocked(f.x,f.z)&&Math.abs(f.y-W.ground(f.x,f.z))<0.01,'a spot to stand on: '+where);
    assert.ok(leadsOut(W,f.x,f.z,40),'a spot to walk from: '+where);
    // and the real walker gets somewhere from it
    let got=0;for(let k=0;k<8&&got<6;k++){const b={x:f.x,z:f.z},from={...b};for(let i=0;i<90;i++){b.x+=Math.sin(k*Math.PI/4)*0.12;b.z+=Math.cos(k*Math.PI/4)*0.12;W.collide(b,from)}got=Math.max(got,Math.hypot(b.x-f.x,b.z-f.z))}
    assert.ok(got>=4,'the walker walks on: '+where+' '+got.toFixed(1));
  }
  assert.ok(fastest<=45.01&&hit<6,`fall ${fastest} touchdown ${hit}`);
  console.log(`  fly ok: ${(3*sprint).toFixed(1)} m/s; 50 landings, longest ${worst.toFixed(1)} s, farthest drift ${far.toFixed(0)} m, fastest fall ${fastest.toFixed(0)} m/s, touchdown ${hit.toFixed(1)} m/s, spot search worst ${ms.toFixed(0)} ms`);
}
console.log(`walk ok: ${frames} frames`);
if(process.argv.includes('--node'))process.exit(0);

/* ---------- part 2: the room in the built game ---------- */
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
let chromium;try{({chromium}=createRequire(import.meta.url)('playwright'))}catch{({chromium}=createRequire('/')('playwright'))}
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await br.newPage({viewport:{width:480,height:270}}),errs=[];pg.setDefaultTimeout(0);
pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.addInitScript(()=>{window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');
  // drive the game's frames by hand, and keep count of what lives on the graphics card
  window.requestAnimationFrame=fn=>{window.nextFrame=fn};
  setInterval(()=>{if(window.nextFrame&&!window.hold)window.nextFrame(window.testClock=(window.testClock??performance.now())+32)},40);
  const C=HTMLCanvasElement.prototype,get=C.getContext;C.getContext=function(t,a){const g=get.call(this,t,a);if(g&&/webgl/.test(t)&&!g.__counted){g.__counted=1;const live=window.__gl={};
    for(const n of ['Buffer','Texture','Program','Framebuffer']){const set=new Set(),mk=g['create'+n].bind(g),rm=g['delete'+n].bind(g);live[n]=0;g['create'+n]=()=>{const o=mk();set.add(o);live[n]=set.size;return o};g['delete'+n]=o=>{set.delete(o);live[n]=set.size;rm(o)}}}return g}});
await seedCrawler(pg);
await pg.goto(pathToFileURL(root+'/index.html').href+'?intro=0',{timeout:120000});
await pg.waitForFunction(()=>window.__game?.genFloor,null,{timeout:120000,polling:200});
await pg.evaluate(()=>{delete window.__game.ACH.aritorRing;window.__game.startRun('ar1',1,true)});
const enter=async()=>{
  assert.ok(await pg.evaluate(()=>window.__game.previewRoom('aritor',7)),'the room opens');
  await pg.waitForFunction(()=>window.__game.ROOMS.state()?.world&&window.__game.ROOMS.state().t>0.3,null,{polling:500,timeout:600000});
};
const counts=()=>pg.evaluate(()=>({...window.__gl}));
const held=[];let ended=0;
// the floor left behind goes on compiling its own shaders for a while: count once that has stopped
const settled=async()=>{let was=-1;for(let same=0;same<3;){await pg.waitForTimeout(2000);const n=(await counts()).Program;same=n===was?same+1:0;was=n}};
for(let visit=0;visit<2;visit++){
  await enter();
  const r=await pg.evaluate(async()=>{
    const S=window.__game.ROOMS.state(),C=S.world,wait=ms=>new Promise(r=>setTimeout(r,ms));
    const start={x:S.walker.b.x,z:S.walker.b.z,y:S.walker.b.y,step:S.step,done:S.test.ring.done,left:S.test.ring.left,bins:S.test.ring.bins};
    const opened={name:S.time().name,day:S.time().day,t:S.time().t};
    const seen=[];for(let n=1;n<=7;n++){S.partyInput('hour',n);seen.push([S.step,C.W.state.name])}
    S.partyInput('hour',3);const back=S.step;
    // somewhere far off, to see the streets stream in under the walker; then the cost of a frame's update on the processor
    const at=S.test.at('square',0,-12);S.test.put(at.x,at.z,0,0);
    window.hold=true;const Z={mx:0,my:-1,press:0,lx:0.3,ly:0,sprint:true},ms=[];
    for(let i=0;i<300;i++){const a=performance.now();S.update(1/60,Z);ms.push(performance.now()-a);if(i%20===0)await wait(1)}
    window.hold=false;ms.sort((a,b)=>a-b);
    const b=S.walker.b;
    return {start,opened,ended:S.time().t,seen,back,ms:{mean:ms.reduce((a,v)=>a+v,0)/ms.length,p95:ms[285],worst:ms[299]},under:b.y-S.test.walk.ground(b.x,b.z),hud:document.getElementById('wofAnn')?.textContent};
  });
  console.log('visit',visit+1,'update() ms',JSON.stringify(r.ms,(k,v)=>typeof v==='number'?+v.toFixed(2):v),'date banner:',r.hud);
  assert.ok(r.under>-0.05,'never under the ground');
  assert.equal(r.start.step,0);assert.ok(!r.start.done&&r.start.left>=r.start.bins-3,'no ring award on arrival');
  // the first visit opens at sunset; the next on the morning after it ended, from where the dial goes on to midday
  assert.equal(r.opened.name,visit?'Morning':'Sunset');
  if(visit)assert.ok(r.opened.day>ended,'a new day');ended=Math.floor(r.ended);
  assert.deepEqual(r.seen.map(q=>q[1]),visit?['Midday','Late afternoon','Sunset','Dusk','Night','Eclipse','Midday']:['Dusk','Night','Eclipse','Midday','Late afternoon','Sunset','Dusk']);
  assert.equal(r.back,7,'the hour only goes forward');
  held.push(await counts());
  await pg.evaluate(()=>window.__game.roomLeave());await settled();
  assert.ok(await pg.evaluate(()=>window.__game.state==='play'&&!document.getElementById('wofAnn')?.classList.contains('on')),'nothing lingers');
  held.push(await counts());
}
console.log('gl objects in/out:',JSON.stringify(held));
for(const k of ['Buffer','Texture','Program','Framebuffer'])assert.ok(held[3][k]<=held[1][k]+2,`${k} come back after the second visit (${held[1][k]} -> ${held[3][k]})`);
assert.deepEqual(errs.filter(e=>!/GL Driver|favicon|net::|Failed to load|URL scheme "file"/.test(e)),[]);
await br.close();
console.log('room ok');
