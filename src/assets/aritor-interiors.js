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
import {signFace,signRect} from '../aritor/signs.js';
import {helmet} from './aritor-props.js';
import {clamp,TAU,lerp} from '../lib/math.js';

const T=WALL_T;
export const WOODS=[[0.20,0.11,0.05],[0.30,0.18,0.08],[0.12,0.065,0.032],[0.38,0.25,0.12],[0.22,0.09,0.04]];
const WASH=[[0.66,0.56,0.40],[0.62,0.44,0.25],[0.45,0.52,0.36],[0.60,0.38,0.30],[0.42,0.48,0.56],[0.72,0.66,0.54],[0.55,0.30,0.16]];
export const IRON=[0.035,0.033,0.032],TRIM=[0.62,0.55,0.42],CREAM=[0.70,0.62,0.45],RED=[0.45,0.035,0.035],BLUE=[0.05,0.10,0.34],GOLD=[0.72,0.45,0.08],GREEN=[0.06,0.22,0.10],PURPLE=[0.18,0.04,0.22],CLAY=[0.45,0.17,0.07],BREAD=[0.55,0.28,0.07],PALE=[0.6,0.62,0.66],BLACK=[0.012,0.01,0.009];
const CLOTHS=[RED,BLUE,GOLD,GREEN,PURPLE,CREAM,[0.38,0.12,0.05],[0.08,0.22,0.26]];
// each trade's own: the paint of its front, its awning, whether the openings are arched
const TRADE={
  baker:{paint:[0.45,0.22,0.05],awn:GOLD,arch:1},butcher:{paint:[0.30,0.03,0.025],awn:RED},fish:{paint:[0.05,0.16,0.24],awn:[0.08,0.24,0.36]},
  cloth:{paint:[0.16,0.04,0.18],awn:PURPLE},potter:{paint:[0.40,0.13,0.05],awn:[0.45,0.18,0.07],arch:1},books:{paint:[0.035,0.10,0.07],awn:null,arch:1},
  smith:{paint:[0.045,0.04,0.04],awn:null},lanterns:{paint:[0.28,0.05,0.03],awn:null,arch:1},apothecary:{paint:[0.05,0.20,0.14],awn:GREEN,arch:1},
  wine:{paint:[0.20,0.025,0.08],awn:[0.28,0.03,0.10],arch:1},jewels:{paint:[0.04,0.07,0.26],awn:BLUE,arch:1},armor:{paint:[0.14,0.15,0.17],awn:null},
  rope:{paint:[0.25,0.17,0.07],awn:[0.50,0.40,0.22]},secondhand:{paint:[0.18,0.14,0.09],awn:[0.20,0.26,0.20]},flowers:{paint:[0.14,0.26,0.08],awn:[0.60,0.22,0.30]},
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
  B.ball=(x,y,z,rx,ry=rx,rz=rx,seg=6,rings=4)=>{k.sphere(x,y,z,rx,ry,rz,{seg,rings});return B};
  B.cyl=(x,y,z,r0,r1,h,seg=8,caps=true)=>{k.cyl(x,y,z,r0,r1,h,seg,{caps});return B};
  B.turned=(x,y,z,prof,seg=8)=>{k.lathe(prof,seg,{x,y,z});return B};
  B.rod=(pts,r,seg=3)=>{k.tube(pts,r,{seg,caps:false});return B};
  B.ring=(x,y,z,R,r,n=12,flat=false)=>{const p=[];for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a)*R,d=Math.sin(a)*R;p.push(flat?[x+c,y,z+d]:[x+c,y+d,z])}return B.rod(p,r)};
  return B;
}

// ---- goods: one thing of a trade, standing at (x,y,z), about s across ----
export function ware(B,trade,R,x,y,z,s=1){
  const pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R(),n=R();
  switch(trade){
    case 'baker':B.paint(pick([BREAD,[0.62,0.36,0.10],[0.36,0.16,0.04]]));
      if(n<0.4)B.ball(x,y+0.08*s,z,0.15*s,0.09*s,0.1*s);else if(n<0.65){B.ring(x,y+0.04*s,z,0.09*s,0.035*s,9,true)}else if(n<0.85)B.rod([[x-0.19*s,y+0.05*s,z-0.02*s],[x+0.19*s,y+0.05*s,z+0.03*s]],0.05*s,6);   // a long loaf, lying
      else{B.ball(x,y+0.05*s,z,0.12*s,0.06*s,0.12*s);B.ball(x+0.04*s,y+0.12*s,z,0.08*s,0.05*s,0.08*s)}break;
    case 'butcher':if(n<0.5){B.paint([0.36,0.06,0.04]).ball(x,y+0.09*s,z,0.15*s,0.1*s,0.11*s);B.paint(CREAM).rod([[x+0.12*s,y+0.1*s,z],[x+0.25*s,y+0.15*s,z]],0.025*s)}
      else{B.paint([0.30,0.05,0.04]);for(let i=0;i<3;i++)B.ring(x,y+0.04*s+i*0.02,z,0.1*s-i*0.02,0.03*s,6,true)}break;
    case 'fish':B.m(MAT.WIVER,pick([[0.30,0.42,0.52],[0.45,0.50,0.52],[0.42,0.30,0.24]]));B.ball(x,y+0.045*s,z,0.17*s,0.05*s,0.065*s);
      k3(B,[x+0.15*s,y+0.045*s,z],[x+0.26*s,y+0.045*s,z-0.07*s],[x+0.26*s,y+0.045*s,z+0.07*s]);break;
    case 'cloth':B.cloth(pick(CLOTHS));if(n<0.7){B.k.tube([[x-0.2*s,y+0.07*s,z],[x+0.2*s,y+0.07*s,z]],0.07*s,{seg:6})}else{for(let i=0;i<3;i++){B.cloth(pick(CLOTHS)).at(x,y+i*0.06*s,z,0.34*s,0.055*s,0.24*s)}}break;
    case 'potter':case 'wine':{const c=trade==='wine'?pick([[0.03,0.09,0.04],[0.12,0.015,0.03],CLAY]):pick([CLAY,[0.30,0.09,0.04],[0.08,0.18,0.24],CREAM,[0.20,0.26,0.10]]),h=ra(0.2,0.42)*s,r=ra(0.07,0.12)*s;B.paint(c);
      if(trade==='wine')B.turned(x,y,z,[[0.06*s,0],[0.075*s,0.02*s],[0.075*s,0.2*s],[0.025*s,0.27*s],[0.025*s,0.36*s],[0.032*s,0.36*s],[0.001,0.37*s]],6);
      else if(n<0.75)B.turned(x,y,z,[[r*0.6,0],[r,h*0.45],[r*0.45,h*0.85],[r*0.6,h],[r*0.5,h]],7);else B.turned(x,y,z,[[r*0.5,0],[r*1.4,h*0.3],[r*1.25,h*0.28]],9);break}
    case 'books':if(n<0.65){let q=x-0.17*s;for(let i=0;i<5&&q<x+0.17*s;i++){const w=ra(0.035,0.07)*s;B.paint(pick([RED,BLUE,GREEN,PURPLE,CREAM,[0.2,0.1,0.04]])).box(q,y,z-0.1*s,q+w-0.006,y+ra(0.22,0.33)*s,z+0.1*s);q+=w}}
      else if(n<0.85){for(let i=0;i<3;i++)B.paint(pick([RED,BLUE,GREEN])).at(x,y+i*0.05*s,z,0.24*s,0.048*s,0.18*s)}else B.paint(CREAM).k.tube([[x-0.12*s,y+0.03,z],[x+0.12*s,y+0.03,z]],0.03*s,{seg:5});break;
    case 'smith':B.iron();if(n<0.4){B.rod([[x,y,z],[x,y+0.4*s,z]],0.018*s);B.at(x,y+0.4*s,z,0.16*s,0.07*s,0.07*s)}else if(n<0.7)B.ring(x,y+0.1*s,z,0.09*s,0.022*s,10);else{B.at(x,y,z,0.22*s,0.06*s,0.12*s);B.m(MAT.WIVER,PALE).at(x,y+0.06*s,z,0.2*s,0.04*s,0.05*s)}break;
    case 'lanterns':{B.gold().at(x,y,z,0.16*s,0.025*s,0.16*s);B.glow(n<0.7?[1,0.16,0.07]:[1,0.45,0.12]).at(x,y+0.025*s,z,0.11*s,0.17*s,0.11*s);B.gold().turned(x,y+0.195*s,z,[[0.11*s,0],[0.01,0.09*s]],4);break}
    case 'apothecary':if(n<0.75){B.paint(pick([[0.10,0.35,0.22],[0.45,0.28,0.05],[0.08,0.15,0.40],[0.30,0.06,0.30],CREAM]));B.turned(x,y,z,[[0.07*s,0],[0.085*s,0.05*s],[0.085*s,0.16*s],[0.04*s,0.2*s],[0.045*s,0.24*s],[0.001,0.25*s]],7)}
      else B.m(MAT.LEAVES,[0.10,0.14,0.04]).ball(x,y+0.08*s,z,0.11*s,0.09*s,0.1*s,6,3);break;
    case 'jewels':B.cloth(PURPLE).at(x,y,z,0.2*s,0.04*s,0.16*s);if(n<0.5)B.gold().ring(x,y+0.1*s,z,0.05*s,0.012*s,10);else{B.m(MAT.FADDRAS,pick([[0.8,0.05,0.05],[0.05,0.3,0.9],[0.05,0.7,0.2],[0.6,0.1,0.8]]),-0.6).turned(x,y+0.04*s,z,[[0.001,0],[0.055*s,0.06*s],[0.035*s,0.09*s],[0.001,0.095*s]],6)}break;
    case 'armor':if(n<0.55){B.m(MAT.WIVER,PALE);helmet(B.k,x,y,z,s*1.05,{metal:pick([[0.42,0.46,0.54],[0.50,0.42,0.28],[0.24,0.26,0.30]]),crest:pick([RED,BLUE,CREAM])})}
      else{B.paint(pick([RED,BLUE,GREEN])).ball(x,y+0.2*s,z,0.17*s,0.2*s,0.03*s,8,4);B.gold().ball(x,y+0.2*s,z-0.035*s,0.045*s,0.045*s,0.03*s)}break;
    case 'rope':B.cloth(pick([[0.45,0.32,0.13],[0.30,0.20,0.09],[0.55,0.45,0.25]]));for(let i=0;i<3;i++)B.ring(x,y+0.025*s+i*0.045*s,z,(0.14-i*0.01)*s,0.026*s,7,true);break;
    case 'flowers':{B.paint(CLAY).turned(x,y,z,[[0.06*s,0],[0.1*s,0.16*s],[0.085*s,0.16*s]],5);B.m(MAT.LEAVES,[0.06,0.16,0.03]).ball(x,y+0.23*s,z,0.11*s,0.09*s,0.11*s,5,3);
      const c=pick([[0.65,0.03,0.05],[0.75,0.30,0.40],[0.80,0.55,0.05],[0.70,0.68,0.60],[0.35,0.08,0.5]]);B.paint(c);for(let i=0;i<4;i++)B.ball(x+ra(-0.11,0.11)*s,y+ra(0.27,0.38)*s,z+ra(-0.09,0.09)*s,0.042*s,0.035*s,0.042*s,4,3);break}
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
    case 'flowers':B.paint([0.85,0.20,0.34]);for(let i=0;i<6;i++){const a=i/6*TAU;B.ball(Math.cos(a)*0.22*s,0.08*s+Math.sin(a)*0.22*s,Z,0.15*s,0.15*s,0.05*s)}B.paint([0.9,0.62,0.05]).ball(0,0.08*s,Z-0.05*s,0.12*s);B.paint([0.10,0.40,0.08]).rod([[0,-0.2*s,Z],[0.04*s,-0.48*s,Z]],0.04*s);tri([0.02*s,-0.38*s,Z],[0.3*s,-0.3*s,Z],[0.18*s,-0.44*s,Z]);break;
    default:B.wood([0.55,0.32,0.11],0.95).cyl(-0.05*s,-0.36*s,Z,0.24*s,0.27*s,0.6*s,11);B.iron();for(const y of [-0.26,0.12])B.cyl(-0.05*s,y*s,Z,0.268*s,0.272*s,0.05*s,11,false);B.wood([0.55,0.32,0.11]).ring(0.27*s,-0.06*s,Z,0.15*s,0.042*s,12);B.paint([0.85,0.80,0.68]);for(const [x,y,r] of [[-0.2,0.27,0.11],[-0.03,0.31,0.13],[0.13,0.26,0.1]])B.ball(x*s,y*s,Z,r*s,r*s*0.8,r*s);
  }
}

// ---- the ground floor ----
export function storeGround(k,store){
  const P=storePlan(store),{hw,hd,ix,iz,H,doorX,doorW,windows,sill,head,tav}=P,s=store,trade=tav?'tavern':s.trade,look=TRADE[trade]||TRADE.tavern;
  const R=mulberry32(((s.seed*4294967296)>>>0)^0x9107),pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R();
  const lot=lotLook(s.style,s.seed,s.district),f=s.floorY-s.y,top=storeTop(s)-s.y,base=-0.8;
  const out=brush(k,s,false),inn=brush(k,s,true);
  const wallC=lot.wall.color,plaster=()=>k.mat(lot.wall.id,{color:wallC,seed:s.seed}),stone=(q=1)=>k.mat(s.style===2?MAT.MARBLE:MAT.STONE,{color:(s.style===2?PALETTE.marble[2]:TRIM).map(v=>v*q),seed:s.seed});
  k.win(null);k.push({x:s.x,y:s.y,z:s.z,yaw:s.yaw});
  // outer sides and back
  plaster();k.wall(-hw,hd,hw,hd,base,top,0,base);k.wall(hw,hd,hw,-hd,base,top,0,base);k.wall(-hw,-hd,-hw,hd,base,top,0,base);
  // the front, in upright strips: what is wall in each
  const dh=f+Math.min(2.5,H-0.55),ws=f+sill,wh=f+head,holes=[{a:doorX-doorW/2,b:doorX+doorW/2,y0:f,y1:dh,door:true},...windows.map(([a,b])=>({a,b,y0:ws,y1:wh}))].sort((p,q)=>p.a-q.a);
  const cuts=[-hw,...holes.flatMap(h=>[h.a,h.b]),hw],ic=x=>clamp(x,-ix,ix);
  const wash=pick(WASH),wains=pick(WOODS),frontShade=0.62;
  const face=(a,b,y0,y1)=>{if(b-a<0.01||y1-y0<0.01)return;plaster();k.wall(b,-hd,a,-hd,y0,y1,0,y0);
    const p=ic(a),q=ic(b);if(q-p>0.01&&Math.min(y1,top)-Math.max(y0,f)>0.01){inn.m(MAT.PLASTER,wash,0,frontShade);k.wall(p,-hd+T,q,-hd+T,Math.max(y0,f),y1)}};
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
      stone(0.85);k.box(a-0.12,base,-hd-0.34,b+0.12,f,-hd+0.02);k.box(a-0.28,base,-hd-0.62,b+0.28,f-0.17,-hd-0.34);
      k.quad([a,f+0.005,-hd+T],[b,f+0.005,-hd+T],[b,f+0.005,-hd],[a,f+0.005,-hd]);
      const left=a-(-ix),right=ix-b,side=right>left?1:-1,hinge=side>0?b:a;
      if(Math.max(left,right)>w*0.9){inn.paint(paint,0.55).box(hinge+side*0.06,f+0.02,-hd+T+0.02,hinge+side*(w*0.9),y1-0.1,-hd+T+0.08);inn.iron();for(const q of [0.45,1.7])inn.box(hinge+side*0.08,f+q,-hd+T+0.08,hinge+side*w*0.75,f+q+0.07,-hd+T+0.095);inn.gold().ball(hinge+side*w*0.75,f+1.05,-hd+T+0.11,0.04)}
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
  // out in front
  if(tav)for(const it of P.items)if(it.k==='outseat'){out.wood(WOODS[1],0.9).at(it.x,f-0.12,-hd-0.17,it.w-0.1,0.07,0.32);for(const d of [-0.6,0.6])out.at(it.x+d,base,-hd-0.17,0.08,f-0.12-base,0.28);
      barrel(out,it.x,base+0.8+f-0.34,-hd-0.56,0.24,0.66);tankard(out,it.x-0.08,f+0.45,-hd-0.56);tankard(out,it.x+0.1,f+0.45,-hd-0.5)}
  if(!tav){out.shade=0.9;const x=(doorX>0?-1:1)*(hw-0.4);if(Math.abs(x-doorX)>doorW/2+0.55){
      if(trade==='flowers'){for(let j=0;j<5;j++)ware(out,'flowers',R,x+ra(-0.3,0.3),f-0.15,-hd-ra(0.1,0.22),ra(0.8,1.2))}
      else if(trade==='potter'){for(let j=0;j<3;j++)ware(out,'potter',R,x+(j-1)*0.24,f-0.18,-hd-0.14,1.5)}
      else if(trade==='wine'||trade==='fish')barrel(out,x,f-0.3,-hd-0.2,0.2,0.62)}}

  // ---- inside ----
  const sh=z=>lerp(0.9,0.5,clamp((z+iz)/(2*iz),0,1));
  const flo=R()*3|0,floorId=flo===0?MAT.TIMBER:MAT.STONE,floorC=flo===0?pick(WOODS):flo===1?pick([[0.34,0.29,0.22],[0.42,0.34,0.24],[0.22,0.20,0.19]]):[0.36,0.15,0.08];
  const ceilC=pick([[0.55,0.46,0.32],[0.24,0.14,0.07],[0.62,0.55,0.42]]),beam=pick(WOODS),dado=R()<0.65,cy=f+H-0.02,nz=Math.max(3,Math.round(2*iz/1.6));
  for(let i=0;i<nz;i++){const z0=-iz+2*iz*i/nz,z1=-iz+2*iz*(i+1)/nz,a=sh((z0+z1)/2);
    inn.m(floorId,floorC,flo===0?1:0,a+0.08);k.quad([-ix,f,z1],[ix,f,z1],[ix,f,z0],[-ix,f,z0]);
    inn.m(ceilC[0]<0.3?MAT.TIMBER:MAT.PLASTER,ceilC,0,a*0.7);k.quad([-ix,cy,z0],[ix,cy,z0],[ix,cy,z1],[-ix,cy,z1]);
    inn.m(MAT.PLASTER,wash,0,a);k.wall(-ix,z1,-ix,z0,f,cy,-z1);k.wall(ix,z0,ix,z1,f,cy,z0);
    if(dado){inn.wood(wains,a);for(const q of [-1,1]){inn.box(q*ix-0.035,f,z0,q*ix+0.035,f+1.0,z1,q<0?'et':'wt')}}
    inn.wood(beam,a*0.8).box(-ix,cy-0.17,z0+2*iz/nz/2-0.07,ix,cy,z0+2*iz/nz/2+0.07,'nsbwe');
  }
  inn.m(MAT.PLASTER,wash,0,sh(iz));k.wall(ix,iz,-ix,iz,f,cy);if(dado)inn.wood(wains,sh(iz)).box(-ix,f,iz-0.035,ix,f+1.0,iz,'nt');
  inn.wood(beam,0.4);for(const [x,z] of [[-ix,-iz],[ix,-iz],[-ix,iz],[ix,iz],[-ix,0],[ix,0]])inn.box(x-0.09,f,z-0.09,x+0.09,cy,z+0.09,'wens');
  inn.box(-0.07,cy-0.26,-iz,0.07,cy-0.17,iz,'wenb');
  k.pop();
}

// ---- what stands inside ----
export function*storeFurniture(k,store){
  const P=storePlan(store),{ix,iz,H,tav,items,lamps,doorX,doorW}=P,s=store,trade=tav?'tavern':s.trade,f=s.floorY;
  const R=mulberry32(((s.seed*4294967296)>>>0)^0xf0b),pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R();
  const B=brush(k,s,true),wood=pick(WOODS),top=pick(WOODS),c2=pick(CLOTHS);
  const sh=z=>lerp(0.9,0.55,clamp((z+iz)/(2*iz),0,1));
  k.win(null);k.push({x:s.x,y:f,z:s.z,yaw:s.yaw});
  const stock=trade==='tavern'?'wine':trade;
  // a set of shelves against a wall, in its own frame: along x, open to -z
  const shelves=function*(x,z,yaw,len,h=2.1){k.push({x,z,yaw});B.wood(wood);for(const q of [-len/2,len/2-0.06])B.box(q,0,-0.2,q+0.06,h,0.2);B.box(-len/2,0,0.18,len/2,h,0.2,'n');
    for(let y=0.45;y<h-0.2;y+=0.5){B.wood(top).box(-len/2,y,-0.2,len/2,y+0.05,0.2);row(B,stock,R,-len/2+0.08,len/2-0.08,y+0.05,0,trade==='tavern'?0.24:len>5?0.46:0.36);yield}
    B.wood(wood).box(-len/2,h,-0.21,len/2,h+0.07,0.21);k.pop()};
  for(const it of items){
    const {x,z,w,d,side}=it;B.shade=sh(z);if(it.out)continue;
    if(it.k==='counter'){
      B.wood(wood).at(x,0,z,w,0.95,d-0.1);B.wood(top).at(x,0.95,z,w+0.1,0.08,d+0.04);
      B.paint(s.trade==='jewels'?PURPLE:TRADE[trade].paint);const n=Math.round(w/0.6);for(let i=0;i<n;i++)B.at(x-w/2+(i+0.5)*w/n,0.14,z-d/2+0.04,w/n-0.14,0.66,0.02);
      // the scale: a post, a beam and two pans
      const sx=x+w*0.32;B.gold().cyl(sx,1.03,z,0.1,0.06,0.04).rod([[sx,1.05,z],[sx,1.45,z]],0.018).rod([[sx-0.22,1.42,z],[sx+0.22,1.46,z]],0.012);
      for(const q of [-1,1]){const py=1.2+q*0.02;B.rod([[sx+q*0.21,1.42+q*0.02,z],[sx+q*0.21,py,z]],0.004);B.turned(sx+q*0.21,py-0.02,z,[[0.01,0],[0.09,0.025],[0.085,0.02]],9)}
      row(B,stock,R,x-w/2+0.1,x+w*0.16,1.03,z-0.05,0.36,1);
    }else if(it.k==='bar'){
      B.wood(wood).at(x,0,z,w,1.05,d-0.12);B.wood(top).at(x,1.05,z,w+0.14,0.09,d+0.06);B.wood(WOODS[2]);for(let q=x-w/2+0.1;q<x+w/2;q+=0.42)B.at(q,0.05,z-d/2+0.05,0.08,0.96,0.03);
      B.gold().rod([[x-w/2,0.2,z-d/2-0.02],[x+w/2,0.2,z-d/2-0.02]],0.025,6);
      for(let q=x-w/2+0.25;q<x+w/2-0.2;q+=ra(0.35,0.8)){if(R()<0.7)tankard(B,q,1.14,z+ra(-0.15,0.1));else ware(B,'wine',R,q,1.14,z,1)}
    }else if(it.k==='kegs'){
      for(let q=x-w/2+0.4;q<=x+w/2-0.3;q+=0.72){B.wood(WOODS[0]).at(q,0,z,0.6,0.35,0.5);for(let y=0;y<2;y++){const cy=0.68+y*0.62;B.wood(WOODS[y?1:4]);k.tube([[q,cy,z+0.3],[q,cy,z+0.05],[q,cy,z-0.25],[q,cy,z-0.32]],t=>0.27+Math.sin(t*Math.PI)*0.05,{seg:10});B.iron();for(const zz of [-0.22,0.18])B.ring(q,cy,z+zz,0.31,0.018,12);B.gold().rod([[q,cy-0.12,z-0.32],[q,cy-0.12,z-0.42],[q,cy-0.2,z-0.43]],0.022)}}
      for(let q=x-w/2+0.2;q<x+w/2-0.1;q+=0.22)tankard(B,q,2.0,iz-0.14);B.wood(top).box(x-w/2,1.95,iz-0.28,x+w/2,2.0,iz);
    }else if(it.k==='backshelf')yield*shelves(x,z,0,w,Math.min(2.3,H-0.5));
    else if(it.k==='shelf')yield*shelves(x,z,side*Math.PI/2,d,trade==='books'?Math.min(2.4,H-0.4):trade==='jewels'?1.6:2.1);
    else if(it.k==='stairs'){
      const n=12,run=d/n,rise=Math.min(0.24,(H-0.3)/n*0.95);B.wood(wood);for(let i=0;i<n;i++){const z0=z-d/2+i*run;B.wood(wood).box(x-w/2,0,z0,x+w/2,(i+1)*rise-0.04,z0+run);B.wood(top).box(x-w/2-0.03,(i+1)*rise-0.05,z0-0.04,x+w/2+0.03,(i+1)*rise,z0+run)}
      const ex=x-side*(w/2-0.04);B.wood(WOODS[2]).rod([[ex,0.9,z-d/2],[ex,0.9+n*rise,z+d/2]],0.04,6);for(let i=0;i<n;i+=2)B.rod([[ex,(i+1)*rise,z-d/2+(i+0.5)*run],[ex,(i+1)*rise+0.86,z-d/2+(i+0.5)*run]],0.022);
      // the shut door at the top
      const y0=n*rise;if(H-y0>0.5){B.paint(TRADE[trade].paint,0.3).box(x-0.4,y0,iz-0.06,x+0.4,H-0.05,iz-0.02,'n');B.wood(WOODS[2]).box(x-0.47,y0,iz-0.08,x-0.4,H,iz).box(x+0.4,y0,iz-0.08,x+0.47,H,iz)}
    }else if(it.k==='backdoor'){
      B.wood(WOODS[2]).box(x-0.56,0,iz-0.07,x+0.56,2.2,iz);B.paint(TRADE[trade].paint,0.4).box(x-0.46,0,iz-0.09,x+0.46,2.1,iz-0.07);B.iron();for(const y of [0.4,1.6])B.box(x-0.46,y,iz-0.1,x+0.3,y+0.07,iz-0.09);B.gold().ball(x+0.32,1.05,iz-0.12,0.04);
    }else if(it.k==='oven'){
      B.m(MAT.STONE,[0.36,0.15,0.08]).at(x,0,z,w,1.0,d);B.turned(x,1.0,z+0.05,[[0.72,0],[0.66,0.3],[0.42,0.55],[0.001,0.66]],14);B.m(MAT.STONE,[0.45,0.20,0.10]);const arc=[];for(let i=0;i<=10;i++){const a=Math.PI*i/10;arc.push([x+Math.cos(a)*0.36,1.02+Math.sin(a)*0.36,z-d/2-0.01])}B.rod(arc,0.07,6);
      B.paint(BLACK,0.2).ball(x,1.02,z-d/2+0.06,0.33,0.3,0.06,12,6);B.glow([1,0.42,0.08]).ball(x,1.06,z-d/2,0.24,0.1,0.04);for(const q of [-0.12,0.02,0.14])B.paint(BREAD,0.9).ball(x+q,1.06,z-d/2-0.04,0.07,0.045,0.06);
      B.m(MAT.STONE,[0.30,0.13,0.07]).at(x,1.6,z+0.1,0.34,H-1.6,0.34);B.wood(top).rod([[x-w/2-0.05,0.05,z-d/2-0.05],[x-w/2+0.1,1.9,z]],0.025);B.at(x-w/2+0.11,1.9,z,0.3,0.02,0.34);
    }else if(it.k==='forge'){
      B.m(MAT.STONE,[0.25,0.20,0.16]).at(x,0,z,w,0.85,d);B.paint(BLACK,0.3).at(x,0.85,z-0.05,w-0.35,0.03,d-0.25);B.glow([1,0.3,0.05]);for(let i=0;i<14;i++)B.ball(x+ra(-0.4,0.4),0.89,z+ra(-0.2,0.15),ra(0.05,0.1),ra(0.03,0.07),ra(0.05,0.09),5,3);
      B.m(MAT.STONE,[0.20,0.16,0.13]).turned(x,1.55,z+0.05,[[0.75,0],[0.25,0.7],[0.22,H-1.55]],4);B.iron().rod([[x-0.3,0.88,z-0.1],[x-0.75,1.02,z-0.5]],0.015);
    }else if(it.k==='hearth'){
      k.push({x,z,yaw:side*Math.PI/2});const st=[0.34,0.27,0.19];B.shade=0.7;
      B.m(MAT.STONE,st).box(-1.1,0,-0.34,-0.72,1.45,0.34).box(0.72,0,-0.34,1.1,1.45,0.34).box(-1.1,0,-0.34,1.1,0.12,0.34);B.m(MAT.STONE,[0.09,0.06,0.045],0,0.3).box(-0.72,0.12,0.28,0.72,1.2,0.34,'n');
      B.m(MAT.STONE,st).box(-1.1,1.2,-0.34,1.1,1.5,0.34);B.wood(WOODS[2]).box(-1.22,1.5,-0.42,1.22,1.6,0.34);B.m(MAT.STONE,st.map(v=>v*0.85)).turned(0,1.6,0.05,[[0.72,0],[0.42,0.55],[0.4,H-1.6]],4);
      B.wood(WOODS[2]);for(const [a,b] of [[-0.4,0.3],[-0.25,-0.35],[0.1,0.05]])k.tube([[a,0.18,0.05+b*0.2],[b+0.1,0.3,-0.05]],0.07,{seg:6});
      for(let i=0;i<11;i++){const q=ra(-0.42,0.42),h=ra(0.2,0.55)*(1-Math.abs(q)),r=ra(0.06,0.12);B.glow(i%3?[1,0.45,0.08]:[1,0.75,0.2]).turned(q,0.18,ra(-0.08,0.1),[[r,0],[r*0.7,h*0.45],[0.004,h]],5)}
      B.iron().rod([[-0.5,0.9,-0.05],[0.5,0.9,-0.05]],0.014);B.turned(0,0.56,-0.05,[[0.001,0],[0.2,0.06],[0.22,0.24],[0.17,0.26]],9);B.rod([[0,0.82,-0.05],[0,0.9,-0.05]],0.008);
      for(const [q,h] of [[-0.8,0.22],[-0.5,0.16],[0.75,0.3]])ware(B,'potter',R,q,1.6,-0.1,h*3.6);k.pop();
    }else if(it.k==='table'){
      B.wood(top).at(x,0.72,z,w,0.08,d);B.wood(wood);for(const q of [-1,1])B.at(x,0,z+q*(d/2-0.25),w-0.25,0.72,0.09);B.box(x-0.04,0.25,z-d/2+0.25,x+0.04,0.33,z+d/2-0.25);
      for(let q=z-d/2+0.28;q<z+d/2-0.1;q+=0.55)for(const e of [-0.2,0.2])if(R()<0.6){if(R()<0.6)tankard(B,x+e,0.8,q+ra(-0.08,0.08));else{B.wood(WOODS[3]).cyl(x+e,0.8,q,0.13,0.14,0.02,9);ware(B,R()<0.6?'baker':'butcher',R,x+e,0.82,q,0.75)}}
      B.paint(CREAM).cyl(x,0.8,z,0.025,0.025,0.12,6);B.glow([1,0.6,0.15]).ball(x,0.95,z,0.018,0.04,0.018,5,3);
    }else if(it.k==='bench'){B.wood(wood).at(x,0.42,z,w,0.07,d);for(const q of [-1,1])B.at(x,0,z+q*(d/2-0.2),w-0.06,0.42,0.08)}
    else if(it.k==='round'){B.wood(top).cyl(x,0.72,z,0.42,0.42,0.06,14);B.wood(wood).cyl(x,0,z,0.09,0.07,0.72,8).cyl(x,0,z,0.26,0.2,0.05,10);tankard(B,x-0.15,0.78,z);tankard(B,x+0.12,0.78,z+0.14)}
    else if(it.k==='booth'){   // two high-backed settles facing over a table
      for(const q of [-1,1]){const bz=z+q*(d/2-0.2);B.wood(wood).box(x-w/2,0,bz-0.2,x+w/2,0.44,bz+0.2);B.wood(top).box(x-w/2,0.44,bz-0.22,x+w/2,0.5,bz+0.22);
        B.wood(wood).box(x-w/2,0.5,bz+q*0.12,x+w/2,1.45,bz+q*0.2);B.wood(WOODS[2]).box(x-w/2-0.03,1.45,bz+q*0.09,x+w/2+0.03,1.54,bz+q*0.23);
        for(const e of [-w/2,w/2-0.08])B.box(x+e,0,bz-0.2,x+e+0.08,0.78,bz+0.2)}
      B.wood(top).at(x,0.72,z,w-0.3,0.07,0.6);B.wood(wood).at(x,0,z,0.12,0.72,0.12);
      tankard(B,x-0.2,0.79,z-0.12);tankard(B,x+0.25,0.79,z+0.1);B.paint(CREAM).cyl(x,0.79,z,0.022,0.022,0.11,6);B.glow([1,0.6,0.15]).ball(x,0.93,z,0.017,0.038,0.017,5,3);
    }else if(it.k==='screen'){   // a half wall of boards under a lattice, posts to the beams
      B.wood(wood).box(x-w/2,0,z-0.05,x+w/2,1.15,z+0.05);B.wood(top).box(x-w/2-0.02,1.15,z-0.08,x+w/2+0.02,1.22,z+0.08);
      for(const e of [-w/2,w/2-0.1])B.wood(WOODS[2]).box(x+e,0,z-0.07,x+e+0.1,H-0.17,z+0.07);B.box(x-w/2,1.86,z-0.04,x+w/2,1.94,z+0.04);
      B.wood(wood);for(let q=x-w/2+0.1;q<x+w/2-0.5;q+=0.26){B.rod([[q,1.22,z],[q+0.46,1.88,z]],0.014);B.rod([[q+0.46,1.22,z],[q,1.88,z]],0.014)}
      for(let q=x-w/2+0.3;q<x+w/2-0.2;q+=0.5)if(R()<0.6)ware(B,R()<0.5?'potter':'wine',R,q,1.22,z,0.8);
    }else if(it.k==='casks'){barrel(B,x-0.2,0,z,0.3,0.86);barrel(B,x+0.36,0,z+0.04,0.24,0.62);barrel(B,x-0.18,0.86,z,0.2,0.46);tankard(B,x+0.3,0.62,z-0.05);
      B.cloth([0.36,0.27,0.14]).turned(x+0.55,0,z-0.3,[[0.14,0],[0.19,0.14],[0.15,0.34],[0.05,0.42],[0.08,0.47],[0.01,0.45]],7)}
    else if(it.k==='stool'){B.wood(top).cyl(x,0.43,z,0.18,0.18,0.06,10);for(let i=0;i<3;i++){const a=i*TAU/3;B.wood(wood).rod([[x+Math.cos(a)*0.15,0,z+Math.sin(a)*0.15],[x+Math.cos(a)*0.08,0.43,z+Math.sin(a)*0.08]],0.028)}}
    else if(it.k==='stage'){B.wood(WOODS[1],0.8).at(x,0,z,w,it.h,d);B.wood(WOODS[2]).box(x-w/2-0.03,it.h-0.05,z-d/2-0.03,x+w/2+0.03,it.h+0.005,z+d/2+0.03,'wens');
      B.cloth(RED).at(x,it.h,z,w-0.5,0.012,d-0.5);
      // a stool and a lap harp
      const sx=x+side*0.55;B.wood(wood).cyl(sx,it.h,z-0.45,0.17,0.17,0.45,9);B.gold();const hp=[];for(let i=0;i<=10;i++){const a=i/10;hp.push([sx-side*0.45-0.22+a*0.44,it.h+0.55+Math.sin(a*Math.PI)*0.28+a*0.1,z-0.4])}B.rod(hp,0.03,5).rod([hp[0],[sx-side*0.45,it.h+0.05,z-0.4],hp[10]],0.035,5);for(let i=2;i<10;i+=2)B.rod([hp[i],[sx-side*0.45,it.h+0.1,z-0.4]],0.004,3);
    }else if(it.k==='game'){   // a ringboard: pegs on a painted board, and the rings not yet thrown
      k.push({x,y:1.55,z,yaw:side*Math.PI/2});B.wood(WOODS[2],0.7).cyl(0,-0.0,0,0.001,0.001,0.001);
      for(const [r,c] of [[0.44,WOODS[1]],[0.3,[0.5,0.4,0.22]],[0.16,RED]]){B.paint(c,0.75);for(let i=0;i<8;i++){const a0=i/8*TAU,a1=(i+1)/8*TAU,z0=-0.02-(0.44-r)*0.1;k3(B,[0,0,z0],[Math.cos(a0)*r,Math.sin(a0)*r,z0],[Math.cos(a1)*r,Math.sin(a1)*r,z0])}}
      B.gold();for(const [a,b] of [[0,0],[0.22,0.12],[-0.2,0.15],[0.05,-0.27],[-0.24,-0.14],[0.26,-0.12]])B.rod([[a,b,-0.04],[a,b+0.02,-0.14]],0.016);
      B.cloth([0.55,0.45,0.22]).ring(0.22,0.1,-0.11,0.06,0.012,9).ring(-0.2,0.13,-0.09,0.06,0.012,9);for(let i=0;i<3;i++)B.ring(0.66,0.1-i*0.03,-0.05-i*0.012,0.065,0.012,9);k.pop();
    }else if(it.k==='stand'){
      B.wood(top).at(x,0.72,z,w,0.07,d);B.wood(wood);for(const a of [-1,1])for(const b of [-1,1])B.at(x+a*(w/2-0.08),0,z+b*(d/2-0.08),0.08,0.72,0.08);
      for(const q of [-0.18,0.18])row(B,stock,R,x-w/2+0.05,x+w/2-0.05,0.79,z+q,0.42);
    }else if(it.k==='feature'){
      const t=s.trade;
      if(t==='smith'){B.wood(WOODS[2]).cyl(x,0,z,0.28,0.24,0.5,10);B.m(MAT.WIVER,[0.18,0.19,0.22]).at(x,0.5,z,0.24,0.14,0.2).at(x+0.05,0.64,z,0.6,0.14,0.26);k3(B,[x-0.25,0.78,z+0.13],[x-0.58,0.74,z],[x-0.25,0.78,z-0.13]);
        B.iron().rod([[x+0.1,0.8,z],[x+0.42,0.86,z-0.2]],0.018);B.at(x+0.09,0.78,z+0.02,0.09,0.08,0.17);barrel(B,x-0.2,0,z-0.62,0.22,0.55)}
      else if(t==='cloth'){B.wood(wood);for(const a of [-0.55,0.55])for(const b of [-0.35,0.35])B.at(x+a,0,z+b,0.08,1.5,0.08);B.box(x-0.59,1.45,z-0.39,x+0.59,1.53,z-0.31).box(x-0.59,1.45,z+0.31,x+0.59,1.53,z+0.39).box(x-0.55,0.72,z-0.37,x+0.55,0.8,z-0.31);
        for(let i=0;i<13;i++){B.cloth(i%3?CREAM:c2);k.tube([[x-0.48+i*0.08,0.8,z-0.3],[x-0.48+i*0.08,1.4,z+0.3]],0.008,{seg:3})}B.cloth(c2);k.quad([x-0.5,0.8,z-0.34],[x+0.5,0.8,z-0.34],[x+0.5,1.02,z-0.12],[x-0.5,1.02,z-0.12]);k.quad([x-0.5,1.02,z-0.12],[x+0.5,1.02,z-0.12],[x+0.5,0.8,z-0.34],[x-0.5,0.8,z-0.34])}
      else if(t==='apothecary'){B.m(MAT.STONE,[0.30,0.22,0.16]).at(x-0.2,0,z,0.6,0.55,0.6);B.glow([1,0.4,0.06]).at(x-0.2,0.18,z-0.31,0.2,0.16,0.02);B.m(MAT.GADINIUM,[0.72,0.30,0.12]).turned(x-0.2,0.55,z,[[0.18,0],[0.3,0.2],[0.24,0.42],[0.07,0.6],[0.05,0.8]],12);B.rod([[x-0.2,1.33,z],[x+0.05,1.42,z],[x+0.36,1.05,z],[x+0.38,0.75,z]],0.03,6);B.wood(wood).at(x+0.38,0,z,0.4,0.45,0.4);B.paint([0.1,0.35,0.22]).turned(x+0.38,0.45,z,[[0.07,0],[0.14,0.1],[0.05,0.24],[0.06,0.3]],9)}
      else if(t==='potter'){B.wood(wood).cyl(x,0,z,0.32,0.32,0.06,14).cyl(x,0,z,0.05,0.05,0.62,8).cyl(x,0.62,z,0.26,0.26,0.06,14);B.paint([0.36,0.20,0.12]).turned(x,0.68,z,[[0.12,0],[0.17,0.14],[0.09,0.27],[0.12,0.34],[0.1,0.34]],11);B.wood(top).cyl(x+0.45,0,z+0.25,0.16,0.16,0.42,9);ware(B,'potter',R,x-0.48,0,z,1.6)}
      else{B.wood(top).at(x,0.72,z,w,0.08,d);B.wood(wood);for(const a of [-1,1])for(const b of [-1,1])B.at(x+a*(w/2-0.08),0,z+b*(d/2-0.08),0.09,0.72,0.09);
        if(t==='books'){B.paint(RED);k.quad([x-0.3,0.82,z-0.16],[x-0.01,0.84,z-0.16],[x-0.01,0.9,z+0.18],[x-0.3,0.88,z+0.18]);B.paint(CREAM);k.quad([x-0.28,0.835,z-0.14],[x-0.03,0.855,z-0.14],[x-0.03,0.915,z+0.16],[x-0.28,0.895,z+0.16]);k.quad([x+0.03,0.855,z-0.14],[x+0.28,0.835,z-0.14],[x+0.28,0.895,z+0.16],[x+0.03,0.915,z+0.16]);
          B.gold().ring(x+0.42,0.82,z-0.15,0.09,0.014,12,true).rod([[x+0.51,0.82,z-0.15],[x+0.6,0.82,z-0.25]],0.012);ware(B,'books',R,x+0.3,0.8,z+0.22,0.9);B.paint(CREAM).cyl(x-0.45,0.8,z+0.2,0.028,0.028,0.16,6);B.glow([1,0.6,0.15]).ball(x-0.45,0.99,z+0.2,0.02,0.045,0.02,5,3)}
        else{for(let a=-1;a<=1;a++)for(let b=0;b<2;b++){ware(B,t,R,x+a*0.38,0.8,z-0.18+b*0.36,1.05)}row(B,t,R,x-w/2+0.1,x+w/2-0.1,0.12,z,0.42)}}
    }
    yield;
  }
  B.shade=0.55;
  // a bunch of herbs hung by the stalks: sprigs spreading downward from the tie, small leaves along each, some in seed
  function bunch(x,y,z){const leaf=pick([[0.10,0.15,0.035],[0.24,0.19,0.06],[0.15,0.16,0.09]]),head=R()<0.35?pick([[0.30,0.10,0.28],[0.55,0.38,0.06]]):null,len=ra(0.26,0.4);
    B.cloth([0.45,0.32,0.13]).ring(x,y,z,0.022,0.009,6,true);
    for(let i=0;i<7;i++){const a=i*TAU/7+R(),w=ra(0.04,0.13),l=len*ra(0.7,1),tip=[x+Math.cos(a)*w,y-l,z+Math.sin(a)*w];B.wood(WOODS[3]).rod([[x,y+0.04,z],[x+Math.cos(a)*w*0.4,y-l*0.45,z+Math.sin(a)*w*0.4],tip],0.004,3);
      B.m(MAT.LEAVES,leaf);for(let j=2;j<=6;j++){const t=j/6,px=x+(tip[0]-x)*t,py=y+(tip[1]-y)*t,pz=z+(tip[2]-z)*t,b=a+(j&1?1.8:-1.8);k3(B,[px,py+0.02,pz],[px+Math.cos(b)*0.055,py-0.03,pz+Math.sin(b)*0.055],[px,py-0.045,pz])}
      if(head){B.paint(head).ball(tip[0],tip[1],tip[2],0.018,0.026,0.018,4,3)}}}
  // overhead, by trade
  const cy=H-0.19;
  if(trade==='apothecary'||trade==='butcher'||trade==='tavern'){const n=trade==='tavern'?12:16;for(let i=0;i<n;i++){const x=ra(-ix+0.5,ix-0.5),z=ra(-iz*0.3,iz-0.4),l=ra(0.22,0.4);B.wood(WOODS[2]).rod([[x,cy,z],[x,cy-l*0.5,z]],0.005,3);
    if(trade==='butcher'){B.paint([0.30,0.07,0.04]).ball(x,cy-l,z,0.09,0.2,0.08)}
    else if(trade==='tavern'&&i%4===3){B.paint(pick([[0.62,0.55,0.40],[0.50,0.22,0.05]]));for(let j=0;j<8;j++)B.ball(x+(j&1?0.035:-0.035),cy-l*0.5-j*0.045,z+(j&2?0.025:-0.025),0.04,0.04,0.04,5,3)}
    else bunch(x,cy-l*0.5,z)}}
  if(trade==='lanterns')for(let z=-iz+1.0;z<iz-1.2;z+=0.75)for(let x=-ix+0.7;x<ix-0.6;x+=0.7){const y=cy-ra(0.3,0.7);B.iron().rod([[x,cy,z],[x,y+0.2,z]],0.005,3);B.glow(R()<0.65?[1,0.16,0.07]:[1,0.45,0.12]).at(x,y,z,0.15,0.2,0.15);B.gold().at(x,y+0.2,z,0.18,0.02,0.18).at(x,y-0.02,z,0.18,0.02,0.18)}
  if(trade==='cloth')for(const [x,c] of [[-ix+1.1,c2],[-ix+1.7,CREAM],[ix-1.4,pick(CLOTHS)]]){B.cloth(c);k.quad([x,cy,-0.2],[x+0.5,cy,-0.2],[x+0.5,1.9,-0.15],[x,1.9,-0.15]);k.quad([x,1.9,-0.15],[x+0.5,1.9,-0.15],[x+0.5,cy,-0.2],[x,cy,-0.2])}
  if(trade==='armor')for(const q of [-1,1]){const x=q*(ix-0.9),z=-iz+1.0;if(Math.abs(x-doorX)<doorW/2+0.4||tav)continue;B.wood(WOODS[2]).cyl(x,0,z,0.2,0.04,0.1,8).cyl(x,0,z,0.04,0.04,1.3,6);B.m(MAT.WIVER,PALE).turned(x,0.85,z,[[0.17,0],[0.23,0.32],[0.27,0.52],[0.09,0.66]],10);helmet(B.k,x,1.5,z,1.15)}
  if(trade==='flowers')for(let i=0;i<14;i++){const x=(R()<0.5?-1:1)*ra(ix-1.0,ix-0.65),z=ra(-iz+0.5,iz-3);if(Math.hypot(x-doorX,z+iz)>1.4)ware(B,'flowers',R,x,0,z,ra(0.9,1.4))}
  if(trade==='rope')for(let i=0;i<7;i++){const x=ra(-ix+0.6,ix-0.6);B.cloth([0.45,0.32,0.13]);for(let j=0;j<3;j++)B.ring(x,cy-0.3-j*0.03,iz-0.55,0.2,0.022,10)}
  if(tav){   // cloth on the walls, a shelf of mugs, pegs with cloaks, a rack of antlers over the second door
    for(const q of [-1,1])for(let z=-iz+1.2;z<iz-3.2;z+=2.9){const X=q*(ix-0.05),kind=R()*3|0;B.shade=sh(z);
      if(q===P.sx&&items.some(o=>o.k==='hearth'&&Math.abs(o.z-z)<2))continue;
      if(kind===0){B.wood(WOODS[2]).box(X-0.05,2.32,z-0.62,X+0.05,2.4,z+0.62);const c=pick(CLOTHS);B.cloth(c).box(X-0.02,1.62,z-0.52,X+0.02,2.34,z+0.52);B.cloth(GOLD).box(X-0.028,1.72,z-0.52,X+0.028,1.8,z+0.52);B.cloth(CREAM).box(X-0.028,2.14,z-0.52,X+0.028,2.2,z+0.52)}
      else if(kind===1){B.wood(wood).box(X-q*0.2,1.72,z-0.6,X,1.77,z+0.6);for(let j=0;j<5;j++){if(R()<0.6)tankard(B,X-q*0.1,1.77,z-0.48+j*0.24);else ware(B,'potter',R,X-q*0.1,1.77,z-0.48+j*0.24,0.8)}}
      else{B.wood(wood).box(X-q*0.05,1.72,z-0.45,X,1.82,z+0.45);for(const e of [-0.28,0.28])if(R()<0.8){B.cloth(pick([[0.10,0.13,0.20],[0.22,0.12,0.06],[0.09,0.14,0.08]])).turned(X-q*0.13,0.9,z+e,[[0.16,0],[0.12,0.45],[0.09,0.72],[0.03,0.86]],7)}}}
  }
  // a rug on the way in
  {const rz=tav?-iz+1.3:-iz+1.4,w=Math.min(1.5,doorW),c=pick([RED,BLUE,PURPLE,GREEN]);B.shade=0.75;B.cloth(c).at(tav?0:doorX*0.6,0.004,rz,w,0.012,1.7);B.cloth(GOLD).at(tav?0:doorX*0.6,0.006,rz,w-0.24,0.012,1.46);B.cloth(c).at(tav?0:doorX*0.6,0.008,rz,w-0.38,0.012,1.32)}
  // sacks and crates in a corner
  if(!tav){const x=-P.sx*(ix-0.4),z=clamp(iz-3.1,-iz+1,iz);B.shade=sh(z);B.cloth([0.36,0.27,0.14]).turned(x,0,z,[[0.2,0],[0.27,0.2],[0.22,0.5],[0.1,0.6],[0.13,0.66],[0.01,0.64]],8)}
  // the lamps: a lantern on a chain where each light is
  for(const [x,y,z] of lamps){if(y<1.5)continue;B.shade=0.9;B.iron().rod([[x,H-0.02,z],[x,y+0.22,z]],0.008,3);B.gold().turned(x,y+0.12,z,[[0.17,0],[0.03,0.11]],6);B.glow([1,0.45,0.12]).at(x,y-0.09,z,0.16,0.21,0.16);B.gold().at(x,y-0.12,z,0.2,0.03,0.2)}
  k.pop();
}

/* ---------- the asset catalog ---------- */
const sample=(trade,kind='shop')=>({kind,trade,sign:kind==='tavern'?'t0':'s.'+trade,x:0,z:0,y:0,floorY:0.2,yaw:0,w:kind==='tavern'?10:8.5,d:9.5,floors:3,style:0,seed:0.37,district:0,chunk:0,lot:0});
export function storeModel({trade='baker',kind='shop'}={}){
  const k=new Kit(),s=sample(trade,kind);storeGround(k,s);for(const it=storeFurniture(k,s);!it.next().done;);return catalogMesh(k.build());
}
export const STORE_TRADES=TRADES;
