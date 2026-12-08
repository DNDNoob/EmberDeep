// Dreamwalk: potion 80, tier 3, a buff (drink it).
export default {
  id: 80, kind: 'potion', name: 'Dreamwalk', tier: 3, col: '#b0a0ff', recipe: [46, 55],
  you: 'Sleep safe for 8 s while the whole map is revealed.',
  mon: 'Dreams for 60 s.',
  drink: (c, X) => { const {psSet, youHold} = X; youHold('dream',8,'You dream of the whole floor...');psSet('invuln',8);X.F.seen.fill(1);psSet('allmon',20)},
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'dream',60); },
};
