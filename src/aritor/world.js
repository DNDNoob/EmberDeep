// Puts Aritor's land, lake and sky together and draws them, built from the island's pieces (docs/aritor.md, docs/island.md): createAritor() prepares
// everything step by step, setSky/goSky turn the dial, render() draws one frame. Houses, places, life and plants add their meshes to W.scene.
import * as THREE from 'three';
import {HEAD,livePasses,rt,clipGrid} from '../island/gpu.js';
import {createSky} from '../island/sky.js';
import {createLight,LIGHT,NOISE,BODY_DEFS,LAMPS} from '../island/light.js';
import {createTextures,createCaustics} from '../island/textures.js';
import {createOcean} from '../island/ocean.js';
import {createPost} from '../island/post.js';
import {QUALITY,PALETTE,WORLD} from './config.js';
import {SUN_HALF,drawnSizes,skyAtTime} from './hours.js';
import {cullGrid,waterIn} from './clipcull.js';
import {createGround,planMapSteps,MAP_CENTER} from './ground.js';
import {createCountryGround,cityIn,lakeIn} from './country/ground.js';
import {LAND_BOX,LAND_UV} from './country/glsl.js';
import {clamp,smoothstep,mix as lerp,TAU} from '../lib/math.js';
import {valueNoise2} from '../lib/rng.js';

export const CAMERA={near:0.12,far:21000,fov:72};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),V3=a=>new THREE.Vector3(...a);
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0}return r};

// ---- what Ari's sky adds to the painted air: laid into the light and the reflections too
const DRESS=`uniform vec3 uVeil,uDim,uBand,uSunAt;uniform float uStreak,uHorizon,uGreen;
float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float rfb(vec2 p){return rn(p)*0.52+rn(p*2.03+7.1)*0.27+rn(p*4.1+3.3)*0.14+rn(p*8.3+1.7)*0.07;}
vec3 dress(vec3 d,vec3 c,float clear){
  vec2 s=normalize(uSunAt.xz+1e-5),f=normalize(d.xz+1e-5);float toward=dot(f,s)*0.5+0.5,y=d.y;
  if(uStreak>0.001){
    // long ribbons of high cloud lit from below by the low sun: gold by the water, then red, then rose against the blue
    vec2 q=d.xz/(y+0.11);float along=dot(q,vec2(-s.y,s.x)),across=dot(q,s);vec2 w=vec2(rfb(q*0.45),rfb(q*0.45+9.0));
    float a=rfb(vec2(along*0.22,across*1.25)+w*1.6),b=rfb(vec2(along*0.55+4.0,across*3.4)+w*2.2);
    float rib=smoothstep(0.44,0.74,a*0.72+b*0.42-0.06)*smoothstep(0.012,0.07,y)*(1.0-smoothstep(0.28,0.62,y));
    float t=smoothstep(0.02,0.34,y+(b-0.5)*0.1);vec3 gold=vec3(1.55,0.52,0.075),red=vec3(0.80,0.085,0.035),rose=vec3(0.42,0.105,0.17);
    vec3 k=t<0.45?mix(gold,red,smoothstep(0.0,0.45,t)):mix(red,rose,smoothstep(0.45,1.0,t));k*=0.28+0.9*pow(toward,2.0);
    c=mix(c,k*(0.7+0.6*b),rib*uStreak*(0.35+0.65*toward));
    // and the glow the sun itself hangs in
    float m=max(dot(d,uSunAt),0.0);c+=vec3(1.0,0.22,0.035)*uStreak*(pow(m,60.0)*0.22+pow(m,700.0)*0.25)*(0.25+0.75*clear);
    c+=vec3(0.55,0.12,0.03)*uStreak*exp(-y*13.0)*pow(toward,3.0)*0.3;
  }
  c=c*uDim+uVeil*(1.25-0.5*y);
  // the green haze over the lake by day, which everything far off fades into
  c*=mix(vec3(1.0),vec3(0.90,1.05,0.94),uGreen*exp(-max(y,0.0)*16.0));
  // the warm band round the horizon in the dark hour, and Kalon's red afterglow
  c+=uBand*exp(-y*uHorizon)*(uStreak>0.001?1.0:0.55+0.45*toward);
  return c;
}`;
// ---- the other bodies, drawn on the view only: 0 Kalon, 1 Tomah, 2 Tega, 3 Vando
const OVER=`uniform vec3 uBody[4],uLitDir[4],uKalonAt;uniform vec4 uDisc;uniform float uKGlow,uEcl,uDayAir,uLowSun,uTwi,uSunR;
float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);float n=dot(i,vec3(1.0,57.0,113.0));vec4 a=fract(sin(n+vec4(0.0,1.0,57.0,58.0))*43758.5453),b=fract(sin(n+113.0+vec4(0.0,1.0,57.0,58.0))*43758.5453);
  return mix(mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y),mix(mix(b.x,b.y,f.x),mix(b.z,b.w,f.x),f.y),f.z);}
float bfb(vec3 p){return bn(p)*0.55+bn(p*2.1+3.0)*0.29+bn(p*4.3+9.0)*0.16;}
// the disk of a body: coverage, and the point of the sphere seen
float disk(vec3 d,vec3 at,float R,float px,out vec3 n,out vec2 q){
  vec3 right=normalize(cross(at,abs(at.y)>0.99?vec3(1,0,0):vec3(0,1,0))),up=cross(right,at);vec3 o=d-at;q=vec2(dot(o,right),dot(o,up))/R;float r=length(q),z=sqrt(max(1.0-r*r,0.0));
  n=right*q.x+up*q.y-at*z;return dot(d,at)<0.0?0.0:smoothstep(1.0+px/R,1.0-px/R,r);}
vec3 over(vec3 d,vec3 c,float clear){
  float px=length(fwidth(d))*0.75,land=smoothstep(-0.004,0.006,d.y);vec3 n;vec2 q;
  // the low sun: a great red disk, deeper toward its foot, barred by thin cloud
  if(uLowSun>0.001){float R=uSunR,r=length(d-uSun)/R;float bar=smoothstep(0.55,0.8,bn(vec3(d.y*260.0,d.x*14.0,d.z*14.0)))*smoothstep(0.2,-0.9,(d.y-uSun.y)/R);
    float m=smoothstep(1.0+px/R,1.0-px/R,r)*land;vec3 k=mix(vec3(0.42,0.004,0.002),vec3(1.15,0.065,0.006),smoothstep(-1.0,0.9,(d.y-uSun.y)/R))*(1.0-0.3*r*r);
    c=mix(c,mix(k,vec3(0.45,0.035,0.02),bar),m*uLowSun*(0.85+0.15*clear));c+=vec3(0.9,0.09,0.01)*exp(-max(r-1.0,0.0)*2.2)*(1.0-m)*uLowSun*0.45*land;}
  // by day the air in front of a body adds its own light to it
  vec3 air=min(c,vec3(0.7))*uDayAir;
  // Vando: a blue point
  {float r=length(d-uBody[3]);float R=max(uDisc.w,px*1.1);c+=vec3(0.45,0.68,1.0)*(smoothstep(R*1.3,0.0,r)*2.4+exp(-r/(R*3.5))*0.14)*clear*land*(1.0-uDayAir);}
  // Tega: a small blue world inside its thin ring
  {float R=max(uDisc.z,px*1.5),m=disk(d,uBody[2],R,px,n,q);vec2 e=vec2(q.x*0.94+q.y*0.34,(q.y*0.94-q.x*0.34)*3.4);float ring=exp(-pow((length(e)-2.0)*R/max(px,R*0.14),2.0))*step(0.0,dot(d,uBody[2]));
    float lit=0.12+max(dot(n,uLitDir[2]),0.0);vec3 k=mix(vec3(0.07,0.20,0.62),vec3(0.28,0.55,0.9),bfb(vec3(n.x*2.0,n.y*9.0,n.z*2.0)))*lit*1.5;
    c=mix(c,k+air,m*clear*land);if(ring>0.01&&!(m>0.5&&q.y>0.0))c+=vec3(0.30,0.42,0.62)*ring*0.7*clear*land*(1.0-uDayAir*0.6);}
  // Tomah: dark purple, cratered, with the Eye, in a soft halo
  {float R=max(uDisc.y,px*1.5),m=disk(d,uBody[1],R,px,n,q);float r=length(d-uBody[1])/R;
    c+=vec3(0.20,0.065,0.42)*(exp(-max(r-1.0,0.0)*1.6)*0.22+exp(-r*0.28)*0.05)*(1.0-m)*(0.3+0.7*max(dot(-uBody[1],uLitDir[1]),0.0))*clear*land*(1.0-uDayAir*0.85);
    if(m>0.0){float lit=smoothstep(-0.08,0.25,dot(n,uLitDir[1]));float t=bfb(n*3.1),cr=smoothstep(0.62,0.70,bn(n*6.5+2.0))-smoothstep(0.55,0.62,bn(n*6.5+2.0))*0.6;
      vec3 k=mix(vec3(0.085,0.030,0.160),vec3(0.230,0.095,0.350),t)*(1.0+cr*0.5);
      // the Eye: a great dark crater with a bright rim and a peak at its middle
      float e=length(q-vec2(-0.26,0.20));k=mix(k,vec3(0.030,0.008,0.065),smoothstep(0.34,0.28,e));k+=vec3(0.30,0.16,0.42)*exp(-pow((e-0.35)/0.05,2.0))+vec3(0.32,0.18,0.45)*exp(-e*e/0.004);
      k*=(0.12+lit*2.6)*(0.55+0.45*sqrt(max(1.0-dot(q,q),0.0)));c=mix(c,k+air,m*max(clear,0.6*uTwi)*land);c+=vec3(0.30,0.11,0.60)*uTwi*exp(-max(r-1.0,0.0)*0.9)*0.3*(1.0-m)*land;}}
  // Kalon: a ruby world with dark seas, burning dully of itself; in the dark hour it stands before the sun, the wider of the two
  {float R=max(uDisc.x,px*1.5),r=length(d-uKalonAt)/R,m=disk(d,uKalonAt,R,px,n,q);float e2=uEcl*uEcl*uEcl*uEcl;
    c+=vec3(0.50,0.030,0.012)*uKGlow*(exp(-max(r-1.0,0.0)*1.9)*0.22+exp(-r*0.3)*0.04)*(1.0-m)*clear*land*(1.0-uDayAir*0.7)*(1.0-0.8*e2);
    if(m>0.0){float lit=smoothstep(-0.06,0.3,dot(n,uLitDir[0]));float t=bfb(n*2.4+1.0),f=bfb(n*7.0);
      vec3 k=mix(vec3(0.12,0.004,0.004),vec3(0.62,0.045,0.022),smoothstep(0.32,0.68,t))*(0.7+0.6*f);
      float limb=0.45+0.55*sqrt(max(1.0-dot(q,q),0.0));vec3 body=k*(lit*2.4+0.22)*limb+k*uKGlow*(0.45+1.6*smoothstep(0.6,0.75,f))*0.7;
      // its night side turned this way: a dark ember, the dull red of its own burning just to be seen
      vec3 ember=vec3(0.005,0.0010,0.0013)+k*(0.035+0.30*smoothstep(0.55,0.82,f)*uKGlow)*limb;
      c=mix(c,mix(body+air,ember,e2),m*max(clear,uEcl)*land);}
    if(e2>0.001){vec3 right=normalize(cross(uKalonAt,abs(uKalonAt.y)>0.99?vec3(1,0,0):vec3(0,1,0))),up=cross(right,uKalonAt);
      // the sun behind stands off center
      vec3 og=d-uSun,off=uSun-uKalonAt;vec2 p=vec2(dot(og,right),dot(og,up))/uSunR,g=vec2(dot(off,right),dot(off,up));g/=max(length(g),1e-6);
      vec3 ok=d-uKalonAt;vec2 h=vec2(dot(ok,right),dot(ok,up));h/=max(length(h),1e-6);
      float near=dot(h,g)*0.5+0.5,a=atan(h.y,h.x),front=step(0.0,dot(d,uKalonAt));
      // a thin uneven ring of sunlight bent through Kalon's air, brightest where Gado is nearest behind it
      float ring=exp(-pow((r-1.012)/max(0.024,px/R),2.0)),un=0.25+1.5*bn(vec3(cos(a)*3.0,sin(a)*3.0,2.0));
      c+=(vec3(2.6,0.21,0.045)*ring*(0.06+0.94*near*near*near*near)*un+vec3(0.5,0.04,0.015)*exp(-max(r-1.0,0.0)*14.0)*near*(1.0-m))*e2*front*land*(0.35+0.65*clear);
      // and Gado's pale corona streaming out from behind, about Gado and not about Kalon
      float gr=length(p),ga=atan(p.y,p.x);vec2 u=vec2(cos(ga),sin(ga));
      float s1=bn(vec3(u*2.3,5.0)),s2=bn(vec3(u*6.0,9.0+gr*0.12)),s3=bn(vec3(u*17.0,3.0+gr*0.2));
      float o=max(gr-1.3,0.0),cor=exp(-o/(0.5+3.6*s1*s1*s1+0.9*s2*s2))*(0.12+1.1*s2*s2+0.55*s3*s2)+exp(-o*2.2)*0.55;
      c+=mix(vec3(0.95,0.80,0.74),vec3(0.62,0.60,0.74),smoothstep(1.5,6.0,gr))*cor*0.42*(1.0-m)*e2*front*land*(0.3+0.7*clear);}}
  return c;
}`;

// ---- everything about a moment that can melt into another
const NIGHT_KEY=[0.62,0.46,1.0],KALON_KEY=[1.0,0.27,0.18];
// which way from Kalon's middle Gado stands behind it (a fixed lean where the two are dead in line)
function offCenter(sun,kalon){const s=sun.clone().addScaledVector(kalon,-sun.dot(kalon));if(s.length()<3e-4)s.set(0.8,-0.6,0.2).addScaledVector(kalon,-kalon.dot(V(0.8,-0.6,0.2)));return s.normalize()}
// where Gado is drawn: far from Kalon where it is; near it, as much farther from Kalon's middle as both are drawn larger than life, so the
// drawn disks cover one another when the true ones do. In the total dark it stays a little off center.
function gadoSeen(sun,kalon,size,S){
  const off=sun.clone().addScaledVector(kalon,-sun.dot(kalon)),sep=Math.acos(clamp(sun.dot(kalon),-1,1)),reach=(S.sun.diamDeg+S.bodies.kalon.diamDeg)*Math.PI/360;
  const near=1-smoothstep(reach,reach*3,sep);if(near<=0)return sun.clone();
  const side=offCenter(sun,kalon);let l=off.length()*lerp(1,size.enlarge,near);
  l=Math.max(l,0.36*size.gado*smoothstep(0.9,1,S.eclipse));
  return kalon.clone().addScaledVector(side,l).normalize();
}
function lookOf(S){
  const e=S.sun.el*Math.PI/180,a=S.sun.az*Math.PI/180,sun=V(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  const size=drawnSizes(S),B=S.bodies,ecl=S.eclipse,day=smoothstep(-5,-1.5,S.sun.el),low=day*(1-smoothstep(4,24,S.sun.el)),dusk=S.dusk,night=S.night,glow=S.kalonGlow,winter=S.winterK;
  // ek: how far the dark hour has taken over the air; nk: the night
  const ek=smoothstep(0,0.35,ecl),nk=smoothstep(0.3,0.75,night),dim=nk*(1-day);
  const up=b=>smoothstep(-0.05,0.18,b.dir[1]),tom=up(B.tomah)*(0.35+0.65*B.tomah.lit),kal=up(B.kalon)*(0.25+0.45*B.kalon.lit+0.3*glow)*0.8,red=smoothstep(-0.08,0.08,kal-tom);
  const moon=V3(B.tomah.dir).lerp(V3(B.kalon.dir),red).normalize();if(moon.y<0.12){moon.y=0.12;moon.normalize()}
  const two=(x,y,k)=>V(...x).lerp(V(...y),k);
  const L={el:S.sun.el,sun,moon,moonE:(1-day)*0.075*Math.max(0.35,lerp(tom,kal,red)),tint:two(NIGHT_KEY,KALON_KEY,red),day,
    night,lamp:S.lamp*(1-0.25*S.shade),glowK:S.lamp*(1-0.3*S.shade)*(1+1.2*ecl*ecl*ecl),   // faddras burns brighter in the dark hour
    shade:S.shade,tide:S.tide,mist:S.mist,gush:S.gush,cover:(0.22+0.55*S.clouds)*S.coverK,
    streak:S.streak,
    veil:V(0.0032,0.0019,0.0064).multiplyScalar(night*(1-0.5*ecl)),
    dim:V(1,1,1).lerp(V(0.050,0.018,0.052),ecl),
    band:V(0.014,0.0016,0.001).multiplyScalar(night*glow+dusk).lerp(V(0.13,0.022,0.012).multiplyScalar(ecl*ecl),ek),horizon:lerp(13,9,ek),
    // the second moon fills the shade from the other side
    extra:two(KALON_KEY,NIGHT_KEY,red).multiplyScalar(night*(1-ecl)*0.012*(0.4+lerp(kal,tom,red))),
    kalon:V3(B.kalon.dir),tomah:V3(B.tomah.dir),tega:V3(B.tega.dir),vando:V3(B.vando.dir),
    litK:V3(B.kalon.litDir),litT:V3(B.tomah.litDir),litG:V3(B.tega.litDir),
    // drawn larger than life where life would be a speck; Gado and Kalon by one and the same measure (hours.js)
    disc:new THREE.Vector4(size.kalon,B.tomah.diamDeg*(2.6+6*dusk)*Math.PI/360,0.22*Math.PI/360,0.06*Math.PI/360),sunR:size.gado,side:offCenter(sun,V3(B.kalon.dir)),gado:gadoSeen(sun,V3(B.kalon.dir),size,S),
    kglow:glow,ecl,dayAir:lerp(0.2*dusk,smoothstep(-3,12,S.sun.el)*(1-ecl)*0.75,day),
    // the sun's color on the disk, and on the ground
    diskK:smoothstep(3,22,S.sun.el),lowSun:day*(1-smoothstep(3,12,S.sun.el))*(1-ecl),soft:0.55*low,fill:V(0.22,0.21,0.34).multiplyScalar(low*(1-ecl)),keyK:(1+1.1*low)*(1-0.86*ecl),keyTint:V(1,1-0.05*low,1-0.1*low).lerp(V(0.85,0.36,0.46),ecl),
    green:day*(1-ek)*(1-0.6*low),
    twilight:V(0.022,0.017,0.045).multiplyScalar(dim*(1-dusk)).addScaledVector(V(0.075,0.05,0.13),dusk),
    twi:dusk,
    haze:lerp(lerp(0.07,lerp(0.42,0.5,winter),day*(1-dusk)),0.3,ek),
    expHi:lerp(lerp(4.2,4.8,dusk),lerp(lerp(13,1.35,ek),2.3,low),day),
    cool:V(0.975,1.0,1.035).lerp(V(0.955,0.99,1.06),winter).lerp(V(0.97,0.93,1.13),dim),
    warm:V(1.035,1.0,0.955).lerp(V(1.015,1.0,0.985),winter).lerp(V(1.05,0.975,0.99),nk).lerp(V(1.08,0.99,0.91),day*smoothstep(0.35,0.65,low)),
    sat:1.4-0.12*ecl,
    // ground mist takes the color of the hour, or it lies across the dark sky as a pale stripe
    fogCol:V(0.145,0.171,0.225).lerp(V(0.030,0.012,0.030),ek).lerp(V(0.045,0.030,0.070),dusk).lerp(V(0.016,0.016,0.040),smoothstep(0.7,0.92,night)),
  };
  return L;
}
const DIRS=new Set(['sun','moon','kalon','tomah','tega','vando','litK','litT','litG','side','gado']);
const blend=(a,b,k,o)=>{for(const key in a){const x=a[key],y=b[key];
    if(typeof x==='number')o[key]=x+(y-x)*k;else{(o[key]??=x.clone()).copy(x).lerp(y,k);if(DIRS.has(key)){if(o[key].lengthSq()<1e-6)o[key].y=1;o[key].normalize()}}}
  return o};

// ---- the far shore: the mainland round the lake
const BVS=`uniform vec3 uCamPos;in vec3 color;in float aFar;out vec3 vP,vN,vC;out float vF;
void main(){vP=position;vN=normal;vC=color;vF=aFar;vec3 p=position;float d=length(p.xz-uCamPos.xz);p.y-=d*d/12742000.0;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
const BFS=`${NOISE}${LIGHT}
uniform float uNight;
in vec3 vP,vN,vC;in float vF;
void main(){vec3 n=normalize(vN);float a=ifb(vP.xz*0.021),b=ifb(vP.xz*0.004+5.0);
  // canopy and field edges, standing in for what is too far to model
  vec3 al=vC*(0.55+0.9*a)*(0.8+0.4*b);n=normalize(n+vec3(in2(vP.xz*0.06)-0.5,0.0,in2(vP.xz*0.06+9.0)-0.5)*0.9);
  vec3 c=al*(uSunCol*max(dot(n,uSunDir),0.0)+skyLight(n));c=haze(c,vP);
  // the green haze that far lands are lost in
  float l=dot(c,vec3(0.3,0.55,0.15));c=mix(c,l*vec3(0.78,1.12,0.92),vF*0.6);
  c*=mix(1.0,0.35,uNight*vF);   // far lands are dark shapes against the evening
  o=vec4(c,1.0);}`;
const fbm=(x,z,s)=>valueNoise2(x,z,s)*0.55+valueNoise2(x*2.1,z*2.1,s+1)*0.29+valueNoise2(x*4.3,z*4.3,s+2)*0.16;
function backdrop(){
  const pos=[],col=[],far=[],idx=[];
  const vert=(x,y,z,c,f)=>{pos.push(x,y,z);col.push(...c);far.push(f);return pos.length/3-1};
  const grid=(nu,nv,at)=>{const base=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const [x,y,z,c,f]=at(i/nu,j/nv);base.push([vert(x,y,z,c,f),y])}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=base[j*(nu+1)+i],b=base[j*(nu+1)+i+1],c=base[(j+1)*(nu+1)+i],d=base[(j+1)*(nu+1)+i+1];if(Math.max(a[1],b[1],c[1],d[1])<-3)continue;idx.push(a[0],c[0],b[0],b[0],c[0],d[0])}};
  const wood=[0.028,0.065,0.02];
  // the mainland: a long low shore all round the north, east and south
  const C=[MAP_CENTER[0],MAP_CENTER[1]];
  // (it begins well east of Setil's own north coast)
  grid(380,7,(t,v)=>{const u=0.11+t*0.89,a=(-0.33+u*1.1)*TAU/2,side=smoothstep(0,0.07,t)*smoothstep(1,0.94,t),r0=9400+(fbm(u*14,0,61)-0.5)*2600,r=r0+v*4200;
    const x=C[0]+Math.sin(a)*r,z=C[1]-Math.cos(a)*r;const crest=(30+Math.pow(fbm(u*30,v*2.5,71),2)*520+fbm(u*120,v*9,83)*60)*side;
    const h=v===0?-6:v>0.99?-6:crest*Math.sin(Math.PI*Math.min(1,v*0.92+0.05));return [x,h,z,wood,1]});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(col),3));g.setAttribute('aFar',new THREE.BufferAttribute(new Float32Array(far),1));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

// the lake: a short fetch, so small waves, and fresh blue-green water
const LAKE={map:MAP_CENTER,block:LAND_BOX,blockUV:LAND_UV,wind:[4.3,3.5,2.5],amp:[0.0036,0.0040,0.0048],dir:[0.34,0.94],chop:1.0,surf:0.6,absorb:[0.50,0.095,0.085],shallow:[0.005,0.100,0.098],deep:[0.004,0.042,0.058]};

export async function createAritor({renderer,quality='high',plan,progress=()=>{},pause=()=>new Promise(r=>setTimeout(r)),slice=()=>24,overrides={}}){
  const Q={...QUALITY[quality],...overrides},W={Q,time:0,frame:0,plan};
  let last=performance.now();const breathe=async(p,label)=>{if(performance.now()-last>slice()){progress(p,label);await pause();last=performance.now()}};
  // the renderer belongs to the game: borrow it between begin() and end(), and hand it back as it was
  const was={on:false,color:new THREE.Color()};
  const begin=()=>{if(was.on)return;was.on=true;was.auto=renderer.autoClear;was.tone=renderer.toneMapping;was.alpha=renderer.getClearAlpha();renderer.getClearColor(was.color);was.target=renderer.getRenderTarget();renderer.autoClear=false;renderer.toneMapping=THREE.NoToneMapping},
    end=()=>{if(!was.on)return;was.on=false;renderer.autoClear=was.auto;renderer.toneMapping=was.tone;renderer.setClearColor(was.color,was.alpha);renderer.setRenderTarget(was.target)};
  const ease=async(p,label)=>{end();await breathe(p,label);begin()};
  // full-screen shaders compiled in the background, aimed at a picture as the passes are (see docs/island.md)
  const compile=async()=>{if(!renderer.compileAsync)return;const c=new THREE.OrthographicCamera(),L=[],into=rt(4,4);renderer.setRenderTarget(into);for(const p of livePasses()){if(p.warm)continue;p.warm=true;L.push(renderer.compileAsync(p.scene,c).catch(()=>{}))}end();await Promise.all(L);into.dispose();begin()};
  let maps=null;{const it=planMapSteps(plan);for(;;){const r=it.next();if(r.done){maps=r.value;break}await breathe(0.3,'city')}}
  W.maps=maps;
  begin();
  const light=W.light=createLight(Q.shadow),U=light.U;U.uGlowK={value:0};
  // shadow layers, so that heavy things cast from a lighter stand-in farther out. By map, nearest first: 2 the first only, 1 all but the first,
  // 3 the first two, 4 the last two (houses.js, places.js, life.js)
  [[2,3],[1,3],[1,4],[1,4]].forEach((L,i)=>L.forEach(n=>light.cams[i].layers.enable(n)));
  const skyU={uVeil:{value:V()},uDim:{value:V(1,1,1)},uBand:{value:V()},uSunAt:{value:V(-1,0,0)},uStreak:{value:0},uHorizon:{value:13},uGreen:{value:0}};
  const bodyU={uBody:{value:[V(),V(),V(),V()]},uKalonAt:{value:V(0,1,0)},uLitDir:{value:[V(),V(),V(),V()]},uDisc:{value:new THREE.Vector4()},uKGlow:{value:0},uEcl:{value:0},uDayAir:{value:0},uLowSun:{value:0},uTwi:{value:0},uSunR:{value:SUN_HALF}};
  const sky=W.sky=createSky(renderer,{width:Q.pano[0],height:Q.pano[1],steps:Q.steps,noise:Q.noise,seed:11,sunSize:SUN_HALF,dress:{glsl:DRESS,uniforms:skyU},over:{glsl:OVER,uniforms:bodyU}});
  const tex=W.tex=createTextures(renderer,Q.tex);await compile();
  for(let i=0;i<tex.count;i++){tex.bake(i);await ease(0.32+0.1*i/tex.count,'ground')}
  for(let z=0;z<sky.noiseSlices;z++){sky.bakeNoise(z);if((z&3)===3)await ease(0.42+0.06*z/sky.noiseSlices,'sky')}
  const caus=createCaustics(renderer,512);
  const scene=W.scene=new THREE.Scene(),shadowScene=W.shadowScene=new THREE.Scene(),wet=W.wet=new THREE.Scene();
  const ocean=W.ocean=createOcean(renderer,{light,maps,n:Q.fft,ssr:Q.ssr,levels:11,cell:0.25,lake:LAKE});ocean.U.uNight={value:0};await ease(0.5,'lake');wet.add(ocean.mesh);
  const ground=W.ground=createGround({half:{low:72,medium:88,high:112}[quality]||112,P:plan,light,textures:tex,caustic:caus.texture,levels:Q.levels,maps,water:ocean.U});scene.add(ground.mesh);shadowScene.add(ground.shadow);
  // the country beyond the city's square, on a grid of its own (country/ground.js)
  let country=null;{const it=createCountryGround({P:plan,light,textures:tex,levels:10,half:{low:56,medium:72,high:72}[quality]||72,water:ocean.U});for(;;){const r=it.next();if(r.done){country=r.value;break}await ease(0.58,'lake')}}W.country=country;scene.add(country.mesh);
  const bg=backdrop(),bm=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+BVS,fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+BFS,uniforms:U,defines:{...BODY_DEFS},side:THREE.DoubleSide});
  const back=W.backdrop=new THREE.Mesh(bg,bm);back.frustumCulled=false;scene.add(back);await ease(0.6,'lake');
    // the two clip grids, coarser on lesser machines, in wedges that are culled (clipcull.js). The island's ocean and our land both ship at
  // their High size
  let top=8;for(let i=0;i<plan.height.length;i+=7)top=Math.max(top,plan.height[i]);
  const lake=cullGrid(ocean.mesh,{y0:-10,y1:4,was:88,half:{low:48,medium:64}[quality]||88,cell:0.25,levels:11,wet:lakeIn(plan,waterIn(plan.height))});
  const land=cullGrid(ground.mesh,{y0:-32,y1:top+8,was:{low:72,medium:88,high:112}[quality]||112,half:{low:56,medium:72,high:72}[quality],cell:0.5,levels:10,wet:cityIn,force:true});
  let peak=top;{const h=plan.country.height;for(let i=0;i<h.length;i+=3)peak=Math.max(peak,h[i])}
  const fields=cullGrid(country.mesh,{y0:-32,y1:peak+16,was:0,cell:0.5,levels:10,wet:country.over});
  // the two near shadow maps take the land from rings of 2 m cells (built with 1 m, finer than the height map), which is a quarter of the
  // triangles; the wide ones keep the full grid, whose far rings shape the cliffs' shadows (Low: coarse everywhere)
  const dep=ground.shadow.material,coarse=clipGrid(24,Math.max(6,Q.levels-4),2);
  const depNear=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:dep.vertexShader.replace('(g.z*48.0)','(g.z*24.0)'),fragmentShader:dep.fragmentShader,uniforms:dep.uniforms,side:dep.side});
  const under=new THREE.Mesh(coarse,depNear);under.frustumCulled=false;shadowScene.add(under);
  if(quality==='low'){under.layers.set(1);under.layers.enable(2);ground.shadow.visible=false}else{under.layers.set(3);ground.shadow.layers.set(4)}
  const frustum=new THREE.Frustum(),FM=new THREE.Matrix4(),sight=c=>frustum.setFromProjectionMatrix(FM.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
  const post=W.post=createPost(renderer,{light,ao:Q.ao,shaftSteps:Q.shaft});post.passes.pS.u.uMist.value.set(0,-9999,0,1);
  U.uEnv.value=sky.env.texture;U.uShade.value=0.7;
  await compile();ocean.paint();await ease(0.65,'lake');
  // plain three.js lights, only for guests made of standard materials (other players)
  const key=new THREE.DirectionalLight(0xffffff,1),fill=new THREE.HemisphereLight(0xffffff,0x665544,1);W.guestLights=[key,key.target,fill];

  // ---- the hour
  // Two things move at two speeds. All that is only numbers (lamps, mist, tide, the sun's disk, the colors laid over the sky) follows the
  // moment every frame. The sky itself is painted a few tiles a frame for a little ahead of now, and melts in; the light that comes off it (sun
  // and moon color, the light of the sky's dome) eases from the last painting to the new one.
  const BAKE=7,MELT=4,LEAD=BAKE+MELT/2,STEP=0.006;   // seconds; radians the shadows' light moves at a time
  const painted=()=>({sh:Array.from({length:9},()=>V()),sunCol:V(),moonCol:V()}),was_=painted(),to=painted(),at=painted();
  let live=null,cur={},jump=null,cycle=null,lightK=1,lightT=1,owed=0,started=false;
  const coverTo=L=>{sky.U.uCover.value=L.cover};
  const dressWith=L=>{skyU.uVeil.value.copy(L.veil);skyU.uDim.value.copy(L.dim);skyU.uBand.value.copy(L.band);skyU.uSunAt.value.copy(L.sun);skyU.uStreak.value=L.streak;skyU.uGreen.value=L.green;skyU.uHorizon.value=L.horizon};
  const tmpKey=V(),keyOf=(L,sunCol,o)=>{o.copy(sunCol).multiply(L.keyTint);
  // a low sun is redder than the eye believes: ease it toward a warm white
  const y=o.x*0.35+o.y*0.55+o.z*0.1;return o.lerp(tmpKey.set(y*1.5,y,y*0.7),L.soft).multiplyScalar(L.keyK)};
  const aim=L=>{coverTo(L);sky.setSun(L.sun,L.moon,L.moonE,L.tint.toArray());
    // the light the sky bounces off the ground follows the light that falls on it
    L.rawSun=sky.sunCol.clone();sky.sunCol.multiply(L.keyTint).multiplyScalar(1-0.86*L.ecl);return L};
  const mixPaint=(a,b,k,o)=>{for(let i=0;i<9;i++)o.sh[i].copy(a.sh[i]).lerp(b.sh[i],k);o.sunCol.copy(a.sunCol).lerp(b.sunCol,k);o.moonCol.copy(a.moonCol).lerp(b.moonCol,k)};
  // take the light of the painting just finished, to be eased in over `over` seconds
  const capture=(L,over)=>{mixPaint(was_,to,lightK,at);mixPaint(at,at,0,was_);for(let i=0;i<9;i++)to.sh[i].copy(sky.sh[i]);to.sunCol.copy(L.rawSun);to.moonCol.copy(sky.moonCol);lightK=0;lightT=over};
  const bake=(L,n,later)=>{dressWith(L);const done=sky.step(n,later);if(cur.sun)dressWith(cur);return done};
  const disk=V(),keyDir=V(),keyCol=V(),moonCol_=V(),moonShow=V();
  const relight=()=>{
    if(jump){const k=jump.k;blend(jump.hold,live,k*k*(3-2*k),cur)}else blend(live,live,0,cur);
    mixPaint(was_,to,lightK,at);
    for(let i=0;i<9;i++)U.uSH.value[i].copy(at.sh[i]);
    // the sun or a moon casts the light; where one hands over to the other it dips to nothing
    const d=cur.day,sunUp=d>=0.5;
    keyDir.copy(sunUp?cur.sun:cur.moon);(sunUp?keyOf(cur,at.sunCol,keyCol):keyCol.copy(at.moonCol)).multiplyScalar(Math.abs(d*2-1));
    // the key stands a little higher than the sun itself, or flat ground at sunset would get nothing
    if(keyDir.y<0.11){keyDir.y=0.11;keyDir.normalize()}
    // shadows move in small steps, not by a hair every frame
    if(!started||keyDir.angleTo(U.uSunDir.value)>STEP){U.uSunDir.value.copy(keyDir);started=true}
    U.uSunCol.value.copy(keyCol);
    U.uSH.value[0].addScaledVector(cur.veil,4.2).add(cur.extra).add(cur.fill).add(cur.twilight);
    dressWith(cur);
    bodyU.uBody.value[0].copy(cur.kalon);bodyU.uBody.value[1].copy(cur.tomah);bodyU.uBody.value[2].copy(cur.tega);bodyU.uBody.value[3].copy(cur.vando);
    bodyU.uKalonAt.value.copy(cur.kalon);bodyU.uLitDir.value[0].copy(cur.litK);bodyU.uLitDir.value[1].copy(cur.litT);bodyU.uLitDir.value[2].copy(cur.litG);
    bodyU.uDisc.value.copy(cur.disc);bodyU.uKGlow.value=cur.kglow;bodyU.uEcl.value=cur.ecl;bodyU.uDayAir.value=cur.dayAir;bodyU.uLowSun.value=cur.lowSun;bodyU.uTwi.value=cur.twi;
    // the sun's disk: a great red one by the water, white-gold high up. Into and out of the dark hour Gado slides behind Kalon: it is hidden, not
    // faded, until the last sliver
    disk.set(5.0,0.62,0.10).lerp(moonCol_.copy(at.sunCol).multiplyScalar(3500),Math.max(cur.diskK,smoothstep(0,0.2,cur.ecl))).multiplyScalar((1-smoothstep(0.93,1,cur.ecl))*(1-cur.lowSun)/3500);
    sky.look(cur.gado,disk,moonShow.set(0,0,0),0);bodyU.uSunR.value=cur.sunR;
    U.uLampK.value=cur.lamp*0.62;U.uGlowK.value=cur.glowK*0.05;U.uNight.value=cur.night;U.uHazeK.value=cur.haze;ocean.U.uTide.value=cur.tide;
    U.uFogK.value.set(0.022*cur.mist,4.5,0.017,0.72);U.uFogCol.value.copy(cur.fogCol);
    Object.assign(W,{night:cur.night,lampK:cur.lamp,shade:cur.shade,tide:cur.tide,mist:cur.mist,gush:cur.gush,eclipse:cur.ecl});
    const pf=post.passes.pF.u;pf.uCool.value.copy(cur.cool);pf.uWarm.value.copy(cur.warm);pf.uSat.value=cur.sat;post.passes.pE.u.uKeyHi.value=cur.expHi;
    const c=U.uSunCol.value,s0=U.uSH.value[0];key.position.copy(U.uSunDir.value).multiplyScalar(100);key.color.setRGB(c.x,c.y,c.z);key.intensity=Math.PI;const q=0.282095*Math.PI;fill.color.setRGB(s0.x*q,s0.y*q,s0.z*q);fill.groundColor.copy(fill.color).multiplyScalar(0.45);fill.intensity=1;
  };
  // at once, behind the loading screen
  W.setSky=async state=>{begin();W.state=state;jump=null;cycle=null;const L=aim(lookOf(state));sky.begin(5);
    for(;;){const quiet=slice()<12,d=bake(L,quiet?1:4,quiet);if(d){if(quiet){end();await sky.reading;begin()}break}end();await breathe(0.66+0.2*sky.part,'sky');begin()}
    sky.fade=0.999;sky.tick(1,W.time);sky.tick(0,W.time);capture(L,1);lightK=1;live=lookOf(W.state);cur={};started=false;relight();lampTick=0;post.cut();end()};
  // the clock running: the moment to show now. Cheap; the sky follows by itself
  W.setTime=state=>{W.state=state;live=lookOf(state);W.dirty=true};
  // a leap of the clock (the dial, a party's time): a few tiles of the new sky each frame, then five seconds of change. Nothing moves till then.
  W.goSky=state=>{if(!live)return;jump={hold:blend(cur,cur,0,{}),k:0,ready:false,id:{}};cycle=null;W.setTime(state)};
  W.changing=()=>!!jump;
  W.rate=0;   // days of the city a second, so the sky can be painted ahead
  // one painting after another: the sun and the air are set up in two frames of their own, then the clouds a few tiles a frame
  const paint=dt=>{
    if(!cycle){
      if(sky.busy&&!jump)return;
      if(sky.fade<1){if(jump)sky.fadeTime=1;return}
      const ahead=W.rate*LEAD;
      cycle={L:aim(lookOf(ahead?skyAtTime(W.state.t+ahead):W.state)),jump:jump?.id,stage:1};owed=0;return}
    const c=cycle;
    if(c.stage===1){sky.fadeTime=c.jump?5:MELT;sky.begin(c.jump?5:LEAD);c.stage=2;return}
    if(c.stage===2){
      owed=Math.min(2,owed+dt*sky.tiles/BAKE);const n=c.jump?W.skyRate||4:owed|0;if(!n)return;if(!c.jump)owed-=n;
      if(bake(c.L,n,true)){c.stage=3;(sky.reading||Promise.resolve()).then(()=>{if(cycle!==c)return;capture(c.L,c.jump?5:BAKE+MELT);if(jump&&jump.id===c.jump)jump.ready=true;cycle=null})}
    }
  };
  const advance=W.advance=dt=>{
    if(!live)return;
    paint(dt);
    let moved=W.dirty;W.dirty=false;
    if(lightK<1){lightK=Math.min(1,lightK+dt/lightT);moved=true}
    if(jump?.ready){jump.k=Math.min(1,jump.k+dt/5);moved=true;if(jump.k>=1)jump=null}
    if(moved)relight();
    sky.tick(dt,W.time);
  };
  // ---- lanterns: the twelve nearest are real lamps
  let lamps=[],lampTick=0;
  // a flat list of x,y,z,yaw (the plan's lanterns) or an array of [x,y,z,strength]
  W.lampsFrom=list=>{lamps=[];if(!list)return;if(typeof list[0]==='number')for(let i=0;i<list.length;i+=4)lamps.push([list[i],list[i+1]+2.55,list[i+2],1]);else lamps=list.map(l=>[l[0],l[1],l[2],l[3]??1]);lampTick=0};
  W.lampsFrom(plan.lanterns);
  const near=[];
  const lampsAt=eye=>{if(lampTick--%8){for(let i=0;i<near.length;i++)if(near[i][1].moves){const l=near[i][1];U.uLamp.value[i].set(l[0],l[1],l[2],4.5*l[3])}return}near.length=0;let worst=Infinity;
    const extra=W.extraLamps,moving=W.movingLamps;   // (these two are lists of the same kind; a moving one is {moves} and its place is changed as it goes)
    for(const l of extra?.length||moving?.length?lamps.concat(extra||[],moving||[]):lamps){const d=(l[0]-eye.x)**2+(l[1]-eye.y)**2+(l[2]-eye.z)**2;if(near.length<LAMPS||d<worst){near.push([d,l]);near.sort((a,b)=>a[0]-b[0]);if(near.length>LAMPS)near.pop();worst=near[near.length-1][0]}}
    for(let i=0;i<LAMPS;i++){const n=near[i],v=U.uLamp.value[i];if(n)v.set(n[1][0],n[1][1],n[1][2],4.5*n[1][3]);else v.set(0,-999,0,0)}};
  U.uLampCol.value.set(...PALETTE.lamplight);

  const invVP=new THREE.Matrix4(),VP=new THREE.Matrix4(),prev=new THREE.Matrix4(),jVP=new THREE.Matrix4(),jInv=new THREE.Matrix4(),prj=new THREE.Matrix4(),jit=new THREE.Vector2(),look=V(),eye=V();
  W.wind={v:U.uWindV.value,gust:0.5};
  W.updaters=[];W.beforeShadow=[];W.beforeView=[];W.glass=null;
  W.render=(cam,dt,width,height,target=null)=>{
    begin();const w=Math.max(8,Math.round(width*Q.scale)),h=Math.max(8,Math.round(height*Q.scale));const fresh=post.resize(w,h);
    W.time+=dt;W.frame++;const t=W.time;U.uTime.value=t;U.uFrame.value=W.frame;
    advance(dt);
    // the wind off the lake: its way is uWindV, which cloth and leaves sway by (it must hold still, their gusts scroll along it); the strength rises and falls
    W.wind.gust=clamp(0.55+0.3*Math.sin(t*0.23)+0.2*Math.sin(t*0.71+1.3),0,1);
    cam.updateMatrixWorld();eye.setFromMatrixPosition(cam.matrixWorld);cam.getWorldDirection(look);U.uCamPos.value.copy(eye);
    prj.copy(cam.projectionMatrix);VP.multiplyMatrices(prj,cam.matrixWorldInverse);invVP.copy(VP).invert();
    const n=W.frame%16+1;jit.set(halton(n,2)-0.5,halton(n,3)-0.5);if(W.still)jit.set(0,0);
    ground.at.set(eye.x,eye.z);country.at.set(eye.x,eye.z);ocean.at.set(eye.x,eye.z);{const calm=W.frame>8&&!(lake.finest<2);if(!calm||W.frame&1)caus.update(t);ocean.update(t,calm?W.frame:undefined)}   // (no water within a street or two: its waves take turns)
    lampsAt(eye);for(const f of W.updaters)f(dt,t,cam,eye,look);
    // shadows: the far cascades refresh less often
    renderer.setRenderTarget(light.target);if(fresh||W.frame<4||W.shadowAll)renderer.clear(true,true,false);
    for(let i=0;i<4;i++){
      // indoors the eye hardly moves, so beyond the first map one at most is redrawn in a frame; a skipped map keeps its picture
      const due=W.indoor&&!W.changing()?i<1||(i===1?W.frame%4===0:i===2?W.frame%16===1:W.frame%32===2):i<2||(i===2?W.frame%4===0:W.frame%8===2);   // (never two of the wide ones in one frame)
      if(!(due||W.shadowAll||W.frame<4))continue;
      light.fit(i,eye,look);const c=light.cams[i],s=light.size;light.target.viewport.set((i&1)*s,(i>>1)*s,s,s);light.target.scissor.copy(light.target.viewport);light.target.scissorTest=true;
      renderer.setRenderTarget(light.target);renderer.clear(false,true,false);for(const f of W.beforeShadow)f(i,c,light);renderer.render(shadowScene,c);
    }
    light.target.scissorTest=false;
    // a picture of the same moment from somewhere else, for whoever stands before a mirror that shows it (arena/gado.js): W.glass is
    // {on,due,cam,target}; while it is on, people are gathered as for an eye out of doors (life.js)
    if(W.glass?.on&&W.glass.due){const g=W.glass,c=g.cam;g.due=false;c.layers.mask=cam.layers.mask;c.updateMatrixWorld();sight(c);land.cull(frustum,eye.x,eye.z);fields.cull(frustum,eye.x,eye.z);
      jInv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).invert();U.uCamPos.value.setFromMatrixPosition(c.matrixWorld);renderer.setRenderTarget(g.target);renderer.clear(true,true,false);sky.draw(g.target,jInv,U.uCamPos.value);renderer.setRenderTarget(g.target);renderer.render(scene,c);U.uCamPos.value.copy(eye)}
    // jitter the lens by part of a pixel; the temporal pass gathers the samples
    cam.projectionMatrix.elements[8]+=jit.x*2/w;cam.projectionMatrix.elements[9]+=jit.y*2/h;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    jVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);jInv.copy(jVP).invert();
    const A=post.T.A,B=post.T.B;renderer.setRenderTarget(A);renderer.clear(true,true,false);sky.draw(A,jInv,eye);for(const f of W.beforeView)f(cam);sight(cam);const inside=W.indoor,cut=inside?inside.hide(cam,scene):frustum;land.cull(cut,eye.x,eye.z);fields.cull(cut,eye.x,eye.z);lake.cull(cut,eye.x,eye.z);renderer.setRenderTarget(A);renderer.render(scene,cam);if(W.guests?.())renderer.render(W.guestScene,cam);
    post.afterOpaque(cam,jInv);
    ocean.U.uScene.value=A.texture;ocean.U.uDepth.value=A.depthTexture;ocean.U.uInvVP.value.copy(jInv);ocean.U.uVP.value.copy(jVP);ocean.U.uRes.value.set(w,h);
    renderer.setRenderTarget(B);renderer.render(wet,cam);inside?.restore();
    cam.projectionMatrix.copy(prj);cam.projectionMatrixInverse.copy(prj).invert();
    if(fresh)prev.copy(VP);post.finish(dt,t,prev,jit,target);prev.copy(VP);end();
  };
  const lens=new THREE.PerspectiveCamera();let gone=false;
  // run a compile with the renderer aimed at one of our pictures, as the thing will be drawn (three keys a program by there being one, not which)
  const onto=(target,f)=>{const on=was.on,into=renderer.getRenderTarget();begin();renderer.setRenderTarget(target);try{return f()}finally{if(on)renderer.setRenderTarget(into);else end()}};
  // start shaders compiling long before they are asked after. Plain compile() only sets them going, so a city dropped meanwhile leaves nothing
  // polling its thrown-away materials
  W.ahead=what=>{if(renderer.compileAsync)onto(light.target,()=>renderer.compile(what,lens,scene))};
  // three picks another program for one material by what wears it: instancing and its colors, a skin, morphs, tangents, colors with alpha
  const worn=m=>{const g=m.geometry,a=g.morphAttributes;return [[].concat(m.material).map(q=>q.id),!!m.isInstancedMesh,!!m.instanceColor,!!m.morphTexture,!!m.isBatchedMesh,!!m._colorsTexture,!!m.isSkinnedMesh,
    !!a.position,!!a.normal,!!a.color,(a.position||a.normal||a.color)?.length||0,!!g.attributes.tangent,g.attributes.color?.itemSize===4].join()};
  // get the first frame's needs onto the card in small steps: shaders compiled in the background, then each mesh drawn once on its own
  W.warm=async cam=>{
    begin();post.resize(320,180);const tiny=rt(4,4,{depthBuffer:true}),jobs=[];
    if(renderer.compileAsync){
      const add=(what,into,target)=>{renderer.setRenderTarget(target);jobs.push(renderer.compileAsync(what,cam,into).catch(()=>{}))},rest=async()=>{if(performance.now()-last>slice()){end();await pause();last=performance.now();begin()}};
      for(const s of [scene,shadowScene,wet]){const seen=new Map();s.traverse(m=>{if(m.isMesh)seen.set(worn(m),m)});const L=[...seen.values()];for(const m of L){add(m,s,s===shadowScene?light.target:post.T.A);await rest()}}
      for(const p of livePasses()){add(p.scene,null,post.T.A);await rest()}
      add(post.last,null,null);end();await Promise.all(jobs);
      // (compileAsync watches only a material's last program: wait for the others too, or their first draw stalls the frame on them)
      while(!gone&&renderer.info?.programs?.some(p=>p.isReady&&!p.isReady()))await new Promise(r=>setTimeout(r,30));begin()}
    const L=9,eyeL=cam.layers.mask;
    for(const s of [scene,shadowScene,wet]){const list=[];s.traverse(m=>{if(m.isMesh)list.push(m)});
      for(const m of list){const k=[m.layers.mask,m.frustumCulled,m.visible];m.layers.set(L);m.frustumCulled=false;m.visible=true;cam.layers.set(L);renderer.setRenderTarget(tiny);renderer.render(s,cam);m.layers.mask=k[0];m.frustumCulled=k[1];m.visible=k[2];cam.layers.mask=eyeL;await ease(0.99,'sky')}}
    tiny.dispose();end();
  };
  // the same for one thing that turns up later (the first person met up close): resolves when its shaders are compiled and its pictures are on
  // the card, without holding up a frame. It need not be in the scene, but it is lit as if it were
  W.compile=async what=>{
    if(!renderer.compileAsync||!post.T?.A)return;
    await onto(post.T.A,()=>renderer.compileAsync(what,lens,scene));
    const maps=new Set();what.traverse(m=>{for(const k of ['map','normalMap','roughnessMap','metalnessMap'])if(m.material?.[k])maps.add(m.material[k])});
    for(const t of maps){await new Promise(r=>setTimeout(r,16));if(gone)return;renderer.initTexture?.(t)}
  };
  W.dispose=()=>{gone=true;lake.dispose();land.dispose();fields.dispose();country.dispose();coarse.dispose();depNear.dispose();for(const d of [light,sky,tex,caus,ocean,ground,post])d.dispose();bg.dispose();bm.dispose();end()};
  end();W.begin=begin;W.end=end;
  return W;
}
