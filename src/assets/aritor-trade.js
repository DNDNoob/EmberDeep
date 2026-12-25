// The market's furniture in Aritor's mesh format (docs/aritor-trade.md): the chalk price slate on its little easel at a stall or a counter,
// and the big weathered boards of a market square (prices, and the larger one for the news). Front faces -z, the origin on the ground. What is written on them is a face of its
// own (material id SIGN) that aritor/trade/slates.js lays over the blank panel.
import {Kit,MAT} from './aritor-kit.js';

// the face's size and the height of its middle; z: how far the face stands in front of the origin
export const SLATE={w:0.95,h:0.9,y:1.345,z:-0.045};
export const PRICE_BOARD={w:2.2,h:1.5,y:1.75,z:-0.065};
// larger: the news board's stories have to be read from 3.5 m
export const SHIP_BOARD={w:2.6,h:1.8,y:1.85,z:-0.065};
const OAK=[0.20,0.12,0.055],DARK=[0.11,0.065,0.03],STONE_=[0.035,0.042,0.048];

export function priceSlate({seed=1,room=0}={}){
  const k=new Kit(),{w,h,y}=SLATE,ao=room?2*room+0.85:1,wood=(c=OAK)=>k.mat(MAT.TIMBER,{color:c,seed:(seed*0.31)%1,ao});
  k.mat(MAT.LEAD,{color:STONE_,ao});k.box(-w/2,y-h/2,-0.035,w/2,y+h/2,0.01);
  wood();for(const s of [-1,1]){k.box(-w/2-0.035,y+s*h/2-0.02,-0.055,w/2+0.035,y+s*h/2+0.02,0.02);k.box(s*w/2-0.015,y-h/2,-0.055,s*w/2+0.035,y+h/2,0.02)}
  // two legs a hand inside the frame, a foot each, and a stay between them (they start a little under the floor, for uneven ground)
  wood(DARK);for(const s of [-1,1]){const x=s*(w/2-0.1);k.box(x-0.022,-0.12,-0.015,x+0.022,y-h/2,0.025);k.box(x-0.035,-0.02,-0.05,x+0.035,0.03,0.05)}
  k.box(-w/2+0.1,0.34,-0.008,w/2-0.1,0.375,0.018);
  return k.build();
}
export function priceBoard({seed=1,size=PRICE_BOARD}={}){
  const k=new Kit(),{w,h,y}=size,top=y+h/2,wood=(c,q=0)=>k.mat(MAT.TIMBER,{color:c,seed:(seed*0.17+q)%1});
  wood(DARK);for(const s of [-1,1]){const x=s*(w/2+0.1);k.box(x-0.085,-0.15,-0.07,x+0.085,top+0.36,0.1);wood(DARK,0.4);k.box(x-0.14,-0.05,-0.13,x+0.14,0.16,0.16)}
  for(let i=0;i<6;i++){wood(i&1?OAK:[0.25,0.16,0.075],i*0.13);const b=y-h/2+i*h/6;k.box(-w/2-0.02,b+0.006,-0.05,w/2+0.02,b+h/6-0.006,0.05)}
  wood(DARK,0.7);for(const b of [y-h/2-0.09,top+0.02])k.box(-w/2-0.02,b,-0.075,w/2+0.02,b+0.07,0.09);
  k.mat(MAT.TILE,{color:[0.30,0.09,0.04],seed:(seed*0.53)%1});k.gable(-w/2-0.28,-0.2,w/2+0.28,0.26,top+0.36,0.3,{over:0.12});
  return k.build();
}
