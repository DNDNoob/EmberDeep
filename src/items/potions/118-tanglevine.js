// Tanglevine: potion 118, tier 2, a debuff (throw it).
export default {
  id: 118, kind: 'potion', name: 'Tanglevine', tier: 2, col: '#407020', recipe: [11, 4], debuff: true,
  you: 'Rooted 4 s, then slowed for 10 s.',
  mon: 'Rooted 10 s, then slowed.',
  drink: (c, X) => { const {psSet, youHold} = X; youHold('web',4,'Vines wrap your legs!');psSet('molasses',10)},
  splash: (s, c, X) => { const {mHold, pe} = X; mHold(s,'web',10);pe(s,'slow',20)},
};
