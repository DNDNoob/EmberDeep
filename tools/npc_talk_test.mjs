// Talking with the maze's characters in the real page, with a fake AI helper: typed words in the talk panel, words "heard" by the
// microphone path, two characters taking turns, the fallback with no AI, a friend's reply, and the shop still selling.
//   node tools/npc_talk_test.mjs   (build first; SHOTS=<folder> also saves two screenshots of the panel)
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdirSync} from 'node:fs';
import {serve} from './serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const SHOTS=process.env.SHOTS||'';
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const REPLIES=['Onion soup, with the cheese burnt black on top. I could eat it every day.','Mushroom stew for me, and I only check the mushrooms once now.',
  'Keep your torch full and your feet moving.','I sleep behind the anvil where nobody can move my tools.','Three gems and I will tell you a recipe you do not know.','The fire is good tonight. Sit a while.'];
try{
  const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:SHOTS?2:1,permissions:['microphone']});
  await context.addInitScript(()=>{
    localStorage.setItem('emberdeep.quality','"low"');localStorage.setItem('emberdeep.name','"Andy"');localStorage.setItem('emberdeep.wallet','60');
    window.__norender=true;
  });
  const asked=[];let ai=true,n=0;
  await context.route('http://127.0.0.1:7794/**',async route=>{
    const path=new URL(route.request().url()).pathname.split('/').pop();
    if(!ai)return route.abort();
    let body={};try{body=route.request().postDataJSON()}catch{}
    if(path==='talk')asked.push(body);
    const json=path==='talk'?{line:REPLIES[n++%REPLIES.length]}:path==='notes'?{warmth:0,remember:'',news:'',fact:''}:
      path==='choices'?{text:'1. How hot is the forge?\n2. I love soup too.\n3. Save me a bowl!'}:path==='transcribe'?{text:'Do you sell any maps?'}:{};
    await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(json)});
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errors.push(m.text().slice(0,200))});
  const boot=async helper=>{
    await page.goto(server.url+'index.html?intro=0');
    await page.evaluate(on=>localStorage.setItem('emberdeep.brain',on?'true':'false'),helper);
    await page.reload();
    await page.waitForFunction(()=>window.__game?.hub,null,{timeout:120000});
    await page.evaluate(()=>{
      const g=__game;g.startRun('TALKSEED',2,true);
      // the sanctuary: stand by the smith, the brewer beside him, everyone else out of the way
      const F=g.F,P=g.P,smith=F.npcs.find(q=>q.type==='smith'),brewer=F.npcs.find(q=>q.type==='brewer');
      P.x=F.safe.tx+0.5;P.z=F.safe.ty+0.5;P.yaw=0;
      for(const q of F.npcs)if(q!==smith&&q!==brewer){q.x=-50;q.z=-50}
      F.shades.length=0;
      // captions as they appear
      window.captions=[];new MutationObserver(()=>{const t=document.getElementById('toast').textContent;if(/: "/.test(t)&&captions.at(-1)?.t!==t)captions.push({t,at:performance.now()})})
        .observe(document.getElementById('toast'),{childList:true,characterData:true,subtree:true});
    });
    await page.waitForFunction(()=>__game.state==='play');
    await place();
  };
  // both within earshot, the smith the nearer
  const place=()=>page.evaluate(()=>{
    const {F,P}=__game,at=(t,dx,dz)=>{const q=F.npcs.find(q=>q.type===t);q.x=P.x+dx;q.z=P.z+dz};
    at('smith',0.55,-0.15);at('brewer',0.5,0.4);
  });
  const talkTo=type=>page.evaluate(type=>__game.openTalk(__game.F.npcs.find(q=>q.type===type)),type);
  const panelText=()=>page.textContent('#talkText');
  const shot=async name=>{
    if(!SHOTS)return;mkdirSync(SHOTS,{recursive:true});
    await page.evaluate(()=>{window.__norender=false});await page.waitForTimeout(1500);
    await page.screenshot({path:SHOTS+'/'+name+'.png'});await page.evaluate(()=>{window.__norender=true});
  };

  await boot(true);
  // ---- typed, in the panel ----
  await talkTo('smith');
  assert(await page.isVisible('#talkSay'),'the text box shows');
  assert.notEqual(await page.evaluate(()=>document.activeElement.id),'talkSay','the box does not take focus by itself');
  const opts=await page.$$eval('#talkOpts .opt',els=>els.map(e=>e.textContent));
  assert(opts.some(t=>/Forge the Ashen Blade/.test(t)),'the forge is still there');
  assert(await page.$$eval('#talkOpts .tgrp',els=>els.some(e=>e.textContent==='Talk')),'and a Talk section');
  await shot('1-panel');
  await page.keyboard.press('KeyT');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'talkSay','T goes to the box');
  assert.equal(await page.inputValue('#talkSay'),'','without typing a t');
  const before=await page.evaluate(()=>({x:__game.P.x,z:__game.P.z,w:__game.wallet,sel:__game.talk.sel,state:__game.state}));
  await page.keyboard.type('123 wwsse q  what do you eat');
  assert.deepEqual(await page.evaluate(()=>({x:__game.P.x,z:__game.P.z,w:__game.wallet,sel:__game.talk.sel,state:__game.state})),before,'typing does not move, pick or buy');
  await page.fill('#talkSay','What do you like to eat down here?');await page.keyboard.press('Enter');
  await page.waitForFunction(r=>document.getElementById('talkText').textContent.startsWith(r),REPLIES[0],{timeout:20000});
  assert.equal(await page.textContent('#talkYou'),'You: What do you like to eat down here?');
  assert.equal(asked[0].words,'What do you like to eat down here?');assert.equal(asked[0].short,'Gorrum');assert(/floor 2/.test(asked[0].scene),asked[0].scene);
  assert(await page.evaluate(()=>__game.npcTalk.speaks(__game.F.npcs.find(q=>q.type==='smith'))),'his body talks');
  // ---- the AI's follow-ups take the ready replies' places, as text ----
  await page.waitForFunction(()=>/I love soup too/.test(document.getElementById('talkOpts').textContent),null,{timeout:20000});
  await shot('2-reply');
  // ---- the Speak row: voice goes on, one listen, delivered as heard ----
  await page.click('#talkOpts .opt:has-text("Speak (hold C)")');
  await page.waitForFunction(()=>/Listening/.test(document.getElementById('talkOpts').textContent),null,{timeout:30000});
  await page.waitForFunction(()=>document.getElementById('talkYou').textContent==='You: Do you sell any maps?',null,{timeout:30000});
  assert.equal(await page.evaluate(()=>__game.state),'talk');
  await page.waitForFunction(()=>/Speak \(hold C\)/.test(document.getElementById('talkOpts').textContent));
  await page.evaluate(()=>__game.mpVoiceSet('off'));
  await page.focus('#talkSay');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>__game.state),'talk','Esc leaves the box first');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>__game.state),'play','then the panel');

  // ---- someone met before greets ----
  await talkTo('smith');
  assert(/Andy/.test(await panelText()),'greets by name: '+await panelText());
  // ---- the shop still sells ----
  const w0=await page.evaluate(()=>__game.wallet);
  await page.click('#talkOpts .opt:has-text("Forge the Ashen Blade")');
  assert.equal(await page.evaluate(()=>__game.wallet),w0-15,'bought the sword');
  assert(/There\. The Ashen Blade/.test(await panelText()),'with the forge line');
  await page.evaluate(()=>__game.closeTalk());

  // ---- out loud: two characters take turns (heard() is what the listener calls) ----
  await page.waitForTimeout(3000);
  await place();
  await page.evaluate(()=>{captions.length=0;__game.npcTalk.heard('Hello you two, how are you both today?')});
  await page.waitForFunction(()=>captions.length>=2,null,{timeout:40000});
  const c=await page.evaluate(()=>captions);
  assert(/^(Gorrum|Fennick): "/.test(c[0].t)&&/^(Gorrum|Fennick): "/.test(c[1].t)&&c[0].t.split(':')[0]!==c[1].t.split(':')[0],'two different characters: '+c.map(x=>x.t).join(' / '));
  const words=c[0].t.split('"')[1].split(/\s+/).length,read=1000*Math.max(2,Math.min(9,1.2+0.32*words));
  assert(c[1].at-c[0].at>=read-150,`the second waits for the first (${Math.round(c[1].at-c[0].at)} ms, needs ${read})`);
  assert(/hold|hear/i.test(await page.textContent('#earLine'))===false,'no ear line with the mic off');

  // ---- the microphone: heard only while someone is in earshot ----
  await page.evaluate(()=>__game.mpVoiceSet('open'));
  await page.waitForFunction(()=>/can hear you/.test(document.getElementById('earLine').textContent),null,{timeout:20000})
  assert(await page.evaluate(()=>__game.npcTalk.copy.getAudioTracks().every(t=>t.enabled)&&!__game.VOX.stream.getAudioTracks()[0].enabled),'the characters\' copy is live, the friends\' track is not');
  await page.evaluate(()=>{for(const q of __game.F.npcs)q.x+=30});
  await page.waitForFunction(()=>!document.getElementById('earLine').textContent&&__game.npcTalk.copy.getAudioTracks().every(t=>!t.enabled));
  await page.evaluate(()=>{for(const q of __game.F.npcs)q.x-=30});
  await place();
  await page.evaluate(()=>__game.mpVoiceSet('ptt'));
  await page.waitForFunction(()=>/^Hold C to talk to (Gorrum|Fennick)$/.test(document.getElementById('earLine').textContent),null,{timeout:20000})
  await page.evaluate(()=>__game.mpVoiceSet('off'));
  await page.waitForFunction(()=>!document.getElementById('earLine').textContent&&!__game.npcTalk.copy);

  // ---- a friend's reply ----
  await page.waitForTimeout(8000);
  await page.evaluate(()=>{captions.length=0;const F=__game.F,i=F.npcs.findIndex(q=>q.type==='smith');
    __game.mpRecv({k:'nsay',d:__game.R.depth,t:'smith',i,line:'Keep the sharp end away from you.',n:'Sam'},'friend1');
    __game.mpRecv({k:'nsay',d:__game.R.depth,t:'brewer',i,line:'wrong type',n:'Sam'},'friend1');
    __game.mpRecv({k:'nsay',d:__game.R.depth,t:'smith',i:'0',line:{},n:5},'friend1')});
  await page.waitForFunction(()=>captions.length);
  assert.deepEqual(await page.evaluate(()=>captions.map(x=>x.t)),['Gorrum, to Sam: "Keep the sharp end away from you."']);

  // ---- a door room's own people: o.exchange and o.onVoice are these two ----
  await page.evaluate(()=>{
    __game.previewRoom('kiln');
    const lines=window.roomLines=[],person={id:'potter',name:'Moss the Potter',short:'Moss',dist:2,facing:1,persona:{id:'potter',name:'Moss the Potter',short:'Moss'}};
    const talk=__game.npcTalk.roomExchange({voiceOf:()=>({speaker:''}),onLine:l=>lines.push(l.line)});
    __game.npcTalk.onVoice({near:()=>[person],hear:w=>talk.hear(w,[person]),saying:()=>[]});
    return __game.mpVoiceSet('open');
  });
  await page.waitForFunction(()=>__game.state==='room'&&document.getElementById('earLine').textContent==='Moss can hear you',null,{timeout:60000});
  await page.evaluate(()=>__game.npcTalk.heard('What are you making today?'));
  await page.waitForFunction(()=>roomLines.length===1,null,{timeout:20000});
  await page.evaluate(()=>__game.mpVoiceSet('off'));

  // ---- no AI: their own words, not the shop's ----
  ai=false;await boot(false);
  await talkTo('brewer');
  const stock=await panelText();
  await page.click('#talkSay');await page.fill('#talkSay','What do you eat?');
  const t0=Date.now();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>/stew/i.test(document.getElementById('talkText').textContent),null,{timeout:8000});
  assert(Date.now()-t0<6000,'at once');assert.notEqual(await panelText(),stock);
  assert.deepEqual(errors,[]);
  console.log('npc talk ok: typed, keys kept in the box, shop, two voices in turn, microphone gating, friend reply, room hooks, no-AI fallback');
}finally{await browser.close();server.close?.()}
