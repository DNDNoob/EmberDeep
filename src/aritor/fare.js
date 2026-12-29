// The fare on the ferries and the carriages: one setil through the trade account, once a ride. Somebody without a coin rides their first time
// free, with a kind word; after that whoever runs the ride says what happens. Pure.
//   createFare({purse,rides,onRide,say,snd}) -> {charge({paid,free,later}) -> 'paid'|'free'|'later'|null, rides}
//     'later': no coin and not the first time (nothing is counted: the caller says it, or refuses). null: there is nobody to ask.
import {coinWords} from './trade/coins.js';

export const FARE=1;
export function createFare({purse=()=>null,rides=0,onRide=()=>{},say=()=>{},snd=()=>{}}){
  return {
    get rides(){return rides},
    charge({paid,free}){
      const A=purse();if(!A)return null;
      let how='later';
      if(A.pay?.(FARE)){how='paid';say(paid[rides%paid.length]+'  -'+coinWords(FARE),3.5);snd('aritorCoin')}
      else if(!rides){how='free';say(free,5)}
      if(how!=='later')onRide(++rides);
      return how;
    },
  };
}
