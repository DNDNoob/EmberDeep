import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve,relative,isAbsolute} from 'node:path';
import {readFile} from 'node:fs/promises';
import {landingMazeZ,liftEye} from '../src/lift-dock.js';
import {RESEARCH_MOBS,ROOM_RESEARCH,hallArchiveId,researchBoss} from '../src/mob-research.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const origin='http://localhost';
const browser=await chromium.launch({executablePath:process.env.LIFT_BROWSER||undefined,args:[
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'
]});
try{
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  await context.grantPermissions(['microphone'],{origin});
  await context.route(origin+'/**',async route=>{
    const path=resolve(root,'.'+decodeURIComponent(new URL(route.request().url()).pathname));
    const local=relative(root,path);
    if(!local||local.startsWith('..')||isAbsolute(local))return route.fulfill({status:404});
    try{
      const body=await readFile(path);
      await route.fulfill({body,path});
    }catch{await route.fulfill({status:404})}
  });
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');
    window.__norender=true;
    let frames=[];
    window.requestAnimationFrame=fn=>{frames.push(fn);return frames.length};
    window.tick=()=>{
      for(let i=0;i<6;i++){
        const next=frames;frames=[];
        window.testClock=(window.testClock??performance.now())+32;
        for(const fn of next)fn(window.testClock);
      }
    };
    window.openPhone=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyO',key:'o',bubbles:true}));
    window.counts=()=>[...document.querySelectorAll('[data-phone-categories] li span')].map(e=>e.textContent);
    window.place=(x,z,yaw=0)=>{
      const g=window.__game;
      Object.assign(g.P,{x,z,yaw,pitch:0,y:0,tx:-1,ty:-1,vx:0,vz:0,inv:5});
      g.onTileChange();
    };
    window.putShade=(i,x,z,freeze=20)=>{
      const s=__game.F.shades[i];
    Object.assign(s,{x,z,gx:Math.floor(x),gy:Math.floor(z),dead:false,down:0,stun:freeze,state:0,think:0,calm:0,researchRetaliate:0});
      s.hp=s.hpMax=__game.wMaxHp(s);
      s.nx=x;s.nz=z;
      return s;
    };
  });
  const errors=[],pages=[];
  async function open(query=''){
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text())});
    await page.goto(origin+'/index.html?intro=0&net=local'+query);
    await page.waitForFunction(()=>window.__game?.hub);
    pages.push(page);
    return page;
  }
  async function until(label,condition){
    for(let i=0;i<150;i++){
      const status=await Promise.all(pages.map(p=>p.evaluate(source=>{
        tick();return Function('return ('+source+')')()(__game);
      },condition.toString())));
      if(status.every(Boolean))return;
      if(errors.length)throw Error(errors.join('\n'));
      await new Promise(resolve=>setTimeout(resolve,45));
    }
    const state=await Promise.all(pages.map(p=>p.evaluate(()=>({
      state:__game.state,depth:__game.R.depth,lobbyReady:__game.hub.lobbyReady,lift:__game.hub.liftMotion,
      loaded:document.getElementById('loading').hidden,counts:counts(),
      notice:document.querySelector('[data-phone-status]').textContent
    }))));
    throw Error(label+' timed out '+JSON.stringify(state));
  }
  async function joinRun(page){
    await until('guest lobby ready',g=>g.state!=='title'||g.hub.lobbyReady&&!!g.MP.run);
    await page.evaluate(()=>{
      __game.hub.place(0,-8.6,0,0);tick();
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}));
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e'}));
      document.getElementById('liftDestination').requestSubmit();
    });
    await until('guest entered',g=>['play','pause'].includes(g.state)&&g.R.depth===3&&[...g.MP.peers.values()].some(p=>p.run));
  }
  async function screenshot(page,name){
    if(!process.env.PHONE_PREVIEWS)return;
    await page.evaluate(()=>{window.__norender=false;tick();window.__norender=true});
    await page.screenshot({path:resolve(process.env.PHONE_PREVIEWS,name+'.png')});
  }
  async function boardLift(page){
    await page.evaluate(({mazeZ,scale})=>{
      const g=__game,{x,z,fx,fz,yaw}=g.F.lift,forward=(mazeZ+8.6)*scale;
      place(x+fx*forward,z+fz*forward,yaw+Math.atan2(1.09,1.33));
      if(!document.getElementById('phone').hidden)openPhone();
      g.act();
      if(g.activeStation!=='lift')throw Error('Could not open the docked lift terminal');
    },{mazeZ:landingMazeZ,scale:.9/liftEye});
  }
  const host=await open();
  await until('host lobby ready',g=>g.hub.lobbyReady);
  const code=await host.evaluate(()=>{__game.mpHost(3,'FIELD-STUDY');return __game.MP.code});
  await until('host entered',g=>g.state==='play'&&g.R.depth===3);
  const guest=await open('&room='+code);
  await joinRun(guest);
  await host.evaluate(()=>__game.resume(false));
  await until('both phones available',()=>!document.getElementById('phoneOpen').hidden);
  const fixture=await host.evaluate(()=>{
    const {F}=__game;
    const cols=F.W;
    const i=F.g.findIndex((wall,k)=>!wall&&k%cols>2&&k%cols<cols-4&&
      [0,1,2,3].every(j=>!F.g[k+j]&&!F.safeMask[k+j]&&!F.pocketMask[k+j]));
    if(i<0)throw Error('No open corridor');
    const shades=F.shades.flatMap((s,i)=>s.type===0?[i]:[]);
    if(shades.length<2)throw Error('Need two Shades');
    return {x:i%cols+.5,z:Math.floor(i/cols)+.5,shades};
  });
  await guest.evaluate(()=>{
    openPhone();document.querySelector('[data-phone-tab=settings]').click();
    const camera=document.querySelector('.phone-settings .cameraView');
    camera.value='third';camera.dispatchEvent(new Event('change'));
    if(document.querySelector('#pause .cameraView').value!=='third')throw Error('Camera setting did not sync');
    camera.value='first';camera.dispatchEvent(new Event('change'));
  });
  await screenshot(guest,'phone-settings');
  await guest.locator('[data-phone-tab=news]').evaluate(e=>e.click());
  assert.match(await guest.locator('[data-phone-news]').textContent(),/Calls from the deep/);
  await screenshot(guest,'phone-news');
  await guest.locator('[data-phone-tab=chat]').evaluate(e=>e.click());
  await guest.locator('[data-phone-chat-input]').fill('Over here, teammate.');
  await guest.locator('[data-phone-chat-input]').press('Enter');
  await until('phone chat reached both players',()=>document.querySelector('[data-phone-chat]').textContent.includes('Over here, teammate.'));
  await screenshot(guest,'phone-chat');
  for(const [page,far] of [[host,false],[guest,true]])await page.evaluate(far=>{
    const {F,P}=__game;
    const tile=far?F.g.findLastIndex(v=>v===0):F.g.findIndex(v=>v===0);
    place(tile%F.W+.5,Math.floor(tile/F.W)+.5);P.inv=30;
  },far);
  await until('players were outside proximity range',g=>[...g.MP.peers.values()].some(p=>Math.hypot(p.x-g.P.x,p.z-g.P.z)>18));
  await guest.locator('[data-phone-tab=calls]').evaluate(e=>e.click());
  await guest.locator('[data-phone-call-peers] button').evaluate(e=>e.click());
  await until('host received an incoming call',g=>!g.MP.host||!document.getElementById('phoneRing').hidden);
  await host.locator('#phoneRing').evaluate(e=>e.click());
  await screenshot(host,'incoming-call');
  await host.getByRole('button',{name:'Accept',exact:true}).evaluate(e=>e.click());
  await until('both peers connected private voice',()=>document.querySelector('[data-phone-call-status]').textContent.startsWith('In call with'));
  await screenshot(guest,'call-connected');
  await guest.getByRole('button',{name:'End call',exact:true}).evaluate(e=>e.click());
  await until('both phones ended the call',()=>document.querySelector('[data-phone-call-status]').textContent==='Call ended.');
  await Promise.all([host,guest].map(page=>page.evaluate(()=>{document.querySelector('[data-phone-tab=archive]').click();openPhone()})));
  await host.evaluate(({x,z,shades})=>{
    place(x+3,z,0);
    for(const s of __game.F.shades)s.stun=1000;
    putShade(shades[0],x+1.8,z);
    putShade(shades[1],x+2.5,z);
    openPhone();
  },fixture);
  await guest.evaluate(({x,z})=>{place(x,z);openPhone()},fixture);
  await until('guest discovered Shade for both players',()=>counts()[0]==='1 / 1');
  await guest.evaluate(()=>{
    document.querySelector('[data-phone-tab=camera]').click();
    if(!document.querySelector('[data-phone-assist]').hidden)throw Error('Shade help was available before neutrality');
    document.querySelector('[data-phone-record]').click();
  });
  await until('guest armed the recorder',g=>g.MP.host||document.querySelector('[data-phone-record]').textContent==='Stop recording');
  await guest.evaluate(()=>openPhone());
  await until('host paused the stowed recorder',g=>!g.MP.host||[...g.F.mobRecorders.values()].some(s=>s.until===null));
  await host.evaluate(({x,z,shades})=>{putShade(shades[0],x+1.8,z,0);__game.update(.02)},fixture);
  assert.equal(await guest.locator('[data-phone-events] li').count(),0,'A hidden phone cannot record');
  await host.evaluate(({shades})=>{__game.F.shades[shades[0]].researchGrowlAt=0},fixture);
  await guest.evaluate(()=>openPhone());
  await until('host resumed the reopened recorder',g=>!g.MP.host||[...g.F.mobRecorders.values()].some(s=>s.until>g.R.time));
  if(process.env.PHONE_PREVIEWS){
    await guest.evaluate(()=>{window.__norender=false;tick();window.__norender=true});
    await guest.screenshot({path:resolve(process.env.PHONE_PREVIEWS,'recording-active.png')});
  }
  await host.evaluate(({x,z,shades})=>{
    putShade(shades[0],x+1.8,z,0);
    __game.update(.02);
  },fixture);
  await until('guest captured a growl and shared it',()=>counts()[6]==='1 / 3'&&!!document.querySelector('[data-phone-events] button'));
  await guest.locator('[data-phone-events] button').click();
  await host.evaluate(({x,z,shades})=>{
    const {F}=__game;
    const shade=putShade(shades[0],x+1.8,z,0);
    const foe=F.shades.find(s=>s.type===1);
    Object.assign(foe,{x:x+2,z});
    shade.pe={berserk:5};
    __game.update(.02);
    delete shade.pe;
    foe.stun=1000;
    putShade(shades[0],x+1.8,z);
  },fixture);
  await until('Shade attacking another mob shared',()=>counts()[6]==='2 / 3'&&document.querySelector('[data-phone-events]').textContent.includes('attacked another mob'));
  const photo=async page=>{
    await page.evaluate(()=>{
      for(const selector of ['[data-phone-tab=camera]','[data-phone-capture]','[data-phone-tab=archive]'])document.querySelector(selector).click();
    });
  };
  await photo(guest);
  await until('guest photo shared',()=>document.querySelectorAll('[data-phone-gallery] img').length===1);
  await photo(guest);
  await until('duplicate photo rejected',g=>g.MP.host||document.querySelector('[data-phone-status]').textContent.includes('different'));
  await host.evaluate(({x,z})=>place(x+3.2,z,Math.PI),fixture);
  await photo(host);
  await until('host photo shared',()=>document.querySelectorAll('[data-phone-gallery] img').length===2);
  await host.evaluate(({shades})=>{
    const {MP}=__game;
    const by=[...MP.peers.keys()][0];
    for(const i of shades)for(let n=0;n<2;n++)__game.wApply({i,d:.5},by);
  },fixture);
  await until('combat credit and first unlock shared',()=>counts()[1]==='4 / 4'&&document.querySelector('[data-phone-unlocks] li').classList.contains('done'));
  assert.equal(await host.evaluate(()=>{const {P,F,hurt}=__game;P.hp=3;hurt(F.shades.find(s=>s.type===0));return P.hp}),2.5);
  await host.evaluate(({shades,x,z})=>{
    const {P,F,hurt}=__game;
    for(const i of shades){const s=F.shades[i];P.hp=3;hurt(s)}
    const by=[...__game.MP.peers.keys()][0];
    for(const i of shades)__game.wApply({i,d:45},by);
    place(x+3.2,z,Math.PI);
  },fixture);
  await until('Shade death shared as evidence',()=>document.querySelector('[data-phone-events]').textContent.includes('Shade death'));
  await until('kills and wounds shared',()=>counts()[2]==='3 / 3'&&counts()[3]==='2 / 2');
  for(const offset of [1.8,2.5]){
    await guest.evaluate(({x,z,offset})=>place(x+offset,z),{...fixture,offset});
    const target=offset===1.8?'1 / 2':'2 / 2';
    await until('guest loot pickup shared',Function('return ()=>counts()[5]==='+JSON.stringify(target))());
  }
  await until('missing defense keeps recordings incomplete',()=>counts()[6]==='2 / 3'&&document.querySelector('[data-phone-percent]').textContent==='80%');
  if(process.env.PHONE_PREVIEWS){
    await host.evaluate(()=>{__game.render(performance.now()/1000);window.__norender=false;tick();window.__norender=true});
    await host.screenshot({path:resolve(process.env.PHONE_PREVIEWS,'mob-archive.png')});
  }
  await guest.evaluate(({x,z})=>{
    place(x,z);
    document.querySelector('[data-phone-tab=camera]').click();
    document.querySelector('[data-phone-assist]').click();
  },fixture);
  await until('guest requested Shade help',g=>g.MP.host||document.querySelector('[data-phone-assist]').disabled);
  if(process.env.PHONE_PREVIEWS){
    await guest.evaluate(()=>{window.__norender=false;tick();window.__norender=true});
    await guest.screenshot({path:resolve(process.env.PHONE_PREVIEWS,'shade-help.png')});
  }
  await host.evaluate(({x,z,shades})=>{
    const {F}=__game;
    putShade(shades[1],x+1.7,z,0);
    const enemy=F.shades.find(s=>s.type===1);
    Object.assign(enemy,{x:x+.8,z,stun:0,state:1,dead:false,down:0,hp:10,hpMax:10});
    __game.update(.02);
    if(enemy.stun<2||enemy.hp>=10)throw Error('A Shade did not fight for the guest who called for help');
    enemy.stun=1000;
  },fixture);
  await until('defense recording counted for both players',()=>counts()[6]==='3 / 3'&&document.querySelector('[data-phone-events]').textContent.includes('defended a player'));
  await guest.locator('[data-phone-record]').evaluate(e=>e.click());
  await until('guest stopped recording',g=>g.MP.host||document.querySelector('[data-phone-record]').textContent==='Start recording');
  await host.evaluate(({x,z,shades})=>{
    place(x+1.2,z);
    putShade(shades[0],x+1.25,z,0);
    __game.update(.02);
    if(__game.F.shades[shades[0]].state!==0)throw Error('A neutral Shade targeted a player');
    __game.wApply({i:shades[0],d:.5},__game.MP.id);
    __game.update(.02);
    if(__game.F.shades[shades[0]].state!==1)throw Error('A neutral Shade did not retaliate');
    __game.P.hp=.5;__game.P.inv=0;
    __game.hurt(__game.F.shades[shades[0]]);
    if(__game.P.ko){__game.P.ko=.001;__game.update(.02)}
    place(x+3.2,z,Math.PI);
  },fixture);
  await until('fieldwork unlocked the boss at 99%',g=>g.MP.host||counts()[4]==='1 / 1'&&document.querySelector('[data-phone-percent]').textContent==='99%');
  await guest.locator('[data-phone-tab=archive]').evaluate(e=>e.click());
  await screenshot(guest,'archive-99');
  await guest.locator('[data-phone-trial]').evaluate(e=>e.click());
  await until('guest routed the whole run to the trial',g=>g.MP.host||document.querySelector('[data-phone-trial-note]').textContent.includes('locked'));
  await until('fallen player revived for the trial',g=>!g.P.down);
  await host.evaluate(()=>__game.resume(false));
  await Promise.all([host,guest].map(boardLift));
  for(const page of [host,guest]){
    assert.deepEqual(await page.evaluate(()=>({
      depth:document.getElementById('liftDepth').valueAsNumber,disabled:document.getElementById('liftDepth').disabled,
      lobby:document.getElementById('liftLobby').hidden
    })),{depth:4,disabled:true,lobby:true});
  }
  await screenshot(guest,'trial-elevator');
  await guest.evaluate(()=>{
    const field=document.getElementById('liftDepth');field.value=2;field.dispatchEvent(new Event('input'));
    if(field.valueAsNumber!==4)throw Error('Trial destination accepted an edit');
    document.getElementById('liftDestination').requestSubmit();
  });
  await until('both players reached the research boss floor',g=>g.state==='play'&&g.R.depth===4&&g.F.boss?.research);
  await host.evaluate(()=>{
    const g=__game,boss=g.bMain();
    place(boss.x,boss.z+3,-Math.PI/2);g.bossStart();g.update(.1);
    if(g.F.name!=='The Shade Trial'||boss.hp<=0)throw Error('Wrong boss encounter');
  });
  await screenshot(host,'elder-shade');
  await host.evaluate(()=>{
    const g=__game,i=g.F.shades.indexOf(g.bMain());
    for(let n=0;n<4&&!g.BS.won;n++)g.wApply({i,d:20},g.MP.id);
    if(!g.BS.won)throw Error('The trial boss did not resolve through combat');
  });
  await guest.evaluate(()=>{openPhone();document.querySelector('[data-phone-tab=archive]').click()});
  await until('boss victory completed shared research',g=>g.MP.host||document.querySelector('[data-phone-percent]').textContent==='100%');
  await screenshot(guest,'archive-complete');
  await Promise.all([host,guest].map(boardLift));
  await guest.locator('#liftDestination').evaluate(form=>form.requestSubmit());
  await until('both riders returned to the original maze',g=>g.state==='play'&&g.R.depth===3&&!g.F.boss?.research);
  await guest.evaluate(()=>openPhone());
  await guest.evaluate(({x,z})=>place(x,z),fixture);
  await until('host received the guest position on the original floor',Function('return g=>!g.MP.host||[...g.MP.peers.values()].some(p=>p.run&&!p.down&&p.d===3&&Math.hypot(p.x-'+fixture.x+',p.z-'+fixture.z+')<.1)')());
  await host.evaluate(({x,z,shades})=>{
    const {F}=__game;
    const guard=putShade(shades[1],x+2,z,0);
    guard.researchGuard=0;
    const enemy=F.shades.find(s=>s.type===1||s.type===2);
    if(!enemy)throw Error('Need a second species to test protection');
    Object.assign(enemy,{x:x+.4,z,stun:0,state:1,dead:false,down:0});
    __game.update(.02);
    if(enemy.stun<2)throw Error('A fully researched Shade did not protect the guest');
  },fixture);
  if(process.env.PHONE_PREVIEWS){
    await host.evaluate(({shades,x,z})=>{
      const guard=putShade(shades[1],x+1.7,z);
      guard.hitT=guard.hpShow=0;guard.face=Math.PI;
      for(const s of __game.F.shades)if(s!==guard){s.x=s.z=-99;s.stun=1000}
    },fixture);
    await guest.evaluate(()=>{
      openPhone();openPhone();document.querySelector('[data-phone-tab=camera]').click();
    });
    await until('both peers see the completed research',g=>g.MP.host||counts()[4]==='1 / 1'&&
      g.F.shades.filter(s=>s.x>=0).length===1&&g.F.shades.some(s=>s.type===0&&s.x>g.P.x&&!(s.hitT>0)));
    await guest.evaluate(()=>{window.__norender=false;tick();window.__norender=true});
    await guest.screenshot({path:resolve(process.env.PHONE_PREVIEWS,'phone-camera.png')});
    await guest.locator('[data-phone-tab=archive]').evaluate(e=>e.click());
    await guest.screenshot({path:resolve(process.env.PHONE_PREVIEWS,'mob-archive-complete.png')});
  }
  const useSpecies=(page,type)=>page.evaluate(type=>{
    if(document.getElementById('phone').hidden)openPhone();
    document.querySelector('[data-phone-tab=archive]').click();
    const choice=document.querySelector('[data-phone-panel=archive] [data-phone-mob]');
    choice.value=String(type);choice.dispatchEvent(new Event('change'));
  },type);
  const useStalker=page=>useSpecies(page,1);
  await Promise.all([host,guest].map(useStalker));
  const stalkerIndex=await host.evaluate(({x,z})=>{
    const {F}=__game;
    for(const s of F.shades){s.x=s.z=-99;s.stun=1000}
    const i=F.shades.findIndex(s=>s.type===1);
    place(x+3,z);putShade(i,x+1.8,z,0);return i;
  },fixture);
  const scene={...fixture,stalkerIndex};
  await guest.evaluate(({x,z})=>{place(x,z);__game.P.fuel=100},scene);
  await until('both phones show the separate Stalker entry',()=>document.querySelector('[data-phone-species]').textContent==='Stalker'&&
    document.querySelector('[data-phone-mob] option').textContent==='Shade · 100%'&&counts()[0]==='1 / 1');
  await guest.evaluate(()=>{document.querySelector('[data-phone-tab=camera]').click();document.querySelector('[data-phone-record]').click()});
  await until('Stalker froze in torchlight on both phones',()=>document.querySelector('[data-phone-events]').textContent.includes('Stalker froze in torchlight'));
  await guest.locator('[data-phone-capture]').evaluate(e=>e.click());
  await until('Stalker photo shared',()=>document.querySelectorAll('[data-phone-gallery] img').length===1);
  await guest.evaluate(()=>{__game.P.yaw=Math.PI});
  await until('Stalker scrape shared',()=>document.querySelector('[data-phone-events]').textContent.includes('Stalker stone scrape'));
  await guest.locator('[data-phone-events] button').click();
  await guest.evaluate(()=>{__game.P.yaw=0});
  await until('guest looked toward the Stalker again',g=>!g.MP.host||[...g.MP.peers.values()].some(p=>Math.abs(p.yaw)<.1));
  await host.evaluate(({x,z,stalkerIndex})=>{
    const {F}=__game,stalker=putShade(stalkerIndex,x+1.8,z,0);
    const wisp=F.shades.find(s=>s.type===2);
    Object.assign(wisp,{x:x+2,z,dead:false,down:0,stun:30});
    stalker.pe={berserk:5};__game.update(.02);delete stalker.pe;
    wisp.x=wisp.z=-99;
  },scene);
  await until('Stalker attack shared',()=>document.querySelector('[data-phone-events]').textContent.includes('Stalker attacked another mob'));
  await screenshot(guest,'stalker-recordings');
  for(const life of [0,1]){
    const offset=life?2.5:1.8;
    await guest.evaluate(({x,z})=>place(x,z),scene);
    await host.evaluate(({x,z,stalkerIndex,life,offset})=>{
      const g=__game,s=g.F.shades[stalkerIndex];
      if(life){s.down=.001;g.update(.02)}
      putShade(stalkerIndex,x+offset,z);
      for(let i=0;i<(life?1:2);i++){g.P.hp=3;g.hurt(s)}
      for(let i=0;i<2;i++)g.wApply({i:stalkerIndex,d:1},g.MP.id);
      g.wApply({i:stalkerIndex,d:45},g.MP.id);
    },{...scene,life,offset});
    await until('Stalker kill credited',Function('return ()=>counts()[3]==="'+(life+1)+' / 2"')());
    await guest.evaluate(({x,z,offset})=>place(x+offset,z),{...scene,offset});
    await until('Stalker loot credited',Function('return ()=>counts()[5]==="'+(life+1)+' / 2"')());
  }
  await until('Stalker death recorded',()=>document.querySelector('[data-phone-events]').textContent.includes('Stalker death'));
  await guest.evaluate(({x,z})=>{place(x,z);document.querySelector('[data-phone-assist]').click()},scene);
  await until('guest requested Stalker help',g=>!g.MP.host||[...g.F.mobRecorders.values()].some(s=>s.type===1&&s.help));
  await host.evaluate(({x,z,stalkerIndex})=>{
    const g=__game,s=g.F.shades[stalkerIndex];
    s.down=.001;g.update(.02);putShade(stalkerIndex,x+1.8,z,0);
    const enemy=g.F.shades.find(s=>s.type===2);
    Object.assign(enemy,{x:x+.8,z,stun:0,state:1,dead:false,down:0,hp:10,hpMax:10});
    g.update(.02);
    if(enemy.hp>=10)throw Error('Stalker did not guard the player who called for it');
    enemy.stun=1000;
  },scene);
  await until('Stalker protection was recorded',()=>counts()[6]==='3 / 3'&&document.querySelector('[data-phone-events]').textContent.includes('Stalker defended a player'));
  await host.evaluate(({stalkerIndex})=>{
    const g=__game;
    g.P.hp=.5;g.P.inv=0;g.hurt(g.F.shades[stalkerIndex]);
    if(g.P.ko){g.P.ko=.001;g.update(.02)}
  },scene);
  await until('only Stalker trial remains',g=>g.MP.host||document.querySelector('[data-phone-percent]').textContent==='99%');
  await guest.locator('[data-phone-tab=archive]').evaluate(e=>e.click());
  await screenshot(guest,'stalker-archive-99');
  await guest.locator('[data-phone-trial]').evaluate(e=>e.click());
  await until('Stalker route shared and fallen host revived',g=>g.MP.host?!g.P.down:
    document.querySelector('[data-phone-trial-note]').textContent.includes('The Stalker Trial'));
  await Promise.all([host,guest].map(boardLift));
  assert.deepEqual(await guest.evaluate(()=>({
    locked:document.getElementById('liftDepth').disabled,boss:document.getElementById('liftFloorType').textContent
  })),{locked:true,boss:'Boss floor · Stone Sentinel'});
  await screenshot(guest,'stalker-elevator');
  await guest.locator('#liftDestination').evaluate(form=>form.requestSubmit());
  await until('both riders entered the Stalker Trial',g=>g.state==='play'&&g.R.depth===4&&g.F.boss?.research==='stalker');
  await host.evaluate(()=>{
    const g=__game,boss=g.bMain();
    place(boss.x,boss.z+2.1,-Math.PI/2);g.P.fuel=100;g.bossStart();
    boss.c3=0;g.update(.02);
    if(boss.state!==4||g.bossArmor(boss)<=1)throw Error('Torchlight did not expose the Stone Sentinel');
  });
  await screenshot(host,'stone-sentinel');
  await host.evaluate(()=>{
    const g=__game,i=g.F.shades.indexOf(g.bMain());
    g.wApply({i,d:45},g.MP.id);
    if(!g.BS.won)throw Error('Stone Sentinel did not resolve through combat');
  });
  await useStalker(guest);
  await until('Stone Sentinel victory completed Stalker research',g=>g.MP.host||
    document.querySelector('[data-phone-percent]').textContent==='100%'&&document.querySelector('[data-phone-mob] option').textContent==='Shade · 100%');
  await screenshot(guest,'stalker-archive-complete');
  await Promise.all([host,guest].map(boardLift));
  await guest.locator('#liftDestination').evaluate(form=>form.requestSubmit());
  await until('both riders returned from the Stalker Trial',g=>g.state==='play'&&g.R.depth===3&&!g.F.boss?.research);
  await Promise.all([host,guest].map(page=>useSpecies(page,2)));
  const wispIndex=await host.evaluate(({x,z})=>{
    const g=__game;
    for(const s of g.F.shades){s.x=s.z=-99;s.stun=1000}
    const i=g.F.shades.findIndex(s=>s.type===2);
    place(x+3.05,z,0);putShade(i,x+1.85,z);return i;
  },fixture);
  const wispScene={...fixture,wispIndex};
  await guest.evaluate(({x,z})=>{
    place(x,z);document.querySelector('[data-phone-tab=camera]').click();
    document.querySelector('[data-phone-record]').click();
  },wispScene);
  await until('guest started Wisp recording',g=>!g.MP.host||[...g.F.mobRecorders.values()].some(s=>s.type===2));
  await until('Wisp discovered',()=>counts()[0]==='1 / 1');
  await guest.locator('[data-phone-capture]').evaluate(e=>e.click());
  await until('Wisp photo shared',()=>document.querySelectorAll('[data-phone-gallery] img').length===1);
  for(const life of [0,1]){
    const offset=life?2.5:1.8;
    await guest.evaluate(({x,z})=>place(x,z),wispScene);
    await host.evaluate(({x,z,wispIndex,life,offset})=>{
      const g=__game,s=g.F.shades[wispIndex];
      if(life){s.down=.001;g.update(.02)}
      g.P.fuel=100;
      putShade(wispIndex,g.P.x-.2,g.P.z,0);
      g.update(.04);
      if(g.P.fuel>=95)throw Error('Wisp did not drain the torch');
      putShade(wispIndex,x+offset,z);
      for(let i=0;i<2;i++)g.wApply({i:wispIndex,d:.25},g.MP.id);
      g.wApply({i:wispIndex,d:25},g.MP.id);
    },{...wispScene,life,offset});
    await until('Wisp combat credited',Function('return ()=>counts()[3]==="'+(life+1)+' / 2"')());
    await guest.evaluate(({x,z,offset})=>place(x+offset,z),{...wispScene,offset});
    await until('Wisp loot credited',Function('return ()=>counts()[5]==="'+(life+1)+' / 2"')());
  }
  await until('Wisp ready at 99 with torch drains and shared sound',()=>counts()[2]==='2 / 2'&&
    document.querySelector('[data-phone-percent]').textContent==='99%'&&
    document.querySelector('[data-phone-events]').textContent.includes('Wisp torch drain'));
  await screenshot(guest,'wisp-recordings');
  await guest.locator('[data-phone-tab=archive]').evaluate(e=>e.click());
  await screenshot(guest,'wisp-archive-99');
  await guest.locator('[data-phone-trial]').evaluate(e=>e.click());
  await until('Wisp route shared',g=>g.MP.host||document.querySelector('[data-phone-trial-note]').textContent.includes('The Wisp Trial'));
  await Promise.all([host,guest].map(boardLift));
  assert.equal(await guest.locator('#liftFloorType').textContent(),'Boss floor · The Lantern Wisp');
  await screenshot(guest,'wisp-elevator');
  await guest.locator('#liftDestination').evaluate(form=>form.requestSubmit());
  await until('both riders entered the Wisp Trial',g=>g.state==='play'&&g.R.depth===4&&g.F.boss?.research==='wisp');
  await host.evaluate(()=>{
    const g=__game,boss=g.bMain();
    place(boss.x,boss.z+3,-Math.PI/2);g.P.fuel=100;g.bossStart();
    boss.state=2;boss.t=.001;g.update(.02);
    if(boss.state!==4||g.BS.hz.length!==5||g.BS.hz.filter(shot=>shot.fx==='fuel').length!==4)throw Error('Lantern Wisp did not launch its volley');
  });
  await screenshot(host,'lantern-wisp');
  await host.evaluate(()=>{
    const g=__game;g.wApply({i:g.F.shades.indexOf(g.bMain()),d:45},g.MP.id);
    if(!g.BS.won)throw Error('Lantern Wisp did not resolve through combat');
  });
  await useSpecies(guest,2);
  await until('Lantern Wisp victory completed Wisp research',g=>g.MP.host||document.querySelector('[data-phone-percent]').textContent==='100%');
  await screenshot(guest,'wisp-archive-complete');
  await Promise.all([host,guest].map(boardLift));
  await guest.locator('#liftDestination').evaluate(form=>form.requestSubmit());
  await until('both riders returned from the Wisp Trial',g=>g.state==='play'&&g.R.depth===3&&!g.F.boss?.research);
  const mirrorDoor=await guest.evaluate(()=>{
    const {P,F}=__game;
    return {kind:'mirror',x:P.x,z:P.z,tx:P.tx,ty:P.tz,ph:.5,i:F.sdoors.length};
  });
  for(const page of [host,guest])await page.evaluate(door=>{__game.F.sdoors[door.i]=door},mirrorDoor);
  await until('host can see the guest by the mirror door',g=>!g.MP.host||[...g.MP.peers.values()].some(p=>p.run&&Math.hypot(p.x-g.F.sdoors.at(-1).x,p.z-g.F.sdoors.at(-1).z)<1.1));
  await guest.evaluate(()=>__game.sdoorOpen(__game.F.sdoors.at(-1)));
  await until('guest entered the mirror room',g=>g.MP.host||g.state==='room'&&g.ROOMS.kind==='mirror');
  await guest.evaluate(()=>{
    const {ROOMS}=__game,room=ROOMS.state();
    room.in=2;room.t=room.mir.ENTER+.7;
    const target=room.pose(room.t+.02),dx=target.x-room.px,dz=target.z-room.pz;
    room.yaw=Math.atan2(dx,-dz);room.pitch=Math.atan2(2.2-room.eyeY,Math.hypot(dx,dz));
    ROOMS.update(.02,{});
    if(!room.noted)throw Error('Guest did not spot the room creature');
    __game.roomLeave();
  });
  const roomType=ROOM_RESEARCH.find(mob=>mob.id==='guest').type;
  for(const page of [host,guest])await page.evaluate(()=>{if(document.getElementById('phone').hidden)openPhone()});
  await until('shared room sighting',()=>[...document.querySelectorAll('[data-phone-panel="archive"] option')].some(el=>el.textContent==='The Guest · 100%'));
  await useSpecies(host,roomType);
  assert.equal(await host.locator('[data-phone-percent]').textContent(),'100%');
  assert.equal(await host.locator('[data-phone-trial]').isVisible(),false);
  const lateGuest=await open('&room='+code);
  await joinRun(lateGuest);
  await until('late guest can open the phone',g=>g.MP.host||g.P.down||g.state==='pause'||!document.getElementById('phoneOpen').hidden);
  await lateGuest.evaluate(()=>{
    openPhone();
    if(document.querySelector('[data-phone-percent]').textContent!=='100%'||counts()[6]!=='3 / 3'||
      document.querySelectorAll('[data-phone-events] li').length!==4||document.querySelectorAll('[data-phone-gallery] img').length!==2)
      throw Error('Late guest did not receive the run’s completed archive and evidence');
  });
  await useStalker(lateGuest);
  assert.equal(await lateGuest.locator('[data-phone-percent]').textContent(),'100%');
  assert.equal(await lateGuest.locator('[data-phone-events] li').count(),5);
  await useSpecies(lateGuest,2);
  assert.equal(await lateGuest.locator('[data-phone-percent]').textContent(),'100%');
  await useSpecies(lateGuest,roomType);
  assert.equal(await lateGuest.locator('[data-phone-percent]').textContent(),'100%');
  await lateGuest.evaluate(({x,z})=>place(x,z),fixture);
  await screenshot(lateGuest,'archive-room-sighting');
  for(const page of pages.splice(0))await page.close();
  const solo=await open();
  await until('solo lobby ready',g=>g.hub.lobbyReady);
  if(process.env.PHONE_PREVIEWS){
    await solo.evaluate(()=>{
      const {hub}=__game,caseModel=hub.scene.getObjectByName('Trophy case');
      if(!(__game.bossTrophies().stoneSentinel?.n>0))throw Error('Stone Sentinel trophy is missing');
      hub.place(caseModel.position.x+3.4,caseModel.position.z,-Math.PI/2,-.1);
    });
    await screenshot(solo,'stalker-trophy');
  }
  await solo.evaluate(()=>__game.startRun('FIELD-STUDY',3,true));
  await solo.evaluate(()=>{
    const {F,P,hurt}=__game;
    P.hp=1;hurt(F.shades.find(s=>s.type===0));
    if(document.getElementById('shadeReturnBtn').hidden)throw Error('Solo Shade death did not offer a return to the run');
  });
  if(process.env.PHONE_PREVIEWS){
    await solo.evaluate(()=>{window.__norender=false;tick();window.__norender=true});
    await solo.screenshot({path:resolve(process.env.PHONE_PREVIEWS,'solo-return.png')});
  }
  await solo.evaluate(()=>{
    document.getElementById('shadeReturnBtn').click();
    openPhone();
    if(__game.state!=='play'||counts()[4]!=='1 / 1')throw Error('Solo return did not preserve Shade research');
  });
  for(const mob of RESEARCH_MOBS.filter(mob=>mob.type>=3)){
    const boss=researchBoss(mob);
    await solo.evaluate(({id,name})=>{
      const g=__game;
      g.startRun('FIELD-STUDY',4,true,false,undefined,{researchTrial:id});
      const main=g.bMain();
      if(g.F.boss?.research!==id||g.BOSSES[main.boss].name!==name)throw Error('Wrong trial configured for '+id);
      place(main.x,main.z+3,-Math.PI/2);g.bossStart();g.update(.025);
      g.render(performance.now()/1000);
    },{id:mob.id,name:boss.name});
    await screenshot(solo,mob.id+'-trial');
    await solo.evaluate(()=>{
      const g=__game,main=g.bMain(),i=g.F.shades.indexOf(main);
      main.state=2;main.t=.001;g.update(.02);
      if(main.state!==3&&main.state!==4)throw Error('Trial attack did not execute');
      for(let hit=0;hit<4&&!g.BS.won;hit++)g.wApply({i,d:45},g.MP.id||'me');
      if(!g.BS.won)throw Error('Trial victory did not resolve');
    });
  }
  const cases=RESEARCH_MOBS.filter(mob=>[4,5,8,9,10].includes(mob.type)).map(mob=>({type:mob.type,id:hallArchiveId(mob)}));
  await solo.evaluate(cases=>{
    const g=__game;
    g.startRun('FIELD-STUDY',3,true);
    for(const {type} of cases){
      g.F.shades[0].type=type;putShade(0,g.P.x+.3,g.P.z);g.P.yaw=0;g.update(.01);
    }
    const discoveries=JSON.parse(localStorage.getItem('emberdeep.archive.mobs'));
    for(const {id} of cases)if(!discoveries[id]?.mob)throw Error('No encounter saved for '+id);
    g.pause();document.getElementById('quitBtn').click();
  },cases);
  for(const {id,type} of cases){
    await solo.evaluate(id=>{
      const g=__game;
      let target;
      g.hub.scene.traverse(obj=>{if(obj.userData.entry?.kind==='mobs'&&obj.userData.entry.id===id)target=obj});
      if(!target?.userData.entry.data)throw Error('Missing exhibit for '+id);
      const p=target.getWorldPosition(target.position.clone()),x=6.55,z=p.z+1.5;
      g.hub.place(x,z,Math.atan2(p.x-x,z-p.z),-.13);
      tick();
    },id);
    await screenshot(solo,'archive-case-'+id);
    const encounter=await solo.evaluate(async()=>{
      const g=__game;
      if(!g.hub.tap(0,0))throw Error('Could not target the exhibit');
      // The loading screen schedules work on the wall clock even when test frames are manual.
      window.testClock=Math.max(window.testClock,performance.now());
      for(let frame=0;frame<50&&g.state!=='play';frame++){
        tick();await new Promise(resolve=>setTimeout(resolve,30));
      }
      if(g.state!=='play')throw Error('Replay stalled: '+JSON.stringify({state:g.state,loading:!document.getElementById('loading').hidden,mp:g.MP.on}));
      return {state:g.state,mobs:g.F.shades.map(s=>s.type)};
    });
    assert.deepEqual(encounter,{state:'play',mobs:[type]},'Encounter replay for '+id);
    await solo.evaluate(()=>{__game.pause();document.getElementById('quitBtn').click()});
    assert.equal(await solo.evaluate(()=>__game.crawl.el?.style.display), 'none', 'Replay status clears in the lobby');
  }
  assert.deepEqual(errors,[]);
  console.log('Shared research and room sightings, trial routes and victories, late joins, and lobby encounter replays passed.');
}finally{await browser.close()}
