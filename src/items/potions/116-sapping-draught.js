// Sapping Draught: potion 116, tier 1, a debuff (throw it).
export default {
  id: 116, kind: 'potion', name: 'Sapping Draught', tier: 1, col: '#806080', recipe: ['moss', 'pretzel'], debuff: true,
  you: 'Stamina drains away and will not refill, 25 s.',
  mon: 'Exhausted: keeps stopping to rest, 25 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('sap',25); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'exhaust',25); },
};
