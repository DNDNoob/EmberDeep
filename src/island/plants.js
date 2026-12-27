// Draws everything that grows: thousands of instances picked per view on the CPU, three detail levels that dissolve into each other, wind,
// light through leaves, and a carpet of grass that follows the camera.
import * as THREE from 'three';
import {HEAD,Pass} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS,CASCADES} from './light.js';
import {GROUND_GLSL} from './terrain.js';
import {LAYER} from './textures.js';
import {tropicalGeometry} from '../assets/tropical.js';
import {mulberry32} from '../lib/rng.js';

// far: how far each level reaches (meters, the last one ends the plant); r: cull radius at scale 1; shade: last cascade it casts into
const SPEC={
  palm:{n:6,far:[20,80,900],r:7.5,mid:6,shade:3,bark:LAYER.palm},
  canopy:{n:4,far:[19,85,900],r:7,mid:9,shade:3,bark:LAYER.bark,soft:1},round:{n:4,far:[19,85,900],r:5,mid:5.5,shade:3,bark:LAYER.bark,soft:1},feather:{n:3,far:[19,85,900],r:6,mid:8,shade:3,bark:LAYER.bark,soft:1},
  flame:{n:3,far:[19,85,900],r:6,mid:6.5,shade:3,bark:LAYER.bark,soft:1},
  plumeria:{n:3,far:[22,80,400],r:3.4,mid:3,shade:2,bark:LAYER.bark,soft:1},treefern:{n:3,far:[18,60,240],r:3.4,mid:2.4,shade:2,bark:LAYER.bark},
  banana:{n:4,far:[20,150],r:3,mid:1.8,shade:2,bark:LAYER.bark},taro:{n:4,far:[14,75],r:1.5,mid:0.7,shade:1,bark:LAYER.bark},fern:{n:4,far:[10,62],r:1.3,mid:0.4,shade:1,bark:LAYER.bark},heliconia:{n:3,far:[15,85],r:1.9,mid:0.9,shade:1,bark:LAYER.bark},
  shrub:{n:3,far:[13,48,170],r:1.7,mid:0.7,shade:2,bark:LAYER.bark,soft:1},hibiscus:{n:3,far:[13,48,170],r:1.7,mid:0.7,shade:2,bark:LAYER.bark,soft:1},bougain:{n:3,far:[13,48,170],r:1.7,mid:0.7,shade:2,bark:LAYER.bark,soft:1},
  wild:{n:6,far:[9,38],r:0.8,mid:0.2,shade:0,bark:LAYER.bark},shell:{n:8,far:[4,18],r:0.1,mid:0,shade:0,bark:0},starfish:{n:3,far:[7,30],r:0.2,mid:0,shade:0,bark:0},
  driftwood:{n:5,far:[12,130],r:2,mid:0.2,shade:2,bark:0},coconut:{n:2,far:[8,70],r:0.3,mid:0.1,shade:1,bark:0},coral:{n:8,far:[14,70],r:1,mid:0.3,shade:0,bark:0},
  vine:{n:4,far:[30,220],r:5,mid:-2.5,shade:2,bark:LAYER.bark},rock:{n:5,far:[26,95,700],r:1.5,mid:0.5,shade:3,rock:1},
};
const PLACE=`
uniform vec3 uCamPos,uWindV;uniform float uTime;uniform vec4 uFade;
in vec4 aux;in vec4 iA,iB;
mat3 turn(vec4 b){float c=cos(b.x),s=sin(b.x);mat3 y=mat3(c,0.0,-s,0.0,1.0,0.0,s,0.0,c);vec3 u=normalize(vec3(b.z,1.0,b.w)),f=normalize(cross(vec3(1.0,0.0,0.0),u)),r=cross(u,f);return mat3(r,u,f)*y;}
vec3 windAt(vec3 root,vec3 p,vec4 a,float s){
  float g=in2(root.xz*0.021-uWindV.xz*uTime*0.16)*0.75+in2(root.xz*0.09-uWindV.xz*uTime*0.42)*0.45;float w=0.25+g*1.15;
  float sw=sin(uTime*1.25+root.x*0.13+root.z*0.11+a.z)*0.35+sin(uTime*2.3+a.z*1.7+root.x*0.4)*0.16;
  vec3 d=uWindV*(a.x*a.x*(w*0.36+sw*0.24*w))*s;d.y-=a.x*a.x*w*0.10*s;
  d+=vec3(sin(uTime*6.3+a.z*5.1+p.x*3.0),sin(uTime*7.1+a.z*3.7+p.y*4.0),cos(uTime*5.7+a.z*4.3+p.z*3.0))*a.y*0.013*(0.3+w)*s;return d;}`;
const VS=`${NOISE}${PLACE}
in vec3 color;out vec3 vP,vN,vC,vO;out vec2 vT;out vec4 vA;out vec2 vF;
void main(){mat3 R=turn(iB);vec3 q=R*(position*iA.w),w=iA.xyz+q;w+=windAt(iA.xyz,q,aux,iA.w);vP=w;vN=normalize(R*normal);vC=color;vT=uv;vA=vec4(aux.w,iB.y,position.y,aux.x);vO=position*iA.w;
  float d=distance(iA.xyz,uCamPos);vF=vec2(smoothstep(uFade.x,uFade.y,d),smoothstep(uFade.z,uFade.w,d));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);}`;
const FS=`${NOISE}${LIGHT}
uniform sampler2D uCover,uLeaf;uniform sampler2DArray tCol,tNor;uniform float uBark,uSoft;in vec3 vP,vN,vC,vO;in vec2 vT;in vec4 vA;in vec2 vF;
void main(){
  float dz=ign(gl_FragCoord.xy+3.0);if(vF.x<dz||vF.y>dz)discard;
  vec3 N=normalize(vN),V=normalize(uCamPos-vP),al=vC;float ro=0.52,k=vA.x;bool leaf=k>0.5;
  #ifdef CARDS
  if(leaf&&k<1.5){vec4 t=texture(uLeaf,vT);vec2 du=dFdx(vT)*vec2(2048.0,512.0),dv=dFdy(vT)*vec2(2048.0,512.0);float lod=0.5*log2(max(max(dot(du,du),dot(dv,dv)),1e-6));float a=t.a*(1.0+max(lod,0.0)*0.28);if(a<0.42)discard;al*=mix(0.62,1.22,t.r);vec2 e=t.gb*2.0-1.0;vec3 X=normalize(cross(vec3(0.0,1.0,0.0),N)+vec3(1e-4,0,0)),Y=cross(N,X);N=normalize(N+(X*e.x+Y*e.y)*0.75);}
  #endif
  if(leaf&&uSoft<0.5&&!gl_FrontFacing)N=-N;
  float hv=vA.y,d=distance(vP,uCamPos);
  vec3 g=normalize(vec3(0.0,1.0,0.0));vec4 cv=texture(uCover,vP.xz/768.0+0.5);float under=cv.r*smoothstep(6.5,1.5,vO.y);
  float dith=ign(gl_FragCoord.xy),vis=sunVis(vP,leaf?V*0.6:N,dith)*cloudShade(vP),ao=mix(1.0,0.40,under);vec3 c;
  if(leaf){
    if(k<1.5)al*=mix(vec3(0.62,0.80,0.92),vec3(1.42,1.12,0.72),hv);
    if(k>2.5){ao*=0.55+0.45*smoothstep(0.0,0.12,vO.y);vec3 dn=vP.y<0.0?exp(vec3(0.62,0.070,0.044)*vP.y*1.15):vec3(1.0);c=shade(al*dn,N,V,0.72,0.035,ao,vis);}
    else if(k>1.5)c=shadeLeaf(al,al*0.55,N,V,0.65,ao,vis);
    else{
      #ifndef CARDS
      float m=abs(vT.x-0.5);al*=1.0+0.45*smoothstep(0.05,0.0,m)-0.10*smoothstep(0.35,0.5,m);al*=0.93+0.14*sin(vT.y*46.0+m*22.0)*smoothstep(9.0,3.0,d);
      #endif
      c=shadeLeaf(al,al*vec3(1.55,1.50,0.42)*1.15,N,V,ro,ao,vis);}
  }else{
    vec3 q=vec3(vT,uBark);vec4 a=texture(tCol,q),b=texture(tNor,q);vec3 x=normalize(cross(vec3(0.0,1.0,0.0),N)+1e-4),y=cross(N,x);vec2 e=b.xy*2.0-1.0;al=a.rgb*a.rgb*(0.55+vC*1.7)*(uBark>6.5?0.74:1.0);float cl=smoothstep(9.0,1.5,d);if(cl>0.01){vec3 q2=vec3(vT*vec2(3.0,2.6)+0.37,uBark);float dh=texture(tCol,q2).a;al*=mix(1.0,0.38+1.20*dh,cl)*mix(1.0,0.82+0.36*ifb(vec2(vT.x*40.0,vP.y*9.0)),cl);e+=(texture(tNor,q2).xy*2.0-1.0)*cl;}N=normalize(N+(x*e.x+y*e.y)*0.9);
    float ms=smoothstep(0.55,0.75,ifb(vP.xz*1.4+vP.y*0.6))*smoothstep(4.5,0.6,vO.y)*step(${(LAYER.palm+0.5).toFixed(1)},uBark);al=mix(al,vec3(0.065,0.10,0.018),ms*0.8);
    ao*=b.a*mix(0.55,1.0,smoothstep(-0.05,0.55,vO.y));c=shade(al,N,V,b.b,0.03,ao,vis);
  }
  o=vec4(min(haze(c,vP),vec3(200.0)),1.0);
}`;
const ROCK=`${NOISE}${LIGHT}
uniform sampler2D uCover;uniform sampler2DArray tCol,tNor;in vec3 vP,vN,vC,vO;in vec2 vT;in vec4 vA;in vec2 vF;
void main(){float dz=ign(gl_FragCoord.xy+3.0);if(vF.x<dz||vF.y>dz)discard;
  vec3 N=normalize(vN),V=normalize(uCamPos-vP),p=vO+vA.y*7.0,w=pow(abs(N),vec3(5.0));w/=w.x+w.y+w.z;float s=2.9,L=${LAYER.rock.toFixed(1)};
  vec4 a=texture(tCol,vec3(p.zy/s,L)),b=texture(tCol,vec3(p.xz/s,L)),c=texture(tCol,vec3(p.xy/s,L)),na=texture(tNor,vec3(p.zy/s,L)),nb=texture(tNor,vec3(p.xz/s,L)),nc=texture(tNor,vec3(p.xy/s,L));
  vec4 t=a*w.x+b*w.y+c*w.z,n=na*w.x+nb*w.y+nc*w.z;vec3 al=t.rgb*t.rgb*mix(0.75,1.35,vA.y)*vec3(1.03,1.0,0.95);vec3 G=N;
  vec2 e=na.xy*2.0-1.0;vec2 f=nb.xy*2.0-1.0;vec2 h=nc.xy*2.0-1.0;
  float cl=smoothstep(12.0,2.5,distance(vP,uCamPos));if(cl>0.01){vec3 u1=vec3(p.zy/0.83,L),u2=vec3(p.xz/0.83,L),u3=vec3(p.xy/0.83,L);float dh=texture(tCol,u1).a*w.x+texture(tCol,u2).a*w.y+texture(tCol,u3).a*w.z;al*=mix(1.0,0.45+1.15*dh,cl);e+=(texture(tNor,u1).xy*2.0-1.0)*cl*0.7;f+=(texture(tNor,u2).xy*2.0-1.0)*cl*0.7;h+=(texture(tNor,u3).xy*2.0-1.0)*cl*0.7;}
 N=normalize(N+(vec3(0.0,e.y,e.x)*w.x+vec3(f.x,0.0,f.y)*w.y+vec3(h.x,h.y,0.0)*w.z)*0.95);
  float wetL=smoothstep(0.75,0.25,vP.y+0.25*(in2(vP.xz*2.0)-0.5))+(vP.y>4.0&&vP.y<6.6?smoothstep(6.15,5.75,vP.y):0.0);float ro=n.b;
  float ms=smoothstep(0.35,0.75,G.y*0.8+(ifb(vP.xz*0.9)-0.5)*1.2)*smoothstep(1.6,3.4,vP.y)*(1.0-wetL);vec4 m=texture(tCol,vec3(p.xz/1.7,${LAYER.moss.toFixed(1)}));al=mix(al,m.rgb*m.rgb*0.9,ms*0.9);
  al*=mix(1.0,0.46,wetL);ro=mix(ro,0.26,wetL*0.85);vec4 cv=texture(uCover,vP.xz/768.0+0.5);float ao=n.a*mix(0.45,1.0,smoothstep(-0.05,0.55,vO.y+G.y*0.4))*mix(1.0,0.5,cv.r);
  float vis=sunVis(vP,G,ign(gl_FragCoord.xy))*cloudShade(vP)*smoothstep(-0.02,0.1,dot(G,uSunDir)+0.05);vec3 down=vP.y<0.0?exp(vec3(0.62,0.070,0.044)*vP.y*1.15):vec3(1.0);
  o=vec4(min(haze(shade(al*down,N,V,ro,0.035,ao,vis),vP),vec3(200.0)),1.0);}`;
const DEPTH_VS=`${NOISE}${PLACE}out vec2 vT;out float vK;void main(){mat3 R=turn(iB);vec3 q=R*(position*iA.w),w=iA.xyz+q;w+=windAt(iA.xyz,q,aux,iA.w);vT=uv;vK=aux.w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);}`;
const DEPTH_FS=`uniform sampler2D uLeaf;in vec2 vT;in float vK;void main(){
#ifdef CARDS
if(vK>0.5&&vK<1.5&&texture(uLeaf,vT).a<0.4)discard;
#endif
o=vec4(1.0);}`;
// clusters of leaves for the cards: r brightness, gb bend of the surface, a coverage
const LEAFATLAS=`
vec2 h(float n){return fract(sin(vec2(n,n+17.3)*vec2(127.1,311.7))*43758.5453);}
void main(){vec2 g=vUv*vec2(4.0,1.0);float cell=floor(g.x);vec2 p=(fract(g)*2.0-1.0)*1.02;float best=-1.0;vec4 r=vec4(0.5,0.5,0.5,0.0);
  int N=cell<0.5?44:cell<1.5?74:cell<2.5?150:380;float LL=cell<0.5?0.40:cell<1.5?0.27:cell<2.5?0.17:0.105,WW=cell<0.5?0.115:cell<1.5?0.105:cell<2.5?0.044:0.034;
  for(int i=0;i<N;i++){float f=float(i)+cell*200.0;vec2 a=h(f),b=h(f+91.0);float rr=sqrt(a.x)*(1.0-LL*0.95),an=a.y*6.2831853;vec2 c=vec2(cos(an),sin(an))*rr;float d=an+(b.x-0.5)*1.9;vec2 q=p-c;float cs=cos(d),sn=sin(d);q=vec2(q.x*cs+q.y*sn,-q.x*sn+q.y*cs);
    float L=LL*(0.75+0.5*b.y),t=q.x/L;if(t<0.0||t>1.0)continue;q.y+=(b.x-0.5)*0.25*t*t*L;float w=WW*pow(sin(min(1.0,t*0.93+0.07)*3.14159),0.8);if(abs(q.y)>w)continue;float z=a.x*0.3+b.y*0.7;if(z<best)continue;best=z;float e=q.y/w;
    float v=smoothstep(0.10,0.0,abs(e))*0.25;vec2 nn=vec2(-sn,cs)*e*0.75*sign(1.0)+vec2(cs,sn)*(t-0.4)*0.5;r=vec4(clamp(0.20+0.62*z+0.10*t+v-0.10*smoothstep(0.7,1.0,abs(e)),0.0,1.0),nn*0.5+0.5,1.0);}
  o=r;}`;

export function createPlants(renderer,{light,maps,textures,items,quality=1,shadowScene,scene}){
  const leaf=new THREE.WebGLRenderTarget(2048,512,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:4});const pLeaf=new Pass(LEAFATLAS);
  const base={...light.U,uCover:{value:maps.cover},uLeaf:{value:leaf.texture},tCol:{value:textures.color},tNor:{value:textures.normal},uHeight:{value:maps.height}};
  const P={groups:[],leaf,drawn:0},geos=[],mats=[];
  const mk=(vs,fs,U,D)=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+vs,fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+fs,uniforms:U,defines:D,side:THREE.DoubleSide});mats.push(m);return m};
  const depC=mk(DEPTH_VS,DEPTH_FS,{...base},{CARDS:1}),depN=mk(DEPTH_VS,DEPTH_FS,{...base},{});
  // one instanced draw: its own instance buffer over a shared mesh
  const batch=(g,mat,cap,into)=>{
    const ig=new THREE.InstancedBufferGeometry();for(const k in g.attributes)ig.setAttribute(k,g.attributes[k]);ig.setIndex(g.index);const buf=new THREE.InstancedInterleavedBuffer(new Float32Array(cap*8),8);buf.setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('iA',new THREE.InterleavedBufferAttribute(buf,4,0));ig.setAttribute('iB',new THREE.InterleavedBufferAttribute(buf,4,4));ig.instanceCount=0;const mesh=new THREE.Mesh(ig,mat);mesh.frustumCulled=false;mesh.visible=false;mesh.matrixAutoUpdate=false;into.add(mesh);geos.push(ig);
    return {mesh,ig,buf,n:0,push(a,o){const A=buf.array,k=this.n++*8;for(let i=0;i<8;i++)A[k+i]=a[o+i]},start(){this.n=0},end(){mesh.visible=this.n>0;ig.instanceCount=this.n;if(this.n){buf.clearUpdateRanges();buf.addUpdateRange(0,this.n*8);buf.needsUpdate=true}}};
  };
  P.paint=()=>{pLeaf.render(renderer,leaf);pLeaf.dispose()};   // once, when its shader is ready
  P.build=function*(){
    for(const kind in items){
      const S=SPEC[kind],list=items[kind],q=S.rock?1:quality,far=S.far.map((f,i)=>i===S.far.length-1?(f>=700?f:f*Math.sqrt(q)):f*q);
      for(let v=0;v<S.n;v++){
        const mine=list.filter((_,i)=>i%S.n===v);if(!mine.length)continue;const data=new Float32Array(mine.length*8);mine.forEach((a,i)=>data.set(a,i*8));const lods=[];
        for(let l=0;l<far.length;l++){
          const g=tropicalGeometry(kind,{seed:v+1,lod:l});geos.push(g);const a=l?far[l-1]:-2,b=far[l],w=l?a*0.10+0.6:1,w2=b*0.10+0.6,cards=g.userData.cards;
          const U={...base,uFade:{value:new THREE.Vector4(a-w,a,b-w2,b)},uBark:{value:S.bark??0},uSoft:{value:S.soft??0}};if(l===0)U.uFade.value.set(-2,-1,b-w2,b);
          const mat=mk(VS,S.rock?ROCK:FS,U,{...BODY_DEFS,...(cards?{CARDS:1}:{})});
          lods.push({fade:U.uFade.value,a:l?a-w:-1,b,view:batch(g,mat,mine.length,scene),sh:null,g,cards});yield;
        }
        // shadows are drawn from the lighter meshes
        const sh=[];for(let c=0;c<=S.shade;c++){const l=Math.min(lods.length-1,c>1||c===1&&quality<0.5?2:1);const L=lods[l];sh.push(batch(L.g,L.cards?depC:depN,mine.length,shadowScene))}
        P.groups.push({kind,S,data,n:mine.length,lods,sh});
      }
    }
    P.grass=grassField({base,mk,scene,quality,geos});
  };
  // move the distances at which plants step down to lighter meshes; the last level still ends where it did
  P.reach=k=>{for(const G of P.groups){const N=G.lods.length-1;let a=0;G.lods.forEach((L,l)=>{const b=l===N?Math.max(L.b0??=L.b,a*1.3):(L.b0??=L.b)*k,w=l?a*0.10+0.6:1,w2=b*0.10+0.6;L.a=l?a-w:-1;L.b=b;L.fade.set(l?a-w:-2,l?a:-1,b-w2,b);a=b})}};
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere();
  P.view=(cam,eye)=>{
    pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm);const pl=fr.planes;P.drawn=0;
    for(const G of P.groups){
      for(const L of G.lods)L.view.start();const D=G.data,S=G.S,mx=G.lods[G.lods.length-1].b;
      for(let i=0;i<G.n;i++){const o=i*8,s=D[o+3],x=D[o],y=D[o+1]+S.mid*s,z=D[o+2],R=S.r*s;const dx=x-eye.x,dy=D[o+1]-eye.y,dz=z-eye.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d>mx)continue;
        let ok=true;for(let k=0;k<5;k++){const p=pl[k],n=p.normal;if(n.x*x+n.y*y+n.z*z+p.constant<-R){ok=false;break}}if(!ok)continue;
        for(const L of G.lods)if(d>=L.a&&d<L.b)L.view.push(D,o)}
      for(const L of G.lods){L.view.end();P.drawn+=L.view.n*L.g.index.count/3}
    }
    P.grass?.view(cam,eye,pl);
  };
  P.shadow=(c,lightCam)=>{
    const e=lightCam.matrixWorldInverse.elements,r=CASCADES[c];
    for(const G of P.groups)for(let k=0;k<G.sh.length;k++){const B=G.sh[k];if(k!==c){B.mesh.visible=false;continue}
      B.start();const D=G.data,S=G.S;for(let i=0;i<G.n;i++){const o=i*8,s=D[o+3],x=D[o],y=D[o+1]+S.mid*s,z=D[o+2],R=S.r*s+r;if(Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])<R&&Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])<R)B.push(D,o)}B.end()}
  };
  P.dispose=()=>{leaf.dispose();for(const g of geos)g.dispose();for(const m of mats)m.dispose()};
  return P;
}

// grass: square tiles of blades around the camera, three densities; each blade reads the ground and hides where nothing grows
const TILE=4;
function tileGeo(n,seg,seed,wide){
  const r=mulberry32(seed),p=[],b=[],idx=[];
  for(let i=0;i<n;i++){const x=r()*TILE,z=r()*TILE,a=r()*6.2832,h=r(),s=r(),k=p.length/3;for(let j=0;j<seg;j++){const t=j/seg;p.push(-1,t,wide,1,t,wide);b.push(x,z,a,h,x,z,a,h)}p.push(0,1,wide);b.push(x,z,a,h);void s;for(let j=0;j<seg-1;j++){const q=k+j*2;idx.push(q,q+1,q+3,q,q+3,q+2)}const q=k+(seg-1)*2;idx.push(q,q+1,q+2)}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('bl',new THREE.BufferAttribute(new Float32Array(b),4));g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx),1));return g;
}
// the grass shaders are shared with Aritor's lawns (aritor/greenery.js): `decl` declares what `site` reads. `site` runs for a blade rooted at
// world c (d meters from the eye, r1 r2 its own numbers, live 0 when its ring hides it) and sets g (ground height), H (blade height,
// 0 hides it), A (albedo at mid height) and under (0..1 shade from what grows above)
export const grassVS=(decl,site)=>`${NOISE}${decl}
uniform vec3 uCamPos,uWindV;uniform float uTime;uniform vec4 uFade;in vec4 bl;in vec2 iT;
out vec3 vP,vN,vC;out vec2 vG;
float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
void main(){vec2 c=iT+bl.xy;float d=distance(vec3(c.x,uCamPos.y,c.y),uCamPos);
  float r1=hs(c+0.7),r2=hs(c+5.3),live=step(uFade.x,d+r2*uFade.y)*step(d+r2*uFade.w,uFade.z);float g,H,under;vec3 A;
  ${site}
  float W=position.z*mix(1.0,0.75,bl.w),t=position.y;
  vec2 f=vec2(cos(bl.z),sin(bl.z)),s=vec2(-f.y,f.x);float gust=in2(c*0.021-uWindV.xz*uTime*0.16)*0.75+in2(c*0.16-uWindV.xz*uTime*0.6)*0.6;
  float lean=(0.35+0.75*r2)*t*t*H;vec2 w=uWindV.xz*t*t*H*(gust*0.75-0.12+0.10*sin(uTime*3.1+c.x*1.7+r1*6.0));vec3 p=vec3(c.x,g-0.03,c.y);p.xz+=f*lean+w;p.y+=H*t*(1.0-0.28*(0.35+0.75*r2)*t)-dot(w,w)*0.4;
  vec3 V=normalize(uCamPos-p);vec3 sd=vec3(s.x,0.0,s.y);float wd=W*(1.0-pow(t,1.8))*step(0.001,H);p+=sd*position.x*wd;
  vec3 tan=normalize(vec3(f.x*lean*2.0,H,f.y*lean*2.0)+1e-4),n=normalize(cross(sd,tan));if(dot(n,V)<0.0)n=-n;n=normalize(n+sd*position.x*0.55*sign(dot(n,V)));vN=normalize(mix(n,vec3(0.0,1.0,0.0),0.35+0.35*smoothstep(12.0,40.0,d)));
  vC=A*(0.45+0.95*t);vP=p;vG=vec2(t,under);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
// `add` adds light of the city's own (lantern glow) to c
export const grassFS=(decl='',add='')=>`${NOISE}${LIGHT}${decl}in vec3 vP,vN,vC;in vec2 vG;void main(){vec3 V=normalize(uCamPos-vP);float vis=sunVis(vP,vec3(0.0,1.0,0.0),ign(gl_FragCoord.xy))*cloudShade(vP);float ao=mix(0.30,1.0,vG.x)*mix(1.0,0.5,vG.y);
  vec3 c=shadeLeaf(vC,vC*vec3(1.5,1.45,0.5),normalize(vN),V,0.50,ao,vis*mix(0.55,1.0,vG.x));${add}
  o=vec4(min(haze(c,vP),vec3(200.0)),1.0);}`;
const GVS=grassVS(`${GROUND_GLSL}
uniform sampler2D uCover,uMask;`,`vec4 cv=textureLod(uCover,c/768.0+0.5,0.0);float clump=in2(c*0.55),dune=0.0;g=groundH(c);dune=smoothstep(4.2,2.2,g);
  float keep=step(r1,cv.g*1.25-0.16-dune*0.55*smoothstep(0.62,0.42,in2(c*0.75+11.0)))*live;
  H=mix(0.22,0.62,bl.w*bl.w)*mix(0.55,1.45,clump)*mix(1.0,1.55,dune)*(0.55+0.45*cv.g)*keep;under=cv.r;
  A=mix(vec3(0.062,0.122,0.016),vec3(0.150,0.212,0.032),r1);A*=mix(vec3(0.82,0.94,0.9),vec3(1.22,1.10,0.85),in2(c*0.11+3.0));A=mix(A,vec3(0.26,0.225,0.080),step(0.88,r2)*0.8+dune*0.40);`);
const GFS=grassFS();
const RINGS=quality=>[{n:Math.round(5200*quality),seg:3,w:0.0078,r:13,f:[-1,0.01,15,4]},{n:Math.round(1900*quality),seg:2,w:0.013,r:34,f:[10,5,36,8]},{n:Math.round(620*quality),seg:1,w:0.029,r:78,f:[27,8,80,26]}];
// `has(i,j)` (optional) says whether tile i,j holds any grass, so that bare tiles are not drawn at all
export function grassField({base,mk,scene,quality,geos,vs=GVS,fs=GFS,rings=RINGS(quality),defines={...BODY_DEFS,SHTAPS:5},has=null,cap=2200}){
  const R=rings;
  const L=R.map((c,i)=>{const g=tileGeo(c.n,c.seg,77+i,c.w),buf=new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2);buf.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iT',buf);g.instanceCount=0;geos.push(g);
    const m=new THREE.Mesh(g,mk(vs,fs,{...base,uFade:{value:new THREE.Vector4(...c.f)}},defines));m.frustumCulled=false;m.matrixAutoUpdate=false;scene.add(m);return {...c,g,buf,m,cap}});
  return {view(cam,eye,pl){
    for(const c of L){let n=0;const x0=Math.floor((eye.x-c.r)/TILE),x1=Math.floor((eye.x+c.r)/TILE),z0=Math.floor((eye.z-c.r)/TILE),z1=Math.floor((eye.z+c.r)/TILE),inn=c.f[0]-c.f[1]-TILE*0.8;
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const x=(i+0.5)*TILE,z=(j+0.5)*TILE,d=Math.hypot(x-eye.x,z-eye.z);if(d>c.r+3||d<inn-2)continue;let ok=true;for(let k=0;k<4;k++){const p=pl[k],q=p.normal;if(q.x*x+q.z*z+q.y*(eye.y-1)+p.constant<-3.4-Math.abs(q.y)*(4+d*0.7)){ok=false;break}}if(!ok||n>=c.cap||has&&!has(i,j))continue;c.buf.array[n*2]=i*TILE;c.buf.array[n*2+1]=j*TILE;n++}
      c.m.visible=n>0;c.g.instanceCount=n;c.buf.clearUpdateRanges();c.buf.addUpdateRange(0,n*2);c.buf.needsUpdate=true}
  }};
}
