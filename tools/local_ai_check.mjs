// Node checks for the browser AI layer: planner transport, bake in the worker, brain prompts, the slow rule
import assert from 'node:assert';
const root=new URL('../',import.meta.url).href;
const {createFabricationPlanner}=await import(root+'tools/fabrication-planner.mjs');
const calls=[];
const transport=Object.assign(async(system,prompt,options,signal,planFromFeatures,format)=>{
  calls.push({prompt,format:!!format,first:!!planFromFeatures});
  return {rows:'body box red 12 10 12 base\nlid box brown 13 2 13 above body\n'};
},{modelBytes:1});
const p=await createFabricationPlanner({model:'browser',transport,describe:()=>'',budgetScale:2.5});
const plan=await p.plan('a red crate with a brown lid');
assert(plan.parts.length>=2,'plan has parts');
console.log('planner via transport ok:',plan.parts.map(x=>x.shape).join(','),calls.length,'call');

// the worker's bake role
const posted=[];
globalThis.self={postMessage:(m)=>posted.push(m)};
await import(root+'src/ai/worker.js');
await self.onmessage({data:{type:'role',role:'bake'}});
await self.onmessage({data:{type:'bake',id:1,prompt:'a red crate with a brown lid',plan}});
await self.onmessage({data:{type:'bake',id:2,prompt:'a blue mug'}});
const {decodeFabricationMesh}=await import(root+'src/fabrication-protocol.js');
for(const m of posted){
  assert.equal(m.type,'baked',m.error);
  const d=decodeFabricationMesh(m.buffer);
  console.log('baked',m.id,m.kind||'planned',(m.buffer.byteLength/1024).toFixed(0)+' KB',d.positions.length/3,'vertices');
}
// same bytes as the server's own bake
const {buildFabricationMesh}=await import(root+'tools/fabrication-worker.mjs');
const server=await buildFabricationMesh({mode:'text',prompt:'a red crate with a brown lid',plan});
assert.deepEqual(new Uint8Array(server.buffer),new Uint8Array(posted[0].buffer),'browser bake matches the server bake');
console.log('browser bake is byte-identical to the server bake');

// brain prompts
const {npcAsk,riddleAsk,judgeAsk,pickAsk,askInBrowser}=await import(root+'src/ai/brain-prompts.js');
const n=npcAsk({name:'Ossi',role:'a spice seller',story:'s',manner:'m',knows:'k',mood:'warm',crawler:{name:'Andy',level:'3',race:'Elf'},history:[{who:'npc',text:'Hi'}],topic:'market'});
assert(n.prompt.includes('You feel warm toward Andy, a level 3 Elf.')&&n.prompt.includes('Ossi: "Hi"')&&n.prompt.includes('Andy asks you what this market is like.'));
assert.deepEqual(n.read({line:' Hello  there ',warmth:1}),{line:'Hello there',warmth:1});
assert.equal(n.read({line:'',warmth:0}),null);
assert.deepEqual(riddleAsk({depth:2,salt:'x'}).read({riddle:'What has keys?',answer:'piano'}),{riddle:'What has keys?',answer:'piano'});
assert.equal(judgeAsk({riddle:'a',answer:'b'}),null);
const pk=pickAsk({clips:[{key:'a:1',text:'help'},{key:'a:2',text:'over here'}],last:'a:1'});
assert.deepEqual(pk.schema.properties.key.enum,['a:2']);
const fake={usable:()=>true,json:async()=>({key:'a:2'})};
assert.deepEqual(await askInBrowser(fake,'/pick',{clips:[{key:'a:1',text:'help'},{key:'a:2',text:'over here'}]}),{key:'a:2'});
assert.equal(await askInBrowser({usable:()=>false},'/npc',{name:'x'}),null);
assert.equal(await askInBrowser(fake,'/transcribe',{}),null);
console.log('brain prompts ok');

// the slow rule: like mimic_brain.py, with 2.5 seconds to first words because the game shares the graphics card
const {Ladder}=await import(root+'src/ai/local-ai.js');
let now=0;const L=new Ladder(()=>now);
L.timed({first:5,speed:1,tokens:20});            // cold: ignored
assert(L.usable());
L.timed({first:4,speed:1,tokens:20},true);       // the first answer of a new JSON shape: ignored
assert(L.usable()&&L.recent.length===0,'a new shape does not count');
L.timed({first:1.5,speed:40,tokens:20});assert.equal(L.last.slow,false,'1.5 s to first words is fine in the browser');
L.timed({first:3,speed:40,tokens:20});
assert(L.usable(),'one slow of three keeps it');
L.timed({first:0.4,speed:9,tokens:20});
assert(!L.usable()&&L.why==='slow','two slow of three hands off');
now+=29*60e3;assert(!L.usable());now+=2*60e3;assert(L.usable(),'tries again after 30 minutes');
L.timed({first:0.2,speed:30,tokens:3});assert.equal(L.last.slow,false);
// handed off, then a quick answer (asked with force because the helper didn't answer): the browser is back at once
L.timed({first:3,speed:40,tokens:20});L.timed({first:3,speed:40,tokens:20});assert(!L.usable());
L.timed({first:0.5,speed:60,tokens:20});assert(L.usable()&&L.why==='','a quick forced answer brings it back');
// a failure is not called slow
L.failed();assert(!L.usable()&&L.why==='failed');
console.log('slow rule ok');

// a slow model still answers when asked with force; a model that won't load never does
const {text:tm,localAiLine,setLocalAi}=await import(root+'src/ai/local-ai.js');
globalThis.localStorage??={getItem:()=>null,setItem:()=>{}};
setLocalAi(true);await tm.load().catch(()=>{});   // no WebGPU in Node: the load fails, so set the model up by hand
tm.state='ready';tm.ladder.handOff();
assert(!tm.usable()&&tm.usable(true),'slow: only with force');
let asked=null;const slowFake={usable:f=>tm.usable(f),json:async o=>{asked=o;return {line:'Fresh dates!',warmth:0}}};
assert.equal(await askInBrowser(slowFake,'/npc',{name:'Ossi'}),null,'not asked first while slow');
assert.deepEqual(await askInBrowser(slowFake,'/npc',{name:'Ossi'},{force:true}),{line:'Fresh dates!',warmth:0});
assert.equal(asked.force,true,'force reaches the model');
tm.ladder.last={first:3.4,speed:40,slow:true};
assert(/text model was slow here \(first words after 3.4 s, 40 tokens a second\)/.test(localAiLine()),localAiLine());
tm.state='failed';tm.error='Out of GPU memory';tm.ladder.away=Infinity;
assert(!tm.usable(true),'a model that failed to load is never forced');
assert(/text model could not start here \(Out of GPU memory\)/.test(localAiLine())&&!/slow/.test(localAiLine()),localAiLine());
setLocalAi(false);
console.log('forced answers and the Settings line ok');
