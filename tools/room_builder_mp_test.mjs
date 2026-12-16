// node tools/room_builder_mp_test.mjs   (SHOTS=<dir> also saves screenshots)
// The Room Builder door in a shared game (two real pages over the local BroadcastChannel transport, ?net=local): A asks for a room, B's door shows the
// progress and builds its own copy of the same room, both walk in and see each other, the lobby shows nobody frozen at the door, both walk out.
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
  // run the condition on every page until all say yes; each round steps every page's frame loop
  async function until(label,condition,n=400,which=pages){
    for(let i=0;i<n;i++){
      const ready=await Promise.all(which.map(page=>page.evaluate(source=>{tick(8);return Function(`return (${source})`)()(__game)},condition.toString())));
      if(ready.every(Boolean))return true;
      await sleep(40);
    }
    console.log('timed out: '+label);return false;
  }
  const A=await open();
  await until('A lobby',g=>g.hub.lobbyReady,400,[A]);
  const code=await A.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code});
  const B=await open('&room='+code);
  await until('Connection',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId));
  const idA=await A.evaluate(()=>__game.MP.id),idB=await B.evaluate(()=>__game.MP.id);
  const door=[-16.4,-3.6,-Math.PI/2,0.05],at=[-18.5,-3.35,-Math.PI/2,0];
  const place=(p,a)=>p.evaluate(a=>{__game.hub.place(...a);tick(2)},a);
  await place(A,[-18.9,-4.4,-Math.PI/2,0.05]);await place(B,door);
  const shot=async(p,name)=>{if(!shots)return;await p.bringToFront();await p.evaluate(()=>{__game.hub.update(1/60);__game.hubRender()});await sleep(250);await p.screenshot({path:`${shots}/${name}.png`})};

  // A asks for a room
  const text='a cozy library with candles and plants';
  await A.evaluate(t=>{__game.openStation('roombuilder');document.getElementById('rbInput').value=t;document.getElementById('rbForm').requestSubmit()},text);
  check(await until('B sees the build',g=>g.roomBuilder.state==='building'&&g.roomBuilder.progress>0.2&&g.roomBuilder.progress<0.9),'B\'s door shows the build in progress');
  const mid=await B.evaluate(()=>({mine:__game.roomBuilder.mine,text:__game.roomBuilder.text,state:__game.roomBuilder.state,p:__game.roomBuilder.progress,hasBuild:!!__game.roomBuilder.build,door:__game.hub.roomDoorPose().state}));
  check(mid.mine===false&&mid.text===text&&mid.hasBuild&&mid.door==='building','B is a follower holding its own copy of A\'s request ('+JSON.stringify(mid)+')');
  await place(B,[-15.2,-5.4,-Math.PI/2,0.05]);await shot(B,'mp-door-peer');await place(B,door);
  // B asks while A builds: refused
  await B.evaluate(()=>{document.getElementById('rbInput').value='a neon space station';document.getElementById('rbForm').requestSubmit()});
  check(await B.evaluate(()=>__game.roomBuilder.text)===text&&/still building/.test(await B.evaluate(()=>document.getElementById('rbLog').textContent)),'B asking mid-build gets the polite refusal');
  check(await until('Both ready',g=>g.roomBuilder.state==='ready'&&g.roomBuilder.copyDone,900),'the lamp lights for both with B\'s copy complete');
  // the same room on both sides
  const sig=p=>p.evaluate(()=>{const b=__game.roomBuilder.build,out=[];let meshes=0,verts=0;b.group.traverse(o=>{if(o.isMesh){meshes++;verts+=o.geometry.attributes.position?.count||0}});
    for(const o of b.group.children)out.push([o.name,+o.position.x.toFixed(3),+o.position.y.toFixed(3),+o.position.z.toFixed(3)]);
    return {seed:__game.roomBuilder.spec.seed,meshes,verts,kids:out,colliders:b.info.colliders.map(c=>[c.x,c.z,c.r??c.hw].map(v=>+v.toFixed(3)))}});
  const [sa,sb]=await Promise.all([sig(A),sig(B)]);
  check(JSON.stringify(sa)===JSON.stringify(sb),'both copies are identical (seed '+sa.seed+', '+sa.meshes+' meshes, '+sa.verts+' vertices, '+sa.kids.length+' children, '+sa.colliders.length+' colliders)');

  // B walks in first; A still stands in the lobby and sees nobody left frozen at the door
  await place(B,at);await B.evaluate(()=>__game.hub.interact());
  check(await until('B inside',g=>g.state==='room'&&g.ROOMS.active&&!g.ROOMS.watching,400,[B]),'B walks in on its own');
  check(await until('A hides B',g=>g.MP.peers.size===1&&[...g.MP.peers.values()].every(p=>!p.hub),400,[A]),'A\'s lobby no longer shows B');
  // then A
  await place(A,at);await A.evaluate(()=>__game.hub.interact());
  check(await until('A inside',g=>g.state==='room'&&g.ROOMS.active,400,[A]),'A walks in too');
  const where=await A.evaluate(()=>{const b=__game.ROOMS.state().walker.b;return [b.x,b.z]});
  // each moves a little; the other sees them
  await A.evaluate(()=>{const b=__game.ROOMS.state().walker.b;b.x+=0.0;b.z-=1.2});
  await B.evaluate(()=>{const b=__game.ROOMS.state().walker.b;b.x-=1.5;b.z-=3});
  check(await until('A sees B',g=>{const e=g.lobbyRoom?.poses.get(g.MP.peers.keys().next().value);return !!e&&performance.now()-e.at<1000},400),'each sees the other\'s pose in the room');
  const poseOfB=await A.evaluate(id=>__game.lobbyRoom.poses.get(id).pose,idB),realB=await B.evaluate(()=>{const b=__game.ROOMS.state().walker.b;return [b.x,b.y,b.z]});
  check(Math.hypot(poseOfB[0]-realB[0],poseOfB[2]-realB[2])<0.5,'A\'s idea of where B stands matches B ('+poseOfB.slice(0,3).map(v=>v.toFixed(1))+' vs '+realB.map(v=>v.toFixed(1))+')');
  // face them toward each other and shoot
  await B.evaluate(()=>{const s=__game.ROOMS.state();s.yaw=0;s.pitch=0});
  await A.evaluate(id=>{const s=__game.ROOMS.state(),p=__game.lobbyRoom.poses.get(id).pose;const b=s.walker.b;s.yaw=Math.atan2(p[0]-b.x,-(p[2]-b.z));s.pitch=0},idB);
  const roomShot=async(p,name)=>{if(!shots)return;await p.bringToFront();await p.evaluate(()=>{for(let i=0;i<6;i++)tick(2);__game.ROOMS.render()});await sleep(300);await p.screenshot({path:`${shots}/${name}.png`})};
  await until('settle',g=>true,6);
  await roomShot(A,'mp-inside-two');
  const avatarPos=(P=A)=>P.evaluate(()=>{for(let i=0;i<12;i++)__game.ROOMS.render();const v=__game.ROOMS.peerAvatars().filter(a=>a.visible);return v.map(a=>[a.userData.doorBody.x,a.userData.doorBody.z])});
  const p1=await avatarPos();
  check(p1.length===1&&Math.hypot(p1[0][0]-realB[0],p1[0][1]-realB[2])<1.5,'A draws exactly one peer avatar for B, standing where B is ('+JSON.stringify(p1)+')');
  await B.evaluate(()=>{const b=__game.ROOMS.state().walker.b;b.x-=1.0;b.z-=1.5});
  await until('B moved',g=>{const e=g.lobbyRoom?.poses.values().next().value;return !!e&&Math.abs(e.pose[0]-(-0.1))<9&&performance.now()-e.at<300},60);
  let p2=await avatarPos();for(let i=0;i<20&&!p2.length;i++){await until('x',g=>true,2);p2=await avatarPos()}
  if(!p2.length)console.log(JSON.stringify(await A.evaluate(()=>[...__game.lobbyRoom.poses.values()].map(e=>[e.pose,performance.now()-e.at,__game.ROOMS.peerAvatars().map(a=>a.visible)]))));
  check(p2.length===1&&Math.hypot(p2[0][0]-p1[0][0],p2[0][1]-p1[0][1])>0.5,'the avatar follows B as B moves ('+JSON.stringify(p2)+')');
  await until('fresh',g=>{const e=g.lobbyRoom?.poses.values().next().value;return !!e&&performance.now()-e.at<300},200);
  let pb=await avatarPos(B);for(let i=0;i<20&&!pb.length;i++){await until('x',g=>true,2);pb=await avatarPos(B)}
  check(pb.length===1,'B draws A too');
  // someone replaces the door while both are inside; their copy stays
  const keep=await B.evaluate(()=>!!__game.ROOMS.state()&&__game.roomBuilder.build!==null);
  check(keep,'inside, B keeps its room');
  // both walk out through the exit with Use
  for(const p of [A,B]){await p.evaluate(()=>{const b=__game.ROOMS.state().walker.b,room=__game.roomBuilder.build.info;b.x=room.exit.x;b.z=room.exit.z-0.6;tick(2)});}
  for(const p of [A,B]){await p.evaluate(()=>{__game.keys.KeyE=true});await until('E',g=>true,3,[p]);await p.evaluate(()=>{__game.keys.KeyE=false});}
  check(await until('both out',g=>g.state==='title'&&!g.ROOMS.active),'both walk back out to the lobby');
  check(await until('both achieved',g=>!!g.ACH.builtRoom),'each player gets the achievement');
  check(await until('back in view',g=>[...g.MP.peers.values()].every(p=>p.hub&&performance.now()-p.hub.at<1500)),'each is visible in the other\'s lobby again');
  const keptOwn=await Promise.all([A,B].map(p=>p.evaluate(()=>__game.roomBuilder.state)));
  check(keptOwn.every(s=>s==='ready'),'the door is still ready for either to go back in');

  // a new request after ready replaces the room for both; B enters before its copy is complete and it is finished behind the loading screen
  await A.evaluate(()=>{__game.hub.place(-18.9,-4.4,-Math.PI/2,0.05);__game.openStation('roombuilder');document.getElementById('rbInput').value='an icy cave with crystals';document.getElementById('rbForm').requestSubmit()});
  check(await until('B follows the new room',g=>g.roomBuilder.text==='an icy cave with crystals'),'a request after ready replaces the door for B');
  check(await until('B ready',g=>g.roomBuilder.state==='ready',900),'ready again on both');
  await place(B,at);
  const gap=await B.evaluate(()=>{const r=__game.roomBuilder;return {done:r.copyDone,theme:r.spec.theme}});
  await B.evaluate(()=>__game.hub.interact());
  check(await until('B inside the ice cave',g=>g.state==='room'&&g.ROOMS.active&&!g.loading,600,[B]),'B walks into the replaced room (its copy was '+(gap.done?'already finished':'finished behind the loading screen')+')');
  check(await B.evaluate(()=>__game.roomBuilder.spec.theme)==='ice','B is in the new room');
  // a third request while B is inside the ice cave: the door moves on, B's room stays whole until B leaves
  await A.evaluate(()=>{__game.hub.place(-18.9,-4.4,-Math.PI/2,0.05);__game.openStation('roombuilder');document.getElementById('rbInput').value='a neon space station';document.getElementById('rbForm').requestSubmit()});
  check(await until('door moved on',g=>g.roomBuilder.text==='a neon space station'&&g.roomBuilder.state==='building',900,[A]),'A replaces the door again');
  // the door does not hear B while B is inside (it is not in the lobby), so B's copy is simply left alone; B catches up on leaving
  const during=await B.evaluate(()=>{for(let i=0;i<10;i++)tick(2);__game.ROOMS.render();return {active:__game.ROOMS.active,state:__game.state,theme:__game.roomBuilder.spec.theme}});
  check(during.active&&during.state==='room','B is still inside the ice cave while the door builds something else');
  await B.evaluate(()=>{const b=__game.ROOMS.state().walker.b,room=__game.roomBuilder.build.info;b.x=room.exit.x;b.z=room.exit.z-0.6;tick(2);__game.keys.KeyE=true});
  await until('E',g=>true,3,[B]);await B.evaluate(()=>{__game.keys.KeyE=false});
  check(await until('B out',g=>g.state==='title'&&!g.ROOMS.active,400,[B]),'B walks out of the ice cave');
  check(await until('B catches up',g=>g.roomBuilder.text==='a neon space station',900),'back in the lobby, B\'s door shows the newer request');
  check(await until('neon ready',g=>g.roomBuilder.state==='ready'&&g.roomBuilder.copyDone,900),'and both doors end up ready with the new room');
  check(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
