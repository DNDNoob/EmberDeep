import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {hangarAtmosphere,hangarFuel} from './hangar-systems.js';
import {lobbyReleaseSeconds} from './bay-lobby-gate.js';
import {clampMM as clamp} from './lib/math.js';

const X=5.45,Z=17.55,Y=5.35,WIDTH=7.3,DEPTH=4.28;
const front=Z+DEPTH/2,back=Z-DEPTH/2,doorX=X+WIDTH/2;
const top=doorX+.42,bottom=19.55,stairsZ=Z,stairsWidth=2.06;
export const bayControlStairs={x:bottom,z:stairsZ};
const cube=new THREE.BoxGeometry();

export function buildHangarControl(parent,lobby){
  const group=new THREE.Group();group.name='Hangar control tower';parent.add(group);
  const mat=color=>new THREE.MeshStandardMaterial({color,roughness:0.72,metalness:0.24});
  const steel=mat(0x556674),dark=mat(0x26343d),silver=mat(0x81888b),amber=mat(0xcaa147),cloth=mat(0x3a5760);
  const lit=new THREE.MeshBasicMaterial({color:0xe4d2a7});
  const cyan=new THREE.MeshBasicMaterial({color:0x8ddff2});
  const glass=new THREE.MeshBasicMaterial({color:0x789bad,transparent:true,opacity:0.095,side:THREE.DoubleSide,depthWrite:false});
  const targets=[];
  function box(material,x,y,z,w,h,d,container=group){
    const mesh=new THREE.Mesh(cube,material);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);container.add(mesh);return mesh;
  }
  function hit(id,x,y,z,w,h,d){
    const mesh=box(new THREE.MeshBasicMaterial({visible:false}),x,y,z,w,h,d);
    mesh.userData.action=id;targets.push(mesh);return mesh;
  }
  function sign(lines,x,y,z,w,h){
    const mesh=worldSign(group,lines,x,y,z,w,h,{background:'#15262c',border:'#72858b',color:'#e5e4c9',
      font:'700 60px monospace',subFont:'600 38px monospace'});
    return mesh;
  }
  box(steel,X,Y-0.12,Z,WIDTH,0.24,DEPTH);
  box(dark,X,Y-.42,Z,WIDTH+.68,.45,DEPTH+.56);
  box(dark,X,Y+2.97,Z,WIDTH+0.22,0.22,DEPTH+0.25);
  for(const x of [X-2.6,X+2.6]){
    box(steel,x,Y-1.62,back+.68,.34,3.05,.32).rotation.x=-.54;
    box(dark,x,Y-1.36,back-.15,.56,3.16,.32);
  }
  box(cyan,X,Y-.18,front+.29,WIDTH-.45,.073,.045);
  const fascia=sign(['03  /  BAY CONTROL','ATMOSPHERE & DOCKING'],X,Y-.46,front+.30,4.24,.49);
  fascia.name='Bay Control cockpit-facing sign';
  const sill=.24,windowTop=2.8;
  box(steel,X,Y+sill/2,front,WIDTH,sill,.16);
  const frontGlass=box(glass,X,Y+(windowTop+sill)/2,front,WIDTH-.14,windowTop-sill,.045);
  frontGlass.name='Bay Control panoramic window';
  for(const x of [X-WIDTH/2+.08,X-2.37,X+2.37,X+WIDTH/2-.08]){
    box(dark,x,Y+(windowTop+sill)/2,front,.105,windowTop-sill+.1,.18);
  }
  box(steel,X,Y+2.82,front,WIDTH,.14,.2);
  box(steel,X,Y+1.43,back,WIDTH,2.86,.14);
  const leftWall=X-WIDTH/2;
  box(steel,leftWall,Y+.39,Z,.16,.78,DEPTH);
  box(glass,leftWall,Y+1.8,Z,.045,2.04,DEPTH-.16);
  for(const z of [back+.06,Z,front-.06])box(dark,leftWall,Y+1.68,z,.19,2.31,.14);
  const doorNear=stairsZ-.83,doorFar=stairsZ+.83;
  for(const [near,far] of [[back,doorNear],[doorFar,front]]){
    const width=far-near,z=(near+far)/2;
    box(steel,doorX,Y+.39,z,.15,.78,width);
    box(glass,doorX,Y+1.8,z,.04,2.04,width);
  }
  for(const z of [doorNear,doorFar])box(dark,doorX,Y+1.415,z,.23,2.83,.11);
  const leaf=new THREE.Group();group.add(leaf);
  box(steel,doorX,Y+.67,stairsZ,.14,1.33,1.60,leaf);
  box(dark,doorX,Y+2.38,stairsZ,.14,.49,1.60,leaf);
  for(const side of [-1,1])box(steel,doorX,Y+1.72,stairsZ+side*.65,.14,.78,.29,leaf);
  box(glass,doorX,Y+1.73,stairsZ,.041,.79,1.01,leaf);
  box(silver,doorX+.085,Y+1.08,stairsZ+.57,.053,.052,.17,leaf);
  const reader=box(new THREE.MeshBasicMaterial({color:0xde5d47}),doorX+.148,Y+1.39,doorFar+.17,.031,.104,.098);
  const entrySign=sign(['BAY CONTROL','BADGE REQUIRED'],doorX+.134,Y+2.68,stairsZ,1.60,.34);
  entrySign.rotation.y=Math.PI/2;
  hit('towerDoor',doorX+.14,Y+1.33,stairsZ,.05,2.43,1.61);
  box(lit,X,Y+2.82,Z,3.02,0.035,0.2);
  const landingLamp=new THREE.PointLight(0xb9daf2,28,6.3,1.65);
  landingLamp.position.set(doorX+1.75,Y+2.57,stairsZ+.25);group.add(landingLamp);

  box(steel,top-.02,Y-.12,stairsZ,.9,.24,stairsWidth);
  const steps=35;
  const rise=Y/steps;
  for(let i=0;i<steps;i++){
    const x=bottom-(i+0.5)*(bottom-top)/steps,y=Y*(i+1)/steps;
    box(dark,x,y-rise/2,stairsZ,(bottom-top)/steps+.035,rise,stairsWidth);
    box(amber,x+.136,y+.008,stairsZ,.073,.017,stairsWidth-.06);
  }
  for(const side of [-1,1]){
    const z=stairsZ+side*stairsWidth/2;
    const rail=box(steel,(top+bottom)/2,Y/2+.87,z,Math.hypot(bottom-top,Y),.076,.071);
    rail.rotation.z=-Math.atan2(Y,bottom-top);
    for(let i=0;i<=4;i++){
      const x=bottom-(bottom-top)*i/4;
      box(steel,x,Y*i/4+.44,z,.079,.88,.079);
    }
  }

  box(steel,X,Y+0.5,back+0.6,5.7,0.98,0.8);
  box(silver,X,Y+1.006,back+0.64,5.82,0.085,0.91);
  const screen=sign(['LOBBY ACCESS','PRESSURE INTERLOCK'],X-1.81,Y+1.38,back+.55,1.72,.65);
  hit('override',X-1.81,Y+1.38,back+.57,1.72,.65,.065);
  const atmosphere=sign(['HANGAR ATMOSPHERE','VACUUM / PRESSURIZE'],X+.03,Y+1.38,back+.55,1.76,.65);
  const pressureTarget=hit('pressurize',X+.03,Y+1.38,back+.57,1.76,.65,.065);
  const suitLocker=sign(['EVA SUIT LOCKER','PRESSURE INTERLOCK'],X+1.86,Y+1.38,back+.55,1.67,.65);
  const suitTarget=hit('towerSuit',X+1.86,Y+1.38,back+.57,1.67,.65,.065);
  const stationX=X-2.15,stationY=Y+1.35,stationZ=front-.48;
  const bots=sign(['SERVICE BOTS','ONE SERVICE BOT OFFLINE'],stationX,stationY,stationZ,1.84,.66);
  bots.rotation.y=Math.PI;
  box(dark,stationX,stationY,stationZ+.07,1.95,.75,.13);
  const botTarget=hit('powerBots',stationX,stationY,stationZ-.02,1.84,.66,.06);
  const directory=hangarFuel.map(({bay,stock,access})=>bay+'   '+stock.padEnd(7)+'  '+access);
  const fuelBoard=worldSign(group,[],X,Y+2.34,back+.36,5.56,.98,{
    background:'#102027',border:'#5a7885',color:'#d5e6e4',font:'700 39px monospace',subFont:'500 25px monospace',
    linePositions:[38,83,115,147,179,211]
  });
  fuelBoard.setLabel(['FUEL DEPOTS  /  HANGAR 03 EMPTY',...directory]);
  fuelBoard.name='Bay Control fuel directory';
  box(cyan,X,Y+.94,back+1.04,5.67,.033,.023);
  const suitRacks=new THREE.Group();
  suitRacks.name='Three empty spacesuit racks';
  suitRacks.position.set(leftWall+.11,Y,Z+.05);
  suitRacks.rotation.y=Math.PI/2;group.add(suitRacks);
  const rackWear=mat(0x8b7964),dust=mat(0x786e5d),darkDust=mat(0x514d45);
  for(const [i,x] of [-1.07,0,1.07].entries()){
    box(dark,x,1.08,.06,1.01,2.02,.12,suitRacks);
    box(steel,x,.155,.30,1.01,.11,.48,suitRacks);
    box(steel,x,2.065,.30,1.01,.16,.48,suitRacks);
    for(const side of [-1,1]){
      box(steel,x+side*.462,1.11,.30,.075,1.81,.48,suitRacks);
      box(silver,x+side*.255,1.59,.24,.115,.089,.31,suitRacks);
      box(rackWear,x+side*.255,1.627,.365,.11,.012,.085,suitRacks);
      box(silver,x+side*.255,1.635,.401,.106,.09,.046,suitRacks);
      box(darkDust,x+side*.17,.216,.312,.19,.013,.22,suitRacks);
      box(dust,x+side*.29,.217,.361,.055,.014,.22,suitRacks);
    }
    box(dust,x,.215,.219,.79,.011,.138,suitRacks);
    box(rackWear,x-.327,.223,.474,.19,.014,.025,suitRacks);
    box(rackWear,x+.211,.225,.504,.13,.016,.014,suitRacks);
    box(amber,x,1.322,.135,.247,.055,.03,suitRacks);
    box(dark,x,1.258,.152,.079,.072,.052,suitRacks);
    const number=worldSign(suitRacks,'EVA  0'+(i+1),x,2.064,.548,.64,.112,{
      background:'#24282b',border:'#5e6564',color:'#cdc0a1',font:'700 118px monospace'
    });
    number.name='Empty EVA rack '+(i+1);
  }
  const papers=new THREE.MeshStandardMaterial({color:0xc6b58f,side:THREE.DoubleSide});
  for(const [x,z,ang] of [[-2.4,0.9,.6],[-1.85,.6,1.5],[-.44,-.39,.2],[1.8,-.83,.9],[.39,1.26,2.5]]){
    box(papers,X+x,Y+0.017,Z+z,0.24,0.016,0.32).rotation.y=ang;
  }
  function chair(x,z,ry,tip){
    const chair=new THREE.Group();group.add(chair);chair.position.set(x,Y+(tip?0.31:0),z);chair.rotation.set(tip,ry,0,'YXZ');
    box(cloth,0,0.43,0,0.48,0.107,0.47,chair);
    box(cloth,0,0.73,0.205,0.46,0.54,0.11,chair);
    for(const xx of [-0.19,0.19])for(const zz of [-0.17,0.17])box(steel,xx,0.205,zz,0.047,0.41,0.047,chair);
  }
  chair(X-2.02,Z+.92,.68,1.26);chair(X+1.1,Z-0.78,2.32,1.63);chair(X+.68,Z+1.14,-.43,1.25);
  box(dark,X+2.29,Y+0.12,Z-1.24,0.63,0.23,0.37).rotation.y=-0.57;
  const light=new THREE.PointLight(0xffdeb1,34,8,1.7);light.position.set(X,Y+2.63,Z);group.add(light);
  const floorLamp=new THREE.PointLight(0xffcc85,9,4.1,1.6);floorLamp.position.set(X+1.55,Y+1.14,Z+1.45);group.add(floorLamp);

  const badgePosition={x:bottom-2.65,z:stairsZ+2.53};
  box(steel,badgePosition.x,0.37,badgePosition.z,0.76,0.73,0.92).rotation.y=0.32;
  box(silver,badgePosition.x,0.76,badgePosition.z,0.73,0.055,0.87).rotation.y=0.32;
  const badge=box(amber,badgePosition.x,0.823,badgePosition.z,0.33,0.043,0.22);
  badge.rotation.y=0.45;
  const badgeLabel=sign('BAY ACCESS',badgePosition.x,0.85,badgePosition.z,0.29,0.18);
  badgeLabel.rotation.set(-Math.PI/2,0,0.45);
  const badgeTarget=hit('badge',badgePosition.x,0.85,badgePosition.z,0.48,0.19,0.41);
  const holdLever=box(amber,lobby.x+lobby.w/2+.23,1.37,lobby.z+.39,.22,.47,.24);
  box(dark,holdLever.position.x,1.65,holdLever.position.z,.37,.69,.15);
  box(cyan,holdLever.position.x,1.76,lobby.z+.49,.16,.049,.045);
  sign(['MANUAL HOLD','LOBBY DOOR'],lobby.x+lobby.w/2+.82,1.76,lobby.z+.50,.83,.35);
  hit('holdDoor',holdLever.position.x,1.37,lobby.z+.57,.58,.64,.19);

  const parked={x:lobby.x+4.1,z:lobby.z+3.78};
  const robot=new THREE.Group();robot.name='Milo maintenance robot';group.add(robot);
  robot.position.set(parked.x,0,parked.z);
  const robotOrange=mat(0xc7603b),robotShell=mat(0x444654),robotEye=new THREE.MeshBasicMaterial({color:0x223333});
  function pod(geo,paint,x,y,z){const mesh=new THREE.Mesh(geo,paint);mesh.position.set(x,y,z);robot.add(mesh);return mesh}
  pod(new THREE.CylinderGeometry(.23,.42,.37,6),robotShell,0,.41,0);
  pod(new THREE.SphereGeometry(.38,18,12),robotOrange,0,.66,0).scale.set(1,.86,1.07);
  pod(new THREE.SphereGeometry(.29,18,12),robotShell,0,.89,.13).scale.set(1,.58,.98);
  for(const side of [-1,1]){
    pod(new THREE.CapsuleGeometry(.15,.41,4,9),dark,side*.38,.20,0).rotation.x=Math.PI/2;
    pod(new THREE.CylinderGeometry(.13,.13,.08,12),silver,side*.52,.19,.14).rotation.z=Math.PI/2;
  }
  pod(new THREE.SphereGeometry(.079,12,8),robotEye,-.08,.92,.39);
  pod(new THREE.SphereGeometry(.042,10,6),robotEye,.103,.89,.377);
  const mast=pod(new THREE.CylinderGeometry(.015,.027,.25,9),silver,.14,1.07,-.13);mast.rotation.z=-.26;
  pod(new THREE.SphereGeometry(.037,9,7),robotEye,.17,1.19,-.13);
  const botLamp=new THREE.PointLight(0x85ffd0,0,2.7,2);
  botLamp.position.set(0,.96,.46);robot.add(botLamp);
  const brace=box(steel,.34,.60,.13,.1,.59,.12,robot);brace.rotation.z=.74;
  const robotTarget=hit('recruitRobot',parked.x,.63,parked.z,.98,1.22,.83);
  const actionPoint=new THREE.Vector3();
  let powered=false,through=false,parkingAtDoor=false;
  const lobbyTrail=[];
  function rollTo(x,z,dt,speed,stop=.04){
    const dx=x-robot.position.x,dz=z-robot.position.z,dist=Math.hypot(dx,dz);
    if(dist<=stop)return true;
    const travel=Math.min(dist-stop,speed*dt);
    if(travel>0){
      robot.position.x+=dx/dist*travel;robot.position.z+=dz/dist*travel;
      robot.rotation.y=Math.atan2(dx,dz);
    }
    return dist-travel<=stop+.001;
  }
  function updateGate(gate,recruited,solo,dt,lobbyPlayer){
    robotTarget.visible=solo&&!recruited;
    parkingAtDoor||=powered&&(recruited||!!gate.holder||gate.sealed);
    let ready=false;
    if(parkingAtDoor&&!through){
      const atSill=rollTo(lobby.x+.81,gate.sealed?lobby.z-1.27:lobby.z+.61,dt,gate.sealed?4.5:3.4);
      through=gate.sealed&&atSill;
      ready=atSill&&!gate.sealed;
    }
    if(through&&lobbyPlayer){
      const x=clamp(lobbyPlayer.x,-19.7,19.7),z=clamp(lobbyPlayer.z,.75,lobby.z-1.1);
      const last=lobbyTrail.at(-1);
      if(!last||Math.hypot(last.x-x,last.z-z)>.64){
        lobbyTrail.push({x,z});
        if(lobbyTrail.length>30)lobbyTrail.shift();
      }
      const next=lobbyTrail[0];
      if(rollTo(next.x,next.z,dt,4.1,lobbyTrail.length>2?.12:1.55)&&lobbyTrail.length>1)lobbyTrail.shift();
    }
    if(gate.holder==='robot')robot.rotation.y=.62;
    brace.rotation.z=gate.holder==='robot'?-1.12:.74;
    holdLever.rotation.x=gate.holder?-.53:0;
    return ready;
  }
  let unlocked=false,towerLevel=false,climbing=false,label='',pressureLabel='',suitLabel='';
  function groundAt(x,z){
    if(towerLevel)return Y;
    if(!climbing||Math.abs(z-stairsZ)>stairsWidth/2||x>=bottom)return 0;
    return Y*clamp((bottom-x)/(bottom-top),0,1);
  }
  function collide(b){
    const inWidth=Math.abs(b.z-stairsZ)<stairsWidth/2-0.23;
    if(!towerLevel&&unlocked&&inWidth&&b.x<doorX-.1&&b.y>Y-.38)towerLevel=true;
    if(towerLevel&&inWidth&&b.x>doorX+.17){towerLevel=false;climbing=true}
    if(towerLevel){
      const besideRacks=Math.abs(b.z-(Z+.05))<1.82;
      b.x=clamp(b.x,leftWall+(besideRacks?.87:.27),inWidth?doorX+.35:doorX-.27);
      b.z=clamp(b.z,back+1.19,front-.27);
      return;
    }
    if(!climbing&&inWidth&&b.x>=bottom-.45&&b.x<bottom)climbing=true;
    if(!climbing)return;
    if(b.x>=bottom){climbing=false;return}
    b.x=Math.max(b.x,unlocked?doorX-.16:doorX+.27);
    b.z=clamp(b.z,stairsZ-stairsWidth/2+.24,stairsZ+stairsWidth/2-.24);
  }
  return {
    aim(ray,eye){
      for(const target of targets)target.updateWorldMatrix(true,false);
      const hit=ray.intersectObjects(targets.filter(mesh=>mesh.visible),false)[0];
      if(['override','pressurize','towerSuit','powerBots'].includes(hit?.object.userData.action)&&!towerLevel)return null;
      return hit&&hit.point.distanceTo(eye)<2.5?hit.object.userData.action:null;
    },
    inReach(action,{x,y,z}){
      const target=targets.find(mesh=>mesh.visible&&mesh.userData.action===action);
      if(!target)return false;
      target.getWorldPosition(actionPoint);
      return Math.hypot(x-actionPoint.x,y+1.64-actionPoint.y,z-actionPoint.z)<2.8;
    },
    updateGate,
    powerBot(){
      if(powered)return;
      powered=true;robotEye.color.setHex(0x90f5df);botLamp.intensity=7;
      bots.setLabel(['SERVICE BOTS','ONE SERVICE BOT ONLINE']);botTarget.visible=false;
    },
    collect(){badge.visible=badgeLabel.visible=badgeTarget.visible=false},
    unlock(){if(unlocked)return;unlocked=true;leaf.visible=false;reader.material.color.setHex(0x80e3ae);entrySign.setLabel(['BAY CONTROL','ACCESS GRANTED']);targets.find(mesh=>mesh.userData.action==='towerDoor').visible=false},
    groundAt,collide,ceilingAt:x=>towerLevel&&x<doorX+.1?Y+2.86:Infinity,
    resetWalker(){towerLevel=climbing=false},
    update(gate,pressure=0,suited=false){
      const text=gate.sealed?'TRANSFER COMPLETE':gate.holder?'DOOR HELD OPEN':gate.seconds>0?'RELEASED  /  '+Math.ceil(gate.seconds)+'s':pressure===1?lobbyReleaseSeconds+'-SECOND RELEASE':'PRESSURE INTERLOCK';
      if(text!==label){label=text;screen.setLabel(['LOBBY ACCESS',text])}
      const atm=hangarAtmosphere(pressure);
      const status=pressure===0?'VACUUM / PRESSURIZE':atm.status+' / '+Math.round(pressure*100)+'%';
      if(status!==pressureLabel){
        pressureLabel=status;atmosphere.setLabel([atm.pressure+'  /  '+atm.oxygen,status]);
        pressureTarget.visible=pressure<1;
        fascia.setLabel(['03  /  BAY CONTROL',atm.status]);
      }
      const suit=pressure<1?'PRESSURE INTERLOCK':suited?'STOW SPACESUIT':'SUIT STOWED';
      if(suit!==suitLabel){suitLabel=suit;suitLocker.setLabel(['EVA SUIT LOCKER',suit])}
      suitTarget.visible=suited;
    }
  };
}
