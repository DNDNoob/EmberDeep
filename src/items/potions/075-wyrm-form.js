// Wyrm Form: potion 75, tier 3, a buff (drink it).
export default {
  id: 75, kind: 'potion', name: 'Wyrm Form', tier: 3, col: '#ff5020', recipe: [43, 51],
  you: 'A drake: fire breath and size for 45 s.',
  mon: 'A drake that burns other monsters.',
  drink: (c, X) => { const {psSet, say} = X; psSet('wyrm',45);say('You are a drake! Fire pours from your jaws.',3)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'dragon',30); },
};
