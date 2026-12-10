// Dreamless Sleep: potion 46, tier 2, a buff (drink it).
export default {
  id: 46, kind: 'potion', name: 'Dreamless Sleep', tier: 2, col: '#9070c0', recipe: [13, 15],
  you: 'A 6 s sleep that fully heals you.',
  mon: 'Asleep for 30 s.',
  drink: (c, X) => { const {POT, youHold} = X; youHold('sleep',6,'A deep, dreamless sleep...');POT.wake='heal'},
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'sleep',30); },
};
