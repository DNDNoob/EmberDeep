// The inside of the volcano, as pure math (no THREE, no DOM): a lava tube from behind the waterfall, a grotto with a still lake, a crystal pocket,
// and the throat, a wide shaft with a ledge winding up from the lava to the crater. A signed distance (negative where there is air) is meshed once
// and also answers the walker's questions about floors and walls.
import {makeNoise} from './terrain-gen.js';
import {sculptGen} from '../sculpt.js';
import {clamp,smoothstep as ss,TAU} from '../lib/math.js';

export const THROAT={x:24,z:-57,R:11.5,ledge:8,y0:12,pitch:20,top:119,lava:9.7,bottom:7.4};
const END=(THROAT.top-0.15-THROAT.y0)/THROAT.pitch*TAU,START=Math.PI/2-END;   // the ledge ends facing the bay
export const LEDGE_TURNS=END/TAU;
// floor centerlines: x, z, floor height, half width, height of the roof
const TUBE=[[8,16.2,6.95,2.0,3.3],[8,11,6.95,2.0,3.4],[8.5,5,7.2,2.3,3.4],[5,-2,7.9,2.1,3.0],[-1,-7,8.6,2.4,3.4],[-6,-13,9.3,2.8,4.4],[-8,-20,9.6,3.2,5],[-6.5,-29,9.7,2.6,3.8],[-2,-37,10.3,2.1,3.1],[3,-43,11.0,2.4,3.6],[9.5,-47,11.7,2.6,4.2],[17,-52,12,3.0,5]];
const SIDE=[[1.5,-41.5,10.8,1.7,2.7],[-5,-45,11.4,1.5,2.5],[-11,-49,12,2.2,3.4]];
const WINDOW=[[24,-45.2,58.85,1.5,3.2],[22.9,-41,57.8,1.8,3.0],[20.4,-35,56.2,2.1,3.3],[19.6,-30.5,55.4,2.3,3.6]];
// rooms: x, z, floor, half widths, height
export const GROTTO={x:-10,z:-21,y:9.6,a:10.5,b:9,h:10.5,lake:{x:-13,z:-22.5,r:6.4,y:9.36}};
export const GEODE={x:-14.5,z:-51,y:12,a:5.4,b:5,h:6.4};
// where the hollow breaks through the hillside: the ground is not drawn there
export const MOUTHS=[{a:[8,6.95,16.2],b:[8,6.95,8],w:1.95,h:3.3},{a:[19.6,55.4,-30.5],b:[22.9,57.8,-41],w:1.95,h:3.2}];

// the crater's edge wanders a little in and out; the hole in the ground follows the same line
const rimJS=a=>0.55*Math.sin(3*a+1)+0.35*Math.sin(7*a+2.5)+0.2*Math.sin(13*a);
export const HOLE_GLSL=`
bool caveHole(vec3 p){
  if(p.z<-75.0||p.z>18.0||p.x<0.0||p.x>40.0||p.y<6.0)return false;
  vec2 c=p.xz-vec2(${THROAT.x.toFixed(2)},${THROAT.z.toFixed(2)});float r=length(c);if(r<${(THROAT.R+1).toFixed(2)}){float a=atan(c.y,c.x);if(r<${(THROAT.R-0.35).toFixed(2)}+0.55*sin(3.0*a+1.0)+0.35*sin(7.0*a+2.5)+0.2*sin(13.0*a))return true;}
  ${MOUTHS.map(m=>{const f=v=>v.toFixed(3),dx=m.b[0]-m.a[0],dz=m.b[2]-m.a[2],l=dx*dx+dz*dz;return `{vec2 d=vec2(${f(dx)},${f(dz)}),q=p.xz-vec2(${f(m.a[0])},${f(m.a[2])});float t=dot(q,d)/${f(l)};if(t>=0.0&&t<=1.0){float u=length(q-d*t)/${f(m.w)},v=p.y-${f(m.a[1])}-(${f(m.b[1]-m.a[1])})*t,k=max(0.0,v-${f(0.4*m.h)})/${f(0.6*m.h)};if(v>0.10&&u*u+k*k<0.92)return true;}}`}).join('\n  ')}
  return false;
}`;
const resample=(L,n=5)=>{const o=[];for(let i=0;i<L.length-1;i++){const p0=L[Math.max(0,i-1)],p1=L[i],p2=L[i+1],p3=L[Math.min(L.length-1,i+2)];for(let k=0;k<n;k++){const t=k/n;o.push(p1.map((_,c)=>0.5*(2*p1[c]+(p2[c]-p0[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t*t+(3*p1[c]-p0[c]-3*p2[c]+p3[c])*t*t*t)))}}o.push(L[L.length-1]);return o};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*0.25};
// is this point of the hillside inside a mouth or the crater? (terrain.js has the same test in GLSL)
export function holeAt(x,y,z){
  if(y>THROAT.lava&&Math.hypot(x-THROAT.x,z-THROAT.z)<THROAT.R-0.35+rimJS(Math.atan2(z-THROAT.z,x-THROAT.x)))return true;
  for(const m of MOUTHS){const dx=m.b[0]-m.a[0],dz=m.b[2]-m.a[2],t=((x-m.a[0])*dx+(z-m.a[2])*dz)/(dx*dx+dz*dz);if(t<0||t>1)continue;const u=Math.hypot(x-m.a[0]-dx*t,z-m.a[2]-dz*t)/m.w,v=y-m.a[1]-(m.b[1]-m.a[1])*t,q=Math.max(0,v-0.4*m.h)/(0.6*m.h);if(v>0.10&&u*u+q*q<0.92)return true}
  return false;
}
// the shape itself: cave.d(x,y,z) and cave.floorAt. drip is the list of dripstones, grown by generateCave
export function caveShape(seed=7,drip=[]){
  const {n2,rand}=makeNoise(seed*31+5),n3=(x,y,z)=>(n2(x+y*0.31,z-y*0.27)+n2(y+31.3+z*0.23,x*0.9-7.7)+n2(z+17.1-x*0.19,y+5.5))*0.58;
  const segs=[];for(const [L,quiet] of [[TUBE,0],[SIDE,-1],[WINDOW,1]]){const P=resample(L),n=P.length;for(let i=0;i<n-1;i++){const a=P[i],b=P[i+1];segs.push({a,b,dx:b[0]-a[0],dz:b[1]-a[1],l:(b[0]-a[0])**2+(b[1]-a[1])**2,cx:(a[0]+b[0])/2,cz:(a[1]+b[1])/2,calm:quiet===0?ss(12,2,i):quiet===1?ss(n-14,n-4,i):0})}}
  const vault=(dh,v,w,h)=>{const q=Math.max(0,v-0.4*h)/(0.6*h),u=dh/w;return (Math.sqrt(u*u+q*q)-1)*Math.min(w,h*0.6)};
  // dripstone: x, z, tip height, length, radius at the root, +1 hangs / -1 stands
  const cave={drip,rand};
  const roomy=(x,y,z)=>{   // tubes and rooms, before any roughness: [distance to the walls, floor height, calm]
    let d=1e9,f=0,calm=0;
    for(const s of segs){if(Math.abs(x-s.cx)>14||Math.abs(z-s.cz)>14)continue;const t=clamp(((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/s.l,0,1),dh=Math.hypot(x-s.a[0]-s.dx*t,z-s.a[1]-s.dz*t),yf=s.a[2]+(s.b[2]-s.a[2])*t,w=s.a[3]+(s.b[3]-s.a[3])*t,h=s.a[4]+(s.b[4]-s.a[4])*t,q=vault(dh,y-yf,w,h);if(Math.abs(y-yf)>16)continue;if(q<d){d=q;f=yf;calm=s.calm}}
    for(const G of [GROTTO,GEODE]){const ux=(x-G.x)/G.a,uz=(z-G.z)/G.b,q=vault(Math.hypot(ux,uz)*Math.min(G.a,G.b),y-G.y,Math.min(G.a,G.b),G.h);if(Math.abs(y-G.y)>20)continue;if(q<d+0.8){const k=clamp((d+0.8-q)/1.6,0,1);f=d>50?G.y:f+(G.y-f)*k;calm*=1-k;d=smin(d,q,1.2)}}
    return [d,f,calm];
  };
  const lake=GROTTO.lake,T=THROAT;
  cave.d=(x,y,z)=>{
    let r=1e9;
    if(y<72){
      const [q,f,calm]=roomy(x,y,z);
      if(q<6){const k=1-calm,rough=(0.60*n3(x*0.27,y*0.27,z*0.27)+0.18*(0.25-Math.abs(n3(x*0.62,y*0.62,z*0.62)))*2+0.13*n3(x*2.3,y*2.3,z*2.3))*k;
        const fl=f+0.10*n3(x*0.7,3,z*0.7)*k-1.35*ss(lake.r,lake.r*0.35,Math.hypot((x-lake.x),(z-lake.z)*1.15))*(Math.abs(f-GROTTO.y)<1.2?1:0);
        r=Math.max(q+rough,fl-y);
        for(const s of drip){const dx=x-s[0],dz=z-s[1];if(dx*dx+dz*dz>9)continue;const up=(y-s[2])*s[5],h=Math.hypot(dx,dz),R=s[4]*Math.pow(clamp(up/s[3],0,1.6),0.75)+0.02,c=up<0?Math.hypot(h,up):(h-R*(1+0.12*Math.sin(y*7+s[0]*9)))*0.85;r=Math.max(r,-c)}
      }else r=q-1.2;
    }
    const X=x-T.x,Z=z-T.z,p=Math.hypot(X,Z);
    if(p<T.R+7){
      const th=Math.atan2(Z,X),cx=X/(p||1),cz=Z/(p||1),low=ss(26,14,y);
      const wall=T.R+rimJS(th)*ss(T.top-9,T.top-1,y)+low*1.6*Math.max(0,-0.2+n2(cx*1.4+4,cz*1.4))+(1.15*n3(cx*2.6,y*0.10,cz*2.6)+0.42*n3(X*0.42,y*0.42,Z*0.42)+0.16*n3(X*1.5,y*1.9,Z*1.5)+0.16*Math.sin(y*1.15+n3(cx*2,y*0.2,cz*2)*5))*ss(T.top+1,T.top-7,y);
      let t=Math.max(p-wall,T.bottom-y,y-131);
      const edge=T.ledge+0.38*n3(cx*7,y*0.12,cz*7),lip=(0.34+0.30*n3(cx*13,y*0.2,cz*13))*ss(edge+0.95,edge+0.15,p);
      t=Math.max(t,-Math.max(edge-p,(y-T.y0-lip)*0.95));                                             // the floor round the lava
      const f0=((th-START)%TAU+TAU)%TAU,n=Math.round(((y+0.7-T.y0)/T.pitch*TAU-f0)/TAU);
      for(const m of [n-1,n,n+1]){const f=f0+m*TAU;if(f<0||f>END+0.02)continue;const yf=T.y0+f/TAU*T.pitch,under=yf-1.0-0.42*(p-T.ledge)-0.6*n3(X*0.5,m*3.1,Z*0.5);t=Math.max(t,-Math.max(edge-p,(y-yf-lip-0.05*n3(X*0.8,m,Z*0.8))*0.95,(under-y)*0.8))}
      r=smin(r,t,0.5);
    }
    return r;
  };
  // floor under a point of air, or null
  cave.floorAt=(x,z,y,reach=3)=>{let h=y+0.9,d=cave.d(x,h,z);if(d>=0)return null;for(let i=0;i<40&&y-h<reach;i++){const s=clamp(-d*0.6,0.04,0.6),q=cave.d(x,h-s,z);if(q>=0){let a=h,b=h-s;for(let k=0;k<6;k++){const m=(a+b)/2;if(cave.d(x,m,z)>=0)b=m;else a=m}return a}h-=s;d=q}return null};
  return cave;
}
// everything about the hollow that takes time, as plain arrays: dripstone, walls, what glows and the light map. ground(x,z) is the hillside above
export async function generateCave(seed=7,{tick=async()=>{},cell=0.5,ground=null}={}){
  const cave=caveShape(seed),{rand,drip}=cave,T=THROAT;
  // grow the dripstone where there is roof or floor to hold it, clear of the walking line
  const probe=(x,z,y,dir)=>{for(let i=0;i<60;i++){if(cave.d(x,y,z)>0)return y;y+=dir*0.2}return null};
  {const L=resample(TUBE,3),line=(x,z)=>{let b=9;for(const q of L)b=Math.min(b,Math.hypot(q[0]-x,q[1]-z));return b},out=[];
    for(let i=0;i<900&&out.length<74;i++){const g=i%3!==0,q=L[6+(rand()*(L.length-10)|0)],x=g?GROTTO.x+(rand()*2-1)*9.5:q[0]+(rand()*2-1)*2.4,z=g?GROTTO.z+(rand()*2-1)*8.2:q[1]+(rand()*2-1)*2.4,y=(g?GROTTO.y:q[2])+1.3;if(cave.d(x,y,z)>-0.4)continue;
      const top=probe(x,z,y,1),bot=probe(x,z,y,-1);if(top===null||bot===null)continue;const room=top-bot,hang=rand()<0.68,l=line(x,z);if(!hang&&l<1.7)continue;const len=hang?Math.min(room-(l<1.8?2.5:0.8),0.5+rand()*rand()*room*0.75):0.4+rand()*Math.min(2.2,room*0.4);if(len<0.35)continue;
      out.push([x,z,hang?top-len:bot+len,len,0.10+0.13*len*(0.6+0.6*rand()),hang?1:-1])}
    drip.push(...out)}
  // ---- the walls, in two boxes on one lattice so they join without a seam
  const hits=(x,z)=>Math.abs(x-T.x)<15&&Math.abs(z-T.z)<15,P=[],N=[],I=[];let k=0;
  const boxes=[[[-28,5,-60,24,25,20],(x,y,z)=>hits(x,z)],[[8.5,6,-72.5,39.5,133,-41.5],(x,y,z)=>!hits(x,z)||y>124],[[14,50,-44,28,66,-26],(x,y,z)=>hits(x,z)]];
  for(const [b,cull] of boxes){
    const g=sculptGen(cave.d,b.map(v=>Math.round(v/cell)*cell),cell,{cull});let r;while(!(r=g.next()).done)if((++k&7)===0)await tick(Math.min(0.85,k/9000));
    const m=r.value,o=P.length/3;for(const v of m.P)P.push(v);for(let i=0;i<m.T.length;i+=3)I.push(m.T[i]+o,m.T[i+2]+o,m.T[i+1]+o);
  }
  const e=0.12;for(let i=0;i<P.length;i+=3){if(i%600===0)await tick(0.85+0.15*i/P.length);const x=P[i],y=P[i+1],z=P[i+2],d0=cave.d(x,y,z),a=d0-cave.d(x+e,y,z),b=d0-cave.d(x,y+e,z),c=d0-cave.d(x,y,z+e),l=Math.hypot(a,b,c)||1;N.push(a/l,b/l,c/l)}
  cave.mesh={P:new Float32Array(P),N:new Float32Array(N),I:new Uint32Array(I)};
  cave.crystals=[];cave.worms=[];await decorate(cave,rand,tick);cave.volume=await lightVolume(cave,ground,tick);
  return cave;
}

// ---- what glows in there -----------------------------------------------------------------------------------------------------
export const GLOW={lava:[22,5.6,0.75],ember:[17,6.6,2.3],worm:[0.10,0.62,0.80],cyan:[0.12,0.85,1.0],violet:[0.55,0.22,1.0],rose:[1.0,0.24,0.55]};
const grad=(c,x,y,z,e=0.15)=>{const a=c.d(x+e,y,z)-c.d(x-e,y,z),b=c.d(x,y+e,z)-c.d(x,y-e,z),g=c.d(x,y,z+e)-c.d(x,y,z-e),l=Math.hypot(a,b,g)||1;return [a/l,b/l,g/l]};
// walk from a point in the air until the rock is met: [x,y,z, normal into the air] or null
const cast=(c,o,d,far=14)=>{let t=0;for(let i=0;i<70&&t<far;i++){const q=c.d(o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t);if(q>-0.02){const p=[o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t],g=grad(c,...p);return [...p,-g[0],-g[1],-g[2]]}t+=Math.max(0.05,-q*0.7)}return null};
async function decorate(c,rand,tick){
  const turn=()=>{const a=rand()*TAU,z=rand()*2-1,r=Math.sqrt(1-z*z);return [Math.cos(a)*r,z,Math.sin(a)*r]};
  // crystal clusters: x,y,z, normal, size, kind. The pocket is full of them, a few light the way
  const spots=[[8.6,8.2,7.5,1,0.55],[4.4,9,-3,0,0.6],[-1.5,9.8,-8.5,0,0.7],[-6,11,-31,1,0.8],[-1,11.6,-39,1,0.7],[4.5,12.4,-44,2,0.7],[-4.5,12.6,-44.8,1,0.8]];
  for(const [x,y,z,k,s] of spots)for(let i=0;i<40;i++){const d=turn();d[1]=d[1]*0.45-0.12;const h=cast(c,[x,y,z],d,6);if(h&&h[4]>-0.5){c.crystals.push([...h,s*(0.8+0.5*rand()),k]);if(c.crystals.length%2===0||s<0.65)break}}
  for(let i=0,n=0;i<400&&n<46;i++){const h=cast(c,[GEODE.x+(rand()-0.5)*4,GEODE.y+2.2+rand(),GEODE.z+(rand()-0.5)*4],turn(),9);if(!h||(h[4]>0.6&&Math.hypot(h[0]-GEODE.x,h[2]-GEODE.z)<2.4)||h[0]>-10.6&&h[2]>-52)continue;n++;c.crystals.push([...h,n<5?1.7+0.7*rand():0.45+1.0*rand()*rand()+(h[4]>0.3?0.25:0),rand()<0.62?1:rand()<0.6?2:0])}
  for(let i=0,n=0;i<200&&n<9;i++){const k=1.35+rand()*2.9,a=START+k*TAU,y=THROAT.y0+k*THROAT.pitch+0.9,h=cast(c,[THROAT.x+Math.cos(a)*9.6,y,THROAT.z+Math.sin(a)*9.6],[Math.cos(a),-0.15,Math.sin(a)],5);if(!h)continue;n++;c.crystals.push([...h,0.45+0.4*rand(),n%3])}
  // glow-worms hang from the grotto's roof and, thinner, along the tubes: x,y,z, thread length, brightness
  for(let i=0;i<7000&&c.worms.length<2300;i++){if((i&255)===0)await tick(1);const g=i%5!==0,q=TUBE[3+(rand()*7|0)],o=g?[GROTTO.x+(rand()*2-1)*10,GROTTO.y+3.4,GROTTO.z+(rand()*2-1)*8.6]:[q[0]+(rand()*2-1)*2,q[2]+1.6,q[1]+(rand()*2-1)*3];if(c.d(...o)>-0.2)continue;
    const a=rand()*TAU,r=rand()*0.7,h=cast(c,o,[Math.cos(a)*r,1,Math.sin(a)*r],12);if(!h||h[4]>-0.25)continue;const room=h[1]-(g?GROTTO.y:q[2]);if(room<2.4)continue;c.worms.push([h[0],h[1]-0.02,h[2],Math.min(room-2.3,0.12+0.9*rand()*rand()*(g?1.5:0.6)),0.35+rand()*rand()*1.3])}
}
// Light in the hollow, worked out once on a coarse lattice: it spreads from what glows and from the openings, dims at every bounce, and lava light
// also travels in straight lines, so the ledges shade each other. rgb = glow, a = how much open sky; second map: where the glow comes from.
async function lightVolume(c,ground,tick){
  const h=2,X0=-30,Y0=5,Z0=-74,nx=36,ny=65,nz=50,N=nx*ny*nz,D=new Float32Array(N),L=new Float32Array(N*4),Q=new Float32Array(N*4),fix=new Uint8Array(N),id=(i,j,k)=>i+j*nx+k*nx*ny,cells=[],src=new Float32Array(N*3);
  for(let k=0;k<nz;k++){await tick(1);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=X0+i*h,y=Y0+j*h,z=Z0+k*h,q=id(i,j,k);const g=ground?ground(x,z):1e3;let d=c.d(x,y,z);const out=y>g+0.4&&!(Math.hypot(x-THROAT.x,z-THROAT.z)<THROAT.R&&y<THROAT.top-2);if(out){d=-2;fix[q]=1;L[q*4+3]=1}D[q]=d;if(d<0.35&&!fix[q])cells.push(q)}}
  const at=(x,y,z)=>{const u=clamp((x-X0)/h,0,nx-1.01),v=clamp((y-Y0)/h,0,ny-1.01),w=clamp((z-Z0)/h,0,nz-1.01),i=u|0,j=v|0,k=w|0,a=u-i,b=v-j,e=w-k,q=id(i,j,k),X=1,Y=nx,Z=nx*ny,m=o=>D[o]*(1-a)+D[o+X]*a;return ((m(q)*(1-b)+m(q+Y)*b)*(1-e)+(m(q+Z)*(1-b)+m(q+Z+Y)*b)*e)};
  const clear=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz);let t=0.8,v=1;for(let i=0;i<40&&t<l-1;i++){const d=-at(a[0]+dx*t/l,a[1]+dy*t/l,a[2]+dz*t/l);if(d<-0.05)return 0;v=Math.min(v,(d+0.3)*1.2);t+=Math.max(0.6,d*0.9)}return clamp(v,0,1)};
  const put=(p,col,s)=>{const i=Math.round((p[0]-X0)/h),j=Math.round((p[1]-Y0)/h),k=Math.round((p[2]-Z0)/h);if(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz)return;const q=id(i,j,k)*3;for(let a=0;a<3;a++)src[q+a]+=col[a]*s};
  for(const w of c.worms)put([w[0],w[1]-0.7,w[2]],GLOW.worm,w[4]*0.0085);
  const kinds=[GLOW.cyan,GLOW.violet,GLOW.rose];for(const q of c.crystals)put([q[0]+q[3]*0.8,q[1]+q[4]*0.8,q[2]+q[5]*0.8],kinds[q[7]],q[6]*q[6]*0.42);
  const direct=new Float32Array(N*2),discs=[[0,0],[4.6,0],[-4.6,0],[0,4.6],[0,-4.6]].map(([a,b])=>[THROAT.x+a,THROAT.lava+0.4,THROAT.z+b]);let n=0;
  for(const q of cells){if((++n&1023)===0)await tick(1);const i=q%nx,j=(q/nx|0)%ny,k=q/(nx*ny)|0,p=[X0+i*h,Y0+j*h,Z0+k*h],r=Math.hypot(p[0]-THROAT.x,p[2]-THROAT.z);
    if(r<THROAT.R+9&&p[1]<THROAT.top+3){let s=0;for(const e of discs){const dy=Math.max(0.4,p[1]-e[1]),d2=(p[0]-e[0])**2+(p[2]-e[2])**2+dy*dy;s+=clear(p,e)*Math.min(1,38/(d2+20))*(0.35+0.65*dy/Math.sqrt(d2))}direct[q*2]=s/5;
      const H=Math.max(0,THROAT.top+3-p[1]);let v=0;for(const [a,b] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]])v+=clear(p,[THROAT.x+a,THROAT.top+4,THROAT.z+b]);direct[q*2+1]=v/5*140/(H*H+140)}}
  const nb=[1,-1,nx,-nx,nx*ny,-nx*ny],B=new Float32Array(N*4);
  for(let it=0;it<70;it++){if(it%4===0)await tick(1);
    for(const q of cells)for(let a=0;a<4;a++){let s=0;for(const o of nb){const m=q+o;s+=m>=0&&m<N&&(D[m]<0.35)?L[m*4+a]:L[q*4+a]*0.55}B[q*4+a]=s/6*0.985+(a<3?src[q*3+a]+direct[q*2]*GLOW.ember[a]*0.010:direct[q*2+1]*0.05)}
    for(const q of cells)for(let a=0;a<4;a++)L[q*4+a]=B[q*4+a]}
  for(const q of cells){const s=direct[q*2]*0.17;for(let a=0;a<3;a++)L[q*4+a]+=GLOW.ember[a]*s;L[q*4+3]=Math.min(1,L[q*4+3]+direct[q*2+1])}
  const lum=q=>L[q*4]*0.3+L[q*4+1]*0.5+L[q*4+2]*0.2;
  for(const q of cells){const c0=lum(q),g=o=>{const a=q+o,b=q-o,A=a<N&&D[a]<0.35?lum(a):c0,C=b>=0&&D[b]<0.35?lum(b):c0;return (A-C)/(A+C+1e-5)};Q[q*4]=g(1);Q[q*4+1]=g(nx);Q[q*4+2]=g(nx*ny)}
  // the lattice points just inside the rock borrow from their neighbors, so walls do not darken where the lookup straddles them
  for(let pass=0;pass<2;pass++){const add=[];for(let q=nx*ny;q<N-nx*ny;q++){if(D[q]<0.35||fix[q]===2)continue;const s=[0,0,0,0,0,0,0],w0=[];for(const o of nb)if(D[q+o]<0.35||fix[q+o]===2)w0.push(q+o);if(!w0.length)continue;for(const m of w0){for(let a=0;a<4;a++)s[a]+=L[m*4+a];for(let a=0;a<3;a++)s[4+a]+=Q[m*4+a]}add.push(q,s.map(v=>v/w0.length))}for(let i=0;i<add.length;i+=2){const q=add[i],s=add[i+1];for(let a=0;a<4;a++)L[q*4+a]=s[a];for(let a=0;a<3;a++)Q[q*4+a]=s[4+a];fix[q]=2}}
  return {h,min:[X0,Y0,Z0],n:[nx,ny,nz],light:L,dir:Q};
}
// how much open sky reaches a point: 1 outdoors, 0 deep inside
export function skyAt(V,x,y,z){const [nx,ny,nz]=V.n,i=Math.round((x-V.min[0])/V.h),j=Math.round((y-V.min[1])/V.h),k=Math.round((z-V.min[2])/V.h);return i<0||j<0||k<0||i>=nx||j>=ny||k>=nz?1:V.light[(i+j*nx+k*nx*ny)*4+3]}
