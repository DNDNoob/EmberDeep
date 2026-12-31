// The things a person has in their hands or on their back: basket, sack, mug, broom, hammer, book, lute, bread, stick, bucket, net. Their
// shapes are the ones the city's figures already carry (aritor-life.js), turned to face +z and measured from where they are held, so any
// person on the shared skeleton can take one (crowd-person.js places them on the bones).
//
//   heldThing(name) -> {at(handHeight) -> a new geometry (position, normal, color), bone, holds, lift, act, t, worn, dispose()}
//     bone: what it rides on; act,t: the pose (person-acts.js) it is fitted in; holds: the bones whose mean place its grip goes to (lift: that
//     far above it); worn: it lies where it was modelled, over the whole body, instead; with: another of them that always goes with it, on a bone of its own
import * as THREE from 'three';
import {citizenParts} from './aritor-life.js';
import {adaptPose} from '../lib/anim.js';
import {lerp,clamp} from '../lib/math.js';
import {poseOf,BLADE,STAFF,HANDS} from './fight-moves.js';

const mid=b=>b.getCenter(new THREE.Vector3()).toArray();
// role, part: whose it is; grip(box,handHeight): the point of the model that the hand holds
// ---- simple things built of boxes and turned shapes ----
function built(list){
  const P=[],N=[],C=[],I=[];let base=0;
  for(const [g,c,x=0,y=0,z=0] of list){g.translate(x,y,z);const n=g.attributes.position.count,k=new THREE.Color(c??0);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);
    if(c===null)C.push(...g.attributes.color.array);else for(let i=0;i<n;i++)C.push(k.r,k.g,k.b);for(const i of g.index.array)I.push(base+i);base+=n;g.dispose()}
  const out=new THREE.BufferGeometry();for(const [k,a] of [['position',P],['normal',N],['color',C]])out.setAttribute(k,new THREE.Float32BufferAttribute(a,3));out.setIndex(I);return out;
}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),ball=(r,n=8)=>new THREE.SphereGeometry(r,n,6),rod=(a,b,h,n=7)=>new THREE.CylinderGeometry(a,b,h,n);
function crate(){
  const L=[[box(0.36,0.2,0.26),0x8a673c,0,0.08,0.06]];
  for(const y of [0.0,0.16])for(const z of [-0.075,0.195])L.push([box(0.38,0.028,0.014),0x6a4a28,0,y,z]);
  for(let i=0;i<5;i++)L.push([ball(0.045),i%2?0x9a7a30:0x8a3a22,-0.12+i*0.06,0.19,0.03+(i%2)*0.07]);
  return built(L);
}
function tray(){
  const L=[[box(0.46,0.022,0.3),0x7a5630,0,0.0,0.07]];
  for(const x of [-0.23,0.23])L.push([box(0.014,0.045,0.3),0x5a3c20,x,0.018,0.07]);
  for(let i=0;i<9;i++)L.push([ball(0.038),[0xb8862c,0xa8462a,0x6a7a30][i%3],-0.15+(i%5)*0.072,0.045,0.01+(i>4?0.11:0)]);
  return built(L);
}
function jar(){
  const g=new THREE.LatheGeometry([[0.001,0],[0.07,0.01],[0.115,0.09],[0.12,0.17],[0.095,0.24],[0.048,0.29],[0.046,0.33],[0.062,0.35]].map(p=>new THREE.Vector2(...p)),12);
  const h=new THREE.TorusGeometry(0.045,0.012,5,10);h.rotateY(Math.PI/2);
  return built([[g,0xa4603a],[h,0x8a4c2c,0,0.27,0.09]]);
}
function polearm(axe){
  const L=[[rod(0.017,0.019,2.1),0x6b4a2a,0,0.16,0],[rod(0.001,0.034,0.24,4),0xb4bac2,0,1.33,0],[rod(0.024,0.024,0.06),0x8a6a2a,0,1.19,0],[rod(0.024,0.02,0.05),0x6a6e74,0,-0.9,0]];
  if(axe){const s=new THREE.Shape([[0.015,-0.07],[0.17,-0.13],[0.21,0],[0.17,0.11],[0.015,0.05]].map(p=>new THREE.Vector2(...p))),g=new THREE.ExtrudeGeometry(s,{depth:0.01,bevelEnabled:false});g.rotateY(-Math.PI/2);g.setIndex([...Array(g.attributes.position.count).keys()]);
    L.push([g,0xc8ccd4,0.005,1.08,0],[rod(0.002,0.018,0.13,4).rotateX(-Math.PI/2),0xb4bac2,0,1.08,-0.07],[rod(0.03,0.03,0.04),0xd9a83e,0,1.19,0])}
  return built(L);
}

// a walking staff as tall as its owner's shoulder, worn smooth, with a knob for the hand
function staff(y=0.95){return built([[rod(0.016,0.022,y+0.55),0x6b4a2a,0,(0.55-y)/2,0],[ball(0.035),0x5a3c20,0,0.57,0],[rod(0.024,0.018,0.06),0x8a6a2a,0,0.03-y,0]])}
// an old person's cane, cut to the hand that leans on it (y: from the grip to the ground): a bent handle under the palm, a worn iron foot
function cane(y=0.8){
  const L=[[rod(0.0125,0.010,y-0.03,8),0x5e3f22,0,-0.03-(y-0.03)/2,-0.012],[rod(0.0125,0.014,0.035,8),0x3a3632,0,0.018-y,-0.012]];
  const bow=new THREE.CatmullRomCurve3([[0,-0.05,-0.012],[0,-0.026,-0.012],[0,-0.013,0.005],[0,-0.012,0.045],[0,-0.022,0.078]].map(p=>new THREE.Vector3(...p)));
  L.push([new THREE.TubeGeometry(bow,10,0.0145,7),0x4e331b],[ball(0.0155),0x4e331b,0,-0.022,0.078],[rod(0.0145,0.0145,0.014,8),0x8a6a2a,0,-0.062,-0.012]);return built(L);
}
// a goad: a peeled rod as long as its owner, thin at the end, a thong hanging from it
function goad(){const g=new THREE.CylinderGeometry(0.006,0.013,1.75,6),t=new THREE.CylinderGeometry(0.003,0.002,0.3,4);g.rotateX(0.9);t.translate(0,-0.15,0);const y=Math.cos(0.9),z=Math.sin(0.9);
  return built([[g,0x9a7a4a,0,y*0.55,z*0.55],[t,0x4a2e1c,0,y*1.4,z*1.4],[rod(0.016,0.016,0.16).rotateX(0.9),0x4a2e1c,0,0,0]])}

// a tall basket of picked fruit on two straps, worn on the back
function pannier(){
  const g=new THREE.LatheGeometry([[0.001,-0.27],[0.12,-0.26],[0.155,-0.05],[0.185,0.17],[0.2,0.19],[0.17,0.17]].map(p=>new THREE.Vector2(...p)),12),L=[[g,0xb08a4a,0,0,-0.31]];
  for(const y of [-0.17,-0.04,0.09]){const h=new THREE.TorusGeometry(0.15+(y+0.17)*0.12,0.011,4,14);h.rotateX(Math.PI/2);L.push([h,0x7a5a2c,0,y,-0.31])}
  for(let i=0;i<15;i++){const a=i*2.4,q=0.15*Math.sqrt((i%13)/13);L.push([ball(0.055),[0xff8a1c,0xf47a12,0xff9a2c,0x6fa02a][i%4],Math.cos(a)*q,0.2+(0.15-q)*0.45,-0.31+Math.sin(a)*q])}
  for(const s of [-1,1])L.push([box(0.035,0.3,0.012),0x5a3c20,s*0.11,0.05,-0.13]);
  return built(L);
}

// a long-necked instrument with three strings, held across the body: belly under the right hand, neck up to the left
function threestring(){
  const g=new THREE.LatheGeometry([[0.001,-0.075],[0.09,-0.066],[0.135,-0.03],[0.14,0.012],[0.128,0.028],[0.001,0.03]].map(p=>new THREE.Vector2(...p)),20);g.scale(1,1,1.22);g.rotateX(Math.PI/2);
  const L=[[g,0x9a5a22,-0.12,-0.03,0.02]],face=new THREE.CircleGeometry(0.121,20);face.scale(1,1.22,1);L.push([face,0xd9b070,-0.12,-0.03,0.0515]);const hole=new THREE.CircleGeometry(0.03,12);L.push([hole,0x1a0e08,-0.1,-0.02,0.0525]);
  const along=(a,b,w,d,c)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),q=box(l,w,d);q.rotateZ(Math.atan2(b[1]-a[1],b[0]-a[0]));L.push([q,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2])};
  along([-0.02,0.0,0.04],[0.5,0.2,0.04],0.034,0.022,0x5a2f14);along([0.5,0.2,0.035],[0.6,0.235,0.02],0.05,0.02,0x3a1d0c);along([-0.2,-0.115,0.057],[-0.17,-0.03,0.057],0.012,0.012,0x2a160a);
  for(const i of [-1,0,1]){const n=[-0.33,0.944],o=i*0.0105;along([-0.185+n[0]*o,-0.07+n[1]*o,0.062],[0.52+n[0]*o,0.205+n[1]*o,0.056],0.0028,0.0028,0xf2ead2);const p=box(0.012,0.05,0.012);p.rotateZ(0.36);L.push([p,0xe8d8b0,0.535+i*0.022,0.245+i*0.008,0.03])}
  // a ring of bright inlay, and a tassel
  const ring=new THREE.TorusGeometry(0.044,0.006,5,18);L.push([ring,0x1f8a5a,-0.1,-0.02,0.052]);const t=box(0.02,0.11,0.01);L.push([t,0xb3202e,0.6,0.17,0.02]);
  return built(L);
}

// for those who ask: a turned bowl with a coin or two in it; a bandage round a foot and shin; a forked crutch, its pad under the arm
export function bowl(){
  const g=new THREE.LatheGeometry([[0.001,0],[0.04,0.002],[0.078,0.03],[0.09,0.058],[0.084,0.058],[0.07,0.03],[0.03,0.012],[0.001,0.012]].map(p=>new THREE.Vector2(...p)),16),L=[[g,0x5a3a20,0,-0.03,0]];
  for(const [x,z] of [[0.02,0.01],[-0.025,0.02]]){const c=new THREE.CylinderGeometry(0.013,0.013,0.003,10);L.push([c,0xb08a3c,x,-0.014,z])}return built(L);
}
function wrap(){const L=[];for(let i=0;i<7;i++){const t=new THREE.CylinderGeometry(0.066-i*0.001,0.068-i*0.001,0.036,12);t.rotateZ((i&1?1:-1)*0.14);L.push([t,i&1?0xb9ab90:0xa3947a,0,0.03+i*0.031,-0.004])}const f=new THREE.SphereGeometry(1,12,8);f.scale(0.055,0.050,0.115);L.push([f,0xb0a188,0,-0.035,0.055]);const k=box(0.07,0.02,0.03);k.rotateZ(0.5);L.push([k,0xc4b79c,0.03,0.14,0.055]);return built(L)}
function crutch(y){
  const L=[],up=0.50,q=rod(0.013,0.015,y+0.12);L.push([q,0x6b4a28,0,-y/2+0.06,0]);for(const s of [-1,1]){const a=rod(0.010,0.010,up-0.10);a.rotateX(s*0.10);L.push([a,0x6b4a28,0,0.10+(up-0.1)/2,s*0.022])}
  const p=rod(0.022,0.022,0.17,8);p.rotateX(Math.PI/2);L.push([p,0x7a6a54,0,up,0]);
  return built(L).rotateZ(-0.24);   // (it leans in to the armpit, its foot a little out)
}

function lantern(){
  return built([[rod(0.006,0.006,0.12),0x2a2420,0,-0.04,0],[rod(0.02,0.07,0.05,6),0x2a2420,0,-0.12,0],[box(0.09,0.12,0.09),0xff4a28,0,-0.205,0],[rod(0.06,0.04,0.03,6),0x2a2420,0,-0.28,0]]);
}

// ---- for a fight (fight-moves.js): modeled along z from the grip, the edge down, then turned to how the hand has it when it is fitted ----
const toFist=(g,style)=>{const {hold:H}=poseOf(style,0),z=new THREE.Vector3(...H.dir).normalize(),y=new THREE.Vector3(...H.edge).negate();y.addScaledVector(z,-y.dot(z)).normalize();const x=new THREE.Vector3().crossVectors(y,z);
  return g.translate(0.018,0,0).applyMatrix4(new THREE.Matrix4().makeBasis(x,y,z))};
const along=g=>g.rotateX(Math.PI/2);
// a plain straight sword: a blade with a ridge down each side, a cross guard, a bound grip, a round pommel. s: a longer scabbard over the blade
function blade(sheath){
  const rows=sheath?[[0.045,0.026,0.012],[0.75,0.018,0.010],[BLADE+0.01,0.006,0.006]]:[[0.045,0.023,0.0045],[0.55,0.0185,0.0038],[BLADE-0.07,0.0145,0.003],[BLADE,0.001,0.001]],P=[],I=[];
  for(const [z,h,w] of rows)P.push(w,0,z,0,h,z,-w,0,z,0,-h,z);
  for(let r=0;r<rows.length-1;r++)for(let i=0;i<4;i++){const a=r*4+i,b=r*4+(i+1)%4;I.push(a,b,b+4,a,b+4,a+4)}
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();g.setIndex([...Array(g.attributes.position.count).keys()]);
  const L=[[g,sheath?0x3a2417:0xc4cad2],[box(0.022,0.19,0.018),sheath?0x8a6a2a:0x7a7f86,0,0,0.045],[along(rod(0.0135,0.0125,0.11,8)),0x3c2618,0,0,-0.018],[ball(0.021),sheath?0x8a6a2a:0x7a7f86,0,0,-0.085]];
  for(const s of [-1,1])L.push([ball(0.013),0x7a7f86,0,s*0.095,0.045]);for(let i=0;i<4;i++)L.push([along(rod(0.0152,0.0152,0.006,8)),0x5a3c20,0,0,-0.055+i*0.025]);
  if(sheath)L.push([along(rod(0.010,0.012,0.04,6)),0x8a6a2a,0,0,BLADE-0.02],[box(0.028,0.05,0.03),0x5a3c20,0,0,0.12]);
  return built(L);
}
// the same sword in firesteel, which never goes cold: only what is steel in it glows. And a knife
const firesteel=()=>{const g=blade(),C=g.attributes.color;for(let i=0;i<C.count;i++)if(g.attributes.position.getZ(i)>0.06)C.setXYZ(i,1.8,0.10,0.025);return g};
// a wooden plate from the feast: brushkav meat, a heel of bread
function platter(){const g=new THREE.LatheGeometry([[0.001,0],[0.10,0.002],[0.155,0.02],[0.15,0.026],[0.10,0.012],[0.001,0.012]].map(p=>new THREE.Vector2(...p)),20),m=new THREE.SphereGeometry(1,10,7),b=new THREE.SphereGeometry(1,10,7),c=new THREE.SphereGeometry(1,8,6);m.scale(0.062,0.022,0.045);b.scale(0.05,0.032,0.036);c.scale(0.03,0.018,0.026);return built([[g,0x6a4526,0,0,0],[m,0x6e2f1c,-0.035,0.028,0.02],[b,0xb98a4e,0.06,0.034,-0.02],[c,0x7c3a22,0.01,0.026,0.07]])}
const snapped=()=>built([[box(0.007,0.042,0.20),0xc4cad2,0,0,0.145],[box(0.005,0.026,0.05),0xc4cad2,0,0.006,0.262],[box(0.022,0.19,0.018),0x7a7f86,0,0,0.045],[along(rod(0.0135,0.0125,0.11,8)),0x3c2618,0,0,-0.018],[ball(0.021),0x7a7f86,0,0,-0.085]]);
const knife=()=>built([[box(0.005,0.030,0.15),0xb8bec6,0,0,0.115],[box(0.012,0.05,0.012),0x55585c,0,0,0.036],[along(rod(0.0125,0.012,0.10,8)),0x3c2618,0,0,-0.018]]);
const shaft=()=>{const c=(STAFF.front-STAFF.back)/2-HANDS.r,l=STAFF.front+STAFF.back,L=[[along(rod(0.0165,0.0165,l,8)),0x7a5630,0,0,c]];
  for(const z of [c-l/2+0.05,c+l/2-0.05])L.push([along(rod(0.0195,0.0195,0.09,8)),0x55585c,0,0,z]);for(const h of [0,HANDS.l-HANDS.r])L.push([along(rod(0.0185,0.0185,0.15,8)),0x4a3220,0,0,h]);return built(L)};
// the arena's (aritor/arena/), all held as the sword is or as the staff is: a curved blade, an axe, the Tega School's hammer (its head a gray
// block of trostium, its handle notched for every one it has put down), a broad battle spear, the Spadillites' spear with a point at both ends
function curved(){
  const P=[],I=[],n=9;for(let i=0;i<=n;i++){const u=i/n,z=0.045+u*(BLADE-0.045),y=0.10*u*u*u+0.02*u,h=0.021+0.013*Math.sin(u*2.6)-(u>0.85?(u-0.85)*0.2:0),w=0.0042*(1-u*0.6);P.push(w,y,z,0,y+h*0.55,z,-w,y,z,0,y-h,z)}
  for(let r=0;r<n;r++)for(let i=0;i<4;i++){const a=r*4+i,b=r*4+(i+1)%4;I.push(a,b,b+4,a,b+4,a+4)}
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();g.setIndex([...Array(g.attributes.position.count).keys()]);
  return built([[g,0xc4cad2],[box(0.022,0.13,0.018),0x9a7a34,0,0,0.045],[along(rod(0.0135,0.0125,0.11,8)),0x3c2618,0,0,-0.018],[ball(0.022),0x9a7a34,0,0.012,-0.085]]);
}
function axe(){
  const s=new THREE.Shape([[-0.03,-0.02],[0.05,-0.02],[0.09,-0.15],[0.02,-0.175],[-0.07,-0.15]].map(p=>new THREE.Vector2(...p))),g=new THREE.ExtrudeGeometry(s,{depth:0.012,bevelEnabled:false});g.translate(0,0,-0.006);g.rotateY(-Math.PI/2);g.setIndex([...Array(g.attributes.position.count).keys()]);
  return built([[along(rod(0.0145,0.0165,0.92,7)),0x6b4a2a,0,0,0.30],[g,0xb8bec6,0,0,0.69],[box(0.05,0.06,0.07),0x6a6e74,0,0,0.70],[along(rod(0.002,0.015,0.09,4)),0xb4bac2,0,0,0.80],[along(rod(0.0175,0.0175,0.16,8)),0x3c2618,0,0,-0.02]]);
}
function warhammer(){
  const L=[[along(rod(0.017,0.019,1.08,8)),0x5a3c22,0,0,0.29],[box(0.085,0.21,0.10),0x6d7076,0,0,0.76],[box(0.10,0.045,0.115),0x868a90,0,0.105,0.76],[box(0.10,0.045,0.115),0x868a90,0,-0.105,0.76],[along(rod(0.003,0.02,0.10,4)),0x868a90,0,0,0.87],[along(rod(0.0215,0.0215,0.2,8)),0x2c1b10,0,0,-0.02],[ball(0.026),0x6d7076,0,0,-0.255]];
  for(let i=0;i<9;i++)L.push([box(0.037,0.0035,0.004),0xd8c49a,0,0.0135,0.12+i*0.045]);return built(L);   // (sixty-seven or sixty-eight, there is some argument)
}
// Tega School's for practice: a broad wooden blade, its guard a peg through it, the grip bound in cord
function woodsword(){
  const P=[],I=[],rows=[[0.035,0.030,0.011],[BLADE-0.10,0.026,0.0095],[BLADE-0.02,0.013,0.007],[BLADE,0.001,0.001]];for(const [z,h,w] of rows)for(const [a,b] of [[1,0.35],[0.45,1],[-0.45,1],[-1,0.35],[-1,-0.35],[-0.45,-1],[0.45,-1],[1,-0.35]])P.push(w*a,h*b,z);
  for(let r=0;r<rows.length-1;r++)for(let i=0;i<8;i++){const a=r*8+i,b=r*8+(i+1)%8;I.push(a,b,b+8,a,b+8,a+8)}
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();g.setIndex([...Array(g.attributes.position.count).keys()]);
  const peg=rod(0.013,0.013,0.17,7),L=[[g,0xa67c48],[peg,0x7a5630,0,0,0.045],[along(rod(0.0155,0.0145,0.13,8)),0x8a6a3e,0,0,-0.022],[ball(0.019),0x7a5630,0,0,-0.092]];for(let i=0;i<5;i++)L.push([along(rod(0.0172,0.0172,0.007,8)),0x5a4428,0,0,-0.065+i*0.021]);
  return built(L);
}
function polePoint(z,dir,l,w){const g=new THREE.CylinderGeometry(0.001,w,l,4);g.scale(0.34,1,1);g.rotateX(dir>0?Math.PI/2:-Math.PI/2);g.translate(0,0,z+dir*l/2);return g}
function battlespear(){const c=(STAFF.front-STAFF.back)/2-HANDS.r,l=STAFF.front+STAFF.back,e=c+l/2;
  return built([[along(rod(0.016,0.0175,l,8)),0x6b4a2a,0,0,c],[polePoint(e,1,0.34,0.045),0xc4cad2],[along(rod(0.024,0.02,0.1,8)),0x8a6a2a,0,0,e-0.02],[along(rod(0.012,0.022,0.09,6)),0x55585c,0,0,c-l/2-0.03],[along(rod(0.0195,0.0195,0.14,8)),0x3a2417,0,0,0],[along(rod(0.0195,0.0195,0.14,8)),0x3a2417,0,0,HANDS.l-HANDS.r]])}
function rystaff(){const c=(STAFF.front-STAFF.back)/2-HANDS.r,l=STAFF.front+STAFF.back,e=c+l/2,b=c-l/2,L=[[along(rod(0.0175,0.0175,l*0.72,8)),0x2e2a28,0,0,c]];
  for(const [z,d] of [[e,1],[b,-1]])L.push([along(rod(0.021,0.021,0.24,8)),0x7a7f86,0,0,z-d*0.16],[polePoint(z-d*0.05,d,0.30,0.04),0xd0d5da]);for(const h of [0,HANDS.l-HANDS.r])L.push([along(rod(0.0195,0.0195,0.14,8)),0x6a1a16,0,0,h]);return built(L)}
// the shield walls' (arena/vreh.js): a spear held level in one hand, long (Tega's, as the rebels of Attar carried) or shorter (the militia's); the round
// shield that goes with the one and the tall one that goes with the other, faces ahead, straps behind; a bow; and a spear with a bull skizat's head on it
function levelspear(front,back,thick=0.0155){const l=front+back,c=(front-back)/2;return built([[along(rod(thick*0.85,thick,l,7)),0x7a5630,0,0,c],[polePoint(front-0.02,1,0.26,0.036),0xc4cad2],[along(rod(thick*1.35,thick*1.2,0.09,7)),0x55585c,0,0,front-0.05],[along(rod(thick*1.3,thick*1.3,0.15,7)),0x4a3220,0,0,0],[along(rod(0.004,thick,0.07,6)),0x55585c,0,0,-back-0.03]])}
const plate=(r,d,n)=>{const g=new THREE.SphereGeometry(r/Math.sin(d),n,4,0,Math.PI*2,0,d);g.rotateX(Math.PI/2);g.translate(0,0,-r/Math.tan(d));return g};   // (a cap of a ball, its rim at z 0)
function roundshield(){
  const face=plate(0.36,0.42,22),back=plate(0.35,0.36,22);back.index.array.reverse();const rim=new THREE.TorusGeometry(0.36,0.013,6,26),inner=new THREE.TorusGeometry(0.21,0.012,5,24),L=[[face,0x1c1a19,0,0,0.075],[back,0x5a4026,0,0,0.066],[rim,0x7a7f86,0,0,0.078],[inner,0x8a6a2a,0,0,0.128],[ball(0.062,12),0x868a90,0,0,0.140]];
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;L.push([ball(0.013),0x9aa0a8,Math.cos(a)*0.315,Math.sin(a)*0.315,0.098])}L.push([box(0.05,0.30,0.012),0x3a2618,0,0,0.05]);return built(L).translate(0,-0.03,0.075);
}
function tallshield(){
  // bent round the body, a red field with a gold bar down it
  const g=new THREE.CylinderGeometry(0.52,0.52,1.02,9,1,true,-0.52,1.04);g.translate(0,0,-0.52);const b=new THREE.CylinderGeometry(0.505,0.505,1.0,9,1,true,-0.52,1.04);b.translate(0,0,-0.52);b.index.array.reverse();
  const L=[[g,0x7c1a12,0,-0.06,0.12],[b,0x5a4026,0,-0.06,0.118],[box(0.055,1.00,0.012),0xb8902e,0,-0.06,0.123],[ball(0.055,10),0xb8902e,0,-0.03,0.115]];
  for(const y of [-0.565,0.445]){const t=new THREE.TorusGeometry(0.515,0.012,5,12,1.04);t.rotateX(Math.PI/2);t.rotateY(-Math.PI/2+0.52-0);t.translate(0,0,-0.52);L.push([t,0x8a6a2a,0,y,0.12])}for(const s of [-1,1])L.push([box(0.016,1.02,0.02),0x8a6a2a,s*0.258,-0.06,0.052]);return built(L).translate(0,-0.02,0.085);
}
function bow(){
  const P=[];for(let i=0;i<=12;i++){const t=i/6-1;P.push(new THREE.Vector3(0,t*0.66,-0.23*Math.pow(Math.abs(t),1.8)+(Math.abs(t)>0.9?0.05*(Math.abs(t)-0.9)*10:0)))}
  const L=[[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P),22,0.0125,6),0x6b4424],[rod(0.018,0.018,0.13,8),0x2e2018,0,0,0],[rod(0.0022,0.0022,1.28,4),0xd8ccb0,0,0,-0.185]];return built(L);
}
function bullspear(){const L=[[levelspear(1.05,0.80),null]],SL=0x2c3a48,RD=0x7a2a1a,H=(g,c,x=0,y=0,z=0)=>{g.translate(x,y,z);g.rotateX(Math.PI/2);L.push([g,c,0,0,1.06])};   // (it looks ahead when the spear is held up) the head as aritor-skizat.js has it, in simple shapes
  const sk=ball(0.12,12);sk.scale(0.92,0.86,1.25);H(sk,SL,0,0.02,0.08);const mz=rod(0.052,0.090,0.30,10);mz.rotateX(Math.PI/2);H(mz,SL,0,-0.025,0.30);H(ball(0.055,8),SL,0,-0.028,0.44);const jw=box(0.09,0.022,0.30);jw.rotateX(0.10);H(jw,RD,0,-0.105,0.27);
  for(const s of [-1,1]){H(ball(0.022,8),0xd8a01c,s*0.090,0.045,0.15);const h=rod(0.003,0.024,0.15,7);h.rotateX(0.35);H(h,0x3a3128,s*0.066,0.150,0.10);const y=rod(0.006,0.016,0.52,6);y.rotateX(-2.5);H(y,RD,s*0.075,-0.10,-0.14)}
  const nk=rod(0.10,0.082,0.16,10);nk.rotateX(Math.PI/2);H(nk,0x4a1410,0,-0.02,-0.06);return built(L);
}
// two swords in their sheaths across the arms, tied round; two staves upright in one hand
// what the Veiled Mistress sent: a longer guard and a ring for a pommel, both of gadinium, and a red cord round the grip
function patronsword(){const g=blade();return built([[g,null],[box(0.026,0.23,0.020),0xb88a2c,0,0,0.047],[ball(0.018),0xb88a2c,0,0.118,0.047],[ball(0.018),0xb88a2c,0,-0.118,0.047],[ball(0.026),0xb88a2c,0,0,-0.087],[ball(0.012),0x7a1420,0.017,0,0.050],[ball(0.012),0x7a1420,-0.017,0,0.050],...[0,1,2,3].map(i=>[along(rod(0.0165,0.0165,0.012,8)),0x7a1420,0,0,-0.058+i*0.025])])}
function blades(){const a=blade(true),b=blade(true);a.rotateX(0).rotateZ(Math.PI/2).rotateY(Math.PI/2).translate(-0.36,0.02,0.03);b.rotateZ(Math.PI/2).rotateY(-Math.PI/2).translate(0.36,0.045,0.10);
  return built([...[a,b].map(g=>[g,null]),[box(0.03,0.08,0.13),0x8c806c,-0.13,0.03,0.065],[box(0.03,0.08,0.13),0x8c806c,0.13,0.03,0.065]])}
const staves=()=>built([0,1].map(i=>{const g=shaft();g.rotateX(-Math.PI/2);g.computeBoundingBox();return [g,null,i?0.022:-0.018,-(g.boundingBox.min.y+1.02),i?0.02:-0.01]}));
// a strip of linen wound round a forearm, a little of it stained
function armband(){const L=[];for(let i=0;i<6;i++){const t=rod(0.076-i*0.003,0.077-i*0.003,0.025,14);t.rotateZ((i&1?1:-1)*0.12);L.push([t,i===3?0xa08478:i&1?0xcabfa6:0xb9ab90,0,0.055-i*0.021,0])}
  const s=ball(0.014,8);s.scale(0.35,1.3,1);L.push([s,0x5e2a22,-0.071,-0.004,0.006],[box(0.02,0.05,0.012),0xcabfa6,-0.066,-0.055,-0.012]);return built(L)}
// the ledger of the count, open along the forearm, and the pen that goes with it
function ledger(){const L=[[box(0.40,0.012,0.28),0x4a2418,0,-0.012,0.03]];
  for(const s of [-1,1]){const q=box(0.185,0.018,0.26);q.rotateZ(s*0.05);L.push([q,0xd8ccb0,s*0.095,0.004,0.03]);for(let i=0;i<9;i++){const r=box(0.14-(i*37%5)*0.012,0.002,0.006);r.rotateZ(s*0.05);if(s<0||i<5)L.push([r,0x3c342c,s*0.095,0.0145,0.135-i*0.025])}}
  const g=built(L);g.rotateX(0.42);return g;
}
// the ledgers that are full already, one on another
function ledgers(){const L=[];let y=-0.05;for(const [w,d,h,c,x,r] of [[0.36,0.27,0.055,0x4a2418,0,0.04],[0.34,0.26,0.045,0x2c3a34,0.012,-0.07],[0.35,0.25,0.06,0x5a4424,-0.01,0.05],[0.31,0.24,0.04,0x3a2430,0.015,-0.03]]){
  for(const [q,k,X,Z] of [[box(w,h,d),c,0,0],[box(w-0.012,h-0.018,d+0.003),0xd8ccb0,0,0.004]]){q.rotateY(r);L.push([q,k,x+X,y+h/2,0.05+Z])}y+=h}return built(L)}
function pen(){const L=[[rod(0.0022,0.003,0.12,5),0xe8e0d0,0,0.0,0],[rod(0.003,0.0006,0.02,5),0x2a2018,0,-0.07,0]],v=new THREE.SphereGeometry(1,8,6);v.scale(0.013,0.075,0.003);L.push([v,0xf0eadc,0.004,0.12,0]);const g=built(L);g.rotateX(-0.45).rotateZ(-0.35);return g.translate(-0.005,0.02,0.055)}

export const HELD={
  basket:{role:'townswoman',bone:'hand_l',act:'basket',grip:b=>{const c=mid(b);return [c[0],b.max.y-0.015,c[2]]}},
  sack:{role:'porter',bone:'spine_03',at:['upperarm_r'],lift:0.04,scale:0.72,act:'sack',grip:b=>[(b.min.x+b.max.x)/2,b.min.y+0.08,0]},   // on the shoulder
  bread:{role:'servant',bone:'spine_03',at:['hand_r','hand_l'],act:'bread',grip:b=>{const c=mid(b);return [c[0],b.min.y+0.02,c[2]]}},
  stick:{make:cane,bone:'hand_r',act:'stick'},
  goad:{make:goad,bone:'hand_r',act:'goad'},
  mug:{role:'townsman',part:'mug',bone:'hand_r',act:'drink',grip:mid},
  broom:{role:'townswoman',part:'broom',bone:'hand_r',act:'sweep',grip:(b,y)=>{const k=clamp((b.max.y-y)/b.max.y,0,1);return [lerp(b.max.x-0.05,(b.min.x+b.max.x)/2,k),y,lerp(b.max.z-0.03,b.min.z+0.14,k)]}},
  hammer:{role:'smith',part:'hammer',bone:'hand_r',act:'hammer',t:1.15,grip:b=>{const c=mid(b);return [c[0],c[1],b.max.z-0.1]}},
  book:{role:'scholar',bone:'hand_l',act:'read',grip:mid,tilt:[-0.9,Math.PI/2,0]},
  lute:{role:'bard',part:'lute',bone:'spine_03',act:'perform',worn:true},
  bucket:{role:'townswoman',part:'bucket',bone:'hand_r',act:'draw',grip:b=>[0,b.max.y,(b.min.z+b.max.z)/2]},
  net:{role:'sailor',part:'net',bone:'Root',act:'mend',worn:true},
  // modeled here: the grip at the origin, z ahead
  crate:{make:crate,bone:'spine_03',at:['hand_r','hand_l'],lift:-0.02,act:'crate'},
  ledgers:{make:ledgers,bone:'spine_03',at:['hand_r','hand_l'],lift:0.03,act:'crate'},
  tray:{make:tray,bone:'spine_03',at:['hand_r','hand_l'],lift:0.02,act:'tray'},
  jar:{make:jar,bone:'spine_03',at:['upperarm_r'],lift:0.05,act:'jar'},
  spear:{make:()=>polearm(false),bone:'hand_r',act:'spear'},
  halberd:{make:()=>polearm(true),bone:'hand_r',act:'halberd'},
  lantern:{make:lantern,bone:'hand_r',act:'lantern'},
  threestring:{make:threestring,bone:'spine_03',at:['hand_r','hand_l'],lift:0,act:'strum'},
  pannier:{make:pannier,bone:'spine_03',at:['upperarm_l','upperarm_r'],lift:-0.12,act:'pick'},
  staff:{make:staff,bone:'hand_r',act:'staff'},
  bowl:{make:bowl,bone:'spine_03',at:['hand_r','hand_l'],lift:0.03,act:'beg'},
  wrap:{make:wrap,bone:'calf_l',at:['foot_l'],lift:0,act:'stand'},
  crutch:{make:crutch,bone:'hand_r',act:'crutch'},
  sword:{make:()=>toFist(blade(),'sword'),bone:'hand_r',act:'sword'},
  quarterstaff:{make:()=>toFist(shaft(),'staff'),bone:'hand_r',act:'quarterstaff'},
  scimitar:{make:()=>toFist(curved(),'sword'),bone:'hand_r',act:'sword'},
  // (broken off a hand's breadth above the guard; and the Tega hammer in the fist of one with a spear in the back of his shoulder)
  patronsword:{make:()=>toFist(patronsword(),'sword'),bone:'hand_r',act:'sword'},
  brokensword:{make:()=>toFist(snapped(),'sword'),bone:'hand_r',act:'sword'},
  spearedhammer:{make:()=>toFist(warhammer(),'sword'),bone:'hand_r',act:'sword',with:'stuckspear'},
  stuckspear:{make:()=>levelspear(1.35,0.15).translate(0,0,-1.22).rotateX(-0.28),bone:'spine_03',at:['upperarm_r'],lift:0,act:'stand'},
  firesteel:{make:()=>firesteel().rotateZ(Math.PI/2),bone:'hand_r',act:'slap',t:0.42},
  knife:{make:()=>toFist(knife(),'sword'),bone:'hand_r',act:'sword'},
  axe:{make:()=>toFist(axe(),'sword'),bone:'hand_r',act:'sword'},
  warhammer:{make:()=>toFist(warhammer(),'sword'),bone:'hand_r',act:'sword'},
  battlespear:{make:()=>toFist(battlespear(),'staff'),bone:'hand_r',act:'quarterstaff'},
  rystaff:{make:()=>toFist(rystaff(),'staff'),bone:'hand_r',act:'quarterstaff'},
  woodsword:{make:()=>toFist(woodsword(),'sword'),bone:'hand_r',act:'sword'},
  blades:{make:blades,bone:'spine_03',at:['hand_r','hand_l'],lift:0.02,act:'bread'},
  platter:{make:platter,bone:'spine_03',at:['hand_r','hand_l'],lift:0.02,act:'bread'},
  staves:{make:staves,bone:'hand_r',act:'spear'},
  longspear:{make:()=>levelspear(1.75,0.75),bone:'hand_r',act:'spearwall',with:'roundshield'},
  roundshield:{make:roundshield,bone:'lowerarm_l',at:['lowerarm_l','hand_l'],lift:0,act:'spearwall'},
  shortspear:{make:()=>levelspear(1.30,0.60),bone:'hand_r',act:'spearwall',with:'tallshield'},
  tallshield:{make:tallshield,bone:'lowerarm_l',at:['lowerarm_l','hand_l'],lift:0,act:'spearwall'},
  bow:{make:bow,bone:'hand_l',act:'archer'},
  bullspear:{make:bullspear,bone:'hand_r',act:'spearwall'},
  armband:{make:armband,bone:'lowerarm_r',along:['lowerarm_r','hand_r'],act:'stand'},
  ledger:{make:ledger,bone:'hand_l',act:'write',with:'pen'},
  pen:{make:pen,bone:'hand_r',act:'write'},
};
export const HELD_NAMES=Object.keys(HELD);
// a weapon as it is modeled, before a hand has turned it: the grip at the origin, z ahead, y up (a view of one's own, aritor/arena/things.js)
export const armModel=name=>({sword:blade,patronsword,scimitar:curved,axe,warhammer,battlespear,quarterstaff:shaft,rystaff,woodsword,platter,longspear:()=>levelspear(1.75,0.75),roundshield,bow}[name]||blade)();

// painted rods as one shape ([geometry, color] rows); and an arrow, its nock at the origin and its point ahead (+z)
export function paintedRods(list){
  const P=[],N=[],C=[],I=[];let n=0;for(const [g,hex] of list){const c=new THREE.Color(hex),k=g.attributes.position.count;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<k;i++)C.push(c.r,c.g,c.b);for(const i of g.index.array)I.push(n+i);n+=k;g.dispose()}
  const g=new THREE.BufferGeometry();for(const [k,a] of [['position',P],['normal',N],['color',C]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));g.setIndex(I);return g;
}
const shaftOf=(a,b,l,z,n=6)=>new THREE.CylinderGeometry(a,b,l,n).rotateX(Math.PI/2).translate(0,0,z);
export function arrowShape(){
  const L=[[shaftOf(0.0036,0.0036,0.66,0.33),0xb08a52],[shaftOf(0.0005,0.0085,0.05,0.675,4),0x9aa0a8],[shaftOf(0.0048,0.0048,0.018,0.008),0x3a2618]];
  for(let i=0;i<3;i++){const v=new THREE.PlaneGeometry(0.018,0.085,1,1).rotateX(Math.PI/2).translate(0.011,0,0.075);v.rotateZ(i*Math.PI*2/3+Math.PI/2);L.push([v,i?0xe6dcc4:0x8c2a1c])}return paintedRods(L);
}

export function heldThing(name){
  const H=HELD[name];if(H?.make)return {at:y=>H.make(y),bone:H.bone,holds:H.at||[H.bone],lift:H.lift||0,act:H.act,t:H.t||0,with:H.with,along:H.along,worn:false,dispose(){}};
  const q=citizenParts({role:H.role,seed:3,lod:0}).find(p=>p.name===(H.part||'prop'));if(!q)return null;
  const g=new THREE.BufferGeometry();for(const n of ['position','normal','color'])g.setAttribute(n,q.geometry.attributes[n].clone());g.setIndex(q.geometry.index.clone());
  g.translate(...q.pivot);g.computeBoundingBox();const box=g.boundingBox.clone();
  const turned=y=>{const out=g.clone();if(!H.worn){const p=H.grip(box,y);out.translate(-p[0],-p[1],-p[2]);if(H.scale)out.scale(H.scale,H.scale,H.scale);if(H.tilt)out.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...H.tilt)))}return out.rotateY(Math.PI)};
  return {at:turned,bone:H.bone,holds:H.at||[H.bone],lift:H.lift||0,act:H.act,t:H.t||0,worn:!!H.worn,dispose:()=>g.dispose()};
}

// one on its own, for the catalog
export function heldModel(name='basket'){
  const T=heldThing(name),g=T.at(0.8),root=new THREE.Group(),m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.8,side:THREE.DoubleSide}));
  g.computeBoundingBox();m.position.y=-g.boundingBox.min.y;root.add(m);root.userData.pose=()=>{};T.dispose();return adaptPose(root,[]);
}
