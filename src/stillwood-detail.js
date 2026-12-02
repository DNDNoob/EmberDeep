import * as THREE from 'three';
import {makeHollowTree} from './stillwood-hollow.js';
import {createFoxHunt,stepFoxHunt} from './stillwood-hunt.js';

const TAU=2*Math.PI;
const material=(color,extra)=>new THREE.MeshStandardMaterial({color,roughness:0.87,...extra});
const group=(parent,x=0,y=0,z=0)=>{
  const g=new THREE.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
};
function mesh(parent,geometry,mat,x,y,z,sx=1,sy=1,sz=1){
  const m=new THREE.Mesh(geometry,mat);
  m.position.set(x,y,z);
  m.scale.set(sx,sy,sz);
  parent.add(m);
  return m;
}

// Merge rigid parts by material while leaving wings, limbs and tails free to move.
function batch(root){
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
  return root;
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
  return root;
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
  return root;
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
  return root;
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
  return root;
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
  return root;
}

function hive(parent){
  const amber=material(0xca8d3f),paper=material(0xe4b264),edge=material(0x906033),hole=material(0x2e241b);
  const ring=new THREE.TorusGeometry(1,0.09,6,20);
  const orb=new THREE.SphereGeometry(1,16,10);
  mesh(parent,orb,amber,0,0,0,0.34,0.47,0.32);
  for(let i=0;i<9;i++){
    const y=-0.34+i*0.085,r=0.34*Math.sqrt(1-(y/0.47)**2);
    mesh(parent,ring,i%3===0?edge:paper,0,y,0,r,0.93*r,0.38).rotation.x=Math.PI/2;
  }
  mesh(parent,orb,edge,0,-0.11,0.305,0.096,0.077,0.037);
  mesh(parent,orb,hole,0,-0.11,0.335,0.064,0.052,0.021);
  mesh(parent,new THREE.CylinderGeometry(0.035,0.07,0.26,7),edge,0,0.49,0).rotation.z=0.12;
}

function lamp(parent){
  const iron=material(0x313832,{metalness:0.52}),trim=material(0x706142,{metalness:0.43});
  const glass=material(0xf0ce85,{emissive:0xe6aa54,emissiveIntensity:0.62,roughness:0.29});
  const column=(mat,a,b,h,y)=>mesh(parent,new THREE.CylinderGeometry(a,b,h,8),mat,0,y,0);
  column(iron,0.14,0.23,0.15,0.06); column(trim,0.087,0.13,0.23,0.23);
  column(iron,0.04,0.068,1.44,1); column(trim,0.077,0.072,0.085,1.61);
  column(iron,0.178,0.073,0.13,1.77); column(glass,0.128,0.118,0.32,1.985);
  column(iron,0.057,0.203,0.16,2.23); column(trim,0.023,0.046,0.086,2.35);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    mesh(parent,new THREE.BoxGeometry(0.028,0.36,0.027),iron,Math.cos(a)*0.126,1.985,Math.sin(a)*0.126);
  }
}

function guardian(root,stone,moss,weathered){
  const [gray,face,shade,pale]=stone;
  const orb=new THREE.SphereGeometry(1,13,10),chip=new THREE.IcosahedronGeometry(1,1);
  const carve=(mat,x,y,z,a,b,c)=>mesh(root,orb,mat,x,y,z,a,b,c);
  const profile=[[0.48,0.36],[0.49,0.40],[0.43,0.61],[0.33,0.98],[0.29,1.31],[0.31,1.48],[0.38,1.74],[0.43,1.99],[0.25,2.12],[0.15,2.15]];
  const robe=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),36);
  const vertices=robe.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i),a=Math.atan2(x,z);
    const fold=1+0.09*Math.sin(a*10+y*0.9)+0.035*Math.cos(a*17-y*2);
    vertices.setXYZ(i,x*fold+0.065*(y-1.1)**2,y,z*fold*(z>0?0.63:0.84));
  }
  robe.computeVertexNormals();
  mesh(root,robe,gray,0,0,0);
  const segment=(a,b,r0,r1,mat)=>{
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),axis=to.clone().sub(from),mid=from.lerp(to,0.5);
    const ob=mesh(root,new THREE.CylinderGeometry(r1,r0,axis.length(),10),mat,mid.x,mid.y,mid.z);
    ob.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  };
  for(const side of [-1,1]){
    const shoulder=[side*0.34,1.96,0.03],elbow=[side*0.45,1.65,0.16];
    const wrist=weathered?[side*0.49,1.32,0.11]:[side*0.09,1.51,0.36];
    segment(shoulder,elbow,0.16,0.12,gray);
    if(weathered&&side===1){mesh(root,chip,pale,...elbow,0.12,0.075,0.12);continue}
    segment(elbow,wrist,0.13,0.074,face);
    carve(face,...wrist,0.079,0.072,0.072);
    for(let i=0;i<3;i++){
      segment([side*(0.16+i*0.055),1.96,0.22],[side*(0.10+i*0.04),1.69-i*0.07,0.23],0.025,0.014,i===0?pale:gray);
    }
  }
  carve(shade,0,2.19,0,0.152,0.16,0.146);
  carve(gray,0,2.34,0,0.238,0.33,0.221);
  carve(shade,0,2.33,0.172,0.169,0.207,0.071);
  carve(face,weathered?-0.015:0,2.33,0.212,0.123,0.174,0.061);
  carve(pale,0,2.32,0.269,0.027,0.061,0.041);
  carve(shade,0,2.265,0.265,0.047,0.009,0.012);
  for(const side of [-1,1]){
    carve(shade,side*0.052,2.366,0.262,0.033,0.012,0.009).rotation.z=side*0.18;
    carve(face,side*0.164,2.38,0.155,0.032,0.15,0.055).rotation.z=-side*0.22;
  }
  const brow=mesh(root,new THREE.TorusGeometry(0.16,0.022,5,16,2.24),pale,0,2.45,0.166);
  brow.rotation.z=0.45;
  mesh(root,chip,pale,0,2.5,0.221,0.039,0.057,0.023);
  carve(pale,-0.17,1.89,0.236,0.064,0.066,0.024);
  if(!weathered){
    mesh(root,new THREE.BoxGeometry(0.085,0.96,0.047),pale,0,0.99,0.39);
    mesh(root,new THREE.BoxGeometry(0.35,0.053,0.079),gray,0,1.45,0.383);
    mesh(root,chip,pale,0,1.64,0.39,0.061,0.058,0.054);
  }
  const vine=Array.from({length:8},(_,i)=>{
    const y=0.22+i*0.225,x=-0.40+0.037*i+0.041*Math.sin(i*1.8);
    return new THREE.Vector3(x,y,0.31-0.013*i);
  });
  const stem=new THREE.CatmullRomCurve3(vine);
  mesh(root,new THREE.TubeGeometry(stem,16,0.016,5,false),moss,0,0,0);
  for(let i=1;i<vine.length;i++){
    const {x,y,z}=vine[i];
    mesh(root,chip,moss,x+(i%2?0.065:-0.063),y,z,0.082,0.039,0.024).rotation.z=i%2?0.56:-0.56;
  }
  for(const [x,y,z,w] of [[0.14,0.44,0.31,0.18],[0.29,0.61,0.24,0.12],[-0.34,1.63,0.27,0.085],[-0.17,2.48,0.13,0.09]]){
    mesh(root,chip,moss,x,y,z,w,w*0.37,0.021);
  }
}

function stonework(root,solid,ground,kind,broken){
  const stone=[0x74756b,0x858478,0x64695e,0x969081,0x777567].map(c=>material(c));
  const moss=material(0x64774a);
  const block=new THREE.IcosahedronGeometry(1,1);
  let index=0;
  const chipped=(p,x,y,z,w,h,d,tilt=0)=>{
    // Beveled cuboids with seeded corner damage, varied between courses.
    const g=new THREE.BoxGeometry(w,h,d,2,2,2),a=g.attributes.position;
    for(let i=0;i<a.count;i++){
      const x0=a.getX(i),y0=a.getY(i),z0=a.getZ(i);
      const corners=+(x0!==0)+ +(y0!==0)+ +(z0!==0);
      const inset=corners===3?0.86:corners===2?0.98:1;
      const chip=0.024*Math.sin(x0*37+y0*49+z0*53+index*1.7);
      a.setXYZ(i,x0*inset+chip,y0*inset+chip*0.7,z0*inset+chip*0.55);
    }
    g.computeVertexNormals();
    const m=mesh(p,g,stone[index++%stone.length],x,y,z);
    m.rotation.z=tilt;
  };
  if(kind==='statue'){
    const statue=group(root,0,ground(0,0),0);
    chipped(statue,0,0.08,0,1.18,0.28,0.94,broken?0.06:0);
    chipped(statue,0,0.27,0,1.04,0.18,0.79);
    guardian(statue,stone,moss,broken);
    solid.push([0,0,0.56]);
    return;
  }
  const arch=group(root,0,ground(0,0),0);
  arch.rotation.y=0.08;
  for(const s of [-1,1]){
    for(let row=0;row<5;row++)chipped(arch,s*(1.23+0.025*Math.sin(row*3)),row*0.34+0.06,0,0.72-row*0.027,0.36,0.74,0.04*s*Math.sin(row*4));
    chipped(arch,s*1.22,1.72,0,0.75,0.18,0.76);
    for(const [dx,y,w,h] of [[-0.15,0.22,0.14,0.071],[0.06,0.52,0.12,0.042],[-0.18,0.9,0.069,0.1]]){
      mesh(arch,block,moss,s*(1.23+dx),y,0.36,w,h,0.032).rotation.z=s*0.61;
    }
  }
  for(let i=0;i<=8;i++){
    if(broken&&i>2&&i<6)continue;
    const a=i*Math.PI/8;
    chipped(arch,1.22*Math.cos(a),1.77+1.13*Math.sin(a),0,0.46,i===4?0.47:0.37,0.65,a-Math.PI/2);
  }
  if(broken){
    chipped(arch,0.3,0.19,-0.55,0.78,0.48,0.54,-0.4);
    chipped(arch,-0.36,0.16,-1.05,0.63,0.39,0.5,0.12);
    solid.push([0.25,-0.6,0.36],[-0.43,-1.02,0.27]);
  }
  for(const [x,z,rows] of [[-2.2,-0.18,3],[-2.93,-0.28,2],[-3.59,-0.37,1],[1.93,0.22,2]]){
    const y=ground(x,z);
    for(let i=0;i<rows;i++)chipped(root,x+0.06*(i%2),y+0.1+i*0.29,z,0.76,0.31,0.68,(i+1)*0.031);
    solid.push([x,z,0.39]);
  }
  solid.push([-1.22,0.1,0.43],[1.21,-0.1,0.43]);
  for(let i=0;i<14;i++){
    const x=Math.sin(i*2.6)*3.8,z=Math.cos(i*4.6)*1.15,y=ground(x,z);
    mesh(root,block,i%3===0?moss:stone[i%stone.length],x,y+0.041,z,0.1+(i%4)*0.067,0.1+(i%3)*0.034,0.16).rotation.y=i*2.1;
  }
}

export const DETAIL_OAK={x:5.85,z:-8.05};
const ENTRANCE={key:'entrance',kind:'entrance',x:0,z:0,turn:0};
const SITE_SPACING=48;
const SITE_KINDS=['grove','hives','hollow','wildlife'];
const SITE_RADII={grove:3.5,hives:4.15,hollow:6.1,wildlife:6};
const SITE_OFFSETS={hives:[-5.15,7.0]};
const LANDMARK_SPACING=56;
const LANDMARKS=[
  {kind:'statue',dx:0,dz:0,salt:0x125a321,radius:2.45,density:0.83},
  {kind:'arch',dx:28,dz:0,salt:0x3958f2b,radius:4.35,density:0.86},
  {kind:'lamppost',dx:14,dz:28,salt:0x523462d,radius:2.2,density:0.93},
];

function placementSeed(x,z,seed){
  let n=(seed^Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495))|0;
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}

function habitat(ix,iz,seed){
  if(ix===0&&iz===0)return null;
  const hash=placementSeed(ix,iz,seed);
  const kind=SITE_KINDS[(ix+iz*2+seed)&3];
  return {key:ix+','+iz,kind,x:ix*SITE_SPACING+((hash&255)/255-0.5)*17,
    z:iz*SITE_SPACING+(((hash>>>8)&255)/255-0.5)*17,turn:(hash>>>16)/65536*TAU,radius:SITE_RADII[kind],seed:hash};
}

function nearHabitat(x,z,r,seed){
  const reach=r+SITE_RADII.hollow+8.5;
  for(let iz=Math.ceil((z-reach)/SITE_SPACING);iz<=Math.floor((z+reach)/SITE_SPACING);iz++){
    for(let ix=Math.ceil((x-reach)/SITE_SPACING);ix<=Math.floor((x+reach)/SITE_SPACING);ix++){
      const site=habitat(ix,iz,seed);
      if(site&&Math.hypot(site.x-x,site.z-z)<site.radius+r)return true;
    }
  }
  return false;
}

// Each structure has its own spawn roll and location. Offset grids keep the
// three types at least 18 meters apart even at the edges of a search window.
export function stillwoodSites(seed,x,z,reach){
  const out=[];
  const cell=v=>Math.round(v/SITE_SPACING);
  for(let iz=cell(z-reach-9);iz<=cell(z+reach+9);iz++){
    for(let ix=cell(x-reach-9);ix<=cell(x+reach+9);ix++){
      const site=habitat(ix,iz,seed);
      if(site&&Math.hypot(site.x-x,site.z-z)<=reach)out.push(site);
    }
  }
  for(const {kind,dx,dz,salt,radius,density} of LANDMARKS){
    const firstX=Math.ceil((x-reach-dx-5)/LANDMARK_SPACING),lastX=Math.floor((x+reach-dx+5)/LANDMARK_SPACING);
    const firstZ=Math.ceil((z-reach-dz-5)/LANDMARK_SPACING),lastZ=Math.floor((z+reach-dz+5)/LANDMARK_SPACING);
    for(let iz=firstZ;iz<=lastZ;iz++)for(let ix=firstX;ix<=lastX;ix++){
      const hash=placementSeed(ix,iz,seed^salt);
      if(hash/0x100000000>=density)continue;
      const px=ix*LANDMARK_SPACING+dx+((hash&255)/255-0.5)*10;
      const pz=iz*LANDMARK_SPACING+dz+(((hash>>>8)&255)/255-0.5)*10;
      if(Math.hypot(px-x,pz-z)>reach||Math.hypot(px,pz)<15||nearHabitat(px,pz,radius+1.5,seed))continue;
      const turn=placementSeed(ix,iz,seed^salt^0x71ca679)/0x100000000*TAU;
      out.push({key:kind+':'+ix+','+iz,kind,x:px,z:pz,turn,radius,seed:hash});
    }
  }
  return out;
}

function sitePoint(site,x,z){
  const offset=SITE_OFFSETS[site.kind];
  if(offset){x+=offset[0];z+=offset[1]}
  const c=Math.cos(site.turn),s=Math.sin(site.turn);
  return [site.x+c*x+s*z,site.z-s*x+c*z];
}

export function detailOakAt(site){
  return sitePoint(site,DETAIL_OAK.x,DETAIL_OAK.z);
}

// Keep space for the hive oak near the entrance.
export function stillwoodDetailClearance(x,z,pad=0){
  return Math.hypot(x-4.5,z+6.9)<3.5+pad;
}

function disposeModel(root){
  const geometries=new Set(),materials=new Set();
  root.traverse(m=>{if(m.isMesh){geometries.add(m.geometry);materials.add(m.material)}});
  for(const g of geometries)g.dispose();
  for(const m of materials)m.dispose();
  root.removeFromParent();
}

function createSite(parent,{ground:worldGround,seed,low,site,animals}){
  const root=group(parent,site.x,0,site.z),pieces=new THREE.Group(),layout=new THREE.Group(),solid=[];
  const ground=(x,z)=>worldGround(...sitePoint(site,x,z));
  const {kind}=site,grove=kind==='grove',apiary=kind==='entrance'||kind==='hives';
  root.name='Still Wood '+kind;
  root.rotation.y=site.turn;
  const offset=SITE_OFFSETS[kind];
  if(offset)layout.position.set(offset[0],0,offset[1]);
  root.add(layout);
  if(kind==='statue'||kind==='arch')stonework(pieces,solid,ground,kind,(site.seed&1)===1);
  if(kind==='lamppost'){
    lamp(group(pieces,0,ground(0,0),0));
    solid.push([0,0,0.2]);
  }
  const hives=[[4.35,-7.15,1.79,1],[6.96,-8.39,2.19,0.67]];
  if(apiary){
    const branch=material(0x5e4935);
    for(const [x,z,height,scale] of hives){
      const y=ground(x,z)+height;
      const nest=group(pieces,x,y,z);
      nest.scale.setScalar(scale);
      hive(nest);
      const start=new THREE.Vector3(DETAIL_OAK.x,ground(DETAIL_OAK.x,DETAIL_OAK.z)+2.35+scale*0.26,DETAIL_OAK.z);
      const end=new THREE.Vector3(x,y+0.61*scale,z);
      const delta=start.clone().sub(end),mid=start.clone().lerp(end,0.5);
      mesh(pieces,new THREE.CylinderGeometry(0.13,0.033,delta.length(),8),branch,mid.x,mid.y,mid.z)
        .quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    }
  }
  const hollow=kind==='hollow'?makeHollowTree(site,ground,pieces):null;
  if(pieces.children.length)layout.add(batch(pieces));
  const [hx,hz,height]=hives[0],hy=ground(hx,hz)+height;
  const squirrels=animals.take('red-squirrel',grove||apiary?(low?1:2):kind==='wildlife'?1:0,squirrelModel);
  const bees=animals.take('honeybee',apiary?(low?3:6):0,beeModel);
  const foxes=animals.take('red-fox',kind==='wildlife'?1:0,foxModel);
  const bunnies=animals.take('woodland-rabbit',kind==='wildlife'?(low?2:3):hollow?1:0,bunnyModel);
  const fauna=[
    {id:'red-squirrel',models:squirrels,range:6,height:0.28},
    {id:'honeybee',models:bees,range:3.5,height:0},
    {id:'red-fox',models:foxes,range:12,height:0.46},
    {id:'woodland-rabbit',models:bunnies,range:8,height:0.24},
  ].filter(a=>a.models.length);
  for(const {models} of fauna)layout.add(...models);
  const phase=((site.seed??seed)%100)*0.061;
  const hunt=foxes.length?createFoxHunt(...sitePoint(site,-1.15+2.65*Math.cos(phase),0.1+2.65*Math.sin(phase)),site.turn-phase):null;
  const positionAnimal=(m,x,z,hop,angle,time,speed,dt=0)=>{
    const state=m.userData;
    m.visible=(state.coverUntil??0)<=time;
    if(state.escape){
      const e=state.escape;
      x+=e.x;z+=e.z;
      e.x*=Math.exp(-dt*0.52);e.z*=Math.exp(-dt*0.52);
    }
    if((state.fleeUntil??0)>time){
      const dx=x-m.position.x,dz=z-m.position.z;
      if(Math.hypot(dx,dz)>0.003)angle=Math.atan2(dx,dz);
      hop+=Math.max(0,Math.sin(time*16))**2*0.115;
      speed=1;
    }
    m.position.set(x,ground(x,z)+hop,z);
    m.rotation.y=angle;
    m.userData.pose(time,speed);
  };
  return {
    site,hollow,fauna,hunt,solid:solid.map(([x,z,r])=>[...sitePoint(site,x,z),r]),
    huntStep(t,dt,prey,open){
      const a=t*0.34+phase,[x,z]=sitePoint(site,-1.15+Math.cos(a)*2.65,0.1+Math.sin(a)*2.65);
      stepFoxHunt(hunt,dt,{x,z},prey,open);
      const dx=hunt.x-site.x,dz=hunt.z-site.z,c=Math.cos(site.turn),s=Math.sin(site.turn);
      const fox=foxes[0],lx=dx*c-dz*s,lz=dx*s+dz*c;
      positionAnimal(fox,lx,lz,hunt.jump+0.016*Math.abs(Math.sin(t*7)),hunt.yaw-site.turn,t,hunt.speed);
      fox.updateMatrixWorld();
    },
    step(t,dt,player,hidden){
      const distance=Math.hypot(player.x-site.x,player.z-site.z);
      root.visible=distance<(low?42:54);
      if(!root.visible)return false;
      for(let i=0;i<squirrels.length;i++){
        const m=squirrels[i],a=t*0.56+phase+i*2.7,r=0.72+i*0.25;
        const sx=(grove?0:apiary?4.91:-2.8)+Math.cos(a)*r-i*0.55;
        const sz=(grove?0:apiary?-5.59:1.6)+Math.sin(a)*r-i*0.58;
        positionAnimal(m,sx,sz,0.055*Math.max(0,Math.sin(a*14))**2,-a,t,undefined,dt);
      }
      for(let i=0;i<bees.length;i++){
        const m=bees[i],a=t*(1.9+i*0.12)+i*TAU/bees.length+phase,r=0.51+0.11*i;
        m.position.set(hx+Math.cos(a)*r,hy+0.19*Math.sin(a*1.7+i),hz+Math.sin(a)*r*0.67+0.31);
        m.rotation.set(0.17*Math.sin(a),-a,0.19*Math.cos(a));
        m.userData.pose(t+i);
      }
      for(let i=0;i<bunnies.length;i++){
          const m=bunnies[i],p=m.userData;
          const [wx,wz]=sitePoint(site,m.position.x,m.position.z);
          const alert=!hidden&&p.angle!==undefined&&Math.hypot(player.x-wx,player.z-wz)<2.7;
          p.pace=THREE.MathUtils.lerp(p.pace??0,Number(alert),Math.min(1,dt*4));
          p.angle=(p.angle??(phase+i*1.9))+dt*(0.27+p.pace*1.19)*Math.pow(0.52+0.48*Math.sin(t*6+i),2);
          const a=p.angle,r=hollow?1.3:1.23+i*0.27;
          const cx=hollow?2.65:2.5,cz=hollow?-1.6:-1.55+i*1.17;
          const hop=Math.max(0,Math.sin(t*6+i))**2*(0.055+p.pace*0.14);
          positionAnimal(m,cx+Math.cos(a)*r,cz+Math.sin(a)*r,hop,-a,t,p.pace,dt);
      }
      root.updateMatrixWorld(true);
      return true;
    },
    dispose(){
      for(const a of fauna)animals.give(a.id,a.models);
      disposeModel(root);
    }
  };
}

export function streamStillwoodDetails(parent,{ground,seed,low,sitesNear}){
  const active=new Map(),seen=new Set(),target=new THREE.Vector3();
  const pool=new Map();
  const animals={
    take(id,count,build){
      const available=pool.get(id);
      return Array.from({length:count},()=>available?.pop()||build());
    },
    give(id,models){
      if(!pool.has(id))pool.set(id,[]);
      const available=pool.get(id);
      for(const m of models){
        if(available.length>=8){disposeModel(m);continue}
        m.removeFromParent();
        m.userData={pose:m.userData.pose};
        m.visible=true;m.position.set(0,0,0);m.rotation.set(0,0,0);
        available.push(m);
      }
    }
  };
  let solids=[],hollows=[],pending=[],defer=false;
  const targets=[];
  const near=(x,z)=>hollows.find(h=>h.nearRoof(x,z));
  const mount=site=>active.set(site.key,createSite(parent,{ground,seed,low,site,animals}));
  const refresh=()=>{
    solids=[...active.values()].flatMap(d=>d.solid);
    hollows=[...active.values()].flatMap(d=>d.hollow?[d.hollow]:[]);
  };
  return {
    get solids(){return solids},
    get hollows(){return hollows},
    habitats:()=>[...active.values()].filter(d=>d.hunt).map(d=>d.site),
    hunts:()=>[...active.values()].filter(d=>d.hunt).map(d=>({...d.hunt,target:undefined,site:d.site.key})),
    list:()=>[...active.values()].map(d=>({...d.site})),
    wildlife:()=>[...active.values()].flatMap(d=>d.fauna.flatMap(a=>a.models.map(m=>{
      target.setFromMatrixPosition(m.matrixWorld);
      return {id:a.id,site:d.site.key,x:target.x,y:target.y,z:target.z,yaw:m.rotation.y+d.site.turn};
    }))),
    sync(x,z){
      const reach=low?54:66,distance=site=>Math.hypot(site.x-x,site.z-z);
      // Keep an outer buffer for sites already built. Crossing a chunk edge
      // queues distant models while nearby colliders are installed immediately.
      const wanted=sitesNear(x,z,reach+11).filter(site=>active.has(site.key)||distance(site)<reach);
      if(Math.hypot(x,z)<reach+(active.has(ENTRANCE.key)?11:0))wanted.push(ENTRANCE);
      const keys=new Set(wanted.map(s=>s.key));
      let changed=false;
      for(const [key,detail] of active)if(!keys.has(key)){detail.dispose();active.delete(key);changed=true}
      pending=[];
      for(const site of wanted){
        if(active.has(site.key))continue;
        if(distance(site)<26){mount(site);changed=true}
        else pending.push(site);
      }
      pending.sort((a,b)=>distance(a)-distance(b));
      defer=pending.length>0;
      if(changed)refresh();
    },
    pump(){
      if(defer){defer=false;return}
      if(!pending.length)return;
      mount(pending.shift());
      refresh();
    },
    floor(x,z,y){for(const hollow of hollows)y=hollow.floor(x,z,y);return y},
    canStand(b){return !near(b.x,b.z)},
    shelter(b){return hollows.find(h=>h.covers(b.x,b.z))?.site},
    hidden(b){return hollows.some(h=>h.inside(b.x,b.z))},
    step(t,dt,player,eye,dir,report,birds,open){
      const hidden=this.hidden(player);
      const visible=[];
      for(const detail of active.values()){
        if(detail.step(t,dt,player,hidden))visible.push(detail);
      }
      if(visible.some(d=>d.hunt)){
        targets.length=0;
        for(const d of visible)for(const a of d.fauna){
          if(a.id!=='red-squirrel'&&a.id!=='woodland-rabbit')continue;
          for(const m of a.models){
            if(!m.visible)continue;
            const {x,z}=target.setFromMatrixPosition(m.matrixWorld);
            targets.push({key:m,kind:a.id,x,z,
              flee(fx,fz){
                const dx=x-fx,dz=z-fz,n=Math.hypot(dx,dz)||1;
                if(!open(x+dx/n*0.42,z+dz/n*0.42))return;
                m.userData.fleeUntil=t+0.29;
                const e=m.userData.escape??={x:0,z:0},c=Math.cos(d.site.turn),s=Math.sin(d.site.turn);
                e.x+=(c*dx-s*dz)/n*dt*3.35;e.z+=(s*dx+c*dz)/n*dt*3.35;
                const r=Math.hypot(e.x,e.z);
                if(r>2.8){e.x*=2.8/r;e.z*=2.8/r}
              },
              caught(){m.userData.coverUntil=t+13;m.visible=false}
            });
          }
        }
        for(const b of birds.birds){
          if(b.mode!=='perch'&&!(b.mode==='land'&&b.y-ground(b.x,b.z)<0.36))continue;
          targets.push({key:b,kind:'bird',x:b.x,z:b.z,
            flee(x,z){const d=Math.hypot(x-b.x,z-b.z);if(d<1.65&&d>0.91)birds.flush(b,x,z)},
            caught(){b.mode='cover';b.until=11}
          });
        }
        for(const d of visible)if(d.hunt)d.huntStep(t,dt,targets,open);
      }
      if(hidden||!report)return;
      for(const detail of visible){
        for(const a of detail.fauna){
          if(seen.has(a.id))continue;
          if(a.models.some(m=>{
            if(!m.visible)return false;
            target.set(0,a.height,0).applyMatrix4(m.matrixWorld);
            return report.spotted(eye,dir,[target.x,target.y,target.z],a.range);
          })){
            seen.add(a.id);
            report.mob(a.id,seed);
          }
        }
      }
    },
    dispose(){
      for(const detail of active.values())detail.dispose();
      for(const models of pool.values())for(const m of models)disposeModel(m);
      active.clear();pool.clear();
    }
  };
}
