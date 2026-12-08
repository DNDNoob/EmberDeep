// Boss 1, King Ratbag (floor 5): lives in the drains. Set the cheese at a drain mouth and he comes out to eat it, wide open for a
// whacking (whack him enough and he bolts); leave him hungry and he bursts out of a drain near someone, bites, and brings his subjects.
// States: 1 in a drain, 2 rattling it, 3 eating the cheese, 4 the ambush charge, 5 scurrying between drains. Everything the fight
// needs from the game (the host's hazards, the props, the pickups) arrives through ctx (BOSS_CTX in game.js, see docs/mobs.md).
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {clamp} from '../lib/math.js';

// 0 King Ratbag: lives in the drains. Set the cheese at a drain mouth and he comes out to eat it, wide open for a whacking (whack him
// enough and he bolts); leave him hungry and he bursts out of a drain near someone, bites, and brings his subjects
const tick=(s,dt,T0,T,ctx)=>{const {BP,bAdds,bHit,bMove,bNearProp,bOpen,bSpd,bToward,bWho}=ctx;
    const sp=bSpd(s),pipes=BP.props.filter(p=>p.kind==='pipe'),p2=s.hp<s.hpMax*0.5;if(!pipes.length)return;
    const home=p=>{s.x=p.x-p.ex[0]*0.3;s.z=p.z-p.ex[1]*0.3;s.face=Math.atan2(p.ex[1],p.ex[0]);s.gx=Math.floor(s.x);s.gy=Math.floor(s.z)};
    let p=pipes[s.pipe|0]||pipes[0];
    switch(s.state){
      case 1:{home(p);if(pipes.some(q=>q.st===1))s.t=Math.min(s.t,0.7);if(s.t>0)break;
        const bait=pipes.find(q=>q.st===1);
        if(bait){p=bait;s.eat=1}
        else{const tg=T0[(Math.random()*T0.length)|0]||T,near=pipes.slice().sort((a,b)=>bDist(a,tg)-bDist(b,tg));p=near[(Math.random()*Math.min(3,near.length))|0];s.eat=0;
          if(p2)for(const q of near.slice(3).sort(()=>Math.random()-0.5).slice(0,2))if(q.st===0){q.st=2;q.t=1.2}}   // in a rage he rattles other drains too
        s.pipe=pipes.indexOf(p);home(p);bSet(s,2,s.eat?1.2:p2?0.8:1.2);BP.dirty=true;break}
      case 2:home(p);if(s.t<=0){
        if(s.eat&&p.st===1){const e=p2?2.8:3.6;p.st=3;p.t=e;s.x=p.x+p.ex[0]*1.05;s.z=p.z+p.ex[1]*1.05;s.face=Math.atan2(-p.ex[1],-p.ex[0]);bSet(s,3,e);bOpen(s,0,e,0.14);BP.dirty=true}
        else{s.x=p.x+p.ex[0]*0.7;s.z=p.z+p.ex[1]*0.7;s.face=bAim(s,T);s.hitSet={};bSet(s,4,1/Math.min(sp,1.3));bAdds('rat',p2?3:2,{x:s.x,z:s.z})}}
        break;
      case 3:if(s.t<=0){p.st=0;p.t=0;BP.dirty=true;BP.spawnT=2.5;bSet(s,5,3);s.fast=0}break;   // he has finished the cheese: back down the drain
      case 4:{const v=6.6*sp,hit=bMove(s,Math.cos(s.face)*v,Math.sin(s.face)*v,dt);
        for(const t of T0){const w=bWho(t);if(!s.hitSet[w]&&bDist(s,t)<s.rad+0.32){s.hitSet[w]=1;if(bHit(t))bDrop(w,ctx)}}
        if(hit||s.t<=0)bSet(s,5,4);break}
      case 5:{const q=bNearProp(s,'pipe');
        if(bToward(s,{x:q.x+q.ex[0]*0.25,z:q.z+q.ex[1]*0.25},(s.fast?5.2:3.6)*sp,dt,0)<0.35||s.t<=0){s.pipe=pipes.indexOf(q);s.fast=0;bSet(s,1,p2?1.2+Math.random()*1.5:2+Math.random()*2.5);break}
        if(!s.fast)for(const t of T0)if(bDist(s,t)<s.rad+0.3&&!(s.bt>0)){if(bHit(t))bDrop(bWho(t),ctx);s.bt=1}
        if(s.bt>0)s.bt-=dt;break}
      default:s.pipe=0;bSet(s,5,3);
    }
  };
// a bitten player drops what they carry (a step away, so they do not just pick it up again)
function bDrop(w,ctx){const {BP,F,bWho,mpTargets,r2}=ctx;
  const it=BP.items.find(q=>q.holder===w);if(!it)return;const t=mpTargets().find(q=>bWho(q)===w),a=Math.random()*6.283;
  it.holder='';it.x=r2(clamp((t?t.x:F.W/2)+Math.cos(a)*1.1,1.5,F.W-1.5));it.z=r2(clamp((t?t.z:F.H/2)+Math.sin(a)*1.1,1.5,F.H-1.5));BP.dirty=true;
}
// the minions: the same rat at a third of the size, without the crown. They nip you (and go for whoever carries the cheese)
const addTick=(s,dt,T0,T,ctx)=>{const {BP,bDef,bHit,bSpd,bToward,bWho,bossKill}=ctx;
  const a=bDef().adds,sp=a.sp*bSpd(s);
  const it=BP.items.find(q=>q.holder);const h=it&&T0.find(t=>bWho(t)===it.holder);if(h)T=h;   // they can smell the cheese
  bToward(s,T,sp,dt,0);
  for(const t of T0)if(bDist(s,t)<s.rad+0.28){
    if(bHit(t))bDrop(bWho(t),ctx);
    s.killer=null;bossKill(s);return;
  }
};
const addDraw=(s,t,ag,ctx)=>{ratModel(s,t,0.3,false,ag,ctx)};
// King Ratbag, and his subjects (the same rat at a third of the size, without the crown)
function ratModel(s,t,k,king,ag,ctx){const {ball,fpt,fr,m3,rX,rZ,seg,slab,spr,subF}=ctx;
  const st=king?s.state|0:1,walk=(s.wk=(s.wk||0)+(st===3?0.45:st===1?0.2:0.05)),fur=king?[0.32,0.27,0.24,2]:[0.3,0.26,0.24,2],pink=[0.85,0.55,0.55,1],dark=[0.05,0.04,0.04,8];
  let rz=0,lift=0;if(st===2){rz=0.28+Math.sin(t*30)*0.03;lift=0.08}if(st===3)rz=-0.08;if(st===4)rz=Math.sin(t*3)*0.1;if(st===6){rz=0.22;lift=0.02}
  const B=fr(s,lift*k,m3(rZ(rz),st===4?rX(0.25):[1,0,0,0,1,0,0,0,1]),k);
  ball(B,[0,0.48,0],[0.62,0.36,0.4],fur);ball(B,[-0.34,0.44,0],[0.42,0.38,0.42],fur);ball(B,[0.1,0.32,0],[0.5,0.2,0.3],[0.42,0.37,0.33,2]);
  const bite=st===5?Math.sin(Math.min(1,ag/0.42)*Math.PI)*0.15:st===6?Math.abs(Math.sin(t*13))*0.07:0;   // (6: nibbling the cheese)
  const H=subF(B,[0.55+bite,0.55,0],rZ(st===3?-0.15:0.05));
  ball(H,[0.12,0,0],[0.3,0.22,0.23],fur);ball(H,[0.38,-0.05,0],[0.15,0.11,0.12],fur);ball(H,[0.53,-0.04,0],0.04,pink,true);
  for(const z of[-1,1]){ball(H,[0.25,0.07,z*0.12],0.04,[2.8,0.25,0.15,7],true);ball(H,[0.02,0.22,z*0.15],[0.05,0.11,0.1],fur,true);ball(H,[0.03,0.21,z*0.15],[0.03,0.08,0.07],pink,true);
    slab(H,[0.47,-0.13,z*0.022],[0.01,0.045,0.016],[0.95,0.9,0.7,8]);
    for(let w=0;w<3;w++)seg(H,[0.45,-0.04,z*0.07],[0.5,-0.04+(w-1)*0.05,z*0.3],0.004,0.002,[0.8,0.78,0.72,8])}
  if(st===5)slab(H,[0.42,-0.15,0],[0.08,0.01,0.08],dark);
  if(king){   // a little gold crown, slightly askew
    const C=subF(H,[0.05,0.24,0],rX(0.15)),gold=[1.3,0.95,0.3,4];seg(C,[0,0,0],[0,0.07,0],0.13,0.13,gold);
    for(let i=0;i<6;i++){const a=i/6*6.283;seg(C,[Math.cos(a)*0.12,0.07,Math.sin(a)*0.12],[Math.cos(a)*0.1,0.15,Math.sin(a)*0.1],0.025,0.002,gold)}
    ball(C,[0.13,0.04,0],0.025,[2.5,0.2,0.3,7],true)}
  for(const [x,z,p] of[[0.35,-0.22,0],[0.35,0.22,Math.PI],[-0.35,-0.25,Math.PI],[-0.35,0.25,0]]){
    const sw=st===2&&x>0?Math.sin(t*30+p)*0.12:Math.sin(walk*2+p)*0.12;
    seg(B,[x,0.32,z],[x+sw,0.04,z*1.05],0.08,0.05,fur);ball(B,[x+sw+0.04,0.03,z*1.05],[0.08,0.03,0.05],pink,true)}
  let p=[-0.72,0.4,0];const a0=Math.sin(t*3+s.ph)*0.4;
  for(let i=0;i<9;i++){const q=[p[0]-0.14,p[1]-0.03+(i>4?0.02:0),p[2]+Math.sin(a0+i*0.6)*0.06];seg(B,p,q,0.05*(1-i/10)+0.008,0.05*(1-(i+1)/10)+0.008,pink);p=q}
  if(king&&st===4)for(let i=0;i<4;i++){const a=t*5+i*1.57,q=fpt(H,[0.1,0.35,0]);spr(q[0]+Math.cos(a)*0.25,q[1],q[2]+Math.sin(a)*0.25,0.07,0.07,7,1,0.95,0.4,1,1)}
}
// King Ratbag: nothing to see while he is down a drain (the drain shows his eyes); out of it he eats, charges or scurries
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {spr}=ctx;const st=s.state|0;if(st===1||st===2)return;const k=s.state;s.state=st===3?6:st===4?3:1;ratModel(s,t,1,true,ag,ctx);s.state=k;
    if(st===3&&s.hitT>0)for(let i=0;i<5;i++){const a=t*6+i*1.26;spr(s.x+Math.cos(a)*0.4,1.0,s.z+Math.sin(a)*0.4,0.1,0.1,7,1,0.95,0.4,1,1)}};
// a blow lands on King Ratbag: none while he is down a drain, out of reach
const struck=(s,by)=>!(s.role==='main'&&(s.state<=2));
// a window of weakness ran out of health to give: he shakes it off and bolts
const capped=(s,ctx)=>{const {BP}=ctx;
  if(s.state===3){const p=BP.props.filter(q=>q.kind==='pipe')[s.pipe|0];if(p){p.st=0;p.t=0}BP.dirty=true;BP.spawnT=2.5;s.fast=1;bSet(s,5,3)}
  else s.stun=0;
};
// the host's turn for the props: the rat's cheese, one wheel at a time, in the middle, whenever none is out
const host=(m,dt,TG,ctx)=>{const {BP,BS,F}=ctx;
if(BS.started&&!BP.items.length&&!BP.props.some(p=>p.kind==='pipe'&&(p.st===1||p.st===3))){BP.spawnT-=dt;if(BP.spawnT<=0){BP.spawnT=2.5;BP.items.push({id:++BP.nid,kind:'cheese',x:F.W/2,z:F.H/2+2,holder:''});BP.dirty=true}}
};
// a player uses a drain: set the cheese at it
const act=(p,held,m,who,ctx)=>{const {BP,bpSound}=ctx;if(p.st===0&&held&&held.kind==='cheese'){BP.items.splice(BP.items.indexOf(held),1);p.st=1;bpSound('bait',p)}};
const expire=p=>{if(p.st===2)p.st=0};
const applyChange=(p,ctx)=>{const {bpSound}=ctx;if(p.st===1)bpSound('bait',p)};
const labelPipe=(p,ctx)=>{const {BP}=ctx;return BP.carry==='cheese'?(p.st===0?'set the cheese at this drain':''):p.st===1?'the cheese is set: wait for it...':''};
const drawProp=(p,t,m,ctx)=>{const {BP,ID3,ZERO3,ball,rYaw,seg,slab,spr}=ctx;
  const flat={p:[0,0,0],R:ID3,lo:ZERO3};
  switch(p.kind){
case 'pipe':{const a=Math.atan2(p.ex[1],p.ex[0]),Pf={p:[p.x,0.34,p.z],R:rYaw(a)},sh=p.st===2||m&&m.state===2&&Math.hypot(m.x-p.x,m.z-p.z)<0.7?Math.sin(t*40)*0.015:0;
        seg(Pf,[-0.12,sh,0],[0.1,sh,0],0.34,0.34,[0.26,0.27,0.25,4]);seg(Pf,[0.1,sh,0],[0.14,sh,0],0.37,0.37,[0.2,0.21,0.2,4]);
        seg(Pf,[0.08,sh,0],[0.145,sh,0],0.27,0.27,[0.01,0.01,0.01,8]);   // the dark inside
        slab(flat,[p.x+p.ex[0]*0.35,0.006,p.z+p.ex[1]*0.35],[0.3+0.2*Math.abs(p.ex[1]),0.004,0.3+0.2*Math.abs(p.ex[0])],[0.18,0.22,0.1,8]);   // a slimy trickle
        if(sh)for(const z of[-1,1])ball(Pf,[0.11,0.04,z*0.08],0.035,[3,0.3,0.15,7],true);   // eyes in the dark
        if(p.st===1||p.st===3){const k=p.st===3?Math.max(0.25,p.t/3.6):1,C={p:[p.x+p.ex[0]*0.6,0,p.z+p.ex[1]*0.6],R:rYaw(t*0.2),lo:ZERO3},y=0.09*k+0.01;
          seg(C,[0,0,0],[0,y*2,0],0.24*Math.sqrt(k),0.24*Math.sqrt(k),[1.25,1.0,0.3,7]);for(let i=0;i<4;i++)ball(C,[Math.cos(i*1.7)*0.14*k,y*2,Math.sin(i*1.7)*0.14*k],0.025,[0.6,0.45,0.1,8],true);
          spr(C.p[0],0.4,C.p[2],0.5,0.5,7,1,0.85,0.3,0.25+0.15*Math.sin(t*5),1)}
        else if(BP.carry==='cheese'&&p.st===0)spr(p.x+p.ex[0]*0.5,0.4,p.z+p.ex[1]*0.5,0.4,0.4,7,1,0.9,0.4,0.35+0.3*Math.sin(t*6),1);
        break}

  }
};
const makeProps=()=>{const L=[];for(const z of[4.5,11.5])L.push(['pipe',1.0,z,[1,0]],['pipe',16.0,z,[-1,0]]);for(const x of[4.5,12.5])L.push(['pipe',x,1.0,[0,1]],['pipe',x,16.0,[0,-1]]);return L};
const cheese={
  kind:'cheese',take:'You heave up a wheel of cheese. Something down here loves cheese.',held:'a wheel of cheese',
  draw:(it,f,x,y,z,ctx)=>{const {ball,seg,spr}=ctx;seg(f,[0,0,0],[0,0.16,0],0.22,0.22,[1.25,1.0,0.3,7]);for(let i=0;i<5;i++)ball(f,[Math.cos(i*1.3)*0.13,0.16,Math.sin(i*1.3)*0.13],0.025,[0.6,0.45,0.1,8],true);spr(x,y+0.25,z,0.6,0.6,7,1,0.85,0.3,0.3,1)},
  carry:(f,ctx)=>{const {seg}=ctx;return seg(f,[0,-0.04,0],[0,0.04,0],0.1,0.1,[1.25,1.0,0.3,7])},
};
// sounds and words when he changes what he is doing (heard by everyone, because everyone sees the state change)
const cue=(s,from,to,k,d,ctx)=>{const {BS,noise,tell,tone}=ctx;

    if(to===1&&from===0){noise(0.8,0.2,400,0.5);tell('King Ratbag dives into the drains!',2)}
    if(to===2){for(let i=0;i<5;i++)noise(0.07,0.12*k,2500,3,i*0.12);tone(1500,0.3,'sawtooth',0.05*k,0.3,900);if(!BS.said.rattle){BS.said.rattle=1;tell('Something rattles in a drain...')}}
    if(to===3){tone(1200,0.3,'sawtooth',0.08,0,-300);tell(BS.said.eat?'He is eating! WHACK HIM!':'He comes out for the cheese! WHACK HIM while he eats!',2);BS.said.eat=1}
    if(to===4){tone(2000,0.6,'sawtooth',0.1*k,0,-900);noise(0.4,0.2*k,1200,0.8)}
    if(to===5&&from===3){tone(2400,0.5,'sawtooth',0.09*k,0,-1200);tell(s.vt>0||s.hp<=0?'':'SQUEAK! He bolts back into the drains.',1.6)}
};
const addCue=(s,from,to,k,d,ctx)=>{const {tone}=ctx;if(to===1&&d<15)tone(1800,0.15,'square',0.04*k,0,600)};
// the opening line of the fight, once the player has had a moment to look around
const live=(dt,live,m,ctx)=>{const {BP,BS,say}=ctx;
if(BP.carry==='cheese'&&!BS.said.ch){BS.said.ch=1;say('Set it at the mouth of a drain, and get ready.',2.4)}
};

export default {
  id:'rat',hint:'Set the cheese at a drain, then whack him while he eats',armor:0.05,name:'King Ratbag',title:'Lord of the Sewers',arena:'The Sewer Throne',bi:6,hp:280,rad:0.55,gems:25,col:'#9a8270',
  intro:'Something enormous is gnawing on the dark.',taunt:'SQUEEEEAK!',
  layout:B_OPEN([[4,4],[12,4],[4,12],[12,12]]),
  props:makeProps,
  labels:{pipe:labelPipe},
  adds:{kind:'rat',n:6,hp:2.5,rad:0.2,sp:2.5},
  item:cheese,
  tick,draw,struck,capped,host,act,expire,applyChange,drawProp,cue,live,addTick,addDraw,addCue,
};
