// Ambrosia: potion 111, tier 4, a buff (drink it).
export default {
  id: 111, kind: 'potion', name: 'Ambrosia', tier: 4, col: '#fff0c0', recipe: [108, 109],
  you: 'Full hearts, and speed, light, healing, a ward and endless stamina for 3 minutes.',
  mon: 'A champion: fast, tough and fully healed.',
  drink: (c, X) => { const {P, POT, maxHp, psSet, sfx} = X; P.hp=maxHp();for(const [k,t] of[['qsilver',180],['glow',180],['bwine',180],['ambro',180]])psSet(k,t);POT.aegis=Math.max(POT.aegis,2);psSet('aegis',180);P.fuel=100;sfx('shard')},
  splash: (s, c, X) => { const {pe} = X; pe(s,'zip',30);pe(s,'tough',30);if(s.hpMax>0)s.hp=s.hpMax},
};
