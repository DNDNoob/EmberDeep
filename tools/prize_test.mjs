// node tools/prize_test.mjs [rules|solo|mp]
// The carnival's prizes in the maze: the list and the pocket in node, then every prize used in a real run (lift and throw, pies, the cushion, the pig,
// the moon, dice at the wheel, the golden ticket, the goldfish's ten floors, the bag), the keepsakes at home, and two players seeing the same things.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {PRIZES,WEAR,normalizePocket,capOf,cleanWear,prizeDef} from '../src/prizes/index.js';

const only=process.argv[2];let fails=0;const ok=(v,what)=>{console.log((v?'ok   ':'FAIL ')+what);if(!v)fails++};
if(!only||only==='rules'){
  ok(PRIZES.length===21&&new Set(PRIZES.map(p=>p.id)).size===21&&PRIZES.every(p=>p.name&&p.cost>0&&p.line&&['use','wear','auto','home','gift'].includes(p.kind)),'twenty-one prizes, each with a price and a kind');
  ok(PRIZES.every((p,i)=>!i||p.cost>=PRIZES[i-1].cost)&&prizeDef('tonic').cost===1000,'cheapest first, and the tonic is 1000');
  const bits=Object.values(WEAR);ok(new Set(bits).size===bits.length&&bits.every(b=>(b&(b-1))===0),'one bit for each thing worn');
  const junk=normalizePocket({n:{candy:1e9,pig:-3,nose:'x',coat:1,__proto__:5,evil:4},on:{coat:1,nose:1,pig:1},fish:{water:NaN},quick:'coat'});
  ok(junk.n.candy===capOf(prizeDef('candy'))&&!junk.n.pig&&!junk.n.evil&&junk.on.coat===1&&!junk.on.nose&&junk.fish===null&&junk.quick==='','a pocket cleans up whatever was saved');
  ok(cleanWear(511)===511&&cleanWear(512)===0&&cleanWear('3')===0&&cleanWear(undefined)===0,'and so does what a friend claims to wear');
}
if(only!=='rules'){
const {chromium}=createRequire(import.meta.url)('playwright'),server=await serve(fileURLToPath(new URL('..',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),errors=[];
const init=save=>{
  localStorage.setItem('emberdeep.quality','"low"');for(const [k,v] of Object.entries(save))if(localStorage.getItem('emberdeep.'+k)===null)localStorage.setItem('emberdeep.'+k,JSON.stringify(v));
  let queue=[],clock=0;window.requestAnimationFrame=fn=>{queue.push(fn);return 0};const nextFrame=t=>{const q=queue;queue=[];for(const f of q)f(t)};window.__norender=true;
  window.tick=(n=1,ms=33)=>{for(let i=0;i<n;i++){if(window.__game?.GL)__game.GL.cd=1e9;nextFrame(clock=Math.max(clock+ms,performance.now()))}};   // no glitches in the middle of a test
  window.tap=code=>{for(const t of ['keydown','keyup']){document.dispatchEvent(new KeyboardEvent(t,{code,key:code,bubbles:true}));if(t==='keydown')tick(1)}};
  window.draw=()=>{window.__norender=false;tick(1);window.__norender=true};window.text=id=>document.getElementById(id)?.textContent||'';
  // a monster of your choosing, dazed, some way down the corridor you face
  window.open=()=>{const g=__game,P=g.P;let best=0,by=0;for(let a=0;a<4;a++){const y=a*Math.PI/2;let k=0;while(k<6&&g.F.g[Math.floor(P.z+Math.sin(y)*(k+.4))*g.F.W+Math.floor(P.x+Math.cos(y)*(k+.4))]===0)k+=.1;if(k>best){best=k;by=y}}P.yaw=by;P.pitch=0;P.vx=P.vz=0;return best};
  window.at=(s,d,st=9,hp=20)=>{const P=__game.P;Object.assign(s,{dead:false,down:0,x:P.x+Math.cos(P.yaw)*d,z:P.z+Math.sin(P.yaw)*d,stun:st,hp,hpMax:hp,pe:null,state:0,heldBy:null,fly:null});return s};
  window.away=()=>{for(const s of __game.F.shades){s.x=s.z=-99;s.down=1e9}};
};
const ALL={candy:2,cushion:3,fish:1,glow:1,pie:5,balloon:2,nose:1,buzzer:3,boater:1,popcorn:2,bear:1,dice:2,pig:1,mirror:1,pass:1,organ:1,golden:1,moon:1,coat:1},SAVE={up:{tonic:1},prizes:{n:ALL,bowl:1,quick:'pie'},wallet:500};
try{
  if(!only||only==='solo'){
    const p=await browser.newPage({viewport:{width:900,height:520}});p.on('pageerror',e=>{errors.push(e.message);console.log('     page error: '+e.stack.slice(0,500))});await p.addInitScript(init,SAVE);
    await p.goto(server.url+'index.html?intro=0');await p.waitForFunction(()=>window.__game?.startRun);const ev=(f,a)=>p.evaluate(f,a),play=async()=>{for(let i=0;i<500&&!await ev(()=>{tick(2);return __game.state==='play'});i++)await p.waitForTimeout(30)};
    let r=await ev(()=>{__game.startRun('PZ1',1)});await play();
    // the strongman
    r=await ev(()=>{const g=__game,P=g.P,s=window.S0=g.F.shades[0];away();const len=open();P.inv=999;at(s,1);tick(1);const say=text('prompt');tap('KeyE');const up=g.PZ.holding();tick(20);const moved=Math.hypot(s.x-P.x,s.z-P.z);const hurl=text('prompt');tap('KeyE');const fly=!!s.fly,hp0=s.hp;tick(40);return {len,say,up,moved,hurl,fly,hp0,hp:s.hp,d:Math.hypot(s.x-P.x,s.z-P.z),stun:s.stun,rest:g.PZ.L.rest}});
    ok(/lift it/.test(r.say)&&r.up&&r.moved<0.1&&/throw it/.test(r.hurl)&&r.fly&&r.hp0===20&&r.hp<=16&&r.d>1&&r.stun>1&&r.rest>8,'the tonic: E lifts a monster, E throws it, and it lands hurt and dazed '+JSON.stringify(r));
    r=await ev(()=>{const g=__game;away();g.PZ.L.rest=0;open();const a=at(S0,0.9),b=at(g.F.shades[1]||(g.F.shades.push({...S0}),g.F.shades.at(-1)),2);tick(1);tap('KeyE');tap('KeyE');tick(40);return {a:a.hp,b:b.hp,stun:b.stun,ach:!!g.ACH.strike}});
    ok(r.b<20&&r.stun>0.5&&r.ach,'throwing one into another is a strike '+JSON.stringify(r));
    r=await ev(()=>{const g=__game;away();g.PZ.L.rest=0;at(S0,1);tick(1);tap('KeyE');const up=g.PZ.holding();tick(230);const loose=!g.PZ.holding();g.PZ.L.rest=0;at(S0,1);S0.type=6;S0.role='main';const boss=!!g.PZ.reach();S0.type=0;return {up,loose,boss}});
    ok(r.up&&r.loose&&!r.boss,'it wriggles loose in the end, and nobody lifts a boss '+JSON.stringify(r));
    // pie, cushion, candy
    r=await ev(()=>{const g=__game;away();open();at(S0,2,0.01);S0.calm=99;g.PZ.S.quick='pie';tap('KeyK');let n=0;while(!g.PZ.L.faces.size&&n++<60)tick(1);return {left:g.PZ.count('pie'),face:g.PZ.L.faces.size,stun:S0.stun}});
    ok(r.left===4&&r.face===1&&r.stun>4,'K throws a pie, and it sticks '+JSON.stringify(r));
    r=await ev(()=>{const g=__game,P=g.P;away();const len=open();at(S0,Math.min(5,len-0.3),0);P.x+=0;g.PZ.use('cushion');const c={x:P.x,z:P.z},d0=Math.hypot(S0.x-c.x,S0.z-c.z);P.inv=999;tick(40);const x=P.x;tick(110);return {d0,d1:Math.hypot(S0.x-c.x,S0.z-c.z),hp:P.hp,left:g.PZ.count('cushion')}});
    ok(r.d1<0.7&&r.d1<r.d0-1&&r.left===2,'a monster has to come and look at the cushion '+JSON.stringify(r));
    r=await ev(()=>{const g=__game,P=g.P;away();P.stam=5;P.winded=true;const did=g.PZ.use('candy');tick(3);const a=P.stam,w=P.winded;P.stam=100;tick(200);const waste=g.PZ.use('candy');return {did,a,w,waste,left:g.PZ.count('candy')}});
    ok(r.did&&r.a===100&&!r.w&&!r.waste&&r.left===1,'cotton candy gives you your breath, and is not wasted on a full one '+JSON.stringify(r));
    // the passive ones
    r=await ev(()=>{const g=__game,P=g.P;away();open();at(S0,0.6,0);P.inv=0;const hp=P.hp;g.hurt(S0);const a=P.hp,n=g.PZ.count('buzzer'),st=S0.stun;P.inv=0;away();g.hurt(null);const b=P.hp;P.hp=3;return {hp,a,b,n,st,water:g.PZ.S.fish?.water}});
    ok(r.a===r.hp&&r.n===2&&r.st>=4&&r.b===r.hp-1&&r.water<0.7,'the joy buzzer takes a grab, not a fall, and a real blow spills the goldfish '+JSON.stringify(r));
    r=await ev(()=>{const g=__game,P=g.P;P.inv=0;P.y=0;g.PZ.wear('balloon');const on=g.PZ.on('balloon'),up=g.PZ.spikes(),y=P.vy,left=g.PZ.count('balloon'),again=g.PZ.spikes();tick(40);return {on,up,y,left,again}});
    ok(r.on&&r.up&&r.y>3&&r.left===1&&!r.again,'the balloon lifts you over spikes once, then pops '+JSON.stringify(r));
    r=await ev(()=>{const g=__game,P=g.P;P.grab={t:1.2,x:P.x+1,z:P.z};tick(2);const free=!P.grab,n=g.PZ.count('buzzer');return {free,n,st:g.state}});
    ok(r.free&&r.n===1&&r.st==='play','and the buzzer gets you out of the mimic\'s hands '+JSON.stringify(r));
    // lights, trail, mirror
    r=await ev(()=>{const g=__game,P=g.P;P.fuel=50;g.PZ.use('moon');const a=P.fuel;tick(60);const near=P.fuel;g.PZ.use('moon');tick(60);const out={a,near,far:P.fuel,moons:g.PZ.L.moons.size};P.fuel=100;return out});
    ok(Math.abs(r.near-r.a)<0.05&&r.far<r.near-1&&r.moons===0,'a torch does not burn beside the piece of the moon '+JSON.stringify(r));
    r=await ev(()=>{const g=__game,P=g.P;g.PZ.use('popcorn');const twice=g.PZ.use('popcorn');open();const x=P.x,z=P.z;for(let i=0;i<24;i++){P.x+=Math.cos(P.yaw)*0.1;P.z+=Math.sin(P.yaw)*0.1;tick(1)}const n=g.F.corn.length;draw();P.x=x;P.z=z;g.PZ.use('mirror');const up=g.PZ.mirror();draw();draw();const err=g.renderer.getRenderTarget()===null&&g.renderer.autoClear;g.PZ.use('mirror');return {n,twice,up,err,left:g.PZ.count('popcorn')}});
    ok(r.n>=4&&!r.twice&&r.left===1&&r.up&&r.err,'popcorn falls behind you; the mirror goes up and leaves the renderer as it was '+JSON.stringify(r));
    // the pig
    r=await ev(()=>{const g=__game,P=g.P;away();g.PZ.wear('pig');tick(5);open();const it={type:'gem',x:P.x+Math.cos(P.yaw)*2.5,z:P.z+Math.sin(P.yaw)*2.5,tx:0,ty:0,got:false,ph:0,loc:true};for(const q of g.F.items)if(q.type==='gem')q.got=true;g.F.items.push(it);const w=g.wallet;let n=0;while(!it.got&&n++<900)tick(1);const gain=g.wallet-w;tick(200);const pig=[...g.PZ.L.pets.values()][0];return {got:it.got,n,gain,back:Math.hypot(pig.x-P.x,pig.z-P.z)}});
    ok(r.got&&r.gain>=1&&r.back<1.6,'the pig fetches a gem and comes back '+JSON.stringify(r));
    // dice at the wheel
    r=await ev(()=>{const g=__game,P=g.P,w=g.F.safe?.wheel;if(!w)return {none:true};P.x=w.x+w.nx*0.9;P.z=w.z+w.nz*0.9;g.onTileChange();tick(2);const idle=g.PZ.press();g.wofSpinStart?.();const first=g.wof.plan?.to;tick(30);const ask=text('prompt');tap('KeyK');const second=g.wof.plan?.to,left=g.PZ.count('dice');let n=0;while(!g.wof.done&&n++<1400)tick(1);return {first,second,ask,left,done:g.wof.done,n}});
    if(!r.none)ok(r.first!==r.second&&/dice/.test(r.ask)&&r.left===1&&r.done,'loaded dice turn the wheel again before it lands '+JSON.stringify(r));else console.log('     (no wheel on this floor)');
    r=await ev(()=>{__game.startRun('PZ7',1)});await play();
    // golden ticket
    r=await ev(()=>{const g=__game;away();const before=g.F.sdoors.map(d=>d.kind);let n=g.PZ.count('golden');const did=g.PZ.use('golden'),D=g.F.sdoors.find(d=>d.golden);if(!D)return {before,did,n,now:g.PZ.count('golden')};Object.assign(g.P,{x:D.tx+.5,z:D.ty+.5,yaw:Math.atan2(D.dz,D.dx),inv:999});g.onTileChange();draw();g.sdoorOpen(D);return {before,did,kind:D.kind,look:D.look,now:g.PZ.count('golden')}});
    if(r.before.length){for(let i=0;i<200&&!await ev(()=>{tick(3);return __game.state==='room'&&__game.ROOMS.kind==='carnival'});i++)await p.waitForTimeout(30);
      ok(r.did&&r.kind==='carnival'&&r.now===0&&await ev(()=>__game.ROOMS.kind==='carnival'),'the golden ticket stripes the nearest door, and it leads to the carnival '+JSON.stringify(r));
      r=await ev(()=>{tick(30);const S=__game.ROOMS.state(),c=S.purse.coins;__game.PZ.wear('coat');const w=S.crowd.clowns.find(c=>c.lane===undefined);S.put(w.x+1.5,w.z+2,0);tick(20);return {c,boss:S.crowd.people.filter(p=>p.boss&&p.clown).length}});
      ok(r.c===1&&r.boss>=1,'the season pass is good for a coin, and clowns bow to the coat '+JSON.stringify(r));
      await ev(()=>{const S=__game.ROOMS.state();S.put(0,90,Math.PI);document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));tick(60);document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}))});await play();
    }else ok(!r.did&&r.now===r.n,'with no door on the floor the ticket is kept');
    // the bag
    r=await ev(()=>{const g=__game;tap('KeyI');const pics=document.querySelectorAll('#inv img').length;for(let i=0;i<3;i++)tap('ArrowDown');const cell=document.querySelector('#inv .f small')?.textContent;for(let i=0;i<3;i++)tap('ArrowRight');const nose=document.querySelector('#inv .f small')?.textContent,was=g.PZ.S.on;tap('Enter');const on=JSON.stringify(g.PZ.S.on),still=g.state;tap('KeyI');return {pics,cell,nose,on,still,closed:g.state}});
    ok(r.pics>=15&&r.cell==='Cotton candy'&&r.still==='talk'&&r.closed==='play'&&/glow/.test(r.on)===(r.nose==='Glow necklace'),'the bag shows them; arrows reach them and Enter puts one on '+JSON.stringify(r));
    // the goldfish: ten floors down
    r=await ev(()=>{const g=__game;g.PZ.S.fish={water:0.3,floors:0};g.PZ.wounded();const lost=g.PZ.S.fish===null&&!g.PZ.count('fish');g.PZ.S.bowl=false;g.PZ.give('fish');const t0=JSON.parse(localStorage.getItem('emberdeep.room.carnival')||'{}').tickets|0,d=g.R.depth;for(let i=1;i<=10;i++){g.R.depth=d+i;g.PZ.floor('down');g.PZ.floor('down')}g.R.depth=d+11;g.PZ.floor('');g.R.depth=d;return {lost,bowl:g.PZ.S.bowl,fish:g.PZ.S.fish,won:(JSON.parse(localStorage.getItem('emberdeep.room.carnival')).tickets|0)-t0,ach:!!g.ACH.goldfish}});
    ok(r.lost&&r.bowl&&r.fish===null&&r.won===150&&r.ach,'three knocks lose the goldfish; ten floors win him a bowl and 150 tickets '+JSON.stringify(r));
    // the mallet, forged nowhere
    r=await ev(()=>{const g=__game,own=!!g.smith.own.mallet;const can=g.PZ.give('mallet'),again=g.PZ.give('mallet');away();open();at(S0=g.F.shades[0],0.8,0);g.smith.eq='mallet';g.W.cd=0;g.wAttack();return {own,can,again,hp:S0.hp,stun:S0.stun}});
    ok(!r.own&&r.can&&!r.again&&r.hp<20&&r.hp>17&&r.stun>=1.2,'the rubber mallet barely hurts and dazes '+JSON.stringify(r));
    r=await ev(()=>{__game.toTitle();tick(3);const h=__game.hub;return {st:__game.state}});for(let i=0;i<300&&!await ev(()=>{tick(3);return __game.hub.lobbyReady});i++)await p.waitForTimeout(30);
    r=await ev(()=>{const h=__game.hub;h.place(-10.95,-3.4,0,0);tick(3);h.interact();tick(3);const on=h.organPlaying;h.interact();return {on,off:h.organPlaying}});
    ok(r.on&&!r.off,'the band organ plays in the lobby and stops when asked '+JSON.stringify(r));
    await p.close();
  }
  if(!only||only==='mp'){
    const context=await browser.newContext({viewport:{width:640,height:360}});await context.addInitScript(init,SAVE);const pages=[];
    const open2=async(q='')=>{const p=await context.newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.message));await p.goto(server.url+'index.html?intro=0&net=local'+q);await p.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});return p};
    const until=async(label,cond)=>{for(let i=0;i<260;i++){const r=await Promise.all(pages.map(p=>p.evaluate(s=>{tick(4);return Function('return ('+s+')')()(__game)},cond.toString())));if(r.every(Boolean))return true;await new Promise(q=>setTimeout(q,60))}console.log('     timed out: '+label);return false};
    const host=await open2();await until('lobby',g=>g.hub.lobbyReady);
    const code=await host.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code}),guest=await open2('&room='+code);
    await until('connect',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId));
    await Promise.all(pages.map(p=>p.evaluate(()=>{__game.hub.place(0,-8.6,0,0);tick()})));
    await host.evaluate(()=>{tap('KeyE');const seed=document.getElementById('seedIn');for(let i=0;i<900;i++)if(__game.genFloor('PM'+i,1).sdoors.filter(d=>d.kind!=='carnival').length>1){seed.value='PM'+i;break}document.getElementById('liftDestination').requestSubmit()});
    ok(await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both players reach floor 1');
    await Promise.all(pages.map(p=>p.evaluate(()=>{__game.P.inv=9999;open()})));
    await guest.evaluate(()=>{const g=__game;for(const id of ['nose','coat','glow','pig'])g.PZ.wear(id)});
    ok(await until('worn',g=>g.MP.guest||([...g.MP.peers.values()][0].wear&77)===77),'a friend\'s nose, coat, necklace and pig are seen');
    ok(await until('pig',g=>g.PZ.L.pets.size===1),'and the pig trots along on both screens');
    // the guest lifts a monster the host runs
    await host.evaluate(()=>{const g=__game,p=[...g.MP.peers.values()][0];away();const s=g.F.shades[0];Object.assign(s,{down:0,dead:false,x:p.x+Math.cos(p.yaw),z:p.z+Math.sin(p.yaw),stun:20,hp:20,hpMax:20,state:0,pe:null})});
    ok(await until('near',g=>g.MP.host||!!g.PZ.reach()),'the guest can reach it');
    await guest.evaluate(()=>{tap('KeyE')});
    ok(await until('held',g=>!!g.F.shades[0].heldBy),'everyone sees who is holding it');
    await guest.evaluate(()=>{tap('KeyE')});
    ok(await until('thrown',g=>!g.F.shades[0].heldBy&&!g.F.shades[0].fly&&(g.MP.guest||g.F.shades[0].hp<=16)),'a guest\'s throw hurts it on the host '+await host.evaluate(()=>__game.F.shades[0].hp));
    await guest.evaluate(()=>{const g=__game;g.PZ.use('moon');g.PZ.use('cushion')});
    ok(await until('moon',g=>g.PZ.L.moons.size===1&&g.PZ.L.toots.length===1),'the moon and the cushion are there for both');
    await host.evaluate(()=>{const g=__game,p=[...g.MP.peers.values()][0];g.P.x=p.x-Math.cos(p.yaw)*0;g.P.z=p.z;g.P.yaw=p.yaw});await until('settle',g=>true);await until('settle',g=>true);
    const hit=await host.evaluate(()=>{const g=__game,p=[...g.MP.peers.values()][0],P=g.P;const back=[0,1,2,3].map(i=>i*Math.PI/2).find(a=>!g.F.g[Math.floor(P.z+Math.sin(a)*1.1)*g.F.W+Math.floor(P.x+Math.cos(a)*1.1)]);P.x+=Math.cos(back)*1.1;P.z+=Math.sin(back)*1.1;P.yaw=Math.atan2(p.rz-P.z,p.rx-P.x);P.pitch=0;const n=g.PZ.count('pie');g.PZ.use('pie');tick(30);return [n,g.PZ.count('pie')]});
    ok(hit[1]===hit[0]-1&&await until('cream',g=>g.MP.host||/pie/i.test(text('toast'))),'a pie in a friend\'s face lands on their screen '+hit);
    await guest.evaluate(()=>{__game.PZ.use('golden')});
    ok(await until('golden',g=>g.F.sdoors.some(d=>d.golden&&d.kind==='carnival')),'a golden ticket changes the door for both');
    const same=await Promise.all(pages.map(p=>p.evaluate(()=>__game.F.sdoors.findIndex(d=>d.golden))));ok(same[0]===same[1],'the same door '+same);
    await context.close();
  }
  ok(!errors.length,'no page errors '+errors.slice(0,4).join(' | '));
}finally{await browser.close();server.close()}
}
console.log(fails?fails+' FAILED':'prizes ok');process.exit(fails?1:0);
