// The rides you can get on, as data and arithmetic: where each is boarded, when the next seat comes round, and where a seat is at any moment. Everything
// goes by the visit's clock, so friends in one car see the same ride. Pure apart from the seat math the models do (src/assets/carnival-rides.js).
//   the Big Wheel stands on the grass behind the stands; the two coasters are over the west and east fences.
import {TAU} from '../lib/math.js';

export const WHEEL={x:-20.8,z:35,ry:Math.PI/2,r:11,n:14,free:7,w:0.105};   // w: radians a second, so a turn takes a minute
/** x, z: where you stand to board. ry: the way its sign faces. seats: in one car. */
export const RIDES={
  wheel:{name:'The Big Wheel',x:-16.4,z:35,ry:Math.PI/2,seats:4,laps:2,line:'Twice round · the best view in town'},
  wood: {name:'The Splinter',x:-25.6,z:19.2,ry:Math.PI/2,seats:4,laps:1,line:'Real timber · mostly'},
  steel:{name:'Loop-de-Doom',x:25.6,z:19.2,ry:-Math.PI/2,seats:4,laps:1,line:'Upside down once · hold on to your hat'},
  kart: {name:'Go-Karts',x:-22.3,z:53.5,ry:Math.PI/2,seats:1,laps:3,track:true,line:'"Tickets, tracksuits, tuning! What will it be?"'},
};
export const RIDE_IDS=Object.keys(RIDES);
export const wheelTurn=T=>(T*WHEEL.w)%TAU;
const step=WHEEL.n/WHEEL.free,wrap=a=>((a%TAU)+TAU)%TAU;
/** The next empty tub at the foot of the wheel: {car, wait}. A tub can be boarded for a moment before and after the very bottom. */
export function nextTub(T){let best=null;for(let k=0;k<WHEEL.free;k++){const i=k*step,a=wrap(wheelTurn(T)+i/WHEEL.n*TAU+Math.PI/2+0.13),wait=a<0.26?0:(TAU-a)/WHEEL.w;if(!best||wait<best.wait)best={car:i,wait}}return best}
/** How far round car i has got since the bottom, 0..1. */
export const roundTub=(T,i)=>wrap(wheelTurn(T)+i/WHEEL.n*TAU+Math.PI/2)/TAU;
/** Where the four sit in a tub, as x (along the wheel) and z (out of it), and the way each faces (0 = -z). */
export const TUB_SEATS=[[0.3,0.6],[-0.3,0.6],[0.3,-0.6],[-0.3,-0.6]];
/** The first seat of a car nobody has: taken is a list of seat numbers. -1 when it is full. */
export const freeSeat=(id,taken)=>{for(let s=0;s<RIDES[id].seats;s++)if(!taken.includes(s))return s;return -1};
