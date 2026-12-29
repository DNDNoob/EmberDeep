// The roof of the college's long hall: the stair up to it, its paving and railing, and what the scholars keep there. The numbers are in
// src/aritor/college-roof.js; the hall itself is in aritor-landmarks.js.   terrace(k,L,H)   greatScope(o) -> geometry, alone (catalog)
import {Kit} from './aritor-kit.js';
import {TAU} from '../lib/math.js';
import {ORBITS,FAR} from '../aritor/agravosk-system.js';
import {ROOF,STAIR,SCOPE,DESK,RINGS,POTS,SHELTER} from '../aritor/college-roof.js';
import {COL,marble,stone,gold,paint,dark,deck,molding,balustrade,archPanel} from './aritor-masonry.js';
import {blades} from './aritor-wayside.js';
import {mulberry32} from '../lib/rng.js';

const WOOD=[0.16,0.085,0.04],HEM=[0.42,0.27,0.10],PALE=[0.80,0.60,0.26];
const wood=(k,c=WOOD,s=0.3)=>k.mat(4,{color:c,seed:s}),metal=(k,c=HEM)=>k.mat(5,{color:c});
// a bar between two heights along +z: four sides
function slant(k,x0,x1,ya,yb,za,zb,h){
  k.quad([x1,ya,za],[x1,yb,zb],[x1,yb+h,zb],[x1,ya+h,za]);k.quad([x0,yb,zb],[x0,ya,za],[x0,ya+h,za],[x0,yb+h,zb]);
  k.quad([x0,ya+h,za],[x1,ya+h,za],[x1,yb+h,zb],[x0,yb+h,zb]);k.quad([x0,ya,za],[x1,ya,za],[x1,ya+h,za],[x0,ya+h,za]);k.quad([x1,yb,zb],[x0,yb,zb],[x0,yb+h,zb],[x1,yb+h,zb]);
}
// one flight climbing +z from the frame's origin, its open side toward +x: solid below, with blind arches in the masonry and a sloping balustrade
function flight(k,len,y0,y1,n,L){
  const w=STAIR.w,X=w/2,rise=(y1-y0)/n,run=len/n,o=0.2;
  if(L){stone(k,COL.stone);k.quad([-X,y0,0],[X,y0,0],[X,y1,len],[-X,y1,len]);if(y0>0)k.box(-X,-3,0,X,y0,len,{faces:'e'});k.tri([X,y0,len],[X,y0,0],[X,y1,len]);marble(k,COL.warm);if(L<2)slant(k,X-0.1,X+0.14,y0,y1,0,len,1.05);return}
  marble(k,COL.warm,0.95);k.stairs(w,rise,run,n,{y:y0});
  stone(k,COL.stone);if(y0>0)k.box(-X,-3,0,X,y0,len,{faces:'we'});else k.box(-X,-3,0,X,0,len,{faces:'e'});
  // the wall that carries the balustrade, a string along its foot of the slope
  k.quad([X+0.02,y0>0?-3:-1,len],[X+0.02,y0>0?-3:-1,0],[X+0.02,y0+rise,0],[X+0.02,y1+rise,len]);
  marble(k,COL.warm);slant(k,X-0.12,X+0.16,y0+rise,y1+rise,0,len,0.2);slant(k,X-0.13,X+0.19,y0+0.92,y1+0.92,0,len,0.15);
  const m=Math.round(len/0.42);for(let i=0;i<m;i++){const t=(i+0.5)/m,y=y0+(y1-y0)*t;k.lathe([[0.08,0.3],[0.055,0.36],[0.115,0.52],[0.1,0.62],[0.048,0.82],[0.075,0.9],[0.075,0.94]],8,{x:X+0.03,y,z:t*len})}
  // blind arches, as tall as the slope lets them be, each in a raised ring
  const bays=Math.round(len/3.5),bw=len/bays;
  for(let i=0;i<bays;i++){const z=(i+0.5)*bw,h=Math.min(y0+(y1-y0)*(i+0.15)/bays-0.5,y0>0?6.1:5.6),W=Math.min(2.2,h*1.4);if(h<1.3)continue;
    k.push({x:X+0.02,y:0,z,yaw:-Math.PI/2});stone(k,COL.darkstone,0.6);archPanel(k,0,0.3,-0.02,W,h-0.3,12);
    marble(k,COL.warm);const R=W/2+0.12,sp=h-W/2,p=[[-R,0.3,-0.04]];for(let j=0;j<=12;j++){const a=Math.PI*(1-j/12);p.push([Math.cos(a)*R,sp+Math.sin(a)*R,-0.04])}p.push([R,0.3,-0.04]);k.tube(p,0.13,{seg:5});
    k.box(-0.13,h-0.05,-0.24,0.13,h+0.45,0);k.box(-R-0.2,0,-0.2,R+0.2,0.3,0,{faces:'nwet'});
    k.pop()}
}
const post=(k,x,z,y,h=1.35)=>{marble(k,COL.warm);k.box(x-0.27,y,z-0.27,x+0.27,y+h,z+0.27,{bevel:0.03});k.box(x-0.34,y+h,z-0.34,x+0.34,y+h+0.12,z+0.34);k.lathe([[0.1,0],[0.17,0.05],[0.25,0.15],[0.275,0.27],[0.24,0.4],[0.14,0.49],[0.001,0.53]],16,{x,y:y+h+0.12,z})};

// the long glass: a stone pier with a graduated ring, a fork that turns on it, and a tube of drawn lengths whose gadinium rings are
// lined up one behind another. It looks along local -z, upward. Its low end is at a man's eye.
function scope(k,L){
  const r=SCOPE.r;marble(k,COL.shade);k.cyl(0,0,0,r,r-0.05,0.07,L?10:28);if(L>1)return;
  marble(k,COL.warm);k.lathe([[0.62,0.07],[0.62,0.2],[0.5,0.3],[0.44,0.42],[0.42,0.88],[0.5,0.98],[0.58,1.02],[0.58,1.12],[0,1.12]],L?8:20);
  metal(k,PALE);k.lathe([[0.4,1.12],[0.54,1.12],[0.54,1.17],[0.4,1.17]],L?10:36);
  if(!L){metal(k,[0.10,0.07,0.04]);for(let i=0;i<48;i++){const a=i/48*TAU,q=i%4?0.045:0.09;k.push({y:1.171,yaw:a});k.box(0.535-q,0,-0.004,0.535,0.004,0.004,{faces:'t'});k.pop()}}
  metal(k);k.cyl(0,1.12,0,0.3,0.24,0.14,L?8:18);for(const s of [-1,1]){k.tube([[s*0.1,1.24,0],[s*0.24,1.34,0],[s*0.27,1.55,0],[s*0.27,1.86,0]],0.055,{seg:L?4:8});k.sphere(s*0.29,1.88,0,0.085,0.085,0.085,{seg:10,rings:6})}
  k.tube([[-0.29,1.88,0],[0.29,1.88,0]],0.035,{seg:6});
  const up=0.62,c=Math.cos(up),s=Math.sin(up),at=(t,q=0)=>[0,1.88+t*s+q*c,-t*c+q*s],seg=L?7:20;   // t along the tube, q above it
  const tube=(a,b,R,col)=>{metal(k,col);k.tube([at(a),at(b)],R,{seg})};
  tube(-0.72,0.5,0.1,HEM);tube(0.5,1.7,0.135,PALE);tube(1.7,2.9,0.175,HEM);
  if(L)return;
  for(const [t,R] of [[-0.72,0.12],[-0.3,0.115],[0.44,0.15],[0.56,0.15],[1.62,0.19],[1.76,0.19],[2.3,0.187],[2.8,0.2],[2.9,0.205]])tube(t,t+0.05,R,t===2.9?PALE:[0.30,0.18,0.06]);
  tube(-0.86,-0.72,0.055,[0.14,0.085,0.04]);tube(-0.92,-0.86,0.075,[0.05,0.035,0.025]);
  k.mat(7,{color:[0.2,0.34,0.46],y:0.06});k.push();{const p=at(2.955);k.sphere(p[0],p[1],p[2],0.165,0.13,0.13,{seg:16,rings:8})}k.pop();
  // the smaller finder on its two brackets, and the weight that balances the long end
  metal(k,PALE);k.tube([at(-0.45,0.21),at(0.75,0.25)],0.034,{seg:10});for(const t of [-0.2,0.5]){metal(k);k.tube([at(t,0.08),at(t,0.24)],0.018,{seg:6})}
  metal(k);k.tube([at(0,-0.1),at(-0.5,-0.34)],0.022,{seg:6});{const p=at(-0.56,-0.37);k.sphere(...p,0.11,0.11,0.11,{seg:12,rings:8})}
  // the toothed quarter circle that holds it at its height, with a little wheel
  metal(k,PALE);const arc=[];for(let i=0;i<=14;i++){const a=-0.2+i/14*1.5;arc.push([0.2,1.88-Math.sin(a)*0.62,Math.cos(a)*0.62-0.05])}k.tube(arc,0.02,{seg:5});
  for(const i of [0,7,14])k.tube([[0.2,1.88,0],arc[i]],0.012,{seg:4});
  {const p=arc[10];k.push({x:0.29,y:p[1],z:p[2],yaw:Math.PI/2});for(let i=0;i<6;i++){const a=i*TAU/6;k.tube([[0,0,0],[Math.cos(a)*0.12,Math.sin(a)*0.12,0]],0.008,{seg:4})}const q=[];for(let i=0;i<=18;i++){const a=i/18*TAU;q.push([Math.cos(a)*0.12,Math.sin(a)*0.12,0])}k.tube(q,0.014,{seg:5,caps:false});k.pop()}
}
export const greatScope=({lod=0}={})=>{const k=new Kit();scope(k,lod);return k.build()};

// the desk of the log: a sloped top with the great book open on it, ink, a sand box, a lamp, and a stool drawn up
function desk_(k){
  const w=DESK.w/2,d=DESK.d/2;wood(k);for(const x of [-w+0.07,w-0.07])for(const z of [-d+0.07,d-0.07])k.lathe([[0.05,0],[0.05,0.08],[0.032,0.14],[0.05,0.42],[0.035,0.66],[0.055,0.74]],7,{x,z});
  k.box(-w,0.74,-d,w,0.8,d,{bevel:0.015});k.box(-w+0.05,0.6,-d+0.05,w-0.05,0.74,d-0.05,{faces:'nswe'});
  wood(k,[0.21,0.12,0.055],0.6);k.box(-0.55,0.8,-d+0.06,0.55,0.84,d-0.06,{faces:'nswe'});
  // front is -z (toward the writer): the slope rises away from them
  const S=z=>0.84+(z+0.3)*0.28;k.quad([0.55,S(-0.32),-0.32],[-0.55,S(-0.32),-0.32],[-0.55,S(0.36),0.36],[0.55,S(0.36),0.36]);k.quad([-0.55,0.8,0.36],[0.55,0.8,0.36],[0.55,S(0.36),0.36],[-0.55,S(0.36),0.36]);
  for(const s of [-1,1])k.tri([s*0.55,0.8,-0.32],[s*0.55,s>0?S(0.36):0.8,0.36],[s*0.55,s>0?0.8:S(0.36),0.36]);
  paint(k,[0.22,0.035,0.03]);k.quad([0.44,S(-0.26)+0.012,-0.26],[-0.44,S(-0.26)+0.012,-0.26],[-0.44,S(0.27)+0.012,0.27],[0.44,S(0.27)+0.012,0.27]);
  for(const s of [-1,1]){paint(k,[0.80,0.73,0.55]);const P=[0,0.12,0.26,0.41],hgt=[0.02,0.05,0.045,0.022],r=z=>P.map((x,i)=>[s*x,S(z)+hgt[i],z]);k.sheet([r(-0.24),r(0.25)]);
    paint(k,[0.09,0.06,0.05]);for(let i=0;i<11;i++){const z=0.2-i*0.038,l=0.27*(s>0&&i>6?0:0.7+0.3*Math.abs(Math.sin(i*2.7)));if(l)k.quad([s>0?0.07+l:-0.07,S(z)+0.056,z-0.006],[s>0?0.07:-0.07-l,S(z)+0.056,z-0.006],[s>0?0.07:-0.07-l,S(z)+0.059,z+0.006],[s>0?0.07+l:-0.07,S(z)+0.059,z+0.006])}}
  metal(k);k.lathe([[0.05,0],[0.055,0.05],[0.03,0.07],[0.03,0.085]],9,{x:0.72,y:0.8,z:-0.05});paint(k,[0.7,0.66,0.6]);k.tube([[0.72,0.85,-0.05],[0.77,1.0,-0.02],[0.86,1.13,0.02]],f=>0.006+f*0.012,{seg:4});
  wood(k,[0.28,0.17,0.08]);k.box(-0.84,0.8,-0.2,-0.66,0.87,-0.06,{bevel:0.01});
  metal(k);k.cyl(-0.76,0.8,0.2,0.08,0.06,0.03,10);k.tube([[-0.76,0.82,0.2],[-0.76,1.2,0.22],[-0.66,1.27,0.18],[-0.6,1.24,0.14]],0.012,{seg:5});k.mat(8,{color:COL.faddras,y:0.2});k.box(-0.66,1.07,0.08,-0.54,1.19,0.2);metal(k);k.box(-0.67,1.19,0.07,-0.53,1.22,0.21);
  wood(k);k.push({z:-0.95});k.cyl(0,0.44,0,0.19,0.2,0.05,14);for(let i=0;i<3;i++){const a=i*TAU/3+0.4;k.tube([[Math.cos(a)*0.12,0.44,Math.sin(a)*0.12],[Math.cos(a)*0.2,0,Math.sin(a)*0.2]],0.022,{seg:5})}k.pop();
}

export function terrace(k,L,H){
  const R=ROOF,S=STAIR,B=S.b,r=mulberry32(77);
  // paving: a marble field with a darker border
  stone(k,COL.stone);deck(k,R.x0-0.5,R.z0,R.x1,R.z1,H+0.01);
  if(L<2){marble(k,COL.warm,1,3);deck(k,R.x0+0.8,R.z0+0.8,R.x1-0.8,R.z1-0.8,H+0.022)}
  // the end of the tiled roof: a wall with a coping that follows the slope, and a round window
  const zm=(R.z0+R.z1)/2,D=(R.z1-R.z0)/2,h=5.1,X=R.x0;stone(k,COL.stone);
  k.poly([[X,H,R.z1+0.1],[X,H,R.z0-0.1],[X,H+0.5,R.z0-0.1],[X,H+h+0.3,zm],[X,H+0.5,R.z1+0.1]],[1,0,0]);k.poly([[X-0.5,H,R.z0-0.1],[X-0.5,H,R.z1+0.1],[X-0.5,H+0.5,R.z1+0.1],[X-0.5,H+h+0.3,zm],[X-0.5,H+0.5,R.z0-0.1]],[-1,0,0]);
  marble(k,COL.warm);for(const s of [-1,1]){const a=zm+s*(D+0.2),q=[[X-0.6,H+0.42,a],[X+0.12,H+0.42,a],[X+0.12,H+h+0.32,zm],[X-0.6,H+h+0.32,zm]],up=q.map(p=>[p[0],p[1]+0.22,p[2]]);
    const Q=(a,b,c,d)=>s<0?k.quad(b,a,d,c):k.quad(a,b,c,d);Q(...up);k.quad(...(s>0?[q[1],up[1],up[2],q[2]].reverse():[q[1],q[2],up[2],up[1]].reverse()));k.quad(...(s>0?[q[0],q[3],up[3],up[0]].reverse():[q[0],up[0],up[3],q[3]].reverse()));Q(q[0],q[1],up[1],up[0])}
  if(L<2){k.lathe([[0.18,0],[0.3,0.25],[0.12,0.45],[0.3,0.75],[0.22,1],[0,1.25]],L?6:10,{x:X-0.24,y:H+h+0.5,z:zm})}
  // the railing
  balustrade(k,[[X,R.z0],[R.x1,R.z0],[R.x1,R.z1],[S.top.x1,R.z1]],H,L,{fine:true,color:COL.warm,every:7.6,space:0.5});balustrade(k,[[S.top.x0,R.z1],[X,R.z1]],H,L,{fine:true,color:COL.warm,every:6,space:0.5});
  // the stair: two flights, the landing between and the one at the head
  k.push({x:S.a.x,z:S.a.z0});flight(k,S.a.z1-S.a.z0,S.a.y0,S.a.y1,44,L);k.pop();
  k.push({x:B.x0,z:B.z,yaw:-Math.PI/2});flight(k,B.x0-B.x1,B.y0,B.y1,40,L);k.pop();
  for(const q of [S.mid,S.top]){stone(k,COL.stone);k.box(q.x0,-3,q.z0,q.x1,q.y-0.02,q.z1,{faces:'swe'});marble(k,COL.warm,1,L?0:3);deck(k,q.x0,q.z0,q.x1,q.z1,q.y);if(!L)molding(k,q===S.mid?[[q.x1,q.z0],[q.x1,q.z1],[q.x0,q.z1]]:[[q.x1,q.z1],[q.x0,q.z1],[q.x0,q.z0]],q.y-0.4,0.35,0.22,L,false)}
  const o=0.02,mx=S.mid.x1+o,mz=S.mid.z1+o,T=S.top;
  balustrade(k,[[mx,S.mid.z0],[mx,mz],[S.mid.x0,mz]],S.mid.y,L,{fine:true,color:COL.warm,every:9,space:0.42,balls:false,h:1.07});balustrade(k,[[T.x1,T.z1+o],[T.x0,T.z1+o],[T.x0,R.z1]],H,L,{fine:true,color:COL.warm,every:9,space:0.42,balls:false,h:1.07});
  if(L>1)return;
  for(const [x,z,y] of [[S.a.x+S.w/2+0.03,S.a.z0-0.1,0],[mx,mz,S.mid.y],[mx,S.mid.z0,S.mid.y],[S.mid.x0,mz,S.mid.y],[T.x1,T.z1+o,H],[T.x0,T.z1+o,H]])post(k,x,z,y);
  // under the landing, a fountain niche to the quad's outer walk
  k.push({x:mx-0.02,z:(S.mid.z0+S.mid.z1)/2,yaw:-Math.PI/2});stone(k,COL.darkstone,0.6);archPanel(k,0,0.9,-0.03,1.4,3.4,L?4:12);marble(k,COL.white);k.lathe([[0.2,0],[0.16,0.4],[0.5,0.72],[0.62,0.9],[0.55,0.9],[0.3,0.78],[0,0.76]],L?6:14,{z:-0.3});k.mat(9,{color:[0.02,0.09,0.11]});k.disc(0,0.85,-0.3,0.5,14);k.pop();
  k.push({x:SCOPE.x,y:H+0.02,z:SCOPE.z,yaw:SCOPE.yaw});scope(k,L);k.pop();
  if(L)return;
  // orbits let into the paving, each with its world on it, round a gadinium sun
  const n=Object.keys(ORBITS).length+FAR.length;k.push({x:RINGS.x,y:H+0.03,z:RINGS.z});marble(k,COL.white);k.disc(0,0,0,RINGS.r,72);gold(k);k.disc(0,0.004,0,0.55,28);for(let i=0;i<16;i++){const a=i/16*TAU,b=0.075,c=i&1?0.8:1.0;k.tri([Math.cos(a+b)*0.6,0.004,Math.sin(a+b)*0.6],[Math.cos(a-b)*0.6,0.004,Math.sin(a-b)*0.6],[Math.cos(a)*c,0.004,Math.sin(a)*c])}
  for(let i=0;i<n;i++){const q=1.35+(RINGS.r-1.6)*i/(n-1),a=i*2.4+0.6;marble(k,i&1?[0.10,0.12,0.16]:[0.26,0.07,0.05]);k.disc(0,0.004,0,q+0.05,64,{inner:q-0.05});gold(k);k.disc(Math.cos(a)*q,0.009,Math.sin(a)*q,0.2,18,{inner:0.15});k.push({x:Math.cos(a)*q,y:0.012,z:Math.sin(a)*q});marble(k,[[0.55,0.2,0.1],[0.12,0.25,0.4],[0.6,0.45,0.2],[0.2,0.35,0.2]][i%4]);k.disc(0,0,0,0.15,16);k.pop()}
  marble(k,[0.10,0.12,0.16]);k.disc(0,0.004,0,RINGS.r+0.35,72,{inner:RINGS.r});k.pop();
  k.push({x:DESK.x,y:H+0.02,z:DESK.z,yaw:DESK.yaw});desk_(k);k.pop();
  // stone pots, some with a clipped bush, some with grasses
  for(const [x,z,kind] of POTS){k.push({x,y:H+0.02,z});marble(k,COL.white);k.lathe([[0.26,0],[0.26,0.08],[0.17,0.14],[0.3,0.3],[0.42,0.56],[0.46,0.62],[0.42,0.66],[0.36,0.6],[0,0.58]],14);
    if(kind===1)blades(k,r,0,0.55,0,46,0.75,[0.09,0.15,0.05]);else{k.mat(10,{color:kind?[0.05,0.10,0.045]:COL.leaf,y:0.01,seed:r()});const lump=()=>0.86+r()*0.28;if(kind)k.sphere(0,1.05,0,0.46,0.52,0.46,{seg:14,rings:10,noise:lump});else k.lathe([[0.001,0.5],[0.4,0.62],[0.36,1.0],[0.2,1.6],[0.001,2.05]],10)}
    k.pop()}
  // the lean-to: tiles on two posts, shelves of rolled charts behind, a table with one unrolled
  const G=SHELTER,y=H+0.02;wood(k);for(const z of [G.z0,G.z1])k.box(G.x1-0.09,y,z-0.09,G.x1+0.09,y+G.h-0.3,z+0.09,{bevel:0.02});k.box(G.x1-0.08,y+G.h-0.3,G.z0-0.3,G.x1+0.08,y+G.h-0.12,G.z1+0.3);
  for(let i=0;i<=6;i++){const z=G.z0+(G.z1-G.z0)*i/6;k.push({x:G.x0,z});const a=[0,y+G.h+0.75,0],b=[G.x1-G.x0+0.35,y+G.h-0.2,0];k.tube([a,b],0.05,{seg:4});k.pop()}
  k.mat(3,{color:COL.tile});{const a=X-0.02,b=G.x1+0.45,ya=y+G.h+0.86,yb=y+G.h-0.16,c=G.z0-0.35,d=G.z1+0.35,q=Math.hypot(b-a,ya-yb);k.quad([b,yb,d],[b,yb,c],[a,ya,c],[a,ya,d],{uv:[[0,0],[d-c,0],[d-c,q],[0,q]]});k.quad([b,yb-0.07,d],[b,yb-0.07,c],[b,yb,c],[b,yb,d]);wood(k,[0.12,0.065,0.03]);k.quad([a,ya-0.06,d],[a,ya-0.06,c],[b,yb-0.07,c],[b,yb-0.07,d])}
  const sx=X+0.02,sz0=G.z0+0.5,sz1=G.z1-0.5;wood(k,[0.13,0.07,0.035]);for(let i=0;i<=4;i++){const z=sz0+(sz1-sz0)*i/4;k.box(sx,y,z-0.03,sx+0.5,y+1.95,z+0.03)}for(const h of [0.1,0.55,1.0,1.45,1.92])k.box(sx,y+h,sz0,sx+0.5,y+h+0.035,sz1);
  for(let c=0;c<4;c++)for(let q=0;q<4;q++){const z0=sz0+(sz1-sz0)*c/4+0.12,h=y+0.14+q*0.45;
    if((c+q)%3===0){for(let j=0;j<8;j++){const z=z0+j*0.115,t=0.2+r()*0.12;paint(k,[[0.30,0.05,0.04],[0.05,0.09,0.2],[0.07,0.14,0.07],[0.30,0.2,0.08]][r()*4|0]);k.box(sx+0.05,h,z,sx+0.4,h+t,z+0.09)}}
    else for(let j=0;j<9;j++){const z=z0+(j%5)*0.17+(j>4?0.08:0),e=h+0.05+(j>4?0.1:0);paint(k,[0.72,0.62+r()*0.08,0.42+r()*0.1]);k.push({x:sx+0.06,y:e,z,yaw:0});k.tube([[0,0,0],[0.42+r()*0.08,0,0]],0.048,{seg:7});k.pop()}}
}
