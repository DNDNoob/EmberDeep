// Regeneration: potion 48, tier 2, a buff (drink it).
export default {
  id: 48, kind: 'potion', name: 'Regeneration', tier: 2, col: '#ff8090', recipe: [1, 15],
  you: '3 to 6 HP back every 15 s for 2 minutes.',
  mon: 'Recovers from stuns faster.',
  drink: (c, X) => { const {POT, psSet} = X; psSet('regen',120);POT.regT=15},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'rec',60); },
};
