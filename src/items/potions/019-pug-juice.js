// Pug Juice: potion 19, tier 1, a debuff (throw it).
export default {
  id: 19, kind: 'potion', name: 'Pug Juice', tier: 1, col: '#d8b070', recipe: ['bone', 'pretzel'], debuff: true,
  you: 'A pug for 60 s.',
  mon: 'A harmless pug.',
  drink: (c, X) => { const {FX} = X; FX.pug=60;FX.last='pug'},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'pug',60); },
};
