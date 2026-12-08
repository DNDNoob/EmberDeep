// Lucky Clover: potion 103, tier 1, a buff (drink it).
export default {
  id: 103, kind: 'potion', name: 'Lucky Clover', tier: 1, col: '#50c060', recipe: ['moss', 'glimmer'],
  you: 'Every gem has a 50% chance to count twice, 90 s.',
  mon: 'Lucky: half your blows miss it, 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('lucky',90); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'dodge',20); },
};
