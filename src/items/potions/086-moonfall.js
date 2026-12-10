// Moonfall: potion 86, tier 3, a buff (drink it).
import {sfx} from '../../sfx.js';
export default {
  id: 86, kind: 'potion', name: 'Moonfall', tier: 3, col: '#d0d0ff', recipe: [66, 56],
  you: 'Everything nearby is launched and slammed down, stunned.',
  mon: 'Everything nearby is launched and slammed down.',
  area: (c, X) => { const {P, POT, mHold, meIn, notUser, potBurst, potMons, tone} = X; 
      potBurst(c.x,0.3,c.z,[0.85,0.85,1],40,3);sfx('potionMoonfall');
      if(meIn(c,6,false)&&notUser(c)){P.vy=5.5;P.y=Math.max(P.y,0.001);POT.slam=1}
      for(const s of potMons(c.x,c.z,6,false)){mHold(s,'float',1.2);s.stun=Math.max(s.stun,5)}},
};
