// Sneezing Powder: potion 32, tier 1, a debuff (throw it).
export default {
  id: 32, kind: 'potion', name: 'Sneezing Powder', tier: 1, col: '#e0d0a0', recipe: ['rust', 'pretzel'], debuff: true,
  you: 'Sneezes stop you now and then.',
  mon: 'Sneezes stop it now and then.',
  drink: (c, X) => { const {psSet} = X; return psSet('sneeze',30); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'sneeze',30); },
};
