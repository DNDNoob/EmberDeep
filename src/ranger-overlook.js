import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,crouchOffset,lookStep} from './movement.js';
import {spotted} from './room-mobs.js';
import {rangerModel} from './assets/characters.js';
import {natureMaterial} from './nature.js';
import {stillwoodPlaceholder,stillwoodProp} from './assets/props.js';

const OVERLOOK_PROPS={fir:'fir0',grass:'grass0',mossrock:'mossrock0'};
export async function warmRangerOverlook(seed,receive){
  for(const [kind,id] of Object.entries(OVERLOOK_PROPS)){
    try{
      const prop=await stillwoodProp(id,seed);
      receive?.(kind,prop);
    }catch(error){console.warn('Overlook scenery could not be baked',id,error)}
  }
}

const EYE=1.6;
const SIREN=5,LAUNCH=7,TRANSFORM=9.4,SPLIT=10.7,GRAB=13,LIFTOFF=13.8,BLAST=17.3;
export const RANGER_RETURN=21.5;
const PORTAL=new THREE.Vector3(17,41,-75);
const IMPACT=new THREE.Vector3(-44,-16,-148);
const SIGNAL=new THREE.Vector3(-5.7,0,-8.5);
const RANGER=new THREE.Vector3(1.35,0,-5.4);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=(a,b,x)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)};
const mat=(color,roughness=0.9)=>new THREE.MeshStandardMaterial({color,roughness});
const lit=(color,opacity=1)=>new THREE.MeshBasicMaterial({
  color,transparent:opacity<1,opacity,depthWrite:opacity===1,toneMapped:false
});
const groundY=(x,z)=>{
  const drop=clamp((-z-11)/29);
  return drop*(-24+3.2*Math.sin(x*0.068+z*0.023)+2.6*Math.sin(z*0.095))+0.08*Math.sin(x*0.8)*Math.sin(z*0.5);
};

export function rangerOverlook({group,scene,cam,o,A,finish,onClear,rand,seed}){
  const sky=new THREE.Color(0xa6c9d9),day=sky.clone(),hot=new THREE.Color(0xffb584);
  const originalSky=scene.background;
  scene.background=sky;
  scene.fog=new THREE.FogExp2(0xa6c9d9,0.0026);
  onClear(()=>{scene.background=originalSky;rangers.forEach(r=>r.userData.dispose());o.rangerLine?.('')});
  cam.fov=72;cam.near=0.055;cam.far=820;
  const sunLight=new THREE.DirectionalLight(0xffe4b7,2.5);
  sunLight.position.set(-42,41,-26);
  group.add(sunLight,new THREE.HemisphereLight(0xd4ebff,0x526047,2));
  const box=new THREE.BoxGeometry(1,1,1),orb=new THREE.IcosahedronGeometry(1,1);
  const tube=new THREE.CylinderGeometry(1,1,1,12);
  const timber=mat(0x574b35),pavement=mat(0x8b8776),metal=mat(0x364747,0.52);
  const frame=mat(0x293b35),panel=mat(0x4f6a5c),gold=mat(0xd4a45a,0.56);
  function mesh(geometry,material,x,y,z,w,h,d,parent=group){
    const object=new THREE.Mesh(geometry,material);
    object.position.set(x,y,z);object.scale.set(w,h,d);parent.add(object);
    return object;
  }

  const peakColors=[0x536d74,0x788d91,0xe0e7e2].map(c=>new THREE.Color(c));
  const groundColors=[0x5e7558,0x7d8663,0x526e60].map(c=>new THREE.Color(c));
  const tmpColor=new THREE.Color();
  const unlitSnow=lit(0xd6e3e4,0.41);
  function colored(geometry,palette,getMix){
    const p=geometry.getAttribute('position'),rgb=[];
    for(let i=0;i<p.count;i++){
      const [low,high,v]=getMix(p.getX(i),p.getY(i),p.getZ(i));
      tmpColor.copy(palette[low]).lerp(palette[high],clamp(v));
      rgb.push(tmpColor.r,tmpColor.g,tmpColor.b);
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geometry.computeVertexNormals();
    return geometry;
  }
  const landscape=new THREE.PlaneGeometry(720,610,100,75);
  landscape.rotateX(-Math.PI/2);landscape.translate(0,0,-276);
  const vertices=landscape.getAttribute('position');
  for(let i=0;i<vertices.count;i++)vertices.setY(i,groundY(vertices.getX(i),vertices.getZ(i)));
  const faceMat=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1});
  mesh(colored(landscape,groundColors,(x,y,z)=>[0,y<-16?2:1,0.44+0.3*Math.sin(x*0.17+z*0.11)]),faceMat,0,0,0,1,1,1);

  const mountainMeshes=[];
  function mountain(x,z,width,height,depth){
    const rings=8,sides=13,positions=[],indices=[];
    const phase=rand()*6.28;
    const ridge=Array.from({length:sides},()=>0.72+rand()*0.52);
    for(let ring=0;ring<=rings;ring++){
      const f=ring/rings;
      for(let i=0;i<sides;i++){
        const theta=phase+i/sides*Math.PI*2,r=(1-f*0.985)*ridge[i]*(0.89+rand()*0.22);
        positions.push(Math.cos(theta)*width*r+width*0.17*f,
          f*height+(rand()-0.5)*height*0.13*Math.sin(f*Math.PI),
          Math.sin(theta)*depth*r+depth*0.18*f);
        if(ring){
          const a=(ring-1)*sides+i,b=(ring-1)*sides+(i+1)%sides;
          indices.push(a,a+sides,b,b,a+sides,b+sides);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);
    mountainMeshes.push(mesh(colored(geometry,peakColors,(px,y,pz)=>{
      const snow=height*(0.57+0.08*Math.sin(px*0.22+pz*0.013));
      return y>snow?[1,2,(y-snow)/(height*0.09)]:[0,1,y/snow];
    }),faceMat,x,-28,z,1,1,1));
  }
  const peaks=[
    [-179,-321,111,150,112],[-66,-359,95,126,115],[40,-370,108,162,120],
    [160,-378,129,137,144],[258,-295,136,151,148],[-182,-222,117,98,109],
    [-92,-234,75,88,78],[55,-255,74,115,82],[125,-214,96,91,100],
    [191,-172,101,98,94],[-160,-122,94,67,87],[102,-143,75,82,74],
    [-103,-91,54,51,52],[73,-102,38,33,32]
  ];
  peaks.forEach(p=>mountain(...p));

  const water=new THREE.MeshStandardMaterial({color:0x529f9b,metalness:0.59,roughness:0.28});
  const river=[],riverIndices=[];
  const riverX=z=>13+26*Math.sin(z*0.025+1.4)+8*Math.cos(z*0.05);
  for(let i=0;i<68;i++){
    const z=-36-i*4,x=riverX(z),wide=5+10*ease(35,125,i*4)+4*Math.sin(i*0.28);
    river.push(x-wide,-17,z,x+wide,-17,z);
    if(i)riverIndices.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
  }
  const stream=new THREE.BufferGeometry();
  stream.setAttribute('position',new THREE.Float32BufferAttribute(river,3));
  stream.setIndex(riverIndices);stream.computeVertexNormals();
  mesh(stream,water,0,0,0,1,1,1);
  const ripple=lit(0xc5e6db,0.26);
  for(let i=0;i<42;i++){
    const z=-41-rand()*164;
    mesh(box,ripple,riverX(z)+(rand()-0.5)*11,-16.98,z,1.7+rand()*6,0.012,0.12+rand()*0.3);
  }

  const cloudMat=lit(0xe8f0ee,0.46);
  for(let i=0;i<24;i++){
    const x=(rand()-0.5)*650,y=65+rand()*73,z=-300-rand()*220;
    for(let j=0;j<3;j++)mesh(orb,cloudMat,x+j*15,y+rand()*3,z,17+rand()*24,3+rand()*5,8+rand()*10);
  }
  const sun=mesh(orb,lit(0xffefd0),-135,103,-413,12,12,12);
  sun.material.fog=false;

  // Use the same seed family, palettes, and near/far fir bakes as Still Wood.
  const nearTrees=[[-5,-6,4.8],[-6.3,-9.4,5.8],[-3.65,-8.7,3.5],[4.15,-6.4,5.5],[6.1,-10,6.2],[5.2,-3.7,4.2]];
  const farTrees=[];
  const windTime={value:0};
  const Q=o.low?0:1;
  const natureMats={
    fir:natureMaterial({Q,UT:windTime,sway:0,bend:0.007,clump:0.024,dip:0.05}),
    grass:natureMaterial({Q,UT:windTime,sway:0.06,bend:0.03}),
    mossrock:natureMaterial({Q,UT:windTime,sway:0})
  };
  const stands=[];
  const transform=new THREE.Object3D();
  let sceneryCleared=false,blastAge=-Infinity;
  function natureBatch(kind,lod,placements){
    const fallback=stillwoodPlaceholder(kind);
    fallback.computeBoundingBox();
    const instances=new THREE.InstancedMesh(fallback,natureMats[kind],placements.length);
    instances.name='Overlook '+lod+' '+kind;
    instances.frustumCulled=false;
    if(kind==='fir')instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const props=placements.map(([x,z,height])=>({
      x,z,y:groundY(x,z),height,yaw:rand()*Math.PI*2,fall:-1,
      reach:Math.hypot(x-IMPACT.x,z-IMPACT.z)/66,axis:Math.atan2(x-IMPACT.x,z-IMPACT.z)
    }));
    function position(force=false){
      const bounds=instances.geometry.boundingBox;
      const height=bounds.max.y-bounds.min.y;
      let dirty=false;
      for(const [i,prop] of props.entries()){
        const tilt=kind==='fir'?ease(0,0.72,blastAge-prop.reach):0;
        if(!force&&tilt===prop.fall)continue;
        prop.fall=tilt;dirty=true;
        const scale=prop.height/height;
        transform.position.set(prop.x,prop.y,prop.z);
        transform.rotation.set(Math.cos(prop.axis)*tilt*1.43,prop.yaw,-Math.sin(prop.axis)*tilt*1.43,'XZY');
        transform.scale.setScalar(scale);transform.updateMatrix();
        instances.setMatrixAt(i,transform.matrix);
      }
      if(dirty)instances.instanceMatrix.needsUpdate=true;
    }
    group.add(instances);
    stands.push({kind,lod,position,instances,fallback});
    position(true);
  }
  for(let i=0;i<(o.low?88:143);i++){
    const z=-13-rand()*191,x=(rand()-0.5)*(45-z*0.97);
    if(z<-40&&Math.abs(x-riverX(z))<17)continue;
    farTrees.push([x,z,1.9+rand()*4.1]);
  }
  natureBatch('fir','near',nearTrees);
  natureBatch('fir','far',farTrees);

  const doorway=new THREE.Group();doorway.position.set(0,0,2.4);group.add(doorway);
  mesh(box,pavement,0,0.022,0,2.22,0.13,1.37,doorway);
  const hinge=new THREE.Group();hinge.position.set(-0.72,0,0.11);doorway.add(hinge);
  mesh(box,panel,0.73,1.2,0,1.46,2.36,0.16,hinge);
  mesh(box,frame,0.73,1.22,-0.08,1.35,2.22,0.05,hinge);
  for(const x of [-0.82,0.82])mesh(box,timber,x,1.34,0,0.16,2.68,0.31,doorway);
  mesh(box,timber,0,2.65,0,1.93,0.19,0.36,doorway);
  mesh(orb,gold,1.23,1.09,-0.13,0.086,0.085,0.082,hinge);
  for(let i=0;i<11;i++){
    const z=i*-0.92;
    mesh(box,pavement,0.17*Math.sin(i*0.45),groundY(0,z)+0.012,z,1.47+rand()*0.3,0.045,0.75);
  }
  for(let i=0;i<8;i++){
    const x=-6.65+i*1.9,z=-10.9+0.14*Math.sin(i),y=groundY(x,z);
    mesh(box,timber,x,y+0.52,z,0.14,1.1,0.15);
    if(i<7)for(const height of [0.49,0.86])mesh(box,timber,x+0.95,y+height,z,1.93,0.099,0.12);
  }
  const grassClumps=[];
  for(let i=0;i<(o.low?90:146);i++){
    const x=(rand()-0.5)*19,z=2.4-rand()*15;
    if(Math.abs(x)>1.13)grassClumps.push([x,z,0.13+rand()*0.16]);
  }
  natureBatch('grass','far',grassClumps);
  natureBatch('mossrock','near',[
    [-2.5,-1.4,0.37],[2.4,-2.2,0.31],[-4.7,-4.4,0.65],[3.25,-7.4,0.38],
    [-2.6,-7.9,0.41],[5.4,-5.3,0.52],[3.4,-10.2,0.33],[-6.2,-8.7,0.43]
  ]);
  onClear(()=>{
    sceneryCleared=true;
    for(const {instances,fallback} of stands){
      // Still Wood owns the shared baked geometries.
      instances.removeFromParent();instances.dispose();fallback.dispose();
    }
    for(const material of Object.values(natureMats))material.dispose();
  });
  const pole=new THREE.Group();pole.position.copy(SIGNAL);group.add(pole);
  mesh(tube,metal,0,2.66,0,0.073,5.32,0.073,pole);
  mesh(box,metal,0,0.58,0,0.29,0.75,0.28,pole);
  const horn=new THREE.CylinderGeometry(0.15,0.32,0.45,12);
  for(let i=0;i<3;i++){
    const bracket=new THREE.Group();bracket.position.y=4.79+i*0.15;bracket.rotation.y=0.2+i*2.09;pole.add(bracket);
    const cone=mesh(horn,metal,0,0,0.35,1,1,1,bracket);
    cone.rotation.x=-Math.PI/2;
    const mouth=mesh(tube,frame,0,0,0.58,0.28,0.028,0.28,bracket);
    mouth.rotation.x=Math.PI/2;
  }
  const beacon=mesh(orb,lit(0xd05329),0,5.47,0,0.15,0.18,0.15,pole);

  const rangers=Array.from({length:3},()=>rangerModel());
  for(const r of rangers)group.add(r);
  const trailGreen=lit(0x72eccc,0.47);
  const trails=rangers.map(()=>Array.from({length:10},()=>mesh(orb,trailGreen,0,0,0,1,1,1)));
  const cameraOffset=new THREE.Vector3(3.25,1.75,4.4);

  const missile=new THREE.Group();group.add(missile);
  mesh(new THREE.CylinderGeometry(0.4,0.5,4.1,10),mat(0xdee0d5),0,0,0,1,1,1,missile);
  mesh(new THREE.ConeGeometry(0.4,1.18,10),mat(0xb35736),0,2.62,0,1,1,1,missile);
  mesh(orb,lit(0xffde89),0,-3.0,0,0.67,1.58,0.67,missile);
  const smokeM=lit(0xe1ddd3,0.52);
  const rocketSmoke=Array.from({length:43},()=>mesh(orb,smokeM,0,0,0,1,1,1));
  const launchPos=new THREE.Vector3(-55,-17,-245);
  const missilePos=new THREE.Vector3(),missileNext=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  function rocketAt(t,out){
    const u=clamp((t-LAUNCH)/(BLAST-LAUNCH));
    out.lerpVectors(launchPos,IMPACT,u);
    out.y+=Math.sin(Math.PI*u)*111;
    out.x-=Math.sin(Math.PI*u)*23;
    return out;
  }

  const glow=lit(0x81f8de,0.53),portalDark=lit(0x285c75,0.62),portalLight=lit(0xc4ffee);
  const portal=new THREE.Group();portal.position.copy(PORTAL);group.add(portal);
  mesh(new THREE.CircleGeometry(4.35,48),portalDark,0,0,0,1,1,1,portal);
  const ring=new THREE.TorusGeometry(4.32,0.085,9,64);
  const rings=[mesh(ring,portalLight,0,0,0.05,1,1,1,portal),mesh(ring,glow,0,0,0.08,1.13,1.13,1,portal)];
  const portalBits=Array.from({length:27},()=>mesh(orb,glow,0,0,0,0.12,0.12,0.12,portal));

  const blast=new THREE.Group();blast.position.copy(IMPACT);group.add(blast);
  const cloud=[0xffb271,0xd78458,0xa77b65,0x967b6d,0xe4b192].map(matColor=>mat(matColor));
  const billows=Array.from({length:68},(_,i)=>{
    const cap=i>=28,a=rand()*Math.PI*2,r=rand();
    const obj=mesh(orb,cloud[i%cloud.length],0,0,0,1,1,1,blast);
    obj.rotation.set(rand()*6,rand()*6,rand()*6);
    return {obj,cap,a,r,y:rand(),size:0.54+rand()*0.63};
  });
  const core=mesh(orb,lit(0xffdb8f),0,0,0,1,1,1,blast);
  const blastWave=lit(0xffeab9,0.55);blastWave.side=THREE.DoubleSide;
  const waveGeometry=new THREE.RingGeometry(0.943,1,128).rotateX(-Math.PI/2);
  const waveVertices=waveGeometry.attributes.position;
  const waveBasis=waveVertices.clone();
  const wave=mesh(waveGeometry,blastWave,0,0,0,1,1,1);
  wave.frustumCulled=false;
  mountainMeshes.forEach(mountain=>mountain.updateMatrixWorld(true));
  const slopeRay=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  function snowHeight(x,z){
    slopeRay.set(new THREE.Vector3(x,170,z),down);
    return slopeRay.intersectObjects(mountainMeshes,false)[0]?.point.y??groundY(x,z);
  }
  const powder=Array.from({length:37},(_,i)=>{
    const obj=mesh(orb,unlitSnow,0,0,0,1,1,1);
    const offset=rand()-0.5,delay=rand()*0.5;
    const course=Array.from({length:15},(_,j)=>{
      const u=j/14,x=63+offset*(8+29*u)-29*u+(i%4)*1.8,z=-238+u*(54+(i%6)*2.2);
      return new THREE.Vector3(x,snowHeight(x,z)+1.7+u*3.5,z);
    });
    return {obj,course,delay};
  });

  const S={t:0,yaw:-0.04,pitch:0.035,bloom:0.23,fade:0,ready:false};
  warmRangerOverlook(seed,(kind,prop)=>{
    if(sceneryCleared)return;
    for(const stand of stands){
      if(stand.kind!==kind)continue;
      stand.instances.geometry=prop[stand.lod];
      stand.instances.userData.stillwoodBake=true;
      stand.position(true);
    }
  }).then(()=>{if(!sceneryCleared)S.ready=true});
  const walker=S.walker=createRoomWalker({o,eye:EYE,x:0,z:0.62,groundAt:groundY,collide:b=>{
    b.x=clamp(b.x,-7.1,7.1);b.z=clamp(b.z,-10.5,2.74);
    for(const [x,z] of nearTrees){
      const dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz)||0.0001;
      if(d<0.43){b.x=x+dx*0.43/d;b.z=z+dz*0.43/d}
    }
  }});
  const b=walker.b;
  const grab=new THREE.Vector3(),carryFrom=new THREE.Vector3(),flight=new THREE.Vector3(),aim=new THREE.Vector3();
  const dir=new THREE.Vector3(),right=new THREE.Vector3(),soundDirection=new THREE.Vector3();
  let seen=false,watchPose=null,sharedTime=null,siren=-1;
  function carryAt(t,out){
    const u=clamp((t-LIFTOFF)/(RANGER_RETURN-LIFTOFF));
    out.lerpVectors(carryFrom,PORTAL,u*u*(2-u));
    out.y+=Math.sin(u*Math.PI)*21;
    out.x+=Math.sin(u*Math.PI)*5;
    return out;
  }

  function line(value){if(!A.watching)o.rangerLine?.(value)}
  function sounds(before,t){
    if(before<1.0&&t>=1.0)line('RANGER  ·  Welcome, dungeon explorer. Quite a view up here.')
    if(before<4.7&&t>=4.7)line('');
    if(t>=SIREN&&t<GRAB){
      const beat=Math.floor((t-SIREN)*2);
      if(beat!==siren){
        siren=beat;
        soundDirection.copy(SIGNAL).addScaledVector(up,4.9).sub(cam.position);
        const volume=0.08/(1+soundDirection.length()*0.039);
        const pan=clamp(soundDirection.normalize().dot(right.set(1,0,0).applyQuaternion(cam.quaternion)),-0.8,0.8);
        o.tone(beat%2?750:470,0.62,'sawtooth',volume,0,beat%2?-260:290,pan);
      }
    }
    if(before<LAUNCH&&t>=LAUNCH)o.noise(2.4,0.18,320,0.8);
    if(before<TRANSFORM&&t>=TRANSFORM){
      o.tone(95,0.8,'square',0.095,0,490);o.noise(0.5,0.15,1350,1);
    }
    if(before<SPLIT+0.2&&t>=SPLIT+0.2){
      line('RANGER  ·  Must protect all dungeon crawlers.');
      o.tone(145,0.28,'triangle',0.08);o.tone(205,0.24,'triangle',0.07,0.19);
    }
    if(before<LIFTOFF&&t>=LIFTOFF){line('');o.noise(1.75,0.16,1350,0.8)}
    if(before<BLAST&&t>=BLAST){o.noise(2.5,0.31,125,0.85);o.tone(48,1.2,'sine',0.17,0,-17)}
    if(before<BLAST+2.55&&t>=BLAST+2.55){o.noise(1.25,0.18,370,1);o.rumble(0.65,0.9)}
  }

  function animate(t){
    const since=t-BLAST,k=Math.max(0,since);
    sky.copy(day).lerp(hot,(1-ease(0.04,1.35,k))*ease(-0.015,0.06,since)*0.8);
    sunLight.intensity=2.5+(1-ease(0.04,0.52,k))*ease(-0.015,0.035,since)*5;
    hinge.rotation.y=-ease(1.7,0.6,Math.hypot(b.x,b.z-2.4))*1.38;
    beacon.material.color.setHex(t>=SIREN&&t<GRAB&&Math.sin((t-SIREN)*12)>0?0xffa545:0xa1462b);
    missile.visible=t>=LAUNCH&&t<BLAST;
    if(missile.visible){
      rocketAt(t,missilePos);rocketAt(t+0.02,missileNext);
      missile.position.copy(missilePos);
      missile.quaternion.setFromUnitVectors(up,missileNext.sub(missilePos).normalize());
    }
    rocketSmoke.forEach((p,i)=>{
      const delay=i*0.145+0.06,age=t-delay;
      p.visible=age>=LAUNCH&&age<BLAST&&t<BLAST+1.3;
      if(p.visible){
        rocketAt(age,p.position);p.position.x+=Math.sin(i*2.5)*delay*0.41;
        const size=0.38+delay*0.53;
        p.scale.set(size,size*1.2,size);
      }
    });

    const opened=ease(15.8,17.3,t);
    portal.visible=opened>0;
    portal.scale.setScalar(Math.max(0.001,opened));
    portal.quaternion.copy(cam.quaternion);
    rings[1].scale.setScalar(1.065+0.055*Math.sin(t*7));
    portalBits.forEach((bit,i)=>{
      const a=i*2.39996+t*(0.52+i%3*0.13),r=3.8+0.9*Math.sin(i+t*2.7);
      bit.position.set(Math.cos(a)*r,Math.sin(a)*r,Math.sin(i+t)*0.45);
    });

    blast.visible=wave.visible=since>=0;
    if(blast.visible){
      const grow=ease(0,2,k),stem=ease(0.08,2.35,k),rise=ease(0,2.7,k);
      core.visible=k<0.53;
      core.scale.setScalar(1+k*47);
      core.position.y=1+k*26;
      billows.forEach(({obj,cap,a,r,y,size})=>{
        const wide=cap?(7+24*grow)*Math.sqrt(r):(3+8*(1-y)*grow)*r;
        obj.position.set(Math.cos(a)*wide,cap?4+35*rise+8*y*grow:1+y*35*stem,Math.sin(a)*wide);
        const scale=size*(1+grow*(cap?10:6));
        obj.scale.set(scale,scale*(cap?0.68:1.32),scale);
      });
      const radius=2+k*66;
      for(let i=0;i<waveVertices.count;i++){
        const x=IMPACT.x+waveBasis.getX(i)*radius,z=IMPACT.z+waveBasis.getZ(i)*radius;
        waveVertices.setXYZ(i,x,Math.max(-15.5,groundY(x,z)+0.15),z);
      }
      waveVertices.needsUpdate=true;
      blastWave.opacity=0.8*(1-ease(1.1,4.4,k));
    }
    windTime.value=t;
    if(blastAge>=0||since>=0){
      blastAge=since;
      for(const stand of stands)if(stand.kind==='fir')stand.position();
    }
    for(const {obj,course,delay} of powder){
      const roll=ease(0,1.87,since-0.85-delay),travel=roll*(course.length-1);
      obj.visible=roll>0;
      if(!obj.visible)continue;
      const step=Math.min(course.length-2,Math.floor(travel));
      obj.position.lerpVectors(course[step],course[step+1],travel-step);
      obj.scale.set(1+roll*8,1+roll*3,1+roll*6);
    }

    rangers.forEach((r,i)=>{
      const side=i===1?-1:1,split=ease(SPLIT,SPLIT+0.85,t);
      r.visible=i===0||split>0;
      r.scale.setScalar(i===0?1:Math.max(0.01,split));
      r.userData.robot(t>=TRANSFORM+0.42);
      r.position.copy(RANGER);
      if(t<GRAB&&i){r.position.x+=side*1.5*split;r.position.z-=0.045+0.52*split}
      if(t>=GRAB){
        if(i===0){
          if(t<LIFTOFF)r.position.lerp(carryFrom,ease(GRAB,LIFTOFF,t));
          else carryAt(t,r.position);
        }else{
          const wing=ease(LIFTOFF+0.14,LIFTOFF+2.2,t);
          carryAt(Math.max(LIFTOFF,t-0.36-i*0.19),r.position);
          r.position.x+=side*(1.5+wing*(3+i*0.4));r.position.y+=i*0.4*wing;
        }
      }
      const target=t<LIFTOFF?grab:PORTAL;
      r.rotation.y=Math.atan2(target.x-r.position.x,target.z-r.position.z);
      const wave=i===0?ease(0.8,1.25,t)*(1-ease(2.25,2.8,t)):0;
      r.userData.pose(t,{stride:i===0&&t>=GRAB&&t<LIFTOFF?0.85:0,carry:t>=LIFTOFF?1:0,glow:t>=TRANSFORM?1:0,wave});
      trails[i].forEach((p,n)=>{
        p.visible=t-LIFTOFF>(n+1)*0.055&&r.visible;
        if(p.visible){
          carryAt(t-(n+1)*0.055-(i?0.36+i*0.19:0),p.position);
          p.position.x+=i?(i===1?-1:1)*4:0;p.position.y+=0.45;
          p.position.z+=0.25;
          const size=0.1-n*0.006;
          p.scale.set(size,size,size);
        }
      });
    });
  }

  function positionCamera(t){
    if(t<LIFTOFF){
      cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
      if(t<GRAB){
        dir.set(Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch));
        if(t>=5.2&&!A.watching){
          const attention=ease(5.2,6.25,t)*(1-ease(8,9.1,t))*0.35;
          aim.set(-45,16,-205).sub(cam.position).normalize();
          dir.lerp(aim,attention);
        }
        cam.lookAt(aim.copy(cam.position).add(dir));
      }else cam.lookAt(aim.copy(RANGER).lerp(carryFrom,ease(GRAB,LIFTOFF,t)).add(new THREE.Vector3(0,1.51,-0.42)));
    }else{
      carryAt(t,flight);
      cam.position.copy(flight).addScaledVector(cameraOffset,1-ease(20.45,RANGER_RETURN,t)*0.82);
      const showBlast=ease(15.5,17.4,t)*(1-ease(19.25,21.1,t));
      aim.copy(PORTAL).lerp(aimBlast,showBlast*0.55);
      cam.lookAt(aim);
    }
  }
  const aimBlast=IMPACT.clone().add(new THREE.Vector3(0,25,0));
  S.controlMode=()=>S.t>=GRAB?'none':'walk';
  S.snap=()=>({sd:seed,t:+S.t.toFixed(3),x:b.x,y:b.y,z:b.z,yaw:S.yaw,pitch:S.pitch,carry:carryFrom.toArray()});
  function snapshotValid(q){return Number.isFinite(q.t)&&q.t>=0&&q.t<=RANGER_RETURN+0.25}
  S.apply=q=>{
    if(!snapshotValid(q)||![q.x,q.y,q.z,q.yaw,q.pitch].every(Number.isFinite))return;
    S.t=q.t;S.yaw=q.yaw;S.pitch=q.pitch;watchPose=q;
    if(q.t>=GRAB&&Array.isArray(q.carry)&&q.carry.length===3&&q.carry.every(Number.isFinite))carryFrom.fromArray(q.carry);
  };
  S.partyApply=q=>{if(snapshotValid(q)&&!A.playing())sharedTime=q.t};
  S.update=(dt,inp)=>{
    const before=S.t;
    S.t=Math.min(RANGER_RETURN,S.t+dt);
    if(!A.watching){
      if(sharedTime!==null){
        S.t=Math.min(RANGER_RETURN,Math.max(S.t,Math.min(sharedTime,S.t+dt*2)));
        sharedTime=null;
      }
    }
    if(A.watching&&watchPose)walker.watch(dt,watchPose.x,watchPose.z,watchPose.y);
    const t=S.t;
    if(t<GRAB){
      if(!A.watching){
        const ox=b.x,oz=b.z;
        lookStep(S,dt,inp.lx||0,inp.ly||0,MOVE.roomPitch);
        walker.step(dt,inp,S.yaw);
        if(oz<2.4&&b.z>=2.4&&Math.abs(ox+(b.x-ox)*(2.4-oz)/(b.z-oz))<0.68){
          finish({k:'leave',why:'rangerOverlook'});return;
        }
      }
      grab.set(b.x,b.y+1.45,b.z);
    }else if(before<GRAB&&!A.watching){
      grab.set(b.x,b.y+1.45,b.z);
      carryFrom.set(b.x,b.y,b.z-0.95);
    }
    positionCamera(t);
    animate(t);
    S.fade=ease(RANGER_RETURN-0.64,RANGER_RETURN-0.08,t);
    if(!A.watching&&!seen&&t>=TRANSFORM&&spotted(cam.position.toArray(),cam.getWorldDirection(dir).toArray(),
      [rangers[0].position.x,rangers[0].position.y+1.35,rangers[0].position.z],12)){
      seen=true;o.mob?.('ranger',seed);
    }
    if(!A.watching)sounds(before,t);
    if(t>=RANGER_RETURN)finish({k:'rescue',why:'rangerOverlook'});
  };
  return S;
}
