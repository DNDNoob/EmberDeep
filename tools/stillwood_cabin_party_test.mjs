// Run after npm run build. The still wood's log cabin with two players (two real pages over the local BroadcastChannel transport, ?net=local):
// the host A and the guest B go through the same door; passages, the monster, the front door, who sees whom, the way out and coming back.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {harness} from './stillwood_cabin_bot.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let fails=0;
const check=(ok,what,extra)=>{console.log((ok?'ok   ':'FAIL ')+what+(ok||extra===undefined?'':' '+JSON.stringify(extra)));if(!ok)fails++};
try{
  const context=await browser.newContext({viewport:{width:420,height:280}});
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');window.__norender=true;
    // frames are stepped by hand. Every waiting callback is kept: with a single slot, any other caller would drop the game's loop
    const waiting=[];
    window.requestAnimationFrame=fn=>waiting.push(fn);
    window.tick=(n=4)=>{for(let i=0;i<n;i++){const now=window.testClock=(window.testClock??performance.now())+32;for(const fn of waiting.splice(0))fn(now)}};
  });
  const pages=[],errors=[];
  async function open(query=''){
    const page=await context.newPage();pages.push(page);
    page.on('pageerror',e=>errors.push(e.message+'\n'+e.stack));
    page.on('console',m=>{if(m.type()==='error'&&!/fabrication\/status|Failed to load resource/.test(m.text()))errors.push(m.text())});
    await page.goto(server.url+'index.html?intro=0&net=local'+query);
    await page.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
    return page;
  }
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  // let both games run and hear each other
  async function net(rounds=12,which=pages){
    for(let i=0;i<rounds;i++){for(const p of which)await p.evaluate(()=>tick(4));await sleep(15)}
  }
  async function until(label,condition,which=pages,n=300){
    for(let i=0;i<n;i++){
      const ready=await Promise.all(which.map(p=>p.evaluate(source=>{tick(4);return Function(`return (${source})`)()(__game)},condition.toString())));
      if(ready.every(Boolean))return true;
      await sleep(20);
    }
    console.log('timed out: '+label);return false;
  }

  const A=await open();
  await until('A lobby',g=>g.hub.lobbyReady,[A]);
  const code=await A.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code});
  const B=await open('&room='+code);
  assert.ok(await until('connection',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId)));
  await Promise.all(pages.map(p=>p.evaluate(()=>{__game.hub.place(0,-8.6,0,0);tick()})));
  await A.evaluate(()=>{
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',bubbles:true}));
    const seed=document.getElementById('seedIn');
    for(let i=0;i<400;i++){const c='STILL'+i;if(__game.genFloor(c,1).sdoors.some(d=>d.kind==='stillwood')){seed.value=c;break}}
    document.getElementById('liftDestination').requestSubmit();
  });
  assert.ok(await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)));

  const toDoor=p=>p.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}
    const door=g.F.sdoors.find(d=>d.kind==='stillwood');
    Object.assign(g.P,{x:door.tx+.5,z:door.ty+.5,yaw:Math.atan2(door.dz,door.dx)});g.onTileChange();tick(1);window.theDoor=door});
  const inRoom=g=>g.state==='room'&&g.ROOMS.kind==='stillwood'&&g.ROOMS.state()?.t>0.5;
  const enter=async p=>{await toDoor(p);await net(12);await p.evaluate(()=>{__game.sdoorOpen(window.theDoor);tick()});if(!await until('enter',inRoom,[p],600)){console.log(await p.evaluate(()=>({state:__game.state,kind:__game.ROOMS.kind,t:__game.ROOMS.state()?.t,msg:document.getElementById('msg')?.textContent,near:!!window.theDoor})));throw new Error('did not walk in')}await p.evaluate('('+harness+')()');await p.evaluate(()=>{const T=window.cabin;T.S=T.R.state();T.b=T.S.WK.b})};
  await enter(A);await enter(B);
  await net(10);

  // the host puts up one cabin for both
  await A.evaluate(()=>{__game.ROOMS.state().walkedHome(5000)});
  assert.ok(await until('a cabin for both',g=>g.ROOMS.state().cottages().length===1),'both have the cabin');
  const built=p=>p.evaluate(()=>{const T=window.cabin,spec=T.S.cottages()[0];T.S.cabins.finishBuild();T.C=T.S.cabins.peek(spec.i).C;__game.P.hp=99;return {i:spec.i,x:spec.x,z:spec.z,face:spec.face,plan:JSON.stringify(T.C.plan.links)}});
  const [ca,cb]=[await built(A),await built(B)];
  check(ca.x===cb.x&&ca.z===cb.z&&ca.face===cb.face&&ca.plan===cb.plan,'the same cabin with the same house for both');
  const i=ca.i;
  // put a player at a spot in the cabin's own coordinates
  const put=(p,x,z,y=0)=>p.evaluate(([x,z,y])=>{const T=window.cabin,s=T.C.spec,c=Math.cos(s.face),n=Math.sin(s.face);
    Object.assign(T.b,{x:s.x+x*c+z*n,z:s.z-x*n+z*c,y:s.y+y,vx:0,vy:0,vz:0});__game.P.hp=99},[x,z,y]);
  const info=p=>p.evaluate(i=>{const T=window.cabin,C=T.C,h=C.hunt,me=T.S.cabins.peek(i).me,door=C.door;
    return {locked:T.S.cabins.locked(),at:T.local(),door,mode:h.mode,h:{x:h.x,y:h.y,z:h.z},open:[...C.state.open],broken:[...C.state.broken],spent:T.S.cabins.spent(i),
      lead:!!T.R.party?.()?.isLead,walker:T.S.rootwalker().mode,me:!!me,hp:__game.P.hp}},i);
  const seenBy=(p,other)=>p.evaluate(id=>{const stub={userData:{},traverse(){}};return window.cabin.S.cabins.peerShown(id,stub)},other);
  const [idA,idB]=[await A.evaluate(()=>__game.MP.id),await B.evaluate(()=>__game.MP.id)];

  // both wait in the yard; the leader's Rootwalker comes to herd them
  await put(A,6,14);await put(B,-6,14);
  await until('the Rootwalker is out',g=>g.ROOMS.state().rootwalker().mode!=='dormant',pages,100);
  check((await info(A)).walker!=='dormant','the Rootwalker is out herding');

  /* ---- the follower walks in; the leader stays outside */
  await A.evaluate(()=>{const T=window.cabin,s=T.C.spec;T.b.x=s.x+Math.sin(s.face)*16;T.b.z=s.z+Math.cos(s.face)*16});
  await B.evaluate(()=>{window.cabin.walkIn()});
  check((await info(B)).locked,'the guest walks in and is locked in');
  await net(30);
  let a=await info(A),b=await info(B);
  check(a.walker==='dormant'&&b.walker==='dormant','the forest Rootwalker is trapped for everyone when the follower locks in',[a.walker,b.walker]);
  check(a.door<0.1,'outside, the leader sees the door shut',a.door);
  check(!await seenBy(A,idB),'the leader outside is not shown the guest inside');
  check(!await seenBy(B,idA),'the guest inside is not shown the leader outside');
  const together=async label=>{
    const d=[];
    for(let k=0;k<14;k++){
      await net(2);
      const [x,y]=await Promise.all([info(A),info(B)]);
      if(x.mode!=='outside'&&y.mode!=='outside')d.push(Math.hypot(x.h.x-y.h.x,x.h.z-y.h.z));
      await Promise.all(pages.map(p=>p.evaluate(()=>{__game.P.hp=99})));
    }
    d.sort((p,q)=>p-q);
    check(d.length>6&&d[d.length-1]<1.5,label+': both see the monster in about the same place (worst '+(d.at(-1)??-1).toFixed(2)+' m of '+d.length+')');
  };
  await until('it breaks in',g=>g.ROOMS.state().cabins.peek(0).C.hunt.mode!=='outside',pages,200);
  await together('guest inside, host outside');

  /* ---- the leader can still walk in; a friend in the doorway is not shut on */
  await A.evaluate(()=>{window.cabin.walkIn();__game.P.hp=99});
  check((await info(A)).locked,'the leader walks in through the door after their friend');
  await net(12);
  check(await seenBy(A,idB)&&await seenBy(B,idA),'both inside, each is shown the other');
  await together('both inside');

  /* ---- a passage one opens is open for the other */
  const openOne=async(p,label)=>{
    const l=await p.evaluate(()=>{const T=window.cabin,C=T.C,s=C.spec,c=Math.cos(s.face),n=Math.sin(s.face);
      const l=C.plan.links.find(l=>(l.a===0||l.b===0)&&!C.state.broken.has(l.id)&&!C.state.open.has(l.id));
      if(!l)return null;
      const trig=l.a===0?l.trigger:l.back,end=l.a===0?l:l.far,IN={n:[0,1],s:[0,-1],e:[-1,0],w:[1,0]}[end.side];
      const x=trig.x+IN[0]*1.0,z=trig.z+IN[1]*1.0;
      Object.assign(T.b,{x:s.x+x*c+z*n,z:s.z-x*n+z*c,y:s.y,vx:0,vy:0,vz:0});__game.P.hp=99;
      T.tick(1);T.aim(trig.x,trig.y,trig.z);T.tick(1);T.aim(trig.x,trig.y,trig.z);T.press();
      return {id:l.id,type:l.type,open:C.state.open.has(l.id)}});
    if(!l){console.log('skip '+label+': the way out of the parlor is already broken through');return}
    check(l.open,label+' opens the '+l.type);
    await net(10);
    const [x,y]=[await info(A),await info(B)];
    check([x,y].every(q=>q.open.includes(l.id)||q.broken.includes(l.id)),label+': it is open for both',[x.open,y.open]);
  };
  await openOne(B,'the guest');
  await put(A,0,-3);await put(B,1,-3);
  await A.evaluate(()=>{const C=window.cabin.C;C.state.open.clear()});
  await net(10);
  await openOne(A,'the host');

  /* ---- the leader leaves while the guest is locked in: the hunt carries on */
  const before=await info(B);
  await A.evaluate(()=>{document.getElementById('doorPartyExit').click();tick()});
  assert.ok(await until('host out of the room',g=>g.state==='play',[A]));
  assert.ok(await until('guest leads',g=>g.ROOMS.party?.()?.isLead??true,[B],100));
  const moved=[];
  for(let k=0;k<20;k++){await net(3,[B]);await B.evaluate(()=>{__game.P.hp=99});moved.push(await info(B))}
  const travelled=moved.reduce((s,m,k)=>k?s+Math.hypot(m.h.x-moved[k-1].h.x,m.h.z-moved[k-1].h.z):0,0);
  check(moved.every(m=>m.locked&&m.mode!=='outside'&&m.mode!=='gone'),'the leader left: the hunt carries on for the one locked in',[before.mode,moved.at(-1).mode]);
  check(travelled>0.5||moved.some(m=>m.mode==='smash'||m.mode==='strike'),'the monster still moves and acts under the new leader',{travelled,modes:[...new Set(moved.map(m=>m.mode))]});

  /* ---- the one who left while locked in comes back: not stuck as "in the cabin" */
  await enter(A);
  await net(20);
  assert.ok(await until('cabin again for the returner',g=>g.ROOMS.state().cottages().length===1));
  await built(A);
  await put(A,0,9);
  await net(20);
  const ci=await B.evaluate(()=>__game.ROOMS.state().cabins.peek(0).C&&Object.keys(window.cabin.R.party?.()?.shared?.ci??{}));
  check(Array.isArray(ci)&&!ci.includes(idA)&&ci.includes(idB),'the returner\'s old "in the cabin" entry is cleared',ci);
  check(await seenBy(B,idA)===false&&await seenBy(A,idB)===false,'outside and inside do not see each other');
  await put(B,0,-3);await net(6);
  check((await info(A)).door<0.1,'the returner sees the door shut from the yard');
  // the returner can walk up and in (the door gives way near by), and is shown as an ordinary friend again
  await A.evaluate(()=>{window.cabin.walkIn();__game.P.hp=99});
  check((await info(A)).locked,'the returner can walk back in');
  await net(12);
  check(await seenBy(A,idB)&&await seenBy(B,idA),'and both see each other inside');

  /* ---- one escapes, the other stays; then both are out */
  const escape=p=>p.evaluate(()=>{const T=window.cabin,C=T.C,e=C.plan.exit,s=C.spec,c=Math.cos(s.face),n=Math.sin(s.face);
    const IN={n:[0,1],s:[0,-1],e:[-1,0],w:[1,0]}[e.side],y=C.plan.rooms[e.room].y,x=e.x+IN[0]*2.6,z=e.z+IN[1]*2.6;
    Object.assign(T.b,{x:s.x+x*c+z*n,z:s.z-x*n+z*c,y:s.y+y,vx:0,vy:0,vz:0});__game.P.hp=99;T.tick(2);
    for(let k=0;k<6&&T.S.cabins.peek().me?.bar<3;k++){__game.P.hp=99;T.aim(e.trigger.x,e.trigger.y,e.trigger.z);T.tick(1);T.aim(e.trigger.x,e.trigger.y,e.trigger.z);T.press();T.tick(10)}
    T.tick(70);
    for(let i=0;i<300&&T.S.cabins.locked();i++){__game.P.hp=99;T.aim(e.x,y+1.6,e.z);T.S.pitch=0;T.tick(1,{my:-1})}
    return !T.S.cabins.locked()});
  check(await escape(B),'the guest gets out through the storm hatch');
  await net(12);
  a=await info(A);b=await info(B);
  check(a.locked&&!a.spent&&!b.spent,'one out, one still inside: the cabin is not yet spent',[a.spent,b.spent]);
  check(b.door<0.1&&b.at.z<-7,'the one who got out is behind a shut cabin',[b.door,b.at]);
  check(!await seenBy(B,idA)&&!await seenBy(A,idB),'and they do not see each other');
  // the one outside stands in the front doorway as the last one inside gets out
  await put(B,-1.3,1.0);await net(8);
  await put(B,-1.3,-0.5);await net(4);
  check((await info(B)).door>0.45,'the door opens for a friend who comes to it',(await info(B)).door);
  check(await escape(A),'the host gets out too');
  await net(12);
  a=await info(A);b=await info(B);
  check(a.spent&&b.spent,'both out: the cabin is spent for both',[a.spent,b.spent]);
  check(b.door>0.45&&!b.locked,'it does not swing shut on the friend standing in the doorway',[b.door,b.at]);
  const walk=(p,x,z)=>p.evaluate(([x,z])=>{window.cabin.go(x,z,0.3,240);return window.cabin.local()},[x,z]);
  const outAt=await walk(B,-1.3,3);
  check(outAt.z>1,'who can walk straight out of it',outAt);
  await net(20);
  for(const [p,who] of [[A,'host'],[B,'guest']]){
    await put(p,-1.3,4);await p.evaluate(()=>window.cabin.tick(30));
    const at=await walk(p,-1.3,-2);
    check(at.z>-0.1&&!(await info(p)).locked,'the '+who+' cannot get back in through the front door',at);
  }
  check(errors.length===0,'no page errors',errors);
}finally{
  await browser.close();await server.close?.();
}
console.log(fails?fails+' FAILED':'stillwood cabin party ok');
process.exit(fails?1:0);
