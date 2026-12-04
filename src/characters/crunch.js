// The Crunch Gremlin: a short stout cave gremlin that waddles, chews pretzels and grinds a stone jaw.
import {hop,stride} from '../lib/anim.js';

export default {id:'crunch',
  draw(n,B,s,out,ctx){
    const {t}=s;
    const {seg,ball,slab,limb,subF,rYaw,rX,rZ,m3}=ctx;
    // The Crunch Gremlin: a short, stout cave gremlin in rust-orange hide, a heavy stone jaw that grinds, a pretzel in each fist,
    // and a trail of crumbs behind it
    const S=0.66,v=(x,y,z)=>[x*S,y*S,z*S];
    const hide=[0.76,0.33,0.12,5],hideD=[0.55,0.22,0.08,5],belly=[0.9,0.62,0.36,5],stone=[0.48,0.47,0.45,9],stoneD=[0.34,0.33,0.32,9],tooth=[0.92,0.9,0.8,9],
          eyeW=[0.98,0.9,0.4,7],pupil=[0.05,0.03,0.02,8],pretz=[0.62,0.36,0.12,6],salt=[0.98,0.98,0.95,9],claw=[0.25,0.18,0.12,4];
    const w=n.walk||0,mv=n.mv||0,sw=stride(w,1,mv),bob=hop(w,0.03,mv),chew=n.chew||0,jaw=0.02+Math.max(0,Math.sin(t*(chew?16:5)))*(chew?0.09:0.035);
    for(const z of[-1,1]){const st=sw*z;   // short thick legs, waddling
      const hip=v(0,0.32,z*0.11),ft=v(0.1*st,0.04,z*0.13);seg(B,hip,ft,0.08*S,0.065*S,hideD);ball(B,[ft[0]+0.03*S,ft[1]-0.01*S,ft[2]],[0.1*S,0.05*S,0.07*S],hideD,true);
      for(const c of[-1,0,1])seg(B,[ft[0]+0.1*S,0.02*S,ft[2]+c*0.03*S],[ft[0]+0.14*S,0.01*S,ft[2]+c*0.035*S],0.012*S,0.004*S,claw)}
    const U=subF(B,v(0,0.3+bob,0),m3(rYaw(sw*0.2),rZ(-0.12*mv+Math.sin(t*2.2)*0.03)));
    ball(U,v(0,0.22,0),[0.26*S,0.27*S,0.27*S],hide);                                    // the round barrel of a body
    ball(U,v(0.1,0.17,0),[0.18*S,0.2*S,0.21*S],belly);
    for(let i=0;i<7;i++){const a=i*0.9;ball(U,v(-0.08+Math.cos(a)*0.12,0.3+Math.sin(a*1.7)*0.12,Math.sin(a)*0.18),0.03*S,hideD,true)}   // knobbly warts
    // stubby arms, a pretzel in each fist, taking turns going to the mouth
    for(const z of[-1,1]){const lift=Math.max(0,Math.sin(t*3+(z>0?0:Math.PI)))*(chew?1:0.5);
      const Sh=v(0.02,0.36,z*0.25),E=v(0.12,0.26+lift*0.08,z*0.31),Wr=v(0.24+lift*0.04,0.3+lift*0.2,z*(0.24-lift*0.1));
      limb(U,Sh,E,Wr,0.07*S,0.06*S,0.05*S,hide,hide,hideD,0.065*S);
      const P0=subF(U,[Wr[0]+0.04*S,Wr[1]+0.03*S,Wr[2]],rX(z*0.6));                     // a pretzel: three loops
      seg(P0,[0,0,-0.05*S],[0,0.06*S,0],0.014*S,0.014*S,pretz);seg(P0,[0,0.06*S,0],[0,0,0.05*S],0.014*S,0.014*S,pretz);seg(P0,[0,0,-0.05*S],[0,0,0.05*S],0.014*S,0.014*S,pretz);
      ball(P0,[0,0.035*S,-0.025*S],0.006*S,salt,true);ball(P0,[0,0.03*S,0.03*S],0.006*S,salt,true)}
    // the head sits low on the shoulders: heavy brow, little yellow eyes, and a stone jaw that grinds
    const H=subF(U,v(0.12,0.48,0),m3(rYaw((n.hy||0)*0.6),rZ((n.hp||0)*0.5+0.05)));
    ball(H,v(0,0,0),[0.16*S,0.13*S,0.17*S],hide);
    slab(H,v(0.12,0.06,0),[0.05*S,0.03*S,0.15*S],hideD,rZ(-0.25));                       // the brow
    for(const z of[-1,1]){ball(H,v(0.14,0.03,z*0.065),[0.03*S,0.03*S,0.03*S],eyeW,true);ball(H,v(0.165,0.03,z*0.065),[0.012*S,0.016*S,0.012*S],pupil,true);
      ball(H,v(-0.02,0.1,z*0.15),[0.03*S,0.07*S,0.03*S],hideD,true)}                  // ears like horns
    ball(H,v(0.17,-0.01,0),[0.035*S,0.03*S,0.04*S],hideD,true);                          // a snub nose
    const J=subF(H,v(0.04,-0.06-jaw,0),rZ(-jaw*1.2));                                     // the stone jaw
    slab(J,v(0.08,-0.03,0),[0.12*S,0.05*S,0.15*S],stone);slab(J,v(0.08,-0.06,0),[0.11*S,0.02*S,0.14*S],stoneD);
    for(let i=0;i<6;i++)slab(J,v(0.17,0.03,-0.1+i*0.04),[0.012*S,0.025*S,0.012*S],tooth);
    slab(H,v(0.14,-0.06,0),[0.06*S,0.02*S,0.14*S],stone);for(let i=0;i<5;i++)slab(H,v(0.18,-0.08,-0.08+i*0.04),[0.01*S,0.02*S,0.012*S],tooth);
    out.top=0.62*S;
  }
};
