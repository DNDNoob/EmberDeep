// Elixir of Life: potion 92, tier 4, a buff (drink it).
export default {
  id: 92, kind: 'potion', name: 'Elixir of Life', tier: 4, col: '#ff2050', recipe: [89, 79],
  you: '+1 max heart for the run, full heal, can\'t die for 60 s.',
  mon: 'Heals it and makes it unbanishable.',
  drink: (c, X) => { const {P, R, maxHp, psSet, say, sfx} = X; R.hpBonus=(R.hpBonus|0)+1;P.hp=maxHp();psSet('undying',60);psSet('invuln',3);sfx('shard');say('Elixir of Life: +1 heart for this run, and you cannot die for a minute',3.5)},
  splash: (s, c, X) => { const {pe} = X; s.pe=null;pe(s,'nob',120)},
};
