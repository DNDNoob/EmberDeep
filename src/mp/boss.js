// Boss fights: hazards, props, the start, the win and fuel.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {clamp} from '../lib/math.js';
import {defineMessages} from './registry.js';

defineMessages('boss',{
  bz:{from:'host',handle(m,from,ctx){const {inRun,here,BS}=ctx;if(inRun&&here&&ctx.F.boss&&m.h&&typeof m.h==='object'){const h={...m.h,t:0};if(!BS.hz.some(q=>q.id===h.id))BS.hz.push(h)}}},
  bsx:{from:'host',handle(m,from,ctx){const {inRun,here,bpApply}=ctx;if(inRun&&here&&ctx.F.boss)bpApply(m);}},
  bpa:{from:'any',handle(m,from,ctx){
    const {MP,inRun,here,p,bpTake,bpAct}=ctx;
    if(!MP.guest&&inRun&&here&&ctx.F.boss&&p){if(m.it!==undefined)bpTake(m.it|0,from);else bpAct(m.i|0,from,{x:p.x,z:p.z})}
  }},
  bfx2:{from:'host',handle(m,from,ctx){const {inRun,here,bpBlowFx}=ctx;if(inRun&&here&&ctx.F.boss){if(m.w==='blow')bpBlowFx(+m.x||0,+m.z||0)}}},
  bdm:{from:'any',handle(m,from,ctx){const {inRun,here,p,R}=ctx;if(inRun&&here&&p){p.dz={lane:clamp(m.l|0,0,3),t:R.time}}}},
  bst:{from:'host',handle(m,from,ctx){const {inRun,here,bossStart}=ctx;if(inRun&&here)bossStart(true);}},
  bd:{from:'host',handle(m,from,ctx){const {inRun,here,bossWin}=ctx;if(inRun&&here)bossWin();}},
  bfx:{from:'host',handle(m,from,ctx){const {inRun,here,bFuelMe}=ctx;if(inRun&&here&&m.w==='fuel')bFuelMe(Math.min(60,+m.a||0),String(m.why||'').slice(0,80));}},
});
