// Statue Stare: potion 26, tier 1, a buff (drink it).
export default {
  id: 26, kind: 'potion', name: 'Statue Stare', tier: 1, col: '#d0ccc0', recipe: ['statue', 'glowcap'],
  you: 'What you look at slows down.',
  mon: 'Moves only when nobody looks.',
  drink: (c, X) => { const {psSet} = X; return psSet('stare',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'stare',30); },
};
