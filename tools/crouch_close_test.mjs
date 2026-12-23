// Run after npm run build. Ctrl is also crouch, so Ctrl+W must not silently close the game.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {stillwoodSites} from '../src/stillwood-detail.js';
const {chromium}=createRequire(import.meta.url)('playwright');

const browser=await chromium.launch({
  executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],
});

try{
  const page=await browser.newPage({viewport:{width:640,height:360}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // a file:// page has no fabrication server to ask
  page.on('console',message=>{if(message.type()==='error'&&!message.text().includes('/api/fabrication/status'))errors.push(message.text())});
  await page.addInitScript(()=>{window.__norender=true;localStorage.setItem('emberdeep.quality','"low"')});
  await page.goto(new URL('../index.html',import.meta.url).href);
  await page.waitForFunction(()=>window.__game?.previewRoom);
  const asks=()=>page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});dispatchEvent(e);return e.defaultPrevented});
  const prevented=(code,init={})=>page.evaluate(([code,init])=>{
    const e=new KeyboardEvent('keydown',{code,cancelable:true,bubbles:true,...init});
    dispatchEvent(e);dispatchEvent(new KeyboardEvent('keyup',{code}));
    return e.defaultPrevented;
  },[code,init]);
  const checkCtrl=async where=>{
    assert.equal(await asks(),false,where+': no prompt without Ctrl');
    for(const key of ['ControlLeft','ControlRight']){
      await page.evaluate(code=>dispatchEvent(new KeyboardEvent('keydown',{code,ctrlKey:true})),key);
      assert.equal(await asks(),true,where+': prompt while '+key+' is held');
      await page.evaluate(code=>dispatchEvent(new KeyboardEvent('keyup',{code})),key);
      assert.equal(await asks(),false,where+': no prompt after release');
    }
    for(const code of ['KeyW','KeyA','KeyS','KeyD'])for(const repeat of [false,true])
      assert.equal(await prevented(code,{ctrlKey:true,repeat}),true,where+': Ctrl+'+code+' kept from the browser');
    assert.equal(await prevented('KeyS'),false,where+': plain S untouched');
  };

  await page.evaluate(()=>dispatchEvent(new KeyboardEvent('keydown',{code:'ControlLeft',ctrlKey:true})));
  assert.equal(await asks(),false,'title: no prompt');
  assert.equal(await prevented('KeyS',{ctrlKey:true}),false,'title: browser shortcuts untouched');
  await page.evaluate(()=>dispatchEvent(new KeyboardEvent('keyup',{code:'ControlLeft'})));

  await page.evaluate(()=>window.__game.startRun('PONDS',1,true));
  await checkCtrl('play');

  const sd=await page.evaluate(()=>{
    const G=window.__game;
    if(!G.previewRoom('stillwood',7))throw new Error('no room');
    return G.ROOMS.state().snap().sd;
  });
  await checkCtrl('room');
  const site=stillwoodSites(sd,0,0,150).filter(s=>s.kind==='hollow')
    .sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0];
  assert(site,'no hollow tree near the start');

  const result=await page.evaluate(site=>{
    const R=window.__game.ROOMS,S=R.state(),b=S.WK.b,t=site.turn;
    const tick=(n,input={})=>{for(let i=0;i<n&&R.active;i++)R.update(1/60,{mx:0,my:0,lx:0,ly:0,...input})};
    const hud=()=>document.querySelector('.honey-room-hint')?.textContent||'';
    const d=()=>Math.hypot(b.x-site.x,b.z-site.z);
    tick(400);
    const place=r=>{
      const x=site.x+Math.sin(t)*r,z=site.z+Math.cos(t)*r;
      Object.assign(b,{x,z,y:S.G(x,z),vx:0,vy:0,vz:0});S.yaw=-t;S.pitch=0;tick(3);
    };
    place(4);
    const out={away:hud()};
    tick(150,{my:-1});out.mouth=hud();out.upright=S.inHollow();
    tick(20,{crouch:true,my:-1});out.crouched=hud();
    tick(200,{crouch:true,my:-1});out.inside=S.inHollow();
    tick(240,{crouch:true,my:1});out.backedOut=!S.inHollow()&&d()>1.9;
    out.distance=d();
    return out;
  },site);
  assert.equal(result.away,'','no label away from the tree');
  assert.equal(result.mouth,'Hold X to crouch','label at the mouth');
  assert.equal(result.upright,false,'an upright body cannot get in');
  assert.equal(result.crouched,'','label goes once crouched');
  assert.equal(result.inside,true,'crouch and forward gets inside');
  assert.equal(result.backedOut,true,'backing out crouched works: '+result.distance);
  assert.deepEqual(errors,[]);
  console.log('crouch_close_test: OK');
}finally{
  await browser.close();
}
