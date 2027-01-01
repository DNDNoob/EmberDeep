// Riding a carriage of the ring or one of the village's carts (carriages.js): the use key by one that stands or goes slowly takes a seat, a setil a ride as on the ferries; by one that
// goes faster it hails it. Whoever rides sits (sit.js) and looks about; the use key or moving asks to get down, and once it has slowed they stand
// on clear pavement. Pure (tools/aritor_carriage_test.mjs).
//   createCarriageRide({P,walk,b (the walker's body),last,seats,watching,purse,rides,onRide,say,snd,send})
//     carry(S)       before anyone walks, once P.coaches is set to this moment      settle(dt)   after they have
//     riding         the carriage's number, or -1       aimed(fx,fz) -> {c,board} | null      press(fx,fz) -> whether the press was used
//     input(press,moving)   while riding      snap() -> [k,seat] | undefined      apply(cb) a watched rider      recv(id,q), peer(id), drop()
import {RIDES} from './carriages.js';
import {lookOf} from './carriage-looks.js';
import {createFare} from './fare.js';
import {createAboard} from './aboard.js';

export const COACH_SAY={
  paid:['"One setil. Sit where you like."','"One setil, and mind the step."','"That will do. We go gently."'],
  free:'"No coin? Then ride today, and remember us when you have one."',
  poor:'"The fare is one setil, friend. Come back with it and there is always a seat."',
};
// on the village's cart it is a longer way, for the same coin
export const CART_SAY={
  paid:['"One setil. It is a long road, so sit where it is soft."','"One setil. Mind the sacks."','"That will do. Hold on when we leave the paving."'],
  free:'"No coin? Then climb up today, and bring one next time."',
  poor:'"The fare is one setil, friend. There is another cart along before you have found one."',
  // (out there nobody is left to walk home)
  home:'"No coin? Well, it is a long way to walk. Climb up."',
};
export const validRider=q=>!!q&&Number.isInteger(q.c)&&q.c>=0&&q.c<RIDES&&Number.isFinite(q.lx)&&Math.abs(q.lx)<1.5&&Number.isFinite(q.lz)&&Math.abs(q.lz)<2;
const SLOW=2.6,REACH=3.8,HAIL=9;

export function createCarriageRide({P,walk,b,last,seats,watching=()=>false,purse=()=>null,rides=0,onRide=()=>{},say=()=>{},snd=()=>{},send=null}){
  const R=P.coaches,cabin=R.list.map(c=>lookOf(c).seats.map((s,i)=>({key:`coach ${c.k} ${i}`,fb:[100+c.k,i],cab:c.k,i,kind:'carriage seat',x:0,z:0,y:0,h:lookOf(c).sit,yaw:0})));
  const purser=createFare({purse,rides,onRide,say,snd});
  const local=(c,x,z)=>{const co=Math.cos(c.yaw),si=Math.sin(c.yaw);return {x:c.x+x*co+z*si,z:c.z-x*si+z*co}};
  const party=createAboard({valid:validRider,place:(p,x,z)=>({...local(R.list[p.c],x,z),y:R.list[p.c].y+lookOf(R.list[p.c]).floor})});
  let k=-1,seat=null,yaw=0,off=false,armed=false,paid=-1,since=0,hoof=0,wheel=0;
  const place=c=>cabin[c.k].forEach((o,i)=>{const [x,z,f]=lookOf(c).seats[i],p=local(c,x,z);o.x=p.x;o.z=p.z;o.y=c.y+c.bob+lookOf(c).floor;o.yaw=-(c.yaw+f)});
  // clear ground beside it: the pavement side first, then the other, then wherever is nearest
  const clearAt=(x,z,y)=>{const g=walk.ground(x,z,y);return Math.abs(g-y)<0.9&&walk.land(x,z,g)&&walk.inside(x,z)&&!walk.blocked(x,z,g,0.4)};
  const spot=c=>{
    for(const d of [2.2,2.8,3.5,4.2])for(const s of [1,-1])for(const along of [0,-1.2,1.2,-2.4,2.4]){const p=local(c,s*d,along);if(clearAt(p.x,p.z,c.y))return p}
    for(let r=2;r<12;r+=0.5)for(let i=0;i<24;i++){const a=i/24*Math.PI*2,x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r;if(clearAt(x,z,c.y))return {x,z}}
    return {x:c.x,z:c.z};
  };
  const done=()=>{if(k<0)return;const c=R.list[k];c.rider=false;R.go(c);paid=k;since=0;k=-1;seat=null;off=false;b.seatedIn=undefined};
  const api={
    cabin,seats:()=>cabin.flat(),
    get riding(){return k},get leaving(){return off},get coach(){return k<0?null:R.list[k]},get rides(){return purser.rides},
    // the carriage one could board or hail, looking (fx,fz) from where one stands
    aimed(fx,fz){
      if(k>=0||watching()||seats.seat)return null;let best=null,bd=1e9;
      for(const c of R.list){if(!c.near||c.beast.dead)continue;const dx=c.x-b.x,dz=c.z-b.z,d=Math.hypot(dx,dz);if(d>HAIL||d>=bd||Math.abs(b.y-c.y)>1.6)continue;
        // (looking at the carriage or the beast)
        const ex=c.bx-b.x,ez=c.bz-b.z,e=Math.hypot(ex,ez)||1;if((dx*fx+dz*fz)/(d||1)<0.4&&(ex*fx+ez*fz)/e<0.6)continue;
        const board=d<=REACH&&c.v<SLOW;if(!board&&(c.v<0.3))continue;best={c,board};bd=d}
      return best;
    },
    press(fx,fz){
      const a=api.aimed(fx,fz);if(!a)return false;const c=a.c;
      if(!a.board){R.wave(c,(b.x-c.x)*c.fx+(b.z-c.z)*c.fz-1);snd('aritorShout');return true}
      place(c);const s=lookOf(c).order.map(i=>cabin[c.k][i]).find(o=>!seats.reserved(o.x,o.z));if(!s)return true;
      // one fare a ride: stepping down and straight back up is the same ride
      if(!(paid===c.k&&since<8)){const words=c.cart?CART_SAY:COACH_SAY,how=purser.charge(words);if(how==='later'){
        if(!c.cart||c.at===0){say(words.poor,4.5);return true}say(words.home,4.5)}}
      if(!seats.sit(s,b))return true;
      k=c.k;seat=s;paid=k;c.rider=true;R.go(c);yaw=c.yaw;off=false;armed=false;snd('cabinCreak',{v:0.35});return true;
    },
    // the use key, or a push of the stick, asks to get down
    input(press,moving){
      if(k<0)return;if(!press&&!moving){armed=true;return}
      if(armed&&!off){off=true;armed=false;R.stop(R.list[k])}
    },
    carry(S){
      // where the seats are now, so that a claim from the party finds its seat
      for(const c of R.list)if(c.near)place(c);
      if(k<0||watching())return;const c=R.list[k];
      if(seats.seat!==seat){done();return}
      if(c.beast.dead){api.down(S);say('"The beast is down. You will have to walk from here."',4);return}
      S.yaw+=Math.atan2(Math.sin(yaw-c.yaw),Math.cos(yaw-c.yaw));yaw=c.yaw;
      place(c);b.x=seat.x;b.z=seat.z;b.y=seat.y;b.vx=b.vz=b.vy=0;last.x=b.x;last.z=b.z;
      // (where one stood to get up: kept beside the carriage, so the view does not stretch back to where it was)
      const at=lookOf(c).seats[seat.i],p=local(c,at[0]*1.2,at[1]);seats.moved(p.x,p.z,c.y);
      if(off){R.list[k].wait=Math.max(R.list[k].wait,1);if(c.v<0.15)api.down(S)}
    },
    // set down, at once
    down(){
      if(k<0)return;const c=R.list[k],p=spot(c);seats.drop();Object.assign(b,{x:p.x,z:p.z,vx:0,vz:0,vy:0});b.y=walk.ground(p.x,p.z,c.y);last.x=p.x;last.z=p.z;done();snd('cabinCreak',{v:0.3});
    },
    // gone somewhere else altogether
    drop(){done();paid=-1},
    settle(dt){
      party.tick(dt);since+=dt;
      // hooves and wheels, from the nearest
      let best=null,bd=45;for(const c of R.list){if(!c.near||c.v<0.4)continue;const d=c.k===k?3:Math.hypot(c.bx-b.x,c.bz-b.z);if(d<bd){bd=d;best=c}}
      if(best){const v=Math.min(1,(45-bd)/40);if((hoof-=dt)<0){hoof=Math.max(0.28,2.2/best.v);snd('aritorHooves',{vol:v})}if((wheel-=dt)<0){wheel=0.45;snd('aritorCart',{vol:v*0.8})}}
      if(send&&!watching())party.tell(dt,k>=0?{c:k,lx:lookOf(R.list[k]).seats[seat.i][0],lz:lookOf(R.list[k]).seats[seat.i][1]}:null,send);
    },
    snap:()=>k<0?undefined:[k,seat.i],
    apply(cb){const c=R.list[cb?.[0]],s=c&&lookOf(c).seats[cb?.[1]];if(!c||!s||!Number.isInteger(cb[0])||!Number.isInteger(cb[1]))return null;return {...local(c,s[0],s[1]),y:c.y+lookOf(c).floor}},
    recv(id,q){party.recv(id,q);if(q&&validRider(q)){const c=R.list[q.c];c.on=true}},
    peer:party.peer,mates:party.list,   // (who else rides what, by what they told: village-ride.js)
  };
  return api;
}
