// The Brewer: a stooped old alchemist in a patched robe and a pointed hat, goggles up on his brow, stirring his cauldron and shaking a flask while he talks.
// The cauldron he stirs is drawn here too (out.cauldron hands its glow to the game's spark effect).
import {sway,pulse} from '../lib/anim.js';

export default {id:'brewer',
  persona:{
    name:'Old Fennick, the Brewer',short:'Fennick',role:'the old brewer who turns ingredients into potions',place:'the sanctuary, over your cauldron',talk:5,aliases:['brewer','alchemist'],
    story:'You have stirred the same cauldron in the sanctuary for years and written down what came out of it. You once turned your own beard green for a month with two mushrooms. You call the big ladle Margery.',
    manner:'Chatty, cheerful and a bit scattered. You chuckle. Plain words.',
    opinions:'You think anything is worth mixing once. Soup is just a potion with no ambition.',
    knows:'Two things make a potion, whether ingredients or potions. Buffs are for drinking and debuffs are for throwing. You sell recipe hints for three gems.',
    secret:'You taste everything before you label it, and you have regretted most of it.',
    everyday:{
      food:'Mushroom stew. I check the mushrooms twice now. Well, once.',
      fear:'Sneezing over an open pot. Anything could happen. Something did.',
      home:'Right by the cauldron. I sleep warm and I wake up smelling of herbs, or something.',
      family:'A niece who writes to ask if I still have both eyebrows. Mostly, dear!',
      work:'I drop two things in, I stir, I stand well back.',
      rest:'I sort my jars by color, then by smell, then I give up and nap.',
      joke:'What did one bottle say to the other? "You look a bit shaken." Ha! I have been saving that.',
      weather:'My pot makes its own weather. Cloudy, with green.',
      dreams:'A potion that does the washing up. I have been close twice.',
      dislikes:'Folks who drink the throwing kind. There is a label. I wrote it.',
      friends:'Gorrum is my dearest friend. He has not been told.',
      past:'I baked for a while. The bread glowed. We parted ways.',
      howareyou:'Splendid! A bit singed. Splendid.',
      bored:'I drop one pebble in the pot to see what it does. Nothing. Every time.',
      likes:'That fizz when a brand new recipe takes.',
      bye:'Mind which way you throw!',
    },
    about:[
      ['keeper','The Keeper lets me borrow the fire. The Keeper does not know he lets me.'],
      ['gorrum|smith|blacksmith','Gorrum is upset about a ladle. It was a very little melting.'],
      ['ilse|mapmaker|map','Ilse says I spilled soup on a map. I say the map got in the way of the soup.'],
      ['brakk','Brakk should not have scratched that leg. I would offer a potion, but Brakk remembers the last one.'],
      ['pat|wheel|host','I like the wheel fellow. Very loud. Laughs at nothing, like me.'],
      ['potion|potions|brew|recipe|recipes','Bring me two things and I will brew them. Three gems buys you a hint.'],
      ['ingredient|ingredients|mushroom|mushrooms|salt','Ingredients lie about the maze. Scoop up whatever looks odd.'],
      ['gem|gems','Gems buy hints, and Auto Brew if you want it all done in one go.'],
      ['dark|torch|shade|shades','A thrown debuff is a fine thing to have when something is coming out of the dark.'],
      ['stairs|seal|shard|shards','Three blue shards open the way down. Brew before you go, not after.'],
    ],
  },
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink,talking}=s;
    const {seg,ball,slab,limb,subF,rYaw,rX,rZ,m3,face,F,POT}=ctx;
    const robe=[0.1,0.24,0.15,2],robeD=[0.06,0.16,0.1,2],patch=[0.42,0.3,0.12,2],apron=[0.4,0.26,0.14,3],skin=[0.86,0.66,0.52,1],white=[0.92,0.92,0.9,5],
          hat=[0.16,0.08,0.3,2],band=[0.75,0.55,0.18,4],brass=[0.78,0.58,0.22,4],wood=[0.35,0.22,0.12,6],iron=[0.07,0.07,0.08,4];
    const b=F.safe&&F.safe.brew,stir=t*1.6+ph;
    // where the cauldron is in his own frame
    let cl=[0.25,0,0.35];if(b){const dx=b.cx-B.p[0],dz=b.cz-B.p[2],c=Math.cos(n.yaw),s=Math.sin(n.yaw);cl=[c*dx+s*dz,0,-s*dx+c*dz]}
    seg(B,[0,0,0],[0,0.47,0],0.16,0.1,robe);
    for(let i=0;i<8;i++){const a=i/8*6.283;seg(B,[Math.cos(a)*0.15,0.03,Math.sin(a)*0.15],[Math.cos(a)*0.1,0.4,Math.sin(a)*0.1],0.028,0.012,i%2?robe:robeD)}
    slab(B,[0.13,0.2,0.05],[0.012,0.05,0.04],patch,rZ(0.12));
    slab(B,[0.11,0.28,0],[0.02,0.17,0.075],apron,rZ(0.18));
    const a=-0.32,toB=v=>{const c=Math.cos(a),s=Math.sin(a);return [c*v[0]-s*v[1],0.45+s*v[0]+c*v[1],v[2]]};   // the hunched upper body, as points in the body frame
    const U=subF(B,[0,0.45,0],rZ(a));
    seg(U,[0,-0.02,0],[0,0.04,0],0.1,0.097,[0.3,0.18,0.08,3]);
    for(let i=0;i<5;i++)ball(U,[0.06*Math.cos(i*0.6-1.2),0.01,0.095*Math.sin(i*0.6-1.2)],0.014,[[1.4,0.3,0.2,7],[0.3,1.4,0.5,7],[0.4,0.6,1.6,7],[1.5,1.2,0.3,7],[1.1,0.3,1.4,7]][i],true);
    ball(U,[0,0.14+breath,0],[0.085,0.14,0.112],robe);
    ball(U,[-0.03,0.25+breath,0],[0.08,0.045,0.12],robeD);
    // the stirring arm reaches the ladle into the pot
    const pot=[cl[0],0.27,cl[2]],tip=[pot[0]+Math.cos(stir)*0.05,0.27,pot[2]+Math.sin(stir)*0.05],sh=toB([0,0.22+breath,Math.sign(cl[2]||1)*0.115]);
    const dx=tip[0]-sh[0],dz=tip[2]-sh[2],dl=Math.hypot(dx,dz)||1,hand=[sh[0]+dx/dl*Math.min(0.24,dl*0.6),0.36,sh[2]+dz/dl*Math.min(0.24,dl*0.6)];
    const el=[(sh[0]+hand[0])/2+0.02,(sh[1]+hand[1])/2-0.06,(sh[2]+hand[2])/2];
    limb(B,sh,el,hand,0.04,0.036,0.026,robe,robe,skin,0.026);
    seg(B,[hand[0],hand[1]+0.05,hand[2]],tip,0.008,0.007,wood);ball(B,tip,0.02,wood,true);
    // the other hand holds up a little flask, and shakes it while he talks
    const sh2=toB([0,0.22+breath,-Math.sign(cl[2]||1)*0.115]),wv=talking?Math.sin(t*7)*0.03:0,h2=[sh2[0]+0.17,0.42+wv+(talking?0.05:0),sh2[2]*0.7];
    limb(B,sh2,[sh2[0]+0.06,0.36,sh2[2]*1.1],h2,0.04,0.036,0.026,robe,robe,skin,0.026);
    const fc=POT.lastCol||[0.4,1.6,0.6];
    ball(B,[h2[0]+0.01,h2[1]+0.045,h2[2]],0.03,[fc[0]*1.6,fc[1]*1.6,fc[2]*1.6,7]);seg(B,[h2[0]+0.01,h2[1]+0.07,h2[2]],[h2[0]+0.01,h2[1]+0.1,h2[2]],0.01,0.009,[0.7,0.85,0.9,8]);
    seg(U,[0,0.25+breath,0],[0.02,0.3+breath,0],0.03,0.028,skin);
    const H=subF(U,[0.02,0.295+breath,0],m3(m3(rYaw(n.hy||0),rZ((n.hp||0)+0.32+(talking?Math.sin(t*5.5)*0.05:0))),rX(sway(t,0.04,0.5,ph))));
    face(H,{skin,blink,iris:[0.3,0.55,0.25],brow:white,browH:0.014,browTilt:0.3,browOut:0.006,eyeS:0.9,nose:[0.03,0.028,0.022],ears:true,talk:talking?pulse(t,0.008,9):0});
    ball(H,[-0.02,0.08,0.07],[0.04,0.05,0.03],white,true);ball(H,[-0.02,0.08,-0.07],[0.04,0.05,0.03],white,true);
    ball(H,[0.06,0.03,0],[0.04,0.03,0.06],white);seg(H,[0.06,0.0-(talking?0.006:0),0],[0.07,-0.2,0.0],0.055,0.012,white);   // beard
    ball(H,[0.075,0.04,0.025],[0.02,0.008,0.03],white,true);ball(H,[0.075,0.04,-0.025],[0.02,0.008,0.03],white,true);       // moustache
    for(const z of[-0.034,0.034]){seg(H,[0.07,0.145,z],[0.088,0.145,z],0.02,0.02,brass);ball(H,[0.089,0.145,z],[0.004,0.015,0.015],[0.4,1.3,0.6,7],true)}
    seg(H,[-0.08,0.14,0],[0.07,0.145,0],0.088,0.088,[0.25,0.15,0.08,3]);
    seg(H,[0,0.16,0],[0,0.172,0],0.17,0.165,hat);seg(H,[0,0.172,0],[0,0.2,0],0.1,0.098,band);
    seg(H,[0,0.2,0],[-0.03,0.34,0],0.098,0.05,hat);seg(H,[-0.03,0.34,0],[-0.12,0.42,0.02],0.05,0.004,hat);
    ball(H,[0.04,0.24,0.07],0.012,[1.6,1.4,0.5,7],true);ball(H,[-0.02,0.3,-0.05],0.009,[1.6,1.4,0.5,7],true);
    out.top=0.95;
    // the cauldron
    if(b){
      const C={p:[b.cx,0,b.cz],R:rYaw(0)};
      for(let i=0;i<3;i++){const q=i/3*6.283+0.4;seg(C,[Math.cos(q)*0.14,0.12,Math.sin(q)*0.14],[Math.cos(q)*0.17,0,Math.sin(q)*0.17],0.016,0.012,iron)}
      for(let i=0;i<5;i++){const q=i/5*6.283;seg(C,[Math.cos(q)*0.08,0.01,Math.sin(q)*0.08],[Math.cos(q+0.4)*0.02,0.08,Math.sin(q+0.4)*0.02],0.018,0.01,wood)}
      ball(C,[0,0.2,0],[0.17,0.12,0.17],iron);
      seg(C,[0,0.26,0],[0,0.29,0],0.15,0.16,iron);
      const lc=POT.lastCol||[0.35,1.4,0.5];
      ball(C,[0,0.285,0],[0.14,0.008,0.14],[lc[0]*1.8,lc[1]*1.8,lc[2]*1.8,7],true);
      out.cauldron=[b.cx,0.29,b.cz,lc];
    }
  }
};
