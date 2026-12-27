// Pictures of the prizes: each model photographed once, small, for the ticket booth's shelf and the bag. Drawn into a target of their own, so the
// scene on screen is not touched. prizeIcon(renderer,id) returns a data URL (made on first use and kept); warmIcons does one a call. picture() does the
// same for anything else that is sold (the go-kart paddock).
import * as THREE from 'three';
import {PRIZES} from './index.js';
import {prizeModel} from '../assets/prizes.js';

const SIZE=128,made=new Map();
let rig=null;
function studio(){
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(24,1,0.01,50),key=new THREE.DirectionalLight(0xfff1dc,3.1),rim=new THREE.DirectionalLight(0x9ec8ff,1.5);
  key.position.set(-2,3,4);rim.position.set(3,1.5,-2);scene.add(new THREE.HemisphereLight(0xfff6ea,0x8a6a5a,1.9),key,rim);
  const target=new THREE.WebGLRenderTarget(SIZE*2,SIZE*2,{samples:0}),px=new Uint8Array(SIZE*SIZE*16),canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;
  const big=document.createElement('canvas');big.width=big.height=SIZE*2;return {scene,cam,target,px,canvas,big};
}
const gamma=Uint8ClampedArray.from({length:256},(_,i)=>255*Math.pow(i/255,1/2.2));
/** A picture of whatever make() builds, kept under a name; turn: how far round it stands. Models that face -z want about Math.PI more. */
export function picture(renderer,id,make,turn=-0.4){
  if(made.has(id))return made.get(id);
  made.set(id,'');   // one try each: a lost context is no reason to try again every frame
  try{
    rig??=studio();const {scene,cam,target,px,canvas,big}=rig,m=make();m.userData.pose?.(1.3);m.rotation.y=turn;scene.add(m);m.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(m,true),c=box.getCenter(new THREE.Vector3()),r=box.getSize(new THREE.Vector3()).length()*0.5,d=r/Math.sin(THREE.MathUtils.degToRad(12))*0.94;
    cam.position.set(c.x,c.y+d*0.26,c.z+d*0.965);cam.lookAt(c);
    const was={rt:renderer.getRenderTarget(),color:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate};
    renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0x000000,0);renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);renderer.readRenderTargetPixels(target,0,0,SIZE*2,SIZE*2,px);
    renderer.setRenderTarget(was.rt);renderer.setClearColor(was.color,was.alpha);renderer.autoClear=was.auto;renderer.shadowMap.autoUpdate=was.shadow;scene.remove(m);
    const g=big.getContext('2d'),img=g.createImageData(SIZE*2,SIZE*2),W=SIZE*2;
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const a=((W-1-y)*W+x)*4,b=(y*W+x)*4;k=px[a+3]?255/px[a+3]:0;for(let c=0;c<3;c++)img.data[b+c]=gamma[Math.min(255,Math.round(px[a+c]*k))];img.data[b+3]=px[a+3]}
    g.putImageData(img,0,0);const s=canvas.getContext('2d');s.clearRect(0,0,SIZE,SIZE);s.imageSmoothingQuality='high';s.drawImage(big,0,0,SIZE,SIZE);
    made.set(id,canvas.toDataURL());
  }catch(e){console.warn('prize picture',id,e)}
  return made.get(id);
}
export const prizeIcon=(renderer,id)=>picture(renderer,id,()=>prizeModel(id),id==='pig'?0.75:id==='organ'||id==='pass'||id==='golden'||id==='buzzer'?-0.25:-0.4);
/** Photograph the next prize that has no picture yet; false when all of them do. Call it once a frame while nothing is happening. */
export function warmIcons(renderer){const p=PRIZES.find(p=>!made.has(p.id));if(p)prizeIcon(renderer,p.id);return !!p}
export const readyIcon=id=>made.get(id)||'';
