// Moon Gravity: potion 66, tier 2, a buff (drink it).
export default {
  id: 66, kind: 'potion', name: 'Moon Gravity', tier: 2, col: '#e0e0ff', recipe: [9, 31],
  you: 'Very low gravity.',
  mon: 'Floats up to the ceiling, 10 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('moon',30); },
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'float',10); },
};
