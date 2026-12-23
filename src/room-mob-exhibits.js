import * as THREE from 'three';
import {islandAnimal} from './assets/island-life.js';
import {tropicalModel} from './assets/tropical.js';
import {rangerModel,blockIslanderModel} from './assets/characters.js';
import {gooseModel,mooseModel,beeModel,bunnyModel,fishModel,foxModel,frogModel,squirrelModel,honeyBearModel,queenBeeModel,rootwalkerModel,floodwardenModel} from './assets/creatures.js';
import {siegeGruntModel,siegeRunnerModel,siegeBruteModel,siegeGuardModel,siegeShieldModel,siegeShamanModel,siegeSapperModel,siegeBatModel,siegeMagmaModel,siegeMagletModel,
  siegeWarlordModel,siegeArcherModel,siegeChampionModel} from './assets/siege.js';

// [builder, case scale, height off the case floor]
const SIEGE={siegeGrunt:[siegeGruntModel,1.1],siegeRunner:[siegeRunnerModel,1.1],siegeBrute:[siegeBruteModel,0.86],siegeGuard:[siegeGuardModel,1.05],
  siegeShield:[siegeShieldModel,0.98],siegeShaman:[siegeShamanModel,0.78],siegeSapper:[siegeSapperModel,0.95],siegeBat:[siegeBatModel,0.72,-0.24],
  siegeMagma:[slugPair,1],siegeWarlord:[siegeWarlordModel,0.62],siegeArcher:[siegeArcherModel,0.9],siegeChampion:[siegeChampionModel,0.66]};

// the slug with one of the maglets it breaks into at its side
function slugPair(){
  const root=new THREE.Group(),slug=siegeMagmaModel(),small=siegeMagletModel();
  slug.position.x=-0.14;small.position.set(0.44,0,0.3);small.rotation.y=-0.4;root.add(slug,small);
  root.userData.pose=(time,o)=>{slug.userData.pose(time,o);small.userData.pose(time+0.4,o)};
  return root;
}

const skinMat=color=>new THREE.MeshStandardMaterial({color,roughness:0.84});

function part(parent,geo,mat,x,y,z,sx,sy,sz){
  const mesh=new THREE.Mesh(geo,mat);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);
  return mesh;
}

// A glass-case stand-in for the parlor thing: grey, hunched, lamp eyes. Feet at y=0.
function guestModel(){
  const root=new THREE.Group();
  const skin=skinMat(0x6c6762),dark=skinMat(0x1b1a18),tooth=skinMat(0xe8dcc0);
  const eyeMat=new THREE.MeshBasicMaterial({color:0xffd070});
  const ball=new THREE.SphereGeometry(1,12,8);
  const hips=new THREE.Group();hips.position.y=0.48;root.add(hips);
  part(hips,ball,skin,0,0,0,0.16,0.11,0.12);
  const torso=new THREE.Group();torso.position.y=0.06;torso.rotation.x=0.62;hips.add(torso);
  part(torso,ball,skin,0,0.26,0,0.16,0.28,0.13);
  for(let i=0;i<4;i++){
    const spike=part(torso,ball,dark,0,0.1+i*0.1,-0.1,0.025,0.045,0.07);
    spike.rotation.x=-0.9;
  }
  const neck=new THREE.Group();neck.position.set(0,0.48,0.02);neck.rotation.x=0.45;torso.add(neck);
  const head=new THREE.Group();head.position.y=0.14;head.rotation.x=-0.4;neck.add(head);
  part(head,ball,skin,0,0.05,0.05,0.11,0.13,0.16);
  part(head,ball,dark,0,0.12,0.02,0.1,0.03,0.08);
  const jaw=new THREE.Group();jaw.position.set(0,-0.02,0.06);head.add(jaw);
  part(jaw,ball,skin,0,-0.02,0.05,0.08,0.035,0.1);
  for(let i=0;i<5;i++)part(jaw,ball,tooth,(i-2)*0.02,0.005,0.1,0.008,0.012,0.02);
  for(const s of [-1,1])part(head,ball,eyeMat,s*0.045,0.06,0.14,0.022,0.018,0.016);
  const arms=[];
  for(const s of [-1,1]){
    const upper=new THREE.Group();upper.position.set(s*0.18,0.36,0.02);torso.add(upper);
    part(upper,ball,skin,0,-0.14,0,0.04,0.15,0.04);
    const fore=new THREE.Group();fore.position.y=-0.28;upper.add(fore);
    part(fore,ball,skin,0,-0.13,0.02,0.03,0.14,0.03);
    part(fore,ball,dark,0,-0.26,0.04,0.02,0.02,0.045);
    arms.push({upper,fore,s});
  }
  for(const s of [-1,1]){
    part(hips,ball,skin,s*0.07,-0.2,0,0.055,0.2,0.05);
    part(hips,ball,dark,s*0.07,-0.4,0.05,0.045,0.04,0.08);
  }
  root.scale.setScalar(1.02);
  root.userData.pose=time=>{
    const step=Math.sin(time*2.2);
    torso.rotation.x=0.58+Math.sin(time*1.3)*0.04;
    head.rotation.y=Math.sin(time*0.7)*0.35;
    jaw.rotation.x=0.12+0.28*Math.max(0,Math.sin(time*3.1));
    for(const arm of arms){
      arm.upper.rotation.x=-0.15+arm.s*step*0.35;
      arm.upper.rotation.z=arm.s*0.15;
      arm.fore.rotation.x=-0.4;
    }
    const glow=0.75+0.25*Math.sin(time*2);
    eyeMat.color.setRGB(1.15*glow,0.72*glow,0.22*glow);
  };
  return root;
}

// Two hooded teenagers, slumped the way they sit in the picture house.
function teenPack(){
  const root=new THREE.Group();
  const ball=new THREE.SphereGeometry(1,12,8);
  const box=new THREE.BoxGeometry(1,1,1);
  const figures=[];
  const hoods=[0xc4722a,0x2a8a88];
  for(const [index,x] of [[0,-0.28],[1,0.3]]){
    const hood=skinMat(hoods[index]),cloth=skinMat(0x1c2433),flesh=skinMat(index?0xc48a62:0x8a5a3c);
    const figure=new THREE.Group();figure.position.x=x;root.add(figure);
    part(figure,box,cloth,-0.06,0.28,-0.08,0.07,0.42,0.08);
    part(figure,box,cloth,0.06,0.28,-0.08,0.07,0.42,0.08);
    const torso=new THREE.Group();torso.position.set(0,0.55,0);torso.rotation.x=0.42;figure.add(torso);
    part(torso,box,hood,0,0.22,0,0.34,0.36,0.18);
    const neck=new THREE.Group();neck.position.set(0,0.4,-0.02);neck.rotation.x=-0.35;torso.add(neck);
    const head=new THREE.Group();neck.add(head);
    part(head,ball,flesh,0,0.1,0,0.1,0.11,0.1);
    part(head,ball,hood,0,0.12,0.02,0.12,0.1,0.11);
    const phone=part(torso,box,new THREE.MeshBasicMaterial({color:0x9ec4ff}),0,0.02,-0.16,0.06,0.1,0.012);
    phone.rotation.x=-0.6;
    const arms=[];
    for(const s of [-1,1]){
      const arm=new THREE.Group();arm.position.set(s*0.2,0.32,0);torso.add(arm);
      part(arm,box,hood,0,-0.12,0,0.07,0.24,0.07);
      arms.push(arm);
    }
    figures.push({torso,head,phone,arms});
  }
  root.scale.setScalar(1.06);
  root.userData.pose=time=>{
    for(const [i,figure] of figures.entries()){
      const t=time+i;
      figure.torso.rotation.x=0.4+Math.sin(t*0.6)*0.03;
      figure.head.rotation.y=Math.sin(t*0.4)*0.2;
      figure.head.rotation.x=-0.15+Math.sin(t*0.8)*0.04;
      figure.phone.material.color.setRGB(0.45+0.15*Math.sin(t*3),0.65,1);
      figure.arms.forEach((arm,n)=>arm.rotation.x=-0.7-n*0.15);
    }
  };
  return root;
}

// The village night thing: the same blocky limbs as in hamlet.js, red eyes, a long jaw. Feet at y=0.
function nightThing(){
  const root=new THREE.Group();
  const box=new THREE.BoxGeometry(1,1,1);
  const body=skinMat(0x2a2433),gore=skinMat(0x6a2030),eyeMat=new THREE.MeshBasicMaterial({color:0xff3344});
  const arms=[];
  for(const [s,h,y] of [[-1,0.85,1.15],[1,0.9,1.12]]){
    const arm=new THREE.Group();arm.position.set(s*0.42,y+h/2,0.02);root.add(arm);
    part(arm,box,body,0,-h/2,0,0.16,h,0.16);arms.push(arm);
  }
  for(const s of [-1,1])part(root,box,body,s*0.16,0.4,0,0.2,0.7,0.2);
  part(root,box,body,0,1.15,0,0.55,0.7,0.36);
  part(root,box,body,0,1.7,0.06,0.4,0.38,0.36);
  const jaw=new THREE.Group();jaw.position.set(0.05,1.48,0.22);root.add(jaw);
  part(jaw,box,body,0,0,0,0.28,0.12,0.22);
  for(const s of [-1,1])part(root,box,eyeMat,s*0.1,1.74,0.24,0.08,0.08,0.06);
  part(root,box,gore,0,1.32,0.19,0.3,0.1,0.02);
  part(root,box,body,-0.12,1.95,0,0.1,0.28,0.1);
  part(root,box,body,0.14,1.92,0.02,0.1,0.26,0.1);
  root.scale.setScalar(0.68);
  root.userData.pose=time=>{
    const bob=Math.sin(time*8)*0.08;
    arms[0].rotation.x=-bob;arms[1].rotation.x=bob;
    jaw.rotation.x=0.1+0.2*Math.max(0,Math.sin(time*2.4));
    const glow=0.8+0.3*Math.sin(time*3);
    eyeMat.color.setRGB(1.2*glow,0.2*glow,0.28*glow);
  };
  return root;
}

function marched(model,scale,flying,lift=0){
  model.scale.setScalar(scale);
  model.position.y=lift;
  model.userData.exhibitPose=(time)=>model.userData.pose(time,false,flying);
  return model;
}

// the island's animals: a patch of sand with what washed up on it, and the animal in the air (or water) above
function islandCase(id){
  const root=new THREE.Group(),kind=id.slice(7),movers=[];
  const sand=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.56,0.05,36),skinMat(0xcdb68c));sand.position.y=0.025;root.add(sand);
  const lay=(what,seed,x,z,s)=>{const m=tropicalModel(what,{seed});m.position.set(x,0.05,z);m.scale.setScalar(s);root.add(m)};
  if(kind==='butterfly')lay('hibiscus',2,0,0,0.42);else{lay('shell',2,-0.3,0.18,1.6);lay('starfish',1,0.27,0.24,0.8);lay('shell',5,0.12,-0.3,1.4);if(kind!=='tern')lay('coral',3,-0.18,-0.2,0.5)}
  const add=(k,seed,s,path)=>{const m=islandAnimal(k,{seed});m.scale.setScalar(s);root.add(m);movers.push([m,path])};
  if(kind==='tern')add('tern',0,1.0,t=>[0,0.92+0.05*Math.sin(t*1.3),0,Math.sin(t*0.4)*0.5]);
  else if(kind==='turtle')add('turtle',0,0.78,t=>[0,0.80+0.05*Math.sin(t*0.9),0,t*0.25]);
  else if(kind==='fish')for(let i=0;i<7;i++){const q=i*0.9,r=0.26+0.03*(i%3);add('fish',i%5,1.15,t=>[Math.cos(t*0.5+q)*r,0.66+0.09*(i%4)+0.03*Math.sin(t+i),Math.sin(t*0.5+q)*r,-(t*0.5+q)+Math.PI])}
  else for(let i=0;i<4;i++)add('butterfly',i%3,2.2,t=>[Math.sin(t*0.6+i*1.7)*0.3,0.92+0.07*i+0.04*Math.sin(t*1.7+i),Math.cos(t*0.5+i*1.7)*0.3,t*0.4+i]);
  root.userData.pose=t=>{for(const [m,path] of movers){const [x,y,z,a]=path(t);m.position.set(x,y,z);m.rotation.y=a;m.userData.pose(t,{speed:1})}};
  return root;
}
export function roomMobExhibit(id){
  const group=new THREE.Group();
  const model=id==='guest'?guestModel():id==='teens'?teenPack():
    id==='moose'?mooseModel(false):id==='mother'?gooseModel():id==='goose'?gooseModel():id==='nightthing'?nightThing():id==='ranger'?rangerModel():
    id==='red-squirrel'?squirrelModel():id==='honeybee'?beeModel():id==='red-fox'?foxModel():
    id==='woodland-rabbit'?bunnyModel():id==='pond-frog'?frogModel():id==='pond-fish'?fishModel():id==='rootwalker'?rootwalkerModel():
    id==='islander'?blockIslanderModel():id==='honey-bear'?honeyBearModel():id==='stillwood-queen'?queenBeeModel():id==='floodwarden'?floodwardenModel():id.startsWith('island-')?islandCase(id):SIEGE[id]?SIEGE[id][0]():null;
  if(!model)return group;
  if(id==='ranger'){
    model.scale.setScalar(0.72);
    model.userData.robot(true);
    model.userData.exhibitPose=t=>model.userData.pose(t,{glitch:0.12});
  }else if(id==='moose'){
    model.scale.setScalar(0.52);
    model.userData.exhibitPose=time=>model.userData.pose(time,1,0);
  }else if(id==='islander'){
    model.scale.setScalar(0.9);
    model.userData.exhibitPose=time=>{model.rotation.y=Math.sin(time*0.7)*0.5;model.userData.pose(time)};
  }else if(id==='goose')marched(model,0.8,true,0.2);
  else if(id==='mother')marched(model,1.28,false);
  else if(id==='red-squirrel')model.scale.setScalar(1.56);
  else if(id==='red-fox'){
    model.scale.setScalar(0.91);
    model.userData.exhibitPose=time=>model.userData.pose(time,0.26);
  }else if(id==='woodland-rabbit')model.scale.setScalar(1.63);
  else if(id==='pond-frog')model.scale.setScalar(4);
  else if(id==='rootwalker')model.scale.setScalar(0.28);
  else if(id==='floodwarden'){
    model.scale.setScalar(0.3);
    model.userData.exhibitPose=time=>model.userData.pose(time,{speed:0,yaw:0.7*Math.sin(time*0.5),pitch:0.15,glare:0.15+0.15*Math.sin(time*1.7)});
  }
  else if(id==='honey-bear'){model.scale.setScalar(0.58);model.position.y=0.045}
  else if(id==='stillwood-queen'){
    model.scale.setScalar(3.6);
    model.position.y=0.75;
    model.userData.exhibitPose=time=>{
      model.position.y=0.75+Math.sin(time*2.1)*0.06;
      model.rotation.y=Math.sin(time*1.26)*0.48;
      model.userData.pose(time);
    };
  }
  else if(id==='pond-fish'){
    model.scale.setScalar(2.18);
    model.position.y=0.64;
    model.userData.exhibitPose=time=>{
      model.rotation.y=0.65*time;
      model.position.y=0.64+0.075*Math.sin(time*2);
      model.userData.pose(time);
    };
  }
  else if(id==='honeybee'){
    model.scale.setScalar(3.35);
    model.position.y=0.66;
    model.userData.exhibitPose=time=>{
      model.position.y=0.66+0.035*Math.sin(time*3);
      model.rotation.y=time*0.6;
      model.userData.pose(time);
    };
  }
  if(SIEGE[id]){
    model.scale.setScalar(SIEGE[id][1]);model.position.y=SIEGE[id][2]||0;
    model.userData.exhibitPose=time=>model.userData.pose(time,{speed:0.35});
  }
  group.add(model);
  group.userData.pose=(time)=>model.userData.exhibitPose?model.userData.exhibitPose(time):model.userData.pose?.(time);
  group.userData.pose(0);
  return group;
}
