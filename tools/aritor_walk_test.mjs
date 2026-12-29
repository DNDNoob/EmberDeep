// Aritor's people keep their feet on the ground: a planted sole must not slide or float, on the flat, uphill, downhill or across a slope, for every
// body, load and way of walking; and a cane or a staff stands still while it is leaned on.   node tools/aritor_walk_test.mjs [--show] [--node]
// --node: no browser, only the light copies (all the crowd but the nearest few); room_check runs that. Without it, the full people too, in Chromium.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {existsSync,createReadStream} from 'node:fs';
const require=createRequire(import.meta.url),root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),esbuild=require('esbuild'),show=process.argv.includes('--show');
const js=(await esbuild.build({entryPoints:[join(root,'tools/aritor_walk_page.js')],bundle:true,write:false,format:'iife',nodePaths:[resolve(root,'node_modules')],define:{__KIT_HASH__:'"x"'},logLevel:'error',alias:{'three/addons':join(root,'node_modules/three/examples/jsm')}})).outputFiles[0].text;
const node=process.argv.includes('--node'),errs=[];let bad=0,n=0,server=null,browser=null;
if(node){   // the page's script here, with the model files read from disk
  const {readFile}=await import('node:fs/promises');
  globalThis.window=globalThis.self=globalThis;globalThis.location={protocol:'http:',href:'http://127.0.0.1/'};globalThis.ProgressEvent??=class{};
  // pictures count as loaded at once: nobody looks at them here
  class Img extends EventTarget{style={};width=1;height=1;set src(u){setTimeout(()=>{this.dispatchEvent(new Event('load'));this.onload?.()})}decode(){return Promise.resolve()}}
  globalThis.document={createElementNS:()=>new Img(),createElement:()=>({style:{},getContext:()=>null})};
  const web=globalThis.fetch;globalThis.fetch=async q=>{const u=typeof q==='string'?q:q.url;if(/^(data|blob):/.test(u))return web(q);return new Response(await readFile(resolve(root,'.'+new URL(u,location.href).pathname)))};
  const R=globalThis.Request;globalThis.Request=class extends R{constructor(u,o){super(new URL(u,location.href),o)}};
  globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});globalThis.Image=Img;
  (0,eval)(js);
}else{
  let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=createRequire('/')('playwright'))}
  server=createServer((q,s)=>{const u=q.url.split('?')[0];
    if(u==='/'){s.setHeader('content-type','text/html');s.end('<!doctype html><body><script src=/page.js></script>')}
    else if(u==='/page.js'){s.setHeader('content-type','text/javascript');s.end(js)}
    else{const f=resolve(root,'.'+u);if(f.startsWith(join(root,'models'))&&existsSync(f))createReadStream(f).pipe(s);else{s.statusCode=404;s.end()}}}).listen(0,'127.0.0.1');
  await new Promise(ok=>server.once('listening',ok));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
}
const ok=(c,what)=>{n++;if(!c){bad++;console.log('FAIL',what)}else if(show)console.log('ok  ',what)};
const BODIES=['carter','weaver','merchant','matron','boy','girl','guard','robe','gown'],SLIDE=2,OFF=1.5;   // centimeters
for(const full of node?[false]:[false,true]){
  const page=node?{evaluate:(f,a)=>f(a),close(){}}:await browser.newPage();
  if(!node){page.setDefaultTimeout(0);page.on('pageerror',e=>errs.push(String(e)));await page.goto(`http://127.0.0.1:${server.address().port}/`)}
  if(!await page.evaluate(([b,f])=>window.T.build(b,f),[full?['carter','weaver']:BODIES,full])){console.log('the models did not load');process.exit(1)}
  const L=[];
  for(const body of full?['carter','weaver']:BODIES){
    const kid=body==='boy'||body==='girl',speeds=kid?[0.9]:[0.8,1.2,1.5];
    for(const speed of speeds)L.push({body,speed});
    L.push({body,speed:1.1,slope:0.16},{body,speed:1.1,slope:-0.16},{body,speed:1,side:0.12},{body,speed:1.1,scale:0.93,yaw:2.1},{body,speed:1.1,scale:1.07});
    if(!full)L.push({body,speed:kid?1.5:3,act:'run'});
  }
  if(!full)L.push({body:'matron',speed:0.6,carry:'stick'},{body:'merchant',speed:0.55,carry:'stick'},{body:'merchant',speed:0.6,carry:'stick',slope:0.12},{body:'robe',speed:0.8,carry:'staff'},{body:'carter',speed:0.9,carry:'sack'},{body:'carter',speed:0.9,carry:'crate'},{body:'weaver',speed:1,carry:'basket'},{body:'guard',speed:0.95,carry:'spear'},{body:'merchant',speed:0.55,gait:'old'});
  for(const o of L){
    const r=await page.evaluate(o=>window.T.walk(o),{...o,full}),name=`${full?'full':'light'} ${Object.entries(o).map(([k,v])=>k==='body'?v:k+' '+v).join(', ')}: ${JSON.stringify(r)}`;
    ok(!r.none&&r.slid<SLIDE,'a planted foot stays: '+name);
    ok(r.low>-OFF,'and does not sink: '+name);
    if(o.act!=='run')ok(r.high<OFF,'nor float: '+name);
    if(o.carry==='stick'||o.carry==='staff')ok(r.cane<SLIDE&&r.caneLow>-OFF&&r.stood>0.45&&r.stood<0.8,'the stick is planted: '+name);
  }
  await page.close();
}
await browser?.close();server?.close();for(const e of errs)console.log(e);
console.log(bad||errs.length?`${bad} of ${n} failed`:`aritor_walk_test: ${n} checks passed`);process.exit(bad||errs.length?1:0);
