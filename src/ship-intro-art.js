import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {createJacket} from './jacket.js';
import {createShipTablet} from './ship-tablet.js';
import {createShipFamilyPhoto} from './ship-family-photo.js';
import {buildShipApproach} from './ship-approach.js';
import {SHIP_AIRLOCK} from './hangar.js';
import {breathableOxygen,cabinPressure,hangarAtmosphere,hangarFuel,stationDesignation} from './hangar-systems.js';

export const crewDoor={half:1.03};
export const hatch={z:6.94,half:2.08};
export const quartersX=-5;
export const galley={entry:-2.24,z:-6.52,half:0.87,minX:-5.58,minZ:-8.4,maxZ:-5.05};
export const cockpit={front:-14.1,entry:-8.4,half:4.33,computer:{x:-1.40,z:-13.25,halfWidth:1.34}};
export const seatPosition={x:.60,z:-10.28};
export const stationReply='Status: Offline';
export const fuelWarning='Launch aborted. Insufficient fuel. Refuel the ship before departure.';
export const oberaVoice='Transmission aborted. Target world is at superior conjunction. Stellar corona interference exceeds transceiver threshold.';
export const oberaError='ERR 408: SUPERIOR CONJUNCTION // LINE-OF-SIGHT OCCULTED BY PRIMARY. HIGH CORONAL RADIO NOISE. QUEUE MESSAGE FOR RELAY OR AWAIT CLEARANCE?';

const metal=(color,roughness=0.65)=>new THREE.MeshStandardMaterial({color,roughness,metalness:0.23});
const emit=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
const cube=new THREE.BoxGeometry();
export function shipBox(parent,mat,x,y,z,w,h,d){
  const mesh=new THREE.Mesh(cube,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}

function display(parent,x,y,z,w,h,width=960,height=540){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  mesh.position.set(x,y,z);parent.add(mesh);
  const ctx=canvas.getContext('2d');
  function text(value,x,y,size,color='#c7d7d8',weight=400){
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px monospace';ctx.fillText(value,x,y);
  }
  function wrap(value,x,y,size,max,color,lineHeight=size*1.28){
    let row='';
    for(const word of value.split(' ')){
      const next=row?row+' '+word:word;
      ctx.font='400 '+size+'px monospace';
      if(row&&ctx.measureText(next).width>max){text(row,x,y,size,color);y+=lineHeight;row=word}
      else row=next;
    }
    if(row)text(row,x,y,size,color);
    return y;
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  return {mesh,changed(){texture.needsUpdate=true},text,wrap,rect,width,height};
}

const screenStyle={background:'#162329',border:'#69818a',color:'#dbe8df',font:'700 64px monospace',subFont:'600 36px monospace'};
const freezerCargo={temperature:'−196 °C',rackIds:['A','B','C'],slotsPerRack:4};
const stationRows=[
  ['log','Flight log'],['scope','Aim telescope'],['window','Transfer to windows'],
  ['hail','Hail station'],['obera','Hail Obera'],['cargo','Quantum Freezer cargo'],
  ['atmosphere','Atmosphere sensors'],['fuel','Hangar fuel report'],['launch','Launch ship']
];
const rowTop=102,rowStep=46,rowHeight=41;

export function buildIntroArt(scene,orbits){
  const box=shipBox;
  const plate=metal(0x4b6068),edge=metal(0x252f37),trim=metal(0x76868a),
    deck=metal(0x343e43),black=metal(0x151f27),cloth=metal(0x293c47,0.95);
  const teal=emit(0x7dc4ca),amber=emit(0xffb46a),ice=emit(0xc2e9ff),red=emit(0xff654f);
  const viewport=new THREE.MeshBasicMaterial({color:0x89c9d9,transparent:true,opacity:0.045,depthWrite:false,side:THREE.DoubleSide});
  const skin=new THREE.Group();scene.add(skin);
  const visibleSpace=buildShipApproach(scene,box,metal,orbits);
  const wall=(x,y,z,w,h,d)=>box(skin,plate,x,y,z,w,h,d);
  const line=(x,y,z,w,h,d,mat=teal)=>box(skin,mat,x,y,z,w,h,d);
  function lamp(color,strength,x,y,z,range){
    const light=new THREE.PointLight(color,strength,range,1.8);light.position.set(x,y,z);skin.add(light);
  }
  function sign(value,x,y,z,w,h,rotation=0){
    const label=worldSign(skin,value,x,y,z,w,h,screenStyle);label.rotation.y=rotation;return label;
  }
  function proxy(id,x,y,z,w,h,d){
    const mesh=box(skin,new THREE.MeshBasicMaterial({visible:false}),x,y,z,w,h,d);mesh.userData.action=id;return mesh;
  }

  const quarters=new THREE.Group();quarters.position.x=quartersX;skin.add(quarters);
  // Crew quarters. The window shares the bunk room wall opening, mirror and sink.
  box(quarters,viewport,-2.91,1.78,3.18,0.015,1.42,2.79);
  for(const y of [1.08,2.51]){
    box(quarters,edge,-2.77,y,3.18,0.21,0.14,2.94);
    box(quarters,amber,-2.65,y+0.058,3.18,0.035,0.027,2.72);
  }
  for(const z of [1.78,4.6])box(quarters,edge,-2.77,1.8,z,0.22,1.43,0.12);
  const bedAlarm=box(quarters,red,-2.8,2.62,4.1,0.08,0.09,0.61);
  const bedLight=new THREE.PointLight(0xff4936,2,3.5,2);
  bedLight.position.set(-2.44,2.5,4.08);quarters.add(bedLight);

  const hung=createJacket(quarters,-2.63,1.55,0.95,Math.PI/2,1.36);
  box(quarters,edge,-2.74,2.27,0.95,0.19,0.12,0.31);
  box(quarters,trim,-2.6,2.14,0.95,0.07,0.24,0.065);
  for(const side of [-1,1])box(quarters,trim,-2.60,2.035,0.95+side*0.137,0.049,0.045,0.32).rotation.x=side*0.31;
  const jacketTarget=proxy('jacket',-2.57,1.54,0.95,0.32,1.09,1.25);quarters.add(jacketTarget);
  const quartersTarget=proxy('quarters',0,1.28,0.13,1.97,2.43,0.064);quarters.add(quartersTarget);
  function syncJacket(name,color,look,wearing){
    hung.update(name,color,look);
    hung.group.visible=jacketTarget.visible=!wearing;
  }

  box(quarters,edge,2.27,0.89,1.57,1.09,0.115,1.36);
  box(quarters,metal(0x906848),2.27,0.955,1.57,1.12,0.045,1.38);
  for(const z of [1.02,2.11])box(quarters,trim,2.49,0.42,z,0.45,0.84,0.09);
  const tablet=createShipTablet(quarters,display,box,metal);
  const familyPhoto=createShipFamilyPhoto(skin,box,metal);

  // Main passage. Openings are built into the bulkheads around the hatch and freezer glass.
  wall(0,-0.101,-4.2,4.48,0.2,8.52);wall(0,2.91,-4.2,4.52,0.18,8.54);
  box(skin,deck,0,0.012,-4.2,2.45,0.029,8.28);
  for(const side of [-1,1]){
    line(side*1.25,0.031,-4.2,0.04,0.022,8.2,amber);
    if(side===1)box(skin,edge,side*2.12,0.1,-4.2,0.195,0.205,8.54);
    for(const z of [-0.6,-2.25,-5.35,-7.35]){
      if(side===1&&z===-5.35)continue;
      if(side===-1&&z===-7.35)continue;
      box(skin,edge,side*2.08,1.45,z,0.25,2.91,0.16);
      line(side*2.05,2.56,z,0.018,0.38,0.083,ice);
    }
  }
  wall(-2.24,1.43,-3.99,0.18,2.86,2.27);
  wall(-2.24,1.43,-5.135,0.18,2.86,1.03);
  wall(-2.24,1.43,-7.895,0.18,2.86,1.01);

  wall(2.24,1.43,-1.83,0.18,2.86,3.66);
  wall(2.24,1.43,-7.08,0.18,2.86,2.64);
  // The aft corridor and transverse passage wrap around the relocated crew cabin.
  wall(-3.67,-0.10,-1.43,2.98,0.2,2.93);
  wall(-3.67,2.91,-1.43,2.98,0.18,2.93);
  wall(-5,-0.1,-1.32,5.96,0.2,2.73);
  wall(-5,2.91,-1.32,5.96,0.18,2.73);
  wall(-5,1.42,-2.69,5.97,2.86,0.15);
  wall(-7.94,1.42,-1.35,0.15,2.87,2.77);
  wall(0,-0.1,4.16,4.53,0.2,8.4);
  wall(0,2.92,4.16,4.54,0.18,8.4);
  for(const x of [-2.24,2.24]){
    wall(x,1.44,4.14,0.16,2.89,8.43);
    box(skin,edge,x,1.45,hatch.z,0.24,2.88,0.28);
    line(x*.94,0.105,4.14,0.064,0.066,8.15,amber);
  }
  for(const z of [0.8,3.1,5.45,7.68]){
    line(0,2.78,z,2.1,0.052,0.12,ice);lamp(0xc9e3ef,12,0,2.57,z,4.5);
  }
  const suitBay=new THREE.Group();suitBay.position.set(-1.94,0,3.02);suitBay.rotation.y=Math.PI/2;skin.add(suitBay);
  box(suitBay,edge,0,1.31,-.13,1.28,2.44,.26);
  box(suitBay,black,0,1.27,.014,1.09,2.16,.056);
  box(suitBay,trim,0,.23,.13,1.19,.16,.39);
  const suit=new THREE.Group();suitBay.add(suit);
  const fabric=metal(0xb5bec2,.84),joint=metal(0x454f53,.89),visor=metal(0x213944,.2);
  function suitPart(material,x,y,z,a,b,c){
    const part=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),material);
    part.position.set(x,y,z);part.scale.set(a,b,c);suit.add(part);return part;
  }
  suitPart(fabric,0,1.37,.14,.29,.35,.16);
  suitPart(fabric,0,1.87,.17,.232,.245,.218);
  suitPart(visor,0,1.89,.322,.193,.132,.092);
  box(suit,edge,0,1.43,.313,.23,.19,.064);
  box(suit,teal,0,1.47,.349,.105,.024,.014);
  for(const side of [-1,1]){
    suitPart(fabric,side*.32,1.36,.15,.102,.24,.104);
    suitPart(joint,side*.37,1.09,.2,.095,.126,.099).userData.stride=-side*.13;
    suitPart(fabric,side*.138,.81,.12,.126,.265,.119).userData.stride=side*.14;
    box(suit,joint,side*.14,.47,.173,.218,.197,.311).userData.stride=side*.24;
    box(suit,amber,side*.30,1.46,.245,.095,.034,.016);
    box(suit,joint,side*.115,1.11,.269,.145,.126,.066);
    for(let i=0;i<3;i++)box(suit,joint,side*.32,1.25+i*.028,.237,.092,.012,.054);
  }
  const solarCell=new THREE.MeshStandardMaterial({color:0x143044,roughness:.32,metalness:.62,emissive:0x114861,emissiveIntensity:.45});
  const pack=new THREE.Group();suit.add(pack);
  box(pack,joint,0,1.38,-.08,.36,.46,.2);
  box(pack,edge,0,1.4,-.19,.3,.34,.06);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(.4,.018,.24),solarCell);
  panel.position.set(0,1.66,-.02);panel.rotation.x=-.42;pack.add(panel);
  for(let i=-1;i<=1;i++){
    const line=new THREE.Mesh(new THREE.BoxGeometry(.36,.008,.008),emit(0xe2b15a));
    line.position.set(0,.012,i*.06);panel.add(line);
  }
  for(const x of [-.09,.09]){
    const nozzle=new THREE.Mesh(new THREE.CylinderGeometry(.028,.046,.11,8),edge);
    nozzle.position.set(x,1.1,-.08);pack.add(nozzle);
    const flame=new THREE.Mesh(new THREE.ConeGeometry(.05,.28,7),emit(0xff9a3a));
    flame.name='jet-flame';flame.visible=false;flame.rotation.x=Math.PI;flame.position.set(x,.9,-.08);pack.add(flame);
  }
  suit.position.z=.18;
  const suitSign=sign(['EVA SUIT','STOWED'], -1.72,2.43,3.02,1.1,.32,Math.PI/2);
  const suitTarget=proxy('suit',-1.55,1.36,3.02,.18,2,1.16);

  const tankBay=new THREE.Group();tankBay.position.set(1.93,0,3.18);tankBay.rotation.y=-Math.PI/2;skin.add(tankBay);
  box(tankBay,edge,0,1.15,-.12,1.36,1.96,.22);
  box(tankBay,black,0,1.12,.015,1.22,1.61,.055);
  box(tankBay,trim,0,.46,.15,1.29,.13,.36);
  const tankMat=metal(0x8eb9c2,.49);
  for(const x of [-.37,0,.37]){
    const tank=new THREE.Mesh(new THREE.CapsuleGeometry(.124,.68,7,14),tankMat);
    tank.position.set(x,1.02,.175);tankBay.add(tank);
    const collar=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.081,14),edge);
    collar.position.set(x,1.17,.176);tankBay.add(collar);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.039,.056,.085,10),trim);
    stem.position.set(x,1.49,.185);tankBay.add(stem);
    box(tankBay,amber,x,1.54,.19,.08,.074,.08);
    box(tankBay,teal,x,1.08,.306,.061,.023,.016);
  }
  sign(['OXYGEN TANKS','160 BAR / READY'],1.69,2.23,3.18,1.23,.36,-Math.PI/2);
  const oxygenTarget=proxy('oxygen',1.58,1.19,3.18,.16,1.58,1.25);
  function createEvaModel(){
    const model=new THREE.Group(),outfit=suit.clone();outfit.visible=true;outfit.position.set(0,-.37,0);model.add(outfit);
    model.name='Player EVA suit';
    const tankGeometry=new THREE.CapsuleGeometry(.07,.28,6,12);
    for(const x of [-.2,.2]){
      const tank=new THREE.Mesh(tankGeometry,tankMat);
      tank.position.set(x,1.58,-.12);outfit.add(tank);
    }
    box(outfit,teal,0,1.72,-.16,.16,.02,.02);
    const gait=outfit.children.filter(part=>part.userData.stride).map(part=>[part,part.position.z]);
    model.traverse(object=>{object.userData.cam=true});
    return {model,dispose:()=>tankGeometry.dispose(),pose(body,yaw,burn){
      model.position.set(body.x,body.y,body.z);model.rotation.y=Math.PI-yaw;
      const move=Math.min(1,Math.hypot(body.vx,body.vz));
      const stride=Math.sin(body.bob*2)*move;
      outfit.position.y=-.37+Math.abs(stride)*.032-(body.crouchBlend||0)*.26;
      for(const [part,z] of gait)part.position.z=z+stride*part.userData.stride;
      const flicker=burn?0.75+Math.sin((body.bob||0)*48)*.25:1;
      model.traverse(part=>{if(part.name==='jet-flame'){part.visible=!!burn;part.scale.set(1,flicker,1)}});
    }};
  }
  lamp(0xffd9a9,13,-4.95,2.52,-1.22,4.3);
  const airlock=new THREE.Group();skin.add(airlock);
  for(const side of [-1,1]){
    const panel=new THREE.Group();airlock.add(panel);
    box(panel,edge,side*1.05,1.34,hatch.z,2.11,2.67,0.2);
    box(panel,trim,side*1.05,1.36,hatch.z-.118,1.91,2.4,0.064);
    for(const y of [0.47,1.98])box(panel,edge,side*1.05,y,hatch.z-.16,1.87,0.08,0.04);
    line(side*2.16,2.045,hatch.z-0.18,0.065,0.67,0.06,amber);
  }
  wall(0,2.79,SHIP_AIRLOCK.z,4.44,0.34,0.27);
  line(0,2.70,hatch.z-.205,4.15,0.052,0.05,amber);
  const hatchStatus=sign(['AFT AIRLOCK','IN FLIGHT'],0,2.48,hatch.z-.2,2.39,0.33,Math.PI);
  let lastHatchLabel='IN FLIGHT';
  const hatchTarget=proxy('hatch',0,1.31,hatch.z-.18,4.08,2.43,0.06);
  const doorSign=sign('CREW QUARTERS',quartersX,2.61,-0.34,1.64,0.25,Math.PI);
  const freezerSign=sign(['QUANTUM FREEZER','TEMPERATURE  /  '+freezerCargo.temperature],2.08,2.5,-4.73,1.9,0.46,-Math.PI/2);
  doorSign.name='Crew quarters sign';freezerSign.name='Quantum Freezer sign';
  const freezerZ=-4.73;
  for(const z of [freezerZ-1.03,freezerZ+1.03])box(skin,edge,2.18,1.37,z,0.23,2.74,0.13);
  for(const y of [0.49,2.33])box(skin,edge,2.19,y,freezerZ,0.2,y<1?0.97:0.12,2.02);
  box(skin,viewport,2.17,1.64,freezerZ,0.02,1.28,1.95);
  wall(5,1.42,freezerZ,0.18,2.84,2.5);
  wall(3.61,-0.04,freezerZ,2.93,0.12,2.48);
  wall(3.61,2.79,freezerZ,2.93,0.13,2.48);
  for(const z of [freezerZ-1.24,freezerZ+1.24])wall(3.61,1.41,z,2.93,2.82,0.1);
  const coldMetal=metal(0x708b9b,.39),rackSteel=metal(0x4b606d,.41);
  const rackPositions=[[3.52,-5.17],[4.04,-4.59],[4.63,-4.04]];
  for(const [rack,[x,z]] of rackPositions.entries()){
    box(skin,black,x,1.27,z,0.58,2.42,0.73);
    for(const y of [0.3,2.18,2.34]){
      box(skin,trim,x-0.3,y,z,0.045,0.116,0.61);
      line(x-0.335,y,z+0.23,0.045,0.028,0.039,ice);
    }
    for(let slot=0;slot<freezerCargo.slotsPerRack;slot++){
      const y=.57+slot*.40;
      box(skin,rackSteel,x-.27,y-.15,z,.21,.044,.59);
      box(skin,coldMetal,x-.30,y,z,.20,.265,.50);
      box(skin,trim,x-.416,y-.011,z+.018,.04,.15,.4);
      for(const offset of [-.17,.17])box(skin,rackSteel,x-.438,y,z+offset,.035,.27,.076);
      line(x-.445,y+.064,z+.092,.019,.025,.05,teal);
    }
    for(const side of [-1,1])line(x-0.33,1.25,z+side*0.33,0.035,2.22,0.025,teal);
    sign('RACK '+freezerCargo.rackIds[rack],x-.34,2.03,z,.48,.14,-Math.PI/2);
  }
  for(const z of [-5.45,-4.02])line(3.58,2.61,z,2.3,0.068,0.11,ice);
  lamp(0x78d3ff,25,3.76,1.94,-4.68,4.3);
  const flakes=new Float32Array(126*3);
  const flakeGeometry=new THREE.BufferGeometry();
  flakeGeometry.setAttribute('position',new THREE.BufferAttribute(flakes,3));
  const frost=new THREE.Points(flakeGeometry,new THREE.PointsMaterial({color:0xc2edff,size:0.026,transparent:true,opacity:0.72,depthWrite:false}));
  frost.frustumCulled=false;skin.add(frost);
  for(const z of [-1.1,-4.1,-7.4]){
    line(0,2.78,z,1.44,0.045,0.17,ice);lamp(0xc1e3ff,10,0,2.55,z,4.3);
  }

  // The galley has a working aisle between the food-prep counter and the mess bench.
  const {minX,minZ,maxZ}=galley,gx=(minX+galley.entry)/2,gz=(minZ+maxZ)/2;
  wall(gx,-0.1,gz,3.43,0.2,maxZ-minZ);
  wall(gx,2.89,gz,3.43,0.19,maxZ-minZ);
  wall(minX,1.4,gz,0.16,2.81,maxZ-minZ);
  for(const z of [minZ,maxZ])wall(gx,1.42,z,3.48,2.84,0.15);
  box(skin,deck,gx,0.016,gz,3.05,0.031,2.89);
  for(const z of [galley.z-galley.half,galley.z+galley.half])box(skin,edge,-2.27,1.39,z,0.2,2.79,0.13);
  box(skin,edge,-2.23,2.69,galley.z,0.22,0.32,1.92);
  sign('GALLEY',-2.105,2.68,galley.z,1.34,0.25,Math.PI/2);
  line(gx,2.765,gz,0.12,0.048,2.13,ice);
  lamp(0xffd4a3,22,gx,2.47,gz,5);

  const cabinet=metal(0x457479),worktop=metal(0xb4a28b),appliance=metal(0x748992),counterX=-5.12;
  box(skin,cabinet,counterX,0.45,-7.17,0.73,0.9,2.16);
  box(skin,worktop,counterX,0.936,-7.17,0.82,0.071,2.24);
  for(const z of [-7.88,-7.18,-6.48]){
    box(skin,trim,-5.16,1.83,z,0.62,0.67,0.67);
    box(skin,cabinet,-4.83,1.83,z,0.042,0.61,0.61);
    box(skin,edge,-4.796,1.62,z,0.045,0.034,0.24);
    box(skin,edge,-4.733,0.69,z,0.049,0.039,0.27);
  }
  line(-4.86,1.46,-7.18,0.064,0.027,1.92,amber);
  box(skin,appliance,-5.13,1.11,-5.55,0.83,2.19,0.82);
  for(const [y,h] of [[0.74,1.38],[1.8,0.64]]){
    box(skin,trim,-4.685,y,-5.55,0.074,h,0.77);
    box(skin,edge,-4.615,y+0.09,-5.81,0.081,0.255,0.046);
  }
  line(-4.63,2.02,-5.53,0.024,0.044,0.105,teal);
  box(skin,edge,-5.09,0.978,-6.59,0.61,0.028,0.55);
  box(skin,appliance,-5.09,0.994,-6.59,0.5,0.019,0.45);
  box(skin,edge,-5.09,1.008,-6.59,0.39,0.012,0.34);
  box(skin,trim,-5.392,1.12,-6.59,0.042,0.252,0.043);
  box(skin,trim,-5.31,1.241,-6.59,0.2,0.044,0.043);
  box(skin,black,-5.1,0.984,-7.625,0.64,0.038,0.7);
  for(const z of [-7.85,-7.43]){
    const ring=new THREE.Mesh(new THREE.RingGeometry(0.092,0.115,22),new THREE.MeshBasicMaterial({color:0xc27751,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.set(-5.1,1.006,z);skin.add(ring);
  }
  const kettle=new THREE.Mesh(new THREE.CylinderGeometry(0.082,0.121,0.19,13),appliance);
  kettle.position.set(-5.11,1.12,-7.85);skin.add(kettle);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(0.093,0.017,6,14,Math.PI),edge);
  handle.position.set(-5.11,1.222,-7.85);skin.add(handle);
  box(skin,cabinet,-3.55,0.43,-8.09,1.53,0.42,0.47);
  box(skin,cloth,-3.55,0.67,-8.14,1.53,0.12,0.43);
  box(skin,cloth,-3.55,0.94,-8.267,1.53,0.435,0.17);
  box(skin,edge,-3.57,0.42,-7.57,0.13,0.81,0.17);
  box(skin,worktop,-3.57,0.88,-7.57,1.27,0.075,0.55);
  for(const [x,z] of [[-3.92,-7.57],[-3.22,-7.61]]){
    const dish=new THREE.Mesh(new THREE.CylinderGeometry(0.096,0.081,0.018,14),appliance);
    dish.position.set(x,0.927,z);skin.add(dish);
  }

  // Flight deck and panoramic glazing.
  const nose=cockpit.front,back=cockpit.entry,center=(nose+back)/2;
  wall(0,-0.1,center,8.8,0.2,back-nose+0.12);wall(0,3.15,center,8.82,0.19,back-nose+0.15);
  for(const side of [-1,1]){
    wall(side*4.39,1.53,center,0.18,3.06,back-nose+0.18);
    wall(side*3.32,1.54,back,2.29,3.08,0.2);
    box(skin,edge,side*4.21,0.18,center,0.33,0.36,back-nose);
    box(skin,edge,side*4.21,2.93,center,0.33,0.36,back-nose);
    for(const z of [-12.89,-11.5,-10.11,-8.89]){
      box(skin,trim,side*4.29,1.56,z,0.033,2.46,0.037);
      box(skin,edge,side*4.27,0.61,z+0.38,0.074,0.53,0.65);
      for(let i=0;i<4;i++)line(side*4.225,0.45+i*0.09,z+0.38,0.017,0.021,0.48,trim);
    }
  }
  wall(0,0.42,nose,8.8,0.84,0.24);wall(0,2.95,nose,8.8,0.4,0.24);
  for(const x of [-4.34,-2.47,0,2.47,4.34]){
    const pillar=box(skin,edge,x,1.8,nose+0.03,0.19,1.98,0.275);
    pillar.rotation.z=-x*0.033;
  }
  box(skin,viewport,0,1.79,nose-0.1,8.62,1.91,0.029);
  line(0,0.86,nose+0.15,8.65,0.035,0.055);
  line(0,2.75,nose+0.15,8.65,0.035,0.055);
  sign(['FLIGHT DECK','DOCKING CONTROLS'],0,2.58,back+0.11,1.95,0.45);
  for(const x of [-2.86,2.86]){
    line(x,3.035,center,0.11,0.035,3.8,ice);
    lamp(0x98c9e0,14,x,2.78,center,6);
    box(skin,deck,x,0.017,center,1.8,0.04,5.2);
  }
  // Rake the displays into the dash so the pilot sees the whole lower edge of the glass.
  function consoleMount(x,y,z,w,h){
    const mount=new THREE.Group();
    mount.position.set(x,y,z);mount.rotation.x=-1.04;skin.add(mount);
    box(mount,edge,0,0,-.071,w+.11,h+.09,.132);
    for(const side of [-1,1])box(mount,trim,side*(w/2+.036),0,-.004,.026,h+.07,.036);
    return mount;
  }
  for(const [x,w] of [[cockpit.computer.x,2.83],[.37,.81],[1.92,2.38]]){
    box(skin,edge,x,.22,-13.29,w,.44,.82);
    box(skin,plate,x,.448,-13.28,w+.12,.06,.97);
    box(skin,trim,x,.428,-12.782,w-.08,.032,.026);
    box(skin,edge,x,.615,-13.47,w*.85,.33,.32);
  }
  const computerMount=consoleMount(cockpit.computer.x,.805,cockpit.computer.z,2*cockpit.computer.halfWidth,1.09);
  const terminal=display(computerMount,0,0,0,2*cockpit.computer.halfWidth,1.09);
  const scopeTarget=new THREE.WebGLRenderTarget(864,512);
  let scopeRenderedAt=-Infinity;
  const scopeMaterial=new THREE.MeshBasicMaterial({map:scopeTarget.texture,toneMapped:false});
  const scopeSmall=new THREE.Mesh(new THREE.PlaneGeometry(0.85,0.506),scopeMaterial);
  const scopeWide=new THREE.Mesh(new THREE.PlaneGeometry(4.26,1.88),scopeMaterial);
  scopeSmall.position.set(.45,-.05,.004);computerMount.add(scopeSmall);
  scopeWide.position.set(1.83,1.786,nose+0.18);
  scopeSmall.visible=scopeWide.visible=false;skin.add(scopeWide);
  const pilotWidth=2.22,pilotHeight=.79;
  const pilotMount=consoleMount(1.92,.844,-13.21,pilotWidth,pilotHeight);
  const pilot=display(pilotMount,0,0,0,pilotWidth,pilotHeight,660,240);
  // The readouts stay visible when the player aims above the control button.
  const buttonY=-pilotHeight*(218.5/240-.5);
  const pilotTarget=proxy('pilot',0,buttonY,.012,pilotWidth,pilotHeight*43/240,.02);
  const chartButtons=[['previousTarget',-.894],['nextTarget',.894]].map(([id,x])=>
    proxy(id,x,.044,.012,.245,.11,.02));
  pilotMount.add(pilotTarget,...chartButtons);
  const surfaceMount=consoleMount(.37,.786,-13.20,.69,.45);
  const surfacePlate=worldSign(surfaceMount,['SURFACE LANDING','STANDBY'],0,0,0,.69,.45,screenStyle);
  surfacePlate.material.map.generateMipmaps=false;
  surfacePlate.material.map.minFilter=THREE.LinearFilter;
  const surfaceTarget=proxy('surfaceFlight',0,0,.014,.71,.47,.025);surfaceMount.add(surfaceTarget);
  let surfaceFrame='',surfaceMode='',surfaceDrawnAt=-Infinity;
  let pilotFrame='',pilotMode='',pilotDrawnAt=-Infinity;
  function drawPilot({time,manual,docked,parkedLabel,status,navigation,rejoining,holding,speed,offset,tolerance,thrust,controls,surfaceCoordinates}){
    const position=Math.round(offset*50),power=Math.round(thrust*20);
    const mode=[manual,docked,parkedLabel,status,navigation?.index,rejoining,holding,controls,surfaceCoordinates].join('|');
    const frame=[mode,navigation?.range,speed,position,power].join('|');
    if(frame===pilotFrame||mode===pilotMode&&time-pilotDrawnAt<.1)return;
    pilotFrame=frame;pilotMode=mode;pilotDrawnAt=time;
    pilotTarget.visible=!docked;
    for(const button of chartButtons)button.visible=!!navigation;
    const {rect,text}=pilot;
    const pale='#deefee',mint='#a4ddbd',cool='#9cbfc7',amber='#ffd18c';
    rect(0,0,660,240,'#0c1b21');
    rect(0,0,660,49,'#233a45');
    text(navigation?'FLIGHT CONTROL':manual&&!rejoining?'MANUAL DOCKING':'APPROACH CONTROL',20,33,27,pale,700);
    text(docked?parkedLabel:rejoining?'ASSIST':manual?'MANUAL':'AUTO',508,32,21,manual?amber:mint,700);
    text(status,20,83,23,pale,700);
    if(navigation){
      text(speed+' KM/S',509,83,20,cool,700);
      rect(7,89,78,34,'#24434b');rect(575,89,78,34,'#24434b');
      text('‹',31,114,31,mint,700);text('›',606,114,31,mint,700);
      text(navigation.name,104,113,23,mint,700);
      text(navigation.index+' / '+navigation.count,459,112,17,cool);
      text(navigation.range,104,139,20,pale);
      text(controls[0],20,163,18,cool);text(controls[1],20,185,18,cool);
    }else if(manual&&!rejoining){
      const center=330,track=200,half=track*tolerance;
      rect(center-track,111,track*2,6,'#395864');
      rect(center-half,103,half*2,21,'#28504b');
      rect(center-1,99,2,28,mint);
      rect(center+position/50*track-5,101,10,26,Math.abs(position/50)<=tolerance?mint:amber);
      text('THRUST',20,151,19,cool,700);
      rect(115,140,100,11,'#213843');rect(115,140,power*5,11,mint);
      text(controls[0],20,180,20,pale);
    }else if(surfaceCoordinates){
      text(surfaceCoordinates,20,136,23,cool);
    }else if(rejoining){
      text('Aligning with the approach lane.',20,139,23,cool);
    }else if(holding){
      text('Docking approach on hold. Start it from the',20,128,22,cool);
      text('Asteroid Approach panel.',20,156,22,cool);
    }else if(!docked){
      text('Autopilot is flying the ship.',20,139,24,cool);
    }
    rect(0,197,660,43,docked?'#213b38':manual?'#3b3630':'#24434b');
    text(docked?(parkedLabel==='DOCKED'?'AIRLOCK RELEASED':'SURFACE OPERATIONS'):manual?'RESUME AUTOPILOT':'TAKE MANUAL CONTROL',
      20,226,23,manual?amber:mint,700);
    pilot.changed();
  }
  for(let i=0;i<12;i++){
    const x=1.09+i*.175;
    box(skin,black,x,.49,-12.875,.118,.028,.12);
    line(x,.511,-12.875,.077,.026,.08,i%4===0?amber:teal);
  }
  for(const x of [-2.2,-.94,.48,1.78,3.27]){
    box(skin,black,x,.322,-12.86,.52,.112,.035);
    for(let i=0;i<5;i++)box(skin,trim,x-.19+i*.092,.322,-12.835,.038,.013,.018);
  }
  for(const x of [-3.42,3.42]){
    box(skin,edge,x,.344,nose+.35,.91,.675,.56);
    line(x,.691,nose+.41,.58,.026,.11,teal);
    box(skin,trim,x,.542,nose+.63,.74,.075,.045);
  }
  for(const x of [-4.01,-1.07,1.07,4.01]){
    box(skin,trim,x,2.79,nose+.164,.09,.155,.1);
    box(skin,edge,x,2.72,nose+.247,.16,.088,.085);
  }

  const {x:sx,z:sz}=seatPosition;
  box(skin,edge,sx,0.2,sz,0.64,0.36,0.66);
  box(skin,trim,sx,0.39,sz,0.28,0.24,0.25);
  box(skin,cloth,sx,0.57,sz,0.76,0.22,0.81);
  box(skin,cloth,sx,1.05,sz+0.34,0.75,0.87,0.19).rotation.x=0.14;
  box(skin,cloth,sx,1.56,sz+0.39,0.49,0.28,0.19);
  for(const side of [-1,1]){
    box(skin,trim,sx+side*0.47,0.67,sz,0.11,0.27,0.12);
    box(skin,edge,sx+side*0.47,0.82,sz,0.15,0.08,0.52);
    box(skin,amber,sx+side*0.23,1.035,sz+0.231,0.071,0.63,0.025).rotation.z=side*0.14;
  }
  const beltCard=sign(['PILOT SEAT','FASTEN SEATBELT'],sx+1.14,.96,sz-.18,1.13,.39);
  const seatTarget=proxy('seat',sx,0.91,sz,1.07,1.4,0.94);
  const beltTarget=proxy('seat',sx+1.14,.96,sz-.16,1.18,.44,.04);

  function drawComputer({mode,calls,scope,projected,queued,docked,bayPressure},focused){
    const {rect,text,wrap}=terminal;
    const pale='#d5eeeb',cool='#8fbac1',gold='#ffbd86';
    rect(0,0,960,540,'#102229');rect(0,0,960,83,'#223a43');
    text('SHIP COMPUTER',27,52,37,pale,700);text(docked?'DOCKED':'FLIGHT SYSTEMS',691,53,24,cool,700);
    text(stationDesignation,28,75,18,pale);
    stationRows.forEach(([id,label],i)=>{
      rect(22,rowTop+i*rowStep,300,rowHeight,id===focused?'#546968':id===mode?'#36505b':'#1c343e');
      text(label,37,rowTop+i*rowStep+28,21,id===focused?'#fff0bc':pale,700);
    });
    rect(348,113,586,399,'#07191f');rect(348,113,586,2,'#638786');
    scopeSmall.visible=scope&&mode==='scope';
    scopeWide.visible=scope&&projected;
    if(scopeSmall.visible){
      text('TELESCOPE  /  TRACKING',371,155,27,pale,700);
      text(projected?'OUTPUT: COCKPIT WINDOWS':'OUTPUT: SHIP COMPUTER',371,493,23,cool);
    }else if(mode==='cargo'){
      const mint='#abdfc3',count=freezerCargo.rackIds.length*freezerCargo.slotsPerRack;
      text('QUANTUM FREEZER',371,155,30,pale,700);
      text('CARGO MANIFEST  /  SEALED FREIGHT',371,192,22,cool,700);
      rect(371,216,255,91,'#16313a');rect(648,216,263,91,'#16313a');
      text(freezerCargo.temperature,387,258,31,pale,700);
      text('HOLD TEMPERATURE',387,288,19,cool,700);
      text(count+' / '+count,664,258,31,pale,700);
      text('CANISTERS SECURED',664,288,19,cool,700);
      freezerCargo.rackIds.forEach((id,i)=>{
        const x=371+i*186;
        text('RACK '+id,x,354,20,cool,700);
        for(let slot=0;slot<freezerCargo.slotsPerRack;slot++)rect(x+slot*37,366,26,11,mint);
      });
      rect(371,406,540,70,'#1e3937');
      text('COOLING STABLE',388,437,23,mint,700);
      text('SEALS INTACT  /  BAY LOCKED',388,461,19,pale);
    }else if(mode==='atmosphere'){
      const atm=hangarAtmosphere(bayPressure);
      text('ATMOSPHERE SENSORS',371,155,28,pale,700);
      text('SHIP CABIN',371,210,23,cool,700);
      text(cabinPressure+' kPa  /  '+breathableOxygen+'% O₂',371,248,25,pale);
      rect(371,275,540,2,'#37545e');
      text(docked?'HANGAR 03':'EXTERIOR',371,320,23,cool,700);
      text(atm.pressure+'  /  '+atm.oxygen,371,358,25,pale);
      text(atm.status,371,405,24,bayPressure===1?'#abdfc3':gold,700);
      if(docked&&bayPressure<1)text('EVA SUIT AND OXYGEN REQUIRED',371,460,22,gold,700);
    }else if(mode==='fuel'){
      text('STATION FUEL DIRECTORY',371,155,26,pale,700);
      text('HANGAR 03 DEPOT EMPTY',371,201,25,gold,700);
      hangarFuel.forEach(({bay,stock,access},i)=>{
        const y=250+i*47;
        rect(371,y-26,539,39,bay==='03'?'#393333':'#163139');
        text(bay,385,y,21,pale,700);text(stock,451,y,20,bay==='03'?gold:pale,700);
        text(access,565,y,20,cool);
      });
    }else if(mode==='liftoff'){
      text('SURFACE DEPARTURE',371,165,29,pale,700);
      text('AIRLOCK SEALED',371,222,26,cool,700);
      wrap('Liftoff initiated. Remain in the pilot seat until the ship clears the surface.',371,287,27,530,pale,44);
    }else if(mode==='launch'){
      text('DEPARTURE CHECK',371,165,29,pale,700);
      text(docked?'LAUNCH ABORTED':'DOCKING IN PROGRESS',371,229,31,gold,700);
      wrap(docked?fuelWarning:'Launch is unavailable during approach.',371,298,27,530,pale,44);
      if(docked)text('HANGAR 03 FUEL DEPOT EMPTY',371,480,23,gold,700);
    }else if(mode==='obera'){
      text('OBERA UPLINK',371,160,29,pale,700);
      wrap(oberaError,371,214,23,535,gold,38);
      rect(367,417,263,70,focused==='queue'?'#546968':'#23444b');
      rect(645,417,271,70,focused==='wait'?'#546968':'#23444b');
      text(queued?'QUEUED':'QUEUE FOR RELAY',381,460,21,pale,700);
      text('AWAIT CLEARANCE',658,460,22,pale,700);
    }else{
      text(mode==='hail'?'STATION UPLINK':'CONTACT HISTORY',371,165,29,pale,700);
      text(mode==='hail'?'LATEST AUTOMATED RESPONSE':'LAST THREE CALLS  /  AUTOMATED',371,214,23,cool);
      for(let i=0;i<(mode==='hail'?1:3);i++){
        const y=274+i*68;
        rect(371,y-34,533,53,i%2?'#142a33':'#1b3037');
        text('CALL '+String(calls-i).padStart(2,'0'),391,y,23,cool,700);
        text(stationReply,600,y,23,gold,700);
      }
    }
    terminal.changed();
  }
  function computerAction(uv,mode){
    const x=uv.x*960,y=(1-uv.y)*540;
    if(x>=22&&x<=322){
      const row=Math.floor((y-rowTop)/rowStep);
      if(stationRows[row]&&(y-rowTop)%rowStep<=rowHeight)return stationRows[row][0];
    }
    if(mode==='obera'&&y>=417&&y<=487){
      if(x>=367&&x<=630)return 'queue';
      if(x>=645&&x<=916)return 'wait';
    }
    return null;
  }
  function animate(time,elapsed,lateral,flight,orbitTime=time){
    visibleSpace.update(elapsed,time,lateral,flight,orbitTime);
    bedAlarm.visible=time%1.65<0.84;
    bedLight.intensity=bedAlarm.visible?3:0.3;
    for(let i=0;i<126;i++){
      const phase=(i*0.379+time*(0.047+i%6*0.006))%1;
      flakes[i*3]=2.29+phase*2.58;
      flakes[i*3+1]=0.26+(i*0.629+time*0.12)%2.28;
      flakes[i*3+2]=-5.72+(i*0.513)%1.95+0.12*Math.sin(time*1.1+i);
    }
    flakeGeometry.attributes.position.needsUpdate=true;
  }
  const batches=new Map();
  for(const mesh of [...skin.children]){
    if(mesh.geometry!==cube||mesh.material.transparent||mesh.userData.action||mesh===bedAlarm)continue;
    if(!batches.has(mesh.material))batches.set(mesh.material,[]);
    batches.get(mesh.material).push(mesh);
  }
  for(const [material,meshes] of batches){
    const batch=new THREE.InstancedMesh(cube,material,meshes.length);
    meshes.forEach((mesh,i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);mesh.removeFromParent()});
    skin.add(batch);
  }
  return {syncJacket,terminal:terminal.mesh,computerAction,drawComputer,drawPilot,
    tablet,familyPhoto,cabin:skin,targets:[jacketTarget,quartersTarget,hatchTarget,seatTarget,beltTarget,pilotTarget,...chartButtons,
      suitTarget,oxygenTarget,surfaceTarget],
    setSuit(worn){suit.visible=!worn;suitSign.setLabel(['EVA SUIT',worn?'IN USE':'STOWED'])},createEvaModel,
    setSurface(mode,detail,time){
      const frame=mode+detail;
      if(surfaceFrame===frame||mode===surfaceMode&&time-surfaceDrawnAt<.1)return;
      surfaceFrame=frame;surfaceMode=mode;surfaceDrawnAt=time;
      surfaceTarget.visible=mode!=='';
      surfacePlate.setLabel([mode==='launch'?'LIFTOFF':mode==='approach'?'APPROACH ASSIST':mode==='asteroid'?'ASTEROID APPROACH':'SURFACE LANDING',detail]);
    },
    setSeat(belted,docked){beltCard.setLabel(['PILOT SEAT',belted?'BELT FASTENED':docked?'LANDED':'FASTEN SEATBELT'])},
    setHatch(label,amount){
      if(label!==lastHatchLabel){lastHatchLabel=label;hatchStatus.setLabel(['AFT AIRLOCK',label])}
      airlock.position.y=amount*2.78;
      hatchTarget.visible=amount===0;
    },
    update:animate,
    renderSky:visibleSpace.renderSky,
    renderScope(renderer,time){
      if(time-scopeRenderedAt<1/12)return;
      const previous=renderer.getRenderTarget();
      renderer.setRenderTarget(scopeTarget);
      try{visibleSpace.renderScope(renderer);scopeRenderedAt=time}
      finally{renderer.setRenderTarget(previous)}
    },
    disposeScope(){scopeTarget.dispose()}
  };
}
