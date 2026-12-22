// Factory set pieces for the lamp works door room (src/lamp-works.js): a belt conveyor, a stamping press, a pallet of crates and the
// half-built work lamps that ride the belts. Static props are one Group each (feet at y=0, meters); the moving parts expose pose(t).
import * as THREE from 'three';
import {adaptPose} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:0.7,metalness:0.3,...o});
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,16),CYL_LO=new THREE.CylinderGeometry(1,1,1,8);
function part(parent,geo,m,x,y,z,sx,sy,sz){const p=new THREE.Mesh(geo,m);p.position.set(x,y,z);p.scale.set(sx,sy,sz);parent.add(p);return p}

// a belt conveyor along z: steel side rails on legs, rollers, a dark rubber belt whose ribs crawl when posed. len meters long, 1 m high.
// pose(t,{speed}) moves the ribs along +z at speed m/s.
export function conveyorModel({len=8,width=1.1}={}){
  const root=new THREE.Group(),ribs=new THREE.Group();
  const steel=mat(0x6e7471,{metalness:0.7,roughness:0.42}),paint=mat(0x2f5b8a,{roughness:0.55}),belt=mat(0x1b1c1d,{roughness:0.95,metalness:0}),hazard=mat(0xd8a722,{roughness:0.6,metalness:0.1});
  for(const s of [-1,1]){
    part(root,BOX,paint,s*(width/2+0.04),0.92,0,0.07,0.16,len);
    part(root,BOX,hazard,s*(width/2+0.08),0.92,0,0.005,0.05,len);
  }
  for(let z=-len/2+0.4;z<=len/2-0.39;z+=1.6)for(const s of [-1,1]){part(root,BOX,steel,s*(width/2-0.02),0.42,z,0.07,0.84,0.07);part(root,BOX,steel,0,0.22,z,width,0.05,0.05)}
  for(let z=-len/2+0.15;z<=len/2-0.14;z+=0.45)part(root,CYL_LO,steel,0,0.84,z,0.06,width-0.04,0.06).rotation.z=Math.PI/2;
  part(root,BOX,belt,0,0.9,0,width-0.06,0.025,len);
  const ribGeo=new THREE.BoxGeometry(width-0.1,0.018,0.04),n=Math.floor(len/0.35);
  for(let i=0;i<n;i++){const r=new THREE.Mesh(ribGeo,belt);r.position.set(0,0.915,-len/2+i*0.35);ribs.add(r)}
  root.add(ribs);
  for(const z of [-len/2,len/2])part(root,CYL,steel,0,0.86,z,0.12,width,0.12).rotation.z=Math.PI/2;
  root.userData.pose=(t,speed=0.4)=>{const off=((t*speed)%0.35+0.35)%0.35;ribs.position.z=off;for(const r of ribs.children)r.visible=r.position.z+off<len/2-0.02};
  root.userData.size={x:width+0.2,y:1.0,z:len};
  return adaptPose(root,['speed']);
}

// a stamping press: a heavy C-frame with a flywheel, a ram that slams down onto the die, hazard posts and a warning lamp.
// About 3 m tall, 1.6 m wide, 1.4 m deep. pose(t,{rate}) cycles the ram (strokes per second).
export function stampPressModel({seed=0}={}){
  const root=new THREE.Group(),ram=new THREE.Group(),wheel=new THREE.Group();
  const r=mulberry32(seed+11);
  const frame=mat([0x5b6b47,0x6b4b3a,0x4a5560][(r()*3)|0],{roughness:0.62,metalness:0.45}),steel=mat(0x8b9190,{metalness:0.8,roughness:0.35}),dark=mat(0x1e2020,{metalness:0.5}),hazard=mat(0xd8a722,{roughness:0.6,metalness:0.1});
  part(root,BOX,dark,0,0.12,0,1.6,0.24,1.4);
  part(root,BOX,frame,0,0.62,-0.1,1.3,0.76,1.0);
  part(root,BOX,frame,0,1.7,-0.5,1.3,2.0,0.4);
  part(root,BOX,frame,0,2.75,-0.1,1.4,0.5,1.1);
  part(root,BOX,steel,0,1.03,0.05,0.9,0.06,0.7);
  root.add(ram);ram.position.set(0,2.2,0.05);
  part(ram,BOX,steel,0,0,0,0.85,0.5,0.65);
  part(ram,CYL_LO,steel,0,0.45,0,0.12,0.6,0.12);
  for(const s of [-1,1])for(let i=0;i<4;i++)part(ram,BOX,i%2?hazard:dark,s*0.43,-0.15+i*0.1,0.33,0.02,0.1,0.02);
  root.add(wheel);wheel.position.set(0.76,2.75,-0.3);
  part(wheel,CYL,dark,0,0,0,0.55,0.14,0.55).rotation.z=Math.PI/2;
  for(let i=0;i<4;i++){const s=part(wheel,BOX,steel,0.08,0,0,0.02,1.0,0.07);s.rotation.x=i*Math.PI/4}
  for(const s of [-1,1]){part(root,CYL_LO,hazard,s*0.95,0.5,0.75,0.05,1.0,0.05);part(root,CYL_LO,dark,s*0.95,1.02,0.75,0.06,0.04,0.06)}
  const lampMat=new THREE.MeshStandardMaterial({color:0xff6a3a,emissive:0xff3a10,emissiveIntensity:0.4,roughness:0.3});
  part(root,new THREE.SphereGeometry(1,10,8),lampMat,-0.5,3.05,-0.1,0.08,0.08,0.08);
  let ph=r();
  root.userData.pose=(t,rate=0.45)=>{
    const c=((t*rate+ph)%1+1)%1,down=c<0.12?Math.sin(c/0.12*Math.PI/2):c<0.22?1:c<0.6?1-(c-0.22)/0.38:0;
    ram.position.y=2.2-down*0.85;wheel.rotation.x=t*rate*TAU;lampMat.emissiveIntensity=down>0.95?2.4:0.4;
  };
  root.userData.size={x:1.6,y:3.0,z:1.4};
  return adaptPose(root,['rate']);
}

// a pallet stacked with stenciled crates; seed varies the stack (2 to 3 high). Footprint 1.3 m square.
export function crateStackModel({seed=0}={}){
  const root=new THREE.Group(),r=mulberry32(seed*7+3);
  const wood=mat(0x8a6a44,{roughness:0.9,metalness:0}),slat=mat(0x5e4529,{roughness:0.95,metalness:0}),stamp=mat(0x2b2b2b,{roughness:0.9,metalness:0});
  part(root,BOX,slat,0,0.07,0,1.3,0.14,1.3);
  const h=2+(r()<0.5?1:0);let y=0.14;
  for(let i=0;i<h;i++){
    const s=0.6,ox=(r()-0.5)*0.06;
    for(const [dx,dz] of [[-0.32,-0.32],[0.32,-0.32],[-0.32,0.32],[0.32,0.32]]){
      if(i===h-1&&r()<0.25)continue;
      const c=part(root,BOX,wood,dx+ox,y+s/2,dz,s,s,s);c.rotation.y=(r()-0.5)*0.08;
      part(root,BOX,stamp,dx+ox+(dx>0?0.301:-0.301),y+s/2,dz,0.005,0.18,0.3);
    }
    y+=s;
  }
  root.userData.size={x:1.3,y,z:1.3};
  return root;
}

// a half-built work lamp riding the belt: a weighted base, a two-bar arm and a round reflector shade with no bulb yet.
export function workLampBlankModel({seed=0}={}){
  const root=new THREE.Group(),r=mulberry32(seed+5);
  const color=[0x9aa3a0,0x7d2f2a,0x2d4f6e,0xc9b27a][(r()*4)|0];
  const shell=mat(color,{metalness:0.55,roughness:0.4}),steel=mat(0x9a9d9b,{metalness:0.8,roughness:0.3});
  part(root,CYL,shell,0,0.03,0,0.13,0.06,0.13);
  const arm=part(root,CYL_LO,steel,0,0.18,0,0.012,0.3,0.012);arm.rotation.z=0.3;
  const arm2=part(root,CYL_LO,steel,-0.07,0.42,0,0.012,0.26,0.012);arm2.rotation.z=-0.6;
  const shade=part(root,new THREE.CylinderGeometry(0.02,0.11,0.12,14,1,true),shell,0.02,0.52,0,1,1,1);shade.material=mat(color,{metalness:0.55,roughness:0.4,side:THREE.DoubleSide});shade.rotation.z=-1.1;
  return root;
}
