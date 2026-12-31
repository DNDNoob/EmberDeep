// The country's own land: a second clip grid over the same picture of heights (glsl.js), drawn everywhere but in the city's square, with a
// lighter shader than the city's: beach, turf, woods floor, a patchwork of crops, roads, farmyards, rock. Far woods, where no single tree
// is drawn any more, are raised into a rough green canopy of their own.
// createCountryGround({P,light,textures,levels,half,water,near}) -> {mesh,U,at,maps,over,dispose}
import * as THREE from 'three';
import {HEAD,clipGrid,CLIP} from '../../island/gpu.js';
import {LIGHT,NOISE,NOISE_PIC,BODY_DEFS} from '../../island/light.js';
import {SHORE} from '../../island/shorewaves.js';
import {LAYER} from '../../island/textures.js';
import {MATS_GLSL} from '../../island/terrain.js';
import {WORLD,LAND} from '../config.js';
import {GROUND_GLSL,LAND_BOX} from './glsl.js';
import {countryMaps} from './maps.js';
import {FIELD} from './plan.js';

const f=v=>v<0?'('+Number(v).toFixed(5)+')':Number(v).toFixed(5),CELL0=.5;
const BOXUV=`vec2 boxUV(vec2 p){return (p-vec2(${f(LAND.x0)},${f(LAND.z0)}))/vec2(${f(LAND_BOX[2])},${f(LAND_BOX[3])});}`;
// where single trees give way to the canopy: from, to (trees.js here draws its cards to the second)
export const CANOPY=[620,860];
const VS=half=>`${CLIP(half)}
uniform vec3 uCamPos;uniform sampler2D uHeight,uCoverC;uniform vec2 uCanopy;${GROUND_GLSL}${BOXUV}${NOISE}
out vec3 vP;out float vG,vW;
void main(){float c;vec2 p=clipXZ(position,uGridAt,c);float h=groundH(p),d=distance(p,uCamPos.xz);vG=h;
  vW=0.0;if(d>uCanopy.x&&h>1.0){vW=smoothstep(0.35,0.8,textureLod(uCoverC,boxUV(p),0.0).b)*smoothstep(uCanopy.x,uCanopy.y,d);h+=vW*(7.0+3.5*(in2(p*0.031)-0.5));}
  // (a finger under the city's own ground where the two overlap)
  vP=vec3(p.x,inCity(p)?h-0.12-d*0.0006:h,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FS=`${NOISE}${LIGHT}${SHORE}${NOISE_PIC}${BOXUV}
uniform sampler2D uGradC,uCoverC,uLine,uParcel;uniform sampler2DArray tCol,tNor;uniform vec2 uCanopy;in vec3 vP;in float vG,vW;
${MATS_GLSL}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// the patchwork (fieldAt in plan.js here): column and row with how far into each, before a row is shifted along
vec2 fieldRaw(vec2 p){float a=p.x*${f(FIELD.c)}-p.y*${f(FIELD.s)},b=p.x*${f(FIELD.s)}+p.y*${f(FIELD.c)};return vec2(a/${f(FIELD.w)}+0.45*sin(b/390.0)+0.18*sin(b/150.0+2.0),b/${f(FIELD.d)}+0.42*sin(a/430.0+1.0)+0.2*sin(a/171.0));}
vec4 parcel(vec2 i){return texelFetch(uParcel,ivec2(mod(i+${f(FIELD.n/2)},${f(FIELD.n)})),0);}
float road(ivec2 c,vec2 p,out float hw){ivec2 q=clamp(c,ivec2(0),ivec2(${LAND.nx-1},${LAND.nz-1}));vec4 l=texelFetch(uLine,q,0);hw=l.a;if(l.a<0.5)return 99.0;return abs(l.z+dot(p-(vec2(${f(LAND.x0)},${f(LAND.z0)})+(vec2(q)+0.5)*${f(LAND.cell)}),l.xy))-mod(l.a,100.0);}
void main(){
  vec3 p=vP;vec2 in_=p.xz-vec2(${f(WORLD.x0)},${f(WORLD.z0)});if(in_.x>1.5&&in_.y>1.5&&in_.x<${f(WORLD.size-1.5)}&&in_.y<${f(WORLD.size-1.5)})discard;
  vec2 u=boxUV(p.xz);vec3 V=normalize(uCamPos-p);float dist=length(uCamPos-p),px=length(fwidth(p.xz))+1e-4;
  if(p.y<-3.0&&dist>6000.0)discard;   // (a lake bed that far off is never seen, and where the water's own grid ends it would lie bare)
  vec2 g=texture(uGradC,u).rg;vec3 N=normalize(vec3(-g.x,1.0,-g.y));vec4 cv=texture(uCoverC,u);
  float slope=length(g),nz=ifb(p.xz*0.11),nf=ifb(p.xz*0.9),n0=ifb(p.xz*0.013),n2=ifb(p.xz*0.23+17.0),h=vG,hw=h-uTide;vec4 sh=shoreAt(p.xz);
  float rock=clamp(smoothstep(0.70,1.15,slope+(nf-0.5)*0.4+max(nz-0.42,0.0)*1.2)+cv.a*(0.95+(nf-0.5)*1.4)-0.12,0.0,1.0);
  float yard=smoothstep(0.05,0.3,cv.r+(nf-0.5)*0.22*step(0.02,cv.r)),wood=clamp(cv.b*1.25+(nf-0.5)*0.5*step(0.02,cv.b),0.0,1.0);
  float beach=max(smoothstep(2.3+(nz-0.5)*1.8,1.1+(nz-0.5)*1.8,hw+0.4*(nf-0.5))*smoothstep(-70.0,-30.0,sh.r),(1.0-smoothstep(27.0,38.0,-sh.r+(nz-0.5)*16.0+(nf-0.5)*7.0))*(1.0-smoothstep(3.2,4.6,hw))*(1.0-cv.b))*(1.0-smoothstep(0.35,0.7,slope))*(1.0-yard);
  // turf: rank and dry by turns
  Mat m=pick2(${LAYER.turf},p.xz,2.6);float bh=m.h;
  {vec3 av=textureLod(tCol,vec3(0.37,0.61,float(${LAYER.turf})),10.0).rgb;m.c=mix(av*av,m.c,mix(0.22,0.85,smoothstep(26.0,5.0,dist)));m.n*=mix(0.35,0.9,smoothstep(16.0,4.0,dist));}
  m.c*=mix(vec3(1.18,1.02,0.70),vec3(0.86,0.99,0.62),clamp(cv.g*1.1+(n0-0.5)*1.9,0.0,1.0))*(0.8+0.45*nz)*(0.86+0.28*ifb(p.xz*0.37+3.0))*(0.88+0.24*ifb(p.xz*0.0041+9.0));
  if(dist<34.0){float k=smoothstep(34.0,10.0,dist),cl=ifb(p.xz*2.7+13.0),bl=in2(p.xz*vec2(23.0,31.0)+cl*3.0);m.c*=mix(1.0,0.62+0.62*smoothstep(0.3,0.7,cl)*(0.6+0.8*bl),k);m.n+=(vec2(in2(p.xz*9.0),in2(p.xz*9.0+5.0))-0.5)*0.5*k;}
  // on slopes: little treads worn along the contour, and scree among the rock
  {float st=smoothstep(0.14,0.34,slope)*(1.0-wood*0.6)*(1.0-beach);if(st>0.01){float w=h/0.95+(nz-0.5)*3.2+(n2-0.5)*1.3,fw_=fwidth(w),q=fract(w),lip=smoothstep(0.0,0.1,q)*smoothstep(0.52,0.26,q)*smoothstep(0.8,0.25,fw_)*smoothstep(0.36,0.6,ifb(p.xz*0.085+40.0)),scar=smoothstep(0.60,0.72,n2*0.6+nf*0.25+(nz-0.5)*0.5+slope*0.32);
      m.c=mix(m.c,mix(vec3(0.115,0.082,0.052),vec3(0.21,0.165,0.11),nf),clamp(max(lip*0.7,scar),0.0,1.0)*st*0.8);m.c*=mix(vec3(1.0),mix(vec3(0.66,0.76,0.58),vec3(1.32,1.14,0.80),smoothstep(0.36,0.66,nz*0.6+n2*0.4)),st*0.8);}}
  // ---- the fields
  float open=(1.0-wood)*(1.0-rock)*(1.0-beach)*(1.0-yard);float crop=0.0;vec2 fbump=vec2(0.0);
  if(open>0.01){vec2 r=fieldRaw(p.xz);float row=floor(r.y),sf=fract(row*0.381966);vec2 q=vec2(r.x+sf,r.y),i=floor(q),e=q-i;vec4 k=parcel(i);float kind=floor(k.r*255.0+0.5),hue=k.g;
    int bits=int(k.b*255.0+0.5);bool turn=(bits&64)!=0;
    float along=turn?e.y*${f(FIELD.d)}:e.x*${f(FIELD.w)},across=turn?e.x*${f(FIELD.w)}:e.y*${f(FIELD.d)};
    #define ROWS(w_) mix(0.5,abs(fract(across/(w_))-0.5)*2.0,smoothstep((w_)*0.7,(w_)*0.18,px))
    if(kind>0.5){vec3 c=m.c;crop=1.0;
      if(kind<1.5){float w=in2(p.xz*vec2(0.05,0.07)-uWindV.xz*uTime*0.35);c=mix(vec3(0.31,0.215,0.066),vec3(0.42,0.315,0.115),nf*0.6+w*0.5)*(0.86+0.28*hue);fbump=(vec2(in2(p.xz*7.0),in2(p.xz*7.0+4.0))-0.5)*0.5;}   // wheat
      else if(kind<2.5){float w=in2(p.xz*vec2(0.05,0.07)-uWindV.xz*uTime*0.35);c=mix(vec3(0.115,0.155,0.035),vec3(0.235,0.235,0.075),nf*0.5+w*0.35+hue*0.3);}   // barley, still green
      else if(kind<3.5){float w=ROWS(1.1);c=mix(vec3(0.085,0.050,0.028),vec3(0.185,0.115,0.066),w*0.75+nf*0.35)*(0.85+0.4*hue);fbump=(turn?vec2(1.0,0.0):vec2(0.0,1.0))*sin(across/1.1*6.2832)*0.35*smoothstep(0.7,0.15,px);}   // plowed
      else if(kind<4.5){float w=ROWS(2.6);vec3 e_=mix(vec3(0.165,0.115,0.068),vec3(0.245,0.18,0.11),nf),l=mix(vec3(0.050,0.092,0.020),vec3(0.082,0.125,0.030),hue);c=mix(e_,l*(0.8+0.5*nf),mix(0.58,smoothstep(0.42,0.68,w),smoothstep(1.9,0.5,px))*mix(0.35,1.0,smoothstep(70.0,190.0,dist)));}   // vines: the rows themselves near by (crops.js)
      else if(kind<5.5||(kind>6.5&&kind<7.5)){c*=mix(vec3(0.92,1.02,0.8),vec3(1.06,0.98,0.82),hue);
        vec2 a_=vec2(along,across)/7.0,ii=floor(a_);float t=smoothstep(0.42,0.30,length(fract(a_)-0.5+(h22(ii)-0.5)*0.12)),fr=smoothstep(uCanopy.x*0.9,uCanopy.y,dist);vec3 leaf=kind<5.5?vec3(0.050,0.080,0.034):vec3(0.055,0.095,0.022);
        c=mix(c,leaf*(0.8+0.5*nf),mix(0.42,t,smoothstep(5.0,2.0,px))*max(fr,0.0));}   // orchards
      else if(kind<6.5){c*=mix(vec3(0.98,1.06,0.82),vec3(1.12,1.04,0.86),hue);}   // pasture
      else if(kind<8.5){float w=ROWS(0.9);c=mix(vec3(0.24,0.18,0.085),vec3(0.36,0.285,0.15),w*0.5+nf*0.5)*(0.9+0.2*hue);}   // stubble
      else if(kind<9.5){float w=in2(p.xz*vec2(0.06,0.05)-uWindV.xz*uTime*0.3);c=mix(vec3(0.17,0.075,0.032),vec3(0.27,0.135,0.055),nf*0.6+w*0.4)*(0.9+0.25*hue);}   // chedam
      else c*=vec3(0.9,1.05,0.8);
      m.c=mix(m.c,c,open*0.95);
    }
    // what stands along the sides of a field, its own and its neighbors': the dark of a hedge, the pale line of a wall, its foot in long grass
    vec2 du=vec2(e.x,1.0-e.x)*${f(FIELD.w)},dv=vec2(e.y,1.0-e.y)*${f(FIELD.d)};int b=0;float d=99.0;
    if(du.x<4.0&&(bits&7)!=0){b=bits&7;d=du.x;}else if(du.y<4.0){int o=int(parcel(i+vec2(1.0,0.0)).b*255.0+0.5)&7;if(o!=0){b=o;d=du.y;}}
    if(dv.x<min(d,4.0)&&(bits&56)!=0){b=(bits>>3)&7;d=dv.x;}else if(dv.y<min(d,4.0)){float s2=fract((row+1.0)*0.381966);int o=(int(parcel(vec2(floor(r.x+s2),row+1.0)).b*255.0+0.5)>>3)&7;if(o!=0){b=o;d=dv.y;}}
    if(b>0){float w=max(b==2?0.45:b==3?0.12:1.25,px*0.5),t=(1.0-smoothstep(w*0.7,w*1.15,d))*min(1.0,(b==2?0.6:b==3?0.25:1.3)/max(px*0.55,0.01));float far=smoothstep(40.0,150.0,dist);
      m.c=mix(m.c,m.c*vec3(0.80,0.92,0.72),(1.0-smoothstep(1.2,3.6,d))*0.6*open);
      if(b==4){vec2 c_=p.xz/9.0;t*=step(0.35,in2(c_*1.7+3.0));}
      m.c=mix(m.c,b==2?vec3(0.25,0.225,0.18)*(0.7+0.6*nf):b==3?vec3(0.12,0.085,0.05):vec3(0.026,0.052,0.012)*(0.7+0.9*nf),t*open*mix(b==4?0.25:0.75,1.0,far));}
  }
  // ---- woods: litter and moss underfoot, a rough green canopy from afar
  if(wood>0.01){Mat l=pick2(${LAYER.litter},p.xz,1.7);{vec3 av=textureLod(tCol,vec3(0.37,0.61,float(${LAYER.litter})),10.0).rgb;l.c=mix(av*av,l.c,0.5);}l.c*=vec3(0.55,0.62,0.45);mixM(m,bh,l,wood,1.0);Mat ms=pick(${LAYER.moss},p.xz/2.1);mixM(m,bh,ms,smoothstep(0.5,0.76,ifb(p.xz*0.23+9.0))*0.75*wood,0.8);
    // (between the trunks and the canopy the floor is dark, or a wood seen from the air has a bright floor)
    m.c=mix(m.c,vec3(0.024,0.044,0.013)*(0.65+0.7*nz),wood*0.86*smoothstep(35.0,190.0,dist));}
  if(beach>0.002){Mat s=pick2(${LAYER.sand},p.xz,2.2);s.c=mix(s.c,vec3(dot(s.c,vec3(0.33))),0.3)*1.30*(0.93+0.09*nz+0.05*in2(p.xz*1.3));if(hw<0.3){Mat r=pick2(${LAYER.ripple},p.xz,3.4);float w=smoothstep(-0.25,-0.8,hw+nf*0.3);s=Mat(mix(s.c,r.c*vec3(1.0,1.05,1.0),w),mix(s.h,r.h,w),mix(s.n,r.n*0.8,w),0.9,mix(s.a,r.a,w));}
    float peb=smoothstep(0.58,0.74,ifb(p.xz*0.045+2.0));if(peb>0.01){Mat q=pick2(${LAYER.pebble},p.xz,1.3);mixM(s,s.h,q,peb*(0.45+0.5*smoothstep(0.9,0.2,hw)),1.0);}mixM(m,bh,s,beach,0.35);}
  float ro=m.r,film=0.0,ao=m.a*mix(1.0,0.6,wood*(1.0-beach));vec2 bump=m.n*(0.35+0.5*smoothstep(40.0,6.0,dist))+fbump*open*crop*smoothstep(120.0,20.0,dist);vec3 al=m.c;
  // ---- yards and roads: beaten earth, ruts, packed stone on the great road, grass down the middle of the lanes
  {ivec2 c=ivec2(floor((p.xz-vec2(${f(LAND.x0)},${f(LAND.z0)}))/${f(LAND.cell)}-0.5));float d=99.0,w=0.0,hw_;for(int k=0;k<4;k++){float q=road(c+ivec2(k&1,k>>1),p.xz,hw_);if(q<d){d=q;w=hw_;}}
    float edge=(nf-0.5)*1.1+(n2-0.5)*0.9,on=1.0-smoothstep(-0.55-px*0.5,0.45+px*0.5,d+edge*0.7);on*=smoothstep(-0.2,0.4,hw);
    float e=max(yard*(1.0-smoothstep(0.75,0.95,cv.g)),on);
    if(e>0.002){float hwid=mod(w,100.0),mid=hwid+d,stone=on*step(100.0,w)*(1.0-step(200.0,w));if(on<yard)mid=9.0;
      Mat s=pick2(${LAYER.sand},p.xz,2.0);float dm=ifb(p.xz*0.42+7.0),df=ifb(p.xz*3.1+2.0);vec3 c_=s.c*mix(vec3(0.25,0.19,0.13),vec3(0.46,0.37,0.265),smoothstep(0.25,0.75,dm*0.6+df*0.4));
      if(dist<50.0){Mat q=pick(${LAYER.pebble},p.xz/1.1);c_=mix(c_,q.c*vec3(0.76,0.69,0.58),smoothstep(0.52,0.74,ifb(p.xz*0.8+21.0))*0.7);}
      // packed stone: flat stones of every shape fitted together, as old roads are, worn into two tracks
      if(stone>0.01){float fd=smoothstep(0.22,0.06,px),j=1.0,k=0.5;vec3 b=vec3(0.27,0.238,0.188)*(0.78+0.4*dm);
        if(fd>0.01){vec2 q=p.xz*1.75,i=floor(q),f_=q-i;float d1=9.0,d2=9.0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g);float r=length(g+0.5+(o-0.5)*0.72-f_);if(r<d1){d2=d1;d1=r;k=o.x;}else if(r<d2)d2=r;}j=smoothstep(0.02,0.12+px,d2-d1);}
        c_=mix(c_,b*mix(1.0,(0.72+0.5*k)*(0.5+0.5*j),fd),stone*0.85);}
      float rut=exp(-pow((mid-0.85)/0.24,2.0))*on*smoothstep(1.4,0.5,px);c_*=1.0-0.28*rut*(0.6+0.8*dm);
      // grass keeps the middle of a lane, and whatever of a yard nobody treads
      float gr=step(w,99.0)*on*smoothstep(0.42,0.12,mid)*smoothstep(0.35,0.55,n2*0.5+df*0.5)+(1.0-on)*smoothstep(0.50,0.64,n2*0.62+df*0.38)*0.8;c_=mix(c_,m.c,clamp(gr,0.0,0.9));
      al=mix(al,c_,e);bump=mix(bump,s.n*0.5+(vec2(ifb(p.xz*3.1+vec2(2.12,2.0)),ifb(p.xz*3.1+vec2(2.0,2.12)))-df)*2.0,e*smoothstep(60.0,20.0,dist));ro=mix(ro,0.95,e);ao=mix(ao,1.0,e);}}
  vec3 Nd=N;
  // ---- bare rock: the hill's own bones, in ledges
  if(rock>0.004){vec3 w=pow(abs(N),vec3(4.0));w/=w.x+w.y+w.z;float s=5.2;Mat a=pick(${LAYER.rock},p.zy/s),b=pick(${LAYER.rock},p.xz/s),c=pick(${LAYER.rock},p.xy/s);vec3 rc=a.c*w.x+b.c*w.y+c.c*w.z;float rh=a.h*w.x+b.h*w.y+c.h*w.z,ra=a.a*w.x+b.a*w.y+c.a*w.z;
    float wy=p.y+(ifb(p.xz*0.009)-0.5)*22.0+(ifb(p.xz*0.06+4.0)-0.5)*5.0,fy=fwidth(wy)+1e-4,far=smoothstep(40.0,260.0,dist),bed=(in2(vec2(wy*0.35,9.0)+p.xz*0.05)-0.5)*smoothstep(1.2,0.3,fy),big=ifb(p.xz*0.022+p.y*0.03)-0.5;vec3 av=textureLod(tCol,vec3(0.37,0.61,float(${LAYER.rock})),10.0).rgb;
    rc=vec3(mix(dot(rc,vec3(0.33)),dot(av,vec3(0.33)),far))*vec3(1.72,1.55,1.30)*(1.0+bed*0.35+big*0.7)*1.12;rc=mix(rc,rc*vec3(1.12,0.92,0.74),smoothstep(0.55,0.8,ifb(p.xz*0.035)));
    Mat ms=pick(${LAYER.moss},p.xz/2.4);rc=mix(rc,ms.c*vec3(1.2,1.1,0.8),smoothstep(0.70,0.95,N.y+(ifb(p.xz*0.3)-0.5)*0.9)*0.6);
    float t=smoothstep(0.25,0.75,rock+(rh-0.45)*0.8*(1.0-abs(rock*2.0-1.0)));al=mix(al,rc,t);ro=mix(ro,0.9,t);ao=mix(ao,ra,t);bump*=1.0-t;
    Nd=normalize(N+(vec3(0.0,a.n.y,a.n.x)*w.x+vec3(b.n.x,0.0,b.n.y)*w.y+vec3(c.n.x,c.n.y,0.0)*w.z)*1.1*t*mix(1.0,0.25,far)+vec3(0.0,bed*0.6*t,0.0)+vec3(ifb(p.xz*0.05)-0.5,0.0,ifb(p.xz*0.05+7.0)-0.5)*0.7*t);}
  if(vW>0.01){float cr=in2(p.xz*0.17),cs=ifb(p.xz*0.085+3.0),kd=ifb(p.xz*0.012+21.0);vec3 c=mix(vec3(0.026,0.055,0.014),vec3(0.078,0.115,0.030),smoothstep(0.25,0.8,cr*0.6+cs*0.5))*mix(vec3(0.86,1.0,1.0),vec3(1.2,1.05,0.8),kd);float k=smoothstep(0.02,0.4,vW);
    al=mix(al,c,k);Nd=normalize(mix(Nd,N+vec3(in2(p.xz*0.15+vec2(0.6,0.0))-in2(p.xz*0.15-vec2(0.6,0.0)),0.0,in2(p.xz*0.15+vec2(0.0,0.6))-in2(p.xz*0.15-vec2(0.0,0.6)))*1.1,k));ao=mix(ao,0.45+0.6*cr,k);ro=mix(ro,0.95,k);bump*=1.0-k;}
  Nd=normalize(Nd+vec3(bump.x,0.0,bump.y));
  if(hw<1.0&&sh.r>-30.0&&sh.r<6.0){float f_,am,lv=sheet(p.xz,f_,am),top=-0.09+0.36*am,mx=0.18+0.05*nz;float wet=smoothstep(mx+0.14,mx-0.02,hw+0.05*(nf-0.5));al*=mix(vec3(1.0),vec3(0.55,0.52,0.5),wet);ro=mix(ro,0.42,wet);
    film=smoothstep(top+0.02,top-0.05,hw)*(f_>0.30?1.0-smoothstep(0.30,0.98,f_)*0.75:smoothstep(lv+0.02,lv-0.02,hw))*beach;film=max(film,wet*0.2);ro=mix(ro,0.07,film);Nd=normalize(mix(Nd,N,film*0.93));}
  float dith=ign(gl_FragCoord.xy),vis=dot(N,uSunDir)>-0.25?sunVis(p+N*clamp(dist*0.07,0.3,3.5)*smoothstep(0.75,0.45,N.y)*smoothstep(0.55,0.1,dot(N,uSunDir)),N,dith):0.0;gP=p;vis*=cloudShade(p)*smoothstep(-0.02,0.10,dot(N,uSunDir)+0.05);
  vec3 down=vec3(1.0);
  if(hw<0.0){float q=-hw;al=mix(al,vec3(0.075,0.085,0.055)*(0.7+0.6*nz),smoothstep(2.0,11.0,q));down=exp(-vec3(0.45,0.09,0.075)*q*1.15);ro=0.95;}
  vec3 c=shade(al*down,Nd,V,ro,mix(0.035,0.02,film),ao,vis);
  o=vec4(min(haze(c,p),vec3(200.0)),1.0);
}`;

export function*createCountryGround({P,light,textures,levels=10,half=72,water={}}){
  const maps=yield*countryMaps(P),at={value:new THREE.Vector2()},geo=clipGrid(half,levels,CELL0);
  const U={...light.U,uGridAt:at,uGradC:{value:maps.grad},uCoverC:{value:maps.cover},uLine:{value:maps.line},uParcel:{value:maps.parcel},tCol:{value:textures.color},tNor:{value:textures.normal},uCanopy:{value:new THREE.Vector2(...CANOPY)},
    uShoreT:water.uShoreT,uMap:water.uMap,uBlock:water.uBlock,uBlockUV:water.uBlockUV,uTide:water.uTide,uSurf:water.uSurf};
  const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+'uniform vec2 uGridAt;\n'+VS(half),fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+FS,uniforms:U,defines:{...BODY_DEFS,LAKE:1}});
  const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;
  return {mesh,U,at:at.value,maps,over:landIn(P),dispose(){geo.dispose();mat.dispose();for(const m of Object.values(maps))m.dispose()}};
}

// counts over 64 m squares of the country's block, so that a square of any size is answered at once
function table(test){
  const S=4,w=LAND.nx/S,h=LAND.nz/S,sum=new Int32Array((w+1)*(h+1)),size=S*LAND.cell;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let v=0;for(let y=j*S;!v&&y<(j+1)*S;y++)for(let x=i*S;x<(i+1)*S;x++)if(test(y*LAND.nx+x,x,y)){v=1;break}sum[(j+1)*(w+1)+i+1]=v+sum[j*(w+1)+i+1]+sum[(j+1)*(w+1)+i]-sum[j*(w+1)+i]}
  const at=(i,j)=>sum[j*(w+1)+i];
  return (x0,z0,x1,z1)=>{const a=Math.max(0,Math.floor((x0-LAND.x0)/size)),b=Math.max(0,Math.floor((z0-LAND.z0)/size)),c=Math.min(w,Math.floor((x1-LAND.x0)/size)+1),d=Math.min(h,Math.floor((z1-LAND.z0)/size)+1);return a<c&&b<d&&at(c,d)-at(a,d)-at(c,b)+at(a,b)>0};
}
// is any of the country's land (or its shallows) in that square of the map?
export const landIn=P=>{const h=P.country.height,ex=Math.floor((WORLD.x0-LAND.x0)/LAND.cell),j0=(WORLD.z0-LAND.z0)/LAND.cell,j1=j0+WORLD.size/LAND.cell;return table((k,x,y)=>h[k]>-16&&(x<=ex||y<j0||y>=j1))};
// is any of the city's square in it?
export const cityIn=(x0,z0,x1,z1)=>x1>WORLD.x0&&z1>WORLD.z0&&x0<WORLD.x0+WORLD.size&&z0<WORLD.z0+WORLD.size;
// is there any water in it? city: the same question of the city's square (clipcull.js waterIn)
export function lakeIn(P,city){
  const h=P.country.height,land=table(k=>h[k]<1.5),X1=WORLD.x0+WORLD.size,Z1=WORLD.z0+WORLD.size;
  return (x0,z0,x1,z1)=>{
    if(x0>=WORLD.x0&&z0>=WORLD.z0&&x1<=X1&&z1<=Z1)return city(x0,z0,x1,z1);
    if(x0<LAND.x0||z0<LAND.z0||z1>LAND.z1||x1>X1||x1>LAND.x1&&z1>Z1||x1>LAND.x1&&z0<WORLD.z0)return true;
    return x1>LAND.x1?city(Math.max(x0,WORLD.x0),Math.max(z0,WORLD.z0),x1,Math.min(z1,Z1))||land(x0,z0,LAND.x1,z1):land(x0,z0,x1,z1);
  };
}
