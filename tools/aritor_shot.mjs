// A headless picture of anything in Aritor's mesh format, drawn with the real material, light, shadows, exposure and film grade
// (a cheap analytic sky stands in for the baked one), on a ground plane beside a 1.7 m post for scale.
//
//   node tools/aritor_shot.mjs <module> [export-or-expression] [options]
//     module      path of an ES module, e.g. src/assets/aritor-props.js
//     expression  an export name (a function is called with no arguments), or JavaScript with the module's exports, M (the module),
//                 Kit and THREE in scope, e.g. "palace({seed:2})" or "[{geometry:well(),x:3},{geometry:cart(),x:-3}]"
//                 (default: the module's default export). It may return a BufferGeometry, a Kit, an Object3D (catalog model),
//                 instanced lots {template,iA,iB,iC} (drawn with the houses material), or a list of these with x,y,z,yaw.
//   --hour noon|sunset|night (or a list: noon,sunset,night -> one file each)     --size 960x540      --out shot.png
//   --yaw 25 --pitch 8 (degrees; yaw 0 looks from the -z side, the front of a lot)   --dist <m>      --target x,y,z
//   --eye x,y,z (camera position; overrides yaw/pitch/dist)   --fov 55   --grid (1 m checker ground)   --noground   --nopost
//   --post x,z   --sun el,az   --lit 0..1   --glow 0..1 (faddras light on walls at night, 0.08)   --haze 1   --exposure <x>   --time <s>
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url),root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const esbuild=require('esbuild');let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=createRequire('/')('playwright'))}
const pos=[],A={hour:'noon',size:'960x540',out:'shot.png',yaw:'25',pitch:'8',fov:'55',haze:'1',glow:'0.08',time:'3'},argv=process.argv.slice(2);
for(let i=0;i<argv.length;i++){const a=argv[i];if(!a.startsWith('--'))pos.push(a);else if(['--grid','--noground','--nopost'].includes(a))A[a.slice(2)]=true;else A[a.slice(2)]=argv[++i]}
if(!pos.length){console.error('usage: node tools/aritor_shot.mjs <module> [export-or-expression] [--hour noon,sunset,night] [--dist m] [--yaw d] [--pitch d] [--size WxH] [--out file.png]');process.exit(1)}
const mod=resolve(process.cwd(),pos[0]),expr=(pos[1]||'default').trim(),name=/^[A-Za-z_$][\w$]*$/.test(expr);
const entry=`import * as M from ${JSON.stringify(mod)};import * as THREE from 'three';import {Kit} from './src/assets/aritor-kit.js';import {shoot} from './tools/aritor_shot_page.js';
const names=Object.keys(M).filter(k=>k!=='default'&&k!=='Kit'&&k!=='THREE'&&k!=='M');
window.__shoot=o=>{const v=${name?`M[${JSON.stringify(expr)}]`:`(new Function('M','Kit','THREE',...names,${JSON.stringify('return ('+expr+')')}))(M,Kit,THREE,...names.map(k=>M[k]))`};
  if(v===undefined)throw new Error('no export '+${JSON.stringify(expr)}+' (exports: '+Object.keys(M).join(', ')+')');return shoot(typeof v==='function'?v():v,o)};`;
const built=await esbuild.build({stdin:{contents:entry,resolveDir:root,sourcefile:'entry.js'},bundle:true,write:false,format:'iife',nodePaths:[resolve(root,'node_modules')],logLevel:'error',loader:{'.json':'json'}}).catch(()=>process.exit(1));
const list=v=>v===undefined?undefined:v.split(',').map(Number),size=A.size.split('x').map(Number),hours=A.hour.split(',');
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let failed=false;
for(const hour of hours){
  const t0=Date.now(),page=await browser.newPage({viewport:{width:size[0],height:size[1]}}),errs=[];
  page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.text().slice(0,1500))});
  const out=resolve(process.cwd(),hours.length>1?A.out.replace(/(\.png)?$/,'-'+hour+'.png'):A.out);mkdirSync(dirname(out),{recursive:true});
  try{
    await page.setContent('<!doctype html><body></body>');await page.addScriptTag({content:built.outputFiles[0].text});
    const info=await page.evaluate(o=>window.__shoot(o),{size,hour,yaw:+A.yaw,pitch:+A.pitch,fov:+A.fov,dist:A.dist&&+A.dist,target:list(A.target),eye:list(A.eye),grid:A.grid,ground:!A.noground,
      post:A.nopost?null:list(A.post),sun:list(A.sun),lit:A.lit===undefined?undefined:+A.lit,glow:+A.glow,haze:+A.haze,exposure:A.exposure&&+A.exposure,time:+A.time});
    await page.screenshot({path:out});console.log(out,JSON.stringify(info),((Date.now()-t0)/1000).toFixed(1)+'s');
  }catch(e){failed=true;console.error(String(e.message||e).slice(0,600))}
  const bad=errs.filter(e=>!/GPU stall|ReadPixels/.test(e));if(bad.length){failed=true;console.error(bad.slice(0,6).join('\n'))}
  await page.close();
}
await browser.close();process.exit(failed?1:0);
