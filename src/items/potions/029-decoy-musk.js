// Decoy Musk: potion 29, tier 1, a debuff (throw it).
export default {
  id: 29, kind: 'potion', name: 'Decoy Musk', tier: 1, col: '#a07040', recipe: ['pretzel', 'shade'], debuff: true,
  you: 'Monsters follow your trail.',
  mon: 'The others hunt it instead.',
  drink: (c, X) => { const {psSet} = X; return psSet('decoy',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'decoy',20); },
};
