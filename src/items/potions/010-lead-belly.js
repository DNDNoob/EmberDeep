// Lead Belly: potion 10, tier 1, a debuff (throw it).
export default {
  id: 10, kind: 'potion', name: 'Lead Belly', tier: 1, col: '#555560', recipe: ['rust', 'bone'], debuff: true,
  you: 'Can\'t jump, slower, can\'t be knocked back.',
  mon: 'Slow and heavy; wisps sink.',
  drink: (c, X) => { const {psSet} = X; return psSet('lead',25); },
  splash: (s, c, X) => { const {mHold, pe} = X; if(s.type===2)mHold(s,'stuck',10);else pe(s,'heavy',30)},
};
