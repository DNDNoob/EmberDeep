// hammer: a Blacksmith weapon (see src/weapons.js for the stat fields stats() returns).
import {lv} from '../define.js';

export default {
  id: 'hammer', name: 'Stonebreaker Maul', cost: 20, col: '#8a8f99', kind: 'weapon', style: 'melee',
    blurb: 'A slow, crushing maul. Every blow knocks foes back and dazes them.',
    paths: [
      {name: 'Crush', per: '+25% damage', aug: {name: 'Bloodletting', from: 'sword', text: 'Blows also bleed (+0.6 damage a second).'}},
      {name: 'Quake', per: 'each blow stuns everything around it (wider and longer)', aug: {name: 'Smoke', from: 'censer', text: 'Quakes raise dust: those caught lose your trail.'}},
      {name: 'Shatter', per: '+20% damage to stunned, frozen or stone foes (pale statues!)', aug: {name: 'Piercing', from: 'crossbow', text: 'A foe you shatter sprays shards at those around it.'}},
      {name: 'Juggernaut', per: '+0.3 m knockback; slamming a foe into a wall stuns it longer', aug: {name: 'Pin', from: 'spear', text: 'A foe slammed into a wall is pinned there.'}},
      {name: 'Bulwark', per: '+8% chance to shrug off a blow', aug: {name: 'Ember', from: 'censer', text: 'A blow you shrug off sets the attacker burning.'}},
    ],
    stats: (L, A) => ({dmg: 4 * (1 + 0.25 * lv(L, 0)), cd: 1.1, range: 1.2, arc: 80, multi: true, kb: 0.9 + 0.3 * lv(L, 3), stun: 1.2,
      bleed: A[0] ? 0.6 : 0, quakeR: lv(L, 1) ? 0.5 + 0.25 * lv(L, 1) : 0, quakeT: 0.5 + 0.3 * lv(L, 1), quakeSmoke: !!A[1],
      shatter: 1 + 0.2 * lv(L, 2), killShards: A[2] ? 2 : 0, wallStun: 0.6 * lv(L, 3), wallPin: A[3] ? 2 : 0,
      block: 0.08 * lv(L, 4), blockBurn: !!A[4]}),
  onSwing: (st, X) => { X.noise(0.16, 0.13, 500, 0.8); },
  // The maul also shakes the screen.
  onHit: (hits, X) => { X.tone(70, 0.12, 'square', 0.12, 0, -40); X.pkShake = Math.max(X.pkShake, 0.35); },
  draw: (D) => {
    const {f, e, dir, at, seg, slab, wood, dark} = D;
    const d=dir(0.5+0.8*e,1-1.4*e,0.2);
    seg(f,at(d,-0.02),at(d,0.11),0.007,0.007,wood);const hd=at(d,0.12);slab(f,hd,[0.022,0.017,0.034],dark);
    return null;
  },
};
