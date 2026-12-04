// Midas Touch: potion 62, tier 2, a buff (drink it).
export default {
  id: 62, kind: 'potion', name: 'Midas Touch', tier: 2, col: '#ffc020', recipe: [35, 34],
  you: 'Gems count double and fly to you.',
  mon: 'Turns to gold and drops gems.',
  drink: (c, X) => { const {psSet} = X; psSet('midas',60);psSet('magnet',60)},
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'gold',15); },
  gems: 4,
};
