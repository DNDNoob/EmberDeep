// Second Life: potion 89, tier 3, a buff (drink it).
export default {
  id: 89, kind: 'potion', name: 'Second Life', tier: 3, col: '#ff4060', recipe: [48, 47],
  you: 'Die, and come back with full hearts (once this floor).',
  mon: 'Can\'t be banished for 60 s.',
  drink: (c, X) => { const {psSet, say} = X; psSet('life',9999);say('Second Life: if you fall on this floor, you come back',3)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'nob',60); },
};
