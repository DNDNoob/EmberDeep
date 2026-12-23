// node tools/pixel_world_mp_test.mjs   (SHOTS=<dir> also saves screenshots)
// The voxel valley in a shared game (two real pages over the local BroadcastChannel transport, ?net=local): both walk in through the same strange
// door, B sees the hole A dug and the mud A made, A sees what B digs, each sees the other and what they hold, B leaves and comes back, and when the
// one running the world leaves, the other carries on with it. The protocol itself is tested headless in tools/voxel_share_test.mjs.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdirSync} from 'node:fs';
import {serve} from './serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const shots=process.env.SHOTS;if(shots)mkdirSync(shots,{recursive:true});
let fails=0;
const check=(ok,what)=>{console.log((ok?'ok   ':'FAIL ')+what);if(!ok)fails++};
try{
  const context=await browser.newContext({viewport:shots?{width:1000,height:620}:{width:420,height:280},deviceScaleFactor:shots?2:1});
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
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  // step every page until the condition holds on each of `which`
  async function until(label,condition,which=pages,n=300){
    for(let i=0;i<n;i++){
      const ready=await Promise.all(pages.map(page=>page.evaluate(({source,ask})=>{tick(3);return!ask||!!Function(`return (${source})`)()(__game)},{source:condition.toString(),ask:which.includes(page)})));
      if(ready.every(Boolean))return true;
      await sleep(20);
    }
    console.log('timed out: '+label);return false;
  }
  const run=async(n=30)=>{for(let i=0;i<n;i+=3){await Promise.all(pages.map(p=>p.evaluate(()=>tick(3))));await sleep(15)}};
  const A=await open();
  await until('A lobby',g=>g.hub.lobbyReady,[A]);
  // a room built ahead while playing alone, at this player's own voxel size
  const early=await A.evaluate(async()=>{const st=__game.ROOMS.preload('pixelWorld',123);await st?.ready;return st?.cur.vs});
  const code=await A.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code});
  const B=await open('&room='+code);
  await until('connection',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId));
  check(early===0.25&&await A.evaluate(()=>__game.ROOMS.preloadState('pixelWorld',123)==='')&&
    await A.evaluate(async()=>{const st=__game.ROOMS.preload('pixelWorld',123);await st?.ready;return st?.cur.vs})===0.125,'a room built ahead before the game was shared is built again on the shared grid');
  await A.evaluate(()=>__game.ROOMS.dropPreloads());
  await Promise.all(pages.map(p=>p.evaluate(()=>{__game.hub.place(0,-8.6,0,0);tick()})));
  await A.evaluate(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',bubbles:true}));
    document.getElementById('seedIn').value='PIXELS';document.getElementById('liftDestination').requestSubmit()});
  check(await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both ride down to floor 1');
  // make the floor's first strange door the valley's, on both machines
  for(const p of pages)await p.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}g.F.sdoors[0].kind='pixelWorld'});
  const walkIn=async p=>{
    await p.evaluate(()=>{const g=__game,door=g.F.sdoors[0];Object.assign(g.P,{x:door.tx+.5,z:door.ty+.5,yaw:Math.atan2(door.dz,door.dx)});g.onTileChange();tick(6)});
    await run(12);
    await p.evaluate(()=>__game.sdoorOpen(__game.F.sdoors[0]));
    return until('walking in',g=>g.state==='room'&&g.ROOMS.kind==='pixelWorld'&&!g.loading,[p]);
  };
  check(await walkIn(A),'A walks into the valley');
  check(await walkIn(B),'B walks in after');
  check(await until('B synced',g=>g.ROOMS.state().share.mode==='follow'&&g.ROOMS.state().share.synced,[B]),'B follows A\'s world');
  const info=p=>p.evaluate(()=>{const S=__game.ROOMS.state();return{vs:S.vs,mode:S.share.mode,listeners:S.share.listeners.size}});
  const [ia,ib]=[await info(A),await info(B)];
  check(ia.mode==='lead'&&ia.listeners===1&&ia.vs===0.125&&ib.vs===0.125,'A runs it, with B listening, both at 0.125 m though set to Low ('+JSON.stringify(ia)+')');

  const hash=p=>p.evaluate(()=>{const G=__game.ROOMS.state().G;let h=2166136261;for(let i=0;i<G.n;i++)h=Math.imul(h^G.ids[i],16777619);return h>>>0});
  const count=(p,names)=>p.evaluate(names=>{const G=__game.ROOMS.state().G,sim={water:7,mud:8};let n=0;for(let i=0;i<G.n;i++)if(G.ids[i]===sim[names])n++;return n},names);
  const solid=p=>p.evaluate(()=>{const G=__game.ROOMS.state().G;let n=0;for(let i=0;i<G.n;i++)if(G.ids[i])n++;return n});
  const stand=(p,x,z,yaw,pitch)=>p.evaluate(([x,z,yaw,pitch])=>{const S=__game.ROOMS.state(),b=S.walker.b;b.x=x;b.z=z;b.y=S.G.heightAt(x,z)+0.05;S.yaw=yaw;S.pitch=pitch;tick(2)},[x,z,yaw,pitch]);
  const agree=async label=>{
    let a,b;
    for(let i=0;i<60;i++){await run(12);[a,b]=[await hash(A),await hash(B)];if(a===b)return true}
    console.log(label+': grids differ',a,b,await solid(A),await solid(B));return false;
  };
  const hold=async(p,code,n=24)=>{await p.evaluate(c=>{__game.keys[c]=true},code);await run(n);await p.evaluate(c=>{__game.keys[c]=false},code);await run(6)};

  // A digs in the patch of bare earth
  await stand(A,0.9,-1.5,0,-0.85);await stand(B,2.3,-1.2,-0.62,-0.62);await run(20);
  const whole=await solid(B);
  await hold(A,'KeyE',90);
  check(await agree('dig'),'B sees the same world after A digs');
  const dug=whole-await solid(B);
  check(dug>15,'B sees the hole A dug ('+dug+' voxels gone)');
  // ...and throws water on it
  await stand(A,0.9,-1.0,0,-0.75);
  await A.evaluate(()=>{const S=__game.ROOMS.state();S.pack.add('water',3);S.pack.choose('m:water')});
  const mud0=await count(B,'mud');
  for(let k=0;k<3;k++){await A.evaluate(()=>{__game.ROOMS.state().choose(0)});await run(24)}
  check(await agree('mud'),'the same world after the water');
  const mud=await count(B,'mud')-mud0;
  check(mud>8,'B sees the mud A made ('+mud+' voxels)');

  // B digs for themselves
  await stand(B,0.2,-1.6,0.1,-0.85);
  const before=await solid(A),had=await B.evaluate(()=>__game.ROOMS.state().pack.have('dirt'));
  await hold(B,'KeyE',60);
  check(await agree('B digs'),'the same world after B digs');
  const got=await B.evaluate(()=>__game.ROOMS.state().pack.have('dirt'))-had;
  check(got>0.3&&before>await solid(A),'A sees B\'s digging and B gets the dirt ('+got.toFixed(1)+' handfuls)');

  // they see each other, and what the other holds
  await stand(A,0.2,-1.3,0.35,-0.55);await stand(B,2.2,-1.9,-1.25,-0.45);
  await A.evaluate(()=>{const S=__game.ROOMS.state();S.pack.add('sand',6);S.pack.choose('m:sand')});
  await run(30);
  const sees=p=>p.evaluate(()=>{__game.ROOMS.render();const S=__game.ROOMS.state();return{avatars:__game.ROOMS.peerAvatars().filter(a=>a.visible).length,holds:[...S.share.holds.values()].map(h=>h.name||'object')}});
  const [sa,sb]=[await sees(A),await sees(B)];
  check(sa.avatars===1&&sb.avatars===1&&sb.holds[0]==='sand','each sees the other, and B sees the sand in A\'s hand ('+JSON.stringify([sa,sb])+')');
  const shot=async(p,name)=>{
    if(!shots)return;
    await p.bringToFront();
    await p.evaluate(()=>{window.__norender=false;tick(4);__game.ROOMS.render()});await sleep(500);
    await p.screenshot({path:`${shots}/${name}.png`});
    await p.evaluate(()=>{window.__norender=true});
  };
  await stand(A,-0.5,-1.1,0.55,-0.6);await stand(B,2.4,-1.4,-0.82,-0.55);await run(30);
  await shot(A,'01-player-a');await shot(B,'02-player-b');

  // B walks out by the door and comes back
  const walkOut=async p=>{
    await p.evaluate(()=>{const S=__game.ROOMS.state(),b=S.walker.b;b.x=0;b.z=-9.2;b.y=3.05;S.yaw=0;S.pitch=0;tick(3)});
    await hold(p,'KeyE',9);
    return until('walking out',g=>g.state==='play'&&!g.ROOMS.active,[p]);
  };
  check(await walkOut(B),'B walks out');
  await stand(A,0.9,-1.4,0,-0.85);await run(12);
  await hold(A,'KeyE',45);
  check(await walkIn(B),'B walks back in');
  check(await until('synced again',g=>g.ROOMS.state().share.synced,[B])&&await agree('rejoin'),'B has the world as it is now');

  // the one running it leaves
  const kept=await hash(B),solidBefore=await solid(B);
  check(await walkOut(A),'A (who was running it) walks out');
  check(await until('B leads',g=>g.ROOMS.state().share.mode==='lead',[B]),'B takes over');
  await run(60);
  check(await solid(B)===solidBefore,'nothing lost or made in the change'+(await hash(B)===kept?'':' (loose things moved)'));
  await stand(B,1.3,-1.5,0,-0.85);await B.evaluate(()=>__game.ROOMS.state().pack.choose(''));
  await hold(B,'KeyE',60);
  check(await solid(B)<solidBefore,'B goes on digging');
  check(await walkIn(A),'A comes back');
  check(await until('A synced',g=>g.ROOMS.state().share.mode==='follow'&&g.ROOMS.state().share.synced,[A])&&await agree('A rejoins'),'and finds it as B left it');
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
