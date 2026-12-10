// Lord of the Deep: potion 100, tier 4, a buff (drink it).
export default {
  id: 100, kind: 'potion', name: 'Lord of the Deep', tier: 4, col: '#600080', recipe: [77, 76],
  you: 'Every monster on the floor follows you for 2 minutes.',
  mon: 'Same.',
  area: (c, X) => { const {pe, pk, potMons, say} = X; say('The Lord of the Deep: every monster on the floor answers to '+(c.mine?'you':'them'),3);
      for(const s of potMons(c.x,c.z,1e4,false)){pe(s,'pet',120);pk(s).own=c.by;s.stun=0}},
  areaOnly: true,
};
