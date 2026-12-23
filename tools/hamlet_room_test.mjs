// node tools/hamlet_room_test.mjs  -- the little village: the night's rules over many seeds (with players played by a bot),
// a solo visit in the browser from arrival to the door home, and a two-player night over the local transport (needs a built index.html).
// `node tools/hamlet_room_test.mjs rules` runs the rules part only.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {createHamlet,findPath,pushOut,strikeHits,pickLimb,inChapel,LAMPS,LAMP,HOUSES,ROPE,CUTTABLE,SPAWNS,ALL_LIMBS,NIGHT_AT} from '../src/hamlet-rules.js';
let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};

const DT=1/30;
// a night played by a bot. policy 'nothing' stands at the door; 'fight' fetches the sword, rings at bellAt and goes after the thing,
// stepping back from a wind-up `dodge` of the time
function play(seed,policy,opt={}){
  const S=createHamlet(seed),p={x:0,z:0,f:0,alive:true,hp:3,inv:0};
  let lastT=-9,path=null,pt=0,found=0,stage=0,react=0,dodge=true,hits=0,inPool=0,roll=seed*7919;
  const rand=()=>(roll=(roll*48271)%2147483647)/2147483647;
  const walk=(tx,tz,sp)=>{
    if((pt-=DT)<=0||!path){path=findPath(p.x,p.z,tx,tz);pt=0.3}
    while(path.length>1&&Math.hypot(path[0][0]-p.x,path[0][1]-p.z)<0.7)path.shift();
    let [wx,wz]=path[0]||[tx,tz];if(Math.hypot(tx-p.x,tz-p.z)<1.5){wx=tx;wz=tz}
    const l=Math.hypot(wx-p.x,wz-p.z);if(l>0.05){const s=Math.min(l,sp*DT);p.x+=(wx-p.x)/l*s;p.z+=(wz-p.z)/l*s}pushOut(p,0.36);
  };
  const pose=()=>[p.x,0,p.z,p.f,rand()<0.5?-0.3:0];
  while(S.t<(opt.max||420)&&p.alive){
    const th=S.th,was=th.atk,before=[th.x,th.z],moved=th.st;
    S.step(DT,[p]);
    // the thing never walks into lamplight (a lamp lit on top of it drives it out: 'flinch')
    if(S.night&&!['flinch','away','dead','none','flee','emerge','attack','recover','take'].includes(th.st)&&th.st===moved)
      for(let i=0;i<6;i++)if(S.lamps[i].lit){const d=Math.hypot(th.x-LAMPS[i][0],th.z-LAMPS[i][1]),d0=Math.hypot(before[0]-LAMPS[i][0],before[1]-LAMPS[i][1]);if(d<LAMP.r-0.5&&d<d0-0.01)inPool++}
    if(th.st==='attack'&&was<0.55&&th.atk>=0.55&&strikeHits(th,p.x,p.z)&&p.inv<=0){hits++;p.hp--;p.inv=1.3;if(p.hp<=0)p.alive=false}
    p.inv-=DT;
    if(th.st==='dead'&&S.t>S.deadT+10)break;
    if(policy==='nothing')continue;
    if(policy==='chapel'){p.x=0;p.z=-41;continue}
    if(opt.lamps!==false)for(let i=0;i<6;i++)if(S.canLamp(i)&&Math.hypot(p.x-LAMPS[i][0],p.z-LAMPS[i][1])<2.6)S.act('lamp',{i},pose());
    // the keeper: walks the street lighting every lamp by an occupied house, and goes back to any that has been screamed out
    if(opt.keep&&th.st!=='dead'){
      const want=HOUSES.map((h,i)=>i).filter(i=>!S.guarded(i)&&(S.t<NIGHT_AT||S.occupants(i).length));
      const busy=S.night&&['hunt','attack','recover','circle','pound','scream','flinch','take','lure'].includes(th.st);
      if(want.length&&stage>0&&!busy){
        let best=-1,bd=1e9;
        LAMPS.forEach((l,j)=>{if(S.canLamp(j)&&want.some(i=>Math.hypot(l[0]-HOUSES[i].door.x,l[1]-HOUSES[i].door.z)<LAMP.guard)){const d=Math.hypot(p.x-l[0],p.z-l[1]);if(d<bd){bd=d;best=j}}});
        if(best>=0){walk(LAMPS[best][0],LAMPS[best][1]+1,9);continue}
      }
    }
    if(opt.late&&S.t<84){walk(8,0,7);continue}
    if(opt.bell===false&&stage<2)stage=2;
    if(stage===0){walk(0,-36,7);if(Math.hypot(p.x,p.z+36)<1)stage=1;continue}
    if(stage===1){walk(-1,-36,7);if(S.t>=(opt.bellAt||62)&&S.act('bell',null,[ROPE.x,0,ROPE.z,0,0]))stage=2;continue}
    if(th.st==='dead')continue;
    if(S.t<80){walk(0,-22,7);continue}
    // nobody finds a thing in the dark the instant it steps out: a moment to hear where it is
    found=['flee','away','emerge','none'].includes(th.st)?0:found+DT;
    const d=Math.hypot(th.x-p.x,th.z-p.z);
    p.f=Math.atan2(th.x-p.x,-(th.z-p.z));
    if(th.st==='attack'&&th.atk<0.6&&d<3){if(!react)dodge=rand()<(opt.dodge??0.9);react+=DT;if(dodge&&react>0.25){p.x-=(th.x-p.x)/(d||1)*7*DT;p.z-=(th.z-p.z)/(d||1)*7*DT;pushOut(p,0.36)}}else react=0;
    if(CUTTABLE.has(th.st)&&d<2.6&&S.t-lastT>0.6){lastT=S.t;S.act('cut',null,pose())}
    else if(!react){
      if(found<(opt.hear??1.5))walk(0,-20,7);
      else if(d>1.9)walk(th.x,th.z,d>8?9:7);
    }
  }
  return {S,win:S.th.st==='dead',alive:p.alive,lost:S.folks.filter(f=>f.st==='caught').length,hits,t:S.t,inPool};
}
function many(policy,opt,n=40){
  const sum={win:0,lost:0,hits:0,n,inPool:0,t:0};
  for(let seed=1;seed<=n;seed++){const r=play(seed,policy,opt);sum.win+=r.win?1:0;sum.lost+=r.lost;sum.hits+=r.hits;sum.inPool+=r.inPool;sum.t+=r.t}
  sum.lost=+(sum.lost/n).toFixed(2);sum.hits=+(sum.hits/n).toFixed(2);sum.t=Math.round(sum.t/n);return sum;
}

// ---- the rules
{
  const at=(x,z,yaw=0,pitch=0)=>[x,0,z,yaw,pitch];
  let S=createHamlet(3);
  ok(S.folks.length===7&&S.alive()===7&&!S.night,'seven villagers and an ordinary evening');
  for(let i=0;i<30*59;i++)S.step(DT,[{x:0,z:0}]);
  ok(S.folks.every(f=>f.st!=='in'),'by day everyone is out');
  for(let i=0;i<30*19;i++)S.step(DT,[{x:0,z:0}]);
  const out=S.folks.filter(f=>f.st!=='in').map(f=>f.role).sort().join();
  ok(out==='boy,farmer,smith','four go home on their own; the dawdlers stay ('+out+')');
  ok(!S.act('bell',null,at(0,0)),'the bell cannot be rung from across the village');
  ok(S.act('bell',null,at(ROPE.x,ROPE.z)),'it can from the rope');
  for(let i=0;i<30*12;i++)S.step(DT,[{x:0,z:0}]);
  ok(S.folks.every(f=>f.st==='in'||f.st==='caught'),'and then everyone goes home');
  ok(!S.act('lamp',{i:0},at(0,0))&&S.act('lamp',{i:0},at(LAMPS[0][0]+1,LAMPS[0][1])),'a lamp is lit from beside it');
  ok(!S.lamps[0].lit,'the flame takes a moment');
  for(let i=0;i<30;i++)S.step(DT,[{x:0,z:0}]);
  ok(S.lamps[0].lit&&S.lit(LAMPS[0][0],LAMPS[0][1])&&inChapel(0,-42),'then the lamp pool counts as lit, as does the chapel');
  ok(HOUSES.every((h,i)=>LAMPS.some(l=>Math.hypot(l[0]-h.door.x,l[1]-h.door.z)<LAMP.guard)),'every house door has a lamp that can guard it');

  // cutting
  S=createHamlet(5);for(let i=0;i<30*84;i++)S.step(DT,[{x:0,z:0}]);
  const th=S.th;Object.assign(th,{x:0,z:-12,f:0,st:'recover',t:0});
  const front=(pitch,side)=>[side,0,-10,0,pitch];
  ok(pickLimb(th,front(0,0.3))==='armL'&&pickLimb(th,front(0,-0.3))==='armR'&&pickLimb(th,front(-0.4,0.3))==='legL'&&pickLimb(th,front(-0.4,-0.3))==='legR','where you cut decides the limb');
  th.mask=ALL_LIMBS&~4;ok(pickLimb(th,front(-0.4,0.3))==='legR','a missing limb passes to the nearest');
  th.mask=ALL_LIMBS;
  ok(!S.act('cut',null,[0,0,-2,0,0]),'a swing from far off misses');
  Object.assign(th,{st:'attack',atk:0.2});ok(!S.act('cut',null,[0,0,-10.2,0,0]),'raised arms turn a blade aside from the front');
  S.t+=1;Object.assign(th,{st:'attack',atk:0.2,f:Math.PI/2});ok(S.act('cut',null,[0,0,-10.2,0,0]),'but not from the side');
  let n=1;
  while(th.st!=='dead'&&n<6){S.t+=1;Object.assign(th,{x:0,z:-12,f:0,st:'recover'});if(S.act('cut',null,[0,0,-10.2,0,0]))n++}
  ok(n===4&&th.st==='dead'&&S.save().dead===1,'the fourth limb is the end of it');
  for(let i=0;i<30*16;i++)S.step(DT,[{x:0,z:0}]);
  ok(S.folks.every(f=>f.st==='cheer'||f.st==='caught'),'and the survivors come out to cheer');

  // someone who stays under a blow gets a second one, with no opening between
  S=createHamlet(5);for(let i=0;i<30*84;i++)S.step(DT,[{x:0,z:0}]);
  Object.assign(S.th,{x:0,z:-12,f:0,st:'hunt',t:1,raid:false});
  const stood=[{x:0,z:-10.2,alive:true}];let blows=0,opened=false;
  for(let i=0;i<30*4&&blows<2;i++){S.step(DT,stood,e=>{if(e.k==='strike')blows++});if(blows===1&&S.th.st==='recover')opened=true}
  ok(blows===2&&!opened,'standing under a blow brings another straight after');

  // snapshots
  const a=createHamlet(9);for(let i=0;i<30*90;i++)a.step(DT,[{x:0,z:0}]);
  const q=JSON.parse(JSON.stringify(a.save())),b=createHamlet(9);
  ok(b.load(q)&&JSON.stringify(b.save())===JSON.stringify(q),'a snapshot loads into a fresh village unchanged ('+JSON.stringify(q).length+' bytes)');
  ok(q.dead===0,'"dead" is only set when the thing is');
  for(let i=0;i<30*60;i++)b.step(DT,[{x:0,z:0}]);
  ok(Number.isFinite(b.th.x)&&b.t>a.t+55,'and a new lead can carry it on');
  ok(!b.load({t:'x'})&&!b.load(null),'junk is refused');
  ok(SPAWNS.every(([x,z])=>Math.abs(x)<24&&z<3.35&&z>-50),'it comes in from inside the walls');

  // whole nights
  const idle=many('nothing');
  ok(idle.win===0&&idle.lost>=4,'do nothing and the village suffers '+JSON.stringify(idle));
  const good=many('fight',{dodge:0.9});
  ok(good.win>=36&&good.lost<0.5,'a sensible night is won with everyone alive '+JSON.stringify(good));
  const keeper=many('fight',{dodge:0.9,keep:true},120);
  ok(keeper.win>=102&&keeper.lost<=0.3,'bell and lamps keep the village whole '+JSON.stringify(keeper));
  const bare=many('fight',{dodge:0.9,lamps:false,bell:false},60);
  ok(bare.win>=54&&bare.lost>=0.8&&bare.lost<=2.3,'a good fighter who skips the bell and the lamps loses someone '+JSON.stringify(bare));
  const bellOnly=many('fight',{dodge:0.9,lamps:false},60);
  ok(bellOnly.win>=54&&bellOnly.lost<=1.2,'the bell alone does well '+JSON.stringify(bellOnly));
  const lampsOnly=many('fight',{dodge:0.9,keep:true,bell:false},60);
  ok(lampsOnly.win>=50&&lampsOnly.lost>=0.3&&lampsOnly.lost<=1.8,'lamps without the bell cost about one '+JSON.stringify(lampsOnly));
  const rookie=many('fight',{dodge:0.7,bellAt:81});
  ok(rookie.win>=30,'a beginner who dodges most blows usually wins '+JSON.stringify(rookie));
  const post=many('fight',{dodge:0});
  ok(post.win<=16,'standing still under its blows mostly does not '+JSON.stringify(post));
  const late=many('fight',{dodge:0.8,late:true});
  ok(late.lost>=1,'arriving late costs villagers '+JSON.stringify(late));
  const hid=many('chapel',{max:300},10);
  ok(hid.lost>=6&&hid.hits===0,'hiding in the chapel is safe for you and nobody else '+JSON.stringify(hid));
  ok(idle.inPool+good.inPool+rookie.inPool+late.inPool===0,'it never walks into lamplight');
}
if(process.argv[2]==='rules'){console.log(fails?fails+' failed':'village rules ok');process.exit(fails?1:0)}

const {chromium}=createRequire(import.meta.url)('playwright');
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
  await solo.goto(server.url+'index.html?intro=0');await solo.waitForFunction(()=>window.__game?.genFloor,null,{timeout:90000});
  await solo.evaluate(()=>{
    const G=window.__game,R=G.ROOMS,Z={mx:0,my:0,press:0,lx:0,ly:0};
    const T=window.T={G,R,S:()=>R.state()};
    T.run=(n,inp)=>{for(let i=0;i<n&&G.state==='room';i++)R.update(1/60,{...Z,...inp})};
    T.press=()=>{T.run(2,{});T.run(1,{press:1});T.run(2,{})};
    T.tp=(x,z,face)=>{const S=T.S();Object.assign(S.walker.b,{x,z,y:0,vx:0,vz:0,vy:0});if(face)S.yaw=Math.atan2(face[0]-x,-(face[1]-z));T.run(1,{})};
    for(const k of ['hamlet','hamletAll'])delete G.ACH[k];
    let seed='HAM0';for(let i=0;i<600;i++)if(G.genFloor('HAM'+i,1).sdoors.some(d=>d.kind==='hamlet')){seed='HAM'+i;break}
    G.startRun(seed,1,true);
    // through a real door, so the way out pays what it should
    T.enter=()=>{for(const s of G.F.shades){s.x=s.z=-99;s.dead=true}
      const d=G.F.sdoors.find(d=>d.kind==='hamlet');Object.assign(G.P,{x:d.tx+.5,z:d.ty+.5,yaw:Math.atan2(d.dz,d.dx)});G.onTileChange();G.sdoorOpen(d)};
  });
  const ev=(f,a)=>solo.evaluate(f,a);
  let r=await ev(()=>{const t=performance.now();T.enter();const ms=Math.round(performance.now()-t),S=T.S();return {ms,state:T.G.state,kind:T.R.kind,x:S.walker.b.x,z:S.walker.b.z,hud:document.getElementById('roomHud').textContent}});
  ok(r.state==='room'&&r.kind==='hamlet'&&r.x===0&&r.z===0&&!r.hud,'arrive by the gate with no words on screen '+JSON.stringify(r));
  console.log('     built in '+r.ms+' ms');
  r=await ev(()=>{const S=T.S();T.run(60*2,{my:-1});const a=S.walker.b.z;T.run(60,{mx:1});T.run(60*3,{my:-1});T.run(40,{mx:-1});T.run(60*3,{my:-1});return {a,x:S.walker.b.x,z:S.walker.b.z}});
  ok(r.a<-8&&r.z<-30,'the lane walks north past the well to the chapel '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.tp(0,-35);S.yaw=0;T.run(60*3,{my:-1});return {x:S.walker.b.x,z:S.walker.b.z}});
  ok(r.z<-43&&r.z>-45.5,'in through the chapel door, up the aisle to the altar '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.tp(0,-44,[0,-45.5]);const aim=S.aim?.kind;T.press();return {aim,sword:S.sword,hand:S.walker&&S.sword}});
  ok(r.aim==='sword'&&r.sword,'the sword on the altar can be taken '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.tp(-1.6,-38.6,[-2.2,-38.6]);const aim=S.aim?.kind;T.press();return {aim,bell:S.sim.bellT,t:S.sim.t}});
  ok(r.aim==='bell'&&r.bell>0,'the rope rings the bell '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.tp(-1.2,-6.5,[-2.4,-6.5]);const aim=S.aim?.kind;T.press();T.run(60,{});return {aim,lit:S.sim.lamps[0].lit}});
  ok(r.aim==='lamp'&&r.lit,'a street lamp lights '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();T.G.P.hp=3;for(let i=0;i<60*90&&!(S.sim.night&&['hunt','pound','circle'].includes(S.sim.th.st));i++){T.tp(0,-42);}return {t:S.sim.t,st:S.sim.th.st,indoors:S.sim.folks.filter(f=>f.st==='in').length}});
  ok(r.t>80&&r.t<95&&r.indoors===7,'the sun goes down and something comes; everyone is indoors '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S(),masks=[];for(let i=0;i<60*120&&S.sim.th.st!=='dead'&&T.G.state==='room';i+=1){
    const th=S.sim.th;T.G.P.hp=3;
    if(['away','flee','none','emerge'].includes(th.st)){T.tp(0,-24);continue}
    const sx=Math.cos(th.f),sz=-Math.sin(th.f);   // beside it
    T.tp(th.x+sx*1.6,th.z+sz*1.6,[th.x,th.z]);S.pitch=masks.length%2?-0.4:0;
    if(i%40===0)T.run(1,{alternate:1});
    if(masks.at(-1)!==th.mask)masks.push(th.mask);
  }masks.push(S.sim.th.mask);return {masks:[...new Set(masks)],st:S.sim.th.st,mob:S.sim.th.st}});
  ok(r.st==='dead'&&r.masks.length===5&&r.masks.at(-1)===0,'four cuts, one limb each, and it is dead '+JSON.stringify(r));
  r=await ev(()=>{const S=T.S();for(let i=0;i<60*16;i++)T.run(1,{});const q=S.snap();S.apply(q);return {cheer:S.sim.folks.filter(f=>f.st==='cheer').length,dead:q.dead,len:JSON.stringify(q).length,sword:q.sword}});
  ok(r.cheer===7&&r.dead===1&&r.sword===1,'dawn: seven cheer, and a watcher snapshot applies '+JSON.stringify(r));
  r=await ev(()=>{const G=T.G,S=T.S();G.P.hp=2;const gems=G.R.gems;T.tp(0,1.5,[0,6]);T.run(60*2,{my:-1});return {state:G.state,got:G.R.gems-gems,hp:G.P.hp,a:!!G.ACH.hamlet,all:!!G.ACH.hamletAll,hud:document.getElementById('roomHud').textContent}});
  ok(r.state==='play'&&r.got===20&&r.hp===3&&r.a&&r.all&&!r.hud,'home through the gate: 20 gems, a heart and both achievements '+JSON.stringify(r));
  r=await ev(()=>{const G=T.G;G.previewRoom('hamlet',8);const S=T.S();S.yaw=Math.PI;T.run(60*2,{my:-1});return {state:G.state,dead:!document.getElementById('dead')?.classList.contains('hidden')}});
  ok(r.state==='play'&&!r.dead,'walking straight back out is only leaving '+JSON.stringify(r));
  r=await ev(()=>{const G=T.G;G.previewRoom('hamlet',11);const S=T.S();G.P.hp=1;G.P.ward=0;for(let i=0;i<60*120&&G.state==='room';i++){const th=S.sim.th;if(th.st!=='none'&&th.st!=='away')T.tp(th.x+Math.sin(th.f)*1.3,th.z+Math.cos(th.f)*1.3,[th.x,th.z]);else T.run(1,{})}return {state:G.state}});
  ok(r.state!=='room','standing in front of it is fatal '+JSON.stringify(r));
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
  async function until(label,condition,tries=200){
    for(let i=0;i<tries;i++){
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
    for(let i=0;i<600;i++)if(__game.genFloor('HAM'+i,1).sdoors.some(d=>d.kind==='hamlet')){seed.value='HAM'+i;break}
    document.getElementById('liftDestination').requestSubmit()});
  ok(await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both players reach floor 1');
  await host.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}
    const door=g.F.sdoors.find(d=>d.kind==='hamlet');
    Object.assign(g.P,{x:door.tx+.5,z:door.ty+.5,yaw:Math.atan2(door.dz,door.dx)});
    g.onTileChange();tick(1);g.sdoorOpen(door);
  });
  await host.evaluate(()=>document.getElementById('doorPartyInvite').click());
  await guest.locator('#doorPartyJoin').click();
  ok(await until('both inside',g=>g.state==='room'&&g.ROOMS.kind==='hamlet'),'both are in the village');
  await Promise.all(pages.map(p=>p.evaluate(()=>{
    window.walk=(x,z,fx,fz)=>{const S=__game.ROOMS.state();Object.assign(S.walker.b,{x,z,y:0,vx:0,vz:0,vy:0});S.yaw=Math.atan2(fx-x,-(fz-z));tick(2)};
    window.press=()=>{const G=__game;tick(1);G.keys.KeyE=true;tick(2);G.keys.KeyE=false;tick(2)};
    delete __game.ACH.hamlet;delete __game.ACH.hamletAll;
  })));
  for(let i=0;i<10;i++){await Promise.all(pages.map(p=>p.evaluate(()=>tick(8))));await new Promise(s=>setTimeout(s,60))}
  await guest.evaluate(()=>{walk(-1.2,-6.5,-2.4,-6.5);tick(12);press()});
  ok(await until('lamp',g=>g.ROOMS.state().sim.lamps[0].lit),'the guest lights a lamp and both see it');
  await guest.evaluate(()=>{walk(-1.6,-38.6,-2.2,-38.6);tick(20);press()});
  ok(await until('bell',g=>g.ROOMS.state().sim.bellT>0),'the guest rings the bell and both hear it');
  // skip to night on the lead
  await guest.evaluate(()=>walk(0,-42,0,-45));
  await host.evaluate(()=>{walk(0,-42.5,0,-45);const s=__game.ROOMS.state().sim;s.t=79.5;tick(120)});
  ok(await until('night',g=>g.ROOMS.state().sim.night),'night falls for both');
  await host.evaluate(()=>{const S=__game.ROOMS.state();S.sword=true});
  await guest.evaluate(()=>{const S=__game.ROOMS.state();S.sword=true});
  // the guest makes the first cut; the host validates it by the guest's reported pose
  let cut=false;
  for(let i=0;i<80&&!cut;i++){
    const th=await host.evaluate(()=>{const s=__game.ROOMS.state().sim;Object.assign(s.th,{x:0,z:-12,f:0,st:'recover',t:0,atk:1});__game.P.hp=3;tick(3);return {mask:s.th.mask}});
    if(th.mask!==15){cut=true;break}
    await guest.evaluate(()=>{__game.P.hp=3;walk(0,-10,0,-12);tick(3);__game.keys.KeyQ=true;tick(3);__game.keys.KeyQ=false;tick(8)});
    await new Promise(s=>setTimeout(s,40));
  }
  ok(cut,'the guest cuts a limb off on the lead\'s village');
  ok(await until('mask',g=>g.ROOMS.state().sim.th.mask!==15),'and both see it gone');
  for(let i=0;i<200;i++){
    const st=await host.evaluate(()=>{const s=__game.ROOMS.state().sim;__game.P.hp=3;if(s.th.st!=='dead'){Object.assign(s.th,{x:0,z:-12,f:0,st:'recover',t:0,atk:1});walk(0,-10.2,0,-12);__game.keys.KeyQ=true;tick(4);__game.keys.KeyQ=false;tick(16)}return s.th.st});
    if(st==='dead')break;
  }
  ok(await until('dead',g=>g.ROOMS.state().sim.th.st==='dead'),'the thing dies for both');
  await host.evaluate(()=>{__game.ROOMS.state().sim.t+=12;tick(8)});
  for(let i=0;i<10;i++){await Promise.all(pages.map(p=>p.evaluate(()=>tick(8))));await new Promise(s=>setTimeout(s,60))}
  await guest.evaluate(()=>{walk(0,2.6,0,6);const S=__game.ROOMS.state();__game.keys.KeyW=true;tick(30);__game.keys.KeyW=false;tick(4)});
  pages.splice(1,1);
  ok(await until('guest home',()=>true)&&await guest.evaluate(()=>__game.state==='play'&&!!__game.ACH.hamlet&&!!__game.ACH.hamletAll),'the guest goes home with both achievements');
  await host.evaluate(()=>{walk(0,2.6,0,6);__game.keys.KeyW=true;tick(30);__game.keys.KeyW=false;tick(4)});
  ok(await host.evaluate(()=>__game.state==='play'&&!!__game.ACH.hamlet&&!!__game.ACH.hamletAll),'and so does the host');
  ok(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close?.()}
if(fails){console.log(fails+' failed');process.exit(1)}
console.log('little village ok');process.exit(0);
