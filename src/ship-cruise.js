import * as THREE from 'three';
import {approachTimeAtRange,dwarfRadius,sampleApproach} from './ship-approach.js';
import {createKeplerEphemeris,flightAU,KEPLER_FLIGHT_BODIES} from './kepler-flight.js';

const {clamp,damp}=THREE.MathUtils;
const localSpeed=115000,cruiseSpeed=1050000,chartRadius=flightAU*2.05,rendezvousRange=8500;
const wrapAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));

export function createShipCruise(){
  const position=new THREE.Vector3(),velocity=new THREE.Vector3();
  const station=new THREE.Vector3(),planet=new THREE.Vector3(),relay=new THREE.Vector3();
  const forward=new THREE.Vector3(),radial=new THREE.Vector3(),tangent=new THREE.Vector3(),closestPoint=new THREE.Vector3();
  const orbits=createKeplerEphemeris();
  const bodies=KEPLER_FLIGHT_BODIES.map((body,index)=>({name:body.name.toUpperCase(),offset:orbits.offsets[index],center:new THREE.Vector3(),
    radius:body.radius*(body.kind==='star'?1.24:1.015)}));
  const solids=[{center:planet,radius:dwarfRadius+460},{center:relay,radius:1800},...bodies.filter(body=>body.radius)];
  const targets=[{name:'EMBERDEEP',center:station},{name:'SURVEY RELAY',center:relay},...bodies,
    {name:'ASTEROID SURFACE',center:planet,radius:dwarfRadius}];
  let selected=0;
  const cruise={position,yaw:0,pitch:0,orientation:null,surfaceLocal:false,returning:false,limited:false,engage,returnToCourse,tick,chooseTarget,
    planet,orbits,stop(){velocity.set(0,0,0)},
    get altitude(){return position.distanceTo(planet)-dwarfRadius},
    get speed(){return velocity.length()},
    get target(){
      const {name,center,radius}=targets[selected];
      return {name,range:readout(center,center===planet?radius:0),index:selected+1,count:targets.length};
    },
    get targetIndex(){return selected}};

  function sampleChart(elapsed,lateral){
    sampleApproach(elapsed,lateral,station,planet,relay);
    updateBodies();
  }
  function updateBodies(){for(const body of bodies)body.center.copy(planet).add(body.offset)}
  function chooseTarget(step){selected=(selected+step+targets.length)%targets.length}

  function engage(elapsed,lateral){
    cruise.returning=false;
    sampleChart(elapsed,lateral);
  }
  function returnToCourse(){
    // Rejoin the approach abreast of the ship's current position on its route.
    const elapsed=approachTimeAtRange(Math.max(3600,position.z-station.z-14));
    radial.copy(station);
    sampleChart(elapsed,0);
    position.add(station).sub(radial);
    cruise.returning=true;
    velocity.set(0,0,0);
    return elapsed;
  }
  function moveTowardCourse(dt){
    const remaining=position.length();
    const obstruction=solids.find(({center,radius})=>{
      const along=clamp(center.dot(position)/Math.max(1,remaining*remaining),0,1);
      return closestPoint.copy(position).multiplyScalar(along).distanceToSquared(center)<(radius+60)**2;
    });
    if(obstruction){
      // Go around any body that would obstruct the direct rejoin.
      const {center,radius:boundary}=obstruction;
      radial.copy(position).sub(center);
      const radius=Math.max(boundary+260,radial.length());
      radial.normalize();
      tangent.copy(center).negate().normalize();
      tangent.addScaledVector(radial,-radial.dot(tangent));
      if(tangent.lengthSq()<1e-8)tangent.crossVectors(radial,Math.abs(radial.y)>.9?forward.set(1,0,0):forward.set(0,1,0));
      tangent.setLength(Math.min(.15,cruiseSpeed*dt/radius));
      position.copy(radial.add(tangent).setLength(radius)).add(center);
    }else{
      const step=Math.min(1-Math.exp(-2*dt),cruiseSpeed*dt/Math.max(1,remaining));
      position.multiplyScalar(1-step);
    }
  }
  function tick(dt,input){
    updateBodies();
    if(cruise.returning){
      moveTowardCourse(dt);
      cruise.yaw=damp(wrapAngle(cruise.yaw),0,2.2,dt);
      cruise.pitch=damp(cruise.pitch,0,2.2,dt);
      if(position.lengthSq()<4&&Math.abs(cruise.yaw)<.008&&Math.abs(cruise.pitch)<.008){
        position.set(0,0,0);cruise.yaw=cruise.pitch=0;cruise.returning=false;
        return 'joined';
      }
      return;
    }
    cruise.yaw=wrapAngle(cruise.yaw+(input.mx||0)*.95*dt);
    cruise.pitch=clamp(cruise.pitch+(input.flightPitch||0)*.83*dt,-1.4,1.4);
    const stationRange=position.distanceTo(station),relayRange=position.distanceTo(relay);
    const altitude=solids.reduce((nearest,{center,radius})=>Math.min(nearest,position.distanceTo(center)-radius),Infinity);
    const maxSpeed=THREE.MathUtils.lerp(localSpeed,cruiseSpeed,THREE.MathUtils.smoothstep(stationRange,3000000,5200000));
    const speed=clamp(Math.min(stationRange*.8,relayRange*.8,altitude*.9),3200,maxSpeed);
    const throttle=clamp(-(input.my||0),0,1);
    const climb=Number(!!input.jump)-Number(!!input.crouch);
    const horizontal=throttle*Math.cos(cruise.pitch);
    forward.set(Math.sin(cruise.yaw)*horizontal,Math.sin(cruise.pitch)*throttle+climb*.65,-Math.cos(cruise.yaw)*horizontal);
    forward.clampLength(0,1).multiplyScalar(speed);
    velocity.lerp(forward,1-Math.exp(-(input.my>0?8:2.8)*dt));
    position.addScaledVector(velocity,dt);
    cruise.limited=false;
    for(const {center,radius} of solids){
      radial.copy(position).sub(center);
      if(radial.lengthSq()>=radius*radius)continue;
      position.copy(center).add(radial.setLength(radius));
      velocity.set(0,0,0);cruise.limited=true;
    }
    if(position.lengthSq()>chartRadius*chartRadius){
      position.setLength(chartRadius);velocity.set(0,0,0);cruise.limited=true;
    }
    const closing=radial.copy(station).sub(position).dot(velocity)>0;
    if(targets[selected].center!==planet&&closing&&throttle>0&&stationRange<rendezvousRange)return 'rendezvous';
  }
  function readout(target,surfaceRadius){
    radial.copy(target).sub(position);
    const km=Math.max(0,radial.length()-surfaceRadius)/1000;
    const bearing=wrapAngle(Math.atan2(radial.x,-radial.z)-cruise.yaw);
    const degrees=Math.round(Math.abs(THREE.MathUtils.radToDeg(bearing))/5)*5;
    const elevation=THREE.MathUtils.radToDeg(Math.atan2(radial.y,Math.hypot(radial.x,radial.z))-cruise.pitch);
    const line=degrees<5?'AHEAD':degrees>=175?'BEHIND':degrees+'° '+(bearing<0?'L':'R');
    return (km<25?km.toFixed(1):km.toFixed(0))+' KM  '+line+(Math.abs(elevation)>10?(elevation>0?'  ↑':'  ↓'):'');
  }
  return cruise;
}
