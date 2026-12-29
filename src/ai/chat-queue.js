/* The order the browser model takes its requests in (worker.js): one at a time, first come first served, except that a reply
   somebody is waiting on (rank above 0, /talk) goes ahead of follow-ups still waiting their turn (rank below 0, /choices).
   run(job) resolves when the job is done; returns push(job). No worker globals, so node can check it. */
export function createChatQueue(run){
  const waiting=[];let busy=false;
  async function pump(){
    if(busy)return;busy=true;
    while(waiting.length){const job=waiting.shift();try{await run(job)}catch(e){console.warn(e)}}
    busy=false;
  }
  return job=>{
    const at=job.rank>0?waiting.findIndex(w=>w.rank<0):-1;
    if(at<0)waiting.push(job);else waiting.splice(at,0,job);
    void pump();
  };
}
