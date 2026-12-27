// mallet: the rubber mallet from the carnival's prize shelf (see src/weapons.js for the stat fields stats() returns). prize: the Blacksmith never sells
// it, but he will happily look after one you won.
import {sfx} from '../../sfx.js';
import {lv} from '../define.js';

export default {
  id: 'mallet', name: 'Rubber Mallet', cost: 40, col: '#e23b3b', kind: 'weapon', style: 'melee', prize: true,
    blurb: 'It squeaks. It barely hurts. Whatever it hits forgets what it was doing.',
    paths: [
      {name: 'Bonk', per: '+0.3 s of seeing stars', aug: {name: 'Heavy Rubber', from: 'hammer', text: 'Every fifth bonk lands twice.'}},
      {name: 'Boing', per: '+0.35 m knockback', aug: {name: 'Bounce House', from: 'spear', text: 'A foe bounced into a wall sticks there a moment.'}},
      {name: 'Encore', per: '6% faster swings', aug: {name: 'Pirouette', from: 'sword', text: 'Some swings go all the way round.'}},
      {name: 'Whack', per: '+20% damage to anything already dazed', aug: {name: 'Confetti', from: 'crossbow', text: 'A beaten foe bursts, and startles those around it.'}},
      {name: 'Showstopper', per: 'each bonk dazes everything around it (wider and longer)', aug: {name: 'Smoke Machine', from: 'censer', text: 'The dazed lose your trail.'}},
    ],
    stats: (L, A) => ({dmg: 1.4, cd: 0.55 * (1 - 0.06 * lv(L, 2)), range: 1.1, arc: 80, multi: true, kb: 0.7 + 0.35 * lv(L, 1), stun: 1.3 + 0.3 * lv(L, 0),
      every: A[0] ? 5 : 0, wallPin: A[1] ? 1.5 : 0, spin: A[2] ? 0.15 : 0, shatter: 1 + 0.2 * lv(L, 3), killShards: A[3] ? 1.5 : 0,
      quakeR: lv(L, 4) ? 0.4 + 0.2 * lv(L, 4) : 0, quakeT: 0.4 + 0.25 * lv(L, 4), quakeSmoke: !!A[4]}),
  onSwing: (st, X) => { sfx('carnSwing'); },
  onHit: (hits, X) => { sfx('carnSqueak'); X.pkShake = Math.max(X.pkShake, 0.18); },
  draw: (D) => {
    const {f, e, dir, at, seg, ball} = D, red = [0.85, 0.12, 0.13, 3], yellow = [0.95, 0.8, 0.22, 3];
    const d = dir(0.5 + 0.8 * e, 1 - 1.4 * e, 0.2);
    seg(f, at(d, -0.02), at(d, 0.1), 0.007, 0.007, yellow);
    const hd = at(d, 0.115), a = [hd[0], hd[1], hd[2] - 0.034], b = [hd[0], hd[1], hd[2] + 0.034];
    seg(f, a, b, 0.022, 0.022, red);
    for (const p of [a, b]) ball(f, p, [0.0235, 0.0235, 0.009], yellow);
    return null;
  },
};
