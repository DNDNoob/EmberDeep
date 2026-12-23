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

  // dying in there leaves nothing of the house behind
  await page.evaluate(()=>{window.cabin.R.abort();window.cabin.enter(7)});
  await ready();
  const died=await page.evaluate(()=>{
    const T=window.cabin,S=T.S;T.cabinUp();T.G.P.hp=99;T.walkIn();
    for(let i=0;i<60*60&&T.R.active;i++){if(T.G.P.hp>1)T.G.P.hp=1;T.tick(1)}
    return {active:T.R.active,mask:S.cam.layers.mask,veil:document.body.classList.contains('room-act')};
  });
  assert.deepEqual(died,{active:false,mask:1,veil:false},'killed in the house');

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
  // every wood has a way on foot to its cabin's steps; and in the first dozen, somebody who only walks there from 30 m is not caught
  const walks=[],nowhere=[];
  for(let seed=1;seed<=40;seed++){
    await page.evaluate(seed=>{window.cabin.R.abort();window.cabin.enter(seed)},seed);
    await ready();
    const r=await page.evaluate(walk=>{
      const T=window.cabin,S=T.S;
      S.walkedHome(5000);T.tick(2);
      const spec=S.cottages()[0];S.cabins.finishBuild();T.C=S.cabins.peek(spec.i).C;
      const way=T.pathTo(-1.3,5.4);
      if(!way)return {reach:false};
      if(!walk)return {reach:true};
      // 30 m out from the door, facing it
      const q=T.toWorld(T.C.spec,-1.3,30);
      Object.assign(T.b,{x:q.x,z:q.z,y:S.G(q.x,q.z),vx:0,vy:0,vz:0});
      T.aim(-1.3,1.6,0);S.pitch=0;T.G.P.hp=99;T.tick(1);
      const path=T.pathTo(-1.3,5.4);
      if(!path)return {reach:false,from:30};
      let seen=false,frames=0,nearest=99;
      const watch=()=>{
        const w=S.rootwalker();
        if(w.mode!=='dormant'){seen=true;nearest=Math.min(nearest,Math.hypot(w.x-T.b.x,w.z-T.b.z))}
      };
      const step=(x,z,near)=>{
        for(let i=0;i<200&&T.R.active&&!S.cabins.locked();i++){
          const p=T.local();if(Math.hypot(p.x-x,p.z-z)<near)return;
          T.aim(x,p.y+1.6,z);S.pitch=0;T.tick(1,{my:-1});watch();frames++;
        }
      };
      for(const p of path)step(p.x,p.z,0.35);
      for(const [x,z] of [[-1.3,2],[-1.3,-.8],[-1.3,-2.4]])step(x,z,0.3);
      return {reach:true,locked:S.cabins.locked(),seen,hp:T.G.P.hp,seconds:+(frames/60).toFixed(1),nearest:+nearest.toFixed(1),at:T.local()};
    },seed<=12);
    if(!r.reach)nowhere.push(seed);
    else if(seed<=12)walks.push({seed,...r});
  }
  assert.deepEqual(nowhere,[],'no way to the cabin on foot');
  console.log('walking to the door from 30 m, seconds/nearest:',walks.map(w=>w.seconds+'/'+w.nearest).join(' '));
  for(const w of walks)assert.ok(w.locked&&w.hp===99&&w.seen,'a walker from 30 m gets in unhurt, with the thing behind: '+JSON.stringify(w));

  // touch and controller, through the game's own input: ACT or the pad's use button opens a passage, crouching passes the hearth
  for(const device of ['touch','controller']){
    const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:device==='touch',isMobile:device==='touch'});
    await context.addInitScript(()=>{
      window.__norender=true;localStorage.setItem('emberdeep.quality',JSON.stringify('low'));
      const waiting=[];window.requestAnimationFrame=fn=>waiting.push(fn);
      window.frames_=(n=1)=>{for(let i=0;i<n;i++){const now=window.testClock=(window.testClock??performance.now())+1000/60;for(const fn of waiting.splice(0))fn(now)}};
      window.padDown=[];window.padAxes=[0,0,0,0];window.mockPad=false;
      Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPad?[{id:'Test controller',index:0,connected:true,mapping:'standard',axes:window.padAxes,
        buttons:Array.from({length:17},(_,i)=>({pressed:window.padDown.includes(i),value:+window.padDown.includes(i)}))}]:[]});
    });
    const phone=await context.newPage();
    phone.on('pageerror',error=>errors.push(error.message+'\n'+error.stack));
    await phone.goto(new URL('../index.html',import.meta.url).href);
    await phone.waitForFunction(()=>window.__game?.previewRoom,null,{polling:100});
    await phone.evaluate(()=>window.__game.startRun('CABIN',1,true));
    await phone.evaluate('('+harness+')()');
    // a house with a hearth (frames are stepped by hand here, so the waiting is too)
    let seed=0;
    for(let s=1;s<60&&!seed;s++){
      await phone.evaluate(s=>{window.cabin.R.abort();window.cabin.enter(s)},s);
      for(let i=0;i<1200&&!await phone.evaluate(()=>{window.frames_(1);return window.cabin.S.ready});i++)await phone.waitForTimeout(50);
      if(await phone.evaluate(()=>{
        const T=window.cabin,S=T.S;S.walkedHome(5000);T.tick(2);S.cabins.finishBuild();
        return S.cabins.peek(0).C.plan.links.some(l=>l.type==='fireplace');
      }))seed=s;
    }
    assert.ok(seed,'a house with a hearth');
    await phone.evaluate(seed=>{window.cabin.R.abort();window.cabin.enter(seed)},seed);
    for(let i=0;i<1200&&!await phone.evaluate(()=>{window.frames_(1);return window.cabin.S.ready});i++)await phone.waitForTimeout(50);
    await phone.evaluate(device=>{
      const T=window.cabin;
      if(device==='controller')window.mockPad=true;
      window.frames_(3);
      T.cabinUp();T.S.cabins.finishBuild();T.G.P.hp=99;T.walkIn();T.tick(30);
    },device);
    if(device==='touch'){
      await phone.locator('#tJump').dispatchEvent('touchstart',{touches:[],changedTouches:[]});
      await phone.locator('#tJump').dispatchEvent('touchend',{touches:[],changedTouches:[]});
    }
    const stood=await phone.evaluate(()=>{
      const T=window.cabin,C=T.C,l=C.plan.links.find(l=>l.type==='fireplace'),IN={n:[0,1],s:[0,-1],e:[-1,0],w:[1,0]}[l.side];
      const q=T.toWorld(C.spec,l.trigger.x+IN[0],l.trigger.z+IN[1]);
      Object.assign(T.b,{x:q.x,z:q.z,y:C.spec.y+C.plan.rooms[l.a].y,vx:0,vy:0,vz:0});T.G.P.hp=99;
      window.frames_(1);T.aim(l.trigger.x,l.trigger.y,l.trigger.z);window.frames_(8);T.aim(l.trigger.x,l.trigger.y,l.trigger.z);window.frames_(2);
      window.link=l;
      return {open:C.state.open.has(l.id),act:document.body.classList.contains('room-act'),label:document.getElementById('tFlash').textContent};
    });
    assert.equal(stood.open,false);
    assert.equal(stood.act,true,device+': the hearth can be aimed at '+JSON.stringify(stood));
    if(device==='touch'){
      assert.equal(stood.label,'ACT');
      assert.ok(await phone.locator('#tFlash').isVisible(),'the ACT button shows');
      await phone.locator('#tFlash').dispatchEvent('touchstart',{touches:[],changedTouches:[]});
      await phone.evaluate(()=>window.frames_(3));
      await phone.locator('#tFlash').dispatchEvent('touchend',{touches:[],changedTouches:[]});
    }else await phone.evaluate(()=>{window.padDown=[2];window.frames_(3);window.padDown=[];window.frames_(2)});
    assert.equal(await phone.evaluate(()=>window.cabin.C.state.open.has(window.link.id)),true,device+' opens the passage');
    // standing, the opening is too low; crouched, through
    const go=()=>phone.evaluate(device=>{
      const T=window.cabin,C=T.C,l=window.link,[fx,fz]=[l.far.x,l.far.z];
      T.G.P.hp=99;
      for(let i=0;i<60;i++){
        T.aim(fx,T.local().y+1,fz);T.S.pitch=0;
        if(device==='controller')window.padAxes=[0,-1,0,0];else window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}));
        C.state.open.add(l.id);window.frames_(1);
      }
      window.padAxes=[0,0,0,0];window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}));
      const p=T.local(),ix=Math.sin(l.ry),iz=Math.cos(l.ry);
      return {depth:-((p.x-l.x)*ix+(p.z-l.z)*iz),crouched:T.b.crouched,len:l.len};
    },device);
    const stopped=await go();
    assert.ok(stopped.depth<0.2,device+': standing does not fit the hearth '+JSON.stringify(stopped));
    if(device==='touch')await phone.locator('#tCrouch').dispatchEvent('touchstart',{touches:[],changedTouches:[]});
    else{
      // D-pad down is crouch
      assert.equal(await phone.evaluate(()=>{window.padDown=[13];window.frames_(3);return window.cabin.b.crouched}),true,'D-pad down crouches');
    }
    let through;
    for(let k=0;k<4;k++){through=await go();if(through.depth>through.len)break}
    assert.ok(through.depth>through.len,device+': crouching passes the hearth '+JSON.stringify(through));
    console.log(device+' opens a passage and crouches through the hearth (seed '+seed+')');
    await context.close();
  }
  assert.deepEqual(errors,[]);
  console.log('stillwood cabin room ok');
}finally{
  await browser.close();
}
