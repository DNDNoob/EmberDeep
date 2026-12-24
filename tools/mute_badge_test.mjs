// node tools/mute_badge_test.mjs  -- the "Sound off" badge (needs a built index.html)
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';import {serve} from './serve.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),pg=await b.newPage({viewport:{width:1280,height:720}}),errs=[];
pg.on('pageerror',e=>errs.push(String(e)));
await pg.addInitScript(()=>{window.__norender=true});
const srv=await serve(root),load=async()=>{await pg.waitForFunction(()=>window.__game&&window.__game.initAudio)};
await pg.goto(srv.url+'index.html');await load();
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
const badge=pg.locator('#muteBadge'),text=()=>badge.textContent(),state=()=>pg.evaluate(()=>window.__game.state);
ok(await badge.isHidden(),'hidden by default');
await pg.keyboard.press('v');
ok(await badge.isVisible()&&await text()==='Sound off (V)','V mutes and shows "Sound off (V)"');
await pg.keyboard.down('v');await pg.keyboard.down('v');await pg.keyboard.down('v');await pg.keyboard.up('v');
ok(await badge.isHidden(),'holding V flips once (auto-repeat ignored)');
await pg.keyboard.press('v');
await pg.reload();await load();
ok(await badge.isVisible(),'shown from page load after a reload');
// record the gain node the game creates, so the master volume can be read
await pg.addInitScript(()=>{const make=AudioContext.prototype.createGain;window.__gains=[];AudioContext.prototype.createGain=function(){const g=make.call(this);window.__gains.push(g);return g}});
await pg.reload();await load();
await pg.evaluate(()=>{window.__game.startRun('mute',1,true);window.__game.pause()});
ok(await state()==='pause','run paused');
ok(await badge.isVisible(),'visible over the pause panel');
const master=()=>pg.evaluate(()=>window.__gains[0]?.gain.value);
ok(await master()===0,'master gain 0 while muted');
await badge.click({timeout:5000});   // a real click: fails if anything covers the badge
ok(await badge.isHidden(),'clicking the badge unmutes and hides it');
ok(await state()==='pause','still paused');
ok(Math.abs(await master()-0.55)<1e-6,'master gain 0.55 again ('+await master()+')');
ok(await pg.evaluate(()=>document.activeElement?.id!=='muteBadge'&&!document.pointerLockElement),'no focus kept, no pointer lock');
ok(!errs.length,'no page errors '+errs.join(' | '));
await b.close();srv.close();console.log(fails?fails+' FAILED':'all passed');process.exit(fails?1:0);
