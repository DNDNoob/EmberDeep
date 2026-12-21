// Doomsayer's Draught: potion 124, tier 4, a debuff (throw it).
import {sfx} from '../../sfx.js';
export default {
  id: 124, kind: 'potion', name: 'Doomsayer\'s Draught', tier: 4, col: '#500010', recipe: [120, 78], debuff: true,
  you: 'Doomed: every monster hunts you, and wounds deal double damage, 30 s.',
  mon: 'Doom: everything within 10 m rots away (3 health a second, 10 s) at half speed.',
  area: (c, X) => { const {POT, SPLASH, TIER_K, TIER_M, meIn, pe, potBurst, potMons, psSet, say, tone} = X; 
      if(c.drink){if(c.mine){psSet('doom',30);psSet('decoy',30);say('Doomed! Everything on the floor is coming for you',3)}return}
      potBurst(c.x,0.4,c.z,[0.4,0,0.05],50,3.5);sfx('potionDoom');
      for(const s of potMons(c.x,c.z,10,false)){s.bleed={dps:3*POT.m/TIER_M[4],t:10*POT.k/TIER_K[4]};pe(s,'slow',10/TIER_K[4])}
      if(meIn(c,SPLASH))psSet('doom',30)},
};
