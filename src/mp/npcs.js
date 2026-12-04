// Walking NPCs the host steers: the gremlin, the salesman and the tickle monster.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('npcs',{
  cg:{from:'host',handle(m,from,ctx){
    const {inRun,R,cgNew}=ctx;
    if(!inRun||m.d!==R.depth)return;if(m.end){ctx.CG=null;return}
    if(![m.x,m.z,m.y].every(Number.isFinite))return;
    if(!ctx.CG)ctx.CG=cgNew(m.x,m.z);
    ctx.CG.tx=m.x;ctx.CG.tz=m.z;ctx.CG.tyaw=m.y;ctx.CG.mv=+m.m||0;ctx.CG.chew=m.c?1:0;ctx.CG.t=+m.t||0;ctx.CG.age=0;
  }},
  cgb:{from:'host',handle(m,from,ctx){const {inRun,cgBitten}=ctx;if(inRun)cgBitten();}},
  ts:{from:'host',handle(m,from,ctx){
    const {inRun,R,tsNew}=ctx;
    if(!inRun||m.d!==R.depth)return;if(m.end){ctx.TS=null;return}
    if(![m.x,m.z,m.y].every(Number.isFinite))return;
    if(!ctx.TS)ctx.TS=tsNew(m.x,m.z);
    ctx.TS.tx=m.x;ctx.TS.tz=m.z;ctx.TS.tyaw=m.y;ctx.TS.mv=+m.m||0;ctx.TS.pitching=!!m.p;ctx.TS.age=0;
  }},
  tk:{from:'host',handle(m,from,ctx){
    const {inRun,R}=ctx;
    if(!inRun||m.d!==R.depth)return;if(m.end){ctx.TK=null;return}
    if(![m.x,m.z,m.y].every(Number.isFinite))return;
    if(!ctx.TK)ctx.TK={x:m.x,z:m.z,yaw:m.y,walk:0,mv:0,gig:0,pause:0,t:0,gT:0,age:0,last:{},n:{type:'tickle',x:m.x,z:m.z,ph:1.7,used:true,lock:true,yaw:0,hy:0,hp:0}};
    ctx.TK.tx=m.x;ctx.TK.tz=m.z;ctx.TK.tyaw=m.y;ctx.TK.mv=+m.m||0;ctx.TK.gig=+m.g||0;ctx.TK.pause=m.p?1:0;ctx.TK.t=+m.t||0;ctx.TK.age=0;
  }},
});
