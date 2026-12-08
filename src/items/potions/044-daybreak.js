// Daybreak: potion 44, tier 2, a buff (drink it).
export default {
  id: 44, kind: 'potion', name: 'Daybreak', tier: 2, col: '#fff0a0', recipe: [7, 2],
  you: 'Blinding aura: shades won\'t come within 3 m.',
  mon: 'Blazes, stunning nearby shades.',
  drink: (c, X) => { const {psSet} = X; psSet('daybreak',45);psSet('repel',45)},
  splash: (s, c, X) => { const {pe, potMons} = X; pe(s,'glow',30);s.stun=Math.max(s.stun,3);for(const o of potMons(s.x,s.z,3,true))if(o.type===0)o.stun=Math.max(o.stun,5)},
};
