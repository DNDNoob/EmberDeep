// The journal's sitting room: draws one of the game's own models under plain studio light into a small off-screen target, reads the
// pixels back and hands them to sketch.js. game.js gives it the renderer and a way to build a model; the journal itself never imports
// this file. One sketch at a time, in idle time, compiled ahead, with every renderer setting put back, and each picture kept for the
// session.
import * as THREE from 'three';
import {inkSketch} from './sketch.js';
import {idle} from './ink.js';
import {hashStr} from '../lib/rng.js';

const W=440,H=550,STOP=Symbol('book shut');

// getRenderer: hands back the game's renderer. model(spec) → {object, frame:'bust'|'full', dispose()} or a promise of it, or null.
// returns sketch(key,spec,alive): a promise of a finished canvas, of null when it cannot be drawn, or of undefined when alive() turned
// false part way (the book was shut): nothing more is done then, and it can be asked for again
export function createSketcher(getRenderer,model){
  const cache=new Map();let line=Promise.resolve(),stage=null;
  const pause=()=>new Promise(ok=>(typeof requestIdleCallback==='function'?requestIdleCallback(ok,{timeout:250}):setTimeout(ok,30)));

  function set(){
    if(stage)return stage;
    const scene=new THREE.Scene();
    const sky=new THREE.HemisphereLight(0xfff4e4,0x6a5a4a,1.5);scene.add(sky);
    const key=new THREE.DirectionalLight(0xfff0dc,2.6);key.position.set(-2.2,3,2.4);scene.add(key);
    const fill=new THREE.DirectionalLight(0xdfe6ff,0.7);fill.position.set(2.6,0.8,1.6);scene.add(fill);
    const rt=new THREE.WebGLRenderTarget(W,H,{samples:4});rt.texture.colorSpace=THREE.SRGBColorSpace;
    const flat=new THREE.WebGLRenderTarget(W,H);
    return stage={scene,sky,key,fill,camera:new THREE.PerspectiveCamera(22,W/H,0.05,100),rt,flat,
      normal:new THREE.MeshNormalMaterial({side:THREE.DoubleSide}),depth:new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})};
  }
  // everything of the renderer's that a shot changes is put back before anyone else can draw
  function borrowed(fn){
    const renderer=getRenderer();
    const was={target:renderer.getRenderTarget(),color:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate};
    try{renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;return fn()}
    finally{renderer.setRenderTarget(was.target);renderer.setClearColor(was.color,was.alpha);renderer.autoClear=was.auto;renderer.shadowMap.autoUpdate=was.shadow}
  }
  function aim(object,frame){
    const {camera}=set();
    object.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(object),size=box.getSize(new THREE.Vector3()),mid=box.getCenter(new THREE.Vector3());
    if(box.isEmpty())return false;
    const half=Math.tan(camera.fov*Math.PI/360),bust=frame==='bust';
    // a bust is head and shoulders; anything else, all of it
    const tall=bust?size.y*0.27:size.y,wide=bust?size.y*0.26:Math.max(size.x,size.z*0.8);
    const dist=Math.max(tall*1.12/2/half,wide*1.08/2/half/camera.aspect)+(bust?size.y*0.08:Math.max(size.x,size.z)*0.5);
    const y=bust?box.max.y-half*(dist-size.y*0.06)*2*0.44:mid.y;
    camera.position.set(mid.x,y+dist*(bust?0.03:0.08),mid.z+dist);camera.lookAt(mid.x,y,mid.z);camera.near=Math.max(0.02,dist/50);camera.far=dist*6+10;camera.updateProjectionMatrix();
    return true;
  }
  // a face is lit from the front and a little to one side; a creature from high on the side, so its shape reads
  function light(face){
    const {sky,key,fill}=set();
    sky.intensity=face?1.8:1.5;key.intensity=face?2:2.6;fill.intensity=face?1.1:0.7;
    key.position.set(...(face?[-1,1,3]:[-2.2,3,2.4]));fill.position.set(...(face?[2.2,0.6,2.4]:[2.6,0.8,1.6]));
  }
  // The simple market figure has eyes but no brows or mouth: they are put on for the drawing alone.
  function features(object){
    let parts=null;object.traverse(o=>{parts??=o.userData.parts?.head?o.userData.parts:null});
    if(!parts)return ()=>{};
    const box=new THREE.BoxGeometry(1,1,1),ink=new THREE.MeshStandardMaterial({color:0x2a160e,roughness:1});
    const added=[[-0.037,0.152,0.115,0.036,0.008,0.14],[0.037,0.152,0.115,0.036,0.008,-0.14],[0,0.06,0.104,0.038,0.007,0]].map(([x,y,z,sx,sy,turn])=>{
      const m=new THREE.Mesh(box,ink);m.position.set(x,y,z);m.scale.set(sx,sy,0.012);m.rotation.z=turn;parts.head.add(m);return m});
    return ()=>{for(const m of added)parts.head.remove(m);box.dispose();ink.dispose()};
  }
  // Which pixels are skin, for the drawing to keep faces clean: skin white, all else black (cut-out cards keep their holes). The
  // shared bodies name their skin materials; the market figure carries its colors in its points.
  function skinMask(object,skin){
    const made=[],was=[],tone=new THREE.Color(skin);
    const plain=(m,white)=>new THREE.MeshBasicMaterial({color:white?0xffffff:0,side:m.side,map:!white&&m.alphaTest>0?m.map:null,alphaTest:white?0:m.alphaTest});
    const painted=m=>new THREE.ShaderMaterial({side:m.side,vertexColors:true,uniforms:{skin:{value:tone}},
      vertexShader:'uniform vec3 skin;varying float v;void main(){v=step(distance(color,skin),0.02);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying float v;void main(){gl_FragColor=vec4(vec3(v),1.0);}'});
    object.traverse(o=>{
      if(!o.isMesh)return;
      const m=[o.material].flat()[0],one=m.vertexColors&&o.geometry.attributes.color&&!o.isSkinnedMesh?painted(m):plain(m,/^(hand)?skin$/.test(m.name));
      was.push([o,o.material]);made.push(one);o.material=one;
    });
    return ()=>{for(const [o,m] of was)o.material=m;for(const m of made)m.dispose()};
  }
  // Some drivers only finish a program when it is first drawn, so before the real shot each part is drawn alone (into one pixel), with
  // its pictures sent to the card one at a time: the cost comes in small pieces.
  async function prime(s,object,go){
    const parts=[];object.traverse(o=>{if(o.isMesh&&o.visible)parts.push(o)});
    for(const o of parts)for(const m of [o.material].flat())for(const k of ['map','normalMap','roughnessMap','metalnessMap'])if(m[k]?.image){await pause();go();getRenderer().initTexture(m[k])}
    if(parts.length>24)return;
    try{
      for(const one of parts){
        for(const o of parts)o.visible=o===one;
        await pause();go();
        borrowed(()=>{const R=getRenderer();s.rt.scissorTest=true;s.rt.scissor.set(0,0,1,1);R.setRenderTarget(s.rt);R.render(s.scene,s.camera)});
      }
    }finally{s.rt.scissorTest=false;for(const o of parts)o.visible=true}
  }
  async function shoot(made,go){
    const s=set(),turn=new THREE.Group();turn.add(made.object);turn.rotation.y=made.turn??(made.frame==='bust'?0.36:0.42);s.scene.add(turn);
    const undress=features(made.object),wait=async()=>{await pause();go()};
    let unmask=null;
    try{
      light(made.frame==='bust');
      made.object.traverse(o=>{o.frustumCulled=false});
      if(!aim(turn,made.frame))return null;
      // compile first, against the targets it will really be drawn into
      for(const [target,material] of [[s.rt,null],[s.flat,s.normal],[s.flat,s.depth]]){
        const ready=borrowed(()=>{getRenderer().setRenderTarget(target);s.scene.overrideMaterial=material;try{return getRenderer().compileAsync(s.scene,s.camera)}finally{s.scene.overrideMaterial=null}});
        await ready;await wait();
      }
      await prime(s,made.object,go);
      const out={w:W,h:H};
      async function take(name,target,material){
        await wait();
        borrowed(()=>{const R=getRenderer();R.setRenderTarget(target);R.setClearColor(0x000000,0);s.scene.overrideMaterial=material;try{R.clear();R.render(s.scene,s.camera)}finally{s.scene.overrideMaterial=null}});
        const px=new Uint8Array(W*H*4);
        const read=borrowed(()=>getRenderer().readRenderTargetPixelsAsync(target,0,0,W,H,px));
        await read;
        // the card's rows run bottom to top
        const up=new Uint8Array(W*H*4);for(let y=0;y<H;y++)up.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);
        out[name]=up;
      }
      await take('color',s.rt,null);await take('normal',s.flat,s.normal);await take('depth',s.flat,s.depth);
      if(made.skin!=null){
        await wait();unmask=skinMask(made.object,made.skin);
        const ready=borrowed(()=>{getRenderer().setRenderTarget(s.flat);return getRenderer().compileAsync(s.scene,s.camera)});
        await ready;
        await take('skin',s.flat,null);
      }
      return out;
    }finally{unmask?.();undress();turn.remove(made.object);s.scene.remove(turn)}
  }
  async function make(key,spec,alive){
    const go=()=>{if(!alive())throw STOP};
    function* watched(steps){for(;;){go();const s=steps.next();if(s.done)return s.value;yield}}
    let made=null;
    try{
      await pause();go();
      made=await model(spec);if(!made)return null;
      go();
      const shot=await shoot(made,go);if(!shot)return null;
      return await idle(watched(inkSketch(shot,{seed:hashStr(key)%100000,fade:made.frame==='bust'?'bust':'foot',skin:made.skin})),{budget:14});
    }catch(e){
      if(e===STOP){cache.delete(key);return undefined}
      console.warn('journal sketch:',key,e);return null;
    }
    finally{made?.dispose?.()}
  }
  return function sketch(key,spec,alive=()=>true){
    if(!cache.has(key)){const p=line.then(()=>make(key,spec,alive));line=p.catch(()=>null);cache.set(key,p)}
    return cache.get(key);
  };
}
