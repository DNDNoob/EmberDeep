// Stone Garden: potion 76, tier 3, a buff (drink it).
export default {
  id: 76, kind: 'potion', name: 'Stone Garden', tier: 3, col: '#8a8680', recipe: [49, 50],
  you: 'Every monster in sight is stone for 45 s.',
  mon: 'Every monster in sight is stone for 45 s.',
  area: (c, X) => { const {mHold, potBurst, potMons} = X; for(const s of potMons(c.x,c.z,14,true))mHold(s,'stone',45);potBurst(c.x,0.5,c.z,[0.6,0.6,0.55],40,3)},
};
