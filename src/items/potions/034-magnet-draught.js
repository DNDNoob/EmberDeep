// Magnet Draught: potion 34, tier 1, a buff (drink it).
export default {
  id: 34, kind: 'potion', name: 'Magnet Draught', tier: 1, col: '#a03030', recipe: ['rust', 'glimmer'],
  you: 'Gems and items fly to you.',
  mon: 'Pulls nearby monsters into a clump.',
  drink: (c, X) => { const {psSet} = X; return psSet('magnet',30); },
  area: (c, X) => { const {SPLASH, meIn, pe, pk, potMons, psSet} = X; 
      if(c.drink)return;
      if(meIn(c,SPLASH))psSet('magnet',30);
      for(const s of potMons(c.x,c.z,6,false)){pe(s,'clump',3);Object.assign(pk(s),{cx:c.x,cz:c.z})}},
};
