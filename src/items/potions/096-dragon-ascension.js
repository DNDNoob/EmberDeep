// Dragon Ascension: potion 96, tier 4, a buff (drink it).
export default {
  id: 96, kind: 'potion', name: 'Dragon Ascension', tier: 4, col: '#ff3000', recipe: [75, 73],
  you: 'A great drake for 60 s: fire breath banishes shades.',
  mon: 'Burns to nothing.',
  drink: (c, X) => { const {psSet, say} = X; psSet('drake',60);psSet('wyrm',60);say('Dragon Ascension! Your fire burns shades away.',3)},
  splash: (s, c, X) => { const {potKill} = X; return potKill(s,false); },
};
