import * as THREE from 'three';

const rng=(seed)=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const basic=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
export const approachTiming={hail:153,accepted:156,entry:164,land:176};
const dwarfRadius=470000,initialRange=2750000;

function dwarfSurface(){
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=768;
  const g=canvas.getContext('2d'),r=rng(159),w=canvas.width,h=canvas.height;
  g.fillStyle='#79716c';g.fillRect(0,0,w,h);
  function mark(x,y,radius,stops){
    for(const wrap of [x-w,x,x+w]){
      if(wrap+radius<0||wrap-radius>w)continue;
      const gradient=g.createRadialGradient(wrap,y,0,wrap,y,radius);
      for(const [offset,color] of stops)gradient.addColorStop(offset,color);
      g.fillStyle=gradient;g.fillRect(wrap-radius,y-radius,radius*2,radius*2);
    }
  }
  for(let i=0;i<320;i++){
    mark(r()*w,r()*h,14+r()*145,[[0,i%2?'#4f42395e':'#c4ac905e'],[1,'#a4988b00']]);
  }
  for(let i=0;i<1150;i++){
    const x=r()*w,y=r()*h,rad=2+Math.pow(r(),3)*55;
    mark(x,y,rad,[[0,'#4a423c89'],[0.53,'#51484169'],[0.77,'#77736a47'],[0.87,'#bcb3a170'],[1,'#8b7f7100']]);
    if(i%5===0)mark(x-rad*.16,y-rad*.09,rad*.22,[[0,'#e5d9bb90'],[1,'#dfd6bc00']]);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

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
  const leaves=[-1,1].map(side=>{
    const group=new THREE.Group();station.add(group);
    box(group,gate,0,0,0,5.35,7.45,0.32);
    for(let y=-3.15;y<3.3;y+=0.47)box(group,dark,0,y,0.176,5.19,0.12,0.045);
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
  const localRock=new THREE.Mesh(new THREE.IcosahedronGeometry(1,4),new THREE.MeshStandardMaterial({color:0x645951,flatShading:true,roughness:1}));
  localRock.position.set(0,-25,-44);localRock.scale.set(45,19,33);station.add(localRock);
  station.scale.set(1.75,1.2,1.15);
  space.traverse(o=>o.layers.set(1));
  let distance=initialRange;
  function update(elapsed,time){
    const tracking=Math.min(1,elapsed/approachTiming.entry);
    distance=8*Math.pow(initialRange/8,1-Math.pow(tracking,1.55));
    station.position.set(distance*0.11*(1-tracking),2.06,-14-distance);
    dwarf.position.set(station.position.x-dwarfRadius*0.25,-dwarfRadius*0.39,
      station.position.z-Math.sqrt(1-0.25**2-0.39**2)*dwarfRadius-105);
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
  return {update,aimScope};
}
