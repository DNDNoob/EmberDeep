// Maze creatures that touch other players: the granny, fizz, slugs and spiders.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {clamp} from '../lib/math.js';
import {defineMessages} from './registry.js';

defineMessages('creatures',{
  gw:{from:'host',handle(m,from,ctx){const {inRun,here,grannyWoozy}=ctx;if(inRun&&here)grannyWoozy();}},
  slx:{from:'host',handle(m,from,ctx){
    const {inRun,here,slugNew}=ctx;
    if(inRun&&here&&ctx.F.shades.some(q=>q.type===8)){const n=Math.min(m.n|0,ctx.F.shades.length+400);while(ctx.F.shades.length<n)slugNew()}
  }},
  spe:{from:'host',handle(m,from,ctx){const {inRun,here,spiderEaten}=ctx;if(inRun&&here)spiderEaten();}},
  spl:{from:'host',handle(m,from,ctx){
    const {inRun,here}=ctx;
    if(inRun&&here&&Array.isArray(m.a))for(const q of m.a){const s=Array.isArray(q)&&ctx.F.shades[q[0]|0];if(s&&s.type===10)s.lv=clamp(q[1]|0,1,99)}
  }},
  slc:{from:'host',handle(m,from,ctx){const {inRun,here,slugOn}=ctx;if(inRun&&here&&ctx.F.shades[m.i|0]&&ctx.F.shades[m.i|0].type===8)slugOn(m.i|0);}},
  slf:{from:'peer',handle(m,from,ctx){
    const {inRun,here,slugDrop}=ctx;
    if(inRun&&here){const s=ctx.F.shades[m.i|0];if(s&&s.type===8&&s.ride&&s.rideBy===from&&Number.isFinite(+m.x)&&Number.isFinite(+m.z))slugDrop(s,+m.x,+m.z)}
  }},
  gg:{from:'host',handle(m,from,ctx){const {inRun,here,grannyGrab}=ctx;if(inRun&&here&&ctx.F.shades[m.i])grannyGrab(ctx.F.shades[m.i]);}},
  gf:{from:'peer',handle(m,from,ctx){const {inRun,here,p,grannyLet}=ctx;if(inRun&&here&&ctx.F.shades[m.i]){p.hug=false;grannyLet(ctx.F.shades[m.i],p.x,p.z)}}},
  fz:{from:'host',handle(m,from,ctx){const {inRun,here,fizzMe}=ctx;if(inRun&&here&&Number.isFinite(+m.a))fizzMe(Math.min(0.5,+m.a));}},
});
