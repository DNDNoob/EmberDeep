// The timeshare salesman who stalks the maze: walks, pitches, clipboard in one hand, the other always making a point.
import {pulse,hop,stride} from '../lib/anim.js';

export default {id:'sales',
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink}=s;
    const {seg,ball,slab,limb,subF,rYaw,rX,rZ,m3,face}=ctx;
    // The timeshare salesman: teal polo with the collar popped, khakis, loafers, a lanyard, sunglasses up on his gelled hair, a clipboard,
    // and the other hand always making a point
    const S=0.97,v=(x,y,z)=>[x*S,y*S,z*S];
    const polo=[0.06,0.55,0.52,2],poloD=[0.04,0.4,0.38,2],khaki=[0.72,0.62,0.44,2],shoe=[0.32,0.18,0.09,4],skin=[0.9,0.7,0.55,1],hair=[0.32,0.2,0.1,6],
          board=[0.55,0.38,0.2,6],paper=[0.96,0.96,0.92,2],lan=[0.1,0.2,0.7,2],glass=[0.03,0.03,0.04,8];
    const w=n.walk||0,mv=n.mv||0,sw=stride(w,1,mv),bob=hop(w,0.018,mv),pitch=n.pitch?1:0;
    for(const z of[-1,1]){
      const st=sw*z,hip=v(0,0.45,z*0.055),knee=v(0.012+0.09*st,0.25+0.03*Math.max(0,st),z*0.06),ank=v(0.17*st,0.05+0.06*Math.max(0,-st),z*0.064);
      seg(B,hip,knee,0.05*S,0.042*S,khaki);ball(B,knee,0.042*S,khaki,true);seg(B,knee,ank,0.042*S,0.036*S,khaki);
      ball(B,[ank[0]+0.03*S,ank[1]-0.02*S,ank[2]],[0.068*S,0.03*S,0.036*S],shoe,true);
    }
    const U=subF(B,v(0,0.45+bob,0),m3(rYaw(sw*0.12),rZ(-0.06*mv+0.03*pitch*Math.sin(t*3))));
    seg(U,v(0,-0.1,0),v(0,0.07,0),0.118*S,0.08*S,khaki);
    seg(U,v(0,0.04,0),v(0,0.075,0),0.082*S,0.08*S,[0.2,0.12,0.06,3]);                                   // belt
    ball(U,v(0,0.16+breath,0),[0.068*S,0.12*S,0.096*S],polo);
    for(const z of[-1,1])slab(U,v(0.02,0.285+breath,z*0.03),[0.03*S,0.022*S,0.014*S],poloD,rX(z*0.6));  // popped collar
    slab(U,v(0.066,0.24+breath,0),[0.006*S,0.04*S,0.012*S],poloD);
    for(const z of[-1,1])seg(U,v(0.04,0.27+breath,z*0.03),v(0.072,0.14+breath,z*0.004),0.004*S,0.004*S,lan);  // lanyard
    slab(U,v(0.074,0.11+breath,0),[0.004*S,0.03*S,0.022*S],paper);slab(U,v(0.0762,0.12+breath,0),[0.002*S,0.008*S,0.018*S],[0.8,0.1,0.1,2]);
    for(const z of[-1,1])ball(U,v(-0.005,0.235+breath,z*0.096),[0.05*S,0.04*S,0.05*S],polo,true);
    // clipboard arm and the pointing, persuading arm
    const W1=v(0.15,0.12+breath,0.08);
    limb(U,v(0,0.225+breath,0.1),v(0.03,0.11+breath,0.15),W1,0.034*S,0.03*S,0.024*S,polo,skin,skin,0.026*S);
    slab(U,[W1[0]+0.02*S,W1[1]+0.03*S,W1[2]-0.03*S],[0.006*S,0.075*S,0.055*S],board,rZ(-0.5));
    slab(U,[W1[0]+0.026*S,W1[1]+0.03*S,W1[2]-0.03*S],[0.003*S,0.065*S,0.047*S],paper,rZ(-0.5));
    const g=pitch?Math.sin(t*4):Math.sin(t*1.5)*0.3,W2=v(0.17+0.04*g,0.2+0.06*Math.abs(g)+breath,-0.13-0.03*g);
    limb(U,v(0,0.225+breath,-0.1),v(0.05,0.13+breath,-0.17),W2,0.034*S,0.03*S,0.024*S,polo,skin,skin,0.026*S);
    seg(U,W2,[W2[0]+0.04*S,W2[1]+0.01*S,W2[2]],0.006*S,0.005*S,skin);                                   // the finger, making a point
    seg(U,v(0,0.27+breath,0),v(0.003,0.31+breath,0),0.03*S,0.028*S,skin);
    const H=subF(U,v(0.003,0.305+breath,0),m3(m3(rYaw(n.hy||0),rZ((n.hp||0)+0.05)),rX(Math.sin(t*(pitch?2.2:0.7)+ph)*0.05)));
    const HS={p:H.p,R:H.R.map(q=>q*S)};
    face(HS,{skin,blink,iris:[0.25,0.4,0.3],brow:hair,browH:0.008,browTilt:-0.2,browUp:0.006,eyeS:1,nose:[0.018,0.019,0.016],ears:true,mouth:[0.5,0.14,0.14],mouthW:0.036,talk:pitch?pulse(t,0.012,10):0.003});
    slab(HS,[0.083,0.04,0],[0.004,0.005,0.03],[0.99,0.99,0.97,5]);                                    // a very white smile
    ball(HS,[-0.01,0.12,0],[0.09,0.058,0.092],hair);ball(HS,[0.03,0.16,0],[0.06,0.03,0.07],hair);        // gelled
    for(const z of[-1,1])slab(HS,[0.03,0.178,z*0.03],[0.02,0.008,0.022],glass);slab(HS,[0.035,0.18,0],[0.004,0.004,0.012],glass);  // sunglasses up top
    out.top=S;
  }
};
