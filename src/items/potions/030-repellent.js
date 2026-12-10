// Repellent: potion 30, tier 1, a buff (drink it).
export default {
  id: 30, kind: 'potion', name: 'Repellent', tier: 1, col: '#60ff90', recipe: ['rust', 'shade'],
  you: 'Shades keep away for 30 s.',
  mon: 'Other monsters keep away from it.',
  drink: (c, X) => { const {psSet} = X; return psSet('repel',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'repel',30); },
};
