// Catseye: potion 102, tier 1, a buff (drink it).
export default {
  id: 102, kind: 'potion', name: 'Catseye', tier: 1, col: '#b8e060', recipe: ['glowcap', 'shade'],
  you: 'See in the dark: +50% light, less fog, 60 s.',
  mon: 'Sees you from twice as far, 30 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('cat',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'keen',30); },
};
