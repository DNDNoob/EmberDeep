// spear: a Blacksmith weapon (see src/weapons.js for the stat fields stats() returns).
import {sfx} from '../../sfx.js';
import {lv} from '../define.js';

export default {
  id: 'spear', name: 'Thornwood Spear', cost: 20, col: '#7a5a34', kind: 'weapon', style: 'melee',
    blurb: 'A long spear. Strikes from further away, in a narrow line.',
    paths: [
      {name: 'Reach', per: '+0.3 m reach', aug: {name: 'Piercing', from: 'crossbow', text: 'Thrusts run through everything in the line.'}},
      {name: 'Pin', per: '+12% chance to pin a foe in place', aug: {name: 'Quake', from: 'hammer', text: 'Pinning a foe stuns those beside it.'}},
      {name: 'Sweep', per: 'a wider arc that hits everything in it', aug: {name: 'Whirlwind', from: 'sword', text: 'Sweeps sometimes come all the way round.'}},
      {name: 'Lunge', per: 'thrusts dash you forward (further each level)', aug: {name: 'Parry', from: 'sword', text: 'Nothing can hurt you mid-lunge.'}},
      {name: 'Javelin', per: 'every few thrusts also hurl a spectral spear (more often each level)', aug: {name: 'Blast Bolts', from: 'crossbow', text: 'Spectral spears burst where they strike.'}},
    ],
    stats: (L, A) => ({dmg: 2.6, cd: 0.7, range: 1.9 + 0.3 * lv(L, 0), arc: 25 + 15 * lv(L, 2), multi: !!A[0] || lv(L, 2) > 0, kb: 0.3, stun: 0.3,
      root: 0.12 * lv(L, 1), rootT: 1.5, rootQuake: !!A[1], spin: A[2] ? 0.2 : 0, lunge: lv(L, 3) ? 0.3 + 0.15 * lv(L, 3) : 0, lungeSafe: !!A[3],
      jav: lv(L, 4) ? {every: 6 - lv(L, 4), dmg: 2.5, blast: A[4] ? 0.7 : 0} : null}),
  onSwing: (st, X) => { sfx('swingSteel'); },
  onHit: (hits, X) => { sfx('hitSteel'); },
  // where the hand is on it, and which way it runs there
  hold: ({e, up, sw}) => ({p: [0.2 + 0.16 * e, -0.179 + up, -0.107 + sw], d: [0.38, 0.1, 0.06]}),
  draw: (D) => {
    const {f, e, up, sw, seg, steel, wood} = D;
    const th=0.16*e,a=[0.12+th,-0.2+up,-0.12+sw],b=[0.5+th,-0.1+up,-0.06+sw];
    seg(f,a,b,0.007,0.007,wood);seg(f,b,[b[0]+0.07,b[1]+0.017,b[2]+0.009],0.014,0.001,steel);
    return null;
  },
};
