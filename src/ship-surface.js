import * as THREE from 'three';
import {createLandingTerrain} from './dwarf-terrain.js';
import {hoverbikeModel} from './assets/hoverbike.js';
import {createSurfaceShip,SHIP_DOCK,SHIP_AIRLOCK,hangarRamp} from './hangar.js';
import {createOberaCity} from './obera-city.js';
import {createOberaJungle} from './obera-jungle.js';
import {createOberaDesert} from './obera-desert.js';
import {createOberaDomeCity} from './obera-dome-city.js';
import {OBERA_ROOFTOPS} from './obera-towers.js';
import {bodySpin} from './kepler-flight.js';

export const landingSpeed=8000;
export const oxygenCapacity=180;
const surfaceEnvironments={c:createOberaDomeCity,m0:createOberaCity,m1:createOberaJungle,m2:createOberaDesert};

export function createShipSurface(scene,flight){
  const root=new THREE.Group();root.visible=false;root.layers.set(1);scene.add(root);
  const terrains=new Map(),shipAnchor=new THREE.Group();root.add(shipAnchor);
  const ship=createSurfaceShip(shipAnchor);
  const bike=hoverbikeModel();bike.position.set(2.5,0.2,SHIP_AIRLOCK.z+1.2);root.add(bike);
  root.traverse(object=>object.layers.set(1));
  const normal=new THREE.Vector3(),forward=new THREE.Vector3(),right=new THREE.Vector3();
  const spaceFacing=new THREE.Quaternion(),landFacing=new THREE.Quaternion(),surfaceFacing=new THREE.Quaternion();
  const frameSpin=new THREE.Quaternion(),basis=new THREE.Matrix4(),axis=new THREE.Vector3(0,1,0);
  const radial=new THREE.Vector3(),primary=new THREE.Vector3(),secondary=new THREE.Vector3();
  const orientation=new THREE.Quaternion();
  const inertialFacing=new THREE.Euler();
  const cityPose=new THREE.Vector3(),cityOrigin=new THREE.Vector3();
  let terrain,body,pad,padX=0,padZ=0,padY=0,deck=SHIP_DOCK.y;
  let altitude=0,initialAltitude=0,progress=0,duration=1,motion='';
  let orbitTime=0,landingSpin=0,facingMix=0;
  const clearance=SHIP_DOCK.y;
  const city=()=>body?.id==='m0';
  const jungle=()=>body?.id==='m1';
  const desert=()=>body?.id==='m2';
  const atmosphere=()=>body?.id==='c';
  const localCeiling=()=>city()||atmosphere()?4600:jungle()||desert()?620:160;

  function land(destination,offset,padId,time=0){
    body=destination;
    if(!terrains.has(body.id)){
      const group=new THREE.Group();root.add(group);
      const surface=(surfaceEnvironments[body.id]??createLandingTerrain)(group);
      group.traverse(object=>object.layers.set(1));
      terrains.set(body.id,{group,surface});
    }
    for(const [id,{group}] of terrains)group.visible=id===body.id;
    const {group,surface}=terrains.get(body.id);
    terrain=surface;
    orbitTime=time;landingSpin=bodySpin(body.id,time);
    pad=city()?OBERA_ROOFTOPS.find(site=>site.id===padId):null;
    // Keep the cabin and boarding ramp in ship coordinates while the city stays in its own layout.
    padX=pad?.x??0;padZ=pad?.z??0;padY=pad?.y??0;deck=padY+clearance;
    group.position.set(-padX,0,-padZ);
    shipAnchor.position.y=padY;
    normal.fromArray(offset);
    initialAltitude=Math.max(deck,normal.length()-body.radius-(body.atmosphereDeck??0));
    normal.normalize();
    spaceFacing.setFromEuler(inertialFacing.set(flight.pitch,-flight.yaw,0,'YXZ')).invert();
    forward.set(Math.sin(flight.yaw),0,-Math.cos(flight.yaw)).projectOnPlane(normal);
    if(forward.lengthSq()<.00001)forward.set(0,1,0).projectOnPlane(normal);
    forward.normalize();right.crossVectors(forward,normal).normalize();
    landFacing.setFromRotationMatrix(basis.makeBasis(right,normal,forward.negate())).invert();
    terrain.shape(normal,right,forward);
    progress=0;duration=3.1+initialAltitude/16000;motion='landing';
    flight.stop();
    flight.localBody=body.id;
    positionShip(initialAltitude,0);
  }
  function launch(){
    progress=0;duration=3;motion='launching';flight.stop();
  }
  function positionShip(height,rotation){
    altitude=height;facingMix=rotation;
    follow(orbitTime);
    flight.surfaceLocal=height<localCeiling();
    root.visible=flight.surfaceLocal;
    root.position.y=-height;
    terrain.setApproach?.(motion?THREE.MathUtils.smoothstep(height,deck+4,deck+30):0);
  }
  function follow(time){
    orbitTime=time;
    const spin=terrain.sunlight?bodySpin(body.id,time)-landingSpin:0;
    radial.copy(normal).applyAxisAngle(axis,spin);
    frameSpin.setFromAxisAngle(axis,-spin);
    surfaceFacing.copy(landFacing).multiply(frameSpin);
    flight.position.copy(body.center).addScaledVector(radial,body.radius+(body.atmosphereDeck??0)+altitude);
    flight.orientation=orientation.copy(spaceFacing).slerp(surfaceFacing,facingMix);
  }
  function updateSky(){
    if(!root.visible||!terrain.sunlight)return;
    const [mora,osi]=flight.orbits.offsets;
    primary.copy(flight.planet).add(mora).sub(flight.position).applyQuaternion(flight.orientation).normalize();
    secondary.copy(flight.planet).add(osi).sub(flight.position).applyQuaternion(flight.orientation).normalize();
    const ceiling=localCeiling();
    const strength=1-THREE.MathUtils.smoothstep(altitude,deck+(ceiling-deck)*.13,ceiling);
    terrain.sunlight(primary,secondary,orbitTime,strength);
  }
  function tick(dt){
    if(!motion)return;
    progress=Math.min(1,progress+dt/duration);
    const smooth=THREE.MathUtils.smoothstep(progress,0,1);
    if(motion==='landing'){
      // Ease down rapidly in orbit, then settle gently onto the local terrain.
      positionShip(deck+(initialAltitude-deck)*(1-smooth)**3,THREE.MathUtils.smoothstep(progress,0,.58));
    }else{
      const departure=city()||atmosphere()?4800:Math.max(1150,body.radius*.015+500);
      positionShip(deck+(departure-deck)*smooth,1-THREE.MathUtils.smoothstep(progress,.2,1));
    }
    if(progress<1)return;
    const result=motion;
    motion='';
    if(result==='launching'){
      root.visible=false;flight.orientation=null;flight.surfaceLocal=false;flight.matchOrbit(body);
    }
    return result;
  }
  function sync(state,time){
    orbitTime=time;
    terrain.sync?.(state.lifts);
    motion=state.motion;progress=state.progress;
    if(motion)tick(0);
    else if(state.landed)positionShip(deck,1);
    else{root.visible=false;flight.orientation=null;flight.surfaceLocal=false}
  }
  const nearShipDeck=y=>!pad||y>=-clearance-.55&&y<=2;
  function groundAt(x,z,y){
    if(nearShipDeck(y)&&Math.abs(x)<hangarRamp.width/2+.13&&z>=-hangarRamp.top-.12&&z<=-hangarRamp.bottom+.25)
      return hangarRamp.height(-z)-clearance;
    return terrain.walkHeight(x+padX,z+padZ,y+deck)-deck;
  }
  function collide(body,origin){
    const walkLimit=city()?670:380;
    const radius=Math.hypot(body.x+padX,body.z+padZ);
    if(radius>walkLimit){
      body.x=(body.x+padX)*walkLimit/radius-padX;body.z=(body.z+padZ)*walkLimit/radius-padZ;
    }
    if(nearShipDeck(body.y)&&body.z<-hangarRamp.bottom-.26&&body.z>-hangarRamp.top&&Math.abs(body.x)<hangarRamp.width/2+.18)
      body.x=THREE.MathUtils.clamp(body.x,-1.83,1.83);
    if(nearShipDeck(body.y)&&body.z>-13.6&&body.z<-hangarRamp.top&&Math.abs(body.x)<5.3){
      if(body.z>7.85&&Math.abs(body.x)<1.83)body.z=-hangarRamp.top+.005;
      else body.x=body.x<0?-5.3:5.3;
    }
    if(pad){
      terrain.collide(onCity(body),deck,cityOrigin.set(origin.x+padX,0,origin.z+padZ));
      body.x=cityPose.x-padX;body.z=cityPose.z-padZ;
      return;
    }
    terrain.collide(body,clearance,origin);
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
  function onCity(pose){return cityPose.set(pose.x+padX,pose.y,pose.z+padZ)}
  return {land,launch,tick,follow,updateSky,groundAt,collide,sync,bike,
    snapshot:()=>({motion,progress,landed:!motion&&root.visible,lifts:terrain?.snapshot?.()}),
    advance(time,walker){
      if(!pad||!walker){terrain.advance?.(time,walker,deck);return}
      terrain.advance(time,onCity(walker),deck);
      walker.y=cityPose.y;walker.z=cityPose.z-padZ;
    },
    aim(ray,pose){return terrain.aim?.(ray,onCity(pose),deck)},
    use(id,pose,time){return terrain.use?.(id,onCity(pose),deck,time)},
    ceilingAt(x,z,y){return (terrain.ceilingAt?.(x+padX,z+padZ,y+deck)??Infinity)-deck},
    cameraBlocked(x,y,z){return terrain.cameraBlocked?.(x+padX,y+deck,z+padZ)},
    update(time,outside,airlock){ship.update(time,outside,airlock>0)},
    get motion(){return motion},
    get breathable(){return city()||jungle()||atmosphere()},
    get atmospheric(){return atmosphere()},
    get fog(){return root.visible?terrain.fog:null},
    get pad(){return pad},
    get name(){return body?.id==='asteroid'?'ASTEROID':body?.name},
    get coordinates(){
      const lat=Math.round(THREE.MathUtils.radToDeg(Math.asin(normal.y))*10)/10;
      const lon=Math.round(THREE.MathUtils.radToDeg(Math.atan2(normal.z,normal.x))*10)/10;
      return Math.abs(lat).toFixed(1)+'° '+(lat<0?'S':'N')+'  '+Math.abs(lon).toFixed(1)+'° '+(lon<0?'W':'E');
    }};
}
