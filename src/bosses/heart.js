// Boss 10, The Ember Heart: everything here keeps its beat, and you can hear it and see it. Strike on the beat for a heavy blow; strike off it
// and the heart drinks the blow and heals. Its vents erupt in patterns on the beat, and the beat quickens as it weakens.
// States: 1 beating, 2 a shockwave, 3 fireballs, 4 the vents, 5 calling its embers.
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {clamp} from '../lib/math.js';

// 9 The Ember Heart: everything here keeps its beat, and you can hear it and see it. Strike on the beat for a heavy blow; strike off it
// and the heart drinks the blow and heals. Its vents erupt in patterns on the beat, and the beat quickens as it weakens.
const tick=(s,dt,T0,T,ctx)=>{const {BP,bAdds,bSpd,bToward}=ctx;
    const sp=bSpd(s),f=clamp(s.hp/s.hpMax,0,1),p2=f<0.5,bpm=Math.round(64+34*(1-f)+(p2?8:0));
    if(!BP.x.bt||Math.abs(BP.x.bt[2]-bpm)>=2)heartTempo(bpm,ctx);
    bToward(s,T,0.45*sp,dt,2.2);
    if(!s.sum1&&s.hp<s.hpMax*0.66||s.sum1&&!s.sum2&&s.hp<s.hpMax*0.33){if(s.sum1)s.sum2=1;else s.sum1=1;bSet(s,5,1.2)}
    const b=Math.floor(heartBeat(ctx));if(b!==s.lb){s.lb=b;heartBeatHost(s,b,T0,p2,ctx)}
    if(s.state===5&&s.t<=0){bAdds('ember',3,s);bSet(s,1)}
    else if(s.state>1&&s.state<5&&s.t<=0)bSet(s,1);
    else if(!s.state)bSet(s,1);
  };
// ---- the heart's beat: beats = b0 + (time - t0) bpm / 60, on the shared clock
const heartBeat=(ctx)=>{const {BP,R}=ctx;const b=BP.x.bt;return b?b[0]+(R.time-b[1])*b[2]/60:0};
function heartTempo(bpm,ctx){const {BP,R,r2,r3}=ctx;BP.x.bt=[r3(heartBeat(ctx)),r2(R.time),bpm];BP.dirty=true}
// how close to a beat a blow is (the striker judges it, with the clock everyone shares)
function heartOnBeat(ctx){const {BP}=ctx;const b=BP.x.bt;if(!b)return false;const v=heartBeat(ctx),f=v-Math.floor(v);return Math.min(f,1-f)*60/b[2]<0.14}
// the host, once a beat: the vents erupt in patterns two beats after they glow, the heart throws a shockwave or fireballs
function heartBeatHost(s,b,T0,p2,ctx){const {BP,F,bShot,bzAdd,r3}=ctx;
  const T=60/(BP.x.bt?BP.x.bt[2]:64),vents=BP.props.filter(p=>p.kind==='vent');
  if(b%4===0){const set=(b/4)%2;for(const v of vents)if(v.ex===set||p2&&(b/4)%3===2){v.st=1;v.t=2*T;bzAdd({k:'mark',x:v.x,z:v.z,r:0.8,delay:r3(2*T),c:[1,0.4,0.05],pillar:1})}BP.dirty=true;if(s.state<=1)bSet(s,4,0.3)}
  if(b%8===6){bzAdd({k:'ring',x:r3(s.x),z:r3(s.z),v:3.1,max:9,w:0.17,hh:0.28,c:[1,0.4,0.08]});if(s.state<=1)bSet(s,2,0.3)}
  if(b%6===3){for(const t of T0){const a=bAim(s,t);for(let i=-1;i<=1;i++)bShot(s,a+i*0.2,{sp:4.6,r:0.14,c:[1,0.5,0.1],y:0.6,fx:'burn',sz:1.4})}if(s.state<=1)bSet(s,3,0.3)}
  if(p2&&b%4===2)for(let k=0;k<6;k++){const x=2+((Math.random()*(F.W-4))|0),z=2+((Math.random()*(F.H-4))|0);bzAdd({k:'mark',x:x+0.5,z:z+0.5,r:0.5,delay:r3(2*T),c:[1,0.35,0.05],sq:1})}
}
// the heart's pulse, 1 on the beat falling away to 0, for anything that throbs with it
const heartPulse=(ctx)=>{const {BP}=ctx;if(!BP.x.bt)return 0;const v=heartBeat(ctx),f=v-Math.floor(v);return f<0.08?1-f*2:Math.max(0,0.84-(f-0.08)*1.6)};
// the striker's own feedback on the Heart: on the beat, or off it
function heartJudgeFx(on,ctx){const {BS,R,noise,say,tone}=ctx;
  if(on){tone(70,0.25,'sine',0.25);noise(0.15,0.2,900,0.6);BS.beatHit=R.time}
  else{tone(300,0.3,'sine',0.06,0,-200);BS.beatMiss=R.time;if((BS.said.off||0)<R.time-6){BS.said.off=R.time;say('Off the beat! The Heart drinks the blow in.',1.8)}}
}
// the Ember Heart: a great beating heart of coal and embers, chained in the air, with one burning eye
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {ID3,ball,m3,rX,rYaw,seg,slab,spr}=ctx;
    const pulse=heartPulse(ctx),k=1+0.12*pulse+(s.state===2?0.06:0);
    const y=0.62+Math.sin(t*0.9)*0.04,B={p:[s.x,y,s.z],R:rYaw(s.face||0).map(q=>q*k),lo:[s.ph,0,0]},coal=[0.12,0.05,0.04,8],hot=s.stun>0?[0.1,0.09,0.09,8]:[1.6+1.2*pulse,0.45+0.3*pulse,0.06,7];
    if(s.stun>0)for(let i=0;i<8;i++){const q=(t*0.9+i/8)%1;spr(s.x+Math.sin(i*2.1)*0.35,y+0.2+q*0.6,s.z+Math.cos(i*1.3)*0.35,0.2+q*0.4,0.2+q*0.4,7,0.75,0.75,0.78,0.35*(1-q),0)}   // quenched: black and steaming
    ball(B,[0,0,0],[0.42,0.38,0.42],coal);for(const z of[-1,1])ball(B,[0,0.18,z*0.2],[0.3,0.25,0.26],coal);seg(B,[0,-0.15,0],[0,-0.5,0],0.3,0.02,coal);
    for(let i=0;i<14;i++){const a=i*2.39,h=(i*0.37)%1*0.7-0.35;slab(B,[Math.cos(a)*0.41*(1-Math.abs(h)*0.6),h,Math.sin(a)*0.41*(1-Math.abs(h)*0.6)],[0.012,0.08,0.012],hot,m3(rYaw(-a),rX(i)))}
    ball(B,[0.38,0.05,0],[0.05,0.12,0.12],[1.4,1.1,0.5,7]);ball(B,[0.41,0.05,0],[0.02,0.08,0.03],[0.02,0.01,0,8],true);
    for(const z of[-0.12,0.1])seg(B,[-0.05,0.3,z],[-0.05,0.62/k,z*1.5],0.06,0.05,[0.25,0.08,0.06,8]);
    for(const [cx,cz] of[[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]]){const a=[s.x+cx*0.9,0.05,s.z+cz*0.9];seg({p:[0,0,0],R:ID3},[s.x+cx*0.2,y-0.2,s.z+cz*0.2],a,0.015,0.015,[0.25,0.24,0.26,4])}
    spr(s.x,y,s.z,1.6,1.6,7,1,0.35,0.08,0.04+0.06*pulse,1);
    for(let i=0;i<5;i++){const q=(t*0.6+i/5)%1;spr(s.x+Math.sin(i*2.7+t)*0.3,y+q*0.6,s.z+Math.cos(i*1.9+t)*0.3,0.04,0.04,7,1,0.5,0.1,1-q,1)}
  };
// the striker judges a blow against the beat before it is sent
const strike=(s,h,ctx)=>{h.bt=heartOnBeat(ctx)?1:0;heartJudgeFx(h.bt,ctx)};
// on the beat a heavy blow, off it the heart drinks it in (null: no harm done)
const adjust=(s,h,dmg)=>{
  if(h.bt===undefined)return dmg;
  if(h.bt)return +h.d*2.4;
  s.hp=Math.min(s.hpMax,s.hp+ +h.d*0.7);s.hpShow=4;s.healT=0.5;return null;
};
// the embers: they burst on you
const addTick=(s,dt,T0,T,ctx)=>{const {bDef,bHit,bSpd,bToward,bossKill}=ctx;
  const a=bDef().adds,sp=a.sp*bSpd(s);
  bToward(s,T,sp,dt,0);
  for(const t of T0)if(bDist(s,t)<s.rad+0.28){
    bHit(t);
    s.killer=null;bossKill(s);return;
  }
};
const addDraw=(s,t,ag,ctx)=>{const {ID3,ball,spr}=ctx;
  const y=0.5+Math.sin(t*4+s.ph)*0.08;ball({p:[s.x,y,s.z],R:ID3},[0,0,0],0.09,[3,0.9,0.15,7],true);spr(s.x,y+0.05,s.z,0.22,0.3,11,1,0.5,0.1,1,1);spr(s.x,y,s.z,0.7,0.7,7,1,0.4,0.1,0.4,1);return
};
const makeProps=(ctx)=>{const {r2}=ctx;return Array.from({length:8},(_,i)=>{const a=i*Math.PI/4+Math.PI/8;return ['vent',r2(8.5+Math.cos(a)*4.6),r2(8.5+Math.sin(a)*4.6),i%2]})};
const drawProp=(p,t,m,ctx)=>{const {ID3,ZERO3,slab,spr}=ctx;
  const flat={p:[0,0,0],R:ID3,lo:ZERO3};
  const iron=[0.32,0.32,0.34,4];
  switch(p.kind){
case 'vent':{const g2=p.st===1?1+Math.sin(t*20)*0.3:0,pu=heartPulse(ctx);slab(flat,[p.x,0.006,p.z],[0.55,0.006,0.55],[0.1,0.06,0.05,4]);
        slab(flat,[p.x,0.01,p.z],[0.45,0.004,0.45],[0.8+1.6*pu+2.5*g2,0.2+0.5*pu+0.8*g2,0.03,7]);for(let i=-2;i<=2;i++)slab(flat,[p.x+i*0.18,0.02,p.z],[0.025,0.01,0.5],iron);
        if(g2)spr(p.x,0.3,p.z,1.2,1.2,7,1,0.4,0.05,0.5,1);break}

  }
};
const light=(p,d,lights,ctx)=>{
  if(p.kind==='vent'&&(p.st===1||d<30))lights.push([d+(p.st?-2:6),p.x,0.3,p.z,[1,0.4,0.08],p.st?1.8:0.4+0.6*heartPulse(ctx),3]);
};
// the Heart's own beat, on the clock everyone shares: a thump on every beat, scheduled just ahead
const music=(dt,ctx)=>{const {BP,BS,noise,tone}=ctx;
   // the Heart's own beat, on the clock everyone shares: a thump on every beat, scheduled just ahead
    const v=heartBeat(ctx),n=Math.floor(v)+1,bp=BP.x.bt?BP.x.bt[2]:64,w=(n-v)*60/bp;
    if(n!==BS.hb&&w<0.12){BS.hb=n;tone(48,0.26,'sine',0.32,w,-8);noise(0.06,0.08,400,1,w);tone(41,0.2,'sine',0.12,w+0.2*60/bp);if(n%4===0)tone(96,0.5,'sawtooth',0.03,w,-30)}
    return
};
// the Heart's beat, at the bottom of the screen: it swells on every beat (strike then)
const hud=(show,ctx)=>{const {BP,BS,R}=ctx;
  const hb=show&&BP.x.bt;
if(hb&&!BS.beatEl){BS.beatEl=document.createElement('div');BS.beatEl.style.cssText='position:fixed;bottom:118px;left:50%;width:54px;height:54px;margin-left:-27px;border-radius:50%;z-index:6;pointer-events:none;border:3px solid #ffb070;box-shadow:0 0 18px #ff5a10';document.body.appendChild(BS.beatEl)}
if(BS.beatEl){BS.beatEl.style.display=hb?'block':'none';if(hb){const k=heartPulse(ctx),ok=R.time-(BS.beatHit||-9)<0.25,bad=R.time-(BS.beatMiss||-9)<0.25;
    BS.beatEl.style.transform='scale('+(0.75+0.45*k).toFixed(3)+')';BS.beatEl.style.background=ok?'rgba(120,255,140,.8)':bad?'rgba(120,120,140,.6)':'rgba(255,'+Math.round(90+80*k)+',30,'+(0.15+0.7*k).toFixed(2)+')'}}
};
const cue=(s,from,to,k,d,ctx)=>{const {tell}=ctx;
if(to===5)tell('Embers break loose from the Heart!',1.6)
};

export default {
  id:'heart',hint:'Strike on the beat, never off it',armor:0.05,name:'The Ember Heart',title:'The burning heart of the deep',arena:'The Heart of the Deep',bi:3,hp:450,rad:0.62,gems:100,col:'#ff6a1a',
  intro:'The whole deep is beating, like a drum, like a heart.',taunt:'BA-BOOM.',
  layout:B_OPEN([[3,3],[13,3],[3,13],[13,13]]),
  props:makeProps,
  adds:{kind:'ember',n:6,hp:2,rad:0.18,sp:2.1},
  lightK:0.5,
  tick,draw,strike,adjust,addTick,addDraw,drawProp,light,music,hud,cue,
  heartBeat,heartOnBeat,
};
