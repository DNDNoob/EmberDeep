import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {dwarfSurface,hangarTerrain} from './dwarf-terrain.js';

const rng=(seed)=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const basic=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
export const approachTiming={hail:153,accepted:156,entry:164,land:176};
const dwarfRadius=470000,initialRange=2750000;

export function buildShipApproach(scene,box,metal){
  const space=new THREE.Group();
  scene.add(space);
  const rand=rng(422);
  const points=[],colors=[];
  for(let i=0;i<1600;i++){
    const y=rand()*2-1,angle=rand()*Math.PI*2,r=Math.sqrt(1-y*y)*4800000;
    points.push(r*Math.cos(angle),y*4800000,r*Math.sin(angle));
    const v=0.24+rand()*0.67;colors.push(v*0.83,v*0.91,v);
  }
  const field=new THREE.BufferGeometry();
  field.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  field.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  space.add(new THREE.Points(field,new THREE.PointsMaterial({size:1.3,sizeAttenuation:false,vertexColors:true,toneMapped:false})));

  function sun(x,y,z,radius,core,halo){
    const c=document.createElement('canvas');c.width=c.height=256;
    const g=c.getContext('2d');
    const gradient=g.createRadialGradient(128,128,1,128,128,126);
    gradient.addColorStop(0,core);gradient.addColorStop(0.20,core);
    gradient.addColorStop(0.215,halo);gradient.addColorStop(0.27,halo+'90');
    gradient.addColorStop(0.48,halo+'20');gradient.addColorStop(1,halo+'00');
    g.fillStyle=gradient;g.fillRect(0,0,256,256);
    const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
    const star=new THREE.Sprite(new THREE.SpriteMaterial({map,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
    star.position.set(x,y,z);star.scale.setScalar(radius);space.add(star);
  }
  sun(-185,34,-23,84,'#fff5cf','#ff8b3d');
  sun(-194,12,-66,45,'#fff0da','#ff552b');

  const station=new THREE.Group();space.add(station);
  const dwarf=new THREE.Mesh(new THREE.SphereGeometry(dwarfRadius,144,92),
    new THREE.MeshStandardMaterial({map:dwarfSurface(),roughness:0.98}));
  dwarf.name='Dwarf planet';dwarf.rotation.set(0.09,0.82,-0.15);space.add(dwarf);
  const rockLight=new THREE.DirectionalLight(0xffdabe,2.2);
  rockLight.position.set(-40,28,20);rockLight.layers.enable(1);space.add(rockLight);
  const fill=new THREE.HemisphereLight(0xaec9ef,0x5f433e,0.5);space.add(fill);

  const frame=metal(0x394650),rib=metal(0x59656d),dark=metal(0x171f25),gate=metal(0x5e7075);
  const zinc=metal(0x88979a),safety=metal(0xbd813f),rubber=metal(0x151b22);
  const amber=basic(0xffb66f),white=basic(0xc4eeff),blue=basic(0x5baccc);
  // The bay mouth is in front of the rock. Its side walls lead into the landing bay.
  for(const x of [-6.1,6.1]){
    box(station,frame,x,0,-5.75,1.45,8.8,12);
    box(station,amber,x,0.2,0.31,0.13,5.65,0.06);
    for(let z=-1;z>-13;z-=2.6){
      box(station,rib,x*0.91,0,z,0.22,7.2,0.32);
      box(station,white,x*0.86,2.92,z,0.18,0.09,1.18);
    }
  }
  box(station,frame,0,-4,-5.75,13.4,0.7,12);
  box(station,frame,0,4,-5.75,13.4,0.75,12);
  box(station,dark,0,0,-11.7,13.4,8,0.25);
  for(const x of [-4.5,4.5])for(let z=0;z>-11;z-=1.4)box(station,blue,x,-3.64,z,0.11,0.025,0.43);
  for(const x of [-5.7,5.7]){
    box(station,frame,x,1,-12.5,4,10,11);
    for(let y=-1;y<5;y+=1.35)box(station,blue,x*1.18,y,-6.97,0.8,0.12,0.04);
  }
  box(station,rib,0,4.22,0.34,13.5,0.88,0.38);
  box(station,rib,0,-4.03,0.34,13.5,0.63,0.4);
  // Layered pressure frame, shutter tracks and a marked approach apron.
  box(station,frame,0,4.66,-3.43,15.8,1.15,6.9);
  box(station,zinc,0,4.79,0.39,15.7,0.15,0.32);
  box(station,frame,0,-4.53,2.8,18.2,0.35,10.8);
  box(station,dark,0,-4.32,3.4,12.8,0.12,12.08);
  box(station,zinc,0,-4.19,0.57,12.83,0.13,0.77);
  for(const side of [-1,1]){
    const x=side*6.43;
    box(station,zinc,x,0.16,0.49,0.78,8.45,0.51);
    box(station,rubber,x-side*0.3,0.05,0.79,0.115,7.62,0.12);
    box(station,dark,x+side*.83,.19,-0.22,1.05,8.9,1.9);
    for(const y of [-3.16,-.74,1.72,3.65]){
      box(station,rib,x+side*0.86,y,0.83,1.17,0.94,0.14);
      box(station,amber,x+side*0.86,y,0.916,0.3,0.08,0.039);
    }
    for(const z of [0.98,2.87,4.77,6.66,8.42]){
      box(station,rib,side*6.76,-4.18,z,0.48,0.14,0.5);
      box(station,blue,side*6.76,-4.095,z,0.26,0.033,0.19);
      box(station,white,side*5.62,-4.225,z,0.27,0.032,0.88);
    }
    for(let xMark=0;xMark<6;xMark++){
      const stripe=box(station,safety,side*(4.88+xMark*.54),-4.2,.93,0.3,.032,.69);
      stripe.rotation.y=side*.59;
    }
    for(const z of [-3.75,-13.5,-23.2]){
      const support=box(station,frame,side*12.34,-.51,z,.74,9.84,.71);
      support.rotation.z=-side*.63;
      box(station,dark,side*15.57,-4.56,z,1.64,.55,2.17);
    }
    box(station,rib,side*12.28,4.68,-7.22,5.22,.48,6.1);
    for(let i=0;i<7;i++)box(station,zinc,side*(10.18+i*.66),4.99,-7.25,.077,.13,5.31);
    for(const z of [-8.1,-11.8,-15.4])box(station,amber,side*13.94,5.0,z,.12,.076,.34);
  }
  const baySign=worldSign(station,['EMBERDEEP','HANGAR 03'],0,4.46,.73,5.46,.91,{
    background:'#202a2f',border:'#907451',color:'#ffe1ab',font:'700 72px monospace',subFont:'600 40px monospace'
  });
  baySign.name='Emberdeep hangar sign';
  for(const z of [-15,-20.5,-27.3]){
    const conduit=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,23.6,10),dark);
    conduit.rotation.z=Math.PI/2;conduit.position.set(0,3.93,z);station.add(conduit);
  }
  const leaves=[-1,1].map(side=>{
    const group=new THREE.Group();station.add(group);
    box(group,gate,0,0,0,5.35,7.45,0.32);
    for(let y=-3.15;y<3.3;y+=0.47){
      box(group,dark,0,y,0.176,5.19,0.078,0.045);
      box(group,rib,0,y+0.14,0.173,4.96,0.037,0.034);
    }
    for(const x of [-1.83,1.83])box(group,frame,x,0,.22,.26,7.09,.16);
    for(const y of [-2.67,.27,2.86])box(group,zinc,side*1.83,y,.325,.23,.32,.083);
    for(let i=0;i<5;i++){
      const stripe=box(group,safety,-side*(.23+i*.51),-2.98,.21,.29,.72,.027);
      stripe.rotation.z=-side*.55;
    }
    box(group,amber,-side*2.49,0,0.2,0.09,5.9,0.03);
    return group;
  });
  for(const x of [-13,-9.6,9.6,13]){
    box(station,frame,x,2,-9,2.6,7.7,5.8);
    for(let y=-1;y<5;y+=0.71)box(station,blue,x,y,-6.08,1.57,0.12,0.035);
  }
  box(station,rib,-5.8,9.2,-13,0.44,9.6,0.44);
  for(let y=5.6;y<14;y+=1.8)box(station,frame,-5.8,y,-13,1.68,0.23,1.68);
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(0.5,12,8),basic(0xff5b53));
  beacon.position.set(-5.8,14.25,-13);station.add(beacon);
  const halo=document.createElement('canvas');halo.width=halo.height=64;
  const g=halo.getContext('2d'),glow=g.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#ffd1a9');glow.addColorStop(0.23,'#ff5535b0');glow.addColorStop(1,'#ff332200');
  g.fillStyle=glow;g.fillRect(0,0,64,64);
  const beaconGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(halo),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  beaconGlow.position.copy(beacon.position);beaconGlow.scale.setScalar(4.3);station.add(beaconGlow);
  const terrain=hangarTerrain();station.add(terrain);
  // Combine static hardware by material, while the two gate leaves remain independently animated.
  for(const parent of [station,...leaves]){
    const batches=new Map();
    for(const mesh of [...parent.children]){
      if(mesh.geometry?.type!=='BoxGeometry')continue;
      if(!batches.has(mesh.material))batches.set(mesh.material,[]);
      batches.get(mesh.material).push(mesh);
    }
    for(const [material,meshes] of batches){
      if(meshes.length<2)continue;
      const batch=new THREE.InstancedMesh(meshes[0].geometry,material,meshes.length);
      meshes.forEach((mesh,i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);mesh.removeFromParent()});
      parent.add(batch);
    }
  }

  station.scale.set(1.75,1.2,1.15);
  space.traverse(o=>o.layers.set(1));
  let distance=initialRange;
  function update(elapsed,time){
    const tracking=Math.min(1,elapsed/approachTiming.entry);
    distance=8*Math.pow(initialRange/8,1-Math.pow(tracking,1.55));
    station.position.set(distance*0.11*(1-tracking),2.06,-14-distance);
    const skim=1-THREE.MathUtils.smoothstep(distance,450,25000);
    const lateral=THREE.MathUtils.lerp(.25,.018,skim),vertical=THREE.MathUtils.lerp(.39,.999,skim);
    dwarf.position.set(station.position.x-dwarfRadius*lateral,-dwarfRadius*vertical-6,
      station.position.z-Math.sqrt(1-lateral*lateral-vertical*vertical)*dwarfRadius-105);
    const opening=THREE.MathUtils.smoothstep(elapsed,approachTiming.accepted,approachTiming.entry);
    leaves[0].position.x=-2.67-5.2*opening;leaves[1].position.x=2.67+5.2*opening;
    const flash=time%1.45<0.19;
    beacon.material.color.setHex(flash?0xffc9a1:0xa63b37);
    beaconGlow.material.opacity=flash?0.9:0.12;
  }
  const scopeCamera=new THREE.PerspectiveCamera(24,1.68,0.1,6000000);
  scopeCamera.layers.set(1);
  const opticalTarget=new THREE.Vector3();
  function aimScope(){
    scopeCamera.position.set(0,2.22,-13.67);
    opticalTarget.set(station.position.x,station.position.y+5,station.position.z-8);
    if(distance>130)scopeCamera.position.lerp(opticalTarget,1-130/distance);
    scopeCamera.fov=THREE.MathUtils.clamp(2*THREE.MathUtils.radToDeg(Math.atan(36/Math.min(130,Math.max(18,distance)))),24,78);
    scopeCamera.updateProjectionMatrix();
    scopeCamera.lookAt(opticalTarget);
    return scopeCamera;
  }
  update(0,0);
  return {update,renderScope(renderer){
    // The telescope resolves the local approach terrain at this magnification.
    dwarf.visible=false;
    try{renderer.render(scene,aimScope())}finally{dwarf.visible=true}
  }};
}
