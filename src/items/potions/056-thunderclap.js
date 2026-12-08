// Thunderclap: potion 56, tier 2, a buff (drink it).
export default {
  id: 56, kind: 'potion', name: 'Thunderclap', tier: 2, col: '#ffff60', recipe: [24, 6],
  you: 'A shockwave throws back everything near you.',
  mon: 'Bursts in a shockwave.',
  area: (c, X) => { const {noise, potBurst, potMons, potPlace, potShove, tone} = X; 
      potBurst(c.x,0.5,c.z,[1,1,0.4],40,2);tone(60,0.9,'sawtooth',0.3,0,-30);noise(0.8,0.5,200,0.6);X.pkShake=Math.max(X.pkShake,0.6);
      potShove(c,4,6,2);
      for(const s of potMons(c.x,c.z,4,false)){const dx=s.x-c.x,dz=s.z-c.z,d=Math.hypot(dx,dz)||1;potPlace(s,s.x+dx/d*2,s.z+dz/d*2);s.stun=Math.max(s.stun,3);s.state=0}},
};
