// Madness Brew: potion 122, tier 3, a debuff (throw it).
export default {
  id: 122, kind: 'potion', name: 'Madness Brew', tier: 3, col: '#c040a0', recipe: [119, 57], debuff: true,
  you: 'Your controls are reversed and the world swims, 30 s.',
  mon: 'Mad: attacks the other monsters, 30 s.',
  drink: (c, X) => { const {FX, P, POT} = X; FX.moon=Math.max(FX.moon,30*POT.k);P.woozy=Math.max(P.woozy||0,30*POT.k)},
  splash: (s, c, X) => { const {pe} = X; pe(s,'berserk',30);s.calm=0},
};
