// Hawk's Eye: potion 107, tier 2, a buff (drink it).
export default {
  id: 107, kind: 'potion', name: 'Hawk\'s Eye', tier: 2, col: '#e0b040', recipe: [102, 37],
  you: 'The halls around you map themselves, and you see creatures through walls, 60 s.',
  mon: 'Knows where you are through walls, 30 s.',
  drink: (c, X) => { const {psSet} = X; psSet('hawk',60);psSet('xray',60)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'keen',30); },
};
