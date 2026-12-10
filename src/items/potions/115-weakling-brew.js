// Weakling Brew: potion 115, tier 1, a debuff (throw it).
export default {
  id: 115, kind: 'potion', name: 'Weakling Brew', tier: 1, col: '#b0a0a0', recipe: ['rust', 'rust'], debuff: true,
  you: 'Your weapon does half damage for 30 s.',
  mon: 'Vulnerable: takes double damage, 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('weak',30); },
  splash: (s, c, X) => { const {pe, pk} = X; pe(s,'vuln',20);pk(s).vm=Math.max(pk(s).vm||0,2)},
};
