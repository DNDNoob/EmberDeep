// A round of stops kept by the clock, for the ferries (ferry.js) and the carriages (carriages.js): a stay at each stop and one speed for the
// whole way between, off gently and in gently. Pure. Stops are given by their distance along a closed line, in order.
//   timetable(at,length,{day,dwell,ramp,pace}) -> {speed, day, legs:[{i,from,d,t,go,stay,speed}]}   (day: seconds for a whole round; pace: how
//                                 fast each leg is gone beside the others, all alike if left out)
//   legAt(T,q,out) -> out {i,u,stopped,s (distance along),speed,till,off (from the nearer end while under way),v,go,d}
import {smoothstep} from '../lib/math.js';

export function timetable(at,length,{day,dwell,ramp,pace=null}){
  const N=at.length,d=at.map((s,i)=>(at[(i+1)%N]-s+length)%length),p=i=>pace?.[i]??1,speed=(pace?d.reduce((q,run,i)=>q+run/p(i),0):length)/(day-dwell*N-ramp*N),legs=[];
  let t=0;d.forEach((run,i)=>{const v=speed*p(i),go=run/v+ramp;legs.push({i,from:at[i],d:run,t,go,stay:dwell,speed:v});t+=dwell+go});
  return {speed,ramp,day:t,legs};
}
const ease=x=>x*x*x-x*x*x*x/2;
export function legAt(T,q,out={}){
  let L=T.legs[T.legs.length-1];for(const l of T.legs)if(q>=l.t&&q<l.t+l.stay+l.go){L=l;break}
  const u=q-L.t,V=L.speed,R=T.ramp;out.i=L.i;out.u=u;out.d=L.d;out.go=L.go;
  if(u<L.stay){out.stopped=true;out.s=L.from;out.v=0;out.speed=0;out.off=0;out.till=L.stay-u;return out}
  const v=u-L.stay,s=v<R?V*R*ease(v/R):v>L.go-R?L.d-V*R*ease((L.go-v)/R):V*R/2+V*(v-R);
  out.stopped=false;out.v=v;out.s=L.from+s;out.speed=V*(v<R?smoothstep(0,1,v/R):v>L.go-R?smoothstep(0,1,(L.go-v)/R):1);out.off=Math.min(s,L.d-s);out.till=L.go-v;
  return out;
}
