// The crawler full length, as a picture for a glass: the crowd's full model (shared-person.js; the simple market person until its files are
// in, or where they cannot be) in a little dim room of its own, turning slowly. The threshold's mirror (place.js) shows it, and a fitting
// mirror with a long glass can (fitting.js).
//   createPicture(renderer,{size,backdrop,floor,steady}) -> {texture, show(self), turn(dt,on), nudge(dir), warm(self) -> Promise,
//                                      compile() -> Promise, person, body, settled, dispose({keepBodies}) -> release()}
//     show(self): dresses the figure as self.look says (cheap when nothing changed). turn(dt,on): once a frame; draws 30 times a second while on.
//     steady: the old figure stays until the new one is loaded and compiled (the first one too is shown only when it is whole). nudge(dir): an eighth of a turn, and it holds still a while.
//     warm(self): builds and compiles such a figure ahead of being asked for it. backdrop: four colors down the little room's wall.
import * as THREE from 'three';
import {sharedPersonModel,releaseBody,loadBody,canLoad} from '../../assets/shared-person.js';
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
  if(person)person.userData.gone=true;   // (one still being built is not finished)
  person?.parent?.remove(person);
  person?.traverse(m=>{
    if(m.isSkinnedMesh){m.material.dispose();m.skeleton.dispose();if(m.geometry.userData.own)m.geometry.dispose()}
    else if(m.isMesh)m.geometry.dispose();
  });
}

export function createPicture(renderer,{size=PICTURE,backdrop=['#2b2238','#453a58','#2c2439','#141019'],floor=false,steady=false}={}){
  const own=[],keep=v=>{own.push(v);return v};
  const target=keep(new THREE.WebGLRenderTarget(...size,{type:THREE.HalfFloatType,samples:4}));
  const room=new THREE.Scene(),eye=new THREE.PerspectiveCamera(23.5,size[0]/size[1],0.5,12);
  eye.position.set(0,1.12,5);eye.lookAt(0,0.97,0);
  const wall=(()=>{const c=document.createElement('canvas');c.width=8;c.height=64;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,64);
    [0,0.62,0.86,1].forEach((at,i)=>q.addColorStop(at,backdrop[i]));g.fillStyle=q;g.fillRect(0,0,8,64);
    const t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;return t})();
  room.background=wall;
  const key=new THREE.DirectionalLight(0xfff0de,1.6),rim=new THREE.DirectionalLight(0xc8b8ff,1.4);key.position.set(-1.4,2.4,2.6);rim.position.set(1.8,2,-1.6);
  if(floor){   // a soft shadow and a round of rug under their feet
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,2,32,32,31);
    q.addColorStop(0,'rgba(0,0,0,.7)');q.addColorStop(0.55,'rgba(40,10,8,.45)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);
    const t=keep(new THREE.CanvasTexture(c)),m=new THREE.Mesh(keep(new THREE.CircleGeometry(0.55,32)),keep(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));
    m.rotation.x=-Math.PI/2;m.position.y=0.002;room.add(m);
  }
  const turntable=new THREE.Group();room.add(new THREE.HemisphereLight(0xcabfe0,0x241c2c,0.9),key,rim,turntable);

  let person=null,body='',shown='',spin=0,time=0,wait=0,dirty=true,was=false,next=null,nextReady=false,held=0,aim=null,gone=false;
  const used=new Set();
  const loaded=p=>!p.userData.shared||p.userData.shared()||!canLoad();
  const put=p=>{drop(person);person=p;person.rotation.y=spin;turntable.add(person);dirty=true};
  const compileOne=p=>{const was_=renderer.getRenderTarget();try{renderer.setRenderTarget(target);return renderer.compileAsync(p,eye,room)}finally{renderer.setRenderTarget(was_)}};
  function show(self){
    const L=lookOf(self),k=JSON.stringify([L.body,L.skin,L.hair,L.cloth,L.second,L.over,L.face,L.beard,L.mustache,L.scale,L.eyes,L.ears,L.shaved,L.hairStyle,L.wear,L.items]);
    if(k===shown)return;shown=k;const same=body===L.body;body=L.body;used.add('aritor-'+L.body);
    const p=sharedPersonModel(recipeOf(self));
    drop(next);next=null;
    // a figure of the same body is built a few ms at a time where it has much to build (shared-person.js): whoever stands there stays until it is whole
    if(steady&&(person||!loaded(p))||person&&same&&!loaded(p)){next=p;nextReady=false}else put(p);
  }
  // the figure waiting its turn: once it is whole it is compiled, and only then takes the old one's place
  function ready(){
    if(!next)return;
    if(!nextReady){if(!loaded(next))return;nextReady=true;const p=next;compileOne(p).catch(()=>{}).then(()=>{if(next===p&&!gone){next=null;put(p)}else if(gone)drop(p)})}
  }
  async function warm(self){
    const L=lookOf(self);used.add('aritor-'+L.body);
    if(!await loadBody('aritor-'+L.body)||gone)return;
    const p=sharedPersonModel(recipeOf(self));
    for(let i=0;i<600&&!loaded(p)&&!gone;i++)await new Promise(r=>setTimeout(r,30));
    if(!gone&&loaded(p))await compileOne(p).catch(()=>{});
    drop(p);
  }
  function draw(){
    const old={target:renderer.getRenderTarget(),auto:renderer.autoClear};
    renderer.autoClear=true;renderer.setRenderTarget(target);
    try{renderer.render(room,eye)}finally{renderer.setRenderTarget(old.target);renderer.autoClear=old.auto}
  }
  function turn(dt,on){
    ready();
    if(!on){was=false;return}
    if(!was){spin=0;held=0;aim=null}was=true;time+=dt;wait-=dt;
    if(aim!==null){spin+=(aim-spin)*Math.min(1,dt*9);if(Math.abs(aim-spin)<0.01){spin=aim;aim=null}dirty=true}
    else if((held-=dt)<=0)spin+=dt*0.33;
    if(wait>0&&!dirty)return;wait=1/30;dirty=false;
    if(person){person.rotation.y=spin;person.userData.pose(time,{speed:0})}
    draw();
  }
  return {texture:target.texture,show,turn,warm,get person(){return person},get body(){return body},get settled(){return !next},
    nudge(dir){aim=(Math.round((aim??spin)/(Math.PI/4))+Math.sign(dir))*Math.PI/4;held=8},
    async compile(){
      const was_=renderer.getRenderTarget();let job;
      try{renderer.setRenderTarget(target);job=renderer.compileAsync(room,eye)}finally{renderer.setRenderTarget(was_)}
      await job;
    },
    dispose({keepBodies=false}={}){
      gone=true;if(next&&!nextReady)drop(next);next=null;drop(person);person=null;for(const v of own)v.dispose?.();
      const release=()=>{for(const b of used)releaseBody(b);used.clear()};
      if(!keepBodies)release();
      return release;
    }};
}
