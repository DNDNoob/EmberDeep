// Wisp Lure: potion 28, tier 1, a debuff (throw it).
export default {
  id: 28, kind: 'potion', name: 'Wisp Lure', tier: 1, col: '#80c0ff', recipe: ['wisp', 'glowcap'], debuff: true,
  you: 'Wisps flock to you.',
  mon: 'Wisps flock to it.',
  drink: (c, X) => { const {psSet} = X; return psSet('wlure',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'wlure',30); },
};
