// node tools/bazaar_rules_test.mjs  -- the desert market's rules (src/bazaar-rules.js) in node, with fixed dice. No browser.
// Covers the spells from Vernon's Library: learning a tome once, mana, the mastery discount (as in the DnD app's Casting & Mastery
// page, floored at 1 here), and casting in a pit bout (damage, a Dexterity save for half, healing, Shield's armor and its bonus action).
// Run by tools/room_check.mjs.
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const R=await import(pathToFileURL(resolve(root,'src/bazaar-rules.js')).href);
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
// dice that return the given values in turn (each a 0..1 number), then repeat the last
const fixed=(...v)=>{let i=0;return ()=>v[Math.min(i++,v.length-1)]};
const mid=()=>0.5;

const mage=R.newCrawler(mid,{name:'Test',race:'gnome',job:'mage',base:{STR:10,DEX:10,CON:10,INT:14,CHA:10}});
const brute=R.newCrawler(mid,{name:'Brute',race:'human',job:'brawler',base:{STR:14,DEX:10,CON:12,INT:8,CHA:10}});
ok(R.statMod(mage,'INT')===3,'gnome INT 14+2 should be +3');
ok(R.maxMana(mage)===6+0+6+4,'level 1 mage with INT +3 has 16 mana, got '+R.maxMana(mage));
ok(R.maxMana(brute)===6,'a brawler with no INT bonus has 6 mana, got '+R.maxMana(brute));
mage.level=3;ok(R.maxMana(mage)===20,'two levels add 4 mana');mage.level=1;

// learning
ok(R.learnSpell(mage,'missile')===true,'learn magic missile');
ok(R.learnSpell(mage,'missile')===false,'a spell cannot be learned twice');
ok(R.learnSpell(mage,'nope')===false,'an unknown spell is not learned');
ok(R.knowsSpell(mage,'missile')&&!R.knowsSpell(mage,'shield'),'knowsSpell');
ok(R.knowsSpell(R.newCrawler(mid),'missile')===false,'a new crawler knows no spells');

// mastery: 10, 30, 60, 100 casts, each level ceil(5%) of the base off, never below 1
ok(R.manaCost(mage,'missile')===6,'base cost 6');
for(let i=0;i<9;i++)R.castSpell(mage,'missile');
ok(R.masteryOf(mage,'missile')===0&&R.castsToNext(mage,'missile')===1,'nine casts: no mastery yet, one to go');
ok(R.castSpell(mage,'missile')===true,'the tenth cast reaches mastery 1');
ok(R.manaCost(mage,'missile')===5,'mastery 1 takes 1 off a cost of 6, got '+R.manaCost(mage,'missile'));
mage.spells.missile=100;ok(R.masteryOf(mage,'missile')===4&&R.manaCost(mage,'missile')===2&&R.castsToNext(mage,'missile')===0,'mastery 4 at 100 casts');
R.learnSpell(mage,'shield');mage.spells.shield=100;ok(R.manaCost(mage,'shield')===1,'a cost never drops below 1');
mage.spells.missile=0;mage.spells.shield=0;

// a bout: Magic Missile always lands, uses mana and ends the turn
let B=R.startBout(mage,fixed(0.99,0.0));   // you win initiative
ok(B.turn==='you'&&B.you.mana===16,'the bout starts with full mana');
const hp0=B.foe.hp;
ok(R.boutAction(B,mage,'cast:missile',fixed(0,0,0, 0.0))===true,'cast magic missile');
ok(B.foe.hp===hp0-(3+3),'three darts at 1 each +3 = 6, foe at '+B.foe.hp);
ok(B.you.mana===10&&mage.spells.missile===1,'mana spent and the cast counted');
ok(B.turn==='you'&&B.round===2,'the foe took its turn');
// not enough mana
B.you.mana=2;ok(R.boutAction(B,mage,'cast:missile',mid)===false,'cannot cast without the mana');
ok(R.boutAction(B,mage,'cast:burning',mid)===false,'cannot cast a spell you do not know');

// Shield is a bonus action: the turn stays yours, once a round, and it adds 5 armor to the next swing
B=R.startBout(mage,fixed(0.99,0.0));
ok(R.boutAction(B,mage,'cast:shield',mid)===true&&B.turn==='you'&&B.shield,'shield keeps your turn');
ok(R.boutAction(B,mage,'cast:shield',mid)===false,'only one bonus spell a round');
// foe rolls 10 (0.45 -> 10): +hit 2 = 12 against AC 9+5 = 14 -> miss; without shield it would hit
B.you.ac=9;R.boutAction(B,mage,'dodge',fixed(0.45));
ok(B.you.hp===B.you.max,'the shield turned the swing aside: '+B.log.slice(-1));
ok(!B.shield&&!B.bonus,'the shield and the bonus action reset after the swing');

// Burning Hands: half on a save
R.learnSpell(mage,'burning');
B=R.startBout(mage,fixed(0.99,0.0));
let h=B.foe.hp;
// save d20 -> 20 (0.99) beats DC 13; 3d6 at 6 each (0.99) = 18 -> 9
R.boutAction(B,mage,'cast:burning',fixed(0.99,0.99,0.99,0.99,0.0));
ok(h-B.foe.hp===9,'a made save halves 18 to 9, took '+(h-B.foe.hp));
ok(R.spellDc(mage)===13,'DC is 8 + 2 + INT');
B=R.startBout(mage,fixed(0.99,0.0));B.foe.hp=B.foe.max=50;h=B.foe.hp;
R.boutAction(B,mage,'cast:burning',fixed(0.0,0.99,0.99,0.99,0.0));
ok(h-B.foe.hp===18,'a failed save takes it all');

// Cure Wounds heals, capped at max
R.learnSpell(mage,'cure');
B=R.startBout(mage,fixed(0.99,0.0));B.you.max=30;B.you.hp=1;
R.boutAction(B,mage,'cast:cure',fixed(0.99,0.0));
ok(B.you.hp===1+8+3,'cure wounds heals 1d8 + INT (8+3), at '+B.you.hp);
B.you.hp=B.you.max;B.turn='you';R.boutAction(B,mage,'cast:cure',fixed(0.99,0.0));
ok(B.you.hp<=B.you.max,'healing never goes above max');

// the old actions still work, and a saved crawler from before spells (no spells field) is fine
const old=R.newCrawler(mid,{job:'rogue'});delete old.spells;
B=R.startBout(old,mid);ok(R.boutAction(B,old,'attack',mid)||B.turn==='foe','attack still works');
ok(R.manaCost(old,'missile')===6&&!R.knowsSpell(old,'missile'),'an old save knows no spells');
ok(R.learnSpell(old,'missile')&&old.spells.missile===0,'an old save can learn one');

// every quest is on the board and every persona has its fallback lines
// boxes: the haggled coins off, then standing, never under the floor
{const price=(d,f)=>R.BOXES.map(b=>R.boxPrice(b,d,f).cost).join();
  ok(price(0,1)==='1,3,6,12','list prices');ok(price(3,1)==='1,2,5,10','haggled, down to the floor: '+price(3,1));
  ok(price(3,0.8)==='1,2,5,10'&&price(0,0.8)==='1,2,5,10','standing does not take them under it either');}
// the ten minutes between haggles, whatever the clock does
{const T=600000,now=1e12;ok(!R.waitLeft(undefined,now,T)&&R.waitLeft(now,now,T)===T&&R.waitLeft(now-T/2,now,T)===T/2&&!R.waitLeft(now-T,now,T),'ten minutes');
  ok(R.waitLeft(now+1000,now,T)===T&&!R.waitLeft(now+9*T,now,T),'a clock turned back frees nothing, and locks nothing for good');}
for(const q of R.QUESTS)ok(q.id&&q.name&&q.desc&&q.gems>0&&q.xp>0,'quest '+q.id+' complete');
for(const [id,P] of Object.entries(R.PERSONAS))for(const t of ['self','market','others','unheard'])ok(P.topics?.[t]?.length,'persona '+id+' has '+t+' lines');
ok(R.PERSONAS.vernon&&R.npcAsk(mage,'vernon',{topic:'self'})?.speaker==='bazaar_vernon','Vernon talks through the local AI as bazaar_vernon');

if(fails.length){console.error('bazaar_rules_test FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log('bazaar_rules_test ok: '+R.SPELLS.length+' spells, '+R.QUESTS.length+' quests, '+Object.keys(R.PERSONAS).length+' people to talk to');
