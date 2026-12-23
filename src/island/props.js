// Sets the island's props in place and draws them with the island's own light: wood grain, stone, bronze, cloth and glowing lamp glass.
import * as THREE from 'three';
import {HEAD} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS,LAMPS} from './light.js';
import {LAYER} from './textures.js';
import {doorFrame,doorLeaf,jetty,canoe,glider,sundialBase,sundialPlate,fireRing,fale,hammock,hangingLantern,JETTY,DOOR_SIZE} from '../assets/island-props.js';
import {DOOR,LOOKOUT,CRATER} from './terrain-gen.js';

const VS=`${NOISE}uniform vec3 uWindV;uniform float uTime;in vec3 color;in vec4 aux;out vec3 vP,vN,vC,vO;out vec2 vT;flat out float vK;
void main(){vec4 w=modelMatrix*vec4(position,1.0);float g=in2(w.xz*0.05-uWindV.xz*uTime*0.3);w.xyz+=uWindV*aux.x*(0.05+0.12*g)*(0.6+0.4*sin(uTime*1.7+aux.z))+vec3(sin(uTime*6.0+aux.z*5.0),0.0,cos(uTime*5.0+aux.z*3.0))*aux.y*0.006;
  vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vT=uv;vO=position;vK=aux.w;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=`${NOISE}${LIGHT}
uniform sampler2D uCover;uniform sampler2DArray tCol,tNor;uniform vec4 uGround;in vec3 vP,vN,vC,vO;in vec2 vT;flat in float vK;
vec3 bump(vec3 N,vec2 e){vec3 a=dFdx(vP),b=dFdy(vP);vec2 u=dFdx(vT),v=dFdy(vT);vec3 p=cross(b,N),q=cross(N,a),T=p*u.x+q*v.x,B=p*u.y+q*v.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));return normalize(N+(T*e.x+B*e.y)*k);}
void main(){
  vec3 V=normalize(uCamPos-vP),N=normalize(vN),al=vC;if(dot(N,V)<0.0)N=-N;float d=distance(vP,uCamPos),ro=0.7,ao=1.0,f0=0.035;vec3 G=N,c;int k=int(vK+0.5);
  float foot=smoothstep(uGround.x-0.02,uGround.x+uGround.y,vP.y);ao*=mix(1.0,mix(0.45,1.0,foot),uGround.z);
  if(k==4){vec4 t=texture(tCol,vec3(vT*vec2(1.0,1.0),${LAYER.plank}.0)),n=texture(tNor,vec3(vT,${LAYER.plank}.0));float g=in2(vec2(vT.x*90.0,vT.y*5.0))*0.6+in2(vec2(vT.x*210.0,vT.y*11.0))*0.4,gf=smoothstep(7.0,1.5,d);
    al*=mix(0.55,1.30,smoothstep(0.35,0.75,t.a*0.55+g*mix(0.2,0.5,gf)+0.16));N=bump(N,(n.xy*2.0-1.0)*0.45+vec2((in2(vec2(vT.x*90.0+0.8,vT.y*5.0))-in2(vec2(vT.x*90.0-0.8,vT.y*5.0)))*-0.55*gf,0.0));ro=0.80-0.12*g;ao*=mix(1.0,n.a,0.4);
    float wet=smoothstep(0.55,0.20,vP.y)*smoothstep(-0.5,0.0,vP.y);al*=mix(1.0,0.42,smoothstep(0.62,0.28,vP.y+0.2*g));al=mix(al,vec3(0.085,0.115,0.040)*(0.6+0.8*g),smoothstep(0.35,-0.15,vP.y+0.35*in2(vP.xz*9.0+vP.y*3.0))*0.75);ro=mix(ro,0.3,wet);}
  else if(k==6){vec3 w=pow(abs(N),vec3(5.0));w/=w.x+w.y+w.z;float s=1.9;vec4 a=texture(tCol,vec3(vO.zy/s,1.0)),b=texture(tCol,vec3(vO.xz/s+0.3,1.0)),e=texture(tCol,vec3(vO.xy/s,1.0));vec4 t=a*w.x+b*w.y+e*w.z;al*=0.45+t.rgb*t.rgb*2.4;vec2 n=texture(tNor,vec3(vO.xz/s+0.3,1.0)).xy*2.0-1.0;N=normalize(N+vec3(n.x,0.0,n.y)*w.y*0.35);
    al*=0.86+0.28*in2(vO.xz*70.0+vO.y*50.0);float ms=smoothstep(0.52,0.74,ifb(vO.xz*2.6+vO.y*1.9)+0.10*N.y)*smoothstep(1.4,0.1,vO.y);al=mix(al,vec3(0.075,0.105,0.022),ms*0.75);ro=0.85;}
  else if(k==8){float wv=0.5+0.5*sin(vT.x*420.0)*sin(vT.y*330.0);al*=mix(1.0,0.78+0.4*wv,smoothstep(4.0,1.0,d));ro=0.92;}
  else if(k==3){al*=0.88+0.24*in2(vO.xz*60.0+vO.y*90.0);ro=0.86;}
  float dith=ign(gl_FragCoord.xy),vis=sunVis(vP,G,dith)*cloudShade(vP);vec4 cv=texture(uCover,vP.xz/768.0+0.5);ao*=mix(1.0,0.55,cv.r);vec3 dn=vP.y<0.0?exp(vec3(0.62,0.070,0.044)*vP.y*1.15):vec3(1.0);
  if(k==1||k==2)c=shadeLeaf(al,al*(k==1?vec3(1.7,1.6,0.45):vec3(0.55)),N,V,0.5,ao,vis);
  else if(k==8)c=shadeLeaf(al,al*0.5,N,V,0.9,ao,vis);
  else if(k==5){ // metal: colored reflections, dulled and greened where fingers do not reach
    float p=smoothstep(0.35,0.75,in2(vO.xy*38.0+vO.z*31.0)*0.6+in2(vO.zy*95.0)*0.4);al=mix(al,vec3(0.11,0.20,0.16),p*0.40*step(0.3,vC.r));ro=mix(0.24,0.55,p);vec3 H=normalize(uSunDir+V),r=reflect(-V,N);float nl=max(dot(N,uSunDir),0.0);
    vec3 F=al+(1.0-al)*pow(1.0-max(dot(N,V),0.0),5.0);float ls;vec3 lm=lamps(N,V,ro,0.0,ls);c=F*(mix(envAt(r,ro),skyLight(r),0.35)*ao*smoothstep(-0.9,0.3,r.y)+skyLight(N)*0.25*ao)+al*uSunCol*vis*nl*(min(ggx(max(dot(N,H),0.0),ro*ro)*0.8,30.0)+0.12)+al*(lm*0.3+vec3(1.0,0.50,0.17)*uLampK*ls*6.0);}
  else if(k==7){ // glass: a lit wick at night, a clear glint by day
    vec3 r=reflect(-V,N);float F=0.04+0.7*pow(1.0-max(dot(N,V),0.0),4.0);c=al*al*(skyLight(N)*0.7+uSunCol*vis*0.25)+envAt(r,0.1)*F*ao+al*uLampK*(vC.r>0.5?1.0:0.10)*(2.2+7.0*pow(max(dot(N,V),0.0),3.0));}
  else c=shade(al*dn,N,V,ro,f0,ao,vis);
  o=vec4(min(haze(c,vP),vec3(200.0)),1.0);
}`;
// a soft tongue of fire: stacked cards turned to the eye
const FIREV=`uniform vec3 uCamPos;uniform float uTime;out vec2 vS;out vec3 vP;void main(){vec3 c=(modelMatrix*vec4(0,0,0,1)).xyz,f=uCamPos-c;f.y=0.0;f=normalize(f);vec3 r=vec3(f.z,0.0,-f.x);vS=position.xy;vP=c+r*position.x*0.62+vec3(0,1,0)*(position.y*0.62+0.52)+f*0.05;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FIREF=`${NOISE}uniform float uTime,uLampK;in vec2 vS;in vec3 vP;void main(){float y=vS.y*0.5+0.5;vec2 q=vec2(vS.x*2.6,y*2.4-uTime*2.1);float n=ifb(q+ifb(q*1.7+uTime*0.3)*0.8);float x=vS.x+(in2(vec2(uTime*1.7,y*2.0))-0.5)*0.55*y,w=0.62*pow(1.0-y,0.65)*smoothstep(-0.02,0.12,y);float a=smoothstep(1.0,0.15,abs(x)/max(w,0.01)+(1.0-n)*1.05*(0.35+y)-0.35);if(a<0.01)discard;vec3 c=mix(vec3(1.6,0.16,0.01),vec3(4.2,1.9,0.35),smoothstep(0.35,1.0,a*(1.25-y)));o=vec4(c*a*uLampK*2.4,a*0.35);}`;

export const DOOR_YAW=2.60;
export const PERCH={x:CRATER.x+3.6,z:CRATER.z+13.6};   // where the glider stands
export function createProps({light,maps,textures,T,scene,shadowScene,wet}){
  const base={...light.U,uCover:{value:maps.cover},tCol:{value:textures.color},tNor:{value:textures.normal}},geos=[],mats=[],P={lamps:[],solids:[],decks:[]};
  const dep=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0);}',fragmentShader:HEAD+'layout(location=0) out vec4 o;void main(){o=vec4(1.0);}',side:THREE.DoubleSide});mats.push(dep);
  const put=(geo,x,y,z,yaw=0,{ground=y,fade=0.35,k=1,tilt=[0,0],s=1,parent=null}={})=>{
    const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+VS,fragmentShader:HEAD+'layout(location=0) out vec4 o;'+FS,uniforms:{...base,uGround:{value:new THREE.Vector4(ground,fade,k,0)}},defines:{...BODY_DEFS},side:THREE.DoubleSide});mats.push(m);geos.push(geo);
    const a=new THREE.Mesh(geo,m),b=new THREE.Mesh(geo,dep);for(const q of [a,b]){q.position.set(x,y,z);q.rotation.set(tilt[0],yaw,tilt[1],'YXZ');q.scale.setScalar(s)}scene.add(a);shadowScene.add(b);void parent;
    return {mesh:a,shade:b,turn(v){a.rotation.y=b.rotation.y=v},at(v){return a.localToWorld(v)}};
  };
  const lamp=(o,l,k=1)=>{o.mesh.updateMatrixWorld();const v=new THREE.Vector3(...l).applyMatrix4(o.mesh.matrixWorld);P.lamps.push({p:v,k})};
  // the door
  {const y=T.heightAt(DOOR.x,DOOR.z),f=put(doorFrame(1),DOOR.x,y,DOOR.z,DOOR_YAW,{fade:0.5}),c=Math.cos(DOOR_YAW),s=Math.sin(DOOR_YAW),W=DOOR_SIZE.w/2,hx=-W+0.01;P.frame=f;
    P.leaf=put(doorLeaf(1),DOOR.x+c*hx,y+0.05,DOOR.z-s*hx,DOOR_YAW,{ground:y,fade:0.4});P.doorY=y;for(const q of [-1,1])P.solids.push([DOOR.x+c*q*(W+0.13),DOOR.z-s*q*(W+0.13),0.17]);
    const L=[-0.93,2.36,0.10];const h=put(hangingLantern(),DOOR.x+c*L[0]+s*L[2],y+L[1],DOOR.z-s*L[0]+c*L[2],DOOR_YAW,{k:0});lamp(h,[0,-0.25,0],0.75);P.open=0;P.setDoor=v=>{P.open=v;P.leaf.turn(DOOR_YAW+v*1.75)};}
  // the jetty walks out from where the beach is a step below its deck
  {const x=26;let z=70;while(z<150&&T.heightAt(x,z)>0.95)z+=0.25;const y=1.08,g=jetty(1),j=put(g,x,y,z,0,{k:0});for(const l of g.userData.lamps)lamp(j,l,0.9);P.jetty={x,z,y};P.decks.push({x0:x-JETTY.w/2-0.02,x1:x+JETTY.w/2+0.02,z0:z-0.1,z1:z+JETTY.len+0.05,y,rail:true})}
  {const x=9,z=(()=>{let q=88;while(q<150&&T.heightAt(x,q)>1.05)q+=0.2;return q})();put(canoe(1),x,T.heightAt(x,z)-0.05,z,0.62,{fade:0.25,tilt:[0.03,-0.05]});P.canoe=[x,z];const c=Math.cos(0.62),s=Math.sin(0.62);for(let i=-3;i<=3;i++)P.solids.push([x+c*i*0.75,z-s*i*0.75,0.42]);for(let i=-2;i<=2;i++)P.solids.push([x+c*i*0.75+s*1.62,z-s*i*0.75+c*1.62,0.25])}
  {const x=44,z=(()=>{let q=70;while(q<150&&T.heightAt(x,q)>1.75)q+=0.2;return q})(),y=T.heightAt(x,z),a=0.12,g=fale(1),f=put(g,x,y,z,a,{fade:0.3});lamp(f,g.userData.lamps[0],0.8);P.fale=[x,z];const c=Math.cos(a),s=Math.sin(a);for(const i of [-2.35,2.35])for(const k of [-1.55,1.55])P.solids.push([x+c*i+s*k,z-s*i+c*k,0.14]);for(let i=-1.4;i<=1.4;i+=0.35)P.solids.push([x+c*i-s*1.27,z-s*i-c*1.27,0.3]);
    const hx=-2.3,hz=1.5;put(hammock(4.6),x+c*hx+s*hz,y+1.42,z-s*hx+c*hz,a,{k:0});}
  {const x=-21,z=91.5,y=T.heightAt(x,z);const f=put(fireRing(1),x,y-0.02,z,0.3,{fade:0.22});lamp(f,[0,0.62,0],2.6);P.lamps[P.lamps.length-1].fire=true;P.fire=[x,z];P.solids.push([x,z,0.62]);for(const a of [0.6,2.5,4.35])P.solids.push([x+Math.cos(a-0.3)*1.55,z+Math.sin(a-0.3)*1.55,0.34]);
    const g=new THREE.PlaneGeometry(2,2),m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+FIREV,fragmentShader:HEAD+'layout(location=0) out vec4 o;'+FIREF,uniforms:light.U,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});geos.push(g);mats.push(m);P.flame=new THREE.Mesh(g,m);P.flame.position.set(x,y+0.05,z);P.flame.frustumCulled=false;P.flame.renderOrder=7;wet.add(P.flame)}
  // the sundial on the lookout
  {const {x,z}=LOOKOUT,y=T.heightAt(x,z);put(sundialBase(1),x,y,z,0,{fade:0.4});P.dial=put(sundialPlate(),x,y+0.94,z,0,{k:0});P.dialAt=new THREE.Vector3(x,y+0.98,z);P.solids.push([x,z,0.66])}
  // a glider waits on the brink of the crater, nose down on its bar; a second one is the one being flown
  {const g=glider(1),{x,z}=PERCH,y=T.heightAt(x,z);put(g,x,y+0.66,z,Math.PI,{k:0,tilt:[0.10,0]});P.perch=[x,z];const own=put(g,0,-99,0,0,{k:0}),others=[0,1,2].map(()=>put(g,0,-99,0,0,{k:0})),show=(w,p,yaw=0,pitch=0,roll=0)=>{for(const q of [w.mesh,w.shade]){q.visible=!!p;if(p){q.position.copy(p);q.rotation.set(pitch,-yaw,-roll,'YXZ')}}};
    P.fly=(...a)=>show(own,...a);P.flyOthers=L=>others.forEach((w,i)=>show(w,...(L[i]||[null])));P.fly(null);P.flyOthers([])}
  P.lampCount=P.lamps.length;if(P.lamps.length>LAMPS)console.warn('island: too many lamps');
  P.update=(t,night)=>{const K=light.U.uLampK.value=night;P.flame.visible=K>0.01;P.lamps.forEach((l,i)=>{if(i>=LAMPS)return;const w=l.fire?0.80+0.13*Math.sin(t*9.1)+0.09*Math.sin(t*14.7+1)+0.08*Math.sin(t*23.3):0.96+0.04*Math.sin(t*5.3+i*2.1);light.U.uLamp.value[i].set(l.p.x,l.p.y,l.p.z,l.k*w)})};
  P.dispose=()=>{for(const g of geos)g.dispose();for(const m of mats)m.dispose()};
  return P;
}
