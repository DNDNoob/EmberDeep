// Apocalypse: potion 93, tier 4, a debuff (throw it).
import {sfx} from '../../sfx.js';
export default {
  id: 93, kind: 'potion', name: 'Apocalypse', tier: 4, col: '#400000', recipe: [78, 73], debuff: true,
  you: 'Destroys every monster on the floor over 20 s; hurts players too.',
  mon: 'Same.',
  area: (c, X) => { const {P, POT, hurt, noise, potBurst, say, tone} = X; 
      X.flashT=1;potBurst(c.x,0.5,c.z,[1,0.1,0.05],70,5);sfx('potionApocalypse');X.pkShake=1;
      say('Apocalypse. The floor is burning.',4);
      if(!P.down&&!P.away)setTimeout(()=>{if(X.state==='play'&&!P.down){P.inv=0;hurt(null)}},600);
      if(c.host)POT.apo={t:0,n:0,T:20}},
  areaOnly: true,
};
