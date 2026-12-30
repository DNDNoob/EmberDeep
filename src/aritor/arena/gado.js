// The Gado mirrors of the lounge under the nobles' seats (docs/aritor.md "The lounge"): the great one on the wall and those in the tables all show
// one picture, the sand of the Barbitseum as it is this moment, from one scope after another. The picture is painted a few times a second, and
// only while somebody stands in the lounge (world.js W.glass). And Aritea herself, the shared model made of her, for whoever comes near her.
//   createGado({P,W,materials,quality}) -> {group, near(on), update(dt,{on,K,cat}), star(at|null,dt), swirl(k), shot, dispose()}
//     near: somebody is close enough to see the glasses at all; on: they are in the room, so the picture moves; K: the fight, or null;
//     star: where Aritea stands {x,y,z,yaw,talk,gaze,act,at}: true once she is there, so nobody stands in for her
import * as THREE from 'three';
import {HEAD,rt} from '../../island/gpu.js';
import {islandLit} from '../../island/standard.js';
import {ROOM_GLSL} from '../material.js';
import {sharedPersonModel,loadBody,releaseBody} from '../../assets/shared-person.js';
import {TABLES,RING,WALLGLASS} from '../civic/arenalounge.js';
import {SAND,TOWER_R,TOP,R_OUT,floorAt} from './shape.js';

const VS='out vec2 vU;out vec3 vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.0);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
// the picture as polished gadinium gives it back: a little warm, softer toward the ring, with a slow swim in it
const FS=`layout(location=0) out vec4 o;uniform sampler2D uPic;uniform float uGain,uSwirl,uTime,uRound,uOut;uniform vec3 uCamPos;uniform vec2 uCrop;in vec2 vU;in vec3 vP;
void main(){vec2 q=vU-0.5;float r=length(q)*2.0,e=uRound>0.5?r:max(abs(q.x),abs(q.y))*2.0;
  q+=vec2(sin(q.y*21.0+uTime*0.9),cos(q.x*19.0-uTime*0.8))*(0.0012+0.05*uSwirl*uSwirl);float a=uSwirl*uSwirl*2.2*(1.0-r*0.6);q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
  vec2 u=q*uCrop+0.5;vec3 c=max(texture(uPic,u).rgb,0.0)*uGain;c=pow(c/(0.42+c)*1.26,vec3(1.18));c=mix(c,vec3(dot(c,vec3(0.3,0.58,0.12)))*vec3(1.05,0.93,0.70),0.16+0.5*uSwirl);
  c*=vec3(1.05,1.0,0.90)*(1.0-0.45*smoothstep(0.72,1.0,e))*(1.0-0.55*uSwirl);
  o=vec4(c*uOut+vec3(0.020,0.0045,0.002)*(0.35+smoothstep(0.80,1.0,e)),1.0);}`;
const TAU=Math.PI*2,lerp=(a,b,k)=>a+(b-a)*k;

export function createGado({P,W,materials=null,quality='high'}){
  const A=P.arena,L=P.civic?.find(b=>b.id==='arenalounge'),group=new THREE.Group(),own=[];group.name='gado';if(!A||!L)return null;
  const size={low:[384,216],medium:[512,288]}[quality]||[768,432];let target=null,glass=null,shown=false,t=0,wait=0,due=0,swirl=0,n=0,shot=null,star=null,gone=false;
  const cam=new THREE.PerspectiveCamera(42,size[0]/size[1],0.25,1400),at=new THREE.Vector3(),eye=new THREE.Vector3(),U={uPic:{value:null},uGain:{value:1},uSwirl:{value:0},uTime:{value:0},uOut:{value:0.62},uCamPos:W.light.U.uCamPos};
  const mat=round=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+VS,fragmentShader:HEAD+FS,uniforms:{...U,uRound:{value:round?1:0},uCrop:{value:round?new THREE.Vector2(0.80*size[1]/size[0],0.80):new THREE.Vector2(1,1)}}});own.push(m);return m};
  function build(){
    target=rt(size[0],size[1],{depthBuffer:true});U.uPic.value=target.texture;
    const G=new THREE.PlaneGeometry(WALLGLASS.w,WALLGLASS.h),D=new THREE.CircleGeometry(RING.r,40),flat=mat(true);own.push(G,D);
    const put=(g,m,x,y,z,yaw,pitch)=>{const q=new THREE.Mesh(g,m),[wx,wz]=L.world(x,z);q.position.set(wx,L.F+y,wz);q.rotation.set(pitch,L.yaw+yaw,0,'YXZ');q.updateMatrixWorld();q.matrixAutoUpdate=false;group.add(q)};
    put(G,mat(false),WALLGLASS.x,WALLGLASS.y,WALLGLASS.z,0,0);for(const [x,z] of TABLES)put(D,flat,x,RING.y,z,0,-Math.PI/2);
    W.scene.add(group);glass={on:false,due:false,cam,target};
  }
  /* ---------- the scopes ---------- */
  // where something is, in the arena's own frame
  const mid=K=>{let x=0,z=0,m=0;for(const f of K.F)if(K.up(f)&&(f.maja||f.state==='wall'||f.state==='wait'||f.i%3===0)&&Math.hypot(f.x,f.z)<SAND){x+=f.x;z+=f.z;m++}return m?{x:x/m,z:z/m}:{x:0,z:-20}};
  function next(K,cat){
    n++;const E=K?.who?.('ezonai'),e=E&&K.up(E)&&Math.hypot(E.x,E.z)<SAND?E:null,near=!!e&&(n%2===1);
    if(!K){const a=n*2.1;return n%3===0?{k:'rim',a,to:()=>({x:Math.cos(a+2.6)*30,z:Math.sin(a+2.6)*30,y:4}),fov:46,s:8}:n%3===1?{k:'rim',a,to:()=>({x:0,z:0,y:6}),fov:58,s:9}:{k:'low',a,r:30,h:2.4,to:()=>({x:Math.cos(a+Math.PI)*46,z:Math.sin(a+Math.PI)*46,y:7}),fov:50,s:8}}
    if(near){const side=n%4===1?1:-1,wide=e.state==='ride';   // (over the shields, while there is a wall of them)
      return {k:'by',of:()=>e,side,d:wide?9:cat?7.2:6.2,h:wide?3.2:K.kind==='vreh'&&K.tale<5?3.9:2.0,to:()=>({x:e.x,z:e.z,y:wide?2.0:1.25}),fov:wide?46:40,s:cat?4.2:5}}
    if(cat&&n%4===2)return {k:'by',of:()=>cat,side:1,d:8,h:2.4,to:()=>({x:cat.x,z:cat.z,y:0.9}),fov:40,s:4.5};
    const m=mid(K),a=Math.atan2(m.z,m.x)+(n%4===0?0.9:-0.7);return n%4===0?{k:'rim',a:a+Math.PI*0.86,to:()=>{const q=mid(K);return {...q,y:1}},fov:24,s:6}:{k:'rim',a,to:()=>{const q=mid(K);return {...q,y:1}},fov:44,s:5.5};
  }
  // the eye keeps on the sand and out of the tower
  const clear=(x,z)=>{const r=Math.hypot(x,z)||1,q=Math.min(SAND-0.8,Math.max(TOWER_R+1.4,r));return [x/r*q,z/r*q]};
  function aim(dt,cut){
    const s=shot,to=s.to();let x,y,z;
    if(s.k==='rim'){const r=R_OUT-3;x=Math.cos(s.a)*r;z=Math.sin(s.a)*r;y=TOP+4.5}
    else if(s.k==='low'){[x,z]=clear(Math.cos(s.a)*s.r,Math.sin(s.a)*s.r);y=s.h}
    else{const o=s.of(),a=(o.a||0)+s.side*(0.9+0.12*Math.sin(t*0.3));[x,z]=clear(o.x+Math.cos(a)*s.d,o.z+Math.sin(a)*s.d);y=(A.floor?A.floor(x,z):floorAt(x,z)??0)+s.h}
    const [wx,wz]=A.at(x,z),[ux,uz]=A.at(to.x,to.z),k=cut?1:Math.min(1,dt*(s.k==='by'?2.2:3));eye.set(lerp(eye.x,wx,k),lerp(eye.y,A.y+y,k),lerp(eye.z,wz,k));at.set(lerp(at.x,ux,cut?1:Math.min(1,dt*5)),A.y+to.y,lerp(at.z,uz,cut?1:Math.min(1,dt*5)));
    cam.position.copy(eye);cam.lookAt(at);if(cam.fov!==s.fov){cam.fov=s.fov;cam.updateProjectionMatrix()}
  }
  const api={
    group,get shot(){return shot},cam,get on(){return !!glass?.on},
    near(on){if(on&&!glass)build();if(on===shown)return;shown=on;group.visible=on;if(!on&&glass){glass.on=false;if(W.glass===glass)W.glass=null}},
    update(dt,{on=false,K=null,cat=null}={}){
      t+=dt;U.uTime.value=t;if(!glass)return;glass.on=on;W.glass=on?glass:W.glass===glass?null:W.glass;if(!on){shot=null;return}
      const over=(wait-=dt)<0||!shot||!!K!==!!shot.fight;if(over){shot=next(K,cat);shot.fight=!!K;wait=shot.s;swirl=1}
      aim(dt,over);swirl=Math.max(0,swirl-dt*2.6);U.uSwirl.value=swirl;
      // by the light that lies on the sand, so the picture is as bright at midday as in the evening
      const c=W.light.U.uSunCol.value,h=W.light.U.uSH.value[0],sun=Math.max(0,W.light.U.uSunDir.value.y),lum=(c.x*0.3+c.y*0.58+c.z*0.12)*sun*0.32+(h.x*0.3+h.y*0.58+h.z*0.12)*0.30;U.uGain.value=0.215/Math.max(0.004,lum);
      if((due-=dt)<0){due=K?1/15:1/6;glass.due=true}
    },
    // Aritea, in the light of the room she stands in
    star(o,dt){
      if(!o){if(star?.model)star.model.visible=false;return false}
      if(!star){star={model:null,k:0};const M=materials;loadBody('aritea').then(ok=>{if(!ok||gone)return;
        const m=sharedPersonModel({body:'aritea',seed:7,finish:(q,_,{skin})=>{islandLit(q,W.light.U,{taps:{low:5,medium:8}[quality]||11,skin,inside:M?.U&&{U:M.U,glsl:ROOM_GLSL}})}});
        m.traverse(q=>{if(q.isMesh)q.castShadow=false});m.visible=false;m.name='life';star.model=m;W.scene.add(m);const ready=()=>{if(gone)return;if(!m.userData.shared?.())return void setTimeout(ready,120);Promise.resolve(W.compile?.(m)).catch(()=>{}).then(()=>{star.ok=true})};ready()}).catch(()=>{})}
      if(!star.ok)return false;const m=star.model;m.visible=true;m.position.set(o.x,o.y,o.z);m.rotation.set(0,o.yaw+Math.PI,0);star.k+=((o.act?1:0)-star.k)*Math.min(1,dt*3);
      (m.userData.poseRaw||m.userData.pose)(t,0,o.talk||0,0,0,o.act||null,star.k,o.gaze||0);return true},
    dispose(){gone=true;if(W.glass===glass)W.glass=null;group.removeFromParent();target?.dispose();for(const q of own)q.dispose();if(star?.model){star.model.removeFromParent();star.model.userData.gone=true;star.model.traverse(q=>{if(q.isMesh)q.material.dispose()});releaseBody('aritea')}},
  };
  return api;
}
