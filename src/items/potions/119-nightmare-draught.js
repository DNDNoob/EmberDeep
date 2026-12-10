// Nightmare Draught: potion 119, tier 2, a debuff (throw it).
export default {
  id: 119, kind: 'potion', name: 'Nightmare Draught', tier: 2, col: '#301040', recipe: [113, 13], debuff: true,
  you: 'Your torch shrinks to a glimmer, 15 s.',
  mon: 'Terrified: flees from everything, 15 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('night',15); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'fear',15); },
};
