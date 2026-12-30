// The yard where mounts are sold in Aritor (src/aritor/mounts/yards.js says where): an open lean-to over a row of stalls, the animals' heads over a
// rail to the street (-z), a painted board hung out on a post and an iron horseshoe over the eave, a rack of hay, a trough and a lantern.
// The mesh format of docs/aritor.md: front -z, y 0 the ground, meters. lod 0 close by, 1 across the square.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Matrix4} from 'three';
import {Kit,MAT} from './aritor-kit.js';
import {hangingSign} from './aritor-signs.js';
import {hayStack,trough} from './setil-buildings.js';
import {lantern,LANTERN} from './aritor-props.js';
import {TAU,lerp} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';

const {STONE,TILE,TIMBER,LEAVES,PAINT,CLOTH}=MAT;
const OLD=[.21,.15,.095],DARK=[.085,.055,.034],WOOD=[.20,.12,.06],ROOF=[.4,.15,.075],HAY=[.4,.31,.155],IRON=[.05,.046,.043];
const tint=(c,k)=>c.map(v=>v*k);
export const STALLS={rail:0.42,back:3.35,front:0.30,eave:3.05,low:2.62,board:3.32,lamp:[1.55,0.15]};   // z of rail and back wall, heights
// bolts of a geometry somewhere else into the list: [geometry,x,y,z,yaw,scale]
const placed=([g,x,y,z,yaw=0,s=1])=>g.applyMatrix4(new Matrix4().makeRotationY(yaw).scale({x:s,y:s,z:s}).setPosition(x,y,z));

export function mountYard({n=4,stall=2.3,seed=1,lod=0,board=true}={}){
  const k=new Kit(),R=mulberry32(seed*7919+11),W=n*stall/2,S=STALLS,L=lod,at=i=>-W+i*stall;
  // trodden earth and straw under them
  k.mat(STONE,{color:[.20,.155,.1],seed:.4});k.box(-W-.1,-.5,S.front-.1,W+.1,.035,S.back+.1,{faces:'nswet'});
  k.mat(LEAVES,{color:tint(HAY,.72),y:0,seed:.3});for(let i=0;i<n*(L?2:9);i++)k.sphere(at(0)+R()*W*2,.03,lerp(S.front+.2,S.back-.4,R()),.35+R()*.4,.035,.2+R()*.3,{seg:6,rings:3});
  // boards at the back, posts, the beams
  for(let x=-W;x<W-.02;){const w=Math.min(W-x,.24+R()*.16);k.mat(TIMBER,{color:tint(OLD,.75+R()*.5),seed:R()});k.box(x,-.3,S.back-.05,x+w-.012,2.35+(R()-.5)*.05,S.back,{faces:'nswet'});x+=w}
  for(let i=0;i<=n;i++){k.mat(TIMBER,{color:tint(DARK,1.15),seed:R()});const x=at(i);k.box(x-.075,-.5,S.rail-.075,x+.075,S.eave-.06,S.rail+.075,L?{}:{bevel:.014});k.box(x-.07,-.5,S.back-.2,x+.07,S.low-.06,S.back-.06);
    if(!L)for(const s of [-1,1])if(at(i)+s*.5>-W-.1&&at(i)+s*.5<W+.1)k.tube([[x,2.45,S.rail],[x+s*.5,S.eave-.1,S.rail]],.035,{seg:5})}
  k.mat(TIMBER,{color:DARK,seed:.6});k.box(-W-.35,S.eave-.1,S.rail-.09,W+.35,S.eave+.06,S.rail+.09);k.box(-W-.35,S.low-.1,S.back-.21,W+.35,S.low+.04,S.back-.05);
  // the rail before them and the bars between them
  k.mat(TIMBER,{color:WOOD,seed:.2});for(const y of [.62,1.06])k.tube([[-W-.1,y,S.rail-.1],[-W/2,y-.012,S.rail-.1],[0,y+.006,S.rail-.1],[W/2,y-.01,S.rail-.1],[W+.1,y,S.rail-.1]],y>1?.052:.042,{seg:L?5:9});
  for(let i=1;i<n;i++)for(const y of [.6,1.05]){k.mat(TIMBER,{color:tint(OLD,.8+R()*.3),seed:R()});k.tube([[at(i),y,S.rail],[at(i),y-.02,S.back-.1]],.04,{seg:L?4:7})}
  if(!L)for(let i=0;i<n;i++){const x=at(i)+stall/2;
    k.mat(PAINT,{color:IRON});k.tube(Array.from({length:11},(_,j)=>[x+Math.cos(j/10*TAU)*.045,.96+Math.sin(j/10*TAU)*.045,S.rail-.16]),.008,{seg:4,caps:false});
    // hay in the rack behind, a blanket over the bar
    const sd=R()*40,rough=(a,b,c)=>.86+.34*valueNoise2(a*3.1+sd,b*2.7+c*4+sd,5);
    k.mat(LEAVES,{color:tint(HAY,.62+R()*.2),y:0,seed:R()});k.sphere(x-.2,1.42,S.back-.2,.44,.34,.15,{seg:12,rings:8,noise:rough});k.sphere(x+.22,1.36,S.back-.2,.42,.27,.15,{seg:12,rings:8,noise:rough});
    for(let q=0;q<22;q++){const a=x+(R()-.5)*1.1,h=1.12+R()*.5,l=.12+R()*.2,d=(R()-.5)*.24;k.mat(LEAVES,{color:tint(HAY,.7+R()*.5),y:0,seed:R()});k.tube([[a,h,S.back-.26],[a+d,h-l*.4,S.back-.36-R()*.06],[a+d*1.7,h-l,S.back-.36-R()*.06]],.009,{seg:3,caps:false})}
    k.mat(TIMBER,{color:tint(OLD,.7),seed:R()});for(let q=0;q<8;q++)k.tube([[x-.63+q*.18,.98,S.back-.1],[x-.63+q*.18,1.72,S.back-.46]],.017,{seg:4});for(const [y,z] of [[.98,-.1],[1.72,-.46]])k.tube([[x-.7,y,S.back+z],[x+.7,y,S.back+z]],.024,{seg:5});
    if(i&&R()<.8){k.mat(CLOTH,{color:[[.35,.05,.04],[.06,.1,.3],[.4,.27,.1],[.12,.2,.1]][(seed+i)%4],seed:R(),y:0});k.box(at(i)-.055,.72,1.7,at(i)+.055,1.1,2.35)}}
  // tiles, falling away to the back
  {const a=-W-.55,b=W+.55,z0=S.rail-.55,z1=S.back+.35,sl=(S.low-S.eave)/(S.back-.13-S.rail),y=z=>S.eave+.1+(z-S.rail)*sl,y0=y(z0),y1=y(z1),t=.11,len=Math.hypot(z1-z0,y1-y0);
    k.mat(TILE,{color:ROOF,seed:.2});k.quad([b,y0,z0],[a,y0,z0],[a,y1,z1],[b,y1,z1],{uv:[[0,len],[b-a,len],[b-a,0],[0,0]]});
    k.mat(TIMBER,{color:DARK});k.quad([a,y0-t,z0],[b,y0-t,z0],[b,y1-t,z1],[a,y1-t,z1]);k.quad([b,y0-t,z0],[a,y0-t,z0],[a,y0,z0],[b,y0,z0]);k.quad([a,y1-t,z1],[b,y1-t,z1],[b,y1,z1],[a,y1,z1]);k.quad([a,y0-t,z0],[a,y1-t,z1],[a,y1,z1],[a,y0,z0]);k.quad([b,y1-t,z1],[b,y0-t,z0],[b,y0,z0],[b,y1,z1]);
    if(!L)for(let i=0;i<=n*3;i++){const x=lerp(a+.2,b-.2,i/(n*3));k.tube([[x,y0-t-.03,z0+.05],[x,y1-t-.03,z1-.05]],.032,{seg:4})}
    // a great iron horseshoe over the eave, to be seen from across the street
    if(board){const z=z0-.02,B=y0+.5,pts=[];for(let i=0;i<=16;i++){const q=-.76*Math.PI+i/16*1.52*Math.PI;pts.push([Math.sin(q)*.4,B-Math.cos(q)*.45,z])}k.mat(PAINT,{color:tint(IRON,2.2)});k.tube(pts,.062,{seg:L?5:8});k.tube([[0,y0-.04,z+.08],[0,B-.45,z]],.03,{seg:4})}}
  // the board hangs out over the street from a post of its own, high enough to ride under
  if(board){const x=-W-1.1,z=-.1,H=4.5;k.mat(TIMBER,{color:tint(DARK,1.3),seed:.35});k.box(x-.085,-.6,z,x+.085,H+.55,z+.17,L?{}:{bevel:.016});k.box(x-.13,H+.55,z-.05,x+.13,H+.62,z+.22);if(!L)k.tube([[x,.0,z+.62],[x,1.5,z+.12]],.045,{seg:5});
    k.push({x,y:H,z});hangingSign(k,'h.stables',{w:1.06,gap:.16,lean:.02,plain:L>0,seed:.4});k.pop()}
  const g=[k.build(),placed([hayStack({seed,lod:Math.max(1,lod)}),W+1.1,0,2.05,.4,.56]),placed([trough({seed,lod}),-W-1.0,0,2.05,Math.PI/2,.88])];
  g.push(placed([lantern({seed:seed+2,lod}),W+S.lamp[0],0,S.lamp[1]]));
  const all=mergeGeometries(g);for(const q of g)q.dispose();return all;
}
export const LAMP_AT=[STALLS.lamp[0],LANTERN.y,STALLS.lamp[1]-LANTERN.arm];
