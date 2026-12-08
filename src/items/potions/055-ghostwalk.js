// Ghostwalk: potion 55, tier 2, a buff (drink it).
export default {
  id: 55, kind: 'potion', name: 'Ghostwalk', tier: 2, col: '#d0e0ff', recipe: [23, 21],
  you: 'Invisible and silent.',
  mon: 'A harmless ghost.',
  drink: (c, X) => { const {psSet} = X; psSet('invis',30);psSet('hush',30)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'ghost',30); },
};
