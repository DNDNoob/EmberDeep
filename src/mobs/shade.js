// The Shade (creature type 0): a hooded drifting ghost with long arms, ragged hem and bone claws. It hovers at rest and leans into a chase,
// reaching. Its look lives here; its behavior is the ordinary maze-mob brain in the update loop of src/game.js (shared with the stalker,
// the librarian and the potion monsters), so this descriptor has no tick yet.
//   model(s,t,ex,ez,ctx,{friendly,scale})  the bare body; returns {eyes,chase}. The boss trial, the hall trial and the Mob Archive use it.
//   draw(s,t,ex,ez,ctx,{friendly})         the body plus its eye lights, as the maze draws it (friendly defaults to the research unlock).
import {sway} from '../lib/anim.js';

function model(s,t,ex,ez,ctx,{friendly=false,scale=1}={}){
  const {seg,ball,subF,rYaw,rZ,m3,fpt,facingMoose}=ctx;
  const chase=s.state===1&&s.stun<=0,tp=Math.atan2(ez-s.z,ex-s.x),fa=chase&&!facingMoose(s)?tp:(s.face||0);
  const y=0.06+sway(s.ph,0.03);
  const c=friendly?[0.25,0.57,0.47,10]:s.stun>0?[0.3,0.36,0.5,10]:chase?[0.34,0.08,0.12,10]:[0.2,0.14,0.33,10],cd=[c[0]*0.6,c[1]*0.6,c[2]*0.6,10];
  const bone=friendly?[0.71,0.82,0.7,9]:[0.74,0.72,0.64,9];
  const lean=chase?-0.3:-0.08,B={p:[s.x,y,s.z],R:m3(rYaw(fa),rZ(lean)).map(v=>v*scale),lo:[s.ph,0,0]};
  const sw=t*2.2+s.ph;
  seg(B,[0,0.16,0],[0,0.8,0],0.2,0.1,c);
  // ragged hem that trails behind
  for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2,r=0.185,w=sway(sw,0.03,1,i*1.7),dr=chase&&!friendly?0.14:0.05;
    seg(B,[Math.cos(a)*r,0.2,Math.sin(a)*r],[Math.cos(a)*(r+0.03)-dr+w,friendly?-.025:-0.04-((i*7)%3)*0.035,Math.sin(a)*(r+0.03)+w],0.062,friendly?.027:.008,i%2?c:cd);
  }
  ball(B,[0,0.8,0],[0.1,0.07,0.17],c);
  const H=subF(B,[0.01,0.86,0],rZ(-lean*0.7+sway(sw,0.05,0.5)));
  ball(H,[0,0.1,0],[0.115,0.13,0.115],c);
  seg(H,[-0.04,0.15,0],[-0.15,0.27,0],0.075,0.012,cd);
  ball(H,[0.05,0.085,0],[0.075,0.092,0.086],[0,0,0,0]);
  // long arms: hanging at rest, reaching when it hunts
  const rch=chase?1:0,gr=sway(t,0.02,7,s.ph)*rch;
  for(const z of[-1,1]){
    const S=[0,0.8,z*0.16],E=rch?[0.2,0.7,z*0.2]:[0.03,0.58,z*0.22],W=rch?[0.44,0.8+gr*z,z*0.12]:[0.1,0.4+sway(sw,0.015,1,z),z*0.2];
    seg(B,S,E,0.055,0.05,c);ball(B,E,0.05,c,true);
    seg(B,E,[E[0]+(W[0]-E[0])*0.45,E[1]+(W[1]-E[1])*0.45,E[2]+(W[2]-E[2])*0.45],0.05,0.06,cd);
    seg(B,E,W,0.017,0.014,bone);
    for(let k=-1;k<=1&&!friendly;k++){const dx=W[0]-E[0],dy=W[1]-E[1],l=Math.hypot(dx,dy)||1;
      seg(B,W,[W[0]+dx/l*0.1,W[1]+dy/l*0.1-0.02-(rch?0:0.02),W[2]+k*0.028],0.009,0.002,bone)}
  }
  return {eyes:[fpt(H,[0.118,0.1,0.034]),fpt(H,[0.118,0.1,-0.034])],chase};
}

function draw(s,t,ex,ez,ctx,o){
  const friendly=o?.friendly??ctx.mobStage(0,100),m=model(s,t,ex,ez,ctx,{friendly});
  if(s.stun<=0||friendly){
    const ec=friendly?[0.60,1.0,0.76]:m.chase?[1.0,0.22,0.15]:[0.75,0.65,1.0];
    for(const e of m.eyes)ctx.spr(e[0],e[1],e[2],0.075,0.075,7,ec[0],ec[1],ec[2],1,1);
    if(m.chase&&!friendly)ctx.spr(s.x,0.6,s.z,1.5,1.5,7,0.8,0.05,0.1,0.25,1);
  }
  return m;
}

export default {type:0,id:'shade',hp:6,gems:2,model,draw,eyes:out=>out.eyes};
