// The Turning Rings floor.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {clamp} from '../lib/math.js';
import {RINGS} from '../rings.js';
import {defineMessages} from './registry.js';

defineMessages('rings',{
  ring:{from:'host',handle(m,from,ctx){
    const {inRun,here,ringsSnap,ringsStart}=ctx;
    if(inRun&&here&&ctx.F.rings){ringsSnap(m.q);ringsStart({a:clamp(m.a|0,1,RINGS.n),b:clamp(m.b|0,1,RINGS.n),da:m.da>0?1:-1})}
  }},
  ringw:{from:'host',handle(m,from,ctx){const {inRun,here,ringsWarn}=ctx;if(inRun&&here&&ctx.F.rings)ringsWarn();}},
  ringq:{from:'host',handle(m,from,ctx){const {inRun,here,ringsSnap}=ctx;if(inRun&&here&&ctx.F.rings&&!ctx.F.rings.anim)ringsSnap(m.q);}},
});
