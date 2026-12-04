// Potions: 14 ingredients found in the maze and 100 potions in four tiers.
//   tier 1: two ingredients     tier 2: two tier-1 potions     tier 3: two tier-2 potions     tier 4: two tier-3 potions
// A pair that is not a recipe brews Murky Sludge. Every potion does something when drunk (or splashed on a player) and something when
// it splashes a monster. Each potion is one descriptor in src/items/potions/ (its numbers, recipe, text and effects); this file builds the recipe book,
// the blends and the brewing rules from them.
import {POTION_DEFS} from './items/index.js';
export {INGREDIENTS} from './items/ingredients.js';
import {INGREDIENTS} from './items/ingredients.js';

const ING = Object.fromEntries(INGREDIENTS.map((g, i) => [g.id, i]));

export const SLUDGE = 40;
export const POTIONS = [null];
for (const d of POTION_DEFS) if (d) POTIONS[d.id] = {id: d.id, name: d.name, tier: d.tier, col: d.col, recipe: d.recipe, you: d.you, mon: d.mon};
export const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// the recipe book: a key for an unordered pair of things (ingredient 'i3' or potion 'p12')
const pair = (a, b) => [a, b].sort().join('+');
const RECIPES = new Map();
for (const p of POTIONS) {
  if (!p || !p.recipe) continue;
  const [a, b] = p.recipe, k = p.tier === 1 ? pair('i' + ING[a], 'i' + ING[b]) : pair('p' + a, 'p' + b);
  if (RECIPES.has(k)) throw new Error('two potions share a recipe: ' + k);
  RECIPES.set(k, p.id);
}
// a, b: {ing:index} or {pot:id}. Returns the potion id brewed (Murky Sludge if it is not a recipe).
export function brew(a, b) {
  const t = x => x.ing != null ? 'i' + x.ing : 'p' + x.pot;
  return RECIPES.get(pair(t(a), t(b))) || SLUDGE;
}
export const recipeText = p => !p.recipe ? 'any pair that is not a recipe' :
  p.tier === 1 ? p.recipe.map(r => INGREDIENTS[ING[r]].name).join(' + ') : p.recipe.map(r => POTIONS[r].name).join(' + ');

// ---- tiers, buffs and debuffs
// A higher tier is stronger: its timed effects last longer (TIER_K) and its numbers are bigger (TIER_M). The figures in each description
// are already scaled for the potion's tier. Every potion is a buff (good to drink) or a debuff (bad to drink: throw it at monsters).
export const TIER_K = [0, 1, 1.5, 2.2, 3], TIER_M = [0, 1, 1.4, 1.8, 2.3];
export const DEBUFF = new Set(POTION_DEFS.filter(d => d && d.debuff).map(d => d.id));
export const MAX_ID = 124;
const isDebuff = id => DEBUFF.has(id);
// seconds and minutes scale with k, +N% with m
export function scaleText(t, k, m) {
  if (k === 1 && m === 1) return t;
  const r = v => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toString();
  return t.replace(/(\d+(?:\.\d+)?) s\b/g, (_, n) => r(n * k) + ' s').replace(/(\d+(?:\.\d+)?) minutes?/g, (_, n) => r(n * k) + ' minutes')
    .replace(/\+(\d+)%/g, (_, n) => '+' + Math.round(n * m) + '%');
}
for (const p of POTIONS) if (p) {p.you0 = p.you;p.mon0 = p.mon;p.debuff = isDebuff(p.id);p.k = TIER_K[p.tier];p.m = TIER_M[p.tier];
  p.you = scaleText(p.you, p.k, p.m);p.mon = p.mon === 'Same.' ? p.mon : scaleText(p.mon, p.k, p.m)}

// ---- blends: every pair brews something.
// Two ingredients that are not a recipe brew a tier-1 blend of what each one is good for (AFFINITY). Two potions of the same tier
// brew the next tier up (tier 4 stays 4); two of different tiers brew the tier in the middle, rounded up. A blend carries at most two
// effects, and never a buff with a debuff: when they meet, the side with the higher-tier effect wins (a buff on a tie) and the other is
// boiled off. The same effect twice, or an effect brewed into a higher tier than its own, comes out boosted.
// A blend is a number: 1000000 + ((tier*5 + level)*125 + a)*125 + b, a and b its effects (b = 0 for one), level 0-4 how boosted it is.
export const AFFINITY = {glowcap: 7, moss: 1, ember: 2, frost: 5, bone: 33, rust: 39, glimmer: 35, silk: 11, water: 12, bat: 3, shade: 8, wisp: 28, statue: 25, pretzel: 20};
const AFF = INGREDIENTS.map(g => AFFINITY[g.id]);
export const BOOST = [1, 1.25, 1.5, 1.75, 2], BOOST_NAME = ['', 'Strong ', 'Potent ', 'Mighty ', 'Legendary '];
// one word to describe each potion's effect, and one to name it: a blend is called [boost] [describe the first] [name the second] [vessel for its tier]
const BLEND_WORDS = ['Mending Balm','Oily Lamplight','Swift Haste','Sluggish Treacle','Frosted Rime','Smoldering Cinder','Glowing Glow','Inky Shadow','Feathered Plume','Leaden Ballast','Webbed Snare','Slippery Ooze','Drowsy Slumber','Rousing Salts','Soothing Calm','Furious Rage','Shrunken Speck','Swollen Bulk','Puggish Pug','Ratty Whisker','Fading Vanish','Revealing Sight','Hushed Silence','Booming Clamor','Stony Granite','Staring Gaze','Snuffing Snuff','Luring Lure','Musky Musk','Repelling Ward','Unwebbing Solvent','Sneezy Sneeze','Bouncing Bounce','Magnetic Lodestone','Glittering Gemsight','Warming Ember','Echoing Echo','Blinking Blink','Corroding Rust','Murky Sludge','Windborne Gale','Glacial Glacier','Fiery Flame','Dawning Dawn','Nocturnal Night','Dreamless Dream','Berserk Frenzy','Renewing Renewal','Petrified Gargoyle','Gorgon Medusa','Giant Colossus','Fey Pixie','Loyal Puppy','Plagued Pestilence','Ghostly Ghost','Thundering Thunder','Tangled Web','Banishing Exile','Piping Piper','Homeward Return','Resounding Resonance','Gilded Gold','Acrid Acid','Wisplit Lantern','Prickly Quill','Lunar Moon','Syrupy Syrup','Mirrored Mirror','Hearthwarm Hearth','Swapping Switch','Stormy Storm','Frozen Zero','Radiant Sun','Hollow Void','Wyrmish Wyrm','Petrifying Garden','Feral Beast','Blighted Blight','Rewound Hourglass','Dreaming Reverie','Fortified Bastion','Abyssal Abyss','Thorned Thorn','Regal Queen','Warped Portal','Falling Meteor','Golden Dusk','Spectral Specter','Undying Phoenix','Chaotic Chaos','Alchemical Philosopher','Vital Life','Apocalyptic Doom','Arcane Archmage','Timeless Stillness','Draconic Dragon','Unlocking Key','Pandemonic Pandemonium','Purifying Cure','Lordly Lord','Tireless Bellows','Nightseeing Owl','Lucky Clover','Thickskinned Hide','Mercurial Quicksilver','Sanguine Bloodwine','Hawkeyed Hawk','Titanic Titan','Shielding Aegis','Phantasmal Phantom','Ambrosial Ambrosia','Hurtling Godspeed','Blurry Haze','Fumbling Butterfingers','Feeble Weakling','Sapping Lethargy','Hexed Witchfire','Entangling Tanglevine','Nightmarish Nightmare','Poisoned Rotgut','Gravecold Grave','Maddening Madness','Forgetful Oblivion','Doomed Doomsayer'].map(w => w.split(' '));
const VESSEL = ['', 'Draught', 'Brew', 'Elixir', 'Philter'];
const BASE = 125, MIX0 = 1000000;
const mixId = (tier, lv, a, b) => MIX0 + ((tier * 5 + lv) * BASE + a) * BASE + b;
const MIX = new Map();
const mixCol = (a, b) => '#' + [0, 1, 2].map(i => Math.round((hex3(a)[i] + hex3(b)[i]) / 2 * 255).toString(16).padStart(2, '0')).join('');
// the potion for any id: a named one (1-124) or a blend. k and m: how much longer and stronger its effects are than their base.
export function potInfo(id) {
  if (!Number.isInteger(id)) return null;
  if (id >= 1 && id <= MAX_ID) return POTIONS[id] || null;
  if (id < MIX0) return null;
  if (MIX.has(id)) return MIX.get(id);
  let n = id - MIX0;const b = n % BASE;n = (n - b) / BASE;const a = n % BASE;n = (n - a) / BASE;const lv = n % 5, tier = (n - lv) / 5;
  if (tier < 1 || tier > 4 || !POTIONS[a] || b && !POTIONS[b] || b && b <= a || b && isDebuff(a) !== isDebuff(b)) return null;
  const A = POTIONS[a], B = b ? POTIONS[b] : null, k = TIER_K[tier] * BOOST[lv], m = TIER_M[tier] * (1 + 0.12 * lv);
  const sy = q => scaleText(q.you0, k, m), sm = q => q.mon0 === 'Same.' ? scaleText(q.you0, k, m) : scaleText(q.mon0, k, m);
  const p = {id, tier, mix: true, parts: b ? [a, b] : [a], boost: k, k, m, level: lv, recipe: null, debuff: isDebuff(a),
    name: (B || lv ? BOOST_NAME[lv] : 'Pure ') + (B ? BLEND_WORDS[a - 1][0] + ' ' + BLEND_WORDS[b - 1][1] : BLEND_WORDS[a - 1][1]) + ' ' + VESSEL[tier],
    of: B ? A.name + ' and ' + B.name : A.name,
    col: B ? mixCol(A.col, B.col) : A.col,
    you: B ? sy(A) + ' And: ' + sy(B) : sy(A),
    mon: B ? sm(A) + ' And: ' + sm(B) : sm(A)};
  MIX.set(id, p);return p;
}
const partsOf = x => x.ing != null ? [AFF[x.ing]] : potInfo(x.pot).mix ? potInfo(x.pot).parts : [x.pot];
const tierOf = x => x.ing != null ? 0 : potInfo(x.pot).tier;
export function brewAny(a, b) {
  const named = brew(a, b);
  if (named !== SLUDGE) return named;
  const ia = a.ing != null, ib = b.ing != null;
  if (ia !== ib) return SLUDGE;                                     // an ingredient and a potion
  const ta = tierOf(a), tb = tierOf(b);
  const tier = ia ? 1 : ta === tb ? Math.min(4, ta + 1) : Math.ceil((ta + tb) / 2);   // two of a tier make the next tier up; different tiers meet in the middle, rounded up
  const pa = partsOf(a), pb = partsOf(b), dup = pa.some(q => pb.includes(q));
  let all = [...new Set([...pa, ...pb])].sort((x, y) => POTIONS[y].tier - POTIONS[x].tier || (isDebuff(x) - isDebuff(y)) || x - y);
  const side = isDebuff(all[0]);all = all.filter(q => isDebuff(q) === side);   // buffs and debuffs never share a bottle
  let parts = all.slice(0, 2);
  const low = Math.min(...parts.map(q => POTIONS[q].tier));
  const lvIn = Math.max(...[a, b].map(x => x.pot != null && potInfo(x.pot).mix ? potInfo(x.pot).level : 0));
  const lv = Math.min(4, Math.max(lvIn, (dup ? 2 : 0) + Math.max(0, tier - low)));
  parts = parts.sort((x, y) => x - y);
  return mixId(tier, lv, parts[0], parts[1] || 0);
}
