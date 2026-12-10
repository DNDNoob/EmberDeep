// The moose lure: asking the host to start one and the answer.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('moose',{
  mooseLure:{from:'peer',handle(m,from,ctx){
    const {inRun,here,p,mpSend,R,startMooseLure}=ctx;
    if(!inRun||!here||!p.run||p.down||p.away||p.safe||!Number.isSafeInteger(m.q))return;
    const near=[m.x,m.z,m.yaw].every(Number.isFinite)&&Math.hypot(m.x-p.x,m.z-p.z)<1.5;
    if(p.mooseRequest!==m.q){p.mooseRequest=m.q;p.mooseResult=near&&startMooseLure(from,m.x,m.z,m.yaw)}
    mpSend({k:'mooseResult',d:R.depth,q:m.q,ok:p.mooseResult},from);
  }},
  mooseResult:{from:'host',handle(m,from,ctx){
    const {inRun,P,finishMooseSacrifice,say}=ctx;
    if(!inRun||P.moosePending?.q!==m.q||P.moosePending?.depth!==m.d)return;
    P.moosePending=null;
    if(m.ok)finishMooseSacrifice();else say('Face an open hall and try again.',2);
  }},
});
