// Warmth: potion 36, tier 1, a buff (drink it).
export default {
  id: 36, kind: 'potion', name: 'Warmth', tier: 1, col: '#ff9060', recipe: ['ember', 'frost'],
  you: 'Immune to chill and frost.',
  mon: 'Can\'t be frozen.',
  drink: (c, X) => { const {psSet} = X; return psSet('warm',120); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'warm',120);if(s.pe.ice)delete s.pe.ice},
};
