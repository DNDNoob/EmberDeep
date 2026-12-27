// Being on a ride: climbing in, where your head is, what you hear, getting off, and where to draw the friends in the other seats. What the rides are and
// when they come round is src/carnival/rides.js; the models turn by themselves in grounds.js.
import * as THREE from 'three';
import {clamp,smoothstep} from '../lib/math.js';
import {TUB} from '../assets/carnival-rides.js';
import {RIDES,WHEEL,TUB_SEATS,nextTub,roundTub,wheelTurn,freeSeat} from './rides.js';

const UP={turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0,0],bare:true,L:[0.1,0.52,-0.17],R:[0.1,0.52,0.17]},LAP={turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0,0],bare:true,L:[0.19,0.05,-0.1],R:[0.19,0.05,0.1]};
/** friends(): who is in the visit. tell(data): send the others where you sit. me(): your id. */
export function createRiding({ground,snd,rumble,friends,tell,me}){
  const others=new Map(),V=new THREE.Vector3(),V2=new THREE.Vector3(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),E=new THREE.Euler(),Z=new THREE.Vector3(0,0,1),coaster=id=>ground.rides[id==='wood'?0:1].userData;
  let on=null,told=0,click=0,scream=0,rock=0,rockV=0,swing={};
  const taken=(id,car)=>{const now=performance.now(),here=new Set(friends().map(f=>f.id));return [...others.values()].filter(q=>q.r===id&&q.c===car&&here.has(q.id)&&now-q.at<12000).map(q=>q.s)};
  /** The pin of tub i out in the world, and the way the wheel lies. */
  const pinAt=(T,i)=>{const p=ground.wheel.userData.pin(i,wheelTurn(T));return V.set(WHEEL.x+p.x*Math.cos(WHEEL.ry),p.y,WHEEL.z-p.x*Math.sin(WHEEL.ry))};
  /** Seat s of a car: the floor under it into p, and how the car leans into q. h: how far above the floor. */
  function seatAt(T,id,car,s,h,p,q){
    if(id==='wheel'){
      const a=(car===on?.car&&on?.id==='wheel'?rock:0)+Math.sin(T*1.1+car)*0.025,[sx,sz]=TUB_SEATS[s],dy=h-TUB.drop;pinAt(T,car);
      const lx=sx*Math.cos(a)-dy*Math.sin(a),ly=sx*Math.sin(a)+dy*Math.cos(a);p.set(V.x+lx*Math.cos(WHEEL.ry)+sz*Math.sin(WHEEL.ry),V.y+ly,V.z-lx*Math.sin(WHEEL.ry)+sz*Math.cos(WHEEL.ry));q.setFromAxisAngle(V2.set(Math.sin(WHEEL.ry),0,Math.cos(WHEEL.ry)),a);return {v:0,u:roundTub(T,car)};
    }
    const r=coaster(id).seat(T,car,s,p,q);p.addScaledVector(V2.set(0,1,0).applyQuaternion(q),h);return r;
  }
  const claim=()=>{told=0;if(on)tell({r:on.id,c:on.car,s:on.seat})};
  const R={
    on:()=>on,others,
    /** {car, wait} for the next seat at a ride. */
    next(id,T){if(id==='wheel')return nextTub(T);const b=coaster(id).boards(T);return {car:b.train,wait:b.wait}},
    /** Climb into car `car`; false when it is full. */
    board(id,car,T){const s=freeSeat(id,taken(id,car));if(s<0)return false;on={id,car,seat:s,t0:T,leaving:false,u:0,v:0,laps:0};rock=rockV=0;scream=0;claim();snd('carnLock');return true},
    leave(){if(!on)return;on=null;tell({r:''});rock=0;swing={}},
    /** A friend sat down or got off. Two in one seat: the one whose name sorts later moves over. */
    hear(id,d){
      if(!d.r){others.delete(id);return}others.set(id,{id,r:d.r,c:d.c,s:d.s,at:performance.now()});
      if(on&&d.r===on.id&&d.c===on.car&&d.s===on.seat&&String(me())>String(id)){const s=freeSeat(on.id,taken(on.id,on.car));if(s>=0){on.seat=s;claim()}}
    },
    /** One frame aboard. ax: the stick, which rocks a tub. Returns 'off' when it is time to get out. */
    update(T,dt,ax){
      if(!on)return;if((told+=dt)>4)claim();
      const age=T-on.t0;
      if(on.id==='wheel'){
        rockV+=(-rock*7-rockV*0.35+ax*1.5)*dt;rock=clamp(rock+rockV*dt,-0.34,0.34);swing={[on.car]:rock};if(Math.abs(rockV)>0.24&&(click-=dt)<0){click=1.1;snd('carnCreak',{v:0.5})}
        const u=roundTub(T,on.car),turns=age*WHEEL.w/(Math.PI*2);if((turns>RIDES.wheel.laps-0.1||on.leaving&&turns>0.05)&&(u<0.02||u>0.985))return 'off';
        on.u=u;on.v=0;return;
      }
      const c=coaster(on.id),{v,u}=c.seat(T,on.car,on.seat,V,Q);
      if((click-=dt)<0&&v<3.8&&V.y>3.6){click=0.34;snd('carnChain')}
      if(v>14&&on.v<=14&&(scream-=1)<0){scream=0;snd('carnScream');rumble?.(700,0.6,0.8)}else if(v>17)rumble?.(120,0.25*(v/24),0.35);
      on.dv=(v-on.v)/Math.max(dt,1e-3);on.v=v;on.u=u;if(age>c.lap*0.5&&u>0.008&&u<0.03)return 'off';
    },
    /** The camera in your seat: yaw and pitch are where you look, from straight ahead on a coaster and from north on the wheel. */
    eye(T,yaw,pitch,p,q){
      const wheel=on.id==='wheel';seatAt(T,on.id,on.car,on.seat,wheel?TUB.eye:1.16,p,Q);
      q.setFromEuler(E.set(pitch,-yaw,0,'YXZ'));if(wheel)Q.slerp(Q2.identity(),0.35);q.premultiply(Q);
      if(!wheel&&on.v>12){const k=(on.v-12)*0.0011;p.x+=Math.sin(T*47)*k;p.y+=Math.sin(T*53+1)*k}
      return clamp(72+smoothstep(8,24,on.v)*16,60,90);
    },
    swing:()=>swing,
    /** Where to draw a friend who is aboard, for S.peerPlace; null when they are not. */
    place(id,T,yaw,out){
      const q=others.get(id);if(!q||!RIDES[q.r]||performance.now()-q.at>12000)return null;const wheel=q.r==='wheel',r=seatAt(T,q.r,q.c,q.s,wheel?0.1:0.16,out.p,Q);
      const {p}=out;out.x=p.x;out.y=p.y;out.z=p.z;out.tilt=Q;out.crouch=wheel?0.62:0.72;out.vx=out.vz=0;out.act=!wheel&&r.v>11?UP:LAP;out.yaw=yaw;
      out.act.crouch=out.crouch;return out;
    }};
  return R;
}
