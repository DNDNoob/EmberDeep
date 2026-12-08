// Frostbite: potion 5, tier 1, a debuff (throw it).
export default {
  id: 5, kind: 'potion', name: 'Frostbite', tier: 1, col: '#9ad8ff', recipe: ['frost', 'water'], debuff: true,
  you: 'Frozen solid for 3 s.',
  mon: 'Frozen for 6 s.',
  drink: (c, X) => { const {youHold} = X; return youHold('ice',3,'Frozen solid!'); },
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'ice',6); },
};
