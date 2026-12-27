// The way down from Cloud Peak: a wingsuit, eight hoops hung round the sky over the carnival, a parachute and a target on the grass. Rules only (no THREE).
//   const F=startFlight(x,y,z,yaw);  stepFlight(F,dt,{yaw,pitch,ax,ay,hit});  when F.phase is 'down', F.tickets and F.line are how it went.
// yaw and pitch are where you look: the suit follows. Dive for speed, pull up to trade it back for height, and go slow and you fall like anyone else.
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {WALL} from './climb.js';

export const SUIT={hoop:3.1,per:2,pull:30,g:9.8,drag:0.0098,turn:1.7,pay:[[1.6,10],[3.4,6],[6,3]]};
/** The target, on the grass behind the second street's right-hand stands. */
export const TARGET={x:20.6,z:42,r:6};
export const HOOPS=[[11,104,0],[36,92,24],[47,80,60],[22,68,90],[-16,56,86],[-43,44,57],[-36,32.5,20],[-5,22,9]];
// each hoop faces along the way through it
export const hoopYaw=HOOPS.map((h,i)=>{const a=HOOPS[i-1]||[0,121,-27],b=HOOPS[i+1]||[TARGET.x,0,TARGET.z];return Math.atan2(b[0]-a[0],-(b[2]-a[2]))});

export const startFlight=(x,y,z,yaw)=>({phase:'fly',t:0,x,y,z,yaw,pitch:-0.5,bank:0,v:7,vx:0,vy:0,vz:0,got:HOOPS.map(()=>false),n:0,ct:0,flare:0,tickets:0,line:'',bump:0});
/** How steeply the suit sinks at speed v, in radians: flat when quick, hopeless when slow. */
export const sink=v=>clamp(0.245*(18/Math.max(3,v))**2,0.13,1.25);
const land=(F,line,extra=0)=>{F.phase='down';F.ft=0;F.y=0;F.pay=extra;F.tickets=F.n*SUIT.per+extra;F.line=line;F.score=F.tickets};
export function stepFlight(F,dt,I){
  F.t+=dt;F.bump=Math.max(0,F.bump-dt);
  if(F.phase==='down'){F.ft+=dt;return}
  const px=F.x,py=F.y,pz=F.z,chute=F.phase==='chute';
  let d=((I.yaw-F.yaw+Math.PI)%6.28319+6.28319)%6.28319-Math.PI;const rate=clamp(d*3.2,-1,1)*(chute?1.3:SUIT.turn);F.yaw+=rate*dt;F.bank+=((chute?0.35:0.62)*rate/SUIT.turn*1.5-F.bank)*Math.min(1,dt*5);
  if(!chute){
    const want=clamp(I.pitch+(I.ay||0)*0.55-0.08,-1.35,0.6);F.pitch+=(want-F.pitch)*Math.min(1,dt*3.4);
    const caught=smoothstep(0.5,1.7,F.t),path=clamp(F.pitch-lerp(1.1,sink(F.v),caught),-1.5,0.7);F.path=path;
    F.v=Math.max(3,F.v+(-SUIT.g*Math.sin(path)-SUIT.drag*F.v*F.v*(1+0.5*Math.abs(F.bank)))*dt);
    const k=Math.min(1,dt*6),c=Math.cos(path)*F.v;F.vx+=(Math.sin(F.yaw)*c-F.vx)*k;F.vz+=(-Math.cos(F.yaw)*c-F.vz)*k;F.vy+=(Math.sin(path)*F.v-F.vy)*k;
    if(I.hit&&F.t>0.8){F.phase='chute';F.ct=0;F.high=F.y}
  }else{
    F.ct+=dt;F.flare+=((I.ay>0.4?1:0)-F.flare)*Math.min(1,dt*3);const k=Math.min(1,dt*2.2),c=lerp(I.ay<-0.4?7.6:5.6,1.6,F.flare),s=lerp(I.ay<-0.4?3.6:2.5,1.5,F.flare);
    F.vx+=(Math.sin(F.yaw)*c-F.vx)*k;F.vz+=(-Math.cos(F.yaw)*c-F.vz)*k;F.vy+=(-s-F.vy)*k;F.v=Math.hypot(F.vx,F.vz);F.pitch+=(0-F.pitch)*Math.min(1,dt*3);
  }
  F.x+=F.vx*dt;F.y+=F.vy*dt;F.z+=F.vz*dt;
  // the peak itself: off it you bounce
  if(F.t>0.9&&F.y<WALL.height&&Math.abs(F.x)<3.2&&F.z>-32&&F.z<-25.6){const w=3.2-Math.abs(F.x),f=F.z+32,b=-25.6-F.z;if(w<Math.min(f,b))F.x=Math.sign(F.x||1)*3.2;else F.z=f<b?-32:-25.6;F.v*=0.5;F.vx*=-0.4;F.vz*=-0.4;F.bump=0.4;F.hitRock=F.t}
  HOOPS.forEach((h,i)=>{
    if(F.got[i])return;const a=hoopYaw[i],nx=Math.sin(a),nz=-Math.cos(a),s0=(px-h[0])*nx+(pz-h[2])*nz,s1=(F.x-h[0])*nx+(F.z-h[2])*nz;if(s0*s1>0||s0===s1)return;
    const u=s0/(s0-s1),x=px+(F.x-px)*u-h[0],y=py+(F.y-py)*u-h[1],z=pz+(F.z-pz)*u-h[2];if(Math.hypot(x,y,z)<SUIT.hoop){F.got[i]=true;F.n++;F.hoopAt=F.t}
  });
  if(F.y<=0){
    const off=Math.hypot(F.x-TARGET.x,F.z-TARGET.z);F.off=off;
    if(!chute||F.ct<0.7)return land(F,chute?'A little late with that parachute':'You forgot the parachute. The hay did not');
    const p=SUIT.pay.find(q=>off<q[0]);land(F,p?p[1]===10?'Bullseye!':'On the target!':off<14?'Close to the target':'Down in one piece',p?p[1]:0);
  }
}
