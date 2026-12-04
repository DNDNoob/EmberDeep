// Golden Hour: potion 87, tier 3, a buff (drink it).
export default {
  id: 87, kind: 'potion', name: 'Golden Hour', tier: 3, col: '#ffd040', recipe: [62, 69],
  you: 'Gems x3 and a full torch for 90 s.',
  mon: 'A gold statue that drops gems.',
  drink: (c, X) => { const {P, psSet} = X; psSet('gold3',90);psSet('hearth',90);psSet('magnet',90);P.fuel=100},
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'gold',20); },
  gems: 5,
};
