// Aritor's civic buildings, drawn from a descriptor (src/aritor/civic/) in the city's mesh format.
//   yield* civicExterior(k,b,lod)   the outside in the building's own frame, y 0 = the site: walls with their openings, roofs, yard walls,
//                                   steps, what stands in the yard, and the descriptor's own exterior(X,lod)
//   yield* civicInterior(k,b)       rooms and furniture in world coordinates, lit by their rooms (material.js, mt.w = 2*room + shade)
//   cellDoor(k,w)                   a barred door, hinged at x 0, w wide
//   DRAW[kind](B,item)              furniture, in the item's frame (front toward -z), on the brush of aritor-interiors.js
//   exteriorKit(k,b,lod) -> X       buttress, arch, gateArch, crenels, colonnade, dome, stairs, bars, tower, banner, lantern, sign, chimney, hill
import {Kit,MAT,catalogMesh} from './aritor-kit.js';
import {brush,barrel,tankard} from './aritor-interiors.js';
import {nimrootDraw} from './aritor-nimroot.js';
import {KIT} from './aritor-civic-kit.js';
import {stained,vaultOver,domeOver,roundWall,archFill,roundArch,TEMPLE} from './aritor-temple-kit.js';
import {latrineDraw} from './aritor-latrine-kit.js';
import {monumentSteps} from './aritor-monuments.js';
import {caveSkin} from './aritor-deep-kit.js';
import {thing} from './aritor-housewares.js';
import {signFace,signRect,hangKey} from '../aritor/signs.js';
import {hangingSign} from './aritor-signs.js';
import {wallBoxes,doorRect,cutRect,wells,RISE,UPPER,POOL} from '../aritor/civic/layout.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';

const IRON=[0.035,0.033,0.032],OAK=[0.20,0.11,0.05],DARKOAK=[0.11,0.062,0.03],PINE=[0.33,0.21,0.10],STEEL=[0.30,0.33,0.38],DULL=[0.11,0.12,0.14],RED=[0.23,0.020,0.025],GRAY=[0.22,0.22,0.23],STRAW=[0.50,0.38,0.12],LINEN=[0.55,0.50,0.40],CREAM=[0.62,0.54,0.39],JUTE=[0.29,0.215,0.115];

/* ---------- shapes everybody shares ---------- */
// bars in the plane z=0 from x0 to x1, y0 to y1
export function bars(B,x0,x1,y0,y1,z=0,gap=0.13){
  B.iron();const n=Math.max(1,Math.round((x1-x0)/gap));
  for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;B.rod([[x,y0,z],[x,y1,z]],0.016,5)}
  for(const y of [y0+0.12,(y0+y1)/2,y1-0.1])B.box(x0,y-0.025,z-0.022,x1,y+0.025,z+0.022);
}
export function cellDoor(k,w=1.2){
  const B=brush(k,{seed:0.4,x:0,z:0},false);bars(B,0.02,w-0.02,0.04,2.35);
  B.iron().box(0,0,-0.03,0.07,2.4,0.03).box(w-0.07,0,-0.03,w,2.4,0.03).box(w-0.24,1.0,-0.05,w-0.07,1.22,0.05);
  return k;
}
// an arch of stones in the plane z, over an opening w wide whose head is at y
export function arch(k,x,y,z,w,rise=w*0.3,r=0.14){const p=[];for(let i=0;i<=12;i++){const a=Math.PI*(1-i/12);p.push([x+Math.cos(a)*w/2,y-rise+Math.sin(a)*rise,z])}k.tube(p,r,{seg:6,caps:false})}

/* ---------- furniture ---------- */
const legs=(B,L,D,h,t=0.08)=>{for(const a of [-1,1])for(const b of [-1,1])B.at(a*(L/2-t),0,b*(D/2-t),t,h,t)};
function spear(B,x,z,h=2.1){B.wood(PINE).rod([[x,0.05,z],[x,h,z]],0.018,5);B.m(MAT.WIVER,STEEL).turned(x,h,z,[[0.035,0],[0.05,0.06],[0.001,0.26]],4)}
function shield(B,x,y,z,c=RED){B.paint(c).ball(x,y,z,0.27,0.33,0.04,12,8);B.m(MAT.WIVER,STEEL).ball(x,y,z-0.045,0.07,0.07,0.04,8,5);B.paint(GRAY).box(x-0.025,y-0.3,z-0.047,x+0.025,y+0.3,z-0.035)}
export const DRAW={
  desk(B,it){B.wood(OAK).at(0,0.72,0,it.L,0.07,it.D);B.wood(DARKOAK);for(const a of [-1,1])B.at(a*(it.L/2-0.24),0,0,0.42,0.72,it.D-0.1);B.at(0,0.25,-it.D/2+0.06,it.L-0.8,0.47,0.04);
    thing(B,'openbook',B.R,-0.25,0.79,0.05);thing(B,'inkwell',B.R,0.15,0.79,0.12);thing(B,'candle',B.R,0.55,0.79,-0.1);thing(B,'scrolls',B.R,-0.55,0.79,-0.1,0.8)},
  table(B,it){const h=0.76;B.wood(OAK).at(0,h,0,it.L,0.07,it.D);B.wood(DARKOAK);legs(B,it.L,it.D,h,0.11);B.at(0,0.2,0,it.L-0.3,0.07,0.09);
    for(let x=-it.L/2+0.3;x<it.L/2-0.2;x+=0.55){const q=B.R();if(q<0.3)tankard(B,x,h+0.07,(B.R()-0.5)*it.D*0.5);else if(q<0.75)thing(B,['bowl','plate','jug','loaf','board','mug'][B.R()*6|0],B.R,x,h+0.07,(B.R()-0.5)*it.D*0.45)}},
  bench(B,it){B.wood(OAK).at(0,0.41,0,it.L,0.07,it.D);B.wood(DARKOAK);legs(B,it.L,it.D,0.41,0.07);B.at(0,0.14,0,it.L-0.25,0.05,0.06)},
  chair(B){B.wood(OAK).at(0,0.43,0,0.48,0.05,0.46);B.wood(DARKOAK);legs(B,0.48,0.46,0.43,0.055);for(const a of [-1,1])B.at(a*0.2,0.48,0.2,0.05,0.55,0.05);B.wood(OAK).at(0,0.82,0.2,0.46,0.18,0.035)},
  stool(B){B.wood(OAK).cyl(0,0.42,0,0.19,0.19,0.05,10);B.wood(DARKOAK);for(let i=0;i<3;i++){const a=i*TAU/3;B.rod([[Math.cos(a)*0.15,0,Math.sin(a)*0.15],[Math.cos(a)*0.09,0.43,Math.sin(a)*0.09]],0.025,5)}},
  bunk(B){B.wood(DARKOAK);for(const a of [-1,1])for(const b of [-1,1])B.at(a*0.46,0,b*1.0,0.09,1.95,0.09);
    for(const y of [0.24,1.34]){B.wood(OAK).at(0,y,0,1.0,0.1,2.05);B.cloth(LINEN).at(0,y+0.1,0,0.86,0.11,1.9);B.cloth(B.R()<0.5?RED:GRAY).at(0,y+0.14,-0.28,0.9,0.1,1.2);B.cloth(CREAM).ball(0,y+0.27,0.72,0.3,0.08,0.19,9,5)}
    B.wood(PINE);for(let y=0.45;y<1.4;y+=0.27)B.rod([[0.5,y,-0.95],[0.5,y,-0.55]],0.018,5);for(const z of [-0.95,-0.55])B.rod([[0.5,0,z],[0.5,1.55,z]],0.022,5)},
  cot(B){B.wood(DARKOAK);legs(B,0.9,1.95,0.34,0.08);B.wood(OAK).at(0,0.3,0,0.9,0.07,1.95);B.cloth(JUTE).at(0,0.37,0,0.82,0.08,1.85);B.cloth([0.16,0.14,0.11]).at(0.05,0.44,-0.4,0.7,0.06,0.85);B.cloth(JUTE).ball(0,0.5,0.72,0.26,0.07,0.17,8,5)},
  rack(B,it){const L=it.L;B.wood(DARKOAK);for(const a of [-1,1])B.at(a*(L/2-0.05),0,0.05,0.09,1.55,0.3);B.wood(OAK);for(const y of [0.2,1.35])B.at(0,y,0.05,L,0.08,0.16);for(let x=-L/2+0.22;x<L/2-0.15;x+=0.24)spear(B,x,-0.06,1.9+B.R()*0.3)},
  shields(B,it){for(let x=-it.L/2+0.3,i=0;x<it.L/2;x+=0.65,i++){shield(B,x,1.5,-0.06,i&1?GRAY:RED);shield(B,x,0.75,-0.06,i&1?RED:GRAY)}},
  shelf(B,it){const L=it.L,D=it.D;B.wood(DARKOAK);for(const a of [-1,1])B.at(a*(L/2-0.03),0,0,0.06,2,D);B.at(0,0,D/2-0.015,L,2,0.03);
    for(const y of [0.12,0.68,1.24,1.8]){B.wood(OAK).at(0,y,0,L,0.045,D);if(y<1.7)for(let x=-L/2+0.2;x<L/2-0.18;x+=0.3){const q=B.R();if(q<0.8)thing(B,['bookstack','jug','bottle','basket','linen','scrolls','kettle'][B.R()*7|0],B.R,x,y+0.045,0,0.8)}}},
  bars(B,it){bars(B,-it.L/2,it.L/2,0.02,2.4);bars(B,-it.L/2,it.L/2,2.45,3.2)},
  partition(B,it){B.m(MAT.STONE,[0.15,0.145,0.13]).at(0,0,0,it.L,2.55,it.D);bars(B,-it.L/2,it.L/2,2.55,3.2)},
  chest(B,it){
    B.wood(OAK).at(0,0,0,it.L,0.42,it.D);B.wood(DARKOAK).at(0,0.42,0,it.L+0.04,0.14,it.D+0.04);B.iron();for(const a of [-0.32,0.32])B.at(a*it.L,0,0,0.06,0.57,it.D+0.06);B.gold().at(0,0.34,-it.D/2-0.015,0.1,0.12,0.02)},
  stand(B){B.wood(DARKOAK).at(0,0,0,0.5,0.06,0.5);B.rod([[0,0,0],[0,1.45,0]],0.04,6);B.rod([[-0.25,1.35,0],[0.25,1.35,0]],0.035,6);B.m(MAT.WIVER,DULL).turned(0,0.9,0,[[0.15,0],[0.17,0.14],[0.22,0.38],[0.2,0.46],[0.07,0.52]],12);B.iron().ring(0,0.93,0,0.16,0.02,14,true);B.paint(RED).cyl(0,0.66,0,0.2,0.155,0.24,12,false);B.m(MAT.WIVER,DULL).turned(0,1.5,0,[[0.13,0],[0.135,0.1],[0.09,0.19],[0.001,0.22]],12);B.paint(RED).at(0,1.7,0,0.03,0.12,0.22)},
  hearth(B,it){const L=it.L,D=it.D;B.m(MAT.STONE,[0.30,0.20,0.13]);for(const a of [-1,1])B.at(a*(L/2-0.18),0,0,0.36,1.45,D);B.at(0,1.45,0,L+0.1,0.3,D+0.08);B.at(0,1.75,0.12,L*0.62,1.55,D*0.6);
    B.paint([0.012,0.01,0.008],0.2).at(0,0,D/2-0.04,L-0.72,1.45,0.05);B.wood(DARKOAK);for(const q of [-0.3,0.05]){B.rod([[q-0.25,0.1,-0.1],[q+0.35,0.12,0.1]],0.07,6)}B.glow([1,0.42,0.07]).ball(0,0.22,0,0.34,0.11,0.17,8,5);B.glow([1,0.65,0.15]).ball(-0.08,0.36,0,0.09,0.17,0.07,6,4).ball(0.16,0.31,0.02,0.06,0.13,0.06,6,4);
    B.iron().rod([[-L/2+0.3,1.05,-0.05],[L/2-0.3,1.05,-0.05]],0.02,5).rod([[0.1,1.05,-0.05],[0.1,0.72,-0.05]],0.008);B.turned(0.1,0.45,-0.05,[[0.001,0],[0.17,0.04],[0.21,0.17],[0.17,0.27],[0.18,0.29]],12)},
  barrel(B){barrel(B,0,0,0,0.33,0.95)},
  brazier(B){B.iron();for(let i=0;i<3;i++){const a=i*TAU/3;B.rod([[Math.cos(a)*0.28,0,Math.sin(a)*0.28],[Math.cos(a)*0.16,0.75,Math.sin(a)*0.16]],0.025,5)}B.turned(0,0.7,0,[[0.12,0],[0.3,0.2],[0.27,0.2],[0.08,0.06]],12);
    B.glow([1,0.3,0.04]);for(let i=0;i<8;i++)B.ball((B.R()-0.5)*0.3,0.86,(B.R()-0.5)*0.3,0.07,0.05,0.07,6,4);B.glow([1,0.62,0.12]).ball(0,0.96,0,0.06,0.13,0.06,6,4)},
  wanted(B,it){B.wood(DARKOAK).box(-it.L/2,1.05,-0.05,it.L/2,2.2,0);for(let i=0;i<5;i++){const x=-it.L/2+0.27+i*(it.L-0.54)/4,y=1.4+(i&1)*0.24;B.paint(CREAM).box(x-0.17,y-0.24,-0.062,x+0.17,y+0.26,-0.05);
      B.paint([0.10,0.07,0.05]).ball(x,y+0.08,-0.066,0.075,0.09,0.008,8,5);B.box(x-0.12,y-0.12,-0.068,x+0.12,y-0.09,-0.062).box(x-0.1,y-0.18,-0.068,x+0.08,y-0.16,-0.062);B.iron().ball(x,y+0.24,-0.07,0.018)}},
  map(B,it){B.wood(OAK).box(-it.L/2-0.06,1.04,-0.035,it.L/2+0.06,2.16,0);B.paint([0.55,0.44,0.26]).box(-it.L/2,1.1,-0.048,it.L/2,2.1,-0.035);B.paint([0.08,0.14,0.20]).ball(0.35,1.45,-0.05,0.42,0.3,0.005,10,6);
    B.paint([0.20,0.08,0.04]);for(const p of [[-0.7,1.9,0.1,1.3],[-0.5,1.2,0.7,1.95],[-0.8,1.55,0.8,1.62]])B.rod([[p[0],p[1],-0.055],[p[2],p[3],-0.055]],0.008);B.paint(RED).ball(-0.1,1.7,-0.058,0.035)},
  banner(B,it){const y=it.y>0?0:0;B.iron().rod([[-0.5,3+y,-0.06],[0.5,3+y,-0.06]],0.022,5);B.cloth(RED).box(-0.4,1.55,-0.05,0.4,2.98,-0.03);B.cloth(GRAY).box(-0.4,2.45,-0.056,0.4,2.62,-0.05).box(-0.06,1.55,-0.056,0.06,2.45,-0.05);
    B.k.tri([-0.4,1.55,-0.05],[0,1.3,-0.05],[0.4,1.55,-0.05]);B.gold().ball(0,2.76,-0.065,0.09,0.09,0.02)},
  torch(B){B.iron().box(-0.06,1.75,0.05,0.06,2.0,0.12);B.wood(DARKOAK).rod([[0,1.72,0.08],[0,2.12,-0.1]],0.03,6);B.iron().ring(0,2.1,-0.09,0.055,0.012,10,true);B.glow([1,0.36,0.05]).ball(0,2.22,-0.12,0.07,0.13,0.07,8,5);B.glow([1,0.7,0.18]).ball(0,2.2,-0.13,0.038,0.08,0.038,6,4)},
  bucket(B){B.wood(DARKOAK).turned(0,0,0,[[0.13,0],[0.17,0.32],[0.15,0.32],[0.14,0.26]],10);B.iron().ring(0,0.08,0,0.142,0.01,12,true).ring(0,0.25,0,0.163,0.01,12,true)},
  straw(B){B.cloth(STRAW.map(v=>v*0.55));B.ball(0,0.01,0,0.55,0.05,0.4,10,4);B.cloth(STRAW.map(v=>v*0.8));for(let i=0;i<26;i++){const x=(B.R()-0.5)*1.2,z=(B.R()-0.5)*0.9,a=B.R()*TAU;B.rod([[x,0.04,z],[x+Math.cos(a)*0.17,0.05+B.R()*0.04,z+Math.sin(a)*0.17]],0.007,3)}},
  puddle(B){B.paint([0.085,0.092,0.092],0.7);const n=18,P=[];for(let i=0;i<n;i++){const a=i/n*TAU,r=0.55+0.25*Math.sin(a*3+1)+B.R()*0.12;P.push([Math.cos(a)*r*0.6,0.006,Math.sin(a)*r*0.4])}for(let i=0;i<n;i++)B.k.tri([0,0.006,0],P[(i+1)%n],P[i])},
  chain(B){B.iron().box(-0.05,1.2,0,0.05,1.34,0.05);for(let i=0;i<9;i++){const y=1.2-i*0.085;B.ring(i&1?0.008:-0.008,y,-0.02,0.04,0.01,8)}B.ring(0,0.38,-0.02,0.08,0.018,10)},
  altar(B,it){B.m(MAT.MARBLE,[0.42,0.40,0.36]).at(0,0,0,it.L-0.2,0.95,it.D-0.15).at(0,0.95,0,it.L,0.12,it.D);B.cloth(CREAM).at(0,1.07,0,it.L*0.55,0.012,it.D+0.02).at(0,0.7,-it.D/2-0.01,it.L*0.55,0.38,0.012);
    for(const x of [-0.55,0.55])thing(B,'candlestick',B.R,x,1.08,0);B.gold().turned(0,1.08,0,[[0.12,0],[0.04,0.07],[0.03,0.2],[0.13,0.3],[0.12,0.3]],12);
    // the sun and its two moons on the wall
    B.gold().ball(0,2.1,it.D/2-0.05,0.25,0.25,0.03,14,8);for(let i=0;i<10;i++){const a=i/10*TAU;B.rod([[Math.cos(a)*0.3,2.1+Math.sin(a)*0.3,it.D/2-0.05],[Math.cos(a)*0.46,2.1+Math.sin(a)*0.46,it.D/2-0.05]],0.018,4)}},
  candles(B){B.iron().at(0,0,0,0.7,0.06,0.3).at(0,0.06,0,0.05,0.8,0.05).at(0,0.86,0,0.75,0.04,0.2);for(let i=0;i<5;i++)thing(B,'candle',B.R,-0.3+i*0.15,0.9,0,1)},
  goods(B,it){B.wood(DARKOAK);for(const a of [-1,1])B.at(a*(it.L/2-0.03),0,0,0.06,1.6,it.D);for(const y of [0.1,0.62,1.14]){B.wood(OAK).at(0,y,0,it.L,0.045,it.D);for(let x=-it.L/2+0.22;x<it.L/2-0.18;x+=0.34){const q=B.R();
      if(q<0.3){B.cloth(JUTE).ball(x,y+0.17,0,0.14,0.15,0.14,8,6);B.cloth(CREAM).box(x-0.04,y+0.2,-0.17,x+0.04,y+0.28,-0.15)}else if(q<0.5)thing(B,'shoes',B.R,x,y+0.045,0);else if(q<0.7){B.wood(PINE).at(x,y+0.045,0,0.26,0.2,0.3);B.paint(CREAM).box(x-0.05,y+0.1,-0.16,x+0.05,y+0.17,-0.15)}else if(q<0.85){B.iron().rod([[x-0.12,y+0.09,0],[x+0.14,y+0.11,0.05]],0.018);B.gold().at(x-0.12,y+0.05,0,0.05,0.09,0.11)}else thing(B,'basket',B.R,x,y+0.045,0,0.6)}}},
  dummy(B){B.wood(DARKOAK).at(0,0,0,0.6,0.08,0.12).at(0,0,0,0.12,0.08,0.6);B.wood(OAK).rod([[0,0,0],[0,1.45,0]],0.07,7);B.rod([[-0.42,1.2,0],[0.42,1.2,0]],0.04,6);B.cloth(JUTE).turned(0,0.65,0,[[0.13,0],[0.23,0.2],[0.25,0.55],[0.1,0.72]],12);B.cloth(JUTE).ball(0,1.56,0,0.14,0.16,0.14,10,7);B.cloth(RED).cyl(0,0.98,0,0.255,0.255,0.09,12,false);shield(B,-0.4,1.1,-0.08,GRAY)},
  butt(B){B.wood(DARKOAK);for(const a of [-1,1])B.rod([[a*0.6,0,-0.15],[a*0.25,1.5,0.15]],0.05,6);B.rod([[0,0,0.55],[0,1.45,0.18]],0.05,6);
    for(const [r,c,z] of [[0.66,STRAW,0.04],[0.52,CREAM,-0.075],[0.36,RED,-0.09],[0.2,CREAM,-0.105],[0.09,RED,-0.12]]){B.cloth(c).ball(0,1.0,z,r,r,r>0.6?0.16:0.02,18,6)}
    for(let i=0;i<4;i++){const x=(B.R()-0.5)*0.55,y=1+(B.R()-0.5)*0.55;B.wood(PINE).rod([[x,y,-0.05],[x+0.02,y+0.03,-0.55]],0.008,4);B.cloth(GRAY).box(x-0.004,y-0.02,-0.55,x+0.044,y+0.08,-0.45)}},
  cart(B){ // the prison cart: a barred box on two wheels, its shafts resting on the ground
    B.wood(OAK).at(0,0.7,0,1.7,0.12,2.3);B.wood(DARKOAK);for(const a of [-1,1])for(const z of [-1.1,0,1.1])B.at(a*0.8,0.82,z,0.09,1.35,0.09);B.at(0,2.15,0,1.8,0.1,2.4);
    for(const a of [-1,1]){B.k.push({x:a*0.82,yaw:Math.PI/2});bars(B,-1.1,1.1,0.85,2.12,0,0.2);B.k.pop()}for(const z of [-1.1,1.1]){B.k.push({z});bars(B,-0.78,0.78,0.85,2.12,0,0.2);B.k.pop()}
    for(const a of [-1,1]){const x=a*0.95;B.k.push({x,yaw:Math.PI/2});B.wood(DARKOAK).ring(0.2,0.55,0,0.52,0.06,20);for(let i=0;i<8;i++){const q=i*TAU/8;B.rod([[0.2,0.55,0],[0.2+Math.cos(q)*0.52,0.55+Math.sin(q)*0.52,0]],0.028,5)}B.iron().ball(0.2,0.55,0,0.1);B.k.pop();B.wood(OAK).rod([[a*0.5,0.72,-1.15],[a*0.4,0.08,-2.5]],0.05,6)}},
  stall(B,it){const L=it.L,D=it.D;B.wood(DARKOAK);for(const a of [-1,0,1])for(const b of [-1,1])B.at(a*(L/2-0.08),0,b*(D/2-0.08),0.14,b<0?2.3:2.75,0.14);B.wood(OAK);for(const a of [-1,0,1])for(const y of [0.5,0.95,1.35])B.at(a*(L/2-0.08),y,0,0.07,0.14,D-0.2);
    for(const y of [0.5,0.95,1.35,1.75])B.at(0,y,D/2-0.06,L-0.2,0.2,0.05);B.wood(PINE);const n=8;for(let i=0;i<n;i++){const x0=-L/2-0.1+i*(L+0.2)/n,x1=x0+(L+0.2)/n-0.02;B.k.quad([x0,2.28,-D/2-0.25],[x0,2.8,D/2+0.1],[x1,2.8,D/2+0.1],[x1,2.28,-D/2-0.25]);B.k.quad([x1,2.28,-D/2-0.25],[x1,2.8,D/2+0.1],[x0,2.8,D/2+0.1],[x0,2.28,-D/2-0.25])}
    B.cloth(STRAW.map(v=>v*0.7)).at(0,0,0,L-0.3,0.05,D-0.3)},
  trough(B,it){B.wood(DARKOAK);for(const a of [-1,1])B.at(a*(it.L/2-0.15),0,0,0.12,0.3,it.D);B.wood(OAK).at(0,0.26,0,it.L,0.08,it.D-0.1);for(const b of [-1,1])B.at(0,0.34,b*(it.D/2-0.08),it.L,0.3,0.07);for(const a of [-1,1])B.at(a*(it.L/2-0.035),0.34,0,0.07,0.3,it.D-0.1);B.m(MAT.WATER,[0.02,0.07,0.08]).at(0,0.54,0,it.L-0.14,0.02,it.D-0.22,'t')},
  hay(B){B.cloth(STRAW);B.ball(0,0.3,0,0.7,0.45,0.55,12,7);B.ball(0.25,0.55,0.1,0.4,0.32,0.35,10,6);B.cloth(STRAW.map(v=>v*0.75));for(let i=0;i<30;i++){const a=B.R()*TAU,r=0.45+B.R()*0.4;B.rod([[Math.cos(a)*r*0.8,0.1+B.R()*0.4,Math.sin(a)*r*0.6],[Math.cos(a)*r*1.15,0.02+B.R()*0.2,Math.sin(a)*r*0.9]],0.008,3)}},
};

// what a descriptor's own furniture draws with: def.furniture={name:{size:[w,d,h],seats:[..],draw(B,it,H)}}
// a god or a scholar in stone (aritor-monuments.js, its middle level), meshed once for all the temples; sink hides its own plinth
const FIG=new Map();
function*statue(B,form,x,y,z,s,color,sink=0.95){
  if(!FIG.has(form)){const g=yield*monumentSteps({form,seed:3,lod:1}),m=g.attributes.mt,c=g.attributes.color;for(let i=0;i<m.count;i++)if(m.getX(i)===13||m.getX(i)===1){m.setX(i,2);c.setXYZ(i,...color)}FIG.set(form,g)}
  B.k.push({x,z}).move(0,y,0);B.k.add(FIG.get(form),{y:-sink*s,scale:s},{room:B.room});B.k.pop();yield;
}
export const furnitureHelpers={MAT,TAU,statue,legs,spear,shield,bars,arch,barrel,tankard,thing,draw:DRAW,colors:{IRON,OAK,DARKOAK,PINE,STEEL,RED,GRAY,STRAW,LINEN,CREAM,JUTE}};
const drawItem=function*(def,B,it){const r=(def.furniture?.[it.k]?.draw||DRAW[it.k])(B,it,furnitureHelpers);if(r?.next)yield*r};
// into the frame of an opening on a wall face that looks along (nx,nz): x along the wall, -z out of it
const faceFrame=(k,x,y,z,nx,nz)=>k.push({x,y,z,yaw:nx?-nx*Math.PI/2:nz>0?Math.PI:0});

/* ---------- walls with openings ---------- */
// the openings (doors, windows) that pass through the line `axis` at `at`, between a and b: [from,to,y0,y1,opening]
function holes(def,axis,at,a,b,F){
  const out=[];
  for(const [list,door] of [[def.doors,true],[def.windows,false]])for(const d of list){
    if(d.axis!==axis||Math.abs((axis==='x'?d.z:d.x)-at)>(d.t??0.6)/2+0.03)continue;
    const c=axis==='x'?d.x:d.z,p=Math.max(a,c-d.w/2),q=Math.min(b,c+d.w/2);if(q-p<0.05)continue;
    const y=F+(d.y||0);out.push([p,q,door?y:y+d.sill,door?y+d.h:y+d.head,d,door])}
  return out;
}
// one face of wall from a to b along `axis` at `at`, facing `dir` (+1 or -1 across), y0..y1, with the holes left open
function face(k,axis,at,dir,a,b,y0,y1,H){
  const quad=(p,q,lo,hi)=>{if(q-p<0.01||hi-lo<0.01)return;
    const fwd=axis==='x'?dir>0:dir<0,u=fwd?p:q,v=fwd?q:p;axis==='x'?k.wall(u,at,v,at,lo,hi,fwd?p:-q,lo):k.wall(at,u,at,v,lo,hi,fwd?p:-q,lo)};
  const cut=[...new Set([a,b,...H.flatMap(h=>[h[0],h[1]])])].sort((p,q)=>p-q);
  for(let i=0;i<cut.length-1;i++){const p=cut[i],q=cut[i+1];let lo=y0;
    for(const h of H.filter(h=>h[0]<=p+1e-4&&h[1]>=q-1e-4).sort((m,n)=>m[2]-n[2])){quad(p,q,lo,Math.min(h[2],y1));lo=Math.max(lo,h[3])}
    quad(p,q,lo,y1)}
}

/* ---------- the outside ---------- */
export function exteriorKit(k,b,lod){
  const def=b.def,B=brush(k,{seed:0.3,x:0,z:0},false),C=def.stone,F=RISE;B.R=mulberry32(77);
  const stone=(q=1,id=def.mat??MAT.STONE)=>{k.mat(id,{color:C.map(v=>v*q),seed:0.31});return X};
  const X={k,B,lod,stone,arch:(x,y,z,w,rise)=>{stone(1.25);arch(k,x,y,z,w,rise);return X},bars:(...a)=>{bars(B,...a);return X},
    // merlons along a line at height y
    crenels(x0,z0,x1,z1,y,t=0.45){const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/1.5));stone(1.08);k.push({x:(x0+x1)/2,y,z:(z0+z1)/2,yaw:-Math.atan2(z1-z0,x1-x0)});
      for(let i=0;i<n;i++)k.box(-L/2+(i+0.18)*L/n,0,-t/2,-L/2+(i+0.82)*L/n,0.6,t/2);k.pop();return X},
    buttress(x,z,y,h,w=0.8){stone(0.92);k.box(x-w/2,y-0.8,z-0.55,x+w/2,y+h*0.6,z+0.05);k.box(x-w*0.4,y+h*0.6,z-0.32,x+w*0.4,y+h,z+0.05);stone(1.15);k.box(x-w*0.55,y+h*0.6,z-0.62,x+w*0.55,y+h*0.6+0.12,z+0.05);return X},
    tower(x,z,r,h){stone(0.95);k.cyl(x,-0.8,z,r*1.12,r,1.9,14,{caps:false});k.cyl(x,1.1,z,r,r*0.95,h-1.1,14,{caps:false});stone(1.12);k.cyl(x,h-0.15,z,r*1.13,r*1.13,0.55,14);
      const n=lod?0:8;for(let i=0;i<n;i++){const a=i/n*TAU;k.push({x:x+Math.cos(a)*r,y:h+0.4,z:z+Math.sin(a)*r,yaw:-a});k.box(-0.2,0,-0.32,0.2,0.55,0.32);k.pop()}
      if(!lod){k.mat(MAT.PAINT,{color:[0.012,0.011,0.01]});for(const a of [-Math.PI/2,-Math.PI/2+0.9,-Math.PI/2-0.9]){k.push({x:x+Math.cos(a)*r*0.985,y:h*0.62,z:z+Math.sin(a)*r*0.985,yaw:-a});k.box(-0.03,-0.45,-0.08,0.03,0.45,0.08);k.pop()}}return X},
    // the gate in a yard wall: piers, a stone arch and the wall carried over it
    gateArch(x,z,w,h){stone(1);for(const s of [-1,1])k.box(x+s*w/2-0.4,-0.8,z-0.6,x+s*w/2+0.4,h+0.5,z+0.6);k.box(x-w/2,h-0.4,z-0.4,x+w/2,h+0.3,z+0.4);X.arch(x,h-0.38,z-0.45,w-0.7,0.6);X.arch(x,h-0.38,z+0.45,w-0.7,0.6);X.crenels(x-w/2-0.4,z,x+w/2+0.4,z,h+0.3,0.8);
      // the gate's leaves, swung back into the yard
      for(const s of [-1,1]){const q=x+s*(w/2-0.45),len=w/2-0.5;B.wood(DARKOAK).box(q-0.06,0.05,z+0.3,q+0.06,h-0.9,z+0.3+len);if(!lod){B.iron();for(const y of [0.5,1.7,h-1.3])B.box(q-0.08,y,z+0.3,q+0.08,y+0.1,z+0.3+len)}}return X},
    colonnade(x0,x1,z,h,n,r=0.28){for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;stone(1.3,MAT.MARBLE);k.box(x-r*1.5,0,z-r*1.5,x+r*1.5,0.22,z+r*1.5);k.cyl(x,0.22,z,r,r*0.86,h-0.5,lod?8:16,{caps:false});k.box(x-r*1.45,h-0.3,z-r*1.45,x+r*1.45,h,z+r*1.45)}stone(1.15,MAT.MARBLE);k.box(x0-r*2,h,z-r*1.8,x1+r*2,h+0.55,z+r*1.8);return X},
    dome(x,y,z,r,h=r,id=MAT.TILE,color){k.mat(id,{color,seed:0.6});k.push({x,y,z});k.dome(r,h,lod?16:32,lod?5:10);k.pop();k.mat(MAT.GADINIUM);k.cyl(x,y+h-0.05,z,0.14,0.02,0.9,8);return X},
    stairs(x,z,w,d,y0,y1){const n=Math.max(1,Math.ceil(Math.abs(y1-y0)/0.19));stone(1.15);for(let i=0;i<n;i++){const t=y1>y0?i:n-1-i;k.box(x-w/2,Math.min(y0,y1)-0.4,z-d/2+i*d/n,x+w/2,Math.min(y0,y1)+(t+1)*Math.abs(y1-y0)/n,z-d/2+(i+1)*d/n)}return X},
    banner(x,y,z,c=RED,c2=GRAY){B.iron().box(x-0.5,y,z-0.14,x+0.5,y+0.06,z-0.08).box(x-0.03,y,z-0.1,x+0.03,y+0.06,z+0.06);B.cloth(c,0.95).box(x-0.42,y-1.9,z-0.13,x+0.42,y,z-0.1);B.cloth(c2,0.95).box(x-0.42,y-0.55,z-0.137,x+0.42,y-0.38,z-0.13).box(x-0.07,y-1.9,z-0.137,x+0.07,y-0.55,z-0.13);
      B.cloth(c,0.95);k.tri([x-0.42,y-1.9,z-0.115],[x,y-2.2,z-0.115],[x+0.42,y-1.9,z-0.115]);k.tri([x+0.42,y-1.9,z-0.115],[x,y-2.2,z-0.115],[x-0.42,y-1.9,z-0.115]);return X},
    lantern(x,y,z){B.iron().box(x-0.02,y+0.32,z-0.3,x+0.02,y+0.36,z+0.3).box(x-0.13,y+0.2,z-0.13,x+0.13,y+0.25,z+0.13);B.glow().at(x,y-0.1,z,0.18,0.3,0.18);B.iron().at(x,y-0.15,z,0.23,0.05,0.23);return X},
    // a named board (signs.js), or a carved shield: 'spears' | 'chains'
    sign(x,y,z,key){
      if(signRect(key)){const a=signRect(key).aspect,h=0.55,w=h*a;B.wood(DARKOAK).box(x-w/2-0.08,y-h/2-0.08,z,x+w/2+0.08,y+h/2+0.08,z+0.14);signFace(k,key,x,y,z-0.012,w,h);return X}
      stone(1.35);k.box(x-0.75,y-0.75,z-0.08,x+0.75,y+0.75,z+0.12);B.paint([0.10,0.095,0.09]).ball(x,y,z-0.09,0.55,0.62,0.05,14,8);
      B.m(MAT.WIVER,STEEL);if(key==='chains'){for(const s of [-1,1])for(let i=-3;i<=3;i++){B.ring(x+i*0.13,y+s*i*0.13,z-0.16,0.085,0.022,10)}}else for(const s of [-1,1])B.rod([[x-s*0.55,y-0.55,z-0.16],[x+s*0.55,y+0.55,z-0.16]],0.035,5);return X},
    // a board hung out from a wall that faces -z (or, turned by yaw, another way): x,z on the wall, y its arm (signs.js HOUSE_SIGNS)
    hang(x,y,z,key,{yaw=0,w=1.02,gap}={}){if(lod>1)return X;k.push({x,y,z,yaw});hangingSign(k,hangKey(key),{w,gap,plain:lod>0,lamp:true,seed:0.4});k.pop();return X},
    chimney(x,z,top){stone(0.85);k.box(x-0.45,3,z-0.45,x+0.45,top,z+0.45);stone(1.1);k.box(x-0.55,top,z-0.55,x+0.55,top+0.15,z+0.55);return X},
    // the hill a building is cut into: a turf bank against the sides and back, rock breaking out of it, turf over the low roof
    // a generator: exterior() yields to it (*exterior(X,lod){...yield*X.hill(...)})
    *hill(x0,x1,z0,z1,lod_=lod){
      if(lod_>1){k.mat(MAT.LEAVES,{color:[0.055,0.085,0.022],seed:0.4});k.sphere((x0+x1)/2,0.5,(z0+z1)/2+2,(x1-x0)/2+2,4.6,(z1-z0)/2+1.5,{seg:12,rings:6});return}
      const R=mulberry32(9),seg=lod_?6:9,rock=(x,y,z,rx,ry,rz)=>{k.mat(MAT.ROCK,{color:[0.17+R()*0.05,0.155+R()*0.04,0.12],seed:R()});const s=R()*9;k.sphere(x,y,z,rx,ry,rz,{seg,rings:6,noise:(a,b,c)=>1+0.22*Math.sin(a*4+s)*Math.sin(c*5-s)+0.14*Math.sin(b*7+a*3+s)})};
      const turf=(x,y,z,rx,ry,rz)=>{k.mat(MAT.LEAVES,{color:[0.055,0.085,0.022],seed:R()});const s=R()*9;k.sphere(x,y,z,rx,ry,rz,{seg:seg+3,rings:6,noise:(a,b,c)=>1+0.1*Math.sin(a*6+s)*Math.sin(c*6+s)})};
      const bank=(x,z)=>{rock(x,-0.3,z,1.5+R()*0.5,2.4+R()*1.4,1.5+R()*0.5);turf(x+(R()-0.5),1.9+R()*0.7,z+(R()-0.5),1.3,0.8,1.3)};
      let n=0;
      for(let z=z0+2;z<=z1;z+=2.2){bank(x0-2.1,z);bank(x1+2.1,z);yield}
      for(let x=x0;x<=x1;x+=2.3){bank(x,z1+2.3);if(++n%2===0)yield}
      for(let x=x0+2;x<x1-1;x+=3.4)for(const z of [z1-2,z1-4.8])turf(x+(R()-0.5),4.45,z+(R()-0.5),2.5,0.5+R()*0.4,2.2);
      yield;
      for(let i=0;i<(lod_?4:12);i++)rock(x0+R()*(x1-x0),4.5,z0+3+R()*(z1-z0-4),0.4+R()*0.8,0.35+R()*0.45,0.4+R()*0.7)},
  };
  return X;
}
// a flat roof left open for a dome to stand in: M.eye {x,z,r}
function roofRound(k,M,y){const {x,z,r}=M.eye,n=40,at=i=>{const a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),t=Math.min((c>0?M.x1-x:x-M.x0)/Math.max(1e-6,Math.abs(c)),(s>0?M.z1-z:z-M.z0)/Math.max(1e-6,Math.abs(s)));return [[x+c*r,y,z+s*r],[x+c*t,y,z+s*t]]};
  for(let i=0;i<n;i++){const [a,A]=at(i),[b,C]=at(i+1);k.poly([a,A,C,b],[0,1,0])}for(const X of [M.x0,M.x1])for(const Z of [M.z0,M.z1]){const g=Math.atan2(Z-z,X-x)/(Math.PI*2)*n,[,A]=at(Math.floor(g)),[,C]=at(Math.floor(g)+1);k.poly([A,[X,y,Z],C],[0,1,0])}}
export function*civicExterior(k,b,lod){
  const def=b.def,F=RISE,X=exteriorKit(k,b,lod),B=X.B,C=def.stone,stone=X.stone;k.win(null);
  for(const h of def.hang||[])X.hang(...h);
  for(const M of def.blocks){
    const top=F+M.h,far=lod>1;stone();
    for(const [axis,at,dir,a,c] of [['x',M.z0,-1,M.x0,M.x1],['x',M.z1,1,M.x0,M.x1],['z',M.x0,-1,M.z0,M.z1],['z',M.x1,1,M.z0,M.z1]]){stone();face(k,axis,at,dir,a,c,-0.8,top,far?[]:holes(def,axis,at,a,c,F))}
    // the foot and the string course, stopping at the doors
    if(!lod)for(const [z,d] of [[M.z0,-1],[M.z1,1]]){const H=holes(def,'x',z,M.x0,M.x1,F).filter(h=>h[5]);let from=M.x0;stone(0.8);for(const h of [...H,[M.x1,M.x1]].sort((p,q)=>p[0]-q[0])){if(h[0]-from>0.05)k.box(from,-0.8,Math.min(z,z+d*0.14),h[0],0.55,Math.max(z,z+d*0.14));from=h[1]}}
    if(!far){stone(1.18);k.box(M.x0-0.12,top-0.28,M.z0-0.12,M.x1+0.12,top-0.1,M.z0);k.box(M.x0-0.12,top-0.28,M.z1,M.x1+0.12,top-0.1,M.z1+0.12);k.box(M.x0-0.12,top-0.28,M.z0,M.x0,top-0.1,M.z1);k.box(M.x1,top-0.28,M.z0,M.x1+0.12,top-0.1,M.z1)}
    if(M.roof==='gable'){
      const along=(M.z1-M.z0)>(M.x1-M.x0),e=0.35,rise=M.rise??Math.min(2.4,(along?M.x1-M.x0:M.z1-M.z0)*0.24),mx=(M.x0+M.x1)/2,mz=(M.z0+M.z1)/2,x0=M.x0-e,x1=M.x1+e,z0=M.z0-e,z1=M.z1+e,r=top+rise;
      k.mat(M.tile?.[0]??MAT.TILE,{color:M.tile?.[1]??[0.30,0.075,0.035],seed:0.5});
      if(along){k.quad([x0,top,z0],[x0,top,z1],[mx,r,z1],[mx,r,z0]);k.quad([x1,top,z1],[x1,top,z0],[mx,r,z0],[mx,r,z1]);stone();k.tri([M.x1,top,M.z0],[M.x0,top,M.z0],[mx,r-0.1,M.z0]);k.tri([M.x0,top,M.z1],[M.x1,top,M.z1],[mx,r-0.1,M.z1])}
      else{k.quad([x1,top,z0],[x0,top,z0],[x0,r,mz],[x1,r,mz]);k.quad([x0,top,z1],[x1,top,z1],[x1,r,mz],[x0,r,mz]);stone();k.tri([M.x0,top,M.z0],[M.x0,top,M.z1],[M.x0,r-0.1,mz]);k.tri([M.x1,top,M.z1],[M.x1,top,M.z0],[M.x1,r-0.1,mz])}
    }else{
      stone(0.7);{const O=def.rooms.flatMap(r=>r.open||[]);if(M.eye)roofRound(k,M,top);else if(O.length)for(const q of cutRect(M,O))k.quad([q.x0,top,q.z1],[q.x1,top,q.z1],[q.x1,top,q.z0],[q.x0,top,q.z0]);else k.quad([M.x0,top,M.z1],[M.x1,top,M.z1],[M.x1,top,M.z0],[M.x0,top,M.z0]);}
      const P=[[M.x0,M.z0,M.x1,M.z0],[M.x0,M.z1,M.x1,M.z1],[M.x0,M.z0,M.x0,M.z1],[M.x1,M.z0,M.x1,M.z1]];
      if(!far)for(const [x0,z0,x1,z1] of P){
        // no parapet against a taller mass: it would reach into that one's rooms
        if(z0===z1&&def.blocks.some(o=>o!==M&&o.h>M.h&&(Math.abs(o.z1-z0)<0.05||Math.abs(o.z0-z0)<0.05)&&o.x0<x1&&o.x1>x0))continue;stone();k.box(Math.min(x0,x1)-0.22,top,Math.min(z0,z1)-0.22,Math.max(x0,x1)+0.22,top+0.4,Math.max(z0,z1)+0.22);if(M.roof==='crenel')X.crenels(x0,z0,x1,z1,top+0.4)}
    }
    yield;
  }
  const glassOf=d=>{const [nx,nz]=d.out,t=(d.t??0.6)/2;faceFrame(k,d.x+nx*t,F+(d.y||0)+d.sill,d.z+nz*t,nx,nz);stained(k,q=>stone(1.12*q),d,{lod})};
  if(lod>1){for(const d of def.windows)if(d.pane){glassOf(d);k.pop()}}
  if(lod<2){
    // frames round the openings that face out
    for(const [list,door] of [[def.doors,true],[def.windows,false]])for(const d of list){if(!d.out)continue;if(d.pane){glassOf(d);k.pop();yield;continue}
      const [nx,nz]=d.out,t=(d.t??0.6)/2,y=F+(d.y||0),y0=door?y:y+d.sill,y1=door?y+d.h:y+d.head,w=d.w/2;
      k.push({x:d.x+nx*t,z:d.z+nz*t,yaw:nz<0?0:nz>0?Math.PI:-nx*Math.PI/2});
      stone(1.22);for(const s of [-1,1])k.box(s*w-0.11,y0,-0.09,s*w+0.11,y1,0.04);if(!d.arch)k.box(-w-0.2,y1,-0.12,w+0.2,y1+0.24,0.04);if(!door)k.box(-w-0.18,y0-0.14,-0.14,w+0.18,y0,0.04);
      if(d.arch){stone();k.push({y:y0});archFill(k,d.w,d.h,roundArch(d.w,d.h),-0.005);k.pop()}
      if(door&&!lod&&!d.arch){X.arch(0,y1+0.62,-0.06,d.w+0.3,0.42)}
      if(d.bars&&!lod)bars(B,-w,w,y0,y1,0.06,0.16);
      k.pop();yield}
    for(const w of def.walls||[]){if(w.bare)continue;const t=(w.t??0.6)/2,x0=Math.min(w.x0,w.x1),x1=Math.max(w.x0,w.x1),z0=Math.min(w.z0,w.z1),z1=Math.max(w.z0,w.z1);
      stone();k.box(x0-t,-0.8,z0-t,x1+t,w.h,z1+t);stone(1.2);k.box(x0-t-0.08,w.h,z0-t-0.08,x1+t+0.08,w.h+0.14,z1+t+0.08);if(w.crenel)X.crenels(w.x0,w.z0,w.x1,w.z1,w.h+0.14,t*1.6);yield}
    for(const s of def.steps||[])if(s.y0<0)X.stairs(s.x,s.z,s.w,s.d,s.y0,F+s.y1);
    for(const d of def.doors)if(d.out&&!d.y){const [nx,nz]=d.out,q=(d.t??0.6)/2;stone(1.15);k.push({x:d.x+nx*q,z:d.z+nz*q,yaw:nz<0?0:nz>0?Math.PI:-nx*Math.PI/2});k.box(-d.w/2-0.15,-0.8,-0.34,d.w/2+0.15,F-0.02,0);k.box(-d.w/2-0.3,-0.8,-0.62,d.w/2+0.3,F/2-0.03,-0.34);k.pop()}
    const more=def.exterior?.(X,lod);if(more?.next)yield*more;yield;
  }else{const more=def.exterior?.({...X,banner:()=>0,lantern:()=>0,sign:()=>0,bars:()=>0,buttress:()=>0,arch:()=>0,crenels:()=>0},2);if(more?.next)yield*more}
  if(!lod)for(const it of b.items)if(it.out){k.push({x:it.x,y:it.y+F,z:it.z,yaw:it.yaw});B.shade=0.9;yield*drawItem(def,B,it);k.pop();yield}
}

/* ---------- the inside ---------- */
export function*civicInterior(k,b){
  const def=b.def,F=b.F,p=b.p;k.win(null);k.push({x:p.x,y:F,z:p.z,yaw:p.yaw});
  const B=brush(k,{seed:0.37,x:p.x,z:p.z},true);B.R=mulberry32(1234+(p.x|0));
  B.m=(id,color,y=0,ao=B.shade)=>{k.mat(id,{color,y,seed:B.seed,ao:2*B.room+clamp(ao,0.05,0.99)});return B};
  const roomOfPoint=(x,z,lv)=>def.rooms.findIndex(r=>(lv===undefined?(r.y||0)<UPPER:(r.y||0)===lv)&&x>r.x0-0.05&&x<r.x1+0.05&&z>r.z0-0.05&&z<r.z1+0.05);
  const done=new Set(),holes=def.deep?(def.mouths||[]).map(h=>({...h,y0:0,y1:def.down})):wells(def),sunk=[...(def.pools||[]),...(def.holes||[])];
  // a grid over what is left of a room's floor or ceiling once the stairwells are cut from it
  const tiles=(r,cut,size,f)=>{for(const q of cutRect(r,cut)){const nx=Math.max(1,Math.ceil((q.x1-q.x0)/size)),nz=Math.max(1,Math.ceil((q.z1-q.z0)/size));
    for(let u=0;u<nx;u++)for(let v=0;v<nz;v++)f(q.x0+(q.x1-q.x0)*u/nx,q.x0+(q.x1-q.x0)*(u+1)/nx,q.z0+(q.z1-q.z0)*v/nz,q.z0+(q.z1-q.z0)*(v+1)/nz)}};
  for(const [i,r] of def.rooms.entries()){
    B.room=b.roomId(i);const y=r.y||0,cy=y+r.h,{x0,x1,z0,z1}=r;
    // a cave: rock all round, its floor too (aritor-deep-kit.js)
    if(r.cave){yield*caveSkin(k,B,r,holes_faces(def,r));continue}
    const [fid,fc]=r.floor==='plank'?[MAT.TIMBER,[0.26,0.155,0.07]]:r.floor==='earth'?[MAT.PAINT,[0.14,0.10,0.06]]:r.floor==='marble'?[MAT.MARBLE,r.pave||[0.60,0.55,0.46]]:[MAT.STONE,r.see==='none'?[0.12,0.115,0.10]:[0.27,0.24,0.20]];
    tiles(r,y>=UPPER?holes.filter(h=>h.y1>=y-0.1&&h.y0<y-0.5):sunk,2.4,(a,c,q,s)=>{B.m(fid,fc,fid===MAT.TIMBER?1:fid===MAT.MARBLE?3:0,0.62);k.quad([a,y,s],[c,y,s],[c,y,q],[a,y,q])});
    // painted overhead (aritor-temple-kit.js), or
    if(r.vault)yield*vaultOver(k,B,r,cy,def);else if(r.paint)yield*domeOver(k,B,r,cy);else{
    // the ceiling; dome: it swells up that much over the room's middle
    const top=(x,z)=>cy+(r.dome?r.dome*Math.sqrt(Math.max(0,1-((2*x-x0-x1)/(x1-x0))**2-((2*z-z0-z1)/(z1-z0))**2)):0);
    tiles(r,[...holes.filter(h=>h.y0<cy&&h.y1>cy),...(r.open||[])],r.dome?0.8:2.4,(a,c,q,s)=>{r.coffer?B.m(MAT.MARBLE,r.wall,3,0.62):B.m(r.floor==='plank'?MAT.PLASTER:MAT.STONE,r.wall.map(v=>v*0.7),0,0.5);k.quad([a,top(a,q),q],[c,top(c,q),q],[c,top(c,s),s],[a,top(a,s),s])})}
    // open to the sky: the thickness of the roof round the hole, and a molding under it
    for(const q of r.open||[]){const up=(def.blocks.find(M=>q.x0>=M.x0&&q.x1<=M.x1&&q.z0>=M.z0&&q.z1<=M.z1)?.h??r.h+0.8)+0.08;B.m(MAT.PLASTER,r.wall,0,0.75);
      for(const [a,e,g,f] of [[q.x1,q.z0,q.x0,q.z0],[q.x0,q.z1,q.x1,q.z1],[q.x0,q.z0,q.x0,q.z1],[q.x1,q.z1,q.x1,q.z0]])k.quad([g,cy,f],[a,cy,e],[a,up,e],[g,up,f]);
      B.m(MAT.MARBLE,[0.66,0.61,0.52],0,0.7);const m=0.16;B.box(q.x0-m,cy-0.14,q.z0-m,q.x1+m,cy,q.z0).box(q.x0-m,cy-0.14,q.z1,q.x1+m,cy,q.z1+m).box(q.x0-m,cy-0.14,q.z0,q.x0,cy,q.z1).box(q.x1,cy-0.14,q.z0,q.x1+m,cy,q.z1)}
    const beams=Math.round((x1-x0)/2.6);B.wood(DARKOAK,0.6);if(r.floor==='plank'&&!r.dome&&!r.vault&&!holes.some(h=>h.x0<x1&&h.x1>x0&&h.z0<z1&&h.z1>z0&&h.y0<cy&&h.y1>cy))for(let u=1;u<beams;u++){const x=x0+(x1-x0)*u/beams;B.box(x-0.09,cy-0.2,z0,x+0.09,cy,z1,'nsbwe')}
    if(r.round){yield*roundWall(k,B,r,y,cy,def.doors);continue}
    const wid=r.wmat??(r.floor==='plank'?MAT.PLASTER:r.see==='none'||r.wall[0]<0.3?MAT.STONE:MAT.PLASTER);
    for(const [axis,at,dir,a,c] of [['x',z0,1,x0,x1],['x',z1,-1,x0,x1],['z',x0,1,z0,z1],['z',x1,-1,z0,z1]]){
      const H=holes_(def,axis,at,a,c,y,cy);B.m(wid,r.wall,0,0.6);face(k,axis,at+dir*0.012,dir,a,c,y,cy,H);   // a hair inside: a taller block's outer face may lie in the same plane

      // a skirting, stopping at the doors
      let from=a;B.m(MAT.STONE,r.wall.map(v=>v*0.55),0,0.45);
      for(const h of [...H.filter(h=>h[5]&&Math.abs(h[2]-y)<0.05),[c,c]].sort((m,n)=>m[0]-n[0])){const q=h[0];if(q-from>0.05){const lo=Math.min(at,at+dir*0.04),hi=Math.max(at,at+dir*0.04);axis==='x'?B.box(from,y,lo,q,y+0.18,hi):B.box(lo,y,from,hi,y+0.18,q)}from=h[1]}
      // the thickness of the wall in each opening, and its frame
      for(const h of H){const d=h[4],n=axis==='x'?[0,dir]:[dir,0];
        if(d.pane){faceFrame(k,axis==='x'?d.x:at,(d.y||0)+d.sill,axis==='x'?at:d.z,...n);stained(k,q=>B.m(r.wmat??MAT.STONE,r.wall.map(v=>v*q),0,0.62),d,{inside:true,ao:2*B.room+0.8});k.pop();done.add(d);continue}
        if(d.arch){faceFrame(k,axis==='x'?d.x:at,d.y||0,axis==='x'?at:d.z,...n);B.m(wid,r.wall,0,0.6);archFill(k,d.w,d.h,roundArch(d.w,d.h),-0.004);B.m(MAT.MARBLE,[0.70,0.66,0.58],0,0.66);k.tube([...roundArch(d.w,d.h,16).slice(1),[-d.w/2,0]].map(([a,q])=>[a,q,-0.02]),0.09,{seg:6,caps:false});k.pop()}
        if(done.has(d))continue;done.add(d);const t=(d.t??0.6)/2,mid=axis==='x'?d.z:d.x,c0=mid-t,c1=mid+t,[u,v,lo,hi]=h;
        const bx=(a0,y0,w0,a1,y1,w1,f)=>axis==='x'?B.box(a0,y0,w0,a1,y1,w1,f):B.box(w0,y0,a0,w1,y1,a1,f);
        const q=(P0,P1,P2,P3)=>{k.quad(P0,P1,P2,P3);k.quad(P1,P0,P3,P2)},pt=(along,yy,across)=>axis==='x'?[along,yy,across]:[across,yy,along];
        B.m(MAT.STONE,[0.30,0.26,0.20],0,0.55);if(d.arch){B.m(wid,r.wall.map(v=>v*0.9),0,0.55);const A=roundArch(d.w,d.h,14),m=(u+v)/2,I=[...A,A[0]];for(let i=0;i<A.length;i++){const [a,y0]=I[i],[b,y1]=I[i+1];if(Math.hypot(a-b,y0-y1)<1e-4||y0+y1<1e-4)continue;q(pt(m+a,lo+y0,c0),pt(m+a,lo+y0,c1),pt(m+b,lo+y1,c1),pt(m+b,lo+y1,c0))}B.m(MAT.STONE,[0.30,0.26,0.20],0,0.55);q(pt(u,lo,c1),pt(u,lo,c0),pt(v,lo,c0),pt(v,lo,c1));continue}
        q(pt(u,lo,c0),pt(u,lo,c1),pt(u,hi,c1),pt(u,hi,c0));q(pt(v,lo,c1),pt(v,lo,c0),pt(v,hi,c0),pt(v,hi,c1));q(pt(u,hi,c0),pt(u,hi,c1),pt(v,hi,c1),pt(v,hi,c0));q(pt(u,lo,c1),pt(u,lo,c0),pt(v,lo,c0),pt(v,lo,c1));
        if(h[5]&&wid!==MAT.STONE&&!d.arch){B.wood(OAK,0.6);bx(u-0.1,lo,c0-0.03,u,hi,c1+0.03);bx(v,lo,c0-0.03,v+0.1,hi,c1+0.03);bx(u-0.16,hi,c0-0.045,v+0.16,hi+0.14,c1+0.045)}
      }
    }
    yield;
  }
  // a way from cave to cave, which no wall lines
  for(const d of def.doors)if(d.rock){const x=d.axis==='x',i=roomOfPoint(x?d.x:d.x-d.t/2-0.2,x?d.z-d.t/2-0.2:d.z);B.room=b.roomId(Math.max(0,i));const t=d.t/2,w=d.w/2,n=Math.max(2,Math.round(d.t/0.5)),W=(s,y,u)=>{const e=Math.sin((u+t)/d.t*Math.PI)*0.28*(0.6+0.4*Math.sin(u*5+y*3+s*2)),v=s*(w+e);return x?[d.x+v,y,d.z+u]:[d.x+u,y,d.z+v]};
    for(let e=0;e<n;e++){const u=-t+d.t*e/n,v=-t+d.t*(e+1)/n,c=[0.13,0.115,0.09];B.m(MAT.ROCK,c,0,0.4);for(const s of [-1,1])for(const [y0,y1] of [[0,1.1],[1.1,d.h]]){const Q=[W(s,y0,u),W(s,y0,v),W(s,y1,v),W(s,y1,u)];k.quad(...Q);k.quad(Q[1],Q[0],Q[3],Q[2])}
      const T=[W(-1,d.h,u),W(1,d.h,u),W(1,d.h,v),W(-1,d.h,v)];k.quad(...T);k.quad(T[1],T[0],T[3],T[2]);B.m(MAT.ROCK,[0.12,0.09,0.06],0,0.5);const f=[W(-1,0,u),W(1,0,u),W(1,0,v),W(-1,0,v)];k.quad(...f);k.quad(f[1],f[0],f[3],f[2])}yield}
  // pools: a tiled bed, sides, a step let into each, a rim of stone; the water is civic/water.js's
  for(const q of def.pools||[]){const i=roomOfPoint((q.x0+q.x1)/2,(q.z0+q.z1)/2);B.room=b.roomId(i);const y=q.y||0,h=y-POOL,{x0,x1,z0,z1}=q,c=q.bed||[0.16,0.42,0.42];
    if(q.wild)continue;   // a cave's own floor makes its bed
    const n=0.42,nx=Math.max(1,Math.round((x1-x0)/n)),nz=Math.max(1,Math.round((z1-z0)/n)),dx=(x1-x0)/nx,dz=(z1-z0)/nz;
    for(let j=0;j<nz;j++){for(let e=0;e<nx;e++){const edge=Math.min(e,j,nx-1-e,nz-1-j),t=edge===1?0.35:(e+j)&1?1:0.78,a=x0+e*dx,w=z0+j*dz;B.m(MAT.PAINT,edge===1?(q.band||[0.62,0.44,0.14]):c.map(v=>v*t),0,0.6);k.quad([a,h,w+dz],[a+dx,h,w+dz],[a+dx,h,w],[a,h,w])}if(j%8===7)yield}
    for(const [a,e,g,f] of [[x0,z0,x1,z0],[x1,z1,x0,z1],[x0,z1,x0,z0],[x1,z0,x1,z1]]){B.m(MAT.PAINT,c.map(v=>v*0.8),0,0.5);k.quad([a,h,e],[g,h,f],[g,y,f],[a,y,e])}
    B.m(MAT.MARBLE,q.rim||[0.60,0.54,0.44],0,0.68);const m=0.34,t=0.035;B.box(x0-m,y,z0-m,x1+m,y+t,z0).box(x0-m,y,z1,x1+m,y+t,z1+m).box(x0-m,y,z0,x0,y+t,z1).box(x1,y,z0,x1+m,y+t,z1);
    for(const s of q.stairs||[]){const [sx,sz,sw]=s;B.box(sx-sw/2,h,sz-0.2,sx+sw/2,h+POOL/2,sz+0.2)}yield}
  // the sides of a hole one goes down by
  for(const q of def.holes||[]){const i=roomOfPoint((q.x0+q.x1)/2,(q.z0+q.z1)/2);B.room=b.roomId(i);B.m(MAT.STONE,[0.17,0.155,0.13],0,0.4);B.box(q.x0-0.06,-0.9,q.z0-0.06,q.x0+0.02,0.004,q.z1).box(q.x1-0.02,-0.9,q.z0-0.06,q.x1+0.06,0.004,q.z1).box(q.x0-0.06,-0.9,q.z0-0.06,q.x1+0.06,0.004,q.z0+0.02)}
  // raised floors: a chancel, a dais
  for(const q of def.platforms||[]){if(q.bare)continue;const i=roomOfPoint(q.x,q.z);B.room=b.roomId(i);k.push({x:q.x,z:q.z,yaw:q.yaw||0});for(let y=0,n=Math.round(q.y/0.16)||1,j=0;j<n;j++){y=q.y*j/n;const e=(n-1-j)*0.32;B.m(q.id??MAT.MARBLE,q.color||[0.62,0.58,0.50],0,0.66);B.box(-q.w/2-e,y,-q.d/2-e,q.w/2+e,q.y*(j+1)/n,q.d/2+e)}k.pop();yield}
  // the flights inside
  for(const s of def.steps||[]){if(s.y0<0)continue;const i=roomOfPoint(s.x,s.z,s.y0>=UPPER?s.y0:undefined);if(i<0)continue;B.room=b.roomId(i);
    const n=Math.ceil(Math.abs(s.y1-s.y0)/0.2);for(let j=0;j<n;j++){const h=s.y0+(s.y1-s.y0)*(j+0.5)/n;B.m(MAT.STONE,[0.19,0.175,0.15],0,0.6);B.box(s.x-s.w/2,0,s.z-s.d/2+j*s.d/n,s.x+s.w/2,h,s.z-s.d/2+(j+1)*s.d/n)}yield}
  for(const h of holes){const r=def.rooms.find(r=>(r.y||0)>=UPPER&&h.x0<r.x1&&h.x1>r.x0&&h.z0<r.z1&&h.z1>r.z0);if(!r)continue;B.room=b.roomId(def.rooms.indexOf(r));
    for(const x of [h.x0,h.x1]){if(x<=r.x0+0.1||x>=r.x1-0.1)continue;B.wood(DARKOAK,0.7).box(x-0.04,r.y+0.95,h.z0,x+0.04,r.y+1.03,h.z1);for(let z=h.z0;z<=h.z1;z+=0.3)B.box(x-0.025,r.y,z-0.025,x+0.025,r.y+0.95,z+0.025)}}
  for(const it of b.items){if(it.out)continue;const i=roomOfPoint(it.x,it.z,it.lv);if(i<0)continue;B.room=b.roomId(i);B.shade=0.75;
    k.push({x:it.x,y:it.y,z:it.z,yaw:it.yaw});yield*drawItem(def,B,it);k.pop();yield}
  k.pop();
}
// where the openings of a room's four walls are: [side,from,to,head]
const holes_faces=(def,r)=>[['n','x',r.z0,r.x0,r.x1],['s','x',r.z1,r.x0,r.x1],['w','z',r.x0,r.z0,r.z1],['e','z',r.x1,r.z0,r.z1]].flatMap(([side,axis,at,a,c])=>holes(def,axis,at,a,c,0).map(h=>[side,h[0],h[1],h[3]]));
// the openings in a room's own wall face that are on its level
const holes_=(def,axis,at,a,c,y0,y1)=>holes(def,axis,at,a,c,0).filter(h=>h[3]>y0+0.05&&h[2]<y1-0.05);

// for the catalog: a row of the furniture
export function civicFurnitureModel(){
  const k=new Kit(),B=brush(k,{seed:0.3,x:0,z:0},false);B.R=mulberry32(5);const all={...DRAW},K={...KIT,...TEMPLE};for(const n in K)if(n!=='thing')all[n]=(B,it)=>K[n].draw(B,{y:0,L:K[n].size[0],D:K[n].size[1],w:2,g:'gado'},furnitureHelpers);
  const names=Object.keys(all);
  names.forEach((n,i)=>{k.push({x:(i%7)*3.6-11,z:(i/7|0)*4});const q=all[n](B,{L:n==='stall'?3:1.8,D:n==='stall'?2.4:0.7,w:1.8,y:0});if(q?.next)for(const s of q)void s;k.pop()});
  return catalogMesh(k.build());
}
// the living pipes (aritor-nimroot.js)
export function nimrootModel(){const k=new Kit();nimrootDraw(brush(k,{seed:0.3,x:0,z:0},false));return catalogMesh(k.build())}
// and the public restrooms' own, in rows (aritor-latrine-kit.js)
export function latrineFurnitureModel(){
  const k=new Kit(),B=brush(k,{seed:0.3,x:0,z:0},false);B.R=mulberry32(5);
  for(const q of latrineDraw(B,furnitureHelpers)){k.push({x:q.x,z:q.z});const g=q.draw();if(g?.next)for(const s of g)void s;k.pop()}
  return catalogMesh(k.build());
}
