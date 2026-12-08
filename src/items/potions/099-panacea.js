// Panacea: potion 99, tier 4, a buff (drink it).
export default {
  id: 99, kind: 'potion', name: 'Panacea', tier: 4, col: '#ffffff', recipe: [81, 80],
  you: 'Cures everything; 3 minutes immune to curses.',
  mon: 'Undoes every effect on it.',
  drink: (c, X) => { const {POT, potCure, psSet, sfx} = X; potCure();psSet('immune',180);POT.ps.hold=0;sfx('shard')},
  splash: (s, c, X) => {s.pe=null;s.stun=0},
};
