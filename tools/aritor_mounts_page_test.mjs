// Mounts in the built game (docs/aritor.md "Mounts"), in Chromium: bought, ridden, left and whistled for with the keyboard, a controller and touch;
// found again on the next visit; on the journal's map; and two players who see each other ride. Needs a built index.html and a playwright.
// node tools/aritor_mounts_page_test.mjs [--only keyboard|controller|touch|party]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {seedCrawler} from './aritor_seed.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const only=process.argv.includes('--only')?process.argv[process.argv.indexOf('--only')+1]:'',does=n=>!only||only===n;
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const real=e=>!/GL Driver|favicon|net::|Failed to load/.test(e);
// nothing is drawn; a frame is 32 ms of the game's own time
async function world({touch=false,width=1000,height=600}={}){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),errors=[];
  await context.addInitScript(()=>{
    window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');
    if(!localStorage.getItem('emberdeep.aritorTrade'))localStorage.setItem('emberdeep.aritorTrade',JSON.stringify({v:1,setil:500,visits:2,lots:[]}));
    localStorage.setItem('emberdeep.archive.doors',JSON.stringify({aritor:{seed:7,depth:3}}));
    let due=[];window.requestAnimationFrame=fn=>due.push(fn);window.nextFrame=t=>{const now=due;due=[];for(const f of now)f(t)};setInterval(()=>window.nextFrame?.(window.testClock=Math.max((window.testClock??0)+32,performance.now())),30);
    window.pressedPad=[];window.mockPad=false;window.padAxes=[0,0,0,0];
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPad?[{id:'Test controller',index:0,connected:true,mapping:'standard',axes:window.padAxes,buttons:Array.from({length:16},(_,i)=>({pressed:window.pressedPad.includes(i),value:+window.pressedPad.includes(i)}))}]:[]});
    // stand before stall i of yard n, or beside one's own mount, facing it
    window.toStall=(n,i)=>{const S=__game.ROOMS.state(),y=S.test.mounts.yards[n],q=y.stock[i],c=Math.cos(y.yaw),s=Math.sin(y.yaw),u=(i-(y.n-1)/2)*2.3,v=-.9,x=y.x+u*c+v*s,z=y.z-u*s+v*c;S.test.put(x,z,Math.atan2(q.x-x,-(q.z-z)),0)};
    window.toMine=()=>{const S=__game.ROOMS.state(),B=S.test.mounts.mover.b,x=B.x-Math.cos(B.h)*1.3,z=B.z-Math.sin(B.h)*1.3;S.test.put(x,z,Math.atan2(B.x-x,-(B.z-z)),0)};
  });
  const page=async(query='')=>{const p=await context.newPage();p.setDefaultTimeout(200000);p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&real(m.text()))errors.push(m.text())});await seedCrawler(p);await p.goto(server.url+'index.html?intro=0'+query);await p.waitForFunction(()=>window.__game?.genFloor,null,{polling:200});return p};
  return {context,errors,page,done:async()=>{assert.deepEqual(errors,[]);await context.close()}};
}
const inside=()=>__game.state==='room'&&__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4;
const enter=async p=>{await p.evaluate(()=>{if(__game.state!=='play')__game.startRun('mounts1',1,true)});assert.ok(await p.evaluate(()=>__game.previewRoom('aritor',7)));await p.waitForFunction(inside,null,{polling:300,timeout:300000})};
const frames=(p,n=4)=>p.evaluate(n=>new Promise(r=>{const S=__game.ROOMS.state(),t=(S?.t||0)+n*.032,i=setInterval(()=>{if(__game.ROOMS.state()?.t>=t){clearInterval(i);r()}},15)}),n);
const ask=(p,f,...a)=>p.evaluate(f,...a),hud=p=>ask(p,()=>document.getElementById('roomHud').textContent),state=p=>ask(p,()=>__game.ROOMS.state().test.mounts.state),saved=p=>ask(p,()=>JSON.parse(localStorage.getItem('emberdeep.ariMounts')||'null'));
const until=(p,want)=>p.waitForFunction(w=>__game.ROOMS.state().test.mounts.state===w,want,{polling:60,timeout:30000});
const key=async(p,k,n=2)=>{await p.keyboard.down(k);await frames(p,n);await p.keyboard.up(k);await frames(p,2)};
const part=name=>console.log('ok   '+name);

try{
  if(does('keyboard')){
    const W=await world(),p=await W.page();await enter(p);
    await ask(p,()=>toStall(0,1));await frames(p,3);assert.match(await hud(p),/E buy a horse, 2 gado/);assert.ok(!/call mount/.test(await hud(p)),'nobody is told of a whistle before they have a mount');
    await key(p,'KeyE');assert.match(await hud(p),/E pay 2 gado for a horse/);await key(p,'KeyE');assert.equal((await saved(p)).out,'horse');assert.equal(await ask(p,()=>__game.ROOMS.state().test.trade.account.setil),372);
    await ask(p,()=>toMine());await frames(p,3);assert.match(await hud(p),/E ride/);await key(p,'KeyE');await until(p,'ride');assert.match(await hud(p),/E get down, Shift gallop, Space leap, J view/);
    const from=await ask(p,()=>({...__game.ROOMS.state().walker.b}));await p.keyboard.down('ShiftLeft');await key(p,'KeyW',90);await p.keyboard.up('ShiftLeft');const to=await ask(p,()=>({...__game.ROOMS.state().walker.b}));
    assert.ok(Math.hypot(to.x-from.x,to.z-from.z)>18,'it goes faster than feet');await key(p,'KeyJ');assert.equal(await ask(p,()=>__game.ROOMS.state().test.mounts.behind),false,'J: from the saddle');await key(p,'KeyJ');
    await key(p,'KeyE');await until(p,'stand');const left=(await saved(p)).at;part('bought, ridden and left');
    // the map
    await p.keyboard.press('KeyM');await p.waitForFunction(()=>{const e=document.querySelector('.j-mapsteed');return e&&!e.hidden},null,{polling:200,timeout:60000});assert.equal(await ask(p,()=>document.querySelector('.j-mapsteed b').textContent),'Your horse');await p.keyboard.press('KeyM');await frames(p,3);part('on the map');
    // away and back, and the whistle from the door
    await ask(p,()=>__game.roomLeave());await p.waitForFunction(()=>__game.state==='play',null,{polling:200});await enter(p);
    const w=await ask(p,()=>__game.ROOMS.state().test.mounts.where());assert.ok(Math.hypot(w.x-left[0],w.z-left[2])<.2,'it waits where it was left');assert.match(await hud(p),/R call mount/);
    await key(p,'KeyR');await until(p,'stand');const d=await ask(p,()=>{const m=__game.ROOMS.state().test.mounts.where(),b=__game.ROOMS.state().walker.b;return Math.hypot(m.x-b.x,m.z-b.z)});assert.ok(d<7.5&&d>.6,'it comes, and stops short of whoever called it: '+d.toFixed(1));part('found again and called');
    await W.done();
  }
  if(does('controller')){
    const W=await world(),p=await W.page();await enter(p);await ask(p,()=>{window.mockPad=true;__game.ROOMS.state().test.mounts.give('skizat',__game.ROOMS.state().test.mounts.yards[1]);const d=__game.ROOMS.state().world.P.place('door');__game.ROOMS.state().test.put(d.x,d.z-1.8,0,0)});await frames(p,4);
    const pad=async(b,n=2)=>{await ask(p,b=>{window.pressedPad=[b]},b);await frames(p,n);await ask(p,()=>{window.pressedPad=[]});await frames(p,2)};
    await pad(12);await until(p,'stand');await ask(p,()=>toMine());await frames(p,3);assert.match(await hud(p),/X ride/);await pad(2);await until(p,'ride');
    await ask(p,()=>{window.padAxes=[0,-1,0,0];window.pressedPad=[6]});await frames(p,70);const v=await ask(p,()=>__game.ROOMS.state().test.mounts.mover.b.v);assert.ok(v>10,'LT gallops: '+v.toFixed(1));
    await ask(p,()=>{window.padAxes=[0,0,0,0];window.pressedPad=[]});await pad(2);await until(p,'stand');part('controller');await W.done();
  }
  if(does('touch')){
    const W=await world({touch:true,width:800,height:372}),p=await W.page();await enter(p);
    await p.touchscreen.tap(300,200);await frames(p,3);const shown=()=>ask(p,()=>{const r=document.getElementById('tMount').getBoundingClientRect();return r.width});assert.equal(await shown(),0,'no CALL before there is anything to call');
    await ask(p,()=>{const S=__game.ROOMS.state(),d=S.world.P.place('door');S.test.mounts.give('donkey');S.test.put(d.x,d.z-1.8,0,0)});await frames(p,4);assert.ok(await shown()>40);
    const tap=async id=>{const at=await ask(p,id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id]},id);assert.equal(at[2],id,'nothing lies over '+id);await p.touchscreen.tap(at[0],at[1]);await frames(p,3)};
    // (a tap is shorter than a slow machine's frame: held over a few)
    await ask(p,()=>{const e=document.getElementById('tMount'),t=new Touch({identifier:7,target:e,clientX:5,clientY:5});e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[t],changedTouches:[t]}));window.lift=()=>e.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[t]}))});await frames(p,3);await ask(p,()=>lift());await until(p,'stand');
    await ask(p,()=>toMine());await frames(p,3);assert.match(await hud(p),/USE ride/);await tap('tFlash');if(await state(p)!=='ride')await tap('tFlash');await until(p,'ride');assert.equal(await shown(),0,'and none in the saddle');part('touch');await W.done();
  }
  if(does('party')){
    const W=await world({width:640,height:400}),lobby=async q=>{const p=await W.page('&net=local'+q);await p.waitForFunction(()=>window.__game?.hub?.lobbyReady,null,{polling:200});return p};
    const A=await lobby(''),code=await ask(A,()=>{document.getElementById('hostBtn').click();return __game.MP.code}),B=await lobby('&room='+code);
    for(const p of [A,B])await p.waitForFunction(()=>__game.MP.peers.size===1&&[...__game.MP.peers.values()].every(q=>q.hub),null,{polling:200});
    for(const p of [A,B]){await ask(p,()=>__game.startArchive('doors','aritor',{seed:7,depth:3}));await p.waitForFunction(inside,null,{polling:300})}
    await B.waitForFunction(()=>__game.doorVisit?.members.size===2,null,{polling:200});part('two in one visit');
    await ask(A,()=>{const S=__game.ROOMS.state();S.test.mounts.give('warhorse',S.test.mounts.yards[1]);toMine()});await frames(A,3);
    const spot=await ask(A,()=>{const b=__game.ROOMS.state().walker.b;return [b.x,b.z]});await ask(B,([x,z])=>__game.ROOMS.state().test.put(x+6,z,0,0),spot);
    // B sees it stand, then sees A up on it and going
    const seen=()=>ask(B,()=>{const S=__game.ROOMS.state(),L=[...S.world.life.herd.guests].filter(g=>g.on&&g.scale>1.1&&!S.test.mounts.yards.some(y=>y.stock.some(q=>q.a?.g===g)));return L.map(g=>[g.x,g.z,g.y])});
    await B.waitForFunction(()=>{const S=__game.ROOMS.state();return [...S.world.life.herd.guests].some(g=>g.on&&g.scale>1.1&&!S.test.mounts.yards.some(y=>y.stock.some(q=>q.a?.g===g)))},null,{polling:200,timeout:30000});
    const m=await ask(A,()=>__game.ROOMS.state().test.mounts.where()),s=(await seen())[0];assert.ok(Math.hypot(s[0]-m.x,s[1]-m.z)<.5,'it stands where it stands');
    await A.bringToFront();await key(A,'KeyE');await until(A,'ride');await A.keyboard.down('KeyW');await frames(A,70);await A.keyboard.up('KeyW');await frames(A,30);
    const id=await ask(A,()=>String(__game.MP.me??__game.MP.id??'')),b=await ask(A,()=>({...__game.ROOMS.state().walker.b}));
    await B.waitForFunction(([x,z])=>{const S=__game.ROOMS.state();return [...S.world.life.herd.guests].some(g=>g.on&&g.scale>1.1&&Math.hypot(g.x-x,g.z-z)<1.2)},[b.x,b.z],{polling:200,timeout:20000});
    const up=await ask(B,()=>{const S=__game.ROOMS.state(),k=[...__game.doorVisit.poses.keys()][0];return {r:!!S.test.mounts.rides(k),p:S.test.mounts.peer(k)}});assert.ok(up.r&&up.p,'and A is in the saddle');assert.ok(Math.hypot(up.p.x-b.x,up.p.z-b.z)<1&&Math.abs(up.p.y-b.y)<.4,JSON.stringify([up.p,b.x,b.y,b.z]));
    await key(A,'KeyE');await until(A,'stand');await B.waitForFunction(()=>!__game.ROOMS.state().test.mounts.rides([...__game.doorVisit.poses.keys()][0]),null,{polling:100,timeout:20000});part('two players');await W.done();
  }
  console.log('aritor_mounts_page_test: all good');
}finally{await browser.close();server.close()}
