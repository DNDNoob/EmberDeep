// sword: a Blacksmith weapon (see src/weapons.js for the stat fields stats() returns).
import {lv} from '../define.js';

export default {
  id: 'sword', name: 'Ashen Blade', cost: 15, col: '#c8b8a8', kind: 'weapon', style: 'melee',
    blurb: 'A quick, light sword. Fast slashes in a wide arc.',
    paths: [
      {name: 'Keen Edge', per: '+20% damage', aug: {name: 'Shatter', from: 'hammer', text: 'Half again as much damage to stunned, frozen or stone foes.'}},
      {name: 'Bloodletting', per: 'hits bleed: +0.3 damage a second for 4 s', aug: {name: 'Hunter\'s Mark', from: 'crossbow', text: 'Bleeding foes are marked: seen through walls, +15% damage.'}},
      {name: 'Flurry', per: '8% faster swings; at level 5 every 4th swing hits twice', aug: {name: 'Lunge', from: 'spear', text: 'Every swing carries you a step forward.'}},
      {name: 'Whirlwind', per: '+10% chance a swing becomes a full spin', aug: {name: 'Radiance', from: 'censer', text: 'Spins flare with light and stun shades.'}},
      {name: 'Parry', per: 'a longer window after a swing to block a blow and stun the attacker', aug: {name: 'Quake', from: 'hammer', text: 'A parry sends out a small shockwave.'}},
    ],
    stats: (L, A) => ({dmg: 2 * (1 + 0.2 * lv(L, 0)), cd: 0.45 * (1 - 0.08 * lv(L, 2)), range: 1.25, arc: 100, multi: true, kb: 0.15, stun: 0.25,
      shatter: A[0] ? 1.5 : 1, bleed: 0.3 * lv(L, 1), markOnBleed: !!A[1], step: A[2] ? 0.4 : 0, every: lv(L, 2) >= 5 ? 4 : 0,
      spin: 0.1 * lv(L, 3), spinStun: !!A[3], parry: lv(L, 4) ? 0.15 + 0.05 * lv(L, 4) : 0, parryQuake: !!A[4]}),
  // The swing's whoosh.
  onSwing: (st, X) => { X.noise(0.16, 0.13, 1400, 0.8); },
  // A blow lands on at least one monster.
  onHit: (hits, X) => { X.tone(140, 0.12, 'square', 0.12, 0, -40); },
  // The blade in the left hand (D: the hand frame, the swing pose and the drawing primitives from game.js).
  draw: (D) => {
    const {f, h, e, dir, at, seg, slab, lea, brass} = D;
    const d=dir(0.55+0.4*e,1-1.6*e,0.25+0.5*e);
    seg(f,at(d,-0.025),at(d,0.025),0.009,0.009,lea);slab(f,at(d,0.03),[0.005,0.005,0.024],brass);seg(f,at(d,0.034),at(d,0.15),0.008,0.002,[0.62,0.63,0.68,4]);
    return null;
  },
};
