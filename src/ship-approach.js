import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {createDwarfPlanet,hangarTerrain,approachHeight,approachTerrain,createSurfacePlume} from './dwarf-terrain.js';
import {createKeplerFlight} from './kepler-flight.js';
import {lcg as rng} from './lib/rng.js';

const basic=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
export const approachTiming={hail:153,accepted:156,entry:164,land:176};
export const approachLane={offset:2.8,gate:.9,pad:.32};
export const dwarfRadius=470000;
const initialRange=2750000,closestRange=8;
const regionalRange=160000;

export function approachTimeAtRange(range){
  const fraction=Math.log(THREE.MathUtils.clamp(range,closestRange,initialRange)/closestRange)/Math.log(initialRange/closestRange);
  return approachTiming.entry*(1-fraction)**(1/1.55);
}

export function sampleApproach(elapsed,shipOffset,station,planet,beacon){
  const tracking=Math.min(1,elapsed/approachTiming.entry);
  const range=closestRange*(initialRange/closestRange)**(1-tracking**1.55);
  const x=range*.11*(1-tracking)-shipOffset,z=-14-range;
  const descent=Math.min(range,regionalRange)*.125*THREE.MathUtils.smoothstep(range,30,490);
  const regional=1-THREE.MathUtils.smoothstep(range,regionalRange,690000);
  const latitude=THREE.MathUtils.lerp(.39,1,regional);
  const offset=Math.sqrt(1-latitude*latitude)*dwarfRadius;
  station.set(x,2.06-descent,z);
  planet.set(x-offset*.46,station.y-dwarfRadius*latitude-7.06,z-offset*.888);
  beacon.set(x+217500,36000,z+initialRange-490000);
}

export function buildShipApproach(scene,box,metal,orbits){
  const space=new THREE.Group();
  const sky=new THREE.Group();
  scene.add(space,sky);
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
  sky.add(new THREE.Points(field,new THREE.PointsMaterial({size:1.3,sizeAttenuation:false,vertexColors:true,toneMapped:false})));

  const station=new THREE.Group();space.add(station);
  const dwarf=createDwarfPlanet(dwarfRadius);
  dwarf.name='Dwarf planet';space.add(dwarf);
  const system=new THREE.Group();space.add(system);
  const updateSystem=createKeplerFlight(system,orbits);
  const rockLight=new THREE.DirectionalLight(0xffdabe,2.2);
  rockLight.position.set(-40,28,20);rockLight.layers.enable(1);space.add(rockLight,rockLight.target);
  const fill=new THREE.HemisphereLight(0xaec9ef,0x5f433e,0.5);space.add(fill);

  const frame=metal(0x394650),rib=metal(0x59656d),dark=metal(0x171f25),gate=metal(0x5e7075);
  const zinc=metal(0x88979a),safety=metal(0xbd813f),rubber=metal(0x151b22);
  const amber=basic(0xffb66f),white=basic(0xc4eeff),blue=basic(0x5baccc);
  const survey=new THREE.Group();space.add(survey);
  const buoy=new THREE.Mesh(new THREE.OctahedronGeometry(260),zinc);survey.add(buoy);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(600,32,8,36),rib);survey.add(collar);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(22,22,1500,10),frame);survey.add(pole);
  for(const side of [-1,1]){
    box(survey,frame,side*628,0,0,1230,38,48);
    box(survey,dark,side*880,0,0,610,340,39);
    for(let i=0;i<6;i++){
      const x=side*(625+i*100);
      box(survey,metal(0x274756),x,0,26,87,307,11);
    }
    box(survey,blue,side*1250,0,0,88,88,88);
  }
  const surveyLamp=new THREE.Mesh(new THREE.SphereGeometry(72,10,8),white);
  surveyLamp.position.y=780;survey.add(surveyLamp);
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
    const flank=box(station,frame,side*9.23,3.46,-1.05,4.52,1.05,4.21);
    flank.rotation.z=side*-.44;
    const strip=box(station,blue,side*8.9,3.91,1.09,3.73,.079,.063);
    strip.rotation.z=side*-.44;
    box(station,dark,side*14.7,.30,-13.9,5.8,9.6,1.2);
    box(station,frame,side*15.15,3.98,-9.7,5.17,1.72,10.1);
    const berm=box(station,frame,side*16.83,1.47,-9.4,1.55,7.39,8.55);
    berm.rotation.z=side*-.27;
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
    box(station,dark,x,1.86,-6.03,1.93,6.15,.14);
    for(let y=-.84;y<4.8;y+=.71){
      box(station,rib,x,y,-5.88,1.76,.19,.23);
      box(station,blue,x,y-.13,-5.94,1.47,.057,.04);
    }
    for(const y of [-1.42,5.06])box(station,zinc,x,y,-5.88,2.32,.21,.26);
  }
  const towerX=-19,towerZ=-42,towerBase=approachHeight(towerX,towerZ,dwarfRadius)-.42;
  box(station,frame,towerX,towerBase,towerZ,2.8,.85,2.8);
  for(const x of [-.67,.67])for(const z of [-.67,.67])
    box(station,rib,towerX+x,towerBase+4.8,towerZ+z,.16,9.6,.16);
  for(let i=0;i<5;i++){
    const y=towerBase+1.15+i*1.82;
    box(station,frame,towerX,y,towerZ,1.68,.16,1.68);
    const frontBrace=box(station,zinc,towerX,y+.91,towerZ+.67,.095,2.27,.095);
    frontBrace.rotation.z=(i%2?1:-1)*.635;
    const sideBrace=box(station,zinc,towerX+.67,y+.91,towerZ,.095,2.27,.095);
    sideBrace.rotation.x=(i%2?-1:1)*.635;
  }
  box(station,frame,towerX,towerBase+9.48,towerZ,1.73,.17,1.73);
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(0.5,12,8),basic(0xff5b53));
  beacon.position.set(towerX,towerBase+9.85,towerZ);station.add(beacon);
  const halo=document.createElement('canvas');halo.width=halo.height=64;
  const g=halo.getContext('2d'),glow=g.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#ffd1a9');glow.addColorStop(0.23,'#ff5535b0');glow.addColorStop(1,'#ff332200');
  g.fillStyle=glow;g.fillRect(0,0,64,64);
  const beaconGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(halo),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  beaconGlow.position.copy(beacon.position);beaconGlow.scale.setScalar(4.3);station.add(beaconGlow);
  const region=approachTerrain(dwarfRadius);
  const plume=createSurfacePlume(dwarfRadius);
  station.add(region,plume.group,hangarTerrain(dwarfRadius));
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
  sky.traverse(o=>o.layers.set(2));
  system.traverse(o=>o.layers.set(2));
  rockLight.layers.enable(2);fill.layers.enable(2);
  rockLight.layers.enable(3);fill.layers.enable(3);
  const origin=new THREE.Vector3(),inertialFacing=new THREE.Euler();
  function update(elapsed,time,shipOffset=0,flight,orbitTime=time){
    sampleApproach(elapsed,shipOffset,station.position,dwarf.position,survey.position);
    updateSystem(dwarf.position,flight,orbitTime);
    if(flight?.surfaceLocal&&flight.localBody!=='asteroid')rockLight.layers.disable(1);
    else rockLight.layers.enable(1);
    const altitude=dwarf.position.distanceTo(flight?.position??origin)-dwarfRadius;
    dwarf.layers.set(altitude>4200?2:1);
    dwarf.visible=!flight?.surfaceLocal||flight.localBody!=='asteroid';
    const range=station.position.distanceTo(flight?.position??origin);
    const onRegionalChart=Math.abs(dwarf.position.x-station.position.x)<1&&Math.abs(dwarf.position.z-station.position.z)<1;
    region.visible=onRegionalChart&&!flight?.surfaceLocal&&range<=regionalRange;
    const terrainLayer=range>12000?2:range>2400?3:1;
    region.layers.set(terrainLayer);
    if(region.visible&&range>12000)dwarf.layers.set(2);
    // Near the cut, the regional terrain owns the horizon. The orbit mesh clips
    // into the terrain at grazing angles if it is drawn in the local pass.
    if(region.visible&&range<=12000)dwarf.visible=false;
    plume.group.visible=region.visible&&range<14000;
    for(const puff of plume.group.children)puff.layers.set(terrainLayer);
    plume.update(time);
    if(flight?.orientation)space.quaternion.copy(flight.orientation);
    else space.quaternion.setFromEuler(inertialFacing.set(flight?.pitch??0,-(flight?.yaw??0),0,'YXZ')).invert();
    sky.quaternion.copy(space.quaternion);
    if(flight)space.position.copy(flight.position).negate().applyQuaternion(space.quaternion);
    else space.position.set(0,0,0);
    survey.rotation.set(.14,time*.08,-.24);
    surveyLamp.visible=time%2<1.32;
    const opening=THREE.MathUtils.smoothstep(elapsed,approachTiming.accepted,approachTiming.entry);
    leaves[0].position.x=-2.67-5.2*opening;leaves[1].position.x=2.67+5.2*opening;
    const flash=time%1.45<0.19;
    beacon.material.color.setHex(flash?0xffc9a1:0xa63b37);
    beaconGlow.material.opacity=flash?0.9:0.12;
  }
  const scopeCamera=new THREE.PerspectiveCamera(24,1.68,0.1,6000000);
  scopeCamera.layers.set(1);
  scopeCamera.layers.enable(3);
  const distantCamera=new THREE.PerspectiveCamera();
  const regionalCamera=new THREE.PerspectiveCamera();
  const opticalTarget=new THREE.Vector3();
  function aimScope(){
    scopeCamera.position.set(0,2.22,-13.67);
    opticalTarget.copy(station.position);
    opticalTarget.y+=5;opticalTarget.z-=8;
    space.localToWorld(opticalTarget);
    const distance=scopeCamera.position.distanceTo(opticalTarget);
    if(distance>130)scopeCamera.position.lerp(opticalTarget,1-130/distance);
    scopeCamera.fov=THREE.MathUtils.clamp(2*THREE.MathUtils.radToDeg(Math.atan(36/Math.min(130,Math.max(18,distance)))),24,78);
    scopeCamera.updateProjectionMatrix();
    scopeCamera.lookAt(opticalTarget);
    return scopeCamera;
  }
  update(0,0);
  return {update,
    renderSky(renderer,camera){
      distantCamera.copy(camera,false);
      distantCamera.layers.set(2);
      // A longer near plane keeps distant rings and stellar glows from z-fighting.
      distantCamera.near=1800;
      distantCamera.updateProjectionMatrix();
      renderer.render(scene,distantCamera);
      if(region.visible&&region.layers.isEnabled(3)){
        regionalCamera.copy(camera,false);
        regionalCamera.layers.set(3);
        regionalCamera.near=.7;
        regionalCamera.far=285000;
        regionalCamera.updateProjectionMatrix();
        const clear=renderer.autoClear,background=scene.background;
        renderer.autoClear=false;scene.background=null;renderer.clearDepth();
        try{renderer.render(scene,regionalCamera)}
        finally{renderer.autoClear=clear;scene.background=background}
      }
    },
    renderScope(renderer){
      // The telescope resolves the local approach terrain at this magnification.
      const visible=dwarf.visible,regionVisible=region.visible,regionMask=region.layers.mask;
      dwarf.visible=false;region.visible=true;region.layers.set(3);
      try{renderer.render(scene,aimScope())}
      finally{dwarf.visible=visible;region.visible=regionVisible;region.layers.mask=regionMask}
    }
  };
}
