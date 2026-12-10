// The ranger: kicks, results and bursts.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('ranger',{
  rangerKick:{from:'peer',handle(m,from,ctx){
    const {inRun,here,p,mpFresh,rangerReceipts,mpSend,R,rangerRewards,rangerDefeat}=ctx;
    if(!inRun||!here||!p.run||p.down||p.ko||p.safe||!mpFresh(p)||!Number.isSafeInteger(m.q)||!Number.isInteger(m.i)||![m.x,m.z,p.x,p.z].every(Number.isFinite))return;
    let receipt=rangerReceipts.get(from);
    if(receipt?.id!==m.q){
      const ok=rangerRewards.has(from)&&rangerDefeat(from,ctx.F.shades[m.i],m.x,m.z,p);
      if(ok)rangerRewards.delete(from);
      receipt={id:m.q,ok};
      rangerReceipts.set(from,receipt);
    }
    mpSend({k:'rangerResult',d:R.depth,q:m.q,ok:receipt.ok},from);
  }},
  rangerResult:{from:'host',handle(m,from,ctx){
    const {inRun,here}=ctx;
    if(!inRun||!here||!ctx.ranger?.ask||ctx.ranger.ask.id!==m.q)return;
    ctx.ranger.ask=null;
    if(m.ok)ctx.ranger.killed=true;
    else Object.assign(ctx.ranger,{target:null,attack:0,kick:0});
  }},
  rangerBurst:{from:'any',handle(m,from,ctx){
    const {inRun,here,p,mpFresh,rangerBurst}=ctx;
    if(inRun&&here&&p.run&&mpFresh(p)&&[m.x,m.y,m.z,p.x,p.z].every(Number.isFinite)&&
      Math.hypot(m.x-p.x,m.z-p.z)<12&&Math.abs(m.y-(p.y||0))<3)rangerBurst(m.x,m.y,m.z);
  }},
});
