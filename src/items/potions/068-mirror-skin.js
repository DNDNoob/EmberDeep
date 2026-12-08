// Mirror Skin: potion 68, tier 2, a buff (drink it).
export default {
  id: 68, kind: 'potion', name: 'Mirror Skin', tier: 2, col: '#e0e0f0', recipe: [25, 7],
  you: 'Monsters that hit you are stunned.',
  mon: 'Its attacks rebound on its kind.',
  drink: (c, X) => { const {psSet} = X; return psSet('mirror',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'mirror',30); },
};
