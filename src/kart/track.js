// The go-kart course, south of the carnival fence: a closed road over the hills, about fifteen hundred meters round. Data and arithmetic only (no THREE).
//   TRACK      the road sampled every meter or so: x,y,z, the way it runs (tx,tz), how it bends (k, + to the right), how it banks
//   locate     where a point is along and across the road       roadY     the height of the road there
//   landY      the height of the land anywhere (for the scenery)          PADS, RAMPS   what is painted or built on it
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {valueNoise2} from '../lib/rng.js';

export const ROAD=5.2,VERGE=8.6;   // half the tarmac, and out to the hay bales
// x, z, height. It starts along the carnival's south fence, heading east
const PTS=[[-64,124,0],[-20,120,0],[30,120,0],[74,122,0.4],[108,132,1.6],[124,158,4.5],[120,190,8.5],[98,210,11],[80,232,10.5],[88,262,7.5],[116,280,5.5],[128,308,4],[112,336,2.6],[80,340,2],[56,322,3],[50,292,6.5],[46,262,11],[34,234,14.5],
  [22,204,15.2],[4,182,13.2],[-20,184,9.5],[-26,212,7],[-12,240,7.6],[-2,270,7.4],[-6,302,3.6],[-28,328,1.6],[-62,336,1.2],[-92,322,2.6],[-100,294,6],[-82,272,9.5],[-56,256,12],[-50,230,12.6],[-68,208,10.6],[-98,206,8.2],[-122,190,6.4],[-128,160,3.6],[-112,134,1.2],[-88,126,0.2]].map(([x,z,y])=>[x*1.2,120+(z-120)*1.2,y*1.15]);   // drawn small, driven big
const wrap=(i,n)=>((i%n)+n)%n;
/** A centripetal-ish Catmull-Rom through the points, walked in even steps. */
function sample(step=1){
  const n=PTS.length,at=(i,u,k)=>{const p=PTS[wrap(i-1,n)][k],a=PTS[wrap(i,n)][k],b=PTS[wrap(i+1,n)][k],c=PTS[wrap(i+2,n)][k];return 0.5*(2*a+(b-p)*u+(2*p-5*a+4*b-c)*u*u+(3*a-p-3*b+c)*u*u*u)};
  const fine=[];for(let i=0;i<n;i++)for(let j=0;j<60;j++)fine.push([at(i,j/60,0),at(i,j/60,2),at(i,j/60,1)]);
  let L=0;const run=[0];for(let i=0;i<fine.length;i++){const a=fine[i],b=fine[(i+1)%fine.length];L+=Math.hypot(b[0]-a[0],b[2]-a[2]);run.push(L)}
  const N=Math.round(L/step),out=[];let j=0;for(let i=0;i<N;i++){const s=i*L/N;while(run[j+1]<s)j++;const u=(s-run[j])/(run[j+1]-run[j]),a=fine[j],b=fine[(j+1)%fine.length];out.push([0,1,2].map(k=>lerp(a[k],b[k],u)))}
  return {out,L,N};
}
const S=sample(),N=S.N;
const blur=(a,w)=>a.map((_,i)=>{let s=0;for(let k=-w;k<=w;k++)s+=a[wrap(i+k,N)];return s/(2*w+1)});
const X=S.out.map(p=>p[0]),Z=S.out.map(p=>p[2]);let Y=blur(S.out.map(p=>Math.max(0,p[1])),5);
/** Hops: s (share of the lap), how high, how long the run up is. The road drops away behind each. */
export const RAMPS=[{s:0.592,h:1.2,up:10},{s:0.108,h:1.3,up:11}];
for(const r of RAMPS){const at=Math.round(r.s*N);for(let k=-r.up;k<=0;k++)Y[wrap(at+k,N)]+=r.h*smoothstep(-r.up,0,k)}
const TX=X.map((_,i)=>X[wrap(i+1,N)]-X[wrap(i-1,N)]),TZ=Z.map((_,i)=>Z[wrap(i+1,N)]-Z[wrap(i-1,N)]);for(let i=0;i<N;i++){const l=Math.hypot(TX[i],TZ[i]);TX[i]/=l;TZ[i]/=l}
// + bends right (clockwise seen from above, x east, z south)
const bendAt=i=>{const a=wrap(i-2,N),b=wrap(i+2,N),x=TX[a]*TZ[b]-TZ[a]*TX[b];return Math.asin(clamp(x,-1,1))/(4*S.L/N)};
const K=blur(X.map((_,i)=>bendAt(i)),4),BANK=blur(K.map(k=>clamp(k*3.2,-0.17,0.17)),8),STEEP=Y.map((_,i)=>(Y[wrap(i+2,N)]-Y[wrap(i-2,N)])/(4*S.L/N));
export const TRACK={N,length:S.L,x:X,y:Y,z:Z,tx:TX,tz:TZ,k:K,bank:BANK,steep:STEEP,ds:S.L/N};
/** Boost arrows on the road: s, and where across it. */
/** Where the clown swallows the road, and how much of the verge is left there. */
export const TUNNEL={s:0.445,len:16,verge:5.75};
/** Out to the hay at sample i. */
export const vergeAt=i=>{const d=Math.abs(wrap(i-TUNNEL.s*N+N/2,N)-N/2)*S.L/N;return lerp(TUNNEL.verge,VERGE,smoothstep(TUNNEL.len/2+1.5,TUNNEL.len/2+16,d))};
export const PADS=[{s:0.06,d:0},{s:0.232,d:-1.8},{s:0.428,d:1.4},{s:0.765,d:0},{s:0.905,d:1.6}];
export const PAD={len:5,half:1.5};
export const wrapS=i=>wrap(i,N);
/** {i: sample (fractional), d: meters to the right of the middle}. hint: the last i, or -1 to look everywhere. */
export function locate(x,z,hint=-1){
  let best=0,b=1e9;const from=hint<0?0:Math.floor(hint)-14,to=hint<0?N:Math.floor(hint)+22,step=hint<0?3:1;
  for(let k=from;k<to;k+=step){const i=wrap(k,N),q=(X[i]-x)**2+(Z[i]-z)**2;if(q<b){b=q;best=i}}
  if(hint<0)return locate(x,z,best);
  const ex=x-X[best],ez=z-Z[best],along=ex*TX[best]+ez*TZ[best];return {i:wrap(best+along/TRACK.ds,N),d:ex*-TZ[best]+ez*TX[best]};
}
const pick=(a,i)=>{const f=Math.floor(i),j=wrap(f,N);return lerp(a[j],a[(j+1)%N],i-f)};
/** The road at sample i (fractional), d across: {x,y,z,tx,tz,k,steep}. */
export function road(i,d=0){const tx=pick(TX,i),tz=pick(TZ,i),l=Math.hypot(tx,tz);return {x:pick(X,i)-tz/l*d,y:roadY(i,d),z:pick(Z,i)+tx/l*d,tx:tx/l,tz:tz/l,k:pick(K,i),steep:pick(STEEP,i)}}
/** Banked toward the inside of a bend; the grass beside the road is level with its edge. */
export const roadY=(i,d)=>pick(Y,i)+clamp(d,-ROAD,ROAD)*-pick(BANK,i);

// ---- the land it runs over
const hills=(x,z)=>{const e=smoothstep(100,132,z)*(1-smoothstep(396,430,z))*(1-smoothstep(166,200,Math.abs(x)));return e*(1.2+9*valueNoise2(x*0.013+3,z*0.013+7,21)+6*valueNoise2(x*0.03+9,z*0.03,5)*smoothstep(120,170,z))};
const CELL=12,grid=new Map();for(let i=0;i<N;i+=2){const k=Math.floor(X[i]/CELL)+','+Math.floor(Z[i]/CELL);(grid.get(k)||grid.set(k,[]).get(k)).push(i)}
/** The nearest sample to a point and how far off it is; null past about 36 m. */
export function nearRoad(x,z){let b=1e9,best=-1;const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);for(let a=-3;a<=3;a++)for(let c=-3;c<=3;c++)for(const i of grid.get((cx+a)+','+(cz+c))||[]){const q=(X[i]-x)**2+(Z[i]-z)**2;if(q<b){b=q;best=i}}return best<0?null:{i:best,r:Math.sqrt(b),d:(x-X[best])*-TZ[best]+(z-Z[best])*TX[best]}}
/** Land height: cut and filled to carry the road, hills beyond. drop: how far under the tarmac the land mesh stays. */
export function landY(x,z,drop=0.12){
  const h=hills(x,z)-0.22*(1-smoothstep(100,112,z)*(1-smoothstep(404,426,z))*(1-smoothstep(178,196,Math.abs(x))));let sum=0,w=0,near=1e9;const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);
  for(let a=-3;a<=3;a++)for(let c=-3;c<=3;c++)for(const i of grid.get((cx+a)+','+(cz+c))||[]){const r=Math.hypot(X[i]-x,Z[i]-z);if(r>36)continue;if(r<near)near=r;const d=(x-X[i])*-TZ[i]+(z-Z[i])*TX[i],q=1/(0.6+r)**4;sum+=q*(Y[i]+clamp(d,-ROAD,ROAD)*-BANK[i]);w+=q}
  if(!w)return h;return lerp(sum/w-(near<VERGE+2.4?drop:0.02),h,smoothstep(VERGE+1,33,near));
}
