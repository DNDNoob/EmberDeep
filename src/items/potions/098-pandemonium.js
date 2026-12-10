// Pandemonium: potion 98, tier 4, a debuff (throw it).
export default {
  id: 98, kind: 'potion', name: 'Pandemonium', tier: 4, col: '#ff00a0', recipe: [90, 86], debuff: true,
  you: 'Spins the Wheel of Misfortune three times at once.',
  mon: 'Same.',
  area: (c, X) => { const {POT, say} = X; if(c.mine){POT.pnd=3;say('Pandemonium! The wheel spins itself. Three times.',3.5)}},
  areaOnly: true,
};
