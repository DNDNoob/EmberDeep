// The bag in a visit (docs/aritor-bag.md): bag.js over the market's account and the crawler's gear, with whoever is close enough to sell to.
// room.js makes one a visit and hands it to the screen and to whatever wants to know what is worn (S.bag, null while there is none).
//   createVisitBag({trade,load,save,me}) -> bag.js's bag, and {keeper() -> {trade,district,title}|null, sellHere(picks), purse}
import {createBag} from './bag.js';
import {createGear} from './gear.js';
import {coinWords} from '../trade/coins.js';

export function createVisitBag({trade,load,save,me,rng=Math.random}){
  const bag=createBag({gear:createGear({load,save,rng}),account:trade.account,load,save,changed:()=>trade.changed()});
  const spot=()=>trade.keeper(me());
  return Object.defineProperties({
    keeper(){const s=spot();return s?{trade:s.trade,district:s.district,title:trade.title(s.trade)}:null},
    sellHere(picks){
      const s=spot();if(!s)return {ok:false,n:0,setil:0,xp:0,why:'away'};
      const r=bag.sell(s,picks);if(r.ok)trade.changed(s,r.xp,me());
      return r;
    },
    get purse(){return coinWords(trade.account.setil)},
  },Object.getOwnPropertyDescriptors(bag));
}
