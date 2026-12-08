// Gargoyle Skin: potion 49, tier 2, a buff (drink it).
export default {
  id: 49, kind: 'potion', name: 'Gargoyle Skin', tier: 2, col: '#7a7670', recipe: [25, 10],
  you: 'Can\'t be hurt or move for 10 s.',
  mon: 'Stone for 30 s.',
  drink: (c, X) => { const {youHold} = X; return youHold('stone',10,'Gargoyle skin: nothing can hurt you, and you cannot move'); },
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'stone',30); },
};
