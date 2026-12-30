// The long way to the village and back, for whoever rides it (village-cart.js, village-ferry.js): what the use key does by a cart, a plank or a
// stop, said on the screen, and the doze. It is half an hour each way by the clock on the player's wall, so whoever is aboard can sleep through the
// middle of it: the picture goes dark, the city's clock leaps, as the dial's does, to a little before they are there, and the lights come up once the
// place stands. The clock is everyone's, so in a party it leaps only while everybody who is in Aritor rides the same cart or boat.
// Pure (tools/aritor_village_travel_test.mjs).
//   createVillageRide({P,coach,ferry (carriage-ride.js, ferry-ride.js),b,clock (city time),leap(t),others() -> ids of who else is here,ready(x,z),say,key})
//     update(dt,want) -> want: the doze's key is down      fade 0..1      label(cart,plank), nap() -> words for the screen: what the use key and
//     the other one would do just now
import {cartTill,cartCall} from './village-cart.js';
import {COACHES} from './carriages.js';
import {nextCall,boatTill} from './ferry.js';
import {DAY_MINUTES} from './config.js';
import {smoothstep as ss} from '../lib/math.js';

export const DOZE={least:75,cart:26,boat:48,down:1.1,up:1.6,most:9};
const SEC=1/(DAY_MINUTES*60);
const WAKE={cart:'"Up you get. We are nearly there."',boat:'"Wake up, friend. Land ahead."'};

export function createVillageRide({P,coach,ferry,b,clock,leap,others=()=>[],ready=()=>true,say=()=>{},snd=()=>{},key=()=>'',watching=()=>false}){
  let veil=0,phase='',held=0,was=false,jumps=clock.jumps;
  // the end of the line that ride is bound for: {i, home, left (seconds)}
  const ends=q=>{let best=null;for(const [i,home] of q.cart?[[0,true],[2,false]]:[[0,true],[1,false]]){const left=q.cart?cartTill(P,q.k,i,clock.t):boatTill(P,q.k,i,clock.t);if(left>0&&(!best||left<best.left))best={i,home,left}}return best};
  // what one is on: {cart, k (its number on its own line for a cart, among all the boats for a boat), all: its number in the list the party tells}
  const on=()=>coach.riding>=COACHES?{cart:true,k:coach.riding-COACHES,all:coach.riding}:P.cove&&ferry.aboard>=P.cove.first?{cart:false,k:ferry.aboard,all:ferry.aboard}:null;
  const together=q=>{for(const id of others()){const p=(q.cart?coach:ferry).mates.get(String(id));if(!p||(q.cart?p.c:p.k)!==q.all)return false}return true};
  const lead=q=>q.cart?DOZE.cart:DOZE.boat;
  const can=q=>{if(!q||phase||watching()||q.cart&&coach.leaving||!q.cart&&ferry.boat.at>=0)return null;const e=ends(q);return e&&e.left>lead(q)+DOZE.least&&together(q)?e:null};
  // the moment to wake: by steps too short to overshoot, since the carts stand still in the dark hour and hurry after it (carriages.js coachClock)
  const until=(q,i)=>{let t=clock.t;for(let n=0;n<60;n++){const left=(q.cart?cartTill:boatTill)(P,q.k,i,t)-lead(q);if(left<1.5||left>1e5)break;t+=left*0.7*SEC}return t};
  const to=home=>home?'the city':'the village';
  const soon=w=>w<60?'in less than a minute':w<105?'in about a minute':`in about ${Math.round(w/60)} minutes`;
  const A={
    get fade(){return veil},get dozing(){return !!phase},
    update(dt,want){
      const q=on(),press=want&&!was;was=want;
      if(press&&can(q)){phase='down';snd('cabinCreak',{v:0.2})}
      if(phase==='down'){if(!q)phase='up';else if((veil=Math.min(1,veil+dt/DOZE.down))>=1){const e=ends(q);if(e&&e.left>lead(q)+DOZE.least&&together(q))leap(until(q,e.i));else phase='up'}}
      // it has leapt, by one's own hand or by that of somebody aboard with one: dark till there is something to see
      if(clock.jumps!==jumps){jumps=clock.jumps;if(q){phase='wait';veil=1;held=0}}
      else if(phase==='wait'){held+=dt;veil=1;if(held>0.8&&(ready(b.x,b.z)||held>DOZE.most)){phase='up';if(q&&!watching()&&(ends(q)?.left??0)<lead(q)+20)say(WAKE[q.cart?'cart':'boat'],4)}}
      else if(phase==='up'&&(veil=Math.max(0,veil-dt/DOZE.up))<=0)phase='';
    },
    // the doze, while it can be had
    nap(){const e=can(on());return e?`${key('alternate')} doze till ${to(e.home)}`:''},
    label(cart,plank){
      const q=on(),use=key('press'),t=clock.t;
      if(q){
        if(q.cart)return `${use} get down`;
        return plank?.on&&plank.q.k===q.k?`${use} step ashore`:'';
      }
      if(cart?.c.cart){const e=ends({cart:true,k:cart.c.k-COACHES});return cart.board?`${use} ride to ${to(e?.home)}, one setil`:`${use} wave down the cart to ${to(e?.home)}`}
      if(P.cove&&plank&&!plank.on&&plank.q.k>=P.cove.first){const e=ends({cart:false,k:plank.q.k});return `${use} board for ${to(e?.home)}, one setil`}
      // by a stop with nobody at it: when the next one goes
      for(const s of P.cart?.signs||[])if(Math.abs(s.x-b.x)<5&&Math.abs(s.z-b.z)<5){const home=s.stop>1,w=cartCall(P,s.stop,t,3).wait;return w>1?`The next cart to ${to(home)} comes ${soon(w)}`:''}
      for(const [i,s] of (P.cove?.stages||[]).entries())if(Math.hypot(s.x-b.x,s.z-b.z)<9){const w=nextCall(P,i,t,P.cove);return w>1?`The next ferry to ${to(i>0)} comes ${soon(w)}`:''}
      return '';
    },
  };
  return A;
}
