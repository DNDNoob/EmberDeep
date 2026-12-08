// Storm Flask: potion 71, tier 3, a buff (drink it).
export default {
  id: 71, kind: 'potion', name: 'Storm Flask', tier: 3, col: '#a0a0ff', recipe: [56, 41],
  you: 'You crackle: whatever touches you is stunned.',
  mon: 'Lightning chains between creatures within 8 m.',
  area: (c, X) => { const {POT, meIn, noise, potMons, psSet, tone, youHold} = X; 
      if(c.drink){if(c.mine)psSet('storm',30);return}
      tone(120,0.5,'sawtooth',0.2,0,800);noise(0.5,0.4,4000,1);
      const L=potMons(c.x,c.z,8,true);for(const s of L){s.stun=Math.max(s.stun,6);s.state=0;POT.fx.push({bolt:[c.x,c.z,s.x,s.z],t:0,life:0.5})}
      if(meIn(c,3))youHold('ice',1,'Zap!')},
};
