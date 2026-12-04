// Berserk: potion 47, tier 2, a buff (drink it).
export default {
  id: 47, kind: 'potion', name: 'Berserk', tier: 2, col: '#ff2040', recipe: [16, 14],
  you: 'Unlimited stamina, can\'t be stunned.',
  mon: 'Attacks other monsters.',
  drink: (c, X) => { const {POT, psSet} = X; psSet('berserk',30);POT.ps.hold=0},
  splash: (s, c, X) => { const {pe} = X; pe(s,'berserk',20);s.calm=0},
};
