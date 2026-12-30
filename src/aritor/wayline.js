// A closed way for something that keeps a timetable, drawn from a few points: even steps along it, its corners rounded. For the village's cart
// (village-cart.js) and ferry (village-ferry.js). Pure.
//   evenLine(points,step,{round}) -> {pts (x,z pairs), n, step, length}   round: how many passes ease the corners (about 0.7*step*sqrt(round)
//                                       meters each way); a point [x,z,1] and those between two such keep their place
//   project(L,x,z) -> how far along it the nearest point is
import {lerp} from '../lib/math.js';

export function evenLine(points,step,{round=0}={}){
  const M=points.length;let len=0;for(let i=0;i<M;i++){const a=points[i],b=points[(i+1)%M];len+=Math.hypot(b[0]-a[0],b[1]-a[1])}
  const n=Math.round(len/step),d=len/n,x=new Float64Array(n),z=new Float64Array(n),held=new Uint8Array(n);let k=0,left=0;
  for(let i=0;i<M&&k<n;i++){const a=points[i],b=points[(i+1)%M],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let t=left;for(;t<l&&k<n;t+=d,k++){x[k]=lerp(a[0],b[0],t/l);z[k]=lerp(a[1],b[1],t/l);held[k]=a[2]&&b[2]?1:0}left=t-l}
  let u=x,v=z;for(let q=0;q<round;q++){const a=u.slice(),b=v.slice();for(let i=0;i<n;i++){if(held[i])continue;const p=(i+n-1)%n,r=(i+1)%n;a[i]=(u[p]+2*u[i]+u[r])/4;b[i]=(v[p]+2*v[i]+v[r])/4}u=a;v=b}
  // rounding a corner shortens the way a little there: once more in even steps
  let sum=0;for(let i=0;i<n;i++){const j=(i+1)%n;sum+=Math.hypot(u[j]-u[i],v[j]-v[i])}
  const m=Math.round(sum/step),e=sum/m,pts=new Float64Array(m*2);k=0;left=0;
  for(let i=0;i<n&&k<m;i++){const j=(i+1)%n,l=Math.hypot(u[j]-u[i],v[j]-v[i]);let t=left;for(;t<l&&k<m;t+=e,k++){pts[k*2]=lerp(u[i],u[j],t/l);pts[k*2+1]=lerp(v[i],v[j],t/l)}left=t-l}
  return {pts,n:m,step:e,length:m*e};
}
export function project(L,x,z){let best=1e18,at=0;for(let i=0;i<L.n;i++){const a=L.pts[i*2]-x,b=L.pts[i*2+1]-z,d=a*a+b*b;if(d<best){best=d;at=i}}return at*L.step}
