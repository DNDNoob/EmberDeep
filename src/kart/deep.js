// The way down that is only there while the go-kart course is glitched (matrix.js says when): a gap in the hay on the hilltop bend, a tunnel that winds down
// under the course, and the hall at the bottom with an elevator in it. Data and arithmetic only (no THREE), with the same calls as track.js, so a kart
// drives it by the same rules: DEEP.road, locate, roadY, vergeAt.
import {clamp,lerp} from '../lib/math.js';
import {TRACK,VERGE,road as course} from './track.js';

/** Where it leaves the course: sample i, on the right-hand side, so many meters of hay missing. */
export const MOUTH={i:Math.round(0.536*TRACK.N),side:1,half:4.6};
const q0=course(MOUTH.i,VERGE+0.4),f0=(()=>{const x=q0.tx*0.62-q0.tz*0.78,z=q0.tz*0.62+q0.tx*0.78,l=Math.hypot(x,z);return [x/l,z/l]})();
// ahead, to the right, up: from the gap
const PTS=[[-16,0,0],[0,0,0],[18,0,-1.4],[42,4,-5],[64,20,-9.5],[70,46,-14],[56,70,-18.5],[28,78,-23],[2,66,-27],[-10,40,-31],[4,14,-34.5],[32,4,-37],[62,6,-38.4],[90,10,-39],[116,12,-39],[142,12,-39],[168,12,-39]];
const cat=(p,a,b,c,u)=>0.5*(2*a+(b-p)*u+(2*p-5*a+4*b-c)*u*u+(3*a-p-3*b+c)*u*u*u);
const X=[],Y=[],Z=[];{
  const fine=[];for(let i=1;i<PTS.length-2;i++)for(let j=0;j<60;j++){const [f,r,y]=[0,1,2].map(k=>cat(PTS[i-1][k],PTS[i][k],PTS[i+1][k],PTS[i+2][k],j/60));fine.push([q0.x+f0[0]*f-f0[1]*r,q0.y+y,q0.z+f0[1]*f+f0[0]*r])}
  let left=0;for(let i=0;i<fine.length-1;i++){const a=fine[i],b=fine[i+1],l=Math.hypot(b[0]-a[0],b[2]-a[2]);while(left<=l){const u=left/l;X.push(lerp(a[0],b[0],u));Y.push(lerp(a[1],b[1],u));Z.push(lerp(a[2],b[2],u));left+=1}left-=l}
}
const N=X.length,at=i=>clamp(i,0,N-1),TX=[],TZ=[],STEEP=[],K=[];
for(let i=0;i<N;i++){const a=at(i-2),b=at(i+2),x=X[b]-X[a],z=Z[b]-Z[a],l=Math.hypot(x,z);TX.push(x/l);TZ.push(z/l);STEEP.push((Y[b]-Y[a])/l)}
for(let i=0;i<N;i++){const a=at(i-3),b=at(i+3);K.push(Math.asin(clamp(TX[a]*TZ[b]-TZ[a]*TX[b],-1,1))/Math.max(1,b-a))}
const pick=(a,i)=>{const f=Math.floor(at(i)),g=at(f+1);return lerp(a[f],a[g],at(i)-f)};
const roadY=i=>pick(Y,i);
export const DEEP={N,ds:1,tx:TX,tz:TZ,k:K,bank:TX.map(()=>0),roadY,vergeAt:()=>5.1,wrapS:at,
  road(i,d=0){const tx=pick(TX,i),tz=pick(TZ,i),l=Math.hypot(tx,tz);return {x:pick(X,i)-tz/l*d,y:roadY(i),z:pick(Z,i)+tx/l*d,tx:tx/l,tz:tz/l,k:pick(K,i),steep:pick(STEEP,i)}},
  locate(x,z,hint=0){let best=0,b=1e9;const from=hint<0?0:at(Math.floor(hint)-14),to=hint<0?N-1:at(Math.floor(hint)+22);for(let i=from;i<=to;i++){const q=(X[i]-x)**2+(Z[i]-z)**2;if(q<b){b=q;best=i}}
    const ex=x-X[best],ez=z-Z[best];return {i:at(best+ex*TX[best]+ez*TZ[best]),d:ex*-TZ[best]+ez*TX[best]}},
};
/** Has a kart at sample i, d across, driven into the gap? */
export const intoMouth=(i,d)=>d*MOUTH.side>VERGE-0.9&&Math.abs(i-MOUTH.i)*TRACK.ds<MOUTH.half;

// ---- the hall at the bottom. Its own space: z runs from the tunnel (0) to the elevator (-HALL.d), x to the right, the floor at HALL.y
const end=DEEP.road(N-1);
export const HALL={x:end.x,y:end.y,z:end.z,ry:Math.atan2(-end.tx,-end.tz),w:7.6,d:19,h:6.4,back:7,mouth:4.4,kart:[-4.2,-4.4],lift:[0,-19],call:[1.95,-18.7]};
export const toHall=(x,z)=>{const dx=x-HALL.x,dz=z-HALL.z,c=Math.cos(HALL.ry),s=Math.sin(HALL.ry);return {x:dx*c-dz*s,z:dx*s+dz*c}};
export const fromHall=(x,z)=>{const c=Math.cos(HALL.ry),s=Math.sin(HALL.ry);return {x:HALL.x+x*c+z*s,z:HALL.z-x*s+z*c}};
/** Keep a walker inside the hall and the last few steps of the tunnel, and out of the kart. */
export function hallCollide(b,r=0.34){
  const p=toHall(b.x,b.z);p.z=clamp(p.z,-HALL.d+2.5,HALL.back);const w=(p.z>0?HALL.mouth:HALL.w)-r;if(p.z>-r&&p.z<=0.4&&Math.abs(p.x)>HALL.mouth-r&&Math.abs(p.x)<=HALL.w)p.z=-r;p.x=clamp(p.x,-w,w);
  const dx=p.x-HALL.kart[0],dz=p.z-HALL.kart[1],d=Math.hypot(dx,dz);if(d<1.35&&d>1e-4){p.x=HALL.kart[0]+dx/d*1.35;p.z=HALL.kart[1]+dz/d*1.35}
  Object.assign(b,fromHall(p.x,p.z));
}
/** What is in reach: 'call' (the button by the elevator), 'kart', or ''. */
export function hallAt(x,z,fx,fz){
  const p=toHall(x,z),c=Math.cos(HALL.ry),s=Math.sin(HALL.ry),lx=fx*c-fz*s,lz=fx*s+fz*c,near=([a,b],r)=>{const dx=a-p.x,dz=b-p.z,d=Math.hypot(dx,dz);return d<r&&(dx*lx+dz*lz)/(d||1)>0.4};
  return p.z<-HALL.d+4.4&&Math.abs(p.x)<3.6&&lz<-0.4?'call':near(HALL.kart,3)?'kart':'';
}
