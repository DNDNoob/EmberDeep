// What is inside the volcano, drawn: rock walls, dripstone, crystals, glow-worms over a still lake, the lava at the foot of the throat, sparks and steam.
// Its light is the small 3D map worked out in cave-gen.js, plus the sun and sky wherever they reach in.
import * as THREE from 'three';
import {HEAD} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {LAYER} from './textures.js';
import {GROUND_GLSL} from './terrain.js';
import {skyAt,HOLE_GLSL,THROAT,GROTTO,GLOW} from './cave-gen.js';
import {crystalCluster} from '../assets/island-cave.js';
import {mulberry32} from '../lib/rng.js';
import {bat} from '../assets/island-fauna.js';
import {FLOCK_VS} from './fauna.js';

const f3=v=>`vec3(${v.map(x=>x.toFixed(3)).join(',')})`,F=v=>v.toFixed(3);
// the glow at a point: rgb light, a open sky; dir points to where it comes from, its length tells how one-sided it is
export const CAVE_LIGHT=`uniform sampler3D uCaveL,uCaveD;uniform vec3 uCaveO,uCaveS;
vec4 caveGlow(vec3 p,out vec3 dir){vec3 u=(p-uCaveO)/uCaveS;if(any(greaterThan(abs(u-0.5),vec3(0.499)))){dir=vec3(0.0);return vec4(0.0,0.0,0.0,1.0);}dir=textureLod(uCaveD,u,0.0).xyz;vec4 l=textureLod(uCaveL,u,0.0);return l*vec4(1.0,1.0,1.0,1.0);}
vec3 caveAir(vec3 c,vec3 p,vec3 v,float dist){vec3 d;vec4 a=caveGlow(p+v*min(dist*0.4,9.0),d),b=caveGlow(p+v*min(dist*0.8,20.0),d);float k=1.0-exp(-dist*0.0085);return c*(1.0-k)+((a.rgb+b.rgb)*0.5*0.22+skyLight(vec3(0,1,0))*(a.a+b.a)*0.5*0.30)*k;}`;
const LAVA=`
float lvo(vec2 p,out float id){vec2 i=floor(p),f=fract(p);float a=9.0,b=9.0;id=0.0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),h=vec2(ih(i+g),ih(i+g+31.7));vec2 r=g+0.5+0.42*sin(uTime*0.11+6.2831*h)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h.x;}else b=min(b,d);}return sqrt(b)-sqrt(a);}`;
const WVS=`in float aLow;out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}`;
const WFS=`${HOLE_GLSL}${NOISE}${LIGHT}${CAVE_LIGHT}${LAVA}${GROUND_GLSL}
uniform sampler2DArray tCol,tNor;in vec3 vP,vN;
void main(){
  vec3 p=vP;vec2 tc=p.xz-vec2(${F(THROAT.x)},${F(THROAT.z)});float tr=length(tc);if(p.y>groundH(p.xz)+0.02&&(tr>${F(THROAT.R-0.5)}||tr<0.0))discard;
  vec3 N=normalize(vN),V=uCamPos-p;float dist=length(V);V/=dist;
  vec3 w=pow(abs(N),vec3(5.0));w/=w.x+w.y+w.z;float shaft=smoothstep(17.0,12.5,tr);
  const int R=${LAYER.rock};float s=3.6,q=0.95;vec2 X=p.zy,Y=p.xz,Z=p.xy;
  vec4 ca=texture(tCol,vec3(X/s,R)),cb=texture(tCol,vec3(Y/s,R)),cc=texture(tCol,vec3(Z/s,R)),na=texture(tNor,vec3(X/s,R)),nb=texture(tNor,vec3(Y/s,R)),nc=texture(tNor,vec3(Z/s,R));
  vec3 al=(ca.rgb*ca.rgb*w.x+cb.rgb*cb.rgb*w.y+cc.rgb*cc.rgb*w.z);float h=ca.a*w.x+cb.a*w.y+cc.a*w.z,ro=na.b*w.x+nb.b*w.y+nc.b*w.z,ao=na.a*w.x+nb.a*w.y+nc.a*w.z;
  vec2 A=na.xy*2.0-1.0,B=nb.xy*2.0-1.0,C=nc.xy*2.0-1.0;float cl=smoothstep(15.0,2.5,dist);
  if(cl>0.01){vec4 a2=texture(tNor,vec3(X/q,R)),b2=texture(tNor,vec3(Y/q,R)),c2=texture(tNor,vec3(Z/q,R));A+=(a2.xy*2.0-1.0)*cl;B+=(b2.xy*2.0-1.0)*cl;C+=(c2.xy*2.0-1.0)*cl;float h2=texture(tCol,vec3(X/q,R)).a*w.x+texture(tCol,vec3(Y/q,R)).a*w.y+texture(tCol,vec3(Z/q,R)).a*w.z;al*=mix(1.0,0.5+1.05*h2,cl);ao*=mix(1.0,a2.a*w.x+b2.a*w.y+c2.a*w.z,cl*0.7);h=mix(h,h2,cl*0.4);}
  vec3 tn=vec3(0.0,A.y,A.x)*w.x+vec3(B.x,0.0,B.y)*w.y+vec3(C.x,C.y,0.0)*w.z;vec3 Nd=normalize(N+tn*1.15);
  // basalt: dark and glassy, rust where the air got at it, sulfur near the crater, pale dripstone in the wet part
  float n1=in2(p.xz*0.23+p.y*0.17),n2=ifb(vec2(p.x+p.z,p.y*1.3)*0.45),lum=dot(al,vec3(0.33));
  al=mix(vec3(lum),al,0.35)*vec3(0.60,0.56,0.55);al=mix(al,lum*vec3(0.95,0.44,0.24),smoothstep(0.50,0.80,n2+0.25*(n1-0.5))*(0.35+0.4*shaft));
  float up=smoothstep(82.0,116.0,p.y);al=mix(al,lum*vec3(1.35,1.05,0.34),up*smoothstep(0.52,0.74,ifb(p.xz*0.35+p.y*0.28))*0.8);
  // old flows left level tidemarks round the shaft
  al*=mix(1.0,0.62+0.62*in2(vec2(p.y*1.35+n1*2.0,3.0)),shaft*0.8);
  float wet=(1.0-shaft)*smoothstep(-52.0,-38.0,p.z)*smoothstep(2.0,-8.0,p.z)+0.75*smoothstep(4.0,12.0,p.z);wet=clamp(wet,0.0,1.0)*smoothstep(0.30,0.62,n1+0.25*(1.0-N.y));
  float drip=(1.0-shaft)*smoothstep(-34.0,-28.0,p.z)*smoothstep(-6.0,-12.0,p.z);al=mix(al,vec3(0.40,0.335,0.25)*(0.45+0.75*in2(vec2((p.x-p.z)*2.2,p.y*0.35)))*(0.6+0.8*h),drip*smoothstep(0.42,0.66,n2*0.6+0.4*in2(p.xz*0.5+7.0)+0.10*(1.0-abs(N.y)))*0.8);
  // trodden dust on the floors
  float fl=smoothstep(0.72,0.95,N.y);al=mix(al,al*0.6+vec3(0.045,0.036,0.030)*(0.5+h),fl*0.7);ro=mix(ro,0.95,fl*0.6);
  al*=mix(1.0,0.55,wet);ro=mix(ro,0.24,wet*(0.55+0.45*(1.0-h)));
  vec3 gd;vec4 g=caveGlow(p+N*1.15,gd);float gl=min(length(gd),1.0);vec3 D=gl>0.01?gd/gl:N;
  float sky=clamp(g.a,0.0,1.0),sun=0.0;gP=p;if(sky>0.004)sun=dot(N,uSunDir)>-0.2?sunVis(p+N*clamp(dist*0.07,0.4,3.5)*smoothstep(0.75,0.45,N.y)*smoothstep(0.55,0.1,dot(N,uSunDir)),N,ign(gl_FragCoord.xy))*cloudShade(p)*smoothstep(-0.02,0.22,dot(N,uSunDir)):0.0;gP=p;
  vec3 c=shade(al,Nd,V,ro,0.04,ao*sky*0.85,sun*smoothstep(0.004,0.02,sky));
  float nd=dot(Nd,D),face=mix(1.0,max(0.12,0.42+0.95*nd),smoothstep(0.02,0.35,gl));vec3 H=normalize(D+V);float spc=min(ggx(max(dot(Nd,H),0.0),max(ro*ro,0.05)),8.0)*max(nd,0.0)*(0.05+0.95*pow(1.0-max(dot(V,H),0.0),5.0))*smoothstep(0.02,0.25,gl);
  c+=g.rgb*(al*face*ao+spc*0.55+0.035*wet*pow(1.0-max(dot(Nd,V),0.0),4.0));
  // the rock still glows in its cracks near the lava
  float hot=smoothstep(19.0,9.5,p.y+2.5*n1)*smoothstep(19.0,14.0,tr)*step(p.z,-40.0);if(hot>0.004){float id;vec2 cq=(abs(N.y)>0.55?p.xz:vec2(p.x+p.z,p.y*1.2))*0.62;cq+=0.30*vec2(in2(p.xz*1.9+p.y),in2(p.zx*1.9+p.y+5.0));float v=lvo(cq,id)+0.05*(h-0.45)+0.13*smoothstep(0.66,0.42,in2(p.xz*0.33+p.y*0.4+3.0));float e=smoothstep(0.034,0.0,v)*hot;c+=${f3(GLOW.lava)}*e*e*(0.30+0.16*sin(uTime*0.9+n2*9.0));}
  // lava just below lights the brink directly
  o=vec4(min(caveAir(c,p,V,dist),vec3(200.0)),1.0);
}`;
const LVS=`out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}`;
const LFS=`${NOISE}${LIGHT}${CAVE_LIGHT}${LAVA}in vec3 vP;
void main(){vec3 V=uCamPos-vP;float dist=length(V);V/=dist;vec2 p=vP.xz-vec2(${F(THROAT.x)},${F(THROAT.z)});float r=length(p),a=uTime*0.018*(1.2-r*0.08);p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;p+=vec2(in2(p*0.5+uTime*0.03),in2(p*0.5+9.0-uTime*0.025))*1.6;
  float i1,i2;float e=lvo(p*0.36,i1),e2=lvo(p*1.25+4.0,i2);float n=ifb(p*1.7+uTime*0.02),up=in2(p*0.22+uTime*0.05);
  float heat=smoothstep(mix(0.05,0.20,up),0.0,e+0.07*(n-0.5))*1.15+smoothstep(0.060,0.0,e2+0.05*(n-0.5))*0.45*smoothstep(0.35,0.75,up)+smoothstep(0.60,0.86,up+0.35*(n-0.5))*0.85+0.012+0.035*i1*n;heat+=smoothstep(7.2,8.6,r+n)*0.55;
  heat=clamp(heat,0.0,1.5);vec3 c=mix(vec3(0.05,0.006,0.001),vec3(7.0,0.85,0.03),smoothstep(0.02,0.5,heat));c=mix(c,vec3(26.0,8.2,1.3),smoothstep(0.45,1.25,heat));
  vec3 al=vec3(0.03,0.026,0.026)*(0.4+1.2*n);vec3 gd;vec4 g=caveGlow(vP+vec3(0.0,1.6,0.0),gd);c+=al*(g.rgb*0.4+skyLight(vec3(0,1,0))*g.a);
  o=vec4(min(caveAir(c,vP,V,dist),vec3(60.0)),1.0);}`;
const CVS=`in vec3 color;in vec4 aux,iA;in vec4 iN;out vec3 vP,vN,vL;out float vT;flat out vec2 vI;void main(){vec3 n=normalize(iN.xyz),s=normalize(cross(n,abs(n.y)<0.9?vec3(0,1,0):vec3(1,0,0))),u=cross(n,s);float a=iA.x*3.7+iA.z*5.1;mat3 M=mat3(s*cos(a)+u*sin(a),n,u*cos(a)-s*sin(a));vL=position;vec3 p=iA.xyz+M*position*iA.w;vP=p;vN=M*normal;vT=aux.x;vI=vec2(iN.w,aux.y+fract(iA.x*3.1));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
const CFS=`${NOISE}${LIGHT}${CAVE_LIGHT}in vec3 vP,vN,vL;in float vT;flat in vec2 vI;void main(){vec3 V=uCamPos-vP;float dist=length(V);V/=dist;vec3 N=normalize(vN);if(dot(N,V)<0.0)N=-N;
  vec3 k=vI.x<0.5?${f3(GLOW.cyan)}:vI.x<1.5?${f3(GLOW.violet)}:${f3(GLOW.rose)};float nv=max(dot(N,V),0.0),fr=pow(1.0-nv,4.0);
  // clouds and cracks inside the stone, seen a little way in
  vec3 q=vL*9.0-refract(-V,N,0.65).yzx*1.7;float inn=in2(q.xy*1.3+vI.y*31.0)*0.6+in2(q.yz*2.9+7.0)*0.4,vein=smoothstep(0.07,0.0,abs(in2(q.zx*1.1+3.0)-0.5));float pulse=0.92+0.08*sin(uTime*0.7+vI.y*30.0);
  float body=mix(1.35,0.30,smoothstep(0.0,0.85,vT))+0.5*smoothstep(0.80,1.0,vT);inn=smoothstep(0.25,0.85,inn);vec3 deep=pow(k,vec3(1.6));// flat planes deep in the stone catch the light one at a time
  vec3 pl=floor(q*1.9+0.35*sin(q.yzx*1.7));float glint=pow(ih(pl.xy+pl.z*17.0+vI.y*5.0),3.0);
  vec3 c=(mix(deep*0.05,k*0.72,inn*inn)*body+deep*body*0.16+deep*glint*0.85+vein*mix(k,vec3(1.0),0.35)*0.55)*pulse*mix(0.45,1.25,nv);c*=mix(0.35,1.0,smoothstep(0.02,0.24,vT));
  vec3 R=reflect(-V,N),gd;vec4 g=caveGlow(vP+N*0.7,gd);float sp=pow(max(dot(R,normalize(gd+N*0.2)),0.0),24.0);c+=g.rgb*(0.05+0.55*fr+sp*1.2)+mix(k,vec3(1.0),0.5)*0.5*pow(max(dot(R,normalize(vec3(sin(vI.y*40.0),0.7,cos(vI.y*23.0)))),0.0),30.0)*0.9;
  o=vec4(min(caveAir(c,vP,V,dist),vec3(60.0)),1.0);}`;
// glow-worms: iA = where the thread is tied and its length; every thread is a string of droplets with the light at the top
const GVS=`uniform float uTime;uniform vec3 uCamPos;uniform vec2 uRes;in vec4 iA;in float iB;out vec2 vS;out float vB;void main(){float k=position.z,sw=sin(uTime*0.8+iA.x*4.0+k*1.5)*0.012*k*iA.w*6.0;vec3 c=iA.xyz-vec3(-sw,k*iA.w+0.045,-sw*0.6);
  vec3 f=normalize(uCamPos-c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float d=distance(uCamPos,c),z0=k<0.001?0.024:0.0065,z=max(z0*2.2,d*1.9/uRes.y);vB=(k<0.001?1.0:0.17*(1.0-0.6*k))*iB*min(1.0,(z0*z0*4.84)/(z*z)*(k<0.001?1.6:1.0))*(0.75+0.25*sin(uTime*(0.5+fract(iA.x*7.0))+iA.z*9.0));vS=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(c+(r*position.x+u*position.y)*z,1.0);}`;
const GFS=`in vec2 vS;in float vB;void main(){float r=dot(vS,vS);o=vec4(vec3(0.16,0.95,1.0)*(exp(-r*7.0)*9.0+exp(-r*2.2)*0.9*smoothstep(1.0,0.5,r))*vB,0.0);}`;
const PVS=`uniform float uTime;uniform vec3 uCamPos;uniform vec2 uRes;in vec4 iA;out vec2 vS;out float vB;void main(){float s=iA.w,k=fract(uTime*(0.035+0.05*fract(s*7.0))+s),H=k*(26.0+40.0*fract(s*13.0));float a=s*50.0+H*0.12;vec3 c=vec3(iA.x,${F(THROAT.lava)}+H,iA.z)+vec3(sin(a)+0.4*sin(uTime*1.7+s*90.0),0.0,cos(a)+0.4*cos(uTime*1.3+s*70.0))*(0.4+H*0.05);
  vec3 f=normalize(uCamPos-c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float d=distance(uCamPos,c),z=max(0.030,d*1.7/uRes.y);vB=smoothstep(0.0,0.03,k)*pow(1.0-k,1.6)*(0.55+0.45*sin(uTime*9.0*fract(s*3.0)+s*60.0))*min(1.0,0.0009/(z*z)*2.5);vS=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(c+(r*position.x+u*position.y)*z,1.0);}`;
const PFS=`in vec2 vS;in float vB;void main(){float r=dot(vS,vS);o=vec4(vec3(30.0,8.0,1.0)*exp(-r*5.0)*vB,0.0);}`;
const BFS=`${NOISE}${LIGHT}${CAVE_LIGHT}in vec3 vP,vN,vC;flat in float vK;void main(){vec3 V=uCamPos-vP;float dist=length(V);V/=dist;vec3 N=normalize(vN);if(dot(N,V)<0.0)N=-N;vec3 gd;vec4 g=caveGlow(vP,gd);float gl=min(length(gd),1.0),nd=gl>0.02?dot(N,gd/gl):1.0;gP=vP;vec3 c=vC*(g.rgb*(0.35+0.65*max(nd,0.0)+(vK<2.5?0.9*max(-nd,0.0):0.0))+skyLight(N)*g.a+0.35*g.rgb*pow(1.0-max(dot(N,V),0.0),3.0));o=vec4(caveAir(c,vP,V,dist),1.0);}`;
// the lake: a black mirror that shows its bed near the shore
const KFS=`${NOISE}${LIGHT}${CAVE_LIGHT}uniform sampler2D uScene,uDepth;uniform mat4 uInvVP,uVP;uniform vec2 uRes;in vec3 vP;
vec3 worldAt(vec2 uv,float z){vec4 q=uInvVP*vec4(vec3(uv,z)*2.0-1.0,1.0);return q.xyz/q.w;}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 V=uCamPos-vP;float dist=length(V);V/=dist;vec2 g=vec2(0.0);
  for(int i=0;i<4;i++){float s=float(i)*7.3+1.0,T=5.0+float(i)*1.7,k=uTime/T+s,c=floor(k),f=fract(k);vec2 q=vP.xz-vec2(${F(GROTTO.lake.x)},${F(GROTTO.lake.z)})-(vec2(ih(vec2(c,s)),ih(vec2(s,c)))-0.5)*8.5;float d=length(q),w=f*T*0.75;g+=q/max(d,0.05)*sin((d-w)*11.0)*exp(-pow((d-w)*2.4,2.0))*(1.0-f)*(1.0-f)*0.05;}
  g+=(vec2(in2(vP.xz*1.3+uTime*0.10),in2(vP.xz*1.3+9.0-uTime*0.08))-0.5)*0.006;vec3 N=normalize(vec3(-g.x,1.0,-g.y));
  float z=texture(uDepth,uv).r;float th=max(dot(worldAt(uv,z)-vP,-V),0.0);vec2 ru=clamp(uv+N.xz*min(th,1.0)*0.5,vec2(0.001),vec2(0.999));if(texture(uDepth,ru).r<gl_FragCoord.z)ru=uv;
  vec3 gd;vec4 gw=caveGlow(vP+vec3(0,1.0,0),gd);vec3 c=texture(uScene,ru).rgb*exp(-vec3(0.55,0.16,0.14)*th)+gw.rgb*vec3(0.012,0.030,0.034)*(1.0-exp(-th*0.6));
  vec3 R=reflect(-V,N);R.y=abs(R.y)+0.002;vec3 hd;vec4 up=caveGlow(vP+R*6.0,hd);vec3 ref=up.rgb*0.035;float st=0.22;vec3 p=vP+R*st*ign(gl_FragCoord.xy);
  for(int i=0;i<34;i++){p+=R*st;st*=1.11;vec4 c4=uVP*vec4(p,1.0);if(c4.w<=0.0)break;vec3 n=c4.xyz/c4.w*0.5+0.5;if(any(greaterThan(abs(n.xy-0.5),vec2(0.5))))break;float s=texture(uDepth,n.xy).r;if(s<n.z&&s<1.0){vec3 w=worldAt(n.xy,s);if(dot(w-p,-normalize(p-uCamPos))<st*2.5+0.5){vec2 e=smoothstep(vec2(0.5),vec2(0.42),abs(n.xy-0.5));ref=mix(ref,min(textureLod(uScene,n.xy,0.0).rgb,vec3(12.0)),e.x*e.y);}break;}}
  float F=0.02+0.98*pow(1.0-max(dot(N,V),0.0),5.0);c=mix(c,ref,max(F,0.10));o=vec4(caveAir(c,vP,V,dist),1.0);}`;
// steam that leans out of the crater with the trade wind
const SVS=`in vec4 iM;uniform float uTime;uniform vec3 uCamPos;out vec3 vP;out vec2 vS;out float vA;void main(){float k=fract(uTime*0.022*(0.7+iM.w*0.6)+iM.w*7.31),sz=mix(5.0,26.0,sqrt(k));vec3 c=vec3(${F(THROAT.x)}+iM.x,${F(THROAT.top-16)}+k*62.0*(0.6+0.6*iM.w),${F(THROAT.z)}+iM.y);c.xz+=vec2(38.0,-20.0)*k*k+vec2(sin(iM.z),cos(iM.z))*k*9.0;vec3 f=normalize(uCamPos-c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float a=iM.z+k*0.9;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;vP=c+(r*q.x+u*q.y)*sz;vS=position.xy;vA=smoothstep(0.0,0.16,k)*pow(1.0-k,1.6);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const SFS=`${NOISE}${LIGHT}uniform sampler2D uDepth;uniform mat4 uInvVP;uniform vec2 uRes;in vec3 vP;in vec2 vS;in float vA;void main(){float r=length(vS);float n=ifb(vS*1.9+vP.xz*0.045+vP.y*0.03);float a=smoothstep(1.0,0.0,r)*vA*smoothstep(0.30,0.85,n+0.25*(1.0-r));vec2 uv=gl_FragCoord.xy/uRes;vec4 w=uInvVP*vec4(vec3(uv,texture(uDepth,uv).r)*2.0-1.0,1.0);float d=distance(vP,uCamPos);a*=smoothstep(0.0,7.0,distance(w.xyz/w.w,uCamPos)-d)*smoothstep(3.0,22.0,d);if(a<0.003)discard;
  vec3 V=normalize(uCamPos-vP);float m=max(dot(-V,uSunDir),0.0),low=smoothstep(${F(THROAT.top+9)},${F(THROAT.top-16)},vP.y);vec3 c=vec3(0.84,0.85,0.86)*(uSunCol*(0.20+0.10*(vS.y*0.5+0.5)+0.6*pow(m,6.0))*(1.0-0.8*low)+skyLight(vec3(0,1,0))*0.75)+vec3(0.55,0.13,0.02)*low*0.5;o=vec4(haze(c,vP),a*0.32*smoothstep(${F(THROAT.top-20)},${F(THROAT.top+6)},uCamPos.y+max(0.0,distance(uCamPos.xz,vec2(${F(THROAT.x)},${F(THROAT.z)}))-12.0)*4.0));}`;

export const CAVE_LAYER=6;   // a camera on this layer sees only the hollow
export function createCave({light,textures,maps,cave,scene,shadowScene,wet}){
  const V=cave.volume,H=THREE.DataUtils.toHalfFloat,all=[],own=[],r=mulberry32(77);
  const vol=a=>{const h=new Uint16Array(a.length);for(let i=0;i<a.length;i++)h[i]=H(a[i]);const t=new THREE.Data3DTexture(h,...V.n);t.type=THREE.HalfFloatType;t.format=THREE.RGBAFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;own.push(t);return t};
  const U={...light.U,uCaveL:{value:vol(V.light)},uCaveD:{value:vol(V.dir)},uCaveO:{value:new THREE.Vector3(...V.min).subScalar(V.h/2)},uCaveS:{value:new THREE.Vector3(...V.n).multiplyScalar(V.h)},uHeight:{value:maps.height},tCol:{value:textures.color},tNor:{value:textures.normal},uScene:{value:null},uDepth:{value:null},uInvVP:{value:new THREE.Matrix4()},uVP:{value:new THREE.Matrix4()},uRes:{value:new THREE.Vector2(1,1)}};
  const box=(g,x0,y0,z0,x1,y1,z1)=>{g.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),Math.hypot(x1-x0,y1-y0,z1-z0)/2);return g};
  const mat=(vs,fs,o={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+vs,fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+fs,uniforms:U,defines:{...BODY_DEFS},...o});
  const add=(to,g,m,order=0)=>{const q=new THREE.Mesh(g,m);q.renderOrder=order;q.layers.enable(CAVE_LAYER);to.add(q);all.push(q);return q};
  // the walls go in as a few pieces, so the ones out of view are skipped
  const pos=new THREE.BufferAttribute(cave.mesh.P,3),nor=new THREE.BufferAttribute(cave.mesh.N,3),bins=new Map(),P=cave.mesh.P,I=cave.mesh.I;
  for(let i=0;i<I.length;i+=3){const a=I[i]*3,k=P[a]>10&&P[a+2]<-44?'t'+Math.floor(P[a+1]/22):P[a+1]>45?'w':P[a+2]>-8?'a':P[a+2]>-33?'b':'c';let b=bins.get(k);if(!b)bins.set(k,b=[]);b.push(I[i],I[i+1],I[i+2])}
  const wall=mat(WVS,WFS),dep=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+LVS,fragmentShader:HEAD+'layout(location=0) out vec4 o;'+GROUND_GLSL+`in vec3 vP;void main(){if(vP.y>groundH(vP.xz)+0.02&&length(vP.xz-vec2(${F(THROAT.x)},${F(THROAT.z)}))>${F(THROAT.R-0.5)})discard;o=vec4(1.0);}`,uniforms:U,side:THREE.DoubleSide});
  for(const b of bins.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',pos);g.setAttribute('normal',nor);g.setIndex(new THREE.BufferAttribute(new Uint32Array(b),1));let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(const v of b){const q=v*3;x0=Math.min(x0,P[q]);x1=Math.max(x1,P[q]);y0=Math.min(y0,P[q+1]);y1=Math.max(y1,P[q+1]);z0=Math.min(z0,P[q+2]);z1=Math.max(z1,P[q+2])}box(g,x0,y0,z0,x1,y1,z1);add(scene,g,wall,-2);add(shadowScene,g,dep)}
  {const g=new THREE.CircleGeometry(10.6,48);g.rotateX(-Math.PI/2);g.translate(THROAT.x,THROAT.lava,THROAT.z);add(scene,g,mat(LVS,LFS),-1)}
  const inst=(base,n,attrs,b)=>{const g=new THREE.InstancedBufferGeometry();for(const [k,a] of Object.entries(base.attributes))g.setAttribute(k,a);g.setIndex(base.index);for(const [k,a,s] of attrs)g.setAttribute(k,new THREE.InstancedBufferAttribute(a,s));g.instanceCount=n;return box(g,...b)};
  // crystals in three shapes
  {const m=mat(CVS,CFS,{side:THREE.DoubleSide});for(let v=0;v<3;v++){const L=cave.crystals.filter((_,i)=>i%3===v),A=new Float32Array(L.length*4),B=new Float32Array(L.length*4);L.forEach((c,i)=>{A.set([c[0]-c[3]*0.12,c[1]-c[4]*0.12,c[2]-c[5]*0.12,c[6]],i*4);B.set([c[3],c[4],c[5],c[7]],i*4)});add(scene,inst(crystalCluster(v+1),L.length,[['iA',A,4],['iN',B,4]],[-30,5,-75,40,120,20]),m)}}
  const quad=(ks=[0])=>{const p=[],x=[];ks.forEach((k,i)=>{p.push(-1,-1,k,1,-1,k,1,1,k,-1,1,k);x.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setIndex(x);return g},glow={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor};
  {const L=cave.worms,A=new Float32Array(L.length*4),B=new Float32Array(L.length);L.forEach((w,i)=>{A.set(w.slice(0,4),i*4);B[i]=w[4]});add(scene,inst(quad([0,0.25,0.4,0.55,0.7,0.85,1]),L.length,[['iA',A,4],['iB',B,1]],[-28,8,-40,14,26,14]),mat(GVS,GFS,glow),5)}
  {const n=260,A=new Float32Array(n*4);for(let i=0;i<n;i++){const a=r()*6.283,q=Math.sqrt(r())*7;A.set([THROAT.x+Math.cos(a)*q,0,THROAT.z+Math.sin(a)*q,r()],i*4)}add(scene,inst(quad(),n,[['iA',A,4]],[10,9,-72,38,80,-42]),mat(PVS,PFS,glow),6)}
  {const g=new THREE.CircleGeometry(GROTTO.lake.r+1.6,40);g.rotateX(-Math.PI/2);g.scale(1,1,1/1.15);g.translate(GROTTO.lake.x,GROTTO.lake.y,GROTTO.lake.z);add(wet,g,mat(LVS,KFS),1)}
  {const n=46,A=new Float32Array(n*4);for(let i=0;i<n;i++)A.set([(r()-0.5)*13,(r()-0.5)*13,r()*6.28,r()],i*4);const q=add(wet,inst(quad(),n,[['iM',A,4]],[-30,90,-130,110,220,10]),mat(SVS,SFS,{transparent:true,depthWrite:false,side:THREE.DoubleSide}),8);q.frustumCulled=false}
  // bats: a few over the lake, a slow column of them turning in the throat
  const bats=[];for(let i=0;i<9;i++)bats.push([[GROTTO.x+1,GROTTO.y+5.2+1.6*r(),GROTTO.z,4.2+2*r()],[r(),(0.9+0.5*r())*(i%2?1:-1),1.25,0.7]]);
  for(let i=0;i<54;i++)bats.push([[THROAT.x,30+i*1.5+3*r(),THROAT.z,3.2+2.6*r()],[r(),1.0+0.6*r(),1.6,2.2]]);
  {const A=new Float32Array(bats.length*4),B=new Float32Array(bats.length*4);bats.forEach(([a,b],i)=>{A.set(a,i*4);B.set(b,i*4)});add(scene,inst(bat(),bats.length,[['iA',A,4],['iB',B,4]],[-22,8,-74,42,118,-8]),mat(FLOCK_VS('bat'),BFS,{side:THREE.DoubleSide}))}
  const C={U,open:1,
    bats:t=>bats.map(([c,b])=>{const a=b[0]*40+t*b[1],q=c[3]*(1+0.22*Math.sin(a*1.7+b[0]*9));return [c[0]+Math.cos(a)*q,c[1]+Math.sin(a*0.9+b[0]*21)*b[3],c[2]+Math.sin(a)*q]}),
    // how open the sky is around the eye: 1 outdoors, 0 deep inside
    update(eye,dt){const v=skyAt(V,eye.x,eye.y,eye.z);C.open+=(v-C.open)*(1-Math.exp(-dt*3));C.here=v;
      // past the first bends nothing of the island can be seen, so it need not be drawn
      C.sealed=eye.z<-5.5&&eye.y<48&&v<0.03&&cave.d(eye.x,eye.y,eye.z)<0},
    dispose(){for(const m of all){m.geometry.dispose();m.material.dispose()}for(const t of own)t.dispose()}};
  return C;
}
