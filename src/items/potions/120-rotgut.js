// Rotgut: potion 120, tier 3, a debuff (throw it).
export default {
  id: 120, kind: 'potion', name: 'Rotgut', tier: 3, col: '#607020', recipe: [117, 63], debuff: true,
  you: 'Poisoned: lose 3 to 6 HP every 10 s for 30 s (never your last).',
  mon: 'Poisoned: loses 1 health a second, 15 s.',
  drink: (c, X) => { const {POT, psSet} = X; psSet('rot',30);POT.rotT=10},
  splash: (s, c, X) => { const {POT} = X; s.bleed={dps:1*POT.m,t:15*POT.k}},
};
