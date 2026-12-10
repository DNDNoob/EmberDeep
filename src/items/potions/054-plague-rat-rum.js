// Plague Rat Rum: potion 54, tier 2, a debuff (throw it).
export default {
  id: 54, kind: 'potion', name: 'Plague Rat Rum', tier: 2, col: '#506040', recipe: [20, 32], debuff: true,
  you: 'A plague rat: nearby things sicken.',
  mon: 'A plague rat that sickens monsters.',
  drink: (c, X) => { const {FX} = X; FX.plague=60;FX.dying=false},
  splash: (s, c, X) => { const {pe} = X; pe(s,'plague',45)},
};
