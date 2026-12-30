// The carnival's prizes as the maze shows them: pets, cushions, flying pies and creamed faces, popcorn, the piece of the moon, a monster over
// somebody's head, and the hand mirror. createPrizeView(scene,renderer) is made once by game.js; draw(...) runs every frame after the creatures.
// Models come from src/assets/, and each is only built when somebody first has the thing.
import * as THREE from 'three';
import {TAU,clamp} from '../lib/math.js';
import {racingPigModel} from '../assets/carnival-people.js';
import {pieModel,pieSplatModel} from '../assets/carnival-booths.js';
import {handOn} from '../assets/classic-hand.js';
import {whoopeeModel,moonPieceModel,handMirrorModel,cornSpillGeometry} from '../assets/prizes.js';
import {painted} from '../lib/materials.js';
import {WEAR,wearing} from './index.js';
import {TOOT} from './pocket.js';

const BUILD={pig:()=>{const g=new THREE.Group();g.add(racingPigModel({color:0}));return g},toot:whoopeeModel,pie:pieModel,splat:pieSplatModel,moon:moonPieceModel,face:()=>{const g=new THREE.Group(),p=pieSplatModel();p.rotation.x=Math.PI/2;g.add(p);return g}};
const NEEDS={pig:['pig'],cushion:['toot'],pie:['pie','splat','face'],moon:['moon']};   // what each prize puts in the maze
const PIG_SIZE=0.46,THING=0.62;   // the maze is built a little under life size

export function createPrizeView({scene,renderer,me=()=>null}){
  const root=new THREE.Group();root.name='carnival prizes';scene.add(root);
  const pools=new Map();
  // the i-th copy of a model this frame, built when there was never one before
  function copy(key,i,build){let L=pools.get(key);if(!L)pools.set(key,L={list:[],used:0});if(!L.list[i]){L.list[i]=build();root.add(L.list[i])}L.used=Math.max(L.used,i+1);const m=L.list[i];m.visible=true;return m}
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),V=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1);
  let corn=null,cornF=null,cornN=0,hand=null,cream=null,creamT=0;
  const splats=[];

  /** Lift, throw and tumble the shapes a monster was just drawn with. buf holds 13 numbers a corner (place, normal, color...). */
  function heave(s,n0,k0,CH,sprites,t,holder){
    if(!s.heldBy&&!s.fly)return;
    let x=s.x,z=s.z,y=0,roll=0,size=1,yaw=0;
    if(s.heldBy&&holder){const f=0.6;x=holder.x+Math.cos(holder.yaw)*f;z=holder.z+Math.sin(holder.yaw)*f;y=(holder.y||0)+0.42+Math.sin(t*9)*0.012;roll=1.25+Math.sin(t*13)*0.12;size=0.68;yaw=holder.yaw}
    else if(s.fly){const q=s.fly,u=clamp(q.t/q.T,0,1);x=q.x0+(q.x1-q.x0)*u;z=q.z0+(q.z1-q.z0)*u;y=0.42*(1-u)+Math.sin(u*Math.PI)*0.16;roll=1.25+u*TAU;size=0.72+0.28*u;yaw=Math.atan2(q.z1-q.z0,q.x1-q.x0)}
    else return;
    // about its middle: shrink, lay it across (a roll round the axis pointing away from the thrower), then move it
    const b=CH.buf,ax=Math.cos(yaw),az=Math.sin(yaw),c=Math.cos(roll),w=Math.sin(roll),mid=0.5;
    const spin=(o,k,at)=>{const px=b[o]*k-(at?s.x*k:0),py=b[o+1]*k-(at?mid*k:0),pz=b[o+2]*k-(at?s.z*k:0),d=(px*ax+pz*az)*(1-c);
      const nx=px*c+(-az*py)*w+ax*d,ny=py*c+(az*px-ax*pz)*w,nz=pz*c+(ax*py)*w+az*d;b[o]=nx+(at?x:0);b[o+1]=ny+(at?y+mid*0.72:0);b[o+2]=nz+(at?z:0)};
    for(let i=n0;i<CH.n;i++){const o=i*(CH.w||13);spin(o,size,true);spin(o+3,1,false)}
    for(let i=k0;i<sprites.length;i++){const q=sprites[i],px=(q.x-s.x)*size,py=(q.y-mid)*size,pz=(q.z-s.z)*size,d=(px*ax+pz*az)*(1-c);q.x=x+px*c-az*py*w+ax*d;q.y=y+mid*0.72+py*c+(az*px-ax*pz)*w;q.z=z+pz*c+ax*py*w+az*d;q.w*=size;q.h*=size}
  }

  function popcorn(F){
    const L=F?.corn;if(!L?.length){if(corn)corn.visible=false;return}
    if(!corn){corn=new THREE.InstancedMesh(cornSpillGeometry(),painted({roughness:0.78}),700);corn.frustumCulled=false;corn.receiveShadow=true;root.add(corn)}
    if(cornF!==F){cornF=F;cornN=0}
    while(cornN<L.length&&cornN<700){const [x,z]=L[cornN];corn.setMatrixAt(cornN,M.compose(V.set(x,0.002,z),Q.setFromAxisAngle(Y,cornN*2.4),ONE));cornN++;corn.instanceMatrix.needsUpdate=true}
    corn.count=cornN;corn.visible=true;
  }
  /** live: createPocket(...).L; eye {x,y,z}: where you look from; show: false on the title screen. */
  function draw(t,dt,{F,live,eye,show}){
    for(const L of pools.values()){L.used=0;for(const m of L.list)m.visible=false}
    if(creamT>0){creamT=Math.max(0,creamT-dt*0.42);cream.style.opacity=Math.min(1,creamT*1.6);cream.style.transform='translateY('+((1-creamT)*26).toFixed(1)+'vh)';if(!creamT)cream.style.display='none'}
    if(!show||!F){if(corn)corn.visible=false;return}
    const near=(x,z,r=18)=>(x-eye.x)**2+(z-eye.z)**2<r*r;let i=0;
    for(const q of live.pets.values()){if(!near(q.x,q.z))continue;const m=copy('pig',i++,BUILD.pig);m.position.set(q.x,q.y,q.z);m.rotation.y=Math.PI/2-q.yaw;m.scale.setScalar(PIG_SIZE);m.children[0].userData.pose(t,{speed:q.speed})}
    i=0;for(const q of live.toots){if(!near(q.x,q.z))continue;const m=copy('toot',i++,BUILD.toot),u=q.t-TOOT.fuse;m.position.set(q.x,0,q.z);m.scale.setScalar(THING*1.25);m.userData.pose(t,{squash:u<0?0:u<0.85?0.35+0.6*u/0.85:0.95})}
    i=0;for(const q of live.pies){const m=copy('pie',i++,BUILD.pie);m.position.set(q.x,q.y,q.z);m.scale.setScalar(THING);m.rotation.set(q.t*7,Math.atan2(q.vx,q.vz),0,'YXZ')}
    i=0;for(const [s] of live.faces){if(s.heldBy||s.fly||!near(s.x,s.z))continue;const dx=eye.x-s.x,dz=eye.z-s.z,d=Math.hypot(dx,dz)||1,m=copy('face',i++,BUILD.face);m.position.set(s.x+dx/d*0.2,0.95,s.z+dz/d*0.2);m.rotation.y=Math.atan2(dx,dz);m.scale.setScalar(THING*1.05)}
    for(let k=splats.length-1;k>=0;k--)if((splats[k].t+=dt)>14)splats.splice(k,1);
    i=0;for(const q of splats){if(!near(q.x,q.z))continue;const m=copy('splat',i++,BUILD.splat);m.position.set(q.x,q.y,q.z);m.scale.setScalar(THING*Math.min(1,q.t*9)*Math.min(1,(14-q.t)*0.8))}
    i=0;for(const q of live.moons.values()){if(!near(q.x,q.z,24))continue;const m=copy('moon',i++,BUILD.moon),k=Math.min(1,q.t*3);m.position.set(q.x,0.012+Math.sin(t*1.3)*0.008+(1-k)*0.4,q.z);m.scale.setScalar(THING*1.35*(0.4+0.6*k));m.userData.pose(t)}
    popcorn(F);
  }
  /** The light prizes give: pushes [distance, x,y,z, color, strength, radius] rows like the maze's own. */
  function lights(out,{live,people,eye,fuel}){
    for(const p of people)if(wearing(p.wear,'glow')){const mine=p.mine,d=(p.x-eye.x)**2+(p.z-eye.z)**2;if(d>160)continue;out.push([mine?-6:d,p.x+Math.cos(p.yaw)*0.24,p.y+0.52,p.z+Math.sin(p.yaw)*0.24,[0.34,1,0.5],mine?0.38+0.85*clamp(1-fuel/30,0,1):0.8,3.7])}
    for(const q of live.moons.values()){const d=(q.x-eye.x)**2+(q.z-eye.z)**2,k=Math.min(1,q.t*2);if(d<320){out.push([d-20,q.x,0.62,q.z,[1,0.97,0.84],1.05*k,7.6]);out.push([d-19,q.x,0.34,q.z,[0.82,0.9,1],0.3*k,3.4])}}
  }

  // ---- the hand mirror: the maze once more, looking back over your shoulder, in the glass of a mirror held up on the left ------------------------
  function buildHand(){
    const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(34,1,0.05,10),m=handMirrorModel(),rt=new THREE.WebGLRenderTarget(300,384,{type:THREE.HalfFloatType,samples:0}),back=new THREE.PerspectiveCamera(66,0.106/0.136,0.06,40);
    rt.texture.wrapS=THREE.RepeatWrapping;rt.texture.repeat.x=-1;m.userData.show(rt.texture);m.add(handOn({at:[0,0.07,0],dir:[0,1,0],along:[-0.6,0.35,-1],me:me()}));
    const key=new THREE.PointLight(0xffb070,2.4,6);key.position.set(1.1,0.5,0.4);s.add(new THREE.HemisphereLight(0xc8b8a8,0x2a2018,0.9),key,m);
    return {s,cam,m,rt,back,up:0};
  }
  /** After the picture is on screen. on: held up. The caller has already drawn the creatures behind you into the buffers. */
  function mirror(on,dt,{camera,yaw,pitch}){
    if(!hand){if(!on)return;hand=buildHand()}
    const h=hand;h.up=clamp(h.up+(on?dt*5:-dt*6),0,1);if(h.up<=0)return;
    const e=h.up*h.up*(3-2*h.up),p=camera.position,cp=Math.cos(pitch*0.4);
    const was={rt:renderer.getRenderTarget(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate};renderer.shadowMap.autoUpdate=false;
    h.back.position.copy(p);h.back.lookAt(p.x-cp*Math.cos(yaw),p.y+Math.sin(pitch*0.4)*0.6,p.z-cp*Math.sin(yaw));
    renderer.autoClear=true;renderer.setRenderTarget(h.rt);renderer.clear();renderer.render(scene,h.back);
    renderer.setRenderTarget(was.rt);renderer.autoClear=false;renderer.clearDepth();
    h.cam.aspect=camera.aspect;h.cam.updateProjectionMatrix();const side=Math.min(0.42,0.3*h.cam.aspect*0.72);
    h.m.position.set(-side,-0.355-0.6*(1-e),-1.02);h.m.rotation.set(-0.05,0.2,0.1+0.4*(1-e));h.s.updateMatrixWorld();
    renderer.render(h.s,h.cam);renderer.autoClear=was.auto;renderer.shadowMap.autoUpdate=was.shadow;
  }
  /** Behind the loading screen: build what these prizes will show, so the floor's own warm-up compiles it with everything else. */
  function prepare(ids){
    for(const id of ids){for(const k of NEEDS[id]||[])copy(k,0,BUILD[k]).visible=false;if(id==='mirror'&&!hand){hand=buildHand();renderer.compile(hand.s,hand.cam)}}
  }
  return {draw,heave,lights,mirror,prepare,mirrorUp:()=>!!hand&&hand.up>0,
    splat(x,y,z){splats.push({x,y:y<0.1?0.006:y,z,t:0});if(splats.length>12)splats.shift()},
    /** A friend's pie, from the inside. */
    creamed(){if(!cream){cream=document.createElement('div');cream.style.cssText='position:fixed;inset:-6vh 0 0 0;z-index:9;pointer-events:none;background:radial-gradient(circle at 30% 34%,#fffdf4 0 17%,transparent 18%),radial-gradient(circle at 66% 28%,#fff8e6 0 21%,transparent 22%),radial-gradient(circle at 48% 58%,#fffaf0 0 25%,transparent 26%),radial-gradient(circle at 82% 66%,#fffdf4 0 13%,transparent 14%),radial-gradient(circle at 15% 72%,#fff6e0 0 14%,transparent 15%)';document.body.appendChild(cream)}cream.style.display='block';creamT=1}};
}
