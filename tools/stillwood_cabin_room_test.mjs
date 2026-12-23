// Run after npm run build. The still wood's log cabin in the real game: walk in, get locked in, find the way out; being hurt for standing
// still; a watcher's copy; leaving while inside. No frames are drawn (__norender), so it is quick.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {harness} from './stillwood_cabin_bot.mjs';

const browser=await chromium.launch({
  executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],
});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message+'\n'+error.stack));
  page.on('console',message=>{if(message.type()==='error'&&!/fabrication\/status/.test(message.text()))errors.push(message.text())});
  await page.addInitScript(()=>{window.__norender=true;localStorage.setItem('emberdeep.quality',JSON.stringify('medium'))});
  await page.goto(new URL('../index.html',import.meta.url).href);
  await page.waitForFunction(()=>window.__game?.previewRoom);
  await page.evaluate(()=>window.__game.startRun('CABIN',1,true));
  await page.evaluate('('+harness+')()');
  const ready=()=>page.waitForFunction(()=>window.cabin.S.ready,{},{timeout:180000});

  for(const seed of [+(process.env.CABIN_SEED??7),11]){
    await page.evaluate(seed=>window.cabin.enter(seed),seed);
    await ready();
    const up=await page.evaluate(()=>{
      const T=window.cabin,before=T.S.look();
      T.tick(200);
      const spec=T.cabinUp();
      T.before=before;
      const herd=T.S.rootwalker();
      return {spec,herd,far:Math.hypot(herd.x-T.b.x,herd.z-T.b.z),stats:T.S.cabins.stats,queue:T.C.queue.length,rooms:T.C.plan.rooms.length,look:T.S.look()};
    });
    assert.ok(up.spec.rise>=0.3&&up.spec.rise<=1.3,'rise '+up.spec.rise);
    assert.equal(up.queue,0,'the whole house is built from the update pump');
    assert.equal(up.herd.mode,'chase','the thing comes out to herd you: '+JSON.stringify(up.herd));
    console.log('seed',seed,'built',up.stats.built,'pieces, longest slice',up.stats.longest.toFixed(1),'ms ('+up.stats.longestName+')','rootwalker',up.far.toFixed(1),'m away');

    const locked=await page.evaluate(()=>{
      const T=window.cabin;T.G.P.hp=99;
      T.walkIn();T.tick(60);
      const snap=T.S.snap();T.snapIn=snap;
      return {locked:T.S.cabins.locked(),at:T.local(),look:T.S.look(),mode:T.C.hunt.mode,forest:T.S.rootwalker().mode,cb:snap.cb};
    });
    assert.equal(locked.locked,true,'walking in locks you in: '+JSON.stringify(locked.at));
    assert.equal(locked.look.mask,1<<2,'the wood is not drawn from indoors');
    assert.equal(locked.forest,'dormant');
    assert.equal(locked.cb.length,13);

    const solved=await page.evaluate(()=>{
      const T=window.cabin,r=T.solve();T.tick(90);
      return {...r,locked:T.S.cabins.locked(),look:T.S.look(),before:T.before,spent:T.S.cabins.spent(T.C.spec.i),
        at:T.local(),won:!!T.G.ACH.cabinEscape,active:T.R.active,hunt:T.C.hunt.mode};
    });
    assert.equal(solved.err,'',solved.err+' after '+solved.log.join(' > '));
    console.log('seed',seed,'out by',solved.log.join(' > '));
    assert.equal(solved.locked,false);
    assert.equal(solved.active,true);
    assert.deepEqual({...solved.look,density:0},{...solved.before,density:0},'the wood comes back exactly');
    assert.ok(solved.at.z<-7.6,'out behind the cabin '+JSON.stringify(solved.at));
    assert.equal(solved.spent,true);
    assert.equal(solved.won,true,'Nobody Home');

    const shut=await page.evaluate(()=>{
      const T=window.cabin;
      T.go(-7,-9,0.6,600);T.go(-7,6,0.6,900);T.go(-1.3,5.4,0.5,600);T.go(-1.3,2,0.3,300);T.go(-1.3,-2,0.3,200);
      return {at:T.local(),locked:T.S.cabins.locked()};
    });
    assert.ok(shut.at.z>-0.1&&!shut.locked,'a spent cabin stays shut '+JSON.stringify(shut.at));
    await page.evaluate(()=>window.cabin.R.abort());
    await page.evaluate(()=>{try{delete window.cabin.G.ACH.cabinEscape}catch(e){}});
  }

  // standing still in there hurts
  await page.evaluate(()=>window.cabin.enter(7));
  await ready();
  const hurt=await page.evaluate(()=>{
    const T=window.cabin;T.cabinUp();T.G.P.hp=99;T.walkIn();
    const modes=new Set();let first=0;
    for(let i=0;i<60*45&&T.R.active&&T.G.P.hp>97;i++){T.tick(1);modes.add(T.C.hunt.mode);if(!first&&T.G.P.hp<99)first=i/60}
    return {hp:T.G.P.hp,first,modes:[...modes]};
  });
  assert.ok(hurt.hp<=97,'two blows landed: '+JSON.stringify(hurt));
  assert.ok(['outside','breach','hunt','strike','recoil'].every(m=>hurt.modes.includes(m)),hurt.modes.join());
  console.log('first blow after',hurt.first.toFixed(1),'s');

  // a watcher sees the house, and an old snapshot puts the wood back
  const watched=await page.evaluate(()=>{
    const T=window.cabin,snap=JSON.parse(JSON.stringify(T.S.snap()));
    T.R.abort();T.R.watch('stillwood',snap);
    const S=T.R.state();T.R.update(1/60,{});T.R.update(1/60,{});
    const inside={house:S.cabins.inHouse(),mask:S.look().mask,hunt:S.cabins.peek(snap.cb[0]).C.hunt.mode};
    const old={...snap};delete old.cb;
    T.R.sync(old);for(let i=0;i<3;i++)T.R.update(1/60,{});
    const after={house:S.cabins.inHouse(),mask:S.look().mask};
    T.R.sync(snap);for(let i=0;i<3;i++)T.R.update(1/60,{});
    const again=S.cabins.inHouse();
    T.R.abort();
    return {inside,after,again,mode:snap.cb[5]};
  });
  assert.equal(watched.inside.house,true);
  assert.equal(watched.inside.mask,1<<2);
  assert.equal(watched.after.house,false);
  assert.equal(watched.after.mask,1);
  assert.equal(watched.again,true);

  // leaving while inside disposes everything, and the next visit is clean
  await page.evaluate(()=>window.cabin.enter(7));
  await ready();
  const gone=await page.evaluate(()=>{
    const T=window.cabin;T.cabinUp();T.G.P.hp=99;T.walkIn();T.tick(30);
    const was=T.S.cabins.locked(),S=T.S;T.R.abort();
    const after=S.cam.layers.mask;
    T.enter(7);
    return {was,after,mask:T.S.look().mask,cabins:T.S.cottages().length};
  });
  assert.deepEqual(gone,{was:true,after:1,mask:1,cabins:0});
  assert.deepEqual(errors,[]);
  console.log('stillwood cabin room ok');
}finally{
  await browser.close();
}
