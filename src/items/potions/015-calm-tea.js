// Calm Tea: potion 15, tier 1, a buff (drink it).
export default {
  id: 15, kind: 'potion', name: 'Calm Tea', tier: 1, col: '#a0d080', recipe: ['moss', 'glowcap'],
  you: 'Steady nerves: no screen shake.',
  mon: 'Stops hunting for 15 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('calm',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'calm',15); },
};
