// Iron Lungs: potion 101, tier 1, a buff (drink it).
export default {
  id: 101, kind: 'potion', name: 'Iron Lungs', tier: 1, col: '#9fd0c8', recipe: ['bat', 'bat'],
  you: 'Sprinting costs no stamina for 45 s.',
  mon: 'Never tires: +20% speed for 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('lungs',45); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'fast',20); },
};
