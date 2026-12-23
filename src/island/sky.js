// The island's sky: physically based air (Rayleigh, Mie, ozone, with a multiple-scattering table) and ray-marched clouds. The clear air is one small
// panorama and the clouds another, large one, painted a few tiles per frame. The wind carries the clouds: every pixel looks up where its cloud was
// when the panorama was painted (from the cloud's own height), while the next panorama is painted from the clouds' new places and melts in.
// The view, the water and the ambient light all read the result. Kilometers inside this file.
import * as THREE from 'three';
import {settled,Pass,rt,HEAD} from './gpu.js';

export const SUN_E=4;   // sunlight on a white wall facing it, before the air takes its share
// panorama lookup shared by every shader: azimuth across, square root of elevation up (more pixels near the horizon)
export const PANO=`
vec2 panoUV(vec3 d){return vec2(atan(d.x,-d.z)*0.15915494+0.5,sqrt(clamp(asin(clamp(d.y,0.0,1.0))*0.63661977,0.0,1.0)));}
vec3 panoDir(vec2 uv){float a=(uv.x-0.5)*6.2831853,e=uv.y*uv.y*1.5707963,c=cos(e);return vec3(sin(a)*c,sin(e),-cos(a)*c);}`;

const AIR=`
const float RG=6360.0,RT=6460.0;const float PI=3.14159265;
const vec3 RAY=vec3(5.802,13.558,33.1)*1e-3;const float MIES=3.996e-3,MIEA=4.4e-4;const vec3 OZO=vec3(0.65,1.881,0.085)*1e-3;
uniform float uHaze;
float isect(float r,float mu,float R){float d=r*r*(mu*mu-1.0)+R*R;return d<0.0?-1.0:-r*mu+sqrt(d);}
bool hitsG(float r,float mu){return mu<0.0&&r*r*(mu*mu-1.0)+RG*RG>=0.0;}
void medium(float h,out vec3 sr,out float sm,out vec3 ext){
  float dr=exp(-h/8.0),dm=exp(-h/1.2)*uHaze,oz=max(0.0,1.0-abs(h-25.0)/15.0);
  sr=RAY*dr;sm=MIES*dm;ext=sr+vec3(sm+MIEA*dm)+OZO*oz;}
vec2 tUV(float r,float mu){return vec2(0.5+0.5*sign(mu)*sqrt(abs(mu)),sqrt(clamp((r-RG)/(RT-RG),0.0,1.0)));}
`;
const TRANS=AIR+`
void main(){float s=vUv.x*2.0-1.0,mu=s*abs(s),r=RG+vUv.y*vUv.y*(RT-RG)+0.001;
  if(hitsG(r,mu)){o=vec4(0.0);return;}
  float t=isect(r,mu,RT),dt=t/48.0;vec3 od=vec3(0.0);
  for(int i=0;i<48;i++){float x=(float(i)+0.5)*dt,h=sqrt(r*r+x*x+2.0*r*mu*x)-RG;vec3 a,e;float b;medium(h,a,b,e);od+=e*dt;}
  o=vec4(exp(-od),1.0);}`;
const MULTI=AIR+`
uniform sampler2D tTr;
void main(){float muS=vUv.x*2.0-1.0,r=RG+vUv.y*(RT-RG)+0.01;vec3 sd=vec3(sqrt(1.0-muS*muS),muS,0.0),L2=vec3(0.0),F=vec3(0.0);
  for(int i=0;i<64;i++){
    float u=(float(i)+0.5)/64.0,z=1.0-2.0*u,a=float(i)*2.399963;vec3 d=vec3(cos(a)*sqrt(1.0-z*z),z,sin(a)*sqrt(1.0-z*z));
    bool g=hitsG(r,d.y);float t=g?-r*d.y-sqrt(max(0.0,r*r*(d.y*d.y-1.0)+RG*RG)):isect(r,d.y,RT),dt=t/20.0;vec3 T=vec3(1.0);
    for(int k=0;k<20;k++){float x=(float(k)+0.4)*dt;vec3 p=vec3(0.0,r,0.0)+d*x;float rr=length(p),h=rr-RG;vec3 sr,e;float sm;medium(h,sr,sm,e);
      float m=dot(p/rr,sd);vec3 tr=texture(tTr,tUV(rr,m)).rgb,st=exp(-e*dt),sc=sr+sm;
      vec3 S=sc*tr/(4.0*PI);L2+=T*(S-S*st)/e;F+=T*(sc-sc*st)/e;T*=st;}
    if(g){vec3 p=normalize(vec3(0.0,r,0.0)+d*t);float m=dot(p,sd);L2+=T*texture(tTr,tUV(RG,m)).rgb*max(m,0.0)*0.12/PI;}
  }
  L2/=64.0;F/=64.0;o=vec4(L2/(1.0-F),1.0);}`;

// tiling 3D noise for the clouds: Perlin-Worley in r, three octaves of Worley in gba
const NOISE3=`
uniform float uZ;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(ivec3 p,int n){p=((p%n)+n)%n;return vec3(pcg(uvec3(p)+uvec3(n*7)))/4294967295.0;}
float wor(vec3 p,int n){p*=float(n);ivec3 i=ivec3(floor(p));vec3 f=fract(p);float d=9.0;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 g=ivec3(x,y,z);vec3 q=vec3(g)+h3(i+g,n)-f;d=min(d,dot(q,q));}return 1.0-clamp(sqrt(d),0.0,1.0);}
float per(vec3 p,int n){p*=float(n);ivec3 i=ivec3(floor(p));vec3 f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);float r=0.0;
  for(int k=0;k<8;k++){ivec3 g=ivec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.0-u,u,vec3(g));r+=w.x*w.y*w.z*dot(normalize(h3(i+g,n)*2.0-1.0),f-vec3(g));}return r;}
float wf(vec3 p,int n){return wor(p,n)*0.625+wor(p,n*2)*0.25+wor(p,n*4)*0.125;}
void main(){vec3 p=vec3(vUv,uZ);float a=1.0,s=0.0,t=0.0;int n=4;for(int i=0;i<4;i++){s+=a*per(p,n);t+=a;a*=0.55;n*=2;}
  float pn=clamp(s/t*1.5*0.5+0.5,0.0,1.0),w=wf(p,4);
  float pw=mix(w,1.0,pn);pw=clamp((pn-(1.0-w))/max(w,1e-3)*0.6+0.4*pw,0.0,1.0);
  o=vec4(clamp((pn+w-0.55)*1.15,0.0,1.0),wf(p,4),wf(p,8),wf(p,14));}`;

const PANOFRAG=AIR+PANO+`
uniform sampler2D tTr,tMs;uniform sampler3D tN;uniform vec3 uSun;uniform float uE,uCover,uSteps,uSeed;uniform vec2 uWind;uniform float uEvo;uniform vec3 uMoonE;uniform vec3 uMoon;uniform vec2 uPx;
vec3 trans(vec3 p,vec3 l){float r=length(p);float m=dot(p/r,l);return hitsG(r,m)?vec3(0.0):texture(tTr,tUV(r,m)).rgb;}
vec3 multi(float h,float m){return texture(tMs,vec2(m*0.5+0.5,clamp(h/(RT-RG),0.0,1.0))).rgb;}
float hg(float c,float g){return (1.0-g*g)/(4.0*PI*pow(1.0+g*g-2.0*g*c,1.5));}
vec3 air(vec3 ro,vec3 d,float tMax,vec3 L,vec3 E,out vec3 T,int N){
  float mu=dot(d,L),pr=3.0/(16.0*PI)*(1.0+mu*mu),pm=mix(hg(mu,0.8),hg(mu,0.55),0.35);vec3 S=vec3(0.0);T=vec3(1.0);float pt=0.0;
  for(int i=0;i<N;i++){float u=(float(i)+1.0)/float(N),t1=tMax*u*u,dt=t1-pt,t=pt+dt*0.5;pt=t1;vec3 p=ro+d*t;float r=length(p),h=r-RG;vec3 sr,e;float sm;medium(h,sr,sm,e);
    vec3 tr=trans(p,L),st=exp(-e*dt);float m=dot(p/r,L);vec3 q=(tr*(sr*pr+sm*pm)+multi(h,m)*(sr+sm))*E;S+=T*(q-q*st)/e;T*=st;}
  return S;}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*0.5+vn(p*2.03+7.1)*0.25+vn(p*4.1+3.3)*0.125+vn(p*8.3+1.7)*0.0625;}
// B-spline filtered noise: plain trilinear filtering leaves creases that light up as stripes on the cloud walls
vec4 soft3(vec3 u){float R=float(textureSize(tN,0).x);vec3 p=u*R-0.5,f=fract(p);p-=f;vec3 g=1.0-f,w0=g*g*g/6.0,w1=(4.0-6.0*f*f+3.0*f*f*f)/6.0,w3=f*f*f/6.0,w2=1.0-w0-w1-w3,s0=w0+w1,s1=w2+w3,a=(p-0.5+w1/s0)/R,b=(p+1.5+w3/s1)/R;
  return s0.z*(s0.y*(s0.x*textureLod(tN,a,0.0)+s1.x*textureLod(tN,vec3(b.x,a.yz),0.0))+s1.y*(s0.x*textureLod(tN,vec3(a.x,b.y,a.z),0.0)+s1.x*textureLod(tN,vec3(b.xy,a.z),0.0)))
        +s1.z*(s0.y*(s0.x*textureLod(tN,vec3(a.xy,b.z),0.0)+s1.x*textureLod(tN,vec3(b.x,a.y,b.z),0.0))+s1.y*(s0.x*textureLod(tN,vec3(a.x,b.yz),0.0)+s1.x*textureLod(tN,b,0.0)));}
const float C0=1.05,C1=4.6;
float cloud(vec3 p,float h,bool fine){
  float y=(h-C0)/(C1-C0);if(y<0.0||y>1.0)return 0.0;
  vec2 q=p.xz+uWind;
  float far=length(p.xz),w=fb(q*0.19+uSeed),big=smoothstep(0.50,0.72,fb(q*0.034+uSeed*3.0+20.0));
  float cov=smoothstep(0.62-uCover*0.34,0.98-uCover*0.34,w*1.12+0.20*big-0.15*(1.0-smoothstep(1.5,14.0,far)));
  if(cov<=0.0)return 0.0;
  float top=mix(0.16,0.95,clamp(cov*0.38+big*0.75*cov,0.0,1.0));
  float prof=smoothstep(0.0,0.045,y)*(1.0-smoothstep(top*0.45,top,y));
  vec3 s=mat3(0.36,0.48,-0.80,-0.80,0.60,0.0,0.48,0.64,0.60)*vec3(q.x,h*1.15+uEvo,q.y);   // turned, so the noise lattice never lines up with the horizon
  vec4 n=soft3(s*0.21);
  float base=n.r*0.72+n.g*0.28;
  float d=clamp((base*prof-(1.0-cov*0.86))/max(cov*0.86,1e-3),0.0,1.0);
  if(d<=0.0)return 0.0;
  if(fine){vec4 m=soft3(s*0.93+vec3(0.0,0.0,h*0.1));float e=m.g*0.5+m.b*0.32+m.a*0.18;e=mix(1.0-e,e,clamp(y*5.0,0.0,1.0));vec4 m2=textureLod(tN,s*3.1,0.0);e=e*0.72+m2.b*0.28;d=clamp((d-e*0.50*(1.0-d*0.6))/(1.0-0.50*e),0.0,1.0);}
  return d*(0.55+0.9*y);
}
void main(){
  vec3 d=panoDir(gl_FragCoord.xy*uPx),ro=vec3(0.0,RG+0.004,0.0),T,T2;
  float tA=isect(ro.y,max(d.y,0.0005),RT);
  vec3 sky=air(ro,d,tA,uSun,vec3(uE*PI),T,40)+air(ro,d,tA,uMoon,uMoonE,T2,16);
  // high cirrus
  float ct=1.0;vec3 cc=vec3(0.0);
  float tc=isect(ro.y,d.y,RG+9.0);{vec3 p=ro+d*tc;vec2 q=p.xz*0.045+uSeed;vec2 w=vec2(fb(q*0.8),fb(q*0.8+9.0));
    float c=fb(vec2(q.x*0.5+q.y*0.3,q.y*2.6-q.x)*1.0+w*2.4);c=smoothstep(0.40,0.78,c)*smoothstep(0.30,0.62,fb(q*0.35+4.0));c*=0.20*smoothstep(0.0,0.16,d.y);
    float mu=dot(d,uSun);vec3 li=trans(p,uSun)*uE*PI*(0.6*hg(mu,0.7)+0.5*hg(mu,0.2)+0.03)+uMoonE*trans(p,uMoon)*0.1+sky*0.3;
    vec3 ta;air(ro,d,tc,uSun,vec3(0.0),ta,6);cc=li*c*ta*1.4;sky=sky*(1.0-c)+cc;ct*=1.0-c;}
  // cumulus
  float tn=isect(ro.y,d.y,RG+C0),tf=min(isect(ro.y,d.y,RG+C1),tn+38.0);
  float al=1.0;vec3 L=vec3(0.0);float dep=0.0,hgt=0.0,wsum=0.0;
  if(tn<110.0){
    float N=uSteps,jit=fract(52.9829189*fract(0.06711056*gl_FragCoord.x+0.00583715*gl_FragCoord.y)),big=(tf-tn)/N,dt=big,t=tn+dt*jit;float mu=dot(d,uSun),mu2=dot(d,uMoon);int zero=9;
    float ph0=mix(hg(mu,0.82),hg(mu,-0.18),0.35),ph1=mix(hg(mu,0.45),hg(mu,-0.1),0.4),ph2=hg(mu,0.15);
    float mp=mix(hg(mu2,0.7),hg(mu2,-0.1),0.4);
    for(int i=0;i<700;i++){
      if(t>tf||al<0.012)break;
      vec3 p=ro+d*t;float h=length(p)-RG,c=cloud(p,h,true);
      if(c>0.0&&zero>5){t-=big*0.98;dt=big*0.22;zero=0;t+=dt*jit;continue;}   // just ran into a cloud: step back and walk its skin finely
      if(c>0.0){
        dt=min(big*0.22/max(al,0.22),big);float od=0.0,ls=0.05;vec3 lp=p,ld=uSun.y>-0.07?uSun:uMoon;
        for(int k=0;k<7;k++){lp+=ld*ls;od+=cloud(lp,length(lp)-RG,k<3)*ls;ls*=1.62;}
        float sg=62.0,x=od*sg,y=clamp((h-C0)/(C1-C0),0.0,1.0);
        float pw=1.0-0.72*exp(-c*sg*0.16);
        vec3 sunT=trans(p,uSun)*uE*PI;
        vec3 li=sunT*(exp(-x)*ph0+0.55*exp(-x*0.32)*ph1+0.28*exp(-x*0.09)*ph2)*pw*1.72;
        li+=uMoonE*trans(p,uMoon)*(exp(-x)*mp+0.4*exp(-x*0.3)*0.08)*1.5;
        vec3 am=multi(h,uSun.y)*uE*PI*(0.7+1.6*y)*1.35+sky*0.10;
        li+=am*(0.42+0.58*y);
        float st=exp(-c*sg*dt);L+=al*(1.0-st)*li;dep+=t*al*(1.0-st);hgt+=(h-0.004)*al*(1.0-st);wsum+=al*(1.0-st);al*=st;zero=0;
        t+=dt;
      }else{zero++;if(zero>5)dt=big;t+=dt;}
    }
  }
  if(wsum>1e-4){vec3 ta;vec3 ins=air(ro,d,dep/wsum,uSun,vec3(uE*PI),ta,14);vec3 i2=air(ro,d,dep/wsum,uMoon,uMoonE,T2,6);cc=cc*al+L*ta+(ins+i2)*(1.0-al);}
  o=vec4(cc,al*ct);o2=vec2(hgt+0.27,wsum+0.03);   // where there is no cumulus the thin high cloud sets the pace
}`;

// the clear air alone, soft enough for a small picture
const AIRFRAG=PANOFRAG.slice(0,PANOFRAG.indexOf('float h12('))+`
void main(){vec3 d=panoDir(vUv),ro=vec3(0.0,RG+0.004,0.0),T;float tA=isect(ro.y,max(d.y,0.0005),RT);o=vec4(air(ro,d,tA,uSun,vec3(uE*PI),T,40)+air(ro,d,tA,uMoon,uMoonE,T,16),1.0);}`;
const HEIGHTS='uniform sampler2D t;uniform vec2 uPx;void main(){vec2 s=vec2(0.0);for(int y=-5;y<=5;y++)for(int x=-5;x<=5;x++){vec2 q=vec2(x,y);s+=textureLod(t,vUv+q*uPx,0.0).rg*exp(-dot(q,q)*0.09);}o=vec4(s,0.0,1.0);}';
// sky and clouds in one direction, each cloud carried on by the wind since it was painted; alpha is how much of the open sky shows
const CARRY=PANO+`
uniform sampler2D tA,tB,tHA,tHB,tSA,tSB;uniform float uMix;uniform vec2 uGoA,uGoB;
float reach(float y,float h){float r=6360.004,b=r*y;return -b+sqrt(b*b+h*(2.0*r+h));}
vec4 cloudsAt(sampler2D t,sampler2D th,vec3 d,vec2 go){float h=1.8;vec3 s=d;for(int i=0;i<3;i++){vec3 p=d*reach(d.y,h);p.xz-=go;s=normalize(p);vec2 q=textureLod(th,panoUV(s),0.0).rg;h=mix(h,clamp(q.x/q.y,1.05,9.0),0.8);}vec2 u=panoUV(s),e=0.75/vec2(textureSize(t,0));return 0.25*(textureLod(t,u+vec2(e.x,e.y*0.4),0.0)+textureLod(t,u+vec2(-e.x*0.4,e.y),0.0)+textureLod(t,u+vec2(-e.x,-e.y*0.4),0.0)+textureLod(t,u+vec2(e.x*0.4,-e.y),0.0));}
vec4 skyAt(vec3 d){d.y=max(d.y,0.0);vec2 uv=panoUV(d);vec4 a=vec4(0.0),b=a;
  if(uMix<1.0){a=cloudsAt(tA,tHA,d,uGoA);a.rgb+=textureLod(tSA,uv,0.0).rgb*a.a;}
  if(uMix>0.0){b=cloudsAt(tB,tHB,d,uGoB);b.rgb+=textureLod(tSB,uv,0.0).rgb*b.a;}
  return mix(a,b,uMix);}`;
const TOENV='void main(){o=skyAt(panoDir(vUv));}';
const SKYVIEW=`
uniform float uTime,uStars;uniform vec3 uSun,uSunRad,uMoon,uMoonRad;uniform mat4 uInvVP;uniform vec3 uCam;uniform vec2 uSunSize;
float h13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  vec4 q=uInvVP*vec4(vUv*2.0-1.0,1.0,1.0);vec3 d=normalize(q.xyz/q.w-uCam);
  vec4 s=skyAt(d);vec3 c=s.rgb;
  float m=dot(d,uSun),lim=cos(0.0060);float al=s.a*s.a;
  float disk=smoothstep(lim-3e-6,lim+3e-6,m);float r=clamp((1.0-m)/(1.0-lim),0.0,1.0);
  c+=uSunRad*disk*(0.4+0.6*sqrt(1.0-r))*al*step(0.0,d.y);
  c+=uSunRad*2.2e-5*(pow(max(m,0.0),900.0)*3.0+pow(max(m,0.0),6000.0)*22.0)*(0.25+0.75*al);
  if(uStars>0.0){float pxl=length(fwidth(d))*0.7;float up=smoothstep(0.0,0.14,d.y)*uStars*al;vec3 gx=normalize(vec3(0.62,0.30,0.72)),gc=normalize(vec3(-0.2,0.75,-0.3));float g0=dot(d,gx),band=exp(-pow(g0/0.20,2.0)),mk=n3(d*5.0)*0.5+n3(d*11.0)*0.3+n3(d*23.0)*0.2,dust=smoothstep(0.42,0.62,n3(d*7.0+3.0)*0.6+n3(d*17.0)*0.4)*exp(-pow((g0+0.02)/0.085,2.0));
    c+=mix(vec3(0.42,0.52,0.95),vec3(1.0,0.78,0.62),smoothstep(0.35,0.95,dot(d,gc)))*band*(0.35+1.5*mk*mk)*(1.0-0.72*dust)*0.020*up;
    for(int k=0;k<2;k++){float sc=k==0?95.0:210.0;vec3 g=d*sc,i=floor(g),f=fract(g)-0.5;float h=h13(i+float(k)*17.0),lim2=k==0?0.988:0.950-0.045*band;if(h>lim2){vec3 o2=vec3(h13(i+3.1),h13(i+5.7),h13(i+9.2))-0.5;float z=length(f-o2*0.4),R=min(max(k==0?0.10:0.15,pxl*sc*1.15),0.30),br=pow(h13(i+7.0),k==0?3.0:4.0);float tw=0.72+0.28*sin(uTime*(2.0+h13(i+1.0)*4.0)+h*900.0);
      c+=mix(vec3(0.62,0.76,1.0),vec3(1.0,0.80,0.55),h13(i+2.0))*pow(max(1.0-z/R,0.0),1.6)*(k==0?0.05+0.95*br:0.02+0.22*br)*1.9*tw*up;}}
    float mm=dot(d,uMoon),ml=cos(0.018);c+=uMoonRad*smoothstep(ml-1e-5,ml+1e-5,mm)*al*(0.75+0.25*h13(floor(d*180.0)))+uMoonRad*0.004*pow(max(mm,0.0),700.0);}
  o=vec4(min(c,vec3(600.0)),1.0);
}`;

const WIND=[0.0420,-0.0235];   // how fast the clouds travel, km per second along x and z
const BAKE=7,MELT=4;            // seconds to paint the next clouds, and to melt into them

// For another world's sky: `sunSize` is the sun disk's half angle in radians; `dress` {glsl,uniforms} defines vec3 dress(vec3 d,vec3 c,float clear), laid over
// the painted sky everywhere (the view, reflections and sky light); `over` {glsl,uniforms} defines vec3 over(vec3 d,vec3 c,float clear), drawn on the view only.
export function createSky(renderer,{width=4096,height=1024,steps=110,noise=128,seed=1,haze=1.0,sunSize=0.006,dress=null,over=null}={}){
  const carried=dress?CARRY.replace('vec4 skyAt(vec3 d){',dress.glsl+'\nvec4 skyAt(vec3 d){').replace('return mix(a,b,uMix);}','vec4 r=mix(a,b,uMix);r.rgb=dress(d,r.rgb,r.a);return r;}'):CARRY;
  let view=SKYVIEW.replace('lim=cos(0.0060)','lim=cos('+sunSize.toFixed(5)+')');
  if(over)view=view.replace('void main(){',over.glsl+'\nvoid main(){').replace('o=vec4(min(c,vec3(600.0)),1.0);','c=over(d,c,al);o=vec4(min(c,vec3(600.0)),1.0);');
  const U={uHaze:{value:haze},tTr:{value:null},tMs:{value:null},tN:{value:null},uSun:{value:new THREE.Vector3(0,1,0)},uE:{value:SUN_E},uCover:{value:0.57},uSteps:{value:steps},uSeed:{value:(seed%97)*1.37},
    uWind:{value:new THREE.Vector2()},uEvo:{value:0},uMoonE:{value:new THREE.Vector3()},uMoon:{value:new THREE.Vector3(0,-1,0)},uPx:{value:new THREE.Vector2()}};
  const tr=rt(256,64),ms=rt(32,32),env=rt(512,256,{wrapS:THREE.RepeatWrapping,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  const opts={wrapS:THREE.RepeatWrapping};
  // one painted sky: the clouds and their heights, a smaller smooth copy of the heights, and the clear air behind them
  const sheet=()=>{const c=rt(width,height,{...opts,count:2});c.textures[1].format=THREE.RGFormat;return {c,h:rt(512,128,{...opts,format:THREE.RGFormat}),s:rt(512,256,opts),t:0}};
  let A=sheet(),B=sheet();
  const sm=new THREE.WebGLRenderTarget(64,32,{type:THREE.FloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const n3=new THREE.WebGL3DRenderTarget(noise,noise,noise,{depthBuffer:false});n3.texture.wrapS=n3.texture.wrapT=n3.texture.wrapR=THREE.RepeatWrapping;n3.texture.minFilter=n3.texture.magFilter=THREE.LinearFilter;
  const pT=new Pass(TRANS,{uHaze:U.uHaze}),pM=new Pass(MULTI,{uHaze:U.uHaze,tTr:U.tTr}),pN=new Pass(NOISE3,{uZ:{value:0}}),pP=new Pass(PANOFRAG,U,{outs:'layout(location=0) out vec4 o;layout(location=1) out vec2 o2;'}),pA=new Pass(AIRFRAG,U),pH=new Pass(HEIGHTS,{t:{value:null},uPx:{value:new THREE.Vector2(1/900,1/220)}});
  const C={tA:{value:null},tB:{value:null},tHA:{value:null},tHB:{value:null},tSA:{value:null},tSB:{value:null},uMix:{value:0},uGoA:{value:new THREE.Vector2()},uGoB:{value:new THREE.Vector2()}};
  const V={...C,uTime:{value:0},uStars:{value:0},uSun:{value:new THREE.Vector3(0,1,0)},uSunRad:{value:new THREE.Vector3()},uMoon:U.uMoon,uMoonRad:{value:new THREE.Vector3()},uInvVP:{value:new THREE.Matrix4()},uCam:{value:new THREE.Vector3()},uSunSize:{value:new THREE.Vector2()}};
  Object.assign(C,dress?.uniforms);Object.assign(V,C,over?.uniforms);
  const pV=new Pass(carried+view,V),pX=new Pass(carried+TOENV,C);
  U.tTr.value=tr.texture;U.tMs.value=ms.texture;U.tN.value=n3.texture;
  const S={env,view:pV,viewU:V,busy:false,painted:0,fade:1,sh:Array.from({length:9},()=>new THREE.Vector3()),sunCol:new THREE.Vector3(),moonCol:new THREE.Vector3(),horizon:new THREE.Vector3()};
  const tiles=Math.max(16,Math.round(width*height/32768)),cols=16,rows=Math.max(1,Math.round(tiles/cols));let tile=0,ready=false,clock=0,owed=0,gone=false;
  S.tiles=cols*rows;Object.defineProperty(S,'part',{get:()=>tile/(cols*rows)});
  S.noiseSlices=noise;
  S.bakeNoise=z=>{pN.u.uZ.value=(z+0.5)/noise;pN.render(renderer,n3,z)};
  // sunlight reaching the beach, integrated on the CPU with the same air model
  const airT=mu=>{let od=[0,0,0];const RG=6360,RT=6460,r=RG+0.01,mm=Math.max(mu,-0.02);const t=-r*mm+Math.sqrt(Math.max(0,r*r*(mm*mm-1)+RT*RT)),n=64;
    for(let i=0;i<n;i++){const u=(i+0.5)/n,x=t*u*u,dt=t*2*u/n,h=Math.max(0,Math.sqrt(r*r+x*x+2*r*mm*x)-RG),dr=Math.exp(-h/8),dm=Math.exp(-h/1.2)*U.uHaze.value,oz=Math.max(0,1-Math.abs(h-25)/15);
      [5.802,13.558,33.1].forEach((R,k)=>{od[k]+=(R*1e-3*dr+4.44e-3*dm+[0.65,1.881,0.085][k]*1e-3*oz)*dt})}return od.map(v=>Math.exp(-v))};
  S.setSun=(sun,moon,moonE=0,tint=[0.55,0.72,1.0])=>{
    U.uSun.value.copy(sun).normalize();U.uMoon.value.copy(moon).normalize();
    const k=Math.min(1,Math.max(0,(sun.y+0.012)/0.03)),t=airT(sun.y);S.sunCol.set(t[0],t[1],t[2]).multiplyScalar(SUN_E*k*k*(3-2*k));
    const m=airT(moon.y),mk=Math.min(1,Math.max(0,moon.y/0.05));U.uMoonE.value.set(...tint).multiplyScalar(moonE*mk*Math.PI);S.moonCol.set(m[0]*tint[0],m[1]*tint[1],m[2]*tint[2]).multiplyScalar(moonE*mk);
    pT.render(renderer,tr);pM.render(renderer,ms);
  };
  // what the eye sees now: sun disk, moon disk, stars (the baked panorama may already be on its way to another hour)
  S.look=(sun,sunCol,moonCol,stars)=>{V.uSun.value.copy(sun).normalize();V.uSunRad.value.copy(sunCol).multiplyScalar(3500);V.uMoonRad.value.copy(moonCol).multiplyScalar(9);V.uStars.value=stars};
  // the clouds are painted where they will be in the middle of the time they are on show, `lead` seconds from now
  S.begin=(lead=5)=>{tile=0;owed=0;S.busy=true;U.uPx.value.set(1/width,1/height);B.t=clock+lead;U.uWind.value.set(-WIND[0]*B.t,-WIND[1]*B.t);U.uEvo.value=B.t*0.0011;pA.render(renderer,B.s)};
  // paints n tiles of the hidden clouds; true when they have just been finished. `later` reads the light back without holding up the frame.
  S.step=(n,later=false)=>{
    if(!S.busy)return false;
    const w=Math.ceil(width/cols),h=Math.ceil(height/rows);
    for(;n>0&&tile<cols*rows;n--,tile++){const x=(tile%cols)*w,y=Math.floor(tile/cols)*h;pP.render(renderer,B.c,0,[x,y,Math.min(w,width-x),Math.min(h,height-y)])}
    if(tile<cols*rows)return false;
    pH.u.t.value=B.c.textures[1];pH.render(renderer,B.h);
    S.busy=false;const q=A;A=B;B=q;   // A is now the new sky
    show('A',ready?B:A);show('B',A);S.fade=ready?0:1;C.uMix.value=S.fade;ready=true;
    const k=C.uMix.value;C.uMix.value=1;carry();pX.render(renderer,sm);C.uMix.value=k;if(!(S.fade<1))pX.render(renderer,env);
    const px=new Float32Array(64*32*4);
    if(later)S.reading=settled(renderer).then(()=>gone?null:renderer.readRenderTargetPixelsAsync(sm,0,0,64,32,px)).then(()=>{if(!gone)project(px)}).catch(()=>{});else{renderer.readRenderTargetPixels(sm,0,0,64,32,px);project(px)}
    return true;
  };
  const show=(k,s)=>{C['t'+k].value=s.c.textures[0];C['tH'+k].value=s.h.texture;C['tS'+k].value=s.s.texture};
  const carry=()=>{for(const [o,s] of [[C.uGoB,A],[C.uGoA,B]])o.value.set(WIND[0]*(clock-s.t),WIND[1]*(clock-s.t))};
  // keeps the sky moving: paints the next clouds a little at a time while the present ones drift
  S.drift=dt=>{if(!ready||S.fade<1)return;if(!S.busy){S.fadeTime=MELT;S.begin(BAKE*1.5+MELT)}owed=Math.min(2,owed+dt*cols*rows/BAKE);const n=owed|0;if(n){owed-=n;S.step(n,true)}};
  // spherical harmonics of the sky dome, with sand and jungle bouncing light back from below
  const project=px=>{
    const c=Array.from({length:9},()=>[0,0,0]),avg=[0,0,0];let hz=[0,0,0],hn=0;
    const add=(d,L,w)=>{const [x,y,z]=d,b=[0.282095,0.488603*y,0.488603*z,0.488603*x,1.092548*x*y,1.092548*y*z,0.315392*(3*z*z-1),1.092548*x*z,0.546274*(x*x-y*y)];for(let i=0;i<9;i++)for(let k=0;k<3;k++)c[i][k]+=L[k]*b[i]*w};
    for(let j=0;j<32;j++)for(let i=0;i<64;i++){
      const v=(j+0.5)/32,a=((i+0.5)/64-0.5)*6.2831853,e=v*v*1.5707963,ce=Math.cos(e),d=[Math.sin(a)*ce,Math.sin(e),-Math.cos(a)*ce],w=ce*(2*v*1.5707963/32)*(6.2831853/64),k=(j*64+i)*4,L=[Math.min(px[k],40),Math.min(px[k+1],40),Math.min(px[k+2],40)];
      add(d,L,w);for(let q=0;q<3;q++)avg[q]+=L[q]*w*d[1];if(j<5){for(let q=0;q<3;q++)hz[q]+=L[q];hn++}
    }
    S.horizon.set(...hz.map(v=>v/hn));
    const key=S.sunCol,ky=Math.max(0,U.uSun.value.y),G=[0.30,0.27,0.17].map((al,q)=>al*(avg[q]/Math.PI+(q===0?key.x:q===1?key.y:key.z)*ky*0.55+(q===0?S.moonCol.x:q===1?S.moonCol.y:S.moonCol.z)*0.3));
    for(let j=0;j<16;j++)for(let i=0;i<32;i++){const y=-(j+0.5)/16,a=(i+0.5)/32*6.2831853,r=Math.sqrt(1-y*y);add([Math.sin(a)*r,y,Math.cos(a)*r],G,6.2831853/512)}
    const A3=[1,2/3,2/3,2/3,0.25,0.25,0.25,0.25,0.25];   // cosine lobe over pi: the result multiplies albedo directly
    S.painted++;for(let i=0;i<9;i++)S.sh[i].set(c[i][0]*A3[i],c[i][1]*A3[i],c[i][2]*A3[i]);
  };
  S.tick=(dt,t)=>{V.uTime.value=t;clock+=dt;if(S.fade<1){S.fade=Math.min(1,S.fade+dt/(S.fadeTime||5));C.uMix.value=S.fade*S.fade*(3-2*S.fade)}carry();if((S.beat=(S.beat|0)+1)&1)pX.render(renderer,env)};
  S.U=U;
  S.draw=(target,invVP,cam)=>{V.uInvVP.value.copy(invVP);V.uCam.value.copy(cam);pV.render(renderer,target)};
  S.dispose=()=>{gone=true;for(const t of [tr,ms,env,A.c,A.h,A.s,B.c,B.h,B.s,sm,n3])t.dispose();for(const p of [pX,pT,pM,pN,pP,pA,pH,pV])p.dispose()};
  return S;
}
export const SH_GLSL=`uniform vec3 uSH[9];
vec3 skyLight(vec3 n){return vec3(1.06,1.0,0.89)*max(vec3(0.0),uSH[0]*0.282095+uSH[1]*0.488603*n.y+uSH[2]*0.488603*n.z+uSH[3]*0.488603*n.x+uSH[4]*1.092548*n.x*n.y+uSH[5]*1.092548*n.y*n.z+uSH[6]*0.315392*(3.0*n.z*n.z-1.0)+uSH[7]*1.092548*n.x*n.z+uSH[8]*0.546274*(n.x*n.x-n.y*n.y));}`;
