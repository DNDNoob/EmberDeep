// Dragonfire: potion 43, tier 2, a buff (drink it).
export default {
  id: 43, kind: 'potion', name: 'Dragonfire', tier: 2, col: '#ff6000', recipe: [6, 16],
  you: 'You breathe fire for 20 s.',
  mon: 'Bursts into flame and stuns what it touches.',
  drink: (c, X) => { const {psSet} = X; return psSet('fire',20); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'burn',6);pe(s,'fireaura',6)},
};
