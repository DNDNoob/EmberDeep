// Witchfire Hex: potion 117, tier 2, a debuff (throw it).
export default {
  id: 117, kind: 'potion', name: 'Witchfire Hex', tier: 2, col: '#80ff40', recipe: [115, 6], debuff: true,
  you: 'Hexed: your next wound costs 2 hearts.',
  mon: 'Hexed: takes 2.5x damage, 20 s.',
  drink: (c, X) => { const {POT, say} = X; POT.hex=Math.max(POT.hex,1);say('Hexed! Your next wound will cost two hearts',2.5)},
  splash: (s, c, X) => { const {pe, pk} = X; pe(s,'vuln',20);pk(s).vm=Math.max(pk(s).vm||0,2.5)},
};
