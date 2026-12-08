// Thick Hide: potion 104, tier 1, a buff (drink it).
export default {
  id: 104, kind: 'potion', name: 'Thick Hide', tier: 1, col: '#a08060', recipe: ['bone', 'statue'],
  you: 'The next 2 wounds only chill you.',
  mon: 'Tough: takes half damage, 30 s.',
  drink: (c, X) => { const {POT, say} = X; POT.thick=Math.max(POT.thick,Math.round(2*POT.m));say('Thick Hide: the next '+POT.thick+' wounds will only chill you',2.5)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'tough',30); },
};
