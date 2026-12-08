// Featherdrop: potion 9, tier 1, a buff (drink it).
export default {
  id: 9, kind: 'potion', name: 'Featherdrop', tier: 1, col: '#f0f0ff', recipe: ['bat', 'moss'],
  you: 'High, floaty jumps.',
  mon: 'Floats and drifts, poor at corners.',
  drink: (c, X) => { const {psSet} = X; return psSet('feather',45); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'drift',25); },
};
