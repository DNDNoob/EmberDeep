// Blurwater: potion 113, tier 1, a debuff (throw it).
export default {
  id: 113, kind: 'potion', name: 'Blurwater', tier: 1, col: '#7090b0', recipe: ['water', 'water'], debuff: true,
  you: 'Your sight blurs for 20 s.',
  mon: 'Loses your trail and blunders about, 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('blur',20); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'lost',20);pe(s,'slow',20)},
};
