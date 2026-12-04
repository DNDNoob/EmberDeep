// Corrode: potion 39, tier 1, a debuff (throw it).
export default {
  id: 39, kind: 'potion', name: 'Corrode', tier: 1, col: '#80a040', recipe: ['rust', 'water'], debuff: true,
  you: 'Your ward crumbles.',
  mon: 'Weakened: stuns last twice as long.',
  drink: (c, X) => { const {P, say} = X; if(P.ward){P.ward=0;say('Your ward stone crumbles to sand',2)}},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'weak',60); },
};
