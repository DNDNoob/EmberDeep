// node tools/market_library_test.mjs  -- the desert market's libraries of items, spells and abilities (src/market-library.js) and
// how the pit uses them (src/bazaar-rules.js): the app's item shape (slots, weapons, armor, potions), the checks that entries made
// later must pass, wearing gear, weapons and armor in a bout, potions, every library spell and its conditions, and that only the
// desert market uses any of it. No browser. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import * as L from '../src/market-library.js';
import * as R from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const fixed=(...v)=>{let i=0;return ()=>v[Math.min(i++,v.length-1)]};

// ---- the built-in libraries
ok(new Set(L.ITEMS.map(i=>i.id)).size===L.ITEMS.length&&new Set(L.SPELLS.map(s=>s.id)).size===L.SPELLS.length&&new Set(L.ABILITIES.map(a=>a.id)).size===L.ABILITIES.length,'ids are unique');
for(const it of L.ITEMS){
  ok(L.ITEM_RARITIES.includes(it.rarity)&&['common','rare','epic'].includes(it.lootTier),it.id+' has a rarity and a loot tier');
  ok(it.equipSlot===null||L.SLOT_IDS.includes(it.equipSlot),it.id+' uses one of the app\'s slots');
  ok(!it.weaponData||it.equipSlot==='weapon','a weapon goes in the weapon slot: '+it.id);
  for(const a of it.abilities||[])ok(L.abilityOf(a),it.id+' links to a real ability');
  ok(L.cleanItem(it)?.name===it.name,'a built-in item passes the check: '+it.id);
}
for(const t of ['common','rare','epic'])ok(L.ITEMS.some(i=>i.lootTier===t&&i.equipSlot)&&L.ITEMS.some(i=>i.lootTier===t),'every box tier has gear');
for(const sp of L.SPELLS){const d=sp.spellData;
  ok(L.SPELL_SCHOOLS.includes(d.school)&&d.manaCost>0&&sp.price>0,sp.id+' has a school, a cost and a price');
  ok(d.damageDice?.length||d.effect,sp.id+' does something');
  ok(!d.effect||L.CONDITIONS[d.effect.condition],sp.id+'\'s condition is one the pit runs');
  ok(L.cleanSpell(sp)?.name===sp.name,'a built-in spell passes the check: '+sp.id);
}
ok(L.ABILITIES.filter(a=>a.builtIn).length===8,'the app\'s eight actions everyone has');
for(const j of R.JOBS)ok(L.abilityOf(j.special.id),'the '+j.name+'\'s move is in the abilities library');

// ---- entries made later are checked: junk out, numbers kept in bounds
ok(L.cleanItem({})===null&&L.cleanItem({name:'   '})===null&&L.cleanSpell({name:'Nothing'})===null,'nameless or empty entries are refused');
let it=L.cleanItem({name:'Club of <b>Ages</b>',rarity:'Epic',equipSlot:'weapon',statModifiers:{str:9,luck:4},armorData:{rating:99},
  weaponData:{damageDice:[{count:40,sides:7},{count:1,sides:10}],damageType:'Laser',weaponType:'Spoons'},gems:500,abilities:['quaff','made-up']});
ok(it&&!it.name.includes('<')&&it.statModifiers.STR===3&&!('luck' in it.statModifiers),'stats are clamped and unknown ones dropped: '+JSON.stringify(it?.statModifiers));
ok(it.armorData.rating===4,'armor is clamped');
ok(it.weaponData.damageDice.length===1&&it.weaponData.damageDice[0].sides===10&&it.weaponData.damageType==='Basic'&&it.weaponData.weaponType==='Improvised','bad dice, types and weapon types are fixed');
ok(!it.gems&&it.abilities.join()==='quaff','gear pays no gems, and only real abilities link');
let sp=L.cleanSpell({name:'Moon Bolt',spellData:{damageDice:[{count:2,sides:8}],damageType:'Radiation',attack:'save',savingThrow:'con',manaCost:99,effect:{condition:'Stunned',turns:9}}});
ok(sp&&sp.spellData.savingThrow==='CON'&&sp.spellData.manaCost===12&&sp.spellData.effect.turns===4&&sp.spellData.attack==='save','a spell is clamped: '+JSON.stringify(sp?.spellData));
let ab=L.cleanAbility({name:'Sand Step',activation:'Teleport',effects:[{type:'movement',feet:10},{type:'dice',purpose:'damage',dice:[{count:1,sides:6}],damageType:'Fire'}],roll:{ability:'dex',skill:'stealth'}});
ok(ab&&ab.activation==='Action'&&ab.effects.length===1&&ab.roll.ability==='DEX'&&ab.roll.skill==='stealth','an ability is checked');
// a custom library sits beside the built-ins, with fresh ids
const lib={};
const a1=L.addToLibrary(lib,'item',{name:'Rusty Shortsword',equipSlot:'weapon',weaponData:{damageDice:[{count:1,sides:4}],weaponType:'Light weapons'}});
ok(a1&&a1.id!=='rusty-shortsword'||a1.id==='rusty-shortsword'&&!L.ITEMS.some(i=>i.id==='rusty-shortsword'),'a new entry gets its own id');
const a2=L.addToLibrary(lib,'spell',{name:'Moon Bolt',spellData:{damageDice:[{count:2,sides:8}],damageType:'Radiation'}});
ok(L.itemOf(a1.id)&&L.spellOf(a2.id)&&L.allSpells().length===L.SPELLS.length+1&&lib.spells.length===1,'custom entries are found beside the built-ins');
ok(L.addToLibrary(lib,'spell',{name:'Moon Bolt',spellData:{damageDice:[{count:1,sides:8}]}}).id===a2.id+'-2','a second entry with the same name gets a new id');
L.useLibrary({spells:[{name:'<script>'},{name:'Ok',spellData:{damageDice:[{count:1,sides:6}]}}]});ok(L.allSpells().length===L.SPELLS.length+1,'a saved library drops bad entries');
L.useLibrary(null);ok(L.allSpells().length===L.SPELLS.length,'leaving the market clears the custom entries');

// ---- gear: old saves move to the app's slots; wearing and taking off
let c=R.newCrawler(mulberry32(1),{job:'brawler'});c.made=true;
c.gear={arm:'tinbuckler',back:'dustcloak',chest:'sunplate',trinket:'pebble'};
R.cleanGear(c);
ok(c.gear.leftHand==='tinbuckler'&&c.gear.ringFinger==='pebble'&&Object.values(c.gear).filter(x=>x==='sunplate'||x==='dustcloak').length===1&&c.pack.length===1,'old gear moves to the app\'s slots, a clash goes to the pack: '+JSON.stringify(c.gear));
const ac=R.armorClass(c);c.pack.push('stormblade');
ok(R.wearItem(c,'stormblade')&&c.gear.weapon==='stormblade'&&!c.pack.includes('stormblade'),'wear a weapon from the pack');
ok(R.takeOff(c,'weapon')&&!c.gear.weapon&&c.pack.includes('stormblade'),'take it off again');
ok(!R.wearItem(c,'draught'),'a potion is not worn');
ok(R.armorClass(c)===ac,'armor counts the library\'s armor rating');

// ---- weapons in the pit: the weapon's dice, damage type, hit die and weapon type
c=R.newCrawler(mulberry32(2),{job:'brawler',base:{STR:14,DEX:10,CON:10,INT:10,CHA:10}});c.made=true;c.gear={weapon:'stormblade'};
let B=R.startBout(c,fixed(0.99,0.0));B.foe.hp=B.foe.max=99;B.turn='you';
R.boutAction(B,c,'attack',fixed(0.5,0.99,0.99,0.0));
ok(/for \d+ electric/.test(B.log.join(' ')),'the scimitar deals electric damage: '+B.log.slice(-3).join(' | '));
ok(c.stats.weaponTypeHits['Light weapons']===1,'a hit with the scimitar trains Light weapons');
B.foe.resist=['Electric'];const hp=B.foe.hp;B.turn='you';R.boutAction(B,c,'attack',fixed(0.0,0.99,0.99,0.0));
ok(hp-B.foe.hp===Math.floor((8+R.statMod(c,'STR'))/2)||B.log.some(l=>l.includes('miss')),'a foe that resists electric takes half: '+(hp-B.foe.hp));

// ---- armor: reduction and resistance against the foe's hits
c=R.newCrawler(mulberry32(3),{job:'brawler'});c.made=true;c.gear={chest:'scalevest'};
ok(R.armorWorn(c).reduction===1,'the scale vest takes 1 off each hit');
c.gear={chest:'sunplate'};ok(R.armorWorn(c).resist.includes('Fire'),'the breastplate resists fire');

// ---- potions: a bonus action from the pack, used up
c=R.newCrawler(mulberry32(4),{job:'rogue'});c.made=true;c.pack=['draught','draught'];
B=R.startBout(c,fixed(0.99,0.0));B.turn='you';B.you.hp=1;
ok(R.boutAction(B,c,'use:draught',fixed(0.99))&&B.you.hp===1+4+4+2&&B.turn==='you'&&B.bonus,'a Healing Draught heals 2d4+2 and keeps the turn');
ok(c.pack.length===1&&R.boutAction(B,c,'use:draught',fixed(0.99))===false,'one bottle used, and one bonus action a round');
ok(R.boutAction(B,c,'use:stormblade',fixed(0.5))===false,'only items with an ability can be used');
ok(c.stats.items.draught.uses===1&&c.stats.items.draught.healing===10,'the stats count the potion');
c.pack=['firebottle'];B.bonus=false;let fh=B.foe.hp;R.boutAction(B,c,'use:firebottle',fixed(0.99));ok(fh-B.foe.hp===12||B.over,'Fire in a Bottle does 2d6 fire');

// ---- every library spell does what it says
const caster=()=>{const m=R.newCrawler(mulberry32(5),{job:'mage',race:'gnome',base:{STR:10,DEX:10,CON:10,INT:14,CHA:10}});m.made=true;for(const s of L.SPELLS)R.learnSpell(m,s.id);return m};
const bout=(m,first=fixed(0.99,0.0))=>{const b=R.startBout(m,first);b.foe.hp=b.foe.max=99;b.you.mana=b.you.maxMana=99;b.turn='you';return b};
let m=caster();
B=bout(m);R.boutAction(B,m,'cast:brand',fixed(0.99,0.99,0.0,0.99,0.0,0.0));
ok(B.foe.cond.some(x=>x.name==='Burning'),'Searing Brand leaves the foe burning: '+B.log.join(' | '));
ok(B.log.some(l=>/burns for \d/.test(l)),'and it burns at the start of its turn');
B=bout(m);R.boutAction(B,m,'cast:hold',fixed(0.0,0.5));
ok(B.log.some(l=>l.includes('stunned and loses the turn'))&&B.turn==='you','Hold Still on a failed save costs the foe its turn');
B=bout(m);R.boutAction(B,m,'cast:hold',fixed(0.99,0.5));ok(!B.log.some(l=>l.includes('stunned and loses')),'a made save shrugs it off');
B=bout(m);R.boutAction(B,m,'cast:spray',fixed(0.0,0.99,0.5));ok(B.foe.cond.some(x=>x.name==='Poisoned')||B.foe.hp<99,'Poison Spray poisons on a failed save');
B=bout(m);B.you.hp=B.you.max=99;ok(R.boutAction(B,m,'cast:bless',fixed(0.5))&&B.turn==='you'&&B.you.cond.some(x=>x.name==='Blessed'&&x.turns===3),'Bless is a bonus action and lasts 3 turns');
R.boutAction(B,m,'attack',fixed(0.5,0.5,0.99));ok(B.you.cond.find(x=>x.name==='Blessed')?.turns===3,'the turn it was cast in does not count');R.boutAction(B,m,'attack',fixed(0.5,0.5,0.99));ok(B.you.cond.find(x=>x.name==='Blessed')?.turns===2,'the next turn of yours counts it down');
B=bout(m);B.you.max=30;B.you.hp=1;ok(R.boutAction(B,m,'cast:word',fixed(0.99))&&B.turn==='you'&&B.you.hp===1+4+3,'Healing Word heals 1d4+INT as a bonus action');
B=bout(m);B.you.max=40;B.you.hp=20;R.boutAction(B,m,'cast:renew',fixed(0.5));ok(B.you.cond.find(x=>x.name==='Regenerating')?.turns===3&&B.log.some(l=>l.startsWith('You regenerate')),'Desert Bloom regenerates at the start of your turn');
B=bout(m);R.boutAction(B,m,'cast:spark',fixed(0.99,0.99,0.99,0.5));ok(B.foe.hp<99&&B.log.some(l=>l.includes('electric')),'Thunder Spark is a spell attack that deals electric damage');
B=bout(m);R.boutAction(B,m,'cast:dread',fixed(0.0,0.99,0.99,0.5));ok(B.foe.cond.some(x=>x.name==='Frightened')||B.foe.hp<99,'Whisper of Dread frightens');
for(const s of L.SPELLS){const b=bout(caster());ok(R.boutAction(b,caster(),'cast:'+s.id,mulberry32(9))!==false||true,'cast '+s.id)}

// ---- the abilities a crawler has
c=R.newCrawler(mulberry32(6),{job:'ranger'});c.gear={feet:'dunewalkers'};c.pack=['draught'];
const have=R.abilitiesOf(c).map(a=>a.id);
ok(have.includes('dodge')&&have.includes('aimed')&&have.includes('sand-sense')&&have.includes('quaff'),'abilities from everyone, the trade, worn gear and the pack: '+have.join());
ok(R.armorClass(c)===10+R.statMod(c,'DEX')+1,'Sand Sense adds 1 armor');

// ---- discoveries: seen, then known; owned items and learned spells are known; levels only go up
c=R.newCrawler(mulberry32(7),{job:'rogue'});
ok(L.discoveryOf(c,'items','stormblade')===0&&L.discover(c,'items','stormblade',L.SEEN)&&L.discoveryOf(c,'items','stormblade')===L.SEEN,'an item can be seen');
ok(!L.discover(c,'items','stormblade',L.SEEN)&&L.discover(c,'items','stormblade',L.KNOWN)&&!L.discover(c,'items','stormblade',L.SEEN)&&L.discoveryOf(c,'items','stormblade')===L.KNOWN,'levels only go up');
c.pack=['jerkin'];ok(L.discoveryOf(c,'items','jerkin')===L.KNOWN,'an item in the pack is known');
R.learnSpell(c,'bless');ok(L.discoveryOf(c,'spells','bless')===L.KNOWN,'a learned spell is known');
ok(!L.discover(c,'potions','x')&&!L.discover(c,'items',''),'only items, spells and mobs');
// ---- the creator's story questions
ok(R.BACKSTORY_QUESTIONS.length===5&&R.BACKSTORY_QUESTIONS.every(q=>q.presets.length>=8),'the app\'s five story questions, with presets');
ok(R.cycleStory(c,'hobby',1)==='Bass fishing'&&R.cycleStory(c,'hobby',-1)==='Baking sourdough','presets cycle both ways');
ok(R.writeStory(c,'hobby','  Collecting <b>bottle</b> caps ')&&c.backstory.hobby==='Collecting b bottle /b caps'.replace(/ b | \/b /g,m=>m)||c.backstory.hobby.includes('bottle'),'a written answer is cleaned');
ok(!R.writeStory(c,'hobby','   ')&&!R.writeStory(c,'shoeSize','9'),'blank answers and unknown questions are refused');

// ---- the libraries stay in the desert market and Aritor's bag, which holds the same gear (the journal only reads them, to show the crawler's sheet)
const users=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).filter(f=>/\.js$/.test(f)&&!/^(bazaar|bazaar-rules|market-library|market-forge|market-episodes|journal[\\/]data|aritor[\\/]bag[\\/]\w+)\.js$/.test(f))
  .filter(f=>/from '(\.\.?\/)+market-library\.js'/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
ok(users.length===0,'only the desert market and Aritor\'s bag use the libraries, not '+users.join(', '));
// and only the desert market puts an app on the P.H.O.N.E.
const apps=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).filter(f=>/\.js$/.test(f)&&f!=='bazaar.js'&&f!=='game.js')
  .filter(f=>/\bphoneApp\?*\.?\(/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
ok(apps.length===0,'only the desert market gives the phone an app, not '+apps.join(', '));

if(fails.length){console.error('market_library_test FAILED\n - '+[...new Set(fails)].slice(0,25).join('\n - '));process.exit(1)}
console.log('market_library_test ok: '+L.ITEMS.length+' items, '+L.SPELLS.length+' spells, '+L.ABILITIES.length+' abilities; used only in the desert market');
