import * as THREE from 'three';
import {lcg} from './lib/rng.js';
import {PLANETS,STARS,PLANET_STYLES,OBERA_MOONS,MIND_VAULT,KUIPER_BELT,SOLLEL_RINGS,
  beltRocks,binaryPolar,moonOffset,orbitalPosition,orbitPolar} from './kepler-system.js';

export const flightAU=18000000;
const daysPerSecond=.06,orientation=.63;
const cos=Math.cos(orientation),sin=Math.sin(orientation);
const orbitAxes=new THREE.Matrix3().set(cos,0,sin,0,1,0,-sin,0,cos).multiplyScalar(flightAU);

export const KEPLER_FLIGHT_BODIES=[
  ...STARS.map(star=>({...star,kind:'star',radius:star.flightRadius*flightAU})),
  ...PLANETS.map(planet=>{
    const style=PLANET_STYLES[planet.id];
    return {...planet,...style,kind:'planet',radius:style.flightRadius*flightAU};
  }),
  ...OBERA_MOONS.map(moon=>({...moon,kind:'moon',radius:PLANET_STYLES.c.flightRadius*moon.size*flightAU})),
  {id:'belt',name:'Kuiper Belt',kind:'belt',radius:0}
];

const surfaceRotationSeconds={c:144,m0:112,m1:160,m2:196};
export function bodySpin(id,time){
  const period=surfaceRotationSeconds[id];
  return period?time*Math.PI*2/period:time*(id==='A'||id==='B'?.045:.022);
}

export function createKeplerEphemeris(){
  const offsets=KEPLER_FLIGHT_BODIES.map(()=>new THREE.Vector3());
  const vault=new THREE.Vector3(),obera=new THREE.Vector3();
  let day=0;
  // Keep docking and surface physics in the asteroid's local frame. The rest of the sky moves relative to its orbit.
  function relative(out){return out.sub(vault).applyMatrix3(orbitAxes)}
  function update(seconds){
    day=seconds*daysPerSecond;
    vault.fromArray(orbitalPosition(orbitPolar(MIND_VAULT,day),MIND_VAULT.tilt));
    const stars=binaryPolar(day);
    let index=0;
    for(const polar of stars)relative(offsets[index++].fromArray(orbitalPosition(polar)));
    for(const planet of PLANETS){
      const position=offsets[index++].fromArray(orbitalPosition(orbitPolar(planet,day),planet.tilt));
      if(planet.id==='c')obera.copy(position);
      relative(position);
    }
    for(const moon of OBERA_MOONS)relative(offsets[index++].fromArray(moonOffset(moon,day)).add(obera));
    relative(offsets[index].fromArray(orbitalPosition(orbitPolar(KUIPER_BELT,day))));
  }
  update(0);
  return {offsets,update,relative,get beltPhase(){return day%KUIPER_BELT.period*2*Math.PI/KUIPER_BELT.period}};
}

function bodyTexture({id,color,kind}){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(canvas.width,canvas.height);
  const rgb=new THREE.Color(color).convertLinearToSRGB().toArray();
  const random=lcg(id.charCodeAt(0)*365+(id.charCodeAt(1)||0));
  const tau=Math.PI*2;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
    const u=tau*x/canvas.width,v=y/canvas.height,grain=random();
    const warp=Math.sin(u*3+v*18)+.35*Math.sin(u*9-v*27);
    const band=Math.sin(v*49+warp*.4)*.09+Math.sin(v*85+warp*.24)*.055;
    const cloud=Math.sin(u*4+v*29+warp)*Math.cos(u*7-v*22);
    const mottled=Math.sin(u*27+v*39)*Math.cos(u*19-v*57);
    let shade;
    if(kind==='star')shade=.83+grain*.13+mottled*.07+cloud*.09;
    else if(kind==='moon')shade=.72+grain*.16+mottled*.12+cloud*.12;
    else shade=.86+band+cloud*.07+grain*.055;
    const land=id==='c'&&warp+cloud>.58;
    const i=(y*canvas.width+x)*4;
    image.data[i]=255*shade*(land?rgb[0]*1.25:rgb[0]);
    image.data[i+1]=255*shade*(land?rgb[1]*.98:rgb[1]);
    image.data[i+2]=255*shade*(land?rgb[2]*.74:rgb[2]);
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function glowMap(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,8,64,64,64);
  fade.addColorStop(0,'#ffffffa0');fade.addColorStop(.28,'#ffffff7a');
  fade.addColorStop(.62,'#ffffff19');fade.addColorStop(1,'#ffffff00');
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(canvas);
}

export function createKeplerFlight(parent,orbits){
  const glow=glowMap(),sphere=new THREE.SphereGeometry(1,64,42);
  const visuals=KEPLER_FLIGHT_BODIES.flatMap((body,index)=>{
    if(!body.radius)return [];
    const root=new THREE.Group();root.name=body.name;parent.add(root);
    const map=bodyTexture(body);
    const material=body.kind==='star'?new THREE.MeshBasicMaterial({map,toneMapped:false}):
      new THREE.MeshStandardMaterial({map,roughness:.92,emissive:body.color,emissiveIntensity:.13});
    const globe=new THREE.Mesh(sphere,material);root.add(globe);
    if(body.kind==='star'){
      const corona=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:body.color,transparent:true,
        blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
      corona.scale.setScalar(5.8);root.add(corona);
    }
    if(body.id==='d'){
      const {inner,outer,tilt,color}=SOLLEL_RINGS;
      for(let i=0;i<12;i++){
        const low=THREE.MathUtils.lerp(inner,outer,i/12),high=THREE.MathUtils.lerp(inner,outer,(i+.87)/12);
        const ring=new THREE.Mesh(new THREE.RingGeometry(low,high,100),new THREE.MeshBasicMaterial({
          color,side:THREE.DoubleSide,transparent:true,opacity:.28+.35*(.5+.5*Math.sin(i*2.8)),depthWrite:false
        }));
        ring.rotation.x=Math.PI/2-tilt;root.add(ring);
      }
    }
    return [{root,body,globe,offset:orbits.offsets[index]}];
  });
  const rocks=beltRocks().map(rock=>({...rock,x:Math.cos(rock.angle)*rock.radius,z:Math.sin(rock.angle)*rock.radius}));
  const gravel=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({
    roughness:1,emissive:0x49434b,emissiveIntensity:.26
  }),rocks.length);
  gravel.name='Kuiper Belt';gravel.frustumCulled=false;parent.add(gravel);
  const tint=new THREE.Color();
  rocks.forEach(({color},i)=>gravel.setColorAt(i,tint.setHex(color)));
  const pose=new THREE.Object3D(),delta=new THREE.Vector3(),origin=new THREE.Vector3(),rockOffset=new THREE.Vector3();
  // Compress far render distances while preserving bearings and apparent sizes.
  // Navigation and proximity checks use the uncompressed coordinates.
  function resolve(out,asteroid,offset,ship){
    delta.copy(asteroid).add(offset).sub(ship);
    const distance=delta.length(),far=Math.max(0,distance-550000);
    const scale=distance?(550000+3100000*far/(far+3600000))/distance:1;
    const depthScale=far?scale:1;
    out.copy(ship).addScaledVector(delta,depthScale);
    return depthScale;
  }
  return function update(asteroid,flight,time){
    const ship=flight?.position??origin;
    for(const {root,body,globe,offset} of visuals){
      root.visible=!flight?.surfaceLocal||flight.localBody!==body.id;
      root.scale.setScalar(body.radius*resolve(root.position,asteroid,offset,ship));
      globe.rotation.y=bodySpin(body.id,time);
    }
    const phase=orbits.beltPhase,c=Math.cos(phase),s=Math.sin(phase);
    rocks.forEach((rock,i)=>{
      orbits.relative(rockOffset.set(rock.x*c-rock.z*s,rock.height,rock.x*s+rock.z*c));
      const scale=resolve(pose.position,asteroid,rockOffset,ship);
      pose.scale.setScalar(rock.size*flightAU*.10*scale);
      pose.rotation.set(rock.spin,rock.angle+time*.013,0);pose.updateMatrix();
      gravel.setMatrixAt(i,pose.matrix);
    });
    gravel.instanceMatrix.needsUpdate=true;
  };
}
