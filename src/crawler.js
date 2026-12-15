// The crawler sheet: one crawler per player, kept under the save key 'crawler' so it follows Google sign-in like gems do.
// The desert market's registry and the sheet in the pause menu both make and show it; the rules (stats, races, jobs, ability
// points) are in src/bazaar-rules.js, brought over from Andrew's DnD app. This file adds what the five stats do in the maze.
// Pure: no DOM, no game state, so tools/crawler_test.mjs runs it in node.
import {STATS,STAT_NAMES,raceOf,jobOf,stat,mod,fmtMod,validPoints,baseFromPoints} from './bazaar-rules.js';

export const CRAWLER_KEY='crawler';

// a crawler shaped well enough to trust, or null; signed (the default): only one that has been signed (made)
export function cleanCrawler(c,{signed=true}={}){
  if(!c||typeof c!=='object'||c.v!==1||(signed&&c.made!==true)||typeof c.name!=='string')return null;
  if(!c.base||typeof c.base!=='object'||!STATS.every(s=>Number.isFinite(c.base[s])))return null;
  if(c.points!==undefined&&!validPoints(c.points))return null;
  if(c.points)c.base=baseFromPoints(c.points);   // the points are the truth for a crawler made with them
  return c;
}

/* The crawler to use: the shared one, or one signed in the desert market before the sheet existed (moved over, once).
   Started over, the key holds an unsigned page, so the old market copy stays gone.
   store: {get(k,d), set(k,v)}. Returns the crawler or null when there is none yet. */
export function loadCrawler(store){
  const raw=store.get(CRAWLER_KEY,null);
  if(raw!=null)return cleanCrawler(raw);   // an unsigned page (a crawler started over) means none yet: never bring the old one back
  const old=cleanCrawler(store.get('bazaar',null)?.crawler);
  if(old){store.set(CRAWLER_KEY,old);return old}
  return null;
}

// how far a stat counts in the maze: its modifier, from 0 (nothing below average helps or hurts) to 5
const lift=(c,s)=>Math.max(0,Math.min(5,mod(stat(c,s))));

/* What the five stats do in the maze. Each is small on its own, so a crawler helps without making the maze easy.
     STR  weapons hit 4% harder per point of modifier
     DEX  you move 2% faster per point
     CON  one more heart at +3 or better
     INT  bad potion effects wear off 10% sooner per point
     CHA  the Keeper's supplies cost 5% less per point (lasting upgrades keep their price)
   With no crawler everything is 1 (or 0 hearts). */
export function crawlerPerks(c){
  if(!c)return {dmg:1,speed:1,hearts:0,cure:1,price:1};
  return {dmg:1+0.04*lift(c,'STR'),speed:1+0.02*lift(c,'DEX'),hearts:lift(c,'CON')>=3?1:0,cure:1+0.1*lift(c,'INT'),price:1-0.05*lift(c,'CHA')};
}
// a price in gems after Charisma: never below 1
export const crawlerPrice=(c,gems)=>Math.max(1,Math.round(gems*crawlerPerks(c).price));

const pct=x=>Math.round((x-1)*100);
// one line per stat for the sheet: name, score, modifier, and what it does in the maze right now
export function statLines(c){
  const p=crawlerPerks(c);
  const say={
    STR:p.dmg>1?`weapons hit ${pct(p.dmg)}% harder`:'no bonus to weapon damage yet',
    DEX:p.speed>1?`you move ${pct(p.speed)}% faster`:'no bonus to speed yet',
    CON:p.hearts?'one extra heart':`one extra heart at ${fmtMod(3)} (score 16)`,
    INT:p.cure>1?`bad potion effects wear off ${pct(p.cure)}% sooner`:'bad potion effects last their full time',
    CHA:p.price<1?`the Keeper's supplies cost ${Math.round((1-p.price)*100)}% less`:'the Keeper charges full price',
  };
  return STATS.map(s=>({stat:s,name:STAT_NAMES[s],score:stat(c,s),mod:fmtMod(mod(stat(c,s))),points:c.points?c.points[s]|0:null,
    weak:!!c.points&&stat(c,s)<=10,does:say[s]}));
}
// the sheet's heading line, e.g. "Level 2 Dwarf Brawler"
export const crawlerTitle=c=>`Level ${c.level|0||1} ${raceOf(c.race).name} ${jobOf(c.job).name}`;
