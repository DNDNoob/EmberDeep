// node tools/compile_async_test.mjs  -- src/lib/compile-async.js against a fake renderer: waits until every program is ready, and a
// material disposed while it waits does not leave it hanging. No browser.
import assert from 'node:assert/strict';
import {tolerantCompile} from '../src/lib/compile-async.js';

function fake(parallel){
  const props=new Map(),get=m=>{if(!props.has(m))props.set(m,{});return props.get(m)};
  let asked=0;
  const material=(ready=false)=>{const m={ready};get(m).currentProgram={isReady:()=>(asked++,m.ready)};return m};
  const renderer=tolerantCompile({properties:{get},extensions:{get:()=>parallel?{}:null},compile:(scene)=>new Set(scene.materials)});
  return {renderer,material,dispose:m=>props.delete(m),asked:()=>asked};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const settled=p=>Promise.race([p,wait(500).then(()=>'hung')]);

for(const parallel of [true,false]){
  const {renderer,material,dispose,asked}=fake(parallel);
  // normal materials: not done until every one is ready
  const a=material(),b=material(true),scene={materials:[a,b]};
  let done=false;const p=renderer.compileAsync(scene,{}).then(s=>(done=true,s));
  assert.equal(asked()>0,parallel,'asks at once only with the parallel compile extension');
  await wait(40);assert.equal(done,false,'resolved before its programs were ready');
  a.ready=true;assert.equal(await settled(p),scene);
  // disposed mid-poll: done, without throwing
  const c=material(),d=material(),other={materials:[c,d]},q=renderer.compileAsync(other,{});
  await wait(30);dispose(c);d.ready=true;
  assert.equal(await settled(q),other,'a disposed material left it hanging');
  assert.equal(await settled(renderer.compileAsync({materials:[]},{})).then(s=>s.materials.length),0);
}
console.log('compile_async_test ok');
