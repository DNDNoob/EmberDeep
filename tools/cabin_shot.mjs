// node tools/cabin_shot.mjs <page.js> <outDir>  -- renders the still wood cabin's models on their own (software GL) for review.
// <page.js> is an ES module inside the repo that default-exports [{name,w,h,build:(THREE)=>({scene,cam})}]; each view is written to <outDir>/<name>.png
// and its triangles, draw calls and build time are printed.
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const views=resolve(process.argv[2]),out=resolve(process.argv[3]||'/tmp/cabin-shots');mkdirSync(out,{recursive:true});
const entry=`import * as THREE from 'three';import views from ${JSON.stringify(views)};
const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.ACESFilmicToneMapping;document.body.append(r.domElement);
window.__names=views.map(v=>v.name);
window.__draw=i=>{const v=views[i],t0=performance.now(),{scene,cam}=v.build(THREE),ms=performance.now()-t0,w=v.w||1280,h=v.h||800;
  r.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();r.render(scene,cam);
  return {name:v.name,tris:r.info.render.triangles,calls:r.info.render.calls,ms:Math.round(ms),png:r.domElement.toDataURL('image/png')}};`;
const js=await build({stdin:{contents:entry,resolveDir:root,loader:'js'},bundle:true,format:'iife',write:false,target:'es2020'});
const page=resolve(out,'page.html');
writeFileSync(page,'<!doctype html><meta charset="utf-8"><body style="margin:0"><script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await br.newPage();let bad=0;
pg.on('pageerror',e=>{bad++;console.error(String(e))});pg.on('console',m=>{if(m.type()==='error'){bad++;console.error(m.text().slice(0,600))}});
await pg.goto(pathToFileURL(page).href);
for(const i of (await pg.evaluate(()=>window.__names)).keys()){
  const v=await pg.evaluate(i=>window.__draw(i),i);
  writeFileSync(resolve(out,v.name+'.png'),Buffer.from(v.png.split(',')[1],'base64'));
  console.log(v.name,v.tris+' tris',v.calls+' calls',v.ms+' ms');
}
await br.close();process.exit(bad?1:0);
