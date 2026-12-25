// The Grand Palace of Aritor, seen from outside: 400 x 300 m on its terrace at the water, front toward local -z, ground at y 0.
// A 6 m podium (retaining walls with niches, balustrades) carries the main hall with its colonnade and fourth-story balcony, the
// central dome held by three tegastones, two wings round courtyards (the round feast hall west, the tinted-glass dome east), gardens
// and pools behind, and the dragon eyrie. The front 40 m (z -150..-110) is open forecourt: the plan's solid starts at -110.
// drop: how far the ground falls under the approach steps (z -198..-150, the plan's 'palacesteps' deck).
import {Kit} from './aritor-kit.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {COL,marble,bronze,gold,glass,paint,dark,drain,shell,deck,rectPath,circlePath,molding,entablature,column,columnRow,balustrade,pediment,statue,niche,archPanel,dome,banner,lantern,pool,cypress,tree} from './aritor-masonry.js';
import {flowerbed,tomaltWall} from './aritor-gardens.js';
import {wiverwell,bench} from './aritor-props.js';
import {monumentSteps} from './aritor-monuments.js';

const P=6,X=200,ZF=-110,ZT=124,ZB=150,DOME={z:10};
// the central mass, which has to stand over the whole city: the drum, the dome on it, and where the three stones meet above
const DRUM=19,CAP=29,RING_Y=87;
// Aritea's private courtyard, inside the east wing on the bay side: the open ground between its four ranges, palace frame, y the floor
export const ARITEA_COURT={x0:141,x1:177,z0:42,z1:77,y:P,tree:[151,58]};
// its flower beds [x,z,w,d,seed] and lantern posts [x,z]; places.js plants them and lights them
export const COURT_BEDS=[[150,47,8,1.6,1],[161,47,8,1.6,4],[154,72,9,1.6,0],[165.5,72,9,1.6,5],[172,54,1.6,7,2],[172,66.5,1.6,7,1],[143.3,49,1.6,6,4],[143.3,68,1.6,5,0]];
export const COURT_LAMPS=[[144.6,52],[168,55],[164,70]];
// the Celestion priests' wing: the sanctuary block on the west wall over the public garden; its skylight's middle and the alcove's
export const SANCTUARY={x0:-200,x1:-176,z0:16,z1:44,top:P+20,skylight:[-190,30],alcove:[-200,30]};

// the retaining wall of one podium face, seen from outside on local -z: plinth, pilasters, blind arches with statues, cornice
function face(k,len,h,L,order=false){
  marble(k,COL.warm);k.wall(len,0,0,0,-5,h);
  if(L>=2)return;
  molding(k,[[0,0],[len,0]],h-0.6,0.6,0.7,L,false);
  marble(k,COL.shade);k.box(0,-4,-0.5,len,0.8,0,{faces:'nt'});
  const n=Math.max(1,Math.round(len/10.5)),s=len/n;
  for(let i=0;i<=n;i++){marble(k);const x=Math.min(len-0.9,Math.max(0.9,i*s));k.box(x-0.9,0.8,-0.45,x+0.9,h-0.6,0,{faces:'nwe'});if(!L)k.box(x-1.05,h-1.1,-0.6,x+1.05,h-0.6,0)}
  if(h>4)for(let i=0;i<n;i++)niche(k,(i+0.5)*s,1.4,0,2.6,h-2.6,L,i%2===0);
  // the sides stand open to the public gardens: a column before every pier, and a gilded door at the middle
  if(order){marble(k);for(let i=0;i<=n;i++){const x=Math.min(len-0.9,Math.max(0.9,i*s));column(k,x,0.8,-1.05,h-1.4,0.42,L,{flutes:L?0:14,seg:10});if(!L)k.box(x-0.7,0,-1.7,x+0.7,0.8,-0.4)}
    const x=(Math.floor(n/2)+0.5)*s;gold(k);archPanel(k,x,0,-0.12,4,h-1,L?4:10)}
}

function* podium(k,L){
  const faces=[[-X,ZF,-32,ZF],[32,ZF,X,ZF],[-X,ZT,-X,SANCTUARY.z1,true],[-X,SANCTUARY.z0,-X,ZF,true],[X,ZF,X,ZT,true],[X,ZT,-X,ZT]];
  for(const [x0,z0,x1,z1,order] of faces){const len=Math.hypot(x1-x0,z1-z0);k.push({x:x0,z:z0,yaw:Math.atan2(-(z1-z0),x1-x0)});face(k,len,P,L,order);k.pop();yield}
  // cypresses and clipped globes in stone tubs along the front of the terrace
  if(L<2)for(const s of [-1,1]){for(let i=0;i<13;i++){const x=s*(60+i*11);if(i%2)cypress(k,x,P,ZF+4.6,7.5+(i*37%5)*0.5,L);else{marble(k,COL.warm);k.box(x-0.9,P,ZF+3.7,x+0.9,P+1,ZF+5.5,{faces:'nswet'});k.mat(10,{color:COL.leaf,y:0.02});k.sphere(x,P+2,ZF+4.6,1.25,1.2,1.25,{seg:L?6:12,rings:L?4:8,noise:(a,b,c)=>1+0.05*Math.sin(a*13)*Math.sin(b*11)*Math.sin(c*12)})}}yield}
  // the floor of the terrace, leaving the slot of the great stair open
  marble(k,COL.shade,1,3);deck(k,-X,-86,X,ZT,P);deck(k,-X,ZF,-32,-86,P);deck(k,32,ZF,X,-86,P);
  if(L<2){
    for(const path of [[[-32,ZF+0.4],[-X+0.4,ZF+0.4],[-X+0.4,SANCTUARY.z0]],[[-X+0.4,SANCTUARY.z1],[-X+0.4,ZT-0.4]],[[X-0.4,ZT-0.4],[X-0.4,ZF+0.4],[32,ZF+0.4]]]){balustrade(k,path,P,L);yield}
  }
}

// the great stair cut into the podium, between cheek walls that carry the etched pillars
function* grandStair(k,L){
  marble(k,COL.warm);
  if(L>=2){k.quad([-28,P,-86],[28,P,-86],[28,0,ZF],[-28,0,ZF])}
  else k.stairs(56,L?0.5:0.2,L?2:0.8,L?12:30,{z:ZF});
  if(L<2)yield* waterStair(k,L);
  for(const s of [-1,1]){
    if(L<2)guardhouse(k,s*38.5,-101,L);
    for(let i=0;i<4;i++){const z0=ZF+i*6,y=1.8+i*1.5,x0=s<0?-32:28;marble(k,COL.warm);k.box(x0,-0.1,z0-(i?0:0.6),x0+4,y,z0+6,{faces:'nswet'});
      molding(k,rectPath(x0,z0-(i?0:0.6),x0+4,z0+6),y-0.35,0.35,0.25,L);
      column(k,x0+2,y,z0+3,13-i*0.6,0.85,L,{etched:true,flutes:0,seg:14});
      if(L<2){gold(k);k.sphere(x0+2,y+13-i*0.6+0.75,z0+3,0.75,0.75,0.75,{seg:L?6:12,rings:L?4:8})}
      yield}
    // guardians at the foot, braziers at the head
    if(L)statue(k,s*36,0,ZF-1.6,0,1.9,L,{gilt:false});
    else{marble(k,COL.warm);k.box(s*36-1.7,-0.1,ZF-3.3,s*36+1.7,1.9,ZF+0.1,{faces:'nwet'});molding(k,rectPath(s*36-1.7,ZF-3.3,s*36+1.7,ZF+0.1),1.6,0.35,0.28,L);yield* figure(k,s<0?'warking':'gladiator',s*36,1.95,ZF-1.6,0,1.5,{sink:0.95})}
    lantern(k,s*26,P,-84,3.2,L);
  }
}

// the approach: a wide flight from the foot of the hill to the forecourt, with obelisks and lamps beside it
function* approach(k,L,drop){
  marble(k,COL.shade);const n=L>=2?1:L?4:14,run=48/n;
  if(n===1)k.quad([-45,0,-150],[45,0,-150],[45,-drop,-198],[-45,-drop,-198]);
  else{const at=(a,b,c)=>{marble(k,c);k.stairs(b-a,drop/n,run,n,{x:(a+b)/2,y:-drop,z:-198})};
    for(const s of [-1,1]){const q=(a,b,c)=>at(Math.min(s*a,s*b),Math.max(s*a,s*b),c);q(9.4,45,COL.warm);q(8.9,9.4,[0.55,0.40,0.17]);q(8.6,8.9,COL.warm);q(7,8.6,[0.36,0.17,0.12])}at(-7,7,COL.marble)}
  for(const s of [-1,1]){
    marble(k,COL.warm);for(let i=0;i<4;i++){const z=-198+i*12;k.box(s*45-1.1,-drop-1,z,s*45+1.1,-drop+drop*(i+1)/4+0.7,z+12)}
    for(const z of [-192,-168,-152])if(L<2){const y=-drop+drop*Math.ceil((z+198)/12)/4+0.7;lantern(k,s*45,y,z,2.4,L)}
    // obelisks stand up on the terrace, where nobody can walk through them
    marble(k);k.box(s*52-2,P,-102,s*52+2,P+4.4,-98);gold(k);k.cyl(s*52,P+4.4,-100,1.1,0.55,13,4,{caps:false,phase:Math.PI/4});k.lathe([[0.55,0],[0,1.6]],4,{x:s*52,y:P+17.4,z:-100});
    yield}
}

// the main hall: four 6 m stories, the colonnade whose roof is the balcony of the fourth, and the attic
function* mainHall(k,L){
  const x=62,z0=-40,z1=60,top=P+24;
  marble(k,COL.marble);shell(k,-x,z0,x,z1,P,top,{fh:6,bay:5.6,kind:3,faces:L?'nswe':'swe'});
  // the front wall, open behind the great doors
  if(!L){for(const [a,b] of [[x,3.3],[-3.3,-x]]){k.win({bay:5.6,floor:6,wall:24,kind:3});k.wall(a,z0,b,z0,P,top)}k.win(null);k.wall(3.3,z0,-3.3,z0,P+8.36,top)}
  entablature(k,-x,z0,x,z1,top,2.4,L,{out:1.3,top:false});marble(k,COL.shade);deck(k,-x,z0,x,z1,top+2.4);
  balustrade(k,rectPath(-x+0.4,z0+0.4,x-0.4,z1-0.4),top+2.4,L,{closed:true,h:1.2,every:12});
  marble(k);molding(k,rectPath(-x,z0,x,z1),P+6,0.5,0.35,L);
  if(L<2)for(const s of [-1,1])for(let i=0;i<8;i++){marble(k);const zz=z0+8+i*12;k.box(s*x-(s<0?0.55:0),P,zz-0.8,s*x+(s<0?0:0.55),top,zz+0.8,{faces:s<0?'nsw':'nse'})}
  yield;
  // corner pavilions of the hall, a story higher, capped by gilt domes
  for(const sx of [-1,1])for(const [a,b] of [[z0-3,z0+13],[z1-13,z1+3]]){const xa=sx<0?-x-4:x-12,xb=xa+16;
    marble(k,COL.white);shell(k,xa,a,xb,b,P,top+6,{fh:6,bay:5,kind:3,doors:a<0});entablature(k,xa,a,xb,b,top+6,2,L,{out:1});
    dome(k,(xa+xb)/2,top+8,(a+b)/2,7,6,L,{lantern:L<2?4:0,ribs:8,seg:L?L>1?8:16:32});yield}
  // figures along the front attic
  for(const s of [-1,1])for(const x of [30,38,46])statue(k,s*x,top+2.4,z0+1.6,0,1.15,L);
  yield;
}

// a sculpted figure (aritor-monuments.js, its middle level), meshed once and set down as often as wanted: sink hides its plinth
const FIG=new Map();
function* figure(k,form,x,y,z,yaw,s,{sink=0,white=false}={}){
  if(!FIG.has(form))FIG.set(form,yield* monumentSteps({form,seed:3,lod:1}));
  // the same figure cut in white marble instead of cast
  if(white&&!FIG.has(form+'w')){const g=FIG.get(form).clone(),m=g.attributes.mt,c=g.attributes.color;for(let i=0;i<m.count;i++)if(m.getX(i)===13||m.getX(i)===1){m.setX(i,2);c.setXYZ(i,...COL.white)}FIG.set(form+'w',g)}
  k.add(FIG.get(white?form+'w':form),{x,y:y-sink*s,z,yaw,scale:s});yield;
}
// what an arch opens into, by a gate of bronze: two tall leaves in panels with bosses, and a sun with its rays in the round over them.
// Near by, only the sun is part of the palace: the leaves hang on their own, and swing (palaceLeaf; aritor/civic/stream.js)
function* bronzeDoors(k,w,h,z,L){
  const R=w/2,sp=h-R;
  if(L){bronze(k,0.8);k.quad([R,P,z],[-R,P,z],[-R,P+sp,z],[R,P+sp,z]);bronze(k,0.62);archPanel(k,0,P,z+0.02,w,h,6);return}
  bronze(k,0.62);archPanel(k,0,P+sp,z+0.02,w,R,16);
  gold(k);k.sphere(0,P+sp+0.55,z-0.05,0.85,0.85,0.22,{seg:14,rings:7});
  for(let i=0;i<=12;i++){const a=Math.PI*(i/12),r1=(R-0.25)*(i%2?0.86:1),c=Math.cos(a),q=Math.sin(a);k.tri([c*1.05+q*0.11,P+sp+0.55+q*1.05-c*0.11,z-0.12],[c*1.05-q*0.11,P+sp+0.55+q*1.05+c*0.11,z-0.12],[c*r1,P+sp+q*r1,z-0.06])}
  bronze(k);k.box(-R,P+sp-0.12,z-0.26,R,P+sp+0.2,z+0.2);yield;
}
// one leaf of the great doors, s the side it hangs on (1 at +x): its hinge at the origin, y 0 the floor, shut in the plane z 0
export function palaceLeaf(k,s,{half:R=3.3,h=11}={}){
  const sp=h-R-0.12,x0=s<0?-R+0.12:0.06,x1=s<0?-0.06:R-0.12,rows=5,ph=(sp-0.3)/rows;k.push({x:-s*R});
  bronze(k,0.8);k.box(s<0?-R:0.01,0.02,0,s<0?-0.01:R,sp,0.12);bronze(k);
  for(const f of [-1,1]){const at=(a,b,c,d,e)=>k.box(a,b,f<0?-e:0.12,c,d,f<0?0:0.12+e);
    for(const [a,b] of [[x0,x0+0.26],[x1-0.26,x1]])at(a,0.1,b,sp-0.1,0.14);for(let i=0;i<=rows;i++)at(x0,0.1+i*ph-0.02,x1,Math.min(sp-0.02,0.1+i*ph+0.24),0.16);
    for(let i=0;i<rows;i++){const y=0.24+(i+0.5)*ph,cx=(x0+x1)/2,q=ph*0.27,z=f<0?-0.1:0.22;bronze(k);at(cx-(x1-x0)*0.29,y-ph*0.31,cx+(x1-x0)*0.29,y+ph*0.31,0.09);gold(k);k.sphere(cx,y,z,q,q,0.13,{seg:10,rings:5});bronze(k)}
    gold(k);const zz=f<0?-0.27:0.39,p=[];for(let i=0;i<=10;i++){const a=TAU*i/10;p.push([s*0.62+Math.cos(a)*0.24,2.3+Math.sin(a)*0.28,zz])}k.tube(p,0.045,{seg:4,caps:false});k.sphere(s*0.62,2.6,f<0?-0.2:0.32,0.13,0.13,0.13,{seg:6,rings:4});
    for(let i=0;i<16;i++)for(const xx of [x0+0.13,x1-0.13])k.sphere(xx,0.5+i*(sp-0.8)/15,f<0?-0.15:0.27,0.06,0.06,0.05,{seg:5,rings:3});bronze(k)}
  k.pop();return k;
}
// where a statue stands: a house front of its own against the wall, columns, a gable, the hollow behind
function* aedicule(k,x,z,form,L){
  const y=P+0.5,w=1.75,h=8.2;
  marble(k,COL.warm);k.box(x-2.7,P,z-2.3,x+2.7,y,z,{faces:'nwet'});marble(k,COL.shade,0.42);archPanel(k,x,y+1.5,z-0.44,w*2,h-1.7,L?5:12);
  marble(k,COL.marble,0.9);for(const s of [-1,1])k.box(x+s*w-(s<0?0.55:0),y,z-0.9,x+s*w+(s<0?0:0.55),y+h,z,{faces:'nwe'});
  marble(k,COL.warm);k.box(x-w,y,z-1.7,x+w,y+1.5,z,{faces:'nwet'});
  for(const s of [-1,1])column(k,x+s*2.15,y,z-1.5,h,0.36,L,{seg:12,flutes:16});
  marble(k,COL.marble);k.box(x-2.75,y+h,z-2.05,x+2.75,y+h+0.42,z,{faces:'nweb'});marble(k,COL.marble,1,2);k.wall(x+2.65,z-1.98,x-2.65,z-1.98,y+h+0.42,y+h+0.98);
  marble(k);k.box(x-3,y+h+0.98,z-2.4,x+3,y+h+1.25,z);
  pediment(k,x-3,x+3,y+h+1.25,1.35,z-2.4,z,1);if(!L){gold(k);k.sphere(x,y+h+1.75,z-1.9,0.3,0.3,0.12,{seg:10,rings:6})}
  yield;
  if(!L)yield* figure(k,form,x,y+1.5,z-0.95,0,1.0,{sink:0.95});else{marble(k,COL.white);k.cyl(x,y+1.5,z-0.95,0.6,0.25,4,5,{caps:false})}
}
// the palace's face to the city: fourteen tall columns, the middle four stepping forward to carry the balcony the ruler speaks from;
// bronze doors in a deep arch, statues in their own small temples between; over the balcony a second order and the great gable
function* grandFront(k,L){
  const z=-56,h=16,top=P+h,w=44,b=P+0.66;
  for(let i=0;i<3;i++){marble(k,i%2?COL.warm:COL.marble);const o=(2-i)*0.55;k.box(-w-0.4-o,P,z-2.2-o,w+0.4+o,P+0.22*(i+1),-40,{faces:'nwe'});k.box(-12.6-o,P,z-6.6-o,12.6+o,P+0.22*(i+1),z-2.2-o,{faces:'nwet'});deck(k,-w-0.4-o,z-2.2-o,w+0.4+o,z-1.4,P+0.22*(i+1))}
  marble(k,[0.74,0.62,0.49],0.62,3);deck(k,-w-0.4,z-2.2,w+0.4,-40,b);
  yield;
  const O=x=>({flutes:22,seg:20});
  for(const s of [-1,1]){for(const x of [17.2,25.2,33.2,36.7,41])column(k,s*x,b,z,h-0.66,1.2,L,O());yield;for(const x of [6.2,9.8])column(k,s*x,b,z-3.9,h-0.66,1.2,L,O());column(k,s*41,b,z+8,h-0.66,1.2,L,O());yield}
  // flat pilasters answer them on the wall
  if(L<2)for(const s of [-1,1])for(const x of [9.6,17.2,25.2,33.2,41]){marble(k,COL.white,0.9,0.26);k.wall(s*x+0.95,-40.4,s*x-0.95,-40.4,b+0.9,top-1.8);marble(k,COL.white,0.85);k.box(s*x-0.95,b,-40.4,s*x+0.95,top,-40,{faces:'we'});k.box(s*x-1.2,b,-40.75,s*x+1.2,b+0.9,-40,{faces:'nwet'});k.box(s*x-1.05,top-1.8,-40.6,s*x+1.05,top-1.5,-40,{faces:'nweb'});k.box(s*x-1.3,top-1.2,-40.9,s*x+1.3,top,-40,{faces:'nweb'})}
  yield;
  entablature(k,-w,z-2,w,-40,top,2,L,{out:1.2,top:false});entablature(k,-11.8,z-5.9,11.8,z-1.9,top,2,L,{out:1.2,top:false});
  marble(k,COL.shade,1,3);deck(k,-w,z-2,w,-40,P+18);deck(k,-11.8,z-5.9,11.8,z-2,P+18.02);
  marble(k,COL.warm,0.7,3);k.quad([-w,top,z-2],[w,top,z-2],[w,top,-40],[-w,top,-40]);k.quad([-11.8,top,z-5.9],[11.8,top,z-5.9],[11.8,top,z-2],[-11.8,top,z-2]);
  yield;
  if(L<2){balustrade(k,[[-w+0.3,-40.3],[-w+0.3,z-1.7],[-11.5,z-1.7],[-11.5,z-5.6],[11.5,z-5.6],[11.5,z-1.7],[w-0.3,z-1.7],[w-0.3,-40.3]],P+18,L,{h:1.2,every:7});yield}
  // the doors
  marble(k,COL.warm);k.push({y:P+0.66,z:-41.3});k.arch(6.6,11,2.6,2.3,{top:13.2,seg:L?6:14,voussoirs:!L,stone:{id:2,color:COL.white}});k.pop();
  k.push({y:0.66});yield* bronzeDoors(k,6.6,11,-40.35,L);k.pop();
  if(L<2){marble(k);molding(k,[[5.5,-42.6],[-5.5,-42.6]],P+13.86,0.8,0.7,L,false);
    for(const s of [-1,1]){lantern(k,s*6.9,b,-44.2,2.6,L);if(!L){k.mat(8,{color:COL.faddras,y:0.7});k.box(s*3.6-0.35,b+6.4,-43.4,s*3.6+0.35,b+7.1,-42.8);gold(k);k.box(s*3.6-0.42,b+7.1,-43.5,s*3.6+0.42,b+7.25,-42.6)}}}
  yield;
  if(L<2){let i=0;for(const [x,f] of [[-29.2,'warking'],[-21.2,'sercie'],[-13.4,'scholar'],[13.4,'gladiator'],[21.2,'warking'],[29.2,'sercie']])yield* aedicule(k,x,-40,f,L);
    // long banners in the wide bays, clear of the shafts
    for(const x of [-29.2,-21.2,21.2,29.2])banner(k,x,P+15.6,z+0.1,2.9,6.4,0,COL.blue,COL.yellow,L);yield;
    // braziers between the columns
    for(const x of [-37.5,-21.2,-13,13,21.2,37.5]){bronze(k);k.lathe([[0.55,0],[0.5,0.16],[0.16,0.4],[0.13,1.3],[0.3,1.5],[0.75,1.9],[0.8,2.05],[0.6,2.02]],L?6:12,{x,y:b,z:z+3.4});k.mat(8,{color:COL.faddras,y:0});k.sphere(x,b+2.02,z+3.4,0.6,0.34,0.6,{seg:8,rings:5})}}
  // ---- over the balcony: six columns, the awning before the three doors, the gable ----
  const u=P+18,uh=6.4,zu=-43.4;
  for(const s of [-1,1])for(const x of [3.6,10.4,17.2,20.6])column(k,s*x,u,zu,uh,0.62,L,{flutes:18,seg:12,big:true});
  yield;
  const Y=u+uh;marble(k);entablature(k,-22,zu-0.95,22,-39,Y,2,L,{out:0.9,top:false});
  marble(k,COL.warm,0.65,3);k.quad([-22,Y,zu-0.95],[22,Y,zu-0.95],[22,Y,-39],[-22,Y,-39]);
  if(L<2){for(const x of [-7,0,7]){marble(k,COL.warm);k.box(x-2.2,u,-40.3,x+2.2,u+5.4,-40,{faces:'nwet'});bronze(k,0.8);archPanel(k,x,u,-40.36,3.2,4.9,L?4:10);if(!L){glass(k,0.75);for(const q of [-0.72,0.72])k.quad([x+q+0.5,u+0.9,-40.42],[x+q-0.5,u+0.9,-40.42],[x+q-0.5,u+3.7,-40.42],[x+q+0.5,u+3.7,-40.42])}}
    paint(k,COL.cream);k.id=6;k.sheet([[[-9.6,Y-0.5,zu-0.7],[-3.2,Y-0.5,zu-0.7],[3.2,Y-0.5,zu-0.7],[9.6,Y-0.5,zu-0.7]],[[-9.6,Y-1.5,zu-4.2],[-3.2,Y-1.35,zu-4.2],[3.2,Y-1.35,zu-4.2],[9.6,Y-1.5,zu-4.2]],[[-9.6,Y-2.1,zu-4.25],[-3.2,Y-1.9,zu-4.25],[3.2,Y-1.9,zu-4.25],[9.6,Y-2.1,zu-4.25]]],{wind:(a,v)=>v*0.12});
    gold(k);for(const x of [-9.6,-3.2,3.2,9.6])k.tube([[x,u,zu-4.2],[x,Y-1.4,zu-4.2]],0.07,{seg:5})}
  yield;
  yield* gable(k,L,24.2,Y+2,7.4,zu-1.9,-26);
}
// the great gable: deep raking cornices, and in the hollow of it the peoples of the kingdom coming from both ends to the sun
function* gable(k,L,w,y,h,z0,z1){
  const deep=1.5,t=0.95;marble(k,COL.marble);k.box(-w,y,z0,w,y+0.75,z0+deep+0.6,{faces:'nwetb'});
  const base=y+0.75,H=h-0.75,at=q=>base+H*(1-Math.abs(q)/w);
  marble(k,[0.13,0.18,0.28],0.8);k.tri([w,base,z0+deep],[-w,base,z0+deep],[0,base+H,z0+deep]);marble(k);k.tri([-w,y,z1],[w,y,z1],[0,y+h,z1]);
  k.mat(11,{color:COL.lead2});k.quad([-w-0.3,y+0.6,z1],[0,y+h+0.75,z1],[0,y+h+0.75,z0],[-w-0.3,y+0.6,z0]);k.quad([w+0.3,y+0.6,z0],[0,y+h+0.75,z0],[0,y+h+0.75,z1],[w+0.3,y+0.6,z1]);
  marble(k);for(const s of [-1,1]){const l=Math.hypot(w,H),nx=s*H/l,ny=w/l,A=[s*w,base],B=[0,base+H],E=(p,q)=>[p[0]+nx*q*0,p[1]+q],F=(p,q,z)=>[p[0],p[1]+q,z];
    // three fascias, each proud of the one under it
    for(const [q0,q1,zz] of [[-0.25,0.2,z0+0.55],[0.2,0.62,z0+0.2],[0.62,1.0,z0-0.2]]){const a=F(A,q0,zz),b=F(B,q0,zz),c=F(B,q1,zz),d=F(A,q1,zz),a2=F(A,q0,z0+deep),b2=F(B,q0,z0+deep);
      if(s>0){k.quad(a,b,c,d);k.quad(b,a,a2,b2)}else{k.quad(b,a,d,c);k.quad(a,b,b2,a2)}}
    if(!L){gold(k);k.tube([[A[0],A[1]+0.2,z0+0.18],[B[0],B[1]+0.2,z0+0.18]],0.09,{seg:4,caps:false});marble(k,COL.marble,0.85);
      const n=26;for(let i=1;i<n;i++){const f=i/n,xx=s*w*(1-f),yy=base+H*f;k.box(xx-0.2,yy-0.62,z0+0.6,xx+0.2,yy-0.2,z0+deep,{faces:'nweb'})}}
    marble(k)}
  yield;
  // acroteria: a sun at the peak, winged flames at the ends
  gold(k);const p=[],m=L?10:28;for(let i=0;i<=m;i++){const a=TAU*i/m;p.push([Math.cos(a)*1.25,y+h+3.1+Math.sin(a)*1.25,z0+0.5])}k.tube(p,0.17,{seg:L?3:6,caps:false});k.sphere(0,y+h+3.1,z0+0.5,0.6,0.6,0.35,{seg:L?6:12,rings:L?4:8});k.cyl(0,y+h+0.6,z0+0.5,0.5,0.16,1.4,6,{caps:false});
  if(!L)for(let i=0;i<16;i++){const a=TAU*i/16,c=Math.cos(a),q=Math.sin(a);k.tube([[c*1.4,y+h+3.1+q*1.4,z0+0.5],[c*(i%2?1.8:2.2),y+h+3.1+q*(i%2?1.8:2.2),z0+0.5]],f=>0.09*(1-f)+0.01,{seg:3,caps:false})}
  for(const s of [-1,1])k.lathe([[0.75,0],[0.3,0.5],[0.62,1.2],[0.34,1.9],[0.05,3]],L?4:8,{x:s*(w-0.4),y:y+1.5,z:z0+0.5});
  if(L)return;
  // the figures: tallest at the middle, down to the ones that lie in the corners
  marble(k,COL.warm);k.box(-w*0.82,base,z0+0.15,w*0.82,base+0.55,z0+deep,{faces:'nwet'});
  gold(k);for(let i=0;i<28;i++){const a=TAU*i/28,c=Math.cos(a),q=Math.sin(a),r1=i%2?2.1:2.9;k.tri([c*1.25+q*0.1,base+3.3+q*1.25-c*0.1,z0+deep-0.12],[c*1.25-q*0.1,base+3.3+q*1.25+c*0.1,z0+deep-0.12],[c*r1,base+3.3+q*r1,z0+deep-0.06])}
  const cast=[['gado',0,1.02],['sercie',3.3,1.04],['warking',6.2,0.86],['scholar',9.1,0.86],['gladiator',11.9,0.70],['sercie',14.6,0.54]];
  for(const [f,x,s] of cast)for(const e of x?[-1,1]:[1]){const g=f==='gado'?0.62:0.98;yield* figure(k,f,e*x,base+0.55,z0+0.75,-e*(x?0.42:0),f==='gado'?0.84:s*1.03,{sink:f==='gado'?1.5:g,white:true})}
}
// a sentry's house at the head of the stair: four columns, a little dome, a pennant
function guardhouse(k,x,z,L){
  marble(k,COL.warm);k.box(x-2,P,z-2,x+2,P+0.5,z+2,{faces:'nswet'});marble(k,COL.shade,0.6);k.box(x-1.15,P+0.5,z-1.1,x+1.15,P+4,z+1.4,{faces:'swe'});
  for(const a of [-1,1])for(const b of [-1,1])column(k,x+a*1.6,P+0.5,z+b*1.6,3.5,0.24,L,{flutes:12,seg:8});
  marble(k);k.box(x-2,P+4,z-2,x+2,P+4.5,z+2,{faces:'nsweb'});molding(k,rectPath(x-2,z-2,x+2,z+2),P+4.5,0.35,0.3,L);dome(k,x,P+4.85,z,1.9,1.5,L,{ribs:8,seg:L?8:20,id:11,color:COL.lead2});
  gold(k);k.tube([[x,P+6.3,z],[x,P+9.6,z]],0.06,{seg:4});paint(k,COL.blue);k.id=6;k.sheet([[[x,P+9.5,z],[x+0.9,P+9.4,z],[x+1.9,P+9.1,z]],[[x,P+8.5,z],[x+0.9,P+8.7,z],[x+1.9,P+8.9,z]]],{wind:u=>u*0.3});
}
// down the middle of the great stair: water from basin to basin between beds of clipped box and roses
function* waterStair(k,L){
  const n=5,run=24/n;
  for(let i=0;i<n;i++){const z0=ZF+i*run,z1=z0+run,y=1.15+i*1.2;
    marble(k,COL.warm);k.box(-5.2,0,z0,5.2,y,z1,{faces:'nwe'});for(const s of [-1,1]){k.box(s*2.6-0.22,y,z0,s*2.6+0.22,y+0.5,z1,{faces:'nswet'});k.box(s*5-0.25,y,z0,s*5+0.25,y+0.75,z1,{faces:'nswet'});molding(k,s>0?[[5.25,z0],[5.25,z1]]:[[-5.25,z1],[-5.25,z0]],y+0.55,0.22,0.16,L,false)}
    k.box(-2.4,y,z0,2.4,y+0.42,z0+0.4,{faces:'nst'});if(!i){marble(k,COL.white,1,2);k.wall(4.9,z0-0.05,-4.9,z0-0.05,0.25,1.0)}
    k.mat(9,{color:[0.03,0.15,0.18]});deck(k,-2.4,z0+0.3,2.4,z1,y+0.36);if(i){k.mat(9,{color:[0.05,0.2,0.24],y:-1});k.quad([1.9,y-0.8,z0-0.05],[-1.9,y-0.8,z0-0.05],[-1.9,y+0.43,z0-0.02],[1.9,y+0.43,z0-0.02])}
    for(const s of [-1,1]){k.mat(15,{color:[0.05,0.045,0.03]});deck(k,s>0?2.8:-4.8,z0,s>0?4.8:-2.8,z1,y+0.3);
      if(L===1){k.mat(10,{color:COL.leaf});k.box(s*3.8-0.95,y+0.3,z0+0.3,s*3.8+0.95,y+1.0,z1-0.3,{faces:'nswet'})}
      else for(let j=0;j<7;j++){k.mat(10,{color:j%2?[0.05,0.115,0.032]:[0.07,0.14,0.04],y:0.02,seed:(j*0.37)%1});k.sphere(s*3.8+(j%2?0.35:-0.35),y+0.55,z0+0.5+j*0.63,0.72,0.55,0.6,{seg:7,rings:5,noise:(a,b,c)=>1+0.16*Math.sin(a*9+j)*Math.sin(b*8)*Math.sin(c*9+i)});
        k.mat(10,{color:[[0.55,0.10,0.14],[0.70,0.62,0.48],[0.60,0.30,0.10]][(i+j)%3],y:0.03});for(let q=0;q<3;q++)k.sphere(s*3.8+Math.sin(q*2.4+j)*0.75,y+0.98+0.08*Math.sin(q*5+j),z0+0.5+j*0.63+Math.cos(q*2.4+j)*0.4,0.14,0.11,0.14,{seg:4,rings:3})}}
    yield}
}

function* portico(k,L){
  const z=-56,h=16,top=P+h,w=44;
  for(let i=0;i<12;i++){column(k,-41+i*(82/11),P,z,h,1.25,L,{flutes:L?0:20,seg:16});if(i%2)yield}
  for(const s of [-1,1])column(k,s*41,P,z+8,h,1.25,L,{flutes:L?0:20,seg:16});
  yield;
  entablature(k,-w,z-2,w,-40,top,2,L,{out:1.2,top:false});
  marble(k,COL.shade);deck(k,-w,z-2,w,-40,P+18);
  if(L<2){k.quad([-w,top,z-2],[w,top,z-2],[w,top,-40],[-w,top,-40]);
    // the balcony's middle bows forward, on corbels
    marble(k);k.box(-11,P+17.2,z-5.5,11,P+18.02,z-2,{faces:'nsweb'});deck(k,-11,z-5.5,11,z-2,P+18.02);
    for(const x of [-9,-3,3,9]){k.quad([x-0.5,P+17.2,z-2],[x+0.5,P+17.2,z-2],[x+0.5,P+15,z-2],[x-0.5,P+15,z-2]);k.quad([x-0.5,P+17.2,z-5],[x+0.5,P+17.2,z-5],[x+0.5,P+15,z-2],[x-0.5,P+15,z-2]);k.tri([x-0.5,P+17.2,z-5],[x-0.5,P+15,z-2],[x-0.5,P+17.2,z-2]);k.tri([x+0.5,P+17.2,z-2],[x+0.5,P+15,z-2],[x+0.5,P+17.2,z-5])}
    yield;
    balustrade(k,[[-w+0.3,-40.3],[-w+0.3,z-1.7],[-11,z-1.7],[-11,z-5.2],[11,z-5.2],[11,z-1.7],[w-0.3,z-1.7],[w-0.3,-40.3]],P+18,L,{h:1.2,every:7});
    yield;
    // awnings and the doors onto the balcony
    for(const x of [-7,0,7]){gold(k);archPanel(k,x,P+18,-40.12,3.4,4.8,L?4:8)}
    paint(k,COL.cream);k.id=6;k.sheet([[[-10,P+23.6,-40.2],[0,P+23.6,-40.2],[10,P+23.6,-40.2]],[[-10,P+22,-46],[0,P+22.3,-46],[10,P+22,-46]]],{wind:(u,v)=>v*0.15});
    gold(k);for(const x of [-10,10])k.tube([[x,P+18,-46],[x,P+22.1,-46]],0.1,{seg:5});
  }
  yield;
  // the great doors, gilded, behind the columns, and banners between them
  marble(k,COL.warm);k.box(-8.5,P,-40.5,8.5,P+14.5,-40,{faces:'nwet'});gold(k);archPanel(k,0,P,-40.56,11,13,L?5:14);
  if(L<2){dark(k,[0.09,0.055,0.02]);for(const s of [-1,1]){k.quad([s*0.15+2.3,P+0.3,-40.62],[s*0.15-2.3,P+0.3,-40.62],[s*0.15-2.3,P+7,-40.62],[s*0.15+2.3,P+7,-40.62])}
    marble(k);for(const s of [-1,1])column(k,s*7.2,P,-41,13,0.7,L,{etched:!L});
    for(const x of [-33.6,-18.6,18.6,33.6])banner(k,x,P+15,z+0.2,3.4,11,0,COL.blue,COL.yellow,L);
    for(const s of [-1,1])lantern(k,s*11,P,-43,2.6,L)}
  yield;
}

// the same porch turned about for the face that looks over the bay
function* bayPortico(k,L){
  const turn={z:20,yaw:Math.PI},it=portico(k,L);
  for(;;){k.push(turn);const r=it.next();k.pop();if(r.done)return;yield}
}

// one of the three tegastones: a great curved rib of stone from the roof to a spire over the dome, inlaid with gadinium
function tegastone(k,a,L){
  const n=L===0?28:L===1?10:4,B=[[55,31],[58,68],[34,RING_Y-1],[14,RING_Y+0.5]],c=Math.cos(a),s=Math.sin(a),S=[];
  const bez=(t,i)=>{const u=1-t;return u*u*u*B[0][i]+3*u*u*t*B[1][i]+3*u*t*t*B[2][i]+t*t*t*B[3][i]};
  for(let i=0;i<=n;i++){const t=i/n,r=bez(t,0),y=bez(t,1),t0=Math.max(0,t-0.01),t1=Math.min(1,t+0.01),dr=bez(t1,0)-bez(t0,0),dy=bez(t1,1)-bez(t0,1),l=Math.hypot(dr,dy)||1;
    S.push({r,y,nr:dy/l,ny:-dr/l,w:17-11*t,d:12-7.5*t})}
  const pt=(q,o,side)=>{const r=q.r+q.nr*o;return [c*r-s*side,q.y+q.ny*o,DOME.z+s*r+c*side]};
  const band=(A,C,o0,s0,o1,s1)=>k.quad(pt(A,o0(A),s0(A)),pt(C,o0(C),s0(C)),pt(C,o1(C),s1(C)),pt(A,o1(A),s1(A)));
  const out=q=>q.d/2,inn=q=>-q.d/2,L_=q=>-q.w/2,R_=q=>q.w/2;
  marble(k,COL.warm);
  for(let i=0;i<n;i++){const A=S[i],C=S[i+1];band(A,C,out,R_,out,L_);band(A,C,inn,L_,inn,R_);band(A,C,out,L_,inn,L_);band(A,C,inn,R_,out,R_)}
  k.quad(pt(S[n],out(S[n]),L_(S[n])),pt(S[n],inn(S[n]),L_(S[n])),pt(S[n],inn(S[n]),R_(S[n])),pt(S[n],out(S[n]),R_(S[n])));
  if(L<2){gold(k);const o=q=>q.d/2+0.18,l=q=>-q.w*0.2,r=q=>q.w*0.2;
    for(let i=0;i<n;i++){const A=S[i],C=S[i+1];band(A,C,o,r,o,l);band(A,C,o,l,out,l);band(A,C,out,r,o,r)
      if(!L&&i%2===0){band(A,C,q=>q.d/2+0.08,q=>q.w*0.47,q=>q.d/2+0.08,q=>q.w*0.33);band(A,C,q=>q.d/2+0.08,q=>-q.w*0.33,q=>q.d/2+0.08,q=>-q.w*0.47)}}
    if(!L)for(let i=3;i<n-2;i+=5){const q=S[i];const p=pt(q,q.d/2+0.35,0);k.sphere(...p,0.8,0.8,0.8,{seg:10,rings:7})}}
  // footing and pinnacle
  k.push({x:c*55,y:30,z:DOME.z+s*55,yaw:-a});marble(k,COL.shade);k.box(-8.5,-2,-10,8.5,5.6,10,{faces:'nswet'});if(L<2)molding(k,rectPath(-8.5,-10,8.5,10),5,0.6,0.5,L);k.pop();
  const e=S[n],tx=c*e.r,tz=DOME.z+s*e.r;
  marble(k,COL.warm);k.cyl(tx,e.y-1.6,tz,2.2,1.6,3,L?L>1?4:6:10,{caps:false});
  gold(k);k.lathe([[2,0],[1.1,1.2],[1.5,2.1],[0.6,3],[0.22,6.6],[0,7.6]],L?L>1?4:6:10,{x:tx,y:e.y+1.4,z:tz});
}

function* centralDome(k,L){
  const z=DOME.z,y=P+26.4,r=34,h=DRUM,seg=L?L>1?10:24:64;
  // the drum: tall windows inside a ring of columns
  marble(k,COL.shade);k.cyl(0,y,z,r+5,r+5,2,seg,{smooth:false});
  marble(k);k.win({bay:5.3,floor:(h-2)/2,kind:2});k.lathe([[r-3,2],[r-3,h]],seg,{y,z});k.win(null);
  const nc=L?16:32;
  if(L<2)for(let i=0;i<nc;i++){const a=TAU*(i+0.5)/nc;column(k,Math.cos(a)*(r+0.6),y+2,z+Math.sin(a)*(r+0.6),h-2,0.75,L);if(i%4===3)yield}
  else for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8;column(k,Math.cos(a)*(r+0.6),y+2,z+Math.sin(a)*(r+0.6),h-2,1.4,L)}
  marble(k);k.lathe([[r-3,h],[r+1.6,h],[r+1.8,h+0.5],[r+2.4,h+1],[r+2.4,h+1.5],[r-1,h+1.6]],seg,{y,z});
  if(L<2){balustrade(k,circlePath(0,z,r+1.8,L?20:40),y+h+1.5,L,{closed:true,h:1,every:30,balls:false,space:1})}
  marble(k,COL.warm);k.cyl(0,y+h+1.5,z,r-1.5,r-1.5,1.6,seg,{caps:false});
  yield;
  dome(k,0,y+h+3.1,z,r-2.6,CAP,L,{color:COL.white,id:2,ribs:24,lantern:L<2?7.5:0,seg:L?L>1?10:32:96});
  if(L>=2){gold(k);k.lathe([[3.4,0],[0,8]],4,{y:y+h+CAP+2,z})}
  yield;
  for(const a of [Math.PI/2,Math.PI*7/6,Math.PI*11/6]){tegastone(k,a,L);yield}
  // the ring the three stones hold
  gold(k);const p=[],m=L?L>1?6:18:48;for(let i=0;i<=m;i++){const a=TAU*i/m;p.push([Math.cos(a)*14,RING_Y,z+Math.sin(a)*14])}k.tube(p,0.7,{seg:L?3:8,caps:false});
}

// a wing's colonnade before the wall at z, looking toward dir
function* loggia(k,a,b,z,dir,h,L){
  const at=d=>z+dir*d,y1=P+h,n=13;
  for(let i=0;i<n;i++){column(k,a+(b-a)*i/(n-1),P,at(3.2),h-1.6,0.72,L);if(i%3===2)yield}
  entablature(k,Math.min(a,b)-1.5,Math.min(z,at(4.6)),Math.max(a,b)+1.5,Math.max(z,at(4.6)),y1-1.6,1.6,L,{out:0.7,dentils:false});
  balustrade(k,[[a,at(4.2)],[b,at(4.2)]],y1,L,{every:(94)/12});
  for(let i=1;i<12;i+=2)statue(k,a+(b-a)*i/12,y1,at(2.6),dir>0?Math.PI:0,0.85,L);
  for(let i=2;i<12;i+=4)banner(k,a+(b-a)*(i+0.5)/12,y1-2.2,at(3.4),2.6,8,dir>0?Math.PI:0,COL.blue,COL.yellow,L);
}

// a wing: four halls of three stories round a courtyard, domed pavilions at the outer corners
function* wing(k,s,L){
  const h=16.5,y1=P+h,xi=s*70,xo=s*196,lo=Math.min(xi,xo),hi=Math.max(xi,xo),z0=-78,z1=94,D=15;
  const hall=(a,b,c,d)=>{marble(k,COL.marble);shell(k,a,b,c,d,P,y1,{fh:5.5,bay:4.6,kind:3});entablature(k,a,b,c,d,y1,1.6,L,{out:0.9,frieze:COL.shade,dentils:false,top:false});
    k.mat(11,{color:COL.lead2});k.hip(a-0.2,b-0.2,c+0.2,d+0.2,y1+1.6,4.6,{over:0.7,ridge:!L})};
  hall(lo,z0,hi,z0+D);yield;hall(lo,z1-D,hi,z1);yield;
  if(s<0){hall(lo,z0+D,lo+D,SANCTUARY.z0);hall(lo,SANCTUARY.z1,lo+D,z1-D)}else hall(hi-D,z0+D,hi,z1-D);yield;hall(s<0?hi-D:lo,z0+D,s<0?hi:lo+D,z1-D);yield;
  // a colonnade across the front, between the pavilions, and another toward the bay
  if(L<2){yield* loggia(k,s*76,s*170,z0,-1,h,L);yield* loggia(k,s*76,s*170,z1,1,h,L)}
  else column(k,s*123,P,z0-3,h,2,L);
  yield;
  for(const [px,pz] of [[s*187,z0+7],[s*187,z1-7],[s*76,z0+7]]){
    marble(k,COL.white);shell(k,px-10,pz-10,px+10,pz+10,P,y1+7,{fh:5.9,bay:5,kind:3});entablature(k,px-10,pz-10,px+10,pz+10,y1+7,2,L,{out:1.1});
    if(L<2)balustrade(k,rectPath(px-9.6,pz-9.6,px+9.6,pz+9.6),y1+9,L,{closed:true,every:6.4});
    marble(k,COL.warm);k.cyl(px,y1+9,pz,7.4,7.4,2,L?L>1?8:16:32);
    dome(k,px,y1+11,pz,7,7,L,{lantern:L<2?4.5:0,ribs:10,seg:L?L>1?8:16:36});yield}
  // the gallery that joins the wing to the main hall
  marble(k);shell(k,Math.min(s*62,s*70),-14,Math.max(s*62,s*70),34,P,P+11,{fh:5.5,bay:4,kind:2,faces:'ns'});
  entablature(k,Math.min(s*62,s*70),-14,Math.max(s*62,s*70),34,P+11,1.2,L,{out:0.6,dentils:false});
}

// the round feast hall: a colonnaded rotunda under a shallow dome
function* feastHall(k,cx,cz,L){
  const r=25,seg=L?L>1?10:24:72;
  marble(k,COL.warm);k.cyl(cx,P,cz,r+5,r+5,0.9,seg);
  marble(k);k.win({bay:5,floor:7.5,kind:2});k.lathe([[r,0.9],[r,15.9]],seg,{x:cx,y:P,z:cz});k.win(null);
  const n=L?L>1?8:16:32;for(let i=0;i<n;i++){const a=TAU*(i+0.5)/n;column(k,cx+Math.cos(a)*(r+3.4),P+0.9,cz+Math.sin(a)*(r+3.4),13,L>1?1.3:0.8,L);if(i%4===3)yield}
  marble(k);k.lathe([[r,13.9],[r+4.6,13.9],[r+4.8,14.6],[r+5.2,15.2],[r+5.2,15.9],[r,16]],seg,{x:cx,y:P,z:cz});
  if(L<2)balustrade(k,circlePath(cx,cz,r+4.6,L?18:36),P+15.9,L,{closed:true,h:1,every:40,balls:false,space:1.1});
  marble(k,COL.warm);k.cyl(cx,P+15.9,cz,r-1,r-1,3,seg,{caps:false});
  dome(k,cx,P+18.9,cz,r-1.5,11,L,{ribs:20,lantern:L<2?7:0,seg:L?L>1?10:24:72});
}

// the council chamber under its dome of tinted glass with gadinium ribs
function* council(k,cx,cz,L){
  const r=20,seg=L?L>1?10:24:72;
  marble(k,COL.marble);k.win({bay:4.6,floor:6.5,kind:3});k.lathe([[r+2,0],[r+2,13]],L?L>1?8:12:24,{x:cx,y:P,z:cz,smooth:false});k.win(null);
  marble(k);k.lathe([[r+2,13],[r+3.2,13.6],[r+3.2,14.4],[r,14.6]],seg,{x:cx,y:P,z:cz});
  if(L<2)for(let i=0;i<12;i++){const a=TAU*(i+0.5)/12,x=cx+Math.cos(a)*(r+2.6),z=cz+Math.sin(a)*(r+2.6);gold(k);k.lathe([[0.55,0],[0.3,1.2],[0.55,1.8],[0,3.6]],L?5:8,{x,y:P+14.4,z})}
  yield;
  dome(k,cx,P+14.5,cz,r-0.4,17,L,{id:7,color:[0.04,0.13,0.17],y2:0.55,ribs:24,lantern:L<2?7.5:0,seg:L?L>1?10:24:72});
  if(!L){gold(k);for(const [f,q] of [[0.42,0.92],[0.72,0.69]]){const p=[];for(let i=0;i<=72;i++){const a=TAU*i/72;p.push([cx+Math.cos(a)*(r-0.4)*q,P+14.5+17*f,cz+Math.sin(a)*(r-0.4)*q])}k.tube(p,0.16,{seg:4,caps:false})}}
}

// courtyard planting: a lawn, paths round the middle, pools, cypresses and fountains
function* court(k,s,L,rnd){
  const cx=s*133,cz=8;
  k.mat(15,{color:COL.lawn});deck(k,Math.min(s*85,s*181),-63,Math.max(s*85,s*181),79,P+0.06);
  if(L>=2)return;
  for(const sx of [-1,1])for(const sz of [-1,1]){if(s>0&&sx>0&&sz>0)continue;const x=cx+sx*36,z=cz+sz*52;pool(k,x-7,z-9,x+7,z+9,P,L);
    for(const [dx,dz] of [[-9,-11],[9,-11],[-9,11],[9,11],[0,sz*14]])cypress(k,x+dx,P,z+dz,6+rnd()*3,L);
    tree(k,cx+sx*(36+rnd()*3),P,cz+sz*(27+rnd()*5),3+rnd(),L);statue(k,cx+sx*22,P,cz+sz*44,sz>0?0:Math.PI,1,L);yield}
  marble(k,COL.warm);for(const [a,b,c,d] of [[cx-47,cz-3,cx-31,cz+3],[cx+31,cz-3,cx+47,cz+3],[cx-3,cz-70,cx+3,cz-31],[cx-3,cz+31,cx+3,cz+70]])deck(k,a,b,c,d,P+0.12);
}

// Aritea's courtyard: four ranges of two stories shut it in; a cloister on three sides, the tomalt wall on the fourth (with the
// padayipm's hole), the wiverwell with its bench, the great froughter leaning over them and two young ones
function* ariteaCourt(k,L,rnd){
  const {x0,x1,z0,z1}=ARITEA_COURT,H=10,y1=P+H,mz=(z0+z1)/2,lead=()=>k.mat(11,{color:COL.lead2});
  const range=(a,b,c,d,windows=true)=>{marble(k,COL.marble);if(windows)shell(k,a,b,c,d,P,y1,{fh:5,bay:4.2,kind:3,doors:false});else k.box(a,P,b,c,y1,d,{faces:'nswe'});
    if(L<2)molding(k,rectPath(a,b,c,d),y1-0.5,0.5,0.4,L);lead();k.hip(a,b,c,d,y1,2.4,{over:0.4,ridge:!L})};
  range(x0-6,z0-6,x1+4,z0);range(x0-6,z0,x0,z1+2,false);range(x1,z0,x1+4,z1+2);range(x0,z1,x1,z1+2);yield;
  // Aritea's rooms: a fourth story over the court, its doors opening on a balcony
  marble(k,COL.white);shell(k,147,79,171,93,P+17.9,P+23.4,{fh:5.5,bay:4,kind:3,doors:false});lead();k.hip(147,79,171,93,P+23.4,2.8,{over:0.6,ridge:!L});
  marble(k);k.box(149,P+17.8,76.2,169,P+18.4,79.2);
  if(L<2){for(let x=150;x<=168;x+=6){k.box(x-0.25,P+16.6,77.6,x+0.25,P+17.8,79);k.box(x-0.25,P+15.6,78.4,x+0.25,P+16.6,79)}
    balustrade(k,[[149.2,78.9],[149.2,76.4],[168.8,76.4],[168.8,78.9]],P+18.4,L,{h:1,every:6.5,balls:!L});
    for(const x of [153,159,165]){gold(k);archPanel(k,x,P+18.4,78.95,2.4,3.6,L?4:8);glass(k,0.5);archPanel(k,x,P+18.4,78.9,1.9,3.3,L?4:8)}}
  yield;
  k.mat(15,{color:COL.lawn});deck(k,x0,z0,x1,z1,P+0.1);
  const at=(x,y,z,yaw,g,s=1)=>{k.add(g,{x,y,z,yaw,scale:s});g.dispose()};
  if(L>=2)return;
  // the well, its round walk, and the stone bench facing it under the boughs
  marble(k,COL.warm);k.disc(161,P+0.13,60,4.2,L?14:36,{inner:2.4});deck(k,164.8,58.8,174,61.2,P+0.14);
  at(161,P+0.1,60,0,wiverwell({seed:3,lod:L}));at(156.4,P+0.1,60,-Math.PI/2,bench({marble:true,lod:L}),1.15);
  yield;
  at(x0+0.35,P,mz,-Math.PI/2,tomaltWall({seed:1,lod:L,w:z1-z0,hole:true}));
  // beds of flowers inside the cloister and by the walk
  for(const [x,z,w,d,c] of COURT_BEDS)at(x,P+0.08,z,0,flowerbed({seed:c,w,d,lod:0}));
  yield;
  // the cloister: slim columns, round arches and a lean-to roof on the north, east and south
  const walk=(ax,az,bx,bz,ox,oz)=>{const n=Math.round(Math.hypot(bx-ax,bz-az)/3.6),dx=(bx-ax)/n,dz=(bz-az)/n;
    for(let i=0;i<=n;i++){const x=ax+dx*i,z=az+dz*i;marble(k);column(k,x,P,z,3,0.24,L,{flutes:0,seg:8});
      if(i<n&&!L){const p=[];for(let j=0;j<=8;j++){const a=Math.PI*j/8,t=(1-Math.cos(a))/2;p.push([x+dx*t,P+3+Math.sin(a)*1.1,z+dz*t])}marble(k,COL.warm);k.tube(p,0.16,{seg:4,caps:false})}}
    marble(k,COL.warm);k.box(Math.min(ax,bx)-0.3,P+4.1,Math.min(az,bz)-0.3,Math.max(ax,bx)+0.3,P+4.6,Math.max(az,bz)+0.3);
    const a=[ax,P+4.6,az],b=[bx,P+4.6,bz],c=[bx+ox,P+5.7,bz+oz],d=[ax+ox,P+5.7,az+oz];lead();
    const up=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2])>0;if(up)k.quad(a,b,c,d);else k.quad(b,a,d,c)};
  walk(x0+3,z0+3,x1-3,z0+3,0,-3);yield;walk(x1-3,z0+3,x1-3,z1-3,3,0);yield;walk(x1-3,z1-3,x0+3,z1-3,0,3);yield;
  for(const [x,z] of COURT_LAMPS)lantern(k,x,P,z,2.2,L);
  // short grass
  if(!L)for(let i=0;i<1500;i++){const x=x0+1+rnd()*(x1-x0-2),z=z0+1+rnd()*(z1-z0-2),a=rnd()*TAU,c=Math.cos(a)*0.022,s=Math.sin(a)*0.022;k.mat(10,{color:[0.08,0.15+rnd()*0.05,0.035],y:0.04,seed:rnd()});
    k.tri([x-c,P+0.1,z-s],[x+c,P+0.1,z+s],[x,P+0.165,z]);k.tri([x+c,P+0.1,z+s],[x-c,P+0.1,z-s],[x,P+0.165,z])}
}

// the Celestion priests' sanctuary: a tall plain block out of the west wing to the podium's face, rising from the public garden, a
// vine grown up its wall, an alcove at its foot, and on its roof the skylight over the sanctuary (scholars climb to it by night)
function* sanctuary(k,L){
  const {x0,x1,z0,z1,top}=SANCTUARY,mz=(z0+z1)/2,d=1.8,r=mulberry32(4141);
  marble(k,COL.warm);
  if(L>=2)k.box(x0,-4,z0,x1,top,z1,{faces:'nswet'});
  else{k.box(x0+d,-4,z0,x1,top,z1,{faces:'nswet'});k.box(x0,-4,z0,x0+d,top,mz-3,{faces:'nswt'});k.box(x0,-4,mz+3,x0+d,top,z1,{faces:'nswt'});
    k.box(x0,4.6,mz-3,x0+d,top,mz+3,{faces:'wtb'});k.box(x0,-4,mz-3,x0+d,0.06,mz+3,{faces:'wt'})}
  marble(k);molding(k,rectPath(x0,z0,x1,z1),top-1,1,0.7,L);
  if(L<2){balustrade(k,rectPath(x0+0.4,z0+0.4,x1-0.4,z1-0.4),top,L,{closed:true,h:1.1,every:7,balls:false});
    molding(k,rectPath(x0,z0,x1,z1),P,0.5,0.35,L);
    // gilt suns on their stems at the four corners, the priests' sign
    for(const x of [x0+0.6,x1-0.6])for(const z of [z0+0.6,z1-0.6]){marble(k);k.box(x-0.6,top,z-0.6,x+0.6,top+1.6,z+0.6);gold(k);k.cyl(x,top+1.6,z,0.12,0.08,1.6,5);
      const p=[];for(let i=0;i<=12;i++){const a=TAU*i/12;p.push([x,top+4+Math.sin(a)*0.9,z+Math.cos(a)*0.9])}k.tube(p,0.14,{seg:4,caps:false});k.sphere(x,top+4,z,0.35,0.35,0.35,{seg:6,rings:4})}
    yield;
    // tall narrow windows high up, and the dim alcove with its arch and seat
    for(const z of [z0+4,z0+8,z1-8,z1-4]){k.push({x:x0-0.04,z,yaw:Math.PI/2});marble(k,COL.shade);archPanel(k,0,P+9,0,2,7.4,L?4:8);glass(k,0.45);archPanel(k,0,P+9.3,-0.05,1.3,6.8,L?4:8);k.pop()}
    k.push({x:x0+d-0.05,z:mz,yaw:Math.PI/2});dark(k,COL.shade);archPanel(k,0,0,0,4.6,4.4,L?6:12);k.pop();
    const p=[[x0-0.1,0,mz-3]];for(let i=0;i<=10;i++){const a=Math.PI*i/10;p.push([x0-0.1,2.4+Math.sin(a)*2.5,mz-Math.cos(a)*3])}p.push([x0-0.1,0,mz+3]);marble(k);k.tube(p,0.32,{seg:L?4:8,caps:false});
    marble(k,COL.shade);k.box(x0+0.8,0,mz-1.6,x0+d,0.55,mz+1.6);
    yield}
  // the vine grown over the wall either side of the alcove, and green at its foot
  if(L===1)for(const [a,b] of [[z0+0.5,mz-3.4],[mz+3.4,z1-0.5]]){
    for(let i=0;i<(L?3:6);i++){const z=a+(b-a)*(i+r())/(L?3:6),p=[[x0-0.1,0,z]];for(let j=1;j<=6;j++)p.push([x0-0.1,j*3.4,Math.max(a,Math.min(b,p[j-1][2]+(r()-0.5)*2.6))]);k.mat(4,{color:[0.12,0.08,0.05]});k.tube(p,t=>0.13*(1-t)+0.03,{seg:3,caps:false});
      for(const q of p)for(let n=0;n<(L?2:9);n++){k.mat(10,{color:[0.045,0.1+r()*0.06,0.028],y:0.02,seed:r()});k.sphere(x0-0.1,q[1]+(r()-0.5)*3.4,q[2]+(r()-0.5)*2.6*(1.2-q[1]/30),0.22,(L?0.9:0.3)+r()*0.35,(L?0.8:0.3)+r()*0.4,{seg:5,rings:3,noise:(x,y,z)=>1+0.35*Math.sin(y*7+z*9)})}}
    yield}
  for(let i=0;i<(L>=2?0:L?6:16);i++){const z=z0+1+(z1-z0-2)*i/(L?5:15);if(Math.abs(z-mz)<4)continue;k.mat(10,{color:i%3?[0.04,0.1,0.03]:[0.08,0.15,0.04],y:0.04,seed:r()});k.sphere(x0-0.3,0.4+r()*0.3,z,0.9,0.9+r()*0.6,1.1,{seg:L?5:8,rings:L?3:5})}
  if(L<2)for(const z of [z0+1.5,z1-1.5])cypress(k,x0-0.7,0,z,9,L);
  // the skylight: a long glazed roof in a gadinium frame, faintly lit from the sanctuary below
  const [sx,sz]=SANCTUARY.skylight,y=top+0.7,h=3,A=[sx-6,y,sz-8],B=[sx+6,y,sz-8],C=[sx+6,y,sz+8],D=[sx-6,y,sz+8],E=[sx,y+h,sz-3],F=[sx,y+h,sz+3];
  marble(k);k.box(sx-6.6,top,sz-8.6,sx+6.6,y,sz+8.6,{faces:'nswet'});
  glass(k,0.55);k.quad(D,A,E,F);k.quad(B,C,F,E);k.tri(A,B,E);k.tri(C,D,F);
  if(L<2){gold(k);for(const [a,b] of [[A,B],[B,C],[C,D],[D,A],[A,E],[B,E],[C,F],[D,F],[E,F]])k.tube([a,b],0.18,{seg:4});
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);for(let i=1;i<6;i++){const t=i/6;k.tube([mix(A,D,t),mix(E,F,t)],0.1,{seg:3});k.tube([mix(B,C,t),mix(E,F,t)],0.1,{seg:3})}
    k.sphere(sx,y+h+0.7,sz,0.6,0.6,0.6,{seg:8,rings:6})}
}

// behind the palace, on the podium: a long pool between parterres under the bay portico
function* gardens(k,L,rnd){
  k.mat(15,{color:COL.lawn});deck(k,-66,62,66,120,P+0.06);deck(k,-196,100,-70,120,P+0.06);deck(k,70,100,196,120,P+0.06);
  if(L>=2){k.mat(9,{color:[0.02,0.12,0.14]});deck(k,-22,88,22,114,P+0.3);return}
  pool(k,-22,88,22,114,P,L);
  marble(k,COL.warm);for(const s of [-1,1]){deck(k,s*30-2.5,62,s*30+2.5,120,P+0.12);deck(k,s*130-3,100,s*130+3,120,P+0.12)}deck(k,-30,115,30,124,P+0.12);deck(k,-196,120.5,196,123.6,P+0.12);
  yield;
  for(let i=0;i<26;i++){const x=-190+i*15.2;if(Math.abs(x)>36){cypress(k,x,P,118,5+rnd()*2.5,L);if(!(i%3))statue(k,x+6,P,117,Math.PI,0.9,L)}if(i%8===7)yield}
  for(const s of [-1,1])for(let i=0;i<6;i++){const x=s*(40+(i%3)*9),z=68+Math.floor(i/3)*38+rnd()*4;tree(k,x,P,z,2.6+rnd()*1.2,L,i%2?COL.leaf:[0.09,0.13,0.025]);if(!L&&i%2)yield}
  for(const s of [-1,1])for(let i=0;i<9;i++){const x=s*(78+i*13.5);if(Math.abs(Math.abs(x)-150)>9){tree(k,x,P,108+rnd()*6,2.4+rnd(),L)}if(i%3===2)yield}
}

// the bay front: a double stair down to the private terrace with a water stair between its flights, a long loggia under the
// podium either side of it, parterres, and a railing with a gate toward the public gardens
function* bayFront(k,L,rnd){
  const W0=10,W1=42,n=L>=2?1:L?10:30,run=(W1-W0)/n;
  marble(k,COL.marble);
  for(const s of [-1,1]){
    if(L>=2)k.quad([s*W1,0,s>0?133:125],[s*W1,0,s>0?125:133],[s*W0,P,s>0?125:133],[s*W0,P,s>0?133:125]);
    else{k.push({x:s*W1,z:129,yaw:-s*Math.PI/2});k.stairs(8,P/n,run,n);k.pop()}
    if(L<2){
      // the rail runs down with the steps, and the wall under them is opened in arches
      marble(k);k.tube([[s*W1,1.15,132.8],[s*W0,P+1.15,132.8]],0.17,{seg:6});
      for(let i=0;i<=16;i++){const x=s*(W1-(W1-W0)*i/16),y=P*i/16;k.box(x-0.14,y,132.66,x+0.14,y+1.1,132.94,{faces:'nswe'})}
      dark(k,COL.shade);for(const [x,h] of [[13.5,3.6],[19,2.9],[24.5,2.2]]){k.push({x:s*x,z:133.06,yaw:Math.PI});archPanel(k,0,0,0,3.2,h,L?4:8);k.pop()}
      statue(k,s*43.5,0,134,Math.PI,1.5,L);lantern(k,s*9,P,132,2.6,L);
    }
    yield;
  }
  // the landing, and the water coming down from it step by step into the pool
  marble(k,COL.warm);k.box(-W0,0,124,W0,P,133,{faces:'nwet'});
  const steps=L?3:7;
  for(let i=0;i<steps;i++){const z0=133+i*8/steps,z1=133+(i+1)*8/steps,y=P-(i+1)*P/(steps+0.4);
    marble(k,COL.warm);for(const s of [-1,1])k.box(s*8-1,0,z0,s*8+1,y+0.9,z1,{faces:'nswet'});
    k.box(-7,0,z0,7,y-0.12,z1,{faces:'s'});
    k.mat(9,{color:[0.03,0.16,0.19]});deck(k,-7,z0,7,z1,y);
    k.mat(9,{color:[0.05,0.2,0.24],y:-1});k.quad([-6.6,y,z0+0.04],[6.6,y,z0+0.04],[6.6,y+P/(steps+0.4),z0+0.04],[-6.6,y+P/(steps+0.4),z0+0.04]);
  }
  pool(k,-24,141,24,148.4,0,L);
  yield;
  // the loggia: the podium walk carried out on columns
  for(const s of [-1,1]){
    const a=46,b=X-1.4,m=19,lo=Math.min(s*a,s*b),hi=Math.max(s*a,s*b);
    if(L<2)for(let i=0;i<=m;i++){column(k,s*(a+(b-a)*i/m),0,129.4,P-1.3,0.44,L,{flutes:L?0:14,seg:10});if(i%4===3)yield}
    else for(let i=0;i<=8;i++)column(k,s*(a+(b-a)*i/8),0,129.4,P-1.3,0.8,L);
    entablature(k,lo-1,124,hi+1,130.2,P-1.3,1.3,L,{out:0.5,dentils:false,top:false});marble(k,COL.shade);deck(k,lo-1,124,hi+1,130.2,P+0.02);
    if(L<2){balustrade(k,[[lo,129.9],[hi,129.9]],P,L,{every:(b-a)/10});for(let i=0;i<10;i++)urn(k,s*(a+(b-a)*(i+0.5)/10),P,129.4,L)}
    yield;
  }
  if(L<2)balustrade(k,[[-44,123.6],[-W0,123.6]],P,L),balustrade(k,[[W0,123.6],[44,123.6]],P,L);
  // the private terrace
  k.mat(15,{color:COL.lawn});deck(k,-X,124,X,ZB,0.05);
  marble(k,COL.warm);deck(k,-X,131,X,135,0.1);deck(k,-44,133,44,ZB,0.09);
  if(L>=2){marble(k);for(const s of [-1,1])k.box(Math.min(s*7,s*X),0,ZB-0.6,Math.max(s*7,s*X),1.1,ZB-0.3,{faces:'nst'});return}
  for(const s of [-1,1]){
    for(const x of [70,136]){pool(k,s*x-16,137,s*x+16,146,0,L);statue(k,s*(x+33),0,141.5,Math.PI,1,L)}
    for(let i=0;i<13;i++){const x=s*(48+i*12.2);cypress(k,x,0,147.3,4+rnd()*1.5,L)}
    yield;
    balustrade(k,s<0?[[-X+0.4,ZT],[-X+0.4,ZB-0.4],[-7,ZB-0.4]]:[[7,ZB-0.4],[X-0.4,ZB-0.4],[X-0.4,ZT]],0,L,{h:1.3});
    // the gate
    marble(k);k.box(s*5.5-0.8,0,ZB-1.2,s*5.5+0.8,3.6,ZB,{faces:'nswet'});gold(k);k.sphere(s*5.5,4.2,ZB-0.6,0.6,0.6,0.6,{seg:L?6:12,rings:L?4:8});
    k.tube([[s*4.7,2.6,ZB-0.6],[s*2.4,3.3,ZB-0.6],[0,3.7,ZB-0.6]],0.09,{seg:4});for(let i=0;i<(L?3:9);i++){const x=s*(0.25+i*(L?1.6:0.54));k.tube([[x,0.1,ZB-0.6],[x,3.65-x*x*0.045,ZB-0.6]],0.05,{seg:4,caps:false})}
    lantern(k,s*5.5,4.7,ZB-0.6,0.4,L);
    yield;
  }
}
function urn(k,x,y,z,L){
  marble(k);k.lathe([[0.3,0],[0.14,0.16],[0.34,0.3],[0.55,0.75],[0.42,0.8]],L?5:9,{x,y,z});
  k.mat(10,{color:COL.leaf,y:0.08});k.sphere(x,y+0.95,z,0.46,0.34,0.46,{seg:L?5:8,rings:L?3:5});
}

// the dragon eyrie: a slim tower with landing ledges, an open loft and a pointed cap
function* eyrie(k,cx,cz,L){
  const seg=L?L>1?6:12:28;
  marble(k,COL.shade);k.cyl(cx,3,cz,8.2,7.4,5,seg,{caps:false});
  marble(k,COL.marble);k.lathe([[6.4,5],[5.6,20],[5,38],[4.6,51]],seg,{x:cx,z:cz,y:3});
  if(L<2){glass(k,0.6);for(let i=0;i<7;i++){const a=i*2.3+0.4,y=15+i*5.6,r=6.45-i*0.27;k.push({x:cx+Math.cos(a)*r,y,z:cz+Math.sin(a)*r,yaw:-a-Math.PI/2});archPanel(k,0,0,-0.02,0.9,2.2,4);k.pop()}}
  for(const [y,r0,turn] of [[27,11,-2.2],[39,10,0.6],[50,9.5,-1.2]]){
    // a ledge wide enough for a dragon, on corbels, with its gilded perch
    const a0=turn-1.25,a1=turn+1.25,m=L?L>1?3:6:16,outer=circlePath(cx,cz,r0,m,a0,a1),path=[[cx,cz],...outer];
    marble(k,COL.warm);k.prism(path,y-0.9,y,{cap:'both'});
    if(L<2){balustrade(k,outer,y,L,{h:0.7,every:99,space:1.4,balls:false});
      marble(k,COL.shade);for(let i=0;i<=4;i++){const a=a0+(a1-a0)*(i+0.5)/5,c=Math.cos(a),s=Math.sin(a);k.tube([[cx+c*4.6,y-4,cz+s*4.6],[cx+c*(r0-1.4),y-0.9,cz+s*(r0-1.4)]],0.45,{seg:5})}
      const c=Math.cos(turn),s=Math.sin(turn);gold(k);k.tube([[cx+c*(r0-0.5),y,cz+s*(r0-0.5)],[cx+c*(r0+2),y+0.4,cz+s*(r0+2)]],0.3,{seg:6});dark(k);k.push({x:cx+c*5.15,y,z:cz+s*5.15,yaw:-turn-Math.PI/2});archPanel(k,0,0,-0.12,2.8,4,L?4:8);k.pop()}
    yield}
  marble(k,COL.warm);k.cyl(cx,54,cz,5.4,6.4,1.4,seg);
  for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8;column(k,cx+Math.cos(a)*5.3,55.4,cz+Math.sin(a)*5.3,5,0.4,L)}
  glass(k,0.4);k.cyl(cx,55.4,cz,2.6,2.6,5,seg,{caps:false});
  marble(k);k.lathe([[4.8,0],[6.4,0.2],[6.4,1.1],[5.4,1.2]],seg,{x:cx,y:60.4,z:cz});
  k.mat(11,{color:COL.lead});k.lathe([[6,0],[3.9,2.4],[2,5.4],[0.6,8.4],[0,9.2]],seg,{x:cx,y:61.6,z:cz});
  gold(k);k.lathe([[0.5,0],[0.15,1],[0.45,1.5],[0,2.6]],L?4:8,{x:cx,y:70.2,z:cz});
  if(!L){banner(k,cx,60.2,cz-6.5,2,6,0,COL.blue,COL.yellow,L)}
}

// the skyline: the same masses in a few hundred triangles
function skyline(k,drop){
  const L=2,q=(a,b,c,d)=>k.quad(a,b,c,d),walls=(a,b,c,d,y0,y1)=>k.box(a,y0,b,c,y1,d,{faces:'nswe'}),lit=(a,b,c,d,y0,y1,fh=6,bay=5.6)=>shell(k,a,b,c,d,y0,y1,{fh,bay,kind:3,doors:false}),
    roof=(a,b,c,d,y,h)=>{const zm=(b+d)/2,xm=(a+c)/2,along=c-a>=d-b,R=along?[[a+4,y+h,zm],[c-4,y+h,zm]]:[[xm,y+h,b+4],[xm,y+h,d-4]];
      if(along){q([c,y,b],[a,y,b],...R);q([a,y,d],[c,y,d],R[1],R[0]);k.tri([a,y,b],[a,y,d],R[0]);k.tri([c,y,d],[c,y,b],R[1])}
      else{q([a,y,b],[a,y,d],R[1],R[0]);q([c,y,d],[c,y,b],R[0],R[1]);k.tri([c,y,b],[a,y,b],R[0]);k.tri([a,y,d],[c,y,d],R[1])}};
  marble(k,COL.warm);walls(-X,ZF,X,ZT,-5,P);marble(k,COL.shade);deck(k,-X,ZF,X,ZT,P);for(const s of [-1,1])for(let i=0;i<12;i++)column(k,s*(X+1),0,ZF+10+i*19,P-0.6,0.8,L);
  drain(bayFront(k,L));drain(bayPortico(k,L));
  marble(k);q([-28,P+0.1,-86],[28,P+0.1,-86],[28,0,ZF-0.2],[-28,0,ZF-0.2]);q([-45,0,-150],[45,0,-150],[45,-drop,-198],[-45,-drop,-198]);
  gold(k);for(const s of [-1,1])k.lathe([[1.5,0],[0,19]],4,{x:s*52,y:P,z:-100});
  marble(k);lit(-62,-40,62,60,P,P+24);walls(-62,-40,62,60,P+24,P+26.4);deck(k,-62,-40,62,60,P+26.4);k.box(-44,P+16,-58,44,P+18,-40,{faces:'nweb'});deck(k,-44,-58,44,-40,P+18);
  for(let i=0;i<7;i++)k.cyl(-39+i*13,P,-56,2,1.8,16,3,{caps:false});
  {const w=24.2,y=P+26.4,H=8.1;marble(k);k.box(-22,P+24,-45.3,22,y,-39,{faces:'nweb'});for(let i=0;i<6;i++)k.cyl(-17+i*6.8,P+18,-43.4,0.8,0.7,6.4,3,{caps:false});k.tri([w,y,-45],[-w,y,-45],[0,y+H,-45]);k.mat(11,{color:COL.lead2});q([-w,y,-26],[0,y+H,-26],[0,y+H,-45.4],[-w,y,-45.4]);q([w,y,-45.4],[0,y+H,-45.4],[0,y+H,-26],[w,y,-26]);gold(k);k.sphere(0,y+H+2.4,-44.8,1.5,1.5,0.5,{seg:6,rings:4});marble(k);k.box(-11.8,P+16,-61.9,11.8,P+18,-58,{faces:'nwetb'})}
  const cap=(x,y,z,r,h)=>{marble(k,COL.white);lit(x-r-1,z-r-1,x+r+1,z+r+1,y-9,y,4.5,4.5);deck(k,x-r-1,z-r-1,x+r+1,z+r+1,y);k.mat(11,{color:COL.lead});k.lathe([[r,0],[r*0.7,h*0.7],[0,h]],6,{x,y,z})};
  for(const sx of [-1,1])for(const z of [-35,55])cap(sx*58,P+32,z,7,7);
  const y=P+26.4,z=DOME.z;marble(k);k.cyl(0,y,z,33,33,DRUM+3,10,{caps:false});
  dome(k,0,y+DRUM+3,z,31.4,CAP,L,{color:COL.white,id:2,seg:12});gold(k);k.lathe([[3.4,0],[0,9]],4,{y:y+DRUM+CAP+2,z});
  for(const a of [Math.PI/2,Math.PI*7/6,Math.PI*11/6])tegastone(k,a,L);
  for(const s of [-1,1]){const lo=Math.min(s*70,s*196),hi=lo+126;
    for(const [a,b,c,d] of [[lo,-78,hi,-63],[lo,79,hi,94],...(s<0?[[lo,-63,lo+15,SANCTUARY.z0],[lo,SANCTUARY.z1,lo+15,79]]:[[hi-15,-63,hi,79]]),[s<0?hi-15:lo,-63,s<0?hi:lo+15,79]]){marble(k);lit(a,b,c,d,P,P+18,5.5,4.6);k.mat(11,{color:COL.lead2});roof(a,b,c,d,P+18,5)}
    for(const pz of [-71,87])cap(s*187,P+27,pz,7,7);
    k.mat(15,{color:COL.lawn});deck(k,Math.min(s*85,s*181),-63,Math.max(s*85,s*181),79,P+0.06);deck(k,Math.min(s*70,s*196),100,Math.max(s*70,s*196),120,P+0.06);
    marble(k);k.box(Math.min(s*76,s*170),P+14.9,94,Math.max(s*76,s*170),P+16.5,98.6,{faces:'nsweb'});for(let i=0;i<7;i++)k.cyl(s*(76+i*15.6),P,97.2,1.2,1,15,3,{caps:false})}
  drain(sanctuary(k,L));drain(ariteaCourt(k,L,null));
  marble(k);k.cyl(-133,P,8,28,28,19,10,{caps:false});dome(k,-133,P+19,8,26,12,L,{seg:10});
  marble(k);k.cyl(133,P,8,22,22,14.5,8,{caps:false});dome(k,133,P+14.5,8,20,18,L,{id:7,color:[0.04,0.13,0.17],y2:0.55,seg:10});
  k.mat(9,{color:[0.02,0.12,0.14]});deck(k,-22,88,22,114,P+0.2);
  marble(k);k.cyl(150,3,112,6.8,4.8,52,6,{caps:false});k.cyl(150,55,112,6,6,6.6,6,{caps:false});
  for(const [ly,t] of [[27,-2.2],[39,0.6],[50,-1.2]]){const P_=[[150,112],...circlePath(150,112,10,2,t-1.2,t+1.2)];k.poly(P_.map(p=>[p[0],ly,p[1]]),[0,1,0])}
  k.mat(11,{color:COL.lead});k.lathe([[6,0],[0,10]],6,{x:150,y:61.6,z:112});
}

// section: one of PALACE_SECTIONS (the city builds, culls and levels them apart), or all of it
export const PALACE_SECTIONS=['base','main','west','east','gardens','court'];
export function* palaceSteps({seed=1,lod=0,drop=2.76,section}={}){
  const k=new Kit(),L=lod|0,rnd=mulberry32(seed*977+3);k.mat(2,{seed:(seed*0.137)%1});
  if(L>=2){skyline(k,drop);return yield* k.buildSteps()}
  const all={base:()=>[podium(k,L),grandStair(k,L),approach(k,L,drop)],main:()=>[mainHall(k,L),grandFront(k,L),bayPortico(k,L),centralDome(k,L)],
    west:()=>[wing(k,-1,L),sanctuary(k,L),feastHall(k,-133,8,L),court(k,-1,L,rnd)],court:()=>[ariteaCourt(k,L,rnd)],east:()=>[wing(k,1,L),council(k,133,8,L),court(k,1,L,rnd),eyrie(k,150,112,L)],gardens:()=>[gardens(k,L,rnd),bayFront(k,L,rnd)]};
  for(const name of section?[section]:PALACE_SECTIONS)for(const part of all[name]()){yield* part;yield}
  return yield* k.buildSteps();
}
export const palace=o=>drain(palaceSteps(o));
palace.steps=palaceSteps;
