// The Mimic's voice: lines it says and what it eats.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('mimic',{
  say:{from:'host',handle(m,from,ctx){const {inRun,mimicSay}=ctx;if(inRun&&typeof m.key==='string')mimicSay(m.key);}},
  eat:{from:'host',handle(m,from,ctx){const {inRun,mimicEat}=ctx;if(inRun)mimicEat();}},
  // a player ticked or unticked "Let the mimic copy my voice"
  mimicCopy:{from:'any',validate:m=>typeof m.on==='boolean',handle(m,from,ctx){ctx.mimicCopySet(from,m.on);}},
});
