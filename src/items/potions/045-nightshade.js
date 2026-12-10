// Nightshade: potion 45, tier 2, a buff (drink it).
export default {
  id: 45, kind: 'potion', name: 'Nightshade', tier: 2, col: '#201030', recipe: [8, 21],
  you: 'Unseen for 30 s.',
  mon: 'Unseen, and blind: it wanders.',
  drink: (c, X) => { const {psSet} = X; return psSet('invis',30); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'invis',30);pe(s,'lost',30)},
};
