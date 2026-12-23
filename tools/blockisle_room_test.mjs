// node tools/blockisle_room_test.mjs  -- the blocky island: round rules, a solo hunt, movement on blocks, and a two-player round over
// the local transport (needs a built index.html).
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {serve} from './serve.mjs';
import {ruleEvent,COUNT,HUNT} from '../src/block-isle-rules.js';
import {islandWorld} from '../src/block-isle-world.js';
const {chromium}=createRequire(import.meta.url)('playwright');
let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};

// ---- the rules the host runs
{
  const members=new Map([['a',1],['b',1],['c',1]]),poses={a:[0,1,5,0,0,1.6],b:[0,1,3.2,0,0,1.6],c:[9,1,9,0,0,1.6]},pose=id=>poses[id],t0=1000;
  const real=Date.now;let now=t0;Date.now=()=>now;
  let {q,changed}=ruleEvent(null,members,'a','pull',undefined,pose,now);
  ok(changed&&q.law==='a'&&!q.npc&&q.r===1,'the first pull takes the sword');
  ok(!ruleEvent(q,members,'b','pull',undefined,pose,now).changed&&q.law==='a','a second pull is ignored');
  ruleEvent(q,members,'a','strike','b',pose,now);ok(!q.tagged.length,'no strikes during the count');
  now=t0+(COUNT+1)*1000;
  ruleEvent(q,members,'b','strike','c',pose,now);ok(!q.tagged.length,'only the Law can strike');
  ruleEvent(q,members,'a','strike','c',pose,now);ok(!q.tagged.length,'out of reach misses');
  ruleEvent(q,members,'a','strike','b',pose,now);ok(q.tagged.join()==='b'&&!q.over,'a strike in reach tags');
  ok(JSON.parse(JSON.stringify(q)).age>=COUNT,'the age travels with the state');
  ruleEvent(q,members,'a','time',undefined,pose,now);ok(!q.over,'time cannot be called early');
  poses.c=[0,1,3.5,0,0,1.6];ruleEvent(q,members,'a','strike','c',pose,now);ok(q.over==='law','everyone tagged: the Law wins');
  ({q}=ruleEvent(q,members,'b','pull',undefined,pose,now));ok(q.r===2&&q.law==='b'&&!q.tagged.length,'and the sword can be pulled again');
  now+=(COUNT+HUNT)*1000;ruleEvent(q,members,'c','time',undefined,pose,now);ok(q.over==='hiders','time runs out: the hiders win');
  ({q}=ruleEvent(q,members,'a','pull',undefined,pose,now));members.delete('a');ruleEvent(q,members,'b','check',undefined,pose,now);ok(q.over==='gone','the Law leaving ends the round');
  const one=new Map([['a',1]]);({q}=ruleEvent(null,one,'a','pull',undefined,pose,now));ok(q.npc,'alone, the hiders are islanders');
  one.set('b',1);ruleEvent(q,one,'a','check',undefined,pose,now);ok(q.over==='gone','a friend arriving restarts a solo round');
  Date.now=real;
}
// ---- every seed gives a usable island
{
  let bad=[];
  for(let seed=1;seed<=60;seed++){
    const w=islandWorld(seed),from=w.nearestNode(0,6);
    if(w.hides.length<6||w.tunnel.length<6||w.trees.length<5||w.hides.some(h=>!w.path(from,h).length&&h!==from))bad.push(seed+':'+[w.hides.length,w.tunnel.length,w.trees.length]);
    if(w.blocked(0,19,1)||w.blocked(0,12,1)||!w.blocked(10,20,1))bad.push(seed+':dock');
  }
  ok(!bad.length,'60 seeds have a tunnel, trees and reachable hiding spots '+bad.join(' '));
}

const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
const init=()=>{
  localStorage.setItem('emberdeep.quality','"low"');window.__norender=true;
  window.requestAnimationFrame=fn=>{window.nextFrame=fn};
  window.tick=(n=12)=>{for(let i=0;i<n;i++)nextFrame(window.testClock=(window.testClock??performance.now())+32)};
};
try{
  // ---- solo
  const solo=await browser.newPage({viewport:{width:640,height:360}});
  solo.on('pageerror',e=>errors.push(e.message));
  await solo.addInitScript(init);
  await solo.goto(server.url+'index.html?intro=0');await solo.waitForFunction(()=>window.__game&&window.__game.genFloor,null,{timeout:90000});
  await solo.evaluate(()=>{
    const G=window.__game,R=G.ROOMS,Z={mx:0,my:0,press:0,lx:0,ly:0};
    const T=window.T={G,R,Z,S:()=>R.state()};
    T.run=(n,inp)=>{for(let i=0;i<n&&G.state==='room';i++)R.update(1/60,{...Z,...inp})};
    T.press=()=>{T.run(2,{});T.run(1,{press:1});T.run(2,{})};
    T.tp=(x,z,y,face)=>{const S=T.S(),b=S.walker.b;Object.assign(b,{x,z,y:y??S.world.groundAt(x,z,12),vx:0,vz:0,vy:0});if(face)S.yaw=Math.atan2(face[0]-x,-(face[1]-z));T.run(1,{})};
    for(const k of ['blockIsle','blockIsleHide'])delete G.ACH[k];
    G.startRun('bi1',1,true);
  });
  const ev=(f,a)=>solo.evaluate(f,a);
  let r=await ev(()=>{const G=T.G;G.previewRoom('blockIsle',7);const S=T.S();return {state:G.state,kind:T.R.kind,x:S.walker.b.x,z:S.walker.b.z,folks:S.folks.filter(f=>f.model.visible).length}});
  ok(r.state==='room'&&r.kind==='blockIsle'&&r.z===19&&r.folks===5,'arrive on the dock with five islanders '+JSON.stringify(r));
  r=await ev(()=>{T.run(60*8,{my:-1});const b=T.S().walker.b;return {x:b.x,y:b.y,z:b.z}});
  ok(r.z<11,'walking straight ahead from the door reaches the island '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S(),f=S.folks[0],x=f.x,z=f.z+2;T.tp(x,z,f.y,[f.x,f.z]);f.wait=9;f.path=[];T.run(2,{});const seen=S.noted;S.apply(S.snap());return seen});
  ok(r,'looking at an islander records them, and a watcher snapshot applies');
  r=await ev(()=>{T.tp(0,19);T.run(60*4,{mx:-1});const b=T.S().walker.b;return b.x});
  ok(r>-2.01,'the sea is a wall (x '+r.toFixed(2)+')');
  // jumping: one block up, not two
  r=await ev(()=>{
    const S=T.S(),w=S.world;
    for(let z=-20;z<10;z++)for(let x=-22;x<22;x++){
      const g=(px,pz)=>w.groundAt(px+0.5,pz+0.5,20);
      if(g(x,z)===1&&g(x,z+1)===1&&g(x,z-1)===2&&g(x,z-2)===2&&!w.blocked(x+0.5,z+0.5,1)){
        T.tp(x+0.5,z+1.2,1);S.yaw=0;T.run(40,{my:-1});const walked=S.walker.b.y;
        T.run(1,{my:-1,jump:1});T.run(20,{my:-1,jump:1});T.run(30,{});return {walked,y:S.walker.b.y};
      }
    }
    return null});
  ok(r&&r.walked===1&&r.y===2,'a jump climbs one block, walking does not '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.tp(7,-5.4,1,[7,0]);for(let i=0;i<4;i++){T.run(1,{my:-1,jump:1});T.run(50,{my:-1})}return S.walker.b.z});
  ok(r<-4,'a wall three blocks high stays a wall (z '+r.toFixed(2)+')');
  // the sword
  r=await ev(()=>{const S=T.S();T.tp(-1.1,16.6,1,[-1.1,15.2]);T.press();return {phase:!!S.round,law:S.round?.law,veil:S.veil.visible,hand:S.hand.visible}});
  ok(r.phase&&r.law==='me'&&r.veil&&!r.hand,'Interact at the stump takes the sword and blindfolds you '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S(),b=S.walker.b,z=b.z;T.run(60*3,{my:-1});return {moved:Math.abs(b.z-z)}});
  ok(r.moved<0.01,'you cannot walk while counting');
  r=await ev(()=>{const S=T.S();T.run(60*18,{});return {t:S.round.t,veil:S.veil.visible,hand:S.hand.visible,modes:S.folks.map(f=>f.mode),spots:new Set(S.folks.map(f=>Math.round(f.x)+','+Math.round(f.z))).size}});
  ok(!r.veil&&r.hand&&r.modes.every(m=>m==='hide')&&r.spots===5,'after the count you hold the sword and all five are hidden '+JSON.stringify(r));
  r=await ev(()=>{
    const S=T.S(),out=[];
    for(const f of S.folks){
      let done=false;
      for(let a=0;a<16&&!done;a++){
        const x=f.x+Math.sin(a/16*6.283)*1.4,z=f.z+Math.cos(a/16*6.283)*1.4,y=f.y;
        if(S.world.blocked(x,z,y))continue;
        T.run(31,{});T.tp(x,z,y,[f.x,f.z]);if(f.mode==='jail'){done=true;break}T.press();done=f.mode==='jail'||!S.round;
      }
      out.push(done);
    }
    return {out,round:!!S.round,ach:!!T.G.ACH.blockIsle,hand:S.hand.visible}});
  ok(r.out.every(Boolean)&&!r.round&&r.ach&&!r.hand,'every islander can be tagged; the round ends and the achievement is awarded '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.tp(-1.1,16.6,1,[-1.1,15.2]);T.press();T.run(60*(20+181),{});return {round:!!S.round,hide:!!T.G.ACH.blockIsleHide}});
  ok(!r.round&&!r.hide,'a second round times out, with no hiding award for the Law');
  r=await ev(()=>{const G=T.G;T.tp(0,19.9,1,[0,21.3]);T.press();return {state:G.state,dead:!document.getElementById('dead')?.classList.contains('hidden'),hud:document.getElementById('roomHud').textContent}});
  ok(r.state==='play'&&!r.hud,'the door leads back out, leaving nothing behind '+JSON.stringify(r));
  await solo.close();

  // ---- two players
  const context=await browser.newContext({viewport:{width:640,height:360}});
  await context.addInitScript(init);
  const pages=[];
  async function open(query=''){
    const page=await context.newPage();pages.push(page);page.on('pageerror',e=>errors.push(e.message));
    await page.goto(server.url+'index.html?intro=0&net=local'+query);
    await page.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
    return page;
  }
  async function until(label,condition){
    for(let i=0;i<200;i++){
      const ready=await Promise.all(pages.map(page=>page.evaluate(source=>{tick(4);return Function(`return (${source})`)()(__game)},condition.toString())));
      if(ready.every(Boolean))return true;
      await new Promise(resolve=>setTimeout(resolve,60));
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
    for(let i=0;i<400;i++)if(__game.genFloor('ISLE'+i,1).sdoors.some(d=>d.kind==='blockIsle')){seed.value='ISLE'+i;break}
    document.getElementById('liftDestination').requestSubmit()});
  ok(await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both players reach floor 1');
  await host.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}
    const door=g.F.sdoors.find(d=>d.kind==='blockIsle');
    Object.assign(g.P,{x:door.tx+.5,z:door.ty+.5,yaw:Math.atan2(door.dz,door.dx)});
    g.onTileChange();tick(1);g.sdoorOpen(door);
  });
  await host.evaluate(()=>document.getElementById('doorPartyInvite').click());
  await guest.locator('#doorPartyJoin').click();
  ok(await until('both inside',g=>g.state==='room'&&g.ROOMS.kind==='blockIsle'),'both are on the island');
  await Promise.all(pages.map(p=>p.evaluate(()=>{
    window.walk=(x,z,fx,fz)=>{const S=__game.ROOMS.state();Object.assign(S.walker.b,{x,z,y:1,vx:0,vz:0,vy:0});S.yaw=Math.atan2(fx-x,-(fz-z));tick(2)};
    window.press=()=>{const G=__game;tick(1);G.keys.KeyE=true;tick(2);G.keys.KeyE=false;tick(2)};
    delete __game.ACH.blockIsle;delete __game.ACH.blockIsleHide;
  })));
  ok(await until('islanders away',g=>g.ROOMS.state().folks.every(f=>!f.model.visible)),'no islanders when friends are here');
  await guest.evaluate(()=>{walk(-1.1,16.6,-1.1,15.2);press()});
  ok(await until('the Law',g=>!!g.ROOMS.state().round),'both hear who pulled the sword');
  const law=await Promise.all(pages.map(p=>p.evaluate(()=>{const g=__game,S=g.ROOMS.state();return {mine:S.round.law===g.MP.id,npc:S.round.npc,veil:S.veil.visible}})));
  ok(!law[0].mine&&law[1].mine&&!law[0].npc&&!law[0].veil&&law[1].veil,'the guest is the Law and blindfolded; the host is not '+JSON.stringify(law));
  await host.evaluate(()=>walk(0.8,13,0.8,19));
  for(const p of pages)await p.evaluate(()=>{window.skew=21000;const real=Date.now.bind(Date);Date.now=()=>real()+window.skew;__game.ROOMS.state().round.t=21});
  await guest.evaluate(()=>walk(0.8,14.6,0.8,13));
  for(let i=0;i<8;i++){await Promise.all(pages.map(p=>p.evaluate(()=>tick(8))));await new Promise(s=>setTimeout(s,80))}
  await guest.evaluate(()=>press());
  ok(await until('tag',g=>!g.ROOMS.state().round&&g.ROOMS.state().seen===1),'the only hider is tagged and the round ends for both');
  const after=await Promise.all(pages.map(p=>p.evaluate(()=>{const g=__game,b=g.ROOMS.state().walker.b;return {x:b.x,z:b.z,law:!!g.ACH.blockIsle,hide:!!g.ACH.blockIsleHide}})));
  ok(after[0].x>2&&after[0].z>14&&after[0].z<19,'the tagged player is in the pen '+JSON.stringify(after[0]));
  ok(after[1].law&&!after[0].law,'the Law gets the achievement, the tagged player does not');
  // a second round: the host is the Law and time runs out
  await host.evaluate(()=>{walk(-1.1,16.6,-1.1,15.2);press()});
  ok(await until('round two',g=>g.ROOMS.state().round?.r===2),'the sword can be pulled again');
  for(const p of pages)await p.evaluate(()=>{window.skew+=(20+181)*1000;__game.ROOMS.state().round.t=201});
  ok(await until('time',g=>!g.ROOMS.state().round),'time runs out for both');
  const end=await Promise.all(pages.map(p=>p.evaluate(()=>!!__game.ACH.blockIsleHide)));
  ok(!end[0]&&end[1],'the hider who was never found gets the achievement '+JSON.stringify(end));
  // the Law walks out mid round
  await guest.evaluate(()=>{walk(-1.1,16.6,-1.1,15.2);press()});
  await until('round three',g=>g.ROOMS.state().round?.r===3);
  await guest.evaluate(()=>{walk(0,19.9,0,21.3);press()});
  pages.splice(1,1);
  ok(await until('void',g=>!g.ROOMS.state().round),'the sword returns when the Law leaves');
  ok(await guest.evaluate(()=>__game.state==='play'),'the Law left through the door');
  ok(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close?.()}
if(fails){console.log(fails+' failed');process.exit(1)}
console.log('blocky island ok');process.exit(0);
