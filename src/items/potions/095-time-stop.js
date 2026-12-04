// Time Stop: potion 95, tier 4, a buff (drink it).
export default {
  id: 95, kind: 'potion', name: 'Time Stop', tier: 4, col: '#f0e0b0', recipe: [79, 72],
  you: 'Everything but the players stops for 10 s.',
  mon: 'Same.',
  area: (c, X) => { const {POT, say, tone} = X; POT.stop=10;say('Time stops.',2.5);tone(900,1.5,'sine',0.12,0,-850)},
  areaOnly: true,
};
