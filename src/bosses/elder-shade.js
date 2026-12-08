// The Elder Shade (the Shade research trial in the Mob Archive): dodge its charges, then strike while it recovers.
// States: 1 stalking, 2 winding up, 3 charging, 4 recovering (open). It wears the maze Shade's model, bigger.
import {bSet,bDist,bAim} from './kit.js';
import {mobDef} from '../mobs/index.js';
import {turnToward as turnTo} from '../lib/anim.js';

function elderShadeTick(s,dt,targets,nearest,ctx){const {bHit,bMove,bShake,bToward,bWho,sfx}=ctx;
  if(s.state===1){
    const distance=bToward(s,nearest,1.65,dt,1.15);
    if(s.t<=0&&distance<7){
      bSet(s,2,.85);s.face=bAim(s,nearest);sfx('growl');
    }
  }else if(s.state===2){
    if(s.t>.3)s.face=turnTo(s.face,bAim(s,nearest),2*dt);
    if(s.t<=0){bSet(s,3,1.0);s.hitSet=new Set()}
  }else if(s.state===3){
    const hit=bMove(s,Math.cos(s.face)*6,Math.sin(s.face)*6,dt);
    for(const t of targets)if(bDist(s,t)<s.rad+.35&&!s.hitSet.has(bWho(t))&&bHit(t))s.hitSet.add(bWho(t));
    if(hit||s.t<=0){bSet(s,4,2.6);s.vulnK=2.5;s.vt=2.6;bShake(.18,s.x,s.z)}
  }else if(s.state===4&&s.t<=0)bSet(s,1,1.1);
}
const tick=elderShadeTick;
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {MOB_CTX,spr}=ctx;

    const threatening=s.state===2||s.state===3;
    const model=mobDef(0).model({...s,state:Number(threatening),stun:s.state===4?.2:0},
      t,s.x+Math.cos(s.face),s.z+Math.sin(s.face),MOB_CTX,{scale:1.45});
    for(const [x,y,z] of model.eyes)spr(x,y,z,.13,.13,7,threatening?1:.7,.27,1,1,1);
  
};

export default {
  id:'elderShade',name:'Elder Shade',title:'Shade research trial',arena:'The Shade Trial',research:true,bi:5,
  hp:30,rad:.54,gems:20,col:'#9c72e4',armor:1,
  hint:'Dodge its charges, then strike while it recovers',intro:'The air goes still. A towering Shade turns toward you.',taunt:'A low growl rattles the lift door.',
  tick,draw,
};
