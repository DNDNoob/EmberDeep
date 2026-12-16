// Settings > "Run AI on this computer" in the real page: a tick made before the game finished starting, and one made afterwards,
// are both saved, shown in every panel that has the checkbox, and still there after a reload.   node tools/early_ai_setting_test.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=fileURLToPath(new URL('../index.html',import.meta.url));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
  const p=await (await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1})).newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const read=()=>p.evaluate(()=>({saved:localStorage.getItem('emberdeep.localAi'),
    shown:[...document.querySelectorAll('.localAiChk')].filter(e=>!e.closest('.shared-terminal')).map(e=>e.checked)}));
  const pick=v=>p.evaluate(v=>{const s=document.querySelector('#pause .localAiChk');s.checked=v;s.dispatchEvent(new Event('change',{bubbles:true}))},v);
  const started=()=>p.waitForFunction(()=>typeof window.__game==='object'&&!window.__earlyAi,null,{timeout:60000});

  // 1. ticked as soon as the control exists, before the game script has run
  await p.addInitScript(()=>{
    if(localStorage.getItem('__t'))return;localStorage.setItem('__t','1');
    const iv=setInterval(()=>{const s=document.querySelector('#pause .localAiChk');
      if(s){clearInterval(iv);window.__gameAtPick=typeof window.__game;s.checked=true;s.dispatchEvent(new Event('change',{bubbles:true}))}},0);
  });
  await p.goto('file://'+url,{waitUntil:'commit'});await started();
  assert.equal(await p.evaluate(()=>window.__gameAtPick),'undefined','the pick was made before the game started');
  let s=await read();
  assert.equal(s.saved,'true','an early pick is saved');assert.deepEqual([...new Set(s.shown)],[true],'and shown in every panel');

  // 2. off after start, then on again
  await pick(false);s=await read();assert.equal(s.saved,'false');assert.deepEqual([...new Set(s.shown)],[false]);
  await pick(true);s=await read();assert.equal(s.saved,'true');assert.deepEqual([...new Set(s.shown)],[true]);

  // 3. a reload keeps it
  await p.reload();await started();
  s=await read();assert.equal(s.saved,'true');assert.deepEqual([...new Set(s.shown)],[true],'still on after a reload');
  assert.deepEqual(errors,[]);
  console.log('early AI setting ok: early pick, later pick and reload');
}finally{await b.close()}
