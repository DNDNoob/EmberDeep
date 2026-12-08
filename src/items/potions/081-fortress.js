// Fortress: potion 81, tier 3, a buff (drink it).
export default {
  id: 81, kind: 'potion', name: 'Fortress', tier: 3, col: '#a09080', recipe: [49, 68],
  you: 'A stone ring that is a safe zone for 30 s.',
  mon: 'A stone ring that is a safe zone for 30 s.',
  area: (c, X) => { const {potZone} = X; potZone('fort',c,1.7,30)},
};
