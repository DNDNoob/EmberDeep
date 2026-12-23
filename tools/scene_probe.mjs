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
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'..');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:(process.argv[i+1]&&!process.argv[i+1].startsWith('--')?process.argv[i+1]:true)};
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
const pad=(s,n)=>String(s??'-').padStart(n);
for(const name of names){
  const t0=Date.now();
  await page.evaluate(([name,o])=>window.__probe.start(name,o),[name,{frames:FRAMES,shots:true,enterTimeout:+arg('enter-timeout',300)*1000,only:arg('segments')?String(arg('segments')).split(','):null,breakdown:BD===true||BD==='all'?true:BD?String(BD).split(','):false}]);
  let seen='';
  for(;;){
    await page.waitForTimeout(2000);
    const s=await page.evaluate(()=>({...window.__probe.status}));
    const line=`${s.segment} ${s.phase} ${s.progress||''}`;
    if(line!==seen){seen=line;process.stderr.write(`  [${name} +${Math.round((Date.now()-t0)/1000)}s] ${line}\n`)}
    if(s.state!=='running'){if(s.error)console.log(s.error);break}
    if(Date.now()-t0>3600000){console.log(name+': gave up after an hour');break}
  }
  const r=await page.evaluate(name=>window.__probe.results[name],name);
  if(!r){console.log(name+': no result');continue}
  for(const s of r.segments||[])if(s.shot){writeFileSync(join(SHOTS,`${name}-${s.name}.jpg`),Buffer.from(s.shot.split(',')[1],'base64'));delete s.shot}
  out[name]=r;
  console.log(`\n=== ${name}  (${Math.round((Date.now()-t0)/1000)} s)  quality ${r.quality}, buffer ${r.buffer?.w}x${r.buffer?.h}, GPU timer ${r.gpuTimer}`);
  if(r.error){console.log(r.error);continue}
  console.log('entry',JSON.stringify(r.entry));
  console.log('segment               update med/p95/max     submit med   total med/p95/max      gpu med   calls med/max     tris med/max       progs linked');
  for(const s of r.segments){
    if(s.error){console.log(s.name.padEnd(20),'ERROR',s.error.split('\n').slice(0,3).join(' | '));continue}
    console.log(s.name.padEnd(20),pad(`${s.update?.med}/${s.update?.p95}/${s.update?.max}`,20),pad(s.submit?.med,10),pad(`${s.total?.med}/${s.total?.p95}/${s.total?.max}`,22),
      pad(s.gpu?.med,8),pad(`${s.calls?.med}/${s.calls?.max}`,13),pad(`${s.tris?.med}/${s.tris?.max}`,19),pad(s.programs,6),pad(s.programsLinked,6),s.cutShort||'');
    console.log('   ',JSON.stringify(s.note));
    if(s.breakdown){const b=s.breakdown;console.log('    breakdown base',b.baselineMs,'end',b.baselineEndMs,'unavailable',b.unavailable);
      for(const f of b.features)console.log('      off',f.off.padEnd(44),'saves',f.saved);
      for(const g of b.groups)console.log('      hide saves',pad(g.saved,8),g.what)}
  }
}
if(arg('json'))writeFileSync(arg('json'),JSON.stringify(out,null,1));
if(errors.length)console.log('\npage errors:',[...new Set(errors)].slice(0,10));
await browser.close();server.close();
