// Light shared by everything on the island: sun with cascaded shadows, sky light, reflections of the sky, drifting cloud shade and air haze.
import * as THREE from 'three';
import {PANO,SH_GLSL} from './sky.js';

export const CASCADES=[13,42,140,430];   // half width in meters of each shadow cascade
export const LAMPS=12;   // lanterns and the fire: xyz and brightness
export const createLight=(size)=>{
  const depth=new THREE.DepthTexture(size*2,size*2,THREE.UnsignedIntType);depth.compareFunction=THREE.LessEqualCompare;depth.minFilter=depth.magFilter=THREE.LinearFilter;
  const target=new THREE.WebGLRenderTarget(size*2,size*2,{depthTexture:depth,depthBuffer:true,format:THREE.RedFormat,type:THREE.UnsignedByteType});
  const cams=CASCADES.map(()=>new THREE.OrthographicCamera(-1,1,1,-1,0.1,900));
  const U={uSunDir:{value:new THREE.Vector3(0,1,0)},uSunCol:{value:new THREE.Vector3()},uSH:{value:Array.from({length:9},()=>new THREE.Vector3())},uShadow:{value:depth},uShM:{value:CASCADES.map(()=>new THREE.Matrix4())},
    uShK:{value:new THREE.Vector4()},uEnv:{value:null},uCamPos:{value:new THREE.Vector3()},uTime:{value:0},uFrame:{value:0},uShade:{value:1},uHazeCol:{value:new THREE.Vector3()},uHazeK:{value:1},uWindV:{value:new THREE.Vector3(1,0,0.35)},uLamp:{value:Array.from({length:LAMPS},()=>new THREE.Vector4(0,-99,0,0))},uLampK:{value:0},uNight:{value:0},
    uNoisePic:{value:noisePic()},uLampCol:{value:new THREE.Vector3(1.0,0.50,0.17)},uFogK:{value:new THREE.Vector4()},uFogCol:{value:new THREE.Vector3()}};   // fog: density, height, noise size, most it hides
  const bias=new THREE.Matrix4().set(0.5,0,0,0.5,0,0.5,0,0.5,0,0,0.5,0.5,0,0,0,1),v=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),fw=new THREE.Vector3();
  const L={U,target,cams,size};
  // fit cascade i in front of the camera, snapped to whole texels so edges do not crawl
  L.fit=(i,eye,look)=>{
    const r=CASCADES[i],c=cams[i],d=U.uSunDir.value;c.left=c.bottom=-r;c.right=c.top=r;c.near=1;c.far=i===3?1100:700;
    v.copy(eye).addScaledVector(look,r*(i===3?0.35:0.72));if(i<3)v.y=eye.y*0.6+v.y*0.4;
    fw.copy(d).negate();right.crossVectors(fw,up.set(0,1,0)).normalize();up.crossVectors(right,fw);
    const tx=2*r/size,a=Math.round(v.dot(right)/tx)*tx,b=Math.round(v.dot(up)/tx)*tx,e=v.dot(fw);
    v.set(0,0,0).addScaledVector(right,a).addScaledVector(up,b).addScaledVector(fw,e-(i===3?550:350));
    c.position.copy(v);c.up.set(0,1,0);c.lookAt(v.x+fw.x,v.y+fw.y,v.z+fw.z);c.updateMatrixWorld();c.updateProjectionMatrix();
    U.uShM.value[i].multiplyMatrices(bias,c.projectionMatrix).multiply(c.matrixWorldInverse);
  };
  L.dispose=()=>{target.dispose();depth.dispose();U.uNoisePic.value.dispose()};
  return L;
};
const IH=`
float ih(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`,IFB=`
float ifb(vec2 p){return in2(p)*0.5+in2(p*2.03+7.1)*0.27+in2(p*4.1+3.3)*0.15+in2(p*8.3+1.7)*0.08;}`;
export const NOISE=`${IH}
float in2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(ih(i),ih(i+vec2(1,0)),f.x),mix(ih(i+vec2(0,1)),ih(i+vec2(1,1)),f.x),f.y);}${IFB}`;
// The same noise read from a picture of its hashes (createLight's uNoisePic), one fetch for four: inlined by the hundred, the hashes kept Direct3D's
// compiler busy for minutes. It goes after NOISE, LIGHT and the shore and takes over in2 and ifb from there on: their weather and waves must stay
// hashed, to match everything else they fall on. (The picture repeats every 256 cells, and the card blends its texels in 256ths.)
export const NOISE_PIC=`
uniform highp sampler2D uNoisePic;
float in2p(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.0-2.0*f);return textureLod(uNoisePic,(i+f+0.5)/256.0,0.0).r;}
#define in2 in2p
#define ifb ifbp${IFB}
`;
// ih() above, at every whole point of the picture
const noisePic=()=>{
  const N=256,d=new Uint16Array(N*N),fract=v=>v-Math.floor(v),half=THREE.DataUtils.toHalfFloat;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let a=fract(x*0.1031),b=fract(y*0.1031);const k=a*(b+33.33)+b*(a+33.33)+a*(a+33.33);a+=k;b+=k;d[y*N+x]=half(fract((a+b)*a))}
  const t=new THREE.DataTexture(d,N,N,THREE.RedFormat,THREE.HalfFloatType);t.magFilter=t.minFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;
};
export const LIGHT=`
uniform vec3 uSunDir,uSunCol,uCamPos,uHazeCol,uWindV;uniform sampler2DShadow uShadow;uniform mat4 uShM[4];uniform sampler2D uEnv;uniform float uTime,uFrame,uShade,uHazeK,uLampK;uniform vec3 uLampCol,uFogCol;uniform vec4 uFogK;uniform vec4 uLamp[${LAMPS}];vec3 gP=vec3(0.0,1e4,0.0);
${SH_GLSL}
${PANO}
float ign(vec2 p){p+=5.588238*mod(uFrame,32.0);return fract(52.9829189*fract(0.06711056*p.x+0.00583715*p.y));}
float shTap(vec3 q,int c){vec2 o=vec2(c&1,c>>1)*0.5;return texture(uShadow,vec3(clamp(q.xy*0.5,0.0012,0.4988)+o,q.z));}
// sun visibility: 1 lit, 0 shaded
float sunVis(vec3 p,vec3 n,float dither){
  gP=p;  float s=1.0;const float R[4]=float[4](13.0,42.0,140.0,430.0);
  for(int c=0;c<4;c++){
    vec3 q=(uShM[c]*vec4(p+n*R[c]*0.0022*(1.0-0.6*max(dot(n,uSunDir),0.0)),1.0)).xyz;vec2 e=abs(q.xy-0.5);float m=max(e.x,e.y);
    if(m<0.485-0.03*dither&&q.z<0.999){   // (what lies past the map's far end is not in shadow: seen from high up, that end can be in the picture)
      float w=(c==0?0.030:c==1?0.055:c==2?0.16:0.5)/(2.0*R[c]),a0=dither*6.2831853,v=0.0;float b=c==0?0.00012:c==1?0.0002:0.00045;
      for(int i=0;i<SHTAPS;i++){float r=sqrt((float(i)+0.5)/float(SHTAPS)),a=float(i)*2.399963+a0;v+=shTap(vec3(q.xy+vec2(cos(a),sin(a))*r*w,q.z-b),c);}
      s=v/float(SHTAPS);break;}
  }
  return s;
}
float cloudShade(vec3 p){vec2 q=(p.xz+uSunDir.xz/max(uSunDir.y,0.15)*p.y*-1.0)/210.0-uTime*vec2(0.100,-0.056);float n=in2(q)*0.6+in2(q*2.1+5.0)*0.28+in2(q*4.7+1.0)*0.12;return mix(1.0,smoothstep(0.66,0.46,n),uShade*0.62);}
vec3 envAt(vec3 d,float rough){vec3 e=d;e.y=abs(e.y)*0.98+0.01;return textureLod(uEnv,panoUV(normalize(e)),rough*6.0).rgb;}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.0)+1.0;return a2/(3.14159265*d*d);}
// warm lamplight gathered at the last shaded point; wrap softens it for leaves and cloth
vec3 lamps(vec3 n,vec3 v,float ro,float wrap,out float sp){
  vec3 s=vec3(0.0);sp=0.0;if(uLampK<0.001)return s;
  for(int i=0;i<${LAMPS};i++){vec3 l=uLamp[i].xyz-gP;float d2=dot(l,l);if(d2>650.0)continue;float k=uLamp[i].w/(d2+0.05)*smoothstep(650.0,200.0,d2);l*=inversesqrt(d2);float nl=max((dot(n,l)+wrap)/(1.0+wrap),0.0);s+=k*nl;sp+=k*nl*min(ggx(max(dot(n,normalize(l+v)),0.0),max(ro*ro,0.03)),12.0)*0.06;}
  return s*uLampCol*uLampK;}
// opaque surface: albedo, normal, view, roughness, f0, ambient occlusion, sun visibility
vec3 shade(vec3 al,vec3 n,vec3 v,float ro,float f0,float ao,float vis){
  float nl=max(dot(n,uSunDir),0.0),nv=max(dot(n,v),0.02);vec3 h=normalize(uSunDir+v);float nh=max(dot(n,h),0.0),vh=max(dot(v,h),0.0);
  float a=max(ro*ro,0.02),k=a*0.5+0.02,F=f0+(1.0-f0)*pow(1.0-vh,5.0),sp=min(ggx(nh,a)*F*0.25/((nl*(1.0-k)+k)*(nv*(1.0-k)+k)),30.0)*3.14159265;
  vec3 c=al*(uSunCol*nl*vis+skyLight(n)*ao)+uSunCol*vis*nl*sp;
  float Fr=f0+(max(1.0-ro,f0)-f0)*pow(1.0-nv,5.0);vec3 r=reflect(-v,n);
  ao*=ao;float so=clamp(pow(nv+ao,exp2(-16.0*a-1.0))-1.0+ao,0.0,1.0);
  float ls;c+=al*lamps(n,v,ro,0.0,ls);c+=uLampCol*uLampK*ls*(f0*8.0+0.4);
  return c+mix(envAt(r,ro),skyLight(r),ro*ro)*Fr*so*smoothstep(-0.5,0.15,r.y);
}
// leaves: light comes through from behind, and the waxy top catches the sky
vec3 shadeLeaf(vec3 al,vec3 tr,vec3 n,vec3 v,float ro,float ao,float vis){
  float d=dot(n,uSunDir),nv=max(abs(dot(n,v)),0.05);vec3 c=al*(uSunCol*max(d,0.0)*vis+skyLight(n)*ao);
  float back=max(-d,0.0)*0.75+0.25*max(0.0,0.35-abs(d)),glow=pow(max(dot(-v,uSunDir),0.0),5.0);
  c+=tr*uSunCol*vis*(back*0.85+glow*0.55)+tr*skyLight(-n)*ao*0.38;
  vec3 h=normalize(uSunDir+v);float a=ro*ro,F=0.04+0.96*pow(1.0-max(dot(v,h),0.0),5.0);
  c+=uSunCol*vis*max(d,0.0)*min(ggx(max(dot(n,h),0.0),a)*F*0.8,4.0);
  float Fr=0.04+(1.0-ro)*0.5*pow(1.0-nv,5.0);vec3 r=reflect(-v,n);c+=skyLight(r)*Fr*ao*smoothstep(-0.4,0.3,r.y);float ls;c+=(al+tr*0.35)*lamps(n,v,ro,0.5,ls);return c;
}
// humid sea air between the eye and a point
vec3 haze(vec3 c,vec3 p){
  vec3 d=p-uCamPos;float L=length(d);d/=L;float h0=uCamPos.y,h1=p.y,H=190.0,den=exp(-(h0+h1)*0.5/H);
  vec3 od=vec3(0.00026,0.00036,0.00058)*L*den*uHazeK;vec3 T=exp(-od);vec3 e=d;e.y=abs(e.y)*0.25+0.035;
  vec3 in_=textureLod(uEnv,panoUV(normalize(e)),4.5).rgb;in_=min(in_,vec3(3.0));
  vec3 r=c*T+in_*(1.0-T)*0.86;
  if(uFogK.x>0.0){   // low mist in banks that drift
    float a=max(h0,0.0)/uFogK.y,b=max(h1,0.0)/uFogK.y,q=b-a,m=abs(q)<0.01?exp(-a):(exp(-a)-exp(-b))/q;
    vec2 w=mix(uCamPos,p,min(1.0,140.0/max(L,1.0))).xz*uFogK.z+uTime*vec2(0.021,-0.012);float n=in2(w)*0.65+in2(w*2.7-uTime*0.03)*0.35;
    float o=min(uFogK.w,1.0-exp(-uFogK.x*L*m*(0.25+1.5*n*n)));r=mix(r,uFogCol,o);}
  return r;
}`;
export const BODY_DEFS={SHTAPS:12};
