// The Blacksmith's weapons: five weapons, each with five skill paths (levels 1-5). From level 3 a path can take an augment that borrows
// a little of another weapon's ability. stats(L, A) turns path levels L[0..4] and augments A[0..4] (true when bought) into numbers that
// game.js reads; every field is optional and defaults to "off". Weapons, levels and augments are bought with gems and kept between runs.
//
// fields: dmg, cd (seconds between attacks), range (m), arc (degrees), multi (melee hits everything in the arc, not just the nearest),
//   kb (knockback m), stun (s), bleed / burn (damage per second for 4 / 3 s), mark (s marked: shown through walls, takes markBonus more),
//   root (chance) + rootT (s), smoke (s it loses your trail), slow (s at half speed), quakeR / quakeT (a stun around each hit),
//   shatter (damage multiplier against stunned, frozen or stone things), light (multiplier against shades, wisps and watchers),
//   lunge (m you dash forward), lungeSafe, parry (s after a swing in which a blow is blocked and the attacker stunned), parryQuake,
//   block (chance to shrug off a blow), blockBurn, spin (chance a swing becomes a full circle), spinStun (a spin stuns shades),
//   every (every Nth attack is doubled), step (m you step forward each swing), fuel / killFuel (torch on hit / kill), aura (dps within 1 m),
//   auraPulse (s between aura stun pulses), shot: {speed, pierce, blast, blastFrac, extraEvery}, jav: {every, dmg, blast},
//   killShards (damage to things around a monster you kill), killBlast, wallPin (s a monster knocked into a wall is pinned).
import {WEAPON_DEFS} from './items/index.js';
export const MAX_LV = 5, AUG_AT = 3, AUG_COST = 25;
export const LEVEL_COST = [4, 7, 11, 16, 22];

// Each weapon is one descriptor in src/items/weapons/ (its numbers, paths, sounds and held model); WEAPONS keeps the shape game.js and the
// Blacksmith read: kind is 'melee' or 'shot'.
export const WEAPONS = WEAPON_DEFS.map(d => ({id: d.id, name: d.name, cost: d.cost, col: d.col, kind: d.style, blurb: d.blurb, paths: d.paths, stats: d.stats, prize: !!d.prize}));
export const WEAPON = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
