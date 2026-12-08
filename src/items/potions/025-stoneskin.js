// Stoneskin: potion 25, tier 1, a buff (drink it).
export default {
  id: 25, kind: 'potion', name: 'Stoneskin', tier: 1, col: '#9a968c', recipe: ['statue', 'water'],
  you: 'The next hit is blocked; 20% slower.',
  mon: 'Stone for 10 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('stoneskin',90); },
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'stone',10); },
};
