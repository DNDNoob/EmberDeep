import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createFabricationServer} from './fabrication-server.mjs';

const inventoryCalls=[];
const layoutCalls=[];
const model=createServer(async (request,response)=>{
  const send=data=>{
    response.writeHead(200,{'Content-Type':'application/json'});
    response.end(JSON.stringify(data));
  };
  if(request.url==='/api/tags'){
    send({models:[{name:'fixture',size:900_000_000}]});
    return;
  }
  const chunks=[];
  for await(const chunk of request)chunks.push(chunk);
  const {messages}=JSON.parse(Buffer.concat(chunks));
  const prompt=messages.at(-1).content.toLowerCase();
  const inventory=messages[0].content.includes('product designer');
  (inventory?inventoryCalls:layoutCalls).push(prompt);
  const message=inventory&&prompt.endsWith('mailbox')?'box, front door, support post':'facets, mineral';
  const duration=!inventory?1450:({unfamiliarshape:10_000,geode:7500,'red mailbox':5600})[prompt]??2650;
  // Send headers first to catch a timeout while the model response body is pending.
  response.writeHead(200,{'Content-Type':'application/json'});
  response.flushHeaders();
  const timer=setTimeout(()=>response.end(JSON.stringify({message:{content:message}})),duration);
  response.once('close',()=>clearTimeout(timer));
});
model.listen(0,'127.0.0.1');
await once(model,'listening');
const cacheRoot=await realpath(tmpdir());
const cache=await mkdtemp(join(cacheRoot,'emberdeep-deadline-'));
const {origin,close}=await createFabricationServer({
  port:0,cache,plannerOptions:{endpoint:'http://127.0.0.1:'+model.address().port,model:'fixture'},
});

async function submit(prompt){
  const start=performance.now();
  const api=origin+'/api/fabrication';
  const submitted=await fetch(api+'/jobs',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({prompt,mode:'text'}),
  });
  assert.equal(submitted.status,202);
  let job=await submitted.json();
  while(job.state==='working'&&performance.now()-start<10000){
    await wait(90);
    job=await fetch(api+'/jobs/'+job.id).then(response=>response.json());
  }
  if(job.state==='ready'){
    const asset=await fetch(api+'/assets/'+job.asset);
    assert(asset.ok);
    assert((await asset.arrayBuffer()).byteLength>100);
  }
  const ms=Math.round(performance.now()-start);
  assert(ms<10000&&job.state!=='working',JSON.stringify({prompt,ms,job}));
  return {job,ms};
}

try{
  const cold=await submit('Mailbox');
  assert.equal(cold.job.state,'ready');
  assert(cold.ms<5000,'the normally delayed mailbox still meets the usual target');
  assert.equal(cold.job.detail.parts,5);
  assert.equal(layoutCalls.length,0);
  const repeat=await submit('mailbox');
  assert.equal(repeat.job.asset,cold.job.asset);
  assert.deepEqual(inventoryCalls,['mailbox']);
  assert(repeat.ms<cold.ms);

  const slow=await submit('Red mailbox');
  assert.equal(slow.job.state,'ready');
  assert(slow.ms>5000,'a usable plan over five seconds still completes within the extended budget');

  const stalled=await submit('unfamiliarshape');
  assert.equal(stalled.job.state,'failed');
  assert.match(stalled.job.error,/ran out of planning time/);
  assert.equal(layoutCalls.length,0,'an inventory timeout must not trigger a new model call');

  const sharedDeadline=await submit('geode');
  assert.equal(sharedDeadline.job.state,'failed');
  assert.match(sharedDeadline.job.error,/ran out of planning time/);
  assert.equal(layoutCalls.length,1,'the layout fallback only receives the remaining budget');
  console.log({delayedMailboxMs:cold.ms,cachedMailboxMs:repeat.ms,extendedMailboxMs:slow.ms,
    stalledInventoryMs:stalled.ms,sharedDeadlineMs:sharedDeadline.ms});
}finally{
  await close();
  model.closeAllConnections();
  await new Promise(resolve=>model.close(resolve));
  const checked=await realpath(cache);
  if(dirname(checked)===cacheRoot)await rm(checked,{recursive:true,force:true});
}
