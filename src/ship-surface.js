import * as THREE from 'three';
import {createLandingTerrain} from './dwarf-terrain.js';
import {createSurfaceShip,SHIP_DOCK,hangarRamp} from './hangar.js';
import {dwarfRadius} from './ship-approach.js';

export const landingCeiling=32000,landingSpeed=8000;
export const oxygenCapacity=180;
const departureAltitude=1150,walkLimit=380;

export function createShipSurface(scene,flight){
  const root=new THREE.Group();root.visible=false;root.layers.set(1);scene.add(root);
  const terrain=createLandingTerrain(root),ship=createSurfaceShip(root);
  root.traverse(object=>object.layers.set(1));
  const normal=new THREE.Vector3(),ground=new THREE.Vector3(),forward=new THREE.Vector3(),right=new THREE.Vector3();
  const spaceFacing=new THREE.Quaternion(),surfaceFacing=new THREE.Quaternion(),basis=new THREE.Matrix4();
  const orientation=new THREE.Quaternion();
  const inertialFacing=new THREE.Euler();
  let altitude=0,initialAltitude=0,progress=0,duration=1,motion='';
  const clearance=SHIP_DOCK.y;

  function land(planet){
    normal.copy(flight.position).sub(planet).normalize();
    ground.copy(planet).addScaledVector(normal,dwarfRadius);
    initialAltitude=flight.position.distanceTo(planet)-dwarfRadius;
    spaceFacing.setFromEuler(inertialFacing.set(flight.pitch,-flight.yaw,0,'YXZ')).invert();
    forward.set(Math.sin(flight.yaw),0,-Math.cos(flight.yaw)).projectOnPlane(normal);
    if(forward.lengthSq()<.00001)forward.set(0,1,0).projectOnPlane(normal);
    forward.normalize();right.crossVectors(forward,normal).normalize();
    surfaceFacing.setFromRotationMatrix(basis.makeBasis(right,normal,forward.negate())).invert();
    terrain.shape(normal,right,forward);
    progress=0;duration=3.1+initialAltitude/16000;motion='landing';
    flight.stop();
    positionShip(initialAltitude,0);
  }
  function launch(){
    progress=0;duration=3;motion='launching';flight.stop();
  }
  function positionShip(height,rotation){
    altitude=height;
    flight.position.copy(ground).addScaledVector(normal,height);
    flight.orientation=orientation.copy(spaceFacing).slerp(surfaceFacing,rotation);
    flight.surfaceLocal=height<160;
    root.visible=flight.surfaceLocal;
    root.position.y=-height;
  }
  function tick(dt){
    if(!motion)return;
    progress=Math.min(1,progress+dt/duration);
    const smooth=THREE.MathUtils.smoothstep(progress,0,1);
    if(motion==='landing'){
      // Ease down rapidly in orbit, then settle gently onto the local terrain.
      positionShip(clearance+(initialAltitude-clearance)*(1-smooth)**3,THREE.MathUtils.smoothstep(progress,0,.58));
    }else positionShip(clearance+(departureAltitude-clearance)*smooth,1-THREE.MathUtils.smoothstep(progress,.2,1));
    if(progress<1)return;
    const result=motion;
    motion='';
    if(result==='launching'){
      root.visible=false;flight.orientation=null;flight.surfaceLocal=false;
    }
    return result;
  }
  function sync(state){
    motion=state.motion;progress=state.progress;
    if(motion)tick(0);
    else if(state.landed)positionShip(clearance,1);
    else{root.visible=false;flight.orientation=null;flight.surfaceLocal=false}
  }
  function groundAt(x,z){
    if(Math.abs(x)<hangarRamp.width/2+.13&&z>=-hangarRamp.top-.12&&z<=-hangarRamp.bottom+.25)
      return hangarRamp.height(-z)-clearance;
    return terrain.walkHeight(x,z)-clearance;
  }
  function collide(body,origin){
    const radius=Math.hypot(body.x,body.z);
    if(radius>walkLimit){
      body.x*=walkLimit/radius;body.z*=walkLimit/radius;
    }
    if(body.z<-hangarRamp.bottom-.26&&body.z>-hangarRamp.top&&Math.abs(body.x)<hangarRamp.width/2+.18)
      body.x=THREE.MathUtils.clamp(body.x,-1.83,1.83);
    if(body.z>-13.6&&body.z<-hangarRamp.top&&Math.abs(body.x)<5.3){
      if(body.z>7.85&&Math.abs(body.x)<1.83)body.z=-hangarRamp.top+.005;
      else body.x=body.x<0?-5.3:5.3;
    }
    terrain.collide(body,clearance);
    const {x,z}=origin,base=terrain.height(x,z),feet=body.y+clearance;
    function tooSteep(nx,nz){
      const floor=terrain.height(nx,nz);
      return floor>feet+.12&&floor-base>Math.hypot(nx-x,nz-z)*1.05;
    }
    if(tooSteep(body.x,body.z)){
      if(!tooSteep(x,body.z))body.x=x;
      else if(!tooSteep(body.x,z))body.z=z;
      else{body.x=x;body.z=z}
    }
  }
  return {land,launch,tick,groundAt,collide,sync,snapshot:()=>({motion,progress,landed:!motion&&root.visible}),
    update(time,outside,airlock){ship.update(time,outside,airlock>0)},
    get motion(){return motion},
    get coordinates(){
      const lat=Math.round(THREE.MathUtils.radToDeg(Math.asin(normal.y))*10)/10;
      const lon=Math.round(THREE.MathUtils.radToDeg(Math.atan2(normal.z,normal.x))*10)/10;
      return Math.abs(lat).toFixed(1)+'° '+(lat<0?'S':'N')+'  '+Math.abs(lon).toFixed(1)+'° '+(lon<0?'W':'E');
    }};
}
