// node tools/scene_probe_gpu.mjs [--page old=..\old\index.html --page new=index.html] [--only floor42,hamlet] [--segments a,b]
//                                [--w 1920] [--h 1080] [--frames 180] [--quality high] [--breakdown segment,segment|all]
//                                [--json out.json] [--shots dir] [--expect-gpu NVIDIA] [--live floor42[/walk-near] [--seconds 10]]
//                                [--timeout 600] [--enter-timeout 300] [--browser path] [--headless] [--software]
// Runs the in-page probe (tools/scene_probe.js) on this computer's graphics card, in the installed Chrome or Edge. Needs only Node 22+
// (built-in WebSocket): no npm packages, no Playwright; the browser is driven over the DevTools protocol. It gets its own empty profile
// in a temp folder (your saves, logins and open browser are not touched), which is deleted afterwards.
// Each --page is label=path (an index.html, or an http URL); with two or more, every scenario runs on each in turn and the table
// compares them. Every run starts from a fresh page load with the browser's shader caches off, so builds are compared cold.
// An older build: put its index.html in a folder of its own (git show <commit>:index.html > old\index.html); files it does not have
// there (music/ ...) are served from this repository.
// --live plays one segment for --seconds on the game's own animation frame loop (capped at the screen's refresh rate) instead of the
// measured runs (which still happen if --only is given too). --headless --software are for testing this script without a graphics card.
import {spawn,execFileSync} from 'node:child_process';
import {existsSync,statSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,basename,join} from 'node:path';
import {serve} from './serve.mjs';
import {argReader,list,breakdownOption,runProbe,saveShots,printComparison} from './scene_probe_report.mjs';

if(typeof WebSocket!=='function'){console.error('This needs Node 22 or newer (no built-in WebSocket in '+process.version+').');process.exit(1)}
const here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,'..');
const arg=argReader();
const text=(k,d)=>{const v=arg(k,d);if(v===true){console.error('--'+k+' needs a value');process.exit(1)}return v};
const number=(k,d)=>{const v=+text(k,d);if(!(v>0)){console.error('--'+k+' needs a number above 0');process.exit(1)}return v};
const W=number('w',1920),H=number('h',1080),FRAMES=number('frames',180),SECONDS=number('seconds',10);
const TIMEOUT=number('timeout',600)*1000,ENTER=number('enter-timeout',300)*1000,QUALITY=text('quality','high');
const JSON_OUT=text('json',null),SHOTS=text('shots',null),EXPECT=text('expect-gpu',null),LIVE=text('live',null),BD=arg('breakdown',false);
const HEADLESS=!!arg('headless',false),SOFTWARE=!!arg('software',false);

/* ---------- the builds to measure ---------- */
const pageArgs=arg.all('page');
const pages=(pageArgs.length?pageArgs:[join(repo,'index.html')]).map((spec,i,all)=>{
  const m=/^([\w.-]+)=(.+)$/.exec(spec),where=m?m[2]:spec,label=m?m[1]:all.length>1?'page'+(i+1):'build';
  if(/^https?:\/\//i.test(where))return {label,where,url:where};
  const file=resolve(where);
  if(!existsSync(file)||!statSync(file).isFile()){console.error('--page: no such file: '+file);process.exit(1)}
  return {label,where:file,file};
});
if(new Set(pages.map(p=>p.label)).size!==pages.length){console.error('--page: give each build its own label (label=path)');process.exit(1)}

/* ---------- finding and starting the browser ---------- */
function findBrowser(){
  const given=text('browser',null);
  if(given){if(!existsSync(given)){console.error('--browser: no such file: '+given);process.exit(1)}return resolve(given)}
  let places;
  if(process.platform==='win32'){
    const roots=[process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean);
    places=[['Google','Chrome','Application','chrome.exe'],['Microsoft','Edge','Application','msedge.exe']].flatMap(p=>roots.map(r=>join(r,...p)));
  }else if(process.platform==='darwin'){
    places=['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  }else places=['/opt/pw-browsers/chromium','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/microsoft-edge'];
  const found=places.find(p=>existsSync(p));
  if(!found){console.error('No Chrome or Edge found. Looked in:\n  '+places.join('\n  ')+'\nGive the path with --browser.');process.exit(1)}
  return found;
}
const BROWSER=findBrowser();
const pause=ms=>new Promise(ok=>setTimeout(ok,ms));

// one DevTools socket: send(method,params,timeout) and on(event,fn)
function connect(url){
  return new Promise((ok,fail)=>{
    const ws=new WebSocket(url),waiting=new Map(),handlers={};
    let id=0,open=false;
    const api={
      get open(){return open},
      on(event,fn){handlers[event]=fn},
      send(method,params={},timeout=60000){
        if(!open)return Promise.reject(new Error('the browser is gone'));
        return new Promise((done,no)=>{
          const n=++id,timer=setTimeout(()=>{waiting.delete(n);no(new Error('the page did not answer '+method+' in time'))},Math.max(1000,timeout));
          waiting.set(n,{done,no,timer});
          ws.send(JSON.stringify({id:n,method,params}));
        });
      },
      close(){open=false;try{ws.close()}catch(e){}},
    };
    const drop=why=>{open=false;for(const w of waiting.values()){clearTimeout(w.timer);w.no(new Error(why))}waiting.clear()};
    ws.onopen=()=>{open=true;ok(api)};
    ws.onerror=()=>{if(!open)fail(new Error('could not connect to the browser'));drop('the connection to the browser failed')};
    ws.onclose=()=>drop('the browser closed');
    ws.onmessage=e=>{
      const m=JSON.parse(e.data);
      if(m.id){const w=waiting.get(m.id);if(!w)return;waiting.delete(m.id);clearTimeout(w.timer);if(m.error)w.no(new Error(m.error.message));else w.done(m.result)}
      else handlers[m.method]?.(m.params);
    };
  });
}

let session=null;   // the one browser this script started
const errors=new Set();
async function launch(){
  const profile=mkdtempSync(join(tmpdir(),'emberdeep-probe-'));
  const flags=[
    '--user-data-dir='+profile,'--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--force_high_performance_gpu','--mute-audio',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion','--disable-extensions','--disable-sync','--disable-background-networking',
    '--disable-gpu-shader-disk-cache','--disable-gpu-program-cache',   // every build compiles its own shaders, every time
    '--window-size=1280,720','--window-position=20,20',
    ...(HEADLESS?['--headless=new']:[]),
    ...(SOFTWARE?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']:[]),
    ...(process.getuid?.()===0?['--no-sandbox']:[]),   // Chromium refuses to run as root with its sandbox (linux test machines)
    'about:blank',
  ];
  const s={profile,child:null,page:null,browser:null,log:'',failed:null};
  session=s;
  s.child=spawn(BROWSER,flags,{stdio:['ignore','ignore','pipe'],detached:process.platform!=='win32'});
  s.child.on('error',e=>{s.failed=e});
  s.child.stderr.on('data',d=>{s.log=(s.log+d).slice(-2000)});
  // the browser writes the port it chose (and its own socket path) here
  let port='',path='';
  for(const t0=Date.now();;){
    try{[port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')}catch(e){}
    if(port&&path)break;
    if(s.failed||Date.now()-t0>60000)throw new Error('the browser did not start: '+(s.failed?.message||s.log||'no DevToolsActivePort after 60 s'));
    await pause(100);
  }
  s.browser=await connect(`ws://127.0.0.1:${port}${path.trim()}`);
  let target=null;
  for(let i=0;i<50&&!target;i++){
    target=(await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page');
    if(!target)await pause(100);
  }
  if(!target)throw new Error('the browser opened no page');
  s.page=await connect(target.webSocketDebuggerUrl);
  s.page.on('Runtime.exceptionThrown',p=>errors.add(String(p.exceptionDetails.exception?.description||p.exceptionDetails.text).split('\n')[0]));
  s.page.on('Runtime.consoleAPICalled',p=>{
    if(p.type!=='error')return;
    const line=p.args.map(a=>a.value??a.description??'').join(' ').split('\n')[0];
    if(!/Failed to load resource|fabrication/.test(line))errors.add(line);
  });
  s.page.on('Page.javascriptDialogOpening',()=>s.page.send('Page.handleJavaScriptDialog',{accept:true}).catch(()=>{}));
  await s.page.send('Runtime.enable');await s.page.send('Page.enable');
  await s.page.send('Page.addScriptToEvaluateOnNewDocument',{source:`try{localStorage.setItem('emberdeep.quality',${JSON.stringify(JSON.stringify(QUALITY))})}catch(e){}`});
  s.version=(await s.browser.send('Browser.getVersion')).product;
  return s;
}
// ends the browser this script started (and only that one) and deletes its profile
async function quit(){
  const s=session;session=null;
  if(!s)return;
  const exited=()=>!s.child||s.child.exitCode!==null||s.child.signalCode!==null||!!s.failed;
  if(s.browser?.open){
    await s.browser.send('Browser.close',{},5000).catch(()=>{});
    for(let i=0;i<50&&!exited();i++)await pause(100);
  }
  s.page?.close();s.browser?.close();
  if(!exited()){
    try{
      if(process.platform==='win32')execFileSync('taskkill',['/pid',String(s.child.pid),'/t','/f'],{stdio:'ignore'});
      else process.kill(-s.child.pid,'SIGKILL');
    }catch(e){}
  }
  for(let i=0;i<40;i++){
    try{rmSync(s.profile,{recursive:true,force:true});return}catch(e){await pause(250)}   // Windows lets go of the files a moment later
  }
  console.error('could not delete the temporary profile '+s.profile);
}

/* ---------- a page, as runProbe wants it ---------- */
let deadline=0;
const page={
  async evaluate(fn,arg){
    const expression=typeof fn==='string'?fn:`(${fn})(${arg===undefined?'':JSON.stringify(arg)})`;
    if(!session?.page)throw new Error('the browser is gone');
    const r=await session.page.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},deadline-Date.now());
    if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  },
};
const PROBE=readFileSync(join(here,'scene_probe.js'),'utf8');
async function open(build){
  if(!session?.page?.open){await quit();await launch()}
  const send=(m,p)=>session.page.send(m,p,deadline-Date.now());
  await send('Page.navigate',{url:'about:blank'});
  const url=new URL(build.url);url.searchParams.set('intro','0');
  const nav=await send('Page.navigate',{url:url.href});
  if(nav.errorText)throw new Error('could not load '+url.href+': '+nav.errorText);
  for(;;){
    let ready=false;
    try{ready=await page.evaluate("location.href!=='about:blank'&&!!window.__game?.previewRoom")}
    catch(e){if(!session.page.open||Date.now()>deadline)throw e}   // the page is between documents
    if(ready)break;
    if(Date.now()>deadline)throw new Error('the game did not come up');
    await pause(250);
  }
  await page.evaluate(PROBE+'\n;undefined');
  await page.evaluate(([w,h])=>window.__probe.view(w,h),[W,H]);
}
const readGpu=()=>page.evaluate(()=>{
  const gl=window.__game.renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');
  return {renderer:String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)),vendor:String(gl.getParameter(e?e.UNMASKED_VENDOR_WEBGL:gl.VENDOR)),
    gpuTimer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};
});
function warnings(gpu){
  const out=[];
  if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu.renderer))out.push('SOFTWARE RENDERER: no graphics card is being used. The times below mean NOTHING.');
  if(EXPECT&&!(gpu.renderer+' '+gpu.vendor).toLowerCase().includes(EXPECT.toLowerCase()))
    out.push(`expected a GPU matching "${EXPECT}" but got "${gpu.renderer}". On a Windows laptop: Settings > System > Display > Graphics, add `+
      `${basename(BROWSER)}, choose "High performance", plug in the charger and run again.`);
  if(!gpu.gpuTimer)out.push('no GPU timer in this browser: the "GPU ms" rows stay empty.');
  return out;
}
const loud=lines=>{if(lines.length)console.log('\n'+'!'.repeat(100)+'\n'+lines.map(l=>'!!  '+l).join('\n')+'\n'+'!'.repeat(100))};

/* ---------- results ---------- */
const report={meta:{date:new Date().toISOString(),platform:process.platform,browser:BROWSER,version:null,gpu:null,warnings:[],
  options:{w:W,h:H,frames:FRAMES,quality:QUALITY,headless:HEADLESS,software:SOFTWARE},pages:pages.map(p=>({label:p.label,page:p.where}))},runs:{},live:{}};
for(const p of pages)report.runs[p.label]={};
function save(){
  if(!JSON_OUT)return;
  mkdirSync(dirname(resolve(JSON_OUT)),{recursive:true});
  writeFileSync(JSON_OUT+'.tmp',JSON.stringify(report,null,1));renameSync(JSON_OUT+'.tmp',JSON_OUT);
}
let failed=false;
function seeGpu(gpu){
  if(report.meta.gpu)return;
  report.meta.gpu=gpu;report.meta.version=session.version;report.meta.warnings=warnings(gpu);
  console.log(`\nbrowser: ${session.version}  (${BROWSER})\nGPU:     ${gpu.renderer}\nvendor:  ${gpu.vendor}`);
  loud(report.meta.warnings);
}
// load a build and hand over; any failure closes the browser so the next run starts clean
async function withPage(build,fn){
  deadline=Date.now()+TIMEOUT;
  try{await open(build);seeGpu(await readGpu());return await fn()}
  catch(e){
    failed=true;console.log(`${build.label}: ${e.message||e}`);await quit();
    return {result:null,error:String(e.message||e)};
  }
}

/* ---------- main ---------- */
const servers=[];
let closing=false;
const close=async()=>{await quit();for(const s of servers.splice(0))s.close()};
for(const sig of ['SIGINT','SIGTERM','SIGHUP','SIGBREAK'])try{process.on(sig,async()=>{if(closing)return;closing=true;save();await close();process.exit(130)})}catch(e){}

try{
  if(SHOTS)mkdirSync(SHOTS,{recursive:true});
  for(const p of pages)if(p.file){
    const server=await serve(dirname(p.file),repo);servers.push(server);
    p.url=server.url+encodeURIComponent(basename(p.file));
  }
  console.log('builds: '+pages.map(p=>p.label+' = '+p.where).join('\n        '));
  deadline=Date.now()+TIMEOUT;
  await open(pages[pages.length-1]);
  seeGpu(await readGpu());
  const all=await page.evaluate(()=>window.__probe.list());
  const [liveName,liveSegment]=LIVE?LIVE.split('/'):[];
  const only=list(arg('only')),segments=list(arg('segments'));
  const unknown=[...(only||[]),...(liveName?[liveName]:[])].filter(n=>!all[n]);
  if(unknown.length)throw new Error('no scenario '+unknown.join(', ')+' (there are: '+Object.keys(all).join(', ')+')');
  const names=LIVE&&!only?[]:(only||Object.keys(all)).filter(n=>!segments||all[n].some(s=>segments.includes(s)));
  if(!LIVE&&!names.length)throw new Error('no segment matches --segments '+segments.join(','));

  for(const name of names){
    const t0=Date.now(),runs=[];
    for(const build of pages){
      const tag=pages.length>1?build.label+' '+name:name;
      const keep=r=>{report.runs[build.label][name]=r};
      const {result,error}=await withPage(build,()=>runProbe(page,name,
        {frames:FRAMES,shots:!!SHOTS,enterTimeout:ENTER,only:segments,breakdown:breakdownOption(BD)},
        {timeoutMs:Math.max(1000,deadline-Date.now()),pollMs:1000,tag,onPartial:keep}));
      const r=result||report.runs[build.label][name]||{scenario:name,segments:[]};
      saveShots(r,SHOTS,pages.length>1?build.label+'-'+name:name);
      if(error){r.error??=error;failed=true;console.log(`${tag}: ${error}`);await quit()}   // the probe may still be busy
      if(r.segments?.some(s=>s.error))failed=true;
      // full resolution has to hold on every build, or they are not being compared
      const low=(r.segments||[]).filter(s=>s.buffer&&(s.buffer.w!==W||s.buffer.h!==H)).map(s=>`${s.name} ${s.buffer.w}x${s.buffer.h}`);
      if(low.length){const w=`${tag}: drawn at another size than ${W}x${H}: ${low.join(', ')}`;report.meta.warnings.push(w);loud([w])}
      keep(r);runs.push({label:build.label,result:r,error});
      save();
    }
    printComparison(name,runs);
    console.log(`  (${Math.round((Date.now()-t0)/1000)} s)`);
  }

  if(LIVE){
    const segment=liveSegment||segments?.find(s=>all[liveName].includes(s))||all[liveName][0];
    console.log(`\n=== live: ${liveName}/${segment}, ${SECONDS} s on the game's own frame loop (capped at the screen's refresh rate)`);
    for(const build of pages){
      const r=await withPage(build,async()=>{
        const started=await page.evaluate(([n,s,o])=>window.__probe.live(n,s,o),[liveName,segment,{seconds:SECONDS,enterTimeout:ENTER}]);
        if(started.error)throw new Error(started.error);
        for(;;){
          await pause(500);
          const s=await page.evaluate(()=>({...window.__probe.status}));
          if(s.state==='error')throw new Error(s.error);
          if(s.state!=='running')break;
          if(Date.now()>deadline)throw new Error('the live check did not finish in time');
        }
        return page.evaluate(()=>window.__probe.results.live);
      });
      report.live[build.label]=r;save();
      if(r.frameMs)console.log(`  ${build.label.padEnd(10)} ${r.fps} fps   frame ms median ${r.frameMs.med}, p95 ${r.frameMs.p95}, max ${r.frameMs.max}   `+
        `frames over 20 ms ${r.over20ms}, over 34 ms ${r.over34ms} of ${r.frames}   ${r.buffer.w}x${r.buffer.h}`+(r.cutShort?'   CUT SHORT: '+r.cutShort:'')+
        (r.resized?`   (resolution put back ${r.resized} times)`:''));
    }
  }

  if(names.length)console.log('\nframe ms = JS update + drawing with the GPU made to finish every frame, so fps (1000/median) is an estimate on the low side.');
  if(report.meta.gpu)console.log('GPU: '+report.meta.gpu.renderer);
  loud(report.meta.warnings);
  if(errors.size){report.meta.pageErrors=[...errors];console.log('\npage errors:',report.meta.pageErrors.slice(0,10))}
  save();
  if(JSON_OUT)console.log('results: '+resolve(JSON_OUT));
  if(SHOTS)console.log('shots:   '+resolve(SHOTS));
}catch(e){
  failed=true;console.error(e.message||e);
}finally{await close()}
process.exitCode=failed?1:0;
