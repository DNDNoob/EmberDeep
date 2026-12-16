// Settings > "Fabricator planner" in the real page: a pick made before the game finished starting, and one made afterwards,
// are both saved, shown in every panel that has the control, and still there after a reload.   node tools/planner_setting_test.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=fileURLToPath(new URL('../index.html',import.meta.url));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
  const p=await (await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1})).newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const read=()=>p.evaluate(()=>({saved:localStorage.getItem('emberdeep.plannerLarge'),ai:localStorage.getItem('emberdeep.localAi'),
    shown:[...document.querySelectorAll('.plannerSel')].filter(e=>!e.closest('.shared-terminal')).map(e=>e.value)}));
  const pick=v=>p.evaluate(v=>{const s=document.querySelector('#pause .plannerSel');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))},v);
  const started=()=>p.waitForFunction(()=>typeof window.__game==='object'&&!window.__earlyAi,null,{timeout:60000});

  // 1. picked as soon as the control exists, before the game script has run
  await p.addInitScript(()=>{
    if(localStorage.getItem('__t'))return;localStorage.setItem('__t','1');
    const iv=setInterval(()=>{const s=document.querySelector('#pause .plannerSel');
      if(s){clearInterval(iv);window.__gameAtPick=typeof window.__game;s.value='large';s.dispatchEvent(new Event('change',{bubbles:true}))}},0);
  });
  await p.goto('file://'+url,{waitUntil:'commit'});await started();
  assert.equal(await p.evaluate(()=>window.__gameAtPick),'undefined','the pick was made before the game started');
  let s=await read();
  assert.equal(s.saved,'true','an early pick is saved');assert.deepEqual([...new Set(s.shown)],['large'],'and shown in every panel');

  // 2. back to standard after start, then Large again
  await pick('standard');s=await read();assert.equal(s.saved,'false');assert.deepEqual([...new Set(s.shown)],['standard']);
  await pick('large');s=await read();assert.equal(s.saved,'true');assert.deepEqual([...new Set(s.shown)],['large']);

  // 3. a reload keeps it
  await p.reload();await started();
  s=await read();assert.equal(s.saved,'true');assert.deepEqual([...new Set(s.shown)],['large'],'still Large after a reload');
  assert.deepEqual(errors,[]);
  console.log('planner setting ok: early pick, later pick and reload');
}finally{await b.close()}
