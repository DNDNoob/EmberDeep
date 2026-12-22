// node tools/market_episodes_test.mjs  -- episodes made from a prompt in the desert market (src/market-episodes.js): the Dungeon AI's tools
// asked one at a time (the episode's plan, each character, each treasure, the villain, the quest), every answer checked and kept to
// early-game numbers, a bad answer asked again once and then replaced with a ready-made piece picked from the prompt; the place planned
// by the Room Builder; the episode's things in the libraries and the pit; and a saved episode checked again on load. No browser.
import * as E from '../src/market-episodes.js';
import * as R from '../src/bazaar-rules.js';
import * as L from '../src/market-library.js';
import {forgeAsk} from '../src/ai/brain-prompts.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

// ---- no Dungeon AI: the caravan master tells a ready-made story picked from the prompt's words
ok(E.pickTheme('a ghost in a tomb').title==='The Restless Tomb'&&E.pickTheme('bandits robbed our caravan').title==='The Lost Caravan'&&
  E.pickTheme('a giant sand worm').title==='The Wyrm Under the Dunes'&&E.pickTheme('stolen gems').title==='The Gem Thief'&&E.pickTheme('the oasis water').title==='The Weeping Oasis','the prompt picks the ready-made story');
const steps=[];
let ep=await E.makeEpisode('a cursed oasis spring',{onStep:i=>steps.push(i)});
ok(steps.join()==='0,1,2,3,4,5,6,7','every step is reported in order: '+steps);
ok(ep.title==='The Weeping Oasis'&&ep.npcs.length===2&&ep.items.length===2&&ep.mob&&ep.quest&&ep.room.text,'a whole episode without the AI');
ok(Object.values(ep.from).every(v=>v==='preset'),'every part says it was ready-made');
ok(ep.npcs.every((p,i)=>p.id==='ep'+(i+1)&&p.story&&p.hello&&p.topics.self.length&&p.topics.unheard.length&&p.languages.includes('worldspeech')),'the people are personas the market can talk with');
ok(ep.items.every(it=>it.id.startsWith('ep-')),'the treasures have episode ids');
ok(ep.fight.id==='episode'&&ep.fight.foes.length===3&&ep.fight.foes.every(id=>id===ep.mob.id),'a pack of wisps is three foes');
const kinds=ep.quest.steps.map(s=>s.when.kind+':'+(s.when.who||s.when.where));
ok(kinds.join()==='talk:ep1,visit:ep-place,win:episode,talk:ep2','the ready-made quest: talk, go, win, tell ('+kinds+')');
ok(ep.quest.rewards.length===2&&ep.quest.rewards.every(r=>L.itemOf(r.item)),'its rewards are the episode\'s treasures');
ok(/^the /.test(ep.room.short)&&!/ A pack/.test(ep.quest.steps[2].text),'the place and the fight read well in the steps: '+ep.room.short+' / '+ep.quest.steps[2].text);
ok((await E.makeEpisode('a cursed oasis spring')).title===ep.title,'the same prompt makes the same story');

// ---- with the Dungeon AI: each tool asked in turn, and its answers kept to early-game numbers
const asked=[];
const good={
  premise:{tone:'mysterious',pitch:'Glass flowers in the oasis sing all night.',setting:'A greenhouse of glass and lanterns. It smells of wet stone.',conflict:'Nobody can sleep, and the caravans will stop coming.',
    twist:'The gardener planted the first flower to call home a lost moth.',beats:['Lark asks for help.','The song grows louder in the greenhouse.','The moth is beaten in the pit.'],sky:'sunset',size:'large'},
  episode:{title:'The Glass Garden',hook:'Someone planted glass flowers in the oasis. They sing at night and nobody can sleep.',place:'a greenhouse full of glass flowers, lanterns and a fountain',
    characters:[{name:'Lark Fennel',role:'a gardener',want:'the singing to stop'},{name:'Dr. Plume',role:'a nervous botanist',want:'a sample'},{name:'Tiny',role:'a guard',want:'sleep'},{name:'Extra',role:'too many',want:'x'}],
    villain:{name:'Glass Moth',description:'A moth made of singing glass.',many:false},treasures:[{name:'Moth-wing Cloak',kind:'armor'},{name:'Shard Knife',kind:'weapon'},{name:'Third',kind:'ring'}],
    quest:{name:'The Singing Garden',goal:'Find the source of the song and silence it.'}},
  character:q=>({name:'Not '+q.name,role:q.role,story:q.name+' has tended the oasis for years. They know every leaf.',manner:'Soft-spoken.',knows:'The song started after the last caravan.',secret:'They planted the first flower.',hello:'Shh, listen.'}),
  item:q=>q.kind==='weapon'?{name:q.name,description:'Sharp.',rarity:'Legendary',equipSlot:'weapon',weaponData:{damageDice:[{count:4,sides:12}],damageType:'Electric',weaponType:'Light weapons'},statModifiers:{STR:9}}
    :{name:q.name,description:'Light as a wing.',rarity:'Epic',equipSlot:'chest',armorData:{rating:6,reduction:3,resist:['Electric']}},
  mob:()=>({name:'whatever',description:'It sings.',hitPoints:90,ac:20,save:6,attacks:[{name:'Shatter',hitBonus:9,damageDice:[{count:6,sides:12}],damageBonus:9,damageType:'Basic'}],resist:['Basic'],vulnerable:['Electric']}),
  place:q=>({sky:'sunset',size:'large',shape:'box',theme:'garden',description:'A greenhouse of singing glass.',props:[{id:'fountain',count:1},{id:'lamppost',count:4},{id:'fox',count:2},{id:'rocket',count:1}],
    creatures:[{id:'bee',count:3},{id:'swallow',count:2},{id:'dragon',count:1}],fabricate:[{prompt:'a tall glass flower that glows',count:2},'a singing crystal bell']}),
  script:q=>({intro:'Glass flowers sing over the oasis tonight, and nobody in the market can sleep.',
    scenes:[{step:'s0',narrate:'Lark presses a shard into your hand. It hums.',hint:'The hum in the shard grows louder toward the garden.'},{step:'s1',narrate:'The greenhouse rings like a bell around you.'},
      {step:'bogus',narrate:'Not a step.'},{step:'s2',narrate:'The moth shatters into a thousand quiet pieces. Lark planted the first flower <b>herself</b>.'}],
    lose:'The moth\'s song knocks you flat, but the night is long.',outro:'The garden sleeps at last.'}),
  quest:q=>({name:'x',description:'Go silence the garden.',steps:[{text:'Talk to Lark',when:{kind:'talk',who:'ep1'}},{text:'Rob a bank',when:{kind:'heist'}},{text:'Into the garden',when:{kind:'visit',where:'ep-place'}},{text:'Beat the moth',when:{kind:'win',who:'episode'}}],
    rewards:[{tier:'Gold',item:'ep-shard-knife'},{tier:'Gold',item:'stormblade'}]}),
};
const ai=q=>{asked.push(q);const a=good[q.task];return typeof a==='function'?a(q):a};
ep=await E.makeEpisode('a singing garden',{ask:ai,crawler:{name:'Andy',level:2,race:'elf',job:'bard'},market:E.marketSummary(['Ossi Dunewalk']),fabricator:true});
ok(asked.map(q=>q.task).join()==='premise,episode,character,character,character,item,item,mob,place,quest,script','the tools are asked one at a time: '+asked.map(q=>q.task));
for(const q of asked){const a=forgeAsk(q);ok(a&&!/<<\w+>>/.test(a.prompt),'the '+q.task+' prompt is filled in')}
ok(forgeAsk(asked[0]).prompt.includes('a singing garden')&&forgeAsk(asked[0]).prompt.includes('Andy, a level 2'),'the premise hears the prompt and the crawler');
ok(forgeAsk(asked[1]).prompt.includes('call home a lost moth'),'the outline builds on the premise');
ok(asked.filter(q=>q.task==='character').every(q=>forgeAsk(q).prompt.includes('Lark Fennel')&&forgeAsk(q).prompt.includes('Dr. Plume')),'each character knows the cast');
ok(['item','mob','place','quest'].every(t=>forgeAsk(asked.find(q=>q.task===t)).prompt.includes('Glass flowers in the oasis')),'every later step is given the premise');
ok(forgeAsk(asked.find(q=>q.task==='place')).prompt.includes('The Fabricator is ready')&&forgeAsk(asked.find(q=>q.task==='place')).prompt.includes('sky sunset'),'the place tool hears the Fabricator is ready, and the planned sky');
ok(Object.values(ep.from).every(v=>v==='ai'),'every part came from the AI');
ok(ep.npcs.length===3&&ep.npcs[0].name==='Lark Fennel','at most three people, keeping the plan\'s names');
ok(ep.items.length===2,'at most two treasures');
const knife=ep.items.find(it=>it.equipSlot==='weapon'),cloak=ep.items.find(it=>it.equipSlot==='chest');
ok(knife&&knife.rarity==='Rare'&&knife.weaponData.damageDice.length===1&&knife.weaponData.damageDice[0].count===1&&knife.weaponData.damageDice[0].sides<=10&&knife.statModifiers.STR<=2,'a legendary 4d12 knife comes out a Rare 1d10 at most');
ok(cloak&&cloak.armorData.rating<=2&&(cloak.armorData.reduction|0)<=1,'armor stays small');
ok(ep.mob.name==='Glass Moth'&&ep.mob.hitPoints<=20&&ep.mob.ac<=14&&ep.mob.attacks.every(a=>a.hitBonus<=4&&a.damageBonus<=2&&a.damageDice[0].count<=2&&a.damageDice[0].sides<=8),'the villain keeps its name and early-game numbers');
ok(ep.place.sky==='sunset'&&ep.place.size==='large'&&ep.place.theme==='garden','the place tool picks the sky, size and theme');
ok(ep.place.props.map(p=>p.id).join()==='fountain,lamppost','only catalog props, and creatures stay out of the prop list: '+ep.place.props.map(p=>p.id));
ok(ep.place.creatures.map(c=>c.id).join()==='bee,swallow','only the mob catalog\'s creatures');
ok(ep.place.fabricate.length===2&&ep.place.fabricate[0].count===2,'custom props for the Fabricator');
ok(forgeAsk(asked.find(q=>q.task==='place')).prompt.includes('bloodmoon')&&forgeAsk(asked.find(q=>q.task==='place')).prompt.includes('cave-jelly'),'the place tool is given the sky, prop and creature menus');
ok(ep.room.sky==='Golden sunset'&&ep.room.size==='Large','the place\'s sky and size are named for the Storyteller');
ok(ep.quest.steps.length===3&&!ep.quest.steps.some(s=>s.when.kind==='heist'),'a step the market can\'t notice is dropped');
ok(ep.quest.rewards.length===1&&ep.quest.rewards[0].item==='ep-shard-knife','only the episode\'s own treasures are rewards');
const qa=forgeAsk(asked.find(q=>q.task==='quest'));
ok(qa.prompt.includes('"who":"ep1"')&&qa.prompt.includes('"where":"ep-place"')&&qa.prompt.includes('"who":"episode"'),'the quest tool is given the steps it may use');

// ---- the script: one scene for each step of the job, the AI's words, and the market's own directions
const SC=ep.script,sa=forgeAsk(asked.find(q=>q.task==='script'));
ok(sa.prompt.includes('"s0"')&&sa.prompt.includes('Lark Fennel')&&sa.prompt.includes('caravan yard'),'the script tool is given the steps, the cast and where things are');
ok(SC.intro.startsWith('Glass flowers sing')&&SC.scenes.length===ep.quest.steps.length&&SC.scenes.map(x=>x.step).join()===ep.quest.steps.map(x=>x.id).join(),'a scene for every step, in order, and none for a step that is not there');
ok(SC.scenes[0].narrate.startsWith('Lark presses')&&SC.scenes[0].hint.includes('hum'),'the AI writes the scenes');
ok(!SC.scenes[2].narrate.includes('<'),'the script is kept to plain text');
ok(SC.scenes[0].direct.includes('blue tent')&&SC.scenes[1].direct.includes('fighting pit')&&SC.scenes[2].direct.includes('job board'),'the directions are the market\'s own: tent, pit, board ('+SC.scenes.map(x=>x.direct).join(' | ')+')');
ok(SC.start.includes('Talk to Lark')&&SC.start.includes('caravan yard'),'the opening sends you to the first person');
ok(E.cleanScript({intro:'x',scenes:[]},ep,true)===null&&E.cleanScript(null,ep).scenes.length===ep.quest.steps.length,'a thin script from the AI is not used; a missing one is written from the episode');
// ---- the narrator: the AI's words when it answers in time, the script's otherwise, always ending with where to go
const s0=ep.quest.steps[0],s1=ep.quest.steps[1];
let said=await E.narrate(ep,{kind:'step',step:s0.id,next:s1},{});
ok(said.from==='script'&&said.line.startsWith('Lark presses')&&said.line.includes('blue tent'),'without the AI the narrator reads the script and the direction: '+said.line);
const nq=[];
said=await E.narrate(ep,{kind:'step',step:s0.id,next:s1},{ask:q=>{nq.push(q);return {line:'You turn the humming shard over in your hand, Andy.'}},player:'Andy, in the caravan yard',recent:['earlier line']});
ok(said.from==='ai'&&said.line.startsWith('You turn the humming shard')&&said.line.includes('blue tent'),'the AI says it in its own words, and the direction is added: '+said.line);
const np=forgeAsk(nq[0]).prompt;
ok(np.includes('Lark presses a shard')&&np.includes('blue tent')&&np.includes('Andy, in the caravan yard')&&np.includes('earlier line'),'the narrator is told the script, the direction, the crawler and what it said lately');
said=await E.narrate(ep,{kind:'stuck',next:s1,last:s0.id},{ask:()=>({line:'Go through the blue tent, friend.'})});
ok(said.from==='ai'&&(said.line.match(/blue tent/g)||[]).length===1,'a direction the AI already gave is not said twice: '+said.line);
const t0=Date.now();said=await E.narrate(ep,{kind:'arrive',next:s0},{ask:()=>new Promise(r=>setTimeout(()=>r({line:'Too late.'}),2000)),wait:150});
ok(said.from==='script'&&said.line.startsWith('Glass flowers sing')&&Date.now()-t0<1500,'a slow AI is not waited for: the script speaks');
said=await E.narrate(ep,{kind:'lost',next:ep.quest.steps.find(x=>x.when.kind==='win')},{ask:()=>({nonsense:1})});
ok(said.from==='script'&&said.line.includes('night is long')&&said.line.includes('fighting pit'),'a bad answer falls back to the script: '+said.line);
said=await E.narrate(ep,{kind:'done',step:ep.quest.steps.at(-1).id,next:null},{});
ok(said.line.includes('quiet pieces')&&said.line.includes('garden sleeps')&&said.line.includes('job board'),'the end: the last scene, the outro and the reward');
ok((await E.narrate(ep,{kind:'stuck',next:s1,last:s0.id},{})).line.startsWith('The hum in the shard'),'when lost, the scene\'s hint and the way to go');

// ---- bad answers: asked again once, then the ready-made piece
const tries={};
ep=await E.makeEpisode('a ghost in the tomb',{ask:q=>{tries[q.task]=(tries[q.task]|0)+1;return {nonsense:true}}});
ok(tries.premise===2&&tries.episode===2&&tries.mob===2&&tries.quest===2&&tries.place===2&&tries.script===2,'each bad answer is asked again once ('+JSON.stringify(tries)+')');
ok(ep.title==='The Restless Tomb'&&Object.values(ep.from).every(v=>v==='preset'),'then the ready-made tomb story');
const quiet={};
await E.makeEpisode('x',{ask:q=>{quiet[q.task]=(quiet[q.task]|0)+1;return null}});
ok(quiet.premise===1&&quiet.episode===1,'no answer at all is not asked again');
const quest=good.quest;good.quest=()=>({name:'Bad',steps:[{text:'Talk to a stranger',when:{kind:'talk',who:'ossi'}},{text:'Go',when:{kind:'visit',where:'ep-place'}}]});
ep=await E.makeEpisode('a singing garden',{ask:ai});good.quest=quest;
ok(ep.from.quest==='preset'&&ep.quest.steps.some(s=>s.when.kind==='win'),'a quest without the fight falls back to the ready-made one');

// ---- the Fabricator: custom props only when it can build them
const offAsks=[];ep=await E.makeEpisode('a singing garden',{ask:q=>{offAsks.push(q);return ai(q)},fabricator:false});
ok(ep.place.fabricate.length===0&&forgeAsk(offAsks.find(q=>q.task==='place')).prompt.includes('not available'),'no Fabricator: no custom props, and the place tool is told');
ep=await E.makeEpisode('a ghost in the tomb',{fabricator:true});
ok(ep.place.fabricate.length===1&&/pedestal|stand|cushion/.test(ep.place.fabricate[0].prompt),'no AI but a Fabricator: the first treasure is put on show ('+ep.place.fabricate[0]?.prompt+')');

// ---- plan mode: the premise and outline first, changed in the player's words, then built
const pasks=[];
let plan=await E.planEpisode('a singing garden',{ask:q=>{pasks.push(q.task);return ai(q)}});
ok(pasks.join()==='premise,episode'&&plan.outline.title==='The Glass Garden'&&plan.premise.sky==='sunset','a plan is the premise and the outline');
good.revise=q=>{const p=JSON.parse(forgeAsk(q).prompt.match(/as JSON: (\{.*?\})\nThe player says/s)?.[1]||'{}');return {premise:{...p.premise,sky:'night'},outline:{...p.outline,title:'The Night Garden'},changed:'It happens at night now.'}};
const changed=await E.revisePlan(plan,'make it happen at night',{ask:ai});
ok(changed&&changed.outline.title==='The Night Garden'&&changed.premise.sky==='night'&&changed.changed==='It happens at night now.','the AI changes the plan as asked');
ok(forgeAsk(asked.at(-1)).prompt.includes('make it happen at night')&&forgeAsk(asked.at(-1)).prompt.includes('The Glass Garden'),'the change is asked with the whole plan');
const quietChange=await E.revisePlan(plan,'make it huge, under a stormy sky',{});
ok(quietChange&&quietChange.premise.sky==='storm'&&quietChange.premise.size==='huge'&&quietChange.outline.title===plan.outline.title,'without the AI, sky and size words still change it');
ok(await E.revisePlan(plan,'give the villain a hat',{})===null,'and other changes need the AI');
ok(E.cleanPlan(JSON.parse(JSON.stringify(changed)))?.outline.title==='The Night Garden'&&E.cleanPlan({v:1})===null,'a plan is saved and checked again');
const basks=[];
ep=await E.makeEpisode('',{ask:q=>{basks.push(q.task);return ai(q)},plan:changed,fabricator:true});
ok(basks[0]==='character'&&!basks.includes('premise')&&!basks.includes('episode'),'building from a plan asks only the steps after it');
ok(ep.title==='The Night Garden'&&ep.place.sky==='night','the plan\'s choices are kept, sky included');

// ---- the episode's things in the libraries and the pit
L.useEpisode(E.episodeLibrary(ep));
ok(L.itemOf(ep.items[0].id)&&L.mobOf(ep.mob.id)&&L.fightOf('episode')&&L.allFights().length===L.PIT_FIGHTS.length+1,'the episode joins the libraries and the pit');
const c=R.newCrawler(mulberry32(3),{job:'brawler'});c.made=true;c.level=2;
const rng=mulberry32(11);let B=R.startBout(c,rng,{fight:'episode'});
ok(B.foes.length===1&&B.foes[0].name==='Glass Moth','a bout against the episode\'s villain');
for(let i=0;i<60&&!B.over;i++)R.boutAction(B,c,'attack',rng);
ok(B.over,'the bout ends ('+B.over+')');
L.useEpisode(null);ok(!L.itemOf(ep.items[0].id)&&!L.fightOf('episode'),'and leaves with it');

// ---- a saved episode is checked again
const saved=JSON.parse(JSON.stringify(ep));
const back=E.cleanEpisode(saved);
ok(back&&back.title===ep.title&&back.npcs.length===ep.npcs.length&&back.quest.steps.length===ep.quest.steps.length&&back.items.length===ep.items.length,'a saved episode comes back whole');
ok(back.script.intro===ep.script.intro&&back.script.scenes.length===ep.script.scenes.length,'its script comes back too');
{const old=JSON.parse(JSON.stringify(ep));delete old.script;const b2=E.cleanEpisode(old);ok(b2&&b2.script.scenes.length===b2.quest.steps.length,'an episode saved before scripts gets one written');}
ok(L.fightOf('episode'),'loading it puts its things back');
const tampered=JSON.parse(JSON.stringify(ep));tampered.mob.hitPoints=999;tampered.npcs[0].story='<script>x</script> hi';
const t=E.cleanEpisode(tampered);ok(t&&t.mob.hitPoints<=20&&!t.npcs[0].story.includes('<'),'an edited save is kept to the same limits');
ok(E.cleanEpisode({v:1})===null&&E.cleanEpisode(null)===null&&E.cleanEpisode({...saved,mob:{name:'x'}})===null,'a broken save is dropped');
L.useEpisode(null);

if(fails.length){console.log('market_episodes_test FAILED');for(const f of fails)console.log(' - '+f);process.exit(1)}
console.log('market_episodes_test ok: '+asked.length+' tool asks checked');
