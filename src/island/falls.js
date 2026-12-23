// Moving fresh water: the waterfall, its pool, the stream down to the bay, and the mist and rainbow at its foot.
import * as THREE from 'three';
import {HEAD} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {STREAM,HIGH_STREAM,POOL,FALL,smoothLine} from './terrain-gen.js';
import {mulberry32} from '../lib/rng.js';

const RVS=`${HEAD}in vec4 flow;out vec3 vP;out vec4 vF;out vec2 vS;void main(){vP=position;vF=flow;vS=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}`;
const RFS=`${HEAD}layout(location=0) out vec4 o;${NOISE}${LIGHT}
uniform sampler2D uScene,uDepth,uFoam;uniform mat4 uInvVP,uVP;uniform vec2 uRes;in vec3 vP;in vec4 vF;in vec2 vS;
vec3 worldAt(vec2 uv,float z){vec4 q=uInvVP*vec4(vec3(uv,z)*2.0-1.0,1.0);return q.xyz/q.w;}
float hgt(vec2 p){return in2(p*vec2(1.6,1.6))*0.55+in2(p*3.7+3.0)*0.28+in2(p*8.1+9.0)*0.12;}
vec2 grad(vec2 p){float e=0.06,h=hgt(p);return vec2(hgt(p+vec2(e,0.0))-h,hgt(p+vec2(0.0,e))-h)/e;}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 V=uCamPos-vP;float dist=length(V);V/=dist;vec2 fl=vF.xy;float sp=vF.z,rough=vF.w;
  // two copies of the ripples ride the current and trade places before they stretch
  float t=uTime*0.55,a=fract(t),b=fract(t+0.5),k=abs(a*2.0-1.0);vec2 g=mix(grad(vP.xz*1.1-fl*sp*a*1.7),grad(vP.xz*1.1+7.3-fl*sp*b*1.7),k);
  vec2 q=vP.xz-vec2(${FALL.x.toFixed(1)},${(FALL.z+6.6).toFixed(1)});float d=length(q),pool=smoothstep(14.0,2.0,d);g+=q/max(d,0.1)*sin(d*4.2-uTime*6.5+in2(q)*2.0)*pool*0.35;
  vec3 N=normalize(vec3(-g.x*(0.10+rough*0.38+pool*0.12),1.0,-g.y*(0.10+rough*0.38+pool*0.12)));
  float z=texture(uDepth,uv).r;vec3 bt=worldAt(uv,z);float th=max(dot(bt-vP,-V),0.0),dp=vP.y-bt.y;vec2 of=N.xz*min(th,1.5)*0.28/max(dist*0.55,1.0);of.y=-of.y;vec2 ru=clamp(uv+of,vec2(0.001),vec2(0.999));float zr=texture(uDepth,ru).r;if(zr<gl_FragCoord.z)ru=uv;else th=max(dot(worldAt(ru,zr)-vP,-V),0.0);
  float vis=sunVis(vP,vec3(0,1,0),ign(gl_FragCoord.xy))*cloudShade(vP);vec3 amb=skyLight(vec3(0,1,0)),sun=uSunCol*max(uSunDir.y,0.0)*vis;
  vec3 c=texture(uScene,ru).rgb*exp(-vec3(0.55,0.17,0.21)*th)+(sun+amb*0.8)*vec3(0.010,0.060,0.052)*(1.0-exp(-0.42*th));
  float nv=max(dot(N,V),0.0),F=0.02+0.98*pow(1.0-nv,5.0);vec3 R=reflect(-V,N);R.y=abs(R.y)+0.01;R=normalize(R);vec3 ref=envAt(R,0.12)*mix(0.45,1.0,vis*0.5+0.5);
  float st=0.25;vec3 p=vP+R*st*ign(gl_FragCoord.xy+9.0);for(int i=0;i<18;i++){p+=R*st;st*=1.22;vec4 c4=uVP*vec4(p,1.0);vec3 n=c4.xyz/c4.w*0.5+0.5;if(any(greaterThan(abs(n.xy-0.5),vec2(0.5))))break;float s=texture(uDepth,n.xy).r;if(s<n.z&&s<1.0){vec3 w=worldAt(n.xy,s);if(dot(w-p,-normalize(p-uCamPos))<st*2.0+0.6){vec2 e=smoothstep(vec2(0.5),vec2(0.4),abs(n.xy-0.5));ref=mix(ref,min(textureLod(uScene,n.xy,0.0).rgb,vec3(12.0)),e.x*e.y);}break;}}
  c=mix(c,ref,F);vec3 H=normalize(uSunDir+V);c+=uSunCol*vis*min(ggx(max(dot(N,H),0.0),0.035)*0.02*3.0,60.0);
  vec2 fu=vP.xz/2.4;vec4 f1=texture(uFoam,fu-fl*sp*a*0.65),f2=texture(uFoam,fu+0.37-fl*sp*b*0.65),fo4=mix(f1,f2,k);float fw=rough*0.80+smoothstep(6.5,1.0,d)*1.05+smoothstep(0.10,0.0,dp)*0.40*min(sp,1.0);
  float fo=smoothstep(1.0-fw*0.75,1.35-fw*0.6,fo4.r*0.7+fo4.g*0.5+fo4.b*0.15);c=mix(c,vec3(0.84,0.88,0.89)*(uSunCol*0.75*vis+amb*0.95),fo*0.9);
  c=mix(texture(uScene,uv).rgb,c,smoothstep(0.0,0.035,dp)*smoothstep(0.0,0.10,vS.x)*smoothstep(1.0,0.90,vS.x));o=vec4(haze(c,vP),1.0);}`;
// falling water: v is the time a drop has been in the air, so streaks stretch as they speed up, like the real thing
const FVS=`${HEAD}${NOISE}uniform float uTime;in vec4 flow;out vec3 vP;out vec4 vF;out vec2 vS;void main(){vec3 p=position;float t=uv.y;p.x+=(in2(vec2(uv.x*5.0+flow.x*9.0,t*3.0-uTime*1.1))-0.5)*0.55*t;p.z+=(in2(vec2(uv.x*7.0+flow.x*5.0,t*4.0-uTime*1.4))-0.5)*0.6*t;vP=p;vF=flow;vS=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
const FFS=`${HEAD}layout(location=0) out vec4 o;${NOISE}${LIGHT}in vec3 vP;in vec4 vF;in vec2 vS;
void main(){float t=vS.y,x=vS.x*vF.y,s=vF.x*17.0;float q=t*3.1-uTime*1.18;float w1=in2(vec2(x*2.6+s+in2(vec2(x,q))*0.6,q*2.2)),w2=in2(vec2(x*8.5+s*2.0,q*3.4+4.0)),w3=in2(vec2(x*24.0+s,q*7.0)),w4=in2(vec2(x*55.0,q*13.0));
  float d=w1*0.40+w2*0.30+w3*0.20+w4*0.10,edge=smoothstep(0.0,0.20,vS.x)*smoothstep(1.0,0.80,vS.x);float th=mix(0.30,0.50,smoothstep(0.05,1.0,t))+0.32*(1.0-edge);float a=smoothstep(th-0.06,th+0.20,d)*vF.z;a*=smoothstep(0.0,0.05,t)*0.35+0.65;
  float vis=sunVis(vP,vec3(0,0,1),ign(gl_FragCoord.xy))*cloudShade(vP);vec3 V=normalize(uCamPos-vP);float back=pow(max(dot(-V,uSunDir),0.0),3.0);vec3 N=normalize(vec3((w2-0.5)*1.6,0.25,1.0));
  vec3 c=vec3(0.80,0.88,0.91)*(uSunCol*vis*(0.42+0.40*max(dot(N,uSunDir),0.0)+back*0.8)+skyLight(N)*0.95)*(0.55+0.60*d);c=mix(c*vec3(0.62,0.82,0.86),c,smoothstep(0.35,0.62,d));o=vec4(haze(c,vP),a*0.92);}`;
const MVS=`${HEAD}in vec4 iM;uniform float uTime;uniform vec3 uCamPos;out vec3 vP;out vec2 vS;out float vA;void main(){float k=fract(uTime*iM.w*0.10+iM.w*7.31),sz=mix(1.0,4.4,k);vec3 c=vec3(iM.x,${POOL.y.toFixed(1)}+0.2+k*(3.0+iM.w*2.5),iM.y);c.xz+=vec2(sin(iM.z),0.55+0.4*cos(iM.z))*k*4.2;vec3 f=normalize(uCamPos-c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float a=iM.z+k*0.8;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;vP=c+(r*q.x+u*q.y)*sz;vS=position.xy;vA=smoothstep(0.0,0.12,k)*(1.0-k)*(1.0-k);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const MFS=`${HEAD}layout(location=0) out vec4 o;${NOISE}${LIGHT}uniform float uNight;uniform sampler2D uDepth;uniform mat4 uInvVP;uniform vec2 uRes;in vec3 vP;in vec2 vS;in float vA;void main(){float r=length(vS);float n=ifb(vS*2.3+vP.xz*0.35);float a=smoothstep(1.0,0.1,r)*vA*(0.35+0.9*n);vec2 uv=gl_FragCoord.xy/uRes;vec4 w=uInvVP*vec4(vec3(uv,texture(uDepth,uv).r)*2.0-1.0,1.0);a*=smoothstep(0.0,1.2,distance(w.xyz/w.w,uCamPos)-distance(vP,uCamPos))*smoothstep(0.6,3.0,distance(vP,uCamPos));if(a<0.003)discard;
  float vis=sunVis(vP,vec3(0,1,0),ign(gl_FragCoord.xy));vec3 V=normalize(uCamPos-vP);float m=max(dot(-V,uSunDir),0.0);
  vec3 c=vec3(0.86,0.92,0.95)*(uSunCol*vis*(0.24+0.9*pow(m,5.0))+skyLight(vec3(0,1,0))*0.62);
  float an=degrees(acos(clamp(dot(-V,-uSunDir),-1.0,1.0)));vec3 bow=exp(-pow((vec3(42.2,41.0,39.7)-an)/0.95,vec3(2.0)));c+=bow*uSunCol*vis*mix(0.55,0.10,uNight);o=vec4(c,a*0.58);}`;

function ribbon(L,tiltK,step=1){
  const P=smoothLine(L,8),n=11,pos=[],uv=[],fl=[],idx=[];
  for(let i=0;i<P.length;i+=step){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,sl=(a[2]-b[2])/l,w=P[i][3]*1.14,k=pos.length/3;
    for(let j=0;j<n;j++){const s=j/(n-1)*2-1;pos.push(P[i][0]-dz*s*w,P[i][2]-0.02,P[i][1]+dx*s*w);uv.push(j/(n-1),i/P.length);fl.push(dx,dz,Math.min(1.9,0.45+sl*9)*(1-0.5*s*s),Math.min(1,Math.max(0,sl-0.055)*tiltK))}
    if(k)for(let j=0;j<n-1;j++){const q=k-n+j;idx.push(q,q+n,q+1,q+1,q+n,q+n+1)}}
  return {pos,uv,fl,idx};
}
const geom=({pos,uv,fl,idx})=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(uv),2));g.setAttribute('flow',new THREE.BufferAttribute(new Float32Array(fl),4));g.setIndex(idx);return g};

export function createFalls({light,foam,wet}){
  const U={...light.U,uScene:{value:null},uDepth:{value:null},uFoam:{value:foam},uInvVP:{value:new THREE.Matrix4()},uVP:{value:new THREE.Matrix4()},uRes:{value:new THREE.Vector2()}},all=[];
  const add=(g,vs,fs,o={},order=1)=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:fs,uniforms:U,defines:{...BODY_DEFS,SHTAPS:6},side:THREE.DoubleSide,...o}));m.frustumCulled=false;m.renderOrder=order;wet.add(m);all.push(m);return m};
  // the stream starts at the pool's lower lip; the pool itself is a fan around the place the water lands
  const low=ribbon(STREAM.slice(1,-1),9),high=ribbon(HIGH_STREAM,7);add(geom(low),RVS,RFS);add(geom(high),RVS,RFS);
  {const pos=[POOL.x,POOL.y-0.03,POOL.z],uv=[0.5,0],fl=[0,0.6,0.5,0],idx=[],n=64,R=7;for(let j=1;j<=R;j++)for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=j/R*(POOL.r+1.4),x=Math.cos(a)*r,z=Math.sin(a)*r,q=(j-1)*(n+1)+i+1;pos.push(POOL.x+x,POOL.y-0.03,POOL.z+z);uv.push(0.5,0);const d=Math.hypot(x,z+7)+0.1;fl.push(x/d*0.6,(z+7)/d*0.7,0.5,0);if(i<n){if(j===1)idx.push(0,q+1,q);else{const p=q-n-1;idx.push(p,p+1,q,p+1,q+1,q)}}}
    add(geom({pos,uv,fl,idx}),RVS,RFS)}
  const r=mulberry32(3),H=FALL.top-POOL.y,g=9.81,T=Math.sqrt(2*H/g);
  const sheet=(x,w,v,z0,seed,den)=>{const pos=[],uv=[],fl=[],idx=[],nx=14,ny=44;for(let j=0;j<=ny;j++){const t=j/ny,s=t*T;for(let i=0;i<=nx;i++){const u=i/nx-0.5;pos.push(FALL.x+x+u*w*(1+0.55*t),FALL.top-0.5*g*s*s*0.995+0.12*(1-t),FALL.z+z0+v*s+0.55*Math.cos(u*3)*(0.4+t)-0.5);uv.push(i/nx,t);fl.push(seed,w,den,0);if(i<nx&&j<ny){const q=j*(nx+1)+i;idx.push(q,q+nx+1,q+1,q+1,q+nx+1,q+nx+2)}}}return geom({pos,uv,fl,idx})};
  const fo={transparent:true,depthWrite:false};
  add(sheet(0,3.6,1.5,0.4,1,1),FVS,FFS,fo,2);add(sheet(0.3,4.4,1.95,0.5,2,0.9),FVS,FFS,fo,3);add(sheet(-0.4,2.6,2.4,0.5,3,0.8),FVS,FFS,fo,4);add(sheet(-1.5,2.2,2.9,0.6,6,0.62),FVS,FFS,fo,5);add(sheet(1.7,2.0,2.7,0.6,7,0.62),FVS,FFS,fo,5);add(sheet(-3.6,1.1,1.3,0.7,4,0.75),FVS,FFS,fo,2);add(sheet(3.9,0.8,1.3,0.8,5,0.7),FVS,FFS,fo,2);
  const mg=new THREE.InstancedBufferGeometry();mg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));mg.setIndex([0,1,2,0,2,3]);const N=120,im=new Float32Array(N*4);for(let i=0;i<N;i++){im[i*4]=FALL.x+(r()-0.5)*8.5;im[i*4+1]=FALL.z+5.6+(r()-0.5)*3;im[i*4+2]=r()*6.28;im[i*4+3]=0.4+r()}mg.setAttribute('iM',new THREE.InstancedBufferAttribute(im,4));mg.instanceCount=N;
  add(mg,MVS,MFS,fo,6);
  return {U,dispose(){for(const m of all){m.geometry.dispose();m.material.dispose()}}};
}
