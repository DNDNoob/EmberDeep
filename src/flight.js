// Riding something that flies, for any scene: takeoff, flying, hovering, landing. Pure numbers (no THREE, no DOM), so node can fly it.
// The craft is a PROFILE of numbers (speeds, weight, how fast it turns) and the world is an AIR of four questions, so a living dragon, a
// glider or a ship is another profile and another scene is another air. Aritor's metal dragon is the first of each: METAL_DRAGON below,
// createAir() in src/aritor/air.js, and src/aritor/dragon-ride.js for getting on and off, the camera, the party and the sounds.
//
//   const F=createFlight(METAL_DRAGON,air,{x,y,z,yaw});  each frame: const ev=F.step(dt,{fwd,turn,rise,surge,yaw,pitch})
//     fwd -1..1 (back is a brake, then a slow reverse), turn -1..1, rise -1..1 (up, down), surge held or not,
//     yaw/pitch: where the rider looks (yaw 0 = -z, PI/2 = +x; pitch up is positive). The craft turns after the look, never the look after it.
//   F.body {x,y,z,vx,vy,vz,yaw,pitch,roll}: y is the bottom of the craft (its feet when they are down)
//   F.mode 'landed' | 'fly' | 'land' (coming down by itself to F.spot)
//   F.land(): come down to the nearest good spot, false if there is none; any stick but down takes the reins back
//   ev {tookOff,landed (speed it touched at),bump (0..1),turned: radians the turn stick swung the look}
//
// air: ceiling?(x,z)  how high one may go there, where that is not the profile's own
//      floor(x,z,out?)  the highest thing under a craft at (x,z), water included       clear(x,z) how far above it to stay (waves, roofs)
//      spot(x,z,yaw)    the nearest place to set down -> {x,y,z, maybe yaw,pitch,roll} or null           push(b) -> how strongly the edge of the world holds: writes
//                                                                                     b.vx, b.vz; optional
import {clamp} from './lib/math.js';
import {angDiff} from './lib/anim.js';

export const METAL_DRAGON={
  cruise:32,surge:58,dive:74,reverse:7,         // m/s: about 70, 130 and 165 miles an hour
  accel:15,surgeAccel:24,brake:26,coast:0.42,   // m/s each second; coast is the share of speed lost a second with the stick let go
  weight:9,                                     // what a dive adds and a climb takes, m/s each second straight down
  grip:2.6,                                     // how quickly the way it goes follows the way it points
  lift:15,sink:13,liftEase:3.2,                 // rising and sinking on the stone
  turn:1.9,turnFast:0.95,stick:1.25,            // radians a second: at a hover, at full surge, and what the turn stick swings the look by
  climb:0.95,                                   // steepest nose, radians
  bank:0.75,bankEase:3.4,noseEase:4.2,
  ceiling:304.8,                                // a thousand feet
  radius:2.3,span:5.6,                          // body and wing tips
  hop:5.5,takeoff:7,landSpeed:9,
};
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));

export function createFlight(C,air,at={}){
  const b={x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,roll:0,...at};
  const F={body:b,mode:'landed',spot:null,speed:0,surging:0,held:0,
    get flying(){return F.mode!=='landed'},
    // how high it is over whatever is below
    get height(){return b.y-air.floor(b.x,b.z)}};
  let along=0,lift=0,landT=0,fresh=0;
  // the floor under the whole craft: its middle, a ring at its body, and the wing tips
  const under=(x,z,yaw)=>{
    let top=air.floor(x,z);const s=Math.sin(yaw),c=Math.cos(yaw),R=C.radius,W=C.span;
    for(const [f,r] of [[R,0],[-R,0],[R*2,0],[0,R],[0,-R],[-R*0.4,W],[-R*0.4,-W]])top=Math.max(top,air.floor(x+s*f+c*r,z-c*f+s*r));
    return top;
  };
  F.under=under;
  F.place=q=>{Object.assign(b,{vx:0,vy:0,vz:0,pitch:0,roll:0},q);along=lift=0;F.spot=null;F.mode='landed';F.speed=F.surging=0};
  F.takeOff=()=>{if(F.mode==='landed'){F.mode='fly';lift=C.takeoff;fresh=0.5;return true}return false};
  F.hover=()=>{if(F.mode==='land'){F.mode='fly';F.spot=null}};
  F.land=()=>{if(F.mode!=='fly')return F.mode==='land';const q=air.spot(b.x+b.vx*0.6,b.z+b.vz*0.6,b.yaw,b.y);if(!q)return false;F.spot=q;F.mode='land';landT=0;return true};

  function steer(dt,it,ev){
    const f=clamp(it.fwd||0,-1,1),t=clamp(it.turn||0,-1,1),u=clamp(it.rise||0,-1,1),fast=clamp(along/C.surge,0,1);
    ev.turned+=t*C.stick*dt;
    F.surging=damp(F.surging,it.surge&&f>0?1:0,5,dt);
    // the nose comes round after the look, more slowly the faster it goes
    const rate=C.turn+(C.turnFast-C.turn)*fast,want=angDiff(b.yaw,it.yaw+ev.turned),turn=clamp(want*3.2,-rate,rate);
    b.yaw+=turn*dt;if(b.yaw>Math.PI)b.yaw-=2*Math.PI;else if(b.yaw<-Math.PI)b.yaw+=2*Math.PI;
    // it dives and climbs where the rider looks, but only under way: at a hover looking about leaves it level
    const go=clamp(Math.abs(along)/9,0,1),nose=f>0||along>4?clamp(it.pitch,-C.climb,C.climb)*go:0;
    b.pitch=damp(b.pitch,nose,C.noseEase,dt);
    b.roll=damp(b.roll,clamp(turn/C.turn*(0.35+fast*1.3)*C.bank+t*0.18,-C.bank,C.bank),C.bankEase,dt);
    // speed along the nose
    const top=(C.cruise+(C.surge-C.cruise)*(it.surge?1:0));
    if(f>0){if(along<top*f)along=Math.min(top*f,along+(it.surge?C.surgeAccel:C.accel)*dt);else along=damp(along,top*f,0.5,dt)}
    else if(f<0)along=along>0?Math.max(0,along-C.brake*-f*dt):Math.max(-C.reverse*-f,along-6*dt);
    else along=Math.abs(along)<0.4?0:along*Math.exp(-C.coast*dt)-Math.sign(along)*Math.min(Math.abs(along),2.4*dt);
    if(along>3)along=clamp(along-C.weight*Math.sin(b.pitch)*dt,0,C.dive);
    // rising and sinking, held to the ceiling
    const top_=air.ceiling?.(b.x,b.z)??C.ceiling,room=clamp((top_-b.y)/14,0,1);lift=damp(lift,u>0?u*C.lift*room:u*C.sink,C.liftEase,dt);
    if((fresh-=dt)>0)lift=Math.max(lift,C.takeoff*0.8);
    const cp=Math.cos(b.pitch),wx=Math.sin(b.yaw)*cp*along,wz=-Math.cos(b.yaw)*cp*along,wy=Math.sin(b.pitch)*along;
    const k=1-Math.exp(-C.grip*dt);b.vx+=(wx-b.vx)*k;b.vz+=(wz-b.vz)*k;b.vy=damp(b.vy,(wy>0?wy*room:wy)+lift,C.grip*1.6,dt);
  }
  // coming down by itself: over the spot first, then onto it
  function settle(dt,it,ev){
    const q=F.spot,dx=q.x-b.x,dz=q.z-b.z,d=Math.hypot(dx,dz),h=b.y-q.y;landT+=dt;
    if((it.fwd||it.turn||it.rise>0)&&landT>0.25){F.hover();return steer(dt,it,ev)}
    along=damp(along,0,3,dt);lift=0;
    const v=Math.min(C.landSpeed*1.6,d*1.5),k=1-Math.exp(-3.2*dt);b.vx+=((d>0.01?dx/d*v:0)-b.vx)*k;b.vz+=((d>0.01?dz/d*v:0)-b.vz)*k;
    // keep height until it is overhead, then sink ever more gently
    const down=d>C.radius*1.4?-Math.min(C.landSpeed,Math.max(0,h-(6+d*0.5))):-Math.min(C.landSpeed*1.5,0.8+h*0.9);
    b.vy=damp(b.vy,down,4,dt);b.pitch=damp(b.pitch,h<1.6?q.pitch||0:h<9?0.10:0,3,dt);b.roll=damp(b.roll,h<1.6?q.roll||0:0,3,dt);
    const round=q.yaw===undefined||Math.abs(angDiff(b.yaw,q.yaw))<0.05;
    if(!round&&h<1.4)b.vy=damp(b.vy,(0.9-h)*2,8,dt);   // it finishes turning before it touches
    if(q.yaw!==undefined)b.yaw+=clamp(angDiff(b.yaw,q.yaw),-1,1)*Math.min(1,1.6*dt);
    // the last of it is exact: straight onto the spot, feet down
    if(d<C.radius*1.4&&h<1.2&&round){b.x=damp(b.x,q.x,6,dt);b.z=damp(b.z,q.z,6,dt);if(h<=0.03+Math.max(0,-b.vy*dt)){ev.landed=Math.max(0.01,-b.vy);F.place({x:q.x,y:q.y,z:q.z,yaw:q.yaw??b.yaw,pitch:q.pitch||0,roll:q.roll||0});return}}
    if(landT>40){F.hover()}
  }
  // move, and never through anything: over what is low enough to hop, along what is not
  function move(dt,ev){
    const held=air.push?.(b,dt)||0;F.held=held;
    const clear=air.clear?.(b.x,b.z)??1,coming=F.mode==='land'&&Math.hypot(F.spot.x-b.x,F.spot.z-b.z)<C.radius*1.4;
    // something ahead that it can rise over in time: the stone pushes off it
    const v=Math.hypot(b.vx,b.vz);
    if(!coming&&v>5){for(const s of [0.35,0.8]){const need=under(b.x+b.vx*s,b.z+b.vz*s,b.yaw)+clear-b.y-b.vy*s;if(need>0&&need<C.hop*(0.6+s*1.6))b.vy=Math.max(b.vy,b.vy+Math.min(need/s*3.5,60)*dt)}}
    let ny=b.y+b.vy*dt;
    const need=(x,z)=>coming?-Infinity:under(x,z,b.yaw)+clear,step=1.1+Math.max(0,b.vy)*dt;
    const ox=b.x,oz=b.z,nx=ox+b.vx*dt,nz=oz+b.vz*dt,ok=(x,z)=>need(x,z)-Math.max(ny,b.y)<=step;
    let x=nx,z=nz;
    if(!ok(nx,nz)){
      const speed=v;
      if(ok(nx,oz)){z=oz;b.vz=0}else if(ok(ox,nz)){x=ox;b.vx=0}else{x=ox;z=oz;b.vx*=-0.18;b.vz*=-0.18}
      const now=Math.hypot(b.vx,b.vz),lost=speed-now;along*=clamp(now/(speed||1),0,1);ev.bump=Math.max(ev.bump,clamp(lost/26,0,1));
      b.vy=Math.max(b.vy,2.5);   // and it climbs the wall rather than hang on it
    }
    b.x=x;b.z=z;
    const low=need(x,z);
    if(ny<low){ny=Math.max(ny,Math.min(low,b.y+22*dt));if(b.vy<0){if(b.vy<-9)ev.bump=Math.max(ev.bump,clamp(-b.vy/40,0,1));b.vy=0;lift=Math.max(0,lift)}}
    {const c=air.ceiling?.(x,z)??C.ceiling;if(ny>c){ny=c;b.vy=Math.min(0,b.vy)}}
    b.y=ny;
  }
  F.step=(dt,it={})=>{
    const ev={tookOff:false,landed:0,bump:0,turned:0};it={yaw:b.yaw,pitch:0,...it};
    if(F.mode==='landed'){if(it.rise>0||it.fwd>0)ev.tookOff=F.takeOff();else{ev.turned=(it.turn||0)*C.stick*dt;return ev}}
    // small slices: never more than 0.8 m at a time
    const n=Math.max(1,Math.ceil(dt*Math.max(20,Math.hypot(b.vx,b.vy,b.vz)/0.8)));
    for(let i=0;i<n&&F.mode!=='landed';i++){F.mode==='land'?settle(dt/n,it,ev):steer(dt/n,it,ev);if(F.mode!=='landed')move(dt/n,ev)}
    F.speed=Math.hypot(b.vx,b.vy,b.vz);return ev;
  };
  return F;
}
