// What is drawn along the roads by a timetable. First the carriage service on Gado's Thoroughfare: bruskav-drawn carriages going both ways round the ring on a timetable that is a pure function of
// the city's clock (S.time().t, days), so everybody in a party sees the same carriage at the same place. No THREE, no DOM.
//   layoutCarriages(P)          P.coach: {length, stops:[{key,s,x,z,tx,tz}] (in ring order), at(s,out) -> [x,z,tx,tz], project(x,z) -> {s,off}|null, rounds[2] (timetable.js)}
//   coachClock(t)               the timetable's own time: it stands while an eclipse is total and catches up after -> {t,pulled 0..1}
//   coachAt(P,k,t,out)          carriage k by the timetable alone -> {s,speed,dir,at (stop it stands at, or -1),pulled}
//   createCarriages(P)          P.coaches, what is on the road now: set(t,dt,{eye,people}) once a frame before anyone walks; near(x,z,f) solids;
//                               aside(x,z) a push out of the way for somebody on the road ahead; wave(c,ahead), stop(c)
// The village's open carts (village-cart.js) are in the same list after the ring's, c.cart, on a line of their own (c.line).
// Hunted (street/hunt.js): c.beast is the bruskav as a body {x,y,z,yaw,dead,taken}. Dead, the carriage stands where it is, drawn to the side so
// that others go round, and is off the road once nobody is near until gone(c) (set by the hunt: killed today) says no more. c.spur: it hurries.
// A carriage on the road may hang a little behind its timetable (someone in the way, a wave, a rider getting down): c.lag meters, made up again.
import {timetable,legAt} from './timetable.js';
import {skyAt} from './agravosk-system.js';
import {LAT} from './hours.js';
import {DAY_MINUTES} from './config.js';
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {CART,layoutCart,cartAt} from './village-cart.js';

export const COACH={each:8,period:2/3,dwell:9,ramp:8,lane:2.4,pulled:3.15,vmax:12.5,team:3.0,nose:5.4,half:1.45,floor:0.86};
export const COACHES=COACH.each*2,RIDES=COACHES+CART.carts;   // the ring's carriages, and after them in the same list the village's carts
const SEC=1/(DAY_MINUTES*60);
// where they call, by the traced map's own pixels (as the ferries' stops are), in the order of the ring
const CALLS=[['c.palace',1095,955],['c.tower',1156,930],['c.south',1394,864],['c.east',1550,735],['c.hill',1480,506],['c.arena',1261,397],
  ['c.college',1089,442],['c.market',1021,515],['c.middle',969,594],['c.harbor',962,686],['c.noble',1005,830]];

// a road's middle line to go along and to find oneself on. R: x, y, z and how far along, by fours, the last where the first is; L: its length;
// reach: how far beside it a place still counts as by it
export function roadLine(R,L,reach=13){
  const n=R.length/4;
  const at=(s,out=[0,0,0,0])=>{
    s=((s%L)+L)%L;let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(R[m*4+3]<=s)lo=m;else hi=m}
    const a=lo*4,b=hi*4,k=(s-R[a+3])/(R[b+3]-R[a+3]||1),dx=R[b]-R[a],dz=R[b+2]-R[a+2],l=Math.hypot(dx,dz)||1;
    out[0]=R[a]+dx*k;out[1]=R[a+2]+dz*k;out[2]=dx/l;out[3]=dz/l;return out;
  };
  // the road's segments filed by 32 m square, to find where on the ring a point is
  const G=32,bins=new Map(),key=(i,j)=>i*4096+j;
  for(let i=0;i<n-1;i++){const a=i*4,b=a+4,x0=Math.floor((Math.min(R[a],R[b])-reach-1)/G),x1=Math.floor((Math.max(R[a],R[b])+reach+1)/G),z0=Math.floor((Math.min(R[a+2],R[b+2])-reach-1)/G),z1=Math.floor((Math.max(R[a+2],R[b+2])+reach+1)/G);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=key(x,z);(bins.get(k)||bins.set(k,[]).get(k)).push(i)}}
  // off: to the right of one going the ring's own way. null farther than that from its middle
  const project=(x,z)=>{const list=bins.get(key(Math.floor(x/G),Math.floor(z/G)));if(!list)return null;let best=reach*reach,found=null;
    for(const i of list){const a=i*4,b=a+4,dx=R[b]-R[a],dz=R[b+2]-R[a+2],l2=dx*dx+dz*dz||1,t=clamp(((x-R[a])*dx+(z-R[a+2])*dz)/l2,0,1),u=x-R[a]-dx*t,v=z-R[a+2]-dz*t,d=u*u+v*v;
      if(d<best){best=d;const l=Math.sqrt(l2);found={s:R[a+3]+(R[b+3]-R[a+3])*t,off:(v*dx-u*dz)/l}}}
    return found};
  return {length:L,at,project};
}

export function layoutCarriages(P){
  if(P.coach)return P.coach;
  const L=P.ring.length,{at,project}=roadLine(P.ring.pts,L);
  const stops=CALLS.map(([key,px,pz])=>{const x=(px-1070)*4,z=(pz-760)*4,q=project(x,z),p=at(q.s);return {key,s:q.s%L,x:p[0],z:p[1],tx:p[2],tz:p[3]}}).sort((a,b)=>a.s-b.s);
  const day=COACH.period/SEC,opt={day,dwell:COACH.dwell,ramp:COACH.ramp};
  // the same stops met the other way round
  const back=stops.map((s,i)=>({i,s:(L-s.s)%L})).sort((a,b)=>a.s-b.s);
  return P.coach={length:L,stops,at,project,rounds:[{...timetable(stops.map(s=>s.s),L,opt),stop:stops.map((_,i)=>i)},{...timetable(back.map(s=>s.s),L,opt),stop:back.map(s=>s.i)}]};
}

// ---- the dark hour: they pull over and stand while the eclipse is total
const spans=new Map();
export function totalSpan(day){
  let v=spans.get(day);if(v!==undefined)return v;
  const dark=f=>{const s=skyAt(day+f,{latDeg:LAT});return s.eclipse>=0.999&&s.gado.altDeg>0};
  const edge=(out,inn)=>{for(let i=0;i<14;i++){const m=(out+inn)/2;if(dark(m))inn=m;else out=m}return inn};
  let a=null,b=null;for(let i=0;i<=96;i++)if(dark(i/96)){a??=i;b=i}
  v=a===null?null:[day+edge((a-1)/96,a/96),day+edge((b+1)/96,b/96)];spans.set(day,v);if(spans.size>60)spans.delete(spans.keys().next().value);return v;
}
const SLOWING=12*SEC,PULLING=8*SEC,_clock={t:0,pulled:0};
export function coachClock(t,out=_clock){
  out.t=t;out.pulled=0;
  for(const d of [Math.floor(t)-1,Math.floor(t),Math.floor(t)+1]){
    const q=totalSpan(d);if(!q)continue;const [a,b]=q,D=b-a+SLOWING/2,C=4*D;
    if(t<a-SLOWING||t>b+C)continue;
    if(t<a){const u=(t-a+SLOWING)/SLOWING;out.t=a-SLOWING+SLOWING*(u-u*u*u+u*u*u*u/2)}
    else if(t<=b)out.t=a-SLOWING/2;
    else{const x=(t-b)/C;out.t=a-SLOWING/2+(C+D)*x*x*(3-2*x)+C*x*x*(x-1)}
    out.pulled=smoothstep(a-SLOWING,a,t)*(1-smoothstep(b,b+PULLING,t));
  }
  return out;
}
// ---- by the timetable alone. k: 0..COACH.each-1 go the ring's way, the rest against it
const _leg={};
export function coachAt(P,k,t,out={}){
  const C=layoutCarriages(P),way=k<COACH.each?0:1,T=C.rounds[way],c=coachClock(t),q=(((c.t/COACH.period+(k%COACH.each)/COACH.each+way/(2*COACH.each))%1)+1)%1*T.day,l=legAt(T,q,_leg);
  out.k=k;out.dir=way?-1:1;out.s=way?((C.length-l.s)%C.length+C.length)%C.length:l.s%C.length;out.speed=l.speed*(c.pulled>=1?0:1);
  out.at=l.stopped?T.stop[l.i]:-1;out.next=T.stop[l.stopped?l.i:(l.i+1)%T.legs.length];out.pulled=c.pulled;return out;
}
// how many of each way's eight are out: every one by day, two in the night and the dark hour
export function inService(k,t){
  const f=t-Math.floor(t),i=k%COACH.each;if(coachClock(t).pulled>=1)return i%4===0;
  return f>=0.3&&f<0.78?true:f>=0.25&&f<0.85?i%2===0:i%4===0;
}

// ---- what is on the road
export function createCarriages(P){
  const C=layoutCarriages(P),V=layoutCart(P),wrap=(d,L)=>d-Math.round(d/L)*L;
  // line: the road it keeps to (C or V); a cart of the village's is on its own lane both ways, so it goes down the middle of its line
  const list=Array.from({length:V?RIDES:COACHES},(_,k)=>({k,cart:k>=COACHES,line:k<COACHES?C:V,dir:k>=COACHES?1:k<COACH.each?1:-1,on:false,s:0,was:0,lag:0,v:0,off:0,at:-1,next:0,pulled:0,x:0,y:0,z:0,yaw:0,pitch:0,roll:0,fx:0,fz:-1,
    bx:0,by:0,bz:0,byaw:0,odo:0,gait:0,wait:0,brake:0,rider:false,held:false,near:false,fresh:true,spur:0,swerve:0,passing:false,away:false,beast:{k,x:0,y:0,z:0,yaw:0,dead:false,taken:false}}));
  const G={},pa=[0,0,0,0],people=[],carters=[],side=[0,0];let t0=NaN,jumps=0,sec=0;
  const ground=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  // the point of its lane d meters ahead of where carriage c is
  const lane=(c,d,out)=>{c.line.at(c.s+c.dir*d,out);const o=c.dir*c.off;out[0]-=out[3]*o;out[1]+=out[2]*o;out[2]*=c.dir;out[3]*=c.dir;return out};
  const place=c=>{
    lane(c,0,pa);const x=pa[0],z=pa[1];lane(c,COACH.team,pa);c.bx=pa[0];c.bz=pa[1];c.by=ground(c.bx,c.bz);
    // the body follows the beast, and stands on its own two axles
    const dx=c.bx-x,dz=c.bz-z,l=Math.hypot(dx,dz)||1;c.x=x;c.z=z;c.fx=dx/l;c.fz=dz/l;c.yaw=Math.atan2(-c.fx,-c.fz);
    const hf=ground(x+c.fx*0.85,z+c.fz*0.85),hr=ground(x-c.fx*0.75,z-c.fz*0.75);c.y=(hf+hr)/2;c.pitch=Math.atan2(hf-hr,1.6);
    lane(c,COACH.team+1,pa);const u=pa[0],w=pa[1];lane(c,COACH.team-1,pa);c.byaw=Math.atan2(pa[0]-u,pa[1]-w);
    const go=Math.min(1,c.v/6);c.roll=go*(0.012*Math.sin(c.odo*1.7+c.k)+0.006*Math.sin(c.odo*4.1));
    c.bob=go*0.018*Math.sin(c.odo*3.9+c.k*2);
    const b=c.beast;b.x=c.bx;b.y=c.by;b.z=c.bz;b.yaw=c.byaw;
  };
  const api={
    list,line:C,village:V,gone:null,get t(){return t0},get sec(){return sec},
    // eye: where the player is; people: [{x,z,more: how far it reaches behind}...] to stop for (the player too); jumps: the city's count of leaps of the clock
    set(t,dt=0,{eye=null,people:who=null,jumps:j=jumps}={}){
      const leap=j!==jumps||!Number.isFinite(t0)||Math.abs(t-t0)>0.02;jumps=j;t0=t;sec+=dt;dt=Math.min(dt,0.25);
      people.length=carters.length=0;if(who)for(const p of who){const q=C.project(p.x,p.z),r=V?.project(p.x,p.z);if(q&&Math.abs(q.off)<6){q.more=p.more||0;people.push(q)}if(r){r.more=p.more||0;carters.push(r)}}
      for(const c of list){
        const L=c.line.length,cart=c.cart,vmax=cart?CART.vmax:COACH.vmax;if(cart)cartAt(P,c.k-COACHES,t,G);else coachAt(P,c.k,t,G);const far=eye?Math.hypot(c.x-eye.x,c.z-eye.z):1e9;
        const B=c.beast,lost=api.gone?.(c);
        if(B.dead&&!lost){B.dead=B.taken=c.away=false;B.hp=B.haul=undefined;c.fresh=true}   // (a new day: back to its timetable)
        if(B.dead){
          if(!c.rider&&(leap||far>90))c.away=true;c.on=!c.away;c.v=0;c.at=-1;c.wait=0;c.spur=0;c.held=false;c.off=lerp(c.off,cart?0.8:COACH.pulled,Math.min(1,dt));
          c.near=c.on&&far<320;if(c.near||c.rider)place(c);continue}
        if(lost){c.on=c.near=false;continue}
        const want=cart||inService(c.k,t);if(c.fresh||leap)c.on=want||c.rider;else if(want!==c.on&&!c.rider&&!(c.wait>0)&&(far>190||!eye))c.on=want;
        let ds=wrap(G.s-c.was,L)*c.dir;c.was=G.s;
        if(c.fresh||leap||Math.abs(ds)>vmax*Math.max(dt,0.3)+3){c.lag=0;c.v=G.speed;c.wait=0;ds=0;c.fresh=false}
        // nobody is made to wait for one that has fallen far behind, out of sight
        if(c.lag>50&&far>230&&!c.rider)c.lag=0;
        c.pulled=G.pulled;c.swerve=clamp(c.swerve+(c.passing?dt:-dt)*0.8,0,1);c.passing=false;
        c.off=lerp(cart?0:lerp(COACH.lane,COACH.pulled,G.pulled),cart?-2.2:0.2,smoothstep(0,1,c.swerve));c.at=G.at;c.next=G.next;
        // how far it may go before it must stand: someone in its way, or somewhere it has been asked to stop
        let room=1e9;
        if(c.on&&far<220){
          for(const p of cart?carters:people){const d=wrap(p.s-c.s,L)*c.dir-p.more;if(d<1.4||d>COACH.nose+(cart?34:16)||Math.abs(p.off*c.dir-c.off)>COACH.half+(p.more?0.4:0))continue;room=Math.min(room,Math.max(0,d-COACH.nose-0.5))}
          for(const o of list)if(o!==c&&o.on&&o.line===c.line&&o.dir===c.dir){const d=wrap(o.s-c.s,L)*c.dir;
            // (round one that stands with a dead beast)
            if(o.beast.dead){if(d>-8&&d<24)c.passing=true;continue}
            if(d>0&&d<30)room=Math.min(room,Math.max(0,d-COACH.nose-2.6))}
        }
        if(c.wait>0){room=Math.min(room,Math.max(0,c.brake));if(c.brake<=0.05&&c.v<0.05)c.wait-=dt}
        c.held=room<1e8;
        let go;
        if(c.spur>0){
          c.spur-=dt;const aim=Math.min(vmax,G.speed+4,room<1e8?Math.sqrt(2*3.2*room):1e9);c.v=aim>c.v?Math.min(aim,c.v+3*dt):Math.max(aim,c.v-6*dt);
          go=Math.min(c.v*dt,room);c.lag=Math.max(-40,c.lag+ds-go);
        }else if(c.lag<-0.03){   // (ahead of its time after that: it goes gently till the clock has caught up)
          c.v=Math.min(G.speed*0.5,room<1e8?Math.sqrt(2*3.2*room):1e9);go=Math.min(c.v*dt,room);c.lag=Math.min(0,c.lag+ds-go);
        }else if(c.lag<0.03&&!c.held){go=ds;c.lag=0;c.v=G.speed}
        else if(dt>0){
          const catchUp=c.lag>0.03?Math.min(4,0.45*c.lag+0.3):0,aim=Math.min(vmax,G.speed+catchUp,room<1e8?Math.sqrt(2*3.2*room):1e9);
          c.v=aim>c.v?Math.min(aim,c.v+2.2*dt):Math.max(aim,c.v-6*dt);
          go=Math.min(c.v*dt,room,Math.max(0,c.lag+ds));if(go<c.v*dt-1e-4)c.v=go/dt;
          c.lag=Math.max(0,c.lag+ds-go);
        }else go=0;
        if(c.wait>0)c.brake-=go;
        c.s=((G.s-c.dir*c.lag)%L+L)%L;c.odo=(c.odo+go)%1e4;c.gait+=go>0?go*10:dt*2.8;
        c.near=c.on&&far<320;if(c.near||c.rider)place(c);else{c.line.at(c.s,pa);c.x=pa[0];c.z=pa[1]}
      }
    },
    // hail one: it draws up ahead meters on (or as soon as it can), and waits a while
    wave(c,ahead=0){c.wait=8;c.brake=Math.max(c.v*c.v/6,ahead)},
    // asked to stop by whoever rides
    stop(c){c.wait=2;c.brake=c.v*c.v/6},
    go(c){c.wait=0},
    // every solid of the carriages and beasts within a pace of (x,z), for the walker (walk.js)
    near(x,z,f){
      for(const c of list){if(!c.near||Math.abs(c.x-x)>8||Math.abs(c.z-z)>8)continue;
        const bx=-Math.sin(c.byaw),bz=-Math.cos(c.byaw);
        if(!c.beast.dead){f({x:c.bx+bx*0.9,z:c.bz+bz*0.9,r:0.65,top:c.by+2});f({x:c.bx-bx*0.5,z:c.bz-bz*0.5,r:0.7,top:c.by+2})}
        f(c.cart?{x:c.x-c.fx*0.5,z:c.z-c.fz*0.5,yaw:c.yaw,w:2.2,d:3.0,top:c.y+2}:{x:c.x-c.fx*0.3,z:c.z-c.fz*0.3,yaw:c.yaw,w:2.1,d:2.3,top:c.y+2.6});f({x:c.x+c.fx*1.05,z:c.z+c.fz*1.05,r:0.6,top:c.y+1.4})}
    },
    // somebody on foot at (x,z) on the road ahead of one: which way, and how far, to get out of it (or null). wide: how far to its side is far
    // enough; held: also of one that stands and waits for them (a mount left in the road, which nobody is there to lead away)
    aside(x,z,wide=1.9,held=false){
      for(const c of list){if(!c.near||c.v<0.2&&!(held&&c.held))continue;const dx=x-c.x,dz=z-c.z;if(dx>20||dx<-20||dz>20||dz<-20)continue;
        const f=dx*c.fx+dz*c.fz,l=dz*c.fx-dx*c.fz;if(f<-2.5||f>16||Math.abs(l)>wide)continue;const k=(l<0?-1:1)*(wide-Math.abs(l));side[0]=-c.fz*k;side[1]=c.fx*k;return side}
      return null;
    },
  };
  return api;
}

// is (x,z) in the way of what keeps to a timetable: within `ring` meters of the great road's middle, or `cart` of one of the village cart's lanes
export function inLanes(P,x,z,ring,cart=1.8){const q=P.coach?.project(x,z),v=P.cart?.project(x,z);return !!(q&&Math.abs(q.off)<ring||v&&Math.abs(v.off)<cart)}

// nothing left standing about in the lanes (the plan, before its signs and curiosities are placed)
export function clearLanes(P,props){
  const C=layoutCarriages(P);
  for(const L of props)for(let i=L.length-1;i>=0;i--){const p=L[i];if(p.kind==='spot'||p.kind==='gateway'||p.kind==='laundry')continue;
    const q=C.project(p.x,p.z);if(q&&Math.abs(q.off)>0.9&&Math.abs(q.off)<4)L.splice(i,1)}
}
