// Mending Tonic: potion 1, tier 1, a buff (drink it).
export default {
  id: 1, kind: 'potion', name: 'Mending Tonic', tier: 1, col: '#e8506a', recipe: ['moss', 'water'],
  you: '+1 heart.',
  mon: 'Shakes off a stun at once.',
  drink: (c, X) => { const {P, POT, maxHp, sfx} = X; P.hp=Math.min(maxHp(),P.hp+Math.max(1,Math.round(POT.m)));sfx('pick')},
  splash: (s, c, X) => {s.stun=0},
};
