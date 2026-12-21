// node tools/market_skills_test.mjs  -- the desert market's skills and weapon ranks (src/market-skills.js and their use in
// src/bazaar-rules.js), ported from Andrew's DnD app. No browser. Checks the rank curve, earning and spending skill XP, skill XP
// from level ups (and for crawlers made before skills), haggles with Persuasion and Barter, Medicine on heals, the Acrobatics dodge,
// weapon ranks from hits and their bonus to hit, and that only the desert market uses any of it. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import * as K from '../src/market-skills.js';
import * as R from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

// ---- the app's skill list and rank curve
ok(K.SKILLS.length===20&&new Set(K.SKILLS.map(s=>s.id)).size===20,'twenty skills, as the app has');
ok(K.SKILLS.filter(s=>s.kind==='knowledge').length===6&&K.SKILLS.filter(s=>s.kind==='trade').map(s=>s.id).join()==='barter','six knowledge skills and Barter as the trade skill');
ok(K.SKILLS.every(s=>R.STATS.includes(s.stat)),'every skill uses one of the market\'s five stats');
ok([1,2,3,10].map(K.xpForRank).join()==='50,150,300,2750'&&K.MAX_SKILL_XP===2750,'rank N costs 25·N·(N+1) XP');
ok(K.rankForXp(49)===0&&K.rankForXp(50)===1&&K.rankForXp(149)===1&&K.rankForXp(2750)===10&&K.rankForXp(99999)===10,'XP to rank');

// ---- earning and spending
let c=R.newCrawler(mulberry32(1),{job:'bard'});
ok(K.skillXpToSpend(c)===0&&K.skillRank(c,'persuasion')===0,'a new crawler has no skill XP');
ok(K.earnSkillXp(c,'persuasion',45)===0&&K.earnSkillXp(c,'persuasion',5)===1,'earning reports the new rank');
ok(K.earnSkillXp(c,'nope',5)===0&&K.earnSkillXp(c,'arcana',-5)===0&&K.skillXp(c,'arcana')===0,'bad skills and amounts are ignored');
K.earnSkillXp(c,'arcana',99999);ok(K.skillXp(c,'arcana')===K.MAX_SKILL_XP,'XP stops at the top rank');
ok(K.spendSkillXp(c,'history',10)===0,'nothing to spend yet');
ok(R.gainXp(c,100)===1&&K.skillXpToSpend(c)===100,'a level up gives 100 skill XP to spend');
ok(K.spendSkillXp(c,'history',K.SPEND_STEP)===10&&K.skillXp(c,'history')===10&&K.skillXpToSpend(c)===90,'spend 10');
ok(K.xpToNextRank(c,'history')===40&&K.spendSkillXp(c,'history',K.xpToNextRank(c,'history'))===40&&K.skillRank(c,'history')===1,'spend to the next rank');
ok(K.spendSkillXp(c,'history',500)===50&&K.skillXpToSpend(c)===0,'never more than the pool');
ok(K.spendSkillXp(c,'arcana',10)===0,'nothing goes into a skill at the top rank');
ok(R.gainXp(c,500)===2&&K.skillXpToSpend(c)===200,'two levels at once give 200');
// a crawler signed before skills came gets the XP its levels would have given, once
const old={...R.newCrawler(mulberry32(2)),level:3,xp:300};delete old.skillXP;delete old.skillXPToSpend;
ok(K.skillXpToSpend(old)===200,'an older level 3 crawler has 200 skill XP to spend');
ok(K.skillXpToSpend({skillXPToSpend:'junk'})===0&&K.skillXp({skillXP:{arcana:'junk'}},'arcana')===0,'broken saves read as 0');
R.gainXp(old,300);ok(old.level===4&&K.skillXpToSpend(old)===300,'and its next level adds 100, not paid twice');

// ---- haggles: d20 + Charisma + Persuasion + Barter, and a won haggle trains Persuasion
c=R.newCrawler(mulberry32(3),{job:'bard'});c.made=true;
K.earnSkillXp(c,'persuasion',150);K.earnSkillXp(c,'barter',50);
ok(K.haggleSkillBonus(c)===3,'Persuasion 2 and Barter 1 add 3 to a haggle');
let wins=0,rolls=0;
for(let s=0;s<200;s++){
  c.npc={};const before=K.skillXp(c,'persuasion'),sk=K.haggleSkillBonus(c),r=R.talk(c,'ossi','haggle',mulberry32(100+s));rolls++;
  ok(r.skill===sk&&r.bonus===R.statMod(c,'CHA')+sk&&r.total===r.roll+r.bonus,'the haggle adds the skills');
  if(r.ok){wins++;ok(K.skillXp(c,'persuasion')===Math.min(K.MAX_SKILL_XP,before+K.SKILL_XP_PER_SUCCESS),'a won haggle gives Persuasion 5 XP')}
  else ok(K.skillXp(c,'persuasion')===before,'a lost haggle gives nothing');
}
ok(wins>0&&wins<rolls,'haggles both win and lose ('+wins+' of '+rolls+')');

// ---- the pit: weapon ranks, Medicine, the Acrobatics dodge
ok(R.JOBS.every(j=>K.PROFICIENCY_TYPES.includes(K.JOB_WEAPON[j.id])),'every trade fights with one of the app\'s weapon types');
c=R.newCrawler(mulberry32(4),{job:'brawler'});c.made=true;
ok(K.weaponTypeOf(c)===K.HAND_TO_HAND&&K.weaponRank(c,K.HAND_TO_HAND)===0,'a brawler fights Hand to Hand, rank 0');
for(let i=0;i<9;i++)ok(K.weaponHit(c,K.HAND_TO_HAND)===0,'no rank before 10 hits');
ok(K.weaponHit(c,K.HAND_TO_HAND)===1&&c.stats.weaponTypeHits[K.HAND_TO_HAND]===10,'the tenth hit is rank 1, as in the app');
for(let i=0;i<5000;i++)K.weaponHit(c,'Bows');ok(K.weaponRank(c,'Bows')===10&&K.weaponXp(c,'Bows')===K.MAX_SKILL_XP,'weapon ranks stop at 10');
// the weapon rank adds to hit (rank 3 at the start): the log shows the brawler's attack bonus
c=R.newCrawler(mulberry32(5),{job:'brawler'});c.stats={weaponTypeHits:{[K.HAND_TO_HAND]:60}};
ok(K.weaponRank(c,K.HAND_TO_HAND)===3,'60 hits is rank 3');
let seen=0,hits=0;
for(let s=0;s<60;s++){
  const B=R.startBout(c,mulberry32(200+s));if(B.over||B.turn!=='you')continue;
  const was=c.stats.weaponTypeHits[K.HAND_TO_HAND],rank=K.weaponRank(c,K.HAND_TO_HAND);R.boutAction(B,c,'attack',mulberry32(300+s));
  const line=B.log.find(l=>l.startsWith('You roll '));if(!line)continue;seen++;
  const m=line.match(/^You roll (\d+) ([+-]\d+)/);ok(m&&+m[2]===R.statMod(c,'STR')+rank,'the attack adds the weapon rank: '+line);
  if(/ and hit/.test(line)){hits++;ok(c.stats.weaponTypeHits[K.HAND_TO_HAND]===was+1,'a hit trains the weapon type')}
  else ok(c.stats.weaponTypeHits[K.HAND_TO_HAND]===was,'a miss does not');
}
ok(seen>10&&hits>0,'attacks were checked ('+seen+', '+hits+' hits)');
// Medicine adds its rank to Mend and Cure Wounds
const heal=(job,spell,med)=>{let tot=0,n=0;
  for(let s=0;s<200;s++){const h=R.newCrawler(mulberry32(7),{job});h.made=true;if(spell)R.learnSpell(h,'cure');K.earnSkillXp(h,'medicine',K.xpForRank(med));
    const B=R.startBout(h,mulberry32(400+s));if(B.over||B.turn!=='you')continue;B.you.hp=1;R.boutAction(B,h,spell?'cast:cure':'special',mulberry32(500+s));
    const l=B.log.find(x=>/mend for|knits you up for/.test(x));if(l){tot+=+l.match(/for (\d+)/)[1];n++}}
  return tot/n};
ok(Math.abs(heal('cleric',false,4)-heal('cleric',false,0)-4)<0.001,'Medicine 4 adds 4 to Mend');
ok(Math.abs(heal('mage',true,2)-heal('mage',true,0)-2)<0.001,'Medicine 2 adds 2 to Cure Wounds');
// the Dodge: when the swing still lands, roll d20 + Dexterity + Acrobatics against it; meeting it slips the blow
let tried=0,slipped=0,failed=0;
for(let s=0;s<400;s++){
  const d=R.newCrawler(mulberry32(8),{job:'rogue'});d.made=true;K.earnSkillXp(d,'acrobatics',K.xpForRank(s%2?6:0));
  const B=R.startBout(d,mulberry32(600+s));if(B.over||B.turn!=='you')continue;
  const hp=B.you.hp;R.boutAction(B,d,'dodge',mulberry32(700+s));
  const l=B.log.find(x=>x.includes(' to dodge against '));if(!l)continue;tried++;
  const [,mine,theirs]=l.match(/You roll (\d+) to dodge against (\d+)/).map(Number);
  if(l.includes('slip the blow')){slipped++;ok(mine>=theirs&&B.you.hp===hp,'a slipped blow does no damage')}
  else{failed++;ok(mine<theirs&&B.you.hp<hp,'a failed dodge takes the hit')}
}
ok(tried>20&&slipped>0&&failed>0,'dodges both slip and fail ('+slipped+' of '+tried+')');

// ---- the skills stay in the desert market for now: nothing outside it reads market-skills.js
const users=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).filter(f=>/\.js$/.test(f)&&!/^(bazaar|bazaar-rules|market-skills|market-library|market-forge|market-episodes)\.js$/.test(f))
  .filter(f=>/from '(\.\.?\/)+market-skills\.js'/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
ok(users.length===0,'only the desert market uses the skills, not '+users.join(', '));

if(fails.length){console.error('market_skills_test FAILED\n - '+[...new Set(fails)].slice(0,20).join('\n - '));process.exit(1)}
console.log('market_skills_test ok: '+wins+' of '+rolls+' haggles won with skills, '+slipped+' of '+tried+' dodges slipped; used only in the desert market');
