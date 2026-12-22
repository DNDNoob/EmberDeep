// node tools/market_stats_test.mjs  -- the desert market's background stat tracking (src/market-stats.js and the counting in
// src/bazaar-rules.js), ported from Andrew's DnD app. No browser. Checks the counters, moments, near death and knock-outs, feet
// walked, that every pit bout's numbers add up (damage, healing, rounds, final blows), haggles, quests, level ups, gear swaps,
// the app's play style rules, the AI profile, and that only the desert market uses any of it. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import * as T from '../src/market-stats.js';
import * as R from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

// ---- counters
let c={};
T.bump(c,'npcLines');T.bump(c,'npcLines',2);T.bump(c,'npcLines',0);T.bump(c,'npcLines',NaN);
ok(c.stats.npcLines===3,'bump adds, and ignores 0 and bad numbers');
T.bumpIn(c,'killsByMob','Gravel');T.bumpIn(c,'killsByMob','Gravel');ok(c.stats.killsByMob.Gravel===2,'map counters add up');
T.bumpSource(c,'attacks','attack','Attack','biggestHit',7);T.bumpSource(c,'attacks','attack','Attack','biggestHit',4);
ok(c.stats.attacks.attack.biggestHit===7&&c.stats.attacks.attack.name==='Attack','the biggest hit keeps the biggest');
c.stats='junk';T.bump(c,'x');ok(c.stats.x===1,'a broken stats record starts over');

// ---- moments: newest first, at most ten, trimmed
c={};for(let i=1;i<=12;i++)T.addMoment(c,'Moment '+i,i);
ok(c.stats.moments.length===T.MOMENTS_MAX&&c.stats.moments[0].text==='Moment 12'&&c.stats.moments[9].text==='Moment 3','ten moments, newest first');
T.addMoment(c,'x'.repeat(300));ok(c.stats.moments[0].text.length===T.MOMENT_CHARS,'a moment is cut to 120 characters');
T.addMoment(c,'   ');ok(c.stats.moments[0].text.length===T.MOMENT_CHARS,'an empty moment is dropped');

// ---- HP lost: near death below a tenth of max, a knock-out at 0
c={};
T.hpLost(c,{before:20,after:15,max:20,by:'Gravel'});ok(c.stats.damageTaken===5&&!c.stats.lowHealthCount,'HP lost is counted');
T.hpLost(c,{before:15,after:1,max:20,by:'Gravel'});ok(c.stats.lowHealthCount===1,'dropping below a tenth of max is Near Death');
T.hpLost(c,{before:1,after:0,max:20,by:'Gravel'});ok(c.stats.zeroHPDrops===1&&c.stats.lowHealthCount===1&&c.stats.moments[0].text==='Knocked to 0 HP by Gravel','a knock-out, and no second Near Death');

// ---- feet walked
c={};T.walked(c,1);T.walked(c,10);T.walked(c,-1);ok(Math.abs(c.stats.feetMoved-3.28084)<1e-9,'meters become feet; a jump is not a walk');

// ---- d20s: every roll the crawler makes, with disadvantage and gear that boosts it
const rng=mulberry32(5);
c=R.newCrawler(rng,{name:'Ash',job:'rogue'});c.made=true;c.gear={feet:'sandals'};
ok(c.stats&&typeof c.stats==='object','a new crawler starts with a stats record');
for(let i=0;i<5;i++)R.d20(rng,c,'DEX');
ok(c.stats.d20Rolls===5&&c.stats.rollsByAbility.dex===5,'d20s are counted by stat');
ok(c.stats.items.sandals.boostedRolls===5,'Sand-Worn Sandals boost every Dexterity roll');
ok(c.stats.d20Total>=5&&c.stats.d20Total<=100,'the d20 total adds up');
c.points={STR:0,DEX:4,CON:2,INT:2,CHA:2};c.base=R.baseFromPoints(c.points);c.race=R.RACES.find(x=>!(x.bonus.STR>0)).id;c.gear={};
const was=c.stats.disadvantageRolls|0;ok(R.disadvantage(c,'STR'),'a stat with no points has disadvantage');R.d20(rng,c,'STR');
ok(c.stats.disadvantageRolls===was+1,'a roll with no points in the stat counts as disadvantage');

// ---- pit bouts: the numbers of every bout add up, for every trade
let won=0,lost=0,yielded=0,crits=0;
for(let seed=1;seed<=240;seed++){
  const r=mulberry32(seed),job=R.JOBS[seed%R.JOBS.length].id;
  const k=R.newCrawler(r,{name:'K',job});k.made=true;k.level=1+seed%4;
  if(seed%3===0){R.learnSpell(k,'cure');R.learnSpell(k,'shield');R.learnSpell(k,'missile')}
  if(seed%5===0)k.gear={arm:'tinbuckler',chest:'sunplate'};
  const B=R.startBout(k,r);
  for(let n=0;n<60&&!B.over;n++){
    if(B.turn!=='you')break;
    const opts=['attack','special','dodge','cast:cure','cast:shield','cast:missile'];
    const a=n===2&&seed%7===0?'yield':opts[Math.floor(r()*opts.length)];
    if(!R.boutAction(B,k,a,r))R.boutAction(B,k,'attack',r);
  }
  if(!B.over){R.boutAction(B,k,'yield',r)}
  const s=k.stats;
  const srcDamage=['attacks','spells'].flatMap(g=>Object.values(s[g]||{})).reduce((a,x)=>a+(x.damage|0),0);
  const srcHeal=['attacks','spells'].flatMap(g=>Object.values(s[g]||{})).reduce((a,x)=>a+(x.healing|0),0);
  ok((s.damageDealt|0)===B.foe.max-B.foe.hp,'seed '+seed+': damage dealt matches the foe\'s lost HP');
  ok(srcDamage===(s.damageDealt|0),'seed '+seed+': damage per move adds up to damage dealt');
  ok((s.damageTaken|0)-(s.healingReceived|0)===B.you.max-B.you.hp,'seed '+seed+': HP lost less healing matches your HP');
  ok(srcHeal===(s.healingDone|0)&&(s.healingDone|0)===(s.healingReceived|0),'seed '+seed+': healing adds up');
  ok(s.combatsFought===1&&s.roundsFought===B.round,'seed '+seed+': one bout, its rounds counted');
  ok((s.combatsSurvived|0)===(B.over==='lost'?0:1),'seed '+seed+': surviving means still standing at the end');
  ok((s.d20Rolls|0)>=1,'seed '+seed+': initiative is a d20');
  if(B.over==='won'){won++;ok(s.killingBlows===1&&s.combatEndingBlows===1&&s.killsByMob.Gravel===1&&/^Landed the final blow on Gravel with /.test(s.moments[0].text),'seed '+seed+': a win is a final blow')}
  else{ok(!s.killingBlows,'seed '+seed+': no final blow without a win')}
  if(B.over==='lost'){lost++;ok(s.zeroHPDrops===1,'seed '+seed+': a loss is a knock-out')}
  if(B.over==='yielded')yielded++;
  if(s.nat20s)crits++;
  ok(Object.values(s.spells||{}).every(x=>x.uses>=1),'seed '+seed+': every spell counted was cast');
  for(const [id,x] of Object.entries(s.spells||{}))ok((x.uses|0)===(k.spells[id]|0),'seed '+seed+': '+id+' casts match its mastery count');
}
ok(won>20&&lost>20&&yielded>0&&crits>10,'bouts end every way ('+won+' won, '+lost+' lost, '+yielded+' yielded, '+crits+' with a natural 20)');

// shield and armor turning swings aside
let shieldSaves=0,gearSaves=0;
for(let seed=1;seed<=300;seed++){
  const r=mulberry32(1000+seed),k=R.newCrawler(r,{job:'mage'});k.made=true;R.learnSpell(k,'shield');k.gear={chest:'sunplate'};
  const B=R.startBout(k,r);
  for(let n=0;n<30&&!B.over&&B.turn==='you';n++){if(!B.bonus&&B.you.mana>=3)R.boutAction(B,k,'cast:shield',r);R.boutAction(B,k,'dodge',r)}
  shieldSaves+=k.stats.spells?.shield?.hitsDeflected|0;gearSaves+=k.stats.items?.sunplate?.hitsDeflected|0;
}
ok(shieldSaves>0&&gearSaves>0,'Shield and armor gear count the swings they turn aside ('+shieldSaves+', '+gearSaves+')');

// ---- haggles, quests, level ups, gear swaps
c=R.newCrawler(mulberry32(9),{job:'bard'});c.made=true;
for(let i=0;i<30;i++)R.talk(c,'ossi','haggle',mulberry32(i));
ok(c.stats.haggles===30&&(c.stats.haggleWins|0)===(c.stats.checksPassed|0)&&(c.stats.checksPassed|0)+(c.stats.checksFailed|0)===30,'haggles are checks, won or lost');
ok(c.stats.noncombatRolls===30&&c.stats.d20Rolls===30&&c.stats.rollsByAbility.cha===30,'a haggle is a Charisma roll');
ok(c.stats.haggleWins>0&&c.stats.moments.some(m=>m.text==='Talked Ossi Dunewalk into a better price'),'a won haggle is a moment');
R.talk(c,'teb','chat',mulberry32(1));R.talk(c,'teb','secret',mulberry32(1));ok(c.stats.npcLines===2,'chatting and asking for a secret are lines to people');
R.takeQuest(c,'lamp');R.completeQuest(c,'lamp');R.payQuest(c,'lamp');
ok(c.stats.questsFinished===1&&c.stats.moments.some(m=>m.text==='Finished the quest Teb\'s Brass Lamp'),'a paid quest is counted and a moment');
c.xp=0;c.level=1;R.gainXp(c,350);ok(c.stats.moments.some(m=>m.text==='Reached level 3')&&c.stats.moments.some(m=>m.text==='Reached level 2'),'each level up is a moment');
const swaps=c.stats.gearSwaps|0;R.stowItem(c,'pebble');R.stowItem(c,'pebble');R.stowItem(c,'djinnlamp');
ok(c.stats.gearSwaps===swaps+2,'putting gear on is a gear swap; a worse copy goes in the pack');

// ---- tiles
c={spells:{missile:3,cure:2},stats:{itemsBought:2,lootBoxesByTier:{dirt:1,gold:2},feetMoved:12.7}};
ok(T.tileValue(c,'spellCasts')===5&&T.tileValue(c,'merchantTrades')===5&&T.tileValue(c,'feetMoved')===12,'tiles: spells cast, trades, whole feet');
ok(T.TILES.length===10,'ten of the app\'s fourteen tiles can move in the market');

// ---- play style: the app's rules
const P=(stats,extra={})=>({stats,...extra});
ok(T.playStyleTags(P({d20Rolls:10,d20Total:125})).includes('Lucky'),'Lucky averages 12 or more on 10 rolls');
ok(T.playStyleTags(P({d20Rolls:10,d20Total:85})).includes('Cursed'),'Cursed averages 9 or less');
ok(!T.playStyleTags(P({d20Rolls:9,d20Total:180})).includes('Lucky'),'Lucky needs 10 rolls');
ok(T.playStyleTags(P({healingDone:10,damageDealt:30})).includes('Healer'),'Healer heals over a quarter of their damage');
ok(T.playStyleTags(P({gemsEarned:20,gemsSpent:2})).includes('Hoarder')&&T.playStyleTags(P({gemsEarned:20,gemsSpent:18})).includes('Spender'),'Hoarder and Spender');
ok(!T.playStyleTags(P({gemsEarned:10,gemsSpent:0})).includes('Hoarder'),'Hoarder needs 20 gems earned');
ok(T.playStyleTags(P({attacks:{aimed:{uses:6},attack:{uses:4}}}),[],['aimed']).includes('Sharpshooter'),'Sharpshooter: over half the attacks ranged');
const me=P({damageDealt:100,killingBlows:3}),you=P({damageDealt:40,killingBlows:1});
ok(!T.playStyleTags(me).includes('Striker'),'alone, nobody stands out from the party');
ok(T.playStyleTags(me,[me,you]).includes('Striker')&&T.playStyleTags(me,[me,you]).includes('Finisher'),'with a party, Striker and Finisher');
ok(Object.keys(T.PLAY_STYLE_RULES).length===14,'the app\'s fourteen play style tags');

// ---- the AI profile: only non-zero values
const pr=T.playStyleProfile(P({d20Rolls:10,d20Total:125,damageDealt:12,nat20s:1,killsByMob:{Gravel:2},moments:[{at:1,text:'Did a thing'}],spells:{missile:{name:'Magic Missile',uses:3,damage:30}}}),{sourceId:'missile',crawler:{name:'Ash',level:2}});
ok(pr.style.tags.join()==='Lucky'&&pr.style.averageD20===12.5&&pr.combat.mostKilled[0]==='Gravel'&&pr.item.damage===30&&pr.moments[0]==='Did a thing'&&pr.crawler.name==='Ash','the profile');
ok(!('social' in pr)&&!('economy' in pr),'empty parts of the profile are left out');
ok(T.sourceLine({uses:3,hits:2,damage:20,biggestHit:12,kills:1},'spells')==='3 casts · 2 hits · 20 dmg · 1 kills · best hit 12','a move\'s line, as the app writes it');

// ---- the stats stay in the desert market for now: nothing outside it reads market-stats.js
const users=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).filter(f=>/\.js$/.test(f)&&!/^(bazaar|bazaar-rules|market-stats|market-skills|market-forge)\.js$/.test(f))
  .filter(f=>/from '(\.\.?\/)+market-stats\.js'/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
ok(users.length===0,'only the desert market uses the stats, not '+users.join(', '));

if(fails.length){console.error('market_stats_test FAILED\n - '+fails.slice(0,20).join('\n - ')+(fails.length>20?'\n - …and '+(fails.length-20)+' more':''));process.exit(1)}
console.log('market_stats_test ok: '+won+' bouts won, '+lost+' lost, '+yielded+' yielded, every number adds up; used only in the desert market');
