// Wisp Queen: potion 84, tier 3, a buff (drink it).
export default {
  id: 84, kind: 'potion', name: 'Wisp Queen', tier: 3, col: '#4080ff', recipe: [64, 58],
  you: 'Every wisp on the floor serves you; shades flee the light.',
  mon: 'Every wisp on the floor serves you.',
  area: (c, X) => { const {pe, pk, potMons, psSet} = X; 
      if(c.drink&&c.mine){psSet('repel',60);psSet('lantern',120)}
      for(const s of potMons(c.x,c.z,1e4,false))if(s.type===2){pe(s,'pet',120);pe(s,'calm',120);pk(s).own=c.by}},
};
