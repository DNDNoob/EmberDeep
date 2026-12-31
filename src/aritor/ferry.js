// The bay's basodor ferries: their line round the farm islands, their timetable, and the boats' own deck. Pure, and a function of the city's
// clock alone (S.time().t, days), so everybody in a party sees the same boat at the same place.
//   layoutFerry(P)        P.ferry: {pts,n,length,step,stops:[{name,key,s,x,z,yaw,side,isle|null,stage}],stage (the harbor's)}; names each stop's isle (I.stop)
//   lineOf(P,k)           the line boat k goes on: P.ferry, or the village's P.cove, which has {boats,period,first (its first boat's number)} as this has
//   ferryAt(P,k,t,out)    boat k at time t -> {x,z,yaw,s,speed,at (the stop it lies at, or -1),plank 0..1,side,next,till}
//   toBoat(b,x,z) / fromBoat(b,lx,lz)   a boat's own frame: +z aft, +x to starboard's side of a boat whose bow is -z (yaw as everywhere)
//   FERRY, deck(lx,lz)    size, benches, rails, posts
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {toWorld} from './plan.js';
import {isleEdge,isleSeed,STAGE} from './isles.js';
import {SERCIE} from './map.js';
import {DAY_MINUTES} from './config.js';
import {timetable,legAt} from './timetable.js';

export const FERRY={boats:6,period:2/3,dwell:26,l:16,w:5.4,deck:0.85,gate:1.15,plank:2.1,crew:1};
const SEC=1/(DAY_MINUTES*60),GAP=1.1,STRAIGHT=44,STEP=4,RAMP=20;
export const OFF=STAGE.out+STAGE.d/2+GAP+FERRY.w/2;   // from the foot of a landing's ramp to the middle of a boat that lies there
export const HARBOR_STOP={key:'y.harbor'};
// where the boats call, in order: the map's own islands (nearest to a pixel of the traced map), and the great one
const CALLS=[['y.basket',656,1172],['y.raft',579,1215],['y.old',600,1542],['y.rows',890,1579],['y.purple',1076,1526],['y.lantern',1017,1283],['y.weaver',749,1164]];

export function layoutFerry(P){
  if(P.ferry)return P.ferry;
  const isles=P.isles;isles.forEach((I,n)=>{I.n=n});
  // ---- the harbor's stage: a ramp from the last pier's head down to a float
  const piers=P.places.filter(p=>p.id==='quay'&&p.pier).sort((a,b)=>b.x-a.x),pier=piers[0],[hx,hz]=toWorld(pier,0,pier.d/2),stage={x:hx,z:hz,yaw:pier.yaw,top:pier.y};
  const calls=CALLS.map(([key,px,pz])=>{const x=(px-1070)*4,z=(pz-760)*4;return {key,isle:isles.slice().sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]}});
  const edges=isles.map(I=>isleEdge(I.r,isleSeed(I,I.n)).edge),TAU=Math.PI*2,wrap=a=>((a%TAU)+TAU)%TAU;
  // how far (x,z) is outside the nearest island, and which
  const gap=(x,z)=>{let best=1e9,who=null;for(const I of isles){const dx=x-I.x,dz=z-I.z,d=Math.hypot(dx,dz);if(d-I.r*1.03>best)continue;const g=d-edges[I.n](wrap(Math.atan2(dz,dx)));if(g<best){best=g;who=I}}return [best,who]};
  // ---- where on each island: about where the line passes, at a place with nothing sticking out on either side
  const stops=[];
  {const [x,z]=toWorld(stage,0,OFF);stops.push({key:HARBOR_STOP.key,isle:null,x,z,out:[Math.sin(stage.yaw),Math.cos(stage.yaw)]})}
  calls.forEach((c,i)=>{const I=c.isle,a=i?calls[i-1].isle:stops[0],b=i<calls.length-1?calls[i+1].isle:stops[0];
    let want=I.great?-1.62:c.key==='y.lantern'?3.3:Math.atan2((a.z+b.z)/2-I.z,(a.x+b.x)/2-I.x),best=1e9,at=want;
    for(let q=-14;q<=14;q++){const an=wrap(want+q*(I.great?0.012:0.05)),e=edges[I.n](an),c0=Math.cos(an),s0=Math.sin(an);let cost=Math.abs(q)*0.12;
      for(let t=-STRAIGHT-14;t<=STRAIGHT+14;t+=7){const o=e+OFF,x=I.x+c0*o-s0*t,z=I.z+s0*o+c0*t,g=gap(x,z)[0];cost+=Math.max(0,OFF+1-g)**2*0.3+Math.max(0,OFF+14-g)*0.02}
      if(cost<best){best=cost;at=an}}
    const e=edges[I.n](at),c0=Math.cos(at),s0=Math.sin(at);I.stop={a:at,key:c.key};if(I.r>25)I.crop=true;
    stops.push({key:c.key,isle:I,x:I.x+c0*(e+OFF),z:I.z+s0*(e+OFF),out:[c0,s0]})});
  // ---- the line: straight past every stage, and between them eased round the islands, the shore, the piers and the Tower's rock
  const N=stops.length;for(const [i,s] of stops.entries()){const a=stops[(i+N-1)%N],b=stops[(i+1)%N],tx=-s.out[1],tz=s.out[0],q=(b.x-a.x)*tx+(b.z-a.z)*tz<0?-1:1;s.dir=[tx*q,tz*q]}
  const great=isles.find(I=>I.great);let raw=[];
  for(const [i,s] of stops.entries()){const b=stops[(i+1)%N],[dx,dz]=s.dir;for(let t=-STRAIGHT;t<=STRAIGHT;t+=11)raw.push([s.x+dx*t,s.z+dz*t,1]);
    const p=[s.x+dx*STRAIGHT,s.z+dz*STRAIGHT],q=[b.x-b.dir[0]*STRAIGHT,b.z-b.dir[1]*STRAIGHT],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(2,Math.round(l/11)),h=Math.min(320,l*0.5+30);
    for(let k=1;k<n;k++){const t=k/n,u=1-t,a=u*u*u,b1=3*u*u*t,c=3*u*t*t,d=t*t*t;raw.push([a*p[0]+b1*(p[0]+dx*h)+c*(q[0]-b.dir[0]*h)+d*q[0],a*p[1]+b1*(p[1]+dz*h)+c*(q[1]-b.dir[1]*h)+d*q[1],0])}}
  const crag=(x,z)=>Math.hypot(x-SERCIE.x,z-SERCIE.z),M=raw.length;
  // which islands can push at a point: by squares of 128 m, each with every one that reaches it from where a point can get to in one round (its
  // pushes are 8 m at most), in the islands' own order
  const G=128,HOP=64,by=new Map(),NONE=[],hold=isles.map(I=>({x:I.x,z:I.z,m:I.r*1.03+30,edge:edges[I.n]}));
  for(const q of hold)for(let i=Math.floor((q.x-q.m-HOP)/G);i<=Math.floor((q.x+q.m+HOP)/G);i++)for(let j=Math.floor((q.z-q.m-HOP)/G);j<=Math.floor((q.z+q.m+HOP)/G);j++){const k=i*4096+j;(by.get(k)||by.set(k,[]).get(k)).push(q)}
  for(let it=0;it<420;it++){
    for(let pass=0;pass<3;pass++)for(let i=pass%2;i<M;i+=1){const p=raw[i];if(p[2])continue;const a=raw[(i+M-1)%M],b=raw[(i+1)%M],a2=raw[(i+M-2)%M],b2=raw[(i+2)%M];p[0]=p[0]*0.4+(a[0]+b[0])*0.4-(a2[0]+b2[0])*0.1;p[1]=p[1]*0.4+(a[1]+b[1])*0.4-(a2[1]+b2[1])*0.1}
    if(it>395)continue;
    for(const p of raw){if(p[2])continue;let x=p[0],z=p[1],near=1e18,at=null;for(const s of stops){const a=s.x-x,b=s.z-z,q=a*a+b*b;if(q<near){near=q;at=s}}near=Math.hypot(at.x-x,at.z-z);const berth=clamp(OFF-1+(near-STRAIGHT)*0.25,OFF-1,30);
      for(const {x:ix,z:iz,m,edge} of by.get(Math.floor(x/G)*4096+Math.floor(z/G))||NONE){const dx=x-ix,dz=z-iz;if(dx>m||dx<-m||dz>m||dz<-m)continue;const d=Math.hypot(dx,dz)||1,o=edge(wrap(Math.atan2(dz,dx)))+berth;if(d<o){const k=Math.min(8,(o-d)*0.5);x+=dx/d*k;z+=dz/d*k}}
      if(P.shoreAt(x,z)>-70){const gx=P.shoreAt(x+30,z)-P.shoreAt(x-30,z),gz=P.shoreAt(x,z+30)-P.shoreAt(x,z-30),g=Math.hypot(gx,gz)||1;x-=gx/g*5;z-=gz/g*5}
      const c=crag(x,z);if(c<230){x+=(x-SERCIE.x)/c*6;z+=(z-SERCIE.z)/c*6}p[0]=x;p[1]=z}}
  // even steps along it
  const pts=[],put=(x,z)=>pts.push(x,z);let left=0,len=0;for(let i=0;i<M;i++){const a=raw[i],b=raw[(i+1)%M];len+=Math.hypot(b[0]-a[0],b[1]-a[1])}
  const n=Math.round(len/STEP),step=len/n;for(let i=0;i<M;i++){const a=raw[i],b=raw[(i+1)%M],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let t=left;for(;t<l&&pts.length<n*2;t+=step)put(lerp(a[0],b[0],t/l),lerp(a[1],b[1],t/l));left=t-l}
  const F=P.ferry={pts:Float32Array.from(pts),n:pts.length/2,step,length:pts.length/2*step,stage,stops:[]};
  for(const s of stops){let best=1e9,at=0;for(let i=0;i<F.n;i++){const d=Math.hypot(F.pts[i*2]-s.x,F.pts[i*2+1]-s.z);if(d<best){best=d;at=i}}
    const a=[F.pts[at*2],F.pts[at*2+1]],o=(s.x-a[0])*s.dir[0]+(s.z-a[1])*s.dir[1],yaw=Math.atan2(-s.dir[0],-s.dir[1]);
    // the stage is on this side of the boat (+1: its own +x)
    const side=-s.out[0]*Math.cos(yaw)+s.out[1]*Math.sin(yaw)>0?1:-1;
    F.stops.push({key:s.key,isle:s.isle,s:at*step+o,x:s.x,z:s.z,yaw,side})}
  // ---- the timetable: a stay at each stop, and one speed for the whole way between (timetable.js)
  Object.assign(F,{boats:FERRY.boats,period:FERRY.period,first:0},timetable(F.stops.map(s=>s.s),F.length,{day:FERRY.period/SEC,dwell:FERRY.dwell,ramp:RAMP}));
  return F;
}

const line=(F,s,out)=>{const q=((s/F.step)%F.n+F.n)%F.n,i=q|0,f=q-i,j=(i+1)%F.n,p=F.pts;out[0]=lerp(p[i*2],p[j*2],f);out[1]=lerp(p[i*2+1],p[j*2+1],f);return out};
const _a=[0,0],_b=[0,0];
export function placeOn(F,s,out){line(F,s-7,_a);line(F,s+7,_b);const dx=_b[0]-_a[0],dz=_b[1]-_a[1];out.yaw=Math.atan2(-dx,-dz);line(F,s-2.5,_a);line(F,s+2.5,_b);out.x=(_a[0]+_b[0])/2;out.z=(_a[1]+_b[1])/2;return out}
const _leg={};
// every boat of the lake: those of the farm islands' round first, then the village's (village-ferry.js)
export const lineOf=(P,k)=>k<FERRY.boats?P.ferry:P.cove;
const turn=(F,k,t)=>(((t/F.period+(k-F.first)/F.boats)%1)+1)%1;
export function ferryAt(P,k,t,out={}){
  const F=lineOf(P,k),T=F.day,q=turn(F,k,t)*T,L=legAt(F,q,_leg);out.k=k;
  if(L.stopped){const s=F.stops[L.i];out.s=s.s;out.x=s.x;out.z=s.z;out.yaw=s.yaw;out.speed=0;out.at=L.i;out.side=s.side;out.till=L.till;out.plank=smoothstep(0,2,L.u)*smoothstep(0,2,L.till);out.next=L.i;return out}
  out.s=L.s;out.speed=L.speed;out.at=-1;out.plank=0;out.next=(L.i+1)%F.legs.length;out.till=L.till;
  // which side its next (or last) stage is on, while it is near
  const near=L.v<L.go/2?L.i:out.next;out.side=F.stops[near].side;out.off=L.off;
  return placeOn(F,out.s,out);
}
// when a boat next lies at stop i, seconds from t (0 if one is there)
export function nextCall(P,i,t,F=P.ferry){let best=1e9;const L=F.legs[i];for(let k=0;k<F.boats;k++){const q=turn(F,F.first+k,t)*F.day,d=q-L.t;best=Math.min(best,d>=0&&d<L.stay-3?0:(F.day-d)%F.day)}return best}

// how many seconds until boat k comes to lie at stop i of its line (0 while it does)
export function boatTill(P,k,i,t){const F=lineOf(P,k),L=F.legs[i],d=((turn(F,k,t)*F.day-L.t)%F.day+F.day)%F.day;return d<L.stay?0:F.day-d}

/* ---------- a boat's own frame and its deck ---------- */
export const toBoat=(b,x,z)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return [dx*c-dz*s,dx*s+dz*c]};
export const fromBoat=(b,lx,lz)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return [b.x+lx*c+lz*s,b.z-lx*s+lz*c]};
const HW=FERRY.w/2-0.3,FORE=-6.4,AFT=6.7;   // the floor inside the rails
export const onDeck=(lx,lz)=>Math.abs(lx)<HW-Math.max(0,-lz-3.6)*0.34&&lz>FORE&&lz<AFT;
// benches along the rails: where one sits, and which way one looks
export const BENCHES=[];for(const s of [-1,1])for(const z of [-3.6,-2.6,2.3,3.3,4.3])BENCHES.push({lx:s*(HW-0.34),lz:z,yaw:s*Math.PI/2,h:0.47});
// what stands on deck: the awning's four posts, the goods aft, the ferryman's oar post
export const DECK_SOLIDS=[...[-1,1].flatMap(s=>[-4.35,5.1].map(z=>({lx:s*(HW-0.1),lz:z,r:0.1}))),{lx:-1.0,lz:5.9,w:1.1,d:0.9},{lx:0,lz:-5.6,r:0.16}];
export const FERRYMAN={lx:0.5,lz:5.3,yaw:Math.PI};
export const GATES=[-1,1];
