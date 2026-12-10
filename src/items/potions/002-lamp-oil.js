// Lamp Oil: potion 2, tier 1, a buff (drink it).
export default {
  id: 2, kind: 'potion', name: 'Lamp Oil', tier: 1, col: '#ffa030', recipe: ['ember', 'water'],
  you: 'Refills your torch.',
  mon: 'A wisp gorges and drifts off; a shade glows.',
  drink: (c, X) => { const {P, sfx} = X; P.fuel=100;X.lowFuelSaid=false;sfx('oil')},
  splash: (s, c, X) => { const {pe, potFar} = X; if(s.type===2){potFar(s,10);s.stun=2;pe(s,'calm',20)}else pe(s,'glow',40)},
};
