// Gets the plan of Aritor ready: in a worker, or in slices on the page where there are none. It is built once and kept for the page session,
// so a second visit has it at once.
import {buildPlan,planQueries} from './plan.js';
import {SEED} from './config.js';
import {clearDoorTrees} from './door-trees.js';

const SOURCE=typeof __ARITOR_WORKER__==='string'?__ARITOR_WORKER__:'';
let held=null,done=0,stop=null;
const listeners=new Set(),tell=p=>{done=Math.max(done,p);for(const f of listeners)f(done)};

const away=()=>new Promise((res,rej)=>{
  const url=URL.createObjectURL(new Blob([SOURCE],{type:'text/javascript'})),w=new Worker(url),end=(f,v)=>{w.terminate();URL.revokeObjectURL(url);stop=null;f(v)};
  stop=()=>end(rej,Object.assign(new Error('plan dropped'),{dropped:true}));
  w.onmessage=({data})=>{if(data.plan)end(res,data.plan);else if(data.error)end(rej,new Error(data.error));else tell(data.p)};
  w.onerror=e=>end(rej,new Error(e.message||'worker'));w.postMessage({seed:SEED});
});
async function make(){
  if(SOURCE&&typeof Worker==='function')try{return planQueries(clearDoorTrees(await away()))}catch(e){if(e.dropped)throw e;console.warn('aritor: planning on the page instead',e.message)}
  // a few milliseconds at a time, so the page keeps drawing
  let last=performance.now();
  return planQueries(clearDoorTrees(await buildPlan(SEED,{tick:async p=>{tell(p);if(performance.now()-last>8){await new Promise(r=>setTimeout(r));last=performance.now()}}})));
}

export function loadPlan({onProgress}={}){
  if(onProgress){listeners.add(onProgress);onProgress(done)}
  held??=make().then(P=>{tell(1);return P},e=>{held=null;done=0;throw e});
  return onProgress?held.finally(()=>listeners.delete(onProgress)):held;
}
// forget the plan (and stop the worker if it is still at it)
export function disposePlan(){stop?.();held=null;done=0}
