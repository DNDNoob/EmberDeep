// Where everything stands on the carnival grounds, in meters: the player walks in at the south gate facing north (-z), up
// the second street (z 34 to 72, with a cross street at its foot) and on into the first (z 27 to -15). Data and collision only.
import {clamp} from '../lib/math.js';
import {RIDES,WHEEL} from './rides.js';
/** The go-kart paddock, a roof on posts behind the second street's left-hand stands, open toward the midway. Its insides, in its own space: the attendant and
 *  where you stand at the counter, the gate to the track, the boxes ([x0,z0,x1,z1]) and posts you bump into. */
export const PADDOCK={x:-20.6,z:50.6,ry:Math.PI/2,w:6,d:5.2,staff:[-2.9,-3.75],desk:[-2.9,-1.7],gate:[-4.6,2.2],spot:[2.9,-1.9],
  solid:[[-4.65,-3.3,-1.15,-2.45],[-6,-5.3,0,-4.6],[2.4,-5.3,5.9,-4.3],[5.15,0.6,5.9,3.6],[-6,0.8,-5.5,3.6],[3.05,4.3,4.75,4.8],[5.1,4.0,5.8,4.75],[5.1,-4.9,5.85,-3.3]],posts:[[-6,-5.2],[6,-5.2],[-6,5.2],[6,5.2],[6,0],[-6,-1.2],[-6,4]]};

export const START={x:0,z:86},BOUND={x0:-27,x1:27,z0:-31,z1:90};
export const TICKETS={x:0,z:15,r:1.95},KIOSKS=[TICKETS,{x:0,z:57,r:1.95}];   // two ticket booths, one a street
// walking through either gate leaves. `in` is the direction from the gate back into the carnival
export const GATES=[{x:0,z:90.6,w:3.4,ry:Math.PI,in:[0,-1]},{x:27.6,z:-14.5,w:3.4,ry:-Math.PI/2,in:[-1,0]}];
export const EXIT_SIGNS=[{x:-3.4,z:49.5,ry:Math.PI/2+0.7,dir:-1},{x:3.8,z:74.4,ry:Math.PI,dir:0},{x:-3.6,z:22.4,ry:Math.PI/2+0.7,dir:-1},{x:4.6,z:3.6,ry:-Math.PI/2-0.7,dir:1},{x:5.2,z:-13.2,ry:0,dir:1},{x:-5.4,z:-15.5,ry:0,dir:1}];
const E=Math.PI/2;
/** Each booth: where its counter's front edge is, which way it faces (ry), how far in front you stand, and the box you bump into (local: half width, front, back). */
export const BOOTHS={
  skee:    {x:-10,z:23,ry:E,stand:0.62,w:2.5,front:0.1,back:-4.3,c:0},
  darts:   {x:-10,z:15.4,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.5,c:1},
  bottles: {x:-10,z:7.8,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.9,c:3},
  rings:   {x:-10,z:0.2,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.5,c:4},
  pusher:  {x:-10,z:30.6,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.2,c:1},
  pies:    {x:10,z:30.6,ry:-E,stand:0.75,w:2.35,front:0.1,back:-3.4,c:5},
  cups:    {x:-10,z:-7.4,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.5,c:2},
  claw:    {x:10,z:23,ry:-E,stand:0.75,w:2.35,front:0.1,back:-3.2,c:4},
  ducks:   {x:10,z:15.4,ry:-E,stand:0.8,w:2.35,front:0.1,back:-3.4,c:2},
  striker: {x:10.6,z:7.8,ry:-E,stand:1.5,w:1.1,front:0.9,back:-1.5,c:0},
  hang:    {x:10.6,z:0.2,ry:-E,stand:1.7,w:1.4,front:1.0,back:-1.2,c:1},
  ladder:  {x:9.6,z:-6.8,ry:-E,stand:1.7,w:1.65,front:1.15,back:-13.4,c:3},
  pigs:    {x:-15.5,z:-20.5,ry:0,stand:1.0,w:10.2,front:0.25,back:-5,c:0},
  wall:    {x:0,z:-26,ry:0,stand:1.5,w:3.2,front:0.75,back:-6,c:1},
  // the second street: stands down both sides, the big ones on the cross street at its foot
  fortune: {x:-10,z:38.4,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.4,c:4},
  mole:    {x:-10,z:46,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.4,c:3},
  range:   {x:-10,z:53.6,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.7,c:1},
  knives:  {x:-10,z:61.2,ry:E,stand:0.75,w:2.35,front:0.1,back:-3.9,c:0},
  eat:     {x:-10,z:68.8,ry:E,stand:0.9,w:2.35,front:0.1,back:-3.4,c:5},
  guess:   {x:10,z:38.4,ry:-E,stand:0.9,w:2.35,front:0.1,back:-3.4,c:2},
  dunk:    {x:10,z:46,ry:-E,stand:0.75,w:2.35,front:0.1,back:-4.6,c:1},
  bull:    {x:9.6,z:54,ry:-E,stand:1.3,w:2.7,front:0.4,back:-5.2,c:0},
  pole:    {x:10.2,z:61,ry:-E,stand:1.7,w:1.35,front:0.7,back:-1.4,c:3},
  hall:    {x:10,z:68.2,ry:-E,stand:1.5,w:2.9,front:0.35,back:-6,c:4},
  bumper:  {x:-20.8,z:71,ry:0,stand:1.4,w:5.2,front:0.45,back:-12,c:2},
  tug:     {x:19.4,z:70.6,ry:0,stand:1.3,w:2,front:0.3,back:-11,c:0},
  rope:    {x:24.2,z:70.6,ry:0,stand:1.6,w:1.75,front:1.2,back:-17.6,c:3},
  cannon:  {x:-17,z:82.6,ry:Math.PI,stand:1.6,w:1.7,front:0.4,back:-3.2,c:5},
  log:     {x:17,z:82.6,ry:Math.PI,stand:1.2,w:3.1,front:0.3,back:-5.2,c:2},
  sack:    {x:16,z:-19.5,ry:0,stand:1.2,w:5.2,front:0.3,back:-38,c:2},
};
/** A booth's local point (x across, z toward the player) in the world. */
export function toWorld(b,x,z){const c=Math.cos(b.ry),s=Math.sin(b.ry);return {x:b.x+x*c+z*s,z:b.z-x*s+z*c}}
export const toLocal=(b,x,z)=>{const dx=x-b.x,dz=z-b.z,c=Math.cos(b.ry),s=Math.sin(b.ry);return {x:dx*c-dz*s,z:dx*s+dz*c}};
/** The yaw (0 looks along -z, as the walker counts it) that faces a booth. */
export const facing=b=>-b.ry;
export const stand=id=>{const b=BOOTHS[id];return toWorld(b,0,b.stand)};

// small round things in the way: {x,z,r}
export const ROUND=[...KIOSKS.map(q=>({x:q.x,z:q.z,r:q.r})),{x:-4.6,z:41,r:0.45},{x:6.2,z:42.3,r:0.3},{x:-6.2,z:57.4,r:0.3},{x:6,z:73.4,r:0.3},{x:4.4,z:-1.5,r:0.8},{x:-4.6,z:11,r:0.45},...EXIT_SIGNS.map(s=>({x:s.x,z:s.z,r:0.2})),
  {x:-6.2,z:19.2,r:0.3},{x:6.2,z:19.2,r:0.3},{x:-6.2,z:4,r:0.3},{x:6.4,z:11.6,r:0.3},{x:5.4,z:-10.6,r:0.3}];
export const BENCHES=[{x:-4.4,z:5.2,ry:E},{x:4.6,z:7.6,ry:-E},{x:-4.4,z:-9.8,ry:E},{x:4.2,z:24.6,ry:-E},{x:-4.4,z:49.9,ry:E},{x:4.6,z:45.6,ry:-E},{x:-4.4,z:65,ry:E},{x:4.4,z:64.4,ry:-E}];
export const POLES=[69.6,61,52.4,43.9,35.4,27,18.5,10,1.5,-7,-15].flatMap(z=>[-7.3,7.3].map(x=>({x,z})));
/** Push a body out of the booths and off the fence. r is its radius. */
export function collide(b,r=0.3){
  for(const k of Object.keys(BOOTHS)){
    const q=BOOTHS[k],p=toLocal(q,b.x,b.z),w=q.w+r,f=q.front+r,k0=q.back-r;
    if(Math.abs(p.x)>=w||p.z>=f||p.z<=k0)continue;
    const dx=w-Math.abs(p.x),df=f-p.z,db=p.z-k0,m=Math.min(dx,df,db);
    if(m===df)p.z=f;else if(m===dx)p.x=Math.sign(p.x||1)*w;else p.z=k0;
    Object.assign(b,toWorld(q,p.x,p.z));
  }
  const out=(x,z,rad)=>{const dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz);if(d<rad+r&&d>1e-5){b.x=x+dx/d*(rad+r);b.z=z+dz/d*(rad+r)}};
  for(const q of ROUND)out(q.x,q.z,q.r);for(const q of POLES)out(q.x,q.z,0.12);for(const q of BENCHES)for(const s of [-0.5,0,0.5])out(q.x+Math.cos(q.ry)*s,q.z-Math.sin(q.ry)*s,0.34);
  // the big wheel's legs and tubs, and the rides' gates
  {const dx=b.x-WHEEL.x,dz=b.z-WHEEL.z,w=3.35+r,d=7+r;if(Math.abs(dx)<w&&Math.abs(dz)<d){if(w-Math.abs(dx)<d-Math.abs(dz))b.x=WHEEL.x+Math.sign(dx||1)*w;else b.z=WHEEL.z+Math.sign(dz||1)*d}}
  {const p=toLocal(PADDOCK,b.x,b.z);if(Math.abs(p.x)<PADDOCK.w+1&&Math.abs(p.z)<PADDOCK.d+1){
    for(const [x0,z0,x1,z1] of PADDOCK.solid){const a=p.x-x0+r,c=x1+r-p.x,d=p.z-z0+r,e=z1+r-p.z;if(a<=0||c<=0||d<=0||e<=0)continue;const m=Math.min(a,c,d,e);if(m===a)p.x=x0-r;else if(m===c)p.x=x1+r;else if(m===d)p.z=z0-r;else p.z=z1+r}
    Object.assign(b,toWorld(PADDOCK,p.x,p.z));for(const q of PADDOCK.posts){const w=toWorld(PADDOCK,...q);out(w.x,w.z,0.16)}{const w=toWorld(PADDOCK,...PADDOCK.spot);out(w.x,w.z,1.45)}}}
  for(const q of Object.values(RIDES)){if(q.track)continue;const s=Math.sign(q.x),gx=q.x+s*1.1;if(Math.abs(b.z-q.z)<1.7+r&&Math.abs(b.x-gx)<0.12+r)b.x=gx-s*(0.12+r)}
  // the fence, open at the two gates
  const south=GATES[0],east=GATES[1],inS=Math.abs(b.x-south.x)<south.w/2-r*0.5,inE=Math.abs(b.z-east.z)<east.w/2-r*0.5;
  b.x=clamp(b.x,BOUND.x0+r,inE?BOUND.x1+3:BOUND.x1-r);b.z=clamp(b.z,BOUND.z0+r,inS?BOUND.z1+3:BOUND.z1-r);
}
/** The gate a point has walked through, or null. */
export const throughGate=(x,z)=>GATES.find(g=>{const dx=x-g.x,dz=z-g.z;return dx*g.in[0]+dz*g.in[1]<-0.15&&Math.abs(dx*g.in[1]+dz*g.in[0])<g.w/2})||null;
/** The station you could use from here: 'tickets', a booth id, 'ride:' and a ride's id ('ride:kart' is the paddock's counter), 'kart:gate', or ''. fx, fz: where you look. */
export function stationAt(x,z,fx,fz){
  if(fz<-0.2&&KIOSKS.some(q=>Math.hypot(x-q.x,z-(q.z+1.8))<1.75))return 'tickets';
  {const p=toLocal(PADDOCK,x,z),q=PADDOCK.gate;if(fz>0.35&&Math.abs(p.z-q[1])<1.2&&p.x-q[0]<1.5&&p.x>-5.6)return 'kart:gate'}
  for(const id in RIDES){const q=RIDES[id],s=Math.sign(q.x);if(fx*s>0.35&&Math.abs(z-q.z)<1.5&&(x-q.x)*s>-1.6)return 'ride:'+id}
  let best='',d0=9;
  for(const id of Object.keys(BOOTHS)){
    const b=BOOTHS[id],p=toLocal(b,x,z),wide=id==='pigs'||id==='sack'||id==='bumper'||id==='log',reach=id==='pigs'?2.2:id==='sack'?2:1.35,side=wide?3:1.6;
    if(p.z<b.front||p.z>b.stand+reach||Math.abs(p.x)>side)continue;
    const look=-(fx*Math.sin(b.ry)+fz*Math.cos(b.ry));   // 1 when looking straight at it
    if(look<0.35)continue;
    const d=Math.abs(p.z-b.stand)+Math.abs(p.x);if(d<d0){d0=d;best=id}
  }
  return best;
}
/** The loops people stroll: closed lists of [x,z] on the open midway. */
export const STROLLS=[
  [[-3.2,26],[-5.2,20.5],[-5.5,12],[-5.4,2],[-6,-6],[-6.1,-10.6],[-3,-13],[2.5,-14.5],[4.2,-10.6],[6,-4],[5.6,2],[5.6,9],[5.3,16],[5.2,21],[2.8,25]],
  [[3.2,24],[2.6,19.5],[3,10],[2.2,0],[2.6,-9],[-1.8,-16],[-2.8,-6],[-2.6,4],[-3,11],[-2.8,19.5],[-1.5,26]],
  [[-9,-14.5],[-20,-15.5],[-24,-14],[-22,-12.8],[-12,-12.6],[-6,-12.8],[-2,-17.5],[-4.5,-18]],
  [[-3.2,83.5],[-5.6,79],[-5.7,68],[-5.5,58],[-5.6,46],[-5.4,36],[-2.6,33.4],[2.6,33.4],[5.4,38],[5.7,50],[5.4,60],[5.7,69],[5.2,79],[3,83.5]],
  [[-8,74.6],[-14,75.4],[-24,75.4],[-24.6,79.4],[-12,80],[0,79.4],[11,80],[24,79.6],[24.6,75.6],[14,75.2],[8,74.6]],
  [[2.8,30.6],[3.2,43],[3,53],[3.4,66],[1,72.4],[-2.8,67],[-3,55],[-2.7,42],[-2.6,30.6]],
  [[6.5,-13.6],[14,-15.5],[23,-15.8],[24.5,-12.9],[13,-12.4],[7.6,-12.2],[2,-18.5]],
];
