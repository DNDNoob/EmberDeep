// The Troll (creature type 9): big, slow, hunched, with a club and a great deal of health. His look (draw) and his brain (tick) live here;
// the effects he causes on the player (the knock back, the thud, the roar, the client-side footsteps) stay in src/game.js because they
// touch the player, the camera and the audio. They reach this file through ctx (see MOB_CTX in game.js).
// Past floor 20, about one floor in eight (placement is trollPlace in game.js: his own dice, nothing else moves). He lumbers after you;
// when he is close he heaves the club up over his head (you can see it coming) and brings it down: a heavy hit (2d6+6), and you are knocked flying.
// When you are near but the way round to you is long, he stops at the wall between and beats on it, three to six heavy blows, until it
// gives way. The hole stays, like a pickaxe hole ({k:'tpk'}).
// The host runs him: 0 wander, 1 hunt, 2 club raised, 3 beating on a wall, 4 getting his club back.
import {sfx} from '../sfx.js';
import {walkPhase,sway,bob,cycle,mixArr,windStrike,rampWhile,turnToward} from '../lib/anim.js';

export const TROLL={from:21,odds:0.125,speed:1.55,wander:0.6,hunt:18,smell:8,windup:0.8,recover:1.3,reach:1.5,swing:1.5,save:6,hp:40};

// a wall next to him that would cut the way to you short by a good deal, in your direction, and that can be broken
export function trollWall(s,T,MD,ctx){
  const {F,DIRS,pkWhy}=ctx;
  const W=F.W,cx=Math.floor(s.x),cz=Math.floor(s.z),dh=MD[cz*W+cx];
  if(dh<0&&dh!==-1)return null;
  let best=null,bd=1e9;
  for(const [dx,dz] of DIRS){
    const wx=cx+dx,wz=cz+dz,bx=cx+2*dx,bz=cz+2*dz;
    if(bx<1||bz<1||bx>W-2||bz>F.H-2||F.g[wz*W+wx]!==1||F.g[bz*W+bx]!==0)continue;
    if((T.x-s.x)*dx+(T.z-s.z)*dz<=0.3)continue;
    const db=MD[bz*W+bx];if(db<0||(dh>=0&&db>dh-TROLL.save))continue;
    if(pkWhy(wx,wz))continue;
    if(db<bd){bd=db;best=[wx,wz,dx,dz]}
  }
  return best;
}

// ctx.TG (the targets) and ctx.MD (the distance field) are set by the game loop before the call
function tick(s,dt,ctx){
  const {F,P,R,TG,MD,los,mpNearest,potSk,captureMobEvent,mpSend,r3,mazeStep,pkApply,say,crawlWander,thud,roar,clubbed}=ctx;
  s.ft=(s.ft||0)-dt;s.fs=(s.fs||0)-dt;if(s.calm>0)s.calm-=dt;if(s.bashCd>0)s.bashCd-=dt;
  const free=TG.filter(t=>!t.inSafe),T=mpNearest(free,s.x,s.z),cx=Math.floor(s.x),cz=Math.floor(s.z),d=MD?MD[cz*F.W+cx]:-1;
  const eu=T?Math.hypot(T.x-s.x,T.z-s.z):99,sk=T?Math.max(potSk(T),0.15):1,sp=TROLL.speed*(s.pmul||1);
  if(s.state===2){   // the club goes up...
    if(T)s.face=turnToward(s.face||0,Math.atan2(T.z-s.z,T.x-s.x),2.5*dt);
    if(s.ft<=0){   // ...and comes down
      s.state=4;s.ft=TROLL.recover;captureMobEvent('behavior',s);captureMobEvent('sound',s);
      const fx=Math.cos(s.face),fz=Math.sin(s.face);let hit=false;
      for(const t of free){const dx=t.x-s.x,dz=t.z-s.z,l=Math.hypot(dx,dz);if(l>TROLL.reach||(dx*fx+dz*fz)<l*0.3||t.inv>0||!los(s.x,s.z,t.x,t.z))continue;
        hit=true;if(t.loc)clubbed(dx/(l||1),dz/(l||1));else{t.p.inv=1.6;mpSend({k:'hit',w:'club',dx:r3(dx/(l||1)),dz:r3(dz/(l||1))},t.p.id)}}
      thud(s.x+fx*0.8,s.z+fz*0.8,hit?1:0.8);
      if(hit)s.calm=2.5;
    }
    return;
  }
  if(s.state===4){if(s.ft<=0)s.state=1;return}
  if(s.state===3){   // beating on a wall
    const b=s.bash,i=b?b[1]*F.W+b[0]:-1;
    if(!b||F.g[i]!==1||!T||eu>TROLL.smell*2.2*sk){s.state=1;s.bash=null;s.bashCd=3;return}
    if(eu<TROLL.reach&&los(s.x,s.z,T.x,T.z)){s.state=1;s.bash=null;return}   // you came round to him
    mazeStep(s,cx+0.5,cz+0.5,dt,0.8);s.face=turnToward(s.face||0,Math.atan2(b[3],b[2]),4*dt);
    if(s.ft<=0){b[4]++;s.ft=TROLL.swing;thud(b[0]+0.5,b[1]+0.5,1);
      if(b[4]>=b[5]){pkApply(b[0],b[1],false);mpSend({k:'tpk',d:R.depth,x:b[0],y:b[1]});s.bash=null;s.state=1;s.bashCd=5;
        if(Math.hypot(b[0]+0.5-P.x,b[1]+0.5-P.z)<14)say('CRASH! The troll smashes straight through the wall!',3)}}
    return;
  }
  const near=!!T&&eu<TROLL.smell*sk,hunt=!!T&&(s.calm||0)<=0&&(d>=0&&d<=TROLL.hunt*sk||near);
  if(hunt){
    s.state=1;
    if(eu<1.15&&los(s.x,s.z,T.x,T.z)&&T.inv<=0){s.state=2;s.ft=TROLL.windup;s.face=Math.atan2(T.z-s.z,T.x-s.x);roar(s);return}
    if(near&&!(s.bashCd>0)&&MD&&(d<0||d>eu*2+4)){const w=trollWall(s,T,MD,ctx);
      if(w){let n=3+((Math.random()*4)|0);if(n===s.lastN)n=n>=6?3:n+1;s.lastN=n;s.bash=[w[0],w[1],w[2],w[3],0,n];s.state=3;s.ft=TROLL.swing*0.8;return}}
    if(eu>0.6)mazeStep(s,T.x,T.z,dt,sp);s.face=s.yaw;
  }else{s.state=0;crawlWander(s,dt,TROLL.wander*(s.pmul||1))}
  s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);s.px=-1;
}

// every client (guests too): his footsteps shake the floor, the club on a wall booms, and he grunts when it goes up. The loop in game.js
// (mobClientTick) skips the dead and the ones off the map, and runs only while the player is in play. A guest has no tick, so it works out the
// club's rise, fall and blows from the state the host sends.
function clientTick(s,dt,ctx){
  const {P,MP,thud,roar,tone,noise,shake}=ctx;
  const st=s.state|0,d=Math.hypot(s.x-P.x,s.z-P.z);
  if(MP.guest){if(st===2&&s.lastSt!==2)roar(s);if(st===4&&s.lastSt===2)thud(s.x+Math.cos(s.face||0)*0.8,s.z+Math.sin(s.face||0)*0.8,0.8);
    if(st===3){s.bc=(s.bc===undefined?TROLL.swing*0.8:s.bc)-dt;if(s.bc<=0){s.bc=TROLL.swing;thud(s.x+Math.cos(s.face||0),s.z+Math.sin(s.face||0),1)}}else s.bc=undefined}
  s.lastSt=st;
  if((st===1||st===0)&&s.stun<=0&&d<12){s.stepT=(s.stepT||0)-dt*(st===1?1:0.5);if(s.stepT<=0){s.stepT=0.55;const v=1-d/12;sfx('trollStep',{v});if(d<4)shake(0.08*v)}}
}

// the troll: big, hunched and gray-green, with a jutting jaw, two tusks, a great lump of a nose, little yellow eyes under a heavy brow,
// a hide loincloth, and a knotted club in his right hand: hanging when he walks, up over his head before he swings, down when he hits.
function draw(s,t,ex,ez,ctx){
  const {rYaw,rZ,subF,seg,ball,slab,fpt,spr}=ctx;
  const st=s.state|0,walk=walkPhase(s,(st===1?0.055:st===0?0.03:0),s.stun>0),sw=sway(walk,(st<=1?0.09:0),3);
  const B={p:[s.x,bob(walk,0.012,3),s.z],R:rYaw(s.face||0),lo:[s.ph,0,0]};
  const skin=[0.2,0.27,0.14,2],dark=[0.13,0.17,0.09,2],hide=[0.3,0.19,0.1,2],wood=[0.3,0.18,0.08,6],tusk=[0.9,0.86,0.72,4],nail=[0.2,0.18,0.14,3];
  for(const z of[-1,1]){const k=z>0?sw:-sw;
    seg(B,[0,0.46,z*0.13],[k*0.6+0.02,0.22,z*0.15],0.085,0.07,skin);seg(B,[k*0.6+0.02,0.22,z*0.15],[k+0.03,0.05,z*0.15],0.07,0.06,skin);
    ball(B,[k+0.07,0.035,z*0.15],[0.1,0.04,0.075],dark,true)}
  slab(B,[0.02,0.46,0],[0.17,0.1,0.21],hide);slab(B,[0.12,0.36,0],[0.03,0.1,0.14],hide);
  const lean=st===2?-0.12:st===3||st===4?0.28:0.18,U=subF(B,[0,0.5,0],rZ(-lean));
  ball(U,[0.02,0.2,0],[0.22,0.26,0.27],skin);ball(U,[0.1,0.12,0],[0.17,0.18,0.22],skin);                  // chest and belly
  ball(U,[-0.02,0.4,0],[0.2,0.12,0.3],dark);                                                              // the hump of his shoulders
  const H=subF(U,[0.17,0.43,0],rZ(lean*0.8-0.05));
  ball(H,[0,0,0],[0.12,0.11,0.12],skin);slab(H,[0.06,0.05,0],[0.05,0.025,0.11],dark);                      // head and heavy brow
  ball(H,[0.13,-0.005,0],[0.06,0.055,0.045],dark);ball(H,[0.08,-0.07,0],[0.09,0.05,0.1],skin);            // nose, jaw
  for(const z of[-1,1]){seg(H,[0.13,-0.07,z*0.055],[0.15,-0.01,z*0.06],0.014,0.004,tusk);ball(H,[0.02,0.03,z*0.125],[0.025,0.045,0.015],dark,true)}
  if(s.stun<=0)for(const z of[-1,1]){const p=fpt(H,[0.1,0.025,z*0.045]);spr(p[0],p[1],p[2],0.022,0.022,7,1.0,0.85,0.2,1,1)}
  // the left arm hangs, knuckles low
  const L0=[0.02,0.33,-0.29],L1=[0.12+(-sw)*0.5,0.0,-0.34],L2=[0.18+(-sw),-0.24,-0.33];
  seg(U,L0,L1,0.075,0.06,skin);seg(U,L1,L2,0.06,0.055,skin);ball(U,L2,[0.07,0.06,0.06],dark,true);
  // poses for the right arm: [arm angle, club angle] hanging, up over the shoulder (club laid back under the ceiling), and down on the blow
  const IDLE=[-1.35,-1.65],UP=[0.7,2.9],HIT=[-0.35,-0.55];
  let pose=st===2?UP:st===4?HIT:IDLE;
  if(st===3)pose=windStrike(cycle(t,TROLL.swing),0.75,HIT,UP);   // beating on the wall: slow wind-up, quick blow
  const raise=rampWhile(s,'upK',st===2,0.12);if(st===2)pose=mixArr(IDLE,UP,raise);   // the club eases up over his head
  const sh=[0.02,0.33,0.29],ang=pose[0],hand=[sh[0]+Math.cos(ang)*0.36,sh[1]+Math.sin(ang)*0.36,0.33],el=[sh[0]+Math.cos(ang-0.5)*0.19,sh[1]+Math.sin(ang-0.5)*0.19,0.33];
  seg(U,sh,el,0.075,0.06,skin);seg(U,el,hand,0.06,0.055,skin);ball(U,hand,[0.065,0.06,0.06],dark,true);
  const ca=pose[1],tip=[hand[0]+Math.cos(ca)*0.52,hand[1]+Math.sin(ca)*0.52,0.33];
  seg(U,hand,tip,0.03,0.085,wood);
  for(let i=0;i<3;i++){const f=0.6+i*0.15,p=[hand[0]+Math.cos(ca)*0.52*f,hand[1]+Math.sin(ca)*0.52*f,0.33+(i-1)*0.06];ball(U,p,0.03,nail,true)}
}

export default {type:9,id:'troll',hit:[2,6,6],hp:40,gems:12,mapColor:'#7f9a5a',draw,tick,clientTick,wall:trollWall};
