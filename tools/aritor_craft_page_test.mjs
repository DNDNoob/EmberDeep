// Making things in the built game (docs/aritor-craft.md), in Chromium: the prompt at a forge, an order put together, paid for, struck and worn, with the
// keyboard, a controller and a finger; the materials' shelf and a melt; the Smithing Guild's hearth; and a party of two, where a friend is seen at work.
// Needs a built index.html and a playwright.
// node tools/aritor_craft_page_test.mjs [--only forge|shelf|crafts|guild|controller|touch|party] [--shots <folder>]   (--shots also draws the city and keeps pictures)
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {seedCrawler} from './aritor_seed.mjs';
import {newCrawler} from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
import {storePlan,storeToWorld} from '../src/aritor/stores.js';
import {benchAt} from '../src/aritor/craft/craft.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const arg=n=>process.argv.includes(n)?process.argv[process.argv.indexOf(n)+1]:'',shots=arg('--shots'),only=arg('--only'),does=n=>!only||only===n;
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const crawler=newCrawler(mulberry32(3),{job:'brawler',name:'Hild'});crawler.made=true;crawler.gear={};
const goods={v:1,setil:6400,visits:2,lots:[['iron',2,0,26]]};
const boot=([crawler,goods,skills])=>{
  window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');localStorage.setItem('emberdeep.brain','false');
  if(!localStorage.getItem('emberdeep.crawler')){localStorage.setItem('emberdeep.crawler',JSON.stringify(crawler));localStorage.setItem('emberdeep.aritorTrade',JSON.stringify(goods));localStorage.setItem('emberdeep.ariSkills',JSON.stringify({v:1,xp:skills}))}
  localStorage.setItem('emberdeep.archive.doors',JSON.stringify({aritor:{seed:7,depth:3}}));
  window.requestAnimationFrame=fn=>{window.nextFrame=fn};
  setInterval(()=>{if(window.nextFrame&&!window.hold)window.nextFrame(window.testClock=Math.max((window.testClock??0)+32,window.party?performance.now():0))},30);
  window.pressedPad=[];window.mockPad=false;
  Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPad?[{id:'Test controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},(_,i)=>({pressed:window.pressedPad.includes(i),value:+window.pressedPad.includes(i)}))}]:[]});
};
async function open({touch=false,width=1180,height=720,skills={}}={}){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),page=await context.newPage(),errors=[];page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!/GL Driver|favicon|net::|Failed to load/.test(m.text()))errors.push(m.text())});
  await page.addInitScript(boot,[crawler,goods,skills]);await page.route(/127\.0\.0\.1:77/,r=>r.abort());
  await seedCrawler(page);await page.goto(server.url+'index.html?intro=0');
  await page.waitForFunction(()=>window.__game?.genFloor,null,{polling:200});await page.evaluate(()=>{__game.startRun('bag1',1,true)});
  assert.ok(await page.evaluate(()=>__game.previewRoom('aritor',7)),'the room opens');
  await page.waitForFunction(()=>__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4,null,{polling:300,timeout:300000});
  return {page,errors,context};
}
const run=(page,fn,a)=>page.evaluate(fn,a),isOpen=page=>run(page,()=>__game.craftScreen.isOpen),mode=page=>run(page,()=>__game.craftScreen.mode);
const text=(page,sel)=>run(page,s=>document.querySelector('#craft '+s)?.textContent||'',sel),hud=page=>run(page,()=>document.getElementById('roomHud').textContent);
const saved=(page,key)=>run(page,k=>JSON.parse(localStorage.getItem('emberdeep.'+k)||'null'),key);
const frames=(page,n=4)=>run(page,n=>new Promise(r=>{const want=(window.testClock||0)+32*n,i=setInterval(()=>{if(window.testClock>=want){clearInterval(i);r()}},15)}),n);
const pad=async(page,b)=>{await run(page,b=>{window.mockPad=true;window.pressedPad=[b]},b);await frames(page,2);await run(page,()=>{window.pressedPad=[]});await frames(page,2)};
// (with the screen up, what was last drawn behind it will do: the city takes a minute a picture here)
const pic=async(page,name)=>{if(shots){if(!await run(page,()=>__game.craftScreen.isOpen)){await run(page,()=>{window.__norender=false});await frames(page,2)}await run(page,()=>{window.hold=true});await page.screenshot({path:shots+'/'+name+'.png',timeout:0});await run(page,()=>{window.hold=false;window.__norender=true});console.log('  '+name+'.png')}};
const use=async page=>{await page.keyboard.down('KeyE');await frames(page,3);await page.keyboard.up('KeyE');await frames(page,2)};
// before the bench of one of the shops of that trade: where one can stand, facing it
const toBench=async(page,trade,want='')=>{
  const stores=await run(page,trade=>{const seen=new Set();return __game.ROOMS.state().test.trade.slates.spots.filter(s=>s.trade===trade&&s.store&&!seen.has(s.key)&&seen.add(s.key)).map(s=>JSON.parse(JSON.stringify(s.store)))},trade);
  for(const s of stores){
    const p=storePlan(s),P={storeAt:()=>s};
    for(const it of p.items){if(want&&it.k!==want)continue;
      for(const [dx,dz] of [[0,-1],[0,1],[1,0],[-1,0]]){
        const x=it.x+dx*(it.w/2+0.5),z=it.z+dz*(it.d/2+0.5),room=p.rooms.find(r=>x>r.x0+0.3&&x<r.x1-0.3&&z>r.z0+0.3&&z<r.z1-0.3);
        if(!room||p.items.some(o=>o.solid&&Math.abs(o.x-x)<o.w/2+0.3&&Math.abs(o.z-z)<o.d/2+0.3)||p.spots.some(q=>Math.hypot(q.x-x,q.z-z)<1.3))continue;
        const [wx,wz]=storeToWorld(s,x,z),[ix,iz]=storeToWorld(s,it.x,it.z),fx=(ix-wx),fz=(iz-wz),l=Math.hypot(fx,fz),b=benchAt(P,{x:wx,y:s.floorY,z:wz,fx:fx/l,fz:fz/l});
        if(!b)continue;
        await run(page,([x,z,yaw])=>__game.ROOMS.state().test.put(x,z,yaw,-0.35),[wx,wz,Math.atan2(fx,-fz)]);await frames(page,20);
        if(/work at/.test(await hud(page)))return b;
      }}
  }
  assert.fail('no bench to stand at for '+trade);
};
// three strokes, each when the mark is over the bright part
const strike=async(page,how)=>{
  for(let i=0;i<3;i++){
    await run(page,()=>new Promise(r=>{const i=setInterval(()=>{const s=__game.craftScreen.swing;if(s&&s.at>s.band[0]+s.band[1]*0.12&&s.at<s.band[0]+s.band[1]*0.88){clearInterval(i);if(window.strikeHow==='key')window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter'}));else if(window.strikeHow==='tap')document.querySelector('#craft .cr-work').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));r()}},4)}));
    if(how==='pad')await pad(page,0);else await frames(page,1);
  }
  await page.waitForFunction(()=>__game.craftScreen.mode==='out',null,{polling:50});
};
const part=name=>console.log('ok   '+name),day=page=>run(page,()=>{const S=__game.ROOMS.state();S.test.time(Math.floor(S.time().t)+1.42)});

try{
  /* ---------- at the forge, with the keyboard ---------- */
  if(does('forge')){
    const {page,errors,context}=await open();if(shots){await day(page);await frames(page,20)}
    const b=await toBench(page,'smith','forge');assert.deepEqual(b.crafts,['smithing']);assert.match(await hud(page),/work at the forge/);await pic(page,'at-the-forge');
    await use(page);await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});await pic(page,'the-order');
    assert.match(await text(page,'.bg-list'),/Knife.*Dagger.*Short sword/);
    // a dagger, of the iron that is carried
    await run(page,()=>[...document.querySelectorAll('#craft .bg-row')].find(r=>/^Dagger/.test(r.textContent)).click());
    for(let i=0;i<12&&!/Iron/.test(await text(page,'.cr-opt b'));i++)await page.keyboard.press('KeyR');
    assert.match(await text(page,'.cr-bill'),/Iron, ten bars you carry 1have it.*To pay4 setil/);assert.match(await text(page,'.cr-odds'),/\d+% to come out as you want it, up to \d+%/);
    // finer than one can: it says what it takes
    await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');assert.match(await text(page,'.bg-lines'),/smithing rank 2/);assert.ok(await run(page,()=>document.querySelector('#craft [data-do=make]').disabled));await pic(page,'too-fine-yet');
    const had=(await saved(page,'aritorTrade')).setil;await page.keyboard.press('Enter');assert.equal(await mode(page),'order');assert.equal((await saved(page,'aritorTrade')).setil,had);
    await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');assert.equal(await mode(page),'work');assert.equal((await saved(page,'aritorTrade')).setil,had-4,'the bench is paid for');await frames(page,6);await pic(page,'strike');
    await run(page,()=>{window.strikeHow='key'});await strike(page);await pic(page,'made');
    const o=await text(page,'.cr-out');assert.match(o,/You rolled \d+, \+0 for skill, [+−]\d+ for strength and \+3 for good blows/);
    const c=await saved(page,'crawler');
    if(!/Spoiled/.test(o)){const id=c.pack.find(id=>/^ari1-dg.*hme-/.test(id));assert.ok(id,'in the bag, and saved');await page.keyboard.press('KeyF');assert.match(await text(page,'.bg-say'),/You put it on/);assert.equal((await saved(page,'crawler')).gear.weapon,id)}
    assert.ok((await saved(page,'ariSkills')).xp.smithing>0,'something was learned');
    await page.keyboard.press('Enter');assert.equal(await mode(page),'order');assert.match(await text(page,'.cr-skill'),/of 50/);
    await page.keyboard.press('Escape');assert.ok(!await isOpen(page));await frames(page,4);assert.match(await hud(page),/work at the forge/);
    // broken off half way: luck does the rest, and nothing is lost
    await use(page);await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});await page.keyboard.press('Enter');assert.equal(await mode(page),'work');await page.keyboard.press('Escape');assert.equal(await mode(page),'out');await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.ok(!await isOpen(page));
    part('at the forge: ordered, paid for, struck, worn, learned');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- the shelf, a melt, and what a master can do ---------- */
  if(does('shelf')){
    const {page,errors,context}=await open({skills:{smithing:760}});if(shots){await day(page);await frames(page,20)}
    await toBench(page,'smith');await use(page);await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});await page.keyboard.press('Tab');
    const l=await text(page,'.bg-list');for(const w of ['Iron, ten bars','Copper','Trostium','Firesteel','Tomatite','Faddras','Tonac','Melt your own'])assert.ok(l.includes(w),w);
    await run(page,()=>[...document.querySelectorAll('#craft .bg-row')].find(r=>/^Trostium/.test(r.textContent)).click());await page.keyboard.press('Enter');assert.match(await text(page,'.bg-say'),/^Trostium, bar: yours for/);await pic(page,'materials');
    assert.ok((await saved(page,'aritorTrade')).lots.some(q=>q[0]==='trostium'));
    await run(page,()=>[...document.querySelectorAll('#craft .bg-row')].at(-1).click());await pic(page,'melting');await page.keyboard.press('Enter');assert.match(await text(page,'.bg-say'),/It runs red|It goes dull/);assert.ok((await saved(page,'aritorTrade')).lots.some(q=>q[0]==='firesteel'));
    await page.keyboard.press('Tab');await run(page,()=>[...document.querySelectorAll('#craft .bg-row')].find(r=>/^Short sword/.test(r.textContent)).click());
    for(let i=0;i<12&&!/Firesteel/.test(await text(page,'.cr-opt b'));i++)await page.keyboard.press('KeyR');for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');for(let i=0;i<8&&!/true aim/.test(await text(page,'.bg-worn'));i++)await page.keyboard.press('KeyG');
    assert.match(await text(page,'.bg-worn'),/Legendary.*A true aim.*Firesteel bar × 6/);await pic(page,'legendary-order');
    await run(page,()=>{window.strikeHow='key'});await page.keyboard.press('Enter');await strike(page);await pic(page,'legendary-result');
    part('the shelf, a melt and a master\'s order');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- the other crafts, each at its own bench ---------- */
  if(does('crafts')){
    const {page,errors,context}=await open({skills:{leatherwork:200,tailoring:200,woodwork:200,finework:200}});if(shots){await day(page);await frames(page,20)}
    for(const [trade,craft,some] of [['armor','leatherwork',/Jerkin/],['cloth','tailoring',/Cloak/],['rope','woodwork',/Longbow/],['jewels','finework',/Ring/],['lanterns','finework',/Hand lamp/]]){
      const b=await toBench(page,trade);console.log('  '+trade+': '+b.item);assert.ok(b.crafts.includes(craft));if(trade!=='lanterns')await pic(page,craft+'-bench');
      await use(page);await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});if(trade==='armor'){assert.match(await text(page,'header'),/Smithing.*Leatherwork/);await page.keyboard.press('Tab')}
      assert.match(await text(page,'.bg-list'),some);await page.keyboard.press('ArrowRight');await pic(page,craft+(trade==='lanterns'?'-lamps':''));
      await run(page,()=>{window.strikeHow='key'});await page.keyboard.press('Enter');assert.equal(await mode(page),'work',await text(page,'.bg-say'));await strike(page);if(trade==='cloth')await pic(page,'tailoring-result');
      await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.ok(!await isOpen(page));assert.ok((await saved(page,'ariSkills')).xp[craft]>200,craft);
    }
    part('leather, cloth, wood and fine work');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- the guild's own hearth ---------- */
  if(does('guild')){
    const {page,errors,context}=await open();if(shots){await day(page);await frames(page,20)}
    const ok=await run(page,async()=>{const S=__game.ROOMS.state(),H=S.journalMap().plan.civic.find(b=>b.id==='smithsguild');window.guild=H;window.guildAt=(lx,lz,tx,tz)=>{const [x,z]=H.world(lx,lz),[a,b]=H.world(tx,tz);S.test.put(x,z,Math.atan2(a-x,-(b-z)),-0.25)};return !!H});assert.ok(ok);
    // (its smiths come and go: wherever there is room beside them)
    for(const q of [[1.6,5.6,0,9.95],[-1.6,5.6,0,9.95],[0,8.85,0,9.95],[-1,8.85,-1,9.95],[1.6,8.8,1.6,9.95],[-1.8,8,-1.8,7],[2,7.6,2,6.6],[1.1,6.6,2,6.6],[-0.9,7,-1.8,7]]){await run(page,q=>window.guildAt(...q),q);await frames(page,20);if(/work at/.test(await hud(page)))break}
    assert.match(await hud(page),/work at the forge/);await pic(page,'guild-hearth');await use(page);await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});assert.match(await text(page,'h3'),/Smithing Guild/);
    part('the Smithing Guild');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- controller ---------- */
  if(does('controller')){
    const {page,errors,context}=await open();await pad(page,0);await toBench(page,'smith');const use_=await run(page,()=>/([ABXY]) work at/.exec(document.getElementById('roomHud').textContent)?.[1]||'');await pad(page,{A:0,B:1,X:2,Y:3}[use_]??2);
    await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});await frames(page,22);await pad(page,13);await pad(page,12);await pad(page,3);await pic(page,'controller');assert.match(await text(page,'.bg-hint'),/D-pad/);
    await pad(page,0);assert.equal(await mode(page),'work');await strike(page,'pad');await pad(page,1);await pad(page,1);assert.ok(!await isOpen(page));
    part('controller');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- touch, upright and on its side ---------- */
  for(const [name,width,height] of does('touch')?[['phone',390,780],['phone-wide',800,372]]:[]){
    const {page,errors,context}=await open({touch:true,width,height});await page.touchscreen.tap(300,200);await frames(page,4);await toBench(page,'smith');
    const btn=await run(page,()=>{const l=[...document.querySelectorAll('#touch .tbtn')].filter(b=>b.offsetParent&&/USE/i.test(b.textContent));const r=l[0]?.getBoundingClientRect();return r?[r.x+r.width/2,r.y+r.height/2]:null});assert.ok(btn,'a button to press');
    // (held for a few of the test's slow frames, as a finger is)
    const finger=await context.newCDPSession(page);await finger.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:btn[0],y:btn[1]}]});await frames(page,4);await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});await pic(page,name);
    assert.ok(await run(page,()=>document.querySelector('#craft .bg-box').scrollWidth<=innerWidth),'nothing runs off the side');
    await page.locator('#craft [data-do="stuff:1"]').first().tap();await page.locator('#craft [data-do="stuff:-1"]').first().tap();await page.locator('#craft [data-do=make]').tap();assert.equal(await mode(page),'work');await pic(page,name+'-strike');
    await run(page,()=>{window.strikeHow='tap'});await strike(page);await pic(page,name+'-made');await page.locator('#craft [data-do=again]').tap();await page.locator('#craft .bg-x').tap();assert.ok(!await isOpen(page));
    part('touch, '+name);assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- two players: each has their own bench, purse and skill, and one sees the other at work ---------- */
  if(does('party')){
    const context=await browser.newContext({viewport:{width:640,height:400}}),errors=[];
    await context.addInitScript(()=>{window.party=true});await context.addInitScript(boot,[crawler,goods,{}]);
    const join=async q=>{const page=await context.newPage();page.setDefaultTimeout(200000);page.on('pageerror',e=>errors.push(String(e)));await page.route(/127\.0\.0\.1:77/,r=>r.abort());
      await seedCrawler(page);await page.goto(server.url+'index.html?intro=0&net=local'+q);await page.waitForFunction(()=>window.__game?.hub?.lobbyReady,null,{polling:200});return page};
    const A=await join(''),code=await run(A,()=>{document.getElementById('hostBtn').click();return __game.MP.code}),B=await join('&room='+code);
    for(const p of [A,B])await p.waitForFunction(()=>__game.MP.peers.size===1&&[...__game.MP.peers.values()].every(q=>q.hub),null,{polling:200});
    for(const p of [A,B]){await run(p,()=>__game.startArchive('doors','aritor',{seed:7,depth:3}));await p.waitForFunction(()=>__game.state==='room'&&__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4,null,{polling:300})}
    await B.waitForFunction(()=>__game.doorVisit?.members.size===2,null,{polling:200});console.log('  both in the city');
    await A.bringToFront();await toBench(A,'smith');await use(A);await A.waitForFunction(()=>__game.craftScreen.isOpen,null,{polling:50});
    const t=await run(A,()=>__game.ROOMS.state().time().t);await A.keyboard.press('Enter');assert.equal(await mode(A),'work');
    await B.waitForFunction(()=>[...__game.ROOMS.state().test.workers.values()][0]?.act==='hammer',null,{polling:100});
    await run(A,()=>{window.strikeHow='key'});await strike(A);await B.waitForFunction(()=>__game.ROOMS.state().test.workers.size===0,null,{polling:100});
    assert.ok(await run(A,()=>__game.ROOMS.state().time().t)>t,'the city goes on meanwhile');await A.keyboard.press('Escape');await A.keyboard.press('Escape');
    assert.ok(!await isOpen(B)&&!await run(B,()=>__game.ROOMS.state().test.trade.skills.xp('smithing')),'what one learns is their own');
    part('two players');assert.deepEqual(errors,[]);await context.close();
  }
  console.log('aritor_craft_page_test: all good');
}finally{await browser.close();server.close()}
