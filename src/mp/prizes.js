// The carnival's prizes at work in the maze: one message, {k:'prize',d,op,...}, sent by whoever used one. What each op does is src/prizes/pocket.js.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('prizes',{
  prize:{from:'any',validate:m=>typeof m.op==='string'&&m.op.length<12,handle(m,from,ctx){const {inRun,here,p,prizeNet}=ctx;if(inRun&&here&&ctx.state!=='trans'&&p)prizeNet(m,from,p)}},
});
