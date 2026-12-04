import {createServer} from 'node:http';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rename,rm,rmdir,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {extname,join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Worker} from 'node:worker_threads';
import {FABRICATION_API,FABRICATION_PROMPT_LIMIT,fabricationScaleFor,validFabricationAsset} from '../src/fabrication-protocol.js';
import {textPropKind} from './fabrication-text.mjs';
import {createFabricationPlanner} from './fabrication-planner.mjs';

const gameDir=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.ogg':'audio/ogg','.mp3':'audio/mpeg','.png':'image/png'};
const idPattern=/^[a-f0-9]{32}$/;
const promptTemplate=[
  'Make one clean reference sheet of the same decorative video game prop in three equal-width columns.',
  'Left is a direct front view, middle is a direct right-side view at 90 degrees, right is a front-right view at 45 degrees.',
  'In both the profile and diagonal panels, the front of the subject points toward the left edge of the panel.',
  'For a standing person, show the entire figure and boots in each panel. Keep the fingers gently separated and both hands clear of the torso, in the same pose across views.',
  'Use level orthographic cameras, matched scale, and exactly the same geometry in every view.',
  'One fully visible prop centered in each column with ample blank margins. Plain white background across the entire image.',
  'Use opaque mid-tone material on the prop so every outside edge is visible. No text, borders, floor, cast shadows, hands, or scenery.',
].join(' ');

function json(response,status,value){
  response.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  response.end(JSON.stringify(value));
}
async function requestJson(request){
  let size=0;
  const chunks=[];
  for await(const chunk of request){
    size+=chunk.length;
    if(size>2048){
      request.resume();
      throw new Error('Prompt request is too large.');
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function bakeFabricationAsset(options){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./fabrication-worker.mjs',import.meta.url),{
      execArgv:[],workerData:options,
    });
    worker.once('message',message=>message.error?reject(new Error(message.error)):resolve({...message,buffer:Buffer.from(message.buffer)}));
    worker.once('error',reject);
    worker.once('exit',code=>{if(code)reject(new Error('The mesh worker stopped.'))});
  });
}
async function drawSheet(prompt,path,key,model){
  const result=await fetch('https://api.openai.com/v1/images/generations',{
    method:'POST',signal:AbortSignal.timeout(150_000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,n:1,size:'1536x1024',quality:'medium',output_format:'png',
      prompt:promptTemplate+' Prop description: '+prompt}),
  });
  if(!result.ok){
    const error=await result.json().catch(()=>null);
    if(error?.error?.code==='content_policy_violation')throw new Error('Try a different decorative prop description.');
    throw new Error('The image provider could not draw this prop. Try again in a moment.');
  }
  const data=(await result.json()).data?.[0]?.b64_json;
  if(typeof data!=='string'||data.length>24_000_000)throw new Error('The image provider returned an unusable image.');
  await writeFile(path,Buffer.from(data,'base64'));
}

export async function createFabricationServer({
  port=Number(process.env.PORT||8787),host='127.0.0.1',publicOrigin=process.env.FABRICATION_ORIGIN,
  password=process.env.FABRICATION_PASSWORD,key=process.env.OPENAI_API_KEY,
  demo=false,model=process.env.FABRICATION_IMAGE_MODEL||'gpt-image-1.5',
  plannerOptions,
  root=resolve(process.env.EMBERDEEP_SDF_DIR||join(gameDir,'tools/image-to-sdf')),
  cache=resolve(process.env.FABRICATION_CACHE||join(gameDir,'.fabrication-cache')),
}={}){
  const imageAvailable=demo||!!key;
  const planner=await createFabricationPlanner(plannerOptions);
  let weights;
  if(imageAvailable){
    const configured=process.env.FABRICATION_WEIGHTS;
    const recommended=join(root,'runs/three-hour-2026-12-03/champion-0053.json');
    weights=configured?resolve(configured):await stat(recommended).then(()=>recommended,()=>join(root,'multiview-weights.json'));
    await Promise.all([stat(join(root,'volume.mjs')),stat(weights)]);
  }
  await mkdir(cache,{recursive:true});
  if((host!=='127.0.0.1'||publicOrigin)&&!password)throw new Error('Set FABRICATION_PASSWORD before serving fabrication beyond localhost.');
  const credential=password?createHash('sha256').update('Basic '+Buffer.from('fabrication:'+password).toString('base64')).digest():null;
  const jobs=new Map();
  let active=0,origin;
  const server=createServer((request,response)=>handle(request,response).catch(error=>{
    console.error('Fabrication server:',error.message);
    if(!response.headersSent)json(response,500,{error:'The fabrication service could not complete the request.'});
    else response.end();
  }));
  async function generate(job,prompt,mode,usePlanner){
    let temp,staged;
    try{
      let sheet;
      if(mode==='image'){
        if(demo){
          const sample=textPropKind(prompt)==='mug'?'mug-sheet.png':
            /\b(pine|tree|fir|spruce|conifer|evergreen)\b/i.test(prompt)?'pine-tree-sheet.jpg':'lantern-sheet.jpg';
          sheet=join(root,'examples',sample);
        }else{
          temp=await mkdtemp(join(tmpdir(),'emberdeep-fabrication-'));
          sheet=join(temp,'sheet.png');
          await drawSheet(prompt,sheet,key,model);
        }
      }
      const plan=usePlanner?await planner.plan(prompt):undefined;
      job.phase='Building the prop';
      const {buffer,detail,timing}=await bakeFabricationAsset({root,sheet,weights,prompt,mode,plan});
      const asset=createHash('sha256').update(buffer).digest('hex');
      const destination=join(cache,asset+'.efd');
      if(!await stat(destination).then(()=>true,()=>false)){
        staged=join(cache,job.id+'.tmp');
        await writeFile(staged,buffer,{flag:'wx'});
        try{await rename(staged,destination)}
        catch(error){if(!await stat(destination).then(()=>true,()=>false))throw error}
      }
      Object.assign(job,{state:'ready',phase:'Ready to place',asset,scale:fabricationScaleFor(prompt),
        detail:{...detail,bakeMs:Math.round(timing.bakeMs),...(usePlanner&&{model:planner.model,modelBytes:planner.modelBytes})}});
    }catch(error){
      Object.assign(job,{state:'failed',error:error.message.includes(root)?'The fabrication assets are unavailable.':error.message});
    }finally{
      active--;
      if(staged)await rm(staged,{force:true}).catch(()=>{});
      if(temp)await rm(join(temp,'sheet.png'),{force:true}).then(()=>rmdir(temp)).catch(()=>{});
    }
  }
  async function handle(request,response){
    if(request.headers.host!==new URL(origin).host){
      return json(response,403,{error:'Unexpected fabrication host.'});
    }
    if(credential&&!timingSafeEqual(credential,createHash('sha256').update(request.headers.authorization||'').digest())){
      response.writeHead(401,{'WWW-Authenticate':'Basic realm="EmberDeep fabrication", charset="UTF-8"'});
      return response.end();
    }
    const path=new URL(request.url,origin).pathname;
    if(path===FABRICATION_API+'/status'&&request.method==='GET'){
      return json(response,200,{available:true,demo,imageAvailable,openTextAvailable:!!planner});
    }
    if(path===FABRICATION_API+'/jobs'&&request.method==='POST'){
      if(request.headers.origin!==origin||!/^application\/json\b/.test(request.headers['content-type']||'')){
        return json(response,403,{error:'Open the game from the fabrication service to submit prompts.'});
      }
      let prompt,requested;
      try{
        const body=await requestJson(request);
        prompt=typeof body.prompt==='string'?body.prompt.trim():'';
        requested=body.mode??'auto';
      }catch{return json(response,400,{error:'Enter a short prop description.'})}
      if(prompt.length<3||prompt.length>FABRICATION_PROMPT_LIMIT)return json(response,400,{error:'Enter a short prop description.'});
      if(!['auto','text','image'].includes(requested))return json(response,400,{error:'Choose a fabrication method.'});
      const textKind=textPropKind(prompt);
      const mode=requested==='auto'?(textKind||planner?'text':'image'):requested;
      const usePlanner=mode==='text'&&!!planner&&!textKind;
      if(mode==='text'&&!usePlanner&&!textKind){
        return json(response,503,{error:'Connect the local text model to generate this prop. Mugs, balls, bushes, and pine trees are available now.'});
      }
      if(mode==='image'&&!imageAvailable)return json(response,503,{error:'Image-based fabrication needs an image provider. Try text-only mode.'});
      if(active>=2)return json(response,429,{error:'The fabricator is busy. Try again in a moment.'});
      while(jobs.size>=48){
        const finished=[...jobs].find(([,job])=>job.state!=='working');
        if(!finished)break;
        jobs.delete(finished[0]);
      }
      const phase=usePlanner?'Planning the shape':mode==='image'&&!demo?'Drawing views':'Building the prop';
      const id=randomBytes(16).toString('hex'),job={id,state:'working',phase};
      jobs.set(id,job);
      active++;
      json(response,202,job);
      void generate(job,prompt,mode,usePlanner);
      return;
    }
    const tail=path.slice(FABRICATION_API.length+1).split('/');
    if(path.startsWith(FABRICATION_API+'/')&&request.method==='GET'){
      if(tail.length===2&&tail[0]==='jobs'&&idPattern.test(tail[1])&&jobs.has(tail[1]))return json(response,200,jobs.get(tail[1]));
      if(tail.length===2&&tail[0]==='assets'&&validFabricationAsset(tail[1])){
        const buffer=await readFile(join(cache,tail[1]+'.efd')).catch(()=>null);
        if(buffer){
          response.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':buffer.length,'Cache-Control':'public, max-age=31536000, immutable'});
          return response.end(buffer);
        }
      }
      return json(response,404,{error:'This fabrication job or prop is no longer available.'});
    }
    let name=path==='/'?'index.html':path.slice(1);
    try{name=decodeURIComponent(name)}catch{return json(response,400,{error:'Invalid URL.'})}
    const file=resolve(gameDir,name);
    const allowed=['index.html','classic.html'].includes(name)||file.startsWith(resolve(gameDir,'music')+sep);
    if(!allowed||request.method!=='GET')return json(response,404,{error:'Page not found.'});
    const data=await readFile(file).catch(()=>null);
    if(!data)return json(response,404,{error:'Page not found.'});
    response.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});
    response.end(data);
  }
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve)});
  origin=publicOrigin?new URL(publicOrigin).origin:'http://'+host+':'+server.address().port;
  return {server,origin,close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const demo=process.argv.includes('--demo');
  const {origin}=await createFabricationServer({demo});
  console.log('EmberDeep fabrication '+(demo?'demo':'server')+' at '+origin);
}
