// Deep Freeze: potion 42, tier 2, a debuff (throw it).
export default {
  id: 42, kind: 'potion', name: 'Deep Freeze', tier: 2, col: '#60c0ff', recipe: [5, 4], debuff: true,
  you: 'Frozen 6 s, then slowed.',
  mon: 'Frozen 15 s; fire shatters it for good.',
  drink: (c, X) => { const {psSet, youHold} = X; youHold('ice',6,'Frozen to the bone!');psSet('molasses',14)},
  splash: (s, c, X) => { const {mHold, pe} = X; mHold(s,'ice',15);pe(s,'dfz',15)},
};
