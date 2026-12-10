// Black Death: potion 78, tier 3, a debuff (throw it).
export default {
  id: 78, kind: 'potion', name: 'Black Death', tier: 3, col: '#203010', recipe: [54, 63], debuff: true,
  you: 'A plague cloud that destroys monsters, and hurts players.',
  mon: 'A plague cloud that destroys monsters, and hurts players.',
  area: (c, X) => { const {potZone} = X; potZone('plague',c,2.5,20)},
};
