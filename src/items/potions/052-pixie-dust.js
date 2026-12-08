// Pixie Dust: potion 52, tier 2, a buff (drink it).
export default {
  id: 52, kind: 'potion', name: 'Pixie Dust', tier: 2, col: '#ffb0ff', recipe: [17, 9],
  you: 'Tiny and floaty.',
  mon: 'Tiny, floaty and harmless.',
  drink: (c, X) => { const {psSet} = X; psSet('pixie',60);psSet('tiny',60)},
  splash: (s, c, X) => { const {pe} = X; pe(s,'tiny',30);pe(s,'drift',30)},
};
