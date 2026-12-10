// Quickstep: potion 3, tier 1, a buff (drink it).
export default {
  id: 3, kind: 'potion', name: 'Quickstep', tier: 1, col: '#ffe040', recipe: ['bat', 'glowcap'],
  you: '+30% speed for 45 s.',
  mon: '+30% speed.',
  drink: (c, X) => { const {psSet} = X; return psSet('quick',45); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'fast',30); },
};
