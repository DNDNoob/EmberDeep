// Boss 9, The Cuckoo Clock: stands in the middle of its own face while the hands sweep the floor (jump the low minute hand, stay ahead of
// the tall hour hand), swings its pendulum at anyone close, rolls gears and flings springs. On the hour it chimes: freeze while the bird
// calls, then the bird hangs out, worn out, and you can hit it.
// States: 1 ticking, 2 rolling gears, 3 flinging springs, 4 about to strike, 5 chiming (freeze), 6 the bird hangs out (open).
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {turnToward as turnTo} from '../lib/anim.js';
import {angDiff as angD} from '../lib/anim.js';
import {clamp} from '../lib/math.js';

// 8 The Cuckoo Clock: stands in the middle of its own face while the hands sweep the floor (jump the low minute hand, stay ahead of the
// tall hour hand), swings its pendulum at anyone close, rolls gears and flings springs. On the hour it chimes: freeze while the bird
// calls, then the bird hangs out, worn out, and you can hit it.
const tick=(s,dt,T0,T,ctx)=>{const {BP,F,R,bHit,bOpen,bSpd,bzAdd,r3}=ctx;
    const sp=bSpd(s),p2=s.hp<s.hpMax*0.5;
    s.x=F.W/2;s.z=F.H/2;s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);
    if(!BP.x.hd){BP.x.hd=[-Math.PI/2,0,0,Math.PI*0.25,0,0,1];clockHands(true,p2,ctx)}
    if(p2&&!s.p2){s.p2=1;if(s.state<4)clockHands(true,true,ctx)}
    s.face=turnTo(s.face,bAim(s,T),0.9*dt);
    if(s.state<4){const pa=s.face+Math.sin(R.time*2.4)*0.9;   // the swing follows the shared clock, so everyone sees it where it hits
      for(const t of T0){const d=bDist(s,t);if(d<s.rad+1.4&&d>s.rad*0.5&&Math.abs(angD(pa,bAim(s,t)))<0.28&&!(s.pT>0)){if(bHit(t))s.pT=1}}}
    if(s.pT>0)s.pT-=dt;
    switch(s.state){
      case 1:if(s.c3<=0){bSet(s,4,1.6);s.hour=(s.hour|0)%3+1}
        else if(s.c1<=0){bSet(s,2,0.7);s.c1=p2?4:5.5}
        else if(s.c2<=0){bSet(s,3,0.6);s.c2=7}
        break;
      case 2:if(s.t<=0){for(const t of T0.length>1?T0:[T,T]){const a=bAim(s,t)+(Math.random()-0.5)*0.7;
        bzAdd({k:'roll',x:r3(s.x+Math.cos(a)*0.8),z:r3(s.z+Math.sin(a)*0.8),vx:r3(Math.cos(a)*3.2*sp),vz:r3(Math.sin(a)*3.2*sp),r:0.27,life:6})}bSet(s,1)}break;
      case 3:if(s.t<=0){for(const t of T0)for(let k=0;k<2;k++){const a=Math.random()*6.283,r=k*1.2;bzAdd({k:'mark',x:r3(clamp(t.x+Math.cos(a)*r,1.5,F.W-1.5)),z:r3(clamp(t.z+Math.sin(a)*r,1.5,F.H-1.5)),r:0.7,delay:1.2+k*0.25,c:[0.9,0.75,0.4]})}bSet(s,1)}break;
      case 4:if(s.t<=0){clockHands(false,undefined,ctx);const dur=0.9*s.hour+1.2;bzAdd({k:'freeze',life:dur,n:s.hour});bSet(s,5,dur)}break;
      case 5:if(s.t<=0){bSet(s,6,3.4);bOpen(s,0,3.4,0.14)}break;
      case 6:if(s.t<=0){bSet(s,1);s.c3=12+Math.random()*3;s.c1=Math.max(s.c1,2);clockHands(true,p2,ctx)}break;
      default:bSet(s,1);
    }
  };
// ---- the clock's hands: angle = a0 + w (time - t0), on the shared clock. Stopped while it chimes.
const handAng=(i,ctx)=>{const {BP,R}=ctx;const h=BP.x.hd;return h?h[i*3]+h[i*3+1]*(R.time-h[i*3+2]):0};
function clockHands(run,fast,ctx){const {BP,R,r2,r3}=ctx;
  const am=handAng(0,ctx),ah=handAng(1,ctx),w=run?(fast?[0.78,0.27]:[0.55,0.19]):[0,0],t=r2(R.time);
  BP.x.hd=[r3(am%(Math.PI*2)),w[0],t,r3(ah%(Math.PI*2)),w[1],t,fast?2:1];BP.dirty=true;
}
// the clock face on the floor, and its two (or three) hands
function clockFaceDraw(t,ctx){const {BP,F,ID3,ZERO3,ball,rYaw,slab,spr}=ctx;
  const cx=F.W/2,cz=F.H/2,flat={p:[0,0,0],R:ID3,lo:ZERO3},br=[1,0.75,0.3,4],dk=[0.12,0.08,0.05,8];
  ball(flat,[cx,0.004,cz],[7.3,0.002,7.3],[0.3,0.22,0.12,6],true);ball(flat,[cx,0.006,cz],[6.9,0.002,6.9],[0.42,0.38,0.3,8],true);
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2-Math.PI/2,x=cx+Math.cos(a)*6.4,z=cz+Math.sin(a)*6.4;slab({p:[x,0.01,z],R:rYaw(a)},[0,0,0],i%3?[0.35,0.006,0.07]:[0.6,0.006,0.12],dk)}
  if(!BP.x.hd)return;const n=BP.x.hd[6]||1,H=(a,len,tall,w)=>{const ux=Math.cos(a),uz=Math.sin(a),Hf={p:[cx,0,cz],R:rYaw(a),lo:ZERO3};
    if(tall){slab(Hf,[0.55+len/2,0.6,0],[len/2,0.6,0.09],[0.08,0.07,0.08,4]);slab(Hf,[0.55+len,0.6,0],[0.25,0.6,0.2],[0.08,0.07,0.08,4])}
    else{slab(Hf,[0.55+len/2,0.12,0],[len/2,0.07,0.11],br);slab(Hf,[0.55+len,0.12,0],[0.2,0.07,0.22],br,rYaw(Math.PI/4))}
    if(w)for(let i=0;i<4;i++)spr(cx+ux*(1+i*1.8),tall?1.2:0.25,cz+uz*(1+i*1.8),0.25,0.25,7,1,0.8,0.4,0.25,1)};
  const run=BP.x.hd[1]!==0;H(handAng(0,ctx),6.6,false,run);if(n>1)H(handAng(0,ctx)+Math.PI,6.6,false,run);H(handAng(1,ctx),4.4,true,false);
}
// the Cuckoo Clock: a carved wooden clock on little legs, a swinging pendulum blade, and the bird
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {ID3,R,ball,fpt,fr,rX,rYaw,rZ,seg,slab,subF}=ctx;
    const st=s.state|0,wd=[0.35,0.2,0.1,6],wl=[0.48,0.3,0.15,6],cr=[0.9,0.85,0.7,8],dk=[0.05,0.04,0.03,8],br=[1,0.75,0.3,4];
    const B=fr(s,0,rZ(st===4?Math.sin(t*25)*0.03:0),1.15);
    for(const z of[-1,1]){const k=st===1?Math.sin(t*4+(z>0?0:3))*0.06:0;seg(B,[0,0.25,z*0.1],[k,0.02,z*0.12],0.03,0.025,wd);ball(B,[k+0.03,0.02,z*0.12],[0.05,0.02,0.035],wd,true)}
    slab(B,[0,0.62,0],[0.17,0.38,0.26],wd);slab(B,[0.17,0.62,0],[0.01,0.34,0.22],wl);
    for(const z of[-1,1])slab(B,[0,1.05,z*0.13],[0.21,0.015,0.17],wl,rX(z*-0.62));
    seg(B,[0.17,0.68,0],[0.2,0.68,0],0.15,0.15,cr);
    const hr=s.stun>0?1:t*0.15,mn=s.stun>0?4:t*1.8;slab(B,[0.205,0.68+Math.cos(hr)*0.05,Math.sin(hr)*0.05],[0.005,0.06,0.01],dk,rX(-hr));slab(B,[0.205,0.68+Math.cos(mn)*0.07,Math.sin(mn)*0.07],[0.005,0.09,0.006],dk,rX(-mn));
    for(const z of[-1,1]){ball(B,[0.2,0.75,z*0.06],[0.01,0.025,0.02],dk,true);slab(B,[0.2,0.79,z*0.06],[0.005,0.006,0.03],dk,rX(z*0.5))}
    const open=st===4?Math.min(1,ag/0.4)*0.3:st===5||st===6?1:0;
    slab(B,[0.18,0.93,0],[0.01,0.06,0.05],dk);
    if(open>0){slab(B,[0.19,0.93,0.05+open*0.04],[0.005,0.06,0.025],wl);const out=st===5?0.12+Math.abs(Math.sin(t*6))*0.06:st===6?0.2:0.04*open;
      const Bd=subF(B,[0.18+out,0.93,0]);ball(Bd,[0,0,0],[0.05,0.045,0.04],[1.4,1.1,0.2,7],true);seg(Bd,[0.04,0.005,0],[0.09,0,0],0.015,0.002,[1.6,0.6,0.1,7]);ball(Bd,[0.03,0.02,0.02],0.008,dk,true)}
    else slab(B,[0.19,0.93,0],[0.005,0.06,0.05],wl);
    // the pendulum blade sweeps in front (the host works out the same swing for the hits)
    const pa=s.stun>0||st>=4?0:Math.sin(R.time*2.4)*0.9,P0=fpt(B,[0.2,0.4,0]);   // while it chimes the pendulum hangs still
    const P1=[s.x+Math.cos((s.face||0)+pa)*1.4,0.35,s.z+Math.sin((s.face||0)+pa)*1.4];
    seg({p:[0,0,0],R:ID3},P0,P1,0.012,0.012,br);ball({p:P1,R:rYaw(-((s.face||0)+pa))},[0,0,0],[0.03,0.12,0.12],[0.85,0.85,0.9,4]);
    for(const z of[-1,1]){seg(B,[0.1,0.24,z*0.08],[0.1,0.05+Math.sin(t+z)*0.03,z*0.08],0.004,0.004,dk);ball(B,[0.1,0.04+Math.sin(t+z)*0.03,z*0.08],[0.03,0.06,0.03],wd,true)}
  };
const capped=s=>{if(s.state===6)s.t=Math.min(s.t,0.3);else s.stun=0};
const drawExtra=(t,m,ctx)=>{clockFaceDraw(t,ctx)};
// the hands sweeping into you
const live=(dt,live,m,ctx)=>{const {BP,BS,F,P,PR,R,bPush,hurt,say}=ctx;
if(BP.x.hd&&live&&P.inv<=0){const cx=F.W/2,cz=F.H/2,dx=P.x-cx,dz=P.z-cz,n=BP.x.hd[6]||1;
    const hand=(a,len,low,w)=>{const ux=Math.cos(a),uz=Math.sin(a),al=dx*ux+dz*uz,off=-dx*uz+dz*ux;if(!(al>0.5&&al<len+0.6&&Math.abs(off)<0.2+PR&&(!low||P.y<0.28)))return false;
      hurt(null);const g=w>=0?1:-1;bPush(-uz*g*0.7,ux*g*0.7);return true};   // and it shoves you along ahead of it
    const wm=BP.x.hd[1],wh=BP.x.hd[4];
    if(hand(handAng(0,ctx),6.6,true,wm)||n>1&&hand(handAng(0,ctx)+Math.PI,6.6,true,wm)){if((BS.said.mh||0)<R.time-8){BS.said.mh=R.time;say('The minute hand sweeps you off your feet. Jump it!',1.8)}}
    else if(hand(handAng(1,ctx),4.4,false,wh)){if((BS.said.hh||0)<R.time-8){BS.said.hh=R.time;say('The hour hand is too tall to jump. Keep ahead of it!',1.8)}}}
};
const cue=(s,from,to,k,d,ctx)=>{const {BS,tell,tone}=ctx;
if(to===4){for(let i=0;i<4;i++)tone(1320,0.08,'triangle',0.08,i*0.3);tell(BS.said.ck?'The clock is about to strike...':'The clock is about to strike. Get close, and when the bird calls, FREEZE.',2.6);BS.said.ck=1}
    if(to===6){tone(500,0.6,'triangle',0.06,0,-250);tell('The bird hangs out, worn out. Hit it!',1.8)}if(to===2)tone(200,0.4,'square',0.05*k,0,-80)
};
// the beat under the fight: a tick of bells every eighth, and a thump every bar
const step=(b,ctx)=>{const {tone}=ctx;tone(b%2?1760:1320,0.04,'triangle',0.05);if(b%4===0)tone(55,0.25,'sine',0.18)};

export default {
  id:'cuckoo',hint:'Freeze when it calls, then hit the bird',armor:0.05,name:'The Cuckoo Clock',title:'Do not move when it strikes',arena:'The Clockworks',bi:6,hp:360,rad:0.55,gems:70,col:'#8a5a2b',
  intro:'Tick. Tock. Tick. Tock. Freeze when it calls.',taunt:'CUCKOO!',
  layout:B_OPEN([]),
  beat:{bpm:120,step},
  tick,draw,capped,drawExtra,live,cue,
  handAng,
};
