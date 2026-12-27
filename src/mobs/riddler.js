// The Riddler. It stands in a stone-maze hall and will not move until its question is answered.
// The question, the three chances and the local model live in src/riddler.js. This file is the body and the standing.
import {RIDDLER_TYPE} from '../mob-research.js';
import {sway} from '../lib/anim.js';

function draw(s,t,ex,ez,ctx){
  const {seg,ball,limb,rYaw,subF}=ctx;
  const look=Math.atan2(ez-s.z,ex-s.x);
  const open=s.state===2;
  const cloak=open?[0.42,0.36,0.28,2]:[0.16,0.2,0.14,2];
  const mask=[0.86,0.72,0.4,4],skin=[0.55,0.42,0.3,1],wood=[0.34,0.24,0.14,3],gold=[0.9,0.72,0.32,4];
  const B={p:[s.x,0,s.z],R:rYaw(open?s.face||look:look),lo:[s.ph,0,0]};
  for(const z of[-1,1]){
    const sw=sway(t,0.02,1.4,z>0?0:Math.PI);
    seg(B,[sw,0.42,z*0.07],[sw*0.3,0.04,z*0.08],0.045,0.035,cloak);
    ball(B,[sw*0.3,0.02,z*0.08],[0.06,0.025,0.04],[0.12,0.1,0.08,3],true);
  }
  seg(B,[0,0.15,0],[0,0.95,0],0.2,0.14,cloak);
  const U=subF(B,[0,0.92,0]);
  ball(U,[0.04,0.16,0],[0.1,0.12,0.09],mask);
  ball(U,[-0.02,0.22,-0.01],[0.14,0.08,0.12],cloak);
  for(const z of[-1,1])ball(U,[0.1,0.16,z*0.03],0.012,[0.08,0.06,0.04,1],true);
  limb(U,[0.05,0.02,0.12],[0.16,0.08,0.16],[0.22,0.22+sway(t,0.03,1.2),0.1],0.03,0.025,0.02,cloak,cloak,skin,0.02);
  seg(U,[0.16,-0.35,0.04],[0.2,0.34,0.02],0.018,0.016,wood);
  ball(U,[0.2,0.4,0.02],0.045,gold,true);
  return null;
}

function aside(s,F){
  const x=s.gx,z=s.gy;
  for(const [dx,dz] of[[1,0],[-1,0],[0,1],[0,-1]]){
    const nx=x+dx,nz=z+dz;
    if(nx<1||nz<1||nx>=F.W-1||nz>=F.H-1)continue;
    if(F.g[nz*F.W+nx]!==0)continue;
    s.x=nx+0.5;s.z=nz+0.5;s.gx=nx;s.gy=nz;s.aside=1;return;
  }
  s.aside=1;
}

function tick(s,dt,ctx){
  const {F,riddlerMind}=ctx;
  if(s.state===2){if(!s.aside)aside(s,F);return}
  s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);
  riddlerMind(s,dt);
}

export default {type:RIDDLER_TYPE,id:'riddler',hp:8,gems:0,elsewhere:false,mapColor:'#e6c56a',draw,tick};
