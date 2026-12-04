// The baby (player form 5): the Circle of Life, born again as a baby who can only crawl. Self: your own chubby hands patting the floor at the
// bottom of the view, one of them clutching the torch. Seen by others: a crawling baby in a onesie and a diaper, with a pacifier and a curl of
// hair. Returns where the torch is held. Moved here unchanged from buildBaby in src/game.js (docs/mobs.md, "Player forms and avatars").
import {clamp} from '../lib/math.js';
import {gait,hop,stride,sway} from '../lib/anim.js';

function draw(p,t,self,ctx){
  const {seg,ball,slab,limb,subF,fpt,rYaw,rZ,m3}=ctx;
  const mv=gait(p.spd,1.5),w=(p.walk||0)*1.6,sw=stride(w,1,mv),c=p.col||[0.62,0.32,0.2];
  const skin=[0.95,0.74,0.62,1],cheek=[1,0.55,0.55,1],onesie=[0.55+c[0]*0.4,0.62+c[1]*0.35,0.7+c[2]*0.3,2],diaper=[0.96,0.96,0.93,2],dark=[0.05,0.04,0.04,8],wood=[0.36,0.23,0.12,6],paci=[0.4,0.75,0.95,4],hair=[0.55,0.38,0.2,5];
  if(self){
    skin[0]*=0.55;skin[1]*=0.55;skin[2]*=0.55;onesie[0]*=0.55;onesie[1]*=0.55;onesie[2]*=0.55;   // right by the torch: darker, or the flame washes them out
    const H={p:[p.rx,ctx.viewY(p.ry||0),p.rz],R:m3(rYaw(p.ryaw),rZ(clamp(p.rpitch||0,-0.9,0.9)))};
    // the left hand pats down in front, hand over hand; the right holds the torch up and wobbles (low in the view, like the torch hand)
    const lift=Math.max(0,Math.sin(w))*0.025*mv,reach=Math.cos(w)*0.03*mv;
    seg(H,[0.1,-0.17,-0.13],[0.22+reach,-0.11+lift,-0.09],0.03,0.026,onesie);ball(H,[0.235+reach,-0.11+lift,-0.09],[0.03,0.021,0.027],skin,true);
    for(let i=0;i<4;i++)ball(H,[0.262+reach,-0.113+lift,-0.105+i*0.011],0.007,skin,true);   // tiny fingers
    const wob=sway(t,0.006,5);
    seg(H,[0.1,-0.17,0.14],[0.2,-0.1+wob,0.1],0.03,0.026,onesie);ball(H,[0.21,-0.095+wob,0.1],0.027,skin,true);
    const tb=[0.215,-0.1+wob,0.1],tt=[0.24,-0.01+wob,0.095];seg(H,tb,tt,0.007,0.008,wood);
    return {torch:fpt(H,[tt[0],tt[1]+0.03,tt[2]])};
  }
  const bob=hop(w,0.012,mv),B={p:[p.rx,Math.max(0,p.ry||0)+bob,p.rz],R:rYaw(p.ryaw)};
  ball(B,[0,0.2,0],[0.15,0.09,0.1],onesie);                                       // the body, on all fours
  ball(B,[-0.13,0.2,0],[0.09,0.085,0.1],diaper);ball(B,[-0.16,0.24,0],0.012,[0.9,0.85,0.4,4],true);   // the diaper and its pin
  for(const z of[-1,1]){const st=sw*z;
    limb(B,[0.1,0.24,z*0.08],[0.13+0.04*st,0.12,z*0.1],[0.16+0.07*st,0.015,z*0.09],0.035,0.03,0.026,onesie,skin,skin,0.03);   // arms
    limb(B,[-0.12,0.18,z*0.06],[-0.06-0.05*st,0.035,z*0.07],[-0.22-0.03*st,0.05,z*0.065],0.04,0.035,0.03,onesie,onesie,skin,0.032)}   // knees down, feet up behind
  const H=subF(B,[0.21,0.28,0],rZ(clamp(p.rpitch||0,-0.4,0.4)*0.5+0.15));
  ball(H,[0,0,0],0.1,skin);ball(H,[-0.02,0.08,0],[0.04,0.03,0.04],hair,true);ball(H,[0.01,0.11,0.01],[0.012,0.03,0.012],hair,true);
  for(const z of[-1,1]){ball(H,[0.085,0.02,z*0.035],0.013,dark,true);ball(H,[0.08,-0.025,z*0.055],[0.02,0.014,0.02],cheek,true);ball(H,[0,0.0,z*0.098],[0.02,0.03,0.012],skin,true)}
  const cry=self===false&&ctx.crying(p);
  if(cry)ball(H,[0.095,-0.04,0],[0.006,0.022,0.026],dark,true);
  else{ball(H,[0.1,-0.04,0],[0.012,0.018,0.018],paci,true);slab(H,[0.108,-0.04,0],[0.004,0.03,0.035],paci)}   // the pacifier
  const tb=[0.18,0.08,0.09],tt=[0.22,0.3,0.1];seg(B,tb,tt,0.009,0.011,wood);     // the torch, in a fist
  return {torch:fpt(B,[tt[0],tt[1]+0.02,tt[2]])};
}

export default {form:5,id:'baby',draw};
