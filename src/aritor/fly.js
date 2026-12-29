// TEMPORARY: tap H to fly round Aritor and look at it; tap again to fall back to somewhere you may stand. Pure (no DOM), node can fly it.
// To remove: this file, the lines marked [fly] in room.js, the `fly` row in input.js (and in room-controls.js).
import {MOVE,scaleFor} from '../movement.js';
import {clamp,smoothstep} from '../lib/math.js';
import {WORLD,LAND} from './config.js';

const SC=scaleFor(1.6);
export const FLY={speed:3*MOVE.sprint*SC,climb:16,ease:8,lift:2,clear:1,margin:300,ceil:600,fall:45,g:MOVE.gravity*SC,drift:100};

const X0=LAND.x0,Z0=LAND.z0,X1=WORLD.x0+WORLD.size,Z1=LAND.z1;   // the island and the water round it

// can one walk from (x,z) to `far` meters off, by the walker's own rule? Outward first, so open ground answers at once.
export function leadsOut(walk,x,z,far=24,G=1.5){
  const seen=new Set([0]),todo=[[0,0,0]];
  for(let n=0;todo.length&&n<900;n++){
    let k=0;for(let i=1;i<todo.length;i++)if(todo[i][2]>todo[k][2])k=i;
    const [i,j,d]=todo[k];todo[k]=todo[todo.length-1];todo.pop();if(d>=far)return true;
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
      const a=i+di,b=j+dj,key=a*4096+b;if(seen.has(key))continue;
      let px=x+i*G,pz=z+j*G,ok=true;for(let s=1;ok&&s<=4;s++){const nx=x+(i+di*s/4)*G,nz=z+(j+dj*s/4)*G;ok=walk.allowed(nx,nz,px,pz);px=nx;pz=nz}
      if(ok){seen.add(key);todo.push([a,b,Math.hypot(a,b)*G])}
    }
  }
  return false;
}
// room to stand with most of the way round free, and a way off from there
const good=(walk,x,z)=>{
  if(x<X0+10||x>X1-10||z<Z0+10||z>Z1-10||!walk.allowed(x,z,x,z)||walk.blocked(x,z,undefined,0.45)||walk.adrift?.(x,z))return false;
  let free=0;for(let i=0;i<8;i++)if(walk.allowed(x+Math.cos(i*Math.PI/4)*0.5,z+Math.sin(i*Math.PI/4)*0.5,x,z))free++;
  return free>=6&&leadsOut(walk,x,z);
};
// the nearest good spot to (x,z): straight down if it will do, else outward in rings that widen with distance
export function landingSpot(walk,x,z,home){
  if(good(walk,x,z))return {x,z};
  const cx=clamp(x,X0+12,X1-12),cz=clamp(z,Z0+12,Z1-12);
  for(let r=0;r<14000;r+=Math.max(1.5,r*0.04)){
    const n=Math.max(1,Math.ceil(Math.PI*2*r/Math.max(2,r*0.05)));
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2,px=cx+Math.cos(a)*r,pz=cz+Math.sin(a)*r;if(good(walk,px,pz))return {x:px,z:pz}}
  }
  return {x:home.x,z:home.z};
}

export function createFly(walk,home){
  let mode='walk',was=false,lift=null,fall=null;
  const floorAt=(x,z,surface)=>Math.max(walk.ground(x,z),surface)+FLY.clear;
  const takeOff=(b,surface)=>{
    const top=Math.max(walk.ground(b.x,b.z),surface)+FLY.lift;lift=b.y<top?top:null;fall=null;
    Object.assign(b,{bob:0,stepPh:0,crouchBlend:0,crouched:false,jumpQ:0});mode='fly';
  };
  const drop=b=>{
    const to=landingSpot(walk,b.x,b.z,home),y=walk.ground(to.x,to.z),h=Math.max(0,b.y-y),reach=FLY.fall**2/(2*FLY.g);
    const free=(h<reach?Math.sqrt(2*h/FLY.g):FLY.fall/FLY.g+(h-reach)/FLY.fall)+0.6,far=Math.hypot(to.x-b.x,to.z-b.z);
    // far to go: glide, so that it is overhead by touchdown
    const T=Math.max(free,far/FLY.drift,0.5);
    fall={x:b.x,z:b.z,h,to,y,t:0,T,glide:T>free};mode='fall';
  };
  const flying=(dt,b,input,yaw,surface)=>{
    const k=1-Math.exp(-dt*FLY.ease);
    let f=-(input.my||0),s=input.mx||0;const m=Math.hypot(f,s);if(m>1){f/=m;s/=m}
    b.vx+=((Math.sin(yaw)*f+Math.cos(yaw)*s)*FLY.speed-b.vx)*k;b.vz+=((-Math.cos(yaw)*f+Math.sin(yaw)*s)*FLY.speed-b.vz)*k;
    b.x=clamp(b.x+b.vx*dt,X0-FLY.margin,X1+FLY.margin);b.z=clamp(b.z+b.vz*dt,Z0-FLY.margin,Z1+FLY.margin);
    const up=(input.jump?1:0)-(input.crouch?1:0);if(up)lift=null;
    b.vy+=((lift===null?up*FLY.climb:clamp((lift-b.y)*3,-FLY.climb,FLY.climb))-b.vy)*k;
    // never under the ground or the deck; a meter clear of them and of the lake, eased up to when the land rises
    const floor=floorAt(b.x,b.z,surface),was_=b.y;
    b.y=Math.max(b.y+b.vy*dt,was_>=floor?floor:Math.min(floor,was_+6*dt),walk.ground(b.x,b.z));
    if(b.y<=floor&&b.vy<0)b.vy=0;
    if(b.y>=FLY.ceil){b.y=FLY.ceil;b.vy=Math.min(0,b.vy)}
  };
  const falling=(dt,b,surface)=>{
    const F=fall,t=F.t+=dt,s=smoothstep(0,0.85*F.T,t);
    b.x=F.x+(F.to.x-F.x)*s;b.z=F.z+(F.to.z-F.z)*s;
    b.vy=Math.max(b.vy-FLY.g*dt,-FLY.fall,-Math.sqrt(16+60*Math.max(0,b.y-F.y)));
    let y=b.y+b.vy*dt;
    if(F.glide)y=Math.max(y,F.y+F.h*Math.max(0,1-(t/F.T)**2));
    if(y<F.y)y=s<1?Math.min(F.y,b.y+6*dt):F.y;
    if(s<1)y=Math.max(y,walk.ground(b.x,b.z),Math.min(surface+0.3,b.y+6*dt));
    b.y=y;
    if(s>=1&&y<=F.y+0.02){b.y=F.y;b.vx=b.vy=b.vz=0;mode='walk';fall=null}
  };
  return {
    get mode(){return mode},get target(){return fall?.to||null},
    // off the ground enough that doors and dials are out of reach
    high:b=>mode!=='walk'&&b.y-walk.ground(b.x,b.z)>1.2,
    reset(){mode='walk';fall=lift=null},
    // true while this has moved the body, and the walker must not
    step(dt,b,input,yaw,surface=0){
      const tap=!!input.fly&&!was;was=!!input.fly;
      if(tap){if(mode==='fly')drop(b);else takeOff(b,surface)}
      if(mode==='walk')return false;
      // small slices, as the walker takes them
      for(let n=Math.max(1,Math.ceil(dt/0.04)),i=0;i<n&&mode!=='walk';i++)mode==='fly'?flying(dt/n,b,input,yaw,surface):falling(dt/n,b,surface);
      return true;
    },
  };
}
