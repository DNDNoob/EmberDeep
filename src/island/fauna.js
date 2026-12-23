// Life on the island: terns over the bay, schools of reef fish and two turtles in the lagoon, butterflies by the flowers, fireflies after dark.
// Every path is worked out in the vertex shader from the clock, so a crowd costs one draw call.
import * as THREE from 'three';
import {HEAD} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {ray,macaw} from '../assets/island-fauna.js';
import {tern,fish,turtle,butterfly,FISH} from '../assets/island-life.js';
import {mulberry32} from '../lib/rng.js';
import {POOL} from './terrain-gen.js';

const PATHS={
  // iA center xyz and radius, iB phase, speed, size, spare
  tern:`vec3 at(float t){float a=iB.x+t*iB.y;float r=iA.w*(1.0+0.22*sin(a*2.3+iB.x*3.0));return iA.xyz+vec3(cos(a)*r,sin(a*1.7+iB.x*5.0)*6.0+sin(t*0.31+iB.x)*2.5,sin(a)*r*0.72);}
    vec3 beat(vec3 p,float t){float g=smoothstep(-0.2,0.5,sin(t*0.45+iB.x*9.0));float f=t*(9.0+iB.w)+iB.x*20.0;float w=abs(aux.x);p.y+=w*w*0.10+(sin(f)*w*0.17+sin(f-1.1)*abs(aux.y)*0.11)*mix(0.12,1.0,g);return p;}`,
  fish:`vec3 at(float t){float a=t*iB.y+iB.w;vec3 c=iA.xyz+vec3(cos(a)*iA.w+sin(a*2.7)*iA.w*0.25,0.0,sin(a*1.3)*iA.w*0.8);vec3 h=vec3(sin(iB.x*91.0),sin(iB.x*57.0),sin(iB.x*133.0));return c+h*vec3(1.1,0.35,1.1)*(1.0+0.35*sin(t*0.7+iB.x*40.0))+vec3(sin(t*1.1+iB.x*70.0),0.4*sin(t*0.9+iB.x*30.0),cos(t*0.8+iB.x*50.0))*0.16;}
    vec3 beat(vec3 p,float t){p.x+=sin(t*11.0-aux.x*2.4+iB.x*60.0)*(aux.x*0.018+0.0015);p.y-=abs(aux.y)*0.010*sin(t*7.0+iB.x*9.0);return p;}`,
  turtle:`vec3 at(float t){float a=iB.x+t*iB.y;return iA.xyz+vec3(cos(a)*iA.w,sin(t*0.21+iB.x)*0.35,sin(a)*iA.w*0.62+sin(a*2.0)*iA.w*0.2);}
    vec3 beat(vec3 p,float t){float f=t*1.5+iB.x*4.0;p.y+=sin(f)*abs(aux.x)*0.17+sin(f-0.9)*abs(aux.y)*0.12;p.z+=cos(f)*abs(aux.x)*0.05;return p;}`,
  ray:`vec3 at(float t){float a=iB.x+t*iB.y;return iA.xyz+vec3(cos(a)*iA.w,sin(t*0.17+iB.x)*0.45,sin(a)*iA.w*0.7+sin(a*2.0)*iA.w*0.18);}
    vec3 beat(vec3 p,float t){float q=abs(aux.x);p.y+=sin(t*1.7+iB.x*5.0-q*1.3)*q*q*0.62+q*q*0.10;return p;}`,
  macaw:`vec3 at(float t){float a=iB.w+t*iB.y;vec3 h=vec3(sin(iB.x*91.0),sin(iB.x*57.0),cos(iB.x*133.0));return iA.xyz+vec3(cos(a)*iA.w,sin(a*2.3)*4.0,sin(a)*iA.w*0.62+sin(a*3.0)*5.0)+h*vec3(2.4,1.1,2.4)+vec3(sin(t*0.9+iB.x*40.0),0.5*sin(t*1.3+iB.x*70.0),0.0)*0.7;}
    vec3 beat(vec3 p,float t){float w=abs(aux.x),g=smoothstep(-0.7,0.0,sin(t*0.7+iB.x*30.0)),f=t*14.0+iB.x*50.0;p.y+=(sin(f)*w*0.30+sin(f-1.0)*abs(aux.y)*0.18)*g+w*w*0.05;return p;}`,
  // loops round iA; iB.w squeezes the loop, and every bat jinks on its own
  bat:`vec3 at(float t){float a=iB.x*40.0+t*iB.y;float r=iA.w*(1.0+0.22*sin(a*1.7+iB.x*9.0));return iA.xyz+vec3(cos(a)*r,sin(a*0.9+iB.x*21.0)*iB.w+0.3*sin(t*3.1+iB.x*50.0),sin(a)*r)+vec3(sin(t*2.3+iB.x*70.0),0.0,cos(t*2.7+iB.x*30.0))*0.25;}
    vec3 beat(vec3 p,float t){float w=abs(aux.x),f=t*22.0+iB.x*90.0;p.y+=sin(f)*w*0.17+sin(f-1.1)*abs(aux.y)*0.11;return p;}`,
  butterfly:`vec3 at(float t){float q=t*0.8+iB.x*50.0;return iA.xyz+vec3(sin(q*0.71)+0.5*sin(q*1.93),0.55*sin(q*1.31)+0.25*sin(q*3.7),cos(q*0.83)+0.5*cos(q*1.71))*iA.w+vec3(0.0,0.05*sin(t*17.0+iB.x*9.0),0.0);}
    vec3 beat(vec3 p,float t){float f=sin(t*24.0+iB.x*40.0)*0.95+0.35,x=abs(p.x);p.y+=x*sin(f)*step(0.1,abs(aux.x));p.x*=mix(1.0,max(cos(f),0.12),step(0.1,abs(aux.x)));return p;}`,
};
export const FLOCK_VS=k=>`uniform float uTime;in vec3 color;in vec4 aux,iA,iB;out vec3 vP,vN,vC;flat out float vK;
${PATHS[k]}
void main(){float t=uTime;vec3 c=at(t),d=at(t+0.12)-c,d0=c-at(t-0.12);vec3 f=normalize(d+vec3(1e-5));float turn=(d0.x*d.z-d0.z*d.x)/max(dot(d.xz,d.xz),1e-6);f.y*=${k==='butterfly'?'0.3':'0.8'};f=normalize(f);
  vec3 r=normalize(cross(f,vec3(0.0,1.0,0.0))),u=cross(r,f);float b=${k==='tern'||k==='macaw'||k==='bat'?'clamp(turn*7.0,-0.8,0.8)':k==='turtle'||k==='ray'?'clamp(turn*3.0,-0.4,0.4)':'0.0'};vec3 r2=r*cos(b)-u*sin(b),u2=u*cos(b)+r*sin(b);mat3 R=mat3(r2,u2,-f);
  vec3 p=beat(position,t)*iB.z;vP=c+R*p;vN=R*normal;vC=color;vK=aux.w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FS=`${NOISE}${LIGHT}in vec3 vP,vN,vC;flat in float vK;void main(){vec3 V=normalize(uCamPos-vP),N=normalize(vN);if(dot(N,V)<0.0)N=-N;float vis=sunVis(vP,N,ign(gl_FragCoord.xy))*cloudShade(vP);vec3 dn=vP.y<0.0?exp(vec3(0.62,0.070,0.044)*vP.y*1.15):vec3(1.0);
  vec3 c=vK<2.5?shadeLeaf(vC*dn,vC*dn*0.7,N,V,0.6,1.0,vis):shade(vC*dn,N,V,0.45,0.04,1.0,vis);o=vec4(min(haze(c,vP),vec3(200.0)),1.0);}`;
const FLYV=`uniform float uTime,uNight;uniform vec3 uCamPos;in vec4 iA;out vec2 vS;out float vB;void main(){float s=iA.w*61.0,t=uTime*0.35+s;vec3 c=iA.xyz+vec3(sin(t)+0.5*sin(t*2.3+s),0.45*sin(t*1.4+s*2.0),cos(t*0.9)+0.5*cos(t*1.9))*0.9;float k=fract(uTime*(0.17+0.12*fract(s))+iA.w*7.0);vB=smoothstep(0.0,0.12,k)*smoothstep(0.55,0.20,k)*uNight;
  vec3 f=normalize(uCamPos-c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float d=distance(uCamPos,c),z=max(0.055,d*0.0045);vS=position.xy;vB*=0.055*0.055/(z*z)*0.6+0.4;gl_Position=projectionMatrix*viewMatrix*vec4(c+(r*position.x+u*position.y)*z*step(0.001,vB),1.0);}`;
const FLYF=`in vec2 vS;in float vB;void main(){float r=length(vS);float a=exp(-r*r*26.0)*2.2+exp(-r*r*5.0)*0.10*smoothstep(1.0,0.6,r);o=vec4(vec3(0.62,1.0,0.14)*a*vB*0.9,0.0);}`;

export function createFauna({light,T,scene,wet,life}){
  const r=mulberry32(41),all=[],day=[],night=[],herd={tern:[],fish:[],turtle:[],butterfly:[],ray:[],macaw:[]};
  const flock=(kind,geo,list,opt={})=>{if(!list.length)return null;herd[kind].push(...list);const g=new THREE.InstancedBufferGeometry();for(const n of ['position','normal','color','aux'])g.setAttribute(n,geo.attributes[n]);g.setIndex(geo.index);const A=new Float32Array(list.length*4),B=new Float32Array(list.length*4);list.forEach(([a,b],i)=>{A.set(a,i*4);B.set(b,i*4)});
    g.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(B,4));g.instanceCount=list.length;const m=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+FLOCK_VS(kind),fragmentShader:HEAD+'layout(location=0) out vec4 o;'+FS,uniforms:light.U,defines:{...BODY_DEFS,SHTAPS:4},side:THREE.DoubleSide}));m.frustumCulled=false;scene.add(m);all.push(m);if(opt.day)day.push(m);return m};
  flock('tern',tern(),Array.from({length:22},(_,i)=>i<14?[[-10+30*(r()-0.5),24+22*r(),125+50*(r()-0.5),26+42*r()],[r()*6.28,(0.13+0.09*r())*(r()<0.3?-1:1),1.25,r()*2]]:[[10,72+34*r(),-60,34+30*r()],[r()*6.28,0.10+0.06*r(),1.35,r()*2]]),{day:1});
  // schools keep to water deep enough for them, near the reef heads and the jetty
  const pools=[];for(let q=0;q<4000&&pools.length<16;q++){const x=q<900?26+(r()-0.5)*26:-90+180*r(),z=112+(q<900?28:85)*r(),R=q<900?2.6+r()*2:3+4*r();let ok=true;for(let a=0;a<8&&ok;a++)for(const k of [0.6,1.35])if(T.heightAt(x+Math.cos(a*0.785)*R*k,z+Math.sin(a*0.785)*R*k)>-1.35)ok=false;if(ok&&!pools.some(p=>Math.hypot(p[0]-x,p[1]-z)<6))pools.push([x,z,R,T.heightAt(x,z)])}
  FISH.forEach((F,k)=>{const L=[];pools.forEach(([x,z,R,h],i)=>{if(i%FISH.length!==k)return;const n=k===2||k===3?9:26,ph=r()*6,sp=(0.10+0.07*r())*(r()<0.5?-1:1),y=Math.min(-0.7,Math.max(h+0.7,-1.0-0.8*r()));for(let j=0;j<n;j++)L.push([[x,y,z,R],[r(),sp,(k===1?0.75:1.15)*(0.8+0.4*r()),ph]])});flock('fish',fish(k),L)});
  if(pools.length>2){const P=pools.filter(p=>p[3]<-1.9).slice(0,2);flock('turtle',turtle(),P.map(([x,z,,h],i)=>[[x,Math.max(h+0.8,-1.5),z,Math.min(5,3.5+i)],[i*2.4,0.085*(i?-1:1),1.15,0]]))}
  // two reef mantas over the deep part of the lagoon, and three loose pairs of macaws above the trees
  {const L=[];for(let q=0;q<3000&&L.length<2;q++){const x=-70+150*r(),z=150+70*r(),R=13+6*r();let ok=true;for(let a=0;a<12&&ok;a++)if(T.heightAt(x+Math.cos(a*0.524)*R*1.1,z+Math.sin(a*0.524)*R*0.95)>-3.1)ok=false;if(ok&&!L.some(p=>Math.hypot(p[0][0]-x,p[0][2]-z)<30))L.push([[x,-1.7,z,R],[r()*6.28,1.5/R*(L.length?-1:1),1.05+0.3*L.length,0]])}flock('ray',ray(),L)}
  {const L=[];for(const [x,y,z,R,sp] of [[-22,31,62,46,0.13],[24,38,40,38,-0.16],[-92,44,84,44,0.14]]){const ph=r()*6.28;for(let i=0;i<(R>45?3:2);i++)L.push([[x,Math.max(y,T.heightAt(x,z)+18),z,R],[r(),sp,1.15,ph]])}flock('macaw',macaw(),L,{day:1})}
  const bloom=[...(life.items.hibiscus||[]),...(life.items.bougain||[]),...(life.items.plumeria||[])];for(let k=0;k<3;k++){const L=[];for(let i=0;i<34;i++){const b=bloom[r()*bloom.length|0];if(b)L.push([[b[0],b[1]+1.1+0.5*r(),b[2],0.45+0.5*r()],[r(),0,1.25,0]])}flock('butterfly',butterfly(k),L,{day:1})}
  {const L=[],put=(x,z)=>{const h=T.heightAt(x,z);if(h>1&&T.slopeAt(x,z)<1.3)L.push(x,h+0.5+1.6*r(),z,r())};for(let i=0;i<520;i++)put(-75+150*r(),28+62*r());for(let i=0;i<130;i++){const a=r()*6.28,q=9+14*r();put(POOL.x+Math.cos(a)*q,POOL.z+Math.sin(a)*q)}for(let i=0;i<120;i++)put(-119+34*(r()-0.5),108+30*(r()-0.5));
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('iA',new THREE.InstancedBufferAttribute(new Float32Array(L),4));g.instanceCount=L.length/4;
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+FLYV,fragmentShader:HEAD+'layout(location=0) out vec4 o;'+FLYF,uniforms:light.U,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor}));m.frustumCulled=false;m.renderOrder=8;wet.add(m);all.push(m);night.push(m)}
  // where an animal is now, near enough to tell whether someone is looking at it (the exact paths are in the shader)
  const where={
    tern:([c,b],t)=>{const a=b[0]+t*b[1],q=c[3]*(1+0.22*Math.sin(a*2.3+b[0]*3));return [c[0]+Math.cos(a)*q,c[1]+Math.sin(a*1.7+b[0]*5)*6+Math.sin(t*0.31+b[0])*2.5,c[2]+Math.sin(a)*q*0.72]},
    fish:([c,b],t)=>{const a=t*b[1]+b[3];return [c[0]+(Math.cos(a)+0.25*Math.sin(a*2.7))*c[3],c[1],c[2]+Math.sin(a*1.3)*c[3]*0.8]},
    turtle:([c,b],t)=>{const a=b[0]+t*b[1];return [c[0]+Math.cos(a)*c[3],c[1],c[2]+(Math.sin(a)*0.62+Math.sin(a*2)*0.2)*c[3]]},
    ray:([c,b],t)=>{const a=b[0]+t*b[1];return [c[0]+Math.cos(a)*c[3],c[1],c[2]+(Math.sin(a)*0.7+Math.sin(a*2)*0.18)*c[3]]},
    macaw:([c,b],t)=>{const a=b[3]+t*b[1];return [c[0]+Math.cos(a)*c[3],c[1]+Math.sin(a*2.3)*4,c[2]+Math.sin(a)*c[3]*0.62+Math.sin(a*3)*5]},
    butterfly:([c])=>c};
  const spots=(kind,t,dark)=>!herd[kind]?null:dark&&(kind==='tern'||kind==='butterfly'||kind==='macaw')?[]:herd[kind].map(e=>where[kind](e,t));
  return {pools,spots,update(n){for(const m of day)m.visible=n<0.6;for(const m of night)m.visible=n>0.01},dispose(){for(const m of all){m.geometry.dispose();m.material.dispose()}}};
}
