// Brakk, the wounded Delver sitting against the wall: bandaged leg, hand clamped over the wound, pickaxe and pack beside him.
// Seated NPCs sit with their backs to a wall when there is one (see index.js).
import {sway} from '../lib/anim.js';

export default {id:'delver',
  persona:{
    name:'Brakk, a wounded delver',short:'Brakk',role:'a delver with a clawed leg, resting against a wall',place:'a corridor of the maze',talk:4,aliases:['delver'],
    story:'You delved these floors for years with a partner named Dunya. A claw opened your leg and you are done going down. Dunya went up first to send a rope chair, and you are waiting and complaining.',
    manner:'Rough, honest and tired. Plain words and short breaths. You warn people because you like them.',
    opinions:'You think standing still and thinking gets people hurt. Running is not shameful.',
    knows:'Pale statues only walk when you look away. Blue wisps drink your flame. A running jump clears a spike plate. Shades lose interest if you break their line of sight twice.',
    secret:'You talk to your pickaxe when nobody is around, and you call it Mabel.',
    everyday:{
      food:'Sausage fried until it pops. I would trade this pickaxe for one right now.',
      fear:'That the leg does not heal right. And spiders, but we are not discussing that.',
      home:'A room over a bakery. You wake up hungry every day. Best room there is.',
      family:'A sister who said I would hurt myself down here. Do not tell her she was right.',
      work:'I went down, I came back with gems, I spent them on boots. Repeat until claw.',
      rest:'This. Sitting against a wall with my leg out. I am getting very good at it.',
      joke:'Why did the delver sit down? A claw. It is not a good joke. It is a true one.',
      weather:'I miss rain. I never thought I would say that about rain.',
      dreams:'Two good legs and a stool by a door with the sun on it.',
      dislikes:'People who poke the bandage to see if it hurts. It hurts.',
      friends:'Dunya. We split everything, even the last biscuit, and Dunya always took the big half.',
      past:'Before this I dug wells. Same pickaxe, fewer things trying to eat me.',
      howareyou:'Leg is on fire. The rest of me is fine, thanks for asking.',
      bored:'I count the bricks across from me. There are a lot, and one is crooked.',
      likes:'A torch that is full. It is a very cheerful thing.',
      bye:'Go on. Watch your feet.',
    },
    about:[
      ['keeper','The Keeper patched me up once and lectured me the whole time. Worth it.'],
      ['gorrum|smith|blacksmith','Gorrum makes good steel. Get a weapon from him before you go deeper.'],
      ['fennick|brewer','Fennick once gave me a potion for my cough. The cough left. So did my eyebrows.'],
      ['ilse|mapmaker|map','Ilse marks your map for nothing. Take the offer.'],
      ['pat|wheel|host','I spun that wheel once. I am not talking about it.'],
      ['gem|gems','Do not die saving gems for later. Buy the thing now.'],
      ['potion|potions','Green or purple, check which kind it is before you drink it. Some are for throwing.'],
      ['dark|torch|flame','When your torch dies they smell you from much farther off. Carry oil.'],
      ['shade|shades','Break a shade’s line of sight twice and it gives up. I have tested that a lot.'],
      ['leg|hurt|wound','A claw did it. It looks worse than it is, and it feels worse than it looks.'],
    ],
  },
  seated:true,
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink,jaw,nod}=s;
    const {seg,ball,slab,limb,subF,fpt,rYaw,rX,rZ,m3,face}=ctx;
    const lea=[0.4,0.24,0.12,3],leaD=[0.27,0.16,0.09,3],iron=[0.42,0.44,0.48,4],ironD=[0.25,0.26,0.29,4],skin=[0.78,0.56,0.44,1],beard=[0.42,0.22,0.1,5],
          cloth=[0.3,0.3,0.24,2],band=[0.88,0.86,0.8,2],boot=[0.22,0.14,0.09,3];
    // legs stretched out on the floor, one of them bandaged
    limb(B,[0.02,0.1,0.08],[0.27,0.075,0.1],[0.5,0.05,0.11],0.062,0.052,0.042,cloth,cloth,null);
    ball(B,[0.52,0.075,0.11],[0.04,0.07,0.045],boot,true);seg(B,[0.4,0.058,0.105],[0.5,0.05,0.11],0.05,0.046,boot);
    limb(B,[0.02,0.1,-0.08],[0.25,0.19,-0.1],[0.44,0.05,-0.125],0.062,0.052,0.042,cloth,cloth,null);
    ball(B,[0.47,0.07,-0.128],[0.04,0.07,0.045],boot,true);seg(B,[0.37,0.1,-0.115],[0.44,0.05,-0.125],0.05,0.046,boot);
    for(const q of[0.3,0.48,0.66]){const a=[0.02+0.23*q,0.1+0.09*q,-0.08-0.02*q],b2=[a[0]+0.045,a[1]+0.018,a[2]-0.004];seg(B,a,b2,0.066-q*0.008,0.065-q*0.008,band)}
    ball(B,[0.15,0.2,-0.092],[0.02,0.012,0.02],[0.55,0.08,0.06],true);
    ball(B,[0,0.1,0],[0.11,0.085,0.13],leaD);
    const U=subF(B,[-0.02,0.11,0],rZ(0.2));
    ball(U,[0,0.17+breath,0],[0.105,0.15,0.135],lea);
    seg(U,[0,0.03,0],[0,0.075,0],0.123,0.128,[0.2,0.12,0.07,3]);slab(U,[0.12,0.052,0],[0.02,0.045,0.05],iron);
    seg(U,[0.03,0.3,0.1],[0.06,0.05,-0.1],0.014,0.014,[0.2,0.12,0.07,3]);
    for(const z of[-1,1])ball(U,[0,0.275+breath,z*0.135],[0.065,0.045,0.07],iron);
    // one hand on the good knee, the other clamped over the wound
    limb(U,[0,0.26+breath,0.14],[0.11,0.12,0.19],[0.27,0.06,0.12],0.05,0.045,0.04,cloth,leaD,skin,0.04);
    const grip=sway(t,0.004,2.1,ph);
    limb(U,[0,0.26+breath,-0.14],[0.1,0.13+grip,-0.2],[0.22,0.13+grip,-0.1],0.05,0.045,0.04,cloth,leaD,skin,0.04);
    seg(U,[0,0.3+breath,0],[0.01,0.35+breath,0],0.045,0.042,skin);
    const H=subF(U,[0.01,0.34+breath,0],m3(m3(rYaw(n.hy),rZ(n.hp-0.2+nod+sway(t,0.03,0.8,ph))),rX(0.06)));
    const HS={p:H.p,R:H.R.map(q=>q*1.08)};
    face(HS,{skin,blink,iris:[0.3,0.22,0.12],brow:beard,browH:0.011,browTilt:0.3,browUp:-0.008,eyeS:0.8,eyeY:0.08,nose:[0.024,0.024,0.021],ears:true,talk:jaw});
    ball(HS,[0.0,0.128,0],[0.096,0.072,0.094],iron);
    seg(HS,[0.0,0.098,0],[0.0,0.113,0],0.099,0.097,ironD);
    seg(HS,[0,0.19,0],[0,0.215,0],0.02,0.008,ironD);
    slab(HS,[0.094,0.15,0],[0.02,0.035,0.03],ironD);ball(HS,[0.107,0.15,0],0.012,[2.6,1.9,0.6,7],true);
    ball(HS,[0.045,0.0,0],[0.062,0.07,0.082],beard);
    ball(HS,[0.07,0.035,0.028],[0.025,0.014,0.03],beard,true);ball(HS,[0.07,0.035,-0.028],[0.025,0.014,0.03],beard,true);
    seg(HS,[0.06,-0.04-jaw,0.03],[0.085,-0.15-jaw,0.035],0.026,0.008,beard);seg(HS,[0.06,-0.04-jaw,-0.03],[0.085,-0.15-jaw,-0.035],0.026,0.008,beard);
    slab(HS,[0.088,-0.1-jaw,0.034],[0.02,0.014,0.02],iron);slab(HS,[0.088,-0.1-jaw,-0.034],[0.02,0.014,0.02],iron);
    // pickaxe and pack on the floor beside him
    seg(B,[0.0,0.018,0.27],[0.42,0.018,0.36],0.014,0.012,[0.33,0.21,0.11,6]);
    seg(B,[0.42,0.02,0.36],[0.39,0.03,0.5],0.02,0.004,iron);seg(B,[0.42,0.02,0.36],[0.45,0.03,0.22],0.02,0.004,iron);
    ball(B,[-0.03,0.07,-0.27],[0.09,0.075,0.08],[0.33,0.27,0.16,2]);seg(B,[-0.03,0.13,-0.27],[-0.03,0.16,-0.27],0.05,0.035,[0.24,0.19,0.11,3]);
    out.top=0.72;out.lamp=fpt(HS,[0.107,0.15,0]);
  }
};
