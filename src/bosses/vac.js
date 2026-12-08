// Boss 7, Sir Suckalot: chases you and blasts dust; then he sucks, dragging you and loose junk to his nozzle. Walk a bowling ball into his
// suction: three of them and his bag bursts and he is on his back, wide open. Every time, he gets back up angrier.
// States: 1 chasing, 2 winding up the suck, 3 sucking, 4 choking on a ball, 5 blasting dust, 7 on his back (open).
import {bSet,bAim} from './kit.js';
import {turnToward as turnTo} from '../lib/anim.js';
import {clamp} from '../lib/math.js';
import {angDiff as angD} from '../lib/anim.js';

// 6 Sir Suckalot: chases you and blasts dust; then he sucks, dragging you and loose junk to his nozzle. Walk a bowling ball into his
// suction: three of them and his bag bursts and he is on his back, wide open. Every time, he gets back up angrier.
const tick=(s,dt,T0,T,ctx)=>{const {bShot,bSpd,bToward,bzAdd,r2,r3}=ctx;
    const sp=bSpd(s),rg=Math.min(s.rage|0,4);
    switch(s.state){
      case 1:{bToward(s,T,(1.5+0.15*rg)*sp,dt,1.6);
        if(s.c1<=0){bSet(s,2,0.8);s.c1=Math.max(4,7-0.8*rg)}
        else if(s.c2<=0){bSet(s,5,0.6);s.c2=5.5}
        break}
      case 2:s.face=turnTo(s.face,bAim(s,T),3*dt);if(s.t<=0){const L=3.6+0.6*rg;bzAdd({k:'cone',fx:'pull',x:r3(s.x),z:r3(s.z),yaw:r3(s.face),cone:0.65,len:8.5,life:L,ow:s.rad+0.35,pk:r2(1+0.12*rg)});s.jT=0.3;bSet(s,3,L)}break;
      case 3:s.jT-=dt;if(s.jT<=0){s.jT=0.95-0.12*rg;vacJunk(s,ctx)}if(s.t<=0)bSet(s,1);break;   // (a ball held in the suction is checked in bpHost)
      case 4:if(s.t<=0){bSet(s,1);s.c1=Math.min(s.c1,2.5)}break;   // choking on a ball
      case 5:if(s.t<=0){bzAdd({k:'dust',x:r3(s.x),z:r3(s.z),r:3.4,life:0.5});for(let i=0;i<8;i++)bShot(s,i/8*6.283+Math.random()*0.3,{sp:4,r:0.1,c:[0.7,0.6,0.5],y:0.3,life:2.5});bSet(s,1)}break;
      case 7:if(s.t<=0){bSet(s,1);s.c1=3;s.rage=(s.rage|0)+1}break;   // back on his wheels, and angrier
      default:bSet(s,1);
    }
  };
// ---- the vacuum's junk: stools and boxes skidding across the floor into his nozzle
function vacJunk(s,ctx){const {F,bzAdd,los,r3}=ctx;
  const a=s.face+(Math.random()-0.5)*1.1,r=7.5,x=clamp(s.x+Math.cos(a)*r,1.4,F.W-1.4),z=clamp(s.z+Math.sin(a)*r,1.4,F.H-1.4);
  const d=Math.hypot(s.x-x,s.z-z)||1,v=4.2;if(d<2.5||!los(x,z,s.x,s.z))return;
  bzAdd({k:'roll',sk:(Math.random()*3)|0,x:r3(x),z:r3(z),vx:r3((s.x-x)/d*v),vz:r3((s.z-z)/d*v),r:0.26,life:r3(Math.max(0.3,(d-s.rad-0.35)/v))});
}
// Sir Suckalot: an upright vacuum cleaner with headlamp eyes, a swelling bag and a trunk of a hose
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {ball,fr,rZ,seg,slab,spr}=ctx;
    const st=s.state|0,red=[0.55,0.06,0.05,4],gr=[0.35,0.35,0.37,4],bag=[0.75,0.68,0.55,2],dk=[0.03,0.03,0.03,8],hot=st===7||st===4;
    const B=st===7?fr(s,0.22,rZ(1.45),1.2):fr(s,Math.abs(Math.sin(t*(st===3?30:3)))*0.01,rZ(st===3?-0.1:0),1.2);   // 7: on his back, wheels spinning
    slab(B,[0.12,0.08,0],[0.2,0.07,0.24],hot?[1.6,0.2,0.05,7]:red);slab(B,[0.33,0.05,0],[0.02,0.03,0.22],dk);
    for(const z of[-1,1]){ball(B,[0.3,0.11,z*0.14],0.035,[2.4,2.2,1.6,7],true);ball(B,[-0.04,0.05,z*0.22],[0.05,0.05,0.025],dk,true)}
    seg(B,[-0.02,0.12,0],[-0.12,0.95,0],0.03,0.025,gr);seg(B,[-0.12,0.95,0],[-0.06,1.02,0],0.02,0.02,dk);
    const inf=st===3?1.25+Math.sin(t*8)*0.05:st===5?1.3:1;ball(B,[-0.07,0.55,0],[0.13*inf,0.3,0.15*inf],bag);slab(B,[-0.07,0.3,0],[0.08,0.03,0.1],red);
    // the hose: from the bag round to the front, reaching for you when it sucks
    let p=[-0.02,0.35,0.12];const reach=st===3?1:st===2?0.6:0.2;
    for(let i=0;i<7;i++){const k=(i+1)/7,q=[0.05+k*(0.2+0.45*reach),0.35+Math.sin(k*Math.PI)*0.25-k*0.2*reach+Math.sin(t*3+i)*0.02,0.12-k*0.12];seg(B,p,q,0.035,0.035,gr);p=q}
    seg(B,p,[p[0]+0.06,p[1]-0.02,p[2]],0.035,0.06,dk);
    if(st===3)for(let i=0;i<8;i++){const k=(t*2+i/8)%1,a=(s.face||0)+Math.sin(i*4.1)*0.5,r=(1-k)*6;spr(s.x+Math.cos(a)*r,0.3+Math.sin(i*2.7)*0.25,s.z+Math.sin(a)*r,0.05,0.05,7,0.8,0.8,0.8,0.6*k,0)}
    if(hot)for(let i=0;i<5;i++){const k=(t*0.8+i/5)%1;spr(s.x+Math.sin(i*3)*0.15,0.9+k*0.4,s.z+Math.cos(i*3)*0.15,0.15+k*0.3,0.15+k*0.3,7,0.5,0.5,0.5,0.4*(1-k),0)}
  };
const capped=s=>{if(s.state===7)s.t=Math.min(s.t,0.4);else s.stun=0};
// the host's turn for the props: one ball waits on each ball return; a ball held right in his suction is ripped away and jams the hose
// (the third bursts his bag)
const host=(m,dt,TG,ctx)=>{const {BP,BS,bOpen,bWho,bzAdd,r3}=ctx;
if(BS.started)for(const r of BP.props)if(r.kind==='rack'&&!BP.items.some(q=>q.rk===r.i)&&BP.items.length<3){r.w=(r.w||0)+dt;if(r.w>3){r.w=0;BP.items.push({id:++BP.nid,kind:'ball',x:r.x,z:r.z-0.1,holder:'',rk:r.i});BP.dirty=true}}
if(m.state===3)for(const t of TG){const it=BP.items.find(q=>q.holder===bWho(t));if(!it)continue;
    const a=Math.atan2(t.z-m.z,t.x-m.x),d=Math.hypot(t.x-m.x,t.z-m.z);
    if(d<3&&Math.abs(angD(m.face,a))<0.75){BP.items.splice(BP.items.indexOf(it),1);m.clogs=(m.clogs|0)+1;BP.x.cl=m.clogs;BP.dirty=true;
      if(m.clogs>=3){m.clogs=0;BP.x.cl=0;bSet(m,7,6);bOpen(m,0.1,6,0.16);bzAdd({k:'dust',x:r3(m.x),z:r3(m.z),r:4,life:0.5})}else bSet(m,4,1.3);break}}
};
const makeProps=()=>[['rack',2.1,14.7],['rack',14.9,14.7]];
const drawProp=(p,t,m,ctx)=>{const {ID3,ZERO3,seg,slab}=ctx;
  const f={p:[p.x,0,p.z],R:ID3,lo:ZERO3};
  switch(p.kind){
case 'rack':{slab(f,[0,0.2,0],[0.4,0.2,0.3],[0.15,0.15,0.4,4]);slab(f,[0,0.41,0],[0.42,0.02,0.32],[0.6,0.6,0.65,4]);for(const z of[-0.15,0.15])seg(f,[-0.35,0.45,z],[0.35,0.45,z],0.03,0.03,[0.7,0.7,0.75,4]);break}

  }
};
const ballItem={
  kind:'ball',take:'You heft a bowling ball. It is very heavy.',held:'a bowling ball (heavy)',
  draw:(it,f,x,y,z,ctx)=>{const {ball}=ctx;ball(f,[0,0.11,0],0.11,[0.08,0.06,0.2,4]);for(const q of[[0.07,0.17,0.02],[0.08,0.15,-0.04],[0.09,0.12,0.03]])ball(f,q,0.015,[0.01,0.01,0.01,8],true)},
  carry:(f,ctx)=>{const {ball}=ctx;return ball(f,[0,0,0],0.07,[0.08,0.06,0.2,4])},
};
const cue=(s,from,to,k,d,ctx)=>{const {noise,tell,tone}=ctx;
if(to===2)tone(120,0.8,'sawtooth',0.07*k,0,500);if(to===3){tone(620,3.2,'sawtooth',0.05*k,0,60);noise(3.2,0.09*k,2200,0.7)}
    if(to===4){tone(300,0.15,'square',0.12,0,-200);tone(160,0.6,'sawtooth',0.1,0.15,-90);tell('CLONK! The ball jams his hose!',1.8)}
    if(to===7){noise(0.8,0.35,400,0.5);tone(50,0.8,'sine',0.3);tell('His bag BURSTS! He is on his back. Hit him!',2.2)}
    if(to===1&&from===7)tell('He is back on his wheels, and angrier.',1.8);if(to===5)tone(90,0.4,'square',0.1*k,0,-50)
};
const live=(dt,live,m,ctx)=>{const {BP,BS,say}=ctx;
if(BP.carry==='ball'&&!BS.said.bb){BS.said.bb=1;say('Wait for him to suck, then walk it right into the nozzle.',2.4)}
};

export default {
  id:'vac',hint:'Walk bowling balls into his suction',armor:0.05,name:'Sir Suckalot',title:'He picks up everything',arena:'The Showroom',bi:4,hp:330,rad:0.42,gems:55,col:'#c0392b',
  intro:'Somewhere a motor whines, louder and louder.',taunt:'VRRRRRRRMMMMMM',
  layout:[   // the showroom: display counters to hide behind (his suction does not get round them)
    '#################','#...............#','#...............#','#...............#','#...##.....##...#','#...............#','#...............#','#...............#',
    '#...............#','#...............#','#.......#.......#','#...##.....##...#','#...............#','#...............#','#...............#','#...............#','#################'],
  props:makeProps,
  item:ballItem,
  tick,draw,capped,host,drawProp,cue,live,
};
