import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {hangarAtmosphere,hangarFuel} from './hangar-systems.js';

const X=11.15,Z=18.65,Y=6.15,WIDTH=6.4,DEPTH=5.55;
const doorZ=Z+DEPTH/2,top=doorZ+0.32,bottom=top+13.28,stairsX=X+1.72,stairsWidth=2.16;
const clamp=THREE.MathUtils.clamp;
const cube=new THREE.BoxGeometry();

export function buildHangarControl(parent){
  const group=new THREE.Group();group.name='Hangar control tower';parent.add(group);
  const mat=color=>new THREE.MeshStandardMaterial({color,roughness:0.72,metalness:0.24});
  const steel=mat(0x556674),dark=mat(0x26343d),silver=mat(0x81888b),amber=mat(0xcaa147),cloth=mat(0x3a5760);
  const lit=new THREE.MeshBasicMaterial({color:0xe4d2a7});
  const cyan=new THREE.MeshBasicMaterial({color:0x8ddff2});
  const glass=new THREE.MeshStandardMaterial({color:0x8ea8bc,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false});
  const targets=[];
  function box(material,x,y,z,w,h,d,container=group){
    const mesh=new THREE.Mesh(cube,material);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);container.add(mesh);return mesh;
  }
  function hit(id,x,y,z,w,h,d){
    const mesh=box(new THREE.MeshBasicMaterial({visible:false}),x,y,z,w,h,d);
    mesh.userData.action=id;targets.push(mesh);return mesh;
  }
  function sign(lines,x,y,z,w,h,down=false){
    const mesh=worldSign(group,lines,x,y,z,w,h,{background:'#15262c',border:'#72858b',color:'#e5e4c9',
      font:'700 60px monospace',subFont:'600 38px monospace'});
    if(down)mesh.rotation.y=Math.PI;
    return mesh;
  }
  box(steel,X,Y-0.12,Z,WIDTH,0.24,DEPTH);
  box(dark,X,Y-.42,Z,WIDTH+.68,.45,DEPTH+.56);
  box(dark,X,Y+2.97,Z,WIDTH+0.22,0.22,DEPTH+0.25);
  box(steel,X+5.5,Y-.27,Z,8.4,.51,4.18);
  for(const z of [Z-1.65,Z+1.65]){
    box(steel,17.2,Y-1.1,z,7.45,.29,.28).rotation.z=.25;
    box(dark,20.49,Y-1.55,z,.62,4.7,.63);
    box(cyan,X+4.46,Y-.37,z+.158,6.58,.06,.042);
  }
  box(cyan,X,Y-.37,doorZ+.24,WIDTH-.45,.075,.045);
  const fascia=sign(['03  /  BAY CONTROL','ATMOSPHERE & DOCKING'],X,Y-.84,doorZ+.30,4.24,.64);
  fascia.name='Bay Control cockpit-facing sign';
  const towerId=sign('BAY CONTROL',X-1.65,Y+1.04,doorZ+.27,2.51,.35);
  towerId.name='Bay Control window identifier';
  for(const x of [X-WIDTH/2+0.18,X+WIDTH/2-0.18]){
    for(const z of [Z-DEPTH/2+0.26,Z+DEPTH/2-0.26])box(steel,x,Y/2,z,0.24,Y,0.25);
    box(steel,x,Y+0.52,Z,0.16,1.04,DEPTH);
    box(glass,x,Y+1.9,Z,0.04,1.67,DEPTH-0.1);
    for(const z of [Z-2.72,Z,Z+2.72])box(dark,x,Y+1.96,z,0.19,1.9,0.14);
    box(steel,x,Y+2.83,Z,0.19,0.2,DEPTH);
  }
  const back=Z-DEPTH/2;
  box(steel,X,Y+0.52,back,WIDTH,1.04,0.16);
  box(glass,X,Y+1.88,back,WIDTH,1.67,0.044);
  for(const x of [X-3.1,X-1.03,X+1.03,X+3.1])box(dark,x,Y+1.91,back,0.14,1.89,0.14);
  const doorLeft=stairsX-0.82,doorRight=stairsX+0.82;
  for(const [left,right] of [[X-WIDTH/2,doorLeft],[doorRight,X+WIDTH/2]]){
    const width=right-left;if(width<=0)continue;
    const x=(left+right)/2;
    box(steel,x,Y+0.54,doorZ,width,1.08,0.15);
    box(glass,x,Y+1.87,doorZ,width,1.64,0.04);
    box(dark,x,Y+2.72,doorZ,width,0.24,0.18);
  }
  for(const x of [doorLeft,doorRight])box(dark,x,Y+1.415,doorZ,0.11,2.83,0.23);
  const leaf=new THREE.Group();group.add(leaf);
  box(steel,stairsX,Y+0.67,doorZ,1.60,1.33,0.14,leaf);
  box(dark,stairsX,Y+2.38,doorZ,1.60,0.49,0.14,leaf);
  for(const side of [-1,1])box(steel,stairsX+side*0.65,Y+1.72,doorZ,0.29,0.78,0.14,leaf);
  box(glass,stairsX,Y+1.73,doorZ,1.01,0.79,0.041,leaf);
  box(silver,stairsX+0.57,Y+1.08,doorZ+0.085,0.17,0.052,0.053,leaf);
  const reader=box(new THREE.MeshBasicMaterial({color:0xde5d47}),doorRight+0.17,Y+1.39,doorZ+0.148,0.098,0.104,0.031);
  const entrySign=sign(['BAY CONTROL','BADGE REQUIRED'],stairsX,Y+2.81,doorZ+0.134,1.60,0.4);
  hit('towerDoor',stairsX,Y+1.33,doorZ+0.14,1.61,2.43,0.05);
  box(lit,X,Y+2.82,Z,3.02,0.035,0.2);
  const landingLamp=new THREE.PointLight(0xb9daf2,28,6.3,1.65);
  landingLamp.position.set(stairsX+0.25,Y+2.57,doorZ+1.75);group.add(landingLamp);

  box(steel,stairsX,Y-0.12,top-0.02,stairsWidth,0.24,0.7);
  const steps=39;
  for(let i=0;i<steps;i++){
    const z=bottom-(i+0.5)*(bottom-top)/steps,y=Y*(i+1)/steps;
    box(dark,stairsX,y-0.079,z,stairsWidth,0.155,(bottom-top)/steps+0.035);
    box(amber,stairsX,y+0.008,z+0.136,stairsWidth-0.06,0.017,0.073);
  }
  for(const side of [-1,1]){
    const x=stairsX+side*stairsWidth/2;
    const rail=box(steel,x,Y/2+0.87,(top+bottom)/2,0.071,0.076,Math.hypot(bottom-top,Y));
    rail.rotation.x=Math.atan2(Y,bottom-top);
    for(let i=0;i<=4;i++){
      const z=bottom-(bottom-top)*i/4;
      box(steel,x,Y*i/4+0.44,z,0.079,0.88,0.079);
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
  const directory=hangarFuel.map(({bay,stock,access})=>bay+'   '+stock.padEnd(7)+'  '+access);
  const fuelBoard=worldSign(group,[],X,Y+2.34,back+.36,5.56,.98,{
    background:'#102027',border:'#5a7885',color:'#d5e6e4',font:'700 39px monospace',subFont:'500 25px monospace',
    linePositions:[38,83,115,147,179,211]
  });
  fuelBoard.setLabel(['FUEL DEPOTS  /  HANGAR 03 EMPTY',...directory]);
  fuelBoard.name='Bay Control fuel directory';
  box(cyan,X,Y+.94,back+1.04,5.67,.033,.023);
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
  chair(X-1.62,Z+0.22,.68,1.26);chair(X+1.1,Z-0.78,2.32,1.63);chair(X+1.87,Z+0.88,-.43,1.25);
  box(dark,X+2.29,Y+0.12,Z-1.24,0.63,0.23,0.37).rotation.y=-0.57;
  const light=new THREE.PointLight(0xffdeb1,34,8,1.7);light.position.set(X,Y+2.63,Z);group.add(light);
  const floorLamp=new THREE.PointLight(0xffcc85,9,4.1,1.6);floorLamp.position.set(X+1.55,Y+1.14,Z+1.45);group.add(floorLamp);

  const badgePosition={x:stairsX-2.06,z:bottom-0.73};
  box(steel,badgePosition.x,0.37,badgePosition.z,0.76,0.73,0.92).rotation.y=0.32;
  box(silver,badgePosition.x,0.76,badgePosition.z,0.73,0.055,0.87).rotation.y=0.32;
  const badge=box(amber,badgePosition.x,0.823,badgePosition.z,0.33,0.043,0.22);
  badge.rotation.y=0.45;
  const badgeLabel=sign('BAY ACCESS',badgePosition.x,0.85,badgePosition.z,0.29,0.18);
  badgeLabel.rotation.set(-Math.PI/2,0,0.45);
  const badgeTarget=hit('badge',badgePosition.x,0.85,badgePosition.z,0.48,0.19,0.41);
  let unlocked=false,towerLevel=false,climbing=false,label='',pressureLabel='',suitLabel='';
  function groundAt(x,z){
    if(towerLevel)return Y;
    if(!climbing||Math.abs(x-stairsX)>stairsWidth/2||z<doorZ||z>=bottom)return 0;
    return Y*clamp((bottom-z)/(bottom-top),0,1);
  }
  function collide(b){
    const inWidth=Math.abs(b.x-stairsX)<stairsWidth/2-0.23;
    if(!towerLevel&&unlocked&&inWidth&&b.z<doorZ-0.1&&b.y>Y-0.38)towerLevel=true;
    if(towerLevel&&inWidth&&b.z>doorZ+0.17){towerLevel=false;climbing=true}
    if(towerLevel){
      b.x=clamp(b.x,X-WIDTH/2+0.27,X+WIDTH/2-0.27);
      b.z=clamp(b.z,back+1.19,inWidth?doorZ+0.35:doorZ-0.27);
      b.y=Y;b.vy=0;return;
    }
    if(!climbing&&inWidth&&b.z>=bottom-0.45&&b.z<bottom)climbing=true;
    if(!climbing)return;
    if(b.z>=bottom){climbing=false;b.y=0;b.vy=0;return}
    b.z=Math.max(b.z,unlocked?doorZ-0.16:doorZ+0.27);
    b.x=clamp(b.x,stairsX-stairsWidth/2+0.24,stairsX+stairsWidth/2-0.24);
    b.y=b.z<doorZ?Y:groundAt(b.x,b.z);b.vy=0;
  }
  return {
    aim(ray){
      for(const target of targets)target.updateWorldMatrix(true,false);
      const hit=ray.intersectObjects(targets.filter(mesh=>mesh.visible),false)[0];
      if(['override','pressurize','towerSuit'].includes(hit?.object.userData.action)&&!towerLevel)return null;
      return hit?.distance<2.5?hit.object.userData.action:null;
    },
    collect(){badge.visible=badgeLabel.visible=badgeTarget.visible=false},
    unlock(){unlocked=true;leaf.visible=false;reader.material.color.setHex(0x80e3ae);entrySign.setLabel(['BAY CONTROL','ACCESS GRANTED']);targets.find(mesh=>mesh.userData.action==='towerDoor').visible=false},
    groundAt,collide,resetWalker(){towerLevel=climbing=false},
    update(seconds,pressure=0,suited=false){
      const text=seconds>0?'UNLOCKED  /  '+Math.ceil(seconds)+'s':pressure===1?'30-SECOND OVERRIDE':'PRESSURE INTERLOCK';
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
