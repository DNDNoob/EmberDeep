// Creature models: one home for every animal and monster that more than one scene builds (rooms, the Mob Archive, game.js).
// Each builder returns a THREE.Group with userData.pose(...) where it animates. pose takes the standard options form pose(t,{speed,state,
// attack,fallen,...extra}) as well as the old positional form (see adaptPose in src/lib/anim.js and docs/mobs.md). Build exactly as the rooms do: scene.add(fooModel()).
// Materials come from src/lib/materials.js or are per model; the stillwood animals merge rigid parts with batch().
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';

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
