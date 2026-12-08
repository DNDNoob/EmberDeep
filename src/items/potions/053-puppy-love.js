// Puppy Love: potion 53, tier 2, a buff (drink it).
export default {
  id: 53, kind: 'potion', name: 'Puppy Love', tier: 2, col: '#f0c090', recipe: [19, 15],
  you: 'A pug that monsters ignore.',
  mon: 'A pet pug that follows you.',
  drink: (c, X) => { const {FX, psSet} = X; FX.pug=60;FX.last='pug';psSet('ignored',60)},
  splash: (s, c, X) => { const {pe, pk} = X; pe(s,'pug',60);pe(s,'pet',60);pk(s).own=c.by},
};
