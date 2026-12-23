// Tiling ground materials for the island, painted by shaders at load time into two texture arrays:
//   color rgb (square-root encoded) + height, and normal xy + roughness + cavity shade.
import * as THREE from 'three';
import {Pass} from './gpu.js';

export const LAYER={sand:0,rock:1,litter:2,turf:3,pebble:4,ripple:5,palm:6,bark:7,plank:8,moss:9};
const COUNT=10;
const LIB=`
uint uh(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return v.x;}
vec2 h2(vec2 p,float n){p=mod(p,n);uint a=uh(uvec2(p)+uvec2(uint(n)*31u,7u)),b=uh(uvec2(p)+uvec2(91u,uint(n)*17u));return vec2(a,b)/4294967295.0;}
float gn(vec2 p,float n){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);
  vec2 a=h2(i,n)*2.0-1.0,b=h2(i+vec2(1,0),n)*2.0-1.0,c=h2(i+vec2(0,1),n)*2.0-1.0,d=h2(i+vec2(1,1),n)*2.0-1.0;
  return mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(c,f-vec2(0,1)),dot(d,f-vec2(1,1)),u.x),u.y)*1.2;}
float fb(vec2 u,float n,int o){float a=0.5,s=0.0;for(int i=0;i<o;i++){s+=a*gn(u*n,n);n*=2.0;a*=0.5;}return s;}
float rg(vec2 u,float n,int o){float a=0.5,s=0.0;for(int i=0;i<o;i++){float q=1.0-abs(gn(u*n,n)*1.5);s+=a*q*q;n*=2.0;a*=0.5;}return s;}
// Voronoi: nearest distance, distance to the border, cell hash
vec4 vo(vec2 u,vec2 n,float j){vec2 p=u*n,i=floor(p),f=fract(p);float d1=9.0,d2=9.0;vec2 id=vec2(0.0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n);vec2 r=g+0.5+(h2(c,n.x*n.y+3.0)-0.5)*j-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=c;}else d2=min(d2,d);}
  vec2 q=h2(id,913.0);return vec4(sqrt(d1),sqrt(d2)-sqrt(d1),q);}
`;
const COLOR=LIB+`
// fallen leaves: overlapping rotated leaf shapes, the highest one wins
void leaves(vec2 u,float n,float seed,vec3 A,vec3 B,vec3 C,float len,inout vec3 col,inout float h,inout float ro){
  vec2 p=u*n,i=floor(p);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y);vec2 r=h2(g+seed*13.0,n),r2=h2(g+seed*29.0+5.0,n);vec2 q=p-g-r;float a=r2.x*6.2831,c=cos(a),s=sin(a);q=mat2(c,-s,s,c)*q;
    q.y+=q.x*q.x*(r2.y-0.5)*0.7;float L=len*(0.6+0.6*r.x),t=q.x/L;if(abs(t)>1.0)continue;float w=L*0.36*pow(1.0-t*t,0.8)*(1.0-0.35*t),e=abs(q.y)/max(w,1e-4);if(e>1.0)continue;
    float z=r2.y*0.6+0.25+0.12*(1.0-e*e)+0.10*t;if(z<h)continue;h=z;float v=smoothstep(0.10,0.0,e)*0.6+smoothstep(0.75,1.0,abs(sin((t*9.0+e*1.6)*1.8)))*0.25;
    vec3 k=mix(mix(A,B,r.y),C,step(0.72,r2.x)*0.9);col=k*1.45*(0.65+0.45*r2.y)*(1.0-0.25*v)*(0.85+0.3*fb(u,n*4.0,2));ro=0.84+0.12*r.x;}
}
void main(){
  vec2 u=vUv;vec3 c=vec3(0.5);float h=0.5,ro=0.9;
#if UL==0
  { // coral sand: fine grain, soft dimples, broken shell flecks
    float g=fb(u,64.0,3),f=fb(u,4.0,4);h=0.5+f*0.42+g*0.10;c=mix(vec3(0.70,0.575,0.405),vec3(0.82,0.725,0.56),0.5+f*0.9+g*0.35);
    vec4 k=vo(u,vec2(150.0),1.0);c*=0.90+0.2*k.z;c=mix(c,vec3(0.45,0.33,0.22),step(0.965,k.z)*0.55);
    vec4 s=vo(u,vec2(26.0),1.0);float m=step(0.93,s.w)*smoothstep(0.17+0.1*s.z,0.10,s.x);c=mix(c,mix(vec3(0.95,0.90,0.83),vec3(0.86,0.62,0.52),s.z),m*0.9);h+=m*0.12;ro=mix(0.93,0.5,m);
  }
#elif UL==1
  { // weathered basalt: broken planes under a rough, pitted skin, hairline cracks, crusts of lichen
    vec2 w=u+vec2(fb(u,3.0,6),fb(u+0.37,3.0,6))*0.11;float s=0.0,A=0.5,pl=0.0;
    for(int k=0;k<4;k++){float n=k==0?3.0:k==1?7.0:k==2?16.0:37.0;vec2 p=(w+float(k)*0.19)*n,i=floor(p),f=fract(p);float ws=0.0,v=0.0,t=0.0;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n),r=g+h2(c,n)-f,q=h2(c+7.0,n),q2=h2(c+31.0,n);float e=exp(-dot(r,r)*(k<2?26.0:14.0));ws+=e;v+=e*(q.x*0.75+dot(r,q2*2.0-1.0)*0.9);t+=e*q.y;}
      pl+=A*v/ws;s+=A*t/ws;A*=0.52;}
    float big=fb(w,4.0,6),r1=rg(w+0.13,5.0,6),gr=fb(u,48.0,4),pit=smoothstep(0.16,0.30,fb(u+0.71,34.0,3));
    float ca=fb(w+vec2(0.41,0.17),2.0,6),cb=fb(w+vec2(0.83,0.59),3.0,6),cr=smoothstep(0.0,0.011,abs(ca))*mix(1.0,smoothstep(0.0,0.008,abs(cb)),smoothstep(0.0,0.12,fb(u+0.2,3.0,3)));
    h=clamp(0.20+pl*0.46+big*0.26+(r1-0.45)*0.16+gr*0.13-pit*0.07,0.0,1.0);h*=mix(0.72,1.0,cr);
    float tone=clamp(h*0.75+s*0.35-0.10+big*0.5+gr*0.35,0.0,1.0);c=mix(vec3(0.095,0.088,0.086),vec3(0.300,0.272,0.245),tone);c=mix(c,vec3(0.33,0.215,0.145),smoothstep(0.02,0.40,fb(u+0.61,3.0,6))*0.45);
    c*=0.88+0.55*max(gr,-0.2);c*=1.0-0.35*pit;vec4 mi=vo(u,vec2(170.0),1.0);c*=0.93+0.16*mi.z;c*=mix(0.58,1.0,cr);
    float li=smoothstep(0.17,0.22,fb(u+0.27,7.0,6)),l2=smoothstep(0.25,0.30,fb(u+0.77,9.0,6));c=mix(c,vec3(0.40,0.41,0.34)*(0.85+0.5*gr),li*0.55);c=mix(c,vec3(0.33,0.215,0.085)*(0.8+0.7*gr),l2*(1.0-li)*0.30);ro=0.86-0.08*li;
  }
#elif UL==2
  { // jungle floor: damp soil under layers of leaves
    float f=fb(u,8.0,5);h=0.12+0.25*f;c=vec3(0.095,0.060,0.034)*(1.0+f);ro=0.95;
    leaves(u,9.0,1.0,vec3(0.19,0.105,0.045),vec3(0.27,0.17,0.07),vec3(0.10,0.055,0.03),0.62,c,h,ro);leaves(u,14.0,2.0,vec3(0.24,0.13,0.05),vec3(0.15,0.09,0.04),vec3(0.30,0.24,0.08),0.58,c,h,ro);
    leaves(u,7.0,3.0,vec3(0.30,0.19,0.08),vec3(0.17,0.095,0.045),vec3(0.13,0.17,0.045),0.60,c,h,ro);leaves(u,20.0,4.0,vec3(0.16,0.09,0.04),vec3(0.24,0.15,0.06),vec3(0.09,0.12,0.03),0.5,c,h,ro);
  }
#elif UL==3
  { // turf: earth seen between low blades
    float f=fb(u,5.0,5);h=0.2+0.2*f;c=mix(vec3(0.10,0.075,0.04),vec3(0.085,0.10,0.035),smoothstep(-0.1,0.25,f));
    for(int k=0;k<7;k++){float n=22.0+float(k)*6.0;vec2 p=u*n,i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y),r=h2(g+float(k)*11.0,n),r2=h2(g+float(k)*23.0+3.0,n);vec2 q=p-g-r;float a=r2.x*6.2831;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;q.y+=q.x*q.x*(r2.y-0.5)*0.45;
      float t=clamp(q.x/0.85*0.5+0.5,0.0,1.0),w=0.058*(1.0-t);if(abs(q.x)<0.85&&abs(q.y)<w){float z=0.3+0.5*t*r.x+0.1*r2.y;if(z>h){h=z;c=mix(vec3(0.075,0.135,0.022),vec3(0.20,0.27,0.065),r2.y*0.7+0.3*t)*(0.55+0.6*t);if(r.y>0.9)c=vec3(0.30,0.25,0.10);}}}}
    ro=0.78;
  }
#elif UL==4
  { // rounded stream pebbles
    float f=fb(u,6.0,4);h=0.05+0.1*f;c=vec3(0.12,0.10,0.08);
    for(int k=0;k<3;k++){float n=k==0?7.0:k==1?13.0:22.0;vec4 a=vo(u+float(k)*0.17+f*0.012,vec2(n),0.85);float R=0.30+0.16*a.z,d=a.x/R;if(d<1.0){float z=(0.75-0.2*float(k))*sqrt(1.0-d*d)*(0.6+0.4*a.w)+0.08;if(z>h){h=z;vec3 k1=mix(vec3(0.17,0.16,0.155),vec3(0.36,0.31,0.26),a.w);k1=mix(k1,vec3(0.36,0.23,0.16),step(0.8,a.z)*0.7);c=k1*(0.8+0.5*fb(u+a.z,20.0,3));}}}
    ro=0.55;
  }
#elif UL==5
  { // rippled sand under the lagoon
    float w=fb(u,2.0,3),r=sin((u.y*11.0+w*1.7+0.25*sin(u.x*12.566))*6.2831853);r=0.5+0.5*r;h=0.25+0.5*pow(r,1.4)+0.1*fb(u,16.0,3);c=mix(vec3(0.63,0.56,0.43),vec3(0.85,0.80,0.66),h+0.2*w);vec4 k=vo(u,vec2(130.0),1.0);c*=0.9+0.2*k.z;
  }
#elif UL==6
  { // coconut trunk: leaf scars around it, fine vertical splits (u around, v up)
    float y=u.y*12.0+0.16*fb(vec2(u.x,u.y),4.0,3)+0.05*sin(u.x*12.566),f=fract(y);float ring=mix(0.45,1.0,smoothstep(0.0,0.10,f)*smoothstep(1.0,0.55,f));float s=fb(vec2(u.x,u.y*0.25),32.0,3);
    h=0.30+0.42*ring+0.16*s;c=mix(vec3(0.13,0.105,0.08),vec3(0.40,0.35,0.29),clamp(h+0.3*fb(u,4.0,4),0.0,1.0));c=mix(c,vec3(0.34,0.36,0.29),smoothstep(0.12,0.3,fb(u+0.4,4.0,5))*0.45);ro=0.9;
  }
#elif UL==7
  { // jungle bark: broken plates between deep vertical furrows, crusted with moss and pale lichen
    vec2 w=vec2(u.x+fb(u,3.0,5)*0.07,u.y);float A=0.5,pl=0.0,fu=1.0,to=0.0;
    for(int k=0;k<3;k++){float nx=k==0?7.0:k==1?15.0:31.0,ny=k==0?2.0:k==1?5.0:12.0;vec4 a=vo(w+float(k)*0.23+fb(u+float(k)*0.3,6.0,3)*0.03,vec2(nx,ny),0.95);pl+=A*(0.35+0.65*a.z);if(k<2)fu*=mix(k==0?0.30:0.62,1.0,smoothstep(0.0,k==0?0.20:0.14,a.y));to+=A*a.w;A*=0.5;}
    float f=fb(u,9.0,6),fi=fb(vec2(u.x,u.y*0.25),48.0,3);h=clamp((0.22+pl*0.62+f*0.22+fi*0.14)*fu,0.0,1.0);c=mix(vec3(0.050,0.036,0.026),vec3(0.285,0.225,0.165),clamp(h*0.9+to*0.3-0.10+fi*0.3,0.0,1.0));
    float m=smoothstep(0.06,0.26,fb(u+0.3,4.0,6)),li=smoothstep(0.20,0.25,fb(u+0.63,7.0,6));c=mix(c,vec3(0.10,0.145,0.035)*(0.7+0.9*h),m*0.55);c=mix(c,vec3(0.36,0.37,0.30),li*0.45*fu);ro=0.93;
  }
#elif UL==8
  { // sun-bleached planks along v
    float n=6.0,x=u.x*n,i=floor(x),f=fract(x);vec2 r=h2(vec2(i,3.0),n);float gr=fb(vec2(u.x*1.0+r.x,u.y*0.125+r.y),48.0,3),gap=smoothstep(0.0,0.035,f)*smoothstep(1.0,0.965,f);
    h=(0.62+0.22*gr+0.1*r.x)*gap;c=mix(vec3(0.24,0.18,0.125),vec3(0.50,0.43,0.35),clamp(0.45+gr*1.3+0.25*(r.y-0.5),0.0,1.0))*mix(0.2,1.0,gap);ro=0.86;
  }
#else
  { // moss cushions
    float f=fb(u,6.0,5);vec4 a=vo(u+f*0.05,vec2(14.0),1.0),b=vo(u,vec2(60.0),1.0);h=0.35+0.4*(1.0-a.x)+0.15*(1.0-b.x)+f*0.3;c=mix(vec3(0.045,0.075,0.012),vec3(0.17,0.235,0.045),clamp(h*0.9+0.4*b.z-0.25,0.0,1.0));ro=0.95;
  }
#endif
  o=vec4(sqrt(clamp(c,0.0,1.0)),clamp(h,0.0,1.0));oR=vec4(ro);
}`;
const NORMAL=`
uniform sampler2D tC,tR;uniform float uK;uniform vec2 uPx;
float H(vec2 d){return textureLod(tC,vUv+d*uPx,0.0).a;}
void main(){float a=H(vec2(-1,-1)),b=H(vec2(0,-1)),c=H(vec2(1,-1)),d=H(vec2(-1,0)),f=H(vec2(1,0)),g=H(vec2(-1,1)),h=H(vec2(0,1)),i=H(vec2(1,1));
  vec2 n=vec2(a+2.0*d+g-c-2.0*f-i,a+2.0*b+c-g-2.0*h-i)*uK;vec3 N=normalize(vec3(n,1.0));
  float m=0.0;for(int k=0;k<16;k++){float t=float(k)*2.399963,r=3.0+float(k)*1.6;m+=max(0.0,H(vec2(cos(t),sin(t))*r)-H(vec2(0.0)));}
  o=vec4(N.xy*0.5+0.5,texture(tR,vUv).r,clamp(1.0-m/16.0*2.6,0.0,1.0));}`;
const STRENGTH=[1.1,2.6,2.6,2.2,3.4,2.2,2.6,3.4,2.6,2.6];

export function createTextures(renderer,size=1024){
  const o={depthBuffer:false,type:THREE.UnsignedByteType};
  const mk=()=>{const t=new THREE.WebGLArrayRenderTarget(size,size,COUNT,o);t.texture.wrapS=t.texture.wrapT=THREE.RepeatWrapping;t.texture.minFilter=THREE.LinearMipmapLinearFilter;t.texture.magFilter=THREE.LinearFilter;t.texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.texture.generateMipmaps=false;return t};
  const C=mk(),N=mk(),tmp=new THREE.WebGLRenderTarget(size,size,{...o,count:2,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});
  // one small shader for each layer: a single one holding them all took the driver seconds to compile
  const pcs=Array.from({length:COUNT},(_,l)=>new Pass(COLOR,{},{defines:{UL:l},outs:'layout(location=0) out vec4 o;layout(location=1) out vec4 oR;'})),cp=new Pass('uniform sampler2D t;void main(){o=texelFetch(t,ivec2(gl_FragCoord.xy),0);}',{t:{value:tmp.textures[0]}});
  const pn=new Pass(NORMAL,{tC:{value:tmp.textures[0]},tR:{value:tmp.textures[1]},uK:{value:1},uPx:{value:new THREE.Vector2(1/size,1/size)}});
  const T={color:C.texture,normal:N.texture,count:COUNT};
  T.bake=l=>{
    if(l===COUNT-1)C.texture.generateMipmaps=true;   // mipmaps cover the whole array, so build them once, with the last layer
    pn.u.uK.value=STRENGTH[l]*size/1024;pcs[l].render(renderer,tmp);cp.render(renderer,C,l);if(l===COUNT-1)N.texture.generateMipmaps=true;pn.render(renderer,N,l);
    if(l===COUNT-1){tmp.dispose();for(const p of [...pcs,cp,pn])p.dispose()}
  };
  T.dispose=()=>{C.dispose();N.dispose()};
  return T;
}

// Light focused by the waves onto the seabed, redrawn every frame into a small tile
export function createCaustics(renderer,size=512){
  const t=new THREE.WebGLRenderTarget(size,size,{type:THREE.UnsignedByteType,depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  const p=new Pass(`uniform float uT;float k(vec2 uv,float t){vec2 p=mod(uv*6.2831853,6.2831853)-250.0,i=p;float c=1.0;for(int n=0;n<5;n++){float q=t*(1.0-3.5/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1.0/length(vec2(p.x/(sin(i.x+q)/0.005),p.y/(cos(i.y+q)/0.005)));}c=1.17-pow(c/5.0,1.4);return pow(abs(c),8.0);}
void main(){float a=k(vUv,uT*0.5+23.0);o=vec4(clamp(a*0.5,0.0,1.0),clamp(k(vUv+0.013,uT*0.5+23.0)*0.5,0.0,1.0),clamp(k(vUv+0.026,uT*0.5+23.0)*0.5,0.0,1.0),1.0);}`,{uT:{value:0}});
  return {texture:t.texture,update:x=>{p.u.uT.value=x;p.render(renderer,t)},dispose:()=>{t.dispose();p.dispose()}};
}
