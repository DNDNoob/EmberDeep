import * as THREE from 'three';
import {labRobotModel,followerModel} from './assets/below.js';
import {carnivalPersonModel,racingPigModel} from './assets/carnival-people.js';
import {islandAnimal} from './assets/island-life.js';
import {islandBeast} from './assets/island-fauna.js';
import {tropicalModel} from './assets/tropical.js';
import {rangerModel,blockIslanderModel} from './assets/characters.js';
import {gooseModel,mooseModel,beeModel,bunnyModel,fishModel,foxModel,frogModel,squirrelModel,honeyBearModel,queenBeeModel,rootwalkerModel,floodwardenModel} from './assets/creatures.js';
import {nightThingModel} from './assets/hamlet.js';
import {lifeModel} from './assets/aritor-life.js';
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

// The village night thing, the catalog model (src/assets/hamlet.js), shrunk to the glass case. Feet at y=0.
function nightThing(){
  const model=nightThingModel();
  model.scale.setScalar(0.45);
  model.position.y=0.065;
  model.userData.exhibitPose=time=>model.userData.pose(time,{speed:0});
  return model;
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
  if(kind==='butterfly')lay('hibiscus',2,0,0,0.42);else{lay('shell',2,-0.3,0.18,1.6);lay('starfish',1,0.27,0.24,0.8);lay('shell',5,0.12,-0.3,1.4);if(!/tern|macaw|bat|crab|fowl/.test(kind))lay('coral',3,-0.18,-0.2,0.5)}
  const add=(k,seed,s,path,make=islandAnimal)=>{const m=make(k,{seed});m.scale.setScalar(s);root.add(m);movers.push([m,path])};
  if(kind==='tern')add('tern',0,1.0,t=>[0,0.92+0.05*Math.sin(t*1.3),0,Math.sin(t*0.4)*0.5]);
  else if(kind==='turtle')add('turtle',0,0.78,t=>[0,0.80+0.05*Math.sin(t*0.9),0,t*0.25]);
  else if(kind==='fish')for(let i=0;i<7;i++){const q=i*0.9,r=0.26+0.03*(i%3);add('fish',i%5,1.15,t=>[Math.cos(t*0.5+q)*r,0.66+0.09*(i%4)+0.03*Math.sin(t+i),Math.sin(t*0.5+q)*r,-(t*0.5+q)+Math.PI])}
  else if(kind==='whale')add('whale',0,0.062,t=>[0,0.86+0.05*Math.sin(t*0.5),0,t*0.18],islandBeast);
  else if(kind==='dolphin')for(let i=0;i<2;i++)add('dolphin',i,0.30-i*0.05,t=>[Math.cos(t*0.45+i*Math.PI)*0.22,0.80+0.12*Math.sin(t*0.9+i*2),Math.sin(t*0.45+i*Math.PI)*0.22,-(t*0.45+i*Math.PI)+Math.PI],islandBeast);
  else if(kind==='ray')add('ray',0,0.26,t=>[0,0.84+0.06*Math.sin(t*0.7),0,t*0.22],islandBeast);
  else if(kind==='macaw')add('macaw',0,0.82,t=>[0,0.92+0.05*Math.sin(t*1.1),0,Math.sin(t*0.35)*0.7],islandBeast);
  else if(kind==='crab'){lay('heliconia',1,0.05,-0.2,0.5);lay('coconut',1,0.3,-0.12,1.2);add('crab',0,2.6,t=>[0.10*Math.sin(t*0.5),0.05,0.05,0.4*Math.sin(t*0.3)],islandBeast);add('crab',1,1.7,t=>[-0.24,0.05,0.26+0.05*Math.sin(t*0.7),2.2],islandBeast)}
  else if(kind==='fowl'){lay('fern',2,0.05,-0.22,0.5);lay('heliconia',2,-0.1,-0.25,0.5);add('fowl',0,0.95,t=>[0.12,0.05,0,0.5+0.35*Math.sin(t*0.4)],islandBeast);add('fowl',1,0.85,t=>[-0.22,0.05,0.08,-0.6+0.3*Math.sin(t*0.5)],islandBeast)}
  else if(kind==='bat')for(let i=0;i<3;i++)add('bat',i,1.15,t=>[Math.cos(t*0.8+i*2.1)*0.22,0.86+0.13*i+0.04*Math.sin(t*2+i),Math.sin(t*0.8+i*2.1)*0.22,-(t*0.8+i*2.1)+Math.PI],islandBeast);
  else for(let i=0;i<4;i++)add('butterfly',i%3,2.2,t=>[Math.sin(t*0.6+i*1.7)*0.3,0.92+0.07*i+0.04*Math.sin(t*1.7+i),Math.cos(t*0.5+i*1.7)*0.3,t*0.4+i]);
  root.userData.pose=t=>{for(const [m,path] of movers){const [x,y,z,a]=path(t);m.position.set(x,y,z);m.rotation.y=a;m.userData.pose(t,{speed:1})}};
  return root;
}
// how each of Setil's animals stands in its case: size, turn, what it does there, how high
const CASED={skotter:[0.31,2.2,['idle','graze','idle'],0.32],goat:[0.80,2.2,['idle','graze']],dog:[0.98,2.3,['idle','sit','graze'],0.12],cat:[1.6,2.3,['sit','idle'],0.24],pig:[0.72,2.2,['idle','graze'],0.30],donkey:[0.50,2.2,['idle','graze']],panther:[0.36,2.25,['idle','roar','idle','stalk'],0.22],skizat:[0.24,2.2,['idle','graze','idle','call'],0.24],deer:[0.50,2.2,['idle','graze']],rabbit:[2.3,2.3,['idle','sit','graze'],0.20],
  dragon:[0.92,2.3,['perch','preen','perch','call'],0.20],flomgogem:[0.85,2.6,['cling','call'],0.35,0.16],treeosk:[0.95,2.6,['cling','cling','call'],0.35,0.16],vinebug:[3.2,2.4,['bask'],0.66]};
// Aritor's animals on a stand of their own ground; the big ones are scaled down to fit the case
function aritorCase(id){
  const kind=id.slice(7),root=new THREE.Group(),animal=lifeModel(kind),ball=new THREE.SphereGeometry(1,14,9),drum=new THREE.CylinderGeometry(1,1,1,20);
  const slab=(c,x,y,z,sx,sy,sz,geo=drum)=>part(root,geo,skinMat(c),x,y,z,sx,sy,sz);
  let move;
  if(kind==='tidewalker'){
    slab(0xcdb68c,0,0.025,0,0.58,0.05,0.58);slab(0x4a4038,0,0.23,0,0.50,0.40,0.46);slab(0x6a4a30,0,0.44,0,0.52,0.04,0.48);
    animal.scale.setScalar(2.7);move=t=>{animal.position.set(0.04*Math.sin(t*0.6),0.46,0);animal.userData.pose(t,{speed:Math.abs(Math.cos(t*0.6))*0.6})};
  }else if(kind==='padayipm'){
    slab(0x8a6b4a,0,0.05,0,0.48,0.1,0.48);slab(0x5a4230,0,0.30,0,0.07,0.45,0.07);slab(0x6e5238,0,0.54,0,0.40,0.06,0.40);
    animal.scale.setScalar(1.18);move=t=>{animal.position.set(0,0.49,-0.08);animal.rotation.y=2.5+Math.sin(t*0.3)*0.25;animal.userData.pose(t,{state:t%24<16?'sit':'groom'})};
  }else if(kind==='basodor'){
    slab(0x24505c,0,0.03,0,0.62,0.06,0.62);slab(0x7a6a52,0,0.36,0,0.02,0.66,0.02);
    animal.scale.setScalar(0.092);move=t=>{animal.position.set(0,0.82,0);animal.rotation.set(-0.3,2.75+Math.sin(t*0.2)*0.2,0.06);animal.userData.pose(t,{speed:0.5})};
  }else if(kind==='jecooth'){
    slab(0x24505c,0,0.03,0,0.62,0.06,0.62);slab(0x4a3526,0.16,0.10,0.12,0.20,0.08,0.16,ball);slab(0x3c2b1f,-0.2,0.09,-0.1,0.16,0.06,0.2,ball);slab(0x7a6a52,0,0.32,0,0.012,0.52,0.012);
    animal.scale.setScalar(1.25);move=t=>{animal.position.set(0,0.62,0);animal.rotation.set(0,2.1+Math.sin(t*0.25)*0.35,0);animal.userData.pose(t,{speed:0.35})};
  }else if(kind==='horse'){
    slab(0x8f8468,0,0.025,0,0.66,0.05,0.66);slab(0x5c7a34,0,0.055,0,0.60,0.02,0.60);slab(0x6b8a3c,-0.3,0.075,-0.32,0.12,0.03,0.09,ball);slab(0x6b8a3c,0.34,0.075,-0.2,0.09,0.03,0.12,ball);
    animal.scale.setScalar(0.42);move=t=>{animal.position.set(0,0.05,0.05);animal.rotation.y=2.2;const q=t%16;animal.userData.pose(q>13?q-13:t,{state:q>13&&q<14.34?'toss':q>5&&q<11?'graze':'idle'})};
  }else if(CASED[kind]){
    const [size,yaw,states,y=0.05,z=0]=CASED[kind],tree=kind==='flomgogem'||kind==='treeosk',high=!tree&&kind!=='dragon'&&kind!=='vinebug'&&y>0.1;
    slab(0x8f8468,0,0.025,0,0.66,0.05,0.66);slab(0x5c7a34,0,(high?y:0.065)-0.01,0,0.60,0.02,0.60);if(high)slab(0x6d675c,0,y/2,0,0.57,y-0.03,0.57);
    if(tree)slab(0x4c3a28,0,0.56,z,0.09,1.0,0.09);else if(kind==='dragon')slab(0x6d675c,0,0.16,0,0.30,0.14,0.26,ball);else if(kind==='vinebug')slab(0x7a6a52,0,0.35,0,0.012,0.60,0.012);else slab(0x6b8a3c,-0.3,y+0.01,-0.32,0.12,0.03,0.09,ball);
    animal.scale.setScalar(size);move=t=>{animal.position.set(0,y,0);animal.rotation.y=yaw;animal.userData.pose(t,{state:states[Math.floor(t/9)%states.length]})};
  }else{
    slab(0x9b8a70,0,0.025,0,0.66,0.05,0.66);slab(0xb99a4a,-0.34,0.07,-0.3,0.13,0.05,0.10,ball);slab(0xa98a3e,-0.24,0.06,-0.38,0.10,0.04,0.08,ball);
    animal.scale.setScalar(0.36);move=t=>{animal.position.set(0,0.05,0.02);animal.rotation.y=2.25;animal.userData.pose(t,{state:Math.sin(t*0.25)>0.5?'graze':'idle'})};
  }
  root.add(animal);root.userData.pose=move;return root;
}
export function roomMobExhibit(id){
  const group=new THREE.Group();
  const model=id==='guest'?guestModel():id==='teens'?teenPack():
    id==='moose'?mooseModel(false):id==='mother'?gooseModel():id==='goose'?gooseModel():id==='nightthing'?nightThing():id==='ranger'?rangerModel():
    id==='red-squirrel'?squirrelModel():id==='honeybee'?beeModel():id==='red-fox'?foxModel():
    id==='woodland-rabbit'?bunnyModel():id==='pond-frog'?frogModel():id==='pond-fish'?fishModel():id==='rootwalker'?rootwalkerModel():
    id==='islander'?blockIslanderModel():id==='honey-bear'?honeyBearModel():id==='stillwood-queen'?queenBeeModel():id==='floodwarden'?floodwardenModel():id.startsWith('island-')?islandCase(id):id.startsWith('aritor-')?aritorCase(id):SIEGE[id]?SIEGE[id][0]():id==='carnival-clown'?carnivalPersonModel({role:'clown',seed:1}):id==='racing-pig'?racingPigModel({color:1}):id==='lab-robot'?labRobotModel():id==='follower'?followerModel():null;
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
  }else if(id==='carnival-clown'){
    model.scale.setScalar(0.62);
    model.userData.exhibitPose=time=>model.userData.pose(time,{state:'juggle'});
  }else if(id==='racing-pig'){
    model.scale.setScalar(1.5);
    model.userData.exhibitPose=time=>{model.rotation.y=time*0.5;model.userData.pose(time,{speed:0.8})};
  }else if(id==='lab-robot'){
    model.scale.setScalar(0.72);
    model.userData.exhibitPose=time=>{model.rotation.y=Math.PI+Math.sin(time*0.4)*0.4;model.userData.pose(time,{look:[Math.sin(time*0.7)*0.8,0]})};
  }else if(id==='follower'){
    model.scale.setScalar(0.42);model.position.y=0.06;
    model.userData.exhibitPose=time=>model.userData.pose(time,{speed:0.12,reach:0.5+0.5*Math.sin(time*0.5)});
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
