// The signs that hang out over Aritor's streets: a painted board on an iron arm, square to the wall, with its picture and its name on both faces
// so that it is read from either way along the street (signs.js holds what they show and paints them, street-signs.js says where they go).
//   hangingSign(k,key,{w,gap,lean,lamp,wall})   into any kit of the city's format. The wall is at z 0, the sign reaches toward -z, its arm at y 0
//   roundSign(k,key,x,y,z,{size,gap})           a small round board with only the picture, for a shop front without a name; (x,y,z) its middle on the wall
//   hangDrop(key,w) -> how far below the arm its lowest edge hangs       hungSign({key,...}) -> the same as a geometry
import {Kit,MAT} from './aritor-kit.js';
import {signFace,signRect,boardShape} from '../aritor/signs.js';

const IRON=[0.035,0.033,0.032],OAK=[0.13,0.075,0.035],HOOK=0.13;
const tall=(key,w)=>w/signRect(key).aspect;
export const hangDrop=(key,w)=>HOOK+tall(key,w);

export function hangingSign(k,key,{w=0.92,gap=0.2,lean=0,lamp=false,seed=0.4,plain=false}={}){
  const h=tall(key,w),L=gap+w,t=0.028,zm=-(gap+w/2),keep=[k.id,k.color,k.y,k.ao];k.win(null);
  // the arm: a plate on the wall, a bar with a turned end, a stay from above that curls where it meets the bar
  k.mat(MAT.PAINT,{color:IRON,seed,ao:0.9});k.box(-0.045,-0.16,-0.03,0.045,0.5,0.01);k.box(-0.018,-0.02,-L-0.05,0.018,0.02,0,{faces:'wentb'});
  if(!plain){
    k.tube([[0,0.42,-0.01],[0,0.36,-L*0.3],[0,0.19,-L*0.58],[0,0.02,-L*0.74]],0.014,{seg:4,caps:false});
    k.tube(Array.from({length:8},(_,i)=>{const a=i/7*5.2,r=0.085*(1-i/7*0.62);return [0,0.115+Math.sin(a-1.57)*r,-L*0.80-0.02-Math.cos(a-1.57)*r]}),0.012,{seg:4,caps:false});
    k.mat(MAT.GADINIUM,{seed});k.sphere(0,0,-L-0.08,0.036,0.036,0.045,{seg:7,rings:5});k.mat(MAT.PAINT,{color:IRON,seed,ao:0.9})}
  // the board on its two hooks, a hair out of true (turned about the arm)
  {const c=Math.cos(lean),n=Math.sin(lean);k.push({isMatrix4:true,elements:[c,n,0,0,-n,c,0,0,0,0,1,0,0,0,0,1]})}
  for(const z of [gap+w*0.2,gap+w*0.8])k.tube([[0,0,-z],[0,-HOOK-0.05,-z]],0.011,{seg:4,caps:false});
  k.push({y:-HOOK-h/2,z:zm});
  const P=boardShape(key).map(([a,b])=>[(0.5-a)*w,(b-0.5)*h]),n=P.length;
  k.mat(MAT.TIMBER,{color:OAK,seed,ao:0.85});
  for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];k.quad([t,a[1],a[0]],[-t,a[1],a[0]],[-t,b[1],b[0]],[t,b[1],b[0]])}
  for(const s of [1,-1]){k.push({yaw:s*Math.PI/2});signFace(k,key,0,0,-t-0.002,w,h);k.pop()}
  k.pop();k.pop();
  // a small shaded lamp under the end of the arm for the houses that are open late
  if(lamp){const z=-L-0.16;k.mat(MAT.PAINT,{color:IRON,seed,ao:0.9});k.box(-0.012,-0.02,z-0.02,0.012,0.015,-L);k.box(-0.075,-0.07,z-0.075,0.075,-0.045,z+0.075);k.box(-0.07,-0.27,z-0.07,0.07,-0.25,z+0.07);k.mat(MAT.FADDRAS,{color:[1,0.16,0.07],y:0,seed});k.box(-0.052,-0.25,z-0.052,0.052,-0.07,z+0.052,{faces:'wens'})}
  [k.id,k.color,k.y,k.ao]=keep;return k;
}
export function roundSign(k,key,x,y,z,{size=0.56,gap=0.16,seed=0.4}={}){
  const r=size/2,m=-(gap+r),t=0.024,keep=[k.id,k.color,k.y,k.ao];k.win(null);k.push({x,y,z});
  k.mat(MAT.PAINT,{color:IRON,seed,ao:0.9});k.box(-0.014,r+0.08,-gap-size-0.04,0.014,r+0.11,0,{faces:'wentb'});k.tube([[0,r-0.16,-0.01],[0,r+0.09,-gap-r*0.7]],0.012,{seg:4,caps:false});
  for(const q of [-0.45,0.45])k.tube([[0,r+0.1,m+q*r],[0,r*0.86,m+q*r]],0.009,{seg:3,caps:false});
  k.mat(MAT.TIMBER,{color:OAK,seed,ao:0.85});
  const at=i=>{const a=i/10*Math.PI*2+0.31;return [Math.sin(a)*r,m+Math.cos(a)*r]};for(let i=0;i<10;i++){const a=at(i),b=at(i+1);k.quad([-t,a[0],a[1]],[t,a[0],a[1]],[t,b[0],b[1]],[-t,b[0],b[1]])}
  k.push({z:m});for(const s of [1,-1]){k.push({yaw:s*Math.PI/2});signFace(k,key,0,0,-t-0.002,size,size,{round:true});k.pop()}
  k.pop();k.pop();[k.id,k.color,k.y,k.ao]=keep;return k;
}
export function hungSign({key='h.baker',lod=0,...o}={}){const k=new Kit();hangingSign(k,key,{...o,plain:lod>0});return k.build()}
