// The island's camera: contact shade, light shafts, temporal smoothing, glow, eye adaptation and film color.
import * as THREE from 'three';
import {Pass,rt} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';

const VIEW='uniform mat4 uInvVP;vec3 worldAt(vec2 uv,float z){vec4 q=uInvVP*vec4(vec3(uv,z)*2.0-1.0,1.0);return q.xyz/q.w;}';
// ground-truth style ambient occlusion at half size: two horizon slices per pixel, turned every frame
const AO=`${VIEW}uniform sampler2D uDepth;uniform vec2 uRes;uniform vec3 uCamPos;uniform float uFrame,uProj;
vec3 P(vec2 u){return worldAt(u,textureLod(uDepth,u,0.0).r);}
void main(){float z=textureLod(uDepth,vUv,0.0).r;if(z>=1.0){o=vec4(1.0);return;}vec2 e=1.0/uRes;vec3 p=worldAt(vUv,z);
  vec3 r=P(vUv+vec2(e.x,0.0))-p,l=p-P(vUv-vec2(e.x,0.0)),t=P(vUv+vec2(0.0,e.y))-p,b=p-P(vUv-vec2(0.0,e.y));vec3 dx=dot(r,r)<dot(l,l)?r:l,dy=dot(t,t)<dot(b,b)?t:b;vec3 n=normalize(cross(dx,dy));
  vec3 v=uCamPos-p;float d=length(v);v/=d;if(dot(n,v)<0.0)n=-n;p+=v*d*0.0015;
  vec2 g=gl_FragCoord.xy+5.588238*mod(uFrame,16.0);float j=fract(52.9829189*fract(0.06711056*g.x+0.00583715*g.y)),j2=fract(j*7.13+uFrame*0.618);
  float R=clamp(d*0.045,0.35,2.6),px=min(R*uProj/d,0.16),s=0.0;
  for(int k=0;k<2;k++){float a=(float(k)+j)*1.5707963;vec2 dir=vec2(cos(a),sin(a)*uRes.x/uRes.y)*px;
    for(int q=0;q<2;q++){float m=0.0;for(int i=0;i<5;i++){float f=(float(i)+j2)/5.0;f=f*f+0.02;vec3 w=P(vUv+dir*f*(q==0?1.0:-1.0))-p;float L=length(w);m=max(m,dot(w/max(L,1e-4),n)*smoothstep(R,R*0.35,L));}s+=clamp(m-0.05,0.0,1.0);}}
  o=vec4(pow(1.0-s*0.25,1.7),0.0,0.0,1.0);}`;
const AOBLUR=`uniform sampler2D t,uDepth;uniform vec2 uRes;uniform float uNear;float L(vec2 u){return uNear/max(1.0-textureLod(uDepth,u,0.0).r,1e-7);}
void main(){float c=L(vUv),s=0.0,w=0.0;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 u=vUv+vec2(x,y)/uRes;float d=L(u),k=exp(-abs(d-c)/(c*0.02+0.02));s+=textureLod(t,u,0.0).r*k;w+=k;}o=vec4(s/w);}`;
// the opaque picture with contact shade, copied together with its depth so water and mist can read it while drawing over it
const COMPOSE=`uniform sampler2D uCol,uDepth,uAO;uniform float uNear;void main(){float z=textureLod(uDepth,vUv,0.0).r;vec3 c=textureLod(uCol,vUv,0.0).rgb;float d=uNear/max(1.0-z,1e-7),a=textureLod(uAO,vUv,0.0).r;
  if(z<1.0)c*=mix(vec3(1.0),mix(vec3(a),vec3(1.0),vec3(0.16,0.12,0.08)),0.85*exp(-d/260.0));o=vec4(c,1.0);gl_FragDepth=z;}`;
const SHAFT=`${NOISE}${LIGHT}${VIEW}uniform sampler2D uDepth;uniform vec4 uMist;uniform float uOpen;
void main(){float z=textureLod(uDepth,vUv,0.0).r;vec3 p=worldAt(vUv,z),d=p-uCamPos;float L=min(length(d),130.0);d=normalize(d);float j=ign(gl_FragCoord.xy),m=dot(d,uSunDir),g=0.72;
  float ph=(1.0-g*g)/pow(1.0+g*g-2.0*g*m,1.5)*0.25+0.10,s=0.0,mi=0.0,pt=0.0;const int N=STEPS;
  for(int i=0;i<N;i++){float u=(float(i)+1.0)/float(N),t1=L*u*u,dt=t1-pt,t=pt+dt*j;pt=t1;vec3 q=uCamPos+d*t;float v=0.0;
    for(int c=0;c<4;c++){vec3 k=(uShM[c]*vec4(q,1.0)).xyz;vec2 e=abs(k.xy-0.5);if(max(e.x,e.y)<0.48){v=shTap(vec3(k.xy,k.z-0.0006),c);break;}}
    vec3 r=q-uMist.xyz;float ms=exp(-dot(r*vec3(1.0,0.75,1.0),r)/(uMist.w*uMist.w));float dn=0.00055*exp(-max(q.y-2.0,0.0)/26.0)+0.018*ms;s+=v*dn*dt;mi+=dn*dt*0.6;}mi*=uOpen;
  o=vec4(uSunCol*s*ph+skyLight(vec3(0,1,0))*mi*0.45,1.0-exp(-mi*0.5));}`;
const TAA=`${VIEW}uniform sampler2D uCur,uHist,uDepth,uShaft;uniform mat4 uPrevVP,uBack,uBody,uBodyWas;uniform vec4 uBodyBox;uniform vec2 uRes;uniform float uReset;uniform vec2 uJit;
vec3 tm(vec3 c){return c/(1.0+max(c.r,max(c.g,c.b)));}vec3 itm(vec3 c){return c/max(1.0-max(c.r,max(c.g,c.b)),1e-3);}
vec3 yc(vec3 c){return vec3(dot(c,vec3(0.25,0.5,0.25)),dot(c,vec3(0.5,0.0,-0.5)),dot(c,vec3(-0.25,0.5,-0.25)));}vec3 cy(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
vec3 cub(sampler2D t,vec2 u){vec2 p=u*uRes,c=floor(p-0.5)+0.5,f=p-c;vec2 w0=f*(-0.5+f*(1.0-0.5*f)),w1=1.0+f*f*(-2.5+1.5*f),w2=f*(0.5+f*(2.0-1.5*f)),w3=f*f*(-0.5+0.5*f),w=w1+w2;vec2 a=(c-1.0)/uRes,b=(c+2.0)/uRes,m=(c+w2/w)/uRes;
  vec4 s=vec4(textureLod(t,vec2(m.x,a.y),0.0).rgb,1.0)*w.x*w0.y+vec4(textureLod(t,vec2(a.x,m.y),0.0).rgb,1.0)*w0.x*w.y+vec4(textureLod(t,m,0.0).rgb,1.0)*w.x*w.y+vec4(textureLod(t,vec2(b.x,m.y),0.0).rgb,1.0)*w3.x*w.y+vec4(textureLod(t,vec2(m.x,b.y),0.0).rgb,1.0)*w.x*w3.y;return max(s.rgb/s.a,vec3(0.0));}
void main(){vec2 e=1.0/uRes;vec3 m1=vec3(0.0),m2=vec3(0.0),cur=vec3(0.0);float zc=1.0,ws=0.0;vec2 zo=vec2(0.0);vec4 sh=vec4(0.0);float sw=0.0;
  float zz=textureLod(uDepth,vUv,0.0).r;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=vec2(x,y)*e*2.0;sh+=textureLod(uShaft,vUv+q,0.0);sw+=1.0;}sh/=sw;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=vec2(x,y)*e;vec3 c=textureLod(uCur,vUv+q,0.0).rgb;c=c*(1.0-sh.a)+sh.rgb;c=yc(tm(c));m1+=c;m2+=c*c;float z=textureLod(uDepth,vUv+q,0.0).r;if(z<zc){zc=z;zo=q;}
    vec2 dd=vec2(x,y)-uJit;float w=exp(-2.29*dot(dd,dd));cur+=c*w;ws+=w;}
  cur/=ws;m1/=9.0;m2/=9.0;vec3 sg=sqrt(max(m2-m1*m1,0.0));vec3 p=worldAt(vUv+zo,zc);
  // where this was a frame ago, straight from screen to screen: by way of the world a place far from its middle would lose its last inches
  vec4 q=uBack*vec4(vec3(vUv+zo,zc)*2.0-1.0,1.0);float body=1.0;if(uBodyBox.w>0.0){vec3 l=(uBody*vec4(p,1.0)).xyz;if(abs(l.x)<uBodyBox.x&&l.y>-uBodyBox.w&&l.y<uBodyBox.y&&abs(l.z)<uBodyBox.z){q=uPrevVP*vec4((uBodyWas*vec4(l,1.0)).xyz,1.0);body=0.76;}}
  vec2 pu=q.xy/q.w*0.5+0.5-zo;
  float k=0.93;if(any(greaterThan(abs(pu-0.5),vec2(0.5)))||q.w<=0.0||uReset>0.5)k=0.0;
  vec3 h=yc(tm(cub(uHist,pu)));vec3 lo=m1-sg*1.25,hi=m1+sg*1.25;vec3 ce=0.5*(lo+hi),ex=0.5*(hi-lo)+1e-4,v=h-ce;vec3 a=abs(v/ex);float ma=max(a.x,max(a.y,a.z));if(ma>1.0)h=ce+v/ma;
  float sp=length((pu-vUv)*uRes);k*=mix(1.0,0.90,clamp(sp/24.0,0.0,1.0));
  k*=body;   // its own parts move too, so it leans on the past less
  o=vec4(itm(cy(mix(cur,h,k))),1.0);if(any(isnan(o))||any(isinf(o)))o=vec4(0.0,0.0,0.0,1.0);}`;
const DOWN=`uniform sampler2D t;uniform vec2 uPx;uniform float uFirst;vec3 s(vec2 d){return min(textureLod(t,vUv+d*uPx,0.0).rgb,vec3(400.0));}float kw(vec3 c){return 1.0/(1.0+max(c.r,max(c.g,c.b)));}
void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1)),m=s(vec2(1,-1));
  vec3 q0=(j+k+l+m)*0.25,q1=(a+b+d+e)*0.25,q2=(b+c+e+f)*0.25,q3=(d+e+g+h)*0.25,q4=(e+f+h+i)*0.25;
  if(uFirst>0.5){float w0=kw(q0)*0.5,w1=kw(q1)*0.125,w2=kw(q2)*0.125,w3=kw(q3)*0.125,w4=kw(q4)*0.125;o=vec4((q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4),1.0);}else o=vec4(q0*0.5+(q1+q2+q3+q4)*0.125,1.0);}`;
const UP=`uniform sampler2D t,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0.0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=textureLod(t,vUv+vec2(x,y)*uPx,0.0).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(mix(textureLod(uB,vUv,0.0).rgb,c/16.0,uK),1.0);}`;
// middle brightness of the frame, weighted to the center, chased slowly like an eye
const EXPO=`uniform sampler2D t,uPrev;uniform float uDt,uReset,uKeyLo,uKeyHi;void main(){float s=0.0,w=0.0;for(int y=0;y<12;y++)for(int x=0;x<16;x++){vec2 u=(vec2(x,y)+0.5)/vec2(16.0,12.0);float k=exp(-dot(u-0.5,u-0.5)*3.5);s+=k*log(max(dot(textureLod(t,u,0.0).rgb,vec3(0.2126,0.7152,0.0722)),1e-5));w+=k;}
  float l=exp(s/w),ex=clamp(0.38/pow(l,0.56),uKeyLo,uKeyHi),p=textureLod(uPrev,vec2(0.5),0.0).r;o=vec4(uReset>0.5?ex:mix(p,ex,1.0-exp(-uDt*1.4)));}`;
const FINAL=`uniform sampler2D t,uBloom,uExp;uniform vec2 uRes;uniform float uTime,uSharp,uWetK,uBloomK,uSat;uniform vec3 uCool,uWarm;
vec3 agx(vec3 v){v=mat3(0.842479062253094,0.0423282422610123,0.0423756549057051,0.0784335999999992,0.878468636469772,0.0784336,0.0792237451477643,0.0791661274605434,0.879142973793104)*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.0,1.0);vec3 x2=v*v,x4=x2*x2;return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+0.4298*x2+0.1191*v-0.00232;}
vec3 agxI(vec3 v){return mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438,-0.0980208811401368,1.15190312990417,-0.0980434501171241,-0.0990297440797205,-0.0989611768448433,1.15107367264116)*v;}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 S(vec2 u){return textureLod(t,u,0.0).rgb;}
void main(){vec2 e=1.0/uRes,c0=vUv-0.5;vec3 c=S(vUv),a=S(vUv+vec2(e.x,0)),b=S(vUv-vec2(e.x,0)),d=S(vUv+vec2(0,e.y)),f=S(vUv-vec2(0,e.y));
  vec3 mn=min(c,min(min(a,b),min(d,f))),mx=max(c,max(max(a,b),max(d,f)));vec3 am=sqrt(clamp(min(mn,1.0/(1.0+mx))/max(mx,1e-4),0.0,1.0));float w=-0.16*uSharp*dot(am,vec3(0.333));c=max((c+(a+b+d+f)*w)/(1.0+4.0*w),0.0);
  vec3 bl=textureLod(uBloom,vUv,0.0).rgb;c=mix(c,bl,uBloomK);float ex=textureLod(uExp,vec2(0.5),0.0).r;c*=ex;
  c*=1.0-0.34*pow(dot(c0,c0)*2.0,1.3);
  c=agx(c*1.18);
  // film grade: a fuller color range, warm lights and cool shade
  float L=dot(c,vec3(0.2126,0.7152,0.0722));c=pow(max(c,0.0),vec3(1.22));c=mix(c,c*c*(3.0-2.0*c),0.42);c=mix(vec3(L=dot(c,vec3(0.2126,0.7152,0.0722))),c,uSat);c*=mix(uCool,uWarm,smoothstep(0.12,0.75,L));
  c=agxI(c);c=clamp(c,0.0,1.0);
  c+=(h1(gl_FragCoord.xy+fract(uTime)*61.0)-0.5)*(1.6/255.0+0.010*(1.0-L)*0.5);o=vec4(c,1.0);}`;

export function createPost(renderer,{light,ao=true,shaftSteps=18}){
  const P={w:0,h:0,frame:0},I={value:new THREE.Matrix4()},R={value:new THREE.Vector2()},R2={value:new THREE.Vector2()},near={value:0.15};let T=null,flip=0;
  const v=x=>({value:x});
  const pAO=new Pass(AO,{uInvVP:I,uDepth:v(null),uRes:R2,uCamPos:light.U.uCamPos,uFrame:light.U.uFrame,uProj:v(1)}),pAB=new Pass(AOBLUR,{t:v(null),uDepth:v(null),uRes:R2,uNear:near}),pC=new Pass(COMPOSE,{uCol:v(null),uDepth:v(null),uAO:v(null),uNear:near},{depth:true});
  const pS=new Pass(SHAFT,{...light.U,uInvVP:I,uDepth:v(null),uMist:v(new THREE.Vector4(8,8,20,15)),uOpen:v(1)},{defines:{...BODY_DEFS,STEPS:shaftSteps}}),pT=new Pass(TAA,{uInvVP:I,uCur:v(null),uHist:v(null),uDepth:v(null),uShaft:v(null),uPrevVP:v(new THREE.Matrix4()),uBack:v(new THREE.Matrix4()),uBody:v(new THREE.Matrix4()),uBodyWas:v(new THREE.Matrix4()),uBodyBox:v(new THREE.Vector4()),uRes:R,uReset:v(1),uJit:v(new THREE.Vector2())});
  const pD=new Pass(DOWN,{t:v(null),uPx:v(new THREE.Vector2()),uFirst:v(0)}),pU=new Pass(UP,{t:v(null),uB:v(null),uPx:v(new THREE.Vector2()),uK:v(0.6)}),pE=new Pass(EXPO,{t:v(null),uPrev:v(null),uDt:v(0),uReset:v(1),uKeyLo:v(0.08),uKeyHi:v(13)}),pF=new Pass(FINAL,{t:v(null),uBloom:v(null),uExp:v(null),uRes:R,uTime:v(0),uSharp:v(1),uWetK:v(0),uBloomK:v(0.055),uSat:v(1.4),uCool:v(new THREE.Vector3(0.965,1.0,1.045)),uWarm:v(new THREE.Vector3(1.03,1.0,0.965))});
  const ex=[0,1].map(()=>rt(1,1,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}));
  const drop=()=>{if(!T)return;for(const t of [T.A,T.B,T.ao,T.ab,T.sh,...T.h,...T.d,...T.u])t.dispose();T.A.depthTexture.dispose();T.B.depthTexture.dispose();T=null};
  P.resize=(w,h)=>{
    if(w===P.w&&h===P.h)return false;drop();P.w=w;P.h=h;const w2=Math.ceil(w/2),h2=Math.ceil(h/2);R.value.set(w,h);R2.value.set(w2,h2);
    const dt=()=>{const d=new THREE.DepthTexture(w,h,THREE.FloatType);d.minFilter=d.magFilter=THREE.NearestFilter;return d};
    T={A:rt(w,h,{depthBuffer:true,depthTexture:dt()}),B:rt(w,h,{depthBuffer:true,depthTexture:dt()}),ao:rt(w2,h2,{type:THREE.UnsignedByteType}),ab:rt(w2,h2,{type:THREE.UnsignedByteType}),sh:rt(w2,h2),h:[rt(w,h),rt(w,h)],d:[],u:[]};
    let a=w2,b=h2;for(let i=0;i<7&&Math.min(a,b)>4;i++){T.d.push(rt(a,b));T.u.push(rt(a,b));a=Math.ceil(a/2);b=Math.ceil(b/2)}
    pT.u.uReset.value=1;pE.u.uReset.value=1;return true;
  };
  P.cut=()=>{pT.u.uReset.value=1;pE.u.uReset.value=1};
  // one big thing that moves with or past the camera (a matrix, and [half its width, how high, half its length, how far below its foot]; null for none): the smoothing
  // follows it from frame to frame instead of smearing it over what is behind
  const was=new THREE.Matrix4();let had=false;
  P.follow=(m,box)=>{const u=pT.u;if(!m){had=false;u.uBodyBox.value.w=0;return}u.uBody.value.copy(m).invert();u.uBodyWas.value.copy(had?was:m);u.uBodyBox.value.fromArray(box);was.copy(m);had=true};
  Object.defineProperty(P,'T',{get:()=>T});
  P.passes={pS,pF,pE};
  // after the opaque picture: shade contacts, hand over a copy for water to read
  P.afterOpaque=(cam,invVP)=>{
    I.value.copy(invVP);near.value=cam.near;pAO.u.uProj.value=0.5/Math.tan(cam.fov*Math.PI/360)/cam.aspect;
    if(ao){pAO.u.uDepth.value=T.A.depthTexture;pAO.render(renderer,T.ao);pAB.u.t.value=T.ao.texture;pAB.u.uDepth.value=T.A.depthTexture;pAB.render(renderer,T.ab)}
    else{renderer.setRenderTarget(T.ab);renderer.setClearColor(0xffffff,1);renderer.clear(true,false,false)}
    pC.u.uCol.value=T.A.texture;pC.u.uDepth.value=T.A.depthTexture;pC.u.uAO.value=T.ab.texture;pC.render(renderer,T.B);
  };
  P.finish=(dt,time,prevVP,jit,out=null)=>{
    pS.u.uDepth.value=T.B.depthTexture;pS.render(renderer,T.sh);
    const src=T.h[flip],dst=T.h[1-flip];pT.u.uCur.value=T.B.texture;pT.u.uHist.value=src.texture;pT.u.uDepth.value=T.B.depthTexture;pT.u.uShaft.value=T.sh.texture;pT.u.uPrevVP.value.copy(prevVP);pT.u.uBack.value.multiplyMatrices(prevVP,I.value);pT.u.uJit.value.copy(jit);pT.render(renderer,dst);pT.u.uReset.value=0;
    let t=dst;T.d.forEach((q,i)=>{pD.u.t.value=t.texture;pD.u.uPx.value.set(1/t.width,1/t.height);pD.u.uFirst.value=i?0:1;pD.render(renderer,q);t=q});
    const L=T.d.length;let up=T.d[L-1];for(let i=L-2;i>=0;i--){pU.u.t.value=up.texture;pU.u.uB.value=T.d[i].texture;pU.u.uPx.value.set(1/up.width,1/up.height);pU.u.uK.value=0.62;pU.render(renderer,T.u[i]);up=T.u[i]}
    pE.u.t.value=T.d[Math.min(4,L-1)].texture;pE.u.uPrev.value=ex[flip].texture;pE.u.uDt.value=dt;pE.render(renderer,ex[1-flip]);pE.u.uReset.value=0;
    pF.u.t.value=dst.texture;pF.u.uBloom.value=up.texture;pF.u.uExp.value=ex[1-flip].texture;pF.u.uTime.value=time;pF.render(renderer,out);flip=1-flip;
  };
  P.last=pF.scene;   // the pass that may draw straight to the screen
  P.dispose=()=>{drop();ex.forEach(e=>e.dispose());for(const p of [pAO,pAB,pC,pS,pT,pD,pU,pE,pF])p.dispose()};
  return P;
}
