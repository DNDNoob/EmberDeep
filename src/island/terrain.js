// Ground: a grid that follows the camera, lifted by the height map and painted from the material arrays.
import * as THREE from 'three';
import {HEAD,clipGrid,CLIP,dataTex} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {SHORE} from './shorewaves.js';
import {LAYER} from './textures.js';
import {HOLE_GLSL} from './cave-gen.js';
import {CRATER} from './terrain-gen.js';

const HALFN=80;
const HGT=`uniform sampler2D uHeight;
float groundH(vec2 p){vec2 u=p/768.0+0.5;return any(greaterThan(abs(u-0.5),vec2(0.4995)))?-46.0:textureLod(uHeight,u,0.0).r;}`;
export {HGT as GROUND_GLSL};
// reading and layering the baked materials (needs tCol, tNor and in2): pick a layer, pick it twice over to hide the tiling, lay one on another by height
export const MATS_GLSL=`struct Mat{vec3 c;float h;vec2 n;float r,a;};
Mat pick(int l,vec2 uv){vec4 a=texture(tCol,vec3(uv,float(l))),b=texture(tNor,vec3(uv,float(l)));return Mat(a.rgb*a.rgb,a.a,b.xy*2.0-1.0,b.b,b.a);}
// the same material at two sizes and turns, swapped by a slow noise, hides the tiling
Mat pick2(int l,vec2 p,float s){vec2 q=mat2(0.766,-0.643,0.643,0.766)*p;Mat A=pick(l,p/s),B=pick(l,q/(s*1.71)+0.37);float k=smoothstep(0.35,0.65,in2(p*0.21/s*2.5)+0.35*(B.h-A.h));B.n=B.n*mat2(0.766,-0.643,0.643,0.766);
  return Mat(mix(A.c,B.c,k),mix(A.h,B.h,k),mix(A.n,B.n,k),mix(A.r,B.r,k),mix(A.a,B.a,k));}
void mixM(inout Mat m,inout float base,Mat b,float w,float k){float t=clamp((w*(1.0+k)-k*0.5+(b.h-base)*k-0.5)*3.0+0.5,0.0,1.0)*step(0.003,w);t=mix(t,1.0,step(0.997,w));m.c=mix(m.c,b.c,t);m.n=mix(m.n,b.n,t);m.r=mix(m.r,b.r,t);m.a=mix(m.a,b.a,t);base=mix(base,b.h,t);m.h=base;}
`;

export function terrainMaps(T,half){
  const {N,M}=T,g=new Uint16Array(N*N*2),F=T.height,H=THREE.DataUtils.toHalfFloat;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,a=i?k-1:k,b=i<N-1?k+1:k,c=j?k-N:k,d=j<N-1?k+N:k;g[k*2]=H(F[b]-F[a]);g[k*2+1]=H(F[d]-F[c])}
  const s=new Uint16Array(M*M*4),m=new Uint8Array(M*M*4),m2=new Uint8Array(M*M*4);
  for(let k=0;k<M*M;k++){
    const inn=T.inner[k],sea=Math.min(1,Math.max(0,(-inn-104)/34));
    s[k*4]=H(T.shore[k]);s[k*4+1]=H(T.coarse[k]);s[k*4+2]=H(sea);s[k*4+3]=H(inn);
    m[k*4]=T.flow[k]*255;m[k*4+1]=T.paths[k]*255;m[k*4+2]=T.wet[k]*255;m[k*4+3]=Math.min(1,T.open[k])*255;m2[k*4+3]=T.rockShore[k]*255;
  }
  const mip={generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter};
  return {height:dataTex(F,N,N,THREE.RedFormat,THREE.FloatType),grad:dataTex(g,N,N,THREE.RGFormat,THREE.HalfFloatType,mip),shore:dataTex(s,M,M,THREE.RGBAFormat,THREE.HalfFloatType),
    mask:dataTex(m,M,M,THREE.RGBAFormat,THREE.UnsignedByteType,mip),cover:dataTex(m2,M,M,THREE.RGBAFormat,THREE.UnsignedByteType,mip),coverData:m2};
}
const VS=`${CLIP(HALFN)}
uniform vec3 uCamPos;${HGT}
out vec3 vP;
void main(){float c;vec2 p=clipXZ(position,uGridAt,c);vP=vec3(p.x,groundH(p),p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FS=`${HOLE_GLSL}${NOISE}${LIGHT}${SHORE}${HGT}
uniform sampler2D uGrad,uMask,uCover,uCaustic;uniform sampler2DArray tCol,tNor;in vec3 vP;
${MATS_GLSL}void main(){
  vec3 p=vP;if(caveHole(p))discard;vec2 u=p.xz/768.0+0.5;vec3 V=normalize(uCamPos-p);float dist=length(uCamPos-p);
  vec2 g=texture(uGrad,u).rg;vec3 N=normalize(vec3(-g.x,1.0,-g.y));vec4 mk=texture(uMask,u),cv=texture(uCover,u);
  float slope=length(g),nz=ifb(p.xz*0.11),nf=ifb(p.xz*0.9);float h=p.y;
  float beach=smoothstep(3.3+1.6*(nz-0.5)*2.0+0.5*(nf-0.5),1.7+1.6*(nz-0.5)*2.0,h)*(1.0-cv.a*0.85);
  float rock=smoothstep(0.72,1.12,slope+(nf-0.5)*0.5+(nz-0.5)*0.25);rock=max(rock,cv.a*smoothstep(5.0,1.5,h+nf*2.0)*smoothstep(-6.0,-2.0,h)*0.95);
  float ash=smoothstep(38.0,22.0,length(p.xz-vec2(${CRATER.x.toFixed(1)},${CRATER.z.toFixed(1)}))+(nz-0.5)*22.0)*smoothstep(84.0,100.0,h);rock=max(rock,ash*0.97);   // nothing grows on the cone
  Mat m;float bh;
  // forest floor and turf
  Mat turf=pick2(${LAYER.turf},p.xz,2.6);float under=clamp(cv.r*1.5+(nf-0.5)*0.7-0.12,0.0,1.0);
  m=turf;bh=m.h;m.c*=mix(vec3(0.85,0.95,0.7),vec3(1.12,1.05,0.75),nz);
  if(under>0.01){Mat l=pick2(${LAYER.litter},p.xz,1.7);mixM(m,bh,l,under,1.2);Mat ms=pick(${LAYER.moss},p.xz/2.1);mixM(m,bh,ms,smoothstep(0.55,0.8,ifb(p.xz*0.23+9.0))*0.75*under,0.8);}
  // sand, dry above and rippled below the waterline
  if(beach>0.002){Mat s=pick2(${LAYER.sand},p.xz,2.2);if(h<0.4){Mat r=pick2(${LAYER.ripple},p.xz,3.4);float w=smoothstep(-0.55,-1.3,h+nf*0.3);s=Mat(mix(s.c,r.c,w),mix(s.h,r.h,w),mix(s.n,r.n*0.8,w),0.9,mix(s.a,r.a,w));}
    float dn=in2(p.xz*1.3)+0.5*in2(p.xz*2.9);s.c*=0.92+0.10*nz+0.05*dn;
    // wind ripples on the dry sand, and the line of weed and broken shell the last high tide left
    float dry=smoothstep(0.75,1.3,h+0.3*(nf-0.5))*smoothstep(26.0,7.0,dist),rw=in2(p.xz*0.7)*2.6+in2(p.xz*2.3)*0.5,rp=(p.x*0.42+p.z*0.91)*52.0+rw*6.0;s.n+=vec2(0.42,0.91)*cos(rp)*0.20*dry*smoothstep(0.35,0.65,in2(p.xz*0.23+5.0));
    float wl=h-0.52-0.16*(in2(p.xz*0.16)-0.5)-0.10*(nf-0.5),wr=exp(-wl*wl/0.0011)+0.45*exp(-pow(wl-0.13,2.0)/0.0006);vec2 wq=p.xz+vec2(in2(p.xz*5.0),in2(p.xz*5.0+9.0))*0.05;float bit=smoothstep(0.52,0.66,in2(wq*vec2(17.0,34.0))*0.50+in2(wq.yx*vec2(24.0,58.0))*0.45);wr*=bit*smoothstep(0.30,0.55,in2(p.xz*0.5+8.0));s.c=mix(s.c,mix(vec3(0.075,0.052,0.025),vec3(0.16,0.13,0.05),in2(p.xz*60.0)),clamp(wr,0.0,1.0)*0.85);s.a*=1.0-0.4*clamp(wr,0.0,1.0);mixM(m,bh,s,beach,0.35);}
  float path=mk.g*(1.0-beach);if(path>0.01){Mat s=pick2(${LAYER.sand},p.xz,2.0);float dm=ifb(p.xz*0.42+7.0),df=ifb(p.xz*3.1+2.0);s.c*=mix(vec3(0.17,0.125,0.085),vec3(0.33,0.265,0.19),smoothstep(0.25,0.75,dm*0.6+df*0.4));s.n+=(vec2(ifb(p.xz*3.1+vec2(2.12,2.0)),ifb(p.xz*3.1+vec2(2.0,2.12)))-df)*2.4;{Mat g=pick2(${LAYER.pebble},p.xz,1.1),lf=pick2(${LAYER.litter},p.xz,1.2);float sc=smoothstep(0.50,0.72,ifb(p.xz*0.8+21.0));mixM(s,s.h,g,sc*0.45,0.9);mixM(s,s.h,lf,clamp(smoothstep(0.48,0.70,ifb(p.xz*0.55+4.0))*0.42+smoothstep(0.85,0.35,path)*0.55,0.0,1.0),1.2);}mixM(m,bh,s,smoothstep(0.15,0.75,path+(nf-0.5)*0.6),0.9);}
  float bed=smoothstep(0.25,0.8,mk.b+(nf-0.5)*0.4)*step(-0.8,h);if(bed>0.01){Mat s=pick2(${LAYER.pebble},p.xz,1.8);mixM(m,bh,s,bed*smoothstep(0.1,1.0,h),0.8);}
  // cliffs: rock on three axes, streaked with moss where water runs
  vec3 Nd=N;
  if(rock>0.004){
    vec3 w=pow(abs(N),vec3(4.0));w/=w.x+w.y+w.z;float s=5.2;Mat a=pick(${LAYER.rock},p.zy/s),b=pick(${LAYER.rock},p.xz/s),c=pick(${LAYER.rock},p.xy/s);Mat a2=pick(${LAYER.rock},p.zy/(s*4.3)),c2=pick(${LAYER.rock},p.xy/(s*4.3));
    Mat r=Mat(a.c*w.x+b.c*w.y+c.c*w.z,a.h*w.x+b.h*w.y+c.h*w.z,vec2(0.0),a.r*w.x+b.r*w.y+c.r*w.z,a.a*w.x+b.a*w.y+c.a*w.z);
    // a closer copy of the same rock fades in near the eye, so a cliff face holds up at arm's length
    float cl=smoothstep(16.0,3.0,dist);if(cl>0.01){float q=1.13;Mat d1=pick(${LAYER.rock},p.zy/q),d2=pick(${LAYER.rock},p.xz/q),d3=pick(${LAYER.rock},p.xy/q);float dh=d1.h*w.x+d2.h*w.y+d3.h*w.z;r.c*=mix(1.0,0.45+1.15*dh,cl);a.n+=d1.n*cl*0.8;b.n+=d2.n*cl*0.8;c.n+=d3.n*cl*0.8;}
    float band=in2(vec2(p.y*0.55+nf*1.5,3.0+nz*2.0));r.c*=mix(0.62,1.25,band)*(0.7+0.6*(a2.h*w.x+c2.h*w.z+0.5*w.y));r.c*=vec3(1.04,1.0,0.93);
    float mossy=(1.0-ash)*smoothstep(0.42,0.75,N.y*0.75+(ifb(p.xz*0.3+p.y*0.12)-0.5)*1.1+mk.r*0.25)*smoothstep(1.5,7.0,h+nf*3.0);
    float streak=smoothstep(0.52,0.74,in2(vec2((p.x+p.z)*0.9,p.y*0.07))+0.2*(nf-0.5))*smoothstep(3.0,9.0,h)*(1.0-ash);
    Mat ms=pick(${LAYER.moss},(w.y>0.5?p.xz:w.x>w.z?p.zy:p.xy)/2.4);r.c=mix(r.c,ms.c*0.85,clamp(mossy+streak*0.55,0.0,0.92));r.c*=mix(1.0,0.45,smoothstep(1.4,0.1,h)*(1.0-smoothstep(0.0,-3.0,h)*0.5));
    float t=smoothstep(0.25,0.75,rock+(r.h-0.45)*0.8*(1.0-abs(rock*2.0-1.0)));r.c=mix(r.c,dot(r.c,vec3(0.33))*mix(vec3(0.72,0.62,0.58),mix(vec3(0.95,0.42,0.25),vec3(1.5,1.15,0.35),smoothstep(0.62,0.80,nf)),smoothstep(0.42,0.75,ifb(p.xz*0.16+3.0)))*(0.55+0.6*r.h),ash);m.c=mix(m.c,r.c,t);m.r=mix(m.r,r.r,t);m.a=mix(m.a,r.a,t);m.n*=1.0-t;
    vec3 tn=vec3(0.0,a.n.y,a.n.x)*w.x+vec3(b.n.x,0.0,b.n.y)*w.y+vec3(c.n.x,c.n.y,0.0)*w.z+(vec3(0.0,a2.n.y,a2.n.x)*w.x+vec3(c2.n.x,c2.n.y,0.0)*w.z)*0.8;vec3 bp=p*0.34+vec3(nz*2.0);vec3 bg=vec3(in2(bp.yz)-in2(bp.yz+vec2(0.0,0.31)),in2(bp.xz)-in2(bp.xz+vec2(0.31,0.0)),in2(bp.xy)-in2(bp.xy+vec2(0.31,0.0)));Nd=normalize(N+(tn*1.25+bg*1.5)*t);
  }
  Nd=normalize(Nd+vec3(m.n.x,0.0,m.n.y)*0.85);
  // living reef colors on the coral heads
  if(h<-0.35){float cr=smoothstep(0.35,0.62,ifb(p.xz*0.35+2.0)+0.25*slope)*smoothstep(-0.35,-1.0,h)*(1.0-smoothstep(-9.0,-14.0,h))*smoothstep(-22.0,-34.0,shoreAt(p.xz).a);
    vec3 k=mix(vec3(0.30,0.20,0.12),vec3(0.42,0.33,0.16),in2(p.xz*1.7));k=mix(k,vec3(0.45,0.16,0.24),smoothstep(0.62,0.72,in2(p.xz*0.8+4.0)));k=mix(k,vec3(0.16,0.25,0.30),smoothstep(0.66,0.74,in2(p.xz*1.1+14.0)));m.c=mix(m.c,k*(0.6+0.8*in2(p.xz*6.0)),cr*0.85);m.a*=mix(1.0,0.7,cr);}
  float ro=m.r,film=0.0,ao=m.a*mk.a*mix(1.0,0.42,cv.r*(1.0-beach*0.6));
  // wet sand: dark where the last waves reached, glassy right after the sheet slides back
  vec4 sh=shoreAt(p.xz);
  if(h<1.2&&sh.r>-30.0&&sh.r<6.0){float f,am,lv=sheet(p.xz,f,am),top=-0.09+0.36*am,mx=0.26+0.06*nz;float wet=smoothstep(mx+0.16,mx-0.02,h+0.05*(nf-0.5));
    m.c*=mix(1.0,0.50,wet);ro=mix(ro,0.42,wet);film=smoothstep(top+0.02,top-0.05,h)*(f>0.30?1.0-smoothstep(0.30,0.98,f)*0.75:smoothstep(lv+0.02,lv-0.02,h));film=max(film,wet*0.25);ro=mix(ro,0.07,film);Nd=normalize(mix(Nd,N,film*0.93));}
  float damp=smoothstep(0.05,0.6,mk.b)*step(0.5,h);m.c*=mix(1.0,0.55,damp);ro=mix(ro,0.28,damp*0.8);
  float dith=ign(gl_FragCoord.xy),vis=dot(N,uSunDir)>-0.25?sunVis(p+N*clamp(dist*0.07,0.9,3.5)*smoothstep(0.75,0.45,N.y)*smoothstep(0.55,0.1,dot(N,uSunDir)),N,dith):0.0;gP=p;vis*=cloudShade(p)*smoothstep(-0.02,0.10,dot(N,uSunDir)+0.05);
  // underwater: sunlight loses red on the way down and gathers into caustics
  vec3 down=vec3(1.0);float wl=p.z>-20.0&&mk.b>0.4&&h>0.6?1e3:0.0;
  if(h<0.0){float q=-h;down=exp(-vec3(0.62,0.070,0.044)*q*1.15);vec3 sd=uSunDir;vec2 o=p.xz+sd.xz/max(sd.y,0.2)*q;vec3 ca=texture(uCaustic,o*0.155).rgb*0.65+texture(uCaustic,o.yx*0.093+0.4).rgb*0.5;ca*=2.0;float k=smoothstep(0.02,0.7,q)*exp(-q*0.10);vis*=mix(1.0,0.60,k);m.c*=mix(vec3(1.0),0.55+ca*1.75,k*vis);ro=0.95;}
  vec3 c=shade(m.c*down,Nd,V,ro,mix(0.035,0.02,film),ao,vis);
  o=vec4(min(haze(c,p),vec3(200.0)),1.0);
}`;
const DVS=`${CLIP(HALFN)}
${HGT}
out vec3 vP;void main(){float c;vec2 p=clipXZ(position,uGridAt,c);vP=vec3(p.x,groundH(p)-0.02,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;

export function createTerrain({maps,light,textures,caustic,levels=8,cell=0.25}){
  const geo=clipGrid(HALFN,levels,cell),at={value:new THREE.Vector2()};
  const U={...light.U,uGridAt:at,uHeight:{value:maps.height},uGrad:{value:maps.grad},uMask:{value:maps.mask},uCover:{value:maps.cover},uShoreT:{value:maps.shore},uCaustic:{value:caustic},tCol:{value:textures.color},tNor:{value:textures.normal}};
  const head=HEAD+'uniform vec2 uGridAt;\n';
  const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:head+VS,fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+FS,uniforms:U,defines:{...BODY_DEFS}});
  const dep=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:head+DVS,fragmentShader:HEAD+'layout(location=0) out vec4 o;in vec3 vP;'+HOLE_GLSL+'void main(){if(caveHole(vP))discard;o=vec4(1.0);}',uniforms:U,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,mat),shadow=new THREE.Mesh(geo,dep);mesh.frustumCulled=shadow.frustumCulled=false;
  return {mesh,shadow,at:at.value,geo,U};
}
