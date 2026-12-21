// Granny (creature type 5): "Come give granny some sugar!" A small, stooped old lady in a lavender floral dress and a pink cardigan, white
// hair in a bun, big glasses, pearls, a handbag on one arm and a perfume atomizer in the other hand. Arms wide when she is coming for you;
// the atomizer up when she puffs. About one floor in twenty (grannyPlace in src/game.js: her own dice, nothing else moves). She shuffles after
// you calling out for sugar, and when she is close she gives you a puff of her perfume: you go woozy (the view swims, you drift and slow
// down). If she then reaches you, she plants a big kiss on you, and that is a hit (1d4+4). The host runs her (state 0 roam, 1 hunt, 2 puff,
// 3 hugging someone) and sends each guest who breathes the perfume a {k:'gw'}. Her voice, the hug struggle and the woozy view touch the
// player, the camera and the audio, so they stay in src/game.js (grannyVoiceTick, grannyGrab, grannyMash, grannyWoozy...).
//   draw(s,t,ex,ez,ctx)   the lady and her perfume cloud.
//   tick(s,dt,ctx)        the host's turn (ctx.TG and ctx.MD are set by the loop).
import {walkPhase,sway,bob,blink} from '../lib/anim.js';

export const GRAN={puff:0.9,rest:4,cloud:1.9,wooze:6,hug:4.5,press:0.075,leak:0.12,line:'Come give granny some sugar!'};

function tick(s,dt,ctx){
  const {F,P,TG,MD,mpNearest,potSk,captureMobEvent,researchMobSound,los,mpSend,mazeStep,potPlace,grannyWoozy,grannyGrab}=ctx;
  const T=mpNearest(TG,s.x,s.z),cx=Math.floor(s.x),cz=Math.floor(s.z),d=MD?MD[cz*F.W+cx]:-1;
  const eu=T?Math.hypot(T.x-s.x,T.z-s.z):99,sk=T?potSk(T):1;
  s.ft=(s.ft||0)-dt;s.fs=(s.fs||0)-dt;
  if(s.state===3){   // hugging someone: she holds on until they break free (or are smothered)
    if(s.ft<=0){s.state=0;s.stun=Math.max(s.stun,2);s.calm=4}
    return;
  }
  if(s.state===2){   // a puff of perfume: everyone in the cloud goes woozy
    if(T)s.face=Math.atan2(T.z-s.z,T.x-s.x);
    if(!s.puffed&&s.ft<GRAN.puff*0.5){s.puffed=true;
      for(const t of TG){if(t.inSafe||Math.hypot(t.x-s.x,t.z-s.z)>GRAN.cloud||!los(s.x,s.z,t.x,t.z))continue;if(t.loc)grannyWoozy();else mpSend({k:'gw'},t.p.id)}}
    if(s.ft<=0){s.state=1;s.ft=GRAN.rest;s.puffed=false}
    return;
  }
  const hunt=!!T&&!T.inSafe&&d>=0&&d<=12*Math.max(sk,0.15)&&(s.calm||0)<=0;
  s.state=hunt?1:0;
  if(hunt){
    if(eu<1.5&&s.ft<=0&&los(s.x,s.z,T.x,T.z)){s.state=2;s.ft=GRAN.puff;s.puffed=false;return}
    if(eu>0.35)mazeStep(s,T.x,T.z,dt,1.75*(s.pmul||1));s.face=s.yaw;
    if(eu<0.5&&T.inv<=0&&!(T.loc?P.hug:T.p.hug)){   // she got you: a big hug, and you must struggle free
      const dx=s.x-T.x,dz=s.z-T.z,l=Math.hypot(dx,dz)||1;potPlace(s,T.x+dx/l*0.42,T.z+dz/l*0.42);s.face=Math.atan2(-dz,-dx);
      s.state=3;s.ft=GRAN.hug+1.5;captureMobEvent('behavior',s);researchMobSound(s);
      if(T.loc)grannyGrab(s);else{T.p.hug=true;setTimeout(()=>{if(T.p)T.p.hug=false},(GRAN.hug+1.5)*1000);mpSend({k:'gg',i:F.shades.indexOf(s)},T.p.id)}
    }
  }else{
    if(!s.wg||Math.hypot(s.wg[0]-s.x,s.wg[1]-s.z)<0.3||s.fs<=0){
      s.fs=7;for(let k=0;k<20;k++){const x=cx+((Math.random()*9)|0)-4,z=cz+((Math.random()*9)|0)-4;if(x>0&&z>0&&x<F.W-1&&z<F.H-1&&!F.g[z*F.W+x]&&!F.safeMask[z*F.W+x]&&!F.pocketMask[z*F.W+x]){s.wg=[x+0.5,z+0.5];break}}
    }
    if(s.wg){mazeStep(s,s.wg[0],s.wg[1],dt,0.9*(s.pmul||1));s.face=s.yaw}
  }
  if(s.calm>0)s.calm-=dt;
  s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);s.px=-1;
}

// Granny: a small, stooped old lady in a lavender floral dress and a pink cardigan, white hair in a bun, big glasses, pearls,
// a handbag on one arm and a perfume atomizer in the other hand. Arms wide when she is coming for you; the atomizer up when she puffs.
function draw(s,t,ex,ez,ctx){
  const {rYaw,rZ,subF,seg,ball,slab,limb,m3,face,fpt,spr}=ctx;
  const st=s.state|0,walk=walkPhase(s,st===1?0.09:st===0?0.05:0),puff=st===2,hug=st===1;
  const tp=Math.atan2(ez-s.z,ex-s.x),fa=hug||puff?tp:st===3?(s.face||0):(s.face||0);
  const B={p:[s.x,bob(walk,0.008,3),s.z],R:rYaw(fa),lo:[s.ph,0,0]},S=0.85,v=(x,y,z)=>[x*S,y*S,z*S];
  const dress=[0.62,0.52,0.78,2],dot=[0.95,0.85,0.95,2],card=[0.95,0.62,0.72,2],skin=[0.93,0.76,0.66,1],hair=[0.95,0.95,0.97,5],shoe=[0.2,0.14,0.1,3],
        pearl=[1,1,0.95,8],bag=[0.45,0.18,0.12,3],gold=[0.85,0.65,0.25,4],glass=[0.7,0.85,1.0,8],lip=[0.85,0.1,0.2,1],perf=[1.4,0.6,1.1,7];
  for(const z of[-1,1]){const sw=sway(walk,0.04,3,z>0?0:Math.PI);
    seg(B,v(0,0.3,z*0.05),v(sw,0.05,z*0.055),0.03*S,0.025*S,[0.85,0.72,0.62,2]);ball(B,v(sw+0.025,0.025,z*0.055),[0.05*S,0.022*S,0.032*S],shoe,true)}
  seg(B,v(0,0.12,0),v(0,0.52,0),0.17*S,0.11*S,dress);                                                 // the skirt
  for(let i=0;i<10;i++){const a=i*0.63,h=0.16+((i*7)%5)*0.07,r=(0.165-((i*7)%5)*0.012)*S;ball(B,[Math.cos(a)*r,h*S,Math.sin(a)*r],0.012*S,dot,true)}
  const U=subF(B,v(0,0.5,0),rZ(-0.28));                                                                 // stooped
  ball(U,v(0,0.12,0),[0.09*S,0.13*S,0.12*S],card);
  for(let i=0;i<5;i++)ball(U,v(0.085,0.2-i*0.012,(i-2)*0.018),0.008*S,pearl,true);
  for(const z of[-1,1])ball(U,v(0,0.21,z*0.1),[0.05*S,0.04*S,0.05*S],card,true);
  // arms: wide open when she comes for you; the atomizer raised when she puffs; the bag on the other arm
  const wrap=st===3;
  const R1=wrap?v(0.26,0.2+sway(t,0.01,9),0.05):hug?v(0.2,0.25+sway(t,0.02,5),0.24):puff?v(0.22,0.33,0.06):v(0.1,0.06,0.13);
  limb(U,v(0,0.21,0.1),wrap?v(0.14,0.2,0.2):hug?v(0.08,0.19,0.2):v(0.06,0.1,0.14),R1,0.03*S,0.026*S,0.02*S,card,card,skin,0.024*S);
  ball(U,[R1[0]+0.02*S,R1[1]+0.03*S,R1[2]],[0.022*S,0.04*S,0.022*S],perf,true);ball(U,[R1[0]-0.03*S,R1[1]+0.01*S,R1[2]],[0.02*S,0.02*S,0.02*S],[0.9,0.3,0.5,2],true);
  const L1=wrap?v(0.26,0.2+Math.cos(t*9)*0.01,-0.05):hug?v(0.2,0.25+Math.cos(t*5)*0.02,-0.24):v(0.08,0.07,-0.14);
  limb(U,v(0,0.21,-0.1),wrap?v(0.14,0.2,-0.2):hug?v(0.08,0.19,-0.2):v(0.05,0.12,-0.15),L1,0.03*S,0.026*S,0.02*S,card,card,skin,0.024*S);
  if(!hug&&!wrap){slab(U,[L1[0],L1[1]-0.07*S,L1[2]],[0.04*S,0.04*S,0.018*S],bag);seg(U,[L1[0]-0.02*S,L1[1]-0.03*S,L1[2]],[L1[0]+0.02*S,L1[1]-0.03*S,L1[2]],0.004,0.004,gold)}
  seg(U,v(0,0.24,0),v(0.01,0.29,0),0.03*S,0.028*S,skin);
  const H=subF(U,v(0.01,0.285,0),m3(rYaw(0),rZ(0.25+(st===1?sway(t,0.05,3):0))));
  const HS={p:H.p,R:H.R.map(q=>q*S)},talking=(s.talkT||0)>0;if(talking)s.talkT-=1/60;
  face(HS,{skin,blink:blink(t,0.3,s.ph,0.04),iris:[0.4,0.55,0.75],brow:hair,browH:0.006,browTilt:0.25,eyeS:0.85,nose:[0.016,0.018,0.014],ears:true,mouth:lip,mouthW:hug?0.014:0.026,talk:talking?Math.max(0,Math.sin(t*10))*0.008:0});
  ball(HS,[0.087,0.034,0],[0.008,hug?0.012:0.007,hug?0.014:0.026],lip,true);                           // puckered for a kiss
  for(const z of[-1,1]){seg(HS,[0.09,0.085,z*0.034],[0.092,0.085,z*0.034],0.022,0.022,gold);ball(HS,[0.093,0.085,z*0.034],[0.002,0.018,0.018],glass,true)}
  ball(HS,[-0.01,0.12,0],[0.088,0.06,0.09],hair);ball(HS,[-0.07,0.13,0],[0.04,0.045,0.045],hair);            // white hair, in a bun
  for(const z of[-1,1])ball(HS,[0.05,0.045,z*0.06],[0.02,0.015,0.015],[1,0.6,0.62,1],true);                 // rosy cheeks
  // the perfume cloud
  if(puff||(s.cloudT||0)>0){
    if(puff)s.cloudT=1.6;else s.cloudT-=1/60;
    const a=Math.min(1,s.cloudT);for(let i=0;i<10;i++){const q=(t*0.4+i/10)%1,ang=i*0.63+t*0.3,r=0.3+q*GRAN.cloud*0.8;
      spr(s.x+Math.cos(ang)*r,0.4+Math.sin(i*2+t)*0.25,s.z+Math.sin(ang)*r,0.5+q*0.5,0.5+q*0.5,7,1,0.6,0.85,0.22*a*(1-q*0.5),1)}
  }
  return null;
}

export default {type:5,id:'granny',hit:[1,4,4],hp:7,gems:3,mapColor:'#ff8ad0',draw,tick};
