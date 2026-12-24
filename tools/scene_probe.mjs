// node tools/scene_probe.mjs [--only island,floor18] [--segments a,b] [--w 480] [--h 270] [--frames 20] [--quality high] [--shots /tmp/probe-shots]
//                            [--breakdown segment,segment|all] [--json out.json] [--enter-timeout 300]
// Runs the in-page probe (tools/scene_probe.js) headless against the built index.html and prints a table per scenario.
// Headless Chromium draws with a software GPU: this proves the scenarios work (and counts draw calls, triangles and JS time); the frame
// times mean nothing. For real numbers inject tools/scene_probe.js into the game on a real machine (see the header of that file).
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {serve} from './serve.mjs';
import {argReader,list,breakdownOption,runProbe,saveShots,printScenario} from './scene_probe_report.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'..');
const arg=argReader();
const W=+arg('w',480),H=+arg('h',270),FRAMES=+arg('frames',20),SHOTS=arg('shots','/tmp/probe-shots'),QUALITY=arg('quality','high'),BD=arg('breakdown',false);
mkdirSync(SHOTS,{recursive:true});

const server=await serve(root);
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:640,height:360}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|fabrication/.test(m.text()))errors.push(m.text())});
await page.addInitScript(q=>{localStorage.setItem('emberdeep.quality',JSON.stringify(q))},QUALITY);
await page.goto(server.url+'index.html?intro=0');
await page.waitForFunction(()=>window.__game?.previewRoom,null,{timeout:300000});
await page.addScriptTag({path:join(here,'scene_probe.js')});
await page.evaluate(([w,h])=>window.__probe.view(w,h),[W,H]);
const all=Object.keys(await page.evaluate(()=>window.__probe.list()));
const names=arg('only')?String(arg('only')).split(','):all;
const out={};
for(const name of names){
  const t0=Date.now();
  const {result:r,error}=await runProbe(page,name,{frames:FRAMES,shots:true,enterTimeout:+arg('enter-timeout',300)*1000,only:list(arg('segments')),breakdown:breakdownOption(BD)});
  if(error)console.log(error);
  if(!r){console.log(name+': no result');continue}
  saveShots(r,SHOTS,name);
  out[name]=r;
  printScenario(name,r,Math.round((Date.now()-t0)/1000));
}
if(arg('json'))writeFileSync(arg('json'),JSON.stringify(out,null,1));
if(errors.length)console.log('\npage errors:',[...new Set(errors)].slice(0,10));
await browser.close();server.close();
