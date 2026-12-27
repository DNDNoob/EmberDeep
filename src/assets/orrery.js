// The Kepler-47 orrery: a round timber table under a brass lamp with a little model of the binary stars, the three planets, Obera's moons, the Mind Vault
// station and the Kuiper belt on brass orbit rings, a name tag over each body and three brass control plates (pause, speed, reset).
// Catalog model orreryModel() returns the table at the origin (the lobby places it and owns the clock, the controls and the picking: src/kepler-orrery.js).
//   pose(t)            t is the orrery's own running clock (seconds of lobby time, scaled by the speed switch); moves every body, the belt and the tags
//   userData.parts     {controls:{system,pause,rate,reset} (each {face,draw(label,lit)}), plate:{draw(title,line)} (the name plate on the front),
//                      stage (the group over the table top that a star system stands in), system (this one's own group, to hide), picks (meshes a ray can hit, each with userData.orreryId), foci (id -> body mesh),
//                      reaches (id -> camera reach), names (id -> label), DAY, SIM}
// Lives in its own file (not props.js) because props.js is hashed into the baked-mesh cache key; listed in tools/dup_check.mjs CATALOG_FILES.
import * as THREE from 'three';
import {BINARY,PLANETS,STARS,PLANET_STYLES,OBERA_MOONS,MIND_VAULT,KUIPER_BELT,SOLLEL_RINGS,
  beltRocks,binaryPolar,moonOffset,orbitPolar} from '../kepler-system.js';
import {createDwarfPlanet} from '../dwarf-terrain.js';
import * as mat from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';

export const DAY=1.15,SIM=0.5/24;
export const stationName='Obera Post-Arcology';

export function flat([r,theta],tilt=0){
  // The disk stays on the wood. Bodies sit high enough that a tilted moon
  // or the asteroid's belly never crosses the tabletop.
  return new THREE.Vector3(r*Math.cos(theta),0.62+Math.sin(tilt)*r*0.22,r*Math.sin(theta));
}

export function wire(parent,color,radius,sample){
  const pts=[];
  for(let i=0;i<96;i++)pts.push(sample(i/96));
  const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',0.05);
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,96,radius,5,true),new THREE.MeshStandardMaterial({
    color,metalness:0.82,roughness:0.3,emissive:color,emissiveIntensity:0.22
  }));
  parent.add(mesh);
  return mesh;
}

export function sphere(parent,radius,color,basic){
  const material=basic
    ? new THREE.MeshBasicMaterial({color})
    : new THREE.MeshStandardMaterial({color,roughness:0.55,metalness:0.08,emissive:color,emissiveIntensity:0.12});
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,24,16),material);
  parent.add(mesh);
  return mesh;
}

function plate(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  const map=new THREE.CanvasTexture(canvas);
  function draw(title,line){
    ctx.fillStyle='#1c1612';ctx.fillRect(0,0,512,128);
    ctx.strokeStyle='#c6a15a';ctx.lineWidth=8;ctx.strokeRect(10,10,492,108);
    ctx.fillStyle='#f3e6c8';ctx.textAlign='center';ctx.font='600 46px Georgia, serif';
    ctx.fillText(title,256,62);
    ctx.fillStyle='#c6a15a';ctx.font='500 22px Georgia, serif';
    ctx.fillText(line,256,98,470);
    map.needsUpdate=true;
  }
  draw('KEPLER-47','ORRERY  ·  3 MARCH 2356');
  map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(0.72,0.18,0.02),new THREE.MeshBasicMaterial({map}));
  mesh.position.set(1.33,0.67,0);
  mesh.rotation.y=Math.PI/2;
  return {mesh,draw};
}

function control(group,brass,z,x=1.13){
  const frame=new THREE.Mesh(new THREE.BoxGeometry(0.21,0.042,0.31),brass);
  frame.position.set(x,0.81,z);
  group.add(frame);
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=160;
  const ctx=canvas.getContext('2d');
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(0.29,0.19),new THREE.MeshBasicMaterial({map}));
  face.position.y=0.022;
  face.rotation.set(-Math.PI/2,0,Math.PI/2);
  frame.add(face);
  return {face,draw(label,lit){
    ctx.fillStyle=lit?'#60401d':'#251b14';ctx.fillRect(0,0,256,160);
    ctx.strokeStyle='#be9553';ctx.lineWidth=4;ctx.strokeRect(8,8,240,144);
    ctx.fillStyle='#ffe7bb';ctx.font='bold 46px "Segoe UI", sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,128,81,226);
    map.needsUpdate=true;
  }};
}

// a floating name over a body
export function nameTag(parent,text,width=256){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=64;
  const ctx=canvas.getContext('2d');
  ctx.font='600 40px Georgia, serif';
  ctx.fillStyle='#ffe7c2';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,width/2,34);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false}));
  sprite.scale.set(0.34*width/256,0.085,1);
  parent.add(sprite);
  return sprite;
}

export function orreryModel(){
  const group=new THREE.Group();
  const timber=mat.wood({color:0x2a211c,roughness:0.78});
  const brass=mat.metal({color:0xc6a15a,metalness:0.86,roughness:0.28});
  const top=new THREE.Mesh(new THREE.CylinderGeometry(1.34,1.34,0.08,40),timber);
  top.position.y=0.74;group.add(top);
  const lip=new THREE.Mesh(new THREE.TorusGeometry(1.34,0.016,8,48),brass);
  lip.rotation.x=Math.PI/2;lip.position.y=0.78;group.add(lip);
  for(let k=0;k<6;k++){
    const a=(k/6)*Math.PI*2;
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.05,0.7,6),mat.wood({color:0x4b3930,roughness:0.84}));
    leg.position.set(Math.cos(a)*1.05,0.35,Math.sin(a)*1.05);group.add(leg);
  }
  const front=plate();group.add(front.mesh);
  const system=control(group,brass,0.51,1.05),pause=control(group,brass,0.17),rate=control(group,brass,-0.17),reset=control(group,brass,-0.51,1.05);
  system.face.userData.orreryId='system';
  pause.face.userData.orreryId='pause';
  rate.face.userData.orreryId='speed';
  reset.face.userData.orreryId='reset';
  const lamp=new THREE.PointLight(0xffc27a,16,7,2);
  lamp.position.y=1.7;group.add(lamp);
  const cord=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,0.7,6),brass);
  cord.name='Orrery lamp cord';cord.position.y=2.15;group.add(cord);
  const shade=new THREE.Mesh(new THREE.ConeGeometry(0.26,0.18,16,1,true),new THREE.MeshStandardMaterial({
    color:0xf2bb66,emissive:0x9c4c16,emissiveIntensity:0.85,roughness:0.55,side:THREE.DoubleSide
  }));
  shade.name='Orrery lamp shade';shade.position.y=1.72;group.add(shade);

  const stage=new THREE.Group(),model=new THREE.Group();
  stage.position.y=0.84;stage.scale.setScalar(0.78);group.add(stage);stage.add(model);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.2,0.028,48),mat.metal({color:0x161311,roughness:0.55,metalness:0.4}));
  base.position.y=-0.02;stage.add(base);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.16,0.012,6,56),brass);
  rim.rotation.x=Math.PI/2;rim.position.y=-0.004;stage.add(rim);

  const [A,B]=STARS.map(star=>sphere(model,star.displayRadius,star.color,true));
  const planets=PLANETS.map(planet=>{
    const {displayRadius,color}=PLANET_STYLES[planet.id];
    return sphere(model,displayRadius,color,false);
  });
  const [b,d,c]=planets;
  const rings=new THREE.Mesh(new THREE.RingGeometry(SOLLEL_RINGS.inner,SOLLEL_RINGS.outer,64),new THREE.MeshBasicMaterial({
    color:SOLLEL_RINGS.color,side:THREE.DoubleSide,transparent:true,opacity:0.72,depthWrite:false
  }));
  rings.rotation.x=Math.PI/2-SOLLEL_RINGS.tilt;rings.scale.setScalar(PLANET_STYLES.d.displayRadius);d.add(rings);

  const moons=OBERA_MOONS.map(moon=>({...moon,mesh:sphere(c,moon.size*PLANET_STYLES.c.displayRadius,moon.color,true)}));

  const station=new THREE.Group();station.scale.setScalar(0.109);model.add(station);
  const miniature=createDwarfPlanet(1,72,48);
  miniature.name=stationName;
  miniature.material.color.setHex(0xb8bac6);
  station.add(miniature);
  // A raised hangar marker makes the station readable at tabletop scale.
  const hangar=new THREE.Group();hangar.rotation.y=Math.PI/2;hangar.position.set(.92,.24,0);station.add(hangar);
  const hull=mat.stone({color:0x57676d,roughness:.65});
  const trim=mat.stone({color:0x293840,roughness:.72});
  const light=mat.glow({color:0x7dc9ee});
  function marker(material,x,y,z,w,h,d){
    const block=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    block.position.set(x,y,z);hangar.add(block);
  }
  marker(hull,0,0,0,.52,.29,.24);
  for(const x of [-.27,.27]){
    marker(trim,x,.015,.059,.086,.32,.19);
    marker(light,x,.025,.161,.019,.16,.012);
  }
  for(let y=-.102;y<=.102;y+=.042)marker(trim,0,y,.126,.443,.017,.014);
  marker(trim,-.19,.25,0,.052,.29,.052);
  marker(mat.glow({color:0xff8762}),-.19,.4,0,.07,.055,.07);

  const put=(mesh,p)=>mesh.position.copy(p);
  wire(model,0xf3e2b8,0.004,u=>flat(binaryPolar(u*BINARY.period)[0]));
  wire(model,0xe07a3d,0.004,u=>flat(binaryPolar(u*BINARY.period)[1]));
  PLANETS.forEach((planet,i)=>wire(model,[0x9eb6c9,0xd7c4a1,0x7fbea8][i],0.007,
    u=>flat(orbitPolar(planet,u*planet.period),planet.tilt)));
  wire(model,0xc6a15a,0.005,u=>{
    const p=flat(orbitPolar(MIND_VAULT,u*MIND_VAULT.period),MIND_VAULT.tilt);
    p.y+=0.22;
    return p;
  });

  const {inner:beltInner,outer:beltOuter}=KUIPER_BELT;
  const dust=new THREE.Mesh(new THREE.RingGeometry(beltInner,beltOuter,80),new THREE.MeshBasicMaterial({
    color:0xc5d2dc,side:THREE.DoubleSide,transparent:true,opacity:0.38,depthWrite:false
  }));
  dust.rotation.x=-Math.PI/2;dust.position.y=0.6;model.add(dust);
  const gravelGeo=new THREE.IcosahedronGeometry(1,0);
  const gravelMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.86,metalness:0.04});
  const gravel=new THREE.InstancedMesh(gravelGeo,gravelMat,200);
  const bit=new THREE.Object3D(),tint=new THREE.Color();
  const bits=beltRocks();
  bits.forEach((bit,i)=>gravel.setColorAt(i,tint.setHex(bit.color)));
  if(gravel.instanceColor)gravel.instanceColor.needsUpdate=true;
  model.add(gravel);
  const beltBody=sphere(model,0.018,0xd5ddd8,false);
  const beltHit=new THREE.Mesh(new THREE.TorusGeometry((beltInner+beltOuter)/2,0.07,6,40),new THREE.MeshBasicMaterial({visible:false}));
  beltHit.rotation.x=Math.PI/2;beltHit.position.y=0.6;beltHit.userData.orreryId='belt';model.add(beltHit);

  const tag=(text,width)=>nameTag(model,text,width);
  const tags=[
    [A,tag('Mora'),0.1],
    [B,tag('Osi'),0.08],
    [b,tag(PLANETS[0].name),0.07],
    [d,tag(PLANETS[1].name),0.1],
    [c,tag(PLANETS[2].name),0.08],
    [station,tag(stationName,512),0.22],
    [beltBody,tag('Kuiper belt'),0.06]
  ];
  for(const moon of moons)tags.push([moon.mesh,tag(moon.name),0.05]);

  const picks=[system.face,pause.face,rate.face,reset.face];
  function mark(mesh,id,radius){
    const hit=new THREE.Mesh(new THREE.SphereGeometry(radius,8,6),new THREE.MeshBasicMaterial({visible:false}));
    hit.userData.orreryId=id;
    mesh.add(hit);
    picks.push(hit);
  }
  mark(A,'A',0.09);mark(B,'B',0.06);mark(b,'b',0.05);mark(d,'d',0.08);mark(c,'c',0.06);
  mark(station,'station',1.15);mark(beltBody,'belt',0.05);
  for(const moon of moons)mark(moon.mesh,moon.id,0.018);
  picks.push(beltHit);
  const foci={A,B,b,d,c,station,belt:beltBody,m0:moons[0].mesh,m1:moons[1].mesh,m2:moons[2].mesh};
  const reaches={A:0.32,B:0.24,b:0.18,d:0.42,c:0.2,station:0.49,belt:0.16,m0:0.1,m1:0.09,m2:0.11};
  const names={A:'Mora',B:'Osi',station:stationName,belt:'Kuiper belt',m0:'Obera I',m1:'Obera II',m2:'Obera III'};
  for(const planet of PLANETS)names[planet.id]=planet.name;
  const local=new THREE.Vector3();

  const origin=new THREE.Vector3();
  group.userData.parts={controls:{system,pause,rate,reset},plate:front,stage,system:model,picks,foci,reaches,names};
  group.userData.pose=time=>{
    const t=time*DAY*SIM;
    const [primary,secondary]=binaryPolar(t);
    put(A,flat(primary));
    put(B,flat(secondary));
    PLANETS.forEach((planet,i)=>put(planets[i],flat(orbitPolar(planet,t),planet.tilt)));
    station.position.copy(flat(orbitPolar(MIND_VAULT,t),MIND_VAULT.tilt));
    station.position.y+=0.22;
    station.rotation.y=time*0.35*SIM;
    model.localToWorld(origin.set(0,0,0));
    b.up.set(0,1,0);b.lookAt(origin);
    for(const moon of moons)moon.mesh.position.fromArray(moonOffset(moon,t));
    const spin=time*0.05*SIM;
    for(let i=0;i<bits.length;i++){
      const item=bits[i];
      const th=item.angle+spin;
      bit.position.set(Math.cos(th)*item.radius,0.6+item.height,Math.sin(th)*item.radius);
      bit.rotation.set(item.spin,th,0);
      bit.scale.setScalar(item.size);
      bit.updateMatrix();
      gravel.setMatrixAt(i,bit.matrix);
    }
    gravel.instanceMatrix.needsUpdate=true;
    put(beltBody,flat(orbitPolar(KUIPER_BELT,t*0.35)));
    beltBody.position.y=0.68;
    for(const [obj,sprite,lift] of tags){
      obj.getWorldPosition(local);
      model.worldToLocal(local);
      local.y+=lift;
      sprite.position.copy(local);
    }
  
  };
  return adaptPose(group,[]);
}
