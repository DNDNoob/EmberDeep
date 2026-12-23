// The island's landform, computed once per seed on the CPU: heights, erosion, shoreline distance and surface masks.
// Pure math (no THREE, no DOM), so the walker, the scatter rules and the shaders all read the same numbers.
// Units are meters, y up, sea level 0. The bay opens toward +z and the peak stands toward -z.
import {mulberry32} from '../lib/rng.js';
import {clamp,lerp,smoothstep as ss} from '../lib/math.js';

export const SIZE=768,HALF=SIZE/2;          // side of the simulated square
export const POOL={x:8,z:27,r:10.5,y:5.6};  // plunge pool under the waterfall (y = water level)
export const FALL={x:8,z:13.2,top:39.5};    // the lip of the waterfall
export const DOOR={x:-34,z:97.5};           // where the door stands on the beach
export const LOOKOUT={x:-119,z:113,y:27};
// centerlines: x, z, height, half width
export const STREAM=[[8,27,5.6,8],[7,37,5.45,4.2],[1,48,4.7,2.7],[-9,58,3.7,2.6],[-13,69,2.8,2.8],[-7,80,1.7,3.2],[-10,91,0.75,4.2],[-17,101,0.05,6],[-22,113,-0.6,10]];
export const HIGH_STREAM=[[8,12,39.6,2.6],[11,2,40.4,2.4],[6,-10,42.5,2.2],[9,-19,45.5,1.8],[7,-29,50.5,1.2]];
export const TRAIL=[[-40,92,2.6],[-56,91,4.2],[-71,97,7.5],[-82,108,11.5],[-90,121,16],[-101,127,20.5],[-111,122,24.5],[-119,113,27]];
export const POOL_TRAIL=[[-30,90,2.9],[-27,78,4.2],[-24,64,5.4],[-13,49,6.4],[-6,38,6.6],[-3.5,31,6.3],[-3.2,26,6.35],[-2.6,21,6.55],[0.2,17.2,6.8],[4.2,15.4,6.9],[8,15.2,6.95],[11.5,15.3,6.95]];
// from the opening high on the cliff down to the hanging valley
export const VALLEY_TRAIL=[[20.4,-35,56.0],[19.6,-31,55.3],[20.4,-26.5,54.0],[19.2,-21,50.6],[17,-15.5,47.4],[13.5,-9,45.2],[13,-2,43.6]];
export const CRATER={x:24,z:-57,rim:119};   // the open top of the volcano's throat; what is under it is in cave-gen.js

// ---- noise: gradient noise on a permutation table --------------------------------------------------------------------------
export function makeNoise(seed){
  const rand=mulberry32(seed>>>0||1),P=new Uint8Array(512),gx=new Float32Array(256),gy=new Float32Array(256);
  for(let i=0;i<256;i++){P[i]=i;const a=i/256*Math.PI*2;gx[i]=Math.cos(a);gy[i]=Math.sin(a)}
  for(let i=255;i>0;i--){const j=rand()*(i+1)|0,t=P[i];P[i]=P[j];P[j]=t}
  for(let i=0;i<256;i++)P[256+i]=P[i];
  const n2=(x,y)=>{
    const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,X=xi&255,Y=yi&255;
    const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
    const a=P[P[X]+Y],b=P[P[X+1]+Y],c=P[P[X]+Y+1],d=P[P[X+1]+Y+1];
    const p=gx[a]*fx+gy[a]*fy,q=gx[b]*(fx-1)+gy[b]*fy,r=gx[c]*fx+gy[c]*(fy-1),s=gx[d]*(fx-1)+gy[d]*(fy-1);
    return 1.5*(p+(q-p)*u+((r+(s-r)*u)-(p+(q-p)*u))*v);
  };
  const fbm=(x,y,o=4)=>{let a=0.5,s=0;for(let i=0;i<o;i++){s+=a*n2(x,y);const t=x*1.62-y*1.18+3.1;y=x*1.18+y*1.62+7.7;x=t;a*=0.5}return s};
  const ridged=(x,y,o=4)=>{let a=0.55,s=0,w=1;for(let i=0;i<o;i++){let r=1-Math.abs(n2(x,y));r*=r;r*=w;w=clamp(r*1.6,0,1);s+=a*r;const t=x*1.62-y*1.18+3.1;y=x*1.18+y*1.62+7.7;x=t;a*=0.5}return s};
  return {n2,fbm,ridged,rand};
}

const smin=(a,b,k)=>{const h=clamp(0.5+0.5*(b-a)/k,0,1);return lerp(b,a,h)-k*h*(1-h)};
const smax=(a,b,k)=>-smin(-a,-b,k);

// nearest point on a polyline: [distance, height, half width]
const _q=[0,0,0];
export function onLine(L,x,z){
  let bd=1e9,bh=0,bw=0;
  for(let i=0;i<L.length-1;i++){
    const a=L[i],b=L[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
    const d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
    if(d<bd){bd=d;bh=a[2]+(b[2]-a[2])*t;bw=(a[3]||0)+((b[3]||0)-(a[3]||0))*t}
  }
  _q[0]=bd;_q[1]=bh;_q[2]=bw;return _q;
}
// Catmull-Rom resample, so streams and trails have no corners
export function smoothLine(L,n=6){
  const o=[];
  for(let i=0;i<L.length-1;i++){
    const p0=L[Math.max(0,i-1)],p1=L[i],p2=L[i+1],p3=L[Math.min(L.length-1,i+2)];
    for(let k=0;k<n;k++){const t=k/n;o.push(p1.map((_,c)=>0.5*(2*p1[c]+(p2[c]-p0[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t*t+(3*p1[c]-p0[c]-3*p2[c]+p3[c])*t*t*t)))}
  }
  o.push(L[L.length-1].slice());return o;
}
const SPINE=[[-78,-112,58],[-44,-84,92],[-8,-72,84],[26,-62,138],[56,-40,96],[84,-20,104],[112,8,52]];

// droplet erosion (after Hans Beyer): each drop slides downhill, picks sediment up where it is fast and drops it where it slows
async function erode(H,N,keep,drops,rand,tick){
  const R=3,off=[],wt=[];let tot=0;
  for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){const d=Math.hypot(x,y);if(d<R){off.push(y*N+x);wt.push(R-d);tot+=R-d}}
  for(let i=0;i<wt.length;i++)wt[i]/=tot;
  const flow=new Float32Array(N*N);
  for(let n=0;n<drops;n++){
    if((n&2047)===0)await tick(n/drops);
    let px=R+1+rand()*(N-2*R-3),py=R+1+rand()*(N-2*R-3),dx=0,dy=0,sp=1,wa=1,sed=0;
    if(H[(py|0)*N+(px|0)]<3)continue;
    for(let life=0;life<46;life++){
      const xi=px|0,yi=py|0,u=px-xi,v=py-yi,k=yi*N+xi;
      const a=H[k],b=H[k+1],c=H[k+N],d=H[k+N+1];
      const gx=(b-a)*(1-v)+(d-c)*v,gy=(c-a)*(1-u)+(d-b)*u,h0=a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v;
      dx=dx*0.06-gx*0.94;dy=dy*0.06-gy*0.94;const l=Math.hypot(dx,dy);if(l<1e-6)break;dx/=l;dy/=l;px+=dx;py+=dy;
      if(px<R+1||py<R+1||px>N-R-2||py>N-R-2)break;
      flow[k]+=wa;
      const xj=px|0,yj=py|0,s=px-xj,t=py-yj,m=yj*N+xj;
      const h1=H[m]*(1-s)*(1-t)+H[m+1]*s*(1-t)+H[m+N]*(1-s)*t+H[m+N+1]*s*t,dh=h1-h0;
      const cap=Math.max(-dh,0.012)*sp*wa*5;
      if(sed>cap||dh>0){
        const dep=dh>0?Math.min(dh,sed):(sed-cap)*0.28;sed-=dep;
        H[k]+=dep*(1-u)*(1-v);H[k+1]+=dep*u*(1-v);H[k+N]+=dep*(1-u)*v;H[k+N+1]+=dep*u*v;
      }else{
        const er=Math.min((cap-sed)*0.34,-dh)*keep[k];
        for(let i=0;i<off.length;i++)H[k+off[i]]-=er*wt[i];
        sed+=er;
      }
      sp=Math.sqrt(Math.max(0,sp*sp-dh*4));wa*=0.985;if(h1<0.4)break;
    }
  }
  return flow;
}

// exact squared distance transform (Felzenszwalb) of a boolean grid
function edt(inside,N){
  const INF=1e12,f=new Float64Array(N),D=new Float32Array(N*N),v=new Int32Array(N),z=new Float64Array(N+1);
  for(let i=0;i<N*N;i++)D[i]=inside[i]?0:INF;
  const pass=(get,set)=>{
    for(let q=0;q<N;q++)f[q]=get(q);
    let k=0;v[0]=0;z[0]=-INF;z[1]=INF;
    for(let q=1;q<N;q++){let s;do{const p=v[k];s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p)}while(s<=z[k]&&--k>=0);k++;v[k]=q;z[k]=s;z[k+1]=INF}
    k=0;for(let q=0;q<N;q++){while(z[k+1]<q)k++;const p=v[k];set(q,(q-p)*(q-p)+f[p])}
  };
  for(let x=0;x<N;x++)pass(q=>D[q*N+x],(q,d)=>{D[q*N+x]=d});
  for(let y=0;y<N;y++)pass(q=>D[y*N+q],(q,d)=>{D[y*N+q]=d});
  return D;
}
function blur(A,N,r,n=2){
  const T=new Float32Array(N),w=1/(2*r+1);
  for(let k=0;k<n;k++){
    for(let y=0;y<N;y++){let s=0;const o=y*N;for(let i=-r;i<=r;i++)s+=A[o+clamp(i,0,N-1)];
      for(let x=0;x<N;x++){T[x]=s*w;s+=A[o+Math.min(N-1,x+r+1)]-A[o+Math.max(0,x-r)]}for(let x=0;x<N;x++)A[o+x]=T[x]}
    for(let x=0;x<N;x++){let s=0;for(let i=-r;i<=r;i++)s+=A[clamp(i,0,N-1)*N+x];
      for(let y=0;y<N;y++){T[y]=s*w;s+=A[Math.min(N-1,y+r+1)*N+x]-A[Math.max(0,y-r)*N+x]}for(let y=0;y<N;y++)A[y*N+x]=T[y]}
  }
  return A;
}
export const blurGrid=blur;

// tick(progress 0..1) is awaited often, so the caller can keep the page responsive
export async function generateTerrain(seed,{tick=async()=>{},drops=420000}={}){
  const {n2,fbm,ridged,rand}=makeNoise(seed),M=SIZE,at=i=>i+0.5-HALF;
  let H=new Float32Array(M*M);
  const inner=new Float32Array(M*M),keep=new Float32Array(M*M),rockShore=new Float32Array(M*M);
  const stream=smoothLine(STREAM),high=smoothLine(HIGH_STREAM),trail=smoothLine(TRAIL),pt=smoothLine(POOL_TRAIL),vt=smoothLine(VALLEY_TRAIL);
  for(let j=0;j<M;j++){
    if((j&15)===0)await tick(0.3*j/M);
    for(let i=0;i<M;i++){
      const x=at(i),z=at(j),k=j*M+i;
      const wx=x+16*fbm(x/90+5,z/90,3),wz=z+16*fbm(x/90,z/90+9,3);
      const r=Math.hypot(wx/1.12,wz/0.96),cx=x/(Math.hypot(x,z)+1),cz=z/(Math.hypot(x,z)+1);
      const outer=204+34*fbm(cx*1.7+11,cz*1.7+4,4)-r;                                // distance inside the outer coast
      const bay=Math.hypot((x+8)/1.12,z-190)-91+5*fbm(x/50,z/50,2);
      const s=smin(outer,bay,34);inner[k]=s;
      // which shores are rock and which are beach: the bay and a few coves stay sand
      const north=ss(20,-90,z)+0.8*ss(0.05,0.35,fbm(cx*2.3+31,cz*2.3+8,3))*ss(150,60,Math.abs(z-40)+Math.max(0,60-Math.abs(x)))*ss(26,64,bay);
      const horn=ss(26,8,Math.hypot(x-108,z-128)-22)*0.9+ss(26,8,Math.hypot(x+128,z-122)-20)*0.75*ss(-116,-130,x);
      const cliff=clamp(north+horn,0,1);rockShore[k]=cliff;
      let h;
      if(s>0){
        const beach=s<16?s*0.095+0.0022*s*s:2.08+(s-16)*0.12;
        const hills=ss(14,85,s)*(7+15*fbm(x/70+3,z/70,4)+4*fbm(x/22,z/22,3));
        const crag=ss(0,9+9*fbm(x/18,z/18,3),s)*(15+20*ridged(x/62,z/62,3))+4*ridged(x/14,z/14,3)*ss(0,6,s);
        h=lerp(beach+hills,crag+hills*0.6,cliff*(1-0.75*ss(35,80,s)));
      }else{
        const q=-s,lag=-(q<12?q*0.10:1.2+(q-12)*0.115);                            // the lagoon shelf
        h=Math.max(lag,-5.2-1.2*fbm(x/40,z/40,3));
        h-=cliff*ss(0,14,q)*2.4;
      }
      // coral heads in the lagoon, then the barrier reef and the drop into deep water
      const o=-outer;
      if(s<-14){const c=ss(0.12,0.5,fbm(x/19+40,z/19,3))*ss(-14,-34,s);h+=c*(1.9+0.9*n2(x/5,z/5));h=smin(h,-1.35,0.9)}
      const reefAt=100+16*fbm(cx*3+2,cz*3+2,3),reef=Math.exp(-Math.pow((o-reefAt)/13,2))*(1-0.85*ss(0.30,0.18,Math.abs(cx+0.05))*ss(0,0.4,cz));
      h=lerp(h,-0.95+0.5*n2(x/7,z/7)+0.35*n2(x/3,z/3),clamp(reef*1.25,0,1));
      h=lerp(h,-46,ss(reefAt+14,reefAt+75,o));
      // the peak: a razor spine with fluted walls
      let mt=-1e3;
      for(let a=0;a<SPINE.length-1;a++){
        const A=SPINE[a],B=SPINE[a+1],dx=B[0]-A[0],dz=B[1]-A[1],t=clamp(((wx-A[0])*dx+(wz-A[1])*dz)/(dx*dx+dz*dz),0,1);
        const d=Math.hypot(wx-A[0]-dx*t,wz-A[1]-dz*t),top=lerp(A[2],B[2],t*t*(3-2*t));
        mt=Math.max(mt,top-Math.pow(d,0.86)*2.35*(0.75+top/420));
      }
      const fl=ridged(x/34+7,z/34,5),fl2=ridged(x/13,z/13+5,3);
      mt+=(fl-0.55)*34*ss(4,60,mt)+(fl2-0.5)*7*ss(10,50,mt);
      if(s>0)h=smax(h,mt-60*(1-ss(0,40,s)),9*ss(4,30,s)+0.01);
      const lo=Math.hypot(x-LOOKOUT.x,z-LOOKOUT.z);const lh=(LOOKOUT.y+1)*Math.exp(-Math.pow(lo/33,2.4))*ss(-6,14,s);if(lh>0.01)h=lerp(h,smax(h,lh-0.5,3),ss(0,3,lh));
      H[k]=h;keep[k]=ss(4,26,h);
    }
  }
  const raw=H.slice();
  const flow=await erode(H,M,keep,drops,rand,p=>tick(0.3+0.4*p));
  for(let i=0;i<M*M;i++){flow[i]=Math.min(1,Math.log2(1+flow[i])/7);H[i]=lerp(raw[i],H[i],ss(2.2,7,raw[i]))}   // the beach keeps its clean slope

  // composed places go in after erosion, so they stay where the view needs them
  const paths=new Float32Array(M*M),wet=new Float32Array(M*M),wall=new Float32Array(M*M);
  for(let j=0;j<M;j++){
    if((j&31)===0)await tick(0.7+0.05*j/M);
    for(let i=0;i<M;i++){
      const x=at(i),z=at(j),k=j*M+i;if(x<-160||x>120||z<-60||z>150)continue;
      let h=H[k];
      // the amphitheater behind the waterfall: a ragged vertical wall with a hanging valley above it
      const dx=x-POOL.x,dz=z-POOL.z,d=Math.hypot(dx,dz)+3.2*fbm(x/9,z/9,3),up=ss(-0.28,0.45,-dz/(Math.hypot(dx,dz)+0.01)+0.18*fbm(x/14+3,z/14,2));
      if(d<78){
        const rim=FALL.top+2+5*fbm(x/20+8,z/20,3)+Math.max(0,-dz-14)*0.16+Math.abs(dx)*0.1;
        const fade=ss(78,40,d);
        const w=up*ss(12.2,17.4,d);
        const bowl=lerp(h,Math.min(h,7.2+Math.max(0,d-12)*0.24),ss(38,17,d));
        h=lerp(bowl,lerp(h,Math.max(rim,Math.min(h,rim+Math.max(0,d-26)*1.1)),fade),w);
        wall[k]=w*ss(28,15,d);
        const ledge=n2(x/6,z/6)*1.3*w*ss(24,14,d);h+=ledge;
        h=Math.min(h,lerp(99,POOL.y-0.5-2.6*ss(POOL.r,3,d),ss(POOL.r+1.6,POOL.r-0.4,d)));
      }
      for(const [L,bank] of [[stream,9],[high,7]]){
        onLine(L,x,z);const q=_q[0],y=_q[1],w=_q[2];
        if(q<w+bank){
          const jag=0.5*n2(x/2.3,z/2.3);
          const bed=y-0.62+0.55*Math.pow(q/w,2)+jag*0.35;
          const t=ss(w+bank,w*0.9,q)*ss(-0.35,0.5,y);h=lerp(h,q<w?(d<POOL.r+3?Math.min(h,bed):bed):Math.min(h,Math.max(bed,y+0.12+(q-w)*0.32+jag*0.3)),t);
          if(q<w&&h>y+0.35)h=y+0.35;
          wet[k]=Math.max(wet[k],ss(w+2.6,w-0.2,q));
        }
      }
      for(const L of [trail,pt,vt]){
        onLine(L,x,z);const q=_q[0]+0.5*n2(x/3,z/3),y=_q[1];
        if(q<9){h=lerp(h,y+0.07*n2(x/1.7,z/1.7),ss(8,1.6,q)*(1-0.9*wet[k])*(L===pt&&x>-6?ss(12.6,14.2,z):L===vt?ss(-35.5,-33.5,z)*(q<2.4?1:0.75):1));paths[k]=Math.max(paths[k],ss(2.1,0.7,q))}
      }
      // a level terrace at the lookout and a flat apron for the door
      const lo=Math.hypot(x-LOOKOUT.x,z-LOOKOUT.z);if(lo<11)h=lerp(h,LOOKOUT.y,ss(11,5.5,lo));
      const dd=Math.hypot(x-DOOR.x,z-DOOR.z);if(dd<30&&h>0.9)h=lerp(Math.min(h,1.05+0.055*dd),h,ss(18,30,dd));
      H[k]=h;
    }
  }
  // the summit is a broken cone: a level brink toward the bay, a crown of rock behind, and the throat open between them
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){
    const dx=at(i)-CRATER.x,dz=at(j)-CRATER.z,r=Math.hypot(dx,dz);if(r>62)continue;const k=j*M+i,front=dz/(r+1e-3),a=Math.atan2(dz,dx);
    const back=ss(0.78,0.05,front),crown=back*(5.5+7*ss(0.1,-0.9,front)+5.5*n2(dx/7+3,dz/7)+3*Math.abs(n2(dx/3.1,dz/3.1)))*ss(9,16,r);
    const cone=CRATER.rim+crown-Math.max(0,r-(15.5+1.5*n2(a*2,4)))*(1.55+6.2*ss(0.45,0.9,front))+(ridged(dx/12,dz/12,3)-0.5)*7*ss(17,26,r);
    const old=lerp(Math.min(H[k],cone+3),H[k],ss(16,20+14*back,r));H[k]=r<16?lerp(cone,Math.max(old,cone),ss(14.5,16,r)):smax(old,cone,3);
  }
  // fine grid: Catmull-Rom upsample with rock detail the coarse grid cannot hold
  const N=M*2,F=new Float32Array(N*N),cr=(a,b,c,d,t)=>b+0.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  const row=new Float32Array(N*M);
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){const u=(i+0.5)/2-0.5,a=Math.floor(u),t=u-a,o=j*M,c=v=>H[o+clamp(v,0,M-1)];row[j*N+i]=cr(c(a-1),c(a),c(a+1),c(a+2),t)}
  for(let j=0;j<N;j++){
    if((j&31)===0)await tick(0.76+0.12*j/N);
    const v=(j+0.5)/2-0.5,b=Math.floor(v),t=v-b,r0=clamp(b-1,0,M-1)*N,r1=clamp(b,0,M-1)*N,r2=clamp(b+1,0,M-1)*N,r3=clamp(b+2,0,M-1)*N;
    const cj=clamp(Math.round(v),1,M-2);
    for(let i=0;i<N;i++){
      let h=cr(row[r0+i],row[r1+i],row[r2+i],row[r3+i],t);
      const ci=clamp(i>>1,1,M-2),k=cj*M+ci,sl=Math.hypot(H[k+1]-H[k-1],H[k+M]-H[k-M])*0.5;
      const x=(i+0.5)/2-HALF,z=(j+0.5)/2-HALF,rk=ss(0.55,1.3,sl)*ss(15.6,18,Math.hypot(x-CRATER.x,z-CRATER.z)+(z<CRATER.z+9?4:0));
      if(rk>0.01)h+=rk*(1.5*(ridged(x/5.2,z/5.2,3)-0.5)+0.7*n2(x/1.6,z/1.6+h*0.5));
      else if(h>2.2)h+=0.10*n2(x/2.6,z/2.6)*(1-paths[k]);
      if(h<-1.5)h+=0.22*n2(x/1.9,z/1.9)*ss(-1.5,-3,h);
      if(z>12&&z<17&&Math.abs(x-8)<3)h=Math.max(h,6.93);   // the sill of the opening behind the fall
      F[j*N+i]=h;
    }
  }
  H=null;
  // shoreline distance: positive over water, negative over land
  await tick(0.89);
  const land=new Uint8Array(M*M),sea=new Uint8Array(M*M),hc=new Float32Array(M*M);
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const a=(2*j)*N+2*i,h=(F[a]+F[a+1]+F[a+N]+F[a+N+1])/4,k=j*M+i;hc[k]=h;
    const w=h<0&&inner[k]<26;land[k]=w?0:1;sea[k]=w?1:0}
  const dl=edt(land,M);await tick(0.91);const ds=edt(sea,M);await tick(0.93);
  const shore=new Float32Array(M*M);
  for(let i=0;i<M*M;i++)shore[i]=Math.sqrt(dl[i])-Math.sqrt(ds[i]);
  blur(shore,M,2,2);
  // openness: how much sky a spot sees over the surrounding land
  const open=new Float32Array(M*M),Q=M/2,op=new Float32Array(Q*Q);
  for(let j=0;j<Q;j++){
    if((j&31)===0)await tick(0.94+0.05*j/Q);
    for(let i=0;i<Q;i++){
      const h=hc[(2*j)*M+2*i];let sum=0;
      for(let a=0;a<8;a++){const ca=Math.cos(a*0.7854),sa=Math.sin(a*0.7854);let m=0;
        for(let q=2;q<64;q*=1.55){const x=clamp(Math.round(2*i+ca*q),0,M-1),y=clamp(Math.round(2*j+sa*q),0,M-1);const t=(hc[y*M+x]-h)/q;if(t>m)m=t}
        const sn=m/Math.sqrt(1+m*m);sum+=1-sn*sn*0.95}
      op[j*Q+i]=sum/8;
    }
  }
  for(let j=0;j<M;j++)for(let i=0;i<M;i++)open[j*M+i]=op[(j>>1)*Q+(i>>1)];
  blur(open,M,1,1);
  await tick(1);
  return landQueries({seed,M,N,cell:SIZE/N,height:F,coarse:hc,inner,shore,flow,paths,wet,wall,open,rockShore});
}
// the lookups that go with the numbers (kept apart, so the numbers can come from a worker)
export function landQueries(T){
  const {M,N}=T,F=T.height;
  // bilinear height from the fine grid, the same lookup the shaders use
  T.heightAt=(x,z)=>{
    const u=clamp((x+HALF)*2-0.5,0,N-1.001),v=clamp((z+HALF)*2-0.5,0,N-1.001),i=u|0,j=v|0,s=u-i,t=v-j,k=j*N+i;
    return (F[k]*(1-s)+F[k+1]*s)*(1-t)+(F[k+N]*(1-s)+F[k+N+1]*s)*t;
  };
  T.read=(A,x,z)=>A[clamp(Math.floor(z+HALF),0,M-1)*M+clamp(Math.floor(x+HALF),0,M-1)];
  T.slopeAt=(x,z,e=1)=>Math.hypot(T.heightAt(x+e,z)-T.heightAt(x-e,z),T.heightAt(x,z+e)-T.heightAt(x,z-e))/(2*e);
  return T;
}
