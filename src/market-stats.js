// Background stat tracking for the desert market, brought over from Andrew's DnD app (its CrawlerStats counters, the profile's
// Stats tab, standout moments and play style tags in src/lib/gameData.ts and src/components/CrawlerStatsPanel.tsx).
// Everything is counted on the crawler under c.stats, so it is saved with the crawler. Keys keep the app's names where the
// market has the same thing; the market pays in gems, so the app's gold counters are gemsEarned and gemsSpent here.
// For now only the desert market (src/bazaar.js and src/bazaar-rules.js) uses this. Pure: no DOM, no game state.

export const MOMENTS_MAX=10;      // the app's CRAWLER_MOMENTS_MAX
export const MOMENT_CHARS=120;
export const NEAR_DEATH=0.1;      // HP dropping below a tenth of max counts as Near Death, as in the app
export const FEET_PER_METER=3.28084;
// the app's Hoarder and Spender need 50+ gold earned; the market pays in gems, which come far slower
export const SPENDING_MIN=20;

export const statsOf=c=>{const s=c.stats;if(s&&typeof s==='object'&&!Array.isArray(s))return s;return c.stats={}};
const num=v=>Number.isFinite(v)?v:0;
export const statValue=(c,key)=>num(c?.stats?.[key]);

// add n to a counter (nothing for 0 or a bad number)
export function bump(c,key,n=1){if(!Number.isFinite(n)||!n)return;const s=statsOf(c);s[key]=num(s[key])+n}
// add n to one entry of a map counter, like killsByMob or rollsByAbility
export function bumpIn(c,group,key,n=1){
  if(!Number.isFinite(n)||!n||!key)return;const s=statsOf(c);
  const m=s[group]&&typeof s[group]==='object'?s[group]:(s[group]={});m[key]=num(m[key])+n;
}
// one attack, spell or worn item's own counters. kind: 'attacks' | 'spells' | 'items'
export function sourceOf(c,kind,id,name){
  const s=statsOf(c),g=s[kind]&&typeof s[kind]==='object'?s[kind]:(s[kind]={});
  const e=g[id]&&typeof g[id]==='object'?g[id]:(g[id]={});
  if(name)e.name=name;
  return e;
}
export function bumpSource(c,kind,id,name,field,n=1){
  if(!Number.isFinite(n)||!n)return;const e=sourceOf(c,kind,id,name);
  if(field==='biggestHit')e.biggestHit=Math.max(num(e.biggestHit),n);else e[field]=num(e[field])+n;
}

// a standout moment, newest first, capped as in the app
export function addMoment(c,text,at=Date.now()){
  const t=String(text||'').replace(/\s+/g,' ').trim().slice(0,MOMENT_CHARS);if(!t)return;
  const s=statsOf(c),list=Array.isArray(s.moments)?s.moments:[];
  s.moments=[{at,text:t},...list].slice(0,MOMENTS_MAX);
}

// one of the crawler's own d20 rolls. stat: 'STR'..'CHA'; worse: rolled with disadvantage; boosted: ids of worn items that raise
// that stat (each gets a boosted roll, as the app counts rings and other stat gear)
export function d20Rolled(c,{d,stat,worse=false,boosted=[]}){
  if(!Number.isFinite(d))return;
  bump(c,'d20Rolls');bump(c,'d20Total',d);
  if(d===20)bump(c,'nat20s');if(d===1)bump(c,'nat1s');
  if(worse)bump(c,'disadvantageRolls');
  if(stat)bumpIn(c,'rollsByAbility',String(stat).toLowerCase());
  for(const b of boosted)bumpSource(c,'items',b.id,b.name,'boostedRolls');
}

// HP lost in a fight: counts HP Lost, Near Death (dropping below a tenth of max) and Knocked to 0 HP
export function hpLost(c,{before,after,max,by=''}){
  const n=Math.max(0,before-after);if(!n)return;
  bump(c,'damageTaken',n);
  const low=max*NEAR_DEATH;
  if(max>0&&before>=low&&after<low)bump(c,'lowHealthCount');
  if(before>0&&after<=0){bump(c,'zeroHPDrops');addMoment(c,by?'Knocked to 0 HP by '+by:'Knocked to 0 HP')}
}

// feet walked; distance in meters. A jump of more than 3 m in one frame is a teleport, not a walk.
export function walked(c,meters){if(!(meters>0)||meters>3)return;bump(c,'feetMoved',meters*FEET_PER_METER)}

export const d20Average=c=>{const r=statValue(c,'d20Rolls');return r?Math.round(statValue(c,'d20Total')/r*10)/10:0};
export const spellCasts=c=>Object.values(c?.spells||{}).reduce((a,n)=>a+(Number.isFinite(n)?n:0),0);
export const merchantTrades=c=>statValue(c,'itemsBought')+Object.values(c?.stats?.lootBoxesByTier||{}).reduce((a,n)=>a+num(n),0);

// the app's profile tiles, minus the ones nothing in the market can move yet (boss kills, mobs looted, friendly fire, neutrals)
export const TILES=[
  ['damageDealt','Damage Dealt'],['killingBlows','Killing Blows'],['combatEndingBlows','Fight Finishers'],['healingDone','Healing Done'],
  ['damageTaken','HP Lost'],['lowHealthCount','Near Death'],['feetMoved','Feet Moved'],['spellCasts','Spells Cast'],
  ['merchantTrades','Merchant Trades'],['nat20s','Natural 20s'],
];
export function tileValue(c,key){
  if(key==='spellCasts')return spellCasts(c);
  if(key==='merchantTrades')return merchantTrades(c);
  return Math.floor(statValue(c,key));
}

// ---- play style tags, the app's rules (PLAY_STYLE_RULES). The ones that compare with the party need two or more crawlers. ----
export const PLAY_STYLE_RULES={
  Striker:'Deals at least a quarter more damage than the party average',
  Finisher:'Lands at least a quarter more killing blows than the party average',
  Tank:'Takes at least a quarter more damage than the party average and survives most fights',
  Healer:'Healing is over a quarter of their damage',
  Skirmisher:'Moves at least a quarter more feet per combat turn than the party average',
  Sharpshooter:'Over half their weapon attacks use ranged weapons',
  Talker:'Talks to NPCs and rolls Persuasion at least a quarter more than the party average',
  Reckless:'Drops near death or to 0 HP at least a quarter more often than the party average',
  Hoarder:'Has spent under a quarter of the '+SPENDING_MIN+'+ gems they earned',
  Spender:'Has spent over three quarters of the '+SPENDING_MIN+'+ gems they earned',
  Lucky:'Averages 12 or more on 10+ d20 rolls',
  Cursed:'Averages 9 or less on 10+ d20 rolls',
  'Loose cannon':'Has dealt 10+ damage, or 5% of their damage, to other crawlers',
  Troublemaker:'Has killed a neutral mob or NPC, or dealt them 10+ damage',
};
// rangedIds: the attacks that are ranged (the market's Aimed Shot)
export function playStyleTags(c,party=[],rangedIds=[]){
  const everyone=party.length?party:[c],st=c.stats||{};
  const avg=f=>everyone.reduce((a,x)=>a+f(x),0)/everyone.length;
  const standsOut=f=>{const mine=f(c);return mine>0&&mine>=1.25*avg(f)&&everyone.length>1};
  const v=k=>x=>statValue(x,k);
  const tags=[];
  if(standsOut(v('damageDealt')))tags.push('Striker');
  if(standsOut(v('killingBlows')))tags.push('Finisher');
  const fights=num(st.combatsFought);
  if(standsOut(v('damageTaken'))&&(fights===0||num(st.combatsSurvived)/fights>=0.5))tags.push('Tank');
  if(num(st.healingDone)>0&&num(st.healingDone)>0.25*num(st.damageDealt))tags.push('Healer');
  if(standsOut(x=>statValue(x,'turnsTaken')>0?statValue(x,'turnFeet')/statValue(x,'turnsTaken'):0))tags.push('Skirmisher');
  const att=Object.entries(st.attacks||{}),uses=att.reduce((a,[,s])=>a+num(s.uses),0),ranged=att.filter(([id])=>rangedIds.includes(id)).reduce((a,[,s])=>a+num(s.uses),0);
  if(uses>0&&ranged/uses>0.5)tags.push('Sharpshooter');
  if(standsOut(x=>statValue(x,'npcLines')+statValue(x,'persuasionRolls')))tags.push('Talker');
  if(standsOut(x=>statValue(x,'lowHealthCount')+statValue(x,'zeroHPDrops')))tags.push('Reckless');
  const earned=num(st.gemsEarned);
  if(earned>=SPENDING_MIN){const share=num(st.gemsSpent)/earned;if(share<0.25)tags.push('Hoarder');else if(share>0.75)tags.push('Spender')}
  const rolls=num(st.d20Rolls);
  if(rolls>=10){const a=num(st.d20Total)/rolls;if(a>=12)tags.push('Lucky');else if(a<=9)tags.push('Cursed')}
  const ff=num(st.friendlyFire);if(ff>=10||(ff>0&&ff>=0.05*num(st.damageDealt)))tags.push('Loose cannon');
  if(num(st.neutralKills)>0||num(st.neutralDamage)>=10)tags.push('Troublemaker');
  return tags;
}

// a compact description of how the crawler plays, as the app's buildPlayStyleProfile gives the AI for upgrade trees.
// Only non-zero values are kept. sourceId adds that attack's or spell's own counters.
export function playStyleProfile(c,{party=[],rangedIds=[],sourceId=null,crawler={}}={}){
  const st=c.stats||{};
  const compact=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined&&v!==null&&v!==0&&v!==''&&!(Array.isArray(v)&&!v.length)&&!(v&&typeof v==='object'&&!Array.isArray(v)&&!Object.keys(v).length)));
  const top=(m,n)=>Object.entries(m||{}).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k])=>k);
  const src=sourceId?(st.attacks?.[sourceId]||st.spells?.[sourceId]):null;
  return compact({
    crawler:compact(crawler),
    style:compact({tags:playStyleTags(c,party,rangedIds),favoriteAbility:top(st.rollsByAbility,1)[0],averageD20:d20Average(c)||undefined,nat20s:st.nat20s,nat1s:st.nat1s}),
    combat:compact({damageDealt:st.damageDealt,killingBlows:st.killingBlows,healingDone:st.healingDone,damageTaken:st.damageTaken,
      nearDeath:st.lowHealthCount,knockedOut:st.zeroHPDrops,mostKilled:top(st.killsByMob,5)}),
    item:src?compact({...src}):undefined,
    moments:(st.moments||[]).map(m=>m.text),
    social:compact({npcLines:st.npcLines,haggleWins:st.haggleWins,translations:st.translations}),
    economy:compact({gemsEarned:st.gemsEarned,gemsSpent:st.gemsSpent,itemsBought:st.itemsBought}),
  });
}

// one line for an attack's or spell's counters, as the app's Stats tab writes them
export function sourceLine(s,kind){
  const uses=num(s.uses);
  return [uses?uses+(kind==='spells'?' casts':' attacks'):'',s.hits?s.hits+' hits':'',s.damage?s.damage+' dmg':'',s.kills?s.kills+' kills':'',
    s.biggestHit?'best hit '+s.biggestHit:'',s.healing?s.healing+' healed':'',s.hitsDeflected?s.hitsDeflected+' hits turned aside':'',
    s.boostedRolls?s.boostedRolls+' rolls boosted':''].filter(Boolean).join(' · ');
}
