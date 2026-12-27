// What is under the hall with the old elevator: brains in jars, the refrigerated cabinets they stand in, the robot that looks after them, the
// scanner it carries them to and its screens, and what comes down the stairs. Feet at y=0, meters, fronts face +z; the robot faces -z, the way a driven thing looks at yaw 0.
import * as THREE from 'three';
import {adaptPose,sway,blink} from '../lib/anim.js';
import {clamp} from '../lib/math.js';
import {glow,glass,painted} from '../lib/materials.js';
import {hash2,valueNoise2} from '../lib/rng.js';
import {pivot} from './siege-kit.js';
import {shape,lone,rot,canvasArt} from './carnival-kit.js';

const WHITE=0xeef2f4,PALE=0xcfd8dc,STEEL=0x9aa6ad,BLACK=0x15181b,RUBBER=0x24282c,TEAL=0x2f8f96;
const Y=new THREE.Vector3(0,1,0);

// ---- a brain. fold(): how deep in a groove a point of the surface is, 0 in the bottom of one .. 1 on top of a ridge
function fold(x,y,z){
  let a=x+0.34*Math.sin(6.1*y+1.7*z),b=y+0.34*Math.sin(5.7*z+1.3*x+2),c=z+0.34*Math.sin(6.4*x+1.9*y+4);a+=0.15*Math.sin(12.7*c);b+=0.15*Math.sin(13.3*a);
  const v=Math.abs(Math.sin(a*11)+Math.sin(b*11)+Math.sin(c*11))/1.5,split=Math.abs(z)<0.09&&y>-0.45?Math.abs(z)/0.09:1;return Math.min(1,Math.pow(v,0.55))*split;
}
let art=null;
function brainArt(){
  if(art)return art;const W=512,H=256,rows=new Float32Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W*2*Math.PI,v=j/(H-1)*Math.PI;rows[j*W+i]=fold(-Math.cos(u)*Math.sin(v),Math.cos(v),Math.sin(u)*Math.sin(v))}
  const paint=fn=>canvasArt(W,H,g=>{const d=g.createImageData(W,H);for(let i=0;i<W*H;i++){const c=fn(rows[i],i);for(let k=0;k<3;k++)d.data[i*4+k]=c[k];d.data[i*4+3]=255}g.putImageData(d,0,0)}).tex;
  const mot=i=>0.93+0.09*hash2((i%W)>>3,(i/W)>>3,5);
  const map=paint((f,i)=>{const k=mot(i);return [(112+126*f)*k,(44+128*f)*k,(50+118*f)*k]}),bump=paint(f=>[255*f,255*f,255*f]);bump.colorSpace=THREE.NoColorSpace;map.wrapS=bump.wrapS=THREE.RepeatWrapping;
  return art={map,bump};
}
const brainGeos={};
/** detail 0 (far shelves) .. 2 (on the table). Front toward +z, about 0.24 long. */
function brainGeometry(detail=1){
  if(brainGeos[detail])return brainGeos[detail];
  const [a,b]=[[12,8],[22,14],[84,56]][detail],g=new THREE.SphereGeometry(1,a,b),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=detail>1?0.90+0.10*fold(x,y,z):0.93+0.07*(Math.abs(z)<0.12&&y>-0.4?Math.abs(z)/0.12:1),low=y<0?0.72:0.92,back=x<-0.55&&y<-0.1?0.9:1;
    p.setXYZ(i,x*f*0.122*(1+0.06*y),y*f*0.1*low*back,z*f*0.095*(1-0.12*Math.max(0,x)));
  }
  g.rotateY(-Math.PI/2);g.computeVertexNormals();return brainGeos[detail]=g;
}
const flesh=o=>new THREE.MeshStandardMaterial({...o,map:brainArt().map,bumpMap:brainArt().bump,bumpScale:2.2,roughness:0.42,metalness:0});
export const brainModel=()=>{const g=new THREE.Group(),m=new THREE.Mesh(brainGeometry(2),flesh({emissive:0x2a0c0c}));m.position.y=0.1;g.add(m);g.add(shape('brain-stem',b=>{b.ball(0xb87a70,0,0.045,-0.055,0.058,0.034,0.036,14);b.limb(0xc89a8c,[0,0.05,-0.02],[0,-0.02,-0.045],0.017)}));return g};

/** How the i-th brain of a row differs from the rest: {s: size, turn, color}. */
const oneOf=(i,C=new THREE.Color())=>({s:1.04+0.18*hash2(i,7,3),turn:(hash2(i,1,9)-0.5)*0.9,color:C.setHSL(0.02+0.03*hash2(i,2,4),0.25,0.72+0.2*hash2(i,3,4))});
/** Jars at a list of {x,y,z,ry,empty}. One mesh each for the brains, the glass, the fittings and the little lamps. detail: as brainGeometry.
 *  userData.hide(i,on) takes one off the shelf, userData.look(i) is oneOf. (Only for a list with no empty ones in it.) */
export function brainJarsModel(list=[{x:0,y:0,z:0}],{detail=1,lit=0.32}={}){
  const g=new THREE.Group(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1),C=new THREE.Color(),full=list.filter(q=>!q.empty);
  const many=(geo,mat,where,dy,turn,color)=>{if(!where.length)return null;const m=new THREE.InstancedMesh(geo,mat,where.length);where.forEach((q,i)=>{const w=turn?oneOf(i,C):null,s=w?w.s:1;m.setMatrixAt(i,M.compose(V.set(q.x,q.y+dy,q.z),Q.setFromAxisAngle(Y,(q.ry||0)+(w?w.turn:0)),ONE.set(s,s,s)));if(color)m.setColorAt(i,color(i,q))});ONE.set(1,1,1);m.computeBoundingSphere();g.add(m);return m};
  many(brainGeometry(detail),flesh({emissive:new THREE.Color(0.5,0.16,0.16).multiplyScalar(lit)}),full,0.215,true,i=>oneOf(i,C).color);
  const fit=shape('jar-fittings',b=>{b.cyl(STEEL,0,0.025,0,0.158,0.158,0.05,undefined,14);b.cyl(STEEL,0,0.405,0,0.158,0.15,0.045,undefined,14);b.cyl(RUBBER,0,0.435,0,0.05,0.04,0.03,undefined,8)},true);
  many(fit.geometry,fit.material,list,0);
  const seen=many(new THREE.CylinderGeometry(0.148,0.148,0.34,14,1,true),glass({basic:true,color:0xa8e4ee,opacity:0.17,side:THREE.DoubleSide}),list,0.215);if(seen)seen.renderOrder=2;
  const lamp=many(new THREE.BoxGeometry(0.035,0.014,0.012),glow({color:0xffffff}),list,0.026,false,(i,q)=>q.empty?C.setRGB(2.2,0.7,0.1):C.setRGB(0.15,1.9,1.1));
  if(lamp){list.forEach((q,i)=>{const a=q.ry||0;lamp.setMatrixAt(i,M.compose(V.set(q.x+Math.sin(a)*0.158,q.y+0.026,q.z+Math.cos(a)*0.158),Q.setFromAxisAngle(Y,a),ONE))})}
  const kept=new Map(),NONE=new THREE.Matrix4().makeScale(0,0,0);
  g.userData.look=i=>oneOf(i);g.userData.hide=(i,on)=>{if(on===kept.has(i))return;if(on)kept.set(i,g.children.map(m=>{const q=new THREE.Matrix4();m.getMatrixAt(i,q);return q}));g.children.forEach((m,j)=>{m.setMatrixAt(i,on?NONE:kept.get(i)[j]);m.instanceMatrix.needsUpdate=true});if(!on)kept.delete(i)};
  return g;
}
/** One jar that can be opened: the glass and lid come up off the base. pose(t,{lift 0..1, glow 0..1}); userData.look(oneOf) makes it a particular brain. */
export function openJarModel(){
  const g=new THREE.Group(),mat=flesh({emissive:new THREE.Color(0.1,0.032,0.032)}),brain=new THREE.Mesh(brainGeometry(2),mat);brain.position.y=0.215;g.add(brain,shape('jar-base',b=>{b.cyl(STEEL,0,0.025,0,0.158,0.158,0.05,undefined,24);b.cyl(STEEL,0,0.09,0,0.02,0.02,0.1,undefined,8)},true));
  const cover=new THREE.Group(),pane=new THREE.Mesh(new THREE.CylinderGeometry(0.148,0.148,0.34,22,1,true),glass({basic:true,color:0xa8e4ee,opacity:0.17,side:THREE.DoubleSide}));pane.position.y=0.215;pane.renderOrder=2;cover.add(pane,shape('jar-lid',b=>{b.cyl(STEEL,0,0.405,0,0.158,0.15,0.045,undefined,24);b.cyl(RUBBER,0,0.435,0,0.05,0.04,0.03,undefined,10)},true));g.add(cover);
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(0.035,0.014,0.012),glow({color:new THREE.Color(0.15,1.9,1.1)}));lamp.position.set(0,0.026,0.158);g.add(lamp);
  g.userData.look=q=>{brain.scale.setScalar(q.s);brain.rotation.y=q.turn;mat.color.copy(q.color)};
  g.userData.pose=(t,lift=0,shine=0)=>{cover.position.y=lift*0.86;brain.position.y=0.215+0.05*Math.min(1,lift*1.4);const w=shine*(0.75+0.25*Math.sin(t*9)+0.2*Math.sin(t*23));mat.emissive.setRGB(0.1+0.34*w,0.032+0.06*w,0.032+0.12*w)};g.userData.pose(0);return adaptPose(g,['lift','glow']);
}
export const CABINET={w:2.12,h:2.62,d:0.72,shelves:[0.13,0.73,1.33,1.93],row:5,pitch:0.4};
let frostTex=null;
const frost=()=>frostTex??=canvasArt(256,320,(g,w,h)=>{
  const d=g.createImageData(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const e=Math.min(i,w-1-i,(h-1-j)*0.7,j*1.3)/w,n=0.5*valueNoise2(i/17,j/17,3)+0.3*valueNoise2(i/6,j/6,8)+0.2*valueNoise2(i/2,j/2,1),a=clamp(1.3-e*11-n*1.15,0,1),s=((i+j*0.6)%150)/150,shine=s>0.42&&s<0.52||s>0.56&&s<0.585?0.07:0;d.data.set([226,244,250,255*Math.max(a*0.72,shine)],(j*w+i)*4)}g.putImageData(d,0,0)}).tex;
/** Refrigerated cabinets standing at a list of {x,y,z,ry}, doors toward +z of each; userData.open(i,k) raises one's glass. Their jars are brainJarsModel's, at jarSpots(). */
export function coldCabinetsModel(list=[{x:0,y:0,z:0,ry:0}]){
  const g=new THREE.Group(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1),{w,h,d}=CABINET;
  const many=(geo,mat)=>{const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((q,i)=>m.setMatrixAt(i,M.compose(V.set(q.x,q.y,q.z),Q.setFromAxisAngle(Y,q.ry||0),ONE)));m.computeBoundingSphere();g.add(m);return m};
  const body=shape('cold-cabinet',b=>{
    for(const s of [-1,1])b.box(WHITE,s*(w/2-0.03),h/2,0,0.06,h,d);b.box(WHITE,0,0.05,0,w,0.1,d);b.box(WHITE,0,h-0.07,0,w,0.14,d);b.box(PALE,0,h/2,-d/2+0.02,w,h,0.04);
    for(const y of CABINET.shelves.slice(1))b.box(STEEL,0,y-0.012,-0.02,w-0.12,0.024,d-0.12);for(const s of [-1,1])b.box(STEEL,s*0.03,h/2,d/2+0.035,0.022,0.9,0.03);b.box(STEEL,0,h/2,d/2,0.045,h-0.24,0.05);
    b.box(BLACK,0,h-0.07,d/2+0.004,0.46,0.075,0.01);for(let i=0;i<9;i++)b.box(STEEL,-0.8+i*0.2,0.05,d/2+0.004,0.12,0.035,0.01)},true);
  many(body.geometry,body.material);
  const strip=lone(b=>{for(const y of [...CABINET.shelves.slice(1),h-0.14])b.box(0xffffff,0,y-0.04,-d/2+0.075,w-0.16,0.022,0.03)});many(strip.geometry,glow({color:new THREE.Color(1.5,2.1,2.5)}));
  const back=lone(b=>b.box(0xffffff,0,h/2,-d/2+0.045,w-0.12,h-0.24,0.004));many(back.geometry,glow({color:new THREE.Color(0.23,0.36,0.42)}));
  const read=lone(b=>{for(const [x,k] of [[-0.12,0.05],[-0.05,0.05],[0.04,0.05],[0.12,0.03]])b.box(0xffffff,x,h-0.07,d/2+0.011,k,0.042,0.003)});many(read.geometry,glow({color:new THREE.Color(0.3,1.9,2.2)}));
  const pane=many(new THREE.PlaneGeometry(w-0.1,h-0.22).translate(0,-(h-0.22)/2,0),new THREE.MeshBasicMaterial({map:frost(),transparent:true,depthWrite:false}));pane.renderOrder=3;
  // the glass goes up into the top of the cabinet: open(i, 0..1)
  const TOP=h-0.12;g.userData.open=(i,k)=>{const q=list[i],c=Math.cos(q.ry||0),s=Math.sin(q.ry||0),z=d/2+0.004;pane.setMatrixAt(i,M.compose(V.set(q.x+z*s,q.y+TOP,q.z+z*c),Q.setFromAxisAngle(Y,q.ry||0),ONE.set(1,Math.max(0.001,1-k),1)));ONE.set(1,1,1);pane.instanceMatrix.needsUpdate=true};list.forEach((_,i)=>g.userData.open(i,0));
  return g;
}
/** Where a cabinet's jars go, in the cabinet's own space moved to q. */
export function jarSpots(q){const out=[],c=Math.cos(q.ry||0),s=Math.sin(q.ry||0);for(const y of CABINET.shelves)for(let i=0;i<CABINET.row;i++){const x=(i-(CABINET.row-1)/2)*CABINET.pitch,z=-0.02;out.push({x:q.x+x*c+z*s,y:q.y+y,z:q.z-x*s+z*c,ry:q.ry||0})}return out}

// ---- the robot. Its hands go where they are told: two links to each arm, bent at the elbow
const UPPER=0.46,FORE=0.44,D=new THREE.Vector3(),B=new THREE.Vector3(),N=new THREE.Vector3(),DOWN=new THREE.Vector3(0,-1,0),QA=new THREE.Quaternion(),QB=new THREE.Quaternion();
/** Bend a two-link arm (each link hanging down its own -y) so that its end is at `to`, elbow toward `out`. All in the shoulder's parent's space. */
function reach(arm,to,out){
  D.set(to[0],to[1],to[2]).sub(arm.root.position);const far=Math.min(UPPER+FORE-0.004,Math.max(0.12,D.length()));D.normalize();const a=Math.acos(clamp((UPPER*UPPER+far*far-FORE*FORE)/(2*UPPER*far),-1,1));
  N.set(...out);N.addScaledVector(D,-N.dot(D)).normalize();B.copy(D).multiplyScalar(Math.cos(a)).addScaledVector(N,Math.sin(a));arm.root.quaternion.copy(QA.setFromUnitVectors(DOWN,B));
  N.copy(D).multiplyScalar(far).addScaledVector(B,-UPPER).normalize();arm.elbow.quaternion.copy(QA.invert()).multiply(QB.setFromUnitVectors(DOWN,N));arm.hand.quaternion.copy(QB.invert());
}
/** pose(t,{L,R (where its hands are, [x,y,z] from its feet, -z ahead), grip 0..1 (open..shut), look [turn,tilt], lean, probe 0..1 (the thin arms out, and working),
 *  roll (how far the wheels have gone), busy}). userData.hold: a group between its hands. userData.eye: its lens. */
export function labRobotModel(){
  const g=new THREE.Group(),all=new THREE.Group();g.add(all);
  all.add(shape('labbot-base',b=>{
    b.cyl(WHITE,0,0.2,0,0.4,0.33,0.2,undefined,30);b.cyl(RUBBER,0,0.105,0,0.42,0.42,0.05,undefined,30);b.cyl(STEEL,0,0.315,0,0.25,0.17,0.05,undefined,24);for(let i=0;i<7;i++)b.ring(i%2?0x33393e:RUBBER,0,0.36+i*0.05,0,0.115-0.003*i,0.028,rot(Math.PI/2));b.cyl(STEEL,0,0.72,0,0.13,0.16,0.06,undefined,20)},true));
  const wheels=[0,1,2].map(i=>{const a=i*2.0944+Math.PI;return pivot(all,Math.sin(a)*0.27,0.075,Math.cos(a)*0.27,shape('labbot-wheel',b=>{b.cyl(BLACK,0,0,0,0.075,0.075,0.06,rot(0,0,Math.PI/2),16);b.box(STEEL,0,0,0,0.066,0.1,0.02)}))});
  const ringM=glow({color:new THREE.Color(0.2,1.5,1.8),unique:true}),ring=new THREE.Mesh(new THREE.TorusGeometry(0.402,0.009,6,40).rotateX(Math.PI/2),ringM);ring.position.y=0.255;all.add(ring);
  const waist=pivot(all,0,0.74,0,shape('labbot-torso',b=>{
    b.ball(WHITE,0,0.3,0,0.27,0.33,0.2,30);b.cyl(WHITE,0,0.06,0,0.15,0.22,0.16,undefined,24);b.box(BLACK,0,0.36,-0.182,0.2,0.13,0.04);b.cyl(RUBBER,0,0.6,0,0.075,0.06,0.12,undefined,16);b.ring(STEEL,0,0.56,0,0.095,0.014,rot(Math.PI/2));
    for(const s of [-1,1]){b.ball(RUBBER,s*0.285,0.43,0,0.085,0.085,0.085,14);b.ball(WHITE,s*0.3,0.45,0,0.1,0.105,0.105,18);b.ball(STEEL,s*0.15,0.58,0.06,0.045,0.045,0.045,10)}
    b.box(PALE,0,0.3,0.19,0.24,0.34,0.05);for(let i=0;i<5;i++)b.box(RUBBER,0,0.19+i*0.05,0.218,0.18,0.012,0.01)},true));
  // the apron: everything in here is kept clean, itself included
  waist.add(shape('labbot-apron',b=>{const G=new THREE.CylinderGeometry(0.262,0.36,0.62,24,5,true,Math.PI*0.64,Math.PI*0.72);b.add(G,0xdfeeee,0,0.03,0);b.add(new THREE.CylinderGeometry(0.363,0.366,0.02,24,1,true,Math.PI*0.64,Math.PI*0.72),TEAL,0,-0.27,0);b.box(TEAL,0,0.05,-0.31,0.2,0.012,0.02)}));waist.children.at(-1).material=painted({roughness:0.55,side:THREE.DoubleSide});
  const screen=glow({color:new THREE.Color(0.2,1.6,1.3),unique:true}),bars=[0,1,2,3,4].map(i=>{const m=new THREE.Mesh(new THREE.BoxGeometry(0.022,0.08,0.004),screen);m.position.set(-0.064+i*0.032,0.36,-0.204);waist.add(m);return m});
  const neck=pivot(waist,0,0.66,0),head=pivot(neck,0,0.1,0,shape('labbot-head',b=>{
    b.limb(WHITE,[-0.11,0.05,0],[0.11,0.05,0],0.125);b.cyl(RUBBER,0,-0.07,0,0.045,0.06,0.07,undefined,14);b.cyl(BLACK,0,0.05,-0.115,0.098,0.108,0.05,rot(-Math.PI/2),28);b.ring(STEEL,0,0.05,-0.139,0.1,0.01);for(const s of [-1,1]){b.cyl(STEEL,s*0.235,0.05,0,0.05,0.05,0.03,rot(0,0,Math.PI/2),16);b.bar(STEEL,[s*0.245,0.06,0],[s*0.25,0.25,0.03],0.006)}b.box(TEAL,0,0.168,0.01,0.2,0.012,0.13)},true));
  const lensM=glow({color:new THREE.Color(0.5,2.1,2.6),unique:true}),lens=pivot(head,0,0.05,-0.142),iris=new THREE.Mesh(new THREE.RingGeometry(0.03,0.052,28),lensM),dot=new THREE.Mesh(new THREE.CircleGeometry(0.013,14),lensM);for(const m of [iris,dot]){m.rotation.y=Math.PI;lens.add(m)}
  const lid=new THREE.Mesh(new THREE.CircleGeometry(0.094,24),new THREE.MeshBasicMaterial({color:0x0a0d10}));lid.rotation.y=Math.PI;lid.position.set(0,0.05,-0.1405);head.add(lid);
  const arms=[-1,1].map(s=>{
    const root=pivot(waist,s*0.33,0.44,0,shape('labbot-upper',b=>{b.limb(WHITE,[0,-0.06,0],[0,-UPPER+0.09,0],0.052);b.limb(RUBBER,[0,0,0],[0,-UPPER,0],0.032)},true)),elbow=pivot(root,0,-UPPER,0,shape('labbot-fore',b=>{b.ball(STEEL,0,0,0,0.058,0.058,0.058,14);b.limb(WHITE,[0,-0.09,0],[0,-FORE+0.13,0],0.046);b.limb(RUBBER,[0,0,0],[0,-FORE+0.03,0],0.026);b.ring(TEAL,0,-FORE+0.12,0,0.046,0.008,rot(Math.PI/2))},true));
    const hand=pivot(elbow,0,-FORE,0,shape('labbot-palm',b=>{b.ball(RUBBER,0,0,0,0.04,0.034,0.04,14)}));
    const fingers=[-1,0,1].map(k=>pivot(hand,s*-0.01,k*0.032,0,shape('labbot-finger'+s,b=>{b.limb(STEEL,[0,0,-0.01],[s*0.03,0,-0.075],0.012);b.limb(RUBBER,[s*0.03,0,-0.075],[s*-0.012,0,-0.135],0.012)},true)));return {root,elbow,hand,fingers,s};
  });
  // two thin arms from behind the shoulders, for the fine work: a lamp and a needle
  const thin=[-1,1].map(s=>{const a=pivot(waist,s*0.13,0.6,0.08,shape('labbot-thin',b=>{b.limb(STEEL,[0,0,0],[0,0.36,0],0.014);b.ball(RUBBER,0,0.36,0,0.026,0.026,0.026,10)},true)),c=pivot(a,0,0.36,0,s<0?shape('labbot-lamp',b=>{b.limb(STEEL,[0,0,0],[0,0.4,0],0.011);b.cyl(WHITE,0,0.42,0,0.03,0.075,0.05,undefined,18)},true):shape('labbot-needle',b=>{b.limb(STEEL,[0,0,0],[0,0.36,0],0.011);b.cyl(TEAL,0,0.41,0,0.018,0.018,0.09,undefined,10);b.bar(STEEL,[0,0.45,0],[0,0.56,0],0.0035)},true));return {a,c,s}});
  const beam=glow({color:new THREE.Color(2.6,2.8,3),unique:true}),bulb=new THREE.Mesh(new THREE.CircleGeometry(0.066,18).rotateX(-Math.PI/2),beam);bulb.position.y=0.447;thin[0].c.add(bulb);
  const tipM=glow({color:new THREE.Color(3,0.6,0.5),unique:true}),tip=new THREE.Mesh(new THREE.SphereGeometry(0.008,8,6),tipM);tip.position.y=0.565;thin[1].c.add(tip);
  const hold=new THREE.Group();waist.add(hold);
  g.userData.hold=hold;g.userData.eye=lens;
  g.userData.pose=(t,L=null,R=null,grip=0,look=[0,0],lean=0,probe=0,roll=0,busy=0)=>{
    waist.rotation.x=-lean;const back=v=>{const y=v[1]-0.74,c=Math.cos(lean),s=Math.sin(lean);return [v[0],y*c-v[2]*s,y*s+v[2]*c]};   // into the waist's own space
    const l=back(L||[-0.36,0.72+0.006*Math.sin(t*1.3),-0.22]),r=back(R||[0.36,0.72+0.006*Math.sin(t*1.3+1),-0.22]);reach(arms[0],l,[-0.8,-0.5,0.5]);reach(arms[1],r,[0.8,-0.5,0.5]);hold.position.set((l[0]+r[0])/2,(l[1]+r[1])/2,(l[2]+r[2])/2);hold.rotation.x=lean;
    for(const a of arms)a.fingers.forEach((f,i)=>{f.rotation.y=a.s*(0.5*(1-grip)-0.06)*(i===1?-0.35:1)});
    neck.rotation.y=look[0]*0.4;head.rotation.set(look[1]+lean*0.4,look[0]*0.6,sway(t,0.02,0.6),'YXZ');const shut=blink(t,0.17,0.3,0.03,0.08);lens.scale.set(1,shut,1);
    thin.forEach(({a,c,s})=>{const w=probe>0.9?1:0;a.rotation.set(-0.35-0.75*probe+(s>0?0.05*Math.sin(t*3.1)*w:0),0,s*(0.3-0.25*probe));c.rotation.set(-2.45+0.55*probe+(s>0?0.07*Math.sin(t*5.3)*w+0.03*Math.sin(t*17)*w:0.03*Math.sin(t*0.9)),0,s*-0.12*probe)});
    beam.color.setRGB(2.6,2.8,3).multiplyScalar(0.05+probe);tipM.color.setRGB(3,0.6,0.5).multiplyScalar(probe>0.9&&Math.sin(t*23)+Math.sin(t*7.7)>0.5?2.4:0.2+probe*0.4);
    for(const w of wheels)w.rotation.x=-roll/0.075;const u=0.75+0.25*Math.sin(t*2.1);ringM.color.setRGB(0.2*u,1.5*u,1.8*u);bars.forEach((m,i)=>{m.scale.y=0.25+0.75*Math.abs(Math.sin(t*(1.3+i*0.37)*(1+busy*2)+i*1.9))});
  };
  g.userData.pose(0);return adaptPose(g,['L','R','grip','look','lean','probe','roll','busy']);
}

// ---- the scanner. Everything in the room is wired to it
const tube=(pts,r,seg=26,round=9)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),seg,r,round);
// the big cables: from the crown up and away into the ceiling and the walls, and out of the foot along the floor toward the glass
const WIRES=[[[0.16,2.95,0],[0.5,3.9,0.1],[2.2,4.5,0.6],[4.7,4.35,1.4],[7.4,5.9,2.0]],[[-0.16,2.95,0],[-0.5,3.95,0.1],[-2.3,4.4,0.5],[-4.8,4.3,1.1],[-7.4,5.9,1.6]],[[0.1,2.95,0.14],[0.35,4.1,0.7],[1.6,4.3,3],[2.7,4.6,6],[3.1,6.3,9]],[[-0.1,2.95,0.14],[-0.35,4.2,0.8],[-1.7,4.2,3.4],[-2.6,4.7,6.4],[-3.0,6.3,9.4]],
  [[0.05,2.95,-0.16],[0.25,3.7,-0.6],[2.1,4.0,-2.0],[4.4,4.5,-3.0],[6.2,6.3,-3.4]],[[-0.05,2.95,-0.16],[-0.25,3.75,-0.6],[-2.0,4.1,-2.1],[-4.3,4.4,-3.1],[-6.2,6.3,-3.5]],
  [[0.45,0.3,-0.3],[0.95,0.13,-0.75],[1.5,0.13,-1.7],[2.6,0.13,-2.3],[4.6,0.13,-2.7],[6.8,0.16,-2.9]],[[-0.45,0.3,-0.3],[-0.95,0.13,-0.75],[-1.4,0.13,-1.6],[-2.7,0.13,-2.2],[-4.7,0.13,-2.8],[-6.8,0.16,-2.9]],[[0.2,0.3,-0.5],[0.35,0.12,-1.0],[0.15,0.12,-1.8],[0.7,0.12,-2.5],[0.6,0.14,-3.4]],[[-0.2,0.3,-0.5],[-0.4,0.12,-1.1],[-0.8,0.12,-1.7],[-0.5,0.12,-2.5],[-0.9,0.14,-3.4]]],THICK=[0.15,0.15,0.13,0.13,0.11,0.11,0.13,0.13,0.1,0.1];
// where the needles end, round the brain on the plate. The side toward the glass is left open
const TIPS=Array.from({length:14},(_,i)=>{const a=-2.35+i*0.3615,r=0.115-(i%3?0:0.018);return {x:Math.sin(a),z:Math.cos(a),r,y:1.17+0.05*(i%3),up:0.03*(i%2)}});
/** A plate to stand a jar on (0.96 up), two posts, and a crown over it that a great many wires come down from. The robot's side is +z.
 *  pose(t,{down 0..1 (the crown and its needles), scan 0..1 (power), sweep 0..1 (the ring, bottom to top)}). */
export function brainScannerModel(){
  const g=new THREE.Group();
  g.add(shape('scan-body',b=>{
    b.cyl(WHITE,0,0.42,0,0.62,0.46,0.7,undefined,36);b.cyl(RUBBER,0,0.05,0,0.72,0.68,0.1,undefined,36);b.cyl(STEEL,0,0.83,0,0.5,0.66,0.13,undefined,36);b.ring(BLACK,0,0.9,0,0.62,0.03,rot(Math.PI/2));for(let i=0;i<10;i++){const a=i*0.6283;b.box(PALE,Math.sin(a)*0.545,0.42,Math.cos(a)*0.545,0.14,0.44,0.02,rot(0,a,0))}
    for(const s of [-1,1]){b.box(WHITE,s*0.98,1.45,0,0.17,2.9,0.26);b.box(STEEL,s*0.885,1.6,0,0.03,2.1,0.1);b.box(RUBBER,s*0.98,0.08,0,0.36,0.16,0.5);b.box(TEAL,s*0.98,2.3,-0.135,0.1,0.3,0.012)}
    b.box(WHITE,0,2.86,0,2.13,0.2,0.34);b.cyl(STEEL,0,2.86,0,0.4,0.4,0.24,undefined,32);b.cyl(RUBBER,0,3.0,0,0.3,0.24,0.1,undefined,28);
  },true));
  g.add(shape('scan-wires',b=>{WIRES.forEach((P,i)=>{const r=THICK[i];b.add(tube(P,r,44,10),0x1c2024);const C=new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(...p)));for(let k=1;k<9;k++){const u=k/9,q=C.getPointAt(u),d=C.getTangentAt(u);b.cyl(k%3?0x30363b:i%2?0xc8702a:TEAL,q.x,q.y,q.z,r*1.14,r*1.14,k%3?0.05:0.13,new THREE.Quaternion().setFromUnitVectors(Y,d),12)}const e=P.at(-1);if(e[1]<1)b.box(STEEL,e[0],0.16,e[2],0.5,0.32,0.4)});
    for(const s of [-1,1])for(let i=0;i<4;i++)b.add(tube([[s*0.98,2.7-i*0.05,0.15],[s*(1.2+i*0.06),2.0-i*0.2,0.3+i*0.05],[s*(1.05+i*0.05),0.9,0.34],[s*0.6,0.45-i*0.06,0.42]],0.026,18,6),[0x1c2024,0xa8322a,0x1c2024,0xc8a22a][i])}));
  const plate=pivot(g,0,0.935,0,shape('scan-plate',b=>{b.cyl(0xdfe6ea,0,0,0,0.5,0.5,0.05,undefined,40);b.ring(STEEL,0,0.026,0,0.3,0.008,rot(Math.PI/2));for(let i=0;i<24;i++){const a=i*0.2618;b.box(i%6?STEEL:TEAL,Math.sin(a)*0.44,0.027,Math.cos(a)*0.44,0.012,0.004,i%6?0.05:0.09,rot(0,a,0))}},true));
  const rimM=glow({color:new THREE.Color(0.1,0.6,0.8),unique:true}),rim=new THREE.Mesh(new THREE.TorusGeometry(0.515,0.012,6,48).rotateX(Math.PI/2),rimM);rim.position.y=0.95;g.add(rim);
  // the crown's needles: down they come, one wire each, all round the brain
  const crown=pivot(g,0,0,0);crown.add(shape('scan-crown',b=>{b.cyl(STEEL,0,2.62,0,0.05,0.05,0.5,undefined,14);b.cyl(WHITE,0,2.36,0,0.23,0.3,0.13,undefined,30);b.ring(TEAL,0,2.3,0,0.24,0.012,rot(Math.PI/2));TIPS.forEach(({x,z,r,y,up},i)=>{b.add(tube([[x*0.2,2.31,z*0.2],[x*0.42,2.05,z*0.42],[x*0.45,1.62,z*0.45],[x*0.3,1.34,z*0.3],[x*(r+0.05),y+0.05,z*(r+0.05)]],i%2?0.017:0.024,20,7),i%4===0?0xa8322a:i%4===2?0xc8a22a:0x23282c);b.bar(STEEL,[x*(r+0.055),y+0.055,z*(r+0.055)],[x*r,y+up,z*r],0.004)})}));
  const tipM=glow({color:new THREE.Color(0.2,1.6,2),unique:true}),tip=new THREE.InstancedMesh(new THREE.SphereGeometry(0.009,8,6),tipM,14);const M=new THREE.Matrix4();TIPS.forEach(({x,z,r,y,up},i)=>tip.setMatrixAt(i,M.makeTranslation(x*r,y+up,z*r)));tip.frustumCulled=false;crown.add(tip);
  const ringM=glow({color:new THREE.Color(0.3,2.2,2.8),unique:true}),ring=new THREE.Mesh(new THREE.TorusGeometry(0.33,0.014,8,48).rotateX(Math.PI/2),ringM);g.add(ring);const sheetM=glow({color:new THREE.Color(0.12,0.75,0.95),unique:true,transparent:true,opacity:0.22,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}),sheet=new THREE.Mesh(new THREE.CircleGeometry(0.33,40).rotateX(-Math.PI/2),sheetM);ring.add(sheet);
  // what runs along the big cables while it is on
  const curves=WIRES.map(P=>new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(...p)))),PER=5,pulseM=glow({color:0xffffff}),pulse=new THREE.InstancedMesh(new THREE.TorusGeometry(1,0.16,6,18).rotateX(Math.PI/2),pulseM,curves.length*PER),C=new THREE.Color(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3();pulse.frustumCulled=false;for(let i=0;i<pulse.count;i++)pulse.setColorAt(i,C.setRGB(0.4,2.6,3.2));g.add(pulse);
  g.userData.pose=(t,down=0,scan=0,sweep=0)=>{
    crown.position.y=0.62*(1-down);plate.rotation.y=scan>0.02?t*0.8:0;const w=0.8+0.2*Math.sin(t*13);rimM.color.setRGB(0.1+0.3*scan,0.6+1.6*scan*w,0.8+2.1*scan*w);tipM.color.setRGB(0.2+0.5*scan,0.5+1.1*scan*w,0.6+1.4*scan*w);
    ring.visible=scan>0.02;ring.position.y=1.0+0.42*sweep;ringM.color.setRGB(0.3,2.2,2.8).multiplyScalar(scan);sheetM.opacity=0.22*scan;pulse.visible=scan>0.02;
    if(pulse.visible){curves.forEach((c,i)=>{for(let j=0;j<PER;j++){const u=1-((j/PER+t*(0.16+0.02*(i%3))+i*0.13)%1),q=c.getPointAt(u,V),r=THICK[i]*(1.0+0.12*scan);Q.setFromUnitVectors(Y,c.getTangentAt(u,S));pulse.setMatrixAt(i*PER+j,M.compose(q,Q,S.set(r,r*2.2,r).multiplyScalar(scan)))}});pulse.instanceMatrix.needsUpdate=true}
  };
  g.userData.pose(0);return adaptPose(g,['down','scan','sweep']);
}
/** A big flat screen, 3 by 1.7, hanging by two rods from 2.5 above its middle; faces -z. kind 'map': a maze that draws itself as the scan goes on; 'wave': what the needles
 *  hear. pose(t,{scan 0..1, k 0..1 through it, n: which brain}). */
export function labScreenModel({kind='map'}={}){
  const g=new THREE.Group();g.add(shape('lab-screen',b=>{b.box(BLACK,0,0,0.04,3.1,1.8,0.08);b.box(STEEL,0,0,0.1,2.2,1.1,0.06);for(const s of [-1,1])b.bar(STEEL,[s*0.9,0,0.12],[s*0.9,2.5,0.12],0.022,8)},true));
  const W=640,H=352,c=canvasArt(W,H,()=>{}),m=new THREE.Mesh(new THREE.PlaneGeometry(2.96,1.63).rotateY(Math.PI),new THREE.MeshBasicMaterial({map:c.tex,color:new THREE.Color(1.6,1.6,1.6)}));m.position.z=-0.004;g.add(m);let last='';
  const N=19,R=9;function maze(n){const open=new Set(),seen=new Set(['0,0']),st=[[0,0]],out=[];let k=0;while(st.length){const [x,y]=st.at(-1),go=[[1,0],[-1,0],[0,1],[0,-1]].map(d=>[x+d[0],y+d[1]]).filter(([a,b])=>a>=0&&b>=0&&a<N&&b<R&&!seen.has(a+','+b));if(!go.length){st.pop();continue}const q=go[Math.floor(hash2(k++,n,77)*go.length)];seen.add(q+'');out.push([x,y,...q]);st.push(q)}return out}
  let links=null,made=null;
  g.userData.pose=(t,scan=0,k=0,n=0)=>{
    const f=Math.floor(t*(scan>0.02?12:3)),key=f+'|'+n;if(key===last)return;last=key;if(kind==='map'&&made!==n){made=n;links=maze(n)}
    c.redraw(q=>{q.fillStyle='#03100f';q.fillRect(0,0,W,H);q.lineCap='round';q.strokeStyle='rgba(80,220,230,.12)';q.lineWidth=1;for(let x=0;x<W;x+=32){q.beginPath();q.moveTo(x,0);q.lineTo(x,H);q.stroke()}for(let y=0;y<H;y+=32){q.beginPath();q.moveTo(0,y);q.lineTo(W,y);q.stroke()}
      if(kind==='map'){const n1=Math.floor(links.length*k),P=(x,y)=>[32+x*32,48+y*32];q.lineWidth=13;q.strokeStyle='#1d7f8c';for(let i=0;i<n1;i++){const [a,b,d,e]=links[i];q.beginPath();q.moveTo(...P(a,b));q.lineTo(...P(d,e));q.stroke()}q.lineWidth=7;q.strokeStyle='#8df4ff';for(let i=Math.max(0,n1-14);i<n1;i++){const [a,b,d,e]=links[i];q.beginPath();q.moveTo(...P(a,b));q.lineTo(...P(d,e));q.stroke()}
        if(n1){const [, ,d,e]=links[n1-1],[x,y]=P(d,e);q.fillStyle='#ffd27a';q.beginPath();q.arc(x,y,8,0,7);q.fill()}}
      else{for(let r=0;r<6;r++){q.strokeStyle=['#7dffcf','#8df4ff','#ffd27a'][r%3];q.lineWidth=3;q.beginPath();for(let x=0;x<=W;x+=5){const u=x*0.03+f*0.55+r*1.7,a=scan*(9+13*Math.abs(Math.sin(x*0.011+r+n)))+1.2;q.lineTo(x,32+r*57+a*Math.sin(u*(1.3+r*0.31))*Math.sin(u*0.37+n))}q.stroke()}}
      if(scan<0.02&&f%4<2){q.fillStyle='#ffd27a';q.fillRect(W/2-7,H/2-16,14,32)}});
  };
  g.userData.pose(0);return adaptPose(g,['scan','k','n']);
}
/** A bench with a jar on it that is ready for somebody. name goes on its label. */
export function labBenchModel({name='DELVER'}={}){
  const g=new THREE.Group();g.add(shape('lab-bench',b=>{b.box(PALE,0,0.95,0,2.2,0.06,1);for(const s of [-1,1])b.box(WHITE,s*0.8,0.46,0,0.5,0.9,0.86);b.box(STEEL,0.72,1.06,0.1,0.42,0.2,0.36);b.box(BLACK,0.72,1.165,0.02,0.3,0.012,0.05);b.box(0xf8f8f2,0.72,1.19,0,0.22,0.05,0.004);for(let i=0;i<3;i++)b.cyl(STEEL,-0.86+i*0.14,1.02,0.24,0.045,0.045,0.09)},true));
  g.add(brainJarsModel([{x:0,y:0.98,z:0,ry:Math.PI,empty:true}],{detail:0}));
  const art=canvasArt(256,96,c=>{c.fillStyle='#f6f6ee';c.fillRect(0,0,256,96);c.strokeStyle='#23282c';c.lineWidth=4;c.strokeRect(5,5,246,86);c.fillStyle='#16191c';c.textAlign='center';let s=40;c.font='700 '+s+'px monospace';while(c.measureText(name).width>222&&s>12)c.font='700 '+(--s)+'px monospace';c.fillText(name,128,50);c.font='600 17px monospace';c.fillText('RESERVED',128,78)});
  const tag=new THREE.Mesh(new THREE.CylinderGeometry(0.151,0.151,0.11,12,1,true,Math.PI-0.98,1.96),new THREE.MeshBasicMaterial({map:art.tex}));tag.position.set(0,1.15,0);g.add(tag);return g;
}
export const labTankModel=()=>{   // a tall drum of something very cold, with a frosted window
  const g=new THREE.Group();g.add(shape('lab-tank',b=>{b.cyl(WHITE,0,1.25,0,0.62,0.62,2.3,undefined,30);b.ball(WHITE,0,2.4,0,0.62,0.24,0.62,30);b.cyl(STEEL,0,0.06,0,0.7,0.7,0.12,undefined,30);for(const y of [0.5,2.05])b.ring(STEEL,0,y,0,0.625,0.022,rot(Math.PI/2));b.limb(STEEL,[0,2.6,0],[0,6.1,0],0.09);b.ring(TEAL,0,3.2,0,0.1,0.03,rot(Math.PI/2));b.box(BLACK,-0.63,1.4,0,0.06,0.3,0.36);b.limb(STEEL,[0.3,2.55,0.3],[0.3,6.1,0.3],0.045)},true));
  const m=glow({color:new THREE.Color(0.3,1.7,2.1),unique:true}),d=new THREE.Mesh(new THREE.PlaneGeometry(0.28,0.05).rotateY(-Math.PI/2),m);d.position.set(-0.662,1.4,0);g.add(d);g.userData.pose=t=>{d.scale.x=0.55+0.45*Math.sin(t*0.7)};return adaptPose(g,[]);
};

// ---- fire: a teardrop, white-yellow at the bottom and red at the tip, standing at the origin, 1 high
let flameGeo=null;
export function flameMesh(k=1){
  if(!flameGeo){const P=[[0,0],[0.17,0.06],[0.25,0.2],[0.22,0.38],[0.13,0.62],[0.05,0.85],[0,1]].map(p=>new THREE.Vector2(...p));flameGeo=new THREE.LatheGeometry(P,9);const y=flameGeo.attributes.position,c=[];for(let i=0;i<y.count;i++){const v=y.getY(i);c.push(3.4*(1-0.35*v),1.9*(1-v)**1.2+0.35,0.75*(1-v)**3+0.04)}flameGeo.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
  const m=new THREE.Mesh(flameGeo,glow({vertexColors:true}));m.scale.setScalar(k);return m;
}
/** Let one flicker. k: how big it is. */
export const flicker=(m,t,k=1,lit=1)=>{const w=0.9+0.16*Math.sin(t*11)+0.08*Math.sin(t*23.7);m.scale.set(k*(1.12-0.1*w),k*w*lit,k*(1.12-0.1*w));m.rotation.z=0.12*Math.sin(t*7.3)+0.06*Math.sin(t*15.1)};

// ---- what comes down the stairs. It carries every torch it has ever been handed
const HOOD=[0x20242f,0x331a1a,0x1a2a22,0x302717,0x271d31,0x182a32,0x332926];
/** Faces +z. pose(t,{speed 0..1, reach 0..1}). userData.fires: where its flames are. */
export function followerModel(){
  const g=new THREE.Group(),body=new THREE.Group();g.add(body);
  body.add(lone(b=>{
    b.ball(0x14100f,0,1.25,0,0.72,0.95,0.6,18);b.ball(0x14100f,0.25,0.7,0.1,0.7,0.6,0.6,14);b.ball(0x14100f,-0.3,1.9,0.05,0.5,0.5,0.45,14);
    // all of them, by the hoods
    const at=[[0,2.2,0.34,1.1],[0.42,1.85,0.42,1],[-0.5,1.8,0.38,1.05],[0.12,1.55,0.6,1],[-0.28,1.12,0.6,0.95],[0.55,1.1,0.42,1],[-0.72,1.2,0.22,0.9],[0.18,0.72,0.62,0.9],[-0.45,0.55,0.52,0.9],[0.7,1.55,0.05,0.9],[-0.62,2.15,-0.05,0.95],[0.32,2.35,-0.1,0.9]];
    at.forEach(([x,y,z,s],i)=>{const c=HOOD[i%7];b.ball(c,x,y,z,0.2*s,0.24*s,0.21*s,14);b.ball(c,x,y+0.12*s,z-0.08*s,0.17*s,0.2*s,0.17*s,12);b.ball(0x060505,x+0.01,y-0.01,z+0.1*s,0.135*s,0.165*s,0.125*s,12);b.ball(c,x*0.86,y-0.32*s,z*0.7,0.27*s,0.26*s,0.22*s,12)});
  }));
  const eyes=new THREE.Group();body.add(eyes);const em=glow({color:new THREE.Color(1.5,1.3,1.0),unique:true});for(const [x,y,z] of [[0,2.2,0.56],[0.42,1.85,0.62],[-0.5,1.8,0.6],[0.12,1.55,0.82],[-0.28,1.12,0.8],[0.18,0.72,0.82]])for(const s of [-1,1]){const m=new THREE.Mesh(new THREE.SphereGeometry(0.014,6,5),em);m.position.set(x+s*0.045,y+0.02,z);eyes.add(m)}
  // arms: walking on some of them, holding out the rest
  const sleeve=(k,torch)=>[shape('follow-arm'+k,b=>{b.limb(HOOD[k%7],[0,0,0],[0,-0.5,0],0.075);b.ball(HOOD[k%7],0,-0.52,0,0.08,0.08,0.08,10)}),shape('follow-fore'+k+(torch?'t':''),b=>{b.limb(HOOD[k%7],[0,0,0],[0,-0.36,0],0.062);b.limb(0xc89a78,[0,-0.38,0],[0,-0.5,0],0.036);for(let i=0;i<4;i++)b.limb(0xc89a78,[(i-1.5)*0.022,-0.5,0.01],[(i-1.5)*0.032,-0.6,torch?0.05:0.02],0.012);if(torch){b.bar(0x5a3a20,[0,-0.55,-0.12],[0,-0.55,0.42],0.02);b.ball(0x2a1a12,0,-0.55,0.44,0.045,0.045,0.06,10)}})];
  const ARMS=[[0.75,1.9,0.1,0],[-0.8,1.85,0.1,1],[0.62,1.0,0.35,2],[-0.68,0.95,0.32,3],[0.3,2.0,0.4,4],[-0.3,1.5,0.62,5],[0.5,1.45,0.5,6],[-0.85,1.4,-0.1,0],[0.85,1.3,-0.1,1],[0,0.95,0.62,2]].map(([x,y,z,k],i)=>{const legs=i===2||i===3||i>6&&i<9,torch=!legs&&i!==9,[u,f]=sleeve(k,torch),a=pivot(body,x,y,z,u),e=pivot(a,0,-0.5,0,f);return {a,e,i,legs,torch,s:Math.sign(x)||1}});
  const fires=ARMS.filter(q=>q.torch).map(q=>{const p=pivot(q.e,0,-0.55,0.46,flameMesh(0.34));return p});
  g.userData.fires=fires;
  g.userData.pose=(t,speed=0,want=0)=>{
    const p=t*(3+speed*7);body.position.y=0.07*Math.abs(Math.sin(p));body.rotation.set(0.1+0.16*speed,0.05*Math.sin(p*0.5),0.07*Math.sin(p));
    for(const {a,e,i,legs,s} of ARMS){const q=p+i*2.1;if(legs){a.rotation.set(-0.5+0.75*Math.sin(q),0,s*0.45);e.rotation.x=-0.45-0.45*Math.cos(q)}else{a.rotation.set(-1.15-0.42*want+0.2*Math.sin(q*0.6),0,s*(0.35-0.25*want)+0.14*Math.sin(q*0.43));e.rotation.x=-0.75+0.55*want+0.2*Math.sin(q*0.8+1)}}
    fires.forEach((f,i)=>{flicker(f.children[0],t+i*1.7,0.34);f.parent.getWorldQuaternion(QA);g.getWorldQuaternion(QB);f.quaternion.copy(QA.invert()).multiply(QB)});
  };
  g.userData.pose(0);return adaptPose(g,['speed','reach']);
}
/** One dropped torch, still burning: lies along x. pose(t,{lit 0..1}). */
export function droppedTorchModel(){const g=new THREE.Group();g.add(shape('dropped-torch',b=>{b.bar(0x5a3a20,[-0.18,0.03,0],[0.16,0.035,0],0.018);b.ball(0x2a1a12,0.18,0.04,0,0.05,0.035,0.035,10)}));const f=flameMesh(0.2);f.position.set(0.19,0.035,0);g.add(f);g.userData.pose=(t,lit=1)=>{f.visible=lit>0.02;flicker(f,t,0.2,lit)};return adaptPose(g,['lit'])}
