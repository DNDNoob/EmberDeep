// Ghost Light: potion 88, tier 3, a buff (drink it).
export default {
  id: 88, kind: 'potion', name: 'Ghost Light', tier: 3, col: '#c0e0ff', recipe: [64, 61],
  you: 'The map, every creature, and the way down.',
  mon: 'Shown to everyone for the rest of the floor.',
  drink: (c, X) => { const {psSet} = X; X.F.seen.fill(1);X.F.reveal=true;psSet('allmon',9999);psSet('xray',60)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'reveal',9999); },
};
