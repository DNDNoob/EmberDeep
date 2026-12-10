// Glowdraught: potion 7, tier 1, a buff (drink it).
export default {
  id: 7, kind: 'potion', name: 'Glowdraught', tier: 1, col: '#c8ffa0', recipe: ['glowcap', 'water'],
  you: 'You glow: double light for 60 s.',
  mon: 'Glows, seen from far away and on the map.',
  drink: (c, X) => { const {psSet} = X; return psSet('glow',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'glow',60); },
};
