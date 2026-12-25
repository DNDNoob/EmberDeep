// The Smith: a bald, bearded blacksmith at his anvil, striking the bar every 1.6 seconds unless he is talking to you.
// out.anvil hands the anvil and the strike to the game's clang and spark effect.
import {sway,pulse} from '../lib/anim.js';

export default {id:'smith',
  persona:{
    name:'Gorrum the Blacksmith',short:'Gorrum',role:'the blacksmith who forges weapons',place:'the sanctuary, at your anvil',talk:2,aliases:['smith','blacksmith'],
    story:'You forge weapons in the sanctuary, next to the Keeper and Old Fennick. Your first master, a woman named Hedda, made you hammer one nail for a week. You still have that nail.',
    manner:'Blunt and brief. Plain words. Grumpy on top, soft underneath.',
    opinions:'You think a weapon should be used, not admired. Bread should have a crust.',
    knows:'You forge the Ashen Blade, the Stonebreaker Maul, the Rustwind Crossbow, the Thornwood Spear and the Ember Censer. Weapons grow as people fight with them, and at level 4 they pick a path.',
    secret:'You hum lullabies while you sharpen things.',
    everyday:{
      food:'Onion soup with burnt cheese. I have not had fresh bread in years.',
      fear:'My whole first week down here. I slept with a hammer.',
      home:'A cot behind the anvil. It is warm, and nobody moves my tools.',
      family:'A daughter who sells nails up top. Sells more than I ever did.',
      work:'Heat it, hit it, look at it, hit it again. Most days that is the lot.',
      rest:'I oil the tongs. Do not laugh. It settles me.',
      joke:'A man asked for a light sword. I gave him a candle. He did not laugh either.',
      weather:'It is always hot where I stand. Suits me.',
      dreams:'A forge with a window. One window, that is all.',
      dislikes:'People who test an edge with their thumb and then bleed on my floor.',
      friends:'The Keeper. We sit without talking. Best talks I have.',
      past:'I shod horses before this. Horses kick. Shades are about the same.',
      howareyou:'Hot. Busy. Fine.',
      bored:'I make nails. Nobody needs this many nails.',
      likes:'The ring a good blade gives when you flick it.',
      bye:'Keep the sharp end away from you.',
    },
    about:[
      ['keeper','The Keeper talks like every word costs him a gem. I like that about him.'],
      ['fennick|brewer','He makes a good potion. He also melted my best ladle and blames the cat. There is no cat.'],
      ['ilse|mapmaker|map','Ilse drew my anvil once. Got the dent right. I was moved, and I hid it.'],
      ['brakk','Brakk should have brought a longer weapon. I said so. Twice.'],
      ['pat|wheel|host','That wheel fellow asked me for a golden pointer. No.'],
      ['gem|gems','Gems pay for steel. Bring them and I bring you an edge.'],
      ['potion|potions','Bottles are Fennick’s business. I trust what I can hit with a hammer.'],
      ['weapon|weapons|sword|blade|hammer|maul|spear|crossbow|censer','Fight with it and it learns. Bring it back at level 4 and we choose its path.'],
      ['dark|torch','Keep the torch fed. You cannot swing at what you cannot see.'],
      ['shade|shades|wisp|wisps','The censer is good against shades and wisps. Holy light on a chain.'],
    ],
  },
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink,talking}=s;
    const {seg,ball,slab,limb,subF,fpt,rYaw,rX,rZ,m3,face,F}=ctx;
    const skin=[0.7,0.48,0.34,1],apron=[0.3,0.18,0.09,3],shirt=[0.3,0.26,0.22,2],pants=[0.18,0.16,0.15,2],boot=[0.14,0.1,0.07,3],hair=[0.08,0.07,0.06,5],
          iron=[0.12,0.12,0.13,4],wood=[0.38,0.24,0.12,6];
    const b=F.safe&&F.safe.smith;let al=[0.45,0,0];
    if(b){const dx=b.ax-B.p[0],dz=b.az-B.p[2],c=Math.cos(n.yaw),s=Math.sin(n.yaw);al=[c*dx+s*dz,0,-s*dx+c*dz]}
    // strikes the bar every 1.6 s (unless he is talking to you)
    const cyc=talking?0.2:((t*0.62+ph)%1),raise=cyc<0.75?Math.sin(cyc/0.75*Math.PI*0.5):1-(cyc-0.75)/0.25,hitNow=!talking&&cyc>0.97;
    for(const z of[-1,1]){
      seg(B,[0,0.46,z*0.07],[0.01,0.24,z*0.08],0.062,0.052,pants);ball(B,[0.01,0.24,z*0.08],0.052,pants,true);seg(B,[0.01,0.24,z*0.08],[0,0.06,z*0.085],0.052,0.045,pants);
      ball(B,[0.04,0.035,z*0.085],[0.08,0.04,0.05],boot,true);
    }
    const U=subF(B,[0,0.46,0],rZ(-0.08));
    seg(U,[0,-0.04,0],[0,0.06,0],0.13,0.12,[0.22,0.14,0.07,3]);
    ball(U,[0,0.17+breath,0],[0.1,0.15,0.15],shirt);
    slab(U,[0.1,0.1,0],[0.02,0.2,0.11],apron,rZ(0.05));
    for(const z of[-1,1])ball(U,[0,0.28+breath,z*0.15],[0.07,0.06,0.07],shirt,true);
    // where the anvil's face is, in his frame; the hammer arm comes down on it
    const top=[al[0]-0.02,0.3,al[2]],side=Math.sign(al[2]||1);
    const sh=fpt({p:[0,0.46,0],R:rZ(-0.08)},[0,0.28+breath,side*0.15]),hand=[sh[0]+0.16+0.05*raise,0.42+0.3*raise,sh[2]+(top[2]-sh[2])*0.6];
    limb(B,sh,[sh[0]+0.08,sh[1]-0.08+0.12*raise,sh[2]+(hand[2]-sh[2])*0.5],hand,0.05,0.045,0.035,skin,skin,skin,0.035);
    const hd=[hand[0]+0.06+0.05*(1-raise),hand[1]+0.02-0.12*(1-raise),hand[2]];
    seg(B,hand,hd,0.01,0.01,wood);slab(B,hd,[0.03,0.025,0.025],iron);
    // tongs holding the bar
    const sh2=fpt({p:[0,0.46,0],R:rZ(-0.08)},[0,0.28+breath,-side*0.15]),h2=[sh2[0]+0.18,0.36,sh2[2]+(top[2]-sh2[2])*0.45];
    limb(B,sh2,[sh2[0]+0.1,0.32,sh2[2]],h2,0.05,0.045,0.035,skin,skin,skin,0.035);
    seg(B,h2,top,0.006,0.005,iron);
    seg(U,[0,0.3+breath,0],[0.01,0.35+breath,0],0.05,0.048,skin);
    const H=subF(U,[0.01,0.345+breath,0],m3(m3(rYaw(n.hy||0),rZ((n.hp||0)+0.05)),rX(sway(t,0.03,0.5,ph))));
    const HS={p:H.p,R:H.R.map(q=>q*1.08)};
    face(HS,{skin,blink,iris:[0.3,0.22,0.15],brow:hair,browH:0.014,browTilt:-0.15,browOut:0.006,eyeS:0.9,nose:[0.024,0.024,0.02],ears:true,talk:talking?pulse(t,0.008,9):0});
    ball(HS,[0.06,0.0,0],[0.05,0.07,0.075],hair);ball(HS,[0.075,0.04,0],[0.02,0.01,0.04],hair,true);   // a thick black beard and moustache
    for(const z of[-1,1])ball(HS,[0.0,0.06,z*0.075],[0.03,0.04,0.012],hair,true);
    ball(HS,[0.0,0.13,0],[0.082,0.05,0.084],[skin[0]*1.05,skin[1]*1.05,skin[2]*1.05,1]);                  // bald and shining
    out.top=1.0;
    if(b){
      const A={p:[b.ax,0,b.az],R:rYaw(n.yaw)};
      seg(A,[0,0,0],[0,0.18,0],0.09,0.06,iron);slab(A,[0,0.22,0],[0.1,0.04,0.065],iron);
      seg(A,[0.1,0.22,0],[0.2,0.23,0],0.04,0.004,iron);slab(A,[-0.11,0.23,0],[0.03,0.03,0.05],iron);
      const glow=0.8+0.2*Math.sin(t*3);
      slab(A,[0,0.27,0],[0.06,0.008,0.012],[2.6*glow,0.9*glow,0.25,7]);
      out.anvil=[b.ax,0.28,b.az,hitNow];
    }
  }
};
