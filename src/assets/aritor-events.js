// The small things Aritor's street events use (src/aritor/events/): a ball, bread, gobum fruit, a purse, a cart wheel, lamps, a fire bowl, a table.
// Each returns a geometry in the city's mesh format, standing on y 0.
import {Kit,MAT} from './aritor-kit.js';
import {TAU} from '../lib/math.js';

const WOOD=[0.24,0.13,0.06],DARK=[0.11,0.065,0.035],IRON=[0.07,0.07,0.075],LEATHER=[0.36,0.14,0.05],CRUST=[0.55,0.28,0.07],GOBUM=[0.28,0.62,0.88];
const make=f=>{const k=new Kit();f(k);return k.build()};
const table=(k,w,d,h)=>{k.mat(MAT.TIMBER,{color:WOOD});k.box(-w/2,h-0.06,-d/2,w/2,h,d/2);for(const x of [-1,1])for(const z of [-1,1])k.box(x*(w/2-0.09)-0.04,0,z*(d/2-0.09)-0.04,x*(w/2-0.09)+0.04,h-0.06,z*(d/2-0.09)+0.04)};

export const EVENT_MODELS={
  // a stitched leather ball, seams in a darker band so that it is seen to roll
  ball:()=>make(k=>{k.mat(MAT.PAINT,{color:LEATHER});k.sphere(0,0,0,0.17,0.17,0.17,{seg:14,rings:10});
    k.mat(MAT.PAINT,{color:[0.75,0.62,0.34]});for(const a of [0,1]){const p=[];for(let i=0;i<=20;i++){const t=i/20*TAU,c=Math.cos(t)*0.171,s=Math.sin(t)*0.171;p.push(a?[c,s,0]:[0,c,s])}k.tube(p,0.012,{seg:5,caps:false})}}),
  loaf:()=>make(k=>{k.mat(MAT.PAINT,{color:CRUST});k.sphere(0,0,0,0.19,0.09,0.11,{seg:10,rings:7})}),
  gobum:()=>make(k=>{k.mat(MAT.PAINT,{color:GOBUM});k.sphere(0,0.075,0,0.08,0.075,0.08,{seg:10,rings:7});k.mat(MAT.LEAVES,{color:[0.1,0.2,0.05]});k.box(-0.008,0.14,-0.008,0.008,0.18,0.008)}),
  purse:()=>make(k=>{k.mat(MAT.CLOTH,{color:[0.3,0.05,0.04]});k.sphere(0,0,0,0.1,0.11,0.09,{seg:9,rings:6});k.mat(MAT.GADINIUM);k.box(-0.05,0.09,-0.05,0.05,0.12,0.05)}),
  // a baker's table of loaves
  bread:()=>make(k=>{table(k,1.5,0.7,0.85);k.mat(MAT.PAINT,{color:CRUST});for(let i=0;i<7;i++)k.sphere(-0.52+(i%4)*0.35+(i>3?0.17:0),0.93,i>3?0.15:-0.12,0.15,0.085,0.1,{seg:9,rings:6})}),
  // a wheel lying flat
  wheel:()=>make(k=>{k.mat(MAT.TIMBER,{color:DARK});const rim=[];for(let i=0;i<=24;i++){const a=i/24*TAU;rim.push([Math.cos(a)*0.72,0.07,Math.sin(a)*0.72])}k.tube(rim,0.07,{seg:6,caps:false});
    for(let i=0;i<8;i++){const a=i/8*TAU;k.tube([[0,0.08,0],[Math.cos(a)*0.7,0.07,Math.sin(a)*0.7]],0.032,{seg:5})}k.cyl(0,0.02,0,0.13,0.13,0.16,10)}),
  // a priest's lamp on a staff, carried upright; y 0 is the hand
  lamp:()=>make(k=>{k.mat(MAT.TIMBER,{color:DARK});k.cyl(0,-0.5,0,0.025,0.025,1.45,6);k.mat(MAT.GADINIUM);k.cyl(0,0.95,0,0.12,0.09,0.05,8);k.cyl(0,1.24,0,0.02,0.14,0.11,8);
    k.mat(MAT.FADDRAS,{color:[1,0.55,0.12]});k.sphere(0,1.11,0,0.085,0.11,0.085,{seg:8,rings:6})}),
  // the lamplighter's pole with its hook
  pole:()=>make(k=>{k.mat(MAT.TIMBER,{color:WOOD});k.cyl(0,0,0,0.022,0.022,2.9,6);k.mat(MAT.PAINT,{color:IRON});k.tube([[0,2.88,0],[0,3.02,0],[0.09,3.06,0],[0.13,2.98,0]],0.018,{seg:5})}),
  firebowl:()=>make(k=>{k.mat(MAT.PAINT,{color:IRON});for(let i=0;i<3;i++){const a=i/3*TAU;k.tube([[Math.cos(a)*0.34,0,Math.sin(a)*0.34],[Math.cos(a)*0.2,0.4,Math.sin(a)*0.2]],0.025,{seg:5})}
    k.lathe([[0.05,0.34],[0.3,0.4],[0.44,0.55],[0.41,0.57],[0.27,0.45],[0.01,0.43]],16);k.mat(MAT.FADDRAS);for(let i=0;i<9;i++){const a=i*2.4,r=0.05+i%3*0.08;k.sphere(Math.cos(a)*r,0.47,Math.sin(a)*r,0.07,0.05,0.07,{seg:6,rings:4})}}),
  // a barrel top to play on, with dice and two mugs
  table:()=>make(k=>{k.mat(MAT.TIMBER,{color:DARK});k.lathe([[0.3,0],[0.38,0.35],[0.3,0.7]],14);k.mat(MAT.TIMBER,{color:WOOD});k.cyl(0,0.7,0,0.46,0.46,0.05,18);
    k.mat(MAT.PAINT,{color:[0.8,0.74,0.6]});for(const [x,z] of [[0.05,0.02],[-0.07,-0.05],[-0.02,0.09]])k.box(x-0.025,0.75,z-0.025,x+0.025,0.8,z+0.025);
    k.mat(MAT.PAINT,{color:[0.3,0.3,0.32]});for(const s of [-1,1])k.cyl(s*0.28,0.75,s*0.12,0.055,0.06,0.14,9)}),
  coin:()=>make(k=>{k.mat(MAT.GADINIUM);k.cyl(0,0,0,0.035,0.035,0.008,10)}),
};
