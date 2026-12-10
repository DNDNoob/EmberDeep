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

// the slow rule, same as mimic_brain.py
const {Ladder}=await import(root+'src/ai/local-ai.js');
let now=0;const L=new Ladder(()=>now);
L.timed({first:5,speed:1,tokens:20});            // cold: ignored
assert(L.usable());
L.timed({first:0.3,speed:40,tokens:20});L.timed({first:1.5,speed:40,tokens:20});
assert(L.usable(),'one slow of three keeps it');
L.timed({first:0.4,speed:9,tokens:20});
assert(!L.usable(),'two slow of three hands off');
now+=29*60e3;assert(!L.usable());now+=2*60e3;assert(L.usable(),'tries again after 30 minutes');
L.timed({first:0.2,speed:30,tokens:3});assert.equal(L.last.slow,false);
console.log('slow rule ok');
