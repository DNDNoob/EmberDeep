import * as THREE from 'three';
import {fabricationPatrol,rigFabricationFigure} from './fabrication-walk.js';
import {fetchFabrication} from './fabrication-access.js';
import {buildTextPropHere,localPropBytes,localTextProps,propArriving,warmLocalPlanner} from './ai/fabricate-local.js';
import {localAiEnabled,onLocalAiChange} from './ai/local-ai.js';

// the live game has no fabrication service, so the Fabricator needs "Run AI on this computer"
const offlineMessage=()=>typeof Worker!=='undefined'&&globalThis.crypto?.subtle&&!localAiEnabled()
  ?'Turn on “Run AI on this computer” in Settings to build props here.'
  :'The fabrication service is offline.';
import {
  FABRICATION_BAY,FABRICATION_MODEL_SIZE,FABRICATION_PHASES,FABRICATION_REACH,MAX_FABRICATION_BYTES,
  MAX_FABRICATION_SCALE,MIN_FABRICATION_SCALE,
  decodeFabricationMesh,fabricationSpotFree,readFabricationPlacement,validFabricationAsset,
} from './fabrication-protocol.js';

const linearColor=Float32Array.from({length:256},(_,byte)=>{
  const value=byte/255;
  return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
});

async function api(path,options){
  const response=await fetchFabrication(path,options);
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw new Error(data?.error||'The fabrication service is unavailable.');
  return data;
}

const assets=new Map();
export function fetchFabricationAsset(id){
  if(!validFabricationAsset(id))return Promise.reject(new Error('Invalid prop ID.'));
  if(assets.has(id))return assets.get(id);
  if(assets.size>=24)assets.delete(assets.keys().next().value);
  // a prop built in this browser (or sent by another player) first, then the fabrication service, then a short wait
  // for one that another player is still sending
  const fromService=()=>fetchFabrication('/assets/'+id).then(async response=>{
    const bytes=Number(response.headers.get('Content-Length'));
    if(!response.ok||!bytes||bytes>MAX_FABRICATION_BYTES)throw new Error('This prop is unavailable.');
    return decodeFabricationMesh(await response.arrayBuffer());
  });
  const loaded=localPropBytes(id).then(async local=>{
    if(local)return decodeFabricationMesh(local);
    try{return await fromService()}
    catch(error){
      if(await propArriving(id)){const sent=await localPropBytes(id);if(sent)return decodeFabricationMesh(sent)}
      throw error;
    }
  }).catch(error=>{
    if(assets.get(id)===loaded)assets.delete(id);
    throw error;
  });
  assets.set(id,loaded);
  return loaded;
}

export function fabricationGeometry(data){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
  geometry.setIndex(new THREE.BufferAttribute(data.indices,1));
  geometry.computeVertexNormals();
  if(data.colors){
    const colors=Float32Array.from(data.colors,value=>linearColor[value]);
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }
  if(data.gloss)geometry.setAttribute('fabricationGloss',new THREE.BufferAttribute(data.gloss,1,true));
  if(data.outlines)geometry.setAttribute('fabricationOutlines',new THREE.BufferAttribute(data.outlines,4,true));
  return geometry;
}

export function styleFabricationMaterial(material,{fill=0,gloss=false,outlines=false}={}){
  material.customProgramCacheKey=()=>'fabrication-'+fill+'-'+gloss+'-'+outlines;
  material.onBeforeCompile=shader=>{
    if(gloss){
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\n attribute float fabricationGloss; varying float vFabricationGloss;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vFabricationGloss = fabricationGloss;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\n varying float vFabricationGloss;')
        .replace('#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.16, vFabricationGloss);');
    }
    const reflection=gloss?'\n totalEmissiveRadiance += vec3(0.12, 0.18, 0.24) * vFabricationGloss * pow(1.0 - abs(normal.z), 2.0);':'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * '+fill.toFixed(3)+';'+reflection);
    if(outlines){
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\n attribute vec4 fabricationOutlines; varying vec4 vFabricationOutlines;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vFabricationOutlines = fabricationOutlines;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\n varying vec4 vFabricationOutlines;')
        .replace('#include <opaque_fragment>',[
          'vec2 field = vFabricationOutlines.xy * 8.0 - 4.0;',
          'vec2 pixelsFromEdge = abs(field) / clamp(fwidth(field), vec2(0.028), vec2(0.85));',
          'float viewDistance = length(vViewPosition);',
          'float legibility = smoothstep(1.35, 3.5, viewDistance) * (1.0 - smoothstep(7.0, 10.0, viewDistance));',
          'vec2 outline = (1.0 - smoothstep(vec2(0.55), vec2(1.65), pixelsFromEdge)) * smoothstep(vec2(0.65), vec2(0.94), vFabricationOutlines.zw) * legibility;',
          'float lit = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));',
          'vec3 windowRim = vec3(0.11, 0.17, 0.23);',
          'vec3 seamRim = mix(vec3(0.083, 0.095, 0.112), vec3(0.016, 0.021, 0.028), step(0.10, lit));',
          'outgoingLight = mix(outgoingLight, windowRim, outline.x * 0.82);',
          'outgoingLight = mix(outgoingLight, seamRim, outline.y * 0.78);',
          '#include <opaque_fragment>',
        ].join('\n'));
    }
  };
  return material;
}

export function createFabricationPanel({canUse,startPreview,rotatePrint,announce,builtHere}){
  const input=document.getElementById('fabricationPrompt');
  const method=document.getElementById('fabricationMethod');
  const generate=document.getElementById('fabricationGenerate');
  const preview=document.getElementById('fabricationPreview');
  const rotate=document.getElementById('fabricationScreenRotate');
  const status=document.getElementById('fabricationStatus');
  let asset=null,working=false,available=false,checking=false,demo=false,imageAvailable=false,openTextAvailable=false,message='';
  let serviceUp=false;   // the fabrication service answered; without it only props built on this computer are possible
  let autoScale=1,turn=0,statusRevision=0;
  function draw(){
    generate.disabled=working||!available||input.value.trim().length<3;
    preview.hidden=!asset;
    preview.disabled=working;
    rotate.hidden=!asset;
    rotate.disabled=working;
    rotate.textContent=`Rotate (${turn*45}°)`;
    method.disabled=working||!available;
    let hint='';
    if(demo&&method.value==='image')hint='Demo mode uses a sample turnaround.';
    else if((method.value==='text'||!imageAvailable)&&!serviceUp)hint='Building text props on this computer. Describe the prop’s shape, parts, and colors.';
    else if(method.value==='text'||!imageAvailable)hint=openTextAvailable
      ?'Describe the prop’s shape, parts, and colors.'
      :'Mugs, balls, bushes, and pines are available. Connect a local text model for other props.';
    status.textContent=message||(checking?'Connecting…':available?hint:'');
  }
  input.addEventListener('input',draw);
  method.addEventListener('change',()=>{message='';asset=null;draw()});
  input.addEventListener('keydown',event=>{
    if(event.key==='Enter'){event.preventDefault();if(!generate.disabled)generate.click()}
  });
  async function finish(job){
    const until=Date.now()+180000;
    const pollMs=job.mode==='text'?300:650;
    let reported=job.phase;
    while(job.state==='working'){
      if(Date.now()>until)throw new Error('The fabricator took too long. Try a simpler prop.');
      if(FABRICATION_PHASES.includes(job.phase)){message=job.phase+'…';draw()}
      if(job.phase!==reported&&FABRICATION_PHASES.includes(job.phase)){reported=job.phase;announce(reported)}
      await new Promise(resolve=>setTimeout(resolve,pollMs));
      job=await api('/jobs/'+job.id);
    }
    if(job.state!=='ready'||!validFabricationAsset(job.asset))throw new Error(job.error||'The prop could not be generated.');
    await fetchFabricationAsset(job.asset);
    asset=job.asset;
    autoScale=Number.isFinite(job.scale)?Math.max(MIN_FABRICATION_SCALE,Math.min(MAX_FABRICATION_SCALE,job.scale)):1;
    message='Prop ready. Preview it in the fabrication bay.';
    announce('Ready to place',asset);
  }
  // a text prop on this computer first; the service takes over when the browser hands it off
  async function buildHere(prompt){
    const built=await buildTextPropHere(prompt,{onlyHere:!serviceUp,onPhase:phase=>{message=phase+'…';draw();announce(phase)}});
    await fetchFabricationAsset(built.asset);
    builtHere?.(built.asset,built.buffer);
    asset=built.asset;
    autoScale=Math.max(MIN_FABRICATION_SCALE,Math.min(MAX_FABRICATION_SCALE,built.scale||1));
    message='Prop ready. Preview it in the fabrication bay.';
    announce('Ready to place',asset);
  }
  generate.onclick=async()=>{
    if(working||!available||!canUse())return;
    working=true;asset=null;turn=0;message='Starting fabrication…';draw();
    announce('Starting fabrication');
    const prompt=input.value.trim();
    try{
      if(method.value==='text'&&localTextProps()){
        try{await buildHere(prompt);return}
        catch(error){if(!error.handOff||!serviceUp)throw error}
        message='Handing the prop to the fabrication service…';draw();
      }
      const job=await api('/jobs',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({prompt,mode:method.value})});
      if(!/^[a-f0-9]{32}$/.test(job.id))throw new Error('The fabrication service returned an invalid job.');
      if(FABRICATION_PHASES.includes(job.phase))announce(job.phase);
      await finish(job);
    }catch(error){message=error.message;announce('Build failed')}
    finally{working=false;draw()}
  };
  rotate.onclick=()=>{
    if(!asset||working||!canUse())return;
    turn=(turn+1)%8;
    rotatePrint(asset,turn);
    draw();
  };
  preview.onclick=async()=>{
    if(!asset||!canUse()||working)return;
    try{
      const data=await fetchFabricationAsset(asset);
      if(canUse())startPreview(asset,data,autoScale,turn);
    }catch(error){message=error.message;draw()}
  };
  draw();
  function open(refresh=false){
      if(!refresh&&(checking||available))return;
      const revision=++statusRevision;
      if(refresh){available=false;asset=null;assets.clear()}
      checking=true;message='';draw();
      warmLocalPlanner();
      api('/status').then(result=>{
        if(revision!==statusRevision)return;
        serviceUp=result.available===true;
        available=serviceUp||localTextProps();demo=result.demo===true;
        imageAvailable=result.imageAvailable===true||demo;
        openTextAvailable=result.openTextAvailable===true||localTextProps();
        method.querySelector('option[value="image"]').disabled=!imageAvailable;
        if(!imageAvailable)method.value='text';
        if(!available)message=result.hostRoomRequired?'Join the host’s game to use the fabricator.':offlineMessage();
      }).catch(()=>{
        if(revision!==statusRevision)return;
        serviceUp=false;available=localTextProps();openTextAvailable=available;
        method.querySelector('option[value="image"]').disabled=true;method.value='text';
        if(!available)message=offlineMessage();
      }).finally(()=>{
        if(revision===statusRevision){checking=false;draw()}
      });
  }
  // turning "Run AI on this computer" on or off changes what the panel can do: check again
  let localOn=localAiEnabled();
  onLocalAiChange(()=>{
    if(localAiEnabled()===localOn)return;
    localOn=localAiEnabled();
    if(working)return;
    if(!available&&message)open();
    else if(available&&!serviceUp&&!localOn){available=false;message=offlineMessage();draw()}
  });
  return {open,refreshAccess:()=>open(true)};
}

export function createFabricationStage(parent,onPlace){
  const group=new THREE.Group(),placed=new Map();
  group.name='Fabrication bay';
  parent.add(group);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(FABRICATION_BAY.width,FABRICATION_BAY.depth),
    new THREE.MeshBasicMaterial({color:0x32776b,transparent:true,opacity:.22,depthWrite:false}));
  floor.rotation.x=-Math.PI/2;floor.position.set(FABRICATION_BAY.x,.014,FABRICATION_BAY.z);group.add(floor);
  const outline=new THREE.LineSegments(new THREE.EdgesGeometry(floor.geometry),new THREE.LineBasicMaterial({color:0x75cbae}));
  outline.rotation.copy(floor.rotation);outline.position.copy(floor.position);outline.position.y=.018;group.add(outline);
  const solid=new THREE.MeshStandardMaterial({color:0xc7bba3,roughness:.78,metalness:.11});
  const ghostMat=new THREE.MeshStandardMaterial({color:0x8affd4,emissive:0x176a4d,roughness:.8,opacity:.66,transparent:true});
  const painted=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.86});
  const paintedGhost=painted.clone();
  paintedGhost.transparent=true;paintedGhost.opacity=.68;
  paintedGhost.emissive.setHex(0x195848);paintedGhost.emissiveIntensity=.36;
  // A little fill keeps colors readable under the bay's dark lighting.
  const glossy=styleFabricationMaterial(painted.clone(),{fill:.48,gloss:true});
  const glossyGhost=styleFabricationMaterial(paintedGhost.clone(),{fill:.48,gloss:true});
  const outlined=styleFabricationMaterial(painted.clone(),{fill:.48,gloss:true,outlines:true});
  const outlinedGhost=styleFabricationMaterial(paintedGhost.clone(),{fill:.48,gloss:true,outlines:true});
  for(const material of [painted,paintedGhost])styleFabricationMaterial(material,{fill:.48});
  const controls=document.getElementById('fabricationControls');
  const thumbnail=document.getElementById('fabricationThumbnail');
  const hint=document.getElementById('fabricationPlacementHint');
  const confirm=document.getElementById('fabricationConfirm');
  const slider=document.getElementById('fabricationScale');
  const sizeLabel=document.getElementById('fabricationSize');
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),point=new THREE.Vector3();
  const ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.015);
  let preview=null,records=[],target=null,hitPoint=null,nextYaw=0,scale=1,autoScale=1,clockOffset=0;
  let thumbnailView,thumbnailUnavailable=false,bayBehind=false;
  const heading=new THREE.Vector3();
  function model(data,previewing=false){
    const geometry=fabricationGeometry(data);
    const material=data.outlines?(previewing?outlinedGhost:outlined):data.gloss?(previewing?glossyGhost:glossy):
      data.colors?(previewing?paintedGhost:painted):(previewing?ghostMat:solid);
    if(!data.figure||previewing)return new THREE.Mesh(geometry,material);
    const rig=rigFabricationFigure(geometry,material);
    rig.mesh.userData.fabricationRig=rig;
    return rig.mesh;
  }
  function drawThumbnail(){
    if(thumbnailUnavailable)return;
    if(!thumbnailView){
      try{
        const renderer=new THREE.WebGLRenderer({canvas:thumbnail,alpha:true,antialias:true});
        renderer.setSize(thumbnail.width,thumbnail.height,false);
        const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);
        const key=new THREE.DirectionalLight(0xffedd9,2.3);
        key.position.set(2,4,3);
        scene.add(key,new THREE.HemisphereLight(0xe7f8ff,0x806755,1.8));
        thumbnailView={renderer,scene,camera};
      }catch{thumbnailUnavailable=true;return}
    }
    const {renderer,scene,camera}=thumbnailView;
    if(!preview.thumbnail){
      const {geometry}=preview.mesh;
      geometry.computeBoundingSphere();
      const center=geometry.boundingSphere.center;
      const radius=Math.max(.06,geometry.boundingSphere.radius);
      const size=radius*1.15;
      camera.top=size;camera.bottom=-size;
      camera.right=size*thumbnail.width/thumbnail.height;camera.left=-camera.right;
      camera.position.copy(center).addScaledVector(new THREE.Vector3(.9,.62,1.2),radius*3);
      camera.lookAt(center);camera.updateProjectionMatrix();
      preview.thumbnail=new THREE.Mesh(geometry,geometry.hasAttribute('fabricationOutlines')?outlined:
        geometry.hasAttribute('fabricationGloss')?glossy:geometry.hasAttribute('color')?painted:solid);
      scene.add(preview.thumbnail);
    }
    if(preview.thumbnailYaw===nextYaw)return;
    preview.thumbnail.rotation.y=nextYaw*Math.PI/4;
    renderer.render(scene,camera);
    preview.thumbnailYaw=nextYaw;
  }
  function setPose(mesh,record){
    mesh.position.set(record.x,.025,record.z);mesh.rotation.y=record.yaw;mesh.scale.setScalar(record.scale??1);
  }
  function installPatrol(entry,record){
    entry.record=record;
    if(entry.mesh?.userData.fabricationRig)entry.patrol=fabricationPatrol(record,records);
  }
  function animate(now=Date.now()+clockOffset){
    for(const {mesh,record,patrol} of placed.values()){
      if(!patrol)continue;
      const step=patrol((now-record.walkAt)/1000);
      mesh.position.set(step.x,.025,step.z);mesh.rotation.y=step.yaw;
      mesh.userData.fabricationRig.pose(step.steps,step.activity);
    }
  }
  function retarget(){
    target=hitPoint?readFabricationPlacement({...hitPoint,asset:preview.asset,yaw:nextYaw*Math.PI/4,scale}):null;
    if(target&&!fabricationSpotFree(target,records))target=null;
    preview.mesh.visible=!!target;confirm.disabled=!target;
    if(!target)drawThumbnail();
    thumbnail.hidden=!!target||thumbnailUnavailable;
    const message=target?'Choose Place or press E. Rotate with R.':bayBehind
      ?'Turn around toward the marked bay, then aim at an open spot.'
      :'Aim down at an open spot inside the marked bay.';
    if(hint.textContent!==message)hint.textContent=message;
    if(target)setPose(preview.mesh,target);
    return !!target;
  }
  function setScale(value){
    if(!preview||!Number.isFinite(value))return;
    scale=Math.max(MIN_FABRICATION_SCALE,Math.min(MAX_FABRICATION_SCALE,value));
    slider.value=String(scale);
    sizeLabel.value=(scale*FABRICATION_MODEL_SIZE).toFixed(2)+' m';
    retarget();
  }
  function cancel(){
    if(!preview)return false;
    preview.thumbnail?.removeFromParent();
    preview.mesh.removeFromParent();preview.mesh.geometry.dispose();
    preview=target=hitPoint=null;controls.hidden=true;thumbnail.hidden=true;bayBehind=false;
    return true;
  }
  function rotate(){
    if(!preview)return;
    nextYaw=(nextYaw+1)%8;
    retarget();
  }
  function commit(){
    if(!preview||!target)return false;
    const placement=target;
    cancel();onPlace(placement);
    return true;
  }
  confirm.onclick=commit;
  document.getElementById('fabricationRotate').onclick=rotate;
  document.getElementById('fabricationCancel').onclick=cancel;
  document.getElementById('fabricationAutoSize').onclick=()=>setScale(autoScale);
  slider.min=String(MIN_FABRICATION_SCALE);slider.max=String(MAX_FABRICATION_SCALE);
  slider.oninput=()=>setScale(Number(slider.value));
  return {
    get editing(){return !!preview},
    preview(asset,data,defaultScale=1,turn=0){
      cancel();nextYaw=turn;
      const mesh=model(data,true);mesh.visible=false;mesh.name='Fabrication preview';
      group.add(mesh);preview={asset,mesh};controls.hidden=false;confirm.disabled=true;
      autoScale=defaultScale;
      setScale(autoScale);
    },
    aim(camera,player,x=0,y=0){
      if(!preview)return false;
      camera.getWorldDirection(heading);
      bayBehind=heading.x*(FABRICATION_BAY.x-player.x)+heading.z*(FABRICATION_BAY.z-player.z)<-.25;
      ray.setFromCamera(pointer.set(x,y),camera);
      const hit=ray.ray.intersectPlane(ground,point);
      hitPoint=hit&&Math.hypot(point.x-player.x,point.z-player.z)<=FABRICATION_REACH?{x:point.x,z:point.z}:null;
      return retarget();
    },
    cancel,rotate,commit,resize(delta){setScale(scale+delta)},
    animate,
    setClock(hostTime){
      const offset=hostTime-Date.now();
      clockOffset=Number.isSafeInteger(hostTime)&&Math.abs(offset)<86400000?offset:0;
    },
    sync(next){
      records=next;
      if(preview)retarget();
      const ids=new Set(records.map(record=>record.id));
      for(const [id,entry] of placed){
        if(ids.has(id))continue;
        if(entry.mesh){entry.mesh.removeFromParent();entry.mesh.skeleton?.dispose();entry.mesh.geometry.dispose()}
        placed.delete(id);
      }
      for(const record of records){
        if(placed.has(record.id)){installPatrol(placed.get(record.id),record);continue}
        const entry={mesh:null};placed.set(record.id,entry);
        fetchFabricationAsset(record.asset).then(data=>{
          if(placed.get(record.id)!==entry)return;
          entry.mesh=model(data);
          entry.mesh.name='Fabricated prop';
          entry.mesh.userData.fabricationAnchor=record;
          setPose(entry.mesh,record);group.add(entry.mesh);
          installPatrol(entry,record);
          animate();
        }).catch(()=>{
          if(placed.get(record.id)===entry)placed.delete(record.id);
        });
      }
    },
  };
}
