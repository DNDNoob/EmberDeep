// Open-country scenery: the horizon mountain range, grass and wildflower tufts, butterflies and a sky dome. Used by the Still Wood
// (mountains) and the High Meadow floor. Each builder returns a ready model with pose(t); geometry carries position, normal, color
// (linear) and aSw (wind sway weight) so it draws with daylit() from src/lib/materials.js.
import * as THREE from 'three';
import {mulberry32,valueNoise2 as vnoise} from '../lib/rng.js';
import {clampMM as clamp,TAU} from '../lib/math.js';
import {daylit,glow} from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {HASH21,VNOISE2} from '../lib/glsl.js';

// ---- distant mountains: a few concentric skirts of seeded ridgelines that ride along with the camera (never reachable) ----
// Each ring is a strip with vertex colors only: fog at the foot, rock/green in the middle, a pale cap on the tallest peaks.
// Farther rings are paler (atmospheric perspective) and blend toward the sky/fog color.
const MTN={layers:[{r:126,h:58,base:16,f:0.5,rock:0x6b8a8c,cap:0.8,k:2.3},{r:116,h:42,base:10,f:0.32,rock:0x4f7468,cap:0.4,k:3.1},{r:106,h:24,base:6,f:0.16,rock:0x3d5f50,cap:0,k:4.3}],cols:120,drop:-24};
export function mountainRing(seed,fogHex,layers=MTN.layers){
  const fog=new THREE.Color(fogHex),snow=new THREE.Color(0xf2f6f4),C=MTN.cols,pos=[],col=[],idx=[],tmp=new THREE.Color(),tmp2=new THREE.Color();
  const put=(x,y,z,c)=>{pos.push(x,y,z);col.push(c.r,c.g,c.b)};
  const fbm=(a,k,s)=>{const u=Math.cos(a)*k,v=Math.sin(a)*k;return vnoise(u,v,s)*0.55+vnoise(u*2.1+7,v*2.1,s^0x55)*0.3+vnoise(u*4.3,v*4.3+3,s^0x2a)*0.15};
  layers.forEach((L,li)=>{
    const rock=new THREE.Color(L.rock).lerp(fog,L.f),foot=fog.clone().lerp(rock,0.45);
    const row=[];
    for(let j=0;j<=C;j++){
      const aa=(j%C)/C*Math.PI*2;
      const n=fbm(aa,L.k,seed^(li*977+0x6d)),m=fbm(aa,L.k*0.5,seed^(li*31+0x1f));
      const pk=Math.pow(clamp((n*0.7+m*0.5-0.28)*1.55,0,1),1.35);
      const h=L.base+pk*(L.h-L.base)+(vnoise(Math.cos(aa)*40,Math.sin(aa)*40,seed^li)-0.5)*1.3;
      row.push({x:Math.cos(aa)*L.r,z:Math.sin(aa)*L.r,h,capA:clamp((h-L.h*0.62)/(L.h*0.3),0,1)*L.cap});
    }
    const b0=pos.length/3;
    for(const q of row){
      put(q.x,MTN.drop,q.z,fog);
      put(q.x,q.h*0.12,q.z,foot);
      put(q.x,q.h*(1-0.1-q.capA*0.2),q.z,rock);
      tmp2.copy(rock).lerp(snow,q.capA*0.9);put(q.x,q.h,q.z,tmp2);
    }
    for(let j=0;j<C;j++)for(let r=0;r<3;r++){const a=b0+j*4+r,b=a+4;idx.push(a,a+1,b,b,a+1,b+1)}
  });
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);
  const m=new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide,depthWrite:false,depthTest:false,toneMapped:true});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=-10;
  return mesh;
}

// Draws a mesh as a backdrop: rotation-only view (it never gets closer), first, with no depth, and only with its own material
// (the ambient-occlusion pass redraws the scene with another one, which would put the backdrop's true position in the depth buffer).
function backdrop(mesh,order){
  const own=mesh.material;
  own.depthTest=false;own.depthWrite=false;mesh.frustumCulled=false;mesh.renderOrder=order;
  mesh.onBeforeRender=(r,s,c,g,m)=>g.setDrawRange(0,m===own?Infinity:0);
  return mesh;
}
// The range as a sky backdrop for a small world: the ridgelines scaled to fit inside a short camera far plane.
export function mountainRangeModel({seed=7,fog=0xc5ddd0,scale=0.4,layers}={}){
  const mesh=mountainRing(seed,fog,layers);
  mesh.geometry.scale(scale,scale,scale);
  const m=mesh.material;
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','vec4 mvPosition=vec4(mat3(viewMatrix)*(transformed+vec3(0.0,-0.6,0.0)),1.0);\ngl_Position=projectionMatrix*mvPosition;')};
  m.customProgramCacheKey=()=>'mountain-backdrop';
  backdrop(mesh,-10);
  mesh.userData.pose=t=>{};
  return adaptPose(mesh,[]);
}
export function skyDomeModel({zenith=0x3f7fd0,horizon=0xbfdcee,cloud=0xffffff,sun=[0.45,0.72,0.35]}={}){
  const uTime={value:0};
  const mat=new THREE.ShaderMaterial({side:THREE.BackSide,fog:false,
    uniforms:{uTime,uZen:{value:new THREE.Color(zenith)},uHor:{value:new THREE.Color(horizon)},uCloud:{value:new THREE.Color(cloud)},uSun:{value:new THREE.Vector3(...sun).normalize()}},
    vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*20.0,1.0);}',
    fragmentShader:`uniform float uTime;uniform vec3 uZen,uHor,uCloud,uSun;varying vec3 vDir;
      ${HASH21}
      ${VNOISE2}
      void main(){vec3 d=normalize(vDir);float h=max(d.y,0.0);
        vec3 c=mix(uHor,uZen,pow(h,0.62));
        float s=max(dot(d,uSun),0.0);c+=vec3(1.0,0.86,0.6)*(pow(s,600.0)*1.4+pow(s,12.0)*0.16);
        if(d.y>0.02){vec2 p=d.xz/(d.y+0.16)*1.6+vec2(uTime*0.012,uTime*0.004);
          float n=vnoise2(p)*0.55+vnoise2(p*2.1+4.0)*0.28+vnoise2(p*4.7+9.0)*0.17;
          float k=smoothstep(0.52,0.78,n)*smoothstep(0.02,0.16,d.y);
          c=mix(c,uCloud*(0.86+0.2*smoothstep(0.55,0.9,n)),k*0.92);}
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=backdrop(new THREE.Mesh(new THREE.SphereGeometry(1,24,14),mat),-20);
  mesh.userData.pose=t=>{uTime.value=t};
  return adaptPose(mesh,[]);
}
// geometry from a flat list of triangles: [x,y,z, r,g,b, sway] per vertex, every normal straight up (grass and petals take the light the ground takes)
function tuftGeometry(v){
  const n=v.length/7,pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),sw=new Float32Array(n);
  for(let i=0;i<n;i++){pos.set(v.slice(i*7,i*7+3),i*3);col.set(v.slice(i*7+3,i*7+6),i*3);nor[i*3+1]=1;sw[i]=v[i*7+6]}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('aSw',new THREE.BufferAttribute(sw,1));
  g.computeBoundingSphere();return g;
}
const rgb=h=>new THREE.Color(h).toArray();
const swayed=(geo,time)=>{
  const mesh=new THREE.Mesh(geo,daylit({time,side:THREE.DoubleSide}));
  mesh.userData.pose=t=>{time.value=t};
  return adaptPose(mesh,[]);
};
function blade(v,x,z,a,h,w,lean,base,tip){
  const c=Math.cos(a),s=Math.sin(a),bx=x+c*lean*h*0.45,bz=z+s*lean*h*0.45,tx=x+c*lean*h,tz=z+s*lean*h;
  const mid=base.map((q,i)=>(q+tip[i])/2);
  const L=[x-s*w,0,z+c*w,...base,0],R=[x+s*w,0,z-c*w,...base,0],ML=[bx-s*w*0.7,h*0.6,bz+c*w*0.7,...mid,0.45],MR=[bx+s*w*0.7,h*0.6,bz-c*w*0.7,...mid,0.45],T=[tx,h,tz,...tip,1];
  v.push(...L,...R,...MR,...L,...MR,...ML,...ML,...MR,...T);
}
// a clump of blades, about 0.2 across and 0.16 tall
export function grassTuftModel({seed=1,time={value:0},base=0x3f6b26,tip=0xb6cc55}={}){
  const R=mulberry32(seed*977+5),v=[],B=rgb(base),T=rgb(tip);
  for(let i=0;i<7;i++)blade(v,(R()-0.5)*0.16,(R()-0.5)*0.16,R()*TAU,0.08+R()*0.11,0.009+R()*0.007,0.25+R()*0.55,B,T);
  return swayed(tuftGeometry(v),time);
}
// a little patch of wildflowers of one color
export function flowerTuftModel({seed=1,time={value:0},petal=0xfdfbf0,heart=0xf2b81f}={}){
  const R=mulberry32(seed*613+11),v=[],P=rgb(petal),H=rgb(heart),S=rgb(0x4c7a2a);
  for(let i=0;i<5;i++){
    const x=(R()-0.5)*0.24,z=(R()-0.5)*0.24,h=0.1+R()*0.09,r=0.022+R()*0.012,turn=R()*TAU;
    blade(v,x,z,turn,h,0.004,0.06,S,S);
    const tx=x+Math.cos(turn)*0.06*h,tz=z+Math.sin(turn)*0.06*h,O=[tx,h+0.008,tz,...H,1];
    for(let k=0;k<6;k++){
      const a=turn+k/6*TAU,b=a+TAU/7.5;
      v.push(...O,tx+Math.cos(a)*r,h,tz+Math.sin(a)*r,...P,1,tx+Math.cos(b)*r,h,tz+Math.sin(b)*r,...P,1);
    }
  }
  return swayed(tuftGeometry(v),time);
}
// one butterfly: two wings hinged on the body; pose(t,{speed}) flaps them
export function butterflyModel({color=0xffb52e}={}){
  const g=new THREE.Group(),mat=glow({color,side:THREE.DoubleSide});
  const wings=[-1,1].map(s=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,-0.01, s*0.045,0,-0.035, s*0.035,0,0.002, 0,0,-0.01, s*0.035,0,0.002, 0,0,0.014, 0,0,0.014, s*0.035,0,0.002, s*0.026,0,0.032]),3));
    const w=new THREE.Mesh(geo,mat);g.add(w);return w;
  });
  g.userData.pose=(t,speed=1)=>{const a=Math.sin(t*14*speed)*1.05+0.25;wings[0].rotation.z=-a;wings[1].rotation.z=a};
  return adaptPose(g,['speed']);
}
