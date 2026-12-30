// The cart to the village: open bruskav carts between Gado's Thoroughfare and the green of the village on the island's southwest cove, by Harbor
// Road, Gate Road, the West Gate and the country's west and south roads, out on the right-hand side and back on the other. A timetable that is a
// pure function of the city's clock, as the carriages' is (carriages.js, which puts them on the road). No THREE, no DOM.
//   layoutCart(P)          P.cart: {length, stops:[{key,id,s,x,z,tx,tz,end}], at(s,out) -> [x,z,tx,tz], project(x,z), rounds:[timetable]}, once the country stands
//   cartRoad(roads)        its way through the city alone, down the middle of the road [[x,z]..] (the plan clears its two lanes)
//   cartAt(P,k,t,out)      cart k by the timetable alone -> {s,speed,at,next}      cartCall(P,stop,t,way) -> {k,wait (seconds)} the next one there
import {timetable,legAt} from './timetable.js';
import {evenLine} from './wayline.js';
import {coachClock,roadLine} from './carriages.js';
import {DAY_MINUTES,chunkAt} from './config.js';
import {smoothstep} from '../lib/math.js';

// twelve on the road, five minutes apart: six leave each end every day of the city's, always at the same hours
export const CART={carts:12,period:2,dwell:20,ramp:9,lane:2.4,country:1.6,vmax:17};
const SEC=1/(DAY_MINUTES*60),STEP=1;
// how fast through the streets, beside the open road
const TOWN=0.56;
// round the green and out again, from the village's own middle (country/sites.js: clear of its stalls, trees and well)
const GREEN=[[34,-42.5],[24,-41],[19.5,-36],[18,-29],[20,-22.5],[25.5,-19.5],[31,-21.5],[35,-27],[39,-34],[46,-38.2]];

const pairs=p=>Array.isArray(p[0])?p.map(q=>[q[0],q[1]]):Array.from({length:p.length/2},(_,i)=>[p[i*2],p[i*2+1]]);
// the city's roads that it goes by
export const CART_ROADS=['harbor','gate','west'];
export function cartRoad(roads){
  const way=id=>pairs(roads.find(r=>r.id===id).pts),harbor=way('harbor').reverse(),gate=way('gate').reverse();
  let best=1e9,a=0,b=0;harbor.forEach((p,i)=>gate.forEach((q,j)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<best){best=d;a=i;b=j}}));
  return [...harbor.slice(0,a),...gate.slice(b),...way('west')];
}
// the middle of the road the whole way, eased at the corners: [x,z,dx,dz, how far each lane lies from it]
function middle(P){
  const K=P.country,country=id=>pairs(K.roads.find(r=>r.id===id).pts),west=country('west'),south=country('south'),fork=south[0];
  let cut=0,best=1e9;west.forEach((p,i)=>{const d=Math.hypot(p[0]-fork[0],p[1]-fork[1]);if(d<best){best=d;cut=i}});
  const city=cartRoad(P.roads).filter(p=>p[0]>west[0][0]+12),V=K.village,all=[...city,...west.slice(1,cut),...south].filter((p,i,l)=>!i||Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1])>0.5);
  // even steps, and the corners rounded
  const pts=[];let left=26;for(let i=1;i<all.length;i++){const [ax,az]=all[i-1],[bx,bz]=all[i],l=Math.hypot(bx-ax,bz-az);let t=left;for(;t<l;t+=STEP)pts.push([ax+(bx-ax)*t/l,az+(bz-az)*t/l]);left=t-l}
  for(let q=0;q<300;q++){const was=pts.map(p=>p.slice());for(let i=1;i<pts.length-1;i++)for(const k of [0,1])pts[i][k]=(was[i-1][k]+2*was[i][k]+was[i+1][k])/4}
  // (it ends where the green's own round begins)
  while(pts.length&&Math.hypot(pts.at(-1)[0]-V.x,pts.at(-1)[1]-V.z)<62)pts.pop();
  // (through the middle of the West Gate, the two lanes drawn in)
  const G=P.places.find(p=>p.id==='gate'),by=x=>smoothstep(46,15,Math.abs(x-G.x));for(const p of pts)p[1]+=(G.z+0.4-p[1])*by(p[0]);
  return pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,k=Math.min(1,Math.max(0,(-4200-p[0])/200));return [p[0],p[1],(b[0]-a[0])/l,(b[1]-a[1])/l,CART.lane+(CART.country-CART.lane)*Math.max(k,by(p[0]))]});
}
// what stands in the street beside a lane (a tree, the obelisk before the gate, a stall) is gone round, on the side that is nearer
const REACH=15;
function around(P,raw){
  const move=raw.map(()=>0),seen=new Set(),ease=w=>w<0.25?1:(k=>k*k*(3-2*k))(1-(w-0.25)/0.75);
  for(let i=1;i<raw.length-1;i++){const [x,z]=raw[i];if(x<-4300)continue;const dx=raw[i+1][0]-raw[i-1][0],dz=raw[i+1][1]-raw[i-1][1],l=Math.hypot(dx,dz)||1;
    for(const o of P.solidsOf(chunkAt(x,z))){if(!(o.r<1.6)||seen.has(o))continue;const a=o.x-x,b=o.z-z;if(a>3||a<-3||b>3||b<-3)continue;const u=(a*dx+b*dz)/l,v=(b*dx-a*dz)/l,free=o.r+1.3;if(Math.abs(u)>0.6||Math.abs(v)>=free)continue;seen.add(o);
      const by=(free-Math.abs(v))*(v>0.4?-1:1);for(let k=Math.max(1,i-REACH);k<Math.min(raw.length-1,i+REACH);k++){const m=by*ease(Math.abs(k-i)/REACH);if(Math.abs(m)>Math.abs(move[k]))move[k]=m}}}
  const was=raw.map(p=>p.slice());for(let i=1;i<raw.length-1;i++){if(!move[i])continue;const dx=was[i+1][0]-was[i-1][0],dz=was[i+1][1]-was[i-1][1],l=Math.hypot(dx,dz)||1;raw[i][0]-=dz/l*move[i];raw[i][1]+=dx/l*move[i]}
}
export function layoutCart(P){
  if(P.cart||!P.country||!P.ring)return P.cart||null;
  const M=middle(P),V=P.country.village,raw=[],off=(p,s)=>[p[0]-p[3]*p[4]*s,p[1]+p[2]*p[4]*s];
  // turning about on Harbor Road, just off the great road: a bulb as wide as the road lets it be
  const A=M[0],[dx,dz]=[A[2],A[3]],R=4.3,bulb=[];
  for(let i=0;i<=8;i++){const a=-Math.PI/2+i/8*Math.PI,s=Math.sin(a)*R,b=-Math.cos(a)*R-5;bulb.push([A[0]-dz*s+dx*b,A[1]+dx*s+dz*b])}
  raw.push(...bulb,...M.slice(6).map(p=>off(p,1)),...GREEN.map(([x,z])=>[V.x+x,V.z+z]),...M.slice(6).reverse().map(p=>off(p,-1)));
  around(P,raw);
  const L=evenLine(raw,STEP,{round:14}),n=L.n,pts=new Float64Array((n+1)*4);
  for(let i=0;i<=n;i++){const q=i%n;pts[i*4]=L.pts[q*2];pts[i*4+2]=L.pts[q*2+1];pts[i*4+3]=i*L.step}
  const C=roadLine(pts,L.length,4),near=(x,z,from=0,to=n)=>{let best=1e9,at=0;for(let i=from;i<to;i++){const d=Math.hypot(pts[i*4]-x,pts[i*4+2]-z);if(d<best){best=d;at=i}}return at*L.step};
  // where they stand: past the turn on Harbor Road, before and after the West Gate, and on the green
  const G=P.places.find(p=>p.id==='gate'),half=n>>1,gate=o=>({x:G.x+o,z:G.z-4}),start=near(...off(M[27],1),0,90),g1=gate(-72);
  const stops=[['v.city',start,'city'],['westgate',near(g1.x,g1.z,0,half),'gate'],['v.green',near(V.x+GREEN[5][0]-2,V.z+GREEN[5][1]),'village'],['westgate',near(g1.x,g1.z,half,n),'gate']].map(([key,s,id],i)=>{const p=C.at(s);return {key,id,s,x:p[0],z:p[1],tx:p[2],tz:p[3],way:i<2?1:-1}});
  // (and whatever small thing was left lying where they go)
  for(const l of P.props)for(let i=l.length-1;i>=0;i--){const p=l[i];if(p.x<-4300||!/^(barrel|crate|bench|basket|sack)$/.test(p.kind))continue;const q=C.project(p.x,p.z);if(q&&Math.abs(q.off)<1.6)l.splice(i,1)}
  P.cart={...C,kind:'cart',stops,rounds:[]};
  P.cart.rounds.push({...timetable(stops.map(s=>s.s),L.length,{day:CART.period/SEC,dwell:CART.dwell,ramp:CART.ramp,pace:[TOWN,1,1,TOWN]}),stop:stops.map((_,i)=>i)});
  signs(P);
  return P.cart;
}
// a post with a hanging picture where they call, on the side the cart draws up at, on the first clear spot; [{key,x,z,y,yaw}] in P.cart.signs
function signs(P){
  const C=P.cart;C.signs=[];
  const clear=(x,z)=>{for(const o of P.solidsOf(chunkAt(x,z))){const dx=x-o.x,dz=z-o.z;if(o.r!==undefined){if(Math.hypot(dx,dz)<o.r+0.9)return false}else{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);if(Math.abs(dx*c-dz*s)<o.w/2+0.9&&Math.abs(dx*s+dz*c)<o.d/2+0.9)return false}}
    return !P.props[chunkAt(x,z)].some(p=>p.kind!=='spot'&&Math.hypot(p.x-x,p.z-z)<1.6)&&P.deckAt(x,z)===null};
  for(const [i,s] of C.stops.entries()){
    find:for(const o of [3.4,3.9,4.5,5.2,6,7])for(const u of [-1,-2.5,1,-4,2.5,4,-6,6]){const x=s.x-s.tz*o+s.tx*u,z=s.z+s.tx*o+s.tz*u;if(!clear(x,z))continue;
      const p={kind:'sign',form:'stop',key:i<2?'v.city':'v.green',x,z,y:P.heightAt(x,z),yaw:Math.atan2(-s.tz,s.tx),seed:0.3+i*0.1,stop:i};P.props[chunkAt(x,z)].push(p);P.addSolid({x,z,r:0.16,top:p.y+3});C.signs.push(p);break find}}
}
const _leg={},_clock={t:0,pulled:0},turn=(t,k)=>(((t/CART.period+k/CART.carts)%1)+1)%1;
export function cartAt(P,k,t,out={}){
  const C=P.cart,T=C.rounds[0],c=coachClock(t,_clock),l=legAt(T,turn(c.t,k)*T.day,_leg);
  out.k=k;out.dir=1;out.s=l.s%C.length;out.speed=l.speed*(c.pulled>=1?0:1);out.at=l.stopped?l.i:-1;out.next=l.stopped?l.i:(l.i+1)%T.legs.length;out.leg=l.i;out.pulled=c.pulled;return out;
}
// how many seconds of the timetable until cart k comes to a stand at stop i (0 while it stands there)
export function cartTill(P,k,i,t){const T=P.cart.rounds[0],L=T.legs[i],d=((turn(coachClock(t,_clock).t,k)*T.day-L.t)%T.day+T.day)%T.day;return d<L.stay?0:T.day-d}
export function cartCall(P,i,t,min=0){let best=null;for(let k=0;k<CART.carts;k++){const T=P.cart.rounds[0],L=T.legs[i],d=((turn(coachClock(t,_clock).t,k)*T.day-L.t)%T.day+T.day)%T.day,w=d<L.stay-min?0:T.day-d;if(!best||w<best.wait)best={k,wait:w}}return best}
