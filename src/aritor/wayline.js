// A closed way for something that keeps a timetable, drawn from a few points: even steps along it, its corners rounded. For the village's cart
// (village-cart.js) and ferry (village-ferry.js). Pure.
//   evenLine(points,step,{round}) -> {pts (x,z pairs), n, step, length}   round: how many passes ease the corners (about 0.7*step*sqrt(round)
//                                       meters each way); a point [x,z,1] and those between two such keep their place
import {lerp} from '../lib/math.js';

// a line's points drawn toward the middle of their neighbours, `passes` times over: [x's, z's]. held: those that keep their place; an open line's
// two ends always do
export function easeLine(x,z,passes,{closed=false,held=null}={}){
  const n=x.length;let u=x,v=z,a=x.slice(),b=z.slice();
  for(let q=0;q<passes;q++){
    for(let i=1;i<n-1;i++){a[i]=(u[i-1]+2*u[i]+u[i+1])/4;b[i]=(v[i-1]+2*v[i]+v[i+1])/4}
    if(closed)for(const [i,p,r] of [[0,n-1,1],[n-1,n-2,0]]){a[i]=(u[p]+2*u[i]+u[r])/4;b[i]=(v[p]+2*v[i]+v[r])/4}
    if(held)for(let i=0;i<n;i++)if(held[i]){a[i]=u[i];b[i]=v[i]}
    [u,a]=[a,u];[v,b]=[b,v];
  }
  return [u,v];
}
export function evenLine(points,step,{round=0}={}){
  const M=points.length;let len=0;for(let i=0;i<M;i++){const a=points[i],b=points[(i+1)%M];len+=Math.hypot(b[0]-a[0],b[1]-a[1])}
  const n=Math.round(len/step),d=len/n,x=new Float64Array(n),z=new Float64Array(n),held=new Uint8Array(n);let k=0,left=0;
  for(let i=0;i<M&&k<n;i++){const a=points[i],b=points[(i+1)%M],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let t=left;for(;t<l&&k<n;t+=d,k++){x[k]=lerp(a[0],b[0],t/l);z[k]=lerp(a[1],b[1],t/l);held[k]=a[2]&&b[2]?1:0}left=t-l}
  const [u,v]=easeLine(x,z,round,{closed:true,held});
  // rounding a corner shortens the way a little there: once more in even steps
  let sum=0;for(let i=0;i<n;i++){const j=(i+1)%n;sum+=Math.hypot(u[j]-u[i],v[j]-v[i])}
  const m=Math.round(sum/step),e=sum/m,pts=new Float64Array(m*2);k=0;left=0;
  for(let i=0;i<n&&k<m;i++){const j=(i+1)%n,l=Math.hypot(u[j]-u[i],v[j]-v[i]);let t=left;for(;t<l&&k<m;t+=e,k++){pts[k*2]=lerp(u[i],u[j],t/l);pts[k*2+1]=lerp(v[i],v[j],t/l)}left=t-l}
  return {pts,n:m,step:e,length:m*e};
}
