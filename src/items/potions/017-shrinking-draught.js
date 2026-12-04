// Shrinking Draught: potion 17, tier 1, a buff (drink it).
export default {
  id: 17, kind: 'potion', name: 'Shrinking Draught', tier: 1, col: '#ff80c0', recipe: ['silk', 'glimmer'],
  you: 'Tiny for 60 s.',
  mon: 'Tiny: half speed, its touch only chills.',
  drink: (c, X) => { const {psSet} = X; return psSet('tiny',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'tiny',30); },
};
