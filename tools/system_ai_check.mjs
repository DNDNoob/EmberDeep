// node tools/system_ai_check.mjs  -- the System AI's knowledge (src/ai/game-knowledge.js) and its /system ask. No browser.
// Checks: each source built a reasonable number of chunks; sample questions find the right chunk first; nothing from inside a strange door
// (descriptor hints, achievements, door-only creatures) or a glitch leaks into a chunk; the ask fits the host relay's size cap.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const {KNOWLEDGE,findFacts,archiveAnswer,tokens}=await imp('ai/game-knowledge.js');
const {systemAsk,BRAIN_ASKS}=await imp('ai/brain-prompts.js');
const {RELAY_PATHS,LIMITS}=await imp('ai/host-relay.js');
const {ROOM_DEFS}=await imp('door-rooms/index.js');
const {ROOM_RESEARCH}=await imp('mob-research.js');
const {GLITCHES}=await imp('glitches/index.js');
const {wrapScreen,screenLines}=await imp('system-ai.js');

// ---- every source contributed ----
const count=p=>KNOWLEDGE.filter(c=>c.id.startsWith(p)).length;
const MIN={'control.':15,'news.':10,'floor.':8,'boss.':10,'mob.':8,'potion.':100,'weapon.':5,'basics.':12};
for(const [p,n] of Object.entries(MIN))assert(count(p)>=n,`${p} has ${count(p)} chunks, expected at least ${n}`);
assert(new Set(KNOWLEDGE.map(c=>c.id)).size===KNOWLEDGE.length,'duplicate chunk ids');
for(const c of KNOWLEDGE){
  assert(c.title&&c.text&&c.words.length&&c.tw.length,`chunk ${c.id} is incomplete`);
  assert(c.text.length<=420,`chunk ${c.id} is ${c.text.length} characters (keep each under 420)`);
  assert(!/undefined|NaN|\[object/.test(c.title+c.text),`chunk ${c.id} has a broken value: ${c.text}`);
}

// ---- retrieval ----
const first=(q,id)=>{const f=findFacts(q);assert(f.length&&f[0].id===id,`"${q}" should find ${id} first, got ${f.map(x=>x.id).join(', ')||'nothing'}`)};
first('how do I sprint','control.sprint');
first('what does the Fabricator do','basics.fabricator');
first('how do I play with friends','basics.multiplayer');
first('what does Quickstep do','potion.3');
first('who is King Ratbag','boss.rat');
first('which floor is the Dark Forest on','floor.forest');
first('what is the Ashen Blade','weapon.sword');
first('how do I jump','control.jump');
assert(findFacts('what is new in the update log')[0].id.startsWith('news.'),'update log questions find a post');
assert(findFacts('xylophone zebra quantum').length===0,'a nonsense question should match nothing');
assert(findFacts('').length===0);
{const f=findFacts('how do I sprint',{maxChars:300});assert(f.reduce((n,c)=>n+c.title.length+c.text.length,0)<=420,'maxChars is a budget')}
assert(archiveAnswer(findFacts('how do I sprint')).startsWith('Sprint'),'archive answer reads the best chunk');
assert(archiveAnswer([])==='');
assert(tokens('Potions, the Brewer\'s potions!').join(' ')==='potion brewer potion');

// ---- nothing from inside a strange door, and no glitch, in any chunk ----
const text=KNOWLEDGE.map(c=>c.title+' '+c.text).join('\n').toLowerCase();
const secrets=[];
for(const d of ROOM_DEFS){
  if(d.hint)secrets.push(['hint of '+d.id,d.hint]);
  for(const a of d.achievements||[]){secrets.push(['achievement title of '+d.id,a.title]);secrets.push(['achievement text of '+d.id,a.desc])}
  secrets.push(['door name '+d.id,d.name]);
}
for(const m of ROOM_RESEARCH)secrets.push(['door creature '+m.id,m.name]);
for(const g of Object.values(GLITCHES||{}))secrets.push(['glitch '+g.id,g.name]);
for(const [what,v] of secrets)if(v&&String(v).length>3)assert(!text.includes(String(v).toLowerCase()),`a chunk mentions ${what}: "${v}"`);
assert(/archives keep/.test(text),'the sealed-archives line is there');

// ---- the /system ask ----
assert(BRAIN_ASKS['/system']===systemAsk&&RELAY_PATHS.has('/system'),'/system is a browser ask and a relay path');
const facts=findFacts('how do I sprint and what do potions do',{maxChars:2400});
const history=Array.from({length:8},(_,i)=>({who:i%2?'ai':'player',text:'x'.repeat(500)}));
const body={question:'q'.repeat(900),history,facts:[...facts,...facts,...facts,...facts].map(f=>({title:f.title,text:f.text})),player:'Andy'};
const ask=systemAsk(body);
assert(ask&&ask.prompt.includes('System AI')&&ask.prompt.includes('only the facts below'),'prompt');
assert(!ask.prompt.includes('q'.repeat(301)),'the question is clipped to 300');
assert(!ask.prompt.includes('x'.repeat(301)),'history is clipped to 300 each');
assert(ask.prompt.split('\n').filter(l=>l.startsWith('- ')).join('\n').length<=3000+40,'facts are clipped to about 3000');
assert(ask.prompt.split('\n').filter(l=>/^(System AI|Andy): /.test(l)).length===6,'six history entries');
assert(JSON.stringify(body).length<LIMITS.body+9000);   // the raw body with 4x duplicate facts is far past real use
const real=JSON.stringify({question:'q'.repeat(300),history:history.slice(-6).map(h=>({...h,text:h.text.slice(0,300)})),facts:facts.map(f=>({title:f.title,text:f.text})),player:'Andy'});
assert(real.length<LIMITS.body,`a real /system body is ${real.length} characters, over the relay cap ${LIMITS.body}`);
assert(systemAsk({question:''})===null&&systemAsk(null)===null);
assert.deepEqual(ask.read({answer:' Hold **Shift**.  '}),{answer:'Hold Shift.'});
assert.equal(ask.read({answer:''}),null);assert.equal(ask.read({answer:'x'.repeat(601)}),null);assert.equal(ask.read(null),null);
assert(ask.temperature===0.3&&ask.maxTokens===180);

// ---- the terminal screen ----
assert(wrapScreen('Hold the sprint control to run faster. It uses stamina, so it runs out if you hold it too long.',30,4).every(l=>l.length<=30));
assert(wrapScreen('word '.repeat(100),30,4).at(-1).endsWith('…'));
assert.equal(screenLines('How do I sprint?','Hold Shift.')[0],'System AI');

// ---- the catalog and the voice ----
const lines=(await imp('voice-lines.js')).VOICE_LINES;
for(const k of ['greet','think','unsure','offline'])assert(lines[`system_ai.${k}.01`]?.[0]==='system_ai',`system_ai.${k}.01 is in the catalog`);
assert(/^af_/.test((await imp('ai/kokoro-voices.js')).kokoroVoice('system_ai')[0]));
const game=readFileSync(resolve(root,'src/game.js'),'utf8');
assert(!/k==='sysai'|m\.k==='sysai'/.test(game),'no message branch in game.js');
console.log(`system_ai_check ok: ${KNOWLEDGE.length} chunks (${[...new Set(KNOWLEDGE.map(c=>c.id.split('.')[0]))].map(p=>p+' '+count(p+'.')).join(', ')}), real ask body ${real.length} characters`);
