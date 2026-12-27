// node tools/show_room_test.mjs [solo|mp]   (needs a built index.html)
// The game show at the foot of the stairs, played in a real page: all of it to a win, the hammer and the lab's window, a loss that ends the run, and two friends on one team.
// The rules by themselves are tools/show_test.mjs.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
const only=process.argv[2];let fails=0;const ok=(v,what)=>{console.log((v?'ok   ':'FAIL ')+what);if(!v)fails++};
const {chromium}=createRequire(import.meta.url)('playwright'),server=await serve(fileURLToPath(new URL('../',import.meta.url))),browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),errors=[];
const init=()=>{
  localStorage.setItem('emberdeep.quality',JSON.stringify('low'));window.__norender=true;let q=[];window.requestAnimationFrame=fn=>{q.push(fn);return q.length};
  window.tick=(n=1,ms=32)=>{for(let i=0;i<n;i++){const now=(window.tc=(window.tc??performance.now())+ms),z=q;q=[];z.forEach(f=>f(now))}};window.see=()=>{window.__norender=false;tick(1);window.__norender=true};
  window.key=(code,down,k=code)=>document.body.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:k,bubbles:true}));window.tap=(c,k)=>{key(c,true,k);tick(1);key(c,false,k);tick(1)};
  window.atFoot=()=>{window.S=__game.ROOMS.state();S.karting.start(['me'],3,1);tick(4);S.karting.arrive();tick(20);S.below.finish();tick(3);S.below.put(0,2,-57.58,'foot');S.yaw=window.up=-S.below.parts().group.rotation.y;S.below.finishShow();tick(5);window.W=S.below.show();window.G=()=>W.G()};
  window.words=()=>document.getElementById('roomHud').textContent;window.goIn=n=>{for(let i=0;i<n&&!G()&&W.mode()!=='lobby';i++){key('KeyW',true);tick(1)}key('KeyW',false)};
};
const find=()=>{for(let i=0;i<900;i++)if(__game.genFloor('CN'+i,1).sdoors.some(d=>d.kind==='carnival'))return 'CN'+i;return ''},atDoor=()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}const d=g.F.sdoors.find(d=>d.kind==='carnival');Object.assign(g.P,{x:d.tx+.5,z:d.ty+.5,yaw:Math.atan2(d.dz,d.dx)});g.onTileChange();tick(1);g.sdoorOpen(d)};
const watch=p=>{p.on('pageerror',e=>{if(!/file:\/\//.test(e.message))errors.push(e.message)});p.on('console',m=>{if(/(Type|Reference|Range)Error/.test(m.text())&&errors.length<4)errors.push(m.text().slice(0,400))})};
/** Play the show from here to its end. good: how the misfortunes go. Everything that can be typed is typed. */
const playOut=async good=>{
  const {letters,answer}=await window.know,seen=new Set(),fates=new Set(),trials=new Set();let typed=0,spun=0,solved=0,n=0,wins=[];const was=()=>G()?.n;
  while(W.on()&&__game.state==='room'&&n++<90000){
    const g=G(),mine=g.side===1&&g.players[g.who]?.id===(S.myId||'me');seen.add(g.phase);if(g.fate>=0)fates.add(g.fate);wins=[...g.wins];
    if(g.phase==='intro'&&g.t>2.2)tap('KeyE');
    else if(mine&&g.phase==='turn'&&g.t>0.5){const l=letters(g);if(good&&l.length<=5&&l.length){tap('ArrowRight');tap('KeyE');solved++}else{tap('KeyE');spun++}}
    else if(mine&&g.phase==='guess'&&g.t>0.5){const l=letters(g),c=good?l[0]:[...'QZXJVKWBYGPFM'].find(c=>!g.used.includes(c)&&!l.includes(c))||l[0];tap('Key'+c,c.toLowerCase());typed++}
    else if(mine&&g.phase==='solve'&&g.t>0.5){for(const c of answer(g))tap('Key'+c,c.toLowerCase());tap('Enter','Enter')}
    else if(g.phase==='fate'&&W.trial()&&g.t>0.3){trials.add(g.fate);const T=W.trial();if(!T.won&&!T.lost)good?T.won=true:T.lost=true}
    else if(g.phase==='seat'&&W.seat()&&good){const q=W.seat().G;if(q.t>q.lead&&!q.done&&q.k>0.3)tap({l:'ArrowLeft',r:'ArrowRight',u:'ArrowUp',d:'ArrowDown',hit:'KeyE'}[q.list[q.i]])}
    tick(1,g.phase==='turn'||g.phase==='guess'?32:60);if(n%400===0)see();
  }
  return {seen:[...seen],fates:fates.size,trials:trials.size,typed,spun,solved,n,wins};
};
// the page itself does not hand out its rules, so the test brings its own copy of the phrases
import {PUZZLES,LETTERS} from '../src/show/puzzles.js';
const brief=[PUZZLES.map(p=>p[1]),LETTERS],teach=([P,L])=>{window.know=Promise.resolve({letters:g=>[...new Set(P[g.puzzle])].filter(c=>L.includes(c)&&!g.used.includes(c)),answer:g=>[...P[g.puzzle]].filter(c=>L.includes(c)&&!g.used.includes(c))})};
try{
  if(!only||only==='solo'){
    const page=await browser.newPage({viewport:{width:900,height:560}});watch(page);await page.addInitScript(init);const ev=(f,a)=>page.evaluate(f,a);
    await page.goto(server.url+'index.html?intro=0');await page.waitForFunction(()=>window.__game?.genFloor,null,{timeout:90000});await ev(teach,brief);
    const enter=async()=>{const seed=await ev(find);await ev(s=>{__game.startRun(s,1,true)},seed);for(let i=0;i<200;i++){if(await ev(()=>{tick(2);return __game.state==='play'}))break;await page.waitForTimeout(40)}await ev(atDoor);for(let i=0;i<200;i++){if(await ev(()=>{tick(2);return __game.state==='room'&&__game.ROOMS.kind==='carnival'}))return true;await page.waitForTimeout(30)}return false};
    ok(await enter(),'inside the carnival');
    let r=await ev(()=>{atFoot();const n=S.purse.tickets;S.walker.b.x;for(let i=0;i<40&&S.at!=='shutter';i++){key('KeyW',true);tick(1)}key('KeyW',false);const at=S.at,said=words();key('KeyW',true);tick(40);key('KeyW',false);const held=S.below.place();S.below.put(0,-0.4,-57.58,'foot');tick(2);tap('KeyE');tick(90);const open=W.open();goIn(200);tick(20);const start=[W.mode(),G()?.phase];tick(4);see();return {at,said,held,open,start,mode:__game.ROOMS.controlMode(),place:S.below.place(),amb:S.ambience,n,hammer:S.purse.hammer}});
    ok(r.at==='shutter'&&/Losers do not leave/.test(r.said)&&r.held==='foot'&&r.open===1&&r.start.join()==='show,intro'&&r.mode==='choice'&&r.amb==='below-show'&&!r.hammer,'the shutter says what is at stake, goes up, and the show starts as you walk in '+JSON.stringify(r));
    r=await ev(playOut,true);ok(['intro','title','turn','spin','guess','reveal','won','flip','fatespin','ready','score','end'].every(p=>r.seen.includes(p))&&r.typed>3&&r.spun>3&&(r.wins[1]>r.wins[0]||r.wins[0]+r.wins[1]<=10),'a whole show, won with the keyboard '+JSON.stringify(r));
    r=await ev(()=>{tick(20);see();const out={state:__game.state,t:S.purse.tickets,h:S.purse.hammer,saved:JSON.parse(localStorage.getItem('emberdeep.room.carnival')||'null')?.hammer,mode:__game.ROOMS.controlMode(),place:S.below.place(),open:W.open()};S.yaw=up+Math.PI;key('KeyW',true);tick(160);key('KeyW',false);out.foot=S.below.place();S.below.put(-3.6,3.4,-57.58,'foot');S.yaw=up-Math.PI/2;tick(3);out.at=S.at;tap('KeyE');tick(20);out.up=S.below.place();return out});
    ok(r.state==='room'&&r.t>100&&r.h===1&&r.mode==='walk'&&r.place==='stage'&&r.foot==='foot'&&r.at==='up'&&r.up==='car','the tickets and the hammer are yours, you walk out, and the elevator stops at the window '+JSON.stringify(r));
    r=await ev(()=>{S.yaw=up+Math.PI;S.pitch=0;S.below.put(17,3,0,'gallery');key('KeyW',true);tick(30);key('KeyW',false);const at=S.at,said=words(),hits=[];for(let i=0;i<4;i++){tap('KeyE');tick(20);hits.push(S.below.window().hits());see()}const broken=S.below.window().broken();key('KeyW',true);tick(24);key('KeyW',false);const place=S.below.place();S.yaw=up;key('KeyW',true);tick(70);key('KeyW',false);see();return {at,said,hits,broken,place,back:S.below.place(),y:S.walker.b.y-(S.below.world(0,0,0)[1])}});
    ok(r.at==='glass'&&/hammer/.test(r.said)&&r.hits.join()==='1,2,3,4'&&r.broken&&r.place==='lab'&&['gallery','car'].includes(r.back)&&Math.abs(r.y)<0.05,'four blows, and in over the sill and out again '+JSON.stringify(r));
    // and the other way it can go
    r=await ev(async()=>{S.below.leave();S.karting.climb();tick(3);atFoot();const h=S.purse.hammer;tick(2);S.below.put(0,-0.4,-57.58,'foot');tick(3);tap('KeyE');tick(90);goIn(200);tick(20);return {h,mode:W.mode(),phase:G()?.phase}});
    r=await ev(playOut,false);const end=await ev(()=>{tick(10);return {state:__game.state,title:document.getElementById('deadTitle').textContent,hp:__game.P.hp}});
    ok((r.wins[0]>r.wins[1]||r.trials>=3)&&end.hp===0&&/GOOD NIGHT/.test(end.title)&&end.state!=='room','losing is the end of the run '+JSON.stringify({...r,...end}));await page.close();
  }
  if(!only||only==='mp'){
    const context=await browser.newContext({viewport:{width:640,height:360}});await context.addInitScript(init);const pages=[];
    const open=async(q='')=>{const p=await context.newPage();pages.push(p);watch(p);await p.goto(server.url+'index.html?intro=0&net=local'+q);await p.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});await p.evaluate(teach,brief);return p};
    const until=async(label,cond,n=6)=>{for(let i=0;i<320;i++){const r=await Promise.all(pages.map(p=>p.evaluate(([s,n])=>{tick(n);return Function('return ('+s+')')()(__game)},[cond.toString(),n])));if(r.every(Boolean))return true;await new Promise(q=>setTimeout(q,40))}console.log('timed out: '+label);return false};
    const both=f=>Promise.all(pages.map(p=>p.evaluate(f))),rest=async(k,n=2)=>{for(let i=0;i<k;i++){await both(n===1?()=>tick(1):()=>tick(2));await new Promise(q=>setTimeout(q,20))}};
    const host=await open();await until('lobby',g=>g.hub.lobbyReady);const code=await host.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code}),guest=await open('&room='+code);await until('connect',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId));
    await both(()=>{__game.hub.place(0,-8.6,0,0);tick()});const seed=await host.evaluate(find);await host.evaluate(s=>{tap('KeyE');document.getElementById('seedIn').value=s;document.getElementById('liftDestination').requestSubmit()},seed);
    await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1));await host.evaluate(atDoor);await host.evaluate(()=>tick(60));
    await host.evaluate(()=>document.getElementById('doorPartyInvite').click());await guest.locator('#doorPartyJoin').click();ok(await until('inside',g=>g.state==='room'&&g.ROOMS.kind==='carnival'),'two friends inside');
    await both(()=>atFoot());await rest(12);await host.evaluate(()=>{S.below.put(0,-0.4,-57.58,'foot');tick(3);tap('KeyE');tick(90);goIn(200)});await rest(12);
    let v=await guest.evaluate(()=>[W.mode(),W.open()>0,W.joined.size]);ok(v[0]===''&&v[1]&&v[2]===1,'a friend walks in first, and the shutter is open for the other '+JSON.stringify(v));
    await guest.evaluate(()=>{S.below.put(0,-0.4,-57.58,'foot');tick(90);goIn(200)});await rest(10);v=await both(()=>[W.mode(),W.joined.size,words()]);ok(v.every(q=>q[0]==='lobby'&&q[1]===2)&&/starts in/.test(v[0][2]),'both wait on the stage '+JSON.stringify(v));
    await both(()=>{for(let i=0;i<30&&W.mode()==='lobby';i++)tap('KeyE')});ok(await until('on air',()=>W.on()&&G()?.players.length===2,2),'the show starts for both of them');
    await both(()=>{window.see()});for(let i=0;i<30&&!(await both(()=>G().phase!=='intro')).every(Boolean);i++){await both(()=>{if(G().phase==='intro')tap('KeyE');tick(4)});await new Promise(q=>setTimeout(q,20))}
    // play it a little: each does what is theirs to do, and both see the same
    const me=await both(()=>G().players.findIndex(p=>W.leads()?p.id===[...W.joined.keys()].sort()[0]:p.id===[...W.joined.keys()].sort()[1])),acted=[0,0],same=[],spread=[];
    for(let i=0;i<900&&!(acted[0]&&acted[1]);i++){const q=await both(async()=>{const {letters}=await know;const g=G(),i=W.leads()?0:1;let did=false;if(g.side===1&&g.who===i){if(g.phase==='turn'&&g.t>0.4){tap('KeyE')}else if(g.phase==='guess'&&g.t>0.4){const l=letters(g),c=[...'QZXJVKWBYGP'].find(c=>!g.used.includes(c)&&!l.includes(c))||l[0];tap('Key'+c,c.toLowerCase());did=true}}else if(g.phase==='fate'&&W.trial()&&!W.trial().won)W.trial().won=true;tick(4,40);return {did,i,s:[g.round,g.phase,g.used,g.k].join('|'),lead:W.leads()}});q.forEach(r=>{if(r.did)acted[r.i]++});same.push(q[0].s===q[1].s);spread.push(q.filter(r=>r.lead).length);await new Promise(q=>setTimeout(q,10))}
    ok(acted[0]&&acted[1]&&same.filter(Boolean).length>same.length*0.6&&spread.every(n=>n===1),'one leads, both play, and both see the same show '+JSON.stringify({acted,same:same.filter(Boolean).length+' of '+same.length}));
    // a misfortune: they are out there together
    await both(()=>{if(W.leads()){W.test.set({winner:0,lost:[],saved:[]});W.test.begin(1)}tick(1)});await until('fate',()=>G().phase==='fate'&&!!W.trial(),1);await rest(10,1);v=await both(()=>{see();const a=__game.ROOMS.peerAvatars()[0],b=S.walker.b;return {seen:!!a?.visible,gap:a?Math.hypot(a.position.x-b.x,a.position.z-b.z):-1,hud:words().slice(0,16)}});
    ok(v.every(q=>q.seen&&q.gap>0.4&&q.gap<14),'on the floor you see each other '+JSON.stringify(v));await both(()=>{const T=W.trial();if(W.leads())T.won=true;else T.lost=true});ok(await until('result',()=>['result','score','title','turn'].includes(G().phase)),'each has a result of their own');v=await both(()=>G().players.map(p=>p.hearts).join());ok(v[0]===v[1]&&v[0]!=='3,3','and one of them a heart less '+v);
    // the lead's machine goes away: the show goes on
    const who=await both(()=>W.leads()),gone=pages[who.indexOf(true)],left=pages[who.indexOf(false)];if(gone===guest){await gone.evaluate(()=>__game.roomLeave());v=await left.evaluate(async()=>{for(let i=0;i<60;i++){tick(20);await new Promise(q=>setTimeout(q,200))}return {on:W.on(),lead:W.leads(),gone:G().players.filter(p=>p.gone).length}});ok(v.on&&v.lead&&v.gone===1,'if whoever leads leaves, the next one takes over '+JSON.stringify(v))}
    else{await guest.evaluate(()=>__game.roomLeave());v=await host.evaluate(async()=>{for(let i=0;i<60;i++){tick(20);await new Promise(q=>setTimeout(q,200))}return {on:W.on(),lead:W.leads(),gone:G().players.filter(p=>p.gone).length}});ok(v.on&&v.lead&&v.gone===1,'if a friend leaves, the show goes on without them '+JSON.stringify(v))}
    await context.close();
  }
  ok(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'show room ok');process.exit(fails?1:0);
