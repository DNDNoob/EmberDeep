// What the street events share: walking an actor, finding room to play, a route down a street, a number that is the same for the whole party.
import {TAU} from '../../lib/math.js';
import {chunkAt} from '../config.js';

export const HOURS={sunset:0,dusk:1,night:2,eclipse:3,midday:4,late:5,morning:6};
export const hash=(a,b=0)=>{const q=Math.sin(a*127.1+b*311.7)*43758.5453;return q-Math.floor(q)};
export const yawTo=(x,z,tx,tz)=>Math.atan2(x-tx,z-tz);   // the turn that makes -z look from the first point at the second
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const r2=v=>Math.round(v*100)/100;
export const face=(a,x,z)=>{a.yaw=yawTo(a.x,a.z,x,z)};
// turned toward a heading, k quarter circles or so a second
export const turnTo=(a,yaw,dt,k=4)=>{const d=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw));a.yaw+=d*Math.min(1,dt*k)};
// out of the way of the carriages (carriages.js) and of the guards' beats, by r meters
export function offRoads(P,x,z,r=7){
  const q=P.coach?.project(x,z);if(q&&Math.abs(q.off)<r+2.4)return false;
  const v=P.cart?.project(x,z);if(v&&Math.abs(v.off)<r)return false;   // (nor on the village cart's lanes)
  for(const b of P.beats||[]){const L=b.pts,n=L.length/2;for(let i=0;i<n;i++){const a=i*2,c=(i+1)%n*2,dx=L[c]-L[a],dz=L[c+1]-L[a+1],t=Math.max(0,Math.min(1,((x-L[a])*dx+(z-L[a+1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-L[a]-dx*t,z-L[a+1]-dz*t)<r)return false}}
  return true;
}
// free of houses, walls, posts and the lake
export function freeAt(P,x,z,r=0.35){
  const c=chunkAt(x,z);if(c<0||P.arena?.holds(x,z))return false;
  if(P.shoreAt(x,z)<1.5&&P.deckAt(x,z)===null)return false;
  for(const s of P.solidsOf(c)){const dx=x-s.x,dz=z-s.z;
    if(s.r!==undefined){if(dx*dx+dz*dz<(s.r+r)*(s.r+r))return false;continue}
    const lim=(s.w+s.d)*0.5+r;if(dx>lim||dx<-lim||dz>lim||dz<-lim)continue;
    const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2+r&&Math.abs(dx*si+dz*co)<s.d/2+r)return false}
  return true;
}
// a step toward a point, sliding round what is in the way; true once there
export function go(ctx,a,x,z,v,dt,near=0.25){
  const d=Math.hypot(x-a.x,z-a.z);
  if(d<=near){a.clip='stand';a.speed=0;return true}
  const want=yawTo(a.x,a.z,x,z),l=Math.min(v*dt,d);
  for(const k of [0,0.6,-0.6,1.3,-1.3]){const h=want+k,nx=a.x-Math.sin(h)*l,nz=a.z-Math.cos(h)*l;if(ctx.free(nx,nz,0.22)){a.x=nx;a.z=nz;a.yaw=h;break}}
  a.clip=v>1.8?'run':'walk';a.speed=v;return false;
}
// is there room for a circle of radius r
export function open(ctx,x,z,r){
  if(!ctx.free(x,z,0.4))return false;const h=ctx.ground(x,z);
  // no lantern post or trunk standing in the middle of it (the ring of samples below steps past thin things)
  if(ctx.P.solidsOf(chunkAt(x,z)).some(s=>s.r!==undefined&&Math.hypot(s.x-x,s.z-z)<s.r+r*1.05))return false;
  for(const q of [r*0.5,r])for(let i=0;i<8;i++){const a=i/8*TAU,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;if(!ctx.free(px,pz,0.3)||Math.abs(ctx.ground(px,pz)-h)>0.7)return false}
  return true;
}
// somewhere paved and open, 20 to 45 m from the player
export function openSpot(ctx,eye,rand,r=4){
  for(let k=0;k<30;k++){const a=rand()*TAU,d=20+rand()*25,x=eye.x+Math.sin(a)*d,z=eye.z+Math.cos(a)*d;if(ctx.paved(x,z)&&open(ctx,x,z,r))return {x:r2(x),z:r2(z)}}
  return null;
}
// a way down the street from a point, straight where it can be: [[x,z],...] a step of 2 m
export function route(ctx,x,z,yaw,len,wide=0.45){
  const out=[[x,z]];
  for(let s=0;s<len;s+=2){
    let ok=false;
    for(const k of [0,0.3,-0.3,0.7,-0.7,1.2,-1.2,1.7,-1.7]){const a=yaw+k,nx=x-Math.sin(a)*2,nz=z-Math.cos(a)*2;
      if(ctx.free(nx,nz,wide)&&ctx.free((x+nx)/2,(z+nz)/2,wide-0.05)&&Math.abs(ctx.ground(nx,nz)-ctx.ground(x,z))<0.6){x=nx;z=nz;yaw=a;out.push([x,z]);ok=true;break}}
    if(!ok)break;
  }
  return out;
}
// the longest of eight routes from a point
export function bestRoute(ctx,x,z,len,from=0,wide){
  let best=null;for(let i=0;i<8;i++){const p=route(ctx,x,z,from+i*TAU/8,len,wide);if(!best||p.length>best.length)best=p;if(p.length>len/2)break}
  return best;
}
// where a route is d meters along
export function along(pts,d){
  const i=Math.max(0,Math.min(pts.length-2,Math.floor(d/2))),k=Math.max(0,Math.min(1,d/2-i)),a=pts[i],b=pts[i+1]||a;
  return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k,yaw:yawTo(a[0],a[1],b[0],b[1])};
}
export const routeLen=pts=>(pts.length-1)*2;
// put an actor at a point of a route
export function onRoute(a,pts,d,v,side=0){
  const p=along(pts,d);a.x=p.x+Math.cos(p.yaw)*side;a.z=p.z-Math.sin(p.yaw)*side;a.yaw=p.yaw;const end=d>=routeLen(pts)||d<0;a.speed=end?0:v;a.clip=end||!v?'stand':v>1.8?'run':'walk';
}
