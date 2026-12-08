// Sleep Dust: potion 13, tier 1, a debuff (throw it).
export default {
  id: 13, kind: 'potion', name: 'Sleep Dust', tier: 1, col: '#b090e0', recipe: ['moss', 'shade'], debuff: true,
  you: 'Asleep for 4 s.',
  mon: 'Asleep for 12 s.',
  drink: (c, X) => { const {youHold} = X; return youHold('sleep',4,'So... sleepy...'); },
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'sleep',12); },
};
