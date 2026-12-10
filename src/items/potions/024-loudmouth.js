// Loudmouth: potion 24, tier 1, a debuff (throw it).
export default {
  id: 24, kind: 'potion', name: 'Loudmouth', tier: 1, col: '#ff6060', recipe: ['bat', 'rust'], debuff: true,
  you: 'Thundering footsteps that draw monsters.',
  mon: 'Screeches, easy to track.',
  drink: (c, X) => { const {psSet} = X; return psSet('loud',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'loud',30); },
};
