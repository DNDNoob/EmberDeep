// Grave Chill: potion 121, tier 3, a debuff (throw it).
export default {
  id: 121, kind: 'potion', name: 'Grave Chill', tier: 3, col: '#a0c0d0', recipe: [42, 118], debuff: true,
  you: 'Frozen 5 s, then half speed for 15 s.',
  mon: 'Frozen 20 s and brittle: takes 4x damage.',
  drink: (c, X) => { const {psSet, youHold} = X; youHold('ice',5,'A grave chill freezes you');psSet('molasses',15)},
  splash: (s, c, X) => { const {mHold, pe, pk} = X; mHold(s,'ice',20);pe(s,'vuln',20);pk(s).vm=Math.max(pk(s).vm||0,4)},
};
