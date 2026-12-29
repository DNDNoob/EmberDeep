/* ---------- AI on the player's own computer ----------
   With "Run AI on this computer" on (Settings, off until the player turns it on, because the first use downloads
   about 1.3 GB), the game tries models in the browser before anything else:
     text   Qwen3 1.7B through WebLLM (WebGPU): the mimic's picks, riddles, the desert market's merchants, the lobby System AI's answers
     voice  Kokoro 82M through kokoro-js: live NPC lines
     ears   Whisper base.en through transformers.js: what the player says out loud to a character, only once their mic is on
     props  Qwen2.5 Coder 1.5B for the Fabricator's planner, downloaded only when the Fabricator is used
   Each model is timed much like tools/mimic_brain.py, with more room because the game draws on the same graphics card:
   first words after more than 2.5 seconds, or under 12 tokens a second, is slow (for speech: a line that takes longer
   to make than to play, or more than 6 seconds). The first answer after loading, and the first answer to each kind of
   ask (its JSON shape is compiled then), don't count. Two slow answers out of the last three, or a failure, send the
   work to the AI helper address in Settings first for 30 minutes; then the browser gets another try, sooner if a
   later answer comes back quick. A slow model still answers when the helper doesn't (ask with {force:true}, or {anyway:true}): slow
   lines beat stock lines. A model that won't load at all rests until the setting is turned on again.
   A computer without WebGPU skips straight to the helper.
   Every ask resolves to null when the browser can't answer, so callers fall through to the helper, then to built-in lines. */
/* global __AI_WORKER__ */
import {probeOk,WEBLLM_VERSION} from './webllm-chat.js';

export const TEXT_MODEL='Qwen3-1.7B';
export const PLANNER_MODEL='Qwen2.5-Coder-1.5B-Instruct';
const FIRST_WORDS=2.5,MIN_SPEED=12,RETRY_MS=30*60*1000,REPLY_MS=20000;

let store=null,enabled=false,workerUrl='';
const listeners=new Set();
export const localAiEnabled=()=>enabled;
export function initLocalAi(storage){
  store=storage;enabled=storage?.get('localAi',false)===true;
  if(enabled)queueMicrotask(warmAll);
}
// load what will be used: the text model always, Kokoro when live NPC voices are on (the Fabricator's planner waits for the Fabricator)
const warmAll=()=>{text.warm();if(store?.get('npcLive',false)===true)voice.warm()};
export function setLocalAi(on){
  enabled=!!on;store?.set('localAi',enabled);
  if(enabled){for(const m of [text,planner,voice,ears])m.retry();warmAll()}
  changed();
}
export function onLocalAiChange(fn){listeners.add(fn);return()=>listeners.delete(fn)}
const changed=()=>{for(const fn of listeners)try{fn()}catch{}};

// WebGPU with 16-bit float shaders runs the q4f16 builds; without the feature the q4f32 builds still work
let gpuInfo=null;
export function gpuSupport(){
  gpuInfo??=(async()=>{
    try{
      const adapter=typeof navigator!=='undefined'&&navigator.gpu&&await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
      if(!adapter)return {ok:false};
      return {ok:true,f16:adapter.features.has('shader-f16')};
    }catch{return {ok:false}}
  })();
  return gpuInfo;
}

function spawn(role){
  if(typeof Worker==='undefined'||typeof __AI_WORKER__!=='string')return null;
  workerUrl||=URL.createObjectURL(new Blob([__AI_WORKER__],{type:'text/javascript'}));
  const w=new Worker(workerUrl,{type:'module',name:'emberdeep-'+role});
  w.postMessage({type:'role',role});
  return w;
}

// The step-down rule from tools/mimic_brain.py, for one model in the browser
// rules: {firstWords, minSpeed} for a model whose answers are judged differently (the Fabricator's planner)
export class Ladder{
  constructor(now=()=>Date.now(),{firstWords=FIRST_WORDS,minSpeed=MIN_SPEED}={}){
    this.now=now;this.rules={firstWords,minSpeed};this.recent=[];this.away=0;this.cold=true;this.last=null;this.why=''}
  usable(){return this.now()>=this.away}
  handOff(why='slow'){this.away=this.now()+RETRY_MS;this.recent=[];this.cold=true;this.why=why}
  failed(){this.handOff('failed')}
  // one answer's timing: {first: seconds to first words, speed: tokens a second, tokens}; cold: a first answer that doesn't count
  timed({first,speed,tokens},cold=false){
    const slow=first>this.rules.firstWords||(tokens>=8&&speed<this.rules.minSpeed);
    this.last={first:+first.toFixed(2),speed:+speed.toFixed(1),slow};
    // a quick answer while handed off (one asked with force, when the helper didn't answer): the browser is back
    if(!slow&&!this.usable()&&this.away!==Infinity){this.away=0;this.recent=[];this.why='';this.cold=false;return slow}
    if(this.cold||cold){this.cold=false;return slow}   // the first answer after loading compiles shaders: it doesn't count
    this.recent=[...this.recent,slow].slice(-3);
    if(this.recent.filter(Boolean).length>=2)this.handOff();
    return slow;
  }
}

class ChatModel{
  constructor(name,rules){this.name=name;this.rules=rules;this.ladder=new Ladder(undefined,rules);this.w=null;this.state='off';this.progress=0;this.ids=0;this.pending=new Map();this.loading=null;this.error='';this.shapes=new Set()}
  /* the grammar sampler faults first blamed on the 16-bit builds (see webllm-chat.js) turned out to be the WebLLM 0.2.87+
     library bug, now avoided by the version pin; a model that still keeps hitting one switches to the 32-bit build for good (stored, about a 1 GB download the next time it's used) */
  steady(){return store?.get('f32:'+this.name,false)===true}
  /* a model whose load check (probeChat in webllm-chat.js) came back as nonsense on this browser and graphics card is set
     aside, remembered per browser version and WebLLM version: an update tests again, and so does turning the setting off and on */
  scrambledKey(){return 'scrambled:'+this.name}
  scrambledHere(){return store?.get(this.scrambledKey(),'')===browserKey()}
  async id(){const g=await gpuSupport();return `${this.name}-${g.f16&&!this.steady()?'q4f16_1':'q4f32_1'}-MLC`}
  // switch to the 32-bit build; true when it changes the model
  async useSteady(){
    if(this.steady()||!(await gpuSupport()).f16)return false;
    store?.set('f32:'+this.name,true);
    this.loading=null;this.state='off';this.ladder=new Ladder(undefined,this.rules);changed();
    return true;
  }
  warm(){if(enabled)void this.load().catch(()=>{})}
  load(){
    if(this.loading)return this.loading;
    this.loading=(async()=>{
      const g=await gpuSupport();
      if(!g.ok){this.state='unsupported';changed();throw new Error('no WebGPU')}
      if(this.scrambledHere())throw scrambledError();
      const model=await this.id();
      this.w??=spawn('llm');
      if(!this.w){this.state='unsupported';changed();throw new Error('no workers')}
      this.w.onmessage=({data:m})=>this.message(m);
      this.state='loading';changed();
      const r=await new Promise((ok,no)=>{this.pending.set('load',{ok,no});this.w.postMessage({type:'load',model})});
      if(r?.probe!=null&&!probeOk(r.probe)){
        // seen on both the 16-bit and the 32-bit builds on the same card (a library bug, see WEBLLM_VERSION), so the 32-bit build isn't downloaded to try again
        store?.set(this.scrambledKey(),browserKey());
        this.w.terminate?.();this.w=null;   // frees the graphics memory the model holds
        throw scrambledError();
      }
      this.state='ready';this.error='';this.ladder.cold=true;this.shapes.clear();changed();
    })().catch(e=>{
      if(e?.scrambled)this.state='scrambled';
      else if(this.state!=='unsupported')this.state='failed';
      this.error=String(e?.message??e).slice(0,160);
      this.ladder.away=Infinity;   // a model that won't load (too little graphics memory, a lost download) rests until the setting is turned on again
      this.loading=null;changed();throw e;
    });
    return this.loading;
  }
  message(m){
    if(m.type==='progress'){this.progress=m.progress;changed();return}
    if(m.type==='ready'){const p=this.pending.get('load');this.pending.delete('load');p?.ok(m);return}
    const p=this.pending.get(m.id??'load');
    if(!p)return;
    if(m.type==='line'){p.line?.(m.text);return}
    if(m.type==='start'){p.start?.();return}
    this.pending.delete(m.id??'load');
    if(m.type==='error')p.no(Object.assign(new Error(m.error),{sampler:!!m.sampler}));
    else p.ok(m);
  }
  // force: answer even while resting after slow answers (the helper didn't answer); never for a model that won't load
  usable(force=false){return force?this.able():enabled&&this.state!=='unsupported'&&this.state!=='failed'&&this.ladder.usable()}
  // could answer if asked anyway: on, WebGPU, and not a model that failed to load (only resting after slow answers)
  able(){return enabled&&this.state!=='unsupported'&&this.state!=='failed'&&this.ladder.away!==Infinity}
  // turning the setting back on gives a model that failed to load another chance
  retry(){
    if(this.state==='scrambled'||this.scrambledHere())store?.set(this.scrambledKey(),'');
    if(this.state==='failed'||this.state==='scrambled'){this.state='off';this.loading=null;this.error='';this.ladder=new Ladder(undefined,this.rules)}
  }
  /* one reply as text, or null. opts: {system, prompt (or messages), schema, temperature, topP, presence, maxTokens, seed, repetition, signal, onLine(text)->bool stop,
     anyway (or force): answer even while resting after slow answers, when nothing else can take the job} */
  async ask(opts){
    const ok=()=>opts.anyway||opts.force?this.able():this.usable();
    if(!ok()||opts.signal?.aborted)return null;
    try{await this.load()}catch{return null}
    if(!ok()||opts.signal?.aborted)return null;
    // the first answer to each JSON shape compiles its grammar first: like the first answer after loading, it doesn't count
    const shape=opts.schema?JSON.stringify(opts.schema):'',fresh=!this.shapes.has(shape);this.shapes.add(shape);
    const id=++this.ids,model=await this.id();
    if(opts.signal?.aborted)return null;
    const messages=opts.messages||[...(opts.system?[{role:'system',content:opts.system}]:[]),{role:'user',content:opts.prompt}];
    const reply=new Promise((ok,no)=>{
      let t=0;
      // the clock starts again when the worker gets to it: waiting behind another request is not this one's fault
      const arm=()=>{clearTimeout(t);t=setTimeout(()=>{this.w.postMessage({type:'stop',id});no(new Error('timed out'))},opts.ms||REPLY_MS)};
      arm();
      const stop=()=>{this.w.postMessage({type:'stop',id});clearTimeout(t);no(opts.signal.reason||new Error('aborted'))};
      opts.signal?.addEventListener('abort',stop,{once:true});
      this.pending.set(id,{ok:v=>{clearTimeout(t);opts.signal?.removeEventListener('abort',stop);ok(v)},
        no:e=>{clearTimeout(t);opts.signal?.removeEventListener('abort',stop);no(e)},
        line:opts.onLine&&(text=>{if(opts.onLine(text))this.w.postMessage({type:'stop',id})}),start:arm});
    });
    this.w.postMessage({type:'chat',id,model,messages,schema:opts.schema,temperature:opts.temperature,maxTokens:opts.maxTokens,
      topP:opts.topP,presence:opts.presence,rank:opts.rank,seed:opts.seed,repetition:opts.repetition,firstLine:!!opts.onLine});
    try{
      const r=await reply;
      if(!r.stopped)this.ladder.timed(r.timing,fresh);
      changed();
      return r.text;
    }catch(e){
      // a sampler fault is WebLLM's bug, not a slow computer: it doesn't send the model to rest, it moves to the 32-bit build
      if(e.sampler)e.switched=await this.useSteady();
      else if(!opts.signal?.aborted){this.ladder.failed();changed()}
      else if(fresh)this.shapes.delete(shape);
      throw e;
    }
  }
  // one JSON object, or null
  async json(opts){
    let text=null;
    try{
      text=await this.ask(opts);
      if(text==null)return null;
      const v=JSON.parse(text);
      return v&&typeof v==='object'?v:null;
    }catch{
      // an answer that came back but can't be read would otherwise look like no answer at all: say so, once
      if(text!=null&&!this.warned){this.warned=true;console.warn(`${this.name} reply is not JSON: ${JSON.stringify(String(text).slice(0,80))}`)}
      return null;
    }
  }
}

const browserKey=()=>`${typeof navigator!=='undefined'?navigator.userAgent:''} webllm ${WEBLLM_VERSION}`;
const scrambledError=()=>Object.assign(new Error('The AI model gives scrambled answers in this browser on this graphics card.'),{scrambled:true});

export const text=new ChatModel(TEXT_MODEL);
/* The planner answers with a JSON grammar the runtime compiles for each request, so its first words come later than a
   chat line's; its real limit is the planning deadline in fabrication-planner.mjs, and running out of time counts as slow. */
export const planner=new ChatModel(PLANNER_MODEL,{firstWords:4});

/* ---- Kokoro ---- */
class VoiceModel{
  constructor(){this.ladder=new Ladder();this.w=null;this.state='off';this.ids=0;this.pending=new Map();this.loading=null;this.device='';this.error=''}
  warm(){if(enabled)void this.load().catch(()=>{})}
  load(){
    if(this.loading)return this.loading;
    this.loading=(async()=>{
      this.w??=spawn('tts');
      if(!this.w){this.state='unsupported';changed();throw new Error('no workers')}
      this.w.onmessage=({data:m})=>{
        if(m.type==='progress')return;
        const p=this.pending.get(m.type==='ready'?'load':m.id??'load');
        if(!p)return;
        this.pending.delete(m.type==='ready'?'load':m.id??'load');
        if(m.type==='error')p.no(new Error(m.error));else p.ok(m);
      };
      this.state='loading';changed();
      const r=await new Promise((ok,no)=>{this.pending.set('load',{ok,no});this.w.postMessage({type:'load'})});
      this.device=r.device||'';this.state='ready';this.error='';this.ladder.cold=true;changed();
    })().catch(e=>{this.state='failed';this.error=String(e?.message??e).slice(0,160);this.ladder.away=Infinity;this.loading=null;changed();throw e});
    return this.loading;
  }
  usable(force=false){return enabled&&this.state!=='unsupported'&&this.state!=='failed'&&(force||this.ladder.usable())}
  retry(){if(this.state==='failed'){this.state='off';this.loading=null;this.error='';this.ladder=new Ladder()}}
  // {samples: Float32Array, rate} or null; force: speak even while handed off for being slow (no voice server answered)
  async say(textToSay,voice,speed=1,{force=false}={}){
    if(!this.usable(force))return null;
    try{await this.load()}catch{return null}
    const id=++this.ids;
    try{
      const r=await new Promise((ok,no)=>{
        const t=setTimeout(()=>no(new Error('timed out')),REPLY_MS);
        this.pending.set(id,{ok:v=>{clearTimeout(t);ok(v)},no:e=>{clearTimeout(t);no(e)}});
        this.w.postMessage({type:'speak',id,text:textToSay,voice,speed});
      });
      const seconds=r.samples.length/r.rate,made=r.ms/1000;
      // speech is slow when making a line takes longer than playing it, or the wait passes 6 seconds
      this.ladder.timed({first:made>6||made>seconds?9:0,speed:99,tokens:0});
      changed();
      return {samples:r.samples,rate:r.rate};
    }catch{this.ladder.failed();changed();return null}
  }
}
export const voice=new VoiceModel();

/* ---- Ears: Whisper, speech to text for talking to characters (src/ai/listen.js) ----
   Not loaded with the other models: the game calls ears.warm() when the player's mic is on. */
const HEAR_SLOW=3000;
class EarModel{
  constructor(){this.ladder=new Ladder();this.w=null;this.state='off';this.ids=0;this.pending=new Map();this.loading=null;this.device='';this.error=''}
  warm(){if(enabled&&this.state!=='failed')void this.load().catch(()=>{})}
  load(){
    if(this.loading)return this.loading;
    this.loading=(async()=>{
      this.w??=spawn('stt');
      if(!this.w){this.state='unsupported';changed();throw new Error('no workers')}
      this.w.onmessage=({data:m})=>{
        if(m.type==='progress')return;
        const key=m.type==='ready'?'load':m.id??'load',p=this.pending.get(key);
        if(!p)return;
        this.pending.delete(key);
        if(m.type==='error')p.no(new Error(m.error));else p.ok(m);
      };
      this.state='loading';changed();
      const r=await new Promise((ok,no)=>{this.pending.set('load',{ok,no});this.w.postMessage({type:'load'})});
      this.device=r.device||'';this.state='ready';this.error='';this.ladder.cold=true;changed();
    })().catch(e=>{this.state=this.state==='unsupported'?this.state:'failed';this.error=String(e?.message??e).slice(0,160);this.ladder.away=Infinity;this.loading=null;changed();throw e});
    return this.loading;
  }
  usable(force=false){return enabled&&this.state!=='unsupported'&&this.state!=='failed'&&(force||this.ladder.usable())}
  retry(){if(this.state==='failed'){this.state='off';this.loading=null;this.error='';this.ladder=new Ladder()}}
  // samples: Float32Array, 16 kHz mono. The words ('' when it heard none), or null when it can't. force: even while resting after slow answers
  async transcribe(samples,{force=false}={}){
    if(!this.usable(force)||!samples?.length)return null;
    try{await this.load()}catch{return null}
    const id=++this.ids,copy=Float32Array.from(samples);
    try{
      const r=await new Promise((ok,no)=>{
        const t=setTimeout(()=>{this.pending.delete(id);no(new Error('timed out'))},REPLY_MS);
        this.pending.set(id,{ok:v=>{clearTimeout(t);ok(v)},no:e=>{clearTimeout(t);no(e)}});
        this.w.postMessage({type:'hear',id,samples:copy},[copy.buffer]);
      });
      this.ladder.timed({first:r.ms>HEAR_SLOW?9:0,speed:99,tokens:0});
      changed();
      return String(r.text??'').trim();
    }catch{this.ladder.failed();changed();return null}
  }
}
export const ears=new EarModel();

/* ---- the Fabricator's text-prop baker ---- */
let baker=null,bakeIds=0;const bakes=new Map();
export function bakeTextProp({prompt,plan,resolution=72}){
  baker??=spawn('bake');
  if(!baker)return Promise.reject(new Error('This browser cannot build props.'));
  baker.onmessage=({data:m})=>{const p=bakes.get(m.id);if(!p)return;bakes.delete(m.id);m.type==='error'?p.no(new Error(m.error)):p.ok(m)};
  const id=++bakeIds;
  return new Promise((ok,no)=>{bakes.set(id,{ok,no});baker.postMessage({type:'bake',id,prompt,plan,resolution})});
}

// one line for Settings: what runs here, and when something doesn't, which model and why (with the timing that counted)
const timing=l=>l?.last?` (first words after ${l.last.first} s, ${l.last.speed} tokens a second)`:'';
export function localAiLine(){
  if(!enabled)return '';
  if(text.state==='unsupported')return 'This browser has no WebGPU, so AI runs on the helper instead.';
  if(text.state==='scrambled')return 'This browser gives the AI models scrambled answers on this graphics card, so the helper is answering.';
  if(text.state==='loading')return `Downloading the AI models (first time only)… ${Math.round(text.progress*100)}%`;
  const notes=[];
  if(text.state==='failed')notes.push(`The text model could not start here${text.error?' ('+text.error+')':''}, so the helper answers.`);
  else if(!text.ladder.usable())notes.push(text.ladder.why==='failed'?'The text model stopped answering, so the helper answers first for now; this computer still answers when the helper does not.':
    `The text model was slow here${timing(text.ladder)}, so the helper answers first for now; this computer still answers when the helper does not.`);
  if(voice.state==='failed')notes.push(`Kokoro voices could not start here${voice.error?' ('+voice.error+')':''}, so the voice server speaks.`);
  else if(voice.state!=='unsupported'&&!voice.ladder.usable())notes.push('Kokoro voices were slow here, so the voice server speaks first for now; this computer still speaks when it does not.');
  if(ears.state==='failed')notes.push(`Speech to text could not start here${ears.error?' ('+ears.error+')':''}, so the helper listens.`);
  else if(ears.state!=='unsupported'&&!ears.ladder.usable())notes.push('Speech to text was slow here, so the helper listens first for now; this computer still listens when it does not.');
  if(notes.length)return notes.join(' ');
  if(text.state==='ready')return 'AI is running on this computer.';
  return '';
}
