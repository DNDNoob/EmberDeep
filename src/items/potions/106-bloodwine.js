// Bloodwine: potion 106, tier 2, a buff (drink it).
export default {
  id: 106, kind: 'potion', name: 'Bloodwine', tier: 2, col: '#a01830', recipe: [1, 104],
  you: '+2 hearts and slow healing for 60 s.',
  mon: 'Heals all its wounds.',
  drink: (c, X) => { const {P, POT, maxHp, psSet, sfx} = X; P.hp=Math.min(maxHp(),P.hp+Math.round(2*POT.m));psSet('bwine',60);POT.regT=10;sfx('pick')},
  splash: (s, c, X) => {s.hp=s.hpMax||s.hp;s.bleed=s.burnD=null},
};
