// The roof terrace on the longest of the college's halls, and the stair up to it: one source for what is walked on (plan.js), what is drawn
// (assets/aritor-college.js) and where things stand (quest-places.js). In the hall's own frame: x along it, front toward -z, y over its ground.
// Pure.   roofWorks(p) -> {decks,solids,spots,props,lanterns} in the world      roofPoint(p,x,z,y=ROOF.y) -> {x,y,z}
import {lerp} from '../lib/math.js';
export const ROOF={x0:15.6,x1:47.7,z0:-9.8,z1:10.7,y:13.62};
// up the end of the hall from the corner of the quad, round a landing, and along the back of it to a gap in the railing
const w=2.6,z=12.1;
export const STAIR={w,rail:1.05,
  a:{x:49.1,z0:-9,z1:10.8,y0:0,y1:7.2},             // the first flight climbs toward +z
  mid:{x0:47.8,x1:50.4,z0:10.8,z1:13.4,y:7.2},
  b:{z,x0:47.8,x1:30.2,y0:7.2,y1:ROOF.y},           // the second toward -x
  top:{x0:27.6,x1:30.2,z0:10.4,z1:13.4,y:ROOF.y}};
export const SCOPE={x:43.2,z:-5.6,yaw:-0.95,r:1.5};      // the gadoscope's round footing; its long glass looks along yaw
export const DESK={x:39.4,z:-7.9,yaw:Math.PI,w:1.9,d:0.85,seat:[39.4,-6.95]};
export const RINGS={x:31.4,z:0.6,r:6.4};                 // the inlay of the paving
export const BENCHES=[[22.4,-8.6,Math.PI],[29.6,-8.6,Math.PI],[46.5,4.2,Math.PI/2],[21.2,9.5,0],[37.6,9.5,0]];   // (they look in, at the inlay)
export const POTS=[[17.2,-8.2,0],[17.2,9.1,1],[46.2,9.2,2],[25.9,-8.7,1],[25.4,9.4,0],[34,-8.7,2],[32.4,9.5,1],[46.4,0.2,0]];
export const SHELTER={x0:16.2,x1:20.2,z0:-3.2,z1:4.4,h:2.7};   // a lean-to against the gable, with the college's old charts

const at=(p,x,z)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return [p.x+x*c+z*s,p.z-x*s+z*c]};
export const roofPoint=(p,x,z,y=ROOF.y)=>{const [X,Z]=at(p,x,z);return {x:X,y:p.y+y,z:Z}};
export function roofWorks(p){
  const decks=[],solids=[],spots=[],props=[],lanterns=[],R=ROOF,S=STAIR,PI=Math.PI;
  const deck=(x0,x1,z0,z1,y0,y1=y0,turn=0)=>{const [x,z]=at(p,(x0+x1)/2,(z0+z1)/2),a=Math.abs(x1-x0),b=Math.abs(z1-z0);decks.push({kind:'roof',x,z,yaw:p.yaw+turn,w:turn?b:a,d:turn?a:b,y0:p.y+y0,y1:p.y+y1,rail:false})};
  const box=(x0,x1,z0,z1,top)=>{const [x,z]=at(p,(x0+x1)/2,(z0+z1)/2);solids.push({x,z,yaw:p.yaw,w:x1-x0,d:z1-z0,top:p.y+top})};
  deck(R.x0,R.x1,R.z0,R.z1,R.y);deck(S.top.x0,S.top.x1,S.top.z0,S.top.z1,R.y);
  deck(S.a.x-w/2,S.a.x+w/2,S.a.z0,S.a.z1,S.a.y0,S.a.y1);deck(S.mid.x0,S.mid.x1,S.mid.z0,S.mid.z1,S.mid.y);deck(S.b.x1,S.b.x0,z-w/2,z+w/2,S.b.y0,S.b.y1,-PI/2);
  // the railing all round, with a gap where one comes up; the gable of the tiled roof closes the fourth side
  const rail=R.y+1.1,t=0.17;box(R.x0,R.x1,R.z0-t,R.z0+t,rail);box(R.x1-t,R.x1+t,R.z0,R.z1,rail);box(R.x0,S.top.x0,R.z1-t,R.z1+t,rail);box(S.top.x1,R.x1,R.z1-t,R.z1+t,rail);box(R.x0-0.6,R.x0+0.05,R.z0,R.z1,R.y+4.6);
  // the stair's outer wall, in lengths that follow the slope
  const n=9;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;
    box(S.a.x+w/2-0.12,S.a.x+w/2+0.2,lerp(S.a.z0,S.a.z1,a),lerp(S.a.z0,S.a.z1,b),lerp(S.a.y0,S.a.y1,b)+S.rail);
    box(lerp(S.b.x0,S.b.x1,b),lerp(S.b.x0,S.b.x1,a),z+w/2-0.12,z+w/2+0.2,lerp(S.b.y0,S.b.y1,b)+S.rail)}
  box(S.mid.x1-0.12,S.mid.x1+0.2,S.mid.z0,S.mid.z1+0.2,S.mid.y+S.rail);box(S.mid.x0,S.mid.x1,S.mid.z1-0.12,S.mid.z1+0.2,S.mid.y+S.rail);
  box(S.top.x0-0.2,S.top.x0+0.12,R.z1,S.top.z1+0.2,rail);box(S.top.x0,S.top.x1,S.top.z1-0.12,S.top.z1+0.2,rail);
  const post=(x,z,r,h)=>{const [X,Z]=at(p,x,z);solids.push({x:X,z:Z,r,top:p.y+R.y+h})};
  post(SCOPE.x,SCOPE.z,0.75,1.6);for(const [x,z] of POTS)post(x,z,0.42,0.8);
  box(DESK.x-DESK.w/2,DESK.x+DESK.w/2,DESK.z-DESK.d/2,DESK.z+DESK.d/2,R.y+0.95);
  const H=SHELTER;for(const q of [H.z0,H.z1])post(H.x1,q,0.12,H.h);box(H.x0,H.x0+0.6,H.z0+0.5,H.z1-0.5,R.y+2);
  // who is up there: somebody at the long glass and somebody writing, by night and in the dark hour most of all; readers by day
  const spot=(act,x,z,yaw,chance,o)=>{const q=roofPoint(p,x,z);spots.push({act,...q,yaw:p.yaw+yaw,who:'scholar',chance,...o})};
  {const a=SCOPE.yaw,q=1.75;spot('watch',SCOPE.x+Math.sin(a)*q+0.5,SCOPE.z+Math.cos(a)*q,a,[0.9,1,0.9,1,0.1,0.5,0.2])}
  spot('sit',...DESK.seat,0,[0.8,1,0.9,1,0.2,0.5,0.3]);spot('read',19.0,2.2,PI/2+PI,[0.3,0.1,0,0.1,0.7,0.8,0.6]);
  for(const [x,z,yaw] of BENCHES){const q=roofPoint(p,x,z);props.push({kind:'bench',...q,yaw:p.yaw+yaw});box(x-(yaw%PI?0.35:1.05),x+(yaw%PI?0.35:1.05),z-(yaw%PI?1.05:0.35),z+(yaw%PI?1.05:0.35),R.y+0.5)}
  const lamp=(x,z,yaw,y)=>{const q=roofPoint(p,x,z,y);lanterns.push(q.x,q.y,q.z,p.yaw+yaw);const [X,Z]=[q.x,q.z];solids.push({x:X,z:Z,r:0.12,top:q.y+3})};
  lamp(46.9,-1.8,PI/2,R.y);lamp(26.9,9.9,PI,R.y);lamp(20.9,-9.1,0,R.y);
  {const [x,z]=at(p,S.a.x+w/2+0.7,S.a.z0-0.8);lanterns.push(x,NaN,z,p.yaw-PI/2)}   // (this one on the ground: plan.js finds it)
  return {decks,solids,spots,props,lanterns};
}

