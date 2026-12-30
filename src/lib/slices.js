// Long work cut into small pieces, so that no frame waits for it. The work is a generator that yields often (every step well under a few ms).
//   run(gen) -> its result, all at once (checks, tools, and where the thing is needed this very moment)
//   sliced(gen, dropped?) -> Promise of its result, done a few ms at a time in idle moments, taking turns with whatever else is being built;
//                            once dropped() is true nothing more of it is done (the promise resolves with undefined)
export const SLICE=5;   // ms of work at a time
export function run(gen){let r;while(!(r=gen.next()).done);return r.value}
const queue=[];let asked=false;
const later=fn=>globalThis.requestIdleCallback?globalThis.requestIdleCallback(fn,{timeout:50}):setTimeout(fn,0);
function pump(){
  asked=false;const job=queue.shift();if(!job)return;
  const t0=performance.now();
  try{
    let r=job.dropped?.()?{done:true}:null;
    while(!r?.done){r=job.gen.next();if(performance.now()-t0>=SLICE)break}
    if(r.done)job.ok(r.value);else queue.push(job);
  }catch(e){job.fail(e)}
  if(queue.length&&!asked){asked=true;later(pump)}
}
export function sliced(gen,dropped){
  return new Promise((ok,fail)=>{queue.push({gen,dropped,ok,fail});if(!asked){asked=true;later(pump)}});
}
