// Boss 5, Mother Tallow: she goes round snuffing the candelabras (and so do her candlelings). While four or more burn she stands in the
// light and can be hurt; in the dark she cannot. Relight them. Hurt her enough in one go and she flares and blows most of them out.
// States: 1 prowling, 2 snuffing a candelabra, 3 blowing out a cone, 4 calling down wax, 5 lighting her little ones, 6 recovering, 7 flaring.
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {turnToward as turnTo} from '../lib/anim.js';
import {clamp} from '../lib/math.js';

// 4 Mother Tallow: she goes round snuffing the candelabras (and so do her candlelings). While four or more burn she stands in the light
// and can be hurt; in the dark she cannot. Relight them. Hurt her enough in one go and she flares and blows most of them out.
const tick=(s,dt,T0,T,ctx)=>{const {BP,F,bAdds,bNearProp,bSpd,bToward,bpSound,bzAdd,r3}=ctx;
    const sp=bSpd(s),p2=s.hp<s.hpMax*0.5;
    switch(s.state){
      case 1:{
        if(!s.sum1&&s.hp<s.hpMax*0.65||s.sum1&&!s.sum2&&s.hp<s.hpMax*0.35){if(s.sum1)s.sum2=1;else s.sum1=1;bSet(s,5,1.2);return}
        const c=s.c2<=0?bNearProp(s,'cand',p=>p.st===1):null;
        if(c){if(bToward(s,c,1.35*sp,dt,0.85)<0.95){s.cand=c.i;bSet(s,2,0.9);break}}
        else bToward(s,T,1.0*sp,dt,1.6);
        if(s.c1<=0&&bDist(s,T)<5.5){bSet(s,3,0.8);s.c1=7.5}
        else if(s.c3<=0){bSet(s,4,0.7);s.c3=p2?3.8:5.2}
        break}
      case 2:{const c=BP.props[s.cand];if(c)s.face=turnTo(s.face,bAim(s,c),4*dt);if(s.t<=0){if(c&&c.st===1){c.st=0;BP.dirty=true;bpSound('snuff',c)}s.c2=p2?2.6:3.8;bSet(s,1)}break}
      case 3:s.face=turnTo(s.face,bAim(s,T),2.5*dt);if(s.t<=0){bzAdd({k:'cone',fx:'snuff',x:r3(s.x),z:r3(s.z),yaw:r3(s.face),cone:0.5,len:6,life:1.4});bSet(s,6,1.4)}break;
      case 4:if(s.t<=0){for(const t of T0.slice(0,3))for(let k=0;k<(T0.length>1?1:3);k++){const a=Math.random()*6.283,r=k?0.7+Math.random()*1.3:0;
          bzAdd({k:'mark',x:r3(clamp(t.x+Math.cos(a)*r,1.5,F.W-1.5)),z:r3(clamp(t.z+Math.sin(a)*r,1.5,F.H-1.5)),r:0.75,delay:1.25+k*0.2,c:[1,0.85,0.5],pool:{r:0.65,life:7,c:[0.95,0.88,0.65],fx:'goo'}})}
        bSet(s,1)}break;
      case 5:if(s.t<=0){bAdds('candle',2);bSet(s,1)}break;
      case 6:if(s.t<=0)bSet(s,1);break;
      case 7:if(s.t<=0){const lit=BP.props.filter(p=>p.kind==='cand'&&p.st===1).sort((a,b)=>bDist(s,a)-bDist(s,b));
        for(const c of lit.slice(0,Math.max(2,lit.length-2)))c.st=0;BP.dirty=true;
        bzAdd({k:'ring',x:r3(s.x),z:r3(s.z),v:5,max:7,w:0.18,hh:0.3,c:[1,0.9,0.6]});bSet(s,1);s.c2=3}break;   // she flares, and the wind of it blows the candles out
      default:bSet(s,1);
    }
  };
// Mother Tallow: a great melting candle with a sorrowful face; she is shorter the more she is hurt, and her flame flares to blow
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {BP,ball,fpt,fr,rZ,seg,spr}=ctx;
    const h=0.45+0.5*hpF,st=s.state|0,wax=[0.93,0.86,0.66,8],ws=[0.85,0.76,0.55,8],dk=[0.12,0.06,0.04,8];
    const B=fr(s,0,rZ(st===2?-0.12:st===3?0.12:Math.sin(t*1.5)*0.03));
    ball(B,[0,0.02,0],[0.5,0.04,0.5],ws);seg(B,[0,0.02,0],[0,h,0],0.3,0.27,wax);ball(B,[0,h,0],[0.27,0.05,0.27],wax);
    for(let i=0;i<9;i++){const a=i*0.7+0.3,l=0.12+((i*0.41)%1)*0.3;seg(B,[Math.cos(a)*0.28,h-0.02,Math.sin(a)*0.28],[Math.cos(a)*0.3,h-l,Math.sin(a)*0.3],0.035,0.03,wax);ball(B,[Math.cos(a)*0.3,h-l,Math.sin(a)*0.3],0.04,wax,true)}
    const fy=h-0.15;for(const z of[-1,1]){ball(B,[0.27,fy,z*0.09],[0.02,0.04,0.035],dk,true);seg(B,[0.27,fy-0.04,z*0.09],[0.29,fy-0.12,z*0.1],0.008,0.004,[0.7,0.6,0.4,8])}
    ball(B,[0.275,fy-0.12,0],[0.015,st===2?0.04:0.02,st===2?0.03:0.04],dk,true);
    for(const z of[-1,1]){const up=st===4?0.25:0.05;seg(B,[0,h-0.25,z*0.27],[0.2,h-0.3+up,z*0.4],0.05,0.04,wax);ball(B,[0.2,h-0.3+up,z*0.4],0.05,wax,true)}
    seg(B,[0,h+0.04,0],[0,h+0.1,0],0.01,0.01,dk);
    const top=fpt(B,[0,h+0.16,0]),fl=(st===7?2.6:st===3?0.4:st===2?0.6:1+Math.sin(t*11)*0.1)*(BP.x.ex?1.5:0.75);   // brighter in the light of the candles
    if(s.stun>0)for(let i=0;i<5;i++){const k=(t*0.7+i/5)%1;spr(top[0]+Math.sin(i*2+t)*0.05,top[1]+k*0.5,top[2],0.08+k*0.15,0.08+k*0.15,7,0.6,0.6,0.62,0.35*(1-k),0)}   // blown out: a curl of smoke
    else{spr(top[0],top[1]+0.03*fl,top[2],0.09*fl,0.18*fl,11,1,0.62,0.22,1,1);spr(top[0],top[1],top[2],0.6,0.6,7,1,0.55,0.15,0.25*fl,1)}
    if(st===3)for(let i=0;i<10;i++){const k=((t*2.5+i/10)%1),a=(s.face||0)+(Math.sin(i*5.3)*0.5);spr(s.x+Math.cos(a)*k*5.5,0.6+Math.sin(i*3)*0.2,s.z+Math.sin(a)*k*5.5,0.15+k*0.3,0.15+k*0.3,7,0.8,0.8,0.85,0.25*(1-k),0)}
  };
// the candlelings snuff the candelabras (and your torch)
const addTick=(s,dt,T0,T,ctx)=>{const {BP,bDef,bFuel,bNearProp,bSpd,bToward,bossKill,bpSound}=ctx;
  const a=bDef().adds,sp=a.sp*bSpd(s);
  const c=bNearProp(s,'cand',p=>p.st===1);if(c&&bDist(s,c)<7){if(bToward(s,c,sp*1.25,dt,0)<0.5){c.st=0;BP.dirty=true;bpSound('snuff',c)}
      for(const t of T0)if(bDist(s,t)<s.rad+0.28){bFuel(t,25,'A candleling snuffs at your torch');s.killer=null;bossKill(s);return}return}
  bToward(s,T,sp,dt,0);
  for(const t of T0)if(bDist(s,t)<s.rad+0.28){
    bFuel(t,25,'A candleling snuffs at your torch');
    s.killer=null;bossKill(s);return;
  }
};
const addDraw=(s,t,ag,ctx)=>{const {ball,fr,seg,spr}=ctx;
  const B=fr(s,Math.abs(Math.sin(t*9+s.ph))*0.03),wax=[0.92,0.86,0.66,8];seg(B,[0,0.04,0],[0,0.3,0],0.07,0.065,wax);ball(B,[0.07,0.24,0],[0.005,0.012,0.04],[0.05,0.03,0.02,8],true);
    for(const z of[-1,1])seg(B,[0,0.06,z*0.04],[Math.sin(t*12+z)*0.05,0,z*0.05],0.02,0.018,wax);seg(B,[0,0.3,0],[0,0.34,0],0.006,0.006,[0.05,0.04,0.03,8]);
    spr(s.x,0.38,s.z,0.06,0.1,11,1,0.6,0.2,1,1);spr(s.x,0.38,s.z,0.4,0.4,7,1,0.55,0.15,0.35,1);return
};
// she hurts in the light and is shielded in the dark: a wounded Tallow flares up
const capped=s=>{bSet(s,7,0.7)};
// the host's turn for the props: she stands in the light while four candelabras burn
const host=(m,dt,TG,ctx)=>{const {BP,bOpen}=ctx;
const n=BP.props.filter(p=>p.kind==='cand'&&p.st===1).length,ex=n>=4&&m.state!==7;
    if(ex&&!BP.x.ex){BP.x.ex=1;bOpen(m,0,1e4,0.15);BP.dirty=true}
    else if(!ex&&BP.x.ex){BP.x.ex=0;m.vt=0;m.vulnK=1;BP.dirty=true}
};
// a player relights a candelabra
const act=(p,held,m,who,ctx)=>{const {bpSound}=ctx;if(p.st===0){p.st=1;bpSound('light',p)}};
const expire=p=>{};
const applyChange=(p,ctx)=>{const {bpSound}=ctx;bpSound(p.st?'light':'snuff',p)};
// the relighting takes a moment, standing by it
const use=(p,ctx)=>{const {BP,noise}=ctx;
  if(!p.st&&!BP.light){BP.light={i:p.i,t:0};noise(0.15,0.05,2500,2)}return true;
};
const client=(dt,me,ctx)=>{const {BP,MP,P,R,bpAct,mpSend}=ctx;
if(BP.light){const p=BP.props[BP.light.i];   // relighting takes a moment, standing by it
    if(!p||p.st||Math.hypot(p.x-P.x,p.z-P.z)>1.7)BP.light=null;
    else if((BP.light.t+=dt)>=1.3){BP.light=null;if(MP.guest)mpSend({k:'bpa',d:R.depth,i:p.i},MP.hostId);else bpAct(p.i,me,{x:P.x,z:P.z});p.st=1}}
};
const labelCand=p=>p.st?'':'relight the candelabra';
const makeProps=(ctx)=>{const {r2}=ctx;return Array.from({length:7},(_,i)=>{const a=-Math.PI/2+i*Math.PI*2/7;return ['cand',r2(8.5+Math.cos(a)*5.4),r2(8.5+Math.sin(a)*5.4),i%2===0&&i<6?1:0]})};
const drawProp=(p,t,m,ctx)=>{const {BP,ID3,ZERO3,seg,spr}=ctx;
  const f={p:[p.x,0,p.z],R:ID3,lo:ZERO3};
  switch(p.kind){
case 'cand':{const g2=[0.75,0.6,0.25,4],lit=p.st===1,rl=BP.light&&BP.light.i===p.i;
        seg(f,[0,0,0],[0,0.05,0],0.2,0.16,g2);seg(f,[0,0.05,0],[0,0.78,0],0.035,0.03,g2);
        for(let i=0;i<3;i++){const a=i*2.094+0.3,x=Math.cos(a)*0.24,z=Math.sin(a)*0.24;seg(f,[0,0.62,0],[x,0.72,z],0.02,0.02,g2);seg(f,[x,0.72,z],[x,0.77,z],0.04,0.035,g2);
          seg(f,[x,0.77,z],[x,0.9,z],0.025,0.025,[0.93,0.88,0.7,8]);
          if(lit){spr(p.x+x,0.95,p.z+z,0.05,0.11,11,1,0.65,0.25,1,1)}else if(rl&&Math.random()<0.5)spr(p.x+x,0.93,p.z+z,0.06,0.06,7,1,0.8,0.4,1,1)}
        seg(f,[0,0.78,0],[0,0.93,0],0.025,0.025,[0.93,0.88,0.7,8]);if(lit){spr(p.x,0.99,p.z,0.06,0.12,11,1,0.65,0.25,1,1);spr(p.x,0.9,p.z,1.4,1.4,7,1,0.6,0.2,0.18,1)}
        else for(let i=0;i<2;i++){const k=(t*0.6+i/2+p.i*0.3)%1;spr(p.x,0.93+k*0.3,p.z,0.08+k*0.2,0.08+k*0.2,7,0.6,0.6,0.62,0.25*(1-k),0)}
        break}

  }
};
// a veil of shadow round her
const drawExtra=(t,m,ctx)=>{const {BP,spr}=ctx;
  if(m&&m.x>0&&!BP.x.ex)for(let i=0;i<10;i++){const a=t*0.5+i*0.63,r=0.5+0.25*Math.sin(t+i);spr(m.x+Math.cos(a)*r,0.3+((i*0.31+t*0.15)%1)*1.2,m.z+Math.sin(a)*r,0.5,0.5,7,0.02,0.01,0.03,0.55,0)}
};
const light=(p,d,lights)=>{if(p.kind==='cand'&&p.st===1)lights.push([d-3,p.x,1.0,p.z,[1,0.62,0.25],1.5,4.5])};
const cue=(s,from,to,k,d,ctx)=>{const {noise,tell,tone}=ctx;
if(to===2){noise(0.9,0.08*k,600,1);tone(300,0.9,'sine',0.04*k,0,-150)}if(to===3)noise(1.4,0.2*k,900,0.4);if(to===5)tell('Mother Tallow lights her little ones.');if(to===7){noise(1,0.3,700,0.4);tell('She flares up, and the wind of it blows the candles out!',2)}
};
const live=(dt,live,m,ctx)=>{const {BP,BS,say}=ctx;
const e=!!BP.x.ex;if(e!==!!BS.said.ex){BS.said.ex=e;if(e)say('Four candelabras burn: she stands in the light! Hit her now!',2.4);else say('The dark hides her again. Relight the candelabras!',2.2)}
};

export default {
  id:'tallow',hint:'Keep the candles lit: in the dark she cannot be hurt',armor:0.05,name:'Mother Tallow',title:'She blows out every flame',arena:'The Wax Chapel',bi:5,hp:320,rad:0.45,gems:45,col:'#f0d9a0',
  intro:'Hush now. Hush. Let mother put out the light.',taunt:'Shhhhhh...',
  layout:B_OPEN([[4,4],[12,4],[4,12],[12,12]]),
  props:makeProps,
  labels:{cand:labelCand},
  adds:{kind:'candle',n:4,hp:3,rad:0.18,sp:1.5},
  lightK:0.5,
  tick,draw,capped,host,act,expire,applyChange,use,client,drawProp,drawExtra,light,cue,live,addTick,addDraw,
};
