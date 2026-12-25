// The saved day of the city (docs/aritor-trade.md "One market, and the day goes on"): save 'ariDay', the city's time as one decimal number of
// days (skyAtTime's t, hours.js). It only goes forward. The room's own load and save are handed in. Pure.
//   createClock({load,save}) -> {loadDay() -> the saved day, or null, saveDay(t) -> writes t unless a later or equal day is stored}
import {clamp} from '../lib/math.js';
export const SAVE_KEY='ariDay';
const MOST_DAY=1e7;
// a saved day is untrusted: whatever is not a sensible number is no day
export const validTime=t=>typeof t==='number'&&Number.isFinite(t)&&t>=0&&t<MOST_DAY;

export function createClock({load=()=>null,save=()=>{}}={}){
  const loadDay=()=>{const t=load(SAVE_KEY,null);return validTime(t)?t:null};
  return {
    loadDay,
    saveDay(t){const was=loadDay();if(validTime(t)&&(was===null||t>was))save(SAVE_KEY,t)},
  };
}

// when a visit starts: at the opening the first time, and after that on the morning after the last one ended. saved: 'ariDay'; market: the
// last day the player's market saw (an older save may only have that)
export const visitStart=({saved=null,market=null,opening,morning})=>{const last=Math.max(validTime(saved)?saved:-1,validTime(market)?market:-1);return last<0?opening:Math.floor(last)+1+morning};

// The city's time while somebody is in it (docs/aritor.md "The running clock"). sky(t) -> the state at a moment, next(t) -> where the dial goes,
// rate: days a second. Pure.
//   createCityTime({t,sky,next,rate}) -> {t, jumps (leaps so far), joined, tick(dt), dial(turns), follow(t,exact) -> leapt?, set(t) -> leapt?,
//     state(), onDay(fn) -> off}
export function createCityTime({t,sky,next,rate}){
  const hooks=new Set();let day=Math.floor(t),behind=0,known=null,at=NaN;
  const turned=()=>{const d=Math.floor(C.t);if(d===day)return;const on=d>day;day=d;if(on)for(const fn of hooks)fn(d)};
  const C={t,jumps:0,joined:false,
    // runs on; a little behind the party it hurries, a little ahead it dawdles, and it never steps back
    tick(dt){
      const m=1+clamp(behind/3,-0.7,0.7);behind-=dt*(m-1);if(Math.abs(behind)<0.05)behind=0;
      C.t+=dt*rate*m;turned();
    },
    set(v){if(!validTime(v))return false;const far=Math.abs(v-C.t)>rate*0.5;C.t=v;behind=0;if(far){C.jumps++;turned()}else day=Math.floor(v);return far},
    dial(turns){
      // (a long way behind, only where the count ends up in the round matters)
      const n=turns>12?6+turns%6:turns;for(let i=0;i<n;i++)C.t=next(C.t);behind=0;C.jumps++;turned();return true},
    // another's time, this moment. exact: theirs as it stands (joining, their dial, watching them)
    follow(v,exact=false){
      if(!validTime(v))return false;const s=(v-C.t)/rate;
      if(exact||s>3)return C.set(v);
      behind=s;return false;
    },
    state(){if(at!==C.t){at=C.t;known=sky(at)}return {...known}},
    onDay(fn){hooks.add(fn);return ()=>hooks.delete(fn)},
  };
  return C;
}
