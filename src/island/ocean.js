// The sea: three sizes of wind waves summed on the GPU by an inverse FFT, shore breakers on top, and a surface that refracts, absorbs,
// mirrors the sky and the shore, glitters and foams.
import * as THREE from 'three';
import {Pass,rt,HEAD,clipGrid,CLIP,dataTex} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {SHORE} from './shorewaves.js';
import {mulberry32} from '../lib/rng.js';

export const PATCH=[173,41,9.7];
const HALFN=88;
// wind-sea spectrum (JONSWAP-like) on an n x n lattice; each patch only keeps the wavelengths the others cannot hold
function spectrum(n,L,lo,hi,wind,dir,amp,rand){
  const h0=new Float32Array(n*n*4),g=9.81,Lw=wind*wind/g,gs=()=>{const u=Math.max(1e-9,rand()),v=rand();const r=Math.sqrt(-2*Math.log(u));return [r*Math.cos(6.2831853*v),r*Math.sin(6.2831853*v)]};
  const R=new Float32Array(n*n*2),dk=2*Math.PI/L;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const kx=(i<n/2?i:i-n)*dk,kz=(j<n/2?j:j-n)*dk,k=Math.hypot(kx,kz),q=(j*n+i)*2;const [a,b]=gs();if(k<1e-6||k<lo||k>=hi)continue;
    const c=(kx*dir[0]+kz*dir[1])/k,P=amp*Math.exp(-1/(k*k*Lw*Lw))/(k**4)*(0.25+c*c*(c>0?1:0.25))*Math.exp(-k*k*0.00012);const s=Math.sqrt(P/2)*dk;R[q]=a*s;R[q+1]=b*s;
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=(j*n+i)*4,a=(j*n+i)*2,b=(((n-j)%n)*n+(n-i)%n)*2;h0[q]=R[a];h0[q+1]=R[a+1];h0[q+2]=R[b];h0[q+3]=-R[b+1]}
  return dataTex(h0,n,n,THREE.RGBAFormat,THREE.FloatType,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
}
const EVOLVE=`uniform sampler2D t0;uniform float uT,uL,uN;vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
void main(){vec2 c=floor(gl_FragCoord.xy);vec2 k=(c-step(uN*0.5,c)*uN)*6.2831853/uL;float l=max(length(k),1e-5);vec4 h0=texelFetch(t0,ivec2(c),0);float w=sqrt(9.81*l)*uT;vec2 e=vec2(cos(w),sin(w));
  vec2 h=cm(h0.xy,e)+cm(h0.zw,vec2(e.x,-e.y));vec2 ih=vec2(-h.y,h.x),dx=ih*k.x/l,dz=ih*k.y/l;o=vec4(h.x-dx.y,h.y+dx.x,dz);}`;
const FFT=`uniform sampler2D t;uniform float uNs,uN;uniform bool uH;
void main(){vec2 c=floor(gl_FragCoord.xy);float i=uH?c.x:c.y,e=floor(i/uNs)*(uNs*0.5)+mod(i,uNs*0.5);vec4 a=texelFetch(t,ivec2(uH?vec2(e,c.y):vec2(c.x,e)),0),b=texelFetch(t,ivec2(uH?vec2(e+uN*0.5,c.y):vec2(c.x,e+uN*0.5)),0);
  float q=6.2831853*i/uNs;vec2 w=vec2(cos(q),sin(q));o=a+vec4(w.x*b.x-w.y*b.y,w.x*b.y+w.y*b.x,w.x*b.z-w.y*b.w,w.x*b.w+w.y*b.z);}`;
// disp: x, height, z  |  slope: dh/dx, dh/dz, fold (below 0 the crest turns over)
const DISP=`uniform sampler2D t;uniform float uCh;void main(){vec4 a=texelFetch(t,ivec2(gl_FragCoord.xy),0);o=vec4(-a.y*uCh,a.x,-a.z*uCh,1.0);}`;
const SLOPE=`uniform sampler2D t;uniform float uL,uN;void main(){ivec2 c=ivec2(gl_FragCoord.xy);int n=int(uN);vec3 a=texelFetch(t,ivec2((c.x+1)%n,c.y),0).xyz,b=texelFetch(t,ivec2((c.x+n-1)%n,c.y),0).xyz,d=texelFetch(t,ivec2(c.x,(c.y+1)%n),0).xyz,e=texelFetch(t,ivec2(c.x,(c.y+n-1)%n),0).xyz;
  float s=2.0*uL/uN;vec3 x=(a-b)/s,z=(d-e)/s;float J=(1.0+x.x)*(1.0+z.z)-x.z*z.x;o=vec4(x.y/(1.0+x.x),z.y/(1.0+z.z),J,x.y*x.y+z.y*z.y);}`;
const FOAM=`
vec2 hh(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+n*0.013);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 vor(vec2 u,float n){vec2 p=u*n,i=floor(p),f=fract(p);float a=9.0,b=9.0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+hh(i+g,n)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return vec2(sqrt(a),sqrt(b)-sqrt(a));}
void main(){vec2 u=vUv,w=u+0.018*vec2(sin(u.y*18.85+sin(u.x*12.566)*2.0),sin(u.x*18.85+sin(u.y*12.566)*2.0));
  float a=1.0-smoothstep(0.0,0.20,vor(w,7.0).y),b=1.0-smoothstep(0.0,0.26,vor(w+0.3,15.0).y),c=1.0-smoothstep(0.0,0.35,vor(w,34.0).y),d=1.0-smoothstep(0.0,0.5,vor(w,70.0).y);
  float n=1.0-vor(u,5.0).x,m=1.0-vor(u+0.5,11.0).x;o=vec4(clamp(a*0.75+b*0.55*n+c*0.25,0.0,1.0),clamp(b*0.5+c*0.6+d*0.5,0.0,1.0),n*0.6+m*0.4,vor(u,90.0).x);}`;

const WAVES=`
uniform sampler2D uD0,uD1,uD2,uS0,uS1,uS2;
vec3 swell(vec4 s){float o=s.b,sh=smoothstep(0.5,14.0,s.r);return vec3(mix(0.085,1.0,o)*sh,mix(0.34,1.0,o)*sh,mix(0.70,1.0,o)*smoothstep(-0.5,4.0,s.r));}`;
const VS=`${CLIP(HALFN)}
uniform float uTime;uniform vec3 uCamPos;${NOISE}${SHORE}${WAVES}
out vec3 vP;out vec2 vQ;out float vC;
void main(){float c;vec2 p=clipXZ(position,uGridAt,c);vQ=p;vC=c;vec4 s=shoreAt(p);
#ifndef LAKE
  if(any(greaterThan(abs(p),vec2(383.0))))s=vec4(200.0,-46.0,1.0,-300.0);
#endif
  vec3 a=swell(s),d=vec3(0.0);
  d+=textureLod(uD0,p/${PATCH[0].toFixed(1)},max(0.0,log2(c/0.68))).xyz*a.x;d+=textureLod(uD1,p/${PATCH[1].toFixed(1)},max(0.0,log2(c/0.16))).xyz*a.y;if(c<0.6)d+=textureLod(uD2,p/${PATCH[2].toFixed(1)},max(0.0,log2(c/0.038))).xyz*a.z;
  if(s.r<60.0)d.y+=breaker(p,s.r,s.b).x;
  float rf=smoothstep(3.0,0.9,-s.g)*smoothstep(-70.0,-92.0,s.a);if(rf>0.0){float k=fract(s.a/-26.0-uTime/9.0+in2(p*0.02)*1.2),x=(k-0.35)*26.0;d.y+=rf*0.75*exp(-pow(x/(x<0.0?3.2:1.6),2.0));}
  
#ifdef LAKE
  d.y+=uTide;
#endif
  float cur=length(p-uCamPos.xz);vP=vec3(p.x+d.x,d.y-cur*cur/12742000.0,p.y+d.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FS=`${NOISE}${LIGHT}${SHORE}${WAVES}
uniform float uNight;uniform sampler2D uScene,uDepth,uFoam;uniform mat4 uInvVP,uVP;uniform vec2 uRes;in vec3 vP;in vec2 vQ;in float vC;
vec3 worldAt(vec2 uv,float z){vec4 q=uInvVP*vec4(vec3(uv,z)*2.0-1.0,1.0);return q.xyz/q.w;}
#ifdef LAKE
uniform vec3 uAbs,uShallow,uDeep;
#define ABS uAbs
#define LEVEL(y) ((y)-uTide)
#else
const vec3 ABS=vec3(0.62,0.070,0.044),uShallow=vec3(0.0,0.112,0.122),uDeep=vec3(0.002,0.034,0.070);
#define LEVEL(y) (y)
#endif
void main(){
  vec2 q=vQ,uv=gl_FragCoord.xy/uRes;vec4 s=shoreAt(q);
#ifndef LAKE
  if(any(greaterThan(abs(q),vec2(383.0))))s=vec4(200.0,-46.0,1.0,-300.0);
#endif
  vec3 toV=uCamPos-vP;float dist=length(toV);vec3 V=toV/dist,a=swell(s);
  vec4 s0=texture(uS0,q/${PATCH[0].toFixed(1)}),s1=texture(uS1,q/${PATCH[1].toFixed(1)}),s2=texture(uS2,q/${PATCH[2].toFixed(1)});
  vec2 sl=s0.xy*a.x+s1.xy*a.y+s2.xy*a.z*1.1;
  // what the mipmaps averaged away comes back as roughness
  float var=max(s0.w-dot(s0.xy,s0.xy),0.0)*a.x*a.x+max(s1.w-dot(s1.xy,s1.xy),0.0)*a.y*a.y+max(s2.w-dot(s2.xy,s2.xy),0.0)*a.z*a.z;
  vec3 br=vec3(0.0);
  if(s.r<60.0){const float e=0.22;br=breaker(q,s.r,s.b);vec2 gx=vec2(shoreAt(q+vec2(1.5,0.0)).r-s.r,shoreAt(q+vec2(0.0,1.5)).r-s.r)/1.5;float hx=breaker(q+vec2(e,0.0),s.r+gx.x*e,s.b).x,hz=breaker(q+vec2(0.0,e),s.r+gx.y*e,s.b).x;sl+=vec2(hx-br.x,hz-br.x)/e;sl*=mix(1.0,smoothstep(-0.02,0.35,LEVEL(vP.y)-s.g),0.85);}
  vec3 N=normalize(vec3(-sl.x,1.0,-sl.y));if(dot(N,V)<0.02)N=normalize(N+V*(0.03-dot(N,V)));
  float zs=texture(uDepth,uv).r;vec3 bot=worldAt(uv,zs);float thick=max(0.0,dot(bot-vP,-V)),deep=vP.y-bot.y;
  // bend the view of the bottom, but never pull in something standing in front of the water
  vec2 off=N.xz*vec2(1.0,1.0)*min(thick,2.2)*0.11/max(dist*0.55,1.0);off.y=-off.y;vec2 ru=clamp(uv+off,vec2(0.001),vec2(0.999));float zr=texture(uDepth,ru).r;vec3 b2=worldAt(ru,zr);if(dot(b2-vP,-V)<0.0||zr<gl_FragCoord.z){ru=uv;b2=bot;}
  float len=min(length(b2-vP),400.0);vec3 T=exp(-ABS*len);
  float sunIn=cloudShade(vP),vis=sunVis(vP,vec3(0.0,1.0,0.0),ign(gl_FragCoord.xy));vec3 amb=skyLight(vec3(0.0,1.0,0.0)),sun=uSunCol*max(uSunDir.y,0.0)*sunIn;
  vec3 scat=(sun*0.95+amb)*mix(uShallow,uDeep,smoothstep(4.0,24.0,-s.g));
  vec3 under=texture(uScene,ru).rgb*T+scat*(1.0-exp(-vec3(0.20,0.15,0.13)*len*mix(0.45,1.0,smoothstep(1.5,7.0,-s.g))));
  // light through thin crests
  float cr=smoothstep(0.05,0.9,LEVEL(vP.y))*pow(max(dot(-V,normalize(uSunDir*vec3(1,0.3,1)+N*0.35)),0.0),3.0);under+=uSunCol*sunIn*vec3(0.02,0.20,0.17)*cr*1.4;
  float nv=max(dot(N,V),0.20*smoothstep(0.02,0.18,br.x)),F=0.02+0.98*pow(1.0-nv,5.0)*mix(1.0,0.62,smoothstep(0.0,0.03,var));
  float al=sqrt(clamp(var*0.55+0.00035+dist*0.0000022,0.0,0.09));
  vec3 R=reflect(-V,N);R.y=abs(R.y)+0.004;R=normalize(R);vec3 ref=envAt(R,clamp(sqrt(al)*0.85-0.08,0.0,0.6));
  #ifdef SSR
  {float st=0.35+dist*0.012,j=ign(gl_FragCoord.xy+7.0);vec3 p=vP+R*st*j;float hit=0.0;vec2 hu=uv;float lst=0.0;
    for(int i=0;i<SSR;i++){p+=R*st;st*=1.17;vec4 c=uVP*vec4(p,1.0);if(c.w<=0.0)break;vec3 n=c.xyz/c.w*0.5+0.5;if(any(greaterThan(abs(n.xy-0.5),vec2(0.5)))||n.z>1.0)break;float z=texture(uDepth,n.xy).r;
      if(z<n.z&&z<1.0){vec3 w=worldAt(n.xy,z);float dd=dot(w-p,-normalize(p-uCamPos));if(dd<st*1.8+1.0&&LEVEL(w.y)>-0.2){vec3 lo=p-R*st,hi=p;for(int k=0;k<5;k++){vec3 md=(lo+hi)*0.5;vec4 c2=uVP*vec4(md,1.0);vec3 n2=c2.xyz/c2.w*0.5+0.5;if(texture(uDepth,n2.xy).r<n2.z){hi=md;hu=n2.xy;}else lo=md;}vec2 e=smoothstep(vec2(0.5),vec2(0.38),abs(hu-0.5));hit=e.x*e.y;break;}}}
    if(hit>0.0)ref=mix(ref,min(textureLod(uScene,hu,0.0).rgb,vec3(20.0)),hit);}
  #endif
  vec3 H=normalize(uSunDir+V);float nh=max(dot(N,H),0.0),vh=max(dot(V,H),0.0),nl=max(dot(N,uSunDir),0.0);
  float spec=min(ggx(nh,max(al,0.018))*(0.02+0.98*pow(1.0-vh,5.0))*0.25/max(nv*0.9+0.1,0.1)*3.14159265,900.0);
  vec3 c=mix(under,ref,F)+uSunCol*sunIn*vis*spec*step(0.001,nl);
  // foam: whitecaps outside, breakers over the reef, rolling fronts and lace in the bay
  vec4 fa=texture(uFoam,q/7.5+sl*0.05),fb2=texture(uFoam,q.yx/3.1+0.3-uTime*0.004);float lace=fa.r*0.65+fb2.r*0.5,fine=fa.g*0.5+fb2.g*0.6;
  float fo=smoothstep(0.62,0.05,s0.z*0.5+s1.z*0.5-0.10*(1.0-fa.b))*s.b*smoothstep(0.35,0.75,fine+fa.b*0.4);
  float rf=smoothstep(2.6,0.7,-s.g)*smoothstep(-66.0,-90.0,s.a);if(rf>0.0){float k=fract(s.a/-26.0-uTime/9.0+in2(q*0.02)*1.2);float w=smoothstep(0.30,0.40,k)*exp(-(k-0.38)*3.6);w=max(w*1.25,0.20);fo=max(fo,smoothstep(1.0-w*rf,1.35-w*rf*0.9,lace*0.55+fine*0.35+fa.b*0.35+0.22));}
  if(s.r<26.0){float f,am,lv=sheet(q,f,am);float dn=max(deep,0.0);
    fo=max(fo,smoothstep(1.0-br.y*1.15,1.22-br.y*0.8,fine*0.45+lace*0.35+0.38));
    float tr=clamp(br.z*0.62*smoothstep(22.0,8.0,s.r),0.0,1.0);fo=max(fo,smoothstep(1.0-tr,1.25-tr*0.55,lace*0.95+0.10)*0.9);
    float nearS=smoothstep(5.5,0.0,s.r);float age=f<0.30?0.0:(f-0.30)/0.70;float la=nearS*(1.0-age*0.80);fo=max(fo,smoothstep(1.02-la*0.75,1.30-la*0.5,lace+0.12)*0.85);
    float ed=smoothstep(0.050+0.03*fa.b,0.004,dn)*nearS;fo=max(fo,ed*(f<0.34?1.0:1.0-age*0.75)*smoothstep(0.10,0.45,fine+0.25));}
  fo=clamp(fo,0.0,1.0);
  vec3 fc=vec3(0.86,0.90,0.92)*(uSunCol*(0.35+0.65*max(dot(normalize(N+vec3(0.0,0.5,0.0)),uSunDir),0.0))*sunIn*vis+amb*0.95)*(0.62+0.38*fine);c=mix(c,fc,fo*0.94);
  // after dark the breaking water lights up from within
#ifndef LAKE
  if(uNight>0.01){float gl=fo*(0.15+0.85*fine)*mix(0.35,1.15,clamp(lace,0.0,1.0))*smoothstep(26.0,4.0,s.r)*(0.35+0.65*in2(q*0.6+uTime*0.15))+br.y*0.9+0.25*rf*fo;vec2 sq=q*7.0,si=floor(sq);float sp=step(0.965,ih(si))*smoothstep(0.38,0.05,length(fract(sq)-0.5-0.25*(vec2(ih(si+3.0),ih(si+9.0))-0.5)))*smoothstep(0.55,0.95,in2(q*0.9-uTime*0.35))*smoothstep(40.0,6.0,dist)*0.8*smoothstep(40.0,10.0,s.r);c+=vec3(0.010,0.30,0.52)*uNight*(gl*gl*0.17+gl*0.03+sp*0.45);}
#endif
  // the very edge of the sheet is a film, not a step
  c=mix(texture(uScene,uv).rgb,c,smoothstep(0.0,0.055,deep+fo*0.02));
  c=haze(c,vP);o=vec4(min(c,vec3(900.0)),1.0);
}`;

// `lake` {map:[cx,cz,size], wind:[3], amp:[3], chop, surf, absorb, shallow, deep} makes it a lake: its shore map covers `map` (see SHORE), the level follows
// O.U.uTide, and there is no reef and no night glow.
export function createOcean(renderer,{light,maps,n=256,seed=5,levels=9,cell=0.25,ssr=26,lake=null}){
  const rand=mulberry32(seed),wd=[0.80,-0.60],fp=dataTypeOpts();
  const C=PATCH.map((L,i)=>{const dk=2*Math.PI/L,next=PATCH[i+1]?2*Math.PI/PATCH[i+1]*3:1e9,lo=i?2*Math.PI/L*3:0;
    const mk=o=>rt(n,n,{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,...o});
    return {L,h0:spectrum(n,L,lo,next,(lake?.wind||[7.6,5.4,3.6])[i],lake?.dir||wd,(lake?.amp||[0.0048,0.0046,0.0050])[i],rand),a:mk(fp),b:mk(fp),disp:mk({generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),slope:mk({generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:8}),dk}});
  const pE=new Pass(EVOLVE,{t0:{value:null},uT:{value:0},uL:{value:1},uN:{value:n}}),pF=new Pass(FFT,{t:{value:null},uNs:{value:2},uN:{value:n},uH:{value:true}}),pD=new Pass(DISP,{t:{value:null},uCh:{value:lake?.chop??1.15}}),pS=new Pass(SLOPE,{t:{value:null},uL:{value:1},uN:{value:n}});
  const foam=new THREE.WebGLRenderTarget(1024,1024,{depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:8}),pFo=new Pass(FOAM);
  const at={value:new THREE.Vector2()},U={...light.U,uGridAt:at,uShoreT:{value:maps.shore},uD0:{value:C[0].disp.texture},uD1:{value:C[1].disp.texture},uD2:{value:C[2].disp.texture},uS0:{value:C[0].slope.texture},uS1:{value:C[1].slope.texture},uS2:{value:C[2].slope.texture},
    uScene:{value:null},uDepth:{value:null},uFoam:{value:foam.texture},uInvVP:{value:new THREE.Matrix4()},uVP:{value:new THREE.Matrix4()},uRes:{value:new THREE.Vector2()}};
  const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+'uniform vec2 uGridAt;\n'+VS,fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+FS,uniforms:U,defines:{...BODY_DEFS,...(ssr?{SSR:ssr}:{}),...(lake?{LAKE:1}:{})}});
  if(lake){const V=a=>({value:new THREE.Vector3(...a)});Object.assign(U,{uMap:{value:new THREE.Vector4(...lake.map,0)},uBlock:{value:new THREE.Vector4(...(lake.block||[1e6,1e6,1,1]))},uBlockUV:{value:new THREE.Vector4(...(lake.blockUV||[0,1,1,1]))},uTide:{value:0},uSurf:{value:lake.surf??0.6},uAbs:V(lake.absorb),uShallow:V(lake.shallow),uDeep:V(lake.deep)})}
  const mesh=new THREE.Mesh(clipGrid(HALFN,levels,cell),mat);mesh.frustumCulled=false;
  // four huge quads carry the sea from the edge of the grid to the horizon
  const O={mesh,U,at:at.value,foam:foam.texture};
  O.paint=()=>{pFo.render(renderer,foam);pFo.dispose()};   // once, when its shader is ready
  // `only`: just that one of the three patches of waves (far water need not have all of them moved every frame)
  O.update=(t,only)=>{
    pE.u.uT.value=t;
    for(const c of only===undefined?C:[C[only%C.length]]){
      pE.u.t0.value=c.h0;pE.u.uL.value=c.L;pE.render(renderer,c.a);let s=c.a,d=c.b;
      for(const h of [true,false])for(let Ns=2;Ns<=n;Ns*=2){pF.u.t.value=s.texture;pF.u.uNs.value=Ns;pF.u.uH.value=h;pF.render(renderer,d);const q=s;s=d;d=q}
      pD.u.t.value=s.texture;pD.render(renderer,c.disp);pS.u.t.value=c.disp.texture;pS.u.uL.value=c.L;pS.render(renderer,c.slope);
    }
  };
  O.dispose=()=>{foam.dispose();for(const c of C){c.h0.dispose();c.a.dispose();c.b.dispose();c.disp.dispose();c.slope.dispose()}for(const p of [pE,pF,pD,pS])p.dispose();mesh.geometry.dispose();mat.dispose()};
  return O;
}
const dataTypeOpts=()=>({type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
