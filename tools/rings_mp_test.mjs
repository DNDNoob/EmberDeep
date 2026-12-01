// node tools/rings_mp_test.mjs
// The Turning Rings in a shared game: the host's turns reach the guest, and both end up with the same maze.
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
    localStorage.setItem('emberdeep.quality','"low"');localStorage.setItem('emberdeep.deepest','60');window.__norender=true;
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
  async function until(label,condition,n=300){
    for(let i=0;i<n;i++){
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
  await host.evaluate(()=>{const g=__game;g.openStation('lift');const dd=document.getElementById('liftDepth');dd.max=99;dd.value=6;dd.dispatchEvent(new Event('input'));
    document.getElementById('liftDestination').requestSubmit()});
  check(await until('Both on floor 6',g=>g.state==='play'&&g.R.depth===6&&g.F.rings&&[...g.MP.peers.values()].every(p=>p.run&&p.d===6),3000),'both players ride down to the Turning Rings together');
  // the host's clock comes round: a turn
  await host.evaluate(()=>{__game.F.rings.t=29.5});
  check(await until('Turning',g=>g.P.hp=99&&!!g.F.rings.anim),'the turn starts for the guest too');
  const pair=await Promise.all(pages.map(p=>p.evaluate(()=>{const A=__game.F.rings.anim;return A?[A.a,A.b,A.da]:null})));
  check(JSON.stringify(pair[0])===JSON.stringify(pair[1]),'the same two rings, the same ways ('+JSON.stringify(pair)+')');
  check(await until('Turned',g=>{g.P.hp=99;return !g.F.rings.anim}),'and it finishes');
  const st=await Promise.all(pages.map(p=>p.evaluate(()=>{const g=__game;let h=0;for(let i=0;i<g.F.g.length;i++)h=(h*31+g.F.g[i])|0;return {q:g.F.rings.q.join(''),h}})));
  check(st[0].q===st[1].q&&st[0].h===st[1].h,'host and guest have the same maze afterwards ('+st.map(s=>s.q).join(' / ')+')');
  // a guest that has fallen behind catches up from the host's regular word on the rings
  const hq=await host.evaluate(()=>__game.F.rings.q.join(''));
  await guest.evaluate(()=>{const g=__game;g.F.rings.q[3]=(g.F.rings.q[3]+2)%4;g.ringsRaster(g.F.rings,g.F.g,3,g.F.rings.q[3])});
  await host.evaluate(()=>{__game.F.rings.sy=0});
  for(let i=0;i<6;i++)await until('tick',g=>true);
  const gq=await guest.evaluate(()=>__game.F.rings.q.join(''));
  check(gq===hq,'a guest that has fallen behind catches up ('+gq+' / '+hq+')');
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
