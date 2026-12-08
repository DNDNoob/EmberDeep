// Boss 8, The Mime: he copies whoever stands in the spotlight, mirrored across the middle of the stage and a moment late. Walk him onto a
// trapdoor and pull a lever (or have a friend pull it) and down he goes, stuck and open for a beating. Touch him and he hits you; now
// and then he mimes a bow, a box or a rope at someone. Not a sound.
// States: 1 miming, 2 a box of walls, 3 a rope, 4 holding the rope, 5 a bow (a thrown dart), 6 recovering, 9 falling, 10 stuck (open), 11 climbing out.
import {bSet,bDist,bAim,B_OPEN} from './kit.js';
import {drawLever} from './levers.js';
import {clamp} from '../lib/math.js';
import {turnToward as turnTo} from '../lib/anim.js';

// 7 The Mime: he copies whoever stands in the spotlight, mirrored across the middle of the stage and a moment late. Walk him onto a
// trapdoor and pull a lever (or have a friend pull it) and down he goes, stuck and open for a beating. Touch him and he hits you; now
// and then he mimes a bow, a box or a rope at someone. Not a sound.
const tick=(s,dt,T0,T,ctx)=>{const {BP,F,R,bHit,bMove,bOpen,bShot,bSpd,bWho,bzAdd,r3}=ctx;
    const sp=bSpd(s),free=s.state<9;s.hist=s.hist||[];
    let pp=T0.find(t=>bWho(t)===BP.x.pp);
    if(free&&(!pp||(s.ppT=(s.ppT||0)-dt)<=0)){mimeCast(s,T0,ctx);pp=T0.find(t=>bWho(t)===BP.x.pp)}
    if(free&&pp){s.hist.push([R.time,pp.x,pp.z]);while(s.hist.length>2&&s.hist[1][0]<R.time-1.25)s.hist.shift();
      const h=s.hist[0],g={x:clamp(h[1],1.4,F.W-1.4),z:clamp(F.H-h[2],1.4,F.H-1.4)};
      if(Math.hypot(g.x-s.x,g.z-s.z)>0.03){const d=Math.hypot(g.x-s.x,g.z-s.z),v=Math.min(6.5*sp,d/dt);bMove(s,(g.x-s.x)/d*v,(g.z-s.z)/d*v,dt)}
      s.face=turnTo(s.face,bAim(s,pp),6*dt)}
    if(free){
      for(const t of T0){const w=bWho(t);s.tch=s.tch||{};if(bDist(s,t)<s.rad+0.33&&!(s.tch[w]>R.time)){s.tch[w]=R.time+1.3;bHit(t)}}
      for(const p of BP.props)if(p.kind==='trap'&&p.st===1&&Math.hypot(s.x-p.x,s.z-p.z)<0.8){s.x=p.x;s.z=p.z;s.trap=p.i;s.hist.length=0;bSet(s,9,0.8);return}}
    const vic=T0.find(t=>bWho(t)===s.vic)||T;
    switch(s.state){
      case 1:if(s.c1<=0){s.c1=Math.max(3.5,6-0.5*F.boss.cyc);const vs=T0.length>1?T0.filter(t=>t!==pp):T0,v=vs[(Math.random()*vs.length)|0];s.vic=v?bWho(v):'';bSet(s,[2,3,5][(Math.random()*3)|0],0.9)}break;
      case 2:if(s.t<=0){const h=0.85,x=vic.x,z=vic.z,W=(a,b,c,e)=>bzAdd({k:'wall',x0:r3(a),z0:r3(b),x1:r3(c),z1:r3(e),life:4.5});
        W(x-h,z-h,x+h,z-h);W(x+h,z-h,x+h,z+h);W(x+h,z+h,x-h,z+h);W(x-h,z+h,x-h,z-h);bSet(s,1)}break;
      case 3:if(s.t<=0){const a=bAim(s,vic);bzAdd({k:'cone',fx:'tug',x:r3(s.x),z:r3(s.z),yaw:r3(a),cone:0.35,len:8,life:1.4,ow:s.rad+0.4});bSet(s,4,1.4)}break;
      case 4:if(s.t<=0)bSet(s,1);break;
      case 5:if(s.t<=0){bShot(s,bAim(s,vic),{sp:8,r:0.08,c:[0.9,0.9,1],y:0.75,life:2.2,sz:0.4});bSet(s,6,0.4)}break;
      case 6:if(s.t<=0)bSet(s,1);break;
      case 9:if(s.t<=0){bSet(s,10,4.5);bOpen(s,0.12,4.5,0.14)}break;   // down the trapdoor, and stuck in it to the waist
      case 10:if(s.t<=0)bSet(s,11,0.8);break;
      case 11:if(s.t<=0){bSet(s,1);s.ppT=0;s.trap=-1;s.c1=2}break;   // he climbs out, and the spotlight moves on
      default:bSet(s,1);
    }
  };
// ---- the Mime's spotlight: someone new each time
function mimeCast(s,T0,ctx){const {BP,bWho}=ctx;
  if(!T0.length)return;const c=T0.filter(t=>bWho(t)!==BP.x.pp),t=(c.length?c:T0)[(Math.random()*(c.length||T0.length))|0];
  BP.x.pp=bWho(t);s.ppT=22;s.hist.length=0;BP.dirty=true;
}
const mimePuppeteer=(ctx)=>{const {BP,MP,P,bMeId}=ctx;const id=BP.x.pp;if(!id)return null;if(id===bMeId())return P.down?null:{x:P.x,z:P.z};const p=MP.peers.get(id);return p&&p.rx!==undefined?{x:p.rx,z:p.rz}:null};
// the Mime: white face, black beret, striped shirt; every move a pantomime
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {ball,fr,limb,rZ,seg,slab,subF}=ctx;
    const st=s.state|0,wh=[0.95,0.95,0.93,8],bk=[0.04,0.04,0.05,2],gl=[0.98,0.98,0.98,2],red=[0.8,0.05,0.1,8];
    const dy=st===9?-0.85*Math.min(1,ag/0.8):st===10?-0.8+Math.abs(Math.sin(t*3))*0.06:st===11?-0.8*(1-Math.min(1,ag/0.8)):0;   // down a trapdoor, and climbing out
    const tip=(st===1?Math.abs(Math.sin(t*5))*0.04:0)+dy,lean=st===4?-0.25:st===8?0.25:0;
    const B=fr(s,tip,rZ(lean),1.05),U=subF(B,[0,0.46,0]);
    for(const z of[-1,1]){const k=st===1?Math.sin(t*5+(z>0?0:Math.PI))*0.15:0;seg(B,[0,0.46,z*0.05],[k,0.03,z*0.06],0.035,0.03,bk);slab(B,[k+0.03,0.02,z*0.06],[0.06,0.02,0.03],bk)}
    for(let i=0;i<6;i++)seg(U,[0,i*0.05,0],[0,i*0.05+0.05,0],0.085,0.085,i%2?wh:bk);
    const A=(z,e,h)=>{limb(U,[0,0.27,z*0.1],e,h,0.028,0.025,0.022,z>0?wh:bk,z>0?bk:wh,gl,0.035)};
    if(st===2){const k=Math.sin(t*6)*0.04;A(1,[0.12,0.25,0.16],[0.22,0.32+k,0.1]);A(-1,[0.12,0.25,-0.16],[0.22,0.32-k,-0.1])}
    else if(st===3||st===4){const k=Math.sin(t*(st===4?8:3))*0.08;A(1,[0.12,0.22,0.1],[0.25,0.25+k,0.02]);A(-1,[0.1,0.2,-0.08],[0.2,0.18-k,-0.02])}
    else if(st===5||st===6){A(-1,[0.15,0.3,-0.12],[0.32,0.32,-0.05]);A(1,[0.02,0.32,0.15],[st===6?0.2:-0.05,0.32,0.05])}
    else if(st===7||st===8){A(1,[0.14,0.3,0.12],[0.3,0.35,0.12]);A(-1,[0.14,0.3,-0.12],[0.3,0.35,-0.12])}
    else if(st>=9){const k=Math.sin(t*9)*0.08;A(1,[0.05,0.42,0.2],[0.1,0.62+k,0.24]);A(-1,[0.05,0.42,-0.2],[0.1,0.62-k,-0.24])}   // waving for help, silently
    else{const k=Math.sin(t*5)*0.1;A(1,[0.02+k,0.12,0.14],[0.05+k,0.0,0.15]);A(-1,[0.02-k,0.12,-0.14],[0.05-k,0.0,-0.15])}
    seg(U,[0,0.3,0],[0,0.34,0],0.03,0.03,wh);
    const Hd=subF(U,[0,0.42,0],rZ(Math.sin(t*1.3)*0.08));ball(Hd,[0,0,0],[0.08,0.095,0.075],wh);
    for(const z of[-1,1]){slab(Hd,[0.075,0.02,z*0.03],[0.004,0.03,0.008],bk);ball(Hd,[0.077,0.015,z*0.03],0.009,bk,true)}
    ball(Hd,[0.078,-0.045,0],[0.008,0.012,0.02],red,true);ball(Hd,[-0.01,0.08,0.01],[0.09,0.025,0.09],bk);ball(Hd,[-0.01,0.105,0.01],0.012,bk,true);
  };
const capped=s=>{if(s.state===10)bSet(s,11,0.8);else s.stun=0};
// a player pulls a trapdoor lever
const act=(p,held,m,who,ctx)=>{const {BP,bpSound}=ctx;
  switch(p.kind){
case 'mlever':if(p.cd<=0){for(const q of BP.props){if(q.kind==='mlever')q.cd=2.2;if(q.kind==='trap'){q.st=1;q.t=1.1}}bpSound('lever',p)}break;

  }
};
const makeProps=()=>[['trap',4.5,4.5],['trap',12.5,4.5],['trap',8.5,3.5],['mlever',1.3,12.5,[1,0]],['mlever',15.7,12.5,[-1,0]]];
const labelLever=p=>p.cd>0?'':'pull the trapdoor lever';
const drawProp=(p,t,m,ctx)=>{const {ID3,ZERO3,rZ,slab}=ctx;
  const flat={p:[0,0,0],R:ID3,lo:ZERO3};
  switch(p.kind){
case 'trap':{const open=p.st===1||m&&m.trap===p.i&&m.state>=9;
        slab(flat,[p.x,0.004,p.z],[0.62,0.004,0.62],[0.28,0.18,0.09,6]);
        if(open){slab(flat,[p.x,0.008,p.z],[0.55,0.004,0.55],[0.005,0.005,0.005,8]);for(const s2 of[-1,1])slab({p:[p.x+s2*0.55,0.02,p.z],R:rZ(s2*1.2)},[s2*0.27,0,0],[0.27,0.015,0.53],[0.42,0.28,0.14,6])}
        else{slab(flat,[p.x,0.009,p.z],[0.53,0.004,0.53],[0.42,0.28,0.14,6]);slab(flat,[p.x,0.012,p.z],[0.53,0.004,0.015],[0.2,0.12,0.06,6])}
        break}

  }
  if(p.kind==='mlever')drawLever(p,t,ctx);
};
// the footlights along the edge of the stage, and the spotlight
const drawExtra=(t,m,ctx)=>{const {BP,F,ID3,ZERO3,bMeId,ball,slab,spr}=ctx;
  const flat={p:[0,0,0],R:ID3,lo:ZERO3};
for(let x=1.5;x<F.W-1;x+=1.25){slab(flat,[x,0.04,8.5],[0.12,0.04,0.08],[0.12,0.1,0.1,4]);spr(x,0.1,8.4,0.3,0.2,7,1,0.85,0.5,0.6,1)}   // the footlights along the edge of the stage
    const pp=mimePuppeteer(ctx);if(pp){if(BP.x.pp!==bMeId())for(let i=0;i<3;i++)spr(pp.x,0.3+i*0.6,pp.z,0.9-i*0.2,0.9-i*0.2,7,1,0.95,0.75,0.12,1);ball(flat,[pp.x,0.012,pp.z],[0.75,0.003,0.75],BP.x.pp===bMeId()?[0.45,0.42,0.33,7]:[1.1,1.0,0.8,7],true)}
    if(m&&m.x>0)ball(flat,[m.x,0.012,m.z],[0.7,0.003,0.7],[0.6,0.56,0.45,7],true)
};
const cue=(s,from,to,k,d,ctx)=>{const {noise,tell}=ctx;
if(to===9){noise(0.4,0.25*k,300,0.6);tell('Down the trapdoor! He is stuck. Get him!',2)}return
};
const live=(dt,live,m,ctx)=>{const {BP,BS,MP,bMeId,say}=ctx;
const pp=BP.x.pp||'';if(pp!==BS.said.pp){BS.said.pp=pp;if(pp===bMeId())say('The spotlight is on you. He copies your every move, mirrored!',3);else if(pp&&MP.on){const q=MP.peers.get(pp);say('The spotlight is on '+(q&&q.name||'someone')+'.',2)}}
};

export default {
  id:'mime',hint:'He copies whoever stands in the spotlight',armor:0.05,name:'The Mime',title:'Not a sound',arena:'The Silent Stage',bi:0,hp:340,rad:0.32,gems:60,col:'#f2f2f2',
  intro:'...',taunt:'...',
  layout:B_OPEN([]),
  props:makeProps,
  labels:{mlever:labelLever},
  quiet:true,silent:true,
  tick,draw,capped,act,drawProp,drawExtra,cue,live,
};
