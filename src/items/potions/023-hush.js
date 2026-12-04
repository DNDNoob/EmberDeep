// Hush: potion 23, tier 1, a buff (drink it).
export default {
  id: 23, kind: 'potion', name: 'Hush', tier: 1, col: '#404060', recipe: ['shade', 'silk'],
  you: 'Silent footsteps.',
  mon: 'Makes no sound.',
  drink: (c, X) => { const {psSet} = X; return psSet('hush',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'hush',60); },
};
