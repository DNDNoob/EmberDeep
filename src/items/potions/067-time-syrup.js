// Time Syrup: potion 67, tier 2, a buff (drink it).
export default {
  id: 67, kind: 'potion', name: 'Time Syrup', tier: 2, col: '#c08040', recipe: [4, 13],
  you: 'Everything near you at half speed, 20 s.',
  mon: 'Slow motion for 30 s.',
  area: (c, X) => { const {SPLASH, meIn, pe, potMons, psSet} = X; 
      if(c.drink){for(const s of potMons(c.x,c.z,6,false))pe(s,'tslow',20);if(c.mine)psSet('syrup',20);return}
      if(meIn(c,SPLASH))psSet('tslow',15);
      for(const s of potMons(c.x,c.z,SPLASH,true))pe(s,'tslow',30)},
};
