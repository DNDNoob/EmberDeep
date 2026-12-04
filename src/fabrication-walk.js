import * as THREE from 'three';
import {FABRICATION_MODEL_SIZE,fabricationBayForPoint} from './fabrication-protocol.js';
import {TAU} from './lib/math.js';

const {clamp,smoothstep}=THREE.MathUtils;
const SPEED=.46,CYCLE=1.12,STANCE=.60;
const TURN=.65;

function section(points,y,half,side,outer=0){
  let loX=Infinity,hiX=-Infinity,loZ=Infinity,hiZ=-Infinity;
  for(let i=0;i<points.length;i+=3){
    const x=points[i]*side,z=points[i+2];
    if(x<=outer||Math.abs(points[i+1]-y)>half)continue;
    loX=Math.min(loX,x);hiX=Math.max(hiX,x);loZ=Math.min(loZ,z);hiZ=Math.max(hiZ,z);
  }
  return Number.isFinite(loX)?{x:side*(loX+hiX)/2,z:(loZ+hiZ)/2,width:hiX-loX}:null;
}

export function rigFabricationFigure(geometry,material){
  const points=geometry.getAttribute('position').array;
  const h=FABRICATION_MODEL_SIZE;
  const bones=[];
  function bone(name,parent,x,y,z){
    const node=new THREE.Bone();
    node.name=name;node.position.set(x,y,z);node.userData.index=bones.length;
    parent?.add(node);bones.push(node);return node;
  }
  const pelvis=h*.50,ankle=h*.065,knee=h*.275,shoulder=h*.775,elbow=h*.635,wrist=h*.51;
  const root=bone('Fabrication pelvis',null,0,pelvis,0);
  const torso=bone('Fabrication torso',root,0,h*.069,0);
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const foot=section(points,ankle,.032,side)||{x:side*h*.092,z:0};
    const lower=section(points,knee,.035,side)||foot;
    const upper=section(points,pelvis-.043,.025,side)||lower;
    // Keep the rig in a vertical plane while measuring the character's forward/back stance.
    const x=foot.x,z0=upper.z,z1=lower.z,z2=foot.z;
    const thigh=bone('Fabrication thigh',root,x,0,z0);
    const shin=bone('Fabrication shin',thigh,0,knee-pelvis,z1-z0);
    const shoe=bone('Fabrication foot',shin,0,ankle-knee,z2-z1);
    legs.push({thigh,shin,shoe,z:z2-z0,
      a:Math.hypot(pelvis-knee,z1-z0),b:Math.hypot(knee-ankle,z2-z1),
      restA:Math.atan2(z0-z1,pelvis-knee),restB:Math.atan2(z1-z2,knee-ankle)});
    const cuff=section(points,wrist,.039,side,h*.124)||{x:side*h*.18,z:0,width:h*.04};
    const mid=section(points,elbow,.04,side,h*.133)||cuff;
    const top=section(points,shoulder,.025,side,h*.097)||{x:side*h*.134,z:0,width:h*.07};
    const arm=bone('Fabrication upper arm',torso,top.x,shoulder-pelvis-torso.position.y,top.z);
    const fore=bone('Fabrication forearm',arm,mid.x-top.x,elbow-shoulder,mid.z-top.z);
    const palm=bone('Fabrication hand',fore,cuff.x-mid.x,wrist-elbow,cuff.z-mid.z);
    arms.push({arm,fore,palm,top,mid,cuff});
  }
  const indices=new Uint16Array(points.length/3*4),weights=new Float32Array(indices.length);
  for(let i=0;i<points.length;i+=3){
    const x=points[i],y=points[i+1],side=x<0?0:1,ax=Math.abs(x);
    const at=i/3*4;
    const leg=legs[side],arm=arms[side];
    const lower=(1-smoothstep(y,h*.416,h*.51))*smoothstep(ax,0,h*.038);
    if(lower>0){
      const shinWeight=1-smoothstep(y,knee-h*.06,knee+h*.062);
      const shoeWeight=1-smoothstep(y,ankle-h*.022,ankle+h*.054);
      weights.set([1-lower,lower*(1-shinWeight),lower*shinWeight*(1-shoeWeight),lower*shinWeight*shoeWeight],at);
      indices.set([0,leg.thigh.userData.index,leg.shin.userData.index,leg.shoe.userData.index],at);
      continue;
    }
    const segment=y>=elbow?clamp((y-elbow)/(shoulder-elbow),0,1):clamp((y-wrist)/(elbow-wrist),0,1);
    const inner=y>=elbow?arm.mid:arm.cuff,outer=y>=elbow?arm.top:arm.mid;
    const armCenter=THREE.MathUtils.lerp(Math.abs(inner.x),Math.abs(outer.x),segment);
    const edge=Math.max(h*.114,armCenter-THREE.MathUtils.lerp(inner.width,outer.width,segment)*.53);
    const swing=smoothstep(ax,edge-h*.023,edge+h*.018)*(1-smoothstep(y,shoulder,shoulder+h*.08));
    const foreWeight=1-smoothstep(y,elbow-h*.048,elbow+h*.05);
    const handWeight=1-smoothstep(y,wrist-h*.023,wrist+h*.033);
    weights.set([1-swing,swing*(1-foreWeight),swing*foreWeight*(1-handWeight),swing*foreWeight*handWeight],at);
    indices.set([y<pelvis?0:1,arm.arm.userData.index,arm.fore.userData.index,arm.palm.userData.index],at);
  }
  geometry.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
  const mesh=new THREE.SkinnedMesh(geometry,material);
  mesh.add(root);mesh.bind(new THREE.Skeleton(bones));mesh.frustumCulled=false;
  return {mesh,pose(seconds,activity){
    const walking=activity>0,stride=SPEED*CYCLE*STANCE*.5;
    const phase=seconds/CYCLE;
    root.position.y=pelvis-activity*(.035+.014*Math.cos(phase*TAU*2));
    torso.rotation.y=activity*.065*Math.sin(phase*TAU);
    for(let i=0;i<2;i++){
      const {thigh,shin,shoe,z,a,b,restA,restB}=legs[i];
      if(!walking){
        thigh.rotation.x=shin.rotation.x=shoe.rotation.x=0;
        arms[i].arm.rotation.x=arms[i].fore.rotation.x=0;
        continue;
      }
      const p=(phase+i*.5)%1;
      const lift=p<STANCE?0:(p-STANCE)/(1-STANCE);
      const dz=z+(p<STANCE?stride*(1-2*p/STANCE):stride*(2*smoothstep(lift,0,1)-1));
      const dy=root.position.y-ankle-h*.051*Math.sin(Math.PI*lift);
      const distance=clamp(Math.hypot(dy,dz),Math.abs(a-b)+.0001,a+b-.0001);
      const bend=Math.acos(clamp((distance*distance-a*a-b*b)/(2*a*b),-1,1));
      const swing=Math.atan2(-dz,dy)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
      thigh.rotation.x=activity*(swing-restA);
      shin.rotation.x=activity*(bend+restA-restB);
      shoe.rotation.x=-thigh.rotation.x-shin.rotation.x;
      arms[i].arm.rotation.x=activity*.30*Math.cos(p*TAU);
      arms[i].fore.rotation.x=activity*(-.10-.12*Math.max(0,Math.cos(p*TAU)));
    }
  }};
}

function segmentClearance(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az;
  const t=clamp(((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz),0,1);
  return Math.hypot(px-ax-t*dx,pz-az-t*dz);
}

export function fabricationPatrol(record,records){
  const bay=fabricationBayForPoint(record),buffer=.29*record.scale,speed=SPEED*record.scale;
  let length=0,angle=record.yaw;
  for(let i=0;i<8;i++){
    const direction=record.yaw+i*Math.PI/4,ux=Math.sin(direction),uz=Math.cos(direction);
    for(let d=2.25;d>=.75;d-=.25){
      if(d<=length)break;
      const x=record.x+ux*d,z=record.z+uz*d;
      if(Math.abs(x-bay.x)>bay.width/2-buffer||Math.abs(z-bay.z)>bay.depth/2-buffer)continue;
      if(records.some(other=>other.id!==record.id&&segmentClearance(other.x,other.z,record.x,record.z,x,z)<.41*other.scale+buffer))continue;
      length=d;angle=direction;break;
    }
  }
  const travel=length/speed;
  return seconds=>{
    if(!length)return {x:record.x,z:record.z,yaw:record.yaw,activity:0,steps:0};
    const cycle=2*(travel+TURN),t=Math.max(0,seconds)%cycle;
    const backward=t>=travel+TURN;
    const phase=backward?t-travel-TURN:t;
    const distance=backward?length-Math.min(phase,travel)*speed:Math.min(phase,travel)*speed;
    const activity=smoothstep(Math.min(phase,travel-phase),0,.19);
    const turning=phase<travel?0:smoothstep((phase-travel)/TURN,0,1)*Math.PI;
    return {x:record.x+Math.sin(angle)*distance,z:record.z+Math.cos(angle)*distance,
      yaw:angle+(backward?Math.PI:0)+turning,activity,steps:Math.max(0,phase)};
  };
}
