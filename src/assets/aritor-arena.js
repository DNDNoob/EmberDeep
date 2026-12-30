// The inside of the Barbitseum, drawn from the numbers of aritor/arena/shape.js in the city's mesh format (docs/aritor.md): the gates' ways up
// into the seats and the mouths onto the sand (aritor-landmarks.js puts them in the building), the hills and stone circles, the bars that rise,
// the roll of names over the wall, the tower's red flags, and one seated spectator for the crowd (aritor/arena/crowd.js draws thousands).
//   gateWay(k,color,first)      one gate's porch, flight and the notch in the seats; k already turned so that local -z is outward
//   mouthWay(k,open)            one mouth in the sand's wall and the dark behind it; open: a real way (Tega's), its dark is a mesh of its own
//   arenaFloor({seed})          hills, circles, tracks, banners round the wall: one geometry, origin at the middle on the ground
//   arenaBars() arenaPlug() arenaFlag() arenaRoll()
//   spectator(lod)              a seated figure: position, normal, color, aDye (0 own color, 1 skin, 2 cloth, 3 hair), aArm
import * as THREE from 'three';
import {Kit} from './aritor-kit.js';
import {COL,stone,marble,gold,dark,paint,banner,archPanel} from './aritor-masonry.js';
import {adaptPose} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {SAND,WALL,PORCH,FLIGHT,GATES,AISLES,MOUTHS,HILLS,CIRCLES,TEGA,NOBLES,standAt,flightY,R_IN} from '../aritor/arena/shape.js';

const PLASTER=[0.36,0.30,0.22],DIM=[0.20,0.17,0.13],RAIL=0.95;
export const ARENA_COLORS=[COL.red,COL.green,COL.purple,COL.cream,COL.black];

/* ---------- the ways in ---------- */
export function gateWay(k,color,g){
  const H=PORCH.half,F=FLIGHT.half,a=-PORCH.from,b=-88.6,h=PORCH.h,tega=g===TEGA,inner=tega||g===NOBLES.gate;
  // the porch: floor, walls, ceiling, and over the doors the fixed boards of the arch
  k.mat(1,{color:PLASTER,ao:0.72});k.quad([-H,0.03,a],[H,0.03,a],[H,0.03,b-1.9],[-H,0.03,b-1.9]);
  k.mat(1,{color:PLASTER,ao:0.6});
  if(inner){for(const [p,q] of [[a,-79],[-81.35,b]])k.wall(H,q,H,p,0,h);k.wall(H,-81.35,H,-79,3.05,h)}else k.wall(H,b,H,a,0,h);
  k.wall(-H,a,-H,b,0,h);
  for(const s of [-1,1])k.wall(s<0?-F:H,a,s<0?-H:F,a,0,h);k.wall(F,a,-F,a,h-0.25,h);
  k.mat(4,{color:[0.10,0.06,0.035],ao:0.5});k.quad([-H,h,b-0.6],[H,h,b-0.6],[H,h,a],[-H,h,a]);
  for(let z=a-1.5;z>b;z-=2.6)k.box(-H,h-0.32,z-0.16,H,h,z+0.16,{faces:'nsb'});
  k.mat(4,{color:COL.timber,ao:0.6});k.push({z:-90.05});for(let i=0;i<9;i++){const x0=-4.4+8.8*i/9,x1=x0+8.8/9,top=x=>7+Math.sqrt(Math.max(0,19.36-x*x))*0.98;k.quad([x1,h,0],[x0,h,0],[x0,top(x0),0],[x1,top(x1),0]);k.quad([x0,h,0.1],[x1,h,0.1],[x1,top(x1),0.1],[x0,top(x0),0.1])}
  gold(k);k.box(-4.4,h-0.1,-0.12,4.4,h+0.16,0.16,{faces:'nstb'});k.pop();
  // the doors themselves, swung back against the walls
  for(const s of [-1,1]){k.mat(4,{color:COL.timber,ao:0.65});k.box(s*(H-0.02),0.05,b-1.2,s*(H-0.17),h-0.15,b+3);gold(k);for(const y of [1,3.4,5.8])k.box(s*(H-0.16),y,b-1.2,s*(H-0.21),y+0.16,b+3)}
  // lamps, and the school's cloth on either side
  for(const s of [-1,1])for(const z of [a-2.4,a-9]){if(inner&&s>0&&z<a-8)continue;k.mat(15,{color:[0.05,0.047,0.045]});k.box(s*(H-0.02),2.7,z-0.05,s*(H-0.34),2.8,z+0.05);k.mat(8,{color:[1,0.45,0.12],y:0.7,seed:0.5});k.sphere(s*(H-0.36),2.62,z,0.13,0.19,0.13,{seg:8,rings:6})}
  for(const s of [-1,1]){paint(k,color);k.id=6;const x=s*(H-0.05),z=a-5.2;k.sheet([[[x,5.6,z-0.8],[x,5.6,z+0.8]],[[x,3.0,z-0.8],[x-s*0.05,3.0,z+0.8]]],{wind:0});gold(k);k.box(x-0.04,5.56,z-0.95,x+0.04,5.66,z+0.95)}
  // the way to the cells: two piers and a lintel in the wall, a hammer cut over it; and to the lounge, with a mirror in its ring
  if(inner){stone(k,COL.stone,0.8);for(const z of [-79,-81.35])k.box(H-0.85,0,z-0.25,H+0.3,3.3,z+0.25);k.box(H-0.95,3.05,-81.8,H+0.3,3.75,-78.55);k.mat(1,{color:PLASTER,ao:0.4});for(const z of [-79.2,-81.15])k.box(H-0.1,0,z-0.05,H+0.75,3.05,z+0.05);
    k.push({x:H-0.97,y:3.4,z:-80.2,yaw:Math.PI/2});gold(k);if(tega){k.box(-0.28,0.08,-0.05,0.28,0.24,0.03);k.box(-0.035,-0.24,-0.04,0.035,0.1,0.02)}else{k.sphere(0,0,0,0.26,0.26,0.05,{seg:18,rings:6});k.mat(7,{color:[0.55,0.42,0.16]});k.sphere(0,0,-0.02,0.19,0.19,0.055,{seg:16,rings:6})}k.pop()}
  // the flight, between walls, under a ceiling that follows the seats
  const n=44,v0=FLIGHT.from,v1=FLIGHT.to;k.mat(1,{color:COL.stone,ao:0.7});
  for(let i=0;i<n;i++){const p=v0+(v1-v0)*i/n,q=v0+(v1-v0)*(i+1)/n,y0=flightY(p),y1=flightY(q);k.ao=p<FLIGHT.open+2?0.95:0.65;k.wall(F,-p,-F,-p,y0,y1);const K=k;K.quad([-F,y1,-q],[F,y1,-q],[F,y1,-p],[-F,y1,-p])}
  k.mat(1,{color:PLASTER,ao:0.55});
  for(const s of [-1,1]){const y=v=>v>FLIGHT.open?h+(9.55-h)*(v0-v)/(v0-FLIGHT.open):standAt(v-0.01)+RAIL,L=[v0,FLIGHT.open+0.001,FLIGHT.open,59.37,59.36,57.78,57.77,v1];
    for(let i=0;i<L.length-1;i++){const p=L[i],q=L[i+1];if(p-q<0.01)continue;k.ao=i?0.95:0.55;const A=[s*F,flightY(p)-0.4,-p],B=[s*F,flightY(q)-0.4,-q],C=[s*F,y(q+0.005),-q],D=[s*F,y(p-0.005),-p];s<0?k.quad(B,A,D,C):k.quad(A,B,C,D)}}
  k.mat(1,{color:PLASTER,ao:0.42});k.quad([-F,h,-v0],[F,h,-v0],[F,9.55,-FLIGHT.open],[-F,9.55,-FLIGHT.open]);
  // the rail round the notch in the seats
  marble(k,COL.warm);for(const s of [-1,1])for(const [p,q] of [[FLIGHT.open,59.37],[59.37,57.77],[57.77,v1]]){const y=standAt(p-0.02);k.box(s*F,y-0.6,-p,s*(F+0.38),y+RAIL,-q,{faces:'wenst'})}
  const yb=standAt(FLIGHT.open+0.02);k.box(-F-0.38,yb-0.95,-FLIGHT.open-0.36,F+0.38,yb+RAIL,-FLIGHT.open,{faces:'wenst'});
  banner(k,0,yb+RAIL-0.02,-FLIGHT.open+0.04,2.2,1.6,Math.PI,color,COL.yellow,0,{bar:false});
}
export function mouthWay(k,open){
  // the arch of the mouth in the sand's wall, a hand's breadth proud of it
  const z=-SAND,w=1.5;stone(k,COL.warm);for(const s of [-1,1])k.box(s*w,0,z-0.4,s*(w+0.55),3.6,z+0.22);k.box(-w-0.7,3.3,z-0.4,w+0.7,4.05,z+0.3);
  gold(k);k.sphere(0,3.7,z+0.32,0.26,0.26,0.08,{seg:12,rings:6});
  k.mat(1,{color:DIM,ao:0.5});const d=open?-2.4:-5.5;
  k.quad([-w,0.09,z],[w,0.09,z],[w,0.09,z+d],[-w,0.09,z+d]);k.mat(1,{color:DIM,ao:0.35});k.wall(-w,z,-w,z+d,0,3.3);k.wall(w,z+d,w,z,0,3.3);k.quad([-w,3.3,z+d],[w,3.3,z+d],[w,3.3,z],[-w,3.3,z]);
  if(!open){dark(k);k.wall(-w,z+d,w,z+d,0,3.3)}
}
export const arenaPlug=()=>{const k=new Kit();dark(k);k.wall(-1.5,0,1.5,0,0,3.3);return k.build()};

/* ---------- on the sand ---------- */
export function arenaFloor({seed=1}={}){
  const k=new Kit(),R=mulberry32(seed*77+5);
  // a hill: earth and boulders held in by a ring of logs, a flat trodden top, one ramp of planks and sand
  for(const [n,h] of HILLS.entries()){
    k.push({x:h.x,z:h.z,yaw:-h.yaw});   // local +x runs down the ramp
    const N=30,open=Math.asin(Math.min(1,h.w/h.top))+0.02;
    for(let i=0;i<N;i++){const a=TAU*i/N;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<open)continue;
      const r=h.top+0.02+0.05*R(),t=h.h+0.02+R()*0.22,q=0.29+0.05*R();k.mat(4,{color:[0.17+0.05*R(),0.11+0.03*R(),0.055],seed:R(),ao:0.9});k.push({x:Math.cos(a)*r,z:Math.sin(a)*r,yaw:R()*3});k.cyl(0,-0.2,0,q*1.12,q,t+0.2,7,{smooth:true});k.pop()}
    for(let i=0;i<16;i++){const a=open+0.35+(TAU-2*open-0.7)*i/15,s=0.35+R()*0.5;k.mat(12,{color:[0.30+R()*0.07,0.24+R()*0.05,0.16],seed:R()});const e=R()*9;k.sphere(Math.cos(a)*(h.top+0.55),s*0.3,Math.sin(a)*(h.top+0.55),s,s*0.8,s,{seg:8,rings:6,noise:(x,y,z)=>1+0.2*Math.sin(x*4+e)*Math.sin(z*5-e)+0.1*Math.sin(y*7+e)})}
    k.mat(15,{color:[0.46,0.35,0.20],seed:0.2});k.disc(0,h.h,0,h.top+0.1,24);
    // the ramp
    const x0=h.top-0.15,x1=h.top-0.15+h.ramp,W=h.w;k.mat(15,{color:[0.47,0.36,0.21],seed:0.4});k.quad([x0,h.h,W],[x1,0.06,W],[x1,0.06,-W],[x0,h.h,-W]);
    k.mat(4,{color:[0.17,0.11,0.055],seed:R()});for(const s of [-1,1]){const P=[[x0,-0.1,s*W],[x1,-0.1,s*W],[x1,0.1,s*W],[x0,h.h+0.06,s*W]];s>0?k.quad(...P):k.quad(...P.reverse());k.tube([[x0,h.h+0.05,s*W],[x1+0.1,0.06,s*W]],0.11,{seg:6})}
    for(let i=1;i<9;i++){const u=i/9;k.box(x0+h.ramp*u-0.05,h.h*(1-u)-0.02,-W+0.1,x0+h.ramp*u+0.05,h.h*(1-u)+0.05,W-0.1,{faces:'wet'})}
    // a pole on the top with the city's colors, so a hill is seen from anywhere
    k.mat(4,{color:[0.16,0.10,0.05]});k.cyl(-h.top+0.7,h.h,0,0.07,0.05,4.6,6);paint(k,n%2?COL.blue:COL.red);k.id=6;k.sheet([0,1].map(v=>[0,0.33,0.66,1].map(u=>[-h.top+0.7+u*1.9,h.h+4.5-v*1.1-u*0.12,Math.sin(u*5)*0.12*u])),{wind:u=>u*0.5});
    k.pop();
  }
  // the hundred stones, each with its school's mark
  for(const c of CIRCLES){const x=Math.cos(c.a)*c.r,z=Math.sin(c.a)*c.r;k.mat(1,{color:[0.40,0.35,0.27],seed:R(),ao:0.95});k.cyl(x,0.02,z,0.78,0.72,0.13,18,{smooth:true});k.mat(15,{color:ARENA_COLORS[c.school].map(v=>v*0.8+0.03)});k.disc(x,0.157,z,0.6,18,{inner:0.5})}
  // where feet and wheels have gone round and round
  k.mat(15,{color:[0.47,0.355,0.20]});k.disc(0,0.092,0,34.6,72,{inner:31.8});k.mat(15,{color:[0.50,0.38,0.215]});k.disc(0,0.09,0,11.5,40,{inner:7.2});
  // cloths over the wall: the colors of Kosh, the lords' purple and gold, the merchants' crimson, and the day's ten ranked fighters
  const cloths=[[COL.blue,COL.yellow],[COL.purple,COL.yellow],[COL.red,COL.cream],[COL.blue,COL.cream],[COL.green,COL.yellow]];
  for(let i=0;i<30;i++){const a=TAU*(i+0.5)/30-Math.PI/2;if(AISLES.some(g=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<0.075))continue;const [c,t]=cloths[i%5];
    k.push({yaw:-a-Math.PI/2});banner(k,0,WALL+0.85,-SAND+0.12,1.7,2.6,Math.PI,c,t,0,{bar:false});k.pop()}
  return k.build();
}
// the bars in a mouth: 3 m wide, risen by whoever draws them
export function arenaBars(){const k=new Kit();k.mat(15,{color:[0.055,0.05,0.047]});for(let i=0;i<=10;i++){const x=-1.42+i*0.284;k.box(x-0.035,0.02,-0.035,x+0.035,3.25,0.035,{faces:'nsew'});k.push({x,y:0.02});k.cyl(0,-0.16,0,0.001,0.045,0.16,4);k.pop()}
  for(let y=0.5;y<3.3;y+=0.62)k.box(-1.48,y-0.045,-0.05,1.48,y+0.045,0.05);return k.build()}
export function arenaFlag(){const k=new Kit();paint(k,[0.42,0.012,0.012]);k.id=6;k.sheet([0,1].map(v=>[0,0.5,1].map(u=>[u*0.75-0.0,-v*0.5,Math.sin(u*4)*0.04])),{wind:0.25});return k.build()}
// the roll of the day's schools: a cloth of boards let down over the wall. What is written on it is a picture of its own (arena/things.js)
export function arenaRoll(){const k=new Kit();k.mat(4,{color:[0.12,0.07,0.035]});k.box(-3.3,0,-0.12,3.3,0.16,0.12);k.box(-3.3,3.44,-0.12,3.3,3.6,0.12);for(const s of [-1,1])k.box(s*3.2-0.1,0,-0.12,s*3.2+0.1,3.6,0.12);k.mat(6,{color:[0.40,0.33,0.22],y:0});k.box(-3.1,0.16,-0.02,3.1,3.44,0.05);gold(k);for(const s of [-1,1])k.sphere(s*3.2,3.72,0,0.17,0.17,0.17,{seg:8,rings:6});return k.build()}

/* ---------- one of thousands ---------- */
// lod 0: about 420 triangles, rounded, 1: about 26 (no backs or undersides). Sits with the hips on y 0.5, feet at y 0, facing -z; the arms' own weight lets a shader raise them
export function spectator(lod=0){
  const P=[],N=[],C=[],D=[],A=[],I=[];let n=0;
  const box=(x0,y0,z0,x1,y1,z1,c,dye,arm=0,skew=0,faces=null)=>{const g=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),p=g.attributes.position,q=g.attributes.normal;for(let i=0;i<p.count;i++){const t=p.getY(i)>0?1:0;P.push(p.getX(i)*(t?1-skew:1)+(x0+x1)/2,p.getY(i)+(y0+y1)/2,p.getZ(i)*(t?1-skew*0.6:1)+(z0+z1)/2);N.push(q.getX(i),q.getY(i),q.getZ(i));C.push(...c);D.push(dye);A.push(arm)}const X=g.index.array;for(let i=0;i<X.length;i++)if(!faces||faces.includes(i/6|0))I.push(n+X[i]);n+=p.count;g.dispose()};
  const W=[1,1,1];
  // (faces of a box: +x -x +y -y +z -z; they look along -z)
  if(lod){box(-0.23,0.5,-0.1,0.23,1.07,0.14,W,2,0,0.15,[0,1,2,5]);box(-0.19,0.05,-0.5,0.19,0.62,-0.05,[0.55,0.5,0.45],2,0,0,[2,5]);box(-0.09,1.08,-0.1,0.09,1.29,0.08,W,1,0,0,[0,1,5]);box(-0.1,1.24,-0.09,0.1,1.38,0.11,W,3,0,0.1,[0,1,2,5])}
  else{
    // (rounded: a ring of eight round the trunk, a ball for the head, tubes for the limbs)
    const add=(g,c,dye,arm=0)=>{const p=g.attributes.position,q=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(q.getX(i),q.getY(i),q.getZ(i));C.push(...c);D.push(dye);A.push(arm)}for(const i of g.index.array)I.push(n+i);n+=p.count;g.dispose()};
    const tube=(a,b,r0,r1,seg=6)=>{const u=new THREE.Vector3(...a),v=new THREE.Vector3(...b),l=u.distanceTo(v),g=new THREE.CylinderGeometry(r1,r0,l,seg,1,true);g.translate(0,l/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().sub(u).normalize()));return g.translate(...a)},ball=(x,y,z,rx,ry,rz,seg=8,rings=6,top=0)=>{const g=new THREE.SphereGeometry(1,seg,rings,0,TAU,0,top||Math.PI);return g.scale(rx,ry,rz).translate(x,y,z)};
    const trunk=new THREE.LatheGeometry([[0.20,0.46],[0.185,0.62],[0.195,0.82],[0.205,0.96],[0.15,1.06],[0.05,1.09]].map(q=>new THREE.Vector2(...q)),8);trunk.scale(1,1,0.68);trunk.computeVertexNormals();add(trunk,W,2);add(tube([0,1.06,0],[0,1.15,-0.01],0.052,0.048),W,1);
    add(ball(0,1.215,-0.015,0.078,0.105,0.092),W,1);add(ball(0,1.235,0.004,0.088,0.108,0.1,8,4,1.75),W,3);
    for(const s of [-1,1]){const q=s*0.1;add(tube([q,0.53,0],[q*1.1,0.54,-0.42],0.088,0.066),[0.6,0.55,0.5],2);add(tube([q*1.1,0.54,-0.42],[q*1.1,0.05,-0.47],0.064,0.046),[0.45,0.4,0.36],2);box(q*1.1-0.045,0,-0.62,q*1.1+0.045,0.08,-0.42,[0.05,0.035,0.025],0);
      const x=s*0.225;add(ball(x*0.96,0.985,0,0.062,0.062,0.062,6,4),[0.94,0.94,0.94],2,1);add(tube([x,1.0,0],[x*1.12,0.73,-0.02],0.052,0.043),[0.92,0.92,0.92],2,1);add(tube([x*1.12,0.73,-0.02],[x*0.85,0.66,-0.26],0.042,0.032),[0.92,0.92,0.92],2,1);add(ball(x*0.83,0.655,-0.3,0.034,0.03,0.05,6,4),W,1,1)}}
  const g=new THREE.InstancedBufferGeometry();for(const [k,a,s] of [['position',P,3],['normal',N,3],['color',C,3],['aDye',D,1],['aArm',A,1]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,s));g.setIndex(I);return g;
}

// in the catalog: one hill with its circles; the arena itself is the landmark's
export function arenaHillModel(){const g=arenaFloor(),m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9})),r=new THREE.Group();r.add(m);r.scale.setScalar(0.06);r.userData.pose=()=>{};return adaptPose(r,[])}
export {GATES,MOUTHS,R_IN};
