// Aritor's crowd in the real city: what it costs, and pictures of it.
//
//   node tools/aritor_crowd.mjs                         a market square as full as it gets (about 80 people): draws and triangles by cap
//   node tools/aritor_crowd.mjs --gpu [--size 1920x1080]  the same on this computer's own graphics card, in a window, with frame times. Run this on
//                                                       the kind of PC the game is for before changing `full` in src/aritor/config.js
//   node tools/aritor_crowd.mjs --shot out.png --eye x,h,z --at x,h,z [--stage '[{"seed":3,"body":"weaver","x":0,"z":0}]'] [--only] [--step 5]
//        heights are above the ground; --step is the dial (0 sunset .. 4 midday, 5 late afternoon); --size 1280x720; --live seconds before the picture
// Without --gpu everything is drawn in software, which shows what is right and counts what is drawn but says nothing about speed.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {existsSync,createReadStream,writeFileSync} from 'node:fs';
const require=createRequire(import.meta.url),root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),esbuild=require('esbuild');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=createRequire('/')('playwright'))}
const A={size:'',eye:'-2364,1.6,22',at:'-2364,1.3,10',step:'5',live:'3',caps:'0,2,4,6,8,12',quality:'high'};
for(let i=2;i<process.argv.length;i++){const k=process.argv[i].replace(/^--/,'');A[k]=['gpu','only'].includes(k)?true:process.argv[++i]}
const size=(A.size||(A.gpu?'1920x1080':A.shot?'1280x720':'160x90')).split('x').map(Number),nums=s=>s.split(',').map(Number),eye=nums(A.eye),at=nums(A.at);
const js=(await esbuild.build({entryPoints:[join(root,'tools/aritor_crowd_page.js')],bundle:true,write:false,format:'iife',nodePaths:[resolve(root,'node_modules')],define:{__KIT_HASH__:'"x"'},logLevel:'error',alias:{'three/addons':join(root,'node_modules/three/examples/jsm')}})).outputFiles[0].text;
const server=createServer((q,s)=>{const u=q.url.split('?')[0];
  if(u==='/'){s.setHeader('content-type','text/html');s.end('<!doctype html><style>body{margin:0;overflow:hidden}canvas{display:block}</style><body><script src=/page.js></script>')}
  else if(u==='/page.js'){s.setHeader('content-type','text/javascript');s.end(js)}
  else{const f=resolve(root,'.'+u);if(f.startsWith(join(root,'models'))&&existsSync(f))createReadStream(f).pipe(s);else{s.statusCode=404;s.end()}}}).listen(0,'127.0.0.1');
await new Promise(ok=>server.once('listening',ok));
const browser=await chromium.launch(A.gpu?{headless:false,args:['--disable-gpu-vsync','--disable-frame-rate-limit']}:{executablePath:process.env.CHROMIUM||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const page=await browser.newPage({viewport:{width:size[0],height:size[1]}}),errs=[];page.setDefaultTimeout(0);
page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,900))});
await page.goto(`http://127.0.0.1:${server.address().port}/`);
// in software: a small sky and a short street, or it takes minutes
const light=A.gpu?{}:A.shot?{pano:[1024,256],steps:24,noise:32,tex:512,shadow:2048,fft:64,near:110,mid:400,plants:0.3}:{pano:[512,128],steps:6,noise:32,tex:256,shadow:512,fft:64,near:60,mid:120,plants:0.1};
if(!await page.evaluate(([q,o,x,z,s])=>window.T.build(q,o,x,z,s),[A.quality,light,eye[0],eye[2]+8,+A.step]))throw new Error('the crowd did not load');
const live=async s=>{for(let i=0;i<8;i++){await page.evaluate(n=>window.T.live(n,0.05),Math.max(1,Math.round(s*2.5)));await page.waitForTimeout(50)}};
if(A.stage)await page.evaluate(([l,o])=>window.T.stage(l,o),[JSON.parse(A.stage),!!A.only]);
if(A.shot){
  await page.evaluate(([p,q])=>window.T.look(p,q),[eye,at]);await live(+A.live);
  let i;for(let k=0;k<6;k++)i=await page.evaluate(()=>window.T.frame(1));
  writeFileSync(A.shot,Buffer.from((await page.evaluate(()=>window.T.picture())).split(',')[1],'base64'));console.log(A.shot,JSON.stringify(i));
}else{
  // twenty more people close round the player, so the square is as full as it ever gets
  const r=k=>{const x=Math.sin(k*127.1)*43758.5;return x-Math.floor(x)};
  await page.evaluate(l=>window.T.stage(l,false),Array.from({length:20},(_,i)=>({seed:i+1,x:eye[0]+r(i)*14-7,z:eye[2]-2-r(i+50)*12,yaw:r(i+9)*6.28,talk:i%4?0:1})));
  await page.evaluate(([p,q])=>window.T.look(p,q),[eye,at]);await live(3);
  console.log(await page.evaluate(()=>window.T.gpu()),size.join('x'),A.quality);
  await page.evaluate(()=>window.T.show(false));const none=await page.evaluate(()=>window.T.frame(3)),idle=A.gpu?await page.evaluate(()=>window.T.time(120)):0;await page.evaluate(()=>window.T.show(true));
  console.log(`the city without its crowd: ${none.calls} draws, ${(none.tris/1e6).toFixed(2)}M triangles${A.gpu?`, ${idle.toFixed(2)} ms a frame`:''}`);
  for(const cap of nums(A.caps)){
    await page.evaluate(n=>window.T.cap(n),cap);await live(2);
    const s=await page.evaluate(()=>window.T.frame(3)),cpu=await page.evaluate(()=>window.T.think(100)),ms=A.gpu?await page.evaluate(()=>window.T.time(120)):0;
    console.log(`cap ${String(cap).padStart(2)}: ${s.people} people (${s.full} full, ${s.mid} light, ${s.far} simple) add ${s.calls-none.calls} draws, ${((s.tris-none.tris)/1e6).toFixed(2)}M triangles; moving everyone ${cpu.toFixed(1)} ms; dressing one at most ${s.dressMs.toFixed(0)} ms${A.gpu?`; ${ms.toFixed(2)} ms a frame, ${(ms-idle).toFixed(2)} of it the crowd`:''}`);
  }
}
await browser.close();server.close();if(errs.length){console.error([...new Set(errs)].slice(0,6).join('\n'));process.exit(1)}
