// Titan's Draught: potion 108, tier 3, a buff (drink it).
export default {
  id: 108, kind: 'potion', name: 'Titan\'s Draught', tier: 3, col: '#c08040', recipe: [51, 106],
  you: 'Huge, +1 heart for this floor, and you shove monsters aside, 60 s.',
  mon: 'Huge, with double health.',
  drink: (c, X) => { const {P, maxHp, psSet, say} = X; psSet('titan',60);P.hp=Math.min(maxHp(),P.hp+1);say('Titan\'s Draught: +1 heart while it lasts',2.5)},
  splash: (s, c, X) => { const {pe, wMaxHp} = X; pe(s,'huge',60);if(s.hpMax>0){s.hpMax*=2;s.hp*=2}else{s.hpMax=wMaxHp(s)*2;s.hp=s.hpMax}},
};
