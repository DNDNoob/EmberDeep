// Puts the island together and draws it: createIsland() prepares everything step by step, render() draws one frame with its own light and camera pipeline.
import * as THREE from 'three';
import {generateTerrain} from './terrain-gen.js';
import {livePasses,rt} from './gpu.js';
import {createSky} from './sky.js';
import {createLight} from './light.js';
import {createTextures,createCaustics} from './textures.js';
import {createTerrain,terrainMaps} from './terrain.js';
import {createOcean} from './ocean.js';
import {createPost} from './post.js';
import {scatter} from './scatter.js';
import {createPlants} from './plants.js';
import {createFalls} from './falls.js';
import {createIsles} from './isles.js';
import {createFauna} from './fauna.js';
import {createHerds} from './herds.js';
import {createProps} from './props.js';
import {generateCave} from './cave-gen.js';
import {createCave,CAVE_LAYER} from './cave.js';

export const QUALITY={
  low:{pano:[2048,512],steps:45,noise:64,tex:512,shadow:1024,fft:128,ssr:0,ao:false,shaft:10,scale:0.75,taps:6,plants:0.35},
  medium:{pano:[4096,1024],steps:70,noise:96,tex:1024,shadow:2048,fft:128,ssr:16,ao:true,shaft:14,scale:0.85,taps:9,plants:0.65},
  high:{pano:[8192,1536],steps:110,noise:128,tex:1024,shadow:2048,fft:256,ssr:28,ao:true,shaft:20,scale:1,taps:12,plants:1},
};
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0}return r};

export async function createIsland({renderer,quality='high',seed=7,terrain=null,hollow=null,progress=()=>{},pause=()=>new Promise(r=>setTimeout(r)),slice=()=>24,overrides={}}){
  const Q={...QUALITY[quality],...overrides},W={Q,time:0,frame:0};
  let last=performance.now();const breathe=async(p,label)=>{if(performance.now()-last>slice()){progress(p,label);await pause();last=performance.now()}};
  const T=W.T=terrain||await generateTerrain(seed,{tick:p=>breathe(p*0.35,'land')});
  const inside=hollow||await generateCave(seed,{ground:T.heightAt,tick:p=>breathe(0.35,'land')});W.hollow=inside;
  // the renderer belongs to the game: borrow it between begin() and end(), and hand it back as it was
  const was={on:false,color:new THREE.Color()};
  const begin=()=>{if(was.on)return;was.on=true;was.auto=renderer.autoClear;was.tone=renderer.toneMapping;was.alpha=renderer.getClearAlpha();renderer.getClearColor(was.color);was.target=renderer.getRenderTarget();renderer.autoClear=false;renderer.toneMapping=THREE.NoToneMapping},
    end=()=>{if(!was.on)return;was.on=false;renderer.autoClear=was.auto;renderer.toneMapping=was.tone;renderer.setClearColor(was.color,was.alpha);renderer.setRenderTarget(was.target)};
  // a breath in the middle of building: the renderer goes back to the game meanwhile
  const ease=async()=>{end();await breathe(0.5,'plants');begin()};
  // compile the full-screen passes made so far without holding up the page. A shader is built differently for the screen and for a picture, so
  // aim at a picture as the passes do, or everything prepared here is thrown away and built again on first use
  const compile=async()=>{if(!renderer.compileAsync)return;const c=new THREE.OrthographicCamera(),L=[],into=rt(4,4);renderer.setRenderTarget(into);for(const p of livePasses()){if(p.warm)continue;p.warm=true;L.push(renderer.compileAsync(p.scene,c).catch(()=>{}))}end();await Promise.all(L);into.dispose();begin()};
  begin();
  const light=W.light=createLight(Q.shadow),U=light.U,maps=W.maps=terrainMaps(T);
  const sky=W.sky=createSky(renderer,{width:Q.pano[0],height:Q.pano[1],steps:Q.steps,noise:Q.noise,seed:5});
  const tex=W.tex=createTextures(renderer,Q.tex);await compile();
  for(let i=0;i<tex.count;i++){tex.bake(i);end();await breathe(0.36+0.08*i/tex.count,'ground');begin()}
  for(let z=0;z<sky.noiseSlices;z++){sky.bakeNoise(z);if((z&3)===3){end();await breathe(0.44+0.04*z/sky.noiseSlices,'sky');begin()}}
  await ease();const caus=createCaustics(renderer,512);
  const scene=W.scene=new THREE.Scene(),shadowScene=W.shadowScene=new THREE.Scene(),wet=W.wet=new THREE.Scene();
  for(const s of [scene,shadowScene,wet])s.matrixWorldAutoUpdate=true;
  const ground=W.ground=createTerrain({maps,light,textures:tex,caustic:caus.texture,cell:0.25});await ease();scene.add(ground.mesh);shadowScene.add(ground.shadow);
  const ocean=W.ocean=createOcean(renderer,{light,maps,n:Q.fft,ssr:Q.ssr,levels:10,cell:0.25});await ease();wet.add(ocean.mesh);
  const post=W.post=createPost(renderer,{light,ao:Q.ao,shaftSteps:Q.shaft});
  U.uEnv.value=sky.env.texture;
  end();const life=W.life=await scatter(T,maps,{seed,density:Math.min(1,Q.plants+0.15),tick:()=>breathe(0.5,'plants')});await breathe(0.5,'plants');begin();
  const plants=W.plants=createPlants(renderer,{light,maps,textures:tex,items:life.items,quality:Q.plants,scene,shadowScene});
  await compile();ocean.paint();await ease();plants.paint();await ease();
  {let i=0;for(const _ of plants.build()){void _;end();await breathe(0.5+0.25*Math.min(1,i++/120),'plants');begin()}}
  W.beforeShadow=(i,c)=>plants.shadow(i,c);W.beforeView=c=>plants.view(c,eye);
  await ease();const falls=createFalls({light,foam:ocean.foam,wet}),isles=createIsles({light,scene});await ease();const props=W.props=createProps({light,maps,textures:tex,T,scene,shadowScene,wet});await ease();const fauna=W.fauna=createFauna({light,T,scene,wet,life});await ease();const herds=W.herds=createHerds({light,T,scene,shadowScene,wet});await ease();const cave=W.cave=createCave({light,textures:tex,maps,cave:inside,scene,shadowScene,wet});
  // plain three.js lights, only for guests made of standard materials (other players)
  const key=new THREE.DirectionalLight(0xffffff,1),fill=new THREE.HemisphereLight(0xffffff,0x887755,1);W.guestLights=[key,key.target,fill];
  // An hour of the day is a sun elevation and azimuth in degrees (azimuth 0 looks at the peak, 90 is to its right). `now` is what lights the
  // island, `next` the hour whose sky is being painted; once it is ready the two melt into each other.
  const MOON=new THREE.Vector3(-0.45,0.62,0.55).normalize(),V3=()=>new THREE.Vector3();
  const hour=(el,az)=>{const e=el*Math.PI/180,a=az*Math.PI/180,night=Math.min(1,Math.max(0,(-el-2)/8));return {el,az,night,lamp:Math.min(1,Math.max(0,(9-el)/10)),sun:new THREE.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)),day:el>-3}};
  const capture=h=>{h.sunCol=sky.sunCol.clone();h.moonCol=sky.moonCol.clone();h.sh=sky.sh.map(v=>v.clone());h.key=h.day?h.sun:MOON;h.keyCol=h.day?h.sunCol:h.moonCol;return h};
  const mixDir=(a,b,k,o)=>{o.copy(a).lerp(b,k);if(o.lengthSq()<1e-4)o.y=1;return o.normalize()};
  let now=null,next=null,mix=1,seenPaint=0;const seen={sun:V3(),sunCol:V3(),moonCol:V3()};
  const relight=()=>{
    const a=now,b=next&&mix<1?next:now,k=mix<1?mix*mix*(3-2*mix):1,L=(x,y,o)=>o.copy(x).lerp(y,k);
    for(let i=0;i<9;i++)L(a.sh[i],b.sh[i],U.uSH.value[i]);
    if(a.day===b.day){mixDir(a.key,b.key,k,U.uSunDir.value);L(a.keyCol,b.keyCol,U.uSunCol.value)}
    else{const q=k<0.5?a:b;U.uSunDir.value.copy(q.key);U.uSunCol.value.copy(q.keyCol).multiplyScalar(Math.abs(k*2-1))}
    mixDir(a.sun,b.sun,k,seen.sun);L(a.sunCol,b.sunCol,seen.sunCol);L(a.moonCol,b.moonCol,seen.moonCol);W.night=a.night+(b.night-a.night)*k;W.lampK=a.lamp+(b.lamp-a.lamp)*k;sky.look(seen.sun,seen.sunCol,seen.moonCol,W.night);
    {const n=W.night;if(n>0)U.uSH.value[0].x+=0.0045*n,U.uSH.value[0].y+=0.0065*n,U.uSH.value[0].z+=0.0095*n}const c=U.uSunCol.value,s0=U.uSH.value[0];key.position.copy(U.uSunDir.value).multiplyScalar(100);key.color.setRGB(c.x,c.y,c.z);W.keyK=Math.PI;const q=0.282095*Math.PI;fill.color.setRGB(s0.x*q,s0.y*q,s0.z*q);fill.groundColor.copy(fill.color).multiplyScalar(0.45);
  };
  const aim=h=>{sky.setSun(h.sun,MOON,0.055*h.night);sky.begin(now?9:5);return h};
  // at once, behind the loading screen
  W.setHour=async(el,az)=>{begin();now=aim(hour(el,az));for(;;){const quiet=slice()<12,d=sky.step(quiet?1:4,quiet);if(d){if(quiet){end();await sky.reading;begin()}break}end();await breathe(0.8+0.2*sky.part,'sky');begin()}capture(now);next=null;mix=1;relight();end()};
  // during play: a few tiles of the new sky each frame, then a slow change of light
  W.goHour=(el,az)=>{W.ask=hour(el,az)};
  W.changing=()=>!!W.ask||!!next;
  const advance=W.advance=dt=>{
    if(W.ask&&!next){if(sky.fade<1)sky.fadeTime=1;else{next=aim(W.ask);W.ask=null;mix=1;sky.fadeTime=5}}
    if(next&&sky.busy){if(sky.step(W.skyRate||4)){capture(next);mix=0}}
    else if(next){mix=Math.min(1,mix+dt/5);if(mix>=1){now=next;next=null;seenPaint=sky.painted}relight()}
    else if(!W.ask){sky.drift(dt);if(seenPaint!==sky.painted){for(let i=0;i<9;i++)now.sh[i].lerp(sky.sh[i],1-Math.exp(-dt/3));relight()}}
    sky.tick(dt,W.time);
  };
  const invVP=new THREE.Matrix4(),VP=new THREE.Matrix4(),prev=new THREE.Matrix4(),prj=new THREE.Matrix4(),jit=new THREE.Vector2(),look=new THREE.Vector3(),eye=new THREE.Vector3(),cp=new THREE.Vector3();
  W.updaters=[];
  W.render=(cam,dt,width,height,target=null)=>{
    begin();const w=Math.max(8,Math.round(width*Q.scale)),h=Math.max(8,Math.round(height*Q.scale));post.resize(w,h);
    W.time+=dt;W.frame++;const t=W.time;U.uTime.value=t;U.uFrame.value=W.frame;
    advance(dt);
    cam.updateMatrixWorld();eye.setFromMatrixPosition(cam.matrixWorld);cam.getWorldDirection(look);U.uCamPos.value.copy(eye);
    prj.copy(cam.projectionMatrix);VP.multiplyMatrices(prj,cam.matrixWorldInverse);invVP.copy(VP).invert();
    const n=W.frame%16+1;jit.set(halton(n,2)-0.5,halton(n,3)-0.5);if(W.still)jit.set(0,0);
    ground.at.set(eye.x,eye.z);ocean.at.set(eye.x,eye.z);
    cave.update(eye,dt);const sealed=cave.sealed&&!W.shadowAll,lay=cam.layers.mask;if(!sealed){caus.update(t);ocean.update(t)}
    props.update(t,W.lampK??0);U.uNight.value=W.night??0;fauna.update(W.night??0);herds.update(dt,t,eye,W.night??0);post.passes.pS.u.uOpen.value=cave.open;cave.U.uRes.value.set(w,h);for(const f of W.updaters)f(dt,t,cam,eye,look);
    // guests are lit by plain lights, which do not know about rock: dim them by hand
    key.intensity=(W.keyK||0)*cave.open;fill.intensity=0.25+0.75*cave.open;
    // sun shadows: the far cascades refresh less often
    renderer.setRenderTarget(light.target);if(W.frame<4||W.shadowAll){renderer.clear(true,true,false)}   // the shadow atlas does not change with the picture's size
    for(let i=0;i<4&&!sealed;i++){
      if(!(i<2||W.shadowAll||W.frame<4||(i===2?W.frame%(Q.plants<0.5?4:2)===0:W.frame%(Q.plants<0.5?9:5)===1)))continue;
      light.fit(i,eye,look);const c=light.cams[i],s=light.size;light.target.viewport.set((i&1)*s,(i>>1)*s,s,s);light.target.scissor.copy(light.target.viewport);light.target.scissorTest=true;
      renderer.setRenderTarget(light.target);renderer.clear(false,true,false);W.beforeShadow?.(i,c,light);renderer.render(shadowScene,c);
    }
    light.target.scissorTest=false;
    // jitter the lens by part of a pixel; the temporal pass gathers the samples
    cam.projectionMatrix.elements[8]+=jit.x*2/w;cam.projectionMatrix.elements[9]+=jit.y*2/h;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const jVP=cp.x!==undefined?new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse):VP,jInv=jVP.clone().invert();
    const A=post.T.A,B=post.T.B;renderer.setRenderTarget(A);renderer.clear(true,true,false);if(sealed)cam.layers.set(CAVE_LAYER);else{sky.draw(A,jInv,eye);W.beforeView?.(cam)}renderer.setRenderTarget(A);renderer.render(scene,cam);cam.layers.mask=lay;if(W.guests?.())renderer.render(W.guestScene,cam);
    post.afterOpaque(cam,jInv);
    ocean.U.uScene.value=A.texture;ocean.U.uDepth.value=A.depthTexture;ocean.U.uInvVP.value.copy(jInv);ocean.U.uVP.value.copy(jVP);ocean.U.uRes.value.set(w,h);
    falls.U.uScene.value=A.texture;falls.U.uDepth.value=A.depthTexture;falls.U.uInvVP.value.copy(jInv);falls.U.uVP.value.copy(jVP);falls.U.uRes.value.set(w,h);
    cave.U.uScene.value=A.texture;cave.U.uDepth.value=A.depthTexture;cave.U.uInvVP.value.copy(jInv);cave.U.uVP.value.copy(jVP);cave.U.uRes.value.set(w,h);
    renderer.setRenderTarget(B);if(sealed)cam.layers.set(CAVE_LAYER);renderer.render(wet,cam);cam.layers.mask=lay;
    cam.projectionMatrix.copy(prj);cam.projectionMatrixInverse.copy(prj).invert();
    post.finish(dt,t,prev,jit,target);prev.copy(VP);end();
  };
  // Get everything the first frame needs onto the graphics card in small steps: shaders compiled in the background, then each mesh drawn once
  // on its own into a tiny picture, so walking in does not stall.
  W.warm=async cam=>{
    begin();post.resize(320,180);const tiny=rt(4,4,{depthBuffer:true}),jobs=[];
    if(renderer.compileAsync){
      const add=(what,into,target)=>{renderer.setRenderTarget(target);jobs.push(renderer.compileAsync(what,cam,into).catch(()=>{}))},rest=async()=>{if(performance.now()-last>slice()){end();await pause();last=performance.now();begin()}};
      // one material at a time: a whole scene in one call holds the page for most of a second
      for(const s of [scene,shadowScene,wet]){const seen=new Set(),L=[];s.traverse(m=>{if(m.isMesh&&!seen.has(m.material)){seen.add(m.material);L.push(m)}});for(const m of L){add(m,s,s===shadowScene?light.target:post.T.A);await rest()}}
      for(const p of livePasses()){add(p.scene,null,post.T.A);await rest()}
      add(post.last,null,null);end();await Promise.all(jobs);begin()}
    const L=9,eyeL=cam.layers.mask;
    for(const s of [scene,shadowScene,wet]){const list=[];s.traverse(m=>{if(m.isMesh)list.push(m)});
      for(const m of list){const k=[m.layers.mask,m.frustumCulled,m.visible];m.layers.set(L);m.frustumCulled=false;m.visible=true;cam.layers.set(L);renderer.setRenderTarget(tiny);renderer.render(s,cam);m.layers.mask=k[0];m.frustumCulled=k[1];m.visible=k[2];cam.layers.mask=eyeL;end();await breathe(0.99,'sky');begin()}}
    tiny.dispose();end();
  };
  W.dispose=()=>{for(const d of [light,sky,tex,caus,ocean,post,falls,isles,props,fauna,herds,cave])d.dispose();for(const m of Object.values(maps))m.dispose?.();ground.geo.dispose();ground.mesh.material.dispose();ground.shadow.material.dispose();W.plants?.dispose();end()};
  end();W.begin=begin;W.end=end;
  return W;
}
