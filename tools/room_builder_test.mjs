// Room Builder door: the planner (node only) and the whole walk-through in the lobby (browser): ask, build with a progress bar, ready lamp,
// walk in, walk out. SHOTS=<dir> also saves screenshots (door idle / building / ready and rooms for a few requests).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {planRoom,THEMES,PROP_WORDS,PROPS,phasePlan,buildSeconds,MAX_PROPS} from '../src/room-builder/plan.js';

// ---------- planner ----------
const ids=s=>s.props.map(p=>p.id);
const count=(s,id)=>s.props.find(p=>p.id===id)?.count||0;
assert.ok(Object.keys(THEMES).length>=15,'at least 15 themes');
for(const [id,t] of Object.entries(THEMES)){
  assert.ok(t.words.length>=8,id+' has many synonyms');
  for(const [p] of t.props)assert.ok(PROPS[p],id+' default prop '+p+' exists');
}
for(const id of Object.keys(PROP_WORDS))assert.ok(PROPS[id],'prop word target '+id+' exists');
const lib=planRoom('a cozy library with candles and plants',{seed:5});
assert.equal(lib.theme,'library');assert.ok(ids(lib).includes('candle')&&ids(lib).includes('plant')&&ids(lib).includes('bookshelf'));
assert.match(lib.reply,/library/);assert.match(lib.reply,/candles/);
assert.equal(planRoom('an icy cave with crystals').theme,'ice');
assert.equal(planRoom('a deep dark cavern with mushrooms').theme,'cave');
assert.equal(planRoom('a neon space station').theme,'space');
assert.equal(planRoom('a cyberpunk nightclub').theme,'neon');
assert.equal(planRoom('a small bathroom').theme,'bathroom');
assert.equal(planRoom('a volcanic forge').theme,'forge');
assert.equal(planRoom('a sunny meadow garden with tulips').theme,'garden');
assert.equal(planRoom('grand castle throne room').theme,'castle');
// synonyms and counts
assert.equal(planRoom('a room with a tome shelf').theme,'dungeon','unknown words fall back to the default theme');
assert.equal(count(planRoom('a forest with three foxes'),'fox'),3);
assert.equal(count(planRoom('a hall with 7 pillars'),'pillar'),7);
assert.ok(count(planRoom('lots of chairs and a table'),'chair')>=8);
assert.ok(!ids(planRoom('a forest glade with no trees')).some(i=>['oak','fir'].includes(i)),'no trees removes trees');
// size, shape, light
const huge=planRoom('a huge tall castle hall'),small=planRoom('a tiny cabin');
assert.ok(huge.size.w>small.size.w&&huge.size.h>=7);
assert.equal(planRoom('a long corridor with torches').shape,'hall');
assert.equal(planRoom('a round room with a fountain').shape,'round');
assert.equal(planRoom('a dark library').light.mood,'dark');
assert.equal(planRoom('a library').light.mood,'candle');
assert.equal(planRoom('a red library').surfaces.wall.color,0xa33a32);
// determinism, bounds, unknown text
assert.deepEqual(planRoom('an icy cave with crystals',{seed:9}),planRoom('an icy cave with crystals',{seed:9}));
assert.notEqual(planRoom('an icy cave',{seed:1}).seed,planRoom('an icy cave',{seed:2}).seed);
for(const t of ['','   ','asdf qwerty zzz','!!!???','x'.repeat(500),'lots of '.repeat(40)+'crystals','a room with 99 chairs']){
  const s=planRoom(t);
  assert.ok(s.props.length>0&&s.reply.length>10&&s.size.w>=4&&s.size.w<=30,'a usable room for: '+t.slice(0,20));
  assert.ok(s.props.reduce((a,p)=>a+p.count,0)<=MAX_PROPS);
  for(const p of s.props)assert.ok(PROPS[p.id]&&p.count>=1&&p.count<=16);
}
assert.match(planRoom('asdf qwerty').reply,/did not recognize/);
const plan=phasePlan(lib);assert.ok(Math.abs(plan.reduce((a,p)=>a+p[1],0)-1)<1e-6,'phase weights sum to 1');
assert.ok(buildSeconds(lib)>=8&&buildSeconds(lib)<=12,'the build takes 8 to 12 s');
console.log('Room Builder planner passed.');

// ---------- the door in the lobby ----------
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.LIFT_BROWSER||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const build=new URL('../index.html?intro=0',import.meta.url);
const shots=process.env.SHOTS;if(shots)mkdirSync(shots,{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:1120,height:700},deviceScaleFactor:shots?2:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(build.href);
  await page.waitForFunction(()=>window.__game?.hub&&window.__game.state==='title');
  await page.waitForFunction(()=>__game.hub.lobbyReady,null,{timeout:90000});
  await page.evaluate(()=>{window.__norender=true});
  const step=()=>page.evaluate(()=>__game.hub.update(1/60));
  const shot=async name=>{if(!shots)return;await page.evaluate(()=>{__game.hub.update(1/60);__game.hubRender()});await page.waitForTimeout(250);await page.screenshot({path:`${shots}/${name}.png`})};
  const roomShot=async name=>{if(!shots)return;await page.evaluate(()=>{__game.ROOMS.update(0.016,{mx:0,my:0,lx:0,ly:0});__game.ROOMS.render()});await page.waitForTimeout(250);await page.screenshot({path:`${shots}/${name}.png`})};
  const ask=text=>page.evaluate(t=>{document.getElementById('rbInput').value=t;document.getElementById('rbForm').requestSubmit()},text);
  const untilReady=async()=>{for(let i=0;i<60;i++){await page.evaluate(()=>__game.roomBuilder.advance(2));if((await rb()).s==='ready')return}throw new Error('never ready')};
  const rb=()=>page.evaluate(()=>({s:__game.roomBuilder.state,p:__game.roomBuilder.progress,ph:__game.roomBuilder.phase,st:__game.state,station:__game.activeStation}));

  // standing near the door and using the screen opens the panel (a station like the System AI)
  await page.evaluate(()=>__game.hub.place(-16.2,-3.6,-Math.PI/2,0.05));
  await shot('b-door-idle');
  await page.evaluate(()=>{__game.hub.place(-18.9,-4.4,-Math.PI/2,0.05);__game.openStation('roombuilder')});await step();
  assert.equal((await rb()).station,'roombuilder');
  assert.equal(await page.evaluate(()=>document.getElementById('stationTitle').textContent),'Room Builder');
  await shot('b-panel');
  // build: text in, Build pressed
  await ask('a cozy library with candles and plants');
  let r=await rb();assert.equal(r.s,'building');assert.ok(r.p<0.2);
  await ask('a second request while busy');
  assert.equal((await rb()).s,'building','a second request is refused while building');
  assert.match(await page.evaluate(()=>document.getElementById('rbLog').textContent),/still building/);
  // the player may walk away (the panel closes) and the build carries on
  await page.evaluate(()=>__game.hub.place(-10,-2,-Math.PI/2,0.05));await step();
  assert.equal((await rb()).station,null,'walking away closes the panel');
  await page.evaluate(()=>{__game.hub.place(-16.4,-3.6,-Math.PI/2,0.05)});
  await page.evaluate(()=>__game.roomBuilder.advance(5.5));
  r=await rb();assert.equal(r.s,'building');assert.ok(r.p>0.3&&r.p<0.9,'mid-build progress '+r.p);
  await shot('c-building');
  // not ready: the door stays shut
  await page.evaluate(()=>{__game.hub.place(-18.5,-3.35,-Math.PI/2,0);});await step();
  await page.evaluate(()=>__game.hub.interact());
  assert.equal((await rb()).st,'title','the door is shut while building');
  await page.evaluate(()=>__game.roomBuilder.advance(11));
  r=await rb();assert.equal(r.s,'ready');
  assert.equal(await page.evaluate(()=>__game.hub.roomDoorPose().state),'ready','the lamp is on');
  await page.evaluate(()=>__game.hub.place(-16.4,-3.6,-Math.PI/2,0.05));await shot('d-ready');
  // walk in
  await page.evaluate(()=>{__game.hub.place(-18.5,-3.35,-Math.PI/2,0);});await step();
  await page.evaluate(()=>__game.hub.interact());
  await page.waitForFunction(()=>__game.state==='room',null,{timeout:10000}).catch(async e=>{console.log(await page.evaluate(()=>({st:__game.state,rb:__game.roomBuilder.state,aimed:__game.hub.aimed,pres:__game.hub.presence,mp:__game.MP.on})));throw e});
  assert.equal(await page.evaluate(()=>__game.ROOMS.kind),'built');
  await page.waitForTimeout(300);
  await page.evaluate(()=>__game.ROOMS.update(0.016,{mx:0,my:0,lx:0,ly:0}));
  await roomShot('e-library');
  const info=await page.evaluate(()=>{const s=__game.ROOMS.state(),b=s.walker.b;return {x:b.x,z:b.z,kids:__game.ROOMS.state()&&true}});
  assert.ok(info.kids);
  // walk to the exit and press Use
  await page.evaluate(()=>{const b=__game.ROOMS.state().walker.b;const room=__game.roomBuilder.build.info;b.x=room.exit.x;b.z=room.exit.z-0.6});
  await page.keyboard.down('KeyE');await page.waitForTimeout(400);await page.keyboard.up('KeyE');
  await page.waitForFunction(()=>__game.state==='title',null,{timeout:6000}).catch(async e=>{console.log(await page.evaluate(()=>({paused:__game.roomPaused,keys:{...__game.keys},b:__game.ROOMS.state().walker.b,exit:__game.roomBuilder.build.info.exit,inp:JSON.stringify(__game.roomInput())})));throw e});
  const back=await page.evaluate(()=>({...__game.hub.presence,active:__game.ROOMS.active}));
  assert.ok(back.x<-18&&back.x>-21&&Math.abs(back.z+3.35)<2,'back outside the builder door: '+JSON.stringify(back));
  assert.equal(back.active,false);
  assert.equal(await page.evaluate(()=>document.body.classList.contains('hub-room')),true,'the lobby is active again');
  assert.equal(await page.evaluate(()=>!!__game.ACH.builtRoom),true,'achievement for walking out');
  // the maze rotation never holds the room, and the archive does not list it
  assert.equal(await page.evaluate(()=>__game.doorOrder().includes('built')),false);
  assert.equal(await page.evaluate(()=>{const {kinds}=__game.doorPlan('SEEDX',3);return kinds.includes('built')}),false);
  // asking again after ready replaces the room
  await page.evaluate(()=>{__game.hub.place(-18.9,-4.4,-Math.PI/2,0.05);__game.openStation('roombuilder')});
  await ask('an icy cave with crystals');
  r=await rb();assert.equal(r.s,'building');
  await page.evaluate(()=>__game.roomBuilder.advance(14));
  assert.equal((await rb()).s,'ready');
  assert.equal(await page.evaluate(()=>__game.roomBuilder.spec.theme),'ice');
  // determinism: the same text builds the same room twice (the shared door relies on it: every player builds their own copy)
  const sig=()=>page.evaluate(()=>{const b=__game.roomBuilder.build;let meshes=0,verts=0;b.group.traverse(o=>{if(o.isMesh){meshes++;verts+=o.geometry.attributes.position?.count||0}});
    return JSON.stringify({spec:__game.roomBuilder.spec,meshes,verts,kids:b.group.children.map(o=>[o.name,+o.position.x.toFixed(4),+o.position.y.toFixed(4),+o.position.z.toFixed(4)]),colliders:b.info.colliders,spawn:b.info.spawn})});
  const first=await sig();
  await ask('an icy cave with crystals');await untilReady();
  assert.equal(await sig(),first,'the same request builds an identical room (spec, mesh count, positions)');
  if(shots){for(const [name,text] of [['f-ice-cave',null],['g-neon-space','a neon space station'],['h-forest','a sunny forest glade with foxes and flowers'],['i-library-big','a huge candlelit library with lots of books']]){
    if(text){await ask(text);await untilReady()}
    await page.evaluate(()=>{__game.hub.place(-18.5,-3.35,-Math.PI/2,0);__game.closeStation()});await step();
    await page.evaluate(()=>__game.hub.interact());
    await page.waitForFunction(()=>__game.state==='room',null,{timeout:10000});
    await page.waitForTimeout(1500);
    await page.evaluate(()=>{for(let i=0;i<5;i++)__game.ROOMS.update(0.05,{mx:0,my:0,lx:0,ly:0})});
    await roomShot(name);
    await page.evaluate(()=>__game.roomLeave());
    await page.waitForFunction(()=>__game.state==='title');
  }}
  assert.deepEqual(errors,[]);
  console.log('Room Builder door: ask, busy refusal, build progress, ready lamp, walk in, walk out and replace passed.');
}finally{await browser.close()}
