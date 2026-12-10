// Giant's Brew: potion 51, tier 2, a buff (drink it).
export default {
  id: 51, kind: 'potion', name: 'Giant\'s Brew', tier: 2, col: '#60a020', recipe: [18, 10],
  you: 'Huge and shoves monsters aside.',
  mon: 'Too big for the halls: stuck.',
  drink: (c, X) => { const {psSet} = X; return psSet('huge',60); },
  splash: (s, c, X) => { const {mHold, pe} = X; pe(s,'huge',20);mHold(s,'stuck',20)},
};
