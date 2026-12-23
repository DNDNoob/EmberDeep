// Creature models: one home for every animal and monster that more than one scene builds (rooms, the Mob Archive, game.js).
// Each builder returns a THREE.Group with userData.pose(...) where it animates. pose takes the standard options form pose(t,{speed,state,
// attack,fallen,...extra}) as well as the old positional form (see adaptPose in src/lib/anim.js and docs/mobs.md). Build exactly as the rooms do: scene.add(fooModel()).
// Materials come from src/lib/materials.js or are per model; the stillwood animals merge rigid parts with batch().
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {mergeStatic} from '../lib/batch.js';
import {drain} from '../sculpt.js';
export {sdfBirdModel} from './sdf-bird.js';
export {sdfRaccoonModel} from './sdf-raccoon.js';

// ---- private-ish helpers shared with src/stillwood-detail.js (its scenery builds from the same kit) ----
export const material=(color,extra)=>new THREE.MeshStandardMaterial({color,roughness:0.87,...extra});
export const group=(parent,x=0,y=0,z=0)=>{
  const g=new THREE.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
};
export function mesh(parent,geometry,mat,x,y,z,sx=1,sy=1,sz=1){
  const m=new THREE.Mesh(geometry,mat);
  m.position.set(x,y,z);
  m.scale.set(sx,sy,sz);
  parent.add(m);
  return m;
}

// Merge rigid parts by material while leaving wings, limbs and tails free to move.
export function batch(root){
  root.updateMatrixWorld(true);
  const bins=new Map(),originals=new Set(),result=new THREE.Group();
  root.traverse(m=>{
    if(!m.isMesh)return;
    if(!bins.has(m.material))bins.set(m.material,[]);
    bins.get(m.material).push(m);
    originals.add(m.geometry);
  });
  const v=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();
  for(const [mat,parts] of bins){
    const length=parts.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count),0)*3;
    const positions=new Float32Array(length),normals=new Float32Array(length);
    const colors=mat.vertexColors?new Float32Array(length):null;
    let offset=0;
    for(const {geometry,matrixWorld} of parts){
      const {position,normal,color}=geometry.attributes,index=geometry.index;
      normalMatrix.getNormalMatrix(matrixWorld);
      for(let i=0,count=index?.count??position.count;i<count;i++,offset+=3){
        const k=index?index.array[i]:i;
        v.fromBufferAttribute(position,k).applyMatrix4(matrixWorld).toArray(positions,offset);
        v.fromBufferAttribute(normal,k).applyNormalMatrix(normalMatrix).toArray(normals,offset);
        if(colors)v.fromBufferAttribute(color,k).toArray(colors,offset);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    if(colors)g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    result.add(new THREE.Mesh(g,mat));
  }
  for(const geo of originals)geo.dispose();
  return result;
}

export function disposeModel(root){
  const geometries=new Set(),materials=new Set();
  root.traverse(m=>{if(m.isMesh){geometries.add(m.geometry);materials.add(m.material)}});
  for(const g of geometries)g.dispose();
  for(const m of materials)m.dispose();
  root.removeFromParent();
}

// ---- Still Wood animals ----
export function frogModel(){
  const root=new THREE.Group(),body=new THREE.Group(),throat=new THREE.Group();
  const olive=material(0x70894a),lime=material(0xa8aa5d),back=material(0x435a33),cream=material(0xc8c187),gold=material(0xc6a64b),black=material(0x26231c);
  const orb=new THREE.SphereGeometry(1,12,8);
  const shape=(p,m,x,y,z,a,b,c)=>mesh(p,orb,m,x,y,z,a,b,c);
  shape(body,olive,0,0.09,-0.03,0.112,0.079,0.142);
  shape(body,lime,0,0.106,0.075,0.103,0.071,0.096);
  shape(body,back,0,0.092,0.149,0.083,0.014,0.012);
  shape(throat,cream,0,0.061,0.119,0.081,0.036,0.049);
  for(const s of [-1,1]){
    shape(body,back,s*0.079,0.146,0.106,0.039,0.041,0.043);
    shape(body,gold,s*0.086,0.16,0.135,0.028,0.028,0.017);
    shape(body,black,s*0.087,0.164,0.15,0.02,0.009,0.008);
    shape(body,olive,s*0.116,0.065,-0.036,0.046,0.059,0.094).rotation.y=s*0.29;
    shape(body,lime,s*0.085,0.038,-0.084,0.072,0.024,0.038);
    shape(body,back,s*0.084,0.041,0.085,0.027,0.069,0.027).rotation.x=-0.45;
    for(let i=0;i<3;i++)shape(body,lime,s*(0.069+i*0.017),0.019,0.118+i*0.013,0.008,0.009,0.032);
    for(let i=0;i<3;i++)shape(body,back,s*(0.037+i*0.021),0.157-i*0.014,-0.062-i*0.019,0.019-i*0.002,0.01,0.015);
  }
  const vocal=batch(throat),torso=batch(body);
  vocal.position.y=torso.position.y=0.024;
  root.add(torso,vocal);
  root.userData.pose=(t,hop=0)=>{
    vocal.scale.y=1+Math.pow(0.5+0.5*Math.sin(t*3.2),4)*0.23;
    root.rotation.x=hop*0.21;
  };
  return adaptPose(root,['hop']);
}

export function fishModel(){
  const root=new THREE.Group(),body=new THREE.Group(),tail=new THREE.Group();
  const tan=material(0xc49c57,{roughness:0.62}),light=material(0xe2c692,{roughness:0.72}),brown=material(0x745d39),eye=material(0x272724);
  const orb=new THREE.SphereGeometry(1,14,10);
  mesh(body,orb,tan,0,0,0.015,0.065,0.094,0.24);
  mesh(body,orb,brown,0,0.054,-0.026,0.057,0.046,0.172);
  mesh(body,orb,light,0,-0.044,0.027,0.058,0.048,0.171);
  mesh(body,orb,tan,0,0.009,0.163,0.059,0.064,0.091);
  for(const s of [-1,1]){
    mesh(body,orb,eye,s*0.051,0.03,0.197,0.014,0.017,0.017);
    mesh(body,orb,brown,s*0.058,0.007,0.117,0.007,0.052,0.017).rotation.x=-0.25;
    mesh(body,orb,light,s*0.07,-0.018,0.025,0.052,0.011,0.071).rotation.y=s*0.5;
    for(let i=0;i<5;i++)mesh(body,orb,brown,s*(0.063-i*0.003),0.017+i*0.007,0.09-i*0.042,0.005,0.01,0.019);
  }
  const fin=(g,m,points)=>{
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    geom.computeVertexNormals();g.add(new THREE.Mesh(geom,m));
  };
  const finMat=material(0xaa8547,{side:THREE.DoubleSide});
  fin(body,finMat,[[0,0.073,0.08],[0,0.14,-0.038],[0,0.064,-0.158]]);
  fin(tail,finMat,[[0,0,0.021],[0,-0.104,-0.13],[0,-0.013,-0.091],[0,0,0.021],[0,0.013,-0.09],[0,0.101,-0.147],[0,0,0.021],[0,-0.014,-0.091],[0,0.014,-0.091]]);
  const fluke=batch(tail);fluke.position.z=-0.211;
  root.add(batch(body),fluke);
  root.userData.pose=t=>{fluke.rotation.y=0.49*Math.sin(t*9);root.rotation.z=0.075*Math.sin(t*5)};
  return adaptPose(root,[]);
}

export function squirrelModel(){
  const root=new THREE.Group(),body=new THREE.Group(),tail=new THREE.Group();
  const russet=material(0x9b4c28),cream=material(0xe1bd87),dark=material(0x2b1c17),nut=material(0x6c4421);
  const sphere=new THREE.SphereGeometry(1,12,8),tailGeo=sphere.clone();
  const fur=(p,m,x,y,z,a,b,c)=>mesh(p,p===tail?tailGeo:sphere,m,x,y,z,a,b,c);
  fur(body,russet,0,0.2,0,0.114,0.18,0.12).rotation.x=-0.22;
  fur(body,cream,0,0.2,0.08,0.076,0.128,0.059);
  fur(body,russet,0,0.35,0.079,0.096,0.09,0.095);
  fur(body,cream,0,0.321,0.15,0.065,0.047,0.055);
  fur(body,dark,0,0.337,0.195,0.025,0.017,0.017);
  for(const side of [-1,1]){
    fur(body,russet,side*0.063,0.416,0.058,0.031,0.066,0.024).rotation.z=-side*0.18;
    fur(body,cream,side*0.063,0.424,0.074,0.015,0.043,0.009);
    fur(body,dark,side*0.077,0.368,0.136,0.019,0.021,0.016);
    fur(body,cream,side*0.084,0.376,0.146,0.006,0.006,0.005);
    fur(body,russet,side*0.085,0.075,0.018,0.058,0.066,0.085);
    fur(body,cream,side*0.085,0.027,0.08,0.039,0.027,0.063);
    fur(body,russet,side*0.052,0.222,0.122,0.028,0.065,0.03).rotation.x=-0.67;
  }
  fur(body,nut,0,0.233,0.168,0.033,0.045,0.028);
  const tailFur=material(0xa6572e),tailTip=material(0xc37742);
  // A tapered, curled silhouette, with overlapping tufts along the curve.
  for(const [y,z,w,h,d,tilt] of [[0.08,-0.16,0.062,0.082,0.14,0.54],[0.2,-0.27,0.091,0.16,0.099,0.44],[0.34,-0.31,0.113,0.172,0.108,0.02],[0.46,-0.26,0.1,0.12,0.1,-0.62],[0.51,-0.18,0.056,0.068,0.101,-0.78]]){
    fur(tail,y>0.42?tailTip:tailFur,0,y,z,w,h,d).rotation.x=tilt;
  }
  const torso=batch(body),brush=batch(tail);
  brush.position.y=0.028;
  root.add(torso,brush);
  root.userData.pose=t=>{
    torso.rotation.x=0.028*Math.sin(t*4);
    brush.rotation.z=0.2*Math.sin(t*2.7);
    brush.rotation.x=0.11*Math.sin(t*3.4);
  };
  return adaptPose(root,[]);
}

export function foxModel(){
  const root=new THREE.Group(),body=new THREE.Group();
  const red=material(0xb9582c),back=material(0x93401e),white=material(0xe9d9bc),dark=material(0x332823);
  const orb=new THREE.SphereGeometry(1,12,8);
  const shape=(p,m,x,y,z,a,b,c)=>mesh(p,orb,m,x,y,z,a,b,c);
  shape(body,back,0,0.44,-0.07,0.185,0.18,0.385);
  shape(body,red,0,0.48,0.07,0.185,0.175,0.34);
  shape(body,white,0,0.395,0.17,0.15,0.13,0.26);
  shape(body,red,0,0.53,0.32,0.155,0.198,0.161).rotation.x=0.34;
  shape(body,white,0,0.525,0.412,0.137,0.094,0.152);
  shape(body,red,0,0.605,0.409,0.138,0.119,0.149);
  shape(body,red,0,0.566,0.534,0.079,0.058,0.111);
  shape(body,dark,0,0.554,0.627,0.047,0.032,0.033);
  const ears=new THREE.ConeGeometry(1,1,4);
  for(const s of [-1,1]){
    shape(body,dark,s*0.109,0.634,0.497,0.023,0.019,0.022);
    shape(body,white,s*0.125,0.638,0.506,0.006,0.006,0.006);
    mesh(body,ears,back,s*0.105,0.756,0.371,0.078,0.208,0.065).rotation.z=-s*0.14;
    mesh(body,ears,white,s*0.106,0.762,0.402,0.046,0.13,0.029).rotation.z=-s*0.14;
  }
  const legs=[];
  for(const s of [-1,1])for(const z of [0.245,-0.285]){
    const leg=new THREE.Group();
    shape(leg,red,0,-0.116,0,0.066,z<0?0.156:0.143,0.077);
    shape(leg,dark,0,-0.269,0.015,0.043,0.119,0.043);
    shape(leg,dark,0,-0.347,0.047,0.048,0.042,0.066);
    const limb=batch(leg);
    limb.position.set(s*0.116,0.39,z);
    legs.push(limb);root.add(limb);
  }
  const tail=new THREE.Group();
  shape(tail,back,0,-0.09,-0.24,0.122,0.106,0.28).rotation.x=-0.32;
  shape(tail,red,0,-0.156,-0.39,0.116,0.106,0.22).rotation.x=-0.19;
  shape(tail,white,0,-0.192,-0.552,0.072,0.074,0.14).rotation.x=-0.08;
  const brush=batch(tail);
  brush.position.set(0,0.47,-0.305);
  root.add(batch(body),brush);
  root.userData.pose=(t,run=0.5)=>{
    for(let i=0;i<legs.length;i++)legs[i].rotation.x=Math.sin(t*(5+4*run)+(i===0||i===3?0:Math.PI))*(0.08+run*0.54);
    brush.rotation.y=0.18*Math.sin(t*4.1);brush.rotation.x=0.095*Math.cos(t*5);
  };
  return adaptPose(root,['speed']);
}

export function bunnyModel(){
  const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group();
  const fur=material(0x987b63),cream=material(0xe0c7a7),pink=material(0xb77e74),dark=material(0x302726);
  const orb=new THREE.SphereGeometry(1,12,8);
  const shape=(p,m,x,y,z,a,b,c)=>mesh(p,orb,m,x,y,z,a,b,c);
  shape(body,fur,0,0.203,-0.071,0.149,0.163,0.206);
  shape(body,fur,0,0.205,0.067,0.111,0.128,0.13);
  shape(body,cream,0,0.221,-0.267,0.07,0.067,0.074);
  shape(head,fur,0,0.03,0.012,0.106,0.102,0.114);
  shape(head,cream,0,0.001,0.086,0.082,0.053,0.053);
  shape(head,pink,0,0.018,0.134,0.02,0.013,0.011);
  for(const s of [-1,1]){
    shape(body,fur,s*0.106,0.117,-0.083,0.069,0.1,0.133);
    shape(body,cream,s*0.097,0.032,-0.029,0.042,0.035,0.093);
    shape(body,fur,s*0.06,0.049,0.135,0.038,0.044,0.057);
    shape(head,dark,s*0.083,0.051,0.082,0.023,0.027,0.016);
    shape(head,cream,s*0.091,0.06,0.092,0.006,0.006,0.004);
    shape(head,fur,s*0.057,0.208,-0.015,0.039,0.137,0.029).rotation.z=-s*0.19;
    shape(head,pink,s*0.061,0.212,0.005,0.025,0.098,0.013).rotation.z=-s*0.19;
  }
  const ears=batch(head);
  ears.position.set(0,0.291,0.137);
  root.add(batch(body),ears);
  root.userData.pose=(t,run=0)=>{
    ears.rotation.y=Math.sin(t*2.65)*0.21;
    ears.rotation.x=0.085*Math.sin(t*4.3)+run*0.16;
  };
  return adaptPose(root,['speed']);
}

export function beeModel(){
  const root=new THREE.Group(),body=new THREE.Group();
  const gold=material(0xe6a637),black=material(0x392619),eye=material(0x181619);
  const wingMat=material(0xe5f3ec,{roughness:0.34,transparent:true,opacity:0.8,depthWrite:false});
  const sphere=new THREE.SphereGeometry(1,10,8);
  const abdomen=new THREE.SphereGeometry(1,16,12);
  // Paint the stripes on the abdomen itself so its silhouette stays smooth.
  const striped=abdomen.toNonIndexed(),colors=[];
  abdomen.dispose();
  const pos=striped.attributes.position;
  for(let i=0;i<pos.count;i+=3){
    const y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
    const color=(y>-0.78&&y<-0.44||y>-0.21&&y<0.21||y>0.45&&y<0.73?black:gold).color;
    for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
  }
  striped.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const stripes=new THREE.Mesh(striped,material(0xffffff,{vertexColors:true}));
  stripes.scale.set(0.053,0.084,0.055);
  stripes.rotation.x=Math.PI/2;
  stripes.position.z=-0.052;
  root.add(stripes);
  mesh(body,sphere,black,0,0,0.009,0.047,0.047,0.045);
  mesh(body,sphere,gold,0,0.024,0.012,0.04,0.023,0.042);
  mesh(body,sphere,black,0,0,0.053,0.034,0.035,0.032);
  const wings=[];
  for(const s of [-1,1]){
    mesh(body,sphere,eye,s*0.025,0.007,0.069,0.014,0.019,0.013);
    mesh(body,sphere,black,s*0.018,0.037,0.068,0.004,0.028,0.005).rotation.z=-s*0.37;
    mesh(body,sphere,black,s*0.026,0.059,0.068,0.007,0.007,0.007);
    for(let k=0;k<3;k++)mesh(body,sphere,black,s*0.041,-0.034,0.031-k*0.031,0.025,0.005,0.006).rotation.z=-s*0.55;
    const wing=group(root,s*0.027,0.031,0.004);
    mesh(wing,sphere.clone(),wingMat,s*0.061,0,-0.019,0.077,0.004,0.026).rotation.y=s*0.28;
    mesh(wing,sphere.clone(),wingMat,s*0.037,0,-0.044,0.05,0.003,0.018).rotation.y=s*0.5;
    wings.push(wing);
  }
  root.add(batch(body));
  root.userData.pose=t=>{
    const flap=0.28+0.7*Math.sin(t*47);
    wings[0].rotation.z=-flap;
    wings[1].rotation.z=flap;
  };
  return adaptPose(root,[]);
}

// ---- Still Wood honey encounter and its loot ----
function shirtModel(loose=false){
  const g=new THREE.Group(),cloth=material(0xa83224),hem=material(0xe07543),seam=material(0x63251e),metal=material(0xc68b46,{metalness:0.25});
  const orb=new THREE.SphereGeometry(1,12,8),ring=new THREE.TorusGeometry(1,0.065,5,20);
  const profile=[[0.44,-0.48],[0.49,-0.43],[0.5,-0.22],[0.49,0.03],[0.45,0.21],[0.35,0.37],[0.22,0.42]]
    .map(([r,y])=>new THREE.Vector2(r,y));
  const fabric=new THREE.LatheGeometry(profile,22);fabric.scale(1,1,0.73);
  mesh(g,fabric,cloth,0,0,0);
  mesh(g,ring,hem,0,0.41,0,0.223,0.164,0.36).rotation.x=Math.PI/2;
  mesh(g,ring,seam,0,-0.44,0,0.484,0.353,0.28).rotation.x=Math.PI/2;
  mesh(g,orb,seam,0,-0.13,0.356,0.021,0.33,0.018);
  mesh(g,new THREE.BoxGeometry(1,1,1),hem,0.19,-0.04,0.33,0.14,0.128,0.024).rotation.y=0.29;
  for(let i=0;i<4;i++)mesh(g,orb,metal,0,0.16-i*0.15,0.374,0.022,0.021,0.014);
  if(loose)for(const side of [-1,1]){
    mesh(g,orb,cloth,side*0.44,0.19,0,0.23,0.15,0.16).rotation.z=-side*0.52;
    mesh(g,orb,hem,side*0.57,0.09,0,0.11,0.115,0.148).rotation.z=-side*0.52;
  }
  return g;
}

function jarModel(){
  const g=new THREE.Group(),orb=new THREE.SphereGeometry(1,14,10),rim=new THREE.CylinderGeometry(1,1,1,14);
  const crock=material(0x835230),honey=material(0xf4ab33,{emissive:0x69380b,emissiveIntensity:0.48}),rope=material(0xf0c888);
  mesh(g,orb,crock,0,0,0,0.22,0.24,0.21);
  mesh(g,rim,crock,0,0.16,0,0.133,0.15,0.133);
  mesh(g,rim,rope,0,0.23,0,0.148,0.04,0.148);
  mesh(g,orb,honey,0,0.249,0,0.119,0.027,0.118);
  mesh(g,orb,honey,0.09,0.106,0.101,0.049,0.108,0.037);
  return g;
}

function glassesModel(){
  const g=new THREE.Group(),lens=new THREE.IcosahedronGeometry(1,1),ring=new THREE.TorusGeometry(1,0.14,5,12);
  const amber=material(0xdb9724,{metalness:0.28,emissive:0xa25704,emissiveIntensity:0.35}),dark=material(0x31251e);
  mesh(g,new THREE.BoxGeometry(1,1,1),dark,0,0,0,0.51,0.07,0.065);
  for(const side of [-1,1]){
    mesh(g,ring,dark,side*0.16,0,0,0.142,0.112,0.09);
    mesh(g,lens,amber,side*0.16,0,0.032,0.134,0.105,0.067);
  }
  return g;
}

export function honeyBearModel(){
  const root=new THREE.Group(),torso=group(root,0,1.02,0),head=group(torso,0,0.57,0.02);
  const orb=new THREE.SphereGeometry(1,18,12);
  const fur=material(0xd9a633),gold=material(0xf2c85e),warm=material(0xad7331),ink=material(0x252020);
  const red=material(0xb23425,{emissive:0x751708,emissiveIntensity:0.16});
  const eyes=[],arms=[],legs=[];
  mesh(torso,orb,fur,0,-0.09,0,0.53,0.53,0.37);
  mesh(torso,orb,gold,0,-0.25,0.24,0.32,0.29,0.14);
  const shirt=shirtModel();shirt.position.y=0.12;shirt.scale.set(1.13,0.74,1.23);torso.add(shirt);
  mesh(head,orb,fur,0,0.13,0,0.43,0.38,0.35);
  mesh(head,orb,warm,0,-0.01,0.282,0.28,0.153,0.153);
  const mouth=mesh(head,orb,ink,0,-0.064,0.354,0.106,0.047,0.053);
  mesh(head,orb,gold,0,0.016,0.365,0.243,0.127,0.135);
  mesh(head,orb,ink,0,0.07,0.485,0.109,0.065,0.041);
  for(const s of [-1,1]){
    mesh(head,orb,fur,s*0.34,0.37,-0.02,0.137,0.151,0.098);
    mesh(head,orb,warm,s*0.346,0.39,0.041,0.09,0.096,0.046);
    mesh(head,orb,warm,s*0.175,0.208,0.281,0.112,0.077,0.053).rotation.z=s*0.18;
    eyes.push(mesh(head,orb,ink,s*0.158,0.174,0.327,0.041,0.045,0.024));
    const a=group(torso,s*0.43,0.24,0.025),l=group(root,s*0.25,0.66,0);
    mesh(a,orb,red,0,-0.1,0,0.189,0.224,0.19);
    mesh(a,orb,fur,s*0.045,-0.31,0.03,0.123,0.22,0.13);
    mesh(a,orb,gold,s*0.065,-0.477,0.088,0.145,0.132,0.143);
    mesh(l,orb,fur,0,-0.21,0,0.164,0.29,0.172);
    mesh(l,orb,warm,0,-0.52,0.083,0.185,0.137,0.225);
    arms.push(a);legs.push(l);
  }
  const pupil=material(0xff3024,{emissive:0xff1205,emissiveIntensity:1.8}),jar=jarModel();
  jar.position.set(-0.07,-0.40,0.225);jar.rotation.x=-0.35;arms[0].add(jar);
  root.userData.pose=(t,pace=0.58,rage=false,attack=0,fallen=0,carrying=true,spitting=0,offering=0,speaking=false)=>{
    const gait=t*8.6;
    torso.position.y=1.02+Math.abs(Math.sin(gait))*pace*0.11;
    torso.rotation.set(-0.12*pace-0.25*attack,Math.sin(gait)*0.1*pace,Math.cos(gait)*0.09*pace);
    head.rotation.set(spitting*0.26,-0.12*Math.sin(t*2.5)*(1-attack),0.04*Math.sin(t*4));
    mouth.scale.y=0.047+spitting*0.09+(speaking?0.035*Math.abs(Math.sin(t*10)):0);
    for(let i=0;i<2;i++){
      const step=Math.sin(gait+i*Math.PI)*pace;
      arms[i].rotation.set(-step*0.73-attack*(i?1.83:1.12)-(i===0&&carrying?0.65+offering*0.62:0),0,(i*2-1)*(0.12+attack*0.37));
      legs[i].rotation.x=step*0.68;
      eyes[i].material=rage?pupil:ink;
    }
    jar.visible=carrying;
    root.rotation.z=fallen*Math.PI*0.48;
    root.position.y-=fallen*0.09;
  };
  root.userData.dispose=()=>{for(const eye of eyes)eye.material=ink;pupil.dispose();disposeModel(root)};
  return adaptPose(root,['speed','rage','attack','fallen','carrying','spitting','offering','speaking']);
}

export function queenBeeModel(workerScale=1.35){
  const root=beeModel(),orb=new THREE.SphereGeometry(1,10,7);
  const chitin=material(0x704019),amber=material(0xffb33d,{emissive:0xf18513,emissiveIntensity:0.46});
  const horn=new THREE.ConeGeometry(1,1,7);
  for(const s of [-1,1]){
    mesh(root,orb,amber,s*0.029,0.011,0.082,0.014,0.023,0.009);
    mesh(root,horn,chitin,s*0.018,0.052,0.048,0.008,0.04,0.008).rotation.z=s*0.22;
    mesh(root,orb,chitin,s*0.033,-0.046,0.057,0.013,0.025,0.013).rotation.z=s*0.53;
  }
  mesh(root,horn,chitin,0,0,-0.146,0.01,0.041,0.01).rotation.x=-Math.PI/2;
  root.scale.setScalar(workerScale*4);
  return root;
}

export function honeyLootModel(){
  const root=new THREE.Group();
  const shirt=shirtModel(true),jar=jarModel(),glasses=glassesModel();
  shirt.name='shirt';jar.name='jar';glasses.name='glasses';
  shirt.position.x=-0.32;shirt.scale.setScalar(0.63);jar.position.x=0.25;
  glasses.position.y=0.26;glasses.scale.setScalar(1.55);
  root.add(shirt,jar,glasses);return root;
}

// ---- goose, drone goose, moose (Moose Defense and the Mob Archive) ----
function meshAt(group,geometry,material,x,y,z) {
  const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);group.add(m);return m;
}

export function gooseModel(){
  const root=new THREE.Group(),ball=new THREE.IcosahedronGeometry(1,1);
  const neck=new THREE.Group();neck.position.set(0,.36,.13);root.add(neck);
  const mat=color=>mats.cloth({color,roughness:.9,flatShading:true});
  const gray=mat(0x81745d),wing=mat(0x5e5346),black=mat(0x262629),white=mat(0xf0e7d4);
  const part=(m,x,y,z,sx,sy,sz,parent=root)=>{
    const p=meshAt(parent,ball,m,x,y,z);p.scale.set(sx,sy,sz);return p;
  };
  part(gray,0,.32,-.09,.24,.23,.38);
  part(black,0,.31,-.43,.12,.10,.19);
  part(black,0,.22,.05,.095,.31,.11,neck).rotation.x=.28;
  part(black,0,.48,.15,.12,.14,.15,neck);
  part(black,0,.47,.305,.066,.045,.09,neck);
  const wings=[];
  for(const side of [-1,1]){
    part(white,side*.094,.43,.146,.035,.060,.082,neck);
    const joint=new THREE.Group();joint.position.set(side*.165,.36,-.17);root.add(joint);
    part(wing,0,0,0,.10,.16,.29,joint).rotation.x=-.18;
    wings.push({joint,side});
  }
  const feet=[-.10,.10].map(x=>part(black,x,.09,.015,.057,.065,.126));
  root.userData.pose=(time,slow,flying=false)=>{
    wings.forEach(({joint,side})=>{
      joint.children[0].scale.x=flying?.36:.10;
      joint.children[0].position.x=flying?side*.24:0;
      joint.rotation.z=flying?side*Math.sin(time*19)*.74:0;
    });
    feet.forEach((foot,i)=>{
      const step=Math.sin(time*(slow?11:20)+i*Math.PI);
      foot.position.z=flying?-.13:.015+step*.105;
      foot.position.y=flying?.16:.07+Math.max(0,step)*.06;
    });
  };
  root.userData.neck=neck;
  return adaptPose(root,['slow','flying']);
}

export function scoutGooseModel(){
  const root=gooseModel(),blade=new THREE.BoxGeometry(1,1,1);
  const metal=mats.metal({color:0x414b58,metalness:.55,roughness:.43});
  const paint=mats.metal({color:0xe4b04d,metalness:.32,roughness:.4});
  const light=mats.glow({color:0x51eaff});
  const block=(parent,mat,x,y,z,sx,sy,sz)=>{
    const o=meshAt(parent,blade,mat,x,y,z);o.scale.set(sx,sy,sz);return o;
  };
  block(root,paint,0,.65,-.1,.36,.23,.34);
  block(root,light,0,.67,.08,.20,.07,.04);
  const rotors=[];
  for(const x of [-.44,.44])for(const z of [-.48,.23]){
    const arm=block(root,metal,x*.5,.67,(z-.10)*.5,.65,.065,.065);
    arm.rotation.y=-Math.atan2(z+.10,x);
    block(root,paint,x,.69,z,.14,.12,.14);
    const hub=new THREE.Group();root.add(hub);hub.position.set(x,.79,z);
    block(hub,metal,0,0,0,.45,.025,.060);rotors.push(hub);
  }
  root.userData.pose=time=>{
    rotors.forEach((hub,i)=>hub.rotation.y=time*(i%2===0?33:-33)+i);
    root.userData.neck.rotation.x=1.85+Math.sin(time*5)*.13;
    root.userData.neck.rotation.z=Math.sin(time*4)*.12;
  };
  return adaptPose(root,[]);
}

export function mooseModel(zombie=false) {
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const mat=(c)=>mats.cloth({color:c,roughness:.86,flatShading:true});
  const coat=mat(zombie?0x51664e:0x634538),dark=mat(zombie?0x263c32:0x352620),tan=mat(zombie?0x98a694:0xb38c69);
  const eye=new THREE.MeshStandardMaterial({color:zombie?0x9cf87f:0x24201d,emissive:zombie?0x426829:0x000000,roughness:.5});
  const ball=new THREE.IcosahedronGeometry(1,1),cube=new THREE.BoxGeometry(1,1,1);
  const part=(parent,g,m,x,y,z,sx,sy,sz)=>{
    const o=meshAt(parent,g,m,x,y,z);o.scale.set(sx,sy,sz);return o;
  };
  part(body,ball,coat,0,.97,-.10,.40,.43,.79);
  part(body,ball,dark,0,1.13,.39,.35,.40,.42);
  part(body,ball,coat,0,1.43,.56,.28,.49,.25).rotation.x=.53;
  part(body,ball,dark,0,1.55,.83,.26,.30,.32);
  part(body,ball,coat,0,1.43,1.06,.24,.23,.37);
  part(body,ball,dark,0,1.45,1.32,.22,.17,.13);
  part(body,ball,dark,0,1.03,-.79,.16,.13,.22);
  const legs=[];
  for(const side of [-1,1]){
    part(body,ball,coat,side*.28,1.75,.72,.16,.09,.15).rotation.z=side*.5;
    part(body,ball,eye,side*.236,1.62,.99,.042,.045,.042);
    const rack=new THREE.Group();rack.position.set(side*.20,1.76,.69);
    rack.rotation.z=-side*.27;body.add(rack);
    part(rack,cube,tan,side*.20,.16,0,.46,.065,.08).rotation.z=side*.56;
    part(rack,ball,tan,side*.50,.32,-.03,.30,.22,.075).rotation.z=side*.45;
    for(let i=0;i<4;i++){
      const tine=part(rack,new THREE.ConeGeometry(.070,.28+i*.025,5),tan,side*(.31+i*.156),.47+i*.046,-.035,1,1,1);
      tine.rotation.z=-side*(.14+i*.16);
    }
    for(const z of [-.58,.45]){
      const hip=new THREE.Group();hip.position.set(side*.25,.81,z);root.add(hip);
      part(hip,cube,coat,0,-.22,0,.15,.49,.17);
      part(hip,cube,dark,0,-.64,0,.10,.38,.105);
      part(hip,cube,dark,0,-.787,.03,.16,.105,.19);
      legs.push({hip,phase:(side===1)===(z>0)?0:Math.PI});
    }
  }
  if(zombie){
    part(body,cube,dark,0,1.28,-.21,.57,.1,.56);
    for(const side of [-1,1])part(body,cube,tan,side*.30,1.1,-.25,.07,.32,.19);
  }
  const tints=[[coat,0x634538,0x51664e],[dark,0x352620,0x263c32],[tan,0xb38c69,0x98a694],[eye,0x24201d,0x9cf87f]]
    .map(([m,from,to])=>[m,new THREE.Color(from),new THREE.Color(to)]);
  const glow=new THREE.Color(0x74c344);
  root.userData.tint=factor=>{
    for(const [m,a,b] of tints)m.color.lerpColors(a,b,factor);
    eye.emissive.copy(glow).multiplyScalar(THREE.MathUtils.smoothstep(factor,.48,1)*.68);
  };
  root.userData.pose=(t,gait,fallen=0)=>{
    const stride=t*10;
    body.position.y=Math.abs(Math.sin(stride))*.055*gait;
    for(const {hip,phase} of legs)hip.rotation.x=Math.sin(stride+phase)*.43*gait;
    root.rotation.z=-1.16*fallen;
    root.position.y=.25*fallen;
  };
  return adaptPose(root,['speed','fallen']);
}

// Aurelia wildlife, modeled in meters with forward along +X.
function aerialStrand(parent,points,radius,material){
  const curve=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
  return mesh(parent,new THREE.TubeGeometry(curve,18,radius,5),material,0,0,0);
}

export function cloudbackModel(){
  const root=new THREE.Group();
  const body=group(root);
  const bladder=new THREE.SphereGeometry(1,52,28);
  const positions=bladder.attributes.position,colors=[];
  const shade=new THREE.Color(),purple=new THREE.Color(0x504168),coral=new THREE.Color(0xdc917b);
  const gold=new THREE.Color(0xf2c995),ink=new THREE.Color(0x3d3556);
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const rib=Math.cos(x*27+y*1.8+z*z*2.2)*.5+.5;
    const swell=1+Math.pow(rib,3)*.095;
    positions.setXYZ(i,x*14,y*6.2*swell*(1+x*.10)+x*x*1.3,z*5.1*swell);
    shade.copy(purple).lerp(coral,THREE.MathUtils.smoothstep(y,-.7,.55));
    shade.lerp(gold,Math.pow(rib,9)*(.24+.45*Math.abs(z)));
    shade.lerp(ink,(.5+.5*Math.sin(x*72+z*16))*Math.pow(Math.max(0,-y),3)*.24);
    colors.push(shade.r,shade.g,shade.b);
  }
  bladder.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  bladder.computeVertexNormals();
  mesh(body,bladder,mats.painted({roughness:.68}),0,0,0);
  const ball=new THREE.SphereGeometry(1,18,12);
  const skin=mats.cloth({color:0x7d5066}),lobe=mats.cloth({color:0xcf8d75}),dark=mats.cloth({color:0x251d39});
  const bead=mats.glow({color:0xffd188}),filament=mats.lamp({color:0xca7d80,emissive:0x804152,emissiveIntensity:.54});
  mesh(body,ball,skin,8.4,-3,0,5.3,2.5,3.38);
  const fins=[],tassels=[];
  for(const side of [-1,1]){
    mesh(body,ball,dark,11.03,-1.62,side*3.04,.46,.43,.15);
    mesh(body,ball,bead,11.12,-1.55,side*3.13,.19,.18,.10);
    for(let j=0;j<6;j++){
      const x=8.45-j*2.55,z=side*(4.09+j*.10);
      mesh(body,ball,bead,x,-3.05-.10*Math.sin(j),z,.16,.11,.14);
    }
    const fin=group(body,-8.45,-1.9,side*3.6);
    mesh(fin,ball,lobe,-2.8,-.16,side*1.75,4.42,.38,1.92).rotation.y=side*.49;
    fins.push({fin,side});
    for(let j=0;j<3;j++){
      const strand=group(body,2.55-j*4.18,-3.7,side*2.86);
      aerialStrand(strand,[[0,0,0],[-.62,-2.8,side*.62],[-2.1,-5.35,side*.03],[-4.9,-5.88,side*.58]],.096,filament);
      mesh(strand,ball,bead,-4.9,-5.88,side*.58,.22,.12,.14);
      tassels.push(strand);
    }
  }
  root.userData.pose=t=>{
    const breath=Math.sin(t*.81);
    body.scale.set(1+.018*breath,1+.062*breath,1+.037*breath);
    fins.forEach(({fin,side})=>fin.rotation.x=side*(.17+Math.sin(t*1.13)*.32));
    tassels.forEach((strand,i)=>{strand.rotation.z=Math.sin(t*1.47-i*.64)*.26;strand.rotation.x=Math.cos(t+i)*.18});
  };
  return adaptPose(root,[]);
}

function sweptFin(length,span,sweep){
  const fin=new THREE.SphereGeometry(1,28,16),position=fin.attributes.position;
  for(let i=0;i<position.count;i++){
    const edge=(position.getZ(i)+1)*.5;
    position.setXYZ(i,position.getX(i)*length*(1-.74*edge)-sweep*edge*edge,
      position.getY(i)*.20*(1-.62*edge)+edge*edge*.41,span*edge);
  }
  fin.computeVertexNormals();
  return fin;
}

function razorfinMembrane(){
  // Span stations give the shoulder, elbow, wrist, and long outer finger distinct silhouettes.
  const outline=[[0,1.23,-1.53,0],[.89,1.36,-1.55,.16],[1.94,1.20,-1.96,.28],
    [3.08,1.47,-1.76,.25],[4.38,.83,-1.51,.05],[5.64,-.11,-1.31,-.14],
    [6.69,-1.38,-2.04,-.30],[7.13,-2.24,-2.32,-.43]];
  const edge=new THREE.Color(0x453044),skin=new THREE.Color(0xaa6253),light=new THREE.Color(0xe49774);
  const shade=new THREE.Color(),positions=[],colors=[],indices=[];
  const steps=7;
  for(const [z,front,back,y] of outline)for(let j=0;j<=steps;j++){
    const chord=j/steps;
    positions.push(THREE.MathUtils.lerp(front,back,chord),y+Math.sin(chord*Math.PI)*.23,z);
    shade.copy(skin).lerp(light,Math.sin(chord*Math.PI)*(.63+.17*Math.sin(z*2.2)));
    shade.lerp(edge,.72*Math.pow(Math.max(0,1-chord),4)+.48*Math.pow(chord,7));
    colors.push(shade.r,shade.g,shade.b);
  }
  for(let i=0;i<outline.length-1;i++)for(let j=0;j<steps;j++){
    const a=i*(steps+1)+j,b=a+steps+1;
    indices.push(a,b,a+1,a+1,b,b+1);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

export function razorfinModel(){
  const root=new THREE.Group();
  const hide=mats.cloth({color:0x684252}),crest=mats.cloth({color:0xc66450});
  const throat=mats.cloth({color:0xd7ae87}),beak=mats.cloth({color:0x4b3548});
  const dark=mats.cloth({color:0x211726}),iris=mats.glow({color:0xffba5d});
  const ball=new THREE.SphereGeometry(1,24,15),bill=new THREE.ConeGeometry(1,1,20);
  mesh(root,ball,hide,-.24,.03,0,1.91,.59,.61);
  mesh(root,ball,throat,.32,-.36,0,1.34,.32,.46);
  mesh(root,ball,hide,-1.86,-.04,0,1.16,.25,.28);
  mesh(root,ball,crest,-2.86,-.025,0,.42,.11,.46);
  const wings=[],wing=razorfinMembrane(),wingMat=mats.painted({roughness:.8,side:THREE.DoubleSide});
  for(const side of [-1,1]){
    const joint=group(root,-.23,.07,side*.39);
    joint.scale.z=side;
    mesh(joint,wing,wingMat,0,0,0);
    aerialStrand(joint,[[.85,.02,0],[1.29,.18,.89],[1.23,.28,1.94],[1.37,.26,3.08],[.82,.07,4.38],[-.14,-.11,5.64],[-2.24,-.43,7.13]],.077,hide);
    aerialStrand(joint,[[1.37,.26,3.08],[.64,.34,3.66],[-.47,.29,3.82],[-1.61,.095,3.85]],.039,hide);
    aerialStrand(joint,[[1.38,.25,3.08],[1.78,.27,3.11],[1.92,.17,3.22]],.057,beak);
    wings.push(joint);
    aerialStrand(root,[[-1.02,-.17,side*.31],[-1.48,-.53,side*.46],[-1.91,-.45,side*.42]],.082,hide);
    for(const toe of [-1,1])aerialStrand(root,[[-1.8,-.46,side*.42],[-2.04,-.48,side*.42+toe*.09],[-2.17,-.53,side*.42+toe*.10]],.037,dark);
  }
  const head=group(root,1.33,.12,0);
  aerialStrand(head,[[0,.07,0],[.31,.25,0],[.7,.48,0]],.32,hide);
  mesh(head,ball,hide,.79,.52,0,.64,.40,.36);
  mesh(head,sweptFin(.8,1.43,1.08),crest,.67,.68,0).rotation.x=-Math.PI/2;
  mesh(head,bill,beak,1.67,.43,0,.19,1.92,.321).rotation.z=-Math.PI/2;
  const jaw=group(head,.94,.32,0);
  mesh(jaw,bill,throat,.82,-.032,0,.10,1.68,.24).rotation.z=-Math.PI/2;
  for(const side of [-1,1]){
    mesh(head,ball,dark,.93,.62,side*.302,.155,.129,.074);
    mesh(head,ball,iris,.99,.641,side*.356,.074,.071,.035);
    mesh(head,ball,dark,1.033,.643,side*.378,.024,.045,.020);
  }
  root.userData.pose=(t,strike=0,dive=0)=>{
    const flap=Math.sin(t*2.48);
    for(const joint of wings){
      joint.rotation.x=joint.scale.z*(.065-dive*.21+flap*(.24-dive*.15));
      joint.rotation.y=joint.scale.z*(.10*Math.cos(t*2.48)-dive*.37);
    }
    head.rotation.z=.052*Math.sin(t*2.3)-strike*.095;
    jaw.rotation.z=-strike*.39;
  };
  return adaptPose(root,['strike','dive']);
}

export function glowbellModel(){
  const root=new THREE.Group(),bell=group(root);
  const canopy=mats.glass({color:0x9f7bfb,opacity:.49,rim:.37,streak:0,side:THREE.DoubleSide});
  const edge=mats.lamp({color:0x947bea,emissive:0x784aff,emissiveIntensity:1.28});
  const core=mats.glow({color:0xb9fffb}),vein=mats.lamp({color:0x80ccc9,emissive:0x45f7e1,emissiveIntensity:.93});
  const body=new THREE.LatheGeometry([
    [0,1.62],[.49,1.58],[.93,1.42],[1.36,1.13],[1.7,.72],[1.91,.22],[2.02,-.15],[1.96,-.31],[1.74,-.48],[0,-.52]
  ].map(([r,y])=>new THREE.Vector2(r,y)),38);
  mesh(bell,body,canopy,0,0,0);
  const band=new THREE.TorusGeometry(1.94,.071,8,50);
  mesh(bell,band,edge,0,-.25,0).rotation.x=Math.PI/2;
  mesh(bell,band,vein,0,-.43,0,.92,.92,.65).rotation.x=Math.PI/2;
  const ball=new THREE.SphereGeometry(1,17,12);
  mesh(bell,ball,core,0,.19,0,.59,.6,.59);
  const strands=[];
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4,ray=group(bell);
    ray.rotation.y=angle;
    aerialStrand(ray,[[.46,1.39,0],[1.08,1.23,0],[1.58,.76,0],[1.84,.17,0],[1.94,-.21,0]],.026,edge);
    const strand=group(ray,1.67,-.42,0),length=2.45+(i%3)*.62;
    aerialStrand(strand,[[0,0,0],[.34,-length*.25,.11],[-.2,-length*.56,.32],[.16,-length*.82,.24],[.36,-length,.48]],.044,i%2?vein:edge);
    mesh(strand,ball,vein,.36,-length,.48,.062,.14,.062);
    strands.push(strand);
  }
  root.userData.pose=t=>{
    const pulse=Math.sin(t*2.14);
    bell.scale.set(1+pulse*.067,1-pulse*.126,1+pulse*.067);
    strands.forEach((strand,i)=>{
      strand.rotation.set(.20*Math.sin(t*1.5+i*.69),0,.26*Math.sin(t*1.87-i*.86)+.09);
    });
  };
  return adaptPose(root,[]);
}

// ---- the Rootwalker (Still Wood, Mob Archive): a walking stump of bark and moss that wakes, stalks and strikes. Moved here from
// src/stillwood-rootwalker.js (its behavior stays there) now that the Mob Archive builds it too. pose(time,pace,strike,awake) or the options form.
let barkPixels=null;   // painted once, whichever walker asks first
function paintBark(){
  const width=256,height=384,color=new Uint8Array(width*height*4),heightMap=new Uint8Array(color.length);
  for(let row=0;row<height;row++){
    const y=row/height;
    for(let col=0;col<width;col++){
      const x=col/width*TAU;
      const bend=0.21*Math.sin(y*10+x*3)+0.055*Math.sin(y*36+x*7);
      const warped=11*x+bend*14;
      const strip=Math.floor(warped/TAU),r=Math.sin(strip*8.11);
      const coarse=0.5+0.5*Math.sin(warped);
      const fine=0.5+0.5*Math.sin(29*x+bend*23+y*4);
      const interruptions=0.5+0.5*Math.sin(y*43+2.5*Math.sin(x*11));
      const splits=Math.pow(coarse,9)*(39+30*interruptions)+Math.pow(fine,10)*18;
      const broken=Math.pow(0.5+0.5*Math.sin(y*66+r*8+2*Math.sin(x*17)),15)*Math.pow(coarse,2);
      const fiber=Math.sin(x*72+bend*31+y*19)*6+Math.cos(x*109+y*37)*3;
      const raised=210-splits-broken*26+fiber;
      const weather=13*Math.sin(x*6+y*18)+10*Math.cos(y*30-x*13);
      const lichen=Math.max(0,Math.sin(x*10+y*34)*Math.cos(x*19-y*29)+0.36*Math.sin(x*31+y*11)-0.86);
      const light=THREE.MathUtils.clamp(raised+weather+lichen*68,0,255),i=(row*width+col)*4;
      color[i]=light;color[i+1]=Math.min(255,light*(0.95+lichen*0.2));
      color[i+2]=Math.min(255,light*(0.86+lichen*0.24));color[i+3]=255;
      heightMap[i]=heightMap[i+1]=heightMap[i+2]=THREE.MathUtils.clamp(raised+lichen*17,0,255);
      heightMap[i+3]=255;
    }
  }
  return {width,height,color,heightMap};
}
function rootwalkerBark(){
  const {width,height,color,heightMap}=barkPixels??=paintBark();
  return [color,heightMap].map(pixels=>{
    const map=new THREE.DataTexture(pixels,width,height);
    map.wrapS=THREE.RepeatWrapping;
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    return map;
  });
}

export const rootwalkerModel=()=>drain(rootwalkerSteps());
// the same model a piece at a time (one next() per idle slice)
export function* rootwalkerSteps(){
  const root=new THREE.Group(),chest=new THREE.Group(),base=new THREE.Group(),legs=[],arms=[],eyes=[];
  const crown=new THREE.Group(),facePivot=new THREE.Group(),face=new THREE.Group(),growthRings=new THREE.Group();
  root.add(chest,base);
  chest.add(crown,facePivot,growthRings);facePivot.add(face);
  crown.position.y=3.18;
  facePivot.position.z=0.33;face.position.z=-0.33;
  // only the indoor stoop moves these; upright they all sit where the parts always were
  const skull=new THREE.Group(),antlerPivot=new THREE.Group(),antlers=new THREE.Group(),hump=new THREE.Group(),maw=new THREE.Group(),horns=new THREE.Group();
  const neck=[new THREE.Group(),new THREE.Group()];
  antlerPivot.position.set(0,3,-0.1);antlers.position.set(0,-3,0.1);antlerPivot.add(antlers);
  chest.add(skull,antlerPivot,hump);face.add(maw,horns);root.add(...neck);
  const [grain,relief]=rootwalkerBark();
  yield;
  const bark=new THREE.MeshStandardMaterial({color:0x695643,map:grain,bumpMap:relief,bumpScale:0.072,
    emissive:0x594735,emissiveMap:grain,emissiveIntensity:0.15,roughness:0.98});
  const split=new THREE.MeshStandardMaterial({color:0xb29a72,map:grain,bumpMap:relief,bumpScale:0.033,
    emissive:0x715634,emissiveMap:grain,emissiveIntensity:0.13,roughness:0.95});
  const moss=new THREE.MeshStandardMaterial({color:0x627744,roughness:1});
  const mossShade=new THREE.MeshStandardMaterial({color:0x3d512e,roughness:1});
  const leafMoss=moss.clone(),leafShade=mossShade.clone();
  leafMoss.side=leafShade.side=THREE.DoubleSide;
  const crownLeaf=new THREE.MeshStandardMaterial({color:0x81945b,side:THREE.DoubleSide,roughness:0.88});
  const twig=new THREE.MeshStandardMaterial({color:0x61513b,side:THREE.DoubleSide,roughness:0.94});
  const hollow=new THREE.MeshStandardMaterial({color:0x211b17,roughness:1});
  const fungus=new THREE.MeshStandardMaterial({color:0xa78a59,roughness:0.92});
  const core=new THREE.MeshStandardMaterial({color:0x9c6b28,emissive:0xb76e26,emissiveIntensity:0.75});
  const pale=split.clone(),paleBase=pale.color.clone(),paleLit=new THREE.Color(0xd9c59c),amber=new THREE.Color(0xff8c00),amberBase=core.emissive.clone();
  const orb=new THREE.IcosahedronGeometry(1,1);
  const chunk=(p,m,x,y,z,sx,sy,sz)=>{
    const o=new THREE.Mesh(orb,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o;
  };
  const limb=(p,a,b,w0,w1,m=bark)=>{
    const x=new THREE.Vector3(...a),y=new THREE.Vector3(...b),d=y.clone().sub(x);
    const o=new THREE.Mesh(new THREE.CylinderGeometry(w1,w0,d.length(),6),m);
    o.position.copy(x).lerp(y,0.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());p.add(o);
  };
  const bentRoot=(parent,points,base,tip,material=bark)=>{
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const rings=points.length*3,sides=7;
    const geo=new THREE.TubeGeometry(curve,rings,1,sides,false);
    const positions=geo.attributes.position,uv=geo.attributes.uv,sample=new THREE.Vector3();
    for(let ring=0;ring<=rings;ring++){
      const t=ring/rings,center=curve.getPointAt(t);
      for(let side=0;side<=sides;side++){
        const i=ring*(sides+1)+side;
        const radius=THREE.MathUtils.lerp(base,tip,t)*(1+0.16*Math.cos(side*TAU*2/sides+t*5));
        sample.fromBufferAttribute(positions,i).sub(center).multiplyScalar(radius).add(center);
        positions.setXYZ(i,sample.x,sample.y,sample.z);
        uv.setXY(i,side/sides,t);
      }
    }
    geo.computeVertexNormals();
    parent.add(new THREE.Mesh(geo,material));
  };
  const frondGeo=new THREE.BufferGeometry();
  frondGeo.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0,-0.31,0.36,0.15,0,0.44,0.36,0.31,0.47,0.17,0.07,1,0.13
  ],3));
  frondGeo.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);
  frondGeo.computeVertexNormals();
  const remember=(transforms,material,object)=>{
    object.updateMatrix();
    if(!transforms.has(material))transforms.set(material,[]);
    transforms.get(material).push(object.matrix.clone());
  };
  const instances=(parent,geometry,transforms)=>{
    for(const [material,matrices] of transforms){
      const cluster=new THREE.InstancedMesh(geometry,material,matrices.length);
      matrices.forEach((matrix,i)=>cluster.setMatrixAt(i,matrix));
      parent.add(cluster);
    }
  };
  const plantFronds=(parent,{transforms,twigs})=>{
    instances(parent,frondGeo,transforms);
    if(twigs.length){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(twigs,3));
      geometry.computeVertexNormals();
      parent.add(new THREE.Mesh(geometry,twig));
    }
  };
  const fronds=(parent,x,y,z,scale,count,turn=0,lit=false,batch=null)=>{
    const {transforms,twigs}=batch??{transforms:new Map(),twigs:[]},leaf=new THREE.Object3D();
    for(let i=0;i<count;i++){
      const a=i*2.4,w=scale*(0.25+0.13*(i%4));
      const material=lit&&i%4===0?crownLeaf:i%3?leafMoss:leafShade;
      leaf.position.set(x+Math.cos(a)*scale*0.48,y+Math.sin(a)*scale*0.23,z+Math.cos(a*2)*scale*0.24);
      leaf.scale.set(w,w*1.45,w);
      leaf.rotation.set(0.21+0.31*Math.sin(a),turn+0.28*Math.cos(a),a);
      remember(transforms,material,leaf);
      if(lit){
        const {x:tipX,y:tipY,z:tipZ}=leaf.position,w=0.009;
        twigs.push(x-w,y,z,x+w,y,z,tipX,tipY,tipZ,
          x,y-w,z-w,x,y+w,z+w,tipX,tipY,tipZ);
      }
    }
    if(!batch)plantFronds(parent,{transforms,twigs});
  };
  const mossPatch=(p,x,y,z,size)=>{
    for(let i=0;i<5;i++){
      const a=i*2.4,v=size*(0.39+0.1*(i%3));
      const tuft=chunk(p,i%3?moss:mossShade,x+Math.cos(a)*size*0.55,y+Math.sin(a)*size*0.37,z+i*0.007,v,v*0.53,v*0.59);
      tuft.rotation.z=a;
    }
  };
  const shelf=(p,x,y,z,size,angle)=>{
    const underside=chunk(p,fungus,x,y,z,size,0.026,size*0.65);
    underside.rotation.y=angle;
    const cap=chunk(p,split,x,y+0.025,z,size*0.98,0.045,size*0.67);
    cap.rotation.y=angle;
  };
  bentRoot(chest,[[0.02,1.40,0],[-0.12,1.78,-0.04],[0.07,2.29,0.06],[0.025,2.78,0.13],[-0.11,3.33,0.20],[-0.22,3.49,0.07]],0.44,0.085,bark);
  bentRoot(chest,[[0.01,2.29,0.03],[0.30,2.51,0],[0.58,2.63,-0.15],[0.77,2.80,-0.28]],0.34,0.083,bark);
  bentRoot(chest,[[0.12,2.26,0.05],[-0.17,2.43,-0.04],[-0.51,2.57,0.04],[-0.72,2.75,-0.10]],0.29,0.086,bark);
  chunk(skull,bark,-0.07,2.98,0.31,0.29,0.37,0.27).rotation.z=0.18;
  chunk(face,pale,-0.09,3.04,0.46,0.183,0.26,0.125).rotation.z=0.2;
  chunk(face,hollow,-0.068,2.935,0.575,0.093,0.064,0.021).rotation.z=-0.25;
  bentRoot(face,[[-0.17,2.947,0.574],[-0.104,2.918,0.599],[-0.053,2.925,0.603],[-0.014,2.90,0.58]],0.026,0.007,pale);
  bentRoot(face,[[-0.038,3.24,0.54],[-0.075,3.16,0.578],[-0.057,3.11,0.598],[-0.11,2.995,0.599]],0.024,0.009,hollow);
  limb(face,[-0.067,3.157,0.581],[-0.019,3.113,0.607],0.014,0.004,pale);
  limb(face,[-0.058,3.113,0.603],[0.006,3.077,0.598],0.008,0.003,hollow);
  for(let i=0;i<5;i++){
    const x=-0.23+i*0.062,y=2.94+0.018*Math.cos(i*2.3);
    bentRoot(face,[[x,y,0.55],[x-0.02,y-0.14,0.52],[x+0.04,y-0.29,0.42],[x-0.035,y-0.36-0.045*(i%3),0.39]],0.035,0.007,i%2?pale:bark);
  }
  const boughs=[
    [[-0.13,3.07,0.17],[-0.37,3.43,0.04],[-0.75,3.61,-0.12],[-1.04,3.73,-0.22]],
    [[-0.37,3.43,0.04],[-0.52,3.69,-0.12],[-0.64,3.88,-0.19]],
    [[-0.71,3.60,-0.11],[-0.84,3.70,0.02],[-1.01,3.83,-0.01]],
    [[0.03,2.98,0.14],[0.27,3.36,-0.07],[0.62,3.54,-0.14],[0.91,3.55,-0.32]],
    [[0.29,3.37,-0.07],[0.37,3.63,-0.24],[0.57,3.77,-0.37]],
    [[0.61,3.53,-0.14],[0.77,3.64,-0.04],[1.04,3.68,-0.09]],
  ];
  for(const [i,path] of boughs.entries()){
    bentRoot(antlers,path,i%3===0?0.148:0.069,0.009,i%3===0?bark:split);
    const [x,y,z]=path.at(-1);
    fronds(antlers,x,y,z,0.26+0.035*(i%3),10,i%2?0.8:0.2,true);
  }
  fronds(antlers,-0.53,3.52,-0.055,0.25,8,0.35,true);
  fronds(antlers,0.35,3.46,-0.24,0.24,8,0.2,true);
  const crownLeaves={transforms:new Map(),twigs:[]},crownTufts=new Map(),tuft=new THREE.Object3D();
  for(const [i,[x,y,z,size]] of [
    [-0.91,0.71,-0.23,0.82],[-0.54,1.04,0.05,0.73],[0.13,1.35,-0.14,0.81],
    [0.73,0.93,-0.28,0.94],[1.15,0.61,-0.25,0.62],[-0.16,0.81,-0.75,0.89],
    [0.54,0.88,0.47,0.72],[-0.67,0.66,0.55,0.65],
  ].entries()){
    const tip=[x,y,z];
    bentRoot(crown,[[-0.12,0.02,0.10],[x*0.45,y*0.62,z*0.54],tip],0.062,0.009);
    for(let n=0;n<5;n++){
      const a=i*4.1+n*2.4,s=size*(0.23+0.12*Math.sin(a*0.81)**2);
      const cx=x+s*Math.cos(a),cy=y+s*(0.23+0.55*Math.cos(a*1.7)),cz=z+s*Math.sin(a);
      tuft.position.set(cx,cy,cz);tuft.scale.set(s*1.35,s*0.74,s);
      tuft.rotation.set(0.35*Math.sin(a),a,0.23*Math.cos(a));
      remember(crownTufts,(i+n)%4===0?mossShade:moss,tuft);
      fronds(crown,cx,cy+s*0.28,cz,s*1.22,6,a,true,crownLeaves);
    }
  }
  yield;
  instances(crown,orb,crownTufts);
  plantFronds(crown,crownLeaves);
  bentRoot(base,[[0.03,-0.13,-0.05],[-0.07,0.52,0.04],[0.045,1.03,0.005],[0.015,1.55,0],[0.02,1.73,0]],0.46,0.29);
  for(let i=0;i<6;i++){
    const a=i*2.4,w=0.62+0.22*Math.sin(i*8.1),x=Math.cos(a)*w,z=Math.sin(a)*w;
    bentRoot(base,[[x*0.14,0.61,z*0.14],[x*0.49,0.17,z*0.49],[x,0.02,z],[x*1.17,-0.11,z*1.17]],0.14,0.008);
  }
  yield;
  const knot=chunk(chest,bark,0.095,2.34,0.365,0.19,0.25,0.072);
  knot.rotation.z=-0.28;
  chunk(chest,bark,0.098,2.33,0.421,0.134,0.185,0.029).rotation.z=-0.29;
  chunk(chest,hollow,0.10,2.325,0.444,0.086,0.132,0.027).rotation.z=-0.32;
  for(const [i,ring] of [[0,0.112],[1,0.145],[2,0.174]]){
    const arc=Array.from({length:10},(_,j)=>{
      const a=-0.55+j*0.5,warp=1+0.075*Math.sin(a*4+i);
      return [0.1+Math.cos(a)*ring*warp,2.335+Math.sin(a)*ring*1.28*warp,0.436-i*0.012+0.008*Math.cos(a)];
    });
    bentRoot(growthRings,arc,0.009,0.005,i%2?bark:split);
  }
  limb(growthRings,[0.21,2.50,0.404],[0.152,2.19,0.409],0.017,0.007,split);
  mossPatch(chest,-0.40,2.60,0.33,0.27);
  mossPatch(chest,0.27,1.97,0.26,0.19);
  mossPatch(skull,-0.23,3.25,0.39,0.14);
  fronds(chest,-0.40,2.60,0.42,0.31,9);
  fronds(chest,0.25,1.98,0.35,0.23,8);
  const spine=[[-0.15,3.19,0.13],[-0.11,2.87,-0.091],[0.14,2.58,-0.253],[0.06,2.19,-0.27],[0.16,1.71,-0.24]];
  bentRoot(chest,spine,0.135,0.035,split);
  for(let i=0;i<5;i++){
    const y=2.78-i*0.18,side=i%2?1:-1;
    bentRoot(chest,[[0.06,y,-0.22],[side*0.19,y+0.05,-0.38],[side*(0.29+i*0.035),y-0.06,-0.42]],0.074-i*0.006,0.007,i%2?split:bark);
  }
  fronds(chest,0.22,2.48,-0.28,0.38,11,Math.PI);
  shelf(chest,-0.24,2.32,-0.215,0.13,-0.52);
  shelf(chest,-0.23,2.23,-0.237,0.088,-0.52);
  for(let i=0;i<3;i++)shelf(chest,0.47+i*0.018,2.46-i*0.11,0.25+i*0.022,0.143-i*0.027,0.42);
  const vine=[[-0.37,2.64,0.36],[-0.28,2.44,0.39],[-0.32,2.25,0.37],[-0.19,2.08,0.32],[-0.21,1.84,0.29]];
  for(let i=0;i<vine.length-1;i++){
    limb(chest,vine[i],vine[i+1],0.019,0.015,mossShade);
    chunk(chest,moss,vine[i][0]-0.032,vine[i][1]-0.06,vine[i][2]+0.022,0.058,0.031,0.014).rotation.z=i%2?0.7:-0.8;
  }
  yield;
  for(const side of [-1,1]){
    const eye=-0.1+side*0.092,eyeY=3.051+side*0.011;
    const socket=chunk(face,hollow,eye,eyeY,0.596,0.065,0.041,0.025);
    const pupil=chunk(face,core,eye,eyeY,0.618,0.039,0.014,0.012);
    socket.rotation.z=side*0.18;pupil.rotation.z=side*0.24;eyes.push({socket,pupil});
    limb(face,[eye-side*0.057,eyeY+0.023,0.617],[eye+side*0.062,eyeY+0.049,0.573],0.032,0.021,bark);
    bentRoot(face,[[eye+side*0.047,eyeY+0.034,0.601],[eye+side*0.079,eyeY,0.574],[eye+side*0.058,eyeY-0.085,0.571]],0.027,0.008,pale);
    limb(chest,[side*0.33,2.45,-0.04],[side*0.83,3.0,-0.20],0.14,0.018,split);
    limb(chest,[side*0.43,2.5,-0.1],[side*0.68,2.67,-0.55],0.12,0.02);
    for(let i=0;i<4;i++){
      const x=side*(0.19+0.09*i);
      limb(chest,[x*0.4,1.63,0.16],[x,2.58+0.055*i,0.35-0.05*i],0.027+i*0.014,0.027,split);
      chunk(chest,moss,x,2.51+Math.sin(i+side)*0.24,-0.025,0.11,0.1,0.12);
    }
    yield;
    const arm=new THREE.Group();
    arm.position.set(side*0.50,2.47,0.12);chest.add(arm);arms.push(arm);
    bentRoot(arm,[[0,0,0],[side*0.14,-0.19,0.03],[side*0.34,-0.55,-0.04],[side*0.29,-0.84,0.10],[side*0.38,-1.18,0.25]],0.185,0.079,bark);
    limb(arm,[side*0.15,-0.16,0.10],[side*0.38,-0.63,0.105],0.049,0.028,split);
    limb(arm,[side*0.37,-0.59,0.08],[side*0.43,-1.15,0.28],0.039,0.018,bark);
    mossPatch(arm,side*0.33,-0.58,0.087,0.132);
    chunk(arm,bark,side*0.39,-1.19,0.265,0.114,0.126,0.073).rotation.z=side*0.25;
    for(let i=0;i<4;i++){
      const x=side*(0.293+i*0.063),y=-1.27+0.026*Math.abs(i-1);
      const end=[x+side*(i-1)*0.015,y-0.21+0.041*Math.abs(i-1),0.446+0.012*i];
      bentRoot(arm,[[x,y,0.29],[x+side*0.029,y-0.103,0.34+0.008*i],end],0.039-i*0.004,0.011,split);
      limb(arm,end,[end[0]-side*0.014,end[1]-0.032,end[2]+0.061],0.017,0.0028,bark);
    }
    bentRoot(arm,[[side*0.305,-1.16,0.263],[side*0.235,-1.24,0.34],[side*0.254,-1.35,0.397]],0.049,0.01,bark);
    const leg=new THREE.Group();
    leg.position.set(side*0.25,1.43,-0.02);root.add(leg);legs.push(leg);
    bentRoot(leg,[[0,0,0],[side*0.09,-0.29,-0.03],[side*0.18,-0.68,0.18],[side*0.16,-1.0,0.04],[side*0.20,-1.31,-0.08]],0.21,0.085,bark);
    limb(leg,[side*0.08,-0.33,0.22],[side*0.18,-0.74,0.29],0.044,0.023,split);
    limb(leg,[side*0.15,-0.73,0.27],[side*0.25,-1.25,0.04],0.033,0.014,bark);
    mossPatch(leg,side*0.20,-0.76,0.23,0.12);
    for(let i=0;i<3;i++)limb(leg,[side*0.20,-1.29,-0.09],[side*(0.08+i*0.13),-1.39,0.24-i*0.065],0.075,0.012);
  }
  // the hunched back: two great bark shoulders and a ridge between them
  for(const side of [-1,1]){
    bentRoot(hump,[[side*0.05,2.3,-0.2],[side*0.34,3.05,-0.34],[side*0.64,3.24,-0.08],[side*0.72,3.0,0.14]],0.3,0.21,bark);
    bentRoot(hump,[[side*0.12,2.4,-0.36],[side*0.42,3.2,-0.42],[side*0.72,3.38,-0.2]],0.11,0.03,split);
    for(const [x,y,z,r] of [[0.5,3.36,-0.12,0.22],[0.72,3.2,0.04,0.17],[0.3,3.24,-0.42,0.2]])mossPatch(hump,side*x,y,z,r);
    for(let i=0;i<3;i++)bentRoot(hump,[[side*(0.3+i*0.17),3.15,-0.3],[side*(0.4+i*0.22),3.55-i*0.07,-0.55],[side*(0.45+i*0.27),3.68-i*0.14,-0.92]],0.07,0.006,i%2?split:bark);
  }
  chunk(hump,bark,0,2.95,-0.22,0.46,0.42,0.36);
  // the neck: two gnarled lengths, one unit long, laid from the shoulders to the skull
  const stem=new THREE.CylinderGeometry(0.78,1,1.08,9);stem.translate(0,0.5,0);
  const cord=new THREE.CylinderGeometry(0.1,0.18,1.05,5);cord.translate(0,0.5,0);
  for(const part of neck){
    part.add(new THREE.Mesh(stem,bark));
    for(let i=0;i<4;i++){
      const a=i*1.7+0.4,o=new THREE.Mesh(cord,i%2?split:bark);
      o.position.set(Math.cos(a)*0.86,0,Math.sin(a)*0.86);part.add(o);
    }
  }
  // indoors its head bristles: broken antlers and bark brows swept back off a broad pale mask
  chunk(horns,pale,-0.088,3.07,0.49,0.175,0.21,0.1).rotation.z=0.12;
  for(const side of [-1,1])chunk(horns,pale,-0.088+side*0.095,2.985,0.545,0.07,0.055,0.05).rotation.z=side*0.5;
  for(const side of [-1,1]){
    const x=-0.085+side*0.11;
    bentRoot(horns,[[x,3.18,0.46],[x+side*0.1,3.34,0.28],[x+side*0.12,3.46,0.0],[x+side*0.24,3.6,-0.24]],0.066,0.005,bark);
    limb(horns,[x+side*0.1,3.34,0.28],[x+side*0.25,3.48,0.3],0.028,0.003,split);
    limb(horns,[x+side*0.12,3.45,0.03],[x+side*0.1,3.63,0.02],0.022,0.002,split);
    bentRoot(horns,[[x+side*0.04,3.1,0.52],[x+side*0.17,3.13,0.38],[x+side*0.19,3.02,0.18],[x+side*0.12,2.98,-0.02]],0.066,0.02,bark);
    mossPatch(horns,x+side*0.12,3.22,0.34,0.11);
  }
  bentRoot(horns,[[-0.09,3.22,0.5],[-0.07,3.33,0.34],[-0.1,3.34,0.12],[-0.06,3.24,-0.08]],0.085,0.03,bark);
  for(let i=-2;i<=2;i++){   // ridged bark over the back of the skull
    const x=-0.08+i*0.095,d=Math.abs(i)*0.035;
    bentRoot(horns,[[x*1.1,3.27-d,0.42],[x*1.25,3.34-d*1.4,0.24],[x*1.2,3.22-d*1.2,0.05],[x,3.0-d*0.5,-0.02]],0.038,0.008,i%2?split:bark);
  }
  // the maw it opens when it rears: a black hollow with splinter teeth
  maw.position.set(-0.075,2.915,0.585);
  chunk(maw,hollow,0,-0.012,0.006,0.108,0.1,0.042);
  for(let i=0;i<5;i++){
    const x=-0.07+i*0.035,d=Math.abs(i-2)*0.012;
    limb(maw,[x,0.082-d,0.04],[x+0.006,0.02-d*0.5,0.062],0.015,0.001,pale);
    if(i<4)limb(maw,[x+0.018,-0.11+d,0.036],[x+0.014,-0.056+d*0.5,0.06],0.014,0.001,pale);
  }
  yield;
  mergeStatic(root,new Set(eyes.flatMap(e=>[e.socket,e.pupil])));
  // The indoor stoop (stoop 0..1; 0 is the forest look): hips drawn back and raised, the back humped up under the ceiling, the head
  // thrust out low on its neck, both long arms reaching. Indoors smash (-1 arms up, 1 slammed down), strike (-1 wound up, 1 swept
  // through) and rear (0..1, thrown back, maw wide) each move it their own way.
  const HEAD=new THREE.Vector3(-0.08,3.0,0.5),mix=THREE.MathUtils.lerp;
  const narrow=new THREE.Matrix4().makeTranslation(-0.08,3.0,0.27).multiply(new THREE.Matrix4().makeScale(0.76,0.82,0.74)).multiply(new THREE.Matrix4().makeTranslation(0.08,-3.0,-0.31));
  const m4=new THREE.Matrix4(),m4b=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),at=new THREE.Vector3();
  const size=new THREE.Vector3(),base_=new THREE.Vector3(),skullBack=new THREE.Vector3(),mid=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const headPos=new THREE.Vector3(),headQ=new THREE.Quaternion(),headSize=new THREE.Vector3(),partSize=new THREE.Vector3();
  const lay=(part,a,b,r)=>{
    at.subVectors(b,a);const len=at.length();
    part.position.copy(a);part.quaternion.setFromUnitVectors(up,at.divideScalar(len||1));part.scale.set(r,len,r);
  };
  // moves a part from where it is to the indoor place a matrix (in its parent's space) asks for
  const toward=(o,matrix,k)=>{matrix.decompose(at,q,partSize);o.position.lerp(at,k);o.quaternion.slerp(q,k);o.scale.lerp(partSize,k)};
  root.userData.pose=(time,pace=0.3,strike=0,awake=1,stoop=0,smash=0,rear=0)=>{
    const gait=time*TAU,smooth=THREE.MathUtils.smoothstep;
    const stir=smooth(awake,0,0.40),boughs=smooth(awake,0.10,0.84),sight=smooth(awake,0.32,0.72),rise=smooth(awake,0.52,1);
    const peel=Math.sin(rise*Math.PI);
    chest.position.set(0,peel*0.095+Math.abs(Math.sin(gait))*pace*0.08,0);
    chest.rotation.set(0.025+stir*0.045+pace*0.18+strike*0.31,Math.sin(gait)*pace*0.1,Math.cos(gait)*0.065*pace);
    crown.scale.set(1.18-stir*0.30,1-stir*0.13,1.3-stir*0.28);
    crown.position.set(0,3.18,0);
    crown.rotation.set(0,0,(1-rise)*0.048*Math.sin(stir*Math.PI));
    facePivot.position.set(0,0,0.33);facePivot.quaternion.identity();
    facePivot.scale.set(1,1,0.3+sight*0.7);
    skull.position.set(0,0,0);skull.quaternion.identity();skull.scale.set(1,1,1);
    antlerPivot.rotation.x=0;antlerPivot.scale.setScalar(1);
    growthRings.visible=stir>0.01;
    growthRings.position.z=-0.055*(1-sight);
    base.visible=rise<0.995;
    base.scale.setScalar(Math.max(0.01,1-rise));
    hump.visible=maw.visible=horns.visible=neck[0].visible=neck[1].visible=stoop>0.01;
    for(let i=0;i<2;i++){
      const side=i*2-1,swing=Math.sin(gait+i*Math.PI)*pace,step=i?peel:peel*0.18;
      legs[i].rotation.set(swing*0.58-step*0.23,0,-side*(1-rise)*0.19);
      legs[i].position.set(side*(0.083+rise*0.167),1.43+Math.max(0,swing)*0.15+step*0.12,-0.14+rise*0.12+step*0.08);
      legs[i].scale.set(1,1,1);
      arms[i].rotation.set(-swing*0.6-strike*1.08-0.08+(1-boughs)*(i?0.5:-0.42),
        (1-boughs)*(i?0.43:0.37),side*(1-boughs)*(i?2.19:2.45));
      arms[i].position.set(side*0.5,2.47,0.12);arms[i].scale.set(1,1,1);
      const {socket,pupil}=eyes[i];
      socket.visible=pupil.visible=sight>0.02;
      socket.scale.set(0.065*(1+stoop*0.12),0.041*sight*(1+stoop*0.3),0.025);
      pupil.scale.set(0.039*(1+stoop*0.22),0.014*sight*(1+stoop*1.15),0.012*(1+stoop));
    }
    core.emissiveIntensity=sight*(0.63+pace*0.53+strike*0.7);
    core.emissive.copy(amberBase).lerp(amber,stoop);
    pale.color.copy(paleBase).lerp(paleLit,stoop);pale.emissiveIntensity=0.13+stoop*0.3;
    if(stoop<=0)return;
    const k=stoop,up_=Math.max(0,-smash),down=Math.max(0,smash),wound=Math.max(0,-strike),swept=Math.max(0,strike);
    const sway=Math.sin(gait)*pace,heave=Math.abs(Math.sin(gait))*pace;
    const lean=0.62+pace*0.07+swept*0.1+down*0.24-up_*0.22-rear*0.42;
    chest.rotation.set(mix(chest.rotation.x,lean,k),mix(chest.rotation.y,sway*0.16+(wound-swept)*0.38,k),mix(chest.rotation.z,sway*0.13,k));
    // turned about the hips
    at.set(0,1.43,0).applyQuaternion(chest.quaternion);
    chest.position.lerp(base_.set(sway*0.12,1.68+heave*0.08-down*0.16-rear*0.08,-0.55-rear*0.2).sub(at),k);
    crown.position.lerp(at.set(0,2.72,-0.55),k);crown.rotation.x=-1.25*k;crown.scale.multiplyScalar(1-k*0.45);
    antlerPivot.rotation.x=-1.15*k;antlerPivot.scale.setScalar(1-k*0.3);
    for(let i=0;i<2;i++){
      const side=i*2-1,swing=Math.sin(gait+i*Math.PI)*pace,hand=i===1;
      legs[i].position.lerp(at.set(side*0.36+sway*0.1,1.68+Math.max(0,swing)*0.16,-0.55-rear*0.1),k);
      legs[i].scale.y=1+0.17*k;
      // reach: how far the arm is swung up from hanging; wide: how far out from the side
      let reach=0.78+swing*0.42,wide=-0.04+0.03*Math.sin(time*5+i*2);
      reach=mix(reach,2.15,up_);wide=mix(wide,0.42,up_);
      reach=mix(reach,0.5,down);wide=mix(wide,0.02,down);
      if(hand){
        reach=mix(reach,1.85,wound);wide=mix(wide,0.95,wound);
        reach=mix(reach,0.72,swept);wide=mix(wide,-0.55,swept);
      }else{reach=mix(reach,0.4,wound);reach=mix(reach,0.3,swept);wide=mix(wide,0.3,swept)}
      reach=mix(reach,0.45,rear);wide=mix(wide,0.55,rear);
      arms[i].position.lerp(at.set(side*0.62,3.0,0.1),k);
      arms[i].scale.setScalar(1+k*0.13);
      arms[i].rotation.set(mix(arms[i].rotation.x,0.24-reach-chest.rotation.x,k),arms[i].rotation.y*(1-k),mix(arms[i].rotation.z,side*wide,k));
    }
    // the head, placed in the walker's own space so it stays low and level and looking ahead whatever the body does
    headPos.set(sway*0.07,2.66-heave*0.1-down*0.32+up_*0.1+rear*0.4,1.72+swept*0.24+down*0.2-wound*0.18-rear*0.62);
    headQ.setFromEuler(e.set(0.1-rear*0.32+down*0.12,-sway*0.08+(swept-wound)*0.12,Math.sin(time*2.3)*0.07+wound*0.22));
    headSize.setScalar(1.8);
    chest.updateMatrix();
    m4.compose(headPos,headQ,headSize).multiply(m4b.makeTranslation(-HEAD.x,-HEAD.y,-HEAD.z));
    m4.premultiply(m4b.copy(chest.matrix).invert());
    // the skull behind the mask is drawn in narrow, so the pale face stands proud of it
    toward(skull,m4b.copy(m4).multiply(narrow),k);
    toward(facePivot,m4.multiply(m4b.makeTranslation(0,0,0.33)),k);
    maw.scale.set(1+rear*0.2,Math.max(0.2,rear,wound*0.75,up_*0.6,swept*0.45),1);
    // the neck arches from between the shoulders down to the back of the skull
    base_.set(0,2.78,0.12).applyMatrix4(chest.matrix);
    skullBack.set(0.01,-0.04,-0.24).multiplyScalar(1.8).applyQuaternion(headQ).add(headPos);
    mid.lerpVectors(base_,skullBack,0.5);mid.y+=0.24;
    lay(neck[0],base_,mid,0.23*k);lay(neck[1],mid,skullBack,0.17*k);
    core.emissiveIntensity+=k*(0.9+swept*0.6+rear*0.6);
  };
  root.userData.dispose=()=>{
    const geometries=new Set();
    root.traverse(o=>{
      if(o.isMesh)geometries.add(o.geometry);
      if(o.isInstancedMesh)o.dispose();
    });
    for(const g of geometries)g.dispose();
    grain.dispose();relief.dispose();
    for(const m of [bark,split,pale,moss,mossShade,leafMoss,leafShade,crownLeaf,twig,hollow,fungus,core])m.dispose();
    root.removeFromParent();
  };
  return adaptPose(root,['pace','strike','awake','stoop','smash','rear']);   // positional, or pose(time,{pace,strike,awake,stoop,smash,rear})
}

// ---- Obera II jungle wildlife: prismwing (bird) and grazer (sailback / lanternback) ----
// Look only: Obera's jungle (src/obera-wildlife.js) owns the loop paths and calls pose each frame. Materials stay local (unlike mats.*, they use
// emissiveIntensity .64 and no cache) so the look is exactly the one the jungle always had. A `kit` (geometries and materials) can be passed to
// share them between animals; with none, each call builds its own.
export function jungleKit(){
  const skin=(color,emissive=0)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:.64,roughness:.67});
  return {
    shell:new THREE.IcosahedronGeometry(1,2),orb:new THREE.SphereGeometry(1,14,9),horn:new THREE.ConeGeometry(1,1,8),bone:new THREE.CylinderGeometry(.62,1,1,8),
    ink:skin(0x231d31),blue:skin(0x327790),cream:skin(0xffca82),orange:skin(0xf28358),plum:skin(0x67446f),
    glow:skin(0x70f9d8,0x42dcb7),gold:skin(0xffd8a0,0xde7438),eye:skin(0x12141e)
  };
}
const jwUp=new THREE.Vector3(0,1,0),jwAxis=new THREE.Vector3();
function jwPoseSegment(m,a,b,radius){
  jwAxis.subVectors(b,a);m.position.copy(a).lerp(b,.5);
  m.scale.set(radius,jwAxis.length(),radius);m.quaternion.setFromUnitVectors(jwUp,jwAxis.normalize());
}
function jwSegment(group,mat,a,b,radius,geometry){
  const limb=new THREE.Mesh(geometry,mat);group.add(limb);jwPoseSegment(limb,a,b,radius);return limb;
}
function jwOval(group,mat,x,y,z,w,h,d,geometry){
  const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;
}
const jwVec=(x,y,z)=>new THREE.Vector3(x,y,z);

/**
 * Prismwing: a glider with two membrane wings (about 5.4 m across at scale 1; nose toward +z). Options: variant (0 teal membrane, 1 coral),
 * scale (uniform), kit. pose(t,{flap,rate,phase}) sets the wing angle to sin(t*rate+phase)*flap radians (defaults .34, 7.3, 0); positional
 * order is flap, rate, phase. Position, heading and bank are the scene's.
 */
export function prismwingModel({variant=0,scale=1,kit=jungleKit()}={}){
  const {orb,horn,ink,blue,cream,orange,plum,glow,eye,shell}=kit;
  const root=new THREE.Group();root.name='Obera II prismwing';
  jwOval(root,blue,0,0,0,.23,.26,.73,orb);
  jwOval(root,glow,0,-.2,.24,.159,.11,.37,shell);
  jwOval(root,orange,0,.09,.54,.195,.20,.25,shell);
  jwSegment(root,cream,jwVec(0,.06,.61),jwVec(0,-.005,1.11),.125,horn);
  for(const side of [-1,1]){
    jwOval(root,eye,side*.161,.124,.67,.042,.06,.049,orb);
    jwSegment(root,plum,jwVec(side*.08,.205,.51),jwVec(side*.15,.46,.12),.073,horn);
    jwSegment(root,blue,jwVec(side*.09,.03,-.52),jwVec(side*.33,.04,-1.52),.105,horn);
  }
  const membrane=new THREE.MeshStandardMaterial({color:variant%2?0xf29064:0x63d1c6,side:THREE.DoubleSide,roughness:.58,
    emissive:variant%2?0x9b352b:0x237977,emissiveIntensity:.36});
  const wingShape=new THREE.BufferGeometry();
  wingShape.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,.38, .84,.035,.42, 1.87,.035,.17,
    0,0,.38, 1.87,.035,.17, 2.72,0,-.71,
    0,0,.38, 2.72,0,-.71, 1.43,-.02,-.37,
    0,0,.38, 1.43,-.02,-.37, .84,-.02,-.75,
    0,0,.38, .84,-.02,-.75, 0,0,-.52
  ],3));wingShape.computeVertexNormals();
  const wings=[-1,1].map(side=>{
    const pivot=new THREE.Group();pivot.position.x=side*.15;pivot.scale.x=side;root.add(pivot);
    pivot.add(new THREE.Mesh(wingShape,membrane));
    jwSegment(pivot,ink,jwVec(0,.005,.38),jwVec(1.87,.045,.17),.073,kit.bone);
    jwSegment(pivot,cream,jwVec(1.87,.045,.17),jwVec(2.72,.01,-.71),.051,kit.bone);
    jwSegment(pivot,plum,jwVec(.58,.02,.34),jwVec(.84,.008,-.75),.047,kit.bone);
    jwSegment(pivot,glow,jwVec(1.15,.044,.29),jwVec(1.56,.02,-.38),.033,kit.bone);
    return pivot;
  });
  root.scale.setScalar(scale);
  root.userData.pose=(t,flap=.34,rate=7.3,phase=0)=>{
    const f=Math.sin(t*rate+phase)*flap;
    wings.forEach((wing,i)=>{wing.rotation.z=(i===0?-1:1)*f});
  };
  return adaptPose(root,['flap','rate','phase']);
}

/**
 * Jungle grazer, six legs, nose toward +z, feet at y=0 at scale 1. kind 'sailback' (teal, cream armor, plum sail spines) or 'lanternback'
 * (plum, orange armor, gold lanterns). Options: kind, scale, kit. pose(t,{speed,phase}): speed scales the stride (default 1), phase offsets the
 * leg and tail cycles (the scene passes the animal's index; legs use phase*1.4). Positional order is speed, phase. The scene owns position and heading.
 */
export function grazerModel({kind='sailback',scale=1,kit=jungleKit()}={}){
  const {orb,horn,bone,shell,ink,blue,cream,orange,plum,glow,gold,eye}=kit,lantern=kind==='lanternback';
  const root=new THREE.Group();root.name=lantern?'Obera II lanternback':'Obera II sailback';
  const teal=lantern?plum:blue,armor=lantern?orange:cream;
  jwOval(root,teal,0,1.04,0,.57,.53,1.24,orb);
  jwOval(root,ink,0,.92,-.42,.48,.38,.94,shell);
  jwOval(root,armor,0,1.32,-.23,.62,.37,.9,shell);
  jwOval(root,teal,0,1.24,1,.34,.51,.53,orb).rotation.x=-.34;
  jwOval(root,armor,0,1.31,1.43,.41,.26,.36,shell);
  jwOval(root,ink,0,1.06,1.62,.32,.146,.27,shell);
  for(let i=0;i<5;i++){
    const z=-.73+i*.33;
    if(lantern)jwOval(root,gold,0,1.68+.1*Math.sin(i),z,.17,.22,.18,orb);
    else jwSegment(root,plum,jwVec(0,1.48,z),jwVec(0,2.25-Math.abs(i-2)*.24,z-.27),.15,horn);
  }
  for(const side of [-1,1]){
    for(let i=0;i<2;i++){
      jwOval(root,eye,side*(.306+i*.019),1.41-i*.13,1.54-i*.04,.059,.049,.046,orb);
      jwOval(root,glow,side*(.35+i*.015),1.42-i*.13,1.563-i*.04,.016,.016,.02,orb);
    }
    jwSegment(root,armor,jwVec(side*.25,1.5,1.32),jwVec(side*.62,2.11,1.38),.087,horn);
    for(let i=0;i<4;i++)jwOval(root,lantern?gold:glow,side*(.59-i*.009),1.32-i*.012,.57-i*.37,.047,.067,.126,shell);
  }
  const tail=new THREE.Group();tail.position.set(0,1.01,-1.11);root.add(tail);
  jwSegment(tail,teal,jwVec(0,0,0),jwVec(0,.23,-1.07),.22,bone);
  jwSegment(tail,armor,jwVec(0,.23,-1.03),jwVec(0,.61,-1.76),.13,horn);
  const legs=[];
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const hip=jwVec(side*.38,.97,.73-i*.66);
    const upper=jwOval(root,teal,0,0,0,1,1,1,bone),lower=jwOval(root,armor,0,0,0,1,1,1,bone);
    const ankle=jwOval(root,ink,0,0,0,.13,.082,.22,shell);
    legs.push({side,i,hip,upper,lower,ankle});
  }
  root.scale.setScalar(scale);
  const knee=jwVec(0,0,0),foot=jwVec(0,0,0);
  root.userData.pose=(t,speed=1,phase=0)=>{
    tail.rotation.y=Math.sin(t*3.8+phase)*.26;
    for(const {side,i,hip,upper,lower,ankle} of legs){
      const step=t*6.3+i*Math.PI+Number(side>0)*Math.PI+phase*1.4;
      const shift=Math.sin(step)*.35*speed,raise=Math.max(0,Math.cos(step))*.29*speed;
      knee.set(side*.77,.57+raise,hip.z+.23+shift*.44);
      foot.set(side*.70,.085+raise,hip.z+.07+shift);
      jwPoseSegment(upper,hip,knee,.125);jwPoseSegment(lower,knee,foot,.095);
      ankle.position.copy(foot);
    }
  };
  root.userData.pose(0);
  return adaptPose(root,['speed','phase']);
}

// ---- Obera III's cave wildlife (the lumen medusa jelly and the glassback crawler; src/obera-caves.js places and drifts them) ----
// Look only. Materials are the cave's own (no cache, glowing standard materials) so the look is the one the cave always had; pass a `kit` to share
// geometries and materials between animals (the cave builds one and hands it to every jelly and crawler).
export function caveKit(){
  const glow=(color,intensity=1)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.45});
  return {
    sphere:new THREE.SphereGeometry(1,16,10),shell:new THREE.IcosahedronGeometry(1,1),needle:new THREE.ConeGeometry(1,1,7),cable:new THREE.CylinderGeometry(.61,1,1,7),
    bell:new THREE.MeshPhysicalMaterial({color:0xa1efe0,emissive:0x369f9d,emissiveIntensity:.46,roughness:.24,metalness:.16,transparent:true,opacity:.57,depthWrite:false}),
    core:glow(0xadf5d3,.81),ink:new THREE.MeshStandardMaterial({color:0x532f64,roughness:.42,metalness:.29}),rose:glow(0xd941a6,.67)
  };
}
const cvUp=new THREE.Vector3(0,1,0),cvV=new THREE.Vector3(),cvA=new THREE.Vector3(),cvB=new THREE.Vector3();
function cvPart(group,geo,mat,x,y,z,sx,sy,sz){
  const mesh=new THREE.Mesh(geo,mat);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);group.add(mesh);return mesh;
}
function cvSegment(mesh,start,end,r){
  cvV.subVectors(end,start);mesh.position.copy(start).lerp(end,.5);
  mesh.scale.set(r,cvV.length(),r);mesh.quaternion.setFromUnitVectors(cvUp,cvV.normalize());
}

/**
 * Lumen medusa: a translucent glowing jelly (bell about 1.7 m across at scale 1) with a pale core, eight bead ring and eight four-part tendrils.
 * Options: scale (uniform), kit. pose(t,{phase}): the bell pulses and the tendrils sway; phase offsets the pulse (the cave passes the jelly's index).
 * Position, heading and drift are the scene's.
 */
export function caveJellyModel({scale=1,kit=caveKit()}={}){
  const {sphere,shell,cable,bell,core}=kit;
  const group=new THREE.Group();group.name='Obera III lumen medusa';
  const canopy=cvPart(group,sphere,bell,0,.24,0,.83,.42,.78);
  cvPart(group,sphere,core,0,.07,0,.39,.17,.38);
  for(let j=0;j<8;j++){
    const angle=j*Math.PI/4;
    cvPart(group,shell,core,Math.cos(angle)*.68,-.035,Math.sin(angle)*.67,.083,.071,.09);
  }
  const tails=Array.from({length:8},()=>Array.from({length:4},()=>cvPart(group,cable,core,0,0,0,1,1,1)));
  group.scale.setScalar(scale);
  group.userData.pose=(time,phase=0)=>{
    const pulse=1+.086*Math.sin(time*3.1+phase);
    canopy.scale.set(.83*pulse,.42/pulse,.78*pulse);
    tails.forEach((tail,j)=>{
      const angle=j*Math.PI/4,dx=Math.cos(angle),dz=Math.sin(angle);
      cvA.set(dx*.57,-.02,dz*.54);
      tail.forEach((mesh,k)=>{
        const bend=.12*Math.sin(time*2.2+j+k*.73)*k;
        cvB.set(dx*(.56+k*.047)-dz*bend,-.31-k*.31,dz*(.56+k*.053)+dx*bend);
        cvSegment(mesh,cvA,cvB,.032-k*.006);cvA.copy(cvB);
      });
    });
  };
  group.userData.pose(0);
  return adaptPose(group,['phase']);
}

/**
 * Glassback crawler: an eight-legged cave stalker (dark glassy shell, rose spines and fangs; nose toward +z). Options: scale (uniform), kit.
 * pose(t,{phase}): the legs walk; phase offsets the stride (the cave passes the crawler's index). Position and heading are the scene's.
 */
export function caveCrawlerModel({scale=1,kit=caveKit()}={}){
  const {sphere,shell,needle,cable,ink,rose}=kit;
  const group=new THREE.Group();group.name='Obera III glassback crawler';
  cvPart(group,shell,ink,0,.61,-.08,.64,.47,1.03);
  cvPart(group,shell,ink,0,.53,.85,.48,.3,.47);
  for(let j=0;j<4;j++){
    cvPart(group,shell,rose,0,.88+Math.sin(j*.8)*.073,j*.35-.56,.37-j*.026,.171,.236);
    for(const side of [-1,1])cvPart(group,sphere,rose,side*.36,.65,1.02-j*.084,.057,.054,.063);
  }
  for(const side of [-1,1]){
    const fang=cvPart(group,needle,rose,side*.26,.49,1.32,.13,.61,.12);fang.rotation.x=1.46;fang.rotation.z=side*.42;
  }
  const legs=[];
  for(const side of [-1,1])for(let j=0;j<4;j++){
    legs.push({side,j,upper:cvPart(group,cable,ink,0,0,0,1,1,1),lower:cvPart(group,cable,rose,0,0,0,1,1,1)});
  }
  group.scale.setScalar(scale);
  const knee=new THREE.Vector3(),foot=new THREE.Vector3(),hip=new THREE.Vector3();
  group.userData.pose=(time,phase=0)=>{
    for(const {side,j,upper,lower} of legs){
      const step=time*7.3+j*Math.PI+Number(side>0)*Math.PI+phase;
      const swing=Math.sin(step)*.31,lift=Math.max(0,Math.cos(step))*.22,z=.73-j*.45;
      hip.set(side*.4,.58,z);knee.set(side*.96,.50+lift,z+swing*.57);
      foot.set(side*1.09,.04+lift,z+swing);
      cvSegment(upper,hip,knee,.083);cvSegment(lower,knee,foot,.069);
    }
  };
  group.userData.pose(0);
  return adaptPose(group,['phase']);
}

// The Floodwarden: the night foreman of the lamp works door room. A walking industrial floodlight on four jointed steel legs, a boiler-drum
// body with a hazard band, a hydraulic neck and a caged lamp head with cooling fins. Faces +z, feet at y=0, about 4.3 m tall.
// pose(t,{speed,yaw,pitch,glare}): speed (m/s) drives the gait, yaw/pitch aim the head (radians, relative to the body; positive pitch tips the lamp down), glare 0..1 heats
// the lens from amber to a white-red burn. userData.lens is the lens mesh and
// userData.aim is the head group: the beam leaves it along its local +z. userData.lensMat is the model's own (mutable) lens material.
export function floodwardenModel(){
  const root=new THREE.Group(),body=new THREE.Group(),neck=new THREE.Group(),aim=new THREE.Group();
  const hull=material(0x3d4a44,{roughness:0.55,metalness:0.55}),dark=material(0x1d2220,{roughness:0.6,metalness:0.6});
  const steel=material(0x8a8f8c,{roughness:0.38,metalness:0.8}),hazard=material(0xd8a722,{roughness:0.6}),black=material(0x121212,{roughness:0.7});
  const rust=material(0x6b3a22,{roughness:0.9}),rubber=material(0x161616,{roughness:0.95});
  const lensMat=new THREE.MeshStandardMaterial({color:0xfff0c8,emissive:0xffb347,emissiveIntensity:2.2,roughness:0.15,metalness:0});
  const cyl=new THREE.CylinderGeometry(1,1,1,20),cylLo=new THREE.CylinderGeometry(1,1,1,10),orb=new THREE.SphereGeometry(1,14,10),box=new THREE.BoxGeometry(1,1,1);
  const torus=new THREE.TorusGeometry(1,0.06,6,28);
  root.add(body);body.position.y=2.45;
  // boiler drum lying along z, end caps, rivet rows, the hazard band and a rusted belly plate
  const drum=mesh(body,cyl,hull,0,0,0,0.72,1.5,0.72);drum.rotation.x=Math.PI/2;
  for(const z of [-0.78,0.78]){const cap=mesh(body,orb,hull,0,0,z,0.72,0.72,0.2);cap.scale.z=0.22}
  const band=mesh(body,cyl,hazard,0,0,0.25,0.735,0.22,0.735);band.rotation.x=Math.PI/2;
  for(let i=0;i<12;i++){const a=i/12*TAU;mesh(body,box,black,Math.cos(a)*0.738,Math.sin(a)*0.738,0.25,0.03,0.17,0.225).rotation.z=a}
  for(const z of [-0.55,0.55])for(let i=0;i<14;i++){const a=i/14*TAU;mesh(body,orb,steel,Math.cos(a)*0.73,Math.sin(a)*0.73,z,0.025,0.025,0.025)}
  mesh(body,box,rust,0,-0.6,-0.1,0.9,0.18,1.1);
  // exhaust stack and a warning beacon on the back
  mesh(body,cylLo,dark,0.32,0.75,-0.5,0.09,0.5,0.09);
  const beacon=mesh(body,orb,new THREE.MeshStandardMaterial({color:0xff4a2a,emissive:0xff2a10,emissiveIntensity:1.5,roughness:0.3}),-0.3,0.74,-0.55,0.09,0.07,0.09);
  // four legs: a hip ball on the drum, a thigh strut up and out to the knee, a shin strut down to a splayed foot pad
  const legs=[];
  const strut=(m,a,b,r)=>{const d=new THREE.Vector3().subVectors(b,a),len=d.length();m.position.copy(a).addScaledVector(d,0.5);m.scale.set(r,len,r);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())};
  for(const [sx,sz] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
    const hip=new THREE.Vector3(sx*0.62,2.3,sz*0.5);
    mesh(root,orb,dark,hip.x,hip.y,hip.z,0.2,0.2,0.2);
    const thigh=mesh(root,cylLo,steel,0,0,0,1,1,1),piston=mesh(root,cylLo,hazard,0,0,0,1,1,1),shin=mesh(root,cylLo,steel,0,0,0,1,1,1);
    const knee=mesh(root,orb,dark,0,0,0,0.14,0.14,0.14),foot=mesh(root,cyl,rubber,0,0,0,0.3,0.1,0.3),claw=mesh(root,box,dark,0,0,0,0.12,0.08,0.4);
    legs.push({sx,sz,hip,thigh,piston,shin,knee,foot,claw,phase:(sx*sz>0?0:0.5)});
  }
  // hydraulic neck: a boom from the front of the drum up to the head, with a piston and hoses
  root.add(neck);neck.position.set(0,3.05,0.55);
  const boom=mesh(neck,cylLo,dark,0,0.42,0.28,0.11,0.95,0.11);boom.rotation.x=0.6;
  const ram=mesh(neck,cylLo,steel,0.16,0.3,0.12,0.05,0.75,0.05);ram.rotation.x=0.45;
  const hose=mesh(neck,torus,rubber,-0.14,0.36,0.22,0.36,0.36,0.6);hose.rotation.y=Math.PI/2;
  neck.add(aim);aim.position.set(0,0.82,0.56);
  // the lamp head: a deep can, a thick bezel, the lens, a riveted wire cage, cooling fins and a carry yoke
  const can=mesh(aim,cyl,hull,0,0,0,0.46,0.66,0.46);can.rotation.x=Math.PI/2;
  const bezel=mesh(aim,torus,steel,0,0,0.33,0.47,0.47,0.9);
  const lens=mesh(aim,orb,lensMat,0,0,0.3,0.42,0.42,0.1);
  for(let i=0;i<3;i++)mesh(aim,torus,steel,0,0,0.4+i*0.09,0.43-i*0.07,0.43-i*0.07,0.4);
  for(let i=0;i<6;i++){const b=mesh(aim,box,steel,0,0,0.47,0.018,0.84,0.018);b.rotation.z=i*Math.PI/6}
  for(let i=0;i<5;i++)mesh(aim,cyl,dark,0,0,-0.36-i*0.07,0.4,0.025,0.4).rotation.x=Math.PI/2;
  const yoke=mesh(aim,torus,dark,0,0,0,0.52,0.52,0.52);yoke.rotation.y=Math.PI/2;
  mesh(aim,box,hazard,0,0.47,0,0.5,0.06,0.16);
  // the power cable that trails from the rear to the floor
  const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,2.0,-0.9),new THREE.Vector3(0,1.2,-1.6),new THREE.Vector3(0.2,0.2,-2.1),new THREE.Vector3(0.1,0.05,-2.9)]),20,0.06,6),rubber);
  root.add(cable);
  const tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3(),tmpK=new THREE.Vector3(),warm=new THREE.Color(0xffb347),hot=new THREE.Color(0xff3a22);
  let cycle=0,lastT=0;
  root.userData.pose=(t,speed=0,yaw=0,pitch=0,glare=0)=>{
    const dt=Math.max(0,Math.min(0.1,t-lastT));lastT=t;
    cycle+=dt*(0.4+Math.min(2,Math.abs(speed||0))*0.55);
    const walking=Math.min(1,Math.abs(speed||0)/0.5);
    body.position.y=2.45+0.06*Math.sin(cycle*TAU*2)*walking+0.02*Math.sin(t*1.3);
    body.rotation.z=0.035*Math.sin(cycle*TAU)*walking;
    for(const L of legs){
      const p=(cycle+L.phase)%1,lift=walking*Math.max(0,Math.sin(p*TAU))*0.38,stride=walking*Math.cos(p*TAU)*0.42;
      const hip=tmpA.set(L.hip.x,L.hip.y+body.position.y-2.45,L.hip.z);
      const foot=tmpB.set(L.sx*1.55,lift,L.sz*1.15+stride);
      tmpK.set(L.sx*1.45,3.0+lift*0.6+body.position.y-2.45,L.sz*0.95+stride*0.5);
      strut(L.thigh,hip,tmpK,0.085);strut(L.shin,tmpK,foot,0.07);
      L.piston.position.copy(hip).lerp(tmpK,0.5);L.piston.position.y-=0.18;L.piston.quaternion.copy(L.thigh.quaternion);L.piston.scale.set(0.045,L.thigh.scale.y*0.7,0.045);
      L.knee.position.copy(tmpK);L.foot.position.set(foot.x,foot.y+0.05,foot.z);L.claw.position.set(foot.x*1.06,foot.y+0.04,foot.z+L.sz*0.12);
    }
    neck.position.y=3.05+body.position.y-2.45;
    aim.rotation.set(pitch||0,yaw||0,0,'YXZ');
    const g=Math.max(0,Math.min(1,glare||0));
    lensMat.emissive.copy(warm).lerp(hot,g);lensMat.emissiveIntensity=2.2+g*4+0.3*Math.sin(t*23)*g;
    beacon.material.emissiveIntensity=1+Math.max(0,Math.sin(t*6));
  };
  root.userData.aim=aim;root.userData.lens=lens;root.userData.lensMat=lensMat;
  root.userData.pose(0);
  return adaptPose(root,['speed','yaw','pitch','glare']);
}
