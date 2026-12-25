// Ilse, the cartographer (a Lurk's map-seller guise or a plain map NPC): teal coat, rolled map held up, the other hand on her hip.
// Drawn each frame from primitives into the character buffer (see src/characters/index.js); s is the shared idle state, ctx is CHAR_CTX.
import {sway} from '../lib/anim.js';

export default {id:'map',
  persona:{
    name:'Ilse the Mapmaker',short:'Ilse',role:'a mapmaker who walks the floors of the maze',place:'a corridor of the maze',talk:4,aliases:['mapmaker','cartographer'],
    story:'You draw maps of the maze, and you walk every hall of a floor twice before you trust your lines. You learned from an old surveyor named Odo who paced everything out loud. You carry your maps rolled so they stay dry.',
    manner:'Quick, practical and friendly, with a dry joke now and then. You give exact answers.',
    opinions:'You think guessing gets people lost. Corners deserve respect.',
    knows:'You can mark the shards and the way down on a map for free. Three blue shards open the seal, and the chime gets louder as you get close to the way down.',
    secret:'You cannot tell left from right without looking at your hand.',
    everyday:{
      food:'Dried apples and hard cheese. They fit in a map case and they never spill on the paper.',
      fear:'Spilled ink. Also a hall that does not match my map, which is worse.',
      home:'A tiny room up top with maps pinned over the window. I never see out of it.',
      family:'My mother thinks I draw pictures for a living. I stopped correcting her.',
      work:'I walk, I count my steps, I draw. Then I walk it again to see if I lied.',
      rest:'I lie on my back and trace the cracks in the ceiling. I know, it is the same job.',
      joke:'I tried to draw a map of my own pockets. I am still lost in the left one.',
      weather:'I like dry days. Paper and rain are enemies.',
      dreams:'One finished map of the whole maze, from the top to wherever it stops.',
      dislikes:'People who say "it was just around here somewhere."',
      friends:'Brakk shares news and complains about my handwriting.',
      past:'I mapped a fish market first. Smaller, but it moved more.',
      howareyou:'Sore feet, good ink. I am doing fine.',
      bored:'I count paces between torches. It is a sickness.',
      likes:'When the last line meets the first one and the hall closes up right.',
      bye:'Mind the corners.',
    },
    about:[
      ['keeper','The Keeper sells oil and flash bombs. Buy the oil before you think you need it.'],
      ['gorrum|smith|blacksmith','Gorrum asked me to draw a hammer once. He said my hammer looked nervous.'],
      ['fennick|brewer','Fennick drew a recipe on one of my maps. In soup. I have not forgiven him.'],
      ['brakk','Brakk has walked more halls than me. Brakk just never wrote any of them down.'],
      ['pat|wheel|host','I do not spin that wheel. I like knowing where I will end up.'],
      ['map|maps','Hold out your map and I will mark the shards and the way down. No charge.'],
      ['stairs|seal|shard|shards|way down','Three blue shards break the seal. Then follow the chime, it gets louder when you are close.'],
      ['gem|gems','Gems are for the sanctuary shops. My marks are free.'],
      ['dark|torch','A dead torch is bad for maps and worse for you. They smell you from much farther off.'],
      ['shade|shades','Step around two corners and a shade usually gives up on you.'],
    ],
  },
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink,jaw,nod,talking}=s;
    const {seg,ball,slab,limb,subF,rYaw,rX,rZ,m3,face}=ctx;
    const S=0.94,v=(x,y,z)=>[x*S,y*S,z*S];
    const teal=[0.08,0.4,0.42,2],tealD=[0.05,0.27,0.3,2],cream=[0.86,0.8,0.66,2],leg=[0.2,0.14,0.11,2],boot=[0.36,0.21,0.1,3],belt=[0.3,0.17,0.08,3],
          hair=[0.55,0.2,0.07,5],skin=[0.92,0.71,0.57,1],must=[0.9,0.62,0.14,2];
    const lean=sway(t,0.006,0.9,ph);
    for(const z of[-1,1]){
      const hip=v(0,0.45,z*0.052),knee=v(0.012*z,0.25,z*0.058),ank=v(0,0.05,z*0.062);
      seg(B,hip,knee,0.047*S,0.038*S,leg);ball(B,knee,0.04*S,boot,true);seg(B,knee,ank,0.04*S,0.03*S,boot);
      seg(B,v(0.012*z,0.235,z*0.058),v(0.012*z,0.262,z*0.058),0.043*S,0.045*S,cream);
      ball(B,v(0.03,0.028,z*0.064),[0.062*S,0.03*S,0.036*S],boot,true);
    }
    const U=subF(B,v(lean,0.45,0),rX(lean*2));
    ball(U,v(0,0.02,0),[0.07*S,0.06*S,0.088*S],tealD);
    seg(U,v(0,-0.1,0),v(0,0.07,0),0.118*S,0.076*S,teal);
    seg(U,v(0,-0.1,0),v(0,-0.08,0),0.121*S,0.117*S,cream);
    seg(U,v(0,0.045,0),v(0,0.075,0),0.081*S,0.079*S,belt);
    slab(U,v(0.078,0.06,0),[0.012*S,0.03*S,0.03*S],[0.85,0.68,0.25,4]);
    ball(U,v(0,0.17+breath,0),[0.064*S,0.115*S,0.088*S],teal);
    slab(U,v(-0.01,0.0,0.105),[0.06*S,0.07*S,0.03*S],belt);slab(U,v(-0.01,0.025,0.122),[0.062*S,0.03*S,0.008*S],[0.4,0.25,0.12,3]);
    seg(U,v(0.02,0.27,-0.07),v(-0.01,0.03,0.1),0.011*S,0.011*S,belt);
    seg(U,v(0,0.245+breath,0),v(0,0.275+breath,0),0.055*S,0.045*S,must);
    seg(U,v(-0.04,0.255+breath,0.02),v(-0.085,0.12+breath,0.03+lean*3),0.02*S,0.012*S,must);
    // arm holding the rolled map up in front
    const lift=talking?0.03+Math.sin(t*3)*0.01:0;
    const W1=v(0.15,0.2+lift+breath,0.05);
    limb(U,v(0,0.225+breath,0.1),v(0.045,0.1+breath,0.135),W1,0.03*S,0.027*S,0.023*S,cream,cream,skin,0.026*S);
    seg(U,[W1[0]+0.005,W1[1]-0.07*S,W1[2]-0.03*S],[W1[0]+0.012,W1[1]+0.1*S,W1[2]+0.035*S],0.019*S,0.019*S,[0.9,0.84,0.66]);
    seg(U,[W1[0]+0.008,W1[1]+0.0*S,W1[2]],[W1[0]+0.009,W1[1]+0.02*S,W1[2]+0.007*S],0.0205*S,0.0205*S,[0.7,0.15,0.12,2]);
    // other hand on the hip
    limb(U,v(0,0.225+breath,-0.1),v(-0.03,0.1+breath,-0.185),v(0.03,0.035,-0.1),0.03*S,0.027*S,0.023*S,cream,cream,skin,0.026*S);
    seg(U,v(0,0.27+breath,0),v(0.003,0.31+breath,0),0.027*S,0.026*S,skin);
    const H=subF(U,v(0.003,0.305+breath,0),m3(m3(rYaw(n.hy),rZ(n.hp+nod)),rX(sway(t,0.05,0.6,ph))));
    const HS={p:H.p,R:H.R.map(q=>q*S)};
    face(HS,{skin,blink,iris:[0.15,0.5,0.3],brow:[0.4,0.15,0.06,5],browH:0.005,browTilt:-0.1,eyeS:1.3,nose:[0.011,0.012,0.01],mouth:[0.72,0.3,0.28],mouthW:0.02,talk:jaw});
    ball(HS,[-0.014,0.1,0],[0.092,0.092,0.091],hair);
    ball(HS,[0.058,0.15,0.012],[0.04,0.028,0.07],hair);
    ball(HS,[0.03,0.09,0.078],[0.03,0.07,0.02],hair,true);ball(HS,[0.03,0.09,-0.078],[0.03,0.07,0.02],hair,true);
    ball(HS,[-0.085,0.16,0],0.036,hair);
    seg(HS,[-0.095,0.15,0],[-0.14+lean*2,-0.04,lean*6],0.03,0.01,hair);
    seg(HS,[-0.09,0.145,0],[-0.1,0.13,0],0.033,0.033,must);
    out.top=0.98;
  }
};
