import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {request} from 'node:http';
import {mkdtemp,realpath,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {createFabricationServer} from './fabrication-server.mjs';
import {FABRICATION_PAGES_URL} from '../src/fabrication-protocol.js';

const publicOrigin='https://friends.example';
const pagesOrigin=new URL(FABRICATION_PAGES_URL).origin;
const temp=await realpath(tmpdir());
const cache=await mkdtemp(join(temp,'emberdeep-host-room-'));
const {origin,guestServer,close}=await createFabricationServer({
  port:0,sharePort:0,shareOrigin:publicOrigin,cache,plannerOptions:{model:''},
});
const id=randomBytes(16).toString('hex'),proof=randomBytes(32).toString('hex');
const otherProof=randomBytes(32).toString('hex'),code='ABCDEF';
const member=(peer,key)=>({peer,digest:createHash('sha256').update(key).digest('hex')});
const roster=[member('peer-1',proof),member('peer-2',otherProof)];
const api='/api/fabrication';
const prop={prompt:'A basketball',mode:'text'};

function publicRequest(path,{method='GET',key,room=code,body,host='friends.example',originHeader=publicOrigin,preflight}={}){
  return new Promise((resolve,reject)=>{
    const headers={Host:host,Origin:originHeader,'X-EmberDeep-Room':room};
    if(key)headers['X-EmberDeep-Proof']=key;
    if(body)headers['Content-Type']='application/json';
    if(preflight){
      headers['Access-Control-Request-Method']=preflight;
      headers['Access-Control-Request-Headers']='content-type,x-emberdeep-room,x-emberdeep-proof';
    }
    const req=request({host:'127.0.0.1',port:guestServer.address().port,path:api+path,method,headers},res=>{
      const chunks=[];
      res.on('data',data=>chunks.push(data));
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
      res.on('error',reject);
    });
    req.on('error',reject);
    req.setTimeout(5000,()=>req.destroy(new Error('Guest request timed out')));
    req.end(body?JSON.stringify(body):undefined);
  });
}
const control=(body,requestOrigin=origin)=>fetch(origin+api+'/host-room',{
  method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(body),
});
const parsed=res=>JSON.parse(res.body);

try{
  const local=await fetch(origin+api+'/status').then(res=>res.json());
  assert.equal(local.pagesUrl,FABRICATION_PAGES_URL);
  const fromPages={originHeader:pagesOrigin};
  const preflight=await publicRequest('/jobs',{...fromPages,method:'OPTIONS',preflight:'POST'});
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers['access-control-allow-origin'],pagesOrigin);
  assert.match(preflight.headers['access-control-allow-headers'],/X-EmberDeep-Proof/);
  const unrelated=await publicRequest('/jobs',{method:'OPTIONS',preflight:'POST',originHeader:'https://outsider.example'});
  assert.equal(unrelated.status,403);
  assert.equal(unrelated.headers['access-control-allow-origin'],undefined);
  assert.equal((await publicRequest('/host-room',{...fromPages,method:'OPTIONS',preflight:'POST'})).status,403);
  assert.equal(parsed(await publicRequest('/status')).available,false);
  assert.equal(parsed(await publicRequest('/status',fromPages)).available,false);
  assert.equal((await publicRequest('/jobs',{method:'POST',body:prop,key:proof})).status,403);
  assert.equal((await publicRequest('/host-room',{method:'POST',body:{id,code,members:roster}})).status,403);
  assert.equal((await control({id,code,members:roster},publicOrigin)).status,403,'the public page cannot register a roster on localhost');
  assert((await control({id,code,members:roster})).ok);
  assert.equal(parsed(await publicRequest('/status',{...fromPages,key:proof})).available,true);
  assert.equal(parsed(await publicRequest('/status',{key:proof})).available,true);
  assert.equal(parsed(await publicRequest('/status',{key:proof,room:'QQQQQQ'})).available,false);
  assert.equal(parsed(await publicRequest('/status',{key:roster[0].digest})).available,false,'the digest is not a bearer secret');
  assert.equal((await publicRequest('/jobs',{method:'POST',body:prop,key:proof,originHeader:'https://outsider.example'})).status,403);
  assert.equal((await publicRequest('/jobs',{...fromPages,method:'POST',body:prop})).status,403);
  assert.equal((await publicRequest('/host-room',{...fromPages,method:'POST',key:proof,body:{id,end:true}})).status,403);
  const start=await publicRequest('/jobs',{...fromPages,method:'POST',body:prop,key:proof});
  assert.equal(start.status,202,start.body.toString());
  assert.equal(start.headers['access-control-allow-origin'],pagesOrigin);
  let job=parsed(start);
  assert.equal((await publicRequest('/jobs/'+job.id,{key:otherProof})).status,404,'joined guests cannot poll each other’s jobs');
  for(let i=0;i<30&&job.state==='working';i++){
    await delay(200);
    job=parsed(await publicRequest('/jobs/'+job.id,{...fromPages,key:proof}));
  }
  assert.equal(job.state,'ready',JSON.stringify(job));
  const shared=await publicRequest('/assets/'+job.asset,{key:otherProof});
  assert.equal(shared.status,200,'joined friends can see the room’s generated prop');
  assert.match(shared.headers['cache-control'],/private, no-store/);
  assert.equal((await publicRequest('/assets/'+job.asset,{...fromPages,key:otherProof})).headers['access-control-allow-origin'],pagesOrigin);
  assert.equal((await publicRequest('/assets/'+job.asset)).status,403);
  assert((await control({id,code,members:[roster[1]]})).ok);
  assert.equal((await publicRequest('/jobs',{method:'POST',body:prop,key:proof})).status,403,'a departing guest loses access');
  assert((await control({id,end:true})).ok);
  assert.equal((await publicRequest('/jobs',{...fromPages,method:'POST',body:prop,key:otherProof})).status,403,'the remaining guest loses access when the host stops');
  assert.equal((await control({id,code,members:roster})).status,400,'an ended room cannot be renewed by a delayed update');
  console.log('Hosted access passed for GitHub Pages and same-origin guests, unjoined visitors, leaving, and host shutdown.');
}finally{
  await close();
  const checked=await realpath(cache);
  if(dirname(checked)===temp)await rm(checked,{recursive:true,force:true});
}
