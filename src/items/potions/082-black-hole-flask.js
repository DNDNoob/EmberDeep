// Black Hole Flask: potion 82, tier 3, a buff (drink it).
export default {
  id: 82, kind: 'potion', name: 'Black Hole Flask', tier: 3, col: '#100010', recipe: [62, 59],
  you: 'Pulls every creature in, then flings them away.',
  mon: 'Pulls every creature in, then flings them away.',
  area: (c, X) => { const {potZone} = X; potZone('hole',c,6,4)},
};
