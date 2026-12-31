// What the two kinds of ride on the roads are made like, for whoever draws them, sits in them or walks round them: the ring's carriage and the
// village's cart (carriages.js). In the body's own frame, x right, z back. Pure.
//   lookOf(c) -> {seats:[[x,z,the way one looks]..], order (the first to be taken), floor (feet), sit (how high a seat is over the floor), box: the driver's [x,z], up,
//     lamps:[[x,y,z]..], most: how many others ride along at the most}
import {COACH} from './carriages.js';

const CARRIAGE={seats:[[-0.34,1.07,0],[0.34,1.07,0],[-0.34,-0.42,Math.PI],[0.34,-0.42,Math.PI]],order:[0,3,1,2],floor:COACH.floor,sit:0.45,box:[0,-0.95],up:1.34,lamps:[[-0.98,1.85,-0.72],[0.98,1.85,-0.72]],most:1};
// along both sides, looking across at each other: the best seats are at the back
const side=(s,z)=>[s*0.62,z,s*Math.PI/2];
const CART={seats:[side(-1,1.5),side(1,1.5),side(-1,0.85),side(1,0.85),side(-1,0.2),side(1,0.2)],order:[0,1,2,3,4,5],floor:0.98,sit:0.42,box:[0,-0.92],up:1.52,lamps:[[-1.0,2.24,2.04],[1.0,2.24,2.04]],most:2};
export const lookOf=c=>c.cart?CART:CARRIAGE;
export const LOOKS=[CARRIAGE,CART];
