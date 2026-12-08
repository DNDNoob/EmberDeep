// Bouncy Bones: potion 33, tier 1, a buff (drink it).
export default {
  id: 33, kind: 'potion', name: 'Bouncy Bones', tier: 1, col: '#ffffff', recipe: ['bone', 'bat'],
  you: 'Knockbacks bounce you harmlessly.',
  mon: 'Ricochets off walls.',
  drink: (c, X) => { const {psSet} = X; return psSet('bouncy',60); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'fast',15);pe(s,'lost',15)},
};
