// Aritor's shops and taverns, built by hand from the floor plan of src/aritor/stores.js, in the city's mesh format (aritor-kit.js).
//   storeGround(kit,store)            the whole ground floor: front with its openings and sign, walls, floor, ceiling, what stands outside.
//                                     World coordinates, so call it with the kit's transform at identity (houses.js merges it into the chunk).
//   yield* storeFurniture(kit,store)  counter, shelves, goods, hearth, tables, lamps: streamed near the player (aritor/interiors.js)
//   tradeSign(kit,trade,size)         the picture on a shop's sign, facing -z, centered
// Indoor faces carry mt.w = 2*room + shade: material.js lights them by their own room's lamps and keeps the street's light off them.
import {Kit,MAT,catalogMesh} from './aritor-kit.js';
import {storePlan,storeTop,roomId,WALL_T,TRADES} from '../aritor/stores.js';
import {lotLook} from '../aritor/material.js';
import {PALETTE} from '../aritor/config.js';
import {mulberry32} from '../lib/rng.js';
import {signFace,signRect,TAVERNS} from '../aritor/signs.js';
import {helmet} from './aritor-props.js';
import {thing} from './aritor-housewares.js';
import {FIT,barberChair,mirrorUnit,washStand,towelRail,hairClippings,barberPole,shelfThing,combAndShears} from './aritor-barber.js';
import {clamp,TAU,lerp} from '../lib/math.js';

const T=WALL_T;
export const WOODS=[[0.20,0.11,0.05],[0.30,0.18,0.08],[0.12,0.065,0.032],[0.38,0.25,0.12],[0.22,0.09,0.04]];
const WASH=[[0.66,0.56,0.40],[0.62,0.44,0.25],[0.45,0.52,0.36],[0.60,0.38,0.30],[0.42,0.48,0.56],[0.72,0.66,0.54],[0.55,0.30,0.16]];
export const IRON=[0.035,0.033,0.032],TRIM=[0.62,0.55,0.42],CREAM=[0.62,0.54,0.39],RED=[0.27,0.060,0.040],BLUE=[0.060,0.105,0.185],GOLD=[0.43,0.26,0.070],GREEN=[0.105,0.145,0.060],PURPLE=[0.135,0.065,0.085],CLAY=[0.45,0.17,0.07],BREAD=[0.55,0.28,0.07],PALE=[0.6,0.62,0.66],BLACK=[0.012,0.01,0.009];
const CLOTHS=[RED,BLUE,GOLD,GREEN,PURPLE,CREAM,[0.30,0.12,0.055],[0.20,0.15,0.09]];
// each trade's own: the paint of its front, its awning, whether the openings are arched
const TRADE={
  baker:{paint:[0.45,0.22,0.05],awn:GOLD,arch:1},butcher:{paint:[0.30,0.03,0.025],awn:RED},fish:{paint:[0.05,0.16,0.24],awn:[0.08,0.24,0.36]},
  cloth:{paint:[0.16,0.04,0.18],awn:PURPLE},potter:{paint:[0.40,0.13,0.05],awn:[0.45,0.18,0.07],arch:1},books:{paint:[0.035,0.10,0.07],awn:null,arch:1},
  smith:{paint:[0.045,0.04,0.04],awn:null},lanterns:{paint:[0.28,0.05,0.03],awn:null,arch:1},apothecary:{paint:[0.05,0.20,0.14],awn:GREEN,arch:1},
  wine:{paint:[0.20,0.025,0.08],awn:[0.28,0.03,0.10],arch:1},jewels:{paint:[0.04,0.07,0.26],awn:BLUE,arch:1},armor:{paint:[0.14,0.15,0.17],awn:null},
  rope:{paint:[0.25,0.17,0.07],awn:[0.50,0.40,0.22]},secondhand:{paint:[0.18,0.14,0.09],awn:[0.20,0.26,0.20]},flowers:{paint:[0.14,0.26,0.08],awn:[0.60,0.22,0.30]},
  general:{paint:[0.08,0.13,0.07],awn:[0.34,0.30,0.12]},
  barber:{paint:[0.035,0.14,0.17],awn:[0.42,0.04,0.035],arch:1},
  tavern:{paint:[0.16,0.07,0.03],awn:null},
};

// ---- a small brush: materials for inside and out, and the few shapes everything is made of ----
export function brush(k,s,indoor){
  const room=roomId(s),seed=s.seed;
  const B={k,room,seed,indoor,shade:0.6};
  B.m=(id,color,y=0,ao=B.shade)=>{k.mat(id,{color,y,seed,ao:B.indoor?2*room+clamp(ao,0.05,0.99):Math.min(1,ao+0.35)});return B};
  B.paint=(c,ao)=>B.m(MAT.PAINT,c,0,ao);B.wood=(c=WOODS[0],ao)=>B.m(MAT.TIMBER,c,0,ao);B.cloth=(c,ao)=>B.m(MAT.CLOTH,c,0,ao);
  B.iron=()=>B.m(MAT.PAINT,IRON);B.glow=(c=[1,0.16,0.07])=>B.m(MAT.FADDRAS,c,0,0.9);B.gold=()=>B.m(MAT.GADINIUM,PALETTE.gadinium);
  B.box=(x0,y0,z0,x1,y1,z1,f)=>{k.box(x0,y0,z0,x1,y1,z1,f?{faces:f}:undefined);return B};
  B.at=(x,y,z,w,h,d,f)=>B.box(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,f);   // standing on y
  B.ball=(x,y,z,rx,ry=rx,rz=rx,seg=6,rings=4)=>{const m=Math.max(rx,ry,rz);if(B.fine&&m>0.035){seg=Math.max(seg,m>0.09?10:8);rings=Math.max(rings,m>0.09?6:5)}k.sphere(x,y,z,rx,ry,rz,{seg,rings});return B};
  B.cyl=(x,y,z,r0,r1,h,seg=8,caps=true)=>{k.cyl(x,y,z,r0,r1,h,seg,{caps});return B};
  B.turned=(x,y,z,prof,seg=8)=>{const m=Math.max(...prof.map(p=>p[0]));if(seg>6&&m>(B.fine?0.05:0.11))seg=Math.max(seg,m>0.09?(B.fine?14:11):(B.fine?11:9));k.lathe(prof,seg,{x,y,z});return B};
  B.rod=(pts,r,seg=3)=>{k.tube(pts,r,{seg,caps:false});return B};
  B.ring=(x,y,z,R,r,n=12,flat=false)=>{const p=[];for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a)*R,d=Math.sin(a)*R;p.push(flat?[x+c,y,z+d]:[x+c,y+d,z])}return B.rod(p,r)};
  return B;
}

// ---- goods: one thing of a trade, standing at (x,y,z), about s across ----
export function ware(B,trade,R,x,y,z,s=1){
  const pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R(),n=R();
  switch(trade){
    case 'baker':B.paint(pick([BREAD,[0.62,0.36,0.10],[0.36,0.16,0.04]]));
      if(n<0.4)B.ball(x,y+0.058*s,z,0.11*s,0.065*s,0.078*s);else if(n<0.65){B.ring(x,y+0.04*s,z,0.09*s,0.035*s,9,true)}else if(n<0.85)B.rod([[x-0.19*s,y+0.05*s,z-0.02*s],[x+0.19*s,y+0.05*s,z+0.03*s]],0.05*s,6);   // a long loaf, lying
      else{B.ball(x,y+0.05*s,z,0.12*s,0.06*s,0.12*s);B.ball(x+0.04*s,y+0.12*s,z,0.08*s,0.05*s,0.08*s)}break;
    case 'butcher':if(n<0.5){B.paint([0.23,0.07,0.05]).ball(x,y+0.09*s,z,0.15*s,0.1*s,0.11*s);B.paint(CREAM).rod([[x+0.12*s,y+0.1*s,z],[x+0.25*s,y+0.15*s,z]],0.025*s)}
      else{B.paint([0.30,0.05,0.04]);for(let i=0;i<3;i++)B.ring(x,y+0.04*s+i*0.02,z,0.1*s-i*0.02,0.03*s,6,true)}break;
    case 'fish':B.m(MAT.WIVER,pick([[0.30,0.42,0.52],[0.45,0.50,0.52],[0.42,0.30,0.24]]));B.ball(x,y+0.045*s,z,0.17*s,0.05*s,0.065*s);
      k3(B,[x+0.15*s,y+0.045*s,z],[x+0.26*s,y+0.045*s,z-0.07*s],[x+0.26*s,y+0.045*s,z+0.07*s]);break;
    case 'cloth':B.cloth(pick(CLOTHS));if(n<0.7){B.k.tube([[x-0.2*s,y+0.07*s,z],[x+0.2*s,y+0.07*s,z]],0.07*s,{seg:6})}else{for(let i=0;i<3;i++){B.cloth(pick(CLOTHS)).at(x,y+i*0.06*s,z,0.34*s,0.055*s,0.24*s)}}break;
    case 'potter':case 'wine':{const c=trade==='wine'?pick([[0.03,0.09,0.04],[0.12,0.015,0.03],CLAY]):pick([CLAY,[0.30,0.09,0.04],[0.08,0.18,0.24],CREAM,[0.20,0.26,0.10]]),h=ra(0.2,0.42)*s,r=ra(0.07,0.12)*s;B.paint(c);
      if(trade==='wine')B.turned(x,y,z,[[0.06*s,0],[0.075*s,0.02*s],[0.075*s,0.2*s],[0.025*s,0.27*s],[0.025*s,0.36*s],[0.032*s,0.36*s],[0.001,0.37*s]],6);
      else if(n<0.75)B.turned(x,y,z,[[r*0.6,0],[r,h*0.45],[r*0.45,h*0.85],[r*0.6,h],[r*0.5,h]],7);else B.turned(x,y,z,[[r*0.5,0],[r*1.4,h*0.3],[r*1.25,h*0.28]],9);break}
    case 'books':if(n<0.65){let q=x-0.17*s;for(let i=0;i<5&&q<x+0.17*s;i++){const w=ra(0.035,0.07)*s;B.paint(pick([RED,BLUE,GREEN,PURPLE,CREAM,[0.2,0.1,0.04]])).box(q,y,z-0.1*s,q+w-0.006,y+ra(0.22,0.33)*s,z+0.1*s);q+=w}}
      else if(n<0.85){for(let i=0;i<3;i++)B.paint(pick([RED,BLUE,GREEN])).at(x,y+i*0.05*s,z,0.24*s,0.048*s,0.18*s)}else B.paint(CREAM).k.tube([[x-0.12*s,y+0.03,z],[x+0.12*s,y+0.03,z]],0.03*s,{seg:5});break;
    case 'smith':B.iron();if(n<0.4){B.rod([[x,y,z],[x,y+0.4*s,z]],0.018*s);B.at(x,y+0.4*s,z,0.16*s,0.07*s,0.07*s)}else if(n<0.7)B.ring(x,y+0.1*s,z,0.09*s,0.022*s,10);else{B.at(x,y,z,0.22*s,0.06*s,0.12*s);B.m(MAT.WIVER,[0.20,0.22,0.26]).at(x,y+0.06*s,z,0.2*s,0.04*s,0.05*s)}break;
    case 'lanterns':{B.gold().at(x,y,z,0.16*s,0.025*s,0.16*s);B.glow(n<0.7?[1,0.16,0.07]:[1,0.45,0.12]).at(x,y+0.025*s,z,0.11*s,0.17*s,0.11*s);B.gold().turned(x,y+0.195*s,z,[[0.11*s,0],[0.01,0.09*s]],4);break}
    case 'apothecary':if(n<0.75){B.paint(pick([[0.11,0.23,0.16],[0.34,0.22,0.07],[0.09,0.13,0.24],[0.19,0.09,0.14],CREAM]));B.turned(x,y,z,[[0.07*s,0],[0.085*s,0.05*s],[0.085*s,0.16*s],[0.04*s,0.2*s],[0.045*s,0.24*s],[0.001,0.25*s]],7)}
      else B.m(MAT.LEAVES,[0.10,0.14,0.04]).ball(x,y+0.08*s,z,0.11*s,0.09*s,0.1*s,6,3);break;
    case 'jewels':B.cloth(PURPLE).at(x,y,z,0.2*s,0.04*s,0.16*s);if(n<0.5)B.gold().ring(x,y+0.1*s,z,0.05*s,0.012*s,10);else{B.m(MAT.FADDRAS,pick([[0.8,0.05,0.05],[0.05,0.3,0.9],[0.05,0.7,0.2],[0.6,0.1,0.8]]),-0.6).turned(x,y+0.04*s,z,[[0.001,0],[0.055*s,0.06*s],[0.035*s,0.09*s],[0.001,0.095*s]],6)}break;
    case 'armor':if(n<0.55){B.m(MAT.WIVER,PALE);helmet(B.k,x,y,z,s*1.05,{metal:pick([[0.42,0.46,0.54],[0.50,0.42,0.28],[0.24,0.26,0.30]]),crest:pick([RED,BLUE,CREAM])})}
      else{B.paint(pick([RED,BLUE,GREEN])).ball(x,y+0.2*s,z,0.17*s,0.2*s,0.03*s,8,4);B.gold().ball(x,y+0.2*s,z-0.035*s,0.045*s,0.045*s,0.03*s)}break;
    case 'rope':B.cloth(pick([[0.45,0.32,0.13],[0.30,0.20,0.09],[0.55,0.45,0.25]]));for(let i=0;i<3;i++)B.ring(x,y+0.025*s+i*0.045*s,z,(0.14-i*0.01)*s,0.026*s,7,true);break;
    case 'barber':shelfThing(B,R,x,y,z,s*1.15);break;
    case 'flowers':{B.paint(CLAY).turned(x,y,z,[[0.06*s,0],[0.1*s,0.16*s],[0.085*s,0.16*s]],5);B.m(MAT.LEAVES,[0.06,0.16,0.03]).ball(x,y+0.23*s,z,0.11*s,0.09*s,0.11*s,5,3);
      const c=pick([[0.65,0.03,0.05],[0.75,0.30,0.40],[0.80,0.55,0.05],[0.70,0.68,0.60],[0.35,0.08,0.5]]);B.paint(c);for(let i=0;i<4;i++)B.ball(x+ra(-0.11,0.11)*s,y+ra(0.27,0.38)*s,z+ra(-0.09,0.09)*s,0.042*s,0.035*s,0.042*s,4,3);break}
    case 'general':ware(B,['potter','lanterns','smith','rope','cloth','apothecary'][R()*6|0],R,x,y,z,s*ra(0.8,1.1));break;
    default:   // secondhand: a bit of everything
      ware(B,['potter','books','lanterns','smith','armor','cloth'][R()*6|0],R,x,y,z,s*ra(0.7,1.1));
  }
}
function k3(B,a,b,c){B.k.tri(a,b,c);B.k.tri(a,c,b)}
function row(B,trade,R,x0,x1,y,z,step=0.34,s=1){for(let x=x0+step/2;x<x1-step*0.3;x+=step*(0.85+R()*0.4))ware(B,trade,R,x,y,z+(R()-0.5)*0.06,s)}
export function tankard(B,x,y,z){B.wood(WOODS[3]).cyl(x,y,z,0.055,0.06,0.15,7);B.iron().ring(x+0.075,y+0.08,z,0.035,0.009,7);B.paint(CREAM).ball(x,y+0.155,z,0.052,0.025,0.052,6,3)}
export function barrel(B,x,y,z,r=0.36,h=0.9){B.wood(WOODS[1]).turned(x,y,z,[[r*0.8,0],[r,h*0.33],[r*1.02,h*0.55],[r*0.8,h]],9);B.k.disc(x,y+h-0.02,z,r*0.8,9);B.iron();for(const q of [0.18,0.78])B.cyl(x,y+h*q,z,r*0.99,r*0.99,0.045,9,false)}

// ---- the pictures on signs: drawn facing -z, centered at the origin, s across ----
export function tradeSign(k,trade,s=1,B=brush(k,{seed:0.3,x:0,z:0},false)){
  const R=mulberry32(5),tri=(a,b,c)=>k3(B,a,b,c),Z=-0.02*s;
  switch(trade){
    case 'baker':{B.paint([0.75,0.40,0.08]);const P=[];for(let i=0;i<=26;i++){const a=i/26*TAU*1+Math.PI/2;P.push([Math.sin(a*1)*0.42*s*(1),Math.cos(a)*0.3*s+Math.abs(Math.sin(a))*0.07*s,Z])}B.rod(P,0.085*s,6);B.rod([[-0.28*s,-0.18*s,Z],[0.1*s,0.2*s,Z-0.04*s]],0.07*s,6);B.rod([[0.28*s,-0.18*s,Z],[-0.1*s,0.2*s,Z-0.04*s]],0.07*s,6);break}
    case 'butcher':B.paint([0.62,0.12,0.09]).ball(-0.08*s,0,Z,0.34*s,0.26*s,0.07*s,12,8);B.paint([0.8,0.55,0.45]).ball(-0.08*s,0,Z-0.05*s,0.15*s,0.11*s,0.03*s);B.paint(CREAM).rod([[0.2*s,0.08*s,Z],[0.42*s,0.2*s,Z]],0.06*s,6);B.ball(0.45*s,0.25*s,Z,0.08*s).ball(0.48*s,0.17*s,Z,0.08*s);break;
    case 'fish':B.m(MAT.WIVER,[0.55,0.75,0.9]).ball(-0.08*s,0,Z,0.36*s,0.2*s,0.06*s,12,8);tri([0.22*s,0,Z],[0.5*s,0.22*s,Z],[0.5*s,-0.22*s,Z]);tri([-0.12*s,0.17*s,Z],[0.1*s,0.34*s,Z],[0.14*s,0.14*s,Z]);B.paint(BLACK).ball(-0.28*s,0.05*s,Z-0.06*s,0.045*s);break;
    case 'cloth':for(const [x,y,c] of [[-0.2,-0.17,RED],[0.2,-0.17,BLUE],[0,0.17,GOLD]]){B.cloth(c).k.tube([[x*s,y*s,0.03*s],[x*s,y*s,-0.1*s]],0.18*s,{seg:12});B.paint(CREAM).ring(x*s,y*s,-0.105*s,0.09*s,0.018*s)}break;
    case 'potter':B.paint([0.68,0.26,0.09]).turned(0,-0.42*s,Z,[[0.14*s,0],[0.33*s,0.28*s],[0.27*s,0.5*s],[0.12*s,0.62*s],[0.13*s,0.76*s],[0.19*s,0.82*s],[0.001,0.82*s]],12);B.rod([[0.14*s,0.3*s,Z],[0.4*s,0.24*s,Z],[0.41*s,0.02*s,Z],[0.3*s,-0.06*s,Z]],0.045*s,6);B.paint(CREAM).cyl(0,-0.13*s,Z,0.33*s,0.32*s,0.07*s,12,false);break;
    case 'books':B.paint(RED);for(const q of [-1,1]){tri([0,-0.28*s,Z],[q*0.48*s,-0.16*s,Z],[q*0.48*s,0.32*s,Z]);tri([0,-0.28*s,Z],[q*0.48*s,0.32*s,Z],[0,0.2*s,Z])}
      B.paint([0.82,0.76,0.6]);for(const q of [-1,1]){tri([0,-0.2*s,Z-0.03],[q*0.42*s,-0.1*s,Z-0.03],[q*0.42*s,0.3*s,Z-0.03]);tri([0,-0.2*s,Z-0.03],[q*0.42*s,0.3*s,Z-0.03],[0,0.2*s,Z-0.03])}B.paint(IRON).rod([[0,-0.22*s,Z-0.05],[0,0.2*s,Z-0.05]],0.015*s);break;
    case 'smith':B.m(MAT.WIVER,[0.55,0.6,0.68]).box(-0.2*s,0.05*s,-0.09*s,0.42*s,0.27*s,0.03*s);tri([-0.2*s,0.27*s,-0.09*s],[-0.48*s,0.22*s,-0.04*s],[-0.2*s,0.08*s,-0.09*s]);B.box(-0.07*s,-0.2*s,-0.07*s,0.22*s,0.05*s,0.02*s).box(-0.25*s,-0.36*s,-0.09*s,0.4*s,-0.2*s,0.03*s);break;
    case 'lanterns':B.gold().box(-0.26*s,-0.34*s,-0.1*s,0.26*s,-0.27*s,0.05*s);B.glow([1,0.3,0.1]).box(-0.19*s,-0.27*s,-0.08*s,0.19*s,0.2*s,0.03*s);B.gold();for(const x of [-0.19,0,0.19])B.box((x-0.02)*s,-0.27*s,-0.1*s,(x+0.02)*s,0.2*s,-0.07*s);tri([-0.32*s,0.2*s,-0.09*s],[0.32*s,0.2*s,-0.09*s],[0,0.42*s,-0.05*s]);B.ring(0,0.47*s,-0.05*s,0.06*s,0.015*s);break;
    case 'apothecary':B.paint([0.10,0.55,0.32]).turned(0,-0.36*s,Z,[[0.18*s,0],[0.12*s,0.09*s],[0.33*s,0.3*s],[0.39*s,0.48*s],[0.34*s,0.48*s],[0.001,0.4*s]],12);B.paint(CREAM).rod([[0.02*s,0.02*s,Z],[0.3*s,0.4*s,Z]],0.06*s,7);B.ball(0.32*s,0.43*s,Z,0.095*s);break;
    case 'wine':B.paint([0.30,0.05,0.42]);for(const [x,y] of [[-0.18,0.1],[0,0.1],[0.18,0.1],[-0.09,-0.06],[0.09,-0.06],[0,-0.22]])B.ball(x*s,y*s,Z,0.11*s,0.11*s,0.09*s);B.paint([0.12,0.42,0.08]);tri([0,0.2*s,Z],[0.34*s,0.42*s,Z],[0.06*s,0.44*s,Z]);tri([0,0.2*s,Z],[-0.28*s,0.34*s,Z],[-0.02*s,0.42*s,Z]);break;
    case 'jewels':B.m(MAT.FADDRAS,[0.15,0.55,1.0],-1.6).turned(0,-0.1*s,Z,[[0.001,-0.32*s],[0.34*s,0.12*s],[0.2*s,0.3*s],[0.001,0.31*s]],6);B.gold().ring(0,-0.22*s,Z-0.02,0.2*s,0.035*s,16);break;
    case 'armor':B.paint([0.55,0.04,0.04]);{const P=[[-0.36,0.34],[0.36,0.34],[0.34,-0.02],[0,-0.44],[-0.34,-0.02]].map(([x,y])=>[x*s,y*s,Z-0.02]);for(let i=1;i<4;i++)tri(P[0],P[i],P[i+1]);B.gold().rod([...P,P[0]],0.04*s,5);B.box(-0.045*s,-0.3*s,Z-0.05,0.045*s,0.32*s,Z-0.02).box(-0.32*s,0.04*s,Z-0.05,0.32*s,0.12*s,Z-0.02)}break;
    case 'rope':B.cloth([0.62,0.45,0.18]);for(const r of [0.38,0.27,0.16])B.ring(0,0,Z,r*s,0.055*s,20);B.rod([[0.38*s,0,Z],[0.42*s,-0.25*s,Z],[0.28*s,-0.45*s,Z]],0.055*s,5);break;
    case 'secondhand':B.wood([0.62,0.40,0.16],0.9);for(const x of [-0.22,0.18])B.box(x*s,-0.42*s,-0.07*s,(x+0.055)*s,x<0?0.44*s:-0.03*s,0);B.box(-0.22*s,-0.08*s,-0.09*s,0.3*s,0,0.01);for(const y of [0.16,0.34])B.box(-0.18*s,y*s,-0.06*s,-0.02*s,(y+0.07)*s,-0.01);B.paint([0.1,0.35,0.45]).turned(0.12*s,0,Z,[[0.08*s,0],[0.14*s,0.14*s],[0.06*s,0.26*s],[0.08*s,0.3*s]],9);break;
    case 'barber':combAndShears(B,s);break;
    // a sack tied at the neck, with a jar and a lantern before it
    case 'general':B.cloth([0.66,0.52,0.30]).ball(-0.08*s,-0.12*s,Z,0.29*s,0.31*s,0.08*s,12,7);B.ball(-0.08*s,0.25*s,Z,0.13*s,0.09*s,0.06*s,9,5);B.cloth([0.34,0.20,0.08]).ring(-0.08*s,0.17*s,Z-0.02*s,0.09*s,0.03*s,10,true);
      B.gold().box(0.17*s,-0.42*s,-0.1*s,0.41*s,-0.37*s,-0.02*s);B.glow([1,0.3,0.1]).box(0.2*s,-0.37*s,-0.09*s,0.38*s,-0.1*s,-0.03*s);B.gold();tri([0.15*s,-0.1*s,Z-0.05*s],[0.43*s,-0.1*s,Z-0.05*s],[0.29*s,0.04*s,Z-0.03*s]);break;
    case 'flowers':B.paint([0.85,0.20,0.34]);for(let i=0;i<6;i++){const a=i/6*TAU;B.ball(Math.cos(a)*0.22*s,0.08*s+Math.sin(a)*0.22*s,Z,0.15*s,0.15*s,0.05*s)}B.paint([0.9,0.62,0.05]).ball(0,0.08*s,Z-0.05*s,0.12*s);B.paint([0.10,0.40,0.08]).rod([[0,-0.2*s,Z],[0.04*s,-0.48*s,Z]],0.04*s);tri([0.02*s,-0.38*s,Z],[0.3*s,-0.3*s,Z],[0.18*s,-0.44*s,Z]);break;
    default:B.wood([0.55,0.32,0.11],0.95).cyl(-0.05*s,-0.36*s,Z,0.24*s,0.27*s,0.6*s,11);B.iron();for(const y of [-0.26,0.12])B.cyl(-0.05*s,y*s,Z,0.268*s,0.272*s,0.05*s,11,false);B.wood([0.55,0.32,0.11]).ring(0.27*s,-0.06*s,Z,0.15*s,0.042*s,12);B.paint([0.85,0.80,0.68]);for(const [x,y,r] of [[-0.2,0.27,0.11],[-0.03,0.31,0.13],[0.13,0.26,0.1]])B.ball(x*s,y*s,Z,r*s,r*s*0.8,r*s);
  }
}

// ---- the ground floor ----
export function storeGround(k,store){
  const P=storePlan(store),{hw,hd,ix,iz,H,doorX,doorW,windows,sill,head,tav}=P,s=store,trade=tav?'tavern':s.trade,look=TRADE[trade]||TRADE.tavern;
  const R=mulberry32(((s.seed*4294967296)>>>0)^0x9107),pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R();
  const lot=lotLook(s.style,s.seed,s.look??s.district),f=s.floorY-s.y,top=storeTop(s)-s.y,base=Math.min(-0.8,(s.foot??s.y)-s.y);   // (look: the quarter a house in the village takes its colors from)
  const out=brush(k,s,false),inn=brush(k,s,true);
  const wallC=lot.wall.color,plaster=()=>k.mat(lot.wall.id,{color:wallC,seed:s.seed}),stone=(q=1)=>k.mat(s.style===2?MAT.MARBLE:MAT.STONE,{color:(s.style===2?PALETTE.marble[2]:TRIM).map(v=>v*q),seed:s.seed});
  k.win(null);k.push({x:s.x,y:s.y,z:s.z,yaw:s.yaw});
  // outer sides and back
  plaster();k.wall(-hw,hd,hw,hd,base,top,0,base);k.wall(hw,hd,hw,-hd,base,top,0,base);k.wall(-hw,-hd,-hw,hd,base,top,0,base);
  // the front, in upright strips: what is wall in each
  const dh=f+Math.min(2.5,H-0.55),ws=f+sill,wh=f+head,holes=[{a:doorX-doorW/2,b:doorX+doorW/2,y0:f,y1:dh,door:true},...windows.map(([a,b])=>({a,b,y0:ws,y1:wh}))].sort((p,q)=>p.a-q.a);
  const cuts=[-hw,...holes.flatMap(h=>[h.a,h.b]),hw],fronts=P.rooms.filter(r=>r.z0<=-iz+0.01);
  const wash=pick(WASH),wains=pick(WOODS),frontShade=0.62;
  const face=(a,b,y0,y1)=>{if(b-a<0.01||y1-y0<0.01)return;plaster();k.wall(b,-hd,a,-hd,y0,y1,0,y0);
    for(const r of fronts){const p=clamp(a,r.x0,r.x1),q=clamp(b,r.x0,r.x1);if(q-p>0.01&&Math.min(y1,top)-Math.max(y0,f)>0.01){inn.m(MAT.PLASTER,wash,0,frontShade);k.wall(p,-hd+T,q,-hd+T,Math.max(y0,f),y1)}}};
  for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1],h=holes.find(o=>o.a<=a+1e-4&&o.b>=b-1e-4);
    const up=Math.min(top,f+H);if(!h)face(a,b,base,up);else{if(!h.door)face(a,b,base,h.y0);face(a,b,h.y1,up)}}
  // where the ground floor is a tall one, windows over it
  if(top-f-H>0.05){plaster();k.win({bay:lot.bay,floor:3.3,wall:13.2,kind:lot.kind});k.wall(hw,-hd,-hw,-hd,f+H,top,0,3.3+0.4);k.win(null)}
  // reveals, frames, arches
  const arched=!!look.arch,paint=look.paint,frameW=arched?0.13:0.15;
  for(const h of holes){
    const {a,b,y0,y1}=h,m=(a+b)/2,w=b-a;
    stone(0.9);k.quad([a,y0,-hd],[a,y0,-hd+T],[a,y1,-hd+T],[a,y1,-hd]);k.quad([b,y0,-hd+T],[b,y0,-hd],[b,y1,-hd],[b,y1,-hd+T]);k.quad([a,y1,-hd],[a,y1,-hd+T],[b,y1,-hd+T],[b,y1,-hd]);
    if(!h.door){
      // the counter ledge at the sill
      out.wood(WOODS[1],0.9).box(a-0.1,y0-0.07,-hd-0.14,b+0.1,y0,-hd+T+0.05);
      for(const x of [a+0.12,b-0.12])out.rod([[x,y0-0.45,-hd-0.01],[x,y0-0.08,-hd-0.12]],0.03);
      if(tav){out.wood(paint,0.9);const n=Math.max(1,Math.round(w/0.55));for(let j=1;j<n;j++)out.box(a+w*j/n-0.025,y0,-hd+0.08,a+w*j/n+0.025,y1,-hd+0.14);out.box(a,y0+(y1-y0)*0.62,-hd+0.085,b,y0+(y1-y0)*0.62+0.05,-hd+0.135)}
    }
    if(arched){
      // the head of the opening rounded off, with a ring of stones
      const rise=Math.min(w*0.3,0.55),spr=y1-rise,curve=[];for(let j=0;j<=10;j++){const q=Math.PI*(1-j/10);curve.push([m+Math.cos(q)*w/2,spr+Math.sin(q)*rise])}
      plaster();for(let j=0;j<10;j++){const p=curve[j],q=curve[j+1];for(const z of [-hd+0.003,-hd+T-0.003]){const A=[p[0],p[1],z],Bq=[q[0],q[1],z],C=[q[0],y1,z],D=[p[0],y1,z];if(z<-hd+0.1)k.quad(Bq,A,D,C);else{inn.m(MAT.PLASTER,wash,0,frontShade);k.quad(A,Bq,C,D);plaster()}}
        k.quad([p[0],p[1],-hd],[q[0],q[1],-hd],[q[0],q[1],-hd+T],[p[0],p[1],-hd+T])}
      stone(1.05);k.tube(curve.map(p=>[p[0],p[1],-hd-0.02]),0.085,{seg:6,caps:false});
      for(const x of [a,b]){k.box(x-0.09,y0,-hd-0.07,x+0.09,spr,-hd+0.02);k.box(x-0.13,spr-0.12,-hd-0.1,x+0.13,spr+0.02,-hd+0.02)}
      out.paint(paint,0.9).box(m-0.08,y1-0.08,-hd-0.12,m+0.08,y1+0.14,-hd);
    }else{
      out.wood(paint,0.95);for(const x of [a,b])out.box(x-frameW/2,y0,-hd-0.07,x+frameW/2,y1+0.02,-hd+0.02);out.box(a-0.22,y1,-hd-0.1,b+0.22,y1+0.16,-hd+0.02);
      for(const [x,d] of [[a,1],[b,-1]])out.rod([[x,y1-0.38,-hd-0.045],[x+d*0.36,y1-0.01,-hd-0.045]],0.035);
    }
    if(h.door){   // the doorstep and the door standing open inward, flat to the wall
      stone(0.85);k.box(a-0.12,base,-hd-0.34,b+0.12,f,-hd+0.02);k.box(a-0.28,base,-hd-0.62,b+0.28,f-0.17,-hd-0.34);k.box(a-0.4,base,-hd-0.88,b+0.4,f-0.34,-hd-0.62);
      k.quad([a,f+0.005,-hd+T],[b,f+0.005,-hd+T],[b,f+0.005,-hd],[a,f+0.005,-hd]);
      const left=a-P.rooms[0].x0,right=P.rooms[0].x1-b,side=right>left?1:-1,hinge=side>0?b:a;
      if(Math.max(left,right)>w*0.9){inn.wood(WOODS[1],0.55).box(hinge+side*0.06,f+0.02,-hd+T+0.02,hinge+side*(w*0.9),y1-0.1,-hd+T+0.08);inn.iron();for(const q of [0.45,1.7])inn.box(hinge+side*0.08,f+q,-hd+T+0.08,hinge+side*w*0.75,f+q+0.07,-hd+T+0.095);inn.gold().ball(hinge+side*w*0.75,f+1.05,-hd+T+0.11,0.04)}
    }else if(!tav&&R()<0.6){   // shutters thrown back on the wall
      for(const [x,d] of [[a-0.09,-1],[b+0.09,1]]){const room=d<0?x-(-hw):hw-x,sw=Math.min(0.5,w*0.45);if(room<sw+0.05||holes.some(o=>o!==h&&o.a<Math.max(x,x+d*sw)&&o.b>Math.min(x,x+d*sw)))continue;
        out.paint(paint,0.9).box(x,y0+0.02,-hd-0.05,x+d*sw,y1-(arched?0.45:0.05),-hd-0.01);out.wood(WOODS[2]);for(const q of [0.25,0.75])out.box(x,y0+(y1-y0)*q*0.8,-hd-0.065,x+d*sw,y0+(y1-y0)*q*0.8+0.06,-hd-0.05)}
    }
  }
  // goods in the windows
  {const from=k.ni;for(const [a,b] of windows){
    if(tav){for(let j=0;j<2;j++)if(R()<0.6)tankard(inn,ra(a+0.2,b-0.2),ws,-hd+0.12)}
    else{inn.shade=0.9;row(inn,trade,R,a+0.04,b-0.04,ws,-hd+0.09,0.36,1.05);
      // and something hung from the head
      if(trade==='butcher'||trade==='fish'){for(let x=a+0.25;x<b-0.2;x+=0.4){out.iron().rod([[x,wh-0.4,-hd+0.1],[x,wh-0.2,-hd+0.1]],0.008);
        if(trade==='butcher'){out.paint([0.34,0.07,0.04]).ball(x,wh-0.6,-hd+0.1,0.1,0.22,0.08)}else{out.m(MAT.WIVER,[0.35,0.46,0.55]).ball(x,wh-0.6,-hd+0.1,0.06,0.2,0.04);k3(out,[x,wh-0.78,-hd+0.1],[x-0.08,wh-0.9,-hd+0.1],[x+0.08,wh-0.9,-hd+0.1])}}}
      else if(trade==='lanterns'){for(let x=a+0.22;x<b-0.15;x+=0.36){const y=wh-ra(0.3,0.75);out.iron().rod([[x,y+0.2,-hd+0.1],[x,wh,-hd+0.1]],0.006);out.glow(R()<0.7?[1,0.16,0.07]:[1,0.45,0.12]).at(x,y,-hd+0.1,0.14,0.2,0.14)}}
      inn.shade=0.6}
  }if(k.ni>from&&k.fine)k.fine.push(from,k.ni)}
  // awning over the windows
  if(look.awn&&!tav)for(const [a,b] of windows){
    const y=Math.min(wh+0.03,f+H-0.45),n=Math.max(3,Math.round((b-a+0.3)/0.32)),q=(b-a+0.3)/n;
    for(let j=0;j<n;j++){out.cloth(j&1?CREAM:look.awn,0.9);const x0=a-0.15+j*q,x1=x0+q,A=[x0,y,-hd-0.05],Bq=[x1,y,-hd-0.05],C=[x1,y-0.34,-hd-0.82],D=[x0,y-0.34,-hd-0.82];
      k.quad(Bq,A,D,C);k.quad(A,Bq,C,D);k3(out,D,C,[(x0+x1)/2,y-0.55,-hd-0.83])}
    out.iron();for(const x of [a-0.1,b+0.1])out.rod([[x,y-0.75,-hd-0.02],[x,y-0.35,-hd-0.8]],0.016);
  }
  // the name over the door, clear above the awnings and under the floor above (signs.js; taverns bring their little picture)
  const key=s.sign||(tav?'t0':'s.'+trade),aspect=signRect(key).aspect;
  {const low=f+2.62;let bh=tav?0.56:0.48,bw=bh*aspect;   // it may stand a little over the string course
    if(bw>hw*2-0.8){bw=hw*2-0.8;bh=bw/aspect}
    const x=clamp(doorX,-hw+bw/2+0.4,hw-bw/2-0.4),y=low+bh/2;
    out.wood(WOODS[2],0.9).box(x-bw/2-0.05,low-0.02,-hd-0.14,x+bw/2+0.05,low+bh+0.02,-hd);out.paint(paint,1).box(x-bw/2-0.09,low+bh+0.01,-hd-0.18,x+bw/2+0.09,low+bh+0.06,-hd);
    signFace(k,key,x,y,-hd-0.152,bw,bh)}
  // the hanging sign, seen along the street: the picture, out at the end of the front where no awning reaches
  {const side=doorX>0?-1:1,x=side*(hw-0.17),y=f+2.72;
    out.iron().box(x-0.025,y+0.46,-hd-1.15,x+0.025,y+0.51,-hd);out.rod([[x,y+0.02,-hd-0.02],[x,y+0.46,-hd-0.55]],0.02);
    for(const q of [0.3,0.98])out.rod([[x,y+0.33,-hd-q],[x,y+0.46,-hd-q]],0.012);
    out.paint(paint,0.95).box(x-0.035,y-0.42,-hd-1.08,x+0.035,y+0.34,-hd-0.2);if(!tav)out.paint([0.75,0.66,0.46],1).box(x-0.045,y-0.35,-hd-1.01,x+0.045,y+0.27,-hd-0.27);
    for(const d of [1,-1]){k.push({x:x+d*0.055,y:y-0.04,z:-hd-0.64,yaw:-d*Math.PI/2});if(tav)signFace(k,key,0,0,0,0.7,0.7,{pic:true});else tradeSign(k,trade,0.6,out);k.pop()}}
  // lanterns by the door
  for(const q of tav?[-1,1]:[doorX>0?1:-1]){const x=doorX+q*(doorW/2+0.24),y=f+2.05;if(Math.abs(x)>hw-0.14)continue;out.iron().box(x-0.02,y+0.3,-hd-0.3,x+0.02,y+0.34,-hd).box(x-0.13,y+0.2,-hd-0.36,x+0.13,y+0.25,-hd-0.1);
    out.glow().at(x,y-0.1,-hd-0.23,0.18,0.3,0.18);out.iron().at(x,y-0.15,-hd-0.23,0.23,0.05,0.23)}
  // a barber's striped staff, seen from far down the street
  if(trade==='barber'){const q=doorX>0?-1:1,x=doorX+q*(doorW/2+0.42),y=f+1.12;if(Math.abs(x)<hw-0.16){out.shade=1;k.push({x,y,z:-hd-0.22});barberPole(out);k.pop()}}
  // out in front
  if(tav)for(const it of P.items)if(it.k==='outseat'){out.wood(WOODS[1],0.9).at(it.x,f-0.12,-hd-0.17,it.w-0.1,0.07,0.32);for(const d of [-0.6,0.6])out.at(it.x+d,base,-hd-0.17,0.08,f-0.12-base,0.28);
      barrel(out,it.x,base+0.8+f-0.34,-hd-0.56,0.24,0.66);tankard(out,it.x-0.08,f+0.45,-hd-0.56);tankard(out,it.x+0.1,f+0.45,-hd-0.5)}
  if(!tav){out.shade=0.9;const x=(doorX>0?-1:1)*(hw-0.4);if(Math.abs(x-doorX)>doorW/2+0.55){
      if(trade==='flowers'){for(let j=0;j<5;j++)ware(out,'flowers',R,x+ra(-0.3,0.3),f-0.15,-hd-ra(0.1,0.22),ra(0.8,1.2))}
      else if(trade==='potter'){for(let j=0;j<3;j++)ware(out,'potter',R,x+(j-1)*0.24,f-0.18,-hd-0.14,1.5)}
      else if(trade==='wine'||trade==='fish')barrel(out,x,f-0.3,-hd-0.2,0.2,0.62)}}

  // the neighbor's part of the front: its own door and windows, shuttered
  for(const [a,b] of P.blind){const n=Math.max(1,Math.floor((b-a)/1.7)),L=(b-a)/n;
    for(let i=0;i<n;i++){const m=a+L*(i+0.5),door=n>1&&i===(n>>1),w=door?0.55:Math.min(0.55,L/2-0.12),y0=door?f:f+sill,y1=f+head-0.05;
      out.wood(WOODS[2],0.9).box(m-w-0.09,y0-(door?0:0.07),-hd-0.06,m+w+0.09,y1+0.11,-hd);out.paint(paint.map(v=>v*0.7+0.04),0.9).box(m-w,y0,-hd-0.085,m+w,y1,-hd-0.06,'wentb');
      out.iron();for(const q of [0.25,0.75])out.box(m-w,y0+(y1-y0)*q,-hd-0.095,m+w,y0+(y1-y0)*q+0.05,-hd-0.085);out.box(m-0.012,y0,-hd-0.095,m+0.012,y1,-hd-0.085);
      if(!door)out.wood(WOODS[1],0.9).box(m-w-0.12,y0-0.09,-hd-0.13,m+w+0.12,y0-0.02,-hd)}}

  // ---- inside: room by room ----
  const sh=z=>lerp(0.9,0.5,clamp((z+iz)/(2*iz),0,1));
  const flo=R()*3|0,floorId=flo===0?MAT.TIMBER:MAT.STONE,floorC=flo===0?pick(WOODS):flo===1?pick([[0.34,0.29,0.22],[0.42,0.34,0.24],[0.22,0.20,0.19]]):[0.36,0.15,0.08];
  const ceilC=pick([[0.55,0.46,0.32],[0.24,0.14,0.07],[0.62,0.55,0.42]]),beam=pick(WOODS),dado=R()<0.65,cy=f+H-0.02,wash2=pick(WASH),DH=2.15;
  for(const [n,r] of P.rooms.entries()){
    const {x0,x1,z0,z1}=r,rear=n&&r.id!=='side',paintC=rear?[0.62,0.55,0.42]:r.id==='side'?wash2:wash,nz=Math.max(2,Math.round((z1-z0)/1.6)),skin=dado&&!rear;
    for(let i=0;i<nz;i++){const a=z0+(z1-z0)*i/nz,b=z0+(z1-z0)*(i+1)/nz,q=sh((a+b)/2);
      inn.m(rear?MAT.STONE:floorId,rear?[0.30,0.25,0.19]:floorC,!rear&&flo===0?1:0,q+0.08);k.quad([x0,f,b],[x1,f,b],[x1,f,a],[x0,f,a]);
      inn.m(ceilC[0]<0.3?MAT.TIMBER:MAT.PLASTER,ceilC,0,q*0.7);k.quad([x0,cy,a],[x1,cy,a],[x1,cy,b],[x0,cy,b]);
      inn.wood(beam,q*0.8).box(x0,cy-0.17,(a+b)/2-0.07,x1,cy,(a+b)/2+0.07,'nsbwe');
    }
    // the four walls, open where a doorway is
    for(const [side,axis,at,lo,hi] of [['w','z',x0,z0,z1],['e','z',x1,z0,z1],['s','x',z1,x0,x1],['n','x',z0,x0,x1]]){
      if(side==='n'&&z0<=-iz+0.01)continue;   // the front wall has its own
      const gaps=P.doors.filter(d=>d.axis===axis&&(axis==='x'?d.x>lo&&d.x<hi&&(Math.abs(d.z0+0.01-at)<0.02||Math.abs(d.z1-0.01-at)<0.02):d.z>lo&&d.z<hi&&(Math.abs(d.x0+0.01-at)<0.02||Math.abs(d.x1-0.01-at)<0.02)))
        .map(d=>axis==='x'?[d.x-d.w/2,d.x+d.w/2]:[d.z-d.w/2,d.z+d.w/2]).sort((a,b)=>a[0]-b[0]);
      const q=sh(axis==='x'?at:(lo+hi)/2),into=side==='w'||side==='n'?1:-1;
      const seg=(a,b,y0,y1)=>{if(b-a<0.01)return;inn.m(MAT.PLASTER,paintC,0,q);
        if(side==='w')k.wall(at,b,at,a,y0,y1,-b,y0);else if(side==='e')k.wall(at,a,at,b,y0,y1,a,y0);else if(side==='s')k.wall(b,at,a,at,y0,y1,0,y0);else k.wall(a,at,b,at,y0,y1,0,y0)};
      // a skirting board, or boards to the waist with a rail
      const trim=(a,b)=>{if(b-a<0.01)return;const h=skin?1.0:0.13,t=skin?0.035:0.025;inn.wood(skin?wains:beam,q);
        if(axis==='z'){inn.box(Math.min(at,at+into*t),f,a,Math.max(at,at+into*t),f+h,b,into>0?'etns':'wtns');if(skin)inn.wood(beam,q).box(Math.min(at,at+into*0.07),f+h,a,Math.max(at,at+into*0.07),f+h+0.06,b)}
        else{inn.box(a,f,Math.min(at,at+into*t),b,f+h,Math.max(at,at+into*t),into>0?'stwe':'ntwe');if(skin)inn.wood(beam,q).box(a,f+h,Math.min(at,at+into*0.07),b,f+h+0.06,Math.max(at,at+into*0.07))}};
      let from=lo;for(const [a,b] of gaps){seg(from,a,f,cy);trim(from,a);seg(a,b,f+DH,cy);from=b}seg(from,hi,f,cy);trim(from,hi);
    }
    // posts in the corners
    inn.wood(beam,0.4);for(const [x,z] of [[x0,z0],[x1,z0],[x0,z1],[x1,z1]])inn.box(x-0.07,f,z-0.07,x+0.07,cy,z+0.07,'wens');
  }
  // the doorways: stone sill, the wall's thickness, and a timber frame on both sides
  for(const d of P.doors){
    const along=d.axis==='x',a=(along?d.x:d.z)-d.w/2,b=a+d.w,c0=(along?d.z0:d.x0)+0.01,c1=(along?d.z1:d.x1)-0.01,q=sh(d.z)*0.9;
    const bx=(u0,y0,v0,u1,y1,v1,fc)=>along?inn.box(u0,y0,v0,u1,y1,v1,fc):inn.box(v0,y0,u0,v1,y1,u1,fc);
    inn.m(MAT.STONE,[0.24,0.19,0.13],0,q);bx(a,f-0.02,c0,b,f+0.012,c1,'t');
    inn.wood(beam,q);bx(a-0.09,f,c0-0.03,a,f+DH,c1+0.03);bx(b,f,c0-0.03,b+0.09,f+DH,c1+0.03);bx(a-0.16,f+DH,c0-0.045,b+0.16,f+DH+0.13,c1+0.045);
  }
  k.pop();
}

// ---- shapes the rooms share ----
const HIDE=[0.26,0.165,0.09],JUTE=[0.29,0.215,0.115],STRAW=[0.55,0.42,0.14],SLATE=[0.10,0.11,0.12],GOBUM=[0.30,0.62,0.90],LINEN=[0.62,0.58,0.48],LEAF=[0.07,0.15,0.04],HAM=[0.19,0.070,0.040];
function sack(B,x,y,z,s=1,open=false){B.cloth(JUTE).turned(x,y,z,[[0.17*s,0],[0.24*s,0.17*s],[0.2*s,0.42*s],[0.09*s,0.52*s],[0.13*s,0.58*s],[0.01,0.55*s]],12);if(open)B.paint(CREAM).ball(x,y+0.57*s,z,0.1*s,0.05*s,0.1*s,6,3)}
function crate(B,R,x,y,z,s=0.46,stock=null){B.wood(WOODS[3]).at(x,y,z,s,s*0.62,s);B.wood(WOODS[2]);for(const q of [-1,1])B.at(x+q*(s/2-0.03),y,z,0.05,s*0.66,s+0.02);B.at(x,y+s*0.28,z,s+0.015,0.04,s+0.015);
  if(stock){B.cloth(STRAW).at(x,y+s*0.62,z,s-0.09,0.03,s-0.09);for(let i=0;i<3;i++)ware(B,stock,R,x+(i-1)*s*0.26,y+s*0.6,z+(R()-0.5)*s*0.4,0.65)}else B.wood(WOODS[1]).at(x,y+s*0.62,z,s+0.03,0.035,s+0.03)}
function tub(B,x,y,z,r,h,fill){B.wood(WOODS[1]).turned(x,y,z,[[r*0.86,0],[r,h],[r*0.93,h],[r*0.9,h*0.82]],11);B.iron().ring(x,y+h*0.3,z,r*0.93,0.012,12,true).ring(x,y+h*0.8,z,r*0.985,0.012,12,true);if(fill){B.paint(fill);B.k.disc(x,y+h*0.85,z,r*0.92,11)}}
function candle(B,x,y,z){B.gold().cyl(x,y,z,0.05,0.035,0.02,7);B.paint(CREAM).cyl(x,y+0.02,z,0.018,0.018,0.11,5);B.glow([1,0.6,0.15]).ball(x,y+0.165,z,0.016,0.035,0.016,5,3)}
function pot(B,x,y,z,r=0.17,c=IRON){B.paint(c).turned(x,y,z,[[r*0.7,0],[r,r*0.5],[r*0.95,r*1.15],[r*1.06,r*1.22],[r*0.85,r*1.2]],9)}
function bottle(B,x,y,z,c=GOBUM,s=1){B.paint(c).turned(x,y,z,[[0.045*s,0],[0.055*s,0.02*s],[0.055*s,0.16*s],[0.018*s,0.22*s],[0.018*s,0.3*s],[0.001,0.31*s]],6)}
function bowl(B,x,y,z,food){B.paint(CLAY).turned(x,y,z,[[0.04,0],[0.1,0.055],[0.085,0.055]],8);if(food)B.paint(food).ball(x,y+0.04,z,0.075,0.022,0.075,6,3)}
function meal(B,R,x,y,z){const q=R();if(q<0.3)tankard(B,x,y,z);else if(q<0.5){bowl(B,x,y,z,[0.34,0.14,0.05]);B.paint(WOODS[3]).rod([[x,y+0.05,z],[x+0.13,y+0.09,z+0.03]],0.008)}
  else if(q<0.68){B.wood(WOODS[3]).cyl(x,y,z,0.13,0.14,0.018,9);ware(B,R()<0.6?'baker':'butcher',R,x+0.02,y+0.018,z,0.6);B.iron().rod([[x-0.12,y+0.025,z-0.08],[x+0.05,y+0.025,z-0.11]],0.006)}
  else if(q<0.78){bottle(B,x,y,z);bowl(B,x+0.16,y,z+0.04)}else if(q<0.86){B.paint([0.45,0.62,0.75]);B.k.disc(x,y+0.004,z,0.09+R()*0.08,9);B.wood(WOODS[3]).rod([[x-0.09,y+0.055,z],[x+0.06,y+0.055,z+0.04]],0.055,7)}
  else{for(let i=0;i<5;i++){B.paint(i&1?CREAM:RED).at(x+(R()-0.5)*0.24,y,z+(R()-0.5)*0.24,0.035,0.035,0.035)}for(let i=0;i<3;i++)B.paint(CREAM).at(x+0.15+i*0.02,y+i*0.003,z-0.08,0.06,0.004,0.09)}}
function rug(B,x,z,w,d,c){B.cloth(c).at(x,0.004,z,w,0.01,d);B.cloth(CREAM).at(x,0.006,z,w-0.18,0.01,d-0.18);B.cloth(c).at(x,0.008,z,w-0.3,0.01,d-0.3);B.cloth(CREAM);for(let q=-w/2+0.05;q<w/2;q+=0.1)for(const e of [-1,1])B.at(x+q,0.003,z+e*(d/2+0.04),0.025,0.006,0.09)}
// a worktable: top at height h
function bench(B,L,D,h,c=WOODS[1],x=0,z=0){B.wood(c).at(x,h-0.07,z,L,0.07,D);B.wood(WOODS[2]);for(const a of [-1,1])for(const b of [-1,1])B.at(x+a*(L/2-0.08),0,z+b*(D/2-0.08),0.08,h-0.07,0.08);B.at(x,0.18,z,L-0.16,0.05,0.07)}
// a made garment hanging from its shoulders at y: rings down it, the hem rippled into folds. w: half across the shoulders, t: half through;
// sideways: its shoulders run along z (seen edge on); form: a dress form's chest and waist under it
function garment(B,c,x,y,z,{len=0.8,w=0.2,t=0.05,sideways=false,form=false,flare=1.18}={}){
  const rows=form?[[0,0.3,0.45,0],[0.05,0.98,0.72,0],[0.2,0.86,1,0],[0.42,0.6,0.7,0.02],[0.6,0.8,0.86,0.06],[1,flare,flare*0.92,0.16]]
    :[[0,0.16,0.3,0],[0.07,0.98,0.7,0],[0.22,0.82,0.85,0.02],[0.55,0.76,0.95,0.06],[1,flare*0.92,1.2,0.2]];
  if(form&&len<1)rows.splice(4,2,[0.62,0.82,0.9,0.04],[1,0.95,1,0.1]);
  const N=18,ring=([f,a,b,r])=>Array.from({length:N},(_,i)=>{const q=i/N*TAU,fold=1+r*Math.sin(q*6+x*9+z*7),u=Math.cos(q)*w*a*fold,v=Math.sin(q)*t*b*(1+(fold-1)*2);
    return sideways?[x+v,y-f*len,z+u]:[x+u,y-f*len,z+v]});
  B.cloth(c);const R_=rows.map(ring);
  for(let j=0;j<R_.length-1;j++){B.cloth(j&&j===R_.length-2?c.map(v=>v*0.86):c);for(let i=0;i<N;i++){const p=R_[j],q=R_[j+1],m=(i+1)%N;
    if(sideways)B.k.quad(p[i],q[i],q[m],p[m]);else B.k.quad(p[i],p[m],q[m],q[i])}}
  // an opening down the front and its collar
  if(!sideways&&!form)B.cloth(c.map(v=>v*0.55)).rod([[x,y-len*0.1,z-t*0.82],[x,y-len*0.95,z-t*1.14]],0.008,4);
}
// the hanger a garment hangs on, over a rail at y
function hanger(B,x,y,z,sideways){B.iron().ring(x,y+0.015,z,0.022,0.005,8,!sideways);const at=u=>sideways?[x,y-0.075,z+u]:[x+u,y-0.075,z];B.wood(WOODS[3]).rod([at(-0.17),sideways?[x,y-0.035,z]:[x,y-0.035,z],at(0.17)],0.011,5)}
// cloth hanging in folds between the floor points a and b, from y1 down to y0; gather: how far it is drawn together at height tie, toward a
function drapery(B,c,a,b,y1,y0,{folds=5,deep=0.05,gather=0,tie=1}={}){
  const dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L,N=folds*6,M=gather?8:1;
  const at=(i,j)=>{const y=y1+(y0-y1)*j/M,u=i/N,pull=gather?gather*Math.exp(-(((y-tie)/0.42)**2))+gather*0.25*(y<tie?1-y/tie:0):0,v=u*(1-pull),d=Math.sin(u*folds*TAU)*deep*(1-pull*0.5);
    return [a[0]+dx*v+nx*d,y,a[2]+dz*v+nz*d]};
  B.cloth(c);for(let i=0;i<N;i++)for(let j=0;j<M;j++){const p=at(i,j),q=at(i+1,j),r=at(i+1,j+1),s=at(i,j+1);B.k.quad(p,q,r,s);B.k.quad(q,p,s,r)}
}
function cloak(B,x,y,c){B.iron().rod([[x,y,0.05],[x,y,-0.05]],0.012);B.cloth(c).turned(x,y-0.82,-0.04,[[0.17,0],[0.12,0.4],[0.08,0.68],[0.025,0.8]],7)}

/* ---------- a tavern's own things, by the picture on its sign ---------- */
// wall pieces are drawn on a wall at z=0 looking -z, about 1 m across, around y; each returns nothing
const oar=(B,x,y,a)=>{const c=Math.cos(a),n=Math.sin(a);B.wood(WOODS[3]).rod([[x-c*0.8,y-n*0.8,-0.05],[x+c*0.45,y+n*0.45,-0.05]],0.028,5);B.paint(BLUE).ball(x+c*0.65,y+n*0.65,-0.05,0.14+Math.abs(c)*0.14,0.14+Math.abs(n)*0.14,0.025,8,4)};
const disc=(B,x,y,r,c,z=-0.03)=>{B.paint(c).ball(x,y,z,r,r,0.025,12,6)};
const frame=(B,w,h,y,bg)=>{B.wood(WOODS[2]).box(-w/2-0.05,y-h/2-0.05,-0.035,w/2+0.05,y+h/2+0.05,0);B.paint(bg).box(-w/2,y-h/2,-0.045,w/2,y+h/2,-0.035,'n')};
const DECOR={
  oars(B){oar(B,0,1.95,0.45);oar(B,0,1.95,Math.PI-0.45)},
  net(B){B.cloth(JUTE);for(let i=0;i<=8;i++){const x=-0.8+i*0.2;B.rod([[x,2.45,-0.03],[x*0.7,1.55+Math.abs(x)*0.3,-0.05]],0.006)}for(let j=0;j<5;j++){const y=2.45-j*0.2;B.rod([[-0.8+j*0.06,y,-0.04],[0,y-0.09,-0.06],[0.8-j*0.06,y,-0.04]],0.006)}for(const [x,y] of [[-0.4,1.9],[0.3,1.7],[0.5,2.2]])B.m(MAT.WIVER,[0.4,0.55,0.62]).ball(x,y,-0.07,0.13,0.05,0.03);B.paint(CLAY);for(const x of [-0.6,0,0.6])B.ball(x,2.45,-0.05,0.07,0.07,0.07)},
  horns(B){for(const [q,y] of [[-1,1.9],[1,1.9],[0,2.3]]){B.paint([0.70,0.58,0.36]).rod([[q*0.55-0.25,y-0.1,-0.07],[q*0.55,y-0.12,-0.07],[q*0.55+0.22,y+0.1,-0.07]],0.05,6);B.gold().ball(q*0.55+0.23,y+0.11,-0.07,0.07)}B.cloth(RED).box(-0.95,1.2,-0.03,-0.55,1.7,0);B.cloth(GOLD).box(0.55,1.2,-0.03,0.95,1.7,0)},
  arms(B){for(const q of [-1,1]){B.wood(WOODS[1]).rod([[q*0.7,1.25,-0.04],[-q*0.55,2.4,-0.04]],0.02);B.m(MAT.WIVER,PALE).turned(-q*0.6,2.42,-0.04,[[0.05,0],[0.001,0.18]],4)}disc(B,0,1.8,0.36,RED,-0.08);disc(B,0,1.8,0.11,[0.7,0.45,0.08],-0.11)},
  shields(B){for(const [x,c] of [[-0.55,BLUE],[0,RED],[0.55,GREEN]]){disc(B,x,1.85,0.24,c);B.gold().ring(x,1.85,-0.06,0.23,0.018,12).ball(x,1.85,-0.07,0.05);B.iron().rod([[x-0.1,1.95,-0.065],[x+0.06,1.7,-0.065]],0.008)}},
  anchor(B){B.iron().rod([[0,1.3,-0.07],[0,2.35,-0.07]],0.045,6).rod([[-0.28,2.15,-0.07],[0.28,2.15,-0.07]],0.035,6).ring(0,2.45,-0.07,0.1,0.025,10).rod([[-0.45,1.6,-0.07],[-0.28,1.32,-0.07],[0,1.26,-0.07],[0.28,1.32,-0.07],[0.45,1.6,-0.07]],0.045,6);B.cloth(JUTE).rod([[0.1,2.45,-0.09],[0.6,2.1,-0.05],[0.5,1.5,-0.05],[0.7,1.3,-0.05]],0.022,5)},
  shells(B){frame(B,1.1,0.8,1.9,[0.05,0.14,0.24]);for(let i=0;i<9;i++){const x=-0.4+(i%3)*0.4,y=1.65+(i/3|0)*0.25;B.paint(i===4?[0.85,0.82,0.78]:[0.7,0.45,0.32]).ball(x,y,-0.06,i===4?0.09:0.07,i===4?0.09:0.055,0.035)}},
  books(B,R){B.wood(WOODS[2]);for(const y of [1.45,1.85,2.25])B.box(-0.8,y,-0.24,0.8,y+0.035,0);for(const y of [1.485,1.885,2.285])for(let x=-0.76;x<0.7;){const w=0.04+R()*0.05,h=0.2+R()*0.1;B.paint([RED,BLUE,GREEN,PURPLE,HIDE][R()*5|0]).box(x,y,-0.19,x+w,y+h,-0.02,'wenbt');x+=w+0.006}},
  quills(B){frame(B,0.9,0.7,1.9,CREAM);B.paint(BLACK);for(let i=0;i<5;i++)B.box(-0.34,1.68+i*0.1,-0.055,0.34-(i&1)*0.2,1.7+i*0.1,-0.045,'n');B.wood(WOODS[2]).box(-0.7,1.2,-0.2,0.7,1.24,0);for(const x of [-0.45,0.1,0.5]){bottle(B,x,1.24,-0.1,BLACK,0.6);B.paint(CREAM).rod([[x,1.42,-0.1],[x+0.12,1.75,-0.08]],0.012)}},
  tools(B){B.wood(WOODS[2]).box(-0.9,2.3,-0.04,0.9,2.4,0);for(const [x,k] of [[-0.7,0],[-0.35,1],[0,0],[0.35,2],[0.7,1]]){B.iron().rod([[x,2.3,-0.06],[x,1.7,-0.06]],0.018);if(k===0)B.at(x,1.62,-0.06,0.22,0.1,0.08);else if(k===1){B.rod([[x-0.07,1.45,-0.06],[x,1.7,-0.06],[x+0.07,1.45,-0.06]],0.015)}else B.ring(x,1.6,-0.06,0.1,0.018,10)}},
  loaves(B,R){B.wood(WOODS[2]).box(-0.8,1.7,-0.25,0.8,1.74,0).box(-0.8,2.1,-0.25,0.8,2.14,0);for(const y of [1.74,2.14])for(let x=-0.6;x<0.7;x+=0.4)ware(B,'baker',R,x,y,-0.12,0.9);B.iron();for(const x of [-0.3,0.3]){B.rod([[x,1.0,-0.04],[x,1.65,-0.04]],0.015);B.at(x,0.95,-0.04,0.2,0.14,0.02)}},
  cups(B){B.m(MAT.MARBLE,[0.66,0.62,0.56]).box(-0.85,1.45,-0.28,0.85,1.53,0).box(-0.75,1.2,-0.16,-0.65,1.45,0).box(0.65,1.2,-0.16,0.75,1.45,0);for(const [x,s] of [[-0.55,1],[-0.18,1.35],[0.2,1],[0.56,1.2]]){B.gold().turned(x,1.53,-0.14,[[0.08*s,0],[0.02*s,0.03*s],[0.02*s,0.12*s],[0.09*s,0.2*s],[0.1*s,0.27*s],[0.085*s,0.27*s]],8)}frame(B,0.7,0.45,2.25,PURPLE);disc(B,0,2.25,0.14,GOLD,-0.07)},
  purses(B){for(let i=0;i<5;i++){const x=-0.7+i*0.35,y=1.9-(i&1)*0.18;B.iron().rod([[x,2.25,-0.05],[x,y+0.12,-0.05]],0.006);B.cloth(i&1?HIDE:JUTE).turned(x,y-0.14,-0.08,[[0.02,0],[0.11,0.05],[0.09,0.15],[0.03,0.21],[0.06,0.26]],7)}B.wood(WOODS[2]).box(-0.85,2.25,-0.06,0.85,2.31,0)},
  boots(B){B.wood(WOODS[2]).box(-0.8,1.7,-0.3,0.8,1.74,0);for(const [x,c] of [[-0.55,HIDE],[-0.2,BLACK],[0.25,HIDE],[0.55,HIDE]]){B.paint(c).at(x,1.74,-0.1,0.14,0.34,0.14).at(x,1.74,-0.2,0.14,0.11,0.16)}frame(B,0.5,0.4,2.35,CREAM);B.wood(WOODS[1]).rod([[-0.18,2.22,-0.06],[-0.06,2.32,-0.06],[0.06,2.36,-0.06],[0.18,2.48,-0.06]],0.025)},
  hearts(B){frame(B,0.8,0.9,1.95,CREAM);disc(B,-0.12,2.05,0.16,RED,-0.06);disc(B,0.12,2.05,0.16,RED,-0.06);B.paint(RED);k3(B,[-0.27,2.0,-0.075],[0.27,2.0,-0.075],[0,1.65,-0.075]);for(const x of [-0.75,0.75]){B.wood(WOODS[2]).box(x-0.15,1.6,-0.14,x+0.15,1.64,0);ware(B,'flowers',B.R,x,1.64,-0.07,0.9)}},
  gobum(B){B.wood(WOODS[2]);for(const y of [1.5,1.95])B.box(-0.8,y,-0.2,0.8,y+0.035,0);for(const y of [1.535,1.985])for(let x=-0.7;x<0.75;x+=0.175)bottle(B,x,y,-0.1,GOBUM,1.1);disc(B,0,2.55,0.22,GOBUM);disc(B,-0.08,2.6,0.035,BLACK,-0.06);disc(B,0.08,2.6,0.035,BLACK,-0.06)},
  hides(B){for(const [x,c] of [[-0.55,HIDE],[0.55,[0.16,0.09,0.05]]]){B.cloth(c).ball(x,1.85,-0.03,0.38,0.52,0.03,9,6);for(const a of [-1,1])for(const b of [-1,1])B.ball(x+a*0.3,1.85+b*0.42,-0.03,0.1,0.12,0.025)}B.wood(WOODS[3]).rod([[-0.65,2.5,-0.08],[-0.3,2.35,-0.08],[0,2.55,-0.08],[0.3,2.35,-0.08],[0.65,2.5,-0.08]],0.055,6);B.paint([0.70,0.58,0.36]);for(const q of [-1,1])B.rod([[q*0.08,1.5,-0.05],[q*0.34,1.55,-0.09],[q*0.42,1.82,-0.09]],0.035,5)},
  blossom(B){B.wood(WOODS[2]).rod([[-0.95,1.75,-0.04],[-0.3,2.15,-0.07],[0.4,2.1,-0.07],[0.95,2.45,-0.04]],0.035,5);for(let i=0;i<22;i++){const t=B.R(),x=-0.9+t*1.8,y=1.75+t*0.65+B.R()*0.3-0.1;B.paint(i%5?[0.75,0.30,0.42]:CREAM).ball(x,y,-0.09,0.055,0.05,0.03,5,3)}},
  moon(B){disc(B,0,1.95,0.42,[0.05,0.08,0.22]);disc(B,0.02,1.95,0.27,CREAM,-0.06);disc(B,0.15,2.05,0.21,[0.05,0.08,0.22],-0.075);B.gold();for(const [x,y] of [[-0.7,2.2],[0.65,1.7],[0.7,2.35],[-0.6,1.6]])B.ball(x,y,-0.04,0.035)},
  wheels(B){for(const [x,y,r] of [[-0.3,1.85,0.45],[0.55,2.05,0.3]]){B.wood(WOODS[1]).ring(x,y,-0.07,r,0.045,16);for(let i=0;i<8;i++){const a=i*TAU/8;B.rod([[x,y,-0.07],[x+Math.cos(a)*r,y+Math.sin(a)*r,-0.07]],0.022)}B.iron().ball(x,y,-0.08,0.08)}},
  barrels(B){for(const [x,y] of [[-0.42,1.6],[0.42,1.6],[0,2.2]]){B.wood(WOODS[0]).ball(x,y,-0.02,0.33,0.33,0.05,14,4);B.iron().ring(x,y,-0.06,0.3,0.016,14).ring(x,y,-0.07,0.17,0.012,12);B.gold().rod([[x,y-0.06,-0.06],[x,y-0.1,-0.16]],0.022)}},
  greenery(B){B.wood(WOODS[2]).box(-0.8,1.55,-0.22,0.8,1.59,0);for(const x of [-0.55,0,0.55]){B.paint(CLAY).turned(x,1.59,-0.11,[[0.07,0],[0.11,0.16],[0.09,0.16]],7);B.m(MAT.LEAVES,LEAF).ball(x,1.93,-0.11,0.19,0.24,0.12,7,4);B.gold();for(let i=0;i<4;i++)B.ball(x+B.R()*0.3-0.15,1.8+B.R()*0.28,-0.22,0.03)}},
  well(B){frame(B,1.2,0.85,1.95,[0.20,0.34,0.48]);B.paint(SLATE).box(-0.3,1.56,-0.07,0.3,1.85,-0.045);B.wood(WOODS[1]).rod([[-0.25,1.85,-0.07],[-0.25,2.2,-0.07],[0.25,2.2,-0.07],[0.25,1.85,-0.07]],0.025);B.iron().rod([[0,2.2,-0.08],[0,1.95,-0.08]],0.008);tub(B,0.85,1.25,-0.18,0.13,0.22)},
  eclipse(B){disc(B,0,1.95,0.46,[0.85,0.45,0.08]);disc(B,0.03,1.97,0.4,BLACK,-0.06);B.gold();for(let i=0;i<12;i++){const a=i*TAU/12;B.rod([[Math.cos(a)*0.52,1.95+Math.sin(a)*0.52,-0.04],[Math.cos(a)*0.72,1.95+Math.sin(a)*0.72,-0.04]],0.015)}},
  stairs(B){frame(B,1.2,0.95,1.95,[0.30,0.42,0.55]);for(let i=0;i<7;i++)B.paint(i&1?CREAM:[0.45,0.40,0.32]).box(-0.55+i*0.155,1.5,-0.05-i*0.002,0.55,1.62+i*0.11,-0.046,'n')},
  fire(B){B.iron();for(const x of [-0.55,0,0.55]){B.rod([[x,1.3,-0.05],[x,2.1,-0.05]],0.018);B.ring(x,2.18,-0.05,0.08,0.015,10)}B.paint([0.55,0.22,0.05]);for(const x of [-0.3,0.3]){B.ball(x,1.9,-0.05,0.2,0.2,0.04);B.ring(x,1.9,-0.09,0.14,0.012,10)}},
  bridge(B){frame(B,1.4,0.8,1.95,[0.25,0.40,0.55]);B.paint([0.06,0.16,0.26]).box(-0.7,1.55,-0.052,0.7,1.75,-0.045,'n');B.paint(TRIM);for(const c of [-0.35,0.35])B.rod([[c-0.3,1.72,-0.06],[c-0.15,1.98,-0.06],[c+0.15,1.98,-0.06],[c+0.3,1.72,-0.06]],0.05,5);B.box(-0.7,2.0,-0.07,0.7,2.07,-0.05)},
  kettles(B){B.wood(WOODS[2]).box(-0.85,2.25,-0.05,0.85,2.33,0);for(const [x,r] of [[-0.55,0.17],[0,0.22],[0.55,0.15]]){B.iron().rod([[x,2.25,-0.14],[x,1.75+r*1.4,-0.14]],0.008);pot(B,x,1.72,-0.14,r,[0.55,0.23,0.08]);B.paint([0.55,0.23,0.08]).rod([[x+r*0.8,1.75+r*0.4,-0.14],[x+r*1.5,1.72+r*1.3,-0.14]],0.025)}},
  banquet(B){frame(B,1.6,0.75,1.95,[0.30,0.14,0.08]);B.wood(WOODS[3]).box(-0.7,1.72,-0.065,0.7,1.8,-0.045);for(let x=-0.6;x<=0.6;x+=0.24){disc(B,x,2.02,0.07,[0.62,0.40,0.26],-0.06);B.paint([RED,BLUE,GREEN,GOLD][(x*10+6)&3]).box(x-0.08,1.8,-0.06,x+0.08,1.96,-0.045)}},
  geese(B){for(const [x,y,s] of [[-0.45,1.8,1],[0.3,2.1,0.85],[0.6,1.65,0.7]]){B.paint(CREAM).ball(x,y,-0.05,0.22*s,0.13*s,0.04);B.rod([[x+0.15*s,y+0.04,-0.05],[x+0.24*s,y+0.28*s,-0.05]],0.04*s,6);B.ball(x+0.26*s,y+0.3*s,-0.05,0.06*s);B.paint([0.8,0.4,0.03]).rod([[x+0.3*s,y+0.3*s,-0.05],[x+0.4*s,y+0.27*s,-0.05]],0.022*s);B.rod([[x,y-0.1*s,-0.05],[x+0.06,y-0.27*s,-0.05]],0.014)}},
  sails(B){B.wood(WOODS[2]).rod([[-0.9,2.45,-0.05],[0.9,2.45,-0.05]],0.035);B.cloth(LINEN).box(-0.75,1.45,-0.03,0.75,2.42,0);for(const [x,y,w,h,c] of [[-0.45,1.6,0.3,0.3,RED],[0.2,2.0,0.35,0.25,BLUE],[0.3,1.55,0.22,0.22,GOLD]])B.cloth(c).box(x,y,-0.042,x+w,y+h,-0.03)},
  lamps(B){B.wood(WOODS[2]).box(-0.85,2.3,-0.12,0.85,2.38,0);for(const [x,y,c] of [[-0.6,1.85,[1,0.16,0.07]],[-0.2,2.0,[1,0.45,0.12]],[0.2,1.8,[1,0.6,0.2]],[0.6,1.95,[1,0.16,0.07]]]){B.iron().rod([[x,2.3,-0.1],[x,y+0.18,-0.1]],0.006);B.glow(c).at(x,y,-0.1,0.13,0.17,0.13);B.gold().at(x,y+0.17,-0.1,0.17,0.025,0.17).at(x,y-0.02,-0.1,0.17,0.025,0.17)}},
  sun(B){disc(B,0,1.95,0.3,[0.95,0.6,0.08]);B.gold();for(let i=0;i<8;i++){const a=i*TAU/8;B.rod([[Math.cos(a)*0.36,1.95+Math.sin(a)*0.36,-0.04],[Math.cos(a)*0.62,1.95+Math.sin(a)*0.62,-0.04]],0.03,4)}for(let i=0;i<8;i++)B.paint(CREAM).box(-0.72+i*0.2,1.2,-0.02,-0.6+i*0.2,1.26,0)},
  mast(B){B.wood(WOODS[1]).rod([[-0.3,1.0,-0.09],[0.3,2.75,-0.09]],0.08,8).rod([[-0.5,2.2,-0.1],[0.6,2.0,-0.1]],0.035,5);B.cloth(JUTE);for(const x of [-0.75,0.75])B.rod([[0.2,2.5,-0.06],[x,1.0,-0.04]],0.014);disc(B,-0.55,1.8,0.17,[0.75,0.62,0.35]);B.gold().ring(-0.55,1.8,-0.07,0.17,0.02,12)},
};
// picture on the sign -> what the walls wear
const THEMES={horn:['horns','shields'],spear:['arms','horns'],shield:['shields','arms'],oar:['oars','net'],wave:['shells','net'],net:['net','oars'],anchor:['anchor','sails'],pearl:['shells','anchor'],
  book:['books','quills'],quill:['quills','books'],anvil:['tools','fire'],hammer:['tools','loaves'],cup:['cups','cups'],flat:['purses','fire'],step:['stairs','boots'],heart:['hearts','loaves'],
  gobum:['gobum','barrels'],bruskav:['hides','wheels'],purse:['purses','gobum'],bough:['blossom','greenery'],moon:['moon','lamps'],wheel:['wheels','hides'],barrel:['barrels','gobum'],tree:['greenery','blossom'],
  well:['well','kettles'],eclipse:['eclipse','moon'],stairs:['stairs','boots'],fire:['fire','kettles'],bridge:['bridge','oars'],kettle:['kettles','loaves'],table:['banquet','cups'],goose:['geese','banquet'],
  sail:['sails','oars'],lamp:['lamps','moon'],sun:['sun','banquet'],mast:['mast','sails']};
export const tavernTheme=sign=>THEMES[TAVERNS[+String(sign||'t0').slice(1)]?.[1]]||THEMES.horn;

// ---- what stands inside ----
const FINE=new Set(['pier','barberchair','washstand','towelrail','counter','window','cupboard','dough','table','round','booth','sacks','coldrack','block','cooling','island','rack','hooks','folded','mannequin','dresscurtain','cornercurtain','winshade','dressrug']);
export function*storeFurniture(k,store){
  const P=storePlan(store),{ix,iz,H,tav,items,lamps,doorX,rooms}=P,s=store,trade=tav?'tavern':s.trade,f=s.floorY,arr=P.arr;
  const R=mulberry32(((s.seed*4294967296)>>>0)^0xf0b),pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R();
  const B=brush(k,s,true),wood=pick(WOODS),top=pick(WOODS),c2=pick(CLOTHS);B.R=R;
  const sh=z=>lerp(0.9,0.55,clamp((z+iz)/(2*iz),0,1));
  const T=(n,x,y,z,sc=1,yaw=0)=>thing(B,n,R,x,y,z,sc,yaw);
  k.win(null);k.push({x:s.x,y:f,z:s.z,yaw:s.yaw});
  const stock=tav?'wine':trade,theme=tav?tavernTheme(s.sign):null;
  const tag=(x,y,z)=>{B.paint(CREAM).at(x,y-0.085,z,0.07,0.06,0.008);B.iron().rod([[x,y-0.03,z],[x,y,z]],0.003)};
  // shelves in their own frame: along x, open to -z
  const shelves=function*(L,h=2.1,goods=stock){B.wood(wood);for(const q of [-L/2,L/2-0.06])B.box(q,0,-0.2,q+0.06,h,0.2);B.box(-L/2,0,0.18,L/2,h,0.2,'n');
    let n=0;for(let y=0.4;y<h-0.25;y+=0.46,n++){B.wood(top).box(-L/2,y,-0.2,L/2,y+0.045,0.2);
      // goods in rows, stacks and a gap, with price tags
      const gap=ra(-L/2,L/2-0.5);row(B,goods,R,-L/2+0.08,gap,y+0.045,0,L>3?0.42:0.34);row(B,goods,R,gap+ra(0.25,0.5),L/2-0.08,y+0.045,0,L>3?0.42:0.34,n&1?0.85:1);
      if(!tav)for(let x=-L/2+ra(0.2,0.6);x<L/2-0.1;x+=ra(0.7,1.3))tag(x,y,-0.205);yield}
    B.wood(wood).box(-L/2,h,-0.21,L/2,h+0.07,0.21);for(let x=-L/2+0.4;x<L/2-0.2;x+=0.9)if(R()<0.6)ware(B,goods,R,x,h+0.07,0,0.9)};
  const stack=(x,z,n=3)=>{let y=0;for(let i=0;i<n;i++){const s=0.5-i*0.07;crate(B,R,x+ra(-0.04,0.04),y,z+ra(-0.04,0.04),s,i===n-1?stock:null);y+=s*0.66}};
  const hang=(x,y,z,what)=>{const cy=H-0.19;B.iron().rod([[x,cy,z],[x,y+0.12,z]],0.006);
    if(what==='ham'){B.paint(HAM).ball(x,y-0.06,z,0.075,0.14,0.065,10,7);B.paint(CREAM).rod([[x,y+0.04,z],[x,y+0.14,z]],0.025)}
    else if(what==='fish'){B.m(MAT.WIVER,pick([[0.35,0.46,0.55],[0.55,0.36,0.14]])).ball(x,y-0.1,z,0.055,0.19,0.035);k3(B,[x,y-0.27,z],[x-0.07,y-0.38,z],[x+0.07,y-0.38,z])}
    else if(what==='garlic'){B.paint(pick([[0.62,0.55,0.40],[0.50,0.22,0.05],[0.45,0.04,0.03]]));for(let j=0;j<7;j++)B.ball(x+(j&1?0.035:-0.035),y+0.08-j*0.045,z+(j&2?0.025:-0.025),0.04,0.04,0.04,5,3)}
    else if(what==='pot'){pot(B,x,y-0.12,z,ra(0.1,0.16),pick([IRON,[0.55,0.23,0.08]]))}
    else if(what==='herb'){B.cloth(JUTE).ring(x,y+0.1,z,0.022,0.009,6,true);const c=pick([[0.10,0.15,0.035],[0.24,0.19,0.06],[0.15,0.16,0.09],[0.15,0.09,0.11]]);B.m(MAT.LEAVES,c);for(let i=0;i<9;i++){const a=i*2.4,px=x+Math.cos(a)*(0.02+i*0.005),pz=z+Math.sin(a)*(0.02+i*0.005);k3(B,[x,y+0.1,z],[px,y-0.12,pz],[px+0.028,y-0.06,pz+0.02])}}
    else if(what==='basket'){const d=STRAW.map(v=>v*0.62);B.cloth(d).turned(x,y-0.3,z,[[0.085,0],[0.13,0.05],[0.14,0.16],[0.125,0.16],[0.11,0.05]],12);B.ring(x,y-0.14,z,0.138,0.012,12,true);B.rod([[x-0.13,y-0.14,z],[x-0.08,y+0.02,z],[x,y+0.1,z],[x+0.08,y+0.02,z],[x+0.13,y-0.14,z]],0.008);B.paint(BREAD).ball(x-0.04,y-0.15,z,0.07,0.04,0.055).ball(x+0.05,y-0.14,z+0.02,0.06,0.038,0.05)}
    else if(what==='coil'){B.cloth([0.45,0.32,0.13]);for(let j=0;j<3;j++)B.ring(x,y-0.1-j*0.028,z,0.17,0.022,10)}
    else if(what==='lantern'){B.glow(R()<0.65?[1,0.16,0.07]:[1,0.45,0.12]).at(x,y-0.1,z,0.14,0.19,0.14);B.gold().at(x,y+0.09,z,0.17,0.025,0.17).at(x,y-0.12,z,0.17,0.02,0.17)}
    else if(what==='cloth'){B.cloth(pick(CLOTHS));k.quad([x-0.22,cy-0.06,z],[x+0.22,cy-0.06,z],[x+0.22,y-0.35,z+0.04],[x-0.22,y-0.35,z+0.04]);k.quad([x-0.22,y-0.35,z+0.04],[x+0.22,y-0.35,z+0.04],[x+0.22,cy-0.06,z],[x-0.22,cy-0.06,z])}};
  const DRAW={
    *counter(it,L,D){
      if(trade==='barber'){   // a dresser: folded towels, bottles and the dish the coins go in
        B.wood(wood).at(0,0,0,L,0.9,D-0.1);B.m(MAT.MARBLE,[0.72,0.70,0.65]).at(0,0.9,0,L+0.08,0.05,D);
        for(const q of [-1,1]){B.wood(top).at(q*L/4,0.12,-D/2+0.045,L/2-0.14,0.66,0.02);B.gold().ball(q*0.07,0.5,-D/2+0.03,0.022)}
        for(let i=0;i<7;i++)shelfThing(B,R,-L/2+0.13+i*0.11,0.95,0.08-(i&1)*0.12,0.95);
        for(let i=0;i<4;i++)B.cloth(i===2?RED:CREAM).at(L/2-0.2,0.95+i*0.045,0,0.26,0.042,0.2);bowl(B,0.22,0.95,-0.12,PALETTE.gadinium);candle(B,L/2-0.45,0.95,0.08);return}
      B.wood(wood).at(0,0,0,L,0.95,D-0.1);B.wood(top).at(0,0.95,0,L+0.1,0.08,D+0.04);
      B.paint((trade==='jewels'?PURPLE:TRADE[trade].paint).map((v,i)=>v*0.45+[0.11,0.068,0.032][i]));const n=Math.round(L/0.6);for(let i=0;i<n;i++)B.at(-L/2+(i+0.5)*L/n,0.14,-D/2+0.04,L/n-0.14,0.66,0.02);
      // the scale, the ledger and its quill, the coin box, a bowl of coins
      const sx=L*0.33;B.gold().cyl(sx,1.03,0,0.1,0.06,0.04).rod([[sx,1.05,0],[sx,1.45,0]],0.018).rod([[sx-0.22,1.42,0],[sx+0.22,1.46,0]],0.012);
      for(const q of [-1,1]){const py=1.2+q*0.02;B.rod([[sx+q*0.21,1.42+q*0.02,0],[sx+q*0.21,py,0]],0.004);B.turned(sx+q*0.21,py-0.02,0,[[0.01,0],[0.09,0.025],[0.085,0.02]],9)}
      B.paint(HIDE).at(0.02,1.03,0.08,0.38,0.035,0.27);B.paint(CREAM).at(-0.07,1.065,0.08,0.17,0.008,0.24).at(0.11,1.065,0.08,0.17,0.008,0.24);B.rod([[0.14,1.08,0.08],[0.26,1.27,0.04]],0.008);bottle(B,0.29,1.03,0.14,BLACK,0.4);
      B.wood(WOODS[4]).at(-0.34,1.03,0.1,0.26,0.13,0.18);B.iron().at(-0.34,1.1,0.1,0.28,0.025,0.19);bowl(B,-0.3,1.03,-0.14,PALETTE.gadinium);
      row(B,stock,R,-L/2+0.08,-0.5,1.03,-0.05,0.36,1);
      if(L>2.6){T(pick(['candlestick','flowerjar','jug','oillamp']),-L/2+0.18,1.03,0.17,0.9);T(pick(['basket','linen','bookstack','board']),L*0.14,1.03,0.1,0.7)}T('mug',0.3,1.03,-0.2,0.85);
      B.iron().rod([[L/2+0.02,0.9,-0.1],[L/2+0.12,0.75,-0.1]],0.012)},
    *bar(it,L,D){
      B.wood(wood).at(0,0,0,L,1.05,D-0.12);B.wood(top).at(0,1.05,0,L+0.14,0.09,D+0.06);B.wood(WOODS[2]);for(let q=-L/2+0.1;q<L/2;q+=0.42)B.at(q,0.05,-D/2+0.05,0.08,0.96,0.03);
      B.gold().rod([[-L/2,0.2,-D/2-0.02],[L/2,0.2,-D/2-0.02]],0.025,6);
      // the taps
      for(const q of [-0.3,0,0.3]){B.gold().cyl(q,1.14,0.16,0.03,0.025,0.26,7).rod([[q,1.36,0.16],[q,1.36,0.02],[q,1.3,0.0]],0.018,5);B.wood(WOODS[2]).rod([[q,1.4,0.16],[q,1.52,0.16]],0.022,5)}
      for(let q=-L/2+0.2;q<L/2-0.15;q+=ra(0.28,0.55)){if(Math.abs(q)<0.45)continue;const v=R();if(v<0.45)tankard(B,q,1.14,ra(-0.12,0.1));else if(v<0.7)bottle(B,q,1.14,ra(-0.1,0.15));else if(v<0.85){bowl(B,q,1.14,0,pick([BREAD,[0.3,0.36,0.08]]))}else for(let i=0;i<3;i++){B.paint([0.55,0.68,0.72]).cyl(q+i*0.08,1.14,0.1,0.028,0.036,0.09,6,false)}}
      candle(B,-L/2+0.12,1.14,0.1)},
    *kegs(it,L,D){
      for(let q=-L/2+0.4;q<=L/2-0.3;q+=0.72){B.wood(WOODS[0]).at(q,0,0,0.6,0.35,0.5);const cy=0.68;B.wood(WOODS[1]);k.tube([[q,cy,0.3],[q,cy,0.05],[q,cy,-0.25],[q,cy,-0.32]],t=>0.27+Math.sin(t*Math.PI)*0.05,{seg:10});B.iron();for(const zz of [-0.22,0.18])B.ring(q,cy,zz,0.31,0.018,12);B.gold().rod([[q,cy-0.12,-0.32],[q,cy-0.12,-0.42],[q,cy-0.2,-0.43]],0.022);yield}
      for(const y of [1.45,1.95]){B.wood(top).box(-L/2,y,0.0,L/2,y+0.04,0.3);for(let q=-L/2+0.15;q<L/2-0.1;q+=0.19){if(y<1.6)bottle(B,q,y+0.04,0.18,R()<0.75?GOBUM:pick([[0.12,0.015,0.03],[0.03,0.09,0.04]]));else{tankard(B,q,y-0.24,0.1);B.iron().rod([[q,y,0.1],[q,y-0.07,0.1]],0.006)}}}},
    *backshelf(it,L){yield*shelves(L,Math.min(2.3,H-0.5))},
    *shelf(it,L){yield*shelves(L,trade==='books'?Math.min(2.4,H-0.4):trade==='jewels'?1.6:2.1,trade==='tavern'?'wine':trade)},
    *pantry(it,L){yield*shelves(L,2.0,'potter')},
    // a rack of pegs and rails with goods hung from it
    *rack(it,L){B.wood(WOODS[2]);for(const q of [-L/2,L/2])B.at(q,0,0,0.07,1.75,0.07).at(q,0,0,0.08,0.06,0.5);for(const y of [1.0,1.72])B.rod([[-L/2,y,0],[L/2,y,0]],0.028,5);
      if(trade==='cloth'){   // made clothes on hangers, seen edge on as they hang on a rail
        for(let x=-L/2+0.15,i=arr+1;x<L/2-0.1;x+=0.16,i++){hanger(B,x,1.7,0,true);garment(B,pick(CLOTHS),x,1.62,0,{len:i%3?ra(0.66,0.82):1.1,w:0.2,t:0.05,sideways:true});yield}return}
      const what={cloth:'cloth',butcher:'ham',fish:'fish',apothecary:'herb',rope:'coil',lanterns:'lantern',baker:'basket',flowers:'herb',potter:'pot',smith:'pot',general:'pot'}[trade]||'basket';
      for(let x=-L/2+0.18;x<L/2-0.1;x+=0.28)for(const y of [1.6,0.88]){if(what==='cloth'){B.cloth(pick(CLOTHS)).at(x,y-0.45,0,0.22,0.52,0.06)}else{if(what==='ham')B.paint(HAM).ball(x,y-0.22,0,0.09,0.18,0.07);else if(what==='fish')B.m(MAT.WIVER,[0.4,0.5,0.58]).ball(x,y-0.2,0,0.05,0.17,0.03);else if(what==='coil'){B.cloth([0.45,0.32,0.13]).ring(x,y-0.16,0,0.12,0.024,9)}else ware(B,stock,R,x,y-0.3,0,0.8);B.iron().rod([[x,y,0],[x,y-0.08,0]],0.005)}}},
    *island(it,L,D){bench(B,L,D,0.82,top);B.cloth(c2).at(0,0.82,0,L*0.45,0.008,D+0.02);
      // a stepped stand in the middle, goods round it, and more beneath
      B.wood(wood).at(0,0.828,0,L*0.6,0.16,D*0.34);for(let x=-L*0.3+0.14;x<L*0.3-0.08;x+=0.3)ware(B,stock,R,x,0.99,0,0.85);
      for(const e of [-1,1])for(let x=-L/2+0.18;x<L/2-0.12;x+=ra(0.28,0.42))if(R()<0.85){ware(B,stock,R,x,0.828,e*(D/2-0.13),0.75);if(R()<0.3)tag(x,0.82,e*(D/2+0.01))}
      crate(B,R,-L/4,0,0,0.4,null);sack(B,L/4,0,0,0.6)},
    *window(it,L){const y=P.sill-0.1;B.wood(top).box(-L/2,y,-0.12,L/2,y+0.05,0.14);B.wood(WOODS[2]);for(const q of [-L/2+0.08,L/2-0.08])B.at(q,0,0.06,0.07,y,0.1);
      B.cloth(c2).box(-L/2+0.02,y+0.05,-0.1,L/2-0.02,y+0.06,0.13);for(let x=-L/2+0.22;x<L/2-0.15;x+=0.34){const h=R()<0.4?0.14:0;if(h)B.wood(wood).at(x,y+0.05,0.02,0.22,h,0.18);ware(B,stock,R,x,y+0.06+h,0.02,0.85)}
      T('herbpot',-L/2+0.25,y+0.06,-0.04,0.6);T(pick(['flowerjar','candle','jug']),L/2-0.25,y+0.06,-0.03,0.7);
      // curtains tied back at both ends
      for(const q of [-1,1]){const x=q*(L/2-0.04);B.cloth(c2);for(const [y0,y1,w0,w1] of [[1.35,P.head+0.1,0.07,0.24],[y+0.07,1.35,0.13,0.07]]){const a=[x,y0,-0.1],b=[x-q*w0,y0,-0.1],c=[x-q*w1,y1,-0.1],d=[x,y1,-0.1];k.quad(a,b,c,d);k.quad(b,a,d,c)}B.gold().at(x-q*0.05,1.33,-0.11,0.12,0.04,0.03)}
      B.iron().rod([[-L/2,P.head+0.11,-0.1],[L/2,P.head+0.11,-0.1]],0.014)},
    *crates(it,L){stack(-L/2+0.28,0,3);if(L>0.9){stack(L/2-0.28,0.02,arr===1?1:2)}
      // one half unpacked
      if(L>1.3){crate(B,R,0,0,-0.02,0.42,stock);B.wood(WOODS[1]).rod([[0.22,0.02,-0.26],[0.02,0.42,-0.2]],0.035,4);B.cloth(STRAW);for(let i=0;i<8;i++)B.rod([[ra(-0.3,0.3),0.015,ra(-0.3,-0.2)],[ra(-0.3,0.3),0.015,ra(-0.3,-0.2)]],0.006)}},
    *sacks(it,L){const n=Math.max(2,Math.round(L/0.38));for(let i=0;i<n;i++){const x=-L/2+0.24+i*(L-0.48)/Math.max(1,n-1);sack(B,x,0,ra(-0.04,0.06),ra(0.85,1.05),i===1&&!tav)}if(L>0.9)sack(B,0,0.42,0.06,0.8);if(trade==='baker')B.paint(CREAM).k.disc(-L/2+0.3,0.006,-0.22,0.14,8)},
    *barrels(it,L){barrel(B,-L/2+0.27,0,0.04,0.27,0.82);barrel(B,L/2-0.24,0,-0.02,0.22,0.62);ware(B,stock,R,-L/2+0.27,0.82,0.04,1.1);for(let i=0;i<3;i++)B.paint(GOLD).rod([[L/2-0.3+i*0.06,0.64,-0.05],[L/2-0.27+i*0.06,1.0,0]],0.01)},
    *ladder(it){B.wood(WOODS[3]);const lean=0.34;for(const q of [-0.2,0.2])B.rod([[q,0,-lean],[q,2.15,0.05]],0.028,5);for(let y=0.25;y<2.1;y+=0.28)B.rod([[-0.2,y,-lean+(y/2.15)*(lean+0.05)],[0.2,y,-lean+(y/2.15)*(lean+0.05)]],0.018)},
    *broom(){B.wood(WOODS[3]).rod([[-0.05,0.3,-0.08],[0.06,1.42,0.08]],0.018,5);B.cloth(STRAW).turned(-0.07,0,-0.1,[[0.13,0],[0.08,0.2],[0.03,0.34],[0.001,0.34]],7);B.cloth(RED).ring(-0.052,0.27,-0.085,0.045,0.012,8,true)},
    *basket(){B.wood(STRAW).turned(0,0,0,[[0.19,0],[0.25,0.13],[0.22,0.13],[0.2,0.04]],10);B.cloth(RED).at(0,0.04,0,0.3,0.03,0.26);
      // the shop cat, curled up
      const c=pick([[0.55,0.28,0.08],[0.05,0.045,0.04],[0.35,0.33,0.30]]);B.cloth(c).ball(0.02,0.13,0.01,0.15,0.08,0.11,8,5).ball(-0.11,0.17,-0.04,0.065,0.06,0.06,7,4);for(const q of [-0.035,0.035])k3(B,[-0.11+q-0.02,0.21,-0.04],[-0.11+q+0.02,0.21,-0.04],[-0.11+q,0.26,-0.04]);B.rod([[0.14,0.11,0.02],[0.1,0.09,-0.11],[-0.03,0.09,-0.12]],0.022,5)},
    *stairs(it,L,D){const n=12,run=D/n,rise=Math.min(0.24,(H-0.3)/n*0.95);for(let i=0;i<n;i++){const z0=-D/2+i*run;B.wood(wood).box(-L/2,0,z0,L/2,(i+1)*rise-0.04,z0+run,'wentb');B.wood(top).box(-L/2-0.03,(i+1)*rise-0.05,z0-0.04,L/2+0.03,(i+1)*rise,z0+run)}
      for(const e of [-1,1]){B.wood(WOODS[2]).rod([[e*(L/2-0.04),0.9,-D/2],[e*(L/2-0.04),0.9+n*rise,D/2]],0.035,5);for(let i=0;i<n;i+=3)B.rod([[e*(L/2-0.04),(i+1)*rise,-D/2+(i+0.5)*run],[e*(L/2-0.04),(i+1)*rise+0.86,-D/2+(i+0.5)*run]],0.02)}},
    *backdoor(){B.wood(WOODS[2]).box(-0.56,0,-0.03,0.56,2.2,0.04);B.wood(WOODS[1],0.45).box(-0.46,0,-0.05,0.46,2.1,-0.03);B.wood(WOODS[0],0.4);for(const x of [-0.16,0.15])B.box(x,0,-0.055,x+0.012,2.1,-0.05);B.iron();for(const y of [0.4,1.6])B.box(-0.46,y,-0.06,0.3,y+0.07,-0.05);B.gold().ball(0.32,1.05,-0.08,0.04)},
    // ---- workrooms ----
    *oven(it,L,D){B.m(MAT.STONE,[0.36,0.15,0.08]).at(0,0,0,L,1.0,D);B.turned(0,1.0,0.05,[[0.72,0],[0.66,0.3],[0.42,0.55],[0.001,0.66]],14);B.m(MAT.STONE,[0.45,0.20,0.10]);const arc=[];for(let i=0;i<=10;i++){const a=Math.PI*i/10;arc.push([Math.cos(a)*0.36,1.02+Math.sin(a)*0.36,-D/2-0.01])}B.rod(arc,0.07,6);
      B.paint(BLACK,0.2).ball(0,1.02,-D/2+0.06,0.33,0.3,0.06,12,6);B.glow([1,0.42,0.08]).ball(0,1.06,-D/2,0.24,0.1,0.04);for(const q of [-0.12,0.02,0.14])B.paint(BREAD,0.9).ball(q,1.06,-D/2-0.04,0.07,0.045,0.06);
      B.m(MAT.STONE,[0.30,0.13,0.07]).at(0,1.6,0.1,0.34,H-1.6,0.34);
      // the peel, and split wood under
      B.wood(top).rod([[L/2+0.02,0.05,-D/2-0.02],[L/2-0.1,1.9,0]],0.025);B.at(L/2-0.11,1.9,0,0.3,0.02,0.34);for(let i=0;i<6;i++){const x=-0.4+(i%3)*0.3,y=0.1+(i/3|0)*0.13;B.wood(WOODS[3]);k.tube([[x,y,-D/2-0.02],[x+0.22,y,-D/2-0.02]],0.06,{seg:6})}},
    *trough(it,L,D){bench(B,L,D,0.62,WOODS[3]);B.wood(WOODS[1]);for(const e of [-1,1])B.box(-L/2,0.62,e*D/2-0.03,L/2,0.82,e*D/2+0.03).box(e*L/2-0.03,0.62,-D/2,e*L/2+0.03,0.82,D/2);
      for(let i=0;i<4;i++)B.paint([0.72,0.58,0.34]).ball(-L/2+0.22+i*(L-0.44)/3,0.68,ra(-0.08,0.08),ra(0.13,0.19),0.1,0.14,8,5);B.paint(CREAM).at(0,0.625,0,L-0.1,0.01,D-0.1);B.wood(WOODS[3]).rod([[-0.2,0.85,-D/2],[0.2,0.85,-D/2]],0.035,6)},
    *cooling(it,L,D){B.wood(WOODS[2]);for(const x of [-L/2,L/2])for(const z of [-D/2+0.04,D/2-0.04])B.at(x,0,z,0.05,1.9,0.05);for(let y=0.35;y<1.9;y+=0.38){B.wood(top);for(let z=-D/2+0.07;z<D/2;z+=0.1)B.box(-L/2,y,z,L/2,y+0.015,z+0.04,'tbn');row(B,'baker',R,-L/2+0.05,L/2-0.05,y+0.018,0,0.32,0.95);yield}},
    *coldrack(it,L){B.wood(WOODS[2]);for(const x of [-L/2,L/2])B.at(x,0,0.1,0.1,2.35,0.1);B.at(0,2.28,0.1,L,0.09,0.1);
      for(let x=-L/2+0.25;x<L/2-0.15;x+=ra(0.3,0.42)){const l=ra(0.1,0.35);B.iron().rod([[x,2.3,0.02],[x,1.95-l,0.02]],0.008);B.paint(HAM).ball(x,1.68-l,0.02,0.12,0.26,0.1,9,6);B.paint([0.55,0.36,0.24]).ball(x,1.52-l,0.02,0.07,0.09,0.06);B.paint(CREAM).rod([[x,1.9-l,0.02],[x,1.98-l,0.02]],0.028)}
      // salt chests under
      for(const x of [-L/4,L/4]){B.wood(WOODS[0]).at(x,0,0,L/2-0.15,0.42,0.5);B.paint(CREAM).at(x,0.42,0,L/2-0.25,0.03,0.4);ware(B,'butcher',R,x,0.45,0,0.9)}},
    *block(it,L,D){B.wood(WOODS[3]).cyl(0,0,0,0.33,0.36,0.85,12);B.iron().ring(0,0.7,0,0.345,0.015,14,true);B.m(MAT.WIVER,PALE).at(0.08,0.86,0,0.2,0.14,0.015);B.wood(WOODS[2]).rod([[0.18,0.98,0],[0.32,1.04,0]],0.022);ware(B,'butcher',R,-0.12,0.85,0.05,0.9)},
    *smokerack(it,L,D){B.m(MAT.STONE,[0.25,0.2,0.16]).at(0,0,0,L,0.35,D);B.paint(BLACK,0.3).at(0,0.35,0,L-0.25,0.02,D-0.18);B.glow([1,0.3,0.05]);for(let i=0;i<9;i++)B.ball(ra(-L/2+0.2,L/2-0.2),0.37,ra(-0.15,0.15),0.05,0.03,0.05,5,3);
      B.wood(WOODS[2]);for(const x of [-L/2+0.04,L/2-0.04])B.at(x,0.35,0,0.08,1.75,0.08);for(const y of [1.45,2.05]){B.wood(WOODS[2]).rod([[-L/2,y,0],[L/2,y,0]],0.025);for(let x=-L/2+0.18;x<L/2-0.1;x+=0.19){B.m(MAT.WIVER,[0.55,0.34,0.12]).ball(x,y-0.24,0,0.05,0.18,0.03);k3(B,[x,y-0.4,0],[x-0.06,y-0.5,0],[x+0.06,y-0.5,0]);B.iron().rod([[x,y,0],[x,y-0.08,0]],0.004)}yield}},
    *icetubs(it,L,D){for(const [x,r,c] of [[-L/2+0.36,0.34,[0.72,0.82,0.9]],[0.05,0.3,[0.78,0.76,0.72]],[L/2-0.28,0.26,[0.5,0.66,0.74]]]){tub(B,x,0,0,r,0.6,c);B.paint(c);for(let i=0;i<9;i++)B.at(x+ra(-r,r)*0.65,0.51,ra(-r,r)*0.65,0.07,0.05,0.07);for(let i=0;i<3;i++)ware(B,'fish',R,x+ra(-0.08,0.08),0.55,-0.1+i*0.1,0.85);yield}},
    *nets(it,L){B.cloth(JUTE);for(let i=0;i<=8;i++){const x=-L/2+i*L/8;B.rod([[x,2.3,0.1],[x*0.8,1.0+ra(0,0.3),0]],0.006)}for(let y=2.2;y>1.2;y-=0.2)B.rod([[-L/2,y,0.08],[0,y-0.1,0.02],[L/2,y,0.08]],0.006);B.paint(CLAY);for(let x=-L/2;x<=L/2;x+=L/4)B.ball(x,2.3,0.08,0.08,0.08,0.08)},
    *cutting(it,L,D){bench(B,L,D,0.88,WOODS[3]);B.cloth(c2).at(-0.15,0.88,0,L*0.62,0.012,D*0.8);B.cloth(c2).at(-0.15,0.4,-D/2-0.005,L*0.35,0.49,0.01);B.cloth(CREAM);k.tube([[L/2-0.4,0.95,-0.3],[L/2-0.4,0.95,0.3]],0.07,{seg:8});B.cloth(pick(CLOTHS));k.tube([[L/2-0.22,0.95,-0.32],[L/2-0.22,0.95,0.32]],0.07,{seg:8});
      B.iron().rod([[0,0.9,-0.1],[0.26,0.9,0.04]],0.009).rod([[0,0.9,0.04],[0.26,0.9,-0.1]],0.009).ring(0,0.9,-0.11,0.035,0.007,8,true).ring(0,0.9,0.06,0.035,0.007,8,true);B.wood(WOODS[2]).at(-0.4,0.89,D/2-0.12,0.7,0.012,0.04);
      for(let x=-L/2+0.2;x<L/2-0.2;x+=0.28){B.cloth(pick(CLOTHS));k.tube([[x,0.3,-D/2+0.1],[x,0.3,D/2-0.1]],0.1,{seg:6})}},
    *loom(it,L,D){B.wood(WOODS[1]);for(const x of [-L/2,L/2]){for(const z of [-D/2+0.1,D/2-0.1])B.at(x,0,z,0.11,z>0?2.0:1.0,0.11);B.at(x,0.45,0,0.09,0.1,D)}B.rod([[-L/2,1.98,D/2-0.1],[L/2,1.98,D/2-0.1]],0.06,8).rod([[-L/2,0.82,-D/2+0.1],[L/2,0.82,-D/2+0.1]],0.07,8);
      B.paint(CREAM);for(let x=-L/2+0.12;x<L/2-0.08;x+=0.07)B.rod([[x,1.96,D/2-0.12],[x,0.86,-D/2+0.14]],0.004,3);
      for(const [a,b,c] of [[0,0.16,c2],[0.16,0.22,GOLD],[0.22,0.4,c2]]){B.cloth(c);const P=t=>[0.84+t*1.14*0.9,-D/2+0.1+t*(D-0.2)*0.9];const [y0,z0]=P(a),[y1,z1]=P(b);k.quad([L/2-0.1,y0+0.015,z0],[-L/2+0.1,y0+0.015,z0],[-L/2+0.1,y1+0.015,z1],[L/2-0.1,y1+0.015,z1])}
      B.wood(WOODS[3]).rod([[-L/2,1.5,0.05],[L/2,1.5,0.05]],0.03,5).at(0.2,1.22,-0.02,0.28,0.05,0.07);bench(B,L*0.5,0.3,0.48,WOODS[2],0,-D/2-0.05)},
    *dyetubs(it,L){const C=[BLUE,RED,[0.75,0.45,0.03]];for(let i=0;i<3;i++){const x=-L/2+0.3+i*(L-0.6)/2;tub(B,x,0,0,0.29,0.6,C[i]);B.wood(WOODS[3]).rod([[x,0.45,0],[x+0.2,1.15,0.15]],0.018);yield}
      B.wood(WOODS[2]).rod([[-L/2,1.95,0.22],[L/2,1.95,0.22]],0.028);for(let i=0;i<3;i++){const x=-L/2+0.3+i*(L-0.6)/2;B.cloth(C[i]).at(x,0.95,0.22,0.4,1.0,0.025)}},
    *kiln(it,L,D){B.m(MAT.STONE,[0.40,0.17,0.09]).at(0,0,0,L,0.5,D);B.turned(0,0.5,0,[[D*0.55,0],[D*0.55,0.75],[D*0.45,1.1],[D*0.2,1.35],[0.14,1.45],[0.14,H-0.5]],14);B.paint(BLACK,0.2).ball(0,0.85,-D*0.53,0.24,0.28,0.05,10,6);B.glow([1,0.45,0.08]).ball(0,0.78,-D*0.56,0.16,0.14,0.03);B.iron().ring(0,0.86,-D*0.58,0.25,0.03,12);for(const x of [-L/2+0.14,L/2-0.14])ware(B,'potter',R,x,0.5,-0.2,1.3)},
    *wheel(it){B.wood(WOODS[2]).cyl(0,0.05,0,0.36,0.36,0.09,16);B.iron().ring(0,0.1,0,0.37,0.012,16,true);B.wood(WOODS[1]).cyl(0,0.14,0,0.05,0.05,0.5,8).cyl(0,0.64,0,0.21,0.21,0.04,14);for(const a of [0.3,2.6,4.2])B.rod([[Math.cos(a)*0.42,0,Math.sin(a)*0.42],[Math.cos(a)*0.06,0.45,Math.sin(a)*0.06]],0.035,5);
      B.paint([0.30,0.13,0.07]).turned(0,0.68,0,[[0.1,0],[0.13,0.08],[0.08,0.19],[0.1,0.24],[0.085,0.24]],11);bowl(B,0.3,0.45,0.2,[0.2,0.14,0.1]);B.wood(WOODS[2]).at(0.3,0,0.2,0.08,0.45,0.08);B.wood(top).cyl(0,0.42,-0.42,0.16,0.16,0.05,10).cyl(0,0,-0.42,0.04,0.06,0.42,6)},
    *drying(it,L,D){for(const y of [0.45,0.95,1.45]){B.wood(WOODS[3]).box(-L/2,y,-D/2,L/2,y+0.035,D/2);for(let x=-L/2+0.18;x<L/2-0.1;x+=0.27)if(R()<0.85){B.paint(pick([[0.34,0.16,0.09],[0.45,0.2,0.1],[0.25,0.19,0.15]])).turned(x,y+0.035,0,[[0.05,0],[ra(0.08,0.12),0.09],[0.05,ra(0.18,0.3)],[0.06,0.31]],7)}yield}B.wood(WOODS[2]);for(const x of [-L/2,L/2])B.at(x,0,0,0.05,1.6,D)},
    *clay(it,L){for(const [x,y,z] of [[-0.2,0,0],[0.22,0,0.06],[0,0.22,0]])B.paint([0.34,0.19,0.12]).ball(x,y+0.14,z,0.26,0.17,0.24,8,5);B.cloth(JUTE).at(-0.2,0.28,0,0.3,0.012,0.3);tub(B,L/2-0.18,0,-0.1,0.18,0.35,[0.2,0.24,0.26])},
    *press(it,L,D){bench(B,L,D,0.7,WOODS[0]);B.wood(WOODS[1]);for(const x of [-L/2+0.08,L/2-0.08])B.at(x,0.7,0,0.14,1.1,0.16);B.at(0,1.74,0,L,0.16,0.2);B.at(0,0.98,0,L-0.34,0.11,D-0.14);B.iron().cyl(0,1.09,0,0.045,0.045,0.85,9);for(let y=1.15;y<1.72;y+=0.07)B.ring(0,y,0,0.05,0.012,9,true);B.wood(WOODS[3]).rod([[-0.4,1.45,0],[0.4,1.45,0]],0.03,6);B.paint(CREAM).at(0,0.7,0,L-0.5,0.26,D-0.3);B.paint(HIDE).at(0,0.96,0,L-0.46,0.02,D-0.26)},
    *binding(it,L,D){bench(B,L,D,0.82,WOODS[3]);for(let i=0;i<3;i++){const x=-L/2+0.25+i*(L-0.5)/2;if(trade==='lanterns'){B.gold().at(x,0.82,0,0.2,0.02,0.2);for(const a of [-1,1])for(const b of [-1,1])B.rod([[x+a*0.09,0.83,b*0.09],[x+a*0.09,1.08,b*0.09]],0.008);B.glow([1,0.45,0.12]).at(x,0.85,0,0.1,0.14,0.1)}else{for(let j=0;j<3+i;j++)B.paint(pick([RED,BLUE,GREEN,HIDE,CREAM])).at(x+ra(-0.02,0.02),0.82+j*0.05,0.1,0.24,0.046,0.18);B.paint(CREAM).at(x,0.82,-0.18,0.26,0.01,0.2)}}
      B.iron().rod([[0.1,0.84,-0.15],[0.34,0.84,-0.2]],0.008);bowl(B,-0.25,0.82,-0.2,[0.5,0.4,0.2])},
    *drylines(it,L){for(const [y,z] of [[2.45,-0.05],[1.95,0.02]]){B.cloth(JUTE).rod([[-L/2,y,z],[0,y-0.05,z],[L/2,y,z]],0.006);for(let x=-L/2+0.2;x<L/2-0.1;x+=0.33){B.paint(pick([CREAM,CREAM,[0.62,0.55,0.4]])).at(x,y-0.45,z,0.26,0.4,0.008);B.paint(BLACK);for(let j=0;j<4;j++)B.at(x,y-0.38+j*0.07,z-0.006,0.18,0.012,0.002,'n');B.wood(WOODS[3]).at(x,y-0.08,z,0.03,0.07,0.03)}yield}},
    *nook(it,L){rug(B,0,-0.25,L,0.8,RED);for(const x of [-0.18]){B.cloth(GREEN).at(x,0.34,0,0.6,0.16,0.56).at(x,0.5,0.22,0.6,0.62,0.14);for(const e of [-0.33,0.33])B.cloth(GREEN).at(x+e,0.34,0,0.1,0.34,0.56);B.wood(WOODS[2]);for(const a of [-0.27,0.27])for(const b of [-0.22,0.22])B.at(x+a,0,b,0.07,0.34,0.07);B.cloth(GOLD).at(x,0.5,0.1,0.34,0.3,0.1)}
      B.wood(WOODS[1]).cyl(L/2-0.2,0,0.05,0.04,0.04,0.6,7).cyl(L/2-0.2,0.6,0.05,0.2,0.2,0.04,11);candle(B,L/2-0.25,0.64,0.08);for(let j=0;j<4;j++)B.paint(pick([RED,BLUE,HIDE])).at(L/2-0.14,0.64+j*0.04,-0.02,0.16,0.038,0.2)},
    *forge(it,L,D){B.m(MAT.STONE,[0.25,0.20,0.16]).at(0,0,0,L,0.85,D);B.paint(BLACK,0.3).at(0,0.85,-0.05,L-0.35,0.03,D-0.25);B.glow([1,0.3,0.05]);for(let i=0;i<14;i++)B.ball(ra(-0.4,0.4),0.89,ra(-0.2,0.15),ra(0.05,0.1),ra(0.03,0.07),ra(0.05,0.09),5,3);
      B.glow([1,0.65,0.15]);for(let i=0;i<4;i++){const x=ra(-0.3,0.3);B.turned(x,0.9,0,[[0.07,0],[0.04,0.14],[0.004,ra(0.2,0.34)]],5)}
      B.m(MAT.STONE,[0.20,0.16,0.13]).turned(0,1.55,0.05,[[0.75,0],[0.25,0.7],[0.22,H-1.55]],4);
      // the bellows
      B.cloth(HIDE).turned(-L/2-0.12,0.55,0,[[0.04,0],[0.22,0.12],[0.2,0.26],[0.02,0.32]],8);B.wood(WOODS[2]).rod([[-L/2-0.12,0.85,0],[-L/2-0.12,0.87,-0.55]],0.025).at(-L/2-0.12,0,0,0.3,0.55,0.3)},
    *anvil(it){B.wood(WOODS[2]).cyl(0,0,0,0.24,0.27,0.52,11);B.iron().at(0,0.52,0,0.3,0.09,0.2).at(0,0.61,0,0.16,0.14,0.12);B.m(MAT.WIVER,[0.16,0.18,0.22]).at(0,0.75,0,0.5,0.11,0.19);k.tube([[0.25,0.81,0],[0.45,0.81,0]],t=>0.065*(1-t)+0.008,{seg:7});B.glow([1,0.4,0.05]).at(-0.05,0.87,0,0.3,0.022,0.04);B.wood(WOODS[3]).rod([[0.12,0.89,-0.04],[0.2,0.89,-0.3]],0.018);B.iron().at(0.11,0.87,-0.03,0.15,0.07,0.08)},
    *quench(it,L,D){B.wood(WOODS[0]).box(-L/2,0,-D/2,L/2,0.6,D/2,'wens');B.box(-L/2,0,-D/2,L/2,0.08,D/2);B.paint([0.02,0.05,0.07]).at(0,0.5,0,L-0.1,0.03,D-0.1);B.iron();for(const y of [0.1,0.48])B.box(-L/2-0.01,y,-D/2-0.01,L/2+0.01,y+0.04,D/2+0.01,'wens');for(const x of [-0.14,0.05])B.rod([[x,0.4,0],[x+0.1,1.05,0.18]],0.013);B.paint(PALE).at(0.22,0.54,-0.1,0.12,0.02,0.12)},
    *weapons(it,L){B.wood(WOODS[2]);for(const y of [0.25,1.45])B.box(-L/2,y,0,L/2,y+0.09,0.1);for(const x of [-L/2,L/2])B.at(x,0,0.06,0.08,1.6,0.08);
      for(let x=-L/2+0.16,i=0;x<L/2-0.1;x+=0.21,i++){const v=i%3;B.wood(WOODS[3]).rod([[x,0.04,-0.14],[x,v?1.2:1.85,0]],0.018);B.m(MAT.WIVER,PALE);if(v===0)B.turned(x,1.84,0,[[0.045,0],[0.001,0.22]],4);else if(v===1)B.at(x,1.2,0,0.035,0.65,0.012).at(x,1.18,0,0.16,0.03,0.04);else B.at(x+0.06,1.14,0,0.15,0.16,0.02)}},
    *stands(it,L){for(let i=0;i<3;i++){const x=-L/2+0.32+i*(L-0.64)/2;B.wood(WOODS[2]).cyl(x,0,0,0.22,0.04,0.1,8).cyl(x,0,0,0.04,0.04,1.3,6).rod([[x-0.26,1.36,0],[x+0.26,1.36,0]],0.025);const m=pick([PALE,[0.50,0.42,0.28],[0.3,0.32,0.36]]);B.m(MAT.WIVER,m).turned(x,0.82,0,[[0.16,0],[0.22,0.3],[0.26,0.52],[0.08,0.64]],10);B.cloth(pick([RED,BLUE,GREEN])).turned(x,0.58,0,[[0.24,0],[0.17,0.26]],9);B.m(MAT.WIVER,m);helmet(B.k,x,1.48,0,1.1);yield}},
    *polisher(it){B.wood(WOODS[1]);for(const z of [-0.2,0.2])for(const x of [-0.28,0.28])B.rod([[x,0,z],[x*0.55,0.66,z]],0.035,5);B.m(MAT.STONE,[0.42,0.40,0.36]);k.tube([[0,0.68,-0.09],[0,0.68,0.09]],0.33,{seg:16});k.disc(0,0.68,-0.09,0.33,16);B.iron().rod([[0,0.68,-0.28],[0,0.68,0.26]],0.022).rod([[0,0.68,-0.28],[0.14,0.58,-0.28],[0.14,0.58,-0.38]],0.02);B.m(MAT.WIVER,PALE);helmet(B.k,0.42,0,0.2,1);B.paint([0.2,0.24,0.26]).at(0,0.3,0,0.5,0.1,0.16)},
    *still(it,L,D){bench(B,L,D,0.8,WOODS[0]);B.m(MAT.STONE,[0.36,0.15,0.08]).at(-0.4,0.8,0,0.46,0.2,0.46);B.glow([1,0.45,0.08]).at(-0.4,0.84,-0.235,0.2,0.1,0.01);const cu=[0.55,0.23,0.08];B.paint(cu).turned(-0.4,1.0,0,[[0.14,0],[0.25,0.2],[0.22,0.4],[0.08,0.55],[0.05,0.72],[0.001,0.74]],11);B.rod([[-0.4,1.7,0],[-0.1,1.72,0],[0.22,1.4,0]],0.028,6);
      for(let i=0;i<5;i++)B.ring(0.3,1.12+i*0.06,0,0.12,0.016,10,true);tub(B,0.3,0.8,0,0.19,0.34);bottle(B,0.58,0.8,-0.1,GOBUM,1.2);bottle(B,0.72,0.8,0.08,[0.3,0.55,0.2]);for(let x=-L/2+0.2;x<L/2-0.1;x+=0.25)ware(B,'apothecary',R,x,0.23,0,1)},
    *mortar(it,L,D){bench(B,L,D,0.82,WOODS[3]);B.m(MAT.STONE,[0.45,0.42,0.38]).turned(-0.2,0.82,0,[[0.09,0],[0.14,0.13],[0.11,0.13],[0.04,0.06]],10);B.wood(WOODS[2]).rod([[-0.2,0.9,0],[-0.07,1.08,0.04]],0.025);for(const x of [0.2,0.45])bowl(B,x,0.82,0.1,pick([[0.3,0.36,0.08],[0.5,0.28,0.05],[0.35,0.06,0.1]]));B.paint(HIDE).at(0.1,0.82,-0.17,0.34,0.03,0.24);B.paint(CREAM).at(0.1,0.85,-0.17,0.3,0.008,0.21);candle(B,-L/2+0.12,0.82,0.18);for(let i=0;i<4;i++)ware(B,'apothecary',R,-L/2+0.15+i*0.11,0.82,-0.2,0.7)},
    *herbrack(it,L){B.wood(WOODS[2]).box(-L/2,2.1,0,L/2,2.17,0.1).box(-L/2,1.5,0,L/2,1.56,0.1);for(const x of [-L/2,L/2])B.at(x,0,0.06,0.07,2.2,0.07);for(let x=-L/2+0.16;x<L/2-0.1;x+=0.23)for(const y of [1.98,1.38]){const c=trade==='flowers'?pick([[0.6,0.05,0.1],[0.75,0.45,0.05],[0.3,0.1,0.45],[0.5,0.3,0.1]]):pick([[0.10,0.15,0.035],[0.24,0.19,0.06],[0.15,0.16,0.09],[0.17,0.10,0.14]]);B.m(MAT.LEAVES,c);for(let i=0;i<5;i++){const a=i*TAU/5,px=x+Math.cos(a)*0.08,pz=-0.02+Math.sin(a)*0.05;k3(B,[x,y+0.1,0],[px,y-0.24,pz],[px+0.055,y-0.16,pz-0.03])}B.cloth(JUTE).ring(x,y+0.08,0,0.02,0.008,6,true)}},
    *caskrack(it,L,D){B.wood(WOODS[2]);for(const x of [-L/2,0,L/2])B.at(x,0,0,0.09,1.7,D-0.2);for(const y of [0.12,0.95])B.box(-L/2,y,-D/2+0.1,L/2,y+0.08,D/2-0.1);const n=Math.max(1,Math.floor(L/0.72));for(let j=0;j<2;j++)for(let i=0;i<n;i++){const x=-L/2+(i+0.5)*L/n,y=0.5+j*0.83;B.wood(WOODS[(i+j)%2]);k.tube([[x,y,-D/2+0.06],[x,y,0],[x,y,D/2-0.06]],t=>0.27+Math.sin(t*Math.PI)*0.05,{seg:10});k.disc&&B.paint(WOODS[3]).ball(x,y,-D/2+0.06,0.26,0.26,0.02,10,3);B.iron().ring(x,y,-D/2+0.14,0.29,0.016,10);B.gold().rod([[x,y-0.12,-D/2],[x,y-0.14,-D/2-0.08]],0.02);yield}},
    *hatch(){B.wood(WOODS[2]).at(0,0,0,0.98,0.03,0.98);B.wood(WOODS[1]);for(let x=-0.36;x<0.4;x+=0.24)B.at(x,0.028,0,0.22,0.012,0.86);B.iron().at(0,0.04,-0.28,0.7,0.012,0.07).at(0,0.04,0.28,0.7,0.012,0.07).ring(0.3,0.06,0,0.09,0.018,10,true)},
    *jewelbench(it,L,D){bench(B,L,D,0.9,WOODS[4]);B.wood(WOODS[0]).box(-L/2,0.9,D/2-0.1,L/2,1.25,D/2);B.cloth(PURPLE).at(0,0.9,-0.05,0.6,0.01,0.34);for(let i=0;i<6;i++)B.m(MAT.FADDRAS,pick([[0.8,0.05,0.05],[0.05,0.3,0.9],[0.05,0.7,0.2],[0.6,0.1,0.8]]),-0.6).ball(-0.24+i*0.09,0.93,ra(-0.15,0.05),0.022,0.02,0.022,5,3);
      // the lens on its arm
      B.gold().rod([[0.45,0.9,0.15],[0.4,1.3,0.1],[0.2,1.25,-0.05]],0.014).ring(0.14,1.22,-0.08,0.11,0.018,14);B.paint([0.55,0.72,0.8]).ball(0.14,1.22,-0.08,0.095,0.095,0.012,12,4);candle(B,-L/2+0.14,0.9,0);for(let x=-L/2+0.12;x<L/2;x+=0.16)B.iron().rod([[x,1.2,D/2-0.12],[x,1.02,D/2-0.12]],0.008);B.wood(top).cyl(0,0.45,-D/2-0.1,0.17,0.17,0.05,10).cyl(0,0,-D/2-0.1,0.04,0.06,0.45,6)},
    *strongbox(it,L,D){B.iron().at(0,0.08,0,L-0.08,0.72,D-0.06);B.paint([0.11,0.12,0.14]).at(0,0.14,-D/2+0.02,L-0.2,0.6,0.02);B.gold();for(const x of [-L/2+0.14,L/2-0.14])for(const y of [0.2,0.66])B.ball(x,y,-D/2,0.03);B.ring(0,0.45,-D/2-0.01,0.1,0.02,12).rod([[-0.09,0.45,-D/2-0.01],[0.09,0.45,-D/2-0.01]],0.012);B.iron();for(const x of [-L/2+0.1,L/2-0.1])B.at(x,0,0,0.12,0.08,D-0.1);B.wood(WOODS[4]).at(0.1,0.8,0,0.34,0.18,0.26)},
    *spinwheel(it){B.wood(WOODS[1]).ring(-0.1,0.72,0,0.42,0.035,18);for(let i=0;i<6;i++){const a=i*TAU/6;B.rod([[-0.1,0.72,0],[-0.1+Math.cos(a)*0.42,0.72+Math.sin(a)*0.42,0]],0.018)}for(const q of [-0.3,0.1])B.rod([[q,0,-0.2],[-0.1,0.72,0],[q,0,0.2]],0.035,5);B.at(0.38,0,0,0.09,0.8,0.09);B.cloth(STRAW).ball(0.38,0.92,0,0.09,0.15,0.09);B.rod([[0.36,0.9,0],[-0.1,1.14,0]],0.008)},
    *ropewalk(it,L){B.wood(WOODS[2]);for(const x of [-L/2+0.08,L/2-0.08]){B.at(x,0,0,0.12,1.15,0.3);for(let i=0;i<3;i++)B.iron().ring(x,0.62+i*0.2,-0.02,0.04,0.012,8)}B.cloth([0.55,0.42,0.18]);for(let i=0;i<3;i++){const y=0.62+i*0.2;B.rod([[-L/2+0.1,y,-0.05],[0,y-0.06,-0.05],[L/2-0.1,y,-0.05]],0.016+i*0.008,5)}for(let j=0;j<4;j++)B.ring(-L/2+0.45+j*0.12,0.03+j%2*0.05,0,0.16,0.026,10,true)},
    *coils(it,L){for(let i=0,x=-L/2+0.26;x<L/2-0.1;x+=0.48,i++){B.cloth(pick([[0.45,0.32,0.13],[0.30,0.20,0.09],[0.55,0.45,0.25]]));for(let j=0;j<5-i;j++)B.ring(x,0.04+j*0.065,0,0.22-j*0.008,0.035,10,true);yield}},
    *heap(it,L,D){const kinds=['potter','books','lanterns','smith','armor','cloth'];crate(B,R,-L*0.25,0,0.05,0.5);crate(B,R,L*0.22,0,0.02,0.44);barrel(B,L/2-0.2,0,0.1,0.2,0.55);
      // a chair on its back, a wheel, a frame with nothing in it
      B.wood(pick(WOODS)).at(-L*0.2,0.33,0.02,0.44,0.05,0.42);for(const a of [-0.19,0.19])B.rod([[-L*0.2+a,0.36,-0.17],[-L*0.2+a,0.85,-0.22]],0.022).rod([[-L*0.2+a,0.36,0.17],[-L*0.2+a,0.92,0.2]],0.022);B.wood(WOODS[1]).ring(L*0.05,0.4,-D/2+0.08,0.36,0.03,12);B.gold().ring(L*0.18,0.95,0.2,0.24,0.03,4);yield;
      for(let i=0;i<20;i++){const x=ra(-L/2+0.15,L/2-0.15),y=ra(0,1)<0.4?0:ra(0.3,0.36)+(Math.abs(x+L*0.25)<0.2?0:0);ware(B,pick(kinds),R,x,y,ra(-D/2+0.12,D/2-0.12)*(y?0.6:1),ra(0.7,1.25))}B.wood(WOODS[2]).rod([[L/2-0.1,0,-0.1],[L*0.1,1.6,0.25]],0.025)},
    *potting(it,L,D){bench(B,L,D,0.85,WOODS[1]);B.wood(WOODS[1]).box(-L/2,0.85,D/2-0.06,L/2,1.05,D/2);B.paint([0.09,0.05,0.025]).ball(-L/4,0.86,0.05,0.24,0.09,0.2);for(let x=0.0;x<L/2-0.1;x+=0.24)ware(B,'flowers',R,x,0.85,ra(-0.1,0.1),ra(0.8,1.1));for(let i=0;i<3;i++)B.paint(CLAY).turned(-L/2+0.14,0.85+i*0.07,-0.15,[[0.06,0],[0.09,0.11]],8);B.wood(WOODS[3]).rod([[-L/4,0.9,-0.1],[-L/4+0.25,0.93,-0.22]],0.018);for(let x=-L/2+0.25;x<L/2-0.2;x+=0.35)B.paint(CLAY).turned(x,0.19,0,[[0.08,0],[0.13,0.2],[0.11,0.2]],8)},
    *buckets(it,L,D){for(let i=0,x=-L/2+0.2;x<L/2-0.15;x+=0.34,i++){const z=i&1?0.14:-0.12,h=i&1?0.5:0.32;B.m(MAT.WIVER,[0.24,0.28,0.3]).turned(x,0,z,[[0.11,0],[0.15,h],[0.13,h]],9);B.m(MAT.LEAVES,[0.07,0.17,0.04]).ball(x,h+0.12,z,0.15,0.15,0.13,6,4);const c=pick([[0.65,0.03,0.05],[0.75,0.30,0.40],[0.80,0.55,0.05],[0.70,0.68,0.60],[0.35,0.08,0.5]]);B.paint(c);for(let j=0;j<6;j++)B.ball(x+ra(-0.13,0.13),h+ra(0.18,0.34),z+ra(-0.11,0.11),0.045,0.04,0.045,4,3);yield}},
    // ---- office and bed corner ----
    *desk(it,L,D){bench(B,L,D,0.78,WOODS[4]);B.wood(WOODS[4]).at(L/2-0.24,0.4,0,0.36,0.32,D-0.1);B.paint(HIDE).at(-0.1,0.78,-0.08,0.42,0.03,0.3);B.paint(CREAM).at(-0.2,0.81,-0.08,0.19,0.006,0.27).at(0.01,0.81,-0.08,0.19,0.006,0.27);candle(B,L/2-0.15,0.78,0.1);bottle(B,0.2,0.78,0.08,BLACK,0.45);B.paint(CREAM).rod([[0.2,0.9,0.08],[0.3,1.1,0.02]],0.008);for(let j=0;j<3;j++)B.paint(pick([RED,GREEN,BLUE])).at(-L/2+0.18,0.78+j*0.045,0.08,0.22,0.042,0.17);bowl(B,0.3,0.78,-0.16,PALETTE.gadinium);
      B.wood(wood).at(0,0.44,-D/2-0.12,0.42,0.05,0.4).at(0,0.49,-D/2-0.3,0.42,0.5,0.05);for(const a of [-0.17,0.17])for(const b of [-0.27,0.04])B.at(a,0,-D/2-0.12+b*0.9,0.045,0.44,0.045)},
    *chest(it,L,D){B.wood(WOODS[0]).at(0,0,0,L-0.1,0.45,D-0.06);B.wood(WOODS[1]);k.tube([[-L/2+0.05,0.45,0],[L/2-0.05,0.45,0]],D*0.42,{seg:8,caps:true});B.iron();for(const x of [-L/3,L/3])B.at(x,0,0,0.06,0.47,D-0.02);B.gold().at(0,0.32,-D/2+0.01,0.1,0.13,0.02)},
    *bed(it,L,D){B.wood(WOODS[0]).at(0,0.18,0,L,0.22,D);for(const x of [-L/2+0.05,L/2-0.05])for(const z of [-D/2+0.05,D/2-0.05])B.at(x,0,z,0.1,x<0?0.95:0.6,0.1);B.wood(WOODS[1]).at(-L/2+0.03,0.4,0,0.06,0.5,D);B.cloth(LINEN).at(0,0.4,0,L-0.14,0.14,D-0.08);B.cloth(c2).at(0.22,0.54,0,L-0.62,0.05,D-0.04);B.cloth(c2).at(0.22,0.3,-D/2+0.02,L-0.62,0.26,0.02);B.cloth(CREAM).ball(-L/2+0.32,0.6,0,0.2,0.09,0.3,8,4);B.cloth(GOLD).at(L/4,0.59,0,0.14,0.012,D)},
    *washtub(it){tub(B,0,0.0,0,0.3,0.48,[0.25,0.35,0.4]);B.cloth(LINEN).ball(0.08,0.43,0.04,0.14,0.07,0.12).at(-0.24,0.28,-0.1,0.1,0.2,0.16);B.paint(CLAY).turned(0.3,0,-0.14,[[0.07,0],[0.12,0.13],[0.06,0.26],[0.08,0.3]],9);for(let i=0;i<3;i++)bowl(B,-0.3,0.02+i*0.045,-0.2)},
    *rug(it,L,D){rug(B,0,0,L,D,c2)},
    // ---- taverns ----
    *hearth(it,L){const st=[0.34,0.27,0.19],big=it.big;B.shade=0.7;
      B.m(MAT.STONE,st).box(-1.1,0,-0.34,-0.72,1.45,0.34).box(0.72,0,-0.34,1.1,1.45,0.34).box(-1.1,0,-0.34,1.1,0.12,0.34);B.m(MAT.STONE,[0.09,0.06,0.045],0,0.3).box(-0.72,0.12,0.28,0.72,1.2,0.34,'n');
      B.m(MAT.STONE,st).box(-1.1,1.2,-0.34,1.1,1.5,0.34);B.wood(WOODS[2]).box(-1.22,1.5,-0.42,1.22,1.6,0.34);B.m(MAT.STONE,st.map(v=>v*0.85)).turned(0,1.6,0.05,[[0.72,0],[0.42,0.55],[0.4,H-1.6]],4);
      B.wood(WOODS[2]);for(const [a,b] of [[-0.4,0.3],[-0.25,-0.35],[0.1,0.05]])k.tube([[a,0.18,0.05+b*0.2],[b+0.1,0.3,-0.05]],0.07,{seg:6});
      for(let i=0;i<11;i++){const q=ra(-0.42,0.42),h=ra(0.2,0.55)*(1-Math.abs(q)),r=ra(0.06,0.12);B.glow(i%3?[1,0.45,0.08]:[1,0.75,0.2]).turned(q,0.18,ra(-0.08,0.1),[[r,0],[r*0.7,h*0.45],[0.004,h]],5)}
      B.iron().rod([[-0.5,0.95,-0.05],[0.5,0.95,-0.05]],0.014);pot(B,0,0.55,-0.05,0.22);B.iron().rod([[0,0.82,-0.05],[0,0.95,-0.05]],0.008);
      if(big){for(const x of [-0.45,0.42]){B.iron().rod([[x,0.95,-0.05],[x,0.8,-0.05]],0.008);pot(B,x,0.62,-0.05,0.12,[0.55,0.23,0.08])}B.iron().rod([[-0.9,1.38,-0.4],[0.9,1.38,-0.4]],0.012);for(const x of [-0.7,-0.45,0.5,0.75])pot(B,x,1.1,-0.42,0.11,[0.55,0.23,0.08])}
      for(const [q,h] of [[-0.8,0.22],[-0.5,0.16],[0.75,0.3]])ware(B,'potter',R,q,1.6,-0.1,h*3.6);T('kettle',-0.95,0.12,-0.42,0.9);T('bellows',0.92,0.12,-0.4);T('jug',0.1,1.6,-0.2,0.9);T('candlestick',0.38,1.6,-0.2,0.85);T('plate',-0.2,1.6,-0.15)},
    *table(it,L,D){B.wood(top).at(0,0.72,0,L,0.08,D);B.wood(wood);for(const q of [-1,1])B.at(0,0,q*(D/2-0.25),L-0.25,0.72,0.09);B.box(-0.04,0.25,-D/2+0.25,0.04,0.33,D/2-0.25);
      for(let q=-D/2+0.24;q<D/2-0.1;q+=0.48)for(const e of [-0.21,0.21])if(R()<0.8)meal(B,R,e,0.8,q+ra(-0.06,0.06));candle(B,0,0.8,0)},
    *bench(it,L,D){B.wood(wood).at(0,0.42,0,L,0.07,D);for(const q of [-1,1])B.at(0,0,q*(D/2-0.2),L-0.06,0.42,0.08)},
    *round(){B.wood(top).cyl(0,0.72,0,0.42,0.42,0.06,14);B.wood(wood).cyl(0,0,0,0.09,0.07,0.72,8).cyl(0,0,0,0.26,0.2,0.05,10);for(const [x,z] of [[-0.19,0.04],[0.15,0.17],[0.08,-0.2]])meal(B,R,x,0.78,z);T(pick(['candlestick','jug','oillamp','candle']),0,0.78,0,0.8)},
    *stool(){B.wood(top).cyl(0,0.43,0,0.18,0.18,0.06,10);for(let i=0;i<3;i++){const a=i*TAU/3;B.wood(wood).rod([[Math.cos(a)*0.15,0,Math.sin(a)*0.15],[Math.cos(a)*0.08,0.43,Math.sin(a)*0.08]],0.028)}},
    *booth(it,L,D){for(const q of [-1,1]){const bz=q*(D/2-0.2);B.wood(wood).box(-L/2,0,bz-0.2,L/2,0.44,bz+0.2);B.wood(top).box(-L/2,0.44,bz-0.22,L/2,0.5,bz+0.22);B.cloth(RED).at(0,0.5,bz,L-0.2,0.04,0.3);
        B.wood(wood).box(-L/2,0.5,bz+q*0.12,L/2,1.45,bz+q*0.2);B.wood(WOODS[2]).box(-L/2-0.03,1.45,bz+q*0.09,L/2+0.03,1.54,bz+q*0.23);for(const e of [-L/2,L/2-0.08])B.box(e,0,bz-0.2,e+0.08,0.78,bz+0.2)}
      B.wood(top).at(0,0.72,0,L-0.3,0.07,0.6);B.wood(wood).at(0,0,0,0.12,0.72,0.12);meal(B,R,-0.25,0.79,-0.12);meal(B,R,0.28,0.79,0.1);candle(B,0,0.79,0)},
    *settle(it,L,D){B.wood(wood).at(0,0,0.05,L,0.42,D-0.12);B.cloth(c2).at(0,0.42,0,L-0.08,0.08,D-0.1);B.wood(wood).at(0,0.42,D/2-0.06,L,0.8,0.1);B.wood(WOODS[2]);for(const e of [-L/2+0.04,L/2-0.04])B.at(e,0,0,0.09,0.72,D);for(const x of [-L/4,L/4])B.cloth(pick(CLOTHS)).ball(x,0.66,D/2-0.2,0.2,0.17,0.08,8,4)},
    *casks(it,L){barrel(B,-0.3,0,0,0.3,0.86);barrel(B,0.34,0,0.04,0.24,0.62);barrel(B,-0.28,0.86,0,0.2,0.46);tankard(B,0.3,0.62,-0.05)},
    *woodpile(it,L,D){for(let y=0;y<4;y++)for(let x=-L/2+0.09+(y&1)*0.07;x<L/2-0.07;x+=0.15){const c=pick([WOODS[3],WOODS[1],[0.34,0.22,0.11]]),yy=0.09+y*0.13;B.wood(c);k.tube([[x,yy,-D/2+0.04+ra(0,0.05)],[x,yy,D/2-0.04]],0.072,{seg:6});B.paint([0.55,0.38,0.18]).ball(x,yy,-D/2+0.04,0.062,0.062,0.012,6,3)}B.iron().rod([[L/2+0.02,0,-0.1],[L/2-0.08,0.7,0.1]],0.018).at(L/2-0.08,0.66,0.1,0.14,0.09,0.03)},
    *pegs(it,L){B.wood(WOODS[2]).box(-L/2,1.7,-0.01,L/2,1.82,0.06);for(let x=-L/2+0.18,i=0;x<L/2-0.1;x+=0.36,i++){if(i%3!==2)cloak(B,x,1.72,pick([[0.10,0.13,0.20],[0.22,0.12,0.06],[0.09,0.14,0.08],[0.3,0.05,0.04]]));else{B.iron().rod([[x,1.76,0],[x,1.76,-0.09]],0.012);B.cloth(HIDE).turned(x,1.74,-0.08,[[0.17,0],[0.08,0.04],[0.07,0.12],[0.001,0.13]],9)}}},
    *lute(it){k.push({y:1.75,z:0.01});B.wood([0.45,0.25,0.09]).ball(0,-0.16,-0.07,0.2,0.25,0.07,10,7);B.paint(BLACK).ball(0,-0.11,-0.14,0.055,0.055,0.008,10,3);B.wood(WOODS[2]).at(0,0.06,-0.08,0.055,0.46,0.035);B.at(0,0.5,-0.04,0.08,0.14,0.035);B.paint(CREAM);for(const x of [-0.015,0.015])B.rod([[x,-0.3,-0.15],[x,0.52,-0.1]],0.003,3);B.iron().rod([[-0.08,0.42,0],[0,0.42,-0.1],[0.08,0.42,0]],0.01);k.pop()},
    *trophies(it,L){DECOR[theme[it.second?1:0]](B,R)},
    *curtain(it){const d=1.15;B.iron().rod([[0,2.2,-d/2-0.1],[0,2.2,d/2+0.1]],0.018);B.cloth(c2);for(const [z0,z1] of [[-d/2,-d/2+0.34],[d/2-0.2,d/2]])for(let z=z0;z<z1-0.01;z+=0.085){k.tube([[0,2.18,z+0.04],[0,1.1,z+0.04+(z<0?-0.06:0.04)],[0,0.04,z+0.04]],0.055,{seg:5,caps:false})}},
    *stage(it,L,D){B.wood(WOODS[1],0.8).at(0,0,0,L,it.h,D);B.wood(WOODS[2]).box(-L/2-0.03,it.h-0.05,-D/2-0.03,L/2+0.03,it.h+0.005,D/2+0.03,'wens');B.cloth(RED).at(0,it.h,0,L-0.5,0.012,D-0.5);const q=it.side*0.55;B.wood(wood).cyl(q,it.h,-0.45,0.17,0.17,0.45,9)},
    *beamhams(it,L){for(let x=-L/2,i=0;x<=L/2;x+=0.34,i++)hang(x,H-0.62-ra(0,0.2),(i&1)*0.25,['ham','pot','garlic','herb','pot','ham','herb'][i%7])},
    *dough(it,L,D){bench(B,L,D,0.82,WOODS[3]);B.paint(CREAM).at(-0.1,0.82,0,L*0.6,0.008,D-0.15);B.paint([0.72,0.58,0.34]).ball(-0.15,0.89,0,0.18,0.09,0.15,9,5);B.wood(WOODS[1]).rod([[0.1,0.86,-0.2],[0.45,0.86,-0.1]],0.035,6);for(let i=0;i<3;i++)ware(B,'baker',R,L/2-0.2,0.82,-0.22+i*0.22,0.8);ware(B,'butcher',R,-L/2+0.2,0.82,0.12,0.8);B.m(MAT.WIVER,PALE).at(-L/2+0.25,0.825,-0.2,0.25,0.008,0.035);bowl(B,0.25,0.82,0.18,[0.3,0.36,0.08]);for(let i=0;i<5;i++)B.paint([0.5,0.22,0.05]).ball(0.4+ra(-0.1,0.1),0.85,0.15+ra(-0.08,0.08),0.035,0.03,0.035,5,3);pot(B,-L/4,0.22,0,0.18);T('pan',L/4,0.22,0);T('ladle',0.02,0.82,0.28);T('waterjar',L/2+0.04,0,D/2-0.1,0.75);T('oillamp',-L/2+0.12,0.82,-0.28)},
    *highshelf(it,L){for(const [y,q] of [[1.5,0.95],[1.98,0.75]]){B.wood(top).box(-L/2,y,-0.13,L/2,y+0.04,0.13);for(const x of [-L/2+0.12,L/2-0.12])B.iron().rod([[x,y-0.22,0.12],[x,y,-0.06]],0.012);row(B,tav?(y<1.6?'wine':'potter'):stock,R,-L/2+0.04,L/2-0.04,y+0.04,0,0.3,q*0.85);yield}},
    // the trade's leavings on the floor, and a bucket
    *litter(it,L,D){const C={baker:CREAM,butcher:STRAW,fish:PALE,cloth:c2,potter:[0.34,0.19,0.12],books:CREAM,barber:STRAW,smith:BLACK,lanterns:GOLD,apothecary:[0.10,0.15,0.035],wine:STRAW,jewels:BLACK,armor:PALE,rope:STRAW,secondhand:JUTE,general:STRAW,flowers:LEAF,tavern:STRAW}[trade]||STRAW;
      B.paint(C);for(let i=0;i<34;i++){const x=ra(-L/2,L/2),z=ra(-D/2,D/2),a=ra(0,3.2),l=ra(0.02,0.09),y=0.004+i*0.0001;k.tri([x-Math.cos(a)*l,y,z-Math.sin(a)*l],[x+Math.sin(a)*l*0.3,y,z-Math.cos(a)*l*0.3],[x+Math.cos(a)*l,y,z+Math.sin(a)*l])}},
    *outseat(){},
    // a low cupboard with what a household keeps on it
    *cupboard(it,L,D){B.wood(wood).at(0,0,0,L,0.86,D-0.04);B.wood(top).at(0,0.86,0,L+0.06,0.05,D+0.02);for(const q of [-1,1]){B.wood(top).at(q*L/4,0.1,-D/2+0.015,L/2-0.12,0.64,0.015);B.gold().ball(q*0.06,0.46,-D/2,0.02)}
      T(tav?'jug':'linen',-L*0.3,0.91,0,tav?1:0.9);T(pick(['basket','waterjar','cheese','bowl']),0,0.91,0.02,0.55);T(pick(['candlestick','oillamp','jug']),L*0.3,0.91,0,0.85);T('mug',L*0.15,0.91,-0.12);T('bucket',L/2-0.2,0,-D/2-0.02,0.7)},
    *wallshelf(it,L){k.push({z:0.06});T('shelf',0,1.55,0,Math.min(1,L/1.15));k.pop();T('herbs',-0.3,1.5,-0.08,0.7);T('onions',0.34,1.5,-0.06,0.6)},
    *hangings(it){k.push({z:0.04});T(it.what,0,it.what==='painting'||it.what==='mirror'?1.65:1.6,0);k.pop()},
  };
  DRAW.pier=function*(it){B.shade=0.9;mirrorUnit(B,R,{glass:it.glass||'face',panel:it.panel,drape:it.drape?c2:null});yield};
  // ---- a clothier's: the dressing room and the made clothes (made-up colors: the trade's own and the city's cloth) ----
  const GARBS=[RED,BLUE,GREEN,PURPLE,[0.55,0.36,0.08],[0.62,0.55,0.4],[0.07,0.2,0.22],[0.3,0.12,0.05]];
  const garb=i=>GARBS[((i%GARBS.length)+GARBS.length)%GARBS.length];
  DRAW.hooks=function*(it,L){B.wood(WOODS[2]).box(-L/2,1.72,0.02,L/2,1.86,0.09);B.gold();for(let x=-L/2+0.2,i=arr+2;x<L/2-0.1;x+=0.44,i++){B.gold().rod([[x,1.8,0.02],[x,1.78,-0.06],[x,1.73,-0.08]],0.012,5);
      if(i%3===0){B.cloth(HIDE).turned(x,1.66,-0.07,[[0.19,0],[0.1,0.025],[0.085,0.11],[0.001,0.13]],11);B.cloth(garb(i)).ring(x,1.7,-0.07,0.093,0.012,11,true)}
      else garment(B,garb(i*5),x,1.73,-0.05,{len:i&1?1.2:0.8,w:0.2,t:0.05})}yield};
  DRAW.folded=function*(it,L,D){bench(B,L,D,0.62,WOODS[3]);for(const [x,n,j] of [[-L*0.26,5,0],[L*0.22,3,3]])for(let i=0;i<n;i++){const c=garb(i+j+arr),w=0.34-(i&1)*0.02,y=0.62+i*0.052;B.cloth(c).at(x+ra(-0.01,0.01),y,0,w,0.046,D-0.14);B.cloth(c.map(v=>v*0.6)).at(x,y+0.02,-(D-0.14)/2-0.003,w-0.03,0.006,0.004)}
    for(let i=0;i<2;i++){B.cloth(garb(i+4));k.tube([[-L/2+0.08,0.25+i*0.001,-D/2+0.14+i*0.16],[L/2-0.08,0.25,-D/2+0.14+i*0.16]],0.07,{seg:9,caps:true})}yield};
  DRAW.mannequin=function*(it){const i=(it.variant||0)+arr,c=garb(i*3+2);
    B.wood(WOODS[0]);for(let j=0;j<3;j++){const a=j*TAU/3+0.5;B.rod([[Math.cos(a)*0.22,0.01,Math.sin(a)*0.22],[0,0.17,0]],0.022,6)}B.turned(0,0.12,0,[[0.03,0],[0.022,0.5],[0.028,0.7],[0.02,0.82]],8);
    const gown=i%3!==1;   // a long gown, or a coat over a short skirt
    garment(B,c,0,1.47,0,{len:gown?1.24:0.78,w:0.2,t:0.13,form:true,flare:gown?1.5:1.1});
    B.cloth(garb(i*3+5)).ring(0,1.02,0,0.142,0.022,14,true);
    B.cloth(LINEN).turned(0,1.44,0,[[0.075,0],[0.05,0.035],[0.044,0.07]],12);B.wood(WOODS[1]).turned(0,1.51,0,[[0.046,0],[0.03,0.02],[0.05,0.06],[0.036,0.1],[0.001,0.11]],10);
    if(i%2===0){B.cloth(garb(i+1)).ring(0,1.43,0,0.09,0.026,12,true);B.cloth(garb(i+1)).rod([[0.04,1.42,-0.11],[0.075,1.2,-0.16],[0.07,1.0,-0.17]],0.022,6)}yield};
  DRAW.dressrug=function*(it,L,D){rug(B,0,0,L,D,c2)};
  // the curtain of a dressing room's doorway, drawn back to both sides of it
  DRAW.dresscurtain=function*(it,L){const d=it.d,open=0.86;B.gold().rod([[0,2.27,-d/2-0.08],[0,2.27,d/2+0.08]],0.016,6);for(const q of [-1,1])B.ball(0,2.27,q*(d/2+0.11),0.038);
    for(const q of [-1,1]){const w=(d-open)/2,a=q*(d/2),b=q*(open/2);drapery(B,c2,[0,0,a],[0,0,b],2.23,0.05,{folds:4,gather:0.55,deep:0.055,tie:1.0});
      B.gold().ring(0,1.0,a-q*w*0.26,0.085,0.016,10,true)}
    drapery(B,c2,[0,0,-d/2],[0,0,d/2],2.25,1.99,{folds:9,deep:0.035});yield};
  // and the one that shuts off a corner of the shop
  DRAW.cornercurtain=function*(it,L){B.gold().rod([[-L/2,2.27,0],[L/2,2.27,0]],0.016,6);B.iron().rod([[-L/2,2.27,0],[-L/2,H,0]],0.008);B.rod([[L/2-0.05,2.27,0],[L/2-0.05,H,0]],0.008);
    drapery(B,c2,[-L/2,0,0],[-L/2+0.6,0,0],2.23,0.05,{folds:5,deep:0.07,tie:1.05,gather:0.5});yield};
  // curtains across a window of a dressing room, drawn
  DRAW.winshade=function*(it,L){const y=Math.min(P.head+0.14,2.6);B.gold().rod([[-L/2-0.05,y,-0.04],[L/2+0.05,y,-0.04]],0.014,6);
    for(const q of [-1,1])drapery(B,c2,[q*L/2,0,-0.02],[q*0.012,0,-0.02],y-0.02,P.sill-0.34,{folds:Math.max(3,Math.round(L*3.2)),deep:0.038});yield};
  DRAW.barberchair=function*(){barberChair(B);yield};
  DRAW.washstand=function*(){washStand(B,R);yield};
  DRAW.towelrail=function*(){towelRail(B)};
  DRAW.clippings=function*(it){hairClippings(B,R,it.small?0.38:0.62)};
  DRAW.waitbench=function*(it,L,D){bench(B,L,D,0.49,wood);for(let x=-L/2+0.28;x<L/2-0.2;x+=0.46){B.cloth(pick([RED,BLUE,GREEN])).at(x,0.49,-0.01,0.4,0.035,D-0.08)}
    B.wood(wood);for(const x of [-L/2+0.04,L/2-0.04])B.at(x,0.49,D/2-0.05,0.06,0.5,0.06);B.box(-L/2,0.86,D/2-0.07,L/2,0.98,D/2-0.03);yield};
  DRAW.feature=function*(it,L,D){const [kind,l,d]=WORKSHOP[trade]||WORKSHOP.secondhand;yield*DRAW[kind](it,Math.min(L,l),Math.min(D,d))};
  for(const it of items){
    const fn=DRAW[it.k];if(!fn||it.out)continue;B.shade=sh(it.z);B.fine=FINE.has(it.k);
    k.push({x:it.x,z:it.z,yaw:it.yaw});yield*fn(it,it.L,it.D);k.pop();yield;
  }
  B.fine=false;
  // what hangs from the beams, by trade: over the shop floor, never at head height over the way
  const cy=H-0.19,main=rooms[0];
  const HANG={apothecary:['herb',14],butcher:['ham',8],fish:['fish',10],tavern:['garlic',7],lanterns:['lantern',10],baker:['basket',6],potter:['pot',5],smith:['pot',4],rope:['coil',8],cloth:['cloth',4],flowers:['herb',9],secondhand:['lantern',5],books:['lantern',3],barber:['herb',4],wine:['garlic',3],jewels:['lantern',3],armor:['coil',2],general:['coil',5]}[trade];
  if(HANG){const [what,n]=HANG;B.shade=0.8;const w=main.x1-main.x0;for(let i=0;i<n;i++){const x=main.x0+0.45+(w-0.9)*((i*0.618+R()*0.1)%1),z=main.z0+0.9+(main.z1-main.z0-2.2)*((i*0.414+0.2)%1);
    const low=what==='cloth'?2.15:Math.max(2.3,cy-ra(0.25,0.55));if(what==='cloth'&&Math.abs(x-doorX)<1)continue;hang(x,Math.min(low,cy-0.2),z,what)}yield}
  // a rug worn along the way from the door, and the mat
  {B.shade=0.75;const c=pick([RED,BLUE,PURPLE,GREEN]),z0=-iz+0.15,len=Math.min(3.4,P.zc+iz-1.0);
    B.cloth(JUTE).at(doorX,0.003,z0+0.3,1.0,0.016,0.55);B.cloth(HIDE);for(let x=-0.4;x<0.45;x+=0.16)B.at(doorX+x,0.019,z0+0.3,0.07,0.004,0.45);
    if(len>1.2){const m=z0+0.75+len/2;rug(B,doorX,m,tav?1.4:1.1,len,c);}}
  // things on the walls of the shop: a clock of pegs, a slate, a little shelf
  // the lamps: a lantern on a chain where each light is
  for(const [x,y,z] of lamps){if(y<1.5)continue;B.shade=0.9;B.iron().rod([[x,H-0.02,z],[x,y+0.22,z]],0.008,3);B.gold().turned(x,y+0.12,z,[[0.17,0],[0.03,0.11]],6);B.glow([1,0.45,0.12]).at(x,y-0.09,z,0.16,0.21,0.16);B.gold().at(x,y-0.12,z,0.2,0.03,0.2)}
  k.pop();
}
// a shop without a room behind it shows one piece of its trade out in the shop
const WORKSHOP={baker:['cooling',1.5,0.55],butcher:['coldrack',1.6,0.55],fish:['icetubs',1.6,0.75],cloth:['loom',1.5,0.9],potter:['drying',1.6,0.45],books:['press',1.1,0.9],smith:['weapons',1.6,0.4],
  lanterns:['binding',1.5,0.8],apothecary:['still',1.6,0.75],wine:['caskrack',1.6,0.75],jewels:['strongbox',0.9,0.6],armor:['stands',1.6,0.6],rope:['coils',1.4,0.7],secondhand:['heap',1.6,0.9],general:['heap',1.6,0.9],flowers:['buckets',1.6,0.7]};

/* ---------- the asset catalog ---------- */
export function barberModel({piece='chair'}={}){
  const k=new Kit(),B=brush(k,{seed:0.37,x:0,z:0},false);B.fine=true;const R=mulberry32(7);
  if(piece==='mirror')mirrorUnit(B,R,{panel:0.9});else if(piece==='pole')barberPole(B);else if(piece==='washstand')washStand(B,R);else if(piece==='towels')towelRail(B);else barberChair(B);
  return catalogMesh(k.build());
}
const sample=(trade,kind='shop')=>({kind,trade,sign:kind==='tavern'?'t0':'s.'+trade,x:0,z:0,y:0,floorY:0.2,yaw:0,w:kind==='tavern'?10:8.5,d:9.5,floors:3,style:0,seed:0.37,district:0,chunk:0,lot:0});
export function storeModel({trade='baker',kind='shop'}={}){
  const k=new Kit(),s=sample(trade,kind);storeGround(k,s);for(const it=storeFurniture(k,s);!it.next().done;);return catalogMesh(k.build());
}
export const STORE_TRADES=TRADES;
