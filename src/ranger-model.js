// Shared by the overlook, maze companion, and Mob Archive display.
import * as THREE from 'three';

export function rangerModel(){
  const root=new THREE.Group(),body=new THREE.Group();
  const housing=new THREE.Group();
  root.add(body,housing);
  const box=new THREE.BoxGeometry(1,1,1);
  const cylinder=new THREE.CylinderGeometry(0.5,0.5,1,12);
  const standard=(color,metalness=0)=>new THREE.MeshStandardMaterial({color,metalness,roughness:0.69});
  const cloth=standard(0x64734a),pants=standard(0x544936),skin=standard(0xc89069);
  const boots=standard(0x332b23),hat=standard(0x59432c),badge=standard(0xe5b464,0.45);
  const enamel=standard(0xbdc8a5,0.42),steel=standard(0x324840,0.56),frame=standard(0x1b2926,0.46);
  const eye=new THREE.MeshBasicMaterial({color:0x302c21});
  const green=new THREE.MeshBasicMaterial({color:0x88ff72,toneMapped:false});
  const materials=[cloth,pants,skin,boots,hat,badge,enamel,steel,frame,eye,green];
  root.userData.dispose=()=>{
    root.removeFromParent();box.dispose();cylinder.dispose();
    materials.forEach(material=>material.dispose());
  };
  const robotParts=[],humanParts=[],switches=[];
  function part(parent,mat,x,y,z,w,h,d,geometry=box){
    const obj=new THREE.Mesh(geometry,mat);
    obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);
    return obj;
  }
  function shell(parent,human,robot,...shape){
    const obj=part(parent,human,...shape);
    switches.push({obj,human,robot});
    return obj;
  }
  function joint(parent,x,y,z){
    const obj=new THREE.Group();obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const chest=joint(body,0,0.9,0);
  shell(chest,cloth,enamel,0,0.24,0,0.53,0.54,0.31);
  shell(chest,pants,steel,0,0.02,0,0.54,0.09,0.34);
  shell(chest,badge,frame,0,0.02,0.19,0.12,0.085,0.035);
  humanParts.push(part(chest,badge,-0.16,0.37,0.165,0.076,0.085,0.025));
  humanParts.push(part(chest,pants,0.16,0.34,0.164,0.115,0.11,0.025));
  robotParts.push(part(chest,frame,0,0.29,0.17,0.34,0.23,0.05));
  for(let i=-1;i<=1;i++)robotParts.push(part(chest,green,i*0.085,0.29,0.201,0.044,0.035,0.013));
  const pack=part(chest,steel,0,0.21,-0.22,0.41,0.46,0.17);
  robotParts.push(pack,part(chest,green,0,0.035,-0.25,0.19,0.028,0.1));
  const head=joint(chest,0,0.51,0);
  shell(head,skin,enamel,0,0.145,0,0.33,0.3,0.29);
  humanParts.push(part(head,skin,0,0.115,0.15,0.065,0.085,0.06));
  humanParts.push(part(head,hat,0,0.288,0.012,0.57,0.047,0.48,cylinder));
  humanParts.push(part(head,hat,0,0.363,0,0.365,0.14,0.33,cylinder));
  humanParts.push(part(head,boots,0,0.313,0,0.373,0.036,0.34,cylinder));
  robotParts.push(part(head,frame,0,0.172,0.15,0.345,0.113,0.055));
  robotParts.push(part(head,steel,0,0.31,0,0.27,0.065,0.28));
  for(const side of [-1,1]){
    part(head,eye,side*0.093,0.174,0.185,0.068,0.039,0.02);
    robotParts.push(part(head,steel,side*0.184,0.147,0,0.067,0.19,0.18));
  }
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const arm=joint(chest,side*0.33,0.435,0);
    shell(arm,cloth,enamel,0,-0.15,0,0.16,0.32,0.19);
    const elbow=joint(arm,0,-0.32,0);
    shell(elbow,cloth,steel,0,-0.09,0,0.135,0.19,0.16);
    shell(elbow,skin,enamel,0,-0.22,0,0.13,0.12,0.135);
    arms.push({arm,elbow});
    const leg=joint(body,side*0.145,0.91,0);
    shell(leg,pants,enamel,0,-0.2,0,0.205,0.43,0.235);
    const knee=joint(leg,0,-0.43,0);
    shell(knee,pants,steel,0,-0.18,0,0.18,0.37,0.19);
    shell(knee,boots,frame,0,-0.405,0.05,0.2,0.15,0.31);
    legs.push({leg,knee});
  }
  part(housing,steel,0,0.46,0,0.59,0.52,0.43);
  part(housing,enamel,0,0.58,0,0.65,0.13,0.49);
  part(housing,frame,0,0.49,0.222,0.44,0.13,0.035);
  for(const x of [-0.122,0.122])part(housing,green,x,0.49,0.245,0.075,0.038,0.024);
  part(housing,frame,0,0.75,0,0.19,0.13,0.11);
  const skids=[-0.19,0.19].map(x=>part(housing,frame,x,0.15,0,0.11,0.29,0.28));
  let robot;
  root.userData.robot=on=>{
    if(robot===on)return;
    robot=on;
    for(const {obj,human,robot:metal} of switches)obj.material=on?metal:human;
    for(const obj of humanParts)obj.visible=!on;
    for(const obj of robotParts)obj.visible=on;
  };
  root.userData.pose=(t,{stride=0,kick=0,carry=0,glow=0,glitch=0,packed=0,wave=0}={})=>{
    const swing=Math.sin(t*11)*stride;
    const flip=Math.sin(Math.PI*kick);
    body.visible=packed<0.99;
    body.scale.setScalar(Math.max(0.01,1-packed));
    housing.visible=packed>0.01;
    housing.scale.setScalar(Math.max(0.01,packed));
    housing.position.y=Math.abs(swing)*0.04;
    skids.forEach((foot,i)=>{foot.rotation.x=swing*(i?0.48:-0.48)});
    body.position.y=0.94+Math.abs(swing)*0.035+0.43*flip;
    body.rotation.x=-Math.PI*2*kick-0.65*carry;
    body.rotation.z=glitch*Math.sin(t*47)*0.17;
    chest.position.y=-0.04;
    // Keep the hip as the pivot for the somersault.
    head.rotation.y=Math.sin(t*1.2)*0.075*(1-carry)+Math.sin(t*39)*0.24*glitch;
    for(const [i,{arm,elbow}] of arms.entries()){
      arm.rotation.x=(-1+i*2)*swing*0.66-carry*0.84-0.64*flip;
      arm.rotation.z=(i?1:-1)*(0.085+0.07*flip);
      elbow.rotation.x=-0.17-carry*0.47-0.38*flip;
    }
    arms[0].arm.rotation.z-=wave*2.35;
    arms[0].elbow.rotation.x-=wave*(0.28+Math.sin(t*13)*0.23);
    for(const [i,{leg,knee}] of legs.entries()){
      leg.position.y=-0.03;
      leg.rotation.x=(1-i*2)*swing-0.25*carry-(i?1.52:0.62)*flip;
      knee.rotation.x=Math.max(0,-leg.rotation.x*0.65)*(i&&kick?0.16:1);
    }
    eye.color.setHex((robot||glow>0)&&(!glitch||Math.sin(t*43)>-0.2)?0x83ff59:0x302c21);
    eye.toneMapped=!(robot||glow>0);
  };
  root.userData.robot(false);
  root.userData.pose(0);
  return root;
}
