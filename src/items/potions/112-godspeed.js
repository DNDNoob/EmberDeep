// Godspeed: potion 112, tier 4, a buff (drink it).
export default {
  id: 112, kind: 'potion', name: 'Godspeed', tier: 4, col: '#e0f0ff', recipe: [110, 79],
  you: 'Every monster on the floor moves at a quarter speed, and you are fast, 30 s.',
  mon: 'Blindingly fast, 30 s.',
  area: (c, X) => { const {SPLASH, meIn, pe, potMons, psSet, say} = X; 
      if(c.drink){if(c.mine)psSet('godspeed',30);for(const s of potMons(c.x,c.z,1e4,false))pe(s,'tslow',30);say('Godspeed: the whole floor slows to a crawl',2.5)}
      else{for(const s of potMons(c.x,c.z,SPLASH,true))pe(s,'zip',30);if(meIn(c,SPLASH))psSet('godspeed',30)}},
};
