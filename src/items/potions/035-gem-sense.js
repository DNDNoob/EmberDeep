// Gem Sense: potion 35, tier 1, a buff (drink it).
export default {
  id: 35, kind: 'potion', name: 'Gem Sense', tier: 1, col: '#ffd040', recipe: ['glimmer', 'water'],
  you: 'Gems show on the map.',
  mon: 'Crystallises and sheds 3 gems.',
  drink: (c, X) => { const {psSet} = X; return psSet('gems',120); },
  splash: (s, c, X) => {s.stun=Math.max(s.stun,4)},
  gems: 3,
};
