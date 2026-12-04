// Void Cloak: potion 74, tier 3, a buff (drink it).
export default {
  id: 74, kind: 'potion', name: 'Void Cloak', tier: 3, col: '#301848', recipe: [45, 55],
  you: 'Walk through walls for 10 s.',
  mon: 'Sinks through the floor: gone.',
  drink: (c, X) => { const {psSet, say} = X; psSet('phase',10);say('You can walk through walls. Mind where you are when it ends.',3)},
  splash: (s, c, X) => { const {potKill} = X; return potKill(s,false); },
};
