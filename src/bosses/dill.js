// Boss 4, The Big Dill: runs from you through the greenhouse rows. Chase him into a dead end (the levers shut the gates and make more
// of them), or run him ragged and catch him, and he curls up where you can hit him. He spits frozen seeds back at whoever chases him.
// States: 1 running, 5 curled up in a ball (open), 6 bursting out of it at a sprint.
import {bSet,bDist,bAim} from './kit.js';
import {drawLever} from './levers.js';
import {clamp} from '../lib/math.js';

// 3 The Big Dill: runs from you through the greenhouse rows. Chase him into a dead end (the levers shut the gates and make more of them),
// or run him ragged and catch him, and he curls up where you can hit him. He spits frozen seeds back at whoever chases him.
const tick=(s,dt,T0,T,ctx)=>{const {bOpen,bShot,bSpd,bToward,bzAdd,los,r3}=ctx;
    const sp=bSpd(s),dn=bDist(s,T);
    s.tire=clamp((s.tire||0)+(dn<4.5?dt/24:-dt/9),0,1);
    switch(s.state){
      case 1:case 6:{
        s.rt=(s.rt||0)-dt;if(s.rt<=0||!s.goal){s.rt=0.2;s.goal=dillPlan(s,T0,ctx)}
        const v=(s.state===6?4.6:3.55-1.25*s.tire)*sp;if(Math.hypot(s.goal.x-s.x,s.goal.z-s.z)>0.05)bToward(s,s.goal,v,dt,0);
        if(s.state===6){if(s.t<=0)bSet(s,1);break}
        if(dn<s.rad+0.5||s.cornered&&dn<1.9){bSet(s,5,4.5);bOpen(s,0.05,4.5,0.14);s.tire=0;break}
        if(s.c1<=0&&dn<4.2&&los(s.x,s.z,T.x,T.z)){s.c1=2.4+Math.random();const a=bAim(s,T);for(let i=-1;i<=1;i++)bShot(s,a+i*0.22,{sp:5,r:0.1,c:[0.85,0.95,0.6],fx:'chill',y:0.6})}
        s.pT=(s.pT||0)-dt;if(s.pT<=0&&dn<5){s.pT=1.2;bzAdd({k:'pool',x:r3(s.x),z:r3(s.z),r:0.42,life:4,c:[0.7,0.85,0.95],fx:'goo'})}   // frost where he has run
        break}
      case 5:if(s.t<=0){bzAdd({k:'ring',x:r3(s.x),z:r3(s.z),v:4,max:2.6,w:0.16,hh:0.25,c:[0.7,0.9,1]});bSet(s,6,1.8);s.goal=null}break;   // he bursts out of his ball, and off he goes
      default:bSet(s,1);
    }
  };
// ---- the Big Dill's run: away from everyone, toward the open tile he can reach first that is farthest from them all
function dillPlan(s,T0,ctx){const {BSOLID,F}=ctx;
  const W=F.W,N=W*F.H,g=F.g,open=i=>g[i]===0&&!BSOLID.has(i);
  const dp=new Int16Array(N).fill(-1),q=[];
  for(const t of T0){const i=Math.floor(t.z)*W+Math.floor(t.x);if(i>=0&&i<N&&dp[i]<0&&g[i]===0){dp[i]=0;q.push(i)}}
  for(let h=0;h<q.length;h++){const i=q[h];for(const j of[i-1,i+1,i-W,i+W])if(dp[j]<0&&open(j)){dp[j]=dp[i]+1;q.push(j)}}
  const me=Math.floor(s.z)*W+Math.floor(s.x),dd=new Int16Array(N).fill(-1),par=new Int32Array(N).fill(-1),q2=[me];dd[me]=0;
  let best=me,bv=-1e9;
  for(let h=0;h<q2.length;h++){const i=q2[h],pd=dp[i]<0?40:dp[i];
    const v=pd-dd[i]*0.3-(i!==me&&pd<=dd[i]?50:0);   // never run at someone: a tile they reach first is no good
    if(v>bv){bv=v;best=i}
    if(dd[i]>=10)continue;
    for(const j of[i-1,i+1,i-W,i+W])if(dd[j]<0&&open(j)&&dp[j]!==0){dd[j]=dd[i]+1;par[j]=i;q2.push(j)}}
  s.cornered=best===me&&dp[me]>=0&&dp[me]<=1;   // nowhere better than where he stands, and someone right there
  let i=best;while(par[i]>=0&&par[i]!==me)i=par[i];
  return {x:i%W+0.5,z:Math.floor(i/W)+0.5};
}
// the greenhouse gates: shut ones are walls (for everyone, the Dill included)
function bGates(ctx){const {BP,BSOLID,F}=ctx;BSOLID.clear();for(const p of BP.props)if(p.kind==='gate'&&p.st===1)BSOLID.add(Math.floor(p.z)*F.W+Math.floor(p.x))}
// the Big Dill: a tall cucumber in sunglasses, with stubby vine arms; lying down to roll; darker and lumpier once pickled
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {ball,fr,m3,rX,rYaw,rZ,seg,slab,spr}=ctx;
    const pk=!!s.frozen||s.stun>0,st=s.state|0,g=s.stun>0?[0.3,0.32,0.08,8]:pk?[0.2,0.28,0.06,8]:[0.12,0.38,0.1,8],gl=pk?[0.32,0.42,0.12,8]:[0.35,0.65,0.25,8],dk=[0.03,0.03,0.04,4];
    let B;
    if(st===5){B={p:[s.x,0.24,s.z],R:m3(rYaw(s.face||0),rX(Math.PI/2)),lo:[s.ph,0,0]};B.p=[s.x-Math.sin(s.face||0)*0.5,0.24,s.z+Math.cos(s.face||0)*0.5];   // curled up on the floor
      for(let i=0;i<5;i++){const a=t*5+i*1.26;spr(s.x+Math.cos(a)*0.45,0.75,s.z+Math.sin(a)*0.45,0.1,0.1,7,1,0.95,0.5,1,1)}}
    else{const w=st===1||st===6?0.18+Math.sin(t*(st===6?24:16))*0.08:0;B=fr(s,Math.abs(Math.sin(t*(st===6?24:16)))*0.05,rZ(-w))}   // running, leaning into it
    seg(B,[0,0.08,0],[0,0.95,0],0.2,0.19,g);ball(B,[0,0.95,0],[0.19,0.12,0.19],g);ball(B,[0,0.08,0],[0.2,0.08,0.2],g);
    for(let i=0;i<6;i++){const a=i/6*6.283;seg(B,[Math.cos(a)*0.19,0.12,Math.sin(a)*0.19],[Math.cos(a)*0.18,0.92,Math.sin(a)*0.18],0.022,0.02,gl)}
    for(let i=0;i<(pk?26:14);i++){const a=i*2.4,h=0.15+((i*0.37)%1)*0.75;ball(B,[Math.cos(a)*0.2,h,Math.sin(a)*0.2],pk?0.035:0.022,gl,true)}
    slab(B,[0.19,0.78,0],[0.02,0.04,0.13],dk);for(const z of[-1,1])ball(B,[0.2,0.78,z*0.065],[0.012,0.035,0.05],[0.3,0.6,0.9,4],true);   // sunglasses
    slab(B,[0.195,0.62,0],[0.01,st===2?0.035:0.01,0.06],dk);
    if(st!==4)for(const z of[-1,1]){const up=st===2?0.1:Math.sin(t*4+z)*0.03;seg(B,[0,0.55,z*0.19],[0.12,0.35+up,z*0.32],0.025,0.02,gl);ball(B,[0.12,0.35+up,z*0.32],0.035,gl,true);
      seg(B,[0,0.1,z*0.1],[Math.sin(t*6+(z>0?0:3))*0.06*(st===1?1:0),0,z*0.12],0.03,0.025,gl)}
    for(let i=0;i<5;i++){const a=t*0.7+i*1.26,r=1.2+Math.sin(t+i)*0.4;spr(s.x+Math.cos(a)*r,0.15+((t*0.3+i*0.2)%1)*0.7,s.z+Math.sin(a)*r,0.06,0.06,7,0.6,0.85,1.2,0.6,1)}
  };
const capped=s=>{if(s.state===5)s.t=Math.min(s.t,0.3);else s.stun=0};
// a player pulls a lever: the gates shut for a while
const act=(p,held,m,who,ctx)=>{const {BP,bpSound,mpTargets}=ctx;
  switch(p.kind){
case 'glever':if(p.cd<=0){const busy=g=>mpTargets().some(t=>Math.floor(t.x)===Math.floor(g.x)&&Math.floor(t.z)===Math.floor(g.z))||Math.floor(m.x)===Math.floor(g.x)&&Math.floor(m.z)===Math.floor(g.z);
      for(const q of BP.props){if(q.kind==='glever')q.cd=14;if(q.kind==='gate'&&!busy(q)){q.st=1;q.t=10}}bGates(ctx);bpSound('gate',p)}break;

  }
};
const expire=(p,ctx)=>{if(p.kind==='gate'){p.st=0;bGates(ctx)}else p.st=0};
// the guest's copy of the props changed: shut gates are walls, once, after the lot
const applyChange=p=>p.kind==='gate';
const applyDone=(ctx)=>{const {BP,bpSound}=ctx;bGates(ctx);bpSound('gate',BP.props.find(p=>p.kind==='gate'))};
const makeProps=()=>[['gate',3.5,5.5],['gate',13.5,5.5],['gate',6.5,13.5],['gate',10.5,13.5],['glever',1.3,13.5,[1,0]],['glever',15.7,13.5,[-1,0]],['glever',1.3,5.5,[1,0]],['glever',15.7,5.5,[-1,0]]];
const labelLever=p=>p.cd>0?'the gates are shut':'shut the greenhouse gates';
const drawProp=(p,t,m,ctx)=>{const {ZERO3,rYaw,seg,slab,solidAt}=ctx;
  const iron=[0.32,0.32,0.34,4];
  switch(p.kind){
case 'gate':{const along=solidAt(p.x-1,p.z)&&solidAt(p.x+1,p.z),G={p:[p.x,0,p.z],R:rYaw(along?0:Math.PI/2),lo:ZERO3},sh=p.st===1;   // the panel spans the corridor
        for(const z of[-0.48,0.48])seg(G,[0,0,z],[0,1.1,z],0.05,0.05,iron);
        if(sh){slab(G,[0,0.55,0],[0.02,0.55,0.46],[0.55,0.75,0.85,7]);for(let i=-2;i<=2;i++)seg(G,[0,0.02,i*0.18],[0,1.08,i*0.18],0.015,0.015,iron);seg(G,[0,1.08,-0.48],[0,1.08,0.48],0.025,0.025,iron);seg(G,[0,0.55,-0.48],[0,0.55,0.48],0.02,0.02,iron)}
        break}

  }
  if(p.kind==='glever')drawLever(p,t,ctx);
};
const cue=(s,from,to,k,d,ctx)=>{const {BS,noise,tell}=ctx;
if(to===5){tell(BS.said.dc?'Got him! Hit him while he is curled up!':'Cornered! The Big Dill curls up into a ball. Hit him!',2);BS.said.dc=1;noise(0.5,0.15*k,1500,1)}if(to===6)noise(0.6,0.2*k,600,0.7)
};

export default {
  id:'dill',hint:'Chase him into a dead end',armor:0.05,name:'The Big Dill',title:'Cool as a cucumber',arena:'The Cold Frame',bi:2,hp:300,rad:0.42,gems:40,col:'#4fa83a',
  intro:'It is very cold in here, and it smells of vinegar.',taunt:'Stay frosty.',
  layout:[   // the greenhouse: planter rows, loops, and dead ends (more of them once the gates shut)
    '#################',
    '#...#.......#...#',
    '#.#.#.#####.#.#.#',
    '#.#...#...#...#.#',
    '#.#####.#.#####.#',
    '#.......#.......#',
    '#.###.#####.###.#',
    '#...#.......#...#',
    '###.###.#.###.###',
    '#.....#.#.#.....#',
    '#.###.#...#.###.#',
    '#.#.#.......#.#.#',
    '#.#.###.#.###.#.#',
    '#...#...#...#...#',
    '#.#.#.##.##.#.#.#',
    '#.#...........#.#',
    '#################'],
  props:makeProps,
  labels:{glever:labelLever},
  tick,draw,capped,act,expire,applyChange,applyDone,drawProp,cue,
  dillPlan,
};
