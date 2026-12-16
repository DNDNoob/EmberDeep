/* ---------- The Fabricator's text props, built on the player's own computer ----------
   With "Run AI on this computer" on, a text prop is planned by Qwen2.5 Coder 1.5B in the browser (the same planner
   prompts as tools/fabrication-planner.mjs) and baked in a worker with the server's own recipe code. Mugs, balls,
   bushes and pines need no model at all. When the browser can't start a call (no WebGPU or model unavailable),
   fabrication.js sends the job to the fabrication service as before. Without a service (the live game on GitHub Pages)
   the browser's model is the only planner, so it keeps answering even after slow answers instead of resting. Picture-based props always go to the service,
   because their reference sheet comes from OpenAI's paid image model, which needs Andrew's key.

   When this browser's model gives scrambled answers (see probeChat in webllm-chat.js), or the AI helper is turned on in
   Settings, the plan comes from the AI helper on this computer instead (tools/mimic_brain.py, /fabricate), which asks
   Ollama's qwen2.5-coder:1.5b, the same model the fabrication service plans with (qwen2.5-coder:3b when the larger
   planner is chosen in Settings; the request names it and the helper only accepts those two).

   A prop built here is kept in the browser's Cache Storage under its SHA-256 (the same id the service gives it), so it
   survives a reload, and is sent to everyone in the room so they can see it once it's placed. */
import {createFabricationPlanner} from '../../tools/fabrication-planner.mjs';
import {createPropNounDescriber} from '../../tools/fabrication-lexicon-core.mjs';
import {textPropKind} from '../../tools/fabrication-text.mjs';
import {FABRICATION_PAGES_URL,MAX_FABRICATION_BYTES,decodeFabricationMesh,fabricationScaleFor,validFabricationAsset} from '../fabrication-protocol.js';
import {planner,bakeTextProp,localAiEnabled,HELPER_PLANNER} from './local-ai.js';

/* The AI helper on this computer, given by game.js: {on: the helper is turned on in Settings, ask(path, body, signal): its JSON or null}.
   It plans first when it's turned on, and whenever this browser's own model gives scrambled answers. */
let helper=null,helperAsks=0;
export function useFabricationHelper(h){helper=h}
const scrambled=()=>planner.state==='scrambled'||planner.scrambledHere();
const helperFirst=()=>!!helper&&(helper.on()||scrambled());
const HELPER_MISSING='This browser gives the AI model scrambled answers on this computer’s graphics card (a browser bug, not something you did), so it can’t plan props here. Start the AI helper on this computer (the NPC voices starter), then try again.';
const pullMessage=model=>`The AI helper is running, but Ollama doesn’t have ${model} yet. Run “ollama pull ${model}” on this computer, then try again.`;

// what the panel says when this computer's planner can't take a prop
export function plannerUnavailable(){
  if(!localAiEnabled())return 'Turn on “Run AI on this computer” in Settings to build this prop here.';
  if(scrambled())return HELPER_MISSING;
  if(planner.state==='unsupported')return 'This browser has no WebGPU, so only mugs, balls, bushes and pines can be built here.';
  if(planner.ladder.away===Infinity)return 'The Fabricator’s model could not start on this computer. Turn “Run AI on this computer” off and on in Settings to try again.';
  return 'The model on this computer is resting after slow answers. It tries again in a few minutes.';
}
let insist=false;   // no service to hand off to: ask the browser's model even while it rests

const NOUNS='tools/fabrication-data/physical-nouns.json.gz';
const CACHE='emberdeep-local-props',PREFIX='/local-props/';

let nounsP=null;
function describer(){
  // GitHub Pages serves the word list with open CORS, so this works from the live game and from a local copy
  nounsP??=fetch(new URL(NOUNS,FABRICATION_PAGES_URL)).then(r=>{
    if(!r.ok||typeof DecompressionStream==='undefined')throw new Error('no word list');
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
  }).then(createPropNounDescriber).catch(()=>()=>'');
  return nounsP;
}

// the planner's model call, answered by the browser's model (see chat() in fabrication-planner.mjs)
async function transport(system,prompt,options,signal,planFromFeatures,format){
  if(helperFirst()){
    helperAsks++;
    const j=await helper.ask('/fabricate',{system,prompt,options,format,model:HELPER_PLANNER[planner.name]},signal);
    if(typeof j?.text==='string')return {rows:j.text};
    if(signal?.aborted)throw signal.reason;
    if(scrambled())throw new Error(j?.error==='model'&&j.model?pullMessage(String(j.model).slice(0,60)):HELPER_MISSING);
    // a helper that's turned on but not answering: this browser's own model plans instead
  }
  let early=null;
  const text=await planner.ask({system,prompt,schema:format,signal,ms:15000,anyway:insist,
    temperature:options?.temperature??0,maxTokens:options?.num_predict??120,seed:options?.seed,repetition:options?.repeat_penalty,
    onLine:planFromFeatures&&(rows=>{const plan=planFromFeatures(rows);if(plan){early={plan,rows};return true}return false})});
  if(early)return early;
  if(text==null)throw new Error(planner.able()?'The model on this computer is not available.':plannerUnavailable());
  return {rows:text};
}
let plannerP=null,plannerFor='';
// budgetScale: a browser model gets 2.5 times the service's planning time (about 9 to 10 seconds); one planner per model (Settings can switch it)
const browserPlanner=()=>{
  if(plannerFor!==planner.name){plannerFor=planner.name;plannerP=null}
  return plannerP??=describer().then(describe=>createFabricationPlanner({model:planner.name,transport,describe,budgetScale:2.5}));
};
/* Load the planner when the Fabricator opens, then answer one tiny constrained request, so the shaders and the JSON
   grammar are compiled while the player types instead of inside the first prop's planning time. */
let warmed=null,warmedFor='';
const warmUp={type:'array',minItems:1,maxItems:1,items:{type:'string'}};
export const warmLocalPlanner=()=>{
  if(!localAiEnabled())return;
  if(helperFirst())void helper.ask('/fabricate',{warm:true,model:HELPER_PLANNER[planner.name]});   // loads the helper's model into Ollama while the player types
  if(helper?.on()||!planner.able())return;   // the browser's model loads only when it may plan (its load check runs then)
  void browserPlanner();
  if(warmedFor!==planner.name){warmedFor=planner.name;warmed=null}
  warmed??=planner.load()
    .then(()=>planner.ask({prompt:'Name one color as a JSON array.',schema:warmUp,maxTokens:6,temperature:0,ms:60000,anyway:true}))
    .catch(()=>{warmed=null});
};

// can this browser try a text prop at all? (the model may still hand it to the service)
export const localTextProps=()=>localAiEnabled()&&typeof Worker!=='undefined'&&!!globalThis.crypto?.subtle;

async function digest(buffer){
  const hash=await crypto.subtle.digest('SHA-256',buffer);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
async function keep(id,buffer){
  try{const c=await caches.open(CACHE);await c.put(PREFIX+id,new Response(buffer,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}
}
// a prop this browser built or was sent: its bytes, or null
export async function localPropBytes(id){
  if(!validFabricationAsset(id)||typeof caches==='undefined')return null;
  try{const r=await(await caches.open(CACHE)).match(PREFIX+id);return r?await r.arrayBuffer():null}catch{return null}
}
// keep a prop's bytes that came from the fabrication service, so a favorite survives the service's cache and a reload
export async function keepLocalProp(id,buffer){
  if(!validFabricationAsset(id)||!(buffer instanceof ArrayBuffer)||!buffer.byteLength||buffer.byteLength>MAX_FABRICATION_BYTES)return false;
  try{decodeFabricationMesh(buffer)}catch{return false}
  await keep(id,buffer);
  return !!await localPropBytes(id);
}
// bytes another player sent: kept only when they hash to the id they claim and decode as a prop
export async function acceptSharedProp(id,buffer){
  if(!validFabricationAsset(id)||!(buffer instanceof ArrayBuffer)||!buffer.byteLength||buffer.byteLength>MAX_FABRICATION_BYTES)return false;
  if(await digest(buffer)!==id)return false;
  try{decodeFabricationMesh(buffer)}catch{return false}
  await keep(id,buffer);
  arrived(id);
  return true;
}
// wait a little for a prop that is still on its way from another player
const waiting=new Map();
function arrived(id){for(const fn of waiting.get(id)||[])fn();waiting.delete(id)}
export function propArriving(id,ms=6000){
  return new Promise(ok=>{
    const t=setTimeout(()=>{waiting.get(id)?.delete(done);ok(false)},ms);
    const done=()=>{clearTimeout(t);ok(true)};
    if(!waiting.has(id))waiting.set(id,new Set());
    waiting.get(id).add(done);
  });
}

/* Build one text prop here. Resolves {asset, scale, buffer}; throws with a message the panel shows, or with
   e.handOff=true when the service should try instead (no model, too slow, a plan it couldn't finish).
   onlyHere: there is no fabrication service, so the browser's model plans even while it rests after slow answers. */
export async function buildTextPropHere(prompt,{onPhase,onlyHere=false}={}){
  const kind=textPropKind(prompt);
  let plan;
  if(!kind){
    if(!helperFirst()&&!(onlyHere?planner.able():planner.usable()))throw Object.assign(new Error(plannerUnavailable()),{handOff:true});
    onPhase?.('Planning the shape');
    warmLocalPlanner();
    const warming=warmed?.catch(()=>{});
    let before=null,helped=0;   // the request counts once loaded and warm: a request after them is this prop's
    insist=onlyHere;
    try{
      // First-use downloads and the warm-up answer precede the per-request planning deadline.
      // The browser's model loads (and runs its load check) unless the helper is turned on; a scrambled model leaves the plan to the helper.
      const loaded=helper?.on()?null:planner.load().catch(e=>{if(!e?.scrambled||!helper)throw e});
      const [p]=await Promise.all([browserPlanner(),loaded,warming]);
      if(!helperFirst()&&!(onlyHere?planner.able():planner.usable()))throw new Error(plannerUnavailable());
      before=planner.ids;helped=helperAsks;
      plan=await p.plan(prompt);
    }catch(e){
      if(e?.switched)warmed=null;   // the new build warms up again before the next plan
      const viaHelper=before!==null&&helperAsks!==helped;
      if(!viaHelper&&(e?.name==='TimeoutError'||/planning time/i.test(e?.message)))planner.ladder.timed({first:99,speed:0,tokens:0});   // out of time counts as slow
      // A failed generation must never trigger a second inference on the service.
      const asked=before!==null&&(planner.ids!==before||viaHelper);
      const message=!asked&&!planner.able()?plannerUnavailable():
        e?.name==='TimeoutError'?'The model ran out of planning time. Try again, or describe the prop in fewer words.':
        e?.switched?'The model on this computer kept tripping on its answers, so the Fabricator is switching to a steadier version of it. Try again: the first try downloads it (about 1 GB).':
        e?.sampler?'The model on this computer tripped on its own answer a few times in a row. Try again.':e?.message;
      throw Object.assign(new Error(message||'The plan could not be finished here.'),{handOff:!asked});
    }finally{insist=false}
  }
  onPhase?.('Building the prop');
  const {buffer}=await bakeTextProp({prompt,plan});
  const asset=await digest(buffer);
  await keep(asset,buffer);
  return {asset,buffer,scale:fabricationScaleFor(prompt)};
}
