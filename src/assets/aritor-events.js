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
  // a fire laid on the paving: a ring of stones, logs across it, embers under them (the flames are the show's own, aritor-fireshow.js)
  hearth:()=>make(k=>{let n=0;const r=()=>{const q=Math.sin(++n*127.1)*43758.5453;return q-Math.floor(q)};
    k.mat(MAT.PAINT,{color:[0.035,0.03,0.028]});k.cyl(0,0.002,0,0.82,0.8,0.03,18);
    for(let i=0;i<13;i++){const a=i/13*TAU+r()*0.12,s=0.13+r()*0.05;k.mat(MAT.ROCK,{color:[0.22,0.2,0.18].map(v=>v*(0.7+r()*0.6)),seed:r()});k.sphere(Math.cos(a)*0.78,s*0.6,Math.sin(a)*0.78,s*1.15,s,s,{seg:9,rings:6})}
    for(let i=0;i<7;i++){const a=i*2.4,b=a+2.6+r()*0.7,y=0.1+i*0.035;k.mat(MAT.TIMBER,{color:i%3?[0.05,0.032,0.02]:[0.16,0.095,0.05],seed:r()});k.tube([[Math.cos(a)*0.6,y,Math.sin(a)*0.6],[Math.cos(b)*0.1,y+0.13,Math.sin(b)*0.1],[Math.cos(b)*0.55,y+0.05,Math.sin(b)*0.55]],0.062+r()*0.02,{seg:7})}
    k.mat(MAT.FADDRAS,{color:[1,0.24,0.04]});for(let i=0;i<14;i++){const a=i*2.4,q=0.5*Math.sqrt(i/14);k.sphere(Math.cos(a)*q,0.07+r()*0.05,Math.sin(a)*q,0.09,0.05,0.08,{seg:6,rings:4})}}),
  // a whole padorak cake on a leaf: pinkish white, the blue juice baked through it and over the top
  padorakCake:()=>make(k=>{k.mat(MAT.LEAVES,{color:[0.07,0.17,0.035],y:0});for(const [a,l] of [[0.3,0.3],[1.9,0.27],[3.5,0.31],[5,0.28]]){const c=Math.cos(a),s=Math.sin(a);k.sheet([0,0.35,0.7,1].map(t=>[-1,0,1].map(u=>{const w=0.11*Math.sin(Math.PI*(0.12+0.86*t)),x=t*l,z=u*w;return [x*c-z*s,0.012+0.02*Math.abs(u)+(t>0.8?0.02:0),x*s+z*c]})),{double:true,wind:0})}
    k.mat(MAT.PAINT,{color:[0.62,0.36,0.17],seed:0.3});k.lathe([[0.001,0.015],[0.15,0.015],[0.168,0.03],[0.172,0.07],[0.165,0.095]],28);k.mat(MAT.PAINT,{color:[0.86,0.66,0.62],seed:0.6});k.lathe([[0.165,0.09],[0.155,0.115],[0.12,0.13],[0.001,0.134]],28);
    k.mat(MAT.PAINT,{color:[0.05,0.18,0.52],seed:0.2});for(let i=0;i<9;i++){const a=i*TAU/9;k.sphere(Math.cos(a)*0.112,0.131,Math.sin(a)*0.112,0.021,0.014,0.021,{seg:8,rings:5})}k.sphere(0,0.133,0,0.046,0.018,0.046,{seg:12,rings:6});
    k.mat(MAT.PAINT,{color:[0.93,0.86,0.8],seed:0.8});for(let i=0;i<9;i++){const a=(i+0.5)*TAU/9;k.sphere(Math.cos(a)*0.07,0.134,Math.sin(a)*0.07,0.018,0.008,0.01,{seg:7,rings:4})}}),
  // a barrel top to play on, with dice and two mugs
  table:()=>make(k=>{k.mat(MAT.TIMBER,{color:DARK});k.lathe([[0.3,0],[0.38,0.35],[0.3,0.7]],14);k.mat(MAT.TIMBER,{color:WOOD});k.cyl(0,0.7,0,0.46,0.46,0.05,18);
    k.mat(MAT.PAINT,{color:[0.8,0.74,0.6]});for(const [x,z] of [[0.05,0.02],[-0.07,-0.05],[-0.02,0.09]])k.box(x-0.025,0.75,z-0.025,x+0.025,0.8,z+0.025);
    k.mat(MAT.PAINT,{color:[0.3,0.3,0.32]});for(const s of [-1,1])k.cyl(s*0.28,0.75,s*0.12,0.055,0.06,0.14,9)}),
  coin:()=>make(k=>{k.mat(MAT.GADINIUM);k.cyl(0,0,0,0.035,0.035,0.008,10)}),
};
