// Shadow Ink: potion 8, tier 1, a buff (drink it).
export default {
  id: 8, kind: 'potion', name: 'Shadow Ink', tier: 1, col: '#3a2050', recipe: ['shade', 'water'],
  you: 'Monsters notice you at half the distance.',
  mon: 'Nearly invisible.',
  drink: (c, X) => { const {psSet} = X; return psSet('shadow',45); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'invis',30); },
};
