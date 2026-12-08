// Web-Be-Gone: potion 31, tier 1, a buff (drink it).
export default {
  id: 31, kind: 'potion', name: 'Web-Be-Gone', tier: 1, col: '#f4ecff', recipe: ['ember', 'silk'],
  you: 'Dissolves every web on you.',
  mon: 'Its silk dries up: it cannot spin webs for 20 s.',
  drink: (c, X) => { const {webClear} = X; return webClear(); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'unsilk',20); },
};
