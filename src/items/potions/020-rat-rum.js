// Rat Rum: potion 20, tier 1, a debuff (throw it).
export default {
  id: 20, kind: 'potion', name: 'Rat Rum', tier: 1, col: '#8a8070', recipe: ['pretzel', 'water'], debuff: true,
  you: 'A rat for 60 s.',
  mon: 'A rat that runs away.',
  drink: (c, X) => { const {FX} = X; FX.rat=60;FX.last='rat'},
  splash: (s, c, X) => { const {pe} = X; pe(s,'rat',60)},
};
