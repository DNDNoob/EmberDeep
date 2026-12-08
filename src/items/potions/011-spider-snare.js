// Spider Snare: potion 11, tier 1, a debuff (throw it).
export default {
  id: 11, kind: 'potion', name: 'Spider Snare', tier: 1, col: '#e8e8e0', recipe: ['silk', 'bone'], debuff: true,
  you: 'Webbed in place for 3 s.',
  mon: 'Webbed for 8 s.',
  drink: (c, X) => { const {youHold} = X; return youHold('web',3,'Webbed!'); },
  splash: (s, c, X) => { const {mHold} = X; return mHold(s,'web',8); },
};
