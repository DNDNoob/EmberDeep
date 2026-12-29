// node tools/archive_party_test.mjs [index.html]
// Door Archive rooms in a shared game (three real pages over the local BroadcastChannel transport, ?net=local): the host walks in through an exhibit and
// friends follow by the same one; turns, wins and losses, a guest who opens a room while the host stays in the lobby, the keeper leaving first, two who
// press at once, a room that is still a "?" for the one who follows, and a visit alone. Everybody comes back to the same lobby, still in the game.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let fails=0;
const check=(ok,what)=>{console.log((ok?'ok   ':'FAIL ')+what);if(!ok)fails++};
const entry=seed=>({seed,depth:3});
try{
  const context=await browser.newContext({viewport:{width:420,height:280}});
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');window.__norender=true;
    window.requestAnimationFrame=fn=>{window.nextFrame=fn};
    window.tick=(n=12)=>{for(let i=0;i<n;i++)nextFrame(window.testClock=Math.max((window.testClock??0)+32,performance.now()))};
  });
  const pages=[],errors=[];
  async function open(query,found){
    const page=await context.newPage();pages.push(page);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(m.text())});
    // the pages share one browser storage, so each is told what it has discovered as it loads
    await page.addInitScript(doors=>localStorage.setItem('emberdeep.archive.doors',JSON.stringify(doors)),found);
    await page.goto(server.url+(process.argv[2]||'index.html')+'?intro=0&net=local'+query);
    await page.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
    return page;
  }
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function until(label,condition,which=pages,n=500){
    for(let i=0;i<n;i++){
      const ready=await Promise.all(which.map(page=>page.evaluate(source=>{tick(4);return Function(`return (${source})`)()(__game)},condition.toString())));
      if(ready.every(Boolean))return true;
      // everybody's page keeps running, as it would
      await Promise.all(pages.filter(p=>!which.includes(p)).map(p=>p.evaluate(()=>tick(2))));
      await sleep(30);
    }
    console.log('timed out: '+label+' '+JSON.stringify(await Promise.all(pages.map(p=>p.evaluate(()=>({state:__game.state,loading:!!document.getElementById('loading')&&!document.getElementById('loading').hidden,kind:__game.ROOMS.kind,
      visit:__game.doorVisit&&{lead:__game.doorVisit.isLead,members:[...__game.doorVisit.members.keys()]},party:__game.archiveRun?.party&&{...__game.archiveRun.party,join:!!__game.archiveRun.party.join}}))))));
    return false;
  }
  const run=(page,fn,arg)=>page.evaluate(fn,arg);
  const enter=(page,id,data)=>run(page,([id,data])=>__game.startArchive('doors',id,data||undefined),[id,data]);
  const leave=page=>run(page,()=>{document.getElementById('archiveBack').click();tick(2)});
  const inside=g=>g.state==='room'&&g.ROOMS.active&&document.getElementById('loading').hidden;
  const home=g=>g.state==='title'&&!g.archiveRun&&!g.ROOMS.active&&!g.doorVisit&&g.MP.on;
  const allHome=()=>until('everybody home',g=>g.state==='title'&&!g.archiveRun&&!g.ROOMS.active&&!g.doorVisit&&g.MP.on&&g.MP.peers.size===2&&[...g.MP.peers.values()].every(p=>p.hub&&!p.visit));
  const visit=page=>run(page,()=>({seed:__game.archiveRun.party.seed,key:__game.archiveRun.party.key,keeper:__game.archiveRun.party.keeper,me:__game.MP.id,
    lead:__game.doorVisit.isLead,first:__game.doorVisit.first,members:[...__game.doorVisit.members.keys()]}));

  const found={kiln:entry(11)};
  const A=await open('',found);
  await until('A lobby',g=>g.hub.lobbyReady,[A]);
  const code=await run(A,()=>{document.getElementById('hostBtn').click();return __game.MP.code});
  const B=await open('&room='+code,{kiln:entry(21),mirror:entry(22)}),C=await open('&room='+code,{kiln:entry(31)});
  check(await until('all in the lobby',g=>g.hub.lobbyReady&&g.MP.peers.size===2&&(g.MP.host||g.MP.hostId)&&[...g.MP.peers.values()].every(p=>p.hub)),'three players share a lobby');
  const [idA,idB,idC]=await Promise.all([A,B,C].map(p=>run(p,()=>__game.MP.id)));

  // through the exhibit itself: walk along the hall and press Use at everything until a room opens
  const walkUp=page=>run(page,()=>{
    const g=__game;
    for(let z=-9;z>-60;z-=.4)for(const yaw of [-.95,.95]){g.hub.place(-15.35,z,yaw,0);tick(1);g.hub.interact();if(g.archiveRun)return g.archiveRun.id}
    return null;
  });

  // ---- the kiln: one plays, the others watch, the turn passes ----
  check(await walkUp(A)==='kiln','the host presses Use at the exhibit in the Door Archive');
  check(await until('A in the kiln',inside,[A]),'the host opens an archive room in a shared game');
  check(await until('the lobby knows',g=>{const p=[...g.MP.peers.values()].find(p=>p.visit);return !!p&&!p.hub&&p.visit.in&&p.visit.keep},[B,C]),'the others in the lobby know, and see nobody left frozen at the door');
  await enter(B,'kiln',entry(21));
  check(await until('B in the kiln',inside,[B]),'a joined friend follows through the same door');
  check(await until('both know',g=>g.doorVisit?.members.size===2,[A,B]),'both are in one visit');
  let a=await visit(A),b=await visit(B);
  check(a.key===b.key&&b.seed===11&&b.keeper===idA&&a.lead&&!b.lead,'the friend is in the host\'s copy of the room, and the host plays first ('+JSON.stringify(b)+')');
  await run(A,()=>{__game.ROOMS.state().snap&&0});
  await run(A,()=>{const w=__game.ROOMS.state().walker;if(w)w.b.x+=.3});
  check(await until('poses',g=>[...g.doorVisit.poses.values()].some(e=>e.pose&&performance.now()-e.at<1500),[A,B]),'each sees where the other stands');
  check(await until('same board',g=>!!g.doorVisit.shared,[B]),'the friend watches the host\'s board');
  await run(A,()=>{document.getElementById('doorPartyPass').click();tick(2)});
  check(await until('turn passed to B',g=>g.doorVisit.lead!==undefined&&g.doorVisit.isLead===(!g.MP.host),[A,B]),'the turn passes to the friend');
  check(await run(A,()=>document.getElementById('doorPartyInvite').hidden),'no invite button for a floor nobody is on');
  check(await walkUp(C)==='kiln','so does somebody who comes in late');
  check(await until('C in the kiln',inside,[C])&&await until('three',g=>g.doorVisit?.members.size===3),'a third player comes in late');

  // ---- the keeper walks out first ----
  await leave(A);
  check(await until('A home',home,[A]),'the host goes back to the lobby and stays in the game');
  check(await until('B keeps it',g=>g.doorVisit?.members.size===2&&g.archiveRun.party.keeper===[...g.doorVisit.members.keys()][0],[B,C]),'the visit goes on without the host');
  b=await visit(B);const c=await visit(C);
  check(b.keeper===c.keeper&&b.keeper!==idA&&b.key===c.key&&b.lead!==c.lead,'one of the friends keeps it now, and one of them plays');
  await enter(A,'kiln',found.kiln);
  check(await until('A back in',inside,[A])&&await until('three again',g=>g.doorVisit?.members.size===3),'the host can come back into the same visit');
  a=await visit(A);check(a.key===b.key&&a.keeper===b.keeper,'it is still the same visit');
  await Promise.all(pages.map(leave));
  check(await allHome(),'everybody is back in the same lobby, and sees each other there');

  // ---- a guest opens a room; the host stays in the lobby, then follows into one they have never seen ----
  await enter(B,'mirror',entry(22));
  check(await until('B in the mirror room',inside,[B]),'a joined friend opens a room of their own while the host stays in the lobby');
  check(await run(A,()=>__game.state)==='title','the host is still in the lobby');
  check(await run(C,()=>{const was=__game.state;__game.startArchive('doors','theater',undefined);return was==='title'&&!__game.archiveRun}),'a room nobody is in stays shut for someone who has not found it');
  await enter(C,'mirror');
  check(await until('C follows',inside,[C])&&(await visit(C)).seed===22,'someone who has not found that room can follow a friend inside');
  await leave(B);await leave(C);check(await allHome(),'both come home');

  // ---- two at once ----
  await Promise.all([enter(B,'kiln',entry(21)),enter(C,'kiln',entry(31))]);
  check(await until('both in',g=>g.state==='room'&&g.ROOMS.active&&g.doorVisit?.members.size===2,[B,C]),'two who press together end up together');
  b=await visit(B);const c2=await visit(C);check(b.key===c2.key&&b.seed===c2.seed,'in the same copy');
  // the one keeping the visit loses the connection
  const [keeper,other]=b.keeper===idB?[B,C]:[C,B];
  await run(keeper,()=>{__game.toTitle();tick(2)});
  check(await until('the other stays',g=>g.state==='room'&&g.doorVisit?.isLead&&g.archiveRun.party.keeper===g.MP.id,[other]),'the one left behind plays on');
  await leave(other);check(await allHome(),'and comes home');

  // ---- a win keeps its prize, a loss costs nothing, for a party too ----
  const end=o=>run(A,o=>{const s=__game.ROOMS.state();s.apply({...__game.ROOMS.snap(),o,cl:o==='win'?4:0});tick(2)},o);   // the kiln, played to its end
  const spoils=()=>run(A,()=>(JSON.parse(localStorage.getItem('emberdeep.archiveSpoils')||'null')||{}).pick||0);
  for(const how of ['dead','win']){
    const before=await spoils();
    await enter(A,'kiln',found.kiln);await until('A in',inside,[A]);
    await enter(B,'kiln',entry(21));await until('B in',g=>g.state==='room'&&g.ROOMS.active&&g.doorVisit?.members.size===2,[A,B]);
    await end(how);
    check(await until(how,home,[A,B]),(how==='win'?'a win':'a loss')+' ends it for both, and brings them back to the lobby, still in the shared game');
    const gained=await spoils()-before;
    check(how==='win'?gained>0:gained===0,how==='win'?'with the room\'s prize put by for the next descent':'with nothing gained');
  }
  check(await allHome(),'all home');

  // ---- a run goes on without a visitor, and nothing from the floor reaches them ----
  await enter(C,'kiln',entry(31));await until('C in',inside,[C]);
  await run(A,()=>{__game.startRun('ARCHIVEPARTY',3,true);tick(4)});
  check(await until('A on a floor',g=>g.state==='play',[A]),'the host starts a run');
  await until('a while',g=>(g.waited=(g.waited||0)+1)>40,[A,C]);
  check(await until('C still inside',inside,[C]),'a visitor stays in the room');
  await leave(C);
  check(await until('C home',home,[C])&&await run(C,()=>!!__game.MP.run),'and finds the run waiting at the lift afterwards');
  for(const page of pages)await run(page,()=>{__game.toTitle();tick(2)});

  // ---- alone, as before ----
  const S=await context.newPage();S.on('pageerror',e=>errors.push(e.message));
  await S.goto(server.url+(process.argv[2]||'index.html')+'?intro=0');await S.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
  await until('S lobby',g=>g.hub.lobbyReady,[S]);
  await enter(S,'kiln',found.kiln);
  check(await until('S in',inside,[S])&&await run(S,()=>!__game.doorVisit&&!__game.archiveRun.party),'a visit alone opens as it always did');
  await leave(S);check(await until('S home',g=>g.state==='title'&&!g.archiveRun,[S]),'and ends as it always did');
  check(!errors.length,'no page errors '+[...new Set(errors)].slice(0,4).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'all passed');
process.exit(fails?1:0);
