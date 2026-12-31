// node tools/market_quests_test.mjs  -- the desert market's quests in the DnD app's shape (src/bazaar-rules.js): steps that tick
// off from market events, the quest done when every step is, gems and XP paid once (the old double XP is gone), each tiered reward
// claimed once, and the checks a quest made later (by the episode tools) must pass. No browser. Run by tools/room_check.mjs.
import * as R from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

for(const q of R.QUESTS){
  ok(q.steps.length>=2&&q.steps.every(x=>x.text&&R.STEP_KINDS.includes(x.when.kind)),q.id+' has steps the market can tick off');
  ok(q.rewards.length&&q.rewards.every(r=>R.QUEST_TIERS.includes(r.tier)&&R.itemOf(r.item)),q.id+' has tiered rewards of real items');
  ok(R.cleanQuest(q)?.steps.length===q.steps.length,'a built-in quest passes the check: '+q.id);
}

// ---- steps from events
let c=R.newCrawler(mulberry32(1),{job:'bard'});c.made=true;
ok(R.questEvent(c,{kind:'haggle',who:'ossi'}).length===0,'nothing ticks before a quest is taken');
R.takeQuest(c,'haggle');
R.takeQuest(c,'oasis');
ok(R.questEvent(c,{kind:'give',what:'water',who:'teb'}).length===0,'a step for Gravel does not tick for Teb');
delete c.quests.oasis;
{const t=R.newCrawler(mulberry32(4));R.takeQuest(t,'haggle');R.questEvent(t,{kind:'haggle',who:'teb'});R.questEvent(t,{kind:'haggleWin',who:'teb'});
  ok(R.questState(t,'haggle')==='done','either merchant will do for the haggling job (each haggles only once in ten minutes)');}
let got=R.questEvent(c,{kind:'haggle',who:'ossi'});
ok(got.length===1&&got[0].step.id==='try'&&!got[0].done&&R.questState(c,'haggle')==='taken','haggling with Ossi ticks the first step');
ok(R.questEvent(c,{kind:'haggle',who:'ossi'}).length===0,'a step ticks once');
got=R.questEvent(c,{kind:'haggleWin',who:'ossi'});
ok(got[0].done&&R.questState(c,'haggle')==='done','the last step finishes the quest');
// steps in any order
R.takeQuest(c,'oasis');R.questEvent(c,{kind:'give',what:'water',who:'gravel'});R.questEvent(c,{kind:'find',what:'water'});
ok(R.questState(c,'oasis')==='done','steps can be done in any order');

// ---- paying: gems and XP once, no XP inside payQuest
const xp0=c.xp,lv0=c.level,p=R.payQuest(c,'haggle');
ok(p&&p.gems===1&&p.xp===40&&c.xp===xp0&&c.level===lv0,'payQuest pays, and leaves the XP to the market, so it is given once');
ok(R.payQuest(c,'haggle')===null&&R.questState(c,'haggle')==='paid','a quest is paid once');

// ---- rewards: each claimed once, only once the quest is done
R.takeQuest(c,'pit');const rid=R.questOf('pit').rewards[0].id;
ok(R.claimReward(c,'pit',rid)===null,'no reward before the quest is done');
R.questEvent(c,{kind:'fight',who:'gravel'});R.questEvent(c,{kind:'win',who:'gravel'});
const r=R.claimReward(c,'pit',rid);
ok(r&&r.item.id==='scalevest'&&(c.gear.chest==='scalevest'||c.pack.includes('scalevest')),'the reward goes to the crawler');
ok(R.claimReward(c,'pit',rid)===null&&R.rewardsClaimed(c,'pit').includes(rid),'a reward is claimed once');
ok(R.claimReward(c,'pit','nope')===null,'only the quest\'s own rewards');

// ---- older saves: a quest finished outright still works
c.quests.lamp='taken';ok(R.completeQuest(c,'lamp')&&R.stepsDone(c,'lamp').length===2,'completeQuest ticks every step');

// ---- an old crawler's ticks left on a new one (saves from before the registry cleared them)
{const t=R.newCrawler(mulberry32(5));t.quests={pit:'taken',oasis:'taken'};t.questSteps={pit:['fight','win'],oasis:['fill'],lamp:['find','return']};t.questClaims={pit:['pit-r0'],lamp:['lamp-r0']};
  ok(R.settleQuests(t).join()==='pit'&&t.quests.pit==='done'&&t.quests.oasis==='taken','a taken job with every step ticked is done');
  ok(R.settleQuests(t).length===0&&R.payQuest(t,'pit')&&!R.payQuest(t,'pit')&&R.claimReward(t,'pit','pit-r0')&&!R.claimReward(t,'pit','pit-r0'),'and is paid and claimed once');
  R.takeQuest(t,'lamp');ok(!R.stepsDone(t,'lamp').length&&!R.rewardsClaimed(t,'lamp').length,'taking a job starts it clean');}

// ---- trimming a long quest keeps the winning step, and a reward listed again counts once
{const talk=w=>({text:'Talk to '+w,when:{kind:'talk',who:w}});
  const q=R.cleanQuest({id:'long',name:'Long',steps:[talk('a'),talk('b'),talk('c'),{text:'Go',when:{kind:'visit',where:'x'}},{text:'Fight',when:{kind:'fight',who:'episode'}},{text:'Win',when:{kind:'win',who:'episode'}}],
    rewards:[{item:'sash'},{item:'sash'},{item:'sash'},{item:'dates'}]});
  ok(q.steps.map(x=>x.when.kind).join()==='talk,talk,talk,visit,win'&&q.steps.map(x=>x.id).join()==='s0,s1,s2,s3,s4','the fight step goes, not the win: '+q.steps.map(x=>x.when.kind));
  ok(q.rewards.map(r=>r.item).join()==='sash,dates','one of each reward: '+q.rewards.map(r=>r.item));
  ok(JSON.stringify(R.cleanQuest(q).steps)===JSON.stringify(q.steps),'checking it again changes nothing');}

// ---- quests made later are checked
ok(R.cleanQuest({name:'x',steps:[{text:'Dance',when:{kind:'dance'}}]})===null,'a quest with no step the market knows is refused');
const made=R.cleanQuest({name:'The <Lost> Camel',description:'Find Barley a hat.',gems:99,xp:9999,
  steps:[{text:'Talk to Old Barley',when:{kind:'talk',who:'Barley'}},{text:'Bring a hat',when:{kind:'give',what:'hat',who:'barley'}},{text:'Nothing',when:{}}],
  rewards:[{tier:'Gold',item:'stormblade'},{tier:'Shiny',item:'pebble'},{tier:'Gold',item:'not-an-item'}]});
ok(made&&!made.name.includes('<')&&made.gems===6&&made.xp===200,'numbers are kept in bounds');
ok(made.steps.length===2&&made.steps[0].when.who==='barley','steps are checked and names lowercased');
ok(made.rewards.length===2&&made.rewards[1].tier==='Copper','unknown items are dropped and odd tiers fixed');
R.useQuests([made,{name:''}]);
ok(R.allQuests().length===R.QUESTS.length+1&&R.questOf(made.id),'a made quest joins the board');
c=R.newCrawler(mulberry32(2),{job:'rogue'});R.takeQuest(c,made.id);R.questEvent(c,{kind:'talk',who:'barley'});R.questEvent(c,{kind:'give',what:'hat',who:'barley'});
ok(R.questState(c,made.id)==='done','a made quest ticks off like the built-ins');
R.useQuests(null);ok(R.allQuests().length===R.QUESTS.length,'leaving the market clears made quests');

if(fails.length){console.error('market_quests_test FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log('market_quests_test ok: '+R.QUESTS.length+' quests with steps and tiered rewards; XP paid once');
