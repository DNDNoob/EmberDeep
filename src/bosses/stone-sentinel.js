// The Stone Sentinel (the Stalker research trial in the Mob Archive): pin it with your torch, then strike while it is stone.
// States: 1 stalking, 2 winding up, 3 charging, 4 frozen in torchlight (open). It wears the maze Stalker's model, bigger.
import {bSet,bDist,bAim} from './kit.js';
import {mobDef} from '../mobs/index.js';
import {turnToward as turnTo} from '../lib/anim.js';

function stoneSentinelTick(s,dt,targets,nearest,ctx){const {bHit,bMove,bToward,bWho,mpWatched}=ctx;
  if(s.state===4){
    if(s.t<=0){s.c3=2.8;bSet(s,1,.45)}
    return;
  }
  if(s.c3<=0&&mpWatched(targets,s,true)){
    bSet(s,4,1.8);s.vulnK=2.8;s.vt=1.8;return;
  }
  if(s.state===1){
    if(bToward(s,nearest,2.1,dt,1.35)<6&&s.t<=0)bSet(s,2,.7);
  }else if(s.state===2){
    if(s.t>.25)s.face=turnTo(s.face,bAim(s,nearest),3*dt);
    if(s.t<=0){bSet(s,3,.8);s.hitSet=new Set()}
  }else if(s.state===3){
    const hit=bMove(s,Math.cos(s.face)*6.6,Math.sin(s.face)*6.6,dt);
    for(const t of targets)if(bDist(s,t)<s.rad+.35&&!s.hitSet.has(bWho(t))&&bHit(t))s.hitSet.add(bWho(t));
    if(hit||s.t<=0)bSet(s,1,.8);
  }
}
const tick=stoneSentinelTick;
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {MOB_CTX,spr}=ctx;
  mobDef(1).model(s,t,s.x+Math.cos(s.face),s.z+Math.sin(s.face),MOB_CTX,{scale:1.7});
  if(s.state===4)spr(s.x,1.1,s.z,.9,1.2,7,.24,.75,1,.32,1);
};
const cue=(s,from,to,k,d,ctx)=>{const {noise,tone}=ctx;
  if(to===2)noise(.6,.18*k,145,1.5);
  if(to===4)tone(330,.42,'triangle',.16*k,0,-130);
};
// the pillars in its arena are freestanding
const pillars=()=>[[3,3],[13,3],[3,13],[13,13]];

export default {
  id:'stoneSentinel',name:'Stone Sentinel',title:'Stalker research trial',arena:'The Stalker Trial',research:true,bi:6,
  hp:36,rad:.58,gems:24,col:'#79bdcc',armor:.35,
  hint:'Pin it with your torch, then strike while it is stone',intro:'A stone figure shifts at the edge of your torchlight.',taunt:'Stone grinds against the floor.',
  pillars,
  tick,draw,cue,
};
