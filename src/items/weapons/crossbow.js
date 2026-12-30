// crossbow: a Blacksmith weapon (see src/weapons.js for the stat fields stats() returns).
import {sfx} from '../../sfx.js';
import {lv} from '../define.js';

export default {
  id: 'crossbow', name: 'Rustwind Crossbow', cost: 25, col: '#a0703a', kind: 'weapon', style: 'shot',
    blurb: 'Bolts that fly down a corridor. Hits from far away.',
    paths: [
      {name: 'Heavy Bolts', per: '+20% damage', aug: {name: 'Juggernaut', from: 'hammer', text: 'Bolts knock foes back.'}},
      {name: 'Quick Reload', per: '10% faster reload', aug: {name: 'Flurry', from: 'sword', text: 'Every third shot fires a second bolt.'}},
      {name: 'Piercing', per: 'bolts pass through one more foe', aug: {name: 'Pin', from: 'spear', text: 'The last foe a bolt passes through is pinned.'}},
      {name: 'Blast Bolts', per: 'bolts burst, hurting what is near (wider each level)', aug: {name: 'Ember', from: 'censer', text: 'Bursts set foes burning.'}},
      {name: 'Hunter\'s Mark', per: 'hit foes are marked longer and take +10% damage', aug: {name: 'Bloodletting', from: 'sword', text: 'Marked foes bleed.'}},
    ],
    stats: (L, A) => ({dmg: 3 * (1 + 0.2 * lv(L, 0)), cd: 0.9 * (1 - 0.1 * lv(L, 1)), range: 14, kb: A[0] ? 0.8 : 0.1, stun: 0.2,
      shot: {speed: 18, pierce: lv(L, 2), pinLast: !!A[2], blast: lv(L, 3) ? 0.4 + 0.15 * lv(L, 3) : 0, blastFrac: 0.4, extraEvery: A[1] ? 3 : 0},
      burn: A[3] && lv(L, 3) ? 0.5 : 0, mark: lv(L, 4) ? 3 + 2 * lv(L, 4) : 0, markBonus: 0.1 * lv(L, 4), bleed: A[4] && lv(L, 4) ? 0.4 : 0}),
  // Shot weapons call onShoot for every bolt they loose instead of onSwing and onHit.
  onShoot: (X) => { sfx('crossbow'); },
  // the hand is round the stock, behind the lock
  hold: ({e, up, sw}) => ({p: [0.15 - 0.02 * e, -0.166 + up + e * 0.01, -0.08 + sw], d: [0.18, 0.02, 0]}),
  draw: (D) => {
    const {f, e, up, sw, seg, steel, wood, dark, W} = D;
    const k=0.02*e,c=[0.24-k,-0.15+up+e*0.01,-0.08+sw];
    seg(f,[c[0]-0.12,c[1]-0.02,c[2]],[c[0]+0.06,c[1],c[2]],0.013,0.011,wood);
    seg(f,[c[0]+0.05,c[1],c[2]-0.07],[c[0]+0.03,c[1],c[2]+0.07],0.006,0.006,dark);
    seg(f,[c[0]+0.03,c[1]+0.004,c[2]-0.07],[c[0]-0.02,c[1]+0.006,c[2]],0.0015,0.0015,[0.9,0.9,0.85,5]);seg(f,[c[0]+0.03,c[1]+0.004,c[2]+0.07],[c[0]-0.02,c[1]+0.006,c[2]],0.0015,0.0015,[0.9,0.9,0.85,5]);
    if(W.cd<0.1)seg(f,[c[0]-0.02,c[1]+0.012,c[2]],[c[0]+0.09,c[1]+0.012,c[2]],0.003,0.003,steel);
    return null;
  },
};
