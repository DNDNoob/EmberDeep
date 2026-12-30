// The ferry to the village: a line of its own from the harbor, down between the farm islands, round the island's southeast cape and along the
// south coast into the cove, and back beside itself. It never goes by the farm islands' round (ferry.js), so nobody there waits longer for it.
// Boats, beasts, fare and the way one rides are the lake ferries'. Pure, and a function of the city's clock alone.
//   layoutCove(P)     P.cove: a line as P.ferry is (ferry.js), stops [the harbor, the village], with its two stages [{x,z,yaw,top,key}]
//   JETTY             where its jetty stands, in the village's own frame (country/sites.js lays it)
import {FERRY,OFF} from './ferry.js';
import {evenLine} from './wayline.js';
import {timetable} from './timetable.js';
import {toWorld} from './plan.js';
import {DAY_MINUTES} from './config.js';

// twelve boats, five minutes apart: six leave each end every day of the city's, always at the same hours
export const COVE={boats:12,period:2,dwell:26,ramp:45,lane:35};
const SEC=1/(DAY_MINUTES*60);
// the jetty at the head of the cove's channel, in the village's frame: from where the way along the water ends, out to where a boat can lie
export const JETTY={x:232,z0:220,z1:308,w:4.4,top:1.9};
// the middle of its way, harbor to cove: west of the great old island, east of the cape, well off the south coast
const WAY=[[-2440,640],[-2560,1240],[-2790,2060],[-2945,2470],[-2882,2980],[-2884,3400],[-2995,3850],[-2700,4900],[-2250,6300],[-2080,7800],[-2500,9450],[-3900,10250],[-7600,11550],[-11300,12850],[-13300,13380],[-14150,13330],[-14390,13090],[-14408,12890]];

export function layoutCove(P){
  if(P.cove||!P.country)return P.cove||null;
  // the harbor's end is the pier Harbor Road comes out by (map.js PIERS)
  const V=P.country.village,pier=P.places.filter(p=>p.id==='quay'&&p.pier&&!p.small).reduce((b,p)=>Math.hypot(p.x+2362,p.z-336)<Math.hypot(b.x+2362,b.z-336)?p:b),[hx,hz]=toWorld(pier,0,pier.d/2);
  const stages=[{x:hx,z:hz,yaw:pier.yaw,top:pier.y,key:'y.cove'},{x:V.x+JETTY.x,z:V.z+JETTY.z1,yaw:0,top:JETTY.top,key:'y.city'}];
  // each boat comes in with the stage on its right hand and goes on the same way round
  const stops=stages.map((S,i)=>{const [x,z]=toWorld(S,0,OFF),c=Math.cos(S.yaw),s=Math.sin(S.yaw);return {key:S.key,x,z,out:[s,c],dir:[-c,s],straight:i?15:32}});
  // the middle, eased; then one lane to each side of it (a boat keeps to the right), and a wide turn at each end past the stage
  const D=12,mid=[];let left=0;for(let i=1;i<WAY.length;i++){const [ax,az]=WAY[i-1],[bx,bz]=WAY[i],l=Math.hypot(bx-ax,bz-az);let t=left;for(;t<l;t+=D)mid.push([ax+(bx-ax)*t/l,az+(bz-az)*t/l]);left=t-l}
  for(let q=0;q<90;q++){const was=mid.map(p=>p.slice());for(let i=1;i<mid.length-1;i++)for(const k of [0,1])mid[i][k]=(was[i-1][k]+2*was[i][k]+was[i+1][k])/4}
  const lane=side=>mid.map((p,i)=>{const a=mid[Math.max(0,i-1)],b=mid[Math.min(mid.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return [p[0]-dz/l*COVE.lane*side,p[1]+dx/l*COVE.lane*side]});
  const raw=[],curve=(p,d,q,e)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),h=l*0.42,n=Math.max(2,Math.round(l/5));for(let k=1;k<n;k++){const t=k/n,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,f=t*t*t;raw.push([a*p[0]+b*(p[0]+d[0]*h)+c*(q[0]-e[0]*h)+f*q[0],a*p[1]+b*(p[1]+d[1]*h)+c*(q[1]-e[1]*h)+f*q[1]])}};
  const heading=(L,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]};
  const berth=s=>{for(let t=-s.straight;t<=s.straight;t+=4)raw.push([s.x+s.dir[0]*t,s.z+s.dir[1]*t,1])},end=(s,k)=>[s.x+s.dir[0]*s.straight*k,s.z+s.dir[1]*s.straight*k];
  const out=lane(1),home=lane(-1).reverse();
  berth(stops[0]);curve(end(stops[0],1),stops[0].dir,out[0],heading(out,0));raw.push(...out);curve(out.at(-1),heading(out,out.length-1),end(stops[1],-1),stops[1].dir);
  berth(stops[1]);curve(end(stops[1],1),stops[1].dir,home[0],heading(home,0));raw.push(...home);curve(home.at(-1),heading(home,home.length-1),end(stops[0],-1),stops[0].dir);
  const L=evenLine(raw,4,{round:10}),F=P.cove={...L,pts:Float32Array.from(L.pts),stages,stage:stages[0],stops:[],boats:COVE.boats,period:COVE.period,first:FERRY.boats};
  for(const s of stops){let best=1e9,at=0;for(let i=0;i<F.n;i++){const d=Math.hypot(F.pts[i*2]-s.x,F.pts[i*2+1]-s.z);if(d<best){best=d;at=i}}
    const o=(s.x-F.pts[at*2])*s.dir[0]+(s.z-F.pts[at*2+1])*s.dir[1],yaw=Math.atan2(-s.dir[0],-s.dir[1]);
    F.stops.push({key:s.key,isle:null,s:at*F.step+o,x:s.x,z:s.z,yaw,side:-s.out[0]*Math.cos(yaw)+s.out[1]*Math.sin(yaw)>0?1:-1})}
  return Object.assign(F,timetable(F.stops.map(s=>s.s),F.length,{day:COVE.period/SEC,dwell:COVE.dwell,ramp:COVE.ramp}));
}
