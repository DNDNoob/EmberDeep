import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {copyFile,mkdir,mkdtemp,readFile,readdir,realpath,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {promisify} from 'node:util';
import {createFabricationServer} from './fabrication-server.mjs';
import {readFabricationLayout} from './fabrication-layout.mjs';
import {usesFabricationGraph} from './fabrication-planner.mjs';
import {compileFabricationRecipe,fabricationBendAnchors,fabricationEndFrame,fabricationPartDistance} from './fabrication-recipe.mjs';
import {FABRICATION_BAY,FABRICATION_DESK,FABRICATION_SCREEN,decodeFabricationMesh,encodeFabricationMesh,
  readFabricationPlacement} from '../src/fabrication-protocol.js';

const tetrahedron={
  P:Float32Array.of(0,0,0,1,0,0,0,1,0,0,0,1),
  T:Int32Array.of(0,1,2,0,2,3,0,3,1,1,3,2),
};
const vertexColors=Uint8Array.from({length:12},(_,i)=>i*17);
assert.equal(decodeFabricationMesh(encodeFabricationMesh(tetrahedron)).colors,null);
assert.equal(decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors)).figure,false);
assert.deepEqual(decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors)).colors,vertexColors);
assert.equal(decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors,true)).figure,true);
const vertexGloss=Uint8Array.of(0,128,255,0);
assert.deepEqual(decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors,false,vertexGloss)).gloss,vertexGloss);
assert.equal(decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors)).gloss,null);
const vertexOutlines=Uint8Array.from({length:16},(_,i)=>i*17);
const detailedMesh=decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors,false,vertexGloss,vertexOutlines));
assert.deepEqual(detailedMesh.gloss,vertexGloss);
assert.deepEqual(detailedMesh.outlines,vertexOutlines);
assert.equal(decodeFabricationMesh(encodeFabricationMesh(tetrahedron,vertexColors,false,vertexGloss)).outlines,null);

const chrome=process.env.LIFT_BROWSER||[
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
].find(path=>existsSync(path));
assert(chrome,'Set LIFT_BROWSER to a Chromium executable.');
const tempParent=await realpath(tmpdir());
const temp=await mkdtemp(join(tempParent,'emberdeep-fabrication-test-'));
const shots=process.env.SHOTS&&resolve(process.env.SHOTS);
if(shots)await mkdir(shots,{recursive:true});
const customSheet=process.env.FABRICATION_TEST_SHEET;
const compare=process.env.FABRICATION_TEST_COMPARE==='1';
const openText=process.env.FABRICATION_TEST_OPEN_TEXT==='1';
const natural=process.env.FABRICATION_TEST_NATURAL==='1';
const layout=process.env.FABRICATION_TEST_LAYOUT==='1';
const shortPrompts=process.env.FABRICATION_TEST_SHORT_PROMPTS==='1';
const oneCall=process.env.FABRICATION_TEST_ONE_CALL==='1';
const bends=process.env.FABRICATION_TEST_BENDS==='1';
const endDetails=process.env.FABRICATION_TEST_END_DETAILS==='1';
const combined=process.env.FABRICATION_TEST_COMBINED==='1';
const attachments=process.env.FABRICATION_TEST_ATTACHMENTS==='1';
const proportions=process.env.FABRICATION_TEST_PROPORTIONS==='1';
const displayProps=process.env.FABRICATION_TEST_DISPLAY_PROPS==='1';
const sections=process.env.FABRICATION_TEST_SECTIONS==='1';
const localModel=process.env.FABRICATION_TEST_BROWSER_MODEL==='1';
const survey=process.env.FABRICATION_TEST_SURVEY?.split('|').filter(Boolean);
// A/B an offline adapter without rebuilding or changing the published game.
const adapter=process.env.FABRICATION_TEST_PART_ADAPTER;
let trialWorker='';
if(adapter||process.env.FABRICATION_TEST_CPU_MASK){
  assert(localModel&&survey,'Part trials require a browser-model survey');
  const {build}=await import('esbuild');
  const trial=fileURLToPath(new URL('./fabrication-parts-trial.mjs',import.meta.url));
  const bundle=await build({entryPoints:['src/ai/worker.js'],bundle:true,format:'esm',
    write:false,minify:true,target:'es2022',define:{__PART_ADAPTER__:adapter?await readFile(adapter,'utf8'):'null'},
    plugins:[{name:'trial',setup(builder){
      if(adapter)builder.onResolve({filter:/^\.\/(webllm-chat|fabrication-tuning)\.js$/},()=>({path:trial}));
      builder.onLoad({filter:/[\\/]ai[\\/](worker|webllm-chat)\.js$/},async({path})=>{
        const name=path.split(/[\\/]/).pop();
        const source=adapter?await readFile(path,'utf8'):(await promisify(execFile)('git',['show','e617eba:src/ai/'+name])).stdout;
        const contents=name==='worker.js'?"import {installSurveySampler} from '../../tools/fabrication-survey-sampler.mjs';\n"+source.replace('engineModel=model;', 'installSurveySampler(engine,model);engineModel=model;'):source;
        return {contents,resolveDir:dirname(path)};
      });
    }}]});
  trialWorker=bundle.outputFiles[0].text;
}
const cutouts=!!survey||process.env.FABRICATION_TEST_CUTOUTS==='1';
const distances=process.env.FABRICATION_TEST_DISTANCES==='1';
const recesses=distances||process.env.FABRICATION_TEST_RECESSES==='1';
const surfacePatches=recesses||process.env.FABRICATION_TEST_SURFACE_PATCHES==='1';
const baselineRoot=process.env.FABRICATION_TEST_BASELINE_ROOT;
const importBaseline=path=>import(pathToFileURL(resolve(baselineRoot,path)).href);
const baseline=baselineRoot?await importBaseline('tools/fabrication-server.mjs'):null;
const layoutReader=baselineRoot?(await importBaseline('tools/fabrication-layout.mjs')).readFabricationLayout:readFabricationLayout;
const graphRequest=baselineRoot?(await importBaseline('tools/fabrication-planner.mjs')).usesFabricationGraph:usesFabricationGraph;
let modelCalls=0;
let modelRows;
if(bends||endDetails||combined||attachments||proportions||displayProps||sections||surfacePatches||cutouts){
  const modelOrigin=new URL(process.env.FABRICATION_OLLAMA_URL??'http://127.0.0.1:11434').origin;
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=async (input,options)=>{
    const url=new URL(input);
    const isModel=url.origin===modelOrigin&&url.pathname==='/api/chat'&&options?.method==='POST';
    if(isModel)modelCalls++;
    const response=await nativeFetch(input,options);
    if((endDetails||combined||attachments||proportions)&&isModel&&response.ok)modelRows=(await response.clone().json()).message?.content;
    return response;
  };
}
const printer=process.env.FABRICATION_TEST_PRINTER==='1';
const hostedUrl=process.env.FABRICATION_TEST_HOSTED_URL;
const lookAtPrinter=`__game.hub.place(${FABRICATION_DESK.x+2.18},${FABRICATION_DESK.z-FABRICATION_SCREEN.x},-Math.PI/2,0); __game.hub.update(1/60)`;
const lookAtBay=`__game.hub.place(${FABRICATION_BAY.x-3.03},${FABRICATION_BAY.z},Math.PI/2,-.43); __game.hub.update(1/60)`;
const oldPlacement={asset:'a'.repeat(64),x:-15.35,z:8.2,yaw:0};
assert.equal(readFabricationPlacement(oldPlacement),null);
assert.deepEqual(readFabricationPlacement(oldPlacement,{allowPreviousBay:true}),{...oldPlacement,scale:1});
let root;
if(customSheet){
  const source=fileURLToPath(new URL('./image-to-sdf/',import.meta.url));
  const weights=join(source,'runs/three-hour-2026-12-03/champion-0053.json');
  root=join(temp,'fixture-sdf');
  await mkdir(join(root,'examples'),{recursive:true});
  await Promise.all([
    ...((await readdir(source)).filter(name=>name.endsWith('.mjs')).map(name=>copyFile(join(source,name),join(root,name)))),
    copyFile(existsSync(weights)?weights:join(source,'multiview-weights.json'),join(root,'multiview-weights.json')),
    copyFile(customSheet,join(root,'examples/lantern-sheet.jpg')),
  ]);
}
const {origin,close}=hostedUrl?{origin:'http://127.0.0.1:8787',close:async()=>{}}:
  await (baseline?.createFabricationServer??createFabricationServer)({port:localModel?18793:0,demo:true,cache:join(temp,'assets'),root});
const profile=localModel?resolve(process.env.FABRICATOR_BROWSER_PROFILE||'.fabrication-cache/browser-test-profile'):join(temp,'browser');
const angle=process.env.FABRICATION_TEST_ANGLE||'swiftshader';
const browser=spawn(chrome,[
  '--use-webgpu-power-preference=force-high-performance','--enable-unsafe-webgpu',
  ...(angle==='vulkan'?['--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE','--use-webgpu-adapter=vulkan']:[]),
  '--headless=new','--no-first-run','--disable-background-networking','--disable-renderer-backgrounding',
  '--disable-background-timer-throttling','--disable-backgrounding-occluded-windows',
  '--enable-unsafe-swiftshader','--use-angle='+angle,'--remote-debugging-port=0',
  '--window-size=1280,800','--user-data-dir='+profile,'about:blank',
],{stdio:'ignore',windowsHide:true});
const clients=[];
async function until(check,label,timeout=90000){
  const end=Date.now()+timeout;
  do{
    const result=await check();
    if(result)return result;
    await delay(120);
  }while(Date.now()<end);
  throw new Error('Timed out waiting for '+label+'.');
}

async function page(url,debugOrigin){
  const target=await fetch(debugOrigin+'/json/new?'+encodeURIComponent(url),{method:'PUT'}).then(response=>response.json());
  const socket=new WebSocket(target.webSocketDebuggerUrl);
  await once(socket,'open');
  clients.push(socket);
  let seq=0;
  const pending=new Map(),errors=[];
  socket.addEventListener('message',({data})=>{
    const message=JSON.parse(data);
    if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
    if(distances&&message.method==='Runtime.consoleAPICalled'&&message.params.type==='error'){
      const detail=message.params.args.map(value=>value.value??value.description??'').join(' ');
      if(/WebGLProgram|shader error/i.test(detail))errors.push(detail);
    }
    const request=pending.get(message.id);
    if(request){
      pending.delete(message.id);
      if(message.error)request.reject(new Error(message.error.message));else request.ok(message.result);
    }
  });
  function cdp(method,params={}){
    return new Promise((ok,reject)=>{
      const id=++seq;pending.set(id,{ok,reject});socket.send(JSON.stringify({id,method,params}));
    });
  }
  async function evaluate(expression){
    const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(exceptionDetails)throw new Error(exceptionDetails.exception?.description||exceptionDetails.text);
    return result.value;
  }
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  if(localModel){
    await cdp('Network.enable');
    await cdp('Network.setBlockedURLs',{urls:['*/api/fabrication/*']});
    await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
      localStorage.setItem('emberdeep.localAi','true');
      localStorage.removeItem('emberdeep.f32:Qwen2.5-Coder-1.5B-Instruct');
      window.traceModel={calls:0,ready:false,warmed:false};
      window.Worker=class extends Worker{
        constructor(url,options){
          const trial=${JSON.stringify(trialWorker)};
          if(trial&&options?.name==='emberdeep-llm'){
            const workerUrl=URL.createObjectURL(new Blob([trial],{type:'text/javascript'}));
            try{super(workerUrl,options)}finally{URL.revokeObjectURL(workerUrl)}
          }else super(url,options);
        }
        postMessage(m,...args){
          if(m.model?.includes('Coder')){
            if(m.type==='load'){
              traceModel.model=m.model;
              this.addEventListener('message',({data:d})=>{
                if(d.type==='ready')traceModel.ready=true;
                if(d.type==='reply'&&d.id===traceModel.warmId)traceModel.warmed=true;
                else if(d.type==='reply'){
                  traceModel.calls+=d.retried??0;
                  traceModel.adjusted=!!d.adjusted;
                  traceModel.adapted=d.adapted;
                }
                if(d.type==='error')traceModel.error=d.error;
                if(d.type==='progress')traceModel.progress=d.text;
                if(d.text&&d.type!=='progress')traceModel.reply=d.text;
              });
            }
            if(m.type==='chat'&&m.maxTokens===6&&m.messages?.at(-1)?.content==='Name one color as a JSON array.'){
              traceModel.warmId=m.id;
            }
            else if(m.type==='chat'){
              traceModel.calls++;
              traceModel.inventory=m.schema?.prefixItems?.length===4&&m.schema.prefixItems[1]?.items?.enum?.includes("cylinder");
              if(${process.env.FABRICATION_TEST_STOCK_WEIGHTS==='1'})m={...m,stockGeometry:true};
            }
          }
          if(m.type==='bake')traceModel.parts=m.plan?.parts.map(p=>p.shape);
          return super.postMessage(m,...args);
        }
      }`});
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url});
  await until(()=>evaluate('!!window.__game?.hub.lobbyReady'),'lobby to load');
  return {evaluate,errors,async close(){
    const response=await fetch(debugOrigin+'/json/close/'+target.id);
    assert(response.ok,'the browser closed the completed test page');
  },async click(x,y){
    await cdp('Page.bringToFront');
    await cdp('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x,y});
    await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x,y});
  },async thumbnail(name){
    if(!shots)return;
    const clip=await evaluate(`(()=>{
      const {x,y,width,height}=document.getElementById('fabricationThumbnail').getBoundingClientRect();
      return {x,y,width,height,scale:1};
    })()`);
    const {data}=await cdp('Page.captureScreenshot',{format:'png',clip,fromSurface:true});
    await writeFile(join(shots,name+'.png'),Buffer.from(data,'base64'));
  },async shot(name){
    if(!shots)return;
    await cdp('Page.bringToFront');
    await delay(450);
    const {data}=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true});
    await writeFile(join(shots,name+'.png'),Buffer.from(data,'base64'));
  },async recordPrinter(work){
    if(!shots)return;
    await cdp('Page.bringToFront');
    const frames=join(temp,'printer-frames');
    await mkdir(frames);
    let count=0;
    while(count<28&&await evaluate(work)){
      const {data}=await cdp('Page.captureScreenshot',{format:'jpeg',quality:83,fromSurface:true});
      await writeFile(join(frames,String(count++).padStart(3,'0')+'.jpg'),Buffer.from(data,'base64'));
      await delay(100);
    }
    if(count>2)await promisify(execFile)('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','8','-i',join(frames,'%03d.jpg'),
      '-vf','scale=900:-1,split[a][b];[a]palettegen[p];[b][p]paletteuse','-loop','0',join(shots,'printer-working.gif')]);
  },async recordWalk(walkAt){
    if(!shots)return;
    await cdp('Page.bringToFront');
    await cdp('Emulation.setDeviceMetricsOverride',{width:960,height:600,deviceScaleFactor:1,mobile:false});
    const frames=join(temp,'walk-frames');
    await mkdir(frames);
    // Render fixed 100 ms steps so software-rendering speed does not change the clip's gait.
    await evaluate(`window.fabricationTestWallClock=Date.now; window.fabricationTestCaptureTime=${walkAt+350};
      Date.now=()=>window.fabricationTestCaptureTime`);
    try{
      for(let i=0;i<36;i++){
        await evaluate(`window.fabricationTestCaptureTime=${walkAt+350+i*100};
          __game.hub.fabrication.animate(window.fabricationTestCaptureTime); __game.hubRender()`);
        const {data}=await cdp('Page.captureScreenshot',{format:i===11?'png':'jpeg',quality:i===11?undefined:87,fromSurface:true});
        const buffer=Buffer.from(data,'base64');
        if(i===11){
          await writeFile(join(shots,'fabricated-person-walking.png'),buffer);
          await writeFile(join(frames,'011.png'),buffer);
        }else await writeFile(join(frames,String(i).padStart(3,'0')+'.jpg'),buffer);
      }
    }finally{
      await evaluate('Date.now=window.fabricationTestWallClock; delete window.fabricationTestWallClock; delete window.fabricationTestCaptureTime');
    }
    const run=promisify(execFile);
    await run('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',join(frames,'011.png'),'-frames:v','1',join(frames,'011.jpg')]);
    await run('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','10','-i',join(frames,'%03d.jpg'),
      '-vf','split[a][b];[a]palettegen[p];[b][p]paletteuse','-loop','0',join(shots,'person-walking.gif')]);
  }};
}

function checkEndGeometry(kind,prompt,rows){
  const plan=readFabricationLayout(rows,prompt);
  const {sdf}=compileFabricationRecipe(plan);
  const isPeriscope=kind==='periscope-ends';
  const isDrain=kind==='drain-elbow';
  const isShade=kind==='lamp-shade';
  const bodies=plan.parts.filter(part=>isDrain?part.shape.startsWith('elbow')&&part.bore==='through':
    isShade?part.shape==='frustum'&&part.bore==='start':part.bore==='tip');
  assert.equal(bodies.length,isPeriscope?2:1,`${kind} has the requested detailed ends`);
  const sides=isDrain?['start','tip']:isShade?['start']:['tip'];
  for(const body of bodies){
    if(isDrain){
      const {start,next,tip}=fabricationBendAnchors(body);
      for(const [a,b] of [[start,next],[next,tip]])for(const t of [0,.25,.5,.75,1]){
        assert(sdf(...a.map((value,i)=>value+(b[i]-value)*t))>0,'the drain passage is continuous across the bend');
      }
    }
    if(isShade){
      const ceiling=fabricationEndFrame(body,'tip');
      assert(sdf(...ceiling.at.map((value,i)=>value-ceiling.normal[i]*.015))<0,'the other end of the shade stays closed');
    }
    for(const side of sides){
      const {at,normal,radius}=fabricationEndFrame(body,side);
      const behind=depth=>at.map((value,i)=>value-normal[i]*depth);
      assert(sdf(...behind(.008))>0,`${kind} has a visible open mouth before the rim or insert`);
      const axis=Math.abs(normal[2])>.8?0:2;
      const lip=behind(.007);
      lip[axis]+=.99*radius;
      assert(sdf(...lip)<0,`${kind} retains a solid rim around the mouth`);
      if(!isDrain&&!isShade){
        const lens=plan.parts.find(part=>!part.bore&&part.shape==='cylinder'&&part.color==='#315ca8'&&
          Math.hypot(...part.at.map((value,i)=>value-at[i]))<.15);
        assert(lens,`${kind} has an insert behind its rim`);
        const inset=normal.reduce((sum,value,i)=>sum+value*(at[i]-lens.at[i]),0)-lens.size[1];
        assert(inset>.01&&sdf(...lens.at)<0,`${kind} has a seated, recessed lens`);
      }
    }
  }
}

function combinedChecks(kind,prompt,rows){
  const {parts}=layoutReader(rows,prompt,{combined:!baseline});
  const {sdf}=compileFabricationRecipe({parts});
  const base=parts[0];
  const [count,tint]=kind==='pipe-platform'?[4,'#23262d']:kind==='footed-tray'?[5,'#e6b638']:[3,'#a0a7ad'];
  const feet=parts.filter(part=>part.at[1]<base.at[1]&&!part.subtract&&part.color===tint&&['box','cylinder','capsule'].includes(part.shape));
  const features={feet:feet.length===count};
  if(kind==='bent-lamp'){
    const arm=parts.find(part=>part.shape==='bend-left');
    const hood=parts.find(part=>part.shape==='frustum'&&part.bore==='start');
    features.bend=!!arm;
    features.openShade=!!hood&&sdf(...fabricationEndFrame(hood,'start').at)>0;
    const tip=arm?fabricationEndFrame(arm,'tip'):null;
    const armDistance=arm?fabricationPartDistance(arm):null;
    const shadeDistance=hood?fabricationPartDistance(hood):null;
    features.attachedShade=!!(tip&&shadeDistance)&&[0,.2,.4,.6,.8].some(fraction=>{
      const point=tip.at.map((value,i)=>value+tip.normal[i]*tip.radius*fraction);
      return armDistance(...point)<0&&shadeDistance(...point)<0;
    });
  }else if(kind==='pipe-platform'){
    const pipe=parts.find(part=>part.bore==='through'&&part.shape.startsWith('elbow'));
    features.platform=base.shape==='box'&&!!pipe&&pipe.at[1]>base.at[1];
    const path=pipe?fabricationBendAnchors(pipe):null;
    features.clearPassage=!!path&&[path.start,path.next,path.tip].every(point=>sdf(...point)>0);
  }else if(kind==='inspection-viewer'){
    const tube=parts.find(part=>part.bore==='tip'&&part.shape==='cylinder');
    features.pedestal=base.color==='#23262d'&&!!tube&&tube.at[1]>base.at[1];
    const end=tube?fabricationEndFrame(tube,'tip'):null;
    features.recessedLens=!!end&&Math.abs(end.normal[0])>.9&&sdf(...end.at)>0&&parts.some(part=>
      part.color==='#315ca8'&&!part.bore&&sdf(...part.at)<0&&end.normal.reduce((sum,value,i)=>
        sum+value*(end.at[i]-part.at[i]),0)>part.size[1]+.01);
  }else{
    const cavity=parts.find(part=>part.subtract);
    features.tray=base.shape==='box'&&base.color==='#22898e';
    features.openTop=!!cavity&&sdf(...cavity.at)>0;
  }
  return features;
}

function proportionChecks(kind,prompt,rows){
  let parts;
  try{({parts}=layoutReader(rows,prompt,{graph:graphRequest(prompt)}));}
  catch(error){
    if(!baseline)throw error;
    return {proportions:false,offset:false,details:false};
  }
  const {sdf}=compileFabricationRecipe({parts});
  const byColor=color=>parts.filter(part=>part.color===color&&!part.subtract);
  const [base]=parts;
  if(kind==='boot-scraper'){
    const [left]=byColor('#23262d').filter(part=>part!==base),[right]=byColor('#895234');
    return {proportions:base.color==='#555d67'&&base.size[1]<base.size[0]*.4&&
        !!left&&!!right&&[left,right].every(rail=>rail.size[2]>rail.size[0]*2.5&&rail.size[2]>rail.size[1]*1.8),
      offset:!!left&&!!right&&left.at[0]<base.at[0]-base.size[0]*.65&&right.at[0]>base.at[0]+base.size[0]*.65,
      details:!!left&&!!right&&[left,right].every(rail=>rail.at[1]>base.at[1]+base.size[1])};
  }
  if(kind==='hanging-planter'){
    const [bowl]=byColor('#438844'),[hanger]=byColor('#a0a7ad');
    const start=hanger?.shape==='hook'?fabricationBendAnchors(hanger).start:hanger?.at;
    return {proportions:!!bowl&&bowl.size[1]<Math.min(bowl.size[0],bowl.size[2])*.48,
      offset:!!bowl&&!!start&&start[2]<bowl.at[2]-bowl.size[2]*.64,
      details:!!bowl&&!!hanger&&!!start&&hanger.at[1]>bowl.at[1]&&sdf(...start)<0&&
        parts.some(part=>part.subtract&&sdf(...part.at)>0)};
  }
  const [plate]=byColor('#315ca8'),[deck]=byColor('#a47046'),braces=byColor('#e6b638');
  return {proportions:!!plate&&!!deck&&plate.size[2]<plate.size[1]*.22&&deck.size[1]<Math.min(deck.size[0],deck.size[2])*.23,
    offset:!!plate&&!!deck&&deck.at[1]<plate.at[1]-plate.size[1]*.6&&deck.at[2]>plate.at[2]+plate.size[2],
    details:!!deck&&braces.length===2&&braces.every(brace=>brace.at[1]<deck.at[1]&&Math.abs(brace.at[2]-deck.at[2])<.03)};
}

function attachmentChecks(kind,prompt,rows){
  const {parts}=layoutReader(rows,prompt,{graph:!baseline,combined:!!baseline});
  const {sdf}=compileFabricationRecipe({parts});
  const colors={gray:'#555d67',wood:'#a47046',black:'#23262d',yellow:'#e6b638',red:'#b53028',
    blue:'#315ca8',green:'#438844',silver:'#a0a7ad'};
  const colored=name=>parts.filter(part=>part.color===colors[name]&&!part.subtract);
  const [base]=parts;
  if(kind==='wall-bracket'){
    const [shelf]=colored('wood');
    const hooks=colored('black').filter(part=>part.shape==='hook');
    const shelfField=shelf?fabricationPartDistance(shelf):null;
    return {shelfInFront:!!shelf&&shelf.at[2]>base.at[2]+.06,hookCount:hooks.length===2,
      hooksUnderShelf:hooks.length===2&&!!shelfField&&hooks.every(part=>{
        const {start}=fabricationBendAnchors(part);
        return part.at[1]<shelf.at[1]&&shelfField(...start)<0;
      })};
  }
  if(kind==='control-panel'){
    const knobs=colored('yellow'),[light]=colored('red');
    return {knobCount:knobs.length===3,knobsInFront:knobs.length===3&&knobs.every(part=>part.at[2]>base.at[2]),
      lightAbove:!!light&&light.at[1]>base.at[1]+base.size[1]};
  }
  if(kind==='two-bin-rack'){
    const [green]=colored('green'),[blue]=colored('blue');
    return {sides:!!green&&!!blue&&green.at[0]<base.at[0]&&blue.at[0]>base.at[0],
      greenOpen:!!green&&parts.some(part=>part.subtract&&Math.abs(part.at[0]-green.at[0])<.02&&sdf(...part.at)>0),
      blueSolid:!!blue&&sdf(...blue.at)<0};
  }
  const [bar]=colored('blue'),ends=colored('silver');
  return {barAbove:!!bar&&bar.at[1]>base.at[1]+base.size[1],endCount:ends.length===2,
    atBarEnds:!!bar&&ends.length===2&&ends[0].at[0]<bar.at[0]-bar.size[0]&&ends[1].at[0]>bar.at[0]+bar.size[0]&&
      ends.every(part=>Math.abs(part.at[1]-bar.at[1])<.03)};
}

async function compareMethods(url,debugOrigin){
  const assets=new Set(), results=[];
  const cases=survey?survey.map(prompt=>[prompt.toLowerCase().replace(/[^a-z0-9]+/g,'-'),prompt]):cutouts?[
    ["rally-car","Red rally car with four black tires and three cross-sections: low hood, wide cabin, sloped rear. Rounded wheel arches aligned to each axle."],
    ["equipment-case","Wide low gray equipment case with a centered recessed pull high on the front."],
    ["step-stool","Blue step stool with a thick rectangular top, four black legs, and a centered open handhold through the top."],
  ]:surfacePatches?[
    ["rally-car","Red rally car with four black tires and three cross-sections: low hood, wide cabin, sloped rear. Small upper side windows and lower side panel seams."],
    ["cabinet","Tall teal cabinet with one centered upper front window and two lower front panel seams."],
    ...(recesses?[["equipment-case","Wide low gray equipment case with one small upper front window and two lower front panel seams."]]:[]),
  ]:sections?[
    ["rally-car","Red rally car with four black tires and three cross-sections: low hood, wide cabin, sloped rear."],
    ["sci-fi-prop","Sealed decorative sci-fi bazooka prop in purple with three cross-sections: rounded ends and a wider cylindrical middle."],
    ["kayak","Yellow kayak with three cross-sections: pointed bow and stern, wide low middle, and a small open-top cockpit."],
  ]:displayProps?[
    ["rally-car","Red rally car"],
    ["sci-fi-prop","A decorative sci-fi bazooka display prop with a horizontal long purple rectangular body, a small teal box above the body and gold spheres at both ends of the body"],
  ]:proportions?[
    ["boot-scraper","A boot scraper with a wide low gray base, a long narrow black brush on top near the left edge, and a long narrow brown brush on top near the right edge"],
    ["hanging-planter","A hanging planter with a wide shallow green bowl with an open top and a slender silver hanger above the bowl near its back edge"],
    ["fold-down-table","Fold-down table made from a thin tall blue wall plate with a wide thin wooden tabletop on its front near the lower edge and two yellow wedge braces under the tabletop"],
  ]:attachments?[
    ["wall-bracket","Wall bracket made from a tall thin gray wall plate with a wide thin wooden shelf on its front and two black hooks under the shelf"],
    ["control-panel","A black control panel with three yellow knobs on its front and a red warning light above the panel"],
    ["two-bin-rack","A gray pedestal with a green box on the left and a blue box on the right. Only the green box has an open top"],
    ["crossbar","A red post with a blue crossbar on its top and silver spheres at both ends of the crossbar"],
  ]:combined?[
    ['bent-lamp','A black desk lamp with three silver feet, a teal arm that bends left, and a cream tapered shade open underneath with a dark gray rim'],
    ['pipe-platform','A gray platform on four black feet supporting a teal elbow pipe lying flat with an open passage at both ends and silver rims'],
    ['inspection-viewer','A brass inspection viewer with a horizontal tube, a recessed blue lens, and a black pedestal with three silver feet'],
    ['footed-tray','A teal footed paint tray with an open top and five yellow feet'],
  ]:endDetails?[
    ['periscope-ends','A tall silver periscope with two short right-angle ends, recessed blue lenses at both ends, and dark gray rims'],
    ['drain-elbow','A gray drain elbow lying flat with a 90-degree bend, an open passage at both ends, and silver rims'],
    ['spyglass','A horizontal brass spyglass with a dark blue recessed lens and a gold rim at the front'],
    ['lamp-shade','A cream tapered lamp shade, tipped on its side, open underneath, with a dark gray rim'],
  ]:bends?[
    ['periscope','A tall silver periscope with two short right-angle ends'],
    ['lamp-left','A gooseneck desk lamp with a black round base, a teal arm that bends left, and a cream shade at its tip'],
    ['lamp-right','A gooseneck desk lamp with a black round base, a teal arm that bends right, and a cream shade at its tip'],
  ]:oneCall?[
    ['fuse-panel','A black fuse panel with six yellow knobs in a row on the front'],
    ['umbrella-stand','A blue umbrella stand with an open top and two silver side handles'],
    ['lantern-housing','A teal lantern housing with a round front opening and three feet'],
    ['incense-burner','A red incense burner with an open bowl and five silver feet'],
  ]:shortPrompts?[
    ['ladder','Ladder'],
    ['gate','Gate'],
    ['xylophone','Xylophone'],
    ['desk-fan','Desk fan'],
    ['windmill','Windmill'],
    ['goblet','Goblet'],
    ['trashcan','trashcan'],
    ['tree','tree'],
    ['football','football'],
    ['shovel','shovel'],
    ['birdhouse','Birdhouse'],
    ['mailbox','Mailbox'],
    ['wheelbarrow','Wheelbarrow'],
    ['apple','Apple'],
    ['watering-can','watering can'],
    ['telescope','telescope'],
    ['red-watering-can','red watering can with spout on the left'],
  ]:layout?[
    ['hydrant','A red fire hydrant with a cylindrical body, a domed top and two silver side outlets'],
    ['birdhouse','A small wooden birdhouse with a peaked red roof and a round entry hole'],
    ['rocket','A tall narrow teal model rocket with a cylindrical body, a conical orange nose and two flat gray fins near the base'],
  ]:natural?[
    ['basketball','A basketball'],
    ['bush','A dense green bush'],
  ]:openText?[
    ['robot','A teal robot with a round head, two arms and two red feet'],
  ]:[
    ['mug','A squat cobalt-blue enamel camping mug with a pale ivory rolled rim and thick handle'],
    ['pine','A forest-green pine tree with a brown trunk'],
  ];
  const timed=oneCall||bends||endDetails||combined||attachments||proportions||displayProps||sections||surfacePatches||cutouts;
  const textOnly=openText||natural||layout||shortPrompts||timed;
  const focused=(layout||shortPrompts||timed)&&process.env.FABRICATION_TEST_LAYOUT_CASE?.split(',');
  const selected=focused?cases.filter(([kind])=>focused.includes(kind)):cases;
  assert(selected.length,'the requested fabrication test case exists');
  let surveyPage;
  for(const [kind,prompt] of selected)for(const mode of textOnly?['text']:['text','image']){
    const player=surveyPage??await page(url,debugOrigin);
    const closeup=kind==='mug'||kind==='basketball'||kind==='football';
    if(!surveyPage)assert(await player.evaluate("document.getElementById('hostBtn').click(); __game.MP.code"));
    await player.evaluate(`{
      ${lookAtPrinter}; if(__game.activeStation!=='fabrication')__game.hub.interact();
      const input=document.getElementById('fabricationPrompt'); input.value=${JSON.stringify(prompt)};
      input.dispatchEvent(new Event('input'));
    }`);
    assert.equal(await player.evaluate('__game.activeStation'),'fabrication');
    await until(()=>player.evaluate("!document.getElementById('fabricationGenerate').disabled"),'fabrication service');
    await player.evaluate(`{const method=document.getElementById('fabricationMethod');
      method.value=${JSON.stringify(mode)}; method.dispatchEvent(new Event('change'))}`);
    if(kind===cases[0][0]&&mode==='text'){
      assert(await player.evaluate(`[...document.querySelectorAll('#fabricationMethod,#fabricationGenerate')].every(el=>{
        const r=el.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;
      })`),'fabrication method and generate button fit the viewport');
      await player.shot('fabrication-method');
    }
    if(localModel){
      let last='';
      await until(async()=>{
        const t=await player.evaluate('traceModel');
        if(t.error)throw new Error((t.model||'Planner')+' warm-up: '+t.error);
        if(t.warmed&&kind===cases[0][0])console.log('Warm-up',JSON.stringify(t.reply));
        if(t.ready&&t.model!=='Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC')throw Error('Unexpected comparison model '+t.model);
        const msg=t.progress?.split(' ')[0];
        if(last!==msg&&msg){console.log(kind,msg);last=msg}
        return t.ready&&(t.warmId===undefined||t.warmed);
      },'browser model download',480000);
    }
    if(survey&&localModel&&!process.env.FABRICATION_TEST_PLACE){
      surveyPage=player;
      const row=await player.evaluate(`(async()=>{
        const go=document.getElementById('fabricationGenerate');
        const preview=document.getElementById('fabricationPreview');
        const status=document.getElementById('fabricationStatus');
        traceModel.calls=0;delete traceModel.reply;delete traceModel.parts;delete traceModel.adjusted;delete traceModel.adapted;
        const start=performance.now();
        go.click();
        while(go.disabled&&performance.now()-start<16000)await new Promise(ok=>setTimeout(ok,10));
        return {model:traceModel.model,readyMs:Math.round(performance.now()-start),modelCalls:traceModel.calls,inventory:!!traceModel.inventory,adjusted:traceModel.adjusted,adapted:traceModel.adapted,reply:traceModel.reply,
          parts:traceModel.parts,error:preview.hidden||preview.disabled?status.textContent||'No preview':null};
      })()`);
      console.log(kind,JSON.stringify(row));
      results.push({kind,...row});
      if(shots)await writeFile(join(shots,'game-comparison.json'),JSON.stringify(results,null,2)+'\n');
      if(adapter&&row.inventory)assert(row.adapted,`Adapter was not applied to ${kind}`);
      if(shots&&!row.error){
        await player.evaluate("document.getElementById('fabricationPreview').click()");
        await until(()=>player.evaluate("__game.hub.fabrication.editing&&!document.getElementById('fabricationThumbnail').hidden"),'model thumbnail',3000);
        await delay(150);
        await player.thumbnail(kind);
        await player.evaluate('__game.hub.fabrication.cancel()');
      }
      continue;
    }
    const callsBefore=modelCalls;
    await player.evaluate(`{
      const preview=document.getElementById('fabricationPreview');
      const started=performance.now();
      const observer=new MutationObserver(()=>{
        if(!preview.hidden&&!preview.disabled){window.fabricationReadyMs=performance.now()-started;observer.disconnect()}
      });
      observer.observe(preview,{attributes:true,attributeFilter:['hidden','disabled']});
      document.getElementById('fabricationGenerate').click();
    }`);
    let readyMs;
    try{
      readyMs=Math.round(await until(()=>player.evaluate('window.fabricationReadyMs'),kind+' '+mode+' preview',timed?5200:undefined));
    }catch(error){
      await player.shot(kind+'-failed');
      const status=await player.evaluate("document.getElementById('fabricationStatus').textContent");
      if(localModel){
        const trace=await player.evaluate('traceModel');
        console.log(kind,status,trace);
        results.push({kind,mode,error:status||error.message,modelCalls:trace.calls,trace});
        await player.close();
        continue;
      }
      if(baseline){
        results.push({kind,mode,error:status||error.message,modelCalls:modelCalls-callsBefore});
        await player.close();
        continue;
      }
      throw new Error(error.message+' '+status);
    }
    if(localModel){
      const trace=await player.evaluate('traceModel');
      console.log(kind,readyMs,trace);
      assert.equal(modelCalls,callsBefore);
      modelCalls+=trace.calls;
    }
    const budget=Number(process.env.FABRICATION_TEST_BUDGET_MS??(timed?5000:0));
    if(budget&&!baseline)assert(readyMs<budget,`${kind} reached Preview in ${readyMs} ms. Budget ${budget} ms.`);
    if(bends||endDetails||combined||attachments||proportions||displayProps||sections||surfacePatches||cutouts)assert.equal(modelCalls-callsBefore,1,`${kind} uses one model call`);
    if(endDetails)checkEndGeometry(kind,prompt,modelRows);
    const features=proportions?proportionChecks(kind,prompt,modelRows):attachments?attachmentChecks(kind,prompt,modelRows):combined?combinedChecks(kind,prompt,modelRows):null;
    if(features&&!baseline)assert(Object.values(features).every(Boolean),JSON.stringify({kind,features,modelRows}));
    const facing=await player.evaluate('__game.hub.presence.yaw');
    await player.evaluate("document.getElementById('fabricationPreview').click()");
    await until(()=>player.evaluate('__game.hub.fabrication.editing'),'placement mode');
    assert.equal(await player.evaluate('__game.hub.presence.yaw'),facing,'preview keeps the player facing the same way');
    assert(await player.evaluate(`(() => {
      const thumbnail=document.getElementById('fabricationThumbnail');
      return !thumbnail.hidden&&document.getElementById('fabricationConfirm').disabled&&
        !__game.hub.scene.getObjectByName('Fabrication preview')?.visible;
    })()`),'the model appears in the thumbnail while the player faces the terminal');
    if(kind===cases[0][0]&&mode==='text')await player.shot('preview-facing-terminal');
    await player.evaluate(`{
      const slider=document.getElementById('fabricationScale');
      slider.value=${kind==='footed-tray'?1.12:kind==='lamp-shade'?1.28:closeup?1:bends||endDetails?1.5:oneCall?1.25:1.65}; slider.dispatchEvent(new Event('input'));
      ${lookAtBay};
    }`);
    await until(()=>player.evaluate("!document.getElementById('fabricationConfirm').disabled"),'placeable preview');
    assert(await player.evaluate(`document.getElementById('fabricationThumbnail').hidden&&
      __game.hub.scene.getObjectByName('Fabrication preview')?.visible`),'the preview moves into the bay when the player aims at an open spot');
    if(kind===cases[0][0]&&mode==='text')await player.shot('preview-aiming-at-bay');
    await player.evaluate("document.getElementById('fabricationConfirm').click()");
    const placed=await until(()=>player.evaluate(`(()=>{
      const prop=__game.hub.scene.getObjectByName('Fabricated prop');
      if(!prop)return null;
      const {x,z,asset}=prop.userData.fabricationAnchor;
      const count=prop.geometry.index.count/3;
      prop.geometry.computeBoundingBox();
      const {min,max}=prop.geometry.boundingBox;
      return {x,z,asset,count,scale:prop.scale.y,colored:!!prop.geometry.attributes.color,size:[max.x-min.x,max.y-min.y,max.z-min.z]};
    })()`),'placed '+kind);
    assert(placed.colored&&placed.count>100);
    let windowVertices,glossVertices,outlineVertices;
    if(surfacePatches){
      windowVertices=await player.evaluate(`(()=>{
        const color=__game.hub.scene.getObjectByName('Fabricated prop').geometry.attributes.color;
        let tinted=0;
        for(let i=0;i<color.count;i++){
          const r=color.getX(i),g=color.getY(i),b=color.getZ(i);
          if(r<.06&&b<.25&&b>g*1.2&&g>r*1.22)tinted++;
        }
        return tinted;
      })()`);
      if(!baseline)assert(windowVertices>=12,`${kind} keeps its window tint in the baked mesh`);
      if(recesses){
        glossVertices=await player.evaluate(`(()=>{
          const gloss=__game.hub.scene.getObjectByName('Fabricated prop').geometry.attributes.fabricationGloss;
          if(!gloss)return 0;
          let glossy=0;
          for(let i=0;i<gloss.count;i++)if(gloss.getX(i)>.7)glossy++;
          return glossy;
        })()`);
        if(!baseline)assert(glossVertices>=12,`${kind} keeps its glossy inset in the placed mesh`);
      }
      if(distances){
        outlineVertices=await player.evaluate(`(()=>{
          const outline=__game.hub.scene.getObjectByName('Fabricated prop').geometry.attributes.fabricationOutlines;
          if(!outline)return 0;
          let count=0;
          for(let i=0;i<outline.count;i++)if(outline.getZ(i)>.9||outline.getW(i)>.9)count++;
          return count;
        })()`);
        if(!baseline)assert(outlineVertices>=24,`${kind} contains the baked outline fields`);
      }
    }
    if(bends){
      const silhouette=await player.evaluate(`(()=>{
        const geo=__game.hub.scene.getObjectByName('Fabricated prop').geometry;
        const p=geo.attributes.position;
        const {min,max}=geo.boundingBox;
        const groups=[[],[],[]];
        for(let i=0;i<p.count;i++){
          const height=(p.getY(i)-min.y)/(max.y-min.y);
          if(height<.18)groups[0].push(p.getX(i));
          if(height>.42&&height<.58)groups[1].push(p.getX(i));
          if(height>.76)groups[2].push(p.getX(i));
        }
        return groups.map(xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length);
      })()`);
      const [low,middle,high]=silhouette;
      if(kind==='periscope')assert(high-middle>.04&&middle-low>.04,'the baked ends point in opposite directions');
      else assert((high-low)*(kind==='lamp-left'?-1:1)>.10,`${kind} bends in the requested direction in the mesh`);
    }
    if(kind==='shovel')assert(placed.size[1]>3*placed.size[0],'the blade, shaft, and grip make a tall tool');
    if(kind==='football')assert(placed.size[0]>1.7*placed.size[1],'the laced ball is elongated');
    assert(!assets.has(placed.asset),'each method and prop yields a separate asset');
    assets.add(placed.asset);
    const dx=displayProps?(kind==='rally-car'?2.0:.85):proportions?(kind==='boot-scraper'?.78:kind==='hanging-planter'?-1.12:1.06):attachments?(kind==='crossbar'?.50:1.15):combined?(kind==='inspection-viewer'?2.2:kind==='bent-lamp'?.95:1.1):endDetails?(kind==='spyglass'?2.65:1.50):bends?.045:
      kind==='umbrella-stand'||kind==='incense-burner'?.94:closeup?1.01:kind==='wheelbarrow'?1.9:kind.includes('watering-can')?-1.12:
      kind==='mailbox'||kind==='telescope'?1.12:(layout||shortPrompts||oneCall)?.39:0;
    const dz=proportions?(kind==='boot-scraper'?1.64:2.10):kind==='spyglass'||kind==='inspection-viewer'?.95:closeup?1.16:kind==='wheelbarrow'?1.65:kind==='tree'?2.6:2.18;
    const aimHeight=displayProps?.57:proportions?(kind==='boot-scraper'?.25:kind==='hanging-planter'?.83:.93):attachments?.72:combined&&kind!=='bent-lamp'||endDetails&&kind!=='periscope-ends'?.54:
      closeup?.40:kind==='bush'?.60:kind==='wheelbarrow'?.68:kind==='tree'?1.15:.88;
    const yaw=-Math.atan2(dx,dz);
    await player.evaluate(`{
      const hub=__game.hub;
      hub.place(${placed.x+dx},${placed.z+dz},${yaw},0);
      hub.update(1/60); __game.hubRender();
      const drop=hub.camera.position.y-${aimHeight};
      hub.place(${placed.x+dx},${placed.z+dz},${yaw},-Math.atan2(drop,${Math.hypot(dx,dz)}));
      hub.update(1/60);
    }`);
    if(distances){
      await player.evaluate(`{
        const {hub,renderer}=__game;
        const target=hub.camera.position.clone().set(${placed.x},${placed.size[1]*placed.scale*.48},${placed.z});
        const render=renderer.render;
        const lights=[];
        hub.scene.traverse(object=>{if(object.isLight)lights.push(object)});
        window.distanceFrame={target,meters:2,level:1,actual:0};
        renderer.render=function(scene,camera){
          if(scene!==hub.scene||camera!==hub.camera)return render.call(this,scene,camera);
          const {meters,level}=window.distanceFrame;
          const y=1.56-target.y;
          const reach=Math.sqrt(meters*meters-y*y);
          const azimuth=${kind==='rally-car'?1.30:.46};
          const eye=camera.position.clone(),view=camera.quaternion.clone();
          camera.position.set(target.x+reach*Math.sin(azimuth),target.y+y,target.z+reach*Math.cos(azimuth));
          camera.lookAt(target);
          window.distanceFrame.actual=camera.position.distanceTo(target);
          const intensity=lights.map(light=>light.intensity);
          for(let i=0;i<lights.length;i++)lights[i].intensity=intensity[i]*level;
          try{return render.call(this,scene,camera)}finally{
            for(let i=0;i<lights.length;i++)lights[i].intensity=intensity[i];
            camera.position.copy(eye); camera.quaternion.copy(view);
          }
        };
      }`);
      for(const [lighting,level] of [['bright',1.15],['dim',.24]])for(const meters of [2,4,6]){
        const actual=await player.evaluate(`Object.assign(window.distanceFrame,{meters:${meters},level:${level}}); __game.hubRender(); window.distanceFrame.actual`);
        assert(Math.abs(actual-meters)<.02,`${kind} camera distance is ${actual}, expected ${meters}`);
        await player.shot(`${kind}-${lighting}-${meters}m`);
      }
    }else if(sections||surfacePatches||cutouts){
      const longZ=surfacePatches||placed.size[2]>=placed.size[0];
      const displayScale=surfacePatches||cutouts?placed.scale:1;
      const distance=Math.max(1.75,Math.max(...placed.size)*displayScale*1.55);
      const frame=async (dx,dz,suffix)=>{
        const yaw=-Math.atan2(dx,dz);
        await player.evaluate(`{
          const hub=__game.hub;
          hub.place(${placed.x+dx},${placed.z+dz},${yaw},0);
          hub.update(1/60);
          const drop=hub.camera.position.y-${placed.size[1]*displayScale*.50};
          hub.place(${placed.x+dx},${placed.z+dz},${yaw},-Math.atan2(drop,${Math.hypot(dx,dz)}));
          hub.update(1/60);
        }`);
        await player.shot(kind+'-'+suffix);
      };
      if(cutouts&&kind==='step-stool'){
        await player.evaluate(`{
          const {hub,renderer}=__game,render=renderer.render;
          const target=hub.camera.position.clone().set(${placed.x},${placed.size[1]*displayScale*.5},${placed.z});
          renderer.render=function(scene,camera){
            if(scene!==hub.scene||camera!==hub.camera)return render.call(this,scene,camera);
            const pos=camera.position.clone(),rot=camera.quaternion.clone();
            camera.position.sub(target).setY(0).normalize().multiplyScalar(${distance*.66});
            camera.position.y=${distance*.84};camera.position.add(target);camera.lookAt(target);
            try{return render.call(this,scene,camera)}finally{camera.position.copy(pos);camera.quaternion.copy(rot)}
          };
        }`);
      }
      if(cutouts)await frame(kind==='rally-car'?distance:0,kind==='rally-car'?0:distance,'side');
      else await frame(longZ?distance:0,longZ?0:distance,'side');
      await frame(distance*.72,distance*.72,'three-quarter');
    }else await player.shot(kind+'-'+mode);
    assert.deepEqual(player.errors,[]);
    results.push({kind,mode,readyMs,triangles:placed.count,...((bends||endDetails||combined||attachments||proportions||displayProps||sections||surfacePatches||cutouts)&&{modelCalls:modelCalls-callsBefore}),
      ...(surfacePatches&&{windowVertices}),
      ...(recesses&&{glossVertices}),
      ...(distances&&{outlineVertices}),
      ...(features&&{features})});
    await player.close();
  }
  if(shots){
    const run=promisify(execFile);
    for(const [kind] of textOnly?[]:cases){
      await run('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',join(shots,kind+'-text.png'),
        '-i',join(shots,kind+'-image.png'),'-filter_complex','[0:v]crop=860:690:210:55[l];[1:v]crop=860:690:210:55[r];[l][r]hstack',
        '-frames:v','1',join(shots,kind+'-comparison.png')]);
    }
    await writeFile(join(shots,'game-comparison.json'),JSON.stringify(results,null,2)+'\n');
  }
  console.log(JSON.stringify(results,null,2));
  if(localModel&&!baseline){
    const failures=results.filter(r=>r.error||r.modelCalls!==1||!(r.readyMs<5000));
    assert.deepEqual(failures,[],'every open-ended browser request must reach preview in one call under five seconds');
  }
}

async function testPrinter(url,debugOrigin){
  const host=await page(url,debugOrigin);
  const room=await host.evaluate("document.getElementById('hostBtn').click(); __game.MP.code");
  assert(room);
  const guest=await page(url+'&room='+room,debugOrigin);
  await until(()=>guest.evaluate('!!__game.MP.hostId'),'host handshake');
  const working="__game.hub.scene.getObjectByName('Printer deposited layers').visible";
  const nozzle="__game.hub.scene.getObjectByName('Printer nozzle').position.x";
  const output="!!__game.hub.scene.getObjectByName('Printed prop on bed')";
  await host.evaluate('__game.hub.place(-12.65,2.2,-Math.PI/2,-.065); __game.hub.update(1/60)');
  assert.equal(await host.evaluate(working),false);
  await host.shot('printer-by-orrery');
  await guest.evaluate(`${lookAtPrinter}; __game.hub.interact()`);
  assert.equal(await guest.evaluate('__game.activeStation'),'fabrication');
  await until(()=>guest.evaluate("!document.getElementById('fabricationMethod').disabled"),'fabrication service');
  await guest.evaluate(`{
    // Hold the ready response while the observer samples the working animation.
    const fetchJob=window.fetch.bind(window);
    const observed=new Promise(resolve=>{window.finishPrintObservation=resolve});
    window.fetch=async (path,options)=>{
      const response=await fetchJob(path,options);
      if(typeof path==='string'&&path.startsWith('/api/fabrication/jobs/')&&response.ok&&
        (await response.clone().json()).state==='ready')await observed;
      return response;
    };
    const input=document.getElementById('fabricationPrompt');input.value='A red fire hydrant with a cylindrical body, a domed top and two silver side outlets';
    input.dispatchEvent(new Event('input'));
    document.getElementById('fabricationMethod').value='text';
    document.getElementById('fabricationGenerate').click();
  }`);
  await until(()=>host.evaluate(working),'the shared printer starts while the guest job runs');
  const first=await host.evaluate(nozzle);
  await until(()=>host.evaluate(`__game.hub.update(1/15); ${working}&&Math.abs(${nozzle}-(${first}))>.1`),'the print head moves');
  await host.shot('printer-working');
  await host.recordPrinter(working);
  await guest.evaluate('window.finishPrintObservation()');
  await until(()=>guest.evaluate("!document.getElementById('fabricationPreview').hidden"),'generated prop');
  await until(()=>host.evaluate(`!${working}&&${output}`),'printer stops and displays the shared result');
  assert(await guest.evaluate(output));
  await host.evaluate('__game.hub.place(-14.89,.4,-Math.PI/2,-.125); __game.hub.update(1/60)');
  await host.shot('printer-finished');
  await guest.evaluate("document.getElementById('fabricationPreview').click()");
  await guest.evaluate(lookAtBay);
  await until(()=>guest.evaluate("!document.getElementById('fabricationConfirm').disabled"),'placement in the new bay');
  await guest.evaluate("document.getElementById('fabricationConfirm').click()");
  await until(()=>host.evaluate("!!__game.hub.scene.getObjectByName('Fabricated prop')"),'shared placed print');
  assert.deepEqual([...host.errors,...guest.errors],[]);
  console.log('Printer placement, shared motion, finished bed model, and new-bay placement passed.');
}

async function testHosted(debugOrigin){
  const {pagesUrl}=await fetch(origin+'/api/fabrication/status').then(response=>response.json());
  const inviteBase=pagesUrl||hostedUrl+'/';
  const host=await page(origin+'/?intro=0',debugOrigin);
  await host.evaluate("document.getElementById('hostBtn').click()");
  const invite=await until(()=>host.evaluate(`(() => {
    const link=document.getElementById('hubInviteLink').value;
    return link.startsWith(${JSON.stringify(inviteBase+'?room=')})?link:null;
  })()`),'public room invite');
  try{
    const guest=await page(invite,debugOrigin);
    await until(()=>guest.evaluate('!!__game.MP.hostId'),'online WebRTC host handshake',45_000);
    await guest.evaluate(`${lookAtPrinter}; __game.hub.interact();
      const input=document.getElementById('fabricationPrompt'); input.value='Mailbox'; input.dispatchEvent(new Event('input'));
      document.getElementById('fabricationMethod').value='text';`);
    await until(()=>guest.evaluate("!document.getElementById('fabricationGenerate').disabled"),'joined Fabricator authorization',25_000);
    const timings=[];
    for(const prompt of ['Mailbox','Telescope']){
      await guest.evaluate(`{
        const input=document.getElementById('fabricationPrompt'); input.value=${JSON.stringify(prompt)};
        input.dispatchEvent(new Event('input'));
        const preview=document.getElementById('fabricationPreview'),started=performance.now();
        window.hostedReadyMs=0;
        const ready=new MutationObserver(()=>{
          if(!preview.hidden&&!preview.disabled){window.hostedReadyMs=performance.now()-started;ready.disconnect()}
        });
        ready.observe(preview,{attributes:true,attributeFilter:['hidden','disabled']});
        document.getElementById('fabricationGenerate').click();
      }`);
      const ms=Math.round(await until(()=>guest.evaluate('window.hostedReadyMs'),'HTTPS '+prompt+' preview',20_000));
      assert(ms<10_000,`${prompt} took ${ms} ms over HTTPS`);
      timings.push(`${prompt} ${ms} ms`);
    }
    await guest.evaluate("document.getElementById('fabricationScreenRotate').click()");
    assert.match(await guest.evaluate("document.getElementById('fabricationScreenRotate').textContent"),/45°/);
    await guest.shot('hosted-fabrication-rotation');
    await host.evaluate("document.getElementById('hostBtn').click()");
    await until(()=>guest.evaluate("document.getElementById('fabricationGenerate').disabled"),'revocation after host stops',25_000);
    assert.deepEqual([...host.errors,...guest.errors],[]);
    console.log(`Hosted WebRTC previews over HTTPS: ${timings.join(', ')}. Rotation and host-stop revocation passed.`);
  }finally{
    await host.evaluate("if(__game.MP.host)document.getElementById('hostBtn').click()");
  }
}

try{
  const port=await until(async()=>{
    const active=await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>null);
    if(!active)return null;
    const [port,path]=active.split(/\r?\n/);
    const info=await fetch('http://127.0.0.1:'+port+'/json/version').then(r=>r.json()).catch(()=>null);
    return info?.webSocketDebuggerUrl?.endsWith(path)&&port;
  },'Chrome debugging port');
  const debugOrigin='http://127.0.0.1:'+port;
  const crossOrigin=await fetch(origin+'/api/fabrication/jobs',{
    method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},
    body:JSON.stringify({prompt:'An antique brass lantern'}),
  });
  assert.equal(crossOrigin.status,403);
  const url=origin+'/?intro=0&net=local';
  if(hostedUrl){
    await testHosted(debugOrigin);
  }else if(printer){
    await testPrinter(url,debugOrigin);
  }else if(compare||openText||natural||layout||shortPrompts||oneCall||bends||endDetails||combined||attachments||proportions||displayProps||sections||surfacePatches||cutouts){
    await compareMethods(url,debugOrigin);
  }else{
  const host=await page(url,debugOrigin);
  const room=await host.evaluate(`document.getElementById('hostBtn').click(); __game.MP.code`);
  assert(room);
  const guest=await page(url+'&room='+room,debugOrigin);
  await until(()=>guest.evaluate('!!__game.MP.hostId'),'host handshake');
  const screen=await guest.evaluate(`(() => {
    __game.hub.place(${FABRICATION_DESK.x+2.18},${FABRICATION_DESK.z-FABRICATION_SCREEN.x+.58},-Math.PI/2,0);
    __game.hub.update(1/60); __game.hubRender();
    const {camera,scene}=__game.hub;
    const printer=scene.getObjectByName('Fabrication printer');
    const point=printer.localToWorld(camera.position.clone().set(${FABRICATION_SCREEN.x},${FABRICATION_SCREEN.y},${FABRICATION_SCREEN.z}));
    point.project(camera);
    return [(point.x+1)*innerWidth/2,(1-point.y)*innerHeight/2];
  })()`);
  assert(Math.abs(screen[0]-640)>60,'the screen click is off-center');
  await guest.click(...screen);
  assert.equal(await guest.evaluate('__game.activeStation'),'fabrication');
  const inputPoint=await guest.evaluate(`(() => {
    __game.hubRender();
    const input=document.getElementById('fabricationPrompt');
    const {left,top,width,height}=input.getBoundingClientRect();
    const x=left+width/2,y=top+height/2;
    return document.elementFromPoint(x,y)===input?[x,y]:null;
  })()`);
  assert(inputPoint,'clicking the world screen shows a visible prompt input');
  await guest.click(...inputPoint);
  assert.equal(await guest.evaluate('document.activeElement.id'),'fabricationPrompt');
  await guest.shot('fabrication-screen-click');
  await guest.evaluate('__game.hub.place(-12, 6, 0, 0); __game.hub.update(1/60)');
  assert.equal(await guest.evaluate('__game.activeStation'),null,'walking away closes the terminal');
  const prompt=customSheet?'A trail cartographer in an olive jacket and rust-orange pants':'A forest-green pine tree with a brown trunk';
  await guest.evaluate(`${lookAtPrinter}; __game.hub.interact();
    const field=document.getElementById('fabricationPrompt');field.value=${JSON.stringify(prompt)};
    field.dispatchEvent(new Event('input'));
    document.getElementById('fabricationMethod').value='image';`);
  await until(()=>guest.evaluate("!document.getElementById('fabricationGenerate').disabled"),'fabrication service');
  await guest.evaluate("document.getElementById('fabricationGenerate').click()");
  await until(()=>guest.evaluate("!document.getElementById('fabricationPreview').hidden"),'generated mesh');
  await guest.evaluate("document.getElementById('fabricationScreenRotate').click()");
  assert.match(await guest.evaluate("document.getElementById('fabricationScreenRotate').textContent"),/45°/);
  await guest.shot('fabrication-screen-rotation');
  assert(await guest.evaluate(`[...document.querySelectorAll('#stationTitle,#fabricationPrompt,#fabricationPreview')].every(el=>{
    const r=el.getBoundingClientRect();
    return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
  })`),'fabrication controls fit on the screen');
  await guest.shot('fabrication-terminal');
  await guest.evaluate(`document.getElementById('fabricationPreview').click()`);
  await until(()=>guest.evaluate('__game.hub.fabrication.editing'),'placement mode');
  assert.equal(await guest.evaluate("document.getElementById('fabricationSize').value"),customSheet?'1.75 m':'2.40 m');
  await guest.evaluate(lookAtBay);
  await until(()=>guest.evaluate("__game.hub.scene.getObjectByName('Fabrication preview')?.visible"),'visible preview');
  await guest.evaluate(`(function(){
    const slider=document.getElementById('fabricationScale');
    slider.value='1';slider.dispatchEvent(new Event('input'));
  })()`);
  assert.equal(await guest.evaluate("__game.hub.scene.getObjectByName('Fabrication preview').scale.x"),1);
  await guest.evaluate("document.getElementById('fabricationAutoSize').click()");
  assert.equal(await guest.evaluate("document.getElementById('fabricationSize').value"),customSheet?'1.75 m':'2.40 m');
  await guest.evaluate("document.getElementById('fabricationRotate').click()");
  await guest.shot('fabrication-preview');
  await guest.evaluate(`(function(){
    const slider=document.getElementById('fabricationScale');
    slider.value='1.65';slider.dispatchEvent(new Event('input'));
  })()`);
  await guest.evaluate("document.getElementById('fabricationConfirm').click()");
  const position=`(()=>{const mesh=__game.hub.scene.getObjectByName('Fabricated prop');
    if(!mesh)return null;
    const anchor=mesh.userData.fabricationAnchor;
    const colors=mesh.geometry.attributes.color?.array;
    let foliage=0,bark=0;
    for(let i=0;colors&&i<colors.length;i+=3){
      const [r,g,b]=colors.subarray(i,i+3);
      if(g>1.1*r&&g>1.25*b)foliage++;
      if(r>1.25*g&&g>1.25*b)bark++;
    }
    return [anchor.x,mesh.position.y,anchor.z,anchor.yaw,mesh.geometry.index.count/3,foliage,bark,colors?.length||0,mesh.scale.x,!!mesh.isSkinnedMesh,anchor.walkAt]})()`;
  const placed=await until(()=>guest.evaluate(position),'guest prop');
  assert.deepEqual(await until(()=>host.evaluate(position),'host prop'),placed);
  assert.equal(placed[3],Math.PI/2);
  assert.equal(placed[8],1.65);
  assert.equal(placed[9],!!customSheet,'the person walks and ordinary props stay decorative');
  assert(placed[4]>100);
  assert(placed[7]>100,'the shared mesh has vertex colors');
  if(!customSheet)assert(placed[5]>100&&placed[6]>100,'the shared pine has green foliage and brown bark');
  assert.equal(await guest.evaluate('__game.hub.fabrication.editing'),false);
  await guest.evaluate(`__game.hub.place(${placed[0]}, ${placed[2]+2.25}, 0, -.43); __game.hub.update(1/60)`);
  await guest.shot('fabricated-prop');
  const walkState=`(()=>{const mesh=__game.hub.scene.getObjectByName('Fabricated prop');
    if(!mesh?.isSkinnedMesh)return null;
    const thighs=mesh.skeleton.bones.filter(bone=>bone.name==='Fabrication thigh');
    return [mesh.position.x,mesh.position.z,mesh.rotation.y,...thighs.map(bone=>bone.rotation.x)]})()`;
  const sample=`__game.hub.fabrication.animate(${placed[10]+1225}); ${walkState}`;
  if(customSheet){
    await until(async()=>{
      const motion=await guest.evaluate(walkState);
      return motion&&Math.hypot(motion[0]-placed[0],motion[1]-placed[2])>.35&&Math.abs(motion[3]-motion[4])>.22;
    },'a real walk stride');
    assert.deepEqual(await guest.evaluate(sample),await host.evaluate(sample),'peers agree on patrol position and stride at the same time');
    await guest.evaluate(`__game.hub.place(${placed[0]+1.80}, ${placed[2]+4.72}, -.23, -.19); __game.hub.update(1/60)`);
    await guest.shot('fabricated-person-walking');
    await guest.recordWalk(placed[10]);
  }
  const late=await page(url+'&room='+room,debugOrigin);
  assert.deepEqual(await until(()=>late.evaluate(position),'late join prop'),placed);
  if(customSheet)assert.deepEqual(await late.evaluate(sample),await host.evaluate(sample),'late join preserves the walk phase');
  assert.deepEqual([...host.errors,...guest.errors,...late.errors],[]);
  console.log(`Fabrication terminal, walk-away, demo mesh job, color, rotation, auto and manual sizing, host placement, and late join passed (${placed[4]} triangles).`);
  }
}finally{
  for(const socket of clients)socket.close();
  if(browser.exitCode===null){
    browser.kill();
    await Promise.race([once(browser,'exit'),delay(5000)]).catch(()=>{});
  }
  await close();
  const checked=await realpath(temp);
  if(dirname(checked)===tempParent)await rm(checked,{recursive:true,force:true,maxRetries:4,retryDelay:300});
}
