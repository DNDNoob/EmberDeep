// Quicksilver: potion 105, tier 2, a buff (drink it).
export default {
  id: 105, kind: 'potion', name: 'Quicksilver', tier: 2, col: '#d0d8e8', recipe: [3, 101],
  you: '+50% speed and free sprinting for 40 s.',
  mon: '+40% speed for 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('qsilver',40); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'zip',20); },
};
