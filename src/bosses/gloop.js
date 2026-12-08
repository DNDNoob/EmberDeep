// Boss 3, The Gloop (and every piece of it): hops after you and splats. Every blow knocks it flying: bank it off the bumpers and into
// one of the furnaces to burn it. Burned enough, it splits, and every piece has to go in too.
// States: 1 waiting to hop, 2 hopping, 3 splatted, 4 winding up a leap, 5 leaping, 7 flying (knocked).
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {clamp} from '../lib/math.js';

// 2 The Gloop (and every piece of it): hops after you and splats. Every blow knocks it flying: bank it off the bumpers and into one of
// the furnaces to burn it. Burned enough, it splits, and every piece has to go in too.
const tick=(s,dt,T0,T,ctx)=>{const {bHit,bMove,bShake,bSpd,bzAdd,r3}=ctx;
    const sp=bSpd(s),big=s.size>0.9;
    if(s.state===7){gloopFly(s,dt,ctx);return}
    switch(s.state){
      case 1:if(s.t<=0){const d=bDist(s,T),a=bAim(s,T),hop=Math.min(Math.max(d-s.rad*0.5,0.4),1.4+1.2*s.size);s.face=a;s.vx=Math.cos(a)*hop/0.6;s.vz=Math.sin(a)*hop/0.6;bSet(s,2,0.6)}break;
      case 2:bMove(s,s.vx*sp,s.vz*sp,dt);if(s.t<=0){
        for(const t of T0)if(bDist(s,t)<s.rad+0.25)bHit(t);
        if(s.size>0.5)bzAdd({k:'ring',x:r3(s.x),z:r3(s.z),v:3,max:0.8+1.2*s.size,w:0.14,hh:0.2,c:[0.4,1,0.3]});
        bzAdd({k:'pool',x:r3(s.x),z:r3(s.z),r:0.3+0.4*s.size,life:6,c:[0.25,0.75,0.15],fx:'goo'});bSet(s,3,0.35)}break;
      case 3:if(s.t<=0){
        if(big&&s.c1<=0){s.c1=7.5;s.lx=T.x;s.lz=T.z;bzAdd({k:'mark',x:r3(T.x),z:r3(T.z),r:1.2,delay:1.4,c:[0.4,1,0.3],ring:3});bSet(s,4,0.5)}
        else bSet(s,1,(0.65-0.25*(1-s.size))/Math.min(sp,1.4))}break;
      case 4:if(s.t<=0){s.vx=(s.lx-s.x)/0.9;s.vz=(s.lz-s.z)/0.9;s.face=Math.atan2(s.vz,s.vx);bSet(s,5,0.9)}break;
      case 5:bMove(s,s.vx,s.vz,dt);if(s.t<=0){bzAdd({k:'pool',x:r3(s.x),z:r3(s.z),r:1.1,life:7,c:[0.25,0.75,0.15],fx:'goo'});bShake(0.6,s.x,s.z);bSet(s,3,0.9)}break;
      default:bSet(s,1,0.4);
    }
  };
// ---- the Gloop's pinball
function gloopKnock(s,h){
  if(!(h.dx||h.dz))return;const v=(s.size>0.9?5.2:s.size>0.5?6.8:8.2)*(0.85+Math.min(+h.d||1,6)*0.05);
  s.vx=h.dx*v;s.vz=h.dz*v;s.face=Math.atan2(s.vz,s.vx);s.stun=0;bSet(s,7,0);
}
function gloopFly(s,dt,ctx){const {BP,bMove,bShake,bpSound}=ctx;
  const hit=bMove(s,s.vx,s.vz,dt);if(hit&1)s.vx=-s.vx*0.85;if(hit&2)s.vz=-s.vz*0.85;if(hit&3)bShake(0.15,s.x,s.z);
  for(const b of BP.props)if(b.kind==='bumper'){const dx=s.x-b.x,dz=s.z-b.z,d=Math.hypot(dx,dz),m=0.42+s.rad*0.85;
    if(d<m&&d>1e-4){const nx=dx/d,nz=dz/d,vn=s.vx*nx+s.vz*nz;if(vn<0){s.vx-=2*vn*nx;s.vz-=2*vn*nz}
      const v0=Math.hypot(s.vx,s.vz)||1,v=Math.max(v0*1.15,6);s.vx*=v/v0;s.vz*=v/v0;s.x=b.x+nx*m;s.z=b.z+nz*m;b.st=1;b.t=0.35;BP.dirty=true;bpSound('boing',b)}}
  for(const f of BP.props)if(f.kind==='furnace'){const mx=f.x+f.ex[0]*0.3,mz=f.z+f.ex[1]*0.3;
    if(Math.hypot(s.x-mx,s.z-mz)<0.85+s.rad*0.5&&s.vx*f.ex[0]+s.vz*f.ex[1]<=0.5){gloopBurn(s,f,ctx);return}}
  const k=Math.exp(-1.15*dt);s.vx*=k;s.vz*=k;s.face=Math.atan2(s.vz,s.vx);
  if(Math.hypot(s.vx,s.vz)<1.2)bSet(s,3,0.5);
}
function gloopBurn(s,f,ctx){const {BP,bShake,bpSound,potBurst,wKill}=ctx;
  f.st=2;f.t=1.5;BP.dirty=true;bpSound('roar',f);
  potBurst(s.x,0.5,s.z,[1,0.5,0.1],50,1.6);bShake(0.6,s.x,s.z);
  if(s.role==='main'){s.hp-=0.34*s.hpMax;s.hitT=0.4;s.hpShow=5}else s.hp=0;
  if(s.hp<=0){s.killer=null;wKill(s);return}
  s.x=f.x+f.ex[0]*(s.rad+0.7);s.z=f.z+f.ex[1]*(s.rad+0.7);s.vx=f.ex[0]*5.5;s.vz=(Math.random()-0.5)*4;bSet(s,7,0);   // spat back out, smoking
}
// the Gloop: a shining green blob with two bobbing eyes (squashes when it lands, stretches when it jumps)
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {ball,fpt,rYaw,slab,spr}=ctx;
    const z=s.size,st=s.state|0;let y=0,sq=1;
    if(st===2){const p=clamp(ag/0.6,0,1);y=Math.sin(p*Math.PI)*0.45*Math.sqrt(z);sq=1.15}
    else if(st===5){const p=clamp(ag/0.9,0,1);y=Math.sin(p*Math.PI)*0.75;sq=1.2}
    else if(st===1||st===4){sq=0.8+0.2*Math.cos(t*14)}
    else if(st===3){const p=clamp(ag/0.3,0,1);sq=0.65+0.35*p}
    else if(st===7){sq=0.7+0.05*Math.sin(t*30);y=0.05}   // knocked flying
    const crust=false,r=0.62*z,B={p:[s.x,y,s.z],R:rYaw(s.face||0),lo:[s.ph,0,0]},g=crust?[0.42,0.32,0.18,6]:[0.18,0.62,0.12,8];   // baked under a lamp: a cracked brown crust
    ball(B,[0,r*0.75*sq,0],[r/Math.sqrt(sq),r*0.75*sq,r/Math.sqrt(sq)],g);
    if(crust)for(let i=0;i<8;i++){const a=i*0.8;slab(B,[Math.cos(a)*r*0.8,r*(0.5+0.3*Math.sin(i*1.7)),Math.sin(a)*r*0.8],[0.01,r*0.25,0.006],[0.12,0.08,0.04,8],rYaw(a))}
    else ball(B,[0,r*0.75*sq,0],[r*0.55,r*0.5*sq,r*0.55],[0.3,1.1,0.2,7]);
    for(const q of[-1,1]){const e=fpt(B,[r*0.6,r*1.05*sq,q*r*0.3]);ball({p:e,R:B.R},[0,0,0],0.11*z+0.02,[0.95,0.95,0.9,8],true);ball({p:e,R:B.R},[0.07*z+0.01,0,0],0.05*z+0.01,[0.02,0.02,0.02,8],true)}
    for(let i=0;i<3;i++){const k=(t*0.5+i/3+s.ph)%1,q=fpt(B,[Math.cos(i*2)*r*0.4,r*(0.2+k*1.1)*sq,Math.sin(i*2)*r*0.4]);spr(q[0],q[1],q[2],0.05*z+0.02,0.05*z+0.02,7,0.6,1,0.5,0.7*(1-k),1)}
    if(s.role==='main'&&st===4)spr(s.x,0.5,s.z,1.8,1.8,7,0.3,1,0.2,0.3,1);
  };
// the fight has started: the furnace mouths are hot underfoot
const start=(ctx)=>{const {BP,MP,bzAdd,r3}=ctx;
  if(!MP.guest)for(const f of BP.props)if(f.kind==='furnace')bzAdd({k:'pool',x:r3(f.x+f.ex[0]*0.45),z:r3(f.z+f.ex[1]*0.45),r:0.5,life:1e5,c:[0.9,0.3,0.05],fx:'burn'});
};
// a piece has died: the Gloop splits into two smaller ones
const kill=(s,x,z,near,ctx)=>{const {F,say}=ctx;
  if(s.size>0.3){
   // the Gloop splits into two smaller ones
    const kids=F.shades.filter(q=>q.type===6&&q.role==='part'&&q.dead&&!q.born&&Math.abs(q.size-(s.size>0.9?0.6:0.35))<0.01).slice(0,2);
    kids.forEach((q,j)=>{const a=(s.face||0)+(j?1.6:-1.6);q.x=clamp(x+Math.cos(a)*0.6,1.5,F.W-1.5);q.z=clamp(z+Math.sin(a)*0.6,1.5,F.H-1.5);q.dead=false;q.born=true;q.hp=q.hpMax;q.state=3;q.t=0.6;q.stun=0;q.c1=2+j});
    if(near)say(s.size>0.9?'The Gloop splits in two!':'It splits again!',1.6);
  
  }
};
const makeProps=()=>[['bumper',4.8,5.2],['bumper',12.2,5.2],['bumper',8.5,10.4],['bumper',4.8,12.7],['bumper',12.2,12.7],['furnace',1.0,8.5,[1,0]],['furnace',16.0,8.5,[-1,0]]];
const drawProp=(p,t,m,ctx)=>{const {ID3,ZERO3,ball,rYaw,seg,slab,spr}=ctx;
  const f={p:[p.x,0,p.z],R:ID3,lo:ZERO3};
  switch(p.kind){
case 'bumper':{const fl=p.st===1?1:0;seg(f,[0,0,0],[0,0.28,0],0.33,0.3,[0.25,0.25,0.3,4]);
        for(let i=0;i<3;i++)seg(f,[0,0.28+i*0.09,0],[0,0.37+i*0.09,0],0.36,0.36,i%2?[1.6+fl*2,1.5+fl*2,1.3+fl,7]:[1.4+fl*2,0.12+fl,0.12,7]);
        ball(f,[0,0.56,0],[0.36,0.1,0.36],[1.8+fl*2,0.3+fl,0.25,7]);if(fl)spr(p.x,0.5,p.z,1.6,1.6,7,1,0.5,0.4,0.5,1);break}
case 'furnace':{const a=Math.atan2(p.ex[1],p.ex[0]),Fu={p:[p.x,0,p.z],R:rYaw(a)},br=[0.35,0.16,0.1,8],roar=p.st===2?1:0;
        slab(Fu,[0.05,0.6,0],[0.12,0.6,0.95],br);slab(Fu,[0.14,1.22,0],[0.18,0.06,1],br);
        for(const z of[-1,1])slab(Fu,[0.14,0.45,z*0.82],[0.16,0.45,0.13],br);
        slab(Fu,[0.07,0.45,0],[0.02,0.4,0.68],[2.2+roar*2,0.7+roar,0.1,7]);
        for(let i=0;i<8;i++){const k=(t*(1.2+roar*2)+i/8)%1;spr(p.x+p.ex[0]*(0.15+k*0.3)+Math.sin(i*2.1)*0.3*Math.abs(p.ex[1]),0.15+k*(0.8+roar),p.z+Math.cos(i*2.1)*0.5*Math.abs(p.ex[0]),0.3,0.4,11,1,0.5,0.1,(1-k)*(0.6+roar*0.4),1)}
        if(roar)spr(p.x+p.ex[0]*0.6,0.6,p.z+p.ex[1]*0.6,2.5,2.5,7,1,0.45,0.1,0.6*Math.min(1,p.t),1);break}

  }
};
const light=(p,d,lights)=>{
  if(p.kind==='furnace')lights.push([d-2,p.x+p.ex[0]*0.6,0.6,p.z+p.ex[1]*0.6,[1,0.45,0.1],p.st===2?2.6:1.1,4.5]);
  else if(p.kind==='bumper'&&p.st===1)lights.push([d,p.x,0.7,p.z,[1,0.3,0.25],1.4,3]);
};
const applyChange=(p,ctx)=>{const {bpSound}=ctx;if(p.kind==='bumper'&&p.st===1)bpSound('boing',p);else if(p.kind==='furnace'&&p.st===2)bpSound('roar',p)};
const cue=(s,from,to,k,d,ctx)=>{const {noise,tone}=ctx;
if(to===2)tone(180,0.25,'sine',0.12*k,0,220);if(to===3&&from===2)noise(0.25,0.18*k*s.size,250,0.8);if(to===4){tone(90,0.6,'sine',0.15*k,0,140)}if(to===3&&from===5){tone(50,0.6,'sine',0.35*k);noise(0.5,0.3*k,180,0.5)}
    if(to===7){tone(220,0.18,'square',0.1*k,0,-120);noise(0.12,0.15*k,1500,1.5)}
};

export default {
  id:'gloop',hint:'Knock it into the furnaces',armor:0.2,name:'The Gloop',title:'It splits when it is hurt',arena:'The Ooze Pit',bi:1,hp:120,rad:0.7,gems:35,col:'#6ee05a',
  intro:'The floor is wet, and the wet is moving.',taunt:'BLORP.',
  layout:B_OPEN([]),
  props:makeProps,
  // the pieces it splits into (each waits off the map, dead, until it is born): count, size, radius, health
  parts:[{n:2,size:0.6,rad:0.45,hp:50},{n:4,size:0.35,rad:0.27,hp:20}],
  tick,draw,start,kill,knock:gloopKnock,drawProp,light,applyChange,cue,
};
