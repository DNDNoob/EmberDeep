// Sunburst: potion 73, tier 3, a buff (drink it).
export default {
  id: 73, kind: 'potion', name: 'Sunburst', tier: 3, col: '#fff8c0', recipe: [44, 43],
  you: 'A nova that banishes every shade in sight.',
  mon: 'A nova that banishes every shade in sight.',
  area: (c, X) => { const {banish, los, potBanish, potBurst, sfx} = X; 
      X.flashT=1;potBurst(c.x,0.6,c.z,[1,0.97,0.75],60,4);sfx('flash');
      for(const s of X.F.shades){if(s.x<0||s.dead||Math.hypot(s.x-c.x,s.z-c.z)>14||!los(c.x,c.z,s.x,s.z))continue;
        if(s.type===3)banish(s,true);else if(c.host){if(s.type===0)potBanish(s);else{s.stun=Math.max(s.stun,6);s.state=0}}}},
};
