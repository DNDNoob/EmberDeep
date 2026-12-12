// node tools/fabricator_local_check.mjs  -- the Fabricator's planner on the player's computer, with a fake model. No browser.
// Guards the live game (no fabrication service): the planner keeps answering after slow answers instead of resting,
// a browser plan gets the longer planning time, and the panel's messages say what to do.
import assert from 'node:assert';
const root=new URL('../',import.meta.url).href;
globalThis.fetch=async()=>{throw new Error('no network in this check')};   // the noun list is optional

const ai=await import(root+'src/ai/local-ai.js');
const {buildTextPropHere,plannerUnavailable}=await import(root+'src/ai/fabricate-local.js');
const {planner,Ladder}=ai;

// planner answers are judged by their own first-words rule; chat lines keep the 1 second rule
const chat=new Ladder(()=>0),plan=new Ladder(()=>0,{firstWords:4});
chat.cold=plan.cold=false;
assert.equal(chat.timed({first:2.5,speed:60,tokens:20}),true);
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

// WebLLM's grammar sampler fault (web-llm #807): the worker starts the request over instead of failing
const {runChat,jsonPart,samplerFault}=await import(root+'src/ai/webllm-chat.js');
const FAULT='Grammar matcher rejected the newly sampled token.';
assert(samplerFault(new Error(FAULT))&&!samplerFault(new Error('Out of memory')));
assert.equal(jsonPart('```json\n["red"]\n```'),'["red"]');
const fakeEngine=(...answers)=>{
  const e={reqs:[],resets:0,resetChat(){e.resets++},interruptGenerate(){},
    chat:{completions:{async create(req){
      e.reqs.push(req);const a=answers.shift();
      if(a instanceof Error)throw a;
      return (async function*(){yield {choices:[{delta:{content:a}}]};yield {choices:[],usage:{completion_tokens:9}}})();
    }}}};
  return e;
};
const msg={id:1,model:'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC',messages:[{role:'user',content:'Plan a crate.'}],schema:{type:'array'},seed:212,maxTokens:40};
const run=async(e,m=msg,state={stop:false})=>{const out=[];await runChat(e,m,state,x=>out.push(x));return out.at(-1)};
let eng=fakeEngine(new Error(FAULT),'["red"]');
let rep=await run(eng);
assert.equal(rep.text,'["red"]');assert.equal(rep.retried,1);assert.equal(eng.resets,1);
assert(eng.reqs[1].response_format&&eng.reqs[1].seed===213,'the second try keeps the grammar with the next seed');
eng=fakeEngine(new Error(FAULT),new Error(FAULT),'Here it is:\n```json\n["red"]\n```');
rep=await run(eng);
assert.equal(rep.text,'["red"]','the last try keeps only the JSON');
assert(!eng.reqs[2].response_format&&/JSON schema/.test(eng.reqs[2].messages.at(-1).content),'the last try runs without the grammar');
eng=fakeEngine(new Error(FAULT),new Error(FAULT),new Error(FAULT));
await assert.rejects(run(eng),/Grammar matcher/);assert.equal(eng.reqs.length,3);
eng=fakeEngine(new Error('Out of memory'),'["red"]');
await assert.rejects(run(eng),/Out of memory/);assert.equal(eng.reqs.length,1,'other errors are not retried');
eng=fakeEngine(new Error(FAULT),'["red"]');
await assert.rejects(run(eng,msg,{stop:true}),/Grammar matcher/,'a stopped request is not retried');
console.log('a grammar sampler fault is retried');

// if every try faults, the panel says to try again and the planner doesn't rest for 30 minutes
planner.state='ready';planner.ladder.away=0;delay=0;
const realW=planner.w;
planner.w={postMessage(m){
  if(m.type!=='chat')return;
  if(m.maxTokens<=6)return setTimeout(()=>planner.message({type:'reply',id:m.id,text:'["red"]',stopped:false,timing:{first:.2,speed:80,tokens:3}}));
  setTimeout(()=>planner.message({type:'error',id:m.id,error:FAULT,sampler:true}));
}};
r=await build('an orange barrel with iron hoops',true);
assert(/tripped on its own answer/.test(r.message),r.message);
assert(planner.ladder.usable(),'a sampler fault does not send the planner to rest');
planner.w=realW;
console.log('fabricator local check ok');
process.exit(0);
