// Aritor's street things, water works and set pieces, built with the Kit in the mesh format of docs/aritor.md: front -z, y 0 = ground, meters.
// Each builder is name({seed,lod,...}) -> BufferGeometry (lod 0 near, 1 mid, 2 far). Things with moving pieces also give them apart
// (arispringJets, aritorDoorParts, trystDialParts). Water with mt.y<0 is falling foam and faddras with mt.y<0 is a glowing tile (material.js).
// A lantern's shade is flagged mt.y=-drop on painted leather: the material's uShutter 0..1 pulls every shade down over its glass at once.
import * as THREE from 'three';
import {Kit,MAT} from './aritor-kit.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';
import {signFace,hangKey} from '../aritor/signs.js';
import {hangingSign,hungSign} from './aritor-signs.js';
import {strew} from './aritor-gardens.js';
import {weathered} from './aritor-masonry.js';
import {leaves,GREENS} from './aritor-wayside.js';

const {PLASTER,STONE,MARBLE,TILE,TIMBER,GADINIUM,CLOTH,GLASS,FADDRAS,WATER,LEAVES,LEAD,ROCK,WIVER,PAINT}=MAT;
const rng=seed=>mulberry32((seed|0)*9973+17);
export const FOAM=-1;   // mt.y of falling water
const IRON=[0.045,0.04,0.038],WOOD=[0.20,0.12,0.06],DARKWOOD=[0.09,0.055,0.03],PALEMARBLE=[0.80,0.78,0.73],BROWN=[0.085,0.038,0.014];
const KOSH=[[0.45,0.03,0.035],[0.05,0.10,0.36],[0.62,0.42,0.06]],HEM=[0.86,0.68,0.33];
const kit=()=>new Kit();
const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const mixC=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// points of a circle
const ring=(r,y,n,cx=0,cz=0,a0=0)=>Array.from({length:n+1},(_,i)=>{const a=a0+TAU*i/n;return [cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]});
// falling water over a list of rows (top row first): uv v grows downward so the foam runs down
function fall(k,rows,{seed=0.5,two=false}={}){
  k.mat(WATER,{y:FOAM,color:[0.6,0.7,0.75],seed});
  let v=0;for(let i=0;i<rows.length-1;i++){const a=rows[i],b=rows[i+1],l=Math.hypot(b[0][0]-a[0][0],b[0][1]-a[0][1],b[0][2]-a[0][2]);let u=0;
    for(let j=0;j<a.length-1;j++){const w=Math.hypot(a[j+1][0]-a[j][0],a[j+1][2]-a[j][2]),uv=[[u,v],[u+w,v],[u+w,v+l],[u,v+l]];
      k.quad(a[j],a[j+1],b[j+1],b[j],{uv});if(two)k.quad(a[j+1],a[j],b[j],b[j+1],{uv:[uv[1],uv[0],uv[3],uv[2]]});u+=w}
    v+=l}
}
const rockNoise=(seed,amp=0.35)=>(x,y,z)=>1+amp*(valueNoise2(x*2.3+seed,z*2.3+y*3.1,7)-0.5)*2+amp*0.4*(valueNoise2(x*6+y*5,z*6+seed,9)-0.5)*2;
// a boulder whose color is banded by the tidewalkers: base is the world height of its origin
function boulder(k,x,y,z,r,seed,{base=null,seg=10,rings=7,flat=0.72,color=[0.30,0.27,0.22]}={}){
  const start=k.count;k.mat(ROCK,{color:tint(color,0.85+(seed*7%1)*0.35),seed:seed%1});
  k.sphere(x,y,z,r,r*flat,r*(0.8+(seed*3%1)*0.5),{seg,rings,noise:rockNoise(seed*31)});
  if(base!==null)tideBand(k,start,base);
}
// stain the vertices added since `from` brown between the tides: darkest in the middle two feet, fading outward
function tideBand(k,from,base){
  const P=k.A[0],C=k.A[3];
  for(let i=from;i<k.count;i++){const y=P[i*3+1]+base+(valueNoise2(P[i*3]*1.7,P[i*3+2]*1.7,3)-0.5)*0.16,a=Math.abs(y),t=a<0.3?1:1-smoothstep(0.3,0.75,a);
    if(t>0)for(let c=0;c<3;c++)C[i*3+c]=lerp(C[i*3+c],BROWN[c],t*(a<0.3?0.95:0.75))}
}

/* ---------- lanterns ---------- */
export const LANTERN={cube:0.3,y:2.55,arm:0.38,drop:0.28};
const HANG=0.4;   // the finial's height above the cube's middle, where a hanging rod ends
// the glass cube of faddras with its cage, cap and pull-down shade, hanging with its middle at (x,y,z)
function lamp(k,x,y,z,{lod=0,shade=null,seed=0.3}={}){
  const e=LANTERN.cube,h=e/2;
  k.mat(FADDRAS,{y:e,seed});k.box(x-h,y-h,z-h,x+h,y+h,z+h);
  if(lod>1)return;
  k.mat(GADINIUM,{color:[0.55,0.42,0.2]});
  if(!lod){for(const a of [-1,1])for(const b of [-1,1])k.box(x+a*h-0.014,y-h,z+b*h-0.014,x+a*h+0.014,y+h,z+b*h+0.014,{faces:'wens'});
    k.box(x-h-0.02,y-h-0.035,z-h-0.02,x+h+0.02,y-h,z+h+0.02);k.lathe([[0.001,0],[0.03,0.02],[0.018,0.06],[0.001,0.08]],6,{x,y:y-h-0.115,z})}
  // the roof sits on the cube, with only the rolled-up shade's band under its eaves
  const top=y+h+0.055,R=h*1.95;
  k.mat(PAINT,{color:[0.035,0.032,0.038]});k.lathe([[0.001,0],[R,0],[h*0.85,0.11],[0.025,0.17]],4,{x,y:top,z,arc:[TAU/8,TAU*9/8],smooth:false});
  if(!lod){k.mat(GADINIUM,{color:HEM});k.sphere(x,top+0.19,z,0.03,0.04,0.03,{seg:6,rings:4})}
  // the shade: a sleeve of leather rolled up under the eaves; near an eclipse its lower hem is drawn down over the glass
  const d=LANTERN.drop,s=h+0.028,y0=y+h-0.006,y1=top-0.002,off=shade===null?0:shade*d,move=shade===null?-d:0;
  const side=(a,b)=>{k.quad(a,b,[b[0],y1,b[2]],[a[0],y1,a[2]]);const T=k.A[4];T[(k.count-2)*4+1]=T[(k.count-1)*4+1]=0};   // the top two corners stay put
  k.mat(PAINT,{color:[0.045,0.018,0.012],y:move,seed});
  for(const [a,b,c,dd] of [[-s,-s,s,-s],[s,-s,s,s],[s,s,-s,s],[-s,s,-s,-s]]){
    side([x+c,y0-off,z+dd],[x+a,y0-off,z+b]);
    if(!lod)side([x+a,y0-off,z+b],[x+c,y0-off,z+dd])}
  if(!lod){k.mat(PAINT,{color:[0.45,0.32,0.1],y:move});
    for(const [a,b,c,dd] of [[-s,-s,s,-s],[s,-s,s,s],[s,s,-s,s],[-s,s,-s,-s]])k.tube([[x+a,y0-off,z+b],[x+c,y0-off,z+dd]],0.012,{seg:4,caps:false});
    k.tube([[x,y0-off,z-s-0.01],[x,y0-off-0.12,z-s-0.02]],0.005,{seg:3});k.sphere(x,y0-off-0.14,z-s-0.02,0.022,0.03,0.022,{seg:5,rings:3})}
}
export function lantern({seed=1,lod=0,shade=null}={}){
  const k=kit(),r=rng(seed),{y,arm}=LANTERN;
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});k.cyl(0,0,0,0.075,0.055,3.3,lod?4:8);
  if(!lod){k.mat(STONE,{color:[0.3,0.26,0.2]});k.cyl(0,0,0,0.19,0.14,0.14,8);k.mat(GADINIUM,{color:HEM});k.cyl(0,3.28,0,0.07,0.07,0.06,8);k.sphere(0,3.4,0,0.06,0.08,0.06,{seg:6,rings:4});
    k.mat(PAINT,{color:IRON});k.tube([[0,3.22,0],[0,3.3,-0.18],[0,3.24,-arm],[0,3.15,-arm]],0.022,{seg:5});k.tube([[0,2.75,0],[0,3.0,-0.05],[0,3.24,-0.24]],0.015,{seg:4});
    k.tube([[0,3.16,-arm],[0,y+HANG,-arm]],0.008,{seg:3})}
  else if(lod<2){k.mat(PAINT,{color:IRON});k.box(-0.02,3.2,-arm,0.02,3.25,0);k.tube([[0,3.22,-arm],[0,y+HANG-0.04,-arm]],0.012,{seg:3,caps:false})}
  lamp(k,0,y,-arm,{lod,shade,seed:r()});
  return k.build();
}
export function wallLantern({seed=1,lod=0,shade=null}={}){
  const k=kit(),r=rng(seed),z=-0.42,y=2.6;
  k.mat(PAINT,{color:IRON,seed:r()});k.box(-0.09,2.78,-0.03,0.09,3.3,0,{bevel:0.01});
  k.tube([[0,3.2,0],[0,3.3,-0.22],[0,3.25,z],[0,3.18,z]],0.022,{seg:lod?3:5});
  if(!lod)k.tube([[0,2.85,0],[0,2.92,-0.16],[0,3.1,-0.3],[0,3.24,-0.3]],0.015,{seg:4});
  if(lod<2)k.tube([[0,3.18,z],[0,y+HANG-(lod?0.04:0),z]],lod?0.012:0.008,{seg:3,caps:false});
  lamp(k,0,y,z,{lod,shade,seed:r()});
  return k.build();
}

/* ---------- water works ---------- */
export function wiverwell({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed),S=lod?12:32;
  k.mat(STONE,{color:[0.40,0.35,0.28],seed:r()});
  if(lod<2){k.lathe([[2.15,0],[2.15,0.14],[1.55,0.14]],S);k.lathe([[1.55,0.14],[1.55,0.86],[1.25,0.86]],S,{smooth:false});}
  else k.lathe([[1.6,0],[1.55,0.86],[1.25,0.86]],S);
  k.mat(MARBLE,{color:[0.66,0.62,0.55]});k.lathe([[1.62,0.86],[1.64,0.98],[1.58,1.02],[1.18,1.02],[1.14,0.96],[1.18,0.9]],S);
  // the wiver set round the inside, the thing that keeps the water going
  k.mat(WIVER,{seed:r()});k.lathe([[1.18,0.9],[1.17,0.72],[1.21,0.66],[1.2,0.42]],S);
  if(!lod){k.lathe([[1.36,1.02],[1.355,1.045],[1.445,1.045],[1.44,1.02]],S);
    for(let i=0;i<16;i++){const a=TAU*i/16;k.push({x:Math.cos(a)*1.555,z:Math.sin(a)*1.555,yaw:-a});k.box(-0.012,0.42,-0.07,0.035,0.62,0.07,{bevel:0.015});k.pop()}}
  k.mat(STONE,{color:[0.14,0.12,0.1]});k.lathe([[1.2,0.42],[1.2,0.15]],S);
  k.mat(WATER,{y:1,color:[0.015,0.11,0.15]});k.disc(0,0.8,0,1.19,S);
  if(!lod){// a bucket on the coping
    k.mat(TIMBER,{color:WOOD});k.lathe([[0.13,0],[0.17,0.28],[0.15,0.28],[0.12,0.03],[0.001,0.03]],10,{x:-1.05,y:1.02,z:-0.92});
    k.mat(PAINT,{color:IRON});k.tube([[-1.2,1.28,-0.92],[-1.05,1.48,-0.92],[-0.9,1.28,-0.92]],0.008,{seg:4})}
  return k.build();
}
const BOWL=1.95;   // the upper bowl of an arispring
export function arispring({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed),S=lod?14:40;
  k.mat(STONE,{color:[0.42,0.37,0.3],seed:r()});if(lod<2)k.lathe([[3.6,0],[3.6,0.1],[2.9,0.1]],S);
  k.mat(MARBLE,{color:[0.70,0.66,0.58],seed:r()});
  k.lathe(lod<2?[[2.75,0.1],[2.82,0.18],[2.62,0.24],[2.62,0.62],[2.82,0.7],[2.82,0.82],[2.72,0.86],[2.44,0.82],[2.4,0.3]]:[[2.8,0],[2.8,0.85],[2.4,0.82]],S);
  // brimming: the basin stands level with its lip and spills
  k.mat(WATER,{color:[0.02,0.13,0.16]});k.disc(0,0.815,0,2.45,S);
  if(lod<2){
    // the wet ring the spill leaves on the paving
    k.mat(WATER,{color:[0.03,0.06,0.06]});k.disc(0,0.115,0,3.3,S,{inner:2.7});
    for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8,d=0.11,rows=[[2.55,0.835],[2.83,0.84],[2.92,0.6],[2.97,0.3],[3.0,0.11]].map(([q,y])=>[0,1,2,3].map(j=>{const b=a-d/2+d*j/3;return [Math.cos(b)*q,y,Math.sin(b)*q]}).reverse());
      fall(k,rows,{seed:r()})}
    k.mat(MARBLE,{color:[0.74,0.70,0.62]});
    k.lathe([[0.62,0.3],[0.62,0.95],[0.42,1.05],[0.3,1.2],[0.26,1.55],[0.38,1.72],[0.95,1.86],[1.12,BOWL+0.05],[1.05,BOWL+0.1],[0.95,BOWL+0.03],[0.2,BOWL-0.04]],S,lod?{}:{ribs:12,ribDepth:0.03});
    k.mat(WATER,{color:[0.02,0.13,0.16]});k.disc(0,BOWL+0.035,0,1.02,S);
    for(let i=0;i<6;i++){const a=TAU*i/6+0.2,d=0.22,rows=[[1.0,BOWL+0.06],[1.14,BOWL+0.07],[1.24,BOWL-0.25],[1.3,1.3],[1.34,0.83]].map(([q,y])=>[0,1,2].map(j=>{const b=a-d/2+d*j/2;return [Math.cos(b)*q,y,Math.sin(b)*q]}).reverse());
      fall(k,rows,{seed:r()})}
    k.mat(GADINIUM,{color:HEM});k.lathe([[0.2,0],[0.12,0.1],[0.09,0.34],[0.17,0.42],[0.1,0.5],[0.001,0.55]],lod?8:16,{y:BOWL-0.05});
    k.mat(WIVER);k.lathe([[0.64,0.93],[0.66,0.99],[0.62,1.01]],S);
  }else k.lathe([[0.5,0.8],[0.3,1.6],[1,BOWL],[0.001,BOWL]],S);
  return k.build();
}
// the fountain's jets, standing on y=0 at the water of the bowl: scale them by the gush. Origin height: JET_Y
export const JET_Y=BOWL+0.1;
export function arispringJets({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed+3),n=lod?5:10;
  const jet=(pts,w)=>{k.mat(WATER,{y:FOAM,color:[0.6,0.7,0.75],seed:r()});k.tube(pts,t=>w*(1-t*0.55),{seg:lod?3:5,caps:false})};
  for(let i=0;i<n;i++){const a=TAU*i/n,c=Math.cos(a),s=Math.sin(a),pts=[];for(let j=0;j<=8;j++){const t=j/8,q=0.16+t*1.55;pts.push([c*q,0.35+3.0*t*(1-t)-0.4*t*t,s*q])}jet(pts,0.04)}
  jet([[0,0.45,0],[0,1.4,0],[0.02,2.2,0],[0,2.55,0]],0.1);
  if(!lod)for(let i=0;i<5;i++){const a=TAU*i/5+0.4;jet([[0,2.4,0],[Math.cos(a)*0.14,2.68,Math.sin(a)*0.14],[Math.cos(a)*0.34,2.35,Math.sin(a)*0.34],[Math.cos(a)*0.48,1.6,Math.sin(a)*0.48],[Math.cos(a)*0.56,0.6,Math.sin(a)*0.56]],0.05)}
  return k.build();
}
// the source pool of the stream: clear water welling up in a ring of mossed boulders
export function spring({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed),R=5,n=lod?14:34;
  for(let i=0;i<n;i++){const a=TAU*(i+r()*0.6)/n;if(Math.abs(a-0.9)<0.34)continue;const q=R*(0.94+r()*0.14),s=0.4+r()*r()*0.9;
    boulder(k,Math.cos(a)*q,0.2+s*0.15,Math.sin(a)*q,s,r()*9,{seg:lod?6:10,rings:lod?4:7});
    if(!lod&&r()<0.5){k.mat(LEAVES,{color:[0.05,0.13,0.025],seed:r(),y:0.02});k.sphere(Math.cos(a)*(q+0.1),0.25+s*0.7,Math.sin(a)*(q+0.1),s*0.55,s*0.25,s*0.55,{seg:8,rings:4,noise:rockNoise(i,0.5)})}}
  k.mat(ROCK,{color:[0.12,0.11,0.08]});k.disc(0,0.04,0,R+0.2,lod?16:36);
  k.mat(WATER,{color:[0.015,0.12,0.12]});k.disc(0,0.42,0,R-0.25,lod?16:40);
  if(lod<2){k.mat(WATER,{y:FOAM,color:[0.6,0.7,0.75]});k.lathe([[0.55,0.425],[0.36,0.5],[0.16,0.62],[0.001,0.66]],12)}
  if(!lod)for(let i=0;i<60;i++){const a=r()*TAU,q=R+0.6+r()*1.4;k.mat(LEAVES,{color:[0.07,0.17,0.03],seed:r()});const x=Math.cos(a)*q,z=Math.sin(a)*q;
    for(let j=0;j<5;j++){const dx=(r()-0.5)*0.5,dz=(r()-0.5)*0.5,h=0.35+r()*0.5;k.tri([x-0.04,0,z],[x+0.04,0,z],[x+dx,h,z+dz]);k.tri([x+0.04,0,z],[x-0.04,0,z],[x+dx,h,z+dz])}}
  return k.build();
}
// The stream leaving the cliff. y 0 is the lake, the lip is at z=0 and height h, the drop goes toward -z. bed: [[z,y],...] from upstream to
// the lip, the ground the water runs over before it falls
export function waterfall({seed=1,lod=0,w=5,h=24,bed=null}={}){
  const k=kit(),r=rng(seed);
  const run=bed||[[9,h],[4,h],[0,h]];
  // the channel, then the drop: a parabola that widens and breaks up
  const rows=run.map(([z,y])=>[-1,-0.5,0,0.5,1].map(s=>[-s*w/2,y+0.12-Math.abs(s)*0.08,z]));
  const T=Math.sqrt(h/4.9),V=4.2,n=lod?8:22;
  const sheet=(off,wk,zk,lag)=>{const R=[];for(let i=0;i<=n;i++){const t=T*i/n,q=i/n,wd=w*wk*(1+q*0.7);
      R.push([-1,-0.55,-0.15,0.2,0.6,1].map((s,j)=>[-s*wd/2+off*q+(lod?0:(valueNoise2(i*0.7+lag,j*2.3,5)-0.5)*0.55*q),Math.max(0.05,h-4.9*t*t)+(i?0:0.1),-V*t*zk-(1-Math.abs(s))*0.45*q-lag*0.12]))}return R};
  fall(k,[...rows,...sheet(0,1,1,0).slice(1)],{seed:r()});
  if(lod<2){fall(k,sheet(0.9,0.45,1.18,2),{seed:r(),two:true});fall(k,sheet(-1.2,0.3,0.86,4),{seed:r(),two:true})}
  // rocks holding the lip, and the broken ones it lands among
  const [zf,yf]=[-V*T,0];
  if(lod<2){
    for(let i=0;i<(lod?8:22);i++){const s=i&1?1:-1,z=run[0][0]-r()*(run[0][0]+2),y=run.reduce((a,p)=>Math.abs(p[0]-z)<Math.abs(a[0]-z)?p:a)[1],q=0.7+r()*1.4;
      boulder(k,s*(w/2+q*0.6+r()*0.6),y+q*0.1-(z<0?2:0),z,q,r()*9,{seg:lod?6:10,rings:lod?4:7,flat:0.85})}
    for(let i=0;i<(lod?5:12);i++){const s=i&1?1:-1,q=1+r()*2.2;boulder(k,s*(w*0.7+q+r()*4),0.1,zf+(r()-0.55)*7,q,r()*9,{seg:lod?6:10,rings:lod?4:7,base:0})}
    for(let i=0;i<(lod?0:6);i++){const s=i&1?1:-1,q=1.2+r()*1.6;boulder(k,s*(w*0.6+q),h-3-r()*7,-1.2-r()*1.5,q,r()*9,{flat:1.2})}
  }
  // the churned pool
  for(const [R,y,c] of [[w*1.5,0.1,0],[w*0.9,0.22,1]]){const S=lod?10:28,pr=[[R,y-0.05],[R*0.66,y+0.12+c*0.15],[R*0.3,y+0.35+c*0.4],[0.001,y+0.5+c*0.6]];
    k.push({x:0,z:zf,scale:[1.25,1,0.85]});k.mat(WATER,{y:FOAM,color:[0.6,0.7,0.75],seed:r()});k.lathe(pr,S);k.pop()}
  return k.build();
}

/* ---------- the mosaic plaza ---------- */
// a plaza floor of cut faddras tiles: a sun at the heart, Kalon and Tomah, an eight-pointed star, waves of the lake round the rim
const TILES={red:[0.55,0.035,0.02],ember:[0.95,0.22,0.03],gold:[0.80,0.50,0.09],cream:[0.66,0.58,0.42],night:[0.035,0.045,0.14],violet:[0.20,0.055,0.34],teal:[0.02,0.19,0.2],brown:[0.20,0.08,0.035],dark:[0.05,0.035,0.035]};
const GLOWS={red:1.5,ember:2.3,gold:1.0,cream:0.12,night:0,violet:1.2,teal:0.45,brown:0.12,dark:0};
function motif(x,z,R){
  const d=Math.hypot(x,z),a=Math.atan2(z,x),wrap=(v,n)=>{const s=TAU/n;return ((v%s)+s*1.5)%s-s/2},q=d/R;
  if(q<0.055)return 'ember';if(q<0.085)return 'gold';
  if(q<0.2){const ray=Math.abs(wrap(a,12))*d;return ray<(0.2-q)*R*0.34?'gold':q>0.185?'cream':'night'}
  if(q<0.225)return 'red';
  // the eight-pointed star: two squares turned against each other
  const sq=t=>Math.max(Math.abs(x*Math.cos(t)+z*Math.sin(t)),Math.abs(z*Math.cos(t)-x*Math.sin(t)))/R,s=Math.min(sq(0),sq(Math.PI/4));
  if(q<0.6){
    // four moons of each in the points: ruby Kalon and crescent Tomah
    for(let i=0;i<8;i++){const t=TAU*(i+0.5)/8,mx=Math.cos(t)*0.45*R,mz=Math.sin(t)*0.45*R,e=Math.hypot(x-mx,z-mz)/R;
      if(e<0.072){if(i&1)return e<0.05?'red':e<0.06?'ember':'gold';return Math.hypot(x-mx*1.04,z-mz*1.04)/R<0.045?'night':e<0.058?'violet':'cream'}}
    if(s<0.385)return s>0.355?'cream':s>0.335?'dark':((Math.floor(d/1.1)+Math.floor((a+Math.PI)/TAU*32))&1?'red':'brown');
    return Math.min(Math.abs(wrap(a,8))*d,9)<0.45?'gold':'night'}
  if(q<0.63)return 'cream';if(q<0.645)return 'dark';
  if(q<0.8){// interlaced circles
    const n=24,t=wrap(a,n)*0.715*R,u=d-0.715*R,e=Math.hypot(t,u),f=Math.hypot(Math.abs(t)-TAU*0.715*R/n,u),rr=0.072*R;
    if(Math.abs(e-rr)<0.26)return 'gold';if(Math.abs(f-rr)<0.26)return 'ember';return e<0.6?'red':e<rr&&f<rr?'violet':'night'}
  if(q<0.815)return 'cream';
  if(q<0.93){const wave=(d-0.87*R)-Math.sin(a*36)*0.75;return wave>0.45?'night':wave>-0.45?'teal':wave>-0.95?'cream':'violet'}
  if(q<0.95)return 'gold';
  return Math.floor((a+Math.PI)/TAU*120)&1?'red':'dark';
}
// (in steps for the city: fifty thousand little tiles)
export function* mosaicSteps({lod=0,r:R=22,seed=1}={}){
  const k=kit(),rand=rng(seed),step=lod===0?0.34:lod===1?0.8:1.8,gap=lod?0:0.022;
  k.mat(STONE,{color:[0.07,0.055,0.045],seed:0.2});for(let i=0,n=lod?0:14;i<n;i++)k.disc(0,0,0,(i+1)*R/n,96,{inner:i*R/n});   // in rings, so that it can be laid over uneven ground
  yield;
  const nr=Math.round(R/step);
  for(let i=0;i<nr;i++){const r0=i*R/nr,r1=(i+1)*R/nr,n=Math.max(6,Math.round(TAU*(r0+r1)/2/step));
    for(let j=0;j<n;j++){const a0=TAU*(j+(i&1)*0.5)/n,a1=a0+TAU/n,rm=(r0+r1)/2,am=(a0+a1)/2,name=motif(Math.cos(am)*rm,Math.sin(am)*rm,R),c=TILES[name];
      k.mat(FADDRAS,{y:-Math.max(0.02,GLOWS[name]),color:tint(c,0.82+rand()*0.36),seed:rand()});
      const g0=gap/Math.max(r0,0.4),g1=gap/r1,p=(rr,a)=>[Math.cos(a)*rr,0.012,Math.sin(a)*rr];
      k.quad(p(r0+gap,a0+g0),p(r0+gap,a1-g0),p(r1-gap,a1-g1),p(r1-gap,a0+g1));if(j%120===119)yield}
    yield}
  // the marble kerb that frames it
  k.mat(MARBLE,{color:[0.62,0.56,0.46],seed:0.5});k.lathe([[R+0.9,0],[R+0.85,0.1],[R+0.05,0.1],[R,0]],lod?48:128);
  return yield* k.buildSteps();
}
export const mosaic=o=>{const it=mosaicSteps(o);for(;;){const s=it.next();if(s.done)return s.value}};

/* ---------- the public square ---------- */
export function statue({seed=1,lod=0}={}){
  const k=kit(),S=lod?10:28,r=rng(seed);
  // three eight-sided steps and a plinth
  k.mat(STONE,{color:[0.46,0.40,0.31],seed:r()});for(let i=0;i<3;i++)k.cyl(0,i*0.3,0,5.4-i*0.9,5.4-i*0.9,0.3,8,{phase:Math.PI/8,smooth:false});
  k.mat(MARBLE,{color:PALEMARBLE,seed:r()});
  k.box(-1.5,0.9,-1.5,1.5,1.3,1.5,{bevel:0.08});k.box(-1.15,1.3,-1.15,1.15,3.6,1.15);k.box(-1.45,3.6,-1.45,1.45,3.95,1.45,{bevel:0.1});
  if(!lod){k.mat(GADINIUM,{color:HEM});for(let i=0;i<4;i++){k.push({yaw:i*Math.PI/2});k.box(-0.75,1.9,-1.175,0.75,3.0,-1.15,{bevel:0.01});k.tube(ring(0.42,0,20).map(p=>[p[0],2.45+p[2],-1.19]),0.035,{seg:5,caps:false});k.sphere(0,2.45,-1.18,0.16,0.16,0.05,{seg:10,rings:6});k.pop()}}
  // the robed figure holding up the sun
  k.mat(MARBLE,{color:[0.72,0.69,0.63]});
  k.lathe([[0.82,3.95],[0.66,4.5],[0.52,5.3],[0.44,5.9],[0.56,6.45],[0.5,6.72],[0.17,6.85]],S,lod?{}:{ribs:11,ribDepth:0.1});
  k.sphere(0,7.12,0,0.27,0.32,0.28,{seg:lod?6:14,rings:lod?4:9});
  if(!lod){k.sphere(0,7.2,0.1,0.31,0.3,0.27,{seg:12,rings:7,noise:rockNoise(2,0.12)});k.sphere(0,6.95,-0.2,0.14,0.2,0.1,{seg:8,rings:5})}
  k.tube([[0.42,6.55,0],[0.72,6.9,-0.1],[0.62,7.55,-0.16],[0.4,7.98,-0.16]],t=>0.17-t*0.08,{seg:lod?4:8});
  k.tube([[-0.42,6.55,0],[-0.72,6.05,-0.15],[-0.6,5.8,-0.5],[-0.3,5.82,-0.62]],t=>0.17-t*0.08,{seg:lod?4:8});
  k.tube([[-0.5,6.6,0.1],[-0.2,6.75,0.42],[0.3,5.4,0.62],[0.2,4.1,0.9]],t=>0.16+t*0.14,{seg:lod?4:8});
  k.mat(GADINIUM,{color:HEM});k.tube(ring(0.44,0,lod?10:24).map(p=>[0.3+p[0],8.4+p[2],-0.16]),0.055,{seg:lod?4:6,caps:false});
  k.sphere(0.3,8.4,-0.16,0.17,0.17,0.17,{seg:lod?6:12,rings:lod?4:8});
  if(!lod){for(let i=0;i<12;i++){const a=TAU*i/12,c=Math.cos(a),s=Math.sin(a);k.tube([[0.3+c*0.48,8.4+s*0.48,-0.16],[0.3+c*(i&1?0.66:0.8),8.4+s*(i&1?0.66:0.8),-0.16]],t=>0.035*(1-t)+0.004,{seg:4})}
    k.tube([[-0.34,5.75,-0.64],[-0.22,5.9,-0.66]],0.11,{seg:10})}
  return k.build();
}
// a tall standard: a stone foot, the pole, a gadinium ball and a long pennant of Kosh
export function flagpole({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed),c=KOSH[(seed%3+3)%3];
  k.mat(MARBLE,{color:PALEMARBLE,seed:r()});k.cyl(0,0,0,0.5,0.42,0.5,8,{smooth:false});k.cyl(0,0.5,0,0.3,0.22,0.35,8,{smooth:false});
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});k.cyl(0,0.85,0,0.08,0.05,7.6,6,{caps:false});k.mat(GADINIUM,{color:HEM});k.sphere(0,8.55,0,0.15,0.15,0.15,{seg:8,rings:5});
  const rows=(y0,y1,col)=>{k.mat(CLOTH,{color:col,seed:r()});k.sheet([y0,y1].map(y=>[0,1,2,3,4,5].map(i=>{const t=i/5;return [0.06+t*2.3,y-t*t*0.55+(8.0-y)*t*0.45,Math.sin(t*7)*0.12*t]})),{wind:u=>u*0.3})};
  rows(8.3,7.65,c);rows(7.65,7.45,HEM);rows(7.45,6.95,c);
  return k.build();
}
// kettle-hens off the lake: round violet birds with a gold crest and a paddle tail, a few pecking about
export function flock({seed=1,lod=0,n=7}={}){
  const k=kit(),r=rng(seed),S=lod?5:8;
  for(let i=0;i<n;i++){const peck=r()<0.45,col=[[0.10,0.05,0.17],[0.06,0.09,0.20],[0.17,0.08,0.13]][r()*3|0];
    k.push({x:(r()-0.5)*3.2,z:(r()-0.5)*3.2,yaw:r()*TAU,scale:0.85+r()*0.35});
    k.mat(PAINT,{color:col,seed:r()});k.sphere(0,0.15,0,0.085,0.085,0.125,{seg:S,rings:S-2});
    const hy=peck?0.09:0.29,hz=peck?-0.19:-0.11;k.tube([[0,0.18,-0.07],[0,(0.19+hy)/2+0.03,(hz-0.08)/2],[0,hy,hz]],t=>0.042-t*0.012,{seg:5});k.sphere(0,hy,hz,0.042,0.042,0.048,{seg:S,rings:4});
    k.mat(PAINT,{color:[0.75,0.42,0.06]});k.tube([[0,hy-0.008,hz-0.035],[0,hy-0.035,hz-0.085]],t=>0.016*(1-t)+0.003,{seg:4});for(const s of [-1,0,1])k.tube([[s*0.01,hy+0.03,hz],[s*0.035,hy+0.095-Math.abs(s)*0.02,hz+0.04]],t=>0.006*(1-t)+0.002,{seg:3,caps:false});
    for(const s of [-1,1])k.tube([[s*0.035,0.1,0.01],[s*0.038,0.004,0]],0.008,{seg:3,caps:false});
    k.mat(PAINT,{color:tint(col,1.9)});k.tri([0,0.17,0.1],[-0.065,0.19,0.23],[0.065,0.19,0.23]);k.tri([0,0.17,0.1],[0.065,0.19,0.23],[-0.065,0.19,0.23]);for(const s of [-1,1])k.sphere(s*0.07,0.165,0.01,0.028,0.055,0.095,{seg:6,rings:4});
    k.pop()}
  return k.build();
}
export function square({seed=1,lod=0,trees=true}={}){
  const k=kit(),r=rng(seed);k.add(statue({seed,lod}));
  if(lod>1)return k.build();
  // four lamp standards, stone planters with trimmed trees, and marble benches round the statue
  for(let i=0;i<4;i++){const a=TAU*i/4+Math.PI/4,x=Math.cos(a)*9,z=Math.sin(a)*9;
    k.mat(MARBLE,{color:PALEMARBLE,seed:r()});k.box(x-0.45,0,z-0.45,x+0.45,0.7,z+0.45,{bevel:0.06});k.column({x,y:0.7,z,h:3.6,r:0.2,order:'tuscan',seg:lod?8:14});
    lamp(k,x,4.75,z,{lod,seed:r()});k.mat(PAINT,{color:IRON});k.box(x-0.02,4.3,z-0.02,x+0.02,4.6,z+0.02)}
  for(let i=0;i<8;i++){const a=TAU*i/8,x=Math.cos(a)*14,z=Math.sin(a)*14;
    if(i&1){k.push({x,z,yaw:-a-Math.PI/2});k.add(bench({seed:seed+i,lod,marble:true}));k.pop()}else{k.push({x,z});k.add(planter({seed:seed+i,lod,tree:trees}));k.pop()}}
  return k.build();
}
const CROWN=[[0.055,0.125,0.028],[0.085,0.16,0.035],[0.035,0.09,0.025]];
export function planter({seed=1,lod=0,tree=true}={}){
  const k=kit(),r=rng(seed);
  k.mat(STONE,{color:[0.48,0.41,0.31],seed:r()});k.box(-0.85,0,-0.85,0.85,0.5,0.85,{bevel:0.06});
  k.mat(MARBLE,{color:[0.68,0.63,0.54]});for(const s of [-1,1]){k.box(-0.95,0.5,s*0.78-0.12,0.95,0.62,s*0.78+0.12);k.box(s*0.78-0.12,0.5,-0.66,s*0.78+0.12,0.62,0.66)}
  k.mat(PAINT,{color:[0.07,0.045,0.025]});k.quad([-0.7,0.56,0.7],[0.7,0.56,0.7],[0.7,0.56,-0.7],[-0.7,0.56,-0.7]);
  if(tree){k.mat(TIMBER,{color:DARKWOOD});k.tube([[0,0.5,0],[0.04,1.2,0.02],[0,1.8,0]],0.07,{seg:5});
    // (in the city the trees are trees.js's, planted into the bare soil: tree false)
    for(const [y,s] of [[2.25,0.75],[2.85,0.55],[3.3,0.32]])strew(k,r,[0,y,0],s,s*0.7,lod?60:220,lod?0.16:0.09,CROWN,LEAVES,{wind:0.04})}
  if(!lod)for(let i=0;i<16;i++){const a=r()*TAU,q=0.3+r()*0.34;k.mat(LEAVES,{color:[0.08,0.18,0.03],seed:r()});k.sphere(Math.cos(a)*q,0.62,Math.sin(a)*q,0.14,0.11,0.14,{seg:6,rings:4});
    k.mat(PAINT,{color:r()<0.5?[0.6,0.05,0.04]:[0.7,0.45,0.6]});k.sphere(Math.cos(a)*q,0.74,Math.sin(a)*q,0.035,0.035,0.035,{seg:4,rings:3})}
  return k.build();
}
// h: its height; both: the vine creeps over either face
export function gardenWall({seed=1,lod=0,w=6,h=1.9,both=false}={}){
  const k=kit(),r=rng(seed);
  k.mat(STONE,{color:[0.46,0.39,0.28],seed:r()});k.box(-w/2,0,-0.22,w/2,h,0.22);k.mat(MARBLE,{color:[0.62,0.57,0.48]});k.box(-w/2-0.06,h,-0.3,w/2+0.06,h+0.12,0.3,{bevel:0.03});
  // tomalt bark: the vine creeping over it
  for(const side of both?[1,-1]:[1]){k.push({yaw:side>0?0:Math.PI});
  for(let i=0;i<(lod?3:7);i++){const x=-w/2+w*(i+r())/(lod?3:7),pts=[[x,0,-0.25]];for(let j=1;j<6;j++)pts.push([clamp(pts[j-1][0]+(r()-0.5)*0.8,-w/2,w/2),j*h*0.216,-0.25-r()*0.03]);
    pts.push([pts[5][0],h+0.16,0]);k.mat(TIMBER,{color:[0.12,0.08,0.05]});if(!lod)k.tube(pts,t=>0.045*(1-t)+0.012,{seg:both?3:4});
    for(let j=1;j<pts.length;j++)for(let q=0;q<(lod?1:both?2:4);q++){k.mat(LEAVES,{color:[0.05,0.12+r()*0.05,0.03],y:0.02,seed:r()});
      strew(k,r,[pts[j][0]+(r()-0.5)*0.5,pts[j][1]+(r()-0.5)*0.35,pts[j][2]-0.04],0.2+r()*0.1,0.16+r()*0.08,lod?6:both?9:16,lod?0.14:0.085,CROWN,LEAVES,{wind:0.02})}}
    k.pop()}
  return k.build();
}
export function bench({seed=1,lod=0,marble=false}={}){
  const k=kit(),r=rng(seed);
  if(marble||r()<0.3){k.mat(MARBLE,{color:PALEMARBLE,seed:r()});k.box(-1,0.42,-0.3,1,0.54,0.3,{bevel:0.03});
    for(const s of [-0.75,0.75]){k.box(s-0.14,0,-0.22,s+0.14,0.42,0.22);if(!lod)k.tube([[s,0.36,-0.26],[s,0.2,-0.3],[s,0.05,-0.24]],0.06,{seg:6})}}
  else{k.mat(TIMBER,{color:WOOD,seed:r()});for(let i=0;i<3;i++)k.box(-0.95,0.44,-0.26+i*0.19,0.95,0.5,-0.1+i*0.19);
    k.box(-0.95,0.62,0.3,0.95,0.78,0.34);k.box(-0.95,0.84,0.33,0.95,0.96,0.37);
    k.mat(TIMBER,{color:DARKWOOD});for(const s of [-0.8,0.8]){k.box(s-0.05,0,-0.24,s+0.05,0.44,-0.16);k.box(s-0.05,0,0.24,s+0.05,0.98,0.34);if(!lod)k.box(s-0.04,0.18,-0.18,s+0.04,0.24,0.26)}}
  return k.build();
}

/* ---------- market and street dressing ---------- */
export function barrel({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed),S=lod?8:16;
  k.mat(TIMBER,{color:tint(WOOD,0.8+r()*0.5),seed:r()});k.lathe([[0.3,0],[0.37,0.25],[0.39,0.47],[0.37,0.7],[0.3,0.94]],S);k.disc(0,0.9,0,0.3,S);
  if(lod<2){k.mat(PAINT,{color:IRON});for(const y of [0.08,0.28,0.66,0.86]){const q=0.31+Math.sin(y/0.94*Math.PI)*0.085;k.lathe([[q,y-0.025],[q+0.014,y],[q,y+0.025]],S)}}
  return k.build();
}
export function crate({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed),s=0.32+r()*0.1,h=s*1.7;
  k.mat(TIMBER,{color:tint([0.34,0.23,0.12],0.75+r()*0.5),seed:r()});k.box(-s,0,-s*0.85,s,h,s*0.85);
  if(!lod){k.mat(TIMBER,{color:DARKWOOD,y:1});const t=0.05;for(const y of [0,h-t])k.box(-s-0.012,y,-s*0.85-0.012,s+0.012,y+t,s*0.85+0.012,{faces:'wens'});
    for(const a of [-1,1])for(const b of [-1,1])k.box(a*s-0.035,0,b*s*0.85-0.035,a*s+0.035,h+0.012,b*s*0.85+0.035);
    for(const b of [-1,1])k.tube([[-s,0.04,b*(s*0.85+0.01)],[s,h-0.04,b*(s*0.85+0.01)]],0.022,{seg:4})}
  return k.build();
}
const FRUIT=[[0.14,0.3,0.03],[0.82,0.32,0.02],[0.24,0.04,0.22],[0.55,0.06,0.03]];
function basket(k,x,y,z,color,r,lod){
  k.mat(TIMBER,{color:[0.36,0.22,0.09],seed:r()});k.lathe([[0.17,0],[0.25,0.18],[0.27,0.2],[0.23,0.2]],lod?6:12,{x,y,z});
  k.mat(PAINT,{color,seed:r()});
  if(lod){k.sphere(x,y+0.17,z,0.22,0.1,0.22,{seg:6,rings:4});return}
  for(let i=0;i<13;i++){const a=i*2.4,q=0.19*Math.sqrt(i/13);k.sphere(x+Math.cos(a)*q,y+0.21+(1-i/13)*0.08,z+Math.sin(a)*q,0.063,0.06,0.063,{seg:6,rings:4})}
}
function sack(k,x,y,z,s,r,lod){k.mat(CLOTH,{color:[0.36,0.27,0.14],seed:r()});k.lathe([[0.001,0],[s*0.9,0.03],[s,s*0.8],[s*0.75,s*1.6],[s*0.3,s*1.95],[s*0.45,s*2.25],[s*0.2,s*2.2]],lod?6:11,{x,y,z})}
function jar(k,x,y,z,h,color,r,lod){k.mat(PAINT,{color,seed:r()});k.lathe([[h*0.16,0],[h*0.34,h*0.3],[h*0.3,h*0.66],[h*0.12,h*0.8],[h*0.12,h*0.94],[h*0.18,h],[h*0.11,h]],lod?6:12,{x,y,z})}
export function goods({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed);
  for(let i=0;i<3;i++)basket(k,-0.6+i*0.55,0,-0.1+r()*0.15,FRUIT[(r()*4)|0],r,lod);
  sack(k,0.95,0,0.1,0.26,r,lod);sack(k,0.62,0,0.45,0.22,r,lod);
  jar(k,-1.05,0,0.2,0.75,[0.38,0.13,0.05],r,lod);jar(k,-0.75,0,0.48,0.55,[0.30,0.10,0.05],r,lod);jar(k,0,0,0.45,0.62,[0.42,0.22,0.08],r,lod);
  return k.build();
}
// trade: what a market deals in (town.js); without one the seed picks among the five old kinds of goods
const AWNINGS={veg:[[0.10,0.22,0.06],[0.55,0.33,0.06]],fish:[[0.04,0.12,0.30],[0.55,0.56,0.52]],cloth:[[0.55,0.03,0.22],[0.02,0.28,0.30]],books:[[0.04,0.20,0.08],[0.06,0.10,0.42]],jewels:[[0.22,0.02,0.26],[0.62,0.46,0.10]],
  arms:[[0.40,0.02,0.015],[0.06,0.045,0.04]],tools:[[0.14,0.11,0.09],[0.42,0.15,0.03]],rope:[[0.45,0.36,0.20],[0.28,0.07,0.035]],secondhand:[[0.22,0.17,0.10],[0.12,0.15,0.11]],flowers:[[0.68,0.24,0.30],[0.22,0.38,0.12]],food:[[0.55,0.18,0.03],[0.62,0.48,0.14]]};
export const STALL_TRADES=Object.keys(AWNINGS);
function wares(k,trade,top,r,lod){
  const along=(n,f)=>{for(let i=0;i<n;i++)f(-1.02+i*2.04/(n-1||1),i)},pick=A=>A[r()*A.length|0];
  if(trade==='veg'){along(lod?3:4,(x,i)=>{basket(k,x,top,-0.34,[[0.14,0.3,0.03],[0.75,0.28,0.02],[0.6,0.45,0.08],[0.55,0.04,0.03]][i%4],r,lod)});for(let i=0;i<(lod?4:11);i++){k.mat(PAINT,{color:[0.55,0.28,0.08],seed:r()});k.sphere(-0.9+i%6*0.34,top+0.08+(i>5?0.11:0),0.04,0.15,0.09,0.11,{seg:8,rings:5})}}
  else if(trade==='cloth'){for(let i=0;i<8;i++){k.mat(CLOTH,{color:[[0.55,0.03,0.22],[0.02,0.28,0.30],[0.66,0.45,0.05],[0.05,0.09,0.40],[0.45,0.04,0.03],[0.12,0.30,0.08],[0.30,0.05,0.34],[0.62,0.56,0.42]][i],seed:r()});const x=-1.05+(i%5)*0.5+(i>4?0.25:0),y=top+(i>4?0.18:0);k.tube([[x,y+0.1,-0.68],[x,y+0.1,0.14]],0.105,{seg:lod?6:10})}
    along(5,(x,i)=>{k.mat(CLOTH,{color:[[0.55,0.03,0.22],[0.66,0.45,0.05],[0.02,0.28,0.30],[0.05,0.09,0.40],[0.45,0.04,0.03]][i],seed:r()});k.sheet([[[x-0.18,2.3,0.55],[x+0.18,2.3,0.55]],[[x-0.2,1.7,0.6],[x+0.2,1.7,0.6]],[[x-0.17,1.15+r()*0.2,0.57],[x+0.17,1.1+r()*0.2,0.57]]],{wind:(u,v)=>v*0.05})})}
  else if(trade==='books'){for(let i=0;i<(lod?8:22);i++){const x=-1.05+(i%8)*0.3,z=-0.5+(i>7?0.3:0)+(i>15?-0.15:0),y=top+(i>15?0.14:0);k.mat(PAINT,{color:pick([[0.20,0.03,0.02],[0.03,0.12,0.06],[0.04,0.06,0.22],[0.30,0.18,0.06]]),seed:r()});k.box(x-0.11,y,z-0.09,x+0.1,y+0.06+r()*0.08,z+0.1)}
    along(3,x=>{k.mat(GADINIUM,{color:HEM});k.cyl(x+0.15,top+0.14,-0.05,0.02,0.02,0.2,6);k.mat(GLASS,{color:[0.3,0.45,0.55]});k.sphere(x+0.15,top+0.42,-0.05,0.09,0.09,0.03,{seg:10,rings:6});k.mat(PAINT,{color:[0.02,0.02,0.06]});k.lathe([[0.05,0],[0.08,0.06],[0.03,0.12],[0.04,0.15]],8,{x:x-0.2,y:top,z:0.12})})}
  else if(trade==='jewels'){k.mat(CLOTH,{color:[0.10,0.012,0.10]});k.box(-1.15,top,-0.62,0.3,top+0.05,0.12);for(let i=0;i<(lod?6:18);i++){k.mat(i%3===2?WIVER:GADINIUM,{color:i%3===2?[0.35,0.5,0.75]:HEM});const x=-1.0+(i%6)*0.23,z=-0.48+(i/6|0)*0.24;k.sphere(x,top+0.08,z,0.06,0.025+(i&1)*0.03,0.06,{seg:7,rings:4})}
    for(let i=0;i<5;i++)jar(k,0.5+(i%3)*0.3,top,-0.45+(i>2?0.34:0),0.36+r()*0.14,[[0.10,0.015,0.03],[0.02,0.07,0.04],[0.35,0.20,0.05]][i%3],r,lod)}
  else if(trade==='arms'){for(let i=0;i<5;i++){const x=-1+i*0.42;k.mat(PAINT,{color:[0.30,0.31,0.34]});k.box(x-0.035,top+0.01,-0.66,x+0.035,top+0.05,0.0);k.mat(GADINIUM,{color:HEM});k.box(x-0.12,top+0.01,0,x+0.12,top+0.06,0.05);k.mat(TIMBER,{color:DARKWOOD});k.box(x-0.03,top+0.01,0.05,x+0.03,top+0.05,0.24)}
    for(const [x,c] of [[-0.8,KOSH[0]],[0,KOSH[1]],[0.8,KOSH[0]]]){k.mat(PAINT,{color:c});k.sphere(x,0.5,-0.82,0.3,0.34,0.05,{seg:10,rings:6});k.mat(GADINIUM,{color:HEM});k.sphere(x,0.5,-0.87,0.08,0.09,0.04,{seg:8,rings:5})}
    for(const x of [-0.55,0.55])helmet(k,x,top,0.1,1.15)}
  else if(trade==='tools'){for(let i=0;i<7;i++)jar(k,-1.05+i*0.35,top,i&1?-0.05:-0.45,0.22+r()*0.2,[[0.36,0.13,0.05],[0.25,0.09,0.04],[0.45,0.26,0.12]][i%3],r,lod);
    for(let i=0;i<6;i++){const x=-1+i*0.4;k.mat(PAINT,{color:IRON});k.tube([[x,2.4,0.58],[x,2.02-r()*0.2,0.58]],0.012,{seg:4});if(i&1)k.sphere(x,1.9,0.58,0.16,0.13,0.16,{seg:9,rings:6});else k.box(x-0.09,1.82,0.55,x+0.09,1.95,0.61)}}
  else if(trade==='rope'){for(let i=0;i<4;i++)coil(k,-0.9+i*0.6,top,-0.28,0.2+r()*0.05,3+(r()*3|0),r);for(let i=0;i<3;i++){k.mat(CLOTH,{color:[0.55,0.48,0.32],seed:r()});k.tube([[-0.7+i*0.7,top+0.1,0.05],[-0.2+i*0.7,top+0.1,0.1]],0.09,{seg:7})}}
  else if(trade==='secondhand'){for(let i=0;i<(lod?7:16);i++){const x=-1.05+r()*2.1,z=-0.55+r()*0.65,c=pick([[0.20,0.12,0.06],[0.10,0.14,0.14],[0.28,0.08,0.05],[0.3,0.27,0.2]]);
      if(i%4===0)jar(k,x,top,z,0.2+r()*0.3,c,r,lod);else if(i%4===1){k.mat(PAINT,{color:c,seed:r()});k.box(x-0.12,top,z-0.08,x+0.12,top+0.05+r()*0.2,z+0.08)}else if(i%4===2){k.mat(CLOTH,{color:c,seed:r()});k.sphere(x,top+0.06,z,0.2,0.09,0.16,{seg:7,rings:4})}else{k.mat(PAINT,{color:IRON});k.sphere(x,top+0.12,z,0.13,0.11,0.13,{seg:8,rings:5})}}}
  else if(trade==='flowers'){for(let i=0;i<7;i++)bunch(k,-1.05+i*0.35,top+(i&1?0.14:0),i&1?0.05:-0.4,r,lod);for(const x of [-0.8,0.1,0.9])basket(k,x,0.04,-0.95,[[0.75,0.28,0.02],[0.24,0.04,0.22],[0.55,0.06,0.03]][r()*3|0],r,lod)}
  else if(trade==='food'){k.mat(STONE,{color:[0.25,0.2,0.16]});k.box(-1.1,top,-0.55,-0.2,top+0.22,0.1);k.mat(FADDRAS,{color:[1,0.3,0.07]});k.box(-1.0,top+0.22,-0.45,-0.3,top+0.25,0.0);for(let i=0;i<5;i++){k.mat(PAINT,{color:[0.35,0.13,0.035],seed:r()});k.tube([[-0.95+i*0.15,top+0.32,-0.5],[-0.95+i*0.15,top+0.32,0.05]],0.04,{seg:6})}
    for(let i=0;i<8;i++){k.mat(PAINT,{color:[0.55,0.30,0.09],seed:r()});k.sphere(0.15+(i%4)*0.27,top+0.08+(i>3?0.12:0),-0.3,0.13,0.085,0.12,{seg:8,rings:5})}jar(k,0.9,top,0.05,0.4,[0.3,0.12,0.05],r,lod)}
}
function coil(k,x,y,z,R,n,r){k.mat(CLOTH,{color:[0.42,0.30,0.14],seed:r()});for(let i=0;i<n;i++)k.tube(ring(R-i*0.012,y+0.04+i*0.07,12,x,z),0.042,{seg:5,caps:false})}
const PETALS=[[0.65,0.03,0.05],[0.8,0.35,0.5],[0.85,0.6,0.05],[0.75,0.72,0.66],[0.34,0.05,0.5],[0.85,0.25,0.02]];
function bunch(k,x,y,z,r,lod){const c=PETALS[r()*PETALS.length|0];jar(k,x,y,z,0.24,[0.3,0.14,0.07],r,1);k.mat(PAINT,{color:[0.05,0.16,0.03]});k.sphere(x,y+0.3,z,0.15,0.09,0.15,{seg:7,rings:4});k.mat(PAINT,{color:c,seed:r()});for(let i=0;i<(lod?4:11);i++){const a=i*2.4,q=0.15*Math.sqrt(i/11);k.sphere(x+Math.cos(a)*q,y+0.38+(1-i/11)*0.08,z+Math.sin(a)*q,0.05,0.045,0.05,{seg:5,rings:3})}}
// the tarpaulin drawn over a stall's counter for the night (places.js shows it after dark, and the goods' place is hidden by it)
export function stallCover({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed);k.mat(CLOTH,{color:[[0.20,0.15,0.09],[0.13,0.14,0.15],[0.24,0.11,0.06]][seed%3],seed:r()});
  const xs=[-1.38,-0.9,-0.3,0.3,0.9,1.38],row=(y,z,w=0)=>xs.map((x,i)=>[x,y+(i&1?w:-w)*r(),z]);
  k.sheet([row(0.25,-0.86,0.08),row(0.98,-0.8),row(1.5,-0.55,0.1),row(1.56,0.05,0.12),row(1.0,0.34),row(0.55,0.4,0.08)]);
  k.mat(TIMBER,{color:[0.3,0.22,0.1]});for(const x of [-0.8,0.8])k.tube([[x,0.3,-0.89],[x,1.02,-0.83],[x,1.58,-0.5],[x,1.6,0.05],[x,1.0,0.37]],0.014,{seg:3});
  return k.build();
}
// The cover pulled over its stall from the back, k 0 (folded behind the counter) to 1 (tied down in front). out, rest: positions, already where the
// stall p {x,y,z,yaw} stands, of n vertices from `from`; rest as stallCover made them.
const PULL=[[0.55,0.40],[1.0,0.34],[1.56,0.05],[1.5,-0.55],[0.98,-0.80],[0.25,-0.86]],PULLED=PULL.reduce((s,q,i)=>i?[...s,s[i-1]+Math.hypot(q[0]-PULL[i-1][0],q[1]-PULL[i-1][1])]:[0],[]);
export function drawCover(out,rest,from,n,p,k){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),end=k*PULLED[5];let ei=0;while(ei<4&&PULLED[ei+1]<end)ei++;
  const f=(end-PULLED[ei])/(PULLED[ei+1]-PULLED[ei]),ey=PULL[ei][0]+(PULL[ei+1][0]-PULL[ei][0])*f,ez=PULL[ei][1]+(PULL[ei+1][1]-PULL[ei][1])*f;
  for(let i=from*3;i<(from+n)*3;i+=3){
    const y=rest[i+1]-p.y,z=(rest[i]-p.x)*s+(rest[i+2]-p.z)*c;let best=1e9,at=0,by=0,bz=0;
    for(let j=0;j<5;j++){const a=PULL[j],b=PULL[j+1],dy=b[0]-a[0],dz=b[1]-a[1],t=clamp(((y-a[0])*dy+(z-a[1])*dz)/(dy*dy+dz*dz),0,1),qy=a[0]+dy*t,qz=a[1]+dz*t,d=(y-qy)**2+(z-qz)**2;
      if(d<best){best=d;at=PULLED[j]+t*(PULLED[j+1]-PULLED[j]);by=qy;bz=qz}}
    // what is not yet pulled over lies in the fold at the leading edge
    const far=at>end,my=far?ey-by:0,mz=far?ez-bz:0;out[i]=rest[i]+mz*s;out[i+1]=rest[i+1]+my;out[i+2]=rest[i+2]+mz*c}
}
export function stall({seed=1,lod=0,trade=null}={}){
  const k=kit(),r=rng(seed),kind=(seed%5+5)%5,A=AWNINGS[trade],faded=c=>{const m=(c[0]+c[1]+c[2])/3;return c.map(v=>(v+(m-v)*0.24)*0.86+0.018)},
    stripe=faded(A?A[seed&1]:[KOSH[0],KOSH[1],KOSH[2],[0.05,0.2,0.14],[0.32,0.05,0.2]][(seed*3+1)%5]),pale=faded(A?A[1-(seed&1)]:[0.66,0.56,0.38]),tent=!(seed&1);
  k.mat(TIMBER,{color:tint(WOOD,1.25),seed:r()});
  // rough poles, none quite like the next
  for(const x of [-1.25,1.25]){k.tube([[x,0,-0.58],[x+0.02,1.1,-0.57],[x,tent?2.3:2.16,-0.58]],0.045,{seg:lod?4:6});k.tube([[x,0,0.66],[x-0.03,1.3,0.67],[x,tent?2.36:2.62,0.66]],0.045,{seg:lod?4:6})}
  if(tent)k.tube([[-1.5,2.8,0.04],[0,2.76,0.04],[1.5,2.8,0.04]],0.04,{seg:lod?4:6});
  // counter: a plank top on boards of several trees, with a cloth hung in front
  for(let i=0;i<4;i++){k.mat(TIMBER,{color:tint([0.36,0.25,0.14],0.8+r()*0.4),seed:r()});k.box(-1.32+r()*0.05,0.87,-0.72+i*0.25,1.32-r()*0.05,0.925+r()*0.012,-0.48+i*0.25,{faces:'wentb'})}
  for(let i=0,x=-1.22;x<1.2;i++){const w=Math.min(1.22-x,0.2+r()*0.12);k.mat(TIMBER,{color:tint([0.27,0.18,0.10],0.65+r()*0.7),seed:r()});k.box(x+0.006,0.06+r()*0.05,0.18,x+w-0.006,0.86,0.225,{faces:'wensb'});x+=w}
  k.mat(TIMBER,{color:WOOD,seed:r()});for(const x of [-1.2,1.2])k.box(x-0.03,0.05,-0.6,x+0.03,0.86,0.2);k.box(-1.25,0.3,0.3,1.25,0.35,0.66);
  k.mat(CLOTH,{color:tint(stripe,0.8),seed:r()});k.sheet([0,1,2].map(i=>Array.from({length:14},(_,j)=>{const x=-1.28+2.56*j/13;return [x,0.9-i*0.3+(i===2?Math.sin(j*2.3)*0.03:0),-0.735-(i?Math.sin(j*1.9)*0.02*i:0)]})),{double:false,wind:(u,v)=>v*0.015});
  k.mat(CLOTH,{color:pale,seed:r()});k.sheet([[[-1.29,0.935,-0.5],[0,0.94,-0.5],[1.29,0.935,-0.5]],[[-1.3,0.935,-0.745],[0,0.94,-0.745],[1.3,0.935,-0.745]],[[-1.3,0.79,-0.76],[0,0.74,-0.765],[1.3,0.8,-0.76]]],{double:false});
  if(tent){   // a cloth thrown over a ridge pole, let down farther at the front, patched where it wore through
    const X=[-1.52,-0.76,0,0.76,1.52],top=v=>v<0.5?[2.24+v*2*0.6-Math.sin(v*TAU)*0.07,-1.0+v*2*1.04]:[2.84-(v-0.5)*2*0.46-Math.sin((v-0.5)*TAU)*0.05,0.04+(v-0.5)*2*0.9];
    const P=(x,v,up=0)=>{const [y,z]=top(v);return [x,y+up-(1-Math.abs(x)/1.52)*0.05+(x%1.5?0:0.02),z]},rows=(lod?[0,0.5,1]:[0,0.17,0.34,0.5,0.67,0.84,1]);
    k.mat(CLOTH,{color:stripe,seed:r()});k.sheet(rows.map(v=>X.map(x=>P(x,v))),{wind:(u,v)=>Math.sin(v*TAU)**2*0.018+0.004});
    if(!lod){k.mat(CLOTH,{color:pale,seed:r()});k.sheet([0.12,0.24,0.36].map(v=>[0.35,0.7,1.05].map(x=>P(x,v,0.012))),{wind:(u,v)=>0.012})}
    for(const [v,s] of [[0,-0.02],[1,0.02]]){k.mat(CLOTH,{color:pale,seed:r()});const n=lod?6:12;for(let i=0;i<n;i++){const x0=-1.52+3.04*i/n,x1=-1.52+3.04*(i+1)/n,a=P(x0,v),b=P(x1,v);k.sheet([[a,[(x0+x1)/2,(a[1]+b[1])/2,a[2]],b],[[x0,a[1]-0.12,a[2]+s],[(x0+x1)/2,a[1]-0.2,a[2]+s],[x1,b[1]-0.12,b[2]+s]]],{wind:(u,v)=>v*0.03})}}
    k.mat(TIMBER,{color:[0.3,0.24,0.14]});for(const x of [-1.5,1.5])k.tube([[x,2.26,-0.98],[x*0.84,2.3,-0.58]],0.012,{seg:3});
  }else{
  // the striped awning, sagging between its poles, with a scalloped edge
  const n=lod?6:10;
  for(let s=0;s<n;s++){const x0=-1.5+3*s/n,x1=-1.5+3*(s+1)/n,c=s&1?pale:stripe,P=(x,v)=>[x,2.66-0.52*v-Math.sin(v*Math.PI)*0.08-(Math.abs(x)<1.2?Math.sin((x+1.25)/2.5*Math.PI)*0.04:0),0.82-1.74*v];
    k.mat(CLOTH,{color:tint(c,0.9+r()*0.2),seed:r()});const rows=(lod?[0,0.5,1]:[0,0.25,0.5,0.75,1]).map(v=>[P(x0,v),P((x0+x1)/2,v),P(x1,v)]);k.sheet(rows,{wind:(u,v)=>Math.sin(v*Math.PI)*0.02+v*0.008});
    const a=P(x0,1),b=P(x1,1),m=[(x0+x1)/2,a[1]-0.24,a[2]-0.02];k.sheet([[a,[m[0],a[1],a[2]],b],[[x0,a[1]-0.13,a[2]-0.01],m,[x1,a[1]-0.13,a[2]-0.01]]],{wind:(u,v)=>v*0.035})}}
  // stock behind and beside the counter: what is not on show yet
  if(!lod&&trade){
    const box=(x,y,z,s,c=[0.36,0.25,0.13])=>{k.mat(TIMBER,{color:tint(c,0.75+r()*0.5),seed:r()});k.box(x-s,y,z-s*0.8,x+s,y+s*1.1,z+s*0.8,{faces:'wenst'});k.mat(TIMBER,{color:DARKWOOD});for(const b of [-1,1])k.box(x-s-0.01,y+s*0.42,z+b*s*0.8-0.012,x+s+0.01,y+s*0.58,z+b*s*0.8+0.012)};
    if(trade==='veg'||trade==='food'||trade==='flowers'){box(-1.66,0,0.05,0.27);box(-1.62,0.3,0.03,0.23);basket(k,-1.62,0.56,0.02,FRUIT[(r()*4)|0],r,0);box(1.0,0.36,0.48,0.2);basket(k,-0.55,0.35,0.48,[0.6,0.42,0.08],r,1);basket(k,0.1,0.35,0.48,FRUIT[(r()*4)|0],r,1)}
    else if(trade==='fish'){for(const [x,z,s] of [[-1.68,-0.1,0.3],[-1.62,0.5,0.24]]){k.mat(TIMBER,{color:[0.26,0.19,0.12],seed:r()});k.lathe([[s*0.8,0],[s,s*1.5],[s*0.92,s*1.5],[s*0.9,s*1.3]],10,{x,z});k.mat(PAINT,{color:[0.12,0.17,0.19]});k.disc(x,s*1.32,z,s*0.92,10);for(let i=0;i<6;i++){k.mat(WIVER,{color:[0.35,0.42,0.48],seed:r()});const a=i*2.4;k.sphere(x+Math.cos(a)*s*0.45,s*1.4,z+Math.sin(a)*s*0.45,0.045,0.035,0.13,{seg:5,rings:3})}}
      k.mat(TIMBER,{color:[0.3,0.24,0.14]});k.tube([[-1.24,2.06,-0.6],[0,1.99,-0.62],[1.24,2.06,-0.6]],0.01,{seg:3});for(let i=0;i<8;i++){const x=-1.05+i*0.3;k.mat(WIVER,{color:[0.42,0.36,0.27],seed:r()});k.sphere(x,1.84,-0.62,0.05,0.16,0.03,{seg:5,rings:4});k.tri([x,1.72,-0.62],[x-0.05,1.6,-0.62],[x+0.05,1.6,-0.62]);k.tri([x,1.72,-0.62],[x+0.05,1.6,-0.62],[x-0.05,1.6,-0.62])}}
    else if(trade==='cloth'||trade==='rope'||trade==='secondhand'){sack(k,-1.62,0,0.1,0.25,r,0);sack(k,-1.55,0,0.55,0.2,r,0);box(0.9,0.36,0.48,0.22);if(trade==='rope')coil(k,1.66,0,0.1,0.3,5,r)}
    else{box(-1.64,0,0.1,0.26);box(-1.6,0.3,0.12,0.2);box(0.7,0.36,0.48,0.2)}
    // strings of the season's goods under the beam
    if(trade==='veg'||trade==='food')for(let i=0;i<6;i++){const x=-1+i*0.4,y=tent?2.2:2.06;k.mat(TIMBER,{color:[0.3,0.24,0.14]});k.tube([[x,y+0.12,-0.6],[x,y-0.36,-0.6]],0.008,{seg:3});k.mat(PAINT,{color:trade==='food'?[0.30,0.09,0.045]:[[0.62,0.56,0.44],[0.55,0.06,0.03],[0.5,0.3,0.1]][i%3],seed:r()});for(let j=0;j<(trade==='food'?2:5);j++)k.sphere(x+(j&1?0.03:-0.03),y-j*(trade==='food'?0.17:0.075),-0.6,trade==='food'?0.05:0.045,trade==='food'?0.1:0.042,0.045,{seg:5,rings:4})}
  }
  // the goods
  const top=0.93;
  if(trade&&trade!=='fish')wares(k,trade,top,r,lod);
  else if(kind===0&&!trade){for(let i=0;i<4;i++)basket(k,-0.95+i*0.62,top,-0.28,FRUIT[(i+seed)%4],r,lod)}
  else if(kind===1||trade==='fish'){k.mat(TIMBER,{color:[0.3,0.2,0.1]});k.box(-1.15,top,-0.66,1.15,top+0.07,0.1);   // fish on trays
    for(let i=0;i<(lod?5:14);i++){const x=-0.95+(i%7)*0.31,z=i<7?-0.44:-0.1;k.mat(WIVER,{color:[0.35,0.42,0.48],seed:r()});k.sphere(x,top+0.11,z,0.05,0.04,0.17,{seg:6,rings:4});k.tri([x,top+0.11,z+0.14],[x-0.07,top+0.1,z+0.26],[x+0.07,top+0.1,z+0.26]);k.tri([x,top+0.11,z+0.14],[x+0.07,top+0.1,z+0.26],[x-0.07,top+0.1,z+0.26])}}
  else if(kind===2){for(let i=0;i<9;i++){const x=-1+(i%5)*0.5+(i>4?0.25:0),y=top+(i>4?0.17:0);k.mat(CLOTH,{color:[KOSH[0],KOSH[1],KOSH[2],[0.05,0.22,0.16],[0.3,0.1,0.34],[0.6,0.5,0.34]][(i+seed)%6],seed:r()});   // bolts of cloth
      k.tube([[x,y+0.09,-0.66],[x,y+0.09,0.12]],0.095,{seg:lod?6:10})}}
  else if(kind===3){for(let i=0;i<8;i++)jar(k,-1+(i%4)*0.62+(i>3?0.2:0),top,i>3?0.02:-0.42,0.28+r()*0.3,[[0.38,0.13,0.05],[0.06,0.2,0.24],[0.5,0.32,0.1],[0.2,0.07,0.05]][(r()*4)|0],r,lod)}
  else{for(let i=0;i<(lod?5:16);i++){k.mat(PAINT,{color:[0.55,0.28,0.08],seed:r()});k.sphere(-1+(i%8)*0.29,top+0.09+(i>7?0.09:0),-0.4+(i>7?0.14:0)+r()*0.06,0.13,0.08,0.11,{seg:8,rings:5})}   // bread
    basket(k,0.8,top,-0.05,[0.55,0.3,0.1],r,1)}
  if(!lod&&(!trade||trade==='veg')){sack(k,-1.45,0,-0.3,0.2,r,0);basket(k,1.48,0,-0.45,FRUIT[(seed+1)%4],r,0);
    for(let i=0;i<5;i++){const x=-0.9+i*0.45;k.mat(TIMBER,{color:[0.25,0.18,0.08]});k.tube([[x,2.45,0.45],[x,2.22-r()*0.2,0.45]],0.008,{seg:3});k.mat(PAINT,{color:FRUIT[(r()*4)|0]});k.sphere(x,2.14-r()*0.2,0.45,0.08,0.1,0.08,{seg:6,rings:5})}}
  return k.build();
}
// a spoked wheel standing in the y-z plane at (x,y,z)
function wheel(k,x,y,z,R,lod){
  const at=(a,q,dx=0)=>[x+dx,y+Math.sin(a)*q,z+Math.cos(a)*q],S=lod?10:22;
  k.mat(TIMBER,{color:DARKWOOD});k.tube(Array.from({length:S+1},(_,i)=>at(TAU*i/S,R-0.05)),0.055,{seg:lod?4:6,caps:false});
  k.mat(PAINT,{color:IRON});if(!lod)k.tube(Array.from({length:S+1},(_,i)=>at(TAU*i/S,R)),0.018,{seg:4,caps:false});
  k.mat(TIMBER,{color:WOOD});for(let i=0;i<(lod?4:10);i++){const a=TAU*i/(lod?4:10);k.tube([at(a,0.08),at(a,R-0.07)],0.028,{seg:4,caps:false})}
  k.mat(TIMBER,{color:DARKWOOD});k.tube([[x-0.11,y,z],[x+0.11,y,z]],0.11,{seg:8});
}
// wheels:false leaves them off, for whoever turns them (cartWheels; its axle is CART_AXLE: height, along); box: a plank to drive from, legs down
export const CART_AXLE=[0.72,0.15];
export function cartWheels({lod=0}={}){const k=kit();for(const s of [-1,1])wheel(k,s*0.82,CART_AXLE[0],CART_AXLE[1],CART_AXLE[0],lod);return k.build()}
export function cart({seed=1,lod=0,load=null,wheels=true,box=false}={}){
  const k=kit(),r=rng(seed),R=0.72,kind=load??(seed%4+4)%4;
  if(wheels)for(const s of [-1,1])wheel(k,s*0.82,R,0.15,R,lod);
  if(box){k.mat(TIMBER,{color:WOOD,seed:0.4});k.box(-0.66,1.31,-1.02,0.66,1.37,-0.66);k.box(-0.5,0.80,-1.42,0.5,0.85,-1.16);for(const s of [-1,1])k.box(s*0.46-0.03,0.80,-1.42,s*0.46+0.03,0.90,-0.95)}
  k.mat(TIMBER,{color:WOOD,seed:r()});k.box(-0.68,0.8,-0.95,0.68,0.9,1.15);
  for(const s of [-1,1]){k.box(s*0.68-0.03,0.9,-0.95,s*0.68+0.03,1.02,1.15);k.box(s*0.68-0.03,1.14,-0.95,s*0.68+0.03,1.3,1.15);for(const z of [-0.9,0.1,1.1])k.box(s*0.68-0.045,0.9,z-0.045,s*0.68+0.045,1.34,z+0.045)}
  k.box(-0.68,0.9,-0.98,0.68,1.3,-0.92);k.box(-0.68,0.9,1.12,0.68,1.15,1.18);
  k.mat(TIMBER,{color:DARKWOOD});k.tube([[-0.82,R,0.15],[0.82,R,0.15]],0.055,{seg:6});
  // shafts reaching forward and wide enough for a bruskav, resting on a prop
  for(const s of [-1,1])k.tube([[s*0.55,0.84,0.3],[s*0.62,0.9,-1.0],[s*0.7,1.12,-2.3],[s*0.66,1.16,-3.2]],t=>0.065-t*0.02,{seg:lod?4:6});
  k.tube([[-0.7,1.14,-2.55],[0.7,1.14,-2.55]],0.035,{seg:5});if(!box)k.tube([[0,0.84,-0.8],[0,0.02,-1.3]],0.04,{seg:5});
  if(kind===0){for(let i=0;i<4;i++)sack(k,-0.28+(i&1)*0.56,0.9,-0.4+(i>>1)*0.7,0.3,r,lod)}
  else if(kind===1){for(let i=0;i<3;i++){k.push({x:(i&1?0.2:-0.22),y:0.9,z:-0.5+i*0.62});k.add(barrel({seed:seed+i,lod}));k.pop()}}
  else if(kind===2){for(let i=0;i<9;i++)basket(k,-0.4+(i%3)*0.4,0.9,-0.6+(i/3|0)*0.66,FRUIT[(i/3|0)%4],r,lod)}
  return k.build();
}
// The village's cart: a carter's cart built long, for people. A plank bench down each side with a rail behind it, a board to drive from, straw
// and a few sacks under the seats, two lanterns on stalks at the back. Its wheels are turned by whoever draws it (carriage-view.js)
const STRAW=[0.42,0.30,0.11];
export const WAIN_WHEEL=[1.0,0.86,0.42],WAIN={floor:0.98,bench:1.4,half:0.86,front:-0.92,back:1.9};
export function villageCart({seed=1,lod=0,wheels=true}={}){
  const k=kit(),r=rng(seed),{floor:F,bench:B,half:X,front:z0,back:z1}=WAIN,[wx,R,wz]=WAIN_WHEEL;
  if(wheels)for(const s of [-1,1])wheel(k,s*wx,R,wz,R,lod);
  k.mat(TIMBER,{color:DARKWOOD});k.tube([[-wx,R,wz],[wx,R,wz]],0.06,{seg:6});for(const s of [-1,1])k.box(s*0.5-0.05,F-0.2,z0,s*0.5+0.05,F-0.07,z1);
  // the bed, plank by plank
  const n=lod?1:6;for(let i=0;i<n;i++){const a=-X+i*2*X/n;k.mat(TIMBER,{color:tint(WOOD,0.8+r()*0.4),seed:r()});k.box(a+0.004,F-0.07,z0,a+2*X/n-0.004,F,z1)}
  for(const s of [-1,1]){const out=s*X;
    // stakes, the rails between them and the woven side below
    k.mat(TIMBER,{color:DARKWOOD,seed:r()});const m=lod?2:5;for(let i=0;i<m;i++){const z=lerp(z0+0.05,z1-0.05,i/(m-1));k.tube([[out,F-0.12,z],[out+s*0.16,F+0.98,z]],0.032,{seg:lod?4:5})}
    k.mat(TIMBER,{color:WOOD,seed:r()});for(const [y,w] of [[F+0.95,0.05],[F+0.72,0.03]])k.tube([[out+s*0.155*(y-F),y,z0-0.06],[out+s*0.155*(y-F)+s*0.015,y-0.012,(z0+z1)/2],[out+s*0.155*(y-F),y,z1+0.06]],w*0.8,{seg:lod?4:6});
    k.mat(TIMBER,{color:STRAW,seed:r()});k.box(out-0.012,F,z0,out+s*0.05+0.012,F+0.36,z1);
    if(!lod){k.mat(TIMBER,{color:tint(STRAW,0.6),seed:r()});for(let i=0;i<17;i++){const z=lerp(z0+0.08,z1-0.08,i/16);k.box(out+s*0.03-0.026,F,z-0.018,out+s*0.03+0.026,F+0.37,z+0.018)}}
    // the bench, a strip of wool laid along it
    k.mat(TIMBER,{color:tint(WOOD,1.15),seed:r()});k.box(s>0?X-0.44:-X,B-0.05,z0+0.1,s>0?X:-X+0.44,B,z1-0.06,{bevel:lod?0:0.012});k.mat(CLOTH,{color:s>0?[0.30,0.07,0.04]:[0.07,0.13,0.22],seed:r()});k.box(s>0?X-0.42:-X+0.06,B,z0+0.2,s>0?X-0.06:-X+0.42,B+0.022,z1-0.2);
    k.mat(TIMBER,{color:DARKWOOD,seed:r()});for(const z of [z0+0.2,(z0+z1)/2,z1-0.2])k.box(s*(X-0.36)-0.035,F,z-0.035,s*(X-0.36)+0.035,B-0.05,z+0.035)}
  // the step up at the back between two short boards
  k.mat(TIMBER,{color:WOOD,seed:r()});for(const s of [-1,1])k.box(s*0.62-0.24,F,z1-0.03,s*0.62+0.24,F+0.42,z1+0.02);k.box(-0.36,0.48,z1+0.05,0.36,0.53,z1+0.33);k.mat(PAINT,{color:IRON});for(const s of [-1,1])k.box(s*0.33-0.012,0.5,z1+0.04,s*0.33+0.012,F-0.04,z1+0.07);
  // the driver's board, a front board to keep their feet dry, the shafts
  k.mat(TIMBER,{color:WOOD,seed:0.4});k.box(-0.72,1.46,z0-0.12,0.72,1.52,z0+0.26);k.box(-0.62,0.94,z0-0.52,0.62,0.99,z0-0.2);k.box(-0.62,0.94,z0-0.56,0.62,1.24,z0-0.51);k.mat(TIMBER,{color:DARKWOOD});for(const s of [-1,1]){k.box(s*0.56-0.035,F,z0-0.08,s*0.56+0.035,1.46,z0+0.02);k.box(s*0.5-0.03,0.9,z0-0.5,s*0.5+0.03,0.97,z0)}
  for(const s of [-1,1])k.tube([[s*0.58,0.92,0.2],[s*0.62,0.94,-1.1],[s*0.70,1.13,-2.7],[s*0.66,1.17,-3.7]],t=>0.066-t*0.02,{seg:lod?4:6});k.tube([[-0.7,1.15,-3.0],[0.7,1.15,-3.0]],0.035,{seg:5});
  if(!lod){sack(k,-0.2,F,1.45,0.24,r,lod);sack(k,0.24,F,-0.42,0.22,r,lod);
    k.mat(TIMBER,{color:STRAW,seed:r()});for(let i=0;i<26;i++){const x=(r()-0.5)*1.0,z=lerp(z0+0.1,z1-0.1,r()),a=r()*TAU,l=0.1+r()*0.16;k.tube([[x,F+0.008,z],[x+Math.cos(a)*l,F+0.012+r()*0.02,z+Math.sin(a)*l]],0.006,{seg:3,caps:false})}}
  k.mat(PAINT,{color:IRON});for(const s of [-1,1]){const x=s*(X+0.14);k.tube([[x,F+0.9,z1],[x,2.34,z1+0.02],[x,2.4,z1+0.12]],0.016,{seg:4});if(!lod)lamp(k,x,2.24,z1+0.14,{lod:1,seed:r()})}
  return k.build();
}
// where its wheels are: [out from the middle, radius (and the axle's height), along]; aritorCarriageWheel is one of them at the origin
export const CARRIAGE_WHEELS={back:[0.95,0.82,0.75],front:[0.92,0.56,-0.85]};
// both wheels of one axle ('front' or 'back') where they belong
export function carriageAxle({end='back',lod=0}={}){const k=kit(),[x,R,z]=CARRIAGE_WHEELS[end];for(const s of [-1,1])wheel(k,s*x,R,z,R,lod);return k.build()}
export function carriageWheel({R=0.82,lod=0}={}){const k=kit();wheel(k,0,0,0,R,lod);return k.build()}
// wheels:false leaves them off, for whoever turns them. riding:true is one people get into (the carriage service): a taller cabin with the
// curtains tied back at the corners and, up close (lod 0), a lining and two facing benches
export function carriage({seed=1,lod=0,wheels=true,riding=false}={}){
  const k=kit(),r=rng(seed),up=riding?0.2:0,inside=riding&&!lod,lac=[[0.14,0.012,0.02],[0.012,0.03,0.1],[0.015,0.06,0.04]][seed%3];
  if(wheels)for(const [x,R,z] of Object.values(CARRIAGE_WHEELS))for(const s of [-1,1])wheel(k,s*x,R,z,R,lod);
  k.mat(PAINT,{color:IRON});for(const z of [0.75,-0.85])k.tube([[-0.92,z>0?0.82:0.56,z],[0.92,z>0?0.82:0.56,z]],0.05,{seg:6});
  if(!lod)for(const s of [-1,1])k.tube([[s*0.6,0.8,-1.2],[s*0.66,0.66,-0.4],[s*0.66,0.74,0.4],[s*0.6,1.0,1.3]],0.04,{seg:5});
  // the cabin: swelling lacquered sides, windows with gadinium frames, a domed roof
  k.mat(PAINT,{color:lac,seed:r()});
  const side=[[0.62,0.82],[0.78,1.1],[0.8,1.55]];
  for(const s of [-1,1]){const rows=side.map(([x,y])=>{const zs=[-0.65,-0.3,0.3,0.9,1.3];return (s>0?zs.slice().reverse():zs).map(z=>[s*x,y,z])});k.sheet(rows,{double:false})}
  k.box(-0.62,0.78,-0.65,0.62,0.86,1.3);
  if(inside){
    // the lining: the same sides seen from within, end walls, a ceiling, and a cushioned bench at either end
    const lining=[0.2,0.1,0.045];k.mat(TIMBER,{color:lining,seed:r(),ao:0.7});
    for(const s of [-1,1]){const zs=[-0.65,-0.3,0.3,0.9,1.3],rows=side.map(([x,y])=>(s>0?zs:zs.slice().reverse()).map(z=>[s*(x-0.015),y,z]));k.sheet(rows,{double:false})}
    for(const [z,d] of [[-0.64,1],[1.29,-1]]){const all=[...side.map(q=>[q[0]-0.015,q[1],z]),...side.map(q=>[-q[0]+0.015,q[1],z]).reverse()];k.poly(d>0?all:all.slice().reverse(),[0,0,d])}
    k.quad([-0.78,2.19+up,-0.66],[0.78,2.19+up,-0.66],[0.78,2.19+up,1.31],[-0.78,2.19+up,1.31]);
    for(const [a,b,back] of [[-0.62,-0.22,-0.62],[0.87,1.27,1.21]]){k.mat(TIMBER,{color:DARKWOOD,seed:r()});k.box(-0.66,0.86,a,0.66,1.24,b);k.mat(CLOTH,{color:KOSH[seed%3],seed:r()});k.box(-0.66,1.24,a,0.66,1.31,b,{bevel:0.02});k.box(-0.7,1.31,back,0.7,1.6,back+0.07,{bevel:0.02})}
  }
  for(const [z,d] of [[-0.65,-1],[1.3,1]]){const P=side.map(p=>[p[0],p[1],z]),Q=side.map(p=>[-p[0],p[1],z]).reverse(),all=[...P,...Q];k.poly(d>0?all:all.slice().reverse(),[0,0,d])}
  for(const x of [-0.76,0.76])for(const z of [-0.62,0.28,1.26])k.box(x-0.045,1.55,z-0.045,x+0.045,2.25+up,z+0.045);
  k.box(-0.8,2.2+up,-0.68,0.8,2.32+up,1.33,{bevel:0.03});
  k.mat(CLOTH,{color:KOSH[seed%3],seed:r()});for(const s of [-1,1])for(const [a,b] of riding?[[-0.58,-0.4],[1.06,1.23]]:[[-0.56,-0.25],[0.0,0.22],[0.33,0.62],[0.95,1.2]])k.sheet([[[s*0.77,2.2+up,a],[s*0.77,2.2+up,b]],[[s*0.77,1.6,a],[s*0.77,1.6,a+(b-a)*0.45]]],{wind:(u,v)=>v*0.02});
  k.mat(PAINT,{color:tint(lac,0.6)});k.push({z:0.32,y:2.32+up,scale:[0.82,0.34,1.02]});k.dome(1,1,lod?10:24,lod?3:7);k.pop();
  k.mat(GADINIUM,{color:HEM});k.sphere(0,2.7+up,0.32,0.07,0.1,0.07,{seg:8,rings:5});
  for(const s of [-1,1]){k.tube([[s*0.805,1.55,-0.65],[s*0.805,1.55,1.3]],0.028,{seg:4});k.tube([[s*0.82,2.24+up,-0.68],[s*0.82,2.24+up,1.33]],0.028,{seg:4});
    if(!lod){k.tube(ring(0.17,0,16).map(p=>[s*0.815,1.2+p[2],0.32+p[0]]),0.018,{seg:4,caps:false});k.sphere(s*0.82,1.2,0.32,0.03,0.08,0.08,{seg:8,rings:5})}}
  if(!lod)for(const s of [-1,1]){k.mat(PAINT,{color:IRON});k.tube([[s*0.8,1.9,-0.66],[s*0.98,2.0,-0.72]],0.015,{seg:4});lamp(k,s*0.98,1.85,-0.72,{lod:1,seed:r()})}
  // the driver's bench and the shafts
  k.mat(TIMBER,{color:DARKWOOD});k.box(-0.6,1.25,-1.18,0.6,1.34,-0.72);k.box(-0.55,0.9,-1.3,0.55,0.96,-1.0);for(const s of [-1,1])k.box(s*0.5-0.04,0.6,-1.0,s*0.5+0.04,1.25,-0.86);
  for(const s of [-1,1])k.tube([[s*0.55,0.7,-0.9],[s*0.66,0.9,-2.1],[s*0.72,1.14,-3.1],[s*0.66,1.18,-4.0]],t=>0.065-t*0.02,{seg:lod?4:6});
  return k.build();
}
// a hitching rail along x: posts, a worn bar with iron rings, and a stone trough at one end
export function hitchrail({seed=1,lod=0,w=4.4}={}){
  const k=kit(),r=rng(seed),n=Math.round(w/2.2);
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});for(let i=0;i<=n;i++){const x=(i/n-0.5)*w;k.box(x-0.07,-0.3,-0.07,x+0.07,1.12,0.07,{bevel:lod?0:0.015});if(!lod)k.sphere(x,1.13,0,0.075,0.05,0.075,{seg:8,rings:4})}
  k.mat(TIMBER,{color:WOOD,seed:r()});k.tube([[-w/2-0.18,1.0,0],[-w/4,0.985,0],[0,0.98,0],[w/4,0.985,0],[w/2+0.18,1.0,0]],0.05,{seg:lod?5:9});
  k.mat(PAINT,{color:IRON});if(!lod)for(let i=0;i<n*2;i++){const x=((i+0.5)/(n*2)-0.5)*w;k.tube(ring(0.045,0,10).map(p=>[x+p[0],0.90+p[2],0.055]),0.008,{seg:4,caps:false});k.tube([[x,1.035,0],[x,0.98,0.055],[x,0.94,0.055]],0.009,{seg:4})}
  return k.build();
}
// what somebody who asks sets before them: a turned bowl, two or three coins in it
export function almsBowl({lod=0}={}){
  const k=kit();k.mat(TIMBER,{color:DARKWOOD,seed:0.3});k.lathe([[0.001,0],[0.045,0.002],[0.082,0.03],[0.095,0.062],[0.088,0.062],[0.072,0.03],[0.03,0.014],[0.001,0.014]],lod?8:16,{x:0,y:0,z:0});
  k.mat(PAINT,{color:[0.55,0.36,0.1]});for(const [x,z] of [[0.02,0.012],[-0.028,0.02],[0.002,-0.03]])k.cyl(x,0.016,z,0.014,0.014,0.004,8);return k.build();
}
// washing on a line from (0,y0,0) to (x1,y1,z1)
export function laundry({seed=1,lod=0,x1=5,y0=4.5,y1=4.6,z1=0}={}){
  const k=kit(),r=rng(seed),L=Math.hypot(x1,z1),at=t=>[x1*t,lerp(y0,y1,t)-Math.sin(t*Math.PI)*Math.min(0.45,L*0.06),z1*t];
  k.mat(TIMBER,{color:[0.25,0.2,0.12]});k.tube(Array.from({length:lod?4:9},(_,i,a)=>at(i/((lod?3:8)))),0.012,{seg:3,caps:false});
  const dyes=[[0.66,0.62,0.52],[0.52,0.45,0.32],[0.4,0.06,0.04],[0.08,0.14,0.36],[0.55,0.34,0.08],[0.1,0.22,0.14],[0.3,0.16,0.3]];
  let t=0.06+r()*0.08;
  while(t<0.9){const w=(0.35+r()*0.75)/L,h=0.4+r()*0.75,t1=Math.min(0.95,t+w),sway=(r()-0.5)*0.16;
    k.mat(CLOTH,{color:dyes[(r()*dyes.length)|0],seed:r()});
    const rows=[0,0.5,1].map(v=>[0,0.33,0.66,1].map(u=>{const p=at(lerp(t,t1,u)),nx=-z1/L,nz=x1/L,o=sway*v+Math.sin(u*7+v*2+seed)*0.05*v;return [p[0]+nx*o,p[1]-h*v*(1-0.06*Math.sin(u*Math.PI)),p[2]+nz*o]}));
    k.sheet(rows,{wind:(u,v)=>v*0.07});t=t1+0.02+r()*0.07}
  return k.build();
}
// a banner of Kosh on its pole: crimson or blue with a gadinium sun over two waves
export function banner({seed=1,lod=0,h=5.4,color=null}={}){
  const k=kit(),r=rng(seed),c=color||KOSH[seed%2],gold=KOSH[2],w=0.55,top=h-0.25,len=2.6;
  k.mat(STONE,{color:[0.4,0.35,0.27]});k.cyl(0,0,0,0.26,0.2,0.3,8);
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});k.cyl(0,0.3,0,0.065,0.045,h-0.3,lod?5:8);k.tube([[-w-0.12,top,-0.09],[w+0.12,top,-0.09]],0.035,{seg:5});
  k.mat(GADINIUM,{color:HEM});k.sphere(0,h+0.1,0,0.09,0.14,0.09,{seg:8,rings:5});for(const s of [-1,1])k.sphere(s*(w+0.14),top,-0.09,0.05,0.05,0.05,{seg:6,rings:4});
  const wind=(u,v)=>v*v*0.11,N=lod?4:8;
  const cloth=(col,x0,x1,v0,v1,dz)=>{k.mat(CLOTH,{color:col,seed:0.4});const n=Math.max(1,Math.round((v1-v0)*N));
    k.sheet(Array.from({length:n+1},(_,i)=>{const v=lerp(v0,v1,i/n);return [0,0.25,0.5,0.75,1].map(u=>{const x=lerp(x0,x1,u),tail=v>0.99?Math.abs(x/w)*0.34:0;return [x,top-v*len-tail,-0.1-dz-v*v*0.16-Math.sin(x*4+v*5)*0.04*v]})}),{double:dz===0,wind:(u,q)=>wind(u,lerp(v0,v1,q))})};
  cloth(c,-w,w,0,1,0);
  if(lod<2){for(const s of [1,-1]){const d=s*0.012;
      cloth(gold,-w,-w+0.07,0,1,d);cloth(gold,w-0.07,w,0,1,d);
      for(const v of [0.62,0.72])cloth(gold,-w*0.72,w*0.72,v,v+0.035,d);
      k.mat(GADINIUM,{color:HEM,y:0});const cy=top-0.34*len,cz=-0.1-d-0.34*0.34*0.16-0.02*s;
      for(let i=0;i<14;i++){const a=TAU*i/14,b=TAU*(i+1)/14;const P=[[0,cy,cz],[Math.cos(a)*0.2,cy+Math.sin(a)*0.2,cz],[Math.cos(b)*0.2,cy+Math.sin(b)*0.2,cz]];s>0?k.tri(P[0],P[2],P[1]):k.tri(...P)
        if(!lod){const m=TAU*(i+0.5)/14,T=[[Math.cos(a+0.1)*0.25,cy+Math.sin(a+0.1)*0.25,cz],[Math.cos(b-0.1)*0.25,cy+Math.sin(b-0.1)*0.25,cz],[Math.cos(m)*(i&1?0.33:0.4),cy+Math.sin(m)*(i&1?0.33:0.4),cz]];s>0?k.tri(T[0],T[2],T[1]):k.tri(T[0],T[1],T[2])}}}}
  return k.build();
}
// rocks of the shore. base: the world height of y=0, for the tidewalkers' brown band between the tides
export function rock({seed=1,lod=0,r=1,base=0}={}){
  const k=kit(),rand=rng(seed);
  boulder(k,0,r*0.3,0,r,rand()*9,{base,seg:lod?7:r>1?20:13,rings:lod?5:r>1?14:9,flat:0.6+rand()*0.25});
  if(r>0.6&&lod<2)boulder(k,r*0.85,r*0.05,r*(rand()-0.5),r*0.42,rand()*9,{base,seg:lod?6:10,rings:lod?4:7});
  return k.build();
}

/* ---------- bridges, quays, piers ---------- */
// A stone bridge: deck w wide and d long, its walkable top exactly a ramp from y0 (at -z) to y1 (at +z), standing on `base`
// a lamp on an iron standard, for the end pier of a bridge
function standard(k,x,y,z,lod){
  const n=lod?5:9;k.mat(LEAD,{color:[0.045,0.05,0.045],y:-1});k.lathe([[0.17,y],[0.15,y+0.08],[0.06,y+0.2],[0.045,y+0.62],[0.09,y+0.68],[0.04,y+0.74],[0.04,y+1.16],[0.15,y+1.24]],n,{x,z});
  if(!lod)for(let i=0;i<4;i++){const a=(i+0.5)*TAU/4,c=Math.cos(a),q=Math.sin(a);k.box(x+c*0.17-0.014,y+1.24,z+q*0.17-0.014,x+c*0.17+0.014,y+1.62,z+q*0.17+0.014)}
  k.lathe([[0.23,y+1.6],[0.2,y+1.67],[0.07,y+1.8],[0.03,y+1.94]],n,{x,z});
  k.mat(FADDRAS,{color:[1,0.42,0.1],y:0.8,seed:0.5});k.box(x-0.11,y+1.25,z-0.11,x+0.11,y+1.6,z+0.11);
}
export function bridge({seed=1,lod=0,w=8,d=30,y0=3.6,y1=3.6,base=0}={}){
  const k=kit(),r=rng(seed),W=w/2,D=d/2,deck=z=>lerp(y0,y1,(z+D)/d),stone=[0.45,0.38,0.28];
  const bottom=base-1.2,span=Math.min(14,d*0.62),R=span/2,crownGap=0.45,spring=base-0.2;
  const arches=[[0,R]];if(d>44){const s=Math.min(3.2,(D-R-3)/2);if(s>1.2)arches.push([-(R+2.4+s),s],[R+2.4+s,s])}
  // the height of the underside at z: an arch or solid to the ground
  const under=z=>{for(const [c,a] of arches){const t=(z-c)/a;if(Math.abs(t)<1){const rise=Math.max(0.4,deck(c)-crownGap-spring);return spring+rise*Math.sqrt(1-t*t)}}return null};
  const zs=[-D,D];for(const [c,a] of arches){const n=lod?8:18;for(let i=0;i<=n;i++)zs.push(c-Math.cos(Math.PI*i/n)*a)}
  if(!lod)for(let z=-D+3;z<D;z+=3)zs.push(z);
  zs.sort((a,b)=>a-b);
  k.mat(STONE,{color:stone,seed:r()});const from=k.count,tiers=lod?1:4;
  for(let i=0;i<zs.length-1;i++){const a=zs[i],b=zs[i+1];if(b-a<0.01)continue;const m=(a+b)/2,open=under(m)!==null,
      lo=z=>open?(under(clamp(z,a+1e-4,b-1e-4))??spring):bottom;
    // (each side in tiers, so that the stains have somewhere to run)
    for(const s of [-1,1])for(let q=0;q<tiers;q++){const y=(z,t)=>lerp(lo(z),deck(z)-0.02,t/tiers),P=[[s*W,y(a,q),a],[s*W,y(b,q),b],[s*W,y(b,q+1),b],[s*W,y(a,q+1),a]];
      const uv=P.map(p=>[p[2]*-s,p[1]-bottom]);if(s>0){P.reverse();uv.reverse()}k.quad(...P,{uv})}
    if(open)k.quad([-W,lo(b),b],[-W,lo(a),a],[W,lo(a),a],[W,lo(b),b]);
  }
  for(const [c,a] of arches)for(const e of [c-a,c+a])k.quad(...(e<c?[[-W,bottom,e],[W,bottom,e],[W,spring,e],[-W,spring,e]].reverse():[[-W,bottom,e],[W,bottom,e],[W,spring,e],[-W,spring,e]]));
  // the ring of voussoirs round each arch
  if(!lod){for(const [c,a] of arches){const rise=Math.max(0.4,deck(c)-crownGap-spring),n=Math.max(9,Math.round(Math.PI*Math.max(a,rise)/0.6))|1;
    for(let i=0;i<n;i++){const t0=Math.PI*i/n+0.006,t1=Math.PI*(i+1)/n-0.006,q=(t,o)=>[c-Math.cos(t)*(a+o),spring+Math.sin(t)*(rise+o)];
      k.mat(STONE,{color:tint(stone,i===(n-1)/2?1.45:1.18+(i&1)*0.12),seed:r()});const tt=i===(n-1)/2?0.6:0.42;
      for(const s of [-1,1]){const x=s*(W+0.07),P=[q(t0,0),q(t1,0),q(t1,tt),q(t0,tt)].map(([z,y])=>[x,Math.min(y,deck(z)-0.03),z]);if(s>0)P.reverse();k.quad(...P)}
      const A=q(t0,0),B=q(t1,0);for(const s of [-1,1]){const x0=s*(W+0.07),x1=s*(W-0.02),P=[[x0,A[1],A[0]],[x0,B[1],B[0]],[x1,B[1],B[0]],[x1,A[1],A[0]]];if(s<0)P.reverse();k.quad(...P)}}}
    // cutwaters on the piers
    for(const [c,a] of arches)for(const e of [c-a-0.9,c+a+0.9])if(Math.abs(e)<D-0.5)for(const s of [-1,1]){k.mat(STONE,{color:tint(stone,0.92),seed:r()});const top=spring+1.3,pts=s<0?[[-W,e-0.9],[-W-1.3,e],[-W,e+0.9]]:[[W,e+0.9],[W+1.3,e],[W,e-0.9]];k.prism(pts,bottom,top);k.mat(MARBLE,{color:[0.58,0.52,0.42]});k.prism(pts,top,top+0.16)}}
  // moss from the water, streaks from under the string course; ivy where it has got a hold
  weathered(k,from,{y0:spring-0.5,foot:2.4,drips:[Math.min(y0,y1)-0.1],reach:2.1,n0:seed%97});
  if(!lod)for(const s of [-1,1])for(const e of [-1,1])if(r()<0.6){const z=e*(D-1.4-r()*1.6);k.push({x:s*(W+0.05),y:0,z,yaw:-s*Math.PI/2});
    let y=deck(z)-0.2,o=0;for(let n=7;n--;){leaves(k,r,o,y,0,0.55+n*0.06,0.42,0.03,20,0.24,GREENS[n%3],true);y-=0.42;o+=(r()-0.5)*0.5;if(y<base+0.2)break}k.pop()}
  // the deck, the kerbed footways, and the parapets
  const slope=(x0,x1,dy,z0=-D,z1=D)=>k.quad([x0,deck(z1)+dy,z1],[x1,deck(z1)+dy,z1],[x1,deck(z0)+dy,z0],[x0,deck(z0)+dy,z0],{uv:[[x0,z1],[x1,z1],[x1,z0],[x0,z0]]});
  k.mat(STONE,{color:[0.30,0.26,0.21],seed:r()});slope(-W,W,0);
  // a sloped bar: a box sheared along the ramp
  const bar=(x0,x1,h0,h1,z0=-D,z1=D)=>{const n=1,P=(x,z,h)=>[x,deck(z)+h,z];
    k.quad(P(x0,z1,h1),P(x1,z1,h1),P(x1,z0,h1),P(x0,z0,h1));
    k.quad(P(x0,z0,h0),P(x0,z1,h0),P(x0,z1,h1),P(x0,z0,h1),{uv:[[z0,h0],[z1,h0],[z1,h1],[z0,h1]]});
    k.quad(P(x1,z1,h0),P(x1,z0,h0),P(x1,z0,h1),P(x1,z1,h1),{uv:[[-z1,h0],[-z0,h0],[-z0,h1],[-z1,h1]]});
    k.quad(P(x1,z0,h0),P(x0,z0,h0),P(x0,z0,h1),P(x1,z0,h1));k.quad(P(x0,z1,h0),P(x1,z1,h0),P(x1,z1,h1),P(x0,z1,h1))};
  for(const s of [-1,1]){
    k.mat(STONE,{color:tint(stone,1.05),seed:r()});const rail=(h0,h1,z0,z1)=>bar(Math.min(s*(W-0.38),s*W),Math.max(s*(W-0.38),s*W),h0,h1,z0,z1),bays=Math.max(1,Math.round(d/9));
    // a street's bridge has turned balusters between its piers, a footbridge a plain wall
    if(lod||w<=6)rail(0,0.9);else{rail(0,0.24);
      for(let i=0;i<bays;i++){const a=-D+d*i/bays,b=a+d/bays,e0=a+(i?0.95:1.3),e1=b-(i<bays-1?0.95:1.3);k.mat(STONE,{color:tint(stone,1.05),seed:r()});rail(0.24,0.9,a,e0);rail(0.24,0.9,e1,b);
        const n=Math.max(2,Math.floor((e1-e0)/0.36));for(let j=0;j<n;j++){const z=e0+(e1-e0)*(j+0.5)/n,y=deck(z),x=s*(W-0.19);k.mat(MARBLE,{color:tint([0.60,0.54,0.43],0.86+r()*0.2),seed:r()});
          k.lathe([[0.10,y+0.22],[0.10,y+0.30],[0.055,y+0.36],[0.115,y+0.52],[0.05,y+0.76],[0.095,y+0.82],[0.095,y+0.92]],7,{x,z})}}}
    k.mat(MARBLE,{color:[0.62,0.56,0.45],seed:r()});bar(Math.min(s*(W-0.46),s*(W+0.12)),Math.max(s*(W-0.46),s*(W+0.12)),0.9,1.04);
    if(!lod){k.mat(STONE,{color:tint(stone,1.2)});bar(Math.min(s*W,s*(W+0.14)),Math.max(s*W,s*(W+0.14)),-0.28,0.02);
      if(w>6){k.mat(STONE,{color:[0.42,0.37,0.3]});bar(Math.min(s*(W-1.7),s*(W-0.38)),Math.max(s*(W-1.7),s*(W-0.38)),0,0.012)}}
    const np=Math.max(1,Math.round(d/9));
    for(let i=0;i<=np;i++){const z=clamp(-D+d*i/np,-D+0.35,D-0.35),y=deck(z),x=s*(W-0.19),end=i===0||i===np;
      k.mat(STONE,{color:tint(stone,1.12),seed:r()});k.box(x-0.3,y,z-0.3,x+0.3,y+(end?1.45:1.18),z+0.3,{bevel:0.04});
      if(lod<2){k.mat(MARBLE,{color:[0.62,0.56,0.45]});k.box(x-0.36,y+(end?1.45:1.18),z-0.36,x+0.36,y+(end?1.58:1.28),z+0.36,{bevel:0.03});
        if(end&&w>6)standard(k,x,y+1.58,z,lod);else if(end)k.sphere(x,y+1.78,z,0.2,0.22,0.2,{seg:lod?6:12,rings:lod?4:8})}}
  }
  return k.build();
}
// a harbor wall with its paving: y is the deck above the lake's mean level (y=0 here is the lake), +z is over the water
export function quay({seed=1,lod=0,w=30,d=13,y=1.9,steps=null}={}){
  const k=kit(),r=rng(seed),W=w/2,D=d/2,has=(steps??r()<0.6)&&w>14,sx=has?(r()-0.5)*(w-12):0,sw=2.2;
  const stone=[0.36,0.31,0.24],band=from=>tideBand(k,from,0);
  // wall face in courses, stepping back where the stairs go down
  const face=(x0,x1,z)=>{const from=k.count,ys=[-4,-1,-0.6,-0.3,0,0.3,0.6,1,y-0.25];k.mat(STONE,{color:stone,seed:r()});for(let i=0;i<ys.length-1;i++)k.wall(x0,z,x1,z,ys[i],ys[i+1],x0,ys[i]+4);band(from)};
  if(has){face(-W,sx-sw*1.8,D);face(sx+sw*1.8,W,D);face(sx-sw*1.8,sx+sw*1.8,D-sw)}else face(-W,W,D);
  k.mat(STONE,{color:stone});for(const s of [-1,1])k.wall(s*W,s>0?D:-D,s*W,s>0?-D:D,-4,y);
  k.mat(STONE,{color:[0.34,0.29,0.22],seed:r()});
  // the paving: dark and wet along the edge and wherever a catch was tipped out, worn pale down the middle
  const top=(x0,x1,z0,z1)=>{const nx=Math.max(1,Math.ceil((x1-x0)/(lod?6:1.3))),nz=Math.max(1,Math.ceil((z1-z0)/(lod?4:1.1))),row=[];
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz,n=valueNoise2(x*0.31+seed,z*0.31,seed),m=valueNoise2(x*0.9,z*0.9+seed,seed+3),wet=smoothstep(3.6,0.9,D-z+(n-0.5)*5),stain=smoothstep(0.47,0.64,n*0.7+m*0.3);
      const q=(0.84+0.36*m)*(1-0.5*wet)*(1-0.42*stain)*(0.94+0.12*smoothstep(3.5,0,Math.abs(z)));k.color=[0.245*q,0.212*q*(1+0.03*wet),0.166*q*(1+0.14*wet)];const v=k.vert(x,y,z,0,1,0,x,z);if(!j)row[i]=[];row[i][j]=v}
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){k.face(row[i][j],row[i][j+1],row[i+1][j]);k.face(row[i+1][j],row[i][j+1],row[i+1][j+1])}};
  if(has){top(-W,W,-D,D-sw);top(-W,sx-sw*1.8,D-sw,D);top(sx+sw*1.8,W,D-sw,D)}else top(-W,W,-D,D);
  // the steps down to the boats, cut back into the wall
  if(has){const n=lod?5:12,run=sw*3.2/n;for(let i=0;i<n;i++){const x0=sx-sw*1.8+i*run,h=y-(i+1)*(y+0.35)/n,from=k.count;k.mat(STONE,{color:tint(stone,1.1),seed:r()});k.box(x0,-1.5,D-sw,x0+run,h,D-0.02,{faces:'wenst'});band(from)}}
  // coping and bollards
  k.mat(STONE,{color:[0.52,0.45,0.34],seed:r()});
  for(const [a,b] of has?[[-W,sx-sw*1.8],[sx+sw*1.8,W]]:[[-W,W]])k.box(a,y-0.25,D-0.5,b,y+0.14,D+0.14,{bevel:lod?0:0.04});
  if(lod<2){const n=Math.floor(w/6);for(let i=0;i<n;i++){const x=-W+w*(i+0.5)/n;if(has&&Math.abs(x-sx)<sw*2.2)continue;
      k.mat(PAINT,{color:IRON,seed:r()});k.lathe([[0.2,0],[0.16,0.06],[0.13,0.34],[0.2,0.42],[0.19,0.5],[0.001,0.55]],lod?6:10,{x,y:y+0.14,z:D-0.22});
      if(!lod&&i%2){k.mat(TIMBER,{color:[0.32,0.23,0.1]});k.tube(ring(0.17,y+0.3,12,x,D-0.22),0.035,{seg:4,caps:false});k.tube([[x,y+0.3,D-0.06],[x+0.3,y-0.1,D+0.18],[x+0.5,y-1,D+0.2]],0.03,{seg:4})}
      else if(!lod){k.mat(TIMBER,{color:[0.07,0.05,0.035]});k.tube([[x,y-0.3,D+0.06],[x,y-1.6,D+0.06]],0.13,{seg:6})}}}
  return k.build();
}
// a plank pier on piles: deck at y, running along z
export function pier({seed=1,lod=0,w=10,d=60,y=1.9}={}){
  const k=kit(),r=rng(seed),W=w/2,D=d/2,step=lod?3:0.42;
  if(!lod){const n=Math.ceil(d/step);for(let i=0;i<n;i++){const z=-D+d*i/n;k.mat(TIMBER,{color:tint([0.22,0.16,0.09],0.75+r()*0.5),seed:r()});k.box(-W-r()*0.06,y-0.09,z+0.012,W+r()*0.06,y-r()*0.012,z+d/n-0.012,{faces:'wenst'})}}
  else{k.mat(TIMBER,{color:[0.22,0.16,0.09],seed:r()});k.box(-W,y-0.12,-D,W,y,D)}
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});
  for(const x of [-W+0.3,0,W-0.3])k.box(x-0.14,y-0.4,-D,x+0.14,y-0.1,D);
  const np=Math.ceil(d/(lod?8:4.5));
  for(let i=0;i<=np;i++){const z=-D+d*i/np-(i===np?0.3:0)+(i?0:0.3);
    for(const x of [-W,0,W]){const from=k.count;k.mat(TIMBER,{color:DARKWOOD,seed:r()});const up=x&&!(i%2)?0.75:-0.1;
      if(lod>1&&!x)continue;k.cyl(x,-4,z,0.2,0.17,y+4+up,lod?5:9,{caps:'top'});tideBand(k,from,0);
      if(!lod&&up>0){k.mat(PAINT,{color:IRON});k.cyl(x,y+up,z,0.2,0.2,0.07,9)}}
    if(!lod){k.mat(TIMBER,{color:DARKWOOD});k.box(-W,y-0.42,z-0.09,W,y-0.22,z+0.09);k.tube([[-W,-0.2,z],[0,y-0.45,z]],0.07,{seg:4});k.tube([[W,-0.2,z],[0,y-0.45,z]],0.07,{seg:4})}}
  return k.build();
}

/* ---------- the Door Between ---------- */
export const DOOR={w:1.2,h:2.4,hinge:-0.6,keyhole:[0.42,1.12,-0.075]};
export function aritorDoorParts({lod=0}={}){
  const k=kit(),{w,h}=DOOR,W=w/2,S=lod?16:56;
  // the frame: threshold, two jambs, lintel and a small cornice, pale marble alone on the sand
  k.mat(MARBLE,{color:PALEMARBLE,seed:0.23});
  k.box(-W-0.34,-0.3,-0.3,W+0.34,0.06,0.3,{bevel:0.03});
  for(const s of [-1,1]){const x0=s<0?-W-0.22:W,x1=s<0?-W:W+0.22;k.box(x0,0.06,-0.14,x1,h+0.06,0.14,{bevel:0.025});k.box(x0-0.03,0.06,-0.17,x1+0.03,0.3,0.17,{bevel:0.02});
    if(!lod)for(const z of [-0.145,0.145])k.box((x0+x1)/2-0.045,0.42,z-0.008,(x0+x1)/2+0.045,h-0.1,z+0.008,{bevel:0.006})}
  k.box(-W-0.22,h+0.06,-0.14,W+0.22,h+0.34,0.14,{bevel:0.025});
  k.box(-W-0.3,h+0.34,-0.2,W+0.3,h+0.41,0.2,{bevel:0.02});k.box(-W-0.36,h+0.41,-0.24,W+0.36,h+0.5,0.24,{bevel:0.035});
  const frame=k.build();
  // the leaf, in its own space: the origin is the hinge at the threshold
  k.reset();k.mat(MARBLE,{color:[0.76,0.73,0.67],seed:0.71});
  k.box(0.004,0.068,-0.055,w-0.004,h+0.052,0.055,{bevel:0.012});
  // three rings, one inside the other, cut in both faces
  for(const s of [-1,1]){const z=s*0.055,cx=W,cy=1.46;
    for(const [i,R] of [0.47,0.32,0.17].entries()){
      // a cut groove: a dark floor between two raised marble lips
      const rim=(q,out,col,id=MARBLE,r=0.011)=>{k.mat(id,{color:col,seed:0.4+i*0.1});k.tube(Array.from({length:S+1},(_,j)=>{const a=TAU*j/S;return [cx+Math.cos(a)*q,cy+Math.sin(a)*q,z+s*out]}),r,{seg:lod?3:6,caps:false})};
      rim(R+0.024,0.002,PALEMARBLE);rim(R-0.024,0.002,PALEMARBLE);
      for(let j=0;j<S;j++){const a=TAU*j/S,b=TAU*(j+1)/S,p=(q,t)=>[cx+Math.cos(t)*q,cy+Math.sin(t)*q,z+s*0.003],P=[p(R-0.022,a),p(R+0.022,a),p(R+0.022,b),p(R-0.022,b)];
        k.mat(PAINT,{color:[0.14,0.125,0.14],ao:0.8});s>0?k.quad(...P):k.quad(P[0],P[3],P[2],P[1])}}
    k.mat(MARBLE,{color:PALEMARBLE});k.sphere(cx,cy,z,0.045,0.045,0.022,{seg:12,rings:8});
    // the gadinium plate, the handle and the small light at the keyhole
    const [kx,ky]=[DOOR.keyhole[0]+W,DOOR.keyhole[1]];
    k.mat(GADINIUM,{color:HEM});k.box(kx-0.05,ky-0.16,z-0.012,kx+0.05,ky+0.09,z+0.012,{bevel:0.012});
    k.tube([[kx,ky-0.11,z+s*0.01],[kx,ky-0.11,z+s*0.06],[kx-0.11,ky-0.11,z+s*0.06]],0.013,{seg:6});
    k.mat(FADDRAS,{y:-3.2,color:[0.42,0.10,0.95],seed:0.5});k.sphere(kx,ky+0.018,z+s*0.016,0.028,0.028,0.009,{seg:12,rings:6});k.box(kx-0.012,ky-0.065,z+s*0.014-0.004,kx+0.012,ky+0.01,z+s*0.014+0.004);
  }
  return {frame,leaf:k.build(),pivot:[DOOR.hinge,0,0]};
}
export function aritorDoor({lod=0,open=0,part='all'}={}){
  const p=aritorDoorParts({lod}),k=kit();
  if(part!=='leaf')k.add(p.frame);
  if(part!=='frame'){k.push({x:p.pivot[0],yaw:-open*1.7});k.add(p.leaf);k.pop()}
  return k.build();
}

/* ---------- the threshold's furniture (src/aritor/self/) ---------- */
// A tall standing mirror's frame, and a slab of marble to write on: both face -z and stand on y 0. The glass and the writing are whoever
// places them's (a plane at MIRROR.face / SLAB.face).
export const MIRROR={w:0.95,h:1.9,y:1.17,face:-0.045};
export const SLAB={w:1.14,h:1.5,y:1.34,face:-0.066};
export function standingMirror(){
  const k=kit(),W=MIRROR.w/2,H=MIRROR.h/2,y=MIRROR.y,rim=0.07;
  k.mat(PAINT,{color:[0.006,0.005,0.009],ao:0.6});k.box(-W,y-H,-0.035,W,y+H,0.035);   // the dark back of the glass
  k.mat(GADINIUM,{color:HEM,seed:0.31});
  for(const s of [-1,1])k.box(s<0?-W-rim:W,y-H-rim,-0.065,s<0?-W:W+rim,y+H+rim,0.05,{bevel:0.02});
  for(const [a,b] of [[y+H,y+H+rim],[y-H-rim,y-H]])k.box(-W,a,-0.065,W,b,0.05,{bevel:0.02});
  k.sphere(0,y+H+rim+0.03,0,0.055,0.055,0.035,{seg:12,rings:8});
  k.mat(MARBLE,{color:PALEMARBLE,seed:0.53});
  for(const s of [-1,1]){const x=s*(W+rim+0.02);k.box(x-0.05,0,-0.09,x+0.05,y,0.09,{bevel:0.015});k.box(x-0.08,0,-0.24,x+0.08,0.06,0.24,{bevel:0.02})}
  return k.build();
}
export function writingSlab(){
  const k=kit(),W=SLAB.w/2,H=SLAB.h/2,y=SLAB.y;
  k.mat(MARBLE,{color:PALEMARBLE,seed:0.67});
  k.box(-W-0.06,y-H-0.06,-0.06,W+0.06,y+H+0.06,0.07,{bevel:0.025});
  k.box(-W*0.55,0,-0.05,W*0.55,y-H-0.06,0.08,{bevel:0.02});k.box(-W*0.8,0,-0.17,W*0.8,0.09,0.2,{bevel:0.025});
  return k.build();
}

/* ---------- the tryst dial ---------- */
export const DIAL={y:1.18,marks:6,radius:[0.34,0.26,0.18]};
// stand and three rings apart: each ring is centered on the pivot; turn ring i about its own axis (see DIAL_AXES)
export const DIAL_AXES=[[0,1,0],[0.34,0.94,0],[0,0.91,0.42]];
export function trystDialParts({lod=0}={}){
  const k=kit(),S=lod?16:40,y=DIAL.y;
  k.mat(MARBLE,{color:PALEMARBLE,seed:0.6});
  k.cyl(0,0,0,0.46,0.46,0.09,8,{smooth:false,phase:Math.PI/8});k.cyl(0,0.09,0,0.36,0.34,0.08,8,{smooth:false,phase:Math.PI/8});
  k.lathe([[0.22,0.17],[0.2,0.24],[0.13,0.3],[0.11,0.7],[0.14,0.8],[0.24,0.86],[0.3,0.9],[0.46,0.94],[0.46,1.0],[0.42,1.0]],S,lod?{}:{ribs:8,ribDepth:0.05});
  k.disc(0,1.0,0,0.43,S);
  // the face: a gadinium plate with six engraved marks, the hour it points to at the front
  k.mat(GADINIUM,{color:[0.7,0.55,0.26]});k.lathe([[0.45,1.0],[0.45,1.018],[0.385,1.018],[0.38,1.0]],S);
  for(let i=0;i<DIAL.marks;i++){const a=TAU*i/DIAL.marks-Math.PI/2;k.push({x:Math.cos(a)*0.415,y:1.018,z:Math.sin(a)*0.415,yaw:-a});
    k.mat(PAINT,{color:IRON});for(let j=0;j<=i;j++)k.box(-0.024,0,(j-i/2)*0.012-0.0035,0.024,0.003,(j-i/2)*0.012+0.0035);k.pop()}
  // the pointer and the spindle
  k.mat(GADINIUM,{color:HEM});k.cyl(0,1.0,0,0.035,0.02,y-1.0,10);
  k.tri([-0.028,1.04,-0.36],[0,1.05,-0.47],[0.028,1.04,-0.36]);k.tri([0.028,1.038,-0.36],[0,1.048,-0.47],[-0.028,1.038,-0.36]);k.tube([[0,1.035,-0.02],[0,1.038,-0.37]],0.009,{seg:5});
  const base=k.build();
  const rings=DIAL.radius.map((R,i)=>{
    const g=kit(),ax=new THREE.Vector3(...DIAL_AXES[i]).normalize(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),ax),m=new THREE.Matrix4().makeRotationFromQuaternion(q);
    g.push(m);g.mat(GADINIUM,{color:HEM,seed:i*0.3+0.1});
    g.lathe([[R-0.022,-0.008],[R+0.012,-0.008],[R+0.012,0.008],[R-0.022,0.008],[R-0.022,-0.008]],S,{smooth:false});
    if(!lod)for(let j=0;j<36;j++){const a=TAU*j/36,c=Math.cos(a),s=Math.sin(a),l=j%6?0.008:0.018;g.mat(PAINT,{color:IRON});g.tube([[c*(R-0.014),0.009,s*(R-0.014)],[c*(R-0.014+l),0.009,s*(R-0.014+l)]],0.0022,{seg:3})}
    // the body each ring carries: the sun, ruby Kalon, purple Tomah
    if(i===0){g.mat(GADINIUM,{color:[1,0.8,0.35]});g.sphere(R,0.03,0,0.042,0.042,0.042,{seg:12,rings:8});for(let j=0;j<8;j++){const a=TAU*j/8;g.tube([[R+Math.cos(a)*0.045,0.03,Math.sin(a)*0.045],[R+Math.cos(a)*0.07,0.03,Math.sin(a)*0.07]],0.005,{seg:3})}}
    else{g.mat(FADDRAS,{y:-1.4,color:i===1?[0.9,0.06,0.03]:[0.34,0.1,0.8],seed:0.3});g.sphere(R,0.025,0,i===1?0.036:0.026,i===1?0.036:0.026,i===1?0.036:0.026,{seg:12,rings:8})}
    g.mat(GADINIUM,{color:HEM});g.tube([[-R,0,0],[-R*0.25,0,0]],0.005,{seg:4});g.sphere(0,0,0,0.02,0.02,0.02,{seg:8,rings:6});
    g.pop();return g.build()});
  return {base,rings,pivot:[0,y,0]};
}
export function trystDial({lod=0,turn=[0.4,2.3,4.4]}={}){
  const p=trystDialParts({lod}),k=kit();k.add(p.base);
  p.rings.forEach((g,i)=>{const m=new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...DIAL_AXES[i]).normalize(),turn[i]);m.setPosition(...p.pivot);k.add(g,m)});
  return k.build();
}

/* ---------- what stands about a town: behind the stalls, and the landmarks of the quarters ---------- */
const STONEC=[0.42,0.36,0.27],DEEPRED=[0.30,0.022,0.018],GRAY=[0.30,0.30,0.31],SOOT=[0.13,0.11,0.10];
export function townmark({mark='sacks',seed=1,lod=0,trees=true}={}){
  const k=kit(),r=rng(seed),pick=A=>A[r()*A.length|0];
  const wood=(c=WOOD)=>k.mat(TIMBER,{color:c,seed:r()}),stone=(c=STONEC)=>k.mat(STONE,{color:c,seed:r()}),cloth=c=>k.mat(CLOTH,{color:c,seed:r()}),iron=()=>k.mat(PAINT,{color:IRON});
  const post=(x,z,h,t=0.09,y=0)=>k.box(x-t,y,z-t,x+t,y+h,z+t),put=(x,y,z,yaw,g)=>{k.push({x,y,z,yaw});k.add(g);k.pop()};
  const roof=(w,d,y,h,c=[0.36,0.10,0.045])=>{k.mat(TILE,{color:c,seed:r()});k.hip(-w/2,-d/2,w/2,d/2,y,h,{over:0.45,ridge:false})};
  const tree=(y,R,H)=>{wood(DARKWOOD);k.tube([[0,y,0],[0.12,y+H*0.45,0.05],[-0.05,y+H,0]],t=>0.3-t*0.15,{seg:7});for(let i=0;i<(lod?3:8);i++){const a=i*2.4;strew(k,r,[Math.cos(a)*R*0.55*(i?1:0),y+H+0.4+r()*0.9,Math.sin(a)*R*0.55*(i?1:0)],R*0.62,R*0.46,lod?60:200,lod?0.24:0.14,CROWN,LEAVES,{wind:0.03})}};
  if(mark==='sacks'){for(const [x,z,q] of [[0,0,0.28],[0.48,0.08,0.24],[0.2,0.4,0.22],[-0.42,0.2,0.2]])sack(k,x,0,z,q,r,lod)}
  else if(mark==='crate'){put(0,0,0,0.1,crate({seed,lod}));put(0.66,0,0.2,-0.3,crate({seed:seed+1,lod}));put(0.2,0.62,0.05,0.4,crate({seed:seed+2,lod}))}
  else if(mark==='amphorae'){for(let i=0;i<5;i++)jar(k,-0.5+(i%3)*0.45,0,(i>2?0.4:0),0.7+r()*0.3,[0.40,0.16,0.07],r,lod)}
  else if(mark==='dyevat'){const c=pick([[0.45,0.02,0.2],[0.02,0.24,0.3],[0.6,0.4,0.03],[0.04,0.06,0.36]]);wood();k.lathe([[0.55,0],[0.64,0.65]],12);k.mat(PAINT,{color:c});k.disc(0,0.58,0,0.62,12);iron();k.tube(ring(0.63,0.5,14),0.025,{seg:4,caps:false});wood();k.tube([[0.2,0.4,0.1],[0.75,1.35,0.3]],0.03,{seg:5});cloth(c);k.sheet([[[-0.3,0.9,-0.62],[0.3,0.9,-0.62]],[[-0.32,0.15,-0.72],[0.28,0.12,-0.72]]])}
  else if(mark==='bookpile'){for(let i=0;i<(lod?8:20);i++){const x=(i%3)*0.34-0.34,y=(i/3|0)*0.09;k.mat(PAINT,{color:pick([[0.2,0.03,0.02],[0.03,0.12,0.06],[0.04,0.06,0.22],[0.3,0.18,0.06]]),seed:r()});k.box(x-0.14,y,-0.11,x+0.13,y+0.085,0.11+r()*0.05)}}
  else if(mark==='weaponrack'){wood();for(const x of [-0.8,0.8])post(x,0,1.5,0.05);for(const y of [0.5,1.35])k.box(-0.85,y,-0.04,0.85,y+0.07,0.04);for(let i=0;i<6;i++){const x=-0.65+i*0.26;wood(DARKWOOD);k.tube([[x,0,-0.14],[x,2.0,0]],0.022,{seg:5});k.mat(PAINT,{color:[0.3,0.31,0.34]});if(i&1)k.cyl(x,2.0,0,0.05,0.001,0.28,6);else k.box(x-0.02,1.85,-0.02,x+0.2,2.08,0.02)}}
  else if(mark==='armorstand'){wood(DARKWOOD);post(0,0,1.2,0.05);k.box(-0.4,1.3,-0.04,0.4,1.37,0.04);k.mat(PAINT,{color:[0.28,0.29,0.32]});k.lathe([[0.2,0.75],[0.26,1.05],[0.3,1.3],[0.14,1.45]],10);helmet(k,0,1.45,0,1.3,{crest:DEEPRED})}
  else if(mark==='anvil'){wood(DARKWOOD);k.cyl(0,0,0,0.26,0.22,0.45,9);iron();k.box(-0.1,0.45,-0.12,0.1,0.62,0.12);k.box(-0.3,0.62,-0.13,0.26,0.76,0.13);k.tri([0.26,0.76,-0.13],[0.26,0.76,0.13],[0.55,0.72,0]);k.tri([0.26,0.62,0.13],[0.26,0.62,-0.13],[0.55,0.72,0])}
  else if(mark==='coil'){coil(k,0,0,0,0.42,6,r);coil(k,0.8,0,0.25,0.3,4,r)}
  else if(mark==='junk'){for(let i=0;i<(lod?8:18);i++){const x=r()*1.5-0.75,z=r()*1.0-0.5,y=Math.max(0,0.5-Math.abs(x)*0.6-Math.abs(z)*0.4)*r();
      if(i%3===0){wood(pick([WOOD,DARKWOOD,[0.1,0.14,0.14]]));k.tube([[x,y,z],[x+r()-0.5,y+r()*0.7,z+r()-0.5]],0.04,{seg:5})}else if(i%3===1){cloth(pick([[0.2,0.16,0.1],[0.14,0.1,0.13],[0.24,0.1,0.06]]));k.sphere(x,y+0.14,z,0.32,0.17,0.28,{seg:7,rings:5})}else jar(k,x,y,z,0.3+r()*0.3,[0.2,0.11,0.07],r,1)}
    wood();post(-0.9,0.5,2.1,0.04);post(0.9,0.5,1.9,0.04);cloth([0.23,0.18,0.11]);k.sheet([[[-1,2.1,0.5],[0,1.95,0.45],[1,1.9,0.5]],[[-1.05,1.6,-0.3],[0.05,1.2,-0.35],[1.02,1.45,-0.28]]],{wind:(u,v)=>v*0.05})}
  else if(mark==='blooms'){for(let i=0;i<(lod?4:9);i++)bunch(k,(i%3)*0.4-0.4+r()*0.1,i>5?0.25:0,(i/3|0)*0.3-0.3,r,lod)}
  else if(mark==='shrine'){stone([0.55,0.5,0.4]);k.box(-0.45,0,-0.14,0.45,0.85,0.14);k.mat(PAINT,{color:[0.05,0.09,0.22]});k.box(-0.3,0.9,0.02,0.3,1.65,0.1);stone([0.55,0.5,0.4]);for(const s of [-0.36,0.3])k.box(s,0.85,-0.08,s+0.06,1.7,0.1);k.mat(TILE,{color:[0.36,0.1,0.045]});k.gable(-0.45,-0.2,0.45,0.14,1.7,0.3,{over:0.08});
    k.mat(GADINIUM,{color:HEM});k.sphere(0,1.28,-0.02,0.17,0.17,0.035,{seg:12,rings:6});k.mat(FADDRAS,{y:0.08,color:[1,0.16,0.07]});k.box(-0.3,0.85,-0.12,-0.22,0.95,-0.04);bunch(k,0.24,0.85,-0.04,r,1)}
  else if(mark==='ruin'){stone([0.34,0.29,0.22]);for(let i=0;i<9;i++){const x=-2+i*0.45;k.box(x,0,-0.25,x+0.44,0.3+r()*(i<3?2.2:0.9),0.2)}for(let i=0;i<5;i++)k.box(-2.1,0,0.2+i*0.4,-1.65,0.2+r()*1.4,0.58+i*0.4);
    for(let i=0;i<(lod?6:14);i++){k.mat(ROCK,{color:[0.3,0.26,0.2],seed:r()});k.sphere(r()*3-1.5,0.05,0.4+r()*1.4,0.2+r()*0.25,0.16,0.2+r()*0.2,{seg:6,rings:4})}if(trees)for(let i=0;i<6;i++)strew(k,r,[r()*3.6-1.8,0.25,r()*1.6-0.2],0.4,0.3,lod?20:60,0.11,CROWN)}
  else if(mark==='marketree'){stone([0.5,0.45,0.35]);k.lathe([[1.5,0],[1.5,0.45],[1.25,0.45]],14);k.mat(PAINT,{color:[0.12,0.07,0.04]});k.disc(0,0.4,0,1.25,14);if(trees)tree(0.4,2.4,3.2)}
  else if(mark==='bellpost'){stone();k.cyl(0,0,0,1.1,0.95,0.4,10);wood(DARKWOOD);for(const x of [-0.8,0.8])post(x,0,3.6,0.12,0.4);k.box(-1.1,3.7,-0.14,1.1,3.96,0.14);k.mat(TILE,{color:[0.36,0.1,0.045]});k.gable(-1.15,-0.5,1.15,0.5,3.96,0.55,{over:0.15});k.mat(GADINIUM,{color:HEM});k.lathe([[0.5,2.7],[0.4,2.8],[0.32,3.2],[0.2,3.45],[0.01,3.5]],14);iron();k.tube([[0,3.5,0],[0,3.75,0]],0.04,{seg:5});cloth(KOSH[2]);k.tube([[0,2.7,0],[0.05,1.3,0]],0.02,{seg:4})}
  else if(mark==='dyeracks'){wood();for(const z of [-1.6,0.6]){for(const x of [-3.6,0,3.6])post(x,z,3.4,0.07);k.tube([[-3.7,3.3,z],[3.7,3.3,z]],0.05,{seg:5});for(let i=0;i<9;i++){const x=-3.3+i*0.78;if(Math.abs(x)<0.2)continue;cloth(pick([[0.55,0.03,0.22],[0.02,0.28,0.3],[0.66,0.45,0.04],[0.05,0.09,0.42],[0.5,0.04,0.03],[0.2,0.05,0.35]]));const q=r()*0.7;k.sheet([0,1,2,3].map(j=>[0,1].map(u=>[x+u*0.68-0.02*j,3.3-j*(0.75+q*0.2),z+Math.sin(j*2+u)*0.05])),{wind:(u,v)=>v*0.09})}}
    for(const x of [-2,1.6])put(x,0,2.1,0,townmark({mark:'dyevat',seed:seed+x*3|0,lod}))}
  else if(mark==='sphere'){stone([0.66,0.63,0.55]);for(let i=0;i<3;i++)k.cyl(0,i*0.22,0,2.2-i*0.45,2.2-i*0.45,0.22,16);k.cyl(0,0.66,0,0.3,0.2,1.3,12);k.mat(GADINIUM,{color:HEM});for(const [ax,q] of [[0,0],[1,0.4],[2,-0.5],[3,1.2]]){const P=[];for(let i=0;i<=32;i++){const a=i/32*TAU,c=Math.cos(a),sn=Math.sin(a);P.push(ax===0?[c*1.15,3.1,sn*1.15]:ax===1?[c*1.15,3.1+sn*1.15*Math.cos(q),sn*1.15*Math.sin(q)]:ax===2?[sn*1.15*Math.sin(q),3.1+c*1.15,sn*1.15*Math.cos(q)]:[c*1.15*Math.cos(q),3.1+sn*1.15,c*1.15*Math.sin(q)])}k.tube(P,0.035,{seg:5,caps:false})}k.sphere(0,3.1,0,0.32,0.32,0.32,{seg:14,rings:9});for(const s of [-1,1])k.sphere(s*0.9,3.1+s*0.4,s*0.3,0.11,0.11,0.11,{seg:8,rings:5})}
  else if(mark==='column'){const M=()=>k.mat(MARBLE,{color:PALEMARBLE,seed:r()});M();for(let i=0;i<3;i++)k.box(-2+i*0.4,i*0.3,-2+i*0.4,2-i*0.4,i*0.3+0.3,2-i*0.4);k.box(-0.8,0.9,-0.8,0.8,2.1,0.8);k.box(-0.95,2.1,-0.95,0.95,2.3,0.95);k.lathe([[0.55,2.3],[0.5,2.55],[0.42,8.4],[0.68,8.8],[0.7,9.0]],lod?10:18);k.box(-0.75,9.0,-0.75,0.75,9.25,0.75);k.mat(GADINIUM,{color:HEM});k.sphere(0,9.9,0,0.55,0.55,0.55,{seg:16,rings:10});for(let i=0;i<12;i++){const a=i/12*TAU;k.tube([[Math.cos(a)*0.6,9.9+Math.sin(a)*0.6,0],[Math.cos(a)*1.05,9.9+Math.sin(a)*1.05,0]],t=>0.06*(1-t)+0.008,{seg:4})}}
  else if(mark==='stable'){wood();for(const x of [-5,-1.7,1.7,5])for(const z of [-2.6,2.6])post(x,z,2.9,0.13);stone();k.box(-5.1,0,2.5,5.1,1.7,2.9);wood();k.box(-5.1,1.7,2.6,5.1,2.9,2.75);for(const x of [-1.7,1.7])k.box(x-0.07,0,-0.6,x+0.07,1.4,2.5);roof(10.2,5.4,2.9,1.5);
    for(let i=0;i<9;i++){k.mat(CLOTH,{color:[0.55,0.42,0.12],seed:r()});const x=2.4+(i%3)*0.75,y=(i/3|0)*0.5;k.box(x-0.35,y,1.3,x+0.33,y+0.48,2.3)}for(const x of [-3.4,0]){wood(DARKWOOD);k.box(x-1,0.45,1.9,x+1,0.95,2.4);k.mat(PAINT,{color:[0.05,0.1,0.12]});k.box(x-0.9,0.92,1.98,x+0.9,0.96,2.32)}}
  else if(mark==='forge'){stone(SOOT);k.box(-3.6,0,0.6,3.6,2.6,2.8);k.box(0.4,0,-0.4,2.8,1.0,0.6);k.mat(FADDRAS,{y:0.3,color:[1,0.3,0.06]});k.box(0.8,1.0,-0.2,2.4,1.12,0.45);stone(SOOT);k.box(0.9,1.9,-0.3,2.3,2.6,0.6);k.box(1.2,2.6,0.2,2.0,6.2,1.0);k.box(1.1,6.2,0.1,2.1,6.45,1.1);
    wood(DARKWOOD);for(const x of [-3.5,3.5])post(x,-2.6,2.7,0.12);k.mat(LEAD,{color:[0.12,0.13,0.16]});k.quad([4,2.7,-3],[-4,2.7,-3],[-4,3.5,0.7],[4,3.5,0.7]);k.quad([4,3.5,0.7],[-4,3.5,0.7],[-4,2.7,-3],[4,2.7,-3]);put(-1,0,-1.6,0,townmark({mark:'anvil',seed,lod}));put(-2.8,0,0.1,0,townmark({mark:'weaponrack',seed,lod}));put(3.2,0,-1,0,barrel({seed,lod}))}
  else if(mark==='keel'){wood([0.34,0.22,0.11]);k.box(-6.4,0.7,-0.16,6.4,1.0,0.16);for(const x of [-4,0,4]){stone();k.box(x-0.4,0,-1.2,x+0.4,0.7,1.2)}wood([0.34,0.22,0.11]);for(let i=0;i<13;i++){const x=-6+i,w=2.6*Math.sin((i+1)/14*Math.PI)**0.6;for(const s of [-1,1])k.tube([[x,0.95,0],[x,1.15,s*w*0.6],[x,2.0,s*w*0.95],[x,3.3,s*w]],t=>0.11-t*0.04,{seg:5})}
    for(const s of [-1,1])for(let j=0;j<3;j++)k.tube(Array.from({length:13},(_,i)=>[-6+i,1.2+j*0.5,s*2.6*Math.sin((i+1)/14*Math.PI)**0.6*(0.66+j*0.14)]),0.055,{seg:4});for(const x of [-6.4,6.4])k.tube([[x,0.8,0],[x*1.1,4.2,0]],0.14,{seg:6});
    for(const x of [-3,2.5])for(const z of [-3.2,-2.2])post(x,z,1.9,0.05);k.box(-3.2,1.9,-3.3,2.8,2.0,-2.1);coil(k,4.6,0,-2.8,0.45,5,r)}
  else if(mark==='vats'){for(const [x,z,c] of [[-3,-1.4,[0.16,0.07,0.02]],[0,-1.4,[0.05,0.035,0.015]],[3,-1.4,[0.28,0.19,0.07]],[-1.5,1.5,[0.09,0.04,0.015]],[1.8,1.6,[0.2,0.2,0.16]]]){stone([0.28,0.24,0.18]);k.lathe([[1.3,0],[1.25,0.7],[1.05,0.72],[1.0,0.5]],14,{x,z});k.mat(PAINT,{color:c});k.disc(x,0.55,z,1.04,14)}
    wood();for(const x of [-4.6,4.6])post(x,3,2.7,0.08);k.tube([[-4.7,2.6,3],[4.7,2.6,3]],0.05,{seg:5});for(let i=0;i<8;i++){const x=-3.9+i*1.1;k.mat(MAT.HIDE??CLOTH,{color:pick([[0.26,0.13,0.06],[0.36,0.24,0.13],[0.16,0.09,0.05]]),seed:r()});k.sheet([[[x-0.2,2.6,3],[x+0.2,2.6,3]],[[x-0.45,1.9,3.03],[x+0.45,1.95,3.03]],[[x-0.3,0.9+r()*0.3,3],[x+0.35,1.0+r()*0.3,3]]])}}
  else if(mark==='gazebo'){stone([0.66,0.6,0.48]);k.cyl(0,0,0,3.1,3.0,0.35,8);for(let i=0;i<8;i++){const a=(i+0.5)/8*TAU;k.lathe([[0.2,0.35],[0.14,0.55],[0.12,3.1],[0.2,3.3]],8,{x:Math.cos(a)*2.6,z:Math.sin(a)*2.6})}k.lathe([[2.85,3.3],[2.85,3.55],[2.5,3.6]],16);k.mat(TILE,{color:[0.56,0.22,0.055],seed:r()});k.lathe([[3.1,3.55],[2.0,4.4],[0.6,5.1],[0.01,5.3]],16);k.mat(GADINIUM,{color:HEM});k.sphere(0,5.5,0,0.18,0.24,0.18,{seg:8,rings:6});put(0,0.35,0,0,bench({seed,lod,marble:true}));for(let i=0;i<4;i++){const a=i/4*TAU;bunch(k,Math.cos(a)*3.0,0.3,Math.sin(a)*3.0,r,lod)}}
  else if(mark==='washhouse'){stone();k.box(-3.6,0,-1.1,3.6,0.75,1.1);k.mat(WATER,{y:0,color:[0.012,0.09,0.09]});k.box(-3.35,0.74,-0.85,3.35,0.77,0.85);stone();k.box(-4.2,0,1.9,4.2,2.8,2.3);wood();for(const x of [-4,0,4])post(x,-2.2,2.8,0.13);roof(8.6,4.8,2.8,1.4);
    for(let i=0;i<5;i++){cloth(pick([[0.66,0.62,0.52],[0.3,0.4,0.5],[0.5,0.2,0.15]]));k.box(-2.9+i*1.35,0.76,-1.15,-2.3+i*1.35,0.86,-0.8)}for(const x of [-3,3])put(x,0,1.4,0,goods({seed,lod:1}))}
  // ---- the harbor's own: a treadwheel crane, goods waiting under a tarpaulin, nets on a rack, the catch
  else if(mark==='crane'){stone([0.40,0.35,0.27]);k.box(-1.15,0,-1.15,1.15,0.5,1.15,{bevel:0.05});wood([0.30,0.20,0.11]);
    for(const x of [-0.5,0.5])k.tube([[x*1.5,0.5,-0.9],[x*0.5,5.6,0]],0.12,{seg:4});for(const x of [-0.5,0.5])k.tube([[x*1.5,0.5,0.9],[x*0.5,5.6,0]],0.12,{seg:4});k.box(-0.42,5.45,-0.2,0.42,5.75,0.2);k.box(-0.62,2.6,-0.62,0.62,2.74,0.62);
    wood([0.36,0.24,0.13]);k.tube([[0,3.0,-1.5],[0,5.7,0.1],[0,8.1,3.7]],t=>0.15-t*0.05,{seg:6});k.tube([[0,2.7,0.2],[0,6.9,1.9]],0.06,{seg:4});
    // the wheel a man walks in to wind it
    wood();for(const x of [-1.02,-0.72]){k.tube(ring(0.98,1.55,lod?10:18,0,0).map(([a,,b])=>[x,1.62+a,b]),0.05,{seg:4,caps:false});for(let i=0;i<4;i++){const q=i/4*Math.PI;k.tube([[x,1.62+Math.cos(q)*0.95,Math.sin(q)*0.95],[x,1.62-Math.cos(q)*0.95,-Math.sin(q)*0.95]],0.028,{seg:3})}}
    if(!lod)for(let i=0;i<20;i++){const q=i/20*TAU;k.box(-1.0,1.62+Math.cos(q)*0.95-0.015,Math.sin(q)*0.95-0.05,-0.74,1.62+Math.cos(q)*0.95+0.015,Math.sin(q)*0.95+0.05)}k.tube([[-1.15,1.62,0],[0.7,1.62,0]],0.07,{seg:6});
    k.mat(TIMBER,{color:[0.30,0.24,0.14]});k.tube([[0,1.7,0.08],[0,5.8,0.12],[0,8.05,3.72]],0.022,{seg:3});k.tube([[0,8.05,3.75],[0.03,2.95,3.75]],0.022,{seg:3});for(const s of [-1,1])k.tube([[0.03,2.95,3.75],[s*0.42,2.25,3.75]],0.016,{seg:3});
    iron();k.cyl(0,7.93,3.7,0.13,0.13,0.1,8);cloth([0.40,0.33,0.21]);k.box(-0.5,1.7,3.38,0.5,2.28,4.1,{bevel:0.12});k.mat(TIMBER,{color:[0.30,0.24,0.14]});for(const x of [-0.26,0.26])k.tube([[x,1.68,3.36],[x,2.3,3.36],[x,2.3,4.12],[x,1.68,4.12]],0.014,{seg:3});
    put(1.75,0,0.55,0.3,crate({seed,lod}))}
  else if(mark==='cargo'){const c=pick([[0.20,0.16,0.10],[0.10,0.14,0.17],[0.25,0.12,0.07]]);for(const [x,y,z,q] of [[-1.15,0,-0.3,0.06],[-1.1,0,0.62,-0.08],[-0.2,0,-0.25,0.02],[-0.72,0.62,-0.2,0.2],[-0.15,0,0.65,0.1]])put(x,y,z,q,crate({seed:seed+(x*7|0)+9,lod}));
    for(const [x,z] of [[0.75,-0.35],[1.5,-0.25],[1.15,0.42]])put(x,0,z,x,barrel({seed:seed+(x*5|0),lod}));k.push({x:1.6,y:1.32,z:-0.32});k._mul([0,-1,0,0,1,0,0,0,0,0,1,0]);k.add(barrel({seed:seed+5,lod}));k.pop();
    cloth(c);const top=(u,v)=>[-1.72+u*1.95,[0.12,0.84,1.42,1.36,0.80,0.2][v]-Math.abs(u-0.45)*0.35+Math.sin(u*9+v)*0.03,[-1.02,-0.78,-0.5,0.2,1.05,1.24][v]];if(lod<1)k.sheet([0,1,2,3,4,5].map(v=>[0,0.25,0.5,0.75,1].map(u=>top(u,v))),{wind:(u,v)=>v>0.8?0.02:0.004});
    k.mat(TIMBER,{color:[0.34,0.27,0.16]});for(const u of [0.25,0.75])k.tube([0,1,2,3,4,5].map(v=>{const p=top(u,v);return [p[0],p[1]+0.02,p[2]]}),0.016,{seg:3});sack(k,0.55,0,1.0,0.27,r,lod);sack(k,1.05,0,1.12,0.24,r,lod);sack(k,0.82,0.42,1.06,0.22,r,lod);coil(k,1.75,0,0.95,0.3,4,r)}
  else if(mark==='netrack'){wood([0.28,0.2,0.12]);for(const x of [-1.9,0,1.9]){k.tube([[x,0,-0.45],[x+0.04,2.35,0]],0.045,{seg:5});k.tube([[x,0,0.45],[x-0.04,2.35,0]],0.045,{seg:5})}k.tube([[-2.15,2.28,0],[0,2.24,0],[2.15,2.3,0]],0.04,{seg:5});
    // netting: meshes of cord, looped over the pole and trailing on the stones
    k.mat(CLOTH,{color:pick([[0.16,0.14,0.09],[0.10,0.15,0.15],[0.20,0.12,0.07]]),seed:r()});const N=(u,v)=>[-1.95+u*3.9,2.32-Math.abs(v)*(1.75+0.28*Math.sin(u*8)),v*0.62+Math.sin(u*13)*0.05];
    const n=lod?7:17;for(let i=0;i<=n;i++)for(const s of lod?[1]:[-1,1])k.tube([0,0.33,0.66,1].map((v,j)=>N(Math.min(1,Math.max(0,(i+(j&1?0.5:0)*s)/n)),v*s)),0.009,{seg:3,caps:false});for(const s of [-1,1])for(let j=1;j<(lod?3:8);j++)k.tube(Array.from({length:10},(_,i)=>N(i/9,s*j/(lod?3:7))),0.008,{seg:3,caps:false});
    for(let i=0;i<(lod?0:9);i++){const p=N(i/8,1);k.mat(TIMBER,{color:[0.45,0.25,0.10],seed:r()});k.sphere(p[0],p[1],p[2]+0.03,0.07,0.05,0.05,{seg:6,rings:4})}
    basket(k,-1.2,0,0.95,[0.30,0.36,0.40],r,1);basket(k,-0.55,0,1.0,[0.34,0.38,0.40],r,1);coil(k,1.3,0,0.95,0.26,4,r)}
  else if(mark==='catch'){   // a skiff turned over for its caulking, creels and pots beside it
    const H=[0.22,0.09,0.03],row=t=>{const w=0.62*Math.sin(Math.min(1,Math.max(0,t*0.86+0.07))*Math.PI)**0.7,x=-1.9+t*3.8;return [-1,-0.72,-0.3,0,0.3,0.72,1].map(q=>[x,0.1+(1-q*q)*0.52+0.07*Math.abs(t-0.5),q*w])};
    k.mat(TIMBER,{color:pick([[0.09,0.20,0.27],[0.30,0.09,0.04],[0.36,0.30,0.20]]),seed:r()});const rows=(lod?[0,0.25,0.5,0.75,1]:[0,0.08,0.2,0.35,0.5,0.65,0.8,0.92,1]).map(row);k.sheet(rows);k.mat(TIMBER,{color:H});k.tube(rows.map(q=>[q[3][0],q[3][1]+0.02,0]),0.045,{seg:4});for(const e of [0,6])k.tube(rows.map(q=>q[e]),0.035,{seg:4});
    for(const x of [-0.9,0.9]){wood();k.box(x-0.06,0,-0.7,x+0.06,0.14,0.7)}
    for(let i=0;i<4;i++){const x=-1.5+i*0.62,y=i===3?0.36:0,xx=i===3?-0.9:x;k.mat(TIMBER,{color:[0.33,0.24,0.13],seed:r()});for(let j=0;j<(lod?3:6);j++)k.tube(Array.from({length:7},(_,q)=>[xx-0.24+j*0.48/(lod?2:5),y+Math.sin(q/6*Math.PI)*0.34+0.02,1.15-Math.cos(q/6*Math.PI)*0.22]),0.012,{seg:3});for(const [a,b] of [[0.02,-0.22],[0.02,0.22],[0.26,-0.15],[0.26,0.15],[0.36,0]])k.tube([[xx-0.26,y+a,1.15+b],[xx+0.26,y+a,1.15+b]],0.012,{seg:3})}
    basket(k,1.15,0,1.05,[0.36,0.42,0.46],r,lod);basket(k,1.7,0,0.95,[0.34,0.40,0.45],r,lod)}
  else if(mark==='nets'){wood();for(const x of [-4.4,0,4.4]){post(x,0,3.0,0.07);k.tube([[x,2.9,0],[x,0,-0.8]],0.04,{seg:5})}k.tube([[-4.5,2.95,0],[4.5,2.95,0]],0.04,{seg:5});cloth([0.14,0.12,0.075]);const sag=(u,v)=>[-4.3+u*8.6,2.9-v*(2.3+Math.sin(u*9)*0.3),Math.sin(v*3)*0.35+Math.sin(u*17)*0.08*v];
    for(let i=0;i<=28;i++)k.tube([0,1,2,3,4].map(j=>sag(i/28,j/4)),0.012,{seg:3,caps:false});for(let j=1;j<=8;j++)k.tube(Array.from({length:15},(_,i)=>sag(i/14,j/8)),0.012,{seg:3,caps:false});for(let i=0;i<9;i++){k.mat(TIMBER,{color:[0.45,0.25,0.08]});const p=sag((i+0.5)/9,1);k.sphere(p[0],p[1],p[2],0.11,0.11,0.11,{seg:7,rings:5})}put(-2,0,1.2,0,barrel({seed,lod}));put(2.6,0,1.0,0,crate({seed,lod}));coil(k,1,0,1.4,0.4,4,r)}
  else if(mark==='washline'){}
  return k.build();
}
// the city guard's house, in their deep red and gray
export function guardhouse({seed=1,lod=0}={}){
  const k=kit(),r=rng(seed);
  k.mat(STONE,{color:GRAY,seed:r()});k.box(-3.6,0,-1.6,3.6,0.5,2.9);
  k.mat(PLASTER,{color:DEEPRED,seed:r()});k.win({bay:2.4,floor:3.3,wall:6.6,kind:4});k.box(-3.3,0.5,-1.3,3.3,6.0,2.7,{faces:'wens'});k.win(null);
  k.mat(STONE,{color:GRAY,seed:r()});for(const x of [-3.3,3.05])for(const z of [-1.38,2.53])k.box(x,0.4,z,x+0.27,6.0,z+0.27);k.box(-3.55,3.45,-1.5,3.55,3.75,2.9);k.box(-3.55,6.0,-1.55,3.55,6.45,2.95);
  for(let x=-3.5;x<3.3;x+=1.15)for(const z of [-1.5,2.65])k.box(x,6.45,z,x+0.6,7.05,z+0.28);for(let z=-0.4;z<2.3;z+=1.15)for(const x of [-3.55,3.27])k.box(x,6.45,z,x+0.28,7.05,z+0.6);
  k.mat(STONE,{color:GRAY});k.box(-1.0,0.5,-1.45,-0.7,3.0,-1.3);k.box(0.7,0.5,-1.45,1.0,3.0,-1.3);k.box(-1.15,2.9,-1.5,1.15,3.3,-1.3);k.mat(TIMBER,{color:DARKWOOD});k.box(-0.7,0.5,-1.36,0.7,2.9,-1.31);
  k.mat(GADINIUM,{color:HEM});k.sphere(0,4.9,-1.33,0.55,0.62,0.07,{seg:12,rings:7});
  k.push({x:3.38,y:4.55,z:-1.38});hangingSign(k,'h.guard',{lamp:true});k.pop();
  for(const x of [-2.2,2.2]){k.mat(CLOTH,{color:[0.42,0.025,0.02],seed:r()});k.sheet([[[x-0.5,5.8,-1.45],[x+0.5,5.8,-1.45]],[[x-0.5,4.2,-1.5],[x+0.5,4.2,-1.5]],[[x-0.5,2.8,-1.46],[x+0.5,2.8,-1.46]]],{wind:(u,v)=>v*0.05});k.mat(CLOTH,{color:[0.45,0.45,0.46]});k.sheet([[[x-0.51,4.5,-1.52],[x+0.51,4.5,-1.52]],[[x-0.51,4.15,-1.53],[x+0.51,4.15,-1.53]]])}
  for(const x of [-1.5,1.5]){k.mat(PAINT,{color:IRON});k.box(x-0.03,2.55,-1.75,x+0.03,2.6,-1.3);k.mat(FADDRAS,{y:0.22,color:[1,0.16,0.07]});k.box(x-0.12,2.22,-1.86,x+0.12,2.52,-1.62)}
  k.mat(TIMBER,{color:WOOD});for(const x of [-3.0,3.0]){for(let i=0;i<3;i++)k.tube([[x-0.25+i*0.25,0.5,-1.75],[x-0.25+i*0.25,2.9,-1.45]],0.025,{seg:5});k.box(x-0.4,1.5,-1.68,x+0.4,1.58,-1.58)}
  return k.build();
}
// into a new quarter: an arch over a narrow road, a pair of pillars by a broad one. w: between the two feet; color: the quarter's cloth
export function gateway({seed=1,lod=0,w=10,arch=false,color=KOSH[0],stone=[0.55,0.49,0.38],marble=false,name=null,back=null}={}){
  const k=kit(),r=rng(seed),hw=w/2,M=()=>k.mat(marble?MARBLE:STONE,{color:marble?PALEMARBLE:stone,seed:r()});
  for(const s of [-1,1]){const x=s*hw;M();k.box(x-0.55,-0.6,-0.55,x+0.55,0.7,0.55);k.box(x-0.4,0.7,-0.4,x+0.4,5.2,0.4);k.box(x-0.52,5.2,-0.52,x+0.52,5.55,0.52);
    if(!arch){k.mat(GADINIUM,{color:HEM});k.sphere(x,6.0,0,0.36,0.45,0.36,{seg:10,rings:7})}
    k.mat(CLOTH,{color,seed:r()});for(const d of [-1,1])k.sheet([[[x-0.3,4.9,d*0.43],[x+0.3,4.9,d*0.43]],[[x-0.3,3.6,d*0.47],[x+0.3,3.6,d*0.47]],[[x-0.3,2.3,d*0.44],[x+0.3,2.3,d*0.44]]],{wind:(u,v)=>v*0.04})}
  if(arch){const n=lod?8:16,y=t=>5.2+Math.sin(t*Math.PI)*1.3;M();for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,xa=-hw+a*w,xb=-hw+b*w,A=[xa,y(a)],B=[xb,y(b)],t=0.55;
      for(const [z,f] of [[-0.35,1],[0.35,-1]]){const q=[[B[0],B[1],z],[A[0],A[1],z],[A[0],A[1]+t,z],[B[0],B[1]+t,z]];k.quad(...(f>0?q:q.slice().reverse()))}
      k.quad([xa,A[1],-0.35],[xb,B[1],-0.35],[xb,B[1],0.35],[xa,A[1],0.35]);k.quad([xa,A[1]+t,0.35],[xb,B[1]+t,0.35],[xb,B[1]+t,-0.35],[xa,A[1]+t,-0.35])}
    k.mat(GADINIUM,{color:HEM});k.sphere(0,7.4,0,0.3,0.36,0.3,{seg:10,rings:7})}
  // the quarter's name: hung under the crown of an arch, or across the pillar on the walker's right
  for(const [key,yaw] of [[name,0],[back,Math.PI]]){if(!key)continue;k.push({yaw});
    const x=arch?0:-hw,y=arch?5.72:4.3,sw=arch?Math.min(3.4,w-2.4):2.5,sh=sw/5.95,z=arch?-0.06:-0.56;
    k.mat(TIMBER,{color:DARKWOOD,seed:r()});k.box(x-sw/2-0.08,y-sh/2-0.07,z,x+sw/2+0.08,y+sh/2+0.07,arch?0:-0.42);
    if(arch){k.mat(PAINT,{color:IRON});for(const q of [-sw*0.36,sw*0.36])k.box(q-0.015,y+sh/2,-0.04,q+0.015,6.46,-0.01)}
    signFace(k,key,x,y,z-0.012,sw,sh);k.pop()}
  return k.build();
}

/* ---------- helmets, signs, notice boards and the curiosities ---------- */
// an open-faced helmet, its face toward -z, resting on y: dome, brow band, nasal, cheek plates, neck flare and a crest
export function helmet(k,x,y,z,s=1,{metal=[0.42,0.46,0.52],crest=[0.55,0.03,0.02]}={}){
  const keep=[k.id,k.color,k.y,k.ao],r=0.14*s,face=Math.PI*1.5,open=0.8;k.push({x,y,z});
  k.mat(WIVER,{color:metal});k.lathe([[r,r*0.85],[r*0.97,r*1.25],[r*0.78,r*1.65],[r*0.45,r*1.9],[0.001,r*1.98]],12);
  k.lathe([[r*1.22,0],[r*1.04,r*0.3],[r,r*0.85]],10,{arc:[face+open,face+Math.PI*2-open],sides:false});
  k.mat(PAINT,{color:[0.012,0.01,0.009]});k.sphere(0,r*0.7,r*0.1,r*0.82,r*0.7,r*0.82,{seg:8,rings:5});
  k.mat(GADINIUM,{color:HEM});k.lathe([[r*1.04,r*0.82],[r*1.07,r*1.0]],12);k.box(-r*0.09,r*0.25,-r*1.1,r*0.09,r*0.95,-r*0.96);
  k.mat(WIVER,{color:metal});for(const q of [-1,1])k.box(q*r*0.48,r*0.08,-r*0.92,q*r*0.82,r*0.82,-r*0.72);
  k.mat(CLOTH,{color:crest});const c=i=>{const a=0.5+i/8*2.5;return [0,r*0.95+Math.sin(a)*r*0.98,-Math.cos(a)*r*0.98]},up=i=>{const p=c(i),h=1.5-Math.abs(i-3)*0.04;return [0,r*0.95+(p[1]-r*0.95)*h,p[2]*h]};
  for(let i=0;i<8;i++){k.quad(c(i),c(i+1),up(i+1),up(i));k.quad(c(i+1),c(i),up(i),up(i+1))}
  k.pop();[k.id,k.color,k.y,k.ao]=keep;
}
const signPost=(k,x,z,h,t=0.08)=>k.box(x-t,0,z-t,x+t,h,z+t);
// a lettered face on both sides of a slab centered at (0,y,0)
function twoSided(k,key,y,w,h,d,o){for(const yaw of [0,Math.PI]){k.push({yaw});signFace(k,key,0,y,-d-0.012,w,h,o);k.pop()}}
// a freestanding sign: 'stele' a marble slab with carved letters, 'post' a painted board on two posts (walk under it), 'plate' a street plate
export function citySign({key='square',form='stele',seed=1,lod=0,w}={}){
  if(form==='hung')return hungSign({key,w,lod,lean:(rng(seed)()-0.5)*0.07});
  const k=kit(),r=rng(seed);
  if(form==='stele'){const w=2.9,M=(c=PALEMARBLE)=>k.mat(MARBLE,{color:c,seed:r()});
    M();k.box(-w/2-0.25,0,-0.34,w/2+0.25,0.22,0.34);k.box(-w/2-0.1,0.22,-0.24,w/2+0.1,0.62,0.24);k.box(-w/2,0.62,-0.11,w/2,1.55,0.11,{bevel:0.025});
    M([0.74,0.71,0.64]);k.box(-w/2-0.12,1.55,-0.17,w/2+0.12,1.7,0.17,{bevel:0.03});k.mat(GADINIUM,{color:HEM});k.sphere(0,1.84,0,0.13,0.15,0.13,{seg:10,rings:7});
    twoSided(k,key,1.09,w-0.16,(w-0.16)/5.95,0.11,{color:[0.74,0.71,0.64]});}
  else if(form==='post'){k.mat(TIMBER,{color:DARKWOOD,seed:r()});for(const x of [-1.6,1.6]){signPost(k,x,0,3.35,0.09);k.box(x-0.14,3.35,-0.14,x+0.14,3.45,0.14)}k.box(-1.68,3.14,-0.06,1.68,3.22,0.06);
    k.mat(TIMBER,{color:WOOD,seed:r()});k.box(-1.35,2.55,-0.045,1.35,3.06,0.045);k.mat(PAINT,{color:IRON});for(const x of [-1.0,1.0])k.box(x-0.012,3.04,-0.012,x+0.012,3.16,0.012);
    twoSided(k,key,2.805,2.62,0.45,0.045);
    // and its picture hung out from each post, for whoever comes along the other way
    if(hangKey(key))for(const q of [-1,1]){k.push({x:q*1.6,y:3.62,yaw:-q*Math.PI/2});k.mat(TIMBER,{color:DARKWOOD,seed:r()});k.box(-0.07,-0.3,-0.08,0.07,0.3,0.08);k.push({z:-0.08});hangingSign(k,hangKey(key),{w:0.88,gap:0.12,lean:(r()-0.5)*0.06,plain:lod>0});k.pop();k.pop()}}
  // where the village's cart calls: a stout post by the road with its picture hung out over it, a lantern under the arm
  else if(form==='stop'){k.mat(TIMBER,{color:DARKWOOD,seed:r()});signPost(k,0,0,3.5,0.1);k.box(-0.15,3.5,-0.15,0.15,3.6,0.15);k.push({y:3.05,z:-0.1});hangingSign(k,hangKey(key),{w:1.06,gap:0.14,lean:(r()-0.5)*0.05,lamp:true,plain:lod>0});k.pop();
    k.mat(TIMBER,{color:WOOD,seed:r()});k.box(-0.62,0.42,0.16,0.62,0.48,0.52);for(const s of [-1,1])k.box(s*0.5-0.05,0,0.2,s*0.5+0.05,0.42,0.48)}
  else{k.mat(PAINT,{color:IRON});k.cyl(0,0,0,0.11,0.09,0.12,8);k.cyl(0,0,0,0.04,0.035,2.62,7);k.mat(GADINIUM,{color:HEM});k.sphere(0,3.07,0,0.05,0.06,0.05,{seg:7,rings:5});
    k.mat(PAINT,{color:[0.55,0.45,0.2]});k.box(-0.86,2.62,-0.025,0.86,3.0,0.025);twoSided(k,key,2.81,1.66,0.33,0.025);
    // where the carriages call, a painted carriage hangs beside the pole
    if(key.startsWith('c.')){k.push({y:2.5,z:-0.03});hangingSign(k,'h.carriage',{w:0.74,gap:0.08,plain:true});k.pop()}}
  return k.build();
}
// a blank notice board under a little roof, a few old scraps round its edges and the middle left free. The panel's face is at z=0,
// its middle BOARD.y up, BOARD.w x BOARD.h
export const BOARD={y:1.45,w:1.7,h:1.2};
export function noticeBoard({seed=1}={}){
  const k=kit(),r=rng(seed),{y,w,h}=BOARD;
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});for(const x of [-w/2-0.07,w/2+0.07])signPost(k,x,0.05,y+h/2+0.3,0.07);
  for(const dy of [-h/2-0.09,h/2+0.02])k.box(-w/2,y+dy,-0.03,w/2,y+dy+0.07,0.1);
  for(let i=0;i<7;i++){k.mat(TIMBER,{color:tint([0.34,0.22,0.11],0.8+r()*0.4),seed:r()});const x=-w/2+i*w/7;k.box(x+0.004,y-h/2,0,x+w/7-0.004,y+h/2,0.06)}
  k.mat(TILE,{color:[0.34,0.1,0.045],seed:r()});k.gable(-w/2-0.2,-0.14,w/2+0.2,0.24,y+h/2+0.3,0.26,{over:0.12});
  // the scraps: paper torn and faded, some with a little drawing
  const spots=[[-0.7,0.42],[-0.72,-0.05],[-0.66,-0.43],[0.68,0.38],[0.72,-0.38],[0.2,0.52],[-0.25,-0.5]];
  for(let i=0;i<spots.length;i++){if(r()<0.2)continue;const [a,b]=spots[i],sw=0.08+r()*0.04,sh=0.05+r()*0.035,q=(r()-0.5)*0.05,x=a,Y=y+b,z=-0.006-i*0.0006;
    k.mat(PAINT,{color:[[0.66,0.57,0.38],[0.58,0.50,0.34],[0.72,0.66,0.50],[0.55,0.42,0.28]][r()*4|0],seed:r()});k.quad([x+sw,Y-sh-q,z],[x-sw,Y-sh+q,z],[x-sw*0.94,Y+sh+q,z],[x+sw,Y+sh*0.8-q,z]);
    if(r()<0.6){k.mat(PAINT,{color:[[0.25,0.04,0.02],[0.03,0.08,0.22],[0.04,0.12,0.05]][r()*3|0]});for(let j=0;j<3;j++)k.sphere(x+(r()-0.5)*sw,Y+(r()-0.5)*sh,z-0.001,sw*(0.15+r()*0.2),sh*(0.15+r()*0.3),0.002,{seg:6,rings:3})}
    k.mat(WIVER,{color:[0.3,0.32,0.36]});k.sphere(x,Y+sh*0.75,z-0.006,0.012,0.012,0.01,{seg:5,rings:3})}
  return k.build();
}

// a gadoscope: a long brass tube in three drawn lengths on a three-legged stand, a small finder along it, on a stone footing
function gadoscope(k,r){
  k.mat(STONE,{color:[0.42,0.36,0.27],seed:r()});k.cyl(0,-0.4,0,0.85,0.8,0.52,10);
  k.mat(TIMBER,{color:DARKWOOD,seed:r()});for(let i=0;i<3;i++){const a=i*TAU/3+0.5;k.tube([[Math.cos(a)*0.55,0.12,Math.sin(a)*0.55],[Math.cos(a)*0.05,1.32,Math.sin(a)*0.05]],0.035,{seg:6});k.mat(GADINIUM,{color:HEM});k.sphere(Math.cos(a)*0.55,0.14,Math.sin(a)*0.55,0.045,0.04,0.045,{seg:6,rings:4});k.mat(TIMBER,{color:DARKWOOD})}
  k.mat(GADINIUM,{color:HEM});k.cyl(0,1.26,0,0.09,0.07,0.14,10);k.sphere(0,1.46,0,0.075,0.09,0.075,{seg:10,rings:6});
  const dir=(t)=>[0,1.5+t*0.5,-t*0.86],tube=(a,b,rad,c)=>{k.mat(GADINIUM,{color:c});k.tube([dir(a),dir(b)],rad,{seg:12,caps:true})};
  tube(-0.55,0.05,0.07,HEM);tube(0.05,0.55,0.095,[0.80,0.60,0.26]);tube(0.55,1.0,0.12,HEM);for(const t of [-0.55,0.05,0.55,0.98])tube(t,t+0.04,t>0.9?0.14:t>0.5?0.13:0.105,[0.55,0.38,0.14]);
  tube(-0.66,-0.55,0.035,[0.25,0.16,0.07]);k.mat(GLASS,{color:[0.25,0.4,0.5]});k.sphere(...dir(1.035),0.11,0.11,0.03,{seg:12,rings:6});
  k.mat(GADINIUM,{color:HEM});k.tube([[0.13,1.56,0.0],[0.13,1.9,-0.6]],0.028,{seg:8});
}
// a stall of flipper books: little books on a sloped counter, some fanned open mid-flip with a drawn figure on the leaves
function flipStall(k,r){
  const wood=(c=WOOD)=>k.mat(TIMBER,{color:c,seed:r()});
  wood();for(const x of [-1.2,1.2]){signPost(k,x,0.5,2.55,0.05);signPost(k,x,-0.45,0.86,0.05)}
  k.box(-1.25,0.82,-0.55,1.25,0.88,0.55);wood(DARKWOOD);k.box(-1.2,0.2,0.3,1.2,0.82,0.34);k.quad([1.15,0.89,-0.1],[-1.15,0.89,-0.1],[-1.15,1.12,0.45],[1.15,1.12,0.45]);k.quad([-1.15,0.89,-0.1],[1.15,0.89,-0.1],[1.15,1.12,0.45],[-1.15,1.12,0.45]);
  const cols=[[0.45,0.03,0.03],[0.04,0.08,0.30],[0.04,0.18,0.08],[0.55,0.34,0.04],[0.24,0.03,0.26]];
  for(let i=0;i<24;i++){const x=-1.05+(i%8)*0.3,row=i/8|0,y=0.93+row*0.072,z=-0.03+row*0.17;k.mat(PAINT,{color:cols[(i+row)%5],seed:r()});k.box(x-0.09,y,z-0.06,x+0.09,y+0.05,z+0.06);k.mat(PAINT,{color:[0.75,0.68,0.50]});k.box(x-0.082,y+0.012,z-0.066,x+0.082,y+0.038,z-0.06)}
  // two held open on little rests, their leaves fanned
  for(const [x,c] of [[-0.6,0],[0.55,1]]){for(let j=0;j<7;j++){const a=-1.15+j*0.36,h=0.2,L=[x,0.89,-0.36],T=[x+Math.sin(a)*h,0.89+Math.cos(a)*h,-0.36];k.mat(PAINT,{color:j===0||j===6?cols[c]:[0.80,0.74,0.56],seed:r()});
      const A=[L[0],L[1],-0.44],B=[T[0],T[1],-0.44],C=[T[0],T[1],-0.28],D=[L[0],L[1],-0.28];k.quad(A,B,C,D);k.quad(B,A,D,C)}
    k.mat(PAINT,{color:[0.03,0.02,0.015]});const ux=x+0.02,uy=1.02;k.sphere(ux,uy+0.04,-0.447,0.02,0.02,0.003,{seg:8,rings:4});for(const [a,b] of [[[0,0.02],[0,-0.04]],[[0,-0.04],[-0.03,-0.08]],[[0,-0.04],[0.035,-0.07]],[[0,0],[c?0.045:-0.045,c?0.02:-0.01]]])k.tube([[ux+a[0],uy+a[1],-0.447],[ux+b[0],uy+b[1],-0.447]],0.005,{seg:3})}
  // awning
  for(let i=0;i<8;i++){k.mat(CLOTH,{color:i&1?[0.62,0.5,0.3]:[0.05,0.1,0.36],seed:r()});const x0=-1.4+i*0.35,x1=x0+0.35;k.sheet([[[x0,2.62,0.62],[x1,2.62,0.62]],[[x0,2.28,-0.7],[x1,2.28,-0.7]]],{wind:(u,v)=>v*0.01});k.sheet([[[x0,2.28,-0.7],[x1,2.28,-0.7]],[[(x0+x1)/2,2.1,-0.72],[(x0+x1)/2,2.1,-0.72]]],{wind:0.02})}
  wood(DARKWOOD);k.box(-0.9,1.78,-0.52,0.9,2.1,-0.47);signFace(k,'flips',0,1.94,-0.532,1.72,0.29);k.mat(PAINT,{color:IRON});for(const x of [-0.8,0.8])k.box(x-0.008,2.1,-0.5,x+0.008,2.36,-0.49);
}
// the moons without a word: a sloped stone face with the orbits inlaid, each moon a ball of its own color, and a gnomon for the hour
function moonDial(k,r){
  const stone=(c=[0.55,0.50,0.40])=>k.mat(STONE,{color:c,seed:r()});
  stone([0.42,0.36,0.27]);k.cyl(0,0,0,1.55,1.5,0.18,16);k.cyl(0,0.18,0,0.55,0.42,0.75,10);
  k.mat(MARBLE,{color:PALEMARBLE,seed:r()});k.cyl(0,0.93,0,1.05,1.12,0.16,32);
  k.mat(MARBLE,{color:[0.10,0.12,0.22]});k.disc(0,1.094,0,0.95,32);
  k.mat(GADINIUM,{color:HEM});for(const R of [0.36,0.6,0.85])k.tube(ring(R,1.1,36),0.012,{seg:4,caps:false});k.tube(ring(1.0,1.098,36),0.022,{seg:4,caps:false});
  for(let i=0;i<24;i++){const a=i/24*TAU,q=i%6?0.93:0.89;k.tube([[Math.cos(a)*q,1.1,Math.sin(a)*q],[Math.cos(a)*0.99,1.1,Math.sin(a)*0.99]],0.009,{seg:3})}
  k.mat(FADDRAS,{y:-1.2,color:[1,0.5,0.1]});k.sphere(0,1.19,0,0.14,0.14,0.14,{seg:14,rings:9});
  for(const [R,a,s,c] of [[0.36,0.8,0.06,[0.75,0.75,0.8]],[0.6,2.7,0.085,[0.55,0.12,0.05]],[0.85,4.6,0.07,[0.08,0.3,0.5]]]){k.mat(PAINT,{color:c});k.sphere(Math.cos(a)*R,1.1+s,Math.sin(a)*R,s,s,s,{seg:10,rings:7})}
  k.mat(GADINIUM,{color:HEM});const g=[[0,1.1,0.95],[0,1.62,0.95],[0,1.1,0.3]];k.tri(...g);k.tri(g[0],g[2],g[1]);
}
// a stone table with a board of squares, pieces left mid-game, and two stools
function gameTable(k,r){
  const stone=(c=[0.50,0.45,0.35])=>k.mat(STONE,{color:c,seed:r()});
  stone([0.42,0.36,0.27]);k.cyl(0,0,0,0.3,0.22,0.68,10);stone();k.box(-0.62,0.68,-0.62,0.62,0.78,0.62,{bevel:0.02});
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){k.mat(MARBLE,{color:(i+j)&1?[0.07,0.06,0.07]:[0.80,0.76,0.66],seed:r()});const x=-0.48+i*0.12,z=-0.48+j*0.12;k.quad([x,0.781,z+0.12],[x+0.12,0.781,z+0.12],[x+0.12,0.781,z],[x,0.781,z])}
  const man=(i,j,black,type)=>{const x=-0.42+i*0.12,z=-0.42+j*0.12;k.mat(MARBLE,{color:black?[0.10,0.05,0.04]:[0.85,0.80,0.68],seed:r()});
    const P=[[[0.042,0],[0.02,0.035],[0.016,0.06],[0.03,0.075],[0.001,0.1]],[[0.042,0],[0.026,0.03],[0.022,0.1],[0.036,0.105],[0.036,0.14],[0.001,0.14]],[[0.045,0],[0.024,0.04],[0.016,0.13],[0.036,0.16],[0.012,0.175],[0.02,0.2],[0.001,0.21]]][type];k.lathe(P,8,{x,y:0.782,z})};
  for(const [i,j,b,t] of [[0,0,0,1],[1,1,0,0],[2,1,0,0],[4,0,0,2],[3,3,0,0],[6,2,0,1],[5,1,0,0],[7,7,1,1],[6,6,1,0],[4,7,1,2],[3,5,1,0],[2,6,1,0],[4,4,1,1],[1,6,1,0]])man(i,j,b,t);
  for(let i=0;i<3;i++){k.mat(MARBLE,{color:[0.85,0.8,0.68]});k.sphere(0.55,0.81,-0.3+i*0.1,0.03,0.03,0.045,{seg:6,rings:4})}
  for(const z of [-1.05,1.05]){stone();k.cyl(0,0,z,0.2,0.16,0.42,9);k.cyl(0,0.42,z,0.27,0.27,0.08,12)}
}
// a basin for wishes: a low round bowl of still water with coins shining in it, a little pillar in the middle
function wishBasin(k,r){
  k.mat(MARBLE,{color:PALEMARBLE,seed:r()});k.cyl(0,0,0,0.62,0.5,0.28,14);k.lathe([[0.55,0.28],[0.85,0.55],[0.92,0.72],[0.8,0.74],[0.72,0.62],[0.001,0.56]],18);
  k.mat(GADINIUM,{color:HEM});for(let i=0;i<34;i++){const a=r()*TAU,q=Math.sqrt(r())*0.66;k.cyl(Math.cos(a)*q,0.625,Math.sin(a)*q,0.035,0.035,0.008+r()*0.008,7)}
  k.mat(WATER,{y:0,color:[0.02,0.14,0.15]});k.tube(ring(0.72,0.66,24),0.012,{seg:3,caps:false});
  k.mat(MARBLE,{color:PALEMARBLE});k.cyl(0,0.55,0,0.09,0.07,0.55,10);k.mat(GADINIUM,{color:HEM});k.sphere(0,1.19,0,0.1,0.12,0.1,{seg:10,rings:7});
  for(const [x,z] of [[0.82,0.12],[-0.3,-0.8]]){k.cyl(x,0.74,z,0.035,0.035,0.01,7)}
}
// a wall of small plaques with a ledge of candles and flowers at its foot, never all out
function memorialWall(k,r){
  const stone=(c=[0.44,0.38,0.29])=>k.mat(STONE,{color:c,seed:r()});
  stone();k.box(-2.4,0,0,2.4,2.3,0.42);stone([0.55,0.49,0.38]);k.box(-2.55,2.3,-0.08,2.55,2.48,0.5,{bevel:0.04});k.box(-2.5,0,-0.45,2.5,0.3,0);for(const x of [-2.55,2.3])k.box(x,0,-0.1,x+0.25,2.3,0.45);
  for(let i=0;i<9;i++)for(let j=0;j<4;j++){if(r()<0.12)continue;const x=-2.0+i*0.5,y=0.78+j*0.36;k.mat(MARBLE,{color:tint([0.72,0.68,0.60],0.7+r()*0.4),seed:r()});k.box(x-0.2,y,-0.035,x+0.2,y+0.27,0);
    k.mat(PAINT,{color:[0.13,0.10,0.07]});for(let q=0;q<3;q++)k.box(x-0.14+r()*0.04,y+0.06+q*0.07,-0.04,x+0.04+r()*0.11,y+0.078+q*0.07,-0.035)}
  for(let i=0;i<26;i++){const x=-2.3+i*0.183+r()*0.05,z=-0.3+r()*0.2,h=0.08+r()*0.2;k.mat(PAINT,{color:[0.80,0.74,0.58],seed:r()});k.cyl(x,0.3,z,0.028,0.028,h,6);
    if(r()<0.85){k.mat(FADDRAS,{y:-2.2,color:[1,0.55,0.12]});k.sphere(x,0.3+h+0.035,z,0.016,0.038,0.016,{seg:5,rings:4})}}
  for(const x of [-1.6,0.3,1.8])bunch(k,x,0.3,-0.14,r,1);for(let i=0;i<14;i++){k.mat(PAINT,{color:PETALS[r()*PETALS.length|0]});k.sphere(-2+r()*4,0.33,-0.38+r()*0.1,0.035,0.02,0.035,{seg:5,rings:3})}
}
// a low stage with a striped puppet booth on it, two puppets up, and benches before it
function puppetStage(k,r){
  const wood=(c=WOOD)=>k.mat(TIMBER,{color:c,seed:r()}),cl=c=>k.mat(CLOTH,{color:c,seed:r()});
  wood();k.box(-2.3,0,-1.1,2.3,0.45,1.5);wood(DARKWOOD);k.box(-2.35,0.4,-1.15,2.35,0.46,1.55);
  for(let i=0;i<6;i++){cl(i&1?[0.62,0.5,0.3]:[0.45,0.03,0.035]);const x=-1.2+i*0.4;k.box(x,0.46,-0.35,x+0.4,1.55,-0.28);k.box(x,2.45,-0.35,x+0.4,2.75,-0.28)}
  for(const s of [-1,1]){cl([0.45,0.03,0.035]);k.box(s*0.95,1.55,-0.35,s*1.2,2.45,-0.28);cl([0.62,0.42,0.06]);k.sheet([[[s*0.95,2.45,-0.37],[s*0.62,2.45,-0.37]],[[s*0.98,1.95,-0.39],[s*0.88,1.95,-0.39]],[[s*0.99,1.6,-0.38],[s*0.78,1.6,-0.38]]]);wood(DARKWOOD);k.box(s*1.2-0.06,0.46,-0.36,s*1.2+0.06,2.8,0.5)}
  cl([0.03,0.025,0.05]);k.box(-1.2,0.46,0.45,1.2,2.7,0.5);
  wood();k.box(-1.3,1.5,-0.46,1.3,1.58,-0.26);k.mat(TILE,{color:[0.05,0.12,0.3],seed:r()});k.gable(-1.3,-0.45,1.3,0.55,2.8,0.55,{over:0.12});k.mat(GADINIUM,{color:HEM});k.sphere(0,3.45,0.05,0.1,0.14,0.1,{seg:8,rings:6});
  for(const [x,c,h] of [[-0.42,[0.05,0.12,0.4],0.06],[0.4,[0.06,0.25,0.1],-0.04]]){cl(c);k.lathe([[0.19,1.55],[0.09,1.85+h],[0.06,1.93+h]],10,{x,z:-0.3});k.mat(PAINT,{color:[0.55,0.34,0.22]});k.sphere(x,2.05+h,-0.3,0.12,0.13,0.11,{seg:10,rings:7});
    k.mat(PAINT,{color:[0.02,0.015,0.01]});for(const e of [-0.04,0.04])k.sphere(x+e,2.07+h,-0.405,0.016,0.016,0.008,{seg:5,rings:3});k.mat(PAINT,{color:[0.5,0.04,0.03]});k.sphere(x,2.01+h,-0.405,0.02,0.035,0.022,{seg:6,rings:4});cl(c);k.lathe([[0.13,2.13+h],[0.01,2.34+h]],8,{x,z:-0.3});for(const e of [-1,1])k.tube([[x+e*0.09,1.82,-0.32],[x+e*0.24,1.94+h+e*0.05,-0.36]],0.028,{seg:5})}
  for(const [x,z] of [[-1.2,-2.2],[1.2,-2.2],[0,-3.1]]){wood();k.box(x-0.85,0.34,z-0.16,x+0.85,0.42,z+0.16);for(const e of [-0.65,0.65])k.box(x+e-0.05,0,z-0.13,x+e+0.05,0.34,z+0.13)}
}
// washing strung every which way between four poles, and in the sag of it all a padayipm asleep
function washNest(k,r){
  const wood=(c=DARKWOOD)=>k.mat(TIMBER,{color:c,seed:r()}),P=[[-2.1,-1.5],[2.1,-1.5],[2.1,1.5],[-2.1,1.5]];
  wood();for(const [x,z] of P){signPost(k,x,z,3.0,0.06)}
  const line=(a,b,sag)=>Array.from({length:11},(_,i)=>{const t=i/10;return [lerp(a[0],b[0],t),lerp(a[1],b[1],t)-Math.sin(t*Math.PI)*sag,lerp(a[2],b[2],t)]});
  const top=(i,y)=>[P[i][0],y,P[i][1]],L=[[0,2,2.9,0.55],[1,3,2.85,0.5],[0,1,2.95,0.3],[3,2,2.9,0.28],[1,2,2.7,0.2],[0,3,2.75,0.22]].map(([a,b,y,s])=>line(top(a,y),top(b,y-0.05),s));
  k.mat(CLOTH,{color:[0.5,0.42,0.25]});for(const l of L)k.tube(l,0.009,{seg:3,caps:false});
  const C=[[0.62,0.58,0.46],[0.45,0.04,0.03],[0.05,0.10,0.36],[0.62,0.42,0.06],[0.06,0.22,0.12],[0.66,0.64,0.56]];
  for(const l of [L[2],L[3],L[4],L[5]])for(let i=1;i<9;i+=2.6|0){if(r()<0.3)continue;const a=l[i],b=l[i+1],h=0.45+r()*0.5;k.mat(CLOTH,{color:C[r()*C.length|0],seed:r()});k.sheet([[a,b],[[a[0],a[1]-h/2,a[2]+0.04],[b[0],b[1]-h/2,b[2]+0.04]],[[a[0],a[1]-h,a[2]],[b[0],b[1]-h*0.92,b[2]]]],{wind:(u,v)=>v*0.07})}
  // a sheet slung where the lines cross, and who has found it
  const y=2.34;k.mat(CLOTH,{color:[0.66,0.60,0.46],seed:r()});const G=[];for(let i=0;i<=6;i++){const row=[];for(let j=0;j<=6;j++){const u=i/6*2-1,v=j/6*2-1;row.push([u*0.62,y-(1-u*u)*(1-v*v*0.6)*0.3+Math.abs(v)*0.14,v*0.45])}G.push(row)}k.sheet(G,{wind:0.004});
  const fur=[0.014,0.012,0.014],by=y-0.22;k.mat(PAINT,{color:fur,seed:r()});k.sphere(0.02,by+0.08,0,0.27,0.15,0.2,{seg:14,rings:9});k.sphere(-0.24,by+0.11,-0.07,0.12,0.11,0.11,{seg:12,rings:8});
  for(const e of [-1,1]){k.lathe([[0.04,0],[0.001,0.08]],7,{x:-0.25+e*0.07,y:by+0.19,z:-0.04+e*0.02})}
  k.mat(PAINT,{color:[0.42,0.36,0.28]});k.sphere(-0.33,by+0.085,-0.13,0.055,0.045,0.055,{seg:8,rings:6});k.mat(PAINT,{color:[0.008,0.006,0.006]});k.sphere(-0.375,by+0.09,-0.16,0.018,0.016,0.018,{seg:6,rings:4});
  k.mat(PAINT,{color:[0.55,0.47,0.34]});for(const e of [-1,1])k.tube([[-0.31+e*0.045,by+0.135,-0.165],[-0.29+e*0.07,by+0.125,-0.15]],0.006,{seg:3});
  const tail=Array.from({length:15},(_,i)=>{const a=0.1+i/14*3.3;return [Math.cos(a)*0.3+0.02,by+0.07-i*0.001,-Math.sin(a)*0.23]});
  for(let i=0;i<14;i++){k.mat(PAINT,{color:i&2?[0.36,0.30,0.22]:fur,seed:r()});k.tube([tail[i],tail[i+1]],0.072-i*0.0028,{seg:8,caps:i===13})}
  wood([0.3,0.2,0.1]);k.lathe([[0.3,0],[0.36,0.42],[0.33,0.44]],10,{x:1.4,z:0.9});k.mat(CLOTH,{color:C[5]});k.sphere(1.4,0.42,0.9,0.3,0.13,0.3,{seg:9,rings:5});
}
// a mason's yard: a statue half out of its block under a scaffold, rough stone, chips and tools
function halfStatue(k,r){
  const M=(c=PALEMARBLE)=>k.mat(MARBLE,{color:c,seed:r()}),rough=()=>k.mat(ROCK,{color:[0.72,0.70,0.65],seed:r()}),wood=()=>k.mat(TIMBER,{color:WOOD,seed:r()});
  rough();k.box(-0.62,0,-0.5,0.62,0.55,0.5,{bevel:0.06});for(const [x0,y0,z0,x1,y1,z1] of [[-0.52,0.55,-0.36,0.1,1.08,0.44],[0.02,0.55,-0.22,0.5,0.9,0.42],[-0.4,1.05,-0.2,0.44,1.42,0.46],[-0.5,1.35,0.12,-0.18,1.85,0.44],[0.24,0.85,0.08,0.5,1.62,0.4]]){rough();k.box(x0,y0,z0,x1,y1,z1,{bevel:0.07})}
  // the finished half, from the waist up
  M();k.lathe([[0.27,1.35],[0.23,1.6],[0.31,1.95],[0.34,2.1],[0.2,2.22],[0.09,2.26],[0.08,2.34]],14);k.sphere(0,2.5,0,0.14,0.18,0.15,{seg:14,rings:10});
  k.sphere(0,2.57,0.03,0.165,0.15,0.17,{seg:12,rings:8,noise:rockNoise(9,0.14)});k.sphere(0,2.49,-0.155,0.022,0.045,0.035,{seg:6,rings:4});for(const e of [-0.055,0.055])k.box(e-0.028,2.535,-0.148,e+0.028,2.548,-0.13);k.box(-0.04,2.42,-0.142,0.04,2.432,-0.125);
  k.tube([[-0.31,2.07,0],[-0.46,1.75,-0.04],[-0.34,1.55,-0.3]],t=>0.095-t*0.04,{seg:8});k.sphere(-0.33,1.55,-0.33,0.06,0.055,0.065,{seg:8,rings:5});k.tube([[0.31,2.07,0],[0.44,1.75,0.08],[0.4,1.42,0.2]],0.09,{seg:8});
  wood();for(const x of [-1.15,1.15])for(const z of [-0.2,0.75])signPost(k,x,z,2.5,0.045);for(const x of [-1.15,1.15])k.box(x-0.04,1.6,-0.3,x+0.04,1.67,0.85);k.box(-1.2,1.67,0.55,1.2,1.73,0.9);k.tube([[-1.15,0,0.75],[-1.15,1.6,-0.2]],0.03,{seg:4});
  for(let i=0;i<60;i++){const a=r()*TAU,q=0.55+r()*0.95;rough();k.sphere(Math.cos(a)*q,0.015,Math.sin(a)*q,0.02+r()*0.07,0.015+r()*0.035,0.02+r()*0.06,{seg:4,rings:3})}
  rough();for(const [x,z,s] of [[1.75,-0.5,0.34],[-1.8,0.4,0.42],[-1.55,-0.55,0.22]])k.box(x-s,0,z-s*0.7,x+s,s*1.3,z+s*0.7,{bevel:s*0.18});
  wood();k.box(0.75,0.42,-0.95,1.45,0.5,-0.65);for(const x of [0.82,1.38])signPost(k,x,-0.8,0.44,0.05);k.tube([[0.88,0.53,-0.87],[1.14,0.53,-0.72]],0.025,{seg:5});M([0.3,0.3,0.32]);k.cyl(1.18,0.5,-0.7,0.08,0.07,0.1,8);k.mat(PAINT,{color:IRON});for(let i=0;i<3;i++)k.tube([[0.85+i*0.08,0.52,-0.7],[1.0+i*0.08,0.52,-0.9]],0.012,{seg:4});
}
// a keeper's loft on a flat roof: a slatted house on stilts, holes and perches, a ladder, and the small dragons it is kept for
function roofLoft(k,r){
  const wood=(c=WOOD)=>k.mat(TIMBER,{color:c,seed:r()});
  wood(DARKWOOD);for(const x of [-1.2,1.2])for(const z of [-0.75,0.75])signPost(k,x,z,1.45,0.07);for(const s of [-1,1])k.tube([[-1.2,0.1,s*0.75],[1.2,1.3,s*0.75]],0.035,{seg:4});
  wood();k.box(-1.45,1.45,-1.05,1.45,1.55,0.95);for(let i=0;i<11;i++){wood(tint([0.36,0.24,0.12],0.75+r()*0.5));const x=-1.3+i*0.2364;k.box(x,1.55,-0.8,x+0.225,2.65,0.8)}
  k.mat(PAINT,{color:[0.012,0.009,0.007]});for(let i=0;i<4;i++)for(let j=0;j<2;j++){const x=-0.9+i*0.6,y=1.78+j*0.45;k.box(x-0.1,y,-0.815,x+0.1,y+0.22,-0.8);k.mat(TIMBER,{color:DARKWOOD});k.box(x-0.14,y-0.04,-0.95,x+0.14,y,-0.8);k.mat(PAINT,{color:[0.012,0.009,0.007]})}
  k.mat(TILE,{color:[0.30,0.09,0.04],seed:r()});k.gable(-1.35,-0.85,1.35,0.85,2.65,0.7,{over:0.2,end:{id:TIMBER,color:WOOD}});
  wood();for(const x of [1.6,2.0])k.tube([[x,0,-0.4],[x-0.12,1.75,-0.35]],0.035,{seg:5});for(let i=1;i<7;i++)k.box(1.56-i*0.017,i*0.25,-0.4,1.96-i*0.017,i*0.25+0.03,-0.36);
  // (small dragons: there are no birds on Setil)
  const drake=(x,y,z,a)=>{const c=[[0.05,0.16,0.07],[0.24,0.05,0.03],[0.07,0.11,0.17],[0.30,0.19,0.06]][r()*4|0];k.push({x,y,z,yaw:a});k.mat(PAINT,{color:c,seed:r()});k.sphere(0,0.1,0,0.055,0.06,0.13,{seg:8,rings:6});k.tube([[0,0.12,-0.09],[0,0.2,-0.13],[0,0.25,-0.14]],0.026,{seg:5});k.sphere(0,0.262,-0.175,0.028,0.026,0.058,{seg:7,rings:5});k.tube([[0,0.09,0.1],[0,0.05,0.24],[0.05,0.03,0.36]],0.018,{seg:4});k.mat(PAINT,{color:c.map(q=>q*0.55),seed:r()});for(const s of [-1,1]){const A=[s*0.05,0.16,-0.05],B=[s*0.075,0.20,0.10],C=[s*0.045,0.09,0.27];if(s>0){k.tri(A,B,C);k.tri(C,B,A)}else{k.tri(A,C,B);k.tri(B,C,A)}}k.pop()};
  for(const [x,y,z,a] of [[-0.9,1.78,-0.9,0.3],[0.3,2.23,-0.9,-0.5],[0.9,1.55,-0.95,0.1],[-0.5,3.35,0,1.6],[0.5,3.35,0,-1.2],[-1.25,1.55,-0.95,2.0],[0.1,3.35,0.0,0.4]])drake(x,y,z,a);
  wood(DARKWOOD);k.lathe([[0.18,0],[0.22,0.2],[0.2,0.22]],8,{x:-1.7,z:-0.6});k.mat(PAINT,{color:[0.6,0.45,0.12]});k.disc(-1.7,0.19,-0.6,0.19,8);for(let i=0;i<12;i++)k.sphere(-1.5+r()*0.9,0.01,-1.1+r()*0.5,0.012,0.008,0.012,{seg:4,rings:3});
}
export const CURIOS={gadoscope,flipstall:flipStall,moondial:moonDial,gametable:gameTable,wishbasin:wishBasin,memorial:memorialWall,puppets:puppetStage,washnest:washNest,halfstatue:halfStatue,loft:roofLoft};
export function curio({kind='gadoscope',seed=1}={}){const k=kit();CURIOS[kind](k,rng(seed));return k.build()}
