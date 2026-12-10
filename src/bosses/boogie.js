// Boss 2, The Boogie Man: weapons do nothing; dance-offs (the charts are in dance-chart.js, the dance battle itself in dance.js), round
// after round, until he drops. This descriptor holds his own turn (the rounds) and his look; `dance` is what the generic arena flow in
// game.js calls to run the battle.
import {speak} from '../npc-voice.js';
import {bSet,bAim} from './kit.js';
import {danceChart,judge} from './dance-chart.js';
import {LANE_COL,danceStart,danceKey,danceTick,danceShow,danceFight,danceCam,danceSelf,disco} from './dance.js';
import {turnToward as turnTo} from '../lib/anim.js';

// 1 The Boogie Man: weapons do nothing; dance-offs (src/bosses.js charts), round after round, until he drops
const tick=(s,dt,T0,T,ctx)=>{const {F,bMove,bzAdd}=ctx;
    s.face=turnTo(s.face,bAim(s,T),2*dt);
    const cx=F.W/2,cz=F.H/2-1;if(Math.hypot(s.x-cx,s.z-cz)>0.3)bMove(s,(cx-s.x)*0.8,(cz-s.z)*0.8,dt);
    // each round: your dance (every arrow you hit hurts him), then his (every arrow is an attack: hit it to dodge). States 1 a breather,
    // 2 your dance, 3 "my turn", 4 his dance.
    const go=part=>{const seed=(Math.random()*1e9)|0,ch=danceChart(seed,s.round+(part==='him'?1:0));bzAdd({k:'ddr',seed,round:s.round,part,delay:2.4,life:2.4+ch.len+1});return 2.4+ch.len+1.2};
    if(s.state===1&&s.t<=0){s.round=(s.round|0)+1;bSet(s,2,go('you'))}
    else if(s.state===2&&s.t<=0)bSet(s,3,1.6);
    else if(s.state===3&&s.t<=0)bSet(s,4,go('him'));
    else if(s.state===4&&s.t<=0)bSet(s,1,2.2);
  };
// the Boogie Man: a long-limbed shadow in a white disco suit, sunglasses, an enormous afro, under a disco ball on a floor of lights
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {BS,F,ID3,P,R,ball,fr,hex3,limb,m3,rX,rYaw,rZ,seg,slab,spr,subF}=ctx;
    const cx=F.W/2,cz=F.H/2-1,bt=BS.dance?(performance.now()/1000-BS.dance.t0)/BS.dance.ch.beat:t*1.8;
    for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){const v=(Math.floor(bt)+x*3+z*5)%4,c=hex3(LANE_COL[(v+4)%4]),k=0.25+0.35*((x+z+Math.floor(bt))%2===0?1:0);slab({p:[cx+x,0.006,cz+z],R:ID3},[0,0,0],[0.46,0.004,0.46],[c[0]*k,c[1]*k,c[2]*k,7])}
    {const db={p:[cx,1.05,cz],R:rYaw(t*0.8)};ball(db,[0,0,0],0.13,[0.9,0.9,1,4]);seg(db,[0,0.12,0],[0,0.2,0],0.005,0.005,[0.3,0.3,0.3,4]);
      for(let i=0;i<8;i++){const a=t*0.8+i*0.785,e=0.4+0.3*Math.sin(t*3+i);spr(cx+Math.cos(a)*0.14,1.05+Math.sin(i*2.1)*0.08,cz+Math.sin(a)*0.14,0.05,0.05,7,e*2,e*2,e*2.2,1,1)}}
    const his=s.state===4,dance=s.state===2||his,sw=Math.sin(bt*Math.PI)*(his?0.2:dance?0.1:0.05),pt=Math.floor(bt*(his?2:1))%2,suit=[0.95,0.93,0.88,2],sk=[0.1,0.04,0.16,8],gl=[0.03,0.02,0.04,4];
    const B=fr(s,0,rZ(0),1.05),U=subF(B,[0,0.5,0],m3(rX(sw),rZ(-0.05)));
    for(const z of[-1,1]){const k=z>0?sw:-sw;seg(B,[0,0.5,z*0.06],[0.02,0.25,z*(0.08+Math.max(0,k))],0.05,0.045,suit);seg(B,[0.02,0.25,z*(0.08+Math.max(0,k))],[0,0.06,z*0.1],0.045,0.1,suit);slab(B,[0.03,0.03,z*0.1],[0.07,0.03,0.045],[0.95,0.75,0.2,4])}
    seg(U,[0,0,0],[0,0.3,0],0.09,0.12,suit);slab(U,[0.1,0.22,0],[0.01,0.1,0.06],sk);
    for(const z of[-1,1])slab(U,[0.11,0.27,z*0.06],[0.01,0.04,0.05],suit,rX(z*0.5));
    for(const z of[-1,1]){const up=dance?(pt===(z>0?1:0)):z>0,sh=[0,0.28,z*0.13];
      if(s.state===3&&z>0)limb(U,sh,[0.2,0.3,z*0.16],[0.42,0.34,z*0.12],0.04,0.035,0.03,suit,suit,sk,0.035);   // "my turn": he points at you
      else if(his&&up)limb(U,sh,[0.18,0.36,z*0.18],[0.36,0.42,z*0.12],0.04,0.035,0.03,suit,suit,sk,0.035);   // throwing a move at you
      else if(up)limb(U,sh,[0.05,0.45,z*0.2],[0.08,0.66,z*0.24],0.04,0.035,0.03,suit,suit,sk,0.035);
      else limb(U,sh,[0.1,0.16,z*0.22],[0.12,0.0,z*0.32],0.04,0.035,0.03,suit,suit,sk,0.035)}
    seg(U,[0,0.3,0],[0,0.36,0],0.04,0.04,sk);
    const Hd=subF(U,[0,0.44,0],rZ(Math.sin(bt*Math.PI*2)*0.08));
    ball(Hd,[0,0,0],[0.085,0.1,0.085],sk);ball(Hd,[-0.02,0.08,0],[0.2,0.17,0.2],[0.06,0.03,0.07,5]);
    slab(Hd,[0.085,0.015,0],[0.012,0.022,0.075],gl);for(const z of[-1,1])ball(Hd,[0.098,0.015,z*0.035],0.014,[2.6,0.5,2.2,7],true);
    slab(Hd,[0.08,-0.05,0],[0.01,0.008,0.035],[2,2,2,7]);   // a grin
    spr(s.x,1.0,s.z,1.6,1.6,7,0.6,0.1,0.5,0.15,1);
    const D=BS.dance;
    if(D&&D.him&&!P.down){   // every arrow of his turn is a glittering shot flying at you, arriving with its arrow
      const now=performance.now()/1000-D.t0,fx=s.x+Math.cos(s.face||0)*0.3,fz=s.z+Math.sin(s.face||0)*0.3,FL=1.3;
      for(const n of D.notes){
        const c=hex3(LANE_COL[n.lane]),left=n.t-now;
        if(!n.j&&left>0&&left<FL){const k=1-left/FL,side=(n.lane-1.5)*0.35*Math.sin(k*Math.PI);
          const x=fx+(P.x-fx)*k+side*Math.sin(s.face||0),z=fz+(P.z-fz)*k-side*Math.cos(s.face||0),y=0.85+Math.sin(k*Math.PI)*0.25-0.2*k;
          ball({p:[x,y,z],R:ID3},[0,0,0],0.05,[c[0]*2.5,c[1]*2.5,c[2]*2.5,7],true);spr(x,y,z,0.32,0.32,7,c[0],c[1],c[2],0.8,1);
          for(let q=1;q<4;q++){const k2=Math.max(0,k-q*0.04);spr(fx+(P.x-fx)*k2,0.85+Math.sin(k2*Math.PI)*0.25-0.2*k2,fz+(P.z-fz)*k2,0.12,0.12,7,c[0],c[1],c[2],0.5-q*0.12,1)}}
        else if(n.dodge&&R.time-n.dodge<0.4){const a=(R.time-n.dodge)/0.4;for(let q=0;q<6;q++){const an=q*1.05+n.lane;spr(P.x+Math.cos(an)*a*0.8,0.8+Math.sin(q*2)*a*0.4,P.z+Math.sin(an)*a*0.8,0.08,0.08,7,c[0],c[1],c[2],1-a,1)}}
        else if(n.hitT&&R.time-n.hitT<0.3){const a=(R.time-n.hitT)/0.3;spr(P.x,0.8,P.z,0.3+a,0.3+a,7,1,0.3,0.6,0.8*(1-a),1)}
      }
    }
  };
// the Disco Pit always has its song playing, from the moment you walk in
const musicAlways=(dt,ctx)=>{const {BS}=ctx;if(!BS.won)disco(ctx)};
const cue=(s,from,to,k,d,ctx)=>{const {BS,say}=ctx;
  if(to===1&&from===2){const l=BS.said.round?'Again! Faster!':'Not bad. Again!';say(l,1.6);speak(l,{speaker:'boss_boogie'});BS.said.round=1}
};

export default {
  id:'boogie',hint:'He only respects the dance',armor:1,name:'The Boogie Man',title:'He only respects the dance',arena:'The Disco Pit',bi:7,hp:420,rad:0.4,gems:30,col:'#ff4fd8',
  intro:'A disco ball turns in the dark. Somebody is waiting for a partner.',taunt:'DANCE OFF!',
  immune:true,noHintRepeat:true,
  dance:{chart:danceChart,judge,start:danceStart,key:danceKey,tick:danceTick,show:danceShow,fight:danceFight,cam:danceCam,self:danceSelf},
  tick,draw,musicAlways,cue,
};
