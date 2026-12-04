// The Tickle Monster: a hunched old man in a trench coat, both hands out in front, pumping and wiggling.
import {sway,pulse,hop,stride} from '../lib/anim.js';

export default {id:'tickle',
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink}=s;
    const {seg,ball,slab,limb,subF,rYaw,rX,rZ,m3,face}=ctx;
    // The Tickle Monster: a sleazy old man, hunched, bald on top with a grey comb-over and mullet, open trench coat, sunglasses, gold chain,
    // both hands out in front pumping and wiggling like he is already tickling someone
    const S=0.97,v=(x,y,z)=>[x*S,y*S,z*S];
    const coat=[0.55,0.46,0.3,2],coatD=[0.38,0.31,0.2,2],pants=[0.32,0.22,0.15,2],shoe=[0.9,0.88,0.84,4],tank=[0.9,0.88,0.74,2],stain=[0.68,0.6,0.38,2],
          skin=[0.84,0.64,0.54,1],hair=[0.76,0.75,0.73,5],gold=[1.0,0.78,0.22,4],glass=[0.03,0.03,0.04,8],fur=[0.8,0.78,0.76,5],spot=[0.62,0.44,0.34,1];
    const w=n.walk||0,mv=n.mv||0,sw=stride(w,1,mv),bob=hop(w,0.02,mv),gig=n.gig||0,shake=Math.sin(t*26)*0.014*gig,reach=n.reach==null?0.5:n.reach;
    for(const z of[-1,1]){
      const st=sw*z,hip=v(0,0.45,z*0.055),knee=v(0.012+0.09*st,0.25+0.03*Math.max(0,st),z*0.06),ank=v(0.17*st,0.05+0.06*Math.max(0,-st),z*0.064);
      seg(B,hip,knee,0.05*S,0.042*S,pants);ball(B,knee,0.042*S,pants,true);seg(B,knee,ank,0.042*S,0.05*S,pants);   // flares
      ball(B,[ank[0]+0.03*S,ank[1]-0.02*S,ank[2]],[0.066*S,0.03*S,0.036*S],shoe,true);
    }
    const U=subF(B,v(0,0.45+bob+shake,0),m3(rYaw(sw*0.15),rZ(-0.14*mv-0.16)));   // an old man's stoop
    // the coat: skirt to the knee, open down the front
    for(const z of[-1,1])seg(U,v(-0.012,0.05,z*0.05),v(-0.02-0.04*mv,-0.24,z*0.075),0.075*S,0.1*S,coat);
    seg(U,v(-0.03,0.05,0),v(-0.06-0.05*mv,-0.24,0),0.07*S,0.1*S,coatD);
    ball(U,v(-0.012,0.17+breath,0),[0.07*S,0.128*S,0.104*S],coat);
    slab(U,v(0.056,0.15+breath,0),[0.016*S,0.09*S,0.045*S],tank);
    ball(U,v(0.07,0.11,0.015),[0.006*S,0.018*S,0.015*S],stain,true);
    for(let i=0;i<9;i++)ball(U,v(0.072,0.22+((i*7)%5)*0.007+breath,((i*5)%9-4)*0.006),0.004*S,fur,true);       // chest hair
    for(let i=0;i<7;i++){const a=(i/6-0.5)*2.2;ball(U,v(0.07+Math.cos(a)*0.004,0.245-Math.cos(a)*0.03+breath,Math.sin(a)*0.04),0.004*S,gold,true)}
    ball(U,v(0.075,0.212+breath,0),0.008*S,gold,true);
    for(const z of[-1,1]){slab(U,v(0.05,0.17+breath,z*0.06),[0.014*S,0.11*S,0.02*S],coatD,rX(z*0.18));slab(U,v(0.0,0.29+breath,z*0.05),[0.03*S,0.035*S,0.012*S],coatD,rX(z*0.5))} // lapels, popped collar
    // arms out in front, fingers going
    for(const z of[-1,1]){
      const pump=Math.sin(t*11+(z>0?0:Math.PI)),r=reach*(0.75+0.25*pump);   // hands take turns jabbing forward
      const Sh=v(0,0.23+breath,z*0.11),E=v(0.07+0.05*r,0.15+0.05*r,z*0.17),Wr=v(0.13+0.13*r,0.16+0.07*r+Math.sin(t*14+z)*0.014,z*(0.13-0.03*r)+Math.cos(t*11+z)*0.008);
      limb(U,Sh,E,Wr,0.04*S,0.036*S,0.03*S,coat,coat,null);
      ball(U,Wr,[0.026*S,0.022*S,0.03*S],skin,true);
      for(let f=0;f<4;f++){const fz=Wr[2]+(f-1.5)*0.012*S,wig=Math.sin(t*24+f*1.7+z)*0.03;seg(U,[Wr[0]+0.015*S,Wr[1],fz],[Wr[0]+0.05*S,Wr[1]+(wig-0.008)*S,fz+wig*0.2*S],0.007*S,0.005*S,skin)}
      ball(U,[Wr[0]-0.004,Wr[1]+0.012*S,Wr[2]],0.006*S,spot,true);
    }
    seg(U,v(0,0.27+breath,0),v(0.003,0.31+breath,0),0.03*S,0.028*S,skin);
    const H=subF(U,v(0.003,0.305+breath,0),m3(m3(rYaw(n.hy||0),rZ((n.hp||0)+0.08+Math.sin(t*13)*0.06*gig)),rX(sway(t,0.05,0.8,ph))));
    const HS={p:H.p,R:H.R.map(q=>q*S)};
    face(HS,{skin,blink,iris:[0.3,0.25,0.18],brow:hair,browH:0.012,browTilt:-0.3,eyeS:1,nose:[0.02,0.02,0.017],ears:true,mouth:[0.4,0.1,0.1],mouthW:0.034,talk:0.006+gig*pulse(t,0.012,18)});
    for(const z of[-1,1])slab(HS,[0.088,0.088,z*0.033],[0.006,0.017,0.024],glass);slab(HS,[0.09,0.093,0],[0.004,0.004,0.012],gold);   // sunglasses
    slab(HS,[0.09,0.058,0],[0.006,0.006,0.03],[0.6,0.58,0.56,5]);                                             // thin grey moustache
    for(const z of[-1,1])ball(HS,[-0.02,0.08,z*0.07],[0.06,0.04,0.03],hair,true);                            // grey fringe over the ears
    ball(HS,[-0.055,0.08,0],[0.045,0.06,0.08],hair,true);
    for(let k=0;k<4;k++)seg(HS,[0.0,0.172,0.05-k*0.004],[0.05-k*0.01,0.168,-0.055+k*0.01],0.004,0.004,hair); // the comb-over, four strands
    seg(HS,[-0.07,0.07,0],[-0.11,-0.07,0],0.045,0.022,hair);                                                  // a thin grey mullet
    ball(HS,[0.02,0.17,0.03],0.01,spot,true);ball(HS,[-0.02,0.16,-0.04],0.008,spot,true);                    // liver spots
    for(const z of[-1,1]){ball(HS,[0.05,0.03,z*0.05],[0.03,0.035,0.03],skin,true);                            // jowls
      slab(HS,[0.085,0.11,z*0.034],[0.008,0.007,0.026],hair,rX(z*0.25))}                                     // bushy grey brows over the shades
    ball(HS,[0.098,0.06,0],[0.016,0.018,0.016],[0.88,0.55,0.48,1],true);                                    // a red old nose
    for(const z of[-1,1])seg(HS,[0.086,0.072,z*0.05],[0.08,0.064,z*0.062],0.002,0.002,[0.6,0.42,0.34,1]);   // crow's feet
    out.top=S;
  }
};
