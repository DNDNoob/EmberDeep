// The pug, the rat and the plague rat (player forms 1, 2 and 3): one four-legged body, three coats (fur, ears, tail, muzzle by form). self: the
// first-person body (no back of the head in the way, the muzzle hangs under the camera). Returns where the torch is held (in the mouth).
// Moved here unchanged from buildCritter in src/game.js. A monster under a potion is drawn through the same body (potMonPre).
import {clamp} from '../lib/math.js';
import {gait,hop,stride,sway} from '../lib/anim.js';

function drawCritter(p,t,form,self,ctx){
  const {seg,ball,slab,subF,fpt,rYaw,rZ,m3}=ctx;
  const pug=form===1,K=pug?1:1.3,mv=gait(p.spd,2.7),w=p.walk||0,sw=stride(w,1.2,mv);
  const fur=pug?[0.84,0.68,0.46,5]:form===3?[0.2,0.18,0.15,5]:[0.48,0.46,0.44,5],furD=pug?[0.7,0.54,0.34,5]:form===3?[0.13,0.12,0.1,5]:[0.36,0.34,0.33,5];
  const black=[0.06,0.05,0.05,5],pink=[0.92,0.6,0.62,1],eyeC=form===3?[2.4,0.2,0.1,7]:[0.03,0.02,0.02,8],wood=[0.36,0.23,0.12,6];
  const bob=hop(w,0.012,mv,1.2);
  const B={p:[p.rx,Math.max(0,p.ry||0)+bob,p.rz],R:rYaw(p.ryaw)},v=(x,y,z)=>[x*K,y*K,z*K];
  const fat=p.fat?1.35:1;
  if(!self){ball(B,v(0,0.2,0),[0.19*K,0.12*K*fat,0.12*K*fat],fur);ball(B,v(0.1,0.21,0),[0.1*K,0.12*K,0.11*K*fat],pug?furD:fur)}
  for(const [x,z] of self?[[0.2,1],[0.2,-1]]:[[0.12,1],[0.12,-1],[-0.12,1],[-0.12,-1]]){const st=(x>0?sw:-sw)*(z>0?1:-1);
    seg(B,v(x,0.16,z*0.075),v(x+0.06*st,0.02,z*0.08),0.035*K,0.03*K,fur);ball(B,v(x+0.06*st+0.01,0.018,z*0.08),[0.03*K,0.016*K,0.026*K],pug?furD:pink,true)}
  if(self){}
  else if(pug){ball(B,v(-0.19,0.3,0),0.032*K,fur,true);ball(B,v(-0.16,0.34,0.02),0.028*K,fur,true);ball(B,v(-0.13,0.33,-0.01),0.024*K,furD,true)}   // curly tail
  else{let pr=v(-0.18,0.18,0);for(let k=1;k<=6;k++){const q=v(-0.18-k*0.06,0.18-k*0.022,sway(t,0.025,3,k*0.8)*k);seg(B,pr,q,(0.02-k*0.0025)*K,(0.02-(k+1)*0.0025)*K,pink);pr=q}}
  if(p.pox&&!self)for(let i=0;i<6;i++)ball(B,v(((i*37)%30-15)*0.01,0.26+((i*13)%7)*0.006,((i*23)%20-10)*0.01),0.012*K,[0.8,0.12,0.1,1],true);
  // head: on the player it follows the camera so the muzzle stays at the bottom of the view
  const H=self?{p:[p.rx,ctx.viewY(p.ry||0),p.rz],R:m3(rYaw(p.ryaw),rZ(clamp(p.rpitch||0,-0.9,0.9)))}
                 :subF(B,v(0.2,0.29,0),rZ(clamp(p.rpitch||0,-0.5,0.5)*0.6));
  const Hk=self?{p:fpt(H,[0.04*K,-0.05*K,0]),R:H.R}:H;
  if(pug){
    if(!self){ball(Hk,[0,0,0],[0.11*K,0.1*K,0.12*K],fur);for(const z of[-1,1]){ball(Hk,[0.07*K,0.03*K,z*0.05*K],0.027*K,[0.95,0.95,0.92,8],true);ball(Hk,[0.09*K,0.03*K,z*0.05*K],0.016*K,eyeC,true)}}
    if(!self)for(const z of[-1,1])ball(Hk,[0.0,0.08*K,z*0.1*K],[0.03*K,0.05*K,0.02*K],black,true);                          // ears
    ball(Hk,[0.1*K,-0.03*K,0],[0.05*K,0.045*K,0.07*K],black);                                                    // the flat black muzzle
    ball(Hk,[0.135*K,-0.01*K,0],[0.012*K,0.012*K,0.02*K],[0.02,0.02,0.02,8],true);
    slab(Hk,[0.12*K,-0.075*K,0.01*K],[0.012*K,0.025*K,0.016*K],pink);                                           // tongue
  }else{
    if(!self){ball(Hk,[0,0,0],[0.09*K,0.08*K,0.085*K],fur);for(const z of[-1,1])ball(Hk,[0.05*K,0.03*K,z*0.045*K],0.014*K,eyeC,true)}
    if(!self)for(const z of[-1,1])ball(Hk,[-0.02*K,0.07*K,z*0.07*K],[0.012*K,0.04*K,0.035*K],pink,true);                 // round ears
    seg(Hk,[0.05*K,-0.01*K,0],[0.17*K,-0.04*K,0],0.05*K,0.02*K,furD);ball(Hk,[0.175*K,-0.04*K,0],0.016*K,pink,true);  // snout and nose
    for(const z of[-1,1])for(const a of[-0.4,0,0.4])seg(Hk,[0.16*K,-0.035*K,z*0.012*K],[0.15*K,(-0.035+a*0.05)*K,z*0.13*K],0.002*K,0.001*K,[0.9,0.9,0.85,5]);  // whiskers
    for(const z of[-1,1])slab(Hk,[0.16*K,-0.065*K,z*0.006*K],[0.006*K,0.014*K,0.005*K],[0.96,0.9,0.6,5]);        // front teeth
  }
  // the torch, carried in the mouth
  const ta=[0.1*K,-0.05*K,-0.09*K],tb=[0.13*K,0.04*K,0.13*K];
  if(self){const tp=[0.2*K,-0.06*K,0.12*K];seg(Hk,[0.11*K,-0.06*K,0.02*K],tp,0.006,0.008,wood);return {torch:fpt(Hk,[tp[0],tp[1]+0.015,tp[2]])}}
  seg(Hk,ta,tb,0.008,0.01,wood);
  return {torch:fpt(Hk,[tb[0],tb[1]+0.02,tb[2]])};
}

export const pug={form:1,id:'pug',draw:(p,t,self,ctx)=>drawCritter(p,t,1,self,ctx)};
export const rat={form:2,id:'rat',draw:(p,t,self,ctx)=>drawCritter(p,t,2,self,ctx)};
export const plague={form:3,id:'plague',draw:(p,t,self,ctx)=>drawCritter(p,t,3,self,ctx)};
