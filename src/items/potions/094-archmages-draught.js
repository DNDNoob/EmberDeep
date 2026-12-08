// Archmage's Draught: potion 94, tier 4, a buff (drink it).
export default {
  id: 94, kind: 'potion', name: 'Archmage\'s Draught', tier: 4, col: '#a040ff', recipe: [71, 72],
  you: 'For 60 s thrown potions come back to you.',
  mon: 'Stuns it for 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('arch',60); },
  splash: (s, c, X) => {s.stun=Math.max(s.stun,20);s.state=0},
};
