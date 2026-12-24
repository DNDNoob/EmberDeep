// The city's plan, worked out off the page's own thread. Bundled on its own by build.mjs (the define __ARITOR_WORKER__) and started by plan-load.js.
import {buildPlan} from './plan.js';

// every typed array's buffer, wherever it sits in the plan, so the whole thing moves to the page instead of being copied
function buffers(o,into){
  if(ArrayBuffer.isView(o))into.add(o.buffer);else if(o&&typeof o==='object')for(const v of Array.isArray(o)?o:Object.values(o)){if(v&&typeof v==='object')buffers(v,into)}
  return into;
}
onmessage=async e=>{
  let at=0;
  try{const P=await buildPlan(e.data.seed,{tick:async p=>{if(p-at>=0.01){at=p;postMessage({p})}}});postMessage({plan:P},[...buffers(P,new Set())])}
  catch(err){postMessage({error:String(err?.stack||err)})}
};
