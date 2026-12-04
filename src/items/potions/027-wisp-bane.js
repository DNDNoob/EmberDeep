// Wisp Bane: potion 27, tier 1, a buff (drink it).
export default {
  id: 27, kind: 'potion', name: 'Wisp Bane', tier: 1, col: '#4060ff', recipe: ['wisp', 'ember'],
  you: 'Wisps can\'t drink your flame.',
  mon: 'A wisp fizzles out; a shade\'s chill weakens.',
  drink: (c, X) => { const {psSet} = X; return psSet('wbane',60); },
  splash: (s, c, X) => { const {pe, potKill} = X; if(s.type===2)potKill(s,false);else pe(s,'harm',30)},
};
