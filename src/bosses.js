// The bosses: every fifth floor is an arena with a boss in it instead of a maze. Floors 5, 10 ... 50 bring bosses 1 to 10, and after
// that they come round again, tougher each time (more health, a little quicker). Beating one breaks the seal on the way down, pays out
// gems and rare ingredients, and puts its trophy in the lobby for good. Every boss is one descriptor in src/bosses/ (its data, its
// brain, its look); this file lists them in floor order and holds the pure parts (which boss is where, how a cycle scales it) so they can
// be tested on their own. The dance charts are in src/bosses/dance-chart.js.
import {BOSS_DEFS,ROTATING_DEFS} from './bosses/index.js';
export {danceChart,JUDGE,judge} from './bosses/dance-chart.js';
export const BOSSES = BOSS_DEFS;
// the Boogie Man's 420 (more with more players): only your half of each round hurts him, and rounds 1 and 2 hold at most 84 + 168 damage
// even hitting every arrow perfectly, so he always lasts into round 3, and usually to round 4
// armor: what share of a weapon's damage gets through while the boss is guarded (5%). Every boss has its own way to be beaten (its hint):
// working it opens the boss up for a few seconds, when weapons hit hard. Weapons alone barely scratch it. (The Gloop is knocked about by
// every blow and burned in its furnaces; the Ember Heart takes heavy blows on its beat and heals from blows off it.)
const ROTATING_BOSSES=ROTATING_DEFS.length;
export const SHADE_TRIAL_BOSS=BOSSES.findIndex(b=>b.id==='elderShade');
export const STALKER_TRIAL_BOSS=BOSSES.findIndex(b=>b.id==='stoneSentinel');
export const HALL_TRIALS=new Map(BOSSES.map((b,i)=>[b.mobType,i]).filter(([type])=>type!==undefined));
export const BOSS = Object.fromEntries(BOSSES.map((b, i) => [b.id, {...b, i}]));

// which boss guards a depth: floors 5, 10, 15 ... (bosses 1-10), then round again. cyc counts the times round (0 the first time).
export function bossAt(depth) {
  depth = depth | 0;
  if (depth < 5 || depth % 5) return null;
  const n = depth / 5 - 1;
  return {i: n % ROTATING_BOSSES, cyc: Math.floor(n / ROTATING_BOSSES)};
}
// tougher each time round: 60% more health and 10% quicker a cycle, and more gems
export const bossHp = (i, cyc) => Math.round(BOSSES[i].hp * (1 + 0.6 * cyc));
export const bossSpeed = cyc => 1 + 0.1 * Math.min(cyc, 6);
export const bossGems = (i, cyc) => Math.round(BOSSES[i].gems * (1 + 0.5 * cyc));

