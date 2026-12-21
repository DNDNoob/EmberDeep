import * as THREE from 'three';
import {fabricationPatrol,rigFabricationFigure} from './fabrication-walk.js';
import {fetchFabrication} from './fabrication-access.js';
import {buildTextPropHere,keepLocalProp,localPropBytes,localTextProps,propArriving,warmLocalPlanner} from './ai/fabricate-local.js';
import {localAiEnabled,onLocalAiChange} from './ai/local-ai.js';

// the live game has no fabrication service, so the Fabricator needs "Run AI on this computer"
const offlineMessage=()=>typeof Worker!=='undefined'&&globalThis.crypto?.subtle&&!localAiEnabled()
  ?'Turn on “Run AI on this computer” in Settings to build props here.'
  :'The fabrication service is offline.';
import {
  FABRICATION_BAY,FABRICATION_MODEL_SIZE,FABRICATION_PHASES,FABRICATION_REACH,MAX_FABRICATION_BYTES,
  MAX_FABRICATION_SCALE,MIN_FABRICATION_SCALE,fabricationScaleFor,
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

// Keep a favorite's bytes in this browser (Cache Storage, by id), so it loads after a reload even when the fabrication
// service has forgotten it or is offline. Props built on this computer are already kept there.
export async function pinFabricationAsset(id){
  if(!validFabricationAsset(id))return false;
  if(await localPropBytes(id))return true;
  try{
    const response=await fetchFabrication('/assets/'+id);
    const bytes=Number(response.headers.get('Content-Length'));
    if(!response.ok||!bytes||bytes>MAX_FABRICATION_BYTES)return false;
    return await keepLocalProp(id,await response.arrayBuffer());
  }catch{return false}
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

// A text prop built without the Fabricator's panel, for a door room that furnishes itself (the desert market's episode places): on this
// computer when "Run AI on this computer" is on (mugs, balls, bushes and pines need no model), else by the fabrication service.
// Resolves to a ready mesh (about FABRICATION_MODEL_SIZE across) and the size the prompt suggests, or rejects when neither can build it.
// whether a text prop can be built right now: on this computer, or by the fabrication service the Fabricator's panel last reached
let serviceSeenUp=false;
export const fabricatorAvailable=()=>localTextProps()||serviceSeenUp;
const painted=styleFabricationMaterial(new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.86}),{fill:.3});
const glossyPaint=styleFabricationMaterial(painted.clone(),{fill:.3,gloss:true});
const plainPaint=new THREE.MeshStandardMaterial({color:0xc7bba3,roughness:.78,metalness:.11});
export function fabricationMesh(data){
  const mesh=new THREE.Mesh(fabricationGeometry(data),data.gloss||data.outlines?glossyPaint:data.colors?painted:plainPaint);
  mesh.castShadow=true;return mesh;
}
export async function fabricateTextProp(prompt,{signal}={}){
  prompt=String(prompt||'').replace(/\s+/g,' ').trim().slice(0,240);
  if(prompt.length<3)throw new Error('Describe the prop in a few words.');
  let asset=null,scale=1;
  if(localTextProps()){
    try{const built=await buildTextPropHere(prompt,{onlyHere:false});asset=built.asset;scale=built.scale||1}
    catch(error){if(!error.handOff)throw error}
  }
  if(!asset){
    let job=await api('/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,mode:'text'})});
    if(!/^[a-f0-9]{32}$/.test(job.id))throw new Error('The fabrication service returned an invalid job.');
    const until=Date.now()+180000;
    while(job.state==='working'){
      if(Date.now()>until||signal?.aborted)throw new Error('The fabricator took too long.');
      await new Promise(resolve=>setTimeout(resolve,400));
      job=await api('/jobs/'+job.id);
    }
    if(job.state!=='ready'||!validFabricationAsset(job.asset))throw new Error(job.error||'The prop could not be generated.');
    asset=job.asset;scale=Number.isFinite(job.scale)?job.scale:1;
  }
  const data=await fetchFabricationAsset(asset);
  return {mesh:fabricationMesh(data),asset,scale:Math.max(MIN_FABRICATION_SCALE,Math.min(MAX_FABRICATION_SCALE,scale))};
}

export function createFabricationPanel({canUse,startPreview,rotatePrint,announce,builtHere,library,playerName=()=>'Your'}){
  const input=document.getElementById('fabricationPrompt');
  const method=document.getElementById('fabricationMethod');
  const generate=document.getElementById('fabricationGenerate');
  const preview=document.getElementById('fabricationPreview');
  const rotate=document.getElementById('fabricationScreenRotate');
  const status=document.getElementById('fabricationStatus');
  const favorite=document.getElementById('fabricationFavorite');
  const tabs={history:document.getElementById('fabricationTabHistory'),favorites:document.getElementById('fabricationTabFavorites')};
  const libraryTitle=document.getElementById('fabricationLibraryTitle');
  const list=document.getElementById('fabricationList');
  let tab='history',assetPrompt='',loadToken=0;
  const unavailable=new Set();   // props that could not be loaded this session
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
    favorite.hidden=!asset;
    favorite.disabled=working;
    const starred=!!asset&&library.isFavorite(asset);
    favorite.textContent=starred?'★ Favorited':'☆ Favorite';
    favorite.setAttribute('aria-pressed',String(starred));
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
    working=true;asset=null;turn=0;loadToken++;message='Starting fabrication…';
    const prompt=input.value.trim();
    library.record(prompt);renderLibrary();draw();
    announce('Starting fabrication');
    try{
      let built=false;
      if(method.value==='text'&&localTextProps()){
        try{await buildHere(prompt);built=true}
        catch(error){if(!error.handOff||!serviceUp)throw error}
        if(!built){message='Handing the prop to the fabrication service…';draw()}
      }
      if(!built){
        const job=await api('/jobs',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({prompt,mode:method.value})});
        if(!/^[a-f0-9]{32}$/.test(job.id))throw new Error('The fabrication service returned an invalid job.');
        if(FABRICATION_PHASES.includes(job.phase))announce(job.phase);
        await finish(job);
      }
      assetPrompt=prompt;library.ready(prompt,asset,autoScale);
    }catch(error){message=error.message;library.fail(prompt,error.message);announce('Build failed')}
    finally{working=false;renderLibrary();draw()}
  };
  favorite.onclick=()=>{
    if(!asset||working)return;
    toggleFavorite({asset,prompt:assetPrompt||library.promptFor(asset)||input.value,scale:autoScale});
  };
  function toggleFavorite(entry){
    const result=library.toggleFavorite(entry);
    if(result==='full')message=`Favorites are full (${library.limit}). Remove one to add another.`;
    else if(result){message='Added to favorites.';void pinFabricationAsset(entry.asset)}
    else message='Removed from favorites.';
    renderLibrary();draw();
  }
  // Put a library entry back on the screen: its prompt in the box and, when it has a prop, that prop ready to preview.
  async function pick(entry){
    if(working||!canUse())return;
    input.value=entry.prompt;asset=null;turn=0;
    const token=++loadToken;
    if(!entry.asset){message='Press Generate to build this prompt.';renderLibrary();draw();return}
    message='Loading the prop…';draw();
    try{await fetchFabricationAsset(entry.asset)}
    catch{
      if(token!==loadToken)return;
      unavailable.add(entry.asset);
      message='That prop is no longer available. Use Regenerate to build it again.';
      renderLibrary();draw();return;
    }
    if(token!==loadToken||working||!canUse())return;
    unavailable.delete(entry.asset);
    asset=entry.asset;assetPrompt=entry.prompt;
    autoScale=entry.scale??fabricationScaleFor(entry.prompt);
    message='Prop loaded. Preview it in the fabrication bay.';
    announce('Ready to place',asset);
    renderLibrary();draw();
  }
  function regenerate(entry){
    if(working)return;
    unavailable.delete(entry.asset);
    input.value=entry.prompt;draw();
    if(!generate.disabled)generate.click();
  }
  function button(text,className,label,onclick){
    const b=document.createElement('button');
    b.type='button';b.className=className;b.textContent=text;
    if(label)b.setAttribute('aria-label',label);
    b.onclick=onclick;return b;
  }
  function renderLibrary(){
    const name=String(playerName()||'Your').trim();
    libraryTitle.textContent=name==='Your'?'Your '+tab:name+'’s '+tab;
    for(const [id,el] of Object.entries(tabs)){
      el.setAttribute('aria-selected',String(id===tab));el.classList.toggle('on',id===tab);
    }
    const rows=tab==='history'?library.history():library.favorites();
    const items=rows.map(entry=>{
      const li=document.createElement('li');
      const missing=entry.asset&&unavailable.has(entry.asset);
      const note=tab==='favorites'?(missing?'unavailable':''):
        missing?'unavailable':entry.state==='building'?'building…':entry.state==='failed'&&!entry.asset?'failed':entry.asset?'ready':'';
      const main=button(entry.prompt,'fab-entry','',()=>pick(entry));
      main.title=entry.prompt;
      if(note){const tag=document.createElement('small');tag.textContent=note;main.append(tag)}
      li.append(main);
      if(missing)li.append(button('Regenerate','fab-small','Regenerate '+entry.prompt,()=>regenerate(entry)));
      if(entry.asset&&entry.state!=='building'){
        const starred=library.isFavorite(entry.asset);
        const star=button(starred?'★':'☆','fab-star',(starred?'Remove from favorites: ':'Add to favorites: ')+entry.prompt,
          ()=>toggleFavorite({asset:entry.asset,prompt:entry.prompt,scale:entry.scale}));
        star.setAttribute('aria-pressed',String(starred));
        li.append(star);
      }
      return li;
    });
    if(!items.length){
      const li=document.createElement('li');li.className='fab-empty';
      li.textContent=tab==='history'?'Prompts you generate appear here.':'Star a finished prop to keep it here.';
      items.push(li);
    }
    list.replaceChildren(...items);
  }
  for(const [id,el] of Object.entries(tabs))el.onclick=()=>{tab=id;renderLibrary()};
  renderLibrary();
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
      renderLibrary();
      if(!refresh&&(checking||available))return;
      const revision=++statusRevision;
      if(refresh){available=false;asset=null;assets.clear()}
      checking=true;message='';draw();
      warmLocalPlanner();
      api('/status').then(result=>{
        if(revision!==statusRevision)return;
        serviceUp=result.available===true;serviceSeenUp=serviceUp;
        available=serviceUp||localTextProps();demo=result.demo===true;
        imageAvailable=result.imageAvailable===true||demo;
        openTextAvailable=result.openTextAvailable===true||localTextProps();
        method.querySelector('option[value="image"]').disabled=!imageAvailable;
        if(!imageAvailable)method.value='text';
        if(!available)message=result.hostRoomRequired?'Join the host’s game to use the fabricator.':offlineMessage();
      }).catch(()=>{
        if(revision!==statusRevision)return;
        serviceUp=false;serviceSeenUp=false;available=localTextProps();openTextAvailable=available;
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
