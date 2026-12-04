// Bottled Echo: potion 61, tier 2, a buff (drink it).
export default {
  id: 61, kind: 'potion', name: 'Bottled Echo', tier: 2, col: '#a0c0e0', recipe: [37, 22],
  you: 'The whole map and every creature.',
  mon: 'Its position shown to everyone.',
  drink: (c, X) => { const {psSet} = X; X.F.seen.fill(1);psSet('xray',40);psSet('allmon',40)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'reveal',120); },
};
