// Fury Brew: potion 16, tier 1, a debuff (throw it).
export default {
  id: 16, kind: 'potion', name: 'Fury Brew', tier: 1, col: '#d02020', recipe: ['ember', 'bat'], debuff: true,
  you: 'Free sprinting, but you can\'t stop running.',
  mon: 'Frenzied and faster.',
  drink: (c, X) => { const {psSet} = X; return psSet('fury',20); },
  splash: (s, c, X) => { const {pe} = X; pe(s,'frenzy',20);s.state=1;s.calm=0},
};
