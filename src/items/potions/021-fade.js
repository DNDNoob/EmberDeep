// Fade: potion 21, tier 1, a buff (drink it).
export default {
  id: 21, kind: 'potion', name: 'Fade', tier: 1, col: '#c0c0ff', recipe: ['shade', 'wisp'],
  you: 'Invisible for 20 s.',
  mon: 'Invisible but for a shimmer.',
  drink: (c, X) => { const {psSet} = X; return psSet('invis',20); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'invis',30); },
};
