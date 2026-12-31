// The land of Aritor: the island's clip grid over the plan's height map, painted as beach, woods floor, grass, fields, limestone cliffs and paving.
// Also turns the plan's grids into the textures that the ground, the lake and everything lit by lanterns read (planMaps).
import * as THREE from 'three';
import {HEAD,clipGrid,CLIP,dataTex,onlyOnCard} from '../island/gpu.js';
import {LIGHT,NOISE,NOISE_PIC,BODY_DEFS} from '../island/light.js';
import {SHORE} from '../island/shorewaves.js';
import {LAYER} from '../island/textures.js';
import {MATS_GLSL} from '../island/terrain.js';
import {N,CELL,WORLD} from './config.js';
import {RING,RING_W,APEX_W,ROADS,WALL} from './map.js';
import {districtAt} from './town.js';
import {clamp,smoothstep} from '../lib/math.js';
import {ATLAS,GROUND_GLSL,GLOW_OF} from './country/glsl.js';
import {atlasOf} from './country/maps.js';

const HALFN=112,CELL0=0.5,SHADOW_N=36,SHADOW_CELL=1;
export const MAP_CENTER=[WORLD.x0+WORLD.size/2,WORLD.z0+WORLD.size/2,WORLD.size];
const V4=`vec4(${MAP_CENTER.join('.0,')}.0,0.0)`;
// height of the land anywhere (country/glsl.js)
export const HGT=`uniform sampler2D uHeight;${GROUND_GLSL}${GLOW_OF}`;
// faddras light pooled on the ground, for anything standing on it (needs HGT, uGlowT, uGlowK, uLampCol): add albedo*glowAt(p) to the color
export const GLOW_GLSL=`uniform sampler2D uGlowT;uniform float uGlowK;
vec3 glowAt(vec3 p){if(uGlowK<0.001)return vec3(0.0);float g=glowOf(uGlowT,p.xz);return mix(uLampCol,vec3(1.0,0.50,0.15),0.45)*uGlowK*g*(0.2+0.8*g)*8.5*exp(-max(p.y-groundH(p.xz),0.0)/3.2);}`;

const westOfWall=(x,z)=>{for(let i=1;i<WALL.length;i++){const [ax,az]=WALL[i-1],[bx,bz]=WALL[i];if(z>=Math.min(az,bz)&&z<=Math.max(az,bz))return x<ax+(bx-ax)*(z-az)/(bz-az||1)-14}return x<WALL[WALL.length-1][0]-14&&z>WALL[WALL.length-1][1]};

// Which street a cell of the plan belongs to, so that its paving can be laid along it: r meters from the cell's middle across to the street's middle
// line, g which way the street runs (radians), b meters along it there (within COURSES, a whole number of courses), a half its width (0: no street near)
const COURSES=15.12;
function*laneGrid(P){
  const F=P.lanes||[],out=new Uint16Array(N*N*4),best=new Float32Array(N*N).fill(5.5),half=THREE.DataUtils.toHalfFloat;
  for(let n=0;n<F.length;n+=6){const ax=F[n],az=F[n+1],dx=F[n+2]-ax,dz=F[n+3]-az,L=Math.hypot(dx,dz),hw=F[n+4],s=F[n+5];if(L<.01)continue;const ux=dx/L,uz=dz/L,R=hw+6,a=half(Math.atan2(uz,ux)),w=half(hw);
    const i0=Math.max(0,(Math.min(ax,ax+dx)-R-WORLD.x0)/CELL|0),i1=Math.min(N-1,(Math.max(ax,ax+dx)+R-WORLD.x0)/CELL|0),j0=Math.max(0,(Math.min(az,az+dz)-R-WORLD.z0)/CELL|0),j1=Math.min(N-1,(Math.max(az,az+dz)+R-WORLD.z0)/CELL|0);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const px=WORLD.x0+(i+.5)*CELL-ax,pz=WORLD.z0+(j+.5)*CELL-az,t=px*ux+pz*uz,o=Math.max(0,-t,t-L),d=pz*ux-px*uz,e=Math.hypot(d,o)-hw,k=j*N+i;
      if(e<best[k]){best[k]=e;const v=(s+t)%COURSES;out[k*4]=half(d);out[k*4+1]=a;out[k*4+2]=half(v<0?v+COURSES:v);out[k*4+3]=w}}
    if(n%1536===0)yield}
  return out;
}

// The plan's grids as textures. A generator, so a caller can breathe between its parts.
export function*planMapSteps(P){
  const H=P.height,S=P.shore,half=THREE.DataUtils.toHalfFloat,M=N*N,mip={generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter};
  // slopes
  const g=new Uint16Array(M*2);
  for(let j=0;j<N;j++){for(let i=0;i<N;i++){const k=j*N+i;g[k*2]=half((H[i<N-1?k+1:k]-H[i?k-1:k])/(2*CELL));g[k*2+1]=half((H[j<N-1?k+N:k]-H[j?k-N:k])/(2*CELL))}if((j&255)===255)yield}
  // how open each stretch of water is to the lake: share of sixteen directions with a long reach, on a coarse grid
  const E=240,step=N/E,open=new Float32Array(E*E),wet=(i,j)=>i<0||j<0||i>=N||j>=N||S[j*N+i]<0,dirs=Array.from({length:16},(_,a)=>[Math.cos(a*Math.PI/8),Math.sin(a*Math.PI/8)]);
  for(let j=0;j<E;j++){for(let i=0;i<E;i++){const x=(i+0.5)*step,y=(j+0.5)*step;if(Math.abs(S[(y|0)*N+(x|0)])>260)continue;let n=0;
    for(const [dx,dy] of dirs){let far=1;for(let d=80;d<=1800;d+=80){const a=x+dx*d/CELL|0,b=y+dy*d/CELL|0;if(!wet(a,b)&&d>160){far=0;break}}n+=far}
    open[j*E+i]=smoothstep(0.1,0.34,n/16)}if((j&15)===15)yield}
  // waves: r distance to the waterline (water positive), g ground, b openness, a how far the waterline moves per meter of tide
  const s=new Uint16Array(M*4);
  for(let j=0;j<N;j++){for(let i=0;i<N;i++){const k=j*N+i,u=clamp(i/step-0.5,0,E-1.001),v=clamp(j/step-0.5,0,E-1.001),a=u|0,b=v|0,fu=u-a,fv=v-b,q=b*E+a;
      const o=(open[q]*(1-fu)+open[q+1]*fu)*(1-fv)+(open[q+E]*(1-fu)+open[q+E+1]*fu)*fv;let kk=0;
      if(Math.abs(S[k])<40){const dx=H[i<N-1?k+1:k]-H[i?k-1:k],dz=H[j<N-1?k+N:k]-H[j?k-N:k],slope=Math.hypot(dx,dz)/(2*CELL);kk=slope<0.02?16:Math.min(16,1/slope)*(1-smoothstep(0.25,0.6,slope))}
      s[k*4]=half(-S[k]);s[k*4+1]=half(H[k]);s[k*4+2]=half(o);s[k*4+3]=half(kk)}if((j&127)===127)yield}
  // meters off the middle of the nearest main road, signed so that it filters straight across (99: no road near)
  const way=new Uint16Array(M).fill(half(99)),best=new Float32Array(M).fill(99);
  const lay=(pts,w,closed,wide)=>{for(let i=1;i<pts.length+(closed?1:0);i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i%pts.length],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,l=Math.sqrt(l2),R=22;
    const i0=Math.max(0,(Math.min(ax,bx)-R-WORLD.x0)/CELL|0),i1=Math.min(N-1,(Math.max(ax,bx)+R-WORLD.x0)/CELL|0),j0=Math.max(0,(Math.min(az,bz)-R-WORLD.z0)/CELL|0),j1=Math.min(N-1,(Math.max(az,bz)+R-WORLD.z0)/CELL|0);
    for(let y=j0;y<=j1;y++)for(let x=i0;x<=i1;x++){const px=WORLD.x0+(x+0.5)*CELL-ax,pz=WORLD.z0+(y+0.5)*CELL-az,t=clamp((px*dx+pz*dz)/l2,0,1),d=Math.hypot(px-dx*t,pz-dz*t),k=y*N+x;
      // scaled so that the edge of every road reads as 8
      const q=d*8/(w/2);if(d<R&&q<best[k]){best[k]=q;way[k]=half((px*dz-pz*dx>0?1:-1)*q)}}}};
  lay(RING,RING_W,true);for(const r of ROADS)lay(r.pts,r.w,false);
  yield;
  const lane=yield*laneGrid(P);yield;
  // fields: open land beyond the West Wall
  const Q=N/4,field=new Uint8Array(Q*Q*2),pave=new Uint8Array(Q*Q*4);
  for(let j=0;j<Q;j++){for(let i=0;i<Q;i++){const x=WORLD.x0+(i+0.5)*CELL*4,z=WORLD.z0+(j+0.5)*CELL*4,k=(j*Q+i)*2;field[k]=westOfWall(x,z)?255:0;
    // the slums and the far south arm have earth lanes, not cobbles
    const kind=districtAt(P.seed,x,z);field[k+1]=kind==='slum'||kind==='south'?255:0;
    const t_=PAVING[kind],o=(j*Q+i)*4;for(let c=0;c<3;c++)pave[o+c]=t_[c]*128;pave[o+3]=t_[3]*255}if((j&31)===31)yield}
  const all=yield*atlasOf(P,H,s),t=(a,f,type,o)=>dataTex(a,N,N,f,type,o);
  return {
    height:onlyOnCard(dataTex(all.height,ATLAS.w,ATLAS.h,THREE.RedFormat,THREE.FloatType)),grad:onlyOnCard(t(g,THREE.RGFormat,THREE.HalfFloatType,mip)),shore:onlyOnCard(dataTex(all.shore,ATLAS.w,ATLAS.h,THREE.RGBAFormat,THREE.HalfFloatType)),
    cover:t(P.cover,THREE.RGBAFormat,THREE.UnsignedByteType,mip),road:t(P.road,THREE.RGFormat,THREE.UnsignedByteType,mip),glow:t(P.glow,THREE.RedFormat,THREE.UnsignedByteType,mip),
    way:t(way,THREE.RedFormat,THREE.HalfFloatType),lane:t(lane,THREE.RGBAFormat,THREE.HalfFloatType,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),field:dataTex(field,Q,Q,THREE.RGFormat,THREE.UnsignedByteType),pave:dataTex(pave,Q,Q,THREE.RGBAFormat,THREE.UnsignedByteType),
  };
}
export function planMaps(P){const it=planMapSteps(P);for(;;){const r=it.next();if(r.done)return r.value}}

// per quarter: paving tint (times 0.5 in the texture) and kind: 0 cobbles only, 0.5 both, 1 slabs
const PAVING={old:[1.12,0.90,0.70,0],gate:[1.02,0.98,0.90,0.5],harbor:[0.82,0.93,1.10,0],shipyard:[0.72,0.64,0.55,0.25],noble:[1.30,1.28,1.24,1],college:[0.92,1.06,0.90,1],
  arena:[1.18,0.76,0.62,0],market:[1.22,0.98,0.76,1],slum:[0.66,0.57,0.46,0],smith:[0.60,0.57,0.56,0.25],villa:[1.20,1.04,0.82,0.5],south:[1.14,1.05,0.76,0.25],common:[1.0,1.0,1.0,0.5]};
const VS=half=>`${CLIP(half)}
uniform vec3 uCamPos;uniform sampler2D uGrad,uCover;${HGT}${NOISE}
out vec3 vP;out vec2 vB;
void main(){float c;vec2 p=clamp(clipXZ(position,uGridAt,c),vec2(${WORLD.x0}.0,${WORLD.z0}.0),vec2(${WORLD.x0+WORLD.size}.0,${WORLD.z0+WORLD.size}.0));vec3 q=vec3(p.x,groundH(p),p.y);   // (beyond the city's square the country has its own land: country/ground.js)
  // break a cliff face out of the smooth height map: push it in and out by ledges and ribs
  vec2 s=textureLod(uGrad,(p-${V4}.xy)/${V4}.z+0.5,0.0).rg;float k=max(smoothstep(1.0,2.4,length(s)),0.22*smoothstep(0.62,0.95,length(s)))*step(c,6.0);
  // in the town, where people walk along the foot of it, hardly at all
  k*=mix(1.0,0.07,smoothstep(0.02,0.12,textureLod(uCover,(p-${V4}.xy)/${V4}.z+0.5,4.0).r));
  // (the noise is read at world positions, never along the slope's own direction: that turns too fast to measure along)
  if(k>0.0){vec2 n=normalize(-s),w=p+q.y*vec2(0.31,0.19);float a=in2(w*0.07)-0.5,e=in2(p*0.027+q.y*vec2(0.007,0.005)+3.0)-0.5;q.xz+=n*((a+0.5)*2.2+(e+0.5)*5.0)*k*0.85;}   // outward only: a hollow under the flat top would open a slot
  vP=q;vB=p;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.0);}`;

// Streets: laid along their own middle line, courses across it. laneAt gives meters along (x) and across (y), the half width (z, 0: none) and the
// street's direction; pave() dresses it: k 0 round setts, 1 dressed slabs; up: how steeply it climbs
const LANE=`uniform highp sampler2D uLane;
float laneAt(vec2 p,out vec2 sd,out vec2 dir){
  vec2 org=${V4}.xy-${V4}.z*0.5,c=(p-org)/${CELL.toFixed(1)}-0.5;ivec2 b=ivec2(floor(c));float best=1e3,hw=0.0;sd=vec2(0.0);dir=vec2(1.0,0.0);
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){ivec2 q=clamp(b+ivec2(i,j),ivec2(0),ivec2(${N-1}));vec4 t=texelFetch(uLane,q,0);if(t.a<=0.0)continue;
    vec2 r=p-org-(vec2(q)+0.5)*${CELL.toFixed(1)},u=vec2(cos(t.g),sin(t.g));float d=t.r+r.y*u.x-r.x*u.y,e=abs(d)-t.a;if(e<0.0)e=-100.0*t.a+abs(d);if(e<best){best=e;hw=t.a;sd=vec2(t.b+dot(r,u),d);dir=u;}}
  return hw;}
// how much of a pixel w wide lies over a line of half width h at distance x
float seamAt(float x,float h,float w){return clamp((h-x)/max(w,1e-4)+0.5,0.0,1.0)*min(1.0,2.0*h/max(w,1e-4)+0.15);}
struct Pave{vec3 c;vec2 n;float ao,ro;};
Pave pave(vec2 sd,float hw,vec2 dir,vec2 w,vec3 base,float k,float up,float n2,float nf,vec2 xz){
  float ax=abs(sd.y),wide=step(2.5,hw);Pave P;
  // laid by hand: the courses waver, a different way each few meters, and sag to the gutter
  float wob=(in2(xz*0.33)-0.5)*0.16+(in2(xz*1.1+7.0)-0.5)*0.05;
  float edge=smoothstep(hw-0.40,hw-0.38,ax),gutx=mix(ax,abs(ax-(hw-0.72)),wide),gw=mix(0.20,0.17,wide),gut=1.0-smoothstep(gw-0.02,gw,gutx);
  // steep streets are laid as a cordonata: long ramped treads, each held by a proud riser stone
  float cord=smoothstep(0.105,0.125,up)*(1.0-gut),ch=mix(0.21,0.42,k),cw=mix(0.24,0.62,k);
  if(gut>0.5||edge>0.5){ch=mix(0.63,0.84,edge);cw=8.0;}
  float s=sd.x+wob*(1.0-gut)*(1.0-edge)*(1.0-0.8*cord),row=floor(s/ch),fs=fract(s/ch),rid=mod(row,floor(${COURSES.toFixed(2)}/ch+0.5));
  float jog=h22(vec2(rid,floor(hw*7.0))).x,wd=cw*(0.82+0.42*h22(vec2(rid,31.0)).y),a=(sd.y+(in2(xz*0.9+3.0)-0.5)*0.05)/wd+jog,col=floor(a),fa=fract(a);if(gut>0.5||edge>0.5){col=sign(sd.y)*7.0+edge*3.0;fa=0.5;wd=1.0;}
  vec2 id=vec2(rid,col)+floor(hw*13.0);vec2 h1=h22(id+11.0),h2_=h22(id+47.0);
  float es=min(fs,1.0-fs)*ch,ea=min(fa,1.0-fa)*wd,jw=mix(0.017,0.011,k)*(0.7+0.9*h2_.y);
  // each axis is filtered by itself: seen along the street the joints that run with it stay when the others have closed up
  float js=seamAt(es,jw,w.x),ja=gut>0.5||edge>0.5?0.0:seamAt(ea,jw,w.y),jt=max(js,ja),near=smoothstep(ch*0.75,ch*0.2,w.x)*smoothstep(cw*0.75,cw*0.2,w.y);
  // stone by stone: shade, a few of another bed, worn hollows, chipped corners
  vec3 st=base*(1.0+(h1.x-0.5)*mix(0.62,0.52,k)*near)*mix(vec3(1.0),vec3(1.08,0.97,0.86),step(0.72,h1.y)*near)*mix(vec3(1.0),vec3(0.78,0.80,0.83),step(0.86,h2_.x)*near);
  float grit=in2(xz*31.0),pit=in2(xz*11.0+h1*9.0);st*=1.0+((grit-0.5)*0.34+(pit-0.5)*0.30)*smoothstep(0.06,0.012,max(w.x,w.y))+(in2(xz*3.7+h1*20.0)-0.5)*0.34*near;
  // relief: crowns rounded over the joints, every stone set a little askew
  float rnd=mix(0.080,0.045,k),bs=(1.0-smoothstep(0.0,rnd,es))*(fs<0.5?-1.0:1.0),ba=(1.0-smoothstep(0.0,rnd,ea))*(fa<0.5?-1.0:1.0);if(gut>0.5||edge>0.5)ba=0.0;
  vec2 n=(vec2(bs,ba)*mix(1.15,0.95,k)+(h2_-0.5)*mix(0.42,0.30,k)+(vec2(pit,in2(xz*11.0+4.0))-0.5)*0.55*smoothstep(0.04,0.01,max(w.x,w.y)))*near;
  // what gathers in the joints: earth where feet fall, moss by the walls and in the shade of the gutter
  float foot=smoothstep(hw,hw*0.35,ax+(n2-0.5)*1.3),moss=smoothstep(0.56,0.84,n2*0.75+(1.0-foot)*0.42);vec3 dirt=mix(base*0.33,vec3(0.062,0.080,0.026)*(0.7+0.7*nf),moss*0.75);
  vec3 c=mix(st,dirt,jt*0.92);float ao=mix(1.0,0.42,jt);ao*=1.0-0.22*near*(1.0-smoothstep(0.0,rnd*1.6,min(es,ea)));
  // a green film over whole stones at the foot of the walls; the middle polished pale by feet
  c=mix(c,c*vec3(0.70,0.76,0.52),smoothstep(0.60,0.85,moss*(1.0-foot)+(nf-0.5)*0.25)*0.5);c*=mix(0.80,1.10,foot);
  // wheel tracks, sunk and dark with a bright lip
  float ro=mix(0.80,0.68,k)-0.10*foot,rx=(ax-0.74-(in2(xz*0.21)-0.5)*0.16),rut=wide*exp(-rx*rx/0.0085)*(0.55+0.45*in2(xz*0.35+sign(sd.y)));c*=1.0-0.34*rut;n.y+=wide*sign(sd.y)*rx*8.0*exp(-rx*rx/0.0085)*0.42;ro-=0.14*rut;
  // the gutter: a sunk course, wet along its bottom
  float gin=mix(sd.y,sign(sd.y)*(ax-(hw-0.72)),wide),gd=exp(-gin*gin/(gw*gw*0.8));c*=1.0-0.42*gd;ao*=1.0-0.30*gd;n.y-=gin/gw*0.75*gd;ro=mix(ro,0.34,gd*smoothstep(0.40,0.62,in2(xz*0.4)+0.12));
  // now and then a drain, a pierced stone in the gutter
  float dq=mod(sd.x,${COURSES.toFixed(2)})-7.1;if(abs(dq)<0.30&&gutx<0.20&&h22(vec2(floor(xz.x/19.0),floor(xz.y/19.0))).x<0.6){float slot=smoothstep(0.018,0.030,abs(fract(dq/0.12)-0.5)*0.12);float rim=step(0.24,abs(dq))+step(0.15,gutx);c=rim>0.0?base*0.62:mix(vec3(0.006),base*0.5,1.0-slot);n*=0.3;ro=0.6;}
  // the edge stones: long, pale, a finger higher than the paving
  c=mix(c,base*mix(1.12,1.24,h1.x)*(1.0-0.5*js),edge*(1.0-0.35*moss));float lip=exp(-pow((ax-(hw-0.39))/0.028,2.0));c*=1.0-0.45*lip*smoothstep(0.09,0.02,w.y);n.y-=sign(sd.y)*lip*0.9*smoothstep(0.09,0.02,w.y);
  // the risers of a cordonata: every third course (${(COURSES/12).toFixed(2)} m) a long stone stands proud, its tread worn below it
  if(cord>0.001){float T=${(COURSES/12).toFixed(3)},f=fract(sd.x/T)*T,nose=clamp((0.17-f)/max(w.x,0.01)+0.5,0.0,1.0)*(1.0-edge),fall=exp(-max(f-0.17,0.0)/0.16)*step(0.17,f);float lh=h22(vec2(floor(sd.x/T),floor(sd.y/0.9+jog))).x;
    c=mix(c,base*(1.18+0.22*lh),nose*cord);c*=1.0-(0.42*fall+0.10*(1.0-nose)*smoothstep(0.4,0.0,f))*cord*(1.0-edge);ao*=1.0-0.3*fall*cord;n.x+=(-0.55*nose+0.35*fall)*cord*(1.0-edge)*smoothstep(0.5,0.1,w.x);}
  P.c=c;P.n=dir*n.x+vec2(-dir.y,dir.x)*n.y;P.ao=ao;P.ro=clamp(ro,0.2,0.95);return P;}`;

const FS=`${NOISE}${LIGHT}${SHORE}${NOISE_PIC}${HGT}${GLOW_GLSL}
uniform sampler2D uGrad,uCover,uRoad,uWay,uField,uPave,uCaustic;uniform vec4 uSq,uFore;uniform vec2 uSqHalf,uForeHalf;uniform sampler2DArray tCol,tNor;in vec3 vP;in vec2 vB;
${MATS_GLSL}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// rounded stones: x meters to the joint, y a number of its own, zw toward the nearest joint
vec4 stones(vec2 p,float jit){vec2 i=floor(p),f=fract(p);vec2 a=vec2(8.0),b=vec2(8.0),id=vec2(0.0);float da=9.0,db=9.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g),r=g+0.5+(o-0.5)*jit-f;float d=dot(r,r);if(d<da){db=da;b=a;da=d;a=r;id=i+g;}else if(d<db){db=d;b=r;}}
  vec2 n=normalize(b-a+1e-5);return vec4(dot(0.5*(a+b),n),h22(id+17.0).x,n);}
${LANE}
float band1(float x,float a,float b){float w=fwidth(x)+1e-4;return clamp((x-a)/w+0.5,0.0,1.0)*clamp((b-x)/w+0.5,0.0,1.0);}
void main(){
  // what the ground is, is read where the face was before it was broken out (vB), not where it ended up
  vec3 p=vP;vec2 u=(vB-${V4}.xy)/${V4}.z+0.5;vec3 V=normalize(uCamPos-p);float dist=length(uCamPos-p),px=length(fwidth(p.xz))+1e-4;
  vec2 g=texture(uGrad,u).rg;vec3 N=normalize(vec3(-g.x,1.0,-g.y));vec4 cv=texture(uCover,u);vec2 rd=texture(uRoad,u).rg;
  float slope=length(g),nz=ifb(p.xz*0.11),nf=ifb(p.xz*0.9),n0=ifb(p.xz*0.013),h=p.y,hw=h-uTide;
  vec4 sh=shoreAt(p.xz);
  float n2=ifb(p.xz*0.23+17.0),town=smoothstep(0.12,0.4,cv.r)*(1.0-smoothstep(0.3,0.7,cv.g))*(1.0-cv.b);
  // on open hillsides the bones of the hill come through in ledges, patch by patch
  float rock=clamp(smoothstep(0.75,1.25,slope+(nf-0.5)*0.4+max(nz-0.42,0.0)*1.3*(1.0-town)+0.08)+cv.a*(0.9+(nf-0.5)),0.0,1.0);
  // in the town a bank as steep as that is held by a dry-stone wall
  float wall=smoothstep(0.46,0.56,slope+(n2-0.5)*0.12)*town*(1.0-cv.a)*smoothstep(2.0,3.0,h);rock*=1.0-wall;
  // cliffs hide the paving's edge, so the steep faces of quays stay bare stone
  // (the edge of the paving is broken, stone by stone, not the grid's own ramp)
  float pr=clamp(cv.r*1.04,0.0,1.0),paved=clamp(pr+((nf-0.5)*0.55+(n2-0.5)*0.5)*smoothstep(0.02,0.25,pr)*smoothstep(0.98,0.8,pr),0.0,1.0)*(1.0-rock)*(1.0-wall);
  // nobody paves a bank: too steep for a street or a stair, it is turf
  paved*=1.0-smoothstep(0.42,0.6,slope+(nf-0.5)*0.2);
  // and a yard that slopes grows over, but for the ways trodden across it
  float tread=smoothstep(0.075,0.02,abs(ifb(p.xz*0.052+5.0)-0.5)+(nf-0.5)*0.03);
  paved*=1.0-smoothstep(0.10,0.24,slope+(n2-0.5)*0.12)*(1.0-smoothstep(0.52,0.7,pr))*(1.0-0.75*tread);
  float beach=smoothstep(2.3+(nz-0.5)*1.8,1.1+(nz-0.5)*1.8,hw+0.4*(nf-0.5))*(1.0-smoothstep(0.02,0.3,paved))*(1.0-smoothstep(0.5,0.9,slope))*smoothstep(-70.0,-30.0,sh.r)*(1.0-smoothstep(0.1,0.6,cv.g)*smoothstep(-9.0,-22.0,sh.r+(nf-0.5)*8.0));
  // the white sand runs well back from the water, to where the woods take over
  beach=max(beach,(1.0-smoothstep(27.0,37.0,-sh.r+(nz-0.5)*16.0+(nf-0.5)*7.0))*(1.0-smoothstep(3.2,4.4,hw))*(1.0-smoothstep(0.02,0.15,paved))*(1.0-smoothstep(0.35,0.6,slope))*(1.0-smoothstep(0.55,0.9,cv.b))*(1.0-smoothstep(0.02,0.2,cv.g)));
  float main=smoothstep(0.93,0.985,rd.r)*(1.0-rock),marble=smoothstep(0.35,0.65,rd.g)*(1.0-rock);
  // open ground: turf, with dry earth showing through and the gardens greener
  Mat m=pick2(${LAYER.turf},p.xz,2.6);float bh=m.h;
  // mown and trodden: mostly its own average color, so it reads as grass and not as carpet
  {vec3 av=textureLod(tCol,vec3(0.37,0.61,float(${LAYER.turf})),10.0).rgb;m.c=mix(av*av,m.c,mix(mix(0.32,0.18,cv.g),0.85,smoothstep(26.0,5.0,dist)));m.n*=mix(0.35,0.9,smoothstep(16.0,4.0,dist));}
  m.c*=mix(vec3(1.10,0.98,0.72),vec3(0.86,0.98,0.66),clamp(cv.g*1.3+(n0-0.5)*1.6,0.0,1.0))*(0.8+0.45*nz)*(0.86+0.28*ifb(p.xz*0.37+3.0));
  {Mat e=pick2(${LAYER.sand},p.xz,1.9);e.c*=mix(vec3(0.30,0.27,0.215),vec3(0.43,0.39,0.31),nz);mixM(m,bh,e,clamp(smoothstep(0.52,0.74,ifb(p.xz*0.07+31.0))*(1.0-cv.g)+(1.0-cv.g)*(1.0-cv.b)*0.25,0.0,0.9)*(1.0-0.85*smoothstep(0.35,0.65,slope)),1.0);}
  // close by it stands in clumps, dry stalks among the green, with bare soil between them
  if(dist<34.0){float k=smoothstep(34.0,10.0,dist),cl=ifb(p.xz*2.7+13.0),bl=in2(p.xz*vec2(23.0,31.0)+cl*3.0),soil=smoothstep(0.55,0.68,ifb(p.xz*1.3+44.0)+(bl-0.5)*0.16)*(1.0-cv.g*0.8);
    m.c*=mix(1.0,0.62+0.62*smoothstep(0.3,0.7,cl)*(0.6+0.8*bl),k);m.c=mix(m.c,m.c*vec3(1.22,1.12,0.85),smoothstep(0.62,0.8,bl)*k*0.5);m.c=mix(m.c,vec3(0.165,0.135,0.10)*(0.7+0.7*bl),soil*k*0.8);m.n+=(vec2(in2(p.xz*9.0),in2(p.xz*9.0+5.0))-0.5)*0.5*k;}
  if(cv.g>0.3&&dist<60.0){vec2 q=p.xz*3.0,i=floor(q);float f=step(0.93,h22(i).x)*smoothstep(0.34,0.14,length(fract(q)-0.5-(h22(i+4.0)-0.5)*0.4))*smoothstep(0.55,0.72,ifb(p.xz*0.28))*smoothstep(60.0,20.0,dist);
    m.c=mix(m.c,h22(i+9.0).x>0.66?vec3(0.75,0.72,0.62):h22(i+9.0).x>0.33?vec3(0.55,0.09,0.05):vec3(0.75,0.45,0.04),f*cv.g);}
  // ways trodden across the greens, and hollows where the grass stands dark and rank
  {float way=smoothstep(0.034,0.012,abs(ifb(p.xz*0.021+63.0)-0.5)+(nf-0.5)*0.022)*smoothstep(0.3,0.6,cv.g)*(1.0-cv.b)*(1.0-beach);
    m.c*=mix(vec3(1.0),vec3(0.60,0.74,0.62),smoothstep(0.55,0.75,n2*0.55+n0*0.5)*0.75);m.c=mix(m.c,mix(vec3(0.20,0.15,0.10),vec3(0.34,0.27,0.19),nf),way*0.85);}
  // a slope is not a lawn: little treads worn along the contour, scars where the turf has slid, stones washed out of them, scrub in the hollows
  {float st=smoothstep(0.10,0.26,slope)*(1.0-cv.b*0.6)*(1.0-beach);if(st>0.01){
      float w=h/0.95+(nz-0.5)*3.2+(n2-0.5)*1.3,fw_=fwidth(w),f=fract(w),lip=smoothstep(0.0,0.1,f)*smoothstep(0.52,0.26,f)*smoothstep(0.8,0.25,fw_)*smoothstep(0.36,0.6,ifb(p.xz*0.085+40.0)),
        scar=smoothstep(0.60,0.72,n2*0.6+nf*0.25+(nz-0.5)*0.5+slope*0.32+0.02),dirt=clamp(max(lip*0.7,scar),0.0,1.0)*st;
      Mat e=pick2(${LAYER.sand},p.xz,1.4);vec3 ec=e.c*mix(vec3(0.24,0.175,0.115),vec3(0.42,0.33,0.225),clamp(nf*1.2-0.1,0.0,1.0));
      if(dist<70.0){Mat q=pick2(${LAYER.pebble},p.xz,0.9);ec=mix(ec,q.c*vec3(0.78,0.7,0.58),smoothstep(0.5,0.68,nf+scar*0.12)*0.75*smoothstep(70.0,30.0,dist));}
      m.c=mix(m.c,ec,dirt*0.88);m.n+=vec2(g)*(smoothstep(0.42,0.55,f)-lip)*0.5*st*smoothstep(0.5,0.1,fw_);
      // dry grass on the crests, dark scrub below
      m.c*=mix(vec3(1.0),mix(vec3(0.62,0.74,0.55),vec3(1.38,1.16,0.80),smoothstep(0.36,0.66,nz*0.6+n2*0.4)),st*(1.0-dirt));}}
  // fields beyond the wall: a patchwork with furrows
  float fld=texture(uField,u).r*(1.0-cv.b)*(1.0-rock)*(1.0-beach);
  if(fld>0.01){mat2 R=mat2(0.95,-0.31,0.31,0.95);vec2 q=R*p.xz/vec2(64.0,46.0);q.x+=h22(vec2(floor(q.y),3.0)).x*3.0;vec2 i=floor(q),f=fract(q);float k=h22(i).x,a=h22(i+5.0).x<0.5?1.0:0.0;
    vec3 c=k<0.3?vec3(0.30,0.22,0.07):k<0.55?vec3(0.09,0.15,0.03):k<0.75?vec3(0.16,0.17,0.04):k<0.9?vec3(0.13,0.075,0.04):vec3(0.24,0.12,0.05);
    float fu=mix(0.5,abs(fract(mix((R*p.xz).x,(R*p.xz).y,a)/2.2)-0.5)*2.0,smoothstep(1.4,0.4,px));c*=(0.72+0.55*fu)*(0.8+0.45*nf);
    float hedge=1.0-smoothstep(0.012,0.03,min(min(f.x,1.0-f.x)*1.4,min(f.y,1.0-f.y)));c=mix(c,vec3(0.025,0.055,0.012)*(0.6+0.9*nf),hedge);m.c=mix(m.c,c,fld*0.94);}
  // woods floor
  if(cv.b>0.01){Mat l=pick2(${LAYER.litter},p.xz,1.7);{vec3 av=textureLod(tCol,vec3(0.37,0.61,float(${LAYER.litter})),10.0).rgb;l.c=mix(av*av,l.c,0.5);}l.c*=vec3(0.55,0.62,0.45);mixM(m,bh,l,clamp(cv.b*1.2+(nf-0.5)*0.6,0.0,1.0),1.0);Mat ms=pick(${LAYER.moss},p.xz/2.1);mixM(m,bh,ms,smoothstep(0.52,0.78,ifb(p.xz*0.23+9.0))*0.7*cv.b,0.8);}
  // white sand, its wind ripples, pebbles on the rocky stretches and the line the last high water left
  if(beach>0.002){Mat s=pick2(${LAYER.sand},p.xz,2.2);s.c=mix(s.c,vec3(dot(s.c,vec3(0.33))),0.3)*vec3(1.30,1.30,1.30)*(0.93+0.09*nz+0.05*in2(p.xz*1.3));
    if(hw<0.3){Mat r=pick2(${LAYER.ripple},p.xz,3.4);float w=smoothstep(-0.25,-0.8,hw+nf*0.3);s=Mat(mix(s.c,r.c*vec3(1.0,1.05,1.0),w),mix(s.h,r.h,w),mix(s.n,r.n*0.8,w),0.9,mix(s.a,r.a,w));}
    float dry=smoothstep(0.55,1.1,hw+0.3*(nf-0.5))*smoothstep(30.0,8.0,dist),rw=in2(p.xz*0.7)*2.6+in2(p.xz*2.3)*0.5,rp=(p.x*0.42+p.z*0.91)*44.0+rw*6.0;s.n+=vec2(0.42,0.91)*cos(rp)*0.075*dry*smoothstep(0.35,0.65,in2(p.xz*0.23+5.0));
    float wl=hw-0.46-0.14*(in2(p.xz*0.16)-0.5)-0.08*(nf-0.5),wr=exp(-wl*wl/0.0009);vec2 wq=p.xz+vec2(in2(p.xz*5.0),in2(p.xz*5.0+9.0))*0.05;wr*=smoothstep(0.52,0.66,in2(wq*vec2(17.0,34.0))*0.5+in2(wq.yx*vec2(24.0,58.0))*0.45)*smoothstep(0.3,0.55,in2(p.xz*0.5+8.0));s.c=mix(s.c,vec3(0.10,0.07,0.035),clamp(wr,0.0,1.0)*0.8);
    float peb=smoothstep(0.58,0.74,ifb(p.xz*0.045+2.0));if(peb>0.01){Mat q=pick2(${LAYER.pebble},p.xz,1.3);mixM(s,s.h,q,peb*(0.45+0.5*smoothstep(0.9,0.2,hw)),1.0);}
    mixM(m,bh,s,beach,0.35);}
  float ro=m.r,film=0.0,ao=m.a*mix(1.0,0.6,cv.b*(1.0-beach));vec2 bump=m.n*(0.35+0.5*smoothstep(40.0,6.0,dist));vec3 al=m.c;
  // ---- paving: pale flagstones in the streets (cover near 1), packed cobbles in yards and lanes (about 0.65), bare earth where it thins out.
  // Each kind fades to its own average color before its stones get too small to draw
  float lane=texture(uField,u).g*smoothstep(0.35,0.6,ifb(p.xz*0.05)+0.12);
  // each quarter paves its own way: a color, and cobbles (a 0), a mix, or slabs right across (a 1)
  vec4 pv=texture(uPave,u);float slabs=clamp(pv.a*2.0-1.0,0.0,1.0),cobbles=clamp(1.0-pv.a*2.0,0.0,1.0);
  float earth=smoothstep(0.03,0.22,paved)*(1.0-beach),cob=smoothstep(0.34,0.62,paved+(nf-0.5)*0.1)*(1.0-0.92*lane),flag=max(smoothstep(0.70,0.92,paved+(nf-0.5)*0.08)*(1.0-cobbles),cob*slabs)*(1.0-lane);
  if(earth>0.001){Mat s=pick2(${LAYER.sand},p.xz,2.0);float dm=ifb(p.xz*0.42+7.0),df=ifb(p.xz*3.1+2.0);vec3 c=s.c*mix(vec3(0.20,0.155,0.105),vec3(0.36,0.29,0.21),smoothstep(0.25,0.75,dm*0.6+df*0.4));
    float peb=smoothstep(0.55,0.75,ifb(p.xz*0.8+21.0));if(dist<40.0){Mat q=pick(${LAYER.pebble},p.xz/1.1);c=mix(c,q.c*vec3(0.74,0.68,0.58),peb*0.7);}
    // grass keeps hold in it wherever feet do not fall
    float gr=smoothstep(0.47,0.60,n2*0.62+df*0.38+(0.45-paved)*0.22-tread*0.3);c=mix(c,m.c,gr*0.85);
    al=mix(al,c,earth);bump=mix(bump,s.n*0.5+(vec2(ifb(p.xz*3.1+vec2(2.12,2.0)),ifb(p.xz*3.1+vec2(2.0,2.12)))-df)*2.0,earth);ro=mix(ro,0.95,earth);ao=mix(ao,1.0,earth);}
  // stones lying about on whatever is not paved, some sunk to their crowns
  if(dist<42.0){float open=(1.0-beach)*(1.0-cob)*(1.0-cv.g*0.85)*(1.0-rock)*(1.0-main)*(1.0-marble)*smoothstep(42.0,24.0,dist);if(open>0.02)for(int n=0;n<2;n++){float z=n==0?0.62:0.23;vec2 q=p.xz/z+float(n)*17.0,i=floor(q);vec2 h2=h22(i+5.0),h3=h22(i+23.0);
    vec2 d=fract(q)-0.5-(h2-0.5)*0.5;d=mat2(0.8,0.6,-0.6,0.8)*d*vec2(1.0,1.0+h3.y*0.7);float l=length(d),rr=(0.07+0.19*h3.x*h3.x)*(0.55+0.9*in2(d/max(l,0.01)*1.7+h2*40.0)),on=step(0.80-0.34*smoothstep(0.48,0.66,n2),h2.x*0.6+h3.y*0.4+0.1)*open;
    al=mix(al,al*0.55,smoothstep(rr*1.5,rr*0.9,l)*on);float in_=smoothstep(rr,rr*0.82,l)*on;al=mix(al,mix(vec3(0.27,0.235,0.18),vec3(0.21,0.20,0.18),step(0.6,h3.x))*(0.6+0.55*h2.y)*(0.72+0.5*in2(p.xz*31.0)),in_*0.92);bump=mix(bump,d/max(l,0.01)*smoothstep(0.0,rr,l)*0.9,in_);}}
  if(cob>0.001&&flag<0.999&&main<0.999&&marble<0.999){float size=0.215,fade=smoothstep(size*0.7,size*0.2,px);vec3 base=mix(vec3(0.17,0.145,0.115),vec3(0.27,0.225,0.165),smoothstep(0.3,0.7,nz))*(1.0+(h22(floor(p.xz/vec2(4.3,3.1)+(n2-0.5)*0.8)+3.0).x-0.5)*0.30*smoothstep(3.0,0.8,px));
    vec3 c=base*(0.86+0.28*n0);vec2 nn=vec2(0.0);float a=0.9;
    if(fade>0.001){vec4 s=stones(p.xz/size,0.7);float jn=0.05+0.10*in2(p.xz*2.3),j=smoothstep(jn*0.35,jn,s.x),pt=in2(p.xz*13.0+s.y*40.0);vec3 k=base*(0.70+0.62*s.y)*mix(vec3(1.0),vec3(1.07,0.98,0.89),step(0.7,fract(s.y*7.3)))*(1.0+((pt-0.5)*0.34+(in2(p.xz*33.0)-0.5)*0.30)*smoothstep(0.06,0.012,px));
      c=mix(c,mix(base*0.36,k*(0.9+0.2*nf),j),fade);c=mix(c,vec3(0.060,0.076,0.026)*(0.7+0.7*nf),(1.0-j)*smoothstep(0.56,0.74,n2)*fade*0.8);nn=(s.zw*(1.0-smoothstep(0.0,0.40,s.x))*1.05+(vec2(fract(s.y*31.7),fract(s.y*57.3))-0.5)*0.42+(vec2(pt,in2(p.xz*13.0+9.0))-0.5)*0.5*smoothstep(0.04,0.01,px))*fade;a=mix(a,(0.48+0.52*j)*(0.82+0.18*smoothstep(0.0,0.3,s.x)),fade);
      // the edge gives out a stone at a time, never as a blur
      cob=mix(cob,step(0.08+0.84*fract(s.y*13.7),cob),smoothstep(0.2,0.8,fade));}
    c*=1.0-0.25*smoothstep(0.55,0.8,ifb(p.xz*0.31+4.0));al=mix(al,c,cob);bump=mix(bump,nn,cob);ro=mix(ro,0.72,cob);ao=mix(ao,a,cob);}
  if(flag>0.001&&main<0.999&&marble<0.999){
    // courses of pale limestone slabs, each its own shade; patches of relaid stone give the street a grain that carries far
    vec2 q=mat2(0.95,-0.31,0.31,0.95)*p.xz;q.y/=0.46;float row=floor(q.y);q.x=q.x/0.7+h22(vec2(row,7.0)).x;vec2 i=vec2(floor(q.x),row),f=vec2(fract(q.x),fract(q.y));
    float fade=smoothstep(0.55,0.14,px),k=h22(i).x,e=min(min(f.x,1.0-f.x)*0.7,min(f.y,1.0-f.y)*0.46);
    vec2 bi=floor(mat2(0.95,-0.31,0.31,0.95)*p.xz/vec2(3.8,5.0));float blk=h22(bi+41.0).x,far2=smoothstep(3.0,0.8,px);
    vec3 base=mix(vec3(0.27,0.235,0.18),vec3(0.39,0.34,0.265),smoothstep(0.3,0.7,nz*0.6+n2*0.4))*(0.86+0.28*n0)*(1.0+(blk-0.5)*0.34*far2)*mix(vec3(1.0),vec3(1.07,0.93,0.80),step(0.72,fract(blk*7.7))*far2);
    vec3 c=base;float a=0.95;vec2 nn=vec2(0.0);
    if(fade>0.001){float j=smoothstep(0.006,0.035,e);vec3 s=base*(0.76+0.48*k)*(0.9+0.2*ifb(p.xz*4.0+k*30.0))*mix(vec3(1.0),vec3(1.10,0.96,0.84),step(0.68,fract(k*5.7)))*mix(vec3(1.0),vec3(0.9,0.95,1.04),step(0.8,fract(k*9.3)));
      // here and there a stone gone and packed with cobbles, and grass along the joints out of the way of feet
      float lost=step(0.955,fract(k*17.3));s=mix(s,base*(0.55+0.6*in2(p.xz*17.0)),lost);
      c=mix(base,mix(mix(base*0.38,vec3(0.060,0.076,0.026)*(0.7+0.7*nf),smoothstep(0.56,0.74,n2)*0.8),s,j),fade);flag=mix(flag,step(0.06+0.88*fract(k*23.7),flag),smoothstep(0.2,0.8,fade));nn=((vec2(f.x<0.5?-1.0:1.0,0.0)*(1.0-smoothstep(0.0,0.07,min(f.x,1.0-f.x)*0.7))+vec2(0.0,f.y<0.5?-1.0:1.0)*(1.0-smoothstep(0.0,0.07,min(f.y,1.0-f.y)*0.46)))*0.62+(h22(i+71.0)-0.5)*0.26+(vec2(in2(p.xz*11.0),in2(p.xz*11.0+4.0))-0.5)*0.45*smoothstep(0.04,0.01,px)+(vec2(ifb(p.xz*2.3),ifb(p.xz*2.3+3.0))-0.5)*0.3)*fade;nn=mat2(0.95,0.31,-0.31,0.95)*nn;a=mix(a,0.52+0.48*j,fade);}
    // open floors are laid out in great panels, each framed by a double course of darker stone
    {vec2 pq=abs(fract(mat2(0.95,-0.31,0.31,0.95)*p.xz/vec2(8.4,9.2))-0.5)*vec2(8.4,9.2),ed=vec2(4.2,4.6)-pq;float fr=1.0-smoothstep(0.42,0.46+px,min(ed.x,ed.y));c*=mix(vec3(1.0),vec3(0.70,0.62,0.55),fr*smoothstep(1.6,0.5,px)*max(slabs,pv.a)*0.85);}
    c*=1.0-0.24*smoothstep(0.55,0.8,ifb(p.xz*0.31+4.0));al=mix(al,c,flag);bump=mix(bump,nn,flag);ro=mix(ro,0.62,flag);ao=mix(ao,a,flag);}
  // the streets themselves, laid along their own line
  if(paved>0.2&&marble<0.999){vec2 sd,dir;float hw=laneAt(p.xz,sd,dir);if(hw>0.0){
    float in_=smoothstep(0.10,-0.04,abs(sd.y)-hw+(nf-0.5)*0.12)*smoothstep(0.30,0.5,paved)*(1.0-main)*(1.0-marble)*(1.0-0.93*lane);
    if(in_>0.001){vec2 dx=dFdx(p.xz),dy=dFdy(p.xz),nr=vec2(-dir.y,dir.x),w=vec2(length(vec2(dot(dx,dir),dot(dy,dir))),length(vec2(dot(dx,nr),dot(dy,nr))));float up=abs(dot(g,dir));
      vec3 base=mix(mix(vec3(0.150,0.130,0.105),vec3(0.235,0.200,0.150),smoothstep(0.3,0.7,nz)),mix(vec3(0.235,0.205,0.160),vec3(0.330,0.290,0.225),smoothstep(0.3,0.7,nz*0.6+n2*0.4)),1.0-cobbles)*(0.86+0.28*n0)*(1.0+(h22(floor(vec2(sd.x/3.1,sd.y/1.7)+(n2-0.5)*0.9)+floor(p.xz/31.0)).x-0.5)*0.22*smoothstep(3.0,0.7,px));
      Pave q=pave(sd,hw,dir,w,base,1.0-cobbles,up,n2,nf,p.xz);al=mix(al,q.c,in_);bump=mix(bump,q.n,in_);ro=mix(ro,q.ro,in_);ao=mix(ao,q.ao,in_);cob=max(cob,in_);}}}
  if(earth>0.001&&marble<0.999){
    // the quarter's tint; footpaths worn pale across it, and grime where nobody walks
    float walk=ifb(p.xz*0.045+vec2(11.0)),worn=smoothstep(0.075,0.0,abs(walk-0.5)+(nf-0.5)*0.05),grime=smoothstep(0.52,0.75,ifb(p.xz*0.021+31.0));
    al*=mix(vec3(1.0),mix(mix(vec3(0.95,0.9,0.84),pv.rgb*2.0,0.35),pv.rgb*1.86,max(cob,flag))*(1.0-0.26*grime)*(1.0+0.2*worn),earth);ro=mix(ro,0.55,worn*earth*0.6);}
  if(main>0.001&&marble<0.999){float off=texture(uWay,u).r,ax=abs(off);vec2 sd,dir;float lw_=laneAt(p.xz,sd,dir);
    vec2 dx_=dFdx(p.xz),dy_=dFdy(p.xz),nr_=vec2(-dir.y,dir.x);float wa=length(vec2(dot(dx_,nr_),dot(dy_,nr_))),ws=length(vec2(dot(dx_,dir),dot(dy_,dir))),fade=smoothstep(0.40,0.12,ws)*smoothstep(0.60,0.15,wa);vec3 base=mix(vec3(0.225,0.200,0.165),vec3(0.325,0.290,0.235),smoothstep(0.3,0.7,nz*0.6+n2*0.4));
    // well laid courses of dressed stone, wheel tracks worn into them, a curb and its gutter along each side
    vec2 q=(lw_>0.0?sd.yx:p.xz)+vec2(in2(p.xz*0.35),in2(p.xz*0.35+5.0))*0.07;q.y/=0.42;float row=floor(q.y);q.x=q.x/0.64+h22(vec2(row,13.0)).x;vec2 i=vec2(floor(q.x),row),f=fract(q);
    float k=h22(i+31.0).x,e=min(min(f.x,1.0-f.x)*0.64,min(f.y,1.0-f.y)*0.42),far2=smoothstep(2.6,0.7,px);
    vec3 c=base*(0.9+0.2*n0)*(1.0+(h22(floor(p.xz/vec2(3.1,2.3))+7.0).x-0.5)*0.16*far2);vec2 nn=vec2(0.0);float a=0.94;
    if(fade>0.001){float j=1.0-max(seamAt(min(f.x,1.0-f.x)*0.64,0.011,wa),seamAt(min(f.y,1.0-f.y)*0.42,0.013,ws));vec3 st=c*(0.70+0.60*k)*(0.88+0.24*ifb(p.xz*5.0+k*40.0))*mix(vec3(1.0),vec3(1.09,0.97,0.85),step(0.7,fract(k*6.1)))*mix(vec3(1.0),vec3(0.91,0.96,1.05),step(0.82,fract(k*11.7)));
      // some stones broken across, worn hollow, or taken up and packed with cobbles; dirt packed in the joints, weeds in them by the walls
      float cr=abs(f.x-0.5-(h22(i+53.0).x-0.5)*0.5-(in2(p.xz*7.0)-0.5)*0.14)*0.64;j*=1.0-(1.0-smoothstep(0.004,0.016+px,cr))*step(0.80,h22(i+53.0).y)*0.8;st*=0.86+0.28*in2(p.xz*2.1+k*20.0);st=mix(st,vec3(0.15,0.13,0.105)*(0.7+0.7*in2(p.xz*19.0)),step(0.965,fract(k*17.3)));
      c=mix(c,mix(mix(c*0.44,vec3(0.085,0.095,0.045)*(0.7+0.7*nf),smoothstep(4.6,6.6,ax+(nf-0.5)*2.0)*smoothstep(0.56,0.72,n2)*0.55),st,j),fade);nn=(vec2((f.x<0.5?-1.0:1.0)*(1.0-smoothstep(0.0,0.06,min(f.x,1.0-f.x)*0.64)),(f.y<0.5?-1.0:1.0)*(1.0-smoothstep(0.0,0.06,min(f.y,1.0-f.y)*0.42)))*0.52+(h22(i+71.0)-0.5)*0.17+(vec2(in2(p.xz*11.0),in2(p.xz*11.0+4.0))-0.5)*0.26*smoothstep(0.04,0.01,ws)+(vec2(ifb(p.xz*2.3),ifb(p.xz*2.3+3.0))-0.5)*0.3)*fade;st=vec3(0.0);nn=nr_*nn.x+dir*nn.y;a=mix(a,0.50+0.50*j,fade);}
    float rut=(exp(-pow((ax-1.6-0.12*nz)/0.17,2.0))+exp(-pow((ax-3.3-0.12*nz)/0.17,2.0)))*(1.0-smoothstep(1.0,3.0,px));c*=1.0-0.36*rut*(0.6+0.8*n0);c*=mix(vec3(1.0),vec3(0.66,0.60,0.52),smoothstep(0.56,0.76,ifb(p.xz*0.37+51.0)+(nf-0.5)*0.22)*0.7);
    // the crown swept pale by feet and wheels, the sides dark with dung and dust
    c*=mix(0.70,1.14,smoothstep(6.4,2.2,ax+(nf-0.5)*2.2))*(1.0-0.16*smoothstep(0.55,0.72,n2));
    float gut=band1(ax,5.72,6.08),curb=band1(ax,6.08,6.46),edge=band1(ax,6.46,6.6),crown=1.0-smoothstep(0.03,0.09,ax);
    c=mix(c,base*(0.5+0.18*nf),gut);c=mix(c,vec3(0.54,0.50,0.43)*(0.86+0.26*in2(p.xz*0.9)),curb);c=mix(c,base*0.45,max(edge,crown*0.35));
    al=mix(al,c,main);bump=mix(bump,nn*(1.0-curb),main);ro=mix(ro,0.64-0.14*rut-0.18*gut,main);ao=mix(ao,a*(1.0-0.3*gut),main);}
  if(marble>0.001){vec2 q=p.xz/0.9,i=floor(q),f=fract(q);float e=min(min(f.x,1.0-f.x),min(f.y,1.0-f.y))*0.9,fade=smoothstep(0.5,0.12,px),k=h22(i).x,chk=mod(i.x+i.y,2.0),mkt=0.0;vec2 bmk=vec2(0.0);
    vec3 c=mix(vec3(0.54,0.51,0.45),vec3(0.47,0.44,0.40),chk*fade+0.5*(1.0-fade))*(0.9+0.18*k*fade+0.08*nz);
    vec2 g=abs(fract(p.xz/7.2)-0.5)*7.2;float bd=smoothstep(3.15,3.15+px,max(g.x,g.y))*smoothstep(3.0,0.8,px);c=mix(c,vec3(0.36,0.27,0.22)*(0.9+0.2*k),bd);
    // the great open floors are laid out: the Public Square in rings round its statue, the forecourt along the palace's axis
    for(int n=0;n<2;n++){vec4 a=n==0?uSq:uFore;vec2 h=n==0?uSqHalf:uForeHalf,dd=p.xz-a.xy,l=vec2(a.z*dd.x-a.w*dd.y,a.w*dd.x+a.z*dd.y);if(any(greaterThan(abs(l),h+1.0)))continue;
      float r=length(l),an=atan(l.y,l.x),w=px+0.02,soft=smoothstep(3.0,0.6,px);
      vec3 red=vec3(0.30,0.12,0.075)*(0.85+0.3*k),dark=vec3(0.16,0.15,0.17),gold=vec3(0.55,0.37,0.12)*(0.9+0.2*k),white=vec3(0.66,0.63,0.56);
      #define RING(a_,b_,col) c=mix(c,col,clamp((r-(a_))/w+0.5,0.0,1.0)*clamp(((b_)-r)/w+0.5,0.0,1.0));
      float be=min(h.x-abs(l.x),h.y-abs(l.y));
      c=mix(c,red,band1(be,1.6,3.4));c=mix(c,gold,band1(be,3.8,4.3));c=mix(c,dark,band1(be,1.1,1.6));
      vec2 dq=vec2(fract((abs(l.x)>h.x-3.4?l.y:l.x)/3.0)-0.5,(be-2.5)/3.0);c=mix(c,white,(1.0-smoothstep(0.2,0.2+w/3.0,abs(dq.x)+abs(dq.y)))*band1(be,1.6,3.4)*soft);
      if(n==1){c=mix(c,red,band1(abs(l.x),7.0,8.6));c=mix(c,gold,band1(abs(l.x),8.9,9.3));c=mix(c,c*vec3(0.93,0.88,0.82),band1(abs(l.x),-1.0,7.0));}
      RING(6.6,7.4,dark) RING(12.0,14.2,red) RING(14.6,15.1,gold)
      float star=abs(fract(an*8.0/6.2832)-0.5)*2.0,tip=mix(27.0,15.5,smoothstep(0.0,0.8,star));
      c=mix(c,mod(floor(an*8.0/6.2832),2.0)<0.5?red:dark,clamp((tip-r)/w+0.5,0.0,1.0)*clamp((r-15.6)/w+0.5,0.0,1.0)*0.9);
      RING(29.0,30.6,dark) RING(31.0,31.5,gold)
      if(n==0){RING(44.0,45.6,red) RING(46.0,46.4,gold)
        float sp=abs(fract(an*16.0/6.2832+0.5)-0.5)*6.2832/16.0*r;c=mix(c,red,(1.0-smoothstep(0.45,0.45+w,sp))*clamp((r-31.5)/w+0.5,0.0,1.0)*clamp((44.0-r)/w+0.5,0.0,1.0));
        // paths worn pale and warm from corner to corner
        float path=min(abs(dot(l,normalize(vec2(-h.y,h.x)))),abs(dot(l,normalize(vec2(h.y,h.x)))));c=mix(c,c*vec3(0.86,0.8,0.72),smoothstep(2.6,0.4,path+(nf-0.5)*2.5)*smoothstep(30.0,34.0,r)*0.7);}
      c*=1.0-0.14*smoothstep(0.5,0.8,ifb(p.xz*0.17+2.0));}
    // a market floor: worn slabs in uneven courses, bands of small dark setts between the rows of stalls, and the day's dirt trodden in
    {vec2 sq=abs(vec2(uSq.z*(p.x-uSq.x)-uSq.w*(p.z-uSq.y),uSq.w*(p.x-uSq.x)+uSq.z*(p.z-uSq.y)))-uSqHalf,fo=abs(vec2(uFore.z*(p.x-uFore.x)-uFore.w*(p.z-uFore.y),uFore.w*(p.x-uFore.x)+uFore.z*(p.z-uFore.y)))-uForeHalf;
    float mk=step(1.0,min(max(sq.x,sq.y),max(fo.x,fo.y)))*step(pv.r,0.62);
    if(mk>0.0){float row=floor(p.z/0.58),wd=0.78+0.5*h22(vec2(row,3.0)).x,sx=p.x/wd+h22(vec2(row,9.0)).y;vec2 id=vec2(floor(sx),row),sf=vec2(fract(sx),fract(p.z/0.58));float kk=h22(id+61.0).x,k2=h22(id+77.0).y,ee=min(min(sf.x,1.0-sf.x)*wd,min(sf.y,1.0-sf.y)*0.58);
      vec3 b=mix(vec3(0.225,0.19,0.145),vec3(0.325,0.285,0.225),smoothstep(0.3,0.7,nz*0.6+n2*0.4))*mix(vec3(1.0),pv.rgb*2.0,0.45);
      vec3 st=b*(1.0+(0.44*kk-0.22)*fade)*mix(vec3(1.0),vec3(1.10,0.95,0.80),step(0.70,k2)*fade)*mix(vec3(1.0),vec3(0.86,0.93,1.0),step(k2,0.16)*fade)*(0.88+0.24*ifb(p.xz*4.0+kk*30.0));
      float jt=smoothstep(0.005,0.03,ee),cr=abs(sf.x-0.5-(k2-0.5)*0.5-(in2(p.xz*6.0)-0.5)*0.14)*wd;jt*=1.0-(1.0-smoothstep(0.004,0.016+px,cr))*step(0.84,kk)*0.8;
      vec3 m_=mix(b,mix(mix(b*0.45,vec3(0.085,0.105,0.04)*(0.7+0.7*nf),smoothstep(0.52,0.66,n2)*0.8),st,jt),fade);
      // the bands, of setts laid on edge
      vec2 gg=abs(fract(p.xz/vec2(9.6,9.28))-0.5)*vec2(9.6,9.28);float bw=max(gg.x-4.42,gg.y-4.34),on=smoothstep(-px,px,bw)*smoothstep(4.0,1.0,px),sf2=smoothstep(0.12,0.04,px);
      vec4 ss=stones(p.xz/0.17,0.45);m_=mix(m_,mix(vec3(0.155,0.14,0.125),mix(vec3(0.06),vec3(0.17,0.15,0.13)*(0.7+0.7*ss.y),smoothstep(0.02,0.14,ss.x)),sf2)*(0.8+0.4*nf),on);
      // worn pale where the crowd goes; oil, squashed fruit and washed-down water elsewhere
      float way=smoothstep(0.10,0.0,abs(ifb(p.xz*0.06+vec2(3.0,8.0))-0.5)),stn=smoothstep(0.54,0.72,ifb(p.xz*0.42+13.0)+(nf-0.5)*0.2),wet=smoothstep(0.55,0.64,ifb(p.xz*0.16+44.0)+(nf-0.5)*0.05);
      m_*=(1.0+0.16*way)*(1.0-0.30*stn*(1.0-0.6*way))*(0.93+0.14*n0);m_*=mix(vec3(1.0),vec3(0.66,0.62,0.56),wet);
      c=mix(c,m_,mk);e=mix(e,1.0,mk);mkt=mk*(0.10+0.42*wet);bmk=vec2(sf.x<0.5?-1.0:1.0,0.0)*(1.0-smoothstep(0.0,0.05,min(sf.x,1.0-sf.x)*wd))+vec2(0.0,sf.y<0.5?-1.0:1.0)*(1.0-smoothstep(0.0,0.05,min(sf.y,1.0-sf.y)*0.58));bmk=(bmk*0.24+(vec2(ifb(p.xz*2.3),ifb(p.xz*2.3+3.0))-0.5)*0.3)*fade*mk*(1.0-wet*0.8);bmk=mix(bmk,ss.zw*(1.0-smoothstep(0.0,0.4,ss.x))*0.4*sf2,on*mk);}}
    float vein=1.0-smoothstep(0.0,0.05,abs(ifb(p.xz*0.9+vec2(ifb(p.xz*1.9),ifb(p.xz*1.9+7.0))*1.6+k*9.0)-0.5));c*=1.0-0.18*vein*fade*step(mkt,0.0);c*=1.0-0.28*(1.0-smoothstep(0.004,0.012+px*0.5,e))*fade;
    al=mix(al,c,marble);bump=mix(bump,bmk,marble);ro=mix(ro,0.55+0.14*nf-mkt*0.6+0.12*step(0.001,mkt),marble);ao=mix(ao,1.0,marble);}
  vec3 Nd=N;
  if(wall>0.004){ // rubble laid dry in rough courses, a coping where it meets the top, moss and weeds in it
    vec2 q=vec2(abs(N.x)>abs(N.z)?p.z:p.x,p.y+(n2-0.5)*0.35)/vec2(0.52,0.27);float fade=smoothstep(0.30,0.09,max(px,fwidth(p.y))),k=0.5;vec3 base=mix(vec3(0.27,0.225,0.165),vec3(0.37,0.315,0.235),nz)*(0.85+0.3*n2);
    vec3 c=base*0.86;if(fade>0.001){vec4 s=stones(q,0.62);float j=smoothstep(0.03,0.15,s.x);k=s.y;c=mix(c,mix(base*0.22,base*(0.66+0.66*k)*mix(vec3(1.0),vec3(1.12,0.93,0.76),step(0.6,fract(k*9.1)))*(0.8+0.4*in2(q*4.0)),j),fade);
      vec2 b=s.zw*(1.0-smoothstep(0.03,0.3,s.x))*0.75*fade;Nd=normalize(N+(abs(N.x)>abs(N.z)?vec3(0.0,b.y,b.x):vec3(b.x,b.y,0.0))*wall);ao=mix(ao,0.55+0.45*j,wall*fade);
      c=mix(c,vec3(0.07,0.10,0.028)*(0.6+0.8*nf),(1.0-j)*smoothstep(0.45,0.6,n2)*0.8*fade);}
    c=mix(c,vec3(0.075,0.10,0.03)*(0.7+0.6*nf),smoothstep(0.60,0.72,ifb(vec2(q.x*0.5,p.y*0.6)+3.0))*0.65);
    al=mix(al,c,wall);ro=mix(ro,0.88,wall);bump*=1.0-wall;}
  // ---- limestone cliffs and quay faces: bedded honey-gray rock on three axes
  if(rock>0.004){
    vec3 w=pow(abs(N),vec3(4.0));w/=w.x+w.y+w.z;float s=5.2;Mat a=pick(${LAYER.rock},p.zy/s),b=pick(${LAYER.rock},p.xz/s),c=pick(${LAYER.rock},p.xy/s),a2=pick(${LAYER.rock},p.zy/(s*4.3)),c2=pick(${LAYER.rock},p.xy/(s*4.3));
    Mat r=Mat(a.c*w.x+b.c*w.y+c.c*w.z,a.h*w.x+b.h*w.y+c.h*w.z,vec2(0.0),a.r*w.x+b.r*w.y+c.r*w.z,a.a*w.x+b.a*w.y+c.a*w.z);
    float inl=smoothstep(40.0,90.0,-sh.r),cl=smoothstep(20.0,4.0,dist)*(1.0-0.85*inl);if(cl>0.01){float q=1.13;Mat d1=pick(${LAYER.rock},p.zy/q),d2=pick(${LAYER.rock},p.xz/q),d3=pick(${LAYER.rock},p.xy/q);r.c*=mix(1.0,0.45+1.15*(d1.h*w.x+d2.h*w.y+d3.h*w.z),cl);a.n+=d1.n*cl*0.8;b.n+=d2.n*cl*0.8;c.n+=d3.n*cl*0.8;}
    // beds of uneven thickness that dip and swell along the face. Each scale of them is gone before a bed gets as narrow as a
    // few pixels, so they never turn to stripes; what carries far is patchy, not banded
    float wy=p.y+(ifb(p.xz*0.009)-0.5)*22.0+(ifb(p.xz*0.06+4.0)-0.5)*5.0,fy=fwidth(wy)+1e-4,
      broad=(in2(vec2(wy*0.09,3.0)+p.xz*0.024)-0.5)*mix(0.3,1.0,smoothstep(2.6,0.6,fy)),
      // the beds show in patches only
      shown=smoothstep(0.3,0.75,in2(vec2((p.x-p.z)*0.035,wy*0.05)+21.0)),fine=(in2(vec2(wy*0.55,9.0)+p.xz*0.085)-0.5)*smoothstep(0.9,0.2,fy)*shown,
      patchy=ifb(vec2(p.x+p.z*0.7,wy*1.7)*0.022+11.0)-0.5,
      seam=smoothstep(0.09,0.0,abs(fract(wy*0.17+in2(p.xz*0.05)*1.7)-0.5))*smoothstep(0.4,0.7,in2(p.xz*0.13+vec2(0.0,wy*0.07)))*smoothstep(0.8,0.2,fy),
      // upright joints, broken off from bed to bed
      crack=smoothstep(0.05,0.0,abs(in2(vec2(p.x*0.21+p.z*0.17,wy*0.035))-0.5))*smoothstep(0.35,0.65,in2(vec2(p.x+p.z,wy)*0.09+7.0))*smoothstep(1.6,0.4,px);
    // far off, the texture's own repeat would draw stripes: it settles to its average
    float far=smoothstep(40.0,220.0,dist);vec3 av=textureLod(tCol,vec3(0.37,0.61,float(${LAYER.rock})),10.0).rgb;
    r.c=vec3(mix(dot(r.c,vec3(0.33)),dot(av,vec3(0.33)),far))*vec3(1.75,1.52,1.18)*(1.0+broad*0.18+fine*0.24+patchy*0.55)*(1.25+(a2.h*w.x+c2.h*w.z+0.5*w.y-0.5)*0.5*(1.0-far))*(1.0-(0.28*seam*shown+0.35*crack)*(1.0-w.y));
    // inland the stone is grayer and broken into blocks along its beds
    vec3 blk=vec3(0.0);
    if(inl>0.0){r.c=mix(r.c,vec3(dot(av,vec3(0.33)))*vec3(1.9,1.68,1.36)*(0.7+0.6*nf),inl*0.75);r.c*=mix(vec3(1.0),vec3(0.60,0.59,0.60)*(0.72+0.62*n2),inl);float ax_=abs(N.x)>abs(N.z)?p.z:p.x,fd=inl*smoothstep(0.55,0.16,max(px,fwidth(p.y)))*smoothstep(0.86,0.68,N.y);
      if(fd>0.001){vec2 q=vec2(ax_+(nf-0.5)*0.7,p.y+(ifb(p.xz*0.4)-0.5)*1.1+ax_*0.09)/vec2(1.7,0.58);vec4 s=stones(q,0.85),s2=stones(q*2.7+7.0,0.9);float j=smoothstep(0.015,0.13,s.x)*mix(1.0,smoothstep(0.0,0.07,s2.x),0.45);
        r.c*=mix(1.0,(0.62+0.72*s.y)*(0.85+0.3*s2.y)*(0.36+0.64*j),fd);r.a=mix(r.a,0.55+0.45*j,fd);r.h=mix(r.h,0.45,inl);vec2 b=(s.zw*(1.0-smoothstep(0.0,0.17,s.x))*0.6+s2.zw*(1.0-smoothstep(0.0,0.14,s2.x))*0.4)*fd;
        {float nr=smoothstep(12.0,3.0,dist)*fd,g1=in2(vec2(ax_,p.y)*13.0),g2=in2(vec2(ax_,p.y)*37.0+5.0);r.c*=mix(1.0,0.66+0.4*g1+0.28*g2,nr);b+=(vec2(g1,g2)-0.5)*0.5*nr;}
        blk=abs(N.x)>abs(N.z)?vec3(0.0,b.y,b.x):vec3(b.x,b.y,0.0);}}
    r.c=mix(r.c,r.c*vec3(1.15,0.89,0.66),smoothstep(0.55,0.8,ifb(vec2(p.x+p.z,wy*2.0)*0.035)));
    // scree: broken stone heaped along the foot
    float scree=smoothstep(3.0,-1.0,hw-4.0-ifb(p.xz*0.09)*9.0)*smoothstep(-0.3,0.3,hw);if(scree>0.001){float st=mix(0.5,in2(p.xz*0.9+p.y*0.7)*0.6+in2(p.xz*2.3+p.y*1.9)*0.4,smoothstep(1.2,0.3,px));r.c=mix(r.c,vec3(0.30,0.26,0.2)*(0.55+0.9*st),scree);}
    Mat ms=pick(${LAYER.moss},(w.y>0.5?p.xz:w.x>w.z?p.zy:p.xy)/2.4);float green=smoothstep(0.6,0.9,N.y+(ifb(p.xz*0.3+p.y*0.12)-0.5)*1.1)*smoothstep(1.5,5.0,hw)+0.8*smoothstep(0.62,0.76,ifb(vec2((p.x+p.z)*0.1,p.y*0.16)))*smoothstep(4.0,12.0,hw);r.c=mix(r.c,ms.c,clamp(green*mix(1.0,0.35+0.9*smoothstep(0.35,0.62,ifb(vec2(p.x+p.z*0.7,p.y*1.3-p.z*0.5)*2.6)),smoothstep(24.0,8.0,dist)),0.0,0.85));
    float t=smoothstep(0.25,0.75,rock+(r.h-0.45)*0.8*(1.0-abs(rock*2.0-1.0)));al=mix(al,r.c,t);ro=mix(ro,r.r,t);ao=mix(ao,r.a,t);bump*=1.0-t;
    vec3 tn=vec3(0.0,a.n.y,a.n.x)*w.x+vec3(b.n.x,0.0,b.n.y)*w.y+vec3(c.n.x,c.n.y,0.0)*w.z+(vec3(0.0,a2.n.y,a2.n.x)*w.x+vec3(c2.n.x,c2.n.y,0.0)*w.z)*0.8;
    // ledges of the beds catch the light
    float led=((in2(vec2((wy+0.5)*0.55,9.0)+p.xz*0.085)-0.5)*smoothstep(0.9,0.2,fy)*shown-fine)*(1.0-w.y);
Nd=normalize(mix(N,normalize(cross(dFdx(p),dFdy(p))),t*0.4*step(1.0,slope)*(1.0-0.7*inl))+(tn*1.1*mix(1.0,0.15,far)*(1.0-0.8*inl)+vec3(0.0,led*0.7*(1.0-inl),0.0)+blk)*t);
    // tidewalkers stain the rocks brown between the tides, darkest in the middle of the band
    float band=smoothstep(0.85,0.15,abs(h-0.05+0.2*(nf-0.5)));al=mix(al,al*vec3(0.55,0.33,0.2),band*t);
  }
  Nd=normalize(Nd+vec3(bump.x,0.0,bump.y));
  // ---- water's edge: dark wet sand, a mirror right after the sheet slides back
  if(hw<1.0&&sh.r>-30.0&&sh.r<6.0){float f,am,lv=sheet(p.xz,f,am),top=-0.09+0.36*am,mx=0.18+0.05*nz;float wet=smoothstep(mx+0.14,mx-0.02,hw+0.05*(nf-0.5));
    al*=mix(vec3(1.0),vec3(0.55,0.52,0.5),wet);ro=mix(ro,0.42,wet);film=smoothstep(top+0.02,top-0.05,hw)*(f>0.30?1.0-smoothstep(0.30,0.98,f)*0.75:smoothstep(lv+0.02,lv-0.02,hw))*beach;film=max(film,wet*0.2);ro=mix(ro,0.07,film);Nd=normalize(mix(Nd,N,film*0.93));}
  float steep=smoothstep(0.9,1.7,slope)*rock,dith=ign(gl_FragCoord.xy),vis=dot(N,uSunDir)>-0.25?sunVis(p+N*clamp(dist*0.07,0.3,3.5)*smoothstep(0.75,0.45,N.y)*smoothstep(0.55,0.1,dot(N,uSunDir)),N,dith):0.0;gP=p;vis=mix(vis,1.0,steep);vis*=cloudShade(p)*smoothstep(-0.02,0.10,dot(N,uSunDir)+0.05);
  // under water: red goes first and the light gathers into caustics; the bed turns to dark silt with depth
  vec3 down=vec3(1.0);
  if(hw<0.0){float q=-hw;al=mix(al,vec3(0.075,0.085,0.055)*(0.7+0.6*nz),smoothstep(2.0,11.0,q));down=exp(-vec3(0.45,0.09,0.075)*q*1.15);vec2 o=p.xz+uSunDir.xz/max(uSunDir.y,0.2)*q;vec3 ca=texture(uCaustic,o*0.155).rgb*0.65+texture(uCaustic,o.yx*0.093+0.4).rgb*0.5;ca*=2.0;float k=smoothstep(0.02,0.5,q)*exp(-q*0.2);vis*=mix(1.0,0.65,k);al*=mix(vec3(1.0),0.6+ca*1.5,k*vis);ro=0.95;}
  vec3 c=shade(al*down,Nd,V,ro,mix(0.035,0.02,film),ao,vis);
  c+=al*down*glowAt(p);
  o=vec4(min(haze(c,p),vec3(200.0)),1.0);
}`;
const DVS=`${CLIP(SHADOW_N)}
${HGT}
void main(){float c;vec2 p=clipXZ(position,uGridAt,c);gl_Position=projectionMatrix*viewMatrix*vec4(p.x,groundH(p)-0.45,p.y,1.0);}`;

// `water` shares the lake's uniforms uMap, uTide, uSurf and uShoreT, so that the wet line and the waves agree
export function createGround({P,light,textures,caustic,levels=10,half=HALFN,maps=planMaps(P),water={}}){
  const geo=clipGrid(half,Math.max(7,levels-2),CELL0),at={value:new THREE.Vector2()};
  light.U.uHeight={value:maps.height};light.U.uGlowT={value:maps.glow};light.U.uGlowK??={value:0};
  // where the laid-out floors are: middle and turn, half size
  const floor_=(id,lz)=>{const p=P.places.find(o=>o.id===id);if(!p)return [new THREE.Vector4(1e9,0,1,0),new THREE.Vector2()];const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    return [new THREE.Vector4(p.x+(lz??0)*s,p.z+(lz??0)*c,c,s),lz?new THREE.Vector2(48,60):new THREE.Vector2(p.w/2,p.d/2)]};
  const sq=floor_('square'),fore=floor_('palace',-250);
  const U={...light.U,uSq:{value:sq[0]},uSqHalf:{value:sq[1]},uFore:{value:fore[0]},uForeHalf:{value:fore[1]},uGridAt:at,uGrad:{value:maps.grad},uCover:{value:maps.cover},uRoad:{value:maps.road},uWay:{value:maps.way},uLane:{value:maps.lane},uField:{value:maps.field},uPave:{value:maps.pave},uCaustic:{value:caustic},tCol:{value:textures.color},tNor:{value:textures.normal},
    uShoreT:water.uShoreT||{value:maps.shore},uMap:water.uMap||{value:new THREE.Vector4(...MAP_CENTER,0)},uTide:water.uTide||{value:0},uSurf:water.uSurf||{value:0.6},uBlock:water.uBlock||{value:new THREE.Vector4(1e6,1e6,1,1)},uBlockUV:water.uBlockUV||{value:new THREE.Vector4(0,1,1,1)}};
  const head=HEAD+'uniform vec2 uGridAt;\n',low=clipGrid(SHADOW_N,Math.max(6,levels-4),SHADOW_CELL);
  const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:head+VS(half),fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+FS,uniforms:U,defines:{...BODY_DEFS,LAKE:1}});
  const dep=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:head+DVS,fragmentShader:HEAD+'layout(location=0) out vec4 o;void main(){o=vec4(1.0);}',uniforms:U,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,mat),shadow=new THREE.Mesh(low,dep);mesh.frustumCulled=shadow.frustumCulled=false;
  return {mesh,shadow,at:at.value,geo,U,maps,dispose:()=>{low.dispose();geo.dispose();mat.dispose();dep.dispose();for(const m of Object.values(maps))m.dispose()}};
}
