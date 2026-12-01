// node tools/host_rejoin_test.mjs
// A host who reloads the page in the middle of a run: the run must carry on (the guest takes over as host), and the old host's page,
// which keeps the room in its address, must reconnect and be able to join the same run again.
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
    document.getElementById('liftDestination').requestSubmit()});
  check(await until('Both on floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both players ride down to floor 1 together');
  const before=await guest.evaluate(()=>({seed:__game.R.seed,d:__game.R.depth}));
  check((await host.evaluate(()=>location.search)).includes('room='),'the host\'s address keeps the room code, so a reload comes back to it');
  await host.reload();
  await host.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
  check(await until('The guest takes over',g=>g.hub.lobbyReady||g.MP.host),'the guest carries on and takes over as host');
  const g2=await guest.evaluate(()=>({host:__game.MP.host,state:__game.state,d:__game.R.depth}));
  check(g2.host&&g2.state==='play'&&g2.d===before.d,'the run is still going on the same floor ('+JSON.stringify(g2)+')');
  check(await until('The old host reconnects',g=>g.MP.host||(g.MP.guest&&!!g.MP.hostId&&!!g.MP.run)),'the reloaded page reconnects to the game');
  await host.evaluate(()=>__game.mpJoinClick());
  const back=await until('The old host is back in the run',g=>g.MP.host||(g.state==='play'&&g.R.depth>=1));
  const h2=await host.evaluate(()=>({state:__game.state,seed:__game.R.seed,d:__game.R.depth,guest:__game.MP.guest}));
  check(back&&h2.state==='play'&&h2.seed===before.seed&&h2.d===before.d&&h2.guest,'and joins the same run again ('+JSON.stringify(h2)+')');
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
