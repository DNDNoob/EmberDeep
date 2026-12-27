// The Wheel of Fortune and the roulette table.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {WOF_N,sliceAt} from '../wheel.js';
import {defineMessages} from './registry.js';

defineMessages('wheel',{
  wof:{from:'any',handle(m,from,ctx){
    const {inRun,WOF,wofBegin}=ctx;
    if(!inRun)return;const ok=Number.isInteger(m.i)&&m.i>=0&&m.i<WOF_N&&[m.a0,m.a1,m.dur].every(Number.isFinite)&&m.dur>3&&m.dur<30&&m.a1>m.a0&&m.a1-m.a0<400&&sliceAt(m.a1)===m.i;
    if(ok&&(WOF.done||m.re===1&&WOF.from===from))wofBegin(m,false,from);   // re: loaded dice, the spinner turns it again
  }},
  rr:{from:'host',handle(m,from,ctx){const {inRun,rrValid,rrShow}=ctx;if(inRun&&rrValid(m.s)&&(!ctx.RR||m.s.ver>ctx.RR.ver||m.s.seats.length!==ctx.RR.seats.length)){ctx.RR=m.s;rrShow()}}},
  rra:{from:'peer',handle(m,from,ctx){const {rrApply}=ctx;if(ctx.RR&&(m.a==='spin'||m.a==='shoot'))rrApply(m.a,from);}},
});
