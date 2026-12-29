// A street event of Aritor. Copy this file, fill it in and add it to EVENTS in index.js. See "Street events" in docs/aritor.md.
import {openSpot} from './kit.js';

export default {
  id:'name',weight:1,                                     // how often it is picked against the others
  // somewhere for it to happen round the eye, as plain numbers ({x,z,...}: it goes to the whole party), or null. rand is fresh each try
  where:(ctx,eye,hour,rand)=>openSpot(ctx,eye,rand,3),
  // make the people and things with ctx.actor / ctx.prop / ctx.creature / ctx.light (they are freed for you). Keep state in ctx.E.
  // Draw no random numbers that the party does not share: use hash(ctx.seed,n)
  start(ctx,place){},
  tick(ctx,dt){return true},                              // every frame; true when it is over
  // optional: end(ctx); snap(ctx) -> state and apply(ctx,state) for what a player can change (send it with ctx.act(name)); ctx.say(name,line,actor) is said aloud; busy(ctx)
};
