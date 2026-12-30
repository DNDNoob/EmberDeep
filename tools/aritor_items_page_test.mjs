// Ari's made things in the built game (docs/aritor-items.md), in Chromium: what an armorer has out, bought and put on with the keyboard, a controller and
// a finger; a job's paper and its pay; a crate on the beach; the AI's names, and none; the desert market knowing it all; and a party of two who see the
// same things and hear one another's names. Needs a built index.html and a playwright.
// node tools/aritor_items_page_test.mjs [--only shop|ai|pay|controller|touch|smith|party] [--shots <folder>]   (--how keys|pad|phone|phone-wide: one way at the smith's; --shots also draws the city and keeps pictures)
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {seedCrawler} from './aritor_seed.mjs';
import {newCrawler} from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const arg=n=>process.argv.includes(n)?process.argv[process.argv.indexOf(n)+1]:'',shots=arg('--shots'),only=arg('--only'),does=n=>!only||only===n;
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const crawler=newCrawler(mulberry32(3),{job:'rogue',name:'Hild'});crawler.made=true;crawler.gear={weapon:'shortsword',leftHand:'tinbuckler'};
const goods={v:1,setil:6400,visits:2,lots:[['bread',3,0,6]]};
// a helper that names whatever it is asked about, or none at all
const STORY='It hung in a kitchen by the harbor for years, and the whole street knew it by its rattle.';
const helper=asks=>async r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  let q={};try{q=r.request().postDataJSON()||{}}catch{}
  if(q.task!=='ariItem')return r.abort();
  asks.push(q);return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify({name:'Grandmother\'s '+q.thing.split(' ').pop(),story:STORY})});
};
const boot=([crawler,goods,brain])=>{
  window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');localStorage.setItem('emberdeep.brain',JSON.stringify(brain));
  if(!localStorage.getItem('emberdeep.crawler')){localStorage.setItem('emberdeep.crawler',JSON.stringify(crawler));localStorage.setItem('emberdeep.aritorTrade',JSON.stringify(goods))}
  localStorage.setItem('emberdeep.archive.doors',JSON.stringify({aritor:{seed:7,depth:3}}));
  window.requestAnimationFrame=fn=>{window.nextFrame=fn};
  setInterval(()=>{if(window.nextFrame&&!window.hold)window.nextFrame(window.testClock=Math.max((window.testClock??0)+32,window.party?performance.now():0))},30);
  window.pressedPad=[];window.mockPad=false;
  Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPad?[{id:'Test controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},(_,i)=>({pressed:window.pressedPad.includes(i),value:+window.pressedPad.includes(i)}))}]:[]});
};
async function open({touch=false,width=1180,height=720,brain=false}={}){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),page=await context.newPage(),errors=[],asks=[];page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!/GL Driver|favicon|net::|Failed to load/.test(m.text()))errors.push(m.text())});
  await page.addInitScript(boot,[crawler,goods,brain]);await page.route('**/emberdeep/**',(r)=>/\/forge$/.test(r.request().url())&&brain?helper(asks)(r):/127\.0\.0\.1:77/.test(r.request().url())?r.abort():r.continue());
  await seedCrawler(page);await page.goto(server.url+'index.html?intro=0');
  await page.waitForFunction(()=>window.__game?.genFloor,null,{polling:200});await page.evaluate(()=>{__game.startRun('bag1',1,true)});
  assert.ok(await page.evaluate(()=>__game.previewRoom('aritor',7)),'the room opens');
  await page.waitForFunction(()=>__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4,null,{polling:300,timeout:300000});
  return {page,errors,context,asks};
}
const run=(page,fn,a)=>page.evaluate(fn,a),isOpen=page=>run(page,()=>__game.bagScreen.isOpen);
const text=(page,sel)=>run(page,s=>document.querySelector('#bag '+s)?.textContent||'',sel),hud=page=>run(page,()=>document.getElementById('roomHud').textContent);
const saved=(page,key)=>run(page,k=>JSON.parse(localStorage.getItem('emberdeep.'+k)||'null'),key);
const frames=(page,n=4)=>run(page,n=>new Promise(r=>{const want=(window.testClock||0)+32*n,i=setInterval(()=>{if(window.testClock>=want){clearInterval(i);r()}},15)}),n);
const pad=async(page,b)=>{await run(page,b=>{window.mockPad=true;window.pressedPad=[b]},b);await frames(page,2);await run(page,()=>{window.pressedPad=[]});await frames(page,2)};
const pic=async(page,name)=>{if(shots){await run(page,()=>{window.__norender=false});await frames(page,2);await run(page,()=>{window.hold=true});await page.screenshot({path:shots+'/'+name+'.png',timeout:0});await run(page,()=>{window.hold=false;window.__norender=true});console.log('  '+name+'.png')}};
// before the keeper of a trade who has the finest thing out today
const toKeeper=async(page,trade)=>{
  const key=await run(page,trade=>{
    const S=__game.ROOMS.state(),T=S.test,rank={Common:0,Uncommon:1,Rare:2,Epic:3},best=s=>Math.max(-1,...T.made.at(s).map(q=>rank[S.bag.gear.item(q.id).rarity]));
    const s=T.trade.slates.spots.filter(q=>q.trade===trade&&q.store).sort((a,b)=>best(b)-best(a))[0];if(!s)return '';
    T.put(s.x-Math.sin(s.yaw)*1.35,s.z-Math.cos(s.yaw)*1.35,Math.atan2(Math.sin(s.yaw),-Math.cos(s.yaw)),-0.28);return s.key},trade);
  assert.ok(key,'a '+trade+' keeps a counter');await page.waitForFunction(t=>__game.ROOMS.state().bag?.keeper()?.trade===t,trade,{polling:100,timeout:60000});await frames(page,18);return key;
};
const use=async page=>{await page.keyboard.down('KeyE');await frames(page,3);await page.keyboard.up('KeyE');await frames(page,2)};
const part=name=>console.log('ok   '+name);

try{
  /* ---------- at a counter ---------- */
  if(does('shop')){
    const {page,errors,context}=await open();
    if(shots){await run(page,()=>{const S=__game.ROOMS.state();S.test.time(Math.floor(S.time().t)+1.42)});await frames(page,20)}
    await toKeeper(page,'armor');await pic(page,'armorer');
    assert.match(await hud(page),/Look over the wares: I/,'the screen says there is something');
    await page.keyboard.press('KeyI');assert.match(await text(page,'header [aria-pressed=true]'),/For sale here: [7-9]/,'with nothing they would buy it opens on what they sell');
    const n=await run(page,()=>document.querySelectorAll('#bag .bg-row').length);assert.ok(n>=2);await pic(page,'for-sale');
    // the finest that can be worn
    await run(page,()=>{const l=[...document.querySelectorAll('#bag .bg-row')],r=['Epic','Rare','Uncommon'].map(c=>l.find(q=>q.classList.contains('r-'+c))).find(Boolean)||l[0];r.click()});await pic(page,'for-sale-fine');
    const name=await text(page,'.bg-det .nm'),before=(await saved(page,'aritorTrade')).setil;assert.match(await text(page,'.bg-acts'),/Buy for .*Buy and put on/);
    await page.keyboard.press('KeyG');assert.match(await text(page,'.bg-say'),/Press again to buy it and put it on, for/);assert.equal((await saved(page,'aritorTrade')).setil,before,'the first press pays nothing');
    await page.keyboard.press('KeyG');if(shots&&!/^You buy/.test(await text(page,'.bg-say')))await page.keyboard.press('KeyG');
    assert.ok((await text(page,'.bg-say')).startsWith('You buy '+name+' for '),await text(page,'.bg-say'));assert.match(await text(page,'.bg-say'),/You put it on/);
    const c=await saved(page,'crawler'),worn=Object.values(c.gear).find(id=>id.startsWith('ari1-'));assert.ok(worn,'saved on the crawler');assert.ok((await saved(page,'aritorTrade')).setil<before);
    assert.equal(await run(page,()=>document.querySelectorAll('#bag .bg-row').length),n-1,'and it is off the counter');await pic(page,'bought');
    // round the sides with one key, and sold again for less than half
    await page.keyboard.press('Tab');assert.match(await text(page,'header [aria-pressed=true]'),/Carried/);await pic(page,'carried');
    await page.keyboard.press('ArrowLeft');await run(page,name=>{[...document.querySelectorAll('#bag .bg-slot')].find(s=>s.textContent.includes(name)).click()},name);await page.keyboard.press('Enter');assert.match(await text(page,'.bg-say'),/You take off/);
    await page.keyboard.press('Tab');assert.match(await text(page,'header [aria-pressed=true]'),/Sell here/);await run(page,name=>{[...document.querySelectorAll('#bag .bg-row')].find(s=>s.textContent.includes(name)).click()},name);
    const poor=(await saved(page,'aritorTrade')).setil;await page.keyboard.press('Enter');await page.keyboard.press('Enter');assert.ok((await text(page,'.bg-say')).startsWith('Sold '+name));
    const back=(await saved(page,'aritorTrade')).setil-poor;assert.ok(back>0&&back<(before-poor)/2+2,back+' of '+(before-poor));
    await page.keyboard.press('Escape');assert.ok(!await isOpen(page));
    // a bag of everything, sorted by its tags
    if(shots){await run(page,async()=>{const S=__game.ROOMS.state(),T=S.test,all=T.trade.slates.spots.filter(q=>q.store).flatMap(s=>T.made.at(s).map(q=>q.id));all.filter((_,i)=>i%5===0).slice(0,26).forEach(id=>S.bag.award(id))});await page.keyboard.press('KeyI');await run(page,()=>document.querySelector('#bag [data-bag=carry]').click());await pic(page,'a-full-bag');await page.keyboard.press('Escape')}
    part('at a counter: seen, bought, worn, taken off, sold');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- a smith's full counter: the whole of it can be reached and bought from, on a screen, with a controller and on a phone ---------- */
  for(const [how,width,height] of does('smith')?[['keys',1180,720],['pad',1180,720],['phone',390,780],['phone-wide',800,372]].filter(q=>!arg('--how')||q[0]===arg('--how')):[]){
    const touch=how.startsWith('phone'),{page,errors,context}=await open({touch,width,height});
    if(touch){await page.touchscreen.tap(300,200);await frames(page,4)}else if(how==='pad')await pad(page,0);
    if(shots&&how==='keys'){await run(page,()=>{const S=__game.ROOMS.state();S.test.time(Math.floor(S.time().t)+1.42)});await frames(page,20)}
    await toKeeper(page,'smith');if(how==='keys')await pic(page,'smith');
    const wares=await run(page,()=>__game.ROOMS.state().bag.wares().map(r=>[r.name,__game.ROOMS.state().bag.gear.item(r.id).kind]));
    assert.ok(wares.length>=6&&wares.length<=8&&wares.filter(w=>w[1]==='weapon').length>=3&&wares.filter(w=>w[1]==='armor').length>=3,JSON.stringify(wares));
    if(touch){const at=await run(page,()=>{const r=document.getElementById('tInv').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});await page.touchscreen.tap(at[0],at[1])}else if(how==='pad')await pad(page,11);else await page.keyboard.press('KeyI');
    await frames(page,3);await run(page,()=>document.querySelector('#bag [data-bag=buy]').click());assert.equal(await run(page,()=>document.querySelectorAll('#bag .bg-row').length),wares.length);if(shots)await run(page,()=>[...document.querySelectorAll('#bag .bg-row')].find(r=>/trostium|festra/i.test(r.textContent))?.click());await pic(page,'smith-'+how);
    // to the last of the list
    if(shots)await run(page,()=>document.querySelector('#bag .bg-row').click());
    if(touch)await page.locator('#bag .bg-row').last().tap();else for(let i=1;i<wares.length;i++){if(how==='pad')await pad(page,13);else await page.keyboard.press('ArrowDown')}
    const last=await run(page,()=>{const l=document.querySelectorAll('#bag .bg-row'),r=l[l.length-1],b=r.getBoundingClientRect(),p=r.parentElement.closest('.bg-list,.bg-rows,.bg-box')?.getBoundingClientRect()||{top:0,bottom:innerHeight},d=document.querySelector('#bag .bg-det').getBoundingClientRect();return {on:r.getAttribute('aria-selected')==='true'||r.classList.contains('on')||r.classList.contains('sel'),cls:r.className,top:b.top,bottom:b.bottom,under:Math.min(p.bottom,d.top>b.top?d.top:1e9),name:document.querySelector('#bag .bg-det .nm').textContent,row:r.textContent}});
    assert.ok(last.row.startsWith(last.name)||last.row.includes(last.name),'the last is chosen: '+JSON.stringify(last));assert.ok(last.top>=0&&last.bottom<=last.under+2,'and in full view: '+JSON.stringify(last));await pic(page,'smith-'+how+'-last');
    assert.ok(await run(page,()=>document.querySelector('.bg-box').scrollWidth<=innerWidth),'nothing runs off the side');
    if(touch){await page.locator('#bag [data-bag=pick]').tap();await page.locator('#bag [data-bag=pick]').tap()}else if(how==='pad'){await pad(page,0);await pad(page,0)}else{await page.keyboard.press('Enter');await page.keyboard.press('Enter')}
    assert.match(await text(page,'.bg-say'),/^You buy/);assert.equal(await run(page,()=>document.querySelectorAll('#bag .bg-row').length),wares.length-1);
    part('a smith\'s counter, '+how);assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- the AI names the finer things ---------- */
  if(does('ai')){
    const {page,errors,context,asks}=await open({brain:true});
    const key=await toKeeper(page,'armor'),fine=await run(page,key=>{const S=__game.ROOMS.state();return S.test.made.at({...S.test.trade.slates.spots.find(s=>s.key===key)}).filter(q=>S.bag.gear.item(q.id).rarity!=='Common').map(q=>q.id)},key);
    assert.ok(fine.length,'some are fine enough');
    await page.waitForFunction(ids=>ids.every(id=>/^Grandmother's /.test(__game.ROOMS.state().bag.gear.item(id).name)),fine,{polling:200});assert.ok(asks.every(q=>q.brief&&q.does&&!/\d/.test(q.does)));
    await page.keyboard.press('KeyI');await run(page,()=>[...document.querySelectorAll('#bag .bg-row')].find(r=>/Grandmother/.test(r.textContent)).click());assert.match(await text(page,'.bg-lines'),/whole street knew it/);await pic(page,'named-by-the-ai');
    await page.keyboard.press('Enter');await page.keyboard.press('Enter');assert.match(await text(page,'.bg-say'),/^You buy Grandmother's/);await page.keyboard.press('Escape');
    const words=(await saved(page,'ariMade')).words,id=Object.keys(words)[0];assert.ok(id&&words[id].name.startsWith('Grandmother'));
    // the desert market, in the same game: it knows the thing, by its name, and what it does
    await run(page,()=>__game.roomLeave?.());await frames(page,6);assert.ok(await run(page,()=>__game.previewRoom('bazaar',7)),'the desert market opens');
    await page.waitForFunction(()=>__game.ROOMS.kind==='bazaar'&&__game.ROOMS.state()?.t>0.3,null,{polling:300,timeout:200000});
    const c=await saved(page,'crawler');assert.ok(c.pack.includes(id),'it is in the pack there');
    part('names from the AI, kept, and carried to the desert');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- a job's paper and its pay, and a crate on the beach ---------- */
  if(does('pay')){
    const {page,errors,context}=await open();
    const job=await run(page,()=>{const T=__game.ROOMS.state().test,E=T.jobs.engine,l=E.offers().filter(j=>T.made.prize(j)&&!j.rewards?.good);const j=l.find(j=>j.tier==='Gold')||l[0];return {id:j.id,prize:T.made.prize(j),n:l.length,of:E.offers().length}});
    assert.ok(job.prize&&job.n>=3,'some jobs pay with a thing: '+job.n+' of '+job.of);
    if(shots){await run(page,()=>{const S=__game.ROOMS.state(),b=S.test.jobs.board;S.test.time(Math.floor(S.time().t)+1.42);S.test.put(b.x-Math.sin(b.yaw)*1.9,b.z-Math.cos(b.yaw)*1.9,Math.atan2(Math.sin(b.yaw),-Math.cos(b.yaw)),0)});await frames(page,40);
      await run(page,id=>{const J=__game.ROOMS.state().test.jobs,b=J.board,i=J.rows.findIndex(j=>j.id===id);if(i<0)return;const c=i%6,r=Math.floor(i/6),u=(12+(c+0.5)*176)/1080,v=(70+(r+0.5)*172)/768;__game.ROOMS.state().yaw+=(u-0.5)*b.w/1.9;__game.ROOMS.state().pitch=Math.atan2(b.y+(0.5-v)*b.h-1.6-__game.ROOMS.state().walker.b.y,1.9)},job.id);
      await frames(page,6);await use(page);await page.waitForTimeout(9000);await pic(page,'job-paper')}
    // (that finishing a job hands it over is in aritor_jobs_test; here, that it lands in the bag and is saved)
    const name=await run(page,id=>{const S=__game.ROOMS.state();return S.bag.award(S.test.made.prize(S.test.jobs.engine.job(id)))},job.id);assert.ok(name);
    assert.ok((await saved(page,'crawler')).pack.includes(job.prize));
    // the beach: walk up, look, press
    const find=await run(page,()=>{const S=__game.ROOMS.state(),d=S.test.at('door'),q=[...S.test.finds.list].sort((a,b)=>Math.hypot(a.x-d.x,a.z-d.z)-Math.hypot(b.x-d.x,b.z-d.z))[0];S.test.put(q.x+1.5,q.z,-Math.PI/2,-0.5);return {key:q.key,id:q.id,n:S.test.finds.list.length}});
    await frames(page,30);assert.match(await hud(page),/open/);await pic(page,'crate-on-the-beach');
    await use(page);await frames(page,8);assert.ok((await saved(page,'crawler')).pack.includes(find.id),'in the bag');assert.ok((await saved(page,'ariMade')).gone.includes(find.key));await pic(page,'crate-opened');
    await frames(page,30);assert.equal(await run(page,()=>__game.ROOMS.state().test.finds.list.length),find.n-1);
    part('a job\'s pay and the beach');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- controller ---------- */
  if(does('controller')){
    const {page,errors,context}=await open();await pad(page,0);await toKeeper(page,'cloth');await pad(page,11);assert.ok(await isOpen(page));
    for(let i=0;i<3&&!/For sale/.test(await text(page,'header [aria-pressed=true]'));i++)await pad(page,8);assert.match(await text(page,'header [aria-pressed=true]'),/For sale here/);
    await pic(page,'controller');await pad(page,6);await pad(page,6);assert.match(await text(page,'.bg-say'),/^You buy .* You put it on/);await pad(page,1);assert.ok(!await isOpen(page));
    part('controller');assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- touch, upright and on its side ---------- */
  for(const [name,width,height] of does('touch')?[['phone',390,780],['phone-wide',800,372]]:[]){
    const {page,errors,context}=await open({touch:true,width,height});await page.touchscreen.tap(300,200);await frames(page,4);await toKeeper(page,'armor');
    const at=await run(page,()=>{const r=document.getElementById('tInv').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});await page.touchscreen.tap(at[0],at[1]);await frames(page,3);assert.ok(await isOpen(page));
    await page.locator('#bag [data-bag=buy]').tap();await pic(page,name);
    assert.ok(await run(page,()=>document.querySelector('.bg-box').scrollWidth<=innerWidth),'nothing runs off the side');
    await page.locator('#bag [data-bag=pick]').tap();await page.locator('#bag [data-bag=pick]').tap();assert.match(await text(page,'.bg-say'),/^You buy/);await page.locator('#bag .bg-x').tap();
    part('touch, '+name);assert.deepEqual(errors,[]);await context.close();
  }
  /* ---------- two players: the same things on the same counter, one AI's names for both, each their own ---------- */
  if(does('party')){
    const context=await browser.newContext({viewport:{width:640,height:400}}),errors=[],asks=[];
    await context.addInitScript(()=>{window.party=true});await context.addInitScript(boot,[crawler,goods,true]);let calls=0;
    // (only the first to ask is answered by an AI; the other one's is slow to the point of silence)
    const join=async(q,brain)=>{const page=await context.newPage();page.setDefaultTimeout(200000);page.on('pageerror',e=>errors.push(String(e)));
      await page.route('**/emberdeep/**',r=>/\/forge$/.test(r.request().url())&&brain?(calls++,helper(asks)(r)):/127\.0\.0\.1:77/.test(r.request().url())?r.abort():r.continue());
      await seedCrawler(page);await page.goto(server.url+'index.html?intro=0&net=local'+q);await page.waitForFunction(()=>window.__game?.hub?.lobbyReady,null,{polling:200});return page};
    const A=await join('',true),code=await run(A,()=>{document.getElementById('hostBtn').click();return __game.MP.code}),B=await join('&room='+code,false);
    for(const p of [A,B])await p.waitForFunction(()=>__game.MP.peers.size===1&&[...__game.MP.peers.values()].every(q=>q.hub),null,{polling:200});
    const inside=()=>__game.state==='room'&&__game.ROOMS.state()?.bag&&__game.ROOMS.state().t>0.4;
    for(const p of [A,B]){await run(p,()=>__game.startArchive('doors','aritor',{seed:7,depth:3}));await p.waitForFunction(inside,null,{polling:300})}
    await B.waitForFunction(()=>__game.doorVisit?.members.size===2,null,{polling:200});console.log('  both in the city');
    await B.waitForFunction(()=>__game.ROOMS.state().test.trade.day!==null,null,{polling:200});
    const list=p=>run(p,()=>{const T=__game.ROOMS.state().test;return [T.trade.salt,T.trade.day,T.finds.list.map(q=>q.id),T.trade.slates.spots.filter(s=>s.trade==='armor'&&s.store).map(s=>T.made.at(s).map(q=>q.id))]});
    // (one who joins wakes on their own next morning, until the leader's time reaches them)
    await B.waitForFunction(([salt,day])=>{const t=__game.ROOMS.state().test.trade;return t.salt===salt&&t.day===day},(await list(A)).slice(0,2),{polling:200});await frames(B,20);
    assert.deepEqual(await list(B),await list(A),'the same day, the same things');
    await A.bringToFront();const key=await toKeeper(A,'armor');await A.waitForFunction(()=>__game.ROOMS.state().bag.wares().some(r=>/^Grandmother/.test(r.name)),null,{polling:200});
    const named=await run(A,()=>__game.ROOMS.state().bag.wares().filter(r=>/^Grandmother/.test(r.name)).map(r=>r.id));
    await B.waitForFunction(id=>/^Grandmother/.test(__game.ROOMS.state().bag.gear.item(id).name),named[0],{polling:200});
    await A.keyboard.press('KeyI');await run(A,()=>document.querySelector('#bag [data-bag=buy]').click());await run(A,()=>[...document.querySelectorAll('#bag .bg-row')].find(r=>/Grandmother/.test(r.textContent)).click());
    await A.keyboard.press('Enter');await A.keyboard.press('Enter');assert.match(await text(A,'.bg-say'),/^You buy Grandmother/);await A.keyboard.press('Escape');
    assert.ok(await run(B,([key,id])=>{const S=__game.ROOMS.state();return S.test.made.at(S.test.trade.slates.spots.find(s=>s.key===key)).some(q=>q.id===id)&&!S.bag.gear.count(id)},[key,named[0]]),'a friend\'s purchase is theirs, and there is one for you too');
    part('two players');assert.deepEqual(errors,[]);await context.close();
  }
  console.log('aritor_items_page_test: all good');
}finally{await browser.close();server.close()}
