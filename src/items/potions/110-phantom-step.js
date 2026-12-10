// Phantom Step: potion 110, tier 3, a buff (drink it).
export default {
  id: 110, kind: 'potion', name: 'Phantom Step', tier: 3, col: '#c0d0f0', recipe: [55, 105],
  you: 'Half of all blows pass through you, 60 s.',
  mon: 'Half of all blows pass through it, 30 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('phantom',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'dodge',30); },
};
