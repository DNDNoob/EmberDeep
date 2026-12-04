// Medusa Gaze: potion 50, tier 2, a buff (drink it).
export default {
  id: 50, kind: 'potion', name: 'Medusa Gaze', tier: 2, col: '#a0e060', recipe: [26, 22],
  you: 'Monsters you look at freeze, for 30 s.',
  mon: 'Freezes the monsters around it.',
  drink: (c, X) => { const {psSet} = X; return psSet('medusa',30); },
  splash: (s, c, X) => { const {mHold, potMons} = X; for(const o of potMons(s.x,s.z,4,true))mHold(o,'stone',10)},
};
