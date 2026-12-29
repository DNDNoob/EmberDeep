// What a barber of Aritor works with, and the wall glass a customer sees themselves in (docs/aritor.md "Barbers and the fitting mirror"). Pure
// drawing on the brush of aritor-interiors.js (`B`, city mesh format), which puts these into the barbers' shops and into the asset catalog.
// Each is drawn in its own frame, standing on the floor at y 0, front toward -z. A mirror unit is drawn against a wall at z=+UNIT.back.
//   FIT                          where the live glass and panel of a mirror unit lie (aritor/self/fitting.js hangs them there)
//   barberChair(B)               carved chair with a leather seat, headrest and footrest; sit 0.52 m up
//   mirrorUnit(B,R,opts)         framed glass, marble shelf with its things, lamps; {glass:'face'|'long', panel: x of the panel or null}
//   washStand(B,R)  towelRail(B,R)  hairClippings(B,R,r)  barberPole(B)  shelfThing(B,R,x,y,z,s)  combAndShears(B,s)
import {MAT} from './aritor-kit.js';
import {TAU} from '../lib/math.js';

// UNIT.back: the wall behind the unit. glass: a face's or a whole person's; `front` is the z of the live surfaces (nearer the room than the
// still ones drawn here). panel: the slate beside the glass
export const FIT={back:0.15,front:0.078,
  glass:{face:{w:0.74,h:0.92,y:1.52},long:{w:0.74,h:1.6,y:1.12}},
  panel:{w:0.76,h:1.0032,y:1.42,dx:1.05}};

const WOOD=[0.17,0.075,0.03],DARK=[0.085,0.04,0.018],LEATHER=[0.23,0.035,0.022],LINEN=[0.66,0.62,0.52],STRIPE=[0.34,0.05,0.035],MARBLE=[0.72,0.70,0.65];
const HAIRS=[[0.012,0.008,0.006],[0.055,0.026,0.012],[0.16,0.075,0.025],[0.36,0.24,0.09],[0.3,0.29,0.27]];
const TINTS=[[0.06,0.28,0.34],[0.34,0.13,0.035],[0.08,0.22,0.09],[0.28,0.05,0.14],[0.62,0.58,0.45],[0.09,0.12,0.36]];
const marble=B=>B.m(MAT.MARBLE,MARBLE);

export function barberChair(B){
  // turned legs and the frame under the seat
  B.wood(WOOD);for(const x of [-0.24,0.24])for(const z of [-0.2,0.22])B.turned(x,0,z,[[0.02,0],[0.045,0.03],[0.028,0.09],[0.042,0.22],[0.026,0.34],[0.04,0.44]],9);
  B.box(-0.29,0.42,-0.25,0.29,0.48,0.27);
  B.wood(DARK).box(-0.24,0.17,-0.215,-0.2,0.2,0.235).box(0.2,0.17,-0.215,0.24,0.2,0.235).box(-0.24,0.17,0.2,0.24,0.2,0.235);
  B.cloth(LEATHER).at(0,0.475,0,0.52,0.035,0.47).ball(0,0.505,0,0.25,0.026,0.225,14,6);
  // arms on carved posts, a knob to each
  for(const x of [-0.29,0.29]){
    B.wood(WOOD).turned(x,0.48,-0.19,[[0.026,0],[0.018,0.06],[0.032,0.14],[0.022,0.22]],8);
    B.rod([[x,0.71,-0.24],[x,0.725,-0.02],[x,0.73,0.24]],0.034,8).ball(x,0.715,-0.245,0.046,0.04,0.046,10,7);
  }
  // the back: two stiles, a leather panel, a curved top rail
  B.wood(WOOD);for(const x of [-0.25,0.25]){B.rod([[x,0.46,0.25],[x,0.8,0.275],[x,1.14,0.31]],0.033,8);B.ball(x,1.175,0.312,0.04,0.045,0.04,10,7)}
  B.rod([[-0.25,1.08,0.306],[-0.13,1.125,0.308],[0,1.14,0.31],[0.13,1.125,0.308],[0.25,1.08,0.306]],0.035,8);
  B.rod([[-0.25,0.66,0.266],[0.25,0.66,0.266]],0.026,7);
  B.cloth(LEATHER).box(-0.19,0.7,0.265,0.19,1.05,0.305).ball(0,0.875,0.262,0.18,0.165,0.022,14,8);
  B.gold();for(const x of [-0.17,0.17])for(const y of [0.72,1.03])B.ball(x,y,0.262,0.012);
  // the headrest on its brass stem
  B.gold().rod([[0,1.12,0.31],[0,1.24,0.29]],0.014,7).ring(0,1.13,0.31,0.03,0.008,10,true);
  B.cloth(LEATHER).rod([[-0.12,1.265,0.265],[0.12,1.265,0.265]],0.055,10).ball(-0.12,1.265,0.265,0.028,0.055,0.055,10,8).ball(0.12,1.265,0.265,0.028,0.055,0.055,10,8);
  // the footrest
  B.wood(DARK);for(const x of [-0.19,0.19])B.rod([[x,0.3,-0.21],[x,0.17,-0.37]],0.022,6);
  B.wood(WOOD).box(-0.23,0.14,-0.46,0.23,0.18,-0.34);B.gold().box(-0.23,0.18,-0.455,0.23,0.188,-0.435);
}

/** A jar, bottle, pot or folded towel of the trade, standing at (x,y,z). */
export function shelfThing(B,R,x,y,z,s=1){
  const q=R(),c=TINTS[R()*TINTS.length|0];
  if(q<0.3){B.paint(c).turned(x,y,z,[[0.04*s,0],[0.048*s,0.015*s],[0.048*s,0.12*s],[0.016*s,0.16*s],[0.016*s,0.21*s],[0.022*s,0.21*s],[0.001,0.215*s]],9);B.gold().ball(x,y+0.225*s,z,0.016*s)}
  else if(q<0.5){B.paint(c).turned(x,y,z,[[0.035*s,0],[0.065*s,0.045*s],[0.05*s,0.1*s],[0.018*s,0.13*s],[0.024*s,0.17*s],[0.001,0.175*s]],10);B.gold().ball(x,y+0.185*s,z,0.013*s)}
  else if(q<0.72){B.paint([0.7,0.66,0.55]).turned(x,y,z,[[0.05*s,0],[0.056*s,0.01*s],[0.056*s,0.085*s],[0.045*s,0.095*s]],10);B.paint(c).turned(x,y+0.095*s,z,[[0.052*s,0],[0.052*s,0.012*s],[0.012*s,0.022*s],[0.014*s,0.036*s],[0.001,0.04*s]],10)}
  else if(q<0.9){for(let i=0;i<3;i++){B.cloth(i===1?STRIPE:LINEN).at(x,y+i*0.036*s,z,0.16*s,0.034*s,0.12*s)}}
  else{B.paint(c).turned(x,y,z,[[0.03*s,0],[0.05*s,0.04*s],[0.055*s,0.09*s],[0.035*s,0.14*s],[0.04*s,0.16*s],[0.001,0.16*s]],10);B.wood(WOOD).rod([[x,y+0.14*s,z],[x+0.02,y+0.25*s,z-0.01]],0.008*s,5)}
}
// comb, open shears, a razor and a brush lying on a shelf or table
function tools(B,x,y,z){
  B.wood([0.45,0.26,0.1]).box(x-0.07,y,z-0.012,x+0.07,y+0.012,z+0.006);for(let i=0;i<14;i++)B.box(x-0.066+i*0.0097,y,z-0.045,x-0.062+i*0.0097,y+0.008,z-0.012);
  const sx=x+0.17;B.m(MAT.WIVER,[0.55,0.6,0.68]).rod([[sx-0.075,y+0.008,z-0.045],[sx+0.03,y+0.008,z+0.01]],0.006,4).rod([[sx-0.075,y+0.008,z+0.015],[sx+0.03,y+0.008,z-0.035]],0.006,4);
  B.gold().ring(sx+0.05,y+0.008,z+0.022,0.022,0.006,10,true).ring(sx+0.05,y+0.008,z-0.048,0.022,0.006,10,true);
  const rx=x-0.19;B.paint([0.02,0.015,0.012]).box(rx-0.07,y,z-0.012,rx+0.02,y+0.016,z+0.006);B.m(MAT.WIVER,[0.7,0.74,0.8]).box(rx+0.01,y+0.004,z-0.04,rx+0.09,y+0.008,z-0.012);
}
function brushStick(B,x,y,z){B.wood(WOOD).turned(x,y,z,[[0.02,0],[0.026,0.015],[0.012,0.045],[0.022,0.075]],8);B.cloth([0.5,0.4,0.24]).turned(x,y+0.075,z,[[0.022,0],[0.036,0.04],[0.03,0.055],[0.001,0.062]],9)}
// a basin with water in it and the jug that fills it
function basin(B,x,y,z,s=1){
  B.gold().turned(x,y,z,[[0.06*s,0],[0.13*s,0.04*s],[0.15*s,0.085*s],[0.163*s,0.095*s],[0.14*s,0.09*s],[0.1*s,0.045*s]],16);
  B.paint([0.12,0.24,0.3]).k.disc(x,y+0.072*s,z,0.128*s,16);
}
function ewer(B,x,y,z,s=1){
  B.gold().turned(x,y,z,[[0.045*s,0],[0.075*s,0.06*s],[0.07*s,0.13*s],[0.028*s,0.19*s],[0.038*s,0.25*s],[0.03*s,0.248*s]],12);
  B.rod([[x+0.03*s,y+0.245*s,z],[x+0.09*s,y+0.19*s,z],[x+0.068*s,y+0.1*s,z]],0.009*s,5);
}
function hungTowel(B,x,y,z,w=0.16,len=0.42){
  B.cloth(LINEN).box(x-w/2,y-len,z-0.012,x+w/2,y,z+0.012);
  B.cloth(STRIPE).box(x-w/2-0.001,y-len+0.05,z-0.014,x+w/2+0.001,y-len+0.075,z+0.014).box(x-w/2-0.001,y-len+0.095,z-0.014,x+w/2+0.001,y-len+0.11,z+0.014);
  for(let i=0;i<6;i++)B.cloth(LINEN).box(x-w/2+0.012+i*(w-0.03)/5,y-len-0.03,z-0.004,x-w/2+0.018+i*(w-0.03)/5,y-len,z+0.004);
}

export function mirrorUnit(B,R,{glass='face',panel=null,drape=null}={}){
  const G=FIT.glass[glass],Z=FIT.back,w=G.w/2,y0=G.y-G.h/2,y1=G.y+G.h/2;
  // the still glass: dark silver, with a pale streak of the window in it
  B.m(MAT.WIVER,[0.09,0.12,0.15]).box(-w,y0,Z-0.035,w,y1,Z-0.015);
  B.m(MAT.WIVER,[0.2,0.25,0.3]).box(-w+0.07,y0+0.08,Z-0.037,-w+0.13,y1-0.16,Z-0.035).box(-w+0.16,y0+0.2,Z-0.037,-w+0.18,y1-0.08,Z-0.035);
  // a carved frame: pilasters, a sill, an arched head with a gilt crest
  B.wood(DARK).box(-w-0.1,y0-0.07,Z-0.03,w+0.1,y1+0.07,Z,'wentb');
  B.wood(WOOD);for(const s of [-1,1]){const x=s*(w+0.045);B.box(x-0.045,y0-0.05,Z-0.075,x+0.045,y1+0.05,Z);B.box(x-0.06,y1+0.02,Z-0.09,x+0.06,y1+0.07,Z);B.box(x-0.06,y0-0.07,Z-0.09,x+0.06,y0-0.02,Z)}
  B.box(-w,y1,Z-0.075,w,y1+0.055,Z);B.box(-w,y0-0.055,Z-0.075,w,y0,Z);
  const arch=[];for(let i=0;i<=16;i++){const a=Math.PI*(1-i/16);arch.push([Math.cos(a)*(w+0.05),y1+0.06+Math.sin(a)*0.15,Z-0.045])}
  B.wood(WOOD).rod(arch,0.035,8);for(let i=0;i<16;i++){const p=arch[i],q=arch[i+1];B.wood(DARK).k.quad([q[0],y1+0.055,Z-0.035],[p[0],y1+0.055,Z-0.035],[p[0],p[1],Z-0.035],[q[0],q[1],Z-0.035])}
  B.gold().ball(0,y1+0.135,Z-0.06,0.055,0.055,0.025,12,8);for(const s of [-1,1]){B.gold().rod([[s*0.07,y1+0.115,Z-0.055],[s*0.19,y1+0.13,Z-0.055],[s*0.27,y1+0.095,Z-0.055]],0.012,5);B.ball(s*(w+0.045),y1+0.1,Z-0.05,0.03,0.042,0.03,9,7)}
  B.gold();for(const s of [-1,1])B.box(s*w-0.006,y0,Z-0.082,s*w+0.006,y1,Z-0.075);B.box(-w,y1-0.006,Z-0.082,w,y1+0.006,Z-0.075).box(-w,y0-0.006,Z-0.082,w,y0+0.006,Z-0.075);
  // the marble shelf under it on two scrolled brackets, a little cabinet below
  if(glass==='face'){
    const top=0.9;marble(B).box(-0.56,top-0.045,Z-0.29,0.56,top,Z);
    for(const s of [-1,1]){B.wood(WOOD).rod([[s*0.46,top-0.3,Z-0.02],[s*0.46,top-0.17,Z-0.09],[s*0.46,top-0.06,Z-0.24]],0.026,7);B.box(s*0.46-0.03,top-0.34,Z-0.035,s*0.46+0.03,top-0.045,Z)}
    B.wood(DARK).box(-0.36,top-0.21,Z-0.21,0.36,top-0.045,Z);for(const s of [-1,1]){B.wood(WOOD).box(s*0.18-0.155,top-0.19,Z-0.22,s*0.18+0.155,top-0.065,Z-0.21);B.gold().ball(s*0.18,top-0.128,Z-0.23,0.016)}
    basin(B,0.3,top,Z-0.15,0.82);ewer(B,0.485,top,Z-0.08,0.9);tools(B,-0.05,top,Z-0.21);brushStick(B,-0.34,top,Z-0.19);
    for(const [x,z,s] of [[-0.49,-0.07,1.05],[-0.37,-0.06,0.9],[-0.25,-0.07,1],[-0.12,-0.05,0.8],[0.04,-0.06,0.95],[-0.44,-0.2,0.7]])shelfThing(B,R,x,top,Z+z,s);
    // a towel over a brass rail at one end, the razor strop at the other
    B.gold().rod([[-0.57,0.87,Z-0.04],[-0.7,0.87,Z-0.14]],0.009,5);hungTowel(B,-0.66,0.875,Z-0.11,0.13,0.4);
    B.cloth([0.16,0.07,0.025]).box(0.595,0.42,Z-0.075,0.65,0.86,Z-0.06);B.gold().ring(0.622,0.89,Z-0.065,0.028,0.007,10).ball(0.622,0.41,Z-0.068,0.022);
  }
  // a lamp on an arm at each side of the glass
  for(const s of [-1,1]){const x=s*(w+0.17),y=Math.min(1.68,y1-0.12);
    B.gold().rod([[s*(w+0.08),y-0.14,Z-0.03],[x,y-0.14,Z-0.1],[x,y-0.07,Z-0.11]],0.009,5).turned(x,y-0.08,Z-0.11,[[0.018,0],[0.05,0.03],[0.04,0.035]],10);
    B.glow([1,0.52,0.17]).turned(x,y-0.045,Z-0.11,[[0.025,0],[0.042,0.04],[0.028,0.1],[0.001,0.125]],10);
    B.gold().turned(x,y+0.075,Z-0.11,[[0.042,0],[0.012,0.03],[0.001,0.05]],10)}
  if(panel!==null){
    const P=FIT.panel,a=P.w/2,b=P.h/2,x=panel,y=P.y;
    B.wood(DARK).box(x-a-0.02,y-b-0.02,Z-0.045,x+a+0.02,y+b+0.02,Z);B.paint([0.025,0.02,0.035]).box(x-a,y-b,Z-0.055,x+a,y+b,Z-0.045);
    B.wood(WOOD);for(const s of [-1,1]){B.box(x+s*(a+0.025)-0.025,y-b-0.05,Z-0.09,x+s*(a+0.025)+0.025,y+b+0.05,Z);B.box(x-a,y+s*(b+0.025)-0.025,Z-0.09,x+a,y+s*(b+0.025)+0.025,Z)}
    B.gold();for(const s of [-1,1])for(const q of [-1,1])B.ball(x+s*(a+0.025),y+q*(b+0.025),Z-0.092,0.022,0.022,0.012,10,7);
    // a ledge under it, with what one leaves there: a comb, or a clothier's pincushion and tape
    B.wood(WOOD).box(x-a-0.04,y-b-0.085,Z-0.14,x+a+0.04,y-b-0.05,Z);
    if(drape)pinsAndTape(B,x,y-b-0.05,Z-0.09);else tools(B,x,y-b-0.05,Z-0.09);
  }
  if(drape)swag(B,drape,w,y1,Z);
}

// a clothier's glass wears cloth: a swag over its crest and a length of it falling down the side away from the slate, caught with a cord
function swag(B,c,w,y1,Z){
  const top=y1+0.23,X=w+0.14,N=28;B.cloth(c);
  const row=(u,j)=>{const x=-X+2*X*u,dip=(1-(2*u-1)**2),y=top-0.03-dip*(0.02+j*0.05)-(j===0?0:0.015*j),z=Z-0.1-0.022*(j&1)-0.012*Math.sin(u*19+j);return [x,y,z]};
  for(let j=0;j<3;j++){B.cloth(j===1?c.map(v=>v*0.7):c);for(let i=0;i<N;i++){const p=row(i/N,j),q=row((i+1)/N,j),r=row((i+1)/N,j+1),s=row(i/N,j+1);B.k.quad(p,q,r,s);B.k.quad(q,p,s,r)}}
  for(const [side,len] of [[-1,1.0],[1,0.34]]){const x0=side*(w+0.06),x1=side*(w+0.22),n=18;
    const at=(i,f)=>{const u=i/n,y=top-0.02-f*len,squeeze=1-0.45*Math.exp(-(((f-0.55)/0.16)**2));return [x0+(x1-x0)*(0.5+(u-0.5)*squeeze),y-(f>0.99?0.05*u:0),Z-0.13-0.028*Math.sin(u*TAU*3)*squeeze]};
    for(let i=0;i<n;i++)for(let j=0;j<8;j++){B.cloth(c);const p=at(i,j/8),q=at(i+1,j/8),r=at(i+1,(j+1)/8),s=at(i,(j+1)/8);B.k.quad(p,q,r,s);B.k.quad(q,p,s,r)}
    B.gold().ball((x0+x1)/2,top-0.02,Z-0.13,0.04,0.04,0.028,10,7)}
  B.gold().ring((-1)*(w+0.14),top-0.57,Z-0.13,0.052,0.012,10,true);
}
function pinsAndTape(B,x,y,z){
  B.cloth(STRIPE).ball(x-0.2,y+0.028,z,0.05,0.032,0.04,10,6);B.gold();for(let i=0;i<6;i++){const a=i*1.1;B.rod([[x-0.2,y+0.04,z],[x-0.2+Math.cos(a)*0.05,y+0.085,z+Math.sin(a)*0.035]],0.0025,3)}
  B.cloth([0.75,0.62,0.25]);for(let i=0;i<3;i++)B.ring(x+0.04,y+0.006+i*0.008,z,0.045-i*0.006,0.006,12,true);B.rod([[x+0.085,y+0.008,z],[x+0.19,y+0.008,z-0.03],[x+0.27,y+0.008,z+0.01]],0.006,4);
}

export function washStand(B,R){
  B.wood(WOOD);for(const x of [-0.24,0.24])for(const z of [-0.14,0.14])B.turned(x,0,z,[[0.018,0],[0.032,0.04],[0.018,0.3],[0.028,0.55],[0.022,0.78]],8);
  B.wood(DARK).box(-0.27,0.24,-0.16,0.27,0.27,0.16);marble(B).box(-0.3,0.78,-0.19,0.3,0.815,0.19);
  basin(B,-0.06,0.815,0,1.05);ewer(B,0.19,0.815,0.04,1.1);shelfThing(B,R,0.2,0.815,-0.1,0.9);
  B.wood(WOOD).turned(0,0.27,0,[[0.1,0],[0.14,0.16],[0.125,0.17]],12);
  B.gold().rod([[0.31,0.72,-0.13],[0.31,0.72,0.13]],0.01,5);B.cloth(LINEN).box(0.3,0.3,-0.11,0.33,0.73,0.11);B.cloth(STRIPE).box(0.298,0.36,-0.112,0.332,0.39,0.112);
}
export function towelRail(B){
  B.wood(WOOD);for(const x of [-0.42,0.42]){B.box(x-0.022,0,-0.02,x+0.022,1.3,0.02);B.box(x-0.035,0,-0.17,x+0.035,0.045,0.17)}
  for(const [y,z] of [[1.28,0],[0.82,-0.06]]){B.wood(WOOD).rod([[-0.42,y,z],[0.42,y,z]],0.02,7);for(const x of [-0.26,0,0.26])hungTowel(B,x,y+0.012,z-0.015,0.2,0.38+((x*7+y*3)%1+1)%1*0.06)}
}
/** What has come off people's heads today, within r of the middle. */
export function hairClippings(B,R,r=0.6){
  for(let c=0;c<14;c++){const a=R()*TAU,d=Math.sqrt(R())*r,cx=Math.cos(a)*d,cz=Math.sin(a)*d,col=HAIRS[R()*HAIRS.length|0],n=6+R()*9|0;B.cloth(col,0.8);
    for(let i=0;i<n;i++){const x=cx+(R()-0.5)*0.17,z=cz+(R()-0.5)*0.17,t=R()*TAU,l=0.018+R()*0.035,u=Math.cos(t)*l,v=Math.sin(t)*l,y=0.004+R()*0.004;
      B.k.tri([x-u,y,z-v],[x+v*0.22,y+0.001,z-u*0.22],[x+u,y,z+v]);B.k.tri([x-u,y,z-v],[x+u,y,z+v],[x-v*0.22,y+0.001,z+u*0.22])}}
}
/** The red and white striped staff over a barber's door, its foot at y 0, out from a wall at z=+0.2. */
export function barberPole(B){
  const h=1.25,r=0.075;
  B.paint([0.82,0.79,0.7]).cyl(0,0,0,r,r,h,16,false);
  for(const [turn,col,thick] of [[0,[0.55,0.025,0.02],0.03],[Math.PI,[0.035,0.08,0.3],0.014]]){const pts=[];for(let i=0;i<=72;i++){const t=i/72,a=turn+t*TAU*3.2;pts.push([Math.cos(a)*r,t*(h-0.06)+0.03,Math.sin(a)*r])}
    B.paint(col);B.k.tube(pts,thick,{seg:6,caps:true})}
  B.gold().turned(0,-0.13,0,[[0.001,0],[0.045,0.04],[0.02,0.08],[0.105,0.12],[0.095,0.155]],14);
  B.turned(0,h-0.02,0,[[0.095,0],[0.11,0.04],[0.04,0.08]],14);B.ball(0,h+0.13,0,0.075,0.075,0.075,14,10);B.ball(0,h+0.22,0,0.022);
  B.iron();for(const y of [0.12,h-0.14]){B.rod([[0,y,0],[0,y,0.2]],0.016,5);B.ring(0,y,0,r+0.035,0.009,14,true)}
}
/** The barber's picture for a hanging sign, facing -z, centered, s across. */
export function combAndShears(B,s){
  const Z=-0.02*s,dark=[0.045,0.03,0.02];
  // the comb along the foot
  B.paint(dark).box(-0.42*s,-0.28*s,Z-0.02,0.42*s,-0.19*s,Z+0.02);for(let i=0;i<17;i++)B.box((-0.41+i*0.049)*s,-0.43*s,Z-0.015,(-0.388+i*0.049)*s,-0.27*s,Z+0.015);
  // the shears, open, over it
  B.m(MAT.WIVER,[0.28,0.32,0.4]);for(const q of [-1,1]){B.rod([[q*0.34*s,0.44*s,Z],[q*0.02*s,0.12*s,Z],[-q*0.13*s,-0.01*s,Z]],0.034*s,6)}
  B.paint([0.55,0.03,0.02]);for(const q of [-1,1])B.ring(-q*0.21*s,-0.055*s,Z,0.085*s,0.026*s,14);
  B.paint(dark).ball(0,0.1*s,Z-0.04*s,0.03*s);
}
