// Windrunner: potion 41, tier 2, a buff (drink it).
export default {
  id: 41, kind: 'potion', name: 'Windrunner', tier: 2, col: '#e0ff80', recipe: [3, 9],
  you: 'Fast, with long jumps.',
  mon: 'Zips about and overshoots.',
  drink: (c, X) => { const {psSet} = X; return psSet('wind',45); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'zip',15);pe(s,'lost',15)},
};
