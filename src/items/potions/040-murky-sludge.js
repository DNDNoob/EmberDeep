// Murky Sludge: potion 40, tier 1, a debuff (throw it).
export default {
  id: 40, kind: 'potion', name: 'Murky Sludge', tier: 1, col: '#5a5030', recipe: null, debuff: true,
  you: 'Nothing.',
  mon: 'Slightly slowed.',
  drink: (c, X) => { const {say} = X; say('It tastes of nothing much.',1.5)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'sludge',15); },
};
