// The hedgehog (player form 4): a spiny brown dome on a pale face with a long pointed snout. curl 1: a tight ball of spines (nothing can hurt you);
// curl 2: the same ball, rolling. self: the first-person view (snout and paws, or a ring of spines framing the view when curled).
// Returns where the torch is held (in the mouth). Moved here unchanged from buildHedgehog in src/game.js.
import {clamp} from '../lib/math.js';
import {gait,hop,stride} from '../lib/anim.js';

const SPINES=(()=>{const L=[];for(let i=0;i<90;i++){const y=1-(i+0.5)/90*2,r=Math.sqrt(1-y*y),a=i*2.39996;L.push([Math.cos(a)*r,y,Math.sin(a)*r])}return L})();
function draw(p,t,self,ctx){
  const {seg,ball,subF,fpt,rYaw,rZ,m3}=ctx;
  const curl=p.curl||0,mv=gait(p.spd,2.7),w=p.walk||0,sw=stride(w,1.4,mv);
  const spine=[0.36,0.26,0.17,5],tip=[0.86,0.8,0.66,5],belly=[0.82,0.7,0.54,5],black=[0.04,0.03,0.03,8],skinP=[0.86,0.66,0.6,1],wood=[0.36,0.23,0.12,6];
  const B={p:[p.rx,Math.max(0,p.ry||0),p.rz],R:rYaw(p.ryaw)};
  if(self){
    const H={p:[p.rx,ctx.viewY(p.ry||0),p.rz],R:m3(rYaw(p.ryaw),rZ(clamp(p.rpitch||0,-0.9,0.9)))};
    if(curl){ // tucked in: your own spines bristle round the edges of the view, and spin when you roll
      const spin=curl===2?(p.walk||0)*2.2:Math.sin(t*20)*0.03;
      for(let i=0;i<28;i++){const a=i/28*Math.PI*2+spin,c=Math.cos(a),s=Math.sin(a),r0=0.2,r1=0.12+0.02*((i*7)%3);
        seg(H,[0.16,s*r0*0.75,c*r0],[0.19,s*r1*0.75,c*r1],0.008,0.001,i%3?spine:tip)}
      return {torch:fpt(H,[0.22,-0.1,0.12])};
    }
    const Hk={p:fpt(H,[0.04,-0.05,0]),R:H.R};
    seg(Hk,[0.03,-0.01,0],[0.17,-0.035,0],0.04,0.012,belly);ball(Hk,[0.175,-0.035,0],0.014,black,true);       // the snout
    for(const z of[-1,1]){const st=sw*z;seg(B,[0.2,0.1,z*0.06],[0.21+0.05*st,0.01,z*0.065],0.022,0.018,belly);ball(B,[0.22+0.05*st,0.012,z*0.065],[0.02,0.01,0.018],skinP,true)}
    const tp=[0.2,-0.07,0.12];seg(Hk,[0.12,-0.05,0.02],tp,0.006,0.008,wood);return {torch:fpt(Hk,[tp[0],tp[1]+0.015,tp[2]])};
  }
  if(curl){ // a tight ball, spines out; rolling turns it over and over
    const r=0.15,roll=curl===2?-(p.walk||0)*2.2:0,shiver=curl===1?Math.sin(t*30)*0.004:0;
    const C={p:fpt(B,[0,r+0.01+shiver,0]),R:m3(B.R,rZ(roll))};
    ball(C,[0,0,0],r,spine);
    for(let i=0;i<SPINES.length;i++){const d=SPINES[i];seg(C,[d[0]*r*0.9,d[1]*r*0.9,d[2]*r*0.9],[d[0]*(r+0.075),d[1]*(r+0.075),d[2]*(r+0.075)],0.014,0.002,i%3?spine:tip)}
    if(curl===1)ball(C,[0.13,-0.06,0],0.014,black,true);                                                      // a nose poking out
    return {torch:fpt(B,[0.1,0.33,0.1])};
  }
  const bob=hop(w,0.01,mv,1.4),U={p:fpt(B,[0,bob,0]),R:B.R};
  ball(U,[0.02,0.12,0],[0.2,0.1,0.14],belly);                                                                    // pale underside
  ball(U,[-0.01,0.16,0],[0.2,0.13,0.15],spine);                                                                  // the spiny back
  for(let i=0;i<SPINES.length;i++){const d=SPINES[i];if(d[1]<-0.05||d[0]>0.75)continue;
    const c=[-0.01+d[0]*0.18,0.16+d[1]*0.11,d[2]*0.135],e=[-0.01+d[0]*0.26-0.05,0.16+d[1]*0.18+0.02,d[2]*0.2];
    seg(U,c,e,0.013,0.002,i%3?spine:tip)}
  for(const [x,z] of[[0.11,1],[0.11,-1],[-0.1,1],[-0.1,-1]]){const st=(x>0?sw:-sw)*(z>0?1:-1);
    seg(U,[x,0.08,z*0.07],[x+0.05*st,0.01,z*0.075],0.022,0.018,belly);ball(U,[x+0.05*st+0.01,0.012,z*0.075],[0.022,0.01,0.018],skinP,true)}
  const H=subF(U,[0.17,0.13,0],rZ(clamp(p.rpitch||0,-0.5,0.5)*0.5));
  ball(H,[0,0,0],[0.075,0.07,0.075],belly);
  seg(H,[0.04,-0.01,0],[0.13,-0.03,0],0.04,0.012,belly);ball(H,[0.135,-0.03,0],0.014,black,true);              // the pointed snout
  for(const z of[-1,1]){ball(H,[0.045,0.025,z*0.042],0.013,black,true);ball(H,[-0.01,0.06,z*0.05],[0.014,0.02,0.012],skinP,true)}
  const ta=[0.11,-0.04,-0.07],tb=[0.13,0.05,0.11];seg(H,ta,tb,0.008,0.01,wood);                                 // the torch, in its mouth
  return {torch:fpt(H,[tb[0],tb[1]+0.02,tb[2]])};
}

export default {form:4,id:'hedgehog',draw};
