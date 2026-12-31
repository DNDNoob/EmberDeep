// The way to the village in the built game (docs/aritor.md "The way to the village"), in Chromium: the cart and the ferry taken with the keyboard,
// the doze, a mount left standing in the cart's lane, and two players on one cart. Needs a built index.html and a playwright.
// node tools/aritor_village_travel_page_test.mjs [--only cart|ferry|mount|party]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {seedCrawler} from './aritor_seed.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const only=process.argv.includes('--only')?process.argv[process.argv.indexOf('--only')+1]:'',does=n=>!only||only===n;
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const real=e=>!/GL Driver|favicon|net::|Failed to load/.test(e),context=await browser.newContext({viewport:{width:640,height:400}}),errors=[];
// nothing is drawn; a frame is 32 ms of the game's own time
await context.addInitScript(()=>{
  window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');
  localStorage.setItem('emberdeep.aritorTrade',JSON.stringify({v:1,setil:500,visits:2,lots:[]}));localStorage.setItem('emberdeep.archive.doors',JSON.stringify({aritor:{seed:7,depth:3}}));
  let due=[];window.requestAnimationFrame=fn=>due.push(fn);window.nextFrame=t=>{const now=due;due=[];for(const f of now)f(t)};setInterval(()=>window.nextFrame?.(window.testClock=Math.max((window.testClock??0)+32,performance.now())),30);
  const room=()=>__game.ROOMS.state();
  // the city's time taken on until a cart (or a boat) has just drawn up at stop i, and the player set down beside it, looking at it
  window.toStop=(kind,i)=>{const S=room(),T=S.test,P=S.world.P,here=()=>kind==='cart'?P.coaches.list.find(c=>c.cart&&c.at===i):P.float.boats.find(b=>b.k>=P.cove.first&&b.at===i&&b.plank>=1);
    const s=kind==='cart'?P.cart.stops[i]:P.cove.stages[i];T.put(s.x+3,s.z+3,0,0);const from=Math.floor(P.coaches.t)+1.4;   // (on, never back: the party's clock is not taken back)
for(let n=0;n<400;n++){const t=from+n*1/1800;P.float.set(t,0);P.coaches.set(t,0,{eye:S.walker.b,jumps:-n-2});const q=here();if(!q)continue;
      T.time(t);const w=T.walk;let to=null;for(const d of kind==='cart'?[2.3,-2.3,2.8,-2.8]:[q.side*4.7]){const c=Math.cos(q.yaw),v=Math.sin(q.yaw),x=q.x+d*c,z=q.z-d*v;if(!w.blocked(x,z,w.ground(x,z),.4)){to=[x,z];break}}
      T.put(to[0],to[1],Math.atan2(q.x-to[0],-(q.z-to[1])),0);return q.k}return -1};
  window.ride=()=>{const S=room(),T=S.test;return {cart:T.coach.riding,boat:T.ferry.aboard,fade:S.fade,setil:T.trade.account.setil,at:[S.walker.b.x,S.walker.b.z],t:S.world.P.coaches.t}};
});
const page=async(query='')=>{const p=await context.newPage();p.setDefaultTimeout(200000);p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&real(m.text()))errors.push(m.text())});await seedCrawler(p);await p.goto(server.url+'index.html?intro=0'+query);await p.waitForFunction(()=>window.__game?.genFloor,null,{polling:200});return p};
const inside=()=>__game.state==='room'&&__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4;
const frames=(p,n=4)=>p.evaluate(n=>new Promise(r=>{const t=(__game.ROOMS.state()?.t||0)+n*.032,i=setInterval(()=>{if(__game.ROOMS.state()?.t>=t){clearInterval(i);r()}},15)}),n);
const ask=(p,f,...a)=>p.evaluate(f,...a),hud=p=>ask(p,()=>document.getElementById('roomHud').textContent),ride=p=>ask(p,()=>ride());
const key=async(p,k,n=2)=>{await p.keyboard.down(k);await frames(p,n);await p.keyboard.up(k);await frames(p,2)};
const part=name=>console.log('ok   '+name);
const awake=async p=>{await p.waitForFunction(()=>ride().fade>.99,null,{polling:30,timeout:20000});await p.waitForFunction(()=>ride().fade<.02,null,{polling:60,timeout:40000})};

try{
  if(does('cart')||does('ferry')||does('mount')){
    const p=await page();await p.waitForFunction(()=>window.__game?.previewRoom,null,{polling:300});await ask(p,()=>__game.startRun('village1',1,true));assert.ok(await ask(p,()=>__game.previewRoom('aritor',7)));await p.waitForFunction(inside,null,{polling:300,timeout:300000});await frames(p,120);
    if(does('cart')){
      const k=await ask(p,()=>toStop('cart',0));assert.ok(k>=0);await frames(p,60);assert.match(await hud(p),/ride to the village, one setil/);const a=await ride(p);await key(p,'KeyE');let r=await ride(p);assert.equal(r.cart,k);assert.equal(r.setil,a.setil-1);
      await frames(p,30);assert.match(await hud(p),/get down/);assert.match(await hud(p),/doze till the village/);await key(p,'KeyQ');await awake(p);r=await ride(p);assert.equal(r.cart,k,'still aboard');assert.ok(r.t-a.t>1500/1800&&r.t-a.t<1850/1800,'slept '+(r.t-a.t)*1800);
      await p.waitForFunction(()=>{const P=__game.ROOMS.state().world.P,c=P.coaches.list[ride().cart];return c.at===2},null,{polling:60,timeout:60000});await key(p,'KeyE');await p.waitForFunction(()=>ride().cart<0,null,{polling:60,timeout:20000});
      const d=await ask(p,()=>{const s=__game.ROOMS.state().world.P.cart.stops[2],[x,z]=ride().at;return Math.hypot(x-s.x,z-s.z)});assert.ok(d<14,'by the green '+d);assert.equal((await ride(p)).setil,a.setil-1);part('the cart to the village, slept through');
    }
    if(does('ferry')){
      const k=await ask(p,()=>toStop('boat',1));assert.ok(k>=0);await frames(p,60);assert.match(await hud(p),/board for the city, one setil/);const a=await ride(p);await key(p,'KeyE');await frames(p,30);await p.keyboard.down('KeyW');await frames(p,6);await p.keyboard.up('KeyW');await frames(p,40);let r=await ride(p);assert.equal(r.boat,k);assert.equal(r.setil,a.setil-1);
      await p.waitForFunction(()=>/doze till the city/.test(document.getElementById('roomHud').textContent),null,{polling:100,timeout:60000});await key(p,'KeyQ');await awake(p);r=await ride(p);assert.equal(r.boat,k,'still aboard');
      await p.waitForFunction(()=>{const b=__game.ROOMS.state().world.P.float.boats[ride().boat];return b?.at===0&&b.plank>=1},null,{polling:60,timeout:90000});part('the ferry to the city, slept through');
    }
    if(does('mount')){
      // one's own horse, left across the lane a little ahead of the next cart
      await ask(p,()=>{const S=__game.ROOMS.state(),T=S.test,P=S.world.P,M=T.mounts;toStop('cart',2);M.give('horse',M.yards[0]);const C=P.cart,q=C.at(C.stops[2].s+26);M.mover.place({x:q[0],z:q[1],h:0.4});T.put(q[0]-q[3]*7,q[1]+q[2]*7,0,0)});
      const from=await ask(p,()=>{const b=__game.ROOMS.state().test.mounts.mover.b;return [b.x,b.z]});let least=99,moved=0;
      for(let i=0;i<60;i++){await frames(p,15);const [d,x,z]=await ask(p,()=>{const S=__game.ROOMS.state(),b=S.test.mounts.mover.b;let d=99;for(const c of S.world.P.coaches.list)if(c.near)d=Math.min(d,Math.hypot(c.bx-b.x,c.bz-b.z));return [d,b.x,b.z]});least=Math.min(least,d);moved=Math.max(moved,Math.hypot(x-from[0],z-from[1]))}
      assert.ok(least>1.6,'run over '+least);assert.ok(moved>0.8,'it never stepped aside');assert.equal(await ask(p,()=>__game.ROOMS.state().test.mounts.state),'stand');
      assert.ok(await ask(p,()=>{const L=__game.ROOMS.state().world.P.coaches.list;return L.every(c=>!c.near||c.lag<60)}),'held up for good');part('a horse in the lane steps aside, '+moved.toFixed(1)+' m');
    }
    await p.close();
  }
  if(does('party')){
    const lobby=async q=>{const p=await page('&net=local'+q);await p.waitForFunction(()=>window.__game?.hub?.lobbyReady,null,{polling:200});return p};
    const A=await lobby(''),code=await ask(A,()=>{document.getElementById('hostBtn').click();return __game.MP.code}),B=await lobby('&room='+code);
    for(const p of [A,B])await p.waitForFunction(()=>__game.MP.peers.size===1&&[...__game.MP.peers.values()].every(q=>q.hub),null,{polling:200});
    for(const p of [A,B]){await ask(p,()=>__game.startArchive('doors','aritor',{seed:7,depth:3}));await p.waitForFunction(inside,null,{polling:300})}
    await B.waitForFunction(()=>__game.doorVisit?.members.size===2,null,{polling:200});part('two in one visit');
    // A takes a seat; B, still on the ground, sees it there, and keeps A from leaping the clock
    const k=await ask(A,()=>toStop('cart',2));assert.ok(k>=0);
    await A.bringToFront();await frames(A,20);await key(A,'KeyE');assert.equal((await ride(A)).cart,k);const at=(await ride(A)).at;
    // (the leader's time is B's too)
    await B.waitForFunction(t=>Math.abs(ride().t-t)<40/1800,(await ride(A)).t,{polling:100,timeout:30000});
    await ask(B,([x,z])=>__game.ROOMS.state().test.put(x+4,z+4,0,0),at);await B.waitForFunction(k=>{const S=__game.ROOMS.state(),id=[...__game.doorVisit.poses.keys()][0];return S.test.coach.mates.get(String(id))?.c===k&&!!S.test.coach.peer(id)},k,{polling:100,timeout:20000});part('B sees A on the cart');
    await frames(A,60);assert.ok(!/doze/.test(await hud(A)),'A may not leave B behind');
    await ask(B,k=>{const S=__game.ROOMS.state(),c=S.world.P.coaches.list[k];S.world.P.coaches.wave(c,1)},k);
    for(let i=0;i<40&&(await ride(B)).cart<0;i++){await ask(B,k=>{const S=__game.ROOMS.state(),c=S.world.P.coaches.list[k],w=S.test.walk;for(const d of [2.3,-2.3,2.9,-2.9]){const x=c.x+d*Math.cos(c.yaw),z=c.z-d*Math.sin(c.yaw);if(!w.blocked(x,z,w.ground(x,z),.4)){S.test.put(x,z,Math.atan2(c.x-x,-(c.z-z)),0);break}}},k);await B.bringToFront();await key(B,'KeyE')}
    assert.equal((await ride(B)).cart,k,'both on one cart');await A.waitForFunction(()=>/doze till the city/.test(document.getElementById('roomHud').textContent),null,{polling:100,timeout:20000});part('two on one cart');
    const t=(await ride(A)).t;await A.bringToFront();await key(A,'KeyQ');await Promise.all([awake(A),B.waitForFunction(t=>ride().t-t>0.6,t,{polling:60,timeout:30000})]);await B.waitForFunction(()=>ride().fade<.02,null,{polling:60,timeout:40000});
    const [a,b]=[await ride(A),await ride(B)];assert.equal(a.cart,k);assert.equal(b.cart,k);assert.ok(a.t-t>0.6&&Math.abs(a.t-b.t)<15/1800,'their clocks agree: '+(a.t-b.t)*1800);assert.ok(Math.hypot(a.at[0]-b.at[0],a.at[1]-b.at[1])<4+Math.abs(a.t-b.t)*1800*17,'(as far apart as the moments they were asked at)');part('both slept, and woke on the same cart');
  }
  assert.deepEqual(errors,[]);console.log('aritor_village_travel_page_test: all good');
}finally{await browser.close();server.close()}
