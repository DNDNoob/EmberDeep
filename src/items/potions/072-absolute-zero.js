// Absolute Zero: potion 72, tier 3, a buff (drink it).
export default {
  id: 72, kind: 'potion', name: 'Absolute Zero', tier: 3, col: '#c0f0ff', recipe: [42, 67],
  you: 'Everything within 6 m freezes for 20 s.',
  mon: 'Everything within 6 m freezes for 20 s.',
  area: (c, X) => { const {mHold, meIn, notUser, potBurst, potMons, ps, tone, youHold} = X; 
      potBurst(c.x,0.4,c.z,[0.75,0.95,1],50,3.3);tone(2400,1.2,'sine',0.12,0,-2000);
      if(meIn(c,6,false)&&notUser(c))youHold('ice',ps('warm')?0:20,ps('warm')?'':'Absolute zero!');
      for(const s of potMons(c.x,c.z,6,false))mHold(s,'ice',20)},
};
