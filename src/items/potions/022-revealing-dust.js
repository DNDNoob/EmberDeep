// Revealing Dust: potion 22, tier 1, a buff (drink it).
export default {
  id: 22, kind: 'potion', name: 'Revealing Dust', tier: 1, col: '#ffffa0', recipe: ['glowcap', 'glimmer'],
  you: 'See creatures through walls for 30 s.',
  mon: 'Everyone sees it through walls.',
  drink: (c, X) => { const {psSet} = X; return psSet('xray',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'reveal',60); },
};
