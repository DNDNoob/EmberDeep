// censer: a Blacksmith weapon (see src/weapons.js for the stat fields stats() returns).
import {sfx} from '../../sfx.js';
import {lv} from '../define.js';

export default {
  id: 'censer', name: 'Ember Censer', cost: 30, col: '#d08a30', kind: 'weapon', style: 'melee',
    blurb: 'A burning censer on a chain. Its holy light sears shades and wisps.',
    paths: [
      {name: 'Radiance', per: '+25% damage to shades, wisps and watchers', aug: {name: 'Hunter\'s Mark', from: 'crossbow', text: 'Shades you strike are marked.'}},
      {name: 'Smoke', per: 'struck foes lose your trail for longer', aug: {name: 'Pin', from: 'spear', text: 'Smoked foes are slowed too.'}},
      {name: 'Ember', per: 'hits burn: +0.25 damage a second for 3 s', aug: {name: 'Blast Bolts', from: 'crossbow', text: 'A burning foe bursts when it dies.'}},
      {name: 'Sacred Aura', per: 'foes within a metre of you take damage every second', aug: {name: 'Quake', from: 'hammer', text: 'The aura pulses, stunning foes around you every 6 s.'}},
      {name: 'Kindling', per: 'each hit feeds your torch', aug: {name: 'Flurry', from: 'sword', text: 'Swings come 20% faster.'}},
    ],
    stats: (L, A) => ({dmg: 1.6, cd: 0.6 * (A[4] ? 0.8 : 1), range: 1.55, arc: 140, multi: true, kb: 0.25, stun: 0.3, light: 2 * (1 + 0.25 * lv(L, 0)), markShade: !!A[0],
      smoke: lv(L, 1) ? 2 + lv(L, 1) : 0, slowSmoke: !!A[1], burn: 0.25 * lv(L, 2), killBlast: A[2] && lv(L, 2) ? 2.5 : 0,
      aura: 0.3 * lv(L, 3), auraPulse: A[3] && lv(L, 3) ? 6 : 0, fuel: 2 * lv(L, 4)}),
  onSwing: (st, X) => { sfx('swingSteel'); },
  onHit: (hits, X) => { sfx('hitSteel'); },
  // Returns the point the censer's glow is drawn at.
  // the end of the chain is in the fist
  hold: ({h}) => ({p: h, d: [0.15, 1, 0.1]}),
  draw: (D) => {
    const {t, f, h, p, e, seg, ball, fpt, brass} = D;
    const sa=Math.sin(t*2.2)*0.25+(1-2*e)*0.9*(p>0?1:0),L=0.06,c=[h[0]+Math.sin(sa)*0.05,h[1]-L*Math.cos(sa*0.5),h[2]+Math.sin(sa)*0.06];
    for(let i=1;i<6;i++){const k=i/6;ball(f,[h[0]+(c[0]-h[0])*k,h[1]+(c[1]-h[1])*k,h[2]+(c[2]-h[2])*k],0.004,brass,true)}
    ball(f,c,0.02,brass);ball(f,[c[0],c[1]+0.008,c[2]],[0.014,0.005,0.014],[2.4,1.1,0.3,7],true);
    return fpt(f,c);
  },
};
