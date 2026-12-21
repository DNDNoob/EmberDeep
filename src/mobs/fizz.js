// Dr. Fizz (creature type 4): a two-litre bottle of cola with stubby arms and legs, a plain orange label with an angry face on it, and a
// cap that pops off to spray. About one floor in ten (the placement in src/game.js: its own dice, nothing else moves). It waddles after you,
// slower than you; when it is close it shakes itself up, then sprays a cone of foam, and every player in the cone fizzes over. The host
// runs it: 0 roam, 1 hunt, 2 spray, 3 shake. What the foam does to a player (fizzMe, the screen foam, the rattle) touches the player and
// the audio, so it stays in src/game.js and reaches this file through ctx.
//   draw(s,t,ex,ez,ctx)   the bottle; returns the point of its label face.
//   tick(s,dt,ctx)        the host's turn (ctx.TG and ctx.MD are set by the loop).
import {walkPhase,sway,bob,turnToward} from '../lib/anim.js';

export const FIZZ={range:2.6,cone:0.55,shake:0.8,spray:1.7,rest:3,rate:0.55};

// the host's turn for a Fizzler (after potions and stuns have had their say)
function tick(s,dt,ctx){
  const {F,P,TG,MD,mpNearest,potSk,captureMobEvent,researchMobSound,los,mpSend,r3,mazeStep,fizzMe,fizzRattle,noise}=ctx;
  const T=mpNearest(TG,s.x,s.z),cx=Math.floor(s.x),cz=Math.floor(s.z),d=MD?MD[cz*F.W+cx]:-1;
  const eu=T?Math.hypot(T.x-s.x,T.z-s.z):99,sk=T?potSk(T):1;
  s.ft=(s.ft||0)-dt;s.fs=(s.fs||0)-dt;
  if(s.state===3){   // shaking itself up
    s.face=T?Math.atan2(T.z-s.z,T.x-s.x):s.face;
    if(s.ft<=0){s.state=2;s.ft=FIZZ.spray;captureMobEvent('behavior',s);researchMobSound(s)}
    return;
  }
  if(s.state===2){   // spraying: everyone in the cone gets fizzed
    if(T)s.face=turnToward(s.face||0,Math.atan2(T.z-s.z,T.x-s.x),1.2*dt);
    for(const t of TG){
      if(t.inSafe)continue;const dx=t.x-s.x,dz=t.z-s.z,dd=Math.hypot(dx,dz);
      if(dd>FIZZ.range||dd<0.01)continue;
      const fx=Math.cos(s.face),fz=Math.sin(s.face);if((dx*fx+dz*fz)/dd<Math.cos(FIZZ.cone)||!los(s.x,s.z,t.x,t.z))continue;
      const amt=FIZZ.rate*dt*(1.2-dd/FIZZ.range*0.6);
      if(t.loc)fizzMe(amt);else{t.p.fzAcc=(t.p.fzAcc||0)+amt;if(t.p.fzAcc>0.08){mpSend({k:'fz',a:r3(t.p.fzAcc)},t.p.id);t.p.fzAcc=0}}
    }
    if(s.ft<=0){s.state=1;s.ft=FIZZ.rest}
    return;
  }
  // roaming and hunting: it waddles, slower than you
  const hunt=!!T&&!T.inSafe&&d>=0&&d<=11*Math.max(sk,0.15)&&(s.calm||0)<=0;
  s.state=hunt?1:0;
  if(hunt){
    if(eu<FIZZ.range*0.85&&s.ft<=0&&los(s.x,s.z,T.x,T.z)){s.state=3;s.ft=FIZZ.shake;s.face=Math.atan2(T.z-s.z,T.x-s.x);if(Math.hypot(s.x-P.x,s.z-P.z)<14)fizzRattle();return}
    if(eu>0.9){mazeStep(s,T.x,T.z,dt,2.1*(s.pmul||1));s.face=s.yaw}
  }else{
    if(!s.wg||Math.hypot(s.wg[0]-s.x,s.wg[1]-s.z)<0.3||s.fs<=0){
      s.fs=6;for(let k=0;k<20;k++){const x=cx+((Math.random()*9)|0)-4,z=cz+((Math.random()*9)|0)-4;if(x>0&&z>0&&x<F.W-1&&z<F.H-1&&!F.g[z*F.W+x]&&!F.safeMask[z*F.W+x]&&!F.pocketMask[z*F.W+x]){s.wg=[x+0.5,z+0.5];break}}
    }
    if(s.wg){mazeStep(s,s.wg[0],s.wg[1],dt,1.1*(s.pmul||1));s.face=s.yaw}
  }
  if(s.calm>0)s.calm-=dt;
  s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);s.px=-1;
  s.snd-=dt;if(s.snd<=0){s.snd=1.4+Math.random();if(Math.hypot(s.x-P.x,s.z-P.z)<9)noise(0.5,0.05,5200,1.5)}   // a constant faint fizz
}

// the bottle: a two-litre of cola with stubby arms and legs, a plain orange label with an angry face on it, and a cap that pops off to spray
function draw(s,t,ex,ez,ctx){
  const {rYaw,rZ,rX,m3,seg,ball,slab,fpt,spr}=ctx;
  const st=s.state|0,shake=st===3?sway(t,0.05,60):0,spray=st===2,walk=walkPhase(s,st<2?0.12:0);
  const fa=s.face||0,B={p:[s.x+shake*Math.cos(t*47),0.06+bob(walk,0.02,3),s.z+shake*Math.sin(t*53)],R:m3(rYaw(fa),rZ(st===2?0.25:st===3?sway(t,0.12,41):-0.05)).map(q=>q*1.5),lo:[s.ph,0,0]};   // a big bottle: about 1.1 m
  const cola=[0.22,0.08,0.03,8],plastic=[0.5,0.35,0.25,8],label=[0.72,0.38,0.08,7],white=[0.78,0.76,0.7,7],cap=[0.85,0.85,0.82,4],skin=[0.3,0.14,0.06,8],black=[0.03,0.02,0.02,8];
  // legs and petal feet
  for(const z of[-1,1]){const sw=sway(walk,0.05,3,z>0?0:Math.PI);seg(B,[0,0.12,z*0.06],[sw,0.0,z*0.075],0.025,0.02,skin);ball(B,[sw+0.02,0.005,z*0.075],[0.04,0.015,0.03],skin,true)}
  for(let i=0;i<5;i++){const a=i/5*6.283;ball(B,[Math.cos(a)*0.06,0.11,Math.sin(a)*0.06],[0.045,0.04,0.045],plastic,true)}
  // the bottle, in bands of one radius: the label is part of the wall, not a skin wrapped round it (a skin just off the surface reads
  // as a crevice to the ambient-occlusion pass at high quality, which darkened the whole label)
  seg(B,[0,0.12,0],[0,0.27,0],0.115,0.115,cola);seg(B,[0,0.27,0],[0,0.37,0],0.115,0.115,label);seg(B,[0,0.37,0],[0,0.385,0],0.115,0.115,white);
  seg(B,[0,0.385,0],[0,0.41,0],0.115,0.115,label);seg(B,[0,0.41,0],[0,0.5,0],0.115,0.115,cola);
  seg(B,[0,0.5,0],[0,0.62,0],0.115,0.04,cola);seg(B,[0,0.62,0],[0,0.68,0],0.04,0.038,plastic);
  if(!spray)seg(B,[0,0.68,0],[0,0.715,0],0.045,0.045,cap);           // the cap pops off when it sprays
  // an angry face on the label
  const fx=0.116;for(const z of[-1,1]){ball(B,[fx,0.345,z*0.035],[0.008,0.018,0.014],white,true);ball(B,[fx+0.004,0.343,z*0.033],[0.006,0.01,0.008],black,true);
    slab(B,[fx+0.002,0.37,z*0.035],[0.004,0.004,0.02],black,rX(z*0.5))}
  slab(B,[fx+0.002,0.305,0],[0.004,spray?0.016:0.006,0.03],black);
  // stubby arms, waving when it shakes
  for(const z of[-1,1]){const up=st===3?0.12+sway(t,0.05,30,z):0.02;seg(B,[0,0.42,z*0.11],[0.06,0.33+up,z*0.17],0.02,0.018,skin);ball(B,[0.06,0.33+up,z*0.17],0.022,skin,true)}
  // bubbles rising inside, and foam when it sprays
  for(let i=0;i<6;i++){const k=(t*0.8+i/6+s.ph)%1;const p=fpt(B,[Math.cos(i*2.1)*0.07,0.14+k*0.45,Math.sin(i*2.1)*0.07]);spr(p[0],p[1],p[2],0.035,0.035,7,1,0.8,0.5,0.6*(1-k),1)}
  if(spray){const tip=fpt(B,[0,0.72,0]),dir=[Math.cos(fa),Math.sin(fa)];
    for(let i=0;i<14;i++){const k=((t*3+i/14)%1),r=k*FIZZ.range,j=(Math.sin(i*7.3+t*9))*0.25*k;
      spr(tip[0]+dir[0]*r-dir[1]*j,tip[1]-k*0.35+Math.sin(i*3+t*11)*0.05,tip[2]+dir[1]*r+dir[0]*j,0.1+k*0.25,0.1+k*0.25,7,1,0.96,0.88,0.75*(1-k*0.6),0)}}
  return fpt(B,[0.12,0.345,0]);
}

export default {type:4,id:'fizz',hit:[1,6,4],hp:8,gems:4,mapColor:'#c0732a',draw,tick};
