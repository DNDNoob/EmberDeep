// Molasses: potion 4, tier 1, a debuff (throw it).
export default {
  id: 4, kind: 'potion', name: 'Molasses', tier: 1, col: '#7a4a20', recipe: ['moss', 'silk'], debuff: true,
  you: 'Half speed for 20 s.',
  mon: 'Half speed for 20 s.',
  drink: (c, X) => { const {psSet} = X; return psSet('molasses',20); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'slow',20); },
};
