// The mirror's own little photo studio: a lifelike head (src/assets/lifelike-head.js) in front of a dim room, lit like a portrait and drawn to
// a picture of its own. The mirror shows that picture on its glass, so the face gets soft shadows, smooth edges and good light without any
// of it costing the rest of the game, and only while someone stands at the mirror.
import * as THREE from 'three';
import {lifelikeHeadModel} from './assets/lifelike-head.js';
import {defaultFace} from './player-face.js';

// What the skin, eyes and hair reflect: a big warm window up and to one side, a cool one behind, a low bounce. Painted once.
let room=null;
function studioLight(){
  if(room)return room;
  const w=128,h=64,d=new Uint16Array(w*h*4),half=THREE.DataUtils.toHalfFloat,v=new THREE.Vector3();
  const lobes=[[[-.62,.52,.62],9,[2.4,2.15,1.85]],[[.86,.18,.44],7,[.42,.50,.66]],[[.55,.42,-.72],10,[1.1,1.25,1.5]],[[-.7,.3,-.65],10,[.9,.75,.55]],[[0,-.8,.6],3,[.30,.21,.15]],[[-.40,.50,.77],160,[14,12.5,10.5]],[[.52,.30,.80],220,[3.2,3.8,4.6]]]
    .map(([p,k,c])=>[new THREE.Vector3(...p).normalize(),k,c]);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const el=((y+.5)/h-.5)*Math.PI,az=((x+.5)/w-.5)*2*Math.PI,i=(y*w+x)*4;v.set(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az));
    const up=v.y*.5+.5,c=[.10+.06*up,.10+.08*up,.10+.11*up];
    for(const [p,k,q] of lobes){const f=Math.max(0,v.dot(p))**k;for(let j=0;j<3;j++)c[j]+=q[j]*f}
    for(let j=0;j<3;j++)d[i+j]=half(c[j]);d[i+3]=half(1);
  }
  room=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.HalfFloatType,THREE.EquirectangularReflectionMapping);
  room.magFilter=room.minFilter=THREE.LinearFilter;room.colorSpace=THREE.LinearSRGBColorSpace;room.needsUpdate=true;return room;
}
// The bunk room behind the player, far out of focus: dark panels, two warm lamps and the pale shape of a bunk.
function backdrop(){
  const c=document.createElement('canvas');c.width=512;c.height=448;const g=c.getContext('2d');g.scale(4,4);const blob=(x,y,r,color)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,color);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,128,112)};
  const s=g.createLinearGradient(0,0,0,112);s.addColorStop(0,'#4a4a3c');s.addColorStop(.6,'#39402f');s.addColorStop(1,'#262b26');g.fillStyle=s;g.fillRect(0,0,128,112);
  blob(30,6,34,'rgba(255,206,140,.55)');blob(98,2,26,'rgba(255,206,140,.40)');blob(108,64,34,'rgba(86,110,104,.55)');blob(14,76,30,'rgba(112,84,58,.45)');blob(64,58,60,'rgba(108,112,86,.45)');
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
/** renderer: the game's. width and height are the picture's size in pixels. The head's files must already be loaded. */
export function createStudio(renderer,width,height){
  const target=new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType,samples:4});
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(13.2,width/height,.3,4);
  scene.background=backdrop();scene.environment=studioLight();scene.environmentIntensity=.55;
  const key=new THREE.DirectionalLight(0xfff0de,1.9),rim=new THREE.DirectionalLight(0xcfe0ff,1.5),warm=new THREE.DirectionalLight(0xffc890,.8);
  key.position.set(-.62,.92,.95);rim.position.set(.8,.75,-.75);warm.position.set(-.9,.5,-.6);
  key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.radius=5;key.shadow.bias=-.0004;key.shadow.normalBias=.0012;
  Object.assign(key.shadow.camera,{left:-.34,right:.34,top:.26,bottom:-.34,near:.5,far:2.4});
  for(const l of [key,rim,warm]){l.target.position.set(0,.26,.02);scene.add(l,l.target)}
  const head=lifelikeHeadModel(defaultFace()),pivot=new THREE.Group();pivot.add(head);scene.add(pivot);
  const shot={fov:13.2,at:.268,dist:1.55};
  return {
    texture:target.texture,head,scene,
    setFace:face=>head.userData.setFace(face),
    setCloth:hex=>head.userData.setCloth(hex),
    view:o=>Object.assign(shot,o),
    /** turn: radians the head is turned; look: where the eyes go, [x,y] */
    render(t,{turn=0,look=null}={}){
      camera.fov=shot.fov;camera.position.set(0,shot.at+.012,shot.dist);camera.lookAt(0,shot.at,0);camera.updateProjectionMatrix();
      pivot.rotation.y=turn;head.userData.pose(t,{look:look||[-turn*.55,0]});
      const old={target:renderer.getRenderTarget(),shadow:renderer.shadowMap.enabled,type:renderer.shadowMap.type,auto:renderer.autoClear,update:renderer.shadowMap.autoUpdate};
      renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=true;renderer.autoClear=true;renderer.setRenderTarget(target);
      try{renderer.render(scene,camera)}
      finally{renderer.setRenderTarget(old.target);renderer.shadowMap.enabled=old.shadow;renderer.shadowMap.autoUpdate=old.update;renderer.autoClear=old.auto}
    },
    /** Compiles the head's shaders ahead of its first picture, without holding up the game. */
    async prepare(){
      const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.enabled;
      renderer.shadowMap.enabled=true;renderer.setRenderTarget(target);
      let done;try{done=renderer.compileAsync(scene,camera)}finally{renderer.setRenderTarget(old);renderer.shadowMap.enabled=shadow}
      await done;
    },
    dispose(){target.dispose()}
  };
}
