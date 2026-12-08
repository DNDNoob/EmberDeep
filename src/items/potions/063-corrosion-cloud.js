// Corrosion Cloud: potion 63, tier 2, a debuff (throw it).
export default {
  id: 63, kind: 'potion', name: 'Corrosion Cloud', tier: 2, col: '#90b030', recipe: [39, 32], debuff: true,
  you: 'Strips your ward.',
  mon: 'Stuns last three times as long.',
  drink: (c, X) => { const {P, POT, say} = X; if(P.ward){P.ward=0;say('Your ward stone dissolves',2)}POT.ps.stoneskin=0},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'weak3',60); },
};
