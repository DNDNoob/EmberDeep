// What stands in the threshold: still black water out to a violet-black distance, the Door Between behind you, a tall standing mirror with
// the crawler in it full length, and a marble slab for the writing. The models are the catalog's (src/assets/aritor-props.js); the person is
// the crowd's full model (shared-person.js), shown as the simple market person until its files are in, or where they cannot be.
//   createPlace(renderer) -> {scene, stand, slab, glass, show(self), turn(dt,on), compile(cam), dispose({keepBodies})->release()}
//     stand: the mirror's group (local -z is its front)   slab: {group,canvas,texture,face}   glass: the full-length picture's mesh
import * as THREE from 'three';
import {aritorDoorParts,standingMirror,writingSlab,MIRROR,SLAB,DOOR} from '../../assets/aritor-props.js';
import {catalogMesh} from '../../assets/aritor-kit.js';
import {sharedPersonModel,loadBody,releaseBody} from '../../assets/shared-person.js';
import {HAIR_CUTS,loadFigureHair} from '../../assets/figure-hair.js';
import {personRecipe} from '../../assets/aritor-people.js';
import {lookOf,BODIES} from './look.js';
import {SLAB_SIZE} from './slab.js';

// where things stand: the player arrives at the origin facing -z, the door behind
export const DOOR_AT=1.7,MIRROR_AT=[0.66,-2.15],SLAB_AT=[-0.74,-2.15];
const VIOLET=0x1a1030,PICTURE=[448,896];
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

// a person's eyes in their own color: the painted iris is the dark of the eye
const iris=hex=>(q)=>{
  if(q.name!=='eye')return;const color={value:new THREE.Color(hex)};
  q.onBeforeCompile=sh=>{sh.uniforms.uIris=color;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uIris;')
    .replace('#include <map_fragment>','#include <map_fragment>\n{ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(uIris*(.35+l*5.),diffuseColor.rgb,smoothstep(.06,.2,l)); }')};
  q.customProgramCacheKey=()=>'npc-iris';
};
/** What sharedPersonModel is given for this crawler. */
export function recipeOf(self){
  const L=lookOf(self),R=personRecipe(L);
  return {...R,ears:L.ears,finish:iris(L.eyes)};
}
// Throws one person away: their own materials and geometry. The body's file, shared with everybody built on it, stays.
function drop(person){
  person?.parent?.remove(person);
  person?.traverse(m=>{
    if(m.isSkinnedMesh){m.material.dispose();m.skeleton.dispose();if(m.geometry.userData.own)m.geometry.dispose()}
    else if(m.isMesh)m.geometry.dispose();
  });
}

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

  // the glass: the person in a little dim room of their own, drawn to a picture
  const target=keep(new THREE.WebGLRenderTarget(...PICTURE,{type:THREE.HalfFloatType,samples:4}));
  const room=new THREE.Scene(),eye=new THREE.PerspectiveCamera(23.5,PICTURE[0]/PICTURE[1],0.5,12);
  eye.position.set(0,1.12,5);eye.lookAt(0,0.97,0);
  const wall=(()=>{const c=document.createElement('canvas');c.width=8;c.height=64;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,64);
    for(const [at,col] of [[0,'#2b2238'],[0.62,'#453a58'],[0.86,'#2c2439'],[1,'#141019']])q.addColorStop(at,col);g.fillStyle=q;g.fillRect(0,0,8,64);
    const t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;return t})();
  room.background=wall;
  const key=new THREE.DirectionalLight(0xfff0de,1.6),rim=new THREE.DirectionalLight(0xc8b8ff,1.4);key.position.set(-1.4,2.4,2.6);rim.position.set(1.8,2,-1.6);
  const turntable=new THREE.Group();room.add(new THREE.HemisphereLight(0xcabfe0,0x241c2c,0.9),key,rim,turntable);
  const glass=new THREE.Mesh(keep(new THREE.PlaneGeometry(MIRROR.w,MIRROR.h)),keep(new THREE.MeshBasicMaterial({map:target.texture})));
  glass.position.set(0,MIRROR.y,MIRROR.face);glass.rotation.y=Math.PI;stand.add(glass);

  let person=null,body='',shown='',spin=0,time=0,wait=0,dirty=true,was=false,gone=false;
  const used=new Set();
  function show(self){
    const L=lookOf(self),k=JSON.stringify([L.body,L.skin,L.hair,L.cloth,L.second,L.over,L.face,L.beard,L.mustache,L.scale,L.eyes,L.ears,L.shaved,L.hairStyle,L.wear]);
    if(k===shown)return;shown=k;body=L.body;used.add('aritor-'+L.body);
    const next=sharedPersonModel(recipeOf(self));drop(person);person=next;turntable.add(person);dirty=true;
  }
  function draw(){
    const old={target:renderer.getRenderTarget(),auto:renderer.autoClear};
    renderer.autoClear=true;renderer.setRenderTarget(target);
    try{renderer.render(room,eye)}finally{renderer.setRenderTarget(old.target);renderer.autoClear=old.auto}
  }
  /** Once a frame: the person breathes and turns slowly. on: the glass is being looked at (not behind the face page). */
  function turn(dt,on){
    uniforms.uTime.value+=dt;glass.visible=on;if(!on){was=false;return}
    if(!was)spin=0;was=true;time+=dt;spin+=dt*0.33;wait-=dt;
    if(wait>0&&!dirty)return;wait=1/30;dirty=false;
    if(person){person.rotation.y=spin;person.userData.pose(time,{speed:0})}
    draw();
  }
  return {scene,stand,slab:{group:slabGroup,canvas,texture,face},glass,door,show,turn,
    get person(){return person},get body(){return body},
    /** Compiles the threshold's shaders, against the screen and the glass, without holding up the game; the bodies' files follow. */
    async compile(cam){
      const was_=renderer.getRenderTarget(),jobs=[];
      try{renderer.setRenderTarget(null);jobs.push(renderer.compileAsync(scene,cam));renderer.setRenderTarget(target);jobs.push(renderer.compileAsync(room,eye))}
      finally{renderer.setRenderTarget(was_)}
      await Promise.all(jobs);
      for(const b of BODIES)if(!gone)loadBody('aritor-'+b.id)
      // and every hairstyle, one at a time, so a pick shows on the figure at once
      const idle=globalThis.requestIdleCallback||(fn=>setTimeout(fn,200)),rest=[...HAIR_CUTS],next=()=>{const s=rest.shift();if(s&&!gone)loadFigureHair(s).catch(()=>{}).then(()=>idle(next))};idle(next);
    },
    /** keepBodies: the city that stays is drawn from these files too, so their place on the graphics card is kept until the returned
     *  release() is called (when the whole room is left). */
    dispose({keepBodies=false}={}){
      gone=true;drop(person);person=null;
      for(const v of own){v.dispose?.()}
      const release=()=>{for(const b of used)releaseBody(b);used.clear()};
      if(!keepBodies)release();
      return release;
    }};
}
