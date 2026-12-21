// Mending Tonic: potion 1, tier 1, a buff (drink it).
export default {
  id: 1, kind: 'potion', name: 'Mending Tonic', tier: 1, col: '#e8506a', recipe: ['moss', 'water'],
  you: 'Heals 6 to 12 HP.',
  mon: 'Shakes off a stun at once.',
  drink: (c, X) => { const {POT, healRoll, sfx} = X; healRoll(Math.max(1,POT.m));sfx('pick')},
  splash: (s, c, X) => {s.stun=0},
};
