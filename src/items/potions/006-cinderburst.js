// Cinderburst: potion 6, tier 1, a debuff (throw it).
export default {
  id: 6, kind: 'potion', name: 'Cinderburst', tier: 1, col: '#ff4a10', recipe: ['ember', 'rust'], debuff: true,
  you: 'You catch fire: a heart unless warded.',
  mon: 'Flees while burning, then stunned.',
  drink: (c, X) => { const {P, hurt, say} = X; if(P.ward){P.ward=0;say('The flames eat your ward stone',2)}else{P.inv=0;hurt(null)}},
  splash: (s, c, X) => { const {pe} = X; pe(s,'burn',4)},
};
