// Beastmaster: potion 77, tier 3, a buff (drink it).
export default {
  id: 77, kind: 'potion', name: 'Beastmaster', tier: 3, col: '#d09060', recipe: [53, 59],
  you: 'Up to 3 monsters become pets for 2 minutes.',
  mon: 'Up to 3 monsters become pets for 2 minutes.',
  area: (c, X) => { const {pe, pk, potMons} = X; const L=potMons(c.x,c.z,14,false).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z)).slice(0,3);
      for(const s of L){pe(s,'pet',120);pk(s).own=c.by;s.stun=0}},
};
