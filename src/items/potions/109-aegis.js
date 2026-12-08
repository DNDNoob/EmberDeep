// Aegis: potion 109, tier 3, a buff (drink it).
export default {
  id: 109, kind: 'potion', name: 'Aegis', tier: 3, col: '#f0e0a0', recipe: [68, 69],
  you: 'The next 3 blows are blocked, 120 s.',
  mon: 'Cannot be stunned, 30 s.',
  drink: (c, X) => { const {POT, TIER_M, psSet} = X; psSet('aegis',120);POT.aegis=Math.max(POT.aegis,Math.round(3*POT.m/TIER_M[3]))},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'steady',30); },
};
