// node tools/market_upgrades_test.mjs  -- item and spell upgrades in the desert market, from the DnD app (src/market-forge.js and their
// use in src/bazaar-rules.js): upgrade XP from use, milestones, the Dungeon AI's trees checked against the effect menu and the power
// limits (a bad answer retried once, then the presets), picking a tree and claiming its steps, the upgraded copy in the pit (dice,
// on-hit effects, new moves, costs) and cursed drawbacks. Also checks the /forge prompt comes from src/ai/forge-tasks.json. No browser.
import * as F from '../src/market-forge.js';
import * as R from '../src/bazaar-rules.js';
import * as L from '../src/market-library.js';
import {forgeAsk} from '../src/ai/brain-prompts.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const fixed=(...v)=>{let i=0;return ()=>v[Math.min(i++,v.length-1)]};

// ---- what can be upgraded, and its XP
ok(F.upgradeKind(L.itemOf('stormblade'))==='weapon'&&F.upgradeKind(L.itemOf('scalevest'))==='armor'&&F.upgradeKind(L.itemOf('scarab'))==='gear'&&F.upgradeKind(L.itemOf('draught'))==='none'&&F.upgradeKind(L.spellOf('missile'))==='spell','the app\'s kinds');
let c=R.newCrawler(mulberry32(1),{job:'brawler'});c.made=true;c.gear={weapon:'stormblade'};
c.stats={items:{stormblade:{damage:30,kills:2}}};
ok(F.upgradeXp(c,'item:stormblade')===50&&F.tierOf(50)===1&&F.upgradeProgress(c,'item:stormblade').ready,'30 damage and 2 kills is 50 XP, the first milestone');
c.spells={missile:4};c.stats.spells={missile:{damage:10}};ok(F.upgradeXp(c,'spell:missile')===30,'a spell: 5 a cast and 1 a damage');
ok(F.upgradeNext(c,'item:stormblade')==='meditate','a milestone asks the Dungeon AI');

// ---- the presets and the checks
for(const k of ['weapon','armor','gear','spell'])ok(!F.checkTrees({trees:F.PRESETS[k]},k,1).error,'the '+k+' presets pass the checks: '+F.checkTrees({trees:F.PRESETS[k]},k,1).error);
const bad=(trees,kind='weapon',tier=1)=>F.checkTrees({trees},kind,tier).error||'';
const step=(effects,drawback)=>({name:'Step',effects,...(drawback?{drawback}:{})});
const tree=(...steps)=>({name:'Tree',steps});
const ok3=step([{type:'stat',mods:{STR:1}}]);
ok(/2 or 3 trees/.test(F.checkTrees({},'weapon',1).error||''),'the reply needs trees');
ok(/exactly 3 steps/.test(bad([tree(ok3),tree(ok3,ok3,ok3)])),'a tree needs three steps');
ok(/over the limit/.test(bad([tree(step([{type:'dice',target:'damage',step:2}]),ok3,ok3),tree(ok3,ok3,ok3)])),'a dice step of 2 is over the tier 1 limit');
ok(/at most 1/.test(bad([tree(step([{type:'stat',mods:{STR:1}}],{type:'locked'}),ok3,ok3),tree(step([{type:'stat',mods:{STR:1}}],{type:'locked'}),ok3,ok3)])),'one cursed step across all trees');
ok(/don't work on armors/.test(bad([tree(step([{type:'dice',target:'damage',step:1}]),ok3,ok3),tree(ok3,ok3,ok3)],'armor')),'armor can\'t take dice effects');
ok(/must be positive/.test(bad([tree(step([{type:'stat',mods:{STR:-1}}]),ok3,ok3),tree(ok3,ok3,ok3)])),'penalties go in drawbacks');
ok(/unknown condition/.test(bad([tree(step([{type:'onHit',chance:10,condition:'Exploded'}]),ok3,ok3),tree(ok3,ok3,ok3)])),'only conditions the pit runs');
ok(/whole numbers/.test(bad([tree(step([{type:'stat',mods:{STR:1.5}}]),ok3,ok3),tree(ok3,ok3,ok3)])),'whole numbers only');
ok(/at will/.test(bad([tree(step([{type:'action',name:'Zap',uses:'atWill',damage:{count:1,sides:6}}]),ok3,ok3),tree(ok3,ok3,ok3)])),'a damaging move is not at will');
const named=F.checkTrees({trees:[{name:'<b>Hi</b>',steps:[ok3,ok3,ok3]},tree(ok3,ok3,ok3)]},'weapon',1);ok(named.trees&&!named.trees[0].name.includes('<'),'names are cleaned');

// ---- meditating: the AI's answer checked, one retry with the problems, then the presets
let asks=[];
let r=await F.meditate(c,'item:stormblade',q=>{asks.push(q);return asks.length===1?{trees:[]}:{trees:F.PRESETS.weapon.slice(0,2)}});
ok(r.from==='ai'&&r.trees.length===2&&asks.length===2&&/refused/.test(asks[1].existing),'a bad answer is retried once with what was wrong');
ok(asks[0].task==='upgrade'&&asks[0].kind==='weapon'&&asks[0].tier==='1'&&JSON.parse(asks[0].item).name==='Stormglass Scimitar'&&JSON.parse(asks[0].profile).crawler,'the ask names the task, the item and how the crawler plays');
r=await F.meditate(c,'item:stormblade',()=>null);ok(r.from==='preset'&&r.trees.length===3,'no answer: the presets');
r=await F.meditate(c,'item:stormblade',()=>({trees:'junk'}));ok(r.from==='preset','two bad answers: the presets');
// the prompt the AI helper and the browser build, from forge-tasks.json
const fa=forgeAsk(asks[0]);ok(fa&&fa.prompt.includes('Stormglass Scimitar')&&fa.prompt.includes('upgrade tier 1')&&!fa.prompt.includes('<<')&&fa.schema.properties.trees,'the /forge prompt is filled in');
ok(forgeAsk({task:'_about'})===null&&forgeAsk({task:'nope'})===null&&forgeAsk({task:'constructor'})===null,'only real forge tasks');

// ---- picking and claiming
F.offerTrees(c,'item:stormblade',F.PRESETS.weapon);
ok(F.upgradeNext(c,'item:stormblade')==='pick'&&F.claimStep(c,'item:stormblade')===null,'pick a tree before claiming');
ok(F.pickTree(c,'item:stormblade',0)&&!F.pickTree(c,'item:stormblade',1),'one tree is picked');
ok(F.claimStep(c,'item:stormblade')?.name==='Heavier Head'&&F.claimStep(c,'item:stormblade')===null,'one step per milestone');
let w=R.gearOf(c,'stormblade');
ok(w.weaponData.damageDice[0].sides===10&&L.itemOf('stormblade').weaponData.damageDice[0].sides===8,'the step moved the crawler\'s copy up a die size, not the library\'s');
c.stats.items.stormblade.damage=130;ok(F.claimStep(c,'item:stormblade')?.name==='Back Muscles'&&R.gearOf(c,'stormblade').statModifiers.STR===3,'tier 2: +1 STR on top of the +2');
c.stats.items.stormblade.damage=280;ok(F.claimStep(c,'item:stormblade')?.name==='Crushing Blow','tier 3: the new move');
ok(R.gearOf(c,'stormblade').actions?.[0]?.name==='Crushing Blow'&&R.abilitiesOf(c).some(a=>a.name==='Crushing Blow'),'the move shows with the abilities');
ok(c.upgrades['item:stormblade'].trees===null&&F.upgradeNext(c,'item:stormblade')===null,'a finished tree waits for the next milestone');

// ---- the upgraded weapon in the pit
let B=R.startBout(c,fixed(0.99,0.0));B.turn='you';for(const f of B.foes)f.hp=f.max=99;B.you.hp=B.you.max=99;
ok(R.boutAction(B,c,'move:0',fixed(0.6,0.99,0.5))&&B.foes[0].hp<99,'Crushing Blow strikes: '+B.log.slice(-3).join(' | '));
B.turn='you';ok(R.boutAction(B,c,'move:0',mulberry32(2))===false,'once a bout');
// on-hit effects and costs
c=R.newCrawler(mulberry32(3),{job:'brawler'});c.made=true;c.gear={weapon:'shortsword'};
c.upgrades={'item:shortsword':{steps:[{name:'Ember Kiss',effects:[{type:'onHit',chance:50,condition:'Burning',turns:1}]},{name:'Hungry',effects:[{type:'dice',target:'damage',step:2}],drawback:{type:'cost',hp:1}}],at:0,trees:null,pick:null}};
w=R.gearOf(c,'shortsword');ok(w.weaponData.damageDice[0].sides===10&&w.cost.hp===1&&w.onHit.length===1,'two steps applied');
B=R.startBout(c,fixed(0.99,0.0));B.turn='you';for(const f of B.foes)f.hp=f.max=99;B.you.hp=B.you.max=50;
R.boutAction(B,c,'attack',fixed(0.99,0.5,0.0,0.1));
ok(B.log.some(l=>l.includes('takes 1 HP from you')),'the cursed cost takes HP each swing');
ok(B.foes[0].cond.some(x=>x.name==='Burning')||B.log.some(l=>l.includes('is burning')),'the on-hit effect can set the foe burning: '+B.log.join(' | '));
// cursed drawbacks: locked and destroyed
c.gear={chest:'jerkin'};c.upgrades={'item:jerkin':{steps:[{name:'Clingy',effects:[{type:'defense',armorRating:2}],drawback:{type:'locked'}}],at:0}};
ok(R.armorClass(c)===10+R.statMod(c,'DEX')+3&&R.takeOff(c,'chest')===false&&c.gear.chest==='jerkin','a locked piece stays on, with its armor');
c.pack=['scalevest'];ok(!R.wearItem(c,'scalevest'),'and nothing replaces it');
c.gear={feet:'sandals'};c.upgrades={'item:sandals':{steps:[{name:'Brittle',effects:[{type:'stat',mods:{DEX:1}}],drawback:{type:'destroyOnUnequip'}}],at:0}};
ok(R.takeOff(c,'feet')==='destroyed'&&!c.pack.includes('sandals')&&!c.gear.feet,'a destroyOnUnequip piece is lost when taken off');
// armor counts what it soaks
c=R.newCrawler(mulberry32(4),{job:'brawler'});c.made=true;c.gear={chest:'scalevest'};
for(let s=0;s<30;s++){const b=R.startBout(c,mulberry32(50+s));b.you.hp=b.you.max=999;for(let n=0;n<6&&!b.over;n++)if(b.turn==='you')R.boutAction(b,c,'dodge',mulberry32(60+s+n))}
ok((c.stats.items?.scalevest?.damageAbsorbed|0)>0&&F.upgradeXp(c,'item:scalevest')===c.stats.items.scalevest.damageAbsorbed,'armor earns XP from the damage it soaks ('+(c.stats.items?.scalevest?.damageAbsorbed|0)+')');
// an upgraded spell
const m=R.newCrawler(mulberry32(5),{job:'mage',race:'gnome',base:{STR:10,DEX:10,CON:10,INT:14,CHA:10}});m.made=true;R.learnSpell(m,'missile');
m.upgrades={'spell:missile':{steps:[{name:'Bigger Bang',effects:[{type:'dice',target:'damage',addDie:{count:1,sides:4}}]},{name:'Hotter',effects:[{type:'property',damageType:'Fire'}]},{name:'Blood',effects:[{type:'dice',target:'damage',step:1}],drawback:{type:'cost',hp:2}}],at:0}};
const sp=R.spellFor(m,'missile');ok(sp.spellData.damageDice[0].count===4&&sp.spellData.damageDice[0].sides===6&&sp.spellData.damageType==='Fire'&&sp.cost.hp===2,'the spell\'s copy: 4d6 fire, 2 HP a cast');
B=R.startBout(m,fixed(0.99,0.0));B.turn='you';for(const f of B.foes)f.hp=f.max=99;B.you.hp=B.you.max=30;B.you.mana=99;
R.boutAction(B,m,'cast:missile',fixed(0.0,0.0,0.0,0.0,0.5));ok(B.foes[0].hp===99-(4+3)&&B.you.hp<=28,'the upgraded Magic Missile: 4 dice + 3, and its HP cost: '+B.log.slice(-3).join(' | '));
L.useLibrary(null);

if(fails.length){console.error('market_upgrades_test FAILED\n - '+[...new Set(fails)].join('\n - '));process.exit(1)}
console.log('market_upgrades_test ok: presets for every kind pass the checks; meditate, pick, claim, and the upgraded copies work in the pit');
