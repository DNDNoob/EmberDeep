import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.LIFT_BROWSER,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const context=await browser.newContext({viewport:{width:1280,height:850}});
  await context.route('http://localhost/index.html*',async r=>r.fulfill({body:await readFile(new URL('../index.html',import.meta.url)),contentType:'text/html'}));
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');
    window.__norender=true;
    const frames=[];
    window.requestAnimationFrame=fn=>frames.push(fn);
    window.tick=()=>{
      for(let i=0;i<5;i++){
        window.testClock=Math.max(window.testClock||0,performance.now())+32;
        for(const fn of frames.splice(0))fn(window.testClock);
      }
    };
    window.press=code=>{window.dispatchEvent(new KeyboardEvent('keydown',{code}));window.dispatchEvent(new KeyboardEvent('keyup',{code}))};
    window.place=(x,z)=>{
      const g=__game;Object.assign(g.P,{x,z,tx:-1,ty:-1,inv:100});g.onTileChange();
    };
    window.roomTicks=(n,input={})=>{
      for(let i=0;i<n&&__game.ROOMS.active;i++)__game.ROOMS.update(.032,{mx:0,my:0,lx:0,ly:0,...input});
    };
    window.positionKiln=()=>{
      const s=__game.ROOMS.state();
      Object.assign(s,{px:0,pz:-1.4,yaw:0,pitch:.18,started:true});roomTicks(5);
    };
    window.clearRow=()=>{
      const s=__game.ROOMS.state(),k=s.K;
      k.g.fill(0);k.g.fill(1,0,6);k.piece={x:6,y:0,c:[[0,0]],col:1};
      k.fallT=1;k.ashT=20;s.started=true;roomTicks(1);
    };
    window.playKiln=steps=>{
      const {K}=__game.ROOMS.state();
      for(const [rotations,shift] of steps){
        for(let i=0;i<rotations;i++)K.rotate();
        for(let i=0;i<Math.abs(shift);i++)K.move(Math.sign(shift));
        K.drop();
      }
    };
    window.phoneShow=()=>{if(document.querySelector('#phone').hidden)press('KeyO')};
    window.targetMastery=(id,overview=false)=>{
      const h=__game.hub;let button;
      h.scene.traverse(o=>{if(o.userData.entry?.masteryAction&&o.userData.entry.id===id)button=o});
      if(!button)throw Error('Missing mastery plaque '+id);
      const point=button.getWorldPosition(button.position.clone()),x=-15.35,z=point.z+(overview?3.1:1.5);
      if(overview)point.y=1.5;
      h.place(x,z,Math.atan2(point.x-x,z-point.z),Math.atan2(point.y-1.6,Math.hypot(point.x-x,point.z-z)));tick();
    };
  });
  const errors=[],pages=[];
  async function open(suffix=''){
    const page=await context.newPage();pages.push(page);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://localhost/index.html?intro=0&net=local'+suffix);
    await page.waitForFunction(()=>window.__game);
    return page;
  }
  async function until(label,fn,attempts=180){
    for(let i=0;i<attempts;i++){
      const all=await Promise.all(pages.map(page=>page.evaluate(src=>{
        tick();return Function('return ('+src+')')()(__game);
      },String(fn))));
      if(all.every(Boolean))return;
      if(errors.length)throw Error(errors.join('\n'));
      await new Promise(r=>setTimeout(r,40));
    }
    const info=await Promise.all(pages.map(page=>page.evaluate(()=>[__game.state,__game.ROOMS.kind,
      document.querySelector('#toast').textContent,document.querySelector('#fieldworkStatus').textContent,
      document.querySelector('#fieldworkSteps').innerText])));
    throw Error(label+' missing '+JSON.stringify(info));
  }
  async function draw(page,name){
    if(!process.env.DOOR_FIELDWORK_SHOTS)return;
    await page.evaluate(()=>{
      if(__game.state==='title')__game.hubRender(0);
      else if(__game.state==='room')__game.ROOMS.render();
      else __game.render(__game.R.time);
    });
    await page.screenshot({path:resolve(process.env.DOOR_FIELDWORK_SHOTS,name+'.png')});
  }
  async function insertDoor(kind,visitors=pages){
    const door=await visitors[0].evaluate(kind=>{
      const {P,F}=__game;
      return {kind,x:P.x,z:P.z,tx:P.tx,ty:P.tz,ph:.5,i:F.sdoors.length};
    },kind);
    for(const page of visitors)await page.evaluate(d=>{__game.F.sdoors[d.i]=d;place(d.x,d.z)},door);
  }
  const host=await open();
  await until('lobby warm',g=>g.hub.lobbyReady);
  const code=await host.evaluate(()=>{__game.mpHost(3,'DOOR-FIELDWORK');return __game.MP.code});
  await until('host started',g=>g.state==='play');
  const guest=await open('&room='+code);
  await until('guest received run',g=>!g.MP.guest||!!g.MP.run);
  await guest.evaluate(()=>__game.mpJoinClick());
  await until('both in maze',g=>['play','pause'].includes(g.state));
  await host.evaluate(()=>__game.resume(false));
  await insertDoor('kiln');
  await until('presence near door',g=>[...g.MP.peers.values()].every(p=>p.run&&Math.hypot(p.x-g.P.x,p.z-g.P.z)<1));
  await host.evaluate(()=>__game.sdoorOpen(__game.F.sdoors.at(-1)));
  await until('host in kiln',g=>!g.MP.host||g.ROOMS.kind==='kiln');
  await host.evaluate(()=>document.querySelector('#doorPartyInvite').click());
  await until('guest invited',g=>g.MP.host||!document.querySelector('#doorPartyJoin').hidden);
  await guest.evaluate(()=>document.querySelector('#doorPartyJoin').click());
  await until('both in kiln',g=>g.ROOMS.kind==='kiln');
  await host.evaluate(()=>{positionKiln();__game.ROOMS.state().K.moved=9});
  await until('kiln board synced',g=>__game.ROOMS.state()?.K?.moved===9);
  await guest.evaluate(()=>{positionKiln();phoneShow();document.querySelector('#fieldworkPhoto').click();document.querySelector('#fieldworkRecord').click();press('KeyO')});
  await host.evaluate(()=>clearRow());
  await until('room report received',g=>g.ROOMS.state()?.K?.cleared===1);
  await guest.evaluate(()=>phoneShow());
  assert.match(await guest.locator('#fieldworkSteps').innerText(),/Active kiln board saved.*Recording needed/);
  await host.evaluate(()=>document.querySelector('#doorPartyPass').click());
  await until('handoff kept the kiln board',g=>g.ROOMS.state()?.K?.moved===9&&!document.querySelector('#doorPartyPass').hidden===g.MP.guest);
  await guest.evaluate(()=>clearRow());
  await until('recording saved',g=>g.MP.host||document.querySelector('#fieldworkSteps').innerText.includes('Row burning saved'));
  await draw(guest,'glass-kiln-fieldwork');
  await guest.evaluate(()=>{clearRow();clearRow();roomTicks(74)});
  await until('team returned',g=>g.state==='play');
  const late=await open('&room='+code);
  await until('late guest received fieldwork',g=>g.state!=='title'||g.MP.run?.fieldwork?.kiln?.recording===true);
  await late.evaluate(()=>__game.mpJoinClick());
  await until('late guest joined',g=>g.state==='play'&&document.querySelector('#loading').hidden&&!document.querySelector('#phoneOpen').hidden);
  await late.evaluate(()=>{phoneShow();document.querySelector('[data-phone-tab=fieldwork]').click()});
  assert.match(await late.locator('#fieldworkSteps').innerText(),/Row burning saved/);
  assert.match(await late.locator('#fieldworkSteps').innerText(),/Burn four rows and return to the maze\.\s*✓/);
  await late.close();pages.pop();
  await insertDoor('stillwood');
  await until('presence at Still Wood',g=>[...g.MP.peers.values()].filter(p=>p.run).some(p=>Math.hypot(p.x-g.P.x,p.z-g.P.z)<1));
  await host.evaluate(()=>{if(__game.state==='pause')__game.resume(false);__game.sdoorOpen(__game.F.sdoors.at(-1))});
  await until('host came to woods',g=>!g.MP.host||g.ROOMS.kind==='stillwood');
  await host.evaluate(()=>document.querySelector('#doorPartyInvite').click());
  await until('guest invited to woods',g=>g.MP.host||!document.querySelector('#doorPartyJoin').hidden);
  await guest.evaluate(()=>document.querySelector('#doorPartyJoin').click());
  await until('both in woods',g=>g.ROOMS.state()?.ready,1800);
  await host.evaluate(()=>{const s=__game.ROOMS.state();s.distance=305;roomTicks(8,{my:-1})});
  await until('pond shared',g=>g.ROOMS.state()?.ponds().length>0);
  await host.evaluate(()=>{
    const s=__game.ROOMS.state(),p=s.ponds()[0],z=p.z+p.r+1.2;
    Object.assign(s.WK.b,{x:p.x,z,y:s.G(p.x,z),vx:0,vz:0});
    Object.assign(s,{yaw:0,pitch:-.5});roomTicks(5);phoneShow();
    document.querySelector('#fieldworkPhoto').click();
  });
  await guest.evaluate(()=>{phoneShow();document.querySelector('#fieldworkRecord').click()});
  await until('split woodland evidence shared',()=>document.querySelector('#fieldworkSteps').innerText.includes('Pond saved · Bird call saved'),400);
  await draw(host,'still-wood-shared-fieldwork');
  for(const page of pages.splice(0))await page.close();

  const solo=await open();
  await until('solo lobby warm',g=>g.hub.lobbyReady);
  await solo.evaluate(()=>__game.startRun('OBSERVE',1,true));
  await insertDoor('stillwood');
  await solo.evaluate(()=>__game.sdoorOpen(__game.F.sdoors.at(-1)));
  await until('woods ready',g=>g.ROOMS.state()?.ready,1800);
  await solo.evaluate(()=>{
    const r=__game.ROOMS,s=r.state(),b=s.WK.b;
    window.facePond=p=>{Object.assign(b,{x:p.x,z:p.z+p.r+1.2,y:s.G(p.x,p.z+p.r+1.2),vx:0,vz:0});Object.assign(s,{yaw:0,pitch:-.5})};
    s.distance=305;roomTicks(6,{my:-1});facePond(s.ponds()[0]);roomTicks(5);
    phoneShow();document.querySelector('#fieldworkPhoto').click();document.querySelector('#fieldworkRecord').click();
  });
  await until('pond and bird fieldwork saved',()=>document.querySelector('#fieldworkSteps').innerText.includes('Pond saved · Bird call saved'));
  await draw(solo,'still-wood-fieldwork');
  await solo.evaluate(()=>{
    const s=__game.ROOMS.state(),b=s.WK.b;
    const first=s.ponds()[0];
    roomTicks(25);
    Object.assign(b,{x:first.x,z:first.z-306,y:s.G(first.x,first.z-306),vx:0,vz:0});
    Object.assign(s,{yaw:0,pitch:0});roomTicks(3);
    facePond(s.ponds().at(-1));roomTicks(42);
    if(!s.pinned)throw Error('The Still Wood exit did not pin');
    Object.assign(s,{yaw:Math.atan2(s.doorX-b.x,b.z-s.doorZ),pitch:0});
    roomTicks(100,{my:-1});
  });
  await until('returned from woods',g=>g.state==='play');
  await solo.evaluate(()=>{__game.pause();document.querySelector('#quitBtn').click();targetMastery('stillwood')});
  await draw(solo,'still-wood-mastery-plaque');
  await solo.evaluate(()=>{if(!__game.hub.tap(0,0))throw Error('Could not select mastery plaque')});
  await until('mastery started',g=>g.ROOMS.kind==='stillwood'&&!document.querySelector('#phoneOpen').hidden);
  await solo.evaluate(()=>phoneShow());
  assert.equal(await solo.locator('#fieldworkScope').textContent(),'A Quiet Survey');
  assert.match(await solo.locator('#fieldworkSteps').innerText(),/Pond.*—/s);
  await until('survey ready',g=>g.ROOMS.state()?.ready,1800);
  await solo.evaluate(()=>{
    const s=__game.ROOMS.state(),b=s.WK.b;
    window.facePond=p=>{Object.assign(b,{x:p.x,z:p.z+p.r+1.2,y:s.G(p.x,p.z+p.r+1.2),vx:0,vz:0});Object.assign(s,{yaw:0,pitch:-.5})};
    s.distance=26;roomTicks(6,{my:-1});facePond(s.ponds()[0]);roomTicks(5);
    document.querySelector('#fieldworkPhoto').click();document.querySelector('#fieldworkRecord').click();
  });
  await until('survey evidence captured',()=>/Bird call\s*✓/.test(document.querySelector('#fieldworkSteps').innerText));
  await draw(solo,'still-wood-survey');
  await solo.evaluate(()=>{
    const s=__game.ROOMS.state(),b=s.WK.b,p=s.ponds()[0];
    roomTicks(25);
    Object.assign(b,{x:p.x,z:p.z-28,y:s.G(p.x,p.z-28),vx:0,vz:0});
    Object.assign(s,{yaw:0,pitch:0});roomTicks(3);
    if(s.ponds().length<2)throw Error('Second survey pond was not available');
    facePond(s.ponds().at(-1));roomTicks(45);
    if(!s.pinned)throw Error('Survey exit did not pin');
    Object.assign(s,{yaw:Math.atan2(s.doorX-b.x,b.z-s.doorZ),pitch:0});roomTicks(100,{my:-1});
  });
  await until('completed survey returned to lobby',g=>g.state==='title');
  assert.equal(await solo.evaluate(()=>JSON.parse(localStorage.getItem('emberdeep.doorFieldwork')).stillwood.mastered),true);
  await solo.evaluate(()=>targetMastery('stillwood',true));
  if(process.env.DOOR_FIELDWORK_SHOTS)
    await solo.waitForFunction(()=>Number(getComputedStyle(document.querySelector('#achToast')).opacity)===0,null,{polling:100});
  await draw(solo,'still-wood-mastery-reward');
  await solo.evaluate(()=>{targetMastery('kiln');if(!__game.hub.tap(0,0))throw Error('Could not select Kiln mastery')});
  await until('Careful Firing started',g=>g.ROOMS.kind==='kiln'&&!document.querySelector('#archiveBack').hidden);
  await solo.evaluate(()=>{
    const s=__game.ROOMS.state();
    positionKiln();
    playKiln([[2,0],[0,-2],[0,0],[3,3],[0,2],[3,-2]]);
    if(s.K.over!=='win'||s.K.moved!==17)throw Error('Fixed kiln sequence did not solve in 17 moves');
    roomTicks(74);
  });
  await until('completed kiln returned to lobby',g=>g.state==='title');
  assert.equal(await solo.evaluate(()=>JSON.parse(localStorage.getItem('emberdeep.doorFieldwork')).kiln.mastered),true);
  const challengeCode=await solo.evaluate(()=>{document.querySelector('#hostBtn').click();return __game.MP.code});
  const partner=await open('&room='+challengeCode);
  await until('mastery party ready in lobby',g=>g.hub.lobbyReady&&[...g.MP.peers.values()].some(p=>p.hub?.fieldworkReady));
  await solo.evaluate(()=>{targetMastery('kiln');if(!__game.hub.tap(0,0))throw Error('Could not start shared Careful Firing')});
  await until('party entered mastery',g=>g.ROOMS.kind==='kiln'&&document.querySelector('#loading').hidden);
  await solo.evaluate(()=>{positionKiln();playKiln([[2,0],[0,-2]]);document.querySelector('#doorPartyPass').click()});
  await until('mastery handoff preserves moves',g=>g.ROOMS.state()?.K?.moved===4&&(!document.querySelector('#doorPartyPass').hidden===g.MP.guest));
  await draw(partner,'glass-kiln-mastery');
  await partner.evaluate(()=>{
    playKiln([[0,0],[3,3],[0,2],[3,-2]]);
    if(__game.ROOMS.state().K.over!=='win')throw Error('The fixed piece sequence changed after handoff');
    roomTicks(74);
  });
  await until('party won and returned to the lobby',g=>g.state==='title'&&g.MP.on);
  await partner.close();pages.pop();
  await solo.evaluate(()=>document.querySelector('#hostBtn').click());
  await solo.evaluate(()=>__game.startRun('WALLPAPER',1,true));
  await until('phone ready after mastery',()=>!document.querySelector('#phoneOpen').hidden);
  await solo.evaluate(()=>{
    phoneShow();document.querySelector('[data-phone-tab=fieldwork]').click();
    const select=document.querySelector('#fieldworkRoom');select.value='kiln';select.dispatchEvent(new Event('change'));
  });
  assert.match(await solo.locator('#fieldworkSteps').innerText(),/Ember wallpaper unlocked/);
  assert.equal(await solo.locator('#phone').evaluate(p=>p.classList.contains('ember-wallpaper')),true);
  await draw(solo,'glass-kiln-mastery-reward');
  assert.deepEqual(errors,[]);
  console.log('Shared Kiln handoff, recorder pause and late join, split Still Wood evidence, and solo and shared mastery wins passed.');
}finally{await browser.close()}
