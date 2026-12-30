// How a fighter gets about on the sand (kirodon.js, vreh.js): round the tower, round the hills or up their one ramp, and never through the wall or
// anybody. Pure; everything is in the arena's own frame (shape.js).
//   createSteps({F,up(f),free(f)}) -> {go(f,x,z,speed,dt,{into,room}) -> there yet?, held(f,x,z) -> [x,z], turn(f,to,dt,k), dist, toward, sameLevel}
//     room: how close they come to each other. free: somebody the wall does not hold (they are still coming in through it);
//     floor: the height of the ground, where more than hills stands on it (stage.js)
import {HILLS,SAND,TOWER_R,floorAt} from './shape.js';
import {clamp} from '../../lib/math.js';

export const near=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// which hill, if any, somebody is on (the ramp counts)
export function hillAt(x,z){for(const [i,h] of HILLS.entries()){const dx=x-h.x,dz=z-h.z,d=Math.hypot(dx,dz);if(d>h.top+h.ramp+0.3)continue;if(d<h.top)return i;const c=Math.cos(h.yaw),s=Math.sin(h.yaw),v=dx*c+dz*s,u=dx*s-dz*c;if(v>0&&Math.abs(u)<h.w&&v<h.top+h.ramp-0.2)return i}return -1}

export function createSteps({F,up,free=()=>false,floor=floorAt}){
  // step toward (tx,tz): round the tower, round the hills or up their one ramp, and never into the wall or anybody
  function go(f,tx,tz,v,dt,{into=0,room=1.2}={}){
    const mine=hillAt(f.x,f.z),there=hillAt(tx,tz);let x=tx,z=tz;
    if(mine>=0&&there!==mine){const h=HILLS[mine];x=h.fx;z=h.fz}
    else if(there>=0&&mine!==there){const h=HILLS[there];if(Math.hypot(h.fx-f.x,h.fz-f.z)>1.1){x=h.fx;z=h.fz}else{x=h.x;z=h.z}}
    let dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);if(d<0.03){f.v=0;return true}dx/=d;dz/=d;
    // what stands in the way is gone round on the shorter side
    if(mine<0)for(const [ox,oz,or] of [[0,0,TOWER_R+1.1],...HILLS.map((h,i)=>[h.x,h.z,i===there?0:h.top+1.5]),...HILLS.map((h,i)=>[h.x+Math.cos(h.yaw)*(h.top+2),h.z+Math.sin(h.yaw)*(h.top+2),i===there?0:2.7])]){if(!or)continue;const ex=ox-f.x,ez=oz-f.z,along=ex*dx+ez*dz,off=ex*dz-ez*dx,q=Math.hypot(ex,ez);
      if(along>0&&along<or+5&&Math.abs(off)<or&&along<d+or){const s=off>0?1:-1,k=clamp(1.5-(q-or)/3,0,1.6),px=-ez/q*s,pz=ex/q*s;dx=dx*(1-Math.min(1,k)*0.6)+px*k;dz=dz*(1-Math.min(1,k)*0.6)+pz*k;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l}}
    for(const g of F){if(g===f||!up(g))continue;const ex=f.x-g.x,ez=f.z-g.z,q=ex*ex+ez*ez;if(q<room*room&&q>1e-6){const l=Math.sqrt(q),k=(room-l)*0.9;dx+=ex/l*k;dz+=ez/l*k}}
    const l=Math.hypot(dx,dz)||1,step=Math.min(v*dt,Math.max(0,d-into));let nx=f.x+dx/l*step,nz=f.z+dz/l*step;
    [nx,nz]=held(f,nx,nz);
    f.v=Math.hypot(nx-f.x,nz-f.z)/Math.max(1e-3,dt);if(f.v>0.05)turn(f,Math.atan2(nz-f.z,nx-f.x),dt,8);f.x=nx;f.z=nz;return d<=into+0.05;
  }
  // nobody goes through the wall, the tower or the side of a hill
  function held(f,nx,nz){
    const r=Math.hypot(nx,nz);if(r>SAND-1.1&&!free(f)){nx*=(SAND-1.1)/r;nz*=(SAND-1.1)/r}if(r<TOWER_R+0.6){const k=(TOWER_R+0.6)/(r||1);nx*=k;nz*=k}
    // up against the side of a hill: along it, whichever way is open
    const y=floor(f.x,f.z),open=(x,z)=>Math.abs(floor(x,z)-y)<0.42;if(open(nx,nz))return [nx,nz];const dx=nx-f.x,dz=nz-f.z,s=f.i%2?1:-1;
    for(const a of [0.8,-0.8,1.5,-1.5,2.2,-2.2]){const c=Math.cos(a*s),q=Math.sin(a*s),x=f.x+dx*c-dz*q,z=f.z+dx*q+dz*c;if(open(x,z))return [x,z]}
    return [f.x,f.z];
  }
  const turn=(f,to,dt,k)=>{f.a+=near(to,f.a)*Math.min(1,dt*k)};
  const dist=(f,g)=>Math.hypot(f.x-g.x,f.z-g.z),toward=(f,g)=>Math.atan2(g.z-f.z,g.x-f.x),sameLevel=(f,g)=>Math.abs(floor(f.x,f.z)-floor(g.x,g.z))<0.9;
  return {go,held,turn,dist,toward,sameLevel};
}
