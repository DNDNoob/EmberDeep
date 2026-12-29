// The crawler full length, as a picture for a glass: the crowd's full model (shared-person.js; the simple market person until its files are
// in, or where they cannot be) in a little dim room of its own, turning slowly. The threshold's mirror (place.js) shows it, and a fitting
// mirror with a long glass can (fitting.js).
//   createPicture(renderer,{size}) -> {texture, show(self), turn(dt,on), compile() -> Promise, person, body,
//                                      dispose({keepBodies}) -> release()}
//     show(self): dresses the figure as self.look says (cheap when nothing changed). turn(dt,on): once a frame; draws 30 times a second while on.
import * as THREE from 'three';
import {sharedPersonModel,releaseBody} from '../../assets/shared-person.js';
import {personRecipe} from '../../assets/aritor-people.js';
import {lookOf} from './look.js';

export const PICTURE=[448,896];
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

export function createPicture(renderer,{size=PICTURE}={}){
  const own=[],keep=v=>{own.push(v);return v};
  const target=keep(new THREE.WebGLRenderTarget(...size,{type:THREE.HalfFloatType,samples:4}));
  const room=new THREE.Scene(),eye=new THREE.PerspectiveCamera(23.5,size[0]/size[1],0.5,12);
  eye.position.set(0,1.12,5);eye.lookAt(0,0.97,0);
  const wall=(()=>{const c=document.createElement('canvas');c.width=8;c.height=64;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,64);
    for(const [at,col] of [[0,'#2b2238'],[0.62,'#453a58'],[0.86,'#2c2439'],[1,'#141019']])q.addColorStop(at,col);g.fillStyle=q;g.fillRect(0,0,8,64);
    const t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;return t})();
  room.background=wall;
  const key=new THREE.DirectionalLight(0xfff0de,1.6),rim=new THREE.DirectionalLight(0xc8b8ff,1.4);key.position.set(-1.4,2.4,2.6);rim.position.set(1.8,2,-1.6);
  const turntable=new THREE.Group();room.add(new THREE.HemisphereLight(0xcabfe0,0x241c2c,0.9),key,rim,turntable);

  let person=null,body='',shown='',spin=0,time=0,wait=0,dirty=true,was=false;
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
  function turn(dt,on){
    if(!on){was=false;return}
    if(!was)spin=0;was=true;time+=dt;spin+=dt*0.33;wait-=dt;
    if(wait>0&&!dirty)return;wait=1/30;dirty=false;
    if(person){person.rotation.y=spin;person.userData.pose(time,{speed:0})}
    draw();
  }
  return {texture:target.texture,show,turn,get person(){return person},get body(){return body},
    async compile(){
      const was_=renderer.getRenderTarget();let job;
      try{renderer.setRenderTarget(target);job=renderer.compileAsync(room,eye)}finally{renderer.setRenderTarget(was_)}
      await job;
    },
    dispose({keepBodies=false}={}){
      drop(person);person=null;for(const v of own)v.dispose?.();
      const release=()=>{for(const b of used)releaseBody(b);used.clear()};
      if(!keepBodies)release();
      return release;
    }};
}
