// node tools/controls_test.mjs [--update]
// Binding snapshot: for each scene (lobby, play, door rooms of each control mode, talk, pause,
// lobby/room pause, dead) press every key, controller button and touch button, and record what
// observably changes. The result is compared to tools/controls_snapshot.json so a refactor of the
// input code cannot silently move a binding. Run with --update to accept an intended change; the
// diff of the snapshot file is then the review of exactly which bindings moved.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {serve} from './serve.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const SNAP=fileURLToPath(new URL('./controls_snapshot.json',import.meta.url));
const update=process.argv.includes('--update');
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

const KEYS=[
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c=>'Key'+c),
  ...[1,2,3,4,5,6,7,8,9,0].map(n=>'Digit'+n),
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter','NumpadEnter','Escape','Tab','Backspace',
  'ShiftLeft','ControlLeft','BracketLeft','BracketRight','PageUp','PageDown',
];
const BUTTONS=Array.from({length:16},(_,i)=>i);
const TOUCH=['tJournal','tJump','tCrouch','tFlash','tPause','tMap','tPick','tAtk','tInv','tMoose','tLure','tTalk','tChat'];
const ALL_SCENES=['title','play','room-walk','room-table','room-choice','room-read','talk','pause','dead','lobbyPaused','roomPaused'];

const SCENES=process.env.SCENES?process.env.SCENES.split(','):ALL_SCENES;
const out={};
const errors=[];
try{
  const context=await browser.newContext({viewport:{width:800,height:500}});
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');
    window.__norender=true;
    window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 0};
    window.testClock=performance.now();
    window.tick=(n=2)=>{for(let i=0;i<n;i++)window.nextFrame(window.testClock+=1000/60)};
    window.pressedPad=[];window.mockPad=false;
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPad?[{
      id:'Test controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:16},(_,i)=>({pressed:window.pressedPad.includes(i),value:+window.pressedPad.includes(i)})),
    }]:[]});
    Math.random=(()=>{let s=12345;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)})();
  });
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  // A fresh page per scene keeps one scene's leftovers from changing the next.
  const boot=async()=>{
    await page.goto(server.url+'index.html?intro=0');
    await page.waitForFunction(()=>window.__game?.hub);
    for(let i=0;i<400&&!await page.evaluate(()=>{window.tick?.(6);return __game.hub.lobbyReady});i++)await new Promise(r=>setTimeout(r,60));
    await page.evaluate(()=>{window.mockPad=true;tick(3)});
  };

  // Put the game into a scene from wherever the previous input left it.
  const setup=scene=>page.evaluate(async scene=>{
    const g=__game,idle={mx:0,my:0,lx:0,ly:0};
    window.pressedPad=[];
    const leave=()=>{
      if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
      if(g.journal.isOpen)g.journal.close('auto');
      if(g.leaveAsk.isOpen){g.leaveAsk.close();tick(1)}
      if(g.activeStation)g.closeStation();
      if(g.state==='room')g.roomLeave();
      if(g.talk)g.closeTalk();
      if(g.state==='pause')g.resume(false);
      if(g.roomPaused)g.resume(false);
      if(g.lobbyPaused)g.lobbyPauseHide(false);
      for(const k in g.keys)g.keys[k]=false;
      if(!document.getElementById('chat').hidden)g.chatClose(false);
    };
    leave();tick(2);leave();
    if(g.state==='dead'||g.state==='title'||g.state==='pause'||g.state==='talk'||g.state==='room')g.toTitle();
    tick(3);
    const play=(depth=1)=>{
      g.startRun('ROOMCONTROLS',depth,true);tick(2);
      for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}
      Object.assign(g.P,{x:g.F.start.tx+.5,z:g.F.start.ty+.5,hp:3,stam:100,inv:0});
    };
    const room=async(kind,seed)=>{play(2);if(!g.previewRoom(kind,seed))throw new Error('no preview '+kind);for(let i=0;i<46;i++)g.ROOMS.update(1/60,idle);tick(2)};
    switch(scene){
      case 'title':break;
      case 'play':play();break;
      case 'room-walk':await room('kiln',7);break;
      case 'room-table':{
        await room('moose',7);
        for(let i=0;i<27;i++)g.ROOMS.update(1/60,{my:-1});
        g.ROOMS.update(1/60,{});g.ROOMS.update(1/60,{press:true});g.ROOMS.update(1/60,{});if(g.ROOMS.controlMode()!=='table')throw new Error('moose table mode not reached '+JSON.stringify({m:g.ROOMS.controlMode(),st:g.state,ri:g.roomInput(),rp:g.roomPaused,t:JSON.stringify(g.touch),ae:document.activeElement?.id,mp:g.MP.on,chat:document.getElementById('chat').hidden}));
        break}
      case 'room-choice':{
        await room('mirror',777);
        const s=g.ROOMS.state();Object.assign(s,s.canAim);
        g.ROOMS.update(1/60,{press:true});g.ROOMS.update(1/60,{});
        while(s.t<s.mir.CHOICE+.2)g.ROOMS.update(1/60,{});
        break}
      case 'room-read':await room('bathroom',7);g.ROOMS.state().sit=true;break;
      case 'talk':play();g.openTalk({type:'keeper',ph:0});tick(2);break;
      case 'pause':play();g.pause();tick(2);break;
      case 'dead':play();g.P.hp=0;g.die();tick(2);break;
      case 'lobbyPaused':break;
      case 'roomPaused':await room('kiln',7);break;
    }
    tick(2);
    return {state:g.state,mode:g.state==='room'?g.ROOMS.controlMode():'',kind:g.state==='room'?g.ROOMS.kind:''};
  },scene);

  // Observable effects of one input.
  const sig=()=>page.evaluate(()=>{
    const g=__game,vis=id=>{const e=document.getElementById(id);return !!e&&!e.hidden&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none'};
    let ri={};try{if(g.state==='room')ri=Object.fromEntries(Object.entries(g.roomInput()).filter(([,v])=>v&&typeof v!=='object'&&v!==0).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(1):v]))}catch(e){}
    return {
      state:g.state,lobbyPaused:g.lobbyPaused,roomPaused:g.roomPaused,station:g.activeStation||'',
      mode:g.state==='room'?g.ROOMS.controlMode():'',kind:g.state==='room'?g.ROOMS.kind:'',
      toast:document.getElementById('toast').textContent,
      vis:['pause','talk','dead','lobbyPause','chat','phone','journal','leaveAsk'].filter(vis).join(','),
      body:[...document.body.classList].filter(c=>c!=='playing').sort().join(' '),
      keys:Object.keys(g.keys).filter(k=>g.keys[k]).join(','),
      ri,jumpQ:+(g.P.jumpQ||0)>0,sel:g.pot.sel,depth:g.R.depth,
      emote:g.EMO.id,hedge:+(g.fx.hedge||0)>0,touch:[g.touch.jump,g.touch.crouch,g.touch.act,g.touch.talk].map(Boolean).join(''),
      talk:g.talk?g.talk.sel:null,wcur:g.W&&(g.W.cur??g.W.sel??null),
    };
  });
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));

  for(const scene of SCENES){
    await boot();
    const rec=out[scene]={};
    const run=async(label,action,after)=>{
      const info=await setup(scene);
      if(scene==='pause'||scene==='lobbyPaused'||scene==='roomPaused'){
        // These scenes are entered by the pointer-lock-lost path; a fresh one needs >300 ms before Esc counts.
        if(scene==='lobbyPaused')await page.evaluate(()=>{__game.simLockLost()});
        else if(scene==='roomPaused')await page.evaluate(()=>{__game.simLockLost()});
        await sleep(330);
      }
      await page.evaluate(a=>new Function('return '+a)()(),action.press);
      await page.evaluate(()=>tick(2));
      const s=await sig();
      await page.evaluate(a=>new Function('return '+a)()(),action.release);
      await page.evaluate(()=>tick(2));
      rec[label]={...s};
      if(!rec.__scene)rec.__scene=info;
    };
    for(const code of KEYS)await run('key:'+code,{
      press:`()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'${code}',key:'${code}',bubbles:true,cancelable:true}))`,
      release:`()=>window.dispatchEvent(new KeyboardEvent('keyup',{code:'${code}',key:'${code}',bubbles:true}))`});
    for(const b of BUTTONS)await run('pad:'+b,{
      press:`()=>{window.pressedPad=[${b}];tick(1)}`,release:`()=>{window.pressedPad=[];tick(1)}`});
    for(const id of TOUCH)await run('touch:'+id,{
      press:`()=>document.getElementById('${id}').dispatchEvent(new Event('touchstart',{bubbles:true,cancelable:true}))`,
      release:`()=>document.getElementById('${id}').dispatchEvent(new Event('touchend',{bubbles:true,cancelable:true}))`});
    console.log('scene',scene,JSON.stringify(rec.__scene));
  }
}finally{
  await browser.close();server.close?.();
}

// ---- behaviors that are not a single binding -------------------------------------------------
let extraFails=0;
const check=(ok,what)=>{console.log((ok?'ok   ':'FAIL ')+what);if(!ok)extraFails++};
if(!process.env.SCENES){
  const b2=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const srv2=await serve(fileURLToPath(new URL('../',import.meta.url)));
  try{
    const init=()=>{
      localStorage.setItem('emberdeep.quality','"low"');window.__norender=true;
      window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 0};window.testClock=performance.now();
      window.tick=(n=2)=>{for(let i=0;i<n;i++)window.nextFrame(window.testClock+=1000/60)};
    };
    const boot=async page=>{
      await page.goto(srv2.url+'index.html?intro=0');
      await page.waitForFunction(()=>window.__game?.hub);
      for(let i=0;i<400&&!await page.evaluate(()=>{tick(6);return __game.hub.lobbyReady});i++)await new Promise(r=>setTimeout(r,60));
    };
    // desktop: the click that grabs the pointer is not a press; typing in a field is not a binding
    const dctx=await b2.newContext({viewport:{width:800,height:500}});await dctx.addInitScript(init);
    const d=await dctx.newPage();await boot(d);
    await d.evaluate(()=>{const g=__game;g.startRun('ROOMCONTROLS',2,true);tick(2);g.previewRoom('kiln',7);for(let i=0;i<46;i++)g.ROOMS.update(1/60,{});tick(2)});
    await d.evaluate(()=>{document.getElementById('game')||0;const c=document.querySelector('canvas');c.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}));tick(2)});
    check(!await d.evaluate(()=>__game.roomInput().press),'room: a click without pointer lock (the re-capture click) is not a press');
    await d.evaluate(()=>{window.dispatchEvent(new MouseEvent('mouseup',{button:0}));tick(1);
      const c=document.querySelector('canvas');Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>c});
      c.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}));tick(1)});
    check(await d.evaluate(()=>__game.roomInput().press),'room: a click while the pointer is captured still presses');
    await d.evaluate(()=>{window.dispatchEvent(new MouseEvent('mouseup',{button:0}));delete document.pointerLockElement;tick(1)});
    // a reply list open in a room takes Q to shut itself; the room's `alternate` (also Q) must not see that press
    const q=await d.evaluate(()=>{
      const g=__game,S=g.ROOMS.state(),send=t=>window.dispatchEvent(new KeyboardEvent(t,{code:'KeyQ',key:'q',bubbles:true,cancelable:true}));
      let open=true;S.listKey=e=>{if(!open||e.code!=='KeyQ')return false;open=false;return true};
      send('keydown');const taken=!open&&!g.roomInput().alternate;send('keyup');
      send('keydown');const after=g.roomInput().alternate;send('keyup');delete S.listKey;
      return {taken,after}});
    check(q.taken,'room: Q that shuts a reply list is not also alternate');
    check(q.after,'room: Q is alternate again once the list is shut');
    // in an archive visit (a mastery challenge) an open reply list takes T and Esc; they ask to leave once it is shut.
    // Its own page with real frames: the loading screen queues animation frames that the ticked pages would drop.
    // Keys are ignored until that screen is gone.
    const actx=await b2.newContext({viewport:{width:800,height:500}});await actx.addInitScript(()=>{localStorage.setItem('emberdeep.quality','"low"');window.__norender=true});
    const a=await actx.newPage();await a.goto(srv2.url+'index.html?intro=0');
    await a.waitForFunction(()=>window.__game?.hub.lobbyReady,null,{timeout:120000});
    await a.evaluate(()=>{const g=__game;g.MP.guest=true;g.MP.hostId='h';g.mpRecv({k:'doorStudyStart',id:'kiln',seed:'FIELDWORK-TEST',members:[]},'h');g.MP.guest=false});
    await a.waitForFunction(()=>__game.state==='room'&&!document.getElementById('archiveBack').hidden&&document.getElementById('loading').hidden,null,{timeout:120000});
    const visit=await a.evaluate(()=>{
      const g=__game,S=g.ROOMS.state(),send=code=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code,bubbles:true,cancelable:true}))};
      const visiting=()=>g.state==='room'&&!g.leaveAsk.isOpen;
      const took=[];let open=true;Object.defineProperty(S,'listOpen',{configurable:true,get:()=>open});S.listKey=e=>{if(!open)return false;took.push(e.code);return true};
      send('KeyT');send('Escape');const stayed=visiting()&&took.join()==='KeyT,Escape';
      open=false;send('KeyT');return {stayed,finished:g.leaveAsk.isOpen}});
    check(visit.stayed,'archive room: T and Esc go to an open reply list, not the leave window');
    check(visit.finished,'archive room: T asks to leave once the list is shut');
    await actx.close();
    const typed=await d.evaluate(()=>{
      const out={};
      for(const [name,make] of Object.entries({textarea:()=>document.createElement('textarea'),select:()=>document.createElement('select'),
        input:()=>document.createElement('input'),editable:()=>{const e=document.createElement('div');e.setAttribute('contenteditable','true');e.tabIndex=0;return e}})){
        const el=make();document.body.appendChild(el);el.focus();
        const before=document.getElementById('toast').textContent;
        el.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',key:'j',bubbles:true,cancelable:true}));
        out[name]=document.getElementById('toast').textContent===before&&!__game.keys.KeyJ;
        el.remove();
      }
      return out});
    for(const [k,v] of Object.entries(typed))check(v,'typing in a '+k+' does not trigger game keys');
    // phone: the on-screen pause button works in the lobby and in a room
    const mctx=await b2.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await mctx.addInitScript(init);
    const m=await mctx.newPage();await boot(m);
    await m.evaluate(()=>{window.dispatchEvent(new Event('touchstart'));tick(4)});
    check(await m.locator('#tPause').isVisible(),'touch: the pause button is visible in the lobby');
    await m.locator('#tPause').tap();await m.evaluate(()=>tick(2));
    check(await m.evaluate(()=>__game.lobbyPaused||!!__game.activeStation),'touch: the lobby pause button pauses (or opens ship settings)');
    await m.evaluate(()=>{if(__game.lobbyPaused)__game.lobbyPauseHide(false);else __game.hub.intro?.active&&document.getElementById('shipSettings')&&0;tick(2)});
    await m.evaluate(()=>{const g=__game;if(g.activeStation)g.closeStation();g.startRun('ROOMCONTROLS',2,true);tick(3);g.previewRoom('kiln',7);for(let i=0;i<46;i++)g.ROOMS.update(1/60,{});tick(4)});
    check(await m.locator('#tPause').isVisible(),'touch: the pause button is visible in a door room');
    await m.locator('#tPause').tap();await m.evaluate(()=>tick(3));
    check(await m.evaluate(()=>__game.roomPaused&&__game.state==='room'),'touch: the room pause button pauses the room');
    await m.locator('#resumeBtn').tap();await m.evaluate(()=>tick(3));
    check(await m.evaluate(()=>!__game.roomPaused),'touch: Resume returns to the room');
  }finally{await b2.close();srv2.close()}
}
if(errors.length)console.log('page errors:',[...new Set(errors)].slice(0,5));
const text=JSON.stringify(out,null,1);
if(update||!existsSync(SNAP)){writeFileSync(SNAP,text+'\n');console.log('snapshot written',SNAP);process.exit(0)}
const base=JSON.parse(readFileSync(SNAP,'utf8'));
let diffs=0;
for(const scene of new Set([...Object.keys(base),...Object.keys(out)]))
  for(const label of new Set([...Object.keys(base[scene]||{}),...Object.keys(out[scene]||{})])){
    const a=JSON.stringify(base[scene]?.[label]),b=JSON.stringify(out[scene]?.[label]);
    if(a!==b){diffs++;console.log('DIFF',scene,label,'\n  was',a,'\n  now',b)}
  }
console.log(diffs?`${diffs} binding(s) changed`:'bindings match the snapshot');
process.exit(diffs||extraFails?1:0);
