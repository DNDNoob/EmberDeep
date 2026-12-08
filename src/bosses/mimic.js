// Boss 6, The Grand Mimic: hops, lashes its tongue (and reels you in), spits coins. Then it shuts, its decoys line up beside it, and they
// all shuffle. Keep your eye on it: strike the right chest and it is dazed and open; strike a wrong one and that one bites. Faster each round.
// States: 1 hopping, 2 winding up the tongue, 3 lashing, 4 spitting coins, 5 dealing (chests line up), 6 shuffling, 7 waiting to be struck,
// 8 laughing at you. The shell game runs on a schedule on the shared clock (BP.x.sh), so everyone sees the same swaps.
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {turnToward as turnTo} from '../lib/anim.js';
import {clamp} from '../lib/math.js';

// 5 The Grand Mimic: hops, lashes its tongue (and reels you in), spits coins. Then it shuts, its decoys line up beside it, and they all
// shuffle. Keep your eye on it: strike the right chest and it is dazed and open; strike a wrong one and that one bites. Faster each round.
const tick=(s,dt,T0,T,ctx)=>{const {BP,F,bShot,bSpd,bToward,bzAdd,r3}=ctx;
    const sp=bSpd(s),dec=F.shades.filter(q=>q.type===6&&q.role==='decoy');
    switch(s.state){
      case 1:{bToward(s,T,1.6*sp,dt,1.1);
        if(s.c3<=0){mimicDeal(s,dec,ctx);return}
        if(s.c1<=0&&bDist(s,T)<3.6){bSet(s,2,0.55);s.c1=3.4}
        else if(s.c2<=0){bSet(s,4,0.5);s.c2=5}
        break}
      case 2:s.face=turnTo(s.face,bAim(s,T),4*dt);if(s.t<=0){bzAdd({k:'line',x:r3(s.x),z:r3(s.z),yaw:r3(s.face),len:3.8,w:0.22,life:0.45,pull:1,ow:s.rad+0.45});bSet(s,3,0.5)}break;
      case 3:if(s.t<=0)bSet(s,1);break;
      case 4:if(s.t<=0){for(let i=0;i<10;i++)bShot(s,s.face+(Math.random()-0.5)*1.6,{sp:3.5+Math.random()*2.5,r:0.09,c:[1,0.8,0.25],y:0.35,life:3});bSet(s,1)}break;
      case 5:case 6:mimicMove(dec,undefined,ctx);if(s.t<=0){if(s.state===5)bSet(s,6,BP.x.sh?BP.x.sh.len:3);else{mimicMove(dec,true,ctx);bSet(s,7,7);for(const q of dec)if(!q.dead)q.state=7}}break;
      case 7:if(s.t<=0)mimicEnd(s,dec,'slow',undefined,undefined,ctx);break;   // too slow: it bursts out laughing
      case 8:if(s.t<=0)bSet(s,1);break;
      default:bSet(s,1);
    }
  };
// ---- the Mimic's shell game: the chests line up, the real one shows its teeth for a moment, then they swap in pairs, each pair
// swinging round each other. Everyone works the same positions out from the schedule (BP.x.sh), so the swaps look the same for all.
// ---- the Mimic's shell game: the chests line up, the real one shows its teeth for a moment, then they swap in pairs, each pair
// swinging round each other. Everyone works the same positions out from the schedule (BP.x.sh), so the swaps look the same for all.
function mimicDeal(s,dec,ctx){const {BP,F,R,r2}=ctx;
  const r=s.round=(s.round|0)+1,n=Math.min(3+r,1+dec.length),cx=F.W/2,cz=F.H/2;
  const slots=[];for(let k=0;k<n;k++)slots.push([r2(cx+(k-(n-1)/2)*1.7),r2(cz)]);
  const who=[s,...dec.slice(0,n-1)],order=who.map((q,k)=>k).sort(()=>Math.random()-0.5);
  const d=r2(Math.max(0.3,0.75-0.07*r)),ns=4+2*Math.min(r,5),sw=[];
  for(let k=0;k<ns;k++){const a=(Math.random()*n)|0;let b=(Math.random()*(n-1))|0;if(b>=a)b++;sw.push([a,b])}
  const show=1.9;
  BP.x.sh={t0:r2(R.time+show),d,sw,slots,c:who.map((q,k)=>[F.shades.indexOf(q),order[k]]),len:r2(ns*d+0.3)};BP.x.pk=0;BP.dirty=true;
  who.forEach((q,k)=>{const sl=slots[order[k]];q.x=sl[0];q.z=sl[1];q.face=Math.PI/2;if(q!==s){q.dead=false;q.hp=1;q.state=5;q.stun=0}});
  bSet(s,5,show);
}
function mimicPos(si,ctx){const {BP,R}=ctx;
  const S=BP.x.sh;if(!S||!S.c)return null;const e=S.c.find(c=>c[0]===si);if(!e)return null;
  let sl=e[1];const t=(R.time-S.t0)/S.d;
  for(let k=0;k<S.sw.length;k++){
    if(t<k)return S.slots[sl];
    const [a,b]=S.sw[k];if(sl!==a&&sl!==b)continue;const o=sl===a?b:a;
    if(t<k+1){const f=t-k,e2=f*f*(3-2*f),A=S.slots[sl],B=S.slots[o],mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2,rr=Math.hypot(B[0]-A[0],B[1]-A[1])/2,an=Math.atan2(A[1]-mz,A[0]-mx)+Math.PI*e2;
      return [mx+Math.cos(an)*rr,mz+Math.sin(an)*Math.max(rr*0.6,0.9)]}
    sl=o;
  }
  return S.slots[sl];
}
function mimicMove(dec,snap,ctx){const {F,bMain}=ctx;
  const m=bMain();for(const q of [m,...dec]){if(q.dead&&q!==m)continue;const p=mimicPos(F.shades.indexOf(q),ctx);if(!p)continue;q.x=p[0];q.z=p[1];q.gx=Math.floor(q.x);q.gy=Math.floor(q.z);q.face=Math.PI/2}
}
// how a round ends: 'found' (the right chest), 'wrong' (a decoy, which bites whoever struck it), or 'slow'
function mimicEnd(m,dec,why,q,by,ctx){const {BP,bHit,bOpen,bShot,bWho,bossKill,mpTargets}=ctx;
  for(const d of dec)if(!d.dead){d.killer=null;bossKill(d)}
  BP.x.sh=null;BP.x.pk=1;BP.dirty=true;m.c3=why==='found'?9:7;m.c1=2;m.c2=Math.max(m.c2,2);
  if(why==='found'){bSet(m,1);bOpen(m,0.1,4.5,0.14);m.stun=1.4;return}
  if(why==='wrong'&&by){const t=mpTargets().find(t=>bWho(t)===by);if(t)bHit(t)}
  for(let i=0;i<8;i++)bShot(m,i/8*6.283,{sp:3.5,r:0.09,c:[1,0.8,0.25],y:0.35,life:2.2});
  bSet(m,8,1.6);
}
function mimicModel(s,t,ag,ctx){const {ball,fpt,fr,rZ,seg,slab,spr,subF}=ctx;
  const st=s.state|0,shut=s.role==='decoy'||st===5&&ag>1.3||st===6||st===7,wd=[0.42,0.24,0.1,6],gold=[1.1,0.8,0.25,4],dk=[0.05,0.02,0.02,8],tooth=[0.95,0.92,0.82,8];
  const hop=!shut&&st===1?Math.abs(Math.sin(t*6+s.ph))*0.1:0;
  const B=fr(s,hop,rZ(0),1.2);
  slab(B,[0,0.16,0],[0.24,0.16,0.33],wd);for(const z of[-0.22,0,0.22])slab(B,[0,0.16,z],[0.245,0.165,0.02],gold);
  const lid=shut?0:st===8?0.9+0.3*Math.abs(Math.sin(t*12)):st===5?1.1:st===2||st===3?1.2:st===4?0.9:0.35+0.25*Math.abs(Math.sin(t*3));
  const L=subF(B,[-0.24,0.32,0],rZ(lid));
  slab(L,[0.24,0.05,0],[0.24,0.05,0.33],wd);seg(L,[0.24,0.1,-0.33],[0.24,0.1,0.33],0.24,0.24,wd);
  for(const z of[-0.22,0,0.22])slab(L,[0.24,0.06,z],[0.25,0.06,0.02],gold);slab(L,[0.49,0.0,0],[0.02,0.04,0.04],gold);
  if(!shut){for(let i=0;i<7;i++){const z=(i-3)*0.09;seg(B,[0.22,0.31,z],[0.22,0.37,z],0.02,0.002,tooth);seg(L,[0.46,0,z],[0.46,-0.06,z],0.02,0.002,tooth)}
    slab(B,[0,0.3,0],[0.22,0.01,0.31],[0.35,0.02,0.04,8]);
    for(const z of[-1,1])ball(B,[0.05,0.42,z*0.12],0.035,[2.6,1.8,0.2,7],true);
    if(st===3){const ex2=clamp(ag/0.2,0,1)*3.8/1.2;let p=[0.1,0.3,0];for(let i=1;i<=8;i++){const q=[0.1+ex2*i/8,0.3+Math.sin(i+t*20)*0.02,Math.sin(i*1.3+t*15)*0.03];seg(B,p,q,0.05,0.045,[0.85,0.3,0.4,1]);p=q}ball(B,p,0.07,[0.85,0.3,0.4,1],true)}
    else if(st!==4)seg(B,[0.1,0.3,0],[0.3,0.25,0.05],0.05,0.04,[0.85,0.3,0.4,1]);
    for(let i=0;i<3;i++){const k=(t*0.7+i/3)%1;const q=fpt(B,[0.15,0.35+k*0.2,(i-1)*0.15]);spr(q[0],q[1],q[2],0.04,0.04,1,1,0.85,0.4,1-k,0)}}
}
// the Grand Mimic: a treasure chest with a mouth full of teeth and a very long tongue; shut, it looks like any other chest
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {BP,F,bMain}=ctx;const m=bMain();let q=s;if(m&&(m.state===5||m.state===6)&&BP.x.sh){const p=mimicPos(F.shades.indexOf(s),ctx);if(p)q=Object.assign({},s,{x:p[0],z:p[1],face:Math.PI/2})}mimicModel(q,t,ag,ctx)};
// a blow lands on a chest: the real one when they stop opens it up, a wrong one bites whoever struck it; false when it does no harm
const struck=(s,by,ctx)=>{const {BP,F,bMain}=ctx;
const m=bMain();if(!m)return false;
    if(m.state===7&&!BP.x.pk&&(s===m||s.role==='decoy')){const dec=F.shades.filter(q=>q.type===6&&q.role==='decoy');if(s===m)mimicEnd(m,dec,'found',undefined,undefined,ctx);else mimicEnd(m,dec,'wrong',s,by,ctx);return false}
    if(s.role==='decoy'||m.state>=5&&m.state<=7)return false;
    return true
};
const cue=(s,from,to,k,d,ctx)=>{const {noise,tell,tone}=ctx;
if(to===2||to===4){tone(120,0.12,'square',0.12*k);tone(90,0.12,'square',0.12*k,0.13)}if(to===3)noise(0.25,0.15*k,1800,1.5);
    if(to===5){tell('It shuts its lid, and more chests appear. Watch the real one!',2.2);for(let i=0;i<6;i++)noise(0.12,0.1*k,700,1,i*0.1)}
    if(to===7)tell('Which one is it? Strike it!',2);
    if(to===1&&from===7){tone(80,0.6,'sawtooth',0.18*k,0,-40);tell('Found it!',1.4)}
    if(to===8&&from===7){for(let i=0;i<5;i++)tone(300-i*30,0.12,'square',0.08*k,i*0.12);tell('CHOMP! Wrong chest. It laughs at you.',2)}
};

export default {
  id:'mimic',hint:'Keep your eye on the real chest',armor:0.05,name:'The Grand Mimic',title:'Not every chest is a chest',arena:'The Counting House',bi:0,hp:320,rad:0.45,gems:60,col:'#d9a441',
  intro:'Treasure! Heaps of it. Look how still it sits.',taunt:'CHOMP CHOMP CHOMP',
  layout:B_OPEN([[3,4],[13,4],[3,12],[13,12]]),
  decoys:5,
  tick,draw,struck,cue,
  mimicPos,
};
