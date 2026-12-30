// The bag's screen in the built game (docs/aritor-bag.md), in Chromium: opened, worked and shut with the keyboard, a controller and touch; gear put on
// and saved; a baker's worth of goods sold in bulk; and nothing of it reaching the game underneath. Needs a built index.html and a playwright.
// node tools/aritor_bag_page_test.mjs [--only keyboard|controller|touch|party] [--shots <folder>]   (--shots also draws the city and keeps pictures)
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {seedCrawler} from './aritor_seed.mjs';
import {newCrawler} from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.argv.includes('--shots')?process.argv[process.argv.indexOf('--shots')+1]:null;
const only=process.argv.includes('--only')?process.argv[process.argv.indexOf('--only')+1]:'',does=n=>!only||only===n;
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const crawler=newCrawler(mulberry32(3),{job:'rogue',name:'Hild'});crawler.made=true;
crawler.gear={weapon:'shortsword',leftHand:'tinbuckler',ringFinger:'scarab',feet:'sandals'};crawler.pack=['stormblade','maul','bronzecap','scalevest','wrap','draught','draught','firebottle','pebble'];
const goods={v:1,setil:212,visits:2,lots:[['bread',3,0,6],['wheat',2,0,12],['chedam',1,0,11],['wine',2,0,50],['jecooth',2,0,9],['sword',1,0,120],['mail',1,0,300],['silk',1,0,130],['faddras',1,0,90],['salve',2,0,15],['frolt',1,0,80]]};

async function open({touch=false,width=1180,height=720}={}){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!/GL Driver|favicon|net::|Failed to load/.test(m.text()))errors.push(m.text())});
  await page.addInitScript(([crawler,goods])=>{
    window.__norender=true;
    localStorage.setItem('emberdeep.quality','"low"');
    if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('emberdeep.crawler',JSON.stringify(crawler));localStorage.setItem('emberdeep.aritorTrade',JSON.stringify(goods))}
    window.requestAnimationFrame=fn=>{window.nextFrame=fn};
    setInterval(()=>{if(window.nextFrame&&!window.hold)window.nextFrame(window.testClock=(window.testClock??performance.now())+32)},30);
    window.pressedPad=[];window.mockPad=false;window.padAxes=[0,0,0,0];
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPad?[{id:'Test controller',index:0,connected:true,mapping:'standard',axes:window.padAxes,buttons:Array.from({length:16},(_,i)=>({pressed:window.pressedPad.includes(i),value:+window.pressedPad.includes(i)}))}]:[]});
  },[crawler,goods]);
  await seedCrawler(page);
  await page.goto(server.url+'index.html?intro=0');
  await page.waitForFunction(()=>window.__game?.genFloor,null,{polling:200});
  await page.evaluate(()=>{__game.startRun('bag1',1,true)});
  assert.ok(await page.evaluate(()=>__game.previewRoom('aritor',7)),'the room opens');
  await page.waitForFunction(()=>__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4,null,{polling:300,timeout:300000});
  return {page,errors,context};
}
const run=(page,fn,arg)=>page.evaluate(fn,arg);
const isOpen=page=>run(page,()=>__game.bagScreen.isOpen);
const text=(page,sel)=>run(page,s=>document.querySelector('#bag '+s)?.textContent||'',sel);
const saved=(page,key)=>run(page,k=>JSON.parse(localStorage.getItem('emberdeep.'+k)||'null'),key);
const frames=(page,n=4)=>run(page,n=>new Promise(r=>{const want=(window.testClock||0)+32*n,i=setInterval(()=>{if(window.testClock>=want){clearInterval(i);r()}},15)}),n);
// one controller button, pressed and let go
const pad=async(page,b)=>{await run(page,b=>{window.mockPad=true;window.pressedPad=[b]},b);await frames(page,2);await run(page,()=>{window.pressedPad=[]});await frames(page,2)};
// the city is drawn only for the pictures: a few frames, then the page as it stands
const pic=async(page,name)=>{if(shots){await run(page,()=>{window.__norender=false});await frames(page,2);await run(page,()=>{window.hold=true});await page.screenshot({path:shots+'/'+name+'.png',timeout:0});await run(page,()=>{window.hold=false;window.__norender=true});console.log('  '+name+'.png')}};
// stand before the slate of the first keeper of a trade who is indoors, and look at it
const toKeeper=async(page,trade)=>{
  const got=await run(page,async trade=>{
    const S=__game.ROOMS.state(),s=S.test.trade.slates.spots.find(q=>q.trade===trade&&q.store);if(!s)return false;
    S.test.put(s.x-Math.sin(s.yaw)*1.35,s.z-Math.cos(s.yaw)*1.35,Math.atan2(Math.sin(s.yaw),-Math.cos(s.yaw)),-0.28);return true},trade);
  assert.ok(got,'a '+trade+' keeps a counter');
  await page.waitForFunction(t=>__game.ROOMS.state().bag?.keeper()?.trade===t,trade,{polling:100,timeout:60000});
};
const part=name=>console.log('ok   '+name);

try{
  /* ---------- keyboard ---------- */
  if(does('keyboard')){
    const {page,errors,context}=await open();
    if(shots)await run(page,()=>{const S=__game.ROOMS.state(),p=S.test.at('square',0,-30);S.test.time(Math.floor(S.time().t)+1.42);S.test.put(p.x,p.z,Math.PI,0.02)}),await frames(page,30);
    assert.match(await run(page,()=>document.getElementById('roomHud').textContent),/I bag\s*L journal/,'the screen says how to open it');
    await page.keyboard.press('KeyI');assert.ok(await isOpen(page));
    const t0=await run(page,()=>__game.ROOMS.state().t);await page.keyboard.down('KeyW');await frames(page,8);await page.keyboard.up('KeyW');
    assert.equal(await run(page,()=>__game.ROOMS.state().t),t0,'alone, the city waits');
    assert.match(await text(page,'.bg-facts'),shots?/of 24/:/3 gado, 2 duoa and 4 setil.*17 of 24/);
    assert.equal(await run(page,()=>document.querySelectorAll('#bag .bg-slot').length),8);
    await pic(page,'bag');
    // the best weapon is first: put it on, and the old one goes back
    assert.match(await text(page,'.bg-row.on'),/Stormglass/);await page.keyboard.press('Enter');
    assert.match(await text(page,'.bg-say'),/You put on Stormglass Scimitar\. Rusty Shortsword goes back/);
    let c=await saved(page,'crawler');assert.ok(c.gear.weapon==='stormblade'&&c.pack.includes('shortsword'),'saved for the desert market too');
    // tags, sorting, keeping
    await page.keyboard.press('KeyE');assert.equal(await text(page,'.bg-bar [aria-pressed=true]'),'Weapons 3');
    await pic(page,'weapons');
    await page.keyboard.press('KeyQ');await page.keyboard.press('KeyR');assert.match(await text(page,'.bg-gap + button'),/Sort: Name/);
    await page.keyboard.press('KeyK');assert.match(await text(page,'.bg-say'),/Keeping/);assert.equal((await saved(page,'ariBag')).keep.length,1);await page.keyboard.press('KeyK');
    // over to what is worn, and off with it
    await page.keyboard.press('ArrowLeft');await page.keyboard.press('Enter');assert.match(await text(page,'.bg-say'),/nothing on there/);
    for(let i=0;i<4;i++)await page.keyboard.press('ArrowDown');
    await page.keyboard.press('KeyI');assert.ok(!await isOpen(page));
    assert.equal(await run(page,()=>__game.inputScene?.()??__game.state),'room');
    await frames(page,30);assert.ok(await run(page,()=>__game.ROOMS.state().t)>t0,'and goes on once it is shut');
    // Esc shuts it as well, and only it
    await page.keyboard.press('KeyI');await page.keyboard.press('Escape');assert.ok(!await isOpen(page)&&await run(page,()=>document.getElementById('pause').classList.contains('hidden')&&__game.state==='room'));
    part('keyboard: open, wear, tags, sort, keep, shut');

    /* ---------- selling in bulk ---------- */
    await toKeeper(page,'baker');await frames(page,20);
    assert.match(await run(page,()=>document.getElementById('roomHud').textContent),/Sell in bulk: I/);
    await pic(page,'baker');
    await page.keyboard.press('KeyI');assert.match(await text(page,'header'),/Sell here/);
    const before=await saved(page,'aritorTrade'),told=await text(page,'[data-bag=all]');
    assert.equal(await run(page,()=>document.querySelectorAll('#bag .bg-row').length),3,'only what a baker buys');assert.match(told,/6 things for/);
    await pic(page,'sell');
    await page.keyboard.press('KeyF');assert.match(await text(page,'.bg-say'),/Press again/);assert.deepEqual((await saved(page,'aritorTrade')).lots,before.lots,'the first press sells nothing');
    await pic(page,'sell-sure');
    await page.keyboard.press('KeyF');
    if(shots&&!/^Sold/.test(await text(page,'.bg-say')))await page.keyboard.press('KeyF');   // drawing a picture can outlast the wait for the second press
    assert.match(await text(page,'.bg-say'),/^Sold 6 things for/);
    const after=await saved(page,'aritorTrade');assert.ok(after.setil>before.setil&&!after.lots.some(l=>['bread','wheat','chedam'].includes(l[0]))&&after.lots.some(l=>l[0]==='sword'));
    await page.keyboard.press('KeyI');
    // gear, which is asked about twice
    await toKeeper(page,'armor');await page.keyboard.press('KeyI');await pic(page,'sell-arms');
    const n=(await saved(page,'crawler')).pack.length;
    await run(page,()=>{[...document.querySelectorAll('#bag .bg-row')].find(r=>/Bronze Maul/.test(r.textContent)).click()});
    await page.keyboard.press('Enter');assert.equal((await saved(page,'crawler')).pack.length,n);await page.keyboard.press('Enter');
    assert.match(await text(page,'.bg-say'),/Sold Bronze Maul for 3 duoa/);assert.equal((await saved(page,'crawler')).pack.length,n-1);
    await page.keyboard.press('Escape');
    part('selling in bulk at a counter');
    assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- controller ---------- */
  if(does('controller')){
    const {page,errors,context}=await open();
    await pad(page,0);await pad(page,11);assert.ok(await isOpen(page),'R3 opens it');
    assert.match(await text(page,'.bg-hint'),/LB RB tag.*Y sort.*B close/);
    await pic(page,'controller');
    await pad(page,5);assert.match(await text(page,'.bg-bar [aria-pressed=true]'),/Weapons/);await pad(page,4);
    await pad(page,13);await pad(page,12);await pad(page,0);assert.equal((await saved(page,'crawler')).gear.weapon,'stormblade');
    await run(page,()=>{window.padAxes=[0,1,0,0]});await frames(page,3);await run(page,()=>{window.padAxes=[0,0,0,0]});await frames(page,2);
    assert.match(await run(page,()=>document.querySelector('#bag .bg-row.on').dataset.row),/^[1-3]$/,'the stick moves the choice');
    const y=await run(page,()=>__game.ROOMS.state().walker.b.y);await pad(page,1);assert.ok(!await isOpen(page),'B shuts it');await frames(page,6);
    assert.equal(await run(page,()=>__game.state),'room');
    part('controller');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- touch, upright and on its side ---------- */
  for(const [name,width,height] of does('touch')?[['phone',390,780],['phone-wide',800,372]]:[]){
    const {page,errors,context}=await open({touch:true,width,height});
    await page.touchscreen.tap(300,300);await frames(page,4);
    const at=await run(page,()=>{const r=document.getElementById('tInv').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width]});assert.ok(at[2]>30,'BAG shows');
    await pic(page,name+'-button');
    await page.touchscreen.tap(at[0],at[1]);await frames(page,3);assert.ok(await isOpen(page),'BAG opens it');
    await pic(page,name);
    const wide=await run(page,()=>document.querySelector('.bg-box').scrollWidth<=innerWidth);assert.ok(wide,'nothing runs off the side');
    const seen=await run(page,()=>{const box=q=>document.querySelector('#bag '+q).getBoundingClientRect(),d=box('.bg-det');return [box('.bg-row').bottom<=d.top||box('.bg-row').left>=d.right,d.bottom<=innerHeight+1]});assert.deepEqual(seen,[true,true],'the first thing and what is said of it are both in view');
    await page.locator('#bag .bg-row',{hasText:'Bronze Cap'}).tap();await page.locator('#bag .bg-acts button',{hasText:'Put on'}).tap();
    assert.equal((await saved(page,'crawler')).gear.head,'bronzecap');
    await page.locator('#bag .bg-x').tap();assert.ok(!await isOpen(page));
    part('touch, '+name);assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- two players: one looks through their bag while the other walks by ---------- */
  if(does('party')){
    const context=await browser.newContext({viewport:{width:640,height:400}}),errors=[];
    await context.addInitScript(([crawler,goods])=>{
      window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');
      if(!localStorage.getItem('emberdeep.crawler')){localStorage.setItem('emberdeep.crawler',JSON.stringify(crawler));localStorage.setItem('emberdeep.aritorTrade',JSON.stringify(goods))}
      localStorage.setItem('emberdeep.archive.doors',JSON.stringify({aritor:{seed:7,depth:3}}));
      window.requestAnimationFrame=fn=>{window.nextFrame=fn};
      setInterval(()=>window.nextFrame?.(window.testClock=Math.max((window.testClock??0)+32,performance.now())),30);
    },[crawler,goods]);
    const join=async q=>{const page=await context.newPage();page.setDefaultTimeout(200000);page.on('pageerror',e=>errors.push(String(e)));await seedCrawler(page);
      await page.goto(server.url+'index.html?intro=0&net=local'+q);await page.waitForFunction(()=>window.__game?.hub?.lobbyReady,null,{polling:200});return page};
    const A=await join(''),code=await run(A,()=>{document.getElementById('hostBtn').click();return __game.MP.code}),B=await join('&room='+code);console.log('  both in the lobby');
    for(const p of [A,B])await p.waitForFunction(()=>__game.MP.peers.size===1&&[...__game.MP.peers.values()].every(q=>q.hub),null,{polling:200});
    const inside=()=>__game.state==='room'&&__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4;
    for(const p of [A,B]){await run(p,()=>__game.startArchive('doors','aritor',{seed:7,depth:3}));await p.waitForFunction(inside,null,{polling:300})}
    console.log('  both in the city');
    await B.waitForFunction(()=>__game.doorVisit?.members.size===2,null,{polling:200});
    console.log('  both in one visit');
    await A.bringToFront();await A.keyboard.press('KeyI');assert.ok(await isOpen(A));
    const t=await run(A,()=>__game.ROOMS.state().t),was=await run(A,()=>({...__game.ROOMS.state().walker.b}));
    await run(B,()=>{const S=__game.ROOMS.state(),b=S.walker.b;S.test.put(b.x+3,b.z+2,0,0)});
    const spot=await run(B,()=>[__game.ROOMS.state().walker.b.x,__game.ROOMS.state().walker.b.z]);
    await A.waitForFunction(t=>__game.ROOMS.state().t>t+1,t,{polling:100});
    await A.waitForFunction(([x,z])=>[...__game.doorVisit.poses.values()].some(q=>{return Math.hypot(q.pose[0]-x,q.pose[2]-z)<1}),spot,{polling:100});
    assert.ok(await isOpen(A),'the city goes on, and the bag stays open');
    await A.keyboard.down('KeyW');await frames(A,20);await A.keyboard.up('KeyW');
    const now=await run(A,()=>({...__game.ROOMS.state().walker.b}));assert.ok(Math.hypot(now.x-was.x,now.z-was.z)<0.05,'whoever has it open stands still');
    await A.keyboard.press('Enter');assert.match(await text(A,'.bg-say'),/You put on Stormglass/);
    assert.equal(await run(B,()=>__game.ROOMS.state().bag.weapon.id),'shortsword','a friend\'s gear is their own');
    // leaving while it is open: it goes with the room
    await run(A,()=>__game.roomLeave?.());await A.waitForFunction(()=>!__game.bagScreen.isOpen,null,{polling:100});
    part('two players');assert.deepEqual(errors,[]);await context.close();
  }
  console.log('aritor_bag_page_test: all good');
}finally{await browser.close();server.close()}
