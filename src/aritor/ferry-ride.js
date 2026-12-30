// Riding a ferry (ferry.js): whoever stands on its deck goes where it goes. The rider is kept in the boat's own frame between frames, so a slow
// machine, a dropped second or a turn of the dial never leaves anyone in the lake. Also the ferryman's setil, the benches as seats, and where
// the party's riders are. Pure (tools/aritor_ferry_test.mjs runs it in node).
//   createFerryRide({P,walk,b (the walker's body),last,seats,watching,purse:{setil,pay(n)},rides (boardings so far, saved),onRide,say,snd,send})
//     carry(S)            before anyone walks, once P.float is set to this moment      settle(dt)   after they have
//     aboard              the boat's number, or -1       snap() -> [k,lx,lz,ly] | undefined       apply(fb,b)   a watched rider
//     reach(fx,fz)        the plank one looks at, step(r) goes over it (the use key)
//     recv(id,q)          a party member's {k,lx,lz,y,a}, or null      peer(id) -> {x,y,z,yaw} | null
import {clamp} from '../lib/math.js';
import {FERRY,BENCHES,toBoat,fromBoat,onDeck,ferryAt} from './ferry.js';
import {COVE} from './village-ferry.js';
import {createFare} from './fare.js';
import {createAboard} from './aboard.js';

export {FARE} from './fare.js';
const HALF=FERRY.w/2;
export const SAY={
  paid:['"One setil. Mind the plank."','"One setil, and welcome."','"That will do. Stand where you like."'],
  free:'"No coin? Then ride today, and remember us when you have one."',
  poor:'"The fare is one setil, friend. Come back with it and there is always room."',
  home:'"No coin? Well, nobody is left on a mat. Stand where you like."',
};

export function createFerryRide({P,walk,b,last,seats=null,watching=()=>false,purse=()=>null,rides=0,onRide=()=>{},say=()=>{},snd=()=>{},send=null}){
  const F=P.float,benches=F.boats.map(q=>BENCHES.map((s,i)=>({key:`ferry ${q.k} ${i}`,fb:[q.k,i],kind:'ferry bench',x:0,z:0,y:0,h:s.h,yaw:0,floats:true})));
  let k=-1,lx=0,lz=0,yaw=0,paid=-1,turn=0,off=0,creak=2;
  const purser=createFare({purse,rides,onRide,say,snd});
  const party=createAboard({valid:validAboard,place:(p,x,z)=>{const q=F.boats[p.k],[wx,wz]=fromBoat(q,x,z);return {x:wx,z:wz,y:q.y+p.y}}});
  // where every bench is now (a seat's yaw is the way its sitter looks, as a camera has it: sit.js)
  const place=q=>BENCHES.forEach((s,i)=>{const o=benches[q.k][i],[x,z]=fromBoat(q,s.lx,s.lz);o.x=x;o.z=z;o.y=q.y;o.yaw=-(q.yaw+s.yaw)});
  const put=(q,S)=>{[b.x,b.z]=fromBoat(q,lx,lz);last.x=b.x;last.z=b.z;const d=yaw-q.yaw;yaw=q.yaw;S.yaw+=Math.atan2(Math.sin(d),Math.cos(d))};
  // the ferryman's hand, once somebody is properly aboard: the first ride without a coin is free, and nobody is ever left on an island
  const fare=q=>{
    paid=q.k;if(purser.charge(SAY)!=='later')return;
    if(q.at===0){say(SAY.poor,4.5);snd('aritorShout');paid=-2;return ashore(q)}
    say(SAY.home,4.5);
  };
  // back over the plank to the stage
  const ashore=q=>{const [x,z]=fromBoat(q,q.side*(HALF+2.4),0);b.x=x;b.z=z;b.vx=b.vz=0;last.x=x;last.z=z;b.y=walk.ground(x,z,q.y);k=-1};
  const api={
    get aboard(){return k},get local(){return [lx,lz]},benches,get rides(){return purser.rides},get boat(){return k<0?null:F.boats[k]},
    carry(S){
      for(const q of F.boats)if(Math.abs(q.x-b.x)<40&&Math.abs(q.z-b.z)<40||q.k===k)place(q);
      if(k<0||watching())return;const q=F.boats[k];
      if(seats?.seat?.floats){const s=seats.seat;yaw!==q.yaw&&(S.yaw+=Math.atan2(Math.sin(yaw-q.yaw),Math.cos(yaw-q.yaw)));yaw=q.yaw;b.x=s.x;b.z=s.z;b.y=s.y;last.x=b.x;last.z=b.z;const [ex,ez]=fromBoat(q,lx,lz);seats.moved(ex,ez,q.y);return}
      const up=Math.max(0,b.y-api.deck);
      // whoever is on the plank as it lifts is helped to the nearer end
      if(!onDeck(lx,lz)&&(q.at<0||q.plank<0.6)){const out=lx*q.side-HALF;if(q.at>=0&&out>0.55){put(q,S);ashore(q);return}lz=clamp(lz,-6.2,6.5);for(let i=0;i<40&&!onDeck(lx,lz);i++)lx*=0.96}
      put(q,S);b.y=q.y+up;api.deck=q.y;
    },
    deck:0,
    settle(dt){
      party.tick(dt);
      if(watching())return;const q=seats?.seat?.floats?F.boats[seats.seat.fb[0]]:b.y<walk.ground(b.x,b.z,b.y)+3?F.boatAt(b.x,b.z):null,was=k;
      if(!q){k=-1;if(paid>=0||paid===-2){off+=dt;if(off>4||paid===-2&&off>1.5)paid=-1}}
      else{off=0;k=q.k;api.deck=q.y;if(was!==k){yaw=q.yaw;turn=0}if(!seats?.seat)[lx,lz]=toBoat(q,b.x,b.z);
        if(paid!==k&&onDeck(lx,lz)&&Math.abs(lx)<HALF-0.75&&(turn+=dt)>0.5)fare(q);
        if((creak-=dt)<0){creak=2.6+((lx*7.3+q.s*0.37)%1+1)%1*3;snd('cabinCreak',{v:0.10+0.012*q.speed})}}
      party.tell(dt,k>=0?{k,lx:+lx.toFixed(2),lz:+lz.toFixed(2),y:+(b.y-F.boats[k].y).toFixed(2)}:null,send);
    },
    // the boat one could step aboard, or the stage one could step off to, from where one stands looking (fx,fz): {q,on} or null
    reach(fx,fz){
      if(watching()||seats?.seat)return null;
      for(const q of F.boats){if(q.at<0||q.plank<0.7)continue;const [x,z]=toBoat(q,b.x,b.z),on=onDeck(x,z)&&Math.abs(b.y-q.y)<1;if(Math.abs(z)>1.6||x*q.side<HALF-1.7||x*q.side>HALF+3.1)continue;
        const [tx,tz]=fromBoat(q,q.side*(on?HALF+2.6:HALF-1.1),0),dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz)||1;if(Math.abs(b.y-walk.ground(tx,tz,q.y))<1&&(dx*fx+dz*fz)/l>0.75)return {q,on,x:tx,z:tz}}
      return null},
    // over the plank
    step(r){b.x=r.x;b.z=r.z;b.vx=b.vz=0;last.x=r.x;last.z=r.z;b.y=walk.ground(r.x,r.z,r.q.y);if(r.on)k=-1;snd('cabinCreak',{v:0.3})},
    // a leap to somewhere else altogether
    drop(){k=-1;paid=-1},
    snap:()=>k<0?undefined:[k,+lx.toFixed(2),+lz.toFixed(2),+(b.y-F.boats[k].y).toFixed(2)],
    apply(fb){if(!validAboard({k:fb?.[0],lx:fb?.[1],lz:fb?.[2],y:fb?.[3]}))return null;const q=F.boats[fb[0]],[x,z]=fromBoat(q,fb[1],fb[2]);return {x,z,y:q.y+fb[3]}},
    recv:party.recv,peer:party.peer,mates:party.list,
  };
  return api;
}
export const validAboard=q=>!!q&&Number.isInteger(q.k)&&q.k>=0&&q.k<FERRY.boats+COVE.boats&&Number.isFinite(q.lx)&&Math.abs(q.lx)<5&&Number.isFinite(q.lz)&&Math.abs(q.lz)<9&&Number.isFinite(q.y)&&Math.abs(q.y)<6;
// a boat lying at stop i, at the first moment after t (days): for tests and pictures
export function whenAt(P,i,t,into=6,F=P.ferry){const L=F.legs[i],day=F.day;let best=null;for(let j=0;j<F.boats;j++){const k=F.first+j,q=(((t/F.period+j/F.boats)%1)+1)%1*day,d=((L.t+into-q)%day+day)%day;if(!best||d<best.d)best={k,d}}return {k:best.k,t:t+best.d/day*F.period,boat:ferryAt(P,best.k,t+best.d/day*F.period)}}
