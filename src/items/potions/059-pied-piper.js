// Pied Piper: potion 59, tier 2, a buff (drink it).
export default {
  id: 59, kind: 'potion', name: 'Pied Piper', tier: 2, col: '#e08040', recipe: [29, 24],
  you: 'Monsters follow you without attacking, 20 s.',
  mon: 'Leads the others away.',
  area: (c, X) => { const {SPLASH, meIn, pe, pk, potMons, psSet} = X; 
      if(c.drink){for(const s of potMons(c.x,c.z,12,false)){pe(s,'pet',20);pk(s).own=c.by}return}
      const L=potMons(c.x,c.z,SPLASH,true);if(meIn(c,SPLASH))psSet('decoy',20);
      if(!L.length)return;const ld=L[0];pe(ld,'lead',20);pe(ld,'harm',20);
      for(const s of potMons(ld.x,ld.z,10,false))if(s!==ld){pe(s,'follow',20);pk(s).ldr=X.F.shades.indexOf(ld)}},
};
