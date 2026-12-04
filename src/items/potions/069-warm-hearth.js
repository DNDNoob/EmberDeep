// Warm Hearth: potion 69, tier 2, a buff (drink it).
export default {
  id: 69, kind: 'potion', name: 'Warm Hearth', tier: 2, col: '#ff8040', recipe: [36, 2],
  you: 'Your torch can\'t run out for 2 minutes.',
  mon: 'Its chilling touch is gone.',
  drink: (c, X) => { const {psSet} = X; return psSet('hearth',120); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'harm',60); },
};
