// The still water and the steam of a civic building's pools (docs/aritor.md "Civic buildings"): two clear layers over what stream.js builds,
// one draw each. pools: [{x0,x1,z0,z1,y?,color?,warm,glow?}] in the building's frame; steam: puffs a square meter; glow: light it holds of its own. steams: the same without water. runs: water that lies at its y and is not waded in.
//   poolWater(b,U) -> THREE.Group or null      U: the city's material uniforms (uTime, uLit), shared
import * as THREE from 'three';
import {WATER} from './layout.js';
import {mulberry32} from '../../lib/rng.js';

const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.0),f.x),f.y);}`;
const shader=(U,vertexShader,fragmentShader)=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{uTime:U.uTime,uLit:U.uLit},transparent:true,depthWrite:false,vertexShader,fragmentShader});
let mats=null,users=0;
const make=U=>({
  water:shader(U,`in vec4 tint;out vec3 vP;out vec4 vT;void main(){vP=position;vT=tint;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}`,
    `uniform float uTime,uLit;in vec3 vP;in vec4 vT;out vec4 o;${NOISE}
void main(){
  vec2 p=vP.xz;float t=uTime;vec3 V=normalize(cameraPosition-vP);float far=smoothstep(14.0,3.0,length(cameraPosition-vP));
  vec2 e=vec2(0.05,0.0);
  #define H(q) (vn((q)*1.7+vec2(t*0.22,-t*0.16))*0.6+vn((q)*4.3-vec2(t*0.35,t*0.27))*0.25)
  float a=H(p);vec3 N=normalize(vec3((a-H(p+e.xy))*1.6*far,1.0,(a-H(p+e.yx))*1.6*far));
  // the net of light on the bed, seen through the water
  vec2 q=p*1.5+N.xz*2.0;float net=0.0;for(int i=0;i<2;i++){float n=vn(q*1.3+vec2(t*0.25,float(i)*7.0-t*0.2));net+=pow(1.0-abs(n*2.0-1.0),7.0);q=q*1.7+4.0;}
  float fr=0.03+0.97*pow(1.0-max(dot(N,V),0.0),5.0),own=step(0.001,vT.w);
  vec3 lamp=mix(vec3(0.62,0.70,0.72),vec3(0.62,0.40,0.22),uLit*0.85)*(1.0-own);
  vec3 c=vT.rgb*(lamp*0.55+own*vT.w)+(vT.rgb+0.12)*net*far*(0.16*lamp+own*vT.w*0.35);
  vec3 R=reflect(-V,N);float spark=pow(max(R.y,0.0),24.0)*0.10+smoothstep(0.86,0.99,vn(R.xz*9.0+p*0.4))*0.10;
  c=mix(c,lamp*0.42+vT.rgb*own*vT.w*1.3,fr*0.75)+lamp*spark;
  o=vec4(c,mix(0.50,0.94,max(fr,own*0.55)));
}`),
  steam:shader(U,`in vec4 dat;in vec2 corner;uniform float uTime;out vec2 vC;out float vA,vS;
void main(){float k=fract(uTime*dat.x+dat.y),s=dat.z*(0.55+k*1.1);vec3 p=position;p.y+=k*dat.w;p.x+=sin(k*5.0+dat.y*40.0)*0.35;p.z+=cos(k*4.0+dat.y*31.0)*0.3;
  vec4 v=viewMatrix*vec4(p,1.0);vA=smoothstep(0.0,0.25,k)*(1.0-smoothstep(0.45,1.0,k))*smoothstep(0.5,2.2,-v.z);v.xy+=corner*s;vC=corner;vS=dat.y*50.0;gl_Position=projectionMatrix*v;}`,
    `uniform float uTime,uLit;in vec2 vC;in float vA,vS;out vec4 o;${NOISE}
void main(){float r=length(vC);if(r>1.0)discard;float n=vn(vC*1.6+vS+uTime*0.10)*0.65+vn(vC*3.7-vS-uTime*0.16)*0.35;
  o=vec4(mix(vec3(0.62,0.64,0.62),vec3(0.42,0.28,0.17),uLit*0.85),vA*smoothstep(1.0,0.15,r)*smoothstep(0.22,0.8,n)*0.17);}`),
});
export function poolWater(b,U){
  const L=[...b.def.pools||[],...(b.def.runs||[]).map(q=>({color:[0.09,0.20,0.20],...q,y:q.y+WATER})),...(b.def.steams||[]).map(q=>({...q,dry:true}))];if(!L.length)return null;mats||=make(U);users++;
  const g=new THREE.Group(),R=mulberry32(17),pos=[],tint=[],idx=[],sp=[],dat=[],corner=[],si=[];g.name='pools';
  for(const q of L){
    const y=b.F+(q.y||0)-(q.dry?0:WATER),n=pos.length/3;
    if(!q.dry){for(const [x,z] of [[q.x0,q.z0],[q.x1,q.z0],[q.x1,q.z1],[q.x0,q.z1]]){const [a,c]=b.world(x,z);pos.push(a,y,c);tint.push(...(q.color||[0.10,0.40,0.42]),q.glow||0)}
    idx.push(n,n+2,n+1,n,n+3,n+2)}
    for(let i=0,m=Math.round((q.steam||0)*(q.x1-q.x0)*(q.z1-q.z0));i<m;i++){const [a,c]=b.world(q.x0+R()*(q.x1-q.x0),q.z0+R()*(q.z1-q.z0)),k=sp.length/3,d=[0.05+R()*0.05,R(),0.7+R()*0.7,1.4+R()*1.8];
      for(const s of [[-1,-1],[1,-1],[1,1],[-1,1]]){sp.push(a,y,c);dat.push(...d);corner.push(...s)}si.push(k,k+1,k+2,k,k+2,k+3)}
  }
  const mesh=(mat,A,I,order)=>{const o=new THREE.BufferGeometry();for(const [n,a,s] of A)o.setAttribute(n,new THREE.Float32BufferAttribute(a,s));o.setIndex(I);const m=new THREE.Mesh(o,mat);m.renderOrder=order;m.matrixAutoUpdate=false;g.add(m)};
  if(idx.length)mesh(mats.water,[['position',pos,3],['tint',tint,4]],idx,3);
  if(si.length)mesh(mats.steam,[['position',sp,3],['dat',dat,4],['corner',corner,2]],si,4);
  g.dispose=()=>{for(const m of g.children)m.geometry.dispose();if(!--users){mats.water.dispose();mats.steam.dispose();mats=null}};
  return g;
}
