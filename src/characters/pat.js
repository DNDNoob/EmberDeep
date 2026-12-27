// Pat Sajak at the Wheel of Misfortune: presents the wheel, shouts when someone wins, and dances in the party.
import {sway,pulse} from '../lib/anim.js';

export default {id:'pat',
  persona:{
    name:'Pat',short:'Pat',role:'the host of the Wheel of Misfortune',place:'the sanctuary, beside the wheel',talk:5,aliases:['host'],
    story:'You are the host of the Wheel of Misfortune, and you stand beside it in every sanctuary. You polish the pointer with a sock you named Gerald. You have never once been allowed to stop smiling on the job.',
    manner:'A big cheerful game show voice. Excited, a little cheesy, always friendly.',
    opinions:'You think every day is better with a drum roll. Ten gems is a bargain for a surprise.',
    knows:'A spin costs ten gems. The wheel has twelve fates, and whatever it lands on happens to people for real. The sanctuary also has the Keeper, Gorrum and Fennick.',
    secret:'You have never dared to spin the wheel yourself.',
    everyday:{
      food:'Cocktail shrimp! I have not seen a shrimp since I got down here, and I think about them daily.',
      fear:'The wheel stopping on me. Ha ha! I am not joking.',
      home:'A lovely little dressing room that does not exist. In practice, this spot by the wheel.',
      family:'My aunt Pearl clapped at everything I did. I owe her my whole career.',
      work:'I smile, I point, I say "here it comes." It is harder than it looks on the cheeks.',
      rest:'I sit behind the wheel where nobody can see and take my shoes off. Heaven.',
      joke:'What did the wheel say to the delver? "Let us go around this again!" Thank you, thank you!',
      weather:'Indoor show! Forecast is torchlight with a chance of squealing.',
      dreams:'A studio audience. Just six people who clap. Is that too much to ask?',
      dislikes:'Folks who spin and then look at me like I did it. I only point!',
      friends:'Old Fennick laughs at my jokes. Sometimes before I finish, which is rude but nice.',
      past:'I used to announce raffles at a fish fry. Big crowd. Smelled wonderful.',
      howareyou:'Fantastic! Terrific! My feet are killing me! Fantastic!',
      bored:'I practice saying "ohhh, so close" to the wall.',
      likes:'That little click the wheel makes as it slows down. Chills, every time.',
      bye:'Thanks for playing! Come back with ten gems!',
    },
    about:[
      ['keeper','The Keeper says my voice carries. The Keeper is welcome.'],
      ['gorrum|smith|blacksmith','Gorrum will not spin. He says he likes his legs how they are.'],
      ['fennick|brewer','Fennick asked if the wheel could land on soup. I am looking into it.'],
      ['ilse|mapmaker|map','Ilse says the wheel cannot be mapped. Ilse is very upset about that.'],
      ['brakk','Poor Brakk. I offered Brakk a free drum roll. Brakk said no.'],
      ['wheel|spin|fate|fates','Ten gems a spin, twelve fates, and what you land on really happens. What a game!'],
      ['gem|gems','Gems! The wheel loves gems. Ten of them, to be exact.'],
      ['potion|potions','Potions are Fennick’s department. My prizes cannot be bottled.'],
      ['weapon|weapons','You want something sharp, see Gorrum. You want suspense, see me!'],
      ['stairs|seal|shard|shards','Three blue shards open the seal. I learned that from a contestant!'],
    ],
  },
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink,jaw,nod}=s;
    const {seg,ball,slab,limb,subF,fpt,rYaw,rX,rZ,m3,face,F,WOF,PAT_PARTY}=ctx;
    // Pat Sajak: a small man (about three and a half feet tall) in a sharp navy suit, red tie and silver hair, presenting the wheel
    const S=0.6,v=(x,y,z)=>[x*S,y*S,z*S];
    const suit=[0.11,0.13,0.27,2],suitD=[0.06,0.07,0.16,2],shirt=[0.93,0.93,0.9,2],tie=[0.72,0.07,0.1,2],shoe=[0.05,0.04,0.04,4],
          skin=[0.92,0.7,0.57,1],hair=[0.8,0.78,0.76,5],card=[0.96,0.9,0.72,2];
    const lean=sway(t,0.006,0.9,ph),dead=!!n.fall;
    // which hand is on the wheel's side
    const W0=F&&F.safe&&F.safe.wheel,sd=W0?(Math.hypot(fpt(B,[0,0,0.3])[0]-W0.x,fpt(B,[0,0,0.3])[2]-W0.z)<Math.hypot(fpt(B,[0,0,-0.3])[0]-W0.x,fpt(B,[0,0,-0.3])[2]-W0.z)?1:-1):1;
    const pt=dead?0:WOF.party||0,shout=pt>0&&pt<PAT_PARTY.shout||!dead&&WOF.yell>0,dance=pt>=PAT_PARTY.shout&&pt<PAT_PARTY.end,bt=(pt-PAT_PARTY.shout)*4,sh=Math.sin(bt*Math.PI);
    const present=dead?0:!WOF.done?1:0.35+0.3*Math.max(0,Math.sin(t*0.6+ph)),bounce=!WOF.done?Math.abs(Math.sin(t*6))*0.01:shout?Math.min(1,(pt||1)*5)*0.02:dance?Math.abs(sh)*0.04:0;
    for(const z of[-1,1]){
      // the shuffle: one foot kicks out and back while the other slides, swapping every beat
      const kk=dance?Math.max(0,z*sh):0,sl=dance?Math.sin(bt*Math.PI*0.5)*0.03:0;
      const hip=v(0,0.45,z*0.055),knee=v(0.012+0.16*kk,0.25+0.1*kk,z*(0.058+0.03*kk)+sl),ank=v(0.22*kk-0.05*(dance?1-kk:0),0.06+0.14*kk,z*(0.06+0.09*kk)+sl);
      seg(B,hip,knee,0.052*S,0.044*S,suit);ball(B,knee,0.044*S,suit,true);seg(B,knee,ank,0.044*S,0.038*S,suit);
      ball(B,[ank[0]+0.035*S,ank[1]-0.028*S,ank[2]],[0.072*S,0.034*S,0.04*S],shoe,true);
    }
    const U=subF(B,v(lean,0.45+bounce,0),dance?m3(rX(lean*2+sh*0.12),rYaw(0.45*Math.sin(bt*Math.PI*0.5))):shout?rZ(0.18*Math.min(1,(pt||1)*5)):rX(lean*2));
    seg(U,v(0,-0.1,0),v(0,0.08,0),0.12*S,0.088*S,suit);                       // jacket skirt
    seg(U,v(0,0.04,0),v(0,0.07,0),0.09*S,0.088*S,suitD);                       // waist seam
    ball(U,v(0,0.17+breath,0),[0.072*S,0.122*S,0.098*S],suit);                // chest
    slab(U,v(0.064,0.205+breath,0),[0.012*S,0.058*S,0.03*S],shirt,rZ(0.12));  // shirt front
    slab(U,v(0.074,0.185+breath,0),[0.008*S,0.072*S,0.011*S],tie,rZ(0.12));
    ball(U,v(0.072,0.25+breath,0),[0.014*S,0.014*S,0.016*S],tie,true);
    for(const z of[-1,1])slab(U,v(0.062,0.2+breath,z*0.037),[0.01*S,0.068*S,0.016*S],suitD,m3(rX(-z*0.38),rZ(0.12)));   // lapels
    slab(U,v(0.066,0.215+breath,-sd*0.06),[0.006*S,0.012*S,0.016*S],shirt);    // pocket square
    for(const z of[-1,1])ball(U,v(-0.005,0.24+breath,z*0.096),[0.052*S,0.042*S,0.05*S],suit,true);
    // presenting arm: out towards the wheel, palm open
    const lift=present*0.11;
    let E1=v(0.05,0.14+lift*0.6+breath,sd*0.17),W1=v(0.1+0.04*present,0.12+lift*1.4+breath,sd*(0.22+0.07*present));
    // shouting: both fists in the air. dancing: arms pumping to the beat
    const pump=z=>dance?Math.max(0,z*sh):0;
    if(shout){E1=v(0.02,0.33,sd*0.16);W1=v(0.04,0.47+Math.sin(t*14)*0.01,sd*0.17)}
    else if(dance){E1=v(0.07,0.15+0.05*pump(sd),sd*0.16);W1=v(0.17,0.16+0.2*pump(sd),sd*0.12)}
    limb(U,v(0,0.23+breath,sd*0.1),E1,W1,0.034*S,0.03*S,0.025*S,suit,suit,null);
    seg(U,[W1[0]-0.01*S,W1[1]-0.004*S,W1[2]-sd*0.014*S],W1,0.027*S,0.026*S,shirt);
    ball(U,[W1[0]+0.012*S,W1[1]+0.004*S,W1[2]+sd*0.012*S],[0.026*S,0.012*S,0.03*S],skin,true);
    // the other hand holds the cue cards at the chest
    const W2=shout?v(0.04,0.47+Math.cos(t*14)*0.01,-sd*0.17):dance?v(0.17,0.16+0.2*pump(-sd),-sd*0.12):v(0.13,0.13+breath,-sd*0.05);
    limb(U,v(0,0.23+breath,-sd*0.1),shout?v(0.02,0.33,-sd*0.16):dance?v(0.07,0.15,-sd*0.15):v(0.03,0.11+breath,-sd*0.15),W2,0.034*S,0.03*S,0.025*S,suit,suit,skin,0.028*S);
    slab(U,[W2[0]+0.012*S,W2[1]+0.04*S,W2[2]],[0.004*S,0.05*S,0.036*S],card,rZ(-0.25));
    seg(U,v(0,0.262+breath,0),v(0,0.288+breath,0),0.036*S,0.034*S,shirt);    // collar
    seg(U,v(0,0.27+breath,0),v(0.003,0.31+breath,0),0.03*S,0.028*S,skin);
    const H=subF(U,v(0.003,0.305+breath,0),m3(m3(rYaw(dance?n.hy*0.3:n.hy),rZ(n.hp+nod+(dead?0.4:0)+(shout?0.45:0)+(dance?0.08*Math.abs(sh):0))),rX(sway(t,0.04,0.6,ph)+(dance?Math.sin(bt*Math.PI)*0.12:0))));
    const K=S*1.25,HS={p:H.p,R:H.R.map(q=>q*K)};                              // a big friendly head on a small man
    face(HS,{skin,blink:dead?0.05:blink,iris:[0.35,0.45,0.62],brow:[0.62,0.6,0.58,5],browH:0.008,browTilt:-0.18,browUp:0.004,eyeS:1.05,nose:[0.017,0.019,0.016],ears:true,
      mouth:[0.45,0.12,0.12],mouthW:0.034,talk:WOF.yell>0&&!dead?0.006+Math.abs(Math.sin(t*13))*0.016:shout?0.018:dance?0.008:jaw+(!WOF.done?pulse(t,0.006,7):0.003)});
    slab(HS,[0.083,0.041,0],[0.004,0.004,0.028],[0.98,0.97,0.94,5]);           // the grin
    ball(HS,[0.07,0.05,0.045],[0.012,0.008,0.014],[0.95,0.6,0.5,1],true);ball(HS,[0.07,0.05,-0.045],[0.012,0.008,0.014],[0.95,0.6,0.5,1],true);
    ball(HS,[-0.014,0.122,0],[0.087,0.052,0.089],hair);                         // silver hair, neatly parted
    ball(HS,[-0.05,0.075,0],[0.055,0.07,0.088],hair,true);
    for(const z of[-1,1])ball(HS,[-0.008,0.092,z*0.076],[0.042,0.032,0.02],hair,true);
    ball(HS,[0.04,0.148,0.018],[0.04,0.018,0.066],hair);
    slab(HS,[0.0,0.17,-0.035],[0.06,0.004,0.004],[0.55,0.53,0.5,5]);            // the part
    out.top=0.6;
  }
};
