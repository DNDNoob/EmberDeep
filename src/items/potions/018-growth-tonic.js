// Growth Tonic: potion 18, tier 1, a buff (drink it).
export default {
  id: 18, kind: 'potion', name: 'Growth Tonic', tier: 1, col: '#80c040', recipe: ['bone', 'glimmer'],
  you: 'Huge for 60 s.',
  mon: 'Huge and slow.',
  drink: (c, X) => { const {psSet} = X; return psSet('huge',60); },
  splash: (s, c, X) => { const {pe} = X; return pe(s,'huge',30); },
};
