// Weapons: hits on creatures that the host applies, and rewards sent back.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('weapons',{
  wh:{from:'peer',handle(m,from,ctx){
    const {inRun,here,wApply}=ctx;
    if(!inRun||!here||!Array.isArray(m.h))return;for(const h of m.h.slice(0,24))if(h&&Number.isInteger(h.i)&&Number.isFinite(+h.d)&&+h.d<50)wApply(h,from);
  }},
  wk:{from:'host',handle(m,from,ctx){const {inRun,here,wReward}=ctx;if(inRun&&here)wReward(m.t|0);}},
});
