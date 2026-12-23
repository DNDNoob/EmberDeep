// Flying the glider: how it moves, banks, rides the air over the crater and comes down. Pure math, no renderer.
import {clamp,smoothstep as ss} from '../lib/math.js';
import {CRATER,HALF} from './terrain-gen.js';

const G=9.81,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const LAUNCH={speed:11.5,up:0.10};
export function createGlide(T,ground){
  const F={on:false,x:0,y:0,z:0,v:0,g:0,yaw:0,roll:0,pitch:0,t:0};
  F.start=(x,y,z,yaw)=>{Object.assign(F,{on:true,x,y,z,yaw,v:LAUNCH.speed,g:LAUNCH.up,roll:0,pitch:0.05,t:0,end:null})};
  // the wind climbs where it meets a slope and over the warm crater
  const lift=(x,y,z)=>{const e=6,h=T.heightAt(x,z),dx=(T.heightAt(x+e,z)-T.heightAt(x-e,z))/(2*e),up=clamp(dx,0,1.2)*3.2*ss(60,8,y-h)*ss(2,30,h),r=Math.hypot(x-CRATER.x,z-CRATER.z);return up+3.4*ss(26,6,r)*ss(190,120,y)};
  // one step. look = {yaw,pitch} of the head, push = the forward/back stick (-1..1). Returns null, or how the flight ended: 'land' or 'sea'
  const step=(dt,look,push)=>{
    F.t+=dt;
    const want=clamp(look.pitch*0.85-0.105+push*-0.30,-0.95,0.42)-0.75*ss(9.6,7.2,F.v),turn=wrap(look.yaw-F.yaw);
    F.g+=(want-F.g)*(1-Math.exp(-dt*(1.1+F.v*0.05)));
    F.v=clamp(F.v+(-G*Math.sin(F.g)*0.92-0.0072*F.v*F.v*(1+0.35*F.roll*F.roll))*dt,5.5,30);
    F.roll+=(clamp(turn*1.5,-0.92,0.92)-F.roll)*(1-Math.exp(-dt*2.6));F.yaw=wrap(F.yaw+G*Math.tan(F.roll)/Math.max(F.v,8)*dt*1.15);F.pitch+=(F.g*0.85+0.05-F.pitch)*(1-Math.exp(-dt*5));
    const c=Math.cos(F.g)*F.v;F.x+=Math.sin(F.yaw)*c*dt;F.z-=Math.cos(F.yaw)*c*dt;F.y+=(Math.sin(F.g)*F.v+lift(F.x,F.y,F.z)-2.5*ss(8.5,6,F.v))*dt;
    // far out the wind turns the wing for home
    const r=Math.hypot(F.x,F.z);if(r>HALF-70){const home=Math.atan2(-F.x,F.z),k=ss(HALF-70,HALF-25,r);F.yaw=wrap(F.yaw+wrap(home-F.yaw)*k*dt*1.4);if(r>HALF-22){F.x*=(HALF-22)/r;F.z*=(HALF-22)/r}}
    const h=ground(F.x,F.z);
    if(h<-1.0){if(F.y<0.35)return 'sea';return null}
    // the running start: feet are still brushing the brink
    if(F.t<1.2&&F.y<h+0.3){F.y=h+0.3;return null}
    const gap=F.y-h;if(gap>0.25)return null;
    const e=0.8,gx=(ground(F.x+e,F.z)-ground(F.x-e,F.z))/(2*e),gz=(ground(F.x,F.z+e)-ground(F.x,F.z-e))/(2*e),sl=Math.hypot(gx,gz);
    if(sl<0.95){F.y=h;return 'land'}
    // too steep to stand on: slide off along the face and turn away from it
    const nx=-gx/sl,nz=-gz/sl,out=Math.min(1.2,0.3-gap);F.x+=nx*(0.25+out*0.5);F.z+=nz*(0.25+out*0.5);F.y=Math.max(F.y,ground(F.x,F.z)+0.25>F.y+1.5?F.y:ground(F.x,F.z)+0.25);const hx=Math.sin(F.yaw),hz=-Math.cos(F.yaw),q=hx*nx+hz*nz;if(q<0.25){const ax=hx+nx*(0.35-q),az=hz+nz*(0.35-q);F.yaw=Math.atan2(ax,-az)}F.v=Math.max(7,F.v*0.97);return null;
  };
  F.step=(dt,look,push)=>{const n=Math.max(1,Math.ceil(dt/0.02));for(let i=0;i<n;i++){const r=step(dt/n,look,push);if(r){F.on=false;return r}}return null};
  return F;
}
