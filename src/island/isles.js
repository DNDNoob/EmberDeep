// Far islands on the horizon: a handful of small eroded peaks that only ever show as hazy shapes.
import * as THREE from 'three';
import {HEAD} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {makeNoise} from './terrain-gen.js';
import {smoothstep as ss} from '../lib/math.js';

// x, z, radius, height, squash
const ISLES=[[-640,1150,210,175,0.75],[-330,1560,130,120,1.3],[520,1980,330,210,0.8],[1250,1300,260,150,1.2],[-1900,900,420,260,0.9],[-1500,-900,360,280,1.1],[1700,-1100,420,240,0.8],[300,-2300,520,330,1.3],[-150,900,34,42,1],[-205,935,22,27,1]];
const FS=`${HEAD}layout(location=0) out vec4 o;${NOISE}${LIGHT}in vec3 vP,vN;void main(){vec3 N=normalize(vN),V=normalize(uCamPos-vP);float n=ifb(vP.xz*0.045+vP.y*0.02),f=ifb(vP.xz*0.21+vP.y*0.13);float g=smoothstep(0.52,0.74,N.y+(n-0.5)*0.5)*smoothstep(3.0,10.0,vP.y);
  vec3 a=mix(vec3(0.17,0.15,0.13)*(0.7+0.6*f),mix(vec3(0.030,0.070,0.014),vec3(0.085,0.140,0.028),f),g);a=mix(a,vec3(0.6,0.52,0.38),smoothstep(3.0,1.0,vP.y)*smoothstep(0.8,0.95,N.y));N=normalize(N+(vec3(f,0.5,n)-0.5)*g*0.9);
  o=vec4(haze(a*(uSunCol*max(dot(N,uSunDir),0.0)+skyLight(N)*0.9),vP),1.0);}`;
export function createIsles({light,scene}){
  const pos=[],idx=[],{ridged,fbm}=makeNoise(41);
  for(const [cx,cz,R,H,q] of ISLES){const nr=46,na=120,b=pos.length/3;for(let j=0;j<=nr;j++)for(let i=0;i<=na;i++){const a=i/na*Math.PI*2,t=j/nr*1.06,x=Math.cos(a)*t*R*q,z=Math.sin(a)*t*R/q,k=60/R*0.012*(R>100?1:0.4);
      const e=t*(1+0.28*fbm(Math.cos(a)*1.3+cx,Math.sin(a)*1.3+cz,3)),m=ridged((cx+x)*k*2+3,(cz+z)*k*2,5);let h=H*Math.pow(Math.max(0,1-e),R<60?0.35:1.15)*(0.40+1.15*m)*ss(1.02,0.84,e)-3*ss(0.86,1.02,e);const d2=(cx*cx+cz*cz)/12742000;pos.push(cx+x,h-d2,cz+z);
      if(i<na&&j<nr){const v=b+j*(na+1)+i;idx.push(v,v+1,v+na+1,v+1,v+na+2,v+na+1)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+'out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}',fragmentShader:FS,uniforms:light.U,defines:{...BODY_DEFS},side:THREE.DoubleSide}));m.frustumCulled=false;scene.add(m);
  return {dispose(){g.dispose();m.material.dispose()}};
}
