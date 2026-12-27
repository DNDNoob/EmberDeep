// node tools/fabricator_local_check.mjs  -- the Fabricator's planner on the player's computer, with a fake model. No browser.
// Guards the live game (no fabrication service): the planner keeps answering after slow answers instead of resting,
// a browser plan gets the longer planning time, and the panel's messages say what to do.
import assert from 'node:assert';
const root=new URL('../',import.meta.url).href;
globalThis.fetch=async()=>{throw new Error('no network in this check')};   // the noun list is optional

// a graphics card with 16-bit shaders, so the planner starts on the q4f16 build
Object.defineProperty(globalThis.navigator,'gpu',{configurable:true,value:{requestAdapter:async()=>({features:new Set(['shader-f16'])})}});
const ai=await import(root+'src/ai/local-ai.js');
const saved=new Map();
ai.initLocalAi({get:(k,d)=>saved.has(k)?saved.get(k):d,set:(k,v)=>saved.set(k,v)});
const {buildTextPropHere,plannerUnavailable}=await import(root+'src/ai/fabricate-local.js');
const {planner,Ladder}=ai;

// planner answers are judged by their own first-words rule; chat lines keep the 2.5 second rule
const chat=new Ladder(()=>0),plan=new Ladder(()=>0,{firstWords:4});
chat.cold=plan.cold=false;
assert.equal(chat.timed({first:3,speed:60,tokens:20}),true);
assert.equal(plan.timed({first:2.5,speed:60,tokens:20}),false,'grammar compile time is not slow for the planner');
assert.equal(plan.timed({first:99,speed:0,tokens:0}),true,'running out of planning time is slow');

assert.match(plannerUnavailable(),/Turn on “Run AI on this computer”/,'off: the message says how to turn it on');
ai.setLocalAi(true);

// a fake WebLLM worker: answers after `delay` ms with a two-part plan
let delay=0;const asked=[];
planner.loading=Promise.resolve();planner.state='ready';
planner.w={postMessage(m){
  if(m.type!=='chat')return;
  asked.push(m);
  const text=m.schema&&m.maxTokens<=6?'["red"]':'body box red 12 10 12 base\nlid box brown 13 2 13 above body\n';
  setTimeout(()=>planner.message({type:'reply',id:m.id,text,stopped:false,timing:{first:.2,speed:80,tokens:20}}),delay);
}};
const build=(prompt,onlyHere)=>buildTextPropHere(prompt,{onlyHere}).then(()=>'built',e=>e);

// resting after slow answers, with a service to take the job: hand it off
planner.ladder.away=Date.now()+60e3;
let r=await build('a red crate with a brown lid',false);
assert(r.handOff&&/resting/.test(r.message),'with a service, a resting model hands off');
assert.equal(asked.length,0);

// resting, and nothing else can plan (the live game): the browser's model plans anyway
r=await build('a red crate with a brown lid',true);
// Node has no worker to bake in, so reaching the bake means the plan was made
assert.equal(r.message,'This browser cannot build props.','planned while resting: '+r.message);
assert(asked.length>=2&&asked.every(m=>m.type==='chat'),'a warm-up answer and the plan');
assert(asked[0].schema&&asked[0].maxTokens<=6,'the first answer is the tiny warm-up');
console.log('resting planner still plans when there is no service');

// an answer after 4.5 seconds still fits the browser's planning time (the service's is under 4)
planner.ladder.away=0;delay=4500;asked.length=0;
const started=Date.now();
r=await build('a blue cart with tall wheels',true);
assert.equal(r.message,'This browser cannot build props.','a 4.5 second plan: '+r.message);
assert(Date.now()-started>=4400&&asked.length===1);
console.log('a 4.5 second browser plan finishes');

// a model that could not load: say how to try again, without asking it
planner.ladder.away=Infinity;asked.length=0;
r=await build('a green lamp with a shade',true);
assert(/could not start/.test(r.message)&&asked.length===0,r.message);
// no WebGPU
planner.ladder.away=0;planner.state='unsupported';
r=await build('a green lamp with a shade',true);
assert(/no WebGPU/.test(r.message),r.message);
// mugs, balls, bushes and pines need no model
r=await build('a blue mug',true);
assert.equal(r.message,'This browser cannot build props.');

// WebLLM's grammar sampler fault (web-llm #807): the worker starts the request over, grammar still on, on another path
const {runChat,samplerFault}=await import(root+'src/ai/webllm-chat.js');
const FAULT='Grammar matcher rejected the newly sampled token.';
assert(samplerFault(new Error(FAULT))&&!samplerFault(new Error('Out of memory')));
const fakeEngine=(...answers)=>{
  const e={reqs:[],resets:0,resetChat(){e.resets++},interruptGenerate(){},
    chat:{completions:{async create(req){
      e.reqs.push(req);const a=answers.shift();
      if(a instanceof Error)throw a;
      return (async function*(){yield {choices:[{delta:{content:a}}]};yield {choices:[],usage:{completion_tokens:9}}})();
    }}}};
  return e;
};
const msg={id:1,model:'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC',messages:[{role:'user',content:'Plan a crate.'}],schema:{type:'array'},
  seed:212,maxTokens:40,temperature:0,repetition:1.05};
const run=async(e,m=msg,state={stop:false})=>{const out=[];await runChat(e,m,state,x=>out.push(x));return out.at(-1)};
let eng=fakeEngine(new Error(FAULT),'["red"]');
let rep=await run(eng);
assert.equal(rep.text,'["red"]');assert.equal(rep.retried,1);assert.equal(eng.resets,1);
assert(eng.reqs[0].temperature===0&&eng.reqs[0].repetition_penalty===1.05,'the first try is exactly as asked');
const again=eng.reqs[1];
assert(again.response_format&&again.seed===213&&again.temperature>0&&again.top_p<1&&again.repetition_penalty===undefined,
  'a retry keeps the grammar but takes another path: '+JSON.stringify(again));
eng=fakeEngine(new Error(FAULT),new Error(FAULT),'["red"]');
rep=await run(eng);
assert.equal(rep.text,'["red"]');
assert(eng.reqs.every(r=>r.response_format),'every try keeps the grammar, so the plan stays buildable');
eng=fakeEngine(new Error(FAULT),new Error(FAULT),new Error(FAULT));
await assert.rejects(run(eng),/Grammar matcher/);assert.equal(eng.reqs.length,3);
eng=fakeEngine(new Error('Out of memory'),'["red"]');
await assert.rejects(run(eng),/Out of memory/);assert.equal(eng.reqs.length,1,'other errors are not retried');
eng=fakeEngine(new Error(FAULT),'["red"]');
await assert.rejects(run(eng,msg,{stop:true}),/Grammar matcher/,'a stopped request is not retried');
console.log('a grammar sampler fault is retried with the grammar on');

// if every try faults, the planner doesn't rest; it moves to the 32-bit build once and says so
planner.state='ready';planner.ladder.away=0;delay=0;
assert.equal(await planner.id(),'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC');
planner.w={postMessage(m){
  if(m.type!=='chat')return;
  if(m.maxTokens<=6)return setTimeout(()=>planner.message({type:'reply',id:m.id,text:'["red"]',stopped:false,timing:{first:.2,speed:80,tokens:3}}));
  setTimeout(()=>planner.message({type:'error',id:m.id,error:FAULT,sampler:true}));
}};
r=await build('an orange barrel with iron hoops',true);
assert(/switching to a steadier version/.test(r.message),r.message);
assert.equal(await planner.id(),'Qwen2.5-Coder-1.5B-Instruct-q4f32_1-MLC','the next plan uses the 32-bit build');
assert(planner.ladder.usable(),'a sampler fault does not send the planner to rest');
// already on the 32-bit build: just ask to try again
planner.loading=Promise.resolve();planner.state='ready';
r=await build('a purple kite with a long tail',true);
assert(/tripped on its own answer/.test(r.message),r.message);
console.log('a planner that keeps faulting moves to the 32-bit build');

// the load check: a browser and graphics card that scramble the model's maths (Andrew's Chrome on an RTX 5070 Ti wrote
// "Theal of is." for the capital of France) set the model aside instead of retrying, and the AI helper plans instead
const {probeChat,probeOk}=await import(root+'src/ai/webllm-chat.js');
assert(probeOk('Paris.')&&probeOk(' paris')&&!probeOk('Theal of is.')&&!probeOk('')&&!probeOk(null));
eng={reqs:[],resets:0,resetChat(){eng.resets++},chat:{completions:{async create(req){eng.reqs.push(req);return {choices:[{message:{content:'Paris'}}]}}}}};
assert.equal(await probeChat(eng,'Qwen3-1.7B-q4f16_1-MLC'),'Paris');
assert(eng.reqs[0].temperature===0&&eng.reqs[0].stream===false&&eng.reqs[0].extra_body?.enable_thinking===false&&eng.resets===1);
const loads=[];
const fakeLoader=(...probes)=>({postMessage(m){
  if(m.type==='load'){loads.push(m.model);const probe=probes.shift();setTimeout(()=>planner.message({type:'ready',probe}))}
  else if(m.type==='chat')asked.push(m);
},terminate(){this.gone=true}});
// nonsense: the model is set aside and remembered, with no second download of the 32-bit build
saved.delete('f32:'+planner.name);planner.loading=null;planner.state='off';planner.ladder=new Ladder(undefined,{firstWords:4});
let w=planner.w=fakeLoader('Theal of is.');
await assert.rejects(planner.load(),e=>e.scrambled===true);
assert.deepEqual(loads,['Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC']);
assert(planner.state==='scrambled'&&!planner.able()&&w.gone&&planner.w===null,'set aside, worker freed');
assert(planner.scrambledHere(),'remembered for this browser');
// no helper running: the panel says what's wrong and what to do, and the browser's model isn't asked
asked.length=0;
r=await build('a red crate with a brown lid',true);
assert(/scrambled answers/.test(r.message)&&/AI helper/.test(r.message)&&asked.length===0,r.message);
// a fresh page: the remembered verdict skips the 1 GB load
planner.loading=null;planner.state='off';loads.length=0;
await assert.rejects(planner.load(),e=>e.scrambled===true);
assert.equal(loads.length,0,'no load once remembered');
// the AI helper plans instead, with the planner's own request
const {useFabricationHelper}=await import(root+'src/ai/fabricate-local.js');
const helped=[];let helperReply={text:'body box red 12 10 12 base\nlid box brown 13 2 13 above body\n'};
useFabricationHelper({on:()=>false,ask:async(path,body)=>{helped.push({path,body});return body.warm?{ok:true}:helperReply}});
r=await build('a wooden chest with an iron lid',true);
assert.equal(r.message,'This browser cannot build props.','planned by the helper: '+r.message);
const planCall=helped.find(h=>!h.body.warm);
assert(helped.some(h=>h.path==='/fabricate'&&h.body.warm),'the helper loads its model while the player types');
assert(planCall.path==='/fabricate'&&planCall.body.system&&planCall.body.prompt&&planCall.body.options?.seed===212,JSON.stringify(planCall));
assert.equal(asked.length,0,'the scrambled browser model is never asked');
// the helper is up but Ollama lacks the planner model: say which command fixes it
helperReply={error:'model',model:'qwen2.5-coder:1.5b'};
r=await build('a green wagon with four wheels',true);
assert(/ollama pull qwen2\.5-coder:1\.5b/.test(r.message),r.message);
// the helper isn't running
helperReply=null;
r=await build('a tall yellow lamp post',true);
assert(/scrambled answers/.test(r.message)&&/Start the AI helper/.test(r.message),r.message);
// turning the setting off and on tests again; a working model passes and plans as before
ai.setLocalAi(false);ai.setLocalAi(true);
assert(!planner.scrambledHere()&&planner.state==='off');
planner.loading=null;loads.length=0;w=planner.w=fakeLoader('Paris');
await planner.load();
assert.equal(planner.state,'ready');assert.equal(loads.length,1);
console.log('a model that gives scrambled answers is set aside and the AI helper plans');
// Qwen3 puts an empty think block ahead of its JSON even with thinking off: it is cut off before anyone reads the reply
const {stripThink}=await import(root+'src/ai/webllm-chat.js');
const CAPTURED='<think>\n\n</think>\n\n{\"answer\": \"Press Spacebar to jump.\"}';
const streaming=(...chunks)=>({resetChat(){},interruptGenerate(){},chat:{completions:{async create(){
  return (async function*(){for(const content of chunks)yield {choices:[{delta:{content}}]}})();
}}}});
const chunks=['<th','ink>\n\n</thi','nk>\n\n{"answer": ','"Press Spacebar to jump."}'];
assert.equal(chunks.join(''),CAPTURED);
const ask={id:7,model:'Qwen3-1.7B-q4f16_1-MLC',messages:[{role:'user',content:'How do I jump?'}],schema:{type:'object'}};
const posts=async(parts,m=ask)=>{const out=[];await runChat(streaming(...parts),m,{stop:false},x=>out.push(x));return out};
assert.deepEqual(JSON.parse((await posts(chunks)).at(-1).text),{answer:'Press Spacebar to jump.'});
for(const plain of ['{"answer":"Hi"}','  two\nlines\n','a <think> mid-line </think> stays',''])assert.equal(stripThink(plain),plain);
assert.equal((await posts(['{"answer":','"Hi"}\n'])).at(-1).text,'{"answer":"Hi"}\n','no think block: unchanged');
assert.equal((await posts(['<think>\nstill think','ing\n'])).at(-1).text,'','a think block that never closes leaves nothing');
// the first line is the first line of the answer, not of the think block
const lines=await posts(['<think>\n\n','</think>\n\n','body box\n','lid',' box\n'],{...ask,schema:undefined,firstLine:true});
assert.deepEqual(lines.map(x=>[x.type,x.text]),[['line','body box\nlid'],['reply','body box\nlid box\n']]);
// end to end: ChatModel.json() through a fake worker running runChat, and a warning (once) for a reply it can't read
const chatModel=ai.text,warnings=[],warn=console.warn;
let parts=chunks;
chatModel.loading=Promise.resolve();chatModel.state='ready';chatModel.ladder.away=0;
chatModel.w={postMessage(m){if(m.type==='chat')void runChat(streaming(...parts),m,{stop:false},x=>chatModel.message(x))}};
console.warn=(...a)=>warnings.push(a.join(' '));
assert.deepEqual(await chatModel.json({prompt:'How do I jump?',schema:{type:'object'}}),{answer:'Press Spacebar to jump.'});
chatModel.w={postMessage(m){if(m.type==='chat')setTimeout(()=>chatModel.message({type:'error',id:m.id,error:'Out of memory'}))}};
assert.equal(await chatModel.json({prompt:'x'}),null);
assert.equal(warnings.length,0,'a good reply and a failed ask do not warn');
chatModel.ladder.away=0;
chatModel.w={postMessage(m){if(m.type==='chat')void runChat(streaming(...parts),m,{stop:false},x=>chatModel.message(x))}};
parts=['Sure! '+'x'.repeat(200)];
assert.equal(await chatModel.json({prompt:'x'}),null);
assert.equal(await chatModel.json({prompt:'x'}),null);
console.warn=warn;
assert(warnings.length===1&&warnings[0].includes('Sure! ')&&warnings[0].length<150,'one short warning: '+warnings);
console.log('the think block is cut off, and an unreadable reply warns once');
console.log('fabricator local check ok');
process.exit(0);
