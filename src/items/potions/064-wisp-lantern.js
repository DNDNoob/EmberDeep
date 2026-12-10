// Wisp Lantern: potion 64, tier 2, a buff (drink it).
export default {
  id: 64, kind: 'potion', name: 'Wisp Lantern', tier: 2, col: '#60a0ff', recipe: [28, 2],
  you: 'A tame wisp lights your way.',
  mon: 'A wisp becomes your lantern.',
  drink: (c, X) => { const {psSet} = X; return psSet('lantern',120); },
  splash: (s, c, X) => { const {pe, pk} = X; if(s.type===2){pe(s,'pet',120);pe(s,'calm',120);pk(s).own=c.by}else pe(s,'glow',30)},
};
