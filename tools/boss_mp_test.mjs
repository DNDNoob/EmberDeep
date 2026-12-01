// node tools/boss_mp_test.mjs
// A boss fight in a shared game: two players ride the lift down to the Grand Mimic's floor together. The host runs the fight; the guest
// must see the same shell game (the chests in the same places as they shuffle, worked out from the shared schedule), and a blow the
// guest lands on the right chest must count with the host. Also checks the props reach the guest (the spotlight-free extras, BP.x).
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
  await host.evaluate(()=>{const g=__game;g.openStation('lift');const dd=document.getElementById('liftDepth');dd.max=99;dd.value=30;dd.dispatchEvent(new Event('input'));
    document.getElementById('liftDestination').requestSubmit()});
  check(await until('Both on floor 30',g=>g.state==='play'&&g.R.depth===30&&g.F.boss&&[...g.MP.peers.values()].every(p=>p.run&&p.d===30),3000),'both players ride down to the Grand Mimic together');
  // everyone near the middle; the host starts a shell game
  await Promise.all(pages.map(p=>p.evaluate(()=>{const g=__game;g.P.x=8.5;g.P.z=13;g.onTileChange();g.P.hp=99})));
  await host.evaluate(()=>{const g=__game;g.bossStart();const m=g.bMain();m.state=1;m.c3=0});
  check(await until('The shell game',g=>{g.P.hp=99;return !!g.BP.x.sh}),'the guest gets the shell game\'s schedule');
  await until('Shuffling',g=>{g.P.hp=99;return !g.BP.x.sh||g.R.time>g.BP.x.sh.t0+g.BP.x.sh.d*1.5});
  const pos=await Promise.all(pages.map(p=>p.evaluate(()=>{const g=__game,m=g.bMain(),S=g.BP.x.sh,i=g.F.shades.indexOf(m);
    // the final slot, and where the real one is right now on this side
    const fin=(()=>{let sl=S.c.find(c=>c[0]===i)[1];for(const [a,b] of S.sw){if(sl===a)sl=b;else if(sl===b)sl=a}return S.slots[sl]})();
    return {fin,t:g.R.time,now:g.mimicPos(i)}})));
  check(JSON.stringify(pos[0].fin)===JSON.stringify(pos[1].fin),'host and guest agree where the real chest ends up ('+JSON.stringify(pos.map(p=>p.fin))+')');
  check(Math.abs(pos[0].t-pos[1].t)<0.5,'their clocks agree, so the swaps line up ('+(pos[0].t-pos[1].t).toFixed(2)+' s apart)');
  check(await until('Pick',g=>{g.P.hp=99;return g.bMain().state===7},400),'the chests stop for the pick, on both sides');
  // the guest strikes the real one
  const h0=await host.evaluate(()=>__game.bMain().hp);
  await guest.evaluate(()=>{const g=__game,m=g.bMain(),S=g.BP.x.sh,i=g.F.shades.indexOf(m);g.wSend([g.wHit({dmg:2,stun:0.1,kb:0},m)])});
  check(await until('Found',g=>g.bMain().state===1),'the guest\'s blow on the right chest counts: it is found');
  const h1=await host.evaluate(()=>({hp:__game.bMain().hp,open:__game.bossArmor(__game.bMain())}));
  check(h1.hp<h0&&h1.open>1,'and it is hurt and open ('+h0+' -> '+h1.hp.toFixed(1)+')');
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
