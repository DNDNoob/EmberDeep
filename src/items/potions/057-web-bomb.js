// Web Bomb: potion 57, tier 2, a debuff (throw it).
export default {
  id: 57, kind: 'potion', name: 'Web Bomb', tier: 2, col: '#f0f0f0', recipe: [11, 11], debuff: true,
  you: 'A web that holds everything for 10 s.',
  mon: 'A web that holds everything for 10 s.',
  area: (c, X) => { const {potZone} = X; potZone('web',c,2,10)},
};
