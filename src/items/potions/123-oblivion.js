// Oblivion: potion 123, tier 4, a debuff (throw it).
import {sfx} from '../../sfx.js';
export default {
  id: 123, kind: 'potion', name: 'Oblivion', tier: 4, col: '#101018', recipe: [122, 121], debuff: true,
  you: 'You forget the whole map, and your torch gutters, 20 s.',
  mon: 'Everything within 8 m is erased.',
  area: (c, X) => { const {SPLASH, banish, meIn, potBurst, potKill, potMons, psSet, say, tone} = X; 
      if(c.drink){if(c.mine){X.F.seen.fill(0);psSet('night',20);say('Oblivion: you forget everything you have seen',3)}return}
      potBurst(c.x,0.5,c.z,[0.1,0.1,0.15],50,3);sfx('potionOblivion');
      for(const s of potMons(c.x,c.z,8,false))potKill(s,false);
      for(const s of X.F.shades)if(s.type===3&&s.x>0&&Math.hypot(s.x-c.x,s.z-c.z)<8)banish(s,true);
      if(meIn(c,SPLASH))psSet('night',20)},
};
