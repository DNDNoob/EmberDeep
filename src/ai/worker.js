/* ---------- The AI worker: models that run on the player's own computer ----------
   build.mjs bundles this file on its own and inlines it as a string; local-ai.js starts it from a blob URL,
   one worker per job so a long reply never blocks speech or a prop:
     role 'llm'   a chat model through WebLLM on WebGPU (the runtime comes from jsDelivr, the weights from Hugging Face)
     role 'tts'   Kokoro text to speech through kokoro-js (WebGPU when there is one, otherwise WebAssembly)
     role 'stt'   Whisper speech to text through transformers.js (WebGPU when there is one, otherwise WebAssembly)
     role 'bake'  the Fabricator's text props: recipe -> mesh, the same code the fabrication server runs
   The browser caches every download, so only the first use waits for it. Nothing here talks to anything but those CDNs. */
import {sculptIndexed} from '../sculpt.js';
import {encodeFabricationMesh} from '../fabrication-protocol.js';
import {textFabricationRecipe} from '../../tools/fabrication-text.mjs';
import {compileFabricationRecipe} from '../../tools/fabrication-recipe.mjs';
import {runChat,samplerFault,probeChat,WEBLLM_VERSION} from './webllm-chat.js';
import {installPlannerSampler} from './planner-sampler.js';
import {createChatQueue} from './chat-queue.js';

const WEBLLM_URL=`https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@${WEBLLM_VERSION}/+esm`;
const KOKORO_URL='https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
const KOKORO_MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
const TRANSFORMERS_URL='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
const WHISPER_MODEL='onnx-community/whisper-base.en';

const post=(m,transfer=[])=>self.postMessage(m,transfer);
const errText=e=>String(e?.message??e).slice(0,300);
let role='';

/* ---- chat model ---- */
let engine=null,engineModel='';
const live=new Map();   // request id -> {stop:boolean}
async function loadLlm(model){
  if(engine&&engineModel===model)return engine;
  // a different build of the model (the 32-bit one after sampler faults): free the old one's graphics memory first
  if(engine){try{await engine.unload()}catch{}engine=null;engineModel=''}
  const webllm=await import(WEBLLM_URL);
  engine=await webllm.CreateMLCEngine(model,{initProgressCallback:r=>post({type:'progress',progress:+r.progress||0,text:String(r.text||'')})});
  installPlannerSampler(engine,model);
  engineModel=model;
  return engine;
}
// one request at a time on the engine, in the order of chat-queue.js; one stopped while it waits is skipped
const chatQueue=createChatQueue(async({m,state})=>{
  try{
    if(state.stop){post({type:'reply',id:m.id,text:'',stopped:true,retried:0,timing:{first:0,speed:0,tokens:0}});return}
    post({type:'start',id:m.id});
    await runChat(await loadLlm(m.model),m,state,post);
  }catch(e){post({type:'error',id:m.id,error:errText(e),sampler:samplerFault(e)})}
  finally{live.delete(m.id)}
});
function chat(m){
  const state={stop:false};
  live.set(m.id,state);
  chatQueue({m,state,rank:m.rank|0});
}

/* ---- Kokoro ---- */
let tts=null,ttsDevice='';
async function loadTts(){
  if(tts)return tts;
  const {KokoroTTS}=await import(KOKORO_URL);
  let gpu=false;
  try{gpu=!!(self.navigator?.gpu&&await self.navigator.gpu.requestAdapter())}catch{}
  ttsDevice=gpu?'webgpu':'wasm';
  const files=new Map();
  tts=KokoroTTS.from_pretrained(KOKORO_MODEL,{dtype:gpu?'fp32':'q8',device:ttsDevice,progress_callback:p=>{
    if(p.status!=='progress'||!p.file||!p.total)return;
    files.set(p.file,[p.loaded||0,p.total]);
    let a=0,b=0;for(const [l,t] of files.values()){a+=l;b+=t}
    post({type:'progress',progress:b?a/b:0,text:'Downloading the voice model'});
  }}).catch(e=>{tts=null;throw e});
  return tts;
}
let ttsChain=Promise.resolve();   // one line at a time: the model can't run two at once
function speak(m){
  ttsChain=ttsChain.then(async()=>{
    try{
      const model=await loadTts(),t0=performance.now();
      const out=await model.generate(m.text,{voice:m.voice,speed:m.speed||1});
      const samples=out.audio instanceof Float32Array?out.audio:Float32Array.from(out.audio);
      post({type:'audio',id:m.id,samples,rate:out.sampling_rate,device:ttsDevice,ms:performance.now()-t0},[samples.buffer]);
    }catch(e){post({type:'error',id:m.id,error:errText(e)})}
  });
}

/* ---- Whisper ---- */
let stt=null,sttDevice='';
function loadStt(){
  stt??=(async()=>{
    const {pipeline}=await import(TRANSFORMERS_URL);
    let gpu=false;
    try{gpu=!!(self.navigator?.gpu&&await self.navigator.gpu.requestAdapter())}catch{}
    const files=new Map(),progress_callback=p=>{
      if(p.status!=='progress'||!p.file||!p.total)return;
      files.set(p.file,[p.loaded||0,p.total]);
      let a=0,b=0;for(const [l,t] of files.values()){a+=l;b+=t}
      post({type:'progress',progress:b?a/b:0,text:'Downloading the speech model'});
    };
    const make=device=>pipeline('automatic-speech-recognition',WHISPER_MODEL,
      {device,dtype:device==='webgpu'?{encoder_model:'fp32',decoder_model_merged:'q4'}:'q8',progress_callback});
    sttDevice=gpu?'webgpu':'wasm';
    try{return await make(sttDevice)}
    catch(e){if(!gpu)throw e;sttDevice='wasm';return make('wasm')}
  })().catch(e=>{stt=null;throw e});
  return stt;
}
let sttChain=Promise.resolve();
function hear(m){
  sttChain=sttChain.then(async()=>{
    try{
      const asr=await loadStt(),t0=performance.now();
      const out=await asr(m.samples);
      post({type:'heard',id:m.id,text:String(out?.text??'').trim(),ms:performance.now()-t0});
    }catch(e){post({type:'error',id:m.id,error:errText(e)})}
  });
}

/* ---- the Fabricator's text props (mirrors bakeText in tools/fabrication-worker.mjs) ---- */
function bake(m){
  const recipe=m.plan?compileFabricationRecipe(m.plan,m.resolution||72):textFabricationRecipe(m.prompt);
  const {bounds,sdf,color,appearance,kind}=recipe;
  const cell=Math.max(...bounds.slice(3).map((end,axis)=>end-bounds[axis]))/((m.resolution||72)-1);
  const mesh=sculptIndexed(sdf,bounds,cell);
  const colors=new Uint8Array(mesh.P.length);
  const gloss=appearance?new Uint8Array(mesh.P.length/3):undefined;
  const outlines=appearance?new Uint8Array(mesh.P.length/3*4):undefined;
  for(let i=0;i<colors.length;i+=3){
    if(appearance){
      const s=appearance(mesh.P[i],mesh.P[i+1],mesh.P[i+2]);
      colors.set(s.color,i);gloss[i/3]=s.gloss;outlines.set(s.outline,i/3*4);
    }else colors.set(color(mesh.P[i],mesh.P[i+1],mesh.P[i+2]),i);
  }
  const buffer=encodeFabricationMesh(mesh,colors,false,gloss,outlines);
  const bytes=buffer instanceof ArrayBuffer?buffer:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);
  post({type:'baked',id:m.id,buffer:bytes,kind,parts:recipe.parts},[bytes]);
}

self.onmessage=async({data:m})=>{
  try{
    if(m.type==='role'){role=m.role;return}
    if(m.type==='stop'){const s=live.get(m.id);if(s)s.stop=true;return}
    if(role==='llm'&&m.type==='load'){
      const e=await loadLlm(m.model);
      // one known answer, so a graphics card that scrambles the model's maths is caught before any real request
      const probe=await probeChat(e,m.model).catch(err=>samplerFault(err)?'':null);   // null: the check itself broke, so no verdict
      post({type:'ready',probe});return;
    }
    if(role==='llm'&&m.type==='chat'){chat(m);return}
    if(role==='tts'&&m.type==='load'){await loadTts();post({type:'ready',device:ttsDevice});return}
    if(role==='tts'&&m.type==='speak'){speak(m);return}
    if(role==='stt'&&m.type==='load'){await loadStt();post({type:'ready',device:sttDevice});return}
    if(role==='stt'&&m.type==='hear'){hear(m);return}
    if(role==='bake'&&m.type==='bake'){bake(m);return}
  }catch(e){
    if(m.type==='load')engine=engineModel===m.model?engine:null;
    post({type:'error',id:m.id,error:errText(e),sampler:samplerFault(e)});
  }
};
