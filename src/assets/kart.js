// The go-karts, whoever drives them, and what stands beside the course. A kart's nose points to -z, its wheels touch y=0; props stand at their base and face +z.
// Models only: the race is src/kart/race.js, the course is laid out in src/kart/world.js.
import * as THREE from 'three';
import {adaptPose,sway} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {glow,painted} from '../lib/materials.js';
import {pivot} from './siege-kit.js';
import {shape,lone,rot,bulbs,signArt,canvasArt,board,RED,CREAM,GOLD,BLUE,GREEN,PURPLE,PINK,WOOD,DARK,STEEL} from './carnival-kit.js';
import {INKS,PAINTS,SIZE,normalizeLook} from '../kart/look.js';
import {itemModel,wearModel} from './kart-wear.js';

const W=0xffffff,TIRE=0x1d1c20,coat=()=>painted({roughness:0.36,metalness:0.12,unique:true}),flat=()=>rot(Math.PI/2,0,0);
/** The emblem as a texture with hard pixels; set(art) repaints it. */
export function emblemTexture(art=''){
  const px=new Uint8Array(SIZE*SIZE*4),t=new THREE.DataTexture(px,SIZE,SIZE);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=t.minFilter=THREE.NearestFilter;t.flipY=false;
  const set=a=>{for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const c=INKS[parseInt(a[y*SIZE+x],16)||0],o=((SIZE-1-y)*SIZE+x)*4;px[o+3]=c===null?0:255;if(c!==null){px[o]=c>>16;px[o+1]=c>>8&255;px[o+2]=c&255}}t.needsUpdate=true};if(art)set(art);return {tex:t,set};
}
/** A license plate, w wide, facing +z: set(text) letters it. */
function licensePlate(w=0.38){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*0.46),painted({color:0xf6f0dc,vertexColors:false,roughness:0.5,unique:true}));if(typeof document==='undefined')return {m,set(){}};
  let was=null;const art=canvasArt(256,118,()=>{});m.material.map=art.tex;m.material.color.setHex(0xffffff);
  return {m,set(text){if(text===was)return;was=text;art.redraw(g=>{g.fillStyle='#1f3f8a';g.fillRect(0,0,256,118);g.fillStyle='#f8f2de';g.fillRect(6,6,244,106);g.fillStyle='#c8282e';g.fillRect(6,6,244,22);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff6e0';g.font='700 15px Arial, sans-serif';g.fillText('THE CARNIVAL CUP',128,18);g.fillStyle='#16285e';g.font='900 70px "Arial Black", Impact, sans-serif';[...text].forEach((c,i)=>g.fillText(c,34+i*47,74,44))})}};
}
/** A kart. userData.paint(look) colors it; pose(t,{steer,roll,slide,boost}): roll is how far the wheels have turned, boost 0..1 the flames. */
export function kartModel(look){
  const g=new THREE.Group(),chassis=new THREE.Group(),body=coat(),trim=coat(),em=emblemTexture();g.add(chassis);
  const part=(key,m,paint)=>{const q=shape('kart-'+key,paint,true);q.material=m;chassis.add(q);return q};
  part('body',body,b=>{b.ball(W,0,0.33,-0.66,0.36,0.17,0.46,18);b.box(W,0,0.3,-0.35,0.62,0.18,0.6);for(const s of [-1,1]){b.box(W,s*0.55,0.36,0.1,0.26,0.42,0.86);b.ball(W,s*0.55,0.36,-0.33,0.13,0.21,0.16,12);b.ball(W,s*0.55,0.36,0.53,0.13,0.21,0.12,12)}b.box(W,0,0.42,0.63,0.7,0.3,0.36);b.ball(W,0,0.56,0.62,0.34,0.1,0.18,14);b.box(W,0,0.98,0.86,1.16,0.045,0.3,rot(-0.14,0,0))});
  part('trim',trim,b=>{b.limb(W,[-0.5,0.2,-1.0],[0.5,0.2,-1.0],0.055);for(const s of [-1,1]){b.limb(W,[s*0.5,0.2,-1.0],[s*0.58,0.2,-0.62],0.045);b.box(W,s*0.55,0.585,0.1,0.28,0.035,0.9);b.box(W,s*0.55,0.135,0.1,0.28,0.035,0.9);b.box(W,s*0.58,0.98,0.86,0.04,0.2,0.36)}b.box(W,0,0.5,-0.66,0.13,0.012,0.62,rot(0.06,0,0));b.limb(W,[-0.5,0.3,0.95],[0.5,0.3,0.95],0.05)});
  chassis.add(shape('kart-dark',b=>{b.box(DARK,0,0.15,0,0.92,0.07,1.7);b.box(0x24222a,0,0.36,0.22,0.44,0.12,0.42);b.box(0x24222a,0,0.6,0.45,0.46,0.5,0.1,rot(0.18,0,0));for(const s of [-1,1]){b.bar(0x24222a,[s*0.3,0.56,0.76],[s*0.3,0.97,0.86],0.025,8);b.bar(STEEL,[s*0.2,0.34,0.8],[s*0.26,0.44,1.04],0.055,10);b.cyl(0x100c0c,s*0.262,0.445,1.045,0.04,0.04,0.012,rot(1.18,0,0),10);b.bar(STEEL,[s*0.4,0.22,-0.6],[s*0.64,0.22,-0.6],0.03,8);b.bar(STEEL,[s*0.4,0.26,0.62],[s*0.66,0.26,0.62],0.035,8);b.ball(0xfff2c0,s*0.2,0.42,-0.98,0.055,0.045,0.03,10)}b.box(STEEL,0,0.62,0.68,0.34,0.14,0.2);for(let i=0;i<4;i++)b.box(0x6a727c,0,0.66+i*0.03,0.68,0.38,0.012,0.24);b.bar(0x24222a,[0,0.3,-0.32],[0,0.62,-0.13],0.02)}));
  const wheelShape=(r,w)=>shape('kart-wheel'+r,b=>{const q=rot(0,0,Math.PI/2);b.cyl(TIRE,0,0,0,r,r,w,q,20);for(const s of [-1,1]){b.ring(TIRE,s*w*0.42,0,0,r*0.9,r*0.12,rot(0,Math.PI/2,0));b.cyl(0xd8dde4,s*(w/2+0.004),0,0,r*0.56,r*0.56,0.02,q,14);b.ball(GOLD,s*(w/2+0.015),0,0,0.03);for(let i=0;i<5;i++)b.box(0x6a727c,s*(w/2+0.012),Math.sin(i*TAU/5)*r*0.32,Math.cos(i*TAU/5)*r*0.32,0.014,0.03,r*0.5,rot(-i*TAU/5,0,0))}for(let i=0;i<12;i++)b.box(0x2c2a30,0,Math.sin(i*TAU/12)*r,Math.cos(i*TAU/12)*r,w*0.98,0.02,0.035,rot(-i*TAU/12+Math.PI/2,0,0))});
  const wheels=[[-0.68,0.21,-0.6,0.21,0.2],[0.68,0.21,-0.6,0.21,0.2],[-0.7,0.25,0.62,0.25,0.27],[0.7,0.25,0.62,0.25,0.27]].map(([x,y,z,r,w])=>{const p=pivot(g,x,y,z),m=wheelShape(r,w);p.add(m);return {p,m,r}});
  const helm=pivot(chassis,0,0.66,-0.11,shape('kart-helm',b=>{b.ring(DARK,0,0,0,0.13,0.021);b.bar(DARK,[-0.12,0,0],[0.12,0,0],0.014);b.bar(DARK,[0,-0.12,0],[0,0,0],0.014)}));helm.rotation.x=-0.85;
  for(const s of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(0.4,0.4),new THREE.MeshStandardMaterial({map:em.tex,transparent:true,alphaTest:0.5,roughness:0.5}));m.position.set(s*0.686,0.36,0.1);m.rotation.y=s*Math.PI/2;chassis.add(m)}
  const plates=[licensePlate(),licensePlate(0.34)];plates[0].m.position.set(0,0.45,0.985);plates[1].m.position.set(0,0.2,-1.068);plates[1].m.rotation.y=Math.PI;chassis.add(plates[0].m,plates[1].m);
  // what the kart wears (src/kart/shop.js): something on the nose, something on the wing, four rims
  const worn={nose:null,tail:null,wheel:null},wearing={go:0,boost:0,steer:0};
  function wear(on={}){
    for(const slot of ['nose','tail','wheel']){
      const id=on[slot]||'';if((worn[slot]?.id||'')===id)continue;for(const m of worn[slot]?.all||[])m.removeFromParent();worn[slot]=null;if(!id)continue;
      const all=[];if(slot==='wheel')wheels.forEach((w,i)=>{const m=wearModel(id),s=i%2?1:-1;m.scale.setScalar(w.r*0.8);m.rotation.y=s<0?Math.PI:0;m.position.x=s*(i<2?0.108:0.143);w.m.add(m);all.push(m)});
      else{const m=wearModel(id);if(slot==='nose')m.position.set(0,0.475,-0.72);else{m.position.set(0,1.0,0.88);if(id==='balloons')m.scale.setScalar(0.72)}chassis.add(m);all.push(m)}
      worn[slot]={id,all};
    }
  }
  const fire=[-1,1].map(s=>{const m=new THREE.Mesh(new THREE.ConeGeometry(0.075,0.62,8).rotateX(Math.PI/2).translate(0,0,0.31),glow({color:new THREE.Color(1.2,2.2,3.4),transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending,unique:true}));m.position.set(s*0.262,0.45,1.06);m.rotation.x=-0.3;m.visible=false;chassis.add(m);return m});
  Object.assign(g.userData,{chassis,seat:[0,0.42,0.2],fire,paint(q){const l=normalizeLook(q);body.color.setHex(PAINTS[l.body]);trim.color.setHex(PAINTS[l.trim]);em.set(l.emblem);for(const p of plates)p.set(l.plate);wear(l.on);return l},wear});
  g.userData.pose=(t,steer=0,roll=0,slide=0,boost=0,go=0)=>{for(const k in worn)if(worn[k])for(const m of worn[k].all)m.userData.pose?.(t,Object.assign(wearing,{go,boost:boost>0.02?1:0,steer}));wheels.forEach((w,i)=>{w.m.rotation.x=-roll/w.r;w.p.rotation.y=i<2?-steer*0.42+slide*0.7:0});helm.rotation.z=-steer*1.5;chassis.rotation.z=slide*-0.13+steer*0.025;chassis.position.y=sway(t*31,0.004);fire.forEach((f,i)=>{f.visible=boost>0.02;const k=boost*(0.8+0.3*Math.sin(t*61+i*2));f.scale.set(k+0.3,k+0.3,Math.max(0.01,k*1.5))})};
  g.userData.paint(look);return adaptPose(g,['steer','roll','slide','boost','go']);
}
/** An open racing helmet for a head of radius 0.1 at the origin, facing -z, goggles pushed up. The face stays in view. */
export function openHelmetModel(color=RED){
  const g=new THREE.Group(),m=shape('openlid',b=>{b.ball(W,0,0.03,0.014,0.121,0.112,0.122,22);b.box(W,0,0.052,-0.113,0.15,0.014,0.05,rot(0.2,0,0));for(const s of [-1,1])b.ball(W,s*0.105,-0.02,0.012,0.026,0.045,0.05,12)},true);m.material=painted({color,roughness:0.34,metalness:0.12,unique:true});g.add(m);
  g.add(shape('openlidtrim',b=>{b.ring(CREAM,0,0.03,0.014,0.115,0.0125,rot(0,Math.PI/2,0),Math.PI);for(const s of [-1,1]){b.ring(DARK,s*0.036,0.092,-0.088,0.027,0.009,rot(-0.75,0,0));b.ball(0x7ab8e0,s*0.036,0.093,-0.09,0.023,0.02,0.012,10);b.bar(DARK,[s*0.1,-0.05,-0.01],[s*0.045,-0.085,-0.055],0.005)}b.ring(DARK,0,0.07,0.014,0.121,0.007,flat())},true));return g;
}
/** One of the carnival's own to sit in a kart (players are their own avatars: src/kart/driver.js). userData.paint({suit,helmet}): helmet colors the hat;
 *  pose(t,{steer,lean,cheer,back}): back looks over a shoulder. */
export function kartDriverModel({face='barker',look}={}){
  const g=new THREE.Group(),suit=coat(),lid=coat(),top=new THREE.Group(),head=new THREE.Group();g.add(top);top.position.y=0.02;head.position.set(0,0.62,0.02);top.add(head);
  const use=(root,key,m,paint)=>{const q=shape('driver-'+key,paint);if(m)q.material=m;root.add(q);return q},big=face==='strong';
  use(g,'legs',suit,b=>{for(const s of [-1,1]){b.limb(W,[s*0.1,0.05,0],[s*0.16,0.14,-0.36],0.075);b.limb(W,[s*0.16,0.14,-0.36],[s*0.17,-0.06,-0.66],0.062)}});
  const trunk=use(top,'trunk'+big,suit,b=>{b.ball(W,0,0.2,0.02,big?0.25:0.185,0.27,0.15,16);b.ball(W,0,0.4,0.02,big?0.27:0.19,0.1,0.12,14)});
  const belts=use(top,'belts',null,b=>{for(const s of [-1,1])b.limb(DARK,[s*0.1,0.42,-0.1],[s*0.05,0.08,-0.16],0.016);b.box(CREAM,0,0.3,-0.138,0.1,0.08,0.03)});
  // arms reach for the wheel; both go up when there is something to cheer about
  const arms=[-1,1].map(s=>{const a=pivot(top,s*(big?0.24:0.18),0.4,0,(()=>{const m=shape('driver-arm'+big,b=>{b.limb(W,[0,0,0],[0,-0.13,-0.17],big?0.075:0.052);b.limb(W,[0,-0.13,-0.17],[0,-0.08,-0.33],0.045)});m.material=suit;return m})());a.add(shape('driver-glove',b=>b.ball(0x2a2630,0,-0.075,-0.36,0.05)));a.rotation.y=s*0.15;return a});
  if(face==='pig'){use(head,'pig',null,b=>{b.ball(0xf0a0a8,0,0,0,0.18,0.17,0.18,18);b.cyl(0xe07f8c,0,-0.03,-0.18,0.075,0.07,0.07,flat(),16);for(const s of [-1,1]){b.ball(0x7a3040,s*0.025,-0.03,-0.218,0.013,0.018,0.008,8);b.ball(0x1a1014,s*0.07,0.045,-0.155,0.018,0.022,0.012,8);b.cyl(0xe88f9a,s*0.12,0.16,-0.02,0.06,0.005,0.11,rot(-0.5,0,-s*0.5),8)}});use(head,'piglid',lid,b=>{b.ball(W,0,0.06,0.04,0.186,0.15,0.17,18)});use(head,'goggles',null,b=>{for(const s of [-1,1])b.ring(DARK,s*0.07,0.16,-0.1,0.045,0.014,rot(-0.6,0,0))})}
  else if(face==='clown'){use(head,'clown',null,b=>{b.ball(0xf8f0e8,0,0,0,0.155,0.18,0.16,18);b.ball(RED,0,0,-0.165,0.045);b.ball(RED,0,-0.075,-0.12,0.085,0.03,0.05,12);b.ball(0xf8f0e8,0,-0.068,-0.142,0.06,0.012,0.035,10);for(const s of [-1,1]){b.ball(0x2f7ae0,s*0.058,0.055,-0.13,0.028,0.045,0.02,10);b.ball(0x14101a,s*0.058,0.05,-0.146,0.014,0.02,0.01,8);for(let i=0;i<5;i++)b.ball(0xff7a1c,s*(0.16+0.03*(i%2)),0.09-i*0.05,0.03+0.03*(i%3),0.066,0.066,0.066,9)}});use(head,'clownhat',lid,b=>b.cyl(W,0.03,0.26,0.02,0.09,0.01,0.2,rot(0,0,-0.2),16))}
  else if(face==='duck'){use(head,'duck',null,b=>{b.ball(0xffd42a,0,0.01,0,0.17,0.17,0.17,18);b.ball(0xff8a1c,0,-0.03,-0.2,0.075,0.022,0.09,14);b.ball(0xe8701c,0,-0.055,-0.18,0.06,0.016,0.07,12);for(const s of [-1,1]){b.ball(W,s*0.07,0.06,-0.135,0.036,0.042,0.02,10);b.ball(0x14101a,s*0.07,0.06,-0.152,0.018,0.022,0.01,8)}});use(head,'ducklid',lid,b=>{b.cyl(W,0,0.21,0.01,0.12,0.115,0.16,undefined,20);b.cyl(W,0,0.135,0.01,0.19,0.19,0.015,undefined,22)})}
  else if(face==='strong'){use(head,'strong',null,b=>{b.ball(0xe0a880,0,0.01,0,0.15,0.17,0.155,18);b.ball(0xe0a880,0,-0.1,0,0.12,0.08,0.12,12);for(const s of [-1,1]){b.limb(0x1c1210,[s*0.01,-0.045,-0.155],[s*0.1,-0.05,-0.13],0.022);b.limb(0x1c1210,[s*0.1,-0.05,-0.13],[s*0.135,-0.01,-0.11],0.012);b.ball(0x14101a,s*0.055,0.045,-0.14,0.016,0.018,0.01,8);b.limb(0x1c1210,[s*0.025,0.085,-0.15],[s*0.085,0.095,-0.13],0.011);b.ball(0xe0a880,s*0.155,0.01,0,0.022,0.04,0.03,8)}})}
  else if(face==='seer'){use(head,'seer',null,b=>{b.ball(0xc89070,0,-0.01,0,0.135,0.165,0.14,18);b.ball(0x2a1420,0,-0.05,0.05,0.17,0.2,0.13,14);for(const s of [-1,1]){b.ball(0x14101a,s*0.05,0.02,-0.128,0.022,0.012,0.01,8);b.ring(GOLD,s*0.145,-0.09,-0.01,0.032,0.007)}b.ball(0xa82040,0,-0.075,-0.125,0.035,0.012,0.015,10)});use(head,'turban',lid,b=>{b.ball(W,0,0.12,0.01,0.175,0.09,0.175,18);b.ball(W,0,0.19,0.02,0.12,0.07,0.12,14)});use(head,'gem',null,b=>{b.ball(GOLD,0,0.13,-0.165,0.035,0.045,0.02,10);b.ball(0x35e0c8,0,0.13,-0.18,0.02,0.03,0.014,8)})}
  else if(face==='mole'){use(head,'mole',null,b=>{b.ball(0x6a4a3a,0,0,0,0.16,0.17,0.17,18);b.ball(0x8a6452,0,-0.045,-0.13,0.08,0.06,0.08,12);b.ball(PINK,0,-0.03,-0.21,0.032);b.box(W,0,-0.095,-0.185,0.05,0.045,0.01);for(const s of [-1,1]){b.ring(DARK,s*0.062,0.045,-0.15,0.045,0.012);b.ball(0xd8ecff,s*0.062,0.045,-0.148,0.04,0.04,0.012,10)}});use(head,'hardhat',lid,b=>{b.ball(W,0,0.09,0.01,0.19,0.13,0.2,18);b.cyl(W,0,0.075,-0.02,0.215,0.215,0.018,undefined,22)});use(head,'miner',null,b=>b.cyl(0xfff2c0,0,0.17,-0.17,0.04,0.045,0.05,flat(),12))}
  else{use(head,'barker',null,b=>{b.ball(0xd9a074,0,0,0,0.14,0.165,0.145,18);b.ball(0x5a3420,0,0.07,0.03,0.148,0.12,0.14,14);for(const s of [-1,1]){b.ball(0x14101a,s*0.052,0.025,-0.132,0.015,0.018,0.01,8);b.limb(0x5a3420,[s*0.008,-0.045,-0.148],[s*0.06,-0.04,-0.135],0.013)}b.ball(0xa84a3c,0,-0.09,-0.125,0.022,0.018,0.014,8)});use(head,'boater',lid,b=>{b.cyl(W,0,0.18,0.01,0.125,0.125,0.09,undefined,20);b.cyl(W,0,0.135,0.01,0.215,0.215,0.018,undefined,24)});use(head,'band',null,b=>b.cyl(RED,0,0.16,0.01,0.128,0.128,0.035,undefined,20))}
  g.userData.own=on=>{head.visible=trunk.visible=belts.visible=!on};   // from inside: only arms and legs
  g.userData.paint=q=>{suit.color.setHex(PAINTS[q.suit]??W);lid.color.setHex(PAINTS[q.helmet]??W)};
  g.userData.pose=(t,steer=0,lean=0,cheer=0,back=0)=>{top.rotation.z=-lean*0.24-steer*0.06;top.rotation.x=-0.05;head.rotation.y=-steer*0.42+back*2.2;head.rotation.z=lean*0.16;head.rotation.x=sway(t*9,0.02);arms.forEach((a,i)=>{const s=i?1:-1,up=cheer>0?2.3+0.25*Math.sin(t*11+i*2):0;a.rotation.x=up?up:s*steer*0.24;a.rotation.y=s*(up?-0.25:0.15)})};
  if(look)g.userData.paint(look);else g.userData.paint({suit:6,helmet:10});return adaptPose(g,['steer','lean','cheer','back']);
}

// ---- beside the road ----------------------------------------------------------------------------------------------------------------------
/** The start: two striped towers, a checkered banner over the road w wide, and five lamps. userData.lamps(n): how many are lit red; 6 is green. */
export function startGantryModel({w=13.6}={}){
  const g=new THREE.Group(),H=6.2;g.add(lone(b=>{for(const s of [-1,1]){for(let i=0;i<13;i++)b.cyl(i%2?CREAM:RED,s*w/2,0.27+i*0.54,0,0.62,0.62,0.54,undefined,22);b.cyl(GOLD,s*w/2,7.1,0,0.74,0.74,0.16,undefined,22);b.cyl(BLUE,s*w/2,7.9,0,0.76,0.02,1.5,undefined,22);b.ball(GOLD,s*w/2,8.7,0,0.14)}
    b.box(DARK,0,H,0,w-1,1.5,0.26);const n=26;for(let k=0;k<2;k++)for(let i=0;i<n;i++)b.box((i+k)%2?0x16141a:W,-w/2+0.6+(i+0.5)*(w-1.2)/n,H-0.98-k*0.42,0,(w-1.2)/n,0.42,0.12);b.box(0x16141a,0,H-1.95,0.2,3.4,0.62,0.3)}));
  if(typeof document!=='undefined')for(const s of [1,-1]){const m=board(signArt('THE CARNIVAL CUP',{bg:RED,w:1400,h:190}),w-1.4,1.3);m.position.set(0,H,s*0.14);if(s<0)m.rotation.y=Math.PI;g.add(m)}
  const L=Array.from({length:5},(_,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.2,14,10),glow({color:0x3a1010,unique:true}));m.position.set(-1.28+i*0.64,H-1.95,0.36);g.add(m);return m}),on=new THREE.Color(3.4,0.25,0.15),go=new THREE.Color(0.3,3.2,0.6),off=new THREE.Color(0x3a1010);
  g.userData.lamps=n=>L.forEach((m,i)=>m.material.color.copy(n===6?go:i<n?on:off));g.add(bulbs(Array.from({length:44},(_,i)=>[-w/2+0.7+i*(w-1.4)/43,H+0.86,0.14]),0.075));return g;
}
/** A clown's face as big as a house, the road running into its mouth. Opening 12.4 wide, 5 high. pose(t): his eyes wander. */
export function clownTunnelModel({len=16}={}){
  const g=new THREE.Group(),R=6.2,WH=0xf8f0e6;
  g.add(lone(b=>{
    // the mouth: lips all round it, teeth along the top, then a striped throat
    b.ring(0xd8262c,0,0.2,0,R+0.5,0.75,undefined,Math.PI);b.ring(0xa81a20,0,0.2,0.25,R+0.05,0.3,undefined,Math.PI);for(let i=0;i<9;i++){const a=(i+0.5)/9*Math.PI;if(Math.sin(a)<0.45)continue;b.box(W,Math.cos(a)*(R-0.55),0.2+Math.sin(a)*(R-0.55),0.15,1.1,1.0,0.3,rot(0,0,a-Math.PI/2))}
    for(let i=0;i<14;i++){const z=-0.4-(i+0.5)*len/14;b.add(new THREE.TorusGeometry(R+0.25,0.42,5,20,Math.PI),i%2?0xf0508a:0xffb0c8,0,0,z);b.add(new THREE.CylinderGeometry(R+0.62,R+0.62,len/14+0.02,20,1,true,-Math.PI/2,Math.PI).rotateX(Math.PI/2).rotateZ(Math.PI),i%2?0xb03060:0xd06a90,0,0,z)}
    // the face over it
    b.ball(WH,0,9.6,-2.4,8.4,6.4,2.5,26);for(const s of [-1,1]){b.ball(WH,s*7.6,2.6,-1.8,2.5,4.6,1.9,18);b.ball(0xff6a7a,s*6.2,7.0,-0.5,1.6,1.4,0.9,16);b.ball(0x2f7ae0,s*2.9,11.2,-0.45,1.5,2.5,0.7,18);b.ball(W,s*2.9,11.0,-0.2,1.15,1.6,0.7,18);b.limb(0x1c1210,[s*1.6,14.1,-0.5],[s*4.4,14.5,-0.8],0.24);for(let i=0;i<11;i++){const a=i/10*1.9-0.35;b.ball([0xff7a1c,0xff9a2c,0xe8601a][i%3],s*(8.0+1.7*Math.sin(a*1.6)),6.4+i*0.95,-2.6-(i%3)*0.8,1.75,1.65,1.75,10)}}
    b.ball(0xe02028,0,8.3,0.6,1.75,1.65,1.6,22);b.ball(0xff8a90,-0.5,9.0,1.9,0.35,0.3,0.2,10);
    b.cyl(0x2a2a34,2.2,16.0,-2.4,3.0,2.8,0.35,rot(0,0,-0.18),24);b.cyl(0x2a2a34,2.5,17.7,-2.4,2.0,1.9,3.2,rot(0,0,-0.18),24);b.cyl(RED,2.36,16.7,-2.4,2.05,2.02,0.7,rot(0,0,-0.18),24);for(let i=0;i<6;i++)b.ball(0xffd42a,3.9+Math.sin(i)*0.4,17.6+Math.cos(i*1.05)*0.5,-0.5,0.36,0.36,0.2,8);
  },true));
  const eyes=[-1,1].map(s=>pivot(g,s*2.9,10.8,0.42,shape('clowneye',b=>{b.ball(0x14101a,0,0,0,0.5,0.62,0.12,16);b.ball(W,0.14,0.2,0.1,0.14,0.16,0.05,8)})));
  g.add(bulbs(Array.from({length:30},(_,i)=>{const a=(i+0.5)/30*Math.PI;return [Math.cos(a)*(R+1.35),0.2+Math.sin(a)*(R+1.35),0.5]}),0.13));
  g.userData.pose=t=>eyes.forEach((e,i)=>{e.position.x=(i?2.9:-2.9)+Math.sin(t*0.7)*0.42;e.position.y=10.8+Math.sin(t*0.43)*0.4});return adaptPose(g,[]);
}
/** A big top to drive through: a round striped roof on poles, open at both ends. */
export function driveTentModel({r=15,h=6.4}={}){
  const g=new THREE.Group(),N=24;g.add(lone(b=>{for(let i=0;i<N;i++){const a=(i+0.5)/N*TAU,c=i%2?PURPLE:GOLD,cone=new THREE.CylinderGeometry(0.5,r+0.7,h*0.95,2,1,true,i/N*TAU,TAU/N);b.add(cone,c,0,h*1.47,0);const under=new THREE.CylinderGeometry(0.4,r+0.5,h*0.9,2,1,true,i/N*TAU,TAU/N);under.index&&under.index.array.reverse();b.add(under,i%2?0x4a2a70:0xb08020,0,h*1.42,0);
      const x=Math.sin(a)*r,z=Math.cos(a)*r;if(Math.abs(x)>8.8)b.bar(CREAM,[x,0,z],[x,h+0.1,z],0.13,8);b.box(c,x*1.03,h+0.12,z*1.03,TAU*r/N+0.1,0.75,0.07,rot(0,a,0));if(Math.abs(x)>8.8)b.box(c,x,h/2,z,TAU*r/N+0.05,h,0.08,rot(0,a,0))}
    b.bar(CREAM,[0,h*1.9,0],[0,h*2.5,0],0.13);b.ball(GOLD,0,h*2.52,0,0.3);b.box(RED,1.2,h*2.4,0,2.4,1.1,0.05)}));
  g.add(bulbs(Array.from({length:52},(_,i)=>[Math.sin(i*TAU/52)*(r+0.3),h-0.32,Math.cos(i*TAU/52)*(r+0.3)]),0.11));return g;
}
export const lollipopModel=(i=0)=>shape('lolly'+i%5,b=>{const c=[[0xf04a7a,W],[0x35b8d8,W],[0xffb020,0xf04a30],[0x7ad03a,W],[0xa05ae0,0xffd0f0]][i%5];b.bar(CREAM,[0,0,0],[0,5.2,0],0.13,8);b.cyl(c[0],0,6.6,0,1.7,1.7,0.42,flat(),30);for(let k=0;k<26;k++){const a=k*0.52,r=0.12+k*0.06;for(const s of [-1,1])b.ball(c[1],Math.cos(a)*r,6.6+Math.sin(a)*r,s*0.2,0.17,0.17,0.06,7)}b.box(c[0],0.45,4.9,0,0.9,0.34,0.06,rot(0,0,0.4));b.box(c[0],-0.45,4.9,0,0.9,0.34,0.06,rot(0,0,-0.4))},true);
export const candyCaneModel=()=>shape('candycane',b=>{const n=11;for(let i=0;i<n;i++)b.cyl(i%2?RED:W,0,0.22+i*0.44,0,0.24,0.24,0.45,undefined,14);for(let i=0;i<8;i++){const a=i/8*Math.PI;b.add(new THREE.TorusGeometry(0.8,0.24,10,6,Math.PI/8+0.02),i%2?RED:W,0.8,4.84,0,rot(0,0,Math.PI-a-Math.PI/8))}},true);
/** A teacup on its saucer, big enough to sit in. pose(t): it turns. */
export function bigTeacupModel({c=0}={}){const g=new THREE.Group(),turn=new THREE.Group(),k=[PINK,0x7fc8e8,0xffd878,0xb8a0e8][c%4];g.add(turn);turn.add(shape('bigcup'+c%4,b=>{b.cyl(CREAM,0,0.12,0,2.3,2.5,0.2,undefined,30);b.ring(GOLD,0,0.23,0,2.4,0.07,flat());b.cyl(k,0,1.1,0,1.0,1.8,1.8,undefined,30);b.ring(GOLD,0,2.0,0,1.8,0.08,flat());b.cyl(0x7a4020,0,1.9,0,1.66,1.7,0.06,undefined,26);b.ring(k,2.05,1.15,0,0.55,0.16);for(let i=0;i<8;i++){const a=i*TAU/8;b.ball(W,Math.sin(a)*1.5,1.2,Math.cos(a)*1.5,0.26,0.26,0.12,10)}},true));g.userData.pose=t=>{turn.rotation.y=t*0.6+c};return adaptPose(g,[])}
/** A box of popcorn as tall as a tree, spilling. */
export const bigPopcornModel=()=>shape('bigpop',b=>{const h=7;for(const [q,x,z] of [[0,0,1],[Math.PI/2,1,0],[Math.PI,0,-1],[-Math.PI/2,-1,0]])for(let i=0;i<7;i++){const u=(i-3)/3.5*2.3,c=Math.cos(q),s=Math.sin(q);b.box(i%2?RED:CREAM,x*2.45+u*c,h/2,z*2.45-u*s,0.68,h,0.12,rot(-z*0.09,q,x*0.09,))}for(let i=0;i<70;i++){const a=i*2.4,r=2.5*Math.sqrt((i%23)/23),y=h+0.2+(1-r/2.6)*1.9*((i%3)/2);b.ball([0xfff4d0,0xffe8a0,0xfffae8][i%3],Math.cos(a)*r,y,Math.sin(a)*r,0.52,0.46,0.5,8)}for(let i=0;i<16;i++){const a=i*2.1,r=3.6+(i%5)*0.7;b.ball([0xfff4d0,0xffe8a0][i%2],Math.cos(a)*r,0.35,Math.sin(a)*r,0.48,0.42,0.46,8)}});
/** A jack-in-the-box. pose(t): he springs up now and then. */
export function jackBoxModel({at=0}={}){const g=new THREE.Group();g.add(shape('jackbox',b=>{for(let i=0;i<4;i++){const a=i*Math.PI/2;b.box([RED,BLUE,RED,BLUE][i],Math.sin(a)*1.7,1.7,Math.cos(a)*1.7,3.4,3.4,0.14,rot(0,a,0));b.ball(GOLD,Math.sin(a)*1.8,1.7,Math.cos(a)*1.8,i%2?0.08:0.7,0.7,i%2?0.7:0.08,16)}for(const x of [-1,1])for(const z of [-1,1])b.box(GOLD,x*1.72,1.7,z*1.72,0.26,3.5,0.26);b.box(GOLD,0,4.6,-2.4,3.5,0.14,3.3,rot(-1.1,0,0));b.bar(STEEL,[1.75,1.5,0],[2.5,1.5,0],0.07);b.bar(STEEL,[2.5,1.5,0],[2.5,2.2,0],0.07);b.ball(RED,2.5,2.3,0,0.16)}));
  const spring=pivot(g,0,3,0,shape('jackspring',b=>{for(let i=0;i<8;i++)b.ring(0xc8d0d8,0,i*0.5,0,0.6,0.07,flat())})),jack=pivot(g,0,3,0,shape('jack',b=>{b.ball(GREEN,0,0.7,0,0.95,1.0,0.7,16);b.ball(0xf8f0e6,0,2.2,0,0.8,0.88,0.8,18);b.ball(RED,0,2.15,0.8,0.24);b.ball(RED,0,1.75,0.62,0.4,0.12,0.2,12);for(const s of [-1,1]){b.ball(0x14101a,s*0.28,2.45,0.7,0.1,0.15,0.06,8);b.limb(GREEN,[s*0.8,1.0,0],[s*1.8,1.6,0.3],0.2);b.ball(W,s*1.95,1.7,0.35,0.28);b.limb(s>0?RED:BLUE,[s*0.4,2.9,0],[s*1.2,3.5,0],0.24);b.ball(GOLD,s*1.35,3.4,0,0.2)}}));
  g.userData.pose=t=>{const u=(t*0.16+at)%1,k=u<0.08?u/0.08:u<0.62?1+0.12*Math.sin((u-0.08)*60)*Math.exp(-(u-0.08)*14):Math.max(0,1-(u-0.62)*4);spring.scale.y=0.1+k;jack.position.y=1.2+k*4;jack.rotation.z=Math.sin(t*3)*0.12*k;jack.rotation.y=Math.sin(t*0.7)*0.3};return adaptPose(g,[])}
/** A hot-air balloon, its basket at the origin. pose(t): it drifts a little. */
export function hotAirBalloonModel({c=0}={}){const g=new THREE.Group(),m=new THREE.Group(),P=[[RED,CREAM],[BLUE,GOLD],[GREEN,CREAM],[PURPLE,PINK]][c%4];g.add(m);m.add(shape('hotair'+c%4,b=>{const n=12;for(let i=0;i<n;i++){b.add(new THREE.SphereGeometry(5,3,14,i/n*TAU,TAU/n+0.01,0,Math.PI*0.78),P[i%2],0,10.4,0)}b.cyl(P[0],0,6.1,0,1.5,3.15,1.2,undefined,20);b.box(0xa8743c,0,0.7,0,1.7,1.3,1.7);b.box(0x7a5028,0,1.4,0,1.85,0.16,1.85);for(const x of [-1,1])for(const z of [-1,1])b.bar(0xd8c8a0,[x*0.8,1.4,z*0.8],[x*1.1,5.6,z*1.1],0.04,4)}));g.userData.pose=t=>{m.position.set(Math.sin(t*0.13+c*2)*3,Math.sin(t*0.21+c)*1.6,Math.cos(t*0.11+c)*3);m.rotation.y=t*0.05+c};return adaptPose(g,[])}
/** A rubber duck, enormous, afloat with the water at y=0. pose(t): it bobs. */
export function giantDuckModel({at=0}={}){const g=new THREE.Group(),m=shape('giantduck',b=>{b.ball(0xffd42a,0,1.6,0,2.6,1.7,3.2,24);b.ball(0xffd42a,0,2.6,2.6,1.0,1.0,1.0,12);b.ball(0xffd42a,0,4.3,-1.4,1.75,1.7,1.75,22);b.ball(0xff8a1c,0,4.0,-3.2,0.8,0.24,0.9,16);b.ball(0xe8701c,0,3.75,-3.0,0.65,0.17,0.7,12);for(const s of [-1,1]){b.ball(W,s*0.75,4.9,-2.75,0.4,0.46,0.22,12);b.ball(0x14101a,s*0.78,4.9,-2.95,0.2,0.26,0.1,10);b.ball(0xf5c41c,s*2.4,2.0,0.4,0.55,1.0,1.7,14)}},true);g.add(m);g.userData.pose=t=>{m.position.y=Math.sin(t*1.1+at)*0.12;m.rotation.y=Math.sin(t*0.23+at)*0.5;m.rotation.z=Math.sin(t*0.9+at)*0.05};return adaptPose(g,[])}
/** Three arrows on a board, pointing right (+x), or left with dir -1. */
export const chevronModel=(dir=1)=>shape('chevron'+dir,b=>{for(const s of [-1,1])b.bar(DARK,[s*1.6,0,-0.08],[s*1.6,1.3,-0.08],0.07,6);b.box(RED,0,1.55,-0.04,4.6,1.25,0.08);for(let i=0;i<3;i++)for(const s of [-1,1])b.box(W,dir*(-1.4+i*1.4),1.55+s*0.24,0.02,0.28,0.68,0.03,rot(0,0,s*dir*0.72))});
/** A balloon arch over the road, w across. */
export function balloonArchModel({w=14,h=7.6}={}){const n=46;return lone(b=>{const C=[RED,GOLD,BLUE,GREEN,PINK,PURPLE,W];for(let i=0;i<=n;i++){const a=i/n*Math.PI,x=-Math.cos(a)*w/2,y=Math.sin(a)*h;for(let k=0;k<3;k++){const q=i*0.9+k*TAU/3;b.ball(C[(i+k*2)%7],x+Math.cos(q)*0.34*Math.cos(a+Math.PI/2),y+Math.cos(q)*0.34,Math.sin(q)*0.36,0.4,0.44,0.4,8)}}},true)}
/** The paddock, on the midway side: an open striped roof 12 by 10.4 over a wooden deck, front at +z. A counter on the left with the goods behind it, a turntable
 *  on the right for the customer's kart (userData.spot), a rack of tracksuits, a workbench, and a gate marked for the track. userData.near: small things,
 *  worth drawing only from close by. pose(t). */
export function kartPaddockModel(){
  const g=new THREE.Group(),near=new THREE.Group(),w=6,d=5.2,h=3.45,top=5.05,L=Math.hypot(w+0.4,top-h),tilt=Math.atan2(top-h,w+0.4);g.add(near);
  g.add(lone(b=>{
    for(let i=0;i<20;i++)b.box(i%2?0x9a6a40:0xa87648,0,0.025,-d+(i+0.5)*d*2/20,w*2,0.05,d*2/20-0.015);
    for(let x=0;x<9;x++)for(let z=0;z<9;z++)if(Math.hypot(x-4,z-4)<4.6)b.box((x+z)%2?0x1a1820:0xf4f0e8,2.9+(x-4)*0.42,0.055,-1.9+(z-4)*0.42,0.42,0.02,0.42);
    for(const [x,z] of [[-w,-d],[w,-d],[-w,d],[w,d],[w,0],[-w,-1.2],[-w,4.0]]){for(let i=0;i<8;i++)b.cyl(i%2?CREAM:RED,x,0.22+i*0.44,z,0.11,0.11,0.44,undefined,12);b.box(WOOD,x,0.12,z,0.36,0.24,0.36);b.ball(GOLD,x,h+0.04,z,0.15)}
    const n=14;for(let i=0;i<n;i++)for(const s of [-1,1]){const z=-d-0.4+(i+0.5)*(d*2+0.8)/n,dz=(d*2+0.8)/n+0.004;b.box(i%2?RED:CREAM,s*(w+0.4)/2,(h+top)/2,z,L,0.07,dz,rot(0,0,-s*tilt));b.box(i%2?CREAM:RED,s*(w+0.38),h-0.16,z,0.05,0.34,dz);b.ball(i%2?CREAM:RED,s*(w+0.38),h-0.33,z,0.03,0.16,dz/2,10)}
    b.bar(GOLD,[0,top+0.05,-d-0.45],[0,top+0.05,d+0.45],0.08,8);for(const z of [-d,0,d]){b.bar(WOOD,[-w,h,z],[w,h,z],0.07,6);b.bar(WOOD,[0,h,z],[0,top,z],0.06,6)}for(const s of [-1,1])b.bar(WOOD,[s*w,h,-d],[s*w,h,d],0.07,6);
    for(let k=0;k<2;k++)for(let i=0;i<34;i++)b.box((i+k)%2?0x16141a:W,-w+(i+0.5)*w*2/34,h+0.1-k*0.24,d+0.04,w*2/34,0.24,0.06);
    // the counter, and the wall of goods behind it
    b.box(0x7a2430,-2.9,0.5,-2.9,3.3,1.0,0.62);b.box(WOOD,-2.9,1.03,-2.9,3.5,0.07,0.8);for(let i=0;i<8;i++)b.box(i%2?CREAM:RED,-4.35+i*0.414,0.5,-2.575,0.4,0.92,0.03);
    b.box(0x5a3a26,-3.0,1.5,-5.1,5.6,2.9,0.1);for(let k=0;k<3;k++)b.box(WOOD,-3.0,1.1+k*0.62,-4.92,5.4,0.05,0.34);for(let i=0;i<4;i++)b.box(WOOD,-5.7+i*1.8,1.5,-4.95,0.05,2.9,0.28);
    b.box(STEEL,-4.05,1.18,-2.95,0.42,0.24,0.34);b.box(DARK,-4.05,1.36,-3.02,0.36,0.14,0.05,rot(-0.35,0,0));b.cyl(RED,-1.7,1.15,-2.9,0.13,0.13,0.17,undefined,18);b.cyl(CREAM,-1.7,1.245,-2.9,0.12,0.12,0.02,undefined,18);b.cyl(GOLD,-2.25,1.11,-2.78,0.07,0.09,0.08,undefined,14);b.ball(GOLD,-2.25,1.16,-2.78,0.05);
    // the workbench and the tires
    b.box(RED,3.7,0.5,-4.7,2.3,0.9,0.62);b.box(WOOD,3.7,0.98,-4.7,2.5,0.07,0.74);for(let i=0;i<3;i++)b.box(STEEL,3.7,0.3+i*0.26,-4.38,2.0,0.03,0.02);b.box(0x46505c,3.7,1.75,-5.1,2.5,1.3,0.06);for(let i=0;i<6;i++){b.bar(STEEL,[2.75+i*0.38,1.45,-5.04],[2.75+i*0.38,1.95+0.1*(i%3),-5.04],0.022,6);b.ring(STEEL,2.75+i*0.38,2.02+0.1*(i%3),-5.04,0.05,0.017)}b.box(BLUE,3.2,1.1,-4.75,0.42,0.18,0.24);b.bar(STEEL,[3.02,1.22,-4.75],[3.38,1.22,-4.75],0.014);
    for(const [x,z,k] of [[5.45,-4.5,4],[5.5,-3.7,3],[5.45,4.4,4],[-5.45,4.75,2]])for(let i=0;i<k;i++){b.cyl(TIRE,x,0.17+i*0.24,z,0.31,0.31,0.23,undefined,18);b.cyl(i%2?0x3a3840:0xd8dde4,x,0.17+i*0.24,z,0.15,0.15,0.235,undefined,12)}
    // the rack: tracksuits on hangers
    b.bar(STEEL,[5.45,1.72,0.7],[5.45,1.72,3.5],0.022,8);for(const z of [0.7,3.5]){b.bar(STEEL,[5.45,0.05,z],[5.45,1.72,z],0.022,8);b.bar(STEEL,[5.2,0.06,z],[5.7,0.06,z],0.022,8)}
    [[RED,CREAM],[BLUE,GOLD],[GREEN,W],[0x2a2830,0xff7a1c],[PURPLE,PINK],[0xff7a1c,BLUE],[CREAM,RED]].forEach(([a,c],i)=>{const z=0.95+i*0.38;b.bar(STEEL,[5.45,1.72,z],[5.45,1.6,z],0.008,4);b.ball(a,5.45,1.33,z,0.2,0.27,0.075,12);b.ball(a,5.45,1.5,z,0.21,0.07,0.07,12);for(const s of [-1,1]){b.limb(a,[5.45+s*0.17,1.5,z],[5.45+s*0.27,1.08,z],0.055);b.limb(a,[5.45+s*0.08,1.12,z],[5.45+s*0.1,0.42,z],0.07);b.bar(c,[5.45+s*0.215,1.5,z+0.03],[5.45+s*0.315,1.1,z+0.03],0.014,5);b.bar(c,[5.45+s*0.15,1.08,z+0.03],[5.45+s*0.17,0.45,z+0.03],0.014,5)}});
    // the way out to the start
    for(const z of [0.9,3.5])for(let i=0;i<6;i++)b.box(i%2?0x16141a:W,-5.75,0.2+i*0.42,z,0.2,0.42,0.2);b.box(BLUE,-5.75,2.75,2.2,0.2,0.5,2.8);b.bar(GOLD,[-5.75,0.95,1.0],[-5.75,0.95,2.15],0.03,8);b.bar(GOLD,[-5.75,0.95,2.25],[-5.75,0.95,3.4],0.03,8);b.cyl(STEEL,-5.75,0.5,2.2,0.05,0.07,1.0,undefined,12);
    b.box(WOOD,3.9,0.42,4.55,1.7,0.07,0.42);for(const s of [-1,1])b.box(DARK,3.9+s*0.7,0.2,4.55,0.07,0.4,0.36);
  }));
  const spin=pivot(g,2.9,0.05,-1.9,shape('kart-turntable',b=>{b.cyl(STEEL,0,0.05,0,1.42,1.5,0.1,undefined,40);b.cyl(0x7a2430,0,0.105,0,1.34,1.34,0.02,undefined,40);for(let i=0;i<20;i++){const a=i/20*TAU;b.ball(GOLD,Math.sin(a)*1.4,0.1,Math.cos(a)*1.4,0.035)}}));
  if(typeof document!=='undefined'){
    const sign=(lines,o,W1,H1,x,y,z,ry=0)=>{const m=board(signArt(lines,o),W1,H1);m.position.set(x,y,z);m.rotation.y=ry;g.add(m);return m};
    sign(['GO-KARTS','TICKETS · TRACKSUITS · TUNING'],{bg:BLUE,w:1300,h:300},6.0,1.38,0,h+0.98,d+0.12);sign('TO THE TRACK',{bg:BLUE,w:760,h:140},2.6,0.46,-5.64,2.75,2.2,Math.PI/2);sign('ONE COIN · ONE RACE',{bg:RED,w:900,h:130},3.0,0.4,-3.0,3.2,-5.0);
  }
  g.add(lone(b=>{b.box(DARK,0,h+0.98,d+0.06,6.3,1.66,0.08)}));
  // on the shelves: a hat to try, and what there is to throw
  const put=(m,x,y,z,s,ry=Math.PI)=>{m.position.set(x,y,z);m.scale.setScalar(s);m.rotation.y=ry;near.add(m)};
  ['soda','popcorn','pie','floss','bubble','magnet','horn','jack'].forEach((id,i)=>put(itemModel(id),-5.4+i*0.68,1.13+(i%2?0:0),-4.9,0.86));
  ['cowboy','viking','crown','wizard','pirate','propeller','topper'].forEach((id,i)=>put(wearModel(id),-5.35+i*0.8,1.72,-4.9,1.5));near.add(lone(b=>{for(let i=0;i<7;i++)b.ball(0xe8dcc8,-5.35+i*0.8,1.76,-4.9,0.12,0.09,0.12,12)}));
  put(wearModel('duck'),-5.3,2.36,-4.9,1.5);put(wearModel('swan'),-4.5,2.36,-4.9,1.1);put(wearModel('pumpkin'),-3.7,2.36,-4.9,1.4);['gold','swirl','spokes','neon'].forEach((id,i)=>put(wearModel(id),-2.9+i*0.72,2.64,-4.9,0.25,-Math.PI/2));
  const string=[];for(const z of [-d,0,d])for(let i=1;i<24;i++){const u=i/24;string.push([-w+u*w*2,h-0.06-0.5*4*u*(1-u)*0.5,z*0.98])}for(const s of [-1,1])for(let i=0;i<22;i++)string.push([s*(w+0.44),h+0.08,-d+i*d*2/21]);g.add(bulbs(string,0.05));
  Object.assign(g.userData,{near,spot:[2.9,0.16,-1.9]});g.userData.pose=t=>{for(const m of near.children)if(m.userData.pose)m.userData.pose(t);spin.rotation.y=t*0.45};return adaptPose(g,[]);
}
/** A block of benches with nobody on them yet, w wide. userData.seats: where people go. */
export function grandstandModel({w=26,rows=6}={}){const seats=[];const g=lone(b=>{for(let k=0;k<rows;k++){b.box(k%2?WOOD:0x8a5a34,0,0.55+k*0.62,-k*0.95,w,0.1,0.62);b.box(CREAM,0,0.27+k*0.62,-k*0.95-0.4,w,0.6,0.05);for(let i=0;i<Math.floor(w/0.78);i++)seats.push([-w/2+0.5+i*0.78,0.6+k*0.62,-k*0.95])}const n=Math.round(w/1.1);for(let i=0;i<n;i++)b.box(i%2?RED:CREAM,-w/2+(i+0.5)*w/n,rows*0.62+3.5,-rows*0.45+0.4,w/n+0.004,0.08,rows*0.95+2.2,rot(0.13,0,0));for(let i=0;i<=5;i++)b.bar(CREAM,[-w/2+i*w/5,0,-rows*0.95-0.3],[-w/2+i*w/5,rows*0.62+3.8,-rows*0.95-0.3],0.1,8);for(const s of [-1,0,1])b.bar(CREAM,[s*w/2,0,0.9],[s*w/2,rows*0.62+3.2,0.9],0.09,8)});g.userData.seats=seats;return g}
