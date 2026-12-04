// Slick: potion 12, tier 1, a debuff (throw it).
export default {
  id: 12, kind: 'potion', name: 'Slick', tier: 1, col: '#60a0c0', recipe: ['silk', 'water'], debuff: true,
  you: 'No grip: you slide.',
  mon: 'Slides past corners and overshoots.',
  drink: (c, X) => { const {psSet} = X; return psSet('slick',25); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'fast',15);pe(s,'lost',15)},
};
