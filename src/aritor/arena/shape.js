// The inside of the Barbitseum as numbers: where its ground lies, what is solid, where fighters stand and people sit. Pure, so node can walk it;
// assets/aritor-arena.js and aritor-landmarks.js draw the same numbers.
//   openArena(P) -> P.arena      takes the plan's one solid disc away and puts in walls, gates and hills (safe to call again)
//     {p,x,y,z,yaw, world(r,a) -> [x,z], at(lx,lz) -> [x,z], local(x,z) -> [lx,lz], ground(x,z,foot) -> height or null (not the arena's to say),
//      near(x,z,f), bars[k].shut(yes), holds(x,z) (within its walls), onSand(x,z,y), inStands(x,z,y), hall: where the cells' building stands, halls: that and the lounge, by id}
//   CIRCLES [{a,r,school}] the hundred stone circles; HILLS; GATES, AISLES (angles); standAt(r) the seats' height at a distance from the middle
// The arena's own frame: the middle at 0,0, the chief gate toward local -z, angles as cos a on x and sin a on z.
import {toWorld} from '../plan.js';
import {TAU} from '../../lib/math.js';
import {mulberry32} from '../../lib/rng.js';

export const R_OUT=90,R_IN=86.5,SAND=45,WALL=4.6,SAND_Y=0.08,TOP=19,ROWS=26,ROW=(R_IN-SAND)/ROWS,LIFT=(TOP-WALL)/ROWS;
export const GATES=Array.from({length:5},(_,k)=>-Math.PI/2+k*TAU/5),AISLES=Array.from({length:10},(_,i)=>TAU*(i+0.5)/10-Math.PI/2);
// a gate's way in: the porch behind its doors, then a flight up under the seats that comes out among them
export const PORCH={half:4.4,from:74,to:R_OUT+0.4,h:7.5},FLIGHT={half:2.5,from:74,to:56.18,open:60.96,y:8.42};
// where the bets are taken in each porch: a counter across from the gatekeeper, v from the middle, u from the axis of the gate
export const WINDOW={v:84.4,u:3.35,len:2.2},windowSide=i=>i===TEGA?1:-1;
export const NOBLES={half:0.55,gate:1,r:55,y:9.4};            // the nobles' box: its half angle round east, the gate that leads to it
export const HILLS=[0.72,2.28,3.85,5.42].map((a,i)=>({a,r:25.5,top:3.1,h:2.05,ramp:5.2,w:1.15,yaw:a+[0.5,-0.4,0.35,-0.55][i]}));   // yaw: which way the ramp runs down (an angle)
for(const h of HILLS){h.x=Math.cos(h.a)*h.r;h.z=Math.sin(h.a)*h.r;h.fx=h.x+Math.cos(h.yaw)*(h.top+h.ramp+0.5);h.fz=h.z+Math.sin(h.yaw)*(h.top+h.ramp+0.5)}
export const TOWER_R=7.5;
// the five mouths the schools come in by, and the five the beasts do: every other aisle
export const MOUTHS=AISLES.map((a,i)=>({a,school:i%2?-1:(i/2)|0}));
export const HALL_AT=AISLES[8],HALL_R=62;                       // Tega's cells lie behind the last of them, reached from their own gate (civic/arenacells.js)
export const LOUNGE_AT=AISLES[2];                                  // and the nobles' lounge behind the third, reached from theirs (civic/arenalounge.js)
// the schools of a Kirodon, by the gate each comes in at (the color over it is the gate's)
export const SCHOOLS=['kalon','gado','tomah','fraya','tega'],TEGA=4;

const near=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// two staggered rows of stone circles round the edge. Half the fighters nearest a mouth are of its school, the rest of its neighbors'
export const CIRCLES=(()=>{const out=[];
  for(const [r,n,o] of [[41.4,52,0.5],[36.4,48,0.25]])for(let i=0;i<n;i++)out.push({a:TAU*(i+o)/n-Math.PI/2,r});
  out.sort((p,q)=>((p.a+Math.PI/2)%TAU)-((q.a+Math.PI/2)%TAU));
  const count=[0,0,0,0,0];
  out.forEach((c,i)=>{const own=[0,1,2,3,4].map(k=>[Math.abs(near(c.a,MOUTHS[k*2].a)),k]).sort((a,b)=>a[0]-b[0]),pick=own[[0,1,0,2][i%4]][1];
    // twenty of each, whoever stands where
    const k=count[pick]<20?pick:own.find(([,k])=>count[k]<20)[1];count[k]++;c.school=k;c.i=i});
  return out})();
export const rowOf=r=>Math.max(0,Math.min(ROWS-1,Math.floor((R_IN-r)/ROW)));
export const rowY=i=>TOP-LIFT*i;
export const aisleY=r=>WALL+0.95+(r-SAND-0.7)*(TOP+0.15-WALL-0.95)/(R_IN-0.1-SAND-0.7);
export const standAt=r=>rowY(rowOf(r));
export const flightY=r=>FLIGHT.y*(FLIGHT.from-r)/(FLIGHT.from-FLIGHT.to);

// height of the ground in the arena's frame for feet at `foot` (all over the place's own level); null: under the seats, where the arena has no say
export function floorAt(lx,lz,foot=0){
  const r=Math.hypot(lx,lz);if(r>R_OUT+0.4)return null;
  if(r<SAND+0.35){
    for(const h of HILLS){const dx=lx-h.x,dz=lz-h.z,d=Math.hypot(dx,dz);if(d>h.top+h.ramp+0.2)continue;if(d<h.top)return h.h;
      const c=Math.cos(h.yaw),s=Math.sin(h.yaw),v=dx*c+dz*s,u=dx*s-dz*c;if(v>0&&Math.abs(u)<h.w)return Math.max(SAND_Y,h.h*(1-Math.max(0,v-h.top+0.15)/h.ramp))}
    return SAND_Y;
  }
  const a=Math.atan2(lz,lx);
  for(const g of GATES){const d=near(a,g);if(Math.abs(d)>0.12)continue;const c=Math.cos(g),s=Math.sin(g),v=lx*c+lz*s,u=lz*c-lx*s;
    if(v>=PORCH.from&&Math.abs(u)<PORCH.half+0.3){if(foot<8||v>R_IN)return 0}
    else if(v>FLIGHT.to&&v<PORCH.from&&Math.abs(u)<FLIGHT.half+0.05){const y=flightY(v);if(v<FLIGHT.open||foot<standAt(r)-1.4)return y}}
  if(r>R_IN)return null;
  if(foot<standAt(r)-2.2)return null;
  for(const g of AISLES){const u=r*Math.sin(near(a,g));if(Math.abs(u)<1.02&&Math.abs(near(a,g))<0.1)return aisleY(r)}
  return standAt(r);
}

// where people sit: every row but the ones the aisles, the flights and the nobles' box take. {x,z,y,a,row,noble,k,free}
// (free: the ones beside an aisle, left for a crawler)
let SEATS=null;
export function seatList(){
  if(SEATS)return SEATS;SEATS=[];const R=mulberry32(4411);
  for(let i=1;i<ROWS;i++){const r=R_IN-ROW*i+0.02,y=rowY(i),n=Math.floor(TAU*r/0.74);   // on the edge of the row behind, feet on their own
    for(let j=0;j<n;j++){const a=j/n*TAU+(i%2)*0.004;
      if(AISLES.some(g=>Math.abs(r*Math.sin(near(a,g)))<1.35&&Math.abs(near(a,g))<0.2))continue;
      if(GATES.some(g=>Math.abs(near(a,g))<0.1&&Math.abs(r*Math.sin(near(a,g)))<FLIGHT.half+0.6&&r>FLIGHT.to-0.4&&r<FLIGHT.open+0.7))continue;
      const noble=Math.abs(near(a,0))<NOBLES.half,edge=Math.abs(Math.abs(near(a,0))-NOBLES.half)*r<0.7;if(edge||noble&&r<56.8)continue;
      SEATS.push({x:Math.cos(a)*r,z:Math.sin(a)*r,y,a,row:i,noble,k:R(),free:!noble&&AISLES.some(g=>Math.abs(near(a,g))<0.2&&Math.abs(r*Math.sin(near(a,g)))<2.05)})}}
  return SEATS;
}

export function openArena(P){
  if(P.arena)return P.arena;const p=P.place('barbitseum');if(!p)return null;
  for(let c=0;c<3600;c++)for(const s of [...P.solidsOf(c)])if(s.r===p.r&&Math.hypot(s.x-p.x,s.z-p.z)<0.1)P.removeSolid(s);
  const at=(lx,lz)=>toWorld(p,lx,lz),co=Math.cos(p.yaw),si=Math.sin(p.yaw),local=(x,z)=>{const dx=x-p.x,dz=z-p.z;return [dx*co-dz*si,dx*si+dz*co]};
  // everything solid within the outer wall is the arena's own list, in squares of 6 m
  const Q=6,grid=new Map(),put=(o,fn)=>{const r=(o.r??Math.hypot(o.w,o.d)/2)+1;for(let i=Math.floor((o.x-r)/Q);i<=(o.x+r)/Q;i++)for(let j=Math.floor((o.z-r)/Q);j<=(o.z+r)/Q;j++)fn(i*8192+j)};
  const add=o=>{put(o,k=>(grid.get(k)||grid.set(k,[]).get(k)).push(o));return o};
  // a wall along the tangent (or, turned, along the radius) at angle a: middle at v outward and u along, length w, depth d
  const wall=(a,v,u,w,d,top,bot,out=add)=>{const c=Math.cos(a),s=Math.sin(a),[x,z]=at(c*v-s*u,s*v+c*u);return out({x,z,yaw:p.yaw-a-Math.PI/2,w,d,top:p.y+top,bot:bot===undefined?undefined:p.y+bot})};
  // round the outside, bay by bay, but for the gates. The street's own people keep out of the doorways: only a crawler goes in (off: walk.js)
  const N=72,W=2*R_OUT*Math.tan(Math.PI/N)+0.06,city=o=>{P.addSolid(o);return o};
  for(let i=0;i<N;i++){const a=TAU*(i+0.5)/N-Math.PI/2,k=GATES.findIndex(g=>Math.abs(near(a,g))<0.075);if(k<0)wall(a,R_OUT-0.9,0,W,1.8,22,undefined,city)}
  for(const [i,g] of GATES.entries())wall(g,WINDOW.v,windowSide(i)*WINDOW.u,0.54,WINDOW.len+0.12,1.1);
  for(const g of GATES){for(const s of [-1,1]){wall(g,R_OUT-0.9,s*(PORCH.half+2.1),4.2,3,22,undefined,city);if((g===GATES[TEGA]||g===GATES[NOBLES.gate])&&s>0)for(const [a,b] of [[PORCH.from-0.3,79],[81.35,88.3]]){wall(g,(a+b)/2,PORCH.half+0.3,0.6,b-a,PORCH.h);wall(g,a<76?b-0.25:a+0.25,PORCH.half-0.3,1.1,0.5,3.3)}   // (the way to the cells, and to the lounge, between two piers)
      else wall(g,(PORCH.from+88)/2,s*(PORCH.half+0.3),0.6,88-PORCH.from+0.6,PORCH.h);
      wall(g,PORCH.from-0.3,s*(FLIGHT.half+PORCH.half+0.3)/2,PORCH.half-FLIGHT.half+0.3,0.6,PORCH.h);
      wall(g,(FLIGHT.to+PORCH.from)/2,s*(FLIGHT.half+0.2),0.4,PORCH.from-FLIGHT.to,9.4,-1);
      wall(g,(FLIGHT.to+FLIGHT.open)/2,s*(FLIGHT.half+0.2),0.4,FLIGHT.open-FLIGHT.to+0.3,standAt(FLIGHT.open)+0.95,8)}
    wall(g,FLIGHT.open+0.1,0,FLIGHT.half*2+0.8,0.4,standAt(FLIGHT.open)+0.95,standAt(FLIGHT.open)-0.6);
    const o=wall(g,R_OUT-0.5,0,PORCH.half*2,1.2,6,undefined,city);o.off=true}
  // the wall round the sand and the rail on it, and the wall behind the last row
  for(let i=0;i<60;i++){const a=TAU*(i+0.5)/60-Math.PI/2;wall(a,SAND+0.35,0,2*SAND*Math.tan(Math.PI/60)+0.12,0.7,WALL+0.9,2.6);
    const m=MOUTHS.find(m=>Math.abs(near(a,m.a))<TAU/60*0.75);if(!m)wall(a,SAND+0.35,0,2*SAND*Math.tan(Math.PI/60)+0.12,0.7,WALL+0.9)}
  // beside each mouth, and the bars in it
  const bars=MOUTHS.map(m=>{for(const s of [-1,1])wall(m.a,SAND+0.35,s*(1.5+1.65),3.3,0.7,WALL);const o=wall(m.a,SAND+0.45,0,3,0.3,3.6);
    return {a:m.a,school:m.school,solid:o,open:0,shut(v){o.off=!v}}});
  for(let i=0;i<72;i++){const a=TAU*(i+0.5)/72;wall(a,R_IN+0.4,0,2*R_IN*Math.tan(Math.PI/72)+0.1,0.8,22.4,12)}
  // the nobles' box: a rail in front and one down either side, and a rope with two guards across its gate's flight
  for(let i=0;i<20;i++)wall(NOBLES.half*(2*(i+0.5)/20-1),NOBLES.r-0.2,0,NOBLES.r*NOBLES.half*2/20+0.1,0.5,NOBLES.y+1.1,6);
  for(const s of [-1,1])for(let r=NOBLES.r;r<R_IN-1;r+=5)wall(s*NOBLES.half,r+2.6,0,0.3,5.3,standAt(r+5)+1.05,standAt(r)-0.6);
  wall(GATES[NOBLES.gate],PORCH.from-0.2,0,FLIGHT.half*2,0.4,1.2);
  // the Watch Tower's foot
  {const [x,z]=at(0,0);add({x,z,r:TOWER_R,top:p.y+40})}
  const hallAt=a=>{const [x,z]=at(Math.cos(a)*HALL_R,Math.sin(a)*HALL_R);return {x,z,yaw:p.yaw+Math.PI/2-a,y:p.y}};
  const A={p,hall:hallAt(HALL_AT),halls:{arenacells:hallAt(HALL_AT),arenalounge:hallAt(LOUNGE_AT)},x:p.x,y:p.y,z:p.z,yaw:p.yaw,at,local,world:(r,a)=>at(Math.cos(a)*r,Math.sin(a)*r),wall:(a,...r)=>wall(a,...r),bars,add,
    // yaw of somebody who looks along an angle of the arena's frame (people face -z at yaw 0)
    face:a=>p.yaw-a-Math.PI/2,
    ground(x,z,foot){if(Math.abs(x-p.x)>91||Math.abs(z-p.z)>91)return null;const [lx,lz]=local(x,z),y=floorAt(lx,lz,(foot??p.y)-p.y);return y===null?null:p.y+y},
    near(x,z,f){if(Math.abs(x-p.x)>94||Math.abs(z-p.z)>94)return;const L=grid.get(Math.floor(x/Q)*8192+Math.floor(z/Q));if(L)for(const s of L)f(s)},
    holds:(x,z)=>Math.abs(x-p.x)<R_OUT+1&&Math.abs(z-p.z)<R_OUT+1&&Math.hypot(x-p.x,z-p.z)<R_OUT+1,
    onSand(x,z,y=p.y){return Math.hypot(x-p.x,z-p.z)<SAND&&y<p.y+3.5},
    inStands(x,z,y){const r=Math.hypot(x-p.x,z-p.z);return r>SAND&&r<R_IN&&y>p.y+WALL-0.3}};
  P.seats||=[];for(const s of seatList())if(s.free){const [x,z]=at(s.x,s.z);P.seats.push({x,z,y:p.y+s.y,seat:LIFT,yaw:A.face(s.a+Math.PI)})}
  P.stale=true;return P.arena=A;
}
