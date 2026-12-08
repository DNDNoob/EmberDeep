// Philosopher's Stone: potion 91, tier 4, a buff (drink it).
export default {
  id: 91, kind: 'potion', name: 'Philosopher\'s Stone', tier: 4, col: '#ffe060', recipe: [87, 76],
  you: 'Every monster in sight turns to gold, is banished, and drops gems.',
  mon: 'Same.',
  area: (c, X) => { const {los, mHold, pk, potBurst, potLoot, sfx} = X; 
      X.flashT=0.7;potBurst(c.x,0.5,c.z,[1,0.85,0.3],60,4);sfx('shard');
      const L=X.F.shades.filter(s=>s.x>0&&!s.dead&&s.type!==3&&Math.hypot(s.x-c.x,s.z-c.z)<14&&los(c.x,c.z,s.x,s.z));
      if(c.mine)for(const s of L)potLoot(s.x,s.z,'gem',3);
      if(c.host)for(const s of L){mHold(s,'gold',1.5);pk(s).gone=1}},
  areaOnly: true,
};
