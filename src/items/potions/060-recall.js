// Recall: potion 60, tier 2, a buff (drink it).
export default {
  id: 60, kind: 'potion', name: 'Recall', tier: 2, col: '#80ffff', recipe: [38, 15],
  you: 'Back to the sanctuary.',
  mon: 'Sent to a far-off hall.',
  drink: (c, X) => { const {potToSanctuary, say} = X; potToSanctuary();say('Back in the sanctuary',2)},
  splash: (s, c, X) => { const {potFar} = X; return potFar(s,15); },
};
