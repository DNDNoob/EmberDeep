// Banishing Brew: potion 58, tier 2, a buff (drink it).
export default {
  id: 58, kind: 'potion', name: 'Banishing Brew', tier: 2, col: '#40ffa0', recipe: [30, 27],
  you: 'Shades that touch you are banished.',
  mon: 'Banished from this floor.',
  drink: (c, X) => { const {psSet} = X; return psSet('banish',30); },
  splash: (s, c, X) => { const {potBanish} = X; return potBanish(s); },
};
