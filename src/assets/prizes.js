// The carnival's prizes (src/prizes/index.js) as models, for the shelf's pictures, the bunk room, the lobby and the maze. Meters at real size
// (a human is 1.75 m), standing on y=0, fronts face +z.
//   prizeModel(id)      any prize by its id
//   plushBearModel()    pose(t,{squeeze})   sits; squeeze 1 squashes him        fishBowlModel()  pose(t)   a goldfish going round
//   bandOrganModel()    pose(t,{play})      play 1 while the music is on: bulbs, bellows, a bandmaster beating time
//   handMirrorModel()   userData.glass is the pane; userData.show(texture) puts a live picture in it
//   moonPieceModel()    pose(t)   a cratered lump that lights itself             whoopeeModel()  pose(t,{squash})
import * as THREE from 'three';
import {adaptPose,sway,bob} from '../lib/anim.js';
import {glow,glass} from '../lib/materials.js';
import {pivot} from './siege-kit.js';
import {shape,rot,bulbs,board,signArt,canvasArt,RED,CREAM,GOLD,BLUE,GREEN,PURPLE,PINK,DARK,STEEL} from './carnival-kit.js';
import {pieModel,balloonModel} from './carnival-booths.js';
import {racingPigModel} from './carnival-people.js';

const TAU=Math.PI*2,FUR=0xb9793f,PALE=0xe9c48e,INK=0x1a1210,STRAW=0xe8d6a0,GOLDFISH=0xf58a1e;
const group=(...parts)=>{const g=new THREE.Group();for(const p of parts)g.add(p);return g};

const candy=()=>shape('pz-candy',b=>{b.cyl(0xf6f0e4,0,0.1,0,0.006,0.03,0.22,undefined,14);const p=[[0,0.3,0,0.12],[0.07,0.34,0.03,0.09],[-0.07,0.33,0.02,0.09],[0.02,0.4,-0.03,0.09],[-0.03,0.41,0.04,0.075],[0.05,0.27,0.06,0.07],[-0.05,0.26,-0.05,0.07]];p.forEach(([x,y,z,r],i)=>b.ball(i%3?0xf7a8cc:0xfbc6de,x,y,z,r,r*0.95,r,14))});
export function whoopeeModel(){
  const bag=shape('pz-whoopee',b=>{b.ball(0xd8456a,0,0.035,0,0.13,0.034,0.13,20);b.ring(0xb02c50,0,0.035,0,0.128,0.008,rot(Math.PI/2,0,0));b.cyl(0xd8456a,0,0.035,0.155,0.02,0.032,0.07,rot(Math.PI/2,0,0),12);b.cyl(0xb02c50,0,0.035,0.19,0.034,0.03,0.012,rot(Math.PI/2,0,0),12);b.box(CREAM,0,0.0685,0,0.1,0.003,0.02);b.box(CREAM,0,0.0685,-0.035,0.06,0.003,0.014)}),g=group(bag);
  g.userData.pose=(t,squash=0)=>{bag.scale.set(1+squash*0.25,Math.max(0.15,1-squash*0.8),1+squash*0.25);bag.rotation.z=squash*sway(t*60,0.05)};return adaptPose(g,['squash']);
}
const fishPaint=(b,x,y,z,s=1)=>{b.ball(GOLDFISH,x,y,z,0.034*s,0.024*s,0.015*s,12);b.ball(0xffb648,x+0.012*s,y-0.01*s,z,0.02*s,0.013*s,0.0125*s,8);for(const q of [-1,1]){b.box(0xf7a23c,x-0.045*s,y+q*0.01*s,z,0.034*s,0.016*s,0.003*s,rot(0,0,-q*0.5));b.ball(INK,x+0.02*s,y+0.006*s,z+q*0.013*s,0.005*s)}b.box(0xf7a23c,x-0.004*s,y+0.026*s,z,0.03*s,0.014*s,0.003*s,rot(0,0,0.3))};
const water=()=>glass({basic:true,color:0xa6e2fa,opacity:0.26}),fishy=s=>shape('pz-goldie'+s,b=>fishPaint(b,0,0,0,s),true);
function fishBag(){
  const skin=new THREE.Mesh(new THREE.SphereGeometry(0.11,20,16).scale(1,1.12,0.82).translate(0,0.13,0),water());
  return group(shape('pz-bagtop',b=>{b.cyl(0xdff2fa,0,0.27,0,0.05,0.012,0.05,undefined,10);b.cyl(0xdff2fa,0,0.315,0,0.012,0.055,0.05,undefined,10);b.ring(RED,0,0.293,0,0.014,0.006,rot(Math.PI/2,0,0));b.bar(RED,[0,0.29,0],[0.05,0.38,0],0.003)}),fishy(1.35).translateY(0.13),skin);
}
export function fishBowlModel(){
  const g=new THREE.Group(),fish=fishy(1.5),bowl=new THREE.Mesh(new THREE.SphereGeometry(0.15,26,18,0,TAU,0.62,2.2).translate(0,0.125,0),water());
  g.add(shape('pz-bowl',b=>{b.cyl(0xcfeefa,0,0.01,0,0.085,0.09,0.02,undefined,22);for(let i=0;i<26;i++){const a=i*2.4,r=0.085*Math.sqrt((i+0.5)/26);b.ball([PINK,BLUE,GOLD,GREEN][i%4],Math.cos(a)*r,0.032+(i%3)*0.004,Math.sin(a)*r,0.012)}b.box(CREAM,0.05,0.06,-0.03,0.035,0.05,0.03);b.cyl(RED,0.05,0.098,-0.03,0.026,0.002,0.035,rot(0,0.8,0),4);b.ring(0xe6f7ff,0,0.247,0,0.088,0.006,rot(Math.PI/2,0,0));for(const [x,z] of [[-0.055,-0.02],[-0.04,-0.045]])for(let i=0;i<5;i++)b.ball(GREEN,x+0.008*Math.sin(i*1.7),0.045+i*0.02,z,0.006,0.013,0.004,6)},true),fish,bowl);
  g.userData.pose=(t)=>{const a=t*0.55;fish.position.set(Math.cos(a)*0.07,0.135+sway(t*0.8,0.02),Math.sin(a)*0.07);fish.rotation.y=-a-Math.PI/2+sway(t*7,0.16)};
  return adaptPose(g,[]);
}
const necklace=()=>group(new THREE.Mesh(new THREE.TorusGeometry(0.13,0.013,10,44).rotateX(Math.PI/2-0.5).translate(0,0.13,0),glow({color:new THREE.Color(0.5,2.2,0.8)})),shape('pz-clasp',b=>b.cyl(0xe8fff0,0,0.068,0.114,0.018,0.018,0.03,rot(0,0,Math.PI/2),12)));
const nose=()=>shape('pz-nose',b=>{b.ball(0xe01f28,0,0.075,0,0.075,0.075,0.07,24);b.ball(0xffb0a8,-0.028,0.108,0.047,0.014,0.01,0.008,10);b.bar(0xf2ece0,[-0.07,0.075,-0.02],[-0.13,0.09,-0.09],0.003);b.bar(0xf2ece0,[0.07,0.075,-0.02],[0.13,0.09,-0.09],0.003)},true);
const buzzer=()=>shape('pz-buzzer',b=>{b.cyl(STEEL,0,0.1,0,0.09,0.09,0.035,rot(Math.PI/2,0,0),28);b.cyl(0xc9ced6,0,0.1,0.02,0.075,0.068,0.014,rot(Math.PI/2,0,0),28);b.cyl(RED,0,0.1,0.035,0.022,0.02,0.03,rot(Math.PI/2,0,0),16);for(let i=0;i<10;i++){const a=i*TAU/10;b.box(0x6d7680,Math.cos(a)*0.05,0.1+Math.sin(a)*0.05,0.0285,0.018,0.004,0.003,rot(0,0,a))}b.ring(0xd8b25a,0,0.1,-0.045,0.045,0.008,rot(0,Math.PI/2,0))},true);
const boater=()=>shape('pz-boater',b=>{b.cyl(STRAW,0,0.03,0,0.2,0.2,0.018,undefined,30);b.cyl(STRAW,0,0.085,0,0.125,0.12,0.1,undefined,26);b.cyl(RED,0,0.058,0,0.128,0.127,0.036,undefined,26);b.box(RED,0.128,0.058,0.02,0.012,0.034,0.06);for(let i=1;i<6;i++)b.ring(0xcdb878,0,0.0405,0,0.13+i*0.012,0.0018,rot(Math.PI/2,0,0));for(let i=1;i<5;i++)b.ring(0xcdb878,0,0.136,0,i*0.026,0.0018,rot(Math.PI/2,0,0))});
const cornBag=()=>shape('pz-corn',b=>{for(let i=0;i<12;i++){const a=i*TAU/12;b.box(i%2?CREAM:RED,Math.sin(a)*0.075,0.11,Math.cos(a)*0.075,0.041,0.22,0.007,rot(0,a,0))}b.box(0x2a1408,0.03,0.018,0.079,0.03,0.024,0.004);for(let i=0;i<22;i++){const a=i*2.4,r=0.07*Math.sqrt((i+0.5)/22);b.ball(i%4?0xfbf0c8:0xf4dc8e,Math.cos(a)*r,0.232+0.016*(1-r/0.07)+(i%3)*0.006,Math.sin(a)*r,0.023,0.02,0.022,7)}for(const [x,z] of [[0.05,0.13],[0.09,0.17],[0.02,0.19]])b.ball(0xfbf0c8,x,0.014,z,0.02,0.015,0.018,7)});
/** One spill of popcorn, for the trail. */
export const cornSpillGeometry=()=>shape('pz-spill',b=>{for(const [x,z,s] of [[0,0,1],[0.05,0.03,0.85],[-0.045,0.035,0.9],[0.01,-0.05,0.8]]){b.ball(0xfff4cf,x,0.012*s,z,0.017*s,0.013*s,0.015*s,7);b.ball(0xf6dd96,x+0.012*s,0.013*s,z+0.006*s,0.011*s,0.01*s,0.011*s,6)}}).geometry;
export function plushBearModel(){
  const g=new THREE.Group(),all=new THREE.Group();g.add(all);
  all.add(shape('pz-bear',b=>{
    b.ball(FUR,0,0.15,0,0.12,0.145,0.105,20);b.ball(PALE,0,0.14,0.045,0.082,0.1,0.07,16);b.box(0x7a4a24,0,0.14,0.115,0.003,0.12,0.003);
    for(const s of [-1,1]){b.limb(FUR,[s*0.07,0.055,0.03],[s*0.11,0.05,0.16],0.046);b.ball(PALE,s*0.112,0.055,0.206,0.036,0.036,0.012,12);b.limb(FUR,[s*0.1,0.225,0.01],[s*0.165,0.13,0.055],0.035);b.ball(PALE,s*0.172,0.118,0.078,0.022,0.022,0.012,10)}
  }));
  const head=pivot(all,0,0.29,0.01,shape('pz-bearhead',b=>{
    b.ball(FUR,0,0.075,0,0.105,0.098,0.095,20);b.ball(PALE,0,0.052,0.076,0.05,0.04,0.036,14);b.ball(INK,0,0.07,0.112,0.017,0.012,0.01,10);
    for(const s of [-1,1]){b.ball(FUR,s*0.078,0.155,-0.005,0.036,0.036,0.022,12);b.ball(PALE,s*0.078,0.155,0.011,0.022,0.022,0.01,10);b.ball(INK,s*0.038,0.092,0.085,0.0125,0.0135,0.008,10);b.ball(0xffffff,s*0.038-0.004,0.097,0.092,0.004);b.box(INK,s*0.011,0.035,0.109,0.02,0.004,0.004,rot(0,0,-s*0.5));b.ball(RED,s*0.035,-0.012,0.075,0.038,0.026,0.016,10)}
    b.ball(RED,0,-0.012,0.085,0.014,0.014,0.012,8);
  }));
  g.userData.pose=(t,squeeze=0)=>{all.scale.set(1+squeeze*0.14,1-squeeze*0.2,1+squeeze*0.14);head.rotation.set(sway(t*0.7,0.03)-squeeze*0.25,sway(t*0.4,0.05),0.09+sway(t*0.9,0.03))};
  return adaptPose(g,['squeeze']);
}
const mallet=()=>shape('pz-mallet',b=>{b.bar(0xf2d24a,[0,0.02,0],[0,0.36,0],0.017,12);b.cyl(RED,0,0.4,0,0.075,0.075,0.2,rot(0,0,Math.PI/2),26);for(const s of [-1,1]){for(let i=0;i<3;i++)b.ring(0xf2d24a,s*(0.045+i*0.022),0.4,0,0.075,0.007,rot(0,Math.PI/2,0));b.cyl(0xffd23f,s*0.11,0.4,0,0.079,0.079,0.02,rot(0,0,Math.PI/2),26)}b.ball(0xf2d24a,0,0.02,0,0.024)},true);
const dice=()=>shape('pz-dice',b=>{const die=(x,y,z,s,q,c)=>{const Q=q,o=(dx,dy,dz)=>new THREE.Vector3(dx,dy,dz).applyQuaternion(Q);b.box(c,x,y,z,s,s,s,Q);const h=s/2+0.0005,k=s*0.26,r=s*0.085,dot=(dx,dy,dz)=>{const v=o(dx,dy,dz);b.ball(0xfdf6e8,x+v.x,y+v.y,z+v.z,r)};
  for(const u of [-1,1])for(const v of [-1,0,1]){dot(u*k,h,v*k);dot(u*k,v*k,h);dot(h,u*k,v*k)}};die(-0.055,0.055,0.01,0.1,rot(0,0.45,0),0xc8282e);die(0.075,0.05,0.045,0.094,rot(0,-0.5,0),0xc8282e)},true);
export function handMirrorModel(){
  const g=group(shape('pz-mirror',b=>{for(let i=0;i<34;i++){const a=i*TAU/34;b.ball(i%2?0xe8b23a:0xf4cf6a,Math.cos(a)*0.118,0.34+Math.sin(a)*0.148,0,0.017,0.017,0.014,8)}b.cyl(0xb07f22,0,0.34,-0.011,0.1,0.1,0.014,rot(Math.PI/2,0,0),32);b.limb(0xe8b23a,[0,0.03,0],[0,0.16,0],0.016);b.ball(0xf4cf6a,0,0.1,0,0.022,0.014,0.022,12);b.ball(0xf4cf6a,0,0.008,0,0.024,0.024,0.024,12);b.ball(0xc8282e,0,0.5,0.004,0.02,0.02,0.014,10);for(const s of [-1,1])b.ball(0xe8b23a,s*0.035,0.492,0,0.022,0.014,0.012,10)},true));
  const pane=new THREE.Mesh(new THREE.CircleGeometry(1,44),new THREE.MeshBasicMaterial({color:0xbfd8e6}));pane.scale.set(0.106,0.136,1);pane.position.set(0,0.34,0.006);g.add(pane);
  g.userData.glass=pane;g.userData.show=tex=>{pane.material.map=tex;pane.material.color.set(tex?0xffffff:0xbfd8e6);pane.material.needsUpdate=true};
  return g;
}
const card=(key,w,h,draw,back)=>{const art=canvasArt(512,Math.round(512*h/w),draw),m=board(art,w,h);m.position.set(0,h/2+0.04,0.004);m.rotation.x=-0.12;m.material.side=THREE.DoubleSide;const g=group(m,shape('pz-card'+key,b=>b.box(back,0,h/2+0.04,-0.001,w+0.012,h+0.012,0.004,rot(-0.12,0,0))));return g};
const words=(g,s,x,y,px,fill,font='Georgia, serif')=>{g.font='900 '+px+'px '+font;g.textAlign='center';g.textBaseline='middle';g.fillStyle=fill;g.fillText(s,x,y)};
const pass=()=>card('pass',0.3,0.19,(g,w,h)=>{g.fillStyle='#f6ead0';g.fillRect(0,0,w,h);for(let i=0;i<10;i++){g.fillStyle=i%2?'#c8282e':'#f6ead0';g.fillRect(i*w/10,0,w/10,h*0.24)}g.fillStyle='#2b62a8';g.fillRect(0,h*0.86,w,h*0.14);words(g,'SEASON',w*0.6,h*0.45,h*0.2,'#c8282e');words(g,'PASS',w*0.6,h*0.67,h*0.23,'#2a100e');g.fillStyle='#d8c49a';g.fillRect(w*0.06,h*0.34,w*0.2,h*0.42);g.fillStyle='#7a5a3a';g.beginPath();g.arc(w*0.16,h*0.49,h*0.085,0,7);g.fill();g.beginPath();g.ellipse(w*0.16,h*0.74,h*0.14,h*0.13,0,Math.PI,0);g.fill()},DARK);
const golden=()=>card('gold',0.34,0.16,(g,w,h)=>{const s=g.createLinearGradient(0,0,w,h);s.addColorStop(0,'#f8dc7a');s.addColorStop(0.45,'#e0a52a');s.addColorStop(0.6,'#fff2b8');s.addColorStop(1,'#d2952a');g.fillStyle=s;g.fillRect(0,0,w,h);g.strokeStyle='#7a4a10';g.lineWidth=6;g.strokeRect(16,16,w-32,h-32);g.setLineDash([10,10]);g.beginPath();g.moveTo(w*0.8,16);g.lineTo(w*0.8,h-16);g.stroke();words(g,'ADMIT ONE',w*0.42,h*0.38,h*0.24,'#6a3a08');words(g,'THIS WAY TO THE CARNIVAL',w*0.42,h*0.68,h*0.095,'#6a3a08');words(g,'★',w*0.89,h*0.5,h*0.34,'#6a3a08')},0xb98420);
const tonic=()=>group(shape('pz-tonic',b=>{b.cyl(0x7a3416,0,0.12,0,0.075,0.075,0.2,undefined,24);b.cyl(0x7a3416,0,0.245,0,0.075,0.028,0.05,undefined,24);b.cyl(0x7a3416,0,0.29,0,0.027,0.027,0.05,undefined,16);b.cyl(0xc9a878,0,0.325,0,0.024,0.028,0.035,undefined,14);b.cyl(GOLD,0,0.022,0,0.078,0.078,0.012,undefined,24)},true),(()=>{const art=canvasArt(256,256,(g,w,h)=>{g.fillStyle='#f6ead0';g.fillRect(0,0,w,h);g.fillStyle='#c8282e';g.fillRect(0,0,w,52);g.fillRect(0,h-40,w,40);words(g,'TONIC',w/2,29,38,'#f6ead0');g.fillStyle='#2a100e';g.fillRect(52,118,152,13);for(const x of [40,186]){g.beginPath();g.arc(x+15,124,32,0,7);g.fill()}words(g,'STRONG',w/2,184,34,'#2a100e')}),m=new THREE.Mesh(new THREE.CylinderGeometry(0.0765,0.0765,0.13,24,1,true,-1.1,2.2),new THREE.MeshBasicMaterial({map:art.tex}));m.position.y=0.12;return m})());
export function moonPieceModel(){
  const geo=new THREE.IcosahedronGeometry(0.15,4),p=geo.attributes.position,v=new THREE.Vector3(),col=new Float32Array(p.count*3),pits=[[0.5,0.7,0.5,0.55],[-0.8,0.2,0.5,0.42],[0.2,-0.3,0.93,0.36],[0.9,0.1,-0.3,0.45],[-0.3,0.8,-0.5,0.5],[-0.5,-0.4,-0.7,0.5]].map(q=>[new THREE.Vector3(q[0],q[1],q[2]).normalize(),q[3]]);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).normalize();let r=0.15*(1+0.09*Math.sin(v.x*5.1+1)+0.07*Math.sin(v.y*6.3+v.z*4)+0.035*Math.sin(v.z*13+v.x*9)),k=1;
    for(const [c,w] of pits){const d=v.distanceTo(c)/w;if(d<1){r-=0.026*(1-d*d);k-=0.34*(1-d)}else if(d<1.25){r+=0.006;k+=0.08}}
    if(v.y<-0.72)r*=0.72/-v.y;p.setXYZ(i,v.x*r,v.y*r+0.105,v.z*r);col.set([1.55*k,1.5*k,1.28*k],i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  const rock=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,color:0xb8b4a4,emissive:0xd8d2b4,emissiveIntensity:0.5,roughness:0.95})),g=group(rock);rock.name='moon piece';
  g.userData.pose=t=>{rock.rotation.y=t*0.25;rock.material.emissiveIntensity=0.52+sway(t*1.1,0.08)};return adaptPose(g,[]);
}
const coat=()=>shape('pz-coat',b=>{
  const R=0xb01822;b.cyl(R,0,0.34,0,0.15,0.17,0.3,undefined,22);b.ball(R,0,0.49,0,0.19,0.06,0.12,18);for(const s of [-1,1]){b.limb(R,[s*0.18,0.47,0],[s*0.235,0.2,0.03],0.052);b.cyl(GOLD,s*0.236,0.185,0.032,0.056,0.058,0.05,rot(0,0,s*0.2),16);b.ball(GOLD,s*0.19,0.52,0,0.065,0.02,0.06,14);for(let i=0;i<6;i++){const a=i*TAU/12-0.2;b.bar(0xf4cf6a,[s*(0.19+0.05*Math.cos(a)),0.515,0.05*Math.sin(a)],[s*(0.195+0.056*Math.cos(a)),0.47,0.056*Math.sin(a)],0.004)}
    b.box(INK,s*0.052,0.41,0.157,0.05,0.2,0.012,rot(-0.06,s*0.24,s*0.16));for(let i=0;i<3;i++)b.ball(GOLD,s*0.075,0.32-i*0.055,0.152,0.012,0.012,0.007,10);b.box(R,s*0.075,0.1,-0.075,0.12,0.24,0.03,rot(0.12,0,s*0.06))}
  b.box(0xf6f2e8,0,0.43,0.15,0.05,0.13,0.016);b.ball(RED,0,0.485,0.165,0.016);for(const s of [-1,1])b.cyl(RED,s*0.028,0.485,0.163,0.006,0.024,0.04,rot(0,0,s*Math.PI/2),8);
  b.cyl(INK,0,0.6,0,0.15,0.15,0.012,undefined,28);b.cyl(INK,0,0.7,0,0.095,0.105,0.2,undefined,26);b.cyl(RED,0,0.63,0,0.0975,0.098,0.04,undefined,26);
},true);
export function bandOrganModel(){
  const g=new THREE.Group(),dots=[];
  g.add(shape('pz-organ',b=>{
    b.box(0x7a1a22,0,0.45,0,2.3,0.9,0.72);b.box(GOLD,0,0.06,0,2.42,0.12,0.8);b.box(GOLD,0,0.92,0,2.42,0.07,0.8);b.box(CREAM,0,1.32,-0.1,2.1,0.76,0.42);b.box(GOLD,0,1.73,-0.06,2.36,0.08,0.6);
    for(const s of [-1,1]){b.cyl(CREAM,s*1.08,1.32,0.12,0.07,0.07,0.76,undefined,18);b.ball(GOLD,s*1.08,1.0,0.12,0.1,0.06,0.1,14);b.ball(GOLD,s*1.08,1.67,0.12,0.1,0.06,0.1,14);b.ball(0x7a1a22,s*0.82,1.86,-0.02,0.3,0.2,0.2,18);b.ball(GOLD,s*1.12,1.88,0,0.11,0.13,0.11,14);
      b.ring(GOLD,s*0.95,0.47,0.365,0.12,0.016);b.ring(GOLD,s*0.95,0.47,0.365,0.07,0.012);b.ball(GOLD,s*0.95,0.47,0.362,0.03)}
    for(let i=0;i<17;i++){const x=(i-8)*0.112,h=0.56-Math.abs(i-8)*0.035;b.cyl(i%2?0xd8b25a:0xf0d488,x,1.0+h/2,0.17,0.034,0.034,h,undefined,14);b.cyl(0x3a2408,x,1.05,0.203,0.016,0.016,0.03,rot(Math.PI/2,0,0),8);b.ball(0xf4e0a0,x,1.0+h,0.17,0.034,0.022,0.034,10)}
    b.ball(0x7a1a22,0,1.95,-0.05,0.5,0.32,0.2,22);for(let i=0;i<11;i++){const a=Math.PI*(0.08+i*0.084);b.ball(GOLD,Math.cos(a)*0.5,1.93+Math.sin(a)*0.33,0.08,0.045)}
    b.cyl(CREAM,-0.92,1.16,0.32,0.17,0.17,0.2,rot(Math.PI/2,0,0),26);b.cyl(RED,-0.92,1.16,0.32,0.175,0.175,0.04,rot(Math.PI/2,0,0),26);b.cyl(CREAM,0.92,1.16,0.32,0.12,0.12,0.14,rot(Math.PI/2,0,0),24);b.cyl(GOLD,0.92,1.16,0.32,0.125,0.125,0.03,rot(Math.PI/2,0,0),24);
  }));
  const sign=board(signArt(['BAND ORGAN'],{bg:RED,w:1024,h:200}),1.5,0.29);sign.position.set(0,0.47,0.371);g.add(sign);
  for(let i=0;i<=16;i++)dots.push([(i-8)*0.142,0.92,0.42]);for(let i=0;i<=10;i++){const a=Math.PI*(0.03+i*0.094);dots.push([Math.cos(a)*0.4,1.95+Math.sin(a)*0.25,0.15])}g.add(bulbs(dots,0.024));
  const man=pivot(g,0,1.02,0.42,shape('pz-bandmaster',b=>{b.cyl(BLUE,0,0.1,0,0.075,0.055,0.2,undefined,16);b.cyl(CREAM,0,0.02,0,0.08,0.08,0.04,undefined,16);b.ball(0xf0c4a0,0,0.26,0,0.052,0.06,0.052,14);b.cyl(RED,0,0.335,0,0.05,0.056,0.08,undefined,16);b.ball(GOLD,0,0.385,0,0.02);for(let i=0;i<3;i++)b.ball(GOLD,0,0.06+i*0.05,0.072-i*0.005,0.009);b.ball(INK,-0.018,0.268,0.047,0.007);b.ball(INK,0.018,0.268,0.047,0.007);b.box(INK,0,0.238,0.052,0.04,0.008,0.006)}));
  const arms=[-1,1].map(s=>pivot(man,s*0.066,0.19,0,shape('pz-bandarm'+s,b=>{b.limb(BLUE,[0,0,0],[s*0.03,-0.02,0.09],0.018);b.ball(0xffffff,s*0.034,-0.02,0.11,0.02);if(s>0)b.bar(0xf6f2e8,[s*0.034,-0.02,0.11],[s*0.034,0.07,0.2],0.004)})));
  const sticks=[-1,1].map(s=>pivot(g,s*0.92,1.42,0.42,shape('pz-stick'+s,b=>{b.bar(0xc9a878,[0,0,0],[0,-0.2,0.03],0.008);b.ball(CREAM,0,-0.21,0.03,0.024)})));
  g.userData.pose=(t,play=0)=>{const q=t*TAU/1.08;man.rotation.y=play*sway(q,0.45);arms[0].rotation.x=-play*(0.3+0.5*Math.sin(q*3));arms[1].rotation.x=-play*(0.3-0.5*Math.sin(q*3));sticks[0].rotation.x=play*Math.max(0,Math.sin(q))*0.7;sticks[1].rotation.x=play*Math.max(0,Math.sin(q*3+1))*0.6;g.position.y=play*bob(q*1.5,0.006)};
  return adaptPose(g,['play']);
}
const BUILD={candy,cushion:whoopeeModel,fish:fishBag,glow:necklace,pie:pieModel,balloon:()=>{const g=group(balloonModel(RED),shape('pz-string',b=>b.bar(0xe8e4da,[0,-0.13,0],[0.02,-0.4,0],0.003)));g.children[0].scale.setScalar(1.25);g.position.y=0.42;return group(g)},nose,buzzer,boater,popcorn:cornBag,bear:plushBearModel,mallet,dice,pig:()=>racingPigModel({color:0}),mirror:handMirrorModel,pass,organ:bandOrganModel,golden,tonic,moon:moonPieceModel,coat};
export const PRIZE_IDS=Object.keys(BUILD);
export const prizeModel=id=>BUILD[id]();
