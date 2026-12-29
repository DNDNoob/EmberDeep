// The crawler: one per player, made in the desert market's registry and kept under the save key 'crawler' so it follows
// Google sign-in like gems do. The rules (stats, races, jobs, ability points) are in src/bazaar-rules.js, brought over from
// Andrew's DnD app. The desert market and Aritor (whose bag wears
// the same gear, src/aritor/bag/) use the crawler; the rest of the game doesn't read it.
// Pure: no DOM, no game state, so tools/crawler_test.mjs runs it in node.
import {STATS,validPoints,baseFromPoints} from './bazaar-rules.js';

export const CRAWLER_KEY='crawler';

// a crawler shaped well enough to trust, or null; signed (the default): only one that has been signed (made)
export function cleanCrawler(c,{signed=true}={}){
  if(!c||typeof c!=='object'||c.v!==1||(signed&&c.made!==true)||typeof c.name!=='string')return null;
  if(!c.base||typeof c.base!=='object'||!STATS.every(s=>Number.isFinite(c.base[s])))return null;
  if(c.points!==undefined&&!validPoints(c.points))return null;
  if(c.points)c.base=baseFromPoints(c.points);   // the points are the truth for a crawler made with them
  return c;
}
