// The stone maze's ring seal: whoever's game sees it solved tells the room, so everyone's way down opens and everyone gets the gems.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('maze-latch',{
  lto:{from:'any',handle(m,from,ctx){
    const {inRun,here,R}=ctx;
    if(inRun&&here&&m.d===R.depth)ctx.latchOpenNet();
  }},
});
