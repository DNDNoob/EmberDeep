// The Riddler's gate: the host sends each riddle step, a guest sends a guess back.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('riddler',{
  rd:{from:'any',handle(m,from,ctx){
    const {fromHost,inRun,here,R}=ctx;
    if(fromHost&&inRun&&here&&m.d===R.depth)ctx.riddleApply(m);
  }},
  rda:{from:'any',handle(m,from,ctx){
    const {MP,inRun,here,R,F}=ctx;
    if(MP.host&&inRun&&here&&m.d===R.depth){const s=F.shades[m.i|0];if(s&&s.gate&&typeof m.g==='string')ctx.riddleJudge(s,m.g)}
  }},
});
