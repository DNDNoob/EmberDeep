// node tools/door_party_keys_test.mjs
// Door-party keys: N invites a friend into the open door, N joins the invite, and J still toggles the camera view.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let fails=0;
const check=(ok,what)=>{console.log((ok?'ok   ':'FAIL ')+what);if(!ok)fails++};
try{
  const context=await browser.newContext({viewport:{width:420,height:280}});
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');window.__norender=true;
    window.requestAnimationFrame=fn=>{window.nextFrame=fn};
    window.tick=(n=12)=>{for(let i=0;i<n;i++)nextFrame(window.testClock=(window.testClock??performance.now())+32)};
  });
  const pages=[],errors=[];
  async function open(query=''){
    const page=await context.newPage();pages.push(page);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(server.url+'index.html?intro=0&net=local'+query);
    await page.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
    return page;
  }
  async function until(label,condition){
    for(let i=0;i<240;i++){
      const ready=await Promise.all(pages.map(page=>page.evaluate(source=>{tick();return Function(`return (${source})`)()(__game)},condition.toString())));
      if(ready.every(Boolean))return true;
      await new Promise(resolve=>setTimeout(resolve,65));
    }
    console.log('timed out: '+label);return false;
  }
  const host=await open();
  await until('Host lobby',g=>g.hub.lobbyReady);
  const code=await host.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code});
  const guest=await open('&room='+code);
  await until('Connection',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId));
  await Promise.all(pages.map(page=>page.evaluate(()=>{__game.hub.place(0,-8.6,0,0);tick()})));
  await host.evaluate(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',bubbles:true}));
    const seed=document.getElementById('seedIn');
    for(let i=0;i<100;i++){
      const candidate='NEON'+i;
      if(__game.genFloor(candidate,1).sdoors.some(d=>d.kind==='neonride')){seed.value=candidate;break}
    }
    document.getElementById('liftDestination').requestSubmit()});
  check(await until('Both on floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both players ride down to floor 1 together');
  const key=(page,code)=>page.evaluate(c=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:c,key:c.slice(-1).toLowerCase(),bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:c,bubbles:true}))},code);
  await host.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}
    const door=g.F.sdoors.find(d=>d.kind==='neonride');
    Object.assign(g.P,{x:door.tx+.5,z:door.ty+.5,yaw:Math.atan2(door.dz,door.dx)});
    g.onTileChange();tick(1);g.sdoorOpen(door);
  });
  for(let i=0;i<60&&await host.evaluate(()=>{tick();return __game.state!=='room'});i++)await new Promise(r=>setTimeout(r,50));
  await key(host,'KeyJ');
  check(await host.evaluate(()=>document.getElementById('toast').textContent)==='Third person','J still toggles the camera view');
  await key(host,'KeyJ');await key(host,'KeyJ');
  await key(host,'KeyN');
  for(let i=0;i<60&&await guest.evaluate(()=>{tick();return document.getElementById('doorPartyJoin').hidden});i++)await new Promise(r=>setTimeout(r,50));
  check(await guest.evaluate(()=>!document.getElementById('doorPartyJoin').hidden),'N from the host sends an invite to the guest');
  await key(guest,'KeyN');
  check(await until('Guest joins',g=>g.state==='room'&&g.ROOMS.kind==='neonride'),'N joins the invite');
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
