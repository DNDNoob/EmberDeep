// What stands in the threshold: still black water out to a violet-black distance, the Door Between behind you, a tall standing mirror with
// the crawler in it full length, and a marble slab for the writing. The models are the catalog's (src/assets/aritor-props.js); the person is
// the crowd's full model (shared-person.js), shown as the simple market person until its files are in, or where they cannot be.
//   createPlace(renderer) -> {scene, stand, slab, glass, show(self), turn(dt,on), compile(cam), dispose({keepBodies})->release()}
//     stand: the mirror's group (local -z is its front)   slab: {group,canvas,texture,face}   glass: the full-length picture's mesh
import * as THREE from 'three';
import {aritorDoorParts,standingMirror,writingSlab,MIRROR,SLAB,DOOR} from '../../assets/aritor-props.js';
import {catalogMesh} from '../../assets/aritor-kit.js';
import {loadBody} from '../../assets/shared-person.js';
import {HAIR_CUTS,loadFigureHair} from '../../assets/figure-hair.js';
import {BODIES} from './look.js';
import {createPicture} from './picture.js';
import {SLAB_SIZE} from './slab.js';

// where things stand: the player arrives at the origin facing -z, the door behind
export const DOOR_AT=1.7,MIRROR_AT=[0.66,-2.15],SLAB_AT=[-0.74,-2.15];
const VIOLET=0x1a1030;
export {recipeOf} from './picture.js';
const WATER_VERT='varying vec3 vAt;void main(){vec4 w=modelMatrix*vec4(position,1.);vAt=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const WATER_FRAG=`uniform float uTime;uniform vec3 uFar,uNear;varying vec3 vAt;
void main(){
  float d=length(vAt.xz-cameraPosition.xz);
  float r=sin(vAt.x*1.7+sin(vAt.z*.9+uTime*.21)*1.6+uTime*.33)*sin(vAt.z*2.3-uTime*.27+sin(vAt.x*.7)*1.3);
  float ring=pow(max(0.,r),12.)*exp(-d*.16);
  vec3 c=mix(uNear,uFar,smoothstep(3.,34.,d))+vec3(.05,.03,.11)*ring;
  gl_FragColor=vec4(c,mix(.82,1.,smoothstep(2.,14.,d)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SKY_FRAG=`uniform vec3 uFar;varying vec3 vAt;
void main(){
  float h=normalize(vAt-cameraPosition).y;
  vec3 c=mix(uFar,vec3(.0015,.001,.004),smoothstep(0.,.45,h))+vec3(.022,.008,.05)*exp(-pow(h/.06,2.));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createPlace(renderer){
  const scene=new THREE.Scene(),own=[];const keep=v=>{own.push(v);return v};
  scene.background=new THREE.Color(VIOLET).multiplyScalar(0.3);
  const uniforms={uTime:{value:0},uFar:{value:new THREE.Color(VIOLET)},uNear:{value:new THREE.Color(0x030208)}};
  const sky=new THREE.Mesh(keep(new THREE.SphereGeometry(60,24,16)),keep(new THREE.ShaderMaterial({uniforms,vertexShader:WATER_VERT,fragmentShader:SKY_FRAG,side:THREE.BackSide,depthWrite:false})));
  sky.renderOrder=-2;scene.add(sky);
  const water=new THREE.Mesh(keep(new THREE.PlaneGeometry(130,130).rotateX(-Math.PI/2)),keep(new THREE.ShaderMaterial({uniforms,vertexShader:WATER_VERT,fragmentShader:WATER_FRAG,transparent:true,depthWrite:false})));
  water.renderOrder=-1;scene.add(water);
  scene.add(new THREE.HemisphereLight(0x8a7ab8,0x0c0a14,1.5));
  const sun=new THREE.DirectionalLight(0xffe2c8,1.5),back=new THREE.DirectionalLight(0x8a6ad8,1.1);sun.position.set(1.5,3,2);back.position.set(-2,2,-3);scene.add(sun,back);

  // the door, its leaf standing open; the stands of the mirror and the slab; and all three again upside down, for the water to hold
  const solid=new THREE.Group();scene.add(solid);
  const parts=aritorDoorParts({}),first=catalogMesh(parts.frame),marble=first.children[0].material;keep(marble);keep(parts.frame);keep(parts.leaf);
  const mesh=g=>new THREE.Mesh(g,marble);
  const door=new THREE.Group();door.position.z=DOOR_AT;const leaf=mesh(parts.leaf);leaf.position.fromArray(parts.pivot);leaf.rotation.y=-1.75;door.add(mesh(parts.frame),leaf);
  const stand=new THREE.Group();stand.position.set(MIRROR_AT[0],0,MIRROR_AT[1]);stand.rotation.y=Math.PI-0.2;stand.add(mesh(keep(standingMirror())));
  const slabGroup=new THREE.Group();slabGroup.position.set(SLAB_AT[0],0,SLAB_AT[1]);slabGroup.rotation.y=Math.PI+0.2;slabGroup.add(mesh(keep(writingSlab())));
  solid.add(door,stand,slabGroup);
  const under=solid.clone();under.scale.y=-1;under.renderOrder=-3;scene.add(under);
  // the way back: a soft violet light standing in the doorway
  const glow=(()=>{const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(32,64,2,32,64,62);
    q.addColorStop(0,'rgba(190,160,255,.55)');q.addColorStop(1,'rgba(120,90,200,0)');g.fillStyle=q;g.fillRect(0,0,64,128);return keep(new THREE.CanvasTexture(c))})();
  const way=new THREE.Mesh(keep(new THREE.PlaneGeometry(DOOR.w,DOOR.h)),keep(new THREE.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})));
  way.position.set(0,DOOR.h/2+0.06,DOOR_AT);scene.add(way);

  // the slab's writing
  const canvas=document.createElement('canvas');[canvas.width,canvas.height]=SLAB_SIZE;
  const texture=keep(new THREE.CanvasTexture(canvas));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  const face=new THREE.Mesh(keep(new THREE.PlaneGeometry(SLAB.w,SLAB.w*SLAB_SIZE[1]/SLAB_SIZE[0])),keep(new THREE.MeshBasicMaterial({map:texture,toneMapped:false})));
  face.position.set(0,SLAB.y,SLAB.face);face.rotation.y=Math.PI;slabGroup.add(face);

  // the glass: the person in a little dim room of their own, drawn to a picture (picture.js)
  const picture=createPicture(renderer);
  const glass=new THREE.Mesh(keep(new THREE.PlaneGeometry(MIRROR.w,MIRROR.h)),keep(new THREE.MeshBasicMaterial({map:picture.texture})));
  glass.position.set(0,MIRROR.y,MIRROR.face);glass.rotation.y=Math.PI;stand.add(glass);

  let gone=false;
  /** Once a frame: the person breathes and turns slowly. on: the glass is being looked at (not behind the face page). */
  function turn(dt,on){uniforms.uTime.value+=dt;glass.visible=on;picture.turn(dt,on)}

  return {scene,stand,slab:{group:slabGroup,canvas,texture,face},glass,door,show:picture.show,turn,
    get person(){return picture.person},get body(){return picture.body},
    /** Compiles the threshold's shaders, against the screen and the glass, without holding up the game; the bodies' files follow. */
    async compile(cam){
      const was_=renderer.getRenderTarget(),jobs=[];
      try{renderer.setRenderTarget(null);jobs.push(renderer.compileAsync(scene,cam))}finally{renderer.setRenderTarget(was_)}
      jobs.push(picture.compile());await Promise.all(jobs);
      for(const b of BODIES)if(!gone)loadBody('aritor-'+b.id)
      // and every hairstyle, one at a time, so a pick shows on the figure at once
      const idle=globalThis.requestIdleCallback||(fn=>setTimeout(fn,200)),rest=[...HAIR_CUTS],next=()=>{const s=rest.shift();if(s&&!gone)loadFigureHair(s).catch(()=>{}).then(()=>idle(next))};idle(next);
    },
    /** keepBodies: the city that stays is drawn from these files too, so their place on the graphics card is kept until the returned
     *  release() is called (when the whole room is left). */
    dispose({keepBodies=false}={}){
      gone=true;const release=picture.dispose({keepBodies});
      for(const v of own){v.dispose?.()}
      return release;
    }};
}
