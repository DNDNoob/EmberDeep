// The page side of tools/aritor_crowd.mjs: the real city, its people, and more of them where a test or a picture wants them.
import * as THREE from 'three';
import {createCity} from '../src/aritor/city.js';
import {loadPlan} from '../src/aritor/plan-load.js';
import {CAMERA} from '../src/aritor/world.js';
import {aritorLook} from '../src/assets/aritor-people.js';
const W=innerWidth,H=innerHeight,r=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(W,H);document.body.appendChild(r.domElement);r.info.autoReset=false;
const cam=new THREE.PerspectiveCamera(CAMERA.fov,W/H,CAMERA.near,CAMERA.far);let C;
const done=()=>{const g=r.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))};   // waits for the card
const gpu=()=>{const g=r.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'unknown'};
window.T={gpu,
  async build(quality,overrides,x,z,step){cam.position.set(x,8,z);cam.updateMatrixWorld();await loadPlan();C=window.C=createCity({renderer:r,quality,overrides});await C.build({eye:cam.position,step});return C.life.crowd.ready},
  // people beyond the city's own: [{seed,body,people,role,x,z,yaw,walk,talk}]; only: nobody else
  stage(list,only){const c=C.life.crowd,up=c.update,L=list.map(o=>({...o,y:C.P.heightAt(o.x,o.z),look:aritorLook(o.seed,o),walk:o.walk||0,on:true}));c.update=(dt,p,e,h)=>up(dt,only?L:[...L,...p],e,h)},
  look(p,q){const y=(a,b)=>C.P.heightAt(a,b);cam.position.set(p[0],y(p[0],p[2])+p[1],p[2]);cam.lookAt(q[0],y(q[0],q[2])+q[1],q[2]);cam.updateMatrixWorld()},
  live(n,dt){for(let i=0;i<n;i++)C.update(dt,cam)},
  frame(n=1){for(let i=0;i<n;i++){C.update(0.016,cam);r.info.reset();C.render(cam,0.016,W,H);done()}return {calls:r.info.render.calls,tris:r.info.render.triangles,...C.life.crowd.stats}},
  // milliseconds a frame, the card's work included
  time(n){this.frame(8);const t=performance.now();this.frame(n);return (performance.now()-t)/n},
  show(on){C.life.crowd.group.visible=C.life.crowd.shadowGroup.visible=on},
  think(n){const t=performance.now();for(let i=0;i<n;i++)C.update(0.016,cam);return (performance.now()-t)/n},
  cap(n){C.life.crowd.levels.setCap(n)},
  picture:()=>r.domElement.toDataURL('image/png')};
