// Hedgehog Draught: potion 65, tier 2, a buff (drink it).
export default {
  id: 65, kind: 'potion', name: 'Hedgehog Draught', tier: 2, col: '#7a5230', recipe: [33, 11],
  you: 'A hedgehog for 60 s (Z curl, X roll).',
  mon: 'Grows spines; others avoid it.',
  drink: (c, X) => { const {FX, isTouchUi, say} = X; FX.hedge=60;setTimeout(()=>say(isTouchUi()?'A hedgehog! CURL: nothing can hurt you. ROLL: super speed.':'A hedgehog! Hold Z to curl up, X to roll.',4),1500)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'spines',30); },
};
