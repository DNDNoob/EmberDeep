// The Spider (creature type 10): a round dark abdomen with pale chevrons, a smaller head with eight glowing red eyes and two fangs, eight
// jointed legs that ripple as it runs. Bigger with every level (SPI.size). When it spins it rears its abdomen up and silk spills from it.
// Floors 9, 19, 29... have one (critterPlace in src/game.js). The host runs it: 0 wander, 1 hunt, 2 spin, 3 off to clear a corner of its
// larder, 4 back for its meal. What it does to a player (the web that builds up, being wrapped and eaten, the knock out) touches the
// player, the camera and the audio, so it stays in src/game.js (crawlPlayerTick, spiderEat, spiderEaten) and reaches this file through ctx.
// Its hit points follow SPI.hp(level), so wMaxHp in game.js keeps its own branch and this descriptor has no hp.
//   draw(s,t,ex,ez,ctx,{scale})   the body; scale is 2 in the hall trial and 1.6 in the Mob Archive.
//   tick(s,dt,ctx)                the host's turn.
import {walkPhase} from '../lib/anim.js';

export const SPI={lock:100,rate:l=>7+1.6*l,speed:l=>Math.min(1.3+0.12*l,3.6),size:l=>Math.min(0.62+0.07*l,2.4),hp:l=>4+1.5*l,retreat:l=>Math.max(4,9-0.25*l),hunt:16};

// the host: the spider hunts, spins, and when someone is wrapped tight it goes off and comes back for them (ctx.TG and ctx.MD are set by the loop)
function tick(s,dt,ctx){
  const {F,TG,MD,mpNearest,potSk,captureMobEvent,researchMobSound,mazeStep,crawlWander,spiderEat}=ctx;
  const tWeb=t=>t.loc?(ctx.P.web||0):(t.p.web||0);
  const lv=s.lv||1,sp=SPI.speed(lv)*(s.pmul||1),nos=!!(s.pe&&s.pe.unsilk>0);
  s.ft=(s.ft||0)-dt;s.fs=(s.fs||0)-dt;if(s.calm>0)s.calm-=dt;s.rad=0.22*SPI.size(lv);
  const free=TG.filter(t=>!t.inSafe),locked=free.filter(t=>tWeb(t)>=SPI.lock);
  if(s.state===3){   // off to clear a corner of its larder
    if(s.wg)mazeStep(s,s.wg[0],s.wg[1],dt,sp);s.face=s.yaw;
    if(s.ft<=0)s.state=4;
  }else if(s.state===4){   // and back for its meal
    const T=mpNearest(locked,s.x,s.z);
    if(!T)s.state=0;
    else{mazeStep(s,T.x,T.z,dt,sp*1.15);s.face=s.yaw;if(Math.hypot(T.x-s.x,T.z-s.z)<0.6)spiderEat(s,T)}
  }else if(locked.length&&(s.calm||0)<=0){
    const T=mpNearest(locked,s.x,s.z);s.state=3;s.ft=SPI.retreat(lv);s.wg=null;
    for(let k=0;k<60;k++){const x=Math.floor(T.x)+((Math.random()*19)|0)-9,z=Math.floor(T.z)+((Math.random()*19)|0)-9,i=z*F.W+x;   // a short way off, so it is never gone long
      if(x>0&&z>0&&x<F.W-1&&z<F.H-1&&!F.g[i]&&!F.safeMask[i]&&!F.pocketMask[i]&&Math.hypot(x+0.5-T.x,z+0.5-T.z)>5){s.wg=[x+0.5,z+0.5];break}}
  }else{
    const T=mpNearest(free.filter(t=>tWeb(t)<SPI.lock),s.x,s.z),cx=Math.floor(s.x),cz=Math.floor(s.z),d=MD?MD[cz*F.W+cx]:-1;
    const eu=T?Math.hypot(T.x-s.x,T.z-s.z):99;
    if(T&&d>=0&&d<=SPI.hunt*Math.max(potSk(T),0.15)&&(s.calm||0)<=0){
      if(s.state===2&&(eu>1.2||nos))s.state=1;
      else if(eu<0.55&&!nos){if(s.state!==2){captureMobEvent('behavior',s);researchMobSound(s)}s.state=2}
      else if(s.state!==2)s.state=1;
      if(eu>(s.state===2?0.32:0.25))mazeStep(s,T.x,T.z,dt,sp*(s.state===2?1.1:1));
      s.face=s.state===2?Math.atan2(T.z-s.z,T.x-s.x):s.yaw;
    }else{s.state=0;crawlWander(s,dt,sp*0.55)}
  }
  s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);s.px=-1;
}

// The spider: a round dark abdomen with pale chevrons, a smaller head with eight glowing red eyes and two fangs, eight jointed legs
// that ripple as it runs. Bigger with every level. When it spins it rears its abdomen up and silk spills from it.
function draw(s,t,ex,ez,ctx,{scale=1}={}){
  const {rYaw,subF,rZ,ball,slab,seg,fpt,spr}=ctx;
  const k=SPI.size(s.lv||1)*scale,st=s.state|0,run=st===1||st===3||st===4,spin=st===2,stun=s.stun>0;
  const gait=walkPhase(s,run?0.32:st===0?0.12:spin?0.18:0,stun);
  const B={p:[s.x,0.045*k,s.z],R:rYaw(s.face||0),lo:[s.ph,0,0]},v=(x,y,z)=>[x*k,y*k,z*k];
  const dark=[0.035,0.028,0.03,3],hair=[0.06,0.045,0.04,2],pale=[0.7,0.66,0.58,2],eye=stun?[0.3,0.1,0.1,1]:[2.2,0.25,0.15,7],fang=[0.35,0.28,0.2,4];
  const ab=subF(B,v(-0.16,0.07+(spin?0.05:0),0),rZ(spin?-0.6:-0.15));
  ball(ab,[0,0,0],[0.16*k,0.12*k,0.13*k],dark);
  for(let i=0;i<3;i++)slab(ab,v(0.02-i*0.06,0.1-i*0.012,0),[0.012*k,0.005*k,(0.06-i*0.012)*k],pale);
  ball(B,v(0,0.06,0),[0.08*k,0.06*k,0.075*k],hair);                       // the head and thorax
  for(const z of[-1,1]){ball(B,v(0.075,0.085,z*0.022),0.013*k,eye,true);ball(B,v(0.08,0.07,z*0.04),0.01*k,eye,true);ball(B,v(0.065,0.1,z*0.012),0.008*k,eye,true);ball(B,v(0.07,0.095,z*0.035),0.007*k,eye,true);
    seg(B,v(0.08,0.04,z*0.018),v(0.11,0.0,z*0.012),0.008*k,0.003*k,fang)}
  for(let i=0;i<4;i++)for(const z of[-1,1]){
    const ph=gait*3+i*1.6+(z>0?Math.PI:0),lift=run||spin?Math.max(0,Math.sin(ph))*0.05:0,sw=run?Math.cos(ph)*0.05:0;
    const ax=0.04-i*0.035,fx=ax+0.06-i*0.06+sw,hip=v(ax,0.06,z*0.05),knee=v(ax+0.02-i*0.015,0.16+lift,z*(0.16+i*0.012)),foot=v(fx,-0.04+lift*0.5,z*(0.26+i*0.01));
    seg(B,hip,knee,0.014*k,0.011*k,hair);seg(B,knee,foot,0.011*k,0.005*k,dark)
  }
  if(!stun)for(const z of[-1,1]){const p=fpt(B,v(0.08,0.08,z*0.03));spr(p[0],p[1],p[2],0.05*k,0.05*k,7,1.0,0.15,0.1,0.35,1)}
  if(spin){const p=fpt(ab,v(-0.16,0,0));for(let i=0;i<5;i++){const a=t*7+i*1.3;spr(p[0]+Math.cos(a)*0.12,p[1]+0.1+((t*1.5+i*0.2)%1)*0.35,p[2]+Math.sin(a)*0.12,0.03,0.03,7,1,1,1,0.75,1)}}
}

export default {type:10,id:'spider',hit:[1,8,3],gems:2,mapColor:'#e8e4f0',draw,tick};
