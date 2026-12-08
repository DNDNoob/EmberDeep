import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {fabricationGeometry,fetchFabricationAsset,styleFabricationMaterial} from './fabrication.js';
import {FABRICATION_DESK,FABRICATION_SCREEN,FABRICATION_WORK_PHASES} from './fabrication-protocol.js';

export function createFabricationPrinter(){
  const group=new THREE.Group();
  group.name='Fabrication printer';
  group.position.set(FABRICATION_DESK.x,0,FABRICATION_DESK.z);
  // Face the lobby aisle, with the printer to the right of the orrery from here.
  group.rotation.y=Math.PI/2;
  const material=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.66,...options});
  const casing=material(0x283236,{metalness:.48,emissive:0x101b21,emissiveIntensity:.8});
  const edge=material(0x557179,{metalness:.53,emissive:0x152327,emissiveIntensity:.7});
  const dark=material(0x111b21),brass=material(0xc79854,{metalness:.46});
  const mint=material(0x5aead0,{emissive:0x299d88,emissiveIntensity:.85});
  const amber=material(0xffb764,{emissive:0xd54e14,emissiveIntensity:1.5});
  const filament=material(0x79e8dc,{emissive:0x26988a,emissiveIntensity:1.35});
  const objectMaterial=material(0xffffff,{vertexColors:true,emissive:0x1b3737});
  const glossyObject=styleFabricationMaterial(objectMaterial.clone(),{gloss:true});
  const outlinedObject=styleFabricationMaterial(objectMaterial.clone(),{gloss:true,outlines:true});
  const neutral=material(0xc7bba3,{emissive:0x2a2418});
  const cube=new THREE.BoxGeometry();
  const box=(parent,mat,x,y,z,w,h,d)=>{
    const mesh=new THREE.Mesh(cube,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
  };
  const cyl=(parent,mat,x,y,z,top,bottom,height)=>{
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,height,18),mat);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  const chamberX=-.63,bedY=.61;
  box(group,casing,0,.24,0,3.30,.48,1.38);
  box(group,edge,0,.09,0,3.36,.15,1.44);
  box(group,brass,0,.43,.66,3.27,.055,.035);
  box(group,casing,0,2.20,-.01,3.30,.25,1.38);
  box(group,edge,0,2.34,0,3.38,.055,1.42);
  box(group,mint,chamberX,2.057,.66,1.59,.035,.022);
  box(group,casing,1.10,1.30,-.02,1.09,1.63,1.27);
  box(group,dark,chamberX,1.27,-.60,1.69,1.55,.10);
  for(const x of [-1.54,.30]){
    for(const z of [-.54,.56])box(group,edge,x,1.28,z,.115,1.65,.115);
    box(group,casing,x,1.26,0,.08,1.63,1.25);
    box(group,mint,x,1.3,.627,.027,1.35,.023);
  }
  box(group,edge,chamberX,.51,0,1.58,.10,1.08);
  box(group,dark,chamberX,bedY-.035,0,1.43,.065,.96);
  for(let i=-5;i<=5;i++){
    box(group,edge,chamberX+i*.118,bedY-.001,0,.009,.009,.87);
    box(group,edge,chamberX,bedY-.001,i*.080,1.37,.009,.009);
  }
  for(const x of [-1.43,.19])box(group,brass,x,1.82,0,.034,.035,1.00);
  for(let i=0;i<6;i++)box(group,dark,1.10,.77+i*.066,.628,.62,.024,.028);
  box(group,mint,1.10,1.13,.632,.57,.024,.034);
  const {x,y,z,w,h}=FABRICATION_SCREEN;
  box(group,edge,x,y,z-.070,w+.09,h+.09,.11);
  const screen=worldSign(group,['3D Fabricator','READY  /  Generate a prop'],x,y,z,w,h,{
    color:'#9ceddd',background:'#0e2329',border:'#478b7d',font:'600 78px monospace',subFont:'500 30px monospace',
  });
  for(let i=0;i<8;i++){
    const stripe=box(group,i%2?dark:brass,chamberX-.67+i*.191,.43,.685,.145,.047,.014);
    stripe.rotation.z=.24;
  }

  const gantry=new THREE.Group();
  gantry.name='Printer gantry';
  group.add(gantry);
  box(gantry,edge,chamberX,1.74,0,1.65,.081,.095);
  box(gantry,brass,chamberX,1.784,.01,1.59,.02,.064);
  const nozzle=new THREE.Group();
  nozzle.name='Printer nozzle';
  gantry.add(nozzle);
  box(nozzle,casing,0,1.69,0,.25,.17,.23);
  box(nozzle,mint,0,1.68,.123,.18,.042,.022);
  const stem=cyl(nozzle,edge,0,1.44,0,.051,.051,.37);
  const tip=cyl(nozzle,brass,0,1.22,0,.087,.027,.10);
  const beam=cyl(nozzle,amber,0,1.10,0,.012,.012,1);
  beam.visible=false;

  const layers=new THREE.Group();
  layers.name='Printer deposited layers';
  group.add(layers);
  const layerGeometry=new THREE.TorusGeometry(.37,.010,6,44);
  const paths=Array.from({length:14},(_,i)=>{
    const path=new THREE.Mesh(layerGeometry,filament);
    path.position.set(chamberX,bedY+.016+i*.033,0);
    path.rotation.x=-Math.PI/2;path.scale.y=.67;layers.add(path);return path;
  });
  layers.visible=false;

  let busy=false,time=0,currentAsset,finished,rotation=0;
  function clearResult(){
    if(!finished)return;
    finished.removeFromParent();
    finished.geometry.dispose();
    finished=null;
  }

  function setActivity(phase,asset){
    const working=FABRICATION_WORK_PHASES.includes(phase);
    if(working!==busy){
      busy=working;
      time=0;
      layers.visible=beam.visible=busy;
      if(busy)clearResult();
    }
    const output=phase==='Ready to place'?asset:undefined;
    if(output===currentAsset)return;
    currentAsset=output;
    rotation=0;
    clearResult();
    if(output)void fetchFabricationAsset(output).then(data=>{
      if(currentAsset!==output||busy)return;
      finished=new THREE.Mesh(fabricationGeometry(data),data.outlines?outlinedObject:data.gloss?glossyObject:data.colors?objectMaterial:neutral);
      finished.name='Printed prop on bed';
      finished.position.set(chamberX,bedY+.013,0);
      finished.rotation.y=rotation;
      finished.scale.setScalar(.60);
      group.add(finished);
    }).catch(()=>{});
  }

  function animate(dt){
    if(!busy){
      gantry.position.z=-.28;
      nozzle.position.x=chamberX+.43;
      tip.position.y=1.55;
      stem.scale.y=.33;
      stem.position.y=1.63;
      return;
    }
    time+=dt;
    const turn=time*1.25;
    const index=Math.min(paths.length-1,Math.floor(turn));
    const angle=turn*2*Math.PI;
    const top=bedY+.030+index*.033;
    nozzle.position.x=chamberX+.37*Math.cos(angle);
    gantry.position.z=.247*Math.sin(angle);
    tip.position.y=top+.09;
    stem.position.y=(1.66+tip.position.y)/2;
    stem.scale.y=(1.66-tip.position.y)/.37;
    beam.position.y=top+.032;
    beam.scale.y=.064;
    for(let i=0;i<paths.length;i++)paths[i].visible=i<=index;
  }
  animate(0);
  return {group,screen,setActivity,animate,rotateResult(asset,turn){
    if(asset!==currentAsset)return;
    rotation=turn*Math.PI/4;
    if(finished)finished.rotation.y=rotation;
  }};
}
